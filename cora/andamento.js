/* ---------- Acompanhamento das solicitações (topo do menu, fora dos setores) ----------
   Uma linha por solicitação (matrícula, movimentação, venda parada na central, turma nova ou começando),
   com a trilha de etapas montada pela RPC cora_andamento a partir do que cada integração registra.
   Situações: ok feito · pe pendente no prazo · at atrasado · er erro · sr sem registro (nenhum fluxo registra essa etapa
   para essa origem: não dá para confirmar daqui). Etapas feitas fora do sistema: RPC cora_andamento_marcar.
   Abas por origem: campo "grupo" da RPC (função cora_and_grupo): consultora · site · gratis · mov · turma · outras.
   A lista mostra só o que está em aberto. Concluídas: botão do mês (RPC cora_andamento_concluidas_mes, retrato gravado pelo pg_cron
   cora_andamento_arquivar); na virada do mês saem daqui e ficam só na ficha da matrícula (aba Histórico, RPC cora_andamento_aluno).
   Dois formatos: lista (trilha completa) e quadro por setor (andQuadro): o cartão fica na coluna do setor que precisa agir (AND_SETOR).
   Prazos: tabela cora_andamento_prazos (editável com educacional.configuracoes). Permissão da tela: educacional.solicitacoes
   (quem tem educacional.novos também vê). Sem Novos nem a ficha completa dos alunos, a RPC devolve só o andamento (completo = false). */
const AND = {dias: 30, dados: null, grupo: (() => { try{ return localStorage.getItem("and-vis") === "quadro" ? "" : "consultora"; }catch(_){ return "consultora"; } })(), quem: "", concl: false, mes: null, guia: "", filtros: false, vis: (() => { try{ return localStorage.getItem("and-vis") === "quadro" ? "quadro" : "lista"; }catch(_){ return "lista"; } })(), aberta: "", sit: "", prob: "", curso: "", q: "", abertos: new Set(), mostrar: 60, carregado: 0};
const AND_GRUPO = {consultora: ["Vendas das consultoras", "Vendas feitas pelas consultoras no Pipedrive."], site: ["Site e Hotmart", "Compras feitas direto no site ou na Hotmart, sem consultora."],
  gratis: ["Cursos gratuitos", "Cursos liberados por formulário, cortesias e campanhas."], mov: ["Movimentações", "Transferências, trancamentos, cancelamentos e outros pedidos de quem já é aluno."],
  turma: ["Turmas", "Turmas novas ou que começam em breve."], outras: ["Outras", "Testes e vendas sem origem identificada."]};
/* setor que resolve cada etapa; o que não está aqui é do Educacional */
const AND_SETOR = {venda_central: "comercial", contrato: "financeiro", assinatura: "financeiro", omie: "financeiro", sophia: "financeiro", mov_tarefa: "financeiro", mov_sophia: "financeiro"};
const AND_COL = {comercial: ["Comercial", "comercial", "Vendas paradas: ganho que não virou matrícula"], educacional: ["Educacional", "educacional", "Acesso, e-mails, matrículas e movimentações"], financeiro: ["Financeiro", "financeiro", "Contrato, Omie e Sophia"]};
const AND_TIPO = {matricula: "Matrícula", movimentacao: "Movimentação", venda: "Venda parada", turma: "Turma"};
const AND_SUB = {venda: "venda", liberacao: "liberação do Moodle", manual: "criada à mão", transferencia: "transferência", parada: "parou na central", nova: "nova", comecando: "começa em breve",
  reingresso: "reingresso", nova_assinatura: "nova assinatura", recompra: "recompra do curso", prorrogacao: "renovação do curso"};
const AND_SIT = {er: ["Com erro", "r"], at: ["Atrasada", "a"], pe: ["No prazo", ""], sr: ["Sem confirmação", "c"], ok: ["Concluída", "v"]};
const AND_ICO = {ok: "✓", pe: "·", at: "!", er: "!", sr: "?", na: "–"};
/* onde se resolve cada etapa */
const AND_IR = {sophia: ["../minha/#tarefas", "Abrir minhas tarefas"], moodle: ["#moodle-coortes", "Abrir Moodle › Coortes"], documentacao: ["#documentacao", "Abrir Documentação"], lab: ["#laboratorio", "Abrir Códigos do Laboratório"], docs_email: ["#email-modelos", "Abrir Modelos de e-mail"], contrato: ["../financeiro/contratos/", "Abrir Contratos"],
  central: ["../integracoes/#mapeamento", "Abrir o Mapeamento"], venda_central: ["../integracoes/#mapeamento", "Abrir o Mapeamento"],
  mov_cora: ["#mov-pedidos", "Abrir pedidos de movimentação"], mov_tarefa: ["#mov-pedidos", "Abrir pedidos de movimentação"], mov_sophia: ["#mov-pedidos", "Abrir pedidos de movimentação"],
  turma_produto: ["../integracoes/#mapeamento", "Abrir o Mapeamento"], turma_moodle: ["#moodle-coortes", "Abrir Moodle › Coortes"],
  mov_moodle: ["#moodle-coortes", "Abrir Moodle › Coortes"], bot: ["../integracoes/#mapeamento", "Etiqueta no Mapeamento"], mov_bot: ["../integracoes/#mapeamento", "Etiqueta no Mapeamento"],
  rd: ["../integracoes/#mapeamento", "Tag no Mapeamento"], mov_rd: ["../integracoes/#mapeamento", "Tag no Mapeamento"],
  turma_cronograma: ["#cad-cronogramas", "Abrir Cronogramas"], turma_calendario: ["#cal-importar", "Importar eventos"]};
const andData = v => { if(!v) return ""; const d = new Date(String(v).length === 10 ? v + "T12:00:00" : v); return isNaN(d) ? "" : d.toLocaleDateString("pt-BR", {day: "2-digit", month: "2-digit"}) + (String(v).length > 10 ? " " + d.toLocaleTimeString("pt-BR", {hour: "2-digit", minute: "2-digit"}) : ""); };
const andRel = v => { if(!v) return ""; const d = new Date(String(v).length === 10 ? v + "T12:00:00" : v), h = new Date(); const dia = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()); const dias = Math.round((dia(h) - dia(d)) / 864e5); return dias <= 0 ? "hoje" : dias === 1 ? "ontem" : "há " + dias + " dias"; };
const andPrazo = e => { if(!e.prazo) return ""; const d = new Date(e.prazo), h = (d - Date.now()) / 36e5; if(e.st === "at"){ const a = -h; return a < 48 ? "atrasada " + Math.max(1, Math.round(a)) + " h" : "atrasada " + Math.round(a / 24) + " dias"; } return "prazo " + andData(e.prazo).slice(0, 5); };

async function andCarregar(forcar){
  if(AND.demo){ AND.dados = AND.demo.dados; AND.mes = AND.demo.mes; return; }
  if(AND.dados && !forcar && AND.carregado === AND.dias) return;
  const [{data, error}, mes] = await Promise.all([andRpc("cora_andamento", {p_dias: AND.dias}), andRpc("cora_andamento_concluidas_mes", {p_lista: AND.concl})]); if(error) throw error;
  if(AND.demo) return;   // o treinamento começou enquanto a tela lia os dados
  AND.prz = data.prazos; AND.dados = data; AND.mes = mes.error ? null : mes.data; AND.carregado = AND.dias;
}

TELAS.solicitacoes = async m => {
  if(!nvTem("educacional.solicitacoes")){ m.innerHTML += nvSemPerm("educacional.solicitacoes", "Acompanhamento das solicitações"); return; }
  m.insertAdjacentHTML("beforeend", '<div id="and-raiz"><div class="empty">Juntando o que cada integração registrou…</div></div>');
  await andCarregar();
  andDesenhar(); andAcompanhar();
};

