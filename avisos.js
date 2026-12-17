/* CORA Wainer: notificações entre pessoas, Mensagens (chat interno) e app instalável com push.
   Carregado pelo portal.js em todas as páginas.
   - Notificações: entram no sino da barra comum (Portal.ferramentas) junto com os avisos do CORA;
     a gaveta lateral mostra recebidas e enviadas e o formulário "Notificar alguém".
   - Mensagens: janelas de conversa no canto da tela (no celular, tela cheia), estilo WhatsApp:
     conversas diretas e grupos, busca em todas as conversas, fotos e arquivos, responder, apagar,
     vistos (✓✓), "digitando…", quem está online e som.
   - App: registra o sw.js (instalar na tela inicial e receber push com o app fechado).
   Banco (Supabase): portal_notificacoes, chat_conversas, chat_membros, chat_mensagens, portal_push,
   bucket privado "chat"; RPCs portal_pessoas, portal_notificar, portal_notif_lidas, chat_minhas,
   chat_abrir_direta, chat_criar_grupo, chat_adicionar, chat_sair, chat_lida, chat_buscar, chat_apagar, chat_excluir (conversa inteira; registro em chat_exclusoes),
   portal_push_registrar, portal_push_remover, portal_push_testar. O push sai da Edge Function portal-push. */
