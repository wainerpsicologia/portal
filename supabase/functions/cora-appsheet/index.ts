// cora-appsheet: responde como a API do AppSheet (v2), mas lendo e gravando no Supabase.
// Serve para a migração do CORA (AppSheet → Cora Wainer): os fluxos do n8n trocam só o endereço
//   https://api.appsheet.com/api/v2/apps/<app>/tables/<TABELA>/Action
// por
//   https://udrkosneptkoidnxyqjx.supabase.co/functions/v1/cora-appsheet/tables/<TABELA>/Action
// mantendo a mesma credencial do AppSheet (cabeçalho ApplicationAccessKey). Toda a regra de negócio dos fluxos continua igual.
// O que ainda pertence ao AppSheet (contratos, títulos, abas não espelhadas, ou alunos/matrículas/movimentações
// antes da virada) é repassado ao AppSheet com a mesma chave; o resto é lido e gravado no Supabase.
//
// Ações: Find (Selector com o subconjunto de expressões do AppSheet usado nos fluxos), Add e Edit.
// Gravação só nas tabelas que já pertencem ao Cora Wainer (cora_dono = 'cora') e estão em ESCRITA.
// Segurança: aceita a chave service role ou uma chave do AppSheet válida para o app do CORA; o SQL é montado com identificadores conferidos no catálogo
// e todos os valores vão como parâmetros ($1, $2…), nunca colados no texto.
// 30/12/2026: a busca por CPF em ALUNOS também acha pelos CPFs alternativos (cadastros mesclados) e devolve o CPF procurado.
import postgres from "npm:postgres@3.4.5";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { max: 3, prepare: false, idle_timeout: 20 });

const TABELAS: Record<string, string> = {
  ALUNOS: "alunos", MATRICULAS: "matriculas", MOVIMENTACOES: "movimentacoes", CURSOS: "cursos", TURMAS: "turmas",
  CURSOS_MOODLE: "cora_cursos_moodle", COORTES_MOODLE: "cora_coortes_moodle", PROGRAMAS_MOODLE: "cora_programas_moodle",
  "EDIÇÕES": "cora_edicoes", EDICOES: "cora_edicoes", CONTRATOS_FINANCEIROS: "contratos_financeiros", TITULOS_FINANCEIROS: "titulos_financeiros",
};
const ESCRITA = new Set(["alunos", "matriculas", "movimentacoes"]);
const APP = "761c793d-5f4e-4d68-957c-f0f0c10eac9e";
const urlAppSheet = (t: string) => "https://api.appsheet.com/api/v2/apps/" + APP + "/tables/" + encodeURIComponent(t) + "/Action";
// Chave do AppSheet conferida no próprio AppSheet (consulta vazia) e lembrada por 15 minutos, sem guardar segredo aqui.
const chavesOk = new Map<string, number>();
async function chaveAppSheetValida(k: string) {
  if (!k) return false;
  const h = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(k)))).map(b => b.toString(16).padStart(2, "0")).join("");
  if ((chavesOk.get(h) || 0) > Date.now()) return true;
  const r = await fetch(urlAppSheet("CURSOS"), { method: "POST", headers: { "content-type": "application/json", ApplicationAccessKey: k },
    body: JSON.stringify({ Action: "Find", Properties: { Selector: 'FILTER("CURSOS", FALSE)' }, Rows: [] }) }).catch(() => null);
  if (r && r.ok) { chavesOk.set(h, Date.now() + 15 * 60 * 1000); return true; }
  return false;
}
async function repassar(t: string, corpo: unknown, k: string) {
  if (!k) throw new Erro(409, "Esta ação continua no AppSheet; chame com a credencial do AppSheet.");
  const r = await fetch(urlAppSheet(t), { method: "POST", headers: { "content-type": "application/json", ApplicationAccessKey: k }, body: JSON.stringify(corpo) });
  return new Response(await r.text(), { status: r.status, headers: { "content-type": r.headers.get("content-type") || "application/json", "x-cora-rota": "appsheet" } });
}
const OCULTAS = /^(created_at|updated_at|atualizado_em|atualizado_por)$|_texto$/;