/* cursos de um item: [{n: nome, c: categoria}]. A RPC manda em "cursos"; sem ela, tira do título ou do diagnóstico */
function andCursos(i){
  if(i.cursos) return i.cursos;
  const p = String(i.titulo || "").split(" · "), n = i.tipo === "matricula" ? p[1] : i.tipo === "movimentacao" ? p[2] : i.tipo === "turma" ? p[0] : "";
  return n ? [{n}] : i.tipo === "venda" ? ((i.diag || {}).itens || []).filter(x => x.curso && !x.aluno && !/^EXT\d/.test(x.curso)).map(x => ({n: x.curso})) : [];
}
const andGrupo = i => i.grupo || ({movimentacao: "mov", turma: "turma"}[i.tipo] || "outras");
const andNoGrupo = i => (!AND.grupo || andGrupo(i) === AND.grupo) && (AND.grupo !== "consultora" || !AND.quem || i.quem === AND.quem);
function andSelQuem(base){
  if(AND.grupo !== "consultora") return "";
  const c = new Map(); base.forEach(i => { if(i.quem) c.set(i.quem, (c.get(i.quem) || 0) + 1); }); if(AND.quem && !c.has(AND.quem)) c.set(AND.quem, 0);
  return '<select id="and-quem" aria-label="Consultora"><option value="">Todas as consultoras</option>' + [...c.entries()].sort((a, b) => a[0].localeCompare(b[0], "pt-BR")).map(([n, q]) => '<option value="' + esc(n) + '"' + (n === AND.quem ? ' selected' : '') + '>' + esc(n) + ' (' + q + ')</option>').join("") + '</select>';
}
/* em aberto (padrão) ou concluídas no mês */
const andAbertas = () => (AND.dados.itens || []).filter(i => i.situacao !== "ok");
function andItens(){
  const ab = andAbertas(); if(!AND.concl) return ab;
  const k = i => i.tipo + ":" + i.ref, r = new Set(ab.map(k));
  return ((AND.mes || {}).itens || []).filter(i => !r.has(k(i))).map(i => Object.assign({}, i, {situacao: "ok"}));
}
const andMesNome = () => new Date().toLocaleDateString("pt-BR", {month: "long"});
const andNoCurso = i => !AND.curso || andCursos(i).some(c => c.n === AND.curso);
function andSelCurso(base){
  const cont = new Map();
  base.forEach(i => new Map(andCursos(i).map(c => [c.n, c])).forEach((c, n) => { const x = cont.get(n) || {g: c.c || "", n: 0}; x.n++; cont.set(n, x); }));
  if(AND.curso && !cont.has(AND.curso)) cont.set(AND.curso, {g: "", n: 0});
  const op = ([n, x]) => '<option value="' + esc(n) + '"' + (n === AND.curso ? ' selected' : '') + '>' + esc(n) + ' (' + x.n + ')</option>';
  const l = [...cont.entries()].sort((a, b) => a[0].localeCompare(b[0], "pt-BR")), gs = [...new Set(l.map(x => x[1].g))].filter(Boolean).sort((a, b) => a.localeCompare(b, "pt-BR"));
  return '<select id="and-curso" class="and-curso" aria-label="Curso"><option value="">Todos os cursos</option>' + l.filter(x => !x[1].g).map(op).join("")
    + gs.map(g => '<optgroup label="' + esc(g) + '">' + l.filter(x => x[1].g === g).map(op).join("") + '</optgroup>').join("") + '</select>';
}
function andFiltrados(){
  const q = AND.q.trim().toLowerCase();
  return andItens().filter(i => andNoGrupo(i) && andNoCurso(i) && (!AND.sit || i.situacao === AND.sit) && (!AND.prob || andProblemas(i).some(p => p[0] === AND.prob))
    && (!q || (i.titulo + " " + (i.quem || "") + " " + (i.via || "") + " " + (i.ref || "")).toLowerCase().includes(q)))
    .sort((a, b) => (AND_ORD[a.situacao] - AND_ORD[b.situacao]) || String(b.quando || "").slice(0, 10).localeCompare(String(a.quando || "").slice(0, 10)) || String(b.quando || "").localeCompare(String(a.quando || "")));
}
const AND_ORD = {er: 0, at: 1, pe: 2, sr: 3, ok: 4};
/* ---- tipo de problema: cada etapa pendente vira "Etapa · situação"; erros da central viram o motivo ---- */
const AND_ERRO = {REVISAO_REINGRESSO: "aluno já teve matrícula no curso (reingresso)", REVISAO_ACESSO_ATIVO_EXISTENTE: "aluno já tem acesso ativo (renovação?)",
  REVISAO_SEM_CONTRATO: "matrícula sem contrato", REVISAO_MATRICULAS: "matrícula precisa de revisão", PENDENCIA_PRAZO_CURSO: "curso sem prazo de acesso", PENDENCIA_PRAZO: "prazo de acesso inválido",
  PENDENCIA_PRAZO_COMBO: "combo sem prazo", REVISAO_PRAZO_LINHAS_COMBO: "prazos diferentes no combo", REVISAO_TITULO_AMBIGUO: "título em mais de uma linha do Mapeamento",
  NEGOCIO_DUPLICADO: "outro ganho do mesmo produto em 180 dias", VALOR_ZERADO: "ganho com valor zero",
  PENDENCIA_TITULO_NAO_MAPEADO: "produto sem linha no Mapeamento", REVISAO_CPF_DUPLICADO: "CPF duplicado", PENDENCIA_DADOS_OBRIGATORIOS: "faltam dados da pessoa no Pipedrive",
  PENDENCIA_CPF_INVALIDO: "CPF inválido no Pipedrive", ERRO_APPSHEET: "falha técnica (AppSheet)", ERRO_ALUNO_NAO_CONFIRMADO: "falha técnica (AppSheet)", ERRO_APPSHEET_GRAVACAO: "falha técnica (AppSheet)", ERRO_TECNICO: "falha técnica"};
const AND_STN = {er: "erro", at: "atrasado", pe: "pendente", sr: "sem confirmação"};
function andErroChave(status, dg){
  if(status === "REVISAO_MATRICULAS" && dg && dg.itens){ const x = dg.itens.find(i => i.pede_acao); if(x && /acesso ativo/.test(x.situacao || "")) return "REVISAO_ACESSO_ATIVO_EXISTENTE"; if(x && /já teve matrícula/.test(x.situacao || "")) return "REVISAO_REINGRESSO"; if(x && /sem contrato/.test(x.situacao || "")) return "REVISAO_SEM_CONTRATO"; }
  if(/^ERRO_APPSHEET|^ERRO_ALUNO_NAO_CONFIRMADO/.test(status || "")) return "ERRO_APPSHEET";
  return status || "OUTRO";
}
/* problemas de um item: [[chave, rótulo, grupo]] */
function andProblemas(i){
  const out = [];
  (i.etapas || []).forEach(e => {
    if(e.st === "ok") return;
    if(e.k === "venda_central" || e.k === "central"){
      const st = e.k === "central" ? (i.central_diag || {}).status : i.status_erro, ch = andErroChave(st, e.k === "central" ? i.central_diag : i.diag);
      out.push(["erro:" + ch, AND_ERRO[ch] || String(st || "outro").toLowerCase().replace(/_/g, " "), "Central de vendas"]);
    } else out.push([e.k + ":" + e.st, e.n + " · " + (AND_STN[e.st] || e.st), e.n]);
  });
  return out;
}

