/* ---------- Ficha do aluno: a vida do aluno na Wainer ----------
   Página própria (cora/#aluno/<IDAluno>), no lugar da janela. Junta tudo o que o CORA e as integrações sabem do aluno:
   cadastro, matrículas, compras (contratos com consultora, canal e valor), parcelas pagas e em aberto (títulos ativos e quitados),
   renegociações, movimentações, Moodle (engajamento, documentação, liberações), contratos e documentos do ZapSign e e-mails.
   Cada aba mostra só o que a permissão da pessoa deixa ler; quando falta permissão, a aba avisa. */
const PD_DEAL = "https://wainerpsicologiacognitiva.pipedrive.com/deal/";
const ALU = {id: null, aba: "tempo", filtroT: "tudo", filtroF: "abertos", dados: null};
const PERM_TAB = {fin: ["financeiro.titulos", "educacional.secretaria"], quit: ["financeiro.titulos"], reneg: ["financeiro.titulos"], docs: ["educacional.secretaria", "financeiro.titulos"], email: ["educacional.secretaria", "integracoes.logs"], lib: ["integracoes.logs", "educacional.secretaria"], engc: ["educacional.acompanhamento"]};
const podeT = k => EU && PERM_TAB[k].some(p => P.tem(EU.permissoes, p));
const idMat = m => m["IDMatrícula"] || m.IDMatricula || m.Matricula || "";
const dt = s => dataBR(s);
const idade = s => { const d = dt(s); if(!d) return ""; let a = hoje.getFullYear() - d.getFullYear(); if(hoje < new Date(hoje.getFullYear(), d.getMonth(), d.getDate())) a--; return a > 0 && a < 120 ? a + " anos" : ""; };
const so = n => String(n || "").replace(/\D/g, "");
const fCPF = c => { const d = so(c); return d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4") : (c || ""); };
const mesAno = d => d ? d.toLocaleDateString("pt-BR", {month: "short", year: "numeric"}).replace(".", "") : "";
const ICA = {mat: "educacional", fim: "cal", mov: "alert", compra: "comercial", pag: "financeiro", venc: "alert", reneg: "note", doc: "note", email: "chat", moodle: "grid", lib: "check", assin: "edit"};

async function fichaAluno(id){ if($("dlg").open) $("dlg").close(); location.hash = "aluno/" + encodeURIComponent(id); }

async function carregarAluno(id){
  const q = (t, c, col, ok) => (ok === false ? Promise.resolve([]) : sb.from(t).select(c || "*").eq(col || "IDAluno", id).then(r => r.data || [], () => []));
  const [al, mats, movs, eng, engc, docM, contr, tits, quit, reneg, docs, ems, lib] = await Promise.all([
    sb.from("alunos").select("*").eq("IDAluno", id).maybeSingle().then(r => r.data, () => null),
    q("matriculas"), q("movimentacoes"), q("engajamento_moodle"), q("engajamento_moodle_cursos", "*", "IDAluno", podeT("engc")), q("documentacao_moodle"),
    q("contratos_financeiros", "*", "IDAluno", podeT("fin")), q("titulos_financeiros", "*", "IDAluno", podeT("fin")), q("titulos_quitados", "*", "IDAluno", podeT("quit")),
    q("renegociacoes", "*", "IDAluno", podeT("reneg")), q("documentos_legais", "*", "IDAluno", podeT("docs")), q("envios_email", "*", "id_aluno", podeT("email")),
    podeT("lib") ? sb.from("moodle_liberacoes").select("*").or("id_aluno.eq." + id + ",cora_id_aluno.eq." + id).then(r => r.data || [], () => []) : Promise.resolve([])
  ]);
  const vistos = new Set(); const titulos = [];
  tits.concat(quit).forEach(t => { if(vistos.has(t.IDTitulo)) return; vistos.add(t.IDTitulo); titulos.push(t); });
  titulos.sort((a, b) => String(b.DataVencimento || "").localeCompare(String(a.DataVencimento || "")));
  mats.sort((x, y) => String(y.DataEntrada || "").localeCompare(String(x.DataEntrada || "")));
  return {a: al || {IDAluno: id}, mats, movs, eng, engc, docM, contr, titulos, reneg, docs, ems, lib};
}

/* eventos da linha do tempo */
function eventosAluno(A){
  const ev = [], add = (data, tipo, grupo, titulo, det, tom) => { const d = dt(data) || (data ? new Date(data) : null); if(d && !isNaN(d)) ev.push({d, tipo, grupo, titulo, det: det || "", tom: tom || ""}); };
  const ct = m => [cursoNome(m.IDCurso), turmaNome(m.IDTurma)].filter(Boolean).filter((v, i, l) => l.indexOf(v) === i).join(" · ");
  A.mats.forEach(m => {
    add(m.DataEntrada, "mat", "academico", "Matrícula em " + cursoNome(m.IDCurso), [turmaNome(m.IDTurma), m.TipoAcesso, m.ResponsavelCadastro ? "por " + m.ResponsavelCadastro : ""].filter(Boolean).join(" · "));
    add(m.DataTrancamento, "mov", "academico", "Trancou " + cursoNome(m.IDCurso), turmaNome(m.IDTurma), "a");
    add(m.DataCancelamento, "mov", "academico", "Cancelou " + cursoNome(m.IDCurso), [turmaNome(m.IDTurma), m.MotivoCancelamento].filter(Boolean).join(" · "), "r");
    add(m["DataTransferência"], "mov", "academico", "Transferência em " + cursoNome(m.IDCurso), ct(m), "a");
    if(m.DataFimAcesso) add(m.DataFimAcesso, "fim", "academico", (dt(m.DataFimAcesso) > hoje ? "Acesso vai até hoje: " : "Acesso terminou: ") + cursoNome(m.IDCurso), turmaNome(m.IDTurma));
  });
  A.movs.forEach(v => add(v.DataSolicitacao, "mov", "academico", (v.TipoMovimentacao || "Movimentação") + " solicitado", [v.StatusSolicitacao, v.Motivo, cursoNome(v["ID Curso"])].filter(Boolean).join(" · "), /cancel/i.test(v.TipoMovimentacao) ? "r" : "a"));
  A.contr.forEach(c => {
    add(c.DataVenda || c.DataContrato, "compra", "financeiro", "Comprou " + (c.ItemVendido || cursoNome(c.IDCurso)), [c.ConsultorVenda ? "com " + c.ConsultorVenda : "", c.CanalVenda, c.ValorContratado ? moeda(c.ValorContratado) : "", c.FormaPagamentoVenda || c.MetodoPagamentoPipedrive].filter(Boolean).join(" · "), "v");
    add(c.DataContratoAssinado, "assin", "comunicacao", "Assinou o contrato de " + cursoNome(c.IDCurso), "");
  });
  // pagamentos juntos por mês e parcelas vencidas num só aviso, para a linha do tempo não virar extrato
  const pm = {};
  A.titulos.forEach(t => { const d = dt(t.DataRecebimento); if(!d || !(Number(t.ValorRecebido) > 0)) return; const k = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); (pm[k] = pm[k] || {d, v: 0, n: 0, g: new Set()}); pm[k].v += Number(t.ValorRecebido); pm[k].n++; if(pm[k].d < d) pm[k].d = d; if(t.GatewayCobranca || t.FormaPagamento) pm[k].g.add(t.GatewayCobranca || t.FormaPagamento); });
  Object.values(pm).forEach(x => add(iso(x.d), "pag", "financeiro", "Pagou " + moeda(x.v), x.n + (x.n > 1 ? " parcelas" : " parcela") + " em " + mesNome(x.d).toLowerCase() + (x.g.size ? " · " + [...x.g].join(", ") : "")));
  const vc = A.titulos.filter(t => /vencid/i.test(t.SituacaoOriginal || "") && !t.DataRecebimento);
  if(vc.length){ const ds = vc.map(t => dt(t.DataVencimento)).filter(Boolean).sort((a, b) => a - b); const tot = vc.reduce((a, t) => a + Number(t.ValorPrevisto || 0), 0);
    if(ds.length) add(iso(ds[0]), "venc", "financeiro", vc.length + (vc.length > 1 ? " parcelas vencidas" : " parcela vencida") + ": " + moeda(tot), "Primeira venceu em " + fd(ds[0]) + (ds.length > 1 ? ", a última em " + fd(ds[ds.length - 1]) : "") + ". Detalhes na aba Financeiro.", "r"); }
  A.reneg.forEach(r => add(r.DataRenegociacao, "reneg", "financeiro", "Renegociação nº " + (r.NumeroRenegociacao || ""), [moeda(r.ValorOriginal) + " → " + moeda(r.ValorNovosTitulos), r.StatusRenegociacao].filter(Boolean).join(" · "), "a"));
  A.docs.forEach(d => add(d.DataConclusao || d.DataEnvio || d.DataSolicitacao, "doc", "comunicacao", (d.TipoDocumento || "Documento") + " (ZapSign)", [d.Status, d.SolicitadoPor ? "por " + d.SolicitadoPor : ""].filter(Boolean).join(" · ")));
  A.ems.forEach(e => add(e.enviado_em || e.criado_em, "email", "comunicacao", "E-mail: " + (e.id_modelo || "mensagem"), [cursoNome(e.id_curso), e.status].filter(Boolean).join(" · ")));
  A.lib.forEach(l => add(l.data_liberacao || l.criado_em, "lib", "academico", "Acesso liberado no Moodle", [cursoNome(l.id_curso), l.acesso_ate ? "até " + fds(l.acesso_ate) : "", l.status].filter(Boolean).join(" · ")));
  A.docM.forEach(d => add(d.DataAvaliacao || d.DataEnvio, "moodle", "academico", "Documentação " + (d.StatusDoc || "enviada"), turmaNome(d.IDTurma)));
  A.eng.forEach(e => add(e.UltimoAcesso, "moodle", "academico", "Último acesso ao Moodle", [turmaNome(e.IDTurma), e.PercentualConclusao != null ? Math.round(e.PercentualConclusao) + "% concluído" : ""].filter(Boolean).join(" · ")));
  return ev.sort((x, y) => y.d - x.d);
}

