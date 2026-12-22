/* ---------- telas ---------- */
let SCORE_T = null;
async function scoreTurmas(){ if(!SCORE_T){ const {data} = await sb.rpc("cora_turmas_score"); SCORE_T = {}; (data || []).forEach(x => SCORE_T[x.id_turma] = x); } return SCORE_T; }
const faixaDe = s => s > 800 ? ["Excelente", "ex"] : s > 600 ? ["Bom", "bo"] : s > 300 ? ["Atenção", "at"] : ["Risco alto", "ri"];
async function telaPainel(m){
  const [turmas, , crono, cal, sc] = await Promise.all([tabela("turmas"), tabela("cursos"), tabela("cronogramas"), aba("CALENDARIO_GERAL"), scoreTurmas().catch(() => ({}))]);
  const r = await resumo();
  const ord = st.f.ord || "ativos";
  let l = turmas.filter(emAndamento);
  if(st.f.curso) l = l.filter(t => t.IDCurso === st.f.curso);
  l = l.filter(t => busca(t, st.q));
  const scoreDe = t => (sc[t.IDTurma] || {}).score_medio || 0;
  l.sort(ord === "score" ? (a, b) => scoreDe(b) - scoreDe(a) : ord === "score-baixo" ? (a, b) => (scoreDe(a) || 9999) - (scoreDe(b) || 9999) : ord === "nome" ? (a, b) => String(a.NomeExibicao || a.IDTurma).localeCompare(String(b.NomeExibicao || b.IDTurma), "pt-BR") : (a, b) => ativos(r, b.IDTurma) - ativos(r, a.IDTurma));
  const totAt = l.reduce((s, t) => s + ativos(r, t.IDTurma), 0);
  // score médio geral, ponderado pelos alunos com score
  let sN = 0, sS = 0; l.forEach(t => { const x = sc[t.IDTurma]; if(x){ sN += Number(x.alunos); sS += x.score_medio * Number(x.alunos); } });
  const geral = sN ? Math.round(sS / sN) : null;
  const atencao = l.filter(t => scoreDe(t) && scoreDe(t) <= 600).length;
  let h = '<div class="tp-resumo"><div>' + P.icon("educacional") + '<b>' + l.length + '</b><span>turmas em andamento</span></div><div>' + P.icon("users") + '<b>' + num(totAt) + '</b><span>alunos ativos</span></div>'
    + (geral ? '<div class="tp-sc ' + faixaDe(geral)[1] + '">' + P.icon("gauge") + '<b>' + geral + '</b><span>Score Wainer médio · ' + faixaDe(geral)[0].toLowerCase() + '</span></div>' : '')
    + (atencao ? '<div>' + P.icon("alert") + '<b>' + atencao + '</b><span>turma(s) com score médio em atenção</span></div>' : '') + '</div>'
    + '<div class="bar"><input type="search" id="q" placeholder="Buscar turma" value="' + esc(st.q) + '">' + selecao("curso", "Curso", unicos(turmas.filter(emAndamento), "IDCurso"), st.f.curso)
    + '<select class="sel" data-f="ord">' + [["ativos", "Mais alunos ativos"], ["score", "Maior score médio"], ["score-baixo", "Menor score médio"], ["nome", "Nome da turma"]].map(([k, n]) => '<option value="' + k + '"' + (k === ord ? " selected" : "") + '>Ordenar: ' + n + '</option>').join("") + '</select></div><div class="tp-grade">';
  h += l.map(t => {
    const rr = r[t.IDTurma] || {}, cr = crono.filter(c => c.IDTurma === t.IDTurma), x = sc[t.IDTurma];
    const feitos = cr.filter(c => { const d = dataBR(c.DataEvento); return d && d < hoje; }).length;
    const pc = cr.length ? Math.round(feitos / cr.length * 100) : null;
    const prox = cal.filter(e => (e.IDTurma === t.IDTurma || String(e.IDTurmasVinculadas || "").split(/[,;]\s*/).includes(t.IDTurma)) && dataBR(e.DataEvento) >= hoje).sort((a, b) => dataBR(a.DataEvento) - dataBR(b.DataEvento))[0];
    const at = rr.Ativa || 0, tot = Object.values(rr).reduce((a, n) => a + n, 0), conc = rr["Concluída"] || 0;
    const fx = x ? faixaDe(x.score_medio) : null, ft = x ? Number(x.alunos) : 0;
    const barra = x ? '<div class="tp-fx" title="Excelente ' + x.excelente + ' · Bom ' + x.bom + ' · Atenção ' + x.atencao + ' · Risco alto ' + x.risco + '">' + [["ex", x.excelente], ["bo", x.bom], ["at", x.atencao], ["ri", x.risco]].filter(y => +y[1]).map(([k, n]) => '<i class="' + k + '" style="width:' + (n / ft * 100) + '%"></i>').join("") + '</div>' : '';
    return '<button type="button" class="tp-card" data-turma="' + esc(t.IDTurma) + '">'
      + '<div class="tp-top"><div class="tp-tit"><small>' + esc(cursoNome(t.IDCurso)) + (t.Polo ? ' · ' + esc(t.Polo) : '') + '</small><b>' + esc(t.NomeExibicao || t.NomeTurma || t.IDTurma) + '</b></div>'
      + (x ? '<div class="tp-score ' + fx[1] + '" title="Score Wainer médio de ' + ft + ' aluno(s) ativo(s): ' + fx[0] + '"><b>' + x.score_medio + '</b><small>score</small></div>' : '<div class="tp-score vz"><b>—</b><small>score</small></div>') + '</div>'
      + barra
      + '<div class="tp-nums"><div class="tp-at"><b>' + num(at) + '</b><span>ativos</span></div>'
      + [["trancados", rr.Trancada || 0], ["cancelados", rr.Cancelada || 0], conc ? ["concluídos", conc] : null].filter(Boolean).map(([n, v]) => '<div><b>' + num(v) + '</b><span>' + n + '</span></div>').join("")
      + (tot ? '<div class="tp-ret" title="Retenção: quem não cancelou nem transferiu"><b>' + Math.round(100 - ((rr.Cancelada || 0) + (rr.Transferida || 0)) / tot * 100) + '%</b><span>retenção</span></div>' : '') + '</div>'
      + (pc !== null ? '<div class="tp-crono"><span>Cronograma</span><b>' + feitos + ' de ' + cr.length + '</b><div class="tu-bar"><i style="width:' + pc + '%"></i></div></div>' : '')
      + (prox ? '<div class="tp-prox">' + P.icon("cal") + '<span><b>' + esc(prox.TituloEvento || prox.TipoEvento || "Evento") + '</b><small>' + fds(prox.DataEvento) + (prox.HoraInicio ? ' às ' + esc(prox.HoraInicio) : '') + (prox.Professor ? ' · ' + esc(prox.Professor) : '') + '</small></span></div>' : '')
      + '<div class="tp-ver">Ver análise da turma ' + P.icon("seta") + '</div></button>';
  }).join("") + '</div>' + (l.length ? '' : '<div class="empty">Nenhuma turma encontrada.</div>');
  m.innerHTML += h;
}
async function telaTurmas(m){
  const pode = await cadPrep("cad-turmas"); const turmas = await tabela("turmas"); await tabela("cursos"); const r = await resumo();
  const sit = st.f.sit === undefined ? "Em andamento" : st.f.sit;
  let l = turmas.filter(t => (!sit || (t.SituacaoTurma || "") === sit) && (!st.f.curso || t.IDCurso === st.f.curso) && (!st.f.polo || t.Polo === st.f.polo) && busca(t, st.q));
  l.sort((a, b) => (dataBR(b.DataInicio) || 0) - (dataBR(a.DataInicio) || 0));
  LISTA = l; ABRIR = t => { location.hash = "turma/" + encodeURIComponent(t.IDTurma); scrollTo(0, 0); };
  m.innerHTML += '<div class="bar"><input type="search" id="q" placeholder="Buscar turma, curso, professor" value="' + esc(st.q) + '">' + selecao("sit", "Situação", unicos(turmas.filter(t => (!st.f.curso || t.IDCurso === st.f.curso) && (!st.f.polo || t.Polo === st.f.polo)), "SituacaoTurma"), sit) + selecao("curso", "Curso", unicos(turmas.filter(t => (!sit || (t.SituacaoTurma || "") === sit) && (!st.f.polo || t.Polo === st.f.polo)), "IDCurso"), st.f.curso) + selecao("polo", "Polo", unicos(turmas.filter(t => (!sit || (t.SituacaoTurma || "") === sit) && (!st.f.curso || t.IDCurso === st.f.curso)), "Polo"), st.f.polo) + '<span class="hint">' + l.length + ' turmas</span>' + cadBtnNovo("cad-turmas", pode) + '</div>'
    + tabelaHtml([["Turma", t => '<b>' + esc(t.NomeExibicao || t.NomeTurma || t.IDTurma) + '</b>'], ["Curso", t => esc(cursoNome(t.IDCurso))], ["Polo", t => esc(t.Polo || "—")], ["Situação", t => pill(t.SituacaoTurma)], ["Início", t => fds(t.DataInicio)], ["Fim", t => fds(t.DataFim)], ["Ativos", t => ativos(r, t.IDTurma), 1]], l);
}
async function fichaTurma(id){
  const [turmas, crono, cal, ed, coortes] = await Promise.all([tabela("turmas"), tabela("cronogramas"), aba("CALENDARIO_GERAL"), aba("EDIÇÕES"), aba("COORTES_MOODLE")]);
  const t = turmas.find(x => x.IDTurma === id) || {IDTurma: id}; const r = (await resumo())[id] || {};
  const e = ed.find(x => x.IDTurma === id);
  const cr = crono.filter(c => c.IDTurma === id).sort((a, b) => (dataBR(a.DataEvento) || 0) - (dataBR(b.DataEvento) || 0));
  const evs = cal.filter(x => x.IDTurma === id || String(x.IDTurmasVinculadas || "").split(/[,;]\s*/).includes(id)).filter(x => dataBR(x.DataEvento) >= hoje).sort((a, b) => dataBR(a.DataEvento) - dataBR(b.DataEvento)).slice(0, 8);
  const co = coortes.filter(x => x.IDTurma === id);
  let extra = '<h2 class="sec">Matrículas</h2><div class="chips">' + (Object.keys(r).length ? Object.entries(r).sort((a, b) => b[1] - a[1]).map(([k, v]) => pill(k + ": " + v)).join("") : '<span class="hint">Nenhuma matrícula.</span>') + '</div>';
  if(cr.length) extra += '<h2 class="sec">Cronograma (' + cr.length + ')</h2>' + tabelaHtml([["#", c => esc(c.Ordem || "")], ["Data", c => fds(c.DataEvento) + (c.HoraInicio ? ' ' + esc(c.HoraInicio) : '')], ["Disciplina", c => esc(c.NomeDisciplina || "")], ["Tipo", c => esc(c.TipoAula || c.TipoConteudo || "")], ["Professores", c => esc(c.Professores || "")]], cr, c => { const d = dataBR(c.DataEvento); return d && d < hoje ? "passado" : ""; });
  if(evs.length) extra += '<h2 class="sec">Próximos eventos</h2>' + tabelaHtml([["Data", x => fds(x.DataEvento) + (x.HoraInicio ? ' ' + esc(x.HoraInicio) : '')], ["Evento", x => esc(x.TituloEvento || x.TipoEvento || "")], ["Professor", x => esc(x.Professor || "")], ["Suporte", x => esc(x.Suporte || "")]], evs);
  if(co.length) extra += '<h2 class="sec">Coortes no Moodle</h2><div class="chips">' + co.map(x => pill(x.NomeCoorte + " · " + (x.QtdMembros || 0) + " membros")).join("") + '</div>';
  ficha(t.NomeExibicao || t.NomeTurma || id, cursoNome(t.IDCurso), [["Situação", t.SituacaoTurma], ["Curso", cursoNome(t.IDCurso)], ["Edição", e && e.NomeEdicao], ["Polo", t.Polo], ["Início", fds(t.DataInicio)], ["Fim", fds(t.DataFim)], ["Professores", t.Professores], ["CNPJ", t.CNPJ], ["Total de matrículas (edição)", e && e.H_TotalMatriculas]], extra);
}
async function telaCursos(m){
  const pode = await cadPrep("cad-cursos"); const [cursos, turmas] = await Promise.all([tabela("cursos", "NomeCurso"), tabela("turmas")]);
  let l = cursos.filter(c => (!st.f.cat || c.CategoriaCurso === st.f.cat) && (!st.f.sit || c.Situacao === st.f.sit) && busca(c, st.q));
  LISTA = l; ABRIR = c => fichaCurso(c.IDCurso);
  m.innerHTML += '<div class="bar"><input type="search" id="q" placeholder="Buscar curso" value="' + esc(st.q) + '">' + selecao("cat", "Categoria", unicos(cursos, "CategoriaCurso"), st.f.cat) + selecao("sit", "Situação", unicos(cursos, "Situacao"), st.f.sit) + '<span class="hint">' + l.length + ' cursos</span>' + cadBtnNovo("cad-cursos", pode) + '</div>'
    + tabelaHtml([["Curso", c => '<b>' + esc(c.NomeCurso) + '</b>' + (c.NomeCurto && c.NomeCurto !== c.NomeCurso ? '<div class="hint">' + esc(c.NomeCurto) + '</div>' : '')], ["Categoria", c => esc(c.CategoriaCurso || "")], ["Modelo de acesso", c => esc(c.ModeloAcesso || "")], ["Tempo de acesso", c => esc(c.TempoAcesso || "")], ["Situação", c => pill(c.Situacao)], ["Turmas", c => turmas.filter(t => t.IDCurso === c.IDCurso).length, 1], ["Em andamento", c => turmas.filter(t => t.IDCurso === c.IDCurso && emAndamento(t)).length, 1]], l);
}
async function fichaCurso(id){
  const [cursos, turmas, cat, cal, eds, pode] = await Promise.all([tabela("cursos"), tabela("turmas"), tabela("cora_catalogo_disciplinas"), aba("CALENDARIO_GERAL").catch(() => []), tabela("cora_edicoes").catch(() => []), cadPrep("cad-cursos"), typeof calEdInit === "function" ? calEdInit() : null]);
  const c = cursos.find(x => x.IDCurso === id) || {IDCurso: id};
  const ts = turmas.filter(t => t.IDCurso === id).sort((a, b) => (dataBR(b.DataInicio) || 0) - (dataBR(a.DataInicio) || 0));
  const ds = cat.filter(x => x.IDCurso === id);
  let extra = '<h2 class="sec">Turmas (' + ts.length + ')</h2>' + (ts.length ? '<div class="chips">' + ts.map(t => '<button class="chip" type="button" data-turma="' + esc(t.IDTurma) + '">' + esc(t.NomeExibicao || t.IDTurma) + ' · ' + esc(t.SituacaoTurma || "") + '</button>').join("") + '</div>' : '<p class="hint">Nenhuma turma.</p>');
  const edC = eds.filter(x => x.IDCurso === id).sort((a, b) => String(b.IDEdicao).localeCompare(a.IDEdicao));
  if(edC.length) extra += '<h2 class="sec">Edições (' + edC.length + ')</h2>' + tabelaHtml([["Edição", x => '<b>' + esc(x.NomeEdicao || x.IDEdicao) + '</b>'], ["Situação", x => pill(x.SituacaoEdicao)], ["Turmas", x => String(ts.filter(t => t.IDEdicao === x.IDEdicao).length), 1], ["", x => pode ? cadBtnEditar("cad-edicoes", x.IDEdicao) : ""]], edC);
  if(ds.length) extra += '<h2 class="sec">Disciplinas no catálogo (' + ds.length + ')</h2>' + tabelaHtml([["Disciplina", x => esc(x.Disciplina)], ["Categoria", x => esc(x.Categoria || "")], ["Edições", x => esc(x.EdicoesObservadas || "")], ["Produção", x => pill(x.SituacaoProducao)]], ds);
  // agenda do curso (eventos do calendário ligados ao curso ou às turmas dele)
  const ag = eventosDoCurso(cal, id, ts.map(t => t.IDTurma)), agFut = ag.filter(e => dataBR(e.DataEvento) >= hoje).length;
  const edita = typeof CALED !== "undefined" && CALED.edita;
  extra = '<h2 class="sec">Agenda do curso (' + ag.length + (ag.length ? ' · ' + agFut + ' próximos' : '') + ')</h2>'
    + (edita ? '<div class="ag-acoes"><button class="btn sm" type="button" data-cal-novo="1" data-curso="' + esc(id) + '">Novo evento</button><a class="btn sm" href="#cal-importar" data-imp-curso="' + esc(id) + '">Importar eventos</a></div>' : '')
    + agendaLista(ag) + extra;
  extra = cadAcoes([pode && cadBtnEditar("cad-cursos", id, "Editar curso"), pode && '<button class="btn sm" type="button" data-cad-novo="cad-turmas" data-curso="' + esc(id) + '">Nova turma</button>', pode && '<button class="btn sm" type="button" data-cad-novo="cad-edicoes" data-curso="' + esc(id) + '">Nova edição</button>', pode && '<button class="btn sm" type="button" data-cad-novo="cad-catalogo" data-curso="' + esc(id) + '">Nova disciplina no catálogo</button>']) + extra;
  ficha(c.NomeCurso || id, c.CategoriaCurso || "", [["Nome curto", c.NomeCurto], ["Categoria", c.CategoriaCurso], ["Modelo de acesso", c.ModeloAcesso], ["Tempo de acesso", c.TempoAcesso], ["Tempo para certificação", c.TempoCertificacao], ["Situação", c.Situacao]], extra);
}
async function telaCatalogo(m){
  const pode = await cadPrep("cad-catalogo"); const cat = await tabela("cora_catalogo_disciplinas");
  let l = cat.filter(x => (!st.f.curso || x.IDCurso === st.f.curso) && (!st.f.cat || x.Categoria === st.f.cat) && (!st.f.tipo || x.TipoProduto === st.f.tipo) && busca(x, st.q));
  l.sort((a, b) => String(a.Disciplina || "").localeCompare(String(b.Disciplina || ""), "pt-BR"));
  LISTA = l; ABRIR = x => { if(pode) return cadForm("cad-catalogo", (D.cora_catalogo_disciplinas || []).find(y => y.IDDisciplinaBase === x.IDDisciplinaBase) || x); ficha(x.Disciplina, cursoNome(x.IDCurso), camposCora(x)); };
  m.innerHTML += '<div class="bar"><input type="search" id="q" placeholder="Buscar disciplina" value="' + esc(st.q) + '">' + selecao("curso", "Curso", unicos(cat, "IDCurso"), st.f.curso) + selecao("cat", "Categoria", unicos(cat, "Categoria"), st.f.cat) + selecao("tipo", "Produto", unicos(cat, "TipoProduto"), st.f.tipo) + '<span class="hint">' + l.length + ' disciplinas</span>' + cadBtnNovo("cad-catalogo", pode) + '</div>'
    + tabelaHtml([["Disciplina", x => '<b>' + esc(x.Disciplina) + '</b>'], ["Curso", x => esc(cursoNome(x.IDCurso))], ["Categoria", x => esc(x.Categoria || "")], ["Abrangência", x => esc(x.AbrangenciaObservada || "")], ["Edições", x => esc(x.EdicoesObservadas || "")], ["Produção", x => pill(x.SituacaoProducao)]], l);
}
async function telaCronogramas(m){
  const pode = await cadPrep("cad-cronogramas"); const [turmas, crono] = await Promise.all([tabela("turmas"), tabela("cronogramas")]);
  const comCrono = [...new Set(crono.map(c => c.IDTurma))];
  const opts = turmas.filter(t => comCrono.includes(t.IDTurma)).sort((a, b) => (emAndamento(b) - emAndamento(a)) || String(a.NomeExibicao).localeCompare(String(b.NomeExibicao)));
  if(!st.turma || !comCrono.includes(st.turma)) st.turma = (opts[0] || {}).IDTurma;
  const cr = crono.filter(c => c.IDTurma === st.turma && busca(c, st.q)).sort((a, b) => (dataBR(a.DataEvento) || 0) - (dataBR(b.DataEvento) || 0) || (+a.Ordem || 0) - (+b.Ordem || 0));
  LISTA = cr; ABRIR = c => pode ? cadForm("cad-cronogramas", c) : ficha(c.NomeDisciplina || "Aula", cursoTurma(c.IDTurma, c.IDCurso) + " · " + fds(c.DataEvento), camposCora(c));
  const feitos = cr.filter(c => { const d = dataBR(c.DataEvento); return d && d < hoje; }).length;
  m.innerHTML += '<div class="bar"><select class="sel" data-turma-sel="1" style="max-width:420px">' + opts.map(t => '<option value="' + esc(t.IDTurma) + '"' + (t.IDTurma === st.turma ? " selected" : "") + '>' + esc(cursoTurma(t.IDTurma, t.IDCurso) + (emAndamento(t) ? "" : " (" + (t.SituacaoTurma || "") + ")")) + '</option>').join("") + '</select><input type="search" id="q" placeholder="Buscar disciplina ou professor" value="' + esc(st.q) + '"><span class="hint">' + feitos + ' de ' + cr.length + ' já realizadas</span>' + cadBtnNovo("cad-cronogramas", pode, "Nova disciplina") + '</div>'
    + tabelaHtml([["#", c => esc(c.Ordem || "")], ["Data", c => fds(c.DataEvento)], ["Horário", c => esc([c.HoraInicio, c.HoraFim].filter(Boolean).join(" – "))], ["Disciplina", c => '<b>' + esc(c.NomeDisciplina || "") + '</b>'], ["Tipo", c => esc(c.TipoAula || c.TipoConteudo || "")], ["Modalidade", c => esc(c.Modalidade || "")], ["Professores", c => esc(c.Professores || "")]], cr, c => { const d = dataBR(c.DataEvento); return d && d < hoje ? "passado" : ""; });
}
/* Calendário › Agenda: visões Dia / Semana / Mês (como o calendário do marketing), semana começando no domingo,
   setas para andar, "Hoje" e seletor para ir direto a qualquer mês. Cores por família de evento (calTipo). */
