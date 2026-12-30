/* CORA Wainer: catálogo de setores, permissões e utilidades comuns */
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
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  google: '<path d="M20.5 12.2c0-.7-.1-1.3-.2-1.9H12v3.6h4.8a4.2 4.2 0 0 1-1.8 2.7"/><path d="M15 16.6A6.5 6.5 0 0 1 5.8 14M5.8 10A6.5 6.5 0 0 1 16 7.3"/><path d="M20.3 10.3A8.5 8.5 0 1 1 18 6"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  note: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  out: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"/>',
  app: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M12 7v7M9 11.5l3 3 3-3M10.5 18.5h3"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2"/>',
  clinica: '<path d="M12 20s-7-4.4-9.2-8.6A4.8 4.8 0 0 1 12 6.2a4.8 4.8 0 0 1 9.2 5.2C19 15.6 12 20 12 20z"/><path d="M8 12h2l1.2-2.5 1.6 5 1.2-2.5h2"/>',
  soon: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  busca: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  lua: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  sol: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  seta: '<path d="M7 17L17 7M9 7h8v8"/>',
  baixar: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.8 7L4 20l1.1-4.6A8 8 0 1 1 21 12z"/>',
  gauge: '<path d="M4 18a8 8 0 1 1 16 0"/><path d="m12 18 4-6"/>',
  gem: '<path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20M12 21 8 9l4-6 4 6"/>',
  award: '<circle cx="12" cy="9" r="6"/><path d="m8 14-2 7 6-3 6 3-2-7"/>',
  coins: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3 3 7 3s7-1.3 7-3v-6"/>',
  shield: '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/>',
  heart: '<path d="M12 20s-8-5-8-11a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z"/>',
  activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  wallet: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18"/><circle cx="16" cy="15" r="1.2"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5"/>',
  sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  stairs: '<path d="M3 20h5v-5h5v-5h5V5h3"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  pie: '<path d="M12 3v9h9"/><circle cx="12" cy="12" r="9"/>',
  pasta: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15 9-2 4-4 2 2-4z"/>',
  dp: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="11" r="2.5"/><path d="M5.5 17a3.5 3.5 0 0 1 7 0M15 9h3M15 13h3"/>'
};

/* ---------- tema claro/escuro: um só para o CORA Wainer inteiro ----------
   Vale para todas as páginas, inclusive as que tinham botão próprio (Marketing, Acadêmico, Caixa e Contas a Receber). */
const TEMA_CHAVES = ["portal-tema", "wainerlist-mode", "mkt-tema", "wainer-acad-theme"];
function temaSalvo(){ try{ for(const k of TEMA_CHAVES){ const v = localStorage.getItem(k); if(v === "dark" || v === "light") return v; } }catch(_){} return null; }
function temaAtual(){ return document.documentElement.getAttribute("data-theme") || (window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); }
function temaAplicar(t, salvar){
  const h = document.documentElement; h.setAttribute("data-theme", t); if(h.hasAttribute("data-mode")) h.setAttribute("data-mode", t);
  if(salvar) try{ TEMA_CHAVES.forEach(k => localStorage.setItem(k, t)); }catch(_){}
  document.querySelectorAll("[data-pt-tema]").forEach(b => { const e = t === "dark"; b.innerHTML = icon(e ? "sol" : "lua"); b.title = e ? "Modo claro" : "Modo escuro"; b.setAttribute("aria-label", e ? "Voltar ao modo claro" : "Ativar modo escuro"); });
  window.dispatchEvent(new CustomEvent("portal-tema", {detail: t}));
}
(function(){ const t = temaSalvo(); if(t){ document.documentElement.setAttribute("data-theme", t); try{ TEMA_CHAVES.forEach(k => localStorage.setItem(k, t)); }catch(_){} } })();
function temaAlternar(){ temaAplicar(temaAtual() === "dark" ? "light" : "dark", true); }
const icon = k => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (IC[k] || IC.soon) + '</svg>';

