/* ---------- Bot do atendimento (Educacional) ----------
   Quem atende cada assunto do menu do bot Central, equipe com ausências agendadas, plantões
   lidos do Calendário educacional e o registro das escolhas.
   Tabelas atd_* (SQL em supabase/sql/atendimento_bot.sql). O bot chama o webhook n8n
   "ATENDIMENTO · Escolher atendente do setor" (I9ILVjIxKtPvmUPf), que usa a RPC atd_escolher.
   Ausências: atd_ausencias, aplicadas no bot pelo fluxo de ausências (R8FSheMjxdJF7KbM). */
const BOT_SETOR = "educacional";
const BOT_AUS_MOT = ["Folga", "Férias", "Recesso", "Afastamento"];
const botPode = () => !!EU && P.tem(EU.permissoes, "educacional.bot_editar");
const botDis = () => botPode() ? "" : " disabled";
const botQuando = s => { const d = new Date(s); return isNaN(d) ? "—" : d.toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}).replace(",", ""); };
const botLocal = s => { const d = new Date(s); return iso(d) + "T" + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };

async function botDados(forcar){
  if(D.bot && !forcar) return D.bot;
  const [at, mo, au, stt] = await Promise.all([
    sb.from("atd_atendentes").select("*").eq("setor", BOT_SETOR).order("nome"),
    sb.from("atd_motivos").select("*").eq("setor", BOT_SETOR).order("ordem"),
    sb.from("atd_ausencias").select("*").order("inicio", {ascending: false}).limit(200),
    sb.from("dist_bot_status").select("campo,valor").eq("origem", "central")]);
  [at, mo, au].forEach(r => { if(r.error) throw r.error; });
  const status = {}; (stt.data || []).forEach(s => status[s.campo] = String(s.valor || "").toUpperCase());
  D.bot = {at: at.data || [], mo: mo.data || [], au: au.data || [], status};
  return D.bot;
}
function botAusAgora(b, id){ const n = Date.now(); return b.au.find(a => a.atendente_id === id && a.status !== "cancelada" && a.status !== "concluida" && new Date(a.inicio).getTime() <= n && new Date(a.fim).getTime() > n); }
function botSituacao(b, a){
  if(!a.ativo) return ["Desligada do bot", "r"];
  const aus = botAusAgora(b, a.id); if(aus) return [(aus.motivo || "Ausente") + " até " + botQuando(aus.fim), "a"];
  const s = b.status[a.campo_status]; if(s && s !== "ONLINE") return ["OFFLINE no bot", "r"];
  return ["Disponível", "v"];
}
const botNome = (b, id) => (b.at.find(a => a.id === id) || {}).nome || "—";
function botQuemRecebe(b, m){
  if(!m.ativo) return '<span class="hint">assunto desligado</span>';
  const cand = [m.responsavel_id].concat(m.reservas || []).filter(Boolean);
  for(const id of cand){ const a = b.at.find(x => x.id === id); if(a && botSituacao(b, a)[1] === "v") return '<b>' + esc(a.nome) + '</b>' + (id !== m.responsavel_id ? ' <span class="pill a">reserva</span>' : ''); }
  return m.se_ninguem === "responsavel" && m.responsavel_id ? esc(botNome(b, m.responsavel_id)) + ' <span class="pill r">fica na fila dela</span>' : '<span class="pill r">ninguém</span>';
}

