/* Calendário educacional: seção própria do setor Educacional (permissão educacional.calendario).
   Lê CALENDARIO_GERAL via cora_abas. Depois da virada (21/12/2026) a fonte é a tabela cora_calendario, refletida em
   cora_abas na hora por gatilho; criar, editar, distribuir tarefas e marcar tarefas ficam em cal-editar.js.
   Visão "Por dia": eventos agrupados por data em cartões, com tipo, horário, suporte, plantão,
   professor, checklist de preparo e aviso de conflito de agenda. A visão "Mês" é a agenda em grade (telaAgenda). */
"use strict";
/* cores por família de evento (tokens --cat-* em cores.css): ao vivo azul, gravada roxo, prática laranja,
   acompanhamento rosa, avaliação mostarda, recuperação vermelho. Verde fica para "pronto/OK". */
const CAL_FAM = {vivo: ["Ao vivo", "var(--cat-vivo)", "var(--cat-vivo-suave)"], gravada: ["Gravada", "var(--cat-gravada)", "var(--cat-gravada-suave)"],
  pratica: ["Prática", "var(--cat-pratica)", "var(--cat-pratica-suave)"], acomp: ["Supervisão e desenv. terapêutico", "var(--cat-acomp)", "var(--cat-acomp-suave)"],
  aval: ["Avaliação e TCC", "var(--cat-aval)", "var(--cat-aval-suave)"], recup: ["Recuperação", "var(--cat-recup)", "var(--cat-recup-suave)"]};
const CAL_TIPO_FAM = {"live": "vivo", "live inaugural": "vivo", "workshop": "vivo", "aula internacional": "vivo", "aula gravada": "gravada",
  "prática": "pratica", "prática online": "pratica", "prática presencial": "pratica", "supervisão": "acomp", "desenvolvimento terapêutico": "acomp",
  "avaliação": "aval", "trabalho de conclusão": "aval", "recuperação": "recup"};
