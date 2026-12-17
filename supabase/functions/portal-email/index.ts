// Portal Wainer · portal-email
// Envia os e-mails do portal (fila portal_email_fila) pelo Gmail da Wainer, com o remetente de portal_email_cfg
// (padrão: Portal Wainer Psicologia <portal@wainerpsicologia.com.br>).
// Usa a conta de serviço do Google (segredo GOOGLE_SA_KEY) com delegação em todo o domínio e o escopo
// https://www.googleapis.com/auth/gmail.send, agindo em nome de portal_email_cfg.conta_envio.
// Chamado pelo pg_cron a cada 5 min (portal_email_disparar, cabeçalho x-segredo = vault portal_email_segredo)
// e pela Edge Function portal-admin logo depois de pôr um "primeiro acesso" na fila (Authorization: chave de serviço).
// Passos: email_gerar() monta os e-mails das regras ligadas → email_pendentes() pega a fila (respeita o horário de
// silêncio) → envia cada um → email_marcar() grava enviado ou erro.
import { createClient } from "jsr:@supabase/supabase-js@2";

const SVC = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const sb = createClient(Deno.env.get("SUPABASE_URL")!, SVC, { auth: { persistSession: false } });
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });

const b64url = (b: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof b === "string" ? new TextEncoder().encode(b) : new Uint8Array(b as ArrayBuffer);
  let s = ""; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const b64 = (t: string) => { const by = new TextEncoder().encode(t); let s = ""; for (let i = 0; i < by.length; i++) s += String.fromCharCode(by[i]); return btoa(s); };

let token: { t: string; ate: number; quem: string } | null = null;
// deno-lint-ignore no-explicit-any
async function tokenGmail(sa: any, quem: string) {
  if (token && token.quem === quem && token.ate > Date.now() + 60e3) return token.t;
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")), (x) => x.charCodeAt(0));
  const chave = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const agora = Math.floor(Date.now() / 1000), aud = sa.token_uri || "https://oauth2.googleapis.com/token";
  const corpo = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" })) + "." + b64url(JSON.stringify({ iss: sa.client_email, sub: quem, scope: "https://www.googleapis.com/auth/gmail.send", aud, iat: agora, exp: agora + 3600 }));
  const ass = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", chave, new TextEncoder().encode(corpo));
  const r = await fetch(aud, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: corpo + "." + b64url(ass) }) });
  const j = await r.json();
  if (!r.ok) throw new Error("Google não liberou o envio como " + quem + ": " + (j.error_description || j.error || r.status) + ". Confira o escopo gmail.send na delegação em todo o domínio.");
  token = { t: j.access_token, ate: Date.now() + 3500e3, quem };
  return token.t;
}

Deno.serve(async (req) => {
  try {
    const seg = req.headers.get("x-segredo");
    const svc = (req.headers.get("Authorization") || "") === "Bearer " + SVC;
    if (!svc) {
      const { data: ok } = await sb.rpc("portal_email_segredo_ok", { p: seg || "" });
      if (ok !== true) return json({ erro: "não autorizado" }, 401);
    }
    const body = await req.json().catch(() => ({}));
    let sa;
    try { sa = JSON.parse(Deno.env.get("GOOGLE_SA_KEY") || ""); } catch (_) { return json({ configurado: false, mensagem: "Falta o segredo GOOGLE_SA_KEY." }); }
    const { data: cfg } = await sb.from("portal_email_cfg").select("*").eq("id", 1).single();
    const de = "=?UTF-8?B?" + b64(cfg.remetente_nome) + "?= <" + cfg.remetente_email + ">";

    const gerados = body.so_fila ? null : (await sb.rpc("email_gerar")).data;
    const { data: fila, error } = await sb.rpc("email_pendentes", { p_lim: 40 });
    if (error) throw error;
    let enviados = 0, falhas = 0;
    for (const m of fila || []) {
      try {
        const mime = ["From: " + de, "To: " + m.para, "Subject: =?UTF-8?B?" + b64(m.assunto) + "?=", "MIME-Version: 1.0",
          "Content-Type: text/html; charset=UTF-8", "Content-Transfer-Encoding: base64", "", b64(m.html).replace(/.{76}/g, "$&\r\n")].join("\r\n");
        const r = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
          method: "POST", headers: { Authorization: "Bearer " + await tokenGmail(sa, cfg.conta_envio), "Content-Type": "application/json" },
          body: JSON.stringify({ raw: b64url(mime) }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error?.message || ("Gmail " + r.status));
        await sb.rpc("email_marcar", { p_id: m.id, p_ok: true, p_msg_id: j.id || null });
        enviados++;
      } catch (e) {
        falhas++;
        await sb.rpc("email_marcar", { p_id: m.id, p_ok: false, p_erro: String((e as Error).message).slice(0, 480) });
      }
    }
    return json({ gerados, enviados, falhas });
  } catch (e) {
    console.error(e);
    return json({ erro: (e as Error).message }, 500);
  }
});