/* Para adicionar uma página nova: inclua em "paginas" do setor com id "setor.pagina". */
const SETORES = [
  {id:"comercial", nome:"Comercial", desc:"Leads, funil de vendas e consultoras.", paginas:[
    {id:"comercial.consultoras", grupo:"Vendas", nome:"Painel das consultoras", href:"vendas/#minhas", icon:"user",
     desc:"Minhas vendas: quanto falta da meta, previsão da comissão, vendas do mês por produto, o que aguarda conferência, pagamento ou contrato, acesso dos alunos, prazo de posse e atualizações dos negócios. Cada consultora vê só o dela."},
    {id:"comercial.processo", grupo:"Vendas", nome:"Manual e mapa da venda", href:"vendas/processo/", icon:"compass",
     desc:"Treinamento do processo de vendas no Pipedrive: o mapa do Funil Novo, como fica cada produto, o que preencher, formas de pagamento, cortesia, o projeto depois do ganho e a entrada no CORA.",
     subs:[["Mapa da venda", "vendas/processo/#mapa"], ["Cada produto", "vendas/processo/#produtos"], ["O que preencher", "vendas/processo/#campos"], ["Formas de pagamento", "vendas/processo/#pagamento"], ["Cortesia", "vendas/processo/#cortesia"], ["Projeto e CORA", "vendas/processo/#projeto"], ["Quando algo dá errado", "vendas/processo/#erros"]]},
    {id:"comercial.fichas", grupo:"Vendas", nome:"Fichas de inscrição", href:"vendas/fichas/", icon:"user",
     desc:"Link da ficha de inscrição para enviar ao aluno, fichas recebidas e se cada uma já entrou no Pipedrive."},
    {id:"comercial.cancelar_link", grupo:"Vendas", nome:"Cancelar link de pagamento", href:"vendas/cancelar-link/", icon:"link",
     desc:"Link do Asaas gerado errado: cole o link, confira a cobrança e cancele para gerar outro. Cada consultora cancela só os dos próprios negócios."},
    {id:"comercial.painel", grupo:"Vendas", nome:"Painel de vendas", href:"vendas/#painel", icon:"chart",
     desc:"O painel de vendas do mês, para acompanhar o resultado do dia a dia."},
    {id:"comercial.vendas", grupo:"Vendas", nome:"Vendas do mês", href:"vendas/#resumo", icon:"coins",
     desc:"Acompanhamento da equipe, como na planilha de vendas: resumo do mês, vendas da semana, evolução, origem das vendas e a lista de todas as vendas.",
     subs:[["Resumo do mês", "vendas/#resumo"], ["Vendas da semana", "vendas/#semana"], ["Evolução do mês", "vendas/#evolucao"], ["Origem das vendas", "vendas/#origem"], ["Todas as vendas", "vendas/#lista"], ["De onde vêm os dados", "vendas/#automacoes"]]},
    {id:"comercial.bot_leads", grupo:"Leads", nome:"Leads", href:"marketing/?modulo=comercial#distribuicao/acomp", icon:"target",
     desc:"Leads que o bot distribuiu: painel do dia, cada lead recebido e para quem foi, e as campanhas exclusivas.",
     subs:[["Painel do dia", "marketing/?modulo=comercial#distribuicao/acomp"], ["Leads recebidos", "marketing/?modulo=comercial#distribuicao/decisoes"], ["Campanhas exclusivas", "marketing/?modulo=comercial#distribuicao/excl"]]},
    {id:"comercial.supervisor", grupo:"Gestão comercial", nome:"Painel do supervisor", href:"vendas/#supervisor", icon:"gauge",
     desc:"Dashboard da gestão do time: previsão da meta, leads do dia e origem, time (status, meta, conversão, posse), distribuição dos leads no mês, pagamentos e contratos em andamento e ações sugeridas."},
    {id:"comercial.pipedrive", grupo:"Gestão comercial", nome:"Pipedrive × planilha", href:"vendas/#pipedrive", icon:"link",
     desc:"Conferência da troca da planilha pelo Pipedrive: totais lado a lado, ganhos sem linha na planilha, valores diferentes, ganhos com valor zero e transferências de turma."},
    {id:"comercial.metas", grupo:"Gestão comercial", nome:"Metas do mês", href:"vendas/#metas", icon:"target",
     desc:"Definição das metas do mês de cada consultora e da equipe, por produto, em valor ou em número de vendas."},
    {id:"comercial.comissao", grupo:"Gestão comercial", nome:"Comissão e aceleradores", href:"vendas/#comissao", icon:"award",
     desc:"Plano de comissão por faixa de atingimento da meta e aceleradores, com a previsão de comissão de cada consultora no mês."},
    {id:"comercial.desempenho", grupo:"Gestão comercial", nome:"Desempenho das consultoras", href:"vendas/#performance", icon:"gauge",
     desc:"Resultado e meta de cada consultora, leads recebidos por pessoa e conversão.",
     subs:[["Desempenho e metas", "vendas/#performance"], ["Leads e conversão por consultora", "marketing/?modulo=comercial#consultoras"]]},
    {id:"comercial.equipe_bot", grupo:"Gestão comercial", nome:"Consultoras no bot", href:"marketing/?modulo=comercial#distribuicao/equipe", icon:"users",
     desc:"Online e offline das consultoras no bot, folgas e quem atende cada produto.",
     subs:[["Online, offline e folgas", "marketing/?modulo=comercial#distribuicao/equipe"], ["Quem atende o quê", "marketing/?modulo=comercial#distribuicao/quem"]]},
    {id:"comercial.conferencia", grupo:"Gestão comercial", nome:"Conferência das vendas", href:"vendas/#conferir", icon:"check",
     desc:"Marcar e desmarcar a conferência das vendas do mês (vale no CORA Wainer por cima da caixinha da planilha)."},
    {id:"comercial.bot_config", grupo:"Gestão comercial", nome:"Configurações do bot", href:"marketing/?modulo=comercial#distribuicao/regras", icon:"config",
     desc:"Regras da fila, prazo de posse, histórico de alterações e como funciona a distribuição.",
     subs:[["Regras da fila", "marketing/?modulo=comercial#distribuicao/regras"], ["Prazo de posse", "marketing/?modulo=comercial#distribuicao/posse"], ["Histórico de alterações", "marketing/?modulo=comercial#distribuicao/hist"], ["Como funciona", "marketing/?modulo=comercial#distribuicao/doc"]]},
    {id:"comercial.vendas_conferir", de:"comercial.conferencia", nome:"Conferir vendas", oculta:true, desc:"Marcar e desmarcar a conferência das vendas no CORA Wainer."},
    {id:"comercial.vendas_metas", de:"comercial.metas", nome:"Cadastrar metas", oculta:true, desc:"Criar e alterar metas, consultores e produtos das Vendas do mês."},
    {id:"comercial.leads_alterar", de:"comercial.bot_config", nome:"Alterar a distribuição de leads", oculta:true,
     desc:"Permite mudar consultoras, pesos, regras, prazos e folgas da distribuição."},
    {id:"comercial.mural", nome:"Publicar avisos do setor no mural", oculta:true, desc:"Supervisor do setor: publica avisos, enquetes e pedidos de confirmação de leitura no mural do Início, só para quem é do setor."},
    {id:"comercial.relatorios_listas", geral:true, nome:"Pesquisar e exportar", href:"relatorios/#comercial", icon:"busca",
     desc:"Pesquise na base de dados com filtros, escolha as colunas e baixe a lista em planilha. Dá para salvar e compartilhar o relatório."},
    {id:"comercial.manual", ajuda:true, nome:"Manual e dúvidas", href:"ajuda/#comercial", icon:"book",
     desc:"Como usar cada página do setor: mapa, passo a passo com imagens e perguntas frequentes, com busca."}
  ]},
  {id:"marketing", nome:"Marketing", desc:"Campanhas, redes sociais, RD e anúncios.", paginas:[
    // as seções do Painel de Marketing viram páginas do menu, como nos outros setores; todas usam a permissão marketing.painel
    {id:"marketing.painel", abas:[["visao","Visão geral"],["comercial","Leads para o comercial"],["mktvendas","Vendas do marketing"]], nome:"Resultados", grupo:"Visão geral", href:"marketing/#visao", icon:"chart", mktGrupo:"Resultados",
     desc:"Visão geral, leads para o comercial e vendas do marketing."},
    {id:"marketing.calendario", abas:[["calendario","Calendário do mês"],["producao","Produção (kanban)"],["lista","Lista e prazos"]], nome:"Calendário de conteúdo", grupo:"Planejamento", href:"marketing/calendario/#calendario", icon:"cal",
     desc:"Disparos de WhatsApp, posts nas redes e e-mails do mês: data, responsável, entrega do material (2 dias antes), revisão e aprovação."},
    // restrita: só aparece para o grupo Sistemas e integrações (cg_pode no Supabase); nem "*" nem o setor inteiro liberam
    {id:"marketing.cursos_gratis", restrita:true, abas:[["formularios","Formulários"],["inscritos","Inscritos"],["como","Como funciona"]], nome:"Cursos gratuitos", grupo:"Planejamento", href:"marketing/cursos-gratis/#formularios", icon:"book",
     desc:"Formulários que dão um curso cortesia: negócio ganho no Pipedrive, acesso no Moodle, boas-vindas, matrícula, contrato financeiro e respostas no RD Station."},
    {id:"marketing.anuncios", abas:[["meta","Meta Ads"],["saldo","Saldo e alertas"],["google","Google Ads"],["funil","Funil pago"]], nome:"Anúncios", grupo:"Canais", href:"marketing/#meta", icon:"marketing", mktGrupo:"Anúncios",
     desc:"Meta Ads, saldo e alertas, Google Ads e funil pago."},
    {id:"marketing.redes", abas:[["instagram","Instagram"],["site","Vendas do site"],["sites","Sites"]], nome:"Redes e sites", grupo:"Canais", href:"marketing/#instagram", icon:"link", mktGrupo:"Redes e sites",
     desc:"Instagram, vendas do site e acessos aos sites."},
    {id:"marketing.mensagens", abas:[["disparos","Disparos WhatsApp"],["etiquetas","Manual de etiquetas"],["email","E-mail (RD)"]], nome:"Mensagens", grupo:"Canais", href:"marketing/#disparos", icon:"chat", mktGrupo:"Mensagens",
     desc:"Disparos de WhatsApp, manual de etiquetas e e-mail (RD)."},
    {id:"marketing.operacao", abas:[["consultoras","Consultoras"],["atendimento","Atendimento por setor"],["inconsistencias","Inconsistências nos dados"],["catalogo","Produtos e turmas"]], nome:"Operação", grupo:"Gestão", href:"marketing/#consultoras", icon:"grid", mktGrupo:"Operação",
     desc:"Consultoras, atendimento por setor, inconsistências nos dados e produtos e turmas."},
    {id:"marketing.relatorios", abas:[["mensal","Relatório do mês"],["relatorios","Relatório por período"],["observacoes","Observações e aprendizados"]], nome:"Relatórios", grupo:"Gestão", href:"marketing/#mensal", icon:"note", mktGrupo:"Relatórios",
     desc:"Relatório do mês, relatório por período e observações e aprendizados."},
    {id:"marketing.mural", nome:"Publicar avisos do setor no mural", oculta:true, desc:"Supervisor do setor: publica avisos, enquetes e pedidos de confirmação de leitura no mural do Início, só para quem é do setor."},
    {id:"marketing.manual", ajuda:true, nome:"Manual e dúvidas", grupo:"Ajuda", href:"ajuda/#marketing", icon:"book",
     desc:"Como usar cada página do setor: mapa, passo a passo com imagens e perguntas frequentes, com busca."}
  ]},
  {id:"educacional", nome:"Educacional", desc:"Turmas, alunos e acompanhamento acadêmico.", paginas:[
    {id:"educacional.academico", abas:[["visao-geral","Visão geral"],["movimentacoes","Movimentações do mês"],["turmas","Turmas"],["relatorios","Relatórios"]], nome:"Painel Acadêmico", grupo:"Visão geral", href:"academico/", icon:"chart",
     desc:"Turmas de pós e formações (o Wainer Play tem área própria): ativos, movimentações do mês, evolução mensal e relatórios."},
    {id:"educacional.solicitacoes", topo:true, nome:"Acompanhamento das solicitações", grupo:"Topo do menu (fora dos setores)", href:"cora/#solicitacoes", icon:"activity",
     desc:"Cada matrícula, movimentação, venda parada e turma nova, etapa por etapa, do comercial ao financeiro e ao educacional: o que foi feito, o que falta e o que atrasou. Quem não tem a ficha completa dos alunos vê só o andamento, sem motivos, observações nem valores."},
    {id:"educacional.cora", abas:[["painel","Painel de turmas"],["turmas","Turmas"],["cronogramas","Cronogramas"],["cursos","Cursos"],["cad-edicoes","Edições"],["catalogo","Catálogo de disciplinas"],["professores","Professores"]], nome:"Turmas e cursos", grupo:"Gestão",  href:"cora/#painel", icon:"grid",
     desc:"Painel de turmas, cursos, edições, catálogo, cronogramas e professores. Quem tem Cadastros cria e altera na própria tela."},
    {id:"educacional.cadastros", de:"educacional.cora", nome:"Criar e alterar cursos, turmas e cadastros", oculta:true, href:"cora/#cursos",
     desc:"Botões Novo e Editar em Turmas e cursos (cursos, edições, turmas, cronogramas, catálogo, professores) e nas configurações das turmas no Moodle."},
    {id:"educacional.professores", de:"educacional.cora", nome:"Dados pessoais dos professores", oculta:true, desc:"Ver e alterar os dados pessoais e trabalhistas dos professores (PIS, CTPS, PIX, documentos)."},
    {id:"educacional.alunos", abas:[["alunos","Buscar aluno"],["jornada","Níveis da jornada"],["matriculas-mes","Matrículas do mês"],["movimentacoes","Movimentações"],["trancados","Trancados"],["cancelados","Cancelados"]], nome:"Alunos", grupo:"Gestão", href:"cora/#alunos", icon:"user",
     desc:"Busca de alunos com a ficha completa, matrículas do mês, movimentações, trancados e cancelados."},
    {id:"educacional.alunos_editar", de:"educacional.alunos", nome:"Editar alunos e matrículas", oculta:true, desc:"Cadastrar aluno novo (com conferência de duplicados), editar dados pessoais e criar ou editar matrículas no Cora Wainer."},
    {id:"educacional.acesso_estender", de:"educacional.alunos", nome:"Estender prazo de acesso", oculta:true, desc:"Estender o fim do acesso de uma matrícula: muda o prazo no Cora Wainer, atualiza o fim da inscrição nos cursos do Moodle e registra na linha do tempo do aluno. Quem edita alunos e matrículas também pode."},
    {id:"educacional.movimentar", de:"educacional.alunos", nome:"Registrar movimentações de matrícula", oculta:true, desc:"Cancelar, trancar, transferir, registrar retenção e regularizar matrículas pela ficha do aluno (atualiza o CORA e o Pipedrive e manda para o financeiro atualizar o Sophia)."},
    {id:"educacional.novos", nome:"Novos", grupo:"Gestão", href:"cora/#novos", icon:"plus", desc:"Criar aluno, matrícula, movimentação, curso e turma em formulários guiados (o que cada um grava depende das permissões de Alunos, Movimentações e Cadastros)."},
    {id:"educacional.calendario", abas:[["calendario","Por dia"],["agenda","Agenda"],["cal-importar","Importar eventos"]], nome:"Calendário educacional", grupo:"Gestão", href:"cora/#calendario", icon:"cal",
     desc:"Aulas, lives, avaliações e práticas de todas as turmas por dia, com suporte, plantão, checklist de preparo e conflitos de agenda."},
    {id:"educacional.calendario_editar", de:"educacional.calendario", nome:"Editar o calendário", oculta:true, desc:"Criar, alterar e excluir eventos do Calendário educacional, distribuir as tarefas da equipe e marcar qualquer tarefa como OK."},
    {id:"educacional.configuracoes", de:"educacional.calendario", nome:"Configurações do calendário", oculta:true, href:"cora/#conf-tipos",
     desc:"Calendário educacional › Configurações: tipos de evento, regras de tarefas, lembretes e equipe (o que o Calendário usa para distribuir as tarefas)."},
    {id:"educacional.relacionamento", abas:[["relacionamento","Quem chamar"],["rel-contatos","Contatos realizados"],["rel-painel","Painel de indicadores"],["rel-criterios","Como definimos quem chamar"]], nome:"Relacionamento com o Cliente", grupo:"Gestão", href:"cora/#relacionamento", icon:"users",
     desc:"Quem chamar hoje, contatos realizados, painel de indicadores e a régua de prioridade (prazos e critérios editáveis)."},
    {id:"educacional.relacionamento_criterios", de:"educacional.relacionamento", nome:"Editar critérios de quem chamar", oculta:true, desc:"Ligar e desligar critérios, mudar prazos, níveis, pesos e categorias da régua do Relacionamento com o Cliente."},
    {id:"educacional.acompanhamento", abas:[["engajamento","Engajamento no Moodle"],["certificacao","Certificação"]], nome:"Engajamento e certificação", grupo:"Gestão", href:"cora/#engajamento", icon:"chart",
     desc:"Engajamento no Moodle e quem já pode certificar (a documentação dos alunos fica na Secretaria)."},
    {id:"educacional.secretaria", abas:[["docs-secretaria","Documentos dos alunos"],["zapsign","Contratos (ZapSign)"],["emails","E-mails enviados"]], nome:"Secretaria", grupo:"Gestão", href:"cora/#docs-secretaria", icon:"note",
     desc:"Documentos dos alunos, contratos do ZapSign, e-mails do educacional (modelos, tipos e enviados) e códigos do Laboratório Wainer."},
    {id:"educacional.emails", de:"educacional.secretaria", nome:"Ver os modelos de e-mail e enviar para alunos", oculta:true, href:"cora/#email-modelos",
     desc:"Secretaria › Modelos de e-mail: ver os e-mails do educacional (boas-vindas, documentos e outros) e enviar um deles para um aluno pelo botão Enviar e-mail. Para criar ou alterar, marque também Criar e editar modelos de e-mail."},
    {id:"educacional.emails_editar", de:"educacional.secretaria", nome:"Criar e editar modelos de e-mail", oculta:true, desc:"Criar, duplicar e alterar os e-mails (texto, design, anexos e tipos), ativar ou desativar e escolher os cursos e produtos que recebem cada um. Precisa também de Ver os modelos de e-mail."},
    {id:"educacional.bot", abas:[["bot-motivos","Quem atende"],["bot-painel","Indicadores"],["bot-equipe","Escalas, férias e folgas"],["bot-horario","Horário de atendimento"],["bot-plantao","Plantões do calendário"],["bot-registro","Registro do bot"]], nome:"Bot do atendimento", grupo:"Gestão", href:"cora/#bot-motivos", icon:"users",
     desc:"Quem atende cada assunto do menu do Educacional no bot Central (responsável e reservas), ONLINE/OFFLINE da equipe, escalas por dia, férias e folgas com substituta, horário de atendimento, plantões do Calendário educacional e o registro das conversas."},
    {id:"educacional.bot_editar", de:"educacional.bot", nome:"Editar o bot do atendimento", oculta:true, desc:"Mudar a responsável e as reservas de cada assunto, marcar ONLINE/OFFLINE, marcar escalas por dia, registrar férias e folgas com substituta e mudar o horário de atendimento do Educacional."},
    {id:"educacional.laboratorio", de:"educacional.secretaria", nome:"Códigos do Laboratório", oculta:true, href:"cora/#laboratorio",
     desc:"Secretaria › Códigos do Laboratório: códigos de acesso ao Laboratório Wainer (Pós TCC): ver as vagas, cadastrar códigos novos e corrigir vagas. Também é quem pode enviar o e-mail do Laboratório para um aluno. Acesso restrito."},
    {id:"educacional.moodle", abas:[["moodle-painel","Painel de números"],["moodle-uso","Uso dos alunos"],["moodle-produtos","Produtos × Moodle"],["moodle-engajamento","Engajamento dos alunos"],["moodle-inconsistencias","Inconsistências"],["moodle-cursos","Cursos"],["moodle-coortes","Coortes"],["moodle-pedidos","Pedidos ao Moodle"],["cad-moodle","Programas do Moodle"],["cad-docmoodle","Documentação no Moodle"]], nome:"Moodle", grupo:"Gestão", href:"cora/#moodle-cursos", icon:"grid",
     desc:"Espelho do Moodle: todos os cursos e coortes, com os membros de cada coorte. Quem pode alterar cria cursos (em branco ou copiando outro), cria e altera coortes e inclui ou tira pessoas; vai para o Moodle em até 1 minuto."},
    {id:"educacional.moodle_engajamento", de:"educacional.moodle", nome:"Aprovar e-mails de engajamento", oculta:true, desc:"Revisar e aprovar a lista do dia da régua de engajamento, mudar as regras e editar os e-mails do tipo Engajamento."},
    {id:"educacional.moodle_editar", de:"educacional.moodle", nome:"Criar e alterar no Moodle", oculta:true, desc:"Criar e alterar cursos e coortes do Moodle e incluir ou tirar pessoas das coortes pelo CORA Wainer."},
    {id:"educacional.pedagogico", abas:[["ped-projetos","Projetos"],["ped-producao","Produção (kanban)"],["ped-gravacoes","Agenda de gravações"]], nome:"Pedagógico", grupo:"Gestão", href:"cora/#ped-projetos", icon:"stairs",
     desc:"Projetos pedagógicos (da orientação ao lançamento), kanban da produção e a agenda de gravações do estúdio, ligada ao Google Agenda."},
    {id:"educacional.pedagogico_editar", de:"educacional.pedagogico", nome:"Editar projetos pedagógicos", oculta:true, desc:"Criar e alterar projetos, marcar etapas da produção e mudar a situação."},
    {id:"educacional.gravacoes_editar", de:"educacional.pedagogico", nome:"Marcar e editar gravações", oculta:true, desc:"Agenda de gravações: marcar, reagendar, confirmar e cancelar gravações (vão para o Google Agenda do estúdio)."},
    {id:"educacional.wainerplay", abas:[["wp-painel","Visão geral"],["wp-saidas","Cancelamentos e trancamentos"],["wp-assinantes","Assinantes"]], nome:"Wainer Play", grupo:"Gestão", href:"cora/#wp-painel", icon:"activity",
     desc:"A assinatura do Wainer Play à parte: assinantes ativos, entradas, cancelamentos e trancamentos por mês, churn, motivos e quem está com o acesso vencendo."},
    {id:"educacional.relatorios_listas", geral:true, nome:"Pesquisar e exportar", grupo:"Gestão", href:"relatorios/#educacional", icon:"busca",
     desc:"Pesquise na base de dados com filtros, escolha as colunas e baixe a lista em planilha. Dá para salvar e compartilhar o relatório."},
    {id:"educacional.faq", nome:"Ajuda do CORA", grupo:"Ajuda", href:"cora/#ajuda", icon:"bell",
     desc:"Passo a passo de tudo no CORA, com busca."},
    {id:"educacional.mural", nome:"Publicar avisos do setor no mural", oculta:true, desc:"Supervisor do setor: publica avisos, enquetes e pedidos de confirmação de leitura no mural do Início, só para quem é do setor."},
    {id:"educacional.manual", ajuda:true, nome:"Manual e dúvidas", grupo:"Ajuda", href:"ajuda/#educacional", icon:"book",
     desc:"Como usar cada página do setor: mapa, passo a passo com imagens e perguntas frequentes, com busca."}
  ]},
  {id:"clinica", nome:"Clínica", desc:"Agenda da clínica, pacientes, cobranças, faturamento e repasse dos psicólogos.", paginas:[
    /* visão Psicólogo: a área de cada psicólogo (consultorio.js) */
    {id:"clinica.minha_agenda", nome:"Meu dia", visao:"psicologo", href:"clinica/#minha", icon:"home",
     desc:"Só para os psicólogos da clínica: o dia, os próximos atendimentos, os próprios pacientes, horários e vagas para novos, repasses e a Google Agenda."},
    {id:"clinica.minha.agenda", nome:"Minha agenda", visao:"psicologo", href:"clinica/#minha/agenda", icon:"cal", desc:"Sessões do dia e da semana, com os compromissos do Google."},
    {id:"clinica.minha.pacientes", nome:"Meus pacientes", visao:"psicologo", href:"clinica/#minha/pacientes", icon:"users", desc:"Pacientes no seu nome ou que atenderam com você, com os detalhes de cada um."},
    {id:"clinica.minha.horarios", nome:"Horários e vagas", visao:"psicologo", href:"clinica/#minha/horarios", icon:"clock", desc:"Se aceita novos pacientes, horários de atendimento e horários fechados."},
    {id:"clinica.minha.repasses", nome:"Meus repasses", visao:"psicologo", href:"clinica/#minha/repasses", icon:"wallet", desc:"O que vai receber: atendido, pago pelo paciente, fechado e recebido."},
    {id:"clinica.minha.google", nome:"Google Agenda", visao:"psicologo", href:"clinica/#minha/google", icon:"google", desc:"Conectar a Google Agenda e escolher o que aparece no CORA Wainer."},
    /* visão Equipe: recepção, financeiro e gestão da clínica */
    {id:"clinica.agenda", nome:"Agenda da clínica", visao:"equipe", grupo:"Agenda", href:"clinica/#agenda", icon:"cal",
     desc:"Agenda por dia e semana de todos os profissionais: marcar, remarcar, confirmar e registrar o que aconteceu em cada sessão."},
    {id:"clinica.pacientes", nome:"Pacientes", visao:"equipe", grupo:"Atendimento", href:"clinica/#pacientes", icon:"user",
     desc:"Cadastro dos pacientes, valores por serviço, histórico de sessões e contas em aberto."},
    {id:"clinica.financeiro", abas:[["painel","Resumo do mês"],["faturamento","Faturamento (nota fiscal)"],["cobrancas","Cobranças"],["recebimentos","Recebimentos"],["repasses","Repasse dos psicólogos"]], nome:"Financeiro da clínica", visao:"equipe", grupo:"Atendimento", href:"clinica/#painel", icon:"financeiro",
     desc:"Resumo do mês, cobranças e recebimentos, faturamento mensal (nota fiscal / Omie) e repasse dos psicólogos."},
    {id:"clinica.cadastros", abas:[["cadastros","Profissionais"],["cadastros/disponibilidade","Horários disponíveis"],["cadastros/bloqueios","Bloqueios de agenda"],["cadastros/regras","Regras de repasse"],["cadastros/servicos","Serviços"],["cadastros/salas","Salas"],["cadastros/config","Cobrança e agenda"]], nome:"Cadastros e configurações", visao:"equipe", grupo:"Configuração", href:"clinica/#cadastros", icon:"config",
     desc:"Profissionais, serviços, salas, regras de repasse, disponibilidade, bloqueios e dados da cobrança."},
    {id:"clinica.mural", nome:"Publicar avisos do setor no mural", oculta:true, desc:"Supervisor do setor: publica avisos, enquetes e pedidos de confirmação de leitura no mural do Início, só para quem é do setor."},
    {id:"clinica.relatorios_listas", geral:true, nome:"Pesquisar e exportar", visao:"equipe", href:"relatorios/#clinica", icon:"busca",
     desc:"Pesquise na base de dados com filtros, escolha as colunas e baixe a lista em planilha. Dá para salvar e compartilhar o relatório."},
    {id:"clinica.manual", ajuda:true, nome:"Manual e dúvidas", grupo:"Ajuda", href:"ajuda/#clinica", icon:"book",
     desc:"Como usar cada página do setor: mapa, passo a passo com imagens e perguntas frequentes, com busca."}
  ], visoes:[["psicologo", "Psicólogo", "user"], ["equipe", "Equipe", "users"]]},
  {id:"financeiro", nome:"Financeiro", desc:"Caixa, contas a pagar, fechamento pelo Omie e cobrança dos alunos.", paginas:[
    {id:"financeiro.caixa", nome:"Caixa Wainer", href:"financeiro/caixa/", icon:"financeiro",
     desc:"Saldos dos bancos, contas a pagar, previsão, fechamento do mês pelo Omie e apresentação mensal."},
    {id:"financeiro.receber", nome:"Contas a receber", href:"financeiro/receber/", icon:"note",
     desc:"Cobrança dos alunos (títulos vencidos do CORA, fila, acordos, trancamentos e inadimplência) e, na aba Títulos a receber, todos os títulos em aberto do CORA e do Omie."},
    /* Títulos a receber fica dentro de Contas a receber (18/12): some do menu, mas a permissão continua a mesma */
    {id:"financeiro.titulos", de:"financeiro.receber", oculta:true, nome:"Títulos a receber", href:"financeiro/titulos/", icon:"chart",
     desc:"Todos os títulos em aberto, vencidos e a vencer: CORA (Sophia, Asaas, Pagar.me) e Omie das 4 empresas, por origem e por mês."},
    {id:"financeiro.contratos", nome:"Contratos e títulos", href:"financeiro/contratos/", icon:"note",
     desc:"Todos os contratos dos alunos no Cora, com parcelas, pagamentos e renegociações de cada um, e os títulos sem contrato para ligar ao contrato certo."},
    {id:"financeiro.cobranca", nome:"Quem chamar (Cobrança)", href:"cora/?equipe=cobranca#relacionamento", icon:"users",
     desc:"A fila de alunos que a Cobrança precisa chamar (parcelas em atraso e outros critérios da equipe), com WhatsApp, matrículas do aluno e registro do contato."},
    {id:"financeiro.bot", abas:[["bot-motivos","Quem atende"],["bot-painel","Indicadores"],["bot-equipe","Escalas, férias e folgas"],["bot-horario","Horário de atendimento"],["bot-registro","Registro do bot"]], nome:"Bot do atendimento", href:"cora/?setor=financeiro#bot-motivos", icon:"users",
     desc:"Para quem o bot Central manda cada assunto do Financeiro: responsável, rodízio, reservas, escala do dia, férias e folgas, ONLINE/OFFLINE e horário de atendimento, com indicadores."},
    {id:"financeiro.bot_editar", de:"financeiro.bot", nome:"Editar o bot do atendimento", oculta:true, desc:"Mudar a responsável, o rodízio e as reservas de cada assunto, marcar ONLINE/OFFLINE, escalas por dia, férias e folgas com substituta e o horário de atendimento do Financeiro."},
    {id:"financeiro.tarefas", nome:"Tarefas da equipe", href:"financeiro/tarefas/", icon:"check",
     desc:"Quadro kanban da equipe do Financeiro: tarefas para toda a equipe (alguém pega e resolve), tarefas de cada pessoa e quem resolveu cada problema."},
    {id:"financeiro.migracao", nome:"Pendências da migração", href:"financeiro/migracao/", icon:"note",
     desc:"Tudo o que impede ou distorce a carga do CORA no Omie, ao vivo: contratos sem curso, títulos sem contrato, CPF, endereço, saídas não aplicadas e divergências, com marcação de cada caso."},
    {id:"financeiro.contratos_admin", de:"financeiro.contratos", nome:"Ligar títulos a contratos", oculta:true,
     desc:"Liga um título que está sem contrato ao contrato certo do mesmo aluno (fica registrado quem ligou e quando)."},
    {id:"financeiro.caixa_admin", de:"financeiro.caixa", nome:"Administrar o Caixa Wainer", oculta:true,
     desc:"Dono do Caixa: equipe e módulos de cada pessoa, cópia de segurança e restauração."},
    {id:"financeiro.caixa_bpo", de:"financeiro.caixa", nome:"BPO: acompanhar as contas a pagar", oculta:true,
     desc:"Para a empresa de BPO: vê só Contas a pagar do Caixa Wainer (sem alterar nada), recebe aviso e e-mail quando entra conta nova e marca \"BPO viu\" em cada conta."},
    {id:"financeiro.receber_admin", de:"financeiro.receber", nome:"Administrar o Contas a Receber", oculta:true,
     desc:"Administrador do Contas a Receber em qualquer cadastro: equipe, importações e cópia de segurança."},
    {id:"financeiro.mural", nome:"Publicar avisos do setor no mural", oculta:true, desc:"Supervisor do setor: publica avisos, enquetes e pedidos de confirmação de leitura no mural do Início, só para quem é do setor."},
    {id:"financeiro.relatorios_listas", geral:true, nome:"Pesquisar e exportar", href:"relatorios/#financeiro", icon:"busca",
     desc:"Pesquise na base de dados com filtros, escolha as colunas e baixe a lista em planilha. Dá para salvar e compartilhar o relatório."},
    {id:"financeiro.manual", ajuda:true, nome:"Manual e dúvidas", href:"ajuda/#financeiro", icon:"book",
     desc:"Como usar cada página do setor: mapa, passo a passo com imagens e perguntas frequentes, com busca."}
  ]},
  {id:"diretoria", nome:"Diretoria", desc:"Indicadores de vendas e do educacional em gráficos, e atalhos para os painéis de vendas e acadêmico.", paginas:[
    {id:"diretoria.painel", nome:"Painel da Diretoria", href:"diretoria/", icon:"chart",
     desc:"Vendas do mês contra a meta, evolução mensal, consultoras, produtos e origens; alunos ativos, matrículas novas, saídas, engajamento, níveis e score."},
    {id:"diretoria.vendas", oculta:true, nome:"Vendas do mês (pelo Comercial)", href:"vendas/?de=diretoria", icon:"chart",
     desc:"O painel de vendas do Comercial: resultado do mês por consultora, produto e site, metas e evolução."},
    {id:"diretoria.academico", nome:"Painel Acadêmico", href:"academico/?de=diretoria", icon:"educacional",
     desc:"Turmas de pós, formações e Wainer Play: ativos, movimentações do mês, evolução e relatórios."},
    {id:"diretoria.administrativo", nome:"Projetos e manutenção", href:"administrativo/?de=diretoria#painel", icon:"administrativo",
     desc:"Resultados da manutenção predial, projeção de gastos do ano e cada projeto do Administrativo com etapas, orçamentos e realizado (só leitura)."},
    {id:"diretoria.score", nome:"Score e níveis", href:"diretoria/#score", icon:"gauge",
     desc:"Manual de como o Score Wainer (0 a 1000) e o nível da jornada (1 a 6) de cada aluno são calculados."},
    {id:"diretoria.mural", nome:"Publicar avisos para a empresa toda", oculta:true, desc:"Publica avisos, enquetes e pedidos de confirmação de leitura no mural do Início para todas as pessoas do CORA Wainer."},
    {id:"diretoria.relatorios_listas", geral:true, nome:"Pesquisar e exportar", href:"relatorios/#diretoria", icon:"busca",
     desc:"Pesquise na base de dados com filtros, escolha as colunas e baixe a lista em planilha. Dá para salvar e compartilhar o relatório."},
    {id:"diretoria.manual", ajuda:true, nome:"Manual e dúvidas", href:"ajuda/#diretoria", icon:"book",
     desc:"Como usar cada página do setor: mapa, passo a passo com imagens e perguntas frequentes, com busca."}
  ]},
  {id:"administrativo", nome:"Administrativo", desc:"Projetos e manutenção predial: cada projeto com etapas e orçamentos, serviços realizados, notas com rateio por setor, projeção do ano e resultados.", paginas:[
    {id:"administrativo.painel", grupo:"Acompanhamento", nome:"Resultados", href:"administrativo/#painel", icon:"chart",
     desc:"O relatório mensal da manutenção: custo total, obras separadas da rotina, gastos por mês, setor, categoria, local e prestador, projetado x executado. Baixa os slides em PowerPoint e planilhas."},
    {id:"administrativo.projecao", grupo:"Acompanhamento", nome:"Projeção do ano", href:"administrativo/#projecao", icon:"target",
     desc:"Quanto já foi gasto e quanto está previsto mês a mês até o fim do ano: projetos aprovados, etapas com previsão, rotina estimada e o teto de gastos do ano."},
    {id:"administrativo.obras", grupo:"Projetos e manutenção", nome:"Projetos", href:"administrativo/#projetos", icon:"stairs",
     desc:"Cada projeto com a sua página: a ideia e o planejamento, as etapas com os orçamentos dos prestadores (mão de obra e material), o que já foi realizado, o cronograma de pagamentos e o andamento. Também a lista de todas as etapas, como a planilha de orçamentos."},
    {id:"administrativo.orcamentos", de:"administrativo.obras", oculta:true, nome:"Editar etapas e orçamentos dos projetos",
     desc:"Criar e alterar etapas, cotações, status e previsão dentro dos projetos (sem precisar editar o projeto inteiro)."},
    {id:"administrativo.servicos", grupo:"Projetos e manutenção", nome:"Serviços realizados", href:"administrativo/#servicos", icon:"check",
     desc:"As manutenções feitas mês a mês: problema, o que foi feito, prestador, material, mão de obra, nota fiscal, setor e o projeto a que pertence."},
    {id:"administrativo.notas", grupo:"Projetos e manutenção", nome:"Notas e materiais", href:"administrativo/#notas", icon:"note",
     desc:"Notas fiscais e recibos item a item, com o rateio de cada item entre serviços, setores e áreas (ex.: uma tinta usada em 4 salas), e a busca de preço por produto."},
    {id:"administrativo.aprovar", nome:"Aprovar projetos e etapas", oculta:true,
     desc:"Supervisão: aprova projetos e etapas orçadas, define o teto de gastos do ano e recebe o aviso quando algo fica pronto para aprovar."},
    {id:"administrativo.mural", nome:"Publicar avisos do setor no mural", oculta:true, desc:"Supervisor do setor: publica avisos, enquetes e pedidos de confirmação de leitura no mural do Início, só para quem é do setor."},
    {id:"administrativo.manual", ajuda:true, nome:"Manual e dúvidas", grupo:"Ajuda", href:"ajuda/#administrativo", icon:"book",
     desc:"Como usar cada página do setor: mapa, passo a passo com imagens e perguntas frequentes, com busca."}
  ]},
  {id:"dp", nome:"Departamento Pessoal", desc:"Avaliação de desempenho 180°: ciclos, acompanhamento, calibração, 9-Box e PDI. Os dados reais só abrem para o DP e a Diretoria; os outros veem uma demonstração fictícia.", paginas:[
    {id:"dp.avaliacao", grupo:"Avaliação de desempenho", nome:"Painel do ciclo", href:"dp/#painel", icon:"chart",
     desc:"Quem já fez a autoavaliação, quem o líder já avaliou, prazos de cada fase, filtro por líder e lembrete aos pendentes."},
    {id:"dp.resultado", grupo:"Avaliação de desempenho", nome:"Resultado e 9-Box", href:"dp/#resultado", icon:"grid",
     desc:"Colaborador contra líder, competência por competência, e a matriz de desempenho e potencial."},
    {id:"dp.calibracao", grupo:"Avaliação de desempenho", nome:"Calibração", href:"dp/#calibracao", icon:"target",
     desc:"Ajuste das notas e do potencial entre áreas e liberação da devolutiva para cada pessoa."},
    {id:"dp.pdi", grupo:"Avaliação de desempenho", nome:"PDI", href:"dp/#pdi", icon:"stairs",
     desc:"Plano de desenvolvimento individual: ações, prazos, responsáveis e andamento."},
    {id:"dp.fichas", grupo:"Profissionais", nome:"Fichas e holerites", href:"dp/#fichas", icon:"users",
     desc:"Contrato, linha do tempo, férias e holerites de cada profissional, com assinatura. Só o DP e a Diretoria abrem as fichas."},
    {id:"dp.chamados", grupo:"Atendimento", nome:"Chamados do DP", href:"chamados/?area=dp", icon:"chat",
     desc:"Pedidos da equipe ao Departamento Pessoal (férias, ponto, holerite, benefícios, documentos), com prazo por urgência. Só quem abriu, o DP e a Diretoria veem."},
    {id:"dp.ciclos", grupo:"Configuração", nome:"Ciclos e participantes", href:"dp/#ciclos", icon:"cal",
     desc:"Criar, abrir e encerrar ciclos, definir as datas de cada fase e quem participa."},
    {id:"dp.acesso", grupo:"Configuração", nome:"Quem acessa", href:"dp/#acesso", icon:"shield",
     desc:"Quem é do Departamento Pessoal e o que cada pessoa vê da avaliação."},
    {id:"dp.previa", grupo:"Configuração", nome:"Prévia das telas", href:"dp/#previa", icon:"user",
     desc:"Como o colaborador e o líder veem a avaliação na Minha área, com pessoas fictícias."},
    {id:"dp.mural", nome:"Publicar avisos do setor no mural", oculta:true, desc:"Supervisor do setor: publica avisos, enquetes e pedidos de confirmação de leitura no mural do Início, só para quem é do setor."},
    {id:"dp.manual", ajuda:true, nome:"Manual e dúvidas", grupo:"Ajuda", href:"ajuda/#dp", icon:"book",
     desc:"Como usar cada página do setor: mapa, passo a passo com imagens e perguntas frequentes, com busca."}
  ]},
  {id:"integracoes", nome:"Integrações", desc:"Como os sistemas conversam: fluxos do n8n, origens, destinos, erros e pendências.", paginas:[
    {id:"integracoes.mapa", nome:"Mapa de integrações", href:"integracoes/", icon:"integracoes",
     desc:"Sistemas ligados ao n8n, fluxos ativos e em preparação, e os erros e pendências das automações."},
    {id:"integracoes.saude", nome:"Saúde dos sistemas", href:"integracoes/#saude", icon:"gauge",
     desc:"Estabilidade do CORA, Supabase, n8n e Moodle, uso do banco de dados, dados das automações e segurança das informações."},
    {id:"integracoes.mapeamento", nome:"Mapeamento do CORA", href:"integracoes/#mapeamento", icon:"grid",
     desc:"Cada produto com os nomes, turmas e códigos dele no Pipedrive, Moodle, Sophia, Omie, Hotmart, bot, RD e e-mails."},
    {id:"integracoes.mapeamento_editar", de:"integracoes.mapeamento", nome:"Editar o mapeamento", oculta:true, desc:"Criar, alterar, desativar e reativar linhas do mapeamento das integrações (vale depois que a fonte passa da planilha para o Cora Wainer)."},
    {id:"integracoes.mapeamento_moodle", de:"integracoes.mapeamento", nome:"Preencher o Moodle no mapeamento", oculta:true, desc:"Para quem cuida do Moodle: em cada produto do mapeamento, preencher só os cursos (salas) e as coortes do Moodle, sem mexer no resto."},
    {id:"integracoes.projetos", nome:"Projetos", href:"integracoes/#projetos", icon:"chart",
     desc:"Carteira de projetos da Wainer: andamento, fases, tarefas, prazos, atrasos e carga da equipe."},
    {id:"integracoes.projetos_editar", de:"integracoes.projetos", nome:"Editar projetos", oculta:true, desc:"Criar e alterar projetos, fases, tarefas e pessoas, e marcar tarefas como concluídas."},
    {id:"integracoes.relatorio_chamados", nome:"Relatório dos chamados", href:"integracoes/#chamados", icon:"activity",
     desc:"Desempenho dos chamados de Sistemas: quantos chegam e são concluídos, dentro do prazo ou não, por tipo, sistema, setor e responsável."},
    {id:"integracoes.chamados", nome:"Gerir chamados", oculta:true, desc:"Ver os chamados de todo mundo no kanban, mudar status, prioridade e responsável, e responder."},
    {id:"integracoes.mural", nome:"Publicar avisos do setor no mural", oculta:true, desc:"Supervisor do setor: publica avisos, enquetes e pedidos de confirmação de leitura no mural do Início, só para quem é do setor."},
    {id:"integracoes.manual", ajuda:true, nome:"Manual e dúvidas", href:"ajuda/#integracoes", icon:"book",
     desc:"Como usar cada página do setor: mapa, passo a passo com imagens e perguntas frequentes, com busca."}
  ]}
];
const CONFIG_PERM = {id:"config", nome:"Configurações gerais", desc:"Criar usuários, grupos e definir permissões."};
const BASE_PERM = {id:"relatorios.base_completa", nome:"Exportar a base completa", desc:"Pesquisar e exportar: baixar numa planilha todos os alunos, matrículas, contratos, títulos, pagamentos e renegociações, com todas as colunas."};
const ARQ_PERM = {id:"arquivos.equipe", nome:"Meus arquivos: ver as pastas da equipe", desc:"Supervisor: além da própria pasta e da comum do setor, vê no drive as pastas de cada pessoa do seu setor."};

