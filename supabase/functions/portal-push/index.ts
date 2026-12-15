// Portal Wainer · portal-push
// Chamado pelo banco (gatilhos portal_push_msg e portal_push_notif, via pg_net) a cada mensagem do chat
// ou notificação nova. Envia o push para os aparelhos de quem recebe (tabela portal_push).
// Autenticação: cabeçalho x-segredo igual ao segredo "portal_push_segredo" do Vault.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "jsr:@supabase/supabase-js@2";

const BASE = "https://portal.wainerpsicologia.com.br/";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

let CFG: Record<string, string> | null = null;
async function config() {
  if (CFG) return CFG;
  const { data, error } = await sb.rpc("portal_push_config");
  if (error || !data) throw new Error("config: " + (error?.message || "vazia"));
  CFG = data as Record<string, string>;
  webpush.setVapidDetails("mailto:mkt@wainerpsicologia.com.br", CFG.portal_vapid_publica, CFG.portal_vapid_privada);
  return CFG;
}

const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });

async function nomes(emails: string[]) {
  const { data } = await sb.from("portal_usuarios").select("email,nome").in("email", emails);
  const m: Record<string, string> = {};
  (data || []).forEach((u: { email: string; nome: string | null }) => { m[u.email.toLowerCase()] = u.nome || u.email; });
  return (e: string) => m[e] || e.split("@")[0];
}
const curto = (n: string) => n.split(" ").slice(0, 2).join(" ");

async function enviar(paras: string[], payload: Record<string, unknown>) {
  const { data: subs } = await sb.from("portal_push").select("id,email,endpoint,p256dh,auth").in("email", paras);
  let ok = 0, falhas = 0;
  const badge: Record<string, number> = {};
  for (const e of paras) {
    const { data } = await sb.rpc("portal_push_nao_lidas", { p_email: e });
    badge[e] = typeof data === "number" ? data : 0;
  }
  await Promise.all((subs || []).map(async (s: { id: number; email: string; endpoint: string; p256dh: string; auth: string }) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ ...payload, badge: badge[s.email] || 0 }), { TTL: 60 * 60 * 24, urgency: "high" });
      ok++;
      await sb.from("portal_push").update({ usado_em: new Date().toISOString() }).eq("id", s.id);
    } catch (err) {
      falhas++;
      const code = (err as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await sb.from("portal_push").delete().eq("id", s.id); // aparelho desinscrito
      else console.error("push", code, (err as Error).message);
    }
  }));
  return { aparelhos: (subs || []).length, ok, falhas };
}

Deno.serve(async (req) => {
  try {
    const cfg = await config();
    if (req.headers.get("x-segredo") !== cfg.portal_push_segredo) return json({ erro: "não autorizado" }, 401);
    const { tipo, id, para } = await req.json();

    if (tipo === "msg") {
      const { data: m } = await sb.from("chat_mensagens").select("id,conversa_id,de,texto,anexo").eq("id", id).single();
      if (!m) return json({ erro: "mensagem não encontrada" }, 404);
      const { data: c } = await sb.from("chat_conversas").select("id,tipo,nome").eq("id", m.conversa_id).single();
      const { data: mb } = await sb.from("chat_membros").select("email").eq("conversa_id", m.conversa_id);
      const paras = (mb || []).map((x: { email: string }) => x.email).filter((e: string) => e !== m.de);
      if (!paras.length) return json({ aparelhos: 0 });
      const nome = await nomes([m.de]);
      const corpo = m.texto || (m.anexo?.tipo?.startsWith("image/") ? "📷 Foto" : "📎 " + (m.anexo?.nome || "Arquivo"));
      const titulo = c?.tipo === "grupo" ? (c.nome || "Grupo") : curto(nome(m.de));
      return json(await enviar(paras, {
        title: titulo, body: (c?.tipo === "grupo" ? curto(nome(m.de)).split(" ")[0] + ": " : "") + String(corpo).slice(0, 180),
        url: BASE + "?conversa=" + m.conversa_id, tag: "conv-" + m.conversa_id, conversa: m.conversa_id,
      }));
    }

    if (tipo === "notif") {
      const { data: n } = await sb.from("portal_notificacoes").select("id,para,de,titulo,texto,link").eq("id", id).single();
      if (!n) return json({ erro: "notificação não encontrada" }, 404);
      const nome = await nomes([n.de]);
      return json(await enviar([n.para], {
        title: "🔔 " + n.titulo, body: (n.texto ? String(n.texto).slice(0, 180) + "\n" : "") + "De " + curto(nome(n.de)),
        url: n.link && /^https:\/\//.test(n.link) ? n.link : BASE + "?avisos=1", tag: "notif-" + n.id, notif: n.id,
      }));
    }

    if (tipo === "teste") {
      return json(await enviar([para], { title: "Portal Wainer", body: "Notificações ativadas neste aparelho ✅", url: BASE, tag: "teste" }));
    }
    return json({ erro: "tipo desconhecido" }, 400);
  } catch (e) {
    console.error(e);
    return json({ erro: (e as Error).message }, 500);
  }
});
