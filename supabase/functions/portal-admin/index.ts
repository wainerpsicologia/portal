// CORA Wainer · portal-admin (Configurações gerais › Usuários)
// Ações (só quem tem "config"): listar_logins, criar, senha, primeiro_acesso, remover.
// criar e senha definem uma senha provisória: a pessoa é obrigada a criar a própria senha no próximo acesso
// (portal_usuarios.trocar_senha). primeiro_acesso gera uma senha provisória, põe o e-mail de primeiro acesso na fila
// (email_primeiro_acesso) e chama a Edge Function portal-email para mandar na hora.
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

async function acharUsuario(admin: ReturnType<typeof createClient>, email: string) {
  for (let page = 1; page < 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const u = data.users.find((x) => (x.email || "").toLowerCase() === email);
    if (u) return u;
    if (data.users.length < 1000) return null;
  }
  return null;
}

// senha provisória fácil de digitar: sem 0/O, 1/l/I
function senhaProvisoria() {
  const L = "ABCDEFGHJKLMNPQRSTUVWXYZ", l = "abcdefghjkmnpqrstuvwxyz", n = "23456789";
  const r = (s: string) => s[crypto.getRandomValues(new Uint32Array(1))[0] % s.length];
  return "Wainer-" + r(L) + r(l) + r(l) + r(l) + r(n) + r(n) + r(n) + r(n);
}

async function definirSenha(admin: ReturnType<typeof createClient>, email: string, senha: string) {
  const u = await acharUsuario(admin, email);
  if (!u) {
    const { error } = await admin.auth.admin.createUser({ email, password: senha, email_confirm: true });
    if (error) throw error;
  } else {
    const { error } = await admin.auth.admin.updateUserById(u.id, { password: senha, email_confirm: true });
    if (error) throw error;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ erro: "Use POST." }, 405);

  const auth = req.headers.get("Authorization") || "";
  const userClient = createClient(URL_, ANON, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: pode, error: ePode } = await userClient.rpc("portal_tem", { p: "config" });
  if (ePode || pode !== true) return json({ erro: "Você não tem permissão para gerenciar usuários." }, 403);

  const admin = createClient(URL_, SVC, { auth: { persistSession: false } });
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { return json({ erro: "Pedido inválido." }, 400); }
  const acao = String(body.acao || "");
  const email = String(body.email || "").trim().toLowerCase();

  try {
    if (acao === "listar_logins") {
      const out: Record<string, { ultimo_acesso: string | null; confirmado: boolean }> = {};
      for (let page = 1; page < 50; page++) {
        const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
        if (error) throw error;
        for (const u of data.users) if (u.email) out[u.email.toLowerCase()] = { ultimo_acesso: u.last_sign_in_at || null, confirmado: !!u.email_confirmed_at };
        if (data.users.length < 1000) break;
      }
      return json({ logins: out });
    }

    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ erro: "E-mail inválido." }, 400);

    if (acao === "criar") {
      const senha = String(body.senha || "");
      if (senha.length < 8) return json({ erro: "A senha precisa ter pelo menos 8 caracteres." }, 400);
      const nome = String(body.nome || "").trim() || null;
      const grupo = body.grupo ? String(body.grupo) : null;
      const extras = Array.isArray(body.permissoes_extras) ? body.permissoes_extras.map(String) : [];
      let jaExistia = false;
      const { error } = await admin.auth.admin.createUser({ email, password: senha, email_confirm: true, user_metadata: { nome } });
      if (error) {
        if (/already|registered|exists/i.test(error.message)) {
          jaExistia = true;
          const u = await acharUsuario(admin, email);
          if (u) { const r = await admin.auth.admin.updateUserById(u.id, { password: senha, email_confirm: true }); if (r.error) throw r.error; }
        } else throw error;
      }
      const { error: eRow } = await admin.from("portal_usuarios").upsert(
        { email, nome, grupo, permissoes_extras: extras, ativo: true, atualizado_em: new Date().toISOString(), trocar_senha: true,
          setor: body.setor ? String(body.setor) : null, cargo: body.cargo ? String(body.cargo) : null,
          ...(body.foto_url ? { foto_url: String(body.foto_url) } : {}) },
        { onConflict: "email" },
      );
      if (eRow) throw eRow;
      return json({ ok: true, ja_existia: jaExistia });
    }

    if (acao === "senha") {
      const senha = String(body.senha || "");
      if (senha.length < 8) return json({ erro: "A senha precisa ter pelo menos 8 caracteres." }, 400);
      await definirSenha(admin, email, senha);
      await admin.from("portal_usuarios").update({ trocar_senha: true }).eq("email", email);
      return json({ ok: true });
    }

    if (acao === "primeiro_acesso") {
      const { data: row } = await admin.from("portal_usuarios").select("email,ativo").ilike("email", email).maybeSingle();
      if (!row) return json({ erro: "Essa pessoa não está cadastrada no CORA Wainer." }, 404);
      if (row.ativo === false) return json({ erro: "O acesso dessa pessoa está desativado. Ative antes de enviar." }, 400);
      const senha = senhaProvisoria();
      await definirSenha(admin, email, senha);
      await admin.from("portal_usuarios").update({ trocar_senha: true, atualizado_em: new Date().toISOString() }).ilike("email", email);
      const { data: filaId, error: eFila } = await admin.rpc("email_primeiro_acesso", { p_email: email, p_senha: senha });
      if (eFila) throw eFila;
      let envio: Record<string, unknown> = {};
      try {
        const r = await fetch(URL_ + "/functions/v1/portal-email", { method: "POST", headers: { Authorization: "Bearer " + SVC, "Content-Type": "application/json" }, body: JSON.stringify({ so_fila: true }) });
        envio = await r.json().catch(() => ({}));
      } catch (_) { /* o envio a cada 5 minutos pega depois */ }
      const { data: f } = await admin.from("portal_email_fila").select("status,erro").eq("id", filaId).maybeSingle();
      return json({ ok: true, status: f?.status || "pendente", erro: f?.erro || null, configurado: envio.configurado !== false });
    }

    if (acao === "remover") {
      const { data: eu } = await userClient.rpc("portal_eu");
      if (eu && String((eu as { email?: string }).email || "").toLowerCase() === email) return json({ erro: "Você não pode remover o seu próprio acesso." }, 400);
      const u = await acharUsuario(admin, email);
      if (u) { const { error } = await admin.auth.admin.deleteUser(u.id); if (error) throw error; }
      const { error: eRow } = await admin.from("portal_usuarios").delete().eq("email", email);
      if (eRow) throw eRow;
      return json({ ok: true });
    }

    return json({ erro: "Ação desconhecida." }, 400);
  } catch (e) {
    return json({ erro: (e as Error).message || String(e) }, 500);
  }
});
