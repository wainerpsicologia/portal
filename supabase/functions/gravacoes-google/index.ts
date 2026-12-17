// Edge Function gravacoes-google: leva a agenda de gravações do Pedagógico (ped_gravacoes) para o Google Agenda do estúdio.
// Conta: agendaestudio@wainerpsicologia.com.br, pela mesma conta de serviço com delegação em todo o domínio da agenda-google
// (escopo calendar.events). Segredo: GOOGLE_SA_KEY.
// Quem chama:
//  - o banco, a cada gravação marcada, mudada, cancelada ou apagada (gatilho ped_gravacoes_google, cabeçalho x-segredo do Vault);
//  - o CORA Wainer, com o login de quem pode mexer nas gravações (botão "Sincronizar com o Google" da agenda): {todos: true}.
// Corpo: {id: "<uuid da gravação>"} | {apagar: "<id do evento>"} | {todos: true}.
// Agendada, Confirmada e Realizada ficam no Google; Reagendada e Cancelada saem de lá.
import { createClient } from "jsr:@supabase/supabase-js@2";

const AGENDA = "agendaestudio@wainerpsicologia.com.br";
const ESCOPO = "https://www.googleapis.com/auth/calendar.events";
const API = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
const PORTAL = "https://portal.wainerpsicologia.com.br/cora/#ped-gravacoes";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-segredo", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", ...CORS } });
const hex = async (t: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))).map((b) => b.toString(16).padStart(2, "0")).join("");
const b64url = (b: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof b === "string" ? new TextEncoder().encode(b) : new Uint8Array(b as ArrayBuffer);
  let s = ""; bytes.forEach((x) => s += String.fromCharCode(x));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
let chave: CryptoKey | null = null;
async function tokenDe(sa: { client_email: string; private_key: string; token_uri?: string }, email: string) {
  if (!chave) {
    const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")), (c) => c.charCodeAt(0));
    chave = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  }
  const agora = Math.floor(Date.now() / 1000), aud = sa.token_uri || "https://oauth2.googleapis.com/token";
  const corpo = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" })) + "." + b64url(JSON.stringify({ iss: sa.client_email, sub: email, scope: ESCOPO, aud, iat: agora, exp: agora + 3600 }));
  const ass = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", chave, new TextEncoder().encode(corpo));
  const r = await fetch(aud, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: corpo + "." + b64url(ass) }) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error_description || j.error || "token " + r.status);
  return j.access_token as string;
}
const curto = (t: string, n = 60) => { t = String(t || "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
const evId = (id: string) => "grv" + id.replace(/-/g, ""); // só 0-9 e a-v, como o Google exige

type Grav = { id: string; projeto_id: string; data: string; inicio: string | null; fim: string | null; modalidade: string; local: string | null; status: string; professor: string | null; operador: string | null; observacoes: string | null; google_evento_id: string | null; google_assinatura: string | null;
  ped_projetos: { titulo: string; curso_id: string | null; tipo_produto: string | null } | null };

// deno-lint-ignore no-explicit-any
async function sincronizar(sb: any, H: Record<string, string>, g: Grav) {
  const fica = ["Agendada", "Confirmada", "Realizada"].includes(g.status);
  const id = g.google_evento_id || evId(g.id);
  if (!fica) {
    if (g.google_evento_id) { const r = await fetch(API + "/" + id, { method: "DELETE", headers: H }); if (!r.ok && r.status !== 404 && r.status !== 410) throw new Error("Google (apagar): " + r.status); }
    await sb.from("ped_gravacoes").update({ google_evento_id: null, google_assinatura: null, google_erro: null, google_em: new Date().toISOString() }).eq("id", g.id);
    return "removida";
  }
  const p = g.ped_projetos || { titulo: "Gravação", curso_id: null, tipo_produto: null };
  const ini = (g.inicio || "09:00").slice(0, 5), fim = (g.fim || (ini < "12:00" ? "12:00" : "17:00")).slice(0, 5);
  const corpo = {
    summary: "🎬 " + curto(p.titulo) + (g.professor ? " · " + curto(g.professor, 40) : "") + (g.status === "Confirmada" ? " ✓" : g.status === "Realizada" ? " (realizada)" : ""),
    location: g.modalidade === "Remota" ? "Remota (online)" : (g.local || "Estúdio Wainer"),
    description: ["Gravação do Pedagógico · " + g.modalidade + " · " + g.status, p.tipo_produto ? "Produto: " + p.tipo_produto + (p.curso_id ? " (" + p.curso_id + ")" : "") : "",
      g.operador ? "Operador: " + g.operador : "", g.observacoes ? "Obs.: " + g.observacoes : "", "Marcada no CORA Wainer: " + PORTAL, "Para mudar, use o CORA Wainer (as mudanças feitas aqui no Google não voltam para o CORA Wainer)."].filter(Boolean).join("\n"),
    start: { dateTime: g.data + "T" + ini + ":00", timeZone: "America/Sao_Paulo" }, end: { dateTime: g.data + "T" + fim + ":00", timeZone: "America/Sao_Paulo" },
    colorId: g.modalidade === "Remota" ? "7" : "10", transparency: "opaque", extendedProperties: { private: { wainer_gravacao: g.id } },
  };
  const assin = await hex(JSON.stringify(corpo));
  if (g.google_evento_id && g.google_assinatura === assin) return "igual";
  let r = await fetch(API + "/" + id, { method: "PUT", headers: H, body: JSON.stringify(corpo) });
  if (r.status === 404) r = await fetch(API, { method: "POST", headers: H, body: JSON.stringify({ id, ...corpo }) });
  if (r.status === 409) r = await fetch(API + "/" + id, { method: "PUT", headers: H, body: JSON.stringify({ ...corpo, status: "confirmed" }) }); // evento apagado no Google: volta
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error("Google (gravar): " + (j.error?.message || r.status)); }
  await sb.from("ped_gravacoes").update({ google_evento_id: id, google_assinatura: assin, google_erro: null, google_em: new Date().toISOString() }).eq("id", g.id);
  return "gravada";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const seg = req.headers.get("x-segredo") || "";
  let pelo = "banco";
  if (!seg || !(await sb.rpc("ped_google_segredo_ok", { p: seg })).data) {
    // portal: quem está logado precisa poder mexer nas gravações
    const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const user = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: "Bearer " + token } }, auth: { persistSession: false } });
    const { data: pode } = await user.rpc("ped_pode_gravacoes");
    if (!pode) return json({ erro: "não autorizado" }, 401);
    pelo = "portal";
  }
  const bruto = Deno.env.get("GOOGLE_SA_KEY");
  if (!bruto) return json({ configurado: false, mensagem: "Falta o segredo GOOGLE_SA_KEY." });
  const pedido = await req.json().catch(() => ({})) as { id?: string; apagar?: string; todos?: boolean };
  let H: Record<string, string>;
  try { H = { Authorization: "Bearer " + await tokenDe(JSON.parse(bruto), AGENDA), "Content-Type": "application/json" }; }
  catch (e) { return json({ erro: "Não consegui entrar na agenda " + AGENDA + ": " + (e as Error).message }, 502); }

  if (pedido.apagar) {
    const r = await fetch(API + "/" + pedido.apagar, { method: "DELETE", headers: H });
    return json({ apagada: r.ok || r.status === 404 || r.status === 410 });
  }
  const sel = "id,projeto_id,data,inicio,fim,modalidade,local,status,professor,operador,observacoes,google_evento_id,google_assinatura,ped_projetos(titulo,curso_id,tipo_produto)";
  let lista: Grav[] = [];
  if (pedido.id) lista = ((await sb.from("ped_gravacoes").select(sel).eq("id", pedido.id)).data || []) as Grav[];
  else if (pedido.todos) {
    const de = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
    lista = ((await sb.from("ped_gravacoes").select(sel).gte("data", de).order("data")).data || []) as Grav[];
  }
  const res: Record<string, number> = { gravada: 0, igual: 0, removida: 0, erro: 0 }; const erros: string[] = [];
  for (const g of lista) {
    try { res[await sincronizar(sb, H, g)]++; }
    catch (e) { res.erro++; const m = String((e as Error).message || e); erros.push(g.data + ": " + m); await sb.from("ped_gravacoes").update({ google_erro: m.slice(0, 300), google_em: new Date().toISOString() }).eq("id", g.id); }
  }
  return json({ configurado: true, agenda: AGENDA, pelo, ...res, erros: erros.slice(0, 10) });
});
