/* Aba Projetos (Integrações): gestão de projetos da Wainer, lida e gravada direto no Supabase
   (proj_projetos, proj_fases, proj_atividades, proj_pessoas, proj_participantes, proj_historico).
   Ler exige integracoes.projetos; criar, alterar e apagar exige integracoes.projetos_editar.
   Substitui o app antigo Wainer Conecta (planilha Wainer_Conecta_Base_Online), que ficou desligado em 14/12/2026. */
(function(){
"use strict";

/* cores por área (cada projeto ganha a cor da sua área) */
const AREAS = {}; /* manual de cores: área não tem cor própria; todas em Verde Wainer */
const COR_EXTRA = [["var(--marca)", "var(--marca-suave)"]];
const STATUS = {
  "Em andamento": ["var(--marca)", "var(--marca-suave)", "▶"], "Aguardando retorno": ["var(--atencao-texto)", "var(--atencao-suave)", "⏳"], "Apenas apoio": ["var(--texto-suave)", "var(--superficie-2)", "🤝"],
  "Pausado": ["var(--texto-suave)", "var(--superficie-2)", "⏸"], "A fazer": ["var(--texto)", "var(--superficie-2)", "○"], "Concluído": ["var(--ok)", "var(--ok-suave)", "✓"], "Cancelado": ["var(--critico-texto)", "var(--critico-suave)", "✕"]
};
const PRIO = {"Crítica": ["var(--critico)", 4], "Alta": ["var(--atencao)", 3], "Média": ["var(--texto-suave)", 2], "Baixa": ["var(--dado-outros)", 1]};

const pj = {dados: null, erro: null, meta: null, area: "", status: "", q: "", pessoa: "", aberto: null, carregando: false, todos: false};
/* PODE = editar todos os projetos (integracoes.projetos_editar). Em Minha área › Meus projetos (MODO "pessoal") qualquer pessoa
   cria projetos e edita os que criou, coordena, supervisiona ou de que participa (regras proj_edita no banco). */
let P, esc, PODE = false, MAIN = null, ABAS_HTML = "", MODO = "", ME = "", VE_TODOS = false, SINC = false;
const EU_IDS = new Set();
/* papéis da equipe: todos veem o projeto inteiro; "Visualização" (só visualiza) não edita */
const PAPEIS = [["Coordenação", "Coordenação · edita"], ["Supervisão", "Supervisão · edita"], ["Apoio técnico", "Apoio técnico · edita"], ["Operação", "Operação · edita"], ["Visualização", "Só visualiza"]];
const meu = p => !!p && (String(p.raw.criado_por || "").toLowerCase() === ME || EU_IDS.has(p.coord) || EU_IDS.has(p.sup) || Object.entries(p.papeis).some(([pp, l]) => pp !== "Visualização" && l.some(i => EU_IDS.has(i))));
const criadorId = p => { const e = String(p.raw.criado_por || "").toLowerCase(); return e ? (Object.values(pj.dados.pessoas).find(x => x.email === e) || {}).id : null; };
/* todos os envolvidos: quem criou, coordenação, supervisão, equipe e quem tem tarefa */
function envolvidos(p){
  const m = new Map(), add = (id, papel) => { if(id && pj.dados.pessoas[id] && !m.has(id)) m.set(id, papel); };
  add(criadorId(p), "Criou o projeto"); add(p.coord, "Coordenação"); add(p.sup, "Supervisão");
  PAPEIS.forEach(([pp]) => (p.papeis[pp] || []).forEach(i => add(i, pp === "Visualização" ? "Só visualiza" : pp)));
  p.tarefas.forEach(t => add(t.resp, "Tem tarefa"));
  return [...m.entries()];
}
/* grava a equipe pela diferença (assim ninguém perde o acesso no meio da gravação nem recebe aviso repetido) */
async function salvarEquipe(pid, novos, velhos){
  const k = x => x[0] + "|" + x[1], nv = new Set(novos.map(k)), vl = new Set(velhos.map(k));
  const entra = [...new Map(novos.filter(x => !vl.has(k(x))).map(x => [k(x), {projeto_id: pid, pessoa_id: x[0], papel: x[1]}])).values()];
  if(entra.length){ const r = await P.sb.from("proj_participantes").insert(entra); if(r.error) throw r.error; }
  for(const x of velhos.filter(x => !nv.has(k(x)))){ const r = await P.sb.from("proj_participantes").delete().eq("projeto_id", pid).eq("pessoa_id", x[0]).eq("papel", x[1]); if(r.error) throw r.error; }
}
const pode = p => PODE || meu(p);
const relacionado = p => meu(p) || p.tarefas.some(t => EU_IDS.has(t.resp)) || Object.values(p.papeis).some(l => l.some(i => EU_IDS.has(i)));
const podeMarcar = t => { const p = pj.dados.projetos.find(x => x.id === t.proj); return pode(p) || EU_IDS.has(t.resp); };
const novoId = pre => pre + Math.random().toString(36).slice(2, 11);
const hoje = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const data = s => { if(!s) return null; const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/) || String(s).match(/^(\d{2})\/(\d{2})\/(\d{4})/); if(!m) return null; return m[1].length === 4 ? new Date(+m[1], m[2] - 1, +m[3]) : new Date(+m[3], m[2] - 1, +m[1]); };
const fmt = d => d ? d.toLocaleDateString("pt-BR", {day: "2-digit", month: "short"}).replace(".", "") : "sem prazo";
const dias = d => d ? Math.round((d - hoje()) / 864e5) : null;
const sim = v => /^(true|verdadeiro|sim|1|x)$/i.test(String(v || "").trim());
function corArea(a){ if(AREAS[a]) return AREAS[a]; let h = 0; for(const c of String(a || "")) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COR_EXTRA[h % COR_EXTRA.length]; }
const stCor = s => STATUS[s] || ["var(--texto-suave)", "var(--superficie-2)", "•"];

/* ---------- dados ---------- */
async function tudo(t, ordem){ let out = [], de = 0; for(;;){ let q = P.sb.from(t).select("*").range(de, de + 999); if(ordem) q = q.order(ordem); const {data, error} = await q; if(error) throw error; out = out.concat(data); if(data.length < 1000) return out; de += 1000; } }
async function ler(){
  pj.carregando = true; pj.erro = null;
  try{
    if(MODO === "pessoal" && !SINC){ SINC = true; try{ await P.sb.rpc("proj_sincronizar_pessoas"); }catch(_){} }
    const [pes, pro, fas, atv, par, his] = await Promise.all([tudo("proj_pessoas", "nome"), tudo("proj_projetos", "ordem"), tudo("proj_fases", "ordem"), tudo("proj_atividades", "ordem"), tudo("proj_participantes"),
      P.sb.from("proj_historico").select("*").order("quando", {ascending: false}).limit(40).then(r => { if(r.error) throw r.error; return r.data; })]);
    pj.dados = montar(pes, pro, fas, atv, par, his);
  }catch(e){ pj.erro = e.message || String(e); }
  pj.carregando = false;
}
function montar(pes, pro, fas, atv, par, his){
  const pessoas = {}; pes.forEach(p => pessoas[p.id] = {id: p.id, nome: p.nome, vinculo: p.vinculo, funcao: p.funcao, foto: p.foto_url, ativo: p.ativo, email: String(p.email || "").toLowerCase()});
  EU_IDS.clear(); pes.forEach(p => { if(ME && String(p.email || "").toLowerCase() === ME) EU_IDS.add(p.id); });
  const H = hoje();
  const ativs = atv.map(t => { const pr = data(t.prazo);
    return {id: t.id, proj: t.projeto_id, fase: t.fase_id, nome: t.nome, resp: t.responsavel, prio: t.prioridade, inicio: data(t.inicio), prazo: pr, feita: t.concluida, feitaEm: t.concluida_em, atual: t.atual, notas: t.notas, ordem: t.ordem || 0, atrasada: !t.concluida && pr && pr < H, raw: t}; });
  const fases = fas.map(f => ({id: f.id, proj: f.projeto_id, nome: f.nome, desc: f.descricao, status: f.status, prazo: data(f.prazo), ordem: f.ordem || 0, raw: f}));
  const projetos = pro.map(p => {
    const ts = ativs.filter(t => t.proj === p.id), fe = ts.filter(t => t.feita).length;
    const fs = fases.filter(f => f.proj === p.id).sort((a, b) => a.ordem - b.ordem).map(f => { const tf = ts.filter(t => t.fase === f.id).sort((a, b) => a.ordem - b.ordem); return Object.assign(f, {tarefas: tf, feitas: tf.filter(t => t.feita).length, atrasadas: tf.filter(t => t.atrasada).length}); });
    const soltas = ts.filter(t => !t.fase || !fs.some(f => f.id === t.fase));
    if(soltas.length) fs.push({id: "", proj: p.id, nome: "Sem fase", tarefas: soltas, feitas: soltas.filter(t => t.feita).length, atrasadas: soltas.filter(t => t.atrasada).length, ordem: 9999, virtual: true});
    const papeis = {}; par.filter(x => x.projeto_id === p.id).forEach(x => (papeis[x.papel] = papeis[x.papel] || []).includes(x.pessoa_id) || papeis[x.papel].push(x.pessoa_id));
    return {id: p.id, nome: p.nome, desc: p.descricao, area: p.area || "Sem área", status: p.status || "A fazer", prio: p.prioridade, inicio: data(p.inicio), prazo: data(p.prazo),
      coord: p.coordenador, sup: p.supervisor, ordem: p.ordem || 0, fases: fs, tarefas: ts, feitas: fe, total: ts.length, pct: ts.length ? Math.round(fe / ts.length * 100) : 0,
      atrasadas: ts.filter(t => t.atrasada).length, atual: ts.find(t => t.atual && !t.feita), papeis, raw: p};
  }).sort((a, b) => a.ordem - b.ordem);
  const hist = his.map(h => ({quando: h.quando ? new Date(h.quando) : null, txt: h.descricao, autor: h.autor}));
  return {projetos, pessoas, ativs, hist};
}

/* ---------- gravação ---------- */
async function gravar(fn, evento, projId){
  try{
    const r = await fn(); if(r && r.error) throw r.error;
    if(evento) await P.sb.from("proj_historico").insert({descricao: evento, projeto_id: projId || null});
    await ler(); redesenhar(); return true;
  }catch(e){ aviso("Não consegui salvar: " + (e.message || e)); await ler(); redesenhar(); return false; }
}
function aviso(t){ let el = document.getElementById("pj-toast"); if(!el){ el = document.createElement("div"); el.id = "pj-toast"; el.className = "pj-toast"; document.body.appendChild(el); } el.textContent = t; el.classList.add("on"); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("on"), 3500); }
const iso = v => v ? v : null;
const nv = v => (v == null || String(v).trim() === "") ? null : String(v).trim();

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
    + '<circle cx="' + tam / 2 + '" cy="' + tam / 2 + '" r="' + r + '" style="stroke:' + cor + '" stroke-width="7" fill="none" stroke-linecap="round" stroke-dasharray="' + (c * pct / 100).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 ' + tam / 2 + ' ' + tam / 2 + ')"/>'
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
const pillPr = p => p ? '<span class="pj-pr" style="--c:' + ((PRIO[p] || ["var(--dado-outros)"])[0]) + '"><i></i>' + esc(p) + '</span>' : '';

