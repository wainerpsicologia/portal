/* Calendário educacional: seção própria do setor Educacional (permissão educacional.calendario).
   Lê a aba CALENDARIO_GERAL do CORA (espelhada em cora_abas a cada 10 min). Só leitura.
   Visão "Por dia": eventos agrupados por data em cartões, com tipo, horário, suporte, plantão,
   professor, checklist de preparo e aviso de conflito de agenda. A visão "Mês" é a agenda em grade (telaAgenda). */
"use strict";
const CAL_TIPOS = { /* manual de cores: aulas em Verde Wainer, práticas neutras, avaliações em atenção, recuperação em crítico */
  "live": ["var(--marca)", "var(--marca-suave)"], "live inaugural": ["var(--marca)", "var(--marca-suave)"], "aula gravada": ["var(--marca)", "var(--marca-suave)"], "aula internacional": ["var(--marca)", "var(--marca-suave)"], "workshop": ["var(--marca)", "var(--marca-suave)"],
  "prática": ["var(--texto)", "var(--superficie-2)"], "prática online": ["var(--texto)", "var(--superficie-2)"], "prática presencial": ["var(--texto)", "var(--superficie-2)"], "supervisão": ["var(--texto)", "var(--superficie-2)"], "desenvolvimento terapêutico": ["var(--texto)", "var(--superficie-2)"],
  "avaliação": ["var(--atencao-texto)", "var(--atencao-suave)"], "trabalho de conclusão": ["var(--atencao-texto)", "var(--atencao-suave)"], "recuperação": ["var(--critico-texto)", "var(--critico-suave)"]
};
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
const profs = e => limpa(e.Professor).split(/\s*(?:,|;|\be\b|\/)\s*/i).map(limpa).filter(x => x.length > 2);
const okVal = v => /^(ok|sim|feito|feita|conclu|true|verdadeiro|enviad|realizad|pront)/i.test(String(v || "").trim());
const naoSeAplica = v => { const t = String(v || "").trim(); return !t || t === "-" || /^n\/?a$|não se aplica/i.test(t); };
function checklist(e){ return CAL_CHECK.filter(([k]) => !naoSeAplica(e[k])).map(([k, n]) => [n, okVal(e[k])]); }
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
  const sups = suportes(e).map(infoSuporte), sup = sups.map(x => x.nome).join(", ") || limpa(e.LoginResponsavel), plantao = [hm(e.PlantaoInicio), hm(e.PlantaoFim)].filter(Boolean).join(" às ");
  const pr = profs(e), zoom = /^https?:/.test(e.LinkZoom || "") ? e.LinkZoom : "";
  const turma = e.IDTurma ? turmaNome(e.IDTurma) : (e.IDTurmasVinculadas ? String(e.IDTurmasVinculadas).split(/[,;]\s*/).map(turmaNome).join(", ") : "");
  return '<article class="ce" style="--c:' + c + ';--s:' + s + ';--d:' + corD + '" data-ev="' + esc(e.IDEvento) + '" tabindex="0">'
    + '<div class="ce-top"><span class="ce-sups' + (sups.length ? '' : ' vazio') + '">' + (sups.length ? sups.map(avatarSup).join("") : '<span class="ce-foto nenhum" title="Sem suporte definido">?</span>') + '</span>'
    + '<div><div class="ce-l1"><span class="ce-tipo">' + esc(limpa(e.TipoEvento) || "Evento") + '</span><span>' + esc(d ? DIAS_SEM[d.getDay()] : "") + '</span><b>' + esc(quando || "Horário a definir") + '</b></div>'
    + '<div class="ce-l2">👤 Suporte: ' + esc(sup || "—") + (plantao ? ' · Plantão: ' + esc(plantao) : '') + (e.Modalidade ? ' · ' + esc(limpa(e.Modalidade)) : '') + '</div></div></div>'
    + '<h3>' + esc(limpa(e.TituloEvento) || limpa(e.TipoEvento) || "Evento") + '</h3>'
    + (cf ? '<div class="ce-conf" title="' + esc(cf.map(x => limpa(x.com.TituloEvento) + " (" + x.motivo + ")").join("\n")) + '">⚠️ Conflito de agenda · ' + esc(cf[0].motivo) + (cf.length > 1 ? ' e mais ' + (cf.length - 1) : '') + '</div>' : '')
    + '<p class="ce-sub">' + esc([cursoNome(e.IDCurso), turma].filter(Boolean).join(" · ")) + (pr.length ? ' · 🎓 ' + esc(pr.join(", ")) : '') + '</p>'
    + (ck.length ? '<div class="ce-ck"><b>' + feitos + '/' + ck.length + ' prontos</b>' + ck.map(([n, ok]) => '<span class="' + (ok ? 'ok' : 'pend') + '">' + (ok ? '✓' : '•') + ' ' + esc(n) + '</span>').join("") + '</div>' : '')
    + '<div class="ce-pe"><span class="ce-lk">Ver os detalhes</span>' + (zoom ? '<a class="ce-zoom" data-nao-abre="1" href="' + esc(zoom) + '" target="_blank" rel="noopener">Link do Zoom ↗</a>' : '')
    + (e.StatusEvento ? '<span class="ce-st">' + esc(limpa(e.StatusEvento)) + '</span>' : '') + '</div></article>';
}

async function telaCalendario(m){
  const cal = await aba("CALENDARIO_GERAL");
  const conf = marcarConflitos(cal);
  const em7 = new Date(hoje); em7.setDate(em7.getDate() + 7);
  // filtros
  const pessoas = [...new Set(cal.flatMap(profs))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  await carregarFotos();
  const listaSup = [...new Set(cal.flatMap(e => suportes(e).map(l => infoSuporte(l).nome)))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const base = cal.filter(e => dataBR(e.DataEvento) && (!st.f.curso || e.IDCurso === st.f.curso) && (!st.f.turma || e.IDTurma === st.f.turma || String(e.IDTurmasVinculadas || "").includes(st.f.turma))
    && (!st.f.tipoev || limpa(e.TipoEvento) === st.f.tipoev) && (!st.f.prof || profs(e).includes(st.f.prof)) && (!st.f.sup || suportes(e).some(l => infoSuporte(l).nome === st.f.sup)) && busca(e, st.q));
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
    + selecao("curso", "Curso", unicos(cal, "IDCurso"), st.f.curso) + selecao("turma", "Turma", unicos(cal, "IDTurma"), st.f.turma)
    + selecao("tipoev", "Tipo", [...new Set(cal.map(e => limpa(e.TipoEvento)).filter(Boolean))], st.f.tipoev) + selecao("prof", "Professor", pessoas, st.f.prof) + selecao("sup", "Suporte", listaSup, st.f.sup) + '</div>'
    + '<div class="cr-leg">' + Object.entries({"Live": "live", "Aula gravada": "aula gravada", "Avaliação": "avaliação", "Prática": "prática", "Supervisão": "supervisão", "Recuperação": "recuperação", "Desenv. terapêutico": "desenvolvimento terapêutico", "Workshop / internacional": "workshop"}).map(([n, t]) => '<span><i style="background:' + CAL_TIPOS[t][0] + '"></i>' + n + '</span>').join("") + '</div>';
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