/* ---- Quem atende cada assunto ---- */
TELAS["bot-motivos"] = async m => {
  const b = await botDados(true);
  const ops = (sel, vazio) => '<option value="">' + esc(vazio) + '</option>' + b.at.map(a => '<option value="' + a.id + '"' + (a.id === sel ? " selected" : "") + '>' + esc(a.nome) + '</option>').join("");
  m.innerHTML += '<div class="aviso"><b>Cada assunto tem uma responsável.</b> Se ela estiver OFFLINE ou ausente, a conversa vai para a primeira reserva disponível. Assuntos marcados como Plantão vão para quem está de plantão no Calendário educacional naquele horário.</div>'
    + '<div class="tblw"><table class="dt"><thead><tr><th>Assunto no bot</th><th>Responsável</th><th>Reserva 1</th><th>Reserva 2</th><th>Se ninguém estiver disponível</th><th>Plantão</th><th>Ligado</th><th>Recebe agora</th></tr></thead><tbody>'
    + b.mo.map(x => { const r = x.reservas || []; return '<tr data-bot-mo="' + x.id + '"><td><b>' + esc(x.problema) + '</b></td>'
      + '<td><select class="sel" data-k="responsavel_id"' + botDis() + '>' + ops(x.responsavel_id, "—") + '</select></td>'
      + '<td><select class="sel" data-k="r1"' + botDis() + '>' + ops(r[0], "sem reserva") + '</select></td>'
      + '<td><select class="sel" data-k="r2"' + botDis() + '>' + ops(r[1], "sem reserva") + '</select></td>'
      + '<td><select class="sel" data-k="se_ninguem"' + botDis() + '><option value="responsavel"' + (x.se_ninguem === "responsavel" ? " selected" : "") + '>Fica na fila da responsável</option><option value="nenhum"' + (x.se_ninguem === "nenhum" ? " selected" : "") + '>Ninguém (bot usa o caminho antigo)</option></select></td>'
      + '<td class="c"><input type="checkbox" data-k="plantao"' + (x.plantao ? " checked" : "") + botDis() + '></td>'
      + '<td class="c"><input type="checkbox" data-k="ativo"' + (x.ativo ? " checked" : "") + botDis() + '></td>'
      + '<td>' + botQuemRecebe(b, x) + '</td></tr>'; }).join("")
    + '</tbody></table></div>'
    + (botPode() ? '<div class="bar" style="margin-top:12px"><button class="btn primary" type="button" data-bot-salvar-mo="1">Salvar assuntos</button>'
      + '<input id="botNovoMo" placeholder="Novo assunto (igual ao valor do campo Problema no bot)" style="min-width:320px"><button class="btn" type="button" data-bot-novo-mo="1">Adicionar assunto</button>'
      + '<span class="hint" id="botMsg"></span></div>' : '<p class="hint">Só leitura: para alterar é preciso a permissão "Editar o bot do atendimento".</p>');
};

