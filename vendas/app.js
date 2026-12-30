/* Vendas do mês (Comercial). Dados: Supabase (vendas_v, vendas_metas, vendas_sync). Fonte de cada mês (vendas_fonte_mes): Pipedrive desde dez/2026
   (vendas_pipedrive, lido pelo n8n a cada 2 min); meses anteriores, planilhas "Vendas <mês> <ano>". A planilha de dezembro fica como backup até 31/12. */
(function(){
"use strict";
const fontePd = mes => (DADOS && DADOS.vendas.length ? DADOS.vendas.some(v => v.fonte === "pipedrive") : String(mes || "") >= "2026-12");
const P = window.Portal, sb = P.sb, esc = P.esc, C = window.VendasCalc, PV = window.VendasPainel;
const $ = id => document.getElementById(id);
const DIR = new URLSearchParams(location.search).get("de") === "diretoria"; // aberto pela área Diretoria
const MENU = [["supervisor", "Painel do supervisor", "Gestão"], ["pipedrive", "Pipedrive × planilha", "Gestão"], ["minhas", "Painel das consultoras", "Acompanhar"], ["painel", "Painel de vendas", "Acompanhar"], ["resumo", "Resumo do mês", "Acompanhar"], ["semana", "Vendas da semana", "Acompanhar"], ["evolucao", "Evolução do mês", "Acompanhar"], ["origem", "Origem das vendas", "Acompanhar"], ["performance", "Desempenho das consultoras", "Gestão"], ["lista", "Todas as vendas", "Acompanhar"], ["conferir", "Conferência das vendas", "Gestão"], ["metas", "Metas", "Gestão"], ["comissao", "Plano de comissão e aceleradores", "Gestão"], ["automacoes", "De onde vêm os dados", "Configurar"]];
/* telas com dados por consultora: só para a gestão comercial (permissão comercial.leads) */
const GESTAO = ["performance", "metas", "comissao", "conferir", "supervisor", "pipedrive"];
let PODE_GESTAO = false, PLANOS = null;
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
let EU = null, PODE_CONF = false, PODE_METAS = false, CAD = {produtos: [], consultores: []}, SYNC = [], MES = null, DADOS = null, LEADS = null, shellFeito = false;
const st = {q: "", f: {}, so: ""};

const R$ = n => n === null || n === undefined ? "—" : Number(n).toLocaleString("pt-BR", {style: "currency", currency: "BRL", maximumFractionDigits: Math.abs(n) >= 1000 ? 0 : 2});
const R$2 = n => n === null || n === undefined ? "—" : Number(n).toLocaleString("pt-BR", {style: "currency", currency: "BRL"});
const num = n => Number(n || 0).toLocaleString("pt-BR");
const pct = (a, b) => b ? Math.round(a / b * 100) + "%" : "—";
const nomeMes = m => { const [a, mm] = m.split("-"); return MESES[+mm - 1] + " de " + a; };
const mesAtual = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); };
const fd = s => { if(!s) return "—"; const [a, m, d] = String(s).slice(0, 10).split("-"); return d + "/" + m; };
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
function barra(real, meta, ritmo){
  if(!meta) return "";
  const p = Math.min(100, real / meta * 100); const esperado = ritmo && ritmo.atual ? Math.min(100, ritmo.diasPassados / ritmo.diasMes * 100) : null;
  const cls = real >= meta ? "ok" : esperado !== null && p < esperado * 0.8 ? "baixo" : "";
  return '<div class="meta-bar ' + cls + '"><i style="width:' + p + '%"></i>' + (esperado !== null ? '<em style="left:' + esperado + '%" title="Onde deveria estar hoje no ritmo da meta"></em>' : '') + '</div>';
}
const kpis = l => '<div class="kpis">' + l.map(k => '<div class="kpi' + (k.tom ? " " + k.tom : "") + '"><b>' + k.v + '</b><span>' + esc(k.n) + '</span>' + (k.d ? '<small>' + k.d + '</small>' : '') + '</div>').join("") + '</div>';
const tabela = (cols, linhas, extra) => '<div class="tblw"><table class="dt"><thead><tr>' + cols.map(c => '<th' + (c[2] ? ' style="text-align:right"' : '') + '>' + esc(c[0]) + '</th>').join("") + '</tr></thead><tbody>'
  + (linhas.length ? linhas.map(r => '<tr' + (r._cls ? ' class="' + r._cls + '"' : '') + (r._attr || '') + '>' + cols.map(c => '<td' + (c[2] ? ' class="n"' : '') + '>' + c[1](r) + '</td>').join("") + '</tr>').join("") : '<tr><td colspan="' + cols.length + '" class="hint" style="padding:16px">Nada neste mês.</td></tr>') + (extra || '') + '</tbody></table></div>';

/* ---------- dados ---------- */
async function carregar(mes){
  const [v, m, l, d, pr, co] = await Promise.all([
    sb.from("vendas_v").select("*").eq("mes", mes).order("dia", {ascending: true}).limit(5000),
    sb.from("vendas_metas").select("*").eq("mes", mes),
    PODE_GESTAO ? sb.rpc("vendas_leads_mes", {p_mes: mes}) : Promise.resolve({data: []}),
    sb.from("vendas_metas_def").select("*").eq("mes", mes).order("ordem").order("id"),
    sb.from("vendas_produtos").select("*").order("ordem").order("nome"),
    sb.from("vendas_consultores").select("*").order("ordem").order("nome")]);
  if(v.error) throw v.error;
  CAD = {produtos: pr.data || [], consultores: co.data || []};
  DADOS = {vendas: v.data || [], metas: m.data || [], defs: d.data || []};
  // Diretoria: todas as vendas contam, sem esperar a conferência do supervisor comercial (o Comercial continua só com as conferidas)
  if(DIR) DADOS.vendas.forEach(v => { v.conferida_supervisor = v.conferida; v.conferida = true; });
  DADOS.R = C.calcular(DADOS.vendas, DADOS.metas, mes, {defs: DADOS.defs, produtos: CAD.produtos, consultores: CAD.consultores});
  LEADS = l.error ? null : (l.data || []);
  if(!PLANOS){ const {data: pl} = await sb.from("com_comissao_planos").select("*").order("vigente_desde"); PLANOS = pl || []; }
}

/* ---------- telas ---------- */
/* blocos visuais compartilhados pelas telas da equipe */
const CORES_V = ["var(--dado-1)", "var(--dado-2)", "var(--dado-4)", "var(--dado-5)", "var(--dado-3)", "#8f7fd6", "#5aa9d6", "var(--dado-outros)"];
function tilesV(l, opc){ // l: [{rot, val, sub, meta, cor}]
  opc = opc || {}; const tot = l.reduce((t, x) => t + (x.val || 0), 0) || 1;
  return (opc.stack === false ? '' : '<div class="mv-stack">' + l.filter(x => x.val > 0).map((x, i) => '<i style="width:' + (x.val / tot * 100) + '%;background:' + (x.cor || CORES_V[l.indexOf(x) % CORES_V.length]) + '" title="' + esc(x.rot + ": " + R$(x.val)) + '"></i>').join("") + '</div>')
    + '<div class="mv-prods">' + l.map((x, i) => '<div class="mv-prod' + (x.val ? '' : ' zero') + '" style="--p:' + (x.cor || CORES_V[i % CORES_V.length]) + '"><span class="mv-prod-n">' + esc(x.rot) + '</span><b>' + (x.fmt || R$)(x.val || 0) + '</b>'
      + (x.meta ? '<div class="mv-barra fina"><i style="width:' + Math.min(100, (x.val || 0) / x.meta * 100) + '%;background:var(--p)"></i></div><small>' + Math.round((x.val || 0) / x.meta * 100) + '% de ' + R$(x.meta) + (x.val < x.meta ? ' · faltam ' + R$(x.meta - x.val) : ' ✓') + '</small>' : '')
      + (x.sub ? '<small>' + x.sub + '</small>' : '') + '</div>').join("") + '</div>';
}
function heat(linhas, cols, val, fmt){ // mapa de calor: linhas [rótulo], cols [rótulo], val(i,j)
  const vals = linhas.map((_, i) => cols.map((_, j) => val(i, j) || 0)), max = Math.max(1, ...vals.flat());
  return '<div class="heat" style="--n:' + cols.length + '"><span></span>' + cols.map(c => '<span class="heat-c">' + esc(c) + '</span>').join("") + '<span class="heat-c">Total</span>'
    + linhas.map((l, i) => '<span class="heat-l">' + esc(l) + '</span>' + vals[i].map(v => '<span class="heat-v" style="--a:' + (v ? 0.12 + 0.88 * v / max : 0) + '">' + (v ? (fmt || R$)(v) : '·') + '</span>').join("") + '<span class="heat-t">' + (fmt || R$)(vals[i].reduce((a, b) => a + b, 0)) + '</span>').join("") + '</div>';
}
function telaResumo(){
  const R = DADOS.R, T = R.total;
  const proj = R.ritmo.atual ? T.consultoras * R.ritmo.fator : null, esperado = R.ritmo.atual ? R.ritmo.diasPassados / R.ritmo.diasMes : null;
  const pctEq = T.metaConsultoras ? T.consultoras / T.metaConsultoras : null;
  let h = '<div class="mv">';
  h += '<section class="mv-hero"><div class="mv-hero-tx"><span class="mv-ola">Faturamento de ' + esc(nomeMes(MES)) + '</span><h2><b>' + R$(T.geral) + '</b> vendidos no mês</h2>'
    + '<p>' + num(T.vendas) + ' vendas · ticket médio ' + R$(T.ticket) + (proj !== null && T.metaConsultoras ? ' · no ritmo atual, a equipe fecha em <b>' + R$(proj) + '</b> (' + Math.round(proj / T.metaConsultoras * 100) + '% da meta)' : '') + '</p>'
    + '<div class="split"><i style="width:' + (T.geral ? T.consultoras / T.geral * 100 : 0) + '%;background:var(--dado-1)"></i><i style="width:' + (T.geral ? T.site / T.geral * 100 : 0) + '%;background:var(--dado-2)"></i></div>'
    + '<div class="mv-barra-leg"><span><i class="pt" style="background:var(--dado-1)"></i>Consultoras <b>' + R$(T.consultoras) + '</b></span><span><i class="pt" style="background:var(--dado-2)"></i>Site / marketing <b>' + R$(T.site) + '</b></span></div></div>'
    + (pctEq !== null ? '<div class="mv-anel-w">' + anel(pctEq) + '<div class="mv-anel-n"><b>' + Math.round(pctEq * 100) + '%</b><span>da meta</span></div></div>' : '') + '</section>';
  h += '<div class="mv-quick">' + [
    ["Equipe de consultoras", R$(T.consultoras), T.metaConsultoras ? pct(T.consultoras, T.metaConsultoras) + " da meta de " + R$(T.metaConsultoras) : "vendas conferidas", "var(--dado-1)"],
    ["Site / marketing", R$(T.site), R.marketingTotal.meta ? pct(R.marketingTotal.realizado, R.marketingTotal.meta) + " da meta de " + R$(R.marketingTotal.meta) : "todas as vendas do site", "var(--dado-2)"],
    ["Inscrições na Pós", num(R.pos.inscricoes) + (R.pos.metaInscricoes ? '<small> / ' + R.pos.metaInscricoes + '</small>' : ''), R$(R.pos.valor), "var(--dado-3)"],
    ["A conferir", num(T.aConferir), R$(T.valorAConferir), "var(--dado-4)"]].map(([n, v, sub, cor]) => '<div class="mv-q" style="--q:' + cor + '"><span>' + esc(n) + '</span><b>' + v + '</b><small>' + esc(sub) + '</small></div>').join("") + '</div>';
  if(T.metaConsultoras) h += '<section class="mv-card"><header><h3>Meta da equipe de consultoras</h3><span class="hint">' + (T.metaConsultoras > T.consultoras ? 'faltam ' + R$(T.metaConsultoras - T.consultoras) : 'meta batida 🎉') + '</span></header><div class="mv-barra"><i style="width:' + Math.min(100, pctEq * 100) + '%"></i>' + (esperado !== null ? '<em style="left:' + Math.min(100, esperado * 100) + '%" title="Onde deveria estar hoje"></em>' : '') + '</div><div class="mv-barra-leg"><span><b>' + R$(T.consultoras) + '</b> conferido</span><span>meta <b>' + R$(T.metaConsultoras) + '</b></span></div></section>';
  h += '<h2 class="sec">🎓 Cursos longos · Instituto de Pós-Graduação</h2>' + tilesV(R.pos.cursos.map(c => ({rot: c.curso, val: c.valor, sub: c.inscricoes + (c.inscricoes === 1 ? ' inscrição' : ' inscrições') + (c.inscricoes ? ' · ticket ' + R$(c.valor / c.inscricoes) : '')})));
  h += '<h2 class="sec">📚 Cursos breves · vendas das consultoras</h2>' + tilesV(R.breves.map(b => ({rot: b.grupo, val: b.valor, sub: b.vendas + (b.vendas === 1 ? ' venda' : ' vendas')})));
  h += '<h2 class="sec">🌐 Marketing · vendas do site</h2>' + tilesV(R.marketing.map(m => ({rot: m.rot, val: m.realizado, meta: m.meta, sub: m.vendas + (m.vendas === 1 ? ' venda' : ' vendas') + (m.aConferir ? ' · ' + m.aConferir + ' a conferir' : '')})), {stack: false})
    + '<p class="nota">O site soma todas as vendas do site, conferidas ou não. Nas consultoras só entram as vendas conferidas pelo supervisor. Transferências de turma não entram.</p>';
  const metasEq = R.metasDef.filter(d => !d.consultor);
  if(metasEq.length) h += '<h2 class="sec">🎯 Metas da equipe</h2>' + tilesV(metasEq.map(d => ({rot: d.nome + ' · ' + (d.produto ? d.produto.nome : 'todos os produtos'), val: Number(d.realizado) || 0, meta: Number(d.meta), fmt: x => valorMeta(d, x)})), {stack: false});
  if(R.eventos.length) h += '<h2 class="sec">🎟️ Eventos e outras vendas do site</h2>' + tilesV(R.eventos.map(e => ({rot: e.grupo, val: e.valor, sub: e.inscricoes + (e.meta ? ' de ' + e.meta : '') + ' inscrições'})));
  return h + '</div>';
}

function telaPerformance(){
  const R = DADOS.R, T = R.total;
  const leads = {}; (LEADS || []).forEach(l => { const k = l.consultora; leads[k] = leads[k] || {total: 0, pos: 0}; leads[k].total += Number(l.leads); if(l.grupo === "pos") leads[k].pos += Number(l.leads); });
  const lista = R.consultoras.filter(c => c.realizado || c.meta);
  const h0 = '<div class="cards">' + lista.map((c, i) => {
    const ld = leads[c.nome];
    const conv = ld && ld.pos ? c.pos.inscricoes / ld.pos : null;
    const proj = R.ritmo.atual ? c.realizado * R.ritmo.fator : null;
    return '<div class="cons"><div class="cab"><span class="pos">' + (i + 1) + 'º</span><h3>' + esc(c.nome) + '</h3></div>'
      + '<div class="big">' + R$(c.realizado) + '</div><div class="sub2">' + (c.meta ? Math.round(c.pct * 100) + '% da meta de ' + R$(c.meta) + (c.falta ? ' · faltam ' + R$(c.falta) : ' · meta batida') : 'sem meta definida') + '</div>'
      + barra(c.realizado, c.meta, R.ritmo)
      + (proj !== null && c.meta ? '<div class="sub2">No ritmo atual fecha o mês em <b>' + R$(proj) + '</b> (' + Math.round(proj / c.meta * 100) + '%)</div>' : '')
      + '<div class="mini-k"><div><b>' + c.vendas + '</b><span>vendas</span></div><div><b>' + R$(c.ticket) + '</b><span>ticket médio</span></div><div><b>' + c.pos.inscricoes + (c.pos.meta ? '<small class="hint">/' + c.pos.meta + '</small>' : '') + '</b><span>inscrições Pós</span></div>'
      + '<div><b>' + (ld ? num(ld.total) : "—") + '</b><span>leads no mês</span></div><div><b>' + (conv === null ? "—" : (conv * 100).toFixed(1).replace(".", ",") + "%") + '</b><span>conversão Pós</span></div><div><b>' + (c.tempoMedio === null ? "—" : c.tempoMedio.toFixed(1).replace(".", ",") + " d") + '</b><span>tempo médio de venda</span></div></div>'
      + '<div class="sub2" style="margin-top:6px">' + (c.compras || c.recompras ? c.compras + ' compras · ' + c.recompras + ' recompras · ' : '') + (c.aConferir ? '<span class="at-t">' + c.aConferir + ' a conferir</span>' : 'tudo conferido') + '</div>'
      + (c.origens.length ? '<div class="sub2">Origens: ' + c.origens.slice(0, 4).map(([o, n]) => esc(o) + ' (' + n + ')').join(", ") + '</div>' : '') + '</div>';
  }).join("") + '</div>';
  let h = '<div class="aviso-g">Tela restrita à gestão comercial: não compartilhe prints com a equipe.</div>' + h0;
  h += graficoAcumulado();
  // metas individuais (vieram do Resumo do mês)
  h += '<h2 class="sec">Metas individuais</h2>' + tabela([
    ["Consultora", c => '<b>' + esc(c.nome) + '</b>'], ["Meta", c => R$(c.meta), 1], ["Realizado", c => '<b>' + R$(c.realizado) + '</b>', 1],
    ["Atingido", c => '<span class="' + (c.pct >= 1 ? "ok-t" : "") + '">' + (c.pct === null ? "—" : Math.round(c.pct * 100) + "%") + '</span>' + barra(c.realizado, c.meta, R.ritmo), 1],
    ["Falta", c => R$(c.falta), 1]],
    R.consultoras, '<tr class="tot"><td>Total</td><td class="n">' + R$(T.metaConsultoras) + '</td><td class="n">' + R$(T.consultoras) + '</td><td class="n">' + pct(T.consultoras, T.metaConsultoras) + '</td><td class="n">' + R$(Math.max(0, T.metaConsultoras - T.consultoras)) + '</td></tr>');

  // cursos longos
  h += '<h2 class="sec">Cursos longos · Instituto de Pós-Graduação</h2><div class="dois">'
    + tabela([["Consultora", c => '<b>' + esc(c.nome) + '</b>'], ["Valor", c => R$(c.pos.valor), 1], ["Inscrições", c => c.pos.inscricoes + (c.pos.meta ? ' <span class="hint">/ ' + c.pos.meta + '</span>' : ''), 1], ["Ticket", c => c.pos.inscricoes ? R$(c.pos.valor / c.pos.inscricoes) : "—", 1]],
      R.consultoras, '<tr class="tot"><td>Total</td><td class="n">' + R$(R.pos.valor) + '</td><td class="n">' + R.pos.inscricoes + (R.pos.metaInscricoes ? ' / ' + R.pos.metaInscricoes : '') + '</td><td class="n">' + (R.pos.inscricoes ? R$(R.pos.valor / R.pos.inscricoes) : "—") + '</td></tr>')
    + tabela([["Curso", c => '<b>' + esc(c.curso) + '</b>'], ["Valor", c => R$(c.valor), 1], ["Inscrições", c => c.inscricoes, 1]], R.pos.cursos) + '</div>';

  // cursos breves
  const gs = R.breves.map(b => b.grupo);
  h += '<h2 class="sec">Cursos breves · vendas das consultoras</h2>' + tabela([["Consultora", c => '<b>' + esc(c.nome) + '</b>']].concat(gs.map(g => [g, c => R$(c.breves[g] || 0), 1])),
    R.consultoras, '<tr class="tot"><td>Total</td>' + R.breves.map(b => '<td class="n">' + R$(b.valor) + '</td>').join("") + '</tr>');

  const metasInd = R.metasDef.filter(d => d.consultor);
  if(metasInd.length) h += '<h2 class="sec">Metas cadastradas por consultora</h2>' + tabela([["Meta", d => '<b>' + esc(d.nome) + '</b><div class="hint">' + esc(d.consultor + " · " + (d.produto ? d.produto.nome : "Todos os produtos")) + '</div>'],
    ["Meta", d => valorMeta(d, d.meta), 1], ["Realizado", d => '<b>' + valorMeta(d, d.realizado) + '</b>', 1], ["Atingido", d => (d.pct === null ? "—" : Math.round(d.pct * 100) + "%") + barra(d.realizado, Number(d.meta), R.ritmo), 1], ["Falta", d => valorMeta(d, d.falta), 1]], metasInd);
  h += '<p class="nota">Leads no mês: negócios criados no Pipedrive para a consultora no mês (dados da distribuição). Conversão Pós: inscrições na Pós ÷ leads de Pós recebidos. Tempo médio de venda: da criação do negócio ao ganho, nas vendas da Pós. A linha fina na barra mostra onde a consultora deveria estar hoje no ritmo da meta.</p>';
  return h;
}

