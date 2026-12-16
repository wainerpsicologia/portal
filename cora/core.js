
"use strict";
const P = window.Portal, sb = P.sb, esc = P.esc;
const $ = id => document.getElementById(id);
/* Seções do CORA: cada uma é uma página do setor Educacional no portal */
const SECOES = [
  {id: "academica", pagina: "educacional.cora", nome: "Turmas e cursos", itens: [
    ["painel", "Painel de turmas", "Turmas"], ["turmas", "Turmas", "Turmas"], ["cronogramas", "Cronogramas", "Turmas"], ["professores", "Professores", "Turmas"],
    ["cursos", "Cursos", "Cursos"], ["catalogo", "Catálogo de disciplinas", "Cursos"],
    ["pedagogico", "Projetos pedagógicos", "Produção"], ["producao", "Acompanhamento da produção", "Produção"], ["kanban", "Kanban da produção", "Produção"]]},
  {id: "calendario", pagina: "educacional.calendario", nome: "Calendário", itens: [
    ["calendario", "Por dia"], ["agenda", "Mês inteiro"]]},
  {id: "alunos", pagina: "educacional.alunos", nome: "Alunos", itens: [
    ["alunos", "Buscar aluno", ""], ["matriculas-mes", "Matrículas do mês", "Entradas e saídas"], ["movimentacoes", "Movimentações", "Entradas e saídas"], ["trancados", "Trancados", "Entradas e saídas"], ["cancelados", "Cancelados", "Entradas e saídas"]]},
  {id: "acompanhamento", pagina: "educacional.acompanhamento", nome: "Engajamento e certificação", itens: [
    ["engajamento", "Engajamento no Moodle"], ["certificacao", "Certificação"], ["documentacao", "Documentação"]]},
  {id: "secretaria", pagina: "educacional.secretaria", nome: "Secretaria", itens: [
    ["docs-secretaria", "Documentos dos alunos"], ["emails", "E-mails do educacional"], ["zapsign", "Contratos (ZapSign)"]]},
  {id: "ajuda", pagina: "educacional.faq", nome: "Ajuda do CORA", itens: [["ajuda", "Perguntas frequentes"]]}
];
const TELAS = {};
let EU = null;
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
const tabelaHtml = (cols, linhas, attrs) => '<div class="tblw"><table class="dt"><thead><tr>' + cols.map(c => '<th>' + esc(c[0]) + '</th>').join("") + '</tr></thead><tbody>'
  + (linhas.length ? linhas.map((r, i) => '<tr class="lin' + (attrs && attrs(r) ? " " + attrs(r) : "") + '" data-i="' + i + '">' + cols.map(c => '<td' + (c[2] ? ' class="n"' : '') + '>' + c[1](r) + '</td>').join("") + '</tr>').join("") : '<tr><td colspan="' + cols.length + '" class="hint" style="padding:18px">Nada encontrado.</td></tr>') + '</tbody></table></div>';
function selecao(id, rot, valores, atual){ const lb = id === "curso" ? cursoNome : id === "turma" ? turmaNome : (v => v); valores = valores.slice().sort((a, b) => String(lb(a)).localeCompare(String(lb(b)), "pt-BR")); return '<select class="sel" data-f="' + id + '"><option value="">' + esc(rot) + ': todos</option>' + valores.map(v => '<option value="' + esc(v) + '"' + (v === atual ? " selected" : "") + '>' + esc(lb(v)) + '</option>').join("") + '</select>'; }
const unicos = (l, k) => [...new Set(l.map(x => x[k]).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), "pt-BR"));
const emAndamento = t => /andamento/i.test(t.SituacaoTurma || "");
const turmaNome = id => { const t = (D.turmas || []).find(x => x.IDTurma === id); return t ? (t.NomeExibicao || t.NomeTurma || id) : id; };
const cursoNome = id => { const c = (D.cursos || []).find(x => x.IDCurso === id); return c ? (c.NomeCurso || c.NomeCurto || id) : id; };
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