/* ---- Equipe e ausências ---- */
TELAS["bot-equipe"] = async m => {
  const b = await botDados(true);
  const amanha = new Date(); amanha.setDate(amanha.getDate() + 1);
  m.innerHTML += '<div class="aviso"><b>Ausência agendada:</b> na hora marcada a pessoa fica OFFLINE no bot e as conversas dos assuntos dela vão para a reserva; no fim volta ONLINE sozinha (confere a cada 5 minutos). Não registre atestado ou motivo de saúde.</div>'
    + '<div class="tblw"><table class="dt"><thead><tr><th>Pessoa</th><th>Nome no bot</th><th>Campo no bot</th><th>Situação agora</th><th>Assuntos como responsável</th><th>No bot</th></tr></thead><tbody>'
    + b.at.map(a => { const s = botSituacao(b, a); const n = b.mo.filter(x => x.responsavel_id === a.id && x.ativo).map(x => x.problema);
      return '<tr><td><b>' + esc(a.nome) + '</b><div class="hint">' + esc(a.login) + '</div></td><td>' + esc(a.nome_bot) + '</td><td>' + esc(a.campo_status || "—") + ' <span class="hint">' + esc(b.status[a.campo_status] || "") + '</span></td><td><span class="pill ' + s[1] + '">' + esc(s[0]) + '</span></td><td>' + (n.length ? esc(n.join(", ")) : '<span class="hint">nenhum</span>') + '</td>'
        + '<td>' + (botPode() ? '<button class="btn" type="button" data-bot-ativa="' + a.id + '" data-v="' + (!a.ativo) + '">' + (a.ativo ? "Tirar do bot" : "Voltar ao bot") + '</button>' : (a.ativo ? "Sim" : "Não")) + '</td></tr>'; }).join("")
    + '</tbody></table></div>';
  const ed = st.botAusEd ? b.au.find(x => x.id === st.botAusEd && (x.status === "agendada" || x.status === "em_andamento")) : null; if(!ed) st.botAusEd = null;
  const comecou = ed && new Date(ed.inicio).getTime() <= Date.now(), trava = comecou ? " disabled" : "";
  m.innerHTML += '<h2 style="margin-top:22px">Ausências agendadas</h2>' + (botPode() ? (ed ? '<p class="hint">Editando a ausência de <b>' + esc(botNome(b, ed.atendente_id)) + '</b>' + (comecou ? ': já começou, dá para mudar a volta e o tipo.' : '.') + '</p>' : '')
    + '<div class="bar"><select class="sel" id="baPessoa"' + trava + '>' + b.at.map(a => '<option value="' + a.id + '"' + (ed && ed.atendente_id === a.id ? " selected" : "") + '>' + esc(a.nome) + '</option>').join("") + '</select>'
    + '<label class="hint">OFFLINE a partir de <input type="datetime-local" id="baIni" value="' + (ed ? botLocal(ed.inicio) : iso(new Date()) + "T18:00") + '"' + trava + '></label>'
    + '<label class="hint">volta ONLINE em <input type="datetime-local" id="baFim" value="' + (ed ? botLocal(ed.fim) : iso(amanha) + "T08:00") + '"></label>'
    + '<select class="sel" id="baMot">' + BOT_AUS_MOT.map(x => '<option' + (ed && ed.motivo === x ? " selected" : "") + '>' + x + '</option>').join("") + '</select>'
    + (ed ? '<button class="btn primary" type="button" data-bot-aus-salvar="' + ed.id + '">Salvar alterações</button><button class="btn" type="button" data-bot-aus-canced="1">Cancelar edição</button>' : '<button class="btn primary" type="button" data-bot-aus-nova="1">Agendar ausência</button>')
    + '</div>' : '');
  const n = Date.now(), sit = a => a.status === "cancelada" ? ["Cancelada", ""] : (a.status === "concluida" || new Date(a.fim).getTime() <= n) ? ["Concluída", ""] : new Date(a.inicio).getTime() <= n ? ["Em andamento", "a"] : ["Agendada", "v"];
  const lista = b.au.filter(a => a.status === "agendada" || a.status === "em_andamento" || new Date(a.fim).getTime() > n - 14 * 864e5);
  m.innerHTML += lista.length ? '<div class="tblw"><table class="dt"><thead><tr><th>Pessoa</th><th>OFFLINE a partir de</th><th>Volta ONLINE em</th><th>Tipo</th><th>Situação</th><th></th></tr></thead><tbody>'
    + lista.map(a => { const s = sit(a), ativa = s[0] === "Agendada" || s[0] === "Em andamento";
      return '<tr><td><b>' + esc(botNome(b, a.atendente_id)) + '</b></td><td>' + botQuando(a.inicio) + '</td><td>' + botQuando(a.fim) + '</td><td>' + esc(a.motivo) + '</td><td><span class="pill ' + s[1] + '">' + s[0] + '</span></td><td>'
        + (ativa && botPode() ? '<button class="btn" type="button" data-bot-aus-ed="' + a.id + '">Editar</button> <button class="btn" type="button" data-bot-aus-canc="' + a.id + '">' + (s[0] === "Em andamento" ? "Encerrar agora" : "Cancelar") + '</button>' : '') + '</td></tr>'; }).join("")
    + '</tbody></table></div>' : '<p class="hint">Nenhuma ausência agendada.</p>';
};

