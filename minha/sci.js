/* Feedback SCI (Situação, Comportamento, Impacto): formulário guiado do supervisor, leitura, reunião e os dois guias
   (#equipe/guia para o supervisor, #feedbacks/guia para a pessoa). Usa os helpers de index.html.
   Banco: fb_registros.sci / enviado_em (nulo = rascunho, só o autor vê) / reuniao, em supabase/sql/feedback_sci.sql.
   Enviar e remarcar passam pela Edge Function feedback-reuniao, que marca no Google Agenda dos dois. */
"use strict";
window.SCI = (() => {
const PARTES = [
  ["situacao", "S", "Situação", "Onde e quando aconteceu? Escolha um momento só.", "Descreva o momento"],
  ["comportamento", "C", "Comportamento", "O que a pessoa fez ou disse? Só o que você viu ou ouviu.", "Descreva o que aconteceu"],
  ["impacto", "I", "Impacto", "O que isso causou em você, na equipe, no aluno ou no resultado?", "Descreva o efeito"]];
const EX = {
  Desenvolvimento: {titulo: "Ex.: Dados do relatório de terça", situacao: "Na reunião de resultados de terça de manhã.", comportamento: "Você apresentou o relatório sem os números de matrículas que tínhamos combinado.", impacto: "Não conseguimos decidir a próxima turma e a decisão ficou para a outra semana.", proximo: "O que aconteceu na preparação? O que ajudaria da próxima vez?"},
  Reconhecimento: {titulo: "Ex.: Atendimento da aluna na sexta", situacao: "Na sexta à tarde, no atendimento da aluna que queria cancelar.", comportamento: "Você ouviu até o fim, explicou as opções e retornou no mesmo dia.", impacto: "Ela continuou no curso e elogiou o atendimento.", proximo: "O que você fez que funcionou? Dá para mostrar à equipe?"}};
const FONTE = "https://www.crescimentum.com.br/blog/metodo-sci";
/* lembretes enquanto escreve: ajudam, não bloqueiam */
const AVISOS = [
  [/(^|[^\p{L}])(sempre|nunca|toda vez|todas as vezes|o tempo todo)(?!\p{L})/iu, "Palavras como \"sempre\" e \"nunca\" costumam virar discussão sobre exceções. Conte uma situação só.", ["situacao", "comportamento", "impacto"]],
  [/(^|[^\p{L}])(desorganizad|irrespons[áa]ve|pregui[çc]os|desinteressad|desleixad|relapso|relapsa|grosseir|grosso|grossa|incompetent|imatur|negligent|arrogant|descomprometid|desatent)/iu, "Isso parece um julgamento sobre a pessoa. Troque pelo que ela fez, do jeito que uma câmera teria gravado.", ["situacao", "comportamento", "impacto"]],
  [/(você|vc)\s+(não se importa|não liga|não quis|quis|queria|achou que|pensou que)/iu, "Isso é uma suposição sobre a intenção. Escreva o que você viu e pergunte o motivo na conversa.", ["comportamento", "impacto"]]];
const avisoDe = (k, t) => { const a = AVISOS.find(([re, , onde]) => onde.includes(k) && re.test(t)); return a ? a[1] : ""; };
const p1 = e => String(nome(e)).split(" ")[0];
const quando = r => { const i = new Date(r.inicio), h = d => d.toLocaleTimeString("pt-BR", {hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo"}); return i.toLocaleDateString("pt-BR", {weekday: "long", day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo"}) + ", " + h(i) + " às " + h(new Date(r.fim)); };
const https = u => /^https:\/\//.test(u || "") ? u : "";

/* ---------- reunião ---------- */
function camposReuniao(r){
  const sp = r && new Date(new Date(r.inicio).getTime() - 3 * 36e5).toISOString(), min = r ? Math.round((new Date(r.fim) - new Date(r.inicio)) / 6e4) : 30, pres = r && r.onde === "Presencial";
  return '<div class="g2"><label>Dia<input type="date" name="r_dia" min="' + hojeIso() + '" value="' + (sp ? sp.slice(0, 10) : '') + '"></label><label>Horário<input type="time" name="r_hora" value="' + (sp ? sp.slice(11, 16) : '') + '"></label>'
    + '<label>Duração<select name="r_min">' + [[15, "15 min"], [30, "30 min"], [45, "45 min"], [60, "1 hora"], [90, "1h30"]].map(([v, t]) => '<option value="' + v + '"' + (v === min ? ' selected' : '') + '>' + t + '</option>').join("") + '</select></label>'
    + '<label>Onde<select name="r_onde"><option>Google Meet</option><option' + (pres ? ' selected' : '') + '>Presencial</option></select></label></div>'
    + '<label data-r-local' + (pres ? '' : ' hidden') + '>Sala ou lugar (reservado)<input type="text" name="r_local" maxlength="200" value="' + esc(r && r.local || "") + '" placeholder="Ex.: Sala de reuniões"></label>';
}
/* confere os campos e chama a Edge Function; devolve {ok}, {msg} ou {ocupado} */
async function marcar(id, F, mesmo){
  const {data, error} = await sb.functions.invoke("feedback-reuniao", {body: {id, inicio: F.r_dia.value + "T" + F.r_hora.value + ":00-03:00", minutos: +F.r_min.value, onde: F.r_onde.value, local: F.r_local.value.trim(), mesmo_ocupado: !!mesmo}});
  if(error) return {msg: "Não consegui falar com o Google Agenda. Tente de novo em alguns minutos."};
  if(data && data.ocupado) return {ocupado: data.ocupado, msg: (data.ocupado.length > 1 ? data.ocupado.join(" e ") + " já têm" : data.ocupado[0] + " já tem") + " compromisso nesse horário. Troque o horário ou clique de novo para marcar mesmo assim."};
  return data && data.ok ? {ok: true, reuniao: data.reuniao} : {msg: (data && data.erro) || "Não consegui enviar."};
}
const faltaReuniao = F => !F.r_dia.value || !F.r_hora.value ? "Escolha o dia e o horário da reunião." : new Date(F.r_dia.value + "T" + F.r_hora.value + ":00-03:00") < new Date() ? "Esse dia e horário já passaram." : "";

/* ---------- formulário ---------- */
function form(email, f, teste){
  f = f || {titulo: "", sci: {tom: "Desenvolvimento", quando: hojeIso()}}; const enviado = !!f.enviado_em, s = f.sci || {}, quem = teste ? "Ana (fictícia)" : nome(email), pn = quem.split(" ")[0]; let id = f.id, anexos = f.anexos || [], mesmo = "";
  dlg('<form id="f-sci" novalidate><div style="display:flex;flex-direction:column;gap:12px"><div class="hd"><div><h2>Feedback SCI · ' + esc(quem) + '</h2></div><button type="button" class="x" data-x aria-label="Fechar">×</button></div>'
    + (teste ? '<div class="sci-av">Perfil de teste: preencha à vontade, nada é salvo nem enviado.</div>' : '')
    + '<p class="meta" style="margin:0">' + (enviado ? esc(pn) + ' já recebeu este feedback. O texto anterior fica no histórico.' : 'Enquanto for rascunho, só você vê. Dúvida em como escrever?') + ' <a class="sci-lk" href="#equipe/guia" target="_blank">Abrir o guia</a></p>'
    + '<fieldset class="sci-tom" aria-label="Objetivo do feedback">' + [["Desenvolvimento", "Desenvolver", "algo a ajustar"], ["Reconhecimento", "Reconhecer", "algo a repetir"]].map(([v, t, d]) => '<label><input type="radio" name="tom" value="' + v + '"' + ((s.tom || "Desenvolvimento") === v ? ' checked' : '') + '><span>' + t + '<small>' + d + '</small></span></label>').join("") + '</fieldset>'
    + '<div class="g2"><label>Assunto<input type="text" name="titulo" maxlength="160" value="' + esc(f.titulo) + '"></label><label>Quando aconteceu<input type="date" name="quando" max="' + hojeIso() + '" value="' + esc(s.quando || "") + '"></label></div>'
    + PARTES.map(([k, l, n, d, r]) => '<div class="sci-b"><div class="cab"><span class="sci-l" aria-hidden="true">' + l + '</span><span><b>' + n + '</b><small>' + d + '</small></span></div><textarea name="' + k + '" aria-label="' + n + ': ' + r + '">' + esc(s[k] || "") + '</textarea><p class="sci-ex" data-ex="' + k + '"></p><div class="sci-av" data-av="' + k + '" role="status" hidden></div></div>').join("")
    + '<label>Pergunta ou ideia para a conversa (opcional)<textarea name="proximo" style="min-height:60px">' + esc(s.proximo || "") + '</textarea></label><p class="sci-ex" data-ex="proximo" style="margin-top:-6px"></p>'
    + '<label>Anexos (opcional)<input type="file" name="arq" multiple></label>'
    + (enviado ? '' : '<div class="sci-b"><div class="cab"><span class="sci-l">' + P.icon("cal").replace("<svg", '<svg width="18" height="18"') + '</span><span><b>Reunião de feedback</b><small>Entra no seu Google Agenda e no de ' + esc(pn) + ', sem o conteúdo do feedback.</small></span></div>' + camposReuniao(null) + '</div>')
    + '<div class="msg" id="sci-msg" role="alert"></div><div class="ac"><span class="dir" style="flex-wrap:wrap;justify-content:flex-end">' + (enviado ? '<button class="btn" type="button" data-x>Cancelar</button><button class="btn primary" type="submit" value="salvar">Salvar</button>' : '<button class="btn" type="submit" value="salvar">Salvar rascunho</button><button class="btn primary" type="submit" value="enviar">Enviar e marcar reunião</button>') + '</span></div></div></form>');
  const el = $("f-sci"), F = el.elements, msg = t => { $("sci-msg").textContent = t || ""; };
  const exemplos = () => { const x = EX[F.tom.value] || EX.Desenvolvimento; el.querySelectorAll("[data-ex]").forEach(p => { p.innerHTML = '<b>Exemplo:</b> ' + esc(x[p.dataset.ex]); }); F.titulo.placeholder = x.titulo; };
  const lembrar = k => { const a = el.querySelector('[data-av="' + k + '"]'), t = avisoDe(k, F[k].value); a.hidden = !t; if(a.textContent !== t) a.textContent = t; };
  exemplos(); PARTES.forEach(x => lembrar(x[0]));
  el.addEventListener("input", e => { if(PARTES.some(x => x[0] === e.target.name)) lembrar(e.target.name); });
  el.addEventListener("change", e => { if(e.target.name === "tom") exemplos(); if(e.target.name === "r_onde") el.querySelector("[data-r-local]").hidden = e.target.value !== "Presencial"; });
  el.onsubmit = async e => {
    e.preventDefault(); const enviar = !!e.submitter && e.submitter.value === "enviar", bts = el.querySelectorAll("[type=submit]"), trava = v => bts.forEach(b => b.disabled = v); msg("");
    const v = k => F[k].value.trim(), titulo = v("titulo");
    if(!titulo){ msg("Escreva o assunto."); F.titulo.focus(); return; }
    if(enviar || enviado){ const falta = PARTES.find(x => !v(x[0])); if(falta){ msg("Falta preencher: " + falta[2] + "."); F[falta[0]].focus(); return; } }
    if(enviar){ const m = faltaReuniao(F); if(m){ msg(m); F.r_dia.focus(); return; } }
    if(teste){ fechar(); toast(enviar ? "Perfil de teste: aqui o feedback seria enviado e a reunião marcada." : "Perfil de teste: nada foi salvo."); return; }
    trava(true);
    try{
      const campos = {titulo, sci: {tom: F.tom.value, quando: F.quando.value || null, situacao: v("situacao"), comportamento: v("comportamento"), impacto: v("impacto"), proximo: v("proximo")}};
      if(!id){ const {data, error} = await sb.from("fb_registros").insert(Object.assign(campos, {tipo: "Feedback SCI", texto: "-", data_conversa: hojeIso(), pessoa: email, autor: S.me})).select("id").single(); if(error) throw error; id = data.id; }
      else { const {error} = await sb.from("fb_registros").update(campos).eq("id", id); if(error) throw error; }
      const arqs = [...(F.arq.files || [])], falhou = [];
      for(const a of arqs){ const cam = id + "/" + Date.now().toString(36) + "-" + a.name.replace(/[^\w.\-]+/g, "_"); const {error} = await sb.storage.from("feedbacks").upload(cam, a, {contentType: a.type || "application/octet-stream"}); if(error) falhou.push(a.name); else anexos = anexos.concat({caminho: cam, nome: a.name, tipo: a.type, tamanho: a.size}); }
      if(arqs.length){ F.arq.value = ""; const {error} = await sb.from("fb_registros").update({anexos}).eq("id", id); if(error) throw error; }
      if(falhou.length){ msg("O texto foi salvo, mas não consegui anexar: " + falhou.join(", ") + ". Escolha o arquivo de novo ou continue sem ele."); trava(false); return; }
      if(enviar){
        const hora = F.r_dia.value + F.r_hora.value + F.r_min.value, r = await marcar(id, F, mesmo === hora);
        if(!r.ok){ mesmo = r.ocupado ? hora : ""; msg(r.msg + (r.ocupado ? "" : " O feedback ficou salvo como rascunho.")); trava(false); return; }
        toast("Enviado. A reunião está na agenda de vocês dois.");
      } else toast(enviado ? "Feedback salvo." : "Rascunho salvo. Só você vê.");
      fechar(); await render();
    }catch(er){ msg("Não salvou: " + (er.message || er)); trava(false); }
  };
}
function dlgRemarcar(f){
  let mesmo = "";
  dlg('<form id="f-rem" novalidate style="display:flex;flex-direction:column;gap:12px"><div class="hd"><h2>Remarcar reunião · ' + esc(nome(f.pessoa)) + '</h2><button type="button" class="x" data-x aria-label="Fechar">×</button></div><p class="meta" style="margin:0">O horário muda na agenda dos dois e ' + esc(p1(f.pessoa)) + ' é avisado(a).</p><div class="sci-b">' + camposReuniao(f.reuniao) + '</div><div class="msg" id="sci-msg" role="alert"></div><div class="ac"><span class="dir"><button class="btn" type="button" data-x>Cancelar</button><button class="btn primary" type="submit">Remarcar</button></span></div></form>');
  const el = $("f-rem"), F = el.elements;
  F.r_onde.onchange = () => { el.querySelector("[data-r-local]").hidden = F.r_onde.value !== "Presencial"; };
  el.onsubmit = async e => {
    e.preventDefault(); const m = faltaReuniao(F); $("sci-msg").textContent = m; if(m) return;
    const b = el.querySelector("[type=submit]"), hora = F.r_dia.value + F.r_hora.value + F.r_min.value; b.disabled = true;
    const r = await marcar(f.id, F, mesmo === hora);
    if(!r.ok){ mesmo = r.ocupado ? hora : ""; $("sci-msg").textContent = r.msg; b.disabled = false; return; }
    toast("Reunião remarcada."); abrirFeedback(f.id);
  };
}
function dlgCombinados(f){
  dlg('<form id="f-comb" style="display:flex;flex-direction:column;gap:12px"><div class="hd"><h2>Combinados da conversa</h2><button type="button" class="x" data-x aria-label="Fechar">×</button></div><p class="meta" style="margin:0">Registre depois da conversa o que vocês dois decidiram. Cada linha vira uma tarefa em Minhas tarefas de ' + esc(p1(f.pessoa)) + '.</p>'
    + '<label>Combinados (um por linha)<textarea name="c" required placeholder="Ex.: Conferir os números de matrícula na véspera da reunião"></textarea></label><label>Prazo (opcional)<input type="date" name="prazo" min="' + hojeIso() + '"></label><div class="msg" id="sci-msg" role="alert"></div><div class="ac"><span class="dir"><button class="btn" type="button" data-x>Cancelar</button><button class="btn primary" type="submit">Salvar combinados</button></span></div></form>');
  $("f-comb").onsubmit = async e => {
    e.preventDefault(); const F = e.target.elements, l = F.c.value.split("\n").map(x => x.trim()).filter(Boolean), b = e.target.querySelector("[type=submit]"); if(!l.length) return; b.disabled = true;
    const {error} = await sb.from("minha_tarefas").insert(l.map(t => ({dono: f.pessoa, criada_por: S.me, titulo: t.slice(0, 200), prazo: F.prazo.value || null, feedback_id: f.id})));
    if(error){ $("sci-msg").textContent = "Não salvou: " + error.message; b.disabled = false; return; }
    toast("Combinados registrados."); abrirFeedback(f.id);
  };
}
async function excluir(f){
  if(f.anexos && f.anexos.length) await sb.storage.from("feedbacks").remove(f.anexos.map(a => a.caminho));
  const {error} = await sb.from("fb_registros").delete().eq("id", f.id);
  if(error){ toast("Não excluiu: " + error.message); return; } toast("Rascunho excluído."); fechar(); render();
}

/* ---------- leitura (dentro de abrirFeedback) ---------- */
function corpo(f){
  const s = f.sci || {}, r = f.reuniao, link = r && https(r.link), ag = r && https(r.agenda_link), autor = f.autor === S.me;
  return (r ? '<div class="sci-reu">' + P.icon("cal") + '<span><b>' + esc(quando(r)) + '</b><small>' + esc(r.onde + (r.local ? " · " + r.local : "")) + '</small></span>' + (link ? '<a class="btn sm" href="' + esc(link) + '" target="_blank" rel="noopener">Entrar no Meet</a>' : '') + (autor && ag ? '<a class="sci-lk" href="' + esc(ag) + '" target="_blank" rel="noopener">Ver na agenda</a>' : '') + (autor ? '<button class="btn sm" type="button" id="b-remarcar">Remarcar</button>' : '') + '</div>' : '')
    + '<div class="sci-ler">' + PARTES.map(([k, l, n]) => '<div class="p"><span class="sci-l" aria-hidden="true">' + l + '</span><div><b>' + n + (k === "situacao" && s.quando ? ' · ' + dBr(s.quando) : '') + '</b><p>' + esc(s[k] || "Ainda não preenchido.") + '</p></div></div>').join("")
    + (s.proximo ? '<div class="p"><span class="sci-l" aria-hidden="true">?</span><div><b>Para conversarmos</b><p>' + esc(s.proximo) + '</p></div></div>' : '') + '</div>'
    + (f.pessoa === S.me ? '<a class="sci-lk" href="#feedbacks/guia">Como funciona o feedback?</a>' : '');
}
/* botões do rascunho e do enviado */
const acoes = f => f.autor !== S.me ? '' : !f.enviado_em ? '<span class="tag">Rascunho · só você vê</span><span class="dir"><button class="btn sm" type="button" id="b-excluir">Excluir</button><button class="btn primary sm" type="button" id="b-editar">Continuar e enviar</button></span>' : '';
function ligar(f){
  const on = (id, fn) => { const b = $(id); if(b) b.onclick = fn; };
  on("b-remarcar", () => dlgRemarcar(f)); on("b-comb", () => dlgCombinados(f));
  on("b-excluir", e => { const b = e.currentTarget; if(b.dataset.ok){ b.disabled = true; excluir(f); } else { b.dataset.ok = "1"; b.textContent = "Confirmar exclusão"; } });
}

/* ---------- guias ---------- */
const passo = (l, t, h) => '<div class="passo"><span class="sci-l" aria-hidden="true">' + l + '</span><div><h3>' + t + '</h3><p>' + h + '</p></div></div>';
const cartao = (ic, t, h) => '<section class="mi-card"><h2>' + P.icon(ic) + t + '</h2>' + h + '</section>';
const fonte = '<p class="fonte">Método SCI (em inglês, SBI), do Center for Creative Leadership. Para ler mais: <a href="' + FONTE + '" target="_blank" rel="noopener">artigo da Crescimentum</a>.</p>';
function guiaSupervisor(){
  document.title = "Guia do feedback SCI · CORA Wainer";
  $("main").innerHTML = '<nav class="crumbs"><a href="../">Início</a><span>›</span><a href="#supervisor">Área do supervisor</a><span>›</span><a href="#equipe">Feedbacks da equipe</a><span>›</span><span>Guia</span></nav>'
    + '<div class="sci-g"><div class="mi-top"><div><h1>Guia do feedback SCI</h1><p>Como preparar, enviar e conduzir a conversa com a sua equipe.</p></div><button class="btn primary" type="button" data-sup-sci>+ Feedback SCI</button></div>'
    + cartao("compass", "As três partes", '<p>O SCI separa o que aconteceu do que você achou. Assim a conversa fica sobre um fato, e não sobre a personalidade de alguém. Serve para corrigir e também para reconhecer.</p>'
      + passo("S", "Situação", "Diga quando e onde foi. Um momento só: \"na reunião de terça\", não \"nas reuniões\".")
      + passo("C", "Comportamento", "Conte o que a pessoa fez ou disse. Faça o teste da câmera: se um vídeo não mostraria, é interpretação sua.")
      + passo("I", "Impacto", "Explique o que mudou por causa disso: no trabalho, no aluno, na equipe ou em você. Sem aumentar. Se for uma impressão sua, diga que é."))
    + cartao("edit", "Do julgamento para o fato", '<table><thead><tr><th>Em vez de</th><th>Escreva</th></tr></thead><tbody>'
      + [["Você é desorganizado.", "Os arquivos da turma chegaram sem a data e sem o nome da versão."], ["Você nunca responde os alunos.", "Na quarta, três alunos ficaram sem resposta até o fim do dia."], ["Você não se importa com o prazo.", "O relatório combinado para sexta chegou na segunda."], ["Bom trabalho!", "No atendimento de sexta, você explicou as opções com calma e a aluna decidiu continuar."]].map(x => '<tr><td>' + x[0] + '</td><td>' + x[1] + '</td></tr>').join("") + '</tbody></table>')
    + cartao("check", "Passo a passo no CORA Wainer", '<ol><li>Em <b>Feedbacks da equipe</b>, clique em <b>+ Feedback SCI</b> e escolha a pessoa.</li><li>Marque se é para <b>desenvolver</b> ou <b>reconhecer</b>. Os exemplos do formulário mudam junto.</li><li>Preencha S, C e I. Um aviso laranja aparece se a frase parecer generalização, julgamento ou suposição. Ele só lembra, não bloqueia.</li><li>Não terminou? <b>Salvar rascunho</b>. Só você vê.</li><li>Escolha dia, horário e lugar da reunião e clique em <b>Enviar e marcar reunião</b>. A pessoa recebe o aviso, já pode ler o texto, e a reunião entra no Google Agenda dos dois.</li><li>Depois da conversa, abra o feedback e clique em <b>Registrar combinados</b>. Cada um vira uma tarefa da pessoa.</li></ol>')
    + cartao("cal", "Antes de enviar", '<ul><li>A pessoa lê o texto <b>antes</b> da reunião. Marque a conversa para o mesmo dia ou o dia seguinte, para ela não ficar esperando.</li><li>Releia como se fosse para você. Está claro e respeitoso?</li><li>Dê o feedback perto do acontecimento, mas não no calor de um conflito.</li><li>Escolha um lugar reservado. Correção nunca na frente dos outros.</li><li>Um assunto por feedback.</li><li>Não escreva dados de saúde nem da vida pessoal.</li></ul>')
    + cartao("chat", "Durante a conversa", '<ol><li><b>Abra com o motivo.</b> "Quero conversar sobre a reunião de terça."</li><li><b>Conte S, C e I com as suas palavras,</b> sem ler o texto.</li><li><b>Pare e escute.</b> "Como você viu essa situação?" "Tem algo que eu não sei?"</li><li><b>Construam juntos o próximo passo.</b> "O que ajudaria da próxima vez?" "O que você precisa de mim?"</li><li><b>Feche com um combinado:</b> o que muda, até quando e quando vocês voltam ao assunto.</li></ol>')
    + cartao("alert", "Se a conversa ficar difícil", '<ul><li><b>A pessoa discorda.</b> Escute a versão dela e volte aos fatos. Vocês podem ver o impacto de formas diferentes e ainda combinar o próximo passo.</li><li><b>Apareceu uma informação nova.</b> Corrija o registro em <b>Editar</b>. A versão anterior fica guardada.</li><li><b>A pessoa se emocionou.</b> Faça uma pausa e ofereça continuar outro dia. O botão <b>Remarcar</b> muda a agenda dos dois.</li></ul>')
    + cartao("target", "Depois", '<ul><li>Acompanhe os combinados e volte ao assunto na data marcada.</li><li>Melhorou? Registre um feedback de reconhecimento.</li><li>O SCI ajuda na avaliação de desempenho, mas não substitui os critérios dela.</li></ul>')
    + '<p><a class="sci-lk" href="#feedbacks/guia">Ver a explicação que a sua equipe recebe</a></p>' + fonte + '</div>';
}
function guiaPessoa(){
  document.title = "Como funciona o feedback · CORA Wainer";
  $("main").innerHTML = '<nav class="crumbs"><a href="../">Início</a><span>›</span><a href="#tarefas">Minha área</a><span>›</span>' + (S.info.feedbacks ? '<a href="#feedbacks">Meus feedbacks</a><span>›</span>' : '') + '<span>Como funciona</span></nav>'
    + '<div class="sci-g"><div class="mi-top"><div><h1>Como funciona o feedback</h1><p>É uma conversa entre você e o seu supervisor sobre algo que aconteceu no trabalho.</p></div></div>'
    + cartao("compass", "O que você vai ler", '<p>Todo feedback tem três partes. Pode ser um elogio ou algo para melhorar.</p>'
      + passo("S", "Situação", "Quando e onde aconteceu.") + passo("C", "Comportamento", "O que você fez ou disse. Fala do fato, não de quem você é.") + passo("I", "Impacto", "O que isso causou."))
    + cartao("sparkle", "Um exemplo", '<p><b>Situação:</b> na sexta à tarde, no atendimento de uma aluna que queria cancelar.<br><b>Comportamento:</b> você ouviu até o fim, explicou as opções e retornou no mesmo dia.<br><b>Impacto:</b> ela continuou no curso e elogiou o atendimento.</p>')
    + cartao("check", "O que acontece", '<ol><li>Você recebe um aviso no CORA Wainer e um convite no Google Agenda.</li><li>Abra em <b>Minha área › Meus feedbacks</b> e leia com calma.</li><li>Clique em <b>Li e estou ciente</b>. Isso só confirma que você leu, <b>não quer dizer que concorda</b>.</li><li>Na reunião, vocês conversam e decidem juntos o próximo passo.</li><li>O que ficar combinado aparece em <b>Minhas tarefas</b>.</li></ol>')
    + cartao("chat", "Na conversa, você pode", '<ul><li>Contar como você viu a situação.</li><li>Pedir um exemplo, se algo não ficou claro.</li><li>Discordar. Explique o seu lado.</li><li>Dizer do que precisa para fazer diferente.</li></ul><p style="margin-top:10px">Se preferir escrever, use os comentários do próprio feedback. Se não puder no horário, avise o seu supervisor para remarcar.</p>')
    + cartao("shield", "Quem vê", '<p>Só você e o seu supervisor. O convite da agenda não mostra o conteúdo.</p>') + fonte + '</div>';
}
return {form, corpo, acoes, ligar, guiaSupervisor, guiaPessoa};
})();
