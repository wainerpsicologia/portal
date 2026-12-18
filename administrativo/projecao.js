/* Administrativo › Projeção do ano: realizado mês a mês + o que está previsto até dezembro.
   Previsto = obras aprovadas/em andamento (pelas parcelas do cronograma ou, sem parcelas, o saldo espalhado até o fim previsto)
            + orçamentos pendentes com mês de previsão (os que não fazem parte de uma obra)
            + rotina estimada (média mensal dos últimos 12 meses, ou o valor definido pela supervisão). */
(function(){
"use strict";
const A = window.ADM, esc = A.esc, $ = A.$;
/* em novembro e dezembro o ano que importa para planejar já é o seguinte */
const S = {ano: +A.mesAtual().slice(0, 4) + (+A.mesAtual().slice(5, 7) >= 11 ? 1 : 0), rotina: true, semMes: false};
const APROV = ["Aprovado", "Em andamento", "Parado"];

A.rotinaMedia = () => { const cfg = A.d.config.find(c => c.ano === S.ano); if(cfg && cfg.rotina_mensal != null) return {v: A.num(cfg.rotina_mensal), def: true};
  const ate = A.mesSoma(A.mesAtual(), -1), de = A.mesSoma(ate, -11); const R = A.resultados(A.C, de, ate); return {v: R.k.rot / 12, def: false}; };

A.projecaoAno = (ano, comRotina) => {
  if(comRotina === undefined) comRotina = S.rotina;
  const meses = A.mesesEntre(ano + "-01", ano + "-12"), atual = A.mesAtual();
  const M = Object.fromEntries(meses.map(m => [m, {rot: 0, obra: 0, pObra: 0, pOrc: 0, pRot: 0, itens: []}]));
  for(const e of A.C){ const x = M[e.mes]; if(!x) continue; if(e.obra) x.obra += A.valor(e); else x.rot += A.valor(e); }
  const futuro = m => m >= atual;
  let depois = 0, antes = 0; // previsto para depois do ano / atrasado (mês de previsão que já passou)
  // projetos: parcelas do cronograma (se houver) ou as etapas pendentes pelo mês de previsão
  const semMes = [], add = (m, v, k, it) => { if(m < atual){ antes += v; m = atual; } if(M[m]){ M[m][k] += v; M[m].itens.push(it); } else if(m > ano + "-12") depois += v; };
  for(const o of A.d.obras.filter(A.projAtivo)){
    const aprovado = APROV.includes(o.status), n = A.projNums(o);
    const parc = n.parcelas.filter(p => !p.pago && A.num(p.valor) > 0);
    if(parc.length){ parc.forEach(p => add(p.mes, A.num(p.valor), "pObra", {t: o.nome + (p.desc ? " · " + p.desc : ""), v: A.num(p.valor), k: "obra", id: o.id})); continue; }
    const pend = n.etapas.filter(p => A.orcPendente(p) && !p.grupo && A.orcValor(p) > 0);
    const semData = pend.filter(p => !p.previsao);
    pend.filter(p => p.previsao).forEach(p => { const ap = aprovado || APROV.includes(p.status); add(p.previsao, A.orcValor(p), ap ? "pObra" : "pOrc", {t: o.nome + ": " + p.servico, v: A.orcValor(p), k: "obra", id: o.id, st: p.status}); });
    if(semData.length && aprovado && o.fim_previsto){ // aprovado com prazo: espalha até o fim previsto
      const ini = [atual, String(o.inicio || "").slice(0, 7)].filter(Boolean).sort().pop(), fim = String(o.fim_previsto).slice(0, 7), ms = A.mesesEntre(ini, fim < ini ? ini : fim);
      const v = semData.reduce((a, p) => a + A.orcValor(p), 0) / ms.length; ms.forEach(m => add(m, v, "pObra", {t: o.nome + " (etapas sem mês, até o fim previsto)", v, k: "obra", id: o.id}));
    } else semData.forEach(p => semMes.push(p));
  }
  for(const p of A.d.orcamentos.filter(p => A.orcPendente(p) && !p.grupo && !p.obra_id)){ const v = A.orcValor(p); if(!p.previsao){ semMes.push(p); continue; } if(v) add(p.previsao, v, "pOrc", {t: p.local + ": " + p.servico, v, k: "orc", id: p.id, st: p.status}); }
  // rotina estimada (meses que ainda não fecharam)
  const rm = A.rotinaMedia();
  if(comRotina) meses.filter(futuro).forEach(m => { M[m].pRot = m === atual ? Math.max(0, rm.v - M[m].rot) : rm.v; });
  const cfg = A.d.config.find(c => c.ano === ano) || {};
  const realizado = meses.reduce((a, m) => a + M[m].rot + M[m].obra, 0), previsto = meses.reduce((a, m) => a + M[m].pObra + M[m].pOrc + M[m].pRot, 0);
  return {meses, M, realizado, previsto, total: realizado + previsto, teto: A.num(cfg.teto), cfg, rotina: rm, semMes, semMesV: semMes.reduce((a, p) => a + A.orcValor(p), 0), depois, antes,
    pObra: meses.reduce((a, m) => a + M[m].pObra, 0), pOrc: meses.reduce((a, m) => a + M[m].pOrc, 0), pRot: meses.reduce((a, m) => a + M[m].pRot, 0)};
};

A.TELAS.projecao = async (el) => pintar(el);
function pintar(el){
  el = el || $("corpo");
  const J = A.projecaoAno(S.ano), atual = A.mesAtual(), editar = !A.DIR && A.pode.editar;
  const anos = [...new Set([+atual.slice(0, 4) - 1, +atual.slice(0, 4), +atual.slice(0, 4) + 1, ...A.d.servicos.map(r => +String(r.mes).slice(0, 4))])].filter(Boolean).sort();
  let h = '<div class="topo"><div><h1>Projeção do ano</h1><p class="sub-t">Realizado até agora e o que está previsto até dezembro: projetos aprovados, etapas com mês definido e a rotina</p></div>'
    + '<div class="acoes-l"><select class="sel" id="pj-ano" aria-label="Ano">' + A.opts(anos.map(a => [a, a]), S.ano) + '</select>'
    + (A.pode.aprovar && !A.DIR ? '<button type="button" class="btn" id="pj-teto">' + A.P.icon("target") + ' Teto do ano</button>' : '') + '</div></div>';
  const pctTeto = J.teto ? A.pct(J.total, J.teto) : 0;
  h += A.kpis([{v: A.brl0(J.realizado), n: "Realizado em " + S.ano}, {v: A.brl0(J.previsto), n: "Previsto até dezembro", d: "aprovado " + A.rs(J.pObra) + " · em planejamento " + A.rs(J.pOrc) + (S.rotina ? " · rotina " + A.rs(J.pRot) : "")},
    {v: A.brl0(J.total), n: "Projeção do ano", tom: J.teto && J.total > J.teto ? "mau" : ""},
    J.teto ? {v: pctTeto + "%", n: "do teto de " + A.brl0(J.teto), tom: pctTeto > 100 ? "mau" : pctTeto > 85 ? "atencao" : "ok", d: J.total > J.teto ? "passa " + A.rs(J.total - J.teto) : "sobram " + A.rs(J.teto - J.total)} : {v: "—", n: "Teto do ano não definido", d: A.pode.aprovar ? "defina em Teto do ano" : "a supervisão define"},
    {v: A.brl0(J.semMesV), n: "Etapas sem mês", tom: J.semMesV ? "atencao" : "", d: J.semMes.length + " etapas: defina a previsão para entrarem na conta"}]);
  // gráfico mensal empilhado + acumulado
  const tot = m => { const x = J.M[m]; return x.rot + x.obra + x.pObra + x.pOrc + x.pRot; };
  const max = Math.max(1, ...J.meses.map(tot));
  const SER = [["rot", "Realizado (rotina e projetos)", "c-rot"], ["obra", "Realizado fora da rotina", "c-obra"], ["pObra", "Previsto: aprovado", "c-pobra"], ["pOrc", "Previsto: em planejamento", "c-porc"], ["pRot", "Rotina estimada", "c-prot"]];
  h += '<section class="painel ad-sec"><h3>Mês a mês <small>' + (S.ano === +atual.slice(0, 4) ? "de " + A.mesNome(atual).toLowerCase() + " em diante é previsão" : "") + '</small>'
    + '<label class="ad-tog"><input type="checkbox" id="pj-rot"' + (S.rotina ? " checked" : "") + '> Incluir rotina estimada (' + A.rs(J.rotina.v) + '/mês' + (J.rotina.def ? ', definida' : ', média de 12 meses') + ')</label></h3>'
    + '<div class="ad-colw"><div class="ad-cols pilha">' + J.meses.map(m => { const x = J.M[m], t = tot(m);
      return '<button type="button" class="ad-col' + (m === atual ? ' atual' : '') + '" data-mes="' + m + '" title="Ver o que compõe ' + A.mesNome(m) + '"><small>' + (t ? A.mil(t) : "—") + '</small><span class="stk" style="height:' + (t / max * 100).toFixed(1) + '%">'
        + SER.slice().reverse().map(([k0, , c]) => x[k0] > 0 ? '<i class="' + c + '" style="flex:' + x[k0].toFixed(2) + '"></i>' : '').join("") + '</span><span>' + A.mes3(m) + '</span></button>'; }).join("") + '</div></div>'
    + '<div class="leg">' + SER.filter(([k0]) => k0 !== "pRot" || S.rotina).map(([, n, c]) => '<span><i class="' + c + '"></i>' + n + '</span>').join("") + '</div>'
    + (J.antes ? '<p class="nota at-t">' + A.rs(J.antes) + ' em etapas com previsão em meses que já passaram: foram somados a ' + A.mesNome(atual).toLowerCase() + '. Atualize a previsão.</p>' : '')
    + (J.depois ? '<p class="nota">' + A.rs(J.depois) + ' previstos para depois de ' + S.ano + '.</p>' : '') + '</section>';
  // acumulado x teto
  let acc = 0; const pts = J.meses.map(m => { acc += tot(m); return acc; }); const maxA = Math.max(1, J.teto, ...pts);
  const W = 600, H = 170, x = i => 30 + i * (W - 50) / 11, y = v => H - 22 - v / maxA * (H - 40);
  const iAt = J.meses.indexOf(atual);
  h += '<div class="dois"><section class="painel"><h3>Acumulado no ano <small>' + (J.teto ? 'linha tracejada = teto do ano' : 'defina o teto para comparar') + '</small></h3><svg class="ad-line" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Gasto acumulado no ano">'
    + (J.teto ? '<line class="teto" x1="30" x2="' + (W - 20) + '" y1="' + y(J.teto) + '" y2="' + y(J.teto) + '"/><text class="tt" x="' + (W - 22) + '" y="' + (y(J.teto) - 5) + '" text-anchor="end">teto ' + A.mil(J.teto) + '</text>' : '')
    + '<polyline class="real" points="' + pts.map((v, i) => (iAt >= 0 && i > iAt) ? null : x(i) + "," + y(v)).filter(Boolean).join(" ") + '"/>'
    + (iAt >= 0 && iAt < 11 ? '<polyline class="prev" points="' + pts.map((v, i) => i >= iAt ? x(i) + "," + y(v) : null).filter(Boolean).join(" ") + '"/>' : '')
    + J.meses.map((m, i) => '<text class="mx" x="' + x(i) + '" y="' + (H - 6) + '" text-anchor="middle">' + A.mes3(m) + '</text>').join("")
    + '<text class="fim" x="' + (x(11) - 8) + '" y="' + (y(pts[11]) + 18) + '" text-anchor="end">' + A.mil(pts[11]) + '</text></svg></section>';
  // pagamentos programados das obras
  const parc = A.d.obras.filter(o => o.status !== "Cancelado").flatMap(o => (o.parcelas || []).filter(p => !p.pago).map(p => Object.assign({obra: o}, p))).sort((a, b) => String(a.mes).localeCompare(String(b.mes)));
  h += '<section class="painel"><h3>Pagamentos programados <small>parcelas em aberto dos projetos (para o Financeiro)</small></h3>' + (parc.length ? '<div class="ad-lista">' + parc.slice(0, 12).map(p => '<div><span><a href="#projetos/' + esc(p.obra.id) + '">' + esc(p.obra.nome) + '</a>' + (p.desc ? ' <small>· ' + esc(p.desc) + '</small>' : '') + '</span><small class="' + (p.mes < atual ? "mau-t" : "") + '">' + A.mesCurto(p.mes) + ' · <b>' + A.rs(A.num(p.valor)) + '</b></small></div>').join("") + '</div>' : '<p class="vazio">Nenhuma parcela em aberto. Cadastre o cronograma de pagamentos dentro de cada obra.</p>') + '</section></div>';
  // por trimestre e prioridade
  const tri = [0, 1, 2, 3].map(q => J.meses.slice(q * 3, q * 3 + 3).reduce((a, m) => { const z = J.M[m]; a.r += z.rot + z.obra; a.p += z.pObra + z.pOrc + z.pRot; return a; }, {r: 0, p: 0}));
  h += '<section class="painel ad-sec"><h3>Por trimestre</h3><div class="tblw"><table class="dt"><thead><tr><th></th>' + tri.map((_, q) => '<th class="n">' + (q + 1) + 'º tri</th>').join("") + '<th class="n">Ano</th></tr></thead><tbody>'
    + '<tr><td>Realizado</td>' + tri.map(t => '<td class="n">' + A.rs(t.r) + '</td>').join("") + '<td class="n"><b>' + A.rs(J.realizado) + '</b></td></tr>'
    + '<tr><td>Previsto</td>' + tri.map(t => '<td class="n">' + A.rs(t.p) + '</td>').join("") + '<td class="n"><b>' + A.rs(J.previsto) + '</b></td></tr>'
    + '<tr class="tot"><td>Total</td>' + tri.map(t => '<td class="n">' + A.rs(t.r + t.p) + '</td>').join("") + '<td class="n">' + A.rs(J.total) + '</td></tr></tbody></table></div></section>';
  // orçamentos sem mês: planejar direto daqui
  const sm = J.semMes.slice().sort((a, b) => ({alta: 0, media: 1, baixa: 2}[a.prioridade] - {alta: 0, media: 1, baixa: 2}[b.prioridade]) || A.orcValor(b) - A.orcValor(a));
  h += '<section class="painel ad-sec"><h3>Planejar: etapas sem mês de previsão <small>' + (editar ? 'escolha o mês e a etapa entra na projeção' : 'a equipe define o mês na página do projeto') + '</small>'
    + '<button type="button" class="btn small ghost" id="pj-sm">' + (S.semMes ? 'Mostrar só os com valor' : 'Mostrar todos (' + sm.length + ')') + '</button></h3>'
    + (sm.length ? '<div class="tblw"><table class="dt"><thead><tr><th>Prioridade</th><th>Projeto</th><th>Etapa</th><th>Status</th><th class="n">Valor</th><th>Previsão</th></tr></thead><tbody>'
      + sm.filter(p => S.semMes || A.orcValor(p)).map(p => '<tr><td>' + A.prio(p.prioridade) + (p.urgencia ? ' <small class="' + (p.urgencia === "Prioridade" ? "mau-t" : "") + '">' + esc(p.urgencia) + '</small>' : '') + '</td><td><a href="#projetos/' + esc(p.obra_id || '') + '">' + esc((A.obra(p.obra_id) || {nome: p.local}).nome) + '</a></td><td>' + esc(p.servico) + '</td><td>' + A.st(p.status) + '</td><td class="n">' + (A.orcValor(p) ? A.rs(A.orcValor(p)) : '<span class="nota">sem valor</span>') + '</td><td>'
        + (editar ? '<input type="month" class="sel mini" data-prev="' + esc(p.id) + '" min="' + atual + '" aria-label="Mês previsto">' : '—') + '</td></tr>').join("") + '</tbody></table></div>' : '<p class="vazio">Todos os orçamentos pendentes já têm mês de previsão.</p>') + '</section>';
  el.innerHTML = h;
  $("pj-ano").onchange = e => { S.ano = +e.target.value; pintar(); };
  $("pj-rot").onchange = e => { S.rotina = e.target.checked; pintar(); };
  $("pj-sm").onclick = () => { S.semMes = !S.semMes; pintar(); };
  if($("pj-teto")) $("pj-teto").onclick = dlgTeto;
  el.querySelectorAll("[data-mes]").forEach(b => b.onclick = () => detalheMes(J, b.dataset.mes));
  el.querySelectorAll("[data-prev]").forEach(i => i.onchange = async () => { const p = A.d.orcamentos.find(x => x.id === i.dataset.prev); if(!p || !i.value) return;
    try{ await A.atualizar("orcamentos", p.id, {previsao: i.value}); A.toast("Previsto para " + A.mesNome(i.value).toLowerCase()); pintar(); }catch(e){ A.toast("Não salvou: " + A.erro(e)); } });
}
function detalheMes(J, m){
  const x = J.M[m]; const linha = (n, v) => v ? '<div><span>' + n + '</span><b>' + A.rs(v) + '</b></div>' : '';
  const srv = A.C.filter(e => e.mes === m).sort((a, b) => A.valor(b) - A.valor(a));
  A.abrir('<h2>' + A.mesNome(m) + ' de ' + m.slice(0, 4) + '</h2><div class="ad-lista">' + linha("Realizado (rotina e projetos)", x.rot) + linha("Realizado fora da rotina", x.obra) + linha("Previsto: aprovado", x.pObra) + linha("Previsto: em planejamento", x.pOrc) + linha("Rotina estimada", x.pRot) + '</div>'
    + (x.itens.length ? '<h3 class="sec2">Previsto</h3><div class="ad-lista">' + x.itens.map(i => '<div><span>' + (i.k === "obra" ? '<a href="#projetos/' + esc(i.id) + '">' + esc(i.t) + '</a>' : esc(i.t)) + (i.st ? ' <small>· ' + esc(i.st) + '</small>' : '') + '</span><b>' + A.rs(i.v) + '</b></div>').join("") + '</div>' : '')
    + (srv.length ? '<h3 class="sec2">Realizado</h3><div class="ad-lista">' + srv.slice(0, 40).map(e => '<div><span>' + esc(A.curtoE(e)) + (e.obra ? ' <small>· ' + esc(e.projeto) + '</small>' : '') + '</span><b>' + A.rs(A.valor(e)) + '</b></div>').join("") + '</div>' : ''));
}
function dlgTeto(){
  const c = A.d.config.find(x => x.ano === S.ano) || {};
  A.abrir('<h2>Teto de gastos de ' + S.ano + '</h2><p class="nota">Quanto a Wainer pretende gastar com manutenção e obras no ano. A projeção compara o realizado + previsto com esse valor.</p><form class="form-g" id="f-teto">'
    + A.campo("Teto do ano (R$)", A.dinheiro("teto", c.teto)) + A.campo("Rotina mensal estimada (R$)", A.dinheiro("rotina_mensal", c.rotina_mensal), false, "Em branco = média dos últimos 12 meses (" + A.rs(A.rotinaMedia().v) + ")")
    + A.campo("Observação", '<input name="obs" value="' + esc(c.obs || "") + '">', true) + '<div class="acoes larga"><button class="btn primary">Salvar</button><button type="button" class="btn" data-fechar>Cancelar</button></div></form>');
  $("f-teto").onsubmit = async ev => { ev.preventDefault(); const f = ev.target; const v = n => f[n].value.trim() ? A.num(f[n].value) : null;
    const o = {ano: S.ano, teto: v("teto"), rotina_mensal: v("rotina_mensal"), obs: f.obs.value.trim() || null};
    const {error} = await A.sb.from("adm_config").upsert(o); if(error){ A.toast("Não salvou: " + A.erro(error)); return; }
    A.d.config = A.d.config.filter(x => x.ano !== S.ano).concat([o]); A.fechar(); pintar(); };
}
})();
