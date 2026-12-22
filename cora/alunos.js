/* ---------- Gestão de alunos ---------- */
/* panorama da base no topo de Alunos (RPC cora_panorama_alunos; níveis vêm da gravação noturna) */
async function panoramaAlunos(){
  if(D.panorama) return D.panorama;
  const {data, error} = await sb.rpc("cora_panorama_alunos"); if(error) throw error;
  return (D.panorama = data);
}
function panoramaHtml(p){
  if(!p) return '';
  const tot = (p.niveis || []).reduce((t, n) => t + n.qtd, 0) || 1, cores = ["", "var(--dado-outros)", "var(--dado-2)", "var(--dado-5)", "var(--dado-4)", "var(--dado-1)", "var(--dado-3)"];
  const k = (ic, n, v, d, tom) => '<div class="pn-k' + (tom ? " " + tom : "") + '"><span class="pn-ic">' + P.icon(ic) + '</span><div><b>' + num(v) + '</b><span>' + esc(n) + '</span>' + (d ? '<small>' + d + '</small>' : '') + '</div></div>';
  return '<section class="pn">'
    + '<div class="pn-kpis">' + k("user", "Alunos cadastrados", p.cadastrados, num(p.com_matricula) + " com matrícula") + k("activity", "Alunos ativos", p.ativos, num(p.matriculas_ativas) + " matrículas ativas", "dest") + k("sparkle", "Novos no mês", p.novos_mes, "primeira matrícula neste mês") + k("gauge", "Score médio", p.score_medio, num((p.faixas || {})["Excelente"] || 0) + " excelentes · " + num((p.faixas || {})["Bom"] || 0) + " bons") + '</div>'
    + '<div class="pn-niv"><div class="pn-cab"><h2 class="tit-ic">' + P.icon("stairs") + 'Alunos por nível da jornada</h2><a href="#jornada">Ver os níveis ›</a></div>'
    + '<div class="pn-barra" role="img" aria-label="' + esc((p.niveis || []).map(n => "Nível " + n.nivel + ": " + n.qtd).join(", ")) + '">' + (p.niveis || []).map(n => '<i style="width:' + (n.qtd / tot * 100) + '%;background:' + cores[n.nivel] + '"></i>').join("") + '</div>'
    + '<div class="pn-grade">' + (p.niveis || []).map(n => { const N = NIVEIS[n.nivel] || {nome: "Nível " + n.nivel, ic: "user"}; return '<a class="pn-n' + (n.nivel === 6 ? ' top' : '') + '" href="#jornada"><span class="pn-nic" style="--c:' + cores[n.nivel] + '">' + P.icon(N.ic) + '</span><span class="pn-nt"><small>Nível ' + n.nivel + '</small><b>' + esc(N.nome.replace("Premium · ", "")) + '</b></span><span class="pn-nq"><b>' + num(n.qtd) + '</b><small>' + (n.qtd / tot * 100).toFixed(1).replace(".", ",") + '% · ' + num(n.ativos) + ' ativos</small></span></a>'; }).join("") + '</div>'
    + '<p class="hint">' + num(p.trilha) + ' alunos com a Trilha completa (Formação em TE + Pós). Níveis e score atualizados toda madrugada' + (p.calculado_em ? ', último cálculo em ' + new Date(p.calculado_em).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}) : '') + '.</p></div></section>';
}

