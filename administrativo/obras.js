/* Administrativo › Obras e projetos: o que é maior que a rotina (obra do telhado, reformas, projetos).
   Cada obra junta: orçamentos (o que foi cotado), serviços realizados (o que foi gasto), etapas com responsável e prazo
   (vão para Minhas tarefas), cronograma de pagamentos (entra na Projeção do ano) e a linha do tempo do andamento. */
(function(){
"use strict";
const A = window.ADM, esc = A.esc, $ = A.$;
const S = {filtro: "ativas", q: ""};
const pode = o => !A.DIR && (A.pode.obras || (o && String(o.responsavel || "").toLowerCase() === String((A.eu && A.eu.email) || "").toLowerCase()));

A.TELAS.obras = async (el, rota) => { if(rota.sub) return detalhe(el, rota.sub); lista(el); };

function lista(el){
  el = el || $("corpo");
  const ativas = A.d.obras.filter(A.obraAtiva);
  const nums = ativas.map(A.obraNums);
  const q = A.norm(S.q);
  const list = A.d.obras.filter(o => (S.filtro === "todas" || (S.filtro === "ativas" ? A.obraAtiva(o) : !A.obraAtiva(o))) && (!q || A.norm([o.nome, o.local, o.descricao, A.nomePessoa(o.responsavel)].join(" ")).includes(q)))
    .sort((a, b) => A.ST_OBRA.indexOf(a.status) - A.ST_OBRA.indexOf(b.status) || String(a.fim_previsto || "9").localeCompare(String(b.fim_previsto || "9")));
  let h = '<div class="topo"><div><h1>Obras e projetos</h1><p class="sub-t">O que é maior que a rotina: orçamento aprovado, gasto, etapas, pagamentos e andamento</p></div>'
    + (pode() ? '<div class="acoes-l"><button type="button" class="btn primary" id="ob-nova">' + A.P.icon("edit") + ' Nova obra ou projeto</button></div>' : '') + '</div>';
  h += A.kpis([{v: String(ativas.length), n: "Em aberto", d: ativas.filter(o => o.status === "Em andamento").length + " em andamento"},
    {v: A.brl0(nums.reduce((a, x) => a + x.teto, 0)), n: "Orçamento das obras em aberto"},
    {v: A.brl0(nums.reduce((a, x) => a + x.gasto, 0)), n: "Já gasto nelas"},
    {v: String(ativas.filter(o => o.status === "Aguardando aprovação").length), n: "Aguardando aprovação", tom: ativas.some(o => o.status === "Aguardando aprovação") ? "atencao" : ""},
    {v: String(nums.filter(x => x.atrasada).length), n: "Com prazo vencido", tom: nums.some(x => x.atrasada) ? "mau" : ""}]);
  h += '<div class="ad-filtros"><div class="seg">' + [["ativas", "Em aberto"], ["fechadas", "Concluídas e canceladas"], ["todas", "Todas"]].map(([k, n]) => '<button type="button" data-fl="' + k + '" aria-pressed="' + (S.filtro === k) + '">' + n + '</button>').join("") + '</div>'
    + '<input type="search" id="ob-q" class="sel" placeholder="Buscar obra, local ou responsável" value="' + esc(S.q) + '"></div>';
  h += list.length ? '<div class="grade">' + list.map(cartao).join("") + '</div>' : '<div class="empty">' + (A.d.obras.length ? "Nenhuma obra neste filtro." : "Nenhuma obra cadastrada ainda. Use “Nova obra ou projeto” para algo maior que a rotina: uma reforma, a obra do telhado, um projeto de layout.") + '</div>';
  el.innerHTML = h;
  el.querySelectorAll("[data-fl]").forEach(b => b.onclick = () => { S.filtro = b.dataset.fl; lista(); });
  $("ob-q").oninput = e => { S.q = e.target.value; clearTimeout(S.t); S.t = setTimeout(() => { lista(); const i = $("ob-q"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); };
  if($("ob-nova")) $("ob-nova").onclick = () => formObra(null);
  el.querySelectorAll("[data-obra]").forEach(c => c.onclick = () => location.hash = "obras/" + c.dataset.obra);
}
function cartao(o){
  const x = A.obraNums(o);
  return '<article class="card ad-obra" data-obra="' + esc(o.id) + '" tabindex="0"><div class="ad-obra-t"><h3>' + esc(o.nome) + '</h3>' + A.st(o.status) + '</div>'
    + '<div class="sub">' + esc([o.tipo, o.local].filter(Boolean).join(" · ")) + (o.responsavel ? ' · ' + esc(A.nomePessoa(o.responsavel)) : '') + '</div>'
    + '<div class="ad-mini"><span>Andamento</span><b>' + x.andamento + '%</b></div>' + A.barra(x.andamento, 100)
    + '<div class="ad-mini"><span>Gasto' + (x.teto ? ' de ' + A.rs(x.teto) : '') + '</span><b class="' + (x.estouro ? "mau-t" : "") + '">' + A.rs(x.gasto) + '</b></div>' + A.barra(x.gasto, x.teto || x.gasto || 1, x.estouro ? "mau" : "obra")
    + '<div class="nums"><div>Prazo<b class="' + (x.atrasada ? "mau-t" : "") + '">' + (o.fim_previsto ? A.fd(o.fim_previsto).slice(0, 5) + (o.fim_previsto.slice(0, 4) !== A.hoje().slice(0, 4) ? "/" + o.fim_previsto.slice(2, 4) : "") : "—") + '</b></div><div>Etapas<b>' + x.feitas + '/' + x.etapas.length + '</b></div><div>Orçamentos<b>' + x.orcs.length + '</b></div></div></article>';
}

/* ---------- uma obra ---------- */
async function detalhe(el, id){
  const o = A.obra(id); if(!o){ el.innerHTML = '<div class="empty">Obra não encontrada. <a href="#obras">Voltar para as obras</a></div>'; return; }
  const x = A.obraNums(o), ed = pode(o);
  let regs = []; try{ const {data} = await A.sb.from("adm_registros").select("*").eq("obra_id", id).order("criado_em", {ascending: false}); regs = data || []; }catch(_){}
  let h = '<a class="ad-voltar" href="#obras">‹ Obras e projetos</a><div class="topo"><div><h1>' + esc(o.nome) + '</h1><p class="sub-t">' + esc([o.tipo, o.local, (o.setores || []).join(", ")].filter(Boolean).join(" · ")) + '</p><div class="ad-tags">' + A.st(o.status) + A.prio(o.prioridade) + (o.responsavel ? '<span class="tag">' + A.P.icon("user") + esc(A.nomePessoa(o.responsavel)) + '</span>' : '') + (o.aprovado_por ? '<span class="tag">Aprovada por ' + esc(A.nomePessoa(o.aprovado_por)) + '</span>' : '') + '</div></div>'
    + '<div class="acoes-l">' + (A.pode.aprovar && !A.DIR && ["Aguardando aprovação", "Planejamento", "Em orçamento"].includes(o.status) ? '<button type="button" class="btn primary" id="ob-aprovar">' + A.P.icon("check") + ' Aprovar</button>' : '')
    + (ed ? '<button type="button" class="btn" id="ob-editar">' + A.P.icon("edit") + ' Editar</button>' : '') + '</div></div>';
  h += A.kpis([{v: x.teto ? A.brl0(x.teto) : "—", n: A.num(o.orcamento) ? "Orçamento aprovado" : "Orçado nos itens", d: A.num(o.orcamento) && x.orcado ? "itens: " + A.rs(x.orcado) : ""},
    {v: A.brl0(x.gasto), n: "Gasto até agora", tom: x.estouro ? "mau" : "", d: x.teto ? A.pct(x.gasto, x.teto) + "% do orçamento" : ""},
    {v: A.brl0(x.saldo), n: "Saldo a gastar"}, {v: x.andamento + "%", n: "Andamento", d: x.feitas + " de " + x.etapas.length + " etapas"},
    {v: o.fim_previsto ? A.fd(o.fim_previsto) : "—", n: o.fim_real ? "Terminou em " + A.fd(o.fim_real) : "Prazo", tom: x.atrasada ? "mau" : "", d: o.inicio ? "início " + A.fd(o.inicio) : ""}]);
  if(o.descricao) h += '<p class="ad-desc">' + esc(o.descricao) + '</p>';
  h += '<div class="dois">';
  // etapas
  h += '<section class="painel"><h3>Etapas <small>com responsável e prazo, aparecem em Minhas tarefas</small></h3><ul class="ad-etapas">' + (x.etapas.length ? x.etapas.map(e => { const atr = !e.feito && e.prazo && e.prazo < A.hoje(); const minha = String(e.responsavel || "").toLowerCase() === String((A.eu && A.eu.email) || "").toLowerCase();
      return '<li class="' + (e.feito ? "feito" : "") + '"><label><input type="checkbox" data-et="' + esc(e.id) + '"' + (e.feito ? " checked" : "") + (ed || minha ? "" : " disabled") + '><span>' + esc(e.nome) + '<small>' + esc([e.responsavel ? A.nomePessoa(e.responsavel) : "", e.prazo ? "até " + A.fd(e.prazo) : "", e.feito && e.feito_em ? "feita em " + A.fd(e.feito_em) : ""].filter(Boolean).join(" · ")) + '</small></span></label>' + (atr ? '<em class="mau-t">atrasada</em>' : '') + (ed ? '<button type="button" class="ad-ic" data-etdel="' + esc(e.id) + '" aria-label="Tirar etapa">×</button>' : '') + '</li>'; }).join("") : '<li class="vazio">Nenhuma etapa ainda.</li>') + '</ul>'
    + (ed ? '<form class="ad-add" id="f-etapa"><input name="nome" placeholder="Nova etapa (ex.: retirada do forro)" required><select name="responsavel" class="sel" aria-label="Responsável">' + A.opts(A.pessoas.map(p => [p.email, p.nome || p.email]), "", "Responsável") + '</select><input type="date" name="prazo" aria-label="Prazo"><button class="btn small primary">Incluir</button></form>' : '') + '</section>';
  // linha do tempo
  h += '<section class="painel"><h3>Andamento <small>o que aconteceu, com data e quem registrou</small></h3>'
    + (ed ? '<form class="ad-reg" id="f-reg"><textarea name="texto" rows="2" placeholder="Ex.: Forro retirado, aguardando o gesseiro na segunda." required></textarea><div class="ad-reg-l"><label>Andamento <input type="range" name="andamento" min="0" max="100" step="5" value="' + x.andamento + '"><output>' + x.andamento + '%</output></label><select name="status" class="sel" aria-label="Status">' + A.opts(A.ST_OBRA.filter(s => s !== "Aprovada" || A.pode.aprovar), o.status) + '</select><button class="btn small primary">Registrar</button></div></form>' : '')
    + '<ul class="ad-tl">' + (regs.length ? regs.map(r => '<li><b>' + esc(A.nomePessoa(r.autor)) + '</b> <small>' + new Date(r.criado_em).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}) + (r.andamento != null ? ' · ' + r.andamento + '%' : '') + (r.status ? ' · ' + esc(r.status) : '') + '</small><p>' + esc(r.texto) + '</p></li>').join("") : '<li class="vazio">Nenhum registro ainda.</li>') + '</ul></section>';
  h += '</div><div class="dois">';
  // gastos
  h += '<section class="painel"><h3>Gastos <small>serviços realizados ligados a esta obra</small>' + (!A.DIR && A.pode.servicos ? '<button type="button" class="btn small" id="ob-gasto">+ Registrar gasto</button>' : '') + '</h3>'
    + (x.gastos.length ? '<div class="ad-lista">' + x.gastos.map(e => '<div><span>' + (e.kind === "srv" ? '<a href="#servicos" data-srv="' + esc(e.id) + '">' + esc(A.curtoE(e)) + '</a>' : esc(A.curtoE(e))) + ' <small>· ' + esc([A.mesCurto(e.mes), e.prestador].filter(Boolean).join(" · ")) + '</small></span><b>' + A.rs(A.valor(e)) + '</b></div>').join("") + '<div class="tot"><span>Total</span><b>' + A.rs(x.gasto) + '</b></div></div>' : '<p class="vazio">Nenhum gasto ligado. Ao registrar um serviço, escolha esta obra no campo “Obra ou projeto”.</p>') + '</section>';
  // orçamentos
  h += '<section class="painel"><h3>Orçamentos da obra <small>itens cotados que fazem parte dela</small>' + (ed ? '<button type="button" class="btn small" id="ob-vinc">+ Ligar orçamento</button>' : '') + '</h3>'
    + (x.orcs.length ? '<div class="ad-lista">' + x.orcs.map(p => '<div><span>' + esc(p.local + ": " + p.servico) + ' <small>· ' + esc(p.status) + '</small></span><b>' + (A.orcValor(p) ? A.rs(A.orcValor(p)) : "—") + '</b>' + (ed ? '<button type="button" class="ad-ic" data-desv="' + esc(p.id) + '" aria-label="Desligar da obra">×</button>' : '') + '</div>').join("") + '</div>' : '<p class="vazio">Nenhum orçamento ligado.</p>') + '</section>';
  h += '</div>';
  // cronograma de pagamentos
  h += '<section class="painel ad-sec"><h3>Cronograma de pagamentos <small>entrada e parcelas por mês: entram na Projeção do ano</small></h3><div class="tblw"><table class="dt"><thead><tr><th>Mês</th><th>Descrição</th><th class="n">Valor</th><th>Pago</th>' + (ed ? '<th></th>' : '') + '</tr></thead><tbody>'
    + (x.parcelas.length ? x.parcelas.map(p => '<tr><td>' + A.mesCurto(p.mes) + '</td><td>' + esc(p.desc || "") + '</td><td class="n">' + A.rs(A.num(p.valor)) + '</td><td><input type="checkbox" data-pago="' + esc(p.id) + '"' + (p.pago ? " checked" : "") + (ed ? "" : " disabled") + ' aria-label="Pago"></td>' + (ed ? '<td><button type="button" class="ad-ic" data-pdel="' + esc(p.id) + '" aria-label="Tirar parcela">×</button></td>' : '') + '</tr>').join("")
      + '<tr class="tot"><td colspan="2">Total · pago ' + A.rs(x.parcelas.filter(p => p.pago).reduce((a, p) => a + A.num(p.valor), 0)) + '</td><td class="n">' + A.rs(x.parcelas.reduce((a, p) => a + A.num(p.valor), 0)) + '</td><td colspan="' + (ed ? 2 : 1) + '"></td></tr>' : '<tr><td colspan="5"><div class="vazio">Sem parcelas. Sem cronograma, a projeção espalha o saldo da obra até o fim previsto.</div></td></tr>') + '</tbody></table></div>'
    + (ed ? '<form class="ad-add" id="f-parc"><input type="month" name="mes" required aria-label="Mês"><input name="desc" placeholder="Ex.: entrada, parcela 2/5 (boleto)"><span class="ad-money"><i>R$</i><input name="valor" inputmode="decimal" placeholder="0,00" required></span><input type="number" name="vezes" min="1" max="36" value="1" aria-label="Repetir por quantos meses" title="Repetir por quantos meses"><button class="btn small primary">Incluir</button></form><p class="nota">Para “entrada + 5x”, inclua a entrada e depois a parcela com 5 no último campo: ela se repete nos meses seguintes.</p>' : '') + '</section>';
  if(o.obs) h += '<p class="nota">' + esc(o.obs) + '</p>';
  el.innerHTML = h;
  // eventos
  const salvarObra = async patch => { try{ await A.atualizar("obras", o.id, patch); detalhe(el, id); }catch(e){ A.toast("Não salvou: " + A.erro(e)); } };
  if($("ob-editar")) $("ob-editar").onclick = () => formObra(o);
  if($("ob-aprovar")) $("ob-aprovar").onclick = async () => { await salvarObra({status: "Aprovada", orcamento: A.num(o.orcamento) || x.orcado || null}); await A.sb.from("adm_registros").insert({obra_id: o.id, texto: "Obra aprovada" + (x.teto ? " com orçamento de " + A.rs(x.teto) : "") + ".", status: "Aprovada"}); detalhe(el, id); };
  el.querySelectorAll("[data-et]").forEach(c => c.onchange = async () => { const {error} = await A.sb.rpc("adm_etapa_status", {p_obra: o.id, p_etapa: c.dataset.et, p_feito: c.checked}); if(error){ A.toast("Não salvou: " + A.erro(error)); c.checked = !c.checked; return; }
    await A.carregar(); const n = A.obraNums(A.obra(o.id)); if(n.etapas.length) await A.atualizar("obras", o.id, {andamento: Math.round(n.feitas / n.etapas.length * 100)}).catch(() => {}); detalhe(el, id); });
  el.querySelectorAll("[data-etdel]").forEach(b => b.onclick = () => salvarObra({etapas: x.etapas.filter(e => e.id !== b.dataset.etdel)}));
  if($("f-etapa")) $("f-etapa").onsubmit = ev => { ev.preventDefault(); const f = ev.target; salvarObra({etapas: x.etapas.concat([{id: A.uid(), nome: f.nome.value.trim(), responsavel: f.responsavel.value || null, prazo: f.prazo.value || null, feito: false}])}); };
  if($("f-reg")){ const f = $("f-reg"); f.andamento.oninput = () => f.querySelector("output").textContent = f.andamento.value + "%";
    f.onsubmit = async ev => { ev.preventDefault(); const and = +f.andamento.value, st = f.status.value; const b = f.querySelector("button"); b.disabled = true;
      const {error} = await A.sb.from("adm_registros").insert({obra_id: o.id, texto: f.texto.value.trim(), andamento: and, status: st !== o.status ? st : null});
      if(error){ A.toast("Não registrou: " + A.erro(error)); b.disabled = false; return; }
      const patch = {andamento: and}; if(st !== o.status){ patch.status = st; if(st === "Concluída" && !o.fim_real) patch.fim_real = A.hoje(); if(st === "Em andamento" && !o.inicio) patch.inicio = A.hoje(); }
      salvarObra(patch); }; }
  el.querySelectorAll("[data-pago]").forEach(c => c.onchange = () => salvarObra({parcelas: x.parcelas.map(p => p.id === c.dataset.pago ? Object.assign({}, p, {pago: c.checked}) : p)}));
  el.querySelectorAll("[data-pdel]").forEach(b => b.onclick = () => salvarObra({parcelas: x.parcelas.filter(p => p.id !== b.dataset.pdel)}));
  if($("f-parc")) $("f-parc").onsubmit = ev => { ev.preventDefault(); const f = ev.target; const n = Math.max(1, +f.vezes.value || 1), v = A.num(f.valor.value); const novas = [];
    for(let i = 0; i < n; i++) novas.push({id: A.uid() + i, mes: A.mesSoma(f.mes.value, i), desc: f.desc.value.trim() + (n > 1 ? " (" + (i + 1) + "/" + n + ")" : ""), valor: v, pago: false});
    salvarObra({parcelas: x.parcelas.concat(novas)}); };
  if($("ob-gasto")) $("ob-gasto").onclick = () => A.formServico && A.formServico(null, {obra_id: o.id, local: o.local || "", setores: o.setores || [], tipos: ["Obra"]}, () => detalhe(el, id));
  el.querySelectorAll("[data-srv]").forEach(a => a.onclick = ev => { ev.preventDefault(); const r = A.d.servicos.find(s => s.id === a.dataset.srv); if(r && A.formServico) A.formServico(r, null, () => detalhe(el, id)); });
  el.querySelectorAll("[data-desv]").forEach(b => b.onclick = async () => { try{ await A.atualizar("orcamentos", b.dataset.desv, {obra_id: null}); detalhe(el, id); }catch(e){ A.toast(A.erro(e)); } });
  if($("ob-vinc")) $("ob-vinc").onclick = () => vincular(o, () => detalhe(el, id));
}
function vincular(o, depois){
  const livres = A.d.orcamentos.filter(p => A.orcPendente(p) && !p.grupo && p.obra_id !== o.id);
  A.abrir('<h2>Ligar orçamentos à obra</h2><p class="nota">Marque os itens de Orçamentos que fazem parte de “' + esc(o.nome) + '”. Eles saem da projeção avulsa e passam a contar dentro da obra.</p><input type="search" id="vc-q" class="sel" placeholder="Buscar por local ou serviço" style="width:100%"><div class="ad-pick" id="vc-l"></div><div class="acoes"><button type="button" class="btn primary" id="vc-ok">Ligar</button><button type="button" class="btn" data-fechar>Cancelar</button></div>');
  const sel = new Set(); const pinta = () => { const q = A.norm($("vc-q").value); $("vc-l").innerHTML = livres.filter(p => !q || A.norm(p.local + " " + p.servico).includes(q) || sel.has(p.id)).slice(0, 60).map(p => '<label><input type="checkbox" value="' + esc(p.id) + '"' + (sel.has(p.id) ? " checked" : "") + '><span><b>#' + p.ordem + ' ' + esc(p.servico) + '</b><small>' + esc(p.local) + ' · ' + esc(p.status) + (p.obra_id ? ' · em outra obra' : '') + '</small></span><b>' + (A.orcValor(p) ? A.rs(A.orcValor(p)) : "—") + '</b></label>').join("") || '<p class="vazio">Nada encontrado.</p>';
    $("vc-l").querySelectorAll("input").forEach(c => c.onchange = () => c.checked ? sel.add(c.value) : sel.delete(c.value)); };
  $("vc-q").oninput = pinta; pinta();
  $("vc-ok").onclick = async () => { try{ for(const id of sel){ await A.atualizar("orcamentos", id, {obra_id: o.id}); for(const g of A.d.orcamentos.filter(x => x.grupo === id)) await A.atualizar("orcamentos", g.id, {obra_id: o.id}); } A.fechar(); depois(); }catch(e){ A.toast("Não salvou: " + A.erro(e)); } };
}
function formObra(o){
  const n = o || {nome: "", tipo: "Obra", local: "", setores: [], status: "Planejamento", prioridade: "media"};
  A.abrir('<h2>' + (o ? "Editar obra ou projeto" : "Nova obra ou projeto") + '</h2><form class="form-g" id="f-obra">'
    + A.campo("Nome", '<input name="nome" required value="' + esc(n.nome) + '" placeholder="Ex.: Reforma da recepção">', true)
    + A.campo("Tipo", '<select name="tipo">' + A.opts(A.TIPOS_OBRA, n.tipo) + '</select>') + A.campo("Local", '<input name="local" list="dl-locais" value="' + esc(n.local || "") + '">')
    + '<div class="larga"><span class="rot">Setores atendidos</span>' + A.chips("setores", A.SETORES, n.setores || [], true) + '</div>'
    + A.campo("Status", '<select name="status">' + A.opts(A.ST_OBRA.filter(s => s !== "Aprovada" || A.pode.aprovar || n.status === "Aprovada"), n.status) + '</select>', false, A.pode.aprovar ? "" : "Para aprovar, marque “Aguardando aprovação”: quem aprova recebe o aviso.")
    + A.campo("Prioridade", '<select name="prioridade">' + A.opts(Object.entries(A.PRIOR).map(([k, v]) => [k, v[0]]), n.prioridade) + '</select>')
    + A.campo("Responsável", '<select name="responsavel">' + A.opts(A.pessoas.map(p => [p.email, p.nome || p.email]), String(n.responsavel || "").toLowerCase(), "Ninguém ainda") + '</select>')
    + A.campo("Orçamento aprovado (teto)", A.dinheiro("orcamento", n.orcamento), false, "Em branco = soma dos orçamentos ligados")
    + A.campo("Início", '<input type="date" name="inicio" value="' + esc(n.inicio || "") + '">') + A.campo("Fim previsto", '<input type="date" name="fim_previsto" value="' + esc(n.fim_previsto || "") + '">')
    + (o ? A.campo("Terminou em", '<input type="date" name="fim_real" value="' + esc(n.fim_real || "") + '">') : '')
    + A.campo("Descrição", '<textarea name="descricao" rows="3">' + esc(n.descricao || "") + '</textarea>', true)
    + A.campo("Observações", '<textarea name="obs" rows="2">' + esc(n.obs || "") + '</textarea>', true)
    + '<div class="acoes larga"><button class="btn primary">Salvar</button><button type="button" class="btn" data-fechar>Cancelar</button>' + (o && A.pode.obras ? '<button type="button" class="btn mau" id="ob-del" style="margin-left:auto">Excluir</button>' : '') + '</div></form>');
  const f = $("f-obra");
  f.onsubmit = async ev => { ev.preventDefault(); const v = k => f[k] ? f[k].value.trim() : undefined;
    const obj = {nome: v("nome"), tipo: v("tipo"), local: v("local") || null, setores: A.lerChips(f, "setores"), status: v("status"), prioridade: v("prioridade"), responsavel: v("responsavel") || null,
      orcamento: v("orcamento") ? A.num(v("orcamento")) : null, inicio: v("inicio") || null, fim_previsto: v("fim_previsto") || null, descricao: v("descricao") || null, obs: v("obs") || null};
    if(o) obj.fim_real = v("fim_real") || null;
    try{ const r = o ? await A.atualizar("obras", o.id, obj) : await A.salvar("obras", obj); A.fechar(); A.toast("Obra salva"); location.hash = "obras/" + r.id; if(o) A.recarregarTela(); }catch(e){ A.toast("Não salvou: " + A.erro(e)); } };
  if($("ob-del")) $("ob-del").onclick = () => A.confirmar("“" + o.nome + "” será removida para toda a equipe. Os serviços e orçamentos ligados continuam, só ficam sem obra.", async () => { await A.excluir("obras", o.id); location.hash = "obras"; });
}
})();
