/* Portal Wainer: catálogo de setores, permissões e utilidades comuns */
(function(){
"use strict";
const CFG = window.PORTAL_CONFIG || {};
const sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey);

const IC = {
  diretoria: '<path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z"/>',
  financeiro: '<path d="M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  comercial: '<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
  marketing: '<path d="M3 11v2a2 2 0 0 0 2 2h2l5 4V5L7 9H5a2 2 0 0 0-2 2z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>',
  educacional: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5"/>',
  administrativo: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
  config: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  integracoes: '<circle cx="12" cy="12" r="3"/><circle cx="4" cy="6" r="2"/><circle cx="20" cy="6" r="2"/><circle cx="4" cy="18" r="2"/><circle cx="20" cy="18" r="2"/><path d="M6 7l4 3.5M18 7l-4 3.5M6 17l4-3.5M18 17l-4-3.5"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  note: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  out: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2"/>',
  clinica: '<path d="M12 20s-7-4.4-9.2-8.6A4.8 4.8 0 0 1 12 6.2a4.8 4.8 0 0 1 9.2 5.2C19 15.6 12 20 12 20z"/><path d="M8 12h2l1.2-2.5 1.6 5 1.2-2.5h2"/>',
  soon: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
};
const icon = k => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (IC[k] || IC.soon) + '</svg>';

/* Para adicionar uma página nova: inclua em "paginas" do setor com id "setor.pagina". */
const SETORES = [
  {id:"diretoria", nome:"Diretoria", desc:"Atalhos da diretoria para os principais painéis: vendas do comercial e acadêmico.", paginas:[
    {id:"diretoria.vendas", nome:"Vendas do mês", href:"vendas/?de=diretoria", icon:"chart",
     desc:"O painel de vendas do Comercial: resultado do mês por consultora, produto e site, metas e evolução."},
    {id:"diretoria.academico", nome:"Painel Acadêmico", href:"academico/?de=diretoria", icon:"educacional",
     desc:"Turmas de pós, formações e Wainer Play: ativos, movimentações do mês, evolução e relatórios."}
  ]},
  {id:"financeiro", nome:"Financeiro", desc:"Caixa, contas a pagar, fechamento pelo Omie e cobrança dos alunos.", paginas:[
    {id:"financeiro.caixa", nome:"Caixa Wainer", href:"financeiro/caixa/", icon:"financeiro",
     desc:"Saldos dos bancos, contas a pagar, previsão, fechamento do mês pelo Omie e apresentação mensal."},
    {id:"financeiro.receber", nome:"Contas a Receber", href:"financeiro/receber/", icon:"note",
     desc:"Cobrança dos alunos: títulos vencidos do CORA (Sophia, Asaas e Pagar.me), fila, acordos, trancamentos e taxa de inadimplência."},
    {id:"financeiro.caixa_admin", nome:"Administrar o Caixa Wainer", oculta:true,
     desc:"Dono do Caixa: equipe e módulos de cada pessoa, cópia de segurança e restauração."},
    {id:"financeiro.receber_admin", nome:"Administrar o Contas a Receber", oculta:true,
     desc:"Administrador do Contas a Receber em qualquer cadastro: equipe, importações e cópia de segurança."}
  ]},
  {id:"comercial", nome:"Comercial", desc:"Leads, funil de vendas e consultoras.", paginas:[
    {id:"comercial.vendas", nome:"Vendas do mês", href:"vendas/#painel", icon:"chart",
     desc:"Resultado do mês por consultora, produto e site, com metas, performance, evolução semanal e conferência das vendas."},
    {id:"comercial.vendas_conferir", nome:"Conferir vendas", oculta:true, desc:"Marcar e desmarcar a conferência das vendas no portal."},
    {id:"comercial.vendas_metas", nome:"Cadastrar metas", oculta:true, desc:"Criar e alterar metas, consultores e produtos das Vendas do mês."},
    {id:"comercial.leads", nome:"Distribuição de leads", href:"marketing/?modulo=comercial", icon:"comercial",
     desc:"Fila das consultoras, quem atende o quê, regras, prazo de posse, folgas e registro de entradas."},
    {id:"comercial.leads_alterar", nome:"Alterar a distribuição de leads", oculta:true,
     desc:"Permite mudar consultoras, pesos, regras, prazos e folgas da distribuição."}
  ]},
  {id:"marketing", nome:"Marketing", desc:"Campanhas, redes sociais, RD e anúncios.", direto:"marketing.painel", paginas:[
    {id:"marketing.painel", nome:"Painel de Marketing", href:"marketing/", icon:"marketing",
     desc:"Leads, vendas por canal, Meta Ads, Instagram, disparos e relatório do mês."}

  ]},
  {id:"educacional", nome:"Educacional", desc:"Turmas, alunos e acompanhamento acadêmico.", paginas:[
    {id:"educacional.academico", nome:"Painel Acadêmico", href:"academico/", icon:"chart",
     desc:"Turmas de pós, formações e Wainer Play: ativos, movimentações do mês, evolução mensal e relatórios."},
    {id:"educacional.cora", nome:"Gestão acadêmica", href:"cora/#painel", icon:"grid",
     desc:"Painel de turmas, cursos, catálogo, cronogramas, agenda do time, professores, pedagógico e produção."},
    {id:"educacional.calendario", nome:"Calendário educacional", href:"cora/#calendario", icon:"cal",
     desc:"Aulas, lives, avaliações e práticas de todas as turmas por dia, com suporte, plantão, checklist de preparo e conflitos de agenda."},
    {id:"educacional.alunos", nome:"Gestão de alunos", href:"cora/#alunos", icon:"user",
     desc:"Busca de alunos com a ficha completa, matrículas do mês, movimentações, trancados e cancelados."},
    {id:"educacional.acompanhamento", nome:"Acompanhamento e certificação", href:"cora/#engajamento", icon:"chart",
     desc:"Engajamento no Moodle, quem já pode certificar e documentação das turmas."},
    {id:"educacional.secretaria", nome:"Secretaria acadêmica", href:"cora/#docs-secretaria", icon:"note",
     desc:"Documentação dos alunos, e-mails do educacional e documentos legais do ZapSign."},
    {id:"educacional.faq", nome:"Ajuda e FAQ do CORA", href:"cora/#ajuda", icon:"bell",
     desc:"Passo a passo de tudo no CORA, com busca."}
  ]},
  {id:"clinica", nome:"Clínica", desc:"Agenda da clínica, pacientes, cobranças, faturamento e repasse dos psicólogos.", paginas:[
    {id:"clinica.agenda", nome:"Agenda da clínica", href:"clinica/#agenda", icon:"cal",
     desc:"Agenda por dia e semana de todos os profissionais: marcar, remarcar, confirmar e registrar o que aconteceu em cada sessão."},
    {id:"clinica.minha_agenda", nome:"Minha agenda", href:"clinica/#minha", icon:"user",
     desc:"Para o psicólogo: só as próprias sessões e pacientes, com o registro de realizada, falta ou desmarcada."},
    {id:"clinica.pacientes", nome:"Pacientes", href:"clinica/#pacientes", icon:"user",
     desc:"Cadastro dos pacientes, valores por serviço, histórico de sessões e contas em aberto."},
    {id:"clinica.financeiro", nome:"Financeiro da clínica", href:"clinica/#painel", icon:"financeiro",
     desc:"Resumo do mês, cobranças e recebimentos, faturamento mensal (nota fiscal / Omie) e repasse dos psicólogos."},
    {id:"clinica.cadastros", nome:"Cadastros e configurações", href:"clinica/#cadastros", icon:"config",
     desc:"Profissionais, serviços, salas, regras de repasse, disponibilidade, bloqueios e dados da cobrança."}
  ]},
  {id:"administrativo", nome:"Administrativo", desc:"Rotinas e documentos administrativos.", paginas:[]},
  {id:"integracoes", nome:"Integrações", desc:"Como os sistemas conversam: fluxos do n8n, origens, destinos, erros e pendências.", paginas:[
    {id:"integracoes.mapa", nome:"Mapa de integrações", href:"integracoes/", icon:"integracoes",
     desc:"Sistemas ligados ao n8n, fluxos ativos e em preparação, e os erros e pendências das automações."},
    {id:"integracoes.mapeamento", nome:"Mapeamento (planilha do CORA)", href:"integracoes/#mapeamento", icon:"grid",
     desc:"A aba INTEGRAÇÕES do CORA ao vivo: como cada curso e turma se liga ao Pipedrive, Moodle, Sophia, Omie, Hotmart, bot, RD e e-mails."},
    {id:"integracoes.projetos", nome:"Projetos", href:"integracoes/#projetos", icon:"chart",
     desc:"Carteira de projetos da Wainer: andamento, fases, tarefas, prazos, atrasos e carga da equipe."},
    {id:"integracoes.projetos_editar", nome:"Editar projetos", oculta:true, desc:"Criar e alterar projetos, fases, tarefas e pessoas, e marcar tarefas como concluídas."}
  ]}
];
const CONFIG_PERM = {id:"config", nome:"Configurações gerais", desc:"Criar usuários, grupos e definir permissões."};

/* páginas da Diretoria abrem os mesmos painéis de outros setores (a mesma regra está em portal_permissoes no Supabase) */
const ALIAS = {"comercial.vendas": "diretoria.vendas", "educacional.academico": "diretoria.academico"};
function tem(perms, key){
  perms = perms || [];
  if(ALIAS[key] && (perms.includes(ALIAS[key]) || perms.includes("diretoria"))) return true;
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

/* setor de trabalho da pessoa (diferente das permissões) */
const SETORES_PESSOA = [["financeiro","Financeiro"],["comercial","Comercial"],["marketing","Marketing"],["educacional","Educacional"],["administrativo","Administrativo"],["integracoes","Integrações e sistemas"],["diretoria","Diretoria"],["clinica","Clínica"]];
const nomeSetor = id => (SETORES_PESSOA.find(x => x[0] === id) || [null, ""])[1];
function iniciais(u){ const n = ((u && (u.nome || u.email)) || "?").replace(/@.*/, "").replace(/[._]/g, " ").trim().split(/\s+/); return ((n[0] || "?")[0] + (n.length > 1 ? n[n.length - 1][0] : "")).toUpperCase(); }
function avatar(u, tam){ tam = tam || 40; const st = 'width:'+tam+'px;height:'+tam+'px;font-size:'+Math.round(tam*.38)+'px';
  return u && u.foto_url ? '<img class="avatar" src="'+esc(u.foto_url)+'" alt="" style="'+st+'">' : '<span class="avatar" style="'+st+'">'+esc(iniciais(u))+'</span>'; }
/* reduz a foto para 320px (quadrada) e envia para o Storage; devolve o endereço público */
async function enviarFoto(file, pasta){
  if(!file || !/^image\//.test(file.type)) throw new Error("Escolha uma imagem (JPG ou PNG).");
  const url = URL.createObjectURL(file);
  const img = await new Promise((ok, err) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => err(new Error("Não consegui abrir a imagem.")); i.src = url; });
  const lado = Math.min(img.naturalWidth, img.naturalHeight), T = 320;
  const cv = document.createElement("canvas"); cv.width = T; cv.height = T;
  cv.getContext("2d").drawImage(img, (img.naturalWidth - lado) / 2, (img.naturalHeight - lado) / 2, lado, lado, 0, 0, T, T);
  URL.revokeObjectURL(url);
  const blob = await new Promise(ok => cv.toBlob(ok, "image/jpeg", .86));
  const {data:{user}} = await sb.auth.getUser();
  const caminho = (pasta || (user && user.id) || "sem") + "/" + Date.now().toString(36) + ".jpg";
  const {error} = await sb.storage.from("avatares").upload(caminho, blob, {contentType: "image/jpeg", upsert: false});
  if(error) throw new Error("Não consegui enviar a foto: " + error.message);
  return sb.storage.from("avatares").getPublicUrl(caminho).data.publicUrl;
}

/* ---------- menu lateral comum a todas as páginas ----------
   Portal.shell({base, eu, setor, pagina, sub, admin}) envolve a página no layout com menu lateral.
   - setor: mostra só as páginas daquele setor + "Todos os setores" para voltar
   - pagina: id da página atual (fica destacada); sub: itens da página [{nome, href, atual}] mostrados embaixo dela
   - admin: modo Configurações gerais */
let SHELL = null;
function navSetorHtml(o){
  const base = o.base || "", perms = (o.eu && o.eu.ativo && o.eu.permissoes) || [];
  const subHtml = it => (o.sub && o.sub.length) ? '<div class="sub">' + o.sub.map(x => '<a href="' + esc(x.href) + '"' + (x.atual ? ' aria-current="page"' : '') + '>' + esc(x.nome) + '</a>').join("") + '</div>' : '';
  let h = '<a class="voltar" href="' + (o.voltarHref || base || "./") + '">' + icon("home") + 'Todos os setores</a>';
  if(o.admin){
    h += '<div class="setor-t">' + icon("config") + 'Administração</div><a href="' + base + 'config/" aria-current="page">' + icon("config") + esc(CONFIG_PERM.nome) + '</a>' + subHtml();
    return h;
  }
  const s = SETORES.find(x => x.id === o.setor);
  if(!s){ // sem setor: lista os setores
    h = '<a href="' + (base || "./") + '">' + icon("home") + 'Início</a>' + '<div class="nav-t">Setores</div>';
    return h + setoresVisiveis(perms).map(x => '<a href="' + base + '#' + x.id + '">' + icon(x.id) + esc(x.nome) + '</a>').join("");
  }
  h += '<div class="setor-t">' + icon(s.id) + esc(s.nome) + '</div>';
  const pags = paginasVisiveis(perms, s);
  h += pags.map(p => { const at = p.id === o.pagina; return '<a href="' + base + p.href + '"' + (at ? ' aria-current="page"' : '') + '>' + icon(p.icon || "chart") + esc(p.nome) + '</a>' + (at ? subHtml() : ''); }).join("") || '<span class="vazio" style="padding:8px 10px;color:rgba(255,255,255,.6)">Ainda não há páginas neste setor.</span>';
  return h;
}
function shell(o){
  SHELL = o; const base = o.base || "";
  document.body.classList.add("com-shell");
  const cont = document.createElement("div"); cont.className = "conteudo";
  [...document.body.childNodes].forEach(n => { if(n.nodeType === 1 && (["SCRIPT","DIALOG","STYLE","LINK"].includes(n.tagName) || n.classList.contains("toast") || n.classList.contains("shell"))) return; cont.appendChild(n); });
  const tb = document.createElement("div"); tb.className = "topbar";
  tb.innerHTML = '<button type="button" id="shell-menu" aria-label="Abrir menu"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button><b>Portal Wainer</b>';
  cont.prepend(tb);
  const side = document.createElement("aside"); side.className = "side"; side.id = "shell-side"; side.setAttribute("aria-label", "Menu do portal");
  const eu = o.eu || {};
  side.innerHTML = '<a class="marca" href="' + base + '"><svg viewBox="10 70 940 415" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="30" stroke-linejoin="miter" stroke-miterlimit="10"><path d="M400 100H40L315 455L570 100H920L645 455Z"/><path d="M230 100L480 455L735 100"/></svg><span><span class="gw">Grupo Wainer</span><b>Portal</b></span></a>'
    + '<a class="me" href="' + base + '" title="Ir para o meu início">' + avatar(eu, 42) + '<span class="t"><b>' + esc(eu.nome || eu.email || "Meu início") + '</b><small>' + esc([eu.cargo, nomeSetor(eu.setor)].filter(Boolean).join(" · ") || eu.email || "") + '</small></span></a>'
    + '<nav class="nav" id="shell-nav">' + navSetorHtml(o) + '</nav>'
    + '<div class="nav pe">' + (tem((eu.ativo && eu.permissoes) || [], "config") && !o.admin ? '<a href="' + base + 'config/">' + icon("config") + 'Configurações gerais</a>' : '') + '<button type="button" id="shell-sair">' + icon("out") + 'Sair</button></div>';
  const wrap = document.createElement("div"); wrap.className = "shell"; wrap.append(side, cont);
  document.body.prepend(wrap);
  document.getElementById("shell-sair").onclick = async () => { await sb.auth.signOut(); location.href = base || "./"; };
  document.getElementById("shell-menu").onclick = e => { e.stopPropagation(); document.body.classList.toggle("menu"); };
  document.addEventListener("click", e => { if(document.body.classList.contains("menu") && !e.target.closest("#shell-side")) document.body.classList.remove("menu"); });
  side.addEventListener("click", e => { if(e.target.closest("a")) document.body.classList.remove("menu"); });
}
/* atualiza a página/sub-itens destacados sem remontar o layout */
function shellAtualizar(mud){
  if(!SHELL) return; Object.assign(SHELL, mud || {});
  const n = document.getElementById("shell-nav"); if(n) n.innerHTML = navSetorHtml(SHELL);
}

/* celular: tabelas com 4 colunas ou mais viram cartões (movel.css); cada célula ganha o nome da coluna */
function cartoesTabelas(){
  document.querySelectorAll("table").forEach(t => {
    if(t.classList.contains("sem-cartao")) return;
    const ths = [...t.querySelectorAll(":scope > thead > tr:last-child > th")];
    if(ths.length < 4){ t.classList.remove("cartoes"); return; }
    const rot = []; ths.forEach(th => { const n = +th.colSpan || 1; for(let k = 0; k < n; k++) rot.push(th.textContent.replace(/\s+/g, " ").trim()); });
    t.classList.add("cartoes");
    t.querySelectorAll(":scope > tbody > tr, :scope > tfoot > tr").forEach(tr => {
      let i = 0; [...tr.children].forEach(td => { const l = rot[i] || ""; if(td.getAttribute("data-label") !== l) td.setAttribute("data-label", l); i += +td.colSpan || 1; });
    });
  });
}
let cartoesPend = false;
const cartoesObs = new MutationObserver(() => { if(cartoesPend) return; cartoesPend = true; requestAnimationFrame(() => { cartoesPend = false; cartoesTabelas(); }); });
if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => { cartoesTabelas(); cartoesObs.observe(document.body, {childList: true, subtree: true}); });
else { cartoesTabelas(); cartoesObs.observe(document.body, {childList: true, subtree: true}); }

window.Portal = {sb, SETORES, ALIAS, CONFIG_PERM, SETORES_PESSOA, nomeSetor, tem, setoresVisiveis, paginasVisiveis, rotulo, eu, admin, esc, icon, primeiroNome, iniciais, avatar, enviarFoto, shell, shellAtualizar, navSetorHtml};
})();