(function(){
"use strict";
if(window.PortalAvisos) return;
const P = window.Portal; if(!P) return;
const sb = P.sb, esc = P.esc, CFG = window.PORTAL_CONFIG || {};
const BASE = (() => { const s = [...document.scripts].find(x => /\/avisos\.js(\?|$)/.test(x.src)); return s ? s.src.replace(/avisos\.js(\?.*)?$/, "") : new URL("./", location.href).href; })();

/* ---------- ícones ---------- */
const sv = d => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
const IC = {
  sino: sv('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>'),
  chat: sv('<path d="M21 12a8 8 0 0 1-11.8 7L4 20l1.1-4.6A8 8 0 1 1 21 12z"/>'),
  x: sv('<path d="M6 6l12 12M18 6 6 18"/>'),
  min: sv('<path d="M5 12h14"/>'),
  volta: sv('<path d="M15 18l-6-6 6-6"/>'),
  env: sv('<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/>'),
  clipe: sv('<path d="m21.4 11.6-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>'),
  resp: sv('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  copia: sv('<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'),
  lixo: sv('<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>'),
  arq: sv('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>'),
  baixa: sv('<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>'),
  som: sv('<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>'),
  mudo: sv('<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/>'),
  mais: sv('<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>'),
  grupo: sv('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>'),
  cel: sv('<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>')
};

const CSS = `
.av-b{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;padding:0 5px;border-radius:99px;background:var(--critico,#d77966);color:#fff;font:800 11px/18px var(--display,system-ui);text-align:center;box-shadow:0 0 0 2px var(--superficie,#fff)}
.av-b[hidden]{display:none}
.av-float{position:fixed;right:18px;bottom:18px;z-index:70;display:flex;gap:8px}
.av-float button{position:relative;width:46px;height:46px;border-radius:50%;border:1px solid var(--linha,#e4dccd);background:var(--superficie,#fff);color:var(--texto,#073f3e);display:grid;place-items:center;cursor:pointer;box-shadow:0 8px 24px -12px rgba(0,0,0,.45)}
.av-float svg{width:20px;height:20px}
.av-scrim{position:fixed;inset:0;background:rgba(4,20,30,.35);z-index:90}
.av-scrim[hidden],.av-dr[hidden]{display:none}
.av-dr,.ch-p,.ch-w{font-family:var(--body,"Mona Sans",system-ui,sans-serif);font-size:14px;color:var(--texto,#073f3e)}
.av-dr *,.ch-p *,.ch-w *{box-sizing:border-box}
.av-dr{position:fixed;top:0;right:0;bottom:0;width:min(440px,100vw);z-index:91;display:flex;flex-direction:column;background:var(--fundo,#f3ede2);box-shadow:-20px 0 50px -30px rgba(0,0,0,.6)}
.av-hd{display:flex;align-items:center;gap:8px;padding:14px 14px 4px}
.av-hd h2{flex:1;margin:0;font:800 18px var(--display,inherit);display:flex;align-items:center;gap:8px}
.av-hd h2 svg{width:20px;height:20px}
.av-x{border:0;background:none;width:34px;height:34px;border-radius:10px;display:grid;place-items:center;cursor:pointer;color:inherit;flex:none;padding:0}
.av-x:hover{background:var(--superficie-2,#f8f3ea)}
.av-x svg{width:18px;height:18px}
.av-bd{flex:1;overflow:auto;padding:10px 14px 18px;display:flex;flex-direction:column;gap:8px}
.av-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.av-sp{flex:1}
.av-btn{border:1px solid var(--linha,#e4dccd);background:var(--superficie,#fff);color:var(--texto,#073f3e);border-radius:10px;padding:7px 11px;font:700 13px var(--display,inherit);cursor:pointer;display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.av-btn svg{width:15px;height:15px}
.av-btn:hover{border-color:var(--marca,#21776a)}
.av-btn.pri{background:var(--marca,#21776a);border-color:var(--marca,#21776a);color:var(--sobre-marca,#fff)}
.av-btn:disabled{opacity:.55;cursor:default}
.av-seg{display:inline-flex;background:var(--superficie-2,#f8f3ea);border-radius:9px;padding:3px}
.av-seg button{border:0;background:none;padding:5px 10px;border-radius:7px;font:700 12.5px var(--display,inherit);color:var(--texto-suave,#4f6b66);cursor:pointer}
.av-seg button[aria-pressed="true"]{background:var(--superficie,#fff);color:var(--texto,#073f3e)}
.av-it{display:flex;gap:10px;align-items:flex-start;background:var(--superficie,#fff);border:1px solid var(--linha,#e4dccd);border-radius:14px;padding:10px 12px;cursor:pointer;text-align:left;width:100%;font:inherit;color:inherit}
.av-it:hover{border-color:var(--marca,#21776a)}
.av-it.nova{border-left:4px solid var(--marca,#21776a)}
.av-tx{flex:1;min-width:0}
.av-it b{display:block;font-size:14px}
.av-it p{margin:3px 0 0;white-space:pre-wrap;word-break:break-word;font-size:13.5px}
.av-it small{display:block;color:var(--texto-suave,#4f6b66);font-size:12px;margin-top:4px}
.av-it a{color:var(--marca,#21776a);font-weight:700}
.av-av{width:36px;height:36px;border-radius:50%;flex:none;display:inline-grid;place-items:center;background:var(--marca-suave,#dcebd6);color:var(--origem,#073f3e);font:800 13px var(--display,inherit);object-fit:cover}
.av-av.g{background:var(--superficie-2,#f8f3ea);border:1px solid var(--linha,#e4dccd)}
.av-av.g svg{width:18px;height:18px}
.av-avw{position:relative;flex:none;display:inline-flex}
.av-avw.on::after{content:"";position:absolute;right:0;bottom:0;width:10px;height:10px;border-radius:50%;background:#3cb371;box-shadow:0 0 0 2px var(--superficie,#fff)}
.av-vz{color:var(--texto-suave,#4f6b66);text-align:center;padding:24px 10px;font-size:13.5px}
.av-f{display:flex;flex-direction:column;gap:10px;background:var(--superficie,#fff);border:1px solid var(--linha,#e4dccd);border-radius:14px;padding:12px}
.av-f label{display:flex;flex-direction:column;gap:5px;font-size:12.5px;font-weight:700;color:var(--texto-suave,#4f6b66)}
.av-f label.ck{flex-direction:row;align-items:center;gap:8px;color:var(--texto,#073f3e);font-weight:600}
.av-f input:not([type=checkbox]),.av-f textarea,.av-f select,.ch-busca input,.av-bd > .av-filtro{font:inherit;font-size:14px;color:var(--texto,#073f3e);border:1px solid var(--linha,#e4dccd);background:var(--fundo,#f3ede2);border-radius:10px;padding:8px 10px;width:100%}
.av-f textarea{min-height:80px;resize:vertical}
.av-ps{max-height:240px;overflow:auto;border:1px solid var(--linha,#e4dccd);border-radius:10px;background:var(--fundo,#f3ede2)}
.av-ps label,.av-ps button{display:flex;flex-direction:row;align-items:center;gap:8px;padding:7px 10px;color:var(--texto,#073f3e);font:600 14px var(--body,inherit);cursor:pointer;border:0;border-bottom:1px solid var(--linha,#e4dccd);background:none;width:100%;text-align:left}
.av-ps label:last-child,.av-ps button:last-child{border-bottom:0}
.av-ps button:hover{background:var(--superficie,#fff)}
.av-ps [hidden]{display:none}
.av-ps small{color:var(--texto-suave,#4f6b66);font-weight:600;margin-left:auto;font-size:11.5px}
.av-ps .av-av{width:28px;height:28px;font-size:10.5px}
.av-err{color:var(--critico-texto,#a8473a);font-weight:700;font-size:13px;margin:0}
.av-push{background:var(--marca-suave,#dcebd6);border-radius:14px;padding:10px 12px;display:flex;gap:10px;align-items:center;font-size:13px}
.av-push > svg{width:20px;height:20px;flex:none}
.av-push .av-tx b{display:block;font-size:13.5px}
.av-push .av-btn{padding:6px 10px}
.av-toast{position:fixed;right:18px;bottom:18px;z-index:120;max-width:340px;background:var(--origem,#073f3e);color:#fff;border-radius:14px;padding:10px 14px;box-shadow:0 14px 40px -18px rgba(0,0,0,.7);cursor:pointer;font:500 13.5px var(--body,system-ui)}
.av-toast b{display:block;font-size:14px}
.ch-dock{position:fixed;right:16px;bottom:0;z-index:85;display:flex;flex-direction:row-reverse;align-items:flex-end;gap:12px;pointer-events:none}
.ch-p,.ch-w{pointer-events:auto;background:var(--fundo,#f3ede2);border:1px solid var(--linha,#e4dccd);border-bottom:0;border-radius:16px 16px 0 0;box-shadow:0 -6px 40px -18px rgba(0,0,0,.45);display:flex;flex-direction:column;overflow:hidden}
.ch-p{width:360px;height:min(600px,calc(100vh - 80px))}
.ch-w{width:360px;height:min(540px,calc(100vh - 80px))}
.ch-w.min{height:auto}
.ch-w.min .ch-corpo{display:none}
.ch-hd{display:flex;align-items:center;gap:9px;padding:9px 8px 9px 12px;background:var(--origem,#073f3e);color:#fff;cursor:pointer;flex:none}
.ch-hd .t{flex:1;min-width:0}
.ch-hd b{display:block;font:800 14.5px var(--display,inherit);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ch-hd small{display:block;font-size:12px;color:rgba(255,255,255,.75);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ch-hd small.dig{color:var(--crescimento,#9ed86b);font-weight:700}
.ch-hd .av-x{color:#fff;width:30px;height:30px}
.ch-hd .av-x:hover{background:rgba(255,255,255,.12)}
.ch-hd .av-x svg{width:16px;height:16px}
.ch-hd .av-av{width:32px;height:32px;font-size:12px}
.ch-hd .av-avw.on::after{box-shadow:0 0 0 2px var(--origem,#073f3e)}
.ch-hd .nb{min-width:19px;height:19px;border-radius:99px;background:var(--critico,#d77966);color:#fff;font:800 11px/19px var(--display,inherit);text-align:center;padding:0 5px}
.ch-corpo{display:flex;flex-direction:column;flex:1;min-height:0;position:relative}
.ch-busca{padding:10px 12px 4px;display:flex;gap:8px}
.ch-busca input{background:var(--superficie,#fff)}
.ch-l{flex:1;overflow:auto;padding:6px 8px 10px}
.ch-l .tt{font:800 11px var(--display,inherit);letter-spacing:.12em;text-transform:uppercase;color:var(--texto-suave,#4f6b66);padding:10px 6px 4px}
.ch-c{display:flex;gap:10px;align-items:center;width:100%;border:0;background:none;border-radius:12px;padding:8px;cursor:pointer;text-align:left;font:inherit;color:inherit}
.ch-c:hover{background:var(--superficie,#fff)}
.ch-c .av-tx b{display:flex;gap:6px;align-items:baseline;font-size:14px}
.ch-c .av-tx b span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ch-c .av-tx b i{font-style:normal;font-weight:600;font-size:11.5px;color:var(--texto-suave,#4f6b66)}
.ch-c .pv{display:flex;gap:6px;align-items:center;color:var(--texto-suave,#4f6b66);font-size:13px;margin-top:1px}
.ch-c .pv > span:first-child{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ch-c .pv em{font-style:normal;color:var(--marca,#21776a);font-weight:700}
.ch-c.nova .av-tx b span,.ch-c.nova .pv > span:first-child{color:var(--texto,#073f3e);font-weight:800}
.ch-c .n{min-width:20px;height:20px;border-radius:99px;background:var(--marca,#21776a);color:var(--sobre-marca,#fff);font:800 11.5px/20px var(--display,inherit);text-align:center;padding:0 6px;flex:none}
.ch-c mark{background:var(--atencao-suave,#fbe9cf);color:inherit;border-radius:3px}
.ch-pe{border-top:1px solid var(--linha,#e4dccd);padding:8px 10px;display:flex;flex-direction:column;gap:6px}
.ch-ms{flex:1;overflow:auto;padding:10px 12px;display:flex;flex-direction:column;gap:3px;background:var(--fundo,#f3ede2)}
.ch-m{position:relative;max-width:84%;align-self:flex-start;background:var(--superficie,#fff);border-radius:12px 12px 12px 4px;padding:6px 10px 5px;white-space:pre-wrap;word-break:break-word;box-shadow:0 1px 1px rgba(0,0,0,.06);margin-top:5px}
.ch-m.eu{align-self:flex-end;background:var(--marca-suave,#dcebd6);border-radius:12px 12px 4px 12px}
.ch-m.seg{margin-top:0}
.ch-m.alvo{outline:2px solid var(--atencao,#f1ab55);outline-offset:2px}
.ch-m em.q{display:block;font-style:normal;font-weight:800;font-size:12px;color:var(--marca,#21776a);margin-bottom:1px}
.ch-m .rodape{display:inline-flex;align-items:center;gap:3px;font-size:10.5px;color:var(--texto-suave,#4f6b66);float:right;margin:4px 0 0 10px;line-height:1.4}
.ch-m .vt{font-weight:800;letter-spacing:-.25em;padding-right:.25em}
.ch-m .vt.lido{color:#2b8fd6}
.ch-m.apag{font-style:italic;color:var(--texto-suave,#4f6b66)}
.ch-m a{color:var(--marca,#21776a);font-weight:700}
.ch-m .cit{display:block;border-left:3px solid var(--marca,#21776a);background:rgba(0,0,0,.05);border-radius:6px;padding:4px 8px;margin:0 0 4px;font-size:12.5px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.ch-m .cit b{display:block;font-size:11.5px;color:var(--marca,#21776a)}
.ch-m img.foto{display:block;max-width:100%;width:240px;max-height:260px;object-fit:cover;border-radius:8px;margin:2px 0 3px;cursor:zoom-in;background:var(--superficie-2,#f8f3ea);min-height:80px}
.ch-m .doc{display:flex;align-items:center;gap:8px;background:rgba(0,0,0,.05);border-radius:8px;padding:7px 9px;margin:2px 0 3px;text-decoration:none;color:inherit;min-width:210px;white-space:normal}
.ch-m .doc svg{width:22px;height:22px;flex:none}
.ch-m .doc span{flex:1;min-width:0;font-weight:700;font-size:13px;overflow:hidden;text-overflow:ellipsis}
.ch-m .doc small{display:block;font-weight:600;font-size:11px;color:var(--texto-suave,#4f6b66)}
.ch-m .acs{position:absolute;top:-14px;right:4px;display:none;gap:2px;background:var(--superficie,#fff);border:1px solid var(--linha,#e4dccd);border-radius:9px;padding:2px;box-shadow:0 4px 12px -6px rgba(0,0,0,.4);z-index:2}
.ch-m:hover .acs,.ch-m.toque .acs{display:flex}
.ch-m .acs button{border:0;background:none;width:26px;height:26px;border-radius:7px;display:grid;place-items:center;cursor:pointer;color:var(--texto-suave,#4f6b66);padding:0}
.ch-m .acs button:hover{background:var(--superficie-2,#f8f3ea);color:var(--texto,#073f3e)}
.ch-m .acs svg{width:14px;height:14px}
.ch-dia{align-self:center;font-size:11.5px;font-weight:700;color:var(--texto-suave,#4f6b66);background:var(--superficie,#fff);border-radius:8px;padding:3px 10px;margin:8px 0 4px;box-shadow:0 1px 1px rgba(0,0,0,.06)}
.ch-mais{align-self:center;margin-bottom:6px}
.ch-resp{display:flex;align-items:center;gap:8px;margin:0 10px;padding:6px 8px 6px 10px;border-left:3px solid var(--marca,#21776a);background:var(--superficie,#fff);border-radius:8px 8px 0 0;font-size:12.5px}
.ch-resp[hidden]{display:none}
.ch-resp .av-tx b{display:block;color:var(--marca,#21776a);font-size:12px}
.ch-resp .av-tx span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ch-in{display:flex;gap:6px;padding:8px 10px 10px;align-items:flex-end;background:var(--fundo,#f3ede2)}
.ch-in textarea{flex:1;font:inherit;font-size:14px;color:var(--texto,#073f3e);border:1px solid var(--linha,#e4dccd);background:var(--superficie,#fff);border-radius:20px;padding:9px 14px;resize:none;height:40px;max-height:130px;line-height:1.4}
.ch-in button{width:40px;height:40px;border-radius:50%;border:0;display:grid;place-items:center;cursor:pointer;flex:none;padding:0}
.ch-in .env{background:var(--marca,#21776a);color:var(--sobre-marca,#fff)}
.ch-in .clp{background:none;color:var(--texto-suave,#4f6b66)}
.ch-in .clp:hover{background:var(--superficie-2,#f8f3ea)}
.ch-in svg{width:19px;height:19px}
.ch-env{font-size:12px;font-weight:700;color:var(--texto-suave,#4f6b66);padding:0 14px 4px}
.ch-env[hidden]{display:none}
.ch-drop{position:absolute;inset:0;background:rgba(33,119,106,.14);border:2px dashed var(--marca,#21776a);display:grid;place-items:center;font-weight:800;color:var(--marca,#21776a);z-index:3;pointer-events:none}
.ch-drop[hidden]{display:none}
.ch-menu{position:absolute;right:8px;top:6px;z-index:5;background:var(--superficie,#fff);border:1px solid var(--linha,#e4dccd);border-radius:12px;box-shadow:0 12px 30px -12px rgba(0,0,0,.4);padding:4px;display:flex;flex-direction:column;min-width:180px}
.ch-menu button{border:0;background:none;text-align:left;padding:8px 10px;border-radius:8px;font:600 13.5px var(--body,inherit);color:var(--texto,#073f3e);cursor:pointer}
.ch-menu button:hover{background:var(--superficie-2,#f8f3ea)}
.ch-menu button.perigo{color:var(--critico-texto,#b3261e)}
.ch-zoom{position:fixed;inset:0;z-index:130;background:rgba(0,0,0,.85);display:grid;place-items:center;cursor:zoom-out}
.ch-zoom img{max-width:94vw;max-height:88vh;border-radius:6px}
.ch-zoom a{position:fixed;top:16px;right:16px;color:#fff;font:700 14px system-ui;background:rgba(255,255,255,.15);padding:8px 12px;border-radius:10px;text-decoration:none}
@media (max-width:700px){
  .ch-dock{right:0;left:0;top:0;bottom:0;display:block}
  .ch-p,.ch-w{position:fixed;inset:0;width:auto;height:auto;border-radius:0;border:0}
  .ch-w.min{display:none}
  .ch-p .ch-hd,.ch-w .ch-hd{padding-top:calc(9px + env(safe-area-inset-top))}
  .ch-in{padding-bottom:calc(10px + env(safe-area-inset-bottom))}
  .ch-in textarea{font-size:16px}
  .av-dr{width:100vw}
  .av-toast{left:12px;right:12px;max-width:none;bottom:calc(12px + env(safe-area-inset-bottom))}
}
`;

/* ---------- estado ---------- */
let EU = null, PESSOAS = [], NOTIF = [], CONVS = [], MODO_N = "recebidas", VISTA_N = "lista";
const LISTA = {aberta: false, vista: "lista", q: "", res: null, conv: null};
const JAN = []; // janelas abertas: {id, min, msgs, resp, el, mais, canal, dig}
const ONLINE = new Set();
let CANAL = null, PRES = null, BTNS = [], INSTALAR = null, iniciado = false;
let REG = null, PUSH_ATIVO = false, PUSH_ERRO = "";
const URLS = {};
const meu = () => (EU && EU.email || "").toLowerCase();
const $ = id => document.getElementById(id);
const somLigado = () => { try{ return localStorage.getItem("portal-som") !== "0"; }catch(_){ return true; } };

/* ---------- utilidades ---------- */
function pessoa(email){ email = (email || "").toLowerCase(); return PESSOAS.find(p => p.email === email) || {email, nome: email.split("@")[0]}; }
function nomeCurto(email){ if(email === meu()) return "Você"; const p = pessoa(email); return p.nome ? p.nome.split(" ").slice(0, 2).join(" ") : email; }
function avatar(p, on){ const a = p && p.foto_url ? '<img class="av-av" src="' + esc(p.foto_url) + '" alt="">' : '<span class="av-av">' + esc(P.iniciais(p)) + '</span>'; return on === undefined ? a : '<span class="av-avw' + (on ? ' on' : '') + '">' + a + '</span>'; }
function hora(t){ return new Date(t).toLocaleTimeString("pt-BR", {hour: "2-digit", minute: "2-digit"}); }
function quando(t){
  if(!t) return "";
  const d = new Date(t), s = (Date.now() - d) / 1000;
  if(s < 60) return "agora"; if(s < 3600) return Math.floor(s / 60) + " min";
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  if(d >= hoje) return hora(t);
  if(d >= new Date(hoje - 864e5)) return "ontem";
  return d.toLocaleDateString("pt-BR", {day: "2-digit", month: "2-digit"});
}
function dia(t){ const d = new Date(t), h = new Date(); h.setHours(0,0,0,0); if(d >= h) return "Hoje"; if(d >= new Date(h - 864e5)) return "Ontem"; return d.toLocaleDateString("pt-BR", {weekday: "long", day: "2-digit", month: "long"}); }
// links das notificações são relativos à raiz do portal (ex.: "chamados/#24"), não à página aberta
const RAIZ = (() => { const sc = document.querySelector('script[src*="portal.js"]'); try{ return new URL(".", sc ? sc.src : location.href).href; }catch(_){ return location.href; } })();
function linkSeguro(u){ if(!u) return ""; try{ const x = new URL(u, RAIZ); return /^https?:$/.test(x.protocol) ? x.href : ""; }catch(_){ return ""; } }
function linkTexto(t){ return esc(t).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>'); }
function tam(b){ return b > 1048576 ? (b / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(b / 1024)) + " KB"; }
const ehIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const instalado = () => (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
const celular = () => !!(window.matchMedia && matchMedia("(max-width:700px)").matches);
function conv(id){ return CONVS.find(c => c.id === id); }
function outro(c){ return (c && c.membros || []).find(m => m.email !== meu()); }
function nomeConv(c){ if(!c) return "Conversa"; if(c.tipo === "grupo") return c.nome || "Grupo"; const o = outro(c); return o ? (o.nome || o.email) : "Conversa"; }
function avatarConv(c){
  if(c && c.tipo === "grupo") return '<span class="av-avw"><span class="av-av g">' + IC.grupo + '</span></span>';
  const o = outro(c); return avatar(o ? Object.assign({}, pessoa(o.email), o) : null, !!(o && ONLINE.has(o.email)));
}
function previa(m){ if(m.apagada) return "Mensagem apagada"; if(m.texto) return m.texto; if(m.anexo) return (m.anexo.tipo || "").startsWith("image/") ? "📷 Foto" : "📎 " + (m.anexo.nome || "Arquivo"); return ""; }

/* ---------- som (o navegador só libera o áudio depois do primeiro clique na página) ---------- */
let AC = null;
["pointerdown", "keydown"].forEach(ev => document.addEventListener(ev, () => { if(!AC){ try{ AC = new (window.AudioContext || window.webkitAudioContext)(); }catch(_){} } else if(AC.state === "suspended") AC.resume(); }, {passive: true}));
function tocar(tipo){
  if(!somLigado() || !AC) return;
  try{
    const t0 = AC.currentTime, notas = tipo === "notif" ? [880, 1320] : tipo === "leve" ? [740] : [660, 990];
    notas.forEach((f, i) => { const o = AC.createOscillator(), g = AC.createGain(), t = t0 + i * .12; o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(tipo === "leve" ? .08 : .18, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + .22);
      o.connect(g).connect(AC.destination); o.start(t); o.stop(t + .25); });
  }catch(_){}
}

function toast(titulo, texto, acao){
  document.querySelectorAll(".av-toast:not(.oferta)").forEach(x => x.remove());
  const t = document.createElement("div"); t.className = "av-toast";
  t.innerHTML = "<b>" + esc(titulo) + "</b>" + (texto ? esc(texto.length > 120 ? texto.slice(0, 120) + "…" : texto) : "");
  t.onclick = () => { t.remove(); acao && acao(); };
  document.body.appendChild(t); setTimeout(() => t.remove(), 6000);
  // sem push neste aparelho: com a aba em segundo plano, usa o aviso simples do navegador
  if(document.hidden && !PUSH_ATIVO && "Notification" in window && Notification.permission === "granted"){
    try{ const n = new Notification(titulo, {body: texto || "", tag: "portal-avisos", icon: BASE + "icon-192.png"}); n.onclick = () => { window.focus(); acao && acao(); n.close(); }; }catch(_){}
  }
}

/* ---------- contadores ---------- */
const TITULO = document.title;
function contadores(){
  const n = NOTIF.filter(x => x.para === meu() && !x.lida_em).length;
  const m = CONVS.reduce((a, c) => a + (+c.nao_lidas || 0), 0);
  document.querySelectorAll("[data-av-b=notif]").forEach(b => { b.textContent = n > 99 ? "99+" : n; b.hidden = !n; });
  document.querySelectorAll("[data-av-b=chat]").forEach(b => { b.textContent = m > 99 ? "99+" : m; b.hidden = !m; });
  document.querySelectorAll("[data-pt-chat]").forEach(b => b.setAttribute("aria-label", m ? "Mensagens: " + m + (m > 1 ? " não lidas" : " não lida") : "Mensagens"));
  document.title = (m + n ? "(" + (m + n) + ") " : "") + TITULO;
  if(navigator.setAppBadge) try{ (m + n) ? navigator.setAppBadge(m + n) : navigator.clearAppBadge(); }catch(_){}
  if(P.sinoPintar) P.sinoPintar();
}
/* para o sino da barra comum (portal.js) */
function recebidas(){
  return NOTIF.filter(n => n.para === meu()).map(n => ({id: "p" + n.id, titulo: n.titulo, mensagem: n.texto, tipo: "De " + nomeCurto(n.de), criada_em: n.criada_em, lida: !!n.lida_em, link: linkSeguro(n.link)}));
}
async function lida(id){ const n = NOTIF.find(x => x.id === id); if(!n || n.lida_em) return; n.lida_em = new Date().toISOString(); contadores(); await sb.rpc("portal_notif_lidas", {p_ids: [id]}); }
async function todasLidas(){ const t = new Date().toISOString(); NOTIF.forEach(n => { if(n.para === meu() && !n.lida_em) n.lida_em = t; }); contadores(); await sb.rpc("portal_notif_lidas", {p_ids: null}); }

/* ---------- botões flutuantes (só em página sem a barra comum) ---------- */
function montarBotoes(){
  BTNS.forEach(b => b.remove()); BTNS = [];
  if(document.querySelector(".pt-ferr")){ contadores(); return; }
  const mk = (f, html, titulo) => { const b = document.createElement("button"); b.type = "button"; b.innerHTML = html; b.title = titulo; b.setAttribute("aria-label", titulo); b.onclick = e => { e.stopPropagation(); f(); }; return b; };
  const w = document.createElement("div"); w.className = "av-float"; BTNS.push(w);
  w.append(mk(() => abrir("notif"), IC.sino + '<span class="av-b" data-av-b="notif" hidden></span>', "Notificações"), mk(() => abrir("chat"), IC.chat + '<span class="av-b" data-av-b="chat" hidden></span>', "Mensagens"));
  document.body.appendChild(w); contadores();
}

/* =================== NOTIFICAÇÕES (gaveta) =================== */
function gaveta(){
  if($("av-dr")) return;
  const sc = document.createElement("div"); sc.className = "av-scrim"; sc.id = "av-scrim"; sc.hidden = true; sc.onclick = fecharGaveta;
  const d = document.createElement("aside"); d.className = "av-dr"; d.id = "av-dr"; d.hidden = true; d.setAttribute("aria-label", "Notificações");
  d.innerHTML = '<div class="av-hd"><h2>' + IC.sino + 'Notificações</h2><button type="button" class="av-x" id="av-x" aria-label="Fechar">' + IC.x + '</button></div><div id="av-corpo" style="display:flex;flex-direction:column;flex:1;min-height:0"></div>';
  document.body.append(sc, d);
  $("av-x").onclick = fecharGaveta;
  d.addEventListener("click", cliqueGaveta);
  document.addEventListener("keydown", e => { if(e.key === "Escape" && gavetaAberta()) fecharGaveta(); });
}
function abrirGaveta(vista){ gaveta(); VISTA_N = vista || "lista"; $("av-dr").hidden = false; $("av-scrim").hidden = false; document.body.classList.remove("menu"); desenharGaveta(); }
function fecharGaveta(){ if(!$("av-dr")) return; $("av-dr").hidden = true; $("av-scrim").hidden = true; VISTA_N = "lista"; }
function gavetaAberta(){ return !!($("av-dr") && !$("av-dr").hidden); }
function desenharGaveta(){ if(!$("av-dr")) return; $("av-corpo").innerHTML = VISTA_N === "nova" ? htmlNovaNotif() : htmlNotifs(); ligarGaveta(); contadores(); }

function htmlNotifs(){
  const lista = NOTIF.filter(n => MODO_N === "recebidas" ? n.para === meu() : n.de === meu());
  let itens = lista;
  if(MODO_N === "enviadas"){ const g = {}; lista.forEach(n => { const k = n.titulo + "|" + n.criada_em.slice(0, 19); (g[k] = g[k] || Object.assign({}, n, {paras: []})).paras.push(n); }); itens = Object.values(g); }
  const naoLidas = NOTIF.some(n => n.para === meu() && !n.lida_em);
  let h = '<div class="av-bd">' + htmlPush() + '<div class="av-bar"><div class="av-seg"><button type="button" data-modo="recebidas" aria-pressed="' + (MODO_N === "recebidas") + '">Recebidas</button><button type="button" data-modo="enviadas" aria-pressed="' + (MODO_N === "enviadas") + '">Enviadas</button></div><span class="av-sp"></span>'
    + (MODO_N === "recebidas" && naoLidas ? '<button type="button" class="av-btn" data-ac="todas">Marcar todas como lidas</button>' : '')
    + '<button type="button" class="av-btn pri" data-ac="nova">+ Notificar</button></div>';
  if(!itens.length) h += '<div class="av-vz">' + (MODO_N === "recebidas" ? "Nenhuma notificação por aqui." : "Você ainda não enviou notificações.") + '</div>';
  h += itens.map(n => {
    const de = pessoa(MODO_N === "recebidas" ? n.de : n.para), link = linkSeguro(n.link);
    const quem = MODO_N === "recebidas" ? "De " + esc(nomeCurto(n.de)) : "Para " + esc(n.paras.length > 3 ? n.paras.length + " pessoas" : n.paras.map(x => nomeCurto(x.para)).join(", ")) + (n.paras.length === 1 ? (n.paras[0].lida_em ? " · lida" : " · não lida") : " · lida por " + n.paras.filter(x => x.lida_em).length);
    return '<div class="av-it' + (MODO_N === "recebidas" && !n.lida_em ? ' nova' : '') + '" data-n="' + n.id + '">' + avatar(de)
      + '<div class="av-tx"><b>' + esc(n.titulo) + '</b>' + (n.texto ? '<p>' + linkTexto(n.texto) + '</p>' : '')
      + '<small>' + quem + ' · ' + esc(quando(n.criada_em)) + (link ? ' · <a href="' + esc(link) + '">Abrir</a>' : '') + '</small></div>'
      + (MODO_N === "recebidas" ? '<button type="button" class="av-x" data-del="' + n.id + '" title="Apagar" aria-label="Apagar notificação">' + IC.x + '</button>' : '') + '</div>';
  }).join("");
  return h + htmlPushRodape() + '</div>';
}
function opcoesPessoas(excluir, tipo){
  excluir = excluir || [meu()];
  return PESSOAS.filter(p => !excluir.includes(p.email)).map(p => {
    const busca = esc(((p.nome || "") + " " + p.email + " " + P.nomeSetor(p.setor)).toLowerCase());
    const dentro = avatar(p, ONLINE.has(p.email)) + '<span>' + esc(p.nome || p.email) + '</span><small>' + esc(ONLINE.has(p.email) ? "online" : (P.nomeSetor(p.setor) || "")) + '</small>';
    return tipo === "botao" ? '<button type="button" data-busca="' + busca + '" data-dm="' + esc(p.email) + '">' + dentro + '</button>'
      : '<label data-busca="' + busca + '"><input type="checkbox" value="' + esc(p.email) + '">' + dentro + '</label>';
  }).join("") || '<div class="av-vz">Ninguém para mostrar.</div>';
}
function htmlNovaNotif(){
  const setores = P.SETORES_PESSOA.filter(s => PESSOAS.some(p => p.setor === s[0] && p.email !== meu()));
  return '<div class="av-bd"><form class="av-f" id="av-fn">'
    + '<div class="av-bar"><button type="button" class="av-x" data-ac="volta" aria-label="Voltar">' + IC.volta + '</button><b style="font-size:15px">Nova notificação</b></div>'
    + '<label>Para quem<select id="av-alvo"><option value="pessoas">Escolher pessoas</option>' + setores.map(s => '<option value="setor:' + s[0] + '">Todo o setor ' + esc(s[1]) + '</option>').join("") + '<option value="todos">Todas as pessoas do CORA Wainer</option></select></label>'
    + '<div id="av-escolha"><input type="search" class="av-filtro" placeholder="Buscar pessoa…" style="margin-bottom:6px"><div class="av-ps">' + opcoesPessoas() + '</div></div>'
    + '<label>Título<input id="av-tit" maxlength="160" required placeholder="Ex.: Campanha de Pós no ar"></label>'
    + '<label>Mensagem<textarea id="av-txt" maxlength="2000" placeholder="Detalhes (opcional)"></textarea></label>'
    + '<label class="ck"><input type="checkbox" id="av-lk" checked>Incluir o link desta página</label>'
    + '<p class="av-err" id="av-erro" hidden></p>'
    + '<div class="av-bar"><span class="av-sp"></span><button type="button" class="av-btn" data-ac="volta">Cancelar</button><button class="av-btn pri" id="av-env">Enviar</button></div>'
    + '</form></div>';
}
async function enviarNotif(e){
  e.preventDefault();
  const alvo = $("av-alvo").value, err = $("av-erro"); err.hidden = true;
  const para = [...document.querySelectorAll("#av-fn .av-ps input:checked")].map(i => i.value);
  const args = {p_titulo: $("av-tit").value, p_texto: $("av-txt").value, p_link: $("av-lk").checked ? location.href : null, p_para: null, p_setor: null, p_todos: false};
  if(alvo === "todos") args.p_todos = true; else if(alvo.startsWith("setor:")) args.p_setor = alvo.slice(6); else args.p_para = para;
  if(alvo === "pessoas" && !para.length){ err.textContent = "Escolha pelo menos uma pessoa."; err.hidden = false; return; }
  if(alvo === "todos" && !confirm("Enviar esta notificação para todas as pessoas do CORA Wainer?")) return;
  $("av-env").disabled = true;
  const {data, error} = await sb.rpc("portal_notificar", args);
  if(error){ err.textContent = error.message; err.hidden = false; $("av-env").disabled = false; return; }
  await carregarNotifs(); MODO_N = "enviadas"; VISTA_N = "lista"; desenharGaveta();
  toast("Notificação enviada", data === 1 ? "1 pessoa vai receber." : data + " pessoas vão receber.");
}
function filtroPessoas(root){
  const f = root.querySelector(".av-filtro"); if(!f) return;
  f.oninput = () => { const q = f.value.trim().toLowerCase(); root.querySelectorAll(".av-ps [data-busca]").forEach(l => l.hidden = !!q && !l.dataset.busca.includes(q)); };
}
function ligarGaveta(){
  const c = $("av-corpo");
  filtroPessoas(c);
  const alvo = $("av-alvo"); if(alvo) alvo.onchange = () => { $("av-escolha").hidden = alvo.value !== "pessoas"; };
  const fn = $("av-fn"); if(fn) fn.onsubmit = enviarNotif;
}
async function cliqueGaveta(e){
  const ac = e.target.closest("[data-ac]");
  if(ac){
    const a = ac.dataset.ac;
    if(a === "volta"){ VISTA_N = "lista"; desenharGaveta(); }
    else if(a === "nova"){ VISTA_N = "nova"; desenharGaveta(); $("av-tit").focus(); }
    else if(a === "todas"){ await todasLidas(); desenharGaveta(); }
    else acaoPush(a);
    return;
  }
  const md = e.target.closest("[data-modo]"); if(md){ MODO_N = md.dataset.modo; desenharGaveta(); return; }
  const it = e.target.closest("[data-n]"); if(!it) return;
  const n = NOTIF.find(x => x.id === +it.dataset.n); if(!n) return;
  if(e.target.closest("[data-del]")){ NOTIF = NOTIF.filter(x => x !== n); desenharGaveta(); await sb.from("portal_notificacoes").delete().eq("id", n.id); return; }
  if(n.para === meu() && !n.lida_em){ it.classList.remove("nova"); await lida(n.id); }
}

/* =================== APP E PUSH =================== */
const pushSuportado = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
function b64(u){ const p = "=".repeat((4 - u.length % 4) % 4), s = atob((u + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from([...s].map(c => c.charCodeAt(0))); }
async function registrarSW(){
  if(!("serviceWorker" in navigator)) return null;
  if(REG) return REG;
  try{ REG = await navigator.serviceWorker.register(BASE + "sw.js", {scope: BASE}); }catch(_){ REG = null; }
  return REG;
}
async function conferirPush(){
  PUSH_ATIVO = false;
  if(!pushSuportado() || Notification.permission !== "granted") return;
  const r = await registrarSW(); if(!r) return;
  try{
    let s = await r.pushManager.getSubscription();
    // permissão já dada: inscreve sozinho, sem perguntar de novo
    if(!s){ await navigator.serviceWorker.ready; s = await r.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: b64(CFG.vapidPublica)}); }
    if(s){ PUSH_ATIVO = true; const j = s.toJSON(); await sb.rpc("portal_push_registrar", {p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_agente: navigator.userAgent}); marcarOferta("feito"); }
  }catch(_){}
}
async function ativarPush(){
  PUSH_ERRO = "";
  try{
    if(!pushSuportado()) throw new Error(ehIOS() && !instalado() ? "No iPhone, instale o app primeiro (Compartilhar › Adicionar à Tela de Início)." : "Este navegador não recebe notificações.");
    const perm = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    marcarOferta(perm === "granted" ? "feito" : "recusado");
    if(perm !== "granted") throw new Error("As notificações estão bloqueadas para o CORA Wainer. Libere nas configurações do navegador e tente de novo.");
    const r = await registrarSW(); if(!r) throw new Error("Não consegui preparar o app neste navegador.");
    await navigator.serviceWorker.ready;
    let s = await r.pushManager.getSubscription();
    if(!s) s = await r.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: b64(CFG.vapidPublica)});
    const j = s.toJSON();
    const {error} = await sb.rpc("portal_push_registrar", {p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_agente: navigator.userAgent});
    if(error) throw error;
    PUSH_ATIVO = true;
    await sb.rpc("portal_push_testar");
    toast("Notificações ativadas", "Um aviso de teste chega neste aparelho em alguns segundos.");
  }catch(err){ PUSH_ERRO = err.message || String(err); }
  redesenharPush();
}
async function desativarPush(){
  try{ const r = await registrarSW(); const s = r && await r.pushManager.getSubscription(); if(s){ await sb.rpc("portal_push_remover", {p_endpoint: s.endpoint}); await s.unsubscribe(); } }catch(_){}
  PUSH_ATIVO = false; redesenharPush();
}
function htmlPush(){
  let h = "";
  if(!PUSH_ATIVO){
    if(ehIOS() && !instalado()) h += '<div class="av-push">' + IC.cel + '<div class="av-tx"><b>Receba os avisos no iPhone</b>No Safari, toque em Compartilhar › "Adicionar à Tela de Início" e abra o CORA Wainer pelo ícone Wainer. Depois ative as notificações aqui.</div></div>';
    else if(pushSuportado() && Notification.permission === "default" && ofertaVista() !== "recusado") h += '<div class="av-push">' + IC.sino + '<div class="av-tx"><b>Avisos com o CORA Wainer fechado</b>Mensagens e notificações neste ' + (celular() ? "celular" : "computador") + ', com som.</div><button type="button" class="av-btn pri" data-ac="push">Ativar</button></div>';
  }
  if(INSTALAR && !instalado()) h += '<div class="av-push">' + IC.cel + '<div class="av-tx"><b>Instale o CORA Wainer</b>Ícone na tela inicial e abre como app.</div><button type="button" class="av-btn pri" data-ac="instalar">Instalar</button></div>';
  if(PUSH_ERRO) h += '<p class="av-err">' + esc(PUSH_ERRO) + '</p>';
  return h;
}
function htmlPushRodape(){
  const lig = somLigado();
  return '<div class="av-bar" style="font-size:12.5px;color:var(--texto-suave,#4f6b66)"><button type="button" class="av-btn" data-ac="som" title="' + (lig ? "Desligar o som" : "Ligar o som") + '">' + (lig ? IC.som + "Som ligado" : IC.mudo + "Sem som") + '</button><span class="av-sp"></span>'
    + (PUSH_ATIVO ? '<span>Avisos neste aparelho: ligados</span><button type="button" class="av-btn" data-ac="pushteste">Testar</button><button type="button" class="av-btn" data-ac="pushoff">Desligar</button>' : '') + '</div>';
}
function redesenharPush(){ if(gavetaAberta() && VISTA_N === "lista") desenharGaveta(); if(LISTA.aberta && LISTA.vista === "lista") pintarLista(); }
async function acaoPush(a){
  if(a === "push") return ativarPush();
  if(a === "pushoff") return desativarPush();
  if(a === "pushteste"){ await sb.rpc("portal_push_testar"); toast("Teste enviado", "O aviso chega em alguns segundos, com o CORA Wainer em segundo plano ou fechado."); return; }
  if(a === "som"){ try{ localStorage.setItem("portal-som", somLigado() ? "0" : "1"); }catch(_){} if(somLigado()) tocar("msg"); redesenharPush(); return; }
  if(a === "instalar" && INSTALAR){ INSTALAR.prompt(); const r = await INSTALAR.userChoice.catch(() => null); INSTALAR = null; if(r && r.outcome === "accepted") toast("CORA Wainer instalado", "Procure o ícone Wainer na tela inicial."); redesenharPush(); }
}
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); INSTALAR = e; redesenharPush(); });
function ofertaVista(){ try{ return localStorage.getItem("portal-push-oferta"); }catch(_){ return null; } }
function marcarOferta(v){ try{ localStorage.setItem("portal-push-oferta", v); }catch(_){} }
function ofertaPush(){
  // uma única vez por aparelho, e só se o navegador ainda não perguntou
  if(ofertaVista() || PUSH_ATIVO || !pushSuportado() || Notification.permission !== "default") return;
  setTimeout(() => {
    if(PUSH_ATIVO || ofertaVista() || Notification.permission !== "default" || document.querySelector(".av-toast.oferta")) return;
    marcarOferta("mostrada");
    const t = document.createElement("div"); t.className = "av-toast oferta"; t.style.cursor = "default";
    t.innerHTML = '<b>Receber mensagens e notificações do CORA Wainer ' + (celular() ? "no celular" : "neste computador") + '?</b>Avisa com som, mesmo com o CORA Wainer fechado.<div class="av-bar" style="margin-top:8px"><span class="av-sp"></span><button type="button" class="av-btn">Agora não</button><button type="button" class="av-btn pri">Ativar</button></div>';
    const [nao, sim] = t.querySelectorAll("button");
    nao.onclick = () => { t.remove(); marcarOferta("recusado"); };
    sim.onclick = () => { t.remove(); ativarPush(); };
    document.body.appendChild(t);
  }, 4000);
}