function graficoAcumulado(){
  const R = DADOS.R, vs = DADOS.vendas.filter(v => v.canal === "Consultora" && v.conferida);
  const nomes = R.consultoras.filter(c => c.realizado).map(c => c.nome);
  const cores = ["var(--dado-1)", "var(--dado-2)", "var(--dado-3)", "var(--dado-4)", "var(--dado-5)", "var(--dado-outros)"];
  const dias = R.diario.map(d => d.dia); const lim = R.ritmo.atual ? R.ritmo.diasPassados : dias.length;
  const series = nomes.map(n => { let s = 0; return dias.slice(0, lim).map(d => (s += C.soma(vs.filter(v => v.consultora === n && v.dia === d)))); });
  const max = Math.max(1, ...series.map(s => s[s.length - 1] || 0), ...R.consultoras.map(c => c.meta || 0).filter(Boolean).slice(0, 1));
  const W = 900, H = 260, pl = 70, pb = 26, x = i => pl + i * (W - pl - 10) / Math.max(1, dias.length - 1), y = v => H - pb - v / max * (H - pb - 10);
  let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Faturamento acumulado por consultora">';
  for(let k = 0; k <= 4; k++){ const v = max * k / 4; svg += '<line x1="' + pl + '" x2="' + (W - 10) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="currentColor" opacity=".08"/><text x="' + (pl - 6) + '" y="' + (y(v) + 4) + '" font-size="11" text-anchor="end" fill="currentColor" opacity=".6">' + Math.round(v / 1000) + ' mil</text>'; }
  dias.forEach((d, i) => { if(i % 5 === 0 || i === dias.length - 1) svg += '<text x="' + x(i) + '" y="' + (H - 6) + '" font-size="11" text-anchor="middle" fill="currentColor" opacity=".6">' + (i + 1) + '</text>'; });
  series.forEach((s, k) => { svg += '<polyline fill="none" style="stroke:' + cores[k % cores.length] + '" stroke-width="2.5" points="' + s.map((v, i) => x(i) + "," + y(v)).join(" ") + '"/>'; });
  svg += '</svg>';
  return '<div class="grafico"><h3>Faturamento acumulado no mês (consultoras, vendas conferidas)</h3>' + svg + '<div class="leg">' + nomes.map((n, k) => '<span><i style="background:' + cores[k % cores.length] + '"></i>' + esc(n) + '</span>').join("") + '</div></div>';
}

function graficoLinhas(){
  const R = DADOS.R, lim = R.ritmo.atual ? R.ritmo.diasPassados : R.diario.length;
  let a = 0, b = 0;
  const pts = R.diario.slice(0, lim).map(d => { a += d.consultoras; b += d.site; return {c: a, s: b, t: a + b}; });
  const series = [["Geral (consultoras + site)", "t", "var(--dado-3)", 3.5], ["Consultoras", "c", "var(--dado-1)", 2.5], ["Site", "s", "var(--dado-2)", 2.5]];
  const max = Math.max(1, ...pts.map(p => p.t));
  const n = R.diario.length, W = 900, H = 280, pl = 74, pr = 16, pb = 26, pt = 14;
  const x = i => pl + i * (W - pl - pr) / Math.max(1, n - 1), y = v => H - pb - v / max * (H - pb - pt);
  let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Faturamento acumulado no mês: geral, consultoras e site">';
  for(let k = 0; k <= 4; k++){ const v = max * k / 4; svg += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="currentColor" opacity=".08"/><text x="' + (pl - 8) + '" y="' + (y(v) + 4) + '" font-size="11" text-anchor="end" fill="currentColor" opacity=".6">' + (v >= 1000 ? Math.round(v / 1000) + ' mil' : Math.round(v)) + '</text>'; }
  R.diario.forEach((d, i) => { if(i % 5 === 0 || i === n - 1) svg += '<text x="' + x(i) + '" y="' + (H - 6) + '" font-size="11" text-anchor="middle" fill="currentColor" opacity=".6">' + (i + 1) + '</text>'; });
  series.forEach(([rot, k, cor, w]) => {
    svg += '<polyline fill="none" style="stroke:' + cor + '" stroke-width="' + w + '" stroke-linejoin="round" points="' + pts.map((p, i) => x(i) + "," + y(p[k])).join(" ") + '"/>';
    if(pts.length){ const i = pts.length - 1; svg += '<circle cx="' + x(i) + '" cy="' + y(pts[i][k]) + '" r="4" style="fill:' + cor + '"><title>' + rot + ': ' + R$2(pts[i][k]) + '</title></circle>'; }
  });
  pts.forEach((p, i) => { svg += '<rect x="' + (x(i) - (W - pl - pr) / n / 2) + '" y="' + pt + '" width="' + ((W - pl - pr) / n) + '" height="' + (H - pb - pt) + '" fill="transparent"><title>Dia ' + (i + 1) + '\nGeral: ' + R$2(p.t) + '\nConsultoras: ' + R$2(p.c) + '\nSite: ' + R$2(p.s) + '</title></rect>'; });
  svg += '</svg>';
  const fim = pts[pts.length - 1] || {t: 0, c: 0, s: 0};
  return '<div class="grafico"><h3>Evolução do faturamento no mês (acumulado por dia)</h3>' + svg + '<div class="leg">' + series.map(([rot, k, cor]) => '<span><i style="background:' + cor + '"></i>' + esc(rot) + ': <b>' + R$(fim[k]) + '</b></span>').join("") + '</div><p class="nota">Consultoras: vendas conferidas. Site: todas as vendas das abas “- SITE”, como na planilha. Passe o mouse sobre o gráfico para ver o valor de cada dia.</p></div>';
}
function telaEvolucao(){
  const R = DADOS.R, sem = R.semanas, cols = sem.map(s => s.rot.replace("Semana ", "Sem. ") + " · " + s.ini + "–" + s.fim);
  const linhas = l => l.filter(r => r.semanas.some(Boolean) || ["Pós-Graduação", "Formação em TCC", "EAD", "Wainer Play"].includes(r.grupo));
  const lc = linhas(R.evolucao.consultoras), ls = linhas(R.evolucao.site);
  const totSem = l => sem.map((_, i) => l.reduce((t, r) => t + r.semanas[i], 0));
  const tc = totSem(R.evolucao.consultoras), ts = totSem(R.evolucao.site);
  let h = '<div class="mv">' + graficoLinhas();
  h += '<h2 class="sec">Semana a semana</h2><div class="mv-sem sem-' + sem.length + '">' + sem.map((w, i) => { const v = tc[i] + ts[i], ant = i ? tc[i - 1] + ts[i - 1] : null, d = ant ? (v - ant) / ant : null;
      return '<span class="' + (v ? "" : "fut") + '"><b>' + esc(w.rot) + '</b><small>' + w.ini + '–' + w.fim + '</small><em>' + R$(v) + '</em>' + (d !== null && v ? '<small class="' + (d >= 0 ? "ok-t" : "mau-t") + '">' + (d >= 0 ? "▲ " : "▼ ") + Math.abs(Math.round(d * 100)) + '%</small>' : '') + '</span>'; }).join("") + '</div>';
  h += '<h2 class="sec">Consultoras por produto (conferidas)</h2><section class="mv-card">' + heat(lc.map(r => r.grupo), cols, (i, j) => lc[i].semanas[j]) + '</section>';
  h += '<h2 class="sec">Site por produto</h2><section class="mv-card">' + heat(ls.map(r => r.grupo), cols, (i, j) => ls[i].semanas[j]) + '</section>';
  const max = Math.max(1, ...R.diario.map(d => d.consultoras + d.site));
  const W = 900, H = 200, pl = 10, bw = (W - pl * 2) / R.diario.length;
  let svg = '<svg viewBox="0 0 ' + W + ' ' + (H + 20) + '" role="img" aria-label="Vendas por dia">';
  R.diario.forEach((d, i) => { const hc = d.consultoras / max * H, hs = d.site / max * H, xx = pl + i * bw + 2;
    svg += '<rect x="' + xx + '" y="' + (H - hc) + '" width="' + (bw - 4) + '" height="' + hc + '" style="fill:var(--dado-1)" rx="3"><title>' + fd(d.dia) + ': consultoras ' + R$2(d.consultoras) + '</title></rect>'
      + '<rect x="' + xx + '" y="' + (H - hc - hs) + '" width="' + (bw - 4) + '" height="' + hs + '" style="fill:var(--dado-2)" rx="3"><title>' + fd(d.dia) + ': site ' + R$2(d.site) + '</title></rect>'
      + ((i % 5 === 0 || i === R.diario.length - 1) ? '<text x="' + (xx + bw / 2 - 2) + '" y="' + (H + 15) + '" font-size="11" text-anchor="middle" fill="currentColor" opacity=".6">' + (i + 1) + '</text>' : ''); });
  svg += '</svg>';
  h += '<div class="grafico" style="margin-top:18px"><h3>Vendas por dia</h3>' + svg + '<div class="leg"><span><i style="background:var(--dado-1)"></i>Consultoras</span><span><i style="background:var(--dado-2)"></i>Site</span></div></div>';
  return h + '</div>';
}

/* vendas que entram nas somas: consultoras só conferidas; site e outros canais, todas (como na planilha) */
const contam = l => l.filter(v => v.canal === "Consultora" ? v.conferida : true);
const barrasH = (l, tot, fmt) => '<div class="hbars">' + l.map(([rot, val, extra]) => '<div class="hb"><span class="hb-r">' + esc(rot) + '</span><span class="hb-b"><i style="width:' + (tot ? Math.max(1, val / tot * 100) : 0) + '%"></i></span><span class="hb-v"><b>' + (fmt ? fmt(val) : R$(val)) + '</b>' + (extra ? ' <small class="hint">' + extra + '</small>' : '') + '</span></div>').join("") + '</div>';

function telaSemana(){ return '<div class="mv">' + telaSemana_() + '</div>'; }
function telaSemana_(){
  const R = DADOS.R, sem = R.semanas, hojeD = new Date().getDate();
  const atual = MES === mesAtual() ? (sem.find(x => hojeD >= x.ini && hojeD <= x.fim) || sem[sem.length - 1]) : sem[sem.length - 1];
  const n = Number(st.f.sem) || atual.n, S = sem.find(x => x.n === n) || atual, A = sem.find(x => x.n === n - 1);
  const dentro = (v, s) => { const d = +String(v.dia || "").slice(8, 10); return s && d >= s.ini && d <= s.fim; };
  const vs = contam(DADOS.vendas), l = vs.filter(v => dentro(v, S)), la = A ? vs.filter(v => dentro(v, A)) : [];
  const tot = C.soma(l), totA = C.soma(la), var_ = totA ? (tot - totA) / totA : null;
  const cons = l.filter(v => v.canal === "Consultora"), site = l.filter(v => v.canal !== "Consultora");
  let h = '<div class="bar">' + sem.map(x => '<button class="chip" type="button" data-sem="' + x.n + '" aria-pressed="' + (x.n === S.n) + '">' + esc(x.rot) + ' · ' + x.ini + '–' + x.fim + (x === atual && MES === mesAtual() ? ' (esta)' : '') + '</button>').join("") + '</div>';
  h += kpis([
    {n: "Faturamento da semana", v: R$(tot), d: var_ === null ? "" : (var_ >= 0 ? "▲ " : "▼ ") + Math.abs(Math.round(var_ * 100)) + "% em relação à " + A.rot.toLowerCase(), tom: var_ === null ? "" : var_ >= 0 ? "ok" : "atencao"},
    {n: "Consultoras (conferidas)", v: R$(C.soma(cons)), d: cons.length + " vendas"},
    {n: "Site / marketing", v: R$(C.soma(site)), d: site.length + " vendas"},
    {n: "Vendas", v: num(l.length), d: l.length ? "ticket médio " + R$(tot / l.length) : ""}]);
  const grupos = C.contar(l, v => v.grupo || "Sem produto").map(([g]) => { const x = l.filter(v => (v.grupo || "Sem produto") === g); return [g, C.soma(x), x.length + (x.length === 1 ? " venda" : " vendas")]; }).sort((a, b) => b[1] - a[1]);
  h += '<div class="dois"><div class="grafico"><h3>Por produto</h3>' + (grupos.length ? barrasH(grupos, Math.max(...grupos.map(g => g[1]))) : '<p class="hint">Nenhuma venda nesta semana.</p>') + '</div>';
  const dias = []; for(let d = S.ini; d <= S.fim; d++){ const iso = MES + "-" + String(d).padStart(2, "0"), x = l.filter(v => String(v.dia).slice(0, 10) === iso); dias.push([new Date(iso + "T12:00").toLocaleDateString("pt-BR", {weekday: "short", day: "2-digit"}), C.soma(x), x.length ? x.length + (x.length === 1 ? " venda" : " vendas") : ""]); }
  h += '<div class="grafico"><h3>Por dia</h3>' + barrasH(dias, Math.max(1, ...dias.map(d => d[1]))) + '</div></div>';
  h += '<h2 class="sec">Vendas da semana</h2>' + (l.length ? '<div class="mv-vendas">' + l.slice().sort((a, b) => String(b.dia).localeCompare(String(a.dia))).map(v => { const dt = new Date(String(v.dia).slice(0, 10) + "T12:00");
      return '<div class="mv-venda lin" data-venda="' + esc(v.id) + '"><div class="mv-data' + (v.canal === "Consultora" ? '' : ' site') + '"><b>' + dt.getDate() + '</b><span>' + dt.toLocaleDateString("pt-BR", {month: "short"}).replace(".", "") + '</span></div><div class="mv-v-tx"><b>' + esc(v.aluno || "") + '</b><small>' + esc(v.grupo || "") + (v.curso && v.curso !== v.grupo ? ' · ' + esc(v.curso) : '') + '</small></div><div class="mv-v-val">' + R$2(v.valor) + '</div>'
        + '<div class="mv-selos"><span class="mv-tag">' + esc(v.canal || "") + '</span>' + (v.origem ? '<span class="mv-tag">' + esc(v.origem) + '</span>' : '') + '</div></div>'; }).join("") + '</div>' : '<div class="mv-vazio">Nenhuma venda nesta semana.</div>');
  h += '<p class="nota">Semanas do mês contadas a partir do dia 1, como na Evolução. Consultoras: só vendas conferidas; site: todas.</p>';
  return h;
}

function telaOrigem(){ return '<div class="mv">' + telaOrigem_() + '</div>'; }
function telaOrigem_(){
  const vs = contam(DADOS.vendas), tot = C.soma(vs);
  const agrupa = f => { const m = {}; vs.forEach(v => { const k = f(v) || "Sem origem"; (m[k] = m[k] || []).push(v); }); return Object.entries(m).map(([k, x]) => [k, C.soma(x), x.length]).sort((a, b) => b[1] - a[1]); };
  const porOrigem = agrupa(v => v.origem), porCanal = agrupa(v => v.canal), porForma = agrupa(v => v.forma || v.canal_venda || "Não informado");
  const lin = l => l.map(([k, val, n]) => [k, val, n + (n === 1 ? " venda" : " vendas") + " · " + pct(val, tot)]);
  let h = kpis([{n: "Faturamento do mês", v: R$(tot), d: vs.length + " vendas"}, {n: "Origens diferentes", v: num(porOrigem.length)}, {n: porOrigem[0] ? "Maior origem: " + porOrigem[0][0] : "Maior origem", v: porOrigem[0] ? pct(porOrigem[0][1], tot) : "—", d: porOrigem[0] ? R$(porOrigem[0][1]) + " do faturamento" : ""}]);
  h += '<div class="dois"><div class="grafico"><h3>Por canal</h3>' + barrasH(lin(porCanal), Math.max(1, ...porCanal.map(x => x[1]))) + '</div><div class="grafico"><h3>Por forma de pagamento</h3>' + barrasH(lin(porForma.slice(0, 8)), Math.max(1, ...porForma.map(x => x[1]))) + '</div></div>';
  h += '<div class="grafico" style="margin-top:14px"><h3>Por origem da venda</h3>' + barrasH(lin(porOrigem.slice(0, 15)), Math.max(1, ...porOrigem.map(x => x[1]))) + (porOrigem.length > 15 ? '<p class="hint">Mais ' + (porOrigem.length - 15) + ' origens na tabela abaixo.</p>' : '') + '</div>';
  const grupos = [...new Set(vs.map(v => v.grupo || "Sem produto"))].sort((a, b) => C.soma(vs.filter(v => (v.grupo || "Sem produto") === b)) - C.soma(vs.filter(v => (v.grupo || "Sem produto") === a))).slice(0, 6);
  h += '<h2 class="sec">Origem × produto</h2><section class="mv-card">' + heat(porOrigem.map(r => r[0]), grupos, (i, j) => C.soma(vs.filter(v => (v.origem || "Sem origem") === porOrigem[i][0] && (v.grupo || "Sem produto") === grupos[j]))) + '</section>';
  h += '<p class="nota">Origem do lead no Pipedrive (nos meses antigos, a coluna de origem da planilha). Consultoras: só vendas conferidas; site: todas.</p>';
  return h;
}

/* ---------- Painel das consultoras: cada uma vê só o dela; a gestão (comercial.leads) escolhe a consultora ---------- */
let MINHA = null, MINHA_CHAVE = "", CONS_SEL = "", MV_ABA = "vendas", SIM = {};
const PIPE = id => "https://wainerpsicologiacognitiva.pipedrive.com/deal/" + id;
async function carregarMinhas(recarregar){
  const k = MES + "|" + CONS_SEL;
  if(!recarregar && MINHA && MINHA_CHAVE === k) return;
  const dias = Math.min(120, Math.ceil((Date.now() - new Date(MES + "-01T12:00")) / 864e5) + 6);
  const [{data, error}, A] = await Promise.all([sb.rpc("com_painel_consultora", {p_mes: MES, p_email: CONS_SEL || null}),
    dias > 0 ? sb.rpc("cora_andamento", {p_dias: dias}).then(x => x.data, () => null) : null]);
  if(error) throw error;
  // etapas de cada matrícula: a mesma fonte do Acompanhamento das solicitações (cora_andamento). Sem ela, o painel segue com o que tem
  const and = {}; ((A || {}).itens || []).forEach(i => { if(i.tipo === "matricula") and[i.ref] = i; });
  ((data || {}).vendas || []).forEach(v => { v.trilhas = (v.matriculas || []).map(m => and[m.id]).filter(Boolean); });
  MINHA = data || {}; MINHA_CHAVE = k;
}
const quando = s => { if(!s) return "—"; const d = new Date(s), min = Math.round((Date.now() - d) / 60000); if(min < 60) return "há " + Math.max(1, min) + " min"; if(min < 1440) return "há " + Math.round(min / 60) + " h"; return d.toLocaleDateString("pt-BR", {day: "2-digit", month: "2-digit"}) + " " + d.toLocaleTimeString("pt-BR", {hour: "2-digit", minute: "2-digit"}); };
const falta = s => { const min = Math.round((new Date(s) - Date.now()) / 60000); if(min <= 0) return "venceu"; if(min < 60) return min + " min"; if(min < 1440) return Math.floor(min / 60) + " h " + (min % 60) + " min"; return Math.floor(min / 1440) + " d " + Math.floor((min % 1440) / 60) + " h"; };
const pillM = (t, tom) => '<span class="pl ' + (tom || "") + '">' + esc(t) + '</span>';
/* matrícula da venda (pelo número do negócio; nas da Hotmart, pelo aluno e data) */
function matriculaSit(v){
  const ms = v.matriculas || [], dias = (Date.now() - new Date(v.dia + "T12:00")) / 864e5;
  if(!ms.length) return dias > 2 ? ["mau", "Sem matrícula"] : ["at", "Aguardando"];
  const at = ms.some(m => m.status === "Ativa"), st = at ? "Ativa" : ms[0].status || "Criada";
  return [at || st === "Concluída" ? "ok" : "at", ms.length > 1 ? ms.length + " cursos · " + st : st];
}
/* acesso no Moodle pela etapa do Acompanhamento das solicitações; em combo, vale o curso mais atrasado */
function acessoSit(v){
  const es = (v.trilhas || []).map(t => (t.etapas || []).find(e => e.k === "moodle")).filter(Boolean), tem = k => es.some(e => e.st === k), a = v.acesso;
  if(es.length){
    if(tem("er")) return ["mau", "Precisa de atenção"];
    if(tem("at")) return ["mau", "Atrasado"];
    if(tem("pe")) return ["at", "Aguardando liberação"];
    if(tem("sr")) return ["at", "Sem confirmação"];
    const em = es.map(e => e.em).filter(Boolean).sort().pop(); return ["ok", "Liberado" + (em ? " em " + fd(em) : "")];
  }
  if((v.trilhas || []).length) return ["nada", "Sem Moodle nesta etapa"];
  if(a && a.status === "Falhou") return ["mau", "Liberação falhou"];
  if(a) return ["ok", "Liberado" + (a.em ? " em " + fd(a.em) : "")];
  return ["at", (v.matriculas || []).length ? "Sem confirmação" : "Aguardando matrícula"];
}
const acessoPend = v => ["mau", "at"].includes(acessoSit(v)[0]);
/* o que ainda falta na matrícula, com a situação de cada etapa */
function faltaVenda(v){
  const st = {er: "erro", at: "atrasado", pe: "pendente", sr: "sem confirmação"}, m = new Map(), ord = ["er", "at", "pe", "sr"];
  (v.trilhas || []).forEach(t => (t.etapas || []).forEach(e => { if(st[e.st] && e.k !== "omie" && e.k !== "sophia" && (!m.has(e.n) || ord.indexOf(e.st) < ord.indexOf(m.get(e.n)))) m.set(e.n, e.st); }));
  return [...m].map(([n, s]) => n + " (" + st[s] + ")").join(", ");
}
const IC_MV = {ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', at: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4.5l3 2"/>', mau: '<path d="M12 7v6"/><path d="M12 16.5v.5"/><circle cx="12" cy="12" r="9"/>', nada: '<path d="M7 12h10"/>'};
const icMv = k => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">' + (IC_MV[k] || IC_MV.nada) + '</svg>';
const selo = (tom, rot, txt) => '<span class="mv-selo ' + tom + '" title="' + esc(rot + ": " + txt) + '">' + icMv(tom) + '<span><small>' + esc(rot) + '</small>' + esc(txt) + '</span></span>';
function anel(pct){
  const r = 52, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct || 0));
  return '<svg class="mv-anel" viewBox="0 0 128 128" aria-hidden="true"><circle cx="64" cy="64" r="' + r + '" fill="none" stroke="currentColor" stroke-opacity=".12" stroke-width="12"/>'
    + '<circle cx="64" cy="64" r="' + r + '" fill="none" stroke="var(--mv-cor)" stroke-width="12" stroke-linecap="round" stroke-dasharray="' + (c * p) + ' ' + c + '" transform="rotate(-90 64 64)"/></svg>';
}
const CORES_MV = ["var(--dado-1)", "var(--dado-2)", "var(--dado-4)", "var(--dado-5)", "var(--dado-3)", "var(--dado-outros)"];
const ETAPAS_MV = [[99, 94, "Link"], [100, 95, "Pagamento"], [101, 98, "Contrato"]];
function telaMinhas(){
  const d = MINHA || {}, c = d.consultora;
  let h = '';
  if(d.gestao) h += '<div class="mv-gestao"><label for="sel-cons">Ver o painel de</label><select class="sel" id="sel-cons" data-cons="1"><option value="">' + (c && !CONS_SEL ? "Eu" : "Escolha a consultora") + '</option>'
    + (d.consultoras || []).map(x => '<option value="' + esc(x.email) + '"' + (x.email === CONS_SEL ? " selected" : "") + '>' + esc(x.nome) + '</option>').join("") + '</select><span class="hint">Você vê o painel de qualquer consultora; cada consultora vê só o dela.</span></div>';
  if(!c) return h + '<div class="empty">' + (d.gestao ? 'Escolha uma consultora acima.' : 'Seu usuário não está cadastrado como consultora. Peça à gestão para cadastrar seu e-mail em Bot › Configurações › Consultoras e folgas.') + '</div>';
  const R = DADOS.R, eu = R.consultoras.find(x => norm(x.nome) === norm(c.nome_venda)) || {realizado: 0, meta: null, falta: null, pct: null};
  const vs = d.vendas || [], conf = vs.filter(v => v.conferida), pend = vs.filter(v => !v.conferida);
  const proj = R.ritmo.atual ? eu.realizado * R.ritmo.fator : null;
  const restam = R.ritmo.atual ? Math.max(1, R.ritmo.diasMes - R.ritmo.diasPassados) : null;
  const pct = eu.meta ? eu.realizado / eu.meta : null, esperado = R.ritmo.atual ? R.ritmo.diasPassados / R.ritmo.diasMes : null;
  const tomMeta = pct === null ? "" : pct >= 1 ? "ok" : esperado !== null && pct < esperado * 0.8 ? "at" : "ok";
  const primeiro = c.nome.split(" ")[0];
  const prevC = comissaoDe(c.nome_venda);
  h += '<div class="mv-abas" role="tablist"><button type="button" role="tab" data-mv-aba="vendas" aria-selected="' + (MV_ABA === "vendas") + '">📊 Minhas vendas</button><button type="button" role="tab" data-mv-aba="comissao" aria-selected="' + (MV_ABA === "comissao") + '">💰 Minha comissão' + (prevC ? ' <b>' + R$(prevC.total) + '</b>' : '') + '</button></div>';
  if(MV_ABA === "comissao") return '<div class="mv">' + h + abaComissao(c, eu, primeiro) + '</div>';

  // 1. destaque da meta
  h += '<section class="mv-hero ' + tomMeta + '"><div class="mv-hero-tx">'
    + '<span class="mv-ola">' + (CONS_SEL ? 'Painel de ' + esc(c.nome) : 'Olá, ' + esc(primeiro) + ' 👋') + '</span>'
    + (eu.meta ? (eu.falta ? '<h2>Faltam <b>' + R$(eu.falta) + '</b> para a meta</h2><p>' + (restam ? 'Dá cerca de <b>' + R$(eu.falta / restam) + '</b> por dia até o fim do mês.' : '') + '</p>' : '<h2>Meta batida! 🎉</h2><p>Tudo o que entrar agora é extra.</p>')
      : '<h2>Você vendeu <b>' + R$(eu.realizado) + '</b> no mês</h2><p>Ainda não há meta cadastrada para você neste mês.</p>')
    + (eu.meta ? '<div class="mv-barra"><i style="width:' + Math.min(100, pct * 100) + '%"></i>' + (esperado !== null ? '<em style="left:' + Math.min(100, esperado * 100) + '%" title="Onde deveria estar hoje"></em>' : '') + '</div><div class="mv-barra-leg"><span><b>' + R$(eu.realizado) + '</b> vendido</span><span>meta <b>' + R$(eu.meta) + '</b></span></div>' : '')
    + '</div>' + (eu.meta ? '<div class="mv-anel-w">' + anel(pct) + '<div class="mv-anel-n"><b>' + Math.round(pct * 100) + '%</b><span>da meta</span></div></div>' : '') + '</section>';

  // 2. números rápidos
  const quick = [["Vendas conferidas", num(conf.length), R$(C.soma(conf)), "var(--dado-1)"], ["Aguardando conferência", num(pend.length), R$(C.soma(pend)), "var(--dado-2)"],
    proj !== null ? ["No ritmo atual, fecha em", R$(proj), eu.meta ? Math.round(proj / eu.meta * 100) + "% da meta" : "no fim do mês", "var(--dado-3)"] : null,
    ["Perto de vencer a posse", num((d.posse_vencendo || []).length), (d.posse_vencendo || []).length ? "veja abaixo" : "tudo em dia", "var(--dado-4)"]].filter(Boolean);
  h += '<div class="mv-quick">' + quick.map(([n, v, sub, cor]) => '<div class="mv-q" style="--q:' + cor + '"><span>' + esc(n) + '</span><b>' + v + '</b><small>' + esc(sub) + '</small></div>').join("") + '</div>';


  // 3. precisa de atenção
  const ag = d.aguardando || [], pv = d.posse_vencendo || [];
  const passo = n => '<div class="mv-passos">' + ETAPAS_MV.map(([a, b, rot], i) => { const at = ETAPAS_MV.findIndex(e => e[0] === n.stage_id || e[1] === n.stage_id); return '<span class="' + (i < at ? "feito" : i === at ? "agora" : "") + '">' + rot + '</span>'; }).join("") + '</div>';
  h += '<div class="mv-duas">'
    + '<section class="mv-card"><header><h3>⏳ Prazo de posse</h3><span class="hint">vence nas próximas horas</span></header>'
    + (pv.length ? pv.slice(0, 8).map(p => { const urg = (new Date(p.vence_em) - Date.now()) < 6 * 36e5;
        return '<a class="mv-item" href="' + PIPE(p.id) + '" target="_blank" rel="noopener"><span class="mv-cd ' + (urg ? "mau" : "at") + '">' + falta(p.vence_em) + '</span><span class="mv-it"><b>' + esc(p.pessoa || p.titulo) + '</b><small>' + esc(p.etapa || "") + ' · ' + esc(p.titulo || "") + (p.ultima_atividade ? ' · última atividade ' + fd(p.ultima_atividade) : ' · sem atividade') + '</small></span><span class="mv-seta">↗</span></a>'; }).join("")
      + (pv.length > 8 ? '<p class="hint">+ ' + (pv.length - 8) + ' negócios</p>' : '')
      : '<div class="mv-vazio">👏 Nenhum negócio perto de vencer.</div>')
    + (d.posse_vencidos ? '<details class="mv-venc"><summary>' + num(d.posse_vencidos) + ' já passaram do prazo</summary>' + (d.posse_vencidos_lista || []).map(p => '<a class="mv-item mini" href="' + PIPE(p.id) + '" target="_blank" rel="noopener"><span class="mv-it"><b>' + esc(p.pessoa || p.titulo) + '</b><small>' + esc(p.etapa || "") + ' · venceu em ' + new Date(p.vence_em).toLocaleDateString("pt-BR") + '</small></span><span class="mv-seta">↗</span></a>').join("") + '</details>' : '')
    + '</section>'
    + '<section class="mv-card"><header><h3>💳 Pagamento e contrato</h3><span class="hint">negócios a caminho do ganho</span></header>'
    + (ag.length ? ag.map(n => '<a class="mv-item" href="' + PIPE(n.id) + '" target="_blank" rel="noopener"><span class="mv-it"><b>' + esc(n.pessoa || n.titulo) + '</b><small>' + esc(n.titulo || "") + ' · desde ' + quando(n.desde)
        + (n.cobranca && n.cobranca.situacao ? ' · cobrança: ' + esc(String(n.cobranca.situacao).replace(/_/g, " ")) : '') + (n.contrato ? ' · contrato ' + esc(n.contrato.status).toLowerCase() : '') + '</small>' + passo(n) + '</span><span class="mv-seta">↗</span></a>').join("")
      : '<div class="mv-vazio">Nenhum negócio em link de pagamento, pagamento confirmado ou contrato agora.</div>')
    + '</section></div>';

  // 4. por produto
  const gs = {}; vs.forEach(v => { const g = v.grupo || "Sem produto"; gs[g] = gs[g] || {g, conf: 0, pend: 0, n: 0}; gs[g].n++; if(v.conferida) gs[g].conf += Number(v.valor || 0); else gs[g].pend += Number(v.valor || 0); });
  const lg = Object.values(gs).sort((a, b) => (b.conf + b.pend) - (a.conf + a.pend)), totG = lg.reduce((t, x) => t + x.conf + x.pend, 0) || 1;
  h += '<h2 class="sec">Minhas vendas por produto</h2>' + (lg.length ? '<div class="mv-stack">' + lg.map((x, i) => '<i style="width:' + ((x.conf + x.pend) / totG * 100) + '%;background:' + CORES_MV[i % CORES_MV.length] + '" title="' + esc(x.g) + '"></i>').join("") + '</div>'
    + '<div class="mv-prods">' + lg.map((x, i) => '<div class="mv-prod" style="--p:' + CORES_MV[i % CORES_MV.length] + '"><span class="mv-prod-n">' + esc(x.g) + '</span><b>' + R$(x.conf + x.pend) + '</b><small>' + x.n + (x.n === 1 ? ' venda' : ' vendas') + (x.pend ? ' · ' + R$(x.pend) + ' a conferir' : '') + '</small></div>').join("") + '</div>'
    : '<div class="mv-vazio">Nenhuma venda neste mês ainda.</div>');

  // 5. vendas do mês (cartões com selos)
  const filtro = st.f.mv || "";
  const sit = v => ({conf: v.conferida, acesso: acessoSit(v)});
  const lista = vs.filter(v => !filtro || (filtro === "conf" && !v.conferida) || (filtro === "acesso" && acessoPend(v)) || (filtro === "contrato" && !(v.contrato && v.contrato.status === "Assinado")));
  const chip = (k, rot, n) => '<button class="chip" type="button" data-mvf="' + k + '" aria-pressed="' + (filtro === k) + '">' + rot + (n !== undefined ? ' <b>' + n + '</b>' : '') + '</button>';
  h += '<div class="mv-tit"><h2 class="sec">Todas as minhas vendas do mês</h2><div class="mv-chips">' + chip("", "Todas", vs.length) + chip("conf", "Aguardando conferência", pend.length) + chip("acesso", "Acesso pendente", vs.filter(acessoPend).length) + '</div></div>';
  h += lista.length ? '<div class="mv-vendas">' + lista.map(v => { const dt = new Date(v.dia + "T12:00"), ac = acessoSit(v), mt = matriculaSit(v), fv = faltaVenda(v);
      return '<div class="mv-venda"><div class="mv-data"><b>' + dt.getDate() + '</b><span>' + dt.toLocaleDateString("pt-BR", {month: "short"}).replace(".", "") + '</span></div>'
        + '<div class="mv-v-tx"><b>' + esc(v.aluno || "") + '</b><small>' + esc(v.grupo || "") + (v.curso && v.curso !== v.grupo ? ' · ' + esc(v.curso) : '') + (v.deal_id ? ' · <a href="' + PIPE(v.deal_id) + '" target="_blank" rel="noopener">Pipedrive ↗</a>' : '') + '</small></div>'
        + '<div class="mv-v-val">' + R$2(v.valor) + '</div>'
        + '<div class="mv-selos">' + selo(v.conferida ? "ok" : "at", "Conferência", v.conferida ? "Conferida" : "Aguardando") + selo(mt[0], "Matrícula", mt[1]) + selo(ac[0], "Acesso", ac[1]) + (v.contrato ? selo(v.contrato.status === "Assinado" ? "ok" : "at", "Contrato", v.contrato.status) : '') + '</div>' + (fv ? '<p class="mv-v-falta">Falta: ' + esc(fv) + '</p>' : '') + '</div>'; }).join("") + '</div>'
    : '<div class="mv-vazio">Nada aqui. 🙌</div>';

  // 6. atualizações (linha do tempo)
  const COR_EV = {pagamento: "var(--dado-1)", contrato_assinado: "var(--dado-1)", ganho: "var(--dado-5)", acesso: "var(--dado-1)", acesso_falhou: "var(--dado-4)", dono: "var(--dado-2)", contrato_enviado: "var(--dado-2)", link: "var(--dado-2)", perdido: "var(--dado-outros)", etapa: "var(--dado-outros)"};
  const ICE = {pagamento: "💳", contrato_assinado: "✍️", contrato_enviado: "📄", ganho: "🎉", perdido: "✖️", dono: "👤", etapa: "➡️", link: "🔗", acesso: "✅", acesso_falhou: "⚠️"};
  const ev = d.eventos || [];
  h += '<h2 class="sec">Atualizações dos meus negócios</h2>' + (ev.length ? '<div class="mv-linha">' + ev.map(e => '<div class="mv-ev" style="--e:' + (COR_EV[e.tipo] || "var(--dado-outros)") + '"><span class="mv-ev-i">' + (ICE[e.tipo] || "•") + '</span><div class="mv-ev-tx"><b>' + esc(e.titulo) + '</b><small>' + esc(e.texto || "") + (e.deal_id ? ' · <a href="' + PIPE(e.deal_id) + '" target="_blank" rel="noopener">abrir no Pipedrive</a>' : '') + '</small></div><span class="mv-ev-q">' + quando(e.em) + '</span></div>').join("") + '</div>'
    : '<div class="mv-vazio">As atualizações aparecem aqui assim que algo mudar nos seus negócios: pagamento confirmado, contrato enviado ou assinado, acesso liberado, negócio ganho ou que passou para você. Elas também chegam no sino do CORA Wainer.</div>');
  h += '<p class="nota">Meta e vendido: vendas ganhas no Pipedrive (só as conferidas pelo supervisor contam para a meta; transferências de turma não contam). Matrícula e acesso: a matrícula criada por aquela venda e as etapas dela, as mesmas do <a href="../cora/#solicitacoes">Acompanhamento das solicitações</a>. Prazo de posse: regras do bot (Novos leads 24h, FUP 3 dias, Apresentação 15 dias, Negociação e Fechamento 30 dias, sempre com atividade registrada).</p>';
  return '<div class="mv">' + h + '</div>';
}

