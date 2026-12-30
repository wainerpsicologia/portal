/* ---------- Ficha do aluno: a vida do aluno na Wainer ----------
   Página própria (cora/#aluno/<IDAluno>), no lugar da janela. Junta tudo o que o CORA e as integrações sabem do aluno:
   cadastro, matrículas, compras (contratos com consultora, canal e valor), parcelas pagas e em aberto (títulos ativos e quitados),
   renegociações, movimentações, Moodle (engajamento, documentação, liberações), contratos e documentos do ZapSign e e-mails.
   Cada aba mostra só o que a permissão da pessoa deixa ler; quando falta permissão, a aba avisa. */
const PD_DEAL = "https://wainerpsicologiacognitiva.pipedrive.com/deal/";
const ALU = {id: null, aba: "tempo", filtroT: "tudo", filtroF: "abertos", dados: null, mat: null, filtroM: "todos"};
const PERM_TAB = {fin: ["financeiro.titulos", "educacional.secretaria"], quit: ["financeiro.titulos"], reneg: ["financeiro.titulos"], docs: ["educacional.secretaria", "financeiro.titulos"], email: ["educacional.secretaria", "integracoes.logs"], lib: ["integracoes.logs", "educacional.secretaria"], engc: ["educacional.acompanhamento"]};
const podeT = k => EU && PERM_TAB[k].some(p => P.tem(EU.permissoes, p));
const idMat = m => m["IDMatrícula"] || m.IDMatricula || m.Matricula || "";
const dt = s => dataBR(s);
const idade = s => { const d = dt(s); if(!d) return ""; let a = hoje.getFullYear() - d.getFullYear(); if(hoje < new Date(hoje.getFullYear(), d.getMonth(), d.getDate())) a--; return a > 0 && a < 120 ? a + " anos" : ""; };
const so = n => String(n || "").replace(/\D/g, "");
const fCPF = c => { const d = so(c); return d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4") : (c || ""); };
const mesAno = d => d ? d.toLocaleDateString("pt-BR", {month: "short", year: "numeric"}).replace(".", "") : "";
/* observação da matrícula sem os dados técnicos das integrações (ex.: INTEGRACAO_CORA {json}) */
const obsMatricula = o => String(o || "").replace(/\{[\s\S]*\}/g, " ").replace(/\bINTEGRACAO_[A-Z_]+\b/g, " ").replace(/\s+/g, " ").replace(/^[\s·|,;-]+|[\s·|,;-]+$/g, "").trim();
const ICA = {mat: "educacional", fim: "cal", mov: "alert", compra: "comercial", pag: "financeiro", venc: "alert", reneg: "note", doc: "note", email: "chat", moodle: "grid", lib: "check", assin: "edit"};

async function fichaAluno(id){ if($("dlg").open) $("dlg").close(); location.hash = "aluno/" + encodeURIComponent(id); }

async function carregarAluno(id){
  const q = (t, c, col, ok) => (ok === false ? Promise.resolve([]) : sb.from(t).select(c || "*").eq(col || "IDAluno", id).then(r => r.data || [], () => []));
  const [al, mats, movs, eng, engc, docM, contr, tits, quit, reneg, docs, ems, lib, movped, pd, moodle, ext, trilhas] = await Promise.all([
    sb.from("alunos").select("*").eq("IDAluno", id).maybeSingle().then(r => r.data, () => null),
    q("matriculas"), q("movimentacoes"), q("engajamento_moodle"), q("engajamento_moodle_cursos", "*", "IDAluno", podeT("engc")), q("documentacao_moodle"),
    q("contratos_financeiros", "*", "IDAluno", podeT("fin")), q("titulos_financeiros", "*", "IDAluno", podeT("fin")), q("titulos_quitados", "*", "IDAluno", podeT("quit")),
    q("renegociacoes", "*", "IDAluno", podeT("reneg")), q("documentos_legais", "*", "IDAluno", podeT("docs")), q("envios_email", "*", "id_aluno", podeT("email")),
    podeT("lib") ? sb.from("moodle_liberacoes").select("*").or("id_aluno.eq." + id + ",cora_id_aluno.eq." + id).then(r => r.data || [], () => []) : Promise.resolve([]),
    sb.from("cora_mov_pedidos").select("*").eq("id_aluno", id).order("criado_em", {ascending: false}).then(r => r.data || [], () => []),
    sb.rpc("aluno_negocios_pd", {p_id: id}).then(r => r.error ? null : r.data, () => null),
    sb.rpc("aluno_moodle", {p_id: id}).then(r => r.error ? null : r.data, () => null),
    sb.from("cora_acesso_extensoes").select("*").eq("id_aluno", id).order("criado_em", {ascending: false}).then(r => r.data || [], () => []),
    sb.rpc("cora_andamento_aluno", {p_id: id}).then(r => r.error ? [] : r.data || [], () => [])
  ]);
  const vistos = new Set(); const titulos = [];
  tits.concat(quit).forEach(t => { if(vistos.has(t.IDTitulo)) return; vistos.add(t.IDTitulo); titulos.push(t); });
  titulos.sort((a, b) => String(b.DataVencimento || "").localeCompare(String(a.DataVencimento || "")));
  mats.sort((x, y) => String(y.DataEntrada || "").localeCompare(String(x.DataEntrada || "")));
  // score e nível: gravados toda madrugada (aluno_indicadores_cache); se o aluno ainda não tem, calcula na hora
  let ind = await sb.from("aluno_indicadores_cache").select("dados,calculado_em").eq("id_aluno", id).maybeSingle().then(r => r.data ? Object.assign(r.data.dados || {}, {calculado_em: r.data.calculado_em}) : null, () => null);
  if(!ind) ind = await sb.rpc("aluno_indicadores", {p_id: id}).then(r => r.error ? null : r.data, () => null);
  return {a: al || {IDAluno: id}, mats, movs, eng, engc, docM, contr, titulos, reneg, docs, ems, lib, ind, movped, pd, moodle, ext, trilhas};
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
  (A.ext || []).forEach(x => add(x.criado_em, "fim", "academico", "Acesso estendido: " + cursoNome(x.id_curso), [(x.fim_antes ? fds(x.fim_antes) + " → " : "até ") + fds(x.fim_novo), x.motivo, x.criado_por ? "por " + String(x.criado_por).split("@")[0] : "", x.moodle_status === "feito" ? "Moodle atualizado" : x.moodle_status === "erro" ? "erro no Moodle" : ""].filter(Boolean).join(" · "), x.moodle_status === "erro" ? "a" : "v"));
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
  A.docM.forEach(d => add(d.DataAvaliacao || d.DataEnvio, "moodle", "academico", "Documentação " + (d.StatusDoc || "enviada"), cursoTurma(d.IDTurma, d.IDCurso)));
  A.eng.forEach(e => add(e.UltimoAcesso, "moodle", "academico", "Último acesso ao Moodle", [cursoTurma(e.IDTurma, e.IDCurso), e.PercentualConclusao != null ? Math.round(e.PercentualConclusao) + "% concluído" : ""].filter(Boolean).join(" · ")));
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

/* ---------- Negócios do Pipedrive por matrícula (RPC aluno_negocios_pd) ----------
   Ordem do casamento: vínculo explícito (código MT9P<negócio>, contrato, movimentação, ZapSign) →
   título do negócio igual ao TítuloPipedrive da turma (ou do curso) no mapeamento das integrações, o mais próximo da entrada. */
const PD_ST = {won: ["Ganho", "v"], lost: ["Perdido", "r"], open: ["Em aberto", "a"]};
const pdPill = n => n && PD_ST[n.status] ? '<span class="pill ' + PD_ST[n.status][1] + '">' + PD_ST[n.status][0] + '</span>' : '<span class="pill">Situação não sincronizada</span>';
const pdNorm = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
function pdCasar(A){
  if(A._pd && A._pd.mats === A.mats) return A._pd;
  const negs = (A.pd && A.pd.negocios) || [], tit = {}; ((A.pd && A.pd.titulos) || []).forEach(t => tit[t.mat] = t);
  const porMat = {}, usados = new Set(), porId = {}; negs.forEach(n => porId[n.id] = n);
  negs.forEach(n => (n.mats || []).forEach(m => { if(!porMat[m]){ porMat[m] = {n, como: "vinculado"}; usados.add(n.id); } }));
  A.mats.forEach(m => { const id = idMat(m); if(porMat[id]) return;
    const mt = /^MT9P(\d+)/.exec(id) || null, c = A.contr.find(x => x["IDMatrícula"] === id && x.IDNegocioPipedrive);
    const d = mt ? mt[1] : c ? String(c.IDNegocioPipedrive).replace(/\D/g, "") : null;
    if(d){ porMat[id] = {n: porId[d] || {id: d}, como: "vinculado"}; usados.add(Number(d)); } });
  A.mats.slice().sort((x, y) => String(y.DataEntrada || "").localeCompare(String(x.DataEntrada || ""))).forEach(m => {
    const id = idMat(m); if(porMat[id]) return; const t = tit[id]; if(!t) return;
    const ent = dt(m.DataEntrada), alvo = l => new Set((l || []).map(pdNorm));
    for(const l of [t.turma, t.curso]){ const ok = alvo(l); if(!ok.size) continue;
      const cand = negs.filter(n => !usados.has(n.id) && ok.has(pdNorm(n.titulo)));
      if(!cand.length) continue;
      const dist = n => ent ? Math.abs(new Date(n.won_time || n.add_time) - ent) : 0;
      cand.sort((a, b) => (a.status === "won" ? 0 : 1) - (b.status === "won" ? 0 : 1) || dist(a) - dist(b));
      porMat[id] = {n: cand[0], como: "pelo nome do curso"}; usados.add(cand[0].id); break; } });
  return (A._pd = {mats: A.mats, porMat, outros: negs.filter(n => !usados.has(n.id))});
}
function pdBloco(A, m){
  const x = pdCasar(A).porMat[idMat(m)];
  if(!x) return A.pd ? '<div class="mbloco"><b>Pipedrive</b><span class="hint">Nenhum negócio encontrado para esta matrícula.</span></div>' : '';
  const n = x.n;
  return '<div class="mbloco"><b>Pipedrive</b><span>' + pdPill(n.status ? n : null) + ' ' + esc(n.titulo || "Negócio " + n.id) + (n.status === "won" && n.won_time ? ' · ganho em ' + fds(String(n.won_time).slice(0, 10)) : n.status === "lost" && n.lost_time ? ' · perdido em ' + fds(String(n.lost_time).slice(0, 10)) + (n.motivo_perda ? ' (' + esc(n.motivo_perda) + ')' : '') : '') + (n.dono ? ' · ' + esc(n.dono) : '') + '</span>'
    + '<span class="mlinks"><a href="' + PD_DEAL + esc(n.id) + '" target="_blank" rel="noopener">Abrir negócio no Pipedrive ↗</a>' + (x.como !== "vinculado" ? '<span class="hint">ligado ' + esc(x.como) + '</span>' : '') + '</span></div>';
}
function pdOutros(A, titulo){
  const l = pdCasar(A).outros; if(!l.length) return '';
  return '<h2 class="sec">' + esc(titulo) + ' (' + l.length + ')</h2>' + tabelaHtml([["Negócio", n => '<b>' + esc(n.titulo || "") + '</b>' + (n.por_telefone ? '<div class="hint">achado pelo telefone</div>' : '')], ["Situação", n => pdPill(n) + (n.motivo_perda ? '<div class="hint">' + esc(n.motivo_perda) + '</div>' : '')], ["Criado", n => fds(String(n.add_time || "").slice(0, 10))], ["Ganho / perdido", n => fds(String(n.won_time || n.lost_time || "").slice(0, 10))], ["Consultora", n => esc(n.dono || "")], ["Valor", n => n.valor ? moeda(n.valor) : "—", 1], ["", n => '<a href="' + PD_DEAL + esc(n.id) + '" target="_blank" rel="noopener">abrir ↗</a>']], l)
    + '<p class="hint">Negócios da mesma pessoa no Pipedrive que não foram ligados a nenhuma matrícula (ex.: combo, curso sem nome no mapeamento ou negócio perdido).</p>';
}

function pdDetalhe(A, m){
  const x = pdCasar(A).porMat[idMat(m)];
  if(!x) return A.pd ? '<div class="pd-det vazio"><b>Pipedrive</b><span class="hint">Nenhum negócio encontrado para esta matrícula. Veja abaixo os outros negócios do aluno, se houver.</span></div>' : '';
  const n = x.n, d = v => v ? fds(String(v).slice(0, 10)) : "";
  return '<div class="pd-det"><div class="pd-det-t"><b>Negócio no Pipedrive</b>' + pdPill(n.status ? n : null) + '</div>'
    + '<dl class="kv2">' + [["Negócio", n.titulo], ["Consultora", n.dono], ["Valor", n.valor ? moeda(n.valor) : ""], ["Criado em", d(n.add_time)], ["Ganho em", d(n.won_time)], ["Perdido em", d(n.lost_time)], ["Motivo da perda", n.motivo_perda], ["Como foi ligado", x.como === "vinculado" ? "" : "pelo nome do curso no mapeamento das integrações"]].filter(([, v]) => v).map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>').join("") + '</dl>'
    + '<span class="mlinks"><a href="' + PD_DEAL + esc(n.id) + '" target="_blank" rel="noopener">Abrir negócio no Pipedrive ↗</a></span></div>';
}

function abaMatriculas(A){
  if(ALU.mat && A === ALU.dados) return detalheMatricula(A, ALU.mat);
  if(!A.mats.length) return '<div class="empty">Nenhuma matrícula no CORA.' + (typeof aedPode === "function" && aedPode() ? ' Use <b>Nova matrícula</b> no topo da ficha.' : '') + '</div>';
  return resumoMatriculas(A) + '<div class="mcards">' + A.mats.map(m => {
    const id = idMat(m), c = A.contr.find(x => x["IDMatrícula"] === id) || A.contr.find(x => x.IDTurma === m.IDTurma && x.IDCurso === m.IDCurso);
    const e = A.eng.find(x => x["IDMatrícula"] === id) || A.eng.find(x => x.IDTurma === m.IDTurma);
    const d = A.docM.find(x => x["IDMatrícula"] === id) || A.docM.find(x => x.IDTurma === m.IDTurma);
    const mv = A.movs.filter(x => x.Matricula === id);
    const kv = [["Entrada", fds(m.DataEntrada)], ["Fim do acesso", m.DataFimAcesso ? fds(m.DataFimAcesso) : ""], ["Tipo de acesso", m.TipoAcesso], ["Trancamento", m.DataTrancamento ? fds(m.DataTrancamento) : ""], ["Cancelamento", m.DataCancelamento ? fds(m.DataCancelamento) + (m.MotivoCancelamento ? " · " + m.MotivoCancelamento : "") : ""], ["Transferência", m["DataTransferência"] ? fds(m["DataTransferência"]) : ""], ["Matrícula anterior", m.MatriculaAnterior], ["Nova matrícula", m.NovaMatricula], ["Cadastrado por", m.ResponsavelCadastro], ["Último contato", [m.DataContato ? fds(m.DataContato) : "", m.Contato].filter(Boolean).join(" · ")], ["Observações", obsMatricula(m.Observacoes)], ["Código", id]];
    let h = '<article class="mcard"><header><div><h3>' + esc(cursoNome(m.IDCurso)) + '</h3>' + (m.IDTurma ? '<button type="button" class="lk" data-turma="' + esc(m.IDTurma) + '">' + esc(turmaNome(m.IDTurma)) + '</button>' : '') + '</div>' + pill(m.StatusMatricula) + '</header>'
      + '<dl class="kv2">' + kv.filter(([, v]) => v && String(v).trim() && v !== "—").map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>').join("") + '</dl>';
    if(c) h += '<div class="mbloco"><b>Compra</b><span>' + [c.DataVenda ? fds(c.DataVenda) : (c.DataContrato ? fds(c.DataContrato) : ""), c.ConsultorVenda ? "consultora " + c.ConsultorVenda : "", c.CanalVenda, c.ValorContratado ? moeda(c.ValorContratado) + (c.QuantidadeParcelas ? " em " + c.QuantidadeParcelas + "x" : "") : "", c.FormaPagamentoVenda || c.MetodoPagamentoPipedrive].filter(Boolean).map(esc).join(" · ") + '</span><span>' + pill(c.SituacaoFinanceira || c.StatusContrato) + ' recebido ' + moeda(c.ValorRecebido) + (Number(c.ValorVencido) > 0 ? ' · <b class="mau-t">vencido ' + moeda(c.ValorVencido) + '</b>' : Number(c.ValorEmAberto) > 0 ? ' · em aberto ' + moeda(c.ValorEmAberto) : '') + '</span>'
      + '<span class="mlinks">' + (c.LinkContratoAssinado ? '<a href="' + esc(c.LinkContratoAssinado) + '" target="_blank" rel="noopener">Contrato assinado ↗</a>' : '') + '</span></div>';
    h += pdBloco(A, m);
    h += mdlCartao(A, m, e);
    const ex = (A.ext || []).filter(x => x.id_matricula === id);
    if(ex.length && typeof AC_ST !== "undefined") h += '<div class="mbloco"><b>Prazo de acesso</b><span>Estendido ' + ex.length + (ex.length > 1 ? ' vezes' : ' vez') + '; última até ' + fds(ex[0].fim_novo) + ' ' + '<span class="pill ' + ((AC_ST[ex[0].moodle_status] || [])[1] || "") + '">' + esc((AC_ST[ex[0].moodle_status] || [ex[0].moodle_status])[0]) + '</span></span></div>';
    if(d) h += '<div class="mbloco"><b>Documentação</b><span>' + pill(d.StatusDoc) + (d.DataEnvio ? ' enviada ' + fds(d.DataEnvio) : '') + (d.Comentario ? ' · ' + esc(d.Comentario) : '') + '</span></div>';
    if(mv.length) h += '<div class="mbloco"><b>Movimentações</b>' + mv.map(x => '<span>' + fds(x.DataSolicitacao) + ' · ' + esc(x.TipoMovimentacao || "") + ' ' + pill(x.StatusSolicitacao) + (x.Motivo ? ' · ' + esc(x.Motivo) : '') + '</span>').join("") + '</div>';
    // botão para abrir tudo desta matrícula (página própria: #aluno/<id>/m/<matrícula>)
    const ver = '<a class="btn primary" href="#aluno/' + encodeURIComponent((A.a && A.a.IDAluno) || ALU.id || "") + '/m/' + encodeURIComponent(id) + '">Ver detalhes da matrícula</a>';
    let mb = typeof movBloco === "function" ? movBloco(m, A.movped) : "";
    const ab = '<div class="pd-acoes" style="margin:0">';
    const ed = (typeof aedBotaoEditarMat === "function" ? aedBotaoEditarMat(m) : "") + (typeof acBotao === "function" ? acBotao(m) : "");
    if(id) mb = mb.includes(ab) ? mb.replace(ab, ab + ver + ed) : mb + '<div class="pd-acoes mc-acoes">' + ver + ed + '</div>';
    h += mb;
    return h + '</article>';
  }).join("") + '</div>' + pdOutros(A, "Outros negócios do aluno no Pipedrive");
}

/* ---------- Detalhe de uma matrícula: tudo o que acontece com o aluno naquela matrícula ----------
   Abre em #aluno/<IDAluno>/m/<IDMatrícula> (botão "Ver detalhes da matrícula" no cartão).
   Visual: cabeçalho, jornada da matrícula (venda → contrato → acesso → estudos → documentação → conclusão),
   avisos do que precisa de atenção e quatro abas: Visão geral, Financeiro, Estudos e Histórico (ALU.subM). */
const MD_ABAS = [["geral", "Resumo", "grid"], ["fin", "Financeiro", "wallet"], ["estudos", "Estudos", "activity"], ["hist", "Histórico", "soon"]];
function mdDados(A, idm){
  const m = A.mats.find(x => idMat(x) === idm); if(!m) return null;
  const porId = l => l.filter(x => x["IDMatrícula"] === idm);
  let cs = porId(A.contr); if(!cs.length) cs = A.contr.filter(x => !x["IDMatrícula"] && x.IDTurma === m.IDTurma && x.IDCurso === m.IDCurso);
  const cids = new Set(cs.map(c => c.IDContrato).filter(Boolean));
  const ts = A.titulos.filter(t => t["IDMatrícula"] === idm || cids.has(t.IDContrato)).sort((a, b) => String(a.DataVencimento || "").localeCompare(String(b.DataVencimento || "")));
  const eng = A.eng.find(x => x["IDMatrícula"] === idm) || A.eng.find(x => !x["IDMatrícula"] && x.IDTurma === m.IDTurma);
  let engc = porId(A.engc); if(!engc.length) engc = A.engc.filter(x => !x["IDMatrícula"] && x.IDTurma === m.IDTurma);
  let dms = porId(A.docM); if(!dms.length) dms = A.docM.filter(x => !x["IDMatrícula"] && x.IDTurma === m.IDTurma);
  const D = {m, cs, ts, eng, engc, dms,
    rs: A.reneg.filter(r => r["IDMatrícula"] === idm || cids.has(r.IDContrato)),
    mvs: A.movs.filter(x => x.Matricula === idm),
    mps: (A.movped || []).filter(x => x.id_matricula === idm || x.id_mat_nova === idm),
    docs: A.docs.filter(d => d["IDMatrícula"] === idm || cids.has(d.IDContrato)),
    ems: A.ems.filter(e => e.id_curso && e.id_curso === m.IDCurso),
    libs: A.lib.filter(l => l.cora_id_matricula === idm || (!l.cora_id_matricula && l.id_curso && l.id_curso === m.IDCurso)),
    pd: pdCasar(A).porMat[idm] || null};
  D.soma = k => cs.reduce((t, c) => t + Number(c[k] || 0), 0);
  D.pago = t => !!t.DataRecebimento && Number(t.ValorRecebido) > 0;
  D.venc = t => /vencid/i.test(t.SituacaoOriginal || "") && !t.DataRecebimento;
  D.aberto = t => !t.DataRecebimento && !/baixad|estorn|renegoc|recebid|cancel/i.test(t.SituacaoOriginal || "");
  D.docAtual = dms.slice().sort((a, b) => (Number(b.Tentativa) || 0) - (Number(a.Tentativa) || 0) || String(b.DataEnvio || "").localeCompare(String(a.DataEnvio || "")))[0] || null;
  return D;
}
/* passos da jornada: tom ok (feito), at (atenção), cr (problema), "" (ainda não) */
function mdJornada(A, D){
  const m = D.m, c = D.cs[0], n = D.pd && D.pd.n, e = D.eng, d = D.docAtual, st = m.StatusMatricula || "";
  const assin = (c && c.DataContratoAssinado) || (D.docs.find(x => /conclu|assinad/i.test(x.Status || "")) || {}).DataConclusao;
  const lib = D.libs.find(l => /ok|liberad|conclu|sucesso/i.test(l.status || "")) || D.libs[0];
  const p = e && e.PercentualConclusao != null ? Math.round(e.PercentualConclusao) : null;
  const dia = v => v ? fds(String(v).slice(0, 10)) : "";
  return [
    {ic: "comercial", t: "Venda", tom: n && n.status === "won" || c ? "ok" : n && n.status === "lost" ? "cr" : "", s: n && n.status === "won" ? "Ganho " + dia(n.won_time) : n && n.status === "lost" ? "Negócio perdido" : c && (c.DataVenda || c.DataContrato) ? dia(c.DataVenda || c.DataContrato) : "Sem registro"},
    {ic: "edit", t: "Contrato", tom: assin ? "ok" : c ? "at" : "", s: assin ? "Assinado " + dia(assin) : c ? "Sem assinatura registrada" : "—"},
    {ic: "link", t: "Acesso", tom: e || (lib && /ok|liberad|conclu|sucesso/i.test(lib.status || "")) ? "ok" : lib ? "at" : A.a.IDMoodleUsuario ? "" : "at", s: lib ? "Liberado " + dia(lib.data_liberacao || lib.criado_em) : e ? "No Moodle" : A.a.IDMoodleUsuario ? "Aguardando" : "Sem ID no Moodle"},
    {ic: "activity", t: "Estudos", tom: p === null ? "" : /risco|nunca/i.test(e.StatusEngajamento || "") ? "cr" : /aten/i.test(e.StatusEngajamento || "") ? "at" : "ok", s: p === null ? "Sem dados" : p + "% · " + (e.StatusEngajamento || "")},
    {ic: "note", t: "Documentação", tom: !d ? "" : /aprovad/i.test(d.StatusDoc || "") ? "ok" : /ajuste|pendente/i.test(d.StatusDoc || "") ? "cr" : "at", s: d ? d.StatusDoc || "Enviada" : "Sem registro"},
    {ic: "award", t: "Conclusão", tom: /conclu/i.test(st) ? "ok" : /cancel/i.test(st) ? "cr" : /tranc/i.test(st) ? "at" : "", s: /conclu|cancel|tranc|transf/i.test(st) ? st : m.DataFimAcesso ? "Acesso até " + dia(m.DataFimAcesso) : "Em andamento"}];
}
/* o que precisa de atenção nesta matrícula */
function mdAlertas(A, D){
  const l = [], m = D.m, e = D.eng, d = D.docAtual, venc = D.ts.filter(D.venc), fim = dt(m.DataFimAcesso), ativa = /ativ/i.test(m.StatusMatricula || "");
  if(/cancel/i.test(m.StatusMatricula || "")) l.push(["cr", "alert", "Matrícula cancelada" + (m.DataCancelamento ? " em " + fds(m.DataCancelamento) : "") + (m.MotivoCancelamento ? " · " + m.MotivoCancelamento : "")]);
  if(/tranc/i.test(m.StatusMatricula || "")) l.push(["at", "alert", "Matrícula trancada" + (m.DataTrancamento ? " em " + fds(m.DataTrancamento) : "")]);
  if(podeT("fin") && venc.length) l.push(["cr", "wallet", venc.length + (venc.length > 1 ? " parcelas vencidas" : " parcela vencida") + " · " + moeda(venc.reduce((t, x) => t + Number(x.ValorPrevisto || 0), 0)), "fin"]);
  if(podeT("fin") && D.cs.some(c => /diverg/i.test(c.StatusContrato || ""))) l.push(["at", "alert", "Contrato com divergência" + (D.cs[0].DetalheDivergencia ? ": " + D.cs[0].DetalheDivergencia : ""), "fin"]);
  if(ativa && e && (e.DiasSemAcesso === null || Number(e.DiasSemAcesso) > 30)) l.push(["cr", "activity", e.UltimoAcesso ? "Sem acessar o Moodle há " + e.DiasSemAcesso + " dias" : "Nunca acessou o Moodle", "estudos"]);
  if(ativa && !A.a.IDMoodleUsuario) l.push(["at", "link", "Aluno sem usuário do Moodle vinculado"]);
  if(A.moodle){ const g = mdlDaMat(A, idMat(m)), alunoEm = g.desta.filter(c => !c.papeis || /student/.test(c.papeis));
    if(/cancel|transf/i.test(m.StatusMatricula || "") && alunoEm.length) l.push(["cr", "activity", "Matrícula " + String(m.StatusMatricula).toLowerCase() + ", mas o aluno ainda está em " + alunoEm.length + (alunoEm.length > 1 ? " cursos" : " curso") + " do Moodle desta matrícula", "estudos"]); }
  if(ativa && d && /pendente|ajuste/i.test(d.StatusDoc || "")) l.push(["at", "note", "Documentação " + String(d.StatusDoc).toLowerCase(), "estudos"]);
  if(ativa && fim && fim > hoje && (fim - hoje) / 864e5 <= 60 && !(e && Number(e.PercentualConclusao) >= 100)) l.push(["at", "cal", "Acesso termina em " + Math.ceil((fim - hoje) / 864e5) + " dias (" + fds(m.DataFimAcesso) + ")"]);
  if(D.pd && D.pd.n.status === "lost" && ativa) l.push(["at", "comercial", "Matrícula ativa com negócio perdido no Pipedrive"]);
  return l;
}
function mdAnel(p, tom){ p = Math.max(0, Math.min(100, Math.round(p || 0))); return '<div class="md-anel ' + (tom || "") + '" style="--p:' + p + '" role="img" aria-label="' + p + '% concluído"><b>' + p + '<small>%</small></b></div>'; }
function mdBarraFin(D){
  const pago = D.soma("ValorRecebido"), venc = D.soma("ValorVencido"), ab = Math.max(0, D.soma("ValorEmAberto") - venc), tot = pago + venc + ab || 1, w = v => (v / tot * 100).toFixed(1);
  return '<div class="md-pilha" role="img" aria-label="pago ' + moeda(pago) + ', a vencer ' + moeda(ab) + ', vencido ' + moeda(venc) + '"><i class="ok" style="width:' + w(pago) + '%"></i><i class="ab" style="width:' + w(ab) + '%"></i><i class="cr" style="width:' + w(venc) + '%"></i></div>'
    + '<div class="md-leg"><span><i class="ok"></i>Pago ' + moeda(pago) + '</span><span><i class="ab"></i>A vencer ' + moeda(ab) + '</span>' + (venc ? '<span><i class="cr"></i>Vencido ' + moeda(venc) + '</span>' : '') + '</div>';
}
function mdParcelas(D){
  if(!D.ts.length) return '';
  const cl = t => D.pago(t) ? "ok" : D.venc(t) ? "cr" : D.aberto(t) ? "ab" : "bx";
  const tip = t => fds(t.DataVencimento) + " · " + moeda(t.ValorPrevisto) + " · " + (D.pago(t) ? "paga em " + fds(t.DataRecebimento) : t.SituacaoOriginal || "");
  return '<div class="md-parc" aria-label="Parcelas">' + D.ts.slice(0, 72).map(t => '<i class="' + cl(t) + '" title="' + esc(tip(t)) + '"></i>').join("") + '</div>'
    + '<div class="md-leg"><span><i class="ok"></i>' + D.ts.filter(D.pago).length + ' pagas</span><span><i class="ab"></i>' + D.ts.filter(t => D.aberto(t) && !D.venc(t)).length + ' a vencer</span><span><i class="cr"></i>' + D.ts.filter(D.venc).length + ' vencidas</span>' + (D.ts.some(t => cl(t) === "bx") ? '<span><i class="bx"></i>baixadas ou renegociadas</span>' : '') + '</div>';
}
function detalheMatricula(A, idm){
  const D = mdDados(A, idm), base = '#aluno/' + encodeURIComponent(ALU.id);
  const voltar = '<a class="lk" href="' + base + '">← Todas as matrículas</a>';
  if(!D) return '<div class="mdet-volta">' + voltar + '</div><div class="empty">Não encontrei a matrícula ' + esc(idm) + ' deste aluno.</div>';
  const m = D.m, e = D.eng, sub = ALU.subM || "geral", outras = A.mats.filter(x => idMat(x) && idMat(x) !== idm);
  const kv = l => '<dl class="kv2">' + l.filter(([, v]) => v !== undefined && v !== null && String(v).trim() && v !== "—").map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>').join("") + '</dl>';
  const tomSt = /ativ|conclu/i.test(m.StatusMatricula || "") ? "ok" : /cancel/i.test(m.StatusMatricula || "") ? "cr" : "at";

  let h = '<div class="mdet-volta">' + voltar + (outras.length ? '<span class="hint">Outras matrículas:</span>' + outras.map(x => '<a class="chip" href="' + base + '/m/' + encodeURIComponent(idMat(x)) + '">' + esc(cursoNome(x.IDCurso)) + '</a>').join("") : '') + '</div>';
  // cabeçalho
  h += '<section class="md-hero ' + tomSt + '"><div class="md-hero-t"><span class="md-rot">' + P.icon("educacional") + 'Matrícula ' + esc(idm) + '</span><h2>' + esc(cursoNome(m.IDCurso)) + '</h2>'
    + (m.IDTurma ? '<button type="button" class="lk" data-turma="' + esc(m.IDTurma) + '">' + esc(turmaNome(m.IDTurma)) + '</button>' : '')
    + '<div class="md-chips">' + pill(m.StatusMatricula) + (m.DataEntrada ? '<span>' + P.icon("cal") + 'Entrada ' + esc(fds(m.DataEntrada)) + '</span>' : '') + (m.DataFimAcesso ? '<span>' + P.icon("soon") + 'Acesso até ' + esc(fds(m.DataFimAcesso)) + '</span>' : '') + (m.TipoAcesso ? '<span>' + esc(m.TipoAcesso) + '</span>' : '') + '</div></div>'
    + '<div class="md-hero-a">' + (typeof movBloco === "function" ? movBloco(m, A.movped) : '') + (typeof aedBotaoEditarMat === "function" || typeof acBotao === "function" ? '<div class="pd-acoes" style="margin:0">' + (typeof aedBotaoEditarMat === "function" ? aedBotaoEditarMat(m) : '') + (typeof acBotao === "function" ? acBotao(m) : '') + '</div>' : '') + '</div></section>';
  // jornada
  h += '<ol class="md-jor" aria-label="Jornada da matrícula">' + mdJornada(A, D).map((s, i) => '<li class="' + s.tom + '"><span class="md-jor-ic">' + (s.tom === "ok" ? '✓' : P.icon(s.ic)) + '</span><b>' + esc(s.t) + '</b><small>' + esc(s.s) + '</small></li>').join("") + '</ol>';
  // abas
  h += '<nav class="md-abas" aria-label="Seções da matrícula">' + MD_ABAS.map(([k, n, ic]) => '<button type="button" data-alu-sm="' + k + '" aria-pressed="' + (sub === k) + '">' + P.icon(ic) + n + '</button>').join("") + '</nav>';
  h += ({geral: mdGeral, fin: mdFin, estudos: mdEstudos, hist: mdHist})[sub](A, D, kv);
  return h;
}
function mdGeral(A, D, kv){
  const m = D.m, e = D.eng, d = D.docAtual, al = mdAlertas(A, D);
  let h = al.length ? '<section class="md-alertas"><h3>' + P.icon("alert") + 'Pede atenção</h3>' + al.map(([tom, ic, t, ir]) => '<div class="' + tom + '">' + P.icon(ic) + '<span>' + esc(t) + '</span>' + (ir ? '<button type="button" class="lk" data-alu-sm="' + ir + '">ver</button>' : '') + '</div>').join("") + '</section>'
    : '<section class="md-alertas tudo-ok"><div class="ok">' + P.icon("check") + '<span>Nada pedindo atenção nesta matrícula.</span></div></section>';
  h += '<div class="md-tiles">';
  // financeiro
  if(podeT("fin")){ const tot = D.soma("ValorContratado"), pago = D.soma("ValorRecebido");
    h += '<section class="md-tile"><header><span class="md-tic v-azul">' + P.icon("wallet") + '</span><h3>Financeiro</h3>' + (D.cs.length ? pill(D.cs[0].SituacaoFinanceira || D.cs[0].StatusContrato) : '') + '</header>'
      + (D.cs.length ? '<div class="md-big">' + moeda(pago) + '<small> pagos de ' + moeda(tot) + '</small></div>' + mdBarraFin(D) + mdParcelas(D) : '<p class="hint">Nenhuma compra vinculada a esta matrícula.</p>')
      + '<button type="button" class="md-mais" data-alu-sm="fin">Ver financeiro completo →</button></section>'; }
  // estudos
  h += '<section class="md-tile"><header><span class="md-tic v-roxo">' + P.icon("activity") + '</span><h3>Estudos no Moodle</h3>' + (e ? pill(e.StatusEngajamento) : '') + '</header>'
    + (e ? '<div class="md-est">' + mdAnel(e.PercentualConclusao, /risco|nunca/i.test(e.StatusEngajamento || "") ? "cr" : /aten/i.test(e.StatusEngajamento || "") ? "at" : "ok") + '<div>' + (Number(e.AtividadesDisponiveis) > 0 ? '<div class="md-lin"><span>Liberadas feitas</span><b>' + num(e.AtividadesConcluidas) + ' de ' + num(e.AtividadesDisponiveis) + ' · ' + Math.min(100, Math.round(Number(e.AtividadesConcluidas || 0) / Number(e.AtividadesDisponiveis) * 100)) + '%</b></div>' : '') + '<div class="md-lin"><span>Atividades do curso</span><b>' + num(e.AtividadesConcluidas) + ' de ' + num(e.AtividadesTotal) + '</b></div><div class="md-lin"><span>Último acesso</span><b class="' + (Number(e.DiasSemAcesso) > 30 || !e.UltimoAcesso ? "mau-t" : "") + '">' + (e.UltimoAcesso ? fds(e.UltimoAcesso) + ' · ' + esc(e.DiasSemAcesso) + ' dias' : 'Nunca') + '</b></div>' + (e.MediaTurma != null ? '<div class="md-lin"><span>Média da turma</span><b>' + Math.round(e.MediaTurma) + '%</b></div>' : '') + mdlResumo(A, D) + '</div></div>'
      : '<p class="hint">' + (A.a.IDMoodleUsuario ? 'Sem dados de engajamento para esta matrícula.' : 'O aluno ainda não tem usuário do Moodle vinculado.') + '</p>' + mdlResumo(A, D))
    + '<button type="button" class="md-mais" data-alu-sm="estudos">Ver estudos →</button></section>';
  // documentação
  const dt2 = !d ? "" : /aprovad/i.test(d.StatusDoc || "") ? "ok" : /ajuste|pendente/i.test(d.StatusDoc || "") ? "cr" : "at";
  h += '<section class="md-tile"><header><span class="md-tic v-laranja">' + P.icon("note") + '</span><h3>Documentação</h3></header>'
    + (d ? '<div class="md-doc ' + dt2 + '"><b>' + esc(d.StatusDoc || "Enviada") + '</b><span>' + [d.DataEnvio ? "enviada " + fds(d.DataEnvio) : "", d.DataAvaliacao ? "avaliada " + fds(d.DataAvaliacao) : "", d.Tentativa ? d.Tentativa + "ª tentativa" : ""].filter(Boolean).map(esc).join(" · ") + '</span>' + (d.Comentario ? '<q>' + esc(d.Comentario) + '</q>' : '') + '</div>' : '<p class="hint">Nenhuma documentação registrada.</p>')
    + '<button type="button" class="md-mais" data-alu-sm="estudos">Ver documentação →</button></section>';
  // pipedrive
  const n = D.pd && D.pd.n;
  h += '<section class="md-tile"><header><span class="md-tic v-verde">' + P.icon("comercial") + '</span><h3>Venda no Pipedrive</h3>' + (n ? pdPill(n.status ? n : null) : '') + '</header>'
    + (n ? '<div class="md-lin"><span>Negócio</span><b>' + esc(n.titulo || "Negócio " + n.id) + '</b></div>' + (n.dono ? '<div class="md-lin"><span>Consultora</span><b>' + esc(n.dono) + '</b></div>' : '') + (n.won_time || n.lost_time ? '<div class="md-lin"><span>' + (n.won_time ? "Ganho em" : "Perdido em") + '</span><b>' + fds(String(n.won_time || n.lost_time).slice(0, 10)) + (n.motivo_perda ? ' · ' + esc(n.motivo_perda) : '') + '</b></div>' : '') + (n.valor ? '<div class="md-lin"><span>Valor</span><b>' + moeda(n.valor) + '</b></div>' : '')
      + '<a class="md-mais" href="' + PD_DEAL + esc(n.id) + '" target="_blank" rel="noopener">Abrir no Pipedrive ↗</a>' + (D.pd.como !== "vinculado" ? '<p class="hint">Ligado pelo nome do curso.</p>' : '')
      : '<p class="hint">Nenhum negócio encontrado para esta matrícula.</p>') + '</section>';
  h += '</div>';
  h += '<section class="painel md-dados"><h3 class="tit-ic">' + P.icon("educacional") + 'Dados da matrícula</h3>' + kv([["Curso", cursoNome(m.IDCurso)], ["Turma", turmaNome(m.IDTurma)], ["Situação", m.StatusMatricula], ["Entrada", fds(m.DataEntrada)], ["Fim do acesso", m.DataFimAcesso ? fds(m.DataFimAcesso) : ""], ["Tipo de acesso", m.TipoAcesso], ["Trancamento", m.DataTrancamento ? fds(m.DataTrancamento) : ""], ["Cancelamento", m.DataCancelamento ? fds(m.DataCancelamento) + (m.MotivoCancelamento ? " · " + m.MotivoCancelamento : "") : ""], ["Transferência", m["DataTransferência"] ? fds(m["DataTransferência"]) : ""], ["Matrícula anterior", m.MatriculaAnterior], ["Nova matrícula", m.NovaMatricula], ["Cadastrado por", m.ResponsavelCadastro], ["Último contato", [m.DataContato ? fds(m.DataContato) : "", m.Contato].filter(Boolean).join(" · ")], ["Observações", obsMatricula(m.Observacoes)], ["Código", idMat(m)]]) + '</section>';
  return h;
}
function mdFin(A, D, kv){
  if(!podeT("fin")) return '<div class="empty">Seu acesso não inclui o financeiro do aluno. Peça a liberação de Financeiro › Títulos a receber ou Educacional › Secretaria.</div>';
  const cs = D.cs, ts = D.ts, venc = ts.filter(D.venc);
  let h = kpis([{n: "Comprado", v: moeda(D.soma("ValorContratado"))}, {n: "Pago", v: moeda(D.soma("ValorRecebido")), tom: "ok"}, {n: "Em aberto", v: moeda(D.soma("ValorEmAberto"))}, {n: "Vencido", v: moeda(D.soma("ValorVencido")), tom: D.soma("ValorVencido") > 0 ? "mau" : ""}]);
  if(cs.length) h += '<section class="painel"><h3 class="tit-ic">' + P.icon("chart") + 'Como está o pagamento</h3>' + mdBarraFin(D) + (ts.length ? '<h4 class="md-h4">Parcelas, da primeira à última</h4>' + mdParcelas(D) : '') + '</section>';
  h += '<div class="dois"><section class="painel"><h3 class="tit-ic">' + P.icon("comercial") + 'Venda e Pipedrive</h3>' + (pdDetalhe(A, D.m) || '<p class="hint">Sem negócio no Pipedrive.</p>') + '</section>';
  h += '<section class="painel"><h3 class="tit-ic">' + P.icon("edit") + 'Contrato</h3>' + (!cs.length ? '<div class="empty">Nenhuma compra vinculada a esta matrícula.</div>' : cs.map(c => kv([["Item vendido", c.ItemVendido], ["Data da venda", c.DataVenda ? fds(c.DataVenda) : (c.DataContrato ? fds(c.DataContrato) : "")], ["Consultora", c.ConsultorVenda], ["Canal", c.CanalVenda], ["Valor contratado", c.ValorContratado ? moeda(c.ValorContratado) + (c.QuantidadeParcelas ? " em " + c.QuantidadeParcelas + "x" : "") : ""], ["Forma de pagamento", c.FormaPagamentoVenda || c.MetodoPagamentoPipedrive], ["Taxa de matrícula", c.ValorTaxaMatricula ? moeda(c.ValorTaxaMatricula) + (c.SituacaoTaxaMatricula ? " · " + c.SituacaoTaxaMatricula : "") : ""], ["Situação financeira", c.SituacaoFinanceira], ["Situação do contrato", [c.StatusContrato, c.MotivoStatusContrato].filter(Boolean).join(" · ")], ["Divergência", c.DetalheDivergencia], ["Baixado no cancelamento", Number(c.ValorBaixadoCancelamento) > 0 ? moeda(c.ValorBaixadoCancelamento) : ""], ["Renegociações", Number(c.QtdRenegociacoes) > 0 ? String(c.QtdRenegociacoes) : ""], ["Gateways", c.GatewaysUtilizados], ["Contrato assinado em", c.DataContratoAssinado ? fds(c.DataContratoAssinado) : ""], ["Origem", c.OrigemContrato], ["Código do contrato", c.IDContrato]])
    + '<span class="mlinks">' + (c.LinkContratoAssinado ? '<a href="' + esc(c.LinkContratoAssinado) + '" target="_blank" rel="noopener">Contrato assinado ↗</a>' : '') + (window.FinContrato && c.IDContrato ? '<button type="button" class="lk" data-fc-abrir="' + esc(c.IDContrato) + '">Ver contrato e parcelas</button>' : '') + '</span>').join('<hr class="mdet-sep">')) + '</section></div>';
  const f = ALU.filtroM, l = ts.filter(t => f === "todos" || (f === "abertos" ? D.aberto(t) : f === "vencidos" ? D.venc(t) : !!t.DataRecebimento));
  const chip = (k, n, c) => '<button type="button" class="chip" data-alu-fm="' + k + '" aria-pressed="' + (f === k) + '">' + n + ' (' + c + ')</button>';
  h += '<h2 class="sec">Parcelas</h2>' + (ts.length ? '<div class="bar">' + chip("todos", "Todas", ts.length) + chip("abertos", "Em aberto", ts.filter(D.aberto).length) + chip("vencidos", "Vencidas", venc.length) + chip("pagos", "Pagas", ts.filter(t => !!t.DataRecebimento).length) + '</div>'
    + tabelaHtml([["Vencimento", t => fds(t.DataVencimento) + (D.venc(t) && dt(t.DataVencimento) ? '<div class="hint mau-t">' + Math.round((hoje - dt(t.DataVencimento)) / 864e5) + ' dias de atraso</div>' : '')], ["Descrição", t => esc(t.Descricao || "") + (t.NumeroParcela && t.TotalParcelas ? '<div class="hint">parcela ' + t.NumeroParcela + '/' + t.TotalParcelas + '</div>' : '')], ["Valor", t => moeda(t.ValorPrevisto), 1], ["Pago", t => t.DataRecebimento ? moeda(t.ValorRecebido) + '<div class="hint">' + fds(t.DataRecebimento) + '</div>' : '—', 1], ["Situação", t => pill(t.SituacaoOriginal)], ["Como", t => esc([t.GatewayCobranca, t.FormaPagamento || t.MeioRecebimento].filter(Boolean).join(" · "))]], l)
    : '<div class="empty">Nenhuma parcela vinculada a esta matrícula.</div>');
  if(!podeT("quit") && ts.length) h += '<p class="hint">Parcelas já quitadas ficam no Financeiro › Títulos a receber; seu acesso mostra só as ativas.</p>';
  if(D.rs.length) h += '<h2 class="sec">Renegociações (' + D.rs.length + ')</h2>' + tabelaHtml([["Data", r => fds(r.DataRenegociacao)], ["Nº", r => esc(r.NumeroRenegociacao || "")], ["Antes", r => moeda(r.ValorOriginal) + '<div class="hint">' + num(r.QtdTitulosOriginais) + ' parcelas</div>', 1], ["Depois", r => moeda(r.ValorNovosTitulos) + '<div class="hint">' + num(r.QtdNovosTitulos) + ' parcelas</div>', 1], ["Situação", r => pill(r.StatusRenegociacao)], ["Obs.", r => esc(r.Observacao || "")]], D.rs);
  h += pdOutros(A, "Outros negócios do aluno no Pipedrive");
  return h;
}
/* ---------- Todos os cursos do aluno no Moodle (RPC aluno_moodle; inscrições espelhadas a cada 3 h) ----------
   Cada curso aparece ligado à matrícula pelo engajamento ou pelo mapeamento das integrações (IDMoodle da turma/curso). */
const MOODLE_URL = "https://wainerpsicologiaead.com.br/course/view.php?id=";
const MDL_SIT = {ativa: ["Acesso ativo", "v"], suspensa: ["Suspenso ou expirado", "a"], removida: ["Removido", "r"]};
const mdlTem = M => !!M && ((M.usuarios || []).length > 0 || (M.cursos || []).length > 0);
const mdlUsuarios = M => (M.usuarios || []).length ? M.usuarios : [{id: M.id_no_cadastro, nome: "Usuário " + (M.id_no_cadastro || ""), email: "nome e e-mail ainda sendo copiados do Moodle"}];
const mdlPill = c => { const x = MDL_SIT[c.situacao] || MDL_SIT.ativa;
  return '<span class="pill ' + x[1] + ' mdl-st">' + x[0] + (c.situacao === "removida" && c.removido_em ? ' em ' + fds(String(c.removido_em).slice(0, 10)) : c.situacao === "suspensa" && c.suspensa_em ? ' desde ' + fds(String(c.suspensa_em).slice(0, 10)) : '') + '</span> '; };
/* bloco Moodle do cartão da matrícula: situação dos acessos desta matrícula + engajamento */
function mdlCartao(A, m, e){
  const M = A.moodle, idm = idMat(m);
  let lin = '';
  if(mdlTem(M)){
    const g = mdlDaMat(A, idm), cont = st => g.desta.filter(c => (c.situacao || "ativa") === st).length, at = cont("ativa"), su = cont("suspensa"), rm = g.removidos.length, sai = /cancel|transf/i.test(m.StatusMatricula || "");
    lin = (g.desta.length || rm || g.faltando.length ? '<span>' + (at ? '<span class="pill ' + (sai ? 'r' : 'v') + '">' + at + ' com acesso</span> ' : '') + (su ? '<span class="pill a">' + su + ' suspenso' + (su > 1 ? 's' : '') + ' ou expirado' + (su > 1 ? 's' : '') + '</span> ' : '') + (rm ? '<span class="pill">' + rm + ' removido' + (rm > 1 ? 's' : '') + '</span> ' : '') + (g.faltando.length ? '<span class="pill a">' + g.faltando.length + ' sem inscrição</span>' : '') + '</span>' : '<span class="hint">Nenhum curso do Moodle ligado a esta matrícula.</span>')
      + (g.desta.length ? '<span class="mdl-mini">' + g.desta.slice(0, 4).map(c => '<i class="' + (MDL_SIT[c.situacao] || MDL_SIT.ativa)[1] + '" title="' + esc((MDL_SIT[c.situacao] || MDL_SIT.ativa)[0]) + '"></i>' + esc(c.nome)).join("<br>") + (g.desta.length > 4 ? '<br>+ ' + (g.desta.length - 4) + ' cursos' : '') + '</span>' : '')
      + (sai && at ? '<span class="mau-t" style="font-weight:700">Matrícula ' + esc(String(m.StatusMatricula).toLowerCase()) + ' com acesso ativo no Moodle.</span>' : '');
  } else if(M) lin = '<span class="pill a">Sem usuário no Moodle</span>';
  if(e) lin += '<span>' + pill(e.StatusEngajamento) + ' ' + (e.PercentualConclusao != null ? Math.round(e.PercentualConclusao) + '% concluído' : '') + (Number(e.AtividadesDisponiveis) > 0 ? ' · ' + num(e.AtividadesConcluidas) + ' de ' + num(e.AtividadesDisponiveis) + ' liberadas' + (e.AtividadesTotal ? ' (' + num(e.AtividadesTotal) + ' no curso)' : '') : e.AtividadesTotal ? ' · ' + num(e.AtividadesConcluidas) + ' de ' + num(e.AtividadesTotal) + ' atividades' : '') + (e.UltimoAcesso ? ' · último acesso ' + fds(e.UltimoAcesso) : '') + '</span>';
  return lin ? '<div class="mbloco"><b>Moodle</b>' + lin + '<button type="button" class="lk mdl-ver" data-alu-aba="moodle">Ver todos os acessos no Moodle</button></div>' : '';
}
/* aba Moodle da ficha: todos os acessos que o aluno tem ou já teve, por matrícula */
function mdlAcessos(A){
  const M = A.moodle;
  if(!M) return '<h2 class="sec">Acessos no Moodle</h2><div class="empty">Não deu para carregar os acessos do Moodle agora.</div>';
  const u = M.usuarios || [], cs = M.cursos || [], f = ALU.filtroMd || "todos";
  let h = '<h2 class="sec">Acessos no Moodle</h2>';
  if(!mdlTem(M)) return h + '<div class="empty">' + (M.id_no_cadastro ? 'O usuário ' + esc(M.id_no_cadastro) + ' do cadastro não foi encontrado no Moodle.' : 'Não achei o aluno no Moodle pelo ID nem pelo e-mail. Ele ainda não recebeu acesso ou usa outro e-mail no Moodle.') + '</div>';
  const n = st => cs.filter(c => (c.situacao || "ativa") === st).length, nunca = cs.filter(c => c.situacao !== "removida" && !c.ultimo_acesso).length;
  const inc = A.mats.filter(m => /cancel|transf/i.test(m.StatusMatricula || "") && cs.some(c => c.situacao !== "removida" && (c.mats || []).includes(idMat(m)))).length;
  h += '<div class="mdl-top">' + mdlUsuarios(M).map(x => '<span class="mdl-u' + (x.suspenso ? ' susp' : '') + '">' + P.icon("user") + '<b>' + esc(x.nome || "") + '</b><small>' + esc(x.email || "") + ' · usuário ' + x.id + (x.suspenso ? ' · CONTA SUSPENSA' : '') + (x.ultimo_acesso ? ' · último acesso ao Moodle ' + fds(String(x.ultimo_acesso).slice(0, 10)) : (M.usuarios || []).length ? ' · nunca entrou no Moodle' : '') + '</small></span>').join("")
    + ((M.coortes || []).length ? '<div class="mdl-coortes"><span class="hint">Coortes:</span>' + M.coortes.map(c => '<span class="chip">' + esc(c.nome) + '</span>').join("") + '</div>' : '') + '</div>';
  h += kpis([{n: "Com acesso ativo", v: n("ativa"), tom: "ok"}, {n: "Suspensos ou expirados", v: n("suspensa"), tom: n("suspensa") ? "atencao" : ""}, {n: "Removidos", v: n("removida"), d: "acessos que o aluno já teve"}, {n: "Nunca acessou", v: nunca, tom: nunca ? "atencao" : "", d: "cursos com acesso e sem nenhuma entrada"}].concat(inc ? [{n: "Matrícula encerrada com acesso", v: inc, tom: "mau", d: "cancelada ou transferida"}] : []));
  const chip = (k, t, c) => '<button type="button" class="chip" data-alu-fmd="' + k + '" aria-pressed="' + (f === k) + '">' + t + ' (' + c + ')</button>';
  h += '<div class="bar">' + chip("todos", "Todos", cs.length) + chip("ativa", "Ativos", n("ativa")) + chip("suspensa", "Suspensos ou expirados", n("suspensa")) + chip("removida", "Removidos", n("removida")) + '</div>';
  const vis = cs.filter(c => f === "todos" || (c.situacao || "ativa") === f), usados = new Set();
  const linha = (c, idm) => mdlLinha(A, c, idm);
  const mats = A.mats.slice().sort((a, b) => (/ativ/i.test(b.StatusMatricula || "") - /ativ/i.test(a.StatusMatricula || "")) || String(b.DataEntrada || "").localeCompare(String(a.DataEntrada || "")));
  mats.forEach(m => { const idm = idMat(m), l = vis.filter(c => (c.mats || []).includes(idm)), falt = f === "todos" ? (M.faltando || []).filter(x => x.mat === idm) : [];
    l.forEach(c => usados.add(c)); if(!l.length && !falt.length) return;
    const sai = /cancel|transf/i.test(m.StatusMatricula || ""), alerta = sai && l.some(c => c.situacao !== "removida");
    h += '<div class="mdl-g' + (alerta ? ' alerta' : '') + '"><h3>' + esc(cursoNome(m.IDCurso)) + ' ' + pill(m.StatusMatricula) + ' <span>' + l.length + '</span></h3>'
      + '<p class="hint">' + esc(turmaNome(m.IDTurma) || "") + (m.DataEntrada ? ' · entrada ' + fds(m.DataEntrada) : '') + (m.DataFimAcesso ? ' · acesso até ' + fds(m.DataFimAcesso) : '') + (alerta ? ' · <b>matrícula ' + esc(String(m.StatusMatricula).toLowerCase()) + ' e o aluno ainda tem acesso</b>' : '') + '</p>'
      + l.map(c => linha(c, idm)).join("")
      + falt.map(x => '<div class="mdl-c"><div class="mdl-n"><a href="' + MOODLE_URL + x.id + '" target="_blank" rel="noopener"><b>' + esc(x.nome) + '</b></a><small><span class="pill a mdl-st">Sem inscrição</span> o mapeamento liga este curso à matrícula</small></div></div>').join("") + '</div>'; });
  const soltos = vis.filter(c => !usados.has(c));
  if(soltos.length) h += '<div class="mdl-g"><h3>Sem matrícula ligada no CORA <span>' + soltos.length + '</span></h3><p class="hint">Cortesias, cursos de documentação, aulas abertas ou cursos que o mapeamento das integrações não liga a nenhuma matrícula.</p>' + soltos.map(c => linha(c, "")).join("") + '</div>';
  if(!vis.length) h += '<div class="empty">Nenhum curso neste filtro.</div>';
  return h + '<p class="hint">Atualizado do Moodle ' + (M.sincronizado ? 'em ' + new Date(M.sincronizado).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}) : 'a cada 3 horas') + '. O histórico de acessos removidos e suspensos é guardado desde 22/12/2026; antes disso, veja as liberações abaixo.</p>';
}
const mdlPapel = s => [...new Set(String(s || "").split(",").filter(Boolean))].map(r => ({student: "aluno", teacher: "professor", editingteacher: "professor", manager: "gestor", guest: "visitante"})[r] || r).join(", ");
function mdlDaMat(A, idm){
  const M = A.moodle || {}, cs = M.cursos || [];
  const vivos = cs.filter(c => c.situacao !== "removida");
  return {desta: vivos.filter(c => (c.mats || []).includes(idm)), outras: vivos.filter(c => (c.mats || []).length && !(c.mats || []).includes(idm)),
    soltos: vivos.filter(c => !(c.mats || []).length), removidos: cs.filter(c => c.situacao === "removida" && (c.mats || []).includes(idm)), faltando: (M.faltando || []).filter(f => f.mat === idm)};
}
function mdlLinha(A, c, idm){
  const p = c.progresso != null ? Math.round(+c.progresso) : null, dias = c.ultimo_acesso ? Math.floor((Date.now() - new Date(c.ultimo_acesso)) / 864e5) : null;
  const outras = (c.mats || []).filter(m => m !== idm).map(m => A.mats.find(x => idMat(x) === m)).filter(Boolean);
  const papel = mdlPapel(c.papeis);
  return '<div class="mdl-c"><div class="mdl-n"><a href="' + MOODLE_URL + c.id + '" target="_blank" rel="noopener"><b>' + esc(c.nome) + '</b></a>'
    + '<small>' + mdlPill(c) + [c.categoria, papel && papel !== "aluno" ? "como " + papel : "", c.visivel === false ? "curso oculto" : "", c.excluido ? "curso excluído" : ""].filter(Boolean).map(esc).join(" · ") + '</small>'
    + (outras.length ? '<small class="mdl-mat">' + outras.map(x => 'matrícula de ' + esc(cursoNome(x.IDCurso)) + ' (' + esc(x.StatusMatricula || "") + ')').join(" · ") + '</small>' : '') + '</div>'
    + '<i class="mdl-bar">' + (p != null ? '<em class="' + (p >= 100 ? "ok" : p > 0 ? "at" : "") + '" style="width:' + Math.min(100, p) + '%"></em>' : '') + '</i>'
    + '<span class="mdl-p">' + (p != null ? (p >= 100 ? "✓" : p + "%") : "—") + '</span>'
    + '<span class="mdl-a' + (dias === null ? " nunca" : dias > 30 ? " longe" : "") + '">' + (c.ultimo_acesso ? (dias === 0 ? "hoje" : "há " + dias + (dias === 1 ? " dia" : " dias")) : "nunca acessou") + '</span></div>';
}
const mdlResumo = (A, D) => { if(!mdlTem(A.moodle)) return ''; const g = mdlDaMat(A, idMat(D.m)), t = (A.moodle.cursos || []).length;
  return '<div class="md-lin"><span>Cursos no Moodle</span><b>' + g.desta.length + ' desta matrícula · ' + t + ' no total</b></div>'; };
