/* ---------- Acompanhamento e certificação ---------- */
const ORDEM_ENG = ["Nunca acessou", "Em risco", "Atenção", "Ativo", "Reta final", "Concluído", "Sem ID Moodle", "Sem cursos da turma no Moodle"];
const TOM_ENG = {"Nunca acessou": "mau", "Em risco": "mau", "Atenção": "atencao", "Ativo": "ok", "Reta final": "ok", "Concluído": "ok"};
/* chamado #38: atividades feitas sobre as já liberadas no Moodle (AtividadesDisponiveis), não sobre o total do curso */
function engLiberadas(x){
  const c = Number(x.AtividadesConcluidas || 0), d = Number(x.AtividadesDisponiveis), t = Number(x.AtividadesTotal || 0);
  if(!(d > 0)) return t ? num(c) + ' de ' + num(t) : '—';
  return '<span title="' + num(t) + ' atividades no curso todo">' + num(c) + ' de ' + num(d) + ' · <b>' + Math.min(100, Math.round(c / d * 100)) + '%</b></span>';
}
async function telaEngajamento(m){
  const l = await todas("engajamento_moodle", 'IDMatrícula,IDAluno,NomeAluno,IDCurso,IDTurma,PercentualConclusao,AtividadesConcluidas,AtividadesDisponiveis,AtividadesTotal,UltimoAcesso,DiasSemAcesso,StatusEngajamento,MediaTurma,Observacao,DataSync');
  await tabela("turmas"); await tabela("cursos");
  const cont = {}; l.forEach(x => cont[x.StatusEngajamento] = (cont[x.StatusEngajamento] || 0) + 1);
  const sts = ORDEM_ENG.filter(s => cont[s]).concat(Object.keys(cont).filter(s => !ORDEM_ENG.includes(s)));
  let lista = l.filter(x => (!st.filtro || x.StatusEngajamento === st.filtro) && (!st.f.turma || x.IDTurma === st.f.turma) && (!st.f.curso || x.IDCurso === st.f.curso) && busca({n: x.NomeAluno, t: x.IDTurma}, st.q))
    .sort((a, b) => (b.DiasSemAcesso ?? 9999) - (a.DiasSemAcesso ?? 9999));
  LISTA = lista; ABRIR = x => fichaAluno(x.IDAluno);
  // por turma: distribuição dos status
  const porT = {}; l.forEach(x => { (porT[x.IDTurma] = porT[x.IDTurma] || []).push(x); });
  const cor = s => ({"Nunca acessou": "var(--critico)", "Em risco": "var(--critico-texto)", "Atenção": "var(--atencao)", "Ativo": "var(--dado-1)", "Reta final": "var(--dado-5)", "Concluído": "var(--dado-3)"}[s] || "var(--dado-outros)");
  const turmasHtml = Object.entries(porT).sort((a, b) => b[1].length - a[1].length).map(([t, xs]) => {
    const risco = xs.filter(x => /risco|nunca/i.test(x.StatusEngajamento || "")).length; const media = xs.reduce((s, x) => s + Number(x.PercentualConclusao || 0), 0) / xs.length;
    return '<tr class="lin-t" data-turma-f="' + esc(t) + '"><td><b>' + esc(cursoTurma(t)) + '</b></td><td class="n">' + xs.length + '</td><td style="min-width:220px"><div class="barra" style="height:10px">' + sts.map(s => { const n = xs.filter(x => x.StatusEngajamento === s).length; return n ? '<i style="width:' + (n / xs.length * 100) + '%;background:' + cor(s) + '" title="' + esc(s) + ': ' + n + '"></i>' : ''; }).join("") + '</div></td><td class="n">' + Math.round(media) + '%</td><td class="n"' + (risco ? ' style="color:var(--rose);font-weight:800"' : '') + '>' + risco + '</td></tr>';
  }).join("");
  const sync = l.map(x => x.DataSync).filter(Boolean).sort().pop();
  m.innerHTML += kpis([{n: "Alunos acompanhados", v: l.length, filtro: null, d: sync ? "Moodle lido em " + fds(sync) : ""}].concat(sts.slice(0, 6).map(s => ({n: s, v: cont[s], filtro: s, tom: TOM_ENG[s] || ""}))))
    + '<div class="leg">' + sts.map(s => '<span><i style="background:' + cor(s) + '"></i>' + esc(s) + '</span>').join("") + '</div>'
    + '<div class="tblw" style="margin-bottom:18px"><table class="dt"><thead><tr><th>Turma</th><th>Alunos</th><th>Engajamento</th><th>Conclusão média</th><th>Em risco / nunca acessou</th></tr></thead><tbody>' + turmasHtml + '</tbody></table></div>'
    + '<div class="bar"><input type="search" id="q" placeholder="Buscar aluno ou turma" value="' + esc(st.q) + '">' + selecao("curso", "Curso", unicos(l.filter(x => !st.f.turma || x.IDTurma === st.f.turma), "IDCurso"), st.f.curso) + selecao("turma", "Turma", unicos(l.filter(x => !st.f.curso || x.IDCurso === st.f.curso), "IDTurma"), st.f.turma) + '<span class="hint">' + lista.length + ' alunos' + (st.filtro ? ' · ' + esc(st.filtro) : '') + '</span></div>'
    + tabelaHtml([["Aluno", x => '<b>' + esc(x.NomeAluno || x.IDAluno) + '</b>'], ["Curso / turma", x => esc(cursoTurma(x.IDTurma, x.IDCurso))], ["Situação", x => '<span class="pill ' + ({mau: "r", atencao: "a", ok: "v"}[TOM_ENG[x.StatusEngajamento]] || "") + '">' + esc(x.StatusEngajamento || "—") + '</span>'], ["Liberadas feitas", x => engLiberadas(x)], ["Conclusão do curso", x => '<div class="mini"><i style="width:' + Math.min(100, Number(x.PercentualConclusao || 0)) + '%"></i></div>' + (x.PercentualConclusao != null ? Math.round(x.PercentualConclusao) + "%" : "—")], ["Média da turma", x => x.MediaTurma != null ? Math.round(x.MediaTurma) + "%" : "—", 1], ["Último acesso", x => fds(x.UltimoAcesso)], ["Dias sem acesso", x => esc(x.DiasSemAcesso ?? "—"), 1]], lista);
}

