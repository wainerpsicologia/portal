/* Minha área › Minha agenda (#agenda): tudo que é da pessoa e tem dia, em Dia, Semana ou Mês, no desenho do Calendário de conteúdo.
   Fontes: as mesmas tarefas de Minhas tarefas (unificar(), em tarefas.js) + RPC minha_agenda_marcados (reuniões do Google,
   compromissos pessoais, aulas/eventos, gravações, Clínica, publicações do Marketing, retornos e prazos de projetos).
   SQL: supabase/sql/minha_agenda.sql. Estilos: agenda.css (tudo dentro de .ag). Usa S, sb, P, esc, $, toast, dlg, fechar, dlgTarefa,
   mudar, somenteLeitura e hojeIso da página. */
(function(){
"use strict";
/* tipos (o filtro do topo) */
const TIPOS = {tarefa: ["Tarefas", "check"], entrega: ["Entregas", "target"], reuniao: ["Reuniões e compromissos", "users"], evento: ["Aulas e eventos", "educacional"], clinica: ["Clínica", "clinica"]};
/* origem → [tipo, nome, texto do botão que abre o lugar de origem] */
const ORIG = {
  minha: ["tarefa", "Anotadas e passadas"], chamado: ["tarefa", "Chamados"], sophia: ["tarefa", "Atualizar no Sophia"], evento_t: ["tarefa", "Tarefas dos eventos", "Abrir o evento"], retorno: ["tarefa", "Retornos a alunos", "Abrir o Relacionamento"],
  projeto: ["entrega", "Atividades de projetos", "Abrir o projeto"], obra: ["entrega", "Etapas de projetos (Administrativo)", "Abrir o projeto"], conteudo: ["entrega", "Material do Marketing", "Abrir o conteúdo"], publicacao: ["entrega", "Publicações do Marketing", "Abrir o conteúdo"], prazo_projeto: ["entrega", "Prazo final de projetos", "Abrir o projeto"],
  google: ["reuniao", "Google Agenda", "Abrir no Google Agenda"], pessoal: ["reuniao", "Meus compromissos"], gravacao: ["reuniao", "Gravações"],
  evento: ["evento", "Calendário educacional", "Abrir o evento"], clinica: ["clinica", "Sessões da Clínica", "Abrir a Clínica"]
};
const SITS = [["", "Todas as situações"], ["abertas", "Só o que falta fazer"], ["atrasadas", "Só atrasadas"], ["feitas", "Só concluídas"]];
const ESCALAS = [["dia", "Dia"], ["semana", "Semana"], ["mes", "Mês"]];
const DSEM = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const MES3 = MESES.map(m => m.slice(0, 3));
const lsG = k => { try{ return localStorage.getItem("mi-ag-" + k); }catch(_){ return null; } };
const lsS = (k, v) => { try{ localStorage.setItem("mi-ag-" + k, v); }catch(_){} };

/* ---------- datas ---------- */
const pad = n => String(n).padStart(2, "0");
const ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const pd = s => { const [a, b, c] = String(s).slice(0, 10).split("-").map(Number); return new Date(a, b - 1, c); };
const hoje = () => ymd(new Date());
const soma = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
const seg = s => soma(s, -((pd(s).getDay() + 6) % 7));
const br5 = s => s.slice(8, 10) + "/" + s.slice(5, 7);
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
const longo = s => { const d = pd(s); return DSEM[d.getDay()] + ", " + d.getDate() + " de " + MESES[d.getMonth()]; };
const celular = () => matchMedia("(max-width:760px)").matches;
const norm = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}#]+/gu, " ").trim().toLowerCase();

const A = {ref: hoje(), escala: ESCALAS.some(e => e[0] === lsG("escala")) ? lsG("escala") : (celular() ? "semana" : "mes"),
  tipo: TIPOS[lsG("tipo")] ? lsG("tipo") : "", orig: ORIG[lsG("orig")] ? lsG("orig") : "", sit: SITS.some(x => x[0] === lsG("sit")) ? lsG("sit") : "", q: "", marc: [], de: null, ate: null, erro: null, itens: [], pedido: 0};

/* ---------- dados ---------- */
function periodo(){ // dias que aparecem na tela
  if(A.escala === "dia") return [A.ref, A.ref];
  if(A.escala === "semana") return [seg(A.ref), soma(seg(A.ref), 6)];
  const d = pd(A.ref), a = new Date(d.getFullYear(), d.getMonth(), 1), b = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return [seg(ymd(a)), soma(seg(ymd(b)), 6)];
}
const min = (a, b) => a < b ? a : b, max = (a, b) => a > b ? a : b;
async function lerMarcados(forcar){
  const [i, f] = periodo(), h = hoje();
  if(!forcar && A.de && i >= A.de && f <= A.ate) return;
  // sempre inclui os últimos 60 dias (atrasados) e os próximos 45, mesmo olhando outro mês
  const de = min(min(i, soma(h, -60)), A.de || i), ate = max(max(f, soma(h, 45)), A.ate || f), n = ++A.pedido;
  // em partes de 90 dias, para nunca passar do limite de linhas por consulta
  const partes = []; for(let p = de; p <= ate; p = soma(p, 90)) partes.push([p, min(soma(p, 89), ate)]);
  const rs = await Promise.all(partes.map(([a, b]) => sb.rpc("minha_agenda_marcados", {p_ini: a, p_fim: b})));
  if(n !== A.pedido) return;
  const er = rs.find(r => r.error);
  A.erro = er ? er.error.message : null;
  if(!er){ A.marc = rs.flatMap(r => r.data || []); A.de = de; A.ate = ate; }
}
const interno = l => !l ? "" : /^https:\/\//.test(l) ? l : l.startsWith("minha/") ? l.slice(6) : "../" + l;
function montar(){
  const h = hoje();
  const tar = S.U.map(u => { const o = u.origem === "evento" ? "evento_t" : u.origem;
    return {k: "u:" + u.k, o, titulo: u.titulo, sub: u.sub, data: u.prazo || "", hora: u.hora ? String(u.hora).slice(0, 5) : "", prazo: true, feito: u.status === "Feita", st: u.status, prio: u.prio, u, href: u.raw ? "" : u.href}; });
  const mar = A.marc.map(x => ({k: "m:" + x.tipo + ":" + x.id + ":" + x.data, id: x.id, o: x.tipo, titulo: x.titulo || "(sem título)", sub: x.sub || "", data: x.data, hora: x.hora || "", fim: x.hora_fim || "", feito: !!x.feito, st: x.status || "",
    prazo: x.tipo === "retorno" || x.tipo === "prazo_projeto", href: interno(x.link)})).filter(x => ORIG[x.o]);
  // o que o próprio CORA Wainer mandou para o Google Agenda não aparece duas vezes
  const chs = new Set(tar.filter(x => x.u.raw && x.u.raw.chamado_id).map(x => String(x.u.raw.chamado_id)));
  const tit = new Set(), hor = new Set();
  tar.concat(mar).forEach(x => { if(x.o === "google" || !x.data) return; tit.add(x.data + "|" + norm(x.titulo)); if((x.o === "clinica" || x.o === "gravacao") && x.hora && x.fim) hor.add(x.data + "|" + x.hora + "|" + x.fim); });
  const rep = x => { if(x.o !== "google") return false; const c = /prazo do chamado #(\d+)/i.exec(x.titulo); return (c && chs.has(c[1])) || tit.has(x.data + "|" + norm(x.titulo)) || (x.hora && hor.has(x.data + "|" + x.hora + "|" + x.fim)); };
  A.itens = tar.concat(mar.filter(x => !rep(x)));
  A.itens.forEach(x => { x.t = ORIG[x.o][0]; x.atr = x.prazo && !x.feito && !!x.data && x.data < h; });
}
const ordem = (a, b) => a.data.localeCompare(b.data) || (a.hora || "00").localeCompare(b.hora || "00") || (a.feito - b.feito) || a.titulo.localeCompare(b.titulo, "pt-BR");
/* filtros; semTipo = para contar cada tipo nos botões */
function filtrados(semTipo){
  const q = norm(A.q);
  return A.itens.filter(x => (semTipo || !A.tipo || x.t === A.tipo) && (!A.orig || x.o === A.orig)
    && (!A.sit || (A.sit === "atrasadas" ? x.atr : A.sit === "feitas" ? x.feito : !x.feito && (x.prazo || x.data >= hoje())))
    && (!q || norm(x.titulo + " " + x.sub + " " + ORIG[x.o][1]).includes(q))).sort(ordem);
}

/* ---------- pedaços ---------- */
const cor = x => "--tc:var(--t-" + x.t + ")";
const horas = x => x.hora ? (x.prazo ? "até " + x.hora : x.hora + (x.fim ? "–" + x.fim : "")) : "";
const podeConcluir = x => !!x.u && !somenteLeitura(x.u);
const ck = x => podeConcluir(x) ? '<input type="checkbox" class="ag-ck" data-ag-ok="' + esc(x.k) + '"' + (x.feito ? ' checked' : '') + ' aria-label="Concluir: ' + esc(x.titulo) + '">' : '';
const pill = x => x.atr ? '<span class="ag-st atr">Atrasada</span>' : x.feito ? '<span class="ag-st ok">' + esc(x.prazo ? "Concluída" : x.st || "Feito") + '</span>' : x.st && x.st !== "A fazer" && x.o !== "evento" ? '<span class="ag-st">' + esc(x.st) + '</span>' : '';
function chip(x){
  return '<button type="button" class="ag-ev' + (x.prazo ? ' prazo' : '') + (x.feito ? ' feito' : '') + (x.atr ? ' atr' : '') + '" style="' + cor(x) + '" data-ag-abrir="' + esc(x.k) + '" title="' + esc(TIPOS[x.t][0] + " · " + x.titulo + (horas(x) ? " · " + horas(x) : "") + (x.sub ? " · " + x.sub : "")) + '">' + (x.hora && !x.prazo ? '<i>' + esc(x.hora) + '</i> ' : '') + esc(x.titulo) + '</button>';
}
function cartao(x, comData){
  return '<div class="ag-card' + (x.prazo ? ' prazo' : '') + (x.feito ? ' feito' : '') + (x.atr ? ' atr' : '') + '" style="' + cor(x) + '">' + ck(x)
    + '<button type="button" class="ag-card-b" data-ag-abrir="' + esc(x.k) + '"><span class="ag-card-t">' + esc([comData ? br5(x.data) : "", horas(x), ORIG[x.o][1]].filter(Boolean).join(" · ")) + '</span><b>' + esc(x.titulo) + '</b>'
    + (x.sub ? '<small>' + esc(x.sub) + '</small>' : '') + pill(x) + '</button></div>';
}
function rotulo(){
  const d = pd(A.ref);
  if(A.escala === "mes") return cap(MESES[d.getMonth()]) + " de " + d.getFullYear();
  if(A.escala === "dia") return DSEM[d.getDay()] + ", " + d.getDate() + " de " + MES3[d.getMonth()];
  const a = pd(seg(A.ref)), b = pd(soma(seg(A.ref), 6));
  return a.getDate() + (a.getMonth() !== b.getMonth() ? " de " + MES3[a.getMonth()] : "") + " a " + b.getDate() + " de " + MES3[b.getMonth()];
}
function andar(n){
  if(!n) A.ref = hoje();
  else if(A.escala === "mes"){ const d = pd(A.ref), m = new Date(d.getFullYear(), d.getMonth() + n, 1); A.ref = ymd(m).slice(0, 7) === hoje().slice(0, 7) ? hoje() : ymd(m); }
  else A.ref = soma(A.ref, n * (A.escala === "dia" ? 1 : 7));
}

/* ---------- telas ---------- */
function topo(){
  const [i, f] = periodo(), h = hoje(), nm = {dia: "dia", semana: "semana", mes: "mês"}[A.escala];
  const noPeriodo = A.escala === "mes" ? A.ref.slice(0, 7) === h.slice(0, 7) : h >= i && h <= f;
  return '<nav class="crumbs"><a href="../">Início</a><span>›</span><a href="#tarefas">Minha área</a><span>›</span><span>Minha agenda</span></nav>'
    + '<div class="ag-topo"><div><h1>Minha agenda</h1><p>Suas tarefas, entregas e reuniões, com prazo e horário. Só você vê.</p></div>'
    + '<div class="ag-acoes"><span class="ag-nav"><button type="button" class="btn sm" data-ag-anda="-1" aria-label="Anterior (' + nm + ')">‹</button><b>' + esc(rotulo()) + '</b><button type="button" class="btn sm" data-ag-anda="1" aria-label="Próximo (' + nm + ')">›</button>' + (noPeriodo ? '' : '<button type="button" class="btn sm" data-ag-anda="0">Hoje</button>') + '</span>'
    + '<button type="button" class="btn sm" data-ag-comp="1">+ Compromisso</button><button type="button" class="btn sm primary" data-ag-tar="1">+ Tarefa</button></div></div>'
    + '<div class="ag-seg" role="group" aria-label="Visualização">' + ESCALAS.map(([k, n]) => '<button type="button" data-ag-esc="' + k + '" aria-pressed="' + (A.escala === k) + '">' + n + '</button>').join("") + '</div>';
}
function filtrosHtml(){
  const [i, f] = limites(), base = filtrados(true).filter(x => x.data >= i && x.data <= f), n = t => base.filter(x => !t || x.t === t).length;
  const origs = Object.keys(ORIG).filter(o => o === A.orig || A.itens.some(x => x.o === o));
  const ts = Object.keys(TIPOS).filter(t => t === A.tipo || (t !== "evento" && t !== "clinica") || A.itens.some(x => x.t === t));
  return '<div class="ag-tipos" role="group" aria-label="Tipo"><button type="button" class="chip" data-ag-tipo="" aria-pressed="' + !A.tipo + '">Tudo <span>' + n("") + '</span></button>'
    + ts.map(t => '<button type="button" class="chip" data-ag-tipo="' + t + '" aria-pressed="' + (A.tipo === t) + '" style="--tc:var(--t-' + t + ')"><i></i>' + TIPOS[t][0] + ' <span>' + n(t) + '</span></button>').join("") + '</div>'
    + '<div class="ag-filtros"><select class="sel" id="ag-orig" aria-label="De onde vem"><option value="">Todas as origens</option>' + Object.keys(TIPOS).map(t => { const l = origs.filter(o => ORIG[o][0] === t); return l.length ? '<optgroup label="' + TIPOS[t][0] + '">' + l.map(o => '<option value="' + o + '"' + (A.orig === o ? ' selected' : '') + '>' + ORIG[o][1] + '</option>').join("") + '</optgroup>' : ''; }).join("") + '</select>'
    + '<select class="sel" id="ag-sit" aria-label="Situação">' + SITS.map(([k, t]) => '<option value="' + k + '"' + (A.sit === k ? ' selected' : '') + '>' + t + '</option>').join("") + '</select>'
    + '<input type="search" id="ag-q" placeholder="Buscar na agenda…" value="' + esc(A.q) + '" aria-label="Buscar na agenda">'
    + (A.tipo || A.orig || A.sit || A.q ? '<button type="button" class="btn sm" data-ag-limpar="1">Limpar filtros</button>' : '') + '</div>';
}
/* contagem: no mês, só os dias do próprio mês (a grade mostra também as pontas dos vizinhos) */
function limites(){ if(A.escala !== "mes") return periodo(); const d = pd(A.ref); return [ymd(new Date(d.getFullYear(), d.getMonth(), 1)), ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0))]; }
function kpis(l){
  const h = hoje(), em7 = soma(h, 7), falta = l.filter(x => x.prazo && !x.feito && x.data), k = [
    ["Atrasadas", falta.filter(x => x.atr).length, "mau"], ["Prazos de hoje", falta.filter(x => x.data === h).length, "atencao"],
    ["Prazos nos próximos 7 dias", falta.filter(x => x.data > h && x.data <= em7).length, ""], ["Reuniões e compromissos hoje", l.filter(x => !x.prazo && x.t !== "entrega" && x.data === h).length, ""]];
  return '<div class="kpis">' + k.map(([n, v, c]) => '<div class="kpi' + (v && c ? ' ' + c : '') + '"><b>' + v + '</b><span>' + n + '</span></div>').join("") + '</div>';
}
const porDia = l => { const m = {}; l.forEach(x => { if(x.data) (m[x.data] = m[x.data] || []).push(x); }); return m; };
function telaMes(l){
  const [ini, fim] = periodo(), mk = A.ref.slice(0, 7), h = hoje(), dias = porDia(l);
  let c = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"].map(d => '<div class="dow">' + d + '</div>').join("");
  for(let k = ini; k <= fim; k = soma(k, 1)){ const it = dias[k] || [], lim = it.length > 5 ? 4 : 5;
    c += '<div class="dia' + (k.slice(0, 7) !== mk ? ' fora' : '') + (k === h ? ' hoje' : '') + '"' + (celular() ? ' data-ag-dia="' + k + '"' : '') + '><button type="button" class="d" data-ag-dia="' + k + '" aria-label="Ver ' + esc(longo(k)) + ': ' + it.length + (it.length === 1 ? ' item' : ' itens') + '">' + pd(k).getDate() + '</button>'
      + it.slice(0, lim).map(chip).join("") + (it.length > lim ? '<button type="button" class="ag-mais" data-ag-dia="' + k + '">+' + (it.length - lim) + '<span> mais</span></button>' : '') + '</div>'; }
  return '<div class="cal">' + c + '</div>' + legenda();
}
function telaSemana(l){
  const ini = seg(A.ref), h = hoje(), dias = porDia(l); let c = "";
  for(let i = 0; i < 7; i++){ const k = soma(ini, i), d = pd(k), it = dias[k] || [];
    c += '<section class="ag-sd' + (k === h ? ' hoje' : '') + (it.length ? '' : ' vazia') + '"><header><button type="button" data-ag-dia="' + k + '" aria-label="Ver ' + esc(longo(k)) + '"><b>' + DSEM[d.getDay()].slice(0, 3) + '</b><span>' + d.getDate() + '</span></button><button type="button" class="ag-add" data-ag-tar="' + k + '" aria-label="Nova tarefa para ' + br5(k) + '" title="Nova tarefa com prazo neste dia">+</button></header>'
      + (it.length ? it.map(x => cartao(x)).join("") : '<p class="ag-nada">Nada marcado.</p>') + '</section>'; }
  return '<div class="ag-semana">' + c + '</div>' + legenda();
}
function telaDia(l){
  const it = l.filter(x => x.data === A.ref), marc = it.filter(x => !x.prazo), pz = it.filter(x => x.prazo);
  const sec = (t, arr, vazio) => '<section class="painel ag-sec"><h3>' + t + ' <small>' + arr.length + '</small></h3>' + (arr.length ? '<div class="ag-grade">' + arr.map(x => cartao(x)).join("") + '</div>' : '<p class="ag-nada">' + vazio + '</p>') + '</section>';
  return sec("Reuniões, eventos e publicações", marc, "Nada com horário neste dia.") + sec("Tarefas e entregas com prazo neste dia", pz, "Nenhum prazo neste dia.");
}
const legenda = () => '<div class="ag-leg"><span><i class="cheio"></i>Tem dia e hora marcados</span><span><i class="prazo"></i>Prazo de tarefa ou entrega</span><span><i class="atr"></i>Atrasada</span></div>';
function extras(l){ // atrasadas e próximos 7 dias (no mês) + o que está sem prazo
  const h = hoje(), em7 = soma(h, 7), atr = l.filter(x => x.atr), prox = l.filter(x => !x.feito && x.data >= h && x.data <= em7), sem = l.filter(x => x.prazo && !x.feito && !x.data).length;
  const lim = 8, resto = (arr, sit) => arr.length > lim ? '<p class="ag-nada">E mais ' + (arr.length - lim) + '.' + (sit ? ' <a href="#tarefas">Ver em Minhas tarefas</a>' : ' <button type="button" class="ag-link" data-ag-esc="semana" data-ag-hoje="1">Ver a semana</button>') + '</p>' : '';
  const p1 = A.escala === "mes" && !A.sit ? '<section class="painel"><h3>Próximos 7 dias <small>' + prox.length + '</small></h3>' + (prox.length ? prox.slice(0, lim).map(x => cartao(x, true)).join("") + resto(prox) : '<p class="ag-nada">Nada para os próximos dias.</p>') + '</section>' : '';
  const p2 = atr.length && (A.escala === "mes" || (h >= periodo()[0] && h <= periodo()[1])) ? '<section class="painel"><h3>Atrasadas <small>' + atr.length + '</small></h3>' + atr.slice(-lim).reverse().map(x => cartao(x, true)).join("") + resto(atr, true) + '</section>' : '';
  return (p1 || p2 ? '<div class="ag-dois">' + p1 + p2 + '</div>' : '') + (sem ? '<p class="ag-sem">Você tem <b>' + sem + '</b> ' + (sem === 1 ? 'tarefa aberta sem prazo, que não aparece' : 'tarefas abertas sem prazo, que não aparecem') + ' no calendário. <a href="#tarefas">Definir prazos em Minhas tarefas</a></p>' : '');
}
function corpo(){
  const l = filtrados();
  return (A.erro ? '<div class="mi-vazio" style="margin-bottom:12px">Não consegui ler as reuniões e os eventos: ' + esc(A.erro) + '. As tarefas aparecem normalmente.</div>' : '')
    + kpis(filtrados()) + (A.escala === "mes" ? telaMes(l) : A.escala === "semana" ? telaSemana(l) : telaDia(l)) + extras(l);
}
function pintar(){
  if(rota().aba !== "agenda") return;
  const foco = document.activeElement && document.activeElement.id === "ag-q" ? document.activeElement.selectionStart : null;
  $("main").innerHTML = '<div class="ag">' + topo() + filtrosHtml() + corpo() + '</div>';
  if(foco !== null){ const i = $("ag-q"); i.focus(); try{ i.setSelectionRange(foco, foco); }catch(_){} }
  document.title = "Minha agenda · CORA Wainer";
}
async function tela(){
  iniciarEstado();
  if(!document.querySelector("#main .ag")) $("main").innerHTML = '<div class="ag">' + topo() + '<p class="hint">Carregando sua agenda…</p></div>';
  await Promise.all([lerTarefas(), lerExternas(), lerMarcados(true)]);
  S.U = unificar(); montar(); pintar();
}
async function ir(){ // mudou o período: só busca o que ainda não foi lido
  pintar(); const antes = A.de + A.ate; await lerMarcados(); if(A.de + A.ate !== antes || A.erro){ montar(); pintar(); }
}