/* ---- Plantões (Calendário educacional) ---- */
TELAS["bot-plantao"] = async m => {
  const b = await botDados();
  const {data, error} = await sb.from("cora_calendario").select('"IDEvento","DataEvento","PlantaoInicio","PlantaoFim","Suporte","TituloEvento","TipoEvento","StatusEvento"').neq("PlantaoInicio", "");
  if(error) throw error;
  const h0 = new Date(); h0.setHours(0, 0, 0, 0); const ate = new Date(h0); ate.setDate(ate.getDate() + 30);
  const l = (data || []).map(x => Object.assign({}, x, {d: dataBR(x.DataEvento)})).filter(x => x.d && x.d >= h0 && x.d <= ate && x.PlantaoFim && !/cancel/i.test(x.StatusEvento || ""))
    .sort((a, c) => a.d - c.d || String(a.PlantaoInicio).localeCompare(String(c.PlantaoInicio)));
  const porLogin = {}; b.at.forEach(a => porLogin[String(a.login).toLowerCase()] = a);
  const agora = new Date(), hhmm = String(agora.getHours()).padStart(2, "0") + ":" + String(agora.getMinutes()).padStart(2, "0");
  const ativo = x => x.d.toDateString() === agora.toDateString() && hhmm >= String(x.PlantaoInicio).slice(0, 5) && hhmm < String(x.PlantaoFim).slice(0, 5);
  const agoraL = l.filter(ativo);
  m.innerHTML += '<div class="aviso"><b>O plantão vem do Calendário educacional:</b> o campo Suporte do evento e o horário de plantão (início e fim). Nesse horário o bot pergunta se a dúvida é sobre a aula do dia e manda para quem está de plantão. Para mudar, edite o evento no Calendário.</div>'
    + kpis([{n: "De plantão agora", v: agoraL.length ? (porLogin[String(agoraL[0].Suporte).toLowerCase()] || {}).nome || agoraL[0].Suporte : "Ninguém"}, {n: "Plantões nos próximos 30 dias", v: l.length}])
    + (l.length ? '<div class="tblw"><table class="dt"><thead><tr><th>Dia</th><th>Plantão</th><th>Quem atende</th><th>Evento</th></tr></thead><tbody>'
    + l.map(x => { const a = porLogin[String(x.Suporte || "").toLowerCase()];
      return '<tr' + (ativo(x) ? ' style="font-weight:700"' : '') + '><td>' + esc(fd(x.d)) + '</td><td>' + esc(String(x.PlantaoInicio).slice(0, 5)) + ' às ' + esc(String(x.PlantaoFim).slice(0, 5)) + (ativo(x) ? ' <span class="pill v">agora</span>' : '') + '</td><td>'
        + (a ? esc(a.nome) : '<span class="pill r">' + esc(x.Suporte || "sem suporte") + ' não está na equipe do bot</span>') + '</td><td><a href="#" data-ev="' + esc(x.IDEvento) + '">' + esc(String(x.TituloEvento || "").replace(/\s+/g, " ")) + '</a> <span class="hint">' + esc(x.TipoEvento || "") + '</span></td></tr>'; }).join("")
    + '</tbody></table></div>' : '<p class="hint">Nenhum plantão nos próximos 30 dias.</p>');
};

/* ---- Registro ---- */
const BOT_REGRA = {responsavel: "Responsável", reserva: "Reserva", plantao: "Plantão", responsavel_indisponivel: "Responsável indisponível (fila dela)", sem_atendente: "Ninguém", sem_plantao: "Sem plantão"};
TELAS["bot-registro"] = async m => {
  const {data, error} = await sb.from("atd_decisoes").select("*").eq("setor", BOT_SETOR).order("criado_em", {ascending: false}).limit(300);
  if(error) throw error;
  const l = (data || []).filter(x => x.acao === "escolher");
  const por = contar(l, x => x.nome_bot || "Ninguém");
  m.innerHTML += kpis([{n: "Conversas registradas", v: l.length}].concat(por.slice(0, 5).map(([k, v]) => ({n: k, v}))))
    + (l.length ? tabelaHtml([["Quando", x => botQuando(x.criado_em)], ["Assunto", x => esc(x.problema || "")], ["Foi para", x => '<b>' + esc(x.nome_bot || "—") + '</b>'], ["Regra", x => esc(BOT_REGRA[x.regra] || x.regra || "")], ["Contato", x => '<span class="hint">' + esc(String(x.telefone || "").slice(-4) ? "final " + String(x.telefone).slice(-4) : "—") + '</span>']], l)
      : '<p class="hint">Ainda não há conversas registradas: o registro começa quando o bot passar a consultar esta configuração.</p>');
};