const andProbNome = (l, k) => { for(const i of l) for(const p of andProblemas(i)) if(p[0] === k) return p[1]; return "Problema"; };
function andSelProb(base){
  const cont = new Map();
  base.filter(i => !AND.sit || i.situacao === AND.sit).forEach(i => { const vistos = new Set(); andProblemas(i).forEach(([k, t, g]) => { if(vistos.has(k)) return; vistos.add(k); const c = cont.get(k) || {t, g, n: 0}; c.n++; cont.set(k, c); }); });
  if(AND.prob && !cont.has(AND.prob)) cont.set(AND.prob, {t: "(nenhum agora)", g: "", n: 0});
  const grupos = {}; [...cont.entries()].forEach(([k, c]) => { (grupos[c.g] = grupos[c.g] || []).push([k, c]); });
  const ordemG = g => g === "Central de vendas" ? 0 : 1;
  return '<select id="and-prob" aria-label="Tipo de problema"><option value="">Todos os problemas</option>'
    + Object.keys(grupos).sort((a, b) => ordemG(a) - ordemG(b) || a.localeCompare(b)).map(g => '<optgroup label="' + esc(g || "Outros") + '">'
      + grupos[g].sort((a, b) => b[1].n - a[1].n).map(([k, c]) => '<option value="' + esc(k) + '"' + (k === AND.prob ? ' selected' : '') + '>' + esc(c.g === "Central de vendas" ? c.t : c.t.replace(c.g + " · ", "")) + ' (' + c.n + ')</option>').join("") + '</optgroup>').join("")
    + '</select>';
}
function andDesenhar(){
  const r = $("and-raiz"); if(!r) return;
  const aviso = AND.demo ? '<p class="and-demo"><b>Treinamento</b> Alunos de exemplo: nada aqui é de verdade nem fica gravado.</p>' : '';
  if(AND.guia){ r.innerHTML = aviso + andGuia(); return; }
  const itens = andItens(), todos = itens.filter(i => andNoGrupo(i) && andNoCurso(i));
  const quadro = AND.vis === "quadro" && !AND.concl, base = itens.filter(andNoGrupo);
  const lista = andFiltrados(), ct = (AND.mes || {}).contagem, nConcl = ct ? AND.grupo ? ct[AND.grupo] || 0 : Object.values(ct).reduce((a, b) => a + b, 0) : "";
  // origem: um número só (em aberto); vermelho quando há erro ou atraso
  const ab = AND.concl ? [] : itens, conta = v => AND.concl ? (ct ? v ? ct[v] || 0 : Object.values(ct).reduce((a, b) => a + b, 0) : "") : ab.filter(i => !v || andGrupo(i) === v).length;
  const aba = v => { const q = conta(v), p = ab.filter(i => (!v || andGrupo(i) === v) && (i.situacao === "er" || i.situacao === "at")).length;
    return v === "outras" && !q && AND.grupo !== v ? "" : '<button type="button" data-and-grupo="' + v + '" aria-pressed="' + (AND.grupo === v) + '" title="' + esc((v ? AND_GRUPO[v][1] : "De todas as origens.") + (p ? " " + p + " com erro ou " + (p === 1 ? "atrasada" : "atrasadas") + "." : "")) + '">' + esc(v ? AND_GRUPO[v][0] : "Todas") + ' <i class="' + (p ? "p" : "") + '">' + q + '</i></button>'; };
  // situação: "em aberto" soma as outras; concluídas do mês ficam no fim
  const sit = (s, txt, q, dica) => '<button type="button" class="and-s ' + s + '" data-and-sit="' + s + '" aria-pressed="' + (!AND.concl && AND.sit === s) + '" title="' + dica + '">' + txt + ' <b>' + q + '</b></button>';
  const abertas = AND.concl ? andAbertas().filter(i => andNoGrupo(i) && andNoCurso(i)) : todos, n = s => abertas.filter(i => i.situacao === s).length;
  // filtros guardados no painel: quantos estão valendo e as etiquetas para tirar um a um
  const prob = AND.prob ? andProbNome(itens, AND.prob) : "", etq = [AND.curso ? ["curso", AND.curso] : 0, AND.prob && !AND.concl ? ["prob", prob] : 0, AND.dias !== 30 && !AND.concl ? ["dias", "Últimos " + AND.dias + " dias"] : 0].filter(Boolean);
  const campo = (t, h) => h ? '<label><span>' + t + '</span>' + h + '</label>' : '';
  r.innerHTML = aviso + '<div class="and-cima">'
    + (AND.concl ? '<span></span>' : '<div class="and-vis" role="group" aria-label="Formato">' + [["lista", "Lista", "note"], ["quadro", "Quadro por setor", "grid"]].map(([v, t, ic]) => '<button type="button" data-and-vis="' + v + '" aria-pressed="' + (AND.vis === v) + '">' + P.icon(ic) + t + '</button>').join("") + '</div>')
    + '<div class="and-ajuda"><button type="button" data-and-guia="' + (["mov", "turma", "gratis", "site"].includes(AND.grupo) ? AND.grupo : "pos") + '">' + P.icon("book") + 'Como funciona</button>'
    + '<details class="and-menu"><summary>Mais opções</summary><div>'
    + '<button type="button" data-and-atualizar="1">' + P.icon("activity") + '<span>Atualizar<small>Lê tudo de novo agora</small></span></button>'
    + (AND.dados.pode_marcar && !AND.concl ? '<button type="button" data-and-verif-todos="1">' + P.icon("busca") + '<span>Conferir o que está sem confirmação<small>Procura no Moodle, no Gmail e no BotConversa</small></span></button>' : '')
    + '<button type="button" data-and-csv="1">' + P.icon("baixar") + '<span>Baixar planilha<small>Só o que está na tela, em CSV</small></span></button>'
    + (AND.dados.pode_prazos ? '<button type="button" data-and-prazos="1">' + P.icon("clock") + '<span>Mudar os prazos<small>Quando cada etapa vira atrasada</small></span></button>' : '')
    + '</div></details></div></div>'
    + '<div class="and-abas" role="group" aria-label="Origem">' + aba("") + Object.keys(AND_GRUPO).map(aba).join("") + '</div>'
    + '<div class="and-sits" role="group" aria-label="Situação">' + sit("", "Em aberto", abertas.length, "Tudo o que ainda não terminou")
      + sit("er", "Com erro", n("er"), "Uma integração recusou ou deu erro") + sit("at", "Atrasadas", n("at"), "Passou do prazo de alguma etapa") + sit("pe", "No prazo", n("pe"), "Há etapas pendentes, ainda no prazo")
      + (n("sr") || AND.sit === "sr" ? sit("sr", "Sem confirmação", n("sr"), "O Cora não conseguiu confirmar alguma etapa sozinho") : '')
      + '<button type="button" class="and-s ok and-concl" data-and-concl="1" aria-pressed="' + AND.concl + '" title="Na virada do mês saem daqui e ficam na ficha do aluno, em Histórico">Concluídas em ' + esc(andMesNome()) + ' <b>' + nConcl + '</b></button></div>'
    + '<div class="and-bar"><input id="and-q" type="search" aria-label="Buscar" placeholder="Buscar aluno, curso ou turma" value="' + esc(AND.q) + '">'
    + andSelQuem(itens.filter(i => andGrupo(i) === "consultora" && andNoCurso(i)))
    + '<button type="button" class="btn" data-and-filtros="1" aria-expanded="' + AND.filtros + '">' + 'Filtros' + (etq.length ? ' <i>' + etq.length + '</i>' : '') + '</button></div>'
    + (AND.filtros ? '<div class="and-filtros">' + campo("Curso", andSelCurso(base)) + (AND.concl ? '' : campo("Problema", andSelProb(todos))
      + campo("Período", '<select id="and-dias">' + [7, 15, 30, 60, 90].map(d => '<option value="' + d + '"' + (d === AND.dias ? ' selected' : '') + '>Últimos ' + d + ' dias</option>').join("") + '</select>')) + '</div>' : '')
    + (etq.length || AND.q || AND.quem && AND.grupo === "consultora" ? '<p class="and-etq"><span>' + lista.length + (lista.length === 1 ? ' encontrada' : ' encontradas') + '</span>' + etq.map(([k, t]) => '<button type="button" data-and-tira="' + k + '" aria-label="Tirar o filtro ' + esc(t) + '">' + esc(t) + ' ×</button>').join("") + '<button type="button" class="lnk and-lnk" data-and-limpar="1">Limpar tudo</button></p>' : '')
    + (AND.concl ? '<p class="hint">Na virada do mês, as concluídas saem daqui e ficam na ficha do aluno, em Histórico.</p>' : '')
    + (lista.length && quadro ? andQuadro(lista) : lista.length ? '<div class="and-lista">' + lista.slice(0, AND.mostrar).map(andItem).join("") + '</div>'
        + (lista.length > AND.mostrar ? '<p class="and-mais-wrap"><button type="button" class="btn" data-and-mais="1">Mostrar mais ' + Math.min(60, lista.length - AND.mostrar) + ' de ' + (lista.length - AND.mostrar) + '</button></p>' : '')
      : '<div class="empty">' + (AND.sit || AND.q || AND.prob || AND.curso || AND.quem ? 'Nada por aqui com esses filtros.' : AND.concl ? 'Nenhuma concluída neste mês ainda.' : 'Tudo em dia: nada em aberto aqui.') + '</div>')
    + (quadro ? '<p class="hint">O cartão fica na coluna do setor que precisa agir e sai dela quando a etapa é resolvida. Lido em ' + andData(AND.dados.gerado) + '.</p>' : '<p class="hint and-leg"><span class="and-e ok"><i class="and-b">✓</i></span> feito · <span class="and-e pe"><i class="and-b">·</i></span> pendente, no prazo · <span class="and-e at"><i class="and-b">!</i></span> atrasado · <span class="and-e er"><i class="and-b">!</i></span> erro · <span class="and-e sr"><i class="and-b">?</i></span> sem registro: nenhum fluxo registra essa etapa para essa origem, então não dá para confirmar daqui. Lido em ' + andData(AND.dados.gerado) + '.</p>');
  if(AND.aberta && $("dlg") && $("dlg").open && $("dlg").querySelector(".and-fic")) andFicha(AND.aberta); else AND.aberta = "";
  const q = $("and-q"); if(q) q.addEventListener("input", () => { clearTimeout(andDesenhar.t); andDesenhar.t = setTimeout(() => { AND.q = q.value; AND.mostrar = 60; const pos = q.selectionStart; andDesenhar(); const q2 = $("and-q"); if(q2){ q2.focus(); try{ q2.setSelectionRange(pos, pos); }catch(_){} } }, 250); });
  const qm = $("and-quem"); if(qm) qm.addEventListener("change", () => { AND.quem = qm.value; AND.mostrar = 60; andDesenhar(); });
  const cs = $("and-curso"); if(cs) cs.addEventListener("change", () => { AND.curso = cs.value; AND.mostrar = 60; andDesenhar(); });
  const pb = $("and-prob"); if(pb) pb.addEventListener("change", () => { AND.prob = pb.value; AND.mostrar = 60; andDesenhar(); });
  const d = $("and-dias"); if(d) d.addEventListener("change", async () => { AND.dias = +d.value; const el = r.querySelector(".and-lista, .and-quadro"); if(el) el.style.opacity = .5; try{ await andCarregar(true); }catch(e){ toastPd("Não consegui ler: " + (e.message || e)); } andDesenhar(); });
}

/* ---------- quadro por setor ----------
   Etapa que pede ação: erro, atrasada ou sem confirmação; pendente no prazo só quando é manual (as automáticas andam sozinhas).
   Parada nos dois setores: aparece nas duas colunas, cada cartão só com o que é daquele setor. */