/* ---------- janelas ---------- */
function abrir(k){
  const x = A.itens.find(z => z.k === k); if(!x) return;
  if(x.u && x.u.raw){ dlgTarefa(x.u.raw); return; }
  if(x.o === "pessoal"){ compromisso(x); return; }
  const quando = longo(x.data) + (horas(x) ? " · " + horas(x) : x.prazo ? "" : " · dia todo"), ext = /^https:/.test(x.href), nomeAbrir = ORIG[x.o][2];
  dlg('<div class="hd"><div><div class="meta"><span class="tag">' + esc(ORIG[x.o][1]) + '</span>' + (x.atr ? '<span class="tag atr">Atrasada</span>' : x.feito ? '<span class="tag ok">Concluída</span>' : x.st ? '<span class="tag">' + esc(x.st) + '</span>' : '') + '</div><h2 style="margin-top:6px">' + esc(x.titulo) + '</h2></div><button type="button" class="x" data-x aria-label="Fechar">×</button></div>'
    + '<div class="meta">' + P.icon("cal") + '<span>' + (x.prazo ? "Prazo: " : "") + esc(quando) + '</span></div>' + (x.sub ? '<div class="txt">' + esc(x.sub) + '</div>' : '')
    + (x.u && !podeConcluir(x) ? '<p class="meta" style="margin:0">Para concluir esta tarefa, marque como OK no CORA.</p>' : '')
    + '<div class="ac"><span class="dir">' + (x.href && nomeAbrir ? '<a class="btn" href="' + esc(x.href) + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + '>' + nomeAbrir + '</a>' : '')
    + (podeConcluir(x) ? '<button type="button" class="btn primary" data-ag-feita="' + esc(x.k) + '">' + (x.feito ? "Reabrir" : "Marcar como feita") + '</button>' : '') + '</span></div>');
}
function compromisso(x, dia){
  const g = x || {titulo: "", data: dia || hoje(), hora: "", fim: "", sub: ""};
  dlg('<form id="f-ag"><div class="hd"><h2>' + (x ? "Compromisso" : "Novo compromisso") + '</h2><button type="button" class="x" data-x aria-label="Fechar">×</button></div>'
    + '<label>O quê<input type="text" name="titulo" required maxlength="140" value="' + esc(g.titulo) + '" placeholder="Ex.: Reunião com o financeiro"></label>'
    + '<div class="g2"><label>Data<input type="date" name="data" required value="' + esc(g.data) + '"></label><label>Início<input type="time" name="hi" value="' + esc(g.hora) + '"></label><label>Fim<input type="time" name="hf" value="' + esc(g.fim || "") + '"></label></div>'
    + '<label>Observação<input type="text" name="notas" maxlength="200" value="' + esc(g.sub) + '"></label>'
    + '<p class="meta" style="margin:0">Só você vê. Para uma reunião com outras pessoas, crie no Google Agenda e convide: ela aparece aqui para todos em até 15 minutos.</p>'
    + '<div class="msg" id="ag-msg"></div><div class="ac">' + (x ? '<button type="button" class="btn sm" id="ag-del" style="color:var(--critico-texto)">Excluir</button>' : '') + '<span class="dir"><button type="button" class="btn" data-x>Cancelar</button><button type="submit" class="btn primary">Salvar</button></span></div></form>');
  const f = $("f-ag"), msg = t => $("ag-msg").textContent = t;
  f.onsubmit = async e => {
    e.preventDefault(); const v = n => f.elements[n].value.trim() || null, b = f.querySelector("[type=submit]");
    if(!v("titulo")){ msg("Escreva o que é."); return; }
    if(v("hf") && !v("hi")){ msg("Preencha também o início."); return; }
    if(v("hf") && v("hf") <= v("hi")){ msg("O fim precisa ser depois do início."); return; }
    const r = {titulo: v("titulo"), data: v("data"), hora_inicio: v("hi"), hora_fim: v("hf"), notas: v("notas")};
    b.disabled = true;
    const {error} = x ? await sb.from("portal_agenda").update(r).eq("id", x.id) : await sb.from("portal_agenda").insert(r);
    b.disabled = false; if(error){ msg("Não salvou: " + error.message); return; }
    A.ref = r.data; fechar(); toast("Compromisso salvo."); tela();
  };
  if(x) $("ag-del").onclick = async () => { if(!confirm("Excluir este compromisso?")) return; const {error} = await sb.from("portal_agenda").delete().eq("id", x.id); if(error){ msg("Não excluiu: " + error.message); return; } fechar(); toast("Compromisso excluído."); tela(); };
}
async function concluir(k, feito){
  const x = A.itens.find(z => z.k === k); if(!x || !x.u) return;
  if(await mudar(x.u, feito ? "Feita" : "A fazer")) toast(feito ? "Concluída. ✓" : "Reaberta.");
  montar(); pintar();
}