/* =================== MENSAGENS (janelas) =================== */
function dock(){ let d = $("ch-dock"); if(!d){ d = document.createElement("div"); d.id = "ch-dock"; d.className = "ch-dock"; document.body.appendChild(d); } return d; }

/* ---- painel com a lista de conversas ---- */
function abrirLista(vista){
  LISTA.aberta = true; LISTA.vista = vista || "lista";
  let p = $("ch-lista");
  if(!p){
    p = document.createElement("section"); p.className = "ch-p"; p.id = "ch-lista"; p.setAttribute("aria-label", "Mensagens");
    p.innerHTML = '<div class="ch-hd"><span class="av-av g" style="background:rgba(255,255,255,.12);border:0;color:#fff">' + IC.chat + '</span><div class="t"><b>Mensagens</b><small id="ch-sub"></small></div><button type="button" class="av-x" data-ac="fechalista" aria-label="Fechar">' + IC.x + '</button></div><div class="ch-corpo" id="ch-lcorpo"></div>';
    p.addEventListener("click", cliqueLista); p.addEventListener("input", inputLista);
    dock().prepend(p);
  }
  if(celular()) JAN.forEach(j => { j.min = true; pintarJanela(j); });
  pintarLista();
  const q = p.querySelector(".ch-busca input"); if(q && !celular()) q.focus();
}
function fecharLista(){ LISTA.aberta = false; const p = $("ch-lista"); if(p) p.remove(); }
function pintarLista(){
  const p = $("ch-lista"); if(!p) return;
  const on = PESSOAS.filter(x => x.email !== meu() && ONLINE.has(x.email)).length;
  $("ch-sub").textContent = on ? on + (on > 1 ? " pessoas online" : " pessoa online") : "Equipe Wainer";
  const c = $("ch-lcorpo");
  if(LISTA.vista === "nova"){
    c.innerHTML = '<div class="av-bd"><div class="av-bar"><button type="button" class="av-x" data-ac="lista" aria-label="Voltar">' + IC.volta + '</button><b style="font-size:15px">Nova conversa</b><span class="av-sp"></span><button type="button" class="av-btn" data-ac="grupo">' + IC.grupo + 'Novo grupo</button></div>'
      + '<input type="search" class="av-filtro" placeholder="Buscar pessoa…"><div class="av-ps" style="max-height:none">' + opcoesPessoas([meu()], "botao") + '</div></div>';
    filtroPessoas(c); return;
  }
  if(LISTA.vista === "grupo" || LISTA.vista === "add"){
    const g = LISTA.vista === "grupo", cv = conv(LISTA.conv);
    c.innerHTML = '<div class="av-bd"><form class="av-f" id="ch-fg"><div class="av-bar"><button type="button" class="av-x" data-ac="' + (g ? "nova" : "lista") + '" aria-label="Voltar">' + IC.volta + '</button><b style="font-size:15px">' + (g ? "Novo grupo" : "Adicionar a " + esc(nomeConv(cv))) + '</b></div>'
      + (g ? '<label>Nome do grupo<input id="ch-gn" maxlength="80" required placeholder="Ex.: Campanhas de janeiro"></label>' : '')
      + '<input type="search" class="av-filtro" placeholder="Buscar pessoa…"><div class="av-ps">' + opcoesPessoas(g ? [meu()] : (cv && cv.membros || []).map(m => m.email)) + '</div>'
      + '<p class="av-err" id="ch-gerro" hidden></p><div class="av-bar"><span class="av-sp"></span><button class="av-btn pri">' + (g ? "Criar grupo" : "Adicionar") + '</button></div></form></div>';
    filtroPessoas(c);
    $("ch-fg").onsubmit = async e => {
      e.preventDefault(); const er = $("ch-gerro"); er.hidden = true;
      const emails = [...c.querySelectorAll(".av-ps input:checked")].map(i => i.value);
      if(!emails.length){ er.textContent = "Escolha pelo menos uma pessoa."; er.hidden = false; return; }
      const r = g ? await sb.rpc("chat_criar_grupo", {p_nome: $("ch-gn").value, p_emails: emails}) : await sb.rpc("chat_adicionar", {p_conversa: LISTA.conv, p_emails: emails});
      if(r.error){ er.textContent = r.error.message; er.hidden = false; return; }
      await carregarConvs(); const id = g ? r.data : LISTA.conv; LISTA.vista = "lista"; pintarLista(); abrirJanela(id);
    };
    return;
  }
  // lista de conversas + busca
  const q = LISTA.q.trim().toLowerCase();
  let h = '<div class="ch-busca"><input type="search" placeholder="Pesquisar conversas e mensagens" value="' + esc(LISTA.q) + '" aria-label="Pesquisar"><button type="button" class="av-btn pri" data-ac="nova" title="Nova conversa">+ Nova</button></div><div class="ch-l">';
  const lista = CONVS.filter(c => !q || nomeConv(c).toLowerCase().includes(q) || (c.membros || []).some(m => (m.nome || m.email).toLowerCase().includes(q)));
  if(q) h += '<div class="tt">Conversas</div>';
  h += lista.map(c => {
    const dig = digitandoEm(c.id);
    return '<button type="button" class="ch-c' + (+c.nao_lidas ? ' nova' : '') + '" data-c="' + c.id + '">' + avatarConv(c)
    + '<div class="av-tx"><b><span>' + esc(nomeConv(c)) + '</span><i>' + esc(quando(c.ultima_em)) + '</i></b><div class="pv"><span>'
    + (dig ? '<em>' + esc(dig) + '</em>' : c.ultima_previa ? (c.ultima_de === meu() ? "Você: " : (c.tipo === "grupo" && c.ultima_de ? esc(nomeCurto(c.ultima_de).split(" ")[0]) + ": " : "")) + esc(c.ultima_previa) : (c.tipo === "grupo" ? (c.membros || []).length + " pessoas" : "Sem mensagens"))
    + '</span>' + (+c.nao_lidas ? '<span class="n">' + c.nao_lidas + '</span>' : '') + '</div></div></button>';
  }).join("") || (q ? '<div class="av-vz">Nenhuma conversa com esse nome.</div>' : '<div class="av-vz">Nenhuma conversa ainda.<br>Toque em <b>+ Nova</b> para falar com alguém da equipe.</div>');
  if(q.length >= 2){
    h += '<div class="tt">Mensagens</div>';
    if(!LISTA.res) h += '<div class="av-vz">Buscando…</div>';
    else if(!LISTA.res.length) h += '<div class="av-vz">Nenhuma mensagem com "' + esc(LISTA.q) + '".</div>';
    else {
      const rx = new RegExp("(" + esc(LISTA.q.trim()).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig");
      h += LISTA.res.map(m => { const c = conv(m.conversa_id);
        return '<button type="button" class="ch-c" data-c="' + m.conversa_id + '" data-m="' + m.id + '">' + avatarConv(c) + '<div class="av-tx"><b><span>' + esc(nomeConv(c)) + '</span><i>' + esc(quando(m.criada_em)) + '</i></b><div class="pv"><span>' + (m.de === meu() ? "Você: " : esc(nomeCurto(m.de).split(" ")[0]) + ": ") + esc(previa(m)).replace(rx, "<mark>$1</mark>") + '</span></div></div></button>'; }).join("");
    }
  }
  h += '</div><div class="ch-pe">' + htmlPush() + htmlPushRodape() + '</div>';
  const ae = document.activeElement, foco = ae && ae.closest && ae.closest("#ch-lista .ch-busca"), pos = foco ? ae.selectionStart : null;
  c.innerHTML = h;
  if(foco){ const i = c.querySelector(".ch-busca input"); i.focus(); try{ i.setSelectionRange(pos, pos); }catch(_){} }
}
let buscaT = null;
function inputLista(e){
  const i = e.target.closest(".ch-busca input"); if(!i) return;
  LISTA.q = i.value; LISTA.res = null; clearTimeout(buscaT);
  pintarLista();
  if(LISTA.q.trim().length >= 2) buscaT = setTimeout(async () => { const q = LISTA.q; const {data} = await sb.rpc("chat_buscar", {p_q: q}); if(q !== LISTA.q) return; LISTA.res = data || []; pintarLista(); }, 300);
}
async function cliqueLista(e){
  const ac = e.target.closest("[data-ac]");
  if(ac){
    const a = ac.dataset.ac;
    if(a === "fechalista"){ fecharLista(); return; }
    if(a === "lista" || a === "nova" || a === "grupo"){ LISTA.vista = a; pintarLista(); const f = $("ch-lista").querySelector(a === "grupo" ? "#ch-gn" : ".av-filtro"); if(f && !celular()) f.focus(); return; }
    return acaoPush(a);
  }
  const dm = e.target.closest("[data-dm]");
  if(dm){
    const {data, error} = await sb.rpc("chat_abrir_direta", {p_email: dm.dataset.dm});
    if(error){ toast("Não consegui abrir a conversa", error.message); return; }
    if(!conv(data)) CONVS.unshift({id: data, tipo: "direta", membros: [Object.assign({}, pessoa(meu()), {email: meu()}), Object.assign({}, pessoa(dm.dataset.dm))], nao_lidas: 0, ultima_em: new Date().toISOString()});
    LISTA.vista = "lista"; pintarLista(); abrirJanela(data); return;
  }
  const c = e.target.closest("[data-c]"); if(c) abrirJanela(c.dataset.c, c.dataset.m ? +c.dataset.m : null);
}

/* ---- janela de conversa ---- */
function maxJanelas(){ return celular() ? 1 : Math.max(1, Math.floor((window.innerWidth - (LISTA.aberta ? 400 : 30)) / 372)); }
async function abrirJanela(id, alvo){
  if(!id) return;
  let j = JAN.find(x => x.id === id);
  if(!j){
    j = {id, min: false, msgs: [], resp: null, mais: false, dig: {}};
    JAN.unshift(j);
    while(JAN.length > maxJanelas()) fecharJanela(JAN[JAN.length - 1].id);
    criarJanela(j);
  } else { j.min = false; JAN.splice(JAN.indexOf(j), 1); JAN.unshift(j); }
  if(celular()) fecharLista();
  ordenarDock(); pintarJanela(j);
  if(!conv(id)) await carregarConvs();
  await carregarMsgs(j, alvo);
  const t = j.el.querySelector("textarea"); if(t && !celular()) t.focus();
}
function fecharJanela(id){
  const i = JAN.findIndex(x => x.id === id); if(i < 0) return;
  const j = JAN[i]; JAN.splice(i, 1);
  if(j.canal) sb.removeChannel(j.canal);
  j.el.remove();
}
function ordenarDock(){ const d = dock(), l = $("ch-lista"); if(l) d.prepend(l); JAN.forEach(j => d.appendChild(j.el)); }
function criarJanela(j){
  const el = document.createElement("section"); el.className = "ch-w"; el.dataset.id = j.id; j.el = el;
  el.innerHTML = '<div class="ch-hd" data-ac="min"></div><div class="ch-corpo"><div class="ch-ms" aria-live="polite"></div><div class="ch-env" hidden></div>'
    + '<div class="ch-resp" hidden></div>'
    + '<form class="ch-in"><button type="button" class="clp" data-ac="anexar" title="Enviar foto ou arquivo" aria-label="Enviar foto ou arquivo">' + IC.clipe + '</button><input type="file" multiple hidden>'
    + '<textarea rows="1" placeholder="Mensagem" maxlength="4000" aria-label="Mensagem"></textarea><button class="env" aria-label="Enviar">' + IC.env + '</button></form>'
    + '<div class="ch-drop" hidden>Solte aqui para enviar</div></div>';
  dock().appendChild(el);
  el.addEventListener("click", e => cliqueJanela(e, j));
  const f = el.querySelector("form"), t = el.querySelector("textarea"), inp = el.querySelector("input[type=file]");
  f.onsubmit = e => { e.preventDefault(); enviar(j); };
  t.onkeydown = e => { if(e.key === "Enter" && !e.shiftKey && !celular()){ e.preventDefault(); enviar(j); } if(e.key === "Escape"){ if(j.resp){ j.resp = null; pintarResp(j); } else fecharJanela(j.id); } };
  let ultDig = 0;
  t.oninput = () => { t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight, 130) + "px"; if(Date.now() - ultDig > 2500 && t.value.trim() && j.canal){ ultDig = Date.now(); j.canal.send({type: "broadcast", event: "dig", payload: {e: meu()}}); } };
  t.onpaste = e => { const fs = [...(e.clipboardData && e.clipboardData.files || [])]; if(fs.length){ e.preventDefault(); enviarArquivos(j, fs); } };
  inp.onchange = () => { enviarArquivos(j, [...inp.files]); inp.value = ""; };
  const drop = el.querySelector(".ch-drop"), corpo = el.querySelector(".ch-corpo");
  corpo.addEventListener("dragover", e => { if([...e.dataTransfer.types].includes("Files")){ e.preventDefault(); drop.hidden = false; } });
  corpo.addEventListener("dragleave", e => { if(!corpo.contains(e.relatedTarget)) drop.hidden = true; });
  corpo.addEventListener("drop", e => { e.preventDefault(); drop.hidden = true; enviarArquivos(j, [...e.dataTransfer.files]); });
  // "digitando…" desta conversa (canal próprio da conversa)
  const repinta = () => { pintarCab(j); if(LISTA.aberta && LISTA.vista === "lista") pintarLista(); };
  j.canal = sb.channel("chat-dig-" + j.id, {config: {broadcast: {self: false}}})
    .on("broadcast", {event: "dig"}, ({payload}) => { if(!payload || payload.e === meu()) return; j.dig[payload.e] = Date.now(); repinta(); setTimeout(repinta, 4200); })
    .subscribe();
}
function digitandoEm(id){
  const j = JAN.find(x => x.id === id); if(!j) return "";
  const q = Object.keys(j.dig).filter(e => Date.now() - j.dig[e] < 4000);
  if(!q.length) return "";
  const c = conv(id);
  return c && c.tipo === "grupo" ? q.map(e => nomeCurto(e).split(" ")[0]).join(", ") + (q.length > 1 ? " estão digitando…" : " está digitando…") : "digitando…";
}
function pintarCab(j){
  const c = conv(j.id), hd = j.el.querySelector(".ch-hd"), dig = digitandoEm(j.id);
  let sub;
  if(dig) sub = '<small class="dig">' + esc(dig) + '</small>';
  else if(c && c.tipo === "grupo") sub = '<small>' + esc((c.membros || []).map(m => m.email === meu() ? "Você" : (m.nome || m.email).split(" ")[0]).join(", ")) + '</small>';
  else { const o = outro(c); sub = '<small>' + (o && ONLINE.has(o.email) ? "online" : esc(P.nomeSetor(pessoa(o && o.email).setor) || "")) + '</small>'; }
  const nl = j.min && c && +c.nao_lidas ? '<span class="nb">' + c.nao_lidas + '</span>' : '';
  hd.innerHTML = avatarConv(c) + '<div class="t"><b>' + esc(nomeConv(c)) + '</b>' + sub + '</div>' + nl
    + (c ? '<button type="button" class="av-x" data-ac="menu" aria-label="' + (c.tipo === "grupo" ? "Opções do grupo" : "Opções da conversa") + '">' + IC.mais + '</button>' : '')
    + (celular() ? '' : '<button type="button" class="av-x" data-ac="min" aria-label="' + (j.min ? "Abrir" : "Minimizar") + '">' + IC.min + '</button>')
    + '<button type="button" class="av-x" data-ac="fechar" aria-label="' + (celular() ? "Voltar" : "Fechar") + '">' + (celular() ? IC.volta : IC.x) + '</button>';
}
function pintarJanela(j){ j.el.classList.toggle("min", !!j.min); pintarCab(j); pintarMsgs(j); pintarResp(j); }
function lidoPorTodos(c, m){
  const outros = (c && c.membros || []).filter(x => x.email !== meu()); if(!outros.length) return false;
  return outros.every(x => x.lida_em && new Date(x.lida_em) >= new Date(m.criada_em));
}
function htmlAnexo(m){
  const a = m.anexo; if(!a) return "";
  const url = URLS[a.path];
  if((a.tipo || "").startsWith("image/")) return '<img class="foto" data-p="' + esc(a.path) + '" alt="' + esc(a.nome || "Foto") + '"' + (url ? ' src="' + esc(url) + '"' : '') + '>';
  return '<a class="doc" data-p="' + esc(a.path) + '" target="_blank" rel="noopener" download="' + esc(a.nome || "arquivo") + '"' + (url ? ' href="' + esc(url) + '"' : '') + '>' + IC.arq + '<span>' + esc(a.nome || "Arquivo") + '<small>' + esc(tam(a.tamanho || 0)) + ' · ' + esc(((a.nome || "").split(".").pop() || "").toUpperCase()) + '</small></span>' + IC.baixa + '</a>';
}
function pintarMsgs(j, rolar){
  const box = j.el.querySelector(".ch-ms"), c = conv(j.id) || {};
  if(j.min) return;
  const fim = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  if(!j.msgs.length){ box.innerHTML = '<div class="av-vz">' + (j.carregando ? "Carregando…" : "Nenhuma mensagem ainda. Diga oi! 👋") + '</div>'; return; }
  let h = j.mais ? '<button type="button" class="av-btn ch-mais" data-ac="antigas">Mensagens anteriores</button>' : '', ult = "", antDe = "", antT = 0;
  const porId = {}; j.msgs.forEach(m => porId[m.id] = m);
  j.msgs.forEach(m => {
    const d = dia(m.criada_em); if(d !== ult){ h += '<div class="ch-dia">' + esc(d) + '</div>'; ult = d; antDe = ""; }
    const eu = m.de === meu(), t = new Date(m.criada_em).getTime(), seg = antDe === m.de && t - antT < 300000;
    antDe = m.de; antT = t;
    let corpo = "";
    if(m.apagada) corpo = "🚫 Mensagem apagada";
    else {
      if(!eu && c.tipo === "grupo" && !seg) corpo += '<em class="q">' + esc(nomeCurto(m.de)) + '</em>';
      if(m.resposta_a){ const r = porId[m.resposta_a]; corpo += '<span class="cit" data-ir="' + m.resposta_a + '"><b>' + esc(r ? nomeCurto(r.de) : "Mensagem") + '</b>' + esc(r ? previa(r) : "Mensagem anterior") + '</span>'; }
      corpo += htmlAnexo(m) + (m.texto ? linkTexto(m.texto) : "");
    }
    const vt = eu && !m.apagada ? (lidoPorTodos(c, m) ? '<span class="vt lido" title="Lida">✓✓</span>' : '<span class="vt" title="Enviada">✓</span>') : '';
    const acs = m.apagada ? '' : '<span class="acs"><button type="button" data-ac="resp" title="Responder" aria-label="Responder">' + IC.resp + '</button>' + (m.texto ? '<button type="button" data-ac="copiar" title="Copiar" aria-label="Copiar">' + IC.copia + '</button>' : '') + (eu ? '<button type="button" data-ac="apagar" title="Apagar para todos" aria-label="Apagar">' + IC.lixo + '</button>' : '') + '</span>';
    h += '<div class="ch-m' + (eu ? ' eu' : '') + (seg ? ' seg' : '') + (m.apagada ? ' apag' : '') + (j.alvo === m.id ? ' alvo' : '') + '" data-m="' + m.id + '">' + acs + corpo + '<span class="rodape">' + hora(m.criada_em) + vt + '</span></div>';
  });
  box.innerHTML = h;
  assinarUrls(j);
  if(j.alvo){ const a = box.querySelector('[data-m="' + j.alvo + '"]'); j.alvo = null; if(a){ a.scrollIntoView({block: "center"}); setTimeout(() => a.classList.remove("alvo"), 2500); return; } }
  if(rolar || fim) box.scrollTop = box.scrollHeight;
}
async function assinarUrls(j){
  const faltam = [...new Set(j.msgs.filter(m => m.anexo && !URLS[m.anexo.path]).map(m => m.anexo.path))];
  if(faltam.length){
    const {data} = await sb.storage.from("chat").createSignedUrls(faltam, 60 * 60 * 6);
    (data || []).forEach(x => { if(x.signedUrl && x.path) URLS[x.path] = x.signedUrl; });
  }
  j.el.querySelectorAll("[data-p]").forEach(el => {
    const u = URLS[el.dataset.p]; if(!u) return;
    if(el.tagName === "IMG"){ if(!el.getAttribute("src")){ el.onload = () => { const b = j.el.querySelector(".ch-ms"); if(b.scrollHeight - b.scrollTop - b.clientHeight < 300) b.scrollTop = b.scrollHeight; }; el.src = u; } }
    else if(!el.getAttribute("href")) el.href = u;
  });
}
function pintarResp(j){
  const b = j.el.querySelector(".ch-resp");
  if(!j.resp){ b.hidden = true; b.innerHTML = ""; return; }
  b.hidden = false;
  b.innerHTML = '<div class="av-tx"><b>' + esc(nomeCurto(j.resp.de)) + '</b><span>' + esc(previa(j.resp)) + '</span></div><button type="button" class="av-x" data-ac="semresp" aria-label="Cancelar resposta">' + IC.x + '</button>';
}
const CAMPOS = "id,conversa_id,de,texto,anexo,resposta_a,apagada,criada_em";
async function carregarMsgs(j, alvo){
  j.carregando = true; if(!j.msgs.length) pintarMsgs(j);
  let {data} = await sb.from("chat_mensagens").select(CAMPOS).eq("conversa_id", j.id).order("id", {ascending: false}).limit(80);
  data = (data || []).reverse();
  let mais = data.length >= 80;
  if(alvo && !data.some(m => m.id === alvo)){
    const r = await sb.from("chat_mensagens").select(CAMPOS).eq("conversa_id", j.id).gte("id", alvo).order("id", {ascending: true}).limit(400);
    if(r.data && r.data.length){ data = r.data; mais = true; }
  }
  j.mais = mais; j.msgs = data; j.carregando = false; j.alvo = alvo || null;
  pintarMsgs(j, true); marcarLida(j.id);
}
async function antigas(j){
  if(!j.msgs.length) return;
  const box = j.el.querySelector(".ch-ms"), h0 = box.scrollHeight;
  const {data} = await sb.from("chat_mensagens").select(CAMPOS).eq("conversa_id", j.id).lt("id", j.msgs[0].id).order("id", {ascending: false}).limit(80);
  const ant = (data || []).reverse(); j.mais = ant.length >= 80;
  j.msgs = ant.concat(j.msgs); pintarMsgs(j);
  box.scrollTop = box.scrollHeight - h0;
}
async function marcarLida(id){
  const c = conv(id);
  if(c && +c.nao_lidas){ c.nao_lidas = 0; contadores(); if(LISTA.aberta && LISTA.vista === "lista") pintarLista(); const j = JAN.find(x => x.id === id); if(j) pintarCab(j); }
  await sb.rpc("chat_lida", {p_conversa: id});
}
async function enviar(j, extra){
  const t = j.el.querySelector("textarea"), texto = t.value.trim();
  if(!texto && !extra) return false;
  const linha = Object.assign({conversa_id: j.id, texto: texto || null, resposta_a: j.resp ? j.resp.id : null}, extra || {});
  t.value = ""; t.style.height = ""; j.resp = null; pintarResp(j);
  const {data, error} = await sb.from("chat_mensagens").insert(linha).select(CAMPOS).single();
  if(error){ if(texto) t.value = texto; toast("Não consegui enviar", error.message); return false; }
  receber(data);
  return true;
}
async function enviarArquivos(j, files){
  files = files.filter(Boolean); if(!files.length) return;
  const st = j.el.querySelector(".ch-env");
  for(let i = 0; i < files.length; i++){
    const f = files[i];
    if(f.size > 25 * 1048576){ toast("Arquivo grande demais", f.name + " tem " + tam(f.size) + ". O limite é 25 MB."); continue; }
    st.hidden = false; st.textContent = "Enviando " + (files.length > 1 ? (i + 1) + " de " + files.length + ": " : "") + (f.name || "imagem") + "…";
    const original = f.name || ("imagem-" + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-") + "." + ((f.type || "image/png").split("/")[1] || "png"));
    const nome = original.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w.\-]+/g, "_").slice(-90);
    const path = j.id + "/" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) + "-" + nome;
    const {error} = await sb.storage.from("chat").upload(path, f, {contentType: f.type || "application/octet-stream", upsert: false});
    if(error){ toast("Não consegui enviar " + original, error.message); continue; }
    await enviar(j, {anexo: {path, nome: original, tipo: f.type || "", tamanho: f.size}});
  }
  st.hidden = true;
}
async function cliqueJanela(e, j){
  const zoom = e.target.closest("img.foto");
  if(zoom && zoom.src){ const z = document.createElement("div"); z.className = "ch-zoom"; z.innerHTML = '<img src="' + esc(zoom.src) + '" alt=""><a href="' + esc(zoom.src) + '" target="_blank" rel="noopener" download>Baixar</a>'; z.onclick = ev => { if(!ev.target.closest("a")) z.remove(); }; document.body.appendChild(z); return; }
  const cit = e.target.closest("[data-ir]");
  if(cit){ const a = j.el.querySelector('.ch-m[data-m="' + cit.dataset.ir + '"]'); if(a){ a.scrollIntoView({block: "center", behavior: "smooth"}); a.classList.add("alvo"); setTimeout(() => a.classList.remove("alvo"), 1800); } return; }
  const menu = j.el.querySelector(".ch-menu"); if(menu && !e.target.closest(".ch-menu")) menu.remove();
  const ac = e.target.closest("[data-ac]");
  if(!ac){ const m = e.target.closest(".ch-m"); if(m && matchMedia("(hover:none)").matches){ j.el.querySelectorAll(".ch-m.toque").forEach(x => x !== m && x.classList.remove("toque")); m.classList.toggle("toque"); } return; }
  const a = ac.dataset.ac, mEl = ac.closest(".ch-m"), m = mEl && j.msgs.find(x => x.id === +mEl.dataset.m);
  if(a === "min"){ if(celular()) return; j.min = !j.min; pintarJanela(j); if(!j.min){ marcarLida(j.id); const b = j.el.querySelector(".ch-ms"); b.scrollTop = b.scrollHeight; } return; }
  if(a === "fechar"){ fecharJanela(j.id); if(celular() && !JAN.length) abrirLista(); return; }
  if(a === "anexar"){ j.el.querySelector("input[type=file]").click(); return; }
  if(a === "antigas"){ antigas(j); return; }
  if(a === "semresp"){ j.resp = null; pintarResp(j); return; }
  if(a === "resp" && m){ j.resp = m; pintarResp(j); j.el.querySelector("textarea").focus(); return; }
  if(a === "copiar" && m){ try{ await navigator.clipboard.writeText(m.texto || ""); toast("Mensagem copiada", ""); }catch(_){} return; }
  if(a === "apagar" && m){ if(!confirm("Apagar esta mensagem para todos?")) return; const {error} = await sb.rpc("chat_apagar", {p_id: m.id}); if(error) toast("Não consegui apagar", error.message); else { m.apagada = true; m.texto = null; m.anexo = null; pintarMsgs(j); } return; }
  if(a === "menu"){
    const mn = document.createElement("div"); mn.className = "ch-menu";
    const c = conv(j.id), grupo = c && c.tipo === "grupo", admin = EU && (EU.permissoes || []).some(k => k === "*" || k === "config");
    const podeExcluir = c && (!grupo || String(c.criada_por || "").toLowerCase() === meu() || admin);
    mn.innerHTML = (grupo ? '<button type="button" data-ac="add">Adicionar pessoas</button><button type="button" data-ac="sair">Sair do grupo</button>' : '')
      + (podeExcluir ? '<button type="button" data-ac="excluir" class="perigo">Excluir conversa</button>' : '');
    if(!mn.innerHTML) return;
    j.el.querySelector(".ch-corpo").appendChild(mn); return;
  }
  if(a === "add"){ abrirLista(); LISTA.vista = "add"; LISTA.conv = j.id; pintarLista(); return; }
  if(a === "excluir"){
    const c = conv(j.id), grupo = c && c.tipo === "grupo";
    if(!confirm("Excluir " + (grupo ? "o grupo “" + nomeConv(c) + "”" : "a conversa com " + nomeConv(c)) + " para todos?\n\nTodas as mensagens e arquivos são apagados de vez e não dá para recuperar. Fica só o registro de quem excluiu e quando.")) return;
    try{
      const {data: an} = await sb.from("chat_mensagens").select("anexo").eq("conversa_id", j.id).not("anexo", "is", null);
      const paths = (an || []).map(x => x.anexo && x.anexo.path).filter(Boolean);
      for(let i = 0; i < paths.length; i += 100) await sb.storage.from("chat").remove(paths.slice(i, i + 100));
      const {error} = await sb.rpc("chat_excluir", {p_conversa: j.id}); if(error) throw error;
      CONVS = CONVS.filter(x => x.id !== j.id); fecharJanela(j.id); contadores(); pintarLista(); toast("Conversa excluída", "");
    }catch(err){ toast("Não consegui excluir", err.message || String(err)); }
    return;
  }
  if(a === "sair"){ if(!confirm("Sair deste grupo? Você deixa de ver as mensagens dele.")) return; await sb.rpc("chat_sair", {p_conversa: j.id}); CONVS = CONVS.filter(c => c.id !== j.id); fecharJanela(j.id); contadores(); pintarLista(); }
}

