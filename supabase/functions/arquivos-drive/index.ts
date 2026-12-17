// Edge Function arquivos-drive: "Meus arquivos" do CORA Wainer.
// Cada pessoa tem uma pasta própria e a pasta comum do setor dentro de um drive compartilhado do Google.
// Estrutura no drive:  <Setor>/Comum do setor   e   <Setor>/Pessoas/<Nome da pessoa>
// Acesso (dado pasta a pasta; as pessoas NÃO são membros do drive):
//   - cada pessoa: a própria pasta + a Comum do setor dela
//   - supervisor (permissão arquivos.equipe ou acesso total): também a pasta Pessoas do setor (vê as pastas da equipe)
//   - quem administra (membros do drive, ex.: direção): vê tudo direto no Google Drive
// Usa a mesma conta de serviço do Google Agenda (segredo GOOGLE_SA_KEY), com delegação em todo o domínio e o escopo
// https://www.googleapis.com/auth/drive. Pastas e acessos são criados em nome de quem configurou o drive (arq_config.admin_email);
// documentos e arquivos novos são criados em nome da própria pessoa.
// Corpo: {acao: "estado" | "listar" | "buscar" | "criar" | "enviar" | "configurar" | "sincronizar", ...}
import { createClient } from "jsr:@supabase/supabase-js@2";

const DOMINIO = "wainerpsicologia.com.br";
const ESCOPO = "https://www.googleapis.com/auth/drive";
const DRV = "https://www.googleapis.com/drive/v3";
const UP = "https://www.googleapis.com/upload/drive/v3/files";
const PASTA = "application/vnd.google-apps.folder";
const TIPOS: Record<string, string> = { doc: "application/vnd.google-apps.document", planilha: "application/vnd.google-apps.spreadsheet", apresentacao: "application/vnd.google-apps.presentation", formulario: "application/vnd.google-apps.form", pasta: PASTA };
const SETORES: Record<string, string> = { financeiro: "Financeiro", comercial: "Comercial", marketing: "Marketing", educacional: "Educacional", administrativo: "Administrativo", integracoes: "Integrações e sistemas", diretoria: "Diretoria", clinica: "Clínica", geral: "Geral" };
const CAMPOS = "id,name,mimeType,modifiedTime,webViewLink,iconLink,size,parents,lastModifyingUser(displayName,emailAddress)";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", ...CORS } });
class Erro extends Error { constructor(m: string, public status = 400) { super(m); } }

