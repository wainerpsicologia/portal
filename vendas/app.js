/* Vendas do mês (Comercial). Dados: Supabase (vendas_v, vendas_metas, vendas_sync), copiados das planilhas "Vendas <mês> <ano>" pelo n8n. */
(function(){
"use strict";
const P = window.Portal, sb = P.sb, esc = P.esc, C = window.VendasCalc;
const $ = id => document.getElementById(id);
const MENU = [["resumo", "Resumo do mês"], ["performance", "Performance das consultoras"], ["evolucao", "Evolução do mês"], ["lista", "Vendas e conferência"], ["metas", "Metas"], ["automacoes", "Automações e origem dos dados"]];
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
let EU = null, PODE_CONF = false, SYNC = [], MES = null, DADOS = null, LEADS = null, shellFeito = false;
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
  const [v, m, l] = await Promise.all([
    sb.from("vendas_v").select("*").eq("mes", mes).order("dia", {ascending: true}).limit(5000),
    sb.from("vendas_metas").select("*").eq("mes", mes),
    sb.rpc("vendas_leads_mes", {p_mes: mes})]);
  if(v.error) throw v.error;
  DADOS = {vendas: v.data || [], metas: m.data || []};
  DADOS.R = C.calcular(DADOS.vendas, DADOS.metas, mes);
  LEADS = l.error ? null : (l.data || []);
}

/* ---------- telas ---------- */
function telaResumo(){
  const R = DADOS.R, T = R.total;
  const proj = R.ritmo.atual ? T.consultoras * R.ritmo.fator : null;
  let h = kpis([
    {n: "Faturamento do mês", v: R$(T.geral), d: "consultoras + site"},
    {n: "Consultoras (conferidas)", v: R$(T.consultoras), d: T.metaConsultoras ? pct(T.consultoras, T.metaConsultoras) + " da meta de " + R$(T.metaConsultoras) : ""},
    {n: "Site / marketing", v: R$(T.site), d: R.marketingTotal.meta ? pct(R.marketingTotal.realizado, R.marketingTotal.meta) + " da meta de " + R$(R.marketingTotal.meta) : ""},
    {n: "Vendas", v: num(T.vendas), d: "ticket médio " + R$(T.ticket)},
    proj !== null ? {n: "Projeção das consultoras", v: R$(proj), d: "no ritmo de " + R.ritmo.diasPassados + " de " + R.ritmo.diasMes + " dias"} : null,
    {n: "A conferir", v: num(T.aConferir), d: R$(T.valorAConferir), tom: T.aConferir ? "atencao" : "ok"}].filter(Boolean));

  // metas individuais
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

  // marketing / site
  h += '<h2 class="sec">Marketing · vendas do site</h2>' + tabela([["Produto", m => '<b>' + esc(m.rot) + '</b>'], ["Meta", m => m.meta ? R$(m.meta) : "—", 1], ["Realizado", m => '<b>' + R$(m.realizado) + '</b>' + (m.meta ? barra(m.realizado, m.meta, R.ritmo) : ''), 1],
    ["Vendas", m => m.vendas + (m.aConferir ? ' <span class="at-t" title="' + esc(R$2(m.valorAConferir)) + '">(' + m.aConferir + ' a conferir)</span>' : ''), 1], ["Faltam", m => m.falta === null ? "—" : R$(m.falta), 1]],
    R.marketing, '<tr class="tot"><td>Total</td><td class="n">' + R$(R.marketingTotal.meta) + '</td><td class="n">' + R$(R.marketingTotal.realizado) + '</td><td></td><td class="n">' + R$(R.marketingTotal.falta) + '</td></tr>')
    + '<p class="nota">Como na planilha, o site soma todas as vendas das abas "- SITE", conferidas ou não. Nas consultoras só entram as conferidas.</p>';

  if(R.eventos.length) h += '<h2 class="sec">Eventos e outras vendas do site</h2>' + tabela([["Evento / produto", e => '<b>' + esc(e.grupo) + '</b>'], ["Valor", e => R$(e.valor), 1], ["Inscrições", e => e.inscricoes + (e.meta ? ' <span class="hint">/ ' + e.meta + '</span>' : ''), 1]], R.eventos);
  return h;
}

function telaPerformance(){
  const R = DADOS.R;
  const leads = {}; (LEADS || []).forEach(l => { const k = l.consultora; leads[k] = leads[k] || {total: 0, pos: 0}; leads[k].total += Number(l.leads); if(l.grupo === "pos") leads[k].pos += Number(l.leads); });
  const lista = R.consultoras.filter(c => c.realizado || c.meta);
  let h = '<div class="cards">' + lista.map((c, i) => {
    const ld = leads[c.nome];
    const conv = ld && ld.pos ? c.pos.inscricoes / ld.pos : null;
    const proj = R.ritmo.atual ? c.realizado * R.ritmo.fator : null;
    return '<div class="cons"><div class="cab"><span class="pos">' + (i + 1) + 'º</span><h3>' + esc(c.nome) + '</h3></div>'
      + '<div class="big">' + R$(c.realizado) + '</div><div class="sub2">' + (c.meta ? Math.round(c.pct * 100) + '% da meta de ' + R$(c.meta) + (c.falta ? ' · faltam ' + R$(c.falta) : ' · meta batida') : 'sem meta na planilha') + '</div>'
      + barra(c.realizado, c.meta, R.ritmo)
      + (proj !== null && c.meta ? '<div class="sub2">No ritmo atual fecha o mês em <b>' + R$(proj) + '</b> (' + Math.round(proj / c.meta * 100) + '%)</div>' : '')
      + '<div class="mini-k"><div><b>' + c.vendas + '</b><span>vendas</span></div><div><b>' + R$(c.ticket) + '</b><span>ticket médio</span></div><div><b>' + c.pos.inscricoes + (c.pos.meta ? '<small class="hint">/' + c.pos.meta + '</small>' : '') + '</b><span>inscrições Pós</span></div>'
      + '<div><b>' + (ld ? num(ld.total) : "—") + '</b><span>leads no mês</span></div><div><b>' + (conv === null ? "—" : (conv * 100).toFixed(1).replace(".", ",") + "%") + '</b><span>conversão Pós</span></div><div><b>' + (c.tempoMedio === null ? "—" : c.tempoMedio.toFixed(1).replace(".", ",") + " d") + '</b><span>tempo médio de venda</span></div></div>'
      + '<div class="sub2" style="margin-top:6px">' + (c.compras || c.recompras ? c.compras + ' compras · ' + c.recompras + ' recompras · ' : '') + (c.aConferir ? '<span class="at-t">' + c.aConferir + ' a conferir</span>' : 'tudo conferido') + '</div>'
      + (c.origens.length ? '<div class="sub2">Origens: ' + c.origens.slice(0, 4).map(([o, n]) => esc(o) + ' (' + n + ')').join(", ") + '</div>' : '') + '</div>';
  }).join("") + '</div>';
  h += graficoAcumulado();
  h += '<p class="nota">Leads no mês: negócios criados no Pipedrive para a consultora no mês (dados da distribuição). Conversão Pós: inscrições na Pós ÷ leads de Pós recebidos. Tempo médio de venda: da criação do negócio ao ganho, nas vendas da Pós. A linha fina na barra mostra onde a consultora deveria estar hoje no ritmo da meta.</p>';
  return h;
}

function graficoAcumulado(){
  const R = DADOS.R, vs = DADOS.vendas.filter(v => v.canal === "Consultora" && v.conferida);
  const nomes = R.consultoras.filter(c => c.realizado).map(c => c.nome);
  const cores = ["#21776a", "#f1ab55", "#d77966", "#5b8fa8", "#9ed86b", "#b46f93"];
  const dias = R.diario.map(d => d.dia); const lim = R.ritmo.atual ? R.ritmo.diasPassados : dias.length;
  const series = nomes.map(n => { let s = 0; return dias.slice(0, lim).map(d => (s += C.soma(vs.filter(v => v.consultora === n && v.dia === d)))); });
  const max = Math.max(1, ...series.map(s => s[s.length - 1] || 0), ...R.consultoras.map(c => c.meta || 0).filter(Boolean).slice(0, 1));
  const W = 900, H = 260, pl = 70, pb = 26, x = i => pl + i * (W - pl - 10) / Math.max(1, dias.length - 1), y = v => H - pb - v / max * (H - pb - 10);
  let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Faturamento acumulado por consultora">';
  for(let k = 0; k <= 4; k++){ const v = max * k / 4; svg += '<line x1="' + pl + '" x2="' + (W - 10) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="currentColor" opacity=".08"/><text x="' + (pl - 6) + '" y="' + (y(v) + 4) + '" font-size="11" text-anchor="end" fill="currentColor" opacity=".6">' + Math.round(v / 1000) + ' mil</text>'; }
  dias.forEach((d, i) => { if(i % 5 === 0 || i === dias.length - 1) svg += '<text x="' + x(i) + '" y="' + (H - 6) + '" font-size="11" text-anchor="middle" fill="currentColor" opacity=".6">' + (i + 1) + '</text>'; });
  series.forEach((s, k) => { svg += '<polyline fill="none" stroke="' + cores[k % cores.length] + '" stroke-width="2.5" points="' + s.map((v, i) => x(i) + "," + y(v)).join(" ") + '"/>'; });
  svg += '</svg>';
  return '<div class="grafico"><h3>Faturamento acumulado no mês (consultoras, vendas conferidas)</h3>' + svg + '<div class="leg">' + nomes.map((n, k) => '<span><i style="background:' + cores[k % cores.length] + '"></i>' + esc(n) + '</span>').join("") + '</div></div>';
}

function graficoLinhas(){
  const R = DADOS.R, lim = R.ritmo.atual ? R.ritmo.diasPassados : R.diario.length;
  let a = 0, b = 0;
  const pts = R.diario.slice(0, lim).map(d => { a += d.consultoras; b += d.site; return {c: a, s: b, t: a + b}; });
  const series = [["Geral (consultoras + site)", "t", "#073f3e", 3], ["Consultoras", "c", "#21776a", 2.5], ["Site", "s", "#f1ab55", 2.5]];
  const max = Math.max(1, ...pts.map(p => p.t));
  const n = R.diario.length, W = 900, H = 280, pl = 74, pr = 16, pb = 26, pt = 14;
  const x = i => pl + i * (W - pl - pr) / Math.max(1, n - 1), y = v => H - pb - v / max * (H - pb - pt);
  let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Faturamento acumulado no mês: geral, consultoras e site">';
  for(let k = 0; k <= 4; k++){ const v = max * k / 4; svg += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="currentColor" opacity=".08"/><text x="' + (pl - 8) + '" y="' + (y(v) + 4) + '" font-size="11" text-anchor="end" fill="currentColor" opacity=".6">' + (v >= 1000 ? Math.round(v / 1000) + ' mil' : Math.round(v)) + '</text>'; }
  R.diario.forEach((d, i) => { if(i % 5 === 0 || i === n - 1) svg += '<text x="' + x(i) + '" y="' + (H - 6) + '" font-size="11" text-anchor="middle" fill="currentColor" opacity=".6">' + (i + 1) + '</text>'; });
  series.forEach(([rot, k, cor, w]) => {
    svg += '<polyline fill="none" stroke="' + cor + '" stroke-width="' + w + '" stroke-linejoin="round" points="' + pts.map((p, i) => x(i) + "," + y(p[k])).join(" ") + '"/>';
    if(pts.length){ const i = pts.length - 1; svg += '<circle cx="' + x(i) + '" cy="' + y(pts[i][k]) + '" r="4" fill="' + cor + '"><title>' + rot + ': ' + R$2(pts[i][k]) + '</title></circle>'; }
  });
  pts.forEach((p, i) => { svg += '<rect x="' + (x(i) - (W - pl - pr) / n / 2) + '" y="' + pt + '" width="' + ((W - pl - pr) / n) + '" height="' + (H - pb - pt) + '" fill="transparent"><title>Dia ' + (i + 1) + '\nGeral: ' + R$2(p.t) + '\nConsultoras: ' + R$2(p.c) + '\nSite: ' + R$2(p.s) + '</title></rect>'; });
  svg += '</svg>';
  const fim = pts[pts.length - 1] || {t: 0, c: 0, s: 0};
  return '<div class="grafico"><h3>Evolução do faturamento no mês (acumulado por dia)</h3>' + svg + '<div class="leg">' + series.map(([rot, k, cor]) => '<span><i style="background:' + cor + '"></i>' + esc(rot) + ': <b>' + R$(fim[k]) + '</b></span>').join("") + '</div><p class="nota">Consultoras: vendas conferidas. Site: todas as vendas das abas “- SITE”, como na planilha. Passe o mouse sobre o gráfico para ver o valor de cada dia.</p></div>';
}
function telaEvolucao(){
  const R = DADOS.R, sem = R.semanas;
  const cab = sem.map(s => [s.rot + " (" + s.ini + "–" + s.fim + ")", r => R$(r.semanas[s.n - 1]), 1]);
  const tot = l => '<tr class="tot"><td>Total</td>' + sem.map((s, i) => '<td class="n">' + R$(l.reduce((t, r) => t + r.semanas[i], 0)) + '</td>').join("") + '<td class="n">' + R$(l.reduce((t, r) => t + r.semanas.reduce((a, b) => a + b, 0), 0)) + '</td></tr>';
  const linhas = l => l.filter(r => r.semanas.some(Boolean) || ["Pós-Graduação", "Formação em TCC", "EAD", "Wainer Play"].includes(r.grupo));
  let h = graficoLinhas() + '<h2 class="sec">Evolução do faturamento · consultoras (conferidas)</h2>'
    + tabela([["Produto", r => '<b>' + esc(r.grupo) + '</b>']].concat(cab, [["Total", r => '<b>' + R$(r.semanas.reduce((a, b) => a + b, 0)) + '</b>', 1]]), linhas(R.evolucao.consultoras), tot(R.evolucao.consultoras))
    + '<h2 class="sec">Evolução do faturamento · site</h2>'
    + tabela([["Produto", r => '<b>' + esc(r.grupo) + '</b>']].concat(cab, [["Total", r => '<b>' + R$(r.semanas.reduce((a, b) => a + b, 0)) + '</b>', 1]]), linhas(R.evolucao.site), tot(R.evolucao.site));
  // barras diárias
  const max = Math.max(1, ...R.diario.map(d => d.consultoras + d.site));
  const W = 900, H = 200, pl = 10, bw = (W - pl * 2) / R.diario.length;
  let svg = '<svg viewBox="0 0 ' + W + ' ' + (H + 20) + '" role="img" aria-label="Vendas por dia">';
  R.diario.forEach((d, i) => { const hc = d.consultoras / max * H, hs = d.site / max * H, xx = pl + i * bw + 2;
    svg += '<rect x="' + xx + '" y="' + (H - hc) + '" width="' + (bw - 4) + '" height="' + hc + '" fill="#21776a" rx="2"><title>' + fd(d.dia) + ': consultoras ' + R$2(d.consultoras) + '</title></rect>'
      + '<rect x="' + xx + '" y="' + (H - hc - hs) + '" width="' + (bw - 4) + '" height="' + hs + '" fill="#f1ab55" rx="2"><title>' + fd(d.dia) + ': site ' + R$2(d.site) + '</title></rect>'
      + ((i % 5 === 0 || i === R.diario.length - 1) ? '<text x="' + (xx + bw / 2 - 2) + '" y="' + (H + 15) + '" font-size="11" text-anchor="middle" fill="currentColor" opacity=".6">' + (i + 1) + '</text>' : ''); });
  svg += '</svg>';
  h += '<div class="grafico" style="margin-top:18px"><h3>Vendas por dia</h3>' + svg + '<div class="leg"><span><i style="background:#21776a"></i>Consultoras</span><span><i style="background:#f1ab55"></i>Site</span></div></div>';
  return h;
}

function telaLista(){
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
    ["Conferida", v => '<input type="checkbox" class="chk-conf" data-conf="' + esc(v.id) + '"' + (v.conferida ? " checked" : "") + (PODE_CONF ? "" : " disabled") + ' title="' + (v.conferida_no_portal ? "Conferida no portal por " + esc(v.conferida_por || "") : "Caixinha da planilha") + '">' + (v.conferida_no_portal ? ' <span class="tag-portal">portal</span>' : '')],
    ["Data", v => fd(v.dia)], ["Aluno", v => '<b>' + esc(v.aluno || "") + '</b>' + (v.telefone ? '<div class="hint">' + esc(v.telefone) + '</div>' : '')],
    ["Produto", v => esc(v.grupo) + (v.curso && v.curso !== v.grupo ? '<div class="hint">' + esc(v.curso) + '</div>' : '')], ["Canal", v => esc(v.canal)], ["Consultora", v => esc(v.consultora || "—")],
    ["Valor", v => '<b>' + R$2(v.valor) + '</b>' + (v.parcelas ? '<div class="hint">' + esc(v.parcelas) + 'x' + (v.valor_parcela ? ' de ' + R$2(v.valor_parcela) : '') + '</div>' : ''), 1],
    ["Pagamento", v => esc(v.forma || v.canal_venda || "")], ["Origem", v => esc(v.origem || "")]], l.map(v => Object.assign({_attr: ' data-venda="' + esc(v.id) + '"', _cls: "lin"}, v)));
  h += '<p class="nota">' + (PODE_CONF ? "Marque ou desmarque a conferência aqui: vale no portal por cima da caixinha da planilha (aparece a etiqueta “portal”)." : "Só quem tem a permissão “Conferir vendas” pode marcar a conferência.") + ' Clique na linha para ver todos os dados da venda.</p>';
  return h;
}

function telaMetas(){
  const ms = DADOS.metas;
  const tipos = {consultora: "Meta individual (R$)", inscricoes_pos: "Inscrições na Pós", marketing: "Marketing / site (R$)", evento_inscricoes: "Inscrições em eventos"};
  return '<p class="nota" style="margin-top:0">As metas vêm do Quadro virtual da planilha do mês. Para mudar, altere na planilha: o portal atualiza sozinho.</p>'
    + tabela([["Tipo", m => esc(tipos[m.tipo] || m.tipo)], ["Para", m => '<b>' + esc(m.chave) + '</b>'], ["Meta", m => /inscri/.test(m.tipo) ? num(m.meta) : R$2(m.meta), 1]], ms.slice().sort((a, b) => a.tipo.localeCompare(b.tipo)));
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
  let h = '<h2 class="sec" style="margin-top:0">Como os dados chegam hoje</h2><p class="nota" style="margin-top:0">Etapa 1 (agora): a Pluga continua escrevendo na planilha “Vendas &lt;mês&gt; &lt;ano&gt;” e o n8n copia a planilha para o portal a cada 15 minutos, com os mesmos cálculos do Quadro virtual. '
    + (s ? 'Planilha deste mês: <b>' + esc(s.planilha_nome || "") + '</b>, ' + num(s.linhas) + ' vendas, lida em ' + new Date(s.lido_em).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}) + '.' : 'Este mês ainda não foi lido.') + '</p>'
    + '<p class="nota">As abas das consultoras de EAD, Formação em TCC, Wainer Play e Raciocínio Clínico não têm automação: são preenchidas à mão na planilha.</p>'
    + '<h2 class="sec">Automações da Pluga que escrevem na planilha (pasta “Planilha de vendas”)</h2><div class="flux">'
    + PLUGA.map(p => '<div class="f"><h3>' + esc(p.nome) + ' <span class="pill ' + (/falha|outubro|não existe/i.test(p.status) ? "r" : "v") + '">' + esc(p.status) + '</span></h3><p><b>Quando:</b> ' + esc(p.filtro) + '</p><p><b>Aba:</b> ' + esc(p.aba) + '</p><p><b>Passos:</b> ' + esc(p.passos) + '</p><p><b>Colunas:</b> ' + esc(p.campos) + '</p></div>').join("") + '</div>'
    + '<h2 class="sec">Etapa 2: como cada uma deve entrar no portal</h2><div class="flux"><div class="f">'
    + '<p>Um fluxo só no n8n substitui as 7 automações: <b>negócio ganho no Pipedrive</b> (webhook) → identifica o produto pelo título (mesma regra do Python da Pluga: Pós em TCC, Contextuais, Processos, Neurociências, Trauma; Formação em TCC; Formação em TE; EAD; Wainer Play; Raciocínio; Jornada; Workshop) → define o canal (funil VENDAS SITE = Site; os outros = Consultora, pelo proprietário) → grava a venda direto no Supabase (<code>vendas</code>, fonte “pipedrive”, com o ID do negócio, sem duplicar se o ganho disparar de novo).</p>'
    + '<p>Campos do negócio usados: título, valor, valor da taxa de matrícula, número de parcelas, valor da parcela, forma de pagamento, origem do lead, proprietário, data de criação, data do ganho, pessoa (nome, telefone, e-mail).</p>'
    + '<p>Durante a transição o fluxo também escreve a linha na planilha do mês (a aba certa, criando a aba se faltar), para a planilha continuar igual. Quando os números baterem por um mês, as automações da Pluga são desligadas e a planilha vira só cópia.</p>'
    + '<p>As vendas lançadas à mão (EAD, FTCC, Wainer Play e Raciocínio das consultoras) passam a vir do mesmo ganho no Pipedrive; a conferência fica no portal.</p></div></div>';
  return h;
}