const CAL_TIPOS = Object.fromEntries(Object.entries(CAL_TIPO_FAM).map(([t, f]) => [t, CAL_FAM[f].slice(1)]));
const calTipo = e => CAL_TIPOS[String(e.TipoEvento || "").trim().toLowerCase()] || ["var(--texto-suave)", "var(--superficie-2)"];
const CAL_CHECK = [["OrientacoesProfessor", "Orientação"], ["Links/ProgMoodle", "Links Moodle"], ["LembreteAntecipado", "Lembrete antecipado"], ["LembreteVespera", "Lembrete véspera"], ["GravacaoMoodle", "Gravação"], ["PesquisaSatisfacao", "Pesquisa"]];
const DIAS_SEM = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
const hm = s => { const m = String(s || "").match(/^(\d{1,2}):(\d{2})/); return m ? m[1].padStart(2, "0") + ":" + m[2] : ""; };
const minutos = s => { const m = String(s || "").match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
const diaInteiro = e => /^sim|true|verdadeiro/i.test(e.EventoDiaInteiro || "") || (!hm(e.HoraInicio) || hm(e.HoraInicio) === "00:00") && (!hm(e.HoraFim) || hm(e.HoraFim) === "00:00");
const pessoaLogin = s => String(s || "").trim() ? String(s).trim().split(/[.\s_]+/).filter(Boolean).map(p => p[0].toUpperCase() + p.slice(1)).join(" ") : "";
const limpa = s => String(s || "").replace(/\s+/g, " ").trim();
/* suporte: logins separados por vírgula; nome e foto vêm dos usuários do CORA Wainer (portal_fotos_equipe) */
let FOTOS = null;
async function carregarFotos(){ if(FOTOS) return FOTOS; FOTOS = {}; try{ const {data} = await sb.rpc("portal_fotos_equipe"); (data || []).forEach(x => FOTOS[x.login] = x); }catch(_){} return FOTOS; }
const suportes = e => String(e.Suporte || "").split(/[,;\/]+/).map(x => x.trim().toLowerCase()).filter(Boolean);
function infoSuporte(login){
  const f = FOTOS || {};
  let x = f[login];
  if(!x){ const pn = login.split(/[._]/)[0]; const cands = Object.values(f).filter(y => y.login.split(/[._]/)[0] === pn); if(cands.length === 1) x = cands[0]; }
  return {login, nome: (x && x.nome) || pessoaLogin(login), foto: x && x.foto_url};
}
const COR_SUP = ["var(--dado-1)", "var(--dado-2)", "var(--dado-3)", "var(--dado-4)", "var(--dado-5)"];
function avatarSup(i){ const n = i.nome || "?", ini = n.split(" ").filter(Boolean).map(p => p[0]).slice(0, 2).join("").toUpperCase();
  let h = 0; for(const c of i.login) h = (h * 31 + c.charCodeAt(0)) >>> 0; const cor = COR_SUP[h % COR_SUP.length];
  return i.foto ? '<img class="ce-foto" src="' + esc(i.foto) + '" alt="" title="Suporte: ' + esc(n) + '">' : '<span class="ce-foto ini" style="background:' + cor + '" title="Suporte: ' + esc(n) + '">' + esc(ini) + '</span>'; }
/* plataforma do evento: Wainer Play (Hotmart ou turmas WPLAY) ou Moodle; o logo vai no lugar da foto do suporte */
const CAL_PLAT = {wplay: {img: "img/wainerplay.png", nome: "Wainer Play (Hotmart)"}, moodle: {img: "img/moodle.png", nome: "Moodle"}};
function plataforma(e){
  const tur = [e.IDTurma].concat(String(e.IDTurmasVinculadas || "").split(/[,;]\s*/)).join(" ");
  if(/hotmart/i.test(e.Modalidade || "") || e.IDCurso === "WPLAY" || /\bWPLAY/i.test(tur)) return CAL_PLAT.wplay;
  if(/moodle/i.test(e.Modalidade || "")) return CAL_PLAT.moodle;
  return null;
}
const turmasEv = e => [...new Set([e.IDTurma].concat(String(e.IDTurmasVinculadas || "").split(/[,;]\s*/)).map(limpa).filter(Boolean))];
function rotuloTurmas(e){ const ts = turmasEv(e);
  if(!ts.length) return e.IDCurso ? cursoNome(e.IDCurso) : "";
  if(ts.length === 1) return cursoTurma(ts[0], e.IDCurso);
  const c = e.IDCurso ? cursoNome(e.IDCurso) : ""; return [c, ts.map(t => { const n = turmaNome(t); return c && String(n).toLowerCase().startsWith(String(c).toLowerCase()) ? String(n).slice(c.length).replace(/^[\s·\-–]+/, "") || n : n; }).join(", ")].filter(Boolean).join(" · "); }
const naoPadrao = st => limpa(st) && !/^planejad/i.test(limpa(st)); // situação só aparece quando foge do normal (Concluído, Cancelado…)
const logoPlat = (pl, cls) => '<img class="ce-foto plat' + (cls ? ' ' + cls : '') + '" src="' + pl.img + '" alt="' + esc(pl.nome) + '" title="' + esc(pl.nome) + '">';
const profs = e => limpa(e.Professor).split(/\s*(?:,|;|\be\b|\/)\s*/i).map(limpa).filter(x => x.length > 2);
const okVal = v => /^(ok|sim|feito|feita|conclu|true|verdadeiro|enviad|realizad|pront)/i.test(String(v || "").trim());
const naoSeAplica = v => { const t = String(v || "").trim(); return !t || t === "-" || /^n\/?a$|não se aplica/i.test(t); };
const nomeCheck = (e, k, n) => k === "Links/ProgMoodle" && plataforma(e) === CAL_PLAT.wplay ? "Programar na Hotmart" : n;
function checklist(e){ return CAL_CHECK.filter(([k]) => !naoSeAplica(e[k])).map(([k, n]) => [nomeCheck(e, k, n), okVal(e[k])]); }
function iniciaisProf(nome){ const p = limpa(nome).split(" ").filter(x => x.length > 2 || /^[A-ZÁ-Ú]/.test(x)); return ((p[0] || "?")[0] + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase(); }
function corDia(d){ const n = Math.round((d - hoje) / 864e5); if(n < 0) return ["var(--texto-suave)", "passado"]; if(n === 0) return ["var(--marca)", "hoje"]; if(n <= 7) return ["var(--atencao-texto)", n === 1 ? "amanhã" : "em " + n + " dias"]; return ["var(--texto-suave)", "em " + n + " dias"]; }

/* conflitos: mesmo professor no mesmo dia com horários que se cruzam (ou duas atividades de dia inteiro do mesmo tipo),
   e a mesma turma com dois eventos ao vivo no mesmo horário */
function marcarConflitos(evs){
  const porDia = {}; evs.forEach(e => { const d = dataBR(e.DataEvento); if(d) (porDia[d.toDateString()] = porDia[d.toDateString()] || []).push(e); });
  const conf = new Map();
  const cruza = (a, b) => { const ia = diaInteiro(a), ib = diaInteiro(b);
    if(ia && ib) return limpa(a.TipoEvento).toLowerCase() === limpa(b.TipoEvento).toLowerCase();
    if(ia || ib) return false;
    const a1 = minutos(a.HoraInicio), a2 = minutos(a.HoraFim) ?? a1 + 60, b1 = minutos(b.HoraInicio), b2 = minutos(b.HoraFim) ?? b1 + 60;
    return a1 < b2 && b1 < a2; };
  Object.values(porDia).forEach(l => { for(let i = 0; i < l.length; i++) for(let j = i + 1; j < l.length; j++){
    const a = l[i], b = l[j]; if(!cruza(a, b)) continue;
    if(norm(limpa(a.TituloEvento)) === norm(limpa(b.TituloEvento)) && hm(a.HoraInicio) === hm(b.HoraInicio)) continue; // mesma sessão para turmas juntas
    const pa = profs(a).map(norm), pb = profs(b).map(norm), prof = pa.find(x => pb.includes(x));
    const turma = a.IDTurma && a.IDTurma === b.IDTurma && !diaInteiro(a);
    if(prof || turma){ const m = prof ? "mesmo professor (" + profs(a).find(x => norm(x) === prof) + ")" : "mesma turma no mesmo horário";
      [[a, b], [b, a]].forEach(([x, y]) => { const l2 = conf.get(x.IDEvento) || []; l2.push({com: y, motivo: m}); conf.set(x.IDEvento, l2); }); }
  } });
  return conf;
}

function cardEvento(e, conf, corD){
  const [c, s] = calTipo(e), ck = checklist(e), feitos = ck.filter(x => x[1]).length, cf = conf.get(e.IDEvento);
  const d = dataBR(e.DataEvento), quando = diaInteiro(e) ? "Dia inteiro" : [hm(e.HoraInicio), hm(e.HoraFim)].filter(Boolean).join(" – ");
  const plat = plataforma(e), sups = suportes(e).map(infoSuporte), plantao = [hm(e.PlantaoInicio), hm(e.PlantaoFim)].filter(Boolean).join(" às ");
  const pr = profs(e), zoom = /^https?:/.test(e.LinkZoom || "") ? e.LinkZoom : "", tur = rotuloTurmas(e);
  // só o que se aplica: suporte e plantão quando existem; modalidade quando não há logo; situação quando não é "Planejado"
  const l2 = [sups.length ? "👤 " + sups.map(x => x.nome).join(", ") : "", plantao ? "Plantão " + plantao : "", !plat && limpa(e.Modalidade) ? limpa(e.Modalidade) : ""].filter(Boolean);
  const fotos = (plat ? logoPlat(plat) : '') + sups.map(avatarSup).join("");
  const pend = ck.filter(x => !x[1]);
  return '<article class="ce' + (/cancel/i.test(e.StatusEvento || "") ? ' cancelado' : '') + '" style="--c:' + c + ';--s:' + s + ';--d:' + corD + '" data-ev="' + esc(e.IDEvento) + '" tabindex="0">'
    + '<div class="ce-top">' + (fotos ? '<span class="ce-sups">' + fotos + '</span>' : '')
    + '<div><div class="ce-l1"><span class="ce-tipo">' + esc(limpa(e.TipoEvento) || "Evento") + '</span>' + (quando ? '<b>' + esc(quando) + '</b>' : '') + (naoPadrao(e.StatusEvento) ? '<span class="ce-st2">' + esc(limpa(e.StatusEvento)) + '</span>' : '') + '</div>'
    + (l2.length ? '<div class="ce-l2">' + esc(l2.join(" · ")) + '</div>' : '') + '</div></div>'
    + '<h3>' + esc(limpa(e.TituloEvento) || limpa(e.TipoEvento) || "Evento") + '</h3>'
    + (cf ? '<div class="ce-conf" title="' + esc(cf.map(x => limpa(x.com.TituloEvento) + " (" + x.motivo + ")").join("\n")) + '">⚠️ Conflito de agenda · ' + esc(cf[0].motivo) + (cf.length > 1 ? ' e mais ' + (cf.length - 1) : '') + '</div>' : '')
    + (tur || pr.length ? '<p class="ce-sub">' + esc(tur) + (pr.length ? (tur ? ' · ' : '') + '🎓 ' + esc(pr.join(", ")) : '') + '</p>' : '')
    + (ck.length ? '<div class="ce-ck">' + (pend.length ? '<b>' + feitos + '/' + ck.length + ' prontos</b>' + pend.map(([n]) => '<span class="pend">• ' + esc(n) + '</span>').join("") : '<span class="ok">✓ Preparo completo</span>') + '</div>' : '')
    + (zoom ? '<div class="ce-pe"><a class="ce-zoom" data-nao-abre="1" href="' + esc(zoom) + '" target="_blank" rel="noopener">Entrar no Zoom ↗</a></div>' : '')
    + '</article>';
}

async function telaCalendario(m){
  const cal = await aba("CALENDARIO_GERAL");
  const conf = marcarConflitos(cal);
  const em7 = new Date(hoje); em7.setDate(em7.getDate() + 7);
  // filtros
  await Promise.all([carregarFotos(), calEdInit()]);
  // filtros em cascata: cada lista mostra só o que existe com os outros filtros escolhidos (ex.: escolheu o curso, aparecem só as turmas, professores e tipos dele)
  const turmasDe = e => [e.IDTurma].concat(String(e.IDTurmasVinculadas || "").split(/[,;]\s*/)).filter(Boolean);
  const FAC = {curso: e => [e.IDCurso], turma: turmasDe, tipoev: e => [limpa(e.TipoEvento)], prof: profs, sup: e => suportes(e).map(l => infoSuporte(l).nome)};
  const op = facetas(cal.filter(e => dataBR(e.DataEvento)), FAC);
  const pessoas = op.prof, listaSup = op.sup;
  const base = cal.filter(e => dataBR(e.DataEvento) && facetaOk(e, FAC) && busca(e, st.q));
  const fut = base.filter(e => dataBR(e.DataEvento) >= hoje);
  const pend = e => checklist(e).some(x => !x[1]);
  const k = {hoje: fut.filter(e => dataBR(e.DataEvento).getTime() === hoje.getTime()), semana: fut.filter(e => dataBR(e.DataEvento) <= em7),
    pend: fut.filter(e => dataBR(e.DataEvento) <= em7 && pend(e)), conf: fut.filter(e => conf.has(e.IDEvento)), lives: fut.filter(e => /live/i.test(e.TipoEvento || "") && dataBR(e.DataEvento) <= em7)};
  m.innerHTML += kpis([{n: "Hoje", v: k.hoje.length, filtro: "hoje"}, {n: "Próximos 7 dias", v: k.semana.length, filtro: "semana"}, {n: "Lives nos 7 dias", v: k.lives.length, filtro: "lives"},
    {n: "Preparo pendente (7 dias)", v: k.pend.length, filtro: "pend", tom: k.pend.length ? "atencao" : "ok"}, {n: "Conflitos de agenda", v: k.conf.length, filtro: "conf", tom: k.conf.length ? "mau" : "ok"}]);
  // período: mês escolhido na lateral, ou "próximos" (a partir de hoje)
  const mesSel = st.calmes || "prox";
  let lista;
  if(st.filtro && k[st.filtro]) lista = k[st.filtro];
  else if(mesSel === "prox") lista = fut;
  else { const [a, mm] = mesSel.split("-").map(Number); lista = base.filter(e => { const d = dataBR(e.DataEvento); return d.getFullYear() === a && d.getMonth() === mm; }); }
  lista = lista.slice().sort((a, b) => dataBR(a.DataEvento) - dataBR(b.DataEvento) || (diaInteiro(b) - diaInteiro(a)) || String(hm(a.HoraInicio)).localeCompare(hm(b.HoraInicio)));
  const limite = st.callim || 40; // dias mostrados
  const grupos = []; lista.forEach(e => { const key = dataBR(e.DataEvento).toDateString(); const g = grupos[grupos.length - 1]; if(g && g.k === key) g.l.push(e); else grupos.push({k: key, d: dataBR(e.DataEvento), l: [e]}); });
  // lateral de meses
  const contaMes = {}; base.forEach(e => { const d = dataBR(e.DataEvento); const kk = d.getFullYear() + "-" + d.getMonth(); contaMes[kk] = (contaMes[kk] || 0) + 1; });
  const meses = []; for(let i = -3; i <= 14; i++){ const d = new Date(hoje.getFullYear(), hoje.getMonth() + i, 1); const kk = d.getFullYear() + "-" + d.getMonth(); if(contaMes[kk] || i >= 0 && i <= 6) meses.push([kk, d, contaMes[kk] || 0]); }
  let anoAnt = null;
  const rail = '<nav class="cr-rail"><button type="button" data-calmes="prox" aria-pressed="' + (mesSel === "prox" && !st.filtro) + '">Próximos eventos <b>' + fut.length + '</b></button>'
    + meses.map(([kk, d, n]) => { const ano = d.getFullYear(), sep = ano !== anoAnt ? '<span class="cr-ano">' + ano + '</span>' : ''; anoAnt = ano;
      return sep + '<button type="button" data-calmes="' + kk + '" aria-pressed="' + (mesSel === kk && !st.filtro) + '"' + (d.getFullYear() === hoje.getFullYear() && d.getMonth() === hoje.getMonth() ? ' class="atual"' : '') + '>' + (s => s[0].toUpperCase() + s.slice(1))(d.toLocaleDateString("pt-BR", {month: "long"})) + (n ? ' <b>' + n + '</b>' : '') + '</button>'; }).join("") + '</nav>';
  const filtros = '<div class="bar"><input type="search" id="q" placeholder="Buscar evento, disciplina, professor" value="' + esc(st.q) + '">'
    + selecao("curso", "Curso", op.curso, st.f.curso) + selecao("turma", "Turma", op.turma, st.f.turma)
    + selecao("tipoev", "Tipo", op.tipoev, st.f.tipoev) + selecao("prof", "Professor", pessoas, st.f.prof) + selecao("sup", "Suporte", listaSup, st.f.sup) + calBotoes() + '</div>'
    + '<div class="cr-leg">' + Object.values(CAL_FAM).map(([n, c]) => '<span><i style="background:' + c + '"></i>' + esc(n) + '</span>').join("") + '</div>';
  let corpo = '';
  if(!grupos.length) corpo = '<div class="vazio-grande"><b>Nenhum evento nesse período.</b>Troque o mês na lateral ou limpe os filtros.</div>';
  grupos.slice(0, limite).forEach(g => { const [cd, rel] = corDia(g.d);
    corpo += '<section class="cr-dia" style="--d:' + cd + '"><h2><i></i>' + esc(g.d.toLocaleDateString("pt-BR")) + ' <span>' + esc(DIAS_SEM[g.d.getDay()]) + ' · ' + esc(rel) + ' · ' + g.l.length + (g.l.length === 1 ? ' evento' : ' eventos') + '</span></h2><div class="cr-cards">'
      + g.l.map(e => cardEvento(e, conf, cd)).join("") + '</div></section>'; });
  if(grupos.length > limite) corpo += '<button class="btn" type="button" data-calmais="1" style="margin:6px auto 0;display:block">Mostrar mais dias (' + (grupos.length - limite) + ')</button>';
  LISTA = lista; ABRIR = null;
  m.innerHTML += filtros + '<div class="cr">' + rail + '<div class="cr-main">' + corpo + '</div></div>';
}
TELAS.calendario = telaCalendario;

document.addEventListener("click", e => {
  const b = e.target.closest("[data-calmes]"); if(b){ st.calmes = b.dataset.calmes; st.filtro = null; st.callim = 40; render(true); window.scrollTo({top: 0, behavior: "smooth"}); return; }
  if(e.target.closest("[data-calmais]")){ st.callim = (st.callim || 40) + 40; render(true); }
});
document.addEventListener("keydown", e => { const c = e.target.closest && e.target.closest("article.ce"); if(c && (e.key === "Enter" || e.key === " ")){ e.preventDefault(); c.click(); } });

/* ---------- Detalhes do evento (abre ao clicar num evento em "Por dia" ou "Mês inteiro") ----------
   Abre num painel à direita (dialog#dlg com a classe "lado"): no topo, ícones de anterior/próximo, editar e fechar;
   depois título, Quando / Professor / Suporte / Onde (com o Zoom), alertas, preparo, tarefas da equipe, informações e logística. */
let CONF_CACHE = null;
const statusTxt = v => { const t = limpa(v); return naoSeAplica(t) ? "Não se aplica" : okVal(t) ? "OK" : t || "Pendente"; };
async function fichaEvento(e){
  const [, tarefas] = await Promise.all([carregarFotos(), aba("EVENTO_TAREFAS").catch(() => []), calEdInit()]);
  if(!CONF_CACHE) CONF_CACHE = marcarConflitos(D["aba:CALENDARIO_GERAL"] || []);
  const [c, s] = calTipo(e), d = dataBR(e.DataEvento), cf = CONF_CACHE.get(e.IDEvento);
  const quando = diaInteiro(e) ? "Dia inteiro" : [hm(e.HoraInicio), hm(e.HoraFim)].filter(Boolean).join(" – ") || "Horário a definir";
  const plat = plataforma(e), sups = suportes(e).map(infoSuporte), plantao = [hm(e.PlantaoInicio), hm(e.PlantaoFim)].filter(Boolean).join(" às ");
  const pr = profs(e), zoom = /^https?:/.test(e.LinkZoom || "") ? e.LinkZoom : "";
  // ID da reunião tirado do link do Zoom (…/j/84401418611), para digitar no app quando o Zoom pedir (chamado #1)
  const zid = (n => n ? (n.length === 11 ? n.replace(/(\d{3})(\d{4})(\d{4})/, "$1 $2 $3") : n.replace(/(\d{3})(\d{3})(\d+)/, "$1 $2 $3")) : "")((zoom.match(/\/j\/(\d{9,11})(?!\d)/) || [])[1]);
  const turmas = turmasEv(e);
  const rel = d ? corDia(d) : ["var(--texto-suave)", ""];
  const chip = (txt, cls) => '<span class="evf-st ' + cls + '">' + esc(txt) + '</span>';
  const pessoa = i => '<span class="evf-pes">' + avatarSup(i) + '<span>' + esc(i.nome) + '</span></span>';

  // preparo (os 6 controles do calendário)
  const ck = CAL_CHECK.map(([k, n]) => { const v = e[k], na = naoSeAplica(v), ok = !na && okVal(v); return {n: nomeCheck(e, k, n), na, ok, txt: statusTxt(v)}; });
  const ativos = ck.filter(x => !x.na), feitos = ativos.filter(x => x.ok).length, pct = ativos.length ? Math.round(feitos / ativos.length * 100) : 0;
  // tarefas distribuídas para a equipe
  const tf = tarefas.filter(t => t.IDEvento === e.IDEvento).sort((a, b) => String(a.Prazo || "9").localeCompare(String(b.Prazo || "9")));
  const linhaTarefa = t => { const pz = dataBR(t.Prazo), ok = okVal(t.Status), atras = !ok && pz && pz < hoje, hj = !ok && pz && pz.getTime() === hoje.getTime();
    const st2 = ok ? chip("OK", "ok") : atras ? chip("Atrasada", "mau") : hj ? chip("Vence hoje", "pend") : chip(limpa(t.Status) || "Pendente", "pend");
    return '<li class="' + (ok ? 'feita' : '') + '"><div class="evf-tf"><b>' + esc(limpa(t.Tarefa)) + '</b><small>' + (pz ? 'Prazo ' + esc(fd(pz)) + (t.HorarioLimite ? ' até ' + esc(hm(t.HorarioLimite)) : '') : 'Sem prazo')
      + (ok && t.DataConclusao ? ' · concluída em ' + esc(String(t.DataConclusao).slice(0, 10)) : '') + (t.Observacoes ? ' · ' + esc(limpa(t.Observacoes)) : '') + '</small></div>'
      + (t.IDEquipe ? pessoa(infoSuporte(String(t.IDEquipe).trim().toLowerCase())) : '<span class="hint">Sem responsável</span>') + st2 + calAcaoTarefa(t) + '</li>'; };
  // navegação entre eventos da lista aberta
  const nav = (LISTA || []).filter(x => x.IDEvento && dataBR(x.DataEvento)).slice().sort((a, b) => dataBR(a.DataEvento) - dataBR(b.DataEvento) || String(hm(a.HoraInicio)).localeCompare(hm(b.HoraInicio)));
  const pos = nav.findIndex(x => x.IDEvento === e.IDEvento), ant = pos > 0 ? nav[pos - 1] : null, prox = pos >= 0 && pos < nav.length - 1 ? nav[pos + 1] : null;
  // informações extras
  const info2 = [["Informações gerais", e.InformacoesGerais], ["Motivo da revisão", e.MotivoRevisao]].filter(([, v]) => limpa(v));
  const logi = [["Hotel", e.Hotel], ["Voos", e.StatusVoos], ["Hospedagem", e.StatusHospedagem], ["Equipamentos", e.Equipamentos]].filter(([, v]) => limpa(v) && !naoSeAplica(v));
  const cel = (rot, val, html) => val ? '<div><dt>' + esc(rot) + '</dt><dd>' + (html ? val : esc(val)) + '</dd></div>' : '';

  // painel à direita: ícones no topo (anterior/próximo, editar, fechar) e as informações por assunto
  const svgX = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const svgSeta = d => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="' + (d < 0 ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6') + '"/></svg>';
  const ib = (attrs, svg, rot, off) => '<button type="button" class="evf-ib" ' + attrs + ' title="' + esc(rot) + '" aria-label="' + esc(rot) + '"' + (off ? ' disabled' : '') + '>' + svg + '</button>';
  const linha = (ic, rot, corpo, img) => '<div class="evf-li"><span class="evf-lic' + (img ? ' img' : '') + '">' + (img || P.icon(ic)) + '</span><div><small>' + esc(rot) + '</small>' + corpo + '</div></div>';
  const dataLonga = d ? d.toLocaleDateString("pt-BR", {weekday: "long", day: "numeric", month: "long", year: "numeric"}) : "Data a definir";
  const edita = typeof CALED !== "undefined" && CALED.edita;
  const tfFeitas = tf.filter(t => okVal(t.Status)).length;

  const topo = '<div class="evf-topo">'
    + (nav.length > 1 && pos >= 0 ? ib(ant ? 'data-ev="' + esc(ant.IDEvento) + '"' : '', svgSeta(-1), "Evento anterior", !ant) + ib(prox ? 'data-ev="' + esc(prox.IDEvento) + '"' : '', svgSeta(1), "Próximo evento", !prox) + '<span class="evf-pos">' + (pos + 1) + ' de ' + nav.length + '</span>' : '')
    + '<span class="esp"></span>'
    + (edita ? ib('data-cal-editar="' + esc(e.IDEvento) + '"', P.icon("edit"), "Editar evento") : '')
    + ib('data-fechar="1"', svgX, "Fechar") + '</div>';

  const cab = '<header class="evf-cab"><div class="evf-tit"><div class="evf-tags"><span class="ce-tipo">' + esc(limpa(e.TipoEvento) || "Evento") + '</span>'
    + (rel[1] ? '<span class="evf-rel">' + esc(rel[1]) + '</span>' : '') + (naoPadrao(e.StatusEvento) ? '<span class="evf-sit">' + esc(limpa(e.StatusEvento)) + '</span>' : '') + '</div>'
    + '<h2>' + esc(limpa(e.TituloEvento) || limpa(e.TipoEvento) || "Evento") + '</h2>'
    + (turmas.length || e.IDCurso ? '<p class="evf-sub">' + (turmas.length ? turmas.map(t => '<button type="button" class="evf-turma" data-turma="' + esc(t) + '" title="Abrir a análise da turma">' + esc(cursoTurma(t, e.IDCurso)) + '</button>').join("") : esc(cursoNome(e.IDCurso))) + '</p>' : '') + '</div></header>';

  const info = '<div class="evf-info">'
    + linha("cal", "Quando", '<b>' + esc(dataLonga) + '</b><span>' + esc(quando) + (plantao ? ' · plantão ' + esc(plantao) : '') + '</span>')
    + (pr.length ? linha("user", pr.length > 1 ? "Professores" : "Professor", '<b>' + esc(pr.join(", ")) + '</b>') : '')
    + (sups.length ? linha("users", "Suporte", '<span class="evf-pess">' + sups.map(pessoa).join("") + '</span>') : '')
    + (zoom || limpa(e.Modalidade) || plat ? linha("link", "Onde", '<b>' + esc(plat ? plat.nome : limpa(e.Modalidade) || "Online") + '</b>'
        + (zoom ? '<div class="evf-acoes"><a class="btn primary sm" href="' + esc(zoom) + '" target="_blank" rel="noopener" data-nao-abre="1">Entrar ↗</a><button type="button" class="btn sm" data-copiar="' + esc(zoom) + '" data-nao-abre="1">Copiar link</button>'
          + (zid ? '<button type="button" class="btn sm" data-copiar="' + esc(zid.replace(/ /g, "")) + '" data-nao-abre="1" title="Copiar o ID da reunião">ID ' + esc(zid) + '</button>' : '') + '</div>' : ''), plat ? '<img src="' + plat.img + '" alt="">' : '') : '')
    + '</div>';

  const alertas = (cf ? '<div class="evf-alerta">⚠️ <div><b>Conflito de agenda</b>' + cf.map(x => '<button type="button" data-ev="' + esc(x.com.IDEvento) + '">' + esc(limpa(x.com.TituloEvento) || "Evento") + ' · ' + esc(diaInteiro(x.com) ? "dia inteiro" : hm(x.com.HoraInicio)) + ' <small>(' + esc(x.motivo) + ')</small></button>').join("") + '</div></div>' : '')
    + (/^sim|true/i.test(e.RevisarMapeamento || "") ? '<div class="evf-alerta suave">🔎 <div><b>Evento marcado para revisão no CORA</b>' + (e.MotivoRevisao ? esc(limpa(e.MotivoRevisao)) : '') + '</div></div>' : '');

  // preparo: só os itens que se aplicam a este evento
  const preparo = !ativos.length ? '' : '<section class="evf-sec"><h3>Preparo <span>' + feitos + ' de ' + ativos.length + ' prontos</span></h3>'
    + '<div class="evf-barra"><i style="width:' + pct + '%"></i></div>'
    + '<ul class="evf-ck">' + ativos.map(x => '<li class="' + (x.na ? 'na' : x.ok ? 'ok' : 'pend') + '"><span class="evf-ic">' + (x.na ? '–' : x.ok ? '✓' : '!') + '</span><b>' + esc(x.n) + '</b>' + chip(x.txt, x.na ? 'na' : x.ok ? 'ok' : 'pend') + '</li>').join("") + '</ul></section>';

  // tarefas: aparecem quando existem, ou para quem edita quando o tipo de evento tem regras
  const temRegras = edita && (CALED.tipos || []).some(t => norm(t.TipoEvento) === norm(e.TipoEvento) && String(t.RegrasPermitidas || "").trim());
  const tarefasSec = (tf.length || temRegras) ? '<section class="evf-sec"><h3>Tarefas da equipe <span>' + (tf.length ? tfFeitas + ' de ' + tf.length + ' concluídas' : 'nenhuma distribuída') + '</span>'
    + (edita ? '<button type="button" class="btn sm" data-cal-dist="' + esc(e.IDEvento) + '" title="Cria as tarefas que faltam, pelas regras do tipo de evento">Distribuir tarefas</button>' : '') + '</h3>'
    + (tf.length ? '<ul class="evf-tarefas">' + tf.map(linhaTarefa).join("") + '</ul>' : '<p class="hint" style="margin:0">As tarefas saem das regras em Calendário educacional › Configurações.</p>') + '</section>' : '';

  const infoTxt = info2.length ? '<section class="evf-sec"><h3>Informações</h3>' + info2.map(([k, v]) => '<div class="evf-txt"><b>' + esc(k) + '</b><p>' + esc(String(v).trim()) + '</p></div>').join("") + '</section>' : '';
  const logSec = logi.length ? '<section class="evf-sec"><h3>Logística</h3><dl class="evf-grid">' + logi.map(([k, v]) => cel(k, limpa(v))).join("") + '</dl></section>' : '';
  const resp = '';

  const dlg = $("dlg");
  if(!dlg._lado){ dlg._lado = true; dlg.addEventListener("close", () => dlg.classList.remove("lado")); }
  dlg.classList.add("lado");
  dlg.innerHTML = '<div class="dlg evf" style="--c:' + c + ';--s:' + s + ';--d:' + rel[0] + '">' + topo + cab + info + alertas + preparo + tarefasSec + infoTxt + logSec + resp + '</div>';
  if(!dlg.open) dlg.showModal();
  $("dlg").scrollTop = 0; const dd = $("dlg").querySelector(".dlg"); if(dd) dd.scrollTop = 0;
}
document.addEventListener("click", e => { const b = e.target.closest("[data-copiar]"); if(!b) return;
  navigator.clipboard.writeText(b.dataset.copiar).then(() => { const t = b.textContent; b.textContent = "Copiado ✓"; setTimeout(() => b.textContent = t, 1600); }).catch(() => {}); });
document.addEventListener("keydown", e => { if(!$("dlg") || !$("dlg").open || !$("dlg").querySelector(".evf")) return; if(/input|select|textarea/i.test(e.target.tagName)) return;
  if(e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  const bs = [...$("dlg").querySelectorAll(".evf-topo [data-ev], .evf-topo .evf-ib:disabled")].slice(0, 2); const alvo = e.key === "ArrowLeft" ? bs[0] : bs[1]; if(alvo && !alvo.disabled) alvo.click(); });

/* ---------- Agenda de um curso ou turma (ficha do curso e página da turma) ----------
   Mostra os eventos do calendário ligados ao curso (pelo curso, pela turma ou pelas turmas juntas), por mês.
   Próximos primeiro; os passados ficam recolhidos. Clicar abre o painel do evento. */
function eventosDoCurso(cal, idCurso, idsTurmas){
  const ts = new Set(idsTurmas || []);
  return cal.filter(e => dataBR(e.DataEvento) && (e.IDCurso === idCurso || ts.has(e.IDTurma) || turmasEv(e).some(t => ts.has(t))));
}
function eventosDaTurma(cal, idTurma){ return cal.filter(e => dataBR(e.DataEvento) && turmasEv(e).includes(idTurma)); }
function agendaLista(evs, op){
  op = op || {};
  const ord = evs.slice().sort((a, b) => dataBR(a.DataEvento) - dataBR(b.DataEvento) || String(hm(a.HoraInicio)).localeCompare(hm(b.HoraInicio)));
  const fut = ord.filter(e => dataBR(e.DataEvento) >= hoje), pas = ord.filter(e => dataBR(e.DataEvento) < hoje).reverse();
  const linha = e => { const d = dataBR(e.DataEvento), [c, s] = calTipo(e), pl = plataforma(e);
    const q = diaInteiro(e) ? "dia inteiro" : [hm(e.HoraInicio), hm(e.HoraFim)].filter(Boolean).join("–");
    const tur = op.semTurma ? "" : turmasEv(e).map(t => turmaNome(t)).join(", ");
    return '<button type="button" class="ag-li' + (/cancel/i.test(e.StatusEvento || "") ? ' cancelado' : '') + '" data-ev="' + esc(e.IDEvento) + '" style="--c:' + c + ';--s:' + s + '">'
      + '<span class="ag-d"><b>' + d.getDate() + '</b><small>' + esc(DIAS_SEM[d.getDay()].slice(0, 3)) + '</small></span>'
      + '<span class="ag-t"><span class="ag-tit">' + esc(limpa(e.TituloEvento) || limpa(e.TipoEvento) || "Evento") + '</span>'
      + '<small><span class="ce-tipo">' + esc(limpa(e.TipoEvento) || "Evento") + '</span>' + esc([q, tur, profs(e).join(", ")].filter(Boolean).join(" · ")) + '</small></span>'
      + (pl ? '<img class="ag-pl" src="' + pl.img + '" alt="' + esc(pl.nome) + '" title="' + esc(pl.nome) + '">' : '') + '</button>'; };
  const porMes = l => { let h = "", ult = ""; l.forEach(e => { const d = dataBR(e.DataEvento), k = d.toLocaleDateString("pt-BR", {month: "long", year: "numeric"});
    if(k !== ult){ h += '<h4 class="ag-mes">' + esc(k) + '</h4>'; ult = k; } h += linha(e); }); return h; };
  if(!ord.length) return '<p class="hint">Nenhum evento no calendário ainda.</p>';
  return '<div class="ag">' + (fut.length ? porMes(fut) : '<p class="hint">Nenhum evento futuro.</p>')
    + (pas.length ? '<details class="ag-pas"><summary>Eventos que já aconteceram (' + pas.length + ')</summary>' + porMes(pas) + '</details>' : '') + '</div>';
}