const AND_MANUAL = /^(sophia|mov_sophia|mov_tarefa|turma_.+)$/;
const andPedeAcao = (i, e) => ["er", "at", "sr"].includes(e.st) ? !/conferindo|enviando/.test(e.msg || "") : e.st === "pe" && (AND_MANUAL.test(e.k) || e.k === "moodle" && (/à mão|aluno que voltou/.test(e.msg || "") || /CORTESIA/.test(i.via || "")));
/* venda parada: o Educacional e a gestão comercial tratam todas; a consultora, só as dela (cora_venda_pode) */
const andPodeVenda = neg => !!AND.dados.pode_marcar || (AND.dados.pode_vendas || []).includes(String(neg));
const andPode = i => i.tipo === "venda" ? andPodeVenda(i.ref) : AND.dados.pode_marcar;
const andSetorDe = e => AND_SETOR[e.k] || "educacional";
function andMotivo(i, e){
  if(e.k === "venda_central" || e.k === "central") return AND_ERRO[andErroChave(e.k === "central" ? (i.central_diag || {}).status : i.status_erro, e.k === "central" ? i.central_diag : i.diag)] || e.msg || "";
  return e.msg || (e.st === "sr" ? "sem confirmação" : "");
}
/* ficha do aluno: matrícula e movimentação (a venda parada ainda não tem aluno certo) */
const andFichaAluno = (i, curto) => i.aluno && i.tipo !== "venda" && P.temAba(EU.permissoes, "educacional.alunos", "alunos") ? '<a class="btn and-fa" href="' + (AND.demo ? "#solicitacoes" : "#aluno/" + encodeURIComponent(i.aluno)) + '">' + P.icon("user") + (curto ? 'Ficha' : 'Abrir a ficha do aluno') + '</a>' : '';
function andCartao(i, setor){
  const k = i.tipo + ":" + i.ref, acao = (i.etapas || []).filter(e => andPedeAcao(i, e)), meus = acao.filter(e => andSetorDe(e) === setor), outro = [...new Set(acao.map(andSetorDe))].filter(s => s !== setor).map(s => AND_COL[s][0]).join(" e no ");
  const p = String(i.titulo || "").split(" · "), sit = meus.some(e => e.st === "er") ? "er" : meus.some(e => e.st === "at") ? "at" : meus.some(e => e.st === "sr") ? "sr" : "pe";
  const mao = AND.dados.pode_marcar && meus.length === 1 && ["sophia", "mov_sophia"].includes(meus[0].k) ? meus[0].k : "";
  return '<article class="and-cd ' + sit + '" data-and-k="' + esc(k) + '">'
    + '<div class="and-cd-t"><span class="and-tipo">' + esc(i.tipo === "matricula" ? AND_GRUPO[andGrupo(i)][0] : AND_TIPO[i.tipo] || i.tipo) + '</span><span class="pill ' + AND_SIT[sit][1] + '">' + esc(sit === "pe" ? "No prazo" : AND_SIT[sit][0]) + '</span></div>'
    + '<b class="and-cd-n">' + esc(i.tipo === "venda" ? i.titulo : p[0]) + '</b>' + (i.tipo !== "venda" && p.length > 1 ? '<small class="and-cd-c">' + esc(p.slice(1).join(" · ")) + '</small>' : '')
    + '<ul>' + meus.map(e => '<li class="and-e ' + e.st + '"><i class="and-b" aria-hidden="true">' + (AND_ICO[e.st] || "·") + '</i><div><b>' + esc(e.n) + '</b><small>' + esc([andMotivo(i, e), e.prazo ? andPrazo(e) : ""].filter(Boolean).join(" · ")) + '</small></div></li>').join("") + '</ul>'
    + (outro ? '<p class="and-cd-o">Também parada no ' + esc(outro) + '</p>' : '')
    + '<div class="and-cd-r"><small>' + esc([i.quem ? (i.tipo === "movimentacao" ? "por " : "venda de ") + i.quem : "", andRel(i.quando)].filter(Boolean).join(" · ")) + '</small><div>' + andFichaAluno(i, true)
    + (mao ? '<button type="button" class="btn" data-and-marcar="' + mao + '">' + P.icon("check") + (mao === "sophia" ? 'Cadastrado' : 'Lançado') + '</button>' : '')
    + '<button type="button" class="btn" data-and-ficha="' + esc(k) + '">' + (andPode(i) ? 'Resolver' : 'Ver o que falta') + '</button></div></div></article>';
}
function andQuadro(lista){
  const meu = AND.demo ? AND.demo.setor : EU && EU.setor, ordem = Object.keys(AND_COL).sort((a, b) => (b === meu) - (a === meu));   // a coluna da pessoa vem primeiro
  const acoes = i => (i.etapas || []).filter(e => andPedeAcao(i, e)), sozinhas = lista.filter(i => !acoes(i).length).length;
  const peso = (i, s) => Math.min(...acoes(i).filter(e => andSetorDe(e) === s).map(e => AND_ORD[e.st]));
  return '<div class="and-quadro">' + ordem.map(s => { const c = AND_COL[s], l = lista.filter(i => acoes(i).some(e => andSetorDe(e) === s)).sort((a, b) => peso(a, s) - peso(b, s) || String(a.quando || "").localeCompare(String(b.quando || "")));
      return '<section class="and-col ' + s + '" aria-label="' + c[0] + '"><header>' + P.icon(c[1]) + '<div><h2>' + c[0] + '</h2><small>' + c[2] + '</small></div><b>' + l.length + '</b></header>'
        + (l.length ? '<div class="and-col-c">' + l.slice(0, AND.mostrar).map(i => andCartao(i, s)).join("") + '</div>' + (l.length > AND.mostrar ? '<button type="button" class="btn" data-and-mais="1">Mostrar mais ' + (l.length - AND.mostrar) + '</button>' : '') : '<div class="and-col-v">Nada parado aqui.</div>') + '</section>'; }).join("") + '</div>'
    + (sozinhas ? '<p class="hint">' + (sozinhas === 1 ? '1 solicitação está andando sozinha' : sozinhas + ' solicitações estão andando sozinhas') + ', dentro do prazo, e não ' + (sozinhas === 1 ? 'precisa' : 'precisam') + ' de ninguém agora. <button type="button" class="lnk and-lnk" data-and-vis="lista">Ver na lista</button></p>' : '');
}
/* solicitação aberta por cima do quadro, com a trilha e os botões da lista */
function andFicha(k){
  const i = andItens().find(x => x.tipo + ":" + x.ref === k), dlg = $("dlg");
  if(!i){ AND.aberta = ""; if(dlg.open && dlg.querySelector(".and-fic")) dlg.close(); return; }
  AND.aberta = k; AND.abertos.add(k);
  dlg.innerHTML = '<div class="dlg pd-ficha and-fic"><div class="pd-cab"><div><h2>' + (andPode(i) ? 'Resolver a solicitação' : 'O que falta') + '</h2></div><button class="pd-x" type="button" data-fechar="1" aria-label="Fechar">×</button></div>' + andItem(i)
    + '<div class="and-fic-r">' + andFichaAluno(i) + '<button type="button" class="btn" data-and-guia="' + andGuiaDe(i) + '">' + P.icon("book") + 'Como funciona este processo</button></div></div>';
  if(AND.demo){ dlg.classList.add("and-treino"); if(!dlg.open) dlg.show(); return; }   // sem modal: o cartão do tour fica por cima
  if(!dlg.open) dlg.showModal();
}

