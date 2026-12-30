// Edge Function feedback-reuniao: envia um feedback SCI (minha/sci.js) e marca a reunião no Google Agenda do supervisor,
// com a pessoa como convidada (aparece na agenda dos dois e o Google manda o convite). Também remarca.
// Só o autor do feedback, que ainda seja supervisor da pessoa, pode chamar (login do CORA Wainer; leitura pelas regras do banco).
// O evento é particular e não leva nada do conteúdo do feedback. Id do evento = "fb" + id do registro.
// Usa a mesma conta de serviço da agenda-google (segredo GOOGLE_SA_KEY, delegação em todo o domínio, escopo calendar.events).
// Corpo: {id, inicio: ISO com fuso, minutos, onde: "Google Meet" | "Presencial", local, mesmo_ocupado}
import { createClient } from "jsr:@supabase/supabase-js@2";

const DOMINIO = "wainerpsicologia.com.br";
const ESCOPO = "https://www.googleapis.com/auth/calendar.events";
const API = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", ...CORS } });
const b64url = (b: ArrayBuffer | string) => {
  const bytes = typeof b === "string" ? new TextEncoder().encode(b) : new Uint8Array(b);
  let s = ""; bytes.forEach((x) => s += String.fromCharCode(x));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
async function tokenDe(sa: { client_email: string; private_key: string; token_uri?: string }, email: string) {
  const agora = Math.floor(Date.now() / 1000), aud = sa.token_uri || "https://oauth2.googleapis.com/token";
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")), (c) => c.charCodeAt(0));
  const chave = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const corpo = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" })) + "." + b64url(JSON.stringify({ iss: sa.client_email, sub: email, scope: ESCOPO, aud, iat: agora, exp: agora + 3600 }));
  const ass = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", chave, new TextEncoder().encode(corpo));
  const r = await fetch(aud, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: corpo + "." + b64url(ass) }) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error_description || j.error || "token " + r.status);
  return j.access_token as string;
}
// tem compromisso no horário? (dia inteiro, recusado, "livre" e o próprio evento não contam)
async function ocupado(token: string, ini: Date, fim: Date, evento: string) {
  const u = API + "?" + new URLSearchParams({ timeMin: ini.toISOString(), timeMax: fim.toISOString(), singleEvents: "true", maxResults: "50" });
  const r = await fetch(u, { headers: { Authorization: "Bearer " + token } }); const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message || "agenda " + r.status);
  // deno-lint-ignore no-explicit-any
  return (j.items || []).some((e: any) => e.id !== evento && e.status !== "cancelled" && e.start?.dateTime && e.transparency !== "transparent"
    && !["workingLocation", "birthday"].includes(e.eventType)
    // deno-lint-ignore no-explicit-any
    && !(e.attendees || []).some((a: any) => a.self && a.responseStatus === "declined"));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const url = Deno.env.get("SUPABASE_URL")!, auth = req.headers.get("authorization") || "";
  const sb = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: u } = await sb.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
  const eu = u?.user?.email?.toLowerCase();
  if (!eu) return json({ erro: "Entre de novo no CORA Wainer." }, 401);
  try {
    const p = await req.json().catch(() => ({})) as { id?: string; inicio?: string; minutos?: number; onde?: string; local?: string; mesmo_ocupado?: boolean };
    // lê com o login da pessoa: valem as mesmas regras da tela
    const meu = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false }, global: { headers: { Authorization: auth } } });
    const { data: f } = await meu.from("fb_registros").select("id,pessoa,autor,sci,enviado_em,reuniao").eq("id", String(p.id || "")).maybeSingle();
    if (!f || !f.sci || f.autor !== eu) return json({ erro: "Este feedback não existe ou não é seu." });
    const { data: sup } = await meu.rpc("fb_sou_supervisor", { p_email: f.pessoa });
    if (sup !== true) return json({ erro: "Só o supervisor da pessoa pode enviar." });
    if (["situacao", "comportamento", "impacto"].some((k) => !String(f.sci[k] || "").trim())) return json({ erro: "Preencha Situação, Comportamento e Impacto antes de enviar." });
    if (!eu.endsWith("@" + DOMINIO)) return json({ erro: "A reunião só pode ser marcada por uma conta @" + DOMINIO + "." });
    const ini = new Date(String(p.inicio || "")), min = Number(p.minutos);
    if (isNaN(ini.getTime()) || ini.getTime() < Date.now()) return json({ erro: "Escolha um dia e horário que ainda não passaram." });
    if (![15, 30, 45, 60, 90].includes(min)) return json({ erro: "Escolha a duração da reunião." });
    const fim = new Date(ini.getTime() + min * 60e3), meet = p.onde !== "Presencial", local = String(p.local || "").trim().slice(0, 200);
    const bruto = Deno.env.get("GOOGLE_SA_KEY");
    if (!bruto) return json({ erro: "A ligação com o Google Agenda não está configurada. Avise os Sistemas." });
    const sa = JSON.parse(bruto), evento = "fb" + String(f.id).replace(/-/g, "");
    const token = await tokenDe(sa, eu);

    const { data: us } = await sb.from("portal_usuarios").select("email,nome").or("email.ilike." + eu + ",email.ilike." + f.pessoa);
    const nome = (e: string) => (us || []).find((x) => String(x.email).toLowerCase() === e)?.nome || e;
    if (!p.mesmo_ocupado) {
      const quem: string[] = [];
      if (await ocupado(token, ini, fim, evento)) quem.push("Você");
      // agenda da pessoa: se não der para ler (conta de fora da Wainer), segue sem conferir
      if (f.pessoa.endsWith("@" + DOMINIO)) { try { if (await ocupado(await tokenDe(sa, f.pessoa), ini, fim, evento)) quem.push(nome(f.pessoa).split(" ")[0]); } catch (_) { /* sem acesso à agenda */ } }
      if (quem.length) return json({ ocupado: quem });
    }

    const H = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
    const corpo: Record<string, unknown> = {
      summary: "Conversa de feedback · " + nome(eu).split(" ")[0] + " e " + nome(f.pessoa).split(" ")[0],
      description: "Conversa marcada pelo CORA Wainer. O registro fica na Minha área, visível só para vocês dois.\n\nhttps://cora.wainerpsicologia.com.br/minha/#feedbacks/" + f.id,
      start: { dateTime: ini.toISOString(), timeZone: "America/Sao_Paulo" }, end: { dateTime: fim.toISOString(), timeZone: "America/Sao_Paulo" },
      location: meet ? "" : (local || "Presencial"), attendees: [{ email: f.pessoa }], visibility: "private", transparency: "opaque", status: "confirmed",
      extendedProperties: { private: { wainer_feedback: String(f.id) } },
    };
    const novoMeet = { createRequest: { requestId: evento + "-" + Date.now().toString(36), conferenceSolutionKey: { type: "hangoutsMeet" } } };
    const q = "?conferenceDataVersion=1&sendUpdates=all";
    // já existe (remarcar, ou tentativa anterior que parou no meio)? altera; senão cria
    const at = await fetch(API + "/" + evento, { headers: H }); const atual = at.ok ? await at.json() : null;
    if (!at.ok && at.status !== 404) throw new Error("Google Agenda: " + at.status);
    if (meet) { if (!atual?.hangoutLink) corpo.conferenceData = novoMeet; } else if (atual) corpo.conferenceData = null;
    const r = atual ? await fetch(API + "/" + evento + q, { method: "PATCH", headers: H, body: JSON.stringify(corpo) })
      : await fetch(API + q, { method: "POST", headers: H, body: JSON.stringify({ id: evento, ...corpo }) });
    const ev = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error("Google Agenda: " + (ev.error?.message || r.status));

    const reuniao = { inicio: ini.toISOString(), fim: fim.toISOString(), onde: meet ? "Google Meet" : "Presencial", local: meet ? null : (local || null), link: meet ? (ev.hangoutLink || null) : null, agenda_link: ev.htmlLink || null, evento_id: evento };
    const { error } = await sb.rpc("fb_sci_enviar", { p_id: f.id, p_autor: eu, p_reuniao: reuniao });
    if (error) {
      if (!atual) await fetch(API + "/" + evento + "?sendUpdates=all", { method: "DELETE", headers: H }); // não deixa reunião de um feedback que não foi enviado
      throw new Error(error.message);
    }
    return json({ ok: true, reuniao, remarcada: !!f.enviado_em });
  } catch (e) { return json({ erro: String((e as Error).message || e) }); }
});