async function telaBuscaAluno(m){
  try{ m.innerHTML += panoramaHtml(await panoramaAlunos()); }catch(_){}
  m.innerHTML += '<div class="bar"><input type="search" id="q" placeholder="Nome, CPF, e-mail, telefone ou ID do aluno" value="' + esc(st.q) + '" autofocus>' + (typeof aedBotaoNovoAluno === "function" ? aedBotaoNovoAluno() : '') + '</div>';
  const vazio = (st.q || "").trim().length < 2;
  if(vazio){
    // sem busca: os 20 alunos com matrícula mais recente
    const {data: ult, error: e1} = await sb.from("matriculas").select('IDAluno,IDCurso,DataEntrada').not("DataEntrada", "is", null).lte("DataEntrada", iso(hoje)).order("DataEntrada", {ascending: false}).limit(80); if(e1) throw e1;
    const ids = [...new Set((ult || []).map(x => x.IDAluno))].slice(0, 20);
    const {data: al} = await sb.from("alunos").select('IDAluno,NomeCompleto,CPF,Email,Cidade,Estado').in("IDAluno", ids);
    const ultima = {}; (ult || []).forEach(x => { if(!ultima[x.IDAluno]) ultima[x.IDAluno] = x; });
    LISTA = ids.map(id => Object.assign({IDAluno: id}, (al || []).find(a => a.IDAluno === id) || {}, {ultima: ultima[id]}));
  } else {
    const {data, error} = await sb.rpc("cora_buscar_alunos", {q: st.q}); if(error) throw error;
    // ao digitar, as opções aparecem em ordem alfabética (chamado #18)
    LISTA = (data || []).slice().sort((a, b) => String(a.NomeCompleto || a.nome || "").localeCompare(String(b.NomeCompleto || b.nome || ""), "pt-BR", {sensitivity: "base"}));
  }
  ABRIR = a => fichaAluno(a.IDAluno);
  // score e nível gravados toda madrugada
  const ind = {}; if(LISTA.length){ const {data: c} = await sb.from("aluno_indicadores_cache").select("id_aluno,score,faixa,nivel,grau,trilha").in("id_aluno", LISTA.map(a => a.IDAluno)); (c || []).forEach(x => ind[x.id_aluno] = x); }
  const tomF = f => /excel|bom/i.test(f || "") ? "v" : /aten/i.test(f || "") ? "a" : f ? "r" : "";
  const colNivel = ["Nível", a => { const x = ind[a.IDAluno]; if(!x || !x.nivel) return '<span class="hint">—</span>'; const N = (typeof NIVEIS !== "undefined" && NIVEIS[x.nivel]) || {nome: ""}; return '<span class="nv-cel' + (x.nivel === 6 ? ' top' : '') + '">' + P.icon(N.ic || "user") + '<span><b>' + x.nivel + (x.nivel > 1 ? ' ' + "★".repeat(x.grau || 1) : '') + '</b><small>' + esc(N.nome.replace("Premium · ", "")) + '</small></span></span>'; }];
  const colScore = ["Score", a => { const x = ind[a.IDAluno]; return x && x.score != null ? '<span class="pill ' + tomF(x.faixa) + '">' + x.score + ' · ' + esc(x.faixa) + '</span>' : '<span class="hint">—</span>'; }];
  const colAluno = ["Aluno", a => '<b>' + esc(a.NomeCompleto || "(sem nome)") + '</b><div class="hint">ID ' + esc(a.IDAluno) + '</div>'];
  if(vazio) m.innerHTML += '<h2 class="sec">Matrículas mais recentes</h2><p class="hint">Os 20 alunos que entraram por último. Digite pelo menos 2 letras do nome, ou o CPF, e-mail ou telefone, para buscar qualquer aluno.</p>'
    + tabelaHtml([colAluno, ["Última matrícula", a => a.ultima ? '<b>' + esc(cursoNome(a.ultima.IDCurso)) + '</b><div class="hint">' + fds(a.ultima.DataEntrada) + '</div>' : '—'], colNivel, colScore, ["Cidade", a => esc([a.Cidade, a.Estado].filter(Boolean).join(" / "))]], LISTA);
  else m.innerHTML += '<p class="hint">' + (LISTA.length === 60 ? "Mostrando os primeiros 60 — refine a busca." : LISTA.length + " aluno(s) encontrado(s).") + '</p>'
    + tabelaHtml([colAluno, colNivel, colScore, ["CPF", a => esc(a.CPF || "")], ["E-mail", a => esc(a.Email || "")], ["Telefone", a => esc(a.telefone || "")], ["Cidade", a => esc([a.Cidade, a.Estado].filter(Boolean).join(" / "))]], LISTA);
}

