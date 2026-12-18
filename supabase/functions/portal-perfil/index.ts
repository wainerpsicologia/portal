// CORA Wainer · portal-perfil (troca de perfil do responsável pelos sistemas)
// Só a pessoa definida em portal_resp_sistemas alterna entre o próprio login e a conta dos Sistemas
// (sistemas@), e a conta dos Sistemas volta só para ela. Quem pode trocar para onde vem de
// portal_perfis_troca(), conferido aqui com o login de quem pediu. A troca gera uma sessão nova para o
// outro perfil (link mágico criado e confirmado aqui mesmo, sem e-mail) e fica em portal_troca_perfil_log.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const URL_ = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const SVC = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ erro: "Use POST." }, 405);

  const auth = req.headers.get("Authorization") || "";
  const userClient = createClient(URL_, ANON, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: quem, error: eQuem } = await userClient.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
  if (eQuem || !quem?.user?.email) return json({ erro: "Entre no CORA Wainer de novo." }, 401);
  const de = quem.user.email.toLowerCase();

  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { return json({ erro: "Pedido inválido." }, 400); }
  const para = String(body.email || "").trim().toLowerCase();

  const admin = createClient(URL_, SVC, { auth: { persistSession: false } });
  const log = (ok: boolean, detalhe?: string) => admin.from("portal_troca_perfil_log").insert({ de, para: para || "?", ok, detalhe: detalhe || null });

  const { data: perfis, error: ePerf } = await userClient.rpc("portal_perfis_troca");
  if (ePerf) return json({ erro: ePerf.message }, 500);
  const lista = (Array.isArray(perfis) ? perfis : []) as { email: string }[];
  if (!para || !lista.some((p) => String(p.email).toLowerCase() === para)) {
    await log(false, "sem permissão para este perfil");
    return json({ erro: "Você não pode trocar para esse perfil. Só o responsável pelos sistemas alterna com a conta dos Sistemas." }, 403);
  }

  try {
    const { data: link, error: eLink } = await admin.auth.admin.generateLink({ type: "magiclink", email: para });
    if (eLink) throw eLink;
    const hash = link?.properties?.hashed_token;
    if (!hash) throw new Error("Não foi possível gerar o acesso.");
    const anon = createClient(URL_, ANON, { auth: { persistSession: false } });
    const { data: ses, error: eSes } = await anon.auth.verifyOtp({ type: "magiclink", token_hash: hash });
    if (eSes || !ses?.session) throw eSes || new Error("Sessão não criada.");
    await log(true);
    return json({ ok: true, access_token: ses.session.access_token, refresh_token: ses.session.refresh_token });
  } catch (e) {
    await log(false, (e as Error).message || String(e));
    return json({ erro: (e as Error).message || String(e) }, 500);
  }
});
