/* Manuais completos do Financeiro (Caixa Wainer, Contas a Receber e Títulos a receber).
   Fonte única: a página Manual e dúvidas do Financeiro (ajuda/#financeiro) desenha estes manuais, e o botão Manual
   do Caixa e do Contas a Receber abre lá (ajuda/#financeiro/caixa, ajuda/#financeiro/receber).
   Ao mudar uma tela do Caixa, do Contas a Receber ou dos Títulos, atualize aqui. Use **negrito** para destacar. */
window.MANUAIS_FIN = [
 {
  "id": "caixa",
  "nome": "Caixa Wainer",
  "pagina": "financeiro.caixa",
  "href": "financeiro/caixa/",
  "lead": "**Rotina sugerida:** pela manhã, confira os saldos e lance as contas a pagar do dia; marque cada conta como paga ao quitar. O Dia a dia e o Fechamento se atualizam sozinhos pelo Omie.",
  "secoes": [
   {
    "id": "visao",
    "t": "Como o sistema está organizado",
    "b": [
     {
      "p": "O Caixa Wainer reúne, em um só lugar, o saldo dos bancos, as contas a pagar e o resultado financeiro pela base do Omie. O menu do topo tem quatro áreas (no celular, ele fica fixo na parte de baixo da tela):"
     },
     {
      "table": {
       "head": [
        "Área",
        "Para que serve"
       ],
       "rows": [
        [
         "Dia a dia e fechamento › abas do Dia a dia",
         "Saldos e movimentação, Contas a pagar e Previsão: saldos dos bancos e contas a pagar do dia, com o saldo que fica."
        ],
        [
         "Dia a dia e fechamento › abas do Fechamento",
         "Visão geral, Demonstrativo e Apresentação mensal: resultado pelo Omie, com o mês detalhado."
        ],
        [
         "Importar e configurar › Importar dados",
         "Envio da planilha do Omie e dos extratos dos bancos."
        ],
        [
         "Importar e configurar › Configurações",
         "Equipe e acessos (inclusive quais módulos e abas cada pessoa vê), empresas e contas bancárias."
        ]
       ]
      }
     },
     {
      "ul": [
       "No topo de cada tela ficam o título, uma breve descrição e as abas daquela área (por exemplo, **Visão geral · Demonstrativo · Apresentação mensal**).",
       "O indicador **Extratos até dd/mm** (no Dia a dia) ou **Omie até dd/mm** (no Fechamento) mostra até quando os dados estão atualizados. Ele fica **amarelo** quando algum extrato está atrasado em relação ao último dia útil ou quando a base do Omie tem mais de 7 dias. Clique nele para ir direto à importação.",
       "O manual do Caixa fica em **Financeiro › Manual e dúvidas**, junto com o do Contas a Receber e o dos Títulos a receber. O sistema abre na última tela usada. Na primeira vez, abre no Dia a dia.",
       "Cada pessoa vê só os módulos e as abas liberados para ela em **Configurações › Equipe**. Configurações aparece sempre.",
       "O botão com o ícone de **sol/lua**, no canto superior direito, alterna entre o modo claro e o modo escuro.",
       "Os painéis podem ser **recolhidos**: clique no título do painel ou na setinha à direita. O sistema lembra o que ficou aberto ou fechado neste navegador."
      ]
     }
    ]
   },
   {
    "id": "acesso",
    "t": "Primeiro acesso e permissões",
    "b": [
     {
      "ul": [
       "O painel é restrito à gestão financeira. Para entrar, acesse o CORA Wainer com o seu e-mail da Wainer e abra Financeiro › Caixa Wainer. A permissão Financeiro › Caixa Wainer é dada em Configurações gerais do CORA Wainer.",
       "Quem ainda não foi liberado vê a mensagem \"Seu acesso a este painel ainda não foi liberado\". A conta aparece em **Configurações › Equipe** para um administrador liberar.",
       "Todos os dados (base do Omie, extratos, contas a pagar e configurações) são compartilhados entre os administradores: o que um lança, os outros veem."
      ]
     },
     {
      "h": "Como convidar alguém"
     },
     {
      "ol": [
       "Em **Configurações gerais** do CORA Wainer, cadastre o e-mail da pessoa e dê a permissão **Financeiro › Caixa Wainer**. Sem isso ela não consegue abrir os dados.",
       "Em **Configurações › Equipe**, cadastre a pessoa com nome, cargo e e-mail.",
       "Peça para ela abrir o link. Depois, clique em **Liberar** na conta que aparecer aguardando e escolha o cadastro dela."
      ]
     },
     {
      "h": "Tipos de usuário"
     },
     {
      "ul": [
       "Em **Configurações › Equipe**, ao lado de **Cadastrar pessoa**, clique em **+ Adicionar tipo de usuário**. No painel que abre, dê o nome que quiser (por exemplo, **Consultoria**) e escolha de quem ele segue as regras: **Administrador** ou **Colaborador**.",
       "**Administrador**: vê todo o painel, importa planilhas e extratos e gerencia a equipe. **Colaborador**: vê só os módulos e abas liberados para ele, não vê Importar dados nem Configurações, e não muda os próprios módulos.",
       "Ao **Cadastrar pessoa**, escolha o tipo. Para mudar depois, abra a pessoa e troque o **Tipo**. Os tipos já criados aparecem no mesmo painel, com a quantidade de pessoas; um tipo pode ser removido pelo **✕**, mas só quando ninguém estiver usando.",
       "Quem não tem tipo definido (cadastros antigos) continua como Administrador."
      ]
     },
     {
      "h": "Módulos e abas de cada pessoa"
     },
     {
      "ul": [
       "Em **Configurações › Equipe**, clique no nome da pessoa. Em **Módulos e abas que aparecem**, estão os módulos (Dia a dia, Fechamento, Importar dados e Configurações) e, dentro deles, as abas. No menu lateral, Dia a dia e Fechamento ficam juntos em **Dia a dia e fechamento**, e Importar dados e Configurações em **Importar e configurar**; o que a pessoa não pode ver some das abas.",
       "Desmarque um **módulo** para ocultar ele inteiro, ou desmarque só as **abas** que quiser (por exemplo, deixar o Dia a dia com Saldos e movimentação, mas sem Contas a pagar). A alteração vale na hora.",
       "Isso vale também entre administradores e para você mesmo. Para quem segue as regras de Administrador, **Configurações** aparece sempre, então pode voltar a ligar um módulo ou uma aba que foi ocultado. Para quem segue as regras de Colaborador, só um administrador muda os módulos.",
       "É uma organização da tela, não um bloqueio: os dados continuam compartilhados entre os administradores."
      ]
     }
    ]
   },
   {
    "id": "importar",
    "t": "Importar dados",
    "b": [
     {
      "p": "A tela **Importar dados** tem duas partes, cada uma com a situação ao lado do título (**Em dia** ou **Desatualizado**)."
     },
     {
      "h": "Planilha do Omie (usada no Fechamento)"
     },
     {
      "p": "**Sem planilha:** clique em **Importar planilha completa** e depois em **Puxar direto do Omie**. O painel lê do n8n os lançamentos pagos e recebidos do ano nas 4 empresas (mesmas regras da planilha: grupo, categoria, departamento, cliente/fornecedor e conta; transferências entre contas ficam de fora). Compare os totais com a base atual e clique em **Substituir base**. Os meses lidos do Omie substituem os da base; períodos anteriores são mantidos. O n8n atualiza o mês anterior e o atual em dias úteis (6h40, 12h40 e 18h40)."
     },
     {
      "p": "Atenção: o Omie informa o valor **efetivamente pago ou recebido** (com juros e descontos); a planilha antiga trazia o valor do título. Por isso alguns meses podem diferir em poucas centenas de reais, e isso aparece na coluna \"Diferença para a base atual\"."
     },
     {
      "h": "Pela planilha (alternativa)"
     },
     {
      "ol": [
       "No Omie, exporte em .xlsx ou .csv o relatório com **todas as contas pagas e recebidas** do período.",
       "Clique em **Importar planilha completa** (ou **Substituir base**) e escolha o arquivo. O sistema reconhece as colunas sozinho.",
       "Confira o que foi reconhecido e compare o resultado de cada mês com a linha \"Total geral\" do relatório do Omie por data de pagamento.",
       "Clique em **Substituir base**."
      ]
     },
     {
      "ul": [
       "O painel usa sempre **uma única planilha completa**. Cada importação substitui toda a base anterior, por isso envie sempre o período inteiro.",
       "Se algo não bater, abra **Algo não bateu? Ajustar colunas manualmente**. A opção **Ignorar transferências entre contas** vem marcada, como no relatório do Omie."
      ]
     },
     {
      "h": "Contas e saldos (usados no Dia a dia)"
     },
     {
      "ul": [
       "Os saldos e os lançamentos de cada conta chegam **sozinhos do Omie** das 4 empresas: nos dias úteis de hora em hora e na hora em que alguém clica em **Atualizar agora**. Não é preciso importar extratos.",
       "Entram as contas que o Omie põe no resumo executivo (contas correntes, aplicações, caixinhas, adquirentes e carteiras). Os lançamentos são os realizados no Omie, conciliados ou não. Os previstos ficam de fora.",
       "O **saldo** é o saldo atual realizado do Omie. Se o BPO ainda não conciliou um movimento, o número fica como está no Omie e pode diferir do app do banco.",
       "Em **Configurações › Empresas e contas bancárias** você escolhe a empresa de cada conta e informa o limite do cheque especial. Nome, empresa e limite que você ajustar continuam valendo nas próximas leituras."
      ]
     }
    ]
   },
   {
    "id": "saldos",
    "t": "Dia a dia › Saldos e movimentação",
    "b": [
     {
      "ul": [
       "Clique em **Filtros** para escolher **Um dia** ou **Período** (De / Até e **Aplicar**) e a conta. As setas ‹ › ao lado do botão vão para o dia anterior ou o próximo com movimento.",
       "O seletor **Todas as contas** permite olhar uma conta só.",
       "O resumo mostra o **saldo atual** (conforme o último extrato), as entradas, as saídas e o saldo inicial do dia ou do período.",
       "**Saldo nos últimos 30 dias**: linha do total. O botão **Por empresa** mostra uma linha para cada empresa.",
       "**Saldo por empresa**: um quadro por empresa com o saldo somado, as entradas e as saídas, e as contas dela da maior para a menor, cada uma só com o saldo (e o cheque especial livre, quando há limite). Para ver as entradas e saídas de uma conta, clique nela. Contas zeradas e sem movimento ficam recolhidas. Clique de novo na conta para voltar a ver todas. Quando há aplicação automática, aparece a divisão entre conta corrente e aplicação.",
       "**Cheque especial disponível**: aparece em cada conta com limite cadastrado e no quadro do saldo atual (soma de todas). É o limite menos o que está em uso: com a conta negativa, o disponível diminui; quando o saldo volta a ficar positivo, o limite volta inteiro. O valor fica **amarelo** quando sobra pouco e **vermelho** quando está quase acabando. O limite de cada conta é informado em Configurações.",
       "Os saldos aparecem em **verde** quando positivos e em **vermelho** quando negativos.",
       "**Maiores recebimentos** e **Maiores pagamentos**: clique em um nome para filtrar a lista de lançamentos.",
       "**Lançamentos**: lista completa, com busca por descrição ou conta."
      ]
     }
    ]
   },
   {
    "id": "pagar",
    "t": "Dia a dia › Contas a pagar",
    "b": [
     {
      "p": "Aqui ficam as contas que serão pagas em cada dia, com valor, fornecedor, descrição e a empresa que fará o pagamento."
     },
     {
      "h": "Lançar uma conta"
     },
     {
      "ol": [
       "Clique em **+ Nova conta**.",
       "Informe a data do pagamento, o valor (por exemplo, 1.250,00), a empresa que paga, o fornecedor e, se tiver, o número da NF, o CNPJ ou CPF do fornecedor e a descrição.",
       "Em **Anexos**, clique em **Anexar arquivo** para incluir NF, boleto, comprovante ou qualquer outro arquivo (até 10 MB cada); o arquivo é guardado como está. Se anexar o **XML da nota**, o sistema preenche sozinho fornecedor, CNPJ, número da NF, valor e vencimento (só os campos vazios).",
       "Clique em **Adicionar conta**. O formulário continua aberto para a próxima conta; clique em **Fechar** ao terminar."
      ]
     },
     {
      "tip": "**Aviso de conta repetida**: antes de salvar, o sistema procura conta do mesmo fornecedor com a mesma NF, ou com o mesmo valor e vencimento até 5 dias de diferença. Se achar, mostra qual é. Se for mesmo outra conta, clique de novo em **Adicionar mesmo assim**."
     },
     {
      "ul": [
       "O campo de fornecedor sugere nomes já usados. Para uma empresa que ainda não está na lista, escolha **Outra empresa…**.",
       "Para registrar o pagamento, selecione a conta (caixinha à esquerda) e clique em **Marcar como paga** na barra que aparece embaixo. Para desfazer, selecione e clique em **Voltar para em aberto**. Contas pagas aparecem com o valor riscado e a indicação \"Paga em\".",
       "O botão **⋯** à direita de cada conta abre o menu com **Marcar como paga** (ou **Voltar para em aberto**), **Editar** e **Remover** (com confirmação).",
       "Navegue entre os dias pelas setas, pelo calendário ou pelo botão **Hoje**. A lista **Todas as empresas** filtra uma empresa só.",
       "A caixinha à esquerda de cada conta **seleciona** a conta (não salva nada). A barra que aparece embaixo mostra quantas estão selecionadas e quanto somam, e tem os botões **Marcar como pagas**, **Voltar para em aberto** e **Limpar seleção**. A caixinha do cabeçalho seleciona todas as contas da lista (respeitando a busca, a empresa e o período).",
       "No botão **Filtros**, em **Período**, escolha as datas **De** e **até** e clique em **Aplicar** (ou em **Este mês**) para ver todas as contas do intervalo, com a data de cada uma, os totais e o saldo depois de pagar as contas do período. Em **Situação**, escolha **Só em aberto** ou **Só pagas** para enxugar a lista (os totais do topo continuam mostrando o que já foi pago e o que falta). **Um dia** volta para a visão de um dia só.",
       "Contas de dias anteriores que não foram marcadas como pagas aparecem na faixa vermelha **em aberto** no dia de hoje. Clique em **Ver contas** para abrir a lista.",
       "O filtro de empresa fica no botão **Filtros**.",
       "Abaixo da descrição da conta aparece quantos anexos ela tem (por exemplo, **2 anexos**). Clique nesse indicador, ou no **⋯** da conta, para ver os arquivos e **baixar** cada um; com mais de um anexo, **Baixar todos (.zip)** junta tudo num arquivo só. Para incluir um anexo numa conta já lançada, use **⋯ › Editar**.",
       "**Contas recorrentes**: no formulário, escolha a **Recorrência** (toda semana, a cada 15 dias, todo mês, a cada 2, 3 ou 6 meses, ou todo ano) e, ao lado, em **repetir … vezes**, quantas vezes ela se repete. Para contas sem data para acabar (aluguel, sistemas, contador), lance 12 meses: perto do fim o sistema pergunta se quer estender ou encerrar. O sistema cria uma conta para cada vencimento, já com a etiqueta **Recorrente** e a posição (por exemplo, 3/12). O número da NF e os anexos ficam só na primeira; nas outras, inclua ao editar quando a nota chegar. Vencimentos no dia 29, 30 ou 31 vão para o último dia dos meses mais curtos.",
       "Ao **editar** uma conta que ainda não é recorrente, o campo **Recorrência** também aparece: escolha a frequência e quantas vezes repetir, e a conta editada vira a primeira, com as seguintes criadas nos próximos vencimentos.",
       "Ao **editar** uma conta recorrente, marque **Aplicar também às próximas em aberto** para mudar o valor, o fornecedor, a empresa, o CNPJ e a descrição das seguintes (a data e a NF de cada uma não mudam). Para parar de repetir, use **⋯ › Encerrar recorrência**, que remove as próximas contas em aberto (dá para desfazer logo em seguida).",
       "**Recorrência chegando ao fim**: quando a última conta de uma recorrência está perto de vencer (cerca de 45 dias antes, para as mensais), aparece um quadro azul no topo do Contas a pagar perguntando se quer **Estender** (por mais quantas vezes, já sugerindo 12 meses) ou **Encerrar**. Vale para todas as recorrências. Encerrar não apaga as contas já lançadas; só para de perguntar.",
       "Em **Filtros › Tipo**, escolha **Só recorrentes** ou **Só avulsas** para filtrar a lista.",
       "Marque as caixinhas das contas para exportar só as marcadas (Excel, PDF ou imagem). Sem nenhuma marcada, o Excel leva as contas do dia e o PDF e a imagem levam o que está na tela.",
       "Cada conta lançada aqui fica marcada como lançada no Caixa, com espaço para o código do Omie. Isso prepara a futura importação das contas do Omie, que vai reconhecer as contas já lançadas e evitar duplicidade. As contas recorrentes também ficam uma por vencimento, como os títulos no Omie, para que cada uma seja vinculada ao lançamento correspondente."
      ]
     },
     {
      "h": "Saldo que fica"
     },
     {
      "p": "**Saldo que fica = saldo dos extratos − contas do dia ou do período escolhido que ainda vão sair da conta.** Contas de outras datas, inclusive as atrasadas, só entram quando o filtro inclui o vencimento delas."
     },
     {
      "ul": [
       "Entram no cálculo as contas do dia ou do período que ainda estão em aberto.",
       "Também entra a conta marcada como paga depois da última importação dos extratos, ou num dia que o extrato ainda não cobre, porque o banco ainda não mostrou essa saída. Assim, pagar algo hoje antes de importar o extrato de hoje não faz o valor sumir da previsão. Depois de importar o extrato, ela deixa de ser descontada.",
       "Para ver o saldo que fica de cada empresa, cada conta bancária precisa estar ligada a uma empresa (veja Configurações). Contas com o nome da empresa no próprio nome são reconhecidas automaticamente."
      ]
     }
    ]
   },
   {
    "id": "avisos",
    "t": "Avisos (sininho)",
    "b": [
     {
      "p": "O sininho no topo avisa quando alguém lança, edita ou remove uma conta a pagar. Serve, por exemplo, para a consultoria saber o que precisa lançar no Omie."
     },
     {
      "ul": [
       "Para ligar, abra a pessoa em **Configurações › Equipe** e ative **Avisos no sininho**. Quem segue as regras de Administrador também pode ligar ou desligar para si mesmo direto no sininho, que aparece sempre para os administradores. Os avisos começam a partir desse momento. A pessoa que fez a alteração não recebe o próprio aviso.",
       "O número vermelho mostra quantos avisos são novos. Cada aviso traz quem fez, fornecedor, valor, vencimento e empresa; nas edições, o que mudou (por exemplo, valor de R$ 4.500,00 para R$ 4.700,00). Contas recorrentes geram um aviso só, com o período.",
       "Clique no aviso para ir direto à conta: o Contas a pagar abre no dia dela e a linha fica destacada. Se a conta tiver anexos, o botão **Baixar anexo** aparece no próprio aviso.",
       "Ao fechar o sininho, os avisos vistos deixam de contar como novos. **Marcar como lidos** faz isso sem precisar fechar."
      ]
     }
    ]
   },
   {
    "id": "previsao",
    "t": "Dia a dia › Previsão",
    "b": [
     {
      "p": "Mostra quanto deve sobrar no fim de um período, juntando o saldo dos bancos, o que deve entrar e as contas a pagar. Como as outras abas, pode ser ocultada para quem não precisa dela em Configurações › Equipe."
     },
     {
      "ul": [
       "**Saldo em conta hoje** e **Contas a pagar** vêm sozinhos: o saldo, dos extratos importados; as contas, do Contas a pagar no período escolhido no topo (por padrão, de hoje até o fim do mês), com a mesma regra do saldo que fica.",
       "A caixinha **Incluir contas atrasadas** soma também as contas em aberto de antes do período.",
       "**Boletos**, **inadimplência (%)**, **Hotmart** e **Asaas** são preenchidos por você: clique no valor, digite e saia do campo. Os valores ficam salvos. Os boletos entram já descontada a inadimplência.",
       "**Saldo previsto** = saldo em conta + entradas − contas a pagar. O quadro foi pensado para ser enviado em print."
      ]
     }
    ]
   },
   {
    "id": "visaogeral",
    "t": "Fechamento › Visão geral e mês detalhado",
    "b": [
     {
      "ul": [
       "O seletor **Período** traz o ano inteiro, cada mês e a opção **Personalizado (de/até)**.",
       "Os filtros de **empresa** e **conta corrente** limitam todos os números da tela.",
       "O pagamento do principal de empréstimos entra nas despesas. A **Baixa de Saldo de Empréstimo** do Omie é só um lançamento de controle (não é dinheiro entrando) e nunca conta como receita. A opção **Sem principal de empréstimos** vem desmarcada; marque-a para tirar também o pagamento do empréstimo das despesas.",
       "No ano, o gráfico **Entradas, saídas e resultado por mês** abre o mês detalhado ao clicar em um mês. Clique numa fatia de **Para onde foi o dinheiro** ou **De onde veio o dinheiro** para ver os lançamentos dela no ano.",
       "**Destaques do ano** traz o melhor mês, o mês mais fraco, a maior despesa e a média por mês. O **Resumo mês a mês** abre a tabela completa."
      ]
     },
     {
      "p": "**Mês detalhado:** mostra o movimento dia a dia, as despesas (ou receitas) por categoria, os maiores fornecedores e clientes e a lista de lançamentos com busca. Clicar em um dia, categoria ou nome filtra a lista. Para voltar, use o botão **‹ Visão geral**."
     }
    ]
   },
   {
    "id": "demonstrativo",
    "t": "Fechamento › Demonstrativo",
    "b": [
     {
      "ul": [
       "Tabela de receitas e despesas por grupo e categoria, mês a mês, por data de pagamento ou recebimento.",
       "Clique nas setas para abrir cada nível: tipo, grupo, categoria, departamento e, por fim, quem recebeu ou pagou. **Expandir tudo** e **Recolher** abrem ou fecham todos os níveis.",
       "Os botões de **Meses** mostram ou ocultam cada mês da tabela.",
       "Clique em um valor para ver os lançamentos daquele mês."
      ]
     }
    ]
   },
   {
    "id": "apresentacao",
    "t": "Fechamento › Apresentação mensal",
    "b": [
     {
      "ul": [
       "Escolha o mês pelas setas ou pela lista; o filtro de empresa é opcional.",
       "**Fechamento do mês**: resultado, receitas e despesas realizadas.",
       "**Entradas por curso**: receita de cada curso no mês, comparada com o mês anterior. O botão **Escolher cursos** define quais departamentos entram; **Voltar ao automático** desfaz a escolha.",
       "**Despesas**: comparação com o mês anterior. O campo **Observação** fica salvo para aquele mês e aparece na apresentação exportada.",
       "Use **Exportar › PowerPoint** para gerar a apresentação no modelo do fechamento."
      ]
     }
    ]
   },
   {
    "id": "exportar",
    "t": "Exportar arquivos",
    "b": [
     {
      "p": "O botão **Exportar** de cada tela oferece os formatos abaixo. Os arquivos saem sempre com todos os painéis abertos, mesmo os recolhidos."
     },
     {
      "table": {
       "head": [
        "Tela",
        "Formatos"
       ],
       "rows": [
        [
         "Visão geral",
         "PowerPoint, PDF, imagem (PNG)"
        ],
        [
         "Mês detalhado",
         "PowerPoint, PDF, imagem, lançamentos em Excel"
        ],
        [
         "Demonstrativo",
         "Excel, PDF, imagem"
        ],
        [
         "Apresentação mensal",
         "PowerPoint, PDF, imagem"
        ],
        [
         "Saldos e movimentação",
         "PDF, imagem, lançamentos em Excel, contas a pagar em Excel"
        ],
        [
         "Contas a pagar",
         "Excel, PDF, imagem"
        ]
       ]
      }
     },
     {
      "tip": "Ao exportar, o navegador pede confirmação para salvar o arquivo. Se o botão Exportar não aparecer, a exportação não está liberada nesta visualização."
     }
    ]
   },
   {
    "id": "config",
    "t": "Configurações",
    "b": [
     {
      "ul": [
       "**Equipe**: lista quem tem acesso, cadastro de novas pessoas e liberação de contas aguardando. O aviso de contas aguardando aparece mesmo com o quadro recolhido.",
       "**Equipe**: clique no nome de uma pessoa para ver os dados dela e escolher os **módulos e abas** que aparecem para ela (veja Primeiro acesso e permissões).",
       "**Empresas e contas bancárias**: adicione ou remova empresas (uma empresa em uso não pode ser removida) e escolha a empresa de cada conta bancária. Essa ligação é usada no saldo que fica de cada empresa, em Contas a pagar. Em cada conta bancária, informe também o **Limite do cheque especial** (deixe vazio se não houver); ele é usado no cheque especial disponível do Dia a dia e não precisa ser digitado de novo a cada extrato.",
       "**Cópia de segurança**: o botão **Baixar cópia de segurança** gera um arquivo com contas a pagar, empresas, vínculos das contas, observações e extratos. Guarde-o fora do sistema (por exemplo, numa pasta da rede). Para voltar a uma cópia, use **Escolher arquivo** e confirme a restauração; a equipe e os acessos atuais são mantidos. Quando a última cópia tem mais de 7 dias, aparece um aviso e um ponto amarelo no item Configurações do menu.",
       "**Histórico de alterações**: registra quem lançou, editou, removeu ou marcou contas como pagas, as importações, as mudanças de empresas e contas bancárias e as alterações na equipe, com data e hora. Use a busca para encontrar um registro."
      ]
     }
    ]
   },
   {
    "id": "omie",
    "t": "Omie dentro do Caixa (pelo n8n)",
    "b": [
     {
      "p": "O Caixa lê os títulos em aberto do Omie das quatro empresas, sem precisar exportar nada, só para conferir as contas a pagar. Nenhum quadro do Omie é exibido. Quem lê o Omie é o n8n, com as credenciais já cadastradas lá. O Caixa só recebe os dados: nada é enviado ao Omie."
     },
     {
      "ul": [
       "**Dia a dia › Contas a pagar:** o Caixa confere cada conta lançada com os títulos em aberto no Omie (mesma empresa, mesmo valor e data próxima). Quando acha, aparece a marca verde **No Omie** embaixo do fornecedor; passe o mouse para ver o título encontrado. **Valor e data batem no Omie** (azul) quer dizer que valor, empresa e data conferem, mas o nome do fornecedor é outro. Acima da lista aparece quantas contas conferem. A lista completa do Omie não é exibida.",
       "**Fechamento:** as contas pagas e recebidas das 4 empresas vêm do Omie pelo n8n (por data de pagamento, sem transferências). Na primeira vez, use Importar dados › Atualizar pelo Omie e confira a diferença de cada mês antes de salvar. Depois disso a base se atualiza sozinha (dias úteis às 6h40, 12h40 e 18h40, meses atual e anterior). A planilha do Omie não é mais usada.",
       "**Quando atualiza:** sozinho de hora em hora nos dias úteis, das 7h às 20h. O ponto verde mostra a hora da última leitura. \"Atualizar agora\" pede uma leitura na hora (leva de 1 a 3 minutos).",
       "**Quem vê:** os mesmos administradores do painel. O botão \"Atualizar agora\" pede ao n8n uma leitura nova do Omie; o resultado aparece aqui em poucos minutos."
      ]
     },
     {
      "tip": "Se uma empresa aparecer com aviso de \"add-on de API\", o Omie dela ainda não liberou o acesso: é preciso ativar o add-on \"APIs Omie\" na Omie Store daquela empresa. Depois disso ela entra sozinha na próxima leitura."
     }
    ]
   }
  ]
 },
 {
  "id": "receber",
  "nome": "Contas a Receber",
  "pagina": "financeiro.receber",
  "href": "financeiro/receber/",
  "secoes": [
   {
    "id": "visao",
    "t": "Para que serve",
    "b": [
     {
      "p": "O sistema de cobrança reúne os alunos com boletos em aberto das Pós e Formações, mostra a taxa de inadimplência e organiza o trabalho da equipe: quem precisa de contato, em que etapa da régua cada aluno está, acordos fechados e quem será trancado."
     },
     {
      "ul": [
       "**Painel**: taxa de inadimplência, alunos e valor em aberto, situação por curso, trancamentos por turma e histórico das importações.",
       "**Cobrança**: fila de alunos com filtros, prioridade e a ficha de cada um.",
       "**Trancamentos**: alunos com 2 ou mais parcelas em aberto, por turma.",
       "**Acordos**: todos os acordos fechados, com as parcelas pagas, a próxima a vencer e quem está atrasado.",
       "**Importar** e **Configurações**: só para quem administra o sistema."
      ]
     }
    ]
   },
   {
    "id": "acesso",
    "t": "Equipe e acessos",
    "b": [
     {
      "p": "Só entra quem estiver cadastrado em **Configurações › Equipe e acessos**, como na Wainerlist. O dono do sistema sempre tem acesso de administrador."
     },
     {
      "ol": [
       "Em Configurações, informe o nome, o e-mail da conta da pessoa e o perfil: **Equipe de cobrança** ou **Administrador**.",
       "A pessoa precisa também da permissão **Financeiro › Contas a Receber** no CORA Wainer (Configurações gerais). Ela entra pelo CORA Wainer › Financeiro.",
       "Quando a pessoa abrir com aquele e-mail, o acesso é liberado sozinho. Se ela abrir com outra conta, aparece em **Aguardando liberação**: clique em **Liberar como equipe** ou **Liberar como administrador**, ou use **Associar a um cadastro** para ligar a conta a uma pessoa já cadastrada que ainda não acessou.",
       "Para corrigir nome, e-mail ou perfil, ou desfazer a ligação de uma conta, clique no nome da pessoa na lista: abre a ficha com os dados, os módulos e os botões **Desassociar conta**, **Remover** e **Salvar alterações**."
      ]
     },
     {
      "ul": [
       "**Equipe de cobrança**: vê o painel, a fila, os acordos e os trancamentos; registra contatos, acordos e trancamentos.",
       "**Administrador**: tudo isso, mais importar planilhas, ligar turmas, gerenciar a equipe, cópia de segurança e histórico.",
       "Para tirar o acesso, abra a pessoa e clique em **Remover**. Os dados são pessoais: mantenha cadastrado só quem trabalha na cobrança."
      ]
     },
     {
      "h": "Módulos de cada pessoa"
     },
     {
      "ul": [
       "Em **Configurações › Equipe e acessos**, clique no nome da pessoa e, na ficha, escolha em **Módulos que aparecem** o que fica no menu dela: Painel, Cobrança, Trancamentos, Acordos e Importar (Importar só para administradores).",
       "Desmarque um módulo para ocultá-lo; marque de novo para voltar a mostrar. A alteração vale na hora, e a lista da equipe mostra quantos módulos estão ocultos.",
       "Vale também entre administradores e para você mesmo. **Configurações** aparece sempre para os administradores, então quem teve um módulo ocultado pode voltar a ligá-lo ali. Para a equipe de cobrança, só um administrador muda os módulos.",
       "É uma organização da tela, não um bloqueio dos dados."
      ]
     }
    ]
   },
   {
    "id": "importar",
    "t": "Importar a planilha do mês",
    "b": [
     {
      "ol": [
       "Exporte do sistema de boletos a planilha de **títulos em aberto** (com vencimento, nome, telefone, valor base, valor atual, descrição, status e turma).",
       "Em **Importar**, clique em **Escolher planilha** e confira o resumo: títulos, alunos, valor, novos, que continuam e que saíram.",
       "Ajuste o **mês de referência**, se precisar, e clique em **Salvar importação**."
      ]
     },
     {
      "ul": [
       "Cada importação substitui a lista atual. Quem não aparece mais na planilha é considerado **regularizado**; quem volta a aparecer retorna para a fila.",
       "O histórico de contatos, as situações e os acordos de cada aluno são mantidos entre as importações.",
       "Alunos com acordo em aberto continuam na fila mesmo se saírem da planilha."
      ]
     },
     {
      "p": "**Alunos ativos**: envie o arquivo .csv da base de alunos ativos por curso e turma. É ele que define o total usado na taxa. Desmarque os cursos que não entram no índice, como a Jornada Acadêmica."
     },
     {
      "p": "**Turmas da planilha**: cada turma dos títulos precisa estar ligada a um curso. O sistema sugere sozinho; confira e ajuste. Congressos e eventos ficam como **Fora do índice**: continuam na fila de cobrança, mas não entram na taxa."
     }
    ]
   },
   {
    "id": "periodo",
    "t": "Filtrar por período",
    "b": [
     {
      "ul": [
       "No Painel, na Cobrança e nos Trancamentos, o seletor **Vencimento** no topo filtra os títulos pela data de vencimento: todos, um mês específico ou um período personalizado (de/até).",
       "O filtro vale para as três telas e fica salvo no seu navegador.",
       "A regra de trancamento continua olhando todos os títulos do aluno: quem tem 2 parcelas em aberto, mesmo em meses diferentes, segue marcado para trancar.",
       "Para usar o filtro com vários meses, importe uma planilha que traga todos os títulos em aberto do período."
      ]
     }
    ]
   },
   {
    "id": "indice",
    "t": "Como a taxa é calculada",
    "b": [
     {
      "ul": [
       "**Taxa de inadimplência** = alunos com título em aberto ÷ alunos ativos dos cursos que entram no índice.",
       "Cada aluno conta uma vez no total. No quadro por curso, conta uma vez em cada curso em que tem títulos.",
       "O **valor em aberto** é o valor atual dos boletos, com juros e multa.",
       "Alunos marcados como **Trancado** não entram na taxa nem no valor em aberto.",
       "Boletos com status **Recorrente** (cobrança automática no cartão, como o Recorrente Paypal) aparecem na fila, mas não entram na taxa."
      ]
     }
    ]
   },
   {
    "id": "fila",
    "t": "Trabalhar a fila de cobrança",
    "b": [
     {
      "ul": [
       "A ordem **Prioridade** coloca primeiro quem tem próximo passo para hoje ou atrasado, depois quem ainda não recebeu contato e, em seguida, os atrasos mais antigos.",
       "Use os filtros de curso, situação, etapa da régua e responsável. **Comigo** mostra só os alunos atribuídos a você.",
       "A etapa da régua é contada a partir do vencimento mais antigo em aberto: D0, D+2, D+5, D+10, D+18 e D+30, como no Playbook de cobrança."
      ]
     },
     {
      "p": "**Na ficha do aluno** (clique no nome):"
     },
     {
      "ol": [
       "Veja as parcelas em aberto, o telefone (que abre o WhatsApp) e o atraso.",
       "Escolha a **mensagem**: a sugerida para a etapa da régua, outra do Playbook de cobrança ou **Escrever uma nova mensagem…**. Use **Editar texto** para ajustar antes de enviar (**Voltar ao modelo** desfaz) e depois **Copiar mensagem** ou **Abrir no WhatsApp**. Troque os campos destacados antes de enviar.",
       "Depois do contato, clique em **Salvar contato** com o canal, o resultado e uma anotação. A situação é atualizada e o próximo passo ganha uma data sugerida.",
       "Ajuste a situação, o responsável (**Atribuir a mim**) e o próximo passo sempre que precisar."
      ]
     }
    ]
   },
   {
    "id": "acordos",
    "t": "Acordos",
    "b": [
     {
      "ol": [
       "Na ficha do aluno, informe o valor total, o número de parcelas e o 1º vencimento, e clique em **Fechar acordo**.",
       "As parcelas são mensais. Marque cada uma como paga quando o pagamento for identificado.",
       "Acordo com parcela vencida e não paga aparece como **Acordo atrasado** na fila, com a mensagem de lembrete pronta.",
       "Quando todas as parcelas são pagas, o aluno fica como **Regularizado**."
      ]
     },
     {
      "ul": [
       "A aba **Acordos** reúne todos os acordos fechados, com as parcelas pagas, a próxima a vencer e quem está atrasado.",
       "Filtre por situação (**Todos**, que é o padrão, **Em andamento**, **Com parcela atrasada**, **Em dia** ou **Quitados**), por responsável e por **período** (qualquer data, este mês, mês passado, últimos 30 dias, este ano ou personalizado, com as datas De e Até), ou busque por aluno, telefone ou turma. O período considera a data em que o acordo foi fechado.",
       "Os botões **PDF**, **PowerPoint** e **Excel** exportam o relatório de acordos com os filtros aplicados. O PDF traz os números do topo e a tabela dos acordos; o PowerPoint traz um slide de resumo (acordos, valor acordado, recebido, a receber, situação e quanto já foi recebido) e a tabela em slides de 12 acordos.",
       "Para desfazer um acordo fechado por engano, use **Cancelar acordo** na ficha do aluno."
      ]
     },
     {
      "tip": "Todo acordo precisa registrar saldo, encargos ou desconto, número de parcelas, vencimentos e o aceite do aluno. Use o campo Condições para isso."
     }
    ]
   },
   {
    "id": "trancamentos",
    "t": "Trancamentos",
    "b": [
     {
      "ul": [
       "Entra na lista quem tem **2 ou mais parcelas em aberto na mesma turma**, quem veio marcado como **Trancamento** na planilha ou quem foi marcado à mão na ficha (campo Trancamento).",
       "Para tirar alguém da regra, escolha **Não trancar** na ficha.",
       "Depois de efetivar no sistema acadêmico, clique em **Marcar como trancado**. O aluno sai do valor em aberto, da taxa de inadimplência e da fila de cobrança, e passa a aparecer só em Trancamentos. Para vê-lo na fila, filtre a situação Trancado.",
       "Na lista de alunos, escolha o que mostrar: **A trancar** (padrão), **Só os trancados** (com a data e o botão Desfazer) ou **Todos**. A busca por aluno, telefone ou turma funciona junto.",
       "O quadro por turma e o Excel servem para o fechamento do mês.",
       "Quem não trabalha com trancamentos pode ligar a chave **Ocultar trancamentos** no Painel, no quadro Por curso: somem o cartão A trancar, as colunas, o quadro por turma e o item do menu. A escolha vale só para o seu navegador e a regra continua funcionando."
      ]
     }
    ]
   },
   {
    "id": "exportar",
    "t": "Exportar",
    "b": [
     {
      "ul": [
       "**Painel**: PDF com os números do mês, a tabela por curso e os trancamentos por turma, e Excel por curso.",
       "**Cobrança**: Excel da fila com os filtros aplicados.",
       "**Trancamentos**: Excel com aluno, turma, parcelas e valor.",
       "**Acordos**: PDF, PowerPoint e Excel com os filtros aplicados (situação, período, responsável e busca)."
      ]
     }
    ]
   },
   {
    "id": "seguranca",
    "t": "Cópia de segurança e histórico",
    "b": [
     {
      "ul": [
       "Em **Configurações**, baixe uma cópia de segurança pelo menos uma vez por semana e guarde fora do sistema. Ela inclui a planilha atual, a base de ativos, as turmas, as situações, os contatos, os acordos e o histórico.",
       "O **histórico de alterações** mostra quem importou, registrou contato, fechou acordo, mudou situação ou trancamento, com data e hora."
      ]
     }
    ]
   }
  ]
 },
 {
  "id": "titulos",
  "nome": "Títulos a receber",
  "pagina": "financeiro.titulos",
  "href": "financeiro/titulos/",
  "secoes": [
   {
    "id": "visao",
    "t": "Para que serve",
    "b": [
     {
      "p": "**Títulos a receber** junta tudo o que está em aberto: os títulos do CORA (Sophia, Asaas, Pagar.me e demais origens) e as contas a receber do Omie das 4 empresas. Nada precisa ser importado: o CORA é atualizado pelas integrações e o Omie é lido de hora em hora nos dias úteis."
     },
     {
      "ul": [
       "No topo aparece quando o CORA foi atualizado e quando o Omie foi lido pela última vez.",
       "Os quadros **Total em aberto**, **Vencidos** e **A vencer em 30 dias** mostram valor e quantidade de títulos. Clique num deles para filtrar a lista.",
       "**Por origem** e **Por mês de vencimento** mostram de onde vem o valor e quando vence. Clique numa origem para ver só os títulos dela; clique de novo (ou em **tirar**) para voltar."
      ]
     }
    ]
   },
   {
    "id": "filtros",
    "t": "Filtros e busca",
    "b": [
     {
      "ul": [
       "Busque por nome, CPF, telefone, turma ou descrição.",
       "**Vencidos e a vencer**, **Só vencidos** ou **Só a vencer**, e as datas **De** e **até** para um período.",
       "**Só turmas em andamento** vem marcado: deixa de fora turmas já encerradas.",
       "**Mostrar previsões estimadas do Omie** inclui as previsões que o Omie gera sozinho; elas aparecem com a etiqueta **estimativa**.",
       "**Limpar** volta a lista ao começo. A lista mostra 200 títulos por página."
      ]
     }
    ]
   },
   {
    "id": "baixar",
    "t": "Baixar a planilha",
    "b": [
     {
      "p": "**Baixar planilha (CSV)** leva todos os títulos com os filtros aplicados, não só a página que está na tela."
     },
     {
      "tip": "Para cobrar os alunos (régua, mensagens, acordos e trancamentos), use o **Contas a Receber**. Títulos a receber é a visão de tudo o que está em aberto."
     }
    ]
   }
  ]
 }
];
window.MANUAIS_FIN_FAQ = [
 [
  "O saldo de uma conta não bate com o aplicativo do banco. O que verificar?",
  "Confira se o extrato importado é o mais recente e abra os avisos da última importação da conta. Alguns bancos não informam a data do saldo no arquivo, e algumas aplicações automáticas não vêm no extrato; nesses casos pode haver diferença."
 ],
 [
  "O indicador do topo está amarelo.",
  "Algum extrato está atrasado em relação ao último dia útil ou a base do Omie tem mais de 7 dias. Clique no indicador e importe os arquivos novos."
 ],
 [
  "O resultado do Fechamento não bate com o Omie.",
  "Compare com o relatório do Omie por data de pagamento, com as transferências entre contas ignoradas. Verifique também a opção Sem principal de empréstimos e os filtros de empresa e conta."
 ],
 [
  "Lancei uma conta a pagar em outro dia por engano.",
  "Clique em Editar, ajuste a data e salve. A conta passa para o dia correto."
 ],
 [
  "Uma conta paga continua descontada no saldo que fica.",
  "Ela foi paga num dia que o extrato ainda não cobre. Depois de importar o extrato desse dia, ela deixa de ser descontada."
 ],
 [
  "Um painel sumiu da tela.",
  "Provavelmente ele foi recolhido. Clique no título ou na setinha para abrir de novo."
 ],
 [
  "Um módulo ou uma aba sumiu do menu.",
  "Ele foi ocultado para você em Configurações › Equipe. Clique no seu nome e marque de novo o módulo ou a aba."
 ],
 [
  "O sistema avisou que a conta parece repetida, mas não é.",
  "Confira a conta mostrada no aviso. Se for outra conta (por exemplo, uma parcela igual de outro mês), clique em Adicionar mesmo assim."
 ],
 [
  "Anexei o XML e alguns campos não foram preenchidos.",
  "O XML só preenche os campos que estavam vazios. Se a nota tem várias parcelas, usa a primeira. Alguns modelos de nota de serviço de prefeituras podem não ser reconhecidos; nesse caso, o arquivo fica anexado e os campos são preenchidos à mão."
 ]
];