type Col = { tipo: string };
const catalogo = new Map<string, Map<string, Col>>();
async function colunas(t: string) {
  if (!catalogo.has(t)) {
    const r = await sql`select column_name, data_type from information_schema.columns where table_schema = 'public' and table_name = ${t}`;
    catalogo.set(t, new Map(r.map((c: any) => [c.column_name, { tipo: c.data_type }])));
  }
  return catalogo.get(t)!;
}
const qi = (s: string) => '"' + s.replace(/"/g, '""') + '"';
const digitos = (s: unknown) => String(s ?? "").replace(/\D/g, "");
class Erro extends Error { constructor(public status: number, m: string) { super(m); } }

// ---------- leitura das expressões do AppSheet ----------
type Tok = { t: "str" | "num" | "id" | "col" | "p"; v: string };
function tokens(s: string): Tok[] {
  const out: Tok[] = []; let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '"') { let v = ""; i++;
      while (i < s.length) { const d = s[i];
        if (d === "\\" && i + 1 < s.length) { v += s[i + 1]; i += 2; continue; }
        if (d === '"') { if (s[i + 1] === '"') { v += '"'; i += 2; continue; } break; }
        v += d; i++; }
      if (s[i] !== '"') throw new Erro(400, "Texto sem aspas de fechamento no Selector.");
      i++; out.push({ t: "str", v }); continue; }
    if (c === "[") { const j = s.indexOf("]", i); if (j < 0) throw new Erro(400, "Coluna sem ] no Selector."); out.push({ t: "col", v: s.slice(i + 1, j).trim() }); i = j + 1; continue; }
    if ("(),".includes(c)) { out.push({ t: "p", v: c }); i++; continue; }
    if (c === "<" && s[i + 1] === ">") { out.push({ t: "p", v: "<>" }); i += 2; continue; }
    if (c === "=") { out.push({ t: "p", v: "=" }); i++; continue; }
    const m = s.slice(i).match(/^-?\d+(\.\d+)?/); if (m && /[\d-]/.test(c)) { out.push({ t: "num", v: m[0] }); i += m[0].length; continue; }
    const w = s.slice(i).match(/^[\p{L}_][\p{L}\p{N}_]*/u); if (w) { out.push({ t: "id", v: w[0] }); i += w[0].length; continue; }
    throw new Erro(400, "Caractere inesperado no Selector: " + c);
  }
  return out;
}
type No = { k: "fn"; n: string; a: No[] } | { k: "col"; v: string } | { k: "tcol"; tab: string; v: string } | { k: "str"; v: string } | { k: "num"; v: string } | { k: "bool"; v: boolean } | { k: "cmp"; op: string; l: No; r: No };
function analisar(s: string): No {
  const tk = tokens(s); let p = 0;
  const ver = () => tk[p], prox = () => tk[p++];
  const espera = (v: string) => { const t = prox(); if (!t || t.v !== v) throw new Erro(400, "Esperava " + v + " no Selector."); };
  function termo(): No {
    const t = prox(); if (!t) throw new Erro(400, "Selector incompleto.");
    if (t.t === "str") return { k: "str", v: t.v };
    if (t.t === "num") return { k: "num", v: t.v };
    if (t.t === "col") return { k: "col", v: t.v };
    if (t.t === "id") {
      const up = t.v.toUpperCase();
      if ((up === "TRUE" || up === "FALSE") && !(ver() && ver().v === "(")) return { k: "bool", v: up === "TRUE" };
      if (ver() && ver().t === "col") { const c = prox(); return { k: "tcol", tab: t.v, v: c.v }; }
      if (!ver() || ver().v !== "(") return { k: "str", v: t.v }; // nome solto (ex.: tabela em FILTER(ALUNOS, ...))
      espera("("); const a: No[] = [];
      if (ver() && ver().v !== ")") { a.push(expr()); while (ver() && ver().v === ",") { prox(); a.push(expr()); } }
      espera(")"); return { k: "fn", n: up, a };
    }
    if (t.v === "(") { const e = expr(); espera(")"); return e; }
    throw new Erro(400, "Trecho inesperado no Selector: " + t.v);
  }
  function expr(): No { const l = termo(); if (ver() && (ver().v === "=" || ver().v === "<>")) { const op = prox().v; return { k: "cmp", op, l, r: termo() }; } return l; }
  const e = expr(); if (p !== tk.length) throw new Erro(400, "Sobrou texto no fim do Selector.");
  return e;
}
const tabelaDe = (nome: string) => { const t = TABELAS[nome.replace(/^"|"$/g, "").toUpperCase()] || TABELAS[nome]; if (!t) throw new Erro(400, "Tabela não disponível: " + nome); return t; };
// [CPF] puro ou dentro de SUBSTITUTE/TRIM (como os fluxos tiram a máscara)
const ehCpf = (x: No): boolean => x.k === "col" ? x.v === "CPF" : x.k === "fn" && (x.n === "SUBSTITUTE" || x.n === "TRIM") && x.a.length > 0 && ehCpf(x.a[0]);