function andItem(i){
  const k = i.tipo + ":" + i.ref, aberto = AND.abertos.has(k), sit = AND_SIT[i.situacao] || ["", ""];
  const sub = [];
  if(i.tipo === "matricula"){ sub.push((i.vez > 1 ? "Voltou em " : "Entrou em ") + andData(i.quando).slice(0, 5) + " (" + andRel(i.quando) + ")"); if(i.vez > 1) sub.push(i.vez + "ª vez no curso"); if(i.vez > 1 && i.acesso_ate) sub.push("acesso até " + andData(i.acesso_ate).slice(0, 5) + "/" + String(i.acesso_ate).slice(0, 4)); if(i.via) sub.push(i.via.replace(/^Integração /, "")); if(i.quem) sub.push("venda de " + i.quem); if(i.status_matricula && i.status_matricula !== "Ativa") sub.push("matrícula " + i.status_matricula); }
  else if(i.tipo === "movimentacao"){ sub.push("Registrada em " + andData(i.quando) + (i.quem ? " por " + i.quem : "")); if(i.a_pedido) sub.push("a pedido do aluno"); if(i.situacao_pedido) sub.push("pedido " + String(i.situacao_pedido).toLowerCase()); }
  else if(i.tipo === "venda"){ sub.push("Desde " + andData(i.quando) + " (" + andRel(i.quando) + ")"); if(i.quem) sub.push("venda de " + i.quem); }
  else if(i.tipo === "turma"){ if(i.inicio) sub.push("começa em " + andData(i.inicio).slice(0, 5)); else sub.push("sem data de início"); }
  const tit = i.aluno && i.tipo !== "venda" && P.temAba(EU.permissoes, "educacional.alunos", "alunos") ? '<a href="#aluno/' + encodeURIComponent(i.aluno) + '">' + esc(i.titulo) + '</a>' : i.tipo === "turma" && P.temAlgo(EU.permissoes, "educacional.cora") ? '<a href="#turma/' + encodeURIComponent(i.ref) + '">' + esc(i.titulo) + '</a>' : esc(i.titulo);
  const etapas = i.etapas || [];
  const falta = etapas.filter(e => e.st !== "ok");
  return '<article class="and-it ' + i.situacao + '" data-and-k="' + esc(k) + '">'
    + '<div class="and-top"><span class="and-tipo">' + esc(AND_TIPO[i.tipo] || i.tipo) + (AND_SUB[i.sub] ? ' · ' + esc(AND_SUB[i.sub]) : i.tipo === "movimentacao" && i.sub ? ' · ' + esc(String(i.sub).toLowerCase()) : '') + '</span>'
    + '<span class="pill ' + sit[1] + ' and-st">' + esc(sit[0]) + '</span>'
    + '<div class="and-tit"><b>' + tit + '</b><small>' + esc(sub.join(" · ")) + '</small></div></div>'
    + '<ol class="and-trilha">' + etapas.map(e => '<li class="and-e ' + e.st + '" title="' + esc(e.n + (e.msg ? ": " + e.msg : "")) + '"><i class="and-b" aria-hidden="true">' + (AND_ICO[e.st] || "·") + '</i><span>' + esc(e.n) + '</span><small>'
        + esc(e.st === "ok" ? (e.mao ? "feito à mão" : (e.k === "matricula" ? andData(e.em).slice(0, 5) : andData(e.em)) || "feito") : e.st === "at" ? andPrazo(e) : e.st === "pe" ? (e.msg && e.msg.length < 28 ? e.msg : andPrazo(e) || "pendente") : e.st === "sr" ? (/conferindo/.test(e.msg || "") ? "conferindo…" : "sem registro") : e.st === "er" && (e.k === "central" || e.k === "venda_central") ? (AND_ERRO[andErroChave(e.k === "central" ? (i.central_diag || {}).status : i.status_erro, e.k === "central" ? i.central_diag : i.diag)] || "erro")
        : e.st === "er" ? (e.msg && e.msg.length < 34 ? e.msg : "erro") : (e.msg || "")) + '</small></li>').join("") + '</ol>'
    + (falta.length || etapas.some(e => e.mao) ? '<button type="button" class="and-mais" data-and-abrir="' + esc(k) + '" aria-expanded="' + aberto + '">' + (aberto ? "Fechar" : falta.length ? "Ver o que falta (" + falta.length + ")" : "Ver detalhes") + ' ›</button>' : '')
    + (aberto ? andDetalhe(i) : '')
    + '</article>';
}

/* Diagnóstico de um erro da central: o que aconteceu, o que fazer, onde, e as matrículas que já existem */
function andDiag(dg, i, central){
  if(!dg) return "";
  const neg = central ? dg.neg : (i.tipo === "venda" ? i.ref : null), link = central ? dg.link : i.link;
  const rp = i.reprocesso, emFila = rp && (rp.status === "pendente" || rp.status === "processando");
  const itens = (dg.itens || []).map(x => '<li class="' + (x.pede_acao ? "and-dg-ac" : "") + '"><b>' + esc(x.curso || "") + (x.turma ? ' · ' + esc(x.turma) : '') + '</b> — ' + esc(x.situacao || "")
    + (x.aluno ? ' <a href="#aluno/' + encodeURIComponent(x.aluno) + '">abrir</a>' : '')
    + (x.existentes && x.existentes.length ? '<div class="and-dg-ex">Matrículas que o aluno já tem neste curso: ' + x.existentes.map(m => '<span><b>' + esc(m.turma || "") + '</b> · ' + esc(m.status || "") + (m.entrada ? ' · desde ' + esc(andData(m.entrada).slice(0, 5)) : '') + (m.fim ? ' · acesso até ' + esc(andData(m.fim).slice(0, 5)) : '') + '</span>').join("") + '</div>' : '')
    + '</li>').join("");
  return '<div class="and-dg"><p><b>O que aconteceu:</b> ' + esc(dg.o_que || "") + '</p>'
    + (itens ? '<ul>' + itens + '</ul>' : '')
    + '<p><b>Como resolver:</b> ' + esc(dg.como || "") + '</p>'
    + (!central && !AND.dados.pode_marcar ? '<p class="hint">Se a correção for na matrícula ou no cadastro do aluno, peça ao Educacional. Depois, volte aqui e conclua.</p>' : '')
    + (central && dg.notas || (!central && i.notas) ? '<p class="and-dg-notas"><b>Anotações:</b> ' + esc(central ? dg.notas : i.notas) + '</p>' : '')
    + (rp ? '<p class="hint">Reprocessamento ' + (emFila ? 'na fila (roda em até 2 minutos)' : rp.status === "feito" ? 'enviado em ' + esc(andData(rp.em)) + ' — se o erro continuar aqui, a central ainda acha o mesmo problema' : 'com erro: ' + esc(rp.erro || "")) + '</p>' : '')
    + '<div class="and-acs">'
    + (dg.acoes || []).map(a => '<a class="btn" href="' + esc(a.href) + '">' + esc(a.t) + '</a>').join("")
    + ((central ? dg.status : i.status_erro) === "REVISAO_CPF_DUPLICADO" && typeof mescPode === "function" && mescPode() && !AND.demo && (dg.itens || []).filter(x => x.aluno).length > 1 ? '<button type="button" class="btn primary" data-mesc-volta="solicitacoes" data-mesc-ids="' + esc([...new Set(dg.itens.map(x => x.aluno).filter(Boolean))].join(",")) + '">Comparar e mesclar</button>' : '')
    + (link ? '<a class="btn" href="' + esc(link) + '" target="_blank" rel="noopener">Abrir no Pipedrive</a>' : '')
    + (andPodeVenda(neg) && dg.pode_reprocessar && neg ? '<button type="button" class="btn" data-and-reproc="' + esc(neg) + '"' + (emFila ? ' disabled' : '') + '>' + P.icon("activity") + 'Reprocessar a venda</button>' : '')
    + (neg && andPodeVenda(neg) ? '<button type="button" class="btn" data-and-resolver="' + esc(neg) + '">' + P.icon("check") + 'Marcar como resolvido</button>' : '')
    + '</div></div>';
}

function andDetalhe(i){
  const pode = AND.dados.pode_marcar && i.tipo !== "venda";
  const verificavel = e => !(i.vez > 1 && e.k === "moodle") && ((i.tipo === "matricula" && ["moodle", "email", "bot"].includes(e.k)) || (i.tipo === "movimentacao" && e.k === "mov_moodle")) && ["sr", "pe", "at"].includes(e.st);
  const linha = e => {
    if(e.k === "venda_central") return '<div class="and-p er"><div><b>' + esc(e.n) + '</b></div></div>' + andDiag(i.diag, i, false);
    if(e.k === "central") return '<div class="and-p er"><div><b>Central de vendas</b></div></div>' + andDiag(i.central_diag, i, true);
    const ir = AND.dados.completo === false ? null : i.vez > 1 && e.k === "moodle" && i.aluno ? ["#aluno/" + encodeURIComponent(i.aluno), "Estender o acesso na ficha"] : AND_IR[e.k];
    const conferindo = /conferindo/.test(e.msg || "");
    return '<div class="and-p ' + e.st + '"><div><b>' + esc(e.n) + '</b>' + (e.msg ? ' · ' + esc(e.msg) : '')
      + (e.st === "at" || e.st === "pe" ? (e.prazo ? ' <span class="and-pz">(' + esc(andPrazo(e)) + ')</span>' : '') : '')
      + (e.st === "sr" && !conferindo && pode ? '<small>Nenhuma automação registra essa etapa para essa origem. Clique em Verificar para o Cora Wainer conferir ' + ({moodle: "no Moodle", mov_moodle: "no Moodle", email: "no Gmail do Educacional", bot: "no BotConversa Disparos"}[e.k] || "") + ', ou marque como feito.</small>' : '') + '</div>'
      + '<div class="and-acs">'
      + (pode && verificavel(e) ? '<button type="button" class="btn" data-and-verif="' + esc(e.k) + '"' + (conferindo ? ' disabled' : '') + '>' + P.icon("busca") + (conferindo ? 'Conferindo…' : 'Verificar') + '</button>' : '')
      + (pode && i.tipo === "matricula" && e.k === "email" && !/enviando/.test(e.msg || "") ? '<button type="button" class="btn" data-and-email="1">' + P.icon("mail") + 'Enviar e-mail de boas-vindas</button>' : '')
      + (ir ? '<a class="btn" href="' + ir[0] + '">' + esc(ir[1]) + '</a>' : '')
      + (pode && e.k !== "matricula" && e.k !== "mov_registro" && e.k !== "turma" ? '<button type="button" class="btn" data-and-marcar="' + esc(e.k) + '">' + P.icon("check") + 'Marcar como feito</button>' : '') + '</div></div>';
  };
  const falta = (i.etapas || []).filter(e => e.st !== "ok"), mao = (i.etapas || []).filter(e => e.mao);
  const conferidos = (i.etapas || []).filter(e => e.st === "ok" && !e.mao && /conferido em/.test(e.msg || ""));
  return '<div class="and-det">'
    + (AND.aberta ? '' : '<div class="and-fic-r">' + andFichaAluno(i) + '<button type="button" class="btn" data-and-guia="' + andGuiaDe(i) + '">' + P.icon("book") + 'Como funciona este processo</button></div>')
    + (falta.length ? '<h4>O que falta</h4><div class="and-pend">' + falta.map(linha).join("") + '</div>' : '')
    + (conferidos.length ? '<h4>Conferido</h4><div class="and-pend">' + conferidos.map(e => '<div class="and-p ok"><div><b>' + esc(e.n) + '</b> · ' + esc(e.msg || "") + '</div></div>').join("") + '</div>' : '')
    + (mao.length ? '<h4>Feito à mão</h4><div class="and-pend">' + mao.map(e => '<div class="and-p ok"><div><b>' + esc(e.n) + '</b> · ' + esc(e.msg || "") + ' · ' + esc(andData(e.em)) + '</div>'
        + (pode ? '<div class="and-acs"><button type="button" class="btn" data-and-desfazer="' + esc(e.k) + '">Desfazer</button></div>' : '') + '</div>').join("") + '</div>' : '')
    + (AND.dados.completo === false ? '' : i.tipo === "matricula" ? '<p class="hint">Matrícula ' + esc(i.ref) + (i.via ? ' · origem: ' + esc(i.via) : '') + '</p>' : i.tipo === "movimentacao" ? '<p class="hint">Pedido ' + esc(i.ref) + ' · matrícula ' + esc(i.matricula || "") + '</p>' : i.tipo === "venda" ? '<p class="hint">Código do erro: ' + esc(i.status_erro || "") + (i.ref ? ' · negócio ' + esc(i.ref) : '') + '</p>' : '')
    + '</div>';
}