/* ---------- comissão: plano (com_comissao_planos) vigente no mês, faixas sobre o atingimento da meta e aceleradores ---------- */
const planoDe = mes => (PLANOS || []).filter(p => p.vigente_desde <= mes).sort((a, b) => b.vigente_desde.localeCompare(a.vigente_desde))[0] || null;
const pctBR = x => (Math.round(x * 10000) / 100).toLocaleString("pt-BR", {maximumFractionDigits: 2}) + "%";
function casaForma(v, a){
  const f = norm(v.forma || v.canal_venda || ""); if(!f) return false;
  if(!(a.forma_inclui || []).some(x => f.includes(norm(x)))) return false;
  if((a.forma_exclui || []).some(x => x && f.includes(norm(x)))) return false;
  const pc = parseInt(String(v.parcelas || "").trim(), 10);
  if(a.parcelas_max && !isNaN(pc) && pc > a.parcelas_max) return false;
  return true;
}
function semanasComissao(mes){ // semanas do mês (como na Evolução), com a 5ª somada à 4ª
  const sem = C.semanas(mes).map(x => Object.assign({}, x));
  if(sem.length > 4){ sem[3].fim = sem[sem.length - 1].fim; sem.length = 4; }
  return sem;
}
function comissaoDe(nome, opc){
  opc = opc || {};
  const R = DADOS.R, plano = planoDe(MES); if(!plano) return null;
  const eu = R.consultoras.find(x => norm(x.nome) === norm(nome)) || {realizado: 0, meta: null};
  const regras = plano.regras || {}, grupos = regras.grupos || [];
  const minhas = DADOS.vendas.filter(v => v.canal === "Consultora" && v.conferida && norm(v.consultora) === norm(nome));
  const real = opc.projetar && R.ritmo.atual ? eu.realizado * R.ritmo.fator : eu.realizado;
  const pct = eu.meta ? real / eu.meta : null;
  const faixas = (plano.faixas || []).slice().sort((a, b) => a.de - b.de);
  const faixa = pct === null ? null : faixas.filter(f => pct >= f.de).pop() || null;
  const prox = pct === null ? null : faixas.find(f => f.de > pct && f.pct > (faixa ? faixa.pct : 0)) || null;
  const base = faixa ? real * faixa.pct : 0;
  const hojeD = new Date().getDate(), mesAt = MES === mesAtual();
  const acel = (plano.aceleradores || []).map(a => {
    if(a.tipo === "por_venda"){
      const q = minhas.filter(v => (!grupos.length || grupos.includes(v.grupo)) && casaForma(v, a)), n = Math.floor(q.length / (a.a_cada || 1));
      return {nome: a.nome, desc: a.descricao, valor: n * (a.valor || 0), qtd: q.length, falta: (a.a_cada || 1) > 1 ? (a.a_cada - q.length % a.a_cada) : null, a_cada: a.a_cada || 1, unit: a.valor, vendas: q};
    }
    if(a.tipo === "metas_semanais"){
      const metaSem = eu.meta ? eu.meta / (regras.semanas_divisor || 4) : null;
      const sem = semanasComissao(MES).map(w => { const val = C.soma(minhas.filter(v => { const d = +String(v.dia).slice(8, 10); return d >= w.ini && d <= w.fim; })); return {rot: w.rot, ini: w.ini, fim: w.fim, val, bateu: metaSem !== null && val >= metaSem, futura: mesAt && w.ini > hojeD}; });
      const bat = sem.filter(w => w.bateu).length;
      const f = (a.faixas || []).slice().sort((x, y) => y.semanas - x.semanas).find(x => bat >= x.semanas);
      return {nome: a.nome, desc: a.descricao, valor: f ? f.valor : 0, qtd: bat, semanas: sem, metaSem, faixas: a.faixas};
    }
    return {nome: a.nome, valor: 0, qtd: 0};
  });
  const totAcel = acel.reduce((t, x) => t + x.valor, 0);
  return {plano, eu, real, pct, faixa, prox, faltaProx: prox && eu.meta ? Math.max(0, prox.de * eu.meta - real) : null, base, acel, totAcel, total: base + totAcel};
}
function cardComissao(nome){
  const c = comissaoDe(nome); if(!c) return '<div class="mv-vazio">Nenhum plano de comissão cadastrado para este mês.</div>';
  const p = DADOS.R.ritmo.atual ? comissaoDe(nome, {projetar: true}) : null;
  let h = '<section class="mv-com"><div class="mv-com-top"><div><span class="mv-ola">Previsão da comissão</span><h3>' + R$2(c.total) + '</h3><p>' + (c.eu.meta ? 'Com ' + Math.round(c.pct * 100) + '% da meta hoje' + (p ? ' · se mantiver o ritmo, fecha em <b>' + R$2(p.total) + '</b>' : '') : 'Sem meta cadastrada: a comissão por faixa depende da meta.') + '</p></div>'
    + '<div class="mv-faixas">' + (c.plano.faixas || []).slice().sort((a, b) => a.de - b.de).map(f => '<span class="' + (c.faixa && f.de === c.faixa.de ? "agora" : c.pct !== null && c.pct >= f.de ? "feito" : "") + '"><b>' + pctBR(f.pct) + '</b><small>' + (f.ate === null || f.ate === undefined ? "≥ " + Math.round(f.de * 100) + "%" : f.de === 0 ? "< " + Math.round((f.ate + 0.0001) * 100) + "%" : Math.round(f.de * 100) + "–" + Math.floor(f.ate * 100) + "%") + '</small></span>').join("") + '</div></div>';
  h += '<div class="mv-com-linhas"><div class="mv-com-l"><span>Comissão da faixa' + (c.faixa ? ' (' + pctBR(c.faixa.pct) + ' sobre ' + R$(c.real) + ')' : '') + '</span><b>' + R$2(c.base) + '</b></div>'
    + c.acel.map(a => '<div class="mv-com-l"><span>' + esc(a.nome) + '<small>' + (a.semanas ? a.qtd + ' de 4 metas semanais batidas' + (a.metaSem ? ' (meta semanal ' + R$(a.metaSem) + ')' : '') : a.qtd + (a.qtd === 1 ? ' venda' : ' vendas') + (a.a_cada > 1 ? ' · faltam ' + a.falta + ' para o próximo bônus' : '')) + '</small></span><b>' + R$2(a.valor) + '</b></div>').join("")
    + '<div class="mv-com-l tot"><span>Total previsto</span><b>' + R$2(c.total) + '</b></div></div>';
  if(c.prox && c.faltaProx) h += '<p class="mv-com-dica">💡 Faltam <b>' + R$(c.faltaProx) + '</b> para subir para a faixa de <b>' + pctBR(c.prox.pct) + '</b> (' + Math.round(c.prox.de * 100) + '% da meta).</p>';
  const sem = (c.acel.find(a => a.semanas) || {}).semanas;
  if(sem) h += '<div class="mv-sem">' + sem.map(w => '<span class="' + (w.bateu ? "ok" : w.futura ? "fut" : "") + '"><b>' + esc(w.rot) + '</b><small>' + w.ini + '–' + w.fim + '</small><em>' + (w.futura ? "—" : R$(w.val)) + '</em></span>').join("") + '</div>';
  h += '<p class="hint" style="margin:8px 0 0">Previsão com as vendas conferidas até agora. O valor final é fechado pela gestão comercial.</p></section>';
  return h;
}