async function telaMatriculasMes(m){
  const ini = inicioMes(hoje), ant = inicioMes(hoje, -1);
  const l = await todas("matriculas", 'IDMatrícula,IDAluno,IDCurso,IDTurma,StatusMatricula,DataEntrada,ResponsavelCadastro,TipoAcesso', x => x.gte("DataEntrada", iso(ant)), "mat-mes");
  await tabela("cursos"); await tabela("turmas");
  const doMes = l.filter(x => x.DataEntrada >= iso(ini) && !foraWP(x.IDCurso)), mesAnt = l.filter(x => x.DataEntrada < iso(ini) && !foraWP(x.IDCurso));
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
    + '<div class="bar"><input type="search" id="q" placeholder="Buscar aluno ou turma" value="' + esc(st.q) + '">' + selecao("curso", "Curso", unicos(doMes, "IDCurso"), st.f.curso) + wpChk() + '<span class="hint">' + lista.length + ' matrículas</span></div>'
    + tabelaHtml([["Entrada", x => fds(x.DataEntrada)], ["Aluno", x => '<b>' + esc(nomeAluno(x.IDAluno)) + '</b>'], ["Curso", x => esc(cursoNome(x.IDCurso))], ["Turma", x => esc(turmaNome(x.IDTurma) || "")], ["Situação", x => pill(x.StatusMatricula)], ["Cadastro", x => esc(x.ResponsavelCadastro || "")]], lista);
}

