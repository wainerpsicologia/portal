/* Análise da turma: página própria (cora/#turma/<IDTurma>), aberta ao tocar numa turma.
   Tudo vem de uma RPC só, cora_turma_analise (supabase/sql/cora_turma_analise.sql): educacional, Moodle, score,
   cronograma, movimentações e, para quem pode ver, o financeiro. */
const TU = {f: "todos", q: "", d: null};
const tuMes = s => { const [a, m] = String(s).split("-").map(Number); return ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][m - 1] + "/" + String(a).slice(2); };
const tuPct = (a, b) => b ? Math.round(a / b * 100) : 0;
const tuK = v => { v = Number(v || 0); const a = Math.abs(v); return a >= 1e6 ? "R$ " + (v / 1e6).toLocaleString("pt-BR", {maximumFractionDigits: 1}) + " mi" : a >= 1e3 ? "R$ " + Math.round(v / 1e3).toLocaleString("pt-BR") + " mil" : moeda(v); };
const COR = {ativa: "var(--dado-1)", conc: "var(--dado-3)", tranc: "var(--dado-2)", canc: "var(--dado-4)", transf: "var(--dado-5)", outro: "var(--dado-outros, #b9b2a5)"};

/* ---------- gráficos (SVG, mesmo traço do Painel da Diretoria) ---------- */
function tuBarrasDiv(meses){ // entradas para cima, saídas (cancelamento, trancamento, transferência) para baixo
  if(!meses.length) return '<div class="vazio">Sem histórico de matrículas.</div>';
  const W = 480, H = 230, pl = 26, pr = 6, top = 14, bot = 26, n = meses.length, bw = Math.max(4, Math.min(26, (W - pl - pr) / n - 4));
  const maxU = Math.max(1, ...meses.map(m => m.entradas)), maxD = Math.max(1, ...meses.map(m => m.cancel + m.tranc + m.transf));
  const tot = maxU + maxD, zero = top + (H - top - bot) * maxU / tot, esc2 = (H - top - bot) / tot;
  const x = i => pl + (W - pl - pr) * (i + .5) / n;
  let s = '<svg class="tu-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Entradas e saídas por mês">'
    + '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + zero + '" y2="' + zero + '" class="tu-base"/>'
    + '<text x="' + (pl - 4) + '" y="' + (top + 4) + '" class="tu-ax" text-anchor="end">' + maxU + '</text><text x="' + (pl - 4) + '" y="' + (H - bot) + '" class="tu-ax" text-anchor="end">' + maxD + '</text>';
  meses.forEach((m, i) => {
    const cx = x(i), hU = m.entradas * esc2;
    if(m.entradas) s += '<rect x="' + (cx - bw / 2) + '" y="' + (zero - hU) + '" width="' + bw + '" height="' + Math.max(0, hU - 1) + '" rx="3" fill="var(--dado-1)"><title>' + tuMes(m.mes) + ': ' + m.entradas + ' entrada(s)</title></rect>';
    let y = zero + 1; [["cancel", COR.canc, "cancelamento(s)"], ["tranc", COR.tranc, "trancamento(s)"], ["transf", COR.transf, "transferência(s)"]].forEach(([k, c, t]) => {
      const h = m[k] * esc2; if(!m[k]) return; s += '<rect x="' + (cx - bw / 2) + '" y="' + y + '" width="' + bw + '" height="' + Math.max(1, h - 1) + '" rx="2" fill="' + c + '"><title>' + tuMes(m.mes) + ': ' + m[k] + ' ' + t + '</title></rect>'; y += h; });
    if(n <= 14 || i % Math.ceil(n / 12) === 0 || i === n - 1) s += '<text x="' + cx + '" y="' + (H - 8) + '" class="tu-ax" text-anchor="middle">' + tuMes(m.mes) + '</text>';
  });
  return s + '</svg>';
}
function tuLinha(meses){ // alunos ativos ao fim de cada mês
  if(!meses.length) return '<div class="vazio">Sem histórico.</div>';
  const W = 480, H = 230, pl = 28, pr = 12, top = 16, bot = 26, n = meses.length, mx = Math.max(1, ...meses.map(m => m.ativos));
  const x = i => pl + (W - pl - pr) * (n === 1 ? .5 : i / (n - 1)), y = v => top + (H - top - bot) * (1 - v / mx);
  const pts = meses.map((m, i) => x(i) + "," + y(m.ativos)).join(" ");
  let s = '<svg class="tu-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Alunos ativos por mês">'
    + [0, .5, 1].map(f => '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(mx * f) + '" y2="' + y(mx * f) + '" class="tu-grid"/><text x="' + (pl - 4) + '" y="' + (y(mx * f) + 4) + '" class="tu-ax" text-anchor="end">' + Math.round(mx * f) + '</text>').join("")
    + '<polygon points="' + x(0) + ',' + y(0) + ' ' + pts + ' ' + x(n - 1) + ',' + y(0) + '" fill="var(--dado-1)" opacity=".12"/>'
    + '<polyline points="' + pts + '" fill="none" stroke="var(--dado-1)" stroke-width="2" stroke-linejoin="round"/>';
  meses.forEach((m, i) => { s += '<circle cx="' + x(i) + '" cy="' + y(m.ativos) + '" r="' + (i === n - 1 ? 4 : 2.5) + '" fill="var(--dado-1)"><title>' + tuMes(m.mes) + ': ' + m.ativos + ' ativos</title></circle>'
    + '<rect x="' + (x(i) - 8) + '" y="' + top + '" width="16" height="' + (H - top - bot) + '" fill="transparent"><title>' + tuMes(m.mes) + ': ' + m.ativos + ' ativos · ' + m.entradas + ' entrada(s)</title></rect>';
    if(n <= 14 || i % Math.ceil(n / 12) === 0 || i === n - 1) s += '<text x="' + x(i) + '" y="' + (H - 8) + '" class="tu-ax" text-anchor="middle">' + tuMes(m.mes) + '</text>'; });
  const u = meses[n - 1]; s += '<text x="' + x(n - 1) + '" y="' + (y(u.ativos) - 9) + '" class="tu-val" text-anchor="end">' + u.ativos + '</text>';
  return s + '</svg>';
}
function tuParcelas(l, dHoje){ // previsto × recebido por mês (mesmo eixo), com o vencido em destaque
  if(!l || !l.some(m => m.previsto || m.recebido)) return '<div class="vazio">Sem parcelas no período.</div>';
  const i0 = l.findIndex(m => m.previsto || m.recebido); l = l.slice(Math.max(0, i0));
  const W = 900, H = 260, pl = 46, pr = 6, top = 14, bot = 26, n = l.length, mx = Math.max(1, ...l.map(m => Math.max(m.previsto, m.recebido)));
  const gw = (W - pl - pr) / n, bw = Math.max(3, Math.min(13, gw / 2 - 3)), y = v => top + (H - top - bot) * (1 - v / mx), hoje = String(dHoje || (TU.d && TU.d.hoje) || new Date().toISOString()).slice(0, 7);
  let s = '<svg class="tu-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Parcelas previstas e recebidas por mês">'
    + [0, .5, 1].map(f => '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(mx * f) + '" y2="' + y(mx * f) + '" class="tu-grid"/><text x="' + (pl - 4) + '" y="' + (y(mx * f) + 4) + '" class="tu-ax" text-anchor="end">' + tuK(mx * f).replace("R$ ", "") + '</text>').join("");
  l.forEach((m, i) => { const cx = pl + gw * (i + .5), fut = m.mes > hoje;
    if(m.mes === hoje) s += '<rect x="' + (cx - gw / 2) + '" y="' + top + '" width="' + gw + '" height="' + (H - top - bot) + '" fill="var(--marca-suave)" opacity=".5"/>';
    s += '<rect x="' + (cx - bw - 1) + '" y="' + y(m.previsto) + '" width="' + bw + '" height="' + Math.max(0, H - bot - y(m.previsto)) + '" rx="2" fill="var(--dado-2)"' + (fut ? ' opacity=".55"' : '') + '><title>' + tuMes(m.mes) + ' · previsto ' + moeda(m.previsto) + (m.vencido ? ' (vencido em aberto ' + moeda(m.vencido) + ')' : '') + '</title></rect>';
    if(m.vencido) s += '<rect x="' + (cx - bw - 1) + '" y="' + y(m.vencido) + '" width="' + bw + '" height="' + Math.max(1, H - bot - y(m.vencido)) + '" rx="2" fill="var(--critico)"><title>' + tuMes(m.mes) + ' · vencido em aberto ' + moeda(m.vencido) + '</title></rect>';
    s += '<rect x="' + (cx + 1) + '" y="' + y(m.recebido) + '" width="' + bw + '" height="' + Math.max(0, H - bot - y(m.recebido)) + '" rx="2" fill="var(--dado-1)"><title>' + tuMes(m.mes) + ' · recebido ' + moeda(m.recebido) + '</title></rect>';
    if((n - 1 - i) % (n > 12 ? 2 : 1) === 0) s += '<text x="' + cx + '" y="' + (H - 8) + '" class="tu-ax" text-anchor="middle">' + tuMes(m.mes) + '</text>'; });
  return s + '</svg>';
}
const tuLeg = l => '<div class="tu-leg">' + l.map(([n, c, extra]) => '<span><i style="background:' + c + '"' + (extra || '') + '></i>' + esc(n) + '</span>').join("") + '</div>';
function tuPilha(itens, total){ // barra única dividida, com legenda e números
  const t = total || itens.reduce((a, x) => a + x.n, 0); if(!t) return '<div class="vazio">Sem dados.</div>';
  return '<div class="tu-pilha">' + itens.filter(x => x.n).map(x => '<i style="width:' + (x.n / t * 100) + '%;background:' + x.cor + '" title="' + esc(x.nome + ": " + num(x.n) + " (" + tuPct(x.n, t) + "%)") + '"></i>').join("") + '</div>'
    + '<div class="tu-pleg">' + itens.map(x => '<span><i style="background:' + x.cor + '"></i>' + esc(x.nome) + '<b>' + num(x.n) + '</b><small>' + tuPct(x.n, t) + '%</small></span>').join("") + '</div>';
}
function tuHbar(itens, fmt){ // barras horizontais com rótulo e valor
  if(!itens.length) return '<div class="vazio">Sem dados.</div>';
  const mx = Math.max(1, ...itens.map(x => x.v));
  return '<div class="tu-hb">' + itens.map(x => '<div class="tu-hl" title="' + esc(x.nome + ": " + (fmt ? fmt(x.v) : num(x.v))) + '"><span>' + esc(x.nome) + '</span><div><i style="width:' + Math.max(1.5, x.v / mx * 100) + '%;background:' + (x.cor || "var(--dado-1)") + '"></i></div><b>' + (fmt ? fmt(x.v) : num(x.v)) + '</b></div>').join("") + '</div>';
}
function tuTop(l, k, max){ // junta grafias parecidas ("Link recorrente" / "Link Recorrente", "+ Pipedrive") e agrupa o resto em "Outros"
  const m = {};
  l.forEach(x => { let nome = String(x.k || "").replace(/\s*\+\s*Pipedrive$/i, "").replace(/^chamou\b/i, "Chamou").trim() || "Não informado"; const ch = nome.toLowerCase();
    if(!m[ch]) m[ch] = {nome: nome.charAt(0).toUpperCase() + nome.slice(1), v: 0}; m[ch].v += Number(x[k] || 0); });
  const o = Object.values(m).sort((a, b) => b.v - a.v);
  if(o.length > max){ const resto = o.slice(max - 1); return o.slice(0, max - 1).concat([{nome: "Outros (" + resto.length + ")", v: resto.reduce((a, x) => a + x.v, 0), cor: COR.outro}]); }
  return o;
}

/* ---------- página ---------- */
async function paginaTurma(m, id){
  const {data: D, error} = await sb.rpc("cora_turma_analise", {p_turma: id});
  if(error) throw error;
  TU.d = D; TU.f = "todos"; TU.q = "";
  const podeCad = await cadPrep("cad-turmas");
  const idCursoT = ((await tabela("turmas")).find(x => x.IDTurma === id) || {}).IDCurso;
  const T = D.turma, S = D.status || {}, tot = Object.values(S).reduce((a, n) => a + n, 0);
  const at = S["Ativa"] || 0, canc = S["Cancelada"] || 0, tranc = S["Trancada"] || 0, transf = S["Transferida"] || 0, conc = Object.entries(S).filter(([k]) => /conclu/i.test(k)).reduce((a, [, n]) => a + n, 0);
  const E = D.eng || {}, A = E.acesso || {}, F = D.fin, C = D.crono || {}, docs = D.docs || {}, fx = D.faixas || {};
  const sem30 = (A.ate60 || 0) + (A.mais60 || 0) + (A.nunca || 0), docPend = docs["Pendente"] || 0;
  const meses = D.meses || [];
  const evasao = tuPct(canc + transf, tot), retencao = tot ? 100 - evasao : 0;
  const alunosAt = (D.alunos || []).filter(a => a.status === "Ativa");
  document.title = T.nome + " · Turmas · CORA Wainer";

  // alertas: o que olhar primeiro
  const al = [];
  if(F && F.inadimplentes) al.push(["critico", "wallet", '<b>' + F.inadimplentes + ' aluno(s) com parcela vencida</b> (' + tuPct(F.inadimplentes, F.contratos) + '% dos contratos), somando ' + moeda(F.vencido) + '.', "vencido"]);
  if(sem30) al.push([sem30 >= at * .15 ? "critico" : "atencao", "activity", '<b>' + sem30 + ' aluno(s) ativo(s) sem entrar no Moodle há mais de 30 dias</b>' + (A.nunca ? ', ' + A.nunca + ' nunca acessaram' : '') + '.', "sumidos"]);
  if(docPend) al.push(["atencao", "note", '<b>' + docPend + ' documentação(ões) pendente(s)</b> de ' + Object.values(docs).reduce((a, n) => a + n, 0) + ' alunos ativos.', "doc"]);
  if((fx["Risco alto"] || 0) + (fx["Atenção"] || 0)) al.push(["atencao", "gauge", '<b>' + ((fx["Risco alto"] || 0) + (fx["Atenção"] || 0)) + ' aluno(s) com Score Wainer em Atenção ou Risco alto.</b>', "score"]);
  const saida3 = meses.slice(-3).reduce((a, x) => a + x.cancel + x.tranc + x.transf, 0); if(saida3) al.push(["atencao", "alert", '<b>' + saida3 + ' saída(s) nos últimos 3 meses</b> (cancelamentos, trancamentos e transferências).', null]);
  if(!al.length) al.push(["ok", "check", '<b>Nada pedindo atenção agora.</b> Pagamentos, acesso ao Moodle e documentação em ordem.', null]);

  const kpi = (ic, v, n, d, tom) => '<div class="tu-kpi' + (tom ? " " + tom : "") + '">' + P.icon(ic) + '<b>' + v + '</b><span>' + n + '</span>' + (d ? '<small>' + d + '</small>' : '') + '</div>';
  const sec = (idS, ic, t, sub) => '<h2 class="tu-sec" id="tu-' + idS + '">' + P.icon(ic) + t + (sub ? '<small>' + sub + '</small>' : '') + '</h2>';
  const pc = C.total ? tuPct(C.feitos, C.total) : null;

  let h = '<div class="tu-cab"><div class="tu-tit"><span class="tu-cat">' + (idCursoT ? '<a href="#curso/' + encodeURIComponent(idCursoT) + '">' + esc(T.curso) + '</a>' : esc(T.curso || "")) + (T.polo ? ' · ' + esc(T.polo) : '') + '</span><h1>' + esc(T.nome) + '</h1>'
    + '<div class="tu-tags">' + pill(T.situacao) + (T.inicio ? '<span class="pill">' + fds(T.inicio) + ' a ' + fds(T.fim) + '</span>' : '') + (T.categoria ? '<span class="pill">' + esc(T.categoria) + '</span>' : '') + '</div></div>'
    + (T.tempo_pct !== null && T.tempo_pct !== undefined ? '<div class="tu-tempo"><span>Tempo de curso</span><b>' + T.tempo_pct + '%</b><div class="tu-bar"><i style="width:' + T.tempo_pct + '%"></i></div>' + (pc !== null ? '<span>Cronograma</span><b>' + C.feitos + ' de ' + C.total + '</b><div class="tu-bar"><i style="width:' + pc + '%;background:var(--dado-3)"></i></div>' : '') + '</div>' : '') + '</div>'
    + cadAcoes([podeCad && cadBtnEditar("cad-turmas", id, "Editar turma"), '<button class="btn sm" type="button" data-crono-turma="' + esc(id) + '">Cronograma</button>',
        P.tem(EU.permissoes, "educacional.academico") && '<a class="btn sm" href="../academico/#turma-' + encodeURIComponent(id) + '">Evolução no Painel Acadêmico ↗</a>'])
    + '<nav class="tu-nav">' + [["geral", "Visão geral"], ["edu", "Educacional"], F ? ["fin", "Financeiro"] : null, ["mov", "Movimentações"], ["alunos", "Alunos"]].filter(Boolean).map(([k, n]) => '<a href="#tu-' + k + '" data-tu-ir="' + k + '">' + n + '</a>').join("") + '</nav>';

  // visão geral
  h += '<div class="tu-kpis" id="tu-geral">'
    + kpi("users", num(at), "alunos ativos", "de " + num(tot) + " matrículas" + (conc ? " · " + conc + " concluídos" : ""), "marca")
    + kpi("shield", retencao + "%", "de retenção", num(canc) + " cancelamento(s) · " + num(transf) + " transferência(s) · " + num(tranc) + " trancado(s)", retencao < 85 ? "atencao" : "")
    + kpi("activity", E.com_moodle ? String(E.media_conclusao || 0).replace(".", ",") + "%" : "—", "de conclusão no Moodle", E.com_moodle ? "média da turma " + String(E.media_turma || 0).replace(".", ",") + "% · " + sem30 + " sem acesso há 30+ dias" : "sem dados do Moodle", sem30 > at * .15 ? "atencao" : "")
    + kpi("gauge", D.score_medio || "—", "Score Wainer médio", (fx["Excelente"] || 0) + " excelente · " + ((fx["Atenção"] || 0) + (fx["Risco alto"] || 0)) + " em atenção ou risco")
    + (F ? kpi("wallet", tuPct(F.recebido, F.contratado) + "%", "do contratado já recebido", tuK(F.recebido) + " de " + tuK(F.contratado), "") + kpi("alert", tuPct(F.inadimplentes, F.contratos) + "%", "com parcela vencida", F.inadimplentes + " aluno(s) · " + tuK(F.vencido), F.inadimplentes ? "mau" : "") : '')
    + '</div>'
    + '<section class="tu-card tu-alertas"><h3>' + P.icon("target") + 'O que olhar primeiro</h3><ul>' + al.map(([tom, ic, t, f]) => '<li class="' + tom + '">' + P.icon(ic) + '<span>' + t + '</span>' + (f ? '<button type="button" class="tu-lk" data-tu-f="' + f + '">Ver alunos</button>' : '') + '</li>').join("") + '</ul></section>'
    + '<div class="tu-g2"><section class="tu-card"><h3>Alunos ativos mês a mês</h3><div class="sub">Ativos ao fim de cada mês, pelas datas de entrada e de saída</div>' + tuLinha(meses) + '</section>'
    + '<section class="tu-card"><h3>Entradas e saídas por mês</h3><div class="sub">Matrículas novas para cima; saídas para baixo</div>' + tuBarrasDiv(meses)
    + tuLeg([["Entradas", "var(--dado-1)"], ["Cancelamentos", COR.canc], ["Trancamentos", COR.tranc], ["Transferências", COR.transf]]) + '</section></div>'
    + '<section class="tu-card"><h3>Matrículas por situação</h3>' + tuPilha([{nome: "Ativas", n: at, cor: COR.ativa}, {nome: "Concluídas", n: conc, cor: COR.conc}, {nome: "Trancadas", n: tranc, cor: COR.tranc}, {nome: "Canceladas", n: canc, cor: COR.canc}, {nome: "Transferidas", n: transf, cor: COR.transf}]
      .concat(Object.entries(S).filter(([k]) => !/^(Ativa|Trancada|Cancelada|Transferida)$/.test(k) && !/conclu/i.test(k)).map(([k, n]) => ({nome: k, n, cor: COR.outro}))), tot) + '</section>';

  // educacional
  const acc = [["Até 7 dias", A.ate7, "var(--dado-1)"], ["8 a 15 dias", A.ate15, "var(--dado-1)"], ["16 a 30 dias", A.ate30, "var(--dado-2)"], ["31 a 60 dias", A.ate60, "var(--atencao)"], ["Mais de 60 dias", A.mais60, "var(--critico)"], ["Nunca acessou", A.nunca, "var(--critico)"]];
  const CC = E.conclusao || {};
  h += sec("edu", "educacional", "Educacional", "Moodle, documentação, score e cronograma dos alunos ativos")
    + '<div class="tu-g2"><section class="tu-card"><h3>Último acesso ao Moodle</h3><div class="sub">' + num(E.com_moodle || 0) + ' alunos ativos com o curso no Moodle</div>' + tuHbar(acc.map(([nome, v, cor]) => ({nome, v: v || 0, cor}))) + '</section>'
    + '<section class="tu-card"><h3>Atividades concluídas</h3><div class="sub">Média da turma: ' + String(E.media_turma || 0).replace(".", ",") + '% · o normal acompanha o andamento do cronograma</div>'
      + tuHbar([["Menos de 25%", CC.f0], ["25% a 49%", CC.f25], ["50% a 74%", CC.f50], ["75% ou mais", CC.f75]].map(([nome, v], i) => ({nome, v: v || 0, cor: ["var(--dado-2)", "var(--dado-1)", "var(--dado-1)", "var(--dado-3)"][i]})))
      + '<div class="tu-chips">' + Object.entries(E.status || {}).sort((a, b) => b[1] - a[1]).map(([k, n]) => '<span class="tu-chip ' + (/risco|nunca/i.test(k) ? "mau" : /aten/i.test(k) ? "at" : "") + '">' + esc(k) + ' <b>' + n + '</b></span>').join("") + '</div></section></div>'
    + '<div class="tu-g2"><section class="tu-card"><h3>Documentação</h3><div class="sub">Entrega dos documentos no Moodle</div>'
      + tuPilha([["Aprovado", "var(--dado-3)"], ["Em análise", "var(--dado-1)"], ["Necessita ajustes", "var(--atencao)"], ["Pendente", "var(--critico)"]].map(([k, cor]) => ({nome: k, n: docs[k] || 0, cor}))
        .concat(Object.entries(docs).filter(([k]) => !["Aprovado", "Em análise", "Necessita ajustes", "Pendente"].includes(k)).map(([k, n]) => ({nome: k, n, cor: COR.outro})))) + '</section>'
    + '<section class="tu-card"><h3>Score Wainer dos ativos</h3><div class="sub">Média ' + (D.score_medio || "—") + ' · <a href="../diretoria/#score">como é calculado</a></div>'
      + tuPilha([["Excelente", "var(--dado-3)"], ["Bom", "var(--dado-1)"], ["Atenção", "var(--atencao)"], ["Risco alto", "var(--critico)"]].map(([k, cor]) => ({nome: k, n: fx[k] || 0, cor}))) + '</section></div>'
    + '<section class="tu-card"><h3>Cronograma</h3><div class="sub">' + (C.total ? C.feitos + ' de ' + C.total + ' aulas e atividades já aconteceram' + (C.ultimo ? ' · última: ' + esc(C.ultimo.disciplina || "") + ' (' + fds(C.ultimo.data) + ')' : '') : 'Sem cronograma no CORA') + '</div>'
      + ((C.proximos || []).length ? '<ol class="tu-crono">' + C.proximos.map(x => '<li><time>' + fds(x.data).slice(0, 5) + '<small>' + esc(x.hora || "") + '</small></time><span><b>' + esc(x.disciplina || "") + '</b><small>' + esc([x.tipo, x.professores].filter(Boolean).join(" · ")) + '</small></span></li>').join("") + '</ol>' : '') + '</section>';

  // financeiro
  if(F){
    const sit = F.situacao || {};
    h += sec("fin", "wallet", "Financeiro", "Contratos e parcelas dos alunos da turma")
      + '<div class="tu-kpis">' + kpi("coins", tuK(F.contratado), "contratado", F.contratos + " contratos · ticket médio " + moeda(F.ticket))
      + kpi("check", tuK(F.recebido), "recebido", tuPct(F.recebido, F.contratado) + "% do contratado")
      + kpi("cal", tuK(F.aberto), "a receber", "parcelas em aberto")
      + kpi("alert", tuK(F.vencido), "vencido", F.inadimplentes + " aluno(s) · " + F.renegociados + " renegociado(s)", F.vencido ? "mau" : "")
      + (F.baixado_cancel ? kpi("out", tuK(F.baixado_cancel), "baixado por cancelamento", "parcelas que deixaram de existir") : '') + '</div>'
      + '<section class="tu-card"><h3>Parcelas por mês</h3><div class="sub">Previsto (vencimento) × recebido (pagamento), 12 meses para trás e 6 para frente. O mês atual está destacado.</div>' + tuParcelas(D.parcelas)
        + tuLeg([["Previsto", "var(--dado-2)"], ["Recebido", "var(--dado-1)"], ["Vencido em aberto", "var(--critico)"]]) + '</section>'
      + '<div class="tu-g2"><section class="tu-card"><h3>Situação financeira dos contratos</h3>' + tuPilha([["Quitado", "var(--dado-3)"], ["Em dia (parcelas a vencer)", "var(--dado-1)"], ["Inadimplente (títulos vencidos)", "var(--critico)"], ["Encerrado com títulos baixados", "var(--dado-2)"]].map(([k, cor]) => ({nome: k.replace(" (parcelas a vencer)", "").replace(" (títulos vencidos)", ""), n: sit[k] || 0, cor}))
          .concat(Object.entries(sit).filter(([k]) => !["Quitado", "Em dia (parcelas a vencer)", "Inadimplente (títulos vencidos)", "Encerrado com títulos baixados"].includes(k)).map(([k, n]) => ({nome: k, n, cor: COR.outro})))) + '</section>'
      + '<section class="tu-card"><h3>Forma de pagamento</h3><div class="sub">Contratos por forma de pagamento da venda</div>' + tuHbar(tuTop(F.forma || [], "n", 6)) + '</section></div>'
      + '<div class="tu-g2"><section class="tu-card"><h3>Canal de venda</h3>' + tuHbar(tuTop(F.canal || [], "n", 7)) + '</section>'
      + '<section class="tu-card"><h3>Consultora</h3>' + tuHbar(tuTop(F.consultor || [], "n", 7)) + '</section></div>';
  }

  // movimentações
  const MV = D.mov || {}, tipos = MV.por_tipo || {};
  h += sec("mov", "stairs", "Movimentações", "Pedidos de cancelamento, trancamento, transferência e retenção")
    + '<div class="tu-kpis">' + (Object.keys(tipos).length ? Object.entries(tipos).sort((a, b) => b[1] - a[1]).map(([k, n]) => kpi(/cancel/i.test(k) ? "out" : /tranc/i.test(k) ? "clock" : /reten/i.test(k) ? "shield" : "compass", n, k.toLowerCase(), "")).join("") : kpi("check", "0", "movimentações", "nenhum pedido registrado")) + '</div>'
    + (Object.keys(tipos).length ? '<div class="tu-g2"><section class="tu-card"><h3>Motivos</h3>' + tuHbar((MV.por_motivo || []).map(x => ({nome: x.motivo, v: x.n, cor: COR.canc}))) + '</section>'
      + '<section class="tu-card"><h3>Situação dos pedidos</h3>' + tuHbar(Object.entries(MV.por_status || {}).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({nome: k, v: n, cor: /retid|regulariz/i.test(k) ? "var(--dado-3)" : /tratativa|solicit/i.test(k) ? "var(--atencao)" : COR.canc}))) + '</section></div>'
      + '<section class="tu-card"><h3>Últimas movimentações</h3><ul class="tu-movs">' + (MV.lista || []).map(x => '<li><time>' + fds(x.data) + '</time><div><b>' + esc(x.tipo || "") + ' · <button type="button" class="tu-lk" data-aluno="' + esc(x.id_aluno || "") + '">' + esc(x.aluno || "") + '</button></b><small>' + esc([x.motivo, x.status].filter(Boolean).join(" · ")) + '</small>' + (x.detalhe ? '<p>' + esc(x.detalhe) + (x.detalhe.length >= 200 ? "…" : "") + '</p>' : '') + '</div></li>').join("") + '</ul></section>' : '');

  // agenda da turma (calendário educacional)
  const calT = await aba("CALENDARIO_GERAL").catch(() => []), agT = eventosDaTurma(calT, id);
  h += sec("agenda", "cal", "Agenda da turma", agT.length ? agT.filter(e => dataBR(e.DataEvento) >= hoje).length + " próximos de " + agT.length + " eventos · toque para abrir" : "") + '<section class="tu-card">' + agendaLista(agT, {semTurma: true}) + '</section>';
  // alunos
  h += sec("alunos", "users", "Alunos da turma", "Toque no aluno para abrir a ficha") + '<div id="tu-al"></div>';
  m.innerHTML += h;
  pintarAlunosTurma();
}
const TU_F = [["todos", "Todos ativos", a => a.status === "Ativa"], ["vencido", "Parcela vencida", a => a.status === "Ativa" && Number(a.vencido) > 0], ["sumidos", "Sem acesso há 30+ dias", a => a.status === "Ativa" && (a.dias === null || a.dias > 30) && a.eng !== "Sem ID Moodle"],
  ["doc", "Documentação pendente", a => a.status === "Ativa" && a.doc === "Pendente"], ["score", "Score em atenção ou risco", a => a.status === "Ativa" && /Atenção|Risco/.test(a.faixa || "")], ["saiu", "Saíram", a => /cancel|tranc|transf/i.test(a.status || "")], ["tudo", "Todas as matrículas", () => true]];
function pintarAlunosTurma(){
  const box = $("tu-al"); if(!box || !TU.d) return;
  const l = TU.d.alunos || [], fin = !!TU.d.fin, f = TU_F.find(x => x[0] === TU.f) || TU_F[0], q = TU.q.toLowerCase();
  const vis = l.filter(f[2]).filter(a => !q || String(a.nome || "").toLowerCase().includes(q));
  const fxCls = fx => ({"Excelente": "v", "Bom": "v", "Atenção": "a", "Risco alto": "r"}[fx] || "");
  box.innerHTML = '<div class="tu-filtros"><input type="search" id="tu-q" placeholder="Buscar aluno" value="' + esc(TU.q) + '"><div class="tu-chips">' + TU_F.filter(x => fin || x[0] !== "vencido").map(([k, n, fn]) => '<button type="button" class="chip" data-tu-f="' + k + '" aria-pressed="' + (k === f[0]) + '">' + n + ' <em>' + l.filter(fn).length + '</em></button>').join("") + '</div></div>'
    + (vis.length ? '<ul class="tu-als">' + vis.map(a => '<li><button type="button" data-aluno="' + esc(a.id) + '"><span class="tu-av">' + esc(String(a.nome || "?").trim().split(/\s+/).map((p, i, arr) => i === 0 || i === arr.length - 1 ? p[0] : "").join("").toUpperCase()) + '</span>'
      + '<span class="tu-an"><b>' + esc(a.nome || a.id) + '</b><small>' + (a.status !== "Ativa" ? pill(a.status) + ' ' : '') + 'desde ' + fds(a.entrada) + '</small></span>'
      + '<span class="tu-am"><span title="Atividades concluídas no Moodle (média da turma ' + (a.media_turma || 0) + '%)"><i class="tu-mini"><i style="width:' + Math.min(100, a.conclusao || 0) + '%"></i></i>' + (a.conclusao === null || a.conclusao === undefined ? "—" : Math.round(a.conclusao) + "%") + '</span>'
      + '<span class="' + (a.dias === null || a.dias > 30 ? "mau-t" : a.dias > 15 ? "at-t" : "") + '">' + P.icon("clock") + (a.dias === null || a.dias === undefined ? (a.eng === "Nunca acessou" ? "nunca entrou" : "—") : a.dias + "d") + '</span>'
      + '<span>' + P.icon("note") + (a.doc ? '<em class="' + (a.doc === "Aprovado" ? "ok-t" : a.doc === "Pendente" ? "mau-t" : "at-t") + '">' + esc(a.doc === "Necessita ajustes" ? "ajustes" : a.doc.toLowerCase()) + '</em>' : "—") + '</span>'
      + (a.score ? '<span class="pill ' + fxCls(a.faixa) + '">' + a.score + '</span>' : '')
      + (fin && Number(a.vencido) > 0 ? '<span class="pill r">' + moeda(a.vencido) + ' vencido</span>' : '') + '</span>' + P.icon("seta") + '</button></li>').join("") + '</ul>' : '<div class="vazio">Nenhum aluno neste filtro.</div>');
}
document.addEventListener("click", e => {
  const f = e.target.closest("[data-tu-f]"); if(f){ TU.f = f.dataset.tuF; pintarAlunosTurma(); const a = $("tu-alunos"); if(a && f.closest(".tu-alertas")) a.scrollIntoView({behavior: "smooth", block: "start"}); return; }
  const ir = e.target.closest("[data-tu-ir]"); if(ir){ e.preventDefault(); const s = $("tu-" + ir.dataset.tuIr); if(s) s.scrollIntoView({behavior: "smooth", block: "start"}); return; }
});
document.addEventListener("input", e => { if(e.target.id !== "tu-q") return; TU.q = e.target.value; clearTimeout(TU.t); TU.t = setTimeout(() => { const pos = e.target.selectionStart; pintarAlunosTurma(); const i = $("tu-q"); if(i){ i.focus(); i.setSelectionRange(pos, pos); } }, 200); });

/* da análise da turma para o cronograma dela (Turmas e cursos › Cronogramas) */
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-crono-turma]"); if(!b) return; st.turma = b.dataset.cronoTurma; location.hash = "cronogramas"; scrollTo(0, 0); });
