/* Manual e dúvidas de cada setor (ajuda/#<setor>).
   O mapa das páginas vem do próprio menu (portal.js, SETORES); aqui ficam o "o que dá para fazer" de cada página,
   os primeiros passos, os passo a passo e as perguntas frequentes. Ao criar ou mudar uma página, atualize aqui também. */
window.AJUDA = {

/* ============================== COMERCIAL ============================== */
comercial: {
  cor: "var(--dado-1)",
  intro: "Tudo o que o Comercial usa para acompanhar as vendas do mês e a distribuição dos leads entre as consultoras, e as regras automáticas do Pipedrive, do lead até a matrícula no CORA.",
  comecar: [
    ["compass", "Aprenda o processo", "Abra Manual e mapa da venda: o caminho da venda no Pipedrive, produto por produto, do lead até o CORA."],
    ["chart", "Veja o mês", "Abra Vendas do mês para ver quanto já foi vendido, a meta e quem vendeu o quê."],
    ["check", "Confira as vendas", "Na aba Conferir vendas, marque cada venda conferida. Só as conferidas contam na meta das consultoras."],
    ["target", "Acompanhe os leads", "Em Bot › Leads, veja o painel do dia e quem recebeu cada lead."]
  ],
  paginas: {
    "comercial.processo": ["Mapa clicável do Funil Novo: o que você faz e o que a automação faz em cada coluna", "Como fica cada produto (Pós, Formação em TE, Formação em TCC, EAD, Extensão, Wainer Play, workshops)", "O que preencher antes do link, formas de pagamento e cortesia", "O projeto do Pipedrive depois do ganho e a entrada no CORA", "O que fazer quando algo dá errado"],
    "comercial.fichas": ["Link da ficha de inscrição, com botão de copiar", "Todas as fichas recebidas, com busca por nome, CPF, e-mail ou celular", "Situação de cada ficha no Pipedrive e botão para enviar de novo quando algo falhou"],
    "comercial.cancelar_link": ["Cole o link do Asaas gerado errado e confira cliente, curso e valor antes de cancelar", "Cancela todas as parcelas e a taxa de matrícula em aberto do negócio", "O negócio volta para FECHAMENTO: corrija e arraste para LINK DE PAGAMENTO para gerar outro", "Link já pago, ou com a taxa já paga, não é cancelado aqui: fale com o financeiro"],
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
      ["check", "Salve", "Vale para os próximos leads que entrarem. Precisa da permissão Alterar a distribuição de leads."]]},
    {t: "Concluir uma venda até o ganho", ic: "check", passos: [
      ["edit", "Complete os dados em FECHAMENTO", "Pessoa com nome completo, CPF, e-mail, telefone, nascimento, gênero, estado civil e endereço com CEP; negócio com valor e forma de pagamento."],
      ["coins", "Arraste para LINK DE PAGAMENTO", "A automação confere os dados. No cartão gera o link no Asaas; se faltar algo, volta para FECHAMENTO com a lista na anotação."],
      ["check", "Pagamento e contrato", "Pagamento do cartão confirmado leva o negócio para PAGAMENTO CONFIRMADO; em CONTRATO o contrato é gerado no ZapSign."],
      ["award", "Arraste para GANHO", "Não clique no botão Ganho. A conferência final confere tudo e dá o ganho sozinha. Você precisa ser a proprietária do negócio."]]},
    {t: "Ganho bloqueado: o que fazer", ic: "alert", passos: [
      ["note", "Leia a anotação mais recente", "Ela lista cada item a corrigir (CPF, CEP, valor, proprietário, negócio duplicado...)."],
      ["edit", "Corrija no negócio ou na pessoa", "Não precisa mover o negócio: ele continua na coluna GANHO."],
      ["check", "Espere a nova conferência", "A cada alteração a conferência roda de novo e dá o ganho quando estiver tudo certo. A tarefa de correção é concluída sozinha."]]},
    {t: "A venda está no VENDAS SITE, mas é minha", ic: "user", passos: [
      ["user", "Troque o proprietário para você", "No VENDAS SITE só Robson Santos e Marketing podem dar ganho."],
      ["target", "Mova para o FUNIL NOVO", "Na coluna em que a venda está; se pagamento e contrato já estão ok, direto em GANHO."],
      ["check", "A conferência dá o ganho", "Se a pessoa tiver outro negócio aberto do mesmo produto, marque o que sobrar como perdido."]]}
  ],
  faq: [
    ["Cliquei em Ganho e o negócio reabriu. Por quê?", "A automação desfaz o ganho quando: você não é a proprietária do negócio; o negócio está no VENDAS SITE (lá só Robson Santos e Marketing dão ganho); o valor está zerado sem Cortesia (em qualquer funil); ou o negócio está no funil antigo. A anotação fixada diz o motivo. Use sempre a coluna GANHO do Funil Novo."],
    ["O negócio está na coluna GANHO mas não ganhou.", "A conferência final encontrou algo a corrigir. Veja a anotação mais recente e a etiqueta vermelha. Ao corrigir, ela confere de novo e dá o ganho sozinha."],
    ["Aparece \"Negócio duplicado\". O que faço?", "A pessoa tem outro negócio do mesmo produto aberto ou ganho nos últimos 180 dias. Se for a mesma venda, marque como perdido o que sobrar. Se for compra nova (outra turma ou edição), ajuste o título para diferenciar."],
    ["Posso dar ganho com valor zero?", "Só se a Forma de pagamento do curso estiver marcada como Cortesia. Em qualquer outro caso, em qualquer funil, o ganho é desfeito na hora e não vira matrícula no CORA. Preencha o valor da venda e dê o ganho de novo."],
    ["Por que meu negócio foi para outro funil sozinho?", "O funil ETAPAS DA VENDA COMERCIAL não é mais usado: negócios criados, reabertos ou movidos para lá vão para FUNIL NOVO › NOVOS LEADS."],
    ["Quais dados são obrigatórios para o ganho?", "Nome completo, CPF válido, e-mail, telefone com DDD, gênero, endereço com CEP e número, título com o produto e valor (zero só com Cortesia). Nascimento e estado civil não são exigidos para EAD, extensão e Wainer Play. Aluno internacional não precisa de CPF nem CEP. Lista completa em Manual completo › Regras automáticas do Pipedrive."],
    ["O lead saiu do meu nome sozinho.", "Novos leads têm 24h para o primeiro contato (só nos dias com posse ligada). Passou disso, o lead vai para a próxima consultora da fila, com anotação no negócio."],
    ["Por que uma venda não aparece na meta da consultora?", "Só entram na meta as vendas conferidas. Confira a venda em Vendas do mês › Conferir vendas."],
    ["De onde vêm as vendas do painel?", "Desde 18/12/2026, do Pipedrive: cada negócio ganho entra sozinho no CORA Wainer em até 2 minutos, ninguém precisa preencher planilha. Venda da consultora conta pela data do ganho e só depois que o supervisor confere (a supervisão recebe um aviso no sino a cada venda nova para conferir); para a meta e a comissão da consultora contam todas as vendas dela, de qualquer produto (inclusive workshops e eventos); venda do site conta pela data de criação do negócio. Transferências de turma aparecem num aviso e não contam para a meta. Os meses até novembro/2026 continuam vindo das planilhas \"Vendas <mês>\"."],
    ["Como funciona a distribuição das Pós?", "As Pós são igualadas entre as consultoras no mês, pela contagem do Pipedrive. Wainer Play, Extensão e FTCC têm filas próprias, uma para uma."],
    ["Uma consultora está de folga. O que faço?", "Em Bot › Configurações › Consultoras e folgas, marque a folga dela. Enquanto estiver de folga, ela sai da fila e os leads vão para as outras."],
    ["Como deixo uma consultora OFFLINE num horário marcado (recesso, férias)?", "Em Consultoras e folgas › Ausências agendadas, escolha a consultora, a data e hora em que ela fica OFFLINE e quando volta ONLINE, e clique em Agendar ausência. Na hora marcada ela sai da fila e fica OFFLINE nos dois bots; no fim volta ONLINE sozinha. Dá para editar (antes de começar muda tudo; depois, só a volta e o tipo), cancelar antes ou encerrar no meio."],
    ["Não consigo editar metas nem a distribuição.", "Essas ações pedem permissões separadas: Cadastrar metas e Alterar a distribuição de leads. Peça a quem administra o CORA Wainer em Configurações gerais."],
    ["O número do painel é diferente do Pipedrive.", "O painel considera a data da venda e só as vendas válidas do mês. Confira na aba Conferir vendas se a venda está no mês certo e com a consultora certa."]
  ],
  completos: [
 {
  id: "pipedrive",
  nome: "Regras automáticas do Pipedrive",
  pagina: "comercial.manual",
  lead: "O Pipedrive tem automações que conferem, movem, desfazem e avisam sozinhas. Aqui está **tudo o que elas fazem**, do lead que chega até a matrícula no CORA. Quando uma automação age, ela sempre deixa uma **anotação no negócio** explicando o que aconteceu e, se você precisa fazer algo, uma **tarefa** para você.",
  secoes: [
   {id: "caminho", t: "O caminho do negócio no Funil Novo", b: [
    {p: "Toda venda das consultoras acontece no **FUNIL NOVO - WAINER COMERCIAL**. Em cada coluna, uma automação confere ou faz uma parte do trabalho:"},
    {table: {head: ["Coluna", "O que você faz", "O que a automação faz"], rows: [
     ["NOVOS LEADS", "Faz o primeiro contato em até 24h.", "Recebe os leads do bot, do site e da Meta já com a dona definida pela fila. Passou de 24h sem contato (dias com posse ligada), o lead vai para outra consultora."],
     ["FUP, APRESENTAÇÃO, NEGOCIAÇÃO", "Registra as atividades e avança o negócio.", "—"],
     ["FECHAMENTO", "Completa os dados do cliente e do curso.", "—"],
     ["LINK DE PAGAMENTO", "Arrasta o negócio para cá.", "Confere os dados do cliente e do curso. Faltou algo: volta para FECHAMENTO com anotação e tarefa. Tudo certo: no **cartão** gera o link no Asaas; no **boleto/Pix** só anota; **Cortesia** vai direto para PAGAMENTO CONFIRMADO."],
     ["PAGAMENTO CONFIRMADO", "—", "Pagamento do link do Asaas confirmado: o negócio vem para cá sozinho, com anotação."],
     ["CONTRATO", "Arrasta para cá (ou espera a automação).", "Escolhe o modelo do curso, gera o contrato no ZapSign e grava o link e o status. Erro: volta para PAGAMENTO CONFIRMADO com anotação."],
     ["GANHO", "Arrasta para cá depois do contrato.", "Faz a **conferência final**. Tudo certo: dá o ganho sozinha. Algo errado: o negócio fica aberto na coluna GANHO com etiqueta vermelha, anotação e tarefa."]
    ]}},
    {tip: "**Não clique no botão Ganho.** Arraste para a coluna GANHO e deixe a conferência dar o ganho. Ganho dado direto pode ser desfeito pela automação (veja \"Quem pode dar o ganho\")."}
   ]},
   {id: "leads", t: "Entrada dos leads", b: [
    {ul: [
     "**Um negócio por produto.** O produto é identificado pelo **título** do negócio. Se a pessoa já tem negócio aberto do mesmo produto, o lead cai nele (não cria outro).",
     "**Negócio perdido do mesmo produto é reaberto**: troca o proprietário para quem recebeu o lead e volta para FUNIL NOVO › NOVOS LEADS.",
     "A pessoa é encontrada pelo **telefone** (em qualquer formato) e cadastros repetidos são juntados. O telefone fica no padrão do BotConversa (+55 DDD número).",
     "A **origem** do bot vira a opção certa do campo Origem do Lead; o texto bruto fica em \"Origem dentro do Bot\" (nos disparos, com o nome da campanha).",
     "Na anotação do negócio vem o **link que abre a conversa** do cliente no BotConversa (Central ou Disparos).",
     "**Formulários da Meta:** a automação espera 30 minutos. Se a pessoa não chamou no WhatsApp nesse tempo, distribui pela fila da Meta e cria o negócio com origem Meta.",
     "**Ficha de inscrição do Cora Wainer** (cora.wainerpsicologia.com.br/inscricao): atualiza a pessoa pelo CPF, e-mail ou celular, ou cria uma nova. Preenche todos os campos (documentos, contatos, formação, CRP/CRM, instituição, endereço com CEP e cabeçalho do contrato) e deixa a ficha inteira numa anotação da pessoa.",
     "**Fichas do Jotform**: continuam entrando enquanto o link antigo estiver no ar."
    ]},
    {h: "Posse do lead"},
    {ul: [
     "Novos leads têm **24h** para o primeiro contato. Passou disso, o lead vai para a próxima consultora da fila, com anotação no negócio.",
     "A contagem só corre nos dias com posse ligada (fins de semana e dias marcados no calendário do Controle do Bot ficam de fora).",
     "Trocar a dona do negócio à mão **zera o prazo**: a nova dona ganha 24h novas.",
     "Trocou a dona no Pipedrive, a conversa no BotConversa passa para ela também."
    ]},
    {h: "Fim do atendimento"},
    {p: "A conversa no BotConversa só é finalizada quando **todos** os negócios da pessoa estão perdidos e a conversa está com uma consultora. Se a pessoa tem qualquer negócio aberto ou ganho, a conversa continua."}
   ]},
   {id: "antigo", t: "Funil antigo (ETAPAS DA VENDA COMERCIAL) não é mais usado", b: [
    {p: "O funil **ETAPAS DA VENDA COMERCIAL** está desativado. A automação não deixa negócio novo ficar lá:"},
    {ul: [
     "Negócio **criado, reaberto ou movido** para o funil antigo vai na hora para **FUNIL NOVO › NOVOS LEADS** (se veio do Funil Novo, volta para a coluna em que estava).",
     "**Ganho dado no funil antigo é desfeito**: o negócio reabre em FUNIL NOVO › FECHAMENTO, com anotação fixada e tarefa para a dona.",
     "Negócio já ganho que cai no funil antigo vai para FUNIL NOVO › GANHO (ou VENDAS SITE › Entrada da venda do site, se for do Robson) **sem ganhar de novo**."
    ]}
   ]},
   {id: "conferencia", t: "Conferência final na coluna GANHO", b: [
    {p: "Quando o negócio entra na coluna GANHO, a automação confere a pessoa e o negócio. Se algo for corrigido depois (no negócio ou na pessoa), ela **confere de novo sozinha** e dá o ganho assim que estiver tudo certo."},
    {table: {head: ["O que é conferido", "Regra"], rows: [
     ["Pessoa", "O negócio precisa ter uma pessoa de contato vinculada."],
     ["Nome", "Nome e sobrenome, sem números."],
     ["CPF", "Preenchido e válido (dígitos conferidos). Não pode estar cadastrado em outra pessoa. Se estiver fora do padrão, é ajustado sozinho para 000.000.000-00."],
     ["E-mail", "Preenchido e válido."],
     ["Telefone", "Com DDD."],
     ["Data de nascimento", "Obrigatória e plausível (idade entre 14 e 100 anos). **Não é exigida** para EAD, cursos de extensão e Wainer Play."],
     ["Gênero", "Preenchido."],
     ["Estado civil", "Uma opção só: Solteiro(a), Casado(a), Divorciado(a), Viúvo(a) ou União Estável. **Não é exigido** para EAD, extensão e Wainer Play."],
     ["Endereço", "Com **CEP** no campo \"Endereço (com CEP)\". O CEP precisa existir (consulta ao ViaCEP) e o endereço precisa ter número (ou \"S/N\"). O CEP que o Pipedrive sugere pelo Google não conta."],
     ["Título", "Precisa dizer qual é o produto (não pode ser \"Lead\" ou \"Negócio\")."],
     ["Valor", "Maior que zero. Só negócios com **Forma de pagamento do curso = Cortesia** podem ter valor zero."],
     ["Proprietário", "Quem colocou o negócio na coluna GANHO precisa ser o proprietário (veja a próxima seção)."],
     ["Duplicado", "A pessoa não pode ter outro negócio do mesmo produto aberto, nem ganho nos últimos 180 dias (veja \"Negócios duplicados\")."]
    ]}},
    {h: "Aluno internacional"},
    {p: "Com o campo **Aluno internacional = Sim** na pessoa, CPF e CEP não são exigidos e o telefone (com código do país, ex.: +351...) vira a chave do aluno. CPF inválido de aluno internacional é ignorado."},
    {h: "Como saber o resultado"},
    {ul: [
     "**Tudo certo:** ganho automático, etiqueta verde (liberado), campo \"Existem dados incorretos/faltando\" = \"Dados Ok\" e a tarefa de correção é concluída sozinha.",
     "**Algo errado:** o negócio fica aberto na coluna GANHO, com etiqueta vermelha (não liberado para ganho), uma anotação com a lista do que corrigir e a tarefa \"Corrigir dados para liberar o ganho\" para a dona.",
     "A anotação só se repete se o resultado mudar."
    ]}
   ]},
   {id: "quem", t: "Quem pode dar o ganho", b: [
    {ul: [
     "**Só o proprietário do negócio dá o ganho.** Se outra pessoa arrastar o negócio para a coluna GANHO, a conferência bloqueia até o proprietário ser trocado para quem fez a venda.",
     "Se alguém que **não é o proprietário** clicar no botão Ganho, o ganho é **desfeito na hora**: o negócio reabre (no Funil Novo, volta para a coluna GANHO), recebe anotação fixada e quem tentou dar o ganho recebe uma tarefa.",
     "No funil **VENDAS SITE**, só **Robson Santos** e **Marketing** podem dar ganho. Ganho dado por qualquer outra pessoa lá é desfeito, com anotação e tarefa.",
     "Robson Santos e Marketing podem dar ganho em qualquer funil. As automações (n8n, Pluga) não são bloqueadas por essas regras."
    ]},
    {h: "A venda está no VENDAS SITE, mas é minha"},
    {ol: [
     "Abra o negócio e troque o **proprietário** para você.",
     "Mova o negócio para o **FUNIL NOVO**, na coluna em que a venda está (ou direto em GANHO, se o pagamento e o contrato já estão ok).",
     "Na coluna GANHO, a conferência confere os dados e dá o ganho sozinha."
    ]},
    {h: "Valor zero só com Cortesia"},
    {p: "**Nenhum negócio pode ser ganho com valor zero**, em nenhum funil (Funil Novo, VENDAS SITE, Eventos...), a não ser que a **Forma de pagamento do curso** esteja marcada como **Cortesia**. Vale também para ganhos dados por automação."},
    {ul: ["Ganho com valor zero sem Cortesia é **desfeito na hora**: o negócio reabre (no Funil Novo, volta para a coluna GANHO), recebe anotação fixada e uma tarefa para quem deu o ganho (ou para o proprietário, se foi uma automação).", "Se mesmo assim um ganho com valor zero sem Cortesia chegar ao CORA, ele **não vira matrícula**: o negócio recebe a anotação \"Não enviado ao CORA: valor zerado\" e o caso vai para a central de erros.", "Para corrigir: preencha o valor da venda (ou marque Cortesia, se for o caso) e dê o ganho de novo (no Funil Novo, a conferência dá o ganho sozinha)."]}
   ]},
   {id: "duplicados", t: "Negócios duplicados", b: [
    {p: "Duplicado é quando **a mesma pessoa tem dois negócios do mesmo produto**. O produto é comparado pelo título do negócio (maiúsculas, acentos e pontuação não importam)."},
    {ul: [
     "**Na coluna GANHO:** o ganho fica bloqueado se a pessoa tem outro negócio do mesmo produto **aberto** (em qualquer funil, inclusive VENDAS SITE) ou **ganho nos últimos 180 dias**. A anotação diz qual é o outro negócio, em que funil está e de quem é.",
     "**Na entrada do CORA:** se um ganho chegar e a pessoa já tiver outro ganho do mesmo produto nos últimos 180 dias, ele **não vira matrícula**. O negócio recebe anotação fixada \"Não enviado ao CORA: negócio duplicado\" e o caso aparece na central de erros.",
     "Ganho do mesmo produto há mais de 180 dias conta como recompra ou renovação (ex.: Wainer Play anual) e passa normalmente.",
     "As **transferências de turma** (negócios do Acadêmico Wainer) ficam fora dessa regra."
    ]},
    {h: "O que fazer"},
    {ol: [
     "**É a mesma venda?** Marque como perdido o negócio que está sobrando.",
     "**É uma compra nova de verdade** (outra turma ou edição)? Ajuste o título do negócio para diferenciar e mande para a coluna GANHO de novo."
    ]}
   ]},
   {id: "site", t: "Vendas do site (funil VENDAS SITE)", b: [
    {ul: [
     "As vendas do site (WooCommerce, Hotmart e links de pagamento) entram no funil **VENDAS SITE**. Aluno novo do site não entra sem CEP.",
     "Venda por link (ex.: workshops) fica em **Confirmar pagamento** até o pagamento ser confirmado; depois vai sozinha para **Entrada da venda do site**.",
     "A **conferência leve** confere só o que o CORA precisa (nome, CPF, e-mail, telefone e CEP), grava o resultado em \"Validação integração CORA\" e marca a etiqueta **Aguardando Dados** quando falta algo.",
     "O ganho das vendas do site é dado pela equipe (**Robson Santos** ou **Marketing**), não pela automação."
    ]}
   ]},
   {id: "depois", t: "Depois do ganho", b: [
    {ul: [
     "O ganho vira **aluno, matrícula e contrato no CORA** automaticamente (com a barreira de duplicados).",
     "Ganho que não pode ser processado (ex.: dados faltando ou duplicado) fica registrado na **central de erros** e é reprocessado depois de corrigido.",
     "Negócio ganho **não pode ganhar de novo**: as automações ligadas ao ganho já podem ter rodado.",
     "**Curso cortesia:** vale para qualquer produto. Com o campo \"Curso Cortesia\" marcado no negócio da venda (Formação em TCC, Raciocínio Clínico ou Imersão em Terapia do Esquema), o ganho cria sozinho o negócio ganho da cortesia (funil CURSOS CORTESIA), insere no Moodle, envia o e-mail de boas-vindas e grava a matrícula no CORA. Não crie outro negócio para a cortesia.",
     "As vendas do mês no CORA Wainer usam a **data do ganho** para as consultoras e a data de criação para o site. Negócios do Acadêmico Wainer aparecem como transferência de turma.",
     "Os e-mails do educacional saem sozinhos pelo Cora: **boas-vindas** depois do acesso no Moodle, **código do Laboratório** logo em seguida (Pós em TCC) e **pedido de documentos** 3 dias depois da entrada (Pós). Não dependem mais dos projetos do Pipedrive."
    ]}
   ]},
   {id: "sinais", t: "Etiquetas, campos e anotações", b: [
    {table: {head: ["O que aparece", "O que significa"], rows: [
     ["Etiqueta verde (liberado para ganho)", "A conferência final aprovou os dados."],
     ["Etiqueta vermelha (não liberado para ganho)", "Falta corrigir algo. A lista está na anotação mais recente."],
     ["Campo \"Existem dados incorretos/faltando\" = Dados Ok", "Conferência aprovada. Vazio = não liberado."],
     ["Etiqueta Aguardando Dados", "Venda do site com dado faltando para o CORA."],
     ["Tarefa \"Corrigir dados para liberar o ganho\"", "O ganho foi bloqueado pela conferência. É concluída sozinha quando o ganho sai."],
     ["Anotação ⛔ GANHO DESFEITO", "O ganho foi dado por quem não podia, no funil errado ou com valor zero. A anotação diz o motivo e o que fazer."],
     ["Anotação ⛔ NÃO ENVIADO AO CORA", "Ganho duplicado (a pessoa já tem o mesmo produto ganho) ou valor zerado sem Cortesia."],
     ["Anotação ↪️ NEGÓCIO LEVADO PARA O FUNIL NOVO", "O negócio estava no funil antigo e foi movido."]
    ]}}
   ]}
  ]
 }
  ],
  manuais: [["Vendas do mês", "vendas/#automacoes", "De onde vêm os dados do painel"]]
},