function abaTempo(A){
  const ev = eventosAluno(A); const f = ALU.filtroT;
  const l = ev.filter(e => f === "tudo" || e.grupo === f);
  const futuros = l.filter(e => e.d > hoje), passados = l.filter(e => e.d <= hoje);
  const chip = (k, n) => '<button type="button" class="chip" data-alu-ft="' + k + '" aria-pressed="' + (f === k) + '">' + n + '</button>';
  let h = '<div class="bar">' + chip("tudo", "Tudo") + chip("academico", "Acadêmico") + chip("financeiro", "Compras e pagamentos") + chip("comunicacao", "Documentos e e-mails") + '</div>';
  const item = e => '<li class="tl-i ' + e.tom + '"><span class="tl-ic">' + P.icon(ICA[e.tipo] || "chart") + '</span><div><b>' + esc(e.titulo) + '</b>' + (e.det ? '<span>' + esc(e.det) + '</span>' : '') + '</div><time>' + fd(e.d) + '</time></li>';
  if(futuros.length) h += '<h2 class="sec">Próximas datas</h2><ol class="tl">' + futuros.slice().reverse().map(item).join("") + '</ol>';
  let ano = null; h += passados.length ? '' : '<div class="empty">Nada registrado aqui ainda.</div>';
  passados.forEach(e => { const y = e.d.getFullYear(); if(y !== ano){ if(ano !== null) h += '</ol>'; ano = y; h += '<h2 class="sec">' + y + '</h2><ol class="tl">'; } h += item(e); });
  if(ano !== null) h += '</ol>';
  return h;
}

