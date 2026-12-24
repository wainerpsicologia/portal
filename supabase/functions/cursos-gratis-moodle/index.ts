// Cursos gratuitos → Moodle: cadastra a pessoa (se faltar) e libera o curso por coorte ou inscrição direta.
// A chave do Moodle fica só no segredo MOODLE_TOKEN (nunca no código nem no n8n).
// Quem pode chamar: o n8n (service role, conferida pela RPC cg_moodle_pode) e, só para {acao:"testar"}, quem tem acesso à área (RPC cg_pode).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const resp = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const URL_MOODLE = "https://wainerpsicologiaead.com.br/webservice/rest/server.php";
const PRECISA = ["core_user_get_users_by_field", "core_user_create_users", "core_cohort_add_cohort_members", "enrol_manual_enrol_users", "core_enrol_get_users_courses"];

async function ws(fn: string, p: Record<string, unknown> = {}) {
  const token = Deno.env.get("MOODLE_TOKEN");
  if (!token) throw new Error("falta cadastrar a chave do Moodle (segredo MOODLE_TOKEN)");
  const body = new URLSearchParams({ wstoken: token.trim(), wsfunction: fn, moodlewsrestformat: "json" });
  for (const [k, v] of Object.entries(p)) body.set(k, String(v));
  const r = await fetch(URL_MOODLE, { method: "POST", body, signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error("o Moodle respondeu " + r.status + " em " + fn);
  const j = await r.json().catch(() => null);
  if (j && j.exception) throw new Error((j.message || j.errorcode) + " (" + fn + ")");
  return j;
}

async function quemChama(req: Request) {
  const bearer = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim(), apikey = (req.headers.get("apikey") || bearer).trim();
  if (!apikey) return "";
  const op: any = { auth: { persistSession: false, autoRefreshToken: false } };
  if (bearer) op.global = { headers: { Authorization: "Bearer " + bearer } };
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, apikey, op);
  const a = await sb.rpc("cg_moodle_pode"); if (!a.error && a.data === true) return "n8n";
  const b = await sb.rpc("cg_pode"); return !b.error && b.data === true ? "pessoa" : "";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return resp({ erro: "Use POST." }, 405);
  const quem = await quemChama(req);
  if (!quem) return resp({ erro: "Sem permissão." }, 401);
  const d = await req.json().catch(() => ({}));

  if (d.acao === "testar") {
    if (!Deno.env.get("MOODLE_TOKEN")) return resp({ ok: false, erro: "sem_chave" });
    try {
      const i = await ws("core_webservice_get_site_info");
      const tem = new Set((i.functions || []).map((f: { name: string }) => f.name)), falta = PRECISA.filter((f) => !tem.has(f));
      return resp({ ok: falta.length === 0, falta, usuario: i.username });
    } catch (e) { return resp({ ok: false, erro: String((e as Error).message) }); }
  }
  if (quem !== "n8n") return resp({ erro: "Sem permissão." }, 403);

  try {
    const email = String(d.email || "").trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("e-mail inválido: " + email);
    const coortes = (d.coortes || []).map(Number).filter(Boolean), cursos = (d.cursos || []).map(Number).filter(Boolean);
    if (!coortes.length && !cursos.length) throw new Error("o curso não tem coorte nem curso do Moodle no Mapeamento");
    const buscar = async (campo: string, v: unknown) => { const r = await ws("core_user_get_users_by_field", { field: campo, "values[0]": v }); return Array.isArray(r) && r[0] ? r[0] : null; };
    let u = (d.usuario_id ? await buscar("id", d.usuario_id) : null) || await buscar("email", email) || await buscar("username", email);
    if (u && u.suspended) throw new Error("a conta " + u.id + " está suspensa no Moodle");
    let criado = false;
    if (!u) {
      const p = String(d.nome || "").trim().split(/\s+/).filter(Boolean);
      // senha inicial: a mesma informada nos e-mails de boas-vindas do Educacional
      const n = await ws("core_user_create_users", { "users[0][username]": email, "users[0][password]": "123456", "users[0][firstname]": p[0] || email, "users[0][lastname]": p.slice(1).join(" ") || ".", "users[0][email]": email, "users[0][auth]": "manual" });
      if (!Array.isArray(n) || !n[0]?.id) throw new Error("o Moodle não devolveu o cadastro criado");
      u = n[0]; criado = true;
    }
    const uid = Number(u.id), feito: string[] = [];
    if (coortes.length) {
      const q: Record<string, unknown> = {};
      coortes.forEach((c: number, k: number) => { q[`members[${k}][cohorttype][type]`] = "id"; q[`members[${k}][cohorttype][value]`] = c; q[`members[${k}][usertype][type]`] = "id"; q[`members[${k}][usertype][value]`] = uid; });
      const r = await ws("core_cohort_add_cohort_members", q);
      const av = (r?.warnings || []).filter((w: any) => !/exist|already|j[aá]/i.test(String(w.message || "") + String(w.warningcode || "")));
      if (av.length) throw new Error("o Moodle recusou a coorte: " + av.map((w: any) => w.message || w.warningcode).join("; "));
      feito.push("incluído na coorte " + coortes.join(", "));
    } else {
      const tem = await ws("core_enrol_get_users_courses", { userid: uid }), ja = new Set((Array.isArray(tem) ? tem : []).map((c: any) => Number(c.id)));
      const novos = cursos.filter((c: number) => !ja.has(c));
      if (novos.length) {
        const q: Record<string, unknown> = {}, ini = Math.floor(Date.now() / 1000);
        const fim = /^\d{4}-\d\d-\d\d$/.test(d.fim || "") ? Math.floor(Date.parse(d.fim + "T23:59:59-03:00") / 1000) : 0;
        novos.forEach((c: number, k: number) => { q[`enrolments[${k}][roleid]`] = 5; q[`enrolments[${k}][userid]`] = uid; q[`enrolments[${k}][courseid]`] = c; q[`enrolments[${k}][timestart]`] = ini; if (fim) q[`enrolments[${k}][timeend]`] = fim; });
        await ws("enrol_manual_enrol_users", q);
        feito.push("inscrito no curso " + novos.join(", ") + (fim ? " até " + d.fim.split("-").reverse().join("/") : ""));
      } else feito.push("já estava inscrito no curso (prazo atual mantido)");
    }
    return resp({ ok: true, usuario_id: uid, criado, detalhe: feito.join("; ") + (criado ? " · cadastro novo no Moodle" : " · cadastro que já existia") });
  } catch (e) { return resp({ ok: false, erro: String((e as Error).message).slice(0, 400) }); }
});