function mdlSecao(A, D){
  const M = A.moodle, idm = idMat(D.m);
  if(!M) return '<h2 class="sec">Todos os cursos no Moodle</h2><div class="empty">Não deu para carregar os cursos do Moodle agora.</div>';
  const u = M.usuarios || [], g = mdlDaMat(A, idm), st = D.m.StatusMatricula || "", saiu = /cancel|transf/i.test(st);
  let h = '<h2 class="sec">Todos os cursos no Moodle</h2>';
  if(!mdlTem(M)) return h + '<div class="empty">' + (M.id_no_cadastro ? 'O usuário ' + esc(M.id_no_cadastro) + ' do cadastro não foi encontrado no Moodle.' : 'Não achei o aluno no Moodle pelo ID nem pelo e-mail.') + '</div>';
  h += '<div class="mdl-top">' + mdlUsuarios(M).map(x => '<span class="mdl-u' + (x.suspenso ? ' susp' : '') + '">' + P.icon("user") + '<b>' + esc(x.nome || "") + '</b><small>' + esc(x.email || "") + ' · usuário ' + x.id + (x.suspenso ? ' · SUSPENSO' : '') + (x.ultimo_acesso ? ' · último acesso ' + fds(String(x.ultimo_acesso).slice(0, 10)) : '') + '</small></span>').join("")
    + ((M.coortes || []).length ? '<div class="mdl-coortes"><span class="hint">Coortes:</span>' + M.coortes.map(c => '<span class="chip">' + esc(c.nome) + '</span>').join("") + '</div>' : '') + '</div>';
  const bloco = (tit, l, cls, txt) => l.length ? '<div class="mdl-g ' + (cls || "") + '"><h3>' + tit + ' <span>' + l.length + '</span></h3>' + (txt ? '<p class="hint">' + txt + '</p>' : '') + l.map(c => mdlLinha(A, c, idm)).join("") + '</div>' : '';
  h += bloco("Desta matrícula", g.desta, saiu && g.desta.some(c => /student/.test(c.papeis || "student")) ? "alerta" : "", saiu && g.desta.length ? "A matrícula está " + esc(st.toLowerCase()) + " e o aluno ainda está inscrito nestes cursos." : "");
  if(g.faltando.length) h += '<div class="mdl-g falta"><h3>Ainda sem inscrição <span>' + g.faltando.length + '</span></h3><p class="hint">O mapeamento das integrações liga estes cursos a esta matrícula, mas o aluno não está inscrito. Pode ser um módulo que ainda não foi liberado para a turma; se já devia estar, confira a coorte no Moodle.</p>' + g.faltando.map(f => '<div class="mdl-c"><div class="mdl-n"><a href="' + MOODLE_URL + f.id + '" target="_blank" rel="noopener"><b>' + esc(f.nome) + '</b></a><small>sem inscrição</small></div></div>').join("") + '</div>';
  h += bloco("Acessos já removidos desta matrícula", g.removidos, "hist");
  h += bloco("De outras matrículas do aluno", g.outras) + bloco("Sem matrícula ligada no CORA", g.soltos, "", "Cortesias, cursos de documentação, aulas abertas ou cursos que o mapeamento não liga a nenhuma matrícula.");
  if(!(M.cursos || []).length) h += '<div class="empty">O aluno não está inscrito em nenhum curso do Moodle.</div>';
  return h + '<p class="hint">Atualizado do Moodle ' + (M.sincronizado ? 'em ' + new Date(M.sincronizado).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}) : 'a cada 3 horas') + '. O % vem do engajamento (só das matrículas acompanhadas).</p>';
}