/* ---- ações ---- */
async function botGravar(fn, msg){
  try{ const {error} = await fn(); if(error) throw error; delete D.bot; await render(true); const el = $("botMsg"); if(el && msg) el.textContent = msg; }
  catch(err){ alert("Não consegui salvar: " + (err.message || err)); }
}
document.addEventListener("click", async e => {
  if(!e.target.closest("[data-bot-salvar-mo],[data-bot-novo-mo],[data-bot-ativa],[data-bot-aus-nova],[data-bot-aus-salvar],[data-bot-aus-canc],[data-bot-aus-ed],[data-bot-aus-canced]")) return;
  const quem = (EU && (EU.email || EU.nome)) || "portal";
  const t = e.target.closest("button");
  if(t.dataset.botSalvarMo){
    const linhas = [...document.querySelectorAll("[data-bot-mo]")].map(tr => { const g = k => tr.querySelector('[data-k="' + k + '"]');
      const r = [g("r1").value, g("r2").value].filter(Boolean).map(Number);
      return {id: Number(tr.dataset.botMo), responsavel_id: g("responsavel_id").value ? Number(g("responsavel_id").value) : null, reservas: r, se_ninguem: g("se_ninguem").value, plantao: g("plantao").checked, ativo: g("ativo").checked, atualizado_em: new Date().toISOString(), atualizado_por: quem}; });
    t.disabled = true;
    botGravar(async () => { for(const x of linhas){ const {id, ...d} = x; const r = await sb.from("atd_motivos").update(d).eq("id", id); if(r.error) return r; } return {}; }, "Assuntos salvos. Valem para a próxima conversa.");
  } else if(t.dataset.botNovoMo){
    const p = ($("botNovoMo").value || "").trim(); if(!p) return alert("Escreva o assunto exatamente como o bot grava no campo Problema.");
    botGravar(() => sb.from("atd_motivos").insert({setor: BOT_SETOR, problema: p, nome: p, ordem: 50, atualizado_por: quem}), "Assunto adicionado.");
  } else if(t.dataset.botAtiva){
    botGravar(() => sb.from("atd_atendentes").update({ativo: t.dataset.v === "true", atualizado_em: new Date().toISOString(), atualizado_por: quem}).eq("id", Number(t.dataset.botAtiva)));
  } else if(t.dataset.botAusNova || t.dataset.botAusSalvar){
    const ini = $("baIni").value, fim = $("baFim").value, mot = $("baMot").value;
    if(!fim || !ini) return alert("Preencha o início e a volta.");
    if(new Date(fim) <= new Date(ini)) return alert("A volta precisa ser depois do início.");
    if(t.dataset.botAusNova) botGravar(() => sb.from("atd_ausencias").insert({atendente_id: Number($("baPessoa").value), inicio: new Date(ini).toISOString(), fim: new Date(fim).toISOString(), motivo: mot, criado_por: quem}));
    else { const id = Number(t.dataset.botAusSalvar), x = (D.bot.au || []).find(a => a.id === id), d = {fim: new Date(fim).toISOString(), motivo: mot};
      if(x && new Date(x.inicio).getTime() > Date.now()){ d.inicio = new Date(ini).toISOString(); d.atendente_id = Number($("baPessoa").value); }
      st.botAusEd = null; botGravar(() => sb.from("atd_ausencias").update(d).eq("id", id)); }
  } else if(t.dataset.botAusEd){ st.botAusEd = Number(t.dataset.botAusEd); render(true); }
  else if(t.dataset.botAusCanced){ st.botAusEd = null; render(true); }
  else if(t.dataset.botAusCanc){
    const id = Number(t.dataset.botAusCanc), x = (D.bot.au || []).find(a => a.id === id); if(!x) return;
    const comecou = new Date(x.inicio).getTime() <= Date.now();
    botGravar(() => sb.from("atd_ausencias").update(comecou ? {fim: new Date().toISOString()} : {status: "cancelada", cancelada_em: new Date().toISOString()}).eq("id", id));
  }
});