function telaComissao(){
  const plano = planoDe(MES), R = DADOS.R;
  let h = '<div class="aviso-g">Tela da gestão comercial. As consultoras veem só a própria previsão no Painel das consultoras.</div>';
  const cons = R.consultoras.filter(c => c.realizado || c.meta);
  if(plano) h += '<h2 class="sec">Previsão de comissão · ' + esc(nomeMes(MES)) + '</h2>' + tabela([["Consultora", c => '<b>' + esc(c.nome) + '</b>'], ["Meta", c => c.meta ? Math.round(c.realizado / c.meta * 100) + "%" : "—", 1], ["Faixa", c => { const x = comissaoDe(c.nome); return x && x.faixa ? pctBR(x.faixa.pct) : "0%"; }, 1],
    ["Comissão da faixa", c => R$2(comissaoDe(c.nome).base), 1], ["Aceleradores", c => R$2(comissaoDe(c.nome).totAcel), 1], ["Total previsto", c => '<b>' + R$2(comissaoDe(c.nome).total) + '</b>', 1],
    ["No ritmo atual", c => R.ritmo.atual ? R$2(comissaoDe(c.nome, {projetar: true}).total) : "—", 1]], cons);
  const p = plano || {faixas: [], aceleradores: [], regras: {grupos: [], semanas_divisor: 4}}, ed = PODE_METAS, dis = ed ? "" : " disabled";
  const inp = (n, v, extra) => '<input class="sel" name="' + n + '" value="' + esc(v === null || v === undefined ? "" : v) + '"' + (extra || "") + dis + '>';
  h += '<h2 class="sec">Plano de comissão' + (plano ? ' <span class="hint">· vigente desde ' + esc(nomeMes(plano.vigente_desde)) + (plano.atualizado_por ? ', por ' + esc(String(plano.atualizado_por).split("@")[0]) : '') + '</span>' : '') + '</h2>';
  h += '<form id="f-com" class="com-ed"><div class="grafico"><h3>Comissão sobre o faturamento total, pelo atingimento da meta</h3><table class="dt"><thead><tr><th>De (% da meta)</th><th>Até (% da meta)</th><th>Comissão (%)</th>' + (ed ? '<th></th>' : '') + '</tr></thead><tbody id="com-faixas">'
    + (p.faixas || []).slice().sort((a, b) => a.de - b.de).map(f => '<tr><td>' + inp("de", Math.round(f.de * 10000) / 100, ' type="number" step="0.01"') + '</td><td>' + inp("ate", f.ate === null || f.ate === undefined ? "" : Math.round(f.ate * 10000) / 100, ' type="number" step="0.01" placeholder="sem limite"') + '</td><td>' + inp("pct", Math.round(f.pct * 10000) / 100, ' type="number" step="0.01"') + '</td>' + (ed ? '<td><button class="chip" type="button" data-com-del="1">Tirar</button></td>' : '') + '</tr>').join("")
    + '</tbody></table>' + (ed ? '<button class="chip" type="button" data-com-add="faixa">+ Faixa</button>' : '') + '</div>';
  h += '<div class="grafico" style="margin-top:12px"><h3>Aceleradores</h3>';
  (p.aceleradores || []).forEach((a, i) => {
    h += '<fieldset class="com-ac" data-i="' + i + '" data-tipo="' + esc(a.tipo) + '" data-id="' + esc(a.id || "") + '"><legend>' + esc(a.nome) + '</legend><div class="com-g"><label>Nome' + inp("nome", a.nome) + '</label><label>Descrição' + inp("descricao", a.descricao || "") + '</label>';
    if(a.tipo === "por_venda") h += '<label>A cada (vendas)' + inp("a_cada", a.a_cada || 1, ' type="number" min="1"') + '</label><label>Bônus (R$)' + inp("valor", a.valor, ' type="number" step="0.01"') + '</label>'
      + '<label>Forma de pagamento contém (separe por ;)' + inp("forma_inclui", (a.forma_inclui || []).join(" ; ")) + '</label><label>E não contém' + inp("forma_exclui", (a.forma_exclui || []).join(" ; ")) + '</label><label>Parcelas no máximo' + inp("parcelas_max", a.parcelas_max || "", ' type="number" min="1" placeholder="qualquer"') + '</label>';
    else h += '<label>Faixas (semanas batidas = bônus R$; vale a maior)' + inp("faixas", (a.faixas || []).map(f => f.semanas + "=" + f.valor).join(" ; "), ' placeholder="3=150 ; 4=200"') + '</label>';
    h += '</div></fieldset>';
  });
  h += '</div><div class="grafico" style="margin-top:12px"><h3>Regras gerais</h3><div class="com-g"><label>Produtos que contam nos aceleradores de venda (separe por ;)' + inp("grupos", (p.regras.grupos || []).join(" ; ")) + '</label><label>Meta semanal = meta do mês ÷' + inp("semanas_divisor", p.regras.semanas_divisor || 4, ' type="number" min="1"') + '</label></div>'
    + '<p class="hint">Meta semanal: semanas do mês a partir do dia 1 (1–7, 8–14, 15–21 e 22 até o fim do mês). Só as vendas conferidas contam. Pix integral: forma "pix" sem outra forma junto e em 1 parcela. Cartão no valor integral: cartão parcelado ou de crédito, sem recorrência.</p></div>';
  if(ed) h += '<div class="bar" style="margin-top:12px"><button class="btn primary" type="submit">Salvar plano a partir de ' + esc(nomeMes(MES)) + '</button><span class="hint" id="com-msg">Os meses anteriores continuam com o plano que valia na época.</span></div>';
  else h += '<p class="hint">Só quem tem a permissão “Cadastrar metas” altera o plano.</p>';
  return h + '</form>';
}
async function salvarComissao(f){
  const num_ = x => { const n = parseFloat(String(x).replace(",", ".")); return isNaN(n) ? null : n; };
  const lst = x => String(x || "").split(";").map(t => t.trim()).filter(Boolean);
  const faixas = [...f.querySelectorAll("#com-faixas tr")].map(tr => { const g = n => tr.querySelector('[name="' + n + '"]').value; const de = num_(g("de")), ate = num_(g("ate")), pc = num_(g("pct")); return de === null || pc === null ? null : {de: de / 100, ate: ate === null ? null : ate / 100, pct: pc / 100}; }).filter(Boolean).sort((a, b) => a.de - b.de);
  const acel = [...f.querySelectorAll(".com-ac")].map(fs => { const g = n => { const e = fs.querySelector('[name="' + n + '"]'); return e ? e.value : ""; };
    const a = {id: fs.dataset.id || undefined, nome: g("nome").trim(), descricao: g("descricao").trim(), tipo: fs.dataset.tipo};
    if(a.tipo === "por_venda") Object.assign(a, {a_cada: Math.max(1, parseInt(g("a_cada"), 10) || 1), valor: num_(g("valor")) || 0, forma_inclui: lst(g("forma_inclui")), forma_exclui: lst(g("forma_exclui")), parcelas_max: parseInt(g("parcelas_max"), 10) || null});
    else a.faixas = lst(g("faixas")).map(t => { const [w, v] = t.split("="); return {semanas: parseInt(w, 10), valor: num_(v)}; }).filter(x => x.semanas && x.valor !== null);
    return a; });
  const regras = {grupos: lst(f.querySelector('[name="grupos"]').value), semanas_divisor: Math.max(1, parseInt(f.querySelector('[name="semanas_divisor"]').value, 10) || 4)};
  if(!faixas.length){ $("com-msg").textContent = "Cadastre pelo menos uma faixa."; return; }
  const {error} = await sb.from("com_comissao_planos").upsert({vigente_desde: MES, faixas, aceleradores: acel, regras}, {onConflict: "vigente_desde"});
  if(error){ $("com-msg").textContent = "Não salvou: " + error.message; return; }
  PLANOS = null; await render(true); const m = $("com-msg"); if(m) m.textContent = "Plano salvo a partir de " + nomeMes(MES) + ".";
}
document.addEventListener("submit", e => { if(e.target.id === "f-com"){ e.preventDefault(); salvarComissao(e.target); } });
document.addEventListener("click", e => {
  const d = e.target.closest("[data-com-del]"); if(d){ d.closest("tr").remove(); return; }
  const a = e.target.closest("[data-com-add]"); if(a){ const tb = $("com-faixas"); const tr = document.createElement("tr"); tr.innerHTML = '<td><input class="sel" name="de" type="number" step="0.01"></td><td><input class="sel" name="ate" type="number" step="0.01" placeholder="sem limite"></td><td><input class="sel" name="pct" type="number" step="0.01"></td><td><button class="chip" type="button" data-com-del="1">Tirar</button></td>'; tb.appendChild(tr); }
});

