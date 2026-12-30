
"use strict";
const P = window.Portal, sb = P.sb, esc = P.esc;
const $ = id => document.getElementById(id);
/* Seções do CORA: cada uma é uma página do setor Educacional no CORA Wainer */
const SECOES = [
  {id: "academica", pagina: "educacional.cora", nome: "Turmas e cursos", itens: [
    ["painel", "Painel de turmas", "Turmas"], ["turmas", "Turmas", "Turmas"], ["cronogramas", "Cronogramas", "Turmas"],
    ["cursos", "Cursos", "Cursos"], ["cad-edicoes", "Edições", "Cursos"], ["catalogo", "Catálogo de disciplinas", "Cursos"], ["professores", "Professores", "Pessoas"],
    ["cad-cursos", "Cursos", "", 1], ["cad-turmas", "Turmas", "", 1], ["cad-cronogramas", "Cronogramas", "", 1], ["cad-catalogo", "Catálogo de disciplinas", "", 1], ["cad-professores", "Dados pessoais dos professores", "", 1]]},
  {id: "alunos", pagina: "educacional.alunos", nome: "Alunos", itens: [
    ["alunos", "Buscar aluno", ""], ["jornada", "Níveis da jornada", ""], ["matriculas-mes", "Matrículas do mês", "Entradas e saídas"], ["movimentacoes", "Movimentações", "Entradas e saídas"], ["trancados", "Trancados", "Entradas e saídas"], ["cancelados", "Cancelados", "Entradas e saídas"],
    ["repetidos", "Cadastros repetidos", "Correções"],
    ["mov-pedidos", "Movimentações registradas no CORA Wainer", "", 1]]},
  {id: "novos", pagina: "educacional.novos", nome: "Novos", itens: [
    ["novos", "Visão geral", ""], ["novo-aluno", "Novo aluno", "Criar"], ["nova-matricula", "Nova matrícula", "Criar"], ["nova-movimentacao", "Nova movimentação", "Criar"],
    ["novo-curso", "Novo curso", "Criar"], ["nova-turma", "Nova turma", "Criar"], ["novos-pronto", "Pronto", "", 1]]},
  {id: "solicitacoes", pagina: "educacional.solicitacoes", nome: "Acompanhamento das solicitações", itens: [["solicitacoes", "Acompanhamento das solicitações", ""]]},
  {id: "calendario", pagina: "educacional.calendario", nome: "Calendário educacional", itens: [
    ["calendario", "Por dia", ""], ["agenda", "Agenda", ""], ["cal-importar", "Importar eventos", ""],
    ["conf-tipos", "Tipos de evento", "Configurações"], ["conf-regras", "Regras de tarefas", "Configurações"], ["conf-lembretes", "Lembretes", "Configurações"], ["conf-equipe", "Equipe", "Configurações"]]},
  {id: "relacionamento", pagina: "educacional.relacionamento", nome: "Relacionamento com o Cliente", itens: [
    ["relacionamento", "Quem chamar"], ["rel-contatos", "Contatos realizados"], ["rel-painel", "Painel de indicadores"], ["rel-criterios", "Como definimos quem chamar"]]},
  {id: "acompanhamento", pagina: "educacional.acompanhamento", nome: "Engajamento e certificação", itens: [
    ["engajamento", "Engajamento no Moodle"], ["certificacao", "Certificação"], ["documentacao", "Documentação", "", 1]]},
  {id: "secretaria", pagina: "educacional.secretaria", nome: "Secretaria", itens: [
    ["docs-secretaria", "Documentos dos alunos", ""], ["zapsign", "Contratos (ZapSign)", ""],
    ["email-modelos", "Modelos de e-mail", "E-mails"], ["email-tipos", "Tipos de e-mail", "E-mails"], ["emails", "E-mails enviados", "E-mails"],
    ["laboratorio", "Códigos do Laboratório", "Laboratório Wainer"]]},
  {id: "moodle", pagina: "educacional.moodle", nome: "Moodle", itens: [
    ["moodle-painel", "Painel de números", ""], ["moodle-uso", "Uso dos alunos", ""], ["moodle-produtos", "Produtos × Moodle", ""], ["moodle-engajamento", "Engajamento dos alunos", ""], ["moodle-inconsistencias", "Inconsistências", ""], ["moodle-cursos", "Cursos", ""], ["moodle-coortes", "Coortes", ""], ["moodle-pedidos", "Pedidos ao Moodle", ""],
    ["cad-moodle", "Programas do Moodle", "Configurações das turmas"], ["cad-docmoodle", "Documentação no Moodle", "Configurações das turmas"]]},
  {id: "pedagogico", pagina: "educacional.pedagogico", nome: "Pedagógico", itens: [
    ["ped-projetos", "Projetos"], ["ped-producao", "Produção (kanban)"], ["ped-gravacoes", "Agenda de gravações"]]},
  {id: "wainerplay", pagina: "educacional.wainerplay", nome: "Wainer Play", itens: [
    ["wp-painel", "Visão geral"], ["wp-saidas", "Cancelamentos e trancamentos"], ["wp-assinantes", "Assinantes"]]},
  {id: "bot", pagina: "educacional.bot", nome: "Bot do atendimento", itens: [
    ["bot-motivos", "Quem atende", ""], ["bot-painel", "Indicadores", ""], ["bot-equipe", "Escalas, férias e folgas", ""], ["bot-horario", "Horário de atendimento", ""], ["bot-plantao", "Plantões do calendário", ""], ["bot-registro", "Registro do bot", ""]]},
  {id: "ajuda", pagina: "educacional.faq", nome: "Ajuda do CORA", itens: [["ajuda", "Perguntas frequentes"]]}
];
/* ?setor=financeiro: o mesmo Bot do atendimento, só com a seção do bot e as permissões do setor (financeiro.bot / financeiro.bot_editar) */
const CORA_SETOR = new URLSearchParams(location.search).get("setor") === "financeiro" ? "financeiro" : "educacional";
const CORA_SETOR_NOME = {educacional: "Educacional", financeiro: "Financeiro"}[CORA_SETOR];
if(CORA_SETOR !== "educacional") SECOES.splice(0, SECOES.length, {id: "bot", pagina: CORA_SETOR + ".bot", nome: "Bot do atendimento", itens: [
  ["bot-motivos", "Quem atende", ""], ["bot-painel", "Indicadores", ""], ["bot-equipe", "Escalas, férias e folgas", ""], ["bot-horario", "Horário de atendimento", ""], ["bot-registro", "Registro do bot", ""]]});
