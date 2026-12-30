/* Área do supervisor (menu próprio, logo abaixo de Minha área): Visão geral, Feedbacks da equipe, Avaliação de desempenho,
   Tarefas da equipe, Produtividade da equipe e Indicadores do setor. Usa os helpers de index.html e tarefas.js.
   Banco (supabase/sql/area_supervisor.sql): sup_tarefas e sup_indicadores (conferem portal_supervisores); equipe por minha_equipe;
   feedbacks em fb_registros. O que a pessoa anotou só para ela conta nos números e vem sem título do banco.
   Sistemas: "Perfil de teste" com equipe fictícia (o mesmo botão da avaliação), nunca dado real da equipe. */
"use strict";
window.AreaSupervisor = (() => {
const A = {pes: "", foco: "", orig: "", per: 30, tar: [], ind: []};
const NOMES = Object.fromEntries(window.Portal.SUP_TELAS.map(x => [x[0], x[2]]));
const pct = (a, b) => b ? Math.round(a / b * 100) : null;
const pl = (n, s, p) => n + " " + (n === 1 ? s : p);
const curto = p => { const n = String(p.nome || p.email).split(" "); return n.length > 1 ? n[0] + " " + n[n.length - 1] : n[0]; };

/* ---------- perfil de teste (fictício) ---------- */
function teste(){
  const dia = n => isoDia(new Date(Date.now() + n * 864e5)), eq = [["Ana Exemplo", "Analista"], ["Bruno Modelo", "Assistente"], ["Carla Teste", "Analista"], ["Diego Amostra", "Estagiário"]]
    .map((x, i) => ({email: "pessoa" + (i + 1) + "@exemplo.demo", nome: x[0] + " (fictícia)", cargo: x[1], setor: "integracoes", foto_url: null, feedbacks: [3, 1, 2, 0][i], ultimo_feedback: [dia(-12), dia(-75), dia(-30), null][i], sem_ciencia: [0, 1, 0, 0][i]}));
  const tit = ["Conferir a lista de pendências", "Responder os pedidos da semana", "Atualizar o cadastro", "Preparar o relatório do mês", "Revisar o material", "Organizar os documentos"], or = ["minha", "chamado", "evento", "projeto"];
  const tar = [];
  eq.forEach((p, i) => { for(let k = 0; k < 14 + i * 4; k++){ const feita = k % 3 !== 0, c = (k * 5 + i * 3) % 80, part = k % 7 === 3, pz = feita ? -c + (k % 4 ? 2 : -3) : [-4, 0, 3, 12, null][(k / 3 + i) % 5 | 0];
    tar.push({dono: p.email, origem: part ? "minha" : or[(k + i) % 4], id: "x" + i + "-" + k, titulo: part ? null : tit[(k + i) % 6], particular: part, prazo: pz == null ? null : dia(pz), status: feita ? "Feita" : k % 2 ? "Fazendo" : "A fazer",
      concluida_em: feita ? new Date(Date.now() - c * 864e5).toISOString() : null, criada_em: new Date(Date.now() - (c + 3 + k % 6) * 864e5).toISOString(), prioridade: PRIOS[k % 3], criada_por: null, minha: false}); } });
  const mes = n => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + n); return isoDia(d).slice(0, 7); };
  const ind = [{setor: "Setor de exemplo", ate: dia(0), kpis: [{r: "Entregas do mês", v: 48, ant: 41, s: "número fictício"}, {r: "Valor do mês", f: "brl", v: 32500, ant: 35200, s: "número fictício"}, {r: "Pendências", v: 5, s: "número fictício", ruim: true}],
    serie_nome: "Entregas por mês", serie: [32, 38, 29, 44, 41, 48].map((v, i) => [mes(i - 5), v])}];
  return {eq, tar, ind};
}

/* ---------- dados ---------- */
async function lerEquipe(){ if(modoTeste()){ S.equipe = teste().eq; return; } const {data, error} = await sb.rpc("minha_equipe"); if(error) throw error; S.equipe = Array.isArray(data) ? data : []; }
async function lerTar(){ if(modoTeste()){ A.tar = teste().tar; return; } const {data, error} = await sb.rpc("sup_tarefas"); if(error) throw error; A.tar = data || []; }
async function lerInd(){ if(modoTeste()){ A.ind = teste().ind; return; } const {data, error} = await sb.rpc("sup_indicadores"); if(error) throw error; A.ind = data || []; }