// ---------- tradução para SQL (valores sempre como parâmetros) ----------
async function traduzir(n: No, tab: string, alias: string, ps: unknown[], cpfs: Set<string>): Promise<string> {
  const cols = await colunas(tab);
  const par = (v: unknown) => { ps.push(v); return "$" + ps.length; };
  const colTxt = (t: string, a: string, c: string, cs: Map<string, Col>) => {
    const info = cs.get(c); if (!info) throw new Erro(400, "A coluna [" + c + "] não existe em " + t + ".");
    if (info.tipo === "date") return "coalesce(to_char(" + a + "." + qi(c) + ", 'DD/MM/YYYY'), '')";
    return "coalesce(" + a + "." + qi(c) + "::text, '')";
  };
  const T = (x: No) => traduzir(x, tab, alias, ps, cpfs);
  switch (n.k) {
    case "str": case "num": return par(n.v);
    case "bool": return n.v ? "true" : "false";
    case "col": return colTxt(tab, alias, n.v, cols);
    case "tcol": throw new Erro(400, "Referência Tabela[coluna] só dentro de SELECT ou INDEX.");
    case "cmp": {
      const l = await T(n.l), r = await T(n.r);
      // [Email] = "x" em ALUNOS também acha o aluno pelo e-mail do Moodle e pelos e-mails alternativos (conferência de duplicados dos fluxos)
      const ehEmail = (x: No) => x.k === "col" && x.v === "Email";
      if (tab === "alunos" && n.op === "=" && (ehEmail(n.l) || ehEmail(n.r))) {
        const outro = ehEmail(n.l) ? r : l;
        return "(public.cora_aluno_emails(" + alias + '."Email", ' + alias + '."EmailMoodle", ' + alias + '."EmailsAlternativos") @> array[lower(btrim(' + outro + "))])";
      }
      const igual = "(lower(" + l + ") " + (n.op === "=" ? "=" : "<>") + " lower(" + r + "))";
      // [CPF] = "x" em ALUNOS também acha pelos CPFs alternativos do aluno
      if (tab === "alunos" && n.op === "=" && ehCpf(n.l) !== ehCpf(n.r)) {
        const lado = ehCpf(n.l) ? n.r : n.l, d = lado.k === "str" || lado.k === "num" ? digitos(lado.v) : "";
        if (d.length === 11) {
          cpfs.add(d);
          return "(" + igual + " or (coalesce(" + alias + ".\"CPFsAlternativos\", '') <> '' and " + par(d) + "::text = any(public.cora_cpfs(" + alias + ".\"CPFsAlternativos\"))))";
        }
      }
      return igual;
    }
    case "fn": {
      const a = n.a;
      switch (n.n) {
        case "FILTER": throw new Erro(400, "FILTER só no início do Selector.");
        case "AND": case "OR": { if (!a.length) return n.n === "AND" ? "true" : "false"; const p = await Promise.all(a.map(T)); return "(" + p.join(n.n === "AND" ? " and " : " or ") + ")"; }
        case "NOT": return "(not " + await T(a[0]) + ")";
        case "ISBLANK": return "(" + await T(a[0]) + " = '')";
        case "ISNOTBLANK": return "(" + await T(a[0]) + " <> '')";
        case "STARTSWITH": { const s = await T(a[0]), x = await T(a[1]); return "(left(lower(" + s + "), length(" + x + ")) = lower(" + x + "))"; }
        case "ENDSWITH": { const s = await T(a[0]), x = await T(a[1]); return "(right(lower(" + s + "), length(" + x + ")) = lower(" + x + "))"; }
        case "CONTAINS": { const s = await T(a[0]), x = await T(a[1]); return "(strpos(lower(" + s + "), lower(" + x + ")) > 0)"; }
        case "LOWER": return "lower(" + await T(a[0]) + ")";
        case "UPPER": return "upper(" + await T(a[0]) + ")";
        case "TRIM": return "btrim(" + await T(a[0]) + ")";
        case "TEXT": return "(" + await T(a[0]) + ")::text";
        case "SUBSTITUTE": return "replace(" + await T(a[0]) + ", " + await T(a[1]) + ", " + await T(a[2]) + ")";
        case "CONCATENATE": return "concat(" + (await Promise.all(a.map(T))).join(", ") + ")";
        case "IN": {
          const e = await T(a[0]), alvo = a[1];
          if (alvo && alvo.k === "fn" && alvo.n === "LIST") {
            if (!alvo.a.length) return "false";
            const vs = await Promise.all(alvo.a.map(T)); return "(lower(" + e + ") in (" + vs.map(v => "lower(" + v + ")").join(", ") + "))";
          }
          if (alvo && alvo.k === "fn" && alvo.n === "SELECT") {
            const ref = alvo.a[0]; if (!ref || ref.k !== "tcol") throw new Erro(400, "SELECT precisa de Tabela[coluna].");
            const t2 = tabelaDe(ref.tab), c2 = await colunas(t2), a2 = "s" + ps.length + Math.floor(Math.random() * 1000);
            const cond = alvo.a[1] ? await traduzir(alvo.a[1], t2, a2, ps, cpfs) : "true";
            return "(lower(" + e + ") in (select lower(" + colTxt(t2, a2, ref.v, c2) + ") from public." + qi(t2) + " " + a2 + " where " + cond + "))";
          }
          throw new Erro(400, "IN precisa de LIST(...) ou SELECT(...).");
        }
        case "INDEX": {
          const ref = a[0]; if (!ref || ref.k !== "tcol") throw new Erro(400, "INDEX precisa de Tabela[coluna].");
          const t2 = tabelaDe(ref.tab), c2 = await colunas(t2), a2 = "x" + ps.length;
          const k = Math.max(1, parseInt(a[1] && "v" in a[1] ? String((a[1] as any).v) : "1", 10) || 1);
          return "(select " + colTxt(t2, a2, ref.v, c2) + " from public." + qi(t2) + " " + a2 + " limit 1 offset " + (k - 1) + ")";
        }
        default: throw new Erro(400, "Função do AppSheet não suportada no Cora Wainer: " + n.n + ".");
      }
    }
  }
}

