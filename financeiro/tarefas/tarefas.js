/* Financeiro › Tarefas da equipe (quadro kanban).
   Tabelas fin_tarefas + fin_tarefas_notas e RPC fin_tarefas_equipe (supabase/sql/financeiro_tarefas.sql).
   - Tarefas do quadro: sem responsável = "Para toda a equipe" (alguém pega e resolve).
   - Quem marca o check (ou arrasta para Feita) fica como quem resolveu; dá para trocar no detalhe.
   - As tarefas da Minha área de cada pessoa do setor aparecem junto, só para ver (a pessoa mexe na Minha área).
   - Tarefas que o sistema manda para todo o setor (uma cópia por pessoa: cadastrar no Sophia, atualizar no Sophia) aparecem
     como UMA tarefa da parte geral; quem marca feita resolve para todos; quem resolveu pode ser trocado (RPC fin_tarefa_resolvedor).
   Endereço #t/<id> abre o detalhe de uma tarefa. */
(async () => {
"use strict";
const P = window.Portal, sb = P.sb, esc = P.esc, $ = id => document.getElementById(id);
const {data: {session}} = await sb.auth.getSession();
if(!session){ location.replace("../../?volta=" + encodeURIComponent("financeiro/tarefas/")); return; }
let EU = null; try{ EU = await P.eu(); }catch(_){}
const perms = (EU && EU.ativo && EU.permissoes) || [];
P.shell({base: "../../", eu: EU, setor: "financeiro", pagina: "financeiro.tarefas"});
const main = $("main");
if(!P.tem(perms, "financeiro.tarefas")){
  main.innerHTML = '<h1>Tarefas da equipe</h1><p class="vazio">Você ainda não tem a permissão Financeiro › Tarefas da equipe. Peça a quem administra o Cora Wainer em Configurações gerais.</p>';
  return;
}
const ME = String(EU && EU.email || session.user.email || "").toLowerCase();

const ETAPAS = [["a_fazer", "A fazer"], ["fazendo", "Fazendo"], ["aguardando", "Aguardando alguém"], ["feita", "Feita"]];
const NOME_ETAPA = Object.fromEntries(ETAPAS);
const PRIOR = [["alta", "Alta"], ["normal", "Normal"], ["baixa", "Baixa"]];
const brl = v => (Number(v) || 0).toLocaleString("pt-BR", {style: "currency", currency: "BRL"});
const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
const dataBR = d => d ? new Date(String(d).slice(0, 10) + "T12:00:00").toLocaleDateString("pt-BR") : "";
const quandoBR = d => d ? new Date(d).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}) : "";

const S = {tarefas: [], pessoais: [], grupos: [], equipe: [], filtro: "", busca: "", verPessoais: true};

function toast(t){ const el = $("toast"); el.textContent = t; el.hidden = false; clearTimeout(el._t); el._t = setTimeout(() => el.hidden = true, 3200); }
function nomeDe(email){ const e = String(email || "").toLowerCase(); const p = S.equipe.find(x => x.email === e); return p ? p.nome : (e ? e.split("@")[0] : ""); }
function iniciais(n){ return String(n || "?").split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join("").toUpperCase(); }
function pessoaHtml(email){ const n = nomeDe(email); return `<span class="ft-pessoa"><span class="ft-ini">${esc(iniciais(n))}</span>${esc(n.split(" ")[0])}</span>`; }
function prazoTag(d, feita){
  if(!d || feita) return d ? `<span>${esc(dataBR(d))}</span>` : "";
  const dt = new Date(String(d).slice(0, 10) + "T00:00:00");
  if(dt < hoje) return `<span class="ft-tag atraso">Atrasada · ${esc(dataBR(d))}</span>`;
  if(dt.getTime() === hoje.getTime()) return '<span class="ft-tag hoje">Vence hoje</span>';
  return `<span>Prazo ${esc(dataBR(d))}</span>`;
}
function etapaPessoal(st){ const s = String(st || "").toLowerCase(); return s === "feita" ? "feita" : /fazendo|andamento/.test(s) ? "fazendo" : /aguard/.test(s) ? "aguardando" : "a_fazer"; }