/* páginas da Diretoria abrem os mesmos painéis de outros setores (a mesma regra está em portal_permissoes no Supabase) */
const ALIAS = {"comercial.vendas": "diretoria.vendas", "educacional.academico": "diretoria.academico"};
/* páginas do bot que o Marketing também vê; a gestão comercial (comercial.leads) vê todas */
const IMPLICA = {"educacional.solicitacoes": "educacional.novos", "comercial.bot_leads": "comercial.leads", "comercial.equipe_bot": "comercial.leads", "financeiro.caixa": "financeiro.caixa_bpo"};
/* permissões por tela: cada página do menu tem a sua (o id); cada submenu é "pagina#aba"; quem tem a página vê todas as abas.
   Os dados que cada tela precisa (ex.: as telas da gestão comercial leem comercial.leads) são liberados no Supabase (portal_perm_dados). */
const RESTRITAS = new Set(SETORES.flatMap(s => s.paginas.filter(p => p.restrita).map(p => p.id)));
const chaveAba = href => { const h = String(href || ""); const i = h.indexOf("#"); return i < 0 ? "" : decodeURIComponent(h.slice(i + 1)); };
function abasDe(p){ p = typeof p === "string" ? paginaPorId(p) : p; if(!p) return []; if(p.abas) return p.abas; if(p.subs) return p.subs.map(([n, h]) => [chaveAba(h), n]); return []; }
function temPagina(perms, p){ p = typeof p === "string" ? paginaPorId(p) : p; return !!p && tem(perms, p.id); }
function temAba(perms, p, aba){ p = typeof p === "string" ? paginaPorId(p) : p; if(!p) return true; if(temPagina(perms, p)) return true; return (perms || []).includes(p.id + "#" + aba); }
function temAlgo(perms, p){ p = typeof p === "string" ? paginaPorId(p) : p; if(!p) return false; return temPagina(perms, p) || (perms || []).some(x => x.startsWith(p.id + "#")); }
function tem(perms, key){
  perms = perms || [];
  if(RESTRITAS.has(key)) return perms.includes(key);
  if(IMPLICA[key] && perms.includes(IMPLICA[key])) return true;
  if(ALIAS[key] && (perms.includes(ALIAS[key]) || perms.includes("diretoria"))) return true;
  if(perms.includes("*") || perms.includes(key)) return true;
  const setor = key.split(".")[0];
  if(perms.includes(setor)) return true;
  if(!key.includes(".")) return perms.some(p => p.startsWith(key + "."));
  return false;
}
/* só aparece o setor que tem alguma página para a pessoa (quem só publica avisos de um setor não ganha um setor vazio no menu) */
function setoresVisiveis(perms){ return SETORES.filter(s => tem(perms, s.id) && paginasTodas(perms, s).length); }
/* página com "topo": fica no alto do menu, fora dos setores (a permissão continua listada no setor dela em Configurações) */
function paginasTodas(perms, setor){
  const outras = setor.paginas.filter(p => !p.oculta && !p.topo && !p.ajuda && !p.geral && temAlgo(perms, p));
  // "Manual e dúvidas" vem junto com qualquer tela; "Pesquisar e exportar" só para quem tem a permissão dele (ou o setor inteiro)
  return setor.paginas.filter(p => !p.oculta && !p.topo && (p.ajuda ? outras.some(x => x.href) : p.geral ? temPagina(perms, p) && outras.some(x => x.href) : temAlgo(perms, p)));
}
/* setores com mais de uma visão (Clínica: Psicólogo e Equipe). Quem tem as duas escolhe; a escolha fica guardada neste aparelho. */
function visoesDe(perms, setor){ if(!setor.visoes) return []; const t = paginasTodas(perms, setor); return setor.visoes.filter(v => t.some(p => p.visao === v[0])); }
function visaoAtual(perms, setor){
  const vs = visoesDe(perms, setor); if(!vs.length) return null; if(vs.length === 1) return vs[0][0];
  let v = null; try{ v = localStorage.getItem("portal_visao_" + setor.id); }catch(_){}
  if(vs.some(x => x[0] === v)) return v;
  return perms.includes(setor.paginas.find(p => p.visao === vs[0][0]).id) ? vs[0][0] : vs[vs.length - 1][0];
}
function visaoMudar(setorId, v){ try{ localStorage.setItem("portal_visao_" + setorId, v); }catch(_){} }
function paginasVisiveis(perms, setor){ const t = paginasTodas(perms, setor), v = visaoAtual(perms, setor); return v ? t.filter(p => !p.visao || p.visao === v) : t; }
function visaoSeletorHtml(perms, setor, base){
  const vs = visoesDe(perms, setor); if(vs.length < 2) return '';
  const v = visaoAtual(perms, setor);
  return '<div class="visao-sel" role="group" aria-label="Visão">' + vs.map(([k, n, i]) => '<button type="button" data-portal-visao="' + k + '" data-setor="' + esc(setor.id) + '" data-base="' + esc(base || "") + '" aria-pressed="' + (k === v) + '">' + icon(i) + esc(n) + '</button>').join("") + '</div>';
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-portal-visao]"); if(!b) return;
  const s = SETORES.find(x => x.id === b.dataset.setor); if(!s) return;
  visaoMudar(s.id, b.dataset.portalVisao);
  if(b.dataset.ficar){ window.dispatchEvent(new CustomEvent("portal-visao", {detail: {setor: s.id, visao: b.dataset.portalVisao}})); return; }
  let perms = []; try{ perms = (SHELL && SHELL.eu && SHELL.eu.permissoes) || []; }catch(_){}
  const p = s.paginas.find(x => x.visao === b.dataset.portalVisao && (!perms.length || temAlgo(perms, x)));
  if(p) location.href = (b.dataset.base || "") + p.href;
});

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
  if(data && data.trocar_senha) setTimeout(() => trocarSenhaObrigatoria(data), 0);
  return data;
}
/* Primeiro acesso: quem entrou com senha provisória precisa criar a própria senha antes de usar o CORA Wainer. */
async function sairParaLogin(){ try{ await sb.auth.signOut({scope: "local"}); }catch(_){} try{ Object.keys(localStorage).filter(k => /^sb-.*-auth-token/.test(k)).forEach(k => localStorage.removeItem(k)); }catch(_){} location.href = new URL("./", document.querySelector('script[src*="portal.js"]').src).href; }
async function trocarSenhaObrigatoria(u){
  if(document.getElementById("pt-senha")) return;
  // sessão já encerrada no servidor (ex.: um novo acesso foi enviado depois deste login): volta direto para o login
  try{ const {error: eSess} = await sb.auth.getUser(); if(eSess){ await sairParaLogin(); return; } }catch(_){}
  const st = document.createElement("style");
  st.textContent = "#pt-senha{position:fixed;inset:0;z-index:10000;background:rgba(7,63,62,.72);display:grid;place-items:center;padding:16px;font-family:inherit}"
    + "#pt-senha .c{background:var(--surface,#fffdf8);color:var(--ink,#073f3e);border-radius:20px;max-width:430px;width:100%;padding:26px;box-shadow:0 30px 80px rgba(0,0,0,.35)}"
    + "#pt-senha h2{margin:0 0 6px;font-size:22px}#pt-senha p{margin:0 0 14px;color:var(--muted,#4f6b66);font-size:14.5px;line-height:1.5}"
    + "#pt-senha label{display:flex;flex-direction:column;gap:5px;font-weight:700;font-size:14px;margin-bottom:12px}"
    + "#pt-senha input{border:1px solid var(--line-strong,#cfc5b2);background:var(--surface,#fff);color:inherit;border-radius:12px;padding:11px 12px;font:inherit;font-size:16px}"
    + "#pt-senha .r{font-size:13px;font-weight:700;min-height:18px;margin:0 0 10px}#pt-senha .r.e{color:var(--rose,#b5523f)}"
    + "#pt-senha button{width:100%;border:0;border-radius:12px;padding:13px;font:inherit;font-weight:800;font-size:15.5px;background:var(--accent,#21776a);color:#fff;cursor:pointer}"
    + "#pt-senha .ok{display:flex;gap:6px;flex-wrap:wrap;margin:-4px 0 12px}#pt-senha .ok span{font-size:12px;font-weight:700;padding:3px 8px;border-radius:999px;background:var(--grey-soft,#ece6da);color:var(--muted,#4f6b66)}#pt-senha .ok span.v{background:var(--teal-soft,#e6f3da);color:var(--teal,#3f7f2a)}";
  document.head.appendChild(st);
  const d = document.createElement("div"); d.id = "pt-senha"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true");
  d.innerHTML = '<form class="c" novalidate><h2>Boas-vindas, ' + esc(primeiroNome(u)) + '! 💚</h2><p>Antes de começar, crie a <b>sua própria senha</b>. A senha que veio no e-mail era só provisória.</p>'
    + '<label>Nova senha<input type="password" name="s1" autocomplete="new-password" required minlength="8"></label>'
    + '<div class="ok"><span data-r="8">8 ou mais caracteres</span><span data-r="n">um número</span><span data-r="l">uma letra</span></div>'
    + '<label>Repita a nova senha<input type="password" name="s2" autocomplete="new-password" required></label>'
    + '<div class="r" aria-live="polite"></div><button type="submit">Salvar e entrar no CORA Wainer</button><p style="margin:12px 0 0;text-align:center;font-size:13px"><a href="#" data-pt-sair-senha style="color:inherit;font-weight:700">Sair e entrar com outra senha</a></p></form>';
  document.body.appendChild(d);
  const f = d.querySelector("form"), msg = d.querySelector(".r");
  d.querySelector("[data-pt-sair-senha]").onclick = ev => { ev.preventDefault(); sairParaLogin(); };
  const regras = v => ({"8": v.length >= 8, n: /\d/.test(v), l: /[a-zA-ZÀ-ÿ]/.test(v)});
  f.s1.oninput = () => { const r = regras(f.s1.value); d.querySelectorAll("[data-r]").forEach(x => x.classList.toggle("v", r[x.dataset.r])); };
  setTimeout(() => f.s1.focus(), 50);
  f.onsubmit = async e => {
    e.preventDefault(); msg.className = "r"; msg.textContent = "";
    const s1 = f.s1.value, s2 = f.s2.value, r = regras(s1);
    if(!(r["8"] && r.n && r.l)){ msg.className = "r e"; msg.textContent = "A senha precisa ter 8 ou mais caracteres, com letras e números."; return; }
    if(s1 !== s2){ msg.className = "r e"; msg.textContent = "As duas senhas estão diferentes."; return; }
    if(/^wainer-/i.test(s1)){ msg.className = "r e"; msg.textContent = "Escolha uma senha diferente da provisória."; return; }
    const b = f.querySelector("button"); b.disabled = true; b.textContent = "Salvando…";
    const {error} = await sb.auth.updateUser({password: s1});
    // sessão encerrada (ex.: a senha provisória foi reenviada depois deste login): entra de novo com a senha do e-mail
    if(error && /session/i.test(error.message || "") ){ msg.className = "r e"; msg.textContent = "Sua sessão foi encerrada porque um novo acesso foi enviado. Entre de novo com a senha provisória do último e-mail."; b.textContent = "Entrar de novo"; b.disabled = false; f.onsubmit = ev => { ev.preventDefault(); sairParaLogin(); }; return; }
    if(error){ b.disabled = false; b.textContent = "Salvar e entrar no CORA Wainer"; msg.className = "r e"; msg.textContent = /same|different/i.test(error.message) ? "Escolha uma senha diferente da provisória." : "Não salvou: " + error.message; return; }
    await sb.rpc("portal_senha_trocada");
    msg.textContent = "Senha criada! Abrindo o CORA Wainer…";
    setTimeout(() => { d.remove(); st.remove(); }, 600);
  };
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
/* ---------- troca de perfil (só o responsável pelos sistemas ↔ conta dos Sistemas) ----------
   eu.perfis vem de portal_perfis_troca(): vazio para todo mundo, menos para a pessoa definida em
   Configurações gerais › Usuários › Responsável pelos sistemas (e para a conta dos Sistemas, que volta para ela).
   A Edge Function portal-perfil confere de novo e devolve a sessão do outro perfil. */
const TROCA_CSS = `.pt-troca{display:flex;align-items:center;gap:9px;width:100%;margin:6px 0 2px;padding:7px 10px;border-radius:12px;border:1px dashed rgba(255,255,255,.28);background:none;color:inherit;font:inherit;font-size:13px;cursor:pointer;text-align:left;opacity:.92}
.pt-troca:hover{opacity:1;border-style:solid;background:rgba(255,255,255,.06)}
.pt-troca .pt-tr-av{flex:none;display:grid}.pt-troca .pt-tr-av>*{width:26px!important;height:26px!important;font-size:10px!important}
.pt-troca .pt-tr-t{flex:1;min-width:0;line-height:1.25}.pt-troca .pt-tr-t small{display:block;font-size:11px;opacity:.7}.pt-troca .pt-tr-t b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px}
.pt-troca svg.pt-tr-ic{width:16px;height:16px;flex:none;opacity:.8}
.pt-troca[disabled]{opacity:.55;cursor:progress}`;
function trocaCss(){ if(document.getElementById("pt-troca-css")) return; const st = document.createElement("style"); st.id = "pt-troca-css"; st.textContent = TROCA_CSS; document.head.appendChild(st); }
function perfisTroca(eu){ return (eu && Array.isArray(eu.perfis)) ? eu.perfis : []; }
function trocaPerfilHtml(eu){
  const l = perfisTroca(eu); if(!l.length) return "";
  trocaCss();
  return l.map(p => '<button type="button" class="pt-troca" data-pt-troca="' + esc(p.email) + '" title="Entrar como ' + esc(p.nome) + ' sem digitar senha">'
    + '<span class="pt-tr-av">' + avatar(p, 26) + '</span><span class="pt-tr-t"><small>Trocar de perfil</small><b>' + esc(p.nome) + '</b></span>'
    + '<svg class="pt-tr-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/></svg></button>').join("");
}
async function trocarPerfil(email){
  document.querySelectorAll("[data-pt-troca]").forEach(b => { b.disabled = true; const t = b.querySelector(".pt-tr-t small"); if(t) t.textContent = "Trocando…"; });
  try{
    const {data, error} = await sb.functions.invoke("portal-perfil", {body: {email}});
    if(error){ let msg = error.message; try{ const j = await error.context.json(); if(j && j.erro) msg = j.erro; }catch(_){} throw new Error(msg); }
    if(!data || data.erro || !data.access_token) throw new Error((data && data.erro) || "Não foi possível trocar de perfil.");
    try{ await sb.auth.signOut({scope: "local"}); }catch(_){}
    const {error: eS} = await sb.auth.setSession({access_token: data.access_token, refresh_token: data.refresh_token});
    if(eS) throw eS;
    try{ sessionStorage.setItem("pt_troca_ok", email); }catch(_){}
    location.href = new URL("./", document.querySelector('script[src*="portal.js"]').src).href;
  }catch(e){
    alert("Não deu para trocar de perfil: " + (e.message || e));
    document.querySelectorAll("[data-pt-troca]").forEach(b => { b.disabled = false; const t = b.querySelector(".pt-tr-t small"); if(t) t.textContent = "Trocar de perfil"; });
  }
}
document.addEventListener("click", e => { const b = e.target.closest("[data-pt-troca]"); if(!b || b.disabled) return; e.preventDefault(); e.stopPropagation(); trocarPerfil(b.dataset.ptTroca); }, true);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function primeiroNome(u){
  const n = (u && u.nome) || ((u && u.email) || "").split("@")[0].split(".")[0];
  return n ? n.split(" ")[0].charAt(0).toUpperCase() + n.split(" ")[0].slice(1) : "equipe";
}

/* setor de trabalho da pessoa (diferente das permissões) */
const SETORES_PESSOA = [["financeiro","Financeiro"],["comercial","Comercial"],["marketing","Marketing"],["educacional","Educacional"],["administrativo","Administrativo"],["dp","Departamento Pessoal"],["integracoes","Integrações e sistemas"],["diretoria","Diretoria"],["clinica","Clínica"]];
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
/* setores em sanfona: o setor da tela atual vem aberto; os outros abrem ali mesmo, sem carregar outra página.
   Quais ficaram abertos é guardado neste aparelho (portal_menu_abertos). */
const ACC_K = "portal_menu_abertos";
function accAbertos(){ try{ return JSON.parse(localStorage.getItem(ACC_K) || "[]") || []; }catch(_){ return []; } }
/* abrir um setor fecha os outros que estiverem abertos (inclusive o da tela atual) */
document.addEventListener("toggle", e => {
  const d = e.target; if(!(d && d.matches && d.matches("details.pt-acc"))) return;
  if(d.open) document.querySelectorAll("details.pt-acc[open]").forEach(x => { if(x !== d) x.open = false; });
  if(d.classList.contains("atual")) return;
  let l = accAbertos().filter(x => x.startsWith("pg:")); if(d.open) l.push(d.dataset.acc);
  try{ localStorage.setItem(ACC_K, JSON.stringify(l)); }catch(_){}
}, true);
/* o estilo vai junto do menu, porque nem toda página carrega shell.css */
const ACC_CSS = '.nav a[aria-current="page"],.nav button.grp[aria-current="page"]{background:none!important;color:var(--hi)!important;font-weight:800;box-shadow:none!important} .nav a[aria-current="page"]:hover{background:rgba(255,255,255,.09)!important} .pag-l{display:flex;align-items:center;gap:2px} .pag-l > a{flex:1;min-width:0;width:auto!important} details.pt-acc .acc-c .pag-l > a{font-size:14px;padding:8px 10px} .pag-seta{flex:none;display:grid;place-items:center;width:28px;height:28px;margin-left:2px;border:0;border-radius:8px;background:none;color:#fff;cursor:pointer;padding:0} .pag-seta:hover{background:rgba(255,255,255,.1);color:#fff} .pag-seta svg{width:15px;height:15px;stroke-width:2.6;transition:transform .15s} .pag-seta[aria-expanded="true"] svg{transform:rotate(90deg)} .pag-l + .sub[hidden]{display:none!important} details.pt-acc .acc-c .sub{margin-left:14px} details.pt-acc .acc-c a{width:auto} details.pt-acc{margin:1px 0} details.pt-acc > summary{list-style:none;display:flex;align-items:center;gap:11px;padding:9px 10px;border-radius:11px;color:rgba(255,255,255,.86);font-weight:600;font-size:14.5px;cursor:pointer;user-select:none;margin:0;font-family:inherit} details.pt-acc > summary::-webkit-details-marker{display:none} details.pt-acc > summary:hover{background:rgba(255,255,255,.09);color:#fff} details.pt-acc > summary:focus-visible{outline:2px solid var(--hi);outline-offset:1px} details.pt-acc > summary svg{width:18px;height:18px;flex:none} details.pt-acc > summary .acc-n{flex:1;min-width:0} details.pt-acc > summary .acc-seta{width:15px;height:15px;opacity:.6;transition:transform .15s} details.pt-acc[open] > summary .acc-seta{transform:rotate(90deg)} details.pt-acc.atual > summary{margin:0;color:#fff;font-family:var(--display);font-weight:700;font-size:15.5px} details.pt-acc.atual > summary > svg:first-child{color:var(--hi)} details.pt-acc > .acc-c{margin:2px 0 8px 19px;padding-left:8px;border-left:1px solid rgba(255,255,255,.15)} details.pt-acc > .acc-c > a{font-size:14px;padding:8px 10px} details.pt-acc .acc-c a.acc-geral{font-size:12.5px;opacity:.75;padding:6px 10px} details.pt-acc .acc-c a.acc-geral svg{width:14px;height:14px} details.pt-acc .visao-sel{margin:4px 0 6px} details.pt-acc .acc-c .sub{margin-left:14px} details.pt-acc .acc-c a{width:auto} @media (prefers-reduced-motion:reduce){ details.pt-acc > summary .acc-seta{transition:none} }';
function accCss(){ if(document.getElementById("pt-acc-css")) return; const st = document.createElement("style"); st.id = "pt-acc-css"; st.textContent = ACC_CSS; document.head.appendChild(st); }
/* submenus das páginas: cada página, ao abrir, guarda os itens dela neste aparelho (portal_menu_subs);
   assim o menu mostra a setinha da página e os itens sem precisar abrir a página de novo */
const SUBS_K = "portal_menu_subs";
function subsTodos(){ try{ return JSON.parse(localStorage.getItem(SUBS_K) || "{}") || {}; }catch(_){ return {}; } }
function menuSubs(mapa){ // {idDaPagina: [{nome, grupo, href}]} com href relativo à página atual
  const t = subsTodos(); let mudou = false;
  Object.entries(mapa || {}).forEach(([id, l]) => {
    const v = (l || []).map(x => { let h = x.href; try{ const u = new URL(x.href, location.href); h = u.pathname + u.search + u.hash; }catch(_){} return {nome: x.nome, grupo: x.grupo || "", href: h}; });
    if(JSON.stringify(t[id] || null) !== JSON.stringify(v)){ t[id] = v; mudou = true; }
  });
  if(mudou) try{ localStorage.setItem(SUBS_K, JSON.stringify(t)); }catch(_){}
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-pag-sub]"); if(!b) return;
  e.preventDefault(); e.stopPropagation();
  const sub = b.parentElement.nextElementSibling; if(!sub) return;
  const abrir = sub.hidden; sub.hidden = !abrir; b.setAttribute("aria-expanded", abrir);
  if(b.dataset.atual) return;
  const k = "pg:" + b.dataset.pagSub; let l = accAbertos().filter(x => x !== k); if(abrir) l.push(k);
  try{ localStorage.setItem(ACC_K, JSON.stringify(l)); }catch(_){}
});
/* submenus fixos do catálogo (página com "subs": [[nome, href, grupo]], href a partir da raiz do CORA Wainer).
   Usado pelo menu e pelas próprias telas (vendas/, marketing/?modulo=comercial) para montar o submenu da página. */
