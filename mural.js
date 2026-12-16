/* Mural de avisos do Início: cartões quadrados com os avisos da empresa e do setor da pessoa.
   Imagem quadrada, enquete, link, validade e confirmação de leitura registrada.
   Banco: portal_mural e portal_mural_respostas, RPCs mural_* (supabase/sql/mural.sql), bucket privado "mural". */
(function(){
"use strict";
const P = window.Portal, sb = P.sb, esc = P.esc;
const M = {avisos: [], pode: {empresa: false, setores: []}, urls: {}, box: null};
const CORES = [["var(--dado-1)", "#fff"], ["var(--dado-2)", "#3a2405"], ["var(--dado-4)", "#fff"], ["var(--dado-3)", "#fff"], ["var(--dado-5)", "#0b2a1c"]];
const corDe = (a, i) => { const k = a.cor !== null && a.cor !== undefined && a.cor !== "" ? +a.cor : i % CORES.length; return CORES[k] || CORES[0]; };
const nomeSetor = s => s ? P.nomeSetor(s) : "Empresa";
const dataCurta = s => { const d = new Date(s); return d.toLocaleDateString("pt-BR", {day: "2-digit", month: "2-digit"}); };
const quanto = s => { const d = (new Date(s) - new Date()) / 864e5; return d < 1 ? "termina hoje" : d < 2 ? "termina amanhã" : "até " + dataCurta(s); };
const pendente = a => (a.exige_confirmacao && !(a.eu && a.eu.confirmado)) || (a.enquete && !(a.eu && a.eu.voto));

function toast(t){ let el = document.getElementById("mural-toast"); if(!el){ el = document.createElement("div"); el.id = "mural-toast"; el.className = "mu-toast"; document.body.appendChild(el); } el.textContent = t; el.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => el.hidden = true, 2800); }
function dlg(){ let d = document.getElementById("mural-dlg"); if(!d){ d = document.createElement("dialog"); d.id = "mural-dlg"; d.className = "mu-dlg"; document.body.appendChild(d); d.addEventListener("click", e => { if(e.target === d) d.close(); }); } return d; }

async function carregar(){
  const [l, p] = await Promise.all([sb.rpc("mural_listar", {p_meus: false}), sb.rpc("mural_pode")]);
  if(l.error){ M.erro = l.error.message; M.avisos = []; } else { M.erro = null; M.avisos = l.data || []; }
  M.pode = (p && p.data) || {empresa: false, setores: []};
  const imgs = M.avisos.map(a => a.imagem).filter(x => x && !M.urls[x]);
  if(imgs.length){ const {data} = await sb.storage.from("mural").createSignedUrls(imgs, 3600); (data || []).forEach(x => { if(x.signedUrl) M.urls[x.path] = x.signedUrl; }); }
}
const podePublicar = () => M.pode.empresa || (M.pode.setores || []).length;

function cartao(a, i){
  const [bg, fg] = corDe(a, i), img = a.imagem && M.urls[a.imagem];
  const pend = pendente(a), novo = !(a.eu && a.eu.visto);
  const selo = a.exige_confirmacao ? (a.eu && a.eu.confirmado ? '<span class="mu-selo ok">' + P.icon("check") + 'Confirmado</span>' : '<span class="mu-selo at">' + P.icon("alert") + 'Confirme a leitura</span>')
    : a.enquete ? (a.eu && a.eu.voto ? '<span class="mu-selo ok">' + P.icon("check") + 'Você votou</span>' : '<span class="mu-selo at">' + P.icon("pie") + 'Enquete · vote</span>') : '';
  const stats = a.pode_editar && (a.exige_confirmacao || a.enquete) ? '<span class="mu-st">' + (a.exige_confirmacao ? P.icon("users") + (a.confirmados || 0) + '/' + (a.destinatarios || 0) : P.icon("pie") + (a.votantes || 0) + ' voto(s)') + '</span>' : '';
  return '<button type="button" class="mu-card' + (img ? ' com-img' : '') + (pend ? ' pend' : '') + '" data-mu="' + esc(a.id) + '" style="--mu-bg:' + bg + ';--mu-fg:' + fg + '">'
    + (img ? '<img src="' + esc(img) + '" alt="" loading="lazy">' : '')
    + '<span class="mu-top"><span class="mu-tag">' + (a.publico === "empresa" ? P.icon("sparkle") + 'Empresa' : P.icon(a.setor) + esc(nomeSetor(a.setor))) + '</span>' + (a.fixado ? '<span class="mu-pin" title="Fixado">📌</span>' : '') + (novo ? '<span class="mu-novo">novo</span>' : '') + '</span>'
    + '<span class="mu-corpo"><b>' + esc(a.titulo) + '</b>' + (!img && a.texto ? '<small>' + esc(a.texto) + '</small>' : '') + '</span>'
    + '<span class="mu-pe">' + selo + stats + '<em>' + esc(quanto(a.fim)) + '</em></span></button>';
}
function pintar(){
  const box = M.box; if(!box || !box.isConnected){ pintarFaixa(); return; }
  const l = M.avisos, n = l.filter(pendente).length;
  let h = '<div class="mu-cab"><h2>' + P.icon("bell") + 'Mural de avisos' + (n ? '<span class="mu-n">' + n + ' pedindo sua ação</span>' : '') + '</h2>'
    + '<span class="mu-acoes">' + (podePublicar() ? '<button type="button" class="mu-bt" data-mu-meus>' + P.icon("note") + 'Meus avisos</button><button type="button" class="mu-bt pri" data-mu-novo>' + P.icon("edit") + 'Novo aviso</button>' : '') + '</span></div>';
  if(M.erro) h += '<p class="mu-vazio">Não consegui carregar o mural: ' + esc(M.erro) + '</p>';
  else if(!l.length) h += '<p class="mu-vazio">' + P.icon("bell") + (podePublicar() ? 'Nenhum aviso no ar. Use “Novo aviso” para falar com a empresa ou com o seu setor.' : 'Nenhum aviso no momento. Os avisos da empresa e do seu setor aparecem aqui.') + '</p>';
  else h += '<div class="mu-grade">' + l.map(cartao).join("") + '</div>';
  box.innerHTML = h;
  pintarFaixa();
}
/* faixa na página do setor: avisos ativos daquele setor + botão para ver */
function pintarFaixa(){
  const el = M.faixa; if(!el || !el.isConnected) return;
  const l = M.avisos.filter(a => a.publico !== "empresa" && a.setor === M.faixaSetor).sort((x, y) => pendente(y) - pendente(x));
  if(!l.length){ el.hidden = true; el.innerHTML = ""; return; }
  const n = l.filter(pendente).length, a = l[0];
  el.hidden = false; el.className = "mu-faixa" + (n ? " pend" : "");
  el.innerHTML = '<span class="mu-fic">' + P.icon("bell") + '</span><span class="mu-ftx"><b>' + (l.length === 1 ? '1 aviso ativo' : l.length + ' avisos ativos') + ' para o setor' + (n ? ' · ' + n + ' pedindo sua ação' : '') + '</b><small>' + esc(a.titulo) + (l.length > 1 ? ' e mais ' + (l.length - 1) : '') + '</small></span>'
    + '<button type="button" class="mu-bt pri" data-mu="' + esc(a.id) + '">' + P.icon("seta") + (l.length > 1 ? 'Ver avisos' : 'Ver aviso') + '</button>';
  M.faixaLista = l.map(x => x.id);
}

/* ---------- abrir um aviso ---------- */
async function abrir(id){
  const a = M.avisos.find(x => x.id === id) || (M.meus || []).find(x => x.id === id); if(!a) return;
  if(!(a.eu && a.eu.visto)){ sb.rpc("mural_responder", {p_id: id, p_acao: "visto"}).then(() => { a.eu = Object.assign({}, a.eu, {visto: new Date().toISOString()}); pintar(); }); }
  const d = dlg(), img = a.imagem && M.urls[a.imagem], [bg, fg] = corDe(a, M.avisos.indexOf(a));
  const fl = M.faixa && M.faixa.isConnected && M.faixaLista ? M.faixaLista : [], fi = fl.indexOf(id);
  const en = a.enquete, voto = (a.eu && a.eu.voto) || [], tot = a.votantes || 0;
  let h = '<button type="button" class="mu-x" data-mu-fechar aria-label="Fechar">×</button>'
    + (img ? '<img class="mu-dimg" src="' + esc(img) + '" alt="">' : '<div class="mu-dfaixa" style="background:' + bg + ';color:' + fg + '">' + P.icon(a.publico === "empresa" ? "bell" : a.setor) + '</div>')
    + '<div class="mu-dc"><span class="mu-dtag">' + (a.publico === "empresa" ? 'Aviso para a empresa toda' : 'Aviso do setor ' + esc(nomeSetor(a.setor))) + ' · ' + esc(a.autor || "") + ' · ' + dataCurta(a.inicio) + '</span>'
    + '<h2>' + esc(a.titulo) + '</h2>' + (a.texto ? '<div class="mu-txt">' + esc(a.texto).replace(/\n/g, "<br>") + '</div>' : '')
    + (a.link ? '<a class="mu-link" href="' + esc(a.link) + '" target="_blank" rel="noopener">' + P.icon("link") + esc(a.link_rotulo || "Abrir link") + '</a>' : '');
  if(en){
    const votou = voto.length > 0, mult = !!en.multipla;
    h += '<div class="mu-enq"><b>' + P.icon("pie") + esc(en.pergunta || "Enquete") + '</b>' + (mult ? '<small>Pode escolher mais de uma.</small>' : '')
      + en.opcoes.map((o, i) => { const c = (a.votos || [])[i] || 0, pc = tot ? Math.round(c / tot * 100) : 0;
        return '<label class="mu-op' + (voto.includes(i) ? ' sel' : '') + '"><input type="' + (mult ? "checkbox" : "radio") + '" name="mu-voto" value="' + i + '"' + (voto.includes(i) ? " checked" : "") + '><span class="mu-opt">' + esc(o) + '</span>'
          + (votou ? '<span class="mu-opb"><i style="width:' + pc + '%"></i></span><em>' + pc + '% · ' + c + '</em>' : '') + '</label>'; }).join("")
      + '<button type="button" class="mu-bt pri" data-mu-votar="' + esc(a.id) + '">' + (votou ? "Mudar meu voto" : "Votar") + '</button>' + (votou ? '<small>' + tot + ' pessoa(s) votaram.</small>' : '<small>O resultado aparece depois que você vota.</small>') + '</div>';
  }
  if(a.exige_confirmacao){
    h += a.eu && a.eu.confirmado ? '<div class="mu-conf ok">' + P.icon("check") + '<span>Você confirmou a leitura em ' + new Date(a.eu.confirmado).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}) + '.</span></div>'
      : '<div class="mu-conf">' + P.icon("alert") + '<span><b>Este aviso pede confirmação.</b> Ao confirmar, fica registrado que você leu e está ciente.</span><button type="button" class="mu-bt pri" data-mu-conf="' + esc(a.id) + '">' + P.icon("check") + 'Li e estou ciente</button></div>';
  }
  h += '<p class="mu-val">' + P.icon("clock") + 'No mural ' + esc(quanto(a.fim)) + (a.fixado ? ' · fixado no topo' : '') + '</p>';
  if(a.pode_editar) h += '<div class="mu-gest"><button type="button" class="mu-bt" data-mu-quem="' + esc(a.id) + '">' + P.icon("users") + (a.exige_confirmacao ? 'Quem confirmou (' + (a.confirmados || 0) + '/' + (a.destinatarios || 0) + ')' : 'Quem viu') + '</button>'
    + '<button type="button" class="mu-bt" data-mu-editar="' + esc(a.id) + '">' + P.icon("edit") + 'Editar</button><button type="button" class="mu-bt perigo" data-mu-remover="' + esc(a.id) + '">Tirar do mural</button></div><div id="mu-quem"></div>';
  if(fi >= 0 && fl.length > 1) h += '<div class="mu-nav"><button type="button" class="mu-bt" data-mu="' + esc(fl[(fi - 1 + fl.length) % fl.length]) + '">‹ Anterior</button><small>' + (fi + 1) + ' de ' + fl.length + '</small><button type="button" class="mu-bt" data-mu="' + esc(fl[(fi + 1) % fl.length]) + '">Próximo ›</button></div>';
  d.innerHTML = '<div class="mu-dd">' + h + '</div></div>';
  if(!d.open) d.showModal();
}
async function quem(id){
  const box = document.getElementById("mu-quem"); if(!box) return;
  box.innerHTML = '<p class="mu-vazio">Carregando…</p>';
  const {data, error} = await sb.rpc("mural_detalhe", {p_id: id}); if(error){ box.innerHTML = '<p class="mu-vazio">' + esc(error.message) + '</p>'; return; }
  const a = M.avisos.find(x => x.id === id) || (M.meus || []).find(x => x.id === id) || {}, l = data.pessoas || [];
  const ok = l.filter(p => a.exige_confirmacao ? p.confirmado : p.visto), falta = l.filter(p => !(a.exige_confirmacao ? p.confirmado : p.visto));
  const quando = s => new Date(s).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"});
  const ini = n => String(n || "?").trim().split(/\s+/).filter((x, i, l) => i === 0 || i === l.length - 1).map(x => x[0]).join("").toUpperCase();
  const linha = (p, feito) => { const viu = !feito && p.visto && a.exige_confirmacao;
    return '<li class="' + (feito ? "ok" : viu ? "viu" : "") + '"><i class="mu-av">' + esc(ini(p.nome)) + '</i><span class="mu-qn"><b>' + esc(p.nome) + '</b><small>' + esc(P.nomeSetor(p.setor) || "Sem setor") + '</small></span>'
    + '<em class="mu-qs">' + (feito ? P.icon("check") + quando(a.exige_confirmacao ? p.confirmado : p.visto) : viu ? P.icon("activity") + 'viu, não confirmou' : P.icon("clock") + 'ainda não viu') + '</em></li>'; };
  box.innerHTML = '<div class="mu-quem"><div class="mu-qbar"><i style="width:' + (l.length ? ok.length / l.length * 100 : 0) + '%"></i></div><p><b>' + ok.length + ' de ' + l.length + '</b> ' + (a.exige_confirmacao ? 'confirmaram a leitura' : 'já viram') + '.</p>'
    + (falta.length ? '<h4>Faltam (' + falta.length + ')</h4><ul>' + falta.map(p => linha(p, false)).join("") + '</ul>' : '') + (ok.length ? '<h4>' + (a.exige_confirmacao ? 'Confirmaram' : 'Viram') + ' (' + ok.length + ')</h4><ul>' + ok.map(p => linha(p, true)).join("") + '</ul>' : '') + '</div>';
}

