/* Administrativo › Projetos: orçamentos e obras numa coisa só.
   Projeto (adm_obras) = a ideia, o planejamento, o responsável, o prazo, o orçamento aprovado, os pagamentos e o andamento.
   Etapas (adm_orcamentos com obra_id) = o que precisa ser feito, cada uma com as cotações dos prestadores (mão de obra + material).
   Quando uma etapa é executada, vira um Serviço realizado ligado ao projeto (botão Executado).
   Rotas: #projetos (cartões), #projetos/etapas (todas as etapas, como a planilha), #projetos/<id> (página do projeto). */
(function(){
"use strict";
const A = window.ADM, esc = A.esc, $ = A.$;
const S = {filtro: "abertos", q: "", pri: "", vista: "cards", st: "pendentes", urg: "", prev: ""};
const meu = () => String((A.eu && A.eu.email) || "").toLowerCase();
const podeProj = o => !A.DIR && (A.pode.editar || (o && String(o.responsavel || "").toLowerCase() === meu()));
const podeEtapas = () => !A.DIR && (A.pode.editar || A.pode.servicos);

A.TELAS.projetos = async (el, rota) => { if(rota.sub === "etapas") return listaEtapas(el); if(rota.sub) return pagina(el, rota.sub); lista(el); };

/* ---------- topo comum: resumo do investimento ---------- */
function resumoTopo(){
  const PR = A.resumoOrc(), ativos = A.d.obras.filter(A.projAtivo), N = ativos.map(A.projNums);
  return '<div class="ad-hero ad-hero-orc"><div class="ad-hero-c"><span>Investimento mapeado</span><b>' + A.brl0(PR.total) + '</b><span>' + ativos.length + ' projetos em aberto · ' + PR.n + ' etapas pendentes · ' + PR.semValor + ' sem valor</span></div>'
    + ["alta", "media", "baixa"].map(u => '<button type="button" class="ad-hero-c pri' + (S.pri === u ? ' on' : '') + '" data-pri="' + u + '" aria-pressed="' + (S.pri === u) + '"><span>Prioridade ' + A.PRIOR[u][0].toLowerCase() + '</span><b>' + A.brl0(PR[u]) + '</b></button>').join("") + '</div>'
    + A.kpis([{v: String(ativos.filter(o => ["Aprovado", "Em andamento"].includes(o.status)).length), n: "Aprovados ou em andamento"},
      {v: String(ativos.filter(o => o.status === "Aguardando aprovação").length) + " · " + A.d.orcamentos.filter(p => p.status === "Orçado").length, n: "Para aprovar: projetos · etapas", tom: ativos.some(o => o.status === "Aguardando aprovação") || A.d.orcamentos.some(p => p.status === "Orçado") ? "atencao" : ""},
      {v: A.brl0(N.reduce((a, x) => a + x.gasto, 0)), n: "Já realizado nos projetos em aberto"},
      {v: String(N.filter(x => x.atrasada).length), n: "Com prazo vencido", tom: N.some(x => x.atrasada) ? "mau" : ""}]);
}
function abas(){ const r = A.rota(); return '<nav class="ad-abas" aria-label="Visão">' + [["", "Projetos", "stairs", String(A.d.obras.filter(A.projAtivo).length)], ["etapas", "Todas as etapas", "grid", String(A.d.orcamentos.filter(A.orcPendente).length)]].map(([k, n, ic, c]) => '<button type="button" class="ad-aba" data-vista="' + k + '" aria-pressed="' + ((r.sub || "") === k) + '">' + A.P.icon(ic) + n + '<em>' + c + '</em></button>').join("") + '</nav>'; }
function ligarTopo(el, repinta){
  el.querySelectorAll("[data-pri]").forEach(b => b.onclick = () => { S.pri = S.pri === b.dataset.pri ? "" : b.dataset.pri; repinta(); });
  el.querySelectorAll("[data-vista]").forEach(b => b.onclick = () => location.hash = "projetos" + (b.dataset.vista ? "/" + b.dataset.vista : ""));
  if($("pj-novo")) $("pj-novo").onclick = () => formProjeto(null);
}
const cabecalho = () => '<div class="topo"><div><h1>Projetos</h1><p class="sub-t">Cada projeto tem a ideia, o planejamento, as etapas com os orçamentos dos prestadores, o que já foi realizado e os pagamentos</p></div>'
  + (podeProj() ? '<div class="acoes-l"><button type="button" class="btn primary" id="pj-novo">' + A.P.icon("edit") + ' Novo projeto</button></div>' : '') + '</div>';

/* ---------- lista de projetos ---------- */
function lista(el){
  el = el || $("corpo");
  const q = A.norm(S.q);
  const list = A.d.obras.filter(o => (S.filtro === "todos" || (S.filtro === "abertos" ? A.projAtivo(o) : !A.projAtivo(o))) && (!S.pri || o.prioridade === S.pri)
      && (!q || A.norm([o.nome, o.local, o.descricao, A.nomePessoa(o.responsavel), ...A.d.orcamentos.filter(p => p.obra_id === o.id).map(p => p.servico)].join(" ")).includes(q)))
    .map(o => [o, A.projNums(o)])
    .sort((a, b) => A.ST_PROJ.indexOf(b[0].status === "Em andamento" ? "Concluído" : b[0].status) - A.ST_PROJ.indexOf(a[0].status === "Em andamento" ? "Concluído" : a[0].status) || ({alta: 0, media: 1, baixa: 2}[a[0].prioridade] - {alta: 0, media: 1, baixa: 2}[b[0].prioridade]) || b[1].pendente - a[1].pendente);
  let h = cabecalho() + resumoTopo() + abas()
    + '<div class="ad-filtros"><div class="seg">' + [["abertos", "Em aberto"], ["fechados", "Concluídos e cancelados"], ["todos", "Todos"]].map(([k, n]) => '<button type="button" data-fl="' + k + '" aria-pressed="' + (S.filtro === k) + '">' + n + '</button>').join("") + '</div>'
    + '<input type="search" id="pj-q" class="sel" placeholder="Buscar projeto, local, etapa ou responsável" value="' + esc(S.q) + '"></div>';
  h += list.length ? '<div class="grade">' + list.map(([o, x]) => cartao(o, x)).join("") + '</div>' : '<div class="empty">Nenhum projeto neste filtro.</div>';
  el.innerHTML = h;
  ligarTopo(el, () => lista());
  el.querySelectorAll("[data-fl]").forEach(b => b.onclick = () => { S.filtro = b.dataset.fl; lista(); });
  $("pj-q").oninput = e => { S.q = e.target.value; clearTimeout(S.t); S.t = setTimeout(() => { lista(); const i = $("pj-q"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); };
  el.querySelectorAll("[data-proj]").forEach(c => { c.onclick = () => location.hash = "projetos/" + c.dataset.proj; c.onkeydown = e => { if(e.key === "Enter") c.click(); }; });
}
function cartao(o, x){
  return '<article class="card ad-obra" data-proj="' + esc(o.id) + '" tabindex="0"><div class="ad-obra-t"><h3>' + esc(o.nome) + '</h3>' + A.st(o.status) + '</div>'
    + '<div class="sub">' + A.prio(o.prioridade) + ' ' + esc([o.tipo, o.local !== o.nome ? o.local : ""].filter(Boolean).join(" · ")) + (o.responsavel ? ' · ' + esc(A.nomePessoa(o.responsavel)) : '') + (o.fora_rotina ? ' <span class="tag obra">fora da rotina</span>' : '') + '</div>'
    + (o.descricao ? '<p class="ad-card-desc">' + esc(o.descricao) + '</p>' : '')
    + '<div class="ad-mini"><span>Etapas concluídas</span><b>' + x.feitas + ' de ' + x.total + '</b></div>' + A.barra(x.andamento, 100)
    + '<div class="ad-mini"><span>Realizado' + (x.teto ? ' de ' + A.rs(x.teto) : '') + '</span><b class="' + (x.estouro ? "mau-t" : "") + '">' + A.rs(x.gasto) + '</b></div>' + A.barra(x.gasto, x.teto || x.gasto || 1, x.estouro ? "mau" : "obra")
    + '<div class="nums"><div>Orçado<b>' + (x.orcado ? A.rs(x.orcado) : "—") + '</b></div><div>Prazo<b class="' + (x.atrasada ? "mau-t" : "") + '">' + (o.fim_previsto ? A.fd(o.fim_previsto).slice(0, 5) + "/" + o.fim_previsto.slice(2, 4) : "—") + '</b></div>'
    + (x.semValor ? '<div>Sem valor<b class="at-t">' + x.semValor + '</b></div>' : '') + '</div>'
    + (x.prox ? '<div class="ad-prox">' + A.P.icon("seta") + '<span>Próxima: ' + esc(x.prox.servico) + '</span></div>' : '') + '</article>';
}

/* ---------- todas as etapas (a visão da planilha de orçamentos) ---------- */
function listaEtapas(el){
  el = el || $("corpo");
  const q = A.norm(S.q), ed = podeEtapas();
  const list = A.d.orcamentos.filter(p => (S.st === "pendentes" ? A.orcPendente(p) : S.st === "todos" || p.status === S.st) && (!S.pri || p.prioridade === S.pri) && (!S.urg || p.urgencia === S.urg)
    && (!S.prev || (S.prev === "sem" ? !p.previsao && !p.grupo : p.previsao === S.prev)) && (!q || A.norm([p.local, p.servico, p.obs, (A.obra(p.obra_id) || {}).nome, ...(p.cotacoes || []).map(c => c.prestador)].join(" ")).includes(q)));
  const projs = []; list.forEach(p => { if(!projs.includes(p.obra_id || "")) projs.push(p.obra_id || ""); });
  const prevs = [...new Set(A.d.orcamentos.map(p => p.previsao).filter(Boolean))].sort();
  let h = cabecalho() + resumoTopo() + abas()
    + '<div class="ad-filtros"><input type="search" id="pj-q" class="sel" placeholder="Buscar etapa, projeto ou prestador" value="' + esc(S.q) + '">'
    + '<select class="sel" id="oc-st" aria-label="Status">' + A.opts([["pendentes", "Pendentes"], ["todos", "Todos os status"]].concat(A.ST_ORC), S.st) + '</select>'
    + '<select class="sel" id="oc-urg" aria-label="Urgência">' + A.opts([["Prioridade", "Só “prioridade”"], ["Postergar", "Só “postergar”"]], S.urg, "Prioridade e postergar") + '</select>'
    + '<select class="sel" id="oc-prev" aria-label="Previsão">' + A.opts([["sem", "Sem mês de previsão"]].concat(prevs.map(m => [m, "Previsto para " + A.mesCurto(m)])), S.prev, "Qualquer previsão") + '</select></div>';
  if(!projs.length) h += '<div class="empty">Nenhuma etapa encontrada.</div>';
  h += projs.map(id => { const o = A.obra(id) || {nome: "Sem projeto", id: ""}; const items = list.filter(p => (p.obra_id || "") === id); const tv = items.reduce((a, p) => a + A.orcValor(p), 0);
    return '<section class="ad-loc"><header><h2><a href="#projetos/' + esc(o.id) + '">' + A.P.icon("pasta") + esc(o.nome) + '</a>' + (o.status ? ' ' + A.st(o.status) : '') + '</h2><span>' + (tv ? '<b>' + A.brl(tv) + '</b>' : 'sem valor') + '</span></header><ul>' + items.map(p => linhaEtapa(p, ed)).join("") + '</ul></section>'; }).join("");
  el.innerHTML = h;
  ligarTopo(el, () => listaEtapas());
  $("pj-q").oninput = e => { S.q = e.target.value; clearTimeout(S.t); S.t = setTimeout(() => { listaEtapas(); const i = $("pj-q"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); };
  $("oc-st").onchange = e => { S.st = e.target.value; listaEtapas(); }; $("oc-urg").onchange = e => { S.urg = e.target.value; listaEtapas(); }; $("oc-prev").onchange = e => { S.prev = e.target.value; listaEtapas(); };
  ligarEtapas(el, () => listaEtapas());
}

/* uma etapa (linha): usada na página do projeto e em Todas as etapas */
function linhaEtapa(p, ed){
  const v = A.orcValor(p), b = A.orcBase(p), pai = p.grupo && A.d.orcamentos.find(x => x.id === p.grupo);
  const cs = (p.cotacoes || []).filter(c => c.prestador || A.cotTot(c));
  const sts = A.ST_ORC.filter(s => s !== "Aprovado" || A.pode.aprovar || p.status === "Aprovado");
  const atr = A.orcPendente(p) && p.prazo && p.prazo < A.hoje();
  const srv = p.servico_id && A.d.servicos.find(r => r.id === p.servico_id);
  return '<li class="ad-orc' + (p.status === "Concluído" ? ' feito' : '') + '"><div class="ad-orc-t"><span class="ad-n">#' + p.ordem + '</span>' + A.prio(p.prioridade) + (p.urgencia ? '<span class="ad-urg' + (p.urgencia === "Prioridade" ? ' pr' : '') + '">' + esc(p.urgencia) + '</span>' : '')
    + (p.responsavel ? '<span class="tag">' + A.P.icon("user") + esc(A.nomePessoa(p.responsavel)) + '</span>' : '') + (p.prazo ? '<span class="tag' + (atr ? ' atr' : '') + '">' + A.P.icon("cal") + 'até ' + A.fd(p.prazo).slice(0, 5) + '</span>' : '') + '</div>'
    + '<div class="ad-orc-m"><b>' + esc(p.servico) + '</b><small>' + (pai ? 'Incluído no orçamento da etapa #' + pai.ordem + ' (' + esc(pai.servico) + ')' : cs.length ? cs.map(c => esc(c.prestador || "Estimativa") + ': ' + (b === c ? '<b>' + A.brl(A.cotTot(c)) + '</b>' : A.brl(A.cotTot(c))) + (c.esc ? ' (escolhido)' : '')).join(" · ") : 'Sem orçamento ainda')
      + (srv ? '<br>Executado: <a href="#" data-srv="' + esc(srv.id) + '">' + esc(A.curto(srv)) + ' · ' + A.brl(A.valor(srv)) + '</a>' : '') + (p.obs ? '<br>' + esc(p.obs) : '') + (p.aprovado_por ? '<br>Aprovado por ' + esc(A.nomePessoa(p.aprovado_por)) : '') + '</small></div>'
    + '<div class="ad-orc-c">' + (ed ? '<select class="sel mini" data-stq="' + esc(p.id) + '" aria-label="Status">' + A.opts(sts, p.status) + '</select>' : A.st(p.status))
    + (pai ? '' : ed ? '<input type="month" class="sel mini" data-pvq="' + esc(p.id) + '" value="' + esc(p.previsao || "") + '" aria-label="Mês previsto" title="Mês previsto (entra na projeção do ano)">' : (p.previsao ? '<small>' + A.mesCurto(p.previsao) + '</small>' : '')) + '</div>'
    + '<div class="ad-orc-v">' + (pai ? '<small>incluído no #' + pai.ordem + '</small>' : '<b>' + (v ? A.brl(v) : '—') + '</b><small>' + (b ? esc(b.prestador || "Estimativa") + (b.esc ? " (escolhido)" : cs.filter(c => A.cotTot(c)).length > 1 ? " (menor)" : "") : "sem valor") + '</small>') + '</div>'
    + '<div class="ad-orc-a">' + (!A.DIR && A.pode.servicos && A.orcPendente(p) && !p.grupo ? '<button type="button" class="btn small" data-exec="' + esc(p.id) + '" title="Foi feito: registrar o serviço realizado">' + A.P.icon("check") + ' Executado</button>' : '')
    + '<button type="button" class="btn small ghost" data-ed="' + esc(p.id) + '">' + (ed ? 'Editar' : 'Ver') + (cs.length ? ' (' + cs.length + ')' : '') + '</button></div></li>';
}
function ligarEtapas(el, depois){
  el.querySelectorAll("[data-ed]").forEach(b => b.onclick = () => formEtapa(A.d.orcamentos.find(p => p.id === b.dataset.ed), null, depois));
  el.querySelectorAll("[data-exec]").forEach(b => b.onclick = () => executar(A.d.orcamentos.find(p => p.id === b.dataset.exec), depois));
  el.querySelectorAll("[data-srv]").forEach(a => a.onclick = ev => { ev.preventDefault(); const r = A.d.servicos.find(s => s.id === a.dataset.srv); if(r) A.formServico(r, null, depois); });
  el.querySelectorAll("[data-stq]").forEach(s => s.onchange = async () => { const p = A.d.orcamentos.find(x => x.id === s.dataset.stq);
    try{ await A.atualizar("orcamentos", p.id, {status: s.value}); A.toast(s.value === "Orçado" ? "Etapa orçada: quem aprova recebe o aviso" : "Status atualizado"); depois(); }catch(e){ A.toast("Não salvou: " + A.erro(e)); s.value = p.status; } });
  el.querySelectorAll("[data-pvq]").forEach(i => i.onchange = async () => { try{ await A.atualizar("orcamentos", i.dataset.pvq, {previsao: i.value || null}); A.toast(i.value ? "Previsto para " + A.mesNome(i.value).toLowerCase() : "Sem previsão"); }catch(e){ A.toast("Não salvou: " + A.erro(e)); } });
}
/* etapa executada → serviço realizado já preenchido (prestador, valores, projeto) */
function executar(p, depois){
  const b = A.orcBase(p), grupo = A.d.orcamentos.filter(x => x.grupo === p.id);
  A.formServico(null, {local: p.local, problema: p.servico + (grupo.length ? " + " + grupo.map(x => x.servico).join(" + ") : ""), prestador: (b && b.prestador) || "", mo: b ? A.num(b.mo) : 0, mat: b ? A.num(b.mat) : 0,
    pagamento: (b && b.pagamento) || "", projetado: A.orcValor(p) || null, orcamento_ids: [p.id], tipos: ["Manutenção / Reparo"], obra_id: p.obra_id || ""}, depois);
}

/* ---------- página do projeto ---------- */
async function pagina(el, id){
  const o = A.obra(id); if(!o){ el.innerHTML = '<div class="empty">Projeto não encontrado. <a href="#projetos">Voltar para os projetos</a></div>'; return; }
  const x = A.projNums(o), ed = podeProj(o), edE = podeEtapas();
  let regs = []; try{ const {data} = await A.sb.from("adm_registros").select("*").eq("obra_id", id).order("criado_em", {ascending: false}); regs = data || []; }catch(_){}
  const re = () => pagina(el, id);
  let h = '<a class="ad-voltar" href="#projetos">‹ Projetos</a><div class="topo"><div><h1>' + esc(o.nome) + '</h1><p class="sub-t">' + esc([o.tipo, o.local !== o.nome ? o.local : "", (o.setores || []).join(", ")].filter(Boolean).join(" · ")) + '</p>'
    + '<div class="ad-tags">' + A.st(o.status) + A.prio(o.prioridade) + (o.responsavel ? '<span class="tag">' + A.P.icon("user") + esc(A.nomePessoa(o.responsavel)) + '</span>' : '<span class="tag">sem responsável</span>') + (o.fora_rotina ? '<span class="tag obra">fora da rotina</span>' : '') + (o.aprovado_por ? '<span class="tag">Aprovado por ' + esc(A.nomePessoa(o.aprovado_por)) + '</span>' : '') + '</div></div>'
    + '<div class="acoes-l">' + (A.pode.aprovar && !A.DIR && !["Aprovado", "Em andamento", "Concluído", "Cancelado"].includes(o.status) ? '<button type="button" class="btn primary" id="pj-aprovar">' + A.P.icon("check") + ' Aprovar projeto</button>' : '')
    + (ed && !A.pode.aprovar && ["Ideia", "Planejamento", "Em orçamento"].includes(o.status) ? '<button type="button" class="btn" id="pj-pedir">' + A.P.icon("bell") + ' Pedir aprovação</button>' : '')
    + (ed ? '<button type="button" class="btn" id="pj-editar">' + A.P.icon("edit") + ' Editar projeto</button>' : '') + '</div></div>';
  h += A.kpis([{v: x.orcado ? A.brl0(x.orcado) : "—", n: "Orçado nas etapas", d: x.semValor ? x.semValor + " etapa(s) sem valor" : ""},
    {v: A.num(o.orcamento) ? A.brl0(A.num(o.orcamento)) : "—", n: "Orçamento aprovado", d: A.num(o.orcamento) ? "" : "vale o orçado nas etapas"},
    {v: A.brl0(x.gasto), n: "Realizado", tom: x.estouro ? "mau" : "", d: x.teto ? A.pct(x.gasto, x.teto) + "% do orçamento" : ""},
    {v: x.andamento + "%", n: "Andamento", d: x.feitas + " de " + x.total + " etapas concluídas"},
    {v: o.fim_previsto ? A.fd(o.fim_previsto) : "—", n: o.fim_real ? "Terminou em " + A.fd(o.fim_real) : "Prazo", tom: x.atrasada ? "mau" : "", d: o.inicio ? "início " + A.fd(o.inicio) : ""}]);
  const T = {};
  // ideia e planejamento
  T.ideia = '<section class="painel ad-sec ad-ideia"><h3>' + A.P.icon("sparkle") + 'Ideia e planejamento' + (ed ? '<button type="button" class="btn small ghost" id="pj-plan">Editar</button>' : '') + '</h3>'
    + (o.descricao || o.plano || (o.links || []).length ? '<div class="ad-ideia-g"><div><span class="rot">A ideia (o que e por quê)</span><p>' + (o.descricao ? esc(o.descricao) : '<span class="nota">—</span>') + '</p></div><div><span class="rot">Como será feito</span><p>' + (o.plano ? esc(o.plano) : '<span class="nota">—</span>') + '</p></div></div>'
      + ((o.links || []).length ? '<div class="ad-tags">' + o.links.map(l => '<a class="tag" href="' + esc(l.url) + '" target="_blank" rel="noopener">' + A.P.icon("link") + esc(l.nome || "Link") + '</a>').join("") + '</div>' : '')
      : '<p class="vazio">Descreva a ideia do projeto, o porquê e como será feito' + (ed ? ' em Editar' : '') + '. Inclua links de referências, fotos e propostas.</p>') + '</section>';
  // etapas planejadas (com os orçamentos)
  T.etapas = '<section class="painel ad-sec"><h3>' + A.P.icon("stairs") + 'Etapas planejadas <small>cada etapa com os orçamentos dos prestadores; com responsável e prazo, aparece em Minhas tarefas</small>' + (edE ? '<button type="button" class="btn small primary" id="pj-etapa">+ Nova etapa</button>' : '') + '</h3>'
    + (x.etapas.length ? '<ul class="ad-etapas2">' + x.etapas.map(p => linhaEtapa(p, edE)).join("") + '</ul>' : '<p class="vazio">Nenhuma etapa ainda. Inclua o que precisa ser feito e as cotações de cada prestador.</p>') + '</section>';
  // orçamentos recebidos (comparativo)
  const cot = x.etapas.filter(p => !p.grupo && (p.cotacoes || []).some(c => A.cotTot(c) || c.prestador));
  const prestadores = [...new Set(cot.flatMap(p => p.cotacoes.map(c => c.prestador || "Estimativa")))];
  T.orcamentos = '<section class="painel"><h3>' + A.P.icon("coins") + 'Orçamentos recebidos <small>' + cot.reduce((a, p) => a + p.cotacoes.length, 0) + ' cotações de ' + prestadores.length + ' prestador(es)</small></h3>'
    + (cot.length ? '<div class="tblw"><table class="dt"><thead><tr><th>Etapa</th><th>Prestador</th><th class="n">Mão de obra</th><th class="n">Material</th><th class="n">Total</th></tr></thead><tbody>'
      + cot.map(p => { const b = A.orcBase(p); return p.cotacoes.map((c, i) => '<tr class="' + (b === c && p.cotacoes.length > 1 ? 'esc' : '') + '">' + (i === 0 ? '<td rowspan="' + p.cotacoes.length + '"><b>' + esc(p.servico) + '</b></td>' : '') + '<td>' + esc(c.prestador || "Estimativa") + (c.esc ? ' <span class="ad-st t-marca">escolhido</span>' : b === c && p.cotacoes.length > 1 ? ' <span class="ad-st t-ok">menor</span>' : '') + (c.proposta ? '<small class="bl">' + (/^https?:/.test(c.proposta) ? '<a href="' + esc(c.proposta) + '" target="_blank" rel="noopener">proposta</a>' : esc(c.proposta)) + '</small>' : '') + '</td><td class="n">' + A.brl(A.num(c.mo)) + '</td><td class="n">' + A.brl(A.num(c.mat)) + '</td><td class="n"><b>' + A.brl(A.cotTot(c)) + '</b></td></tr>').join(""); }).join("")
      + '<tr class="tot"><td colspan="4">Total considerado (escolhido ou menor de cada etapa)</td><td class="n">' + A.brl(x.orcado) + '</td></tr></tbody></table></div>' : '<p class="vazio">Nenhuma cotação ainda. Em cada etapa, use Editar › Adicionar orçamento / prestador.</p>') + '</section>';
  // realizado
  T.realizado = '<section class="painel"><h3>' + A.P.icon("check") + 'O que foi realizado <small>serviços executados das etapas ou ligados ao projeto</small>' + (!A.DIR && A.pode.servicos ? '<button type="button" class="btn small" id="pj-gasto">+ Registrar serviço</button>' : '') + '</h3>'
    + (x.gastos.length ? '<div class="ad-lista">' + x.gastos.map(e => '<div><span>' + (e.kind === "srv" ? '<a href="#" data-srv="' + esc(e.id) + '">' + esc(A.curtoE(e)) + '</a>' : esc(A.curtoE(e))) + ' <small>· ' + esc([A.mesCurto(e.mes), e.prestador].filter(Boolean).join(" · ")) + '</small></span><b>' + A.rs(A.valor(e)) + '</b></div>').join("")
      + '<div class="tot"><span>Total realizado' + (x.orcado ? ' · orçado ' + A.rs(x.orcado) : '') + '</span><b class="' + (x.estouro ? "mau-t" : "") + '">' + A.rs(x.gasto) + '</b></div></div>' : '<p class="vazio">Nada realizado ainda. Quando uma etapa for feita, clique em Executado nela.</p>') + '</section>';
  // cronograma de pagamentos
  T.pagamentos = '<section class="painel"><h3>' + A.P.icon("wallet") + 'Cronograma de pagamentos <small>entrada e parcelas: entram na Projeção do ano</small></h3><div class="tblw"><table class="dt"><thead><tr><th>Mês</th><th>Descrição</th><th class="n">Valor</th><th>Pago</th>' + (ed ? '<th></th>' : '') + '</tr></thead><tbody>'
    + (x.parcelas.length ? x.parcelas.map(p => '<tr><td>' + A.mesCurto(p.mes) + '</td><td>' + esc(p.desc || "") + '</td><td class="n">' + A.rs(A.num(p.valor)) + '</td><td><input type="checkbox" data-pago="' + esc(p.id) + '"' + (p.pago ? " checked" : "") + (ed ? "" : " disabled") + ' aria-label="Pago"></td>' + (ed ? '<td><button type="button" class="ad-ic" data-pdel="' + esc(p.id) + '" aria-label="Tirar parcela">×</button></td>' : '') + '</tr>').join("")
      + '<tr class="tot"><td colspan="2">Total · pago ' + A.rs(x.parcelas.filter(p => p.pago).reduce((a, p) => a + A.num(p.valor), 0)) + '</td><td class="n">' + A.rs(x.parcelas.reduce((a, p) => a + A.num(p.valor), 0)) + '</td><td colspan="' + (ed ? 2 : 1) + '"></td></tr>' : '<tr><td colspan="5"><div class="vazio">Sem parcelas. Sem cronograma, a projeção usa o mês previsto de cada etapa.</div></td></tr>') + '</tbody></table></div>'
    + (ed ? '<form class="ad-add" id="f-parc"><input type="month" name="mes" required aria-label="Mês"><input name="desc" placeholder="Ex.: entrada, parcela (boleto)"><span class="ad-money"><i>R$</i><input name="valor" inputmode="decimal" placeholder="0,00" required></span><input type="number" name="vezes" min="1" max="36" value="1" aria-label="Repetir por quantos meses" title="Repetir por quantos meses"><button class="btn small primary">Incluir</button></form><p class="nota">“Entrada + 5x”: inclua a entrada e depois a parcela com 5 no último campo.</p>' : '') + '</section>';
  // andamento
  T.andamento = '<section class="painel"><h3>' + A.P.icon("activity") + 'Andamento <small>o que aconteceu, com data e quem registrou</small></h3>'
    + (ed ? '<form class="ad-reg" id="f-reg"><textarea name="texto" rows="2" placeholder="Ex.: Pintor confirmou para segunda; material comprado." required></textarea><div class="ad-reg-l"><select name="status" class="sel" aria-label="Status do projeto">' + A.opts(A.ST_PROJ.filter(s => s !== "Aprovado" || A.pode.aprovar || o.status === "Aprovado"), o.status) + '</select><button class="btn small primary">Registrar</button></div></form>' : '')
    + '<ul class="ad-tl">' + (regs.length ? regs.map(r => '<li><b>' + esc(A.nomePessoa(r.autor)) + '</b> <small>' + new Date(r.criado_em).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit"}) + (r.status ? ' · ' + esc(r.status) : '') + '</small><p>' + esc(r.texto) + '</p></li>').join("") : '<li class="vazio">Nenhum registro ainda.</li>') + '</ul></section>';
  if(o.obs) T.ideia += '<p class="nota">' + esc(o.obs) + '</p>';
  /* abas da página do projeto (menu reto, como nas turmas e no painel das consultoras) */
  const ABAS = [["ideia", "Ideia e planejamento", "sparkle", ""], ["etapas", "Etapas", "stairs", x.feitas + "/" + x.total],
    ["orcamentos", "Orçamentos", "coins", String(x.etapas.reduce((a, p) => a + (p.cotacoes || []).filter(c => c.prestador || A.cotTot(c)).length, 0))],
    ["realizado", "Realizado", "check", x.gasto ? A.mil(x.gasto) : ""], ["pagamentos", "Pagamentos", "wallet", x.parcelas.length ? String(x.parcelas.length) : ""], ["andamento", "Andamento", "activity", regs.length ? String(regs.length) : ""]];
  if(S.abaDe !== o.id){ S.abaDe = o.id; S.aba = o.descricao || o.plano ? "ideia" : "etapas"; }
  if(!ABAS.some(t => t[0] === S.aba)) S.aba = "etapas";
  h += '<nav class="ad-abas" role="tablist" aria-label="Partes do projeto">' + ABAS.map(([k, n, ic, c]) => '<button type="button" class="ad-aba" role="tab" data-aba="' + k + '" aria-pressed="' + (S.aba === k) + '" aria-selected="' + (S.aba === k) + '">' + A.P.icon(ic) + n + (c ? '<em>' + esc(c) + '</em>' : '') + '</button>').join("") + '</nav>'
    + '<div class="ad-aba-c">' + T[S.aba] + '</div>';
  el.innerHTML = h;
  // eventos
  const salvar = async patch => { try{ await A.atualizar("obras", o.id, patch); re(); }catch(e){ A.toast("Não salvou: " + A.erro(e)); } };
  ligarEtapas(el, re);
  el.querySelectorAll("[data-aba]").forEach(b => b.onclick = () => { S.aba = b.dataset.aba; re(); });
  if($("pj-editar")) $("pj-editar").onclick = () => formProjeto(o);
  if($("pj-plan")) $("pj-plan").onclick = () => formProjeto(o, true);
  if($("pj-etapa")) $("pj-etapa").onclick = () => formEtapa(null, o, re);
  if($("pj-gasto")) $("pj-gasto").onclick = () => A.formServico(null, {obra_id: o.id, local: o.local || "", setores: o.setores || []}, re);
  if($("pj-pedir")) $("pj-pedir").onclick = async () => { await salvar({status: "Aguardando aprovação"}); A.toast("Pedido enviado para quem aprova"); };
  if($("pj-aprovar")) $("pj-aprovar").onclick = async () => {
    try{ await A.atualizar("obras", o.id, {status: "Aprovado", orcamento: A.num(o.orcamento) || x.orcado || null});
      const orcadas = x.etapas.filter(p => p.status === "Orçado"); for(const p of orcadas) await A.atualizar("orcamentos", p.id, {status: "Aprovado"});
      await A.sb.from("adm_registros").insert({obra_id: o.id, texto: "Projeto aprovado" + (x.orcado ? " com orçamento de " + A.rs(A.num(o.orcamento) || x.orcado) : "") + (orcadas.length ? "; " + orcadas.length + " etapa(s) orçada(s) aprovada(s)" : "") + ".", status: "Aprovado"});
      A.toast("Projeto aprovado"); re(); }catch(e){ A.toast("Não aprovou: " + A.erro(e)); } };
  el.querySelectorAll("[data-pago]").forEach(c => c.onchange = () => salvar({parcelas: x.parcelas.map(p => p.id === c.dataset.pago ? Object.assign({}, p, {pago: c.checked}) : p)}));
  el.querySelectorAll("[data-pdel]").forEach(b => b.onclick = () => salvar({parcelas: x.parcelas.filter(p => p.id !== b.dataset.pdel)}));
  if($("f-parc")) $("f-parc").onsubmit = ev => { ev.preventDefault(); const f = ev.target; const n = Math.max(1, +f.vezes.value || 1), v = A.num(f.valor.value); const novas = [];
    for(let i = 0; i < n; i++) novas.push({id: A.uid() + i, mes: A.mesSoma(f.mes.value, i), desc: f.desc.value.trim() + (n > 1 ? " (" + (i + 1) + "/" + n + ")" : ""), valor: v, pago: false});
    salvar({parcelas: x.parcelas.concat(novas)}); };
  if($("f-reg")){ const f = $("f-reg"); f.onsubmit = async ev => { ev.preventDefault(); const st = f.status.value; const b = f.querySelector("button"); b.disabled = true;
    const {error} = await A.sb.from("adm_registros").insert({obra_id: o.id, texto: f.texto.value.trim(), status: st !== o.status ? st : null});
    if(error){ A.toast("Não registrou: " + A.erro(error)); b.disabled = false; return; }
    if(st !== o.status){ const patch = {status: st}; if(st === "Concluído" && !o.fim_real) patch.fim_real = A.hoje(); if(st === "Em andamento" && !o.inicio) patch.inicio = A.hoje(); salvar(patch); } else re(); }; }
}

/* ---------- formulário do projeto ---------- */
function formProjeto(o, soPlano){
  const n = Object.assign({}, o || {nome: "", tipo: "Manutenção", local: "", setores: [], status: "Planejamento", prioridade: "media", links: [], fora_rotina: false});
  let links = (n.links || []).map(l => Object.assign({}, l));
  const html = () => '<h2>' + (o ? (soPlano ? "Ideia e planejamento" : "Editar projeto") : "Novo projeto") + '</h2><form class="form-g" id="f-proj">'
    + (soPlano ? '' : A.campo("Nome do projeto", '<input name="nome" required value="' + esc(n.nome) + '" placeholder="Ex.: Reforma da recepção">', true)
      + A.campo("Tipo", '<select name="tipo">' + A.opts(A.TIPOS_PROJ.concat(A.TIPOS_PROJ.includes(n.tipo) || !n.tipo ? [] : [n.tipo]), n.tipo) + '</select>') + A.campo("Local", '<input name="local" list="dl-locais" value="' + esc(n.local || "") + '">')
      + '<div class="larga"><span class="rot">Setores atendidos</span>' + A.chips("setores", A.SETORES, n.setores || [], true) + '</div>'
      + A.campo("Status", '<select name="status">' + A.opts(A.ST_PROJ.filter(s => s !== "Aprovado" || A.pode.aprovar || n.status === "Aprovado"), n.status) + '</select>', false, A.pode.aprovar ? "" : "Para aprovar, use “Aguardando aprovação”: quem aprova recebe o aviso.")
      + A.campo("Prioridade", '<select name="prioridade">' + A.opts(Object.entries(A.PRIOR).map(([k, v]) => [k, v[0]]), n.prioridade) + '</select>')
      + A.campo("Responsável", '<select name="responsavel">' + A.opts(A.pessoas.map(p => [p.email, p.nome || p.email]), String(n.responsavel || "").toLowerCase(), "Ninguém ainda") + '</select>')
      + A.campo("Orçamento aprovado (teto)", A.dinheiro("orcamento", n.orcamento), false, "Em branco = soma do orçado nas etapas")
      + A.campo("Início", '<input type="date" name="inicio" value="' + esc(n.inicio || "") + '">') + A.campo("Fim previsto", '<input type="date" name="fim_previsto" value="' + esc(n.fim_previsto || "") + '">')
      + (o ? A.campo("Terminou em", '<input type="date" name="fim_real" value="' + esc(n.fim_real || "") + '">') : '')
      + '<label class="larga chk"><input type="checkbox" name="fora_rotina"' + (n.fora_rotina ? " checked" : "") + '> <span><b>Obra ou investimento fora da rotina</b> — os gastos ficam separados da manutenção de rotina nos Resultados (como a obra do telhado)</span></label>')
    + A.campo("A ideia: o que é e por que fazer", '<textarea name="descricao" rows="4" placeholder="Ex.: A recepção é a primeira impressão de quem chega. Teto baixo manchado, porta desregulada e fita de LED queimada.">' + esc(n.descricao || "") + '</textarea>', true)
    + A.campo("Como será feito (planejamento)", '<textarea name="plano" rows="5" placeholder="Ordem das etapas, quem faz, cuidados (ex.: fazer no recesso para não parar o atendimento), compras de material…">' + esc(n.plano || "") + '</textarea>', true)
    + '<div class="larga"><span class="rot">Links (referências, fotos, propostas, pasta no Drive)</span><div id="pj-links">' + links.map((l, i) => '<div class="ad-add"><input data-lnome="' + i + '" placeholder="Nome" value="' + esc(l.nome || "") + '"><input data-lurl="' + i + '" placeholder="https://…" value="' + esc(l.url || "") + '" style="flex:2"><button type="button" class="ad-ic" data-ldel="' + i + '" aria-label="Tirar link">×</button></div>').join("") + '</div><button type="button" class="btn small ghost" id="pj-addl">+ Link</button></div>'
    + (soPlano ? '' : A.campo("Observações", '<textarea name="obs" rows="2">' + esc(n.obs || "") + '</textarea>', true))
    + '<div class="acoes larga"><button class="btn primary">Salvar</button><button type="button" class="btn" data-fechar>Cancelar</button><span class="msg" id="pj-msg"></span>' + (o && !soPlano && A.pode.editar ? '<button type="button" class="btn mau" id="pj-del" style="margin-left:auto">Excluir</button>' : '') + '</div></form>';
  const lerLinks = () => document.querySelectorAll("[data-lurl]").forEach(i => { const k = +i.dataset.lurl; links[k].url = i.value.trim(); links[k].nome = document.querySelector('[data-lnome="' + k + '"]').value.trim(); });
  const guardado = {}; const lerForm = () => { const f = $("f-proj"); if(!f) return; new FormData(f).forEach((v, k) => guardado[k] = v); guardado.fora_rotina = f.fora_rotina ? f.fora_rotina.checked : n.fora_rotina; guardado.setores = A.lerChips(f, "setores"); };
  const montar = () => { A.abrir(html()); const f = $("f-proj");
    Object.entries(guardado).forEach(([k, v]) => { if(f[k] && f[k].type !== "checkbox" && typeof v === "string") f[k].value = v; });
    $("pj-addl").onclick = () => { lerLinks(); lerForm(); links.push({nome: "", url: ""}); Object.assign(n, guardado); montar(); };
    f.querySelectorAll("[data-ldel]").forEach(b => b.onclick = () => { lerLinks(); lerForm(); links.splice(+b.dataset.ldel, 1); Object.assign(n, guardado); montar(); });
    f.onsubmit = async ev => { ev.preventDefault(); lerLinks(); const v = k => f[k] ? f[k].value.trim() : undefined;
      const obj = {descricao: v("descricao") || null, plano: v("plano") || null, links: links.filter(l => l.url).map(l => ({nome: l.nome || "Link", url: l.url}))};
      if(!soPlano) Object.assign(obj, {nome: v("nome"), tipo: v("tipo"), local: v("local") || null, setores: A.lerChips(f, "setores"), status: v("status"), prioridade: v("prioridade"), responsavel: v("responsavel") || null,
        orcamento: v("orcamento") ? A.num(v("orcamento")) : null, inicio: v("inicio") || null, fim_previsto: v("fim_previsto") || null, obs: v("obs") || null, fora_rotina: f.fora_rotina.checked});
      if(o && !soPlano) obj.fim_real = v("fim_real") || null;
      try{ const r = o ? await A.atualizar("obras", o.id, obj) : await A.salvar("obras", obj); A.fechar(); A.toast("Projeto salvo"); if(o) A.recarregarTela(); else location.hash = "projetos/" + r.id; }catch(e){ $("pj-msg").textContent = "Não salvou: " + A.erro(e); } };
    if($("pj-del")) $("pj-del").onclick = () => { const x = A.projNums(o); A.confirmar("“" + o.nome + "” será removido para toda a equipe." + (x.etapas.length ? " As " + x.etapas.length + " etapas dele também serão excluídas." : "") + " Os serviços realizados continuam, só ficam sem projeto.", async () => { for(const p of x.etapas) await A.excluir("orcamentos", p.id); await A.excluir("obras", o.id); location.hash = "projetos"; }); };
  };
  montar();
}

/* ---------- formulário da etapa (com as cotações) ---------- */
function cotHtml(c, i, ed){
  return '<div class="ad-cot' + (c.esc ? ' esc' : '') + '" data-i="' + i + '"><div class="ad-cot-h"><b>Orçamento ' + A.pad(i + 1) + '</b>' + (ed ? '<button type="button" class="chip" data-esc aria-pressed="' + !!c.esc + '">' + (c.esc ? "Escolhido" : "Escolher") + '</button><button type="button" class="ad-ic" data-cdel aria-label="Tirar orçamento">×</button>' : '') + '</div>'
    + '<div class="form-g">' + A.campo("Prestador / empresa", '<input data-k="prestador" list="dl-prest" value="' + esc(c.prestador || "") + '" placeholder="Vazio = estimativa">', true)
    + A.campo("Mão de obra", A.dinheiro("", c.mo, ' data-k="mo"')) + A.campo("Materiais", A.dinheiro("", c.mat, ' data-k="mat"'))
    + A.campo("Data", '<input type="date" data-k="data" value="' + esc(c.data || "") + '">') + A.campo("Pagamento", '<input data-k="pagamento" value="' + esc(c.pagamento || "") + '">')
    + A.campo("Proposta (nome, nº ou link)", '<input data-k="proposta" value="' + esc(c.proposta || "") + '">', true) + '</div><div class="ad-cot-t">Total <b>' + A.brl(A.cotTot(c)) + '</b></div></div>';
}
function formEtapa(p, proj, depois){
  const ed = podeEtapas();
  const prox = Math.max(0, ...A.d.orcamentos.map(x => x.ordem || 0)) + 1;
  const d = Object.assign({ordem: prox, local: proj ? (proj.local || proj.nome) : "", servico: "", prioridade: proj ? proj.prioridade : "media", urgencia: "", status: "Realizar orçamento", previsao: "", grupo: "", cotacoes: [{}], obs: "", obra_id: proj ? proj.id : "", responsavel: "", prazo: ""}, p || {});
  let cots = (d.cotacoes || []).map(c => Object.assign({}, c)); if(!cots.length) cots = [{}];
  const irmaos = () => A.d.orcamentos.filter(x => x.obra_id === ($("f-orc") ? $("f-orc").obra_id.value : d.obra_id) && x.id !== d.id && !x.grupo);
  const pj = A.obra(d.obra_id);
  A.abrir('<h2>' + (p ? (ed ? "Editar etapa" : "Etapa") + " #" + d.ordem : "Nova etapa") + '</h2>' + (pj ? '<p class="nota" style="margin-top:0">Projeto: <b>' + esc(pj.nome) + '</b></p>' : '') + '<form id="f-orc">'
    + '<div class="pac-bloco"><h3>Etapa</h3><div class="form-g">' + A.campo("O que precisa ser feito", '<input name="servico" required value="' + esc(d.servico) + '" placeholder="Ex.: Pintura das paredes e massa">', true)
      + A.campo("Projeto", '<select name="obra_id" required>' + A.opts(A.d.obras.filter(o => A.projAtivo(o) || o.id === d.obra_id).map(o => [o.id, o.nome]), d.obra_id || "", "Escolha o projeto") + '</select>') + A.campo("Local", '<input name="local" list="dl-locais" required value="' + esc(d.local) + '">')
      + '<div><span class="rot">Prioridade</span>' + A.chips("prioridade", Object.entries(A.PRIOR).map(([k, v]) => [k, v[0]]), d.prioridade) + '</div>'
      + '<div><span class="rot">Urgência</span><div class="ad-chips" data-chips="urgencia" data-solto="1">' + ["Prioridade", "Postergar"].map(u => '<button type="button" class="chip" data-v="' + u + '" aria-pressed="' + (d.urgencia === u) + '">' + u + '</button>').join("") + '</div></div>'
      + A.campo("Status", '<select name="status">' + A.opts(A.ST_ORC.filter(s => s !== "Aprovado" || A.pode.aprovar || d.status === "Aprovado"), d.status) + '</select>', false, A.pode.aprovar ? "" : "“Orçado” avisa quem aprova")
      + A.campo("Previsão (mês)", '<input type="month" name="previsao" value="' + esc(d.previsao || "") + '">', false, "Entra na projeção do ano")
      + A.campo("Responsável", '<select name="responsavel">' + A.opts(A.pessoas.map(x => [x.email, x.nome || x.email]), String(d.responsavel || "").toLowerCase(), "Ninguém") + '</select>', false, "Com prazo, vai para Minhas tarefas")
      + A.campo("Prazo", '<input type="date" name="prazo" value="' + esc(d.prazo || "") + '">') + A.campo("Nº", '<input name="ordem" inputmode="numeric" value="' + esc(d.ordem) + '">') + '</div></div>'
    + '<div class="pac-bloco"><h3>Orçamentos dos prestadores</h3><div class="form-g">' + A.campo("Incluída no orçamento de outra etapa do projeto", '<select name="grupo">' + A.opts(irmaos().map(x => [x.id, "#" + x.ordem + " " + x.servico]), d.grupo || "", "Não, tem orçamento próprio") + '</select>', true, "Como as células mescladas da planilha: o valor fica só na etapa principal") + '</div>'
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
  f.obra_id.onchange = () => { const o = A.obra(f.obra_id.value); if(o && !f.local.value.trim()) f.local.value = o.local || o.nome; const g = f.grupo.value; f.grupo.innerHTML = A.opts(irmaos().map(x => [x.id, "#" + x.ordem + " " + x.servico]), g, "Não, tem orçamento próprio"); };
  if($("oc-addc")) $("oc-addc").onclick = () => { lerCots(); cots.push({}); pintaCots(); };
  if(!ed){ f.querySelectorAll("input,select,textarea,.chip").forEach(i => i.disabled = true); return; }
  f.onsubmit = async ev => { ev.preventDefault(); lerCots(); const v = k => f[k].value.trim();
    const obj = {ordem: +v("ordem") || prox, local: v("local"), servico: v("servico"), obra_id: v("obra_id") || null, prioridade: A.lerChips(f, "prioridade") || "media", urgencia: A.lerChips(f, "urgencia") || null, status: v("status"), previsao: v("previsao") || null,
      grupo: v("grupo") || null, responsavel: v("responsavel") || null, prazo: v("prazo") || null, obs: v("obs") || null,
      cotacoes: v("grupo") ? [] : cots.filter(c => (c.prestador || "").trim() || A.cotTot(c) || (c.proposta || "").trim()).map(c => Object.fromEntries(Object.entries(c).filter(([, x]) => x !== "" && x != null && x !== false)))};
    if(!obj.local || !obj.servico || !obj.obra_id){ $("oc-msg").textContent = "Informe o que precisa ser feito, o projeto e o local."; return; }
    try{ if(p) await A.atualizar("orcamentos", p.id, obj); else await A.salvar("orcamentos", obj); A.fechar(); A.toast("Etapa salva"); (depois || A.recarregarTela)(); }catch(e){ $("oc-msg").textContent = "Não salvou: " + A.erro(e); } };
  if($("oc-del")) $("oc-del").onclick = () => A.confirmar("“" + p.servico + "” será removida para toda a equipe.", async () => { await A.excluir("orcamentos", p.id); (depois || A.recarregarTela)(); });
}
A.editarOrc = id => { const p = A.d.orcamentos.find(x => x.id === id); if(p) formEtapa(p, null, A.recarregarTela); };
})();