/* Certificação das pós: data mínima = entrada + 365 dias (regra do CORA), cruzada com documentação e Moodle */
async function telaCertificacao(m){
  const cursos = await tabela("cursos"); await tabela("turmas");
  const pos = cursos.filter(c => /p[oó]s|especializa/i.test(c.CategoriaCurso || "")).map(c => c.IDCurso);
  const [mats, docs, eng] = await Promise.all([
    todas("matriculas", 'IDMatrícula,IDAluno,IDCurso,IDTurma,DataEntrada,DataFimAcesso', x => x.eq("StatusMatricula", "Ativa").in("IDCurso", pos.length ? pos : ["-"]), "cert-mats"),
    todas("documentacao_moodle", 'IDMatrícula,IDAluno,IDTurma,StatusDoc,DataAvaliacao'), todas("engajamento_moodle", 'IDMatrícula,IDAluno,PercentualConclusao,StatusEngajamento')]);
  const fimMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0), em3 = new Date(hoje.getFullYear(), hoje.getMonth() + 4, 0);
  const docDe = {}; docs.forEach(d => docDe[d["IDMatrícula"] || d.IDAluno + d.IDTurma] = d);
  const engDe = {}; eng.forEach(e => engDe[e["IDMatrícula"]] = e);
  const l = mats.map(x => { const e = dataBR(x.DataEntrada); const min = e ? new Date(e.getTime() + 365 * 864e5) : null;
    const doc = docDe[x["IDMatrícula"]] || docDe[x.IDAluno + x.IDTurma]; const g = engDe[x["IDMatrícula"]];
    const fase = !min ? "Sem data de entrada" : min <= hoje ? "Pronto" : min <= fimMes ? "Pronto esse mês" : min <= em3 ? "Próximos 3 meses" : "Ainda no prazo";
    return Object.assign({}, x, {min, fase, doc: doc ? doc.StatusDoc : null, pct: g ? g.PercentualConclusao : null, eng: g ? g.StatusEngajamento : null}); });
  const fases = ["Pronto", "Pronto esse mês", "Próximos 3 meses", "Ainda no prazo", "Sem data de entrada"];
  const c = f => l.filter(x => x.fase === f).length;
  const aptos = l.filter(x => (x.fase === "Pronto" || x.fase === "Pronto esse mês") && x.doc === "Aprovado").length;
  if(st.filtro === undefined || st.filtro === null) st.filtro = "Pronto";
  let lista = l.filter(x => (st.filtro === "aptos" ? (x.fase === "Pronto" || x.fase === "Pronto esse mês") && x.doc === "Aprovado" : st.filtro === "todos" || x.fase === st.filtro) && (!st.f.curso || x.IDCurso === st.f.curso) && (!st.f.doc || (x.doc || "Sem registro") === st.f.doc));
  await nomesAlunos(lista.map(x => x.IDAluno));
  lista = lista.filter(x => busca({n: nomeAluno(x.IDAluno), t: x.IDTurma}, st.q)).sort((a, b) => (a.min || 0) - (b.min || 0));
  LISTA = lista; ABRIR = x => fichaAluno(x.IDAluno);
  m.innerHTML += kpis([{n: "Pronto (já passou de 1 ano)", v: c("Pronto"), filtro: "Pronto", tom: "ok"}, {n: "Pronto esse mês", v: c("Pronto esse mês"), filtro: "Pronto esse mês", tom: "ok"}, {n: "Próximos 3 meses", v: c("Próximos 3 meses"), filtro: "Próximos 3 meses", tom: "atencao"}, {n: "Com documentação aprovada", v: aptos, filtro: "aptos", d: "entre os prontos"}, {n: "Ativas em pós e especialização", v: l.length, filtro: "todos"}])
    + '<div class="aviso" style="margin:0 0 14px"><b>Regra do CORA:</b> data mínima = data de entrada + 365 dias. É um critério de tempo, não a certificação final: confira os requisitos pedagógicos.</div>'
    + '<div class="bar"><input type="search" id="q" placeholder="Buscar aluno ou turma" value="' + esc(st.q) + '">' + selecao("curso", "Curso", unicos(l, "IDCurso"), st.f.curso) + selecao("doc", "Documentação", [...new Set(l.map(x => x.doc || "Sem registro"))].sort(), st.f.doc) + '<span class="hint">' + lista.length + ' alunos</span></div>'
    + tabelaHtml([["Aluno", x => '<b>' + esc(nomeAluno(x.IDAluno)) + '</b>'], ["Curso / turma", x => esc(cursoNome(x.IDCurso)) + '<div class="hint">' + esc(turmaNome(x.IDTurma) || "") + '</div>'], ["Entrada", x => fds(x.DataEntrada)], ["Data mínima", x => '<b>' + fd(x.min) + '</b>'], ["Fase", x => pill(x.fase)], ["Documentação", x => pill(x.doc || "Sem registro")], ["Moodle", x => x.pct != null ? Math.round(x.pct) + "%" : "—", 1]], lista.slice(0, 600));
}