/* ---------- Painel do supervisor comercial (só gestão): leads do dia, time, distribuição, andamento, previsão e ações ---------- */
let SUP = null, SUP_CHAVE = "";
async function carregarSup(recarregar){
  if(!recarregar && SUP && SUP_CHAVE === MES && Date.now() - SUP._em < 120000) return;
  const {data, error} = await sb.rpc("com_supervisor", {p_mes: MES}); if(error) throw error;
  SUP = data || {}; SUP._em = Date.now(); SUP_CHAVE = MES;
}
const CORES_SP = ["var(--dado-1)", "var(--dado-2)", "var(--dado-4)", "var(--dado-5)", "var(--dado-3)", "#8f7fd6", "#5aa9d6", "var(--dado-outros)"];
const GRUPO_COR = {pos: "var(--dado-1)", ftcc: "var(--dado-2)", fte: "var(--dado-4)", ead: "var(--dado-5)", wainer_play: "#8f7fd6", raciocinio: "#5aa9d6", eventos: "var(--dado-3)", desconhecido: "var(--dado-outros)"};
const GRUPO_NOME = {pos: "Pós", ftcc: "Formação TCC", fte: "Formação TE", ead: "EAD", wainer_play: "Wainer Play", raciocinio: "Raciocínio Clínico", eventos: "Eventos", desconhecido: "Outros"};
function barrasV(l, cor){ // colunas verticais [[rótulo, valor]]
  const max = Math.max(1, ...l.map(x => x[1]));
  return '<div class="sp-cols">' + l.map(([r, v]) => '<div class="sp-col" title="' + esc(r + ': ' + v) + '"><i style="height:' + Math.max(2, v / max * 100) + '%;background:' + (cor || "var(--dado-1)") + '"></i><small>' + esc(r) + '</small></div>').join("") + '</div>';
}
function donut(l){
  const tot = l.reduce((t, x) => t + x[1], 0) || 1; let a = 0;
  const seg = l.map((x, i) => { const ini = a; a += x[1] / tot; return CORES_SP[i % CORES_SP.length] + ' ' + (ini * 360) + 'deg ' + (a * 360) + 'deg'; }).join(",");
  return '<div class="sp-donut-w"><div class="sp-donut" style="background:conic-gradient(' + seg + ')"><span><b>' + tot + '</b><small>leads</small></span></div><div class="sp-leg">'
    + l.map((x, i) => '<div><i style="background:' + CORES_SP[i % CORES_SP.length] + '"></i><span>' + esc(x[0]) + '</span><b>' + x[1] + '</b><small>' + Math.round(x[1] / tot * 100) + '%</small></div>').join("") + '</div></div>';
}
/* aba "Minha comissão": números atuais, cenários por faixa e simulador */
function simular(c, p){
  const pl = c.plano, eu = c.eu, faixas = (pl.faixas || []).slice().sort((a, b) => a.de - b.de);
  const real = c.real + (Number(p.valor) || 0), pct = eu.meta ? real / eu.meta : null;
  const fx = pct === null ? null : faixas.filter(f => pct >= f.de).pop() || null, base = fx ? real * fx.pct : 0;
  const acel = c.acel.map((a, i) => {
    const def = (pl.aceleradores || [])[i] || {};
    if(def.tipo === "por_venda"){ const q = a.qtd + (Number(p["a" + i]) || 0); return {nome: a.nome, valor: Math.floor(q / (def.a_cada || 1)) * (def.valor || 0), qtd: q, rot: q + (q === 1 ? ' venda' : ' vendas')}; }
    if(def.tipo === "metas_semanais"){ const w = p["a" + i] === undefined || p["a" + i] === "" ? a.qtd : Number(p["a" + i]); const f = (def.faixas || []).slice().sort((x, y) => y.semanas - x.semanas).find(x => w >= x.semanas); return {nome: a.nome, valor: f ? f.valor : 0, qtd: w, rot: w + ' de 4 semanas'}; }
    return {nome: a.nome, valor: a.valor, qtd: a.qtd};
  });
  const tA = acel.reduce((t, x) => t + x.valor, 0);
  return {real, pct, faixa: fx, base, acel, totAcel: tA, total: base + tA};
}
function simRes(c){
  const r = simular(c, SIM), dif = r.total - c.total;
  return '<div class="sim-big"><span>Você ganharia</span><b>' + R$2(r.total) + '</b>' + (dif > 0.005 ? '<small>+ ' + R$2(dif) + ' do que a previsão de hoje</small>' : '<small>igual à previsão de hoje</small>') + '</div>'
    + '<div class="mv-com-linhas"><div class="mv-com-l"><span>Vendido no mês<small>' + (r.pct !== null ? Math.round(r.pct * 100) + '% da meta' : 'sem meta') + '</small></span><b>' + R$(r.real) + '</b></div>'
    + '<div class="mv-com-l"><span>Comissão da faixa<small>' + (r.faixa ? pctBR(r.faixa.pct) + ' sobre o vendido' : 'abaixo da primeira faixa') + '</small></span><b>' + R$2(r.base) + '</b></div>'
    + r.acel.map(a => '<div class="mv-com-l"><span>' + esc(a.nome) + '<small>' + esc(a.rot || String(a.qtd)) + '</small></span><b>' + R$2(a.valor) + '</b></div>').join("") + '</div>';
}
function abaComissao(c, eu, primeiro){
  const cc = comissaoDe(c.nome_venda);
  if(!cc) return '<div class="mv-vazio">Nenhum plano de comissão cadastrado para este mês.</div>';
  let h = cardComissao(c.nome_venda);
  // cenários: o que ganha em cada faixa
  if(eu.meta){
    const faixas = (cc.plano.faixas || []).slice().sort((a, b) => a.de - b.de).filter(f => f.pct > 0);
    h += '<h2 class="sec">🎯 Quanto você pode ganhar em cada faixa</h2><p class="hint" style="margin:-4px 0 10px">Comissão da faixa sobre o vendido, mais os aceleradores que você já garantiu (' + R$(cc.totAcel) + ').</p><div class="cen">'
      + faixas.map(f => { const alvo = Math.max(cc.real, f.de * eu.meta), falta = Math.max(0, f.de * eu.meta - cc.real), ganho = alvo * f.pct + cc.totAcel, atual = cc.faixa && cc.faixa.de === f.de, passou = cc.pct >= f.de && !atual;
          return '<div class="cen-c' + (atual ? ' atual' : passou ? ' feito' : '') + '"><span class="cen-t">' + (f.de >= 1 ? '🏆 ' : '') + (f.de > 1 && f.de < 1.01 ? 'Acima de 100%' : Math.round(f.de * 100) + '%') + ' da meta</span><b>' + R$2(ganho) + '</b><small>comissão de ' + pctBR(f.pct) + '</small>'
            + '<div class="cen-f">' + (atual ? 'Você está aqui' : passou ? 'Já alcançado ✓' : (f.de > 1 && f.de < 1.01 ? 'Vender mais que ' + R$(eu.meta) : 'Vender ' + R$(f.de * eu.meta)) + '<br><em>faltam ' + R$(falta) + '</em>') + '</div></div>'; }).join("") + '</div>';
  }
  // aceleradores: como ganhar mais
  const pl = cc.plano;
  h += '<h2 class="sec">🚀 Aceleradores: como ganhar mais</h2><div class="cen ac">' + (pl.aceleradores || []).map((def, i) => { const a = cc.acel[i] || {};
    if(def.tipo === "por_venda"){ const falta = (def.a_cada || 1) - a.qtd % (def.a_cada || 1);
      return '<div class="cen-c"><span class="cen-t">' + esc(def.nome) + '</span><b>+ ' + R$(def.valor) + '</b><small>' + esc(def.descricao || ((def.a_cada > 1 ? 'a cada ' + def.a_cada + ' vendas' : 'por venda'))) + '</small><div class="cen-f">Você tem ' + a.qtd + (a.qtd === 1 ? ' venda' : ' vendas') + ' · ganhou ' + R$(a.valor) + (def.a_cada > 1 ? '<br><em>mais ' + falta + ' para o próximo bônus</em>' : '<br><em>cada nova venda soma ' + R$(def.valor) + '</em>') + '</div></div>'; }
    if(def.tipo === "metas_semanais") return '<div class="cen-c"><span class="cen-t">' + esc(def.nome) + '</span><b>até + ' + R$(Math.max(0, ...(def.faixas || []).map(f => f.valor))) + '</b><small>' + (def.faixas || []).map(f => f.semanas + ' semanas = ' + R$(f.valor)).join(' · ') + ' (vale a maior)</small><div class="cen-f">Você bateu ' + a.qtd + ' de 4' + (a.metaSem ? ' · meta semanal ' + R$(a.metaSem) : '') + '</div></div>';
    return ''; }).join("") + '</div>';
  // simulador
  SIM = {};
  h += '<h2 class="sec">🧮 Simule o seu mês</h2><section class="mv-card sim"><div class="sim-in"><label>Se eu vender mais (R$)<input class="sel" type="number" min="0" step="100" data-sim="valor" placeholder="0"></label>'
    + (pl.aceleradores || []).map((def, i) => def.tipo === "por_venda" ? '<label>Mais vendas em "' + esc(def.nome) + '"<input class="sel" type="number" min="0" step="1" data-sim="a' + i + '" placeholder="0"></label>'
      : def.tipo === "metas_semanais" ? '<label>Metas semanais batidas no mês<select class="sel" data-sim="a' + i + '">' + [0, 1, 2, 3, 4].map(n => '<option' + (n === (cc.acel[i] || {}).qtd ? ' selected' : '') + '>' + n + '</option>').join("") + '</select></label>' : '').join("")
    + '<p class="hint">Mude os números e veja na hora quanto ficaria a sua comissão.</p></div><div class="sim-out" id="sim-res">' + simRes(cc) + '</div></section>';
  h += '<p class="nota">Previsão com as vendas conferidas até agora e com o plano de comissão vigente. O valor final é fechado pela gestão comercial.</p>';
  return h;
}
document.addEventListener("input", e => { const x = e.target.closest && e.target.closest("[data-sim]"); if(!x) return; SIM[x.dataset.sim] = x.value; const c = (MINHA || {}).consultora, cc = c && comissaoDe(c.nome_venda), r = $("sim-res"); if(cc && r) r.innerHTML = simRes(cc); });
document.addEventListener("change", e => { const x = e.target.closest && e.target.closest("select[data-sim]"); if(!x) return; SIM[x.dataset.sim] = x.value; const c = (MINHA || {}).consultora, cc = c && comissaoDe(c.nome_venda), r = $("sim-res"); if(cc && r) r.innerHTML = simRes(cc); });
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-mv-aba]"); if(b){ MV_ABA = b.dataset.mvAba; render(); } });

/* ---------- Pipedrive: transferências de turma e conferência com a planilha ---------- */
let PDC = null, TRANSF = [];
async function transferenciasDoMes(mes){
  const {data} = await sb.from("vendas_pipedrive").select("deal_id,titulo,pessoa,valor,data_venda,owner_nome").eq("mes", mes || MES).eq("transferencia", true).order("data_venda", {ascending: false});
  return data || [];
}
function avisoTransf(l){
  return '<div class="aviso-t"><b>🔁 ' + l.length + (l.length === 1 ? ' ganho do Acadêmico Wainer é transferência de turma' : ' ganhos do Acadêmico Wainer são transferências de turma') + ' (' + R$(l.reduce((t, x) => t + Number(x.valor || 0), 0)) + ')</b>'
    + '<span>Não são vendas novas: aparecem separadas do total das consultoras.</span><div class="aviso-t-l">'
    + l.map(x => '<a href="' + PIPE(x.deal_id) + '" target="_blank" rel="noopener">' + esc(x.pessoa || x.titulo) + ' · ' + esc(x.titulo || "") + ' · ' + R$(x.valor) + ' · ' + fd(x.data_venda) + ' ↗</a>').join("") + '</div></div>';
}
function telaPipedrive(){
  const d = PDC || {}, pl = d.planilha || {}, pd = d.pipedrive || {}, vs = d.vendas || [];
  const dif = (a, b) => { const x = (Number(b) || 0) - (Number(a) || 0); return '<small class="' + (Math.abs(x) < 1 ? "ok-t" : "at-t") + '">' + (Math.abs(x) < 1 ? "igual" : (x > 0 ? "+" : "") + R$(x) + " no Pipedrive") + '</small>'; };
  let h = '<div class="mv"><div class="aviso-g">Desde 18/12/2026 os painéis usam as vendas do Pipedrive (lidas a cada 2 minutos). A planilha de dezembro segue como backup até 31/12: esta tela compara as duas, e se os totais das consultoras ficarem diferentes os Sistemas recebem um aviso às 8h. Consultoras: data do ganho. Site: data de criação do negócio. Ganhos do Acadêmico Wainer são transferências de turma e ficam fora da meta. Cortesias de R$ 0 e negócios de teste não entram nos painéis.</div>';
  if(TRANSF.length) h += avisoTransf(TRANSF);
  h += '<div class="pdx">' + [["Consultoras", pl.consultora, pl.n_consultora, pd.consultora, pd.n_consultora], ["Site", pl.site, pl.n_site, pd.site, pd.n_site], ["Total (sem transferências)", pl.valor, pl.linhas, (Number(pd.consultora) || 0) + (Number(pd.site) || 0), (pd.n_consultora || 0) + (pd.n_site || 0)]]
    .map(([n, a, na, b, nb]) => '<div class="mv-card"><h3>' + n + '</h3><div class="pdx-l"><span>Planilha</span><b>' + R$(a) + '</b><small>' + (na || 0) + ' linhas</small></div><div class="pdx-l"><span>Pipedrive</span><b>' + R$(b) + '</b><small>' + (nb || 0) + ' negócios</small></div>' + dif(a, b) + '</div>').join("")
    + '<div class="mv-card pdx-tt"><h3>🔁 Transferências de turma</h3><div class="pdx-l"><span>Pipedrive</span><b>' + R$(pd.valor_transferencias || 0) + '</b><small>' + (pd.transferencias || 0) + ' negócios</small></div><small class="hint">Separadas: não entram nos totais ao lado nem nas vendas das consultoras.</small></div></div>';
  const tt = vs.filter(v => v.transferencia), vn = vs.filter(v => !v.transferencia);
  const soPd = vn.filter(v => v.planilha_valor === null || v.planilha_valor === undefined), valDif = vn.filter(v => v.planilha_valor !== null && v.planilha_valor !== undefined && Math.abs(Number(v.planilha_valor) - Number(v.valor || 0)) > 1);
  const zeros = vn.filter(v => !Number(v.valor) && !v.cortesia), soPl = d.so_planilha || [];
  const bloco = (tit, l, linha) => '<h2 class="sec">' + tit + ' <span class="hint">· ' + l.length + '</span></h2>' + (l.length ? '<section class="mv-card">' + l.map(linha).join("") + '</section>' : '<div class="mv-vazio">Nada aqui. 👏</div>');
  const tags = v => (v.transferencia ? '<span class="mv-tag tt">Transferência de turma</span>' : '') + (v.cortesia ? '<span class="mv-tag">Cortesia</span>' : '') + (!Number(v.valor) && !v.cortesia ? '<span class="mv-tag mau">R$ 0 sem Cortesia</span>' : '');
  const linhaPd = extra => v => '<a class="mv-item" href="' + PIPE(v.deal_id) + '" target="_blank" rel="noopener"><span class="mv-it"><b>' + esc(v.pessoa || v.titulo) + ' <span class="hint">· ' + esc(v.canal === "Site" ? "Site" : (v.consultora || v.owner_nome || "sem dona")) + ' · ' + fd(v.data) + '</span></b><small>' + esc(v.titulo || "") + (v.forma ? ' · ' + esc(v.forma) : '') + '</small><div class="mv-selos">' + tags(v) + '</div></span><span class="pdx-v">' + R$2(v.valor) + (extra ? extra(v) : '') + '</span><span class="mv-seta">↗</span></a>';
  h += bloco("Ganhos no Pipedrive sem linha na planilha", soPd, linhaPd());
  h += bloco("Valor diferente", valDif, linhaPd(v => '<small>planilha ' + R$2(v.planilha_valor) + (v.planilha_linhas > 1 ? ' em ' + v.planilha_linhas + ' linhas' : '') + '</small>'));
  h += bloco("Ganhos com valor zero sem Cortesia", zeros, linhaPd());
  h += bloco("Linhas da planilha sem ganho no Pipedrive", soPl, v => '<div class="mv-item"><span class="mv-it"><b>' + esc(v.aluno || "") + ' <span class="hint">· ' + esc(v.canal === "Site" ? "Site" : (v.consultora || "")) + ' · ' + fd(v.dia) + '</span></b><small>' + esc(v.curso || "") + '</small></span><span class="pdx-v">' + R$2(v.valor) + '</span></div>');
  h += bloco("🔁 Transferências de turma (valor separado)", tt, linhaPd());
  h += '<h2 class="sec">Todas as vendas do Pipedrive no mês <span class="hint">· ' + vn.length + ' (sem transferências)</span></h2><section class="mv-card">' + vn.map(linhaPd(v => v.planilha_valor !== null && v.planilha_valor !== undefined ? '<small class="ok-t">na planilha</small>' : '')).join("") + '</section>';
  return h + '</div>';
}

