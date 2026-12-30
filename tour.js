/* Tour guiado do CORA Wainer (manual de primeiro acesso).
   Escurece a tela, ilumina o lugar exato com uma seta e mostra um cartão curto com Voltar / Próximo.
   Tours: "portal" (apresentação, no Início) e um por setor (página do setor + telas principais).
   - Abre sozinho no primeiro acesso ao Início e oferece o tour do setor na primeira visita a cada setor.
   - Reabre por: botão "Tour" no Início e na página do setor, Manual e dúvidas, busca (Ctrl K) ou PortalTour.iniciar(id).
   - Pode passar de uma página para outra: guarda o passo em sessionStorage e continua quando a página nova abre.
   Carregado pelo portal.js em todas as páginas. Ao mudar telas, menus ou seletores, atualize os passos aqui. */
(function(){
"use strict";
if(window.PortalTour) return;
const P = window.Portal; if(!P) return;
const SRC = (document.querySelector('script[src*="portal.js"]') || {}).src || location.href;
const ROOT = new URL("./", SRC);
const CHAVE = "pt_tour_estado", FEITO = id => "pt_tour_feito_" + id;
const lsGet = k => { try{ return localStorage.getItem(k); }catch(_){ return null; } };
const lsSet = (k, v) => { try{ localStorage.setItem(k, v); }catch(_){} };
const ssGet = () => { try{ return JSON.parse(sessionStorage.getItem(CHAVE) || "null"); }catch(_){ return null; } };
const ssSet = v => { try{ v ? sessionStorage.setItem(CHAVE, JSON.stringify(v)) : sessionStorage.removeItem(CHAVE); }catch(_){} };
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"})[c]);
const md = t => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
const MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || "");
const estreito = () => innerWidth <= 900;

/* ---------- seletores comuns (Início, páginas com o menu do CORA Wainer e Financeiro) ---------- */
const MENU = "#nav, #shell-nav, .psb-pags";
const ITEM_ATUAL = '#shell-nav a[aria-current="page"], .psb-pags > a[aria-current="page"], #nav a[aria-current="page"]';
const SUBMENU = "#shell-nav .sub, .psb-sub";

/* ---------- textos ---------- */
const PORTAL = [
  {t: "Bem-vindo ao CORA Wainer", d: "Em 1 minuto você conhece o principal. Use **Próximo** ou as setas do teclado; **Esc** fecha."},
  {sel: "#nav", menu: 1, t: "Menu do CORA Wainer", d: "Aqui ficam os setores que você pode ver. Clique em um setor para abrir as telas dele."},
  {sel: "#b-me", menu: 1, t: "Seu perfil", acao: "Abrir meu perfil", d: "Seu nome, cargo e foto. Toque aqui para editar o seu perfil; nas outras telas, ele leva de volta ao seu início."},
  {sel: '#home-main [data-acao="personalizar"]', t: "Personalize o seu início", acao: "Abrir Personalizar", d: "Escolha os quadros, os atalhos e a ordem do que aparece nesta página."},
  {sel: "#mural", opc: 1, t: "Mural de avisos", d: "Comunicados da empresa e do seu setor. Alguns pedem que você confirme a leitura."},
  {sel: "#w-agenda", opc: 1, t: "Minha agenda", d: "Tudo o que é seu no mês: aulas, tarefas, projetos, clínica e Google Agenda. Clique num dia para ver os itens."},
  {sel: "#home-main .widgets", opc: 1, t: "Seus quadros", d: "Números e listas do dia a dia. Arraste pela alça para mudar a ordem."},
  {sel: ".pt-busca", t: "Busca rápida", acao: "Abrir a busca", d: "Ache qualquer tela, setor ou ação digitando." + (matchMedia("(pointer: coarse)").matches ? " Toque na lupa." : " Atalho: **" + (MAC ? "⌘ K" : "Ctrl K") + "**.")},
  {sel: "[data-pt-sino]", t: "Notificações", acao: "Abrir as notificações", d: "Avisos da equipe, do CORA e das automações. O número vermelho mostra os novos."},
  {sel: "[data-pt-minha-nav]", menu: 1, opc: 1, t: "Minha área", d: "**Minhas tarefas** reúne tudo o que é seu (anotadas, passadas, chamados, projetos e eventos do calendário) em lista, cards ou **kanban** com as suas colunas. A **Minha agenda** mostra tarefas, entregas e reuniões por dia, semana e mês. Em **Meus projetos** você organiza trabalhos maiores em fases e tarefas e **compartilha** com quem estiver envolvido, e em **Produtividade** acompanha as suas entregas. Os feedbacks ficam só entre você e o supervisor."},
  {sel: "[data-pt-sup-nav]", menu: 1, opc: 1, t: "Área do supervisor", d: "Só aparece para quem supervisiona um setor: **feedbacks** e **avaliação de desempenho** da equipe, **tarefas**, **produtividade** e os **indicadores do setor**."},
  {sel: '[data-pt-topo="educacional.solicitacoes"]', menu: 1, opc: 1, perm: "educacional.solicitacoes", t: "Acompanhamento das solicitações", d: "Onde está cada pedido, da venda ao acesso do aluno: matrículas, movimentações, vendas paradas e turmas novas, com a **trilha de etapas**: feito, pendente, **atrasado** ou com **erro**. Serve para todos os setores que lidam com alunos."},
  {sel: "[data-pt-arq]", t: "Meus arquivos", d: "Seus documentos, planilhas e apresentações no drive da Wainer: a sua pasta e a comum do seu setor. Também fica no menu, logo abaixo do Início."},
  {sel: "[data-pt-chat]", t: "Mensagens", acao: "Abrir as mensagens", d: "Chat interno com a equipe: conversas, fotos e arquivos."},
  {sel: "[data-pt-tema]", opc: 1, acao: "Experimentar", fica: 1, t: "Claro ou escuro", d: "Troca o CORA Wainer entre o modo claro e o escuro."},
  {sel: ".pt-instalar:not(.pt-tour)", menu: 1, opc: 1, acao: "Instalar agora", t: "Instale o app", d: "Ganhe um ícone na tela inicial do celular ou do computador e receba notificações."},
  {sel: '#nav a[href="config/"]', menu: 1, opc: 1, perm: "config", t: "Configurações gerais", d: "Usuários, grupos e permissões. Só para quem administra o CORA Wainer."},
  {perm: "educacional.alunos", t: "Score e níveis dos alunos", d: "Todo aluno tem um **nível da jornada** (1 a 6, até onde já chegou com a Wainer) e um **Score Wainer** (0 a 1000, como está agora). Veja na tela de Alunos onde encontrar e como ler.", irTour: ["educacional", "educacional.alunos"], irRotulo: "Ver na tela de Alunos"},
  {sel: ".pt-tour", menu: 1, opc: 1, t: "Tour guiado", d: "Em qualquer tela, clique aqui para ver de novo onde fica cada coisa."},
  {fim: 1, t: "Pronto!", d: "Cada setor tem um **tour** próprio e um **Manual e dúvidas** no menu. Quer conhecer as telas de um setor agora?"}
];

/* telas principais de cada setor: id da página no menu → o que ela faz */
const TELAS = {
  comercial: [
    ["comercial.consultoras", "Painel das consultoras", "Suas vendas do mês: quanto falta da meta, previsão da comissão, o que aguarda conferência, pagamento ou contrato, acesso dos alunos e prazo de posse. Só você vê o seu."],
    ["comercial.processo", "Manual e mapa da venda", "O treinamento do processo de vendas: o mapa do Funil Novo, como fica cada produto, o que preencher, formas de pagamento, cortesia, o projeto depois do ganho e a entrada no CORA."],
    ["comercial.fichas", "Fichas de inscrição", "O link da ficha para enviar ao aluno e todas as fichas recebidas. Cada uma vai sozinha para a pessoa no Pipedrive; as que precisam de atenção ficam marcadas."],
    ["comercial.cancelar_link", "Cancelar link de pagamento", "Gerou um link do Asaas errado? Cole o link aqui, confira e cancele. O negócio volta para FECHAMENTO para você corrigir e gerar outro."],
    ["comercial.painel", "Painel de vendas", "O painel de vendas do mês, para acompanhar o resultado do dia a dia."],
    ["comercial.vendas", "Vendas do mês", "O acompanhamento da equipe: resumo do mês, vendas da semana, evolução, origem das vendas e a lista de todas as vendas."],
    ["comercial.bot_leads", "Leads", "Para a gestão comercial e o Marketing: o painel do dia, cada lead que o bot distribuiu e as campanhas exclusivas."],
    ["comercial.supervisor", "Painel do supervisor", "Só para a gestão: previsão da meta do time, leads do dia, cada consultora, distribuição dos leads, pagamentos e contratos em andamento e ações sugeridas."],
    ["comercial.pipedrive", "Pipedrive × planilha", "Só para a gestão: confere as vendas do Pipedrive com a planilha durante a troca, com as transferências de turma separadas."],
    ["comercial.metas", "Metas do mês", "Só para a gestão: as metas de cada consultora e da equipe."],
    ["comercial.comissao", "Comissão e aceleradores", "Só para a gestão: plano de comissão, aceleradores e a previsão de cada consultora."],
    ["comercial.equipe_bot", "Consultoras no bot", "Para a gestão comercial e o Marketing: online e offline, folgas e quem atende cada produto."],
    ["comercial.relatorios_listas", "Pesquisar e exportar", "Monte listas da base de dados do jeito que precisar e baixe em planilha.", [
      {sel: "#main .rl-sug, main .rl-sug", opc: 1, tempo: 2500, t: "Sugestões prontas", d: "Listas que a equipe mais usa, já montadas. Clique para abrir e mude o que quiser: filtros, colunas e ordem."},
      {sel: "#main .rl-fontes, main .rl-fontes", opc: 1, t: "Comece do zero", d: "Ou escolha a **base** (alunos, matrículas, títulos, pacientes…), filtre por qualquer coluna, escolha as colunas e **baixe em planilha**."},
      {sel: "#main .rl-salvos, main .rl-salvos", opc: 1, t: "Relatórios salvos", d: "Salve a lista que você montou para usar de novo: só para você, para o seu setor ou para a empresa toda."}]]],
  marketing: [
    ["marketing.painel", "Resultados", "Visão geral do mês: leads gerados para o Comercial e vendas que vieram do marketing."],
    ["marketing.calendario", "Calendário de conteúdo", "Disparos, posts e e-mails do mês, com responsável, entrega do material (2 dias antes) e aprovação."],
    ["marketing.anuncios", "Anúncios", "Meta Ads e Google Ads: investimento, resultados, saldo e alertas."],
    ["marketing.redes", "Redes e sites", "Instagram, vendas do site e acessos aos sites."],
    ["marketing.mensagens", "Mensagens", "Disparos de WhatsApp, etiquetas de ganhos e perdidos e e-mail marketing."],
    ["marketing.relatorios", "Relatórios", "Relatório do mês ou de um período, com as observações da equipe."]],
  educacional: [
    ["educacional.academico", "Painel Acadêmico", "Turmas de pós, formações e Wainer Play: ativos, movimentações do mês e evolução.", [
      {pag: "academico/#movimentacoes", sel: "#main .atalhos, main .atalhos", opc: 1, tempo: 6000, t: "Ligado às outras telas", d: "O **nome do aluno** abre a ficha completa e os atalhos levam a Movimentações, Trancados e Cancelados. Na página da turma, há atalhos para a análise da turma e o Quem chamar."}]],
    ["educacional.cora", "Turmas e cursos", "Painel de turmas, turmas, cursos, edições, cronogramas, catálogo e professores. Quem cria e altera cadastros usa os botões **Novo** e **Editar** na própria tela.", [
      {pag: "cora/#cursos", sel: "#main [data-cad-novo], main [data-cad-novo]", opc: 1, tempo: 4000, t: "Criar e alterar aqui mesmo", d: "Não há mais um menu Cadastros: **Novo** fica ao lado da busca e **Editar** na ficha de cada curso, edição, turma, disciplina do cronograma e do catálogo. Só aparece para quem tem a função de criar e alterar cadastros."},
      {pag: "cora/#cursos", sel: "#main table.dt, main table.dt", opc: 1, tempo: 4000, t: "Tudo sobre o curso", d: "Clique num curso para abrir a página dele: números, turmas, agenda, professores, alunos, matrículas, Moodle, movimentações e financeiro."},
      {pag: "cora/#painel", sel: "#main .tc-grid, main .tc-grid, #main .cards, main .cards", opc: 1, tempo: 4000, t: "Análise da turma", d: "Clique numa turma para abrir a análise completa. No topo dela: **Editar turma**, **Cronograma** e **Evolução no Painel Acadêmico**."}]],
    ["educacional.alunos", "Alunos", "Busque um aluno e abra a ficha completa: matrículas, score, nível e movimentações.", [
      {sel: "#main .pn-niv, main .pn-niv", tempo: 6000, t: "Níveis da jornada (1 a 6)", d: "O nível diz **até onde o aluno já chegou** com a Wainer, pelo produto mais avançado que comprou: 1 Primeiro contato · 2 Eventos · 3 Cursos online · 4 Em formação · 5 Especialista · 6 Premium (Formação em TE). As estrelas ★ a ★★★ contam quantos produtos daquele tipo. O nível nunca cai."},
      {sel: "#main .pn-kpis .pn-k:nth-child(4), main .pn-kpis .pn-k:nth-child(4)", tempo: 2500, t: "Score Wainer (0 a 1000)", d: "Mostra **como o aluno está agora**, de 0 a 1000, juntando 4 pilares: **Adimplência**, **Engajamento** no Moodle, **Relacionamento** e **Estabilidade**. Os pesos mudam com o tipo de aluno (Pós, Formação ou EAD/Wainer Play). Faixas: 0–300 risco alto · 301–600 atenção · 601–800 bom · 801–1000 excelente. Na ficha de cada aluno, o selo **Score** abre a nota de cada pilar."},
      {pag: "cora/#jornada", sel: "#main .jn-escada, main .jn-escada", tempo: 6000, t: "Página Níveis da jornada", d: "Cada nível com quantos alunos tem, os graus por estrela e o **próximo passo** para oferecer a quem está nele. Score e nível são recalculados toda madrugada."},
      {pag: "cora/#movimentacoes", sel: "#main [data-f=origem], main select", opc: 1, tempo: 4000, t: "Todas as movimentações num lugar", d: "As registradas no Cora Wainer e as do CORA antigo ficam juntas. Use o filtro **Origem** para ver só um tipo; cada cartão mostra as etapas e o que falta."}]],
    ["educacional.novos", "Novos", "Tudo o que se cria no Educacional num lugar só: aluno, matrícula, movimentação, curso e turma.", [
      {pag: "cora/#novos", sel: "#main .nv-cards, main .nv-cards", tempo: 6000, t: "O que dá para criar", d: "Cada cartão abre um formulário guiado. Cartão apagado = falta a permissão (aparece qual). Cada campo diz **para que serve** e as etiquetas mostram **quais integrações** dependem dele (Vendas, Moodle, Sophia, Omie)."},
      {pag: "cora/#novos", sel: "#main .nv-roteiro, main .nv-roteiro", opc: 1, tempo: 6000, t: "Lançar curso ou turma nova", d: "A ordem que funciona: curso → turma → Moodle → **produto à venda** (a equipe de Sistemas liga o produto do Pipedrive/Hotmart no Mapeamento) → cronograma e calendário. Ao criar, a tela mostra o que ainda falta."}]],
    ["educacional.calendario", "Calendário educacional", "Aulas, lives, avaliações e práticas de todas as turmas, dia a dia. Em **Configurações** (no mesmo menu) ficam os tipos de evento, as regras de tarefas, os lembretes e a equipe.", [
      {pag: "cora/#conf-tipos", sel: "#main h1, main h1", opc: 1, tempo: 3000, t: "Configurações do calendário", d: "No mesmo menu do Calendário, o grupo **Configurações**: tipos de evento, regras de tarefas, lembretes e equipe. Só aparece para quem tem a função Configurações do calendário."}]],
    ["educacional.relacionamento", "Relacionamento com o Cliente", "**Quem chamar**: a fila do dia, com os urgentes primeiro, o motivo de cada aluno, **Ver matrículas** (todas as matrículas do aluno sem sair da lista), WhatsApp, ligação, e-mail e o registro do contato. Também tem **Contatos realizados**, o **Painel de indicadores** e **Como definimos quem chamar**, onde a equipe ajusta prazos, níveis e critérios da régua."],
    ["educacional.acompanhamento", "Engajamento e certificação", "Engajamento no Moodle por turma e aluno e quem já pode certificar. A documentação dos alunos fica na Secretaria."],
    ["educacional.secretaria", "Secretaria", "Documentos dos alunos, contratos do ZapSign, os **e-mails do educacional** (modelos, tipos e enviados) e os **códigos do Laboratório**.", [{pag: "cora/#email-modelos", sel: "#main .em-topo, main .em-topo", tempo: 6000, t: "E-mails do educacional", d: "Os e-mails que o Educacional envia aos alunos, por tipo. Clique num e-mail para **editar o texto**, **anexar arquivos**, escolher os **cursos e produtos** que recebem e mandar um **teste** para você."},
      {pag: "cora/#laboratorio", sel: "#main .kpis, main .kpis, #main h1", opc: 1, tempo: 3000, t: "Códigos do Laboratório", d: "As vagas de código do Laboratório Wainer: livres, enviadas e com aluno a identificar. Só para quem tem a função Códigos do Laboratório."}]],
    ["educacional.moodle", "Moodle", "O espelho do Moodle: **todos os cursos e coortes**, quem está em cada coorte e quais coortes inscrevem em cada curso. Atualiza de hora em hora (ou em **Sincronizar agora**).", [
      {pag: "cora/#moodle-coortes", sel: "#main .md-sync, main .md-sync", opc: 1, tempo: 5000, t: "Mudanças vão para o Moodle", d: "Quem tem permissão cria **curso** (em branco ou copiando outro) e **coorte**, altera os dois e **inclui ou tira pessoas** das coortes. Cada pedido chega ao Moodle em até 1 minuto e o aviso vem no sino."},
      {pag: "cora/#cad-moodle", sel: "#main h1, main h1", opc: 1, tempo: 3000, t: "Configurações das turmas", d: "**Programas do Moodle** (as categorias de cada turma, usadas no engajamento) e **Documentação no Moodle** (a tarefa de envio que o fluxo diário lê)."}]],
    ["educacional.pedagogico", "Pedagógico", "Os projetos de cada disciplina e curso, da orientação ao lançamento: etapas, professor, prazos e histórico.", [
      {pag: "cora/#ped-producao", sel: ".pd-kanban .col:first-child h3", tempo: 6000, t: "Produção (kanban)", d: "Cada coluna é uma etapa: Convite, Orientação, Materiais, Gravação, Edição, Moodle e Liberada. **Concluir etapa ›** passa o projeto para a próxima."},
      {pag: "cora/#ped-gravacoes", sel: ".pd-agbar", tempo: 6000, t: "Agenda de gravações", d: "A semana do estúdio. Presenciais em verde, remotas em roxo; choque de horário aparece em vermelho. Cada gravação marcada aqui vai sozinha para o **Google Agenda do estúdio**."},
      {pag: "cora/#ped-gravacoes", sel: ".pd-agbar .btn.primary", opc: 1, tempo: 3000, acao: "Abrir Marcar gravação", t: "Marcar uma gravação", d: "Escolha o projeto, o dia e o horário (Manhã, Tarde ou Integral). Dá para marcar vários dias de uma vez. Para mudar a data, use **Reagendar**: a antiga fica no histórico."}]],
    ["educacional.wainerplay", "Wainer Play", "A assinatura do Wainer Play à parte: assinantes, entradas, cancelamentos e trancamentos por mês, churn, motivos e acessos vencendo. Nas outras telas de saídas ele fica de fora (dá para incluir marcando **Incluir Wainer Play**)."],
    ["educacional.relatorios_listas", "Pesquisar e exportar", "Monte listas da base de dados do jeito que precisar e baixe em planilha.", [
      {sel: "#main .rl-sug, main .rl-sug", opc: 1, tempo: 2500, t: "Sugestões prontas", d: "Listas que a equipe mais usa, já montadas. Clique para abrir e mude o que quiser: filtros, colunas e ordem."},
      {sel: "#main .rl-fontes, main .rl-fontes", opc: 1, t: "Comece do zero", d: "Ou escolha a **base** (alunos, matrículas, títulos, pacientes…), filtre por qualquer coluna, escolha as colunas e **baixe em planilha**."},
      {sel: "#main .rl-salvos, main .rl-salvos", opc: 1, t: "Relatórios salvos", d: "Salve a lista que você montou para usar de novo: só para você, para o seu setor ou para a empresa toda."}]]],
  clinica: [
    ["clinica.minha_agenda", "Meu dia", "Para o psicólogo: as sessões de hoje e as próximas, se está aceitando novos pacientes, a Google Agenda e os repasses."],
    ["clinica.minha.agenda", "Minha agenda", "Suas sessões do dia e da semana, com os compromissos do Google em cinza. Toque numa sessão para marcar **Realizada** ou **Falta**; toque num horário vazio para fechá-lo."],
    ["clinica.minha.pacientes", "Meus pacientes", "Pacientes no seu nome ou que atenderam com você. Toque no paciente para ver o contato, o histórico e as próximas sessões."],
    ["clinica.minha.horarios", "Horários e vagas", "Marque os dias e horas em que atende e diga se aceita novos pacientes.", [
      {sel: "#main .mc-seg", opc: 1, tempo: 5000, t: "Novos pacientes", d: "**Aceitando**, **Só lista de espera** ou **Fechada para novos**. A recepção vê o aviso ⏳ ou 🔒 ao lado do seu nome na hora de marcar."}]],
    ["clinica.minha.repasses", "Meus repasses", "O caminho de cada sessão até o dinheiro: **atendida → paga pelo paciente → fechada → recebida**."],
    ["clinica.minha.google", "Google Agenda", "Conecte a sua Google Agenda para os seus compromissos aparecerem aqui e ninguém marcar paciente por cima deles.", [
      {sel: "#main [data-mc-gcon]", opc: 1, tempo: 5000, t: "Conectar", d: "Clique em **Conectar minha Google Agenda**. Não precisa de senha: usa a sua conta @wainerpsicologia.com.br. Em até 15 minutos os compromissos aparecem."},
      {sel: "#main .mc-sw", opc: 1, t: "O que fazer com ela", d: "**Mostrar** os compromissos na sua agenda (só você vê o título), **avisar a recepção** (ela vê só \"ocupado no Google\") e **enviar as sessões** para o seu Google."}]],
    ["clinica.agenda", "Agenda da clínica", "A agenda de todos os profissionais: marcar, remarcar, confirmar pelo WhatsApp e registrar o que aconteceu.", [
      {sel: "#main .ag-visoes", tempo: 6000, t: "Jeitos de ver", d: "**Dia** e **Semana** mostram a grade. **Lista e lote** registra várias sessões de uma vez. **Sem registro** (número vermelho) são sessões que já passaram sem o que aconteceu marcado: zere essa lista todo dia."},
      {sel: "#main .ag-nav", opc: 1, t: "Trocar o dia", d: "**‹ ›** voltam e avançam, **Hoje** volta para hoje e, clicando na data, você escolhe o dia no calendário."},
      {sel: "#main .ag-pros", opc: 1, t: "Profissionais", d: "Clique num nome para ver só a agenda dele. **Todos os ativos** mostra todos. 🔒 e ⏳: não está aceitando novos pacientes."},
      {sel: "#main .ag-wrap, #main .ag-sem", opc: 1, t: "A grade", d: "Clique num **horário vazio** para marcar ali, ou numa **sessão** para confirmar pelo WhatsApp e marcar Realizada, Falta ou Desmarcar. Fundo branco: horário em que o profissional atende; listrado: fechado."},
      {sel: "#main .leg-st", opc: 1, t: "Cores e ícones", d: "🕒 agendada · ✈ confirmação pedida · ✔ confirmada · ✅ realizada · ✖ falta sem aviso · ! falta justificada. **Realizada** e **falta sem aviso** viram cobrança."},
      {sel: "#main .ag-acoes [data-nova-sessao]", opc: 1, acao: "Abrir Marcar sessão", t: "Marcar uma consulta", d: "Paciente (2 letras do nome), serviço, um **horário livre**, sala e **Marcar sessão**. O valor vem sozinho do preço do paciente. Pode abrir para conhecer e fechar sem salvar."}]],
    ["clinica.pacientes", "Pacientes", "Cadastro dos pacientes, o preço da sessão de cada um, as sessões e as contas.", [
      {sel: "#pac-q", tempo: 5000, t: "Achar um paciente", d: "Digite o nome, o CPF ou o telefone. De qualquer tela, a busca do alto (Ctrl K) também acha o paciente."},
      {sel: "#main .pac-form", opc: 1, t: "Formulário para o paciente", d: "**Copiar link** e mande ao paciente novo pelo WhatsApp: ele preenche sozinho e o cadastro entra aqui e no Omie. Os envios aparecem neste quadro para você conferir."},
      {sel: "#main [data-novo-paciente]", opc: 1, t: "Cadastrar pela recepção", d: "Nome, CPF válido e WhatsApp. Em \"Atendimento, cobrança e observações\", escolha **Por sessão** ou **Mensal**."},
      {sel: "#main tr.lin", opc: 1, t: "Ficha e preço da sessão", d: "Clique no paciente. Na aba **Valores por serviço**, **+ Valor por serviço** coloca o preço da sessão dele; **Mudar valor** faz o reajuste a partir de uma data."}]],
    ["clinica.financeiro", "Financeiro da clínica", "Resumo do mês, cobranças, recebimentos, nota fiscal pelo Omie e repasse dos psicólogos.", [
      {sel: "#main .kpis", opc: 1, tempo: 5000, t: "Resumo do mês", d: "Sessões realizadas, faltas, produção, recebido e o que está em aberto. A tabela de baixo mostra cada profissional."},
      {pag: "clinica/#cobrancas", sel: "#main .tblw", opc: 1, tempo: 5000, t: "Cobranças", d: "Quem está devendo. **Receber** registra o pagamento (Pix, cartão, dinheiro…); **WhatsApp** abre a mensagem de cobrança pronta com a chave Pix."},
      {pag: "clinica/#faturamento", sel: "#main [data-fat-gerar]", opc: 1, tempo: 5000, t: "Nota fiscal (Omie)", d: "No início do mês: **Gerar / atualizar** o mês anterior, **Fechar os abertos**, emitir no Omie e anotar o número da nota."},
      {pag: "clinica/#repasses", sel: "#main .bar", opc: 1, tempo: 5000, t: "Repasse dos psicólogos", d: "Escolha a quinzena, confira em **Ver sessões**, clique em **Fechar** e, depois da transferência, em **Marcar pago**."}]],
    ["clinica.cadastros", "Cadastros e configurações", "Profissionais e horários, férias, regras de repasse, serviços com o preço padrão, salas e as mensagens do WhatsApp.", [
      {pag: "clinica/#cadastros", sel: "#main [data-pro-novo]", opc: 1, tempo: 5000, t: "Profissionais", d: "**+ Novo profissional** e, no perfil, os horários de atendimento, os horários fechados e o repasse. O e-mail de login do CORA Wainer precisa estar no cadastro para o psicólogo ver a área dele."},
      {pag: "clinica/#cadastros/servicos", sel: "#main [data-cad-novo]", opc: 1, tempo: 5000, t: "Serviços e preço padrão", d: "**+ Cadastrar**: nome, duração e **valor padrão**. O preço do paciente (na ficha dele) vale antes do padrão."},
      {pag: "clinica/#cadastros/config", sel: "#f-cfg", opc: 1, tempo: 5000, t: "Cobrança e agenda", d: "Chave Pix, dia de vencimento do mensal, horário da agenda e o texto das mensagens de confirmação e de cobrança."}]],
    ["clinica.relatorios_listas", "Pesquisar e exportar", "Monte listas da base de dados do jeito que precisar e baixe em planilha.", [
      {sel: "#main .rl-sug, main .rl-sug", opc: 1, tempo: 2500, t: "Sugestões prontas", d: "Listas que a equipe mais usa, já montadas. Clique para abrir e mude o que quiser: filtros, colunas e ordem."},
      {sel: "#main .rl-fontes, main .rl-fontes", opc: 1, t: "Comece do zero", d: "Ou escolha a **base** (alunos, matrículas, títulos, pacientes…), filtre por qualquer coluna, escolha as colunas e **baixe em planilha**."},
      {sel: "#main .rl-salvos, main .rl-salvos", opc: 1, t: "Relatórios salvos", d: "Salve a lista que você montou para usar de novo: só para você, para o seu setor ou para a empresa toda."}]]],
  financeiro: [
    ["financeiro.caixa", "Caixa Wainer", "Saldos dos bancos, contas a pagar, previsão e fechamento do mês pelo Omie."],
    ["financeiro.receber", "Contas a Receber", "Cobrança dos alunos: fila, régua de mensagens, acordos e trancamentos."],
    ["financeiro.titulos", "Títulos a receber", "Tudo o que está em aberto, do CORA e do Omie, por origem e por mês."],
    ["financeiro.relatorios_listas", "Pesquisar e exportar", "Monte listas da base de dados do jeito que precisar e baixe em planilha.", [
      {sel: "#main .rl-sug, main .rl-sug", opc: 1, tempo: 2500, t: "Sugestões prontas", d: "Listas que a equipe mais usa, já montadas. Clique para abrir e mude o que quiser: filtros, colunas e ordem."},
      {sel: "#main .rl-fontes, main .rl-fontes", opc: 1, t: "Comece do zero", d: "Ou escolha a **base** (alunos, matrículas, títulos, pacientes…), filtre por qualquer coluna, escolha as colunas e **baixe em planilha**."},
      {sel: "#main .rl-salvos, main .rl-salvos", opc: 1, t: "Relatórios salvos", d: "Salve a lista que você montou para usar de novo: só para você, para o seu setor ou para a empresa toda."}]]],
  diretoria: [
    ["diretoria.painel", "Painel da Diretoria", "Os principais números de vendas e do educacional em gráficos."],
    ["diretoria.vendas", "Vendas do mês", "O painel de vendas do Comercial, completo."],
    ["diretoria.academico", "Painel Acadêmico", "O painel do Educacional: turmas, ativos e movimentações."],
    ["diretoria.score", "Score e níveis", "O manual completo de como o Score Wainer (0 a 1000) e o nível da jornada (1 a 6) de cada aluno são calculados."],
    ["diretoria.relatorios_listas", "Pesquisar e exportar", "Monte listas da base de dados do jeito que precisar e baixe em planilha.", [
      {sel: "#main .rl-sug, main .rl-sug", opc: 1, tempo: 2500, t: "Sugestões prontas", d: "Listas que a equipe mais usa, já montadas. Clique para abrir e mude o que quiser: filtros, colunas e ordem."},
      {sel: "#main .rl-fontes, main .rl-fontes", opc: 1, t: "Comece do zero", d: "Ou escolha a **base** (alunos, matrículas, títulos, pacientes…), filtre por qualquer coluna, escolha as colunas e **baixe em planilha**."},
      {sel: "#main .rl-salvos, main .rl-salvos", opc: 1, t: "Relatórios salvos", d: "Salve a lista que você montou para usar de novo: só para você, para o seu setor ou para a empresa toda."}]]],
  administrativo: [
    ["administrativo.painel", "Resultados", "O relatório mensal da manutenção: custo total, obras fora da rotina separadas, gasto por mês, setor, categoria, local e prestador. Baixe os slides prontos em PowerPoint."],
    ["administrativo.projecao", "Projeção do ano", "Realizado e previsto mês a mês até dezembro, comparado com o teto do ano. Escolha o mês das etapas sem previsão direto daqui."],
    ["administrativo.obras", "Projetos", "Cada projeto tem a sua página: a ideia e o planejamento, as etapas com os orçamentos dos prestadores, o que já foi realizado, os pagamentos e o andamento. Em Todas as etapas você vê tudo como na planilha de orçamentos."],
    ["administrativo.servicos", "Serviços realizados", "As manutenções de cada mês: problema, o que foi feito, prestador, valores, nota fiscal e setor."],
    ["administrativo.notas", "Notas e materiais", "Lance a nota item a item e divida cada item entre serviços, setores e áreas."]],
  integracoes: [
    ["integracoes.mapa", "Mapa de integrações", "Os sistemas ligados ao n8n, os fluxos e os erros e pendências das automações."],
    ["integracoes.saude", "Saúde dos sistemas", "Se o CORA, o Supabase, o n8n e o Moodle estão no ar, quanto usamos do banco e se as informações estão protegidas."],
    ["integracoes.mapeamento", "Mapeamento do CORA", "Cada produto uma vez só, com os nomes e códigos dele no Pipedrive, Hotmart, Sophia, Moodle, Omie e demais sistemas."],
    ["integracoes.projetos", "Projetos", "Projetos da Wainer com fases, tarefas, prazos e responsáveis."]]
};

/* tours de fora deste arquivo (treino.js): id → {passos, obrig, previa, aoFechar} */
const EXTRA = {};
const obrig = () => !!(T && EXTRA[T.id] && EXTRA[T.id].obrig);

/* ---------- permissões ---------- */
let EU = null;
const euPronto = (async () => { try{ EU = await P.eu(); }catch(_){} return EU; })();
const perms = () => (EU && EU.ativo && EU.permissoes) || [];
const setoresComTour = () => P.setoresVisiveis(perms()).filter(s => TELAS[s.id] && P.paginasVisiveis(perms(), s).some(p => TELAS[s.id].some(x => x[0] === p.id)));

function passos(id){
  if(EXTRA[id]) return EXTRA[id].passos;
  if(id === "portal") return PORTAL.filter(s => !s.perm || P.tem(perms(), s.perm)).map(s => Object.assign({pag: ""}, s));
  const S = P.SETORES.find(s => s.id === id); if(!S) return [];
  const vis = P.paginasVisiveis(perms(), S);
  const l = [
    {pag: "#" + id, t: S.nome, d: S.desc + " Vamos ver onde fica cada coisa."},
    {pag: "#" + id, sel: "#home-main .atalhos", t: "Telas do setor", d: "Cada cartão abre uma tela do setor. As mesmas telas ficam no menu."},
    {pag: "#" + id, sel: "#nav", menu: 1, t: "Menu do setor", d: "O setor em que você está fica aberto no menu. Os outros setores abrem ali mesmo: clique no nome para ver as telas, sem sair desta página."},
    S.visoes ? {pag: "#" + id, sel: ".setor-visao", opc: 1, t: "Visões", d: "Este setor tem visões diferentes. Troque aqui; o CORA Wainer lembra neste aparelho."} : null,
    {pag: "#" + id, sel: "#ferr-sec", opc: 1, t: "Ferramentas do setor", d: "Links para os sistemas de fora que o setor usa. Também aparecem no menu."}
  ].filter(Boolean);
  (TELAS[id] || []).forEach(([pid, nome, d, extras]) => {
    const p = vis.find(x => x.id === pid); if(!p) return;
    l.push({pag: p.href, sel: ITEM_ATUAL, menu: 1, t: nome, d: d, espera: 600, tela: pid});
    (extras || []).forEach(x => l.push(Object.assign({pag: p.href}, x)));
    l.push({pag: (extras && extras.length && extras[extras.length - 1].pag) || p.href, sel: SUBMENU, menu: 1, opc: 1, t: "Abas de " + nome, d: "As partes desta tela ficam neste submenu. Clique para trocar de aba."});
  });
  const man = vis.find(p => p.ajuda);
  const ultima = l[l.length - 1].pag;
  if(man) l.push({pag: ultima, sel: '#shell-nav a[href$="' + man.href + '"], #nav a[href$="' + man.href + '"], .psb-pags a[href$="' + man.href + '"]', menu: 1, t: "Manual e dúvidas", d: "Ficou com dúvida? Aqui tem passo a passo, perguntas frequentes e o manual completo do setor."});
  l.push({pag: ultima, fim: 1, t: "Tour concluído: " + S.nome, d: "Você pode refazer este tour pelo botão **Tour** na página do setor ou pela busca."});
  return l;
}

/* ---------- navegação entre páginas ---------- */
const alvoUrl = pag => new URL(pag || "", ROOT);
const caminho = u => (u.pathname.replace(/index\.html$/, "") + u.search);
function naPagina(pag){
  const u = alvoUrl(pag), aqui = new URL(location.href);
  if(caminho(u) !== caminho(aqui)) return "outra";
  const h = u.hash.replace(/^#\/?/, ""), ha = aqui.hash.replace(/^#\/?/, "");
  if(pag === "" && ha && !/^type=/.test(ha)) return "hash";
  if(h && ha.split("/")[0] !== h.split("/")[0] && ha !== h) return "hash";
  return "ok";
}

/* ---------- desenho ---------- */
const CSS = `
.ptt-bloq{position:fixed;inset:0;z-index:2147483000;background:transparent}
.ptt-luz{position:fixed;z-index:2147483001;border-radius:12px;pointer-events:none;box-shadow:0 0 0 4px #ffd166,0 0 0 9999px rgba(4,22,28,.62);transition:left .28s cubic-bezier(.2,.8,.2,1),top .28s cubic-bezier(.2,.8,.2,1),width .28s,height .28s}
.ptt-luz::after{content:"";position:absolute;inset:-4px;border-radius:14px;border:3px solid #ffd166;animation:ptt-pulso 1.6s ease-out infinite}
.ptt-luz.vazia{box-shadow:0 0 0 9999px rgba(4,22,28,.62);width:0!important;height:0!important}.ptt-luz.vazia::after{display:none}
@keyframes ptt-pulso{0%{opacity:.9;transform:scale(1)}100%{opacity:0;transform:scale(1.12)}}
.ptt-seta{position:fixed;z-index:2147483002;width:54px;height:54px;color:#ffd166;pointer-events:none;filter:drop-shadow(0 3px 6px rgba(0,0,0,.45))}
.ptt-seta svg{width:100%;height:100%;animation:ptt-quica .9s ease-in-out infinite alternate}
@keyframes ptt-quica{from{transform:translateX(-7px)}to{transform:translateX(3px)}}
.ptt-card{position:fixed;z-index:2147483003;width:min(340px,calc(100vw - 24px));background:var(--superficie,#fff);color:var(--texto,#073f3e);border-radius:18px;padding:16px 16px 14px;box-shadow:0 24px 60px -12px rgba(0,0,0,.55);font:inherit;font-family:var(--corpo,system-ui,sans-serif);transition:left .28s cubic-bezier(.2,.8,.2,1),top .28s cubic-bezier(.2,.8,.2,1)}
.ptt-card .ptt-k{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:var(--texto-suave,#5b6f6e);margin-bottom:6px}
.ptt-card .ptt-k i{flex:1;height:5px;border-radius:9px;background:var(--superficie-2,#eef1ef);overflow:hidden}.ptt-card .ptt-k i b{display:block;height:100%;background:var(--marca,#21776a);border-radius:9px;transition:width .3s}
.ptt-card h3{margin:2px 0 6px;font-size:17px;line-height:1.25;font-family:var(--display,inherit)}
.ptt-card p{margin:0;font-size:14px;line-height:1.5}
.ptt-l{margin:8px 0 0;padding-left:18px;font-size:13.5px;line-height:1.45}.ptt-l li{margin:0 0 5px}
.ptt-pe{display:flex;align-items:center;gap:8px;margin-top:14px}
.ptt-pe .ptt-pular{margin-right:auto;background:none;border:0;padding:6px 2px;color:var(--texto-suave,#5b6f6e);font:inherit;font-size:13px;cursor:pointer;text-decoration:underline}
.ptt-pe button.b{font:inherit;font-weight:700;font-size:14px;padding:8px 14px;border-radius:11px;border:1px solid var(--linha,#d9e0dd);background:var(--superficie,#fff);color:inherit;cursor:pointer}
.ptt-pe button.b.p{background:var(--marca,#21776a);border-color:var(--marca,#21776a);color:#fff}
.ptt-faz{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin-top:12px;font:inherit;font-weight:700;font-size:14px;padding:10px 12px;border-radius:12px;border:2px dashed var(--marca,#21776a);background:color-mix(in srgb,var(--marca,#21776a) 10%,var(--superficie,#fff));color:var(--marca,#21776a);cursor:pointer}
.ptt-faz svg{width:18px;height:18px;flex:none}
.ptt-faz:hover{background:color-mix(in srgb,var(--marca,#21776a) 18%,var(--superficie,#fff))}
.ptt-dica{display:block;margin-top:6px;font-size:12.5px;color:var(--texto-suave,#5b6f6e)}
.ptt-luz.clica{cursor:pointer}
.ptt-pausa{position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147483003;display:flex;align-items:center;gap:8px;padding:8px 8px 8px 14px;border-radius:999px;background:#0b3b3a;color:#fff;box-shadow:0 14px 40px -10px rgba(0,0,0,.6);font-size:13.5px;font-weight:700;animation:ptt-sobe .3s cubic-bezier(.2,.8,.2,1);max-width:calc(100vw - 24px);white-space:nowrap}
.ptt-pausa button{font:inherit;font-weight:700;font-size:13px;border:0;border-radius:999px;padding:7px 12px;cursor:pointer}
.ptt-pausa .c{background:#ffd166;color:#3a2405}.ptt-pausa .x{background:rgba(255,255,255,.14);color:#fff}
.ptt-acoes{display:grid;gap:6px;margin-top:12px}
.ptt-acoes button{display:flex;align-items:center;gap:8px;text-align:left;font:inherit;font-weight:700;font-size:14px;padding:9px 12px;border-radius:12px;border:1px solid var(--linha,#d9e0dd);background:var(--superficie-2,#f4f6f5);color:inherit;cursor:pointer}
.ptt-acoes button svg{width:18px;height:18px;flex:none;color:var(--marca,#21776a)}
.ptt-acoes button:hover{border-color:var(--marca,#21776a)}
.ptt-convite{position:fixed;right:16px;bottom:16px;z-index:2147482990;width:min(320px,calc(100vw - 32px));background:var(--superficie,#fff);color:var(--texto,#073f3e);border:1px solid var(--linha,#d9e0dd);border-radius:18px;padding:14px;box-shadow:0 18px 50px -14px rgba(0,0,0,.45);animation:ptt-sobe .35s cubic-bezier(.2,.8,.2,1)}
.ptt-convite b{display:block;font-size:15px;margin-bottom:4px}.ptt-convite p{margin:0 0 10px;font-size:13.5px;line-height:1.45;color:var(--texto-suave,#5b6f6e)}
.ptt-convite div{display:flex;gap:8px;justify-content:flex-end}
@keyframes ptt-sobe{from{transform:translateY(20px);opacity:0}to{transform:none;opacity:1}}
.ptt-btn{display:inline-flex;align-items:center;gap:7px}
@media (prefers-reduced-motion: reduce){.ptt-luz,.ptt-card{transition:none}.ptt-luz::after,.ptt-seta svg{animation:none}}
`;
function css(){ if(document.getElementById("ptt-css")) return; const s = document.createElement("style"); s.id = "ptt-css"; s.textContent = CSS; document.head.appendChild(s); }
const SETA = '<svg viewBox="0 0 48 48" fill="currentColor"><path d="M4 20h24V8l18 16-18 16V28H4z" stroke="rgba(0,0,0,.35)" stroke-width="1.5" stroke-linejoin="round"/></svg>';

let T = null; // {id, l, i, els, abriuMenu}
function visivel(el){ if(!el) return false; const r = el.getBoundingClientRect(); if(r.width < 4 || r.height < 4) return false; const st = getComputedStyle(el); return st.visibility !== "hidden" && st.display !== "none"; }
function achar(sel){ for(const s of sel.split(/\s*,\s*(?![^\[]*\])/)){ let l; try{ l = document.querySelectorAll(s); }catch(_){ continue; } for(const el of l) if(visivel(el)) return el; } return null; }
function esperar(sel, ms){ return new Promise(res => { const t0 = Date.now(); const f = () => { const el = achar(sel); if(el) return res(el); if(Date.now() - t0 > ms) return res(null); setTimeout(f, 150); }; f(); }); }
function noMenu(el){ return !!(el && el.closest && el.closest(".side, #side, #shell-side, .rail")); }
function abrirMenu(sim){
  if(!estreito()) return;
  if(sim){ document.body.classList.add("menu"); document.documentElement.classList.add("railopen"); T.abriuMenu = true; }
  else if(T && T.abriuMenu){ document.body.classList.remove("menu"); document.documentElement.classList.remove("railopen"); T.abriuMenu = false; }
}

function montar(){
  css();
  if(T.els) return;
  const bloq = document.createElement("div"); bloq.className = "ptt-bloq";
  const luz = document.createElement("div"); luz.className = "ptt-luz vazia";
  const seta = document.createElement("div"); seta.className = "ptt-seta"; seta.innerHTML = SETA; seta.hidden = true;
  const card = document.createElement("div"); card.className = "ptt-card"; card.setAttribute("role", "dialog"); card.setAttribute("aria-live", "polite");
  document.body.append(bloq, luz, seta, card);
  T.els = {bloq, luz, seta, card};
  bloq.addEventListener("click", e => { e.stopPropagation(); e.preventDefault();
    // tocar no lugar destacado faz a ação do passo, como se o tour não estivesse na frente
    const st = T && T.l[T.i], el = T && T.alvo; if(!st || !st.acao || !el) return;
    const r = el.getBoundingClientRect(); if(e.clientX >= r.left - 6 && e.clientX <= r.right + 6 && e.clientY >= r.top - 6 && e.clientY <= r.bottom + 6) fazer();
  });
  card.addEventListener("click", e => {
    e.stopPropagation();
    const b = e.target.closest("button"); if(!b) return;
    if(b.dataset.ptt === "prox") ir(T.i + 1);
    else if(b.dataset.ptt === "volta") ir(T.i - 1);
    else if(b.dataset.ptt === "pular" || b.dataset.ptt === "fim") fechar(true, b.dataset.ptt === "fim");
    else if(b.dataset.ptt === "rever") ir(0);
    else if(b.dataset.ptt === "faz") fazer();
    else if(b.dataset.ptt === "irtour"){ const [tid, tela] = T.l[T.i].irTour; lsSet(FEITO(T.id), "1"); fechar(true); const l = passos(tid), i = Math.max(0, l.findIndex(x => x.tela === tela)); iniciar(tid, i); }
    else if(b.dataset.tourSetor){ const id = b.dataset.tourSetor; fechar(true); iniciar(id); }
  });
  addEventListener("resize", posicionar); addEventListener("scroll", posicionar, true);
  document.addEventListener("keydown", teclas, true);
}
function teclas(e){
  if(!T || !T.els || T.pausa) return;
  if(e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); if(!obrig()) fechar(true); }
  else if(e.key === "ArrowRight" || e.key === "Enter"){ if(e.key === "Enter" && e.target.closest && e.target.closest(".ptt-card button")) return; e.preventDefault(); e.stopPropagation(); if(obrig() && (T.i + 1 >= T.l.length || (T.l[T.i].exige && T.alvo))) return; ir(T.i + 1); }
  else if(e.key === "ArrowLeft"){ e.preventDefault(); e.stopPropagation(); ir(T.i - 1); }
}
function fechar(feito, concluiu){
  if(!T) return;
  const x = EXTRA[T.id];
  if(feito) lsSet(FEITO(T.id), "1");
  abrirMenu(false);
  if(T.els) Object.values(T.els).forEach(x => x.remove());
  pausaPill(false); clearInterval(T.vigia);
  removeEventListener("resize", posicionar); removeEventListener("scroll", posicionar, true); document.removeEventListener("keydown", teclas, true);
  T = null; ssSet(null);
  if(x && x.aoFechar) x.aoFechar(!!concluiu);
}

async function ir(i){
  if(!T) return;
  if(i >= T.l.length){ fechar(true); return; }
  if(i < 0) i = 0;
  const dir = i >= T.i ? 1 : -1;
  T.i = i; const s = T.l[i];
  const onde = naPagina(s.pag);
  if(onde === "outra"){ ssSet({id: T.id, i, ts: Date.now()}); abrirMenu(false); location.href = alvoUrl(s.pag).href; return; }
  if(onde === "hash"){ const u = alvoUrl(s.pag); if(location.hash !== u.hash){ location.hash = u.hash || ""; if(!u.hash) history.replaceState(null, "", location.pathname + location.search); } }
  ssSet({id: T.id, i, ts: Date.now()});
  montar();
  const meu = T.i;
  T.alvo = null; pintar(s, true);
  if(s.antes){ await s.antes(); if(!T || T.i !== meu) return; }
  if(s.sel){
    if(s.menu) abrirMenu(true); else abrirMenu(false);
    if(s.espera) await new Promise(r => setTimeout(r, s.espera));
    const el = await esperar(s.sel, s.tempo || (s.opc ? 2500 : 7000));
    if(!T || T.i !== meu) return;
    if(!el && s.opc){ ir(i + dir); return; }
    T.alvo = el;
    if(el){ if(!noMenu(el) || estreito()) el.scrollIntoView({block: "center", inline: "nearest", behavior: "auto"}); else el.scrollIntoView({block: "nearest"}); }
  } else abrirMenu(false);
  pintar(s, false);
}

function pintar(s, carregando){
  const {card} = T.els, n = T.l.length, k = T.i + 1;
  const acoes = s.fim && T.id === "portal" ? setoresComTour().map(x => '<button type="button" data-tour-setor="' + esc(x.id) + '">' + P.icon(x.id) + 'Setor ' + esc(x.nome) + '</button>').join("") : "";
  card.innerHTML = '<div class="ptt-k"><span>' + k + ' de ' + n + '</span><i><b style="width:' + Math.round(k / n * 100) + '%"></b></i></div>'
    + '<h3>' + esc(s.t) + '</h3><p>' + (carregando && s.sel ? 'Procurando na tela…' : md(s.d)) + '</p>'
    + (s.lista && !(carregando && s.sel) ? (s.num ? '<ol' : '<ul') + ' class="ptt-l">' + s.lista.map(x => '<li>' + md(x) + '</li>').join("") + (s.num ? '</ol>' : '</ul>') : '')
    + (s.acao && !carregando && T.alvo ? '<button type="button" class="ptt-faz" data-ptt="faz">' + P.icon("seta") + esc(s.acao) + (s.fica ? '' : ' para mim') + '</button><span class="ptt-dica">Ou toque você mesmo no botão destacado.' + (s.fica || s.direto ? '' : ' O tour continua quando você fechar.') + '</span>' : '')
    + (s.irTour ? '<button type="button" class="ptt-faz" data-ptt="irtour">' + P.icon("seta") + esc(s.irRotulo || "Ver agora") + '</button><span class="ptt-dica">Depois você volta ao CORA Wainer pelo Início.</span>' : '')
    + (acoes ? '<div class="ptt-acoes">' + acoes + '</div>' : '')
    + '<div class="ptt-pe">' + (s.fim ? '' : obrig() ? (EXTRA[T.id].previa ? '<button type="button" class="ptt-pular" data-ptt="pular">Sair da prévia</button>' : '<span style="margin-right:auto"></span>') : '<button type="button" class="ptt-pular" data-ptt="pular">Pular tour</button>')
    + (s.rever ? '<button type="button" class="b" data-ptt="rever">Rever</button>' : T.i > 0 ? '<button type="button" class="b" data-ptt="volta">Voltar</button>' : (s.fim ? '' : ''))
    + (s.fim ? '<button type="button" class="b p" data-ptt="fim" style="margin-left:auto">' + esc(s.botao || "Concluir") + '</button>' : s.exige && !carregando && T.alvo ? '' : '<button type="button" class="b p" data-ptt="prox">' + (k === n - 1 && T.l[n - 1].fim ? 'Próximo' : 'Próximo') + '</button>') + '</div>';
  if(!carregando){ const b = card.querySelector('[data-ptt="prox"],[data-ptt="fim"]'); if(b) try{ b.focus({preventScroll: true}); }catch(_){} }
  posicionar();
}

function posicionar(){
  if(!T || !T.els) return;
  const {luz, seta, card} = T.els, el = T.alvo, vw = innerWidth, vh = innerHeight, G = 64, M = 12;
  const cw = card.offsetWidth, ch = card.offsetHeight;
  if(!el || !visivel(el)){
    luz.classList.add("vazia"); luz.style.left = vw / 2 + "px"; luz.style.top = vh / 2 + "px"; seta.hidden = true;
    card.style.left = Math.max(M, (vw - cw) / 2) + "px"; card.style.top = Math.max(M, (vh - ch) / 2) + "px"; return;
  }
  const r0 = el.getBoundingClientRect(), pad = 6;
  const r = {left: Math.max(4, r0.left - pad), top: Math.max(4, r0.top - pad), right: Math.min(vw - 4, r0.right + pad), bottom: Math.min(vh - 4, r0.bottom + pad)};
  r.w = r.right - r.left; r.h = r.bottom - r.top;
  const stp = T.l[T.i]; luz.classList.toggle("clica", !!(stp && stp.acao));
  luz.classList.remove("vazia"); Object.assign(luz.style, {left: r.left + "px", top: r.top + "px", width: r.w + "px", height: r.h + "px"});
  const cabe = {
    dir: vw - r.right >= cw + G + M, esq: r.left >= cw + G + M,
    baixo: vh - r.bottom >= ch + G + M, cima: r.top >= ch + G + M
  };
  const ordem = noMenu(el) && !estreito() ? ["dir", "baixo", "cima", "esq"] : ["baixo", "cima", "dir", "esq"];
  const lado = ordem.find(x => cabe[x]);
  const cl = (v, a, b) => Math.min(Math.max(v, a), b);
  let x, y, sx, sy, rot;
  if(lado === "dir" || lado === "esq"){
    y = cl(r.top + r.h / 2 - ch / 2, M, vh - ch - M);
    x = lado === "dir" ? r.right + G : r.left - G - cw;
    sy = cl(r.top + r.h / 2, M + 27, vh - M - 27) - 27; sx = lado === "dir" ? r.right + 6 : r.left - 60; rot = lado === "dir" ? 180 : 0;
  } else if(lado === "baixo" || lado === "cima"){
    x = cl(r.left + r.w / 2 - cw / 2, M, vw - cw - M);
    y = lado === "baixo" ? r.bottom + G : r.top - G - ch;
    sx = cl(r.left + r.w / 2, M + 27, vw - M - 27) - 27; sy = lado === "baixo" ? r.bottom + 6 : r.top - 60; rot = lado === "baixo" ? 270 : 90;
  } else {
    // alvo grande: cartão por cima, no canto de baixo, e a seta apontando para cima, para dentro do destaque
    x = cl(r.left + r.w / 2 - cw / 2, M, vw - cw - M); y = vh - ch - M;
    sx = cl(r.left + r.w / 2, M + 27, vw - M - 27) - 27; sy = Math.max(r.top + 10, y - 62); rot = 270;
  }
  card.style.left = x + "px"; card.style.top = y + "px";
  seta.hidden = false; seta.style.left = sx + "px"; seta.style.top = sy + "px"; seta.style.transform = "rotate(" + rot + "deg)";
}

/* ---------- passos com ação: o tour faz (ou deixa a pessoa fazer) e pausa enquanto a tela aberta estiver na frente ---------- */
const ABERTO = 'dialog[open], #av-dr:not([hidden]), .pt-pop:not([hidden])';
const algoAberto = () => [...document.querySelectorAll(ABERTO)].some(x => !x.closest(".ptt-card") && visivel(x));
function mostrarTour(sim){ if(T && T.els) Object.values(T.els).forEach(x => x.style.display = sim ? "" : "none"); }
function pausaPill(sim){
  const v = document.querySelector(".ptt-pausa"); if(v) v.remove();
  if(!sim) return;
  const d = document.createElement("div"); d.className = "ptt-pausa";
  d.innerHTML = '<span>Tour em pausa</span><button type="button" class="c">Continuar o tour</button><button type="button" class="x" aria-label="Encerrar o tour">×</button>';
  d.querySelector(".c").onclick = () => retomar(true);
  d.querySelector(".x").onclick = () => fechar(true);
  document.body.appendChild(d);
}
function retomar(fecharAberto){
  if(!T || !T.pausa) return;
  clearInterval(T.vigia); T.pausa = false; pausaPill(false);
  if(fecharAberto){ document.querySelectorAll("dialog[open]").forEach(d => { if(!d.closest(".ptt-card")) try{ d.close(); }catch(_){} }); const x = document.querySelector("#av-dr:not([hidden]) .av-x, #av-x"); if(x) x.click(); document.querySelectorAll(".pt-pop:not([hidden])").forEach(p => p.hidden = true); }
  mostrarTour(true); ir(T.i + 1);
}
function fazer(){
  if(!T || !T.alvo || T.pausa) return;
  const st = T.l[T.i], el = T.alvo, meu = T.i;
  mostrarTour(false); T.pausa = true;
  try{ el.click(); }catch(_){}
  // espera a tela abrir; se nada abrir (ex.: modo escuro), volta ao tour
  let abriu = false; const t0 = Date.now();
  T.vigia = setInterval(() => {
    if(!T || T.i !== meu){ clearInterval(T && T.vigia); return; }
    const a = algoAberto();
    if(a && !abriu){ abriu = true; if(!document.querySelector("dialog[open]")) pausaPill(true); return; }
    if(abriu && !a){ retomar(false); return; }
    if(!abriu && Date.now() - t0 > 1200){ clearInterval(T.vigia); T.pausa = false; mostrarTour(true); if(st.fica) pintar(st, false); else ir(T.i + 1); }
  }, 300);
}


/* ---------- boas-vindas de quem recebeu acesso prioritário (uma vez por aparelho), leva ao tour ---------- */
const BV = "pt_boasvindas_v1";
/* TESTE: para a Julia, abre sempre ao entrar no Início até o fim de 16/12/2026 (depois volta a abrir só uma vez) */
const testeBV = () => !!(EU && /^julia\.ribeiro@/i.test(EU.email || "")) && Date.now() < new Date("2026-12-17T00:00:00-03:00").getTime();
function boasVindas(){
  if(document.querySelector(".ptbv")) return;
  if(!document.getElementById("ptbv-css")){ const st = document.createElement("style"); st.id = "ptbv-css"; st.textContent = `
.ptbv{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:16px;background:rgba(4,30,29,.55);backdrop-filter:blur(3px);animation:ptbvF .25s ease}
.ptbv-c{width:min(520px,100%);max-height:calc(100dvh - 32px);overflow:auto;border-radius:22px;background:var(--superficie,#fffdf8);color:var(--texto,#073f3e);box-shadow:0 24px 70px rgba(0,0,0,.3);animation:ptbvS .35s cubic-bezier(.2,.9,.3,1.2)}
.ptbv-h{position:relative;padding:26px 26px 22px;color:#fff;background:linear-gradient(135deg,#073f3e 0%,#0e5a52 55%,#21776a 100%);overflow:hidden}
.ptbv-h::after{content:"";position:absolute;right:-60px;top:-60px;width:200px;height:200px;border-radius:50%;background:radial-gradient(circle,rgba(241,171,85,.35),transparent 70%)}
.ptbv-m{display:flex;align-items:center;gap:8px;font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#9ed86b}
.ptbv-m svg{width:26px;height:auto}
.ptbv-h h2{margin:12px 0 6px;font-size:25px;line-height:1.15;color:#fff}
.ptbv-h p{margin:0;font-size:14.5px;line-height:1.5;color:rgba(255,255,255,.86)}
.ptbv-tag{display:inline-flex;align-items:center;gap:6px;margin-top:12px;padding:4px 10px;border-radius:999px;background:#f1ab55;color:#3a2405;font-size:12px;font-weight:800}
.ptbv-b{padding:20px 26px 24px}
.ptbv-b > p{margin:0 0 14px;font-size:14.5px;line-height:1.55}
.ptbv-l{list-style:none;margin:0 0 16px;padding:0;display:flex;flex-direction:column;gap:10px}
.ptbv-l li{display:flex;gap:12px;align-items:flex-start;padding:11px 12px;border-radius:14px;background:var(--superficie-2,#f4efe5)}
.ptbv-l i{flex:none;display:grid;place-items:center;width:34px;height:34px;border-radius:10px;font-style:normal;font-size:17px}
.ptbv-l b{display:block;font-size:14px;margin-bottom:2px}
.ptbv-l span{font-size:13.3px;line-height:1.45;color:var(--texto-suave,#4b6461)}
.ptbv-ob{margin:0 0 18px!important;font-weight:700;color:var(--marca,#21776a)}
.ptbv-a{display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end}
.ptbv-a button{font:inherit;font-weight:800;font-size:14px;padding:11px 16px;border-radius:12px;cursor:pointer;border:1px solid var(--linha,#d9e0dd);background:transparent;color:var(--texto,#073f3e)}
.ptbv-a .p{background:var(--marca,#21776a);border-color:var(--marca,#21776a);color:#fff;box-shadow:0 6px 16px rgba(33,119,106,.3)}
.ptbv-a .p:hover{filter:brightness(1.07)}
@media (max-width:520px){.ptbv-l li{padding:9px 10px}.ptbv-l span{font-size:12.8px}.ptbv-b > p{font-size:14px}.ptbv-h{padding:22px 20px 18px}.ptbv-h h2{font-size:22px}.ptbv-b{padding:18px 20px 20px}.ptbv-a button{flex:1 1 100%;padding:10px 14px}.ptbv-a{position:sticky;bottom:-20px;margin:0 -20px -20px;padding:10px 20px 16px;background:var(--superficie,#fffdf8);box-shadow:0 -8px 16px rgba(0,0,0,.06)}.ptbv-a .p{order:-1}.ptbv-ob{margin-bottom:12px!important}}
@keyframes ptbvF{from{opacity:0}} @keyframes ptbvS{from{opacity:0;transform:translateY(16px) scale(.97)}}
`; document.head.appendChild(st); }
  const nome = EU && P.primeiroNome ? P.primeiroNome(EU) : "";
  const d = document.createElement("div"); d.className = "ptbv"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-labelledby", "ptbv-t");
  d.innerHTML = '<div class="ptbv-c"><div class="ptbv-h"><span class="ptbv-m">' + (P.MARCA_SVG || "") + 'CORA Wainer</span>'
    + '<h2 id="ptbv-t">Que alegria ter você aqui' + (nome ? ', ' + esc(nome) : '') + '! 💚</h2>'
    + '<p>Boas-vindas ao CORA Wainer, o novo lugar de trabalho da nossa equipe.</p><span class="ptbv-tag">✨ Acesso prioritário</span></div>'
    + '<div class="ptbv-b"><p>Você está entre as primeiras pessoas a usar o CORA Wainer, e isso não foi por acaso: queremos construí-lo <b>junto com quem vive o dia a dia de cada setor</b>.</p>'
    + '<ul class="ptbv-l">'
    + '<li><i style="background:#e3f0ec">🧭</i><div><b>Explore à vontade</b><span>Estamos em fase de testes, então algumas telas ainda vão mudar e melhorar. Pode clicar em tudo!</span></div></li>'
    + '<li><i style="background:#fbe9cf">💬</i><div><b>Sua opinião faz toda a diferença</b><span>Achou algo confuso, faltando ou com erro? Teve uma ideia? Conte pra gente pelas Mensagens do CORA Wainer. Todo feedback é bem-vindo.</span></div></li>'
    + '<li><i style="background:#f6e0da">🤝</i><div><b>Juntos, cada vez melhor</b><span>Cada sugestão vira ajuste para deixar o CORA Wainer mais útil para o seu setor e para toda a equipe.</span></div></li>'
    + '</ul><p class="ptbv-ob">Obrigado por embarcar nessa com a gente. Você é parte importante desta construção!</p>'
    + '<div class="ptbv-a"><button type="button" data-bv-n>Explorar por conta própria</button><button type="button" class="p" data-bv-s>Começar o tour →</button></div></div></div>';
  const sair = tour => { lsSet(BV, "1"); d.remove(); removeEventListener("keydown", tecla); if(tour) iniciar("portal", 1); else lsSet(FEITO("portal"), "1"); };
  const tecla = e => { if(e.key === "Escape") sair(false); };
  d.querySelector("[data-bv-s]").onclick = () => sair(true);
  d.querySelector("[data-bv-n]").onclick = () => sair(false);
  addEventListener("keydown", tecla);
  document.body.appendChild(d);
  setTimeout(() => { const b = d.querySelector("[data-bv-s]"); if(b) b.focus({preventScroll: true}); const c = d.querySelector(".ptbv-c"); if(c) c.scrollTop = 0; }, 50);
}

/* ---------- API ---------- */
async function iniciar(id, i){
  await euPronto;
  convite(null);
  if(T) fechar(false);
  const l = passos(id); if(!l.length) return;
  T = {id, l, i: -1, els: null};
  ir(i || 0);
}
function disponiveis(){ return [{id: "portal", nome: "CORA Wainer"}].concat(setoresComTour().map(s => ({id: s.id, nome: s.nome}))); }

/* convite discreto para o tour do setor, na primeira visita a cada setor */
function convite(setor){
  const v = document.querySelector(".ptt-convite"); if(v) v.remove();
  if(!setor) return;
  css();
  const d = document.createElement("div"); d.className = "ptt-convite";
  d.innerHTML = '<b>Primeira vez no setor ' + esc(setor.nome) + '?</b><p>Faça um tour rápido pelas telas principais, com setas mostrando onde fica cada coisa.</p><div><button type="button" class="b" data-n>Agora não</button><button type="button" class="b p" data-s>Fazer o tour</button></div>';
  d.querySelectorAll("button").forEach(b => { b.style.cssText = "font:inherit;font-weight:700;font-size:13.5px;padding:7px 12px;border-radius:10px;cursor:pointer;border:1px solid var(--linha,#d9e0dd);" + (b.hasAttribute("data-s") ? "background:var(--marca,#21776a);border-color:var(--marca,#21776a);color:#fff" : "background:var(--superficie,#fff);color:inherit"); });
  d.querySelector("[data-n]").onclick = () => { lsSet(FEITO(setor.id), "1"); d.remove(); };
  d.querySelector("[data-s]").onclick = () => { d.remove(); iniciar(setor.id); };
  document.body.appendChild(d);
}

/* tour da tela aberta: o tour do setor a partir desta tela; no Início, o do CORA Wainer */
async function iniciarTela(){
  await euPronto;
  const raiz = caminho(new URL(location.href)) === caminho(ROOT), h = location.hash.replace(/^#\/?/, "").split("/")[0];
  const comTour = setoresComTour().map(s => s.id);
  if(raiz){ iniciar(comTour.includes(h) ? h : "portal"); return; }
  if(/\/ajuda\/$/.test(location.pathname) && comTour.includes(h)){ iniciar(h); return; }
  // a tela aberta é uma das telas principais de algum setor: começa no passo dela
  const setorShell = (document.querySelector("#shell-nav .pt-acc.atual > summary, #nav .pt-acc.atual > summary, .psb-topo .setor-t") || {}).textContent || "";
  const ordem = comTour.slice().sort((a, b) => (setorShell.includes(nomeDe(b)) ? 1 : 0) - (setorShell.includes(nomeDe(a)) ? 1 : 0));
  // prefere a tela cujo endereço bate também no # (ex.: integracoes/#projetos, e não integracoes/)
  const hashDe = pag => alvoUrl(pag).hash.replace(/^#\/?/, "").split("/")[0], hAqui = location.hash.replace(/^#\/?/, "").split("/")[0];
  let achou = null;
  for(const id of ordem){
    passos(id).forEach((s, i) => {
      if(s.sel !== ITEM_ATUAL || naPagina(s.pag) !== "ok") return;
      const nota = hashDe(s.pag) === hAqui ? 2 : 1;
      if(!achou || nota > achou.nota) achou = {id, i, nota};
    });
    if(achou && achou.nota === 2) break;
  }
  if(achou){ iniciar(achou.id, achou.i); return; }
  const s = comTour.find(id => setorShell.includes(nomeDe(id)));
  iniciar(s || "portal");
}
const nomeDe = id => (P.SETORES.find(s => s.id === id) || {}).nome || id;

/* botões [data-tour="id"] em qualquer página ("tela" = tour da tela aberta) */
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-tour]"); if(!b || b.closest(".ptt-card")) return; e.preventDefault(); e.stopPropagation(); document.body.classList.remove("menu"); if(b.dataset.tour === "tela") iniciarTela(); else iniciar(b.dataset.tour); }, true);

/* busca rápida (Ctrl K) */
if(P.busca && P.busca.fonte) P.busca.fonte({grupo: "Tour guiado", min: 1, buscar: q => {
  q = String(q || "").toLowerCase();
  return disponiveis().filter(t => !q || ("tour guiado manual primeiro acesso ajuda " + t.nome).toLowerCase().includes(q))
    .map(t => ({t: t.id === "portal" ? "Tour do CORA Wainer" : "Tour do setor " + t.nome, sub: "Mostra onde fica cada coisa, passo a passo", ic: "book", go: () => iniciar(t.id)}));
}});

/* retomar depois de trocar de página, abrir sozinho no primeiro acesso e convidar na primeira visita ao setor */
(async () => {
  await euPronto;
  if(!EU || !perms().length) return;
  const st = ssGet(), meio = !!(st && /^treino\//.test(st.id) && Date.now() - st.ts < 90000);
  // aba que ficou aberta de um dia para o outro: confere de novo ao voltar (treinamento agendado)
  let dia = new Date().toDateString();
  document.addEventListener("visibilitychange", () => { const h = new Date().toDateString(); if(document.hidden || h === dia || T || document.querySelector(".ptr")) return; dia = h; treinoPendente(false); });
  if(await treinoPendente(meio) && !meio) return;
  if(st && Date.now() - st.ts < 90000){
    const l = passos(st.id), s = l[st.i];
    if(s && naPagina(s.pag) !== "outra"){ T = {id: st.id, l, i: st.i, els: null}; ir(st.i); return; }
    ssSet(null);
  }
  const ehRaiz = caminho(new URL(location.href)) === caminho(ROOT);
  if(!ehRaiz) return;
  let feitoHash = null; // hash já tratado (null = nada ainda)
  const olhar = () => {
    if(T || !document.getElementById("home-main") || (document.getElementById("v-home") || {}).hidden) return false;
    const h = location.hash.replace(/^#\/?/, "").split("/")[0];
    if(/^type=/.test(h)) return false;
    if(h === feitoHash) return true;
    if(!h){
      if(!document.querySelector("#home-main .hero")) return false;
      feitoHash = h; convite(null);
      if(!lsGet(BV) || testeBV()) boasVindas(); else if(!lsGet(FEITO("portal"))) iniciar("portal");
      return true;
    }
    if(!document.querySelector("#home-main .atalhos, #home-main h1")) return false;
    feitoHash = h;
    const s = setoresComTour().find(x => x.id === h);
    if(s && !lsGet(FEITO(s.id)) && lsGet(FEITO("portal"))) convite(s); else convite(null);
    return true;
  };
  const vigiar = () => { const t0 = Date.now(); const f = () => { if(olhar() || Date.now() - t0 > 20000) return; setTimeout(f, 400); }; setTimeout(f, 500); };
  addEventListener("hashchange", () => { if(!T) vigiar(); });
  vigiar();
})();

/* treinamento obrigatório (treino.js): pop-up que não fecha até concluir; a prévia abre uma vez por sessão do navegador ou com ?treino=1 */
async function treinoPendente(meio){
  if(EU.trocar_senha) return false;
  let p = null; try{ const r = await P.sb.rpc("treino_pendente"); p = r.error ? null : r.data; }catch(_){}
  if(!p || !p.id) return false;
  const pede = /[?&]treino=1/.test(location.search), VIU = "pt_treino_previa";
  if(p.previa && !meio && !pede){ try{ if(sessionStorage.getItem(VIU)) return false; }catch(_){} }
  if(p.previa) try{ sessionStorage.setItem(VIU, "1"); }catch(_){}
  await new Promise(res => { const s = document.createElement("script"); s.src = new URL("treino.js?v=202612302030", ROOT).href; s.onload = s.onerror = res; document.head.appendChild(s); });
  return !!(window.PortalTreino && window.PortalTreino.abrir(p, meio));
}

window.PortalTour = {registrar: (id, x) => { EXTRA[id] = x; },boasVindas,iniciar, iniciarTela, disponiveis, fechar: () => fechar(false), passos};
})();
