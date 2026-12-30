/* Minha área: Minhas tarefas (lista, cards e kanban pessoal), Meus projetos e Produtividade.
   Junta numa lista só: as tarefas da pessoa (minha_tarefas: anotadas, passadas pelo supervisor e chamados), as atividades de
   projetos em que ela é responsável e as tarefas dos eventos do Calendário educacional (RPC minhas_tarefas_externas).
   Kanban: colunas de cada pessoa (minha_colunas) e posição de cada cartão (minha_quadro); cada coluna tem uma etapa
   (a fazer / fazendo / feita) e mover um cartão para outra etapa muda a situação da tarefa na origem.
   Tarefas de eventos são do CORA: só leitura aqui (concluir marcando OK no CORA).
   Banco: supabase/sql/minha_area_projetos_kanban.sql. Usa S, sb, esc, $, nome, toast, dlg, fechar, linhaTarefa, prazoTag,
   dlgTarefa, hojeIso e dBr do script da página. */
"use strict";
const ORIGENS = {minha: ["Anotadas e passadas", "min"], chamado: ["Chamados", "cham"], sophia: ["Atualizar no Sophia", "sop"], cadfin: ["Cadastrar no Sophia", "sop"], projeto: ["Projetos", "proj"], evento: ["Eventos do calendário", "cal"], obra: ["Etapas de projetos", "obra"], conteudo: ["Calendário de conteúdo", "cont"], financeiro: ["Tarefas do Financeiro", "sop"]};
const ETAPAS = {a_fazer: ["A fazer", "A fazer"], fazendo: ["Fazendo", "Fazendo"], feita: ["Concluída", "Feita"]};
const etapa = u => u.status === "Feita" ? "feita" : u.status === "Fazendo" ? "fazendo" : "a_fazer";
const statusDe = e => (ETAPAS[e] || ETAPAS.a_fazer)[1];
const VISOES = [["lista", "Lista", "M4 6h16M4 12h16M4 18h16"], ["cards", "Cards", "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"], ["kanban", "Kanban", "M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z"]];
// estado extra (S vem do script da página, que carrega depois deste arquivo)
function iniciarEstado(){ if(S.vis) return; try{ S.vis = localStorage.getItem("mi-vis") || "lista"; }catch(_){ S.vis = "lista"; } S.cols = null; S.quadro = {}; S.per = 30; S.drag = null; }
const svg = d => '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg>';

/* ---------- dados ---------- */
async function lerExternas(){
  try{ const {data, error} = await sb.rpc("minhas_tarefas_externas"); if(error) throw error; S.ext = data || []; }catch(_){ S.ext = []; }
}
async function lerQuadro(){
  const [c, q] = await Promise.all([sb.from("minha_colunas").select("*").order("ordem"), sb.from("minha_quadro").select("*")]);
  S.cols = c.data || [];
  if(!c.error && !S.cols.length){ // primeira vez: colunas padrão
    const r = await sb.from("minha_colunas").insert([{nome: "A fazer", etapa: "a_fazer", ordem: 1}, {nome: "Fazendo", etapa: "fazendo", ordem: 2}, {nome: "Feita", etapa: "feita", ordem: 3}]).select();
    S.cols = (r.data || []).sort((a, b) => a.ordem - b.ordem);
  }
  S.quadro = {}; (q.data || []).forEach(x => S.quadro[x.item] = x);
}
function unificar(){
  const proprias = S.tarefas.filter(t => t.dono === S.me).map(t => ({k: "t:" + t.id, origem: t.chamado_id ? "chamado" : t.mov_pedido_id ? "sophia" : t.mat_ref ? "cadfin" : "minha", id: t.id, titulo: t.titulo, prazo: t.prazo, prio: t.prioridade,
    status: t.status || "A fazer", concluida_em: t.concluida_em, criada_em: t.criada_em, sub: t.criada_por !== S.me ? "de " + nome(t.criada_por) : "", raw: t}));
  const ext = S.ext.map(x => ({k: x.origem + ":" + x.id, origem: x.origem, id: x.id, titulo: x.titulo || "Tarefa", sub: x.sub || "", prazo: x.prazo, hora: x.hora, prio: x.prioridade,
    status: x.status || (x.feita ? "Feita" : "A fazer"), concluida_em: x.concluida_em, criada_em: x.criada_em, ref: x.ref, inicio: x.inicio, editavel: x.editavel,
    href: x.origem === "evento" ? "../cora/#evento/" + encodeURIComponent(x.ref || "") : (x.origem === "obra" || x.origem === "conteudo" || x.origem === "financeiro") ? "../" + x.link : "#projetos/" + encodeURIComponent(x.ref || "")}));
  return proprias.concat(ext);
}
const norm2 = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
const achar = k => (S.U || []).find(u => u.k === k);
const somenteLeitura = u => u.origem === "evento" && !u.editavel; // eventos: editáveis depois da virada do calendário para o Cora Wainer
async function mudar(u, st){
  if(somenteLeitura(u)){ toast("Tarefa do calendário do CORA: para concluir, marque como OK no CORA."); return false; }
  if(u.origem === "evento" && st === "Fazendo"){ toast("Tarefa do calendário: marque como feita ou a fazer."); return false; }
  if(u.origem === "obra" && st === "Fazendo"){ toast("Etapa de projeto: marque como feita ou a fazer."); return false; }
  const r = u.origem === "projeto" ? await sb.rpc("minha_atividade_status", {p_id: u.id, p_status: st}) : u.origem === "obra" ? await sb.rpc("adm_etapa_feita", {p_id: u.id, p_feito: st === "Feita"}) : u.origem === "conteudo" ? await sb.rpc("mkt_conteudo_tarefa", {p_id: u.id, p_status: st}) : u.origem === "evento" ? await sb.rpc("cora_tarefa_status", {p_id: u.id, p_status: st === "Feita" ? "OK" : "Pendente"}) : u.origem === "financeiro" ? await sb.rpc("fin_tarefa_status", {p_id: u.id, p_status: st}) : await sb.from("minha_tarefas").update({status: st}).eq("id", u.id);
  if(r.error){ toast("Não salvou: " + r.error.message); return false; }
  u.status = st; if(u.raw) u.raw.status = st;
  const sx = S.ext.find(x => x.origem === u.origem && x.id === u.id); if(sx){ sx.status = st; sx.feita = st === "Feita"; }
  return true;
}
function abrirU(u){
  if(!u) return;
  if(u.raw){ dlgTarefa(u.raw); return; }
  if(u.origem === "projeto"){ location.hash = "projetos/" + encodeURIComponent(u.ref || ""); return; }
  location.href = u.href;
}