main.innerHTML = `
<nav class="crumbs"><a href="../../">Início</a><span>›</span><a href="../../#financeiro">Financeiro</a><span>›</span><span>Tarefas da equipe</span></nav>
<h1>Tarefas da equipe</h1>
<p class="ft-nota">Tudo o que a equipe do Financeiro tem para fazer, num quadro só. As tarefas <b>para toda a equipe</b> (faixa amarela) não têm dono: quem for resolver clica em <b>Pegar</b>. Quem marca o check fica registrado como quem resolveu, e isso pode ser corrigido no detalhe da tarefa. O que o sistema manda para o setor inteiro (por exemplo, cadastrar no Sophia) também entra na parte geral, uma vez só: quem fizer marca, fica no nome dela e sai da lista dos colegas. As tarefas próprias de cada pessoa aparecem com borda tracejada, só para consulta.</p>
<div class="ft-barra">
  <input type="search" id="busca" placeholder="Buscar por tarefa, aluno ou categoria" aria-label="Buscar">
  <label class="chk"><input type="checkbox" id="verp" checked> Mostrar as tarefas da Minha área de cada pessoa</label>
  <button class="ft-btn pri" type="button" id="nova">+ Nova tarefa</button>
</div>
<div class="ft-resumo" id="resumo"></div>
<div class="ft-quadro" id="quadro"><p>Carregando…</p></div>`;

async function carregar(){
  const desde = new Date(Date.now() - 30 * 864e5).toISOString();
  const [t, e, pp] = await Promise.all([
    sb.from("fin_tarefas").select("*").or(`etapa.neq.feita,resolvida_em.gte.${desde}`).order("ordem"),
    sb.rpc("fin_tarefas_equipe"),
    sb.rpc("portal_pessoas")]);
  if(t.error){ $("quadro").innerHTML = '<p class="vazio">Não consegui ler as tarefas: ' + esc(t.error.message) + "</p>"; return; }
  S.tarefas = t.data || [];
  S.pessoais = e.error ? [] : (e.data || []);
  S.equipe = (pp.data || []).filter(p => String(p.setor || "") === "financeiro").map(p => Object.assign({}, p, {email: String(p.email || "").toLowerCase()}))
    .sort((a, b) => String(a.nome).localeCompare(String(b.nome), "pt-BR"));
  for(const p of S.pessoais){ if(!S.equipe.some(x => x.email === p.pessoa)) S.equipe.push({email: p.pessoa, nome: p.nome}); }
  montarGrupos();
  desenhar();
  abrirDoHash();
}

/* Tarefas que o sistema manda para todo o setor (uma cópia por pessoa, ex.: cadastrar no Sophia):
   viram UMA tarefa da parte geral. Quem marca feita resolve para todos (as cópias dos colegas somem). */
function montarGrupos(){
  const m = new Map();
  for(const p of S.pessoais){ if(!p.grupo) continue; if(!m.has(p.grupo)) m.set(p.grupo, []); m.get(p.grupo).push(p); }
  S.grupos = [...m.entries()].map(([k, cs]) => {
    const feita = cs.find(c => c.feita), faz = cs.filter(c => !c.feita && etapaPessoal(c.status) === "fazendo"), base = feita || cs[0];
    return {key: k, copias: cs, titulo: base.titulo, sub: base.sub, prazo: base.prazo, prioridade: base.prioridade,
      etapa: feita ? "feita" : faz.length ? "fazendo" : "a_fazer", fazendo: faz.map(c => c.pessoa),
      resolvedor: feita ? feita.pessoa : null, feitaId: feita ? feita.id : null, concluida_em: feita ? feita.concluida_em : null,
      minha: cs.find(c => c.pessoa === ME) || null};
  });
}

function passa(texto){ return !S.busca || texto.toLowerCase().includes(S.busca); }
function lista(){
  const out = [];
  for(const t of S.tarefas){
    const resp = String(t.responsavel || "").toLowerCase();
    if(S.filtro === "equipe" && resp) continue;
    if(S.filtro && S.filtro !== "equipe" && resp !== S.filtro && String(t.resolvida_por || "").toLowerCase() !== S.filtro) continue;
    if(!passa([t.titulo, t.descricao, t.aluno_nome, t.categoria].join(" "))) continue;
    out.push({tipo: "fin", etapa: t.etapa, t});
  }
  for(const g of S.grupos){
    if(S.filtro && S.filtro !== "equipe" && !g.fazendo.includes(S.filtro) && g.resolvedor !== S.filtro) continue;
    if(S.filtro === "equipe" && g.etapa !== "a_fazer") continue;
    if(!passa([g.titulo, g.sub].join(" "))) continue;
    out.push({tipo: "grp", etapa: g.etapa, g});
  }
  if(S.verPessoais && S.filtro !== "equipe") for(const p of S.pessoais){
    if(p.grupo) continue;
    if(S.filtro && p.pessoa !== S.filtro) continue;
    if(!passa([p.titulo, p.sub, p.nome].join(" "))) continue;
    out.push({tipo: "pes", etapa: etapaPessoal(p.status), p});
  }
  return out;
}

