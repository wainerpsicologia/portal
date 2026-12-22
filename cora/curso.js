/* Análise do curso: página própria (cora/#curso/<IDCurso>), aberta ao tocar num curso em Turmas e cursos › Cursos.
   Números de uma RPC só, cora_curso_analise (supabase/sql/cora_curso_analise.sql): todas as turmas do curso, matrículas,
   evolução, movimentações, Moodle, score, cronograma, professores, alunos e, para quem pode ver, o financeiro.
   A agenda vem do Calendário educacional; edições e catálogo de disciplinas das tabelas de cadastro.
   Gráficos e estilos reaproveitados da análise da turma (turma.js / turma.css). */
const cuDias = v => /^\s*\d+\s*$/.test(String(v)) ? String(v).trim() + " dias" : String(v);
const cuMes = d => { const x = dataBR(d); return x ? ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][x.getMonth()] + "/" + String(x.getFullYear()).slice(2) : "—"; };
const CU = {f: "ativos", q: "", turma: "", d: null};

async function paginaCurso(m, id){
  const [resp, cal, eds, cat, pode] = await Promise.all([sb.rpc("cora_curso_analise", {p_curso: id}), aba("CALENDARIO_GERAL").catch(() => []),
    tabela("cora_edicoes").catch(() => []), tabela("cora_catalogo_disciplinas").catch(() => []), cadPrep("cad-cursos"), typeof calEdInit === "function" ? calEdInit() : null]);
  if(resp.error) throw resp.error;
  const D = resp.data; CU.d = D; CU.f = "ativos"; CU.q = ""; CU.turma = "";
  const C = D.curso, S = D.status || {}, tot = Object.values(S).reduce((a, n) => a + n, 0);
  const at = S["Ativa"] || 0, canc = S["Cancelada"] || 0, tranc = S["Trancada"] || 0, transf = S["Transferida"] || 0, conc = Object.entries(S).filter(([k]) => /conclu/i.test(k)).reduce((a, [, n]) => a + n, 0);
  const E = D.eng || {}, A = E.acesso || {}, F = D.fin, CR = D.crono || {}, docs = D.docs || {}, fx = D.faixas || {}, TS = D.turmas || [], PR = D.professores || [];
  const sem30 = (A.ate60 || 0) + (A.mais60 || 0) + (A.nunca || 0), docPend = docs["Pendente"] || 0, meses = D.meses || [];
  const saiu = canc + transf, evasao = tuPct(saiu, tot), retencao = tot ? 100 - evasao : 0;
  const tsAnd = TS.filter(t => /andamento|ativa|aberta/i.test(t.situacao || "")), tsPrev = TS.filter(t => t.inicio && dataBR(t.inicio) > hoje);
  const ag = eventosDoCurso(cal, id, TS.map(t => t.id)), agFut = ag.filter(e => dataBR(e.DataEvento) >= hoje).length;
  const edC = eds.filter(x => x.IDCurso === id).sort((a, b) => String(b.IDEdicao).localeCompare(a.IDEdicao)), ds = cat.filter(x => x.IDCurso === id);
  document.title = C.nome + " · Cursos · CORA Wainer";

  // o que olhar primeiro
  const al = [];
  if(F && F.inadimplentes) al.push(["critico", "wallet", '<b>' + num(F.inadimplentes) + ' contrato(s) com parcela vencida</b> (' + tuPct(F.inadimplentes, F.contratos) + '% dos contratos do curso), somando ' + moeda(F.vencido) + '.', "vencido"]);
  if(D.acesso_vencido) al.push(["atencao", "clock", '<b>' + num(D.acesso_vencido) + ' matrícula(s) ativa(s) com o acesso já vencido</b> (data de fim de acesso no passado).', "acvenc"]);
  if(D.acesso_vencendo) al.push(["atencao", "cal", '<b>' + num(D.acesso_vencendo) + ' acesso(s) vencendo nos próximos 30 dias.</b>', "acprox"]);
  if(sem30 && E.com_moodle) al.push([sem30 >= at * .15 ? "critico" : "atencao", "activity", '<b>' + num(sem30) + ' aluno(s) ativo(s) sem entrar no Moodle há mais de 30 dias</b>' + (A.nunca ? ', ' + num(A.nunca) + ' nunca acessaram' : '') + '.', "sumidos"]);
  if(docPend) al.push(["atencao", "note", '<b>' + num(docPend) + ' documentação(ões) pendente(s)</b> entre os alunos ativos.', "doc"]);
  if((fx["Risco alto"] || 0) + (fx["Atenção"] || 0)) al.push(["atencao", "gauge", '<b>' + num((fx["Risco alto"] || 0) + (fx["Atenção"] || 0)) + ' aluno(s) com Score Wainer em Atenção ou Risco alto.</b>', "score"]);
  if(TS.length && D.sem_turma) al.push(["atencao", "alert", '<b>' + num(D.sem_turma) + ' matrícula(s) sem turma</b> num curso que tem turmas.', "semturma"]);
  const saida3 = meses.slice(-3).reduce((a, x) => a + x.cancel + x.tranc + x.transf, 0); if(saida3) al.push(["atencao", "out", '<b>' + num(saida3) + ' saída(s) nos últimos 3 meses</b> (cancelamentos, trancamentos e transferências).', "saiu"]);
  if(!al.length) al.push(["ok", "check", '<b>Nada pedindo atenção agora.</b>', null]);

  const kpi = (ic, v, n, d, tom) => '<div class="tu-kpi' + (tom ? " " + tom : "") + '">' + P.icon(ic) + '<b>' + v + '</b><span>' + n + '</span>' + (d ? '<small>' + d + '</small>' : '') + '</div>';
  const sec = (idS, ic, t, sub) => '<h2 class="tu-sec" id="cu-' + idS + '">' + P.icon(ic) + t + (sub ? '<small>' + sub + '</small>' : '') + '</h2>';
  const pct1 = v => String(v || 0).replace(".", ",") + "%";

  // cabeçalho
  let h = '<div class="tu-cab"><div class="tu-tit"><span class="tu-cat">' + esc([C.categoria, C.curto && C.curto !== C.nome ? C.curto : ""].filter(Boolean).join(" · ")) + '</span><h1>' + esc(C.nome) + '</h1>'
    + '<div class="tu-tags">' + pill(C.situacao) + (C.modelo ? '<span class="pill">' + esc(C.modelo) + '</span>' : '') + (C.tempo_acesso ? '<span class="pill">Acesso: ' + esc(cuDias(C.tempo_acesso)) + '</span>' : '') + (C.tempo_cert ? '<span class="pill">Certificação: ' + esc(cuDias(C.tempo_cert)) + '</span>' : '') + '</div></div>'
    + (CR.total ? '<div class="tu-tempo"><span>Cronograma (todas as turmas)</span><b>' + num(CR.feitos) + ' de ' + num(CR.total) + '</b><div class="tu-bar"><i style="width:' + tuPct(CR.feitos, CR.total) + '%;background:var(--dado-3)"></i></div></div>' : '') + '</div>'
    + cadAcoes([pode && cadBtnEditar("cad-cursos", id, "Editar curso"), pode && '<button class="btn sm" type="button" data-cad-novo="cad-turmas" data-curso="' + esc(id) + '">Nova turma</button>',
        pode && '<button class="btn sm" type="button" data-cad-novo="cad-edicoes" data-curso="' + esc(id) + '">Nova edição</button>', pode && '<button class="btn sm" type="button" data-cad-novo="cad-catalogo" data-curso="' + esc(id) + '">Nova disciplina no catálogo</button>'])
    + '<nav class="tu-nav">' + [["geral", "Visão geral"], TS.length ? ["turmas", "Turmas"] : null, ["agenda", "Agenda"], PR.length ? ["prof", "Professores"] : null, ["edu", "Educacional"], F ? ["fin", "Financeiro"] : null, ["mov", "Movimentações"], ["alunos", "Alunos"]]
      .filter(Boolean).map(([k, n]) => '<a href="#cu-' + k + '" data-cu-ir="' + k + '">' + n + '</a>').join("") + '</nav>';

  // visão geral
  h += '<div class="tu-kpis" id="cu-geral">'
    + kpi("users", num(D.alunos_ativos || 0), "alunos ativos", num(at) + " matrícula(s) ativa(s)", "marca")
    + kpi("note", num(tot), "matrículas no total", num(D.alunos_unicos || 0) + " alunos diferentes · " + num(conc) + " concluídas")
    + kpi("shield", tot ? retencao + "%" : "—", "de retenção", num(canc) + " cancelada(s) · " + num(transf) + " transferida(s) · " + num(tranc) + " trancada(s)", tot && retencao < 85 ? "atencao" : "")
    + (TS.length ? kpi("grid", num(TS.length), "turmas", num(tsAnd.length) + " em andamento" + (tsPrev.length ? " · " + tsPrev.length + " a começar" : "") + " · " + num(C.edicoes || 0) + " edição(ões)") : kpi("grid", "—", "sem turmas", "matrículas direto no curso"))
    + (CR.total || C.disciplinas ? kpi("book", num(CR.disciplinas || C.disciplinas || 0), "disciplinas/aulas", (CR.horas ? "até " + num(CR.horas) + " h por turma · " : "") + num(C.disciplinas || 0) + " no catálogo") : '')
    + (PR.length ? kpi("user", num(PR.length), "professores", "no cronograma das turmas") : '')
    + kpi("cal", num(agFut), "eventos à frente", num(ag.length) + " na agenda do curso")
    + kpi("activity", E.com_moodle ? pct1(E.media_conclusao) : "—", "de conclusão no Moodle", E.com_moodle ? num(E.com_moodle) + " ativos com Moodle · " + num(sem30) + " sem acesso há 30+ dias" : "sem dados do Moodle", E.com_moodle && sem30 > at * .15 ? "atencao" : "")
    + kpi("gauge", D.score_medio || "—", "Score Wainer médio", num(fx["Excelente"] || 0) + " excelente · " + num((fx["Atenção"] || 0) + (fx["Risco alto"] || 0)) + " em atenção ou risco")
    + (F ? kpi("wallet", tuK(F.contratado), "contratado", num(F.contratos) + " contratos · ticket médio " + moeda(F.ticket)) + kpi("check", tuPct(F.recebido, F.contratado) + "%", "já recebido", tuK(F.recebido) + " · " + tuK(F.aberto) + " a receber")
      + kpi("alert", tuK(F.vencido), "vencido", num(F.inadimplentes) + " contrato(s) com parcela vencida", F.vencido ? "mau" : "") : '')
    + '</div>'
    + '<section class="tu-card tu-alertas"><h3>' + P.icon("target") + 'O que olhar primeiro</h3><ul>' + al.map(([tom, ic, t, f]) => '<li class="' + tom + '">' + P.icon(ic) + '<span>' + t + '</span>' + (f ? '<button type="button" class="tu-lk" data-cu-f="' + f + '">Ver alunos</button>' : '') + '</li>').join("") + '</ul></section>'
    + (meses.length ? '<div class="tu-g2"><section class="tu-card"><h3>Alunos ativos mês a mês</h3><div class="sub">Matrículas ativas ao fim de cada mês, somando todas as turmas</div>' + tuLinha(meses) + '</section>'
      + '<section class="tu-card"><h3>Entradas e saídas por mês</h3><div class="sub">Matrículas novas para cima; saídas para baixo</div>' + tuBarrasDiv(meses)
      + tuLeg([["Entradas", "var(--dado-1)"], ["Cancelamentos", COR.canc], ["Trancamentos", COR.tranc], ["Transferências", COR.transf]]) + '</section></div>' : '')
    + '<div class="tu-g2"><section class="tu-card"><h3>Matrículas por situação</h3>' + tuPilha([{nome: "Ativas", n: at, cor: COR.ativa}, {nome: "Concluídas", n: conc, cor: COR.conc}, {nome: "Trancadas", n: tranc, cor: COR.tranc}, {nome: "Canceladas", n: canc, cor: COR.canc}, {nome: "Transferidas", n: transf, cor: COR.transf}]
        .concat(Object.entries(S).filter(([k]) => !/^(Ativa|Trancada|Cancelada|Transferida)$/.test(k) && !/conclu/i.test(k)).map(([k, n]) => ({nome: k, n, cor: COR.outro}))), tot) + '</section>'
    + '<section class="tu-card"><h3>Matrículas por ano de entrada</h3><div class="sub">Quantas matrículas entraram em cada ano</div>' + tuHbar((D.por_ano || []).slice(-8).reverse().map(x => ({nome: String(x.ano), v: x.n, cor: "var(--dado-1)"}))) + '</section></div>'
    + ((D.tipo_acesso || []).length > 1 ? '<section class="tu-card"><h3>Tipo de acesso</h3>' + tuHbar(tuTop(D.tipo_acesso, "n", 6)) + '</section>' : '');

  // turmas
  if(TS.length){
    const cols = [["Turma", t => '<button type="button" class="tu-lk" data-turma="' + esc(t.id) + '">' + esc(t.nome) + '</button>' + (t.edicao ? '<div class="hint">' + esc(t.edicao) + (t.polo ? ' · ' + esc(t.polo) : '') + '</div>' : '')],
      ["Situação", t => pill(t.situacao)], ["Período", t => t.inicio ? '<span class="cu-per">' + cuMes(t.inicio) + ' → ' + (t.fim ? cuMes(t.fim) : '?') + '</span>' : '—'],
      ["Ativas", t => num(t.ativas), 1], ["Total", t => num(t.total), 1], ["Concluídas", t => num(t.concluidas), 1], ["Saídas", t => t.saidas ? '<span class="mau-t">' + num(t.saidas) + '</span>' : '0', 1],
      ["Cronograma", t => t.crono_total ? '<span class="cu-prog"><i class="tu-mini"><i style="width:' + tuPct(t.crono_feitos, t.crono_total) + '%"></i></i>' + t.crono_feitos + '/' + t.crono_total + '</span>' : '—'],
      ["Moodle", t => t.conclusao === null || t.conclusao === undefined ? '—' : t.conclusao + '%', 1], ["Score", t => t.score || '—', 1]];
    if(F) cols.push(["Vencido", t => Number(t.vencido) > 0 ? '<span class="mau-t">' + moeda(t.vencido) + '</span>' : '—', 1]);
    const fim = t => /encerr|conclu|finaliz|hist[oó]r|cancel/i.test(t.situacao || ""), abertas = TS.filter(t => !fim(t)), fechadas = TS.filter(fim);
    const linhas = l => l.map(t => '<tr data-turma="' + esc(t.id) + '"' + (fim(t) ? ' class="passado"' : '') + '>' + cols.map(c => '<td' + (c[2] ? ' class="n"' : '') + '>' + c[1](t) + '</td>').join("") + '</tr>').join("");
    h += sec("turmas", "grid", "Turmas (" + TS.length + ")", num(abertas.length) + " em andamento ou a começar · " + num(fechadas.length) + " encerradas · toque na turma para abrir a análise dela")
      + '<div class="tblw"><table class="dt cu-tb"><thead><tr>' + cols.map(c => '<th' + (c[2] ? ' class="n"' : '') + '>' + esc(c[0]) + '</th>').join("") + '</tr></thead><tbody>'
      + linhas(abertas.length ? abertas : fechadas) + '</tbody>'
      + (fechadas.length && abertas.length ? '<tbody class="cu-fech" hidden>' + linhas(fechadas) + '</tbody>' : '') + '</table></div>'
      + (fechadas.length && abertas.length ? '<button type="button" class="btn sm cu-mais" data-cu-fech="1">Mostrar as ' + num(fechadas.length) + ' turmas encerradas</button>' : '');
  }
  if(edC.length) h += '<section class="tu-card" style="margin-top:12px"><h3>' + P.icon("grid") + 'Edições (' + edC.length + ')</h3>' + tabelaHtml([["Edição", x => '<b>' + esc(x.NomeEdicao || x.IDEdicao) + '</b>'], ["Situação", x => pill(x.SituacaoEdicao)], ["Turmas", x => String(TS.filter(t => t.edicao === (x.NomeEdicao || x.IDEdicao) || t.edicao === x.IDEdicao).length), 1], ["", x => pode ? cadBtnEditar("cad-edicoes", x.IDEdicao) : ""]], edC) + '</section>';

  // agenda
  const edita = typeof CALED !== "undefined" && CALED.edita;
  h += sec("agenda", "cal", "Agenda do curso", ag.length ? num(agFut) + " próximos de " + num(ag.length) + " eventos do Calendário educacional · toque para abrir" : "Nenhum evento no Calendário educacional")
    + (edita ? '<div class="ag-acoes"><button class="btn sm" type="button" data-cal-novo="1" data-curso="' + esc(id) + '">Novo evento</button><a class="btn sm" href="#cal-importar" data-imp-curso="' + esc(id) + '">Importar eventos</a></div>' : '')
    + '<section class="tu-card">' + agendaLista(ag) + '</section>'
    + ((CR.proximos || []).length ? '<section class="tu-card"><h3>' + P.icon("clock") + 'Próximas aulas no cronograma</h3><div class="sub">' + num(CR.feitos) + ' de ' + num(CR.total) + ' aulas e atividades já aconteceram, somando as turmas</div><ol class="tu-crono">'
      + CR.proximos.map(x => '<li><time>' + fds(x.data).slice(0, 5) + '<small>' + esc(x.hora || "") + '</small></time><span><b>' + esc(x.disciplina || "") + '</b><small>' + esc([turmaNome(x.turma), x.tipo, x.professores].filter(Boolean).join(" · ")) + '</small></span></li>').join("") + '</ol></section>' : '');

  // professores
  if(PR.length){
    const maxA = Math.max(...PR.map(p => p.aulas));
    h += sec("prof", "user", "Professores (" + PR.length + ")", "Quem dá aula no curso, pelo cronograma das turmas")
      + '<ul class="cu-profs">' + PR.map(p => '<li><span class="tu-av">' + esc(String(p.nome).trim().split(/\s+/).map((x, i, a) => i === 0 || i === a.length - 1 ? x[0] : "").join("").toUpperCase()) + '</span>'
        + '<div class="cu-pn"><b>' + esc(p.nome) + '</b><small>' + num(p.aulas) + ' aula(s) · ' + num(p.feitas) + ' dada(s) · ' + num(p.turmas) + ' turma(s) · ' + num(p.disciplinas) + ' disciplina(s)</small>'
        + '<i class="tu-mini cu-pb"><i style="width:' + Math.round(p.aulas / maxA * 100) + '%"></i></i>'
        + ((p.lista_disc || []).length ? '<small class="cu-pd" title="' + esc(p.lista_disc.join(" · ")) + '">' + esc(p.lista_disc.slice(0, 3).join(" · ")) + (p.disciplinas > 3 ? ' e mais ' + (p.disciplinas - 3) : '') + '</small>' : '')
        + '<div class="cu-pdt">' + (p.proxima ? '<span class="pill v">próxima aula ' + fds(p.proxima) + '</span>' : '') + (p.ultima ? '<small>última ' + fds(p.ultima) + '</small>' : '') + '</div></div></li>').join("") + '</ul>';
  }
  if(ds.length) h += '<section class="tu-card" style="margin-top:12px"><h3>' + P.icon("book") + 'Disciplinas no catálogo (' + ds.length + ')</h3>' + tabelaHtml([["Disciplina", x => esc(x.Disciplina)], ["Categoria", x => esc(x.Categoria || "")], ["Edições", x => esc(x.EdicoesObservadas || "")], ["Produção", x => pill(x.SituacaoProducao)]], ds) + '</section>';

  // educacional
  const acc = [["Até 7 dias", A.ate7, "var(--dado-1)"], ["8 a 15 dias", A.ate15, "var(--dado-1)"], ["16 a 30 dias", A.ate30, "var(--dado-2)"], ["31 a 60 dias", A.ate60, "var(--atencao)"], ["Mais de 60 dias", A.mais60, "var(--critico)"], ["Nunca acessou", A.nunca, "var(--critico)"]];
  const CC = E.conclusao || {};
  h += sec("edu", "educacional", "Educacional", "Moodle, documentação e score dos alunos ativos de todas as turmas")
    + (E.com_moodle ? '<div class="tu-g2"><section class="tu-card"><h3>Último acesso ao Moodle</h3><div class="sub">' + num(E.com_moodle) + ' matrículas ativas com o curso no Moodle</div>' + tuHbar(acc.map(([nome, v, cor]) => ({nome, v: v || 0, cor}))) + '</section>'
      + '<section class="tu-card"><h3>Atividades concluídas</h3><div class="sub">Média do curso: ' + pct1(E.media_conclusao) + '</div>'
      + tuHbar([["Menos de 25%", CC.f0], ["25% a 49%", CC.f25], ["50% a 74%", CC.f50], ["75% ou mais", CC.f75]].map(([nome, v], i) => ({nome, v: v || 0, cor: ["var(--dado-2)", "var(--dado-1)", "var(--dado-1)", "var(--dado-3)"][i]}))) + '</section></div>'
      : '<section class="tu-card"><div class="sub">Sem dados do Moodle para os alunos ativos deste curso.</div></section>')
    + '<div class="tu-g2"><section class="tu-card"><h3>Documentação</h3><div class="sub">Entrega dos documentos no Moodle</div>'
      + (Object.keys(docs).length ? tuPilha([["Aprovado", "var(--dado-3)"], ["Em análise", "var(--dado-1)"], ["Necessita ajustes", "var(--atencao)"], ["Pendente", "var(--critico)"]].map(([k, cor]) => ({nome: k, n: docs[k] || 0, cor}))
        .concat(Object.entries(docs).filter(([k]) => !["Aprovado", "Em análise", "Necessita ajustes", "Pendente"].includes(k)).map(([k, n]) => ({nome: k, n, cor: COR.outro})))) : '<p class="hint">Este curso não pede documentação no Moodle.</p>') + '</section>'
    + '<section class="tu-card"><h3>Score Wainer dos ativos</h3><div class="sub">Média ' + (D.score_medio || "—") + ' · <a href="../diretoria/#score">como é calculado</a></div>'
      + tuPilha([["Excelente", "var(--dado-3)"], ["Bom", "var(--dado-1)"], ["Atenção", "var(--atencao)"], ["Risco alto", "var(--critico)"]].map(([k, cor]) => ({nome: k, n: fx[k] || 0, cor}))) + '</section></div>';

  // financeiro
  if(F){
    const sit = F.situacao || {};
    h += sec("fin", "wallet", "Financeiro", "Contratos e parcelas de todas as matrículas do curso")
      + '<div class="tu-kpis">' + kpi("coins", tuK(F.contratado), "contratado", num(F.contratos) + " contratos · ticket médio " + moeda(F.ticket))
      + kpi("check", tuK(F.recebido), "recebido", tuPct(F.recebido, F.contratado) + "% do contratado")
      + kpi("cal", tuK(F.aberto), "a receber", "parcelas em aberto")
      + kpi("alert", tuK(F.vencido), "vencido", num(F.inadimplentes) + " contrato(s) · " + num(F.renegociados) + " renegociado(s)", F.vencido ? "mau" : "")
      + (F.baixado_cancel ? kpi("out", tuK(F.baixado_cancel), "baixado por cancelamento", "parcelas que deixaram de existir") : '') + '</div>'
      + '<section class="tu-card"><h3>Parcelas por mês</h3><div class="sub">Previsto (vencimento) × recebido (pagamento), 12 meses para trás e 6 para frente. O mês atual está destacado.</div>' + tuParcelas(D.parcelas || [], D.hoje)
        + tuLeg([["Previsto", "var(--dado-2)"], ["Recebido", "var(--dado-1)"], ["Vencido em aberto", "var(--critico)"]]) + '</section>'
      + '<div class="tu-g2"><section class="tu-card"><h3>Situação financeira dos contratos</h3>' + tuPilha([["Quitado", "var(--dado-3)"], ["Em dia (parcelas a vencer)", "var(--dado-1)"], ["Inadimplente (títulos vencidos)", "var(--critico)"], ["Encerrado com títulos baixados", "var(--dado-2)"]].map(([k, cor]) => ({nome: k.replace(" (parcelas a vencer)", "").replace(" (títulos vencidos)", ""), n: sit[k] || 0, cor}))
          .concat(Object.entries(sit).filter(([k]) => !["Quitado", "Em dia (parcelas a vencer)", "Inadimplente (títulos vencidos)", "Encerrado com títulos baixados"].includes(k)).map(([k, n]) => ({nome: k, n, cor: COR.outro})))) + '</section>'
      + '<section class="tu-card"><h3>Forma de pagamento</h3><div class="sub">Contratos por forma de pagamento da venda</div>' + tuHbar(tuTop(F.forma || [], "n", 6)) + '</section></div>'
      + '<div class="tu-g2"><section class="tu-card"><h3>Canal de venda</h3>' + tuHbar(tuTop(F.canal || [], "n", 7)) + '</section>'
      + '<section class="tu-card"><h3>Consultora</h3>' + tuHbar(tuTop(F.consultor || [], "n", 7)) + '</section></div>';
  }

  // movimentações
  const MV = D.mov || {}, tipos = MV.por_tipo || {};
  h += sec("mov", "stairs", "Movimentações", "Pedidos de cancelamento, trancamento, transferência e retenção no curso")
    + '<div class="tu-kpis">' + (Object.keys(tipos).length ? Object.entries(tipos).sort((a, b) => b[1] - a[1]).map(([k, n]) => kpi(/cancel/i.test(k) ? "out" : /tranc/i.test(k) ? "clock" : /reten/i.test(k) ? "shield" : "compass", num(n), k.toLowerCase(), "")).join("") : kpi("check", "0", "movimentações", "nenhum pedido registrado")) + '</div>'
    + (Object.keys(tipos).length ? '<div class="tu-g2"><section class="tu-card"><h3>Motivos mais comuns</h3>' + tuHbar((MV.por_motivo || []).map(x => ({nome: x.motivo, v: x.n, cor: COR.canc}))) + '</section>'
      + '<section class="tu-card"><h3>Situação dos pedidos</h3>' + tuHbar(Object.entries(MV.por_status || {}).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({nome: k, v: n, cor: /retid|regulariz/i.test(k) ? "var(--dado-3)" : /tratativa|solicit/i.test(k) ? "var(--atencao)" : COR.canc}))) + '</section></div>'
      + '<section class="tu-card"><h3>Últimas movimentações</h3><ul class="tu-movs">' + (MV.lista || []).map(x => '<li><time>' + fds(x.data) + '</time><div><b>' + esc(x.tipo || "") + ' · <button type="button" class="tu-lk" data-aluno="' + esc(x.id_aluno || "") + '">' + esc(x.aluno || "") + '</button></b><small>' + esc([x.turma ? turmaNome(x.turma) : "", x.motivo, x.status].filter(Boolean).join(" · ")) + '</small>' + (x.detalhe ? '<p>' + esc(x.detalhe) + (x.detalhe.length >= 200 ? "…" : "") + '</p>' : '') + '</div></li>').join("") + '</ul></section>' : '');

  // alunos
  const nLista = (D.alunos || []).length;
  h += sec("alunos", "users", "Alunos do curso", "Toque no aluno para abrir a ficha" + (D.alunos_total > nLista ? " · a lista traz todos os ativos e as " + num(nLista - at) + " matrículas não ativas mais recentes (de " + num(D.alunos_total) + ")" : "")) + '<div id="cu-al"></div>';
  m.innerHTML += h;
  pintarAlunosCurso();
}