function abaMatriculas(A){
  if(!A.mats.length) return '<div class="empty">Nenhuma matrícula no CORA.</div>';
  return '<div class="mcards">' + A.mats.map(m => {
    const id = idMat(m), c = A.contr.find(x => x["IDMatrícula"] === id) || A.contr.find(x => x.IDTurma === m.IDTurma && x.IDCurso === m.IDCurso);
    const e = A.eng.find(x => x["IDMatrícula"] === id) || A.eng.find(x => x.IDTurma === m.IDTurma);
    const d = A.docM.find(x => x["IDMatrícula"] === id) || A.docM.find(x => x.IDTurma === m.IDTurma);
    const mv = A.movs.filter(x => x.Matricula === id);
    const kv = [["Entrada", fds(m.DataEntrada)], ["Fim do acesso", m.DataFimAcesso ? fds(m.DataFimAcesso) : ""], ["Tipo de acesso", m.TipoAcesso], ["Trancamento", m.DataTrancamento ? fds(m.DataTrancamento) : ""], ["Cancelamento", m.DataCancelamento ? fds(m.DataCancelamento) + (m.MotivoCancelamento ? " · " + m.MotivoCancelamento : "") : ""], ["Transferência", m["DataTransferência"] ? fds(m["DataTransferência"]) : ""], ["Matrícula anterior", m.MatriculaAnterior], ["Nova matrícula", m.NovaMatricula], ["Cadastrado por", m.ResponsavelCadastro], ["Último contato", [m.DataContato ? fds(m.DataContato) : "", m.Contato].filter(Boolean).join(" · ")], ["Observações", m.Observacoes], ["Código", id]];
    let h = '<article class="mcard"><header><div><h3>' + esc(cursoNome(m.IDCurso)) + '</h3>' + (m.IDTurma ? '<button type="button" class="lk" data-turma="' + esc(m.IDTurma) + '">' + esc(turmaNome(m.IDTurma)) + '</button>' : '') + '</div>' + pill(m.StatusMatricula) + '</header>'
      + '<dl class="kv2">' + kv.filter(([, v]) => v && String(v).trim() && v !== "—").map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>').join("") + '</dl>';
    if(c) h += '<div class="mbloco"><b>Compra</b><span>' + [c.DataVenda ? fds(c.DataVenda) : (c.DataContrato ? fds(c.DataContrato) : ""), c.ConsultorVenda ? "consultora " + c.ConsultorVenda : "", c.CanalVenda, c.ValorContratado ? moeda(c.ValorContratado) + (c.QuantidadeParcelas ? " em " + c.QuantidadeParcelas + "x" : "") : "", c.FormaPagamentoVenda || c.MetodoPagamentoPipedrive].filter(Boolean).map(esc).join(" · ") + '</span><span>' + pill(c.SituacaoFinanceira || c.StatusContrato) + ' recebido ' + moeda(c.ValorRecebido) + (Number(c.ValorVencido) > 0 ? ' · <b class="mau-t">vencido ' + moeda(c.ValorVencido) + '</b>' : Number(c.ValorEmAberto) > 0 ? ' · em aberto ' + moeda(c.ValorEmAberto) : '') + '</span>'
      + '<span class="mlinks">' + (c.LinkContratoAssinado ? '<a href="' + esc(c.LinkContratoAssinado) + '" target="_blank" rel="noopener">Contrato assinado ↗</a>' : '') + (c.IDNegocioPipedrive ? '<a href="' + PD_DEAL + esc(c.IDNegocioPipedrive) + '" target="_blank" rel="noopener">Negócio no Pipedrive ↗</a>' : '') + '</span></div>';
    if(e) h += '<div class="mbloco"><b>Moodle</b><span>' + pill(e.StatusEngajamento) + ' ' + (e.PercentualConclusao != null ? Math.round(e.PercentualConclusao) + '% concluído' : '') + (e.AtividadesTotal ? ' · ' + num(e.AtividadesConcluidas) + ' de ' + num(e.AtividadesTotal) + ' atividades' : '') + (e.UltimoAcesso ? ' · último acesso ' + fds(e.UltimoAcesso) : '') + (e.DiasSemAcesso != null ? ' (' + esc(e.DiasSemAcesso) + ' dias)' : '') + '</span></div>';
    if(d) h += '<div class="mbloco"><b>Documentação</b><span>' + pill(d.StatusDoc) + (d.DataEnvio ? ' enviada ' + fds(d.DataEnvio) : '') + (d.Comentario ? ' · ' + esc(d.Comentario) : '') + '</span></div>';
    if(mv.length) h += '<div class="mbloco"><b>Movimentações</b>' + mv.map(x => '<span>' + fds(x.DataSolicitacao) + ' · ' + esc(x.TipoMovimentacao || "") + ' ' + pill(x.StatusSolicitacao) + (x.Motivo ? ' · ' + esc(x.Motivo) : '') + '</span>').join("") + '</div>';
    return h + '</article>';
  }).join("") + '</div>';
}

