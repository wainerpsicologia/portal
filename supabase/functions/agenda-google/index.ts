// Edge Function agenda-google: copia o Google Agenda de cada pessoa do portal para a tabela agenda_externa,
// que aparece na "Minha agenda" do Início. Usa uma conta de serviço do Google com delegação em todo o domínio
// (Google Workspace › Segurança › Controles de API › Delegação em todo o domínio, escopo calendar.readonly).
// Segredo: GOOGLE_SA_KEY (o JSON da chave da conta de serviço). Só roda com a chave de serviço do Supabase (credencial do n8n).
// Chamada pelo n8n a cada 15 minutos. Corpo opcional: {"email": "fulano@wainerpsicologia.com.br"} para uma pessoa só.
import { createClient } from "jsr:@supabase/supabase-js@2";

const DOMINIO = "wainerpsicologia.com.br";
const ESCOPO = "https://www.googleapis.com/auth/calendar.readonly";
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });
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

Deno.serve(async (req) => {
  // só quem tem a chave de serviço do Supabase (o n8n) pode rodar
  const srv = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  let secretas: string[] = []; try { secretas = Object.values(JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}")) as string[]; } catch (_) { /* sem chaves novas */ }
  const apikey = req.headers.get("apikey") || "", bearer = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const validas = [srv, ...secretas].filter(Boolean);
  if (!validas.some((k) => k === apikey || k === bearer)) return json({ erro: "não autorizado" }, 401);

  const bruto = Deno.env.get("GOOGLE_SA_KEY");
  if (!bruto) return json({ configurado: false, mensagem: "Falta o segredo GOOGLE_SA_KEY (chave da conta de serviço do Google)." });
  const sa = JSON.parse(bruto);
  const pedido = await req.json().catch(() => ({})) as { email?: string };

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, srv!, { auth: { persistSession: false } });
  const { data: us, error } = await sb.from("portal_usuarios").select("email,ativo");
  if (error) return json({ erro: error.message }, 500);
  let emails = (us || []).filter((u) => u.ativo !== false && String(u.email || "").toLowerCase().endsWith("@" + DOMINIO)).map((u) => String(u.email).toLowerCase());
  if (pedido.email) emails = emails.filter((e) => e === pedido.email!.toLowerCase());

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
  const erros = res.filter((r) => r.erro);
  return json({ configurado: true, pessoas: res.length, com_erro: erros.length, erros, eventos: res.reduce((t, r) => t + (r.eventos || 0), 0) });
});