/* ---- chegada de mensagens (tempo real e envio próprio) ---- */
function receber(m){
  const c = conv(m.conversa_id), j = JAN.find(x => x.id === m.conversa_id);
  const nova = !(j && j.msgs.some(x => x.id === m.id));
  if(j && nova){ j.msgs.push(m); delete j.dig[m.de]; pintarCab(j); pintarMsgs(j, m.de === meu()); }
  if(!c) carregarConvs();
  else { c.ultima_previa = previa(m).slice(0, 140); c.ultima_de = m.de; c.ultima_em = m.criada_em; CONVS.sort((a, b) => String(b.ultima_em).localeCompare(String(a.ultima_em))); }
  if(m.de === meu() || !nova){ if(LISTA.aberta && LISTA.vista === "lista") pintarLista(); return; }
  const vendo = j && !j.min && document.visibilityState === "visible" && document.hasFocus();
  if(vendo){ marcarLida(m.conversa_id); tocar("leve"); }
  else {
    if(c) c.nao_lidas = (+c.nao_lidas || 0) + 1;
    contadores(); tocar("msg");
    if(j) pintarCab(j);
    if(!LISTA.aberta || celular() || document.hidden) toast("💬 " + nomeCurto(m.de) + (c && c.tipo === "grupo" ? " · " + (c.nome || "grupo") : ""), previa(m), () => abrirJanela(m.conversa_id));
  }
  if(LISTA.aberta && LISTA.vista === "lista") pintarLista();
}

