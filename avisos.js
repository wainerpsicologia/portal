/* Portal Wainer: notificações entre pessoas e chat interno.
   Carregado pelo portal.js em todas as páginas. Usa o sino e o botão de Mensagens da barra comum
   (Portal.ferramentas): as notificações da equipe entram na lista do sino junto com os avisos do CORA.
   Em página sem essa barra, mostra os dois botões flutuando no canto.
   Banco (Supabase): portal_notificacoes, chat_conversas, chat_membros, chat_mensagens e os RPCs
   portal_pessoas, portal_notificar, portal_notif_lidas, chat_minhas, chat_abrir_direta,
   chat_criar_grupo, chat_adicionar, chat_sair, chat_lida. Tempo real pelo Supabase Realtime. */
(function(){
"use strict";
if(window.PortalAvisos) return;
const P = window.Portal; if(!P) return;
const sb = P.sb, esc = P.esc;

const ICB = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg>';
const ICC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.8 7L4 20l1.1-4.6A8 8 0 1 1 21 12z"/></svg>';
const ICX = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const ICV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>';
const ICE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/></svg>';

const CSS = `
.av-b{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;padding:0 5px;border-radius:99px;background:var(--critico,#d77966);color:#fff;font:800 11px/18px var(--display,system-ui);text-align:center;box-shadow:0 0 0 2px var(--superficie,#fff)}
.av-b[hidden]{display:none}
.av-float{position:fixed;right:18px;bottom:18px;z-index:70;display:flex;gap:8px}
.av-float button{position:relative;width:46px;height:46px;border-radius:50%;border:1px solid var(--linha,#e4dccd);background:var(--superficie,#fff);color:var(--texto,#073f3e);display:grid;place-items:center;cursor:pointer;box-shadow:0 8px 24px -12px rgba(0,0,0,.45)}
.av-float svg{width:20px;height:20px}
.av-scrim{position:fixed;inset:0;background:rgba(4,20,30,.35);z-index:90}
.av-scrim[hidden],.av-dr[hidden]{display:none}
.av-dr{position:fixed;top:0;right:0;bottom:0;width:min(440px,100vw);z-index:91;display:flex;flex-direction:column;background:var(--fundo,#f3ede2);color:var(--texto,#073f3e);box-shadow:-20px 0 50px -30px rgba(0,0,0,.6);font-family:var(--body,"Mona Sans",system-ui,sans-serif);font-size:14px}
.av-dr *{box-sizing:border-box}
.av-hd{display:flex;align-items:center;gap:6px;padding:14px 14px 0}
.av-tabs{display:flex;gap:4px;flex:1;background:var(--superficie-2,#f8f3ea);border-radius:12px;padding:4px}
.av-tabs button{flex:1;border:0;background:none;border-radius:9px;padding:8px 6px;font:700 13.5px var(--display,inherit);color:var(--texto-suave,#4f6b66);cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;position:relative}
.av-tabs button[aria-selected="true"]{background:var(--superficie,#fff);color:var(--texto,#073f3e);box-shadow:0 2px 8px -4px rgba(0,0,0,.3)}
.av-tabs svg{width:16px;height:16px}
.av-tabs .av-b{position:static;box-shadow:none}
.av-x{border:0;background:none;width:36px;height:36px;border-radius:10px;display:grid;place-items:center;cursor:pointer;color:var(--texto,#073f3e)}
.av-x:hover{background:var(--superficie-2,#f8f3ea)}
.av-x svg{width:18px;height:18px}
.av-bd{flex:1;overflow:auto;padding:12px 14px 18px;display:flex;flex-direction:column;gap:8px}
.av-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.av-bar .av-sp{flex:1}
.av-btn{border:1px solid var(--linha,#e4dccd);background:var(--superficie,#fff);color:var(--texto,#073f3e);border-radius:10px;padding:7px 11px;font:700 13px var(--display,inherit);cursor:pointer}
.av-btn:hover{border-color:var(--marca,#21776a)}
.av-btn.pri{background:var(--marca,#21776a);border-color:var(--marca,#21776a);color:var(--sobre-marca,#fff)}
.av-btn:disabled{opacity:.55;cursor:default}
.av-seg{display:inline-flex;background:var(--superficie-2,#f8f3ea);border-radius:9px;padding:3px}
.av-seg button{border:0;background:none;padding:5px 10px;border-radius:7px;font:700 12.5px var(--display,inherit);color:var(--texto-suave,#4f6b66);cursor:pointer}
.av-seg button[aria-pressed="true"]{background:var(--superficie,#fff);color:var(--texto,#073f3e)}
.av-it{display:flex;gap:10px;align-items:flex-start;background:var(--superficie,#fff);border:1px solid var(--linha,#e4dccd);border-radius:14px;padding:10px 12px;cursor:pointer;text-align:left;width:100%;font:inherit;color:inherit}
.av-it:hover{border-color:var(--marca,#21776a)}
.av-it.nova{border-left:4px solid var(--marca,#21776a)}
.av-it .av-tx{flex:1;min-width:0}
.av-it b{display:block;font-size:14px}
.av-it p{margin:3px 0 0;white-space:pre-wrap;word-break:break-word;font-size:13.5px}
.av-it small{display:block;color:var(--texto-suave,#4f6b66);font-size:12px;margin-top:4px}
.av-it .av-pv{color:var(--texto-suave,#4f6b66);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px;margin-top:2px}
.av-it .av-n{min-width:20px;height:20px;border-radius:99px;background:var(--marca,#21776a);color:var(--sobre-marca,#fff);font:800 11.5px/20px var(--display,inherit);text-align:center;padding:0 6px}
.av-it a{color:var(--marca,#21776a);font-weight:700}
.av-av{width:36px;height:36px;border-radius:50%;flex:none;display:inline-grid;place-items:center;background:var(--marca-suave,#dcebd6);color:var(--origem,#073f3e);font:800 13px var(--display,inherit);object-fit:cover}
.av-av.g{background:var(--superficie-2,#f8f3ea);border:1px solid var(--linha,#e4dccd)}
.av-vz{color:var(--texto-suave,#4f6b66);text-align:center;padding:28px 10px;font-size:13.5px}
.av-f{display:flex;flex-direction:column;gap:10px;background:var(--superficie,#fff);border:1px solid var(--linha,#e4dccd);border-radius:14px;padding:12px}
.av-f label{display:flex;flex-direction:column;gap:5px;font-size:12.5px;font-weight:700;color:var(--texto-suave,#4f6b66)}
.av-f label.ck{flex-direction:row;align-items:center;gap:8px;color:var(--texto,#073f3e);font-weight:600}
.av-f input:not([type=checkbox]),.av-f textarea,.av-f select{font:inherit;font-size:14px;color:var(--texto,#073f3e);border:1px solid var(--linha,#e4dccd);background:var(--fundo,#f3ede2);border-radius:10px;padding:8px 10px;width:100%}
.av-f textarea{min-height:80px;resize:vertical}
.av-ps{max-height:190px;overflow:auto;border:1px solid var(--linha,#e4dccd);border-radius:10px;background:var(--fundo,#f3ede2)}
.av-ps label{flex-direction:row;align-items:center;gap:8px;padding:6px 10px;color:var(--texto,#073f3e);font-weight:600;cursor:pointer;border-bottom:1px solid var(--linha,#e4dccd)}
.av-ps label:last-child{border-bottom:0}
.av-ps label small{color:var(--texto-suave,#4f6b66);font-weight:600;margin-left:auto;font-size:11.5px}
.av-ps .av-av{width:26px;height:26px;font-size:10px}
.av-err{color:var(--critico-texto,#a8473a);font-weight:700;font-size:13px;margin:0}
.av-cv{display:flex;flex-direction:column;flex:1;min-height:0}
.av-ch{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid var(--linha,#e4dccd)}
.av-ch b{flex:1;min-width:0;font-size:15px}
.av-ch small{display:block;font-weight:600;color:var(--texto-suave,#4f6b66);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.av-ms{flex:1;overflow:auto;padding:12px 14px;display:flex;flex-direction:column;gap:6px}
.av-m{max-width:82%;align-self:flex-start;background:var(--superficie,#fff);border:1px solid var(--linha,#e4dccd);border-radius:14px 14px 14px 4px;padding:7px 11px;white-space:pre-wrap;word-break:break-word}
.av-m.eu{align-self:flex-end;background:var(--marca-suave,#dcebd6);border-color:transparent;border-radius:14px 14px 4px 14px}
.av-m i{display:block;font-style:normal;font-size:11px;color:var(--texto-suave,#4f6b66);margin-top:3px;text-align:right}
.av-m em{display:block;font-style:normal;font-weight:800;font-size:12px;color:var(--marca,#21776a);margin-bottom:2px}
.av-dia{align-self:center;font-size:11.5px;font-weight:700;color:var(--texto-suave,#4f6b66);background:var(--superficie-2,#f8f3ea);border-radius:99px;padding:3px 10px;margin:6px 0}
.av-in{display:flex;gap:8px;padding:10px 14px 14px;border-top:1px solid var(--linha,#e4dccd)}
.av-in textarea{flex:1;font:inherit;font-size:14px;color:var(--texto,#073f3e);border:1px solid var(--linha,#e4dccd);background:var(--superficie,#fff);border-radius:12px;padding:9px 11px;resize:none;height:42px;max-height:140px}
.av-in button{width:42px;height:42px;border-radius:12px;border:0;background:var(--marca,#21776a);color:var(--sobre-marca,#fff);display:grid;place-items:center;cursor:pointer}
.av-in svg{width:18px;height:18px}
.av-toast{position:fixed;right:18px;bottom:76px;z-index:95;max-width:340px;background:var(--origem,#073f3e);color:#fff;border-radius:14px;padding:10px 14px;box-shadow:0 14px 40px -18px rgba(0,0,0,.7);cursor:pointer;font-size:13.5px}
.av-toast b{display:block;font-size:14px}
@media (max-width:600px){.av-dr{width:100vw}}
`;

let EU = null, PESSOAS = [], NOTIF = [], CONVS = [], ABA = "notif", VISTA = "lista", MODO_N = "recebidas", CONV = null, MSGS = [], CANAL = null;
let BTNS = [];
const meu = () => (EU && EU.email || "").toLowerCase();
const $ = id => document.getElementById(id);

/* ---------- utilidades ---------- */
function pessoa(email){ email = (email || "").toLowerCase(); return PESSOAS.find(p => p.email === email) || {email, nome: email.split("@")[0]}; }
function nomeCurto(email){ const p = pessoa(email); return p.nome ? p.nome.split(" ").slice(0, 2).join(" ") : email; }
function avatar(p){ return p && p.foto_url ? '<img class="av-av" src="' + esc(p.foto_url) + '" alt="">' : '<span class="av-av">' + esc(P.iniciais(p)) + '</span>'; }
function quando(t){
  const d = new Date(t), s = (Date.now() - d) / 1000;
  if(s < 60) return "agora"; if(s < 3600) return Math.floor(s / 60) + " min";
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const hh = d.toLocaleTimeString("pt-BR", {hour: "2-digit", minute: "2-digit"});
  if(d >= hoje) return hh;
  const ontem = new Date(hoje - 864e5); if(d >= ontem) return "ontem " + hh;
  return d.toLocaleDateString("pt-BR", {day: "2-digit", month: "2-digit"}) + " " + hh;
}
function dia(t){ const d = new Date(t), h = new Date(); h.setHours(0,0,0,0); if(d >= h) return "Hoje"; if(d >= new Date(h - 864e5)) return "Ontem"; return d.toLocaleDateString("pt-BR", {weekday: "long", day: "2-digit", month: "long"}); }
function linkSeguro(u){ if(!u) return ""; try{ const x = new URL(u, location.href); return /^https?:$/.test(x.protocol) ? x.href : ""; }catch(_){ return ""; } }
function linkTexto(t){ return esc(t).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>'); }
function nomeConv(c){
  if(c.tipo === "grupo") return c.nome || "Grupo";
  const o = (c.membros || []).find(m => m.email !== meu()); return o ? (o.nome || o.email) : "Conversa";
}
function avatarConv(c){
  if(c.tipo === "grupo") return '<span class="av-av g">' + esc((c.nome || "G").slice(0, 2).toUpperCase()) + '</span>';
  return avatar((c.membros || []).find(m => m.email !== meu()));
}
function toast(titulo, texto, acao){
  const t = document.createElement("div"); t.className = "av-toast";
  t.innerHTML = "<b>" + esc(titulo) + "</b>" + (texto ? esc(texto.length > 120 ? texto.slice(0, 120) + "…" : texto) : "");
  t.onclick = () => { t.remove(); acao && acao(); };
  document.body.appendChild(t); setTimeout(() => t.remove(), 6000);
  if(document.hidden && "Notification" in window && Notification.permission === "granted"){
    try{ const n = new Notification(titulo, {body: texto || "", tag: "portal-avisos"}); n.onclick = () => { window.focus(); acao && acao(); n.close(); }; }catch(_){}
  }
}

/* ---------- contadores ---------- */
function contadores(){
  const n = NOTIF.filter(x => x.para === meu() && !x.lida_em).length;
  const m = CONVS.reduce((a, c) => a + (+c.nao_lidas || 0), 0);
  document.querySelectorAll("[data-av-b=notif]").forEach(b => { b.textContent = n > 99 ? "99+" : n; b.hidden = !n; });
  document.querySelectorAll("[data-av-b=chat]").forEach(b => { b.textContent = m > 99 ? "99+" : m; b.hidden = !m; });
  document.querySelectorAll("[data-pt-chat]").forEach(b => b.setAttribute("aria-label", m ? "Mensagens: " + m + (m > 1 ? " não lidas" : " não lida") : "Mensagens"));
  if(P.sinoPintar) P.sinoPintar();
}
/* para o sino da barra comum (portal.js) */
function recebidas(){
  return NOTIF.filter(n => n.para === meu()).map(n => ({id: "p" + n.id, titulo: n.titulo, mensagem: n.texto, tipo: "De " + nomeCurto(n.de), criada_em: n.criada_em, lida: !!n.lida_em, link: linkSeguro(n.link)}));
}
async function lida(id){ const n = NOTIF.find(x => x.id === id); if(!n || n.lida_em) return; n.lida_em = new Date().toISOString(); contadores(); await sb.rpc("portal_notif_lidas", {p_ids: [id]}); }
async function todasLidas(){ const t = new Date().toISOString(); NOTIF.forEach(n => { if(n.para === meu() && !n.lida_em) n.lida_em = t; }); contadores(); await sb.rpc("portal_notif_lidas", {p_ids: null}); }

/* ---------- botões ---------- */
function montarBotoes(){
  BTNS.forEach(b => b.remove()); BTNS = [];
  if(document.querySelector(".pt-ferr")){ contadores(); return; } // a barra comum já tem sino e Mensagens
  const mk = (tipo, html, titulo) => { const b = document.createElement("button"); b.type = "button"; b.innerHTML = html; b.title = titulo; b.setAttribute("aria-label", titulo); b.onclick = e => { e.stopPropagation(); abrir(tipo); }; return b; };
  const w = document.createElement("div"); w.className = "av-float"; BTNS.push(w);
  w.append(mk("notif", ICB + '<span class="av-b" data-av-b="notif" hidden></span>', "Notificações"), mk("chat", ICC + '<span class="av-b" data-av-b="chat" hidden></span>', "Mensagens"));
  document.body.appendChild(w);
  contadores();
}

/* ---------- gaveta ---------- */
function gaveta(){
  if($("av-dr")) return;
  const sc = document.createElement("div"); sc.className = "av-scrim"; sc.id = "av-scrim"; sc.hidden = true; sc.onclick = fechar;
  const d = document.createElement("aside"); d.className = "av-dr"; d.id = "av-dr"; d.hidden = true; d.setAttribute("aria-label", "Notificações e mensagens");
  d.innerHTML = '<div class="av-hd"><div class="av-tabs" role="tablist">'
    + '<button type="button" role="tab" data-aba="notif">' + ICB + 'Notificações<span class="av-b" data-av-b="notif" hidden></span></button>'
    + '<button type="button" role="tab" data-aba="chat">' + ICC + 'Mensagens<span class="av-b" data-av-b="chat" hidden></span></button>'
    + '</div><button type="button" class="av-x" id="av-x" aria-label="Fechar">' + ICX + '</button></div><div id="av-corpo" class="av-cv"></div>';
  document.body.append(sc, d);
  d.querySelectorAll("[data-aba]").forEach(b => b.onclick = () => { ABA = b.dataset.aba; VISTA = "lista"; CONV = null; desenhar(); });
  $("av-x").onclick = fechar;
  document.addEventListener("keydown", e => { if(e.key === "Escape" && !$("av-dr").hidden) fechar(); });
}
function abrir(aba, conv, vista){
  gaveta(); ABA = aba || ABA; VISTA = conv ? "conversa" : (vista || "lista"); CONV = conv || null;
  $("av-dr").hidden = false; $("av-scrim").hidden = false; document.body.classList.remove("menu");
  desenhar();
  if(conv) carregarConversa(conv);
  if("Notification" in window && Notification.permission === "default") try{ Notification.requestPermission(); }catch(_){}
}
function fechar(){ if(!$("av-dr")) return; $("av-dr").hidden = true; $("av-scrim").hidden = true; CONV = null; VISTA = "lista"; }
function aberta(){ return $("av-dr") && !$("av-dr").hidden; }

function desenhar(){
  if(!$("av-dr")) return;
  $("av-dr").querySelectorAll("[data-aba]").forEach(b => b.setAttribute("aria-selected", b.dataset.aba === ABA));
  const c = $("av-corpo");
  if(ABA === "notif") c.innerHTML = VISTA === "nova" ? htmlNovaNotif() : htmlNotifs();
  else if(VISTA === "conversa") c.innerHTML = htmlConversa();
  else if(VISTA === "nova") c.innerHTML = htmlNovaConversa();
  else c.innerHTML = htmlConversas();
  ligar(); contadores();
}

/* ---------- notificações ---------- */
function htmlNotifs(){
  const lista = NOTIF.filter(n => MODO_N === "recebidas" ? n.para === meu() : n.de === meu());
  // enviadas: junta o mesmo envio (mesmo título e horário) para várias pessoas
  let itens = lista;
  if(MODO_N === "enviadas"){
    const g = {}; lista.forEach(n => { const k = n.titulo + "|" + n.criada_em.slice(0, 19); (g[k] = g[k] || Object.assign({}, n, {paras: []})).paras.push(n); }); itens = Object.values(g);
  }
  const naoLidas = NOTIF.some(n => n.para === meu() && !n.lida_em);
  let h = '<div class="av-bd"><div class="av-bar"><div class="av-seg"><button type="button" data-modo="recebidas" aria-pressed="' + (MODO_N === "recebidas") + '">Recebidas</button><button type="button" data-modo="enviadas" aria-pressed="' + (MODO_N === "enviadas") + '">Enviadas</button></div><span class="av-sp"></span>'
    + (MODO_N === "recebidas" && naoLidas ? '<button type="button" class="av-btn" id="av-todas">Marcar todas como lidas</button>' : '')
    + '<button type="button" class="av-btn pri" id="av-nova">+ Notificar</button></div>';
  if(!itens.length) h += '<div class="av-vz">' + (MODO_N === "recebidas" ? "Nenhuma notificação por aqui." : "Você ainda não enviou notificações.") + '</div>';
  h += itens.map(n => {
    const de = pessoa(MODO_N === "recebidas" ? n.de : n.para), link = linkSeguro(n.link);
    const quem = MODO_N === "recebidas" ? "De " + esc(nomeCurto(n.de)) : "Para " + esc(n.paras.length > 3 ? n.paras.length + " pessoas" : n.paras.map(x => nomeCurto(x.para)).join(", ")) + (n.paras.length === 1 ? (n.paras[0].lida_em ? " · lida" : " · não lida") : " · lida por " + n.paras.filter(x => x.lida_em).length);
    return '<div class="av-it' + (MODO_N === "recebidas" && !n.lida_em ? ' nova' : '') + '" data-n="' + n.id + '">' + avatar(de)
      + '<div class="av-tx"><b>' + esc(n.titulo) + '</b>' + (n.texto ? '<p>' + linkTexto(n.texto) + '</p>' : '')
      + '<small>' + quem + ' · ' + esc(quando(n.criada_em)) + (link ? ' · <a href="' + esc(link) + '" data-lk="1">Abrir</a>' : '') + '</small></div>'
      + (MODO_N === "recebidas" ? '<button type="button" class="av-x" data-del="' + n.id + '" title="Apagar" aria-label="Apagar notificação">' + ICX + '</button>' : '') + '</div>';
  }).join("");
  return h + '</div>';
}
function opcoesPessoas(sel){
  return PESSOAS.filter(p => p.email !== meu()).map(p => '<label data-busca="' + esc(((p.nome || "") + " " + p.email + " " + P.nomeSetor(p.setor)).toLowerCase()) + '"><input type="checkbox" value="' + esc(p.email) + '"' + (sel && sel.includes(p.email) ? " checked" : "") + '>' + avatar(p) + esc(p.nome || p.email) + '<small>' + esc(P.nomeSetor(p.setor) || "") + '</small></label>').join("");
}
function htmlNovaNotif(){
  const setores = P.SETORES_PESSOA.filter(s => PESSOAS.some(p => p.setor === s[0] && p.email !== meu()));
  return '<div class="av-bd"><form class="av-f" id="av-fn">'
    + '<div class="av-bar"><button type="button" class="av-x" id="av-volta" aria-label="Voltar">' + ICV + '</button><b style="font-size:15px">Nova notificação</b></div>'
    + '<label>Para quem<select id="av-alvo"><option value="pessoas">Escolher pessoas</option>' + setores.map(s => '<option value="setor:' + s[0] + '">Todo o setor ' + esc(s[1]) + '</option>').join("") + '<option value="todos">Todas as pessoas do portal</option></select></label>'
    + '<div id="av-escolha"><input type="search" id="av-busca" placeholder="Buscar pessoa…" style="margin-bottom:6px"><div class="av-ps" id="av-ps">' + opcoesPessoas() + '</div></div>'
    + '<label>Título<input id="av-tit" maxlength="160" required placeholder="Ex.: Campanha de Pós no ar"></label>'
    + '<label>Mensagem<textarea id="av-txt" maxlength="2000" placeholder="Detalhes (opcional)"></textarea></label>'
    + '<label class="ck"><input type="checkbox" id="av-lk" checked>Incluir o link desta página</label>'
    + '<p class="av-err" id="av-erro" hidden></p>'
    + '<div class="av-bar"><span class="av-sp"></span><button type="button" class="av-btn" id="av-cancela">Cancelar</button><button class="av-btn pri" id="av-env">Enviar</button></div>'
    + '</form></div>';
}
async function enviarNotif(e){
  e.preventDefault();
  const alvo = $("av-alvo").value, err = $("av-erro"); err.hidden = true;
  const para = [...document.querySelectorAll("#av-ps input:checked")].map(i => i.value);
  const args = {p_titulo: $("av-tit").value, p_texto: $("av-txt").value, p_link: $("av-lk").checked ? location.href : null, p_para: null, p_setor: null, p_todos: false};
  if(alvo === "todos") args.p_todos = true; else if(alvo.startsWith("setor:")) args.p_setor = alvo.slice(6); else args.p_para = para;
  if(alvo === "pessoas" && !para.length){ err.textContent = "Escolha pelo menos uma pessoa."; err.hidden = false; return; }
  if(alvo === "todos" && !confirm("Enviar esta notificação para todas as pessoas do portal?")) return;
  $("av-env").disabled = true;
  const {data, error} = await sb.rpc("portal_notificar", args);
  if(error){ err.textContent = error.message; err.hidden = false; $("av-env").disabled = false; return; }
  await carregarNotifs(); MODO_N = "enviadas"; VISTA = "lista"; desenhar();
  toast("Notificação enviada", data === 1 ? "1 pessoa vai receber." : data + " pessoas vão receber.");
}

/* ---------- conversas ---------- */
function htmlConversas(){
  let h = '<div class="av-bd"><div class="av-bar"><span class="av-sp"></span><button type="button" class="av-btn" id="av-grupo">+ Grupo</button><button type="button" class="av-btn pri" id="av-nconv">+ Conversa</button></div>';
  if(!CONVS.length) h += '<div class="av-vz">Nenhuma conversa ainda. Comece uma com alguém da equipe.</div>';
  h += CONVS.map(c => '<button type="button" class="av-it' + (+c.nao_lidas ? ' nova' : '') + '" data-c="' + c.id + '">' + avatarConv(c)
    + '<div class="av-tx"><b>' + esc(nomeConv(c)) + '</b><div class="av-pv">' + (c.ultima_previa ? (c.ultima_de === meu() ? "Você: " : (c.tipo === "grupo" && c.ultima_de ? esc(nomeCurto(c.ultima_de).split(" ")[0]) + ": " : "")) + esc(c.ultima_previa) : (c.tipo === "grupo" ? (c.membros || []).length + " pessoas" : "Sem mensagens")) + '</div>'
    + '<small>' + esc(quando(c.ultima_em)) + '</small></div>' + (+c.nao_lidas ? '<span class="av-n">' + c.nao_lidas + '</span>' : '') + '</button>').join("");
  return h + '</div>';
}
function htmlNovaConversa(){
  const grupo = VISTA_NOVA === "grupo";
  return '<div class="av-bd"><form class="av-f" id="av-fc">'
    + '<div class="av-bar"><button type="button" class="av-x" id="av-volta" aria-label="Voltar">' + ICV + '</button><b style="font-size:15px">' + (grupo ? "Novo grupo" : "Nova conversa") + '</b></div>'
    + (grupo ? '<label>Nome do grupo<input id="av-gn" maxlength="80" required placeholder="Ex.: Campanhas de janeiro"></label>' : '')
    + '<input type="search" id="av-busca" placeholder="Buscar pessoa…">'
    + (grupo ? '<div class="av-ps" id="av-ps">' + opcoesPessoas() + '</div>'
             : '<div class="av-ps" id="av-ps">' + PESSOAS.filter(p => p.email !== meu()).map(p => '<label data-busca="' + esc(((p.nome || "") + " " + p.email + " " + P.nomeSetor(p.setor)).toLowerCase()) + '" data-dm="' + esc(p.email) + '">' + avatar(p) + esc(p.nome || p.email) + '<small>' + esc(P.nomeSetor(p.setor) || "") + '</small></label>').join("") + '</div>')
    + '<p class="av-err" id="av-erro" hidden></p>'
    + (grupo ? '<div class="av-bar"><span class="av-sp"></span><button class="av-btn pri" id="av-env">Criar grupo</button></div>' : '')
    + '</form></div>';
}
let VISTA_NOVA = "direta";
function htmlConversa(){
  const c = CONVS.find(x => x.id === CONV) || {id: CONV, tipo: "direta", membros: []};
  const sub = c.tipo === "grupo" ? (c.membros || []).map(m => (m.nome || m.email).split(" ")[0]).join(", ") : P.nomeSetor(((c.membros || []).find(m => m.email !== meu()) || {}).setor);
  let h = '<div class="av-ch"><button type="button" class="av-x" id="av-volta" aria-label="Voltar">' + ICV + '</button>' + avatarConv(c) + '<b>' + esc(nomeConv(c)) + '<small>' + esc(sub || "") + '</small></b>'
    + (c.tipo === "grupo" ? '<button type="button" class="av-btn" id="av-add" title="Adicionar pessoas">+ Pessoa</button><button type="button" class="av-btn" id="av-sair">Sair</button>' : '') + '</div>';
  h += '<div class="av-ms" id="av-ms">' + htmlMsgs(c) + '</div>';
  h += '<form class="av-in" id="av-fm"><textarea id="av-msg" placeholder="Escreva uma mensagem…" maxlength="4000" rows="1"></textarea><button aria-label="Enviar">' + ICE + '</button></form>';
  return h;
}
function htmlMsgs(c){
  if(!MSGS.length) return '<div class="av-vz">' + (MSGS.carregando ? "Carregando…" : "Nenhuma mensagem ainda. Diga oi!") + '</div>';
  let ult = "", h = "";
  MSGS.forEach(m => {
    const d = dia(m.criada_em); if(d !== ult){ h += '<div class="av-dia">' + esc(d) + '</div>'; ult = d; }
    const eu = m.de === meu();
    h += '<div class="av-m' + (eu ? ' eu' : '') + '">' + (!eu && c.tipo === "grupo" ? '<em>' + esc(nomeCurto(m.de)) + '</em>' : '') + linkTexto(m.texto)
      + '<i>' + new Date(m.criada_em).toLocaleTimeString("pt-BR", {hour: "2-digit", minute: "2-digit"}) + '</i></div>';
  });
  return h;
}
function rolarFim(){ const ms = $("av-ms"); if(ms) ms.scrollTop = ms.scrollHeight; }
async function carregarConversa(id){
  CONV = id; MSGS = []; MSGS.carregando = true; VISTA = "conversa"; ABA = "chat"; desenhar();
  const {data, error} = await sb.from("chat_mensagens").select("id,conversa_id,de,texto,criada_em").eq("conversa_id", id).order("id", {ascending: false}).limit(200);
  if(CONV !== id) return;
  MSGS = error ? [] : (data || []).reverse();
  desenhar(); rolarFim(); marcarLida(id);
  const t = $("av-msg"); if(t) t.focus();
}
async function marcarLida(id){
  const c = CONVS.find(x => x.id === id); if(c){ c.nao_lidas = 0; contadores(); }
  await sb.rpc("chat_lida", {p_conversa: id});
}
async function enviarMsg(e){
  e && e.preventDefault();
  const t = $("av-msg"), texto = t.value.trim(); if(!texto || !CONV) return;
  t.value = ""; t.style.height = "";
  const {data, error} = await sb.from("chat_mensagens").insert({conversa_id: CONV, texto}).select("id,conversa_id,de,texto,criada_em").single();
  if(error){ t.value = texto; toast("Não consegui enviar", error.message); return; }
  if(!MSGS.some(m => m.id === data.id)){ MSGS.push(data); const ms = $("av-ms"); if(ms){ ms.innerHTML = htmlMsgs(CONVS.find(x => x.id === CONV) || {}); rolarFim(); } }
  const c = CONVS.find(x => x.id === CONV); if(c){ c.ultima_previa = texto.slice(0, 140); c.ultima_de = meu(); c.ultima_em = data.criada_em; CONVS.sort((a, b) => b.ultima_em.localeCompare(a.ultima_em)); }
  else carregarConvs();
}

/* ---------- eventos dos elementos desenhados ---------- */
function ligar(){
  const on = (id, f) => { const el = $(id); if(el) el.onclick = f; };
  on("av-volta", () => { VISTA = "lista"; CONV = null; desenhar(); });
  on("av-cancela", () => { VISTA = "lista"; desenhar(); });
  on("av-nova", () => { VISTA = "nova"; desenhar(); $("av-tit").focus(); });
  on("av-nconv", () => { VISTA = "nova"; VISTA_NOVA = "direta"; desenhar(); $("av-busca").focus(); });
  on("av-grupo", () => { VISTA = "nova"; VISTA_NOVA = "grupo"; desenhar(); $("av-gn").focus(); });
  on("av-todas", async () => { NOTIF.forEach(n => { if(n.para === meu()) n.lida_em = n.lida_em || new Date().toISOString(); }); desenhar(); await sb.rpc("portal_notif_lidas", {p_ids: null}); });
  document.querySelectorAll("#av-corpo [data-modo]").forEach(b => b.onclick = () => { MODO_N = b.dataset.modo; desenhar(); });
  document.querySelectorAll("#av-corpo [data-n]").forEach(el => el.onclick = async e => {
    const del = e.target.closest("[data-del]");
    const n = NOTIF.find(x => x.id === +el.dataset.n); if(!n) return;
    if(del){ e.stopPropagation(); NOTIF = NOTIF.filter(x => x !== n); desenhar(); await sb.from("portal_notificacoes").delete().eq("id", n.id); return; }
    if(n.para === meu() && !n.lida_em){ n.lida_em = new Date().toISOString(); el.classList.remove("nova"); contadores(); await sb.rpc("portal_notif_lidas", {p_ids: [n.id]}); }
  });
  document.querySelectorAll("#av-corpo [data-c]").forEach(el => el.onclick = () => carregarConversa(el.dataset.c));
  const busca = $("av-busca"); if(busca) busca.oninput = () => { const q = busca.value.trim().toLowerCase(); document.querySelectorAll("#av-ps label").forEach(l => l.hidden = q && !l.dataset.busca.includes(q)); };
  const alvo = $("av-alvo"); if(alvo) alvo.onchange = () => { $("av-escolha").hidden = alvo.value !== "pessoas"; };
  const fn = $("av-fn"); if(fn) fn.onsubmit = enviarNotif;
  document.querySelectorAll("#av-ps [data-dm]").forEach(l => l.onclick = async () => {
    const {data, error} = await sb.rpc("chat_abrir_direta", {p_email: l.dataset.dm});
    if(error){ const er = $("av-erro"); er.textContent = error.message; er.hidden = false; return; }
    if(!CONVS.some(c => c.id === data)){ const p = pessoa(l.dataset.dm), e2 = pessoa(meu()); CONVS.unshift({id: data, tipo: "direta", membros: [Object.assign({}, e2, {email: meu()}), p], nao_lidas: 0, ultima_em: new Date().toISOString()}); }
    carregarConversa(data);
  });
  const fc = $("av-fc"); if(fc && VISTA_NOVA === "grupo") fc.onsubmit = async e => {
    e.preventDefault(); const er = $("av-erro"); er.hidden = true;
    const emails = [...document.querySelectorAll("#av-ps input:checked")].map(i => i.value);
    if(!emails.length){ er.textContent = "Escolha quem participa do grupo."; er.hidden = false; return; }
    const {data, error} = await sb.rpc("chat_criar_grupo", {p_nome: $("av-gn").value, p_emails: emails});
    if(error){ er.textContent = error.message; er.hidden = false; return; }
    await carregarConvs(); carregarConversa(data);
  };
  const fm = $("av-fm"); if(fm){
    fm.onsubmit = enviarMsg;
    const t = $("av-msg");
    t.onkeydown = e => { if(e.key === "Enter" && !e.shiftKey){ e.preventDefault(); enviarMsg(); } };
    t.oninput = () => { t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight, 140) + "px"; };
  }
  on("av-sair", async () => { if(!confirm("Sair deste grupo? Você deixa de ver as mensagens dele.")) return; await sb.rpc("chat_sair", {p_conversa: CONV}); CONVS = CONVS.filter(c => c.id !== CONV); CONV = null; VISTA = "lista"; desenhar(); });
  on("av-add", () => {
    const c = CONVS.find(x => x.id === CONV); if(!c) return;
    const ja = (c.membros || []).map(m => m.email);
    const corpo = $("av-corpo");
    corpo.innerHTML = '<div class="av-bd"><form class="av-f" id="av-fa"><div class="av-bar"><button type="button" class="av-x" id="av-volta2" aria-label="Voltar">' + ICV + '</button><b style="font-size:15px">Adicionar ao grupo</b></div>'
      + '<div class="av-ps" id="av-ps">' + PESSOAS.filter(p => !ja.includes(p.email)).map(p => '<label><input type="checkbox" value="' + esc(p.email) + '">' + avatar(p) + esc(p.nome || p.email) + '<small>' + esc(P.nomeSetor(p.setor) || "") + '</small></label>').join("") + '</div>'
      + '<div class="av-bar"><span class="av-sp"></span><button class="av-btn pri">Adicionar</button></div></form></div>';
    $("av-volta2").onclick = () => desenhar();
    $("av-fa").onsubmit = async e => { e.preventDefault(); const emails = [...document.querySelectorAll("#av-fa input:checked")].map(i => i.value); if(emails.length){ const {error} = await sb.rpc("chat_adicionar", {p_conversa: CONV, p_emails: emails}); if(error){ toast("Não consegui adicionar", error.message); return; } await carregarConvs(); } desenhar(); rolarFim(); };
  });
}

/* ---------- dados ---------- */
async function carregarNotifs(){
  const {data} = await sb.from("portal_notificacoes").select("id,para,de,titulo,texto,link,criada_em,lida_em").order("criada_em", {ascending: false}).limit(200);
  NOTIF = data || []; contadores(); if(aberta() && ABA === "notif" && VISTA === "lista") desenhar();
}
async function carregarConvs(){
  const {data} = await sb.rpc("chat_minhas");
  CONVS = data || []; contadores(); if(aberta() && ABA === "chat" && VISTA === "lista") desenhar();
}
function tempoReal(){
  if(CANAL) sb.removeChannel(CANAL);
  CANAL = sb.channel("avisos-" + meu())
    .on("postgres_changes", {event: "INSERT", schema: "public", table: "portal_notificacoes", filter: "para=eq." + meu()}, ev => {
      const n = ev.new; if(NOTIF.some(x => x.id === n.id)) return;
      NOTIF.unshift(n); contadores();
      if(aberta() && ABA === "notif" && VISTA === "lista") desenhar();
      else toast("🔔 " + nomeCurto(n.de) + ": " + n.titulo, n.texto, () => abrir("notif"));
    })
    .on("postgres_changes", {event: "INSERT", schema: "public", table: "chat_mensagens"}, ev => {
      const m = ev.new;
      const c = CONVS.find(x => x.id === m.conversa_id);
      if(aberta() && CONV === m.conversa_id && VISTA === "conversa"){
        if(!MSGS.some(x => x.id === m.id)){ MSGS.push(m); const ms = $("av-ms"); if(ms){ const fim = ms.scrollHeight - ms.scrollTop - ms.clientHeight < 80; ms.innerHTML = htmlMsgs(c || {}); if(fim || m.de === meu()) rolarFim(); } }
        if(m.de !== meu()) marcarLida(m.conversa_id);
        if(c){ c.ultima_previa = m.texto.slice(0, 140); c.ultima_de = m.de; c.ultima_em = m.criada_em; }
        return;
      }
      if(m.de === meu()) return;
      if(!c){ carregarConvs(); }
      else { c.nao_lidas = (+c.nao_lidas || 0) + 1; c.ultima_previa = m.texto.slice(0, 140); c.ultima_de = m.de; c.ultima_em = m.criada_em; CONVS.sort((a, b) => b.ultima_em.localeCompare(a.ultima_em)); contadores(); if(aberta() && ABA === "chat" && VISTA === "lista") desenhar(); }
      toast("💬 " + nomeCurto(m.de) + (c && c.tipo === "grupo" ? " em " + (c.nome || "grupo") : ""), m.texto, () => abrir("chat", m.conversa_id));
    })
    .subscribe();
}

let iniciado = false;
async function iniciar(){
  if(iniciado) return;
  const {data: {session}} = await sb.auth.getSession(); if(!session) return;
  iniciado = true;
  try{ EU = await P.eu(); }catch(_){ iniciado = false; return; }
  if(!EU || !EU.ativo){ iniciado = false; return; }
  const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  const {data} = await sb.rpc("portal_pessoas"); PESSOAS = data || [];
  montarBotoes();
  // o menu lateral pode ser montado depois (Portal.shell); remonta os botões quando ele aparecer
  // a barra comum pode ser montada depois (Portal.shell); quando aparecer, os botões próprios saem
  const obs = new MutationObserver(() => {
    if(document.querySelector(".pt-ferr")){ if(BTNS.length) montarBotoes(); obs.disconnect(); return; }
    if(BTNS.length && !BTNS.every(b => document.body.contains(b))) montarBotoes();
  });
  if(!document.querySelector(".pt-ferr")) obs.observe(document.body, {childList: true, subtree: true});
  await Promise.all([carregarNotifs(), carregarConvs()]);
  tempoReal();
  // ao voltar para a aba depois de um tempo, confere se perdeu algo
  document.addEventListener("visibilitychange", () => { if(!document.hidden){ carregarNotifs(); carregarConvs(); } });
}
sb.auth.onAuthStateChange((ev) => {
  if(ev === "SIGNED_IN" || ev === "INITIAL_SESSION") setTimeout(iniciar, 0);
  if(ev === "SIGNED_OUT"){ iniciado = false; BTNS.forEach(b => b.remove()); BTNS = []; if(CANAL) sb.removeChannel(CANAL); fechar(); }
});
if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar); else iniciar();

window.PortalAvisos = {abrir, fechar, recebidas, lida, todasLidas, contadores};
})();