/* ---------- pedaços ---------- */
const abas = k => '<nav class="sup-abas" aria-label="Área do supervisor">' + P.SUP_TELAS.map(([id, ic, n]) => '<a href="#' + id + '"' + (id === k ? ' aria-current="page"' : '') + '>' + P.icon(ic) + esc(n) + '</a>').join("") + '</nav>';
function topo(k, texto, botoes){
  document.title = NOMES[k] + " · Área do supervisor · CORA Wainer";
  return '<nav class="crumbs"><a href="../">Início</a><span>›</span>' + (k === "supervisor" ? '<span>Área do supervisor</span>' : '<a href="#supervisor">Área do supervisor</a><span>›</span><span>' + esc(NOMES[k]) + '</span>') + '</nav>'
    + '<div class="mi-top"><div><h1>' + esc(k === "supervisor" ? "Área do supervisor" : NOMES[k]) + '</h1><p>' + texto + '</p></div>' + (botoes ? '<span class="sup-bts">' + botoes + '</span>' : '') + '</div>' + abas(k)
    + (sistemas() ? faixaTeste(!modoTeste()).replace("a sua avaliação real", "os dados reais").replace("a minha avaliação real", "os dados reais").replace("sempre com um ciclo aberto, ", "") : '');
}
const BT_SCI = '<button class="btn primary" type="button" data-sup-sci>+ Feedback SCI</button>', BT_FB = '<button class="btn" type="button" data-sup-fb>+ Outro registro</button>', BT_GUIA = '<a class="btn" href="#equipe/guia">Guia do feedback</a>', BT_TAR = '<button class="btn" type="button" data-sup-tar>+ Passar tarefa</button>';
const semEquipe = () => '<div class="mi-vazio">Ninguém na sua equipe ainda. A equipe são as pessoas do setor que você supervisiona, definidas em Configurações gerais.</div>';
const kpi = (r, v, s, tom, href) => (href ? '<a href="' + href + '"' : '<div') + ' class="mi-k sup-k' + (tom ? ' ' + tom : '') + '"><span>' + esc(r) + '</span><b>' + v + '</b><small>' + s + '</small>' + (href ? '</a>' : '</div>');
const diasFb = p => p.ultimo_feedback ? Math.max(0, Math.floor((Date.now() - new Date(p.ultimo_feedback + "T12:00")) / 864e5)) : null;
function tagFb(p){ const d = diasFb(p); return d == null ? '<span class="tag hoje">Sem feedback ainda</span>' : '<span class="tag' + (d > 60 ? ' atr' : '') + '">' + (d === 0 ? 'Hoje' : 'Há ' + pl(d, "dia", "dias")) + '</span>'; }
/* números de uma lista de tarefas no período */
function resumo(l, per){
  const h = hojeIso(), ini = new Date(); ini.setHours(0, 0, 0, 0); ini.setDate(ini.getDate() - per + 1);
  const ab = l.filter(t => t.status !== "Feita"), fe = l.filter(t => t.status === "Feita" && t.concluida_em && new Date(t.concluida_em) >= ini), cp = fe.filter(t => t.prazo), np = cp.filter(t => isoDia(t.concluida_em) <= t.prazo);
  const tm = fe.filter(t => t.criada_em).map(t => diasEntre(t.criada_em, t.concluida_em)).filter(x => x >= 0 && x < 400);
  return {abertas: ab.length, atrasadas: ab.filter(t => t.prazo && t.prazo < h).length, fazendo: ab.filter(t => t.status === "Fazendo").length, feitas: fe.length, comPrazo: cp.length, noPrazo: np.length, pct: pct(np.length, cp.length), tempo: tm.length ? tm.reduce((a, b) => a + b, 0) / tm.length : null};
}
const tempoTxt = t => t == null ? "—" : t < 1 ? "< 1 dia" : pl(Math.round(t), "dia", "dias");
const periodo = () => '<div class="mi-seg" role="group" aria-label="Período" style="margin:0">' + [[30, "30 dias"], [90, "90 dias"], [180, "6 meses"]].map(([d, t]) => '<button type="button" data-sup-per="' + d + '" aria-pressed="' + (A.per === d) + '">' + t + '</button>').join("") + '</div>';
/* barras simples: [[rótulo, valor, dica]] */
function barras(l, titulo){
  const mx = Math.max(1, ...l.map(x => x[1]));
  return '<div class="sup-bar" role="img" aria-label="' + esc(titulo + ": " + l.map(x => x[0] + " " + x[1]).join(", ")) + '">' + l.map(x => '<div title="' + esc(x[2] || x[0] + ": " + x[1]) + '"><em>' + Number(x[1]).toLocaleString("pt-BR") + '</em><i><b style="height:' + (x[1] / mx * 100) + '%"></b></i><small>' + esc(x[0]) + '</small></div>').join("") + '</div>';
}