/* ============================== MARKETING ============================== */
marketing: {
  cor: "var(--dado-4)",
  intro: "Planejamento de conteúdo (Calendário de conteúdo), resultados de campanhas, anúncios, redes, sites e disparos, e os relatórios do mês. O manual completo do Calendário de conteúdo está no fim desta página.",
  comecar: [
    ["chart", "Comece pelos Resultados", "Visão geral do mês: leads gerados para o Comercial e vendas que vieram do marketing."],
    ["cal", "Planeje o conteúdo", "No Calendário de conteúdo, programe disparos, posts e e-mails do mês, com responsável e data de entrega."],
    ["coins", "Olhe os anúncios", "Em Anúncios, acompanhe o investimento, o saldo e os alertas do Meta Ads e do Google Ads."],
    ["note", "Feche o mês", "Em Relatórios, gere o relatório do mês e registre observações e aprendizados."]
  ],
  paginas: {
    "marketing.painel": ["Leads do mês por produto e canal", "Vendas que vieram do marketing", "Comparação com o mês anterior"],
    "marketing.calendario": ["Calendário com visualização por mês, semana ou dia (no celular abre na semana)", "Entrega do material sempre 2 dias antes, também em Minhas tarefas do responsável", "Produção em kanban (planejado → publicado) e lista por prazo", "Revisão: comentar, pedir ajuste e aprovar, com aviso ao responsável", "Produto por categoria (Pós-Graduação, Formações, Cursos online, Eventos, Institucional), com \"＋ Criar novo produto\" no próprio formulário", "Objetivo, resultado (leads, cliques) e o status Não aconteceu"],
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
    {t: "Programar um conteúdo no calendário", ic: "cal", passos: [
      ["cal", "Abra o Calendário de conteúdo", "Marketing › Calendário de conteúdo. Clique no número do dia ou em + Conteúdo."],
      ["edit", "Preencha", "Tipo (disparo, rede ou e-mail), título, data, canal, responsável, produto e o link da peça. A entrega fica 2 dias antes, sozinha."],
      ["check", "Revise e aprove", "Quem revisa abre o conteúdo e clica em Pedir ajuste ou Aprovar. O responsável recebe o aviso no sino."],
      ["cal", "Marque como programado", "Agendou na ferramenta? Use 📅 Marcar como programado. Depois da data, o sistema pergunta ao responsável se deu certo."],
      ["check", "Dê o check", "No aviso \"Deu certo?\", toque em ✓ Sim, foi publicado ou ✗ Não aconteceu."]]},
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
    ["Por que a entrega é 2 dias antes da publicação?", "É o prazo combinado para o material ficar pronto e passar pela revisão. A entrega aparece na visão Dia do calendário (com ⏱), na Produção, na Lista e em Minha área › Minhas tarefas de quem é responsável; em vermelho quando atrasa. A grade do Mês e da Semana mostra só as datas de publicação."],
    ["Recebi um aviso \"Deu certo?\". O que faço?", "É um conteúdo que estava programado e cuja data já passou. Toque no aviso e escolha ✓ Sim, foi publicado ou ✗ Não aconteceu. Se mudou de data, use Reprogramar."],
    ["Onde está o manual completo do Calendário de conteúdo?", "Nesta página, em Manual completo › Calendário de conteúdo."],
    ["O saldo do Meta Ads está baixo. Quem é avisado?", "O painel de Anúncios mostra o alerta de saldo. Quem cuida da conta deve recarregar antes de acabar para as campanhas não pararem."],
    ["O que são as etiquetas de ganhos e perdidos?", "São marcações no BotConversa de disparos, sincronizadas com as matrículas do CORA e o Pipedrive, para não mandar oferta a quem já comprou. O manual está em Mensagens."],
    ["Por que os leads do marketing e os do comercial não batem?", "O marketing conta o lead quando ele entra; o comercial conta quando vira negócio no Pipedrive. Veja Operação › Inconsistências para os casos sem origem."],
    ["Onde ficam os links que o marketing usa (Canva, Instagram, admin do site)?", "Em Ferramentas, no menu lateral do Marketing (clique para abrir a lista), e na página do setor."]
  ],
  manuais: [],
  completos: [
 {
  id: "calendario",
  nome: "Calendário de conteúdo",
  pagina: "marketing.calendario",
  lead: "O Calendário de conteúdo é onde o Marketing **planeja, produz, aprova e confirma** tudo o que vai para o público: **disparos de WhatsApp, posts nas redes e e-mails**. Ele substitui o cronograma do Canva e as planilhas: cada conteúdo tem data, responsável, status e histórico, e o sistema avisa as pessoas certas na hora certa.",
  secoes: [
   {id: "onde", t: "Onde fica e quem usa", b: [
    {p: "Menu lateral › **Marketing › Planejamento › Calendário de conteúdo**. Ele tem três telas, que aparecem como submenus:"},
    {ul: ["**Calendário do mês**: o que publica ou envia em cada dia, com visualização por **Dia, Semana ou Mês**.", "**Produção (kanban)**: os conteúdos em colunas por status, filtrados pelos prazos de **hoje, da semana ou do mês**.", "**Lista e prazos**: tudo agrupado por urgência (confirmar, atrasados, próximos 7 dias, resto do mês…)."]},
    {quem: "Quem tem acesso: o grupo **Marketing · equipe** e a **supervisão do Marketing** (permissão Calendário de conteúdo). Quem vê também pode criar e editar."}
   ]},
   {id: "telas", t: "As três telas", b: [
    {h: "Calendário (Dia, Semana, Mês)"},
    {ul: ["Use o seletor **Dia / Semana / Mês** abaixo do título e as setas **‹ ›** para andar um dia, uma semana ou um mês. **Hoje** volta para a data atual.", "**Mês**: a grade do mês com os números do mês no topo (programados, publicados, esperando revisão, entregas atrasadas), **Próximos 7 dias** e o **Resumo do mês** por tipo. **Clique em qualquer parte do dia** para abrir a pauta completa dele e adicionar um conteúdo novo com **+ Conteúdo neste dia**.", "**Semana**: de segunda a domingo, cada conteúdo em um cartão inteiro (tipo, horário, título, responsável e status). Clique no dia para abrir a visão do dia.", "**Dia**: o que publica ou envia no dia, as **entregas de material** do dia e, quando é hoje, as entregas atrasadas.", "No celular o calendário abre na **Semana**; no computador, no **Mês**. A última escolha fica guardada no seu aparelho."]},
    {p: "A **cor do cartão é o status**: **cinza = a fazer**, **amarelo = em andamento** (inclui em revisão e aprovado), **laranja = programado**, **verde = publicado / enviado**, **vermelho = cancelado**. O **Mês** e a **Semana** mostram só as **datas de publicação ou envio**; as **entregas de material** (cartões tracejados com **⏱**, que viram **⚠** quando atrasam) ficam na visão **Dia**, na pauta do dia, na **Produção**, na **Lista** e em **Minhas tarefas**."},
    {p: "Na Semana e no Dia, os cartões ficam separados por **Disparos, Stories, Feed, YouTube, LinkedIn e E-mails**."},
    {h: "Produção (kanban)"},
    {ul: ["Colunas: **A fazer → Em andamento → Em revisão → Aprovado → Programado → Publicado / enviado** (e **Cancelado**, quando houver).", "**Arraste o cartão** para outra coluna para mudar o status.", "O seletor **Hoje / Semana / Mês** filtra pelos **prazos**: a data de **entrega do material**, ou a data de **publicação** quando o material já está pronto (aprovado, programado ou publicado).", "Quando o período inclui hoje, o que está **atrasado** ou **esperando confirmação** sempre aparece, para não sumir do quadro."]},
    {h: "Lista e prazos"},
    {p: "Grupos na ordem de urgência: **Confirmar se foi publicado ou enviado**, **Entregas atrasadas**, **Próximos 7 dias**, **Ainda neste mês**, **Mais adiante**, **Aprovados e programados**, **Publicados e enviados (30 dias)** e **Cancelados (30 dias)**. No computador dá para trocar o status direto na tabela."}
   ]},
   {id: "criar", t: "Criar um conteúdo", b: [
    {passos: [["Clique em **+ Conteúdo**", "Ou clique no dia e em **+ Conteúdo neste dia** (no mês), no **+** de um dia (na semana) ou em **+ Conteúdo neste dia** (no dia): a data já vem preenchida."], ["Escolha o tipo", "**Disparos**, **Stories**, **Feed**, **YouTube**, **LinkedIn** ou **E-mails**. O tipo define a lista de canais."], ["Preencha e salve", "O responsável recebe um aviso no sino e a entrega do material entra em **Minhas tarefas** dele."]]},
    {table: {head: ["Campo", "Para que serve"], rows: [
     ["Título", "O nome do conteúdo como o time reconhece (ex.: \"Carrossel sobre esquemas iniciais\")."],
     ["Data e horário", "Quando **publica** (redes) ou **envia** (disparos e e-mails). Sem horário, o sistema considera **9h** para cobrar a confirmação."],
     ["Entrega do material", "Calculada sozinha: **sempre 2 dias antes** da data. Não precisa preencher."],
     ["Canal", "Disparos: WhatsApp (API), lista, grupo, SMS. Stories: Instagram. Feed: Instagram feed, carrossel e reels, Facebook, TikTok. YouTube e LinkedIn têm o próprio canal. E-mails: RD Station, régua de nutrição, transacional."],
     ["Status", "Em que etapa está (veja \"O caminho de um conteúdo\")."],
     ["Responsável", "Quem produz e cuida do conteúdo. Recebe os avisos e a tarefa da entrega."],
     ["Prioridade", "Alta, média ou baixa. Aparece em Minhas tarefas."],
     ["Produto / curso", "O que está sendo divulgado, por categoria (veja \"Produtos e categorias\")."],
     ["Campanha", "Agrupa conteúdos de uma mesma ação (ex.: Promo de Natal, #EUSOUWAINER)."],
     ["Público / segmento", "Só disparos e e-mails: para quem vai (ex.: Ganhos FTCC, Perdidos Pós TCC, etiqueta do BotConversa)."],
     ["Objetivo", "O que se espera do conteúdo (leads para as consultoras, engajamento, levar para o YouTube…)."],
     ["Link", "A peça, a arte no Canva ou o rascunho (sempre começando com https://)."],
     ["Texto / legenda", "A mensagem do disparo, a legenda do post ou observações."],
     ["Resultado", "Depois de publicar: leads, cliques, respostas (ex.: \"64 cliques\")."]]}},
    {tip: "**Duplicar** copia o conteúdo (útil para o mesmo disparo em outro horário ou público). **Excluir** pede confirmação com um segundo clique."}
   ]},
   {id: "produtos", t: "Produtos e categorias", b: [
    {p: "A lista de **Produto / curso** começa com os produtos em andamento de Vendas e do Controle do Bot, separados por categoria: **Pós-Graduação**, **Formações**, **Cursos online**, **Eventos e encontros** e **Institucional**."},
    {passos: [["Abra a lista Produto / curso", "No formulário do conteúdo."], ["Escolha \"＋ Criar novo produto…\"", "É a última opção da lista."], ["Dê o nome e a categoria", "Escolha uma categoria existente ou **＋ Nova categoria…** e clique em **Criar**. O produto passa a valer para todo o time."]]},
    {p: "No topo das telas, o filtro **Todos os produtos** mostra um produto só ou uma **categoria inteira**."}
   ]},
   {id: "status", t: "O caminho de um conteúdo (status)", b: [
    {table: {head: ["Status", "Quando usar", "O que o sistema faz"], rows: [
     ["A fazer", "A ideia está no calendário, mas ainda não começou.", "A entrega aparece em Minhas tarefas como **A fazer**."],
     ["Em andamento", "Alguém está fazendo a peça, o texto ou o vídeo.", "Em Minhas tarefas fica **Fazendo**."],
     ["Em revisão", "O material está pronto e espera a revisão.", "Conta em **Esperando revisão** no topo do mês."],
     ["Aprovado", "Revisado e aprovado; falta programar ou publicar.", "A entrega conta como **feita**."],
     ["Programado", "Já está **agendado** na ferramenta (Meta, BotConversa, RD).", "Depois da data e hora, pergunta ao responsável **\"Deu certo?\"**."],
     ["Publicado / enviado", "Foi ao ar.", "Conta como publicado no Resumo do mês."],
     ["Cancelado", "Não foi publicado (faltou material, mudou a estratégia…).", "Sai de Minhas tarefas e fica registrado em **Cancelados**."]]}},
    {ok: "Para mudar o status: arraste o cartão na Produção, troque no campo **Status** do formulário, use os botões **📅 Marcar como programado** e **Marcar como publicado**, ou troque direto na Lista (computador)."}
   ]},
   {id: "entrega", t: "Entrega do material e Minhas tarefas", b: [
    {p: "A **entrega do material é sempre 2 dias antes** da publicação ou do envio: é o prazo para a peça ficar pronta e passar pela revisão."},
    {ul: ["Aparece com **⏱** na visão **Dia** do calendário e na **Minha área › Minhas tarefas** do responsável (a grade do Mês e da Semana mostra só a publicação), com o nome **\"Entrega: <título>\"**.", "Marcar a tarefa como **Feita** em Minhas tarefas deixa o conteúdo como **Aprovado** (se já estava programado ou publicado, continua assim). **Fazendo** deixa **Em andamento**.", "Passou da data e o material não está aprovado: a entrega aparece como **⚠ atrasada** no calendário, na Produção e na Lista."]}
   ]},
   {id: "revisao", t: "Revisão: comentar, pedir ajuste e aprovar", b: [
    {p: "Dentro do conteúdo, em **Revisão e comentários**, escreva e escolha:"},
    {table: {head: ["Botão", "O que acontece"], rows: [
     ["Comentar", "Registra o comentário no histórico do conteúdo."],
     ["Pedir ajuste", "Registra o pedido, volta o conteúdo para **Em andamento** (se estava em revisão ou aprovado) e **avisa o responsável** no sino."],
     ["✓ Aprovar", "Muda para **Aprovado** e **avisa o responsável**."]]}},
    {tip: "O histórico fica guardado no conteúdo: quem comentou, quando e o quê."}
   ]},
   {id: "programado", t: "Programado e a confirmação \"Deu certo?\"", b: [
    {p: "Quando o material já está **agendado** na ferramenta, marque **📅 Marcar como programado**. Assim ninguém precisa lembrar de voltar para conferir: o próprio sistema pergunta."},
    {passos: [["Marque como programado", "No conteúdo, botão **📅 Marcar como programado** (ou arraste para a coluna Programado)."], ["Chega a data e a hora", "A cada 10 minutos o sistema confere. Passou a data e a hora (sem horário, 9h), o responsável recebe no sino **\"Deu certo? <título>\"**."], ["Dê o check", "O aviso abre o conteúdo com **✓ Sim, foi publicado/enviado**, **✗ Não aconteceu** ou **Reprogramar**. Nos cartões, no kanban e na Lista também aparecem os botões **✓ Deu certo** e **✗**."]]},
    {ul: ["Enquanto ninguém confirma, o status aparece como **Confirmar?** e o conteúdo fica no grupo **Confirmar se foi publicado ou enviado** da Lista.", "**Reprogramar**: troque a data ou a hora e salve. O conteúdo continua Programado e a pergunta vale para a nova data.", "**✗ Não aconteceu** muda para **Cancelado**, registra no histórico e tira o conteúdo das tarefas."]},
    {alerta: "Sem responsável, o aviso vai para quem criou o conteúdo. Deixe sempre um responsável para a confirmação chegar à pessoa certa."}
   ]},
   {id: "avisos", t: "Avisos que o calendário manda", b: [
    {table: {head: ["Quando", "Quem recebe", "Aviso"], rows: [
     ["Um conteúdo é criado ou passado para alguém", "O novo responsável", "\"Post/Disparo/E-mail para você\", com a data de publicação e a entrega do material."],
     ["Alguém pede ajuste", "O responsável", "\"Ajuste pedido: <título>\", com o comentário."],
     ["Alguém aprova", "O responsável", "\"Aprovado: <título>\"."],
     ["Passa a data/hora de um conteúdo programado", "O responsável (ou quem criou)", "\"Deu certo? <título>\", pedindo a confirmação."]]}},
    {p: "Ninguém recebe aviso das próprias ações. Tocar no aviso abre o conteúdo direto no calendário."}
   ]},
   {id: "filtros", t: "Filtros e busca", b: [
    {ul: ["**Tudo / Disparos / Stories / Feed / YouTube / LinkedIn / E-mails**: com o total de cada tipo.", "**Toda a equipe / Só os meus / uma pessoa**: filtra pelo responsável.", "**Todos os produtos / uma categoria / um produto**.", "**Buscar**: procura no título, texto, produto, campanha, público, objetivo e resultado.", "**Limpar** tira os filtros. O tipo, o responsável e o produto escolhidos ficam guardados no seu aparelho."]},
    {tip: "A busca do topo do CORA Wainer (lupa ou Ctrl K) também encontra conteúdos do calendário."}
   ]},
   {id: "celular", t: "No celular", b: [
    {ul: ["Abre na **Semana**, com um dia embaixo do outro. Toque no dia para ver só ele.", "No Mês, os conteúdos viram faixas coloridas; toque no dia para abrir a visão do dia.", "O botão **+** do topo cria um conteúdo; o formulário abre em tela cheia.", "Se a tela parecer antiga depois de uma atualização, feche e abra o CORA Wainer de novo."]}
   ]},
   {id: "dezembro", t: "De onde vieram os dados de dezembro", b: [
    {p: "O **Cronograma DEZEMBRO** do Canva (feed, stories, disparos e e-mails de 14 a 31/12) foi importado para o calendário em 18/12/2026. Feed e stories ficaram com o Leonardo; disparos e e-mails, com o Patrick. As anotações do Canva estão no campo de texto de cada conteúdo, e os leads e cliques, em **Resultado**."},
    {ok: "A partir de agora o planejamento é feito direto no calendário, sem o Canva: tudo o que for criado aqui já entra nas tarefas e nos avisos."}
   ]}
  ]
 }
  ]
},

