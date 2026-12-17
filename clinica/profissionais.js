/* Clínica: perfil do profissional (dados, horários de atendimento, horários fechados e repasse).
   A recepção (agenda/cadastros) vê e edita todos; o psicólogo edita os próprios horários pela "Minha agenda". */
(function(){
"use strict";
const CL = window.CL, sb = CL.sb, esc = CL.esc, $ = CL.$, ic = k => CL.ic(k);
const P = {aba: "dados"};
const SEMANA = [1, 2, 3, 4, 5, 6, 0]; // segunda a domingo
const podeHorarios = id => CL.pode.agenda || CL.pode.cad || !!(CL.euPro && CL.euPro.id === id);
const podeDados = () => CL.pode.cad;
const podeRepasse = () => CL.pode.fin || CL.pode.cad;

CL.fichaPro = async (id, aba) => {
  if(aba) P.aba = aba;
  let p = {status: "Ativo", atende_online: true, atende_presencial: true, duracao_min: CL.cad.cfg.duracao || 50};
  if(id){ const r = await sb.from("clin_profissionais").select("*").eq("id", id).maybeSingle(); if(r.error || !r.data){ alert("Não encontrei o profissional."); return; } p = r.data; }
  const novo = !p.id;
  const abas = novo ? [["dados", "Dados"]] : [["dados", "Dados"], ["horarios", "Horários de atendimento"], ["fechados", "Horários fechados"], podeRepasse() ? ["repasse", "Repasse"] : null].filter(Boolean);
  if(!abas.some(a => a[0] === P.aba)) P.aba = abas[0][0];
  const ini = String(p.nome || "?").trim().split(/\s+/); const sig = ((ini[0] || "?")[0] + (ini.length > 1 ? ini[ini.length - 1][0] : "")).toUpperCase();
  const eu = CL.euPro && CL.euPro.id === p.id;
  let h = '<div class="pac-cab"><span class="pac-av">' + esc(novo ? "+" : sig) + '</span><div class="pac-tit"><h2>' + esc(p.nome || "Novo profissional") + '</h2>'
    + (novo ? '<p class="hint" style="margin:0">Preencha os dados e salve. Depois dá para configurar os horários, as folgas e o repasse.</p>'
      : '<div class="pac-tags"><span class="pill' + (p.status === "Ativo" ? " v" : "") + '">' + esc(p.status) + '</span>' + (p.conselho ? '<span class="pill">' + esc(p.conselho) + '</span>' : '')
        + '<span class="pill">' + [p.atende_presencial ? "presencial" : "", p.atende_online ? "online" : ""].filter(Boolean).join(" e ") + '</span><span class="pac-id">' + esc(p.id) + (eu ? " · você" : "") + '</span></div>') + '</div></div>'
    + '<div class="seg abas">' + abas.map(([k, n]) => '<button type="button" data-pro-aba="' + k + '" data-id="' + esc(p.id || "") + '" aria-pressed="' + (P.aba === k) + '">' + n + '</button>').join("") + '</div><div id="pro-corpo"></div>';
  CL.abrir(h);
  const c = $("pro-corpo");
  if(P.aba === "dados") return abaDados(c, p, novo);
  if(P.aba === "horarios") return abaHorarios(c, p);
  if(P.aba === "fechados") return abaFechados(c, p);
  if(P.aba === "repasse") return abaRepasse(c, p);
};

/* ---------- dados ---------- */
async function abaDados(c, p, novo){
  const pode = podeDados(), dis = pode ? "" : " disabled";
  let dados = null;
  if(!novo && podeRepasse()){ const r = await sb.from("clin_profissionais_dados").select("*").eq("profissional_id", p.id).maybeSingle(); dados = r.data || {}; }
  if(novo && podeRepasse()) dados = {};
  const I = (n, extra) => '<input name="' + n + '" value="' + esc(p[n] == null ? "" : p[n]) + '"' + (extra || "") + dis + '>';
  const D = (n, extra) => '<input name="d_' + n + '" value="' + esc(dados && dados[n] != null ? dados[n] : "") + '"' + (extra || "") + dis + '>';
  const bloco = (i, t, html) => '<section class="pac-bloco"><h3>' + ic(i) + esc(t) + '</h3><div class="form-g">' + html + '</div></section>';
  const liga = (n, rot, i) => '<button type="button" class="opc-b" data-liga="' + n + '" aria-pressed="' + (p[n] !== false) + '"' + dis + '>' + ic(i) + '<span>' + rot + '</span></button>';
  c.innerHTML = '<form id="f-pro">'
    + bloco("pro", "Identificação", CL.campo("Nome completo", I("nome", " required"), 1) + CL.campo("Tipo", '<select name="tipo"' + dis + '>' + CL.opts(["Psicólogo", "Psiquiatra", "Neuropsicólogo", "Estagiário", "Supervisor", "Outro"], p.tipo || "Psicólogo") + '</select>')
      + CL.campo("Conselho (CRP/CRM)", I("conselho")) + CL.campo("Especialidade", I("especialidade"), 1)
      + CL.campo("Situação", '<select name="status"' + dis + '>' + CL.opts(["Ativo", "Férias", "Inativo"], p.status) + '</select>'))
    + bloco("bell", "Contato e acesso ao CORA Wainer", CL.campo("E-mail", I("email", ' type="email"')) + CL.campo("Telefone / WhatsApp", I("telefone", ' inputmode="tel"'))
      + CL.campo("E-mail de login no CORA Wainer (se for outro)", I("email_login", ' type="email"'), 1)
      + '<p class="hint larga" style="margin:0">Com esse e-mail no CORA Wainer e o acesso "Minha agenda" (em Configurações gerais), o profissional vê a própria agenda e marca os horários em que atende e os que fecha.</p>')
    + bloco("cal", "Atendimento", CL.campo("Duração padrão da sessão (min)", I("duracao_min", ' type="number" min="10" max="240" step="5"'))
      + '<div class="larga"><div class="ses-sub">Como atende</div><div class="opc">' + liga("atende_presencial", "Presencial", "presencial") + liga("atende_online", "Online", "online") + '</div></div>')
    + (dados ? bloco("valor", "Dados para nota e pagamento (só financeiro)", CL.campo("CPF", D("cpf", ' inputmode="numeric"')) + CL.campo("Chave Pix", D("pix"))
      + CL.campo("Endereço", D("logradouro"), 1) + CL.campo("Número", D("numero")) + CL.campo("Complemento", D("complemento")) + CL.campo("Bairro", D("bairro")) + CL.campo("Cidade", D("cidade")) + CL.campo("UF", D("uf", ' maxlength="2"')) + CL.campo("CEP", D("cep", ' inputmode="numeric"'))) : '')
    + '<div class="acoes pac-rodape">' + (pode ? '<button class="btn primary" type="submit">' + (novo ? "Salvar e configurar horários" : "Salvar") + '</button>' : '<span class="hint">Só quem tem "Cadastros e configurações" altera os dados. Os horários ficam nas outras abas.</span>')
    + '<button class="btn ghost" type="button" data-fechar>Fechar</button><span class="msg" id="fpr-msg"></span></div></form>';
  const f = $("f-pro"); if(!pode) return;
  f.querySelectorAll("[data-liga]").forEach(b => b.onclick = () => b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true")));
  f.onsubmit = async ev => {
    ev.preventDefault(); const o = CL.lerForm(ev.target), msg = $("fpr-msg");
    const reg = {nome: o.nome, tipo: o.tipo || null, conselho: o.conselho || null, especialidade: o.especialidade || null, status: o.status, email: (o.email || "").toLowerCase() || null, telefone: o.telefone || null,
      email_login: (o.email_login || "").toLowerCase() || null, duracao_min: o.duracao_min ? Number(o.duracao_min) : null,
      atende_presencial: f.querySelector('[data-liga="atende_presencial"]').getAttribute("aria-pressed") === "true", atende_online: f.querySelector('[data-liga="atende_online"]').getAttribute("aria-pressed") === "true"};
    if(!reg.atende_presencial && !reg.atende_online){ msg.textContent = "Marque presencial, online ou os dois."; return; }
    msg.textContent = "Salvando…";
    const r = novo ? await sb.from("clin_profissionais").insert(reg).select("id").single() : await sb.from("clin_profissionais").update(reg).eq("id", p.id).select("id").single();
    if(r.error){ msg.textContent = r.error.message; return; }
    if(dados){ const d = {profissional_id: r.data.id}; ["cpf", "pix", "logradouro", "numero", "complemento", "bairro", "cidade", "uf", "cep"].forEach(n => d[n] = o["d_" + n] || null);
      const r2 = await sb.from("clin_profissionais_dados").upsert(d); if(r2.error){ msg.textContent = r2.error.message; return; } }
    await CL.carregarCadastros();
    CL.toast(novo ? "Profissional cadastrado. Agora os horários." : "Dados salvos");
    if(novo) CL.fichaPro(r.data.id, "horarios"); else CL.fichaPro(r.data.id, "dados");
    if(CL.rota().r === "cadastros") CL.render();
  };
}

/* ---------- horários de atendimento (disponibilidade semanal) ---------- */
async function abaHorarios(c, p){
  const pode = podeHorarios(p.id);
  const {data, error} = await sb.from("clin_disponibilidade").select("*").eq("profissional_id", p.id).order("inicio");
  if(error){ c.innerHTML = '<div class="empty">' + esc(CL.erro(error)) + '</div>'; return; }
  const l = data || [];
  const salaNome = id => id ? CL.sala(id).nome : "";
  c.innerHTML = '<p class="hint">Os horários em que ' + esc(CL.curto(p.nome)) + ' atende, toda semana. Na agenda eles aparecem em destaque e os horários livres para marcar seguem esses períodos.</p>'
    + '<div class="sem-disp">' + SEMANA.map(d => { const ds = l.filter(x => Number(x.dia_semana) === d);
      return '<div class="sd-dia' + (ds.length ? '' : ' vazio') + '"><b>' + CL.DIAS[d] + '</b><div class="sd-faixas">' + (ds.length ? ds.map(x => '<span class="sd-faixa' + (x.ativa ? '' : ' off') + '">' + ic(x.modalidade === "Online" ? "online" : "hora")
        + CL.hm(x.inicio) + '–' + CL.hm(x.fim) + (x.sala_id || x.modalidade ? '<small>' + esc([salaNome(x.sala_id), x.modalidade && x.modalidade !== "Presencial" ? x.modalidade.toLowerCase() : ""].filter(Boolean).join(" · ")) + '</small>' : '')
        + (pode ? '<button type="button" class="sd-x" data-disp-del="' + esc(x.id) + '" aria-label="Remover">×</button>' : '') + '</span>').join("") : '<span class="hint">não atende</span>') + '</div></div>'; }).join("") + '</div>'
    + (pode ? '<form id="f-disp" class="pac-bloco"><h3>' + ic("mais") + 'Adicionar horário</h3>'
      + '<div class="ses-sub">Dias</div><div class="opc" data-opc="dias">' + SEMANA.map(d => '<button type="button" class="opc-b" data-v="' + d + '" aria-pressed="false">' + CL.DIAS[d].slice(0, 3) + '</button>').join("")
      + '<button type="button" class="opc-b" data-dias-uteis>Seg a sex</button></div>'
      + '<div class="form-g">' + CL.campo("Das", '<input type="time" name="inicio" required step="900" value="08:00">') + CL.campo("Até", '<input type="time" name="fim" required step="900" value="12:00">')
      + CL.campo("Atendimento", '<select name="modalidade">' + CL.opts(["Presencial", "Online", "Presencial e online"], p.atende_presencial === false ? "Online" : "Presencial") + '</select>')
      + CL.campo("Sala preferencial", '<select name="sala_id">' + CL.opts(CL.cad.salas.filter(s => s.status === "Ativa").map(s => [s.id, s.nome]), "", "—") + '</select>') + '</div>'
      + '<div class="acoes"><button class="btn primary btn-ic" type="submit">' + ic("conf") + 'Adicionar</button><span class="msg" id="fd-msg"></span></div></form>' : '<p class="hint">Só a recepção ou o próprio profissional alteram.</p>');
  const f = $("f-disp"); if(!f) return;
  f.addEventListener("click", e => {
    const b = e.target.closest('[data-opc="dias"] .opc-b'); if(!b) return;
    if(b.hasAttribute("data-dias-uteis")){ f.querySelectorAll('[data-opc="dias"] [data-v]').forEach(x => x.setAttribute("aria-pressed", String(["1", "2", "3", "4", "5"].includes(x.dataset.v)))); return; }
    b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true"));
  });
  f.onsubmit = async ev => {
    ev.preventDefault(); const o = CL.lerForm(ev.target), msg = $("fd-msg");
    const dias = [...f.querySelectorAll('[data-opc="dias"] [data-v][aria-pressed="true"]')].map(b => Number(b.dataset.v));
    if(!dias.length){ msg.textContent = "Escolha pelo menos um dia."; return; }
    if(CL.min(o.fim) <= CL.min(o.inicio)){ msg.textContent = "O fim tem que ser depois do início."; return; }
    const cruza = dias.filter(d => l.some(x => Number(x.dia_semana) === d && CL.min(x.inicio) < CL.min(o.fim) && CL.min(o.inicio) < CL.min(x.fim)));
    if(cruza.length){ msg.textContent = "Já existe horário que cruza com esse em: " + cruza.map(d => CL.DIAS[d]).join(", ") + "."; return; }
    msg.textContent = "Salvando…";
    const r = await sb.from("clin_disponibilidade").insert(dias.map(d => ({profissional_id: p.id, dia_semana: d, inicio: o.inicio, fim: o.fim, modalidade: o.modalidade, sala_id: o.sala_id || null, ativa: true})));
    if(r.error){ msg.textContent = r.error.message; return; }
    CL.toast("Horário adicionado"); CL.fichaPro(p.id, "horarios"); if(["agenda", "minha"].includes(CL.rota().r)) CL.render();
  };
}

/* ---------- horários fechados (bloqueios do profissional) ---------- */
CL.formFechar = (pro, preset) => { // usado também a partir da agenda
  preset = preset || {};
  const dia = preset.data || CL.hoje();
  CL.abrir('<div class="ses-cab"><div class="ses-data ses-novo">' + ic("desm") + '</div><div><h2>Fechar horário</h2><p class="hint" style="margin:0">' + esc(CL.pro(pro).nome) + ': ninguém marca sessão nesse período.</p></div></div>' + formFecharHtml(dia, preset)
    + '<div class="acoes"><button class="btn ghost" type="button" data-fechar>Cancelar</button></div>');
  ligarFormFechar(pro, () => { CL.fechar(); CL.render(); });
};
const formFecharHtml = (dia, preset) => '<form id="f-fech" class="pac-bloco"><h3>' + ic("mais") + 'Fechar um período</h3>'
  + '<div class="opc" data-opc="fech-tipo"><button type="button" class="opc-b" data-v="horario" aria-pressed="' + !!preset.hora + '">' + ic("hora") + '<span>Algumas horas</span></button><button type="button" class="opc-b" data-v="dia" aria-pressed="' + !preset.hora + '">' + ic("cal") + '<span>Dia inteiro ou vários dias</span></button></div>'
  + '<div class="form-g">' + CL.campo("De", '<input type="date" name="data_ini" required value="' + dia + '">') + CL.campo("Até", '<input type="date" name="data_fim" required value="' + dia + '">')
  + '<label class="fech-h"' + (preset.hora ? '' : ' hidden') + '><span>Das</span><input type="time" name="inicio" step="900" value="' + esc(preset.hora || "12:00") + '"></label>'
  + '<label class="fech-h"' + (preset.hora ? '' : ' hidden') + '><span>Até</span><input type="time" name="fim" step="900" value="' + esc(preset.hora ? CL.hhmm(CL.min(preset.hora) + 60) : "13:00") + '"></label>'
  + CL.campo("Motivo", '<input name="motivo" required placeholder="Férias, consulta médica, curso, almoço…">', 1) + '</div>'
  + '<div class="opc opc-curta">' + ["Férias", "Folga", "Almoço", "Curso", "Particular"].map(m => '<button type="button" class="opc-b" data-motivo="' + m + '">' + m + '</button>').join("") + '</div>'
  + '<div class="acoes"><button class="btn primary btn-ic" type="submit">' + ic("conf") + 'Fechar período</button><span class="msg" id="ff-msg"></span></div></form>';
function ligarFormFechar(pro, depois){
  const f = $("f-fech"); if(!f) return;
  f.addEventListener("click", e => {
    const t = e.target.closest('[data-opc="fech-tipo"] .opc-b'); if(t){ f.querySelectorAll('[data-opc="fech-tipo"] .opc-b').forEach(b => b.setAttribute("aria-pressed", String(b === t))); f.querySelectorAll(".fech-h").forEach(x => x.hidden = t.dataset.v !== "horario"); return; }
    const m = e.target.closest("[data-motivo]"); if(m){ f.motivo.value = m.dataset.motivo; }
  });
  f.data_ini.onchange = () => { if(f.data_fim.value < f.data_ini.value) f.data_fim.value = f.data_ini.value; };
  f.onsubmit = async ev => {
    ev.preventDefault(); const o = CL.lerForm(ev.target), msg = $("ff-msg");
    const horas = f.querySelector('[data-opc="fech-tipo"] [data-v="horario"]').getAttribute("aria-pressed") === "true";
    if(o.data_fim < o.data_ini){ msg.textContent = "A data final é antes da inicial."; return; }
    if(horas && CL.min(o.fim) <= CL.min(o.inicio)){ msg.textContent = "O fim tem que ser depois do início."; return; }
    msg.textContent = "Salvando…";
    const r = await sb.from("clin_bloqueios").insert({tipo: "Profissional", profissional_id: pro, data_ini: o.data_ini, data_fim: o.data_fim, dia_inteiro: !horas, inicio: horas ? o.inicio : null, fim: horas ? o.fim : null, motivo: o.motivo});
    if(r.error){ msg.textContent = r.error.message; return; }
    const {count} = await sb.from("clin_sessoes").select("id", {count: "exact", head: true}).eq("profissional_id", pro).gte("data", o.data_ini).lte("data", o.data_fim).in("status", ["Agendado", "Confirmado"]);
    CL.toast("Período fechado" + (count ? ". Atenção: há " + count + " sessão(ões) marcada(s) nesses dias." : ""));
    depois();
  };
}
async function abaFechados(c, p){
  const pode = podeHorarios(p.id);
  const {data, error} = await sb.from("clin_bloqueios").select("*").or("profissional_id.eq." + p.id + ",tipo.eq.Geral").gte("data_fim", CL.addDias(CL.hoje(), -30)).order("data_ini");
  if(error){ c.innerHTML = '<div class="empty">' + esc(CL.erro(error)) + '</div>'; return; }
  const l = data || [];
  c.innerHTML = '<p class="hint">Férias, folgas e horários em que ' + esc(CL.curto(p.nome)) + ' não atende. Aparecem hachurados na agenda e ficam fora dos horários livres para marcar.</p>'
    + CL.tabela([["Período", x => '<b>' + CL.fd(x.data_ini) + (x.data_fim !== x.data_ini ? " a " + CL.fd(x.data_fim) : "") + '</b><br><small>' + (x.dia_inteiro ? "dia inteiro" : CL.hm(x.inicio) + "–" + CL.hm(x.fim)) + '</small>'],
      ["Motivo", x => esc(x.motivo || "—") + (x.tipo === "Geral" ? ' <small class="suave">(clínica toda)</small>' : '')], ["Quem fechou", x => esc(x.criado_por || "—")],
      ["", x => pode && x.tipo !== "Geral" ? '<button type="button" class="btn small ghost mau" data-bloq-del="' + esc(x.id) + '" data-pro="' + esc(p.id) + '">Reabrir</button>' : '']], l, "Nenhum horário fechado.")
    + (pode ? formFecharHtml(CL.hoje(), {}) : '');
  if(pode) ligarFormFechar(p.id, () => { CL.fichaPro(p.id, "fechados"); if(["agenda", "minha"].includes(CL.rota().r)) CL.render(); });
}

/* ---------- repasse ---------- */
async function abaRepasse(c, p){
  const {data} = await sb.from("clin_regras_repasse").select("*").eq("profissional_id", p.id).order("ativo", {ascending: false});
  CL._regrasPro = data || [];
  c.innerHTML = '<p class="hint">Quanto do valor de cada sessão recebida vai para ' + esc(CL.curto(p.nome)) + '. A regra do serviço vale antes da regra para todos os serviços.</p>'
    + CL.tabela([["Serviço", x => esc(x.servico_id ? CL.serv(x.servico_id).nome : "Todos")], ["Repasse", x => x.tipo === "Percentual" ? Math.round(Number(x.percentual || 0) * 1000) / 10 + "% do valor" : CL.R$(x.valor_fixo) + " por sessão"],
      ["Vigência", x => (x.inicio ? CL.fd(x.inicio) : "sempre") + (x.fim ? " a " + CL.fd(x.fim) : "")], ["Situação", x => x.ativo ? '<span class="pill v">Ativa</span>' : '<span class="pill">Inativa</span>'],
      ["", x => '<button type="button" class="btn small" data-regra-ed="' + esc(x.id) + '">Editar</button>']], CL._regrasPro, "Nenhuma regra: sem regra, o repasse não é calculado.")
    + '<div class="acoes"><button type="button" class="btn primary btn-ic" data-regra-nova="' + esc(p.id) + '">' + ic("mais") + 'Nova regra</button></div>';
}

/* ---------- eventos ---------- */
document.addEventListener("click", async e => {
  const t = e.target;
  const pa = t.closest("[data-pro-aba]"); if(pa){ if(pa.dataset.id) CL.fichaPro(pa.dataset.id, pa.dataset.proAba); return; }
  const pf = t.closest("[data-pro-ficha]"); if(pf){ e.preventDefault(); CL.fichaPro(pf.dataset.proFicha, pf.dataset.aba || "dados"); return; }
  if(t.closest("[data-pro-novo]")){ P.aba = "dados"; CL.fichaPro(null); return; }
  const dd = t.closest("[data-disp-del]"); if(dd){ if(!confirm("Remover este horário de atendimento?")) return; const r = await sb.from("clin_disponibilidade").delete().eq("id", dd.dataset.dispDel); if(r.error){ alert(r.error.message); return; }
    const id = $("pro-corpo") && document.querySelector("[data-pro-aba][aria-pressed=true]"); CL.fichaPro(id ? id.dataset.id : null, "horarios"); if(["agenda", "minha"].includes(CL.rota().r)) CL.render(); return; }
  const bd = t.closest("[data-bloq-del]"); if(bd){ if(!confirm("Reabrir este período? Ele volta a ficar livre na agenda.")) return; const r = await sb.from("clin_bloqueios").delete().eq("id", bd.dataset.bloqDel); if(r.error){ alert(r.error.message); return; }
    CL.fichaPro(bd.dataset.pro, "fechados"); if(["agenda", "minha"].includes(CL.rota().r)) CL.render(); return; }
  const rn = t.closest("[data-regra-nova]"); if(rn){ CL.formCad("regras", null, {profissional_id: rn.dataset.regraNova}); return; }
  const re = t.closest("[data-regra-ed]"); if(re){ CL.formCad("regras", (CL._regrasPro || []).find(x => x.id === re.dataset.regraEd)); return; }
});
})();