function cardFin(t){
  const resp = String(t.responsavel || "").toLowerCase(), feita = t.etapa === "feita";
  const cls = ["ft-card", resp ? "" : "equipe", t.prioridade === "alta" && !feita ? "alta" : "", feita ? "feita" : ""].join(" ");
  const meta = [
    resp ? pessoaHtml(resp) : '<span class="ft-tag equipe">Toda a equipe</span>',
    t.prioridade === "alta" && !feita ? '<span class="ft-tag alta">Prioridade alta</span>' : "",
    t.categoria ? `<span>${esc(t.categoria)}</span>` : "",
    t.aluno_nome ? `<span>${esc(t.aluno_nome)}</span>` : "",
    t.valor ? `<span>${esc(brl(t.valor))}</span>` : "",
    prazoTag(t.prazo, feita),
    feita && t.resolvida_por ? `<span class="ft-tag ok">Resolvida por ${esc(nomeDe(t.resolvida_por).split(" ")[0])}${t.resolvida_em ? " · " + esc(dataBR(t.resolvida_em)) : ""}</span>` : ""
  ].filter(Boolean).join("");
  return `<div class="${cls}" draggable="true" data-id="${esc(t.id)}" role="button" tabindex="0" aria-label="${esc(t.titulo)}">
    <button class="ck ${feita ? "on" : ""}" type="button" data-ck="${esc(t.id)}" title="${feita ? "Reabrir" : "Marcar como resolvida (fica no seu nome)"}" aria-label="${feita ? "Reabrir" : "Marcar como resolvida"}">${feita ? "✓" : ""}</button>
    <div class="tt">${esc(t.titulo)}</div>
    <div class="mt">${meta}</div>
    ${!resp && !feita ? `<button class="ft-btn sm ft-pegar" type="button" data-pegar="${esc(t.id)}">Pegar para mim</button>` : ""}
  </div>`;
}
function cardGrupo(g){
  const feita = g.etapa === "feita", alta = g.prioridade === "Alta" && !feita, pode = !!g.minha;
  const quem = feita ? `<span class="ft-tag ok">Resolvida por ${esc(nomeDe(g.resolvedor).split(" ")[0])}${g.concluida_em ? " · " + esc(dataBR(g.concluida_em)) : ""}</span>`
    : g.fazendo.length ? g.fazendo.map(pessoaHtml).join("") : '<span class="ft-tag equipe">Toda a equipe</span>';
  return `<div class="ft-card equipe ${alta ? "alta" : ""} ${feita ? "feita" : ""}" data-grp="${esc(g.key)}" role="button" tabindex="0" aria-label="${esc(g.titulo)}">
    <button class="ck ${feita ? "on" : ""} ${pode && !feita ? "" : "trava"}" type="button" ${pode && !feita ? `data-ckg="${esc(g.key)}"` : "disabled"} title="${feita ? "Resolvida" : pode ? "Marcar como resolvida (fica no seu nome e sai da lista dos colegas)" : "Esta tarefa não foi enviada para você"}" aria-label="Marcar como resolvida">${feita ? "✓" : ""}</button>
    <div class="tt">${esc(g.titulo)}</div>
    <div class="mt">${quem}${alta ? '<span class="ft-tag alta">Prioridade alta</span>' : ""}<span>Enviada pelo sistema</span>${prazoTag(g.prazo, feita)}</div>
    ${!feita && !g.fazendo.length && pode ? `<button class="ft-btn sm ft-pegar" type="button" data-pegarg="${esc(g.key)}">Pegar para mim</button>` : ""}
  </div>`;
}
function cardPes(p){
  const minha = p.pessoa === ME && p.origem === "minha", feita = !!p.feita;
  return `<div class="ft-card pessoal ${feita ? "feita" : ""}" data-pes="${esc(p.origem + "|" + p.id)}" role="button" tabindex="0" aria-label="${esc(p.titulo)}">
    <button class="ck ${feita ? "on" : ""} ${minha ? "" : "trava"}" type="button" ${minha ? `data-ckp="${esc(p.id)}"` : "disabled"} title="${minha ? "Marcar na sua Minha área" : "Só a própria pessoa muda, na Minha área"}" aria-label="Situação">${feita ? "✓" : ""}</button>
    <div class="tt">${esc(p.titulo)}</div>
    <div class="mt">${pessoaHtml(p.pessoa)}<span>Minha área${p.origem !== "minha" ? " · " + esc({projeto: "Projeto", evento: "Calendário", obra: "Administrativo", conteudo: "Marketing"}[p.origem] || p.origem) : ""}</span>${p.prioridade === "Alta" && !feita ? '<span class="ft-tag alta">Alta</span>' : ""}${prazoTag(p.prazo, feita)}</div>
  </div>`;
}

