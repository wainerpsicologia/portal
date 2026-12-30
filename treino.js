/* Treinamento obrigatório: pop-up + tour guiado com dados de exemplo.
   Carregado pelo tour.js só quando a RPC treino_pendente devolve algo (ou quando um treino está no meio).
   Rascunho: aparece só para quem está em portal_treinos.previa, com escolha do setor e botão de sair. Ativo: obrigatório para os setores
   de portal_treinos.setores, sem fechar nem pular, até concluir (portal_treinos_feitos). Banco: supabase/sql/portal_treinos.sql.
   A tela de exemplo é a própria cora/#solicitacoes em modo demonstração (andTreino em cora/andamento.js): nada é gravado. */
(function(){
"use strict";
const P = window.Portal, PT = window.PortalTour; if(!P || !PT || window.PortalTreino) return;
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"})[c]);
const md = t => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
const PAG = "cora/#solicitacoes", SET = {comercial: "Comercial", educacional: "Educacional", financeiro: "Financeiro", marketing: "Marketing"};
let PEND = null;

/* deixa a tela no ponto certo antes de cada passo (sempre em modo demonstração) */
const tela = (setor, o) => async () => { const t0 = Date.now(); while(!(window.andTreino && document.getElementById("and-raiz")) && Date.now() - t0 < 20000) await new Promise(r => setTimeout(r, 150)); if(window.andTreino) window.andTreino(Object.assign({setor}, o)); };

function passos(setor){
  const s = (o, x) => Object.assign({pag: PAG, antes: tela(setor, o)}, x), lista = {vis: "lista", grupo: "consultora"}, quadro = {vis: "quadro", grupo: ""};
  const GUIA = {educacional: "mov", marketing: "gratis"}[setor] || "pos";
  const abre = (o, k) => Object.assign({}, o, {aberta: k});
  const ini = [
    s(lista, {sel: '[data-pt-topo="educacional.solicitacoes"]', menu: 1, opc: 1, espera: 450, t: "Onde fica", d: "Fica no topo do menu, igual para todos os setores. Substitui os projetos do Pipedrive e reúne **tudo o que é pedido**, não só venda:", lista: ["**Vendas** das consultoras, do site e da Hotmart", "**Cursos gratuitos** e cortesias", "**Movimentações**: cancelamento, trancamento, transferência", "**Turmas** novas ou que vão começar"]}),
    s(lista, {t: "O caminho de uma venda", num: 1, d: "Quase tudo anda sozinho. A equipe só entra quando alguma etapa **para**.", lista: ["**Negócio ganho** no Pipedrive", "**Aluno, matrícula e contrato** criados no Cora", "**Acesso no Moodle** e **e-mail de boas-vindas**", "**Etiqueta** no BotConversa e no RD Station", "Pós e formações: **cliente no Omie**, sozinho, e **cadastro no Sophia**, feito pelo Financeiro"]}),
    s(lista, {t: "E o que não é venda?", d: "Segue a mesma lógica, com as etapas de cada caso:", lista: ["**Cursos gratuitos**: a matrícula, o acesso no Moodle e o e-mail", "**Movimentações**: a matrícula atualizada, o aviso ao Financeiro, o Moodle e o Sophia", "**Turmas**: o produto à venda, a coorte no Moodle, o cronograma e as aulas no calendário"]}),
    s(lista, {t: "O que fica para trás", d: "**Os projetos do Pipedrive acabaram.** A partir de agora:", lista: ["Ninguém precisa **criar, mover ou concluir** projeto", "Ninguém precisa marcar **atividade de liberação** no projeto", "O **negócio** continua no Pipedrive: é lá que a venda acontece e que se dá o ganho", "Cada negócio recebe **anotações automáticas**: o acesso e o e-mail assim que saem e, no fim, **o processo inteiro daquele cliente**, com as datas"].concat(setor === "educacional" ? ["O **código do Laboratório** (Pós em TCC) e o **pedido de documentos** (Pós) também saem sozinhos: não dependem mais da atividade do projeto"] : [])}),
    s(lista, {t: "Uma etapa não segura a outra", d: "Cada setor faz a sua parte sem esperar o outro:", lista: ["Enquanto o Comercial **identifica e corrige** uma venda, o Educacional segue liberando as outras", "O **cadastro no Sophia** não atrasa o acesso do aluno. O Omie e o contrato assinado também não", "Tudo o que termina fica marcado com **✓**", "Só a **venda parada** espera: ela ainda não tem matrícula para liberar"]}),
    s(lista, {sel: ".and-demo", t: "Alunos de exemplo", d: "Durante o treinamento, os alunos desta tela são **inventados**. Pode clicar no que o tour pedir: nada muda de verdade."}),
    s(lista, {sel: ".and-abas", t: "De onde veio", d: "Cada aba é uma origem: **vendas das consultoras**, **site e Hotmart**, **cursos gratuitos**, **movimentações** e **turmas**. O número é quantas estão em aberto. Ele fica **vermelho** quando alguma está com erro ou atrasada."}),
    s(lista, {sel: ".and-sits", t: "Como está cada uma", d: "**Em aberto** mostra tudo o que ainda não terminou. Clique para ver só uma situação.", lista: ["**Com erro**: algo foi recusado e precisa de uma pessoa", "**Atrasada**: passou do prazo de alguma etapa", "**No prazo**: pendente, ainda no prazo", "**Sem confirmação**: o Cora não conseguiu confirmar sozinho"]}),
    s(lista, {sel: '.and-lista [data-and-k="matricula:EX2"] .and-trilha', t: "A trilha de etapas", d: "Cada bolinha é uma etapa. **✓ verde** é feito, **· laranja** está no prazo, **! laranja** atrasou e **! vermelho** deu erro. A linha mostra até onde a solicitação chegou."})
  ];
  const irQuadro = s(lista, {sel: '.and-vis [data-and-vis="quadro"]', acao: "Mudar para o quadro", direto: 1, t: "Ver por setor", d: "O **Quadro por setor** mostra as mesmas solicitações em colunas. O cartão fica na coluna de **quem precisa agir**."});
  const DO = {
    comercial: [
      s(lista, {sel: "#and-quem", t: "Só as suas vendas", d: "Escolha o seu nome para ver apenas as suas vendas. Você acompanha se o aluno já recebeu o acesso **sem precisar perguntar**."}),
      s(lista, {sel: "#and-q", t: "Aluno perguntou do acesso?", d: "Digite o nome dele aqui e responda na hora: a trilha mostra se o acesso e o e-mail já saíram e quando."}),
      irQuadro,
      s(quadro, {sel: ".and-col.comercial", t: "A sua coluna: vendas paradas", d: "**Venda parada** é um ganho que **não virou matrícula**: o aluno ainda não tem acesso. Quem resolve é o **Comercial**. O ideal é terminar o dia com esta coluna **vazia**."}),
      s(abre(quadro, "venda:900003"), {sel: ".and-fic .and-dg", t: "Leia o motivo", d: "**O que aconteceu** diz o que travou e **Como resolver** diz o que fazer. O botão **Abrir no Pipedrive** leva direto ao negócio."}),
      s(quadro, {t: "O que corrigir no Pipedrive", d: "Os motivos que você resolve sozinha ou sozinho:", lista: ["**Faltam dados ou CPF inválido**: na pessoa, confira nome completo, e-mail, CPF e endereço com CEP", "**Produto sem cadastro**: confira o título do negócio", "**Valor zero**: preencha o valor ou marque Cortesia na forma de pagamento", "**Negócio repetido**: se é a mesma venda, marque como perdido"]}),
      s(abre(quadro, "venda:900003"), {sel: ".and-fic .and-dg .and-acs", num: 1, t: "Depois de corrigir", d: "Corrigir no Pipedrive não basta. Volte aqui e:", lista: ["Clique em **Reprocessar a venda**: a central lê de novo em até 2 minutos e não duplica", "Se não era para virar matrícula, use **Marcar como resolvido** e escreva o que foi feito", "Aluno que já teve o curso ou CPF repetido: peça ajuda ao **Educacional**, mas acompanhe até sair da coluna"]}),
      s(quadro, {sel: ".and-col.educacional", t: "O resto não é com você", d: "**Educacional** cuida de acesso e e-mails. **Financeiro** cuida de contrato, Omie e Sophia. Você vê tudo para saber com quem falar, mas quem marca essas etapas é o setor responsável."})
    ],
    educacional: [
      irQuadro,
      s(quadro, {sel: ".and-col.educacional", t: "A sua coluna", d: "Tudo o que o Educacional precisa resolver: **acesso no Moodle**, **e-mail de boas-vindas**, movimentações e turmas. Os erros vêm primeiro. O ideal é terminar o dia com ela **vazia**."}),
      s(quadro, {sel: ".and-col.educacional .and-cd", t: "O cartão", d: "Mostra o aluno ou a turma, o que está parado, **por quê** e há quanto tempo. **Resolver** abre os detalhes."}),
      s(abre(quadro, "matricula:EX2"), {sel: ".and-fic .and-pend", t: "Acesso ou e-mail parado", d: "O que cada botão faz:", lista: ["**Verificar**: o Cora confere no Moodle ou no Gmail e atualiza em até 2 minutos", "**Enviar e-mail de boas-vindas**: você confere o endereço e ele sai em até 2 minutos", "**Abrir Moodle**: para incluir o aluno na coorte", "**Marcar como feito**: só quando já foi feito por fora"]}),
      s(quadro, {sel: ".and-col.comercial", t: "Venda parada é do Comercial", d: "O ganho que não virou matrícula fica na coluna do **Comercial**, que corrige no Pipedrive e reprocessa. Vocês entram quando pedirem ajuda: **aluno que já teve o curso** (criar ou reativar a matrícula) ou **CPF repetido** no cadastro, que se resolve ali mesmo em **Comparar e mesclar**."}),
      s(quadro, {t: "Parada em dois setores", d: "Se depende também do Financeiro, o cartão aparece nas **duas colunas**. Resolva a sua parte: ele sai da sua coluna e continua na do outro setor até terminar."})
    ],
    financeiro: [
      irQuadro,
      s(quadro, {sel: ".and-col.financeiro", t: "A sua coluna", d: "O que depende do Financeiro: **cadastro no Sophia**, **contrato**, **cliente no Omie** quando dá erro e o Sophia das movimentações. O ideal é terminar o dia com ela **vazia**."}),
      s(quadro, {sel: "[data-pt-minha-nav]", menu: 1, opc: 1, espera: 450, t: "Você também recebe uma tarefa", d: "A cada matrícula nova de **pós ou formação**, chega um aviso e uma tarefa em **Minha área**, com os dados do aluno. Concluir lá ou aqui dá no mesmo, e a tarefa sai da lista dos colegas."}),
      s(Object.assign({novo: 1}, quadro), {sel: '.and-col.financeiro .and-cd [data-and-marcar="sophia"]', acao: "Marcar como cadastrado", direto: 1, exige: 1, t: "Agora é com você", d: "Primeiro, cadastre o aluno **no Sophia**. Depois, clique em **Cadastrado**. Experimente com este aluno de exemplo."}),
      s(quadro, {sel: ".and-col.financeiro", t: "Saiu da coluna", d: "O cartão some quando a etapa é resolvida. Fica registrado **quem** marcou e **quando**."}),
      s(abre(quadro, "matricula:EX4"), {sel: ".and-fic .and-pend", t: "Omie com erro", d: "O cliente entra **sozinho** no Omie: não precisa cadastrar. Só aja se aparecer erro:", lista: ["**Sem CPF válido**: o CPF precisa ser corrigido na ficha do aluno. Se você não consegue editar, peça ao Educacional; o Cora tenta de novo sozinho", "**O Omie recusou**: leia o motivo; se cadastrar à mão, use **Marcar como feito**"]}),
      s(quadro, {t: "Contrato parado", d: "Se faltar o contrato financeiro ou a assinatura, o cartão também vem para você. Em **Resolver**, você vê o que falta, e **Abrir Contratos** leva à tela certa. Se ela não abrir para você, fale com o seu supervisor."})
    ],
    marketing: [
      s({vis: "lista", grupo: "gratis"}, {sel: '.and-lista [data-and-k="matricula:EX5"]', t: "Cursos gratuitos", d: "Quem se inscreve pelos **formulários e campanhas** aparece aqui. Você confere se a pessoa recebeu o **acesso** e o **e-mail** sem precisar perguntar. Neste exemplo, o e-mail está atrasado."}),
      s(lista, {sel: "#and-q", t: "Alguém reclamou do acesso?", d: "Se a mensagem chegou pelas redes ou por uma campanha, digite o nome da pessoa aqui: a trilha mostra o que já saiu e quando."}),
      s(lista, {sel: '.and-lista [data-and-k="matricula:EX2"] .and-trilha', t: "BotConversa e RD Station", d: "Estas duas etapas marcam no contato **o que o aluno já comprou**.", lista: ["Use essas marcações para **não oferecer** em campanha um curso que a pessoa já tem", "Etapa com erro costuma ser curso **sem etiqueta ou tag** no Mapeamento, ou telefone e e-mail errados na ficha"]}),
      irQuadro,
      s(quadro, {sel: ".and-quadro", t: "Com quem falar", d: "O Marketing não tem coluna: aqui você **consulta**, e quem marca as etapas é o setor responsável.", lista: ["**Comercial**: venda que não virou matrícula", "**Educacional**: acesso, e-mails e turmas", "**Financeiro**: contrato, Omie e Sophia"]}),
      s({vis: "lista", grupo: "turma"}, {sel: ".and-lista", t: "Turmas que vão começar", d: "Antes de divulgar uma turma, veja se o **produto já está à venda** e se a turma está pronta. Falta alguma etapa? Fale com o Educacional."})
    ]
  };
  const papel = {
    comercial: ["Dê o ganho com os dados **completos** no Pipedrive", "Acompanhe as suas vendas por aqui", "Venda parada é **sua**: corrija no Pipedrive e clique em **Reprocessar**"],
    educacional: ["Olhe a sua coluna **todos os dias**, erros primeiro", "Acesso e e-mail: **Verificar** antes de fazer à mão", "Venda parada é do Comercial: ajude quando for **matrícula ou cadastro**"],
    financeiro: ["Matrícula nova de pós ou formação: **cadastre no Sophia** e marque **Cadastrado**", "Omie entra sozinho: só aja se der **erro**", "Olhe a sua coluna **todos os dias**"],
    marketing: ["Consulte aqui se quem se inscreveu nos **cursos gratuitos** recebeu o acesso", "Antes da campanha, confira quem **já comprou** o curso, pelas etiquetas e tags", "Algo parado? O quadro mostra **com qual setor falar**"]
  };
  return ini.concat(DO[setor], [
    s(quadro, {sel: ".and-quadro .and-fa", opc: setor === "marketing" ? 1 : 0, t: "Abrir a ficha do aluno", d: "**Ficha** abre o cadastro do aluno no próprio Cora: dados, matrículas, financeiro e histórico. A venda parada não tem este botão, porque o aluno ainda não virou matrícula."}),
    s(lista, {sel: ".and-ajuda [data-and-guia]", t: "Ficou em dúvida?", d: "**Como funciona** explica todas as automações e conferências. Consulte sempre que precisar."}),
    s(Object.assign({guia: GUIA}, lista), {sel: ".and-guia .and-abas", t: "Escolha o processo", d: "Pós e formações, extensões, site, Hotmart, cursos gratuitos, movimentações e turmas. São as **mesmas etapas** da linha do tempo."}),
    s(Object.assign({guia: GUIA}, lista), {sel: ".and-guia-l li", t: "O que cada etapa explica", d: "O que acontece, **quem faz**, quando, como o Cora confere, o prazo e **o que fazer se parar**."}),
    s(lista, {sel: ".and-concl", t: "O que já terminou", d: "As concluídas saem da lista e ficam aqui até o fim do mês. Depois, o histórico continua na **ficha do aluno**, dentro da matrícula, em **Histórico**."}),
    s(lista, {fim: 1, t: "Resumo: " + SET[setor], d: "O seu papel no novo processo:", lista: papel[setor], botao: "Entendi, concluir", rever: 1})
  ]);
}

/* registra um tour por setor no motor do tour.js */
function registrar(previa){
  Object.keys(SET).forEach(k => PT.registrar("treino/" + k, {passos: passos(k), obrig: true, previa, aoFechar: async concluiu => {
    if(window.andTreino) window.andTreino(null);
    if(!concluiu){ if(!previa) popup(); return; }
    if(previa){ popup(true); return; }
    const {error} = await P.sb.rpc("treino_concluir", {p_id: PEND ? PEND.id : "solicitacoes"});
    if(error){ aviso("Não consegui registrar a conclusão. Confira a internet e conclua de novo."); popup(); return; }
    PEND = null; aviso("Treinamento concluído. Obrigado!");
  }}));
}
function aviso(t){ const d = document.createElement("div"); d.className = "ptr-av"; d.setAttribute("role", "status"); d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 5000); }

const CSS = `
.ptr{position:fixed;inset:0;z-index:2147482995;display:grid;place-items:center;padding:16px;background:rgba(4,30,29,.62);backdrop-filter:blur(3px)}
.ptr-c{width:min(600px,100%);max-height:calc(100dvh - 32px);display:flex;flex-direction:column;overflow:hidden;border-radius:22px;background:var(--superficie,#fffdf8);color:var(--texto,#073f3e);box-shadow:0 24px 70px rgba(0,0,0,.35)}
.ptr-h{padding:24px 26px 20px;color:#fff;background:linear-gradient(135deg,#073f3e 0%,#0e5a52 55%,#21776a 100%)}
.ptr-h small{font-size:12px;font-weight:800;letter-spacing:.04em;color:#9ed86b}
.ptr-h h2{margin:8px 0 6px;font-size:25px;line-height:1.2;color:#fff}
.ptr-h p{margin:0;font-size:15px;line-height:1.5;color:rgba(255,255,255,.9)}
.ptr-h{flex:none}
.ptr-b{padding:20px 26px 0;overflow:auto;min-height:0}
.ptr-b h3{margin:0 0 8px;font-size:15px}
.ptr-b ul{list-style:none;margin:0 0 18px;padding:0;display:grid;gap:8px}
.ptr-b li{padding:11px 13px;border-radius:12px;background:var(--superficie-2,#f4efe5);font-size:14px;line-height:1.5}
.ptr-b .ptr-ob{margin:0 0 16px;font-size:13.5px;line-height:1.5;color:var(--texto-suave,#4b6461)}
.ptr-a{display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end;position:sticky;bottom:0;margin:0 -26px;padding:12px 26px 20px;background:var(--superficie,#fffdf8)}
.ptr button{font:inherit;font-weight:800;font-size:14.5px;padding:11px 18px;border-radius:12px;cursor:pointer;border:1px solid var(--linha,#d9e0dd);background:transparent;color:inherit}
.ptr button.p{background:var(--marca,#21776a);border-color:var(--marca,#21776a);color:#fff}
.ptr button:focus-visible{outline:3px solid #f1ab55;outline-offset:2px}
.ptr-pv{margin:0 0 18px;padding:12px 13px;border:2px dashed var(--atencao,#f1ab55);border-radius:14px}
.ptr-pv p{margin:0 0 9px;font-size:13.5px;line-height:1.45}
.ptr-pv div{display:flex;flex-wrap:wrap;gap:6px}
.ptr-pv button{padding:8px 13px;font-size:13.5px}
.ptr-pv button[aria-pressed=true]{background:var(--texto,#073f3e);color:var(--superficie,#fff);border-color:var(--texto,#073f3e)}
.ptr-av{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483003;background:#073f3e;color:#fff;padding:12px 18px;border-radius:12px;font-weight:700;font-size:14px;max-width:calc(100vw - 32px);box-shadow:0 12px 36px rgba(0,0,0,.4)}
@media (max-width:520px){.ptr-h{padding:20px 20px 16px}.ptr-h h2{font-size:21px}.ptr-b{padding:16px 20px 0}.ptr-a button{flex:1 1 100%}.ptr-a{margin:0 -20px;padding:10px 20px 16px}}
body:has(.ptr,.ptt-bloq) .av-toast.oferta{visibility:hidden}
`;
const FAZ = {
  comercial: ["**Acompanhe as suas vendas** depois do ganho, sem precisar perguntar se o acesso saiu", "**Venda parada passa a ser do Comercial**: você vê o motivo, corrige no Pipedrive e manda reprocessar"],
  educacional: ["**A sua coluna** mostra só o que o Educacional precisa resolver, com o motivo", "Acesso e e-mail se corrigem **na própria tela**. Venda parada passa a ser do Comercial"],
  financeiro: ["A cada matrícula nova de pós ou formação, você **cadastra no Sophia** e marca aqui", "O cliente entra **sozinho no Omie**: só aja quando aparecer erro"],
  marketing: ["**Cursos gratuitos**: você vê se cada inscrito recebeu o acesso e o e-mail", "O que cada aluno **já comprou** fica marcado no BotConversa e no RD Station. Você acompanha aqui"]
};
let ESC = "";
function popup(voltou){
  document.querySelectorAll(".ptr").forEach(x => x.remove());
  if(!PEND) return;
  if(!document.getElementById("ptr-css")){ const st = document.createElement("style"); st.id = "ptr-css"; st.textContent = CSS; document.head.appendChild(st); }
  const pv = PEND.previa, setor = pv ? (ESC || "comercial") : PEND.setor, d = document.createElement("div");
  d.className = "ptr"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-labelledby", "ptr-t");
  d.innerHTML = '<div class="ptr-c"><div class="ptr-h"><small>Treinamento obrigatório · ' + SET[setor] + '</small><h2 id="ptr-t">Os projetos no Pipedrive acabaram</h2>'
    + '<p>Agora vendas, cursos gratuitos, movimentações e turmas são acompanhados num lugar só: <b>Acompanhamento das solicitações</b>, no Cora.</p></div><div class="ptr-b">'
    + (pv ? '<div class="ptr-pv"><p><b>' + (voltou ? 'Fim da prévia deste setor.' : 'Prévia: só você vê isto.') + '</b> Escolha como quem você quer ver. As pessoas não terão esta caixa nem o botão de fechar.</p><div>' + Object.keys(SET).map(k => '<button type="button" data-ptr-s="' + k + '" aria-pressed="' + (k === setor) + '">' + SET[k] + '</button>').join("") + '</div></div>' : '')
    + '<h3>O que muda para você</h3><ul>' + FAZ[setor].map(x => '<li>' + md(x) + '</li>').join("") + '<li>' + md("Cada solicitação aparece com **quem precisa agir**, o que falta e há quanto tempo") + '</li></ul>'
    + '<p class="ptr-ob">O tour leva cerca de 5 minutos e usa alunos de exemplo. Para continuar usando o Cora, é preciso ir até o fim.</p>'
    + '<div class="ptr-a">' + (pv ? '<button type="button" data-ptr-x>Fechar a prévia</button>' : '') + '<button type="button" class="p" data-ptr-i>Começar o tour</button></div></div></div>';
  d.addEventListener("click", e => {
    const b = e.target.closest("button"); if(!b) return;
    if(b.dataset.ptrS){ ESC = b.dataset.ptrS; popup(); return; }
    d.remove();
    if("ptrI" in b.dataset) PT.iniciar("treino/" + setor);
  });
  // obrigatório: o teclado não sai do pop-up
  d.addEventListener("keydown", e => { if(e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); } if(e.key !== "Tab") return; const f = [...d.querySelectorAll("button")], i = f.indexOf(document.activeElement); if(e.shiftKey && i <= 0){ e.preventDefault(); f[f.length - 1].focus(); } else if(!e.shiftKey && i === f.length - 1){ e.preventDefault(); f[0].focus(); } });
  document.body.appendChild(d); d.querySelector("[data-ptr-i]").focus({preventScroll: true});
}

window.PortalTreino = {
  /* pend = resposta de treino_pendente; meio = o tour já estava no meio e o motor vai continuar */
  abrir(pend, meio){ PEND = pend; if(!meio && !pend.previa && !SET[pend.setor]) return false; registrar(!!pend.previa); if(!meio) popup(); return true; }
};
})();
