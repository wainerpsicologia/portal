/* ---------- Educacional › Cadastros (ver: educacional.cadastros; professores: também educacional.professores) ----------
   Editor único, configurado por tabela (CAD), para o que antes só se alterava no AppSheet: cursos, edições, turmas,
   cronogramas (a matriz pedagógica acompanha por gatilho), professores, catálogo de disciplinas e os dois cadastros do Moodle.
   Regras de vínculo no banco (cora_cadastro_vinculos): turma com curso existente e edição do mesmo curso; disciplina do
   cronograma com turma existente (curso e edição vêm da turma); professor precisa existir como pessoa (aluno).
   A planilha do CORA recebe a cópia pelo espelho reverso. Cursos e turmas não se excluem: mude a situação. */
"use strict";
const SIM_NAO = [["VERDADEIRO", "Sim"], ["FALSO", "Não"]];
const CAD = {
  "cad-cursos": {t: "cursos", k: "IDCurso", rot: "curso", novo: "Novo curso", id: {rot: "Código do curso (ex.: ECXT)", maiusc: true},
    lista: [["Curso", x => '<b>' + esc(x.NomeCurso || "") + '</b><div class="hint">' + esc(x.IDCurso) + (x.NomeCurto && x.NomeCurto !== x.NomeCurso ? ' · ' + esc(x.NomeCurto) : '') + '</div>'],
      ["Categoria", x => esc(x.CategoriaCurso || "")], ["Modelo de acesso", x => esc(x.ModeloAcesso || "")], ["Turmas", x => cadContar("turmas", "IDCurso", x.IDCurso), 1], ["Situação", x => pill(x.Situacao)]],
    filtros: [["CategoriaCurso", "Categoria"], ["Situacao", "Situação"]],
    campos: [["NomeCurso", "Nome do curso", "t", {req: 1}], ["NomeCurto", "Nome curto", "t"], ["CategoriaCurso", "Categoria", "sug"],
      ["ModeloAcesso", "Modelo de acesso", "sel", ["Turma", "Individual", "Único"]], ["TempoAcesso", "Prazo de acesso (dias)", "num"], ["TempoCertificacao", "Tempo mínimo para certificar (dias)", "num"],
      ["Situacao", "Situação", "sel", ["Ativo", "Histórico", "Cancelado"]]]},
  "cad-edicoes": {t: "cora_edicoes", k: "IDEdicao", rot: "edição", novo: "Nova edição", id: {rot: "Código da edição (ex.: ECXT5)", maiusc: true}, excluir: true,
    lista: [["Edição", x => '<b>' + esc(x.NomeEdicao || "") + '</b><div class="hint">' + esc(x.IDEdicao) + '</div>'], ["Curso", x => esc(cursoNome(x.IDCurso))], ["Turmas", x => cadContar("turmas", "IDEdicao", x.IDEdicao), 1], ["Situação", x => pill(x.SituacaoEdicao)]],
    filtros: [["IDCurso", "Curso", "curso"], ["SituacaoEdicao", "Situação"]],
    campos: [["IDCurso", "Curso", "curso", {req: 1}], ["NomeEdicao", "Nome da edição", "t", {req: 1}], ["SituacaoEdicao", "Situação", "sel", ["Em andamento", "Histórica", "Cancelada"]]]},
  "cad-turmas": {t: "turmas", k: "IDTurma", rot: "turma", novo: "Nova turma", id: {rot: "Código da turma (ex.: ECXT5ON)", maiusc: true},
    lista: [["Turma", x => '<b>' + esc(x.NomeExibicao || x.NomeTurma || "") + '</b><div class="hint">' + esc(x.IDTurma) + (x.Polo ? ' · ' + esc(x.Polo) : '') + '</div>'], ["Curso", x => esc(cursoNome(x.IDCurso))],
      ["Edição", x => esc(cadNome("cora_edicoes", "IDEdicao", x.IDEdicao, "NomeEdicao"))], ["Início", x => fds(x.DataInicio)], ["Fim", x => fds(x.DataFim)], ["Situação", x => pill(x.SituacaoTurma)]],
    filtros: [["IDCurso", "Curso", "curso"], ["SituacaoTurma", "Situação"]],
    campos: [["IDCurso", "Curso", "curso", {req: 1}], ["IDEdicao", "Edição", "edicao"], ["NomeTurma", "Nome da turma", "t", {req: 1}], ["NomeExibicao", "Nome de exibição (como aparece nas telas)", "t"],
      ["Polo", "Polo / local", "sug"], ["SituacaoTurma", "Situação", "sel", ["Em andamento", "Histórica", "Cancelada"]], ["DataInicio", "Início", "dataiso"], ["DataFim", "Fim", "dataiso"],
      ["Professores", "Professores", "t"], ["ChaveIntegracao", "Chave de integração", "t"], ["CNPJ", "CNPJ", "t"]],
    aviso: "Marcar a turma como Histórica ainda não conclui as matrículas sozinho: isso volta quando alunos e matrículas virarem para o Cora Wainer."},
  "cad-cronogramas": {t: "cronogramas", k: "IDDisciplina", rot: "disciplina", novo: "Nova disciplina no cronograma", excluir: true, porTurma: true,
    id: {rot: "Código da disciplina (ex.: ECXT5-D01)", maiusc: true, sugerir: f => f.IDTurma ? f.IDTurma + "-D" + String(cadProxOrdem(f.IDTurma)).padStart(2, "0") : ""},
    lista: [["#", x => esc(x.Ordem || ""), 1], ["Data", x => fds(x.DataEvento)], ["Disciplina", x => '<b>' + esc(x.NomeDisciplina || "") + '</b><div class="hint">' + esc(x.IDDisciplina) + '</div>'],
      ["Tipo", x => esc(x.TipoConteudo || "")], ["Horário", x => esc([hm(x.HoraInicio), hm(x.HoraFim)].filter(Boolean).join("–"))], ["Professores", x => esc(x.Professores || "")]],
    campos: [["IDTurma", "Turma", "turma", {req: 1}], ["Ordem", "Ordem", "num"], ["NomeDisciplina", "Disciplina", "t", {req: 1}], ["CodigoDisciplina", "Código da disciplina", "t"],
      ["TipoConteudo", "Tipo de conteúdo", "sug"], ["TipoAula", "Aula", "sel", ["Síncrona", "Assíncrona"]], ["Modalidade", "Modalidade", "sel", ["Zoom", "Moodle", "Hotmart", "Online", "Presencial"]],
      ["DataEvento", "Data", "dataiso"], ["HoraInicio", "Início", "hora"], ["HoraFim", "Fim", "hora"], ["EventoDiaInteiro", "Dia inteiro", "sel", SIM_NAO], ["CargaHoraria", "Carga horária", "t"],
      ["Professores", "Professores", "t"], ["Obrigatoria", "Obrigatória", "sel", SIM_NAO], ["Ativa", "Ativa", "sel", SIM_NAO], ["IDTurmasVinculadas", "Outras turmas juntas (códigos)", "t"], ["Observacoes", "Observações", "area"]],
    aviso: "O cronograma é a grade de disciplinas da turma (a matriz pedagógica acompanha sozinha). As aulas da agenda continuam no Calendário."},
  "cad-professores": {t: "cora_professores", k: "IDAluno", rot: "professor", novo: "Incluir professor", perm: "educacional.professores", pessoa: true,
    lista: [["Professor", x => '<b>' + esc(cadPessoa(x.IDAluno)) + '</b><div class="hint">' + esc(x.IDAluno) + '</div>'], ["Titulação", x => esc(x.ProfissaoTitulacao || "")], ["Naturalidade", x => esc(x.Naturalidade || "")], ["Ativo", x => pill(/verd|sim|true/i.test(x.AtivoProfessor || "") ? "Ativo" : "Inativo")]],
    campos: [["AtivoProfessor", "Ativo como professor", "sel", SIM_NAO], ["ProfissaoTitulacao", "Profissão / titulação", "t"], ["Naturalidade", "Naturalidade", "t"],
      ["FormaRecebimento", "Forma de recebimento", "sug"], ["ChavePIX", "Chave PIX", "t"], ["CNPJRazaoSocial", "CNPJ / razão social", "t"], ["PIS", "PIS", "t"], ["CarteiraTrabalho", "Carteira de trabalho", "t"],
      ["SerieCTPS", "Série da CTPS", "t"], ["DataEmissaoCTPS", "Emissão da CTPS", "databr"], ["OrgaoExpedidorRG", "Órgão expedidor do RG", "t"], ["DataEmissaoRG", "Emissão do RG", "databr"],
      ["TituloEleitor", "Título de eleitor", "t"], ["CNH", "CNH", "t"], ["NomeMae", "Nome da mãe", "t"], ["DataNascMae", "Nascimento da mãe", "databr"], ["FaixaINSS", "Faixa do INSS", "t"],
      ["OutrasFontesINSS", "Outras fontes de INSS", "t"], ["RacaRPA", "Raça / cor (RPA)", "t"], ["DocumentoHospedagemTransporte", "Documento para hospedagem e transporte", "t"], ["OutrosDocumentos", "Outros documentos", "area"],
      ["ObservacoesProfessor", "Observações", "area"]],
    aviso: "Dados pessoais e trabalhistas: só quem tem a permissão Professores vê esta tela. O professor precisa estar cadastrado como pessoa (aluno) no CORA."},
  "cad-catalogo": {t: "cora_catalogo_disciplinas", k: "IDDisciplinaBase", rot: "disciplina do catálogo", novo: "Nova disciplina no catálogo", excluir: true,
    id: {auto: () => "DISC-" + Array.from(crypto.getRandomValues(new Uint8Array(5))).map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 9).toUpperCase()},
    lista: [["Disciplina", x => '<b>' + esc(x.Disciplina || "") + '</b>'], ["Curso", x => esc(cursoNome(x.IDCurso))], ["Categoria", x => esc(x.Categoria || "")], ["Produto", x => esc(x.TipoProduto || "")], ["Produção", x => esc(x.SituacaoProducao || "")]],
    filtros: [["IDCurso", "Curso", "curso"], ["Categoria", "Categoria"]],
    campos: [["Disciplina", "Disciplina", "t", {req: 1}], ["IDCurso", "Curso", "curso"], ["Categoria", "Categoria", "sug"], ["TipoProduto", "Tipo de produto", "sel", ["Especialização", "Formação", "Pós-Graduação"]],
      ["SituacaoProducao", "Situação da produção", "sug"], ["Observacoes", "Observações", "area"]]},
  "cad-moodle": {t: "cora_programas_moodle", k: "IDTurma", rot: "programa da turma no Moodle", novo: "Novo programa no Moodle", excluir: true, chaveTurma: true,
    lista: [["Turma", x => '<b>' + esc(cursoTurma(x.IDTurma, x.IDCurso)) + '</b>'], ["Programa", x => esc(x.Programa || "")], ["Categorias no Moodle", x => esc(x.CategoriasMoodle || "")], ["Ativo", x => pill(/sim|verd/i.test(x.Ativo || "") ? "Ativo" : "Inativo")]],
    campos: [["Programa", "Programa", "t", {req: 1}], ["CategoriasMoodle", "Categorias no Moodle (ids)", "t"], ["Ativo", "Ativo", "sel", [["SIM", "Sim"], ["NÃO", "Não"]]], ["Observacao", "Observação", "area"]],
    aviso: "Usado pelo fluxo de engajamento do Moodle para saber quais categorias do Moodle são de cada turma."},
  "cad-docmoodle": {t: "cora_doc_moodle_cursos", k: "IDMoodleCurso", rot: "curso de documentação", novo: "Novo curso de documentação", excluir: true, id: {rot: "ID do curso no Moodle (número)"},
    lista: [["Curso no Moodle", x => '<b>' + esc(x.NomeCursoMoodle || "") + '</b><div class="hint">ID ' + esc(x.IDMoodleCurso) + '</div>'], ["Curso no CORA", x => esc(cursoNome(x.IDCurso))], ["Tarefa", x => esc(x.IDTarefaMoodle || "")], ["Turmas", x => esc(x.Turmas || "")], ["Ativo", x => pill(/sim/i.test(x.Ativo || "") ? "Ativo" : "Inativo")]],
    campos: [["NomeCursoMoodle", "Nome do curso no Moodle", "t", {req: 1}], ["IDCurso", "Curso no CORA", "curso"], ["IDTarefaMoodle", "ID da tarefa de envio (assign)", "t", {req: 1}], ["cmid", "cmid da tarefa", "t"],
      ["Turmas", "Turmas (códigos, separados por vírgula)", "t"], ["CoortesMoodle", "Coortes do Moodle", "t"], ["Ativo", "Ativo", "sel", [["SIM", "Sim"], ["NÃO", "Não"]]]],
    aviso: "Usado pelo fluxo diário de documentação: o status de envio de cada aluno é lido da tarefa indicada aqui."}
};
const CADX = {dono: {}, pessoas: {}};
const cadPode = c => !!EU && P.tem(EU.permissoes, "educacional.cadastros") && (!c.perm || P.tem(EU.permissoes, c.perm)) && CADX.dono[c.t] === "cora";
const cadContar = (t, campo, v) => { const n = (D[t] || []).filter(x => x[campo] === v).length; return n ? String(n) : '<span class="hint">0</span>'; };
const cadNome = (t, k, v, campo) => { const x = (D[t] || []).find(y => y[k] === v); return x ? (x[campo] || v) : (v || ""); };
const cadPessoa = id => (CADX.pessoas[id] && CADX.pessoas[id].NomeCompleto) || id;
const cadProxOrdem = idTurma => (D.cronogramas || []).filter(x => x.IDTurma === idTurma).reduce((m, x) => Math.max(m, parseInt(x.Ordem, 10) || 0), 0) + 1;
async function cadCarregar(c, forcar){
  if(forcar){ delete D[c.t]; if(c.t === "cronogramas") delete D.cronogramas; }
  const tarefas = [tabela(c.t), tabela("cursos"), tabela("turmas"), tabela("cora_edicoes")];
  if(c.t === "cronogramas") tarefas.push(tabela("cronogramas"));
  const r = await Promise.all(tarefas);
  if(CADX.dono[c.t] === undefined){ try{ const {data} = await sb.rpc("cora_dono_de", {p_tabela: c.t}); CADX.dono[c.t] = data || "planilha"; }catch(_){ CADX.dono[c.t] = "planilha"; } }
  if(c.pessoa){ const faltam = r[0].map(x => x.IDAluno).filter(id => id && !CADX.pessoas[id]);
    for(let i = 0; i < faltam.length; i += 150){ const {data} = await sb.from("alunos").select("IDAluno,NomeCompleto,Email").in("IDAluno", faltam.slice(i, i + 150)); (data || []).forEach(p => CADX.pessoas[p.IDAluno] = p); } }
  return r[0];
}
function cadTela(id){ return async m => {
  const c = CAD[id];
  if(c.perm && !(EU && P.tem(EU.permissoes, c.perm))){ m.innerHTML += '<div class="aviso">Esta tela tem dados pessoais. Para ver, é preciso a permissão <b>Professores</b>.</div>'; return; }
  const l0 = await cadCarregar(c);
  const pode = cadPode(c);
  if(c.porTurma && !st.cadTurma){ const ts = [...new Set(l0.map(x => x.IDTurma))]; const at = (D.turmas || []).filter(t => ts.includes(t.IDTurma) && /andamento/i.test(t.SituacaoTurma || "")); st.cadTurma = (at[0] || {}).IDTurma || ts[0]; }
  let l = l0.filter(x => (!c.porTurma || x.IDTurma === st.cadTurma) && (c.filtros || []).every(([k]) => !st.f["cad_" + k] || x[k] === st.f["cad_" + k]) && busca(x, st.q));
  if(c.porTurma) l.sort((a, b) => (parseInt(a.Ordem, 10) || 999) - (parseInt(b.Ordem, 10) || 999) || String(a.DataEvento || "").localeCompare(b.DataEvento || ""));
  else if(c.pessoa) l.sort((a, b) => cadPessoa(a.IDAluno).localeCompare(cadPessoa(b.IDAluno), "pt-BR"));
  else if(c.t === "turmas") l.sort((a, b) => /andamento/i.test(b.SituacaoTurma || "") - /andamento/i.test(a.SituacaoTurma || "") || String(b.DataInicio || "").localeCompare(a.DataInicio || "") || String(a.NomeExibicao || "").localeCompare(b.NomeExibicao || "", "pt-BR"));
  else if(c.t === "cursos") l.sort((a, b) => /ativo/i.test(b.Situacao || "") - /ativo/i.test(a.Situacao || "") || String(a.NomeCurso || "").localeCompare(b.NomeCurso || "", "pt-BR"));
  else if(c.t === "cora_edicoes") l.sort((a, b) => /andamento/i.test(b.SituacaoEdicao || "") - /andamento/i.test(a.SituacaoEdicao || "") || String(b.IDEdicao).localeCompare(a.IDEdicao));
  else if(c.lista[0]) l.sort((a, b) => String(a[c.campos[0][0]] || "").localeCompare(String(b[c.campos[0][0]] || ""), "pt-BR"));
  LISTA = l; ABRIR = x => cadForm(id, x);
  const turmasOp = c.porTurma ? (D.turmas || []).filter(t => l0.some(x => x.IDTurma === t.IDTurma)).sort((a, b) => /andamento/i.test(b.SituacaoTurma || "") - /andamento/i.test(a.SituacaoTurma || "") || String(cursoTurma(a.IDTurma, a.IDCurso)).localeCompare(cursoTurma(b.IDTurma, b.IDCurso), "pt-BR")) : [];
  const avisoDono = CADX.dono[c.t] !== "cora" ? '<div class="aviso">Ainda se altera pelo AppSheet. Aqui é só consulta até a virada.</div>' : (!pode ? '<div class="aviso">Só consulta: para alterar, peça a permissão <b>Criar e alterar cursos, turmas e cadastros</b>.</div>' : '');
  m.innerHTML += avisoDono + (c.aviso ? '<p class="hint" style="margin-top:0">' + esc(c.aviso) + '</p>' : '')
    + '<div class="bar"><input type="search" id="q" placeholder="Buscar" value="' + esc(st.q) + '">'
    + (c.porTurma ? '<select class="sel" data-cad-turma="1" style="max-width:420px">' + turmasOp.map(t => '<option value="' + esc(t.IDTurma) + '"' + (t.IDTurma === st.cadTurma ? ' selected' : '') + '>' + esc(cursoTurma(t.IDTurma, t.IDCurso) + (/andamento/i.test(t.SituacaoTurma || "") ? "" : " · " + (t.SituacaoTurma || ""))) + '</option>').join("") + '</select>' : '')
    + (c.filtros || []).map(([k, rot, tipo]) => { const vals = [...new Set(l0.map(x => x[k]).filter(Boolean))].sort((a, b) => String(tipo === "curso" ? cursoNome(a) : a).localeCompare(String(tipo === "curso" ? cursoNome(b) : b), "pt-BR"));
        return '<select class="sel" data-cad-f="' + k + '"><option value="">' + esc(rot) + ': todos</option>' + vals.map(v => '<option value="' + esc(v) + '"' + (v === st.f["cad_" + k] ? ' selected' : '') + '>' + esc(tipo === "curso" ? cursoNome(v) : v) + '</option>').join("") + '</select>'; }).join("")
    + '<span class="hint">' + num(l.length) + '</span>' + (pode ? '<button class="btn primary" type="button" data-cad-novo="' + id + '" style="margin-left:auto">' + esc(c.novo) + '</button>' : '') + '</div>'
    + tabelaHtml(c.lista, l);
}; }
Object.keys(CAD).forEach(id => TELAS[id] = cadTela(id));
/* Botões Novo/Editar usados dentro das telas de cada área (Turmas, Cursos, Cronogramas, Catálogo, Professores, Moodle):
   o cadastro fica na própria tela em vez de num menu separado. Só aparecem para quem pode alterar. */