const CV_DOW = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const cvHora = e => diaInteiro(e) ? "" : hm(e.HoraInicio);
const cvOrd = (a, b) => (diaInteiro(b) - diaInteiro(a)) || String(hm(a.HoraInicio)).localeCompare(hm(b.HoraInicio));
const cvIniSemana = d => { const x = new Date(d); x.setDate(x.getDate() - x.getDay()); x.setHours(0, 0, 0, 0); return x; };
const cvMai = s => s[0].toUpperCase() + s.slice(1);
async function telaAgenda(m){
  const cal = await aba("CALENDARIO_GERAL");
  if(!st.cv) st.cv = "mes";
  if(!st.cref) st.cref = new Date(hoje);
  const ref = st.cref, vista = st.cv;
  const evs = cal.filter(e => (!st.f.curso || e.IDCurso === st.f.curso) && (!st.f.tipoev || e.TipoEvento === st.f.tipoev) && busca(e, st.q));
  const porDia = {}; evs.forEach(e => { const d = dataBR(e.DataEvento); if(!d) return; (porDia[d.toDateString()] = porDia[d.toDateString()] || []).push(e); });
  Object.values(porDia).forEach(l => l.sort(cvOrd));
  LISTA = evs.filter(e => dataBR(e.DataEvento)).sort((a, b) => dataBR(a.DataEvento) - dataBR(b.DataEvento) || cvOrd(a, b)); ABRIR = null;
  const evHtml = e => { const [c, s2] = calTipo(e), h2 = cvHora(e);
    return '<div class="ev' + (/cancel/i.test(e.StatusEvento || "") ? ' cancelado' : '') + '" style="background:' + s2 + ';color:' + c + ';border-color:' + c + '" data-ev="' + esc(e.IDEvento) + '" title="' + esc([h2 || "Dia inteiro", limpa(e.TituloEvento), rotuloTurmas(e)].filter(Boolean).join(" · ")) + '">' + (h2 ? '<b>' + esc(h2) + '</b> ' : '') + esc(limpa(e.TituloEvento) || e.TipoEvento || "") + '</div>'; };
  // título do período
  let titulo;
  if(vista === "mes") titulo = cvMai(ref.toLocaleDateString("pt-BR", {month: "long", year: "numeric"}));
  else if(vista === "semana"){ const a = cvIniSemana(ref), b = new Date(a); b.setDate(a.getDate() + 6);
    titulo = a.getMonth() === b.getMonth() ? a.getDate() + " a " + b.getDate() + " de " + b.toLocaleDateString("pt-BR", {month: "long", year: "numeric"}) : a.toLocaleDateString("pt-BR", {day: "numeric", month: "short"}) + " a " + b.toLocaleDateString("pt-BR", {day: "numeric", month: "short", year: "numeric"}); }
  else titulo = cvMai(ref.toLocaleDateString("pt-BR", {weekday: "long", day: "numeric", month: "long", year: "numeric"}));
  const mesVal = ref.getFullYear() + "-" + String(ref.getMonth() + 1).padStart(2, "0");
  let h = '<div class="bar"><input type="search" id="q" placeholder="Buscar evento, professor, turma" value="' + esc(st.q) + '">' + selecao("curso", "Curso", unicos(cal.filter(e => !st.f.tipoev || e.TipoEvento === st.f.tipoev), "IDCurso"), st.f.curso) + selecao("tipoev", "Tipo", unicos(cal.filter(e => !st.f.curso || e.IDCurso === st.f.curso), "TipoEvento"), st.f.tipoev) + '</div>'
    + '<div class="cal-h cv-h"><button class="btn sm" type="button" data-cv-nav="-1" aria-label="Anterior">←</button><h2>' + esc(titulo) + '</h2><button class="btn sm" type="button" data-cv-nav="1" aria-label="Próximo">→</button>'
    + '<button class="chip" type="button" data-cv-nav="0">Hoje</button><label class="cv-ir" title="Ir para o mês">Ir para<input type="month" id="cv-mes" value="' + mesVal + '"></label>'
    + '<div class="seg cv-seg">' + [["dia", "Dia"], ["semana", "Semana"], ["mes", "Mês"]].map(([k, n]) => '<button type="button" data-cv-vista="' + k + '" aria-pressed="' + (vista === k) + '">' + n + '</button>').join("") + '</div></div>';
  if(vista === "mes"){
    const mes = ref.getMonth(), primeiro = new Date(ref.getFullYear(), mes, 1); primeiro.setDate(1 - primeiro.getDay());
    h += '<div class="cal">' + CV_DOW.map(d => '<div class="dow">' + d + '</div>').join("");
    for(let i = 0; i < 42; i++){
      const d = new Date(primeiro); d.setDate(primeiro.getDate() + i);
      if(i >= 35 && d.getMonth() !== mes) break;
      const l = porDia[d.toDateString()] || [];
      h += '<div class="dia' + (d.getMonth() !== mes ? ' fora' : '') + (d.getTime() === hoje.getTime() ? ' hoje' : '') + '"><button type="button" class="d" data-cv-dia="' + iso(d) + '" title="Ver o dia">' + d.getDate() + '</button>'
        + l.slice(0, 4).map(evHtml).join("") + (l.length > 4 ? '<button type="button" class="ev mais" data-cv-dia="' + iso(d) + '">+' + (l.length - 4) + ' eventos</button>' : '') + '</div>';
    }
    h += '</div>';
  } else if(vista === "semana"){
    const a = cvIniSemana(ref);
    h += '<div class="cv-sem">' + Array.from({length: 7}, (_, i) => { const d = new Date(a); d.setDate(a.getDate() + i); const l = porDia[d.toDateString()] || [];
      return '<div class="cv-col' + (d.getTime() === hoje.getTime() ? ' hoje' : '') + '"><button type="button" class="cv-cab" data-cv-dia="' + iso(d) + '"><span>' + CV_DOW[i] + '</span><b>' + d.getDate() + '</b></button>'
        + (l.length ? l.map(e => { const [c, s2] = calTipo(e), pl = plataforma(e), h2 = cvHora(e), tur = rotuloTurmas(e);
            return '<button type="button" class="cv-ev' + (/cancel/i.test(e.StatusEvento || "") ? ' cancelado' : '') + '" data-ev="' + esc(e.IDEvento) + '" style="--c:' + c + ';--s:' + s2 + '">'
              + '<small>' + esc(h2 ? h2 + (hm(e.HoraFim) ? "–" + hm(e.HoraFim) : "") : "Dia inteiro") + (pl ? '<img src="' + pl.img + '" alt="">' : '') + '</small>'
              + '<b>' + esc(limpa(e.TituloEvento) || e.TipoEvento || "") + '</b><span>' + esc(tur) + '</span></button>'; }).join("") : '<span class="cv-vazio">—</span>') + '</div>'; }).join("") + '</div>';
  } else {
    const l = porDia[ref.toDateString()] || [], conf = marcarConflitos(cal), [cd] = corDia(ref);
    await carregarFotos().catch(() => {});
    h += l.length ? '<div class="cr-cards">' + l.map(e => cardEvento(e, conf, cd)).join("") + '</div>' : '<div class="vazio-grande"><b>Nenhum evento neste dia.</b>Use as setas ou escolha outro dia na visão Semana ou Mês.</div>';
  }
  h += '<div class="cr-leg" style="margin-top:12px">' + Object.values(CAL_FAM).map(([n, c]) => '<span><i style="background:' + c + '"></i>' + esc(n) + '</span>').join("") + '</div>';
  m.innerHTML += h;
}
document.addEventListener("click", e => {
  const nv = e.target.closest("[data-cv-nav]"); if(nv){ const n = +nv.dataset.cvNav, r = new Date(st.cref || hoje);
    if(n === 0) st.cref = new Date(hoje);
    else if(st.cv === "mes") st.cref = new Date(r.getFullYear(), r.getMonth() + n, 1);
    else { r.setDate(r.getDate() + n * (st.cv === "semana" ? 7 : 1)); st.cref = r; }
    render(true); return; }
  const vs = e.target.closest("[data-cv-vista]"); if(vs){ st.cv = vs.dataset.cvVista; const r = st.cref || hoje;
    if(st.cv !== "mes" && r.getFullYear() === hoje.getFullYear() && r.getMonth() === hoje.getMonth() && r.getDate() === 1) st.cref = new Date(hoje); // no mês atual, Dia/Semana abrem em hoje
    render(true); return; }
  const dd = e.target.closest("[data-cv-dia]"); if(dd){ const [a, mm, d] = dd.dataset.cvDia.split("-").map(Number); st.cref = new Date(a, mm - 1, d); st.cv = "dia"; render(true); return; }
});
document.addEventListener("change", e => { if(e.target.id !== "cv-mes" || !e.target.value) return; const [a, mm] = e.target.value.split("-").map(Number); st.cref = new Date(a, mm - 1, 1); if(st.cv === "dia") st.cv = "mes"; render(true); });
/* fichaEvento (detalhes do evento) fica em calendario.js */
async function telaProfessores(m){
  const [{data: cont}, pode, crono] = await Promise.all([sb.rpc("cora_professores"), cadPrep("cad-professores"), tabela("cronogramas").catch(() => [])]);
  const prof = (cont || []).map(x => ({IDAluno: x.id_aluno, AtivoProfessor: x.ativo, ProfissaoTitulacao: x.titulacao, Naturalidade: x.naturalidade, DataCadastroProfessor: x.cadastro}));
  const podeNovo = pode;
  const {data: pedL} = await sb.from("ped_projetos").select("titulo,curso_id,professores,situacao,lancamento").not("professores", "is", null);
  const ped = pedL || [];
  const C = {}; (cont || []).forEach(x => C[x.id_aluno] = x);
  let l = prof.map(p => Object.assign({}, p, C[p.IDAluno] || {})).filter(p => (!st.f.ativo || (st.f.ativo === "Ativos" ? /verdadeiro|true|sim/i.test(p.AtivoProfessor) : !/verdadeiro|true|sim/i.test(p.AtivoProfessor))) && busca(p, st.q));
  l.sort((a, b) => String(a.nome || "").localeCompare(String(b.nome || ""), "pt-BR"));
  LISTA = l; ABRIR = p => { const ds = ped.filter(x => p.nome && norm(x.professores).includes(norm(p.nome).split(" ")[0]) && norm(x.professores).includes(norm(p.nome).split(" ").slice(-1)[0]));
    ficha(p.nome || "Professor", "Professor", [["E-mail", p.email], ["Telefone", p.telefone], ["Cidade", p.cidade], ["Naturalidade", p.Naturalidade], ["Titulação", p.ProfissaoTitulacao], ["Ativo", /verdadeiro|true|sim/i.test(p.AtivoProfessor) ? "Sim" : "Não"], ["Cadastro", p.DataCadastroProfessor]],
      cadAcoes([p.IDAluno && '<a class="btn sm" href="#aluno/' + encodeURIComponent(p.IDAluno) + '" data-fechar="1">Ficha da pessoa</a>', pode && cadBtnEditar("cad-professores", p.IDAluno, "Dados pessoais e de pagamento")])
      + (pn => { const cs = pn ? crono.filter(c => norm(c.Professores).includes(pn.split(" ")[0]) && norm(c.Professores).includes(pn.split(" ").slice(-1)[0])) : [];
        return cs.length ? '<h2 class="sec">Aulas nos cronogramas (' + cs.length + ')</h2>' + tabelaHtml([["Data", c => fds(c.DataEvento)], ["Disciplina", c => esc(c.NomeDisciplina || "")], ["Turma", c => '<button class="lnk" type="button" data-turma="' + esc(c.IDTurma) + '">' + esc(cursoTurma(c.IDTurma, c.IDCurso)) + '</button>']], cs.sort((a, b) => (dataBR(b.DataEvento) || 0) - (dataBR(a.DataEvento) || 0)).slice(0, 40)) : ""; })(norm(p.nome || ""))
      + (ds.length ? '<h2 class="sec">Disciplinas no pedagógico (' + ds.length + ')</h2>' + tabelaHtml([["Disciplina", x => esc(x.titulo || "")], ["Curso", x => esc(cursoNome(x.curso_id) || "")], ["Situação", x => pill(x.situacao)], ["Lançamento", x => esc(x.lancamento ? x.lancamento.split("-").reverse().join("/") : "")]], ds) : "")); };
  m.innerHTML += '<div class="bar"><input type="search" id="q" placeholder="Buscar professor" value="' + esc(st.q) + '">' + selecao("ativo", "Situação", ["Ativos", "Inativos"], st.f.ativo) + '<span class="hint">' + l.length + ' professores</span>' + cadBtnNovo("cad-professores", podeNovo) + '</div>'
    + tabelaHtml([["Professor", p => '<b>' + esc(p.nome || "(sem nome no cadastro)") + '</b><div class="hint">ID ' + esc(p.IDAluno) + '</div>'], ["E-mail", p => esc(p.email || "")], ["Telefone", p => esc(p.telefone || "")], ["Titulação", p => esc(p.ProfissaoTitulacao || "")], ["Ativo", p => /verdadeiro|true|sim/i.test(p.AtivoProfessor) ? pill("Ativo") : pill("Inativo")]], l);
}
const NOME_DISC = "Nome Disciplina/Atividade", STATUS_DISC = "StatusDisciplina/Atividade";
async function fichaPedagogico(x){
  const [regs, grav] = await Promise.all([aba("PROJETO_REGISTROS"), aba("GRAVAÇÕES")]);
  const rs = regs.filter(r => r.IDPedagogico === x.IDPedagogico).sort((a, b) => (dataBR(b.Data) || 0) - (dataBR(a.Data) || 0));
  const gs = grav.filter(g => g.IDPedagogico === x.IDPedagogico);
  let extra = '';
  if(gs.length) extra += '<h2 class="sec">Gravações (' + gs.length + ')</h2>' + tabelaHtml([["Data", g => esc(g.Data || "")], ["Turno", g => esc(g.Turno || "")], ["Modalidade", g => esc(g.Modalidade || "")], ["Status", g => pill(g.Status)], ["Observações", g => esc(g.Observacoes || "")]], gs);
  if(rs.length) extra += '<h2 class="sec">Registros do projeto (' + rs.length + ')</h2>' + tabelaHtml([["Data", r => esc(r.Data || "")], ["Tipo", r => esc(r.Tipo || "")], ["Autor", r => esc(r.Autor || "")], ["Texto", r => esc(r.Texto || "")]], rs);
  const lk = v => v && /^https?:/.test(v) ? '<a href="' + esc(v) + '" target="_blank" rel="noopener">abrir ↗</a>' : null;
  ficha(x[NOME_DISC] || "Disciplina", x.Cursos || cursoNome(x.IDCurso) || "", camposCora(x), extra);
}
async function telaPedagogico(m){
  const ped = await aba("PEDAGOGICO");
  let l = ped.filter(x => (!st.f.curso || x.IDCurso === st.f.curso) && (!st.f.status || x[STATUS_DISC] === st.f.status) && (!st.f.tipo || x.TipoProduto === st.f.tipo) && busca(x, st.q));
  LISTA = l; ABRIR = fichaPedagogico;
  m.innerHTML += '<div class="bar"><input type="search" id="q" placeholder="Buscar disciplina, professor, módulo" value="' + esc(st.q) + '">' + selecao("curso", "Curso", unicos(ped, "IDCurso"), st.f.curso) + selecao("status", "Status", unicos(ped, STATUS_DISC), st.f.status) + selecao("tipo", "Produto", unicos(ped, "TipoProduto"), st.f.tipo) + '<span class="hint">' + l.length + ' disciplinas e atividades</span></div>'
    + tabelaHtml([["Disciplina / atividade", x => '<b>' + esc(x[NOME_DISC] || "") + '</b><div class="hint">' + esc(x.Modulo || "") + '</div>'], ["Curso", x => esc(cursoNome(x.IDCurso) || "")], ["Ordem", x => esc(x.OrdemCronograma || ""), 1], ["Professores", x => esc(x.Professores || "")], ["Status", x => pill(x[STATUS_DISC])], ["Prazo", x => esc(x.PrazoProducao || "")], ["Lançamento", x => esc(x.DataLancamento || "")]], l);
}
/* produção: etapa atual = primeira etapa do tipo de produto cuja coluna de conclusão está vazia */
async function etapasDe(){
  const [etapas, ped, grav] = await Promise.all([aba("ETAPAS_PRODUCAO"), aba("PEDAGOGICO"), aba("GRAVAÇÕES")]);
  const porTipo = {}; etapas.filter(e => !/^n/i.test(e.Ativo || "")).forEach(e => (porTipo[e.TipoProduto] = porTipo[e.TipoProduto] || []).push(e));
  Object.values(porTipo).forEach(l => l.sort((a, b) => (+a.Ordem) - (+b.Ordem)));
  const gravou = new Set(grav.filter(g => /realizad/i.test(g.Status || "")).map(g => g.IDPedagogico));
  const itens = ped.filter(x => porTipo[x.TipoProduto]).map(x => {
    const et = porTipo[x.TipoProduto]; let atual = null;
    if(!/conclu/i.test(x[STATUS_DISC] || "")) for(const e of et){ const ok = e.ColunaConclusao === "GRAVAÇÕES" ? gravou.has(x.IDPedagogico) : String(x[e.ColunaConclusao] || "").trim(); if(!ok){ atual = e; break; } }
    return {x, etapas: et, atual, concluida: !atual};
  });
  return {porTipo, itens};
}
const CORES = ["var(--dado-1)", "var(--dado-2)", "var(--dado-3)", "var(--dado-4)", "var(--dado-5)", "var(--dado-outros)"];
async function telaProducao(m){
  const {porTipo, itens} = await etapasDe();
  const tipos = Object.keys(porTipo); if(!st.tipo || !porTipo[st.tipo]) st.tipo = tipos.includes("Pós-Graduação") ? "Pós-Graduação" : tipos[0];
  const et = porTipo[st.tipo]; if(!et){ m.innerHTML += '<div class="vazio-grande"><b>Sem etapas de produção</b><span>A aba ETAPAS_PRODUCAO do CORA ainda não foi lida.</span></div>'; return; } const its = itens.filter(i => i.x.TipoProduto === st.tipo && busca(i.x, st.q));
  const porCurso = {}; its.forEach(i => (porCurso[i.x.Cursos || cursoNome(i.x.IDCurso)] = porCurso[i.x.Cursos || cursoNome(i.x.IDCurso)] || []).push(i));
  let h = '<div class="bar">' + tipos.map(t => '<button class="chip" type="button" data-tipo="' + esc(t) + '" aria-pressed="' + (t === st.tipo) + '">' + esc(t) + '</button>').join("") + '<input type="search" id="q" placeholder="Buscar disciplina ou professor" value="' + esc(st.q) + '"></div>'
    + '<div class="leg">' + et.map((e, k) => '<span><i style="background:' + CORES[k % CORES.length] + '"></i>' + esc(e.Etapa) + '</span>').join("") + '<span><i style="background:var(--line-strong)"></i>Concluídas</span></div><div class="prod">';
  h += Object.entries(porCurso).sort((a, b) => b[1].length - a[1].length).map(([curso, l]) => {
    const tot = l.length, conc = l.filter(i => i.concluida).length;
    const seg = et.map((e, k) => { const n = l.filter(i => i.atual && i.atual.IDEtapa === e.IDEtapa).length; return n ? '<i style="width:' + (n / tot * 100) + '%;background:' + CORES[k % CORES.length] + '" title="' + esc(e.Etapa) + ': ' + n + '"></i>' : ''; }).join("") + (conc ? '<i style="width:' + (conc / tot * 100) + '%;background:var(--line-strong)" title="Concluídas: ' + conc + '"></i>' : '');
    return '<div class="linha"><h3>' + esc(curso) + '<span>' + conc + ' de ' + tot + ' concluídas (' + Math.round(conc / tot * 100) + '%)</span></h3><div class="barra" style="height:12px">' + seg + '</div><div class="chips">' + et.map(e => { const n = l.filter(i => i.atual && i.atual.IDEtapa === e.IDEtapa).length; return n ? pill(e.Etapa + ": " + n) : ""; }).join("") + '</div></div>';
  }).join("") || '<p class="hint">Nenhuma disciplina desse tipo no pedagógico.</p>';
  m.innerHTML += h + '</div>';
}
async function telaKanban(m){
  const {porTipo, itens} = await etapasDe();
  const tipos = Object.keys(porTipo); if(!st.tipo || !porTipo[st.tipo]) st.tipo = tipos.includes("Pós-Graduação") ? "Pós-Graduação" : tipos[0];
  const et = porTipo[st.tipo]; if(!et){ m.innerHTML += '<div class="vazio-grande"><b>Sem etapas de produção</b><span>A aba ETAPAS_PRODUCAO do CORA ainda não foi lida.</span></div>'; return; } const its = itens.filter(i => i.x.TipoProduto === st.tipo && !i.concluida && (!st.f.curso || i.x.IDCurso === st.f.curso) && busca(i.x, st.q));
  LISTA = its.map(i => i.x); ABRIR = fichaPedagogico;
  let h = '<div class="bar">' + tipos.map(t => '<button class="chip" type="button" data-tipo="' + esc(t) + '" aria-pressed="' + (t === st.tipo) + '">' + esc(t) + '</button>').join("") + selecao("curso", "Curso", unicos(itens.filter(i => i.x.TipoProduto === st.tipo).map(i => i.x), "IDCurso"), st.f.curso) + '<input type="search" id="q" placeholder="Buscar" value="' + esc(st.q) + '"></div><div class="kb">';
  h += et.map(e => { const l = its.filter(i => i.atual.IDEtapa === e.IDEtapa);
    return '<div class="col"><h3>' + esc(e.Etapa) + '<span>' + l.length + '</span></h3><div class="hint" style="margin:-4px 4px 4px">' + esc(e.ResponsavelPadrao || "") + '</div>' + l.map(i => { const pz = dataBR(i.x.PrazoProducao || i.x.PrazoEntregaMateriais); const atraso = pz && pz < hoje;
      return '<div class="kc' + (atraso ? ' atraso' : '') + '" data-i="' + LISTA.indexOf(i.x) + '"><b>' + esc(i.x[NOME_DISC] || i.x.IDPedagogico) + '</b><span>' + esc(cursoNome(i.x.IDCurso) || "") + (i.x.Professores ? ' · ' + esc(i.x.Professores) : '') + '</span>' + (pz ? '<span' + (atraso ? ' style="color:var(--rose)"' : '') + '>Prazo ' + fd(pz) + (atraso ? ' · atrasado' : '') + '</span>' : '') + '</div>'; }).join("") + '</div>'; }).join("");
  m.innerHTML += h + '</div><p class="hint" style="margin-top:8px">Somente leitura: para avançar uma etapa, use o CORA por enquanto.</p>';
}


Object.assign(TELAS, {painel: telaPainel, turmas: telaTurmas, cursos: telaCursos, catalogo: telaCatalogo, cronogramas: telaCronogramas, agenda: telaAgenda, professores: telaProfessores, pedagogico: telaPedagogico, producao: telaProducao, kanban: telaKanban});