/* =================== dados e tempo real =================== */
async function carregarNotifs(){
  const {data} = await sb.from("portal_notificacoes").select("id,para,de,titulo,texto,link,criada_em,lida_em").order("criada_em", {ascending: false}).limit(200);
  NOTIF = data || []; contadores(); if(gavetaAberta() && VISTA_N === "lista") desenharGaveta();
}
async function carregarConvs(){
  const {data} = await sb.rpc("chat_minhas");
  CONVS = data || []; contadores();
  if(LISTA.aberta && LISTA.vista === "lista") pintarLista();
  JAN.forEach(j => pintarCab(j));
}
function tempoReal(){
  if(CANAL) sb.removeChannel(CANAL);
  CANAL = sb.channel("avisos-" + meu())
    .on("postgres_changes", {event: "INSERT", schema: "public", table: "portal_notificacoes", filter: "para=eq." + meu()}, ev => {
      const n = ev.new; if(NOTIF.some(x => x.id === n.id)) return;
      NOTIF.unshift(n); contadores(); tocar("notif");
      if(gavetaAberta() && VISTA_N === "lista") desenharGaveta();
      else toast("🔔 " + nomeCurto(n.de) + ": " + n.titulo, n.texto, () => abrirGaveta());
    })
    .on("postgres_changes", {event: "INSERT", schema: "public", table: "chat_mensagens"}, ev => receber(ev.new))
    .on("postgres_changes", {event: "UPDATE", schema: "public", table: "chat_mensagens"}, ev => {
      const m = ev.new, j = JAN.find(x => x.id === m.conversa_id); if(!j) return;
      const i = j.msgs.findIndex(x => x.id === m.id); if(i >= 0){ Object.assign(j.msgs[i], m); pintarMsgs(j); }
    })
    .on("postgres_changes", {event: "*", schema: "public", table: "chat_membros"}, ev => {
      const r = ev.new || {};
      if(ev.eventType === "INSERT"){ carregarConvs(); return; }
      if(ev.eventType === "DELETE"){ clearTimeout(window.__chDel); window.__chDel = setTimeout(async () => { await carregarConvs(); JAN.filter(x => !conv(x.id)).forEach(x => fecharJanela(x.id)); if(LISTA.aberta) pintarLista(); }, 400); return; }
      if(ev.eventType !== "UPDATE") return;
      const c = conv(r.conversa_id); if(!c) return;
      const mb = (c.membros || []).find(x => x.email === r.email); if(mb) mb.lida_em = r.lida_em;
      const j = JAN.find(x => x.id === c.id); if(j && r.email !== meu()) pintarMsgs(j);
    })
    .subscribe();
  // quem está online agora
  if(PRES) sb.removeChannel(PRES);
  PRES = sb.channel("portal-online", {config: {presence: {key: meu()}}});
  PRES.on("presence", {event: "sync"}, () => {
    ONLINE.clear(); Object.keys(PRES.presenceState()).forEach(k => ONLINE.add(k));
    if(LISTA.aberta && LISTA.vista === "lista") pintarLista(); JAN.forEach(pintarCab);
  }).subscribe(st => { if(st === "SUBSCRIBED") PRES.track({desde: new Date().toISOString()}); });
}