async function telaMovimentacoes(m){
  // Duas origens: registradas pelo Cora Wainer (cora_mov_pedidos, 5 etapas) e do CORA antigo (movimentacoes, etapas conferidas pelos dados)
  const peds = await sb.from("cora_mov_pedidos").select("*").order("criado_em", {ascending: false}).limit(500).then(r => r.data || [], () => []);
  await mvExtras(peds); peds.forEach(p => { if(!MOVP.find(y => y.id === p.id)) MOVP.push(p); });
  const doCora = new Set(peds.map(p => p.id_mov_cora).filter(Boolean));
  const l = (await todas("movimentacoes", '*', x => x.order("DataSolicitacao", {ascending: false}), "movs")).filter(x => !foraWP(x["ID Curso"] || ((D.turmas || []).find(t => t.IDTurma === x.IDTurma) || {}).IDCurso));
  // situação atual de cada matrícula (para conferir se a matrícula foi atualizada)
  if(!D.movMatSt){ D.movMatSt = {}; const ids = [...new Set(l.map(x => x.Matricula).filter(Boolean))];
    for(let i = 0; i < ids.length; i += 200){ const {data} = await sb.from("matriculas").select("IDMatrícula,StatusMatricula").in("IDMatrícula", ids.slice(i, i + 200)); (data || []).forEach(r => D.movMatSt[r["IDMatrícula"]] = r.StatusMatricula); } }
  const MS = D.movMatSt;
  // itens: pedidos do Cora Wainer + movimentações antigas que não vieram de um pedido
  const itens = peds.filter(p => !foraWP(p.id_curso)).map(p => ({o: "novo", p, d: String(p.data_evento || p.criado_em || "").slice(0, 10), tipo: p.tipo, r: movResumo(p), txt: [p.nome_aluno, p.tipo, p.motivo, cursoNome(p.id_curso), turmaNome(p.id_turma)].join(" ")}))
    .concat(l.filter(x => !doCora.has(x.IDMovimentacao)).map(x => ({o: "antigo", x, d: x.DataSolicitacao || "", tipo: x.TipoMovimentacao, sit: x.StatusSolicitacao, motivo: x.Motivo, r: mvRes(mvCoraEtapas(x, MS[x.Matricula])), txt: [x.NomeCompleto, x.TipoMovimentacao, x.Motivo, x.Responsavel, cursoNome(x["ID Curso"]), turmaNome(x.IDTurma)].join(" ")})))
    .sort((a, b) => String(b.d).localeCompare(String(a.d)));
  const ini = iso(inicioMes(hoje)), d12 = iso(inicioMes(hoje, -11));
  const doMes = itens.filter(i => i.d >= ini), tipoMes = t => doMes.filter(i => i.tipo === t).length;
  const acao = itens.filter(i => /er|at/.test(i.r.g)), andam = itens.filter(i => i.r.g === "pe");
  const efet = l.filter(x => (x.DataSolicitacao || "") >= d12 && /efetivad/i.test(x.StatusSolicitacao || "")).length, ret = l.filter(x => (x.DataSolicitacao || "") >= d12 && /retid/i.test(x.StatusSolicitacao || "")).length;
  const f = st.filtro;
  const lista = itens.filter(i => (!st.f.tipo || i.tipo === st.f.tipo) && (!st.f.origem || (st.f.origem === "Cora Wainer") === (i.o === "novo")) && (!st.f.motivo || (i.o === "novo" ? i.p.motivo : i.motivo) === st.f.motivo)
    && (f === null || f === undefined || (f === "acao" ? acao.includes(i) : f === "andamento" ? andam.includes(i) : f === "mes" ? doMes.includes(i) : i.tipo === f && doMes.includes(i)))
    && (!st.q || i.txt.toLowerCase().includes(String(st.q).toLowerCase())));
  LISTA = lista.map(i => i.x); ABRIR = x => x && fichaMovCora(x, MS[x.Matricula]);
  const meses = []; for(let i = 11; i >= 0; i--){ const d = inicioMes(hoje, -i); const k = iso(d).slice(0, 7); meses.push([d.toLocaleDateString("pt-BR", {month: "short"}).replace(".", ""), itens.filter(x => x.d.startsWith(k) && x.tipo === "Cancelamento").length, itens.filter(x => x.d.startsWith(k) && x.tipo === "Trancamento").length]); }
  const mx = Math.max(1, ...meses.map(x => x[1] + x[2]));
  const ver = Math.max(40, +(st.f.mostrar || 40));
  m.innerHTML += '<p class="hint" style="margin-top:-6px">Cada movimentação mostra as etapas e se foram feitas. As registradas pelo Cora Wainer têm 5 etapas (registro, matrícula, Pipedrive, tarefa do financeiro e Sophia); as do CORA antigo mostram solicitação, decisão e se a matrícula ficou com a situação certa. Toque numa para ver o detalhe.</p>'
    + kpis([{n: "Pedem ação", v: acao.length, filtro: "acao", tom: acao.length ? "mau" : "", d: "erro, atraso ou matrícula sem atualizar"}, {n: "Em andamento", v: andam.length, filtro: "andamento", tom: andam.length ? "atencao" : ""}, {n: "Solicitações no mês", v: doMes.length, filtro: "mes"}, {n: "Cancelamentos no mês", v: tipoMes("Cancelamento"), filtro: "Cancelamento", tom: "mau"}, {n: "Trancamentos no mês", v: tipoMes("Trancamento"), filtro: "Trancamento", tom: "atencao"}, {n: "Retenção (12 meses)", v: (efet + ret ? Math.round(ret / (efet + ret) * 100) : 0) + "%", d: ret + " retidos de " + (efet + ret)}])
    + '<div class="dois"><div class="painel"><h3>Últimos 12 meses</h3><div class="colunas">' + meses.map(([r, c, t]) => '<div class="cl" title="' + r + ': ' + c + ' cancelamentos, ' + t + ' trancamentos"><div class="pilha"><i class="t" style="height:' + (t / mx * 100) + '%"></i><i class="c" style="height:' + (c / mx * 100) + '%"></i></div><span>' + r + '</span></div>').join("") + '</div><div class="leg"><span><i style="background:var(--rose)"></i>Cancelamentos</span><span><i style="background:var(--amber)"></i>Trancamentos</span></div></div>'
    + barras("Motivos (12 meses)", contar(itens.filter(i => i.d >= d12), i => i.o === "novo" ? i.p.motivo : i.motivo), 8) + '</div>'
    + '<div class="bar"><input type="search" id="q" placeholder="Buscar aluno, turma, motivo" value="' + esc(st.q) + '">' + selecao("tipo", "Tipo", unicos(itens, "tipo"), st.f.tipo) + selecao("origem", "Origem", ["Cora Wainer", "CORA antigo"], st.f.origem) + selecao("motivo", "Motivo", unicos(l, "Motivo"), st.f.motivo) + wpChk() + '<span class="hint">' + lista.length + ' movimentaç' + (lista.length === 1 ? 'ão' : 'ões') + '</span></div>'
    + (lista.length ? '<div class="mv-lista">' + lista.slice(0, ver).map((i, k) => i.o === "novo" ? movCartao(i.p) : movCartaoCora(i.x, k, MS[i.x.Matricula])).join("") + '</div>'
      + (lista.length > ver ? '<div style="text-align:center;margin:14px 0"><button type="button" class="btn" data-mv-mais="' + (ver + 60) + '">Mostrar mais (' + (lista.length - ver) + ')</button></div>' : '') : '<div class="empty">Nenhuma movimentação neste filtro.</div>');
}
document.addEventListener("click", e => { const b = e.target.closest("[data-mv-mais]"); if(b){ st.f.mostrar = b.dataset.mvMais; render(); return; }
  const c = e.target.closest(".mv-card[data-mvi]"); if(c && !e.target.closest("a[href]") && ABRIR){ ABRIR(LISTA[+c.dataset.mvi]); } });

