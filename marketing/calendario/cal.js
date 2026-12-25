/* Marketing › Calendário de conteúdo.
   Veio do calendário de conteúdo do artefato "Wainer · Tarefas e Feedback": disparos de WhatsApp, posts nas redes e e-mails.
   Cada conteúdo tem data de publicação/envio, canal, responsável, status e revisão (comentar, pedir ajuste, aprovar).
   A entrega do material é sempre 2 dias antes; ela aparece na visão Dia, na Produção, na Lista e em Minha área › Minhas tarefas do responsável.
   Chamado #43: a grade do Mês e da Semana mostra só as datas de publicação/envio (sem os cartões ⏱ de entrega).
   As redes se separam pelo canal em Stories, Feed, YouTube e LinkedIn (GRUPOS); a cor dos cartões é a do status (--st-*).
   Telas (#hash): calendario (mês), producao (kanban por status), lista (por prazo); #c/<id> abre um conteúdo (links dos avisos).
   Banco: mkt_conteudo (RLS marketing.calendario), RPC mkt_conteudo_tarefa (Minhas tarefas). SQL: supabase/sql/marketing_calendario.sql */
(function(){
"use strict";
const P = window.Portal, sb = P.sb, esc = P.esc, $ = id => document.getElementById(id);
const PAG = "marketing.calendario";
const TIPOS = {
  disparo: {n: "Disparos", u: "Disparo", ab: "WA", canais: ["WhatsApp (API)", "WhatsApp (lista)", "Grupo de WhatsApp", "SMS"]},
  rede: {n: "Redes", u: "Post nas redes", ab: "RS", canais: ["Instagram · stories", "Instagram · feed", "Instagram · carrossel", "Instagram · reels", "Facebook", "TikTok", "YouTube", "LinkedIn"]},
  email: {n: "E-mails", u: "E-mail", ab: "EM", canais: ["E-mail marketing (RD)", "Régua de nutrição", "E-mail transacional"]}
};
/* Filtros e rótulos: a rede (tipo "rede" no banco) se divide pelo canal em Stories, Feed, YouTube e LinkedIn. */
const GRUPOS = {
  disparo: {n: "Disparos", u: "Disparo", ab: "WA", tipo: "disparo", canais: TIPOS.disparo.canais},
  stories: {n: "Stories", u: "Stories", ab: "ST", tipo: "rede", canais: ["Instagram · stories"]},
  feed: {n: "Feed", u: "Feed", ab: "FE", tipo: "rede", canais: ["Instagram · feed", "Instagram · carrossel", "Instagram · reels", "Facebook", "TikTok"]},
  youtube: {n: "YouTube", u: "YouTube", ab: "YT", tipo: "rede", canais: ["YouTube"]},
  linkedin: {n: "LinkedIn", u: "LinkedIn", ab: "IN", tipo: "rede", canais: ["LinkedIn"]},
  email: {n: "E-mails", u: "E-mail", ab: "EM", tipo: "email", canais: TIPOS.email.canais}
};
const grupoDe = x => { if(x.tipo !== "rede") return GRUPOS[x.tipo] ? x.tipo : "feed"; const c = String(x.canal || "").toLowerCase(); return c.includes("stories") ? "stories" : c.includes("youtube") ? "youtube" : c.includes("linkedin") ? "linkedin" : "feed"; };
const G = x => GRUPOS[grupoDe(x)];
/* A cor dos cartões é sempre a do status (tokens --st-* em cores.css): cinza a fazer, amarelo em andamento (inclui revisão e aprovado), laranja programado, verde publicado, vermelho cancelado. */
const ST = [["planejado", "A fazer", "var(--st-fazer)"], ["producao", "Em andamento", "var(--st-andamento)"], ["revisao", "Em revisão", "var(--st-andamento)"], ["aprovado", "Aprovado", "var(--st-andamento)"], ["programado", "Programado", "var(--st-programado)"], ["enviado", "Publicado / enviado", "var(--st-publicado)"], ["cancelado", "Cancelado", "var(--st-cancelado)"]];
const STC = Object.fromEntries(ST.map(s => [s[0], s[2]]));
const sc = x => STC[x.status] || STC.planejado;
const STN = Object.fromEntries(ST.map(s => [s[0], s[1]]));
const PRIO = [["alta", "Alta"], ["media", "Média"], ["baixa", "Baixa"]];
const VIEWS = [["calendario", "Calendário do mês"], ["producao", "Produção (kanban)"], ["lista", "Lista e prazos"]];
/* lista base de produtos (a mesma da tabela mkt_produtos); usada se a tabela ainda não puder ser lida */
const PRODUTOS_BASE = [["Pós-Graduação", ["Pós em TCC", "Pós em Contextuais", "Pós em Processos", "Pós em Neurociências", "Pós em Trauma", "Instituto de Pós (geral)"]],
  ["Formações", ["Formação em TCC", "Formação em TE", "Raciocínio Clínico"]], ["Cursos online", ["EAD / Cursos de extensão", "Combos EAD", "Wainer Play", "Wainer Plus"]],
  ["Eventos e encontros", ["Supervisão", "Lives", "Congresso Wainer", "Esquematize", "Jornada Acadêmica", "Simpósio", "Workshop Ida e Joan"]],
  ["Institucional", ["Marca Wainer (institucional)", "Canal do YouTube", "#EUSOUWAINER"]]].flatMap(([c, l], i) => l.map((n, j) => ({nome: n, categoria: c, ordem: i * 10 + j})));
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const lsG = k => { try{ return localStorage.getItem("mkcal_" + k); }catch(_){ return null; } };
const lsS = (k, v) => { try{ localStorage.setItem("mkcal_" + k, v); }catch(_){} };
const S = {eu: null, me: "", itens: [], pessoas: [], produtos: PRODUTOS_BASE.slice(), prod: lsG("prod") || "", view: "calendario", mes: null, tipo: lsG("tipo") || "tudo", resp: lsG("resp") || "", q: "", pode: false, feito: false, carregado: false, erro: null};

/* ---------- datas ---------- */
const pad = n => String(n).padStart(2, "0");
const ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const pd = s => { if(!s) return null; const [a, b, c] = String(s).slice(0, 10).split("-").map(Number); return new Date(a, b - 1, c); };
const hoje = () => ymd(new Date());
const br = s => s ? String(s).slice(0, 10).split("-").reverse().join("/") : "—";
const br5 = s => br(s).slice(0, 5);
const somaDias = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
const ENT = s => s ? somaDias(s, -2) : "";
const feito = x => ["aprovado", "programado", "enviado"].includes(x.status);
/* programado e a data/hora já passou: falta o responsável confirmar se deu certo */
const momento = x => new Date(x.data + "T" + (/^\d{1,2}:\d{2}/.test(x.hora || "") ? x.hora.padStart(5, "0") : "09:00") + ":00");
const passou = x => x.status === "programado" && momento(x) <= new Date();
const btnOk = x => passou(x) && S.pode ? '<span class="cc-ok-w"><button type="button" class="cc-ok" data-ok="' + esc(x.id) + '" title="Confirmar que foi ' + (x.tipo === "rede" ? "publicado" : "enviado") + '">✓ Deu certo</button><button type="button" class="cc-nok" data-nok="' + esc(x.id) + '" title="Marcar que não aconteceu">✗</button></span>' : "";
const fora = x => x.status === "cancelado";
const atrasado = x => !feito(x) && !fora(x) && ENT(x.data) < hoje();
/* produtos agrupados por categoria (na ordem da lista) */
const categorias = () => { const m = new Map(); [...S.produtos].sort((a, b) => (a.ordem || 0) - (b.ordem || 0) || a.nome.localeCompare(b.nome, "pt-BR")).forEach(p => { if(!m.has(p.categoria)) m.set(p.categoria, []); m.get(p.categoria).push(p.nome); }); return m; };
const categoriaDe = nome => (S.produtos.find(p => p.nome === nome) || {}).categoria || "";
if(!GRUPOS[S.tipo]) S.tipo = "tudo"; // escolha antiga ("rede") guardada no aparelho
S.mes = (() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); })();
S.ref = hoje(); // dia de referência das escalas Semana e Dia
const celular = () => !!(window.matchMedia && matchMedia("(max-width:760px)").matches);
S.escala = lsG("escala") || (celular() ? "semana" : "mes");
const ESCALAS = [["dia", "Dia"], ["semana", "Semana"], ["mes", "Mês"]];
const DSEM = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const MES3 = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const segunda = k => { const d = pd(k); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return ymd(d); };
const comEscala = () => S.view === "calendario" || S.view === "producao";
function rotuloPeriodo(){
  if(!comEscala() || S.escala === "mes"){ const mn = MESES[S.mes.getMonth()] + " de " + S.mes.getFullYear(); return mn[0].toUpperCase() + mn.slice(1); }
  if(S.escala === "dia"){ const d = pd(S.ref); return DSEM[d.getDay()] + ", " + d.getDate() + " de " + MES3[d.getMonth()]; }
  const a = pd(segunda(S.ref)), b = pd(somaDias(segunda(S.ref), 6));
  return a.getDate() + (a.getMonth() !== b.getMonth() ? " de " + MES3[a.getMonth()] : "") + " a " + b.getDate() + " de " + MES3[b.getMonth()];
}
const ehHoje = () => comEscala() && S.escala !== "mes" ? (S.escala === "dia" ? S.ref === hoje() : segunda(S.ref) === segunda(hoje())) : ymd(S.mes).slice(0, 7) === hoje().slice(0, 7);
function andar(n){
  if(!n){ S.ref = hoje(); const t = new Date(); S.mes = new Date(t.getFullYear(), t.getMonth(), 1); return; }
  if(comEscala() && S.escala !== "mes"){ S.ref = somaDias(S.ref, n * (S.escala === "dia" ? 1 : 7)); const d = pd(S.ref); S.mes = new Date(d.getFullYear(), d.getMonth(), 1); return; }
  S.mes = new Date(S.mes.getFullYear(), S.mes.getMonth() + n, 1);
  S.ref = ymd(S.mes).slice(0, 7) === hoje().slice(0, 7) ? hoje() : ymd(S.mes);
}