function paginaPorId(id){ for(const s of SETORES){ const p = s.paginas.find(x => x.id === id); if(p) return p; } return null; }
function paginaDoSub(href){ for(const s of SETORES) for(const p of s.paginas) if(p.subs && p.subs.some(x => x[1] === href)) return p.id; return null; }
function subsDe(id, base, hrefAtual){ const p = paginaPorId(id); return ((p && p.subs) || []).map(([nome, href, grupo]) => ({nome, grupo: grupo || "", href: (base || "") + href, atual: href === hrefAtual})); }
const ACC_SETA = '<svg class="acc-seta" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
function setorAccHtml(s, o, perms, base, subHtml){
  const atual = s.id === o.setor, pags = paginasVisiveis(perms, s);
  let gp = null;
  const subs = subsTodos(), abertos = accAbertos();
  const subLinks = l => { let g = null; return l.map(x => { let t = ''; if(x.grupo && x.grupo !== g){ g = x.grupo; t = '<div class="sub-t">' + esc(g) + '</div>'; } return t + '<a href="' + esc(x.href) + '">' + esc(x.nome) + '</a>'; }).join(""); };
  const itens = pags.map(p => {
    const at = atual && p.id === o.pagina; let t = '';
    if(p.grupo && p.grupo !== gp && pags.some(x => x.grupo && x.grupo !== p.grupo)){ gp = p.grupo; t = '<div class="nav-t pag-t">' + esc(p.grupo) + '</div>'; }
    const link = '<a href="' + (p.externo ? esc(p.href) + '" target="_blank" rel="noopener' : base + hrefPermitido(perms, p)) + '"' + (at ? ' aria-current="page"' : '') + '>' + icon(p.icon || "chart") + esc(p.nome) + '</a>';
    const subAt = at && subHtml ? subHtml() : '';
    if(subAt) return t + '<div class="pag-l">' + link + '<button type="button" class="pag-seta" data-pag-sub="' + esc(p.id) + '" data-atual="1" aria-expanded="true" title="Mostrar ou esconder os itens desta tela">' + ACC_SETA + '</button></div>' + subAt;
    const l = !p.externo && ((p.subs ? subsDe(p.id, base) : subs[p.id]) || []).filter(x => temAba(perms, p, chaveAba(x.href)));
    if(l && l.length > 1){ const ab = abertos.includes("pg:" + p.id); return t + '<div class="pag-l">' + link + '<button type="button" class="pag-seta" data-pag-sub="' + esc(p.id) + '" aria-expanded="' + ab + '" title="Mostrar ou esconder os itens desta tela">' + ACC_SETA + '</button></div><div class="sub"' + (ab ? '' : ' hidden') + '>' + subLinks(l) + '</div>'; }
    return t + link;
  }).join("") || '<span class="vazio" style="padding:8px 10px;color:rgba(255,255,255,.6)">Ainda não há páginas neste setor.</span>';
  const ferr = '<div class="ferr-nav" data-ferr-setor="' + esc(s.id) + '" data-ferr-base="' + esc(base) + '" data-ferr-edita="' + (["*", s.id, "config"].some(k => perms.includes(k)) ? 1 : 0) + '"></div>';
  // só um setor aberto: o da tela atual; fora de um setor, o último que a pessoa abriu
  const aberto = atual || (accAbertos().includes(s.id) && !(o.setor && setoresVisiveis(perms).some(x => x.id === o.setor)));
  return '<details class="pt-acc' + (atual ? ' atual' : '') + '" data-acc="' + esc(s.id) + '"' + (aberto ? ' open' : '') + '><summary' + (atual ? ' class="setor-t"' : '') + '>' + icon(s.id) + '<span class="acc-n">' + esc(s.nome) + '</span>' + ACC_SETA + '</summary><div class="acc-c">'
    + visaoSeletorHtml(perms, s, base) + itens + ferr
    + '<a class="acc-geral" href="' + base + '#' + esc(s.id) + '">' + icon("grid") + 'Página do setor</a></div></details>';
}
/* todos os setores que a pessoa vê, em sanfona (o menu do Financeiro também usa: sem = setor que já tem menu próprio) */
function setoresAccHtml(o){
  o = o || {}; const base = o.base || "", perms = (o.eu && o.eu.ativo && o.eu.permissoes) || o.perms || [];
  accCss(); setTimeout(ferrPintarNav, 0);
  return setoresVisiveis(perms).filter(s => s.id !== o.sem).map(s => setorAccHtml(s, o, perms, base, o.subHtml)).join("");
}
const SUP_TELAS = [["supervisor", "gauge", "Visão geral"], ["equipe", "chat", "Feedbacks da equipe"], ["avaliar", "target", "Avaliação de desempenho"], ["sup-tarefas", "check", "Tarefas da equipe"], ["sup-produtividade", "chart", "Produtividade da equipe"], ["sup-indicadores", "grid", "Indicadores do setor"]];
const souSupervisor = u => !!(u && u.ativo && (u.supervisor || u.grupo === "sistemas" || u.email === "sistemas@wainerpsicologia.com.br"));
function navSetorHtml(o){
  const base = o.base || "", perms = (o.eu && o.eu.ativo && o.eu.permissoes) || [];
  if(o.pagina && o.sub && o.sub.length && paginaPorId(o.pagina)) o = Object.assign({}, o, {sub: o.sub.filter(x => temAba(perms, o.pagina, chaveAba(x.href)))});
  const subHtml = it => { if(o.subPainel) return '<div class="sub psb-sub" data-sub-painel></div>'; /* Financeiro: o menu do painel (Caixa, Contas a receber) entra aqui */ if(!(o.sub && o.sub.length)) return ''; let g = null; return '<div class="sub">' + o.sub.map(x => { let t = ''; if(x.grupo && x.grupo !== g){ g = x.grupo; t = '<div class="sub-t">' + esc(g) + '</div>'; } return t + '<a href="' + esc(x.href) + '"' + (x.atual ? ' aria-current="page"' : '') + '>' + (x.svg || (x.ic ? icon(x.ic) : '')) + esc(x.nome) + '</a>'; }).join("") + '</div>'; };
  // Início, Minha área, Acompanhamento das solicitações (quem tem a permissão), Meus arquivos e Chamados ficam sempre no topo do menu, em qualquer tela
  const ativo = !!(o.eu && o.eu.ativo);
  let minhaSub = '';
  if(o.setor === "minha"){ // Minha área: itens da própria pessoa, logo abaixo do link
    const mi = o.minha || {}, item = (k, ic, nome) => '<a href="' + base + 'minha/#' + k + '"' + (o.pagina === "minha." + k ? ' aria-current="page"' : '') + '>' + icon(ic) + esc(nome) + '</a>';
    minhaSub = '<div class="sub">' + (mi.perfil ? item("perfil", "user", "Meu perfil") : '') + item("tarefas", "check", "Minhas tarefas") + item("agenda", "cal", "Minha agenda") + item("projetos", "grid", "Meus projetos") + item("produtividade", "chart", "Produtividade") + (mi.feedbacks ? item("feedbacks", "chat", "Meus feedbacks") : '') + (mi.feedbacks || mi.avaliacao ? item("avaliacao", "award", "Minha avaliação") : '') + '</div>';
  }
  // Área do supervisor: só para quem está em portal_supervisores (e o perfil de teste dos Sistemas); telas em minha/supervisor.js
  const ehSup = ativo && souSupervisor(o.eu); let supSub = '';
  if(ehSup && o.setor === "supervisor") supSub = '<div class="sub">' + SUP_TELAS.map(([k, ic, nome]) => '<a href="' + base + 'minha/#' + k + '"' + (o.pagina === "supervisor." + k ? ' aria-current="page"' : '') + '>' + icon(ic) + esc(nome) + '</a>').join("") + '</div>';
  const supNav = ehSup ? '<a href="' + base + 'minha/#supervisor" data-pt-sup-nav' + (o.setor === "supervisor" ? ' aria-current="page"' : '') + '>' + icon("shield") + 'Área do supervisor</a>' + supSub : '';
  const topoNav = SETORES.flatMap(s => s.paginas).filter(p => p.topo && temAlgo(perms, p)).map(p => '<a href="' + base + p.href + '" data-pt-topo="' + p.id + '"' + (o.pagina === p.id ? ' aria-current="page"' : '') + '>' + icon(p.icon) + esc(p.nome) + '</a>').join("");
  const fixos = '<a href="' + (base || "./") + '"' + (o.inicioAtual ? ' aria-current="page"' : '') + '>' + icon("home") + 'Início</a>'
    + (ativo ? '<a href="' + base + 'minha/" data-pt-minha-nav' + (o.setor === "minha" ? ' aria-current="page"' : '') + '>' + icon("user") + 'Minha área</a>' + minhaSub + supNav + topoNav + '<a href="' + base + 'arquivos/" data-pt-arq-nav' + (o.pagina === "arquivos" ? ' aria-current="page"' : '') + '>' + icon("pasta") + 'Meus arquivos</a>'
      + '<a href="' + base + 'chamados/"' + (o.pagina === "chamados" ? ' aria-current="page"' : '') + '>' + icon("chat") + 'Chamados</a>' : '');
  if(o.pagina && o.sub && o.sub.length > 1 && !o.admin && !(paginaPorId(o.pagina) || {}).subs) menuSubs({[o.pagina]: o.sub});
  const lista = setoresAccHtml(Object.assign({}, o, {subHtml}));
  let h = fixos + (lista ? '<div class="nav-t">Setores</div>' + lista : '');
  if(o.admin) h += '<div class="nav-t">Administração</div><a href="' + base + 'config/" aria-current="page">' + icon("config") + esc(CONFIG_PERM.nome) + '</a>' + subHtml();
  else if(o.comAdmin && tem(perms, "config")) h += '<div class="nav-t">Administração</div><a href="' + base + 'config/">' + icon("config") + esc(CONFIG_PERM.nome) + '</a>';
  return h;
}
/* ---------- ferramentas de cada setor (portal_ferramentas) ---------- */
let FERRS = null;
function ferrLista(forcar){ if(!FERRS || forcar) FERRS = sb.from("portal_ferramentas").select("id,setor,nome,url,ordem").order("ordem").order("nome").then(r => r.data || [], () => []); return FERRS; }
const ferrHost = u => { try{ return new URL(u).hostname; }catch(_){ return ""; } };
const ferrIcone = (u, t) => '<img class="ferr-fav" src="https://www.google.com/s2/favicons?sz=64&domain=' + encodeURIComponent(ferrHost(u)) + '" alt="" width="' + (t || 18) + '" height="' + (t || 18) + '" loading="lazy" onerror="this.style.visibility=\'hidden\'">';
const FERR_CSS = '.ferr-nav{margin-top:2px}.ferr-nav .sub[hidden]{display:none!important}.ferr-nav .ferr-bt{display:flex;align-items:center;gap:11px;width:100%;padding:8px 10px;border:0;border-radius:11px;background:none;color:rgba(255,255,255,.86);font:inherit;font-weight:600;font-size:14px;text-align:left;cursor:pointer}.ferr-nav .ferr-bt:hover{background:rgba(255,255,255,.09);color:#fff}.ferr-nav .ferr-bt:focus-visible{outline:2px solid var(--hi,#9ed86b);outline-offset:1px}.ferr-nav .ferr-bt svg{width:18px;height:18px;flex:none}.ferr-nav .ferr-bt span{flex:1;min-width:0}.ferr-nav .ferr-bt .acc-seta{width:15px;height:15px;stroke-width:2.6;transition:transform .15s}.ferr-nav .ferr-bt[aria-expanded="true"] .acc-seta{transform:rotate(90deg)}.nav a.ferr-a{gap:10px}.nav .ferr-fav{width:18px;height:18px;border-radius:5px;background:#fff;padding:1px;box-sizing:border-box;flex:none}.nav .ferr-ext{width:13px!important;height:13px!important;margin-left:auto;opacity:.5}.nav a.ferr-ed{font-size:12.5px;opacity:.75;padding-top:6px;padding-bottom:6px}.nav a.ferr-ed svg{width:14px;height:14px}';
async function ferrPintarNav(){
  const caixas = document.querySelectorAll("[data-ferr-setor]"); if(!caixas.length) return;
  if(!document.getElementById("ferr-css")){ const st = document.createElement("style"); st.id = "ferr-css"; st.textContent = FERR_CSS; document.head.appendChild(st); }
  const l = await ferrLista();
  caixas.forEach(c => {
    const id = c.dataset.ferrSetor, its = l.filter(x => x.setor === id), ed = c.dataset.ferrEdita === "1";
    if(!its.length && !ed){ c.innerHTML = ""; return; }
    // abre e fecha como os itens das páginas (data-pag-sub); fechado até a pessoa abrir, e fica como ela deixou
    const ab = accAbertos().includes("pg:ferr:" + id);
    c.innerHTML = '<div class="pag-l"><button type="button" class="ferr-bt" data-pag-sub="ferr:' + esc(id) + '" aria-expanded="' + ab + '">' + icon("link") + '<span>Ferramentas</span>' + ACC_SETA + '</button></div><div class="sub"' + (ab ? '' : ' hidden') + '>' + its.map(x => '<a href="' + esc(x.url) + '" target="_blank" rel="noopener" class="ferr-a">' + ferrIcone(x.url) + '<span>' + esc(x.nome) + '</span><svg class="ferr-ext" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17L17 7M9 7h8v8"/></svg></a>').join("")
      + (ed ? '<a class="ferr-ed" href="' + esc(c.dataset.ferrBase || "./") + '#' + esc(id) + '/ferramentas">' + icon("edit") + (its.length ? 'Editar ferramentas' : 'Adicionar ferramentas') + '</a>' : '') + '</div>';
  });
}

