/* Mapa de integrações da Wainer — retrato de 11/12/2026.
   Para atualizar: edite as listas abaixo. status: "ativo" | "preparo" | "manual" | "desligado". */
window.MAPA_INTEGRACOES = {
  atualizado: "2026-12-11",
  n8n: "https://wainer.vps-kinghost.net/workflow/",
  sistemas: [
    {id:"n8n", nome:"n8n", tipo:"Orquestrador", desc:"Onde rodam as automações. Liga todos os sistemas abaixo.", centro:true},
    {id:"supabase", nome:"Supabase", tipo:"Banco de dados", desc:"Projeto “Wainer Integrações”: espelho do CORA, filas, logs, auditorias, e-mails, distribuição e dados do CORA Wainer."},
    {id:"cora", nome:"CORA (planilha + AppSheet)", tipo:"Gestão educacional", desc:"Planilha Gestão Educacional Wainer e app AppSheet: alunos, matrículas, contratos, títulos, turmas e a aba INTEGRAÇÕES."},
    {id:"pipedrive", nome:"Pipedrive", tipo:"CRM", desc:"Funil Novo, Vendas Site, projetos do educacional e conferência de dados antes do ganho."},
    {id:"botconversa", nome:"BotConversa", tipo:"WhatsApp", desc:"Dois robôs: Central NOVA (atendimento) e Disparos API."},
    {id:"rd", nome:"RD Station Marketing", tipo:"Automação de marketing", desc:"Base de leads, segmentações, nutrição e conversões de LPs."},
    {id:"hotmart", nome:"Hotmart", tipo:"Vendas", desc:"Wainer Play, Formação em TCC, Raciocínio Clínico, Psicopatologia, extensões e combos."},
    {id:"woo", nome:"Site (WooCommerce)", tipo:"Vendas", desc:"Loja do wainerpsicologia.com.br: cursos de extensão, combos e eventos."},
    {id:"jotform", nome:"Jotform", tipo:"Formulários", desc:"Fichas de inscrição que viram dados no Pipedrive."},
    {id:"asaas", nome:"Asaas (Wainer e Psicorp)", tipo:"Cobrança", desc:"Cobranças e assinaturas no cartão; eventos atualizam os títulos do CORA."},
    {id:"pagarme", nome:"Pagar.me (Wainer e Psicorp)", tipo:"Cobrança", desc:"Pagamentos e estornos ligados aos títulos do CORA."},
    {id:"omie", nome:"Omie", tipo:"ERP financeiro", desc:"Caixa, contas a pagar e fechamento do mês; destino dos contratos na migração."},
    {id:"sophia", nome:"Sophia", tipo:"Gestão escolar / financeiro", desc:"Base de referência do financeiro e das movimentações de matrícula."},
    {id:"moodle", nome:"Moodle", tipo:"Ambiente de aulas", desc:"Cursos, coortes, documentação, engajamento e liberação de acesso."},
    {id:"zapsign", nome:"ZapSign", tipo:"Assinatura eletrônica", desc:"Documentos legais e aditivos gerados a partir do CORA."},
    {id:"meta", nome:"Meta (Ads, Instagram, WhatsApp)", tipo:"Mídia e redes", desc:"Campanhas, saldo das contas, artes, posts, stories e seguidores."},
    {id:"google", nome:"Google (Analytics, Ads, Gmail, Planilhas)", tipo:"Google", desc:"Acessos dos sites, planilha do script do Ads, e-mails do educacional e planilhas de vendas e entradas."},
    {id:"portal", nome:"CORA Wainer", tipo:"Painéis internos", desc:"Este CORA Wainer: lê o Supabase com login e permissões."}
  ],
  processos: [
    {id:"leads", nome:"Entrada de leads e comercial", itens:[
      {nome:"LEADS · BotConversa → Pipedrive", de:["botconversa"], para:["pipedrive"], quando:"Webhook (Central e Disparos)", status:"ativo", desc:"Cria ou atualiza pessoa e negócio por produto, mescla por telefone, reabre perdido e registra na planilha Entrada de bots.", wf:"UUVk68qPMLGVJCOa"},
      {nome:"LEADS · Ficha de inscrição do Cora Wainer → Pipedrive", de:["portal"], para:["pipedrive","supabase"], quando:"Na hora do envio (e fila a cada 15 min)", status:"ativo", desc:"Ficha pública inscricao/: grava no Supabase, acha a pessoa por CPF, e-mail ou celular e preenche todos os campos e a anotação. Substitui a ficha do Jotform.", wf:"19Rm4fV2HABYbQQE"},
      {nome:"LEADS · Jotform → Pipedrive (fichas)", de:["jotform","portal"], para:["pipedrive"], quando:"Webhook", status:"ativo", desc:"Recebe as fichas do Jotform e os formulários criados em Configurações › Formulários com envio ao Pipedrive. Não desligar."},
      {nome:"LEADS · Site WooCommerce → Pipedrive", de:["woo"], para:["pipedrive"], quando:"Webhook do pedido", status:"ativo", desc:"Vendas do site entram em VENDAS SITE; não aceita aluno novo sem CEP."},
      {nome:"LEADS · Formulário WhatsApp EAD → Pipedrive", de:["botconversa"], para:["pipedrive"], quando:"Resposta do flow", status:"ativo", desc:"Respostas do flow do WhatsApp atualizam a pessoa e o negócio aberto."},
      {nome:"DISTRIBUIÇÃO · Escolher consultora", de:["botconversa"], para:["pipedrive","supabase"], quando:"Webhook do bot", status:"ativo", desc:"Fila igualitária das Pós (Central e Disparos) e filas 1 para 1 dos demais produtos."},
      {nome:"DISTRIBUIÇÃO · Prazo de posse de Novos leads", de:["pipedrive"], para:["pipedrive","botconversa"], quando:"Agendado", status:"ativo", desc:"Redistribui quem passa de 24h em Novos leads (desligado nos fins de semana)."},
      {nome:"DISTRIBUIÇÃO · Reatribuir conversa quando muda a dona", de:["pipedrive"], para:["botconversa"], quando:"Webhook", status:"ativo", desc:"Troca de proprietário no Pipedrive muda o atribuído no BotConversa."},
      {nome:"DISTRIBUIÇÃO · Espelho do Pipedrive, pedidos do CORA Wainer e painel", de:["pipedrive","supabase"], para:["supabase"], quando:"A cada 2 min", status:"ativo", desc:"Gera os números da distribuição e aplica as alterações feitas no painel."},
      {nome:"PIPEDRIVE · Conferência de dados e ganho", de:["pipedrive"], para:["pipedrive"], quando:"Negócio movido para GANHO", status:"ativo", desc:"Confere CPF, CEP, campos obrigatórios, proprietário e negócios duplicados; dá o ganho ou deixa sinalizado com feedback. Desfaz ganho direto indevido (VENDAS SITE fora Robson/Marketing, quem não é o proprietário, valor zero sem Cortesia em qualquer funil).", wf:"AwB5gWFe34pteIfE"},
      {nome:"PIPEDRIVE · Funil antigo: bloquear ganho e levar reabertos ao Funil Novo", de:["pipedrive"], para:["pipedrive"], quando:"Negócio criado ou alterado", status:"ativo", desc:"Nada fica aberto nem ganha no funil ETAPAS DA VENDA COMERCIAL: vai para o Funil Novo; ganho lá é desfeito.", wf:"KdVCcFEkbd0KaS02"},
      {nome:"PIPEDRIVE · Conferência leve das vendas do site", de:["pipedrive"], para:["pipedrive"], quando:"Webhook", status:"ativo", desc:"Versão simplificada para as vendas que chegam pelo site."},
      {nome:"BOTCONVERSA · Finalizar conversa quando o negócio é perdido", de:["pipedrive"], para:["botconversa"], quando:"Negócio perdido", status:"ativo", desc:"Só finaliza quando todos os negócios da pessoa estão perdidos e a conversa é de uma consultora."},
      {nome:"BOTCONVERSA · Reconhecer cadastro (Central)", de:["botconversa","pipedrive","cora"], para:["botconversa"], quando:"Webhook", status:"ativo", desc:"Identifica no atendimento quem já é cliente ou aluno."},
      {nome:"BOTCONVERSA · Etiquetas: aplicar plano (lotes)", de:["supabase"], para:["botconversa"], quando:"Agendado", status:"ativo", desc:"Etiquetas de ganhos e perdidos por curso, conforme CORA e Pipedrive."},
      {nome:"WORKSHOP IDA E JOAN · inscrições e pagamentos", de:["woo","asaas"], para:["pipedrive"], quando:"Webhook e a cada 15 min", status:"ativo", desc:"Inscrição cria o negócio em Confirmar pagamento; pagamento no Asaas move para Entrada da venda do site."}
    ]},
    {id:"cora", nome:"Matrículas e CORA", itens:[
      {nome:"CORA · Ganhos do Pipedrive → matrículas", de:["pipedrive"], para:["cora"], quando:"Negócio ganho", status:"ativo", desc:"Cria aluno, matrícula e contrato a partir do ganho, com a central de erros registrando pendências. Não envia ganho duplicado (mesma pessoa e produto ganho há até 180 dias) nem com valor zero sem Cortesia.", wf:"dS3DNYjjwcbaUV76"},
      {nome:"HOTMART · Entradas (webhook, conciliação e histórico)", de:["hotmart"], para:["cora"], quando:"Webhook", status:"ativo", desc:"Compras e assinaturas viram matrículas e contratos com o status real (sem títulos)."},
      {nome:"SOPHIA · Movimentações de matrícula → CORA", de:["sophia"], para:["cora"], quando:"Agendado", status:"ativo", desc:"Cancelamentos, trancamentos e transferências feitos no Sophia atualizam o CORA. Não mexe nas matrículas com movimentação registrada no CORA Wainer enquanto o financeiro não atualiza o Sophia."},
      {nome:"CORA · Movimentações do CORA Wainer → CORA, Pipedrive e financeiro", de:["supabase"], para:["cora","pipedrive","supabase"], quando:"A cada 2 min", status:"ativo", desc:"Cancelamento, trancamento, transferência, retenção e regularização registrados na ficha do aluno: grava no CORA, atualiza o negócio no Pipedrive (perdido, Status da Matrícula, anotação, negócio novo do Acadêmico na transferência) e manda para o financeiro (e-mail e tarefa Atualizar no Sophia)."},
      {nome:"CORA · Movimentações da matrícula selecionada (AppSheet)", de:["cora"], para:["cora"], quando:"Botão no app", status:"desligado", desc:"Desligado em 21/12/2026: a regra cora_mov_aplicar do Cora Wainer aplica o status da movimentação na matrícula."},
      {nome:"CORA · Curso cortesia: matrículas no CORA", de:["google"], para:["cora","moodle"], quando:"Agendado", status:"ativo", desc:"Respostas do formulário viram matrícula, acesso no Moodle e e-mail, sem passar por pessoa."},
      {nome:"PORTAL · Planilha do CORA → Supabase", de:["cora"], para:["supabase"], quando:"A cada hora", status:"ativo", desc:"Cursos, turmas, alunos, matrículas, movimentações, cronogramas e documentação para o Painel Acadêmico."},
      {nome:"CENTRAL · Erros das automações", de:["n8n"], para:["supabase","cora"], quando:"Chamado pelos fluxos", status:"ativo", desc:"Registra pendências e erros; a linha pendente é atualizada quando resolvida."},
      {nome:"NOTIFICAÇÕES · avisos e e-mails do CORA", de:["cora"], para:["google"], quando:"Agendado", status:"ativo", desc:"Gera avisos de chamados, tarefas e aulas e envia os e-mails."},
      {nome:"CALENDÁRIO · Gerador universal de tarefas", de:["cora"], para:["cora"], quando:"Desligado em 21/12/2026", status:"desligado", desc:"Substituído pela função cora_cal_gerar_tarefas no Supabase (botão Distribuir tarefas do Calendário educacional no Cora Wainer)."}
    ]},
    {id:"fin", nome:"Financeiro e cobrança", itens:[
      {nome:"FINANCEIRO · Entrada de eventos Asaas e Pagar.me (fila)", de:["asaas","pagarme"], para:["supabase"], quando:"Webhook", status:"ativo", desc:"Cada evento de cobrança entra numa fila para não se perder."},
      {nome:"FINANCEIRO · Processar fila de títulos", de:["supabase"], para:["cora"], quando:"Agendado", status:"ativo", desc:"Atualiza títulos e contratos do CORA, criando os que faltam."},
      {nome:"FINANCEIRO · Estornos e chargebacks", de:["asaas","pagarme"], para:["cora"], quando:"Webhook", status:"ativo", desc:"Título passa a Estornado ou Chargeback, com registro em log."},
      {nome:"FINANCEIRO · Escopo do financeiro no app CORA", de:["cora"], para:["cora"], quando:"Diário", status:"ativo", desc:"Mantém o recorte que o app mostra para o financeiro."},
      {nome:"CAIXA · Omie → Caixa Wainer", de:["omie"], para:["n8n"], quando:"Agendado", status:"ativo", desc:"Saldos, contas a pagar e fechamento do mês para o painel do Caixa."},
      {nome:"Formulário Pipedrive → Asaas", de:["pipedrive"], para:["asaas"], quando:"Webhook", status:"ativo", desc:"Gera cobrança no Asaas a partir do formulário do negócio."},
      {nome:"CARTÃO · Pipedrive → Omie → Asaas", de:["pipedrive","omie"], para:["asaas","omie"], quando:"—", status:"preparo", desc:"Boleto e Pix pelo Omie.CASH e cartão pelo Asaas. Fluxos criados, aguardando decisão e regras do BPO."},
      {nome:"Migração dos contratos para o Omie", de:["cora"], para:["omie"], quando:"—", status:"preparo", desc:"Contratos das turmas em andamento, com forma de cobrança e gateway."},
      {nome:"CLÍNICA · Omie Wainer · OS e cobrança da sessão realizada", de:["supabase"], para:["omie"], quando:"A cada 5 min", status:"preparo", desc:"Sessão Realizada no CORA Wainer vira OS no Omie Wainer e é faturada; a cobrança sai pelo Omie.CASH. Reservado para a virada de 04/01/2027 (sessões a partir dessa data)."},
      {nome:"CLÍNICA · Omie Wainer · Link de pagamento (teste)", de:["supabase"], para:["omie"], quando:"A cada minuto", status:"ativo", desc:"Botão Link Omie (só Julia e Matheus): conta a receber e Pix no Omie.CASH."},
      {nome:"CLÍNICA · Omie Wainer · Baixas → recebimentos da Clínica", de:["omie"], para:["supabase"], quando:"A cada 30 min", status:"ativo", desc:"Títulos das OS e dos links pagos no Omie viram recebimento e repasse no Financeiro da Clínica."}
    ]},
    {id:"edu", nome:"Moodle e educacional", itens:[
      {nome:"MOODLE · Espelho de cursos e coortes → CORA", de:["moodle"], para:["supabase"], quando:"De hora em hora", status:"ativo", desc:"Cursos e coortes novos ou alterados (cora_cursos_moodle / cora_coortes_moodle). Desde 21/12/2026 grava no Supabase só as colunas que mudaram, preservando o vínculo coorte → curso/turma."},
      {nome:"PORTAL · Espelho reverso Cora Wainer → planilha do CORA", de:["supabase"], para:["cora"], quando:"A cada 5 min", status:"ativo", desc:"Durante a migração: leva para a planilha (para o AppSheet só consultar) as linhas alteradas nas tabelas que já viraram para o Cora Wainer (cora_dono), casando pelo ID. Desligar quando o AppSheet sair."},
      {nome:"MOODLE · Espelho do Moodle → CORA Wainer (Supabase)", de:["moodle"], para:["supabase","portal"], quando:"De hora em hora", status:"ativo", desc:"Cursos, coortes, membros e vínculos coorte → curso na área Educacional › Moodle."},
      {nome:"MOODLE · Pedidos do CORA Wainer → Moodle", de:["portal","supabase"], para:["moodle"], quando:"A cada minuto", status:"ativo", desc:"Cria e altera cursos e coortes e inclui ou tira pessoas das coortes, pedidos em Educacional › Moodle."},
      {nome:"MOODLE · Engajamento → CORA (diário)", de:["moodle"], para:["cora","supabase"], quando:"Diário", status:"ativo", desc:"Atividades feitas por aluno nas turmas em andamento."},
      {nome:"MOODLE · Documentação → CORA (diário)", de:["moodle"], para:["supabase","portal"], quando:"Diário", status:"ativo", desc:"Status da documentação (Aprovado / Necessita ajustes). Desde 21/12/2026 grava no Cora Wainer (documentacao_moodle); a planilha recebe cópia pelo espelho reverso."},
      {nome:"MOODLE · Vincular ID de alunos novos", de:["moodle"], para:["cora"], quando:"Diário", status:"ativo", desc:"Grava o IDMoodle de cada aluno no CORA."},
      {nome:"CORA · Progresso Moodle e contadores (a cada 2h)", de:["moodle","cora"], para:["cora"], quando:"A cada 2 horas", status:"ativo", desc:"Contadores de progresso por matrícula."},
      {nome:"E-MAILS · Boas-vindas, documentos e código do laboratório", de:["pipedrive"], para:["google","supabase"], quando:"Atividade concluída no projeto", status:"ativo", desc:"Modelos por curso na central de integrações; envios e erros no Supabase. Desde 21/12/2026 as vagas de código do Laboratório são lidas e marcadas no Cora Wainer (cora_codigos_laboratorio)."},
      {nome:"MOODLE · Liberar acesso: inserir aluno na coorte", de:["pipedrive"], para:["moodle"], quando:"Tarefa do projeto", status:"preparo", desc:"Ao concluir “Liberar acesso”, insere o aluno na coorte e registra no Pipedrive."},
      {nome:"CONTRATOS · Retorno de assinaturas (ZapSign → CORA)", de:["zapsign"], para:["cora","supabase"], quando:"Webhook", status:"ativo", desc:"Registra o documento assinado em Documentos Legais."},
      {nome:"CONTRATOS · Gerar documento legal (CORA → ZapSign)", de:["cora"], para:["zapsign"], quando:"Botão no CORA", status:"preparo", desc:"Começa pelo aditivo de alteração de vencimento."}
    ]},
    {id:"mkt", nome:"Marketing e relatórios", itens:[
      {nome:"RD · Espelho da base e verificação de duplicados", de:["rd"], para:["supabase"], quando:"Diário", status:"ativo", desc:"Um perfil por pessoa; e-mails extras em “E-mails alternativos”."},
      {nome:"RD · Conversões de LP sem duplicar", de:["rd"], para:["rd"], quando:"Webhook", status:"ativo", desc:"Unifica o perfil novo quando a pessoa já existe."},
      {nome:"RD · Telefone no padrão do BotConversa", de:["rd"], para:["rd"], quando:"Agendado", status:"ativo", desc:"Um telefone por pessoa, no mesmo formato do bot."},
      {nome:"PIPEDRIVE → RD · Leads das Pós e da FTCC", de:["pipedrive"], para:["rd"], quando:"Agendado", status:"ativo", desc:"Segmentações de abertos e perdidos por curso."},
      {nome:"CORA → RD · Alunos das Pós e Formações", de:["cora"], para:["rd"], quando:"Agendado", status:"ativo", desc:"Ganhos de cada curso na segmentação registrada na aba INTEGRAÇÕES."},
      {nome:"HOTMART → RD · Formação em TCC: carrinho e compra", de:["hotmart"], para:["rd"], quando:"Webhook", status:"ativo", desc:"Carrinho abandonado e compra para a nutrição."},
      {nome:"RELATÓRIOS · Meta Ads, artes e saldo das contas", de:["meta"], para:["n8n"], quando:"Diário", status:"ativo", desc:"Base do Painel de Marketing e do alerta de saldo."},
      {nome:"RELATÓRIOS · Instagram e redes sociais", de:["meta"], para:["n8n"], quando:"Diário", status:"ativo", desc:"Posts, stories e seguidores do @wainerpsicologia."},
      {nome:"RELATÓRIOS · Disparos e atendimento BotConversa", de:["botconversa"], para:["n8n"], quando:"Diário", status:"ativo", desc:"Respostas, falhas e atendimento por setor."},
      {nome:"RELATÓRIOS · E-mails RD Station", de:["rd"], para:["n8n"], quando:"Diário", status:"ativo", desc:"Resultados dos e-mails para a central."},
      {nome:"RELATÓRIOS · Histórico diário e painel de leads", de:["pipedrive"], para:["n8n"], quando:"Diário", status:"ativo", desc:"Leads por dia, produto e consultora."},
      {nome:"Central de Relatórios · Sites e vendas da planilha", de:["google"], para:["n8n"], quando:"Diário", status:"ativo", desc:"Google Analytics dos três sites e planilhas mensais de vendas."},
      {nome:"RELATÓRIOS · Alerta por e-mail: saldo Meta e leads", de:["n8n"], para:["google"], quando:"Diário", status:"ativo", desc:"Aviso para mkt@ quando o saldo ou a média de leads preocupa."},
      {nome:"RELATÓRIOS · Google Ads (planilha do script)", de:["google"], para:["n8n"], quando:"—", status:"desligado", desc:"Entra quando o script do Google Ads estiver ligado."},
      {nome:"PORTAL · Painel de Marketing → Supabase", de:["n8n"], para:["supabase","portal"], quando:"A cada 2 min", status:"ativo", desc:"Leva os dados do marketing para o CORA Wainer e devolve ao n8n as alterações da distribuição.", wf:"iRHk7PIgOQgVLk7I"}
    ]},
    {id:"legado", nome:"Integrações antigas (Pluga e manuais)", itens:[
      {nome:"Pluga · BotConversa → Pipedrive", de:["botconversa"], para:["pipedrive"], quando:"—", status:"desligado", desc:"Substituída pelo fluxo do n8n (duplicados e nomes trocados)."},
      {nome:"Pluga · WooCommerce → Pipedrive", de:["woo"], para:["pipedrive"], quando:"—", status:"desligado", desc:"Desativada em 27/11/2026."},
      {nome:"Pluga · Pipedrive → Omie (conta do Robson)", de:["pipedrive"], para:["omie"], quando:"—", status:"desligado", desc:"Desativada em 02/12/2026."},
      {nome:"Pluga · Ganhos → planilhas de vendas do mês", de:["pipedrive"], para:["google"], quando:"Negócio ganho", status:"ativo", desc:"Cada ganho entra na planilha Vendas <mês> <ano>, uma aba por produto/canal."},
      {nome:"Quantidade planejada dos disparos", de:["google"], para:["n8n"], quando:"Manual", status:"manual", desc:"Preenchida à mão na planilha de disparos; o resto é automático."}
    ]}
  ]
};