function desenhar(){
  const abertas = S.tarefas.filter(t => t.etapa !== "feita");
  const gAb = S.grupos.filter(g => g.etapa !== "feita"), pAb = S.pessoais.filter(p => !p.feita && !p.grupo);
  const chips = [["", "Todos", abertas.length + gAb.length + pAb.length, ""],
    ["equipe", "Para toda a equipe", abertas.filter(t => !t.responsavel).length + gAb.filter(g => !g.fazendo.length).length, "equipe"]]
    .concat(S.equipe.map(p => [p.email, p.nome.split(" ")[0], abertas.filter(t => String(t.responsavel || "").toLowerCase() === p.email).length + gAb.filter(g => g.fazendo.includes(p.email)).length + pAb.filter(x => x.pessoa === p.email).length, ""]));
  $("resumo").innerHTML = chips.map(c => `<button class="ft-chip ${c[3]}" type="button" data-f="${esc(c[0])}" aria-pressed="${S.filtro === c[0]}">${esc(c[1])} <b>${c[2]}</b></button>`).join("");
  const L = lista();
  $("quadro").innerHTML = ETAPAS.map(([et, nome]) => {
    const fin = L.filter(x => x.tipo === "fin" && x.etapa === et).sort((a, b) => (a.t.responsavel ? 1 : 0) - (b.t.responsavel ? 1 : 0) || (a.t.prioridade === "alta" ? -1 : 0) - (b.t.prioridade === "alta" ? -1 : 0) || a.t.ordem - b.t.ordem);
    const pes = L.filter(x => x.tipo === "pes" && x.etapa === et).sort((a, b) => String(a.p.prazo || "9").localeCompare(String(b.p.prazo || "9")));
    const eq = fin.filter(x => !x.t.responsavel), dono = fin.filter(x => x.t.responsavel);
    const grp = L.filter(x => x.tipo === "grp" && x.etapa === et).sort((a, b) => String(a.g.prazo || "9").localeCompare(String(b.g.prazo || "9")) || a.g.titulo.localeCompare(b.g.titulo, "pt-BR"));
    let h = "";
    if(eq.length || grp.length) h += (et === "a_fazer" ? '<div class="ft-sub">Para toda a equipe · alguém pega</div>' : et === "feita" ? "" : '<div class="ft-sub">Do Financeiro como um todo</div>') + eq.map(x => cardFin(x.t)).join("") + grp.map(x => cardGrupo(x.g)).join("");
    if(dono.length) h += (eq.length && et === "a_fazer" ? '<div class="ft-sub">Com responsável</div>' : "") + dono.map(x => cardFin(x.t)).join("");
    if(pes.length) h += '<div class="ft-sub">Da Minha área de cada um</div>' + pes.map(x => cardPes(x.p)).join("");
    if(!h) h = '<div class="ft-vazio">Nada aqui.</div>';
    return `<section class="ft-col" data-etapa="${et}"><h2>${esc(nome)}${et === "feita" ? " <small style=\"text-transform:none;font-weight:600\">(30 dias)</small>" : ""}<span>${fin.length + grp.length + pes.length}</span></h2>${h}</section>`;
  }).join("");
}

