/* Clínica › Minha agenda: área do psicólogo (só psicólogos cadastrados e ativos, ligados ao login).
   Início do dia, agenda, meus pacientes, horários e vagas, repasses e Google Agenda.
   Quem tem Cadastros da clínica (ou acesso total) usa "Ver como" para ver exatamente o que cada psicólogo vê. */
(function(){
"use strict";
const CL = window.CL, sb = CL.sb, esc = CL.esc, $ = CL.$;

const ICS = {
  casa: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  pac: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
  hora: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  porta: '<path d="M4 21h16M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17"/><path d="M14 12h.01"/>',
  din: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
  google: '<path d="M21 12.2c0-.7-.1-1.3-.2-1.9H12v3.6h5a4.3 4.3 0 0 1-1.9 2.8v2.3h3A9 9 0 0 0 21 12.2z"/><path d="M12 21a8.9 8.9 0 0 0 6.1-2.2l-3-2.3a5.5 5.5 0 0 1-8.2-2.9H3.8v2.4A9 9 0 0 0 12 21z"/><path d="M6.9 13.6a5.4 5.4 0 0 1 0-3.4V7.8H3.8a9 9 0 0 0 0 8.2z"/><path d="M12 6.5c1.4 0 2.6.5 3.6 1.4l2.7-2.7A9 9 0 0 0 3.8 7.8l3.1 2.4A5.4 5.4 0 0 1 12 6.5z"/>',
  zap: '<path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.6A8.4 8.4 0 1 1 21 11.5z"/>',
  online: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-3v10l-6-3z"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  alerta: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  seta: '<path d="m9 18 6-6-6-6"/>',
  olho: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  sync: '<path d="M21 12a9 9 0 0 1-15.4 6.4L3 16"/><path d="M3 12a9 9 0 0 1 15.4-6.4L21 8"/><path d="M3 21v-5h5M21 3v5h-5"/>',
  cadeado: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  enviar: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
  grafico: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>'
};
const ic = k => '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICS[k] || "") + '</svg>';

const SUBS = [["", "Início", "casa"], ["agenda", "Agenda", "cal"], ["pacientes", "Meus pacientes", "pac"], ["horarios", "Horários e vagas", "hora"], ["repasses", "Meus repasses", "din"], ["google", "Google Agenda", "google"]];
CL.MINHA_SUBS = SUBS;

/* quem é o psicólogo desta área */
const podeVerComo = () => CL.pode.cad;
const psicologo = p => p && p.status === "Ativo" && p.tipo === "Psicólogo";
const ehMeu = () => CL.euPro && psicologo(CL.euPro);
function alvo(){
  if(podeVerComo()){
    let v = null; try{ v = sessionStorage.getItem("clin_ver_como"); }catch(_){}
    const p = v && CL.cad.pros.find(x => x.id === v && psicologo(x)); if(p) return p;
    if(ehMeu()) return CL.euPro;
    return CL.prosAtivos().find(psicologo) || null;
  }
  return ehMeu() ? CL.euPro : null;
}
CL.euMinha = alvo; // a grade da agenda usa o mesmo psicólogo

const hm = CL.hm, primeiro = n => { const p = String(n || "").trim().split(/\s+/)[0] || ""; return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase(); };
const quando = d => d === CL.hoje() ? "Hoje" : d === CL.addDias(CL.hoje(), 1) ? "Amanhã" : CL.DIAS[CL.dt(d).getDay()] + ", " + CL.fdc(d);
const horas = m => { m = Number(m || 0); const h = Math.floor(m / 60), r = m % 60; return h + "h" + (r ? String(r).padStart(2, "0") : ""); };
const VAGA = {"Sim": ["v", "ok", "Aceitando novos pacientes"], "Lista de espera": ["a", "hora", "Só lista de espera"], "Não": ["r", "cadeado", "Agenda fechada para novos"]};

function cabecalho(p, sub, prefs){
  const st = VAGA[(prefs && prefs.aceita_novos) || "Sim"];
  let h = '<div class="mc-cab"><div class="mc-av">' + esc(primeiro(p.nome).charAt(0) + (String(p.nome).trim().split(/\s+/).slice(-1)[0] || "").charAt(0).toUpperCase()) + '</div>'
    + '<div class="mc-tit"><h1>' + (sub ? esc(SUBS.find(s => s[0] === sub)[1]) : 'Olá, ' + esc(primeiro(p.nome))) + '</h1>'
    + '<p>' + (sub ? 'Minha agenda · ' + esc(CL.curto(p.nome)) : CL.DIAS[CL.dt(CL.hoje()).getDay()] + ', ' + CL.fd(CL.hoje()) + ' · ' + esc(p.especialidade || p.conselho || "Psicólogo")) + '</p></div>'
    + '<div class="mc-dir">'
    + (podeVerComo() ? '<label class="ver-como2" title="' + esc(CL.euPro && CL.euPro.id === p.id ? 'Esta é a sua área.' : 'Você está vendo a área de ' + CL.curto(p.nome) + ' exatamente como ' + (/a$/i.test(primeiro(p.nome)) ? 'ela' : 'ele') + ' vê ao entrar no CORA Wainer. Compromissos particulares do Google não aparecem para você.') + '">' + ic("olho") + '<span>Ver como</span><select id="mc-ver-como" class="sel">' + CL.opts(CL.prosAtivos().filter(psicologo).map(x => [x.id, x.nome]), p.id) + '</select></label>' : '')
    + '<a class="mc-vaga ' + st[0] + '" href="#minha/horarios" title="' + st[2] + '">' + ic(st[1]) + '<span>' + st[2] + '</span></a></div></div>';
  h += '<nav class="mc-abas">' + SUBS.map(([k, n, i]) => '<a href="#minha' + (k ? "/" + k : "") + '" aria-current="' + (k === sub ? "page" : "false") + '">' + ic(i) + '<span>' + n + '</span></a>').join("") + '</nav>';
  return h;
}

/* ---------- entrada ---------- */
CL.TELAS.minha = async (el, rota) => {
  const p = alvo();
  if(!p){
    el.innerHTML = '<h1>Minha agenda</h1><div class="empty">' + ic("cadeado") + '<p>Esta área é só para os psicólogos cadastrados na clínica.</p><p class="hint">Seu login (' + esc((CL.eu && CL.eu.email) || "") + ') não está ligado a um psicólogo ativo. Se você atende na clínica, peça para a recepção colocar este e-mail no seu cadastro em Cadastros e configurações › Profissionais.</p></div>';
    return;
  }
  const sub = SUBS.some(s => s[0] === rota.sub) ? rota.sub : "";
  if(sub === "agenda"){ const prefs = await carregarPrefs(p.id); el.innerHTML = cabecalho(p, sub, prefs) + '<div id="mc-ag"></div>'; return CL.telaAgenda($("mc-ag"), true); }
  return ({"": inicio, pacientes, horarios, repasses, google})[sub](el, p);
};
async function carregarPrefs(id){ const {data} = await sb.from("clin_profissional_prefs").select("*").eq("profissional_id", id).maybeSingle(); return data || {}; }

/* ---------- início ---------- */
async function inicio(el, p){
  const {data: v, error} = await sb.rpc("clin_minha_visao", {p_pro: p.id}); if(error) throw error;
  const k = v.k, prefs = v.prefs || {}, ocup = k.disp_min ? Math.round(100 * k.semana_min / k.disp_min) : null;
  let h = cabecalho(p, "", prefs);
  if(k.sem_registro) h += '<a class="mc-alerta" href="#minha/agenda">' + ic("alerta") + '<span><b>' + k.sem_registro + ' sessão(ões) passada(s) sem registro.</b> Marque se foram realizadas, falta ou desmarcadas: é isso que entra no seu repasse.</span>' + ic("seta") + '</a>';
  h += '<div class="mc-kpis">'
    + kpi("cal", k.hoje_sessoes, k.hoje_sessoes === 1 ? "sessão hoje" : "sessões hoje", k.hoje_sessoes ? k.hoje_pacientes + " paciente(s) · " + k.hoje_restantes + " pela frente" : "dia livre", "marca")
    + kpi("hora", k.semana_sessoes, "nesta semana", horas(k.semana_min) + (ocup !== null ? " de " + horas(k.disp_min) + " (" + ocup + "% da agenda)" : " agendadas") + (k.semana_a_confirmar ? " · " + k.semana_a_confirmar + " a confirmar" : ""))
    + kpi("pac", k.pacientes_ativos, "pacientes ativos", k.atendidos_90 + " atendidos em 90 dias" + (k.novos_mes ? " · " + k.novos_mes + " novo(s) no mês" : ""))
    + kpi("ok", k.presenca_90 === null ? "—" : k.presenca_90 + "%", "de presença", k.faltas_90 + " falta(s) sem aviso em 90 dias", k.presenca_90 !== null && k.presenca_90 < 85 ? "atencao" : "")
    + kpi("din", CL.R$(Number(v.repasse.a_receber) + Number(v.repasse.em_apuracao)), "de repasse a receber", v.repasse.ultimo_pago ? "último: " + CL.R$(v.repasse.ultimo_pago.valor) + " em " + CL.fdc(v.repasse.ultimo_pago.pago_em) : "nenhum repasse pago ainda", "", "#minha/repasses")
    + '</div>';
  // hoje
  const hoje = v.sessoes_hoje || [], prox = v.proximas || [];
  h += '<div class="mc-grade"><section class="mc-card"><header><h2>' + ic("cal") + 'Hoje</h2><a href="#minha/agenda">Abrir agenda ' + ic("seta") + '</a></header>'
    + (hoje.length ? '<ol class="mc-linha">' + hoje.map(s => linhaSessao(s, true)).join("") + '</ol>' : '<div class="vazio">Nenhum atendimento hoje.</div>') + '</section>'
    + '<section class="mc-card"><header><h2>' + ic("hora") + 'Próximos atendimentos</h2><small>30 dias</small></header>'
    + (prox.length ? grupos(prox) : '<div class="vazio">Nada marcado nos próximos 30 dias.</div>') + '</section></div>';
  // cartões de controle
  const g = v.google || {}, st = VAGA[prefs.aceita_novos || "Sim"];
  h += '<div class="mc-grade tres">'
    + '<section class="mc-card"><header><h2>' + ic("porta") + 'Novos pacientes</h2></header><div class="seg mc-seg">' + Object.keys(VAGA).map(x => '<button type="button" data-mc-vaga="' + esc(x) + '" aria-pressed="' + ((prefs.aceita_novos || "Sim") === x) + '">' + esc(x === "Sim" ? "Aceitando" : x === "Não" ? "Fechada" : x) + '</button>').join("") + '</div>'
    + '<p class="hint">' + esc(st[2]) + (prefs.vagas_semana ? ' · ' + prefs.vagas_semana + ' vaga(s) por semana' : '') + (prefs.agenda_aberta_ate ? ' · agenda aberta até ' + CL.fd(prefs.agenda_aberta_ate) : '') + '. A recepção vê isso na hora de marcar.</p><a class="btn small" href="#minha/horarios">Horários e vagas</a></section>'
    + '<section class="mc-card"><header><h2>' + ic("google") + 'Google Agenda</h2></header>' + (prefs.google_conectado ? '<p class="mc-st ok">' + ic("ok") + 'Conectada' + (g.ultima_sync ? ' · atualizada ' + dataHora(g.ultima_sync) : ' · aguardando a primeira leitura') + '</p><p class="hint">' + (g.eventos_30d || 0) + ' compromisso(s) do Google nos próximos 30 dias' + (prefs.google_enviar ? ' · ' + (g.enviadas || 0) + ' sessão(ões) enviadas ao Google' : '') + '.</p>' : '<p class="hint">Conecte para ver seus compromissos do Google junto com as sessões e não marcarem paciente em cima deles.</p>') + '<a class="btn small" href="#minha/google">' + (prefs.google_conectado ? "Ajustar" : "Conectar") + '</a></section>'
    + '<section class="mc-card"><header><h2>' + ic("hora") + 'Minha disponibilidade</h2></header><p class="hint">' + (k.disp_min ? horas(k.disp_min) + ' de atendimento por semana nos seus horários.' : 'Você ainda não marcou seus horários de atendimento.') + '</p><span class="acoes-l"><button type="button" class="btn small" data-pro-ficha="' + esc(p.id) + '" data-aba="horarios">Meus horários</button><button type="button" class="btn small" data-fechar-horario="' + esc(p.id) + '">Fechar um horário</button></span></section>'
    + '</div>';
  el.innerHTML = h;
}
const kpi = (i, v, n, d, tom, href) => '<' + (href ? 'a href="' + href + '"' : 'div') + ' class="mc-kpi' + (tom ? " " + tom : "") + '">' + ic(i) + '<b>' + v + '</b><span>' + esc(n) + '</span><small>' + esc(d || "") + '</small></' + (href ? 'a' : 'div') + '>';
const dataHora = s => { const d = new Date(s); return d.toLocaleDateString("pt-BR", {day: "2-digit", month: "2-digit"}) + " às " + d.toLocaleTimeString("pt-BR", {hour: "2-digit", minute: "2-digit"}); };
function linhaSessao(s, comZap){
  const local = s.modalidade === "Online" ? ic("online") + "online" : esc(s.sala || "presencial");
  const zap = comZap && s.fone ? '<a class="mc-zap" target="_blank" rel="noopener" href="https://wa.me/' + CL.tel(s.fone) + '" title="WhatsApp de ' + esc(primeiro(s.paciente)) + '">' + ic("zap") + '</a>' : '';
  return '<li><button type="button" class="mc-ses" data-sessao="' + esc(s.id) + '"><time>' + hm(s.inicio) + '<small>' + hm(s.fim) + '</small></time><span><b>' + esc(CL.curto(s.paciente)) + '</b><small>' + local + (s.servico ? ' · ' + esc(s.servico) : '') + '</small></span>' + CL.chip(s.status) + '</button>' + zap + '</li>';
}
function grupos(l){
  const por = {}; l.forEach(s => (por[s.data] = por[s.data] || []).push(s));
  return Object.keys(por).sort().map(d => '<div class="mc-dia"><h3>' + esc(quando(d)) + '<small>' + por[d].length + '</small></h3><ol class="mc-linha">' + por[d].map(s => linhaSessao(s, false)).join("") + '</ol></div>').join("");
}

/* ---------- meus pacientes ---------- */
const PF = {q: "", f: "ativos"};
async function pacientes(el, p){
  const {data, error} = await sb.rpc("clin_meus_pacientes", {p_pro: p.id}); if(error) throw error;
  const l = data || [], hoje = CL.hoje(), d45 = CL.addDias(hoje, -45);
  const filtros = [["ativos", "Ativos", x => x.status === "Ativo"], ["agenda", "Com sessão marcada", x => !!x.proxima], ["sumidos", "Sem sessão há 45+ dias", x => x.status === "Ativo" && !x.proxima && (!x.ultima || x.ultima < d45)], ["todos", "Todos", () => true]];
  const f = filtros.find(x => x[0] === PF.f) || filtros[0], q = CL.norm(PF.q);
  const vis = l.filter(f[2]).filter(x => !q || CL.norm(x.nome).includes(q) || String(x.id).toLowerCase().includes(q));
  let h = cabecalho(p, "pacientes", await carregarPrefs(p.id))
    + '<p class="hint">Pacientes que estão no seu nome no cadastro ou que já atenderam com você. Toque no paciente para ver os detalhes.</p>'
    + '<div class="bar"><input type="search" id="mc-pac-q" placeholder="Buscar paciente" value="' + esc(PF.q) + '"></div>'
    + '<div class="chips">' + filtros.map(([k, n, fn]) => '<button type="button" class="chip" data-mc-pf="' + k + '" aria-pressed="' + (k === f[0]) + '">' + n + ' <em>' + l.filter(fn).length + '</em></button>').join("") + '</div>'
    + (vis.length ? '<ul class="mc-pacs">' + vis.slice(0, 400).map(cartaoPac).join("") + '</ul>' + (vis.length > 400 ? '<p class="hint">Mostrando 400 de ' + vis.length + '. Use a busca.</p>' : '') : '<div class="vazio">Nenhum paciente neste filtro.</div>');
  el.innerHTML = h;
}
const iniciais = n => { const p = String(n || "?").trim().split(/\s+/); return ((p[0] || "?")[0] + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase(); };
function cartaoPac(x){
  const prox = x.proxima ? '<span class="mc-pc-prox">' + ic("cal") + esc(quando(x.proxima)) + (x.proxima_hora ? ' · ' + hm(x.proxima_hora) : '') + '</span>' : '';
  return '<li><button type="button" class="mc-pc" data-mc-pac="' + esc(x.id) + '"><span class="mc-pc-av' + (x.status === "Ativo" ? "" : " off") + '">' + esc(iniciais(x.nome)) + '</span>'
    + '<span class="mc-pc-t"><b>' + esc(x.nome) + '</b><small>' + esc([x.servico, x.referencia ? "" : "atendido por você"].filter(Boolean).join(" · ") || "—") + '</small>'
    + '<span class="mc-pc-m">' + (x.status !== "Ativo" ? '<span class="pill">' + esc(x.status || "—") + '</span>' : '') + prox
    + '<span>' + (x.ultima ? 'última ' + CL.fdc(x.ultima) + (x.ultima.slice(0, 4) !== CL.hoje().slice(0, 4) ? "/" + x.ultima.slice(2, 4) : "") : 'sem sessão realizada') + '</span>'
    + '<span>' + x.realizadas_12m + ' em 12m</span>' + (x.faltas_12m ? '<span class="mau-t">' + x.faltas_12m + ' falta(s)</span>' : '') + '</span></span>'
    + ic("seta") + '</button>' + (x.fone ? '<a class="mc-zap" target="_blank" rel="noopener" href="https://wa.me/' + CL.tel(x.fone) + '" title="WhatsApp" aria-label="WhatsApp de ' + esc(primeiro(x.nome)) + '">' + ic("zap") + '</a>' : '') + '</li>';
}
async function fichaPac(id){
  const p = alvo(); if(!p) return;
  CL.abrir('<p class="hint">Carregando…</p>');
  try{
    const [pa, ss] = await Promise.all([sb.from("clin_pacientes").select("id,nome,status,whatsapp,telefone,email,nascimento,responsavel,tel_responsavel,cadastro,cidade,uf,profissional_ref").eq("id", id).maybeSingle(),
      sb.from("clin_sessoes").select("id,data,inicio,fim,status,modalidade,servico_id,sala_id,confirmacao").eq("paciente_id", id).eq("profissional_id", p.id).order("data", {ascending: false}).order("inicio", {ascending: false}).limit(120)]);
    if(pa.error) throw pa.error; if(ss.error) throw ss.error;
    const x = pa.data || {nome: id}, l = ss.data || [], fone = x.whatsapp || x.telefone, hoje = CL.hoje();
    const idade = x.nascimento ? Math.floor((Date.now() - CL.dt(x.nascimento)) / 3.15576e10) : null;
    const cont = st => l.filter(s => s.status === st).length;
    const futuras = l.filter(s => s.data >= hoje && ["Agendado", "Confirmado"].includes(s.status)).reverse(), passadas = l.filter(s => !futuras.includes(s));
    const real = l.filter(s => s.status === "Realizado").map(s => s.data).sort();
    const linha = s => '<li><button type="button" class="mc-ses" data-sessao="' + esc(s.id) + '"><time>' + CL.fdc(s.data) + '<small>' + hm(s.inicio) + '</small></time><span><b>' + esc(CL.serv(s.servico_id).nome) + '</b><small>' + (s.modalidade === "Online" ? ic("online") + 'online' : esc(s.sala_id ? CL.sala(s.sala_id).nome : "presencial")) + ' · ' + esc(CL.DIAS[CL.dt(s.data).getDay()].toLowerCase()) + (s.data.slice(0, 4) !== hoje.slice(0, 4) ? ' · ' + s.data.slice(0, 4) : '') + '</small></span>' + CL.chip(s.status) + '</button></li>';
    const dado = (r, v) => v ? '<div><dt>' + r + '</dt><dd>' + v + '</dd></div>' : '';
    CL.abrir('<div class="pac-cab"><span class="pac-av">' + esc(iniciais(x.nome)) + '</span><div class="pac-tit"><h2>' + esc(x.nome) + '</h2><div class="pac-tags"><span class="pill' + (x.status === "Ativo" ? " v" : "") + '">' + esc(x.status || "—") + '</span>' + (idade !== null ? '<span class="pill">' + idade + ' anos</span>' : '') + (x.profissional_ref && x.profissional_ref !== p.id ? '<span class="pill">referência: ' + esc(CL.curto(CL.pro(x.profissional_ref).nome)) + '</span>' : '') + '</div></div></div>'
      + '<div class="pac-acoes">' + (fone ? '<a class="pac-acao" target="_blank" rel="noopener" href="https://wa.me/' + CL.tel(fone) + '">' + ic("zap") + '<span><b>WhatsApp</b><small>' + esc(fone) + '</small></span></a>' : '')
      + (x.email ? '<a class="pac-acao" href="mailto:' + esc(x.email) + '">' + CL.ic("mail") + '<span><b>E-mail</b><small>' + esc(x.email) + '</small></span></a>' : '')
      + (x.tel_responsavel ? '<a class="pac-acao" target="_blank" rel="noopener" href="https://wa.me/' + CL.tel(x.tel_responsavel) + '">' + ic("pac") + '<span><b>Responsável</b><small>' + esc((x.responsavel || "") + " · " + x.tel_responsavel) + '</small></span></a>' : '') + '</div>'
      + '<div class="mc-pk">' + [["Realizadas", cont("Realizado"), ""], ["Faltas sem aviso", cont("Falta sem aviso"), cont("Falta sem aviso") ? "mau-t" : ""], ["Faltas justificadas", cont("Falta justificada"), ""], ["Desmarcadas", cont("Desmarcado"), ""]].map(([n, v, c]) => '<div><b class="' + c + '">' + v + '</b><span>' + n + '</span></div>').join("") + '</div>'
      + '<dl class="mc-dl">' + dado("Nascimento", x.nascimento ? CL.fd(x.nascimento) : "") + dado("Cidade", esc([x.cidade, x.uf].filter(Boolean).join(" / "))) + dado("Primeira sessão com você", real.length ? CL.fd(real[0]) : "") + dado("Última realizada", real.length ? CL.fd(real[real.length - 1]) : "") + dado("Cadastro na clínica", x.cadastro ? CL.fd(x.cadastro) : "") + dado("Código", esc(x.id || id)) + '</dl>'
      + '<h3 class="sec2">' + ic("cal") + ' Próximas sessões</h3>' + (futuras.length ? '<ol class="mc-linha">' + futuras.map(linha).join("") + '</ol>' : '<div class="vazio">Nenhuma sessão marcada.</div>')
      + '<h3 class="sec2">' + ic("hora") + ' Histórico com você</h3>' + (passadas.length ? '<ol class="mc-linha">' + passadas.map(linha).join("") + '</ol>' : '<div class="vazio">Nenhuma sessão anterior.</div>')
      + '<div class="acoes">' + (CL.pode.verPaciente ? '<button type="button" class="btn" data-mc-ficha-completa="' + esc(x.id || id) + '">Ficha completa do paciente</button>' : '') + '<button type="button" class="btn ghost" data-fechar>Fechar</button></div>');
  }catch(err){ CL.abrir('<h2>Não consegui abrir o paciente</h2><p class="hint">' + esc(CL.erro(err)) + '</p><div class="acoes"><button type="button" class="btn ghost" data-fechar>Fechar</button></div>'); }
}

/* ---------- horários e vagas ---------- */
async function horarios(el, p){
  const [prefs, dR, bR] = await Promise.all([carregarPrefs(p.id), sb.from("clin_disponibilidade").select("*").eq("profissional_id", p.id).eq("ativa", true).order("dia_semana").order("inicio"),
    sb.from("clin_bloqueios").select("*").eq("tipo", "Profissional").eq("profissional_id", p.id).gte("data_fim", CL.hoje()).order("data_ini").limit(30)]);
  const disp = dR.data || [], bl = bR.data || [], tot = disp.reduce((a, x) => a + CL.min(x.fim) - CL.min(x.inicio), 0);
  const an = prefs.aceita_novos || "Sim";
  let h = cabecalho(p, "horarios", prefs)
    + '<div class="mc-grade"><section class="mc-card"><header><h2>' + ic("porta") + 'Novos pacientes</h2></header>'
    + '<form id="mc-vagas" class="mc-form"><div class="seg mc-seg">' + Object.keys(VAGA).map(x => '<button type="button" data-mc-vaga-f="' + esc(x) + '" aria-pressed="' + (an === x) + '">' + ic(VAGA[x][1]) + esc(x === "Sim" ? "Aceitando" : x === "Não" ? "Fechada para novos" : x) + '</button>').join("") + '</div><input type="hidden" name="aceita_novos" value="' + esc(an) + '">'
    + CL.campo("Vagas por semana para novos", '<input name="vagas_semana" type="number" min="0" max="60" value="' + esc(prefs.vagas_semana == null ? "" : prefs.vagas_semana) + '" placeholder="sem limite">')
    + CL.campo("Agenda aberta até", '<input name="agenda_aberta_ate" type="date" value="' + esc(prefs.agenda_aberta_ate || "") + '">')
    + CL.campo("Público que atende", '<input name="publico" value="' + esc(prefs.publico || "") + '" placeholder="ex.: adultos e adolescentes, casais">', true)
    + CL.campo("Recado para a recepção", '<textarea name="obs_novos" rows="2" placeholder="ex.: só presencial às quintas; prefiro casos de ansiedade">' + esc(prefs.obs_novos || "") + '</textarea>', true)
    + '<div class="acoes"><button class="btn primary" type="submit">Salvar</button><span class="hint">"Agenda aberta até": depois dessa data a recepção vê que você não quer sessões novas marcadas.</span></div></form></section>'
    + '<section class="mc-card"><header><h2>' + ic("hora") + 'Horários de atendimento</h2><small>' + horas(tot) + ' por semana</small></header>'
    + (disp.length ? '<ul class="mc-disp">' + [1, 2, 3, 4, 5, 6, 0].map(d => { const x = disp.filter(y => Number(y.dia_semana) === d); return x.length ? '<li><b>' + CL.DIAS[d] + '</b><span>' + x.map(y => hm(y.inicio) + "–" + hm(y.fim) + (y.modalidade && y.modalidade !== "Ambos" ? " (" + esc(y.modalidade.toLowerCase()) + ")" : "")).join(" · ") + '</span></li>' : ''; }).join("") + '</ul>' : '<div class="vazio">Nenhum horário marcado ainda. A recepção só vê sua disponibilidade depois que você marcar.</div>')
    + '<div class="acoes"><button type="button" class="btn" data-pro-ficha="' + esc(p.id) + '" data-aba="horarios">Editar meus horários</button></div>'
    + '<header style="margin-top:18px"><h2>' + ic("cadeado") + 'Horários fechados</h2></header>'
    + (bl.length ? '<ul class="mc-disp">' + bl.map(b => '<li><b>' + (b.data_ini === b.data_fim ? CL.fd(b.data_ini) : CL.fdc(b.data_ini) + " a " + CL.fd(b.data_fim)) + '</b><span>' + (b.dia_inteiro ? "dia inteiro" : hm(b.inicio) + "–" + hm(b.fim)) + (b.motivo ? " · " + esc(b.motivo) : "") + '</span></li>').join("") + '</ul>' : '<div class="vazio">Nenhum horário fechado daqui para frente.</div>')
    + '<div class="acoes"><button type="button" class="btn" data-fechar-horario="' + esc(p.id) + '">Fechar um horário</button><button type="button" class="btn ghost" data-pro-ficha="' + esc(p.id) + '" data-aba="fechados">Ver e reabrir</button></div></section></div>';
  el.innerHTML = h;
}

/* ---------- repasses ---------- */
async function repasses(el, p){
  const {data: r, error} = await sb.rpc("clin_meus_repasses", {p_pro: p.id}); if(error) throw error;
  const t = r.tot;
  let h = cabecalho(p, "repasses", await carregarPrefs(p.id))
    + '<div class="mc-fluxo">' + [["enviar", "Atendido", "sessão realizada, aguardando o paciente pagar", t.previsao, t.previsao_qtd + " sessão(ões) · estimativa"], ["din", "Pago pelo paciente", "entra no próximo fechamento", t.apuracao, t.apuracao_qtd + " sessão(ões)"], ["cadeado", "Fechado", "aguardando a transferência", t.a_receber, r.a_receber.length + " fechamento(s)"], ["ok", "Recebido em " + CL.hoje().slice(0, 4), "já transferido para você", t.recebido_ano, r.recebidos.length + " pagamento(s) em 12 meses"]]
      .map(([i, n, d, v, s], ix) => '<div class="mc-etapa e' + ix + '">' + ic(i) + '<span>' + n + '</span><b>' + CL.R$(v) + '</b><small>' + esc(s) + '</small><em>' + esc(d) + '</em></div>').join("") + '</div>';
  if(t.sem_regra) h += '<div class="mc-alerta">' + ic("alerta") + '<span><b>' + t.sem_regra + ' sessão(ões) sem regra de repasse.</b> O financeiro precisa cadastrar o percentual desse serviço para calcular.</span></div>';
  h += '<section class="mc-card"><header><h2>' + ic("grafico") + 'Seu percentual</h2></header>' + (r.regras.length ? '<ul class="mc-disp">' + r.regras.map(g => '<li><b>' + esc(g.servico) + '</b><span>' + (g.tipo === "Percentual" ? Math.round(Number(g.percentual) * 1000) / 10 + "% do valor cobrado" : "valor fixo de " + CL.R$(g.valor_fixo) + " por sessão") + (g.obs ? " · " + esc(g.obs) : "") + '</span></li>').join("") + '</ul>' : '<div class="vazio">Nenhuma regra cadastrada. Fale com o financeiro.</div>') + '</section>';
  const sesCols = [["Sessão", x => CL.fd(x.data)], ["Paciente", x => esc(CL.curto(x.paciente))], ["Serviço", x => esc(x.servico || "—")], ["Valor", x => CL.R$(x.valor), 1], ["Seu repasse", x => x.repasse === null ? '<b class="mau-t">sem regra</b>' : '<b>' + CL.R$(x.repasse) + '</b>', 1]];
  h += '<h2 class="sec">Fechados, aguardando transferência</h2>' + CL.tabela([["Período", x => CL.fd(x.periodo_ini) + " a " + CL.fd(x.periodo_fim)], ["Fechado em", x => x.fechado_em ? CL.fd(x.fechado_em) : "—"], ["Sessões", x => x.qtd, 1], ["Recebido dos pacientes", x => CL.R$(x.bruto), 1], ["Seu repasse", x => '<b>' + CL.R$(x.repasse) + '</b>', 1]], r.a_receber, "Nenhum fechamento aguardando transferência.")
    + '<h2 class="sec">Pagas pelo paciente, entram no próximo fechamento</h2>' + CL.tabela(sesCols.slice(0, 3).concat([["Pago em", x => CL.fd(x.recebido_em)]], sesCols.slice(3)), r.apuracao, "Nada pago pelos pacientes desde o último fechamento.")
    + '<h2 class="sec">Atendidas, aguardando o pagamento do paciente</h2><p class="hint">Estimativa pelo seu percentual. O valor só vira repasse quando o paciente paga.</p>' + CL.tabela(sesCols, r.previsao, "Nenhuma sessão aguardando pagamento.")
    + '<h2 class="sec">Recebidos</h2>' + CL.tabela([["Período", x => CL.fd(x.periodo_ini) + " a " + CL.fd(x.periodo_fim)], ["Transferido em", x => '<span class="pill v">' + CL.fd(x.pago_em) + '</span>'], ["Sessões", x => x.qtd, 1], ["Seu repasse", x => '<b>' + CL.R$(x.repasse) + '</b>', 1]], r.recebidos, "Nenhum repasse transferido nos últimos 12 meses.");
  el.innerHTML = h;
}

/* ---------- Google Agenda ---------- */
async function google(el, p){
  const {data: v, error} = await sb.rpc("clin_minha_visao", {p_pro: p.id}); if(error) throw error;
  const prefs = v.prefs || {}, g = v.google || {}, con = !!prefs.google_conectado, proprio = !!g.proprio;
  const conta = prefs.google_email || p.email_login || p.email || "";
  const sw = (k, t, d, on) => '<label class="mc-sw"><input type="checkbox" data-mc-g="' + k + '"' + (on ? " checked" : "") + (con ? "" : " disabled") + '><span class="mc-sw-b"></span><span><b>' + t + '</b><small>' + d + '</small></span></label>';
  let h = cabecalho(p, "google", prefs)
    + '<div class="mc-grade"><section class="mc-card"><header><h2>' + ic("google") + 'Conexão</h2></header>'
    + '<div class="mc-gcon ' + (con ? "on" : "") + '">' + ic(con ? "ok" : "google") + '<div><b>' + (con ? "Conectada" : "Não conectada") + '</b><small>' + esc(conta) + (con ? (g.ultima_sync ? " · última leitura " + dataHora(g.ultima_sync) : " · aguardando a primeira leitura") : "") + '</small></div>'
    + '<button type="button" class="btn ' + (con ? "ghost" : "primary") + '" data-mc-gcon="' + (!con) + '">' + (con ? "Desconectar" : "Conectar minha Google Agenda") + '</button></div>'
    + CL.campo("Conta do Google", '<input id="mc-gmail" type="email" value="' + esc(prefs.google_email || "") + '" placeholder="' + esc(p.email_login || p.email || "seu e-mail @wainerpsicologia.com.br") + '"><small class="hint">Deixe em branco para usar o e-mail do seu cadastro. Precisa ser uma conta @wainerpsicologia.com.br.</small>', true)
    + (con && proprio ? '<div class="acoes"><button type="button" class="btn" data-mc-gsync>' + ic("sync") + ' Atualizar agora</button><span class="hint">A leitura também roda sozinha a cada 15 minutos.</span></div>' : '')
    + (con ? '<p class="hint">' + (g.eventos_30d || 0) + ' compromisso(s) do Google nos próximos 30 dias · ' + (g.enviadas || 0) + ' sessão(ões) enviadas ao Google.</p>' : '')
    + '</section><section class="mc-card"><header><h2>' + ic("olho") + 'O que fazer com ela</h2></header>'
    + sw("google_mostrar", "Mostrar meus compromissos do Google na minha agenda", "Aparecem em cinza na grade, com o título. Só você vê o título.", prefs.google_mostrar !== false)
    + sw("google_bloquear", "Avisar a recepção quando estou ocupado no Google", "Na Agenda da clínica aparece só “ocupado no Google”, sem o título, para ninguém marcar paciente em cima.", prefs.google_bloquear !== false)
    + sw("google_enviar", "Enviar minhas sessões para o Google Agenda", "Cada sessão marcada no CORA Wainer vira um evento particular no seu Google (primeiro nome e inicial do paciente), e some de lá quando é desmarcada.", !!prefs.google_enviar)
    + (con ? '' : '<p class="hint">Conecte primeiro para escolher.</p>') + '</section></div>'
    + '<p class="nota">' + ic("cadeado") + ' A ligação é feita pela conta Google da Wainer: ninguém precisa digitar senha aqui. Os compromissos particulares ficam visíveis só para você.</p>';
  el.innerHTML = h;
}

/* ---------- eventos ---------- */
async function salvarPrefs(dados, msg){
  const p = alvo(); if(!p) return;
  const {error} = await sb.rpc("clin_minhas_prefs", {p_pro: p.id, p_dados: dados});
  if(error){ alert(CL.erro(error)); return false; }
  CL.toast(msg || "Salvo"); await carregarPrefsCad(); return true;
}
async function carregarPrefsCad(){ const {data} = await sb.from("clin_profissional_prefs").select("*"); CL.cad.prefs = data || []; }
CL.carregarPrefsCad = carregarPrefsCad;

document.addEventListener("click", async e => {
  if(CL.rota().r !== "minha" && !e.target.closest("[data-mc-pac]")) return;
  const t = e.target;
  const vg = t.closest("[data-mc-vaga]"); if(vg){ if(await salvarPrefs({aceita_novos: vg.dataset.mcVaga}, VAGA[vg.dataset.mcVaga][2])) CL.render(); return; }
  const vf = t.closest("[data-mc-vaga-f]"); if(vf){ const f = $("mc-vagas"); f.aceita_novos.value = vf.dataset.mcVagaF; f.querySelectorAll("[data-mc-vaga-f]").forEach(b => b.setAttribute("aria-pressed", b === vf)); return; }
  const pf = t.closest("[data-mc-pf]"); if(pf){ PF.f = pf.dataset.mcPf; CL.render(); return; }
  const pc = t.closest("[data-mc-pac]"); if(pc){ fichaPac(pc.dataset.mcPac); return; }
  const fc = t.closest("[data-mc-ficha-completa]"); if(fc){ CL.fichaPaciente(fc.dataset.mcFichaCompleta); return; }
  const gc = t.closest("[data-mc-gcon]"); if(gc){ const on = gc.dataset.mcGcon === "true"; const em = $("mc-gmail") ? $("mc-gmail").value.trim() : "";
    if(em && !/@wainerpsicologia\.com\.br$/i.test(em)){ alert("Use uma conta @wainerpsicologia.com.br."); return; }
    if(await salvarPrefs({google_conectado: on, google_email: em}, on ? "Google Agenda conectada" : "Google Agenda desconectada")){ if(on) sincronizar(true); CL.render(); } return; }
  if(t.closest("[data-mc-gsync]")){ sincronizar(false); return; }
});
document.addEventListener("change", async e => {
  const t = e.target;
  if(t.id === "mc-ver-como"){ try{ sessionStorage.setItem("clin_ver_como", t.value); }catch(_){} CL.render(); return; }
  if(t.matches("[data-mc-g]")){ const o = {}; o[t.dataset.mcG] = t.checked; await salvarPrefs(o); return; }
  if(t.id === "mc-gmail"){ const em = t.value.trim(); if(em && !/@wainerpsicologia\.com\.br$/i.test(em)){ alert("Use uma conta @wainerpsicologia.com.br."); return; } await salvarPrefs({google_email: em}, "Conta salva"); return; }
});
document.addEventListener("input", e => {
  if(e.target.id !== "mc-pac-q") return;
  PF.q = e.target.value; clearTimeout(PF.t); PF.t = setTimeout(async () => { const pos = e.target.selectionStart; await CL.render(); const i = $("mc-pac-q"); if(i){ i.focus(); i.setSelectionRange(pos, pos); } }, 300);
});
document.addEventListener("submit", async e => {
  if(e.target.id !== "mc-vagas") return; e.preventDefault();
  const o = CL.lerForm(e.target); if(await salvarPrefs(o, "Vagas e agenda salvas")) CL.render();
});
async function sincronizar(silencioso){
  const p = alvo(); if(!p || !(CL.euPro && CL.euPro.id === p.id)) return;
  try{
    const {data, error} = await sb.functions.invoke("agenda-google", {body: {meu: true}});
    if(error) throw error;
    if(data && data.configurado === false){ if(!silencioso) alert("A ligação com o Google da Wainer ainda está sendo configurada pela administração. Assim que ficar pronta, sua agenda aparece aqui sozinha."); return; }
    if(data && data.com_erro){ if(!silencioso) alert("O Google não liberou a leitura: " + ((data.erros[0] || {}).erro || "")); return; }
    if(!silencioso) CL.toast("Google Agenda atualizada"); CL.render();
  }catch(err){ if(!silencioso) alert("Não consegui falar com o Google agora: " + CL.erro(err)); }
}
})();
