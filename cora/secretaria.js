/* ---------- Secretaria acadêmica ---------- */
async function telaEmails(m){
  const [envios, erros] = await Promise.all([
    todas("envios_email", 'id,criado_em,enviado_em,status,id_modelo,id_curso,id_aluno,nome_aluno,email_aluno,codigo_laboratorio,tentativas,origem,observacoes', x => x.order("criado_em", {ascending: false})),
    todas("erros_envio", 'id,ocorrido_em,etapa,mensagem_erro,id_modelo,id_curso,email_aluno,resolvido,resolvido_por,observacoes', x => x.order("ocorrido_em", {ascending: false}))]);
  const ini = iso(inicioMes(hoje));
  const abertos = erros.filter(e => !e.resolvido || /^(false|não|nao)$/i.test(String(e.resolvido)));
  const ver = st.filtro === "erros" ? "erros" : "envios";
  m.innerHTML += kpis([{n: "Enviados no mês", v: envios.filter(e => (e.criado_em || "") >= ini).length, filtro: null}, {n: "Enviados (total)", v: envios.length, filtro: null}, {n: "Erros sem resolver", v: abertos.length, filtro: "erros", tom: abertos.length ? "mau" : "ok"}])
    + '<div class="dois">' + barras("Envios por modelo", contar(envios, e => e.id_modelo), 8) + barras("Envios por curso", contar(envios, e => cursoNome(e.id_curso)), 8) + '</div>';
  if(ver === "erros"){
    const lista = abertos.filter(e => busca(e, st.q)); LISTA = lista; ABRIR = e => ficha("Erro de envio", fds(e.ocorrido_em), camposCora(e));
    m.innerHTML += '<div class="bar"><input type="search" id="q" placeholder="Buscar e-mail ou erro" value="' + esc(st.q) + '"><button class="chip" type="button" data-filtro="">← Ver envios</button><span class="hint">' + lista.length + ' erros sem resolver</span></div>'
      + tabelaHtml([["Quando", e => fds(e.ocorrido_em)], ["Etapa", e => esc(e.etapa || "")], ["E-mail", e => esc(e.email_aluno || "")], ["Modelo", e => esc(e.id_modelo || "")], ["Erro", e => esc(String(e.mensagem_erro || "").slice(0, 140))]], lista);
    return;
  }
  const lista = envios.filter(e => (!st.f.modelo || e.id_modelo === st.f.modelo) && (!st.f.status || e.status === st.f.status) && busca(e, st.q));
  LISTA = lista; ABRIR = e => e.id_aluno ? fichaAluno(e.id_aluno) : ficha(e.nome_aluno || "Envio", fds(e.criado_em), camposCora(e));
  m.innerHTML += '<div class="bar"><input type="search" id="q" placeholder="Buscar aluno ou e-mail" value="' + esc(st.q) + '">' + selecao("modelo", "Modelo", unicos(envios, "id_modelo"), st.f.modelo) + selecao("status", "Situação", unicos(envios, "status"), st.f.status) + '<span class="hint">' + lista.length + ' envios</span></div>'
    + tabelaHtml([["Quando", e => fds(e.criado_em)], ["Aluno", e => '<b>' + esc(e.nome_aluno || "") + '</b><div class="hint">' + esc(e.email_aluno || "") + '</div>'], ["Modelo", e => esc(e.id_modelo || "")], ["Curso", e => esc(cursoNome(e.id_curso) || "")], ["Situação", e => pill(e.status)], ["Código do laboratório", e => esc(e.codigo_laboratorio || "")]], lista);
}

async function telaZapsign(m){
  const l = await todas("documentos_legais", 'IDDocumento,IDAluno,TipoDocumento,Status,NomeContratante,EmailContratante,SolicitadoPor,DataSolicitacao,DataEnvio,DataAssinaturaAluno,DataConclusao,LinkPDFAssinado,LinkDocumentoZapsign,Erro', x => x.order("DataSolicitacao", {ascending: false}));
  const cont = contar(l, x => x.Status);
  const lista = l.filter(x => (!st.filtro || x.Status === st.filtro) && busca(x, st.q));
  LISTA = lista; ABRIR = x => x.IDAluno ? fichaAluno(x.IDAluno) : ficha(x.NomeContratante || "Documento", x.TipoDocumento || "", camposCora(x));
  const lk = (u, t) => u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener" data-nao-abre="1">' + t + ' ↗</a>' : "";
  m.innerHTML += kpis([{n: "Documentos", v: l.length, filtro: null}].concat(cont.map(([s, v]) => ({n: s || "Sem situação", v, filtro: s, tom: /assinad|conclu/i.test(s) ? "ok" : /erro|recus|cancel/i.test(s) ? "mau" : "atencao"}))))
    + '<div class="bar"><input type="search" id="q" placeholder="Buscar contratante ou documento" value="' + esc(st.q) + '"><span class="hint">' + lista.length + ' documentos</span></div>'
    + (l.length ? tabelaHtml([["Solicitado em", x => fds(x.DataSolicitacao)], ["Contratante", x => '<b>' + esc(x.NomeContratante || "") + '</b><div class="hint">' + esc(x.EmailContratante || "") + '</div>'], ["Tipo", x => esc(x.TipoDocumento || "")], ["Situação", x => pill(x.Status)], ["Assinado pelo aluno", x => fds(x.DataAssinaturaAluno)], ["Documento", x => lk(x.LinkPDFAssinado, "PDF assinado") || lk(x.LinkDocumentoZapsign, "ZapSign")]], lista)
      : '<div class="vazio-grande"><b>Nenhum documento ainda</b><span>Os documentos gerados pela automação do ZapSign aparecem aqui.</span></div>');
}

/* ---------- Ajuda e FAQ ---------- */
async function telaAjuda(m){
  const l = (await todas("faq_ajuda", '*', x => x.order("ordem_categoria").order("ordem"))).filter(x => String(x.ativo) !== "false");
  const cats = [...new Set(l.map(x => x.categoria || "Outros"))];
  const lista = l.filter(x => (!st.filtro || (x.categoria || "Outros") === st.filtro) && busca({p: x.pergunta, r: x.resposta, k: x.palavras_chave, c: x.categoria}, st.q));
  m.innerHTML += '<div class="bar"><input type="search" id="q" placeholder="O que você quer fazer no CORA?" value="' + esc(st.q) + '"></div>'
    + '<div class="bar"><button class="chip" type="button" data-filtro="" aria-pressed="' + !st.filtro + '">Todas</button>' + cats.map(c => '<button class="chip" type="button" data-filtro="' + esc(c) + '" aria-pressed="' + (st.filtro === c) + '">' + esc(c) + '</button>').join("") + '</div>'
    + (lista.length ? '<div class="faq">' + cats.filter(c => lista.some(x => (x.categoria || "Outros") === c)).map(c => '<h2 class="sec">' + esc(c) + '</h2>' + lista.filter(x => (x.categoria || "Outros") === c).map(x => '<details' + (st.q ? " open" : "") + '><summary>' + esc(x.pergunta) + '</summary><div class="resp">' + esc(x.resposta || "").replace(/\n/g, "<br>") + (x.caminho_no_app ? '<p class="caminho">No CORA: ' + esc(x.caminho_no_app) + '</p>' : '') + '</div></details>').join("")).join("") + '</div>'
      : '<div class="vazio-grande"><b>Nada encontrado</b><span>Tente outras palavras.</span></div>');
}

Object.assign(TELAS, {"docs-secretaria": telaDocumentacao, emails: telaEmails, zapsign: telaZapsign, ajuda: telaAjuda});