function fichaVenda(id){
  const v = DADOS.vendas.find(x => x.id === id); if(!v) return;
  const campos = [["Data", fd(v.dia)], ["Aluno", v.aluno], ["Telefone", v.telefone], ["E-mail", v.email], ["Produto", v.grupo], ["Curso", v.curso], ["Canal", v.canal], ["Consultora", v.consultora],
    ["Valor", R$2(v.valor)], ["Matrícula", v.matricula ? R$2(v.matricula) : ""], ["Parcelas", v.parcelas], ["Valor da parcela", v.valor_parcela ? R$2(v.valor_parcela) : ""], ["Forma de pagamento", v.forma],
    ["Canal de venda", v.canal_venda], ["Origem", v.origem], ["Compra / recompra", v.compra], ["Criação do negócio", v.data_criacao], ["Tempo de venda", v.tempo_venda], ["Observações", v.obs],
    ["Conferida", v.conferida ? "Sim" : "Não"], ["Conferência", v.conferida_no_portal ? "No portal, por " + (v.conferida_por || "") + " em " + new Date(v.conferida_em).toLocaleString("pt-BR") : "Caixinha da planilha"], ["Aba da planilha", v.aba + (v.linha ? " (linha " + v.linha + ")" : "")]];
  $("dlg").innerHTML = '<div class="dlg"><h2>' + esc(v.aluno || "Venda") + '</h2><p class="hint" style="margin:0">' + esc(v.grupo + " · " + R$2(v.valor)) + '</p><dl class="kv">' + campos.filter(([, x]) => x !== null && x !== undefined && String(x).trim() !== "").map(([k, x]) => '<dt>' + esc(k) + '</dt><dd>' + esc(x) + '</dd>').join("") + '</dl><div style="display:flex;justify-content:flex-end;margin-top:18px"><button class="btn primary" type="button" data-fechar="1">Fechar</button></div></div>';
  $("dlg").showModal();
}

