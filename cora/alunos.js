/* ---------- Gestão de alunos ---------- */
async function telaBuscaAluno(m){
  m.innerHTML += '<div class="bar"><input type="search" id="q" placeholder="Nome, CPF, e-mail, telefone ou ID do aluno" value="' + esc(st.q) + '" autofocus></div>';
  if((st.q || "").trim().length < 2){ m.innerHTML += '<div class="vazio-grande"><b>Encontre um aluno</b><span>Digite pelo menos 2 letras do nome, ou o CPF, e-mail ou telefone. A busca ignora acentos.</span><span>Ao abrir o aluno você vê matrículas, movimentações, Moodle, documentação, financeiro e e-mails num lugar só.</span></div>'; return; }
  const {data, error} = await sb.rpc("cora_buscar_alunos", {q: st.q}); if(error) throw error;
  LISTA = data || []; ABRIR = a => fichaAluno(a.IDAluno);
  m.innerHTML += '<p class="hint">' + (LISTA.length === 60 ? "Mostrando os primeiros 60 — refine a busca." : LISTA.length + " aluno(s) encontrado(s).") + '</p>'
    + tabelaHtml([["Aluno", a => '<b>' + esc(a.NomeCompleto || "(sem nome)") + '</b><div class="hint">ID ' + esc(a.IDAluno) + '</div>'], ["CPF", a => esc(a.CPF || "")], ["E-mail", a => esc(a.Email || "")], ["Telefone", a => esc(a.telefone || "")], ["Cidade", a => esc([a.Cidade, a.Estado].filter(Boolean).join(" / "))], ["Matrículas", a => esc(a.matriculas || "—")]], LISTA);
}

async function telaMatriculasMes(m){
  const ini = inicioMes(hoje), ant = inicioMes(hoje, -1);
  const l = await todas("matriculas", 'IDMatrícula,IDAluno,IDCurso,IDTurma,StatusMatricula,DataEntrada,ResponsavelCadastro,TipoAcesso', x => x.gte("DataEntrada", iso(ant)), "mat-mes");
  await tabela("cursos"); await tabela("turmas");
  const doMes = l.filter(x => x.DataEntrada >= iso(ini)), mesAnt = l.filter(x => x.DataEntrada < iso(ini));
  const ateHojeAnt = mesAnt.filter(x => +x.DataEntrada.slice(8, 10) <= hoje.getDate()).length;
  const cats = {}; (D.cursos || []).forEach(c => cats[c.IDCurso] = c.CategoriaCurso || "Outros");
  const dif = doMes.length - ateHojeAnt;
  let lista = doMes.filter(x => (!st.f.curso || x.IDCurso === st.f.curso) && (!st.filtro || cats[x.IDCurso] === st.filtro));
  await nomesAlunos(lista.map(x => x.IDAluno));
  lista = lista.filter(x => busca({n: nomeAluno(x.IDAluno), t: x.IDTurma, i: x["IDMatrícula"]}, st.q)).sort((a, b) => b.DataEntrada.localeCompare(a.DataEntrada));
  LISTA = lista; ABRIR = x => fichaAluno(x.IDAluno);
  const porCat = contar(doMes, x => cats[x.IDCurso]);
  m.innerHTML += kpis([{n: "Matrículas em " + mesNome(ini).split(" ")[0].toLowerCase(), v: doMes.length, filtro: null, d: (dif >= 0 ? "+" : "") + dif + " vs. mesmo dia do mês passado"}].concat(porCat.slice(0, 5).map(([c, v]) => ({n: c || "Sem categoria", v, filtro: c}))))
    + '<div class="dois">' + barras("Por curso", contar(doMes, x => cursoNome(x.IDCurso)), 8) + barras("Por responsável pelo cadastro", contar(doMes, x => x.ResponsavelCadastro || "Automático / integração"), 8) + '</div>'
    + '<div class="bar"><input type="search" id="q" placeholder="Buscar aluno ou turma" value="' + esc(st.q) + '">' + selecao("curso", "Curso", unicos(doMes, "IDCurso"), st.f.curso) + '<span class="hint">' + lista.length + ' matrículas</span></div>'
    + tabelaHtml([["Entrada", x => fds(x.DataEntrada)], ["Aluno", x => '<b>' + esc(nomeAluno(x.IDAluno)) + '</b>'], ["Curso", x => esc(cursoNome(x.IDCurso))], ["Turma", x => esc(turmaNome(x.IDTurma) || "")], ["Situação", x => pill(x.StatusMatricula)], ["Cadastro", x => esc(x.ResponsavelCadastro || "")]], lista);
}