async function telaDocumentacao(m){
  const l = await todas("documentacao_moodle", 'IDDoc,IDMatrícula,IDAluno,NomeAluno,IDCurso,IDTurma,StatusDoc,Tentativa,DataEnvio,DataAvaliacao,Comentario,LinkMoodle,DataSync');
  await tabela("turmas"); await tabela("cursos");
  const ord = ["Pendente", "Necessita ajustes", "Em análise", "Aprovado", "Sem ID Moodle", "Fora da coorte da turma", "Erro na leitura"];
  const cont = {}; l.forEach(x => cont[x.StatusDoc] = (cont[x.StatusDoc] || 0) + 1);
  const sts = ord.filter(s => cont[s]).concat(Object.keys(cont).filter(s => !ord.includes(s)));
  let lista = l.filter(x => (!st.filtro || x.StatusDoc === st.filtro) && (!st.f.turma || x.IDTurma === st.f.turma) && busca({n: x.NomeAluno, t: x.IDTurma, c: x.Comentario}, st.q))
    .sort((a, b) => String(b.DataEnvio || "").localeCompare(String(a.DataEnvio || "")));
  LISTA = lista; ABRIR = x => fichaAluno(x.IDAluno);
  const tom = s => /aprovad/i.test(s) ? "ok" : /análise/i.test(s) ? "" : /ajuste|pendente/i.test(s) ? "atencao" : "mau";
  m.innerHTML += kpis([{n: "Total", v: l.length, filtro: null}].concat(sts.map(s => ({n: s, v: cont[s], filtro: s, tom: tom(s)}))))
    + '<div class="dois">' + barras("Pendentes por turma", contar(l.filter(x => /pendente|ajuste/i.test(x.StatusDoc || "")), x => cursoTurma(x.IDTurma, x.IDCurso)), 8) + barras("Em análise por turma (aguardando a equipe)", contar(l.filter(x => /análise/i.test(x.StatusDoc || "")), x => cursoTurma(x.IDTurma, x.IDCurso)), 8) + '</div>'
    + '<div class="bar"><input type="search" id="q" placeholder="Buscar aluno, turma ou comentário" value="' + esc(st.q) + '">' + selecao("turma", "Turma", unicos(l, "IDTurma"), st.f.turma) + '<span class="hint">' + lista.length + ' registros</span></div>'
    + tabelaHtml([["Aluno", x => '<b>' + esc(x.NomeAluno || x.IDAluno) + '</b>'], ["Curso / turma", x => esc(cursoTurma(x.IDTurma, x.IDCurso))], ["Situação", x => pill(x.StatusDoc)], ["Tentativa", x => esc(x.Tentativa ?? ""), 1], ["Envio", x => fds(x.DataEnvio)], ["Avaliação", x => fds(x.DataAvaliacao)], ["Moodle", x => x.LinkMoodle ? '<a href="' + esc(x.LinkMoodle) + '" target="_blank" rel="noopener" data-nao-abre="1">abrir ↗</a>' : ""]], lista);
}

Object.assign(TELAS, {engajamento: telaEngajamento, certificacao: telaCertificacao, documentacao: telaDocumentacao});
