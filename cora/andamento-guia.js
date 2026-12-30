/* Acompanhamento das solicitações › Como funciona: consulta de cada processo, com as mesmas etapas da linha do tempo.
   Aberta pelo botão "Como funciona cada processo" e pelo link dentro de cada solicitação (andGuiaDe escolhe o processo).
   Mudou uma automação, quem faz ou onde se corrige? Atualize aqui. Prazo e etapa desligada vêm do banco (cora_andamento.prazos). */
const AND_G = (() => {
  const e = (k, n, quem, faz, quando, confere, para) => ({k, n, quem, faz, quando, confere, para});
  const A = "Automático", F = "Financeiro", E = "Educacional", C = "Comercial";
  const ganho = e("venda", "Conferência e ganho", C + " + automático", "A consultora dá o ganho no Pipedrive. O Cora confere CPF, endereço com CEP, campos obrigatórios, responsável e negócio repetido.", "Na hora do ganho", "O negócio precisa estar como ganho. Valor zero só passa como Cortesia.", "Leia a anotação no negócio, corrija o que ela pede e dê o ganho de novo.");
  const cria = e("venda_central", "Venda vira matrícula", A, "Lê o ganho e procura o produto no Mapeamento para saber o curso e a turma.", "Logo depois do ganho", "Não cria de novo se já houver outro ganho do mesmo produto em 180 dias.", "Vira venda parada, na coluna do Comercial. Corrija no Pipedrive e clique em Reprocessar a venda.");
  const aluno = e("aluno", "Aluno no Cora", A, "Cria o cadastro do aluno, ou usa o que já existe.", "Junto com a matrícula", "Procura pelo CPF para não duplicar.", "O Educacional corrige o cadastro na ficha do aluno.");
  const matr = e("matricula", "Matrícula", A, "Cria a matrícula na turma certa, com o prazo de acesso do curso.", "Junto com o aluno", "Se o aluno já teve o curso, para e pede a decisão de uma pessoa.", "O Educacional cria, reativa ou renova a matrícula.");
  const contr = e("contrato", "Contrato financeiro", A, "Registra o valor e a forma de pagamento da compra.", "Junto com a matrícula", "Procura o contrato ligado à matrícula.", "O Financeiro confere em Contratos.");
  const moodle = e("moodle", "Acesso no Moodle", A, "Acha ou cria a conta do aluno e coloca no curso ou na coorte que está no Mapeamento.", "A cada 10 minutos, um aluno por vez", "O Moodle confirma a inscrição. Verificar confere de novo em até 2 minutos.", "O Educacional clica em Verificar. Se não resolver, inclui o aluno pelo Moodle e marca como feito.");
  const email = e("email", "E-mail de boas-vindas", A, "Envia o modelo do curso pelo Gmail do Educacional.", "Logo depois do acesso no Moodle", "Registra o envio. Verificar procura no Gmail do Educacional.", "O Educacional confere o endereço e usa Enviar e-mail de boas-vindas.");
  const bot = e("bot", "Etiqueta no BotConversa", A, "Coloca a etiqueta de ganho do curso no contato do aluno.", "A cada 5 minutos", "O Verificar procura a etiqueta no BotConversa.", "Confira se o curso tem etiqueta no Mapeamento e se o telefone do aluno está certo.");
  const rd = e("rd", "RD Station", A, "Registra a compra com a tag do curso, para o Marketing não oferecer o que o aluno já comprou.", "A cada 5 minutos", "Usa a resposta do RD Station ao registro.", "Confira se o curso tem tag no Mapeamento e se o e-mail do aluno está certo.");
  const assina = e("assinatura", "Contrato assinado", "Aluno + automático", "O contrato vai pelo ZapSign e o aluno assina.", "Quando o aluno assina", "O ZapSign avisa o Cora na hora da assinatura.", "O Financeiro confere o envio em Contratos e cobra a assinatura.");
  const omie = e("omie", "Cliente no Omie", A, "Cria o cliente no Omie, só se ele ainda não existir.", "A cada 10 minutos", "Procura pelo CPF no Omie.", "Corrija o CPF na ficha do aluno: o Cora tenta de novo sozinho.");
  const sophia = e("sophia", "Cadastro no Sophia", F, "O Financeiro cadastra o aluno no Sophia e marca Cadastrado.", "A tarefa chega em até 5 minutos", "É manual: vale a marcação de quem cadastrou.", "Cadastre no Sophia e marque aqui ou em Minha área.");
  const lab = e("lab", "Código do Laboratório (só Pós em TCC)", A, "Reserva um código livre e envia ao aluno o e-mail com o acesso ao Laboratório Wainer. Quem já tem código recebe o mesmo.", "Até 10 minutos depois do e-mail de boas-vindas", "Registra o envio e o código usado.", "Se acabaram os códigos, cadastre novos em Secretaria › Códigos do Laboratório: o Cora envia sozinho. Se o e-mail não saiu, corrija o endereço e envie em Secretaria › Modelos de e-mail.");
  const docs = e("docs_email", "Pedido de documentos (só Pós)", A, "Envia o e-mail que pede os documentos listados na sala de cada Pós (3 em TCC e Contextuais; 6 em Neurociências, Trauma e Processos), com o passo a passo e o link da sala de documentação da Pós no Moodle. Não vai para quem já enviou os documentos no Moodle. Só aparece na linha do tempo depois que sai.", "3 dias depois da entrada, entre 9h e 18h", "Registra o envio.", "Se o aluno não abre a sala, confira a coorte dele no Moodle. Se o e-mail não saiu, confira o endereço e envie em Secretaria › Modelos de e-mail.");
  const nota = e("", "Anotação no Pipedrive", A, "Escreve no negócio o acesso e o e-mail assim que saem. Quando todas as etapas terminam, anota o processo inteiro, com as datas.", "Até 15 minutos depois da última etapa", "Uma anotação final por negócio.", "Nada a fazer: o histórico completo também fica na ficha do aluno.");
  return {
    pos: {n: "Pós e formações", d: "Venda feita pela consultora no Pipedrive.", et: [ganho, cria, aluno, matr, contr, moodle, email, lab, docs, bot, rd, assina, omie, sophia, nota]},
    extensao: {n: "Extensões e combos", d: "Venda de curso de extensão ou combo no Pipedrive. Não passa pelo Omie nem pelo Sophia aqui. No combo, cada curso tem a sua matrícula.", et: [ganho, cria, aluno, matr, contr, moodle, email, bot, rd, nota]},
    site: {n: "Compra no site", d: "O aluno compra direto no site, sem consultora.", et: [e("venda", "Compra no site", A, "O pedido pago no site vira negócio ganho no funil de vendas do site, no Pipedrive.", "Na hora da compra", "Faz uma conferência mais simples dos dados.", "Procure o pedido no site e o negócio no Pipedrive."), Object.assign({}, cria, {quando: "Logo depois da compra"}), aluno, matr, contr, moodle, email, bot, rd, nota]},
    hotmart: {n: "Hotmart e Wainer Play", d: "Compra feita na Hotmart. O Wainer Play é acessado na própria Hotmart: não tem Moodle nem o nosso e-mail de boas-vindas.", et: [e("venda", "Compra na Hotmart", A, "A Hotmart avisa a compra, a renovação ou o cancelamento.", "Na hora da compra", "Usa o código da compra para não repetir.", "Confira a compra na Hotmart."), aluno, matr, contr, Object.assign({}, moodle, {n: "Acesso no Moodle, quando o curso tem sala", faz: "Só para cursos que ficam no Moodle. No Wainer Play esta etapa não aparece."}), bot, rd]},
    gratis: {n: "Cursos gratuitos", d: "Formulário, cortesia ou campanha.", et: [e("", "Formulário enviado", A, "O pedido vira negócio ganho no funil Cursos Cortesia do Pipedrive. A cortesia dada numa venda (campo Curso Cortesia, qualquer produto) faz o mesmo caminho.", "Na hora do envio", "Confere os dados do formulário.", "O Marketing confere em Cursos gratuitos › Inscritos."), aluno, matr, Object.assign({}, contr, {faz: "Registra o contrato já quitado, sem cobrança."}), Object.assign({}, moodle, {faz: "O próprio formulário libera o curso no Moodle.", quando: "No envio do formulário, ou em até 5 minutos", para: "O Educacional clica em Verificar."}), Object.assign({}, email, {quando: "Junto com o acesso"}), bot, rd]},
    mov: {n: "Movimentações", d: "Cancelamento, trancamento, transferência e outros pedidos de quem já é aluno.", et: [
      e("mov_registro", "Registrada", E, "A movimentação é registrada na ficha do aluno.", "Quando o aluno pede", "Fica com o nome de quem registrou.", "Registre pela ficha do aluno, em Movimentações."),
      e("mov_cora", "Matrícula atualizada", A, "Muda a situação da matrícula. Na transferência, cria a matrícula nova.", "Em até 2 minutos", "Compara a matrícula com o pedido.", "O Educacional abre os pedidos de movimentação e lê o erro."),
      e("mov_tarefa", "Aviso ao Financeiro", A, "Cria a tarefa e manda o e-mail para o Financeiro.", "Em até 2 minutos", "Registra a tarefa criada.", "O Financeiro confere em pedidos de movimentação."),
      e("mov_pipedrive", "Pipedrive", E, "O negócio é atualizado no Pipedrive com a nova situação. Hoje isso é feito à mão.", "Depois do registro", "Vale a marcação de quem atualizou.", "Atualize o negócio e marque como feito."),
      e("mov_moodle", "Acesso no Moodle retirado", E, "Só no cancelamento: o aluno sai do curso no Moodle.", "Depois do registro", "Verificar confere no Moodle em até 2 minutos.", "Retire o aluno do curso no Moodle e clique em Verificar."),
      e("mov_bot", "Etiqueta no BotConversa", A, "No cancelamento ou trancamento, troca a etiqueta de ganho pela de perdido.", "A cada 5 minutos", "Usa o registro do envio.", "Confira a etiqueta do curso no Mapeamento."),
      e("mov_rd", "RD Station", A, "No cancelamento ou trancamento, marca o contato como ex-aluno do curso.", "A cada 5 minutos", "Usa o registro do envio.", "Confira a tag do curso no Mapeamento."),
      e("mov_sophia", "Sophia atualizado", F, "O Financeiro lança a nova situação no Sophia e marca Lançado.", "Depois do aviso", "É manual: vale a marcação de quem lançou.", "Lance no Sophia e marque aqui.")]},
    turma: {n: "Turmas", d: "Turma nova ou que começa em breve. O prazo conta para trás, a partir da data de início.", et: [
      e("turma", "Turma criada", E, "A turma é cadastrada em Novos.", "Quando a turma é decidida", "Lê o cadastro da turma.", "Crie a turma em Novos."),
      e("turma_produto", "Produto à venda", E, "O produto é ligado à turma no Mapeamento. É isso que faz a venda virar matrícula sozinha.", "Antes de começar a vender", "Procura a linha ativa no Mapeamento.", "Preencha o Mapeamento."),
      e("turma_moodle", "Coorte no Moodle", E, "A turma ganha a coorte que libera o acesso dos alunos.", "Antes da primeira venda", "Procura a coorte ligada à turma.", "Crie ou ligue a coorte em Moodle › Coortes."),
      e("turma_cronograma", "Cronograma", E, "As disciplinas e os professores entram no cronograma.", "Antes do início", "Procura as disciplinas da turma.", "Preencha em Cronogramas."),
      e("turma_calendario", "Aulas no calendário", E, "As aulas entram no Calendário educacional.", "Antes do início", "Procura os eventos da turma.", "Importe os eventos no Calendário.")]}
  };
})();
/* processo de uma solicitação */
function andGuiaDe(i){
  if(i.tipo === "movimentacao") return "mov"; if(i.tipo === "turma") return "turma";
  const g = andGrupo(i), c = andCursos(i).map(x => (x.c || "") + " " + x.n).join(" ");
  if(g === "gratis") return "gratis";
  if(/hotmart/i.test(i.via || "") || /wainer play/i.test(c + " " + i.titulo)) return "hotmart";
  if(g === "site") return "site";
  return (i.etapas || []).some(e => e.k === "sophia" || e.k === "omie") || /p[oó]s|especializa|forma[cç]/i.test(c || i.titulo) ? "pos" : "extensao";
}
function andGuiaPrazo(k){
  const p = ((AND.dados || {}).prazos || {})[k]; if(!p || !p.h) return "";
  const t = p.h % 24 === 0 && p.h >= 48 ? p.h / 24 + " dias" : p.h + (p.h === 1 ? " hora" : " horas");
  return p.r === "antes" ? "até " + t + " antes do início" : t;
}
function andGuia(){
  const g = AND_G[AND.guia] || AND_G.pos, pz = (AND.dados || {}).prazos || {}, et = g.et.filter(x => !(x.k && pz[x.k] && pz[x.k].a === false));
  const cl = q => /^Auto/.test(q) ? "auto" : /Finan/.test(q) ? "financeiro" : /Comer/.test(q) ? "comercial" : /Educ/.test(q) ? "educacional" : "auto";
  const l = (t, v) => v ? '<div><dt>' + t + '</dt><dd>' + esc(v) + '</dd></div>' : '';
  return '<section class="and-guia" aria-label="Como funciona cada processo"><div class="and-guia-c"><div><h2>Como funciona cada processo</h2><p>As mesmas etapas da linha do tempo: o que acontece, quem faz, como é conferido e o que fazer se parar.</p></div><button type="button" class="btn" data-and-guia="">' + P.icon("seta") + 'Voltar para as solicitações</button></div>'
    + '<div class="and-abas" role="group" aria-label="Processo">' + Object.keys(AND_G).map(k => '<button type="button" data-and-guia="' + k + '" aria-pressed="' + (AND_G[k] === g) + '">' + esc(AND_G[k].n) + '</button>').join("") + '</div>'
    + '<p class="hint and-abas-d">' + esc(g.d) + '</p>'
    + (g === AND_G.mov || g === AND_G.turma ? '' : '<p class="and-guia-n"><b>Uma etapa não segura a outra.</b> Contrato assinado, Omie e Sophia não atrasam o acesso do aluno. Cada etapa ganha o seu ✓ quando termina. Só a venda parada espera: sem matrícula, não há o que liberar sozinho.</p>')
    + '<ol class="and-guia-l">' + et.map(x => '<li><h3>' + esc(x.n) + '</h3><span class="and-guia-q ' + cl(x.quem) + '">' + esc(x.quem) + '</span><p>' + esc(x.faz) + '</p><dl>' + l("Quando", x.quando) + l("Como é conferido", x.confere) + l("Prazo", andGuiaPrazo(x.k)) + l("Se parar", x.para) + '</dl></li>').join("") + '</ol></section>';
}