async function mudar(id, campos, msg){
  const t = S.tarefas.find(x => x.id === id);
  const {data, error} = await sb.from("fin_tarefas").update(campos).eq("id", id).select().single();
  if(error){ toast("Não consegui salvar: " + error.message); return null; }
  if(t) Object.assign(t, data); else S.tarefas.push(data);
  desenhar(); if(msg) toast(msg);
  return data;
}

/* cliques */
$("resumo").addEventListener("click", e => { const b = e.target.closest("[data-f]"); if(!b) return; S.filtro = b.dataset.f; desenhar(); });
$("busca").addEventListener("input", e => { S.busca = e.target.value.trim().toLowerCase(); desenhar(); });
$("verp").addEventListener("change", e => { S.verPessoais = e.target.checked; desenhar(); });
$("nova").addEventListener("click", () => formTarefa(null));
$("quadro").addEventListener("click", async e => {
  const ck = e.target.closest("[data-ck]");
  if(ck){ e.stopPropagation(); const t = S.tarefas.find(x => x.id === ck.dataset.ck); if(!t) return;
    if(t.etapa === "feita") await mudar(t.id, {etapa: t.responsavel ? "fazendo" : "a_fazer"}, "Tarefa reaberta");
    else await mudar(t.id, {etapa: "feita"}, "Feita! Ficou registrada no seu nome.");
    return; }
  const ckp = e.target.closest("[data-ckp]");
  if(ckp){ e.stopPropagation(); const p = S.pessoais.find(x => x.origem === "minha" && x.id === ckp.dataset.ckp); if(!p) return;
    const st = p.feita ? "A fazer" : "Feita";
    const {error} = await sb.from("minha_tarefas").update({status: st}).eq("id", p.id);
    if(error){ toast("Não consegui salvar: " + error.message); return; }
    p.status = st; p.feita = st === "Feita"; desenhar(); toast(p.feita ? "Marcada como feita na sua Minha área" : "Reaberta"); return; }
  const ckg = e.target.closest("[data-ckg]");
  if(ckg){ e.stopPropagation(); const g = S.grupos.find(x => x.key === ckg.dataset.ckg); if(!g || !g.minha) return;
    const {error} = await sb.from("minha_tarefas").update({status: "Feita"}).eq("id", g.minha.id);
    if(error){ toast("Não consegui salvar: " + error.message); return; }
    toast("Feita! Ficou no seu nome e saiu da lista dos colegas."); await carregar(); return; }
  const pgg = e.target.closest("[data-pegarg]");
  if(pgg){ e.stopPropagation(); const g = S.grupos.find(x => x.key === pgg.dataset.pegarg); if(!g || !g.minha) return;
    const {error} = await sb.from("minha_tarefas").update({status: "Fazendo"}).eq("id", g.minha.id);
    if(error){ toast("Não consegui salvar: " + error.message); return; }
    g.minha.status = "Fazendo"; montarGrupos(); desenhar(); toast("A tarefa agora é sua"); return; }
  const pg = e.target.closest("[data-pegar]");
  if(pg){ e.stopPropagation(); await mudar(pg.dataset.pegar, {responsavel: ME, etapa: "fazendo"}, "A tarefa agora é sua"); return; }
  const c = e.target.closest(".ft-card"); if(!c) return;
  if(c.dataset.id) location.hash = "t/" + c.dataset.id;
  else if(c.dataset.grp) verGrupo(c.dataset.grp);
  else if(c.dataset.pes) verPessoal(c.dataset.pes);
});
$("quadro").addEventListener("keydown", e => { if(e.key === "Enter" && e.target.classList.contains("ft-card")) e.target.click(); });