/* ---------- visão geral ---------- */
function kpisInd(s){
  const f = (v, k) => k.f === "brl" ? Number(v || 0).toLocaleString("pt-BR", {style: "currency", currency: "BRL", maximumFractionDigits: 0}) : Number(v || 0).toLocaleString("pt-BR");
  return '<div class="mi-ks">' + (s.kpis || []).map(k => {
    const a = Number(k.ant || 0), v = Number(k.v || 0), d = a ? Math.round((v - a) / a * 100) : null, bom = k.menor ? d < 0 : d > 0;
    const cmp = d == null ? '' : '<span class="sup-var' + (d === 0 ? '' : bom ? ' ok' : ' mal') + '">' + (d > 0 ? '▲ ' : d < 0 ? '▼ ' : '') + Math.abs(d) + '% · antes ' + f(a, k) + '</span>';
    return kpi(k.r, f(v, k), esc(k.s || "") + cmp, k.ruim && v > 0 ? 'atencao' : '', k.link && !modoTeste() ? "../" + k.link : "");
  }).join("") + '</div>';
}
const nomeSet = s => P.nomeSetor(s) || s;
async function visao(){
  await Promise.all([lerEquipe(), lerTar(), lerInd()]);
  const r = resumo(A.tar, 30), semFb = S.equipe.filter(p => { const d = diasFb(p); return d == null || d > 60; }), cien = S.equipe.reduce((a, p) => a + (p.sem_ciencia || 0), 0);
  $("main").innerHTML = topo("supervisor", "Como a sua equipe e o seu setor estão hoje.", S.equipe.length ? BT_TAR + BT_SCI : '')
    + (S.equipe.length ? '<div class="mi-ks">' + kpi("Tarefas em aberto", r.abertas, r.fazendo + " em andamento", "", "#sup-tarefas") + kpi("Atrasadas", r.atrasadas, r.atrasadas ? "com prazo vencido" : "nenhuma atrasada", r.atrasadas ? "mau" : "", "#sup-tarefas")
      + kpi("Entregues no prazo", r.pct == null ? "—" : r.pct + "%", r.comPrazo ? r.noPrazo + " de " + r.comPrazo + " em 30 dias" : "nenhuma concluída com prazo em 30 dias", r.pct != null && r.pct < 70 ? "atencao" : "", "#sup-produtividade")
      + kpi("Feedback em dia", (S.equipe.length - semFb.length) + " de " + S.equipe.length, "conversa nos últimos 60 dias" + (cien ? " · " + cien + " sem ciência" : ""), semFb.length ? "atencao" : "", "#equipe") + '</div>'
      + '<section class="mi-card"><h2>' + P.icon("users") + 'Pessoas</h2>' + tabela(30, true) + '</section>' : semEquipe())
    + A.ind.map(s => '<section class="mi-card"><h2>' + P.icon("grid") + 'Indicadores · ' + esc(nomeSet(s.setor)) + '</h2>' + kpisInd(s) + '<a class="btn sm" href="#sup-indicadores">Ver indicadores</a></section>').join("");
}
function tabela(per, fb){
  return '<div class="tblw"><table class="dt sup-tab"><thead><tr><th>Pessoa</th>' + (fb ? '<th>Último feedback</th>' : '') + '<th class="n">Abertas</th><th class="n">Atrasadas</th><th class="n">Concluídas</th><th class="n">No prazo</th>' + (fb ? '' : '<th class="n">Tempo médio</th>') + '</tr></thead><tbody>'
    + S.equipe.map(p => { const r = resumo(A.tar.filter(t => t.dono === p.email), per); return '<tr class="lin" data-sup-pes="' + esc(p.email) + '" data-ir="' + (fb ? "equipe" : "sup-tarefas") + '" tabindex="0"><td><span class="sup-pes">' + P.avatar(p, 30) + '<b>' + esc(p.nome || p.email) + '</b></span></td>' + (fb ? '<td>' + tagFb(p) + '</td>' : '')
      + '<td class="n">' + r.abertas + '</td><td class="n">' + (r.atrasadas ? '<span class="tag atr">' + r.atrasadas + '</span>' : '0') + '</td><td class="n">' + r.feitas + '</td><td class="n">' + (r.pct == null ? '—' : r.pct + '%') + '</td>' + (fb ? '' : '<td class="n">' + tempoTxt(r.tempo) + '</td>') + '</tr>'; }).join("") + '</tbody></table></div>'
    + '<p class="mi-nota" style="margin:8px 0 0">Concluídas, no prazo e tempo médio: últimos ' + (per === 180 ? '6 meses' : per + ' dias') + '.</p>';
}