function abaFinanceiro(A){
  if(!podeT("fin")) return '<div class="empty">Seu acesso não inclui o financeiro do aluno (contratos e parcelas). Peça a liberação de Financeiro › Títulos a receber ou Educacional › Secretaria.</div>';
  const s = k => A.contr.reduce((t, c) => t + Number(c[k] || 0), 0);
  let h = kpis([{n: "Comprado", v: moeda(s("ValorContratado"))}, {n: "Pago", v: moeda(s("ValorRecebido")), tom: "ok"}, {n: "Em aberto", v: moeda(s("ValorEmAberto"))}, {n: "Vencido", v: moeda(s("ValorVencido")), tom: s("ValorVencido") > 0 ? "mau" : ""}]);
  h += '<h2 class="sec">Compras (' + A.contr.length + ')</h2>' + (A.contr.length ? tabelaHtml([["Curso", c => '<b>' + esc(c.ItemVendido || cursoNome(c.IDCurso)) + '</b><div class="hint">' + esc(turmaNome(c.IDTurma) || "") + '</div>'], ["Venda", c => esc([c.DataVenda ? fds(c.DataVenda) : "", c.ConsultorVenda, c.CanalVenda].filter(Boolean).join(" · ") || "—")], ["Situação", c => pill(c.SituacaoFinanceira || c.StatusContrato)], ["Valor", c => moeda(c.ValorContratado) + (c.QuantidadeParcelas ? '<div class="hint">' + c.QuantidadeParcelas + 'x</div>' : ''), 1], ["Pago", c => moeda(c.ValorRecebido), 1], ["Aberto", c => moeda(c.ValorEmAberto), 1], ["Vencido", c => Number(c.ValorVencido) > 0 ? '<b class="mau-t">' + moeda(c.ValorVencido) + '</b>' : moeda(c.ValorVencido), 1], ["Gateways", c => esc(c.GatewaysUtilizados || "")]], A.contr) : '<div class="empty">Nenhuma compra registrada.</div>');
  const f = ALU.filtroF, ab = t => !t.DataRecebimento && !/baixad|estorn|renegoc|recebid/i.test(t.SituacaoOriginal || "");
  const l = A.titulos.filter(t => f === "todos" || (f === "abertos" ? ab(t) : f === "vencidos" ? /vencid/i.test(t.SituacaoOriginal || "") : !!t.DataRecebimento));
  const chip = (k, n, c) => '<button type="button" class="chip" data-alu-ff="' + k + '" aria-pressed="' + (f === k) + '">' + n + ' (' + c + ')</button>';
  h += '<h2 class="sec">Parcelas</h2><div class="bar">' + chip("abertos", "Em aberto", A.titulos.filter(ab).length) + chip("vencidos", "Vencidas", A.titulos.filter(t => /vencid/i.test(t.SituacaoOriginal || "")).length) + chip("pagos", "Pagas", A.titulos.filter(t => !!t.DataRecebimento).length) + chip("todos", "Todas", A.titulos.length) + '</div>'
    + tabelaHtml([["Vencimento", t => fds(t.DataVencimento)], ["Descrição", t => esc(t.Descricao || "") + (t.NumeroParcela && t.TotalParcelas ? '<div class="hint">parcela ' + t.NumeroParcela + '/' + t.TotalParcelas + '</div>' : '')], ["Valor", t => moeda(t.ValorPrevisto), 1], ["Pago", t => t.DataRecebimento ? moeda(t.ValorRecebido) + '<div class="hint">' + fds(t.DataRecebimento) + '</div>' : '—', 1], ["Situação", t => pill(t.SituacaoOriginal)], ["Como", t => esc([t.GatewayCobranca, t.FormaPagamento || t.MeioRecebimento].filter(Boolean).join(" · "))]], l);
  if(!podeT("quit")) h += '<p class="hint">Parcelas já quitadas ficam no Financeiro › Títulos a receber; seu acesso mostra só as ativas.</p>';
  if(A.reneg.length) h += '<h2 class="sec">Renegociações (' + A.reneg.length + ')</h2>' + tabelaHtml([["Data", r => fds(r.DataRenegociacao)], ["Nº", r => esc(r.NumeroRenegociacao || "")], ["Antes", r => moeda(r.ValorOriginal) + '<div class="hint">' + num(r.QtdTitulosOriginais) + ' parcelas</div>', 1], ["Depois", r => moeda(r.ValorNovosTitulos) + '<div class="hint">' + num(r.QtdNovosTitulos) + ' parcelas</div>', 1], ["Situação", r => pill(r.StatusRenegociacao)], ["Obs.", r => esc(r.Observacao || "")]], A.reneg);
  return h;
}