async function cadPrep(id){ const c = CAD[id]; if(c.perm && !(EU && P.tem(EU.permissoes, c.perm))) return false; try{ await cadCarregar(c); }catch(_){ return false; } return cadPode(c); }
const cadBtnNovo = (id, pode, rot) => pode ? '<button class="btn primary" type="button" data-cad-novo="' + id + '" style="margin-left:auto">' + esc(rot || CAD[id].novo) + '</button>' : '';
const cadBtnEditar = (id, chave, rot) => '<button class="btn sm" type="button" data-cad-editar="' + id + '" data-id="' + esc(chave) + '">' + esc(rot || "Editar") + '</button>';
const cadAcoes = l => { const h = l.filter(Boolean).join(""); return h ? '<div class="ficha-acoes" style="display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 4px">' + h + '</div>' : ''; };

function cadForm(id, x, extra){
  const c = CAD[id], novo = !x, pode = cadPode(c), dis = pode ? "" : " disabled"; x = x || Object.assign({}, extra || {});
  const opt = (lista, v) => { const l = lista.map(o => Array.isArray(o) ? o : [o, o]); if(v && !l.some(o => o[0] === v)) l.unshift([v, v]); return l.map(([k, n]) => '<option value="' + esc(k) + '"' + (k === (v || "") ? ' selected' : '') + '>' + esc(n) + '</option>').join(""); };
  const sugs = k => [...new Set((D[c.t] || []).map(y => y[k]).filter(Boolean))].sort();
  const cursos = (D.cursos || []).slice().sort((a, b) => String(a.NomeCurso).localeCompare(b.NomeCurso, "pt-BR"));
  const campo = ([k, rot, tipo, o]) => { const v = x[k] == null ? "" : String(x[k]), req = o && o.req ? " required" : "";
    let inp;
    if(tipo === "area") inp = '<textarea name="' + k + '" rows="3"' + dis + '>' + esc(v) + '</textarea>';
    else if(tipo === "sel") inp = '<select name="' + k + '"' + req + dis + '><option value="">—</option>' + opt(o, v) + '</select>';
    else if(tipo === "sug") inp = '<input name="' + k + '" value="' + esc(v) + '" list="cad-dl-' + k + '"' + dis + '><datalist id="cad-dl-' + k + '">' + sugs(k).map(s => '<option value="' + esc(s) + '">').join("") + '</datalist>';
    else if(tipo === "curso") inp = '<select name="' + k + '"' + req + dis + ' data-cad-curso-campo="1"><option value="">—</option>' + cursos.map(cu => '<option value="' + esc(cu.IDCurso) + '"' + (cu.IDCurso === v ? ' selected' : '') + '>' + esc(cu.NomeCurso + " (" + cu.IDCurso + ")") + '</option>').join("") + '</select>';
    else if(tipo === "edicao") inp = '<select name="' + k + '"' + dis + ' data-cad-edicao-campo="1">' + cadOpcoesEdicao(x.IDCurso, v) + '</select>';
    else if(tipo === "turma") inp = '<select name="' + k + '"' + req + dis + '><option value="">—</option>' + (D.turmas || []).slice().sort((a, b) => String(cursoTurma(a.IDTurma, a.IDCurso)).localeCompare(cursoTurma(b.IDTurma, b.IDCurso), "pt-BR")).map(t => '<option value="' + esc(t.IDTurma) + '"' + (t.IDTurma === v ? ' selected' : '') + '>' + esc(cursoTurma(t.IDTurma, t.IDCurso)) + '</option>').join("") + '</select>';
    else if(tipo === "dataiso") inp = '<input type="date" name="' + k + '" value="' + esc(String(v).slice(0, 10)) + '"' + dis + '>';
    else if(tipo === "databr") inp = '<input type="date" name="' + k + '" data-br="1" value="' + esc((d => d ? iso(d) : "")(dataBR(v))) + '"' + dis + '>';
    else if(tipo === "hora") inp = '<input type="time" name="' + k + '" value="' + esc(hm(v)) + '"' + dis + '>';
    else if(tipo === "num") inp = '<input type="number" name="' + k + '" value="' + esc(v) + '"' + dis + '>';
    else inp = '<input name="' + k + '" value="' + esc(v) + '"' + req + dis + '>';
    return '<label' + (tipo === "area" ? ' class="cad-larga"' : '') + '>' + esc(rot) + inp + '</label>'; };
  let idHtml = "";
  if(novo && c.id && !c.id.auto) idHtml = '<label>' + esc(c.id.rot) + '<input name="__id" required maxlength="60" value="' + esc((c.id.sugerir && c.id.sugerir(x)) || "") + '"' + (c.id.maiusc ? ' style="text-transform:uppercase"' : '') + '></label>';
  if(novo && c.chaveTurma) idHtml = campo(["IDTurma", "Turma", "turma", {req: 1}]);
  if(novo && c.pessoa) idHtml = '<label class="cad-larga">Pessoa (busque pelo nome, e-mail ou CPF de quem já está no CORA)<input id="cad-busca-pessoa" placeholder="Digite e escolha na lista"><input type="hidden" name="__id" required><div id="cad-pessoas" class="cad-pessoas"></div></label>';
  const titulo = novo ? c.novo : (c.pessoa ? cadPessoa(x.IDAluno) : (x.NomeCurso || x.NomeEdicao || x.NomeExibicao || x.NomeTurma || x.NomeDisciplina || x.Disciplina || x.Programa || x.NomeCursoMoodle || x[c.k]));
  $("dlg").innerHTML = '<div class="dlg pd-ficha"><div class="pd-cab"><div><h2>' + esc(titulo) + '</h2><p class="hint" style="margin:0">' + (novo ? '' : esc(c.rot) + ' · ' + esc(x[c.k])) + (x.atualizado_por ? ' · alterado por ' + esc(x.atualizado_por) : '') + '</p></div><button class="pd-x" type="button" data-fechar="1" aria-label="Fechar">×</button></div>'
    + '<form class="pd-form" data-cad-salvar="' + id + '" data-id="' + esc(novo ? "" : x[c.k]) + '"><div class="pd-g2 cad-g">' + idHtml + c.campos.filter(f => !(novo && c.chaveTurma && f[0] === "IDTurma")).map(campo).join("") + '</div>'
    + '<div class="pd-acoes">' + (pode && !novo && c.excluir ? '<button class="btn" type="button" data-cad-excluir="' + id + '" data-id="' + esc(x[c.k]) + '" style="margin-right:auto;color:var(--critico-texto)">Excluir</button>' : '')
    + '<button class="btn" type="button" data-fechar="1">' + (pode ? "Cancelar" : "Fechar") + '</button>' + (pode ? '<button class="btn primary" type="submit">Salvar</button>' : '') + '</div></form></div>';
  if(!$("dlg").open) $("dlg").showModal();
}
function cadOpcoesEdicao(idCurso, v){
  const eds = (D.cora_edicoes || []).filter(e => !idCurso || e.IDCurso === idCurso).sort((a, b) => String(b.IDEdicao).localeCompare(a.IDEdicao));
  return '<option value="">— sem edição —</option>' + eds.map(e => '<option value="' + esc(e.IDEdicao) + '"' + (e.IDEdicao === v ? ' selected' : '') + '>' + esc((e.NomeEdicao || e.IDEdicao) + " (" + e.IDEdicao + ")") + '</option>').join("");
}
let cadBuscaT = null;
document.addEventListener("input", ev => {
  if(ev.target.id !== "cad-busca-pessoa") return;
  clearTimeout(cadBuscaT); const q = ev.target.value.trim(); if(q.length < 3){ $("cad-pessoas").innerHTML = ""; return; }
  cadBuscaT = setTimeout(async () => { const s = q.replace(/[%,()*]/g, " ").trim(), dig = s.replace(/\D/g, "");
    let qq = sb.from("alunos").select("IDAluno,NomeCompleto,Email,CPF").limit(12);
    qq = dig.length >= 5 ? qq.ilike("CPF", "%" + dig + "%") : qq.or("NomeCompleto.ilike.%" + s + "%,Email.ilike.%" + s + "%");
    const {data} = await qq; const ja = new Set((D.cora_professores || []).map(p => p.IDAluno));
    $("cad-pessoas").innerHTML = (data || []).map(p => '<button type="button" class="cad-pessoa" data-cad-pessoa="' + esc(p.IDAluno) + '"' + (ja.has(p.IDAluno) ? ' disabled title="Já é professor"' : '') + '><b>' + esc(p.NomeCompleto || "") + '</b><small>' + esc([p.Email, p.IDAluno].filter(Boolean).join(" · ")) + (ja.has(p.IDAluno) ? ' · já é professor' : '') + '</small></button>').join("") || '<span class="hint">Ninguém encontrado. Cadastre a pessoa no CORA primeiro.</span>'; }, 300);
});
document.addEventListener("click", async ev => {
  const pe = ev.target.closest("[data-cad-pessoa]"); if(pe){ const f = pe.closest("form"); f.__id.value = pe.dataset.cadPessoa; $("cad-busca-pessoa").value = pe.querySelector("b").textContent; $("cad-pessoas").innerHTML = '<span class="hint">✓ ' + esc(pe.dataset.cadPessoa) + '</span>'; return; }
  const nv = ev.target.closest("[data-cad-novo]"); if(nv){ const id = nv.dataset.cadNovo, c = CAD[id]; await cadCarregar(c); const tu = st.cadTurma || st.turma; if($("dlg").open) $("dlg").close();
    cadForm(id, null, c.porTurma && tu ? {IDTurma: tu, Ordem: String(cadProxOrdem(tu))} : (nv.dataset.curso ? {IDCurso: nv.dataset.curso} : null)); return; }
  const ed = ev.target.closest("[data-cad-editar]"); if(ed){ const id = ed.dataset.cadEditar, c = CAD[id]; await cadCarregar(c); const x = (D[c.t] || []).find(y => String(y[c.k]) === ed.dataset.id);
    if($("dlg").open) $("dlg").close(); if(!x) return alert("Não encontrei este cadastro."); cadForm(id, x); return; }
  const ex = ev.target.closest("[data-cad-excluir]"); if(!ex) return;
  const c = CAD[ex.dataset.cadExcluir]; if(!confirm("Excluir este registro? Não dá para desfazer.")) return;
  const {error} = await sb.from(c.t).delete().eq(c.k, ex.dataset.id); if(error) return alert("Não consegui excluir: " + error.message);
  $("dlg").close(); await cadCarregar(c, true); render(true);
});
document.addEventListener("change", ev => {
  const t = ev.target;
  if(t.dataset.cadTurma){ st.cadTurma = t.value; render(true); return; }
  if(t.dataset.cadF){ st.f["cad_" + t.dataset.cadF] = t.value; render(true); return; }
  if(t.dataset.cadCursoCampo){ const e = t.closest("form").querySelector("[data-cad-edicao-campo]"); if(e) e.innerHTML = cadOpcoesEdicao(t.value, ""); return; }
  if(t.name === "IDTurma" && t.closest("[data-cad-salvar='cad-cronogramas']")){ const f = t.closest("form"); if(f.__id && !f.__id.value) f.__id.value = CAD["cad-cronogramas"].id.sugerir({IDTurma: t.value}); if(f.Ordem && !f.Ordem.value) f.Ordem.value = cadProxOrdem(t.value); }
});
document.addEventListener("submit", async ev => {
  const f = ev.target.closest("[data-cad-salvar]"); if(!f) return; ev.preventDefault();
  const id = f.dataset.cadSalvar, c = CAD[id], chave = f.dataset.id, bt = f.querySelector('[type="submit"]');
  const dados = {};
  for(const el of f.elements){ if(!el.name || el.name === "__id" || el.disabled) continue;
    let v = String(el.value || "").trim(); if(el.dataset && el.dataset.br) v = (m2 => m2 ? m2[3] + "/" + m2[2] + "/" + m2[1] : "")(v.match(/^(\d{4})-(\d{2})-(\d{2})$/));
    dados[el.name] = v === "" ? null : v; }
  if(!chave){
    if(c.id && c.id.auto) dados[c.k] = c.id.auto();
    else if(!c.chaveTurma){ let v = String((f.__id || {}).value || "").trim(); if(c.id && c.id.maiusc) v = v.toUpperCase().replace(/\s+/g, ""); if(!v) return alert("Preencha o código."); dados[c.k] = v;
      if((D[c.t] || []).some(y => String(y[c.k]).toUpperCase() === v.toUpperCase())) return alert("Já existe um registro com o código " + v + "."); }
  }
  bt.disabled = true; bt.textContent = "Salvando…";
  const r = chave ? await sb.from(c.t).update(dados).eq(c.k, chave) : await sb.from(c.t).insert(dados);
  if(r.error){ bt.disabled = false; bt.textContent = "Salvar"; return alert("Não consegui salvar: " + r.error.message.replace(/^VINCULO: /, "")); }
  $("dlg").close(); await cadCarregar(c, true); if(c.t === "cursos" || c.t === "turmas" || c.t === "cora_edicoes"){ delete D[c.t]; } render(true);
});