/* ficha completa do aluno: cadastro, matrículas, movimentações, Moodle, documentação, financeiro e e-mails */
async function fichaAluno(id){
  ficha("Carregando…", "", []);
  const q = (t, c, col) => sb.from(t).select(c).eq(col || "IDAluno", id).then(r => r.data || []);
  const [al, mats, movs, eng, docs, contr, tits, ems] = await Promise.all([
    sb.from("alunos").select('IDAluno,NomeCompleto,CPF,Email,"DDD Telefone",Telefone,Cidade,Estado,IDMoodleUsuario,UsuarioMoodle,StatusSyncMoodle').eq("IDAluno", id).maybeSingle().then(r => r.data),
    q("matriculas", '*'), q("movimentacoes", '*'), q("engajamento_moodle", '*'), q("documentacao_moodle", '*'),
    q("contratos_financeiros", 'IDContrato,IDMatrícula,IDCurso,IDTurma,StatusContrato,SituacaoFinanceira,ValorContratado,ValorRecebido,ValorEmAberto,ValorVencido,GatewaysUtilizados'),
    sb.from("titulos_financeiros").select('IDTitulo,IDContrato,Descricao,DataVencimento,ValorPrevisto,ValorRecebido,DataRecebimento,SituacaoOriginal,GatewayCobranca').eq("IDAluno", id).order("DataVencimento", {ascending: false}).limit(60).then(r => r.data || []),
    q("envios_email", 'criado_em,id_modelo,id_curso,status,codigo_laboratorio', "id_aluno")
  ]);
  await tabela("turmas"); await tabela("cursos");
  const a = al || {IDAluno: id};
  mats.sort((x, y) => String(y.DataEntrada || "").localeCompare(String(x.DataEntrada || "")));
  let ex = '<h2 class="sec">Matrículas (' + mats.length + ')</h2>' + (mats.length ? tabelaHtml([["Curso / turma", m => '<b>' + esc(cursoNome(m.IDCurso)) + '</b><div class="hint">' + esc(turmaNome(m.IDTurma) || "") + ' · ' + esc(m["IDMatrícula"]) + '</div>'], ["Situação", m => pill(m.StatusMatricula)], ["Entrada", m => fds(m.DataEntrada)], ["Fim do acesso", m => fds(m.DataFimAcesso)], ["Acesso", m => esc(m.TipoAcesso || "")]], mats) : '<p class="hint">Nenhuma matrícula.</p>');
  if(movs.length) ex += '<h2 class="sec">Movimentações (' + movs.length + ')</h2>' + tabelaHtml([["Data", m => fds(m.DataSolicitacao)], ["Tipo", m => esc(m.TipoMovimentacao || "")], ["Situação", m => pill(m.StatusSolicitacao)], ["Motivo", m => esc(m.Motivo || "")], ["Turma", m => esc(turmaNome(m.IDTurma) || "")]], movs);
  if(eng.length) ex += '<h2 class="sec">Moodle</h2>' + tabelaHtml([["Turma", e => esc(turmaNome(e.IDTurma))], ["Engajamento", e => pill(e.StatusEngajamento)], ["Conclusão", e => e.PercentualConclusao != null ? Math.round(e.PercentualConclusao) + "%" : "—", 1], ["Último acesso", e => fds(e.UltimoAcesso)], ["Dias sem acesso", e => esc(e.DiasSemAcesso ?? ""), 1]], eng);
  if(docs.length) ex += '<h2 class="sec">Documentação</h2>' + tabelaHtml([["Turma", d => esc(turmaNome(d.IDTurma))], ["Situação", d => pill(d.StatusDoc)], ["Envio", d => fds(d.DataEnvio)], ["Avaliação", d => fds(d.DataAvaliacao)], ["Comentário", d => esc(d.Comentario || "")]], docs);
  if(contr.length){
    const s = k => contr.reduce((t, c) => t + Number(c[k] || 0), 0);
    ex += '<h2 class="sec">Financeiro</h2>' + kpis([{n: "Contratado", v: moeda(s("ValorContratado"))}, {n: "Recebido", v: moeda(s("ValorRecebido")), tom: "ok"}, {n: "Em aberto", v: moeda(s("ValorEmAberto"))}, {n: "Vencido", v: moeda(s("ValorVencido")), tom: s("ValorVencido") > 0 ? "mau" : ""}])
      + tabelaHtml([["Curso", c => '<b>' + esc(cursoNome(c.IDCurso)) + '</b><div class="hint">' + esc(turmaNome(c.IDTurma) || "") + '</div>'], ["Situação", c => pill(c.SituacaoFinanceira || c.StatusContrato)], ["Contratado", c => moeda(c.ValorContratado), 1], ["Recebido", c => moeda(c.ValorRecebido), 1], ["Em aberto", c => moeda(c.ValorEmAberto), 1], ["Gateways", c => esc(c.GatewaysUtilizados || "")]], contr);
    if(tits.length) ex += '<details class="mais"><summary>Ver títulos (' + tits.length + (tits.length === 60 ? "+" : "") + ')</summary>' + tabelaHtml([["Vencimento", t => fds(t.DataVencimento)], ["Descrição", t => esc(t.Descricao || "")], ["Previsto", t => moeda(t.ValorPrevisto), 1], ["Recebido", t => moeda(t.ValorRecebido), 1], ["Situação", t => pill(t.SituacaoOriginal)], ["Gateway", t => esc(t.GatewayCobranca || "")]], tits) + '</details>';
  }
  if(ems.length) ex += '<h2 class="sec">E-mails enviados (' + ems.length + ')</h2>' + tabelaHtml([["Quando", e => fds(e.criado_em)], ["Modelo", e => esc(e.id_modelo || "")], ["Curso", e => esc(cursoNome(e.id_curso) || "")], ["Situação", e => pill(e.status)]], ems);
  const tel = [a["DDD Telefone"] ? "(" + a["DDD Telefone"] + ")" : "", a.Telefone].filter(Boolean).join(" ");
  ficha(a.NomeCompleto || "Aluno", "Aluno", [["CPF", a.CPF], ["E-mail", a.Email], ["Telefone", tel], ["Cidade", [a.Cidade, a.Estado].filter(Boolean).join(" / ")], ["Moodle", [a.UsuarioMoodle, a.StatusSyncMoodle].filter(Boolean).join(" · ")]], ex);
}