/* ---------- feedbacks ---------- */
async function feedbacks(){
  await lerEquipe(); let ult = [];
  if(!modoTeste() && S.equipe.length){ const {data} = await sb.from("fb_registros").select("*").in("pessoa", S.equipe.map(p => p.email)).order("data_conversa", {ascending: false}).order("criado_em", {ascending: false}).limit(10); ult = data || []; }
  $("main").innerHTML = topo("equipe", "O que você registra aparece em Meus feedbacks da pessoa, que recebe um aviso para ler e confirmar.", BT_GUIA + (S.equipe.length ? BT_FB + BT_SCI : ''))
    + PRIV.replace("Só você e o seu supervisor veem esta área", "Os feedbacks de cada pessoa só são vistos por ela e por você")
    + (S.equipe.length ? '<div class="mi-eq">' + S.equipe.map(p => '<a class="mi-p" href="#equipe/' + encodeURIComponent(p.email) + '">' + P.avatar(p, 46) + '<span style="min-width:0"><b>' + esc(p.nome || p.email) + '</b><small>' + esc([p.cargo, P.nomeSetor(p.setor)].filter(Boolean).join(" · ")) + '</small><span class="mi-m">' + tagFb(p)
        + '<span class="tag">' + pl(p.feedbacks || 0, "registro", "registros") + '</span>' + (p.sem_ciencia ? '<span class="tag hoje">' + p.sem_ciencia + ' sem ciência</span>' : '') + (p.rascunhos ? '<span class="tag">' + pl(p.rascunhos, "rascunho", "rascunhos") + '</span>' : '') + '</span></span></a>').join("") + '</div>' : semEquipe())
    + (ult.length ? '<section class="mi-card" style="margin-top:14px"><h2>' + P.icon("chat") + 'Últimos registros</h2><div class="mi-lista">' + ult.map(f => cartaoFb(f).replace('<b>', '<b>' + esc(curto(pessoa(f.pessoa))) + ' · ')).join("") + '</div></section>' : '');
}
function pessoaTeste(email){
  const p = teste().eq.find(x => x.email === email) || teste().eq[0];
  $("main").innerHTML = topo("equipe", "Exemplo da página de uma pessoa da equipe.") + '<div class="mi-top"><div style="display:flex;gap:12px;align-items:center">' + P.avatar(p, 54) + '<div><h1>' + esc(p.nome) + '</h1><p>' + esc(p.cargo) + '</p></div></div></div>'
    + '<section class="mi-card"><h2>' + P.icon("chat") + 'Feedbacks</h2><div class="mi-fb" style="cursor:default"><span class="mi-m" style="margin:0"><span class="tag mar">1:1</span><span class="tag ok">Ciente</span></span><b>1:1 do mês (exemplo)</b><p>Texto fictício do que foi conversado, só para ver como a tela fica.</p></div></section>';
}

