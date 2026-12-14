/* Aba Projetos (Integrações): espelho da planilha Wainer_Conecta_Base_Online, a mesma do app Wainer Conecta · Projetos.
   O fluxo n8n "PORTAL · Projetos Wainer Conecta" copia as abas para conecta_espelho a cada 5 min. Só leitura. */
(function(){
"use strict";
const APP = "https://script.google.com/a/macros/wainerpsicologia.com.br/s/AKfycbyHozLk6kuVLXoJ2yFzndqOgseLSXDNkRKir5SWJBm3kKRasS5AzLlaeNEPGxKSMkA/exec";
const PLANILHA = "https://docs.google.com/spreadsheets/d/1uxg8wVTnfI5qXaXV5Caw7oN0hMyi1mzY4BeXWBKUx6I/edit";

/* cores por área (cada projeto ganha a cor da sua área) */
const AREAS = {
  "Financeiro": ["#2f6fd8", "#e3ecfb"], "Educacional": ["#7c5cd6", "#ece6fb"], "Marketing": ["#e0598b", "#fbe3ec"],
  "Comercial": ["#f08a24", "#fdeedd"], "Tecnologia": ["#1597a8", "#dcf2f4"], "Clínica": ["#3f9d4a", "#e2f3e2"],
  "Administrativo": ["#8a6a3c", "#f1e9dc"], "Direção": ["#073f3e", "#dcebe7"]
};
const COR_EXTRA = [["#c2453a", "#f8e1de"], ["#5b6bd6", "#e5e8fb"], ["#2b8a6e", "#dcf1e9"], ["#b5852a", "#f6ecd6"]];
const STATUS = {
  "Em andamento": ["#1f9d63", "#dff4e9", "▶"], "Aguardando retorno": ["#d98a12", "#fcefd9", "⏳"], "Apenas apoio": ["#5b6bd6", "#e5e8fb", "🤝"],
  "Pausado": ["#8b96a3", "#eceff2", "⏸"], "A fazer": ["#2f6fd8", "#e3ecfb", "○"], "Concluído": ["#3f7f2a", "#e6f3da", "✓"], "Cancelado": ["#b5523f", "#f6e1da", "✕"]
};
const PRIO = {"Crítica": ["#c2453a", 4], "Alta": ["#f08a24", 3], "Média": ["#d9b400", 2], "Baixa": ["#5fa3c7", 1]};

const pj = {dados: null, erro: null, meta: null, area: "", status: "", q: "", pessoa: "", aberto: null, carregando: false};
let P, esc;
const hoje = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const data = s => { if(!s) return null; const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/) || String(s).match(/^(\d{2})\/(\d{2})\/(\d{4})/); if(!m) return null; return m[1].length === 4 ? new Date(+m[1], m[2] - 1, +m[3]) : new Date(+m[3], m[2] - 1, +m[1]); };
const fmt = d => d ? d.toLocaleDateString("pt-BR", {day: "2-digit", month: "short"}).replace(".", "") : "sem prazo";
const dias = d => d ? Math.round((d - hoje()) / 864e5) : null;
const sim = v => /^(true|verdadeiro|sim|1|x)$/i.test(String(v || "").trim());
function corArea(a){ if(AREAS[a]) return AREAS[a]; let h = 0; for(const c of String(a || "")) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COR_EXTRA[h % COR_EXTRA.length]; }
const stCor = s => STATUS[s] || ["#4f6b66", "#eceff2", "•"];

/* ---------- dados ---------- */
async function ler(){
  pj.carregando = true; pj.erro = null;
  const {data: rows, error} = await P.sb.from("conecta_espelho").select("aba,linhas");
  if(error){ pj.erro = error.message; pj.carregando = false; return; }
  const {data: meta} = await P.sb.from("portal_sync_meta").select("atualizado_em,conferido_em").eq("fonte", "conecta_projetos").maybeSingle();
  const A = {}; (rows || []).forEach(r => A[r.aba] = r.linhas || []);
  pj.meta = meta; pj.dados = montar(A); pj.carregando = false;
}
function montar(A){
  const pessoas = {}; (A.EQUIPE || []).forEach(p => pessoas[p.IDPessoa] = {id: p.IDPessoa, nome: p.Nome || p.IDPessoa, vinculo: p["Vínculo"], funcao: p["Função"], foto: p.FotoURL});
  const H = hoje();
  const ativs = (A.ATIVIDADES || []).map(t => { const pr = data(t.PrazoAtividade), feita = sim(t["Concluída"]);
    return {id: t.IDAtividade, proj: t.IDProjeto, fase: t.IDFase, nome: t.Atividade, resp: t["IDResponsável"], prio: t.Prioridade, prazo: pr, feita, atual: sim(t.Atual), notas: t["Anotações"], ordem: +t.OrdemAtividade || 0, atrasada: !feita && pr && pr < H}; });
  const fases = (A.FASES || []).map(f => ({id: f.IDFase, proj: f.IDProjeto, nome: f.NomeFase, desc: f["Descrição"], status: f.Status, prazo: data(f.PrazoFase), ordem: +f.OrdemFase || 0}));
  const parts = A.PARTICIPANTES || [];
  const projetos = (A.PROJETOS || []).map(p => {
    const ts = ativs.filter(t => t.proj === p.IDProjeto), fe = ts.filter(t => t.feita).length;
    const fs = fases.filter(f => f.proj === p.IDProjeto).sort((a, b) => a.ordem - b.ordem).map(f => { const tf = ts.filter(t => t.fase === f.id).sort((a, b) => a.ordem - b.ordem); return Object.assign(f, {tarefas: tf, feitas: tf.filter(t => t.feita).length, atrasadas: tf.filter(t => t.atrasada).length}); });
    const papeis = {}; parts.filter(x => x.IDProjeto === p.IDProjeto).forEach(x => (papeis[x.PapelNoProjeto] = papeis[x.PapelNoProjeto] || []).includes(x.IDPessoa) || papeis[x.PapelNoProjeto].push(x.IDPessoa));
    return {id: p.IDProjeto, nome: p.Nome, desc: p["Descrição"], area: p["Área"] || "Sem área", status: p.Status || "A fazer", prio: p.Prioridade, inicio: data(p["DataInício"]), prazo: data(p.PrazoGeral),
      coord: p.IDCoordenador, sup: p.IDSupervisor, ordem: +p.OrdemKanban || 0, fases: fs, tarefas: ts, feitas: fe, total: ts.length, pct: ts.length ? Math.round(fe / ts.length * 100) : 0,
      atrasadas: ts.filter(t => t.atrasada).length, atual: ts.find(t => t.atual && !t.feita), papeis};
  }).sort((a, b) => a.ordem - b.ordem);
  const hist = (A.HISTORICO || []).map(h => ({quando: h.DataHoraISO ? new Date(h.DataHoraISO) : null, txt: h["DescriçãoEvento"]})).filter(h => h.txt).sort((a, b) => (b.quando || 0) - (a.quando || 0));
  return {projetos, pessoas, ativs, hist};
}

/* ---------- pedaços visuais ---------- */
function pessoa(id, tam){
  const p = pj.dados.pessoas[id] || {nome: id || "—"}; tam = tam || 28;
  const ini = String(p.nome || "?").split(/\s+/).map(x => x[0]).slice(0, 2).join("").toUpperCase();
  const c = corArea(p.funcao)[0];
  return p.foto ? '<img class="pj-av" src="' + esc(p.foto) + '" alt="" title="' + esc(p.nome) + '" referrerpolicy="no-referrer" style="width:' + tam + 'px;height:' + tam + 'px" onerror="this.replaceWith(Object.assign(document.createElement(\'span\'),{className:\'pj-av\',textContent:\'' + esc(ini) + '\',title:\'' + esc(p.nome) + '\'}))">'
    : '<span class="pj-av" title="' + esc(p.nome) + '" style="width:' + tam + 'px;height:' + tam + 'px;background:' + c + '">' + esc(ini) + '</span>';
}
const nomeP = id => (pj.dados.pessoas[id] || {}).nome || id || "Sem responsável";
function anel(pct, cor, tam){
  tam = tam || 64; const r = tam / 2 - 6, c = 2 * Math.PI * r;
  return '<svg class="pj-anel" width="' + tam + '" height="' + tam + '" viewBox="0 0 ' + tam + ' ' + tam + '"><circle cx="' + tam / 2 + '" cy="' + tam / 2 + '" r="' + r + '" stroke="currentColor" stroke-opacity=".14" stroke-width="7" fill="none"/>'
    + '<circle cx="' + tam / 2 + '" cy="' + tam / 2 + '" r="' + r + '" stroke="' + cor + '" stroke-width="7" fill="none" stroke-linecap="round" stroke-dasharray="' + (c * pct / 100).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 ' + tam / 2 + ' ' + tam / 2 + ')"/>'
    + '<text x="50%" y="50%" dy=".35em" text-anchor="middle">' + pct + '%</text></svg>';
}
function prazoTag(d, feita){
  if(!d) return '<span class="pj-dt">sem prazo</span>';
  const n = dias(d);
  if(feita) return '<span class="pj-dt">' + fmt(d) + '</span>';
  if(n < 0) return '<span class="pj-dt atraso">' + fmt(d) + ' · ' + (-n) + 'd atrasado</span>';
  if(n === 0) return '<span class="pj-dt hoje">hoje</span>';
  if(n <= 7) return '<span class="pj-dt breve">' + fmt(d) + ' · em ' + n + 'd</span>';
  return '<span class="pj-dt">' + fmt(d) + '</span>';
}
const pillSt = s => { const c = stCor(s); return '<span class="pj-st" style="color:' + c[0] + ';background:' + c[1] + '">' + c[2] + ' ' + esc(s) + '</span>'; };
const pillPr = p => p ? '<span class="pj-pr" style="--c:' + ((PRIO[p] || ["#8b96a3"])[0]) + '"><i></i>' + esc(p) + '</span>' : '';