/* ---------- pedaços ---------- */
function prazoU(u){ return prazoTag({prazo: u.prazo, status: u.status}) + (u.hora && u.status !== "Feita" ? '<span>até ' + esc(String(u.hora).slice(0, 5)) + '</span>' : ''); }
const nomeOrig = o => ({minha: "Minha tarefa", chamado: "Chamado", sophia: "Movimentação · Sophia", cadfin: "Matrícula nova · Sophia", projeto: "Projeto", evento: "Evento do calendário", obra: "Projeto", conteudo: "Calendário de conteúdo", financeiro: "Tarefas do Financeiro"})[o];
/* origem de cada tarefa: ícone e nome curto */
const ORIG_IC = {minha: "note", chamado: "chat", sophia: "financeiro", cadfin: "financeiro", projeto: "grid", evento: "cal", obra: "administrativo", conteudo: "cal", financeiro: "check"};
const tagO = u => '<span class="mi-or o-' + ORIGENS[u.origem][1] + '">' + P.icon(ORIG_IC[u.origem]) + nomeOrig(u.origem) + '</span>';
const prioDot = p => p ? '<span class="mi-pd p-' + esc(p) + '" title="Prioridade ' + esc(p) + '"><i></i>' + esc(p) + '</span>' : '';
/* faixas de prazo (agrupam a lista e viram os filtros do topo) */
const FAIXAS = [["atrasadas", "Atrasadas", "r"], ["hoje", "Hoje", "a"], ["semana", "Próximos 7 dias", "s"], ["depois", "Mais adiante", "d"], ["sem", "Sem prazo", "n"]];
function faixa(u, h, em7){ if(!u.prazo) return "sem"; if(u.prazo < h) return "atrasadas"; if(u.prazo === h) return "hoje"; if(u.prazo <= em7) return "semana"; return "depois"; }
function prazoCurto(u, h){
  if(!u.prazo) return '';
  const d = new Date(u.prazo + "T12:00"), dias = Math.round((d - new Date(h + "T12:00")) / 864e5);
  const txt = u.status === "Feita" ? dBr(u.prazo).slice(0, 5) : dias < 0 ? (dias === -1 ? 'ontem' : 'há ' + (-dias) + ' dias') : dias === 0 ? 'hoje' : dias === 1 ? 'amanhã' : dias <= 6 ? d.toLocaleDateString("pt-BR", {weekday: "long"}).split("-")[0] : dBr(u.prazo).slice(0, 5);
  const cls = u.status === "Feita" ? '' : dias < 0 ? ' r' : dias === 0 ? ' a' : '';
  return '<span class="mi-pz' + cls + '" title="Prazo ' + esc(dBr(u.prazo)) + '">' + P.icon("cal") + esc(txt) + (u.hora && u.status !== "Feita" ? ' · até ' + esc(String(u.hora).slice(0, 5)) : '') + '</span>';
}
/* uma linha da lista, igual para todas as origens */
function linhaU(u, h){
  const ro = somenteLeitura(u), feita = u.status === "Feita", t = u.raw;
  const ck = ro ? '<span class="mi-ck2 ro" title="Do calendário do CORA: conclua marcando OK no CORA">' + (feita ? '✓' : '🔒') + '</span>'
    : t ? '<input type="checkbox" class="mi-ck2" data-feita="' + t.id + '"' + (feita ? ' checked' : '') + ' aria-label="Concluir">'
    : '<input type="checkbox" class="mi-ck2" data-feita-u="' + esc(u.k) + '"' + (feita ? ' checked' : '') + ' aria-label="Concluir">';
  const extra = t ? ((t.checklist || []).length ? '<span>☑ ' + t.checklist.filter(c => c.ok).length + '/' + t.checklist.length + '</span>' : '') + (t.feedback_id ? '<span>combinado de feedback</span>' : '') : '';
  return '<div class="mi-row' + (feita ? ' feita' : '') + '">' + ck
    + '<button type="button" class="mi-row-b" ' + (t ? 'data-tarefa="' + t.id + '"' : 'data-u="' + esc(u.k) + '"') + '><span class="mi-row-t">' + esc(u.titulo) + '</span>'
    + '<span class="mi-row-m">' + tagO(u) + (u.sub ? '<span class="mi-row-s">' + esc(u.sub) + '</span>' : '') + (u.status === "Fazendo" ? '<span class="mi-faz">▶ Fazendo</span>' : '') + prioDot(u.prio) + extra
    + (feita && u.concluida_em ? '<span>concluída ' + esc(dBr(u.concluida_em).slice(0, 5)) + '</span>' : '') + '</span></button>'
    + prazoCurto(u, h) + '</div>';
}
function cardU(u, kanban){
  const ro = somenteLeitura(u), e = etapa(u), h = hojeIso();
  const mover = kanban && S.cols ? '<select class="mi-mover" data-mover="' + esc(u.k) + '" aria-label="Mover para a coluna">' + S.cols.map(c => '<option value="' + c.id + '"' + (colunaDe(u).id === c.id ? ' selected' : '') + '>' + esc(c.nome) + '</option>').join("") + '</select>'
    : (ro ? '' : '<select class="mi-stsel" data-st-u="' + esc(u.k) + '" aria-label="Situação">' + ["A fazer", "Fazendo", "Feita"].map(x => '<option' + (u.status === x ? ' selected' : '') + '>' + x + '</option>').join("") + '</select>');
  return '<article class="mi-cd o-' + ORIGENS[u.origem][1] + ' e-' + e + '" data-u="' + esc(u.k) + '"' + (kanban ? ' draggable="true"' : '') + ' tabindex="0">'
    + '<div class="mi-cd-t">' + tagO(u) + (ro ? '<span class="mi-ro" title="Só leitura: conclua no CORA">🔒</span>' : '') + '</div>'
    + '<b>' + esc(u.titulo) + '</b>' + (u.sub ? '<small>' + esc(u.sub) + '</small>' : '')
    + '<div class="mi-cd-p">' + prazoCurto(u, h) + prioDot(u.prio) + mover + '</div></article>';
}
function barraVisao(){
  return '<div class="mi-vis" role="group" aria-label="Visualização">' + VISOES.map(([k, n, d]) => '<button type="button" data-vis="' + k + '" aria-pressed="' + (S.vis === k) + '" title="Ver em ' + n.toLowerCase() + '">' + svg(d) + '<span>' + n + '</span></button>').join("") + '</div>';
}