/* ---------- roteamento ---------- */
const TELAS = {resumo: telaResumo, performance: telaPerformance, evolucao: telaEvolucao, lista: telaLista, metas: telaMetas, automacoes: telaAutomacoes};
let atual = null;
async function render(recarregar){
  let id = location.hash.replace("#", "") || "resumo"; if(!TELAS[id]) id = "resumo";
  if(id !== atual){ st.q = ""; st.f = {}; st.so = ""; }
  atual = id;
  const nav = {base: "../", eu: EU, setor: "comercial", pagina: "comercial.vendas", sub: MENU.map(([k, n]) => ({nome: n, href: "#" + k, atual: k === id}))};
  if(!shellFeito){ P.shell(nav); shellFeito = true; } else P.shellAtualizar(nav);
  const nome = MENU.find(x => x[0] === id)[1]; document.title = nome + " · Vendas · Portal Wainer";
  const meses = [...new Set(SYNC.map(s => s.mes).concat([mesAtual()]))].sort().reverse();
  const m = $("main");
  const pos = $("q") ? $("q").selectionStart : null, tinhaFoco = document.activeElement && document.activeElement.id === "q";
  const s = SYNC.find(x => x.mes === MES);
  m.innerHTML = '<nav class="crumbs"><a href="../">Início</a><span>›</span><a href="../#comercial">Comercial</a><span>›</span><span>Vendas do mês</span></nav>'
    + '<div class="topo"><h1>' + esc(nome) + '</h1><div class="mesbox"><button type="button" data-mes="-1" aria-label="Mês anterior">‹</button><select class="sel" id="sel-mes">' + meses.map(x => '<option value="' + x + '"' + (x === MES ? " selected" : "") + '>' + nomeMes(x) + '</option>').join("") + '</select><button type="button" data-mes="1" aria-label="Próximo mês">›</button></div></div>'
    + '<div class="sync">' + (s ? 'Planilha <b>' + esc(s.planilha_nome || "") + '</b> · atualizada ' + new Date(s.lido_em).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}) + (s.erro ? ' · <span class="mau-t">' + esc(s.erro) + '</span>' : '') : 'A planilha deste mês ainda não foi lida pelo n8n.') + '</div><div id="corpo"><p class="hint">Carregando…</p></div>';
  try{
    if(recarregar || !DADOS || DADOS.mes !== MES){ await carregar(MES); DADOS.mes = MES; }
    $("corpo").innerHTML = TELAS[id]();
  }catch(e){ $("corpo").innerHTML = '<div class="empty">Não consegui carregar: ' + esc(e.message || e) + '</div>'; }
  const q = $("q"); if(q){ if(tinhaFoco){ q.focus(); if(pos !== null) q.setSelectionRange(pos, pos); } q.addEventListener("input", () => { clearTimeout(render.t); render.t = setTimeout(() => { st.q = q.value; render(); }, 200); }); }
}
function trocarMes(novo){ MES = novo; try{ sessionStorage.setItem("vendas_mes", MES); }catch(_){} render(); }
document.addEventListener("click", async e => {
  if(e.target.closest("[data-fechar]")){ $("dlg").close(); return; }
  const mb = e.target.closest("[data-mes]"); if(mb){ const [a, mm] = MES.split("-").map(Number); const d = new Date(a, mm - 1 + Number(mb.dataset.mes), 1); trocarMes(d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0")); return; }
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
  const f = e.target.closest("[data-f]"); if(f){ st.f[f.dataset.f] = f.value; render(); }
});
window.addEventListener("hashchange", () => render());

(async () => {
  const {data:{session}} = await sb.auth.getSession();
  if(!session){ location.replace("../?volta=" + encodeURIComponent("vendas/" + location.hash)); return; }
  try{ EU = await P.eu(); }catch(_){}
  if(!EU || !P.tem(EU.permissoes, "comercial.vendas")){
    P.shell({base: "../", eu: EU, setor: "comercial", pagina: "comercial.vendas"});
    $("main").innerHTML = '<h1>Sem acesso</h1><p>Seu grupo não inclui as Vendas do mês. Peça a liberação a um supervisor em Configurações gerais.</p>'; return;
  }
  PODE_CONF = P.tem(EU.permissoes, "comercial.vendas_conferir");
  const {data} = await sb.from("vendas_sync").select("mes,planilha_nome,linhas,lido_em,erro").order("mes", {ascending: false});
  SYNC = data || [];
  let salvo = null; try{ salvo = sessionStorage.getItem("vendas_mes"); }catch(_){}
  MES = salvo || (SYNC.some(s => s.mes === mesAtual()) ? mesAtual() : (SYNC[0] ? SYNC[0].mes : mesAtual()));
  render();
  setInterval(() => { if(document.visibilityState === "visible" && !$("dlg").open && !(document.activeElement && document.activeElement.id === "q")) render(true); }, 5 * 60000);
})();
})();