function abaMoodle(A){
  const a = A.a; let h = '<dl class="kv2 solto">' + [["Usuário", a.UsuarioMoodle], ["E-mail no Moodle", a.EmailMoodle], ["ID no Moodle", a.IDMoodleUsuario], ["Sincronização", a.StatusSyncMoodle]].filter(([, v]) => v).map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>').join("") + '</dl>';
  h += '<h2 class="sec">Engajamento por turma</h2>' + (A.eng.length ? tabelaHtml([["Turma", e => esc(turmaNome(e.IDTurma))], ["Situação", e => pill(e.StatusEngajamento)], ["Conclusão", e => e.PercentualConclusao != null ? Math.round(e.PercentualConclusao) + "%" : "—", 1], ["Média da turma", e => e.MediaTurma != null ? Math.round(e.MediaTurma) + "%" : "—", 1], ["Atividades", e => num(e.AtividadesConcluidas) + " / " + num(e.AtividadesTotal), 1], ["Último acesso", e => fds(e.UltimoAcesso)], ["Dias sem acesso", e => esc(e.DiasSemAcesso ?? ""), 1]], A.eng) : '<div class="empty">Sem dados de engajamento.</div>');
  if(A.engc.length) h += '<h2 class="sec">Por curso do Moodle</h2>' + tabelaHtml([["Curso no Moodle", e => esc(e.NomeCursoMoodle || "")], ["Situação", e => pill(e.CursoConcluido ? "Concluído" : e.StatusEngajamento)], ["Conclusão", e => e.PercentualConclusao != null ? Math.round(e.PercentualConclusao) + "%" : "—", 1], ["Último acesso", e => fds(e.UltimoAcesso)]], A.engc);
  h += '<h2 class="sec">Documentação</h2>' + (A.docM.length ? tabelaHtml([["Turma", d => esc(turmaNome(d.IDTurma))], ["Situação", d => pill(d.StatusDoc)], ["Tentativa", d => esc(d.Tentativa ?? ""), 1], ["Envio", d => fds(d.DataEnvio)], ["Avaliação", d => fds(d.DataAvaliacao)], ["Comentário", d => esc(d.Comentario || "")], ["", d => d.LinkMoodle ? '<a href="' + esc(d.LinkMoodle) + '" target="_blank" rel="noopener">abrir ↗</a>' : ""]], A.docM) : '<div class="empty">Nenhuma documentação enviada.</div>');
  if(A.lib.length) h += '<h2 class="sec">Liberações de acesso</h2>' + tabelaHtml([["Quando", l => fds(l.data_liberacao || l.criado_em)], ["Curso", l => esc(cursoNome(l.id_curso) || l.projeto_titulo || "")], ["Acesso até", l => fds(l.acesso_ate)], ["Situação", l => pill(l.status)], ["Origem", l => esc(l.origem || "")]], A.lib);
  return h;
}