/* ---------- Minhas tarefas ---------- */
async function telaTarefas(semRecarregar){
  iniciarEstado();
  if(!semRecarregar) await Promise.all([lerTarefas(), lerExternas(), S.vis === "kanban" || !S.cols ? lerQuadro().catch(() => {}) : null]);
  const U = S.U = unificar(), h = hojeIso(), O = S.origem, em7 = isoDia(new Date(Date.now() + 7 * 864e5));
  const todas = U.filter(u => O === "todas" || u.origem === O);
  const abertas = todas.filter(u => u.status !== "Feita"), feitas = todas.filter(u => u.status === "Feita");
  const porF = {}; abertas.forEach(u => (porF[faixa(u, h, em7)] = porF[faixa(u, h, em7)] || []).push(u));
  const ordem = (a, b) => String(a.prazo || "9").localeCompare(String(b.prazo || "9")) || ({Alta: 0, "Média": 1, Baixa: 2}[a.prio] ?? 1) - ({Alta: 0, "Média": 1, Baixa: 2}[b.prio] ?? 1) || (a.status === "Fazendo" ? -1 : 0);
  const origensComItens = Object.keys(ORIGENS).filter(k => U.some(u => u.origem === k));
  if(location.hash === "#passadas" && !S.foco){ S.foco = "passadas"; history.replaceState(null, "", "#tarefas"); }
  const F = S.foco || "";
  const passadas = S.tarefas.filter(t => t.criada_por === S.me && t.dono !== S.me), passAbertas = passadas.filter(t => t.status !== "Feita");
  // topo: título, anotar rápido, resumo (que também filtra) e visualização
  let h2 = '<nav class="crumbs"><a href="../">Início</a><span>›</span><span>Minha área</span></nav>'
    + '<div class="mi-top2"><div><h1>Minhas tarefas</h1><p>' + (abertas.length ? 'Você tem <b>' + abertas.length + '</b> ' + (abertas.length === 1 ? 'tarefa aberta' : 'tarefas abertas') + ((porF.atrasadas || []).length ? ', <b class="mi-red">' + porF.atrasadas.length + ' atrasada' + (porF.atrasadas.length > 1 ? 's' : '') + '</b>' : '') + ((porF.hoje || []).length ? ' e <b>' + porF.hoje.length + ' para hoje</b>' : '') + '.' : 'Nenhuma tarefa aberta. 🎉') + '</p></div>' + barraVisao() + '</div>'
    + '<form class="mi-qa" id="qa" autocomplete="off"><span class="mi-qa-ic">+</span><input id="qa-t" maxlength="200" placeholder="Anotar uma tarefa… (Enter para salvar)" aria-label="Nova tarefa"><input type="date" id="qa-d" aria-label="Prazo (opcional)" title="Prazo (opcional)">' + (colegas().length ? '<select id="qa-p" aria-label="Para quem" title="Para quem">' + opcoesPara(S.me) + '</select>' : '') + '<button type="submit" class="btn primary sm">Adicionar</button><button type="button" class="btn sm" data-nova title="Com detalhes, prioridade e checklist">Mais opções</button></form>'
    + '<div class="mi-resumo" role="group" aria-label="Filtrar por prazo">' + FAIXAS.map(([k, n, c]) => { const q = (porF[k] || []).length; return '<button type="button" class="mi-rs ' + c + (q ? '' : ' zero') + '" data-foco="' + k + '" aria-pressed="' + (F === k) + '"><b>' + q + '</b><span>' + n + '</span></button>'; }).join("")
    + '<button type="button" class="mi-rs ok" data-foco="feitas" aria-pressed="' + (F === "feitas") + '"><b>' + feitas.length + '</b><span>Concluídas</span></button>'
    + (passadas.length || colegas().length ? '<button type="button" class="mi-rs' + (passAbertas.length ? '' : ' zero') + '" data-foco="passadas" aria-pressed="' + (F === "passadas") + '" title="Tarefas que você passou para alguém da equipe"><b>' + passAbertas.length + '</b><span>Passei para a equipe</span></button>' : '') + '</div>'
    + '<div class="mi-barra2">' + (origensComItens.length > 1 ? '<label class="mi-sel">' + P.icon("grid") + '<select id="mi-orig" aria-label="Origem"><option value="todas">Todas as origens</option>' + origensComItens.map(k => '<option value="' + k + '"' + (O === k ? ' selected' : '') + '>' + ORIGENS[k][0] + ' (' + U.filter(u => u.origem === k && u.status !== "Feita").length + ')</option>').join("") + '</select></label>' : '')
    + (F ? '<button type="button" class="chip" data-foco="">Ver todas ✕</button>' : '') + (S.vis === "kanban" ? '<button type="button" class="btn sm mi-colbt" data-colunas>⚙ Colunas do kanban</button>' : '') + '</div>';
  if(F === "passadas"){
    const ord = passadas.slice().sort((a, b) => (a.status === "Feita") - (b.status === "Feita") || String(a.prazo || "9").localeCompare(String(b.prazo || "9")));
    $("main").innerHTML = h2 + (ord.length ? '<section class="mi-grupo"><h2><i></i>Tarefas que passei <span>' + passAbertas.length + ' abertas</span></h2><p class="meta" style="margin:0 0 8px">Você acompanha a situação; quem recebeu marca como Fazendo ou Feita, e você recebe um aviso quando ela for concluída.</p><div class="mi-lista">' + ord.map(t => linhaTarefa(t, true)).join("") + '</div></section>'
      : '<div class="mi-vazio">Você ainda não passou tarefas para ninguém. Use o campo “Para quem” ao anotar uma tarefa.</div>');
    document.title = "Tarefas que passei · CORA Wainer"; ligarQA(); return;
  }
  if(S.vis === "kanban"){ $("main").innerHTML = h2 + quadroHtml(F && F !== "feitas" ? (porF[F] || []).concat(feitas) : todas); document.title = "Minhas tarefas · CORA Wainer"; ligarQA(); return; }
  let corpo = '';
  if(F === "feitas"){
    const l = feitas.sort((a, b) => String(b.concluida_em || "").localeCompare(String(a.concluida_em || ""))).slice(0, 200);
    corpo = l.length ? (S.vis === "cards" ? '<div class="mi-cards">' + l.map(u => cardU(u)).join("") + '</div>' : '<div class="mi-grupo"><div class="mi-lista2">' + l.map(u => linhaU(u, h)).join("") + '</div></div>') : '<div class="mi-vazio">Nenhuma tarefa concluída ainda.</div>';
  } else {
    const grupos = FAIXAS.filter(([k]) => (!F || F === k) && (porF[k] || []).length);
    corpo = grupos.map(([k, n, c]) => { const l = porF[k].sort(ordem);
      return '<section class="mi-grupo g-' + c + '"><h2><i></i>' + n + ' <span>' + l.length + '</span></h2>' + (S.vis === "cards" ? '<div class="mi-cards">' + l.map(u => cardU(u)).join("") + '</div>' : '<div class="mi-lista2">' + l.map(u => linhaU(u, h)).join("") + '</div>') + '</section>'; }).join("")
      || '<div class="mi-vazio">' + (F ? 'Nada aqui. 🎉' : 'Nenhuma tarefa aberta. Anote a próxima no campo acima.') + '</div>';
    if(!F){ const lim = new Date(); lim.setDate(lim.getDate() - 7); const rec = feitas.filter(u => u.concluida_em && new Date(u.concluida_em) >= lim).sort((a, b) => String(b.concluida_em).localeCompare(String(a.concluida_em)));
      if(rec.length) corpo += '<details class="mi-grupo g-ok"><summary><i></i>Concluídas nos últimos 7 dias <span>' + rec.length + '</span></summary><div class="mi-lista2">' + rec.map(u => linhaU(u, h)).join("") + '</div></details>'; }
  }
  $("main").innerHTML = h2 + corpo;
  document.title = "Minhas tarefas · CORA Wainer";
  ligarQA();
}
function ligarQA(){
  const f = $("qa"); if(!f) return;
  f.onsubmit = async e => { e.preventDefault(); const t = $("qa-t").value.trim(); if(!t){ $("qa-t").focus(); return; }
    const b = f.querySelector("[type=submit]"); b.disabled = true;
    const para = $("qa-p") ? $("qa-p").value : S.me;
    const {error} = await sb.from("minha_tarefas").insert({dono: para, criada_por: S.me, titulo: t, prazo: $("qa-d").value || null});
    b.disabled = false; if(error){ toast("Não salvou: " + error.message); return; }
    toast(para !== S.me ? "Tarefa passada para " + nome(para) + ". ✓" : "Tarefa anotada. ✓"); await telaTarefas(); const n = $("qa-t"); if(n) n.focus(); };
}