function mdEstudos(A, D){
  const e = D.eng; let h = '';
  if(e){ const p = Math.round(e.PercentualConclusao || 0), t = e.MediaTurma != null ? Math.round(e.MediaTurma) : null, tom = /risco|nunca/i.test(e.StatusEngajamento || "") ? "cr" : /aten/i.test(e.StatusEngajamento || "") ? "at" : "ok";
    h += '<section class="painel md-estp"><div class="md-est grande">' + mdAnel(p, tom) + '<div><span class="md-rot">' + P.icon("activity") + 'Engajamento no Moodle</span><h3>' + esc(e.StatusEngajamento || "—") + '</h3>'
      + '<div class="md-mini"><div><b>' + num(e.AtividadesConcluidas) + '</b><span>de ' + num(e.AtividadesTotal) + ' atividades</span></div>' + (e.AtividadesDisponiveis != null ? '<div><b>' + num(e.AtividadesDisponiveis) + '</b><span>já liberadas</span></div>' : '') + '<div><b class="' + (Number(e.DiasSemAcesso) > 30 || !e.UltimoAcesso ? 'mau-t' : '') + '">' + (e.UltimoAcesso ? esc(e.DiasSemAcesso) + ' dias' : 'Nunca') + '</b><span>' + (e.UltimoAcesso ? 'desde o último acesso (' + fds(e.UltimoAcesso) + ')' : 'acessou') + '</span></div>' + (e.CursosMoodle != null ? '<div><b>' + num(e.CursosConcluidos || 0) + '/' + num(e.CursosMoodle) + '</b><span>cursos concluídos</span></div>' : '') + '</div></div></div>'
      + '<div class="eg-bar"><span>Aluno</span><i><em class="' + (t === null || p >= t ? "ok" : "at") + '" style="width:' + Math.min(100, p) + '%"></em></i><b>' + p + '%</b></div>'
      + (t !== null ? '<div class="eg-bar"><span>Média da turma</span><i><em style="width:' + Math.min(100, t) + '%;background:var(--dado-3)"></em></i><b>' + t + '%</b></div><p class="hint">' + (p >= t ? 'No ritmo da turma ou à frente.' : 'Abaixo da média da turma' + (e.AtividadesTotal ? ': faltam cerca de ' + Math.max(0, Math.round(e.AtividadesTotal * t / 100) - (e.AtividadesConcluidas || 0)) + ' atividades para alcançar.' : '.')) + (e.DataSync ? ' Sincronizado em ' + fds(e.DataSync) + '.' : '') + '</p>' : '') + '</section>';
  } else h += '<div class="empty">Sem dados de engajamento no Moodle para esta matrícula' + (A.a.IDMoodleUsuario ? '' : ' (o aluno ainda não tem usuário do Moodle vinculado)') + '.</div>';
  if(D.engc.length && !mdlTem(A.moodle)) h += '<h2 class="sec">Por curso do Moodle</h2><div class="md-cursos">' + D.engc.map(c => { const p = Math.round(c.PercentualConclusao || 0), ok = c.CursoConcluido || p >= 100;
    return '<div class="md-curso"><div><b>' + esc(c.NomeCursoMoodle || "") + '</b><small>' + num(c.AtividadesConcluidas) + ' de ' + num(c.AtividadesTotal) + ' atividades' + (c.UltimoAcesso ? ' · último acesso ' + fds(c.UltimoAcesso) : ' · nunca acessou') + '</small></div><i><em class="' + (ok ? "ok" : p > 0 ? "at" : "") + '" style="width:' + Math.min(100, p) + '%"></em></i><span>' + (ok ? '✓' : p + '%') + '</span></div>'; }).join("") + '</div>';
  if(typeof acLista === "function"){ const al = acLista(A, idMat(D.m)); if(al) h += '<h2 class="sec">Extensões do prazo de acesso</h2>' + al; }
  h += mdlSecao(A, D);
  h += '<h2 class="sec">Documentação</h2>' + (D.dms.length ? '<ol class="md-docs">' + D.dms.slice().sort((a, b) => (Number(b.Tentativa) || 0) - (Number(a.Tentativa) || 0)).map(d => { const tom = /aprovad/i.test(d.StatusDoc || "") ? "ok" : /ajuste|pendente/i.test(d.StatusDoc || "") ? "cr" : "at";
    return '<li class="' + tom + '"><span class="md-jor-ic">' + (tom === "ok" ? '✓' : '!') + '</span><div><b>' + esc(d.StatusDoc || "Enviada") + (d.Tentativa ? ' · ' + esc(d.Tentativa) + 'ª tentativa' : '') + '</b><small>' + [d.DataEnvio ? "enviada " + fds(d.DataEnvio) : "", d.DataAvaliacao ? "avaliada " + fds(d.DataAvaliacao) : ""].filter(Boolean).join(" · ") + '</small>' + (d.Comentario ? '<q>' + esc(d.Comentario) + '</q>' : '') + '</div>' + (d.LinkMoodle ? '<a href="' + esc(d.LinkMoodle) + '" target="_blank" rel="noopener">abrir ↗</a>' : '') + '</li>'; }).join("") + '</ol>' : '<div class="empty">Nenhuma documentação registrada para esta matrícula.</div>');
  if(D.libs.length) h += '<h2 class="sec">Liberações de acesso</h2>' + tabelaHtml([["Quando", l => fds(l.data_liberacao || l.criado_em)], ["Curso", l => esc(cursoNome(l.id_curso) || l.projeto_titulo || "")], ["Acesso até", l => fds(l.acesso_ate)], ["Situação", l => pill(l.status)], ["Origem", l => esc(l.origem || "")], ["Motivo", l => esc(l.motivo || "")]], D.libs);
  return h;
}
function mdHist(A, D){
  let h = typeof andTrilhaFicha === "function" ? andTrilhaFicha((A.trilhas || []).filter(x => x.matricula === idMat(D.m))) : '';
  const ev = eventosAluno(Object.assign({}, A, {ext: (A.ext || []).filter(x => x.id_matricula === idMat(D.m)), mats: [D.m], movs: D.mvs, contr: D.cs, titulos: D.ts, reneg: D.rs, docs: D.docs, ems: D.ems, lib: D.libs, docM: D.dms, eng: D.eng ? [D.eng] : []}));
  h += '<h2 class="sec">Linha do tempo</h2>' + (ev.length ? '<ol class="tl">' + ev.map(e => '<li class="tl-i ' + e.tom + '"><span class="tl-ic">' + P.icon(ICA[e.tipo] || "chart") + '</span><div><b>' + esc(e.titulo) + '</b>' + (e.det ? '<span>' + esc(e.det) + '</span>' : '') + '</div><time>' + fd(e.d) + '</time></li>').join("") + '</ol>' : '<div class="empty">Nada registrado ainda.</div>');
  if(D.mps.length) h += '<h2 class="sec">Movimentações pelo Cora Wainer</h2><div class="mv-lista">' + D.mps.map(x => typeof movCartao === "function" ? movCartao(x, true) : '').join("") + '</div>';
  if(D.mvs.length) h += '<h2 class="sec">Movimentações registradas no CORA</h2>' + tabelaHtml([["Solicitação", x => fds(x.DataSolicitacao)], ["Tipo", x => esc(x.TipoMovimentacao || "")], ["Situação", x => pill(x.StatusSolicitacao)], ["Motivo", x => esc([x.Motivo, x.Detalhamento].filter(Boolean).join(" · "))], ["Responsável", x => esc(x.Responsavel || "")]], D.mvs);
  if(podeT("docs") && D.docs.length) h += '<h2 class="sec">Contratos e documentos (ZapSign)</h2>' + tabelaHtml([["Solicitado", d => fds(d.DataSolicitacao)], ["Documento", d => esc(d.TipoDocumento || "")], ["Situação", d => pill(d.Status)], ["Assinado pelo aluno", d => fds(d.DataAssinaturaAluno)], ["Concluído", d => fds(d.DataConclusao)], ["", d => d.LinkPDFAssinado ? '<a href="' + esc(d.LinkPDFAssinado) + '" target="_blank" rel="noopener">PDF assinado ↗</a>' : d.LinkDocumentoZapsign ? '<a href="' + esc(d.LinkDocumentoZapsign) + '" target="_blank" rel="noopener">abrir ↗</a>' : ""]], D.docs);
  if(podeT("email") && D.ems.length) h += '<h2 class="sec">E-mails do curso</h2>' + tabelaHtml([["Quando", e => fds(e.enviado_em || e.criado_em)], ["Modelo", e => esc(e.id_modelo || "")], ["Situação", e => pill(e.status)], ["Código", e => esc(e.codigo_laboratorio || "")]], D.ems);
  return h;
}