/* ---------- tarefas ---------- */
const ONOME = o => o === "minha" ? "Tarefa" : nomeOrig(o);
function linha(t, h){
  const p = S.equipe.find(x => x.email === t.dono) || {email: t.dono}, feita = t.status === "Feita";
  const corpo = '<span class="mi-row-t">' + (t.particular ? '<span class="sup-part">' + (t.origem === "projeto" ? "Tarefa de um projeto particular" : "Anotação da própria pessoa") + '</span>' : esc(t.titulo || "Tarefa")) + '</span><span class="mi-row-m"><span class="sup-pes">' + P.avatar(p, 20) + esc(curto(p)) + '</span><span>' + esc(ONOME(t.origem)) + '</span>'
    + (t.sub ? '<span class="mi-row-s">' + esc(t.sub) + '</span>' : '') + (t.minha ? '<span class="tag mar">passada por você</span>' : '') + (t.status === "Fazendo" ? '<span class="mi-faz">▶ Fazendo</span>' : '') + prioDot(t.prioridade) + (feita ? '<span>concluída ' + esc(dBr(t.concluida_em).slice(0, 5)) + '</span>' : '') + '</span>';
  return '<div class="mi-row' + (feita ? ' feita' : '') + '">' + (t.minha ? '<button type="button" class="mi-row-b" data-tarefa="' + esc(t.id) + '">' + corpo + '</button>' : '<div class="mi-row-b" style="cursor:default">' + corpo + '</div>') + prazoCurto(t, h) + '</div>';
}
async function tarefas(sem){
  if(!sem) await Promise.all([lerEquipe(), lerTar()]);
  const h = hojeIso(), em7 = isoDia(new Date(Date.now() + 7 * 864e5)), ha30 = new Date(Date.now() - 30 * 864e5);
  const l = A.tar.filter(t => (!A.pes || t.dono === A.pes) && (!A.orig || t.origem === A.orig)), ab = l.filter(t => t.status !== "Feita");
  const fe = l.filter(t => t.status === "Feita" && t.concluida_em && new Date(t.concluida_em) >= ha30).sort((a, b) => a.concluida_em < b.concluida_em ? 1 : -1);
  const g = FAIXAS.map(([k, n, c]) => [k, n, c, ab.filter(t => faixa(t, h, em7) === k)]), sel = (id, rot, op, v) => '<label class="mi-sel"><select id="' + id + '" aria-label="' + rot + '">' + op.map(([a, b]) => '<option value="' + esc(a) + '"' + (a === v ? ' selected' : '') + '>' + esc(b) + '</option>').join("") + '</select></label>';
  const grupos = g.filter(x => (!A.foco || A.foco === x[0]) && x[3].length), LIM = 60;
  $("main").innerHTML = topo("sup-tarefas", "Tarefas passadas, chamados, projetos e eventos do calendário de cada pessoa, por prazo.", S.equipe.length ? BT_TAR : '')
    + (!S.equipe.length ? semEquipe() : '<div class="mi-resumo">' + g.concat([["feitas", "Feitas em 30 dias", "ok", fe]]).map(([k, n, c, x]) => '<button type="button" class="mi-rs ' + c + (x.length ? '' : ' zero') + '" data-sup-foco="' + k + '" aria-pressed="' + (A.foco === k) + '"><b>' + x.length + '</b><span>' + n + '</span></button>').join("") + '</div>'
      + '<div class="mi-barra2">' + sel("sup-pes", "Pessoa", [["", "Toda a equipe"]].concat(S.equipe.map(p => [p.email, p.nome || p.email])), A.pes)
      + sel("sup-orig", "Origem", [["", "Todas as origens"]].concat([...new Set(A.tar.map(t => t.origem))].map(o => [o, ONOME(o)])), A.orig) + '</div>'
      + (A.foco === "feitas" ? '' : grupos.map(([k, n, c, x]) => '<section class="mi-grupo g-' + c + '"><h2><i></i>' + n + '<span>' + x.length + '</span></h2><div class="mi-lista2">' + x.slice(0, LIM).map(t => linha(t, h)).join("") + '</div>' + (x.length > LIM ? '<p class="mi-nota" style="margin:6px 0 0">Mostrando ' + LIM + ' de ' + x.length + '. Filtre por pessoa para ver as outras.</p>' : '') + '</section>').join(""))
      + ((!A.foco || A.foco === "feitas") && fe.length ? '<details class="mi-grupo g-ok"' + (A.foco === "feitas" ? ' open' : '') + '><summary><i></i>Feitas em 30 dias<span>' + fe.length + '</span></summary><div class="mi-lista2">' + fe.slice(0, LIM).map(t => linha(t, h)).join("") + '</div>' + (fe.length > LIM ? '<p class="mi-nota" style="margin:6px 0 0">Mostrando as ' + LIM + ' mais recentes de ' + fe.length + '.</p>' : '') + '</details>' : '')
      + (!(A.foco === "feitas" ? fe.length : grupos.length || (!A.foco && fe.length)) ? '<div class="mi-vazio">Nenhuma tarefa neste filtro.</div>' : '')
      + '<p class="mi-nota" style="margin:10px 0 0">O que a pessoa anotou só para ela conta nos números, mas aparece sem o texto. Você edita as tarefas que passou; as outras são só para acompanhar.</p>');
}