/* ---------- Kanban ---------- */
function colunaDe(u){
  const e = etapa(u), pl = S.quadro[u.k], c = pl && S.cols.find(x => x.id === pl.coluna);
  if(c && (c.etapa === e || (somenteLeitura(u) && e !== "feita" && c.etapa !== "feita"))) return c;
  return S.cols.find(x => x.etapa === e) || S.cols.find(x => x.etapa === "a_fazer") || S.cols[0];
}
function quadroHtml(todas){
  if(!S.cols || !S.cols.length) return '<div class="mi-vazio">Não consegui montar o seu quadro. Recarregue a página.</div>';
  const lim = new Date(); lim.setDate(lim.getDate() - 14);
  const vis = todas.filter(u => u.status !== "Feita" || (u.concluida_em && new Date(u.concluida_em) >= lim));
  const por = {}; vis.forEach(u => { const c = colunaDe(u); (por[c.id] = por[c.id] || []).push(u); });
  const ord = u => { const p = S.quadro[u.k]; return p && p.coluna === colunaDe(u).id ? p.ordem : 1e9; };
  return '<p class="mi-nota">' + (matchMedia("(pointer:coarse)").matches ? 'Use “mover para” no cartão' : 'Arraste os cartões') + ' para mudar de coluna. 🔒 = tarefa do calendário, concluída no CORA. Concluídas: últimos 14 dias.</p>'
    + '<div class="mi-kb">' + S.cols.map(c => { const l = (por[c.id] || []).sort((a, b) => ord(a) - ord(b) || String(a.prazo || "9").localeCompare(String(b.prazo || "9")));
      return '<section class="mi-kcol e-' + c.etapa + '" data-col="' + c.id + '"><header><i></i><b>' + esc(c.nome) + '</b><span>' + l.length + '</span>' + (norm2(c.nome) !== norm2(ETAPAS[c.etapa][0]) && norm2(c.nome) !== norm2(ETAPAS[c.etapa][1]) ? '<small>' + ETAPAS[c.etapa][0] + '</small>' : '') + '</header>'
        + '<div class="mi-kl">' + (l.map(u => cardU(u, true)).join("") || '<div class="mi-kvazio">Solte um cartão aqui</div>') + '</div></section>'; }).join("") + '</div>';
}
async function mover(k, colId, antesDe){
  const u = achar(k), c = S.cols.find(x => x.id === colId); if(!u || !c) return;
  const e = etapa(u);
  if(c.etapa !== e){
    if(somenteLeitura(u) && (c.etapa === "feita" || e === "feita")){ toast("Tarefa do calendário do CORA: para concluir, marque como OK no CORA."); telaTarefas(true); return; }
    if(!somenteLeitura(u) && !(await mudar(u, statusDe(c.etapa)))){ telaTarefas(true); return; }
  }
  // ordem: antes do cartão em que soltou, ou no fim da coluna
  const daCol = S.U.filter(x => x.k !== k && colunaDe(x).id === colId).map(x => ({k: x.k, o: (S.quadro[x.k] && S.quadro[x.k].coluna === colId) ? S.quadro[x.k].ordem : 1e6})).sort((a, b) => a.o - b.o);
  let ordem; const i = antesDe ? daCol.findIndex(x => x.k === antesDe) : -1;
  if(i < 0) ordem = (daCol.length ? Math.min(daCol[daCol.length - 1].o, 1e6 - 1) : 0) + 1;
  else ordem = ((i > 0 ? daCol[i - 1].o : daCol[i].o - 2) + daCol[i].o) / 2;
  S.quadro[k] = {item: k, coluna: colId, ordem};
  telaTarefas(true);
  const {error} = await sb.from("minha_quadro").upsert({dono: S.me, item: k, coluna: colId, ordem});
  if(error) toast("Não salvou a posição: " + error.message);
  else if(c.etapa !== e && c.etapa === "feita") toast("Tarefa concluída. ✓");
}
function dlgColunas(){
  const cols = S.cols.map(c => Object.assign({}, c));
  const linha = c => '<div class="mi-colr" data-id="' + (c.id || "") + '"><input type="text" value="' + esc(c.nome) + '" placeholder="Nome da coluna" aria-label="Nome da coluna"><select aria-label="Etapa">'
    + Object.entries(ETAPAS).map(([k, v]) => '<option value="' + k + '"' + (c.etapa === k ? ' selected' : '') + '>' + v[0] + '</option>').join("") + '</select>'
    + '<button type="button" class="btn sm" data-sobe aria-label="Subir">↑</button><button type="button" class="btn sm" data-desce aria-label="Descer">↓</button><button type="button" class="btn sm" data-tira aria-label="Tirar">✕</button></div>';
  dlg('<div class="hd"><h2>Colunas do meu kanban</h2><button type="button" class="x" data-x aria-label="Fechar">×</button></div>'
    + '<p class="meta" style="margin:0">Crie as colunas do seu jeito (ex.: “Esperando resposta”, “Esta semana”). A <b>etapa</b> diz o que acontece com a tarefa quando o cartão entra na coluna: continua a fazer, fica em andamento ou é concluída. É preciso ter ao menos uma coluna “A fazer” e uma “Concluída”.</p>'
    + '<div id="cols">' + cols.map(linha).join("") + '</div><div class="ac"><button type="button" class="btn" id="col-add">+ Coluna</button><span class="dir"><span class="msg" id="col-msg"></span><button type="button" class="btn" data-x>Cancelar</button><button type="button" class="btn primary" id="col-ok">Salvar</button></span></div>');
  const box = $("cols");
  $("col-add").onclick = () => { box.insertAdjacentHTML("beforeend", linha({nome: "", etapa: "a_fazer"})); box.lastElementChild.querySelector("input").focus(); };
  box.onclick = e => { const r = e.target.closest(".mi-colr"); if(!r) return;
    if(e.target.closest("[data-sobe]") && r.previousElementSibling) r.parentNode.insertBefore(r, r.previousElementSibling);
    if(e.target.closest("[data-desce]") && r.nextElementSibling) r.parentNode.insertBefore(r.nextElementSibling, r);
    if(e.target.closest("[data-tira]")) r.remove(); };
  $("col-ok").onclick = async () => {
    const rs = [...box.querySelectorAll(".mi-colr")].map((r, i) => ({id: r.dataset.id || null, nome: r.querySelector("input").value.trim(), etapa: r.querySelector("select").value, ordem: i + 1})).filter(r => r.nome);
    if(!rs.some(r => r.etapa === "a_fazer") || !rs.some(r => r.etapa === "feita")){ $("col-msg").textContent = "Deixe ao menos uma coluna “A fazer” e uma “Concluída”."; return; }
    $("col-ok").disabled = true;
    const ids = new Set(rs.filter(r => r.id).map(r => r.id)), tirar = S.cols.filter(c => !ids.has(c.id)).map(c => c.id);
    try{
      if(tirar.length){ const r = await sb.from("minha_colunas").delete().in("id", tirar); if(r.error) throw r.error; }
      for(const c of rs){ const row = {nome: c.nome, etapa: c.etapa, ordem: c.ordem};
        const r = c.id ? await sb.from("minha_colunas").update(row).eq("id", c.id) : await sb.from("minha_colunas").insert(row); if(r.error) throw r.error; }
      fechar(); await lerQuadro(); telaTarefas(true); toast("Colunas salvas.");
    }catch(er){ $("col-ok").disabled = false; $("col-msg").textContent = "Não salvou: " + (er.message || er); }
  };
}