async function telaStatus(m, status, campoData, titulo){
  const l = (await todas("matriculas", 'IDMatrícula,IDAluno,IDCurso,IDTurma,DataEntrada,DataCancelamento,DataTrancamento,MotivoCancelamento,Observacoes', x => x.eq("StatusMatricula", status), "st-" + status)).filter(x => !foraWP(x.IDCurso));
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
    + '<div class="dois">' + barras("Por curso" + (status === "Cancelada" && !st.f.todos ? " (12 meses)" : ""), contar(base, x => cursoNome(x.IDCurso)), 8) + barras("Por turma" + (status === "Cancelada" && !st.f.todos ? " (12 meses)" : ""), contar(base, x => cursoTurma(x.IDTurma, x.IDCurso)), 8) + '</div>'
    + '<div class="bar"><input type="search" id="q" placeholder="Buscar aluno, turma, motivo" value="' + esc(st.q) + '">' + selecao("curso", "Curso", unicos(base.filter(x => !st.f.turma || x.IDTurma === st.f.turma), "IDCurso"), st.f.curso) + selecao("turma", "Turma", unicos(base.filter(x => !st.f.curso || x.IDCurso === st.f.curso), "IDTurma"), st.f.turma)
    + (status === "Cancelada" ? '<label class="chk"><input type="checkbox" data-todos="1"' + (st.f.todos ? " checked" : "") + '> Ver todo o histórico</label>' : '') + wpChk() + '<span class="hint">' + lista.length + ' matrículas</span></div>'
    + tabelaHtml([["Data", x => fds(x[campoData])], ["Aluno", x => '<b>' + esc(nomeAluno(x.IDAluno)) + '</b>'], ["Curso", x => esc(cursoNome(x.IDCurso))], ["Turma", x => esc(turmaNome(x.IDTurma) || "")], status === "Trancada" ? ["Tempo trancado", x => { const d = diasDesde(x[campoData]); return d === null ? "—" : d < 60 ? d + " dias" : Math.round(d / 30) + " meses"; }] : ["Motivo", x => esc(x.MotivoCancelamento || "")], ["Entrada", x => fds(x.DataEntrada)]], lista.slice(0, 500))
    + (lista.length > 500 ? '<p class="hint">Mostrando 500 de ' + num(lista.length) + '. Use a busca ou os filtros.</p>' : '');
}
const diasDesde = s => { const d = dataBR(s); return d ? Math.round((hoje - d) / 864e5) : null; };

Object.assign(TELAS, {
  alunos: telaBuscaAluno, "matriculas-mes": telaMatriculasMes, movimentacoes: telaMovimentacoes,
  trancados: m => telaStatus(m, "Trancada", "DataTrancamento", "Trancados"),
  cancelados: m => telaStatus(m, "Cancelada", "DataCancelamento", "Cancelados")
});