async function telaMovimentacoes(m){
  const l = await todas("movimentacoes", '*', x => x.order("DataSolicitacao", {ascending: false}), "movs");
  const ini = iso(inicioMes(hoje)), d12 = iso(inicioMes(hoje, -11));
  const doMes = l.filter(x => (x.DataSolicitacao || "") >= ini);
  const abertas = l.filter(x => /solicit|tratativa|aberto|pendente/i.test(x.StatusSolicitacao || ""));
  const efet = l.filter(x => (x.DataSolicitacao || "") >= d12 && /efetivad/i.test(x.StatusSolicitacao || "")).length;
  const ret = l.filter(x => (x.DataSolicitacao || "") >= d12 && /retid/i.test(x.StatusSolicitacao || "")).length;
  const tipoMes = t => doMes.filter(x => x.TipoMovimentacao === t).length;
  let lista = l.filter(x => (!st.f.tipo || x.TipoMovimentacao === st.f.tipo) && (!st.f.status || x.StatusSolicitacao === st.f.status) && (!st.f.motivo || x.Motivo === st.f.motivo)
    && (st.filtro === null || st.filtro === undefined || (st.filtro === "abertas" ? abertas.includes(x) : st.filtro === "mes" ? doMes.includes(x) : x.TipoMovimentacao === st.filtro && doMes.includes(x))) && busca(x, st.q));
  LISTA = lista; ABRIR = x => ficha(x.NomeCompleto || x.IDMovimentacao, (x.TipoMovimentacao || "") + " · " + fds(x.DataSolicitacao), Object.entries(x).filter(([k, v]) => v !== null && v !== "" && k !== "updated_at"), '<div style="margin-top:14px"><button class="btn" type="button" data-aluno="' + esc(x.IDAluno) + '">Abrir ficha do aluno</button></div>');
  // série dos últimos 12 meses
  const meses = []; for(let i = 11; i >= 0; i--){ const d = inicioMes(hoje, -i); const k = iso(d).slice(0, 7); meses.push([d.toLocaleDateString("pt-BR", {month: "short"}).replace(".", ""), l.filter(x => (x.DataSolicitacao || "").startsWith(k) && x.TipoMovimentacao === "Cancelamento").length, l.filter(x => (x.DataSolicitacao || "").startsWith(k) && x.TipoMovimentacao === "Trancamento").length]); }
  const mx = Math.max(1, ...meses.map(x => x[1] + x[2]));
  m.innerHTML += kpis([{n: "Solicitações no mês", v: doMes.length, filtro: "mes"}, {n: "Cancelamentos no mês", v: tipoMes("Cancelamento"), filtro: "Cancelamento", tom: "mau"}, {n: "Trancamentos no mês", v: tipoMes("Trancamento"), filtro: "Trancamento", tom: "atencao"}, {n: "Em aberto", v: abertas.length, filtro: "abertas", tom: abertas.length ? "atencao" : ""}, {n: "Retenção (12 meses)", v: (efet + ret ? Math.round(ret / (efet + ret) * 100) : 0) + "%", d: ret + " retidos de " + (efet + ret)}])
    + '<div class="dois"><div class="painel"><h3>Últimos 12 meses</h3><div class="colunas">' + meses.map(([r, c, t]) => '<div class="cl" title="' + r + ': ' + c + ' cancelamentos, ' + t + ' trancamentos"><div class="pilha"><i class="t" style="height:' + (t / mx * 100) + '%"></i><i class="c" style="height:' + (c / mx * 100) + '%"></i></div><span>' + r + '</span></div>').join("") + '</div><div class="leg"><span><i style="background:var(--rose)"></i>Cancelamentos</span><span><i style="background:var(--amber)"></i>Trancamentos</span></div></div>'
    + barras("Motivos (12 meses)", contar(l.filter(x => (x.DataSolicitacao || "") >= d12), x => x.Motivo), 8) + '</div>'
    + '<div class="bar"><input type="search" id="q" placeholder="Buscar aluno, turma, motivo" value="' + esc(st.q) + '">' + selecao("tipo", "Tipo", unicos(l, "TipoMovimentacao"), st.f.tipo) + selecao("status", "Situação", unicos(l, "StatusSolicitacao"), st.f.status) + selecao("motivo", "Motivo", unicos(l, "Motivo"), st.f.motivo) + '<span class="hint">' + lista.length + ' movimentações</span></div>'
    + tabelaHtml([["Data", x => fds(x.DataSolicitacao)], ["Aluno", x => '<b>' + esc(x.NomeCompleto || x.IDAluno || "") + '</b>'], ["Turma", x => esc(x.IDTurma || "")], ["Tipo", x => esc(x.TipoMovimentacao || "")], ["Situação", x => pill(x.StatusSolicitacao)], ["Motivo", x => esc(x.Motivo || "")], ["Responsável", x => esc(x.Responsavel || "")]], lista);
}