/* ---------- Produtividade (a própria pessoa; o supervisor vê os números em minha/supervisor.js) ---------- */
const diasEntre = (a, b) => (new Date(b) - new Date(a)) / 864e5;
const isoDia = d => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
function inicioSemana(d){ const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
async function telaProdutividade(){
  iniciarEstado();
  $("main").innerHTML = '<p class="hint">Carregando…</p>';
  await Promise.all([lerTarefas(), lerExternas()]);
  const U = unificar(), agora = new Date(), h = hojeIso();
  const ini = new Date(); ini.setHours(0, 0, 0, 0); ini.setDate(ini.getDate() - S.per + 1);
  const feitasP = U.filter(u => u.status === "Feita" && u.concluida_em && new Date(u.concluida_em) >= ini);
  const comPrazo = feitasP.filter(u => u.prazo), noPrazo = comPrazo.filter(u => isoDia(u.concluida_em) <= u.prazo);
  const abertas = U.filter(u => u.status !== "Feita"), atrasadas = abertas.filter(u => u.prazo && u.prazo < h);
  const tempos = feitasP.filter(u => u.criada_em).map(u => diasEntre(u.criada_em, u.concluida_em)).filter(x => x >= 0 && x < 400);
  const tMed = tempos.length ? tempos.reduce((a, b) => a + b, 0) / tempos.length : null;
  const semanas = S.per / 7;
  const pct = (a, b) => b ? Math.round(a / b * 100) : null;
  // concluídas por semana (12 semanas)
  const s0 = inicioSemana(agora); s0.setDate(s0.getDate() - 7 * 11);
  const sem = Array.from({length: 12}, (_, i) => { const d = new Date(s0); d.setDate(d.getDate() + 7 * i); return {d, n: 0, p: 0}; });
  U.filter(u => u.status === "Feita" && u.concluida_em).forEach(u => { const i = Math.floor((inicioSemana(u.concluida_em) - s0) / (7 * 864e5)); if(i >= 0 && i < 12){ sem[i].n++; if(u.prazo && isoDia(u.concluida_em) <= u.prazo) sem[i].p++; } });
  const mx = Math.max(1, ...sem.map(x => x.n));
  const passo = mx <= 5 ? 1 : mx <= 10 ? 2 : mx <= 25 ? 5 : 10, topo = Math.ceil(mx / passo) * passo;
  const grafico = '<div class="mi-gr" role="img" aria-label="Tarefas concluídas por semana nas últimas 12 semanas"><div class="mi-gr-y">' + Array.from({length: topo / passo + 1}, (_, i) => '<span style="bottom:' + (i * passo / topo * 100) + '%">' + (i * passo) + '</span>').join("") + '</div>'
    + '<div class="mi-gr-a">' + Array.from({length: topo / passo + 1}, (_, i) => '<i style="bottom:' + (i * passo / topo * 100) + '%"></i>').join("")
    + sem.map((x, i) => '<div class="mi-gr-c" tabindex="0" data-tip="Semana de ' + x.d.toLocaleDateString("pt-BR", {day: "2-digit", month: "2-digit"}) + ': ' + x.n + (x.n === 1 ? ' concluída' : ' concluídas') + (x.n ? ' · ' + x.p + ' no prazo' : '') + '"><b style="height:' + (x.n / topo * 100) + '%"></b>'
      + (i === 11 || x.n === mx && x.n ? '<em style="bottom:calc(' + (x.n / topo * 100) + '% + 4px)">' + x.n + '</em>' : '') + '<small>' + (i % 2 === 1 ? x.d.toLocaleDateString("pt-BR", {day: "2-digit", month: "2-digit"}) : '') + '</small></div>').join("") + '</div></div>'
    + '<div class="mi-tip" id="mi-tip" hidden></div>';
  // por origem
  const orig = Object.keys(ORIGENS).filter(k => U.some(u => u.origem === k)).map(k => { const l = U.filter(u => u.origem === k), f = feitasP.filter(u => u.origem === k), fp = f.filter(u => u.prazo);
    return [nomeOrig(k).replace("Minha tarefa", "Anotadas e passadas"), l.filter(u => u.status !== "Feita").length, l.filter(u => u.status !== "Feita" && u.prazo && u.prazo < h).length, f.length, fp.length ? pct(fp.filter(u => isoDia(u.concluida_em) <= u.prazo).length, fp.length) + '%' : '—']; });
  // abertas por prazo
  const em7 = isoDia(new Date(Date.now() + 7 * 864e5));
  const faixas = [["Atrasadas", abertas.filter(u => u.prazo && u.prazo < h).length, "r"], ["Vencem hoje", abertas.filter(u => u.prazo === h).length, "a"], ["Próximos 7 dias", abertas.filter(u => u.prazo > h && u.prazo <= em7).length, ""],
    ["Depois", abertas.filter(u => u.prazo > em7).length, ""], ["Sem prazo", abertas.filter(u => !u.prazo).length, "n"]];
  const fmx = Math.max(1, ...faixas.map(f => f[1]));
  const k = (rot, v, sub, tom) => '<div class="mi-k' + (tom ? ' ' + tom : '') + '"><span>' + rot + '</span><b>' + v + '</b><small>' + sub + '</small></div>';
  $("main").innerHTML = '<nav class="crumbs"><a href="../">Início</a><span>›</span><a href="#tarefas">Minha área</a><span>›</span><span>Produtividade</span></nav>'
    + '<div class="mi-top"><div><h1>Minha produtividade</h1><p>Como andam as suas entregas: tarefas anotadas e passadas, chamados, projetos e eventos do calendário.</p></div>'
    + '<div class="mi-seg" role="group" aria-label="Período" style="margin-left:auto;margin-bottom:0">' + [[30, "30 dias"], [90, "90 dias"], [180, "6 meses"]].map(([d, t]) => '<button type="button" data-per="' + d + '" aria-pressed="' + (S.per === d) + '">' + t + '</button>').join("") + '</div></div>'
    + '<div class="mi-priv">' + P.icon("shield") + '<span>Você vê tudo. O seu supervisor acompanha estes números e as tarefas de trabalho na Área do supervisor; o que você anotou só para você conta nos números, mas ele não vê o que está escrito.</span></div>'
    + '<div class="mi-ks">' + k("Concluídas", feitasP.length, (feitasP.length / semanas).toFixed(1).replace(".", ",") + ' por semana em média')
    + k("Entregues no prazo", comPrazo.length ? pct(noPrazo.length, comPrazo.length) + '%' : '—', comPrazo.length ? noPrazo.length + ' de ' + comPrazo.length + ' com prazo' : 'nenhuma concluída com prazo', comPrazo.length && pct(noPrazo.length, comPrazo.length) < 70 ? 'atencao' : '')
    + k("Em aberto agora", abertas.length, atrasadas.length ? atrasadas.length + ' atrasada' + (atrasadas.length > 1 ? 's' : '') : 'nenhuma atrasada', atrasadas.length ? 'mau' : '')
    + k("Tempo médio para concluir", tMed == null ? '—' : (tMed < 1 ? '< 1' : Math.round(tMed)) + (tMed != null && tMed >= 1.5 ? ' dias' : tMed == null ? '' : ' dia'), 'da criação à conclusão') + '</div>'
    + '<div class="mi-dois"><section class="mi-card"><h2>' + P.icon("chart") + 'Concluídas por semana</h2><p class="mi-nota" style="margin:0 0 10px">Últimas 12 semanas. Passe o mouse (ou toque) numa barra para ver o detalhe.</p>' + grafico + '</section>'
    + '<section class="mi-card"><h2>' + P.icon("clock") + 'Abertas por prazo</h2><div class="mi-fx">' + faixas.map(f => '<div class="' + f[2] + '"><span>' + f[0] + '</span><i><b style="width:' + (f[1] / fmx * 100) + '%"></b></i><em>' + f[1] + '</em></div>').join("") + '</div></section></div>'
    + '<section class="mi-card"><h2>' + P.icon("grid") + 'Por origem</h2><div class="tblw"><table class="dt"><thead><tr><th>Origem</th><th class="n">Abertas</th><th class="n">Atrasadas</th><th class="n">Concluídas (' + (S.per === 180 ? '6 meses' : S.per + ' dias') + ')</th><th class="n">No prazo</th></tr></thead><tbody>'
    + orig.map(r => '<tr><td>' + esc(r[0]) + '</td><td class="n">' + r[1] + '</td><td class="n">' + r[2] + '</td><td class="n">' + r[3] + '</td><td class="n">' + r[4] + '</td></tr>').join("") + '</tbody></table></div>'
    + '<p class="mi-nota" style="margin:10px 0 0">“No prazo” = concluída até o dia do prazo. Tarefas sem prazo contam nas concluídas, mas não no prazo.</p></section>';
  document.title = "Produtividade · Minha área · CORA Wainer";
}

/* ---------- Meus projetos (o mesmo módulo de Integrações › Projetos, no modo pessoal) ---------- */
const CRUMBS_PJ = '<nav class="crumbs"><a href="../">Início</a><span>›</span><a href="#tarefas">Minha área</a><span>›</span><span>Meus projetos</span></nav>';
function telaProjetos(id){
  if(!window.ProjetosAba){ $("main").innerHTML = CRUMBS_PJ + '<div class="mi-vazio">Não consegui carregar os projetos. Recarregue a página.</div>'; return; }
  window.ProjetosAba.render($("main"), CRUMBS_PJ, S.eu, {modo: "pessoal"});
  if(id) window.ProjetosAba.abrir(id);
  document.title = "Meus projetos · Minha área · CORA Wainer";
}

/* ---------- eventos ---------- */
document.addEventListener("click", e => {
  if(rota().aba === "projetos"){
    const dm = $("dlg-mp");
    if(e.target.closest("[data-fechar]") && dm && dm.open){ dm.close(); if(/^#projetos\//.test(location.hash)) history.replaceState(null, "", "#projetos"); return; }
    if(window.ProjetosAba && window.ProjetosAba.clique(e, () => telaProjetos())) return;
  }
  const v = e.target.closest("[data-vis]"); if(v){ S.vis = v.dataset.vis; try{ localStorage.setItem("mi-vis", S.vis); }catch(_){} telaTarefas(!!S.cols); return; }
  const fo = e.target.closest("[data-foco]"); if(fo){ const v = fo.dataset.foco; S.foco = S.foco === v ? "" : v; telaTarefas(true); return; }
  const pe = e.target.closest("[data-per]"); if(pe){ S.per = +pe.dataset.per; telaProdutividade(); return; }
  if(e.target.closest("[data-colunas]")){ dlgColunas(); return; }
  if(e.target.closest("select,input,a")) return;
  const c = e.target.closest("[data-u]"); if(c && !c.closest("dialog")){ abrirU(achar(c.dataset.u)); }
});
document.addEventListener("keydown", e => { const c = e.target.closest && e.target.closest("article.mi-cd"); if(c && e.key === "Enter"){ e.preventDefault(); abrirU(achar(c.dataset.u)); } });
document.addEventListener("change", async e => {
  const f = e.target.closest("[data-feita-u]"); if(f){ const u = achar(f.dataset.feitaU); if(u && await mudar(u, f.checked ? "Feita" : "A fazer")){ toast(f.checked ? "Tarefa concluída. ✓" : "Tarefa reaberta."); telaTarefas(true); } else f.checked = !f.checked; return; }
  const s = e.target.closest("[data-st-u]"); if(s){ const u = achar(s.dataset.stU); if(u && await mudar(u, s.value)){ toast(s.value === "Feita" ? "Tarefa concluída. ✓" : "Situação atualizada."); telaTarefas(true); } return; }
  const m = e.target.closest("[data-mover]"); if(m){ mover(m.dataset.mover, m.value); return; }
  if(e.target.id === "mi-orig"){ S.origem = e.target.value; telaTarefas(true); return; }
});
// arrastar e soltar no kanban
document.addEventListener("dragstart", e => { const c = e.target.closest && e.target.closest(".mi-kb .mi-cd"); if(!c) return; S.drag = c.dataset.u; c.classList.add("arrastando"); e.dataTransfer.effectAllowed = "move"; try{ e.dataTransfer.setData("text/plain", S.drag); }catch(_){} });
document.addEventListener("dragend", e => { document.querySelectorAll(".arrastando,.sobre").forEach(x => x.classList.remove("arrastando", "sobre")); S.drag = null; });
document.addEventListener("dragover", e => { const col = e.target.closest && e.target.closest(".mi-kcol"); if(!col || !S.drag) return; e.preventDefault(); document.querySelectorAll(".mi-kcol.sobre").forEach(x => x !== col && x.classList.remove("sobre")); col.classList.add("sobre"); });
document.addEventListener("drop", e => { const col = e.target.closest && e.target.closest(".mi-kcol"); if(!col || !S.drag) return; e.preventDefault();
  const cards = [...col.querySelectorAll(".mi-cd")].filter(x => x.dataset.u !== S.drag); const antes = cards.find(x => { const r = x.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
  const k = S.drag; S.drag = null; mover(k, col.dataset.col, antes ? antes.dataset.u : null); });
// dica do gráfico
document.addEventListener("pointerover", e => { const c = e.target.closest && e.target.closest(".mi-gr-c"), t = $("mi-tip"); if(!t) return; if(!c){ t.hidden = true; return; }
  t.textContent = c.dataset.tip; t.hidden = false; const r = c.getBoundingClientRect(); t.style.left = (r.left + r.width / 2 + scrollX) + "px"; t.style.top = (r.top + scrollY - 8) + "px"; });
document.addEventListener("focusin", e => { const c = e.target.closest && e.target.closest(".mi-gr-c"), t = $("mi-tip"); if(!c || !t) return; t.textContent = c.dataset.tip; t.hidden = false; const r = c.getBoundingClientRect(); t.style.left = (r.left + r.width / 2 + scrollX) + "px"; t.style.top = (r.top + scrollY - 8) + "px"; });