/* Verificar no Moodle/Gmail: uma matrícula (botão da etapa) ou todas sem confirmação (barra) */
async function andVerificar(refs){
  const {data, error} = await andRpc("cora_andamento_verificar", {p_refs: refs, p_dias: AND.dias});
  if(error){ toastPd("Não consegui pedir a conferência: " + (error.message || error)); return; }
  const partesN = [data.moodle ? data.moodle + " no Moodle" : "", data.email ? data.email + " no Gmail" : "", data.bot ? data.bot + " no BotConversa" : ""].filter(Boolean);
  toastPd(partesN.length ? "Conferência pedida (" + partesN.join(", ") + "). O resultado aparece aqui em até 2 minutos." : "Nada novo para conferir (o que foi conferido há menos de 10 minutos não repete).");
  await andCarregar(true); andDesenhar(); andAcompanhar();
}
/* E-mail de boas-vindas pelo Andamento: mostra para quem vai, com qual modelo, e pede o envio (fila cora_andamento_envios) */
async function andEnviarEmail(ref){
  const {data: d, error} = await andRpc("cora_andamento_email_enviar", {p_ref: ref, p_enviar: false});
  if(error){ toastPd(error.message || String(error)); return; }
  if(!d.id_modelo){ alert("O curso " + (d.curso || "") + " não tem modelo de e-mail de boas-vindas no Mapeamento de integrações (coluna IDModeloEmailLiberacao). Preencha lá e tente de novo."); return; }
  if(d.pedido && ["pendente", "processando"].includes(d.pedido.status)){ toastPd("Já há um envio pedido para esta matrícula. Aguarde até 2 minutos."); return; }
  const aviso = d.ja_enviado ? "\n\nATENÇÃO: já existe um e-mail de boas-vindas enviado para este endereço em " + andData(d.ja_enviado) + ". Enviar de novo?" : "";
  const para = prompt("Enviar o e-mail de boas-vindas\n\nAluno: " + (d.nome || "") + "\nCurso: " + (d.curso || "") + "\nModelo: " + d.id_modelo + " · " + (d.nome_modelo || "") + "\nAssunto: " + (d.assunto || "") + aviso
    + "\n\nSai pelo Gmail do Educacional. Confira ou corrija o e-mail do aluno:", d.email || "");
  if(para === null) return;
  const r = await andRpc("cora_andamento_email_enviar", {p_ref: ref, p_enviar: true, p_email: para.trim()});
  if(r.error){ toastPd(r.error.message || String(r.error)); return; }
  toastPd("E-mail na fila: sai pelo Gmail do Educacional em até 2 minutos.");
  await andCarregar(true); andDesenhar(); andAcompanhar();
}
/* enquanto houver "conferindo…", relê a cada 30 s (no máximo 6 vezes) */
function andAcompanhar(){
  clearTimeout(andAcompanhar.t); andAcompanhar.n = (andAcompanhar.n || 0) + 1;
  const tem = (AND.dados.itens || []).some(i => (i.etapas || []).some(e => /conferindo|enviando/.test(e.msg || "")));
  if(!tem || andAcompanhar.n > 6 || !$("and-raiz")){ andAcompanhar.n = 0; return; }
  andAcompanhar.t = setTimeout(async () => { try{ await andCarregar(true); andDesenhar(); }catch(_){} andAcompanhar(); }, 30000);
}
async function andReprocessar(neg){
  if(!confirm("Pedir para a central ler de novo o negócio " + neg + "?\n\nA central confere o que já existe e não duplica. Faça isso depois de corrigir o que o diagnóstico pediu.")) return;
  const {error} = await andRpc("cora_venda_reprocessar", {p_neg: neg});
  if(error){ toastPd(error.message || String(error)); return; }
  toastPd("Na fila: a central reprocessa em até 2 minutos.");
  await andCarregar(true); andDesenhar();
}
async function andResolver(neg){
  const obs = prompt("Marcar como resolvido. Conte em uma frase o que foi feito (fica anotado no erro):", "");
  if(obs === null) return;
  if(!obs.trim()){ toastPd("Conte em uma frase o que foi feito."); return; }
  const {error} = await andRpc("cora_venda_resolver", {p_neg: neg, p_obs: obs});
  if(error){ toastPd(error.message || String(error)); return; }
  toastPd("Marcado como resolvido.");
  await andCarregar(true); andDesenhar();
}

async function andMarcar(k, etapa, desfazer){
  const [tipo, ref] = [k.slice(0, k.indexOf(":")), k.slice(k.indexOf(":") + 1)];
  let obs = null;
  if(!desfazer && !AND.demo){ obs = prompt("Marcar como feito à mão. Quer deixar uma observação? (opcional)", ""); if(obs === null) return; }
  const {error} = await andRpc("cora_andamento_marcar", {p_tipo: tipo, p_ref: ref, p_etapa: etapa, p_obs: obs, p_desfazer: !!desfazer});
  if(error){ toastPd("Não consegui gravar: " + (error.message || error)); return; }
  toastPd(desfazer ? "Marcação desfeita." : "Etapa marcada como feita.");
  AND.abertos.add(k); await andCarregar(true); andDesenhar();
}

async function andPrazos(){
  const {data, error} = await sb.from("cora_andamento_prazos").select("*").order("tipo").order("ordem"); if(error){ toastPd(error.message); return; }
  const grupos = {matricula: "Matrículas", movimentacao: "Movimentações", turma: "Turmas"};
  const dlg = $("dlg");
  dlg.innerHTML = '<div class="dlg pd-ficha and-prazos"><div class="pd-cab"><div><h2>Prazos de cada etapa</h2></div><button class="pd-x" type="button" data-fechar="1" aria-label="Fechar">×</button></div>'
    + '<p class="hint">Depois desse tempo, uma etapa pendente fica <b>atrasada</b>. Matrículas e movimentações contam a partir do dia do pedido; turmas, os dias <b>antes do início</b>. Desligue uma etapa para ela sumir da trilha.</p>'
    + Object.entries(grupos).map(([t, nome]) => '<h3>' + esc(nome) + '</h3><div class="and-pz-lista">' + data.filter(x => x.tipo === t && x.horas > 0 || x.tipo === t && x.etapa.startsWith("turma_")).map(x => {
        const dias = x.horas % 24 === 0 && x.horas >= 48;
        return '<label class="and-pz-l"><span><b>' + esc(x.nome) + '</b><small>' + esc(x.explicacao || "") + '</small></span>'
          + '<span class="and-pz-in"><input type="number" min="0" step="1" data-pz="' + esc(x.etapa) + '" value="' + (dias ? x.horas / 24 : x.horas) + '"><select data-pz-u="' + esc(x.etapa) + '"><option value="1"' + (dias ? '' : ' selected') + '>horas</option><option value="24"' + (dias ? ' selected' : '') + '>dias</option></select>'
          + (x.referencia === "antes" ? '<em>antes do início</em>' : '') + '<input type="checkbox" data-pz-on="' + esc(x.etapa) + '"' + (x.ativo ? ' checked' : '') + ' aria-label="Etapa ligada"></span></label>'; }).join("") + '</div>').join("")
    + '<div class="pd-acoes"><button type="button" class="btn" data-fechar="1">Cancelar</button><button type="button" class="btn primary" data-and-prazos-salvar="1">Salvar prazos</button></div></div>';
  dlg.showModal();
}
async function andPrazosSalvar(){
  const muda = [...document.querySelectorAll("[data-pz]")].map(inp => { const k = inp.dataset.pz; const u = +document.querySelector('[data-pz-u="' + k + '"]').value;
    return {etapa: k, horas: Math.max(0, Math.round(+inp.value * u)), ativo: document.querySelector('[data-pz-on="' + k + '"]').checked}; });
  for(const x of muda){ const {error} = await sb.from("cora_andamento_prazos").update({horas: x.horas, ativo: x.ativo, atualizado_por: (EU && (EU.nome || EU.email)) || null, atualizado_em: new Date().toISOString()}).eq("etapa", x.etapa);
    if(error){ toastPd("Não consegui salvar: " + error.message); return; } }
  $("dlg").close(); toastPd("Prazos salvos."); await andCarregar(true); andDesenhar();
}