function abaFinanceiro(A){
  if(!podeT("fin")) return '<div class="empty">Seu acesso não inclui o financeiro do aluno (contratos e parcelas). Peça a liberação de Financeiro › Títulos a receber ou Educacional › Secretaria.</div>';
  const s = k => A.contr.reduce((t, c) => t + Number(c[k] || 0), 0);
  let h = kpis([{n: "Comprado", v: moeda(s("ValorContratado"))}, {n: "Pago", v: moeda(s("ValorRecebido")), tom: "ok"}, {n: "Em aberto", v: moeda(s("ValorEmAberto"))}, {n: "Vencido", v: moeda(s("ValorVencido")), tom: s("ValorVencido") > 0 ? "mau" : ""}]);
  h += respFinLinha(A.a) + pontualidade(A) + vencProximas(A);
  h += '<h2 class="sec">Compras (' + A.contr.length + ')</h2>' + (A.contr.length ? tabelaHtml([["Curso", c => '<b>' + esc(c.ItemVendido || cursoNome(c.IDCurso)) + '</b><div class="hint">' + esc((c.ItemVendido ? cursoTurma(c.IDTurma, c.IDCurso) : turmaNome(c.IDTurma)) || "") + '</div>' + (window.FinContrato ? '<button type="button" class="chip" data-fc-abrir="' + esc(c.IDContrato) + '" style="margin-top:4px">Ver contrato e parcelas</button>' : '')], ["Venda", c => esc([c.DataVenda ? fds(c.DataVenda) : "", c.ConsultorVenda, c.CanalVenda].filter(Boolean).join(" · ") || "—")], ["Situação", c => pill(c.SituacaoFinanceira || c.StatusContrato)], ["Valor", c => moeda(c.ValorContratado) + (c.QuantidadeParcelas ? '<div class="hint">' + c.QuantidadeParcelas + 'x</div>' : ''), 1], ["Pago", c => moeda(c.ValorRecebido), 1], ["Aberto", c => moeda(c.ValorEmAberto), 1], ["Vencido", c => Number(c.ValorVencido) > 0 ? '<b class="mau-t">' + moeda(c.ValorVencido) + '</b>' : moeda(c.ValorVencido), 1], ["Gateways", c => esc(c.GatewaysUtilizados || "")]], A.contr) : '<div class="empty">Nenhuma compra registrada.</div>');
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
  const a = A.a; let h = mdlAcessos(A) + (typeof acLista === "function" && acLista(A) ? '<h2 class="sec">Extensões do prazo de acesso</h2>' + acLista(A) : '') + progressoTurma(A) + '<h2 class="sec">Cadastro do Moodle no CORA</h2><dl class="kv2 solto">' + [["Usuário", a.UsuarioMoodle], ["E-mail no Moodle", a.EmailMoodle], ["ID no Moodle", a.IDMoodleUsuario], ["Sincronização", a.StatusSyncMoodle]].filter(([, v]) => v).map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>').join("") + '</dl>';
  h += '<h2 class="sec">Engajamento por curso e turma</h2>' + (A.eng.length ? tabelaHtml([["Curso / turma", e => esc(cursoTurma(e.IDTurma, e.IDCurso))], ["Situação", e => pill(e.StatusEngajamento)], ["Conclusão", e => e.PercentualConclusao != null ? Math.round(e.PercentualConclusao) + "%" : "—", 1], ["Média da turma", e => e.MediaTurma != null ? Math.round(e.MediaTurma) + "%" : "—", 1], ["Atividades", e => num(e.AtividadesConcluidas) + " / " + num(e.AtividadesTotal), 1], ["Último acesso", e => fds(e.UltimoAcesso)], ["Dias sem acesso", e => esc(e.DiasSemAcesso ?? ""), 1]], A.eng) : '<div class="empty">Sem dados de engajamento.</div>');
  if(A.engc.length) h += '<h2 class="sec">Por curso do Moodle</h2>' + tabelaHtml([["Curso no Moodle", e => esc(e.NomeCursoMoodle || "")], ["Situação", e => pill(e.CursoConcluido ? "Concluído" : e.StatusEngajamento)], ["Conclusão", e => e.PercentualConclusao != null ? Math.round(e.PercentualConclusao) + "%" : "—", 1], ["Último acesso", e => fds(e.UltimoAcesso)]], A.engc);
  h += '<h2 class="sec">Documentação</h2>' + (A.docM.length ? tabelaHtml([["Curso / turma", d => esc(cursoTurma(d.IDTurma, d.IDCurso))], ["Situação", d => pill(d.StatusDoc)], ["Tentativa", d => esc(d.Tentativa ?? ""), 1], ["Envio", d => fds(d.DataEnvio)], ["Avaliação", d => fds(d.DataAvaliacao)], ["Comentário", d => esc(d.Comentario || "")], ["", d => d.LinkMoodle ? '<a href="' + esc(d.LinkMoodle) + '" target="_blank" rel="noopener">abrir ↗</a>' : ""]], A.docM) : '<div class="empty">Nenhuma documentação enviada.</div>');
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
  const kv = [["Nome", a.NomeCompleto], ["Aluno internacional", alunoInternacional(a) ? "Sim (CPF e CEP não obrigatórios)" : ""], ["CPF", fCPF(a.CPF) || (alunoInternacional(a) ? "Não se aplica" : "")], ["Outros CPFs", String(a.CPFsAlternativos || "").split(/[;,]/).map(x => fCPF(x.trim())).filter(Boolean).join(", ")], ["RG", a.RG], ["Nascimento", a.DataNasc ? fds(a.DataNasc) + (idade(a.DataNasc) ? " (" + idade(a.DataNasc) + ")" : "") : ""], ["Sexo", a.Sexo], ["Estado civil", a.EstCivil], ["E-mail", a.Email], ["E-mails alternativos", a.EmailsAlternativos], ["Telefone", tel(a["DDD Telefone"], a.Telefone)], ["Telefone 2", tel(a["DDD Telefone 2"], a["Telefone 2"])], ["Endereço", end], ["Código no CORA", a.IDAluno], ["Cadastro atualizado", a.updated_at ? fds(String(a.updated_at).slice(0, 10)) : ""]];
  const rf = [["Nome", a.RespFinNome], ["Relação com o aluno", a.RespFinParentesco], ["CPF", fCPF(a.RespFinCPF) || a.RespFinCPF], ["E-mail", a.RespFinEmail], ["Telefone", a.RespFinTelefone]].filter(([, v]) => v && String(v).trim());
  return (typeof aedPode === "function" && aedPode() ? '<div class="aed-acoes"><button class="btn" type="button" data-aed-editar-aluno="1">' + P.icon("edit") + 'Editar dados pessoais</button></div>' : '') + '<dl class="kv2 solto">' + kv.filter(([, v]) => v && String(v).trim()).map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>').join("") + '</dl>'
    + '<h2 class="sec">Responsável financeiro</h2>' + (rf.length ? '<dl class="kv2 solto">' + rf.map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>').join("") + '</dl>' : '<p class="hint">O próprio aluno. Se outra pessoa paga (mãe, pai, cônjuge, empresa), preencha em Editar dados pessoais.</p>')
    + qualidadeCadastro(A);
}
/** Quem paga: o próprio aluno ou o responsável financeiro (alunos.RespFin*), mostrado no topo do Financeiro. */
function respFinLinha(a){
  if(!a || !String(a.RespFinNome || "").trim()) return '<p class="hint">Responsável financeiro: o próprio aluno.</p>';
  const ext = [a.RespFinParentesco, a.RespFinCPF ? "CPF " + (fCPF(a.RespFinCPF) || a.RespFinCPF) : "", a.RespFinEmail, a.RespFinTelefone].filter(Boolean).join(" · ");
  return '<p class="resp-fin"><b>Responsável financeiro:</b> ' + esc(a.RespFinNome) + (ext ? ' <span class="hint">' + esc(ext) + '</span>' : '') + '</p>';
}

const ABAS_ALU = [["score", "Score", "gauge"], ["tempo", "Linha do tempo", "soon"], ["matriculas", "Matrículas", "educacional"], ["financeiro", "Financeiro", "wallet"], ["moodle", "Moodle", "activity"], ["comunicacao", "Documentos e e-mails", "mail"], ["dados", "Dados pessoais", "user"]];
function pintarAluno(){
  const A = ALU.dados, box = $("alu-corpo"); if(!A || !box) return;
  document.querySelectorAll("[data-alu-aba]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.aluAba === ALU.aba)));
  box.innerHTML = ({score: abaScore, tempo: abaTempo, matriculas: abaMatriculas, financeiro: abaFinanceiro, moodle: abaMoodle, comunicacao: abaComunicacao, dados: abaDados})[ALU.aba](A);
}

async function paginaAluno(m, id){
  // #aluno/<IDAluno>/m/<IDMatrícula> abre direto o detalhe de uma matrícula
  const pm = String(id).split("/m/"); id = pm[0]; const matPedida = pm[1] || null;
  if(ALU.id !== id){ ALU.id = id; ALU.aba = "score"; ALU.filtroT = "tudo"; ALU.filtroF = "abertos"; ALU.dados = null; }
  ALU.mat = matPedida; if(matPedida){ ALU.aba = "matriculas"; ALU.filtroM = "todos"; ALU.subM = "geral"; }
  m.insertAdjacentHTML("beforeend", '<div id="alu"><p class="hint">Carregando a ficha…</p></div>');
  const A = ALU.dados || (ALU.dados = await carregarAluno(id));
  if(!A.a.NomeCompleto && !A.mats.length && typeof mescRedireciona === "function" && await mescRedireciona(id)) return;
  const a = A.a, nome = a.NomeCompleto || "Aluno " + id;
  document.title = nome + " · Alunos · CORA Wainer";
  const h1 = m.querySelector("h1"); if(h1) h1.textContent = nome;
  const cr = m.querySelector(".crumbs span:last-child"); if(cr) cr.textContent = nome;
  const desc = m.querySelector("h1 + p"); if(desc) desc.remove();
  const av = m.querySelector(".aviso"); if(av) av.remove();
  const ativas = A.mats.filter(x => /ativ/i.test(x.StatusMatricula || "")).length;
  const desde = A.mats.map(x => dt(x.DataEntrada)).filter(Boolean).sort((x, y) => x - y)[0];
  const venc = A.contr.reduce((t, c) => t + Number(c.ValorVencido || 0), 0);
  const ultimo = A.eng.map(e => dt(e.UltimoAcesso)).filter(Boolean).sort((x, y) => y - x)[0];
  const fone = so((a["DDD Telefone"] || "") + (a.Telefone || ""));
  const intl = alunoInternacional(a);
  // Internacional: o telefone já vem com o código do país; nacional: DDD + número, com 55 na frente
  const wa = intl ? fone : (waTel(fone) || fone);
  const chips = [intl ? "🌎 Aluno internacional" : "", desde ? "Aluno desde " + mesAno(desde) : "", A.mats.length ? ativas + " de " + A.mats.length + " matrícula" + (A.mats.length > 1 ? "s" : "") + " ativa" + (ativas === 1 ? "" : "s") : "Sem matrículas", podeT("fin") && A.contr.length ? (venc > 0 ? "<b class='mau-t'>" + moeda(venc) + " vencido</b>" : "Financeiro em dia") : "", ultimo ? "Moodle: " + fd(ultimo) : ""].filter(Boolean);
  $("alu").innerHTML = '<section class="alu-topo"><span class="alu-av">' + esc(P.iniciais({nome})) + '</span><div class="alu-id"><div class="alu-ch">' + chips.map(c => '<span>' + c + '</span>').join("") + '</div>'
    + '<div class="alu-ct">' + (a.CPF ? '<span>CPF ' + esc(fCPF(a.CPF)) + '</span>' : '') + (a.Email ? '<a href="mailto:' + esc(a.Email) + '">' + esc(a.Email) + '</a>' : '') + (fone.length >= (intl ? 8 : 10) ? '<a href="' + esc(waMovel() ? "https://wa.me/" + wa : "https://web.whatsapp.com/send?phone=" + wa) + '" target="' + WA_ALVO() + '">WhatsApp ' + esc(intl ? (a.Telefone || "") : "(" + (a["DDD Telefone"] || "") + ") " + (a.Telefone || "")) + '</a>' : '') + (a.Cidade ? '<span>' + esc([a.Cidade, a.Estado].filter(Boolean).join(" / ")) + '</span>' : '') + '</div></div>' + selosAluno(A) + (typeof aedBotoesFicha === "function" ? aedBotoesFicha(A) : '') + '</section>'
    + '<nav class="alu-abas" aria-label="Seções da ficha">' + ABAS_ALU.map(([k, n, ic]) => '<button type="button" class="alu-aba" data-alu-aba="' + k + '" aria-pressed="' + (ALU.aba === k) + '">' + P.icon(ic) + n + '</button>').join("") + '</nav><div id="alu-corpo"></div>';
  if(typeof mescAvisoFicha === "function") mescAvisoFicha(id);
  pintarAluno();
  if(matPedida){ const c = $("alu-corpo"); if(c) c.scrollIntoView({block: "start"}); }
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-alu-aba]"); if(b){ ALU.aba = b.dataset.aluAba; if(ALU.mat){ ALU.mat = null; history.replaceState(null, "", "#aluno/" + encodeURIComponent(ALU.id)); } pintarAluno(); return; }
  const fm = e.target.closest("[data-alu-fm]"); if(fm){ ALU.filtroM = fm.dataset.aluFm; pintarAluno(); return; }
  const fmd = e.target.closest("[data-alu-fmd]"); if(fmd){ ALU.filtroMd = fmd.dataset.aluFmd; pintarAluno(); return; }
  const sm = e.target.closest("[data-alu-sm]"); if(sm){ ALU.subM = sm.dataset.aluSm; pintarAluno(); const n = document.querySelector(".md-abas"); if(n && n.getBoundingClientRect().top < 0) n.scrollIntoView({block: "start"}); return; }
  const t = e.target.closest("[data-alu-ft]"); if(t){ ALU.filtroT = t.dataset.aluFt; pintarAluno(); return; }
  const f = e.target.closest("[data-alu-ff]"); if(f){ ALU.filtroF = f.dataset.aluFf; pintarAluno(); return; }
  const rc = e.target.closest("[data-alu-recalc]"); if(rc && ALU.dados){ rc.disabled = true; rc.textContent = "Recalculando…"; sb.rpc("aluno_indicadores", {p_id: ALU.id}).then(r => { if(!r.error && r.data){ ALU.dados.ind = r.data; const box = $("alu"); if(box){ const t = box.querySelector(".alu-selos"); if(t) t.outerHTML = selosAluno(ALU.dados); } } pintarAluno(); }); return; }
});