async function telaStatus(m, status, campoData, titulo){
  const l = await todas("matriculas", 'IDMatrícula,IDAluno,IDCurso,IDTurma,DataEntrada,DataCancelamento,DataTrancamento,MotivoCancelamento,Observacoes', x => x.eq("StatusMatricula", status), "st-" + status);
  await tabela("cursos"); await tabela("turmas");
  const d12 = iso(inicioMes(hoje, -11)), ini = iso(inicioMes(hoje));
  const ult12 = l.filter(x => (x[campoData] || "") >= d12);
  const base = status === "Cancelada" && !st.f.todos ? ult12 : l;
  let lista = base.filter(x => (!st.f.curso || x.IDCurso === st.f.curso) && (!st.f.turma || x.IDTurma === st.f.turma) && (st.filtro === null || st.filtro === undefined || (st.filtro === "mes" ? (x[campoData] || "") >= ini : st.filtro === "antigos" ? diasDesde(x[campoData]) > 180 : true)));
  await nomesAlunos(lista.slice(0, 3000).map(x => x.IDAluno));
  lista = lista.filter(x => busca({n: nomeAluno(x.IDAluno), t: x.IDTurma, c: x.IDCurso, mo: x.MotivoCancelamento}, st.q)).sort((a, b) => String(b[campoData] || "").localeCompare(String(a[campoData] || "")));
  LISTA = lista; ABRIR = x => fichaAluno(x.IDAluno);
  const cards = [{n: titulo + " (total)", v: l.length, filtro: null}, {n: "No mês", v: l.filter(x => (x[campoData] || "") >= ini).length, filtro: "mes"}, {n: "Últimos 12 meses", v: ult12.length}];
  if(status === "Trancada") cards.push({n: "Trancados há mais de 6 meses", v: l.filter(x => diasDesde(x[campoData]) > 180).length, filtro: "antigos", tom: "atencao", d: "candidatos a contato de retorno"});
  m.innerHTML += kpis(cards)
    + '<div class="dois">' + barras("Por curso" + (status === "Cancelada" && !st.f.todos ? " (12 meses)" : ""), contar(base, x => cursoNome(x.IDCurso)), 8) + barras("Por turma" + (status === "Cancelada" && !st.f.todos ? " (12 meses)" : ""), contar(base, x => turmaNome(x.IDTurma)), 8) + '</div>'
    + '<div class="bar"><input type="search" id="q" placeholder="Buscar aluno, turma, motivo" value="' + esc(st.q) + '">' + selecao("curso", "Curso", unicos(base, "IDCurso"), st.f.curso) + selecao("turma", "Turma", unicos(base, "IDTurma"), st.f.turma)
    + (status === "Cancelada" ? '<label class="chk"><input type="checkbox" data-todos="1"' + (st.f.todos ? " checked" : "") + '> Ver todo o histórico</label>' : '') + '<span class="hint">' + lista.length + ' matrículas</span></div>'
    + tabelaHtml([["Data", x => fds(x[campoData])], ["Aluno", x => '<b>' + esc(nomeAluno(x.IDAluno)) + '</b>'], ["Curso", x => esc(cursoNome(x.IDCurso))], ["Turma", x => esc(turmaNome(x.IDTurma) || "")], status === "Trancada" ? ["Tempo trancado", x => { const d = diasDesde(x[campoData]); return d === null ? "—" : d < 60 ? d + " dias" : Math.round(d / 30) + " meses"; }] : ["Motivo", x => esc(x.MotivoCancelamento || "")], ["Entrada", x => fds(x.DataEntrada)]], lista.slice(0, 500))
    + (lista.length > 500 ? '<p class="hint">Mostrando 500 de ' + num(lista.length) + '. Use a busca ou os filtros.</p>' : '');
}
const diasDesde = s => { const d = dataBR(s); return d ? Math.round((hoje - d) / 864e5) : null; };

Object.assign(TELAS, {
  alunos: telaBuscaAluno, "matriculas-mes": telaMatriculasMes, movimentacoes: telaMovimentacoes,
  trancados: m => telaStatus(m, "Trancada", "DataTrancamento", "Trancados"),
  cancelados: m => telaStatus(m, "Cancelada", "DataCancelamento", "Cancelados")
});