function andCsv(){
  const l = andFiltrados(), cab = ["Separação", "Tipo", "Origem", "Curso", "Solicitação", "Quando", "Quem", "Situação", "Etapas pendentes"];
  const lin = l.map(i => [AND_GRUPO[andGrupo(i)][0], AND_TIPO[i.tipo] || i.tipo, AND_SUB[i.sub] || i.sub || "", andCursos(i).map(c => c.n).join(", "), i.titulo, andData(i.quando), i.quem || "", (AND_SIT[i.situacao] || [""])[0],
    (i.etapas || []).filter(e => e.st !== "ok").map(e => e.n + " (" + ({pe: "pendente", at: "atrasada", er: "erro", sr: "sem registro"}[e.st] || e.st) + (e.msg ? ": " + e.msg : "") + ")").join(" | ")]);
  const csv = [cab, ...lin].map(r => r.map(v => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"').join(";")).join("\r\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], {type: "text/csv;charset=utf-8"})); a.download = AND.concl ? "solicitacoes-concluidas-" + andMesNome() + ".csv" : "acompanhamento-solicitacoes.csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

document.addEventListener("click", e => {
  if(!$("and-raiz") && !e.target.closest("[data-and-prazos-salvar]")) return;
  const t = e.target;
  const s = t.closest("[data-and-sit]"); if(s){ if(AND.concl){ AND.concl = false; AND.abertos.clear(); } AND.sit = AND.sit === s.dataset.andSit ? "" : s.dataset.andSit; AND.mostrar = 60; andDesenhar(); return; }
  if(t.closest("[data-and-filtros]")){ AND.filtros = !AND.filtros; andDesenhar(); const b = $("and-raiz").querySelector("[data-and-filtros]"); if(b) b.focus({preventScroll: true}); return; }
  const ti = t.closest("[data-and-tira]"); if(ti){ const k = ti.dataset.andTira; if(k === "dias"){ AND.dias = 30; andCarregar(true).then(andDesenhar).catch(er => toastPd(er.message || er)); } else { AND[k] = ""; andDesenhar(); } return; }
  const mn = document.querySelector(".and-menu[open]"); if(mn && !t.closest(".and-menu > summary")) mn.open = false;
  const vz = t.closest("[data-and-vis]"); if(vz){ if(vz.dataset.andVis === AND.vis) return; AND.vis = vz.dataset.andVis; if(!AND.demo) try{ localStorage.setItem("and-vis", AND.vis); }catch(_){}
    if(AND.vis === "quadro"){ AND.grupo = ""; AND.curso = ""; AND.prob = ""; AND.sit = ""; } AND.abertos.clear(); AND.mostrar = 60; andDesenhar(); return; }
  if(t.closest(".and-fic a[href]") && !t.closest("a[target]")){ $("dlg").close(); return; }
  const gu = t.closest("[data-and-guia]"); if(gu){ const abre = !AND.guia || !gu.dataset.andGuia; if($("dlg").open) $("dlg").close(); AND.aberta = ""; AND.guia = gu.dataset.andGuia; andDesenhar(); if(abre) $("and-raiz").scrollIntoView({block: "start"}); return; }
  const fc = t.closest("[data-and-ficha]"); if(fc){ andFicha(fc.dataset.andFicha); return; }
  const cb = t.closest("[data-and-concl]"); if(cb){ AND.concl = !AND.concl; AND.sit = ""; AND.prob = ""; AND.curso = ""; AND.mostrar = 60; AND.abertos.clear();
    if(!AND.concl){ andDesenhar(); return; }
    cb.disabled = true; andRpc("cora_andamento_concluidas_mes", {p_lista: true}).then(r => { if(r.error){ AND.concl = false; toastPd("Não consegui ler as concluídas: " + r.error.message); } else AND.mes = r.data; andDesenhar(); }); return; }
  const tp = t.closest("[data-and-grupo]"); if(tp){ AND.grupo = tp.dataset.andGrupo; AND.curso = ""; AND.prob = ""; AND.sit = ""; AND.mostrar = 60; andDesenhar(); return; }
  if(t.closest("[data-and-limpar]")){ AND.sit = ""; AND.q = ""; AND.prob = ""; AND.curso = ""; AND.quem = ""; if(AND.dias !== 30){ AND.dias = 30; andCarregar(true).then(andDesenhar).catch(er => toastPd(er.message || er)); } else andDesenhar(); return; }
  if(t.closest("[data-and-mais]")){ AND.mostrar += 60; andDesenhar(); return; }
  if(t.closest("[data-and-csv]")){ andCsv(); return; }
  if(t.closest("[data-and-prazos]")){ andPrazos(); return; }
  if(t.closest("[data-and-prazos-salvar]")){ andPrazosSalvar(); return; }
  if(t.closest("[data-and-atualizar]")){ andCarregar(true).then(andDesenhar).catch(er => toastPd(er.message || er)); return; }
  const ab = t.closest("[data-and-abrir]"); if(ab){ const k = ab.dataset.andAbrir; AND.abertos.has(k) ? AND.abertos.delete(k) : AND.abertos.add(k); const art = ab.closest(".and-it"), i = andItens().find(x => x.tipo + ":" + x.ref === k); if(art && i) art.outerHTML = andItem(i); return; }
  if(t.closest("[data-and-email]")){ andEnviarEmail(t.closest("[data-and-k]").dataset.andK.split(":").slice(1).join(":")); return; }
  const vf = t.closest("[data-and-verif]"); if(vf){ vf.disabled = true; andVerificar([vf.closest("[data-and-k]").dataset.andK.split(":").slice(1).join(":")]); return; }
  if(t.closest("[data-and-verif-todos]")){ const base = andItens().filter(i => andNoGrupo(i) && andNoCurso(i));
    const n = base.filter(i => i.tipo === "matricula" && (i.etapas || []).some(e => ["moodle", "email", "bot"].includes(e.k) && ["sr", "pe", "at"].includes(e.st))).length
      + base.filter(i => i.tipo === "movimentacao" && (i.etapas || []).some(e => e.k === "mov_moodle" && ["sr", "pe", "at"].includes(e.st))).length;
    if(!n){ toastPd("Nenhuma matrícula com Moodle ou e-mail para conferir no período."); return; }
    if(confirm("Conferir no Moodle, no Gmail do Educacional e no BotConversa " + n + " solicitação(ões)" + (AND.grupo ? " em " + AND_GRUPO[AND.grupo][0] : "") + (AND.quem && AND.grupo === "consultora" ? ", " + AND.quem : "") + (AND.curso ? ", " + AND.curso : "") + " com etapa sem confirmação (até 600 etapas por vez)? Só lê, não muda nada.")) andVerificar(AND.curso || AND.grupo ? base.filter(i => i.tipo === "matricula" || i.tipo === "movimentacao").map(i => i.ref) : null); return; }
  const rpb = t.closest("[data-and-reproc]"); if(rpb){ andReprocessar(rpb.dataset.andReproc); return; }
  const rsb = t.closest("[data-and-resolver]"); if(rsb){ andResolver(rsb.dataset.andResolver); return; }
  const mk = t.closest("[data-and-marcar]"); if(mk){ andMarcar(mk.closest("[data-and-k]").dataset.andK, mk.dataset.andMarcar, false); return; }
  const dz = t.closest("[data-and-desfazer]"); if(dz){ andMarcar(dz.closest("[data-and-k]").dataset.andK, dz.dataset.andDesfazer, true); return; }
});

document.addEventListener("keydown", e => { const m = e.key === "Escape" && document.querySelector(".and-menu[open]"); if(m){ m.open = false; m.querySelector("summary").focus(); } });

/* Ficha da matrícula › Histórico: trilha das solicitações concluídas desta matrícula (cora_andamento_aluno) */
function andTrilhaFicha(l){
  if(!l || !l.length) return "";
  return '<h2 class="sec">Da solicitação ao acesso</h2><div class="and-lista">' + l.map(i => '<article class="and-it ok"><div class="and-top"><span class="and-tipo">' + esc(AND_TIPO[i.tipo] || i.tipo) + (AND_SUB[i.sub] ? ' · ' + esc(AND_SUB[i.sub]) : '') + '</span>'
    + '<span class="pill v and-st">Concluída</span><div class="and-tit"><b>Concluída em ' + esc(new Date(i.concluida_em).toLocaleDateString("pt-BR")) + '</b><small>' + esc([i.grupo && AND_GRUPO[i.grupo] ? AND_GRUPO[i.grupo][0] : "", i.quem ? (i.tipo === "matricula" ? "venda de " : "registrada por ") + i.quem : "", i.quando ? "entrou em " + new Date(String(i.quando).length === 10 ? i.quando + "T12:00:00" : i.quando).toLocaleDateString("pt-BR") : ""].filter(Boolean).join(" · ")) + '</small></div></div>'
    + '<ol class="and-trilha">' + (i.etapas || []).map(e => '<li class="and-e ' + e.st + '" title="' + esc(e.n + (e.msg ? ": " + e.msg : "")) + '"><i class="and-b" aria-hidden="true">' + (AND_ICO[e.st] || "·") + '</i><span>' + esc(e.n) + '</span><small>' + esc(e.mao ? "feito à mão" : andData(e.em).slice(0, 5) || "feito") + '</small></li>').join("") + '</ol></article>').join("") + '</div>';
}

