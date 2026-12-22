/* ---------- Bot do atendimento (Educacional e Financeiro: cora/?setor=financeiro) ----------
   Quem atende cada assunto do menu do Educacional no bot Central.
   Regras (RPC atd_escolher, chamada pelo bot via webhook n8n I9ILVjIxKtPvmUPf), nesta ordem:
   1) assunto de plantão + plantão agora no Calendário educacional → quem é o Suporte do evento;
   2) escala do dia (atd_escalas: "no dia X vai para Fulana", todos os assuntos ou um só);
   3) rodízio (assunto marcado: entre responsável e reservas, quem recebeu menos hoje); 4) responsável do assunto; 5) reservas.
   Assunto casa pelo nome ou pelos apelidos (outros textos que o bot grava); sem casar vai para "Outros". Em cada passo: se a pessoa está de férias/folga
   (atd_ausencias) vai para a substituta escolhida; se está OFFLINE (atd_atendentes.online) passa adiante.
   Horário de atendimento: atd_horarios (semana) + atd_dias (horário especial ou fechado num dia) + atd_fechamentos (pausas).
   ONLINE/OFFLINE é do Cora Wainer (RPC atd_online); não usa o campo de status do bot.
   SQL em supabase/sql/atendimento_bot.sql. */
const BOT_SETOR = CORA_SETOR; // educacional ou financeiro (cora/?setor=financeiro)
const BOT_EDU = BOT_SETOR === "educacional";
const BOT_AUS_MOT = ["Férias", "Folga", "Recesso", "Afastamento"];
const BOT_DSEM = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const botPode = () => !!EU && P.tem(EU.permissoes, BOT_SETOR + ".bot_editar");
const botDis = () => botPode() ? "" : " disabled";
const botQuando = s => { const d = new Date(s); return isNaN(d) ? "—" : d.toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}).replace(",", ""); };
const botLocal = s => { const d = new Date(s); return iso(d) + "T" + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
const botDia = s => { const m = String(s || "").match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + "/" + m[2] : "—"; };
const botH = s => String(s || "").slice(0, 5);
const botFeIni = f => f.data + "T" + (botH(f.hora_inicio) || "00:00");
const botFeFim = f => (f.data_fim || f.data) + "T" + (botH(f.hora_fim) || "24:00");
const botFeTxt = f => (f.data === (f.data_fim || f.data) && !f.hora_inicio && !f.hora_fim) ? botDia(f.data) + ", o dia todo" : botDia(f.data) + " às " + (botH(f.hora_inicio) || "00:00") + " até " + botDia(f.data_fim || f.data) + " às " + (botH(f.hora_fim) || "24:00");
const botAgora = () => { const d = new Date(); return {dia: iso(d), hora: String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"), dow: d.getDay(), t: d.getTime()}; };

async function botDados(forcar){
  if(D.bot && !forcar) return D.bot;
  const q = (t, f) => f(sb.from(t).select("*"));
  const r = await Promise.all([
    q("atd_atendentes", x => x.eq("setor", BOT_SETOR).order("nome")),
    q("atd_motivos", x => x.eq("setor", BOT_SETOR).order("ordem")),
    q("atd_ausencias", x => x.order("inicio", {ascending: false}).limit(200)),
    q("atd_escalas", x => x.eq("setor", BOT_SETOR).gte("data_fim", iso(new Date(Date.now() - 30 * 864e5))).order("data_inicio")),
    q("atd_horarios", x => x.eq("setor", BOT_SETOR).order("dia_semana")),
    q("atd_fechamentos", x => x.eq("setor", BOT_SETOR).gte("data_fim", iso(new Date(Date.now() - 60 * 864e5))).order("data")),
    q("atd_setores", x => x.eq("setor", BOT_SETOR)),
    q("atd_dias", x => x.eq("setor", BOT_SETOR).gte("data", iso(new Date(Date.now() - 120 * 864e5))).order("data")),
    BOT_EDU ? sb.rpc("atd_plantonista", {p_setor: BOT_SETOR}) : Promise.resolve({data: []})]);
  r.slice(0, 8).forEach(x => { if(x.error) throw x.error; });
  D.bot = {at: r[0].data || [], mo: r[1].data || [], au: r[2].data || [], es: r[3].data || [], ho: r[4].data || [], fe: r[5].data || [], se: (r[6].data || [])[0] || {}, di: r[7].data || [], pl: (r[8].data || [])[0] || null};
  return D.bot;
}
const botPes = (b, id) => b.at.find(a => a.id === id);
function botAv(a, peq){ const c = "bt-av" + (peq ? " p" : ""); if(!a) return '<span class="' + c + ' vazio"></span>'; return a.foto ? '<img class="' + c + '" src="' + esc(a.foto) + '" alt="">' : '<span class="' + c + '">' + esc(String(a.nome || "?").split(" ").map(x => x[0]).slice(0, 2).join("")) + '</span>'; }
function botAusAgora(b, id){ const n = Date.now(); return b.au.find(a => a.atendente_id === id && a.status !== "cancelada" && new Date(a.inicio).getTime() <= n && new Date(a.fim).getTime() > n); }
function botAberto(b){ const g = botAgora();
  const k = g.dia + "T" + g.hora; if(b.fe.some(f => k >= botFeIni(f) && k < botFeFim(f))) return false;
  const j = botJanela(b, g.dia); return !!j && g.hora >= j.ini && g.hora < j.fim; }
/* funcionamento de um dia: dia especial (atd_dias) ou horário da semana. null = fechado */
function botJanela(b, k){
  const e = (b.di || []).find(x => x.data === k);
  if(e) return e.tipo === "fechado" ? null : {ini: botH(e.inicio), fim: botH(e.fim), esp: e};
  const h = b.ho.find(x => x.dia_semana === new Date(k + "T12:00").getDay());
  return h ? {ini: botH(h.inicio), fim: botH(h.fim)} : null;
}
const botEsp = (b, k) => (b.di || []).find(x => x.data === k);
/* pausas (atd_fechamentos) que tocam o dia k, recortadas para o dia */
function botPausasDia(b, k){
  return b.fe.filter(f => botFeIni(f) < k + "T24:00" && botFeFim(f) > k + "T00:00").map(f => {
    const a = botFeIni(f), z = botFeFim(f);
    return {f, ini: a > k + "T00:00" ? a.slice(11) : "00:00", fim: z < k + "T24:00" ? z.slice(11) : "24:00"}; });
}
function botResolver(b, id, nivel){
  nivel = nivel || 0; if(!id || nivel > 3) return null;
  const aus = botAusAgora(b, id); if(aus) return aus.substituto_id ? botResolver(b, aus.substituto_id, nivel + 1) : null;
  const a = botPes(b, id); return a && a.ativo && a.online ? id : null;
}
const botEsIni = e => e.data_inicio + "T" + (botH(e.hora_inicio) || "00:00");
const botEsFim = e => e.data_fim + "T" + (botH(e.hora_fim) || "24:00");
function botEscala(b, motivoId){ const g = botAgora(), k = g.dia + "T" + g.hora;
  return b.es.filter(e => k >= botEsIni(e) && k < botEsFim(e) && (!e.motivo_id || e.motivo_id === motivoId))
    .sort((x, y) => (y.motivo_id ? 1 : 0) - (x.motivo_id ? 1 : 0) || String(y.criado_em).localeCompare(String(x.criado_em)))[0]; }
/* espelha a RPC atd_escolher para mostrar quem recebe agora */
function botQuem(b, m){
  if(!m.ativo) return {id: null, por: "Assunto desligado: o bot não oferece"};
  if(m.plantao && b.pl) return {id: b.pl.atendente_id, por: "De plantão agora (" + String(b.pl.evento || "").replace(/\s+/g, " ").slice(0, 40) + ")", tag: ["v", "Plantão"]};
  const e = botEscala(b, m.id);
  if(e){ const r = botResolver(b, e.atendente_id); if(r) return {id: r, por: r === e.atendente_id ? "Escala de hoje" : "Escala de hoje · substituta de " + (botPes(b, e.atendente_id) || {}).nome, tag: ["a", "Escala"]}; }
  if(m.rodizio){ const l = [...new Set([m.responsavel_id].concat(m.reservas || []).map(x => botResolver(b, x)).filter(Boolean))];
    if(l.length) return {id: l[0], ids: l, por: l.length > 1 ? "Rodízio entre " + l.map(x => ((botPes(b, x) || {}).nome || "").split(" ")[0]).join(" e ") : "Rodízio: só " + ((botPes(b, l[0]) || {}).nome || "") + " disponível", tag: ["v", "Rodízio"]}; }
  const r = botResolver(b, m.responsavel_id);
  if(r) return {id: r, por: (m.plantao ? "Sem plantão agora · " : "") + (r === m.responsavel_id ? "Responsável" : "Substituta de " + ((botPes(b, m.responsavel_id) || {}).nome || "")), tag: r === m.responsavel_id ? null : ["a", "Substituta"]};
  for(const x of m.reservas || []){ const rr = botResolver(b, x); if(rr) return {id: rr, por: "Reserva (responsável indisponível)", tag: ["a", "Reserva"]}; }
  if(m.se_ninguem === "responsavel" && m.responsavel_id) return {id: m.responsavel_id, por: "Ninguém disponível: fica na fila da responsável", tag: ["r", "Na fila"]};
  return {id: null, por: "Ninguém disponível", tag: ["r", "Ninguém"]};
}
function botSitPessoa(b, a){
  if(!a.ativo) return {cls: "off", txt: "Fora do bot"};
  const aus = botAusAgora(b, a.id);
  if(aus) return {cls: "aus", txt: aus.motivo + " até " + botQuando(aus.fim) + (aus.substituto_id ? " · as conversas vão para " + ((botPes(b, aus.substituto_id) || {}).nome || "") : "")};
  return a.online ? {cls: "", txt: "Recebendo conversas"} : {cls: "off", txt: "OFFLINE: não recebe agora"};
}

/* ================= Tela: Quem atende ================= */
TELAS["bot-motivos"] = async m => {
  const b = await botDados(true);
  const aberto = botAberto(b);
  m.innerHTML += '<div class="bt-painel bt-status"><span class="bt-dot' + (aberto ? '' : ' r') + '"></span>' + (aberto ? 'Atendimento aberto agora' : 'Atendimento fechado agora: o bot manda a mensagem de fora do horário e encerra a conversa')
    + (b.pl ? ' · <span>De plantão: <b>' + esc((botPes(b, b.pl.atendente_id) || {}).nome || b.pl.nome_bot) + '</b> até ' + esc(botH(b.pl.fim)) + '</span>' : '') + '</div>';
  /* pessoas */
  m.innerHTML += '<div class="bt-sec"><div><h2>Equipe</h2><p>ONLINE recebe as conversas dos assuntos dela. OFFLINE passa para a substituta ou a reserva.</p></div></div><div class="bt-pessoas">'
    + b.at.map(a => { const s = botSitPessoa(b, a); const meus = b.mo.filter(x => x.ativo && x.responsavel_id === a.id).length;
      return '<div class="bt-pessoa ' + s.cls + '"><div class="cab">' + botAv(a) + '<div><b>' + esc(a.nome) + '</b><small>' + meus + ' assunto' + (meus === 1 ? '' : 's') + ' como responsável</small></div></div>'
        + '<div class="bt-sw" role="group" aria-label="Status de ' + esc(a.nome) + '"><button type="button" class="on" data-bot-on="' + a.id + '" aria-pressed="' + !!a.online + '"' + botDis() + '>ONLINE</button><button type="button" class="of" data-bot-off="' + a.id + '" aria-pressed="' + !a.online + '"' + botDis() + '>OFFLINE</button></div>'
        + '<div class="nota">' + esc(s.txt) + '</div></div>'; }).join("") + '</div>';
  /* assuntos */
  m.innerHTML += '<div class="bt-sec"><div><h2>Assuntos do menu</h2><p>Quem recebe agora cada assunto. Clique no cartão para mudar a responsável e as reservas.</p></div>'
    + (botPode() ? '<button class="btn" type="button" data-bot-mo-novo="1">Novo assunto</button>' : '') + '</div><div class="bt-assuntos">'
    + b.mo.map(x => { const q = botQuem(b, x), a = botPes(b, q.id), resp = botPes(b, x.responsavel_id);
      const res = (x.reservas || []).map(i => (botPes(b, i) || {}).nome).filter(Boolean);
      return '<button type="button" class="bt-card' + (x.ativo ? '' : ' desl') + '" data-bot-mo="' + x.id + '"><div class="bt-tags">' + (x.rodizio && !q.ids ? '<span class="pill">Rodízio</span>' : '') + (x.plantao ? '<span class="pill" title="Durante um plantão do Calendário educacional vai para quem está de plantão; fora do plantão vai para a responsável">Segue o plantão do calendário</span>' : '') + (q.tag ? '<span class="pill ' + q.tag[0] + '">' + esc(q.tag[1]) + '</span>' : '') + (x.ativo ? '' : '<span class="pill r">Desligado</span>') + '</div>'
        + '<h3>' + esc(x.nome || x.problema) + '</h3><div class="quem">' + (q.ids && q.ids.length > 1 ? q.ids.map(i => botAv(botPes(b, i))).join("") : botAv(a)) + '<div><b>' + esc(q.ids && q.ids.length > 1 ? q.ids.map(i => (botPes(b, i) || {}).nome).join(" / ") : a ? a.nome : "Ninguém") + '</b><small>' + esc(q.por) + '</small></div></div>'
        + '<div class="det">' + (x.rodizio ? 'Rodízio: ' + esc([resp && resp.nome].concat(res).filter(Boolean).join(", ")) : 'Responsável: ' + esc(resp ? resp.nome : "—") + (res.length ? ' · Reservas: ' + esc(res.join(", ")) : ' · sem reserva')) + ((x.apelidos || []).length ? '<br>Também recebe: ' + esc(x.apelidos.join(", ")) : '') + '</div></button>'; }).join("") + '</div>';
};
function botFormMotivo(b, x){
  const novo = !x; x = x || {problema: "", ativo: true, plantao: false, reservas: [], se_ninguem: "responsavel"};
  const ops = (sel, vazio) => '<option value="">' + esc(vazio) + '</option>' + b.at.map(a => '<option value="' + a.id + '"' + (a.id === sel ? " selected" : "") + '>' + esc(a.nome) + '</option>').join("");
  const r = x.reservas || [], so = botDis();
  $("dlg").innerHTML = '<div class="dlg pd-ficha"><div class="pd-cab"><div><h2>' + (novo ? "Novo assunto" : esc(x.nome || x.problema)) + '</h2><p class="hint" style="margin:0">' + (novo ? "Use o texto exato que o bot grava no campo Problema." : "Valor no bot: " + esc(x.problema)) + '</p></div><button class="pd-x" type="button" data-fechar="1" aria-label="Fechar">×</button></div>'
    + '<form class="pd-form" data-bot-mo-form="' + (x.id || "") + '">'
    + (novo ? '<label>Assunto (campo Problema no bot)<input name="problema" required maxlength="120"></label>' : '')
    + '<label class="chk"><input type="checkbox" name="rodizio"' + (x.rodizio ? " checked" : "") + so + '> Rodízio: dividir entre a responsável e as reservas (vai para quem recebeu menos conversas hoje)</label>'
    + '<label>Responsável<select name="responsavel_id"' + so + '>' + ops(x.responsavel_id, "—") + '</select></label>'
    + '<div class="pd-g2"><label>Reserva 1<select name="r1"' + so + '>' + ops(r[0], "sem reserva") + '</select></label><label>Reserva 2<select name="r2"' + so + '>' + ops(r[1], "sem reserva") + '</select></label></div>'
    + '<label>Se ninguém estiver disponível<select name="se_ninguem"' + so + '><option value="responsavel"' + (x.se_ninguem === "responsavel" ? " selected" : "") + '>Fica na fila da responsável</option><option value="nenhum"' + (x.se_ninguem === "nenhum" ? " selected" : "") + '>Ninguém</option></select></label>'
    + '<label>Outros textos que o bot grava para este assunto<input name="apelidos" value="' + esc((x.apelidos || []).join("; ")) + '" placeholder="separe com ponto e vírgula"' + so + '></label>'
    + (BOT_EDU ? '<label class="chk"><input type="checkbox" name="plantao"' + (x.plantao ? " checked" : "") + so + '> Durante um plantão do Calendário educacional, vai para quem está de plantão</label>' : '')
    + '<label class="chk"><input type="checkbox" name="ativo"' + (x.ativo ? " checked" : "") + so + '> Assunto ligado</label>'
    + '<div class="pd-acoes"><button class="btn" type="button" data-fechar="1">' + (botPode() ? "Cancelar" : "Fechar") + '</button>' + (botPode() ? '<button class="btn primary" type="submit">Salvar</button>' : '') + '</div></form></div>';
  if(!$("dlg").open) $("dlg").showModal();
}

/* ================= Tela: Escalas e ausências ================= */
TELAS["bot-equipe"] = async m => {
  const b = await botDados(true), g = botAgora(), pes = b.at.filter(a => a.ativo);
  const opP = sel => pes.map(a => '<option value="' + a.id + '"' + (a.id === sel ? " selected" : "") + '>' + esc(a.nome) + '</option>').join("");
  const amanha = iso(new Date(Date.now() + 864e5));
  /* escalas */
  const es = b.es.filter(e => botEsFim(e) > g.dia + 'T' + g.hora);
  m.innerHTML += '<div class="bt-sec"><div><h2>Dias em que tudo vai para alguém</h2><p>Ex.: dia 23/12 todos os assuntos vão para a Laura. Escolha quando começa e quando termina (dia e horário). Vale para todos os assuntos ou para um só.</p></div></div>'
    + (botPode() ? '<div class="bt-painel"><div class="bt-form">'
      + '<label>Começa no dia<input type="date" id="beIni" value="' + amanha + '"></label><label>às (vazio = início do dia)<input type="time" id="beHi"></label>'
      + '<label>Termina no dia<input type="date" id="beFim" value="' + amanha + '"></label><label>às (vazio = fim do dia)<input type="time" id="beHf"></label>'
      + '<label>Assuntos<select id="beMo"><option value="">Todos os assuntos</option>' + b.mo.filter(x => x.ativo).map(x => '<option value="' + x.id + '">' + esc(x.nome || x.problema) + '</option>').join("") + '</select></label>'
      + '<label>Vai para<select id="bePes">' + opP() + '</select></label>'
      + '<button class="btn primary" type="button" data-bot-esc-nova="1">Marcar</button></div></div>' : '')
    + (es.length ? '<div class="bt-lista">' + es.map(e => { const a = botPes(b, e.atendente_id), mo = b.mo.find(x => x.id === e.motivo_id), hoje = (g.dia + 'T' + g.hora) >= botEsIni(e) && (g.dia + 'T' + g.hora) < botEsFim(e);
      return '<div class="bt-item">' + botAv(a) + '<div class="tx"><b>' + (e.data_inicio === e.data_fim && !e.hora_inicio && !e.hora_fim ? esc(botDia(e.data_inicio)) + ', o dia todo' : esc(botDia(e.data_inicio)) + ' às ' + esc(botH(e.hora_inicio) || "00:00") + ' até ' + esc(botDia(e.data_fim)) + ' às ' + esc(botH(e.hora_fim) || "24:00")) + '</b><small>' + esc(mo ? (mo.nome || mo.problema) : "Todos os assuntos") + ' → ' + esc(a ? a.nome : "?") + '</small></div>'
        + (hoje ? '<span class="pill v">valendo agora</span>' : '') + (botPode() ? '<button class="btn" type="button" data-bot-esc-del="' + e.id + '">Excluir</button>' : '') + '</div>'; }).join("") + '</div>' : '<p class="hint">Nenhuma escala marcada.</p>');
  /* ausências */
  const ed = st.botAusEd ? b.au.find(x => x.id === st.botAusEd && x.status !== "cancelada" && new Date(x.fim).getTime() > Date.now()) : null; if(!ed) st.botAusEd = null;
  const comecou = ed && new Date(ed.inicio).getTime() <= Date.now(), trava = comecou ? " disabled" : "";
  m.innerHTML += '<div class="bt-sec"><div><h2>Férias e folgas</h2><p>Durante a ausência a pessoa não recebe nada, e tudo o que seria dela vai para quem você escolher.</p></div></div>'
    + (botPode() ? '<div class="bt-painel">' + (ed ? '<p class="hint" style="margin:0 0 8px">Editando a ausência de <b>' + esc((botPes(b, ed.atendente_id) || {}).nome || "") + '</b>' + (comecou ? ' (já começou: dá para mudar a volta, o tipo e para quem vai)' : '') + '</p>' : '')
      + '<div class="bt-form"><label>Quem<select id="baPes"' + trava + '>' + opP(ed && ed.atendente_id) + '</select></label>'
      + '<label>Tipo<select id="baMot">' + BOT_AUS_MOT.map(x => '<option' + (ed && ed.motivo === x ? " selected" : "") + '>' + x + '</option>').join("") + '</select></label>'
      + '<label>Sai em<input type="datetime-local" id="baIni" value="' + (ed ? botLocal(ed.inicio) : iso(new Date()) + "T18:00") + '"' + trava + '></label>'
      + '<label>Volta em<input type="datetime-local" id="baFim" value="' + (ed ? botLocal(ed.fim) : amanha + "T08:00") + '"></label>'
      + '<label>Tudo dela vai para<select id="baSub"><option value="">Reservas de cada assunto</option>' + opP(ed && ed.substituto_id) + '</select></label>'
      + (ed ? '<button class="btn primary" type="button" data-bot-aus-salvar="' + ed.id + '">Salvar</button><button class="btn" type="button" data-bot-aus-canced="1">Cancelar edição</button>' : '<button class="btn primary" type="button" data-bot-aus-nova="1">Registrar</button>')
      + '</div><p class="hint" style="margin:8px 0 0">Não registre atestado nem motivo de saúde.</p></div>' : '');
  const n = Date.now(), lista = b.au.filter(a => a.status !== "cancelada" && new Date(a.fim).getTime() > n - 14 * 864e5).sort((x, y) => String(x.inicio).localeCompare(String(y.inicio)));
  m.innerHTML += lista.length ? '<div class="bt-lista">' + lista.map(a => { const p = botPes(b, a.atendente_id), s = botPes(b, a.substituto_id), ini = new Date(a.inicio).getTime(), fim = new Date(a.fim).getTime();
      const sit = fim <= n ? ["", "Concluída"] : ini <= n ? ["a", "Em andamento"] : ["v", "Agendada"];
      return '<div class="bt-item">' + botAv(p) + '<div class="tx"><b>' + esc(p ? p.nome : "?") + ' · ' + esc(a.motivo) + '</b><small>' + botQuando(a.inicio) + ' até ' + botQuando(a.fim) + '</small></div>'
        + '<span class="seta">→</span>' + botAv(s, true) + '<div class="tx" style="flex:0 1 160px"><small>vai para</small><b>' + esc(s ? s.nome : "Reservas") + '</b></div>'
        + '<span class="pill ' + sit[0] + '">' + sit[1] + '</span>'
        + (fim > n && botPode() ? '<button class="btn" type="button" data-bot-aus-ed="' + a.id + '">Editar</button><button class="btn" type="button" data-bot-aus-canc="' + a.id + '">' + (ini <= n ? "Encerrar agora" : "Cancelar") + '</button>' : '') + '</div>'; }).join("") + '</div>'
    : '<p class="hint">Nenhuma férias ou folga registrada.</p>';
};

/* ================= Tela: Horário de atendimento ================= */
TELAS["bot-horario"] = async m => {
  const b = await botDados(true);
  const porDia = d => b.ho.filter(h => h.dia_semana === d);
  m.innerHTML += '<div class="bt-sec"><div><h2>Horário da semana</h2><p>Fora desse horário o bot manda a mensagem de fora do horário e encerra a conversa.</p></div></div><div class="bt-painel"><div class="bt-semana">'
    + [1, 2, 3, 4, 5, 6, 0].map(d => { const h = porDia(d)[0];
      return '<b>' + BOT_DSEM[d] + '</b><label class="chk"><input type="checkbox" data-bh-dia="' + d + '"' + (h ? " checked" : "") + botDis() + '> aberto</label>'
        + '<input type="time" data-bh-ini="' + d + '" value="' + esc(h ? botH(h.inicio) : "08:00") + '"' + botDis() + '><input type="time" data-bh-fim="' + d + '" value="' + esc(h ? botH(h.fim) : "17:00") + '"' + botDis() + '>'; }).join("")
    + '</div>' + (botPode() ? '<div class="bar" style="margin-top:12px"><button class="btn primary" type="button" data-bh-salvar="1">Salvar horário</button></div>' : '') + '</div>';
  m.innerHTML += '<div class="bt-sec"><div><h2>Mensagem de atendimento fechado</h2><p>O bot manda esta mensagem quando o atendimento está fechado. Num dia com horário especial ou numa pausa com mensagem própria (ex.: recesso), vale a mensagem do dia.</p></div></div>'
    + '<div class="bt-painel"><textarea id="bhMsg" rows="8" style="width:100%;box-sizing:border-box;font:inherit;padding:10px;border:1px solid var(--line-strong);border-radius:10px;background:var(--surface);color:var(--ink)"' + botDis() + '>' + esc(b.se.msg_fechado || "") + '</textarea>'
    + (botPode() ? '<div class="bar" style="margin-top:10px"><button class="btn primary" type="button" data-bh-msg="1">Salvar mensagem</button></div>' : '') + '</div>';
  /* calendário de funcionamento: horário de cada dia + pausas */
  const base = st.botMes ? new Date(st.botMes + "-01T12:00") : new Date(); base.setDate(1);
  const ano = base.getFullYear(), mes = base.getMonth(), ult = new Date(ano, mes + 1, 0).getDate();
  const nomeMes = (n => n.charAt(0).toUpperCase() + n.slice(1))(base.toLocaleDateString("pt-BR", {month: "long", year: "numeric"})), hj = iso(new Date());
  let cal = '<div class="bt-cal">' + ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map(x => '<div class="dsem">' + x + '</div>').join("");
  for(let i = 0; i < (base.getDay() + 6) % 7; i++) cal += '<div></div>';
  for(let d = 1; d <= ult; d++){
    const k = iso(new Date(ano, mes, d)), j = botJanela(b, k), esp = botEsp(b, k);
    const pz = j ? botPausasDia(b, k).filter(p => p.ini < j.fim && p.fim > j.ini) : [];
    const cheio = j && pz.some(p => p.ini <= j.ini && p.fim >= j.fim);
    const cls = !j || cheio ? (esp ? "fech" : "semexp") : esp ? "esp" : "";
    const txt = !j ? (esp ? "fechado" : "sem expediente") : cheio ? "pausado" : j.ini + "–" + j.fim;
    const tit = [esp ? (esp.motivo || "Dia especial") : "Horário da semana"].concat(pz.map(p => "Pausa " + p.ini + "–" + p.fim + (p.f.motivo ? " (" + p.f.motivo + ")" : ""))).join(" · ");
    cal += '<button type="button" class="bt-dia ' + cls + (k === hj ? " hoje" : "") + '" data-bh-cal="' + k + '" title="' + esc(tit) + '"><b>' + d + '</b><small>' + esc(txt) + '</small>'
      + (pz.length && !cheio ? '<i class="bt-pz">' + pz.length + (pz.length > 1 ? " pausas" : " pausa") + '</i>' : '') + '</button>';
  }
  cal += '</div><div class="bt-leg"><span><i class="esp"></i>horário especial</span><span><i class="fech"></i>fechado no dia</span><span><i class="semexp"></i>sem expediente na semana</span><span><i class="pz"></i>com pausa</span></div>';
  m.innerHTML += '<div class="bt-sec"><div><h2>Calendário de funcionamento</h2><p>Cada dia mostra o horário em que o atendimento funciona. Clique num dia para mudar o horário dele (ex.: recesso das 9h às 15h), fechar o dia ou agendar pausas.</p></div>'
    + '<div class="bar"><button class="btn" type="button" data-bh-mes="-1">‹</button><b style="min-width:150px;text-align:center">' + esc(nomeMes) + '</b><button class="btn" type="button" data-bh-mes="1">›</button></div></div>'
    + '<div class="bt-painel">' + cal + '</div>';
  const esps = (b.di || []).filter(x => x.data >= hj), pzs = b.fe.filter(f => (f.data_fim || f.data) >= hj);
  if(esps.length) m.innerHTML += '<h3 style="margin:16px 0 6px;font-size:15px">Dias com horário especial</h3><div class="bt-lista">' + esps.map(x => '<div class="bt-item"><div class="tx"><b>' + esc(botDia(x.data) + " (" + BOT_DSEM[new Date(x.data + "T12:00").getDay()].toLowerCase() + ") · " + (x.tipo === "fechado" ? "fechado" : botH(x.inicio) + " às " + botH(x.fim))) + '</b><small>' + esc(x.motivo || "Horário especial") + (x.mensagem ? ' · com mensagem própria' : '') + '</small></div><button class="btn" type="button" data-bh-cal="' + x.data + '">' + (botPode() ? "Editar" : "Ver") + '</button></div>').join("") + '</div>';
  if(pzs.length) m.innerHTML += '<h3 style="margin:16px 0 6px;font-size:15px">Pausas agendadas</h3><div class="bt-lista">' + pzs.map(f => '<div class="bt-item"><div class="tx"><b>' + esc(botFeTxt(f)) + '</b><small>' + esc(f.motivo || "Pausa") + (f.mensagem ? ' · com mensagem própria' : '') + '</small></div>' + (botPode() ? '<button class="btn" type="button" data-bh-del="' + f.id + '">Excluir pausa</button>' : '') + '</div>').join("") + '</div>';
};
function botFormDia(b, k){
  const esp = botEsp(b, k), sem = b.ho.find(x => x.dia_semana === new Date(k + "T12:00").getDay()), so = botDis();
  const modo = esp ? esp.tipo : "semana", pz = botPausasDia(b, k);
  const semTxt = sem ? botH(sem.inicio) + " às " + botH(sem.fim) : "sem expediente";
  const ta = 'style="width:100%;box-sizing:border-box;font:inherit;padding:10px;margin-top:4px;border:1px solid var(--line-strong);border-radius:10px;background:var(--surface);color:var(--ink)"';
  const titulo = new Date(k + "T12:00").toLocaleDateString("pt-BR", {weekday: "long", day: "2-digit", month: "long"});
  $("dlg").innerHTML = '<div class="dlg pd-ficha"><div class="pd-cab"><div><h2>' + esc(titulo.charAt(0).toUpperCase() + titulo.slice(1)) + '</h2><p class="hint" style="margin:0">Horário da semana neste dia: ' + esc(semTxt) + '</p></div><button class="pd-x" type="button" data-fechar="1" aria-label="Fechar">×</button></div>'
    + '<form data-bh-dia-form="' + k + '" class="bt-diaf">'
    + '<fieldset><legend>Funcionamento do dia</legend>'
    + '<label class="chk"><input type="radio" name="bdModo" value="semana"' + (modo === "semana" ? " checked" : "") + so + '> Horário da semana (' + esc(semTxt) + ')</label>'
    + '<label class="chk"><input type="radio" name="bdModo" value="horario"' + (modo === "horario" ? " checked" : "") + so + '> Horário especial: das <input type="time" id="bdIni" value="' + esc(esp && esp.inicio ? botH(esp.inicio) : "09:00") + '"' + so + '> às <input type="time" id="bdFim" value="' + esc(esp && esp.fim ? botH(esp.fim) : "15:00") + '"' + so + '></label>'
    + '<label class="chk"><input type="radio" name="bdModo" value="fechado"' + (modo === "fechado" ? " checked" : "") + so + '> Fechado o dia todo</label></fieldset>'
    + '<div class="bt-form"><label>Motivo<input id="bdMot" value="' + esc(esp && esp.motivo || "") + '" placeholder="ex.: recesso, feriado"' + so + '></label>'
    + (botPode() ? '<label>Aplicar também até o dia<input type="date" id="bdAte" min="' + k + '" title="Repete o mesmo funcionamento em todos os dias até esta data"></label>' : '') + '</div>'
    + '<label style="display:block;margin-top:10px;font-weight:700;font-size:13px">Mensagem do bot quando o atendimento estiver fechado neste dia (opcional; vazio = mensagem padrão)<textarea id="bdMsg" rows="6" ' + ta + so + '>' + esc(esp && esp.mensagem || "") + '</textarea></label>'
    + '<fieldset style="margin-top:12px"><legend>Pausas neste dia</legend>'
    + (pz.length ? pz.map(p => '<div class="bt-item" style="margin:0 0 6px"><div class="tx"><b>' + esc(p.f.data === (p.f.data_fim || p.f.data) ? p.ini + " às " + p.fim : botFeTxt(p.f)) + '</b><small>' + esc(p.f.motivo || "Pausa") + '</small></div>' + (botPode() ? '<button class="btn" type="button" data-bh-del="' + p.f.id + '">Excluir</button>' : '') + '</div>').join("") : '<p class="hint" style="margin:0 0 6px">Nenhuma pausa. Durante uma pausa o bot trata o atendimento como fechado.</p>')
    + (botPode() ? '<div class="bt-form"><label>Das<input type="time" id="bpIni" value="12:00"></label><label>às<input type="time" id="bpFim" value="13:00"></label><label>Motivo<input id="bpMot" placeholder="ex.: reunião de equipe"></label><button class="btn" type="button" data-bh-pausa="' + k + '">Agendar pausa</button></div>' : '')
    + '</fieldset>'
    + '<div class="pd-acoes"><button class="btn" type="button" data-fechar="1">' + (botPode() ? "Cancelar" : "Fechar") + '</button>' + (botPode() ? '<button class="btn primary" type="submit">Salvar o dia</button>' : '') + '</div></form></div>';
  if(!$("dlg").open) $("dlg").showModal();
}

/* ================= Tela: Plantões ================= */
TELAS["bot-plantao"] = async m => {
  const b = await botDados();
  const {data, error} = await sb.from("cora_calendario").select('"IDEvento","DataEvento","PlantaoInicio","PlantaoFim","Suporte","TituloEvento","TipoEvento","StatusEvento"').neq("PlantaoInicio", "");
  if(error) throw error;
  const h0 = new Date(); h0.setHours(0, 0, 0, 0); const ate = new Date(h0); ate.setDate(ate.getDate() + 45);
  const l = (data || []).map(x => Object.assign({}, x, {d: dataBR(x.DataEvento)})).filter(x => x.d && x.d >= h0 && x.d <= ate && x.PlantaoFim && !/cancel/i.test(x.StatusEvento || ""))
    .sort((a, c) => a.d - c.d || String(a.PlantaoInicio).localeCompare(String(c.PlantaoInicio)));
  const porLogin = {}; b.at.forEach(a => porLogin[String(a.login).toLowerCase()] = a);
  const g = botAgora(), ativo = x => iso(x.d) === g.dia && g.hora >= botH(x.PlantaoInicio) && g.hora < botH(x.PlantaoFim);
  m.innerHTML += '<div class="aviso"><b>O plantão vem do Calendário educacional:</b> o campo Suporte do evento e o horário de plantão. Nesse horário, os assuntos marcados como Plantão vão para essa pessoa. Para mudar, edite o evento no Calendário.</div>'
    + (l.length ? '<div class="bt-lista">' + l.map(x => { const a = porLogin[String(x.Suporte || "").toLowerCase()];
      return '<div class="bt-item">' + botAv(a) + '<div class="tx"><b>' + esc(fd(x.d)) + ' · ' + esc(botH(x.PlantaoInicio)) + ' às ' + esc(botH(x.PlantaoFim)) + '</b><small>' + esc(a ? a.nome : (x.Suporte || "sem suporte") + " (não está na equipe do bot)") + ' · <a href="#" data-ev="' + esc(x.IDEvento) + '">' + esc(String(x.TituloEvento || "").replace(/\s+/g, " ")) + '</a></small></div>' + (ativo(x) ? '<span class="pill v">agora</span>' : '') + '</div>'; }).join("") + '</div>'
      : '<p class="hint">Nenhum plantão nos próximos 45 dias.</p>');
};

/* ================= Tela: Registro ================= */
const BOT_REGRA = {responsavel: "Responsável", substituta: "Substituta (férias/folga)", reserva: "Reserva", plantao: "Plantão", escala: "Escala do dia", escala_substituta: "Escala · substituta", responsavel_indisponivel: "Fila da responsável", rodizio: "Rodízio", sem_atendente: "Ninguém", sem_plantao: "Sem plantão"};
TELAS["bot-registro"] = async m => {
  const b = await botDados();
  const {data, error} = await sb.from("atd_decisoes").select("*").eq("setor", BOT_SETOR).eq("acao", "escolher").order("criado_em", {ascending: false}).limit(300);
  if(error) throw error;
  const l = data || [], por = contar(l, x => x.nome_bot || "Ninguém");
  m.innerHTML += kpis([{n: "Conversas registradas", v: l.length}].concat(por.slice(0, 5).map(([k, v]) => ({n: k, v}))))
    + (l.length ? '<div class="bt-lista">' + l.map(x => { const a = botPes(b, x.atendente_id);
      return '<div class="bt-item">' + botAv(a, true) + '<div class="tx"><b>' + esc(x.problema || "—") + '</b><small>' + botQuando(x.criado_em) + ' · ' + esc(BOT_REGRA[x.regra] || x.regra || "") + (x.telefone ? ' · final ' + esc(String(x.telefone).slice(-4)) : '') + '</small></div><b>' + esc(a ? a.nome : (x.nome_bot || "Ninguém")) + '</b></div>'; }).join("") + '</div>'
      : '<p class="hint">Ainda não há conversas registradas: o registro começa quando o bot passar a consultar esta configuração.</p>');
};

/* ================= ações ================= */
const botQuemSou = () => (EU && (EU.email || EU.nome)) || "portal";
async function botGravar(fn, depois){
  try{ const r = await fn(); if(r && r.error) throw r.error; delete D.bot; await render(true); if(depois) depois(); }
  catch(err){ alert("Não consegui salvar: " + (err.message || err)); }
}
document.addEventListener("click", async e => {
  const t = e.target.closest("[data-bot-on],[data-bot-off],[data-bot-mo],[data-bot-mo-novo],[data-bot-esc-nova],[data-bot-esc-del],[data-bot-aus-nova],[data-bot-aus-salvar],[data-bot-aus-canc],[data-bot-aus-ed],[data-bot-aus-canced],[data-bh-salvar],[data-bh-cal],[data-bh-mes],[data-bh-pausa],[data-bh-del],[data-bh-msg]");
  if(!t || t.disabled) return;
  const ds = t.dataset, quem = botQuemSou(), v = id => ($(id) || {}).value || "";
  if(ds.botOn || ds.botOff){ const id = Number(ds.botOn || ds.botOff), on = !!ds.botOn; const a = botPes(D.bot, id); if(a && a.online === on) return; botGravar(() => sb.rpc("atd_online", {p_id: id, p_online: on})); }
  else if(ds.botMo){ botFormMotivo(D.bot, D.bot.mo.find(x => x.id === Number(ds.botMo))); }
  else if(ds.botMoNovo){ botFormMotivo(D.bot, null); }
  else if(ds.botEscNova){
    const ini = v("beIni"), fim = v("beFim") || ini; if(!ini) return alert("Escolha o dia.");
    if(fim < ini) return alert("O fim precisa ser depois do início.");
    const hi = v("beHi"), hf = v("beHf"); if((fim + "T" + (hf || "24:00")) <= (ini + "T" + (hi || "00:00"))) return alert("O fim precisa ser depois do começo.");
    botGravar(() => sb.from("atd_escalas").insert({setor: BOT_SETOR, data_inicio: ini, data_fim: fim, hora_inicio: hi || null, hora_fim: hf || null, atendente_id: Number(v("bePes")), motivo_id: v("beMo") ? Number(v("beMo")) : null, criado_por: quem}));
  }
  else if(ds.botEscDel){ if(confirm("Excluir esta escala?")) botGravar(() => sb.from("atd_escalas").delete().eq("id", Number(ds.botEscDel))); }
  else if(ds.botAusNova || ds.botAusSalvar){
    const ini = v("baIni"), fim = v("baFim"), sub = v("baSub") ? Number(v("baSub")) : null;
    if(!ini || !fim) return alert("Preencha a saída e a volta.");
    if(new Date(fim) <= new Date(ini)) return alert("A volta precisa ser depois da saída.");
    if(ds.botAusNova){ const p = Number(v("baPes")); if(sub === p) return alert("Escolha outra pessoa para receber.");
      botGravar(() => sb.from("atd_ausencias").insert({atendente_id: p, motivo: v("baMot"), inicio: new Date(ini).toISOString(), fim: new Date(fim).toISOString(), substituto_id: sub, criado_por: quem})); }
    else { const id = Number(ds.botAusSalvar), x = D.bot.au.find(a => a.id === id), d = {fim: new Date(fim).toISOString(), motivo: v("baMot"), substituto_id: sub};
      if(x && new Date(x.inicio).getTime() > Date.now()){ d.inicio = new Date(ini).toISOString(); d.atendente_id = Number(v("baPes")); }
      if(sub && sub === (d.atendente_id || (x && x.atendente_id))) return alert("Escolha outra pessoa para receber.");
      botGravar(() => sb.from("atd_ausencias").update(d).eq("id", id), () => { st.botAusEd = null; }); }
  }
  else if(ds.botAusEd){ st.botAusEd = Number(ds.botAusEd); render(true); }
  else if(ds.botAusCanced){ st.botAusEd = null; render(true); }
  else if(ds.botAusCanc){ const id = Number(ds.botAusCanc), x = D.bot.au.find(a => a.id === id); if(!x) return;
    const comecou = new Date(x.inicio).getTime() <= Date.now();
    botGravar(() => sb.from("atd_ausencias").update(comecou ? {fim: new Date().toISOString()} : {status: "cancelada", cancelada_em: new Date().toISOString()}).eq("id", id)); }
  else if(ds.bhSalvar){
    const linhas = []; for(const d of [0, 1, 2, 3, 4, 5, 6]){ const c = document.querySelector('[data-bh-dia="' + d + '"]'); if(!c || !c.checked) continue;
      const i = document.querySelector('[data-bh-ini="' + d + '"]').value, f = document.querySelector('[data-bh-fim="' + d + '"]').value;
      if(!i || !f || f <= i) return alert(BOT_DSEM[d] + ": o fim precisa ser depois do início."); linhas.push({setor: BOT_SETOR, dia_semana: d, inicio: i, fim: f}); }
    botGravar(async () => { const r = await sb.from("atd_horarios").delete().eq("setor", BOT_SETOR); if(r.error) return r; return linhas.length ? sb.from("atd_horarios").insert(linhas) : {}; });
  }
  else if(ds.bhMes){ const b = st.botMes ? new Date(st.botMes + "-01T12:00") : new Date(); b.setDate(1); b.setMonth(b.getMonth() + Number(ds.bhMes)); st.botMes = b.getFullYear() + "-" + String(b.getMonth() + 1).padStart(2, "0"); render(true); }
  else if(ds.bhCal){ botFormDia(D.bot, ds.bhCal); }
  else if(ds.bhPausa){ const k = ds.bhPausa, hi = v("bpIni"), hf = v("bpFim");
    if(!hi || !hf || hf <= hi) return alert("A pausa precisa terminar depois de começar.");
    botGravar(() => sb.from("atd_fechamentos").insert({setor: BOT_SETOR, data: k, data_fim: k, hora_inicio: hi, hora_fim: hf, motivo: v("bpMot") || null, criado_por: quem}), () => botFormDia(D.bot, k)); }
  else if(ds.bhMsg){ botGravar(() => sb.from("atd_setores").update({msg_fechado: v("bhMsg").trim() || null, atualizado_em: new Date().toISOString()}).eq("setor", BOT_SETOR)); }
  else if(ds.bhDel){ if(!confirm("Excluir esta pausa?")) return; const form = t.closest("[data-bh-dia-form]");
    botGravar(() => sb.from("atd_fechamentos").delete().eq("id", Number(ds.bhDel)), form ? () => botFormDia(D.bot, form.dataset.bhDiaForm) : null); }
});
document.addEventListener("submit", e => {
  const f = e.target.closest("[data-bh-dia-form]"); if(!f) return; e.preventDefault();
  const k = f.dataset.bhDiaForm, modo = (f.querySelector('[name="bdModo"]:checked') || {}).value || "semana";
  const ini = $("bdIni").value, fim = $("bdFim").value, ate = ($("bdAte") || {}).value || k;
  if(modo === "horario" && (!ini || !fim || fim <= ini)) return alert("O horário especial precisa terminar depois de começar.");
  if(ate < k) return alert("O \"aplicar até\" precisa ser no mesmo dia ou depois.");
  const dias = []; for(let d = new Date(k + "T12:00"); iso(d) <= ate; d.setDate(d.getDate() + 1)) dias.push(iso(d));
  if(dias.length > 62) return alert("Aplique no máximo 62 dias de uma vez.");
  const linha = dia => ({setor: BOT_SETOR, data: dia, tipo: modo, inicio: modo === "horario" ? ini : null, fim: modo === "horario" ? fim : null, motivo: $("bdMot").value.trim() || null, mensagem: $("bdMsg").value.trim() || null, criado_por: botQuemSou()});
  botGravar(() => modo === "semana" ? sb.from("atd_dias").delete().eq("setor", BOT_SETOR).in("data", dias)
    : sb.from("atd_dias").upsert(dias.map(linha), {onConflict: "setor,data"}), () => $("dlg").close());
});
document.addEventListener("submit", async e => {
  const f = e.target.closest("[data-bot-mo-form]"); if(!f) return;
  e.preventDefault();
  const fd2 = new FormData(f), id = f.dataset.botMoForm, r = [fd2.get("r1"), fd2.get("r2")].filter(Boolean).map(Number);
  const d = {responsavel_id: fd2.get("responsavel_id") ? Number(fd2.get("responsavel_id")) : null, reservas: r, se_ninguem: fd2.get("se_ninguem"), plantao: BOT_EDU && !!fd2.get("plantao"), rodizio: !!fd2.get("rodizio"), apelidos: String(fd2.get("apelidos") || "").split(/[;\n]/).map(x => x.trim()).filter(Boolean), ativo: !!fd2.get("ativo"), atualizado_em: new Date().toISOString(), atualizado_por: botQuemSou()};
  if(!id){ const p = String(fd2.get("problema") || "").trim(); if(!p) return alert("Escreva o assunto."); Object.assign(d, {setor: BOT_SETOR, problema: p, nome: p, ordem: 50}); }
  botGravar(() => id ? sb.from("atd_motivos").update(d).eq("id", Number(id)) : sb.from("atd_motivos").insert(d), () => $("dlg").close());
});

/* ================= Tela: Indicadores ================= */
const BOT_PER = [["7", "7 dias"], ["30", "30 dias"], ["90", "90 dias"], ["mes", "Este mês"], ["mesant", "Mês passado"]];
function botPeriodo(k){ const h = new Date(); h.setHours(12, 0, 0, 0);
  if(k === "mes") return [iso(new Date(h.getFullYear(), h.getMonth(), 1)), iso(h)];
  if(k === "mesant") return [iso(new Date(h.getFullYear(), h.getMonth() - 1, 1)), iso(new Date(h.getFullYear(), h.getMonth(), 0))];
  const i = new Date(h); i.setDate(i.getDate() - (Number(k) || 30) + 1); return [iso(i), iso(h)]; }
function botBarras(l, rot, val, extra){ const mx = Math.max(1, ...l.map(val));
  return '<div class="bt-barras">' + l.map(x => '<div class="bt-barra"><span class="n" title="' + esc(rot(x)) + '">' + esc(rot(x)) + '</span><span class="t"><i style="width:' + Math.max(2, val(x) / mx * 100).toFixed(1) + '%"></i></span><span class="q">' + num(val(x)) + (extra ? extra(x) : '') + '</span></div>').join("") + '</div>'; }
function botDelta(a, b){ if(!b) return a ? ' <span class="pill v">novo</span>' : ''; const d = Math.round((a - b) / b * 100); return d === 0 ? '' : ' <span class="pill ' + (d > 0 ? 'a' : 'v') + '">' + (d > 0 ? '+' : '') + d + '%</span>'; }
TELAS["bot-painel"] = async m => {
  const k = st.botPer || "30", [ini, fim] = botPeriodo(k);
  const {data: r, error} = await sb.rpc("atd_painel", {p_setor: BOT_SETOR, p_ini: ini, p_fim: fim});
  if(error) throw error;
  const dias = (r.por_dia || []).map(d => ({dia: String(d.dia).slice(0, 10), n: d.n})), media = dias.length ? r.total / dias.length : 0, pico = dias.reduce((a, d) => d.n > a.n ? d : a, {n: 0});
  const DS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  m.innerHTML += '<div class="bar">' + BOT_PER.map(([v, n]) => '<button type="button" class="chip" data-bot-per="' + v + '" aria-pressed="' + (k === v) + '">' + n + '</button>').join("") + '<span class="hint">' + esc(botDia(ini)) + ' a ' + esc(botDia(fim)) + '</span></div>'
    + kpis([{n: "Atendimentos abertos no bot", v: r.total, d: botDelta(r.total, r.anterior).replace(/^ /, '') + ' contra o período anterior (' + num(r.anterior) + ')'},
      {n: "Contatos diferentes", v: r.contatos}, {n: "Média por dia", v: media.toFixed(1).replace(".", ",")},
      {n: "Dia com mais atendimentos", v: pico.n ? botDia(pico.dia) : "—", d: pico.n ? num(pico.n) + " atendimentos" : ""},
      {n: "Fora do horário", v: r.com_hora ? Math.round(r.fora_horario / r.com_hora * 100) + "%" : "—", d: num(r.fora_horario) + " chegaram com o atendimento fechado", tom: r.com_hora && r.fora_horario / r.com_hora > .2 ? "mau" : ""},
      {n: "Voltaram no mesmo dia", v: r.repetidos, d: "contatos que abriram mais de um atendimento no dia"}]);
  /* por dia */
  const mx = Math.max(1, ...dias.map(d => d.n));
  m.innerHTML += '<div class="bt-sec"><div><h2>Atendimentos por dia</h2></div></div><div class="bt-painel"><div class="bt-col">' + dias.map(d => { const dt = new Date(d.dia + "T12:00"), fds = dt.getDay() === 0 || dt.getDay() === 6;
      return '<div class="c' + (fds ? ' fds' : '') + '" title="' + esc(botDia(d.dia) + ': ' + d.n) + '"><i style="height:' + (d.n / mx * 100).toFixed(1) + '%"></i><small>' + (dias.length <= 31 ? esc(String(dt.getDate())) : '') + '</small></div>'; }).join("") + '</div></div>';
  /* assuntos e pessoas */
  const pess = r.por_pessoa || [];
  m.innerHTML += '<div class="bt-duas"><div><div class="bt-sec"><div><h2>Por assunto</h2><p>Com a variação contra o período anterior.</p></div></div><div class="bt-painel">'
    + botBarras(r.por_assunto || [], x => x.assunto, x => x.n, x => botDelta(x.n, x.ant)) + '</div></div>'
    + '<div><div class="bt-sec"><div><h2>Por pessoa</h2><p>Para quem o bot mandou cada conversa.</p></div></div><div class="bt-painel">'
    + (pess.length ? pess.map(p => '<div class="bt-item" style="margin-bottom:6px">' + botAv({nome: p.nome, foto: p.foto}, true) + '<div class="tx"><b>' + esc(p.nome) + '</b></div><b>' + num(p.n) + '</b></div>').join("")
      : '<p class="hint" style="margin:0">Começa a contar quando o bot passar a usar esta configuração. Hoje o bot ainda distribui pelos fluxos antigos.</p>') + '</div></div></div>';
  /* quando */
  const dow = [1, 2, 3, 4, 5, 6, 0].map(d => ({d, n: ((r.por_dow || []).find(x => x.dow === d) || {}).n || 0}));
  const hrs = (r.por_hora || []).filter(x => x.n);
  m.innerHTML += '<div class="bt-duas"><div><div class="bt-sec"><div><h2>Por dia da semana</h2></div></div><div class="bt-painel">' + botBarras(dow, x => DS[x.d], x => x.n) + '</div></div>'
    + '<div><div class="bt-sec"><div><h2>Por horário de chegada</h2>' + (r.com_hora < r.total ? '<p>Só os atendimentos com horário registrado.</p>' : '') + '</div></div><div class="bt-painel">' + botBarras(hrs, x => String(x.hora).padStart(2, "0") + "h", x => x.n) + '</div></div></div>';
  if(BOT_EDU) m.innerHTML += '<div class="bt-sec"><div><h2>Cursos e turmas que mais procuram</h2><p>Como o aluno escreveu no bot.</p></div></div><div class="bt-painel">' + botBarras(r.por_curso || [], x => x.curso, x => x.n) + '</div>';
  m.innerHTML += '<p class="hint">Fonte: planilha ' + (BOT_EDU ? '"Relatório de atendimentos Educacional"' : '"Atendimentos setores", aba ' + esc(CORA_SETOR_NOME)) + ', gravada pelo bot Central e copiada para o Cora Wainer a cada 30 minutos. Histórico desde ' + esc(r.desde ? new Date(r.desde).toLocaleDateString("pt-BR") : "—") + '.</p>';
};
document.addEventListener("click", e => { const b = e.target.closest("[data-bot-per]"); if(b){ st.botPer = b.dataset.botPer; render(true); } });