const CU_F = [["ativos", "Ativos", a => a.status === "Ativa"], ["vencido", "Parcela vencida", a => Number(a.vencido) > 0],
  ["acvenc", "Acesso vencido", a => a.status === "Ativa" && a.fim_acesso && dataBR(a.fim_acesso) < hoje],
  ["acprox", "Acesso vence em 30 dias", a => { const d = a.status === "Ativa" && a.fim_acesso && dataBR(a.fim_acesso); return d && d >= hoje && (d - hoje) / 864e5 <= 30; }],
  ["sumidos", "Sem acesso há 30+ dias", a => a.status === "Ativa" && a.eng && a.eng !== "Sem ID Moodle" && (a.dias === null || a.dias > 30)],
  ["doc", "Documentação pendente", a => a.status === "Ativa" && a.doc === "Pendente"], ["score", "Score em atenção ou risco", a => a.status === "Ativa" && /Atenção|Risco/.test(a.faixa || "")],
  ["semturma", "Sem turma", a => !a.turma], ["saiu", "Saíram", a => /cancel|tranc|transf/i.test(a.status || "")], ["conc", "Concluídos", a => /conclu/i.test(a.status || "")], ["tudo", "Todas da lista", () => true]];
function pintarAlunosCurso(){
  const box = $("cu-al"); if(!box || !CU.d) return;
  const l = CU.d.alunos || [], fin = !!CU.d.fin, f = CU_F.find(x => x[0] === CU.f) || CU_F[0], q = CU.q.toLowerCase();
  const turmas = [...new Set(l.map(a => a.turma).filter(Boolean))].sort((a, b) => String(turmaNome(a)).localeCompare(turmaNome(b), "pt-BR"));
  const base = l.filter(a => !CU.turma || a.turma === CU.turma);
  const vis = base.filter(f[2]).filter(a => !q || String(a.nome || "").toLowerCase().includes(q)).sort((a, b) => String(a.nome || "").localeCompare(b.nome || "", "pt-BR"));
  const fxCls = fx => ({"Excelente": "v", "Bom": "v", "Atenção": "a", "Risco alto": "r"}[fx] || "");
  const MAX = 500;
  box.innerHTML = '<div class="tu-filtros"><div class="cu-fl"><input type="search" id="cu-q" placeholder="Buscar aluno" value="' + esc(CU.q) + '">'
      + (turmas.length > 1 ? '<select class="sel" id="cu-turma"><option value="">Turma: todas</option>' + turmas.map(t => '<option value="' + esc(t) + '"' + (t === CU.turma ? " selected" : "") + '>' + esc(turmaNome(t)) + '</option>').join("") + '</select>' : '') + '</div>'
      + '<div class="tu-chips">' + CU_F.filter(x => (fin || x[0] !== "vencido") && (x[0] === CU.f || ["ativos", "tudo"].includes(x[0]) || base.some(x[2]))).map(([k, n, fn]) => '<button type="button" class="chip" data-cu-f="' + k + '" aria-pressed="' + (k === f[0]) + '">' + n + ' <em>' + num(base.filter(fn).length) + '</em></button>').join("") + '</div></div>'
    + (vis.length ? '<ul class="tu-als">' + vis.slice(0, MAX).map(a => '<li><button type="button" data-aluno="' + esc(a.id) + '"><span class="tu-av">' + esc(String(a.nome || "?").trim().split(/\s+/).map((p, i, arr) => i === 0 || i === arr.length - 1 ? p[0] : "").join("").toUpperCase()) + '</span>'
      + '<span class="tu-an"><b>' + esc(a.nome || a.id) + '</b><small>' + (a.status !== "Ativa" ? pill(a.status) + ' ' : '') + esc(a.turma ? turmaNome(a.turma) + ' · ' : '') + 'desde ' + fds(a.entrada) + (a.fim_acesso ? ' · acesso até ' + fds(a.fim_acesso) : '') + '</small></span>'
      + '<span class="tu-am">' + (a.eng ? '<span title="Atividades concluídas no Moodle"><i class="tu-mini"><i style="width:' + Math.min(100, a.conclusao || 0) + '%"></i></i>' + (a.conclusao === null || a.conclusao === undefined ? "—" : Math.round(a.conclusao) + "%") + '</span>'
      + '<span class="' + (a.dias === null || a.dias > 30 ? "mau-t" : a.dias > 15 ? "at-t" : "") + '">' + P.icon("clock") + (a.dias === null || a.dias === undefined ? (a.eng === "Nunca acessou" ? "nunca entrou" : "—") : a.dias + "d") + '</span>' : '')
      + (a.doc ? '<span>' + P.icon("note") + '<em class="' + (a.doc === "Aprovado" ? "ok-t" : a.doc === "Pendente" ? "mau-t" : "at-t") + '">' + esc(a.doc === "Necessita ajustes" ? "ajustes" : a.doc.toLowerCase()) + '</em></span>' : '')
      + (a.score ? '<span class="pill ' + fxCls(a.faixa) + '">' + a.score + '</span>' : '')
      + (fin && Number(a.vencido) > 0 ? '<span class="pill r">' + moeda(a.vencido) + ' vencido</span>' : '') + '</span>' + P.icon("seta") + '</button></li>').join("") + '</ul>'
      + (vis.length > MAX ? '<p class="hint">Mostrando ' + MAX + ' de ' + num(vis.length) + '. Use a busca ou o filtro de turma para achar os outros.</p>' : '') : '<div class="vazio">Nenhum aluno neste filtro.</div>');
}
document.addEventListener("click", e => {
  const f = e.target.closest("[data-cu-f]"); if(f){ CU.f = f.dataset.cuF; pintarAlunosCurso(); const a = $("cu-alunos"); if(a && f.closest(".tu-alertas")) a.scrollIntoView({behavior: "smooth", block: "start"}); return; }
  const fe = e.target.closest("[data-cu-fech]"); if(fe){ const tb = document.querySelector(".cu-fech"); if(tb){ tb.hidden = !tb.hidden; fe.textContent = tb.hidden ? fe.textContent.replace("Esconder", "Mostrar") : fe.textContent.replace("Mostrar", "Esconder"); } return; }
  const ir = e.target.closest("[data-cu-ir]"); if(ir){ e.preventDefault(); const s = $("cu-" + ir.dataset.cuIr); if(s) s.scrollIntoView({behavior: "smooth", block: "start"}); return; }
});
document.addEventListener("change", e => { if(e.target.id === "cu-turma"){ CU.turma = e.target.value; pintarAlunosCurso(); } });
document.addEventListener("input", e => { if(e.target.id !== "cu-q") return; CU.q = e.target.value; clearTimeout(CU.t); CU.t = setTimeout(() => { const pos = e.target.selectionStart; pintarAlunosCurso(); const i = $("cu-q"); if(i){ i.focus(); i.setSelectionRange(pos, pos); } }, 200); });