/* ---------- modo treinamento (treino.js): a tela com alunos de exemplo, sem ler nem gravar nada ---------- */
const andRpc = (n, p) => AND.demo ? Promise.resolve(andDemoRpc(n, p || {})) : sb.rpc(n, p);
function andDemoRpc(n, p){
  if(n === "cora_andamento_marcar"){ const i = AND.demo.dados.itens.find(x => x.ref === p.p_ref), e = i && i.etapas.find(x => x.k === p.p_etapa); if(e){ e.st = "ok"; e.mao = true; e.em = new Date().toISOString(); } if(i && i.etapas.every(x => x.st === "ok")) i.situacao = "ok"; }
  return {data: n === "cora_andamento_concluidas_mes" ? AND.demo.mes : {}, error: null};
}
function andDemoDados(setor){
  const d = n => new Date(Date.now() - n * 864e5).toISOString(), dia = n => d(n).slice(0, 10), fut = n => new Date(Date.now() + n * 864e5).toISOString(), com = setor === "comercial" || setor === "marketing";
  const N = {aluno: "Aluno no CORA", matricula: "Matrícula", contrato: "Contrato financeiro", moodle: "Acesso no Moodle", email: "E-mail de boas-vindas", bot: "Etiqueta no BotConversa", rd: "RD Station", omie: "Cliente no Omie", sophia: "Cadastro no Sophia"};
  const et = (n, l, x) => l.map(k => Object.assign({k, n: N[k], st: "ok", em: d(n)}, (x || {})[k]));
  const TUDO = ["aluno", "matricula", "contrato", "moodle", "email", "bot", "rd", "omie", "sophia"], CURTO = ["aluno", "matricula", "moodle", "email"];
  const mat = (ref, nome, curso, cat, n, quem, grupo, sit, etapas) => ({tipo: "matricula", sub: "venda", ref, aluno: ref, titulo: nome + " · " + curso, cursos: [{n: curso, c: cat}], quando: dia(n), quem, via: grupo === "gratis" ? null : "Integração pipedrive", grupo, situacao: sit, etapas});
  const itens = [
    mat("EX2", "Bruno Exemplo", "Pós-Graduação em Contextuais", "Pós-Graduação", 4, "Consultora Um", "consultora", "at", et(4, TUDO, {moodle: {st: "at", em: null, prazo: d(3), msg: "o aluno tem cadastro no Moodle, mas não está no curso"}, email: {st: "at", em: null, prazo: d(2), msg: "nenhum e-mail de boas-vindas enviado para o aluno"}})),
    mat("EX1", "Carla Exemplo", "Pós-Graduação em TCC", "Pós-Graduação", 1, "Consultora Dois", "consultora", "pe", et(1, TUDO, {sophia: {st: "pe", em: null, prazo: fut(1), msg: "cadastro pelo financeiro"}})),
    mat("EX4", "Daniel Exemplo", "Formação em TE Online", "Formação", 2, "Consultora Um", "consultora", "er", et(2, TUDO, {omie: {st: "er", em: null, msg: "sem CPF válido no cadastro: corrija na ficha ou cadastre à mão"}})),
    mat("EX5", "Elisa Exemplo", "Básico de TCC e TE", "Extensão", 5, "", "gratis", "at", et(5, CURTO, {email: {st: "at", em: null, prazo: d(3), msg: "nenhum e-mail de boas-vindas enviado para o aluno"}})),
    {tipo: "venda", sub: "parada", ref: "900003", titulo: "Instituto Pós Neurociências", cursos: [{n: "Pós-Graduação em Neurociências", c: "Pós-Graduação"}], quando: d(1), quem: "Consultora Dois", grupo: "consultora", situacao: "er", status_erro: "PENDENCIA_DADOS_OBRIGATORIOS", link: "#solicitacoes",
      diag: {o_que: "Faltam dados obrigatórios da pessoa no Pipedrive para criar o aluno.", como: "Na pessoa do Pipedrive, confira nome completo, e-mail, CPF válido e endereço com CEP. Corrija e reprocesse a venda.", itens: [], acoes: [], pode_reprocessar: true},
      etapas: [{k: "venda", n: "Venda", st: "ok", em: d(1)}, {k: "venda_central", n: "Aluno e matrícula", st: "er", msg: "faltam dados da pessoa no Pipedrive", em: d(1)}]}
    ,{tipo: "movimentacao", sub: "Trancamento", ref: "900010", aluno: "EX7", titulo: "Helena Exemplo · Trancamento · Pós-Graduação em TCC", cursos: [{n: "Pós-Graduação em TCC", c: "Pós-Graduação"}], quando: d(2), quem: "Educacional", grupo: "mov", situacao: "pe", etapas: [
      {k: "mov_registro", n: "Registrada", st: "ok", em: d(2)}, {k: "mov_cora", n: "Matrícula atualizada", st: "ok", em: d(2)}, {k: "mov_tarefa", n: "Tarefa do financeiro", st: "ok", em: d(2)}, {k: "mov_pipedrive", n: "Pipedrive", st: "ok", em: d(1)}, {k: "mov_sophia", n: "Sophia atualizado", st: "pe", prazo: fut(3), msg: "falta lançar no Sophia"}]},
    {tipo: "turma", sub: "nova", ref: "EXTURMA", titulo: "Formação em TE Online · Turma de exemplo", cursos: [{n: "Formação em TE Online", c: "Formação"}], quando: d(3), inicio: fut(40).slice(0, 10), grupo: "turma", situacao: "pe", etapas: [
      {k: "turma", n: "Turma criada", st: "ok", em: d(3)}, {k: "turma_produto", n: "Produto à venda", st: "ok", em: d(2)}, {k: "turma_moodle", n: "Coorte no Moodle", st: "ok", em: d(2)}, {k: "turma_cronograma", n: "Cronograma", st: "ok", em: d(1)}, {k: "turma_calendario", n: "Aulas no calendário", st: "pe", prazo: fut(25), msg: "nenhum evento"}]}
  ];
  const fim = [mat("EX8", "Fábio Exemplo", "Pós-Graduação em Processos", "Pós-Graduação", 6, "Consultora Dois", "consultora", "ok", et(5, TUDO)), mat("EX9", "Gabriela Exemplo", "Básico de TCC e TE", "Extensão", 8, "", "gratis", "ok", et(8, CURTO))];
  // o Comercial e o Marketing veem o andamento sem as mensagens internas, como na tela real
  if(com) itens.forEach(i => i.etapas.forEach(e => { delete e.msg; }));
  return {setor, dados: {itens, completo: !com, pode_marcar: !com, pode_vendas: setor === "marketing" ? [] : ["900003"], pode_prazos: false, prazos: (AND.dados || {}).prazos || AND.prz, gerado: new Date().toISOString()}, mes: {contagem: {consultora: 1, gratis: 1}, itens: fim}};
}
/* o = {setor, vis, grupo, aberta, novo} liga ou ajusta; null desliga e volta para os dados reais */
window.andTreino = o => {
  const dlg = $("dlg"), fecha = () => { if(dlg){ if(dlg.open) dlg.close(); dlg.classList.remove("and-treino"); } AND.aberta = ""; };
  if(!o){
    if(!AND.demo) return; const a = AND.demo.antes; AND.demo = null; fecha(); AND.abertos.clear(); Object.assign(AND, a, {dados: null, mes: null, carregado: 0});
    if($("and-raiz")){ $("and-raiz").innerHTML = '<div class="empty">Juntando o que cada integração registrou…</div>'; andCarregar(true).then(andDesenhar).catch(e => toastPd("Não consegui ler: " + (e.message || e))); }
    return;
  }
  const antes = AND.demo ? AND.demo.antes : {vis: AND.vis, grupo: AND.grupo, quem: AND.quem, concl: AND.concl, guia: AND.guia};
  if(!AND.demo || AND.demo.setor !== o.setor || o.novo) AND.demo = Object.assign(andDemoDados(o.setor), {antes});
  fecha(); AND.abertos.clear();
  Object.assign(AND, {dados: AND.demo.dados, mes: AND.demo.mes, vis: o.vis || "lista", grupo: o.grupo == null ? "" : o.grupo, quem: "", curso: "", prob: "", sit: "", q: "", concl: false, filtros: false, guia: o.guia || "", mostrar: 60});
  andDesenhar(); if(o.aberta) andFicha(o.aberta);
};