function abaComunicacao(A){
  let h = '';
  h += '<h2 class="sec">Contratos e documentos (ZapSign)</h2>' + (!podeT("docs") ? '<p class="hint">Seu acesso não inclui os documentos do ZapSign.</p>' : A.docs.length ? tabelaHtml([["Solicitado", d => fds(d.DataSolicitacao)], ["Documento", d => esc(d.TipoDocumento || "")], ["Situação", d => pill(d.Status)], ["Assinado pelo aluno", d => fds(d.DataAssinaturaAluno)], ["Concluído", d => fds(d.DataConclusao)], ["", d => d.LinkPDFAssinado ? '<a href="' + esc(d.LinkPDFAssinado) + '" target="_blank" rel="noopener">PDF assinado ↗</a>' : d.LinkDocumentoZapsign ? '<a href="' + esc(d.LinkDocumentoZapsign) + '" target="_blank" rel="noopener">abrir ↗</a>' : ""]], A.docs) : '<div class="empty">Nenhum documento.</div>');
  h += '<h2 class="sec">E-mails enviados</h2>' + (!podeT("email") ? '<p class="hint">Seu acesso não inclui o histórico de e-mails.</p>' : A.ems.length ? tabelaHtml([["Quando", e => fds(e.enviado_em || e.criado_em)], ["Modelo", e => esc(e.id_modelo || "")], ["Curso", e => esc(cursoNome(e.id_curso) || "")], ["Situação", e => pill(e.status)], ["Código", e => esc(e.codigo_laboratorio || "")]], A.ems) : '<div class="empty">Nenhum e-mail enviado pelo educacional.</div>');
  return h;
}