/* ---------- ponto de entrada ---------- */
function abrir(aba, conversa, vista){
  if(aba === "chat"){ if(conversa) abrirJanela(conversa); else if(LISTA.aberta && !vista) fecharLista(); else abrirLista(vista); return; }
  abrirGaveta(vista);
}
function deepLink(){
  const u = new URL(location.href), q = u.searchParams;
  let mexeu = false;
  if(q.get("conversa")){ abrirJanela(q.get("conversa")); q.delete("conversa"); mexeu = true; }
  if(q.get("mensagens")){ abrirLista(); q.delete("mensagens"); mexeu = true; }
  if(q.get("avisos")){ abrirGaveta(); q.delete("avisos"); mexeu = true; }
  if(q.get("app")){ q.delete("app"); mexeu = true; }
  if(mexeu) history.replaceState(null, "", u.pathname + (q.toString() ? "?" + q : "") + u.hash);
}
if("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", e => {
  const d = e.data || {};
  if(d.portalAbrir && iniciado){ if(d.portalAbrir.conversa) abrirJanela(d.portalAbrir.conversa); else abrirGaveta(); }
});

async function iniciar(){
  if(iniciado) return;
  const {data: {session}} = await sb.auth.getSession(); if(!session) return;
  iniciado = true;
  try{ EU = await P.eu(); }catch(_){ iniciado = false; return; }
  if(!EU || !EU.ativo){ iniciado = false; return; }
  const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  const {data} = await sb.rpc("portal_pessoas"); PESSOAS = (data || []).map(p => Object.assign(p, {email: (p.email || "").toLowerCase()}));
  setTimeout(() => { if(!document.querySelector(".pt-ferr")) montarBotoes(); }, 1500);
  const obs = new MutationObserver(() => {
    if(document.querySelector(".pt-ferr")){ if(BTNS.length) montarBotoes(); obs.disconnect(); contadores(); return; }
    if(BTNS.length && !BTNS.every(b => document.body.contains(b))) montarBotoes();
  });
  if(!document.querySelector(".pt-ferr")) obs.observe(document.body, {childList: true, subtree: true});
  await Promise.all([carregarNotifs(), carregarConvs(), registrarSW().then(conferirPush)]);
  tempoReal(); deepLink(); ofertaPush();
  document.addEventListener("visibilitychange", () => { if(!document.hidden){ carregarNotifs(); carregarConvs(); JAN.forEach(j => { if(!j.min) marcarLida(j.id); }); } });
}
sb.auth.onAuthStateChange(ev => {
  if(ev === "SIGNED_IN" || ev === "INITIAL_SESSION") setTimeout(iniciar, 0);
  if(ev === "SIGNED_OUT"){ iniciado = false; BTNS.forEach(b => b.remove()); BTNS = []; if(CANAL) sb.removeChannel(CANAL); if(PRES) sb.removeChannel(PRES); fecharGaveta(); fecharLista(); [...JAN].forEach(j => fecharJanela(j.id)); }
});
registrarSW();
if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar); else iniciar();

window.PortalAvisos = {abrir, fechar: fecharGaveta, recebidas, lida, todasLidas, contadores, abrirConversa: abrirJanela};
})();