/* ---------- tela ---------- */
function filtrados(){
  const q = pj.q.toLowerCase();
  return pj.dados.projetos.filter(p => (!pj.area || p.area === pj.area) && (!pj.status || p.status === pj.status)
    && (!pj.pessoa || p.coord === pj.pessoa || p.sup === pj.pessoa || p.tarefas.some(t => t.resp === pj.pessoa) || Object.values(p.papeis).some(l => l.includes(pj.pessoa)))
    && (!q || (p.nome + " " + p.desc + " " + p.area + " " + p.tarefas.map(t => t.nome).join(" ")).toLowerCase().includes(q)));
}
function cardProjeto(p){
  const [c, s] = corArea(p.area);
  return '<button type="button" class="pj-card" data-pj="' + esc(p.id) + '" style="--c:' + c + ';--s:' + s + '">'
    + '<div class="pj-card-top"><span class="pj-area">' + esc(p.area) + '</span>' + pillPr(p.prio) + '</div>'
    + '<div class="pj-card-mid"><div><h3>' + esc(p.nome) + '</h3><p>' + esc(p.desc || "Sem descrição.") + '</p></div>' + anel(p.pct, c) + '</div>'
    + '<div class="pj-barra"><i style="width:' + p.pct + '%"></i></div>'
    + '<div class="pj-nums"><span><b>' + p.feitas + '</b>/' + p.total + ' tarefas</span><span><b>' + p.fases.length + '</b> fases</span>' + (p.atrasadas ? '<span class="r"><b>' + p.atrasadas + '</b> atrasadas</span>' : '<span class="g">em dia</span>') + '</div>'
    + (p.atual ? '<div class="pj-atual"><small>Agora</small>' + esc(p.atual.nome) + '</div>' : '')
    + '<div class="pj-card-pe">' + pillSt(p.status) + '<span class="pj-gente">' + pessoa(p.coord, 26) + (p.sup && p.sup !== p.coord ? pessoa(p.sup, 26) : '') + '</span>' + prazoTag(p.prazo) + '</div></button>';
}
function render(main, abasHtml){
  let h = abasHtml + '<div class="pj-head"><div><h1>Projetos</h1><p>Carteira de projetos da Wainer, da mesma base do app Wainer Conecta · Projetos. Atualiza sozinho a cada 5 minutos'
    + (pj.meta ? ' · última mudança em ' + new Date(pj.meta.atualizado_em).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}) : '') + '.</p></div>'
    + '<div class="pj-acoes"><button class="chip" type="button" data-pj-recarregar="1">Atualizar</button><a class="btn" href="' + PLANILHA + '" target="_blank" rel="noopener">Planilha</a><a class="btn primary" href="' + APP + '" target="_blank" rel="noopener">Abrir o app de projetos</a></div></div>';
  if(pj.erro){ main.innerHTML = h + '<div class="empty">Não consegui ler os projetos: ' + esc(pj.erro) + '</div>'; return; }
  if(!pj.dados){ main.innerHTML = h + '<p class="hint">Carregando…</p>'; if(!pj.carregando) ler().then(() => render(main, abasHtml)); return; }
  if(!pj.dados.projetos.length){ main.innerHTML = h + '<div class="empty">O espelho ainda está vazio. Ele é preenchido pelo fluxo “PORTAL · Projetos Wainer Conecta” do n8n em até 5 minutos.</div>'; return; }
  const D = pj.dados, H = hoje();
  const and = D.projetos.filter(p => p.status === "Em andamento").length;
  const abertas = D.ativs.filter(t => !t.feita), atras = abertas.filter(t => t.atrasada), semana = abertas.filter(t => t.prazo && dias(t.prazo) >= 0 && dias(t.prazo) <= 7);
  const feitas = D.ativs.length - abertas.length;
  h += '<div class="pj-kpis">'
    + '<div class="pj-k k1"><span>Projetos</span><b>' + D.projetos.length + '</b><small>' + and + ' em andamento</small></div>'
    + '<div class="pj-k k2"><span>Tarefas concluídas</span><b>' + feitas + '</b><small>de ' + D.ativs.length + ' · ' + (D.ativs.length ? Math.round(feitas / D.ativs.length * 100) : 0) + '%</small></div>'
    + '<div class="pj-k k3"><span>Vencem em 7 dias</span><b>' + semana.length + '</b><small>tarefas abertas</small></div>'
    + '<div class="pj-k k4"><span>Em atraso</span><b>' + atras.length + '</b><small>pedem atenção</small></div></div>';
  // status em barra empilhada
  const porSt = {}; D.projetos.forEach(p => porSt[p.status] = (porSt[p.status] || 0) + 1);
  h += '<div class="pj-stbar">' + Object.entries(porSt).map(([s, n]) => '<i style="flex:' + n + ';background:' + stCor(s)[0] + '" title="' + esc(s) + ': ' + n + '"></i>').join("") + '</div>'
    + '<div class="pj-stleg">' + Object.entries(porSt).map(([s, n]) => '<button type="button" class="pj-lg" data-pj-st="' + esc(s) + '" aria-pressed="' + (pj.status === s) + '"><i style="background:' + stCor(s)[0] + '"></i>' + esc(s) + ' <b>' + n + '</b></button>').join("") + '</div>';
  // filtros
  const areas = [...new Set(D.projetos.map(p => p.area))].sort();
  const gente = [...new Set(D.projetos.flatMap(p => [p.coord, p.sup].concat(p.tarefas.map(t => t.resp))).filter(x => x && D.pessoas[x]))].sort((a, b) => nomeP(a).localeCompare(nomeP(b)));
  h += '<div class="bar pj-bar"><input type="search" id="pj-q" placeholder="Buscar projeto ou tarefa" value="' + esc(pj.q) + '">'
    + '<button type="button" class="pj-ch" data-pj-area="" aria-pressed="' + (!pj.area) + '">Todas as áreas</button>'
    + areas.map(a => { const [c, s] = corArea(a); return '<button type="button" class="pj-ch" data-pj-area="' + esc(a) + '" aria-pressed="' + (pj.area === a) + '" style="--c:' + c + ';--s:' + s + '">' + esc(a) + '</button>'; }).join("")
    + '<select class="sel" id="pj-pessoa"><option value="">Todas as pessoas</option>' + gente.map(id => '<option value="' + esc(id) + '"' + (pj.pessoa === id ? ' selected' : '') + '>' + esc(nomeP(id)) + '</option>').join("") + '</select>'
    + (pj.status ? '<button class="chip" type="button" data-pj-st="" aria-pressed="true">' + esc(pj.status) + ' ✕</button>' : '') + '</div>';
  const lista = filtrados();
  h += '<div class="pj-grid">' + (lista.map(cardProjeto).join("") || '<div class="empty">Nenhum projeto com esse filtro.</div>') + '</div>';
  // prazos e equipe
  const visIds = new Set(lista.map(p => p.id));
  const doFiltro = t => visIds.has(t.proj) && (!pj.pessoa || t.resp === pj.pessoa);
  const prox = abertas.filter(doFiltro).filter(t => t.prazo).sort((a, b) => a.prazo - b.prazo);
  const linhaT = t => { const p = D.projetos.find(x => x.id === t.proj) || {}; const c = corArea(p.area)[0];
    return '<li class="' + (t.atrasada ? 'r' : '') + '"><i style="background:' + c + '"></i><div><b>' + esc(t.nome) + '</b><small>' + esc(p.nome || "") + ' · ' + esc(nomeP(t.resp)) + '</small></div>' + prazoTag(t.prazo) + '</li>'; };
  const atrasF = prox.filter(t => t.atrasada), breve = prox.filter(t => !t.atrasada).slice(0, 12);
  h += '<div class="pj-dois"><section class="panel"><h2>Prazos</h2><p>Tarefas abertas com prazo, das mais urgentes para as próximas.</p>'
    + (atrasF.length ? '<h3 class="pj-sub r">Atrasadas (' + atrasF.length + ')</h3><ul class="pj-tl">' + atrasF.slice(0, 8).map(linhaT).join("") + '</ul>' + (atrasF.length > 8 ? '<p class="hint">+' + (atrasF.length - 8) + ' atrasadas. Abra um projeto para ver todas.</p>' : '') : '')
    + '<h3 class="pj-sub g">Próximas</h3><ul class="pj-tl">' + (breve.map(linhaT).join("") || '<li class="hint">Nenhuma tarefa com prazo à frente.</li>') + '</ul></section>';
  // carga por pessoa
  const carga = {}; abertas.filter(doFiltro).forEach(t => { const k = t.resp || ""; const c = carga[k] = carga[k] || {ab: 0, at: 0}; c.ab++; if(t.atrasada) c.at++; });
  const mx = Math.max(1, ...Object.values(carga).map(c => c.ab));
  h += '<section class="panel"><h2>Equipe</h2><p>Tarefas abertas por responsável; o vermelho é a parte em atraso. Clique para filtrar.</p><div class="pj-eq">'
    + Object.entries(carga).sort((a, b) => b[1].ab - a[1].ab).map(([id, c]) => '<button type="button" class="pj-eqi" data-pj-pessoa="' + esc(id) + '" aria-pressed="' + (pj.pessoa === id) + '">' + (id ? pessoa(id, 34) : '<span class="pj-av" style="width:34px;height:34px;background:#8b96a3">?</span>')
      + '<div><b>' + esc(nomeP(id)) + '</b><small>' + esc((D.pessoas[id] || {}).funcao || "") + '</small><div class="pj-cg"><i style="width:' + ((c.ab - c.at) / mx * 100) + '%"></i><i class="r" style="width:' + (c.at / mx * 100) + '%"></i></div></div><span class="n">' + c.ab + (c.at ? '<small>' + c.at + ' atras.</small>' : '') + '</span></button>').join("")
    + '</div></section></div>';
  // histórico
  if(D.hist.length) h += '<section class="panel"><h2>Movimentações recentes</h2><ul class="pj-hist">' + D.hist.slice(0, 12).map(x => '<li><time>' + (x.quando ? x.quando.toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}) : "") + '</time>' + esc(x.txt) + '</li>').join("") + '</ul></section>';
  main.innerHTML = h;
  const qi = document.getElementById("pj-q"); qi.addEventListener("input", () => { pj.q = qi.value; const pos = qi.selectionStart; render(main, abasHtml); const n = document.getElementById("pj-q"); n.focus(); n.setSelectionRange(pos, pos); });
  document.getElementById("pj-pessoa").onchange = e => { pj.pessoa = e.target.value; render(main, abasHtml); };
}

