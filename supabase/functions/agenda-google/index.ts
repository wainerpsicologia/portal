// Edge Function agenda-google: copia o Google Agenda de cada pessoa do CORA Wainer para a tabela agenda_externa,
// que aparece na "Minha agenda" do Início. Usa uma conta de serviço do Google com delegação em todo o domínio
// (Google Workspace › Segurança › Controles de API › Delegação em todo o domínio).
// Escopo autorizado: calendar.events (lê os compromissos e grava as sessões da clínica de quem pediu "Enviar minhas sessões").
// Segredo: GOOGLE_SA_KEY (o JSON da chave da conta de serviço).
// Chamada pelo n8n a cada 15 minutos com a chave de serviço do Supabase. Corpo opcional: {"email": "fulano@wainerpsicologia.com.br"} para uma pessoa só.
// Também grava os prazos dos chamados de sistemas abertos (Chamados do CORA Wainer; os do Departamento Pessoal não entram) como eventos de dia inteiro no Google Agenda de sistemas@:
// muda o prazo ou o status → o evento muda; chamado concluído ou cancelado → o evento sai (tabela chamado_google_eventos).
// Também pode ser chamada pelo próprio psicólogo (login do CORA Wainer, botão "Atualizar agora" na Minha agenda): só lê e envia a agenda dele.
import { createClient } from "jsr:@supabase/supabase-js@2";

const DOMINIO = "wainerpsicologia.com.br";
const ESCOPO = "https://www.googleapis.com/auth/calendar.events";
const API = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", ...CORS } });
const hex = async (t: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))).map((b) => b.toString(16).padStart(2, "0")).join("");
const curto = (n: string) => { const p = String(n || "").trim().split(/\s+/); const f = (x: string) => x.charAt(0).toUpperCase() + x.slice(1).toLowerCase(); return p.length > 1 ? f(p[0]) + " " + p[p.length - 1].charAt(0).toUpperCase() + "." : f(p[0] || ""); };
const b64url = (b: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof b === "string" ? new TextEncoder().encode(b) : new Uint8Array(b as ArrayBuffer);
  let s = ""; bytes.forEach((x) => s += String.fromCharCode(x));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

let chave: CryptoKey | null = null;
async function chavePrivada(pem: string) {
  if (chave) return chave;
  const der = Uint8Array.from(atob(pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")), (c) => c.charCodeAt(0));
  chave = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  return chave;
}
async function tokenDe(sa: { client_email: string; private_key: string; token_uri?: string }, email: string) {
  const agora = Math.floor(Date.now() / 1000), aud = sa.token_uri || "https://oauth2.googleapis.com/token";
  const corpo = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" })) + "." + b64url(JSON.stringify({ iss: sa.client_email, sub: email, scope: ESCOPO, aud, iat: agora, exp: agora + 3600 }));
  const ass = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", await chavePrivada(sa.private_key), new TextEncoder().encode(corpo));
  const r = await fetch(aud, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: corpo + "." + b64url(ass) }) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error_description || j.error || "token " + r.status);
  return j.access_token as string;
}

type Pro = { id: string; email: string | null; email_login: string | null; status: string; prefs: { google_conectado: boolean; google_enviar: boolean; google_email: string | null } };
const contaDo = (p: Pro) => [p.prefs.google_email, p.email_login, p.email].map((e) => String(e || "").toLowerCase()).find((e) => e.endsWith("@" + DOMINIO)) || "";

// sessões da clínica → Google Agenda do psicólogo (evento particular; some quando a sessão é desmarcada)
// deno-lint-ignore no-explicit-any
async function enviarSessoes(sb: any, sa: any, p: Pro, ligado: boolean) {
  const email = contaDo(p); if (!email) return { email, erro: "sem conta @" + DOMINIO };
  const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10), ate = new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10);
  const ss = ligado ? ((await sb.from("clin_sessoes").select("id,data,inicio,fim,status,modalidade,sala_id,servico_id,clin_pacientes(nome)").eq("profissional_id", p.id).gte("data", hoje).lte("data", ate)).data || []) : [];
  const ja = (await sb.from("clin_google_eventos").select("*").eq("email", email)).data || [];
  const [{ data: sv }, { data: sl }] = await Promise.all([sb.from("clin_servicos").select("id,nome"), sb.from("clin_salas").select("id,nome")]);
  const nomeSv = Object.fromEntries((sv || []).map((x: { id: string; nome: string }) => [x.id, x.nome])), nomeSl = Object.fromEntries((sl || []).map((x: { id: string; nome: string }) => [x.id, x.nome]));
  const at = await tokenDe(sa, email); const H = { Authorization: "Bearer " + at, "Content-Type": "application/json" };
  let gravadas = 0, removidas = 0; const vivas = new Set<string>();
  for (const s of ss) {
    if (s.status === "Desmarcado" || s.status === "Falta justificada") continue;
    vivas.add(s.id);
    const id = "clin" + (await hex(s.id)).slice(0, 40);
    const local = s.modalidade === "Online" ? "Online" : "Clínica Wainer" + (s.sala_id && nomeSl[s.sala_id] ? " · " + nomeSl[s.sala_id] : "");
    const corpo = { summary: "Sessão · " + curto(s.clin_pacientes?.nome || "") + (s.status === "Confirmado" ? " ✓" : ""), location: local,
      description: "Marcada no CORA Wainer (Clínica). " + (nomeSv[s.servico_id] || "") + " · " + s.status + ".\nAlterações de horário: pela recepção ou pela Minha agenda do CORA Wainer.",
      start: { dateTime: s.data + "T" + String(s.inicio).slice(0, 8), timeZone: "America/Sao_Paulo" }, end: { dateTime: s.data + "T" + String(s.fim).slice(0, 8), timeZone: "America/Sao_Paulo" },
      visibility: "private", transparency: "opaque", extendedProperties: { private: { wainer_sessao: s.id } } };
    const assin = await hex(JSON.stringify(corpo)), atual = ja.find((x: { sessao_id: string }) => x.sessao_id === s.id);
    if (atual && atual.assinatura === assin) continue;
    let r = await fetch(API + "/" + id, { method: "PUT", headers: H, body: JSON.stringify(corpo) });
    if (r.status === 404) r = await fetch(API, { method: "POST", headers: H, body: JSON.stringify({ id, ...corpo }) });
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error("Google (gravar): " + (j.error?.message || r.status)); }
    await sb.from("clin_google_eventos").upsert({ sessao_id: s.id, email, evento_id: id, assinatura: assin, atualizado_em: new Date().toISOString() });
    gravadas++;
  }
  // o que não está mais marcado (ou se desligou o envio) sai do Google
  for (const x of ja) {
    if (vivas.has(x.sessao_id)) continue;
    const { data: ses } = await sb.from("clin_sessoes").select("data,status").eq("id", x.sessao_id).maybeSingle();
    if (ses && ses.data < hoje && ses.status !== "Desmarcado") continue; // sessão que já passou: fica no Google como histórico
    const r = await fetch(API + "/" + x.evento_id, { method: "DELETE", headers: H });
    if (!r.ok && r.status !== 404 && r.status !== 410) continue;
    await sb.from("clin_google_eventos").delete().eq("sessao_id", x.sessao_id); removidas++;
  }
  return { email, gravadas, removidas };
}