/* arrastar e soltar (só tarefas do quadro) */
let arrastando = null;
$("quadro").addEventListener("dragstart", e => { const c = e.target.closest(".ft-card[data-id]"); if(!c){ e.preventDefault(); return; } arrastando = c.dataset.id; c.classList.add("arrastando"); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", arrastando); });
$("quadro").addEventListener("dragend", e => { const c = e.target.closest(".ft-card"); if(c) c.classList.remove("arrastando"); document.querySelectorAll(".ft-col.alvo").forEach(x => x.classList.remove("alvo")); arrastando = null; });
$("quadro").addEventListener("dragover", e => { const col = e.target.closest(".ft-col"); if(!col || !arrastando) return; e.preventDefault(); document.querySelectorAll(".ft-col.alvo").forEach(x => x !== col && x.classList.remove("alvo")); col.classList.add("alvo"); });
$("quadro").addEventListener("drop", async e => {
  const col = e.target.closest(".ft-col"); if(!col || !arrastando) return; e.preventDefault();
  const id = arrastando, et = col.dataset.etapa, t = S.tarefas.find(x => x.id === id); arrastando = null;
  col.classList.remove("alvo");
  if(!t || t.etapa === et) return;
  const campos = {etapa: et, ordem: Date.now() / 1000};
  if(!t.responsavel && (et === "fazendo" || et === "aguardando")) campos.responsavel = ME;
  await mudar(id, campos, et === "feita" ? "Feita! Ficou registrada no seu nome." : "Movida para " + NOME_ETAPA[et]);
});

/* detalhe e formulário */
const dlg = $("dlg");
dlg.addEventListener("close", () => { if(/^#t\//.test(location.hash)) history.replaceState(null, "", location.pathname + location.search); });
window.addEventListener("hashchange", abrirDoHash);
function abrirDoHash(){ const m = location.hash.match(/^#t\/([0-9a-f-]{36})$/i); if(!m) return; const t = S.tarefas.find(x => x.id === m[1]);
  if(t) formTarefa(t); else sb.from("fin_tarefas").select("*").eq("id", m[1]).maybeSingle().then(r => { if(r.data){ S.tarefas.push(r.data); formTarefa(r.data); } else toast("Tarefa não encontrada"); }); }

function opcoesPessoas(sel, vazio){
  return (vazio ? `<option value="">${esc(vazio)}</option>` : "") + S.equipe.map(p => `<option value="${esc(p.email)}" ${p.email === String(sel || "").toLowerCase() ? "selected" : ""}>${esc(p.nome)}</option>`).join("")
    + (sel && !S.equipe.some(p => p.email === String(sel).toLowerCase()) ? `<option value="${esc(sel)}" selected>${esc(sel)}</option>` : "");
}

function verGrupo(key){
  const g = S.grupos.find(x => x.key === key); if(!g) return;
  const feita = g.etapa === "feita";
  const para = [...new Set(g.copias.map(c => c.pessoa))];
  dlg.innerHTML = `<h3>${esc(g.titulo)}</h3>
    <p class="sub">Tarefa do Financeiro como um todo, enviada pelo sistema${g.prazo ? " · prazo " + esc(dataBR(g.prazo)) : ""}. ${feita ? "" : "Quem fizer marca como feita: fica no nome dela e sai da lista dos colegas."}</p>
    ${g.sub ? `<div class="ft-ler">${esc(g.sub)}</div>` : ""}
    <p class="sub" style="margin-top:10px">${feita ? "" : (g.fazendo.length ? "Fazendo: " + esc(g.fazendo.map(nomeDe).join(", ")) + " · " : "") + "Na lista de: " + esc(para.map(nomeDe).join(", "))}</p>
    ${feita ? `<div class="ft-resolv"><b>Resolvida${g.concluida_em ? " em " + esc(dataBR(g.concluida_em)) : ""}.</b> Se foi outra pessoa, troque aqui.
      <label for="g-rp">Quem resolveu</label><select id="g-rp">${opcoesPessoas(g.resolvedor)}</select></div>` : ""}
    <div class="pe"><span></span><div>
      ${!feita && g.minha ? `<button class="ft-btn" type="button" id="g-feita">Marcar como feita</button>` : ""}
      ${feita ? `<button class="ft-btn pri" type="button" id="g-salvar">Salvar</button>` : ""}
      <button class="ft-btn" type="button" id="g-fechar">Fechar</button></div></div>`;
  dlg.showModal();
  $("g-fechar").addEventListener("click", () => dlg.close());
  if($("g-feita")) $("g-feita").addEventListener("click", async () => {
    const {error} = await sb.from("minha_tarefas").update({status: "Feita"}).eq("id", g.minha.id);
    if(error){ toast("Não consegui salvar: " + error.message); return; }
    dlg.close(); toast("Feita! Ficou no seu nome e saiu da lista dos colegas."); await carregar(); });
  if($("g-salvar")) $("g-salvar").addEventListener("click", async () => {
    const em = $("g-rp").value; if(!em || em === g.resolvedor){ dlg.close(); return; }
    const {error} = await sb.rpc("fin_tarefa_resolvedor", {p_id: g.feitaId, p_email: em});
    if(error){ toast("Não consegui trocar: " + error.message); return; }
    dlg.close(); toast("Agora consta como resolvida por " + nomeDe(em).split(" ")[0]); await carregar(); });
}

function verPessoal(chave){
  const [orig, id] = chave.split("|"); const p = S.pessoais.find(x => x.origem === orig && x.id === id); if(!p) return;
  dlg.innerHTML = `<h3>${esc(p.titulo)}</h3><p class="sub">Tarefa da Minha área de ${esc(p.nome)} · ${esc(p.status || "")}${p.prazo ? " · prazo " + esc(dataBR(p.prazo)) : ""}</p>
    ${p.sub ? `<div class="ft-ler">${esc(p.sub)}</div>` : ""}
    <p class="sub" style="margin-top:12px">Só ${esc(p.pessoa === ME ? "você muda" : p.nome.split(" ")[0] + " muda")} esta tarefa, na Minha área.</p>
    <div class="pe"><span></span><div>${p.pessoa === ME && p.link ? `<a class="ft-btn" href="../../${esc(p.link)}">Abrir na Minha área</a>` : ""}<button class="ft-btn" type="button" value="x" onclick="this.closest('dialog').close()">Fechar</button></div></div>`;
  dlg.showModal();
}

async function formTarefa(t){
  const nova = !t; t = t || {etapa: "a_fazer", prioridade: "normal"};
  const feita = t.etapa === "feita";
  const podeApagar = !nova && (String(t.criada_por || "").toLowerCase() === ME || P.tem(perms, "config"));
  dlg.innerHTML = `<form method="dialog" id="ftf">
    <h3>${nova ? "Nova tarefa" : esc(t.titulo)}</h3>
    <p class="sub">${nova ? "Deixe o responsável em branco para ir para toda a equipe: quem for resolver pega." : "Criada " + esc(quandoBR(t.criada_em)) + (t.criada_por ? " por " + esc(nomeDe(t.criada_por)) : "")}</p>
    <label for="f-tit">Tarefa</label><input id="f-tit" required maxlength="200" value="${esc(t.titulo || "")}">
    <label for="f-desc">O que é e o que fazer</label><textarea id="f-desc">${esc(t.descricao || "")}</textarea>
    <div class="duas">
      <div><label for="f-resp">Responsável</label><select id="f-resp">${opcoesPessoas(t.responsavel, "Para toda a equipe (alguém pega)")}</select></div>
      <div><label for="f-et">Situação</label><select id="f-et">${ETAPAS.map(([v, n]) => `<option value="${v}" ${v === t.etapa ? "selected" : ""}>${n}</option>`).join("")}</select></div>
      <div><label for="f-pr">Prioridade</label><select id="f-pr">${PRIOR.map(([v, n]) => `<option value="${v}" ${v === t.prioridade ? "selected" : ""}>${n}</option>`).join("")}</select></div>
      <div><label for="f-pz">Prazo</label><input id="f-pz" type="date" value="${esc(t.prazo || "")}"></div>
      <div><label for="f-cat">Categoria</label><input id="f-cat" maxlength="80" value="${esc(t.categoria || "")}" placeholder="Ex.: Cobrança indevida (Asaas)"></div>
      <div><label for="f-al">Aluno</label><input id="f-al" maxlength="120" value="${esc(t.aluno_nome || "")}"></div>
      <div><label for="f-val">Valor (R$)</label><input id="f-val" type="number" step="0.01" min="0" value="${t.valor != null ? esc(t.valor) : ""}"></div>
      <div><label for="f-lk">Link no Cora Wainer</label><input id="f-lk" maxlength="300" value="${esc(t.link || "")}" placeholder="financeiro/migracao/#cob_ja_paga"></div>
    </div>
    ${t.link ? `<p class="sub" style="margin-top:6px"><a href="../../${esc(String(t.link).replace(/^\/+/, ""))}">Abrir o link da tarefa</a></p>` : ""}
    <div class="ft-resolv" id="f-rbox" ${feita ? "" : "hidden"}>
      <b>Resolvida${t.resolvida_em ? " em " + esc(dataBR(t.resolvida_em)) : ""}.</b> Quem marca o check fica como quem resolveu. Se foi outra pessoa, troque aqui.
      <label for="f-rp">Quem resolveu</label><select id="f-rp">${opcoesPessoas(t.resolvida_por || (feita ? "" : ME), feita ? "—" : "")}</select>
    </div>
    ${nova ? "" : `<div class="ft-hist"><h4>Histórico e comentários</h4><ul id="f-hist"><li><small>Carregando…</small></li></ul>
      <div class="nova"><input id="f-nota" maxlength="1000" placeholder="Escreva um comentário (ex.: liguei para a aluna, aguardando retorno)"><button class="ft-btn sm" type="button" id="f-notab">Comentar</button></div></div>`}
    <div class="pe"><span>${podeApagar ? '<button class="ft-btn perigo" type="button" id="f-del">Apagar</button>' : ""}</span>
      <div><button class="ft-btn" type="button" id="f-cancel">Fechar</button><button class="ft-btn pri" type="submit" id="f-ok">${nova ? "Criar tarefa" : "Salvar"}</button></div></div>
  </form>`;
  if(!dlg.open) dlg.showModal();
  $("f-et").addEventListener("change", e => { $("f-rbox").hidden = e.target.value !== "feita"; if(e.target.value === "feita" && !$("f-rp").value) $("f-rp").value = ME; });
  $("f-cancel").addEventListener("click", () => dlg.close());
  if(!nova){
    carregarHist(t.id);
    $("f-notab").addEventListener("click", async () => { const tx = $("f-nota").value.trim(); if(!tx) return;
      const {error} = await sb.from("fin_tarefas_notas").insert({tarefa_id: t.id, autor: ME, texto: tx});
      if(error){ toast("Não consegui comentar: " + error.message); return; } $("f-nota").value = ""; carregarHist(t.id); });
  }
  if(podeApagar) $("f-del").addEventListener("click", async () => {
    if(!confirm("Apagar esta tarefa? O histórico dela também some.")) return;
    const {error} = await sb.from("fin_tarefas").delete().eq("id", t.id);
    if(error){ toast("Não consegui apagar: " + error.message); return; }
    S.tarefas = S.tarefas.filter(x => x.id !== t.id); dlg.close(); desenhar(); toast("Tarefa apagada");
  });
  $("ftf").addEventListener("submit", async e => {
    e.preventDefault();
    const et = $("f-et").value;
    const row = {titulo: $("f-tit").value.trim(), descricao: $("f-desc").value.trim() || null, responsavel: $("f-resp").value || null, etapa: et,
      prioridade: $("f-pr").value, prazo: $("f-pz").value || null, categoria: $("f-cat").value.trim() || null, aluno_nome: $("f-al").value.trim() || null,
      valor: $("f-val").value === "" ? null : Number($("f-val").value), link: $("f-lk").value.trim().replace(/^\/+/, "") || null};
    if(!row.titulo){ $("f-tit").focus(); return; }
    if(et === "feita"){ const rp = $("f-rp").value || ME; if(nova || rp !== String(t.resolvida_por || "").toLowerCase() || t.etapa !== "feita") row.resolvida_por = rp; }
    $("f-ok").disabled = true;
    if(nova){
      row.criada_por = ME;
      const {data, error} = await sb.from("fin_tarefas").insert(row).select().single();
      $("f-ok").disabled = false;
      if(error){ toast("Não consegui criar: " + error.message); return; }
      S.tarefas.push(data); dlg.close(); desenhar(); toast(row.responsavel ? "Tarefa criada e avisada para " + nomeDe(row.responsavel).split(" ")[0] : "Tarefa criada para toda a equipe");
    } else {
      const ok = await mudar(t.id, row, "Tarefa salva"); $("f-ok").disabled = false; if(ok) dlg.close();
    }
  });
}

async function carregarHist(id){
  const {data, error} = await sb.from("fin_tarefas_notas").select("*").eq("tarefa_id", id).order("quando", {ascending: false});
  const ul = $("f-hist"); if(!ul) return;
  if(error){ ul.innerHTML = '<li><small>Não consegui ler o histórico.</small></li>'; return; }
  ul.innerHTML = (data || []).map(n => `<li>${esc(n.texto)}<small>${esc(n.autor ? nomeDe(n.autor) : "Sistemas")} · ${esc(quandoBR(n.quando))}</small></li>`).join("") || "<li><small>Sem histórico ainda.</small></li>";
}

await carregar();
})();