/* telas que pedem uma permissão própria além da página da seção (a seção aparece para quem tem a página OU alguma dessas) */
const ITEM_PERM = {"conf-tipos": "educacional.configuracoes", "conf-regras": "educacional.configuracoes", "conf-lembretes": "educacional.configuracoes", "conf-equipe": "educacional.configuracoes",
  "email-modelos": "educacional.emails", "email-tipos": "educacional.emails", "laboratorio": "educacional.laboratorio", "cad-professores": "educacional.professores", "repetidos": "educacional.alunos_editar"};
/* hashes antigos (menus antes da reorganização de 22/12/2026) → tela nova */
const HASH_VELHO = {moodle: "moodle-cursos", pedagogico: "ped-projetos", producao: "ped-producao", kanban: "ped-producao", gravacoes: "ped-gravacoes",
  "cad-cursos": "cursos", "cad-turmas": "turmas", "cad-cronogramas": "cronogramas", "cad-catalogo": "catalogo", documentacao: "docs-secretaria"};
const TELAS = {};
/* Wainer Play (curso WPLAY, assinatura pela Hotmart) tem área própria; nas outras telas de saídas ele fica de fora, com a opção de incluir */
const WP_ID = "WPLAY";
const foraWP = idCurso => !st.f.wp && idCurso === WP_ID;
const wpChk = () => '<label class="chk" title="O Wainer Play tem área própria em Educacional › Wainer Play"><input type="checkbox" data-wp="1"' + (st.f.wp ? " checked" : "") + '> Incluir Wainer Play</label>';
let EU = null;
/* WhatsApp: número limpo (55 + DDD + celular, com o 9 que falta nos celulares antigos e sem o número repetido colado)
   e link que no computador abre o WhatsApp Web direto na conversa, sempre na mesma aba (evita "aberto em outra janela"). */