/* barra do topo (celular): menu, marca e ferramentas. A mesma em todas as páginas. */
const MARCA_SVG = '<svg viewBox="10 70 940 415" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="44" stroke-linejoin="miter" stroke-miterlimit="10"><path d="M400 100H40L315 455L570 100H920L645 455Z"/><path d="M230 100L480 455L735 100"/></svg>';
function topoHtml(idMenu, base){ return '<button type="button" id="' + idMenu + '" aria-label="Abrir menu"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button><a class="tb-marca" href="' + (base || "./") + '" aria-label="Ir para o início">' + MARCA_SVG + '<b>CORA Wainer</b></a>'; }

/* ---------- Instalar o app (atalho no rodapé do menu lateral) ----------
   Android e computador com Chrome/Edge: abre a instalação do navegador direto (evento beforeinstallprompt).
   iPhone/iPad e navegadores sem instalação automática: mostra o passo a passo do aparelho. Some quando o CORA Wainer já está aberto como app. */
let PROMPT_APP = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); PROMPT_APP = e; });
window.addEventListener("appinstalled", () => { PROMPT_APP = null; document.querySelectorAll(".pt-instalar:not(.pt-tour)").forEach(x => x.remove()); });
const appAberto = () => (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
function plataforma(){
  const ua = navigator.userAgent || "";
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if(ios) return {so: "ios", safari: !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua)};
  if(/Android/i.test(ua)) return {so: "android", samsung: /SamsungBrowser/i.test(ua), firefox: /Firefox/i.test(ua)};
  return {so: "pc", edge: /Edg\//.test(ua), chrome: /Chrome\//.test(ua) && !/Edg\//.test(ua), safari: /Safari\//.test(ua) && !/Chrome|Chromium/.test(ua), firefox: /Firefox/i.test(ua), mac: /Mac/.test(ua)};
}
/* rodapé do menu lateral: Tour guiado da tela aberta (tour.js) e Instalar o app */
function instalarBotao(){ return '<button type="button" class="pt-instalar pt-tour" data-tour="tela" title="Mostra, com setas, onde fica cada coisa nesta tela">' + icon("book") + 'Tour guiado desta tela</button>' + (appAberto() ? "" : '<button type="button" class="pt-instalar" onclick="Portal.instalarApp()">' + icon("app") + 'Instalar o app</button>'); }
const SVG_COMP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
const SVG_MAIS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
const SVG_PONTOS = '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';
const SVG_TELA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4M12 8v5M9.5 10.5 12 13l2.5-2.5"/></svg>';
function passosApp(pl){
  const p = (ic, t) => '<li><span class="pi-ic">' + ic + '</span><span>' + t + '</span></li>';
  if(pl.so === "ios"){
    if(!pl.safari) return '<p class="pi-aviso">No iPhone, a instalação só funciona pelo <b>Safari</b>. Copie o endereço <b>cora.wainerpsicologia.com.br</b> e abra no Safari.</p><ol>' + p(SVG_COMP, 'No Safari, toque em <b>Compartilhar</b> (o quadrado com a seta para cima).') + p(SVG_MAIS, 'Role e toque em <b>Adicionar à Tela de Início</b>.') + p(icon("check"), 'Toque em <b>Adicionar</b>.') + '</ol>';
    return '<ol>' + p(SVG_COMP, 'Toque em <b>Compartilhar</b>, o quadrado com a seta para cima (na barra de baixo do Safari ou no alto, no iPad).') + p(SVG_MAIS, 'Role a lista e toque em <b>Adicionar à Tela de Início</b>.') + p(icon("check"), 'Confirme em <b>Adicionar</b>. O ícone do Grupo Wainer aparece na tela inicial.') + '</ol><p class="pi-dica">Para receber notificações no iPhone, abra o CORA Wainer pelo ícone instalado e ative as notificações no sino.</p>';
  }
  if(pl.so === "android"){
    if(pl.samsung) return '<ol>' + p(SVG_PONTOS, 'Toque no menu <b>☰</b> na barra de baixo do navegador Samsung.') + p(SVG_MAIS, 'Toque em <b>Adicionar página a</b> › <b>Tela de início</b>.') + p(icon("check"), 'Confirme em <b>Adicionar</b>.') + '</ol>';
    return '<ol>' + p(SVG_PONTOS, 'Toque nos <b>três pontinhos ⋮</b> no canto de cima do Chrome.') + p(SVG_MAIS, 'Toque em <b>Instalar app</b> (ou <b>Adicionar à tela inicial</b>).') + p(icon("check"), 'Confirme em <b>Instalar</b>. O ícone aparece na tela inicial e na lista de apps.') + '</ol>';
  }
  if(pl.safari && pl.mac) return '<ol>' + p(SVG_COMP, 'No Safari, abra o menu <b>Arquivo</b> (ou o botão Compartilhar).') + p(SVG_MAIS, 'Clique em <b>Adicionar ao Dock</b>.') + p(icon("check"), 'Clique em <b>Adicionar</b>. O CORA Wainer abre como app pelo Dock.') + '</ol>';
  if(pl.firefox) return '<p class="pi-aviso">O Firefox não instala sites como app. Abra <b>cora.wainerpsicologia.com.br</b> no <b>Google Chrome</b> ou no <b>Microsoft Edge</b> e clique em Instalar o app de novo.</p>';
  return '<ol>' + p(SVG_TELA, 'Na barra de endereço, clique no ícone de <b>instalar</b> (um monitor com uma seta), à direita do endereço.') + p(SVG_PONTOS, 'Se não aparecer, abra o menu <b>⋮</b> do ' + (pl.edge ? 'Edge › <b>Aplicativos</b> › <b>Instalar este site como aplicativo</b>' : 'Chrome › <b>Transmitir, salvar e compartilhar</b> › <b>Instalar página como app</b>') + '.') + p(icon("check"), 'Clique em <b>Instalar</b>. O CORA Wainer ganha janela própria e atalho na área de trabalho e no menu Iniciar.') + '</ol>';
}
async function instalarApp(){
  if(appAberto()) return; ferrCss();
  if(PROMPT_APP){ const ev = PROMPT_APP; PROMPT_APP = null; try{ ev.prompt(); await ev.userChoice; }catch(e){} return; }
  const pl = plataforma(), nome = {ios: "iPhone ou iPad", android: "Android", pc: "computador"}[pl.so];
  let d = document.getElementById("pt-instalar-dlg");
  if(!d){ d = document.createElement("dialog"); d.id = "pt-instalar-dlg"; d.className = "pt-inst"; document.body.appendChild(d); d.addEventListener("click", e => { if(e.target === d || e.target.closest("[data-fechar-inst]")) d.close(); }); }
  const abas = [["ios", "iPhone"], ["android", "Android"], ["pc", "Computador"]];
  const pinta = so => { const p2 = so === pl.so ? pl : {so}; d.querySelector(".pi-corpo").innerHTML = passosApp(p2); d.querySelectorAll("[data-pi]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.pi === so))); };
  d.innerHTML = '<div class="pi-box"><div class="pi-topo"><img src="' + new URL("icon-192.png?v=2", document.querySelector('script[src*="portal.js"]').src).href + '" alt=""><div><b>Instalar o CORA Wainer</b><span>Abre como app, com ícone na tela inicial e notificações.</span></div><button type="button" class="pi-x" data-fechar-inst aria-label="Fechar">×</button></div>'
    + '<p class="pi-sub">Passo a passo para ' + nome + ':</p><div class="pi-corpo"></div>'
    + '<div class="pi-abas"><span>Outro aparelho?</span>' + abas.map(([k, n]) => '<button type="button" data-pi="' + k + '">' + n + '</button>').join("") + '</div></div>';
  d.querySelectorAll("[data-pi]").forEach(b => b.onclick = () => pinta(b.dataset.pi));
  pinta(pl.so); d.showModal();
}

/* endereço da página para quem só tem algumas abas dela: vai direto para a primeira aba liberada */
function hrefPermitido(perms, p){
  if(temPagina(perms, p)) return p.href;
  if(p.subs){ const x = p.subs.find(([n, h]) => temAba(perms, p, chaveAba(h))); return x ? x[1] : p.href; }
  const a = (p.abas || []).find(([k]) => temAba(perms, p, k)); return a ? p.href.split("#")[0] + "#" + a[0] : p.href;
}
/* quem abre uma tela ou aba que não tem liberada vai para a primeira que tem (no mesmo setor) */
function guardarAcesso(o){
  const perms = (o.eu && o.eu.ativo && o.eu.permissoes) || [], p = o.pagina && paginaPorId(o.pagina), base = o.base || "";
  if(!o.eu || !p || p.oculta || p.ajuda || p.geral || perms.includes("*")) return false;
  const ir = h => { const u = new URL(h, location.href); if(u.href === location.href) return false; location.replace(u.href); return true; };
  if(!temAlgo(perms, p)){
    const s = SETORES.find(x => x.paginas.includes(p)), outra = s && paginasVisiveis(perms, s).find(x => x.href && !x.ajuda && !x.geral && !x.externo);
    return outra ? ir(base + hrefPermitido(perms, outra)) : false;
  }
  if(temPagina(perms, p)) return false;
  const aba = chaveAba(location.hash ? "#" + location.hash.slice(1) : ""), abas = abasDe(p);
  if(aba && !abas.some(([k]) => k === aba)) return false; // rota interna (ex.: ficha do aluno)
  if(aba && temAba(perms, p, aba)) return false;
  return ir(base + hrefPermitido(perms, p));
}
function shell(o){
  if(guardarAcesso(o)) return;
  SHELL = o; const base = o.base || "";
  document.body.classList.add("com-shell");
  const cont = document.createElement("div"); cont.className = "conteudo";
  [...document.body.childNodes].forEach(n => { if(n.nodeType === 1 && (["SCRIPT","DIALOG","STYLE","LINK"].includes(n.tagName) || n.classList.contains("toast") || n.classList.contains("shell"))) return; cont.appendChild(n); });
  const tb = document.createElement("div"); tb.className = "topbar";
  tb.innerHTML = topoHtml("shell-menu", base);
  cont.prepend(tb);
  ferramentas({mount: tb, base, eu: o.eu});
  const side = document.createElement("aside"); side.className = "side"; side.id = "shell-side"; side.setAttribute("aria-label", "Menu do CORA Wainer");
  const eu = o.eu || {};
  side.innerHTML = '<a class="marca" href="' + base + '"><svg viewBox="10 70 940 415" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="30" stroke-linejoin="miter" stroke-miterlimit="10"><path d="M400 100H40L315 455L570 100H920L645 455Z"/><path d="M230 100L480 455L735 100"/></svg><span><span class="gw">Grupo Wainer</span><b>CORA</b></span></a>'
    + '<a class="me" href="' + base + '" title="Ir para o meu início">' + avatar(eu, 42) + '<span class="t"><b>' + esc(eu.nome || eu.email || "Meu início") + '</b><small>' + esc([eu.cargo, nomeSetor(eu.setor)].filter(Boolean).join(" · ") || eu.email || "") + '</small></span></a>' + trocaPerfilHtml(eu)
    + '<nav class="nav" id="shell-nav">' + navSetorHtml(o) + '</nav>'
    + '<div class="nav pe">' + instalarBotao() + (tem((eu.ativo && eu.permissoes) || [], "config") && !o.admin ? '<a href="' + base + 'config/">' + icon("config") + 'Configurações gerais</a>' : '') + '<button type="button" id="shell-sair">' + icon("out") + 'Sair</button></div>';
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
  if(guardarAcesso(SHELL)) return;
  const n = document.getElementById("shell-nav"); if(n) n.innerHTML = navSetorHtml(SHELL);
}


/* ---------- barra de ferramentas: Buscar (Ctrl K), notificações e modo escuro ----------
   Portal.ferramentas({mount, base, eu}) coloca os três botões em mount. O shell já chama sozinho.
   Portal.busca.fonte({grupo, min, buscar(q) → lista ou Promise}) acrescenta resultados da página (ex.: pacientes na Clínica).
   Cada resultado: {t: título, sub, ic, href ou go()}. */
const FERR = {base: "", eu: null, fontes: [], montado: false, avisos: [], aberto: false};
const nrm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || "");
const CSS_FERR = `
.pt-instalar.pt-tour{color:inherit!important;opacity:.88}.pt-instalar.pt-tour:hover{opacity:1}
.pt-instalar{display:flex;align-items:center;gap:12px;width:100%;border:0;background:none;font:inherit;cursor:pointer;text-align:left;color:inherit}
dialog.pt-inst{border:0;padding:0;border-radius:22px;width:min(440px,calc(100vw - 24px));max-height:calc(100dvh - 24px);background:var(--superficie,#fffdf8);color:var(--texto,#16302c);box-shadow:0 30px 80px -20px rgba(4,30,28,.55)}
dialog.pt-inst::backdrop{background:rgba(4,20,30,.5)}
.pi-box{padding:18px 18px 16px;display:flex;flex-direction:column;gap:12px;font-family:var(--body,system-ui)}
.pi-topo{display:flex;gap:12px;align-items:center}
.pi-topo img{width:52px;height:52px;border-radius:13px;flex:none}
.pi-topo b{display:block;font-size:17px;font-family:var(--display,inherit)} .pi-topo span{display:block;font-size:13px;opacity:.75;line-height:1.35}
.pi-x{margin-left:auto;align-self:flex-start;border:0;background:none;font-size:26px;line-height:1;cursor:pointer;color:inherit;opacity:.6}
.pi-sub{margin:0;font-size:13px;font-weight:700;opacity:.8}
.pi-corpo ol{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px;counter-reset:pi}
.pi-corpo li{display:flex;gap:12px;align-items:center;font-size:14.5px;line-height:1.4}
.pi-ic{flex:none;width:38px;height:38px;border-radius:11px;display:grid;place-items:center;background:#e3efe6;color:#11594f}
.pi-ic svg{width:19px;height:19px}
.pi-aviso{margin:0 0 10px;padding:10px 12px;border-radius:12px;background:#fdf1dc;font-size:13.5px;line-height:1.4}
.pi-dica{margin:10px 0 0;font-size:12.5px;opacity:.75;line-height:1.4}
.pi-abas{display:flex;flex-wrap:wrap;gap:6px;align-items:center;border-top:1px solid rgba(0,0,0,.08);padding-top:12px;font-size:12.5px}
.pi-abas span{opacity:.7;margin-right:2px}
.pi-abas button{border:1px solid rgba(0,0,0,.12);background:none;border-radius:999px;padding:5px 11px;font:inherit;font-weight:700;cursor:pointer;color:inherit}
.pi-abas button[aria-pressed="true"]{background:#11594f;border-color:#11594f;color:#fff}
html[data-theme="dark"] dialog.pt-inst{background:#10211f;color:#e8f0ec}
html[data-theme="dark"] .pi-ic{background:#1d3a35;color:#9ed86b}

.pt-ferr{display:flex;align-items:center;gap:10px;margin-left:auto}
.pt-ferr button{font:inherit;cursor:pointer}
.pt-busca{display:flex;align-items:center;gap:10px;height:40px;padding:0 8px 0 14px;border-radius:14px;border:1px solid var(--linha);background:var(--superficie);color:var(--texto);font-weight:700;font-size:14.5px}
.pt-busca svg{width:17px;height:17px}
.pt-busca kbd,.pt-cmd kbd{font:700 11.5px/1 inherit;font-family:inherit;padding:5px 7px;border-radius:7px;background:var(--superficie-2);border:1px solid var(--linha);color:var(--texto-suave)}
.pt-ib{position:relative;width:40px;height:40px;display:grid;place-items:center;border-radius:14px;border:1px solid var(--linha);background:var(--superficie);color:var(--texto);padding:0}
.pt-ib svg{width:18px;height:18px}
.pt-busca:hover,.pt-ib:hover{border-color:var(--marca)}
.pt-busca:focus-visible,.pt-ib:focus-visible{outline:2px solid var(--marca);outline-offset:2px}
.pt-bdg{position:absolute;top:-6px;right:-6px;min-width:19px;height:19px;padding:0 5px;border-radius:999px;background:var(--critico);color:var(--superficie);font-size:11px;font-weight:800;display:grid;place-items:center;box-shadow:0 0 0 2px var(--fundo)}
.pt-sino-w{position:relative}
.pt-pop{position:absolute;right:0;top:calc(100% + 8px);width:min(390px,calc(100vw - 24px));max-height:min(560px,calc(100vh - 110px));display:flex;flex-direction:column;background:var(--superficie);color:var(--texto);border:1px solid var(--linha);border-radius:16px;box-shadow:0 18px 48px -18px rgba(0,0,0,.35);z-index:70;overflow:hidden;text-align:left}
.pt-pop header{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 16px;border-bottom:1px solid var(--linha)}
.pt-pop header b{font-family:var(--display,inherit);font-size:15px}
.pt-pop .pt-lk{border:0;background:none;color:var(--marca);font-weight:700;font-size:13px;padding:4px}
.pt-pop .pt-l{overflow:auto;padding:6px}
.pt-av{display:flex;gap:10px;padding:10px;border-radius:12px;align-items:flex-start}
.pt-av:hover{background:var(--superficie-2)}
.pt-av .pt-dot{width:8px;height:8px;border-radius:50%;margin-top:7px;flex:none;background:var(--marca)}
.pt-av.lida .pt-dot{background:transparent}
.pt-av.lida{color:var(--texto-suave)}
.pt-av .pt-tx{flex:1;min-width:0}
.pt-av b{display:block;font-size:14px;overflow-wrap:anywhere}
.pt-av p{margin:3px 0 0;font-size:13px;color:var(--texto-suave);overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.pt-av small{display:block;margin-top:4px;font-size:12px;color:var(--texto-suave)}
.pt-av a{color:var(--marca);font-weight:700;text-decoration:none}
.pt-av .pt-ok{flex:none;width:30px;height:30px;border-radius:9px;border:1px solid var(--linha);background:var(--superficie);color:var(--texto-suave);display:grid;place-items:center;padding:0}
.pt-av .pt-ok svg{width:15px;height:15px}
.pt-av .pt-ok:hover{color:var(--marca);border-color:var(--marca)}
.pt-vazio{padding:26px 16px;text-align:center;color:var(--texto-suave);font-size:14px}
.pt-pop footer{padding:10px 16px;border-top:1px solid var(--linha);font-size:12.5px;color:var(--texto-suave)}
.pt-cmd{border:0;padding:0;width:min(640px,calc(100vw - 24px));max-height:min(560px,calc(100vh - 80px));margin:10vh auto auto;border-radius:18px;background:var(--superficie);color:var(--texto);box-shadow:0 30px 80px -20px rgba(0,0,0,.45);overflow:hidden}
.pt-cmd[open]{display:flex;flex-direction:column}
.pt-cmd::backdrop{background:rgba(4,20,30,.45)}
.pt-cmd .pt-in{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid var(--linha)}
.pt-cmd .pt-in svg{width:19px;height:19px;color:var(--texto-suave);flex:none}
.pt-cmd input{flex:1;min-width:0;border:0!important;outline:0!important;box-shadow:none!important;background:none!important;height:auto;color:var(--texto);font:inherit;font-size:16px;padding:4px 0}
.pt-cmd .pt-res{overflow:auto;padding:6px 8px 10px}
.pt-cmd .pt-g{font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--texto-suave);padding:12px 10px 5px}
.pt-cmd .pt-i{display:flex;align-items:center;gap:12px;width:100%;border:0;background:none;color:var(--texto);text-align:left;padding:9px 10px;border-radius:11px;font:inherit}
.pt-cmd .pt-i[aria-selected="true"]{background:var(--superficie-2);box-shadow:inset 3px 0 0 var(--marca)}
.pt-cmd .pt-i .pt-ic{width:32px;height:32px;flex:none;border-radius:9px;display:grid;place-items:center;background:var(--superficie-2);color:var(--texto-suave)}
.pt-cmd .pt-i[aria-selected="true"] .pt-ic{background:var(--superficie);color:var(--marca)}
.pt-cmd .pt-i .pt-ic svg{width:17px;height:17px}
.pt-cmd .pt-i .pt-t{flex:1;min-width:0;font-weight:700;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pt-cmd .pt-i .pt-s{font-size:12.5px;color:var(--texto-suave);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:45%}
.pt-cmd .pt-nada{padding:22px 12px;color:var(--texto-suave);text-align:center}
.pt-cmd footer{display:flex;gap:16px;padding:10px 16px;border-top:1px solid var(--linha);font-size:12px;color:var(--texto-suave)}
.pt-cmd footer kbd{margin-right:4px}
@media (min-width:901px){
  .conteudo > .topbar.pt-tem{display:flex;align-items:center;padding:16px clamp(16px,3.5vw,44px) 0;background:none;color:var(--texto)}
  .conteudo > .topbar.pt-tem > button:not(.pt-ib):not(.pt-busca),.conteudo > .topbar.pt-tem > b,.conteudo > .topbar.pt-tem > .tb-marca{display:none}
  .conteudo > .topbar.pt-tem + main{padding-top:10px}
}
@media (max-width:900px){
  .topbar .pt-ferr{gap:6px;flex:none}
  .topbar .pt-busca{width:36px;height:36px;padding:0;justify-content:center;border-radius:10px;border-color:rgba(255,255,255,.25);background:rgba(255,255,255,.08);color:inherit}
  .topbar .pt-busca span,.topbar .pt-busca kbd{display:none}
  .topbar .pt-ib{width:36px;height:36px;border-radius:10px;border-color:rgba(255,255,255,.25);background:rgba(255,255,255,.08);color:inherit}
  .topbar .pt-ib svg,.topbar .pt-busca svg{width:17px;height:17px}
  .pt-busca span,.pt-busca kbd{display:none}
  .pt-busca{width:40px;padding:0;justify-content:center}
  .pt-pop{position:fixed;left:12px;right:12px;top:calc(60px + env(safe-area-inset-top,0px));width:auto}
  .topbar .pt-pop .pt-lk{width:auto;height:auto;border:0;background:none;color:var(--marca);white-space:nowrap}
  .topbar .pt-pop .pt-ok{width:30px;height:30px;border:1px solid var(--linha);background:var(--superficie);color:var(--texto-suave);border-radius:9px}
  .pt-cmd{margin-top:12px}
}`;
function ferrCss(){ if(document.getElementById("pt-ferr-css")) return; const st = document.createElement("style"); st.id = "pt-ferr-css"; st.textContent = CSS_FERR; document.head.appendChild(st); }

function ir(href){ if(/^https?:/i.test(href)){ window.open(href, "_blank", "noopener"); return; } location.href = href; }
function itensFixos(){
  const base = FERR.base, eu = FERR.eu || {}, perms = (eu.ativo && eu.permissoes) || [], l = [];
  l.push({g: "Ir para", t: "Início", sub: "Meu início no CORA Wainer", ic: "home", href: base || "./"});
  if(SHELL && SHELL.sub) SHELL.sub.forEach(x => l.push({g: "Nesta página", t: x.nome, ic: "chart", href: x.href}));
  setoresVisiveis(perms).forEach(s => {
    const pags = paginasVisiveis(perms, s);
    pags.forEach(p => l.push({g: "Páginas", t: p.nome, sub: s.nome, kw: p.desc + " " + s.nome, ic: p.icon || "chart", href: base + p.href}));
    if(pags.length) l.push({g: "Setores", t: s.nome, sub: pags.length + (pags.length > 1 ? " páginas" : " página"), kw: s.desc, ic: s.id, href: base + "#" + s.id, so: true});
  });
  if(eu.ativo) l.push({g: "Páginas", t: "Política de uso interno", sub: "Regras de uso do CORA Wainer, LGPD, horário e regra da Clínica", kw: "politica lgpd privacidade regras uso silencio plantao clinica pacientes sigilo", ic: "note", href: base + "politica/"});
  if(eu.ativo) l.push({g: "Páginas", t: "Minha agenda", sub: "Minhas tarefas, entregas e reuniões por dia, semana e mês", kw: "agenda calendario prazo prazos entregas reunioes reuniao compromisso semana mes dia google", ic: "cal", href: base + "minha/#agenda"});
  if(eu.ativo) l.push({g: "Páginas", t: "Minha área", sub: "Minhas tarefas, meus projetos, produtividade e feedbacks", kw: "minha area tarefas tarefa kanban projetos projeto produtividade relatorio feedback feedbacks pdi metas 1:1 perfil profissional", ic: "user", href: base + "minha/"});
  if(souSupervisor(eu)) SUP_TELAS.forEach(([k, ic, n], i) => l.push({g: "Páginas", t: i ? n : "Área do supervisor", sub: i ? "Área do supervisor" : "Feedbacks, avaliação, tarefas, produtividade e indicadores da equipe", kw: "supervisor equipe time gestao feedback avaliacao tarefas produtividade indicadores setor", ic, href: base + "minha/#" + k}));
  if(eu.ativo) l.push({g: "Páginas", t: "Meus arquivos", sub: "Documentos, planilhas e apresentações no drive da Wainer", kw: "arquivos drive google docs planilha documento apresentação pasta upload enviar compartilhado", ic: "pasta", href: base + "arquivos/"});
  SETORES.flatMap(s => s.paginas).filter(p => p.topo && temAlgo(perms, p)).forEach(p => l.push({g: "Páginas", t: p.nome, sub: "Onde está cada pedido, etapa por etapa", kw: p.desc + " andamento status solicitacao pedido projetos", ic: p.icon, href: base + p.href}));
  if(eu.ativo) l.push({g: "Páginas", t: "Chamados", sub: "Pedir ajustes e melhorias nos sistemas", kw: "chamado suporte pedido ajuste melhoria erro bug cora kanban", ic: "chat", href: base + "chamados/"});
  if(tem(perms, "config")) l.push({g: "Páginas", t: CONFIG_PERM.nome, sub: "Administração", kw: CONFIG_PERM.desc + " usuários grupos permissões documentação", ic: "config", href: base + "config/"});
  const esc2 = temaAtual() === "dark";
  l.push({g: "Ações", t: esc2 ? "Voltar ao modo claro" : "Ativar modo escuro", kw: "tema escuro claro dark noturno", ic: esc2 ? "sol" : "lua", go: temaAlternar, so: true});
  l.push({g: "Ações", t: "Ver notificações", kw: "avisos sino", ic: "bell", go: () => sinoAbrir(true), so: true});
  perfisTroca(eu).forEach(p => l.push({g: "Ações", t: "Trocar para o perfil " + p.nome, sub: p.email, kw: "trocar perfil conta sistemas alternar login", ic: "user", go: () => trocarPerfil(p.email), so: true}));
  l.push({g: "Ações", t: "Sair do CORA Wainer", kw: "logout desconectar", ic: "out", go: async () => { await sb.auth.signOut(); location.href = base || "./"; }, so: true});
  return l;
}
let CMD = null;
function cmdMontar(){
  if(CMD) return CMD;
  const d = document.createElement("dialog"); d.className = "pt-cmd"; d.setAttribute("aria-label", "Busca rápida");
  d.innerHTML = '<div class="pt-in">' + icon("busca") + '<input type="text" placeholder="Buscar páginas, setores e ações" aria-label="Buscar" autocomplete="off" spellcheck="false"><kbd>Esc</kbd></div><div class="pt-res" role="listbox"></div><footer><span><kbd>↑</kbd><kbd>↓</kbd>navegar</span><span><kbd>Enter</kbd>abrir</span><span><kbd>Esc</kbd>fechar</span></footer>';
  document.body.appendChild(d);
  const q = d.querySelector("input"), L = d.querySelector(".pt-res");
  let cur = [], sel = 0, extra = [], vez = 0, tmr = null;
  const pinta = () => {
    const s = nrm(q.value.trim()), ws = s.split(/\s+/).filter(Boolean);
    const palavras = it => nrm(it.t + " " + (it.sub || "") + " " + (it.kw || "") + " " + it.g).split(/[^a-z0-9]+/).filter(Boolean);
    const fixos = itensFixos().filter(it => { if(!ws.length) return !it.so; const p = palavras(it); return ws.every(w => p.some(x => x.startsWith(w))); });
    if(ws.length) fixos.sort((a, b) => (nrm(a.t).startsWith(s) ? 0 : 1) - (nrm(b.t).startsWith(s) ? 0 : 1));
    cur = extra.concat(fixos).slice(0, 60); sel = Math.min(sel, Math.max(0, cur.length - 1));
    if(!cur.length){ L.innerHTML = '<div class="pt-nada">' + (FERR.buscando ? "Procurando…" : 'Nada encontrado para "' + esc(q.value) + '".') + '</div>'; return; }
    let g = null, h = "";
    cur.forEach((it, i) => { if(it.g !== g){ g = it.g; h += '<div class="pt-g">' + esc(g) + '</div>'; }
      h += '<button type="button" class="pt-i" role="option" data-i="' + i + '" aria-selected="' + (i === sel) + '"><span class="pt-ic">' + icon(it.ic) + '</span><span class="pt-t">' + esc(it.t) + '</span>' + (it.sub ? '<span class="pt-s">' + esc(it.sub) + '</span>' : '') + '</button>'; });
    if(FERR.buscando) h += '<div class="pt-nada">Procurando…</div>';
    L.innerHTML = h;
  };
  const marca = () => L.querySelectorAll(".pt-i").forEach((b, i) => { b.setAttribute("aria-selected", String(i === sel)); if(i === sel) b.scrollIntoView({block: "nearest"}); });
  const fecha = () => { try{ d.close(); }catch(_){ d.removeAttribute("open"); } };
  const roda = i => { const it = cur[i]; if(!it) return; fecha(); setTimeout(() => { if(it.go) it.go(); else if(it.href) ir(it.href); }, 20); };
  const buscarFontes = () => {
    const termo = q.value.trim(), minha = ++vez; extra = [];
    const fs = FERR.fontes.filter(f => termo.length >= (f.min || 2));
    if(!fs.length){ FERR.buscando = false; pinta(); return; }
    FERR.buscando = true; pinta();
    Promise.all(fs.map(f => Promise.resolve().then(() => f.buscar(termo)).then(r => (r || []).map(x => Object.assign({g: f.grupo, ic: f.ic || "user"}, x))).catch(e => { console.error(e); return []; })))
      .then(rs => { if(minha !== vez) return; extra = rs.flat(); FERR.buscando = false; sel = 0; pinta(); });
  };
  q.addEventListener("input", () => { sel = 0; extra = []; clearTimeout(tmr); FERR.buscando = FERR.fontes.some(f => q.value.trim().length >= (f.min || 2)); pinta(); tmr = setTimeout(buscarFontes, 250); });
  q.addEventListener("keydown", e => {
    if(e.key === "ArrowDown"){ e.preventDefault(); sel = Math.min(cur.length - 1, sel + 1); marca(); }
    else if(e.key === "ArrowUp"){ e.preventDefault(); sel = Math.max(0, sel - 1); marca(); }
    else if(e.key === "Enter"){ e.preventDefault(); roda(sel); }
  });
  L.addEventListener("click", e => { const b = e.target.closest(".pt-i"); if(b) roda(+b.dataset.i); });
  L.addEventListener("mousemove", e => { const b = e.target.closest(".pt-i"); if(b && +b.dataset.i !== sel){ sel = +b.dataset.i; marca(); } });
  d.addEventListener("click", e => { if(e.target === d) fecha(); });
  CMD = {abrir(){ if(d.open) return; q.value = ""; sel = 0; extra = []; FERR.buscando = false; pinta(); try{ d.showModal(); }catch(_){ d.setAttribute("open", ""); } q.focus(); }, fechar: fecha, d};
  return CMD;
}
function buscaAbrir(){ cmdMontar().abrir(); }

/* notificações: avisos do CORA da própria pessoa (tabela notificacoes) */
const quando = s => { const d = new Date(s), m = (Date.now() - d) / 60000; if(m < 1) return "agora"; if(m < 60) return "há " + Math.round(m) + " min"; if(m < 1440) return "há " + Math.round(m / 60) + " h"; return d.toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}); };
/* avisos da equipe (notificações entre pessoas, avisos.js) entram na mesma lista, com id "p<número>" */
const equipe = () => (window.PortalAvisos && window.PortalAvisos.recebidas()) || [];
function sinoLista(){ return equipe().concat(FERR.avisos).sort((a, b) => String(b.criada_em).localeCompare(String(a.criada_em))); }
// link de notificação: relativo à raiz do portal; o que é do portal abre na mesma aba (ex.: chamados/#24 abre a janela do chamado)
const RAIZ_PORTAL = (() => { const sc = document.currentScript || document.querySelector('script[src*="portal.js"]'); try{ return new URL(".", sc ? sc.src : location.href).href; }catch(_){ return location.href; } })();
function linkPortal(u){ try{ return new URL(u, RAIZ_PORTAL).href; }catch(_){ return u; } }
function linkExterno(u){ try{ return new URL(u, RAIZ_PORTAL).origin !== location.origin; }catch(_){ return true; } }
function sinoPintar(){
  const n = sinoLista().filter(a => !a.lida).length;
  document.querySelectorAll("[data-pt-sino]").forEach(b => { const bd = b.querySelector(".pt-bdg"); bd.hidden = !n; bd.textContent = n >= 20 ? "20+" : n; b.setAttribute("aria-label", n ? "Notificações: " + n + (n > 1 ? " não lidas" : " não lida") : "Notificações"); });
  const pop = document.querySelector(".pt-pop:not([hidden])"); if(!pop) return;
  const l = sinoLista().slice(0, 40);
  pop.innerHTML = '<header><b>Notificações</b><span style="display:flex;gap:4px">' + (window.PortalAvisos ? '<button type="button" class="pt-lk" data-pt-notificar>+ Notificar alguém</button>' : '') + (n ? '<button type="button" class="pt-lk" data-pt-todas>Marcar todas como lidas</button>' : '') + '</span></header>'
    + '<div class="pt-l">' + (FERR.erroAvisos ? '<div class="pt-vazio">Não consegui ler suas notificações.</div>' : !l.length ? '<div class="pt-vazio">Nenhuma notificação para você. Tudo em dia.</div>'
    : l.map(a => '<div class="pt-av' + (a.lida ? ' lida' : '') + '"><span class="pt-dot"></span><div class="pt-tx"><b>' + esc(a.titulo || a.tipo || "Aviso") + '</b>' + (a.mensagem ? '<p>' + esc(a.mensagem) + '</p>' : '')
      + '<small>' + esc([a.tipo, quando(a.criada_em)].filter(Boolean).join(" · ")) + (a.link ? ' · <a href="' + esc(linkPortal(a.link)) + '"' + (linkExterno(a.link) ? ' target="_blank" rel="noopener"' : '') + ' data-pt-abrir="' + esc(a.id) + '">Abrir</a>' : '') + '</small></div>'
      + (a.lida ? '' : '<button type="button" class="pt-ok" data-pt-lida="' + esc(a.id) + '" title="Marcar como lida" aria-label="Marcar como lida">' + icon("check") + '</button>') + '</div>').join("")) + '</div>'
    + '<footer>Avisos da equipe, do CORA e das automações para ' + esc((FERR.eu && FERR.eu.email) || "você") + '.' + (window.PortalAvisos ? ' <button type="button" class="pt-lk" data-pt-vertodas>Ver todas e enviadas</button>' : '') + '</footer>';
}
async function avisosCarregar(){
  const {data, error} = await sb.rpc("portal_meus_avisos", {p_limite: 20});
  FERR.erroAvisos = !!error; FERR.avisos = Array.isArray(data) ? data : []; sinoPintar();
}
async function avisoLido(id){
  if(/^p\d+$/.test(String(id))){ if(window.PortalAvisos) await window.PortalAvisos.lida(+String(id).slice(1)); return; }
  const a = FERR.avisos.find(x => x.id === id); if(!a || a.lida) return; a.lida = true; sinoPintar();
  const {error} = await sb.rpc("portal_marcar_aviso_lido", {p_id: id}); if(error){ a.lida = false; sinoPintar(); }
}
async function avisosTodos(){
  FERR.avisos.forEach(a => a.lida = true); if(window.PortalAvisos) window.PortalAvisos.todasLidas(); sinoPintar();
  const {error} = await sb.rpc("portal_marcar_avisos_lidos"); if(error) avisosCarregar();
}
function sinoAbrir(abrir){
  const pop = document.querySelector(".pt-pop"); if(!pop) return;
  const b = pop.parentNode.querySelector("[data-pt-sino]");
  const vai = abrir == null ? pop.hidden : abrir;
  document.querySelectorAll(".pt-pop").forEach(p => p.hidden = true); document.querySelectorAll("[data-pt-sino]").forEach(x => x.setAttribute("aria-expanded", "false"));
  if(!vai) return;
  pop.hidden = false; b.setAttribute("aria-expanded", "true"); sinoPintar(); avisosCarregar();
}

