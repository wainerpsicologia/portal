/* Manual e dúvidas de cada setor (ajuda/#<setor>).
   O mapa das páginas vem do próprio menu (portal.js, SETORES); aqui ficam o "o que dá para fazer" de cada página,
   os primeiros passos, os passo a passo e as perguntas frequentes. Ao criar ou mudar uma página, atualize aqui também. */
window.AJUDA = {

/* ============================== COMERCIAL ============================== */
comercial: {
  cor: "var(--dado-1)",
  intro: "Tudo o que o Comercial usa para acompanhar as vendas do mês e a distribuição dos leads entre as consultoras.",
  comecar: [
    ["chart", "Veja o mês", "Abra Vendas do mês para ver quanto já foi vendido, a meta e quem vendeu o quê."],
    ["check", "Confira as vendas", "Na aba Conferir vendas, marque cada venda conferida. Só as conferidas contam na meta das consultoras."],
    ["target", "Acompanhe os leads", "Em Bot › Leads, veja o painel do dia e quem recebeu cada lead."]
  ],
  paginas: {
    "comercial.vendas": ["Resumo do mês com o total da equipe, por produto e do site", "Vendas da semana, com comparação com a semana anterior", "Evolução semana a semana", "Origem das vendas por canal, forma de pagamento e origem", "Lista de todas as vendas para conferir"],
    "comercial.leads": ["Fila das consultoras e de quem é a vez", "Quem atende cada produto (Pós, Wainer Play, Extensão, FTCC)", "Prazo de posse do lead, folgas e regras", "Registro de todas as entradas de leads"]
  },
  guias: [
    {t: "Conferir as vendas do dia", ic: "check", passos: [
      ["chart", "Abra Vendas do mês", "Comercial › Vendas do mês."],
      ["note", "Vá em Conferir vendas", "A lista mostra as vendas lançadas no mês, com consultora, produto e valor."],
      ["check", "Marque a venda como conferida", "Confira com o Pipedrive e o comprovante e marque. Para desfazer, desmarque."],
      ["target", "Veja a meta atualizar", "A venda conferida entra na meta da consultora na hora."]]},
    {t: "Cadastrar a meta do mês", ic: "target", passos: [
      ["chart", "Abra Vendas do mês", "Precisa da permissão Cadastrar metas."],
      ["target", "Vá na aba Metas", "Escolha o mês."],
      ["edit", "Preencha a meta de cada consultora e produto", "Salve. O painel passa a comparar o vendido com a meta."]]},
    {t: "Mudar a distribuição de leads", ic: "users", passos: [
      ["target", "Abra o bot", "Comercial › Bot › Leads, Campanhas ou Configurações."],
      ["users", "Escolha a consultora ou a regra", "Dá para mudar quem atende cada produto, os pesos, o prazo de posse e as folgas."],
      ["check", "Salve", "Vale para os próximos leads que entrarem. Precisa da permissão Alterar a distribuição de leads."]]}
  ],
  faq: [
    ["Por que uma venda não aparece na meta da consultora?", "Só entram na meta as vendas conferidas. Confira a venda em Vendas do mês › Conferir vendas."],
    ["De onde vêm as vendas do painel?", "Das planilhas \"Vendas <mês>\" e das automações do Pipedrive e do site. A aba \"De onde vêm os dados\" explica cada origem."],
    ["Como funciona a distribuição das Pós?", "As Pós são igualadas entre as consultoras no mês, pela contagem do Pipedrive. Wainer Play, Extensão e FTCC têm filas próprias, uma para uma."],
    ["Uma consultora está de folga. O que faço?", "Em Bot › Configurações › Consultoras e folgas, marque a folga dela. Enquanto estiver de folga, ela sai da fila e os leads vão para as outras."],
    ["Não consigo editar metas nem a distribuição.", "Essas ações pedem permissões separadas: Cadastrar metas e Alterar a distribuição de leads. Peça a quem administra o CORA Wainer em Configurações gerais."],
    ["O número do painel é diferente do Pipedrive.", "O painel considera a data da venda e só as vendas válidas do mês. Confira na aba Conferir vendas se a venda está no mês certo e com a consultora certa."]
  ],
  manuais: [["Vendas do mês", "vendas/#automacoes", "De onde vêm os dados do painel"]]
},

/* ============================== MARKETING ============================== */
marketing: {
  cor: "var(--dado-4)",
  intro: "Resultados de campanhas, anúncios, redes, sites e disparos, e os relatórios do mês. As páginas são grupos do Painel de Marketing.",
  comecar: [
    ["chart", "Comece pelos Resultados", "Visão geral do mês: leads gerados para o Comercial e vendas que vieram do marketing."],
    ["coins", "Olhe os anúncios", "Em Anúncios, acompanhe o investimento, o saldo e os alertas do Meta Ads e do Google Ads."],
    ["note", "Feche o mês", "Em Relatórios, gere o relatório do mês e registre observações e aprendizados."]
  ],
  paginas: {
    "marketing.painel": ["Leads do mês por produto e canal", "Vendas que vieram do marketing", "Comparação com o mês anterior"],
    "marketing.anuncios": ["Meta Ads: investimento, resultados, saldo e alertas", "Google Ads", "Funil pago: do clique à venda"],
    "marketing.redes": ["Instagram: alcance, seguidores e posts", "Vendas do site", "Acessos aos sites"],
    "marketing.mensagens": ["Disparos de WhatsApp (BotConversa)", "Manual das etiquetas de ganhos e perdidos", "E-mail marketing (RD Station)"],
    "marketing.operacao": ["Atendimento das consultoras e por setor", "Inconsistências nos dados para corrigir", "Produtos e turmas ligados ao marketing"],
    "marketing.relatorios": ["Relatório do mês", "Relatório de um período escolhido", "Observações e aprendizados da equipe"]
  },
  guias: [
    {t: "Montar o relatório do mês", ic: "note", passos: [
      ["chart", "Abra Relatórios", "Marketing › Relatórios."],
      ["cal", "Escolha o mês", "O relatório junta leads, anúncios, redes, site e vendas do período."],
      ["edit", "Escreva as observações", "Registre o que funcionou e o que não funcionou. Fica guardado para os próximos meses."],
      ["chart", "Apresente", "Mostre o relatório na reunião direto pelo CORA Wainer."]]},
    {t: "Ver se uma campanha está dando resultado", ic: "target", passos: [
      ["coins", "Abra Anúncios", "Veja investimento e resultados por campanha."],
      ["target", "Siga o funil pago", "Do clique ao lead e do lead à venda."],
      ["chart", "Compare em Resultados", "Os leads da campanha aparecem nos leads do mês por canal."]]},
    {t: "Corrigir dados inconsistentes", ic: "alert", passos: [
      ["compass", "Abra Operação", "Marketing › Operação › Inconsistências."],
      ["alert", "Veja a lista", "Cada item mostra o que está diferente entre os sistemas."],
      ["check", "Corrija na origem", "Ajuste no Pipedrive ou no RD. Na próxima atualização o alerta some."]]}
  ],
  faq: [
    ["De quanto em quanto tempo os números atualizam?", "As integrações do n8n atualizam ao longo do dia. A data da última atualização aparece no topo de cada painel."],
    ["O saldo do Meta Ads está baixo. Quem é avisado?", "O painel de Anúncios mostra o alerta de saldo. Quem cuida da conta deve recarregar antes de acabar para as campanhas não pararem."],
    ["O que são as etiquetas de ganhos e perdidos?", "São marcações no BotConversa de disparos, sincronizadas com as matrículas do CORA e o Pipedrive, para não mandar oferta a quem já comprou. O manual está em Mensagens."],
    ["Por que os leads do marketing e os do comercial não batem?", "O marketing conta o lead quando ele entra; o comercial conta quando vira negócio no Pipedrive. Veja Operação › Inconsistências para os casos sem origem."],
    ["Onde ficam os links que o marketing usa (Canva, Instagram, admin do site)?", "Em Ferramentas do setor, no menu lateral e na página do Marketing."]
  ],
  manuais: []
},

/* ============================== EDUCACIONAL ============================== */
educacional: {
  cor: "var(--dado-3)",
  intro: "Turmas, alunos, calendário, engajamento no Moodle, certificação e secretaria. Os dados vêm do CORA e das integrações.",
  comecar: [
    ["educacional", "Veja as turmas", "Em Turmas e cursos › Painel de turmas, cada cartão mostra ativos, score médio e o próximo evento."],
    ["user", "Ache um aluno", "Em Alunos, busque pelo nome, CPF ou e-mail e abra a ficha completa."],
    ["cal", "Confira o calendário", "Em Calendário, veja as aulas e lives do dia, com suporte e checklist."]
  ],
  paginas: {
    "educacional.academico": ["Ativos por turma de Pós, Formação e Wainer Play", "Movimentações e saídas do mês", "Evolução mês a mês e relatórios"],
    "educacional.cora": ["Painel de turmas com score médio da turma", "Análise completa de cada turma: educacional, financeiro e movimentações", "Cursos, catálogo, cronogramas, professores e produção"],
    "educacional.alunos": ["Busca de alunos e ficha completa (score, nível, matrículas, financeiro, engajamento)", "Panorama da base por nível da jornada", "Matrículas do mês, movimentações, trancados e cancelados"],
    "educacional.pedagogico": ["Projetos pedagógicos de Pós, Formação, Extensão e Wainer Play, com etapas, prazos e histórico", "Kanban da produção com Concluir etapa", "Agenda de gravações do estúdio (semana, mês e lista), com choque de horário e Reagendar", "Gravações sincronizadas com o Google Agenda do estúdio"],
    "educacional.calendario": ["Aulas, lives, avaliações e práticas por dia", "Suporte e plantão de cada evento", "Checklist de preparo e conflitos de agenda"],
    "educacional.acompanhamento": ["Engajamento no Moodle por turma e aluno", "Quem já pode certificar", "Documentação das turmas"],
    "educacional.secretaria": ["Documentos dos alunos", "E-mails do educacional", "Contratos assinados no ZapSign"],
    "educacional.faq": ["Passo a passo de tudo no CORA, com busca"]
  },
  guias: [
    {t: "Analisar uma turma", ic: "chart", passos: [
      ["educacional", "Abra o Painel de turmas", "Educacional › Turmas e cursos."],
      ["gauge", "Olhe o cartão", "Ativos, retenção, cronograma e o círculo com o Score Wainer médio da turma."],
      ["chart", "Toque na turma", "Abre a análise: alertas, gráficos de entradas e saídas, Moodle, documentação, financeiro e alunos."],
      ["users", "Use \"Ver alunos\"", "Cada alerta abre a lista de alunos já filtrada: parcela vencida, sem acesso, documentação pendente."]]},
    {t: "Entender a ficha de um aluno", ic: "user", passos: [
      ["busca", "Busque o aluno", "Educacional › Alunos. Sem digitar nada, aparecem os 20 mais recentes."],
      ["gauge", "Veja o Score e o nível", "No topo da ficha: a nota de 0 a 1000 e o nível da jornada (1 a 6, com estrelas)."],
      ["activity", "Percorra as abas", "Score, Linha do tempo, Matrículas, Financeiro, Engajamento, Documentos e Dados pessoais."],
      ["clock", "Recalcule se precisar", "O score é recalculado toda madrugada; \"Recalcular agora\" atualiza na hora."]]},
    {t: "Marcar uma gravação no estúdio", ic: "cal", passos: [
      ["stairs", "Abra a Agenda de gravações", "Educacional › Pedagógico › Agenda de gravações."],
      ["edit", "Clique em + Marcar gravação", "Ou em “+ marcar” no dia da semana. Escolha o projeto, a data e o horário (Manhã, Tarde ou Integral)."],
      ["cal", "Mais de um dia?", "Escreva os outros dias em “Outros dias da mesma gravação” (ex.: 21/12/2026, 22/12/2026)."],
      ["alert", "Veja o aviso de choque", "Se o estúdio ou o professor já estiver ocupado nesse horário, o CORA Wainer avisa antes de salvar."],
      ["check", "Marque", "A gravação entra na agenda do CORA Wainer e no Google Agenda do estúdio."]]},
    {t: "Acompanhar a produção de uma disciplina", ic: "stairs", passos: [
      ["stairs", "Abra Pedagógico › Projetos", "Use os filtros de tipo, curso e situação ou busque pelo professor."],
      ["note", "Abra o projeto", "A ficha mostra as etapas, as gravações, os dados e o histórico."],
      ["check", "Marque a etapa concluída", "Clique na etapa para marcar como feita hoje. A etapa Gravação se marca sozinha quando todas as gravações ficam realizadas."],
      ["chat", "Anote os contatos", "Na aba Histórico, registre e-mails, combinados e pendências com o professor."]]},
    {t: "Preparar as aulas da semana", ic: "cal", passos: [
      ["cal", "Abra o Calendário", "Educacional › Calendário › Mês inteiro."],
      ["users", "Confira suporte e plantão", "Cada evento mostra quem está escalado."],
      ["check", "Siga o checklist", "Marque o preparo de cada aula e veja os conflitos de agenda."]]}
  ],
  faq: [
    ["Onde ficam agora os projetos pedagógicos e a agenda de gravações?", "No CORA Wainer: Educacional › Pedagógico. A planilha \"Gerenciamento dos projetos pedagógicos\" e o Pedagógico do CORA ficam só para consulta."],
    ["Como mudo a data de uma gravação?", "Abra a gravação e clique em Reagendar. A data antiga fica no histórico como \"Reagendada\" e sai do Google Agenda do estúdio; a nova entra no lugar."],
    ["A gravação aparece no Google Agenda do estúdio?", "Sim, na agenda agendaestudio@wainerpsicologia.com.br. O \"G\" no cartão mostra que já foi. Mudanças feitas direto no Google não voltam para o CORA Wainer: mude sempre pelo CORA Wainer."],
    ["Quem pode marcar gravações e mexer nos projetos?", "Quem tem as permissões \"Marcar e editar gravações\" e \"Editar projetos pedagógicos\" (Configurações gerais › Grupos). Os outros só veem."],
    ["O que é \"Já passaram sem confirmar\"?", "Gravações com data passada que ainda estão como Agendada. Marque como Realizada ou Reagende, para a produção andar."],
    ["Como o Score Wainer é calculado?", "Junta quatro pilares: adimplência, engajamento, relacionamento e estabilidade, com pesos que mudam pelo tipo de aluno. A explicação completa está em Diretoria › Score e níveis."],
    ["O que significam os níveis e as estrelas?", "O nível é o produto mais avançado que o aluno comprou (1 cortesia até 6 Formação em TE). As estrelas (★ a ★★★) contam quantos produtos ele tem dentro do nível."],
    ["Posso alterar dados do aluno pelo CORA Wainer?", "Ainda não. O CORA Wainer é somente leitura: cadastros e alterações continuam sendo feitos no CORA."],
    ["Por que um aluno aparece \"Nunca acessou\" no Moodle?", "O Moodle não registrou nenhum acesso dele ao curso da turma. Pode ser falta de liberação, e-mail errado ou o aluno ainda não começou."],
    ["Quem vê o financeiro da turma e do aluno?", "Só quem tem Financeiro › Títulos, Educacional › Secretaria ou a Diretoria. Os outros veem o educacional sem os valores."],
    ["De onde vem o calendário?", "Do calendário geral do CORA, atualizado a cada 10 minutos."],
    ["O Painel de turmas está sem score em uma turma.", "A turma ainda não tem alunos ativos com score calculado. O cálculo roda toda madrugada."]
  ],
  manuais: [["Ajuda do CORA", "cora/#ajuda", "Perguntas frequentes do CORA, com busca"], ["Score e níveis", "diretoria/#score", "Como o score e o nível são calculados"]]
},

/* ============================== CLÍNICA ============================== */
clinica: {
  cor: "var(--dado-1)",
  intro: "A Clínica tem duas visões. Psicólogo: o próprio dia, pacientes, vagas, repasses e Google Agenda. Equipe: agenda de todos, pacientes, financeiro e cadastros. Quem tem as duas alterna pelo botão Psicólogo | Equipe.",
  comecar: [
    ["user", "Escolha a visão", "No topo do menu da Clínica: Psicólogo ou Equipe. O CORA Wainer lembra a escolha neste aparelho."],
    ["cal", "Abra o dia", "Psicólogo: Meu dia mostra as sessões de hoje e as próximas. Equipe: Agenda da clínica mostra todos."],
    ["check", "Registre cada sessão", "Toque na sessão e marque Realizada, Falta ou Desmarcada. É isso que gera a cobrança e o repasse."]
  ],
  paginas: {
    "clinica.minha_agenda": ["Sessões de hoje e próximos 30 dias", "Ocupação da semana, presença e pacientes ativos", "Atalhos para vagas, Google Agenda e horários"],
    "clinica.minha.agenda": ["Grade do dia e da semana só com as suas sessões", "Compromissos do Google em cinza", "Toque num horário vazio para fechá-lo"],
    "clinica.minha.pacientes": ["Pacientes no seu nome ou que atenderam com você", "Detalhes: contato, histórico e próximas sessões", "Filtros: ativos, com sessão marcada, sem sessão há 45+ dias"],
    "clinica.minha.horarios": ["Se aceita novos pacientes, só lista de espera ou agenda fechada", "Vagas por semana e até quando a agenda fica aberta", "Horários de atendimento e horários fechados"],
    "clinica.minha.repasses": ["Atendido → pago pelo paciente → fechado → recebido", "O seu percentual por serviço", "Lista de cada etapa, sessão por sessão"],
    "clinica.minha.google": ["Conectar a Google Agenda da Wainer", "Mostrar compromissos, avisar a recepção e enviar sessões ao Google"],
    "clinica.agenda": ["Agenda de todos por dia e semana", "Marcar, remarcar e confirmar pelo WhatsApp", "Lista em lote e sessões sem registro"],
    "clinica.pacientes": ["Cadastro dos pacientes", "Valores por serviço e histórico", "Contas em aberto"],
    "clinica.financeiro": ["Resumo do mês", "Cobranças e recebimentos", "Faturamento (nota fiscal / Omie) e repasse dos psicólogos"],
    "clinica.cadastros": ["Profissionais, serviços e salas", "Regras de repasse", "Disponibilidade, bloqueios e dados da cobrança"]
  },
  guias: [
    {t: "Marcar uma sessão (equipe)", ic: "cal", passos: [
      ["cal", "Abra a Agenda da clínica", "Visão Equipe › Agenda da clínica."],
      ["user", "Toque num horário vazio", "Na coluna do profissional, no horário desejado. O formulário já vem com data, hora e profissional."],
      ["busca", "Escolha o paciente", "Digite 2 letras do nome ou o CPF. O aviso 🔒 ou ⏳ mostra se o psicólogo não está aceitando novos pacientes."],
      ["check", "Salve e peça a confirmação", "Na sessão, o botão do WhatsApp abre a mensagem de confirmação pronta."]]},
    {t: "Registrar o que aconteceu na sessão", ic: "check", passos: [
      ["cal", "Toque na sessão", "Na agenda (sua ou da clínica)."],
      ["check", "Escolha a situação", "Realizada, Falta sem aviso, Falta justificada ou Desmarcada."],
      ["wallet", "Pronto", "Sessões realizadas entram na cobrança do paciente e, quando pagas, no repasse do psicólogo."]]},
    {t: "Fechar a agenda para novos pacientes (psicólogo)", ic: "clock", passos: [
      ["clock", "Abra Horários e vagas", "Visão Psicólogo › Horários e vagas."],
      ["shield", "Escolha a situação", "Aceitando, Lista de espera ou Fechada para novos."],
      ["edit", "Ajuste os detalhes", "Vagas por semana, até quando a agenda fica aberta, público e recado para a recepção. Salve."],
      ["users", "A recepção vê na hora", "Na Agenda da clínica e no formulário de marcar sessão."]]},
    {t: "Conectar a Google Agenda (psicólogo)", ic: "google", passos: [
      ["google", "Abra Google Agenda", "Visão Psicólogo › Google Agenda."],
      ["check", "Toque em Conectar", "Usa a sua conta @wainerpsicologia.com.br. Não precisa digitar senha."],
      ["edit", "Escolha o que fazer", "Mostrar seus compromissos, avisar a recepção quando estiver ocupado e enviar as sessões para o Google."]]}
  ],
  faq: [
    ["Posso usar os contatos dos pacientes em campanhas ou listas de WhatsApp?", "Não, nunca. Dado de paciente é dado de saúde: não vai para RD, BotConversa de disparos, Pipedrive nem anúncios. O contato com o paciente é só para atendimento, agenda e cobrança. Veja a regra completa na Política de uso interno (busca do CORA Wainer: \"política\")."],
    ["O que posso escrever nas observações da sessão e no Google Agenda?", "Só agenda e cobrança. Nada clínico: prontuário e anotações ficam com o psicólogo, fora do CORA Wainer. No Google Agenda, use o primeiro nome ou as iniciais do paciente."],
    ["Quem vê a área do psicólogo?", "Só psicólogos cadastrados e ativos na Clínica, com o e-mail do CORA Wainer ligado ao cadastro. Quem tem Cadastros da clínica usa \"Ver como\" para ver a área de cada um."],
    ["O meu repasse está zerado. Por quê?", "O repasse só existe depois que o paciente paga. Sessões realizadas e ainda não pagas aparecem como \"Atendidas, aguardando o pagamento\", com uma estimativa."],
    ["A recepção vê os títulos da minha Google Agenda?", "Não. Para a recepção aparece só \"Ocupado no Google\". O título fica visível apenas para você."],
    ["Como mudo meu percentual de repasse?", "As regras de repasse ficam em Cadastros › Regras de repasse, com o financeiro ou a administração da clínica."],
    ["Fechei um horário por engano.", "Em Horários e vagas › Ver e reabrir, apague o horário fechado."],
    ["Uma sessão ficou como \"sem registro\".", "É uma sessão passada ainda como Agendada ou Confirmada. Toque nela e marque o que aconteceu; ela sai do aviso."],
    ["Como troco entre Psicólogo e Equipe?", "Pelo botão Psicólogo | Equipe no topo do menu da Clínica ou na página da Clínica. Só aparece para quem tem as duas visões."]
  ],
  manuais: []
},

/* ============================== FINANCEIRO ============================== */
financeiro: {
  cor: "var(--dado-2)",
  intro: "Caixa da Wainer, contas a pagar, fechamento pelo Omie, cobrança dos alunos e títulos a receber. O manual completo de todos os sistemas do setor fica nesta página.",
  comecar: [
    ["financeiro", "Abra o Caixa Wainer", "Dia a dia: saldo dos bancos, contas a pagar e o saldo que fica, tudo lido do Omie."],
    ["note", "Veja quem está devendo", "Contas a Receber › Cobrança: a fila de alunos em aberto com o próximo passo de cada um."],
    ["chart", "Feche o mês", "Caixa Wainer › Fechamento: resultado pelo Omie, demonstrativo e apresentação mensal."]
  ],
  paginas: {
    "financeiro.caixa": ["Dia a dia: saldos, movimentação, previsão e contas a pagar", "Fechamento: visão do ano, mês detalhado, demonstrativo e apresentação", "Importar a base do Omie e os extratos dos bancos"],
    "financeiro.receber": ["Painel de inadimplência das Pós e Formações", "Fila de cobrança com régua, mensagens e registro de contato", "Acordos, trancamentos e importações"],
    "financeiro.titulos": ["Todos os títulos em aberto, vencidos e a vencer", "CORA (Sophia, Asaas, Pagar.me) e Omie das 4 empresas", "Por origem e por mês", "Toque num título do CORA para abrir o contrato dele"],
    "financeiro.contratos": ["Todos os contratos dos alunos no Cora, com busca e filtros (vencidos, em aberto, divergência)", "Ficha do contrato: parcelas, pagamentos, renegociações e outros contratos do aluno", "Títulos sem contrato, com sugestão do contrato certo para ligar"]
  },
  guias: [
    {t: "Cobrar um aluno em atraso", ic: "note", passos: [
      ["note", "Abra a Cobrança", "Financeiro › Contas a Receber › Cobrança."],
      ["user", "Abra o aluno", "Veja as parcelas em aberto, a situação e a etapa da régua."],
      ["chat", "Envie a mensagem da etapa", "A mensagem vem pronta: copie ou abra direto no WhatsApp."],
      ["check", "Registre o contato", "Canal e resultado (respondeu, sem resposta, prometeu pagar) e o próximo passo."]]},
    {t: "Atualizar o Caixa pelo Omie", ic: "out", passos: [
      ["financeiro", "Abra o Caixa Wainer", "Os saldos e lançamentos chegam sozinhos do Omie das 4 empresas, de hora em hora nos dias úteis. O ponto verde mostra a hora da última leitura."],
      ["out", "Precisa de agora?", "Clique em Atualizar agora. A leitura nova do Omie leva de 1 a 3 minutos."],
      ["check", "Confira os saldos", "No Dia a dia, saldos e movimentação são os do Omie. Se o BPO ainda não conciliou um movimento, pode diferir do app do banco."]]},
    {t: "Fazer o fechamento do mês", ic: "chart", passos: [
      ["out", "Atualize a base do Omie", "Importar dados › Puxar direto do Omie (o n8n também atualiza em dias úteis)."],
      ["chart", "Abra o Fechamento", "Visão geral do ano e mês detalhado."],
      ["note", "Gere o demonstrativo", "E a apresentação mensal para a reunião."]]}
  ],
  faq: [
    ["Os números do Caixa estão desatualizados.", "Veja a hora da última leitura do Omie no topo. Clique em Atualizar agora para uma leitura nova (1 a 3 minutos). O Fechamento se atualiza sozinho em dias úteis às 6h40, 12h40 e 18h40."],
    ["Por que o valor do Omie difere um pouco da planilha antiga?", "O Omie informa o valor efetivamente pago ou recebido (com juros e descontos); a planilha antiga trazia o valor do título."],
    ["Quando um aluno entra em trancamento?", "A regra automática considera 2 ou mais parcelas em aberto. A lista fica em Contas a Receber › Trancamentos, para o fechamento do mês."],
    ["De onde vêm os títulos?", "Do CORA (Sophia, Asaas e Pagar.me) e do Omie das 4 empresas. Títulos a receber junta tudo por origem e por mês."],
    ["Não vejo Importar dados nem Configurações.", "Essas áreas são só para administradores de cada sistema. Peça a quem administra o Caixa ou o Contas a Receber."],
    ["Como dou acesso a alguém?", "Primeiro em Configurações gerais do CORA Wainer (permissão da página). Depois, dentro do sistema, em Configurações › Equipe."]
  ].concat(window.MANUAIS_FIN_FAQ || []),
  manuais: [],
  completos: window.MANUAIS_FIN || []
},

/* ============================== DIRETORIA ============================== */
diretoria: {
  cor: "var(--dado-3)",
  intro: "Os principais números de vendas e do educacional em gráficos, e atalhos para os painéis completos.",
  comecar: [
    ["chart", "Abra o Painel da Diretoria", "Vendas do mês contra a meta, projeção e evolução; alunos, matrículas e saídas."],
    ["gauge", "Entenda o Score", "Em Score e níveis, veja como cada aluno ganha a nota e o nível."],
    ["educacional", "Aprofunde", "Vendas do mês e Painel Acadêmico abrem os painéis completos."]
  ],
  paginas: {
    "diretoria.painel": ["Vendas do mês × meta e projeção", "Vendas por consultora, produto e origem", "Alunos ativos, matrículas novas, saídas, níveis e score"],
    "diretoria.vendas": ["O painel completo de vendas do Comercial"],
    "diretoria.academico": ["O Painel Acadêmico: turmas, ativos e movimentações"],
    "diretoria.score": ["Manual do Score Wainer (0 a 1000)", "Manual do nível da jornada (1 a 6)"]
  },
  guias: [
    {t: "Ler o Painel da Diretoria", ic: "chart", passos: [
      ["chart", "Comece pelos números do topo", "Vendido no mês, meta, projeção e comparação com o mês anterior."],
      ["target", "Toque num gráfico", "Aparecem os valores de cada barra ou ponto. \"Ver tabela\" mostra os números."],
      ["educacional", "Desça até o Educacional", "Ativos, matrículas novas, saídas, engajamento, níveis e score."]]}
  ],
  faq: [
    ["Com que frequência o painel atualiza?", "A cada abertura. Níveis e score são recalculados toda madrugada."],
    ["Por que a venda de uma consultora não entrou na meta?", "Só entram vendas conferidas no painel de Vendas."],
    ["Onde vejo uma turma em detalhe?", "Educacional › Turmas e cursos › Painel de turmas: toque na turma para a análise completa."]
  ],
  manuais: [["Score e níveis", "diretoria/#score", "Como o score e o nível são calculados"]]
},

/* ============================== INTEGRAÇÕES ============================== */
integracoes: {
  cor: "var(--dado-5)",
  intro: "Como os sistemas da Wainer conversam: fluxos do n8n, o mapeamento do CORA e a carteira de projetos.",
  comecar: [
    ["link", "Abra o Mapa de integrações", "Sistemas ligados ao n8n, fluxos ativos e em preparação."],
    ["alert", "Olhe os erros", "Os erros e pendências das automações aparecem no mesmo mapa."],
    ["grid", "Acompanhe os projetos", "Em Projetos: fases, tarefas, prazos e atrasos."]
  ],
  paginas: {
    "integracoes.mapa": ["Sistemas e fluxos do n8n (ativos, em preparação, desligados)", "Erros e pendências das automações"],
    "integracoes.mapeamento": ["Como cada curso e turma se liga ao Pipedrive, Moodle, Sophia, Omie, Hotmart, bot, RD e e-mails"],
    "integracoes.projetos": ["Carteira de projetos: andamento e fases", "Tarefas, prazos, atrasos e carga da equipe"]
  },
  guias: [
    {t: "Investigar um erro de automação", ic: "alert", passos: [
      ["link", "Abra o Mapa de integrações", "Integrações › Mapa."],
      ["alert", "Veja o erro", "Qual fluxo, quando e a mensagem do erro."],
      ["compass", "Ache a origem", "No Mapeamento do CORA, confira se o curso ou a turma está ligado certo."],
      ["check", "Corrija e acompanhe", "Na próxima execução o erro deixa de aparecer."]]},
    {t: "Atualizar uma tarefa de projeto", ic: "grid", passos: [
      ["grid", "Abra Projetos", "Integrações › Projetos."],
      ["edit", "Abra a tarefa", "Mude prazo, responsável ou marque como concluída (precisa de Editar projetos)."]]}
  ],
  faq: [
    ["Onde ficam os fluxos?", "No n8n da Wainer, em pastas numeradas por processo. O mapa mostra cada fluxo com o nome e a pasta."],
    ["Um curso novo não está indo para o Moodle ou o Pipedrive.", "Confira no Mapeamento do CORA se o curso e a turma têm os códigos de cada sistema preenchidos."],
    ["Quem pode editar projetos?", "Quem tem a permissão Editar projetos."]
  ],
  manuais: []
},

/* ============================== DEPARTAMENTO PESSOAL ============================== */
dp: {
  cor: "var(--dado-3)",
  intro: "A avaliação de desempenho 180°: a pessoa se avalia, o líder avalia com as mesmas perguntas, o DP calibra, libera a devolutiva e acompanha o PDI. Só o DP e a Diretoria veem os dados de todos; quem não é do DP vê uma demonstração com pessoas fictícias.",
  comecar: [
    ["cal", "Crie o ciclo", "Em Ciclos e participantes, dê um nome, as datas das quatro fases e confira quem participa."],
    ["bell", "Abra o ciclo", "Ao abrir, cada participante recebe um aviso para fazer a autoavaliação na Minha área."],
    ["chart", "Acompanhe", "No Painel do ciclo, veja quem falta e envie lembretes."],
    ["target", "Calibre e libere", "Na Calibração, ajuste notas e potencial e libere a devolutiva de cada pessoa."]
  ],
  paginas: {
    "dp.avaliacao": ["Percentual de avaliações concluídas e fase atual", "Lista de participantes com status, líder e devolutiva", "Filtro por líder e lembrete aos pendentes"],
    "dp.resultado": ["Comparativo colaborador × líder por competência, com gaps", "Respostas abertas lado a lado", "Matriz 9-Box", "Reabrir uma avaliação enviada"],
    "dp.calibracao": ["Nota calibrada e potencial de cada pessoa", "Média por área", "Liberar ou bloquear a devolutiva"],
    "dp.pdi": ["Ações, como fazer, prazo, responsável e situação", "Ponto de partida tirado das respostas abertas"],
    "dp.ciclos": ["Criar, abrir, encerrar e excluir ciclos", "Datas de cada fase", "Incluir e tirar participantes", "Perguntas do ciclo"],
    "dp.acesso": ["Quem é do Departamento Pessoal", "O que cada pessoa vê"],
    "dp.previa": ["Ver como o colaborador e o líder veem a Minha área, com pessoas fictícias"]
  },
  guias: [
    {t: "Rodar um ciclo do começo ao fim", ic: "cal", passos: [
      ["cal", "Crie o ciclo", "Ciclos e participantes › Novo ciclo. Ele nasce em preparação, sem avisar ninguém."],
      ["users", "Confira os participantes", "Tire quem não deve ser avaliado e veja quem está sem líder: sem supervisor definido, ninguém faz a avaliação do líder."],
      ["bell", "Abra", "Abrir o ciclo avisa cada participante."],
      ["chart", "Acompanhe e cobre", "No Painel do ciclo, Enviar lembrete avisa quem falta e os líderes pendentes."],
      ["target", "Calibre", "Na Calibração, ajuste a nota final e o potencial quando precisar."],
      ["check", "Libere a devolutiva", "Marque Devolutiva liberada depois da conversa: a pessoa passa a ver o resultado e o PDI."],
      ["stairs", "Acompanhe o PDI", "Líder e DP montam as ações; a pessoa atualiza a situação."]]},
    {t: "Corrigir uma avaliação já enviada", ic: "edit", passos: [
      ["grid", "Abra Resultado e 9-Box", "Escolha a pessoa."],
      ["edit", "Reabra", "Use Reabrir autoavaliação ou Reabrir avaliação do líder. Se a devolutiva estiver liberada, bloqueie antes na Calibração."]]}
  ],
  faq: [
    ["Quem vê a avaliação de uma pessoa?", "Ela mesma, o supervisor dela, o Departamento Pessoal e a Diretoria. Nem quem administra o CORA Wainer vê: essa pessoa abre só a demonstração fictícia."],
    ["Por que o líder não vê a autoavaliação?", "Ela só aparece depois que o líder envia a avaliação dele, para não influenciar as notas."],
    ["A pessoa vê o potencial?", "Não. O potencial e a 9-Box ficam só com o líder, o DP e a Diretoria."],
    ["Alguém está sem líder no painel.", "O supervisor de cada setor é definido em Configurações gerais › Supervisores. Sem isso, ninguém consegue fazer a avaliação do líder dessa pessoa."],
    ["Quem é do Departamento Pessoal?", "Está em Quem acessa. Só a Diretoria inclui ou tira pessoas."]
  ],
  manuais: []
}
};