function waTel(t){
  let d = String(t || "").replace(/\D/g, "").replace(/^0+/, ""); if(!d) return "";
  if(d.length >= 20){ const m = d.match(/^(55)?(\d{10,11}?)(55)?\2$/); d = m ? m[2] : (d.startsWith("55") ? d.slice(2, 13) : d.slice(0, 11)); }
  let n = d.length >= 12 && d.startsWith("55") ? d.slice(2) : d;
  if(n.length === 10 && /[6-9]/.test(n[2])) n = n.slice(0, 2) + "9" + n.slice(2);
  if(n.length === 10 || n.length === 11) return "55" + n;
  return d.length >= 8 ? d : "";
}
const waMovel = () => /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && matchMedia("(pointer:coarse)").matches);
function waLink(tel, msg){
  const n = waTel(tel); if(!n) return "";
  return waMovel() ? "https://wa.me/" + n + (msg ? "?text=" + encodeURIComponent(msg) : "") : "https://web.whatsapp.com/send?phone=" + n + (msg ? "&text=" + encodeURIComponent(msg) : "");
}
// no computador, aba com nome fixo (sem noopener, senão o navegador abre outra aba a cada clique)
const WA_ALVO = () => waMovel() ? '_blank" rel="noopener' : "wainer-whatsapp";
let LISTA = [], ABRIR = null;
const D = {}; // dados carregados
const st = {q: "", f: {}, mes: null, turma: null, tipo: null, filtro: null};

/* ---------- utilidades ---------- */
const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
function dataBR(s){ if(!s) return null; s = String(s).trim(); let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if(m) return new Date(+m[3], +m[2] - 1, +m[1]); m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if(m) return new Date(+m[1], +m[2] - 1, +m[3]); return null; }
const fd = d => d ? d.toLocaleDateString("pt-BR") : "—";
const fds = s => { const d = dataBR(s); return d ? fd(d) : (s || "—"); };
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const busca = (o, q) => !q || norm(Object.values(o).join(" ")).includes(norm(q));
function pill(s){ const t = String(s || ""); if(!t) return '<span class="hint">—</span>'; const c = /(andamento|ativ|conclu|realizad|liberad|ok|sim|aprovad)/i.test(t) ? "v" : /(cancel|atras|pendente|não|nao)/i.test(t) ? "r" : /(previst|planej|agend|aguard|produ|em )/i.test(t) ? "a" : ""; return '<span class="pill ' + c + '">' + esc(t) + '</span>'; }
async function aba(nome){
  if(D["aba:" + nome]) return D["aba:" + nome];
  let out = [], de = 0;
  for(;;){ const {data, error} = await sb.from("cora_abas").select("dados").eq("aba", nome).order("ordem").range(de, de + 999); if(error) throw error; out = out.concat(data.map(x => x.dados)); if(data.length < 1000) break; de += 1000; }
  return (D["aba:" + nome] = out);
}
async function tabela(nome, ordem){
  if(D[nome]) return D[nome];
  let out = [], de = 0;
  for(;;){ let q = sb.from(nome).select("*"); if(ordem) q = q.order(ordem); const {data, error} = await q.range(de, de + 999); if(error) throw error; out = out.concat(data); if(data.length < 1000) break; de += 1000; }
  return (D[nome] = out);
}
async function resumo(){
  if(D.resumo) return D.resumo;
  const {data} = await sb.rpc("cora_turmas_resumo"); const r = {};
  (data || []).forEach(x => { (r[x.id_turma] = r[x.id_turma] || {})[x.status] = Number(x.qtd); });
  return (D.resumo = r);
}
// rótulos dos campos como no CORA: sem IDs técnicos, códigos de curso/turma viram nomes
const ROT = {IDCurso: "Curso", "ID Curso": "Curso", IDTurma: "Turma", IDTurmasVinculadas: "Turmas vinculadas", NovaTurma_TF: "Nova turma", NovoCurso_TF: "Novo curso", "Nome Disciplina/Atividade": "Disciplina / atividade", "StatusDisciplina/Atividade": "Situação da disciplina", "Links/ProgMoodle": "Links / programação no Moodle"};
function rotulo(k){ return ROT[k] || k.replace(/_(C|RT|TR|TF)$/, "").replace(/_/g, " ").replace(/([a-zà-ú])([A-ZÀ-Ú])/g, "$1 $2").replace(/^./, s => s.toUpperCase()); }
function camposCora(o){
  return Object.entries(o).filter(([k, v]) => v !== null && v !== "" && !/^(updated_at|created_at|chave|AbaOrigem|LinhaOrigem|OrigemAba|OrigemLinha|IndiceRegra)$/.test(k) && (!/^ID/.test(k) || ROT[k]))
    .map(([k, v]) => { const r = rotulo(k);
      if(/^(IDCurso|ID Curso|NovoCurso_TF)$/.test(k)) return [r, cursoNome(v)];
      if(/^(IDTurma|NovaTurma_TF)$/.test(k)) return [r, turmaNome(v)];
      if(k === "IDTurmasVinculadas") return [r, String(v).split(/[,;]\s*/).map(turmaNome).join(", ")];
      if(typeof v === "string" && /^https?:\/\//.test(v)) return [r, '<a href="' + esc(v) + '" target="_blank" rel="noopener">abrir ↗</a>', true];
      return [r, /^\d{4}-\d{2}-\d{2}/.test(String(v)) ? fds(v) : v]; });
}
function ficha(titulo, sub, campos, extra){
  $("dlg").innerHTML = '<div class="dlg"><h2>' + esc(titulo) + '</h2><p class="hint" style="margin:0">' + esc(sub || "") + '</p><dl class="kv">'
    + campos.filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== "").map(([k, v, html]) => '<dt>' + esc(k) + '</dt><dd>' + (html ? v : esc(v)) + '</dd>').join("") + '</dl>' + (extra || "")
    + '<div style="display:flex;justify-content:flex-end;margin-top:18px"><button class="btn primary" type="button" data-fechar="1">Fechar</button></div></div>';
  $("dlg").showModal();
}
const tabelaHtml = (cols, linhas, attrs) => '<div class="tblw"><table class="dt"><thead><tr>' + cols.map(c => '<th' + (c[2] ? ' class="n"' : '') + '>' + esc(c[0]) + '</th>').join("") + '</tr></thead><tbody>'
  + (linhas.length ? linhas.map((r, i) => '<tr class="lin' + (attrs && attrs(r) ? " " + attrs(r) : "") + '" data-i="' + i + '">' + cols.map(c => '<td' + (c[2] ? ' class="n"' : '') + '>' + c[1](r) + '</td>').join("") + '</tr>').join("") : '<tr><td colspan="' + cols.length + '" class="hint" style="padding:18px">Nada encontrado.</td></tr>') + '</tbody></table></div>';
