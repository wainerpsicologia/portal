/* Comercial › Cancelar link de pagamento: confere e cancela no Asaas um link gerado errado (tabela com_cancelar_links; quem fala com o Asaas é o n8n). */
"use strict";
(async () => {
const P = window.Portal, sb = P.sb, esc = P.esc, $ = id => document.getElementById(id);
const {data: {session}} = await sb.auth.getSession();
if(!session){ location.replace("../../?volta=" + encodeURIComponent("vendas/cancelar-link/")); return; }
let eu = null; try{ eu = await P.eu(); }catch(_){}
const pode = eu && P.tem(eu.permissoes || [], "comercial.cancelar_link");
if(!pode) $("main").innerHTML = '<p style="padding:24px">Você não tem acesso a esta página. Peça a quem administra o CORA Wainer.</p>';
P.shell({base: "../../", eu, setor: "comercial", pagina: "comercial.cancelar_link"});
if(!pode) return;

const PIPE = "https://wainerpsicologiacognitiva.pipedrive.com/deal/";
const rs = n => Number(n).toLocaleString("pt-BR", {style: "currency", currency: "BRL"});
const dia = d => String(d).slice(0, 10).split("-").reverse().join("/");
const quando = d => new Date(d).toLocaleString("pt-BR", {timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit"});
const negocio = id => id ? '<a class="btn" target="_blank" rel="noopener" href="' + PIPE + Number(id) + '">Abrir negócio no Pipedrive</a>' : "";
const aviso = (cls, txt, id) => { $("cl-res").innerHTML = '<div class="cx"><div class="av ' + cls + '" style="margin:0">' + txt + '</div>' + (id ? '<div class="acoes">' + negocio(id) + '</div>' : "") + '</div>'; };
let atual = null;

/* espera o n8n responder; null = passou do tempo */
async function esperar(id, passando){
  for(let i = 0; i < 45; i++){
    await new Promise(r => setTimeout(r, i < 10 ? 1000 : 2000));
    const {data} = await sb.from("com_cancelar_links").select("*").eq("id", id).maybeSingle();
    if(data && !passando.includes(data.situacao)) return data;
  }
  return null;
}
function ocupado(sim, txt){ $("cl-ver").disabled = $("cl-link").disabled = sim; $("cl-ver").textContent = sim && txt ? txt : "Conferir link"; }

function mostrar(p){
  const r = p.resumo || {};
  const cob = r.valor == null ? "" : (r.parcelas > 1 ? r.parcelas + "x de " : "") + rs(r.valor) + (r.vencimento ? ", 1ª em " + dia(r.vencimento) : "");
  const L = [["Cliente", r.cliente], ["Curso", r.curso], ["Tipo", r.tipo], ["Cobrança", cob], ["Taxa de matrícula", r.taxa ? rs(r.taxa) + " (também será cancelada)" : ""]];
  $("cl-res").innerHTML = '<form class="cx" id="cl-conf"><h2>É este link?</h2><span class="hint">Nada foi cancelado ainda.</span><dl>'
    + L.filter(x => x[1]).map(x => '<dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd>').join("") + '</dl>'
    + '<div class="av">O cancelamento não pode ser desfeito. O cliente não consegue mais pagar por este link' + (r.parcelas > 1 ? ", e todas as parcelas são canceladas" : "") + '.</div>'
    + '<label for="cl-motivo">O que estava errado?</label><textarea id="cl-motivo" maxlength="300" required placeholder="Ex.: número de parcelas errado"></textarea>'
    + '<div class="acoes"><button class="btn perigo" id="cl-ok">Cancelar este link</button><button type="button" class="btn" id="cl-nao">Voltar sem cancelar</button>' + negocio(p.deal_id) + '</div><p class="hint" id="cl-erro" role="alert"></p></form>';
  $("cl-nao").onclick = () => { atual = null; $("cl-res").innerHTML = ""; };
  $("cl-conf").onsubmit = cancelar;
}
$("cl-form").onsubmit = async e => {
  e.preventDefault(); ocupado(true, "Conferindo…"); $("cl-res").innerHTML = ""; atual = null;
  const {data: id, error} = await sb.rpc("com_link_conferir", {p_link: $("cl-link").value.trim()});
  if(error){ ocupado(false); aviso("cr", esc(error.message)); return; }
  const p = await esperar(id, ["conferir", "conferindo"]);
  ocupado(false);
  if(!p) aviso("cr", "A conferência está demorando mais que o normal. Nada foi cancelado. Tente de novo em alguns minutos.");
  else if(p.situacao === "pronto"){ atual = p; mostrar(p); }
  else aviso(p.situacao === "erro" ? "cr" : "", esc(p.msg || "Não foi possível conferir este link."), p.deal_id);
};
async function cancelar(e){
  e.preventDefault(); if(!atual) return;
  const p0 = atual, b = $("cl-ok"); b.disabled = $("cl-nao").disabled = $("cl-motivo").disabled = true; b.textContent = "Cancelando…"; ocupado(true);
  const {error} = await sb.rpc("com_link_cancelar", {p_id: p0.id, p_motivo: $("cl-motivo").value});
  if(error){ ocupado(false); b.disabled = $("cl-nao").disabled = $("cl-motivo").disabled = false; b.textContent = "Cancelar este link"; $("cl-erro").textContent = error.message; return; }
  const p = await esperar(p0.id, ["cancelar", "cancelando"]);
  ocupado(false); atual = null;
  if(!p){ aviso("cr", "Ainda sem resposta do Asaas. Cole o link e confira de novo para saber se ele foi cancelado.", p0.deal_id); return; }
  if(p.situacao !== "cancelado"){ aviso("cr", esc(p.msg || "O link não foi cancelado."), p.deal_id); return; }
  $("cl-link").value = "";
  aviso("ok", '<b>Link cancelado.</b> Para gerar o certo: ' + ((p.resumo || {}).volta ? "o negócio voltou para FECHAMENTO; " : "") + 'corrija os dados do curso no Pipedrive e arraste para LINK DE PAGAMENTO.' + (p.msg ? "<br>" + esc(p.msg) : ""), p.deal_id);
  lista();
}
async function lista(){
  const {data, error} = await sb.from("com_cancelar_links").select("id,resumo,motivo,autor_nome,cancelado_em,deal_id").eq("situacao", "cancelado").order("id", {ascending: false}).limit(30);
  $("cl-lista").innerHTML = error ? '<p class="hint">Não foi possível carregar a lista. Atualize a página.</p>' : data.length ? data.map(p => { const r = p.resumo || {};
    return '<div class="item"><b>' + esc(r.cliente || "Negócio " + p.deal_id) + '</b> · ' + esc(r.curso || "") + '<small>' + esc(p.motivo || "") + '</small><small>' + quando(p.cancelado_em) + ' · ' + esc(p.autor_nome || "") + ' · <a target="_blank" rel="noopener" href="' + PIPE + Number(p.deal_id) + '">negócio</a></small></div>'; }).join("") : '<p class="hint">Nenhum link cancelado por aqui ainda.</p>';
}
lista();
})();
