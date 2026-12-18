/* Manual completo da Clínica (ilustrado), desenhado na página Manual e dúvidas da Clínica (ajuda/#clinica).
   Fonte única do manual da Clínica: ao mudar uma tela da Clínica (agenda.js, pacientes.js, financeiro.js,
   profissionais.js, cadastros.js, consultorio.js), atualize aqui os passos e as ilustrações.
   As ilustrações são telas desenhadas em HTML (classes mk-* em ajuda/index.html), com nomes fictícios.
   Blocos aceitos: p, ul, ol, tip, ok, alerta, quem, passos [[título, texto]], ilus (HTML) + leg [textos dos números], table. */
(function(){
"use strict";
const P = window.Portal; if(!P) return;
const ic = k => '<span class="mk-i">' + P.icon(k) + '</span>';
const N = n => '<i class="mk-n">' + n + '</i>';
const tela = (titulo, corpo, cls) => '<div class="mk-tela' + (cls ? " " + cls : "") + '"><div class="mk-bar"><i></i><i></i><i></i><span>' + titulo + '</span></div><div class="mk-c">' + corpo + '</div></div>';
const b = (t, cls) => '<span class="mk-b' + (cls ? " " + cls : "") + '">' + t + '</span>';
const st = (k, t) => '<span class="mk-s s-' + k + '">' + t + '</span>';
const inp = (t, cls) => '<span class="mk-in' + (cls ? " " + cls : "") + '">' + t + '</span>';
const campo = (rot, val, cls) => '<label class="mk-f' + (cls ? " " + cls : "") + '"><small>' + rot + '</small>' + inp(val) + '</label>';
const sec = (t, corpo) => '<div class="mk-sec"><b>' + t + '</b>' + corpo + '</div>';
const fluxo = l => '<div class="mk-flow">' + l.map(([t, d, cor]) => '<div class="mk-fi" style="--fc:' + (cor || "var(--dado-1)") + '"><b>' + t + '</b>' + (d ? '<small>' + d + '</small>' : '') + '</div>').join("") + '</div>';

/* ---------- ilustrações ---------- */
const MENU = tela("CORA Wainer · Clínica",
  '<div class="mk-dupla"><div class="mk-side">'
  + '<div class="mk-vis"><span>Psicólogo</span><span class="on">Equipe</span></div>' + N(1)
  + '<div class="mk-grp">Agenda</div><div class="mk-it on">' + ic("cal") + 'Agenda da clínica</div>'
  + '<div class="mk-grp">Atendimento</div><div class="mk-it">' + ic("user") + 'Pacientes</div><div class="mk-it">' + ic("financeiro") + 'Financeiro da clínica</div>'
  + '<div class="mk-grp">Configuração</div><div class="mk-it">' + ic("config") + 'Cadastros e configurações</div>'
  + '<div class="mk-it">' + ic("busca") + 'Pesquisar e exportar</div><div class="mk-grp">Ajuda</div><div class="mk-it">' + ic("book") + 'Manual e dúvidas</div></div>'
  + '<div class="mk-main"><div class="mk-row mk-topo">' + inp(ic("busca") + " Buscar (Ctrl K)", "larga") + N(2) + '<span class="mk-ico">' + ic("bell") + '</span><span class="mk-ico">' + ic("chat") + '</span>' + N(3) + '</div>'
  + '<p class="mk-crumb">Início › Clínica › Agenda da clínica</p><div class="mk-ph"></div><div class="mk-ph curta"></div><div class="mk-ph"></div></div></div>');

const AGENDA = (() => {
  const col = (nome, evs, extra) => '<div class="mk-col"><div class="mk-ct">' + nome + '</div><div class="mk-cbo">' + (extra || "") + evs.map(([top, h, cls, t, s]) => '<div class="mk-ev ' + cls + '" style="top:' + top + 'px;height:' + h + 'px"><b>' + t + '</b><small>' + s + '</small></div>').join("") + '</div></div>';
  return tela("Agenda da clínica",
    '<div class="mk-row mk-tb"><span class="mk-seg"><span class="on">' + ic("cal") + 'Dia</span><span>Semana</span><span>Lista e lote</span><span>Sem registro <em>2</em></span></span>' + N(1)
    + '<span class="mk-row">' + b("‹") + b("Hoje") + b("›") + '<b class="mk-dt">Quinta, 18/12/2026 ' + ic("cal") + '</b>' + N(2) + '</span>'
    + '<span class="mk-dir">' + b("+ Marcar sessão", "p") + N(3) + '</span></div>'
    + '<div class="mk-row mk-chips">' + b("Todos os ativos", "on") + b("Ana Ribeiro <em>3</em>") + b("Bruno Costa <em>2</em>") + b("🔒 Carla Dias") + N(4) + '</div>'
    + '<p class="mk-res"><b>5</b> sessões · <b>1</b> confirmada · <b>2</b> a confirmar · <b>1</b> realizada</p>'
    + '<div class="mk-ag"><div class="mk-hcol"><span style="top:30px">08:00</span><span style="top:90px">09:00</span><span style="top:150px">10:00</span><span style="top:210px">11:00</span></div>'
    + col("Ana Ribeiro", [[32, 52, "s-re", "Mariana S.", "08:00 · Sala 2"], [92, 52, "s-co", "Pedro A.", "09:00 · Sala 2"], [152, 52, "s-pe", "Júlia M.", "10:00 · online"]], '<div class="mk-disp" style="top:30px;height:220px"></div>')
    + col("Bruno Costa", [[92, 52, "s-ag", "Lucas T.", "09:00 · Sala 1"], [182, 52, "s-fs", "Rita P.", "10:30 · Sala 1"]], '<div class="mk-disp" style="top:60px;height:190px"></div><div class="mk-goo" style="top:32px;height:26px">ocupado no Google</div>')
    + col("Carla Dias", [], '<div class="mk-bloq" style="top:30px;height:220px"><span>Férias</span></div>')
    + '<span class="mk-n mk-abs" style="left:26%;top:228px">5</span><span class="mk-n mk-abs" style="left:24%;top:118px">6</span></div>', "mk-largo");
})();

const LEGENDA = '<div class="mk-legst">'
  + [["ag", "🕒 Agendada", "Marcada, ainda sem confirmação."], ["pe", "✈ Confirmação pedida", "A mensagem do WhatsApp já foi enviada."], ["co", "✔ Confirmada", "O paciente respondeu que vem."],
    ["re", "✅ Realizada", "A sessão aconteceu. Vai para a cobrança."], ["fs", "✖ Falta sem aviso", "Não veio e não avisou. Também é cobrada."], ["fj", "! Falta justificada", "Não veio, mas avisou. Não é cobrada."], ["de", "Desmarcada", "Cancelada. Some da grade e fica no histórico."]]
    .map(([k, t, d]) => '<div>' + st(k, t) + '<small>' + d + '</small></div>').join("")
  + '<div><span class="mk-disp-l"></span><small><b>Fundo branco:</b> horário em que o profissional atende.</small></div><div><span class="mk-bloq-l"></span><small><b>Listrado:</b> horário fechado (férias, folga, feriado).</small></div><div><span class="mk-goo-l"></span><small><b>Cinza:</b> ocupado na Google Agenda do psicólogo.</small></div></div>';

const FORM_SESSAO = tela("Marcar sessão",
  '<p class="mk-h">' + ic("cal") + ' Marcar sessão</p>'
  + sec(ic("user") + "Paciente e profissional " + N(1), '<div class="mk-g2">' + campo("Paciente", "Mari|") + campo("Profissional", "Ana Ribeiro ▾") + '</div><div class="mk-drop"><div class="on"><b>Mariana Souza</b><small>(51) 99999-0000 · P0123</small></div><div><b>Mariana Lopes</b><small>Inativo · P0456</small></div></div>')
  + sec(ic("heart") + "Serviço " + N(2), '<div class="mk-row">' + b("Consulta psicologia<small>50 min · R$ 180,00 do paciente</small>", "on") + b("Avaliação<small>60 min</small>") + b("Orientação de pais<small>50 min</small>") + '</div>')
  + sec(ic("clock") + "Dia e horário " + N(3), '<div class="mk-row">' + inp("22/12/2026") + b("Hoje") + b("Amanhã") + b("+1 semana") + '</div><small class="mk-sub">Horários livres do profissional</small><div class="mk-row"><small class="mk-turno">Manhã</small>' + b("08:00") + b("09:00", "on") + b("10:30") + '<small class="mk-turno">Tarde</small>' + b("14:00") + b("15:00") + '</div><div class="mk-row">' + campo("Início", "09:00") + '<span class="mk-row"><small class="mk-sub">Duração</small>' + b("30") + b("45") + b("50 min", "on") + b("60") + b("90") + '</span></div>')
  + sec(ic("home") + "Atendimento " + N(4), '<div class="mk-row">' + b("Presencial", "on") + b("Online") + '<small class="mk-sub">Sala</small>' + b("Sem sala") + b("Sala 1") + b("Sala 2", "on") + '</div>')
  + sec(ic("wallet") + "Valor e repetição " + N(5), '<div class="mk-g2">' + campo("Valor (R$)", "automático") + campo("Observação para a recepção", "") + '</div><small class="mk-ok">Automático: R$ 180,00</small><div class="mk-row mk-rep"><span class="mk-cb on"></span>Repetir toda semana até ' + inp("16/03/2027") + '<b>13 sessões</b>' + N(6) + '</div>')
  + '<div class="mk-rod"><span class="mk-row"><b>Mariana Souza</b><small>seg 22/12 · 09:00–09:50 · Sala 2</small></span><span class="mk-row">' + b("✔ Marcar sessão", "p") + b("Cancelar", "g") + N(7) + '</span></div>', "mk-gaveta");

const FICHA_SESSAO = tela("Sessão",
  '<div class="mk-row mk-scab"><span class="mk-dia"><b>22</b><small>Dez</small></span><span><b class="mk-nome">Mariana Souza</b><br>' + st("ag", "🕒 Agendado") + '</span></div>'
  + '<div class="mk-g2 mk-info"><div>' + ic("clock") + '<span><small>Quando</small>Segunda, 22/12/2026 · 09:00–09:50</span></div><div>' + ic("user") + '<span><small>Profissional</small>Ana Ribeiro</span></div><div>' + ic("heart") + '<span><small>Serviço</small>Consulta psicologia</span></div><div>' + ic("wallet") + '<span><small>Valor</small>R$ 180,00</span></div></div>'
  + sec("💬 Confirmação pelo WhatsApp " + N(1), '<div class="mk-txt">Olá, Mariana! Tudo bem? Aqui é da Clínica Wainer. Passando para confirmar a sua sessão com Ana Ribeiro na segunda, 22/12, às 09:00 (presencial, Sala 2)…</div><div class="mk-row">' + b("💬 Enviar ao paciente", "z") + N(2) + b("✔ Paciente confirmou", "co") + N(3) + '</div>')
  + '<p class="mk-sub2">O que aconteceu ' + N(4) + '</p><div class="mk-row">' + b("✔ Confirmada", "co") + b("✅ Realizada", "re") + b("✖ Falta sem aviso", "fs") + b("! Falta justificada", "fj") + b("Desmarcar") + '</div>'
  + '<div class="mk-row mk-acoes">' + b("✎ Editar ou remarcar") + N(5) + b("+ Marcar outra") + b("Abrir paciente") + b("Excluir", "mau") + '</div>', "mk-gaveta");

const ZAP = '<div class="mk-zap"><div class="mk-cel"><div class="mk-celtop">Clínica Wainer → Mariana</div><div class="mk-bal">Olá, Mariana! Tudo bem? Aqui é da Clínica Wainer.\n\nPassando para confirmar a sua sessão com Ana Ribeiro na segunda, 22/12, às 09:00 (presencial, Sala 2).\n\nVocê confirma? É só responder esta mensagem.</div><div class="mk-bal r">Confirmo, obrigada! 😊</div></div>'
  + '<div class="mk-flowv">' + fluxo([["🕒 Agendada", "você marcou", "var(--texto-suave)"], ["✈ Pedida", "clicou em Enviar", "var(--atencao)"], ["✔ Confirmada", "clicou em Paciente confirmou", "var(--marca)"]]) + '</div></div>';

const LOTE = tela("Agenda da clínica · Lista e lote",
  '<div class="mk-row">' + campo("De", "15/12/2026") + campo("Até", "21/12/2026") + campo("Profissional", "Todos ▾") + campo("Situação", "Todas ▾") + '</div>'
  + '<div class="mk-row mk-lote"><b>2 selecionada(s)</b>' + b("✅ Realizadas", "re") + N(2) + b("✖ Falta sem aviso", "fs") + b("! Falta justificada", "fj") + b("Desmarcar") + b("Voltar para agendada") + '</div>'
  + '<table class="mk-t"><tr><th><span class="mk-cb"></span></th><th>Data</th><th>Paciente</th><th>Profissional</th><th>Situação</th><th>Confirmação</th></tr>'
  + '<tr class="sel"><td><span class="mk-cb on"></span>' + N(1) + '</td><td>Seg 15/12<br><small>08:00</small></td><td><b>Mariana Souza</b></td><td>Ana R.</td><td>' + st("co", "Confirmado") + '</td><td>✔ confirmada</td></tr>'
  + '<tr class="sel"><td><span class="mk-cb on"></span></td><td>Seg 15/12<br><small>09:00</small></td><td><b>Pedro Alves</b></td><td>Ana R.</td><td>' + st("ag", "Agendado") + '</td><td>' + b("💬 Pedir", "z mini") + '</td></tr>'
  + '<tr><td><span class="mk-cb"></span></td><td>Ter 16/12<br><small>10:00</small></td><td><b>Lucas Teixeira</b></td><td>Bruno C.</td><td>' + st("ag", "Agendado") + '</td><td>' + b("💬 Pedir", "z mini") + '</td></tr></table>', "mk-largo");

const PACIENTES = tela("Pacientes",
  '<div class="mk-row mk-tb"><b class="mk-h0">Pacientes</b><span class="mk-dir">' + b("+ Cadastrar paciente", "p") + N(1) + '</span></div>'
  + '<div class="mk-row">' + inp(ic("busca") + " Nome, CPF ou telefone", "larga") + N(2) + b("Ativos", "on") + b("Com conta em aberto") + b("Inativos") + b("Todos") + '</div>'
  + '<div class="mk-formbox"><div class="mk-row"><b>Formulário de cadastro</b><small>Link para o paciente preencher: cora.wainerpsicologia.com.br/clinica/cadastro/</small>' + b("Copiar link") + N(3) + '</div>'
  + '<table class="mk-t"><tr><th>Recebido</th><th>Nome enviado</th><th>O que aconteceu</th><th></th></tr><tr><td>17/12/2026</td><td><b>Joana Prado</b></td><td><span class="mk-pill v">Paciente novo cadastrado</span></td><td>' + b("Abrir paciente", "mini") + b("Conferido", "mini") + N(4) + '</td></tr></table></div>'
  + '<table class="mk-t"><tr><th>Paciente</th><th>Contato</th><th>Psicólogo de referência</th><th>Cobrança</th><th>Situação</th></tr><tr><td><b>Mariana Souza</b><br><small>P0123</small></td><td>(51) 99999-0000</td><td>Ana Ribeiro</td><td>Por sessão</td><td><span class="mk-pill v">Ativo</span></td></tr><tr><td><b>Pedro Alves</b><br><small>P0124</small></td><td>(51) 98888-0000</td><td>Ana Ribeiro</td><td>Mensal</td><td><span class="mk-pill v">Ativo</span></td></tr></table>', "mk-largo");

const FICHA_PAC = tela("Paciente · Cadastro",
  '<div class="mk-row mk-scab"><span class="mk-av">MS</span><span><b class="mk-nome">Mariana Souza</b><br><small>P0123 · Ativo</small></span></div>'
  + '<div class="mk-seg mk-abas"><span class="on">Cadastro</span><span>Valores por serviço</span><span>Sessões</span><span>Contas e cobrança</span></div>' + N(1)
  + sec(ic("user") + "Identificação e endereço " + N(2), '<div class="mk-g3">' + campo("Nome completo", "Mariana Souza", "larga") + campo("CPF", "123.456.789-09") + campo("Nascimento", "14/05/1990") + campo("CEP", "90000-000") + campo("Rua, número, complemento e bairro", "Rua das Flores, 100", "larga") + '</div>')
  + sec(ic("bell") + "Contato " + N(3), '<div class="mk-g3">' + campo("WhatsApp", "(51) 99999-0000") + campo("Telefone", "") + campo("E-mail", "mariana@email.com") + '</div>')
  + '<div class="mk-sec mk-fechado"><b>' + ic("heart") + 'Atendimento, cobrança e observações ▸ ' + N(4) + '</b><small>Psicólogo de referência, forma de cobrança, nota fiscal, código do Omie</small></div>'
  + '<div class="mk-rod"><span></span><span class="mk-row">' + b("Salvar", "p") + N(5) + b("Cancelar", "g") + '</span></div>', "mk-gaveta");

const VALORES = tela("Paciente · Valores por serviço",
  '<div class="mk-seg mk-abas"><span>Cadastro</span><span class="on">Valores por serviço</span><span>Sessões</span><span>Contas e cobrança</span></div>'
  + '<div class="mk-row mk-tb"><b>Valores ativos</b><span class="mk-dir">' + b("+ Valor por serviço", "p") + N(1) + '</span></div>'
  + '<table class="mk-t"><tr><th>Serviço</th><th>Valor</th><th>Desde</th><th></th></tr><tr><td><b>Consulta psicologia</b></td><td><b>R$ 180,00</b></td><td>01/12/2026</td><td>' + b("Mudar valor", "mini") + N(3) + b("Desativar", "mini") + '</td></tr></table>'
  + '<div class="mk-mini-form"><p class="mk-h">Novo valor por serviço ' + N(2) + '</p><div class="mk-g3">' + campo("Serviço", "Consulta psicologia ▾") + campo("Valor da sessão (R$)", "180,00") + campo("Vale a partir de", "01/12/2026") + '</div><div class="mk-row">' + b("Salvar", "p") + b("Cancelar", "g") + '</div></div>'
  + '<p class="mk-sub2">Histórico</p><table class="mk-t apagado"><tr><td>Consulta psicologia</td><td>R$ 160,00</td><td>01/03/2026 a 30/11/2026</td></tr></table>');

const PRECO = '<div class="mk-arvore"><div class="mk-q">Você escolheu o paciente e o serviço na hora de marcar</div><div class="mk-seta">↓</div>'
  + '<div class="mk-q">O paciente tem um <b>valor ativo</b> para esse serviço? <small>(Pacientes › ficha › Valores por serviço)</small></div>'
  + '<div class="mk-ram"><div><span class="mk-sim">SIM</span><div class="mk-r ok">Usa o valor do paciente<br><b>ex.: R$ 180,00</b></div></div><div><span class="mk-nao">NÃO</span><div class="mk-q">O serviço tem <b>valor padrão</b>? <small>(Cadastros › Serviços)</small></div>'
  + '<div class="mk-ram"><div><span class="mk-sim">SIM</span><div class="mk-r ok">Usa o valor padrão do serviço</div></div><div><span class="mk-nao">NÃO</span><div class="mk-r at">O campo fica vazio: digite o valor</div></div></div></div></div>'
  + '<p class="mk-nota">Em qualquer caso, quem marca pode digitar outro valor no campo <b>Valor (R$)</b> só para aquela sessão.</p></div>';

const SERVICOS = tela("Cadastros e configurações · Serviços",
  '<div class="mk-row mk-tb"><b class="mk-h0">Serviços</b><span class="mk-dir">' + b("+ Cadastrar", "p") + N(1) + '</span></div>'
  + '<table class="mk-t"><tr><th>Serviço</th><th>Categoria</th><th>Duração</th><th>Valor padrão</th><th>Situação</th></tr><tr><td><b>Consulta psicologia</b></td><td>Psicoterapia</td><td>50 min</td><td>R$ 200,00</td><td>Ativo</td></tr><tr><td><b>Avaliação neuropsicológica</b></td><td>Avaliação</td><td>60 min</td><td>R$ 250,00</td><td>Ativo</td></tr></table>'
  + '<div class="mk-mini-form"><p class="mk-h">Cadastrar · Serviços ' + N(2) + '</p><div class="mk-g3">' + campo("Nome", "Orientação de pais", "larga") + campo("Categoria", "Psicoterapia") + campo("Duração (min)", "50") + campo("Valor padrão (R$)", "200,00") + campo("Permite online", "Sim ▾") + campo("Permite presencial", "Sim ▾") + campo("Exige sala", "Não ▾") + campo("Situação", "Ativo ▾") + '</div><div class="mk-row">' + b("Salvar", "p") + N(3) + b("Cancelar", "g") + '</div></div>');

const PROFISSIONAL = tela("Perfil do profissional",
  '<div class="mk-row mk-scab"><span class="mk-av">AR</span><span><b class="mk-nome">Ana Ribeiro</b><br><small>Psicóloga · CRP 07/00000 · Ativo</small></span></div>'
  + '<div class="mk-seg mk-abas"><span>Dados</span><span class="on">Horários de atendimento</span><span>Horários fechados</span><span>Repasse</span></div>' + N(1)
  + '<table class="mk-t"><tr><th>Dia</th><th>Horário</th><th>Atendimento</th><th>Sala</th></tr><tr><td>Segunda</td><td>08:00–12:00</td><td>Presencial</td><td>Sala 2</td></tr><tr><td>Quarta</td><td>14:00–19:00</td><td>Presencial e online</td><td>—</td></tr></table>'
  + '<div class="mk-mini-form"><p class="mk-h">+ Adicionar horário ' + N(2) + '</p><div class="mk-row">' + b("Seg") + b("Ter", "on") + b("Qua") + b("Qui", "on") + b("Sex") + b("Seg a sex") + '</div><div class="mk-g3">' + campo("Das", "08:00") + campo("Até", "12:00") + campo("Atendimento", "Presencial ▾") + campo("Sala preferencial", "Sala 2 ▾") + '</div><div class="mk-row">' + b("Adicionar", "p") + N(3) + '</div></div>');

const CONFIG = tela("Cadastros e configurações · Cobrança e agenda",
  '<div class="mk-g2">' + campo("Chave Pix", "financeiro@wainer… (CNPJ)") + N(1) + campo("Vencimento do mensal (dia do mês seguinte)", "10") + N(2)
  + campo("Agenda começa às", "07:00") + campo("Agenda termina às", "21:00") + N(3) + campo("Duração padrão da sessão (min)", "50") + campo("Contatos do financeiro", "(51) 3333-0000") + '</div>'
  + '<label class="mk-f larga"><small>Mensagem de confirmação da sessão (WhatsApp) ' + N(4) + '</small><span class="mk-txt">Olá, [NOME]! Tudo bem? Aqui é da Clínica Wainer. Passando para confirmar a sessão de [PACIENTE] com [PROFISSIONAL] [QUANDO], às [HORA] ([LOCAL])…</span></label>'
  + '<label class="mk-f larga"><small>Mensagem de cobrança ' + N(5) + '</small><span class="mk-txt">Olá, [NOME]! Consta em aberto [VALOR], referente [REFERÊNCIA]. Pix: [PIX].</span></label><div class="mk-row">' + b("Salvar", "p") + '</div>');

const COBRANCAS = tela("Financeiro da clínica · Cobranças",
  '<div class="mk-kpis"><div><b>14</b><small>Contas na lista</small></div><div class="at"><b>R$ 2.340,00</b><small>Saldo</small></div><div class="mau"><b>R$ 540,00</b><small>Atrasado · 3 contas</small></div></div>'
  + '<div class="mk-row">' + inp(ic("busca") + " Buscar paciente") + b("Abertos e atrasados", "on") + b("Só atrasados") + b("Recebidos") + b("Todos") + N(1) + '</div>'
  + '<table class="mk-t"><tr><th>Paciente</th><th>Referência</th><th>Vencimento</th><th>Saldo</th><th>Situação</th><th></th></tr>'
  + '<tr><td><b>Mariana Souza</b></td><td>Sessão 15/12</td><td>15/12/2026</td><td><b>R$ 180,00</b></td><td><span class="mk-pill r">Atrasado</span></td><td>' + b("Receber", "p mini") + N(2) + b("WhatsApp", "mini") + N(3) + '</td></tr>'
  + '<tr><td><b>Pedro Alves</b></td><td>Mensal · dezembro</td><td>10/01/2027</td><td><b>R$ 720,00</b></td><td><span class="mk-pill">Em aberto</span></td><td>' + b("Receber", "p mini") + b("WhatsApp", "mini") + '</td></tr></table>', "mk-largo");

const RECEBER = tela("Registrar recebimento",
  '<p class="mk-h">Registrar recebimento</p><p class="mk-sub">Mariana Souza · Sessão 15/12 · saldo R$ 180,00</p><div class="mk-g2">'
  + campo("Valor recebido (R$)", "180,00") + N(1) + campo("Recebido em", "18/12/2026") + campo("Forma", "Pix ▾") + N(2) + campo("Observação", "comprovante no WhatsApp") + '</div><div class="mk-row">' + b("Confirmar recebimento", "p") + N(3) + b("Cancelar", "g") + '</div>', "mk-gaveta");

const FATURAMENTO = tela("Financeiro da clínica · Faturamento (nota fiscal)",
  '<div class="mk-row mk-tb"><b class="mk-h0">Faturamento mensal</b><span class="mk-dir">' + b("‹") + b("Novembro de 2026") + b("›") + N(1) + '</span></div>'
  + '<div class="mk-row">' + b("Gerar / atualizar Novembro de 2026", "p") + N(2) + b("Fechar os abertos") + N(4) + b("Baixar planilha (CSV)", "g") + '</div>'
  + '<table class="mk-t"><tr><th>Paciente</th><th>Sessões</th><th>Valor</th><th>Situação</th><th>Nota fiscal</th><th>Cliente Omie</th></tr>'
  + '<tr><td><b>Mariana Souza</b><br><small>CPF 123.456.789-09</small></td><td>4</td><td><b>R$ 720,00</b></td><td>' + inp("Aberto ▾") + '</td><td>' + inp("nº") + inp("data") + N(5) + '</td><td>' + inp("4821…") + N(3) + '</td></tr>'
  + '<tr><td><b>Pedro Alves</b><br><small>CPF 987.654.321-00</small></td><td>3</td><td><b>R$ 540,00</b></td><td>' + inp("Faturado ▾") + '</td><td>' + inp("1532") + inp("05/12") + '</td><td>' + inp("4822…") + '</td></tr></table>', "mk-largo");

const REPASSE = tela("Financeiro da clínica · Repasse dos psicólogos",
  '<div class="mk-row">' + b("‹") + b("Dezembro de 2026") + b("›") + '<span class="mk-seg"><span class="on">1ª quinzena</span><span>2ª quinzena</span><span>Mês inteiro</span></span>' + N(1) + inp("Pela data do pagamento ▾") + N(2) + '</div>'
  + '<div class="mk-kpis"><div><b>R$ 6.300,00</b><small>Recebido no período</small></div><div><b>R$ 3.780,00</b><small>Repasse a fechar</small></div><div><b>R$ 2.520,00</b><small>Fica com a Wainer</small></div></div>'
  + '<table class="mk-t"><tr><th>Profissional</th><th>Sessões pagas</th><th>Recebido</th><th>Repasse</th><th>Sem regra</th><th></th></tr>'
  + '<tr><td><b>Ana Ribeiro</b></td><td>20</td><td>R$ 3.600,00</td><td><b>R$ 2.160,00</b></td><td>—</td><td>' + b("Ver sessões", "mini") + b("Fechar", "p mini") + N(3) + '</td></tr></table>'
  + '<p class="mk-sub2">Repasses fechados</p><table class="mk-t"><tr><td><b>Bruno Costa</b></td><td>01/11 a 15/11</td><td><b>R$ 1.620,00</b></td><td><span class="mk-pill a">Fechado</span></td><td>' + b("Marcar pago", "p mini") + N(4) + '</td></tr></table>', "mk-largo");

const MEU_DIA = tela("Clínica · Meu dia (visão Psicólogo)",
  '<div class="mk-row mk-tb"><b class="mk-h0">Olá, Ana</b><span class="mk-dir">' + inp("Ver como: Ana Ribeiro ▾") + '</span></div>'
  + '<div class="mk-g2"><div class="mk-card"><b>' + ic("cal") + ' Hoje ' + N(1) + '</b><div class="mk-li">' + st("co", "09:00") + ' Pedro A. · Sala 2</div><div class="mk-li">' + st("pe", "10:00") + ' Júlia M. · online</div><div class="mk-li">' + st("ag", "14:00") + ' Lucas T. · Sala 2</div></div>'
  + '<div class="mk-card"><b>' + ic("clock") + ' Novos pacientes ' + N(2) + '</b><span class="mk-pill v">Aceitando novos pacientes</span><small>2 vagas por semana · agenda aberta até 31/01/2027</small></div>'
  + '<div class="mk-card"><b>' + ic("google") + ' Google Agenda ' + N(3) + '</b><span class="mk-pill v">Conectada</span><small>atualizada há 5 min</small></div>'
  + '<div class="mk-card"><b>' + ic("wallet") + ' Meus repasses ' + N(4) + '</b><small>A receber no próximo fechamento</small><b class="mk-grande">R$ 1.440,00</b></div></div>');

const VAGAS = tela("Clínica · Horários e vagas",
  '<p class="mk-h">' + ic("clock") + ' Novos pacientes ' + N(1) + '</p><div class="mk-g3 mk-op">'
  + '<div class="on v"><b>🟢 Aceitando</b><small>A recepção pode marcar pacientes novos.</small></div><div class="a"><b>⏳ Só lista de espera</b><small>A recepção vê o aviso ⏳ ao marcar.</small></div><div class="r"><b>🔒 Fechada para novos</b><small>A recepção vê o aviso 🔒 ao marcar.</small></div></div>'
  + '<div class="mk-g3">' + campo("Vagas por semana para novos", "2") + campo("Agenda aberta até", "31/01/2027") + campo("Público que atende", "Adultos e adolescentes") + campo("Recado para a recepção", "Prefiro novos à tarde", "larga") + '</div>' + N(2)
  + '<div class="mk-row">' + b("Editar meus horários") + N(3) + b("Ver e reabrir horários fechados") + N(4) + '</div>');

const GOOGLE = tela("Clínica · Google Agenda (visão Psicólogo)",
  '<div class="mk-g2"><div class="mk-card"><b>' + ic("google") + ' Conexão</b><div class="mk-gcon"><span><b>Não conectada</b><small>ana.ribeiro@wainerpsicologia.com.br</small></span>' + b("Conectar minha Google Agenda", "p") + N(2) + '</div>'
  + campo("Conta do Google", "deixe em branco para usar o e-mail do cadastro", "larga") + N(1) + '</div>'
  + '<div class="mk-card"><b>👁 O que fazer com ela ' + N(3) + '</b>'
  + '<div class="mk-sw on"><i></i><span><b>Mostrar meus compromissos do Google na minha agenda</b><small>Aparecem em cinza, com o título. Só você vê.</small></span></div>'
  + '<div class="mk-sw on"><i></i><span><b>Avisar a recepção quando estou ocupado no Google</b><small>A recepção vê só “ocupado no Google”.</small></span></div>'
  + '<div class="mk-sw"><i></i><span><b>Enviar minhas sessões para o Google Agenda</b><small>Cada sessão vira um evento particular no seu Google.</small></span></div></div></div>'
  + '<p class="mk-nota">🔒 A ligação é feita pela conta Google da Wainer: ninguém precisa digitar senha.</p>');

const JORNADA = fluxo([
  ["1 · Cadastro", "o paciente preenche o formulário ou a recepção cadastra", "var(--dado-3)"],
  ["2 · Preço", "valor da sessão do paciente, por serviço", "var(--dado-2)"],
  ["3 · Marcar", "na Agenda da clínica", "var(--dado-1)"],
  ["4 · Confirmar", "pelo WhatsApp, 1 dia antes", "var(--atencao)"],
  ["5 · Registrar", "Realizada, falta ou desmarcada", "var(--ok)"],
  ["6 · Cobrar e receber", "Cobranças › Receber", "var(--dado-4)"],
  ["7 · Nota fiscal", "Faturamento no Omie", "var(--dado-3)"],
  ["8 · Repasse", "psicólogo recebe a parte dele", "var(--dado-5)"]
]);

const REPASSE_FLUXO = fluxo([["Atendida", "sessão marcada como Realizada", "var(--texto-suave)"], ["Paga pelo paciente", "a recepção registrou o recebimento", "var(--atencao)"], ["Fechada", "o financeiro fechou a quinzena", "var(--dado-1)"], ["Recebida", "transferência feita para você", "var(--ok)"]]);

/* ---------- o manual ---------- */
window.MANUAIS_CLIN = [
{
  id: "inicio", nome: "Comece por aqui", pagina: "clinica.manual",
  lead: "**Para todo mundo da Clínica.** Leia esta parte primeiro: ela mostra onde ficam as coisas, o que significa cada cor e o caminho completo de um atendimento, do cadastro do paciente até o repasse do psicólogo. Não precisa decorar nada: volte aqui sempre que precisar.",
  secoes: [
    {id: "entrar", t: "Como entrar e achar a Clínica", b: [
      {passos: [
        ["Abra o CORA Wainer", "No computador ou no celular, entre em **cora.wainerpsicologia.com.br** com o seu e-mail da Wainer e a sua senha. No celular, dá para instalar como aplicativo: no menu, toque em **Instalar o app**."],
        ["Clique em Clínica", "No menu do lado esquerdo (no celular, toque no ícone ☰ no alto), clique em **Clínica**. As telas da Clínica abrem logo abaixo do nome."],
        ["Escolha a sua visão", "Quem é psicólogo vê a visão **Psicólogo** (a própria agenda). A recepção, o financeiro e a direção veem a visão **Equipe** (a clínica toda). Quem tem as duas troca no botão **Psicólogo | Equipe**, no alto do menu."]]},
      {tip: "Não aparece a Clínica no seu menu? Peça a liberação para quem administra o CORA Wainer (Configurações gerais). Psicólogo que não vê a própria agenda: o e-mail de login precisa estar no cadastro dele (veja a parte **Cadastros e configurações**)."}]},
    {id: "tela", t: "Conhecendo a tela", b: [
      {ilus: MENU, leg: ["**Psicólogo | Equipe**: troca a visão da Clínica. Só aparece para quem tem as duas.", "**Busca**: digite o nome, o CPF ou o código do paciente e abra a ficha dele direto, de qualquer tela. Atalho: Ctrl K.", "**Sino e balão**: avisos para você e o chat com a equipe."]},
      {table: {head: ["Tela", "Para que serve", "Quem usa"], rows: [
        ["Agenda da clínica", "Ver a agenda de todos, marcar, remarcar, confirmar e registrar as sessões.", "Recepção"],
        ["Pacientes", "Cadastro dos pacientes, preço da sessão de cada um, histórico e contas.", "Recepção e financeiro"],
        ["Financeiro da clínica", "Resumo do mês, cobranças, recebimentos, nota fiscal (Omie) e repasse dos psicólogos.", "Financeiro"],
        ["Cadastros e configurações", "Profissionais e horários, serviços e preços padrão, salas, regras de repasse e mensagens.", "Administração da clínica"],
        ["Área do psicólogo", "Meu dia, Minha agenda, Meus pacientes, Horários e vagas, Meus repasses e Google Agenda: só os pacientes e as sessões de cada psicólogo.", "Psicólogos"]]}}]},
    {id: "cores", t: "O que significa cada cor da agenda", b: [
      {p: "Toda sessão tem uma **situação**. A cor e o ícone mostram a situação de longe, sem precisar abrir:"},
      {ilus: LEGENDA},
      {ok: "A regra mais importante: **toda sessão que já passou precisa ter o que aconteceu marcado** (Realizada, Falta sem aviso, Falta justificada ou Desmarcada). É isso que gera a cobrança do paciente e o repasse do psicólogo."}]},
    {id: "jornada", t: "O caminho completo de um atendimento", b: [
      {p: "Este é o processo inteiro, na ordem. Cada etapa tem a sua parte neste manual:"},
      {ilus: JORNADA},
      {table: {head: ["Etapa", "Onde fazer", "Quem faz"], rows: [
        ["1. Cadastrar o paciente", "Pacientes › Copiar link do formulário (o paciente preenche) ou + Cadastrar paciente", "Recepção"],
        ["2. Colocar o preço", "Ficha do paciente › Valores por serviço", "Recepção ou financeiro"],
        ["3. Marcar a sessão", "Agenda da clínica › + Marcar sessão", "Recepção"],
        ["4. Confirmar", "Clique na sessão › Enviar ao paciente (WhatsApp)", "Recepção"],
        ["5. Registrar", "Clique na sessão › Realizada / Falta / Desmarcar", "Recepção ou psicólogo"],
        ["6. Cobrar e receber", "Financeiro da clínica › Cobranças › Receber", "Recepção ou financeiro"],
        ["7. Nota fiscal", "Financeiro da clínica › Faturamento", "Financeiro"],
        ["8. Repasse", "Financeiro da clínica › Repasse dos psicólogos", "Financeiro"]]}}]},
    {id: "regras", t: "Regras de ouro (sigilo e LGPD)", b: [
      {ul: [
        "**Dado de paciente é dado de saúde.** Telefone, e-mail ou nome de paciente nunca vão para listas de marketing, disparos de WhatsApp, Pipedrive, RD ou anúncios.",
        "**Nada clínico no CORA Wainer.** As observações são só de agenda e cobrança (ex.: \"prefere horário da manhã\"). Prontuário e anotações ficam com o psicólogo, fora do sistema.",
        "**No Google Agenda**, use só o primeiro nome ou as iniciais do paciente (o sistema já faz isso sozinho).",
        "**Prefira Desmarcar a Excluir**: desmarcar guarda o histórico; excluir apaga."]},
      {tip: "A regra completa está na Política de uso interno: digite \"política\" na busca do CORA Wainer."}]}
  ]
},
{
  id: "agenda", nome: "Agenda e sessões (recepção)", pagina: "clinica.agenda",
  lead: "**Para a recepção.** Como ver a agenda, marcar uma consulta, repetir toda semana, confirmar pelo WhatsApp, registrar o que aconteceu e fechar horários.",
  secoes: [
    {id: "ver", t: "Ver a agenda", b: [
      {quem: "Visão Equipe › Agenda da clínica"},
      {ilus: AGENDA, leg: [
        "**Dia, Semana, Lista e lote, Sem registro**: o jeito de ver. O número vermelho em Sem registro são sessões que já passaram sem o que aconteceu marcado.",
        "**‹ Hoje ›**: volta e avança os dias (ou as semanas). Clique na data para escolher um dia no calendário.",
        "**+ Marcar sessão**: abre o formulário para marcar uma consulta.",
        "**Profissionais**: clique num nome para ver só a agenda dele (na Semana, vira uma grade de horários). **Todos os ativos** mostra todos. 🔒 e ⏳ avisam que o psicólogo não está aceitando novos pacientes.",
        "**Horário vazio**: clique num espaço vazio da coluna do profissional para marcar ali. O formulário já vem com o dia, a hora e o profissional.",
        "**Sessão**: clique numa sessão para ver os detalhes, confirmar pelo WhatsApp e registrar o que aconteceu."]},
      {tip: "Clique no **nome do profissional**, no alto da coluna, para abrir o perfil dele com os horários em que atende."}]},
    {id: "marcar", t: "Marcar uma consulta, passo a passo", b: [
      {quem: "Visão Equipe › Agenda da clínica › + Marcar sessão (ou clique num horário vazio)"},
      {ilus: FORM_SESSAO, leg: [
        "**Paciente e profissional**: digite 2 letras do nome (ou o CPF) e clique no paciente certo na lista. Depois escolha o profissional. Se o paciente não aparecer, cadastre-o antes (parte Pacientes).",
        "**Serviço**: clique no serviço. Os serviços que já têm preço para esse paciente mostram o valor embaixo (\"R$ 180,00 do paciente\"). A duração muda sozinha conforme o serviço.",
        "**Dia e horário**: escolha a data (ou Hoje, Amanhã, +1 semana). Aparecem os **horários livres** do profissional: clique em um. Se precisar de outro horário, digite em Início.",
        "**Atendimento**: Presencial (escolha a sala) ou Online.",
        "**Valor**: deixe em branco para usar o preço automático (aparece embaixo, em verde). Só digite se esta sessão tiver um valor diferente.",
        "**Repetir toda semana**: marque para criar a série semanal até a data escolhida. Ao lado aparece quantas sessões serão criadas.",
        "**Marcar sessão**: confira o resumo no rodapé (paciente, dia, hora, sala) e clique. Pronto: a sessão aparece na agenda como 🕒 Agendada."]},
      {passos: [
        ["Abra a agenda no dia certo", "Agenda da clínica › use ‹ › ou clique na data."],
        ["Clique no horário vazio", "Na coluna do profissional, na hora desejada. (Ou clique em **+ Marcar sessão**.)"],
        ["Escolha o paciente", "Digite 2 letras do nome e clique nele na lista."],
        ["Confira serviço, horário e sala", "Clique nos botões. O preço aparece sozinho."],
        ["Clique em Marcar sessão", "A janela fecha e a sessão já aparece na agenda."]]},
      {alerta: "Se aparecer o aviso **\"Este paciente não tem valor para este serviço e o serviço não tem valor padrão\"**, digite o valor no campo Valor ou cadastre o preço do paciente antes (parte Pacientes › Colocar o preço da sessão)."},
      {tip: "Marcou num horário que não estava livre? O sistema avisa: **\"não marquei estas datas (horário ocupado)\"**. Escolha outro horário."}]},
    {id: "serie", t: "Sessões que se repetem toda semana", b: [
      {p: "Para o paciente que vem sempre no mesmo dia e hora, marque uma vez só:"},
      {ol: ["No formulário de marcar, preencha tudo normalmente.", "Marque **Repetir toda semana até** e escolha a data final (o sistema sugere 12 semanas).", "Clique em **Marcar sessão**. Todas as datas são criadas de uma vez; as sessões da série mostram o ícone ⟲ na agenda."]},
      {tip: "Se alguma data já estiver ocupada, o sistema marca as outras e mostra quais não conseguiu."}]},
    {id: "remarcar", t: "Remarcar, desmarcar ou excluir", b: [
      {ilus: FICHA_SESSAO, leg: [
        "**Confirmação pelo WhatsApp**: a mensagem já vem pronta. Dá para mudar o texto antes de enviar.",
        "**Enviar ao paciente**: abre o WhatsApp com a mensagem. Se o paciente tiver responsável cadastrado, aparece também **Enviar ao responsável**.",
        "**Paciente confirmou**: clique quando o paciente responder que vem.",
        "**O que aconteceu**: depois da sessão, clique na situação certa.",
        "**Editar ou remarcar**: muda dia, hora, profissional, serviço, sala ou valor."]},
      {h: "Para remarcar"},
      {ol: ["Clique na sessão na agenda.", "Clique em **Editar ou remarcar**.", "Escolha o novo dia e o novo horário livre.", "Clique em **Salvar**. A mudança fica guardada no **Histórico** da sessão (quem mudou, de quando para quando)."]},
      {h: "Desmarcar × Excluir"},
      {table: {head: ["Botão", "O que faz", "Quando usar"], rows: [
        ["Desmarcar", "A sessão sai da grade, mas fica no histórico do paciente.", "O paciente cancelou. **Use quase sempre este.**"],
        ["Excluir", "Apaga a sessão de vez.", "Só quando foi marcada por engano (paciente errado, dia errado)."]]}},
      {tip: "Ao excluir uma sessão de uma série semanal, o sistema pergunta: **OK** apaga esta e as próximas da série; **Cancelar** deixa escolher só esta."}]},
    {id: "confirmar", t: "Confirmar a sessão pelo WhatsApp", b: [
      {quem: "Clique na sessão › Confirmação pelo WhatsApp"},
      {ilus: ZAP},
      {passos: [
        ["Clique na sessão", "De preferência um dia antes. Sessões 🕒 Agendadas ainda não foram confirmadas."],
        ["Clique em Enviar ao paciente", "O WhatsApp abre com a mensagem pronta, com o nome, o dia, a hora e o local. Envie no WhatsApp. Na agenda, a sessão muda para ✈ **Confirmação pedida**."],
        ["Quando o paciente responder", "Volte na sessão e clique em **Paciente confirmou**. Ela fica ✔ **Confirmada**."]]},
      {tip: "Para confirmar várias de uma vez, use **Lista e lote**: cada linha tem o botão **💬 Pedir**, que abre a mensagem daquele paciente. O texto padrão da mensagem muda em Cadastros e configurações › Cobrança e agenda."},
      {alerta: "Paciente sem WhatsApp nem telefone no cadastro? Aparece o aviso e o link **Abrir o cadastro** para preencher o contato."}]},
    {id: "registrar", t: "Registrar o que aconteceu", b: [
      {p: "Depois de cada sessão (ou no fim do dia), marque o que aconteceu. Sem isso, a sessão não vira cobrança nem repasse."},
      {table: {head: ["Escolha", "Quando", "Cobra do paciente?"], rows: [
        ["✅ Realizada", "A sessão aconteceu.", "Sim"],
        ["✖ Falta sem aviso", "O paciente não veio e não avisou.", "Sim"],
        ["! Falta justificada", "O paciente não veio, mas avisou com antecedência.", "Não"],
        ["Desmarcar", "A sessão foi cancelada.", "Não"]]}},
      {h: "Uma sessão"},
      {ol: ["Clique na sessão.", "Em **O que aconteceu**, clique na situação.", "Pronto. A cor muda na hora."]},
      {h: "Várias de uma vez (Lista e lote)"},
      {ilus: LOTE, leg: ["Marque as caixinhas das sessões (ou a caixinha do alto, para todas).", "Clique na situação. O sistema pergunta se pode marcar todas: clique em OK."]},
      {h: "Sem registro"},
      {p: "O botão **Sem registro** (com o número vermelho) lista as sessões que já passaram e continuam como Agendadas ou Confirmadas. Abra todo dia e resolva a lista até zerar."}]},
    {id: "fechar", t: "Fechar um horário (folga, almoço, compromisso)", b: [
      {ol: ["Na agenda, clique no horário vazio do profissional.", "No alto do formulário, clique em **Fechar este horário de (nome) em vez de marcar sessão**.", "Escolha **Algumas horas** (e preencha Das / Até) ou **Dia inteiro ou vários dias** (e preencha De / Até).", "Escreva o motivo ou toque num pronto (Férias, Folga, Almoço, Curso, Particular) e clique em **Fechar**."]},
      {p: "O horário fica **listrado** na agenda e sai dos horários livres. Para férias e feriados da clínica toda, use Cadastros e configurações › **Bloqueios de agenda**."},
      {tip: "Bloqueio avisa, mas não impede: se precisar muito, dá para marcar por cima, digitando o horário."}]}
  ]
},
{
  id: "pacientes", nome: "Pacientes e preços", pagina: "clinica.pacientes",
  lead: "**Para a recepção e o financeiro.** Como achar e cadastrar pacientes, mandar o formulário para o paciente preencher sozinho e colocar o preço da sessão de cada um.",
  secoes: [
    {id: "achar", t: "Achar um paciente", b: [
      {ilus: PACIENTES, leg: [
        "**+ Cadastrar paciente**: cadastro feito pela recepção.",
        "**Busca**: digite o nome, o CPF ou o telefone. Os botões ao lado filtram ativos, com conta em aberto, inativos ou todos.",
        "**Copiar link**: copia o link do formulário para mandar ao paciente.",
        "**Cadastros recebidos pelo formulário**: abra o paciente, confira os dados e clique em **Conferido**."]},
      {tip: "De qualquer tela, a **busca do alto (Ctrl K)** também acha o paciente pelo nome, código ou CPF."}]},
    {id: "formulario", t: "Paciente novo: mandar o formulário", b: [
      {p: "O jeito mais fácil: o próprio paciente preenche os dados dele. O cadastro entra sozinho no CORA Wainer e também no Omie (para a nota fiscal)."},
      {passos: [
        ["Copie o link", "Pacientes › **Copiar link** (no quadro Formulário de cadastro)."],
        ["Mande para o paciente", "Cole no WhatsApp ou no e-mail. O paciente preenche nome, CPF, contato, endereço e, se for o caso, o responsável e os dados da nota."],
        ["Confira o que chegou", "O envio aparece no quadro do formulário. Clique em **Abrir paciente**, confira e clique em **Conferido**."]]},
      {tip: "Se o CPF já era de um paciente, **nada é trocado sozinho**: a ficha mostra o que veio diferente (antigo → novo) e o botão **Usar os dados enviados**. Confira e salve."},
      {alerta: "O formulário só aceita CPF válido. Se o paciente reclamar que não consegue enviar, peça para conferir os números do CPF."}]},
    {id: "cadastrar", t: "Cadastrar um paciente pela recepção", b: [
      {ilus: FICHA_PAC, leg: [
        "**Abas**: Cadastro, Valores por serviço (preço), Sessões e Contas e cobrança. Paciente novo mostra só o Cadastro; as outras aparecem depois de salvar.",
        "**Identificação e endereço**: nome completo, CPF (precisa ser válido), nascimento e endereço.",
        "**Contato**: preencha pelo menos o WhatsApp. É para ele que vai a confirmação da sessão.",
        "**Atendimento, cobrança e observações**: clique para abrir. Aqui ficam o psicólogo de referência, a **forma de cobrança**, o responsável financeiro, os dados da nota fiscal e o código do Omie.",
        "**Salvar**: grava e fecha. Se o paciente ainda não estiver no Omie, ele é cadastrado lá sozinho em alguns minutos."]},
      {h: "Forma de cobrança"},
      {table: {head: ["Opção", "Como funciona"], rows: [
        ["Por sessão", "Cada sessão realizada vira uma conta, com vencimento no dia da sessão."],
        ["Mensal", "As sessões do mês somam numa conta só, que vence no dia combinado do mês seguinte (o dia padrão fica em Cadastros e configurações › Cobrança e agenda)."]]}},
      {tip: "Paciente menor de idade ou com outra pessoa pagando: preencha **Nome do responsável** e **Telefone do responsável**. A confirmação da sessão também pode ir para o responsável."}]},
    {id: "preco", t: "Colocar o preço da sessão do paciente", b: [
      {quem: "Pacientes › clique no paciente › aba Valores por serviço"},
      {ilus: VALORES, leg: [
        "**+ Valor por serviço**: cadastra o preço do paciente para um serviço.",
        "Escolha o **serviço**, digite o **valor da sessão** e a data em que o preço começa a valer. Clique em **Salvar**.",
        "**Mudar valor**: para reajuste. O valor antigo vai sozinho para o Histórico, terminando no dia anterior ao novo."]},
      {passos: [
        ["Abra o paciente", "Pacientes › busque › clique no nome."],
        ["Vá em Valores por serviço", "É a segunda aba da ficha."],
        ["Clique em + Valor por serviço", "Escolha o serviço (ex.: Consulta psicologia), digite o valor e a data de início."],
        ["Salve", "A partir dessa data, toda sessão desse serviço já vem com esse preço."]]},
      {ok: "Cada serviço tem **um só valor ativo** por paciente. As sessões antigas continuam com o valor da época; o reajuste vale só daqui para a frente."},
      {h: "Como o sistema escolhe o preço de cada sessão"},
      {ilus: PRECO},
      {tip: "Não apague um valor: use **Desativar** (e **Reativar** se precisar). Assim o histórico fica guardado."}]},
    {id: "ficha", t: "Sessões e contas do paciente", b: [
      {ul: ["**Sessões**: todas as sessões do paciente (as 200 mais recentes), com os totais de realizadas, faltas e desmarcadas. O botão **+ Marcar sessão** já abre o formulário com o paciente escolhido.",
        "**Contas e cobrança** (só para quem tem o Financeiro): o que está em aberto, o que foi pago, o botão **Receber** e o botão **Cobrar pelo WhatsApp (tudo em aberto)**, que monta uma mensagem só com todas as contas em aberto."]}]}
  ]
},
{
  id: "financeiro", nome: "Financeiro da clínica", pagina: "clinica.financeiro",
  lead: "**Para o financeiro.** Rotina sugerida: **todo dia**, registre os recebimentos; **a cada quinzena**, feche o repasse dos psicólogos; **no início do mês**, gere o faturamento do mês anterior para emitir as notas no Omie.",
  secoes: [
    {id: "resumo", t: "Resumo do mês", b: [
      {p: "Financeiro da clínica › **Resumo do mês**. Escolha o mês com ‹ ›. Mostra:"},
      {ul: ["Sessões realizadas, faltas sem aviso, faltas justificadas, desmarcadas e as que ainda estão **sem registro**.",
        "**Produção do mês**: soma das realizadas e das faltas sem aviso.",
        "**Recebido no mês** e **Em aberto** (de todos os meses), com o que está atrasado.",
        "Uma tabela **por profissional**. Se um profissional tiver sessões \"Sem registro\" em destaque, avise a recepção para marcar o que aconteceu."]}]},
    {id: "cobrancas", t: "Cobranças: quem está devendo", b: [
      {ilus: COBRANCAS, leg: [
        "**Filtros**: abertos e atrasados, só atrasados, recebidos ou todos. Ao lado, por sessão ou mensal.",
        "**Receber**: registra o pagamento daquela conta.",
        "**WhatsApp**: abre a mensagem de cobrança pronta, com o valor, a referência e a chave Pix."]},
      {p: "Só entram nas cobranças as sessões **Realizadas** e as **Faltas sem aviso**. Se uma sessão não aparece aqui, confira se o que aconteceu foi marcado na agenda."}]},
    {id: "receber", t: "Registrar um pagamento", b: [
      {ilus: RECEBER, leg: ["**Valor recebido**: já vem com o saldo. Mude se o paciente pagou só uma parte.", "**Forma**: Pix, cartão de crédito, cartão de débito, dinheiro, transferência ou boleto.", "**Confirmar recebimento**: a conta sai das cobranças em aberto e a parte do psicólogo entra no repasse."]},
      {passos: [["Abra Cobranças", "Financeiro da clínica › Cobranças."], ["Ache o paciente", "Digite o nome na busca."], ["Clique em Receber", "Confira valor, data e forma."], ["Confirme", "Pronto: aparece em Recebimentos."]]},
      {tip: "Lançou errado? Em **Recebimentos**, clique em **Estornar**. A conta volta a ficar em aberto. O recebimento estornado fica riscado, para o histórico."}]},
    {id: "nota", t: "Nota fiscal pelo Omie (Faturamento)", b: [
      {ilus: FATURAMENTO, leg: [
        "**Competência**: o mês das sessões. Abre no mês anterior.",
        "**Gerar / atualizar**: monta uma linha por paciente, somando as sessões realizadas e as faltas sem aviso do mês. Pode clicar de novo para atualizar; linhas já fechadas não mudam.",
        "**Cliente Omie**: o código do paciente no Omie. Vem do cadastro; confira se está preenchido.",
        "**Fechar os abertos**: trava as linhas para emitir as notas.",
        "**Nota fiscal**: depois de emitir no Omie, anote o número e a data e mude a Situação para **Faturado**."]},
      {h: "As situações da linha"},
      {ilus: fluxo([["Aberto", "gerado, ainda pode mudar", "var(--texto-suave)"], ["Fechado", "pronto para a nota", "var(--dado-2)"], ["Enviado ao Omie", "nota pedida", "var(--dado-1)"], ["Faturado", "nota emitida", "var(--ok)"]])},
      {tip: "**Baixar planilha (CSV)** gera a lista do mês para conferir ou enviar ao BPO. Se der problema numa nota, marque **Erro**; se não for mais emitir, **Cancelado**."}]},
    {id: "repasse", t: "Repasse dos psicólogos", b: [
      {ilus: REPASSE, leg: [
        "**Período**: 1ª quinzena, 2ª quinzena ou mês inteiro.",
        "**Critério**: pela data do pagamento (uma sessão de outubro paga em novembro entra em novembro) ou pela data da sessão.",
        "**Fechar**: fecha o repasse daquele psicólogo no período. Clique em **Ver sessões** antes para conferir.",
        "**Marcar pago**: depois de transferir o dinheiro para o psicólogo."]},
      {passos: [["Escolha o mês e a quinzena", "Financeiro da clínica › Repasse dos psicólogos."], ["Confira as sessões", "Ver sessões, em cada psicólogo."], ["Clique em Fechar", "Confirme. O repasse vai para Repasses fechados."], ["Transfira e marque pago", "Depois do Pix ou da transferência, clique em **Marcar pago**. O psicólogo vê como Recebido na área dele."]]},
      {alerta: "**\"Pagas sem regra\"** em vermelho quer dizer que falta a regra de repasse daquele psicólogo (ou serviço). Cadastre em Cadastros e configurações › Regras de repasse e clique em **Recalcular as pagas sem regra**. Enquanto isso, o botão Fechar fica bloqueado."},
      {p: "Errou o fechamento? Em Repasses fechados, clique em **Cancelar**: as sessões voltam para o repasse em aberto."},
      {ilus: REPASSE_FLUXO}]}
  ]
},
{
  id: "cadastros", nome: "Cadastros e configurações", pagina: "clinica.cadastros",
  lead: "**Para quem administra a clínica.** Profissionais e horários, serviços e preços padrão, salas, regras de repasse, férias e as mensagens do WhatsApp. Faça isso uma vez e ajuste só quando mudar algo.",
  secoes: [
    {id: "profissional", t: "Cadastrar um profissional", b: [
      {passos: [
        ["Abra Profissionais", "Cadastros e configurações › Profissionais › **+ Novo profissional**."],
        ["Preencha os dados", "Nome completo, e-mail, telefone, conselho (CRP), especialidade, duração padrão da sessão e se atende presencial e/ou online."],
        ["Ligue o login do CORA Wainer", "Para o psicólogo ver a área dele, o e-mail que ele usa para entrar no CORA Wainer precisa estar em **E-mail** ou em **E-mail de login no CORA Wainer**."],
        ["Salve e configure o resto", "Depois de salvar, abra o perfil e preencha as abas **Horários de atendimento**, **Horários fechados** e **Repasse**."]]},
      {tip: "Profissional que saiu: mude a **Situação** para Inativo. Ele some da agenda, mas o histórico fica. (Férias também é uma situação.)"}]},
    {id: "horarios", t: "Horários em que o profissional atende", b: [
      {ilus: PROFISSIONAL, leg: ["**Abas do perfil**: Dados, Horários de atendimento, Horários fechados e Repasse.", "**Adicionar horário**: marque os dias (ou **Seg a sex**), o horário de início e de fim, o tipo de atendimento e a sala.", "**Adicionar**: o horário aparece em destaque (fundo branco) na agenda, e os **horários livres** do formulário de marcar seguem esse período."]},
      {tip: "O próprio psicólogo também pode marcar os horários dele, na área dele (Horários e vagas). A recepção vê e pode editar."}]},
    {id: "ferias", t: "Férias, feriados e horários fechados", b: [
      {p: "Cadastros e configurações › **Bloqueios de agenda** › + Cadastrar:"},
      {table: {head: ["Tipo", "Para quê"], rows: [["Profissional", "Férias, folga ou compromisso de um profissional."], ["Sala", "Sala em manutenção ou reservada."], ["Geral", "Feriado ou recesso da clínica toda."]]}},
      {ol: ["Escolha o tipo e, se for o caso, o profissional ou a sala.", "Preencha **De** e **Até** e marque **Dia inteiro** (ou o horário de início e fim).", "Escreva o motivo (férias, feriado, manutenção…) e salve."]},
      {p: "O período aparece **listrado** na agenda e sai dos horários livres."}]},
    {id: "servicos", t: "Serviços e preço padrão", b: [
      {ilus: SERVICOS, leg: ["**+ Cadastrar**: cria um serviço novo (ex.: Consulta psicologia, Avaliação, Orientação de pais).", "Preencha nome, duração e **valor padrão**, e se permite online, presencial e se exige sala.", "**Salvar**: o serviço aparece como botão no formulário de marcar sessão."]},
      {ok: "O **valor padrão** é usado quando o paciente não tem um preço próprio para aquele serviço. O preço do paciente (na ficha dele) sempre vale antes do padrão."},
      {tip: "Serviço que não é mais oferecido: mude a Situação para **Inativo** (não dá para excluir, para guardar o histórico)."}]},
    {id: "regras", t: "Regras de repasse (quanto vai para o psicólogo)", b: [
      {p: "Cadastros e configurações › **Regras de repasse** › + Cadastrar (ou no perfil do profissional, aba Repasse):"},
      {ol: ["Escolha o **profissional** e o **serviço** (ou **Todos os serviços**).", "Escolha o **Tipo**: Percentual (ex.: 60% do valor) ou Valor fixo por sessão (ex.: R$ 100,00).", "Preencha **Vale a partir de** e deixe **Ativa** marcado. Salve."]},
      {ok: "A regra mais específica vale primeiro: a do profissional **para aquele serviço**; se não tiver, a do profissional para **todos os serviços**."},
      {tip: "Mudar a regra vale para os próximos recebimentos. Os repasses já calculados guardam a regra da época."}]},
    {id: "salas", t: "Salas", b: [{p: "Cadastros e configurações › **Salas** › + Cadastrar: nome, número, unidade, tipo e capacidade. Sala em manutenção: mude a Situação para **Manutenção** (ou crie um bloqueio de sala)."}]},
    {id: "config", t: "Cobrança e agenda (mensagens, Pix e horários)", b: [
      {ilus: CONFIG, leg: ["**Chave Pix**: vai na mensagem de cobrança.", "**Vencimento do mensal**: o dia do mês seguinte em que vencem as contas dos pacientes mensais.", "**Agenda começa e termina**: o horário que aparece na grade.", "**Mensagem de confirmação**: o texto do WhatsApp. As palavras entre colchetes são trocadas sozinhas: [NOME], [PACIENTE], [PROFISSIONAL], [QUANDO], [HORA] e [LOCAL].", "**Mensagem de cobrança**: [NOME], [VALOR], [REFERÊNCIA] e [PIX] são trocados sozinhos."]},
      {alerta: "Não apague as palavras entre colchetes da mensagem: são elas que colocam o nome, a data e o valor certos de cada paciente."}]}
  ]
},
{
  id: "psicologo", nome: "Área do psicólogo", pagina: "clinica.minha_agenda",
  lead: "**Para os psicólogos.** A sua área mostra só os seus pacientes e as suas sessões. Aqui você vê o seu dia, marca os seus horários, diz se aceita novos pacientes, conecta a sua Google Agenda e acompanha os seus repasses.",
  secoes: [
    {id: "dia", t: "Meu dia", b: [
      {quem: "Clínica › visão Psicólogo › Meu dia"},
      {ilus: MEU_DIA, leg: ["**Hoje**: as suas sessões do dia, com a cor da situação. Toque numa sessão para ver os detalhes.", "**Novos pacientes**: se você está aceitando, só lista de espera ou fechado.", "**Google Agenda**: se está conectada e quando foi a última leitura.", "**Meus repasses**: quanto você tem a receber."]},
      {tip: "Quem é da recepção ou da direção usa **Ver como** para ver a área de cada psicólogo do jeito que ele vê."}]},
    {id: "agenda", t: "Minha agenda e registrar a sessão", b: [
      {ul: ["**Minha agenda** mostra a grade do dia ou da semana só com as suas sessões. Os seus compromissos do Google aparecem em cinza (o título só você vê).",
        "Toque numa sessão para ver os detalhes. Depois do atendimento, em **O que aconteceu**, toque em **Realizada**, **Falta sem aviso**, **Falta justificada** ou **Desmarcar**.",
        "Toque num horário vazio para **fechar** esse horário (folga, almoço, compromisso)."]},
      {ok: "Marcar **Realizada** é o que faz a sessão virar cobrança para o paciente e, depois que ele pagar, repasse para você."}]},
    {id: "horarios", t: "Meus horários e vagas para novos pacientes", b: [
      {ilus: VAGAS, leg: ["**Novos pacientes**: escolha Aceitando, Só lista de espera ou Fechada para novos. A recepção vê o aviso ⏳ ou 🔒 na hora de marcar.", "**Detalhes**: quantas vagas por semana, até quando a agenda fica aberta, o público que você atende e um recado para a recepção.", "**Editar meus horários**: os dias e horas em que você atende, toda semana.", "**Ver e reabrir**: os horários que você fechou. Fechou por engano? Reabra aqui."]},
      {passos: [["Abra Horários e vagas", "Clínica › visão Psicólogo › Horários e vagas."], ["Marque os seus horários", "Em Editar meus horários, escolha os dias, o início e o fim. Clique em Adicionar."], ["Diga se aceita novos", "Escolha a opção e preencha as vagas por semana."], ["Pronto", "A recepção só vê como horário livre o que está dentro dos seus horários."]]}]},
    {id: "google", t: "Conectar a minha Google Agenda", b: [
      {p: "Conectando, os seus compromissos do Google aparecem na sua agenda e a recepção não marca paciente por cima deles. **Não precisa digitar senha**: a ligação é feita pela conta Google da Wainer."},
      {ilus: GOOGLE, leg: ["**Conta do Google**: deixe em branco para usar o e-mail do seu cadastro. Precisa ser uma conta @wainerpsicologia.com.br.", "**Conectar minha Google Agenda**: clique uma vez. Aparece \"Conectada · aguardando a primeira leitura\".", "**O que fazer com ela**: ligue ou desligue cada opção."]},
      {passos: [
        ["Abra Google Agenda", "Clínica › visão Psicólogo › **Google Agenda**."],
        ["Confira a conta", "Deixe o campo em branco (usa o seu e-mail da Wainer) ou digite outra conta @wainerpsicologia.com.br."],
        ["Clique em Conectar minha Google Agenda", "Pronto: em até 15 minutos os seus compromissos aparecem. Para não esperar, clique em **Atualizar agora**."],
        ["Escolha as opções", "**Mostrar meus compromissos** (você vê na sua agenda, em cinza). **Avisar a recepção** (ela vê só \"ocupado no Google\", sem o título). **Enviar minhas sessões para o Google** (cada sessão vira um evento particular no seu Google, com o primeiro nome e a inicial do paciente, e some de lá quando é desmarcada)."]]},
      {table: {head: ["Apareceu este aviso", "O que fazer"], rows: [
        ["\"A ligação com o Google da Wainer ainda está sendo configurada pela administração\"", "Aguarde: assim que a administração terminar, a sua agenda aparece sozinha."],
        ["\"Use uma conta @wainerpsicologia.com.br\"", "Apague o e-mail pessoal do campo Conta do Google (ou digite o da Wainer) e conecte de novo."],
        ["\"O Google não liberou a leitura\"", "Avise quem administra o CORA Wainer pelo chat."]]}},
      {tip: "Para desligar, clique em **Desconectar**. Os compromissos do Google somem do CORA Wainer."}]},
    {id: "pacientes", t: "Meus pacientes", b: [{p: "Lista os pacientes no seu nome ou que já atenderam com você. Use os filtros (ativos, com sessão marcada, sem sessão há 45 dias ou mais) e toque no paciente para ver o contato, o histórico com você e as próximas sessões."}]},
    {id: "repasses", t: "Meus repasses", b: [
      {p: "Mostra o caminho de cada sessão até o dinheiro chegar a você:"},
      {ilus: REPASSE_FLUXO},
      {ul: ["**Atendidas, aguardando o pagamento do paciente**: estimativa pelo seu percentual. Ainda não é repasse.", "**Pagas pelo paciente**: entram no próximo fechamento.", "**Fechados, aguardando transferência**: o financeiro já fechou; falta transferir.", "**Recebidos**: transferidos para você."]},
      {tip: "O seu percentual por serviço aparece em **Seu percentual**. Para mudar, fale com o financeiro ou a administração da clínica."}]}
  ]
}
];
})();