function detalhe(id){
  const p = pj.dados.projetos.find(x => x.id === id); if(!p) return;
  const [c, s] = corArea(p.area); const dlg = document.getElementById("dlg-mp");
  const papeis = Object.entries(p.papeis).map(([papel, ids]) => '<div class="pj-papel"><small>' + esc(papel) + '</small><span>' + ids.map(i => pessoa(i, 26) + '<em>' + esc(nomeP(i)) + '</em>').join("") + '</span></div>').join("");
  let h = '<div class="pj-dh" style="--c:' + c + ';--s:' + s + '"><div><span class="pj-area">' + esc(p.area) + '</span><h2>' + esc(p.nome) + '</h2><p>' + esc(p.desc || "") + '</p>'
    + '<div class="pj-dtags">' + pillSt(p.status) + pillPr(p.prio) + '<span class="pj-dt">início ' + fmt(p.inicio) + '</span>' + prazoTag(p.prazo) + '</div></div>' + anel(p.pct, c, 84) + '</div>'
    + (papeis ? '<div class="pj-papeis">' + papeis + '</div>' : '')
    + '<div class="pj-fases">' + p.fases.map((f, i) => { const pc = f.tarefas.length ? Math.round(f.feitas / f.tarefas.length * 100) : 0;
      return '<details' + (pc < 100 && (f.atrasadas || f.tarefas.some(t => t.atual)) ? ' open' : '') + ' style="--c:' + c + '"><summary><span class="pj-fn">' + (i + 1) + '</span><div><b>' + esc(f.nome) + '</b><div class="pj-barra fina"><i style="width:' + pc + '%"></i></div></div>'
        + '<span class="pj-fx">' + f.feitas + '/' + f.tarefas.length + (f.atrasadas ? ' · <em>' + f.atrasadas + ' atras.</em>' : '') + '</span>' + prazoTag(f.prazo, pc === 100) + '</summary>'
        + (f.desc ? '<p class="pj-fd">' + esc(f.desc) + '</p>' : '')
        + '<ul class="pj-tasks">' + f.tarefas.map(t => '<li class="' + (t.feita ? 'ok' : t.atrasada ? 'r' : '') + (t.atual ? ' atual' : '') + '"><span class="pj-ck">' + (t.feita ? '✓' : '') + '</span><div><b>' + esc(t.nome) + '</b>'
          + (t.atual ? ' <span class="pj-agora">agora</span>' : '') + '<small>' + (t.resp ? esc(nomeP(t.resp)) : 'sem responsável') + (t.prio ? ' · ' + esc(t.prio) : '') + '</small>'
          + (t.notas ? '<details class="pj-nt"><summary>Anotações</summary><pre>' + esc(t.notas) + '</pre></details>' : '') + '</div>' + prazoTag(t.prazo, t.feita) + '</li>').join("") + '</ul></details>'; }).join("") + '</div>'
    + '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:18px"><a class="btn" href="' + APP + '" target="_blank" rel="noopener" style="text-decoration:none">Editar no app de projetos</a><button class="btn primary" type="button" data-fechar="1">Fechar</button></div>';
  dlg.innerHTML = '<div class="dlg">' + h + '</div>'; dlg.showModal();
}

function clique(e, rerender){
  const c = e.target.closest("[data-pj]"); if(c){ detalhe(c.dataset.pj); return true; }
  const a = e.target.closest("[data-pj-area]"); if(a){ pj.area = a.dataset.pjArea; rerender(); return true; }
  const s = e.target.closest("[data-pj-st]"); if(s){ pj.status = pj.status === s.dataset.pjSt ? "" : s.dataset.pjSt; rerender(); return true; }
  const g = e.target.closest("[data-pj-pessoa]"); if(g){ pj.pessoa = pj.pessoa === g.dataset.pjPessoa ? "" : g.dataset.pjPessoa; rerender(); return true; }
  if(e.target.closest("[data-pj-recarregar]")){ pj.dados = null; rerender(); return true; }
  return false;
}

window.ProjetosAba = {
  render(main, abasHtml){ P = window.Portal; esc = P.esc; render(main, abasHtml); },
  clique
};
})();