function selecao(id, rot, valores, atual){ const lb = id === "curso" ? cursoNome : id === "turma" ? turmaNome : (v => v); valores = valores.slice().sort((a, b) => String(lb(a)).localeCompare(String(lb(b)), "pt-BR")); return '<select class="sel" data-f="' + id + '"><option value="">' + esc(rot) + ': todos</option>' + valores.map(v => '<option value="' + esc(v) + '"' + (v === atual ? " selected" : "") + '>' + esc(lb(v)) + '</option>').join("") + '</select>'; }
/* filtros em cascata: defs = {chave do st.f: x => [valores]}; facetaOk confere todos os filtros escolhidos,
   facetas devolve, para cada filtro, os valores que existem considerando os OUTROS filtros (o escolhido sempre continua na lista) */
const facetaOk = (x, defs, menos) => Object.entries(defs).every(([k, f]) => k === menos || !st.f[k] || (f(x) || []).includes(st.f[k]));
function facetas(l, defs){
  const out = {};
  Object.keys(defs).forEach(k => { const v = new Set(); l.forEach(x => { if(facetaOk(x, defs, k)) (defs[k](x) || []).forEach(y => { if(y) v.add(y); }); }); if(st.f[k]) v.add(st.f[k]); out[k] = [...v]; });
  return out;
}
const unicos = (l, k) => [...new Set(l.map(x => x[k]).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), "pt-BR"));
const emAndamento = t => /andamento/i.test(t.SituacaoTurma || "");
const turmaNome = id => { const t = (D.turmas || []).find(x => x.IDTurma === id); return t ? (t.NomeExibicao || t.NomeTurma || id) : id; };
const cursoNome = id => { const c = (D.cursos || []).find(x => x.IDCurso === id); return c ? (c.NomeCurso || c.NomeCurto || id) : id; };
/* curso + turma juntos ("Curso · Turma"): o nome da turma sozinho ("1ª Turma | Online") não diz de qual curso é.
   Se o nome da turma já contém o nome do curso, mostra só a turma. */