// ---------- valores ----------
function saida(row: Record<string, unknown>, cols: Map<string, Col>) {
  const o: Record<string, string> = {};
  for (const [k, v] of Object.entries(row)) {
    if (OCULTAS.test(k)) continue;
    const t = cols.get(k)?.tipo;
    if (v == null) o[k] = "";
    else if (t === "date") { const d = v instanceof Date ? v : new Date(String(v)); o[k] = isNaN(+d) ? String(v) : d.toISOString().slice(0, 10); } // AAAA-MM-DD: os fluxos aceitam (o AppSheet devolvia MM/DD/AAAA)
    else if (v instanceof Date) o[k] = v.toISOString();
    else o[k] = typeof v === "object" ? JSON.stringify(v) : String(v);
  }
  return o;
}
function entrada(v: unknown, tipo: string): unknown {
  if (v === undefined) return undefined;
  if (v === null) return null;
  const s = typeof v === "string" ? v.trim() : v;
  if (tipo === "text") return typeof s === "string" ? s : (typeof s === "object" ? JSON.stringify(s) : String(s));
  if (s === "") return null;
  if (tipo === "date") { const t = String(s); let m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0");
    m = t.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[0]; throw new Erro(400, "Data inválida: " + t); }
  if (/integer|numeric|double|real|bigint|smallint/.test(tipo)) { const n = Number(String(s).replace(",", ".")); if (!isFinite(n)) throw new Erro(400, "Número inválido: " + s); return n; }
  if (tipo === "boolean") return /^(true|sim|1|yes|y|verdadeiro)$/i.test(String(s));
  return s;
}