/* ---------- produtividade ---------- */
async function produtividade(sem){
  if(!sem) await Promise.all([lerEquipe(), lerTar()]);
  const r = resumo(A.tar, A.per), s0 = inicioSemana(new Date()); s0.setDate(s0.getDate() - 77);
  const sem12 = Array.from({length: 12}, (_, i) => { const d = new Date(s0); d.setDate(d.getDate() + 7 * i); return [d, 0]; });
  A.tar.forEach(t => { if(t.status !== "Feita" || !t.concluida_em) return; const i = Math.round((inicioSemana(t.concluida_em) - s0) / (7 * 864e5)); if(i >= 0 && i < 12) sem12[i][1]++; });
  const d2 = d => d.toLocaleDateString("pt-BR", {day: "2-digit", month: "2-digit"});
  $("main").innerHTML = topo("sup-produtividade", "As entregas da equipe como um todo e de cada pessoa.", S.equipe.length ? periodo() : '')
    + (!S.equipe.length ? semEquipe() : '<div class="mi-ks">' + kpi("Concluídas", r.feitas, (r.feitas / (A.per / 7)).toFixed(1).replace(".", ",") + " por semana em média") + kpi("Entregues no prazo", r.pct == null ? "—" : r.pct + "%", r.comPrazo ? r.noPrazo + " de " + r.comPrazo + " com prazo" : "nenhuma concluída com prazo", r.pct != null && r.pct < 70 ? "atencao" : "")
      + kpi("Em aberto agora", r.abertas, r.atrasadas ? pl(r.atrasadas, "atrasada", "atrasadas") : "nenhuma atrasada", r.atrasadas ? "mau" : "") + kpi("Tempo médio para concluir", tempoTxt(r.tempo), "da criação à conclusão") + '</div>'
      + '<section class="mi-card"><h2>' + P.icon("chart") + 'Concluídas por semana</h2><p class="mi-nota" style="margin:0 0 10px">Toda a equipe, últimas 12 semanas.</p>' + barras(sem12.map(([d, n]) => [d2(d), n, "Semana de " + d2(d) + ": " + n]), "Concluídas por semana") + '</section>'
      + '<section class="mi-card"><h2>' + P.icon("users") + 'Por pessoa</h2>' + tabela(A.per, false) + '<p class="mi-nota" style="margin:6px 0 0">Conta só o que está registrado no CORA Wainer. Tarefas têm tamanhos diferentes: use como ponto de partida para a conversa, não como nota.</p></section>');
}