/* ---------- Score Wainer e nível da jornada na ficha (RPC aluno_indicadores) ---------- */
const PIL_IC = {adim: "coins", eng: "activity", rel: "heart", est: "shield"};
const tomNota = n => n > 800 ? "ok" : n > 600 ? "ok" : n > 300 ? "at" : "cr";
const faixaTom = f => /excel|bom/i.test(f) ? "ok" : /aten/i.test(f) ? "at" : "cr";
function selosAluno(A){
  const I = A.ind; if(!I) return '';
  const nv = I.nivel || {}, N = nv.nivel ? NIVEIS[nv.nivel] : null;
  return '<div class="alu-selos">'
    + (N ? '<a class="selo-nivel' + (nv.nivel === 6 ? ' top' : '') + '" href="#jornada" title="Ver os níveis da jornada"><span class="sn-ic">' + P.icon(N.ic) + '</span><span><small>Nível ' + nv.nivel + ' ' + (nv.nivel > 1 ? estrelas(nv.grau) : '') + (nv.nivel === 6 ? ' · Premium' : '') + '</small><b>' + esc(N.nome.replace("Premium · ", "")) + (nv.trilha ? ' · Trilha completa' : '') + '</b></span></a>' : '')
    + '<button type="button" class="selo-score" data-alu-aba="score"><span>' + P.icon("gauge") + I.score + '</span><b>Score · ' + esc(I.faixa) + '</b></button></div>';
}
function leituraSetor(I){
  const p = id => (I.pilares || []).find(x => x.id === id);
  const ad = p("adim"), en = p("eng"), re = p("rel"), ex = ad && ad.extra || {};
  const fin = !ad ? "Sem parcelas nos últimos 24 meses." : (ad.nota > 800 ? "Boa pagadora" : ad.nota > 600 ? "Paga com atrasos curtos" : "Atenção ao pagamento") + (ex.vencidas ? ". Cobrar " + ex.vencidas + (ex.vencidas > 1 ? " parcelas vencidas" : " parcela vencida") + " (" + moeda(ex.valor_vencido) + ")." : ", sem nada vencido.");
  const edu = !en ? "Sem matrícula ativa com acompanhamento no Moodle." : en.nota > 600 ? "Engajamento bom na matrícula ativa." : en.nota > 300 ? "Risco de evasão moderado: acompanhar progresso e documentação." : "Risco de evasão alto: contato do educacional recomendado.";
  const N = I.nivel && I.nivel.nivel ? NIVEIS[I.nivel.nivel] : null;
  const com = (re && re.nota > 800 ? "Alta chance de recompra. " : re && re.nota > 500 ? "Chance média de recompra. " : "Cliente ainda no começo da relação. ") + (N ? "Próximo passo da jornada: " + N.prox : "");
  return [["FINANCEIRO", "wallet", fin], ["EDUCACIONAL", "educacional", edu], ["COMERCIAL E MARKETING", "comercial", com]];
}
function abaScore(A){
  const I = A.ind;
  if(!I) return '<div class="empty">Não consegui calcular o score deste aluno agora. Confira se o seu acesso inclui Educacional › Alunos.</div>';
  const pil = I.pilares || [], cores = {adim: "var(--dado-1)", eng: "var(--dado-2)", rel: "var(--dado-3)", est: "var(--dado-4)"};
  const perfil = {pos: "Pós-Graduação (matrícula ativa)", formacao: "Formação (matrícula ativa)", ead: "Cursos online e eventos (sem pós ou formação ativa)"}[I.perfil] || I.perfil;
  let h = '<div class="sc-topo"><section class="sc-card"><span class="sc-rot">' + P.icon("gauge") + 'Score Wainer</span><div class="sc-num"><b>' + I.score + '</b><span>/ 1000</span></div>'
    + '<div class="sc-fx"><span class="sc-tag">' + esc(I.faixa) + '</span><span>faixas: 0–300 risco alto · 301–600 atenção · 601–800 bom · 801–1000 excelente</span></div>'
    + '<i class="sc-bar"><em style="width:' + I.score / 10 + '%"></em></i><p>Perfil de cálculo: <b>' + esc(perfil) + '</b>. Atualizado ' + (I.calculado_em ? 'em ' + new Date(I.calculado_em).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}) : 'agora') + ' (recalculado toda madrugada). <button type="button" class="lk sc-recalc" data-alu-recalc="1">Recalcular agora</button></p></section>'
    + '<section class="painel sc-comp"><h3 class="tit-ic">' + P.icon("pie") + 'Como chegamos aos ' + I.score + ' pontos</h3><div class="sc-pilha" role="img" aria-label="' + esc(pil.map(x => x.nome + " " + x.pontos + " pontos").join(", ")) + '">' + pil.map(x => '<i style="width:' + x.pontos / 10 + '%;background:' + cores[x.id] + '"></i>').join("") + '</div>'
    + '<div class="sc-leg">' + pil.map(x => '<div><i style="background:' + cores[x.id] + '"></i><span><b>' + esc(x.nome) + '</b><small>nota ' + x.nota + ' × peso ' + x.peso_efetivo + '% = <b>' + x.pontos + ' pts</b></small></span></div>').join("") + '</div>'
    + (pil.length < 4 ? '<p class="hint">Pilar sem dados para este aluno saiu da conta; os outros dividiram o peso.</p>' : '<p class="hint">Os pesos mudam com o tipo de cliente: no EAD e no Wainer Play a adimplência pesa 5% e o engajamento 45%.</p>') + '</section></div>';
  h += '<div class="sc-pilares">' + pil.map(x => '<section class="painel sc-pil"><header><span class="sc-pic" style="background:' + cores[x.id] + '">' + P.icon(PIL_IC[x.id]) + '</span><div><h3>' + esc(x.nome) + '</h3><small>' + esc(x.fonte) + '</small></div><span class="pill ' + ({ok: "v", at: "a", cr: "r"})[tomNota(x.nota)] + '">' + (x.nota > 800 ? "Excelente" : x.nota > 600 ? "Bom" : x.nota > 300 ? "Atenção" : "Risco") + '</span></header>'
    + '<div class="sc-pn"><b>' + x.nota + '</b><span>/ 1000 · peso ' + x.peso_efetivo + '% · ' + x.pontos + ' pts no score</span></div>'
    + (x.subs || []).map(s => '<div class="sc-sub"><div><span>' + esc(s.nome) + ' <small>(' + s.peso + '%)</small></span><b>' + Math.round(s.nota) + '</b></div><i><em class="' + tomNota(s.nota) + '" style="width:' + s.nota / 10 + '%"></em></i></div>').join("")
    + '<div class="sc-mot"><span class="jn-rot">' + P.icon("target") + ' O que pesou</span>' + (x.motivos || []).map(mo => '<div class="' + (mo.s === "+" ? "mais" : mo.s === "−" ? "menos" : "") + '"><b aria-hidden="true">' + esc(mo.s) + '</b><span>' + esc(mo.t) + '</span></div>').join("") + '</div></section>').join("") + '</div>';
  h += '<section class="painel"><h3 class="tit-ic">' + P.icon("compass") + 'Leitura por setor</h3><div class="sc-setores">' + leituraSetor(I).map(([r, ic, t]) => '<div><span class="jn-rot">' + P.icon(ic) + ' ' + r + '</span><p>' + esc(t) + '</p></div>').join("") + '</div></section>';
  // nível e carteira
  const nv = I.nivel || {}, N = nv.nivel ? NIVEIS[nv.nivel] : null, c = nv.carteira || {};
  if(N) h += '<section class="painel"><h3 class="tit-ic">' + P.icon("stairs") + 'Jornada: Nível ' + nv.nivel + ' ' + (nv.nivel > 1 ? estrelas(nv.grau) : '') + ' · ' + esc(N.nome) + (nv.trilha ? ' · Trilha completa' : '') + '</h3>'
    + '<div class="sc-cart">' + CARTEIRA.filter(([k]) => k !== "cortesia" || c.cortesia).map(([k, n, ic, sub]) => '<div class="' + (c[k] ? "" : "zero") + '"><span class="jn-rot">' + P.icon(ic) + ' ' + esc(n) + '</span><b>' + (c[k] || 0) + '</b><small>' + esc(sub) + '</small></div>').join("") + '</div>'
    + '<p class="hint">' + P.icon("target") + ' Próximo passo: ' + esc(N.prox) + ' <a href="#jornada">Ver todos os níveis</a></p></section>';
  return h;
}