function telaSupervisor(){
  const S = SUP || {}, R = DADOS.R, T = R.total, cs = S.consultoras || [];
  const agora = new Date(), hojeISO = agora.toISOString().slice(0, 10).replace(/\d{4}-\d{2}-\d{2}/, x => x);
  const esperado = R.ritmo.atual ? R.ritmo.diasPassados / R.ritmo.diasMes : null;
  const proj = R.ritmo.atual ? T.consultoras * R.ritmo.fator : null, metaEq = T.metaConsultoras || 0, pctEq = metaEq ? T.consultoras / metaEq : null;
  const restam = R.ritmo.atual ? Math.max(1, R.ritmo.diasMes - R.ritmo.diasPassados) : null;
  const vendasHoje = DADOS.vendas.filter(v => String(v.dia).slice(0, 10) === mesAtual() + "-" + String(agora.getDate()).padStart(2, "0"));
  const pend = DADOS.vendas.filter(v => !v.conferida);
  const meta = n => R.consultoras.find(x => norm(x.nome) === norm(n)) || {};
  let h = '<div class="mv sp">';
  // 1. previsão da meta da equipe
  const tom = pctEq === null ? "" : pctEq >= 1 ? "ok" : esperado !== null && pctEq < esperado * 0.85 ? "at" : "ok";
  h += '<section class="mv-hero ' + tom + '"><div class="mv-hero-tx"><span class="mv-ola">Previsão da meta da equipe · ' + esc(nomeMes(MES)) + '</span>'
    + (metaEq ? '<h2>' + (proj !== null ? 'No ritmo atual, o time fecha em <b>' + R$(proj) + '</b>' : 'O time vendeu <b>' + R$(T.consultoras) + '</b>') + '</h2><p>' + (proj !== null ? Math.round(proj / metaEq * 100) + '% da meta de ' + R$(metaEq) + (metaEq > T.consultoras ? ' · faltam ' + R$(metaEq - T.consultoras) + (restam ? ' (≈ ' + R$((metaEq - T.consultoras) / restam) + ' por dia)' : '') : ' · meta batida 🎉') : '') + '</p>'
      + '<div class="mv-barra"><i style="width:' + Math.min(100, pctEq * 100) + '%"></i>' + (esperado !== null ? '<em style="left:' + Math.min(100, esperado * 100) + '%"></em>' : '') + '</div><div class="mv-barra-leg"><span><b>' + R$(T.consultoras) + '</b> conferido</span><span>meta <b>' + R$(metaEq) + '</b></span></div>'
      : '<h2>Sem meta da equipe cadastrada</h2><p>Cadastre as metas em Gestão comercial › Metas e comissão.</p>')
    + '</div>' + (metaEq ? '<div class="mv-anel-w">' + anel(pctEq) + '<div class="mv-anel-n"><b>' + Math.round(pctEq * 100) + '%</b><span>da meta</span></div></div>' : '') + '</section>';
  // 2. números do dia
  const lh = S.leads_hoje || 0, lo = S.leads_ontem_ate_agora || 0, var_ = lo ? (lh - lo) / lo : null;
  h += '<div class="mv-quick">' + [
    ["Leads hoje", num(lh), var_ === null ? "" : (var_ >= 0 ? "▲ " : "▼ ") + Math.abs(Math.round(var_ * 100)) + "% vs ontem no mesmo horário", "var(--dado-1)"],
    ["Média de leads/dia (7 dias)", String(S.leads_media_7d || 0).replace(".", ","), "para comparar com hoje", "var(--dado-3)"],
    ["Vendas lançadas hoje", num(vendasHoje.length), R$(C.soma(vendasHoje)), "var(--dado-5)"],
    ["Pagamento e contrato em andamento", num((S.andamento || []).length), "negócios a caminho do ganho", "var(--dado-2)"],
    ["Vendas a conferir", num(pend.length), R$(C.soma(pend)), "var(--dado-4)"]].map(([n, v, sub, cor]) => '<div class="mv-q" style="--q:' + cor + '"><span>' + esc(n) + '</span><b>' + v + '</b><small>' + esc(sub) + '</small></div>').join("") + '</div>';

  if(TRANSF.length) h += avisoTransf(TRANSF);
  // 3. ações sugeridas
  const acoes = [];
  const add = (nivel, txt, onde) => acoes.push({nivel, txt, onde});
  if(metaEq && proj !== null && proj < metaEq) add(proj < metaEq * 0.85 ? "mau" : "at", 'No ritmo atual o time fecha em <b>' + Math.round(proj / metaEq * 100) + '%</b> da meta. Faltam <b>' + R$(metaEq - T.consultoras) + '</b>: alinhe com o time uma meta diária de <b>' + R$((metaEq - T.consultoras) / restam) + '</b> e priorize os negócios em Negociação e Fechamento.');
  cs.forEach(c => { const m = meta(c.curto); if(m.meta && esperado !== null){ const p = m.realizado / m.meta; if(p < esperado * 0.8) add("at", '<b>' + esc(c.curto) + '</b> está em <b>' + Math.round(p * 100) + '%</b> da meta (o esperado hoje é ' + Math.round(esperado * 100) + '%). Vale uma conversa individual e revisar a carteira dela.'); } });
  cs.filter(c => c.posse_vencendo >= 10).forEach(c => add("at", '<b>' + esc(c.curto) + '</b> tem <b>' + c.posse_vencendo + '</b> negócios perto de vencer o prazo de posse: priorizar contato hoje.'));
  cs.filter(c => c.abertos && c.sem_atividade_7d / c.abertos > 0.5).forEach(c => add("info", '<b>' + esc(c.curto) + '</b> tem <b>' + c.sem_atividade_7d + '</b> de ' + c.abertos + ' negócios abertos sem atividade há mais de 7 dias: fazer uma limpeza (registrar atividade ou marcar como perdido).'));
  const mediaPerd = cs.reduce((t, c) => t + c.mes_perdidos, 0) / (cs.length || 1);
  cs.filter(c => mediaPerd > 20 && c.mes_perdidos < mediaPerd * 0.2).forEach(c => add("info", '<b>' + esc(c.curto) + '</b> marcou só <b>' + c.mes_perdidos + '</b> negócios perdidos no mês (média do time: ' + Math.round(mediaPerd) + '). Pode estar acumulando negócios parados no funil.'));
  const pos = cs.map(c => c.mes_leads_pos), mediaPos = pos.reduce((a, b) => a + b, 0) / (pos.length || 1);
  if(cs.length > 1 && mediaPos && (Math.max(...pos) - Math.min(...pos)) / mediaPos > 0.15){ const mx = cs.reduce((a, b) => a.mes_leads_pos >= b.mes_leads_pos ? a : b), mn = cs.reduce((a, b) => a.mes_leads_pos <= b.mes_leads_pos ? a : b); add("info", 'Leads de Pós no mês desiguais: <b>' + esc(mx.curto) + '</b> recebeu ' + mx.mes_leads_pos + ' e <b>' + esc(mn.curto) + '</b> ' + mn.mes_leads_pos + '. Confira folgas e status no bot (Consultoras no bot).'); }
  const conv = cs.map(c => c.mes_leads ? c.mes_ganhos / c.mes_leads : 0), mConv = conv.reduce((a, b) => a + b, 0) / (conv.length || 1);
  cs.forEach((c, i) => { if(mConv && c.mes_leads >= 30 && conv[i] < mConv * 0.6) add("info", 'Conversão de <b>' + esc(c.curto) + '</b> abaixo do time (' + (conv[i] * 100).toFixed(1).replace(".", ",") + '% vs ' + (mConv * 100).toFixed(1).replace(".", ",") + '%): acompanhar abordagens e follow-ups.'); });
  const hora = agora.getHours(), util = agora.getDay() > 0 && agora.getDay() < 6 && hora >= 8 && hora < 18;
  if(util) cs.filter(c => c.central === "OFFLINE" && !c.folga).forEach(c => add("mau", '<b>' + esc(c.curto) + '</b> está <b>OFFLINE</b> no bot da Central em horário comercial, sem folga registrada.'));
  if(lo >= 10 && var_ !== null && var_ < -0.3) add("at", 'Os leads de hoje estão <b>' + Math.abs(Math.round(var_ * 100)) + '% abaixo</b> de ontem no mesmo horário. Vale avisar o Marketing.');
  const and_ = S.andamento || [], dias = d => d ? (Date.now() - new Date(d)) / 864e5 : 0;
  const linkVelho = and_.filter(n => n.stage_id === 99 && dias(n.desde) > 2), contVelho = and_.filter(n => n.stage_id === 101 && dias(n.desde) > 2 && n.contrato !== "Assinado");
  if(linkVelho.length) add("at", '<b>' + linkVelho.length + '</b> ' + (linkVelho.length === 1 ? 'negócio' : 'negócios') + ' em Link de pagamento há mais de 2 dias: cobrar retorno do cliente.');
  if(contVelho.length) add("at", '<b>' + contVelho.length + '</b> ' + (contVelho.length === 1 ? 'contrato enviado' : 'contratos enviados') + ' há mais de 2 dias sem assinatura: lembrar o cliente.');
  if(pend.length) add("info", '<b>' + pend.length + '</b> vendas aguardando conferência (' + R$(C.soma(pend)) + '). Elas só contam na meta depois de conferidas.', "conferir");
  const ordem = {mau: 0, at: 1, info: 2};
  acoes.sort((a, b) => ordem[a.nivel] - ordem[b.nivel]);
  h += '<h2 class="sec">💡 Ações sugeridas para hoje</h2>' + (acoes.length ? '<div class="sp-acoes">' + acoes.map(a => '<div class="sp-acao ' + a.nivel + '"><span class="sp-acao-i">' + icMv(a.nivel === "info" ? "ok" : a.nivel) + '</span><p>' + a.txt + (a.onde ? ' <a href="#' + a.onde + '">Abrir</a>' : '') + '</p></div>').join("") + '</div>' : '<div class="mv-vazio">Nada pedindo atenção agora. 👏</div>');

  // 4. leads do dia
  const hh = S.hoje_hora || [], horas = []; for(let i = 7; i <= Math.max(19, ...hh.map(x => x[0])); i++){ const x = hh.find(y => y[0] === i); horas.push([i + "h", x ? x[1] : 0]); }
  h += '<h2 class="sec">Leads de hoje</h2><div class="mv-duas"><section class="mv-card"><header><h3>Origem</h3><span class="hint">' + (S.hoje_bot || []).map(b => esc({central: "Central", disparos: "Disparos", meta: "Meta"}[b[0]] || b[0]) + ' ' + b[1]).join(" · ") + '</span></header>' + ((S.hoje_origem || []).length ? donut((S.hoje_origem || []).slice(0, 7).concat((S.hoje_origem || []).length > 7 ? [["Outras", (S.hoje_origem || []).slice(7).reduce((t, x) => t + x[1], 0)]] : [])) : '<div class="mv-vazio">Nenhum lead hoje ainda.</div>') + '</section>'
    + '<section class="mv-card"><header><h3>Por hora e por consultora</h3></header>' + barrasV(horas) + '<div class="sp-chips">' + (S.hoje_consultora || []).map(c => '<span>' + esc(c[0]) + ' <b>' + c[1] + '</b></span>').join("") + '</div>'
    + '<h4 class="sp-h4">Produtos mais procurados</h4>' + barrasH((S.hoje_produto || []).slice(0, 6).map(x => [x[0], x[1], ""]), Math.max(1, ...(S.hoje_produto || []).map(x => x[1])), num) + '</section></div>';

  // 5. time
  h += '<h2 class="sec">Time</h2><div class="sp-time">' + cs.map(c => {
    const m = meta(c.curto), p = m.meta ? m.realizado / m.meta : null, cv = c.mes_leads ? c.mes_ganhos / c.mes_leads : null;
    const st = c.folga ? ["at", "Folga até " + fd(c.folga)] : c.central === "ONLINE" ? ["ok", "Online"] : ["mau", "Offline"];
    const fun = c.funil || {}, etapas = ["Novos leads", "FUP", "Apresentação", "Negociação", "Fechamento", "Link de pagamento", "Pagamento confirmado", "Contrato"], totF = etapas.reduce((t, e) => t + (fun[e] || 0), 0) || 1;
    return '<div class="sp-cons"><div class="sp-cons-top"><span class="sp-av">' + esc(c.curto[0]) + '</span><div><b>' + esc(c.nome) + '</b><span class="sp-st ' + st[0] + '"><i></i>' + esc(st[1]) + (c.disparos && c.disparos !== c.central ? ' · Disparos ' + esc(c.disparos.toLowerCase()) : '') + '</span></div>'
      + (p !== null ? '<span class="sp-pct ' + (esperado !== null && p < esperado * 0.8 ? "at" : "ok") + '">' + Math.round(p * 100) + '%<small>da meta</small></span>' : '') + '</div>'
      + (p !== null ? '<div class="mv-barra fina"><i style="width:' + Math.min(100, p * 100) + '%"></i>' + (esperado !== null ? '<em style="left:' + esperado * 100 + '%"></em>' : '') + '</div>' : '')
      + '<div class="sp-nums"><div><b>' + R$(m.realizado || 0) + '</b><small>vendido</small></div><div><b>' + c.leads_hoje + '</b><small>leads hoje</small></div><div><b>' + c.mes_leads + '</b><small>leads no mês</small></div><div><b>' + (cv === null ? "—" : (cv * 100).toFixed(1).replace(".", ",") + "%") + '</b><small>conversão</small></div></div>'
      + '<div class="sp-funil" title="Negócios abertos por etapa">' + etapas.filter(e => fun[e]).map((e, i) => '<i style="width:' + (fun[e] / totF * 100) + '%;background:' + CORES_MV[i % CORES_MV.length] + '" title="' + esc(e + ": " + fun[e]) + '"></i>').join("") + '</div><small class="hint">' + c.abertos + ' negócios abertos · ' + c.mes_ganhos + ' ganhos e ' + c.mes_perdidos + ' perdidos no mês</small>'
      + '<div class="sp-alerta">' + (c.posse_vencendo ? '<span class="at">' + c.posse_vencendo + ' perto de vencer a posse</span>' : '') + (c.sem_atividade_7d ? '<span>' + c.sem_atividade_7d + ' sem atividade há 7+ dias</span>' : '') + '</div>'
      + '<button class="chip" type="button" data-ver-cons="' + esc(c.email) + '">Ver o painel dela</button></div>'; }).join("") + '</div>';

  // 6. distribuição mensal
  const gr = ["pos", "ftcc", "fte", "ead", "wainer_play", "raciocinio", "eventos", "desconhecido"];
  const maxL = Math.max(1, ...cs.map(c => c.mes_leads)), media = cs.reduce((t, c) => t + c.mes_leads, 0) / (cs.length || 1);
  h += '<h2 class="sec">Distribuição dos leads no mês</h2><section class="mv-card"><div class="sp-dist">' + cs.map(c => '<div class="sp-dist-l"><span>' + esc(c.curto) + '</span><div class="sp-dist-b">' + gr.filter(g => (c.mes_por_grupo || {})[g]).map((g, i) => '<i style="width:' + (c.mes_por_grupo[g] / maxL * 100) + '%;background:' + GRUPO_COR[g] + '" title="' + esc((GRUPO_NOME[g] || g) + ": " + c.mes_por_grupo[g]) + '"></i>').join("") + '<em style="left:' + (media / maxL * 100) + '%" title="Média do time"></em></div><b>' + c.mes_leads + '</b><small class="' + (Math.abs(c.mes_leads - media) / (media || 1) > 0.15 ? "at-t" : "hint") + '">' + (c.mes_leads >= media ? "+" : "") + Math.round(c.mes_leads - media) + ' vs média</small></div>').join("") + '</div>'
    + '<div class="sp-leg-h">' + gr.filter(g => cs.some(c => (c.mes_por_grupo || {})[g])).map(g => '<span><i style="background:' + GRUPO_COR[g] + '"></i>' + esc(GRUPO_NOME[g] || g) + '</span>').join("") + '<span><i class="linha"></i>média do time</span></div>'
    + '<h4 class="sp-h4">Leads por dia no mês</h4>' + barrasV((S.mes_leads_dia || []).map(x => [String(+String(x[0]).slice(8, 10)), x[1]]), "var(--dado-3)") + '</section>';

  // 7. pagamentos e contratos em andamento
  h += '<h2 class="sec">Pagamentos e contratos em andamento</h2>' + (and_.length ? '<section class="mv-card">' + and_.map(n => '<a class="mv-item" href="' + PIPE(n.id) + '" target="_blank" rel="noopener"><span class="mv-cd ' + (dias(n.desde) > 2 ? "mau" : "at") + '">' + Math.floor(dias(n.desde)) + ' d</span><span class="mv-it"><b>' + esc(n.pessoa || n.titulo) + ' <span class="hint">· ' + esc(n.consultora || "") + '</span></b><small>' + esc(n.titulo || "") + (n.cobranca ? ' · cobrança: ' + esc(String(n.cobranca).replace(/_/g, " ")) : '') + (n.contrato ? ' · contrato ' + esc(n.contrato).toLowerCase() : '') + '</small><div class="mv-passos">' + ETAPAS_MV.map(([a, b, rot], i) => { const at = ETAPAS_MV.findIndex(e => e[0] === n.stage_id); return '<span class="' + (i < at ? "feito" : i === at ? "agora" : "") + '">' + rot + '</span>'; }).join("") + '</div></span><span class="mv-seta">↗</span></a>').join("") + '</section>'
    : '<div class="mv-vazio">Nenhum negócio em Link de pagamento, Pagamento confirmado ou Contrato agora.</div>');

  // 8. funil do time
  const ft = (S.funil_total || []).filter(x => x[2] <= 8);
  if(ft.length){ const mx = Math.max(...ft.map(x => x[1])); h += '<h2 class="sec">Funil do time (negócios abertos)</h2><section class="mv-card sp-funil-t">' + ft.map((x, i) => '<div><span>' + esc(x[0]) + '</span><i style="width:' + Math.max(2, x[1] / mx * 100) + '%;background:' + CORES_MV[i % CORES_MV.length] + '"></i><b>' + num(x[1]) + '</b></div>').join("") + '</section>'; }
  h += '<p class="nota">Leads: entradas do bot (Central e Disparos) e formulários da Meta. Distribuição e funil: negócios do funil comercial no Pipedrive, pela dona atual. Meta e vendido: vendas do Pipedrive conferidas pelo supervisor. Atualiza ao abrir a tela (e a cada 5 minutos).</p>';
  return h + '</div>';
}
document.addEventListener("click", e => { const b = e.target.closest("[data-ver-cons]"); if(b){ CONS_SEL = b.dataset.verCons; location.hash = "#minhas"; } });