function abaDados(A){
  const a = A.a, tel = (d, n) => [d ? "(" + d + ")" : "", n].filter(Boolean).join(" ");
  const end = [[a["Endereço"], a["Número"]].filter(Boolean).join(", "), a.Complemento, a.Bairro, [a.Cidade, a.Estado].filter(Boolean).join(" / "), a.CEP, a["País"]].filter(Boolean).join(" · ");
  const kv = [["Nome", a.NomeCompleto], ["CPF", fCPF(a.CPF)], ["RG", a.RG], ["Nascimento", a.DataNasc ? fds(a.DataNasc) + (idade(a.DataNasc) ? " (" + idade(a.DataNasc) + ")" : "") : ""], ["Sexo", a.Sexo], ["Estado civil", a.EstCivil], ["E-mail", a.Email], ["Telefone", tel(a["DDD Telefone"], a.Telefone)], ["Telefone 2", tel(a["DDD Telefone 2"], a["Telefone 2"])], ["Endereço", end], ["Código no CORA", a.IDAluno], ["Cadastro atualizado", a.updated_at ? fds(String(a.updated_at).slice(0, 10)) : ""]];
  return '<dl class="kv2 solto">' + kv.filter(([, v]) => v && String(v).trim()).map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>').join("") + '</dl>';
}