/* ---------- eventos ---------- */
document.addEventListener("click", e => {
  if(rota().aba !== "agenda") return;
  const b = e.target.closest("[data-ag-anda],[data-ag-esc],[data-ag-dia],[data-ag-tipo],[data-ag-limpar],[data-ag-abrir],[data-ag-comp],[data-ag-tar],[data-ag-feita]"); if(!b) return;
  const d = b.dataset, diaNovo = () => A.escala === "dia" ? A.ref : "";
  if(d.agAnda !== undefined){ andar(+d.agAnda); ir(); }
  else if(d.agEsc){ if(d.agHoje) A.ref = hoje(); A.escala = d.agEsc; lsS("escala", A.escala); ir(); }
  else if(d.agDia){ A.ref = d.agDia; A.escala = "dia"; lsS("escala", "dia"); ir(); scrollTo(0, 0); }
  else if(d.agTipo !== undefined){ A.tipo = d.agTipo; if(A.orig && A.tipo && ORIG[A.orig][0] !== A.tipo) A.orig = ""; lsS("tipo", A.tipo); lsS("orig", A.orig); pintar(); }
  else if(d.agLimpar){ A.tipo = A.orig = A.sit = A.q = ""; ["tipo", "orig", "sit"].forEach(k => lsS(k, "")); pintar(); }
  else if(d.agAbrir) abrir(d.agAbrir);
  else if(d.agComp) compromisso(null, diaNovo());
  else if(d.agTar) dlgTarefa(null, null, d.agTar !== "1" ? d.agTar : diaNovo());
  else if(d.agFeita){ const x = A.itens.find(z => z.k === d.agFeita); fechar(); if(x) concluir(x.k, !x.feito); }
});
document.addEventListener("change", e => {
  if(rota().aba !== "agenda") return;
  if(e.target.id === "ag-orig"){ A.orig = e.target.value; if(A.orig && A.tipo && ORIG[A.orig][0] !== A.tipo){ A.tipo = ""; lsS("tipo", ""); } lsS("orig", A.orig); pintar(); }
  else if(e.target.id === "ag-sit"){ A.sit = e.target.value; lsS("sit", A.sit); pintar(); }
  else if(e.target.dataset.agOk) concluir(e.target.dataset.agOk, e.target.checked);
});
document.addEventListener("input", e => { if(e.target.id === "ag-q"){ A.q = e.target.value; pintar(); } });
window.MinhaAgenda = {tela};
})();