/* ---------- indicadores ---------- */
async function indicadores(){
  await lerInd(); const ms = m => new Date(m + "-15T12:00").toLocaleDateString("pt-BR", {month: "short"}).replace(".", "");
  $("main").innerHTML = topo("sup-indicadores", "Os números do mês até hoje. A comparação é com o mesmo período do mês passado.")
    + (A.ind.length ? A.ind.map(s => '<section class="mi-card"><h2>' + P.icon("grid") + esc(nomeSet(s.setor)) + '</h2>' + kpisInd(s) + ((s.serie || []).length > 1 ? '<h3 class="sup-h3">' + esc(s.serie_nome) + '</h3>' + barras(s.serie.map(([m, n], i, l) => [ms(m), n, ms(m) + ": " + n + (i === l.length - 1 ? " (até hoje)" : "")]), s.serie_nome) : '') + '</section>').join("") : '<div class="mi-vazio">O seu setor ainda não tem indicadores.</div>');
}

/* ---------- rotas e eventos ---------- */
function mostrarAba(){ const n = document.querySelector(".sup-abas"), a = n && n.querySelector("[aria-current]"); if(a) n.scrollLeft = a.offsetLeft - n.offsetLeft - 12; }
const TELA = {supervisor: visao, equipe: feedbacks, "sup-tarefas": tarefas, "sup-produtividade": produtividade, "sup-indicadores": indicadores};
async function tela(k){
  if(sistemas() && !modoTeste() && !S.eu.supervisor){ $("main").innerHTML = topo(k, "") + '<div class="mi-vazio">Você não é supervisor de nenhum setor, então não há dados reais para mostrar aqui. Use o perfil de teste para ver as telas.</div>'; return; }
  await TELA[k]();
  mostrarAba();
}
function escolher(tit, ir){
  if(modoTeste()){ toast("No perfil de teste nada é gravado."); return; }
  dlg('<form id="f-sup"><div class="hd"><h2>' + tit + '</h2><button type="button" class="x" data-x aria-label="Fechar">×</button></div><label>Para quem<select name="p">' + S.equipe.map(p => '<option value="' + esc(p.email) + '">' + esc(p.nome || p.email) + '</option>').join("") + '</select></label><div class="ac" style="margin-top:12px"><span class="dir"><button class="btn" type="button" data-x>Cancelar</button><button class="btn primary" type="submit">Continuar</button></span></div></form>');
  $("f-sup").onsubmit = e => { e.preventDefault(); ir(e.target.elements.p.value); };
}
const irPessoa = l => { if(l.dataset.ir === "equipe") location.hash = "equipe/" + encodeURIComponent(l.dataset.supPes); else { A.pes = l.dataset.supPes; A.foco = ""; location.hash = "sup-tarefas"; } };
document.addEventListener("click", e => {
  if(e.target.closest("[data-sup-sci]")){ // no perfil de teste abre o formulário com pessoa fictícia, sem gravar
    if(modoTeste()) return window.SCI.form("", null, true);
    (S.equipe ? Promise.resolve() : lerEquipe()).then(() => S.equipe.length ? escolher("Feedback SCI", x => window.SCI.form(x)) : toast("Ninguém na sua equipe ainda."), er => toast("Não consegui carregar a equipe: " + er.message)); return;
  }
  if(e.target.closest("[data-sup-fb]")) return escolher("Registrar feedback", x => dlgFeedback(x));
  if(e.target.closest("[data-sup-tar]")) return escolher("Passar tarefa", x => dlgTarefa(null, x));
  const f = e.target.closest("[data-sup-foco]"); if(f){ A.foco = A.foco === f.dataset.supFoco ? "" : f.dataset.supFoco; tarefas(true); return; }
  const p = e.target.closest("[data-sup-per]"); if(p){ A.per = +p.dataset.supPer; produtividade(true); return; }
  const l = e.target.closest("[data-sup-pes]"); if(l) irPessoa(l);
});
document.addEventListener("keydown", e => { const l = e.key === "Enter" && e.target.closest && e.target.closest("[data-sup-pes]"); if(l) irPessoa(l); });
document.addEventListener("change", e => { if(e.target.id === "sup-pes"){ A.pes = e.target.value; tarefas(true); } if(e.target.id === "sup-orig"){ A.orig = e.target.value; tarefas(true); } });

return {tela, abas, pessoaTeste};
})();