/* ---------- utilidades ---------- */
function toast(t){ const el = $("toast"); el.textContent = t; el.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => el.hidden = true, 3200); }
const erroTxt = e => (e && (e.message || e.error_description)) || String(e || "erro");
const pessoa = email => S.pessoas.find(p => p.email === String(email || "").toLowerCase());
const nomeDe = email => { const p = pessoa(email); return p ? (p.nome || p.email) : (email || "Sem responsável"); };
const primeiro = email => String(nomeDe(email)).split(/\s+/)[0];
const av = (email, t) => email ? P.avatar(pessoa(email) || {nome: email, email}, t || 26) : '<span class="avatar" style="width:' + (t || 26) + 'px;height:' + (t || 26) + 'px;font-size:10px;opacity:.5">–</span>';
const doTipo = x => S.tipo === "tudo" || grupoDe(x) === S.tipo;
const verbo = x => x.tipo === "rede" ? "publica" : "envia";
const stPill = (s, x) => x && passou(x) ? '<span class="cc-st s-confirmar">Confirmar?</span>' : '<span class="cc-st s-' + esc(s) + '">' + esc(STN[s] || s) + '</span>';
const opts = (l, sel, vazio) => (vazio !== undefined ? '<option value="">' + esc(vazio) + '</option>' : '') + l.map(o => { const v = Array.isArray(o) ? o[0] : o, n = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(v) + '"' + (String(v) === String(sel == null ? "" : sel) ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join("");
const norm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const linkOk = l => /^https:\/\//.test(String(l || ""));

/* filtros comuns (responsável e busca); o tipo é filtrado em cada tela */
function filtrados(semTipo){
  const q = norm(S.q.trim());
  const pr = S.prod, okP = x => !pr || (pr.startsWith("cat:") ? categoriaDe(x.produto) === pr.slice(4) : x.produto === pr);
  return S.itens.filter(x => (semTipo || doTipo(x)) && (!S.resp || x.responsavel === S.resp) && okP(x)
    && (!q || norm([x.titulo, x.texto, x.produto, x.campanha, x.canal, x.publico, x.objetivo, x.resultado].join(" ")).includes(q)));
}

/* ---------- dados ---------- */
async function carregar(){
  const {data, error} = await sb.from("mkt_conteudo").select("*").order("data").limit(5000);
  if(error) throw error;
  S.itens = (data || []).map(x => Object.assign(x, {responsavel: x.responsavel ? String(x.responsavel).toLowerCase() : "", coments: Array.isArray(x.coments) ? x.coments : []}));
  S.carregado = true;
  try{ const r = await sb.from("mkt_produtos").select("nome,categoria,ordem,ativo").eq("ativo", true).order("ordem"); if(!r.error && r.data && r.data.length) S.produtos = r.data; }catch(_){}
  // produtos já usados em conteúdos e que não estão na lista entram em "Outros"
  S.itens.forEach(x => { if(x.produto && !S.produtos.some(p => p.nome === x.produto)) S.produtos.push({nome: x.produto, categoria: "Outros", ordem: 999}); });
}
async function novoProduto(nome, categoria){
  nome = String(nome || "").trim(); categoria = String(categoria || "").trim() || "Outros";
  if(!nome) throw new Error("Escreva o nome do produto.");
  if(S.produtos.some(p => norm(p.nome) === norm(nome))) return S.produtos.find(p => norm(p.nome) === norm(nome)).nome;
  const ordem = Math.max(0, ...S.produtos.filter(p => p.categoria === categoria).map(p => p.ordem || 0)) + 1;
  const {error} = await sb.from("mkt_produtos").insert({nome, categoria, ordem: categoria === "Outros" ? 999 : ordem});
  if(error) throw error;
  S.produtos.push({nome, categoria, ordem}); return nome;
}
async function salvar(obj){
  const reg = Object.assign({}, obj); delete reg.criado_em; delete reg.atualizado_em; delete reg.atualizado_por; delete reg.criado_por;
  if("responsavel" in reg) reg.responsavel = reg.responsavel || null;
  const q = reg.id ? sb.from("mkt_conteudo").update(reg).eq("id", reg.id) : sb.from("mkt_conteudo").insert(reg);
  const {data, error} = await q.select().single();
  if(error) throw error;
  data.responsavel = data.responsavel || ""; data.coments = data.coments || [];
  const i = S.itens.findIndex(x => x.id === data.id); if(i < 0) S.itens.push(data); else S.itens[i] = data;
  S.itens.sort((a, b) => (a.data + (a.hora || "")).localeCompare(b.data + (b.hora || "")));
  return data;
}
async function excluir(id){ const {error} = await sb.from("mkt_conteudo").delete().eq("id", id); if(error) throw error; S.itens = S.itens.filter(x => x.id !== id); }
async function mudarStatus(id, st){
  const x = S.itens.find(z => z.id === id); if(!x || x.status === st) return;
  try{ await salvar({id, status: st}); toast(STN[st]); render(); }catch(e){ toast("Não foi possível salvar: " + erroTxt(e)); }
}

/* ---------- navegação ---------- */
function rota(){ const h = decodeURIComponent(location.hash.replace(/^#/, "")); if(h.startsWith("c/")) return {view: S.view, abrir: h.slice(2)}; return {view: VIEWS.some(v => v[0] === h) ? h : "calendario", abrir: null}; }
function nav(){
  const n = {base: "../../", eu: S.eu, setor: "marketing", pagina: PAG, sub: VIEWS.map(([k, nm]) => ({nome: nm, href: "#" + k, atual: k === S.view}))};
  if(!S.feito){ P.shell(n); S.feito = true; } else P.shellAtualizar(n);
}

/* ---------- telas ---------- */
function topo(){
  const vNome = (VIEWS.find(v => v[0] === S.view) || VIEWS[0])[1], esc2 = comEscala() ? S.escala : "mes", lb = esc2 === "dia" ? "dia" : esc2 === "semana" ? "semana" : "mês";
  return '<nav class="crumbs"><a href="../../">Início</a><span>›</span><a href="../../#marketing">Marketing</a><span>›</span><span>Calendário de conteúdo</span></nav>'
    + '<div class="cc-topo"><div><h1>' + esc(S.view === "calendario" ? "Calendário de conteúdo" : vNome) + '</h1><p>Disparos, posts nas redes e e-mails. A entrega do material é sempre 2 dias antes da publicação.</p></div>'
    + '<div class="cc-acoes">' + (S.view !== "lista" ? '<span class="cc-mes"><button type="button" class="btn small" data-mes="-1" aria-label="Anterior (' + lb + ')">‹</button><b>' + esc(rotuloPeriodo()) + '</b><button type="button" class="btn small" data-mes="1" aria-label="Próximo (' + lb + ')">›</button>'
      + (!ehHoje() ? '<button type="button" class="btn small" data-mes="0">Hoje</button>' : '') + '</span>' : '')
    + '<a class="btn small cc-ajuda" href="../../ajuda/#marketing" title="Manual completo do Calendário de conteúdo">?<span class="cc-novo-t"> Como funciona</span></a>'
    + (S.pode ? '<button type="button" class="btn primary" data-novo="1" aria-label="Novo conteúdo">+<span class="cc-novo-t"> Conteúdo</span></button>' : '') + '</div></div>'
    + (comEscala() ? '<div class="seg cc-esc" role="group" aria-label="' + (S.view === "producao" ? "Prazos" : "Visualização") + '">' + ESCALAS.map(([k, n]) => '<button type="button" data-escala="' + k + '" aria-pressed="' + (S.escala === k) + '">' + (S.view === "producao" && k === "dia" && S.ref === hoje() ? "Hoje" : n) + '</button>').join("") + '</div>' : '');
}
function filtrosHtml(base){
  const cnt = t => base.filter(x => t === "tudo" || grupoDe(x) === t).length;
  const resp = [...new Set(S.itens.map(x => x.responsavel).filter(Boolean))].concat(S.pessoas.filter(p => p.setor === "marketing").map(p => p.email));
  const respU = [...new Set(resp)].sort((a, b) => nomeDe(a).localeCompare(nomeDe(b), "pt-BR"));
  const act = [S.resp && "responsável: " + primeiro(S.resp), S.prod && (S.prod.startsWith("cat:") ? "categoria: " + S.prod.slice(4) : "produto: " + S.prod), S.q && 'busca "' + S.q + '"'].filter(Boolean);
  const cats = categorias();
  return '<div class="cc-tipos" role="group" aria-label="Tipo de conteúdo">' + [["tudo", "Tudo"]].concat(Object.entries(GRUPOS).map(([k, v]) => [k, v.n])).map(([k, n]) => '<button type="button" class="chip" data-tipo="' + k + '" aria-pressed="' + (S.tipo === k) + '"' + '>' + esc(n) + ' <span>' + cnt(k) + '</span></button>').join("") + '</div>'
    + '<div class="cc-filtros"><select class="sel" id="cc-resp" aria-label="Responsável"><option value="">Toda a equipe</option>' + (S.me ? '<option value="' + esc(S.me) + '"' + (S.resp === S.me ? ' selected' : '') + '>Só os meus</option>' : '') + opts(respU.filter(e => e !== S.me).map(e => [e, nomeDe(e)]), S.resp) + '</select>'
    + '<select class="sel" id="cc-prod" aria-label="Produto ou categoria"><option value="">Todos os produtos</option>' + [...cats].map(([c, l]) => '<optgroup label="' + esc(c) + '"><option value="cat:' + esc(c) + '"' + (S.prod === "cat:" + c ? ' selected' : '') + '>Toda a categoria ' + esc(c) + '</option>' + l.map(n => '<option value="' + esc(n) + '"' + (S.prod === n ? ' selected' : '') + '>' + esc(n) + '</option>').join("") + '</optgroup>').join("") + '</select>'
    + '<input type="search" id="cc-q" placeholder="Buscar título, texto, produto ou campanha…" value="' + esc(S.q) + '" aria-label="Buscar"></div>'
    + (act.length ? '<div class="cc-ativos">Filtros: <b>' + esc(act.join(" · ")) + '</b><button type="button" class="btn small" data-limpar="1">Limpar</button></div>' : '');
}
function chipEv(x){
  return '<button type="button" class="cc-ev' + (x.status === "enviado" ? " feito" : fora(x) ? " fora" : "") + '" data-abrir="' + esc(x.id) + '" style="--tc:' + sc(x) + '" title="' + esc(G(x).u + " · " + x.titulo + " · entrega " + br5(ENT(x.data)) + " · " + (STN[x.status] || "")) + '"><i>' + G(x).ab + '</i>' + (x.hora ? esc(x.hora) + " " : "") + esc(x.titulo) + '</button>';
}
function chipEnt(x){
  return '<button type="button" class="cc-ev ent' + (atrasado(x) ? " atr" : "") + '" data-abrir="' + esc(x.id) + '" style="--tc:' + sc(x) + '" title="Entrega do material de ' + esc(x.titulo) + ' (' + verbo(x) + ' em ' + br5(x.data) + ')' + (atrasado(x) ? ' · atrasada' : '') + '">' + (atrasado(x) ? '⚠ ' : '⏱ ') + esc(x.titulo) + '</button>';
}
function linha(x, comData){
  return '<div class="cc-lin" data-abrir="' + esc(x.id) + '"><span class="cc-dot" style="--tc:' + sc(x) + '">' + G(x).ab + '</span>' + (comData ? '<span class="dt">' + br5(x.data) + (x.hora ? ' · ' + esc(x.hora) : '') + '</span>' : '')
    + '<span class="t"><b>' + esc(x.titulo) + '</b><small>' + esc(x.canal || G(x).u) + (x.produto ? ' · ' + esc(x.produto) : '') + ' · <span class="' + (atrasado(x) ? 'cc-atr' : '') + '">' + (feito(x) || fora(x) ? verbo(x) + ' ' + br5(x.data) : 'entrega ' + br5(ENT(x.data)) + (atrasado(x) ? ' (atrasada)' : '')) + '</span></small></span>'
    + av(x.responsavel) + (btnOk(x) || stPill(x.status, x)) + '</div>';
}

/* cartão de um conteúdo nas escalas Semana e Dia */
function cartao(x, ent){
  return '<div role="button" tabindex="0" class="cc-card' + (ent ? ' ent' + (atrasado(x) ? ' atr' : '') : '') + (x.status === "enviado" && !ent ? ' feito' : '') + (fora(x) ? ' fora' : '') + '" data-abrir="' + esc(x.id) + '" style="--tc:' + sc(x) + '">'
    + '<span class="cc-card-t">' + (ent ? '⏱ Entrega · ' : '') + esc(G(x).u) + (x.hora && !ent ? ' · ' + esc(x.hora) : '') + '</span><b>' + esc(x.titulo) + '</b>'
    + '<span class="cc-card-r">' + (x.responsavel ? av(x.responsavel, 20) + '<small>' + esc(primeiro(x.responsavel)) + '</small>' : '<small>Sem responsável</small>') + (ent ? (atrasado(x) ? '<small class="cc-atr">atrasada</small>' : '<small>' + verbo(x) + ' ' + br5(x.data) + '</small>') : (btnOk(x) || stPill(x.status, x))) + '</span></div>';
}
function doDia(l, k){ return {pub: l.filter(x => x.data === k).sort((a, b) => (a.hora || "99").localeCompare(b.hora || "99")), ent: l.filter(x => ENT(x.data) === k && !feito(x) && !fora(x))}; }
/* cartões separados por Disparos, Stories, Feed, YouTube, LinkedIn e E-mails */
const porGrupo = (l, ent) => Object.keys(GRUPOS).map(k => { const a = l.filter(x => grupoDe(x) === k); return a.length ? '<div class="cc-gr"><h4>' + (ent ? '⏱ Entrega · ' : '') + esc(GRUPOS[k].n) + '</h4>' + a.map(x => cartao(x, ent)).join("") + '</div>' : ''; }).join("");
function telaSemana(){
  const base = filtrados(true), l = base.filter(doTipo), ini = segunda(S.ref), h = hoje();
  let cols = "";
  for(let i = 0; i < 7; i++){ const k = somaDias(ini, i), d = pd(k), {pub, ent} = doDia(l, k);
    cols += '<section class="cc-sd' + (k === h ? ' hoje' : '') + '"><header><button type="button" data-irdia="' + k + '"><b>' + DSEM[d.getDay()].slice(0, 3) + '</b><span>' + d.getDate() + '</span></button><em>' + (pub.length ? pub.length + (pub.length > 1 ? ' conteúdos' : ' conteúdo') : '') + '</em>' + (S.pode ? '<button type="button" class="cc-mais2" data-novo="' + k + '" aria-label="Adicionar conteúdo">+</button>' : '') + '</header>'
      + '<div class="cc-sd-l">' + porGrupo(pub) + (pub.length ? '' : '<p class="cc-nada">Nada programado.</p>') + '</div></section>'; }
  return filtrosHtml(base) + '<div class="cc-semana">' + cols + '</div>' + legenda();
}
function telaDia(){
  const base = filtrados(true), l = base.filter(doTipo), {pub, ent} = doDia(l, S.ref);
  const atr = S.ref === hoje() ? l.filter(x => atrasado(x) && ENT(x.data) < S.ref) : [];
  const sec = (t, arr, isEnt, vazio) => '<section class="painel cc-dia-s"><h3>' + esc(t) + ' <small>' + arr.length + '</small></h3>' + (arr.length ? '<div class="cc-dia-g">' + porGrupo(arr, isEnt) + '</div>' : '<p class="cc-nada">' + esc(vazio) + '</p>') + '</section>';
  return filtrosHtml(base) + sec(S.ref === hoje() ? "Publica ou envia hoje" : "Publica ou envia neste dia", pub, false, "Nenhuma publicação ou envio.")
    + sec("Entregas de material", ent, true, "Nenhuma entrega de material neste dia.")
    + (atr.length ? sec("Entregas atrasadas", atr, true, "") : '')
    + (S.pode ? '<div class="cc-dia-novo"><button type="button" class="btn primary" data-novo="' + S.ref + '">+ Conteúdo neste dia</button></div>' : '');
}
const LEG = [["planejado", "A fazer"], ["producao", "Em andamento (inclui em revisão e aprovado)"], ["programado", "Programado"], ["enviado", "Publicado / enviado"], ["cancelado", "Cancelado"]];
const legenda = () => '<div class="cc-leg">' + LEG.map(([k, n]) => '<span><i style="--tc:' + STC[k] + '"></i>' + esc(n) + '</span>').join("") + '<span class="cc-leg-n">⏱ As entregas do material (2 dias antes) ficam na visão Dia, na Produção, na Lista e em Minhas tarefas</span></div>';
function telaCalendario(){
  if(S.escala === "semana") return telaSemana();
  if(S.escala === "dia") return telaDia();
  const base = filtrados(true), l = base.filter(doTipo);
  const y = S.mes.getFullYear(), mo = S.mes.getMonth(), mk = ymd(S.mes).slice(0, 7), h = hoje();
  const ini = new Date(y, mo, 1 - ((S.mes.getDay() + 6) % 7));
  let cel = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"].map(d => '<div class="dow">' + d + '</div>').join("");
  for(let i = 0; i < 42; i++){
    const d = new Date(ini); d.setDate(ini.getDate() + i); const k = ymd(d);
    if(i >= 35 && d.getMonth() !== mo) break;
    const pub = l.filter(x => x.data === k).sort((a, b) => (a.hora || "99").localeCompare(b.hora || "99")), ent = l.filter(x => ENT(x.data) === k && !feito(x) && !fora(x));
    const it = pub.map(chipEv); // chamado #43: só publicações na grade do mês
    cel += '<div class="dia' + (d.getMonth() !== mo ? ' fora' : '') + (k === h ? ' hoje' : '') + '" data-dia="' + k + '"><button type="button" class="d" data-dia="' + k + '" title="' + (S.pode ? 'Ver a pauta do dia ou adicionar conteúdo' : 'Ver a pauta do dia') + '">' + d.getDate() + '</button>'
      + it.slice(0, 4).join("") + (it.length > 4 ? '<button type="button" class="cc-mais" data-dia="' + k + '">+' + (it.length - 4) + ' mais</button>' : '') + '</div>';
  }
  const doMes = l.filter(x => x.data.startsWith(mk)), em7 = somaDias(h, 7);
  const prox = l.filter(x => x.data >= h && x.data <= em7 && x.status !== "enviado" && !fora(x)).sort((a, b) => (a.data + (a.hora || "")).localeCompare(b.data + (b.hora || "")));
  const atr = base.filter(atrasado).filter(doTipo);
  const rev = l.filter(x => x.status === "revisao");
  const kp = [[doMes.length, "Programados no mês", ""], [doMes.filter(x => x.status === "enviado").length, "Publicados / enviados", "ok"], [rev.length, "Esperando revisão", rev.length ? "atencao" : ""], [atr.length, "Entregas atrasadas", atr.length ? "mau" : ""]];
  return filtrosHtml(base)
    + '<div class="kpis">' + kp.map(([v, n, t]) => '<div class="kpi' + (t ? " " + t : "") + '"><b>' + v + '</b><span>' + esc(n) + '</span></div>').join("") + '</div>'
    + '<div class="cal">' + cel + '</div>'
    + legenda()
    + '<div class="dois"><section class="painel"><h3>Próximos 7 dias</h3>' + (prox.length ? prox.map(x => linha(x, true)).join("") : '<p class="vazio">Nada programado para os próximos dias.</p>') + '</section>'
    + '<section class="painel"><h3>Resumo de ' + esc(MESES[mo]) + '</h3>' + Object.entries(GRUPOS).map(([k, v]) => { const a = base.filter(x => grupoDe(x) === k && x.data.startsWith(mk)), s = a.filter(x => x.status === "enviado").length; return '<div class="cc-res"><span>' + esc(v.n) + '</span><i><em style="width:' + (a.length ? s / a.length * 100 : 0).toFixed(1) + '%"></em></i><b>' + s + '/' + a.length + '</b></div>'; }).join("")
    + '<p class="hint" style="margin:8px 0 0">Publicados ou enviados, do total programado no mês.</p>'
    + (atr.length ? '<h3 style="margin-top:14px">Entregas atrasadas</h3>' + atr.slice(0, 8).map(x => linha(x, true)).join("") : '') + '</section></div>';
}

/* prazo de um conteúdo na Produção: a entrega do material, ou a data de publicação quando o material já está pronto */
const prazo = x => feito(x) || fora(x) ? x.data : ENT(x.data);
function periodo(){
  if(S.escala === "dia") return [S.ref, S.ref, S.ref === hoje() ? "Prazos de hoje" : "Prazos de " + br(S.ref)];
  if(S.escala === "semana"){ const a = segunda(S.ref); return [a, somaDias(a, 6), segunda(hoje()) === a ? "Prazos desta semana" : "Prazos da semana"]; }
  const mk = ymd(S.mes).slice(0, 7), y = S.mes.getFullYear(), m = S.mes.getMonth();
  return [mk + "-01", ymd(new Date(y, m + 1, 0)), "Prazos do mês"];
}
function telaProducao(){
  const base = filtrados(true), h = hoje(), [ini, fim, rot] = periodo(), comHoje = ini <= h && h <= fim;
  const l = base.filter(x => doTipo(x) && ((prazo(x) >= ini && prazo(x) <= fim) || (comHoje && (atrasado(x) || passou(x)))));
  return filtrosHtml(base) + '<p class="hint" style="margin:-4px 0 10px"><b>' + esc(rot) + '</b>: entrega do material (ou a publicação, se já estiver pronto)' + (comHoje ? ', mais o que está atrasado ou esperando confirmação' : '') + '. ' + (S.pode ? 'Arraste os cartões entre as colunas para mudar o status.' : '') + '</p>'
    + '<div class="kb">' + ST.filter(s => s[0] !== "cancelado" || l.some(x => x.status === "cancelado")).map(([k, n, c]) => { const col = l.filter(x => x.status === k).sort((a, b) => (a.data + (a.hora || "")).localeCompare(b.data + (b.hora || "")));
      return '<section class="col" data-col="' + k + '" style="--cc-col:' + c + '"><h3><span style="color:var(--texto)"><i></i>' + esc(n) + '</span><span>' + col.length + '</span></h3>'
        + col.map(x => '<article class="kc' + (atrasado(x) ? ' atraso' : '') + '" data-abrir="' + esc(x.id) + '" style="--tc:' + sc(x) + '"' + (S.pode ? ' draggable="true"' : '') + '><span class="tp">' + esc(x.canal || G(x).u) + '</span><b>' + esc(x.titulo) + '</b>'
          + '<div class="meta">' + (feito(x) || fora(x) ? '' : '<span class="' + (atrasado(x) ? 'cc-atr' : '') + '">⏱ entrega ' + br5(ENT(x.data)) + '</span>') + '<span>' + verbo(x) + ' ' + br5(x.data) + (x.hora ? ' · ' + esc(x.hora) : '') + '</span>' + ((x.coments || []).length ? '<span>💬 ' + x.coments.length + '</span>' : '') + '</div>'
          + '<div class="rod">' + (x.produto ? '<span class="meta">' + esc(x.produto) + '</span>' : '<span></span>') + btnOk(x) + av(x.responsavel, 24) + '</div></article>').join("")
        + (col.length ? '' : '<p class="vazio">Nada aqui.</p>') + '</section>'; }).join("") + '</div>';
}

function telaLista(){
  const base = filtrados(true), l = base.filter(doTipo), h = hoje(), em7 = somaDias(h, 7), mk = h.slice(0, 7), lim = somaDias(h, -30);
  const GP = [["Confirmar se foi publicado ou enviado", "var(--atencao-texto)", x => passou(x)], ["Entregas atrasadas", "var(--critico-texto)", x => atrasado(x)], ["Próximos 7 dias", "var(--marca)", x => !atrasado(x) && !fora(x) && x.status !== "enviado" && x.data >= h && x.data <= em7],
    ["Ainda neste mês", "var(--dado-1)", x => !atrasado(x) && !fora(x) && x.status !== "enviado" && x.data > em7 && x.data.startsWith(mk)], ["Mais adiante", "var(--dado-4)", x => !atrasado(x) && !fora(x) && x.status !== "enviado" && x.data > em7 && !x.data.startsWith(mk)],
    ["Aprovados e programados", "var(--ok)", x => ["aprovado", "programado"].includes(x.status) && x.data < h], ["Publicados e enviados (últimos 30 dias)", "var(--texto-suave)", x => x.status === "enviado" && x.data >= lim], ["Cancelados (últimos 30 dias)", "var(--critico-texto)", x => fora(x) && x.data >= lim]];
  const usados = new Set();
  const grupos = GP.map(([n, c, f]) => { const rows = l.filter(x => !usados.has(x.id) && f(x)); rows.forEach(x => usados.add(x.id)); return {n, c, rows}; }).filter(g => g.rows.length);
  const row = x => '<tr class="lin" data-abrir="' + esc(x.id) + '"><td class="tit" style="--tc:' + sc(x) + '"><b>' + esc(x.titulo) + '</b><small>' + esc(G(x).u) + ' · ' + esc(x.canal || "") + (x.produto ? ' · ' + esc(x.produto) : '') + '</small></td>'
    + '<td>' + av(x.responsavel) + ' <small>' + esc(x.responsavel ? primeiro(x.responsavel) : "—") + '</small></td>'
    + '<td class="' + (atrasado(x) ? 'cc-atr' : '') + '">' + (feito(x) || fora(x) ? '—' : br5(ENT(x.data))) + '</td><td>' + br5(x.data) + (x.hora ? ' · ' + esc(x.hora) : '') + '</td>'
    + '<td>' + (S.pode ? '<select class="cc-stsel" data-st="' + esc(x.id) + '" aria-label="Status">' + opts(ST.map(s => [s[0], s[1]]), x.status) + '</select>' : stPill(x.status)) + '</td>'
    + '<td>' + esc((PRIO.find(p => p[0] === x.prioridade) || PRIO[1])[1]) + '</td></tr>';
  if(window.matchMedia && matchMedia("(max-width:760px)").matches) // celular: lista compacta, sem tabela
    return filtrosHtml(base) + (grupos.length ? grupos.map(g => '<section class="cc-grupo" style="--gc:' + g.c + '"><h2>' + esc(g.n) + ' <span>' + g.rows.length + '</span></h2><div class="painel">' + g.rows.map(x => linha(x, true)).join("") + '</div></section>').join("") : '<div class="empty">Nada com esses filtros.</div>');
  return filtrosHtml(base) + (grupos.length ? grupos.map(g => '<section class="cc-grupo" style="--gc:' + g.c + '"><h2>' + esc(g.n) + ' <span>' + g.rows.length + '</span></h2><div class="tblw"><table class="dt"><thead><tr><th>Conteúdo</th><th>Responsável</th><th>Entrega</th><th>Publica / envia</th><th>Status</th><th>Prioridade</th></tr></thead><tbody>'
    + g.rows.map(row).join("") + '</tbody></table></div></section>').join("") : '<div class="empty">Nada com esses filtros.' + (S.pode ? ' Use "+ Conteúdo" para programar o primeiro.' : '') + '</div>');
}

function render(){
  nav();
  const m = $("main");
  if(S.erro){ m.innerHTML = topo() + '<div class="empty">Não consegui carregar o calendário: ' + esc(S.erro) + '</div>'; return; }
  if(!S.carregado){ m.innerHTML = topo() + '<p class="hint">Carregando…</p>'; return; }
  const foco = document.activeElement && document.activeElement.id === "cc-q";
  m.innerHTML = '<div class="cc">' + topo() + (S.view === "producao" ? telaProducao() : S.view === "lista" ? telaLista() : telaCalendario()) + '</div>';
  if(foco){ const i = $("cc-q"); if(i){ i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
  document.title = (VIEWS.find(v => v[0] === S.view) || VIEWS[0])[1] + " · Calendário de conteúdo · CORA Wainer";
}

/* ---------- gaveta: conteúdo ---------- */
function abrirDlg(html){ const d = $("dlg"); d.classList.add("gaveta"); d.innerHTML = '<button type="button" class="dlg-x" data-fechar aria-label="Fechar">×</button><div class="dlg cc">' + html + '</div>';
  if(!d._fora){ d._fora = true; d.addEventListener("click", e => { if(e.target === d) d.close(); }); } if(!d.open) d.showModal(); d.querySelector(".dlg").scrollTop = 0; return d; }
function fechar(){ const d = $("dlg"); if(d.open) d.close(); }

function abrirConteudo(id, dia, modelo){
  const o = id ? S.itens.find(x => x.id === id) : null;
  if(id && !o){ toast("Conteúdo não encontrado (pode ter sido excluído)."); return; }
  const g0 = GRUPOS[S.tipo] || GRUPOS.feed;
  const x = o ? JSON.parse(JSON.stringify(o)) : Object.assign({tipo: g0.tipo, data: dia || hoje(), hora: "", titulo: "", canal: g0.canais[0], responsavel: S.me || "", status: "planejado", produto: "", campanha: "", publico: "", link: "", texto: "", objetivo: "", resultado: "", prioridade: "media", coments: []}, modelo || {});
  const ro = !S.pode;
  const pessoasOpts = () => { const mk = S.pessoas.filter(p => p.setor === "marketing"), out = S.pessoas.filter(p => p.setor !== "marketing" && p.email === x.responsavel);
    return '<option value="">Sem responsável</option>' + opts(mk.concat(out).map(p => [p.email, p.nome || p.email]), x.responsavel); };
  const camps = [...new Set(S.itens.map(z => z.campanha).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const desenhar = () => {
    const T = G(x), nomeG = {stories: "stories", feed: "post no feed", youtube: "vídeo no YouTube", linkedin: "post no LinkedIn", disparo: "disparo", email: "e-mail"}[grupoDe(x)];
    const d = abrirDlg('<h2>' + (o ? esc(x.titulo || "Conteúdo") : "Novo " + esc(nomeG)) + '</h2>' + (o ? '<p class="hint" style="margin:2px 0 0">' + stPill(x.status, o) + ' · criado por ' + esc(primeiro(o.criado_por)) + (o.atualizado_por ? ' · alterado por ' + esc(primeiro(o.atualizado_por)) + ' em ' + br(o.atualizado_em) : '') + '</p>' : '')
      + (o && passou(o) && S.pode ? '<div class="cc-conf"><b>📅 Estava programado para ' + br(o.data) + (o.hora ? ' às ' + esc(o.hora) : '') + '. Deu certo?</b><div class="bts"><button type="button" class="btn primary small" id="cc-conf-ok">✓ Sim, foi ' + (o.tipo === "rede" ? "publicado" : "enviado") + '</button><button type="button" class="btn small mau" id="cc-conf-nao">✗ Não aconteceu</button><button type="button" class="btn small" id="cc-conf-rep">Reprogramar</button></div></div>' : '')
      + '<form id="cc-f" class="form-g"' + (ro ? ' inert' : '') + '>'
      + '<div class="larga"><div class="cc-tipo" role="group" aria-label="Tipo">' + Object.entries(GRUPOS).map(([k, v]) => '<button type="button" data-ftipo="' + k + '" aria-pressed="' + (grupoDe(x) === k) + '">' + esc(v.n) + '</button>').join("") + '</div></div>'
      + '<label class="larga"><span>Título</span><input name="titulo" required maxlength="200" value="' + esc(x.titulo) + '" placeholder="' + (x.tipo === "disparo" ? "Ex.: Lembrete da live de quinta" : x.tipo === "email" ? "Ex.: Abertura das inscrições TE 2027" : "Ex.: Carrossel sobre esquemas iniciais") + '"></label>'
      + '<label><span>Data de ' + (x.tipo === "rede" ? "publicação" : "envio") + '</span><input type="date" name="data" required value="' + esc(x.data) + '"></label>'
      + '<label><span>Horário</span><input type="time" name="hora" value="' + esc(x.hora || "") + '"></label>'
      + '<div class="larga cc-entbox">⏱ Entrega do material: <b id="cc-ent">' + br(ENT(x.data)) + '</b> <small>(sempre 2 dias antes da ' + (x.tipo === "rede" ? "postagem" : "data de envio") + '; vai para Minhas tarefas do responsável)</small></div>'
      + '<label><span>Canal</span><select name="canal">' + opts(T.canais.concat(x.canal && !T.canais.includes(x.canal) ? [x.canal] : []), x.canal) + '</select></label>'
      + '<label><span>Status</span><select name="status">' + opts(ST.map(s => [s[0], s[1]]), x.status) + '</select></label>'
      + '<label><span>Responsável</span><select name="responsavel">' + pessoasOpts() + '</select></label>'
      + '<label><span>Prioridade</span><select name="prioridade">' + opts(PRIO, x.prioridade) + '</select></label>'
      + '<label><span>Produto / curso</span><select name="produto" id="cc-psel"><option value="">Sem produto</option>' + [...categorias()].map(([c, l]) => '<optgroup label="' + esc(c) + '">' + l.map(n => '<option' + (n === x.produto ? ' selected' : '') + '>' + esc(n) + '</option>').join("") + '</optgroup>').join("") + '<option value="__novo">＋ Criar novo produto…</option></select></label>'
      + '<div class="larga cc-novo" id="cc-novo" hidden><b>Novo produto</b><div class="cc-novo-g"><input id="cc-np-nome" placeholder="Nome do produto (ex.: Pós em Psicopatologia)" maxlength="80"><select id="cc-np-cat" aria-label="Categoria">' + [...categorias().keys()].map(c => '<option>' + esc(c) + '</option>').join("") + '<option value="__nova">＋ Nova categoria…</option></select><input id="cc-np-novacat" placeholder="Nome da nova categoria" maxlength="60" hidden><button type="button" class="btn primary small" id="cc-np-ok">Criar</button><button type="button" class="btn small" id="cc-np-x">Cancelar</button></div><small>O produto novo fica na lista para todo o time.</small></div>'
      + '<label><span>Campanha</span><input name="campanha" list="cc-camps" value="' + esc(x.campanha || "") + '" placeholder="Ex.: Promo de Natal"></label>'
      + (x.tipo === "rede" ? '' : '<label class="larga"><span>Público / segmento</span><input name="publico" value="' + esc(x.publico || "") + '" placeholder="Ex.: leads da Pós em TCC, etiqueta do BotConversa"></label>')
      + '<label class="larga"><span>Objetivo</span><input name="objetivo" maxlength="200" value="' + esc(x.objetivo || "") + '" placeholder="Ex.: Leads para as consultoras, engajamento, levar para o YouTube"></label>'
      + '<label class="larga"><span>Link (peça, arte, rascunho)</span><input name="link" value="' + esc(x.link || "") + '" placeholder="https://…">' + (linkOk(x.link) ? '<small><a href="' + esc(x.link) + '" target="_blank" rel="noopener">Abrir link ↗</a></small>' : '') + '</label>'
      + '<label class="larga"><span>' + (x.tipo === "rede" ? "Legenda / observações" : "Texto / observações") + '</span><textarea name="texto" rows="5">' + esc(x.texto || "") + '</textarea></label>'
      + '<label class="larga"><span>Resultado</span><input name="resultado" maxlength="200" value="' + esc(x.resultado || "") + '" placeholder="Depois de publicar: leads, cliques, respostas (ex.: 64 cliques)"></label>'
      + '<datalist id="cc-camps">' + camps.map(p => '<option value="' + esc(p) + '">').join("") + '</datalist>'
      + '</form>'
      + (o ? '<div class="cc-com"><h3>Revisão e comentários</h3>' + ((x.coments || []).map(c => '<div class="cc-cm ' + esc(c.tipo) + '"><small>' + esc(nomeDe(c.por)) + ' · ' + br(c.em) + ' · ' + (c.tipo === "aprovado" ? "Aprovou" : c.tipo === "ajuste" ? "Pediu ajuste" : "Comentário") + '</small>' + esc(c.txt) + '</div>').join("") || '<p class="hint" style="margin:0">Sem comentários.</p>')
        + (S.pode ? '<div style="margin-top:10px"><textarea id="cc-cmt" rows="2" placeholder="Escreva um comentário (opcional para aprovar ou pedir ajuste)"></textarea><div class="bts"><button type="button" class="btn small" data-cm="comentario">Comentar</button><button type="button" class="btn small mau" data-cm="ajuste">Pedir ajuste</button><button type="button" class="btn small" data-cm="aprovado" style="color:var(--ok)">✓ Aprovar</button></div></div>' : '') + '</div>' : '')
      + (S.pode ? '<div class="cc-rodape">' + (o ? '<button type="button" class="btn small mau esq" id="cc-del">Excluir</button><button type="button" class="btn small" id="cc-dup">Duplicar</button>' + (["planejado", "producao", "revisao", "aprovado"].includes(x.status) ? '<button type="button" class="btn small" id="cc-prog">📅 Marcar como programado</button>' : '') + (!["enviado", "cancelado"].includes(x.status) ? '<button type="button" class="btn small" id="cc-pub">Marcar como ' + (x.tipo === "rede" ? "publicado" : "enviado") + '</button>' : '') : '<span class="esq"></span>')
        + '<button type="button" class="btn small" data-fechar>Cancelar</button><button type="button" class="btn primary small" id="cc-ok">Salvar</button></div>' : '<p class="hint">Somente visualização.</p>'));
    const f = d.querySelector("#cc-f");
    const ler = () => { const fd = new FormData(f); for(const k of ["titulo", "data", "hora", "canal", "status", "responsavel", "prioridade", "produto", "campanha", "publico", "link", "texto", "objetivo", "resultado"]) if(fd.has(k)) x[k] = String(fd.get(k) || "").trim(); if(x.produto === "__novo") x.produto = ""; };
    const ps = d.querySelector("#cc-psel"), nv = d.querySelector("#cc-novo"), nc = d.querySelector("#cc-np-cat"), nnc = d.querySelector("#cc-np-novacat");
    if(ps){ let ant = ps.value;
      ps.onchange = () => { if(ps.value === "__novo"){ nv.hidden = false; d.querySelector("#cc-np-nome").focus(); } else { ant = ps.value; nv.hidden = true; } };
      nc.onchange = () => { nnc.hidden = nc.value !== "__nova"; if(!nnc.hidden) nnc.focus(); };
      d.querySelector("#cc-np-x").onclick = () => { nv.hidden = true; ps.value = ant; };
      d.querySelector("#cc-np-ok").onclick = async () => {
        const cat = nc.value === "__nova" ? nnc.value : nc.value;
        try{ const nome = await novoProduto(d.querySelector("#cc-np-nome").value, cat); ler(); x.produto = nome; desenhar(); toast("Produto criado: " + nome); }
        catch(e){ toast("Não foi possível criar: " + erroTxt(e)); } };
    }
    f.data.oninput = () => { d.querySelector("#cc-ent").textContent = br(ENT(f.data.value)); };
    d.querySelectorAll("[data-ftipo]").forEach(b => b.onclick = () => { ler(); const g = GRUPOS[b.dataset.ftipo]; x.tipo = g.tipo; if(!g.canais.includes(x.canal)) x.canal = g.canais[0]; desenhar(); });
    const guardar = async (extra, msg) => {
      ler(); Object.assign(x, extra || {});
      if(!x.titulo){ toast("Dê um título ao conteúdo."); f.titulo.focus(); return false; }
      if(!x.data){ toast("Escolha a data."); return false; }
      if(x.link && !linkOk(x.link)){ toast("Use um link começando com https://"); return false; }
      const reg = {tipo: x.tipo, titulo: x.titulo, data: x.data, hora: x.hora || null, canal: x.canal || null, status: x.status, responsavel: x.responsavel || null, prioridade: x.prioridade || "media",
        produto: x.produto || null, campanha: x.campanha || null, objetivo: x.objetivo || null, resultado: x.resultado || null, publico: x.tipo === "rede" ? null : (x.publico || null), link: x.link || null, texto: x.texto || null, coments: x.coments || []};
      if(o) reg.id = o.id;
      try{ const r = await salvar(reg); toast(msg || "Salvo no calendário"); return r; }catch(e){ toast("Não foi possível salvar: " + erroTxt(e)); return false; }
    };
    const ok = d.querySelector("#cc-ok"); if(ok) ok.onclick = async () => { ok.disabled = true; const r = await guardar(); ok.disabled = false; if(r){ fechar(); render(); } };
    const prog = d.querySelector("#cc-prog"); if(prog) prog.onclick = async () => { const r = await guardar({status: "programado"}, "Marcado como programado. Depois da data, " + (x.responsavel ? primeiro(x.responsavel) : "o responsável") + " confirma se deu certo."); if(r){ fechar(); render(); } };
    const cok = d.querySelector("#cc-conf-ok"); if(cok) cok.onclick = async () => { const r = await guardar({status: "enviado"}, "Confirmado: deu certo"); if(r){ fechar(); render(); } };
    const cnao = d.querySelector("#cc-conf-nao"); if(cnao) cnao.onclick = async () => { const t = (d.querySelector("#cc-cmt") || {}).value || ""; ler(); x.coments = (x.coments || []).concat([{por: S.me, tipo: "comentario", txt: "Não aconteceu." + (t.trim() ? " " + t.trim() : ""), em: hoje()}]); const r = await guardar({status: "cancelado"}, "Marcado como cancelado"); if(r){ fechar(); render(); } };
    const crep = d.querySelector("#cc-conf-rep"); if(crep) crep.onclick = () => { f.data.focus(); if(f.data.showPicker) try{ f.data.showPicker(); }catch(_){ } toast("Escolha a nova data e salve; o status continua Programado."); };
    const pub = d.querySelector("#cc-pub"); if(pub) pub.onclick = async () => { const r = await guardar({status: "enviado"}, x.tipo === "rede" ? "Marcado como publicado" : "Marcado como enviado"); if(r){ fechar(); render(); } };
    const dup = d.querySelector("#cc-dup"); if(dup) dup.onclick = () => { ler(); const m = {tipo: x.tipo, titulo: x.titulo + " (cópia)", hora: x.hora, canal: x.canal, responsavel: x.responsavel, prioridade: x.prioridade, produto: x.produto, campanha: x.campanha, publico: x.publico, texto: x.texto, objetivo: x.objetivo}; fechar(); abrirConteudo(null, x.data, m); };
    const del = d.querySelector("#cc-del"); if(del) del.onclick = async () => { if(!del.dataset.certeza){ del.dataset.certeza = 1; del.textContent = "Confirmar exclusão"; return; }
      try{ await excluir(o.id); fechar(); render(); toast("Conteúdo excluído"); }catch(e){ toast("Não foi possível excluir: " + erroTxt(e)); } };
    d.querySelectorAll("[data-cm]").forEach(b => b.onclick = async () => {
      const tp = b.dataset.cm, txt = (d.querySelector("#cc-cmt").value || "").trim();
      if(!txt && tp === "comentario") return;
      const c = {por: S.me, tipo: tp, txt: txt || (tp === "aprovado" ? "Aprovado." : "Ajuste solicitado."), em: hoje()};
      ler(); x.coments = (x.coments || []).concat([c]);
      if(tp === "aprovado" && ["planejado", "producao", "revisao", "cancelado"].includes(x.status)) x.status = "aprovado";
      if(tp === "ajuste" && ["revisao", "aprovado"].includes(x.status)) x.status = "producao";
      const r = await guardar(null, tp === "aprovado" ? "Aprovado" : tp === "ajuste" ? "Ajuste pedido" : "Comentário salvo");
      if(r){ render(); abrirConteudo(r.id); } else x.coments.pop();
    });
  };
  desenhar();
}

/* pauta do dia (clique no quadrado do dia, no Mês): tudo que publica/envia e as entregas, com o botão de adicionar */
function abrirDia(k){
  const {pub, ent} = doDia(filtrados(), k), t = doDia(S.itens, k), ocultos = t.pub.length + t.ent.length - pub.length - ent.length;
  const d = pd(k), nome = d.toLocaleDateString("pt-BR", {weekday: "long", day: "2-digit", month: "long"});
  const add = S.pode ? '<button type="button" class="btn primary small" data-novo="' + k + '">+ Conteúdo neste dia</button>' : '';
  const sec = (tit, l, isEnt) => l.length ? '<section class="cc-pauta"><h3>' + tit + ' <small>' + l.length + '</small></h3><div class="cc-dia-g">' + porGrupo(l, isEnt) + '</div></section>' : '';
  abrirDlg('<h2>' + esc(nome[0].toUpperCase() + nome.slice(1)) + '</h2>'
    + (ocultos ? '<p class="hint">' + ocultos + (ocultos > 1 ? ' itens deste dia estão escondidos' : ' item deste dia está escondido') + ' pelos filtros.</p>' : '')
    + (pub.length + ent.length ? sec("Publica ou envia", pub) + sec("Entregas de material", ent, true) : '<p class="vazio">Nada na pauta deste dia.</p>')
    + '<div class="cc-rodape"><span class="esq"></span><button type="button" class="btn small" data-fechar>Fechar</button>' + add + '</div>');
}

/* ---------- eventos ---------- */
document.addEventListener("click", e => {
  if(e.target.closest("[data-fechar]")){ fechar(); return; }
  const ok = e.target.closest("[data-ok],[data-nok]");
  if(ok && (ok.closest("#main") || ok.closest("#dlg"))){ e.stopPropagation(); const id = ok.dataset.ok || ok.dataset.nok, x = S.itens.find(z => z.id === id); if(x) mudarStatus(id, ok.dataset.ok ? "enviado" : "cancelado"); return; }
  const b = e.target.closest("[data-mes],[data-escala],[data-irdia],[data-novo],[data-tipo],[data-limpar],[data-dia],[data-abrir]"); if(!b) return;
  if(!b.closest("#main") && !b.closest("#dlg")) return;
  const cel = celular() && b.matches(".cal .cc-ev") && b.closest(".dia"); // no celular as faixas são finas: tocar abre o dia
  const d = (cel || b).dataset;
  if(d.mes !== undefined){ andar(+d.mes); render(); }
  else if(d.escala){ S.escala = d.escala; lsS("escala", d.escala); if(d.escala === "mes"){ const r = pd(S.ref); S.mes = new Date(r.getFullYear(), r.getMonth(), 1); } else if(ymd(S.mes).slice(0, 7) !== S.ref.slice(0, 7)) S.ref = ymd(S.mes).slice(0, 7) === hoje().slice(0, 7) ? hoje() : ymd(S.mes); render(); }
  else if(d.irdia){ S.ref = d.irdia; S.escala = "dia"; lsS("escala", "dia"); render(); }
  else if(d.novo){ fechar(); abrirConteudo(null, /^\d{4}-/.test(d.novo) ? d.novo : (comEscala() && S.escala !== "mes" ? S.ref : ymd(S.mes).slice(0, 7) === hoje().slice(0, 7) ? hoje() : ymd(S.mes))); }
  else if(d.tipo){ S.tipo = d.tipo; lsS("tipo", d.tipo); render(); }
  else if(d.limpar){ S.resp = ""; S.q = ""; S.prod = ""; lsS("resp", ""); lsS("prod", ""); render(); }
  else if(d.dia){ if(celular()){ S.ref = d.dia; S.escala = "dia"; lsS("escala", "dia"); render(); scrollTo(0, 0); } else abrirDia(d.dia); }
  else if(d.abrir){ if(e.target.closest("select")) return; fechar(); abrirConteudo(d.abrir); }
});
document.addEventListener("keydown", e => { if((e.key === "Enter" || e.key === " ") && e.target.classList && e.target.classList.contains("cc-card")){ e.preventDefault(); e.target.click(); } });
document.addEventListener("input", e => { if(e.target.id === "cc-q"){ S.q = e.target.value; render(); } });
document.addEventListener("change", e => {
  if(e.target.id === "cc-resp"){ S.resp = e.target.value; lsS("resp", S.resp); render(); }
  else if(e.target.id === "cc-prod"){ S.prod = e.target.value; lsS("prod", S.prod); render(); }
  else if(e.target.dataset && e.target.dataset.st){ mudarStatus(e.target.dataset.st, e.target.value); }
});
document.addEventListener("dragstart", e => { const c = e.target.closest && e.target.closest(".kc[draggable]"); if(c){ e.dataTransfer.setData("text/plain", c.dataset.abrir); e.dataTransfer.effectAllowed = "move"; } });
document.addEventListener("dragover", e => { const c = e.target.closest && e.target.closest(".col[data-col]"); if(c && S.pode){ e.preventDefault(); c.classList.add("sobre"); } });
document.addEventListener("dragleave", e => { const c = e.target.closest && e.target.closest(".col[data-col]"); if(c && !c.contains(e.relatedTarget)) c.classList.remove("sobre"); });
document.addEventListener("drop", e => { const c = e.target.closest && e.target.closest(".col[data-col]"); if(!c || !S.pode) return; e.preventDefault(); c.classList.remove("sobre"); const id = e.dataTransfer.getData("text/plain"); if(id) mudarStatus(id, c.dataset.col); });
window.addEventListener("hashchange", () => { const r = rota(); S.view = r.view; render(); if(r.abrir){ abrirConteudo(r.abrir); history.replaceState(null, "", "#" + S.view); } });
document.addEventListener("visibilitychange", async () => { if(document.visibilityState !== "visible" || !S.carregado) return; const d = $("dlg"); if(d && d.open) return; try{ await carregar(); render(); }catch(_){} });

/* ---------- início ---------- */
(async () => {
  const {data: {session}} = await sb.auth.getSession();
  if(!session){ location.replace("../../?volta=" + encodeURIComponent("marketing/calendario/" + location.hash)); return; }
  try{ S.eu = await P.eu(); }catch(_){}
  const perms = (S.eu && S.eu.ativo && S.eu.permissoes) || [];
  S.me = String((S.eu && S.eu.email) || session.user.email || "").toLowerCase();
  if(!P.tem(perms, PAG)){ P.shell({base: "../../", eu: S.eu, setor: "marketing"}); $("main").innerHTML = '<h1>Sem acesso</h1><p>Seu grupo não inclui o Calendário de conteúdo do Marketing. Peça a liberação em Configurações gerais.</p>'; return; }
  S.pode = true;
  const r = rota(); S.view = r.view; render();
  try{ const {data} = await sb.rpc("portal_pessoas"); S.pessoas = (data || []).map(p => Object.assign(p, {email: String(p.email || "").toLowerCase(), setor: String(p.setor || "").toLowerCase()})).sort((a, b) => String(a.nome || a.email).localeCompare(String(b.nome || b.email), "pt-BR")); }catch(_){}
  try{ await carregar(); }catch(e){ S.erro = erroTxt(e); }
  render();
  if(r.abrir){ abrirConteudo(r.abrir); history.replaceState(null, "", "#" + S.view); }
  if(P.busca) P.busca.fonte({grupo: "Calendário de conteúdo", ic: "cal", min: 2, buscar: async q => { const n = norm(q);
    return S.itens.filter(x => norm(x.titulo + " " + (x.produto || "") + " " + (x.campanha || "")).includes(n)).slice(0, 6).map(x => ({t: x.titulo, sub: G(x).u + " · " + br5(x.data) + " · " + (STN[x.status] || ""), go: () => abrirConteudo(x.id)})); }});
})();
})();