function ferramentas(o){
  o = o || {}; ferrCss();
  if(o.base != null) FERR.base = o.base; if(o.eu) FERR.eu = o.eu;
  if(!FERR.eu) eu().then(u => { if(u) FERR.eu = u; }).catch(() => {});
  const box = document.createElement("div"); box.className = "pt-ferr";
  box.innerHTML = '<button type="button" class="pt-busca" data-pt-busca title="Busca rápida (' + (MAC ? "⌘ K" : "Ctrl K") + ')" aria-label="Buscar no CORA Wainer">' + icon("busca") + '<span>Buscar</span><kbd>' + (MAC ? "⌘ K" : "Ctrl K") + '</kbd></button>'
    + '<div class="pt-sino-w"><button type="button" class="pt-ib" data-pt-sino aria-haspopup="true" aria-expanded="false" title="Notificações" aria-label="Notificações">' + icon("bell") + '<span class="pt-bdg" hidden></span></button><div class="pt-pop" hidden></div></div>'
    + '<a class="pt-ib pt-arq" data-pt-arq href="' + esc((FERR.base || "") + "arquivos/") + '" title="Meus arquivos" aria-label="Meus arquivos">' + icon("pasta") + '</a>'
    + '<button type="button" class="pt-ib" data-pt-chat title="Mensagens" aria-label="Mensagens">' + icon("chat") + '<span class="pt-bdg" data-av-b="chat" hidden></span></button>'
    + '<button type="button" class="pt-ib" data-pt-tema></button>';
  if(o.antes) o.mount.insertBefore(box, o.antes); else o.mount.appendChild(box);
  if(o.mount.classList.contains("topbar")) o.mount.classList.add("pt-tem");
  box.querySelector("[data-pt-busca]").onclick = e => { e.stopPropagation(); buscaAbrir(); };
  box.querySelector("[data-pt-sino]").onclick = e => { e.stopPropagation(); sinoAbrir(); };
  box.querySelector("[data-pt-tema]").onclick = e => { e.stopPropagation(); temaAlternar(); };
  box.querySelector("[data-pt-chat]").onclick = e => { e.stopPropagation(); sinoAbrir(false); if(window.PortalAvisos) window.PortalAvisos.abrir("chat"); };
  if(window.PortalAvisos) window.PortalAvisos.contadores();
  box.querySelector(".pt-pop").addEventListener("click", e => {
    e.stopPropagation();
    const l = e.target.closest("[data-pt-lida]"); if(l){ avisoLido(l.dataset.ptLida); return; }
    const a = e.target.closest("[data-pt-abrir]"); if(a){ avisoLido(a.dataset.ptAbrir); if(!a.target) sinoAbrir(false); return; }
    if(e.target.closest("[data-pt-todas]")) avisosTodos();
    if(e.target.closest("[data-pt-notificar]") && window.PortalAvisos){ sinoAbrir(false); window.PortalAvisos.abrir("notif", null, "nova"); }
    if(e.target.closest("[data-pt-vertodas]") && window.PortalAvisos){ sinoAbrir(false); window.PortalAvisos.abrir("notif"); }
  });
  const bt = box.querySelector("[data-pt-tema]"), esc3 = temaAtual() === "dark";
  bt.innerHTML = icon(esc3 ? "sol" : "lua"); bt.title = esc3 ? "Modo claro" : "Modo escuro"; bt.setAttribute("aria-label", esc3 ? "Voltar ao modo claro" : "Ativar modo escuro");
  if(!FERR.montado){
    FERR.montado = true;
    document.addEventListener("keydown", e => {
      if((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === "k" || e.key === "K")){ e.preventDefault(); const c = cmdMontar(); c.d.open ? c.fechar() : c.abrir(); }
      else if(e.key === "Escape") sinoAbrir(false);
    });
    document.addEventListener("click", e => { if(!e.target.closest(".pt-sino-w")) sinoAbrir(false); });
    avisosCarregar();
    setInterval(() => { if(document.visibilityState === "visible") avisosCarregar(); }, 180000);
    document.addEventListener("visibilitychange", () => { if(document.visibilityState === "visible") avisosCarregar(); });
  }
  return box;
}
const busca = {fonte(f){ FERR.fontes.push(f); }, abrir: buscaAbrir};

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