/* ---------- publicar ---------- */
function form(a){
  a = a || {publico: M.pode.empresa ? "empresa" : "setor", setor: (M.pode.setores || []).includes(M.pode.meu_setor) ? M.pode.meu_setor : (M.pode.setores || [])[0], cor: "0"};
  const d = dlg(), fimPadrao = new Date(Date.now() + 7 * 864e5), iso = x => new Date(new Date(x) - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const opcoes = a.enquete ? a.enquete.opcoes : ["", ""];
  M.img = a.imagem || null; M.imgBlob = null;
  d.innerHTML = '<form class="mu-dd mu-form" id="mu-form"><button type="button" class="mu-x" data-mu-fechar aria-label="Fechar">×</button><div class="mu-dc"><h2>' + (a.id ? "Editar aviso" : "Novo aviso") + '</h2>'
    + '<div class="mu-f2"><label><span>Para quem</span><select name="publico">' + (M.pode.empresa || a.publico === "empresa" ? '<option value="empresa"' + (a.publico === "empresa" ? " selected" : "") + '>Empresa toda</option>' : '') + ((M.pode.setores || []).length ? '<option value="setor"' + (a.publico === "setor" ? " selected" : "") + '>Um setor</option>' : '') + '</select></label>'
    + '<label class="mu-fset"' + (a.publico === "setor" ? '' : ' hidden') + '><span>Setor</span><select name="setor">' + (M.pode.setores || []).map(s => '<option value="' + esc(s) + '"' + (s === a.setor ? " selected" : "") + '>' + esc(P.nomeSetor(s)) + '</option>').join("") + '</select></label></div>'
    + '<label><span>Título</span><input name="titulo" maxlength="140" required value="' + esc(a.titulo || "") + '" placeholder="ex.: Reunião geral na sexta às 10h"></label>'
    + '<label><span>Texto</span><textarea name="texto" rows="4" maxlength="3000" placeholder="Os detalhes do aviso">' + esc(a.texto || "") + '</textarea></label>'
    + '<div class="mu-f2 mu-fimg"><div><span class="mu-rot">Imagem quadrada (opcional)</span><div class="mu-imgbox" id="mu-imgbox">' + (a.imagem && M.urls[a.imagem] ? '<img src="' + esc(M.urls[a.imagem]) + '" alt="">' : P.icon("grid") + '<small>Sem imagem</small>') + '</div>'
      + '<span class="mu-imgbt"><label class="mu-bt">' + P.icon("edit") + 'Escolher<input type="file" accept="image/*" id="mu-arq" hidden></label><button type="button" class="mu-bt" data-mu-semimg>Tirar</button></span><small class="mu-dica">A imagem é cortada no centro, em quadrado.</small></div>'
      + '<div><span class="mu-rot">Cor do cartão (sem imagem)</span><div class="mu-cores">' + CORES.map(([c], i) => '<label style="background:' + c + '"><input type="radio" name="cor" value="' + i + '"' + (String(a.cor === null || a.cor === undefined ? 0 : a.cor) === String(i) ? " checked" : "") + '></label>').join("") + '</div></div></div>'
    + '<div class="mu-f2"><label><span>Link (opcional)</span><input name="link" type="url" value="' + esc(a.link || "") + '" placeholder="https://…"></label><label><span>Texto do botão do link</span><input name="link_rotulo" value="' + esc(a.link_rotulo || "") + '" placeholder="ex.: Abrir a pauta"></label></div>'
    + '<details class="mu-fenq"' + (a.enquete ? " open" : "") + '><summary>' + P.icon("pie") + 'Incluir uma enquete</summary><label><span>Pergunta</span><input name="pergunta" value="' + esc(a.enquete ? a.enquete.pergunta || "" : "") + '" placeholder="ex.: Qual o melhor horário para o treinamento?"></label>'
      + '<div id="mu-ops">' + opcoes.map((o, i) => '<input class="mu-opin" value="' + esc(o) + '" placeholder="Opção ' + (i + 1) + '">').join("") + '</div><button type="button" class="mu-bt" data-mu-maisop>+ Opção</button>'
      + '<label class="mu-ck"><input type="checkbox" name="multipla"' + (a.enquete && a.enquete.multipla ? " checked" : "") + '> Pode escolher mais de uma</label></details>'
    + '<label class="mu-ck"><input type="checkbox" name="exige_confirmacao"' + (a.exige_confirmacao ? " checked" : "") + '> <span><b>Exigir confirmação de leitura</b><small>Cada pessoa toca em “Li e estou ciente” e fica registrado quem confirmou e quando.</small></span></label>'
    + '<label class="mu-ck"><input type="checkbox" name="fixado"' + (a.fixado ? " checked" : "") + '> <span><b>Fixar no topo do mural</b></span></label>'
    + '<div class="mu-f2"><label><span>Aparece a partir de</span><input type="date" name="inicio" value="' + iso(a.inicio || Date.now()) + '"></label><label><span>Sai do mural em</span><input type="date" name="fim" required value="' + iso(a.fim || fimPadrao) + '"></label></div>'
    + '<div class="mu-fbt"><button type="button" class="mu-bt" data-mu-fechar>Cancelar</button><button type="submit" class="mu-bt pri">' + (a.id ? "Salvar" : "Publicar") + '</button></div>'
    + '<input type="hidden" name="id" value="' + esc(a.id || "") + '"></div></form>';
  if(!d.open) d.showModal();
  const f = document.getElementById("mu-form");
  f.publico.onchange = () => { f.querySelector(".mu-fset").hidden = f.publico.value !== "setor"; };
  document.getElementById("mu-arq").onchange = e => quadrado(e.target.files[0]);
  f.onsubmit = async e => { e.preventDefault(); const b = f.querySelector("[type=submit]"); b.disabled = true; try{ await salvar(f); }catch(err){ toast(err.message || String(err)); } finally { b.disabled = false; } };
}
function quadrado(file){ // corta a imagem no centro e reduz para 1080 x 1080
  if(!file) return;
  const img = new Image(), url = URL.createObjectURL(file);
  img.onload = () => {
    const lado = Math.min(img.width, img.height), cv = document.createElement("canvas"), t = Math.min(1080, lado);
    cv.width = cv.height = t; cv.getContext("2d").drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, t, t);
    cv.toBlob(b => { M.imgBlob = b; M.img = null; const box = document.getElementById("mu-imgbox"); if(box) box.innerHTML = '<img src="' + URL.createObjectURL(b) + '" alt="">'; URL.revokeObjectURL(url); }, "image/jpeg", .86);
  };
  img.onerror = () => toast("Não consegui abrir essa imagem.");
  img.src = url;
}
async function salvar(f){
  let imagem = M.img;
  if(M.imgBlob){ const nome = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)) + ".jpg"; const up = await sb.storage.from("mural").upload(nome, M.imgBlob, {contentType: "image/jpeg"}); if(up.error) throw up.error; imagem = nome; }
  const ops = [...f.querySelectorAll(".mu-opin")].map(x => x.value.trim()).filter(Boolean), perg = f.pergunta.value.trim();
  const enqOn = f.querySelector(".mu-fenq").open && (perg || ops.length);
  if(enqOn && ops.length < 2) throw new Error("A enquete precisa de pelo menos 2 opções.");
  const fimD = new Date(f.fim.value + "T23:59:00"), iniD = new Date(f.inicio.value + "T00:00:00");
  if(fimD < iniD) throw new Error("A data de saída precisa ser depois da data de início.");
  const dados = {id: f.id.value || null, publico: f.publico.value, setor: f.setor ? f.setor.value : null, titulo: f.titulo.value, texto: f.texto.value, imagem, link: f.link.value, link_rotulo: f.link_rotulo.value,
    cor: (f.querySelector("[name=cor]:checked") || {}).value || "0", exige_confirmacao: f.exige_confirmacao.checked, fixado: f.fixado.checked, inicio: (f.inicio.value === new Date().toISOString().slice(0, 10) ? new Date() : iniD).toISOString(), fim: fimD.toISOString()};
  if(enqOn) dados.enquete = {pergunta: perg || "Enquete", opcoes: ops, multipla: f.multipla.checked};
  const {error} = await sb.rpc("mural_publicar", {p: dados}); if(error) throw error;
  dlg().close(); toast(dados.id ? "Aviso atualizado." : "Aviso publicado. Quem precisa ver foi avisado no sino."); await recarregar();
}
async function meus(){
  const {data, error} = await sb.rpc("mural_listar", {p_meus: true}); if(error){ toast(error.message); return; }
  M.meus = data || [];
  const imgs = M.meus.map(a => a.imagem).filter(x => x && !M.urls[x]); if(imgs.length){ const r = await sb.storage.from("mural").createSignedUrls(imgs, 3600); (r.data || []).forEach(x => { if(x.signedUrl) M.urls[x.path] = x.signedUrl; }); }
  const d = dlg();
  d.innerHTML = '<div class="mu-dd"><button type="button" class="mu-x" data-mu-fechar aria-label="Fechar">×</button><div class="mu-dc"><h2>Meus avisos</h2><p class="mu-dica">Os que você publicou (e os do seu setor, se você é supervisor), inclusive os que já saíram do mural.</p>'
    + (M.meus.length ? '<ul class="mu-meus">' + M.meus.map(a => '<li><button type="button" data-mu="' + esc(a.id) + '"><span class="mu-mt"><b>' + esc(a.titulo) + '</b><small>' + (a.publico === "empresa" ? "Empresa" : esc(nomeSetor(a.setor))) + ' · ' + dataCurta(a.inicio) + ' a ' + dataCurta(a.fim) + '</small></span>'
      + (a.exige_confirmacao ? '<span class="mu-chip">' + P.icon("users") + (a.confirmados || 0) + '/' + (a.destinatarios || 0) + '</span>' : '') + (a.enquete ? '<span class="mu-chip">' + P.icon("pie") + (a.votantes || 0) + '</span>' : '')
      + '<span class="mu-chip ' + (a.vigente ? "v" : "") + '">' + (a.vigente ? "no mural" : new Date(a.fim) < new Date() ? "encerrado" : "agendado") + '</span></button></li>').join("") + '</ul>' : '<p class="mu-vazio">Você ainda não publicou nenhum aviso.</p>')
    + '</div></div>';
  if(!d.open) d.showModal();
}
async function recarregar(){ await carregar(); pintar(); }