function telaLista(conferir){
  const vs = DADOS.vendas;
  const uni = k => [...new Set(vs.map(v => v[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const sel = (k, rot, vals) => '<select class="sel" data-f="' + k + '"><option value="">' + rot + ': todos</option>' + vals.map(v => '<option' + (st.f[k] === v ? " selected" : "") + '>' + esc(v) + '</option>').join("") + '</select>';
  const l = vs.filter(v => (!st.f.grupo || v.grupo === st.f.grupo) && (!st.f.canal || v.canal === st.f.canal) && (!st.f.consultora || v.consultora === st.f.consultora)
    && (!st.so || (st.so === "pendentes" ? !v.conferida : v.conferida)) && (!st.q || norm([v.aluno, v.curso, v.origem, v.consultora, v.email, v.telefone].join(" ")).includes(norm(st.q))))
    .sort((a, b) => String(b.dia || "").localeCompare(String(a.dia || "")));
  const pend = vs.filter(v => !v.conferida);
  let h = '<div class="bar"><input type="search" id="q" placeholder="Buscar aluno, curso, origem" value="' + esc(st.q) + '">' + sel("grupo", "Produto", uni("grupo")) + sel("canal", "Canal", uni("canal")) + sel("consultora", "Consultora", uni("consultora"))
    + '<button class="chip" type="button" data-so="pendentes" aria-pressed="' + (st.so === "pendentes") + '">A conferir (' + pend.length + ')</button><button class="chip" type="button" data-so="conferidas" aria-pressed="' + (st.so === "conferidas") + '">Conferidas</button>'
    + '<span class="hint">' + l.length + ' vendas · ' + R$2(C.soma(l)) + '</span></div>';
  h += tabela([
    ["Conferida", v => '<input type="checkbox" class="chk-conf" data-conf="' + esc(v.id) + '"' + (v.conferida ? " checked" : "") + (conferir && PODE_CONF ? "" : " disabled") + ' title="' + (v.conferida_no_portal ? "Conferida no CORA Wainer por " + esc(v.conferida_por || "") : "Caixinha da planilha") + '">' + (v.conferida_no_portal ? ' <span class="tag-portal">portal</span>' : '')],
    ["Data", v => fd(v.dia)], ["Aluno", v => '<b>' + esc(v.aluno || "") + '</b>' + (v.telefone ? '<div class="hint">' + esc(v.telefone) + '</div>' : '')],
    ["Produto", v => esc(v.grupo) + (v.curso && v.curso !== v.grupo ? '<div class="hint">' + esc(v.curso) + '</div>' : '')], ["Canal", v => esc(v.canal)], ["Consultora", v => esc(v.consultora || "—")],
    ["Valor", v => '<b>' + R$2(v.valor) + '</b>' + (v.parcelas ? '<div class="hint">' + esc(v.parcelas) + 'x' + (v.valor_parcela ? ' de ' + R$2(v.valor_parcela) : '') + '</div>' : ''), 1],
    ["Pagamento", v => esc(v.forma || v.canal_venda || "")], ["Origem", v => esc(v.origem || "")]], l.map(v => Object.assign({_attr: ' data-venda="' + esc(v.id) + '"', _cls: "lin"}, v)));
  h += '<p class="nota">' + (!conferir ? "Para marcar a conferência, use Gestão comercial › Conferência das vendas." : PODE_CONF ? "Marque ou desmarque a conferência aqui: a conferência fica registrada no CORA Wainer com quem marcou e quando." : "Só quem tem a permissão “Conferir vendas” pode marcar a conferência.") + ' Clique na linha para ver todos os dados da venda.</p>';
  return h;
}

const TIPOS_PLAN = {consultora: "Meta individual (R$)", inscricoes_pos: "Inscrições na Pós", marketing: "Marketing / site (R$)", evento_inscricoes: "Inscrições em eventos"};
const GRUPOS_BASE = ["Pós-Graduação", "Formação em TCC", "Formação em TE", "EAD", "Wainer Play", "Raciocínio Clínico", "Jornada Acadêmica"];
const valorMeta = (d, v) => d.medida === "quantidade" ? num(v) : R$2(v);
function telaMetas(){
  const R = DADOS.R, defs = R.metasDef, prods = CAD.produtos, cons = CAD.consultores;
  const acoes = (tipo, id) => PODE_METAS ? '<button class="chip" type="button" data-editar="' + tipo + '" data-id="' + id + '">Editar</button> <button class="chip" type="button" data-excluir="' + tipo + '" data-id="' + id + '">' + (tipo === "meta" ? "Excluir" : "Desativar") + '</button>' : '';
  let h = '<div class="bar">' + (PODE_METAS ? '<button class="btn primary" type="button" data-nova="meta">+ Nova meta</button><button class="btn" type="button" data-copiar="1">Copiar metas do mês anterior</button>' : '')
    + '<span class="hint">' + (PODE_METAS ? "Crie metas para uma consultora ou para a equipe toda, de um produto ou de todos, em valor (R$) ou em número de vendas." : "Só quem tem a permissão “Cadastrar metas” pode alterar.") + '</span></div>';
  h += '<h2 class="sec">Metas cadastradas no CORA Wainer · ' + esc(nomeMes(MES)) + '</h2>' + tabela([
    ["Meta", d => '<b>' + esc(d.nome) + '</b>'], ["Para", d => esc(d.consultor || "Toda a equipe")], ["Produto", d => esc(d.produto ? d.produto.nome : "Todos os produtos")], ["Canal", d => esc({Todos: "Consultoras e site", Consultora: "Consultoras", Site: "Site"}[d.canal] || d.canal)],
    ["Meta", d => valorMeta(d, d.meta), 1], ["Realizado", d => '<b>' + valorMeta(d, d.realizado) + '</b>', 1],
    ["Atingido", d => '<span class="' + (d.pct >= 1 ? "ok-t" : "") + '">' + (d.pct === null ? "—" : Math.round(d.pct * 100) + "%") + '</span>' + barra(d.realizado, Number(d.meta), R.ritmo), 1], ["Falta", d => valorMeta(d, d.falta), 1], ["", d => acoes("meta", d.id)]], defs);
  h += '<p class="nota">Metas do CORA Wainer valem por cima das do Quadro virtual quando são do mesmo tipo: meta individual (consultora, todos os produtos, em R$), inscrições na Pós (consultora, Instituto de Pós-Graduação, nº de vendas), marketing (equipe, produto, canal Site, em R$) e inscrições em eventos (equipe, produto, Site, nº de vendas).</p>';
  const usado = {}; ["consultora", "inscricoes_pos", "marketing", "evento_inscricoes"].forEach(t => DADOS.metas.filter(m => m.tipo === t).forEach(m => { usado[t + m.chave] = R.metaDe(t, m.chave) !== Number(m.meta); }));
  h += '<h2 class="sec">Metas da planilha (Quadro virtual)</h2>' + tabela([["Tipo", m => esc(TIPOS_PLAN[m.tipo] || m.tipo)], ["Para", m => '<b>' + esc(m.chave) + '</b>'], ["Meta", m => /inscri/.test(m.tipo) ? num(m.meta) : R$2(m.meta), 1],
    ["", m => usado[m.tipo + m.chave] ? '<span class="pill a">substituída por meta do CORA Wainer</span>' : (PODE_METAS ? '<button class="chip" type="button" data-ajustar="' + esc(m.tipo) + '" data-chave="' + esc(m.chave) + '" data-meta="' + esc(m.meta) + '">Ajustar no CORA Wainer</button>' : '')]],
    DADOS.metas.slice().sort((a, b) => a.tipo.localeCompare(b.tipo)));
  h += '<h2 class="sec">Consultores</h2>' + (PODE_METAS ? '<div class="bar"><button class="btn" type="button" data-nova="consultor">+ Novo consultor</button><span class="hint">O nome tem que ser igual ao da coluna “Consultor(a)” da planilha (só o primeiro nome).</span></div>' : '')
    + tabela([["Nome na planilha", c => '<b>' + esc(c.nome) + '</b>'], ["Nome completo", c => esc(c.nome_completo || "")], ["Situação", c => c.ativo ? '<span class="pill v">Ativo</span>' : '<span class="pill">Inativo</span>'], ["", c => acoes("consultor", c.id)]], cons);
  h += '<h2 class="sec">Produtos</h2>' + (PODE_METAS ? '<div class="bar"><button class="btn" type="button" data-nova="produto">+ Novo produto</button><span class="hint">Um produto junta as vendas de uma aba da planilha; dá para filtrar por um curso específico (ex.: só a Pós em TCC, ou um EAD).</span></div>' : '')
    + tabela([["Produto", p => '<b>' + esc(p.nome) + '</b>'], ["Vendas da planilha", p => esc(p.grupo)], ["Só cursos que contêm", p => esc(p.curso_contem || "—")], ["Canal padrão", p => esc(p.canal)], ["Situação", p => p.ativo ? '<span class="pill v">Ativo</span>' : '<span class="pill">Inativo</span>'], ["", p => acoes("produto", p.id)]], prods);
  return h;
}
function opcoes(lista, atual, vazio){ return (vazio ? '<option value="">' + esc(vazio) + '</option>' : '') + lista.map(([v, t]) => '<option value="' + esc(v) + '"' + (String(v) === String(atual ?? "") ? " selected" : "") + '>' + esc(t) + '</option>').join(""); }
function formulario(tipo, d){
  d = d || {};
  let corpo = "";
  if(tipo === "meta"){
    corpo = '<label>Nome da meta<input name="nome" value="' + esc(d.nome || "") + '" placeholder="Ex.: Meta individual, Pós em TCC da Gabrielle, EAD no site"></label>'
      + '<div class="dois-c"><label>Para quem<select name="consultor">' + opcoes(CAD.consultores.filter(c => c.ativo || c.nome === d.consultor).map(c => [c.nome, c.nome_completo || c.nome]), d.consultor, "Toda a equipe") + '</select></label>'
      + '<label>Produto<select name="produto_id">' + opcoes(CAD.produtos.filter(p => p.ativo || String(p.id) === String(d.produto_id)).map(p => [p.id, p.nome]), d.produto_id, "Todos os produtos") + '</select></label></div>'
      + '<div class="dois-c"><label>Canal<select name="canal">' + opcoes([["Todos", "Consultoras e site"], ["Consultora", "Só consultoras"], ["Site", "Só site"]], d.canal || "Todos") + '</select></label>'
      + '<label>Medida<select name="medida">' + opcoes([["valor", "Valor vendido (R$)"], ["quantidade", "Número de vendas / inscrições"]], d.medida || "valor") + '</select></label></div>'
      + '<label>Meta para ' + esc(nomeMes(MES)) + '<input name="meta" inputmode="decimal" required value="' + esc(d.meta ? String(d.meta).replace(".", ",") : "") + '" placeholder="Ex.: 168000 ou 35"></label>';
  } else if(tipo === "consultor"){
    corpo = '<label>Nome como aparece na planilha<input name="nome" required value="' + esc(d.nome || "") + '" placeholder="Ex.: Gabrielle"></label><label>Nome completo<input name="nome_completo" value="' + esc(d.nome_completo || "") + '"></label>'
      + '<label class="chk"><input type="checkbox" name="ativo"' + (d.ativo === false ? "" : " checked") + '> Ativo (aparece nas metas e no resumo)</label>';
  } else {
    const grupos = [...new Set(GRUPOS_BASE.concat(CAD.produtos.map(p => p.grupo), DADOS.vendas.map(v => v.grupo)))].filter(Boolean);
    corpo = '<label>Nome do produto<input name="nome" required value="' + esc(d.nome || "") + '" placeholder="Ex.: Pós em TCC, EAD Dialética"></label>'
      + '<div class="dois-c"><label>Vendas da planilha (aba)<select name="grupo" required>' + opcoes(grupos.map(g => [g, g]), d.grupo) + '</select></label>'
      + '<label>Canal padrão<select name="canal">' + opcoes([["Todos", "Consultoras e site"], ["Consultora", "Consultoras"], ["Site", "Site"]], d.canal || "Todos") + '</select></label></div>'
      + '<label>Só cursos que contêm (opcional)<input name="curso_contem" value="' + esc(d.curso_contem || "") + '" placeholder="Ex.: Pós em TCC, Dialética"></label>'
      + '<label class="chk"><input type="checkbox" name="ativo"' + (d.ativo === false ? "" : " checked") + '> Ativo</label>';
  }
  const tit = {meta: d.id ? "Editar meta" : "Nova meta", consultor: d.id ? "Editar consultor" : "Novo consultor", produto: d.id ? "Editar produto" : "Novo produto"}[tipo];
  $("dlg").innerHTML = '<form class="dlg form-v" id="f-cad"><h2>' + tit + '</h2>' + corpo + '<p class="msg-err" id="f-erro" hidden></p><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px"><button class="btn" type="button" data-fechar="1">Cancelar</button><button class="btn primary" type="submit">Salvar</button></div></form>';
  $("dlg").showModal();
  $("f-cad").onsubmit = async e => {
    e.preventDefault(); const f = e.target, el = f.elements, b = f.querySelector("[type=submit]"); b.disabled = true;
    const p = {id: d.id || null};
    if(tipo === "meta") Object.assign(p, {mes: MES, nome: el.nome.value, consultor: el.consultor.value, produto_id: el.produto_id.value, canal: el.canal.value, medida: el.medida.value, meta: String(el.meta.value).replace(/[^0-9,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")});
    else if(tipo === "consultor") Object.assign(p, {nome: el.nome.value, nome_completo: el.nome_completo.value, ativo: el.ativo.checked});
    else Object.assign(p, {nome: el.nome.value, grupo: el.grupo.value, canal: el.canal.value, curso_contem: el.curso_contem.value, ativo: el.ativo.checked});
    if(tipo === "meta" && !p.nome.trim()){ const c = p.consultor || "Equipe", pr = CAD.produtos.find(x => String(x.id) === String(p.produto_id)); p.nome = (pr ? pr.nome : "Faturamento") + " · " + c; }
    const {error} = await sb.rpc("vendas_cadastro_salvar", {p_tipo: tipo, p});
    if(error){ const m = $("f-erro"); m.hidden = false; m.textContent = "Não consegui salvar: " + error.message; b.disabled = false; return; }
    $("dlg").close(); await render(true);
  };
}

const PLUGA = [
  {nome: "Planilha de vendas - Instituto", filtro: "Negócio ganho com “Instituto” no título", aba: "Instituto de Pós-Graduação", passos: "Pipedrive → formata a data do ganho → Python (padroniza curso, valores e consultora) → insere linha", campos: "Ganho em, aluno, telefone, valor, matrícula, parcelas, valor da parcela, forma de pagamento, curso, consultora, origem do lead, data de criação, tempo de venda", status: "Ativa, com falha recente"},
  {nome: "Planilha de vendas - Formação em TE", filtro: "Negócio ganho com “Formação em TE” no título", aba: "Formação em TE", passos: "Igual à do Instituto", campos: "Ganho em, aluno, telefone, valor, matrícula, parcelas, valor da parcela, forma, consultora, origem", status: "Ativa, mas grava na planilha Vendas Outubro 2026"},
  {nome: "Planilha de vendas - EAD Site", filtro: "“EAD” no título e funil VENDAS SITE", aba: "EAD - SITE", passos: "Pipedrive → formata a data → insere linha", campos: "Ganho em, pessoa, curso (título do negócio), valor", status: "Ativa"},
  {nome: "Planilha de vendas - Formação em TCC Site", filtro: "“Formação em TCC” no título e funil VENDAS SITE", aba: "Formação em TCC - SITE", passos: "Pipedrive → formata a data → insere linha", campos: "Ganho em, pessoa, valor", status: "Ativa"},
  {nome: "Planilha de vendas - Wainer Play Site", filtro: "“Wainer Play” no título e funil VENDAS SITE", aba: "Wainer Play - SITE", passos: "Pipedrive → formata a data → insere linha", campos: "Ganho em, pessoa, valor", status: "Ativa"},
  {nome: "Planilha de vendas - Jornada Acadêmica Site", filtro: "Jornada no título e funil VENDAS SITE", aba: "Jornada Acadêmica - SITE", passos: "Pipedrive → formata a data → insere linha", campos: "Ganho em, pessoa, valor", status: "Ativa (a aba não existe na planilha de dezembro)"},
  {nome: "Planilha de vendas - Workshop Ida e Joan Site", filtro: "“Ida e Joan” no título e funil VENDAS SITE", aba: "Workshop Ida e Joan - SITE", passos: "Pipedrive → formata a data → insere linha", campos: "Ganho em, pessoa, curso, valor", status: "Ativa"}
];
function telaAutomacoes(){
  const s = SYNC.find(x => x.mes === MES);
  let h = '<h2 class="sec" style="margin-top:0">Como os dados chegam hoje</h2><p class="nota" style="margin-top:0">Desde 18/12/2026 as vendas vêm do Pipedrive (o n8n lê os ganhos a cada 2 minutos); ninguém precisa preencher planilha. Até 31/12 a Pluga continua escrevendo na planilha “Vendas &lt;mês&gt; &lt;ano&gt;” e o n8n copia essa planilha como backup, comparada em Gestão comercial › Pipedrive × planilha. Em 2/1/2027 as automações da Pluga são desligadas. '
    + (s ? 'Planilha deste mês: <b>' + esc(s.planilha_nome || "") + '</b>, ' + num(s.linhas) + ' vendas, lida em ' + new Date(s.lido_em).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}) + '.' : 'Este mês ainda não foi lido.') + '</p>'
    + '<p class="nota">As abas das consultoras de EAD, Formação em TCC, Wainer Play e Raciocínio Clínico não têm automação: são preenchidas à mão na planilha.</p>'
    + '<h2 class="sec">Automações da Pluga que escrevem na planilha (pasta “Planilha de vendas”)</h2><div class="flux">'
    + PLUGA.map(p => '<div class="f"><h3>' + esc(p.nome) + ' <span class="pill ' + (/falha|outubro|não existe/i.test(p.status) ? "r" : "v") + '">' + esc(p.status) + '</span></h3><p><b>Quando:</b> ' + esc(p.filtro) + '</p><p><b>Aba:</b> ' + esc(p.aba) + '</p><p><b>Passos:</b> ' + esc(p.passos) + '</p><p><b>Colunas:</b> ' + esc(p.campos) + '</p></div>').join("") + '</div>'
    + '<h2 class="sec">Etapa 2: como cada uma deve entrar no CORA Wainer</h2><div class="flux"><div class="f">'
    + '<p>Um fluxo só no n8n substitui as 7 automações: <b>negócio ganho no Pipedrive</b> (webhook) → identifica o produto pelo título (mesma regra do Python da Pluga: Pós em TCC, Contextuais, Processos, Neurociências, Trauma; Formação em TCC; Formação em TE; EAD; Wainer Play; Raciocínio; Jornada; Workshop) → define o canal (funil VENDAS SITE = Site; os outros = Consultora, pelo proprietário) → grava a venda direto no Supabase (<code>vendas</code>, fonte “pipedrive”, com o ID do negócio, sem duplicar se o ganho disparar de novo).</p>'
    + '<p>Campos do negócio usados: título, valor, valor da taxa de matrícula, número de parcelas, valor da parcela, forma de pagamento, origem do lead, proprietário, data de criação, data do ganho, pessoa (nome, telefone, e-mail).</p>'
    + '<p>Durante a transição o fluxo também escreve a linha na planilha do mês (a aba certa, criando a aba se faltar), para a planilha continuar igual. Quando os números baterem por um mês, as automações da Pluga são desligadas e a planilha vira só cópia.</p>'
    + '<p>As vendas lançadas à mão (EAD, FTCC, Wainer Play e Raciocínio das consultoras) passam a vir do mesmo ganho no Pipedrive; a conferência fica no CORA Wainer.</p></div></div>';
  return h;
}

function fichaVenda(id, obj){
  const v = obj || (DADOS && DADOS.vendas.find(x => x.id === id)); if(!v) return;
  const campos = [["Data", fd(v.dia)], ["Aluno", v.aluno], ["Telefone", v.telefone], ["E-mail", v.email], ["Produto", v.grupo], ["Curso", v.curso], ["Canal", v.canal], ["Consultora", v.consultora],
    ["Valor", R$2(v.valor)], ["Matrícula", v.matricula ? R$2(v.matricula) : ""], ["Parcelas", v.parcelas], ["Valor da parcela", v.valor_parcela ? R$2(v.valor_parcela) : ""], ["Forma de pagamento", v.forma],
    ["Canal de venda", v.canal_venda], ["Origem", v.origem], ["Compra / recompra", v.compra], ["Criação do negócio", v.data_criacao], ["Tempo de venda", v.tempo_venda], ["Observações", v.obs],
    ["Conferida", v.conferida ? "Sim" : "Não"], ["Conferência", v.conferida_no_portal ? "No CORA Wainer, por " + (v.conferida_por || "") + " em " + new Date(v.conferida_em).toLocaleString("pt-BR") : (v.fonte === "pipedrive" ? "Aguardando o supervisor" : "Caixinha da planilha")], v.fonte === "pipedrive" ? ["Negócio no Pipedrive", "#" + v.deal_id + " · " + (v.aba || "")] : ["Aba da planilha", v.aba + (v.linha ? " (linha " + v.linha + ")" : "")]];
  $("dlg").innerHTML = '<div class="dlg"><h2>' + esc(v.aluno || "Venda") + '</h2><p class="hint" style="margin:0">' + esc(v.grupo + " · " + R$2(v.valor)) + '</p><dl class="kv">' + campos.filter(([, x]) => x !== null && x !== undefined && String(x).trim() !== "").map(([k, x]) => '<dt>' + esc(k) + '</dt><dd>' + esc(x) + '</dd>').join("") + '</dl><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:18px">' + (v.deal_id ? '<a class="btn" href="https://wainerpsicologiacognitiva.pipedrive.com/deal/' + encodeURIComponent(v.deal_id) + '" target="_blank" rel="noopener">Abrir no Pipedrive</a>' : '') + '<button class="btn primary" type="button" data-fechar="1">Fechar</button></div></div>';
  $("dlg").showModal();
}

/* ---------- roteamento ---------- */
const TELAS = {pipedrive: () => telaPipedrive(), supervisor: () => telaSupervisor(), minhas: () => telaMinhas(), comissao: () => telaComissao(), conferir: () => telaLista(true), painel: () => "", resumo: telaResumo, semana: telaSemana, origem: telaOrigem, performance: telaPerformance, evolucao: telaEvolucao, lista: telaLista, metas: telaMetas, automacoes: telaAutomacoes};
let atual = null;
/* cada aba das vendas pertence a uma página do menu; a pessoa vê a aba se tiver a página (ou só aquela aba) */
const paginaDaAba = id => ({pipedrive: "comercial.pipedrive", metas: "comercial.metas", comissao: "comercial.comissao", supervisor: "comercial.supervisor", minhas: "comercial.consultoras", conferir: "comercial.conferencia", painel: "comercial.painel"})[id] || P.paginaDoSub("vendas/#" + id) || "comercial.vendas";
const abaLiberada = id => !!EU && P.temAba(EU.permissoes, paginaDaAba(id), id);
async function render(recarregar){
  let id = location.hash.replace("#", "") || "painel"; if(!TELAS[id]) id = "painel";
  if(id !== atual){ st.q = ""; st.f = {}; st.so = id === "conferir" ? "pendentes" : ""; }
  atual = id;
  // no Comercial, as telas ficam em duas páginas do menu: Painel de vendas e Vendas do mês (submenus no catálogo do portal.js)
  if(DIR ? (GESTAO.includes(id) && !PODE_GESTAO) : !abaLiberada(id)){ const ok = DIR ? "resumo" : (MENU.find(([k]) => abaLiberada(k)) || ["resumo"])[0]; history.replaceState(null, "", "#" + ok); id = ok; }
  const pgId = paginaDaAba(id), pg = P.paginaPorId(pgId) || {nome: "Vendas do mês"};
  const nav = DIR ? {base: "../", eu: EU, setor: "diretoria", pagina: "diretoria.vendas", sub: MENU.filter(([k]) => PODE_GESTAO || !GESTAO.includes(k)).map(([k, n, g]) => ({nome: n, grupo: g, href: "#" + k, atual: k === id}))}
    : {base: "../", eu: EU, setor: "comercial", pagina: pgId, sub: P.subsDe(pgId, "../", "vendas/#" + id).map(x => Object.assign(x, {href: x.href.replace(/^\.\.\/vendas\/(?=#)/, "")}))};
  if(!shellFeito){ P.shell(nav); shellFeito = true; } else P.shellAtualizar(nav);
  const nome = MENU.find(x => x[0] === id)[1]; document.title = nome + " · Vendas · CORA Wainer";
  const meses = [...new Set(SYNC.map(s => s.mes).concat([mesAtual()]))].sort().reverse();
  const m = $("main");
  const pos = $("q") ? $("q").selectionStart : null, tinhaFoco = document.activeElement && document.activeElement.id === "q";
  const s = SYNC.find(x => x.mes === MES);
  m.innerHTML = '<nav class="crumbs"><a href="../">Início</a><span>›</span><a href="../#comercial">Comercial</a><span>›</span><span>' + esc(DIR ? "Vendas do mês" : pg.nome) + '</span></nav>'
    + '<div class="topo"><h1>' + esc(nome) + '</h1><div class="mesbox"><button type="button" data-mes="-1" aria-label="Mês anterior">‹</button><select class="sel" id="sel-mes">' + meses.map(x => '<option value="' + x + '"' + (x === MES ? " selected" : "") + '>' + nomeMes(x) + '</option>').join("") + '</select><button type="button" data-mes="1" aria-label="Próximo mês">›</button></div></div>'
    + '<div class="sync">' + (fontePd(MES) ? 'Fonte: <b>Pipedrive</b> (ganhos lidos a cada 2 minutos)' + (s && MES <= "2026-12" ? ' · planilha <b>' + esc(s.planilha_nome || "") + '</b> como backup até 31/12' : '') : s ? 'Planilha <b>' + esc(s.planilha_nome || "") + '</b> · atualizada ' + new Date(s.lido_em).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}) + (s.erro ? ' · <span class="mau-t">' + esc(s.erro) + '</span>' : '') : 'A planilha deste mês ainda não foi lida pelo n8n.') + '</div><div id="corpo"><p class="hint">Carregando…</p></div>';
  if(id === "painel"){
    m.querySelector(".mesbox").style.display = "none";
    $("corpo").previousElementSibling.textContent = "Todas as vendas (Pipedrive desde dezembro/2026; planilhas nos meses anteriores), com filtros de período, responsável, categoria e conferência.";
    try{ await PV.carregar(sb, recarregar); PV.render($("corpo"), {esc}); TRANSF = await transferenciasDoMes(mesAtual()); if(TRANSF.length) $("corpo").insertAdjacentHTML("afterbegin", avisoTransf(TRANSF)); }catch(e){ $("corpo").innerHTML = '<div class="empty">Não consegui carregar: ' + esc(e.message || e) + '</div>'; }
  } else try{
    if(recarregar || !DADOS || DADOS.mes !== MES){ await carregar(MES); DADOS.mes = MES; }
    if(id === "pipedrive"){ const {data, error} = await sb.rpc("vendas_pd_conferencia", {p_mes: MES}); if(error) throw error; PDC = data || {}; }
    if(id === "supervisor" || id === "pipedrive"){ TRANSF = await transferenciasDoMes(); }
    if(id === "supervisor"){ m.querySelector(".sync") && (m.querySelector(".sync").style.display = "none"); await carregarSup(recarregar); }
    if(id === "minhas"){ m.querySelector(".sync") && (m.querySelector(".sync").style.display = "none"); await carregarMinhas(recarregar); }
    let tela = TELAS[id]();
    if(DIR) tela = '<p class="nota" style="margin:0 0 12px">Visão da Diretoria: todas as vendas do mês contam, sem esperar a conferência do supervisor comercial. No Comercial, as metas e comissões continuam contando só as conferidas.</p>'
      + tela.replace(/ \(conferidas\)/g, "").replace(/, vendas conferidas\)/g, ")").replace(/só vendas conferidas/g, "todas as vendas").replace(/(só as vendas conferidas contam[^.<]*\.|Só as vendas conferidas contam\.)/g, "").replace(/vendas conferidas/g, "vendas");
    $("corpo").innerHTML = tela;
  }catch(e){ $("corpo").innerHTML = '<div class="empty">Não consegui carregar: ' + esc(e.message || e) + '</div>'; }
  const q = $("q"); if(q){ if(tinhaFoco){ q.focus(); if(pos !== null) q.setSelectionRange(pos, pos); } q.addEventListener("input", () => { clearTimeout(render.t); render.t = setTimeout(() => { if(atual === "painel"){ PV.S.q = q.value; PV.S.pag = 0; } else st.q = q.value; render(); }, 200); }); }
}
function trocarMes(novo){ MES = novo; try{ sessionStorage.setItem("vendas_mes", MES); }catch(_){} render(); }
document.addEventListener("click", async e => {
  if(e.target.closest("[data-fechar]")){ $("dlg").close(); return; }
  const mb = e.target.closest("[data-mes]"); if(mb){ const [a, mm] = MES.split("-").map(Number); const d = new Date(a, mm - 1 + Number(mb.dataset.mes), 1); trocarMes(d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0")); return; }
  const pv = e.target.closest("[data-pv]"); if(pv){ const a = pv.dataset.pv; if(a === "csv"){ PV.csv(); return; } if(a === "ant") PV.S.pag--; if(a === "prox") PV.S.pag++; await render(a === "atualizar"); return; }
  const tpv = e.target.closest("[data-venda-pv]"); if(tpv){ fichaVenda(tpv.dataset.vendaPv, PV.S.todas.find(x => x.id === tpv.dataset.vendaPv)); return; }
  const nv = e.target.closest("[data-nova]"); if(nv){ formulario(nv.dataset.nova); return; }
  const ed = e.target.closest("[data-editar]"); if(ed){ const t = ed.dataset.editar, id = ed.dataset.id;
    const d = t === "meta" ? DADOS.defs.find(x => String(x.id) === id) : (t === "produto" ? CAD.produtos : CAD.consultores).find(x => String(x.id) === id); formulario(t, d); return; }
  const ex = e.target.closest("[data-excluir]"); if(ex){ const t = ex.dataset.excluir;
    if(!confirm(t === "meta" ? "Excluir esta meta?" : "Desativar? Ele deixa de aparecer nas listas, mas o histórico continua.")) return;
    const {error} = await sb.rpc("vendas_cadastro_excluir", {p_tipo: t, p_id: Number(ex.dataset.id)}); if(error){ alert("Não consegui: " + error.message); return; } await render(true); return; }
  const cp = e.target.closest("[data-copiar]"); if(cp){ const [a, mm] = MES.split("-").map(Number); const d = new Date(a, mm - 2, 1); const de = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
    const {data, error} = await sb.rpc("vendas_metas_copiar", {p_de: de, p_para: MES}); if(error){ alert("Não consegui copiar: " + error.message); return; }
    alert((data && data.copiadas ? data.copiadas : 0) + " meta(s) copiada(s) de " + nomeMes(de) + "."); await render(true); return; }
  const aj = e.target.closest("[data-ajustar]"); if(aj){ const t = aj.dataset.ajustar, ch = aj.dataset.chave, mt = Number(aj.dataset.meta);
    const prodG = g => CAD.produtos.find(p => p.grupo === g && !p.curso_contem);
    const mk = {consultora: {nome: "Meta individual · " + ch, consultor: ch, medida: "valor", canal: "Todos"},
      inscricoes_pos: {nome: "Inscrições na Pós · " + ch, consultor: ch, medida: "quantidade", canal: "Consultora", produto_id: (prodG("Pós-Graduação") || {}).id},
      marketing: {nome: "Marketing · " + ch, medida: "valor", canal: "Site", produto_id: (prodG((C.MKT.find(m => m[0] === ch) || [])[1]) || {}).id},
      evento_inscricoes: {nome: "Inscrições · " + ch, medida: "quantidade", canal: "Site", produto_id: (prodG(ch) || {}).id}}[t];
    formulario("meta", Object.assign({meta: mt}, mk)); return; }
  const mf = e.target.closest("[data-mvf]"); if(mf){ st.f.mv = mf.dataset.mvf; render(); return; }
  const sm = e.target.closest("[data-sem]"); if(sm){ st.f.sem = sm.dataset.sem; render(); return; }
  const so = e.target.closest("[data-so]"); if(so){ st.so = st.so === so.dataset.so ? "" : so.dataset.so; render(); return; }
  const ck = e.target.closest("[data-conf]"); if(ck){
    if(!PODE_CONF){ e.preventDefault(); return; }
    const id = ck.dataset.conf, val = ck.checked; ck.disabled = true;
    const {error} = await sb.rpc("vendas_conferir", {p_id: id, p_conferida: val});
    if(error){ ck.checked = !val; ck.disabled = false; alert("Não consegui salvar: " + error.message); return; }
    await render(true); return;
  }
  const tr = e.target.closest("[data-venda]"); if(tr && !e.target.closest("input")){ fichaVenda(tr.dataset.venda); return; }
});
document.addEventListener("change", e => {
  if(e.target.id === "sel-mes"){ trocarMes(e.target.value); return; }
  if(e.target.id === "sel-cons"){ CONS_SEL = e.target.value; render(); return; }
  const pf = e.target.closest("[data-pvf]"); if(pf){ PV.S[pf.dataset.pvf] = pf.value; PV.S.pag = 0; if(pf.dataset.pvf === "periodo" && pf.value === "custom" && !PV.S.de){ const d = new Date(); PV.S.de = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-01"; PV.S.ate = d.toISOString().slice(0, 10); } render(); return; }
  const f = e.target.closest("[data-f]"); if(f){ st.f[f.dataset.f] = f.value; render(); }
});
window.addEventListener("hashchange", () => render());

(async () => {
  const {data:{session}} = await sb.auth.getSession();
  if(!session){ location.replace("../?volta=" + encodeURIComponent("vendas/" + location.hash)); return; }
  try{ EU = await P.eu(); }catch(_){}
  if(!EU || !(DIR ? P.tem(EU.permissoes, "comercial.vendas") : MENU.some(([k]) => abaLiberada(k)))){
    P.shell({base: "../", eu: EU, setor: DIR ? "diretoria" : "comercial", pagina: DIR ? "diretoria.vendas" : "comercial.painel"});
    $("main").innerHTML = '<h1>Sem acesso</h1><p>Seu grupo não inclui as Vendas do mês. Peça a liberação a um supervisor em Configurações gerais.</p>'; return;
  }
  PODE_CONF = P.tem(EU.permissoes, "comercial.vendas_conferir");
  PODE_METAS = P.tem(EU.permissoes, "comercial.vendas_metas");
  PODE_GESTAO = P.tem(EU.permissoes, "comercial.leads") || ["comercial.supervisor", "comercial.pipedrive", "comercial.metas", "comercial.comissao", "comercial.desempenho", "comercial.conferencia", "comercial.bot_config"].some(x => P.temAlgo(EU.permissoes, x));
  const {data} = await sb.from("vendas_sync").select("mes,planilha_nome,linhas,lido_em,erro").order("mes", {ascending: false});
  SYNC = data || [];
  let salvo = null; try{ salvo = sessionStorage.getItem("vendas_mes"); }catch(_){}
  MES = salvo || (SYNC.some(s => s.mes === mesAtual()) ? mesAtual() : (SYNC[0] ? SYNC[0].mes : mesAtual()));
  render();
  setInterval(() => { if(document.visibilityState === "visible" && !$("dlg").open && !(document.activeElement && document.activeElement.id === "q")) render(true); }, 5 * 60000);
})();
})();