/* ---------- complementos das outras abas ---------- */
function resumoMatriculas(A){
  const st = k => A.mats.filter(m => new RegExp(k, "i").test(m.StatusMatricula || "")).length, c = (A.ind && A.ind.nivel && A.ind.nivel.carteira) || null;
  return kpis([{n: "Ativas", v: st("ativ"), tom: st("ativ") ? "ok" : ""}, {n: "Concluídas", v: st("conclu")}, {n: "Canceladas ou trancadas", v: st("cancel") + st("tranc"), tom: st("cancel") + st("tranc") ? "atencao" : ""}].concat(c ? [{n: "Por tipo", v: [c.te ? c.te + " TE" : "", c.pos ? c.pos + " pós" : "", c.formacoes ? c.formacoes + " formação" + (c.formacoes > 1 ? "ões" : "") : "", c.cursos ? c.cursos + " curso" + (c.cursos > 1 ? "s" : "") + " online" : "", c.eventos ? c.eventos + " evento" + (c.eventos > 1 ? "s" : "") : ""].filter(Boolean).join(" · ") || "—"}] : []));
}
function pontualidade(A){
  const ad = A.ind && (A.ind.pilares || []).find(x => x.id === "adim"); if(!ad || !ad.extra || !ad.extra.pagas) return '';
  const x = ad.extra, t = x.pagas, pc = v => (v / t * 100);
  return '<div class="painel sc-pont"><h3 class="tit-ic">' + P.icon("soon") + 'Pontualidade nos últimos 24 meses</h3><div class="sc-pilha" role="img" aria-label="' + t + ' parcelas: ' + x.em_dia + ' em dia, ' + x.ate5 + ' com 1 a 5 dias de atraso, ' + x.ate15 + ' com 6 a 15, ' + x.mais15 + ' com mais de 15">'
    + '<i style="width:' + pc(x.em_dia) + '%;background:var(--ok)"></i><i style="width:' + pc(x.ate5) + '%;background:var(--atencao)"></i><i style="width:' + pc(x.ate15) + '%;background:var(--critico)"></i><i style="width:' + pc(x.mais15) + '%;background:var(--critico-texto)"></i></div>'
    + '<p class="hint">' + x.em_dia + ' em dia · ' + x.ate5 + ' com 1–5 dias · ' + x.ate15 + ' com 6–15 dias' + (x.mais15 ? ' · ' + x.mais15 + ' com mais de 15' : '') + ' (de ' + t + ' parcelas pagas)</p></div>';
}
function vencProximas(A){
  const ab = A.titulos.filter(t => !t.DataRecebimento && /vencid|a receber/i.test(t.SituacaoOriginal || ""));
  const venc = ab.filter(t => /vencid/i.test(t.SituacaoOriginal || "")).sort((a, b) => String(a.DataVencimento).localeCompare(String(b.DataVencimento)));
  const prox = ab.filter(t => !/vencid/i.test(t.SituacaoOriginal || "") && dt(t.DataVencimento) >= hoje).sort((a, b) => String(a.DataVencimento).localeCompare(String(b.DataVencimento))).slice(0, 4);
  if(!venc.length && !prox.length) return '';
  const nomeT = t => { const m = A.mats.find(x => idMat(x) === t["IDMatrícula"]); return m ? cursoNome(m.IDCurso) : (t.Descricao || "Parcela"); };
  const lin = (t, d) => '<div class="vp-l"><div><b>' + esc(nomeT(t)) + '</b><small>' + (d ? 'venceu em ' : '') + fds(t.DataVencimento) + '</small></div><div class="n"><b>' + moeda(t.ValorPrevisto) + '</b>' + (d ? '<small class="mau-t">' + Math.round((hoje - dt(t.DataVencimento)) / 864e5) + ' dias de atraso</small>' : '') + '</div></div>';
  return '<div class="dois"><div class="painel"><h3 class="tit-ic' + (venc.length ? ' cr' : '') + '">' + P.icon("alert") + 'Vencidas (' + venc.length + ')</h3>' + (venc.length ? venc.map(t => lin(t, true)).join("") : '<p class="hint">Nada vencido.</p>') + '</div>'
    + '<div class="painel"><h3 class="tit-ic">' + P.icon("cal") + 'Próximas parcelas</h3>' + (prox.length ? prox.map(t => lin(t, false)).join("") : '<p class="hint">Nenhuma parcela a vencer.</p>') + '</div></div>';
}
function progressoTurma(A){
  const at = A.eng.filter(e => A.mats.some(m => idMat(m) === e["IDMatrícula"] && /ativ/i.test(m.StatusMatricula || "")));
  if(!at.length) return '';
  return at.map(e => { const p = Math.round(e.PercentualConclusao || 0), t = Math.round(e.MediaTurma || 0), d = A.docM.find(x => x["IDMatrícula"] === e["IDMatrícula"]);
    return '<section class="painel eg-prog"><header><div><span class="jn-rot">' + P.icon("educacional") + ' Matrícula ativa</span><h3>' + esc(cursoNome(e.IDCurso)) + '</h3><small>' + esc(turmaNome(e.IDTurma)) + (e.DataSync ? ' · sincronizado em ' + fds(e.DataSync) : '') + '</small></div>' + (p >= t ? '<span class="pill v">No ritmo da turma</span>' : '<span class="pill a">Abaixo da turma</span>') + '</header>'
      + '<div class="kpis"><div class="kpi"><b>' + num(e.AtividadesConcluidas) + '<small> de ' + num(e.AtividadesTotal) + '</small></b><span>atividades concluídas</span></div><div class="kpi' + ((e.DiasSemAcesso || 0) > 15 ? ' atencao' : '') + '"><b>' + (e.UltimoAcesso ? fds(e.UltimoAcesso).slice(0, 5) : "—") + '</b><span>último acesso · ' + esc(e.DiasSemAcesso ?? "—") + ' dias</span></div>' + (d ? '<div class="kpi' + (/pendente/i.test(d.StatusDoc || "") ? ' mau' : /aprovad/i.test(d.StatusDoc || "") ? ' ok' : '') + '"><b>' + esc(d.StatusDoc || "—") + '</b><span>documentação</span></div>' : '') + '</div>'
      + '<div class="eg-bar"><span>Aluno</span><i><em class="' + (p >= t ? "ok" : "at") + '" style="width:' + Math.min(100, p) + '%"></em></i><b>' + p + '%</b></div><div class="eg-bar"><span>Média da turma</span><i><em style="width:' + Math.min(100, t) + '%;background:var(--dado-3)"></em></i><b>' + t + '%</b></div>'
      + (p < t && e.AtividadesTotal ? '<p class="hint">Para chegar à média da turma faltam cerca de ' + Math.max(0, Math.round(e.AtividadesTotal * t / 100) - (e.AtividadesConcluidas || 0)) + ' atividades.</p>' : '') + '</section>'; }).join("");
}
/** Coluna AlunoInternacional do CORA (aba ALUNOS) = Sim: CPF e CEP não são obrigatórios. */
function alunoInternacional(a){ return /^(sim|s|true|1)$/i.test(String((a && a.AlunoInternacional) || "").trim()); }
function qualidadeCadastro(A){
  // Aluno internacional: CPF e CEP não são obrigatórios (contam como ok)
  const a = A.a, intl = alunoInternacional(a), cpf = intl || so(a.CPF).length === 11, itens = [[intl ? "CPF (não se aplica: aluno internacional)" : "CPF válido", cpf], [intl ? "Endereço (CEP não se aplica)" : "CEP e endereço", intl ? !!a["Endereço"] : !!(a.CEP && a["Endereço"])], ["Telefone", !!a.Telefone], ["Data de nascimento", !!a.DataNasc], ["Usuário do Moodle vinculado", !!a.IDMoodleUsuario]];
  const div = A.contr.filter(c => /diverg/i.test(c.StatusContrato || "")).length, ok = itens.filter(x => x[1]).length;
  return '<section class="painel"><h3 class="tit-ic">' + P.icon("check") + 'Qualidade do cadastro <span class="pill ' + (ok === 5 && !div ? "v" : "a") + '">' + ok + ' de 5 ok</span></h3><div class="qc">' + itens.map(([n, v]) => '<div class="' + (v ? "sim" : "nao") + '"><b aria-hidden="true">' + (v ? "✓" : "!") + '</b>' + esc(n) + (v ? '' : ': faltando') + '</div>').join("")
    + (div ? '<div class="nao"><b aria-hidden="true">!</b>' + div + ' contrato(s) com divergência (ver Financeiro)</div>' : '') + '</div><p class="hint">Este bloco alimenta o pilar Estabilidade do score.</p></section>';
}