/* ---------- tela ---------- */
const doPessoa = p => p.coord === pj.pessoa || p.sup === pj.pessoa || p.tarefas.some(t => t.resp === pj.pessoa) || Object.values(p.papeis).some(l => l.includes(pj.pessoa));
function filtrados(){
  const q = pj.q.toLowerCase();
  return pj.dados.projetos.filter(p => (MODO !== "pessoal" || pj.todos || relacionado(p)) && (!pj.area || p.area === pj.area) && (!pj.status || p.status === pj.status)
    && (!pj.pessoa || doPessoa(p))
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
    + '<div class="pj-card-pe">' + pillSt(p.status) + (() => { const env = envolvidos(p).map(x => x[0]); return '<span class="pj-gente" title="' + esc(env.length + (env.length === 1 ? ' envolvido' : ' envolvidos') + ': ' + env.map(nomeP).join(", ")) + '">' + env.slice(0, 4).map(i => pessoa(i, 26)).join("") + (env.length > 4 ? '<span class="pj-av pj-mais" style="width:26px;height:26px">+' + (env.length - 4) + '</span>' : '') + '</span>'; })() + prazoTag(p.prazo) + '</div></button>';
}
function redesenhar(){ if(MAIN && document.body.contains(MAIN) && /^#projetos(\/|$)/.test(location.hash)) render(MAIN, ABAS_HTML); if(pj.aberto && document.getElementById("dlg-mp").open) detalhe(pj.aberto); }
/* ---------- Minha área › Meus projetos: visão simples (cards + minhas próximas tarefas) ---------- */
function meuPapel(p){
  if(String(p.raw.criado_por || "").toLowerCase() === ME) return "Você criou";
  if(EU_IDS.has(p.coord)) return "Você coordena"; if(EU_IDS.has(p.sup)) return "Você supervisiona";
  for(const [pp, l] of Object.entries(p.papeis)) if(l.some(i => EU_IDS.has(i))) return pp === "Visualização" ? "Você acompanha" : "Você está na equipe";
  if(p.tarefas.some(t => EU_IDS.has(t.resp))) return "Você tem tarefas"; return "";
}
function cardPessoal(p){
  const env = envolvidos(p).map(x => x[0]), minhas = p.tarefas.filter(t => EU_IDS.has(t.resp) && !t.feita);
  const prox = p.tarefas.filter(t => !t.feita).sort((a, b) => (a.prazo ? a.prazo - 0 : 9e15) - (b.prazo ? b.prazo - 0 : 9e15))[0];
  const papel = meuPapel(p), fim = /Concluído|Cancelado/.test(p.status);
  return '<button type="button" class="pjp-card' + (fim ? ' fim' : '') + '" data-pj="' + esc(p.id) + '">'
    + '<div class="pjp-top">' + pillSt(p.status) + (p.atrasadas ? '<span class="pjp-atr">' + p.atrasadas + ' atrasada' + (p.atrasadas > 1 ? 's' : '') + '</span>' : '') + '<span class="pjp-pz">' + (p.prazo ? 'até ' + fmt(p.prazo) : '') + '</span></div>'
    + '<h3>' + esc(p.nome) + '</h3>' + (p.desc ? '<p>' + esc(p.desc) + '</p>' : '')
    + '<div class="pjp-prog"><div class="pj-barra"><i style="width:' + p.pct + '%"></i></div><span><b>' + p.pct + '%</b> · ' + p.feitas + ' de ' + p.total + ' tarefas</span></div>'
    + (minhas.length ? '<div class="pjp-minhas">✋ <b>' + minhas.length + '</b> ' + (minhas.length === 1 ? 'tarefa sua' : 'tarefas suas') + ' em aberto</div>' : prox ? '<div class="pjp-prox"><small>Próxima</small>' + esc(prox.nome) + '</div>' : (p.total ? '' : '<div class="pjp-prox"><small>Comece</small>Abra o projeto e crie a primeira tarefa</div>'))
    + '<div class="pjp-pe"><span class="pj-gente">' + env.slice(0, 5).map(i => pessoa(i, 26)).join("") + (env.length > 5 ? '<span class="pj-av pj-mais" style="width:26px;height:26px">+' + (env.length - 5) + '</span>' : '') + '</span>'
    + '<span class="pjp-env">' + (env.length > 1 ? 'Compartilhado · ' + env.length : 'Só você') + '</span>' + (papel ? '<span class="pjp-papel">' + esc(papel) + '</span>' : '') + '</div></button>';
}
function renderPessoal(main, abasHtml){
  const D = pj.dados, q = pj.q.toLowerCase();
  const base = D.projetos.filter(p => pj.todos || relacionado(p));
  const criei = p => String(p.raw.criado_por || "").toLowerCase() === ME || EU_IDS.has(p.coord);
  const abas = [["", "Todos", base], ["meus", "Que eu criei ou coordeno", base.filter(criei)], ["comigo", "Compartilhados comigo", base.filter(p => !criei(p))]];
  const aba = abas.find(a => a[0] === (pj.aba || "")) || abas[0];
  const lista = aba[2].filter(p => !q || (p.nome + " " + (p.desc || "") + " " + p.tarefas.map(t => t.nome).join(" ")).toLowerCase().includes(q));
  const ativos = lista.filter(p => !/Concluído|Cancelado/.test(p.status)), fechados = lista.filter(p => /Concluído|Cancelado/.test(p.status));
  const minhas = D.ativs.filter(t => EU_IDS.has(t.resp) && !t.feita && base.some(p => p.id === t.proj)).sort((a, b) => (a.prazo ? a.prazo - 0 : 9e15) - (b.prazo ? b.prazo - 0 : 9e15));
  let h = abasHtml + '<div class="pjp-head"><div><h1>Meus projetos</h1><p>Organize trabalhos maiores em <b>fases</b> e <b>tarefas</b>, escolha quem faz cada uma e compartilhe com os envolvidos. As tarefas aparecem em <b>Minhas tarefas</b> de cada responsável.</p></div>'
    + '<button class="btn primary" type="button" data-pj-novo="1">+ Novo projeto</button></div>';
  if(!base.length){
    main.innerHTML = h + '<div class="pjp-vazio"><b>Você ainda não tem projetos</b><ol><li><span>1</span>Crie o projeto e dê um prazo</li><li><span>2</span>Divida em fases (ex.: Planejamento, Execução)</li><li><span>3</span>Crie as tarefas e escolha o responsável</li><li><span>4</span>Compartilhe com quem está envolvido</li></ol><button class="btn primary" type="button" data-pj-novo="1">+ Criar meu primeiro projeto</button>'
      + (VE_TODOS ? '<button class="chip" type="button" data-pj-todos="1">Ver todos os projetos da empresa</button>' : '') + '</div>'; return; }
  h += '<div class="pjp-bar"><div class="mi-seg" role="group">' + abas.map(([k, n, l]) => '<button type="button" data-pj-aba="' + k + '" aria-pressed="' + (aba[0] === k) + '">' + n + ' <small>' + l.length + '</small></button>').join("") + '</div>'
    + '<input type="search" id="pj-q" placeholder="Buscar projeto ou tarefa" value="' + esc(pj.q) + '">'
    + (VE_TODOS ? '<button class="chip" type="button" data-pj-todos="1" aria-pressed="' + pj.todos + '">' + (pj.todos ? '✓ Todos da empresa' : 'Ver todos da empresa') + '</button>' : '') + '</div>';
  h += '<div class="pjp-dois"><div>' + (ativos.length ? '<div class="pjp-grid">' + ativos.map(cardPessoal).join("") + '</div>' : '<div class="empty">Nenhum projeto em andamento aqui.</div>')
    + (fechados.length ? '<details class="pjp-fechados"><summary>Concluídos e cancelados (' + fechados.length + ')</summary><div class="pjp-grid">' + fechados.map(cardPessoal).join("") + '</div></details>' : '') + '</div>'
    + '<aside class="pjp-side"><h2>Minhas próximas tarefas</h2>' + (minhas.length ? '<ul class="pjp-tl">' + minhas.slice(0, 12).map(t => { const p = D.projetos.find(x => x.id === t.proj) || {};
        return '<li><button type="button" class="pj-ck mini" data-pj-ck="' + esc(t.id) + '" title="Concluir" aria-label="Concluir"></button><div data-pj="' + esc(t.proj) + '" role="button" tabindex="0"><b>' + esc(t.nome) + '</b><small>' + esc(p.nome || "") + '</small></div>' + prazoTag(t.prazo) + '</li>'; }).join("") + '</ul>'
        + (minhas.length > 12 ? '<p class="hint">+' + (minhas.length - 12) + ' em Minhas tarefas</p>' : '') : '<p class="hint">Nenhuma tarefa sua em aberto nos projetos.</p>') + '<a class="pjp-ver" href="#tarefas">Ver em Minhas tarefas →</a></aside></div>';
  main.innerHTML = h;
  const qi = document.getElementById("pj-q"); qi.addEventListener("input", () => { pj.q = qi.value; const pos = qi.selectionStart; render(main, abasHtml); const n = document.getElementById("pj-q"); n.focus(); n.setSelectionRange(pos, pos); });
}
function render(main, abasHtml){
  MAIN = main; ABAS_HTML = abasHtml;
  if(MODO === "pessoal"){
    if(pj.erro){ main.innerHTML = abasHtml + '<div class="empty">Não consegui ler os projetos: ' + esc(pj.erro) + '</div>'; return; }
    if(!pj.dados){ main.innerHTML = abasHtml + '<h1>Meus projetos</h1><p class="hint">Carregando…</p>'; if(!pj.carregando) ler().then(() => render(main, abasHtml)); return; }
    renderPessoal(main, abasHtml); return;
  }
  const pessoal = MODO === "pessoal";
  let h = abasHtml + '<div class="pj-head"><div><h1>' + (pessoal ? 'Meus projetos' : 'Projetos') + '</h1><p>' + (pessoal ? 'Projetos que você criou ou de que participa. Divida em fases e tarefas e escolha o responsável de cada tarefa: ela entra em <b>Minhas tarefas</b> de quem for o responsável.'
      : 'Carteira de projetos da Wainer: fases, tarefas, prazos e quem faz o quê. ' + (PODE ? 'Clique num projeto para editar e marcar as tarefas.' : 'Você pode ver; para editar, peça a permissão "Editar projetos".')) + '</p></div>'
    + '<div class="pj-acoes"><button class="chip" type="button" data-pj-recarregar="1">Atualizar</button>' + (pessoal && VE_TODOS ? '<button class="chip" type="button" data-pj-todos="1" aria-pressed="' + pj.todos + '">' + (pj.todos ? 'Mostrando todos os projetos' : 'Ver todos os projetos') + '</button>' : '')
    + (PODE ? '<button class="btn" type="button" data-pj-pessoas="1">Pessoas</button>' : '') + (PODE || pessoal ? '<button class="btn primary" type="button" data-pj-novo="1">+ Novo projeto</button>' : '') + '</div></div>';
  if(pj.erro){ main.innerHTML = h + '<div class="empty">Não consegui ler os projetos: ' + esc(pj.erro) + '</div>'; return; }
  if(!pj.dados){ main.innerHTML = h + '<p class="hint">Carregando…</p>'; if(!pj.carregando) ler().then(() => render(main, abasHtml)); return; }
  const D = pj.dados;
  if(pessoal && !filtrados().length && !pj.q && !pj.area && !pj.status && !pj.pessoa){
    main.innerHTML = h + '<div class="pj-vazio"><b>Você ainda não tem projetos.</b><p>Crie um projeto para organizar um trabalho maior em fases e tarefas, com prazos e responsáveis. As tarefas aparecem em Minhas tarefas de cada responsável.</p><button class="btn primary" type="button" data-pj-novo="1">+ Criar meu primeiro projeto</button></div>'; return; }
  // pessoas que aparecem nos projetos (para o filtro dos números)
  const gente = [...new Set(D.projetos.flatMap(p => [p.coord, p.sup].concat(p.tarefas.map(t => t.resp), ...Object.values(p.papeis))).filter(x => x && D.pessoas[x]))]
    .sort((a, b) => D.ativs.filter(t => t.resp === b && !t.feita).length - D.ativs.filter(t => t.resp === a && !t.feita).length || nomeP(a).localeCompare(nomeP(b)));
  h += '<div class="pj-quem"><span class="pj-quem-t">Ver os números de</span><button type="button" class="pj-pc" data-pj-pessoa="" aria-pressed="' + (!pj.pessoa) + '"><span class="pj-av" style="width:26px;height:26px;background:var(--brand)">✦</span>Todos</button>'
    + gente.map(id => { const pn = nomeP(id).split(" ")[0], rep = gente.filter(x => nomeP(x).split(" ")[0] === pn).length > 1;
      return '<button type="button" class="pj-pc" data-pj-pessoa="' + esc(id) + '" aria-pressed="' + (pj.pessoa === id) + '">' + pessoa(id, 26) + esc(rep ? nomeP(id) : pn) + '</button>'; }).join("") + '</div>';
  // os números seguem os filtros de pessoa, área, status e busca
  const listaK = filtrados(), visK = new Set(listaK.map(p => p.id));
  const tk = D.ativs.filter(t => visK.has(t.proj) && (!pj.pessoa || t.resp === pj.pessoa));
  const and = listaK.filter(p => p.status === "Em andamento").length;
  const abertasK = tk.filter(t => !t.feita), atrasK = abertasK.filter(t => t.atrasada), semanaK = abertasK.filter(t => t.prazo && dias(t.prazo) >= 0 && dias(t.prazo) <= 7);
  const feitasK = tk.length - abertasK.length;
  const quem = pj.pessoa ? nomeP(pj.pessoa) : "";
  h += '<div class="pj-kpis">'
    + '<div class="pj-k k1"><span>' + (quem ? 'Projetos com ' + esc(quem) : 'Projetos') + '</span><b>' + listaK.length + '</b><small>' + and + ' em andamento</small></div>'
    + '<div class="pj-k k2"><span>Tarefas concluídas' + (quem ? ' · ' + esc(quem) : '') + '</span><b>' + feitasK + '</b><small>de ' + tk.length + ' · ' + (tk.length ? Math.round(feitasK / tk.length * 100) : 0) + '%</small></div>'
    + '<div class="pj-k k3"><span>Vencem em 7 dias' + (quem ? ' · ' + esc(quem) : '') + '</span><b>' + semanaK.length + '</b><small>tarefas abertas</small></div>'
    + '<div class="pj-k k4"><span>Em atraso' + (quem ? ' · ' + esc(quem) : '') + '</span><b>' + atrasK.length + '</b><small>' + (abertasK.length ? abertasK.length + ' abertas no total' : 'pedem atenção') + '</small></div></div>';
  const abertas = D.ativs.filter(t => !t.feita);
  const porSt = {}; D.projetos.filter(p => (!pj.pessoa || doPessoa(p)) && (MODO !== "pessoal" || pj.todos || relacionado(p))).forEach(p => porSt[p.status] = (porSt[p.status] || 0) + 1);
  h += '<div class="pj-stbar">' + Object.entries(porSt).map(([s, n]) => '<i style="flex:' + n + ';background:' + stCor(s)[0] + '" title="' + esc(s) + ': ' + n + '"></i>').join("") + '</div>'
    + '<div class="pj-stleg">' + Object.entries(porSt).map(([s, n]) => '<button type="button" class="pj-lg" data-pj-st="' + esc(s) + '" aria-pressed="' + (pj.status === s) + '"><i style="background:' + stCor(s)[0] + '"></i>' + esc(s) + ' <b>' + n + '</b></button>').join("") + '</div>';
  const areas = [...new Set(D.projetos.map(p => p.area))].sort();
  h += '<div class="bar pj-bar"><input type="search" id="pj-q" placeholder="Buscar projeto ou tarefa" value="' + esc(pj.q) + '">'
    + '<button type="button" class="pj-ch" data-pj-area="" aria-pressed="' + (!pj.area) + '">Todas as áreas</button>'
    + areas.map(a => { const [c, s] = corArea(a); return '<button type="button" class="pj-ch" data-pj-area="' + esc(a) + '" aria-pressed="' + (pj.area === a) + '" style="--c:' + c + ';--s:' + s + '">' + esc(a) + '</button>'; }).join("")
    + (pj.status ? '<button class="chip" type="button" data-pj-st="" aria-pressed="true">' + esc(pj.status) + ' ✕</button>' : '') + '</div>';
  const lista = filtrados();
  h += '<div class="pj-grid">' + (lista.map(cardProjeto).join("") || '<div class="empty">Nenhum projeto com esse filtro.</div>') + '</div>';
  const visIds = new Set(lista.map(p => p.id));
  const doFiltro = t => visIds.has(t.proj) && (!pj.pessoa || t.resp === pj.pessoa);
  const prox = abertas.filter(doFiltro).filter(t => t.prazo).sort((a, b) => a.prazo - b.prazo);
  const linhaT = t => { const p = D.projetos.find(x => x.id === t.proj) || {}; const c = corArea(p.area)[0];
    return '<li class="' + (t.atrasada ? 'r' : '') + '">' + (podeMarcar(t) ? '<button type="button" class="pj-ck mini" data-pj-ck="' + esc(t.id) + '" title="Marcar como concluída" aria-label="Marcar como concluída"></button>' : '<i style="background:' + c + '"></i>')
      + '<div><b>' + esc(t.nome) + '</b><small><span class="pj-dot" style="background:' + c + '"></span>' + esc(p.nome || "") + ' · ' + esc(nomeP(t.resp)) + '</small></div>' + prazoTag(t.prazo) + '</li>'; };
  const atrasF = prox.filter(t => t.atrasada), breve = prox.filter(t => !t.atrasada).slice(0, 12);
  h += '<div class="pj-dois"><section class="panel"><h2>Prazos</h2><p>Tarefas abertas com prazo, das mais urgentes para as próximas.' + (PODE || pessoal ? ' Marque o quadrado para concluir.' : '') + '</p>'
    + (atrasF.length ? '<h3 class="pj-sub r">Atrasadas (' + atrasF.length + ')</h3><ul class="pj-tl">' + atrasF.slice(0, 8).map(linhaT).join("") + '</ul>' + (atrasF.length > 8 ? '<p class="hint">+' + (atrasF.length - 8) + ' atrasadas. Abra um projeto para ver todas.</p>' : '') : '')
    + '<h3 class="pj-sub g">Próximas</h3><ul class="pj-tl">' + (breve.map(linhaT).join("") || '<li class="hint">Nenhuma tarefa com prazo à frente.</li>') + '</ul></section>';
  const carga = {}; abertas.filter(doFiltro).forEach(t => { const k = t.resp || ""; const c = carga[k] = carga[k] || {ab: 0, at: 0}; c.ab++; if(t.atrasada) c.at++; });
  const mx = Math.max(1, ...Object.values(carga).map(c => c.ab));
  h += '<section class="panel"><h2>Equipe</h2><p>Tarefas abertas por responsável; o vermelho é a parte em atraso. Clique para filtrar.</p><div class="pj-eq">'
    + Object.entries(carga).sort((a, b) => b[1].ab - a[1].ab).map(([id, c]) => '<button type="button" class="pj-eqi" data-pj-pessoa="' + esc(id) + '" aria-pressed="' + (pj.pessoa === id) + '">' + (id ? pessoa(id, 34) : '<span class="pj-av" style="width:34px;height:34px;background:var(--dado-outros)">?</span>')
      + '<div><b>' + esc(nomeP(id)) + '</b><small>' + esc((D.pessoas[id] || {}).funcao || "") + '</small><div class="pj-cg"><i style="width:' + ((c.ab - c.at) / mx * 100) + '%"></i><i class="r" style="width:' + (c.at / mx * 100) + '%"></i></div></div><span class="n">' + c.ab + (c.at ? '<small>' + c.at + ' atras.</small>' : '') + '</span></button>').join("")
    + '</div></section></div>';
  if(D.hist.length) h += '<section class="panel"><h2>Movimentações recentes</h2><ul class="pj-hist">' + D.hist.slice(0, 14).map(x => '<li><time>' + (x.quando ? x.quando.toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}) : "") + (x.autor ? ' · ' + esc(String(x.autor).split("@")[0]) : '') + '</time>' + esc(x.txt) + '</li>').join("") + '</ul></section>';
  main.innerHTML = h;
  const qi = document.getElementById("pj-q"); qi.addEventListener("input", () => { pj.q = qi.value; const pos = qi.selectionStart; render(main, abasHtml); const n = document.getElementById("pj-q"); n.focus(); n.setSelectionRange(pos, pos); });
}

/* ---------- detalhe do projeto (com edição) ---------- */
function detalhe(id){
  const p = pj.dados.projetos.find(x => x.id === id); const dlg = document.getElementById("dlg-mp");
  if(!p){ if(dlg.open) dlg.close(); pj.aberto = null; return; }
  pj.aberto = id;
  const [c, s] = corArea(p.area);
  const scroll = dlg.querySelector(".dlg") ? dlg.querySelector(".dlg").scrollTop : 0;
  const abertas = new Set([...dlg.querySelectorAll(".pj-fases>details[open]")].map(d => d.dataset.fase));
  const primeira = !dlg.open;
  const env = envolvidos(p);
  const ed = pode(p);
  const papeis = '<div class="pj-env"><div class="pj-env-t"><b>Envolvidos (' + env.length + ')</b><small>Todos veem o projeto e todas as tarefas.</small>'
    + (ed ? '<button type="button" class="btn sm primary" data-pj-compartilhar="' + esc(p.id) + '">👥 Compartilhar</button>' : '') + '</div><div class="pj-env-l">'
    + env.map(([i, papel]) => '<span class="pj-envp">' + pessoa(i, 28) + '<span><b>' + esc(nomeP(i)) + (EU_IDS.has(i) ? ' (você)' : '') + '</b><small>' + esc(papel) + '</small></span></span>').join("") + '</div></div>';
  let h = '<div class="pj-dh" style="--c:' + c + ';--s:' + s + '"><div><span class="pj-area">' + esc(p.area) + '</span><h2>' + esc(p.nome) + '</h2><p>' + esc(p.desc || "") + '</p>'
    + '<div class="pj-dtags">' + pillSt(p.status) + pillPr(p.prio) + (p.inicio ? '<span class="pj-dt">início ' + fmt(p.inicio) + '</span>' : '') + prazoTag(p.prazo) + '</div>'
    + (ed ? '<div class="pj-ed"><button type="button" class="pj-eb" data-pj-editproj="' + esc(p.id) + '">✎ Editar projeto</button><button type="button" class="pj-eb" data-pj-novafase="' + esc(p.id) + '">+ Fase</button></div>' : '')
    + '</div>' + anel(p.pct, c, 84) + '</div>'
    + papeis
    + '<div class="pj-fases">' + p.fases.map((f, i) => { const pc = f.tarefas.length ? Math.round(f.feitas / f.tarefas.length * 100) : 0;
      const aberta = primeira ? (pc < 100 && (f.atrasadas || f.tarefas.some(t => t.atual))) : abertas.has(f.id);
      return '<details data-fase="' + esc(f.id) + '"' + (aberta ? ' open' : '') + ' style="--c:' + c + '"><summary><span class="pj-fn">' + (f.virtual ? '·' : i + 1) + '</span><div><b>' + esc(f.nome) + '</b><div class="pj-barra fina"><i style="width:' + pc + '%"></i></div></div>'
        + '<span class="pj-fx">' + f.feitas + '/' + f.tarefas.length + (f.atrasadas ? ' · <em>' + f.atrasadas + ' atras.</em>' : '') + '</span>' + prazoTag(f.prazo, pc === 100 && f.tarefas.length) + '</summary>'
        + (f.desc ? '<p class="pj-fd">' + esc(f.desc) + '</p>' : '')
        + (ed && !f.virtual ? '<div class="pj-ed fase"><button type="button" class="pj-eb" data-pj-editfase="' + esc(f.id) + '">✎ Editar fase</button></div>' : '')
        + '<ul class="pj-tasks">' + f.tarefas.map(t => '<li class="' + (t.feita ? 'ok' : t.atrasada ? 'r' : '') + (t.atual ? ' atual' : '') + '">'
          + (ed || EU_IDS.has(t.resp) ? '<button type="button" class="pj-ck" data-pj-ck="' + esc(t.id) + '" aria-label="' + (t.feita ? 'Desmarcar' : 'Marcar como concluída') + '" title="' + (t.feita ? 'Desmarcar' : 'Marcar como concluída') + '">' + (t.feita ? '✓' : '') + '</button>' : '<span class="pj-ck">' + (t.feita ? '✓' : '') + '</span>')
          + '<div class="pj-tres">' + (t.resp ? pessoa(t.resp, 22) : '<span class="pj-av pj-sem" style="width:22px;height:22px" title="Sem responsável">?</span>') + '</div>'
          + '<div><b' + (ed ? ' class="pj-lk" data-pj-edittask="' + esc(t.id) + '" role="button" tabindex="0" title="Editar tarefa"' : '') + '>' + esc(t.nome) + '</b>'
          + (t.atual ? ' <span class="pj-agora">agora</span>' : '') + '<small>' + (t.resp ? esc(nomeP(t.resp)) : 'sem responsável') + (t.prio ? ' · ' + esc(t.prio) : '') + (t.feita && t.feitaEm ? ' · concluída em ' + new Date(t.feitaEm).toLocaleDateString("pt-BR") : '') + '</small>'
          + (t.notas ? '<details class="pj-nt"><summary>Anotações</summary><pre>' + esc(t.notas) + '</pre></details>' : '') + '</div>'
          + (ed ? '<div class="pj-tlado"><button type="button" class="pj-pzb" data-pj-edittask="' + esc(t.id) + '" data-foco="prazo" title="Mudar o prazo">' + prazoTag(t.prazo, t.feita) + '</button><button type="button" class="pj-tedit" data-pj-edittask="' + esc(t.id) + '" title="Editar título, prazo, responsável, fase e anotações">✎ Editar</button></div>' : prazoTag(t.prazo, t.feita)) + '</li>').join("")
        + (ed ? '<li class="pj-add"><span class="pj-ck">+</span><input type="text" placeholder="Nova tarefa nesta fase (Enter para salvar)" data-pj-addtask="' + esc(f.id) + '" data-proj="' + esc(p.id) + '"></li>' : '') + '</ul></details>'; }).join("")
    + (!p.fases.length ? '<div class="empty">Ainda não há fases.' + (ed ? ' Use “+ Fase” para começar.' : '') + '</div>' : '') + '</div>'
    + '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:18px"><button class="btn primary" type="button" data-fechar="1">Fechar</button></div>';
  dlg.innerHTML = '<div class="dlg">' + h + '</div>';
  if(!dlg.open) dlg.showModal();
  dlg.querySelector(".dlg").scrollTop = scroll;
}

/* ---------- formulários ---------- */
function formDlg(){ let d = document.getElementById("dlg-pj-form"); if(!d){ d = document.createElement("dialog"); d.id = "dlg-pj-form"; d.className = "pj-form"; document.body.appendChild(d); } return d; }
const opts = (lista, sel, vazio) => (vazio != null ? '<option value="">' + esc(vazio) + '</option>' : '') + lista.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return '<option value="' + esc(v) + '"' + (String(sel ?? "") === String(v) ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join("");
const gentes = () => Object.values(pj.dados.pessoas).filter(p => p.ativo !== false).sort((a, b) => a.nome.localeCompare(b.nome)).map(p => [p.id, p.nome + (p.funcao ? " · " + p.funcao : "")]);
const dstr = d => d ? d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") : "";
function abrirForm(titulo, corpo, salvar, apagar){
  const d = formDlg();
  d.innerHTML = '<form method="dialog" class="dlg"><h2>' + esc(titulo) + '</h2><div class="pj-fg">' + corpo + '</div><div class="pj-fb">' + (apagar ? '<button type="button" class="btn pj-del" data-acao="apagar">Apagar</button>' : '') + '<span style="flex:1"></span><button type="button" class="btn" data-acao="cancelar">Cancelar</button><button type="submit" class="btn primary">Salvar</button></div></form>';
  const f = d.querySelector("form");
  f.onsubmit = async e => { e.preventDefault(); const v = Object.fromEntries(new FormData(f).entries()); f.querySelectorAll("input[type=checkbox]").forEach(c => v[c.name] = c.checked); const b = f.querySelector("[type=submit]"); b.disabled = true; b.textContent = "Salvando…"; if(await salvar(v, f)) d.close(); else { b.disabled = false; b.textContent = "Salvar"; } };
  f.querySelector("[data-acao=cancelar]").onclick = () => d.close();
  const ap = f.querySelector("[data-acao=apagar]"); if(ap) ap.onclick = async () => { if(ap.dataset.ok){ if(await apagar()) d.close(); } else { ap.dataset.ok = 1; ap.textContent = "Clique de novo para apagar"; } };
  d.showModal(); const pri = f.querySelector("input,textarea,select"); if(pri) pri.focus();
}
const campo = (rot, html, larg) => '<label class="pj-f' + (larg ? ' larg' : '') + '"><span>' + esc(rot) + '</span>' + html + '</label>';

function formProjeto(id){
  const p = id ? pj.dados.projetos.find(x => x.id === id) : null;
  const areas = [...new Set(Object.keys(AREAS).concat(pj.dados.projetos.map(x => x.area)).filter(a => a && a !== "Sem área"))].sort();
  const parts = p ? Object.entries(p.papeis).flatMap(([papel, ids]) => ids.map(i => [i, papel])) : [];
  const linhaPart = (i, papel) => '<div class="pj-prt"><select name="_pp">' + opts(gentes(), i, "Pessoa") + '</select><select name="_pr">' + opts(PAPEIS, papel) + '</select><button type="button" class="pj-x" data-rm="1" aria-label="Tirar">✕</button></div>';
  const corpo = campo("Nome", '<input name="nome" required value="' + esc(p ? p.nome : "") + '">', 1)
    + campo("Descrição", '<textarea name="descricao" rows="3">' + esc(p ? p.desc || "" : "") + '</textarea>', 1)
    + campo("Área", '<input name="area" list="pj-areas" value="' + esc(p && p.area !== "Sem área" ? p.area : "") + '"><datalist id="pj-areas">' + areas.map(a => '<option value="' + esc(a) + '">').join("") + '</datalist>')
    + campo("Status", '<select name="status">' + opts(Object.keys(STATUS), p ? p.status : "A fazer") + '</select>')
    + campo("Prioridade", '<select name="prioridade">' + opts(Object.keys(PRIO), p ? p.prio : "Média") + '</select>')
    + campo("Início", '<input type="date" name="inicio" value="' + dstr(p && p.inicio) + '">')
    + campo("Prazo", '<input type="date" name="prazo" value="' + dstr(p && p.prazo) + '">')
    + campo("Coordenação", '<select name="coordenador">' + opts(gentes(), p ? p.coord : (MODO === "pessoal" ? [...EU_IDS][0] || "" : ""), "—") + '</select>')
    + campo("Supervisão", '<select name="supervisor">' + opts(gentes(), p ? p.sup : "", "—") + '</select>')
    + '<div class="pj-f larg"><span>Equipe do projeto · todos os envolvidos veem o projeto inteiro; quem “só visualiza” não edita</span><div id="pj-prts">' + parts.map(x => linhaPart(x[0], x[1])).join("") + '</div><button type="button" class="pj-eb" id="pj-addprt">+ Pessoa</button></div>';
  abrirForm(p ? "Editar projeto" : "Novo projeto", corpo, async (v, f) => {
    const row = {nome: nv(v.nome), descricao: nv(v.descricao), area: nv(v.area), status: v.status, prioridade: v.prioridade, inicio: iso(v.inicio), prazo: iso(v.prazo), coordenador: nv(v.coordenador), supervisor: nv(v.supervisor)};
    const pp = [...f.querySelectorAll(".pj-prt")].map(l => [l.querySelector("[name=_pp]").value, l.querySelector("[name=_pr]").value]).filter(x => x[0]);
    return gravar(async () => {
      let pid = id;
      if(p){ const r = await P.sb.from("proj_projetos").update(row).eq("id", id); if(r.error) throw r.error; }
      else { row.ordem = Math.max(0, ...pj.dados.projetos.map(x => x.ordem)) + 1; pid = row.id = novoId("pj"); const r = await P.sb.from("proj_projetos").insert(row); if(r.error) throw r.error; pj.aberto = pid; }
      await salvarEquipe(pid, pp, parts);
      if(!p) setTimeout(() => detalhe(pid), 50);
    }, (p ? "Projeto editado · " : "Projeto criado · ") + row.nome, id);
  }, p && (PODE || String(p.raw.criado_por || "").toLowerCase() === ME) ? () => gravar(() => P.sb.from("proj_projetos").delete().eq("id", id), "Projeto apagado · " + p.nome) : null);
  const d = formDlg();
  d.querySelector("#pj-addprt").onclick = () => d.querySelector("#pj-prts").insertAdjacentHTML("beforeend", linhaPart("", "Operação"));
  d.addEventListener("click", e => { if(e.target.closest("[data-rm]")) e.target.closest(".pj-prt").remove(); });
}
function formCompartilhar(id){
  const p = pj.dados.projetos.find(x => x.id === id); if(!p) return;
  const parts = Object.entries(p.papeis).flatMap(([papel, ids]) => ids.map(i => [i, papel]));
  const comLogin = Object.values(pj.dados.pessoas).filter(x => x.ativo !== false && x.email).sort((a, b) => a.nome.localeCompare(b.nome)).map(x => [x.id, x.nome + (x.funcao ? " · " + x.funcao : "")]);
  const semLogin = Object.values(pj.dados.pessoas).filter(x => x.ativo !== false && !x.email).sort((a, b) => a.nome.localeCompare(b.nome)).map(x => [x.id, x.nome + " · sem login no CORA"]);
  const lista = comLogin.concat(semLogin);
  const fixos = envolvidos(p).filter(([i, papel]) => ["Criou o projeto", "Coordenação", "Supervisão", "Tem tarefa"].includes(papel) && !parts.some(x => x[0] === i));
  const linha = (i, papel) => '<div class="pj-prt"><select name="_pp">' + opts(lista, i, "Escolha a pessoa") + '</select><select name="_pr">' + opts(PAPEIS, papel) + '</select><button type="button" class="pj-x" data-rm="1" aria-label="Tirar do projeto">✕</button></div>';
  const corpo = '<div class="pj-f larg"><span>Quem entra aqui vê o projeto inteiro, com todas as fases, tarefas e responsáveis, e recebe um aviso no CORA Wainer. Quem recebe uma tarefa entra sozinho na equipe.</span></div>'
    + (fixos.length ? '<div class="pj-f larg"><span>Já envolvidos</span><div class="pj-env-l">' + fixos.map(([i, papel]) => '<span class="pj-envp">' + pessoa(i, 26) + '<span><b>' + esc(nomeP(i)) + '</b><small>' + esc(papel) + '</small></span></span>').join("") + '</div></div>' : '')
    + '<div class="pj-f larg"><span>Equipe do projeto</span><div id="pj-cmp">' + parts.map(x => linha(x[0], x[1])).join("") + '</div><button type="button" class="pj-eb" id="pj-cmp-add">+ Adicionar pessoa</button></div>';
  abrirForm("Compartilhar · " + p.nome, corpo, (v, f) => {
    const pp = [...f.querySelectorAll(".pj-prt")].map(l => [l.querySelector("[name=_pp]").value, l.querySelector("[name=_pr]").value]).filter(x => x[0]);
    const novos = pp.filter(x => !parts.some(y => y[0] === x[0])).map(x => nomeP(x[0]));
    return gravar(() => salvarEquipe(id, pp, parts), "Equipe atualizada · " + p.nome + (novos.length ? " · entrou: " + novos.join(", ") : ""), id);
  });
  const d = formDlg();
  d.querySelector("#pj-cmp-add").onclick = () => { d.querySelector("#pj-cmp").insertAdjacentHTML("beforeend", linha("", "Operação")); const s2 = d.querySelectorAll("#pj-cmp select[name=_pp]"); s2[s2.length - 1].focus(); };
  d.onclick = e => { if(e.target.closest("[data-rm]")) e.target.closest(".pj-prt").remove(); };
  if(!parts.length) d.querySelector("#pj-cmp-add").click();
}
function formFase(projId, faseId){
  const p = pj.dados.projetos.find(x => x.id === projId); const f = faseId ? p.fases.find(x => x.id === faseId) : null;
  const corpo = campo("Nome da fase", '<input name="nome" required value="' + esc(f ? f.nome : "") + '">', 1)
    + campo("Descrição / objetivo", '<textarea name="descricao" rows="3">' + esc(f ? f.desc || "" : "") + '</textarea>', 1)
    + campo("Prazo", '<input type="date" name="prazo" value="' + dstr(f && f.prazo) + '">')
    + campo("Ordem", '<input type="number" name="ordem" value="' + (f ? f.ordem : (Math.max(0, ...p.fases.filter(x => !x.virtual).map(x => x.ordem)) + 1)) + '">');
  abrirForm(f ? "Editar fase" : "Nova fase · " + p.nome, corpo, v => {
    const row = {nome: nv(v.nome), descricao: nv(v.descricao), prazo: iso(v.prazo), ordem: +v.ordem || 0};
    return gravar(() => f ? P.sb.from("proj_fases").update(row).eq("id", faseId) : P.sb.from("proj_fases").insert(Object.assign({projeto_id: projId}, row)), (f ? "Fase editada · " : "Fase criada · ") + row.nome + " · " + p.nome, projId);
  }, f ? () => gravar(() => P.sb.from("proj_fases").delete().eq("id", faseId), "Fase apagada (com as tarefas) · " + f.nome + " · " + p.nome, projId) : null);
}
function formTarefa(tid, foco){
  const t = pj.dados.ativs.find(x => x.id === tid); if(!t) return; const p = pj.dados.projetos.find(x => x.id === t.proj);
  const corpo = campo("Tarefa", '<input name="nome" required value="' + esc(t.nome) + '">', 1)
    + campo("Responsável (recebe aviso e entra no projeto)", '<select name="responsavel">' + opts(gentes(), t.resp, "Sem responsável") + '</select>')
    + campo("Prioridade", '<select name="prioridade">' + opts(Object.keys(PRIO), t.prio || "Média") + '</select>')
    + campo("Início", '<input type="date" name="inicio" value="' + dstr(t.inicio) + '">')
    + campo("Prazo", '<input type="date" name="prazo" value="' + dstr(t.prazo) + '">')
    + campo("Fase", '<select name="fase_id">' + opts(p.fases.filter(x => !x.virtual).map(x => [x.id, x.nome]), t.fase) + '</select>', 1)
    + campo("Anotações", '<textarea name="notas" rows="5">' + esc(t.notas || "") + '</textarea>', 1)
    + '<label class="pj-chk"><input type="checkbox" name="concluida"' + (t.feita ? ' checked' : '') + '> Concluída</label><label class="pj-chk"><input type="checkbox" name="atual"' + (t.atual ? ' checked' : '') + '> É a tarefa de agora do projeto</label>';
  abrirForm("Editar tarefa", corpo, v => {
    const row = {nome: nv(v.nome), responsavel: nv(v.responsavel), prioridade: v.prioridade, inicio: iso(v.inicio), prazo: iso(v.prazo), fase_id: nv(v.fase_id), notas: nv(v.notas), concluida: !!v.concluida, atual: !!v.atual && !v.concluida};
    return gravar(async () => {
      if(row.atual && !t.atual){ const r = await P.sb.from("proj_atividades").update({atual: false}).eq("projeto_id", t.proj).eq("atual", true); if(r.error) throw r.error; }
      return P.sb.from("proj_atividades").update(row).eq("id", tid);
    }, (row.concluida && !t.feita ? "Concluída · " : "Tarefa editada · ") + row.nome + " · " + p.nome, t.proj);
  }, () => gravar(() => P.sb.from("proj_atividades").delete().eq("id", tid), "Tarefa apagada · " + t.nome + " · " + p.nome, t.proj));
  // aberto pelo prazo: já vai direto para a data
  if(foco){ const el = formDlg().querySelector('[name="' + foco + '"]'); if(el){ el.focus(); try{ if(el.showPicker) el.showPicker(); }catch(_){} } }
}
function formPessoas(){
  const L = Object.values(pj.dados.pessoas).sort((a, b) => a.nome.localeCompare(b.nome));
  const linha = p => '<div class="pj-pl" data-id="' + esc(p ? p.id : "") + '"><input name="n" placeholder="Nome" value="' + esc(p ? p.nome : "") + '"><input name="f" placeholder="Função / setor" value="' + esc(p ? p.funcao || "" : "") + '"><select name="v">' + opts(["Wainer", "Consultoria externa"], p ? p.vinculo || "Wainer" : "Wainer") + '</select><input name="u" placeholder="Endereço da foto (opcional)" value="' + esc(p ? p.foto || "" : "") + '"><label class="pj-chk"><input type="checkbox" name="a"' + (!p || p.ativo !== false ? ' checked' : '') + '> ativa</label></div>';
  abrirForm("Pessoas dos projetos", '<div class="pj-f larg"><span>Quem desmarcar “ativa” some das listas de responsável, mas continua nas tarefas antigas.</span><div id="pj-pls">' + L.map(linha).join("") + '</div><button type="button" class="pj-eb" id="pj-addpl">+ Pessoa</button></div>', (v, f) => {
    const rows = [...f.querySelectorAll(".pj-pl")].map(l => ({id: l.dataset.id || undefined, nome: nv(l.querySelector("[name=n]").value), funcao: nv(l.querySelector("[name=f]").value), vinculo: l.querySelector("[name=v]").value, foto_url: nv(l.querySelector("[name=u]").value), ativo: l.querySelector("[name=a]").checked})).filter(r => r.nome);
    const velhas = rows.filter(r => r.id), novas = rows.filter(r => !r.id).map(r => { delete r.id; return r; });
    return gravar(async () => { if(velhas.length){ const r = await P.sb.from("proj_pessoas").upsert(velhas); if(r.error) throw r.error; } if(novas.length){ const r = await P.sb.from("proj_pessoas").insert(novas); if(r.error) throw r.error; } }, novas.length ? "Pessoas cadastradas · " + novas.map(r => r.nome).join(", ") : null);
  });
  formDlg().querySelector("#pj-addpl").onclick = () => { formDlg().querySelector("#pj-pls").insertAdjacentHTML("beforeend", linha(null)); };
}
async function marcar(tid){
  const t = pj.dados.ativs.find(x => x.id === tid); if(!t) return; const p = pj.dados.projetos.find(x => x.id === t.proj) || {};
  t.feita = !t.feita; redesenharRapido();
  if(!pode(p)){ await gravar(() => P.sb.rpc("minha_atividade_status", {p_id: tid, p_status: t.feita ? "Feita" : "A fazer"})); if(window.ProjetosAba.aoMudar) window.ProjetosAba.aoMudar(); return; }
  await gravar(() => P.sb.from("proj_atividades").update({concluida: t.feita}).eq("id", tid), (t.feita ? "Concluída · " : "Reaberta · ") + t.nome + " · " + (p.nome || ""), t.proj);
  if(window.ProjetosAba.aoMudar) window.ProjetosAba.aoMudar();
}
function redesenharRapido(){ document.querySelectorAll("[data-pj-ck]").forEach(b => { const t = pj.dados.ativs.find(x => x.id === b.dataset.pjCk); if(t) b.textContent = t.feita ? "✓" : ""; }); }

function clique(e, rerender){
  const ck = e.target.closest("[data-pj-ck]"); if(ck){ const t = pj.dados && pj.dados.ativs.find(x => x.id === ck.dataset.pjCk); if(t && podeMarcar(t)) marcar(ck.dataset.pjCk); return true; }
  if(e.target.closest("[data-pj-todos]")){ pj.todos = !pj.todos; rerender(); return true; }
  const ab = e.target.closest("[data-pj-aba]"); if(ab){ pj.aba = ab.dataset.pjAba; rerender(); return true; }
  const et = e.target.closest("[data-pj-edittask]"); if(et){ formTarefa(et.dataset.pjEdittask, et.dataset.foco); return true; }
  const ep = e.target.closest("[data-pj-editproj]"); if(ep){ formProjeto(ep.dataset.pjEditproj); return true; }
  const cp = e.target.closest("[data-pj-compartilhar]"); if(cp){ formCompartilhar(cp.dataset.pjCompartilhar); return true; }
  const nf = e.target.closest("[data-pj-novafase]"); if(nf){ formFase(nf.dataset.pjNovafase); return true; }
  const ef = e.target.closest("[data-pj-editfase]"); if(ef){ e.preventDefault(); formFase(pj.aberto, ef.dataset.pjEditfase); return true; }
  if(e.target.closest("[data-pj-novo]")){ formProjeto(null); return true; }
  if(e.target.closest("[data-pj-pessoas]")){ formPessoas(); return true; }
  if(e.target.closest(".pj-nt summary, .pj-add input")) return true;
  const c = e.target.closest("[data-pj]"); if(c){ detalhe(c.dataset.pj); return true; }
  const a = e.target.closest("[data-pj-area]"); if(a){ pj.area = a.dataset.pjArea; rerender(); return true; }
  const s = e.target.closest("[data-pj-st]"); if(s){ pj.status = pj.status === s.dataset.pjSt ? "" : s.dataset.pjSt; rerender(); return true; }
  const g = e.target.closest("[data-pj-pessoa]"); if(g){ pj.pessoa = pj.pessoa === g.dataset.pjPessoa ? "" : g.dataset.pjPessoa; rerender(); return true; }
  if(e.target.closest("[data-pj-recarregar]")){ pj.dados = null; rerender(); return true; }
  return false;
}
document.addEventListener("keydown", async e => {
  const inp = e.target.closest && e.target.closest("[data-pj-addtask]");
  if(inp && e.key === "Enter"){ e.preventDefault(); const nome = inp.value.trim(); if(!nome) return; inp.disabled = true;
    const f = inp.dataset.pjAddtask || null, proj = inp.dataset.proj; const p = pj.dados.projetos.find(x => x.id === proj); if(!pode(p)){ inp.disabled = false; return; }
    const ordem = Math.max(0, ...p.tarefas.filter(t => (t.fase || "") === (f || "")).map(t => t.ordem)) + 1;
    await gravar(() => P.sb.from("proj_atividades").insert({projeto_id: proj, fase_id: f, nome, ordem, responsavel: MODO === "pessoal" ? ([...EU_IDS][0] || null) : null}), "Tarefa criada · " + nome + " · " + p.nome, proj);
    setTimeout(() => { const n = document.querySelector('[data-pj-addtask="' + (f || "") + '"]'); if(n) n.focus(); }, 30);
    return; }
  const lk = e.target.closest && e.target.closest("[data-pj-edittask]"); if(lk && (e.key === "Enter" || e.key === " ")){ e.preventDefault(); formTarefa(lk.dataset.pjEdittask); }
});
document.addEventListener("close", e => { if(e.target && e.target.id === "dlg-mp") pj.aberto = null; }, true);

window.ProjetosAba = {
  // opt.modo "pessoal" = Minha área › Meus projetos (mostra os projetos da pessoa; cria e edita os seus)
  render(main, abasHtml, eu, opt){ P = window.Portal; esc = P.esc; opt = opt || {}; MODO = opt.modo || ""; ME = String(eu && eu.email || "").toLowerCase();
    PODE = !!(eu && P.tem(eu.permissoes, "integracoes.projetos_editar")); VE_TODOS = !!(eu && P.tem(eu.permissoes, "integracoes.projetos")); render(main, abasHtml); },
  abrir(id){ const ir = () => { if(pj.dados) detalhe(id); else setTimeout(ir, 150); }; ir(); },
  recarregar(){ pj.dados = null; },
  clique
};
})();