document.addEventListener("click", async e => {
  const t = e.target;
  if(t.closest("[data-mu-fechar]")){ dlg().close(); return; }
  const c = t.closest("[data-mu]"); if(c){ abrir(c.dataset.mu); return; }
  if(t.closest("[data-mu-novo]")){ form(); return; }
  if(t.closest("[data-mu-meus]")){ meus(); return; }
  const ed = t.closest("[data-mu-editar]"); if(ed){ const a = M.avisos.find(x => x.id === ed.dataset.muEditar) || (M.meus || []).find(x => x.id === ed.dataset.muEditar); form(a); return; }
  const rm = t.closest("[data-mu-remover]"); if(rm){ if(!confirm("Tirar este aviso do mural? Ele some para todos (as confirmações continuam registradas).")) return; const {error} = await sb.rpc("mural_remover", {p_id: rm.dataset.muRemover}); if(error){ toast(error.message); return; } dlg().close(); toast("Aviso retirado."); recarregar(); return; }
  const cf = t.closest("[data-mu-conf]"); if(cf){ cf.disabled = true; const {error} = await sb.rpc("mural_responder", {p_id: cf.dataset.muConf, p_acao: "confirmar"}); if(error){ toast(error.message); cf.disabled = false; return; } toast("Leitura confirmada."); await recarregar(); abrir(cf.dataset.muConf); return; }
  const vt = t.closest("[data-mu-votar]"); if(vt){ const v = [...document.querySelectorAll("[name=mu-voto]:checked")].map(x => +x.value); if(!v.length){ toast("Escolha uma opção."); return; }
    const {error} = await sb.rpc("mural_responder", {p_id: vt.dataset.muVotar, p_acao: "votar", p_voto: v}); if(error){ toast(error.message); return; } toast("Voto registrado."); await recarregar(); abrir(vt.dataset.muVotar); return; }
  const qm = t.closest("[data-mu-quem]"); if(qm){ quem(qm.dataset.muQuem); return; }
  if(t.closest("[data-mu-maisop]")){ const box = document.getElementById("mu-ops"); if(box.children.length >= 8){ toast("Até 8 opções."); return; } const i = document.createElement("input"); i.className = "mu-opin"; i.placeholder = "Opção " + (box.children.length + 1); box.appendChild(i); i.focus(); return; }
  if(t.closest("[data-mu-semimg]")){ M.img = null; M.imgBlob = null; const box = document.getElementById("mu-imgbox"); if(box) box.innerHTML = P.icon("grid") + '<small>Sem imagem</small>'; return; }
});
document.addEventListener("change", e => { const op = e.target.closest(".mu-op input"); if(op){ document.querySelectorAll(".mu-op").forEach(l => l.classList.toggle("sel", l.querySelector("input").checked)); } });

window.Mural = {montar: async el => { M.box = el; el.innerHTML = '<div class="mu-cab"><h2>' + P.icon("bell") + 'Mural de avisos</h2></div><p class="mu-vazio">Carregando…</p>'; try{ await carregar(); }catch(err){ M.erro = err.message || String(err); } pintar(); }, recarregar,
  faixa: async (el, setor) => { M.faixa = el; M.faixaSetor = setor; el.hidden = true; try{ await carregar(); }catch(_){ return; } pintarFaixa(); }};
})();