const b64url = (b: ArrayBuffer | string) => {
  const bytes = typeof b === "string" ? new TextEncoder().encode(b) : new Uint8Array(b);
  let s = ""; bytes.forEach((x) => s += String.fromCharCode(x));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
let chave: CryptoKey | null = null;
const tokens: Record<string, { t: string; ate: number }> = {};
// deno-lint-ignore no-explicit-any
async function tokenDe(sa: any, email: string) {
  const c = tokens[email]; if (c && c.ate > Date.now() + 60e3) return c.t;
  if (!chave) {
    const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")), (x) => x.charCodeAt(0));
    chave = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  }
  const agora = Math.floor(Date.now() / 1000), aud = sa.token_uri || "https://oauth2.googleapis.com/token";
  const corpo = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" })) + "." + b64url(JSON.stringify({ iss: sa.client_email, sub: email, scope: ESCOPO, aud, iat: agora, exp: agora + 3600 }));
  const ass = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", chave, new TextEncoder().encode(corpo));
  const r = await fetch(aud, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: corpo + "." + b64url(ass) }) });
  const j = await r.json();
  if (!r.ok) throw new Erro("Google não liberou a conta " + email + ": " + (j.error_description || j.error || r.status) + ". Confira a delegação em todo o domínio (escopo do Drive).", 502);
  tokens[email] = { t: j.access_token, ate: Date.now() + 3500e3 };
  return j.access_token as string;
}
// deno-lint-ignore no-explicit-any
async function g(sa: any, email: string, metodo: string, url: string, corpo?: unknown): Promise<any> {
  const r = await fetch(url, { method: metodo, headers: { Authorization: "Bearer " + await tokenDe(sa, email), "Content-Type": "application/json" }, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
  if (r.status === 204) return {};
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Erro("Google Drive: " + (j.error?.message || r.status), r.status === 404 ? 404 : 502); throw e; }
  return j;
}
const q = (s: string) => s.replace(/\\/g, "\\\\").replace(/'/g, "\\'");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const URL_SB = Deno.env.get("SUPABASE_URL")!;
    const sb = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const auth = req.headers.get("Authorization") || "";
    const usu = createClient(URL_SB, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await usu.auth.getUser();
    if (!user?.email) throw new Erro("Entre no CORA Wainer para usar os arquivos.", 401);
    const eu = String(user.email).toLowerCase();
    const { data: pessoa } = await sb.from("portal_usuarios").select("email,nome,setor,ativo").ilike("email", eu).maybeSingle();
    if (!pessoa?.ativo) throw new Erro("Seu acesso ao CORA Wainer não está ativo.", 403);
    const perms: string[] = (await usu.rpc("portal_permissoes")).data || [];
    const total = perms.includes("*"), podeConfig = total || perms.includes("config");
    const supervisor = total || perms.includes("arquivos.equipe");
    const body = await req.json().catch(() => ({}));
    const acao = String(body.acao || "estado");

    const { data: cfg } = await sb.from("arq_config").select("*").eq("id", 1).maybeSingle();
    const bruto = Deno.env.get("GOOGLE_SA_KEY");
    // deno-lint-ignore no-explicit-any
    let sa: any = null; try { sa = bruto ? JSON.parse(bruto) : null; } catch (_) { sa = null; }

    if (acao === "configurar") {
      if (!podeConfig) throw new Erro("Só quem tem Configurações gerais pode escolher o drive.", 403);
      if (!sa) throw new Erro("Falta a chave da conta de serviço do Google (GOOGLE_SA_KEY) no Supabase.", 409);
      const m = String(body.drive || "").match(/(?:folders\/|drives\/|id=)?([A-Za-z0-9_-]{15,})/);
      if (!m) throw new Erro("Cole o link do drive compartilhado (abra o drive no Google Drive e copie o endereço).");
      if (!eu.endsWith("@" + DOMINIO)) throw new Erro("Use uma conta @" + DOMINIO + ".");
      const d = await g(sa, eu, "GET", DRV + "/drives/" + m[1] + "?fields=id,name,capabilities");
      if (!d.capabilities?.canAddChildren || !d.capabilities?.canShare) throw new Erro("Você precisa ser Administrador (Gerente) do drive \"" + d.name + "\" para ligá-lo ao CORA Wainer.", 403);
      if (cfg?.drive_id && cfg.drive_id !== d.id) { await sb.from("arq_pastas").delete().neq("id", ""); }
      await sb.from("arq_config").upsert({ id: 1, drive_id: d.id, drive_nome: d.name, admin_email: eu, atualizado_por: eu, atualizado_em: new Date().toISOString() });
      return json({ ok: true, drive: { id: d.id, nome: d.name } });
    }

    if (!sa || !cfg?.drive_id || !cfg?.admin_email) {
      return json({ configurado: false, falta: !sa ? "chave" : "drive", podeConfig, drive: cfg?.drive_nome || null });
    }
    const ADM = cfg.admin_email as string, DRIVE = cfg.drive_id as string;

    // ---------- pastas ----------
    // deno-lint-ignore no-explicit-any
    async function garantir(tipo: string, setor: string, email: string | null, nome: string, pai: string): Promise<any> {
      let sel = sb.from("arq_pastas").select("*").eq("tipo", tipo).eq("setor", setor);
      sel = email ? sel.ilike("email", email) : sel.is("email", null);
      const { data: ja } = await sel.maybeSingle();
      if (ja) return ja;
      const f = await g(sa, ADM, "POST", DRV + "/files?supportsAllDrives=true&fields=id,name", { name: nome, mimeType: PASTA, parents: [pai] });
      const row = { id: f.id, tipo, setor, email: email ? email.toLowerCase() : null, nome };
      await sb.from("arq_pastas").insert(row);
      return row;
    }
    // deno-lint-ignore no-explicit-any
    async function prepararPessoa(p: any, sup: boolean) {
      const email = String(p.email).toLowerCase();
      const setor = SETORES[p.setor] ? p.setor : "geral";
      const raiz = await garantir("setor", setor, null, SETORES[setor], DRIVE);
      const comum = await garantir("comum", setor, null, "Comum do setor", raiz.id);
      const pessoas = await garantir("pessoas", setor, null, "Pessoas", raiz.id);
      let { data: minha } = await sb.from("arq_pastas").select("*").eq("tipo", "pessoal").ilike("email", email).maybeSingle();
      if (minha && minha.setor !== setor) {
        const { data: velha } = await sb.from("arq_pastas").select("id").eq("tipo", "pessoas").eq("setor", minha.setor).maybeSingle();
        await g(sa, ADM, "PATCH", DRV + "/files/" + minha.id + "?supportsAllDrives=true&addParents=" + pessoas.id + (velha ? "&removeParents=" + velha.id : ""), {});
        await sb.from("arq_pastas").update({ setor }).eq("id", minha.id); minha.setor = setor;
      }
      if (!minha) minha = await garantir("pessoal", setor, email, String(p.nome || email.split("@")[0]).trim(), pessoas.id);
      const quer = new Set<string>([minha.id, comum.id]); if (sup) quer.add(pessoas.id);
      await acessos(email, quer);
      return { minha, comum, pessoas, setor };
    }
    async function acessos(email: string, quer: Set<string>) {
      const { data: tem } = await sb.from("arq_acessos").select("*").ilike("email", email);
      for (const a of tem || []) {
        if (quer.has(a.pasta_id)) { quer.delete(a.pasta_id); continue; }
        try { await g(sa, ADM, "DELETE", DRV + "/files/" + a.pasta_id + "/permissions/" + a.permissao_id + "?supportsAllDrives=true"); } catch (e) { if ((e as Erro).status !== 404) throw e; }
        await sb.from("arq_acessos").delete().eq("pasta_id", a.pasta_id).ilike("email", email);
      }
      for (const id of quer) {
        const pm = await g(sa, ADM, "POST", DRV + "/files/" + id + "/permissions?supportsAllDrives=true&sendNotificationEmail=false&fields=id", { type: "user", role: "writer", emailAddress: email });
        await sb.from("arq_acessos").upsert({ pasta_id: id, email, permissao_id: pm.id, papel: "writer" });
      }
    }

    if (acao === "sincronizar") {
      if (!podeConfig) throw new Erro("Só quem tem Configurações gerais pode revisar os acessos.", 403);
      const { data: todos } = await sb.from("portal_usuarios").select("email,nome,setor,ativo,grupo,permissoes_extras");
      const { data: grupos } = await sb.from("portal_grupos").select("id,permissoes");
      const pg = Object.fromEntries((grupos || []).map((x) => [x.id, x.permissoes || []]));
      let ok = 0, tirados = 0; const erros: string[] = [];
      for (const u of todos || []) {
        const email = String(u.email || "").toLowerCase(); if (!email) continue;
        try {
          if (!u.ativo) { const { count } = await sb.from("arq_acessos").select("*", { count: "exact", head: true }).ilike("email", email); if (count) { await acessos(email, new Set()); tirados++; } continue; }
          if (!email.endsWith("@" + DOMINIO)) continue;
          const pp = [...(pg[u.grupo] || []), ...(u.permissoes_extras || [])];
          await prepararPessoa(u, pp.includes("*") || pp.includes("arquivos.equipe")); ok++;
        } catch (e) { erros.push(email + ": " + (e as Error).message); }
      }
      return json({ ok, tirados, erros });
    }

    if (!eu.endsWith("@" + DOMINIO)) throw new Erro("Os arquivos ficam no Google da Wainer: entre com uma conta @" + DOMINIO + ".", 403);
    const meu = await prepararPessoa(pessoa, supervisor);
    // pastas que posso abrir no CORA Wainer
    const raizes: { id: string; nome: string; tipo: string; dono?: string }[] = [
      { id: meu.minha.id, nome: "Minha pasta", tipo: "pessoal" },
      { id: meu.comum.id, nome: "Comum · " + SETORES[meu.setor], tipo: "comum" },
    ];
    if (supervisor) {
      const { data: eq } = await sb.from("arq_pastas").select("id,nome,email").eq("tipo", "pessoal").eq("setor", meu.setor).order("nome");
      for (const x of eq || []) if (x.id !== meu.minha.id) raizes.push({ id: x.id, nome: x.nome, tipo: "equipe", dono: x.email });
    }
    const ids = new Set(raizes.map((r) => r.id));
    const pais: Record<string, string[]> = {};
    async function permitido(id: string, n = 0): Promise<boolean> {
      if (ids.has(id)) return true;
      if (n > 12 || id === DRIVE) return false;
      if (!pais[id]) pais[id] = (await g(sa, ADM, "GET", DRV + "/files/" + id + "?supportsAllDrives=true&fields=parents")).parents || [];
      for (const p of pais[id]) if (await permitido(p, n + 1)) return true;
      return false;
    }
    async function exigir(id: string) { if (!id || !(await permitido(id))) throw new Erro("Você não tem acesso a essa pasta.", 403); }
    const registrar = (a: string, f: { id?: string; name?: string }, pasta: string) => sb.from("arq_registros").insert({ email: eu, acao: a, arquivo_id: f.id, nome: f.name, pasta_id: pasta });

    if (acao === "estado") return json({ configurado: true, podeConfig, supervisor, drive: cfg.drive_nome, setor: SETORES[meu.setor], pastas: raizes });

    if (acao === "listar") {
      const pasta = String(body.pasta || meu.minha.id); await exigir(pasta);
      const r = await g(sa, ADM, "GET", DRV + "/files?" + new URLSearchParams({ q: "'" + q(pasta) + "' in parents and trashed=false", corpora: "drive", driveId: DRIVE, includeItemsFromAllDrives: "true", supportsAllDrives: "true", orderBy: "folder,modifiedTime desc", pageSize: "200", fields: "files(" + CAMPOS + ")" }));
      const info = ids.has(pasta) ? null : await g(sa, ADM, "GET", DRV + "/files/" + pasta + "?supportsAllDrives=true&fields=id,name,parents,webViewLink");
      return json({ pasta: info || { id: pasta, webViewLink: "https://drive.google.com/drive/folders/" + pasta }, arquivos: r.files || [] });
    }

    if (acao === "buscar") {
      const termo = String(body.q || "").trim(); if (termo.length < 2) return json({ arquivos: [] });
      const r = await g(sa, ADM, "GET", DRV + "/files?" + new URLSearchParams({ q: "name contains '" + q(termo) + "' and trashed=false", corpora: "drive", driveId: DRIVE, includeItemsFromAllDrives: "true", supportsAllDrives: "true", orderBy: "modifiedTime desc", pageSize: "60", fields: "files(" + CAMPOS + ")" }));
      const vale = [];
      // deno-lint-ignore no-explicit-any
      for (const f of (r.files || []) as any[]) { if (vale.length >= 30) break; if ((f.parents || []).length && await permitido(f.parents[0])) vale.push(f); }
      return json({ arquivos: vale });
    }

    if (acao === "criar") {
      const pasta = String(body.pasta || meu.minha.id); await exigir(pasta);
      const mime = TIPOS[String(body.tipo)]; if (!mime) throw new Erro("Tipo de arquivo desconhecido.");
      const nome = String(body.nome || "").trim().slice(0, 200) || "Sem título";
      const meta = { name: nome, mimeType: mime, parents: [pasta] };
      let f; try { f = await g(sa, eu, "POST", DRV + "/files?supportsAllDrives=true&fields=" + CAMPOS, meta); }
      catch (_) { f = await g(sa, ADM, "POST", DRV + "/files?supportsAllDrives=true&fields=" + CAMPOS, meta); }
      await registrar("criou", f, pasta);
      return json({ arquivo: f });
    }

    if (acao === "enviar") {
      const pasta = String(body.pasta || meu.minha.id); await exigir(pasta);
      const nome = String(body.nome || "arquivo").slice(0, 200), tipo = String(body.mime || "application/octet-stream");
      const bin = Uint8Array.from(atob(String(body.base64 || "")), (c) => c.charCodeAt(0));
      if (bin.length > 25 * 1024 * 1024) throw new Erro("Arquivo maior que 25 MB: envie direto pelo Google Drive.");
      const lim = "wainer" + crypto.randomUUID().replace(/-/g, "");
      const ini = new TextEncoder().encode("--" + lim + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" + JSON.stringify({ name: nome, parents: [pasta] }) + "\r\n--" + lim + "\r\nContent-Type: " + tipo + "\r\n\r\n");
      const fim = new TextEncoder().encode("\r\n--" + lim + "--");
      const corpo = new Uint8Array(ini.length + bin.length + fim.length); corpo.set(ini); corpo.set(bin, ini.length); corpo.set(fim, ini.length + bin.length);
      const subir = async (quem: string) => {
        const r = await fetch(UP + "?uploadType=multipart&supportsAllDrives=true&fields=" + CAMPOS, { method: "POST", headers: { Authorization: "Bearer " + await tokenDe(sa, quem), "Content-Type": "multipart/related; boundary=" + lim }, body: corpo });
        const j = await r.json().catch(() => ({})); if (!r.ok) throw new Erro("Google Drive: " + (j.error?.message || r.status), 502); return j;
      };
      let f; try { f = await subir(eu); } catch (_) { f = await subir(ADM); }
      await registrar("enviou", f, pasta);
      return json({ arquivo: f });
    }

    throw new Erro("Ação desconhecida.");
  } catch (e) {
    const er = e as Erro;
    return json({ erro: er.message || String(e), status: er.status || 500 });
  }
});
