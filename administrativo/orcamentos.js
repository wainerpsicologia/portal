/* Administrativo › Orçamentos: tudo o que a Wainer tem para fazer (a planilha "Projeção de manutenções"),
   com as cotações de cada prestador (mão de obra + material). O valor considerado é o do prestador escolhido; sem escolha, o menor.
   Item com mês de previsão entra na Projeção do ano. Quando é executado, vira um Serviço realizado ("Registrar execução"). */
(function(){
"use strict";
const A = window.ADM, esc = A.esc, $ = A.$;
const S = {st: "pendentes", pri: "", urg: "", q: "", prev: ""};

A.TELAS.orcamentos = async (el) => pintar(el);
function pintar(el){
  el = el || $("corpo");
  const PR = A.resumoOrc(), q = A.norm(S.q), ed = !A.DIR && (A.pode.orcamentos || A.pode.obras);
  const list = A.d.orcamentos.filter(p => (S.st === "pendentes" ? A.orcPendente(p) : S.st === "todos" || p.status === S.st) && (!S.pri || p.prioridade === S.pri) && (!S.urg || p.urgencia === S.urg)
    && (!S.prev || (S.prev === "sem" ? !p.previsao && !p.grupo : p.previsao === S.prev)) && (!q || A.norm([p.local, p.servico, p.obs, ...(p.cotacoes || []).map(c => c.prestador)].join(" ")).includes(q)));
  const locs = []; list.forEach(p => { if(!locs.includes(p.local)) locs.push(p.local); });
  const prevs = [...new Set(A.d.orcamentos.map(p => p.previsao).filter(Boolean))].sort();
  let h = '<div class="topo"><div><h1>Orçamentos</h1><p class="sub-t">O que precisa ser feito, com as cotações dos prestadores. É a base da projeção do ano.</p></div>' + (ed ? '<div class="acoes-l"><button type="button" class="btn primary" id="oc-novo">' + A.P.icon("edit") + ' Novo item</button></div>' : '') + '</div>';
  h += '<div class="ad-hero ad-hero-orc"><div class="ad-hero-c"><span>Investimento mapeado</span><b>' + A.brl0(PR.total) + '</b><span>' + PR.n + ' itens pendentes · ' + PR.semValor + ' sem valor ainda' + (PR.aprovado ? ' · ' + A.brl0(PR.aprovado) + ' aprovados' : '') + '</span></div>'
    + ["alta", "media", "baixa"].map(u => '<button type="button" class="ad-hero-c pri' + (S.pri === u ? ' on' : '') + '" data-pri="' + u + '" aria-pressed="' + (S.pri === u) + '"><span>Prioridade ' + A.PRIOR[u][0].toLowerCase() + '</span><b>' + A.brl0(PR[u]) + '</b></button>').join("") + '</div>';
  h += '<div class="ad-filtros"><input type="search" id="oc-q" class="sel" placeholder="Buscar local, serviço ou prestador" value="' + esc(S.q) + '">'
    + '<select class="sel" id="oc-st" aria-label="Status">' + A.opts([["pendentes", "Pendentes"], ["todos", "Todos os status"]].concat(A.ST_ORC), S.st) + '</select>'
    + '<select class="sel" id="oc-urg" aria-label="Urgência">' + A.opts([["Prioridade", "Só “prioridade”"], ["Postergar", "Só “postergar”"]], S.urg, "Prioridade e postergar") + '</select>'
    + '<select class="sel" id="oc-prev" aria-label="Previsão">' + A.opts([["sem", "Sem mês de previsão"]].concat(prevs.map(m => [m, "Previsto para " + A.mesCurto(m)])), S.prev, "Qualquer previsão") + '</select></div>';
  if(!locs.length) h += '<div class="empty">Nenhum item encontrado.</div>';
  h += locs.map(loc => { const items = list.filter(p => p.local === loc); const tv = items.reduce((a, p) => a + A.orcValor(p), 0);
    return '<section class="ad-loc"><header><h2>' + A.P.icon("pasta") + esc(loc) + '</h2><span>' + (tv ? '<b>' + A.brl(tv) + '</b>' : 'sem valor') + '</span></header><ul>' + items.map(linha).join("") + '</ul></section>'; }).join("");
  el.innerHTML = h;
  el.querySelectorAll("[data-pri]").forEach(b => b.onclick = () => { S.pri = S.pri === b.dataset.pri ? "" : b.dataset.pri; pintar(); });
  $("oc-q").oninput = e => { S.q = e.target.value; clearTimeout(S.t); S.t = setTimeout(() => { pintar(); const i = $("oc-q"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); };
  $("oc-st").onchange = e => { S.st = e.target.value; pintar(); }; $("oc-urg").onchange = e => { S.urg = e.target.value; pintar(); }; $("oc-prev").onchange = e => { S.prev = e.target.value; pintar(); };
  if($("oc-novo")) $("oc-novo").onclick = () => form(null);
  el.querySelectorAll("[data-ed]").forEach(b => b.onclick = () => form(A.d.orcamentos.find(p => p.id === b.dataset.ed)));
  el.querySelectorAll("[data-exec]").forEach(b => b.onclick = () => executar(A.d.orcamentos.find(p => p.id === b.dataset.exec)));
  el.querySelectorAll("[data-stq]").forEach(s => s.onchange = async () => { const p = A.d.orcamentos.find(x => x.id === s.dataset.stq);
    try{ await A.atualizar("orcamentos", p.id, {status: s.value}); A.toast(s.value === "Orçado" ? "Marcado como orçado: quem aprova recebe o aviso" : "Status atualizado"); pintar(); }catch(e){ A.toast("Não salvou: " + A.erro(e)); s.value = p.status; } });
  el.querySelectorAll("[data-pvq]").forEach(i => i.onchange = async () => { try{ await A.atualizar("orcamentos", i.dataset.pvq, {previsao: i.value || null}); A.toast(i.value ? "Previsto para " + A.mesNome(i.value).toLowerCase() : "Sem previsão"); }catch(e){ A.toast("Não salvou: " + A.erro(e)); } });
}
function linha(p){
  const ed = !A.DIR && (A.pode.orcamentos || A.pode.obras), v = A.orcValor(p), b = A.orcBase(p), pai = p.grupo && A.d.orcamentos.find(x => x.id === p.grupo), o = p.obra_id && A.obra(p.obra_id);
  const cs = (p.cotacoes || []).filter(c => c.prestador || A.cotTot(c));
  const sts = A.ST_ORC.filter(s => s !== "Aprovado" || A.pode.aprovar || p.status === "Aprovado");
  return '<li class="ad-orc"><div class="ad-orc-t"><span class="ad-n">#' + p.ordem + '</span>' + A.prio(p.prioridade) + (p.urgencia ? '<span class="ad-urg' + (p.urgencia === "Prioridade" ? ' pr' : '') + '">' + esc(p.urgencia) + '</span>' : '') + (o ? '<a class="tag obra" href="#obras/' + esc(o.id) + '">' + esc(o.nome) + '</a>' : '') + '</div>'
    + '<div class="ad-orc-m"><b>' + esc(p.servico) + '</b><small>' + (pai ? 'Incluído no orçamento do item #' + pai.ordem + ' (' + esc(pai.servico) + ')' : cs.length ? cs.map(c => esc(c.prestador || "Estimativa") + ': ' + (b === c ? '<b>' + A.brl(A.cotTot(c)) + '</b>' : A.brl(A.cotTot(c))) + (c.esc ? ' (escolhido)' : '')).join(" · ") : 'Sem orçamento ainda') + (p.obs ? '<br>' + esc(p.obs) : '') + (p.aprovado_por ? '<br>Aprovado por ' + esc(A.nomePessoa(p.aprovado_por)) : '') + '</small></div>'
    + '<div class="ad-orc-c">' + (ed ? '<select class="sel mini" data-stq="' + esc(p.id) + '" aria-label="Status">' + A.opts(sts, p.status) + '</select>' : A.st(p.status))
    + (pai ? '' : ed ? '<input type="month" class="sel mini" data-pvq="' + esc(p.id) + '" value="' + esc(p.previsao || "") + '" aria-label="Mês previsto" title="Mês previsto">' : (p.previsao ? '<small>' + A.mesCurto(p.previsao) + '</small>' : '')) + '</div>'
    + '<div class="ad-orc-v">' + (pai ? '<small>incluído no #' + pai.ordem + '</small>' : '<b>' + (v ? A.brl(v) : '—') + '</b><small>' + (b ? esc(b.prestador || "Estimativa") + (b.esc ? " (escolhido)" : cs.filter(c => A.cotTot(c)).length > 1 ? " (menor)" : "") : "sem valor") + '</small>') + '</div>'
    + '<div class="ad-orc-a">' + (!A.DIR && A.pode.servicos && A.orcPendente(p) && !p.grupo ? '<button type="button" class="btn small" data-exec="' + esc(p.id) + '" title="Virou serviço: registrar o que foi feito">' + A.P.icon("check") + ' Executado</button>' : '')
    + '<button type="button" class="btn small ghost" data-ed="' + esc(p.id) + '">' + (ed ? 'Editar' : 'Ver') + (cs.length ? ' (' + cs.length + ')' : '') + '</button></div></li>';
}
A.editarOrc = id => form(A.d.orcamentos.find(p => p.id === id));
/* orçamento executado → abre o registro do serviço já preenchido com o prestador e os valores do orçamento */
function executar(p){
  const b = A.orcBase(p), grupo = A.d.orcamentos.filter(x => x.grupo === p.id);
  A.formServico(null, {local: p.local, problema: p.servico + (grupo.length ? " + " + grupo.map(x => x.servico).join(" + ") : ""), prestador: (b && b.prestador) || "", mo: b ? A.num(b.mo) : 0, mat: b ? A.num(b.mat) : 0,
    pagamento: (b && b.pagamento) || "", projetado: A.orcValor(p) || null, orcamento_ids: [p.id], tipos: ["Manutenção / Reparo"], obra_id: p.obra_id || ""});
}
function cotHtml(c, i, ed){
  return '<div class="ad-cot' + (c.esc ? ' esc' : '') + '" data-i="' + i + '"><div class="ad-cot-h"><b>Orçamento ' + A.pad(i + 1) + '</b>' + (ed ? '<button type="button" class="chip" data-esc aria-pressed="' + !!c.esc + '">' + (c.esc ? "Escolhido" : "Escolher") + '</button><button type="button" class="ad-ic" data-cdel aria-label="Tirar orçamento">×</button>' : '') + '</div>'
    + '<div class="form-g">' + A.campo("Prestador / empresa", '<input data-k="prestador" list="dl-prest" value="' + esc(c.prestador || "") + '" placeholder="Vazio = estimativa">', true)
    + A.campo("Mão de obra", A.dinheiro("", c.mo, ' data-k="mo"')) + A.campo("Materiais", A.dinheiro("", c.mat, ' data-k="mat"'))
    + A.campo("Data", '<input type="date" data-k="data" value="' + esc(c.data || "") + '">') + A.campo("Pagamento", '<input data-k="pagamento" value="' + esc(c.pagamento || "") + '">')
    + A.campo("Proposta (nome, nº ou link)", '<input data-k="proposta" value="' + esc(c.proposta || "") + '">', true) + '</div><div class="ad-cot-t">Total <b>' + A.brl(A.cotTot(c)) + '</b></div></div>';
}
function form(p){
  const ed = !A.DIR && (A.pode.orcamentos || A.pode.obras);
  const prox = Math.max(0, ...A.d.orcamentos.map(x => x.ordem || 0)) + 1;
  const d = Object.assign({ordem: prox, local: "", servico: "", prioridade: "media", urgencia: "", status: "Realizar orçamento", previsao: "", grupo: "", cotacoes: [{}], obs: "", obra_id: ""}, p || {});
  let cots = (d.cotacoes || []).map(c => Object.assign({}, c)); if(!cots.length) cots = [{}];
  const irmaos = () => A.d.orcamentos.filter(x => x.local === ($("f-orc") ? $("f-orc").local.value : d.local) && x.id !== d.id && !x.grupo);
  A.abrir('<h2>' + (p ? (ed ? "Editar item" : "Item") + " #" + d.ordem : "Novo item") + '</h2><form id="f-orc">'
    + '<div class="pac-bloco"><h3>Item</h3><div class="form-g">' + A.campo("Nº", '<input name="ordem" inputmode="numeric" value="' + esc(d.ordem) + '">') + A.campo("Local", '<input name="local" list="dl-locais" required value="' + esc(d.local) + '">')
      + A.campo("Manutenção", '<input name="servico" required value="' + esc(d.servico) + '">', true)
      + '<div><span class="rot">Prioridade</span>' + A.chips("prioridade", Object.entries(A.PRIOR).map(([k, v]) => [k, v[0]]), d.prioridade) + '</div>'
      + '<div><span class="rot">Urgência</span><div class="ad-chips" data-chips="urgencia" data-solto="1">' + ["Prioridade", "Postergar"].map(u => '<button type="button" class="chip" data-v="' + u + '" aria-pressed="' + (d.urgencia === u) + '">' + u + '</button>').join("") + '</div></div>'
      + A.campo("Status", '<select name="status">' + A.opts(A.ST_ORC.filter(s => s !== "Aprovado" || A.pode.aprovar || d.status === "Aprovado"), d.status) + '</select>', false, A.pode.aprovar ? "" : "“Orçado” avisa quem aprova")
      + A.campo("Previsão (mês)", '<input type="month" name="previsao" value="' + esc(d.previsao || "") + '">', false, "Entra na projeção do ano")
      + A.campo("Obra ou projeto", '<select name="obra_id">' + A.opts(A.d.obras.filter(o => A.obraAtiva(o) || o.id === d.obra_id).map(o => [o.id, o.nome]), d.obra_id || "", "Nenhuma (manutenção avulsa)") + '</select>', true) + '</div></div>'
    + '<div class="pac-bloco"><h3>Orçamentos dos prestadores</h3><div class="form-g">' + A.campo("Incluído no orçamento de outro item do mesmo local", '<select name="grupo" id="oc-grupo">' + A.opts(irmaos().map(x => [x.id, "#" + x.ordem + " " + x.servico]), d.grupo || "", "Não, tem orçamento próprio") + '</select>', true, "Como as células mescladas da planilha: o valor fica só no item principal") + '</div>'
      + '<div id="oc-cots"></div>' + (ed ? '<button type="button" class="btn small" id="oc-addc" style="margin-top:10px">+ Adicionar orçamento / prestador</button>' : '') + '<p class="nota">Vale o escolhido; sem escolha, o de menor valor.</p></div>'
    + '<div class="pac-bloco"><h3>Observações</h3><textarea name="obs" rows="2" style="width:100%">' + esc(d.obs || "") + '</textarea></div>'
    + (ed ? '<div class="pac-rodape acoes"><button class="btn primary">Salvar</button><button type="button" class="btn" data-fechar>Cancelar</button><span class="msg" id="oc-msg"></span>' + (p ? '<button type="button" class="btn mau" id="oc-del" style="margin-left:auto">Excluir</button>' : '') + '</div>' : '') + '</form>');
  const f = $("f-orc");
  const lerCots = () => { $("oc-cots").querySelectorAll(".ad-cot").forEach(div => { const c = cots[+div.dataset.i]; div.querySelectorAll("[data-k]").forEach(i => c[i.dataset.k] = ["mo", "mat"].includes(i.dataset.k) ? (i.value.trim() ? A.num(i.value) : null) : i.value.trim()); }); };
  const pintaCots = () => { $("oc-cots").hidden = !!f.grupo.value; if($("oc-addc")) $("oc-addc").hidden = !!f.grupo.value; $("oc-cots").innerHTML = cots.map((c, i) => cotHtml(c, i, ed)).join("");
    $("oc-cots").querySelectorAll(".ad-cot").forEach(div => { const i = +div.dataset.i;
      div.querySelectorAll("[data-k]").forEach(inp => inp.oninput = () => { lerCots(); div.querySelector(".ad-cot-t b").textContent = A.brl(A.cotTot(cots[i])); });
      const e = div.querySelector("[data-esc]"); if(e) e.onclick = ev => { ev.stopPropagation(); lerCots(); const on = !cots[i].esc; cots.forEach(c => c.esc = false); cots[i].esc = on; pintaCots(); };
      const x = div.querySelector("[data-cdel]"); if(x) x.onclick = () => { lerCots(); cots.splice(i, 1); if(!cots.length) cots = [{}]; pintaCots(); }; });
    if(!ed) $("oc-cots").querySelectorAll("input").forEach(i => i.disabled = true); };
  pintaCots(); f.grupo.onchange = pintaCots;
  f.local.addEventListener("change", () => { const g = f.grupo.value; f.grupo.innerHTML = A.opts(irmaos().map(x => [x.id, "#" + x.ordem + " " + x.servico]), g, "Não, tem orçamento próprio"); });
  if($("oc-addc")) $("oc-addc").onclick = () => { lerCots(); cots.push({}); pintaCots(); };
  if(!ed){ f.querySelectorAll("input,select,textarea,.chip").forEach(i => i.disabled = true); return; }
  f.onsubmit = async ev => { ev.preventDefault(); lerCots(); const v = k => f[k].value.trim();
    const obj = {ordem: +v("ordem") || prox, local: v("local"), servico: v("servico"), prioridade: A.lerChips(f, "prioridade") || "media", urgencia: A.lerChips(f, "urgencia") || null, status: v("status"), previsao: v("previsao") || null,
      grupo: v("grupo") || null, obra_id: v("obra_id") || null, obs: v("obs") || null,
      cotacoes: v("grupo") ? [] : cots.filter(c => (c.prestador || "").trim() || A.cotTot(c) || (c.proposta || "").trim()).map(c => Object.fromEntries(Object.entries(c).filter(([, x]) => x !== "" && x != null && x !== false)))};
    if(!obj.local || !obj.servico){ $("oc-msg").textContent = "Informe o local e a manutenção."; return; }
    try{ if(p) await A.atualizar("orcamentos", p.id, obj); else await A.salvar("orcamentos", obj); A.fechar(); A.toast("Item salvo"); A.recarregarTela(); }catch(e){ $("oc-msg").textContent = "Não salvou: " + A.erro(e); } };
  if($("oc-del")) $("oc-del").onclick = () => A.confirmar("“" + p.servico + "” será removido para toda a equipe.", async () => { await A.excluir("orcamentos", p.id); A.recarregarTela(); });
}
})();
