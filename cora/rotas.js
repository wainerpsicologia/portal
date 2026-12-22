/* ---------- roteamento ---------- */
let atual = null;
/* filtros de cada tela ficam guardados neste navegador: ao sair (ex.: Início) e voltar, a tela abre com os mesmos filtros */
const FILTROS_CHAVE = "cora.filtros.v1";
function filtrosTodos(){ try{ return JSON.parse(localStorage.getItem(FILTROS_CHAVE) || "{}") || {}; }catch(_){ return {}; } }
function filtrosLer(tela){ const x = filtrosTodos()[tela]; if(!x) return; st.f = Object.assign({}, x.f || {}); st.filtro = x.filtro === undefined ? null : x.filtro; st.q = x.q || ""; if(x.tipo) st.tipo = x.tipo; }
function filtrosTem(){ return !!(st.q || st.filtro || Object.values(st.f || {}).some(v => v !== "" && v !== null && v !== undefined && v !== false)); }
function filtrosSalvar(tela){ try{ const t = filtrosTodos(); if(filtrosTem() || (tela === "academica" && st.tipo)) t[tela] = {f: st.f, filtro: st.filtro, q: st.q, tipo: st.tipo}; else delete t[tela]; localStorage.setItem(FILTROS_CHAVE, JSON.stringify(t)); }catch(_){} }
const secaoDe = k => SECOES.find(s => s.itens.some(i => i[0] === k));
const podeSecao = s => !!EU && P.temAlgo(EU.permissoes, s.pagina);
const podeItem = (s, k) => !!EU && P.temAba(EU.permissoes, s.pagina, k);
const DESC = {novos: "Tudo o que se cria no Educacional, num lugar só: aluno, matrícula, movimentação, curso e turma. Cada campo diz para que serve e quais integrações dependem dele.", relacionamento: "Quem a equipe precisa chamar hoje, os contatos já feitos, os indicadores do relacionamento e a régua que define a prioridade de cada aluno (editável).", wainerplay: "A assinatura do Wainer Play, separada das pós e formações: assinantes, entradas, saídas, churn e renovações.", academica: "Gestão acadêmica do CORA, lida da planilha a cada 10 minutos.", moodle: "Espelho do Moodle, lido de hora em hora. Cursos e coortes criados ou alterados aqui vão para o Moodle em até 1 minuto.", pedagogico: "Projetos pedagógicos de cada curso, da orientação ao lançamento, e a agenda de gravações do estúdio.", calendario: "Aulas, lives, avaliações e práticas de todas as turmas, do calendário geral do CORA (atualiza a cada 10 minutos).", alunos: "Alunos, matrículas e movimentações do CORA. Cancelamentos, trancamentos, transferências, retenções e regularizações são registrados na ficha do aluno.", acompanhamento: "Engajamento no Moodle, certificação e documentação das turmas.", secretaria: "Documentação, e-mails e documentos legais.", cadastros: "Cursos, edições, turmas, cronogramas, professores, catálogo de disciplinas e cadastros do Moodle. Alterações aqui valem para todo o CORA Wainer e vão para a planilha do CORA.", configuracoes: "Regras que o Calendário usa para distribuir as tarefas da equipe: tipos de evento, regras de tarefas, lembretes por dia da semana e equipe.", emails: "Os e-mails que o Educacional envia aos alunos: texto, anexos, tipo e os cursos e produtos que recebem cada um. O que for salvo aqui vale para os próximos envios.", laboratorio: "Códigos de acesso ao Laboratório Wainer (Pós TCC): vagas livres, enviadas e cadastro de códigos novos. Acesso restrito.", ajuda: "Passo a passo do CORA, com busca."};
async function render(manterBusca){
  const qAntes = $("q"), tinhaFoco = !!qAntes && document.activeElement === qAntes, pos = qAntes ? qAntes.selectionStart : null, posFim = qAntes ? qAntes.selectionEnd : null;
  let id = decodeURIComponent(location.hash.replace("#", "")) || "painel";
  const velho = {moodle: "moodle-cursos", pedagogico: "ped-projetos", producao: "ped-producao", kanban: "ped-producao", gravacoes: "ped-gravacoes"}[id]; if(velho){ history.replaceState(null, "", "#" + velho); id = velho; }
  const idAluno = /^aluno\//.test(id) ? id.slice(6) : null; if(idAluno) id = "alunos";
  const idTurma = /^turma\//.test(id) ? id.slice(6) : null; if(idTurma) id = "painel";
  const idEv = /^evento\//.test(id) ? id.slice(7) : null; if(idEv) id = "calendario"; // link direto para os detalhes de um evento (ex.: Minha área › Minhas tarefas)
  if(!TELAS[id] || !secaoDe(id)) id = "painel";
  let sec = secaoDe(id);
  if(!podeSecao(sec)){ const outra = SECOES.find(podeSecao); if(!outra){ $("main").innerHTML = '<h1>Sem acesso</h1><p>Seu grupo não inclui o Gestão educacional no CORA Wainer. Peça a liberação a um supervisor em Configurações gerais.</p>'; return; } sec = outra; id = (outra.itens.find(i => podeItem(outra, i[0])) || outra.itens[0])[0]; history.replaceState(null, "", "#" + id); }
  // só algumas abas da seção liberadas: abre a primeira liberada
  if(!podeItem(sec, id) && sec.itens.some(i => i[0] === id)){ const it = sec.itens.find(i => podeItem(sec, i[0])); if(it){ id = it[0]; history.replaceState(null, "", "#" + id); } }
  const tela = id;
  if(tela !== atual && !manterBusca){ st.q = ""; st.f = {}; st.filtro = null; filtrosLer(tela); }
  atual = tela; LISTA = []; ABRIR = null;
  const nav = {base: "../", eu: EU, setor: "educacional", pagina: sec.pagina, sub: sec.itens.length > 1 ? sec.itens.filter(i => !i[3]).map(([k, n, g]) => ({nome: n, grupo: g, href: "#" + k, atual: k === tela && !idAluno && !idTurma})) : []};
  if(!render.shell){ // guarda os itens de todas as telas do educacional para o menu mostrar sem abrir cada uma
    const m = {}; SECOES.filter(podeSecao).forEach(s => { if(s.itens.length > 1) m[s.pagina] = s.itens.filter(i => !i[3]).map(([k, n, g]) => ({nome: n, grupo: g, href: "#" + k})); }); P.menuSubs(m);
  }
  if(!render.shell){ P.shell(nav); render.shell = true; } else P.shellAtualizar(nav);
  const nome = sec.itens.find(x => x[0] === tela)[1]; document.title = nome + " · " + sec.nome + " · CORA Wainer";
  const m = $("main");
  m.innerHTML = '<nav class="crumbs"><a href="../">Início</a><span>›</span><a href="../#educacional">Educacional</a><span>›</span><span>' + esc(sec.nome) + '</span></nav><h1>' + esc(nome) + '</h1><p>' + esc(DESC[sec.id] || "") + '</p>'
    + (sec.id === "novos" || sec.id === "pedagogico" || sec.id === "moodle" || sec.id === "relacionamento" || sec.id === "laboratorio" || sec.id === "emails" || sec.id === "configuracoes" || sec.id === "cadastros" || sec.id === "calendario" ? '' : sec.id === "academica" ? '<div class="aviso">Para criar ou alterar cursos, edições, turmas, cronogramas e professores, use <a href="#cad-cursos">Educacional › Cadastros</a>.</div>' : sec.id === "alunos" ? '<div class="aviso"><b>Alunos e matrículas agora são editados aqui</b> (desde 21/12/2026): <b>Novo aluno</b> na busca; <b>Editar dados</b> e <b>Nova matrícula</b> na ficha do aluno. O AppSheet fica só para consulta.</div>' : '<div class="aviso"><b>Somente leitura.</b> Cadastros e alterações continuam sendo feitos no CORA enquanto o CORA Wainer é testado.</div>');
  try{ await Promise.all([tabela("turmas"), tabela("cursos")]); }catch(_){}
  if(idTurma && sec.id === "academica"){ m.innerHTML = '<nav class="crumbs"><a href="../">Início</a><span>›</span><a href="../#educacional">Educacional</a><span>›</span><a href="#painel">Painel de turmas</a><span>›</span><span>Análise da turma</span></nav>';
    try{ await paginaTurma(m, idTurma); }catch(e){ m.innerHTML += '<div class="empty">Não consegui carregar a turma: ' + esc(e.message || e) + '</div>'; } return; }
  if(idAluno && sec.id === "alunos"){ m.querySelector(".crumbs span:last-child").outerHTML = '<a href="#alunos">Alunos</a><span>›</span><span>Aluno</span>'; try{ await paginaAluno(m, idAluno); }catch(e){ m.innerHTML += '<div class="empty">Não consegui carregar a ficha: ' + esc(e.message || e) + '</div>'; } return; }
  filtrosSalvar(tela);
  if(filtrosTem()){ const p = m.querySelector("h1 + p"); if(p) p.insertAdjacentHTML("afterend", '<p class="hint filtros-salvos">Filtros mantidos da sua última visita a esta tela. <button type="button" class="lnk" data-limpar-filtros="1" style="border:0;background:none;padding:0;font:inherit;font-weight:700;color:var(--marca);cursor:pointer;text-decoration:underline">Limpar filtros</button></p>'); }
  try{ await TELAS[tela](m); }catch(e){ m.innerHTML += '<div class="empty">Não consegui carregar: ' + esc(e.message || e) + '</div>'; }
  if(idEv && tela === "calendario"){ const x = (D["aba:CALENDARIO_GERAL"] || []).find(y => y.IDEvento === idEv); if(x) fichaEvento(x); history.replaceState(null, "", "#calendario"); }
  const q = $("q"); if(q){ if(manterBusca && tinhaFoco){ q.focus(); try{ const n = q.value.length; q.setSelectionRange(pos === null ? n : Math.min(pos, n), posFim === null ? n : Math.min(posFim, n)); }catch(_){} } q.addEventListener("input", () => { clearTimeout(render.t); render.t = setTimeout(() => { st.q = q.value; render(true); }, 250); }); }
}
document.addEventListener("click", e => {
  if(e.target.closest("[data-fechar]")){ $("dlg").close(); return; }
  if(e.target.closest("[data-limpar-filtros]")){ st.q = ""; st.f = {}; st.filtro = null; filtrosSalvar(atual); render(true); return; }
  if(e.target.closest("[data-nao-abre]")) return;
  const al = e.target.closest("[data-aluno]"); if(al){ fichaAluno(al.dataset.aluno); return; }
  const fi = e.target.closest("[data-filtro]"); if(fi){ const v = fi.dataset.filtro || null; st.filtro = st.filtro === v && v !== null ? null : v; render(true); return; }
  const tf = e.target.closest("[data-turma-f]"); if(tf){ st.f.turma = tf.dataset.turmaF; render(true); setTimeout(() => $("q") && $("q").scrollIntoView({behavior: "smooth", block: "center"}), 50); return; }
  const tu = e.target.closest("[data-turma]"); if(tu){ if($("dlg").open) $("dlg").close(); location.hash = "turma/" + encodeURIComponent(tu.dataset.turma); scrollTo(0, 0); return; }
  const ev = e.target.closest("[data-ev]"); if(ev){ const x = (D["aba:CALENDARIO_GERAL"] || []).find(y => y.IDEvento === ev.dataset.ev); if(x) fichaEvento(x); return; }
  const dia = e.target.closest("[data-dia]"); if(dia){ const d = new Date(dia.dataset.dia); const l = LISTA.filter(x => { const dd = dataBR(x.DataEvento); return dd && dd.toDateString() === d.toDateString(); });
    ficha(d.toLocaleDateString("pt-BR", {weekday: "long", day: "numeric", month: "long"}), l.length + " eventos", [], tabelaHtml([["Hora", x => esc(x.HoraInicio || "")], ["Evento", x => esc(x.TituloEvento || x.TipoEvento || "")], ["Curso / turma", x => esc(cursoTurma(x.IDTurma, x.IDCurso) || "")], ["Professor", x => esc(x.Professor || "")]], l)); return; }
  const mb = e.target.closest("[data-mes]"); if(mb){ const n = +mb.dataset.mes; st.mes = n === 0 ? new Date(hoje.getFullYear(), hoje.getMonth(), 1) : new Date(st.mes.getFullYear(), st.mes.getMonth() + n, 1); render(true); return; }
  const tp = e.target.closest("[data-tipo]"); if(tp){ st.tipo = tp.dataset.tipo; st.f.curso = ""; render(true); return; }
  const kc = e.target.closest(".kc"); if(kc){ ABRIR(LISTA[+kc.dataset.i]); return; }
  const tr = e.target.closest("tr.lin"); if(tr && !tr.closest("dialog") && ABRIR){ ABRIR(LISTA[+tr.dataset.i]); return; }
});
document.addEventListener("change", e => {
  const s = e.target.closest("[data-f]"); if(s){ st.f[s.dataset.f] = s.value; if(s.dataset.f === "curso") st.f.turma = ""; render(true); return; }
  if(e.target.closest("[data-turma-sel]")){ st.turma = e.target.value; render(true); return; }
  if(e.target.closest("[data-todos]")){ st.f.todos = e.target.checked; render(true); }
  if(e.target.closest("[data-wp]")){ st.f.wp = e.target.checked; render(true); }
});
window.addEventListener("hashchange", () => { if($("dlg").open) $("dlg").close(); render(); });

(async () => {
  const {data:{session}} = await sb.auth.getSession();
  if(!session){ location.replace("../?volta=" + encodeURIComponent("cora/" + location.hash)); return; }
  try{ EU = await P.eu(); }catch(_){}
  render();
})();