/* notificações entre pessoas e chat interno (avisos.js), carregados ao lado do portal.js em todas as páginas */
(function(){ const me = document.currentScript; if(!me || !me.src) return; const s = document.createElement("script"); s.src = me.src.replace(/portal\.js(\?.*)?$/, "avisos.js?v=202612171510"); s.defer = true; document.head.appendChild(s); })();

window.Portal = {trocaPerfilHtml, trocarPerfil, perfisTroca, instalarApp, instalarBotao, appAberto, ferramentasSetor: ferrLista, ferrIcone, ferrPintarNav, topoHtml, MARCA_SVG, sinoPintar, sb, SETORES, ALIAS, CONFIG_PERM, ARQ_PERM, BASE_PERM, SETORES_PESSOA, nomeSetor, tem, setoresVisiveis, paginasVisiveis, paginasTodas, visoesDe, visaoAtual, visaoMudar, visaoSeletorHtml, rotulo, eu, admin, esc, icon, primeiroNome, iniciais, avatar, enviarFoto, shell, shellAtualizar, navSetorHtml, SUP_TELAS, souSupervisor, setoresAccHtml, menuSubs, subsDe, paginaDoSub, paginaPorId, ferramentas, busca, tema: {atual: temaAtual, aplicar: t => temaAplicar(t, true), alternar: temaAlternar}, temPagina, temAba, temAlgo, abasDe, chaveAba, hrefPermitido};
})();

/* tour guiado (manual de primeiro acesso): carregado em todas as páginas que usam o portal.js */
(function(){
  if(document.querySelector('script[src*="tour.js"]')) return;
  const me = document.querySelector('script[src*="portal.js"]'); if(!me) return;
  const s = document.createElement("script"); s.src = new URL("tour.js?v=202612302000", me.src).href; s.defer = true;
  (document.readyState === "loading") ? document.addEventListener("DOMContentLoaded", () => document.body.appendChild(s)) : document.body.appendChild(s);
})();