const cursoDaTurma = id => { const t = (D.turmas || []).find(x => x.IDTurma === id); return t ? t.IDCurso : ""; };
const cursoTurma = (idTurma, idCurso) => {
  const c = (idCurso || idTurma) ? cursoNome(idCurso || cursoDaTurma(idTurma)) : "";
  if(!idTurma) return c || "";
  const t = turmaNome(idTurma);
  if(!c || String(t).toLowerCase().includes(String(c).toLowerCase())) return t;
  return c + " · " + t;
};
const ativos = (r, id) => (r[id] || {})["Ativa"] || 0;


/* ---------- utilidades dos painéis de alunos ---------- */
// lê todas as linhas de uma tabela, com colunas e filtros (q = função que recebe a query)
async function todas(nome, cols, q, chave){
  const k = chave || nome + "|" + cols; if(D[k]) return D[k];
  let out = [], de = 0;
  for(;;){ let x = sb.from(nome).select(cols || "*"); if(q) x = q(x); const {data, error} = await x.range(de, de + 999); if(error) throw error; out = out.concat(data); if(data.length < 1000 || de > 60000) break; de += 1000; }
  return (D[k] = out);
}
const NOMES = {};
async function nomesAlunos(ids){
  const falta = [...new Set(ids.filter(i => i && !(i in NOMES)))];
  for(let i = 0; i < falta.length; i += 150){
    const {data} = await sb.from("alunos").select('IDAluno,NomeCompleto').in("IDAluno", falta.slice(i, i + 150));
    falta.slice(i, i + 150).forEach(id => NOMES[id] = null); (data || []).forEach(a => NOMES[a.IDAluno] = a.NomeCompleto);
  }
  return NOMES;
}
const nomeAluno = id => NOMES[id] || id || "—";
const inicioMes = (d, n) => new Date(d.getFullYear(), d.getMonth() + (n || 0), 1);
const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const num = n => Number(n || 0).toLocaleString("pt-BR");
const moeda = n => n === null || n === undefined || n === "" ? "—" : Number(n).toLocaleString("pt-BR", {style: "currency", currency: "BRL"});
// cartões de números; cada um pode ser um filtro clicável (data-filtro)
function kpis(l){ return '<div class="kpis">' + l.map(k => '<' + (k.filtro !== undefined ? 'button type="button" data-filtro="' + esc(k.filtro) + '" aria-pressed="' + (st.filtro === k.filtro) + '"' : 'div') + ' class="kpi' + (k.tom ? " " + k.tom : "") + '"><b>' + (typeof k.v === "number" ? num(k.v) : esc(k.v)) + '</b><span>' + esc(k.n) + '</span>' + (k.d ? '<small>' + k.d + '</small>' : '') + '</' + (k.filtro !== undefined ? 'button' : 'div') + '>').join("") + '</div>'; }
// barras horizontais: [[rótulo, valor], ...]
function barras(titulo, l, max){
  const m = Math.max(1, ...l.map(x => x[1])); l = l.slice(0, max || 10);
  return '<div class="painel"><h3>' + esc(titulo) + '</h3>' + (l.length ? l.map(([r, v]) => '<div class="hb"><span title="' + esc(r) + '">' + esc(r || "(sem informação)") + '</span><i><em style="width:' + (v / m * 100) + '%"></em></i><b>' + num(v) + '</b></div>').join("") : '<p class="hint">Nada no período.</p>') + '</div>';
}
const contar = (l, f) => { const c = {}; l.forEach(x => { const k = f(x) || ""; c[k] = (c[k] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1]); };
const mesNome = d => (s => s[0].toUpperCase() + s.slice(1))(d.toLocaleDateString("pt-BR", {month: "long", year: "numeric"}));

/* ficha do aluno: página própria em aluno.js (#aluno/<IDAluno>) */
