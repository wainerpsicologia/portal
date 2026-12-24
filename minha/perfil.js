"use strict";
/* Minha área › Meu perfil (#perfil, #perfil/pessoais, #perfil/ferias, #perfil/holerites) e DP › Fichas e holerites (dp/#fichas/E-MAIL).
   Banco: supabase/sql/perfil_profissional.sql. As tabelas ficam no schema rh, fora da API; tudo passa pelas funções rh_*.
   Só a pessoa, o DP e a Diretoria veem. Menu só para quem tem ficha (minha_area_info().perfil). */
(function(){
const P = window.Portal, sb = P.sb, esc = P.esc;
const X = {d: null, sal: false, url: null};
const MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const TIPOS_LT = ["Admissão", "Promoção", "Mudança de setor", "Reajuste", "Formação", "Reconhecimento", "Outro"];
const TIPOS_H = ["Mensal", "Adiantamento", "13º salário", "Férias", "Outro"];
const br = d => d ? String(d).slice(0, 10).split("-").reverse().join("/") : "";
const dh = d => d ? new Date(d).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit"}) : "";
const comp = d => { const [a, m] = d.split("-"); return MES[m - 1][0].toUpperCase() + MES[m - 1].slice(1) + " de " + a; };
const din = v => v == null ? "—" : Number(v).toLocaleString("pt-BR", {style: "currency", currency: "BRL"});
const hoje = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const el = () => document.getElementById("main");
const cep = c => c ? c.replace(/^(\d{5})(\d{3})$/, "$1-$2") : "";
async function rpc(n, a){ const {data, error} = await sb.rpc(n, a || {}); if(error) throw error; return data; }
function casa(d){ if(!d) return ""; const a = d.split("-").map(Number), h = hoje().split("-").map(Number); let m = (h[0] - a[0]) * 12 + h[1] - a[1] - (h[2] < a[2] ? 1 : 0); if(m < 1) return "menos de 1 mês"; const y = Math.floor(m / 12); m %= 12; return [y ? y + (y > 1 ? " anos" : " ano") : "", m ? m + (m > 1 ? " meses" : " mês") : ""].filter(Boolean).join(" e "); }
async function sha(blob){ return [...new Uint8Array(await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()))].map(b => b.toString(16).padStart(2, "0")).join(""); }

/* ---------- janela ---------- */
function dlg(titulo, html){
  let d = document.getElementById("pp-dlg");
  if(!d){ d = document.createElement("dialog"); d.id = "pp-dlg"; d.className = "pp-dlg"; document.body.appendChild(d);
    d.addEventListener("click", e => { if(e.target === d || e.target.closest("[data-pp-x]")) d.close(); });
    d.addEventListener("close", () => { if(X.url){ URL.revokeObjectURL(X.url); X.url = null; } }); }
  d.innerHTML = '<header><h2>' + esc(titulo) + '</h2><button type="button" class="x" data-pp-x aria-label="Fechar">×</button></header>' + html;
  if(!d.open) d.showModal(); d.scrollTop = 0; return d;
}
/* envia um formulário: trava o botão, mostra o erro na própria tela */
function enviar(f, fn){
  f.onsubmit = async e => { e.preventDefault(); const b = f.querySelector("[type=submit]"), m = f.querySelector(".pp-msg"); b.disabled = true; m.className = "pp-msg"; m.textContent = "";
    try{ await fn(f.elements, m); }catch(er){ m.textContent = er.message || String(er); } b.disabled = false; };
}
const cp = (n, l, v, cls, at) => '<label class="' + (cls || "") + '">' + l + '<input name="' + n + '" value="' + esc(v == null ? "" : String(v)) + '" ' + (at || 'maxlength="160"') + '></label>';
const sel = (n, l, op, v) => '<label>' + l + '<select name="' + n + '">' + op.map(o => '<option' + (o === v ? ' selected' : '') + '>' + o + '</option>').join("") + '</select></label>';
const acoes = t => '<div class="pp-ac"><button class="btn primary" type="submit">' + t + '</button><span class="pp-msg" role="status"></span></div>';

/* ---------- partes ---------- */
const FICT = '<div class="pp-faixa a">' + P.icon("alert") + '<span>Perfil de exemplo: data de início, salário, linha do tempo, férias e holerites são fictícios.</span></div>';
const vinculo = f => '<div class="pp-g">' + [["Cargo", f.cargo], ["Setor", P.nomeSetor(f.setor)], ["Início na empresa", br(f.admissao)], ["Tempo de casa", casa(f.admissao)], ["Contrato", f.vinculo], ["Jornada", f.jornada], ["Local de trabalho", f.local_trabalho]].map(([l, v]) => '<div><span>' + l + '</span><b>' + esc(v || "—") + '</b></div>').join("")
  + '<div><span>Salário</span><b>' + (X.sal ? din(f.salario) : "R$ ••••••") + '</b> <button type="button" class="pp-olho" data-pp="sal">' + (X.sal ? "Ocultar" : "Mostrar") + '</button></div></div>';
function linha(l, dp){
  return l.length ? '<ol class="pp-lt">' + l.map(x => '<li class="t-' + esc(x.tipo) + '"><small>' + br(x.data) + ' · ' + esc(x.tipo) + '</small><b>' + esc(x.titulo) + '</b>' + (x.descricao ? '<p>' + esc(x.descricao) + '</p>' : '')
    + (x.salario != null && X.sal ? '<small>Salário: ' + din(x.salario) + '</small>' : '') + (dp ? '<button type="button" class="pp-olho" data-pp="lt-del" data-id="' + x.id + '">Excluir</button>' : '') + '</li>').join("") + '</ol>' : '<p class="pp-vazio">Nenhum marco registrado.</p>';
}
const gente = (l, extra) => l.map(p => '<div>' + P.avatar(p, 38) + '<span><b>' + esc(p.nome || p.email) + '</b><small>' + esc([extra, p.cargo].filter(Boolean).join(" · ")) + '</small></span></div>').join("");
function ferias(d, dp){
  const h = hoje(), abertos = d.periodos.filter(p => p.fim < h && p.dias_direito > p.usados && p.limite > h);
  const st = x => x.status === "Aprovada" ? (x.fim < h ? ["Tiradas", ""] : x.inicio <= h ? ["Em férias", "ok"] : ["Marcadas", "ok"]) : x.status === "Solicitada" ? ["Aguardando o DP", "a"] : [x.status, x.status === "Recusada" ? "r" : ""];
  return '<section class="pp-card"><h2>' + P.icon("cal") + 'Saldo por período</h2>' + (d.periodos.length ? d.periodos.map(p => { const r = p.dias_direito - p.usados, fechado = p.fim < h;
      return '<div class="pp-li"><div><b>' + br(p.inicio) + ' a ' + br(p.fim) + '</b><small>' + (fechado ? 'Tirar até ' + br(p.limite) : 'Em andamento: libera depois de ' + br(p.fim)) + '</small></div><span class="pp-tag ' + (!fechado || !r ? '' : 'a') + '">' + (!fechado ? 'Ainda não liberado' : r ? r + ' dias a marcar' : 'Tudo marcado') + '</span></div>'; }).join("") : '<p class="pp-vazio">O Departamento Pessoal ainda não lançou os períodos.</p>')
    + (!dp && abertos.length ? '<div style="margin-top:10px"><button type="button" class="btn primary" data-pp="fe-novo">Pedir férias</button></div>' : '') + '</section>'
    + '<section class="pp-card"><h2>' + P.icon("clock") + 'Férias marcadas e tiradas</h2>' + (d.ferias.length ? d.ferias.map(x => { const s = st(x);
      return '<div class="pp-li"><div><b>' + br(x.inicio) + ' a ' + br(x.fim) + '</b><small>' + x.dias + ' dias' + (x.observacao ? ' · ' + esc(x.observacao) : '') + (x.resposta ? ' · Resposta: ' + esc(x.resposta) : '') + '</small></div><span class="pp-tag ' + s[1] + '">' + s[0] + '</span>'
        + (x.status === "Solicitada" ? dp ? '<button type="button" class="btn primary" data-pp="fe-ok" data-id="' + x.id + '">Aprovar</button><button type="button" class="btn" data-pp="fe-nao" data-id="' + x.id + '">Recusar</button>' : '<button type="button" class="btn" data-pp="fe-cancelar" data-id="' + x.id + '">Cancelar pedido</button>' : '') + '</div>'; }).join("") : '<p class="pp-vazio">Nenhuma férias registrada.</p>') + '</section>';
}
function holerites(d, dp){
  return '<section class="pp-card"><h2>' + P.icon("note") + 'Holerites</h2>' + (d.holerites.length ? d.holerites.map(h => '<div class="pp-li"><div><b>' + comp(h.competencia) + (h.tipo !== "Mensal" ? ' · ' + esc(h.tipo) : '') + '</b><small>'
    + (h.assinado_em ? 'Assinado por ' + esc(h.assinado_nome) + ' em ' + dh(h.assinado_em) : 'Enviado em ' + dh(h.enviado_em)) + '</small></div><span class="pp-tag ' + (h.assinado_em ? 'ok">Assinado' : 'a">Falta assinar') + '</span>'
    + '<button type="button" class="btn' + (!h.assinado_em && !dp ? ' primary' : '') + '" data-pp="ho-ver" data-id="' + h.id + '">' + (!h.assinado_em && !dp ? 'Ver e assinar' : 'Ver') + '</button>'
    + (dp && !h.assinado_em ? '<button type="button" class="btn" data-pp="ho-del" data-id="' + h.id + '">Excluir</button>' : '') + '</div>').join("") : '<p class="pp-vazio">Nenhum holerite enviado ainda.</p>') + '</section>';
}
function pessoais(f){
  return '<section class="pp-card"><h2>' + P.icon("user") + 'Informações pessoais</h2><form id="pp-pes" class="pp-f">'
    + cp("nome_completo", "Nome completo", f.nome_completo, "m", 'maxlength="160" autocomplete="name"') + cp("nascimento", "Data de nascimento", f.nascimento, "m", 'type="date" max="' + hoje() + '"')
    + cp("telefone", "Telefone", f.telefone, "m", 'type="tel" maxlength="30" autocomplete="tel"') + cp("email_pessoal", "E-mail pessoal", f.email_pessoal, "m", 'type="email" maxlength="160"')
    + cp("cep", "CEP", cep(f.cep), "", 'inputmode="numeric" maxlength="9" autocomplete="postal-code"') + cp("rua", "Rua", f.rua, "m") + cp("numero", "Número", f.numero, "p", 'maxlength="20"')
    + cp("complemento", "Complemento", f.complemento) + cp("bairro", "Bairro", f.bairro) + cp("cidade", "Cidade", f.cidade, "p") + cp("uf", "Estado", f.uf, "p", 'maxlength="2" placeholder="RS"')
    + '<h3 class="l" style="margin:6px 0 0">Contato de emergência</h3>' + cp("emergencia_nome", "Nome", f.emergencia_nome) + cp("emergencia_parentesco", "Parentesco", f.emergencia_parentesco) + cp("emergencia_telefone", "Telefone", f.emergencia_telefone, "", 'type="tel" maxlength="30"')
    + acoes("Salvar") + '</form>' + (f.pessoal_em ? '<p class="hint" style="margin:10px 0 0">Última atualização: ' + dh(f.pessoal_em) + '</p>' : '') + '</section>';
}

/* ---------- Minha área › Meu perfil ---------- */
async function tela(aba){
  aba = ["pessoais", "ferias", "holerites"].includes(aba) ? aba : "";
  X.dp = null; X.aba = aba; X.d = await rpc("rh_meu_perfil");
  const d = X.d; if(!d){ el().innerHTML = '<h1>Meu perfil</h1><div class="empty">O seu perfil ainda não foi aberto.</div>'; return; }
  const f = d.ficha, falta = d.holerites.filter(h => !h.assinado_em).length;
  el().innerHTML = '<div class="pp"><nav class="crumbs"><a href="../">Início</a><span>›</span><a href="#tarefas">Minha área</a><span>›</span><span>Meu perfil</span></nav>'
    + '<div class="pp-topo">' + P.avatar(f, 64) + '<div><h1>' + esc(f.nome || f.email) + '</h1><p>' + esc([f.cargo, P.nomeSetor(f.setor)].filter(Boolean).join(" · ")) + '</p></div></div>'
    + (f.ficticio ? FICT : '') + '<div class="pp-faixa">' + P.icon("shield") + '<span>Só você, o Departamento Pessoal e a Diretoria veem estes dados.</span></div>'
    + '<nav class="pp-abas" aria-label="Partes do perfil">' + [["", "Profissional"], ["pessoais", "Informações pessoais"], ["ferias", "Férias"], ["holerites", "Holerites"]].map(([k, n]) => '<a href="#perfil' + (k ? "/" + k : "") + '"' + (k === aba ? ' aria-current="page"' : '') + '>' + n + (k === "holerites" && falta ? '<i>' + falta + '</i>' : '') + '</a>').join("") + '</nav>'
    + (aba === "pessoais" ? pessoais(f) : aba === "ferias" ? ferias(d) : aba === "holerites" ? holerites(d)
      : '<section class="pp-card"><h2>' + P.icon("user") + 'Cargo e contrato</h2>' + vinculo(f) + '</section><div class="pp-dois"><section class="pp-card"><h2>' + P.icon("stairs") + 'Linha do tempo</h2>' + linha(d.linha) + '</section>'
        + '<section class="pp-card"><h2>' + P.icon("users") + 'Equipe de ' + esc(P.nomeSetor(f.setor) || "trabalho") + '</h2><div class="pp-pes">' + (gente(d.supervisores, "Supervisão") + gente(d.colegas.filter(c => !d.supervisores.some(s => s.email === c.email))) || '<p class="pp-vazio">Nenhum colega neste setor.</p>') + '</div></section></div>') + '</div>';
  document.title = "Meu perfil · CORA Wainer";
  const fp = document.getElementById("pp-pes");
  if(fp) enviar(fp, async (E, m) => { const o = {}; [...E].forEach(i => { if(i.name) o[i.name] = i.value; }); await rpc("rh_pessoal_salvar", {p: o}); m.className = "pp-msg ok"; m.textContent = "Informações salvas."; });
}

/* ---------- DP › Fichas e holerites ---------- */
async function telaDp(email){
  X.dp = email || ""; const topo = t => '<nav class="crumbs"><a href="../">Início</a><span>›</span><a href="../#dp">Departamento Pessoal</a><span>›</span>' + (email ? '<a href="#fichas">Fichas e holerites</a><span>›</span><span>' + t + '</span>' : '<span>' + t + '</span>') + '</nav>';
  if(!email){
    const l = await rpc("rh_dp_listar");
    el().innerHTML = '<div class="pp">' + topo("Fichas e holerites") + '<h1>Fichas e holerites</h1><p>Contrato, linha do tempo, férias e holerites de cada profissional.</p>'
      + (l.length ? '<section class="pp-card"><div class="pp-pes">' + l.map(p => '<a href="#fichas/' + encodeURIComponent(p.email) + '">' + P.avatar(p, 42) + '<span style="flex:1"><b>' + esc(p.nome || p.email) + '</b><small>' + esc([p.cargo, P.nomeSetor(p.setor)].filter(Boolean).join(" · ")) + '</small></span>'
        + (p.ficticio ? '<span class="pp-tag a">Exemplo</span>' : '') + (p.ferias_pedidas ? '<span class="pp-tag a">Férias a responder</span>' : '') + (p.a_assinar ? '<span class="pp-tag">' + p.a_assinar + ' sem assinatura</span>' : '') + '</a>').join("") + '</div></section>' : '<div class="empty">Nenhuma ficha que você possa abrir.</div>') + '</div>';
    document.title = "Fichas e holerites · CORA Wainer"; return;
  }
  const d = X.d = await rpc("rh_dp_ficha", {p_email: email}), f = d.ficha;
  const end = [[f.rua, f.numero].filter(Boolean).join(", "), f.complemento, f.bairro, [f.cidade, f.uf].filter(Boolean).join("/"), cep(f.cep)].filter(Boolean).join(" · ");
  el().innerHTML = '<div class="pp">' + topo(esc(f.nome || email)) + '<div class="pp-topo">' + P.avatar(f, 56) + '<div><h1>' + esc(f.nome || email) + '</h1><p>' + esc([f.cargo, P.nomeSetor(f.setor)].filter(Boolean).join(" · ")) + '</p></div></div>'
    + (f.ficticio ? FICT : '') + (!d.gestao ? '<div class="pp-faixa a">' + P.icon("alert") + '<span>Modo de teste: você está vendo a sua própria ficha como o Departamento Pessoal vê.</span></div>' : '')
    + '<section class="pp-card"><h2>' + P.icon("baixar") + 'Enviar holerite</h2><form id="pp-ho" class="pp-f">' + cp("comp", "Mês de referência", hoje().slice(0, 7), "", 'type="month" required placeholder="2026-12" pattern="\\d{4}-\\d{2}"') + sel("tipo", "Tipo", TIPOS_H, "Mensal") + '<label>Arquivo em PDF<input type="file" name="arq" accept="application/pdf" required></label>' + acoes("Enviar para assinatura") + '</form></section>'
    + holerites(d, true) + ferias(d, true)
    + '<section class="pp-card"><h2>' + P.icon("user") + 'Cargo e contrato</h2><form id="pp-vi" class="pp-f">' + cp("cargo", "Cargo", f.cargo, "m") + cp("vinculo", "Contrato", f.vinculo, "m") + cp("admissao", "Início na empresa", f.admissao, "", 'type="date"') + cp("salario", "Salário (R$)", f.salario, "", 'type="number" min="0" step="0.01"') + cp("jornada", "Jornada", f.jornada) + cp("local_trabalho", "Local de trabalho", f.local_trabalho, "m") + acoes("Salvar") + '</form></section>'
    + '<div class="pp-dois"><section class="pp-card"><h2>' + P.icon("stairs") + 'Linha do tempo</h2>' + linha(d.linha, true) + '<h3>Incluir marco</h3><form id="pp-lt" class="pp-f">' + cp("data", "Data", "", "m", 'type="date" required') + sel("tipo", "Tipo", TIPOS_LT, "Promoção").replace("<label>", '<label class="m">') + cp("titulo", "Título", "", "l", 'required maxlength="160"') + cp("descricao", "Descrição (opcional)", "", "l", 'maxlength="600"') + cp("salario", "Novo salário (opcional)", "", "m", 'type="number" min="0" step="0.01"') + acoes("Incluir") + '</form></section>'
    + '<div><section class="pp-card"><h2>' + P.icon("note") + 'Informações pessoais</h2><p class="hint" style="margin:0 0 10px">Só a própria pessoa altera.</p><div class="pp-g">' + [["Nome completo", f.nome_completo], ["Nascimento", br(f.nascimento)], ["Telefone", f.telefone], ["E-mail pessoal", f.email_pessoal], ["Endereço", end], ["Emergência", [f.emergencia_nome, f.emergencia_parentesco, f.emergencia_telefone].filter(Boolean).join(" · ")]].map(([l, v]) => '<div><span>' + l + '</span><b>' + esc(v || "Não preenchido") + '</b></div>').join("") + '</div></section>'
    + '<section class="pp-card"><h2>' + P.icon("shield") + 'Registro de acessos e mudanças</h2>' + (d.registro.length ? d.registro.map(r => '<div class="pp-li"><div><b>' + esc(r.quem) + '</b><small>' + esc(r.acao) + ' · ' + dh(r.quando) + '</small></div></div>').join("") : '<p class="pp-vazio">Nada registrado ainda.</p>') + '</section></div></div></div>';
  document.title = (f.nome || email) + " · Fichas e holerites · CORA Wainer";
  enviar(document.getElementById("pp-ho"), async E => {
    const a = E.arq.files[0]; if(!/^\d{4}-\d{2}$/.test(E.comp.value)) throw new Error("Preencha o mês como 2026-12."); if(!a || a.type !== "application/pdf") throw new Error("Escolha um arquivo PDF."); if(a.size > 10485760) throw new Error("O PDF precisa ter até 10 MB.");
    const cam = f.email + "/" + E.comp.value + "-" + crypto.randomUUID() + ".pdf", h = await sha(a);
    const {error} = await sb.storage.from("holerites").upload(cam, a, {contentType: "application/pdf"}); if(error) throw error;
    try{ await rpc("rh_dp_holerite_salvar", {p_email: f.email, p_competencia: E.comp.value + "-01", p_tipo: E.tipo.value, p_arquivo: cam, p_nome: a.name, p_hash: h}); }
    catch(er){ await sb.storage.from("holerites").remove([cam]); throw er; }
    await telaDp(email);
  });
  enviar(document.getElementById("pp-vi"), async (E, m) => { const o = {}; [...E].forEach(i => { if(i.name) o[i.name] = i.value; }); await rpc("rh_dp_vinculo_salvar", {p_email: f.email, p: o}); m.className = "pp-msg ok"; m.textContent = "Salvo."; });
  enviar(document.getElementById("pp-lt"), async E => { const o = {}; [...E].forEach(i => { if(i.name) o[i.name] = i.value; }); await rpc("rh_dp_linha_salvar", {p_email: f.email, p: o}); await telaDp(email); });
}
const refazer = () => X.dp !== null && X.dp !== undefined ? telaDp(X.dp) : tela(X.aba);

/* ---------- holerite: ver e assinar ---------- */
async function verHolerite(id){
  const h = X.d.holerites.find(x => x.id === id), dp = !!X.dp; if(!h) return;
  const t = "Holerite de " + comp(h.competencia).toLowerCase(), d = dlg(t, '<p class="pp-vazio">Abrindo…</p>');
  try{
    let blob;
    if(h.exemplo){ const r = await fetch("../minha/holerite-exemplo.pdf"); if(!r.ok) throw new Error("Não consegui abrir o arquivo."); blob = await r.blob(); }
    else { const r = await sb.storage.from("holerites").download(h.arquivo); if(r.error) throw r.error; blob = r.data; }
    const hash = await sha(blob); if(!d.open) return; if(X.url) URL.revokeObjectURL(X.url); X.url = URL.createObjectURL(new Blob([blob], {type: "application/pdf"}));
    dlg(t, '<a class="btn pp-abrir" style="display:inline-block;text-decoration:none" href="' + X.url + '" target="_blank" rel="noopener">Abrir o PDF</a><iframe src="' + X.url + '" title="' + esc(t) + '"></iframe>'
      + (hash !== h.hash ? '<p class="pp-msg">Atenção: este arquivo não é o mesmo que foi enviado. Avise o Departamento Pessoal.</p>'
        : h.assinado_em ? '<div class="pp-faixa">' + P.icon("check") + '<span>Assinado por ' + esc(h.assinado_nome) + ' em ' + dh(h.assinado_em) + '. O arquivo continua igual ao assinado.</span></div>'
        : dp ? '<p class="pp-vazio">Aguardando a assinatura da pessoa.</p>'
        : '<form id="pp-as" class="pp-f">' + cp("nome", "Seu nome completo", X.d.ficha.nome_completo || "", "l", 'required minlength="5" maxlength="160" autocomplete="name"') + '<label class="l pp-ck"><input type="checkbox" name="li" required><span>Li este holerite e confirmo o recebimento.</span></label>' + acoes("Assinar") + '<p class="hint l" style="margin:0">Ficam registrados o seu login, a data, a hora, o endereço de internet e o aparelho.</p></form>'));
    const fa = document.getElementById("pp-as"); if(fa) enviar(fa, async E => { await rpc("rh_holerite_assinar", {p_id: h.id, p_nome: E.nome.value, p_hash: hash}); d.close(); await refazer(); });
  }catch(er){ if(d.open) dlg(t, '<p class="pp-msg">' + esc(er.message || er) + '</p>'); }
}
function pedirFerias(){
  const h = hoje(), ps = X.d.periodos.filter(p => p.fim < h && p.dias_direito > p.usados && p.limite > h);
  const d = dlg("Pedir férias", '<form id="pp-fe" class="pp-f"><label class="l">Período<select name="per">' + ps.map(p => '<option value="' + p.id + '">' + br(p.inicio) + ' a ' + br(p.fim) + ' · ' + (p.dias_direito - p.usados) + ' dias a marcar</option>').join("") + '</select></label>' + cp("ini", "Primeiro dia", "", "m", 'type="date" required') + cp("dias", "Quantos dias", "", "m", 'type="number" min="5" max="30" required') + cp("obs", "Observação (opcional)", "", "l", 'maxlength="500"') + acoes("Enviar pedido") + '</form>');
  enviar(document.getElementById("pp-fe"), async E => { await rpc("rh_ferias_pedir", {p_periodo: E.per.value, p_inicio: E.ini.value, p_dias: +E.dias.value, p_obs: E.obs.value}); d.close(); await refazer(); });
}
document.addEventListener("click", async e => {
  const b = e.target.closest("[data-pp]"); if(!b || !X.d) return; const a = b.dataset.pp, id = b.dataset.id;
  try{
    if(a === "sal"){ X.sal = !X.sal; await refazer(); }
    else if(a === "ho-ver") await verHolerite(id);
    else if(a === "fe-novo") pedirFerias();
    else if(a === "fe-cancelar"){ if(!confirm("Cancelar este pedido de férias?")) return; await rpc("rh_ferias_cancelar", {p_id: id}); await refazer(); }
    else if(a === "fe-ok"){ if(!confirm("Aprovar estas férias? A pessoa recebe um aviso.")) return; await rpc("rh_dp_ferias_decidir", {p_id: id, p_aprovar: true}); await refazer(); }
    else if(a === "fe-nao"){ const d = dlg("Recusar pedido de férias", '<form id="pp-fn" class="pp-f">' + cp("mot", "Motivo", "", "l", 'required maxlength="500"') + acoes("Recusar") + '</form>'); enviar(document.getElementById("pp-fn"), async E => { await rpc("rh_dp_ferias_decidir", {p_id: id, p_aprovar: false, p_resposta: E.mot.value}); d.close(); await refazer(); }); }
    else if(a === "ho-del"){ if(!confirm("Excluir este holerite?")) return; const arq = await rpc("rh_dp_holerite_excluir", {p_id: id}); if(arq) await sb.storage.from("holerites").remove([arq]); await refazer(); }
    else if(a === "lt-del"){ if(!confirm("Excluir este marco da linha do tempo?")) return; await rpc("rh_dp_linha_excluir", {p_id: id}); await refazer(); }
  }catch(er){ dlg("Não deu certo", '<p class="pp-msg">' + esc(er.message || er) + '</p>'); }
});
window.PerfilPro = {tela, telaDp};
})();
