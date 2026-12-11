/* Portal Wainer: catálogo de setores, permissões e utilidades comuns */
(function(){
"use strict";
const CFG = window.PORTAL_CONFIG || {};
const sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey);

const IC = {
  financeiro: '<path d="M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  comercial: '<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
  marketing: '<path d="M3 11v2a2 2 0 0 0 2 2h2l5 4V5L7 9H5a2 2 0 0 0-2 2z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>',
  educacional: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5"/>',
  administrativo: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
  config: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  integracoes: '<circle cx="12" cy="12" r="3"/><circle cx="4" cy="6" r="2"/><circle cx="20" cy="6" r="2"/><circle cx="4" cy="18" r="2"/><circle cx="20" cy="18" r="2"/><path d="M6 7l4 3.5M18 7l-4 3.5M6 17l4-3.5M18 17l-4-3.5"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
  soon: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
};
const icon = k => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (IC[k] || IC.soon) + '</svg>';

/* Para adicionar uma página nova: inclua em "paginas" do setor com id "setor.pagina". */
const SETORES = [
  {id:"financeiro", nome:"Financeiro", desc:"Cobranças, conciliação, contratos e recebimentos.", paginas:[]},
  {id:"comercial", nome:"Comercial", desc:"Leads, funil de vendas e consultoras.", paginas:[]},
  {id:"marketing", nome:"Marketing", desc:"Campanhas, redes sociais, RD e anúncios.", direto:"marketing.painel", paginas:[
    {id:"marketing.painel", nome:"Painel de Marketing", href:"marketing/", icon:"marketing",
     desc:"Leads, vendas por canal, Meta Ads, Instagram, disparos, distribuição de leads e relatório do mês."},
    {id:"marketing.distribuicao", nome:"Alterar a distribuição de leads", oculta:true,
     desc:"Permite mudar consultoras, pesos, regras e prazos da distribuição no Painel de Marketing."}
  ]},
  {id:"educacional", nome:"Educacional", desc:"Turmas, alunos e acompanhamento acadêmico.", paginas:[
    {id:"educacional.academico", nome:"Painel Acadêmico", href:"academico/", icon:"chart",
     desc:"Turmas de pós, formações e Wainer Play: ativos, movimentações do mês, evolução mensal e relatórios."}
  ]},
  {id:"administrativo", nome:"Administrativo", desc:"Rotinas e documentos administrativos.", paginas:[]},
  {id:"integracoes", nome:"Integrações", desc:"Como os sistemas conversam: fluxos do n8n, origens, destinos, erros e pendências.", paginas:[
    {id:"integracoes.mapa", nome:"Mapa de integrações", href:"integracoes/", icon:"integracoes",
     desc:"Sistemas ligados ao n8n, fluxos ativos e em preparação, e os erros e pendências das automações."}
  ]}
];
const CONFIG_PERM = {id:"config", nome:"Configurações gerais", desc:"Criar usuários, grupos e definir permissões."};

function tem(perms, key){
  perms = perms || [];
  if(perms.includes("*") || perms.includes(key)) return true;
  const setor = key.split(".")[0];
  if(perms.includes(setor)) return true;
  if(!key.includes(".")) return perms.some(p => p.startsWith(key + "."));
  return false;
}
function setoresVisiveis(perms){ return SETORES.filter(s => tem(perms, s.id)); }
function paginasVisiveis(perms, setor){ return setor.paginas.filter(p => !p.oculta && tem(perms, p.id)); }

/* rótulo legível de uma permissão */
function rotulo(key){
  if(key === "*") return "Acesso total";
  if(key === "config") return CONFIG_PERM.nome;
  const s = SETORES.find(x => x.id === key.split(".")[0]);
  if(!s) return key;
  if(!key.includes(".")) return s.nome + " (setor inteiro)";
  const p = s.paginas.find(x => x.id === key);
  return s.nome + " › " + (p ? p.nome : key.split(".")[1]);
}

async function eu(){
  const {data, error} = await sb.rpc("portal_eu");
  if(error) throw error;
  return data;
}
async function admin(body){
  const {data, error} = await sb.functions.invoke("portal-admin", {body});
  if(error){
    let msg = error.message;
    try{ const j = await error.context.json(); if(j && j.erro) msg = j.erro; }catch(_){}
    throw new Error(msg);
  }
  if(data && data.erro) throw new Error(data.erro);
  return data;
}
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function primeiroNome(u){
  const n = (u && u.nome) || ((u && u.email) || "").split("@")[0].split(".")[0];
  return n ? n.split(" ")[0].charAt(0).toUpperCase() + n.split(" ")[0].slice(1) : "equipe";
}

window.Portal = {sb, SETORES, CONFIG_PERM, tem, setoresVisiveis, paginasVisiveis, rotulo, eu, admin, esc, icon, primeiroNome};
})();