// ---------- ações ----------
async function find(tab: string, selector: string) {
  const cols = await colunas(tab), ps: unknown[] = [], cpfs = new Set<string>();
  let onde = "true";
  const s = (selector || "").trim();
  if (s) {
    const arv = analisar(s);
    if (arv.k === "fn" && arv.n === "FILTER") {
      const alvo = arv.a[0], cond = arv.a[1];
      const nomeT = alvo ? (alvo.k === "str" ? alvo.v : alvo.k === "fn" ? alvo.n : (alvo as any).v) : "";
      if (tabelaDe(String(nomeT)) !== tab) throw new Erro(400, "O FILTER aponta para outra tabela.");
      onde = cond ? await traduzir(cond, tab, "t", ps, cpfs) : "true";
    } else onde = await traduzir(arv, tab, "t", ps, cpfs);
  }
  const rows = await sql.unsafe("select t.* from public." + qi(tab) + " t where " + onde + " limit 50000", ps as any[]);
  const out = rows.map((r: any) => saida(r, cols));
  // achado pelo CPF alternativo: devolve o CPF procurado, para o fluxo reconhecer o aluno e não criar outro cadastro
  if (tab === "alunos" && cpfs.size) for (const r of out) {
    if (cpfs.has(digitos(r.CPF))) continue;
    const alt = String(r.CPFsAlternativos || "").split(/[;,]/).map(digitos).find(x => cpfs.has(x));
    if (alt) r.CPF = alt.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  }
  return out;
}
async function gravar(tab: string, acao: string, rows: Record<string, unknown>[], origem: string) {
  if (!ESCRITA.has(tab)) throw new Erro(403, "Gravação em " + tab + " continua pelo AppSheet.");
  const cols = await colunas(tab);
  const pk = (await sql`select a.attname from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey) where i.indrelid = ${"public." + tab}::regclass and i.indisprimary`)[0]?.attname as string;
  return await sql.begin(async (tx: any) => {
    const [d] = await tx`select cora_dono_de(${tab}) as dono`;
    if (d.dono !== "cora") throw new Erro(409, "A tabela " + tab + " ainda pertence à planilha; grave pelo AppSheet.");
    await tx`select set_config('cora.origem', ${origem}, true), set_config('cora.por', ${"n8n · " + origem}, true)`;
    const out: Record<string, string>[] = [];
    for (const r of rows || []) {
      const dados: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(r)) { const c = cols.get(k); if (!c || OCULTAS.test(k)) continue; const x = entrada(v, c.tipo); if (x !== undefined) dados[k] = x; }
      const ks = Object.keys(dados);
      if (acao === "Add") {
        if (!ks.length) continue;
        const res = await tx.unsafe("insert into public." + qi(tab) + " (" + ks.map(qi).join(", ") + ") values (" + ks.map((_, i) => "$" + (i + 1)).join(", ") + ") returning *", ks.map(k => dados[k]) as any[]);
        out.push(...res.map((x: any) => saida(x, cols)));
      } else {
        const id = dados[pk]; if (id == null || id === "") throw new Erro(400, "Edit sem a chave " + pk + ".");
        const sets = ks.filter(k => k !== pk);
        const res = sets.length
          ? await tx.unsafe("update public." + qi(tab) + " set " + sets.map((k, i) => qi(k) + " = $" + (i + 1)).join(", ") + " where " + qi(pk) + " = $" + (sets.length + 1) + " returning *", [...sets.map(k => dados[k]), id] as any[])
          : await tx.unsafe("select * from public." + qi(tab) + " where " + qi(pk) + " = $1", [id] as any[]);
        out.push(...res.map((x: any) => saida(x, cols)));
      }
    }
    return out;
  });
}

Deno.serve(async (req) => {
  const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json", "x-cora-rota": "cora" } });
  try {
    if (req.method !== "POST") return json({ error: "Use POST." }, 405);
    const chave = (req.headers.get("apikey") || "").trim(), bearer = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
    const kApp = (req.headers.get("applicationaccesskey") || "").trim();
    const aceitas = [Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), ...(Deno.env.get("SUPABASE_SECRET_KEYS") ? Object.values(JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")!)) : [])].filter(Boolean) as string[];
    const servico = aceitas.some(k => k === chave || k === bearer);
    if (!servico && !(await chaveAppSheetValida(kApp))) return json({ error: "Sem autorização." }, 401);
    const m = new URL(req.url).pathname.match(/\/tables\/([^/]+)\/Action\/?$/);
    if (!m) return json({ error: "Endereço deve terminar em /tables/<TABELA>/Action." }, 404);
    const nomeT = decodeURIComponent(m[1]);
    const corpo = await req.json().catch(() => ({}));
    const acao = String(corpo.Action || "Find");
    const tab = TABELAS[nomeT.toUpperCase()] || TABELAS[nomeT];
    // Fica no AppSheet: aba não espelhada; gravação fora de alunos/matrículas/movimentações; essas três antes da virada.
    if (!tab) return await repassar(nomeT, corpo, kApp);
    if (ESCRITA.has(tab)) {
      const [d] = await sql`select cora_dono_de(${tab}) as dono`;
      if (d.dono !== "cora") return await repassar(nomeT, corpo, kApp);
    } else if (acao !== "Find") return await repassar(nomeT, corpo, kApp);
    const origem = (req.headers.get("x-cora-origem") || corpo?.Properties?.RunAsUserEmail || "API AppSheet (n8n)").slice(0, 120);
    if (acao === "Find") return json(await find(tab, corpo?.Properties?.Selector || ""));
    if (acao === "Add" || acao === "Edit") return json({ Rows: await gravar(tab, acao, corpo.Rows || [], origem) });
    return json({ error: "Ação não suportada no Cora Wainer: " + acao }, 400);
  } catch (e) {
    const st = e instanceof Erro ? e.status : 500;
    return json({ error: (e as Error).message }, st);
  }
});