const ABAS_ALU = [["tempo", "Linha do tempo"], ["matriculas", "Matrículas"], ["financeiro", "Financeiro"], ["moodle", "Moodle"], ["comunicacao", "Documentos e e-mails"], ["dados", "Dados pessoais"]];
function pintarAluno(){
  const A = ALU.dados, box = $("alu-corpo"); if(!A || !box) return;
  document.querySelectorAll("[data-alu-aba]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.aluAba === ALU.aba)));
  box.innerHTML = ({tempo: abaTempo, matriculas: abaMatriculas, financeiro: abaFinanceiro, moodle: abaMoodle, comunicacao: abaComunicacao, dados: abaDados})[ALU.aba](A);
}

async function paginaAluno(m, id){
  if(ALU.id !== id){ ALU.id = id; ALU.aba = "tempo"; ALU.filtroT = "tudo"; ALU.filtroF = "abertos"; ALU.dados = null; }
  m.insertAdjacentHTML("beforeend", '<div id="alu"><p class="hint">Carregando a ficha…</p></div>');
  const A = ALU.dados || (ALU.dados = await carregarAluno(id));
  const a = A.a, nome = a.NomeCompleto || "Aluno " + id;
  document.title = nome + " · Alunos · Portal Wainer";
  const h1 = m.querySelector("h1"); if(h1) h1.textContent = nome;
  const cr = m.querySelector(".crumbs span:last-child"); if(cr) cr.textContent = nome;
  const desc = m.querySelector("h1 + p"); if(desc) desc.remove();
  const av = m.querySelector(".aviso"); if(av) av.remove();
  const ativas = A.mats.filter(x => /ativ/i.test(x.StatusMatricula || "")).length;
  const desde = A.mats.map(x => dt(x.DataEntrada)).filter(Boolean).sort((x, y) => x - y)[0];
  const venc = A.contr.reduce((t, c) => t + Number(c.ValorVencido || 0), 0);
  const ultimo = A.eng.map(e => dt(e.UltimoAcesso)).filter(Boolean).sort((x, y) => y - x)[0];
  const fone = so((a["DDD Telefone"] || "") + (a.Telefone || ""));
  const chips = [desde ? "Aluno desde " + mesAno(desde) : "", A.mats.length ? ativas + " de " + A.mats.length + " matrícula" + (A.mats.length > 1 ? "s" : "") + " ativa" + (ativas === 1 ? "" : "s") : "Sem matrículas", podeT("fin") && A.contr.length ? (venc > 0 ? "<b class='mau-t'>" + moeda(venc) + " vencido</b>" : "Financeiro em dia") : "", ultimo ? "Moodle: " + fd(ultimo) : ""].filter(Boolean);
  $("alu").innerHTML = '<section class="alu-topo"><span class="alu-av">' + esc(P.iniciais({nome})) + '</span><div class="alu-id"><div class="alu-ch">' + chips.map(c => '<span>' + c + '</span>').join("") + '</div>'
    + '<div class="alu-ct">' + (a.CPF ? '<span>CPF ' + esc(fCPF(a.CPF)) + '</span>' : '') + (a.Email ? '<a href="mailto:' + esc(a.Email) + '">' + esc(a.Email) + '</a>' : '') + (fone.length >= 10 ? '<a href="https://wa.me/55' + fone + '" target="_blank" rel="noopener">WhatsApp ' + esc("(" + (a["DDD Telefone"] || "") + ") " + (a.Telefone || "")) + '</a>' : '') + (a.Cidade ? '<span>' + esc([a.Cidade, a.Estado].filter(Boolean).join(" / ")) + '</span>' : '') + '</div></div></section>'
    + '<nav class="alu-abas">' + ABAS_ALU.map(([k, n]) => '<button type="button" class="chip" data-alu-aba="' + k + '" aria-pressed="' + (ALU.aba === k) + '">' + n + '</button>').join("") + '</nav><div id="alu-corpo"></div>';
  pintarAluno();
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-alu-aba]"); if(b){ ALU.aba = b.dataset.aluAba; pintarAluno(); return; }
  const t = e.target.closest("[data-alu-ft]"); if(t){ ALU.filtroT = t.dataset.aluFt; pintarAluno(); return; }
  const f = e.target.closest("[data-alu-ff]"); if(f){ ALU.filtroF = f.dataset.aluFf; pintarAluno(); return; }
});