// prazos dos chamados → Google Agenda de sistemas@ (evento de dia inteiro no dia do prazo)
const AGENDA_SISTEMAS = "sistemas@" + DOMINIO;
const PRIO_EMOJI: Record<string, string> = { Urgente: "🔴", Alta: "🟠", "Média": "🟡", Baixa: "🟢" };
// deno-lint-ignore no-explicit-any
async function enviarChamados(sb: any, sa: any) {
  const { data: cs, error } = await sb.from("chamados").select("id,titulo,prioridade,status,prazo,responsavel,sistema,solicitante").eq("area", "sistemas").not("status", "in", "(Concluído,Cancelado)").not("prazo", "is", null);
  if (error) throw new Error(error.message);
  const ja = (await sb.from("chamado_google_eventos").select("*")).data || [];
  const { data: us } = await sb.from("portal_usuarios").select("email,nome");
  const nome = (e: string) => ((us || []).find((u: { email: string }) => String(u.email).toLowerCase() === String(e || "").toLowerCase()) || {}).nome || e || "";
  const at = await tokenDe(sa, AGENDA_SISTEMAS); const H = { Authorization: "Bearer " + at, "Content-Type": "application/json" };
  let gravados = 0, removidos = 0; const vivos = new Set<number>();
  for (const c of cs || []) {
    vivos.add(c.id);
    const id = "cham" + (await hex("chamado:" + c.id)).slice(0, 40);
    const fimDia = new Date(c.prazo + "T12:00:00Z"); fimDia.setUTCDate(fimDia.getUTCDate() + 1);
    const corpo = { summary: (PRIO_EMOJI[c.prioridade] || "") + " Prazo do chamado #" + c.id + " · " + c.titulo,
      description: "Prioridade " + c.prioridade + " · " + c.status + " · " + (c.sistema || "") + "\nResponsável: " + (c.responsavel ? nome(c.responsavel) : "ninguém ainda") + "\nAberto por: " + nome(c.solicitante) + "\n\nhttps://cora.wainerpsicologia.com.br/chamados/#" + c.id,
      start: { date: c.prazo }, end: { date: fimDia.toISOString().slice(0, 10) }, transparency: "transparent",
      extendedProperties: { private: { wainer_chamado: String(c.id) } } };
    const assin = await hex(JSON.stringify(corpo)), atual = ja.find((x: { chamado_id: number }) => x.chamado_id === c.id);
    if (atual && atual.assinatura === assin) continue;
    let r = await fetch(API + "/" + id, { method: "PUT", headers: H, body: JSON.stringify(corpo) });
    if (r.status === 404) r = await fetch(API, { method: "POST", headers: H, body: JSON.stringify({ id, ...corpo }) });
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error("Google (chamado #" + c.id + "): " + (j.error?.message || r.status)); }
    await sb.from("chamado_google_eventos").upsert({ chamado_id: c.id, evento_id: id, assinatura: assin, atualizado_em: new Date().toISOString() });
    gravados++;
  }
  for (const x of ja) {
    if (vivos.has(x.chamado_id)) continue;
    const r = await fetch(API + "/" + x.evento_id, { method: "DELETE", headers: H });
    if (!r.ok && r.status !== 404 && r.status !== 410) continue;
    await sb.from("chamado_google_eventos").delete().eq("chamado_id", x.chamado_id); removidos++;
  }
  return { email: AGENDA_SISTEMAS, gravados, removidos };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  // o n8n (chave de serviço do Supabase) roda para todos; o psicólogo logado roda só para ele
  const srv = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  let secretas: string[] = []; try { secretas = Object.values(JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}")) as string[]; } catch (_) { /* sem chaves novas */ }
  const apikey = req.headers.get("apikey") || "", bearer = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const validas = [srv, ...secretas].filter(Boolean);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, srv!, { auth: { persistSession: false } });
  let soEmail = "";
  if (!validas.some((k) => k === apikey || k === bearer)) {
    const { data: u } = await sb.auth.getUser(bearer);
    if (!u?.user?.email) return json({ erro: "não autorizado" }, 401);
    soEmail = u.user.email.toLowerCase();
  }

  const bruto = Deno.env.get("GOOGLE_SA_KEY");
  if (!bruto) return json({ configurado: false, mensagem: "Falta o segredo GOOGLE_SA_KEY (chave da conta de serviço do Google)." });
  const sa = JSON.parse(bruto);
  const pedido = await req.json().catch(() => ({})) as { email?: string };

  const { data: us, error } = await sb.from("portal_usuarios").select("email,ativo");
  if (error) return json({ erro: error.message }, 500);
  const { data: prosB } = await sb.from("clin_profissionais").select("id,email,email_login,status,prefs:clin_profissional_prefs(google_conectado,google_enviar,google_email)");
  const pros = ((prosB || []) as (Omit<Pro, "prefs"> & { prefs: Pro["prefs"] | Pro["prefs"][] | null })[])
    .map((p) => ({ ...p, prefs: (Array.isArray(p.prefs) ? p.prefs[0] : p.prefs) || { google_conectado: false, google_enviar: false, google_email: null } })) as Pro[];
  const conectados = pros.filter((p) => p.status === "Ativo" && p.prefs.google_conectado);
  let emails = (us || []).filter((u) => u.ativo !== false && String(u.email || "").toLowerCase().endsWith("@" + DOMINIO)).map((u) => String(u.email).toLowerCase());
  for (const p of conectados) { const c = contaDo(p); if (c && !emails.includes(c)) emails.push(c); }
  let alvoPros = pros.filter((p) => p.status === "Ativo");
  if (soEmail) {
    const eu = conectados.find((p) => [p.email, p.email_login].map((e) => String(e || "").toLowerCase()).includes(soEmail));
    if (!eu) return json({ erro: "Só o psicólogo com a Google Agenda conectada na Minha agenda pode atualizar." }, 403);
    emails = [contaDo(eu)]; alvoPros = [eu];
  } else if (pedido.email) emails = emails.filter((e) => e === pedido.email!.toLowerCase());

  const ini = new Date(Date.now() - 30 * 864e5), fim = new Date(Date.now() + 120 * 864e5);
  const res: { email: string; eventos?: number; erro?: string }[] = [];
  for (const email of emails) {
    try {
      const at = await tokenDe(sa, email);
      const itens: Record<string, unknown>[] = []; let pagina = "";
      do {
        const u = new URL("https://www.googleapis.com/calendar/v3/calendars/primary/events");
        u.search = new URLSearchParams({ timeMin: ini.toISOString(), timeMax: fim.toISOString(), singleEvents: "true", orderBy: "startTime", maxResults: "2500", ...(pagina ? { pageToken: pagina } : {}) }).toString();
        const r = await fetch(u, { headers: { Authorization: "Bearer " + at } }); const j = await r.json();
        if (!r.ok) throw new Error(j.error?.message || "agenda " + r.status);
        for (const e of j.items || []) {
          if (e.status === "cancelled" || !e.start) continue;
          if (String(e.id || "").startsWith("clin")) continue; // sessões que o próprio portal enviou
          if ((e.attendees || []).some((a: { self?: boolean; responseStatus?: string }) => a.self && a.responseStatus === "declined")) continue;
          const dia = !!e.start.date;
          itens.push({ email, origem: "google", id_evento: e.id, titulo: e.summary || (e.visibility === "private" ? "(particular)" : "(sem título)"),
            inicio: dia ? e.start.date + "T12:00:00-03:00" : e.start.dateTime, fim: dia ? (e.end?.date || e.start.date) + "T12:00:00-03:00" : (e.end?.dateTime || e.start.dateTime),
            dia_inteiro: dia, local: e.location || (e.hangoutLink ? "Google Meet" : null), link: e.hangoutLink || e.htmlLink || null, atualizado_em: new Date().toISOString() });
        }
        pagina = j.nextPageToken || "";
      } while (pagina);
      // troca a janela inteira da pessoa: o que saiu do Google sai daqui também
      const d = await sb.from("agenda_externa").delete().eq("email", email).eq("origem", "google").gte("inicio", ini.toISOString()).lte("inicio", fim.toISOString());
      if (d.error) throw new Error(d.error.message);
      for (let i = 0; i < itens.length; i += 500) { const w = await sb.from("agenda_externa").upsert(itens.slice(i, i + 500)); if (w.error) throw new Error(w.error.message); }
      res.push({ email, eventos: itens.length });
    } catch (e) { res.push({ email, erro: String((e as Error).message || e) }); }
  }
  // envio das sessões (quem pediu) e retirada (quem desligou e ainda tem sessões no Google)
  const envios: { email: string; gravadas?: number; removidas?: number; erro?: string }[] = [];
  const { data: comEventos } = await sb.from("clin_google_eventos").select("email");
  const comEv = new Set((comEventos || []).map((x: { email: string }) => x.email));
  for (const p of alvoPros) {
    const ligado = p.prefs.google_conectado && p.prefs.google_enviar;
    if (!ligado && !comEv.has(contaDo(p))) continue;
    if (!soEmail && pedido.email && contaDo(p) !== pedido.email.toLowerCase()) continue;
    try { envios.push(await enviarSessoes(sb, sa, p, ligado)); } catch (e) { envios.push({ email: contaDo(p), erro: String((e as Error).message || e) }); }
  }
  // prazos dos chamados na agenda de sistemas@ (só na rodada geral do n8n, ou quando pedem sistemas@)
  let chamados: { email: string; gravados?: number; removidos?: number; erro?: string } | null = null;
  if (!soEmail && (!pedido.email || pedido.email.toLowerCase() === AGENDA_SISTEMAS)) {
    try { chamados = await enviarChamados(sb, sa); } catch (e) { chamados = { email: AGENDA_SISTEMAS, erro: String((e as Error).message || e) }; }
  }
  const erros = [...res.filter((r) => r.erro), ...envios.filter((r) => r.erro), ...(chamados && chamados.erro ? [chamados] : [])];
  return json({ configurado: true, pessoas: res.length, com_erro: erros.length, erros, eventos: res.reduce((t, r) => t + (r.eventos || 0), 0), sessoes_enviadas: envios.reduce((t, r) => t + (r.gravadas || 0), 0), envios, chamados });
});