/* ============================== EDUCACIONAL ============================== */
educacional: {
  cor: "var(--dado-3)",
  intro: "Turmas e cursos, alunos, o que se cria e o andamento de cada solicitação, calendário educacional, relacionamento, engajamento, secretaria, Moodle, pedagógico e Wainer Play. Tudo é editado aqui no Cora Wainer: os cadastros e as configurações ficam dentro de cada área, com os botões Novo e Editar.",
  comecar: [
    ["educacional", "Veja as turmas", "Em Turmas e cursos › Painel de turmas, cada cartão mostra ativos, score médio e o próximo evento."],
    ["user", "Ache um aluno", "Em Alunos, busque pelo nome, CPF ou e-mail e abra a ficha completa."],
    ["cal", "Confira o calendário", "Em Calendário educacional, veja as aulas e lives do dia, com suporte e checklist."],
    ["plus", "Crie e acompanhe", "Em Novos, crie aluno, matrícula, movimentação, curso e turma. Em Acompanhamento das solicitações, veja onde está cada pedido e se cada automação aconteceu."],
    ["edit", "Altere onde está o dado", "Curso, edição, turma, cronograma, catálogo e professor se alteram na própria tela de Turmas e cursos (botões Novo e Editar). Configurações do calendário ficam no Calendário; e-mails e códigos do Laboratório, na Secretaria; programas e documentação do Moodle, no Moodle."]
  ],
  paginas: {
    "educacional.academico": ["Ativos por turma de Pós, Formação e Wainer Play", "Movimentações e saídas do mês", "Evolução mês a mês e relatórios"],
    "educacional.cora": ["Painel de turmas com score médio da turma", "Análise completa de cada turma: educacional, financeiro e movimentações", "Cursos, catálogo, cronogramas, professores e produção", "Novo e Editar na própria tela (quem tem a função Criar e alterar cursos, turmas e cadastros): curso, edição, turma, disciplina do cronograma, catálogo e professor", "Na ficha do curso: edições, Nova turma, Nova edição e Nova disciplina no catálogo; na turma: Editar turma, Cronograma e Evolução no Painel Acadêmico"],
    "educacional.alunos": ["Busca de alunos e ficha completa (score, nível, matrículas, financeiro, engajamento)", "Novo aluno (com conferência de duplicados por CPF, e-mail e telefone), Editar dados e Nova matrícula, para quem tem a permissão Editar alunos e matrículas", "Cadastros repetidos: compara, mescla e desfaz, para quem tem a permissão Editar alunos e matrículas", "Panorama da base por nível da jornada", "Matrículas do mês, movimentações, trancados e cancelados", "Registrar cancelamento, trancamento, transferência, retenção e regularização (vai para o CORA, o Pipedrive e o financeiro)"],
    "educacional.bot": ["Cartão de cada assunto do menu com a foto de quem recebe agora; clique para mudar a responsável e as reservas", "Botão ONLINE/OFFLINE de cada pessoa da equipe", "Escalas: no dia X tudo (ou um assunto) vai para uma pessoa", "Férias e folgas escolhendo para quem vai tudo da pessoa", "Horário da semana e calendário de funcionamento: horário de cada dia (especial ou fechado, com mensagem própria) e pausas agendadas", "Plantões lidos do Calendário educacional e registro de cada conversa", "Indicadores: atendimentos por dia, assunto, pessoa, dia da semana, horário e curso, com comparação ao período anterior"],
    "educacional.pedagogico": ["Projetos pedagógicos de Pós, Formação, Extensão e Wainer Play, com etapas, prazos e histórico", "Kanban da produção com Concluir etapa", "Agenda de gravações do estúdio (semana, mês e lista), com choque de horário e Reagendar", "Gravações sincronizadas com o Google Agenda do estúdio"],
    "educacional.moodle": ["Uso dos alunos: tempo até o primeiro acesso, até a primeira atividade e até concluir o curso, progresso, quem parou, efeito de entrar na primeira semana e horários de mais movimento", "Painel de números: usuários, cursos, coortes, inscrições e quem acessou nos últimos dias (24 horas a 1 ano)", "Produtos × Moodle: cada produto em venda com a forma de entrada (coorte ou curso) e a conferência", "Engajamento dos alunos: régua de e-mails (progresso, quem sumiu, encontros ao vivo) com revisão e aprovação antes de sair", "Inconsistências: matrícula sem acesso, prazo vencido, acesso infinito, acesso sem matrícula válida e Moodle sem matrícula, com a correção pela própria tela", "Espelho de todos os cursos e coortes do Moodle, com os membros de cada coorte", "Criar curso em branco ou copiando outro, e alterar curso", "Criar e alterar coortes, incluir pessoas por e-mail e tirar pessoas", "Pedidos ao Moodle com a situação de cada um e aviso no sino", "Configurações das turmas: Programas do Moodle (categorias de cada turma) e Documentação no Moodle (tarefa de envio de cada curso)"],
    "educacional.calendario": ["Aulas, lives, avaliações e práticas por dia", "Suporte e plantão de cada evento", "Checklist de preparo e conflitos de agenda", "Clique num evento para ver os detalhes: resumo, Zoom, preparo e tarefas da equipe", "Quem edita o calendário: Novo evento, Editar evento, Excluir e Distribuir tarefas (do evento ou do mês escolhido na lateral)", "Marcar tarefa OK atualiza o preparo do evento, e o contrário também; o responsável também marca pela Minha área", "Importar eventos: cole as linhas da planilha ou envie o arquivo; a tela confere curso, turma, tipo e duplicados antes de gravar, e dá para desfazer o lote", "Todo evento precisa de curso; a agenda completa aparece na ficha do curso e na análise da turma", "Configurações (mesmo menu, com a função Configurações do calendário): tipos de evento, regras de tarefas, lembretes e equipe"],
    "educacional.relacionamento": ["Quem chamar: fila do dia por prioridade, com WhatsApp, ligação, e-mail e registro do contato", "Ver matrículas: todas as matrículas do aluno (compra, Moodle, documentação, parcelas vencidas e contatos anteriores) sem sair da lista", "Contatos realizados: todos os contatos por período, pessoa, canal e resultado, com Excel", "Painel de indicadores: fila de hoje, contatos por semana e por pessoa, taxa de resposta e o que aconteceu depois do contato", "Como definimos quem chamar: a régua explicada, com prazos, níveis e critérios editáveis, ideias e histórico"],
    "educacional.acompanhamento": ["Engajamento no Moodle por turma e aluno (coluna Liberadas feitas: atividades feitas sobre as que o Moodle já liberou; Conclusão do curso: sobre o curso todo)", "Quem já pode certificar", "A documentação dos alunos fica em Secretaria › Documentos dos alunos"],
    "educacional.secretaria": ["Documentos dos alunos", "E-mails enviados", "Contratos assinados no ZapSign", "E-mails › Modelos e Tipos de e-mail (função Ver os modelos de e-mail e enviar para alunos; para mudar, Criar e editar modelos de e-mail): editar textos, anexos e cursos vinculados", "Códigos do Laboratório (com a função Códigos do Laboratório)"],
    "educacional.novos": ["Novo aluno, nova matrícula e nova movimentação", "Novo curso e nova turma (com a edição) em formulários guiados", "Cada campo explica para que serve e quais integrações dependem dele (Vendas, Moodle, Sophia, Omie)", "Depois de criar curso ou turma, a lista do que falta para vender e liberar o Moodle"],
    "educacional.cadastros": ["Cursos, edições, turmas e cronogramas das turmas: criar e alterar", "Professores (dados pessoais só com a permissão de Professores)", "Catálogo de disciplinas e cadastros do Moodle (programas por turma e cursos de documentação)", "O sistema confere os vínculos: turma de um curso, edição do mesmo curso, disciplina de uma turma"],
    "educacional.configuracoes": ["Tipos de evento: quais tarefas cada tipo de evento gera", "Regras de tarefas: tarefa, responsável, prazo e item do preparo que ela marca", "Lembretes: quantos dias antes saem o lembrete antecipado e o de véspera, por dia da aula", "Equipe: quem pode ser responsável e suporte (marque Inativo para tirar alguém)", "Mudanças valem para as próximas distribuições; tarefas já distribuídas não mudam"],
    "educacional.emails": ["Modelos de e-mail do Educacional por tipo (boas-vindas, documentos, Laboratório e outros), com os cursos vinculados e os envios dos últimos 30 dias", "Editar o texto com negrito, itálico, sublinhado, links e listas, e inserir campos do aluno ({{primeiro_nome}}, {{curso}}…)", "Anexos que vão em todo envio (até 10 MB cada)", "Escolher os cursos e produtos que recebem cada e-mail de boas-vindas", "Prévia, envio de teste para você e histórico de versões", "Tipos de e-mail: criar tipos novos e ver quando cada um sai"],
    "educacional.laboratorio": ["Vagas de código do Laboratório Wainer: livres, enviadas e com aluno a identificar", "Cadastrar código novo do terceirizado com várias vagas de uma vez", "Corrigir uma vaga (aluno, datas, situação e observações)", "Acesso restrito a quem cuida dos códigos"],
    "educacional.faq": ["Passo a passo de tudo no CORA, com busca"]
  },
  guias: [
    {t: "Chamar alunos e registrar o contato", ic: "users", passos: [
      ["users", "Abra Quem chamar", "Educacional › Relacionamento com o Cliente › Quem chamar (a Cobrança abre por Financeiro › Quem chamar (Cobrança)). Escolha a sua equipe no topo: Relacionamento com o Cliente, Documentação e certificação ou Cobrança. Os mais urgentes aparecem primeiro; os botões coloridos filtram por motivo. No alto, Para chamar agora mostra quantos entraram desde o dia anterior e quantos foram contatados hoje: quem é contatado sai da fila, e o total pode subir porque entram alunos novos todo dia."], ["users", "Confira quem já foi contatado", "No seletor Mostrar, escolha Só quem já foi contatado ou Só quem eu contatei: a lista mostra esses alunos, do contato mais recente para o mais antigo. Fila + quem já foi contatado mostra todos juntos. O relatório em Excel abre na aba Contatos feitos, com todos os contatos registrados."],
      ["educacional", "Veja as matrículas", "Antes de falar, toque em Ver matrículas (ou no curso, abaixo do nome): abre todas as matrículas do aluno com compra, Moodle, documentação, parcelas vencidas e contatos anteriores, sem sair da lista. As que colocaram o aluno na lista vêm primeiro, destacadas."],
      ["chat", "Fale com o aluno", "Use WhatsApp, Ligar ou E-mail no cartão do aluno. O cartão mostra telefone e e-mail, curso matriculado, data de matrícula (há quantos dias), dias sem acessar o Moodle, progresso nas atividades já liberadas e a situação das parcelas; o que pede atenção fica em vermelho. Quem tem mais de uma matrícula na fila ganha uma linha por matrícula. Os outros motivos (documentação, acesso terminando etc.) aparecem logo abaixo."],
      ["check", "Registre o contato", "Toque em Registrar contato: canal, motivos, o que o aluno disse, resultado e, se combinar, a data do próximo contato. Vai sozinho para o CORA."],
      ["clock", "Ele sai da fila", "Quem foi contatado some da lista pelos dias definidos na régua, ou até a data de próximo contato."],
      ["chart", "Acompanhe", "Contatos realizados lista tudo o que foi feito; o Painel de indicadores mostra resposta, retorno ao Moodle e pagamentos depois do contato."]]},
    {t: "Ajustar quem entra na lista de Quem chamar", ic: "note", passos: [
      ["note", "Abra Como definimos quem chamar", "Educacional › Relacionamento com o Cliente. Cada critério mostra a regra em uma frase e quantos alunos estão na fila por ele hoje."],
      ["edit", "Toque em Editar", "Ligue ou desligue o critério, mude prazos (dias), nível, a equipe que chama, categorias de curso e os textos de por que chamar e como abordar."],
      ["gauge", "Configuração geral", "Dias fora da fila depois do contato e os pontos de cada nível, que ordenam a lista."],
      ["alert", "Ainda pensando?", "Escreva no campo Em discussão do critério ou crie uma ideia em Ideias e pontos para pensar. Toda mudança fica no histórico, com quem mudou."]]},
    {t: "Acompanhar se a movimentação foi concluída", ic: "check", passos: [
      ["activity", "Abra Alunos › Movimentações", "Aparecem todas, com o filtro Origem (Cora Wainer ou CORA antigo), inclusive as do CORA antigo (solicitada, decisão e matrícula atualizada). Cada movimentação feita pelo Cora Wainer aparece num cartão com as 5 etapas: registrada, matrícula atualizada, Pipedrive, tarefa do financeiro e Sophia atualizado. Verde é feita, azul é pendente, amarelo é atrasada, vermelho é erro e tracejado é não se aplica."],
      ["seta", "Toque no cartão", "O detalhe mostra cada etapa com data, prazo e o que falta. Ali dá para abrir os negócios no Pipedrive, ver quem do financeiro tem a tarefa do Sophia e marcar como feita uma etapa resolvida fora do sistema."],
      ["alert", "Comece pelos que pedem ação", "O número Pedem ação filtra as movimentações com erro ou etapa atrasada."]]},
    {t: "Ver tudo o que acontece numa matrícula", ic: "educacional", passos: [
      ["busca", "Abra a ficha do aluno", "Educacional › Alunos, busque o aluno e vá na aba Matrículas."],
      ["seta", "Toque em Ver detalhes da matrícula", "No cartão da matrícula. Abre uma página só dela: dados, negócio no Pipedrive (Ganho, Perdido ou Em aberto, com link), compra e contrato, parcelas, renegociações, Moodle (engajamento, cursos e liberações), documentação, movimentações, documentos, e-mails e a linha do tempo."],
      ["cal", "Estender o prazo de acesso", "No cartão da matrícula (ou no detalhe), toque em Estender acesso, escolha a nova data (ou +1, +3, +6 meses ou +1 ano), o motivo e os cursos do Moodle que mudam. O Cora Wainer muda o prazo na hora, o Moodle é atualizado em até 1 minuto e a extensão aparece na linha do tempo do aluno com a situação no Moodle."],
      ["activity", "Veja os acessos do aluno no Moodle", "Na ficha do aluno, a aba Moodle lista todos os acessos que ele tem ou já teve, por matrícula, com a situação de cada um: acesso ativo, suspenso ou expirado, removido ou sem inscrição. O cartão de cada matrícula também mostra um resumo. Atualiza a cada 3 horas."],
      ["activity", "Veja todos os cursos do aluno no Moodle", "Na aba Estudos, Todos os cursos no Moodle mostra o usuário, as coortes e cada curso em que o aluno está inscrito: os desta matrícula, os que ainda estão sem inscrição, os de outras matrículas e os sem matrícula no CORA (cortesias, documentação). Atualiza a cada 3 horas."],
      ["check", "Leia a jornada e os avisos", "No topo, os 6 passos (venda, contrato, acesso, estudos, documentação, conclusão) ficam verdes quando estão ok, amarelos quando pedem atenção e vermelhos quando há problema. O quadro Pede atenção diz o que fazer, e ver leva à aba certa (Resumo, Financeiro, Estudos ou Histórico)."],
      ["grid", "Troque de matrícula", "No topo, os atalhos de Outras matrículas levam direto para as outras; Todas as matrículas volta para os cartões."]]},
    {t: "Mesclar cadastros repetidos de um aluno", ic: "users", passos: [
      ["users", "Abra Alunos › Cadastros repetidos", "A lista mostra quem parece ser a mesma pessoa, inclusive com CPFs diferentes. Também dá para começar pela ficha do aluno, em Mesclar cadastro."],
      ["busca", "Clique em Comparar e mesclar", "Escolha o cadastro que fica. O Cora sugere o que tem mais matrículas. Depois, escolha o dado certo no que for diferente: nome, CPF, e-mail, endereço."],
      ["alert", "Diga se o outro CPF também é da pessoa", "Sim: uma compra feita com ele entra neste cadastro, sem criar outro. Não: está errado ou é de outra pessoa, como quem pagou."],
      ["check", "Confirme", "Matrículas, contratos, parcelas, documentos e histórico passam para o cadastro que fica. Pipedrive, Moodle, Omie e Sophia não mudam."],
      ["seta", "Errou? Desfaça", "Em Cadastros repetidos › Já mesclados, Desfazer devolve o cadastro e o que era dele."]]},
    {t: "Conferir se uma solicitação foi até o fim", ic: "activity", passos: [
      ["activity", "Abra Acompanhamento das solicitações, no topo do menu", "Cada matrícula, movimentação, venda parada na central e turma nova aparece com a trilha de etapas. Verde = feito; laranja com ponto = pendente no prazo; laranja com ! = atrasado; vermelho = erro; tracejado com ? = sem registro (nenhuma automação registra essa etapa para essa origem)."],
      ["grid", "Escolha a aba", "A tela abre em Vendas das consultoras, com filtro por consultora. As outras abas são Site e Hotmart, Cursos gratuitos (formulários, cortesias e campanhas), Movimentações, Turmas e Todas. O número é quantas estão em aberto e fica vermelho quando alguma está com erro ou atrasada."],
      ["alert", "Comece por Com erro e Atrasadas", "Clique na situação para ver só ela; Em aberto volta a mostrar todas. A lista mostra só o que está em aberto, com erros e atrasos primeiro."],
      ["grid", "Veja por setor no quadro", "Quadro por setor mostra as mesmas solicitações em três colunas: Comercial (vendas paradas), Educacional e Financeiro. O cartão fica na coluna do setor que precisa agir e sai dela quando a etapa é resolvida; se depende de mais de um, aparece em cada um. Resolver abre a trilha com os botões. No Sophia, Cadastrado conclui a etapa na hora."],
      ["book", "Entenda o processo", "O botão Como funciona explica, etapa por etapa, o que é automático, quem faz o que é manual, como o Cora confere, o prazo e o que fazer se parar. Há uma aba para pós e formações, extensões, site, Hotmart, cursos gratuitos, movimentações e turmas."],
      ["user", "Abra a ficha do aluno", "O botão Ficha, no cartão do quadro, e Abrir a ficha do aluno, nos detalhes, levam ao cadastro do aluno no Cora."],
      ["check", "Veja o que já foi concluído", "O botão Concluídas no mês mostra as que terminaram no mês atual. Quando o mês vira, elas saem da tela e ficam na ficha do aluno: abra a matrícula, aba Histórico, Da solicitação ao acesso."],
      ["busca", "Olhe um curso por vez", "Em Filtros, escolha o curso. As situações, a lista, o CSV e o Conferir o que está sem confirmação passam a valer só para ele. Limpar tudo tira os filtros."],
      ["seta", "Abra Ver o que falta", "Cada etapa pendente diz o motivo e tem o botão para onde se resolve (Moodle, Contratos, Mapeamento, pedidos de movimentação, Pipedrive)."],
      ["busca", "Sem confirmação? Clique em Verificar", "O Cora Wainer confere de verdade no Moodle (o aluno tem cadastro e está no curso? no cancelamento, já saiu?), no Gmail do Educacional (saiu e-mail de acesso ou boas-vindas?) e no BotConversa (o contato tem a etiqueta de ganho do curso?). Em até 2 minutos a etapa fica verde ou mostra o que falta. \"Verificar sem confirmação\" na barra confere todas de uma vez."],
      ["alert", "Venda parada ou erro da central", "Venda parada é do Comercial: a consultora trata as dela, e a gestão comercial e o Educacional podem tratar qualquer uma. Abra Ver o que falta: a tela diz o que aconteceu (ex.: o aluno já tem acesso ativo, curso sem prazo de acesso, título reconhecido por duas linhas do Mapeamento), mostra as matrículas que o aluno já tem e como resolver. Depois de corrigir, use Reprocessar a venda; se resolveu à mão, Marcar como resolvido (conte o que foi feito)."],
      ["users", "Aluno que voltou", "Quem assinou o Wainer Play de novo ou comprou outra vez um curso de extensão aparece como Reingresso, Recompra ou Renovação, com a data da volta. Se o curso é no Moodle, a etapa Acesso no Moodle só fica verde quando o prazo novo estiver lá; até isso, abra a ficha e estenda o acesso."],
      ["check", "Feito fora do sistema? Marque como feito", "Ex.: Pipedrive atualizado à mão, Moodle liberado direto no Moodle, Sophia lançado. Fica registrado quem marcou, com observação; dá para desfazer."],
      ["financeiro", "Sophia (pós e formações)", "O financeiro recebe uma tarefa em Minha área a cada matrícula nova: cadastrar o aluno no Sophia. O cliente no Omie é criado sozinho em até 10 minutos. Ao marcar a tarefa como feita, a etapa do Sophia fica concluída aqui e a tarefa sai da lista dos colegas."],
      ["clock", "Prazos", "Quem tem a função Configurações do calendário ajusta, em Mais opções › Mudar os prazos, quanto tempo cada etapa pode levar e desliga etapas que não se aplicam."]]},
    {t: "Editar ou criar um e-mail para os alunos", ic: "note", passos: [
      ["note", "Abra Educacional › Secretaria › Modelos de e-mail", "Os e-mails aparecem agrupados por tipo, com os cursos que recebem cada um. Use os filtros de tipo e curso para achar o que procura."],
      ["check", "Edite o texto e confira a prévia", "Clique no e-mail. Mude assunto e texto como num editor comum; em Inserir campo do aluno entram o primeiro nome, o curso e outros dados que mudam por aluno. A prévia ao lado mostra como fica para uma aluna de exemplo."],
      ["plus", "Anexe arquivos e vincule os cursos", "Em Anexos, suba PDFs ou imagens (até 10 MB): vão em todo envio. Em Cursos e produtos, escolha o curso e marque os produtos que recebem este e-mail de boas-vindas."],
      ["mail", "Salve e mande um teste para você", "Salvar vale para os próximos envios. Enviar teste para mim manda o e-mail com os anexos para o seu e-mail da Wainer. A versão anterior fica guardada no histórico."],
      ["check", "Ative ou desative", "Cada cartão da lista tem a chave Ativado/Desativado. Desativado não sai em nenhum envio automático (boas-vindas, Andamento, cortesias) até ser ativado de novo; o teste continua funcionando. O filtro Situação mostra só os ativados ou só os desativados."]]},
    {t: "Enviar um e-mail para um aluno específico", ic: "mail", passos: [
      ["busca", "Clique em Enviar e-mail", "No alto de Secretaria › Modelos de e-mail (ou em ✉ Enviar no cartão, que já traz o e-mail escolhido). Na janela, escolha o e-mail e busque o aluno pelo nome, e-mail ou CPF. Qualquer pessoa com acesso aos e-mails pode enviar."],
      ["book", "Escolha a matrícula", "Ela define o curso e a turma que aparecem no e-mail (a turma só aparece em Pós, Especialização e Formação em TE). Confira o e-mail de destino: dá para trocar."],
      ["mail", "Clique em Enviar para o aluno", "Sai do educacional@, com os anexos, em até 1 minuto. A tela mostra quando saiu, e o envio fica em Envios recentes com o seu nome."],
      ["alert", "Quando não dá para enviar", "E-mail desativado ou com alterações não salvas não sai. O e-mail do Laboratório só pode ser enviado por quem cuida dos Códigos do Laboratório, e só se o aluno já tiver código reservado."]]},
    {t: "Montar um e-mail com o design em blocos", ic: "mail", passos: [
      ["edit", "Abra o e-mail em Secretaria › Modelos de e-mail", "Os e-mails têm cabeçalho (rótulo, título, linha do curso e resumo da caixa de entrada) e blocos: texto, título de seção, quadro de acesso, item com ícone, destaque, código, botão, contatos e despedida."],
      ["plus", "Monte com os blocos", "Use \"+ Adicionar bloco aqui\" entre os blocos, ↑ ↓ para mudar a ordem, ⧉ para repetir um bloco e × para tirar. Para formatar ou inserir um campo do aluno, clique no texto e use a barra de cima."],
      ["users", "Turma só onde faz sentido", "Na linha do curso, {{curso_turma}} ou {{turma_sep}} mostram a turma apenas em Pós-Graduação, Especialização e Formação em Terapia do Esquema (e nunca \"Única\"). A turma vem da matrícula do aluno."],
      ["seta", "Duplicar para outro e-mail", "O botão ⧉ Duplicar (no cartão ou no topo do e-mail) cria uma cópia desativada, sem cursos e sem anexos. Ajuste, vincule os cursos e ative."],
      ["clock", "Texto antigo guardado", "A versão anterior de cada e-mail fica em Versões anteriores. E-mail ainda em texto simples tem o botão Usar o design novo."]]},
    {t: "Lançar um curso ou uma turma nova", ic: "book", passos: [
      ["plus", "Abra Educacional › Novos", "Novo curso (se ele ainda não existe) e depois Nova turma. Também dá para criar direto em Turmas e cursos › Cursos (Novo curso) e, na ficha do curso, Nova turma e Nova edição. Cada campo explica para que serve; as etiquetas mostram quais integrações usam o campo."],
      ["edit", "Curso: escolha o modelo de acesso", "Por turma (Pós, Formação), Individual (Extensão, gravados) ou Turma única. Em Individual e Turma única, o prazo de acesso em dias é obrigatório: é com ele que a venda calcula o fim do acesso."],
      ["users", "Turma: escolha ou crie a edição", "O código da turma é sugerido pela edição e pelo polo. Só turma Em andamento recebe venda nova."],
      ["check", "Siga a lista de próximos passos", "Coorte e programa no Moodle, produto à venda (peça à equipe de Sistemas pelo chamado, com o código), cronograma e aulas no calendário. Sem o produto à venda, a venda não vira matrícula sozinha."]]},
    {t: "Cadastrar um aluno novo", ic: "user", passos: [
      ["busca", "Busque antes", "Também em Educacional › Novos › Novo aluno. Em Educacional › Alunos, procure pelo nome, CPF, e-mail ou telefone. Se o aluno já existe, abra a ficha e use Editar dados."],
      ["plus", "Toque em Novo aluno", "Ao lado da busca (só aparece para quem tem a permissão Editar alunos e matrículas)."],
      ["edit", "Preencha", "Nome completo, CPF e e-mail são obrigatórios. Aluno de fora do Brasil: marque Aluno internacional (CPF e CEP deixam de ser obrigatórios; telefone com o código do país)."],
      ["alert", "Se aparecer \"aluno parecido\"", "O sistema achou outro aluno com o mesmo CPF, e-mail ou telefone. Abra o cadastro dele em vez de criar outro. Se for mesmo outra pessoa (ex.: telefone da família), marque Conferi: é outra pessoa."],
      ["check", "Cadastrar aluno", "O código do aluno é gerado sozinho e a ficha abre. A planilha antiga recebe a cópia em até 5 minutos."]]},
    {t: "Criar ou corrigir uma matrícula", ic: "educacional", passos: [
      ["busca", "Abra a ficha do aluno", "Educacional › Alunos, busque o aluno."],
      ["plus", "Nova matrícula", "No topo da ficha. Escolha o curso; em curso por turma, a turma é obrigatória. Entrada vem com hoje e, se o curso tem prazo de acesso, o fim do acesso é preenchido sozinho."],
      ["coins", "Contrato financeiro junto", "Na parte Financeiro · contrato, marque Venda paga (valor total, taxa de matrícula se houver, parcelas, forma de pagamento e 1º vencimento) ou Cortesia. O botão Criar matrícula e contrato cria os dois juntos; o contrato aparece em Financeiro › Contratos."],
      ["alert", "Já tem matrícula no curso?", "O sistema avisa. Só crie outra se for de fato outra (nova turma, combo)."],
      ["edit", "Corrigir", "No cartão da matrícula, Editar matrícula: turma, datas, tipo de acesso e observações. A situação muda pelas movimentações (cancelar, trancar, transferir)."]]},
    {t: "Cancelar, trancar, transferir, reter ou regularizar uma matrícula", ic: "edit", passos: [
      ["busca", "Abra a ficha do aluno", "Educacional › Alunos, busque o aluno e vá na aba Matrículas."],
      ["edit", "Registrar movimentação", "No cartão da matrícula certa, toque em Registrar movimentação e escolha o tipo. Transferência que veio de um pedido de cancelamento ou trancamento: marque \"Veio de uma retenção?\"."],
      ["note", "Preencha data, motivo e valores", "O quadro \"O que acontece ao registrar\" mostra o que muda no CORA, no Pipedrive e no financeiro."],
      ["clock", "Pronto na hora", "A matrícula muda assim que você registra (na transferência, nasce a matrícula nova na turma de destino). O financeiro recebe a tarefa Atualizar no Sophia. Por enquanto o negócio no Pipedrive é atualizado à mão: o aviso aparece no cartão da movimentação, em Alunos › Movimentações."],
      ["alert", "Se pedir o negócio", "Quando o CORA Wainer não tem certeza de qual é o negócio no Pipedrive, a matrícula mostra \"escolher o negócio\": toque e escolha (ou siga sem Pipedrive)."],
      ["check", "Acompanhe", "Alunos › Movimentações (filtro Origem: Cora Wainer) e Acompanhamento das solicitações mostram cada movimentação, o que já foi feito e se o Sophia já foi atualizado."]]},
    {t: "Analisar uma turma", ic: "chart", passos: [
      ["educacional", "Abra o Painel de turmas", "Educacional › Turmas e cursos."],
      ["gauge", "Olhe o cartão", "Ativos, retenção, cronograma e o círculo com o Score Wainer médio da turma."],
      ["chart", "Toque na turma", "Abre a análise: alertas, gráficos de entradas e saídas, Moodle, documentação, financeiro e alunos. No topo: Editar turma (para quem pode alterar cadastros), Cronograma e Evolução no Painel Acadêmico."],
      ["users", "Use \"Ver alunos\"", "Cada alerta abre a lista de alunos já filtrada: parcela vencida, sem acesso, documentação pendente."]]},
    {t: "Entender a ficha de um aluno", ic: "user", passos: [
      ["busca", "Busque o aluno", "Educacional › Alunos. Sem digitar nada, aparecem os 20 mais recentes."],
      ["gauge", "Veja o Score e o nível", "No topo da ficha: a nota de 0 a 1000 e o nível da jornada (1 a 6, com estrelas)."],
      ["activity", "Percorra as abas", "Score, Linha do tempo, Matrículas, Financeiro, Engajamento, Documentos e Dados pessoais."],
      ["wallet", "Veja quem paga", "Em Dados pessoais e no topo do Financeiro aparece o responsável financeiro. Quando outra pessoa paga (mãe, pai, cônjuge, empresa), preencha em Editar dados pessoais › Responsável financeiro; em branco, é o próprio aluno."],
      ["clock", "Recalcule se precisar", "O score é recalculado toda madrugada; \"Recalcular agora\" atualiza na hora."]]},
    {t: "Ver tudo sobre um curso", ic: "chart", passos: [
      ["grid", "Abra Educacional › Turmas e cursos › Cursos", "Toque no curso: abre a página completa dele (o nome do curso na análise da turma também leva para lá)."],
      ["chart", "Veja os números no topo", "Alunos ativos, matrículas, retenção, turmas, disciplinas, professores, eventos, Moodle, Score Wainer e, para quem tem acesso ao financeiro, contratado, recebido e vencido. Logo abaixo, O que olhar primeiro aponta o que precisa de ação, com Ver alunos."],
      ["users", "Turmas, agenda e professores", "A tabela das turmas mostra ativas, saídas, cronograma, Moodle e score de cada uma (as encerradas ficam recolhidas). A agenda junta o Calendário educacional e as próximas aulas do cronograma. Professores: aulas dadas, turmas, disciplinas e a próxima aula de cada um."],
      ["busca", "Alunos do curso", "Filtre por turma e por situação (acesso vencido ou vencendo, sem entrar no Moodle, documentação pendente, score em atenção, sem turma, saíram, concluídos) e toque no aluno para abrir a ficha."]]},
    {t: "Criar ou alterar curso, edição, turma, cronograma e catálogo", ic: "book", passos: [
      ["grid", "Abra Educacional › Turmas e cursos", "Cursos, Edições, Turmas, Cronogramas, Catálogo de disciplinas e Professores ficam no mesmo menu. Não existe mais um menu Cadastros separado."],
      ["plus", "Para criar, use o botão Novo", "Fica ao lado da busca (Novo curso, Nova turma, Nova disciplina, Nova disciplina no catálogo, Nova edição, Incluir professor). Só aparece para quem tem a função Criar e alterar cursos, turmas e cadastros."],
      ["edit", "Para alterar, abra o item", "Na página do curso: Editar curso, as edições com Editar, Nova turma, Nova edição e Nova disciplina no catálogo. Na análise da turma: Editar turma. Em Cronogramas e no Catálogo, clicar na linha já abre a edição."],
      ["user", "Professores", "A ficha do professor mostra as aulas dele nos cronogramas e os projetos no pedagógico. Dados pessoais e de pagamento só para quem tem a função Dados pessoais dos professores."],
      ["alert", "Cursos e turmas não se excluem", "Mude a situação (Histórico, Cancelado). Edições, disciplinas do cronograma e do catálogo podem ser excluídas pelo botão Excluir."]]},
    {t: "Configurar as tarefas do calendário", ic: "config", passos: [
      ["cal", "Abra Educacional › Calendário educacional", "No menu, o grupo Configurações tem Tipos de evento, Regras de tarefas, Lembretes e Equipe. Só aparece para quem tem a função Configurações do calendário."],
      ["note", "Tipos de evento e regras", "Cada tipo de evento diz quais tarefas gera; cada regra diz a tarefa, o responsável, o prazo e o item do preparo que ela marca."],
      ["users", "Equipe e lembretes", "Equipe define quem recebe as tarefas; Lembretes, com quantos dias de antecedência cada um é avisado."]]},
    {t: "Cadastrar códigos do Laboratório Wainer", ic: "note", passos: [
      ["note", "Abra Educacional › Secretaria › Códigos do Laboratório", "Só aparece para quem tem a função Códigos do Laboratório."],
      ["plus", "Cadastrar código novo", "O código do terceirizado com quantas vagas ele tem. As vagas livres são usadas sozinhas pelo e-mail do Laboratório."],
      ["alert", "Fique de olho nas vagas livres", "Com menos de 10 vagas livres, o educacional@ recebe aviso por e-mail."]]},
    {t: "Ligar uma turma às categorias e à documentação do Moodle", ic: "grid", passos: [
      ["grid", "Abra Educacional › Moodle", "No menu, o grupo Configurações das turmas tem Programas do Moodle e Documentação no Moodle."],
      ["edit", "Programas do Moodle", "Para cada turma, as categorias do Moodle que são dela: é o que o engajamento usa para saber de qual turma é cada curso."],
      ["check", "Documentação no Moodle", "Para cada curso de documentação no Moodle, a tarefa de envio (assign) que o fluxo diário lê para saber o status de cada aluno."]]},
    {t: "Do Painel Acadêmico para as outras telas", ic: "chart", passos: [
      ["chart", "Abra Educacional › Painel Acadêmico", "Mostra a evolução mês a mês das turmas de pós e formações."],
      ["user", "Toque no nome do aluno", "Nas movimentações do mês e nas saídas da turma, o nome abre a ficha completa do aluno (para quem tem Alunos)."],
      ["seta", "Use os atalhos", "Na página da turma: Análise da turma e Quem chamar. Nas movimentações do mês: Todas as movimentações, Trancados e Cancelados. Na análise da turma, o botão Evolução no Painel Acadêmico faz o caminho de volta."]]},
    {t: "Marcar uma gravação no estúdio", ic: "cal", passos: [
      ["stairs", "Abra a Agenda de gravações", "Educacional › Pedagógico › Agenda de gravações."],
      ["edit", "Clique em + Marcar gravação", "Ou em “+ marcar” no dia da semana. Escolha o projeto, a data e o horário (Manhã, Tarde ou Integral)."],
      ["cal", "Mais de um dia?", "Escreva os outros dias em “Outros dias da mesma gravação” (ex.: 21/12/2026, 22/12/2026)."],
      ["alert", "Veja o aviso de choque", "Se o estúdio ou o professor já estiver ocupado nesse horário, o CORA Wainer avisa antes de salvar."],
      ["check", "Marque", "A gravação entra na agenda do CORA Wainer e no Google Agenda do estúdio."]]},
    {t: "Incluir alunos numa coorte do Moodle", ic: "users", passos: [
      ["grid", "Abra Educacional › Moodle › Coortes", "Busque a coorte pelo nome ou código e clique nela."],
      ["user", "Aba Incluir pessoas", "Cole os e-mails (um por linha). Só entra quem já tem cadastro no Moodle com esse e-mail."],
      ["clock", "Espere até 1 minuto", "O pedido vai para o Moodle e você recebe aviso no sino quando ele confirmar, com quem não foi encontrado."],
      ["check", "Confira os membros", "A aba Membros mostra todos; para tirar alguém, marque e clique em Tirar selecionados."]]},
    {t: "Revisar e aprovar os e-mails de engajamento", ic: "mail", passos: [
      ["grid", "Abra Educacional › Moodle › Engajamento dos alunos", "Todo dia às 7h10 o Cora lê no Moodle o progresso de cada aluno do piloto (Pós em TCC) e monta a lista do dia, separada por regra: lembrete do encontro, faltou ao encontro, sumiu do curso e resumo de progresso."],
      ["busca", "Confira", "Em Ver e-mail aparece o e-mail exatamente como o aluno vai receber, com o progresso, as próximas atividades e os próximos encontros dele."],
      ["check", "Aprove ou pule", "Marque os alunos e clique em Aprovar e enviar (saem em até 5 minutos) ou em Pular. Cada aluno recebe no máximo 1 e-mail por semana, e o que não for revisado em 2 dias sai da lista."],
      ["edit", "Ajuste as regras e os textos", "Na aba Regras e e-mails: ligar ou desligar cada regra, dias, prioridade e Editar o e-mail (o mesmo editor da Secretaria, com os blocos Progresso, Próximos passos e Próximos encontros)."],
      ["chart", "Acompanhe o resultado", "Os números do topo mostram quantos entraram nos últimos 7 dias, quem nunca entrou, o progresso médio e quantos voltaram ao Moodle em até 3 dias depois do e-mail. A aba Alunos mostra cada um, do menor progresso para o maior."]]},
    {t: "Conferir e corrigir as inconsistências do Moodle", ic: "alert", passos: [
      ["grid", "Abra Educacional › Moodle › Inconsistências", "O Cora cruza as matrículas com o Moodle de hora em hora e lê o prazo de acesso de cada aluno todo dia às 6h40. Wainer Play, Formação em Raciocínio Clínico e a turma Hotmart da Formação em TCC ficam de fora, porque acontecem na Hotmart."],
      ["alert", "Escolha o tipo", "Cada cartão do topo é um tipo: matrícula sem acesso ao Moodle, prazo vencido no Moodle, acesso infinito, acesso liberado sem matrícula válida, no Moodle sem matrícula e produto sem curso no Mapeamento."],
      ["edit", "Corrija na linha ou em lote", "Os botões fazem a correção: incluir na coorte, inscrever nos cursos, liberar ou colocar o fim igual ao CORA, encerrar o acesso, tirar das coortes, ligar o aluno a um usuário do Moodle ou mapear o produto. Para vários de uma vez, marque e use o botão de cima."],
      ["clock", "Espere até 1 minuto", "A correção vira pedido ao Moodle e a situação aparece na linha (Na fila, Feito ou Erro). O item sai da lista na próxima conferência; para ver na hora, clique em Conferir agora."],
      ["busca", "Separe por grupo", "Dentro de cada tipo há grupos: o acesso liberado sem matrícula válida vem separado pelo status da matrícula, e a matrícula sem acesso mostra quem tem acesso com outro e-mail. Nesses casos aparece o usuário ou o aluno encontrado (mesmo nome, outro e-mail do cadastro ou e-mail parecido) e o botão Ligar acerta o cadastro do aluno."],
      ["check", "Quando estiver certo assim", "Use Analisado e escreva o motivo: o item vai para Analisados e não volta para a lista, até alguém desfazer."]]},
    {t: "Conferir o Moodle de cada produto (Produtos × Moodle)", ic: "check", passos: [
      ["grid", "Abra Educacional › Moodle › Produtos × Moodle", "Um cartão por produto em venda (e por turma), com as coortes e os cursos do Moodle ligados a ele."],
      ["alert", "Comece pelos filtros", "Falta definir a forma, Sem Moodle e Com problema mostram o que precisa de ajuste primeiro. Os botões de categoria (Extensão, Pós-Graduação, Combo…) separam por tipo de curso, e dá para ver em Cards, Lista ou Kanban (uma coluna por situação)."],
      ["edit", "Definir ou Editar", "Marque se o aluno novo entra por coorte ou por curso (sala) e escolha as coortes ou os cursos. Salvar grava direto no Mapeamento do CORA."],
      ["users", "Confira os cursos de cada coorte", "Embaixo de cada coorte aparecem os cursos que ela libera no Moodle. Se faltar ou sobrar curso, abra Editar: no fim da janela, em Cursos que cada coorte libera, dá para colocar, desativar ou tirar curso da coorte ali mesmo."],
      ["check", "Está certo", "Se o que aparece já está correto, clique em Está certo. Se alguém mudar depois, o cartão avisa que mudou desde a conferência."]]},
    {t: "Criar um curso novo no Moodle", ic: "grid", passos: [
      ["grid", "Abra Educacional › Moodle › Cursos", "Clique em Novo curso (ou, na ficha de um curso pronto, em Copiar como curso novo)."],
      ["edit", "Preencha", "Nome completo, nome curto (não pode repetir), categoria, datas e se fica visível. Copiar traz as aulas e atividades, sem os alunos."],
      ["clock", "Espere a confirmação", "Criar leva até 1 minuto; copiar pode levar alguns minutos. O aviso chega no sino com o link do curso."],
      ["users", "Coloque a coorte no curso", "Na ficha do curso, em Coortes que inscrevem neste curso, escolha a coorte e clique em Colocar no Moodle. Os membros entram no curso como estudantes."]]},
    {t: "Colocar, desativar ou tirar uma coorte de um curso", ic: "users", passos: [
      ["grid", "Abra a ficha do curso ou da coorte", "Educacional › Moodle › Cursos (bloco Coortes que inscrevem neste curso) ou Coortes (aba Cursos). Cada vínculo mostra se está ativo e quantas pessoas entraram por ele."],
      ["plus", "Colocar", "Na ficha da coorte, escolha o curso e clique em Colocar o curso na coorte (ou, na ficha do curso, escolha a coorte). É a mesma ligação dos dois lados. Em até 1 minuto os membros da coorte estão inscritos, e quem entrar depois na coorte também entra no curso."],
      ["clock", "Desativar", "Pausa o acesso de quem entrou por essa coorte, sem apagar nada. Ativar devolve o acesso."],
      ["alert", "Tirar", "Apaga as inscrições que a coorte fez no curso (notas e progresso podem se perder). Para só pausar, use Desativar."]]},
    {t: "Acompanhar a produção de uma disciplina", ic: "stairs", passos: [
      ["stairs", "Abra Pedagógico › Projetos", "Use os filtros de tipo, curso e situação ou busque pelo professor."],
      ["note", "Abra o projeto", "A ficha mostra as etapas, as gravações, os dados e o histórico."],
      ["check", "Marque a etapa concluída", "Clique na etapa para marcar como feita hoje. A etapa Gravação se marca sozinha quando todas as gravações ficam realizadas."],
      ["chat", "Anote os contatos", "Na aba Histórico, registre e-mails, combinados e pendências com o professor."]]},
    {t: "Preparar as aulas da semana", ic: "cal", passos: [
      ["cal", "Abra o Calendário educacional", "Educacional › Calendário educacional › Agenda (Dia, Semana ou Mês)."],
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
    ["Onde foram parar Cadastros, Configurações, E-mails do educacional e Códigos do Laboratório?", "Dentro de cada área: cadastros em Turmas e cursos (botões Novo e Editar em cada tela) e em Moodle › Configurações das turmas; Configurações em Calendário educacional › Configurações; E-mails e Códigos do Laboratório na Secretaria. As permissões são as mesmas e os links antigos abrem a tela nova."],
    ["Onde estão as movimentações registradas no Cora Wainer?", "Em Alunos › Movimentações, junto com as do CORA antigo. Use o filtro Origem para ver só as do Cora Wainer."],
    ["Onde está a Documentação que ficava em Engajamento e certificação?", "Em Secretaria › Documentos dos alunos (era a mesma tela)."],
    ["Posso alterar dados do aluno pelo CORA Wainer?", "Sim. Alunos, matrículas, movimentações, cursos, turmas, cronogramas e calendário são editados aqui desde dezembro de 2026; o CORA antigo (planilha e AppSheet) fica só para consulta. Quem pode alterar depende das funções do seu grupo."],
    ["Por que um aluno aparece \"Nunca acessou\" no Moodle?", "O Moodle não registrou nenhum acesso dele ao curso da turma. Pode ser falta de liberação, e-mail errado ou o aluno ainda não começou."],
    ["Quem vê o financeiro da turma e do aluno?", "Só quem tem Financeiro › Títulos, Educacional › Secretaria ou a Diretoria. Os outros veem o educacional sem os valores."],
    ["De onde vem o calendário?", "Do calendário educacional do CORA Wainer (Educacional › Calendário educacional). O que é criado ou alterado lá aparece na hora."],
    ["Como passo uma tarefa para alguém da minha equipe?", "Em Minha área › Minhas tarefas, escolha a pessoa no campo \"Para quem\" ao anotar a tarefa (ou em Mais opções). Dá para passar para qualquer pessoa do seu setor. Ela recebe um aviso, e você acompanha em \"Passei para a equipe\"; quando ela concluir, você recebe outro aviso."],
    ["Sou supervisor. Onde acompanho a minha equipe?", "Na Área do supervisor, no menu lateral, logo abaixo de Minha área (só aparece para supervisores). Lá você registra feedbacks, faz a avaliação de desempenho, vê e passa tarefas, acompanha a produtividade da equipe e os indicadores do setor. O feedback aparece em Meus feedbacks da pessoa, que recebe um aviso para confirmar a leitura."],
    ["Sou supervisor. Como dou um feedback SCI e marco a reunião?", "Em Área do supervisor › Feedbacks da equipe, clique em + Feedback SCI e escolha a pessoa. Preencha Situação, Comportamento e Impacto (há exemplo em cada campo), escolha dia e horário e clique em Enviar e marcar reunião: a pessoa recebe o aviso e a reunião entra no Google Agenda dos dois, sem o conteúdo do feedback. Enquanto for rascunho, só você vê. Depois da conversa, abra o feedback e use Registrar combinados. O passo a passo completo está no botão Guia do feedback."],
    ["Recebi um feedback. O que eu faço?", "Abra em Minha área › Meus feedbacks, leia e clique em Li e estou ciente (confirma a leitura, não que você concorda). A reunião já está no seu Google Agenda. Você pode responder nos comentários. Veja também o botão Como funciona o feedback."],
    ["O supervisor vê o que eu anoto em Minhas tarefas?", "Ele vê as tarefas de trabalho (passadas, chamados, projetos de que ele participa e eventos do calendário) e os seus números de produtividade. O que você anotou só para você conta nos números, mas o texto não aparece para ele."],
    ["Onde vejo tudo o que tenho para entregar e as minhas reuniões?", "Em Minha área › Minha agenda. Ela junta as suas tarefas, entregas, reuniões do Google Agenda, compromissos, aulas e eventos, por dia, semana ou mês. Dá para filtrar por tipo, origem e situação (o que falta fazer, atrasadas, concluídas), marcar como feita ali mesmo e anotar um compromisso ou uma tarefa. Tracejado é prazo; cheio é o que tem dia e hora marcados. Só você vê a sua agenda. Tarefa sem prazo não aparece no calendário: defina o prazo em Minhas tarefas."],
    ["Onde vejo as tarefas dos eventos que são minhas?", "Em Minha área › Minhas tarefas, junto com as suas outras tarefas (filtro \"Eventos do calendário\"). Clique na tarefa para abrir os detalhes do evento. Para concluir, marque como OK no CORA, como antes."],
    ["O que aparece ao clicar num evento do calendário?", "Os detalhes do evento, como no CORA Educ: tipo, dia da semana e horário; suporte e plantão; link do Zoom com o ID da reunião (botão Copiar ID, para quando o Zoom pedir); o preparo (o que está OK, pendente ou não se aplica); as tarefas da equipe com responsável e prazo; e as informações gerais. Use Anterior/Próximo (ou as setas do teclado) para passar pelos eventos."],
    ["O Painel de turmas está sem score em uma turma.", "A turma ainda não tem alunos ativos com score calculado. O cálculo roda toda madrugada."]
  ],
  manuais: [["Ajuda do CORA", "cora/#ajuda", "Perguntas frequentes do CORA, com busca"], ["Score e níveis", "diretoria/#score", "Como o score e o nível são calculados"]]
},

/* ============================== CLÍNICA ============================== */
clinica: {
  cor: "var(--dado-1)",
  intro: "A Clínica tem duas visões. **Psicólogo**: o próprio dia, pacientes, vagas, repasses e Google Agenda. **Equipe**: agenda de todos, pacientes, financeiro e cadastros. Abaixo tem o **passo a passo** das tarefas do dia a dia e, mais abaixo, o **Manual completo** com as telas desenhadas e cada botão explicado.",
  comecar: [
    ["user", "Escolha a visão", "No topo do menu da Clínica: **Psicólogo** ou **Equipe**. O CORA Wainer lembra a escolha neste aparelho."],
    ["cal", "Abra o dia", "Psicólogo: **Meu dia** mostra as sessões de hoje. Equipe: **Agenda da clínica** mostra todos os profissionais."],
    ["check", "Registre cada sessão", "Toque na sessão e marque **Realizada**, **Falta** ou **Desmarcar**. É isso que gera a cobrança e o repasse."]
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
    {t: "Marcar uma consulta", ic: "cal", passos: [
      ["cal", "Abra a Agenda da clínica", "Visão Equipe › **Agenda da clínica**. Vá até o dia com ‹ › ou clicando na data."],
      ["user", "Clique no horário vazio", "Na coluna do profissional, na hora desejada (ou no botão **+ Marcar sessão**). O formulário já vem com dia, hora e profissional."],
      ["busca", "Escolha o paciente", "Digite 2 letras do nome ou o CPF e clique no paciente. Não achou? Cadastre antes em Pacientes."],
      ["note", "Confira serviço, horário e sala", "Clique no serviço, num **horário livre** e em Presencial (com a sala) ou Online. O valor aparece sozinho."],
      ["check", "Clique em Marcar sessão", "Para o paciente que vem toda semana, marque antes **Repetir toda semana até**."]]},
    {t: "Confirmar pelo WhatsApp", ic: "chat", passos: [
      ["cal", "Clique na sessão", "De preferência um dia antes. 🕒 = ainda não confirmada."],
      ["chat", "Clique em Enviar ao paciente", "O WhatsApp abre com a mensagem pronta. Envie. A sessão fica ✈ **Confirmação pedida**."],
      ["check", "Paciente respondeu?", "Abra a sessão de novo e clique em **Paciente confirmou**. Ela fica ✔ **Confirmada**."]]},
    {t: "Registrar o que aconteceu", ic: "check", passos: [
      ["cal", "Clique na sessão", "Na agenda (sua ou da clínica)."],
      ["check", "Escolha a situação", "**Realizada**, **Falta sem aviso** (as duas são cobradas), **Falta justificada** ou **Desmarcar** (não cobradas)."],
      ["alert", "Zere o Sem registro", "Na Agenda da clínica, o botão **Sem registro** lista as sessões que passaram sem marcação. Para várias de uma vez, use **Lista e lote**."]]},
    {t: "Remarcar ou desmarcar", ic: "edit", passos: [
      ["cal", "Clique na sessão", "Na Agenda da clínica."],
      ["edit", "Para remarcar", "**Editar ou remarcar** › novo dia e horário › **Salvar**. A mudança fica no histórico."],
      ["alert", "Para cancelar", "Use **Desmarcar** (guarda o histórico). **Excluir** só quando marcou por engano."]]},
    {t: "Cadastrar um paciente novo", ic: "user", passos: [
      ["link", "Mande o formulário", "Pacientes › **Copiar link** e mande ao paciente pelo WhatsApp. Ele preenche sozinho e o cadastro entra no CORA Wainer e no Omie."],
      ["check", "Confira o que chegou", "No quadro do formulário, **Abrir paciente**, confira e clique em **Conferido**."],
      ["edit", "Ou cadastre você", "Pacientes › **+ Cadastrar paciente**: nome, CPF válido e WhatsApp. Em \"Atendimento, cobrança e observações\", escolha **Por sessão** ou **Mensal**. Salve."]]},
    {t: "Colocar ou mudar o preço do paciente", ic: "wallet", passos: [
      ["user", "Abra o paciente", "Pacientes › busque › clique no nome."],
      ["wallet", "Aba Valores por serviço", "Clique em **+ Valor por serviço** (ou **Mudar valor**, para reajuste)."],
      ["edit", "Serviço, valor e data", "Escolha o serviço, digite o valor da sessão e a data em que passa a valer. Salve."],
      ["check", "Pronto", "As próximas sessões desse serviço já vêm com o preço. As antigas não mudam."]]},
    {t: "Criar um serviço e o preço padrão", ic: "heart", passos: [
      ["config", "Abra Cadastros e configurações", "Visão Equipe › Cadastros e configurações › **Serviços**."],
      ["edit", "Clique em + Cadastrar", "Nome, duração, **valor padrão** e se permite online, presencial e se exige sala."],
      ["check", "Salve", "O serviço vira um botão no formulário de marcar. O valor padrão vale quando o paciente não tem preço próprio."]]},
    {t: "Receber um pagamento", ic: "coins", passos: [
      ["financeiro", "Abra Cobranças", "Financeiro da clínica › **Cobranças**. Busque o paciente."],
      ["coins", "Clique em Receber", "Confira valor, data e forma (Pix, cartão, dinheiro…)."],
      ["check", "Confirmar recebimento", "A conta sai das cobranças em aberto e entra no repasse do psicólogo. Errou? **Recebimentos › Estornar**."]]},
    {t: "Nota fiscal do mês (Omie)", ic: "note", passos: [
      ["financeiro", "Abra Faturamento", "Financeiro da clínica › **Faturamento (nota fiscal)**. Abre no mês anterior."],
      ["sparkle", "Gerar / atualizar", "Monta uma linha por paciente com as sessões realizadas e faltas sem aviso. Confira o **Cliente Omie**."],
      ["check", "Feche e emita", "**Fechar os abertos**, emita no Omie, anote o número e a data da nota e mude a situação para **Faturado**."]]},
    {t: "Fechar o repasse dos psicólogos", ic: "wallet", passos: [
      ["financeiro", "Abra Repasse dos psicólogos", "Escolha o mês e a quinzena."],
      ["busca", "Confira", "**Ver sessões** em cada psicólogo. \"Pagas sem regra\" em vermelho: cadastre a regra e recalcule."],
      ["check", "Feche e pague", "**Fechar** › transfira › **Marcar pago**. O psicólogo vê como Recebido."]]},
    {t: "Fechar a agenda para novos pacientes (psicólogo)", ic: "clock", passos: [
      ["clock", "Abra Horários e vagas", "Visão Psicólogo › **Horários e vagas**."],
      ["shield", "Escolha a situação", "Aceitando, Só lista de espera ou Fechada para novos."],
      ["edit", "Ajuste os detalhes", "Vagas por semana, até quando a agenda fica aberta, público e recado para a recepção."],
      ["users", "A recepção vê na hora", "🔒 ou ⏳ ao lado do seu nome na agenda e no formulário de marcar."]]},
    {t: "Conectar a Google Agenda (psicólogo)", ic: "google", passos: [
      ["google", "Abra Google Agenda", "Visão Psicólogo › **Google Agenda**."],
      ["user", "Confira a conta", "Deixe em branco para usar o seu e-mail da Wainer (precisa ser @wainerpsicologia.com.br)."],
      ["check", "Clique em Conectar minha Google Agenda", "Sem senha. Em até 15 minutos os compromissos aparecem; ou clique em **Atualizar agora**."],
      ["edit", "Escolha as opções", "Mostrar meus compromissos, avisar a recepção quando estiver ocupado e enviar as sessões para o Google."]]}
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
    ["Como troco entre Psicólogo e Equipe?", "Pelo botão Psicólogo | Equipe no topo do menu da Clínica ou na página da Clínica. Só aparece para quem tem as duas visões."],
    ["Como coloco o preço da sessão de um paciente?", "Pacientes › abra o paciente › aba **Valores por serviço** › **+ Valor por serviço**. Escolha o serviço, digite o valor e a data de início. Passo a passo com figuras no Manual completo › Pacientes e preços."],
    ["O paciente vai ter reajuste. Como faço?", "Na aba Valores por serviço, clique em **Mudar valor** e coloque o novo valor e a data em que começa. O valor antigo vai sozinho para o histórico e as sessões de antes não mudam."],
    ["Na hora de marcar, o valor veio vazio. Por quê?", "O paciente não tem preço para aquele serviço e o serviço não tem valor padrão. Digite o valor na hora ou cadastre o preço do paciente (Valores por serviço) ou o valor padrão do serviço (Cadastros e configurações › Serviços)."],
    ["Como crio um serviço novo?", "Cadastros e configurações › **Serviços** › **+ Cadastrar**: nome, duração, valor padrão e se permite online, presencial e se exige sala. Ele aparece como botão no formulário de marcar sessão."],
    ["Qual a diferença entre Desmarcar e Excluir?", "**Desmarcar** tira a sessão da grade, mas guarda no histórico (use quando o paciente cancela). **Excluir** apaga de vez (use só quando marcou por engano)."],
    ["Falta sem aviso é cobrada?", "Sim: Realizada e Falta sem aviso entram nas cobranças. Falta justificada e Desmarcada não são cobradas."],
    ["Mandei a confirmação, mas a sessão não ficou confirmada.", "Enviar pelo WhatsApp só registra que o pedido foi feito (✈ Confirmação pedida). Quando o paciente responder, abra a sessão e clique em **Paciente confirmou**."],
    ["Como mando o formulário de cadastro para um paciente novo?", "Pacientes › quadro **Formulário de cadastro** › **Copiar link** e cole no WhatsApp. O cadastro entra sozinho no CORA Wainer e no Omie. Depois abra o envio e clique em **Conferido**."],
    ["Registrei um pagamento errado.", "Financeiro da clínica › **Recebimentos** › **Estornar** no lançamento errado. A conta volta a ficar em aberto; depois registre o certo."],
    ["Conectei a Google Agenda e os compromissos não aparecem.", "A leitura acontece a cada 15 minutos. Para não esperar, clique em **Atualizar agora** na tela Google Agenda. A conta precisa ser @wainerpsicologia.com.br."],
    ["O psicólogo não vê a própria agenda.", "O e-mail que ele usa para entrar no CORA Wainer precisa estar em **E-mail** ou **E-mail de login no CORA Wainer** no cadastro dele (Cadastros e configurações › Profissionais)."]
  ],
  completos: window.MANUAIS_CLIN || [],
  manuais: []
},

/* ============================== FINANCEIRO ============================== */
financeiro: {
  cor: "var(--dado-2)",
  intro: "Caixa da Wainer, contas a pagar, fechamento pelo Omie, cobrança dos alunos e títulos a receber. O manual completo de todos os sistemas do setor fica nesta página.",
  comecar: [
    ["financeiro", "Abra o Caixa Wainer", "Dia a dia: saldo dos bancos, contas a pagar e o saldo que fica, tudo lido do Omie."],
    ["note", "Veja quem está devendo", "Contas a Receber › Cobrança: a fila de alunos em aberto com o próximo passo de cada um."],
    ["chart", "Feche o mês", "Caixa Wainer › Fechamento: resultado pelo Omie, demonstrativo e apresentação mensal."],
    ["check", "Pegue uma tarefa da equipe", "Tarefas da equipe: o quadro do setor. O que está em amarelo é para toda a equipe: pegue, resolva e marque o check."],
    ["users", "Configure o bot do atendimento", "Bot do atendimento: quem atende cada assunto do bot Central (responsável, rodízio e reservas), ONLINE/OFFLINE, férias e folgas com substituta, calendário de funcionamento (horário especial, dia fechado e pausas) e indicadores."]
  ],
  paginas: {
    "financeiro.caixa": ["Dia a dia e fechamento, num item só com abas: saldos e movimentação, contas a pagar, previsão, visão do ano, demonstrativo e apresentação", "Importar e configurar: base do Omie, extratos, empresas e contas (ativar e desativar contas)"],
    "financeiro.receber": ["Painel de inadimplência das Pós e Formações", "Fila de cobrança com régua, mensagens e registro de contato", "Acordos, trancamentos e importações", "Aba Títulos a receber: todos os títulos em aberto do CORA e do Omie"],
    "financeiro.titulos": ["Todos os títulos em aberto, vencidos e a vencer", "CORA (Sophia, Asaas, Pagar.me) e Omie das 4 empresas", "Por origem e por mês", "Toque num título do CORA para abrir o contrato dele"],
    "financeiro.tarefas": ["Quadro da equipe: A fazer, Fazendo, Aguardando alguém e Feita", "Tarefas para toda a equipe (faixa amarela): quem for resolver clica em Pegar para mim", "Marque o check quando resolver: fica no seu nome (dá para trocar quem resolveu no detalhe)", "Arraste os cartões entre as colunas; comentários e histórico em cada tarefa", "O que o sistema manda para o setor inteiro (ex.: cadastrar no Sophia) aparece uma vez só, na parte geral: quem fizer marca e sai da lista dos colegas", "As tarefas próprias de cada pessoa aparecem tracejadas, só para consulta", "Tarefas com responsável também aparecem em Minha área › Minhas tarefas"],
    "financeiro.migracao": ["Cada caso (um contrato, ou uma pessoa no cadastro) aparece em um cartão só. As saídas ficam separadas em cancelados, transferidos, trancados por inadimplência, a pedido e sem motivo registrado. Dentro do cartão, os subproblemas (ex.: contrato sem curso, sem títulos, aluno inexistente) servem de filtro e também aparecem no filtro Problema", "Cartões por nível de urgência: comece pelo vermelho (aluno que pode estar sendo cobrado errado), depois o laranja (trava a migração) e por último o azul (conferências)", "Alunos que começaram antes de 2023 e não são mais cobrados ficam no cartão Turmas de antes de 2023, em Pode esperar, com o problema original de cada caso; se voltarem a ser cobrados, voltam sozinhos para o cartão de urgência", "Escolha produto, turma e quem resolve e clique em Filtrar", "Quando a mesma pessoa tem vários casos (ex.: todas as parcelas de uma matrícula trancada), eles aparecem num bloco só: dá para resolver todos de uma vez ou abrir um a um", "Pendências da migração para o Omie, ao vivo e por tipo, começando pelo que impede a carga", "Toque num cartão para ver os casos; busque por aluno ou CPF e baixe a lista em CSV", "Título sem contrato: Ligar ao contrato. Contrato sem curso: Definir curso", "Corrigiu? Clique em Resolvido no caso. De hora em hora a automação confere: confirma, devolve para Em análise com o motivo (quem marcou é avisado) ou diz por que ainda não dá para confirmar", "Nota ou outra situação: marcar Não migra, escrever uma nota ou aceitar uma exceção (acordo) sem nova conferência", "Escolha o produto no topo para ver só os casos de um curso", "Cobrança indevida nos gateways: o que está cobrando errado no Sophia, no Asaas ou no Pagar.me, com o que fazer", "Espelho do Sophia: matrículas com status diferente e matrículas do Sophia que faltam no CORA", "O caso some sozinho quando o CORA ou o gateway é corrigido; o que se resolve fora do CORA (no Sophia, no extrato) precisa ser marcado"],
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
    {t: "Acompanhar as contas a pagar (BPO)", ic: "check", passos: [
      ["bell", "Receba o aviso", "Quando a equipe lança conta nova no Caixa, o BPO recebe aviso no sino do CORA Wainer (e no celular, se o app estiver instalado) e um e-mail com a lista."],
      ["financeiro", "Abra Contas a pagar", "Financeiro › Caixa Wainer. O BPO vê só as contas a pagar, sem alterar nada, e baixa os anexos pelo clipe."],
      ["check", "Marque Vi", "Na coluna **BPO**, marque **Vi** em cada conta conferida. A faixa azul mostra as contas que ainda faltam ver."],
      ["alert", "Conta mudou?", "Se a equipe mudar data, valor, fornecedor, empresa, descrição, NF, CNPJ ou anexos depois do visto, o visto cai e a conta volta para a faixa com o selo \"Mudou depois do visto do BPO\"."]]},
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
    ["Como dou acesso ao BPO?", "Em Configurações gerais › Usuários, crie o login da pessoa no grupo **BPO financeiro**. Ela vê só Contas a pagar do Caixa (sem alterar nada), recebe os avisos de conta nova e marca Vi em cada conta. A equipe vê ✓ BPO nas contas já vistas."],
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
    "integracoes.saude": ["CORA Wainer, Supabase, n8n e Moodle testados a cada 5 minutos, com o histórico de quedas", "Uso do Supabase: banco, transferência, arquivos e conexões, comparados com o plano", "Se os dados das automações estão chegando e os erros sem tratar", "Verificações de segurança: permissões, acessos, cópia de segurança e verificação em duas etapas"],
    "integracoes.mapeamento": ["Um cadastro por produto (curso, combo ou módulo), com os nomes e códigos dele em todos os sistemas, as turmas e os nomes antigos", "Como cada curso e turma se liga ao Pipedrive, Moodle, Sophia, Omie, Hotmart, bot, RD e e-mails", "Situação de cada linha: vai travar, com ressalvas, pronta, parece antiga ou inativa", "Vendas paradas agora por falta de cadastro, com o negócio e a linha", "O que cada automação precisa (venda, matrícula, prazo, Moodle, e-mail, contrato, Omie, bot, Sophia)", "Situação de venda do produto ou de uma turma: Em venda, Sem novas matrículas ou Não é mais vendido. Fora de venda, a parte de venda e matrícula sai da conferência", "Prazo de acesso: conta do início da turma quando ela tem data de início; nos outros casos, da data da compra", "Histórico de cada linha: o que mudou, quando e quem", "Criar, editar e desativar linhas (com Editar o mapeamento)"],
    "integracoes.projetos": ["Carteira de projetos: andamento e fases", "Tarefas, prazos, atrasos e carga da equipe"],
    "integracoes.relatorio_chamados": ["Chamados de Sistemas abertos e concluídos no período, em aberto e fora do prazo hoje", "Percentual concluído no prazo e tempo médio até concluir (dias úteis)", "Quebra por tipo, sistema, setor de quem abriu, responsável e prioridade", "Lista dos chamados com planilha (CSV)"]
  },
  guias: [
    {t: "Conferir a saúde dos sistemas", ic: "gauge", passos: [
      ["gauge", "Abra Saúde dos sistemas", "Integrações › Saúde dos sistemas. A faixa do topo resume tudo: verde, sem alertas; amarelo, acompanhar; vermelho, agir agora."],
      ["alert", "Toque no alerta", "Cada alerta da faixa leva à parte da tela que explica o problema."],
      ["edit", "Anote a transferência uma vez por semana", "Em Transferência do mês, copie o número da página de uso do Supabase. O painel calcula se o ciclo fecha dentro da cota."]]},
    {t: "Investigar um erro de automação", ic: "alert", passos: [
      ["link", "Abra o Mapa de integrações", "Integrações › Mapa."],
      ["alert", "Veja o erro", "Qual fluxo, quando e a mensagem do erro."],
      ["compass", "Ache a origem", "No Mapeamento do CORA, confira se o curso ou a turma está ligado certo."],
      ["check", "Corrija e acompanhe", "Na próxima execução o erro deixa de aparecer."]]},
    {t: "Cadastrar um curso ou turma novo no mapeamento", ic: "edit", passos: [
      ["grid", "Abra o Mapeamento do CORA", "Integrações › Mapeamento do CORA. Produto que já existe: abra o produto › Adicionar nome ou código. Produto que não existe: Novo produto."],
      ["edit", "Preencha por sistema", "Origem da venda, curso e turma do CORA (digite o nome e escolha), título do produto no Pipedrive, Moodle, Omie, etiquetas do bot, RD e e-mail de liberação. Combo: todos os cursos numa linha só."],
      ["check", "Clique em Conferir", "Vermelho impede salvar; amarelo é aviso (por exemplo, o mesmo título em outra linha ativa)."],
      ["check", "Salve", "A linha ganha um ID VI… e as automações passam a usá-la. Ela entra sozinha no produto do curso escolhido."]]},
    {t: "Preencher o Moodle de cada produto (quem cuida do Moodle)", ic: "grid", passos: [
      ["grid", "Abra o Mapeamento do CORA", "Integrações › Mapeamento do CORA. Para quem só preenche o Moodle, a lista já abre no filtro Falta o Moodle."],
      ["compass", "Abra o produto", "Clique no produto. Se ele tiver turmas, abra a turma em venda."],
      ["edit", "Editar cursos e coortes do Moodle", "Digite o nome e escolha: a sala (curso do Moodle) para extensão individual; as coortes para combo, pós, formação e evento. Marque em quais nomes do produto vale."],
      ["check", "Salve", "Na próxima venda, o aluno já entra no Moodle sozinho. Cada mudança fica no histórico da linha, com quem fez."]]},
    {t: "Atualizar uma tarefa de projeto", ic: "grid", passos: [
      ["grid", "Abra Projetos", "Integrações › Projetos."],
      ["edit", "Abra a tarefa", "Mude prazo, responsável ou marque como concluída (precisa de Editar projetos)."]]}
  ],
  faq: [
    ["Onde ficam os fluxos?", "No n8n da Wainer, em pastas numeradas por processo. O mapa mostra cada fluxo com o nome e a pasta."],
    ["Um curso novo não está indo para o Moodle ou o Pipedrive.", "Confira no Mapeamento do CORA se o curso e a turma têm os códigos de cada sistema preenchidos."],
    ["Quem pode editar projetos?", "Quem tem a permissão Editar projetos."],
    ["Quem cuida do Moodle pode mexer no resto do mapeamento?", "Não. Com a permissão Preencher o Moodle no mapeamento (grupo Moodle · administração), a pessoa vê todo o mapeamento, mas só grava cursos e coortes do Moodle."],
    ["Por que não consigo salvar no Mapeamento?", "Salvar exige a permissão Editar o mapeamento. Desde 22/12/2026 o mapeamento é feito só aqui: o que for mudado na aba INTEGRAÇÕES da planilha não vale mais."],
    ["O mesmo produto aparece duas vezes no Mapeamento. Como junto?", "Abra um deles › Juntar com outro produto. Para levar um nome só, abra o nome › Mover para outro produto. Isso muda só a organização da tela: as automações continuam lendo os mesmos nomes e códigos."],
    ["Como mudo o Moodle, o Omie ou o e-mail de um produto de uma vez?", "Abra o produto (e a turma) › Editar dados comuns, marque em quais nomes vale e salve. Só os campos que você mudar são gravados."],
    ["Uma venda não virou matrícula. Onde vejo o motivo?", "Integrações › Mapeamento do CORA: no topo aparecem as vendas paradas por falta de cadastro. Abra a linha: o checklist diz o que falta e onde corrigir (às vezes é no curso do CORA, como o Tempo de acesso)."],
    ["Uma automação não vale para este produto (ex.: workshop sem contrato). Como tiro o aviso?", "Abra a linha e, no checklist, desligue a chave Aplica-se daquela automação e escreva o motivo. Ela sai da conferência e o motivo fica registrado. Para voltar, ligue a chave de novo. Isso só muda a conferência: a automação em si continua rodando."],
    ["O que é uma linha que \"parece antiga\"?", "O curso ou as turmas dela estão encerrados no CORA. Se o produto não é mais vendido, desative a linha (Ativo = Não)."],
    ["Dá para apagar uma linha do mapeamento?", "Não: desative. A linha some das automações, mas o histórico fica."],
    ["Quem vê o Relatório dos chamados?", "Quem tem a permissão Relatório dos chamados ou quem gere os chamados (na tela de Chamados há o botão Relatório). Ele mostra só os chamados de Sistemas; os do DP ficam fora."],
    ["Para quem vai um chamado novo de Sistemas?", "Para o responsável pelos sistemas, definido em Configurações gerais › Supervisores. O chamado entra nas Minhas tarefas dele. Ao trocar o responsável, os chamados em aberto passam para o novo."]
  ],
  manuais: []
},

/* ============================== ADMINISTRATIVO ============================== */
administrativo: {
  cor: "var(--atencao)",
  intro: "Projetos e manutenção predial num lugar só. Tudo o que a Wainer precisa fazer é um PROJETO, com uma página própria: a ideia e o planejamento, as etapas (o que precisa ser feito) com os orçamentos de cada prestador, o que já foi realizado, os pagamentos e o andamento. Quando uma etapa é feita, vira um Serviço realizado; a nota fiscal é lançada em Notas e materiais e cada item é dividido entre os setores; tudo isso monta os Resultados, a Projeção do ano e a apresentação mensal.",
  comecar: [
    ["stairs", "Crie o projeto", "Projetos › Novo projeto: nome, local, responsável, prazo, a ideia (o que e por quê) e como será feito."],
    ["coins", "Inclua as etapas e os orçamentos", "Na página do projeto, + Nova etapa: o que precisa ser feito e as cotações (mão de obra + material) de cada prestador. Escolha o mês previsto para entrar na projeção."],
    ["check", "Aprove e execute", "Peça a aprovação; quando a etapa for feita, clique em Executado: o serviço abre preenchido e entra no realizado do projeto."],
    ["note", "Lance a nota e divida", "Em Notas e materiais, lance a nota item a item e diga para onde vai cada item: um ou vários serviços, ou direto um setor e uma área."],
    ["chart", "Apresente", "Em Resultados, escolha o período e baixe os slides (PowerPoint) e as planilhas."]
  ],
  paginas: {
    "administrativo.painel": ["Custo total, obras fora da rotina e rotina do período", "Comparativo por mês e o que marcou cada mês (dá para escrever o seu texto)", "Por setor, categoria, local, prestador e tipo", "Material x mão de obra, notas, próximas manutenções e projetado x executado", "Slides em PowerPoint no modelo da apresentação e planilhas CSV"],
    "administrativo.projecao": ["Realizado e previsto mês a mês, por trimestre e acumulado", "Previsto aprovado x em planejamento", "Teto de gastos do ano (definido por quem aprova)", "Pagamentos programados dos projetos", "Etapas sem mês: escolha a previsão ali mesmo"],
    "administrativo.obras": ["Cartões com andamento, orçado, realizado, prazo e próxima etapa", "Página do projeto: ideia e planejamento, etapas com orçamentos, orçamentos recebidos lado a lado, o que foi realizado, pagamentos e andamento", "Todas as etapas, como a planilha de orçamentos, com filtros", "Aprovar projeto (aprova junto as etapas orçadas)"],
    "administrativo.servicos": ["Serviços por mês com totais de rotina e de obras fora da rotina", "Setor, tipo, categoria, prestador, material, mão de obra e nota fiscal", "Projeto e etapas atendidas (valor projetado)", "Data da próxima manutenção"],
    "administrativo.notas": ["Notas e recibos item a item", "Rateio de cada item entre serviços, setores e áreas", "Importação do XML da NF-e", "Busca de produto com último, menor e maior preço"]
  },
  guias: [
    {t: "Do projeto ao serviço executado", ic: "stairs", passos: [
      ["stairs", "Abra o projeto", "Projetos › clique no cartão. Em Ideia e planejamento, escreva o que é, por que fazer e como será feito; inclua links de fotos e propostas."],
      ["coins", "Etapas e cotações", "+ Nova etapa para cada coisa a fazer. Em Editar da etapa, + Adicionar orçamento / prestador para cada cotação; marque Escolher na que foi fechada."],
      ["user", "Responsável e prazo", "Com responsável e prazo, a etapa aparece em Minhas tarefas da pessoa, que pode marcar como feita."],
      ["bell", "Aprovação", "Pedir aprovação avisa quem aprova. Aprovar projeto aprova também as etapas que estavam Orçado."],
      ["check", "Executado", "Quando a etapa for feita, clique em Executado: o serviço abre com o prestador e os valores, e o valor orçado vira o projetado para comparar com o executado."]]},
    {t: "Ratear uma tinta usada em 4 salas", ic: "note", passos: [
      ["note", "Lance a nota", "Notas e materiais › Lançar nota ou recibo. Se tiver o XML da NF-e, use Escolher XML: os itens vêm prontos."],
      ["check", "Destino por serviço", "No item da tinta, clique + Serviço realizado quatro vezes e escolha o serviço de cada sala."],
      ["grid", "Divida", "Dividir igualmente (25% cada) ou digite o percentual de cada sala. O custo entra em cada serviço com o setor dele: Clínica, Administrativo, Marketing."],
      ["coins", "Sem serviço registrado?", "Use + Setor / área e escolha o setor e a sala. O valor entra direto no setor."],
      ["alert", "Evite contar duas vezes", "Se o valor do material já está digitado no serviço, deixe lá só o que não está na nota."]]},
    {t: "Obra ou investimento grande", ic: "alert", passos: [
      ["edit", "Marque fora da rotina", "Em Editar projeto, marque Obra ou investimento fora da rotina: os gastos ficam separados da manutenção de rotina nos Resultados (como a obra do telhado)."],
      ["wallet", "Cronograma de pagamentos", "Inclua a entrada e as parcelas (o último campo repete por vários meses). Com cronograma, a projeção do ano usa as parcelas."]]}
  ],
  faq: [
    ["O que entra na projeção do ano?", "O que já foi gasto; as parcelas em aberto dos projetos; as etapas pendentes com mês de previsão (aprovadas contam como “previsto aprovado”, as outras como “em planejamento”); as etapas sem mês de projetos aprovados com prazo, espalhadas até o fim previsto; e a rotina estimada (média dos últimos 12 meses, ou o valor definido em Teto do ano)."],
    ["Por que uma etapa não aparece na projeção?", "Ela está sem mês de previsão, sem valor, incluída em outra etapa, ou o projeto tem cronograma de pagamentos (aí valem as parcelas)."],
    ["Onde foram parar os orçamentos da planilha?", "Cada local virou um projeto com os itens dele como etapas. Renomeie o projeto (ex.: Recepção → Reforma da recepção), mude etapas de projeto no Editar da etapa ou veja tudo em Projetos › Todas as etapas."],
    ["Quem aprova?", "Quem tem a permissão Aprovar projetos e etapas (grupo Administrativo · supervisão). Recebe um aviso quando um projeto fica Aguardando aprovação ou uma etapa fica Orçado."],
    ["Um serviço atende dois setores. Como fica o custo?", "É dividido igualmente entre os setores marcados. Para dividir de outro jeito, registre um serviço por setor ou use o rateio da nota."],
    ["A Diretoria vê o quê?", "Em Diretoria › Projetos e manutenção: Resultados, Projeção do ano e os Projetos, só para leitura."]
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
    "dp.fichas": ["Enviar holerite em PDF para a pessoa assinar", "Aprovar ou recusar pedidos de férias", "Cargo, contrato, salário e linha do tempo", "Informações pessoais preenchidas pela própria pessoa", "Registro de quem abriu e mudou a ficha"],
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
    ["Como envio um holerite?", "Em Fichas e holerites, abra a pessoa, escolha o mês e o PDF e clique em Enviar para assinatura. Ela recebe um aviso e assina em Minha área › Meu perfil › Holerites. Depois de assinado, o holerite não pode ser excluído."],
    ["Quem vê o salário e os holerites?", "A própria pessoa, o Departamento Pessoal e a Diretoria. O supervisor não vê."],
    ["Quem é do Departamento Pessoal?", "Está em Quem acessa. Só a Diretoria inclui ou tira pessoas."]
  ],
  manuais: []
}
};
