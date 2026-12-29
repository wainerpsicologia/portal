/* ---------- Movimentações de matrícula pelo CORA Wainer ----------
   Cancelamento, trancamento, transferência, retenção e regularização nascem aqui (ficha do aluno › Matrículas ›
   "Registrar movimentação", ou Educacional › Novos › Nova movimentação). O pedido vai para cora_mov_pedidos (RPC cora_mov_registrar).
   Desde a migração (21/12/2026) o banco aplica na hora (gatilho cora_mov_pedido_aplicar → cora_mov_aplicar_pedido → cora_mov_espelhar
   grava a linha em movimentacoes → regra cora_mov_aplicar muda a matrícula); o Pipedrive fica com o n8n só se cora_mov_cfg.pipedrive_auto.
   Antes da migração: o n8n
   "CORA · Movimentações do CORA Wainer → CORA, Pipedrive e financeiro" grava no CORA (planilha/AppSheet), atualiza o
   Pipedrive e, com o CORA gravado, o Supabase cria a tarefa "Atualizar no Sophia" para o financeiro e manda o e-mail.
   Tela de acompanhamento: Alunos › Movimentações pelo CORA Wainer (#mov-pedidos).
   Permissão para registrar: educacional.movimentar. Ver: educacional.alunos (ou financeiro). */
const movPode = () => !!EU && P.tem(EU.permissoes, "educacional.movimentar");
const MOV_MOTIVOS = ["Indisponibilidade de tempo", "Financeiro", "Questões pessoais", "Saúde", "Insatisfação", "Não se adaptou", "Falta de identificação com o curso", "Desistência em até 7 dias após a compra", "Mudança de turma ou polo", "Outros"];
const MOV_SOLUCOES = ["Decisão revertida", "Congelamento de parcelas", "Reparcelamento", "Desconto", "Reparcelamento + Congelamento Parcelas", "Extensão de contabilização de frequência", "Outra"];
const MOV_TIPOS = {
  Cancelamento: {ic: "✕", txt: "O aluno sai do curso.", pode: s => /ativ|tranc/i.test(s)},
  Trancamento: {ic: "⏸", txt: "Pausa de até 18 meses a partir da data do trancamento.", pode: s => /ativ/i.test(s)},
  "Transferência": {ic: "⇄", txt: "Muda de turma, polo ou curso. A matrícula atual fica Transferida e nasce uma nova na turma de destino.", pode: s => /ativ|tranc/i.test(s)},
  "Retenção": {ic: "🤝", txt: "O aluno pediu para sair ou trancar, mas ficou com um acordo.", pode: s => /ativ|tranc/i.test(s)},
  "Regularização": {ic: "▶", txt: "Volta do trancamento: a matrícula fica Ativa de novo.", pode: s => /tranc/i.test(s)}
};
const MOV_SIT = {"Na fila": "a", "Processando": "a", "Aguardando negócio": "r", "Erro": "r", "Concluído": "v"};
const movMat = m => m["IDMatrícula"] || m.IDMatricula || "";
const movToast = t => toastPd(t);
const movAberto = x => x && x.situacao !== "Concluído";

/* bloco no cartão da matrícula (ficha do aluno) */
function movBloco(m, pedidos){
  const id = movMat(m), ab = (pedidos || []).find(x => x.id_matricula === id && movAberto(x));
  if(ab) return '<div class="mbloco mov-and"><b>Movimentação pelo CORA Wainer</b><span>' + esc(ab.tipo) + ' · ' + pill(ab.situacao) + (ab.situacao === "Aguardando negócio" ? ' <button type="button" class="lk" data-movped="' + ab.id + '" style="display:inline">escolher o negócio</button>' : ab.situacao === "Erro" ? ' <button type="button" class="lk" data-movped="' + ab.id + '" style="display:inline">ver o erro</button>' : ' <small class="hint">o CORA atualiza em alguns minutos</small>') + '</span></div>';
  const sophia = (pedidos || []).find(x => x.id_matricula === id && x.situacao === "Concluído" && !x.sophia_ok);
  let h = sophia ? '<div class="mbloco"><b>Sophia</b><span>' + pill("Aguardando o financeiro") + ' ' + esc(sophia.tipo) + ' de ' + fds(sophia.data_evento) + '</span></div>' : '';
  if(movPode() && Object.values(MOV_TIPOS).some(t => t.pode(m.StatusMatricula || ""))) h += '<div class="pd-acoes" style="margin:0"><button type="button" class="btn" data-mov="' + esc(id) + '">Registrar movimentação</button></div>';
  return h;
}

/* formulário */
function formMov(id){
  const A = ALU.dados; if(!A) return;
  const m = A.mats.find(x => movMat(x) === id); if(!m) return;
  const st = m.StatusMatricula || "", tipos = Object.entries(MOV_TIPOS).filter(([, t]) => t.pode(st));
  const hojeIso = iso(new Date());
  $("dlg").innerHTML = '<div class="dlg pd-ficha mov-ficha"><h2>Registrar movimentação</h2><p class="hint" style="margin:0 0 12px">' + esc(A.a.NomeCompleto || "") + ' · ' + esc(cursoNome(m.IDCurso)) + ' · ' + esc(turmaNome(m.IDTurma)) + ' · ' + esc(st) + '</p>'
    + '<form class="pd-form" id="mov-form"><div class="mov-tipos">' + tipos.map(([k, t], i) => '<label class="mov-tipo"><input type="radio" name="tipo" value="' + esc(k) + '"' + (i === 0 ? ' checked' : '') + '><span><b>' + t.ic + ' ' + esc(k) + '</b><small>' + esc(t.txt) + '</small></span></label>').join("") + '</div>'
    + '<div id="mov-campos"></div>'
    + '<div class="mov-efeito" id="mov-efeito"></div>'
    + '<div class="pd-acoes"><button class="btn" type="button" data-fechar="1">Cancelar</button><button class="btn primary" type="submit">Registrar</button></div></form></div>';
  const f = $("mov-form");
  const campos = () => {
    const t = f.tipo.value, opt = (l, sel) => l.map(x => '<option' + (x === sel ? ' selected' : '') + '>' + esc(x) + '</option>').join("");
    const data = rot => '<label>' + rot + '<input name="data" type="date" required value="' + hojeIso + '"></label>';
    const obs = '<label>Observações <small class="hint">(vão para o CORA, o Pipedrive e o financeiro)</small><textarea name="detalhamento" rows="3"></textarea></label>';
    const din = (k, r) => '<label>' + r + '<input name="' + k + '" inputmode="decimal" placeholder="R$ 0,00"></label>';
    const motivo = '<label>Motivo<select name="motivo" required><option value="">Escolha…</option>' + opt(MOV_MOTIVOS) + '</select></label>';
    const pedido = '<label>Por quê<select name="a_pedido"><option value="true">A pedido do aluno (o acesso é retirado)</option><option value="false">Por inadimplência (o aluno mantém o acesso)</option></select></label>';
    let h = "";
    if(t === "Cancelamento") h = '<div class="pd-g2">' + data("Data do cancelamento") + motivo + '</div>' + pedido + '<div class="pd-g2">' + din("valor_curso", "Valor do curso") + din("valor_recebido", "Valor já recebido") + din("valor_multa", "Multa") + din("valor_aberto", "Valor em aberto") + '</div>' + obs;
    if(t === "Trancamento") h = '<div class="pd-g2">' + data("Data do trancamento") + motivo + '</div>' + pedido + '<div class="pd-g2">' + din("taxa", "Taxa de trancamento") + '</div><p class="hint" style="margin:0">Prazo máximo de trancamento: 18 meses a partir desta data.</p>' + obs;
    if(t === "Transferência"){
      const ts = (D.turmas || []).filter(x => x.IDTurma !== m.IDTurma && !/hist|encerr|conclu|cancel/i.test(x.SituacaoTurma || ""));
      const grupos = {}; ts.forEach(x => { const c = cursoNome(x.IDCurso); (grupos[c] = grupos[c] || []).push(x); });
      const ordem = Object.keys(grupos).sort((a, b) => (b === cursoNome(m.IDCurso)) - (a === cursoNome(m.IDCurso)) || a.localeCompare(b, "pt-BR"));
      h = '<label>Turma de destino<select name="turma_destino" required><option value="">Escolha…</option>' + ordem.map(c => '<optgroup label="' + esc(c) + '">' + grupos[c].sort((a, b) => String(turmaNome(a.IDTurma)).localeCompare(String(turmaNome(b.IDTurma)), "pt-BR")).map(x => '<option value="' + esc(x.IDTurma) + '">' + esc(cursoTurma(x.IDTurma, x.IDCurso)) + (x.SituacaoTurma ? ' · ' + esc(x.SituacaoTurma) : '') + '</option>').join("") + '</optgroup>').join("") + '</select></label>'
        + '<div class="pd-g2">' + data("Data da transferência") + '<label>Veio de uma retenção?<select name="pedido_original"><option value="">Não, o aluno pediu a transferência</option><option value="Cancelamento">Sim, ele pediu cancelamento</option><option value="Trancamento">Sim, ele pediu trancamento</option></select></label></div>'
        + '<p class="hint" style="margin:0">No Pipedrive, o negócio atual fica com a matrícula Cancelada e nasce um negócio novo para a turma de destino, do Acadêmico Wainer, para preencher os dados e passar para Contrato.</p>' + obs;
    }
    if(t === "Retenção") h = '<div class="pd-g2"><label>O que o aluno pediu<select name="pedido_original" required><option value="Cancelamento">Cancelamento</option><option value="Trancamento">Trancamento</option></select></label>' + data("Data da retenção") + '</div>'
      + '<label>Solução combinada<select name="solucao" required><option value="">Escolha…</option>' + opt(MOV_SOLUCOES) + '</select></label>'
      + '<div class="pd-g2">' + din("valor_mes", "Valor mensal negociado") + din("valor_total", "Valor total a entrar") + '</div>'
      + '<p class="hint" style="margin:0">Se a solução for transferência de turma ou curso, escolha <b>Transferência</b> e marque que veio de uma retenção. "Decisão revertida" (sem mudança no financeiro) não vai para o financeiro.</p>' + obs;
    if(t === "Regularização") h = '<div class="pd-g2">' + data("Data do retorno") + '</div>' + (m.DataTrancamento ? '<p class="hint" style="margin:0">Trancada desde ' + fds(m.DataTrancamento) + '.</p>' : '') + obs;
    $("mov-campos").innerHTML = h;
    efeito();
  };
  const efeito = () => {
    const t = f.tipo.value, sol = f.solucao ? f.solucao.value : "";
    const cora = {Cancelamento: "matrícula fica <b>Cancelada</b>", Trancamento: "matrícula fica <b>Trancada</b>", "Transferência": "matrícula fica <b>Transferida</b> e nasce uma nova, <b>Ativa</b>, na turma de destino", "Retenção": "registra a retenção; a matrícula continua como está", "Regularização": "matrícula volta a ficar <b>Ativa</b> e o trancamento fica Regularizado"}[t];
    const pd = {Cancelamento: "negócio dado como <b>perdido</b>, Status da Matrícula Cancelada e anotação", Trancamento: "Status da Matrícula Trancada e anotação", "Transferência": "Status da Matrícula Cancelada no negócio atual, anotação e <b>negócio novo</b> do Acadêmico Wainer", "Retenção": "anotação no negócio", "Regularização": "Status da Matrícula Ativa e anotação"}[t];
    const fin = t === "Retenção" && /^decis/i.test(sol) ? "não vai para o financeiro (sem mudança financeira)" : "e-mail para o financeiro e tarefa <b>Atualizar no Sophia</b> para a equipe";
    $("mov-efeito").innerHTML = '<b>O que acontece ao registrar</b><ul><li><b>CORA:</b> ' + cora + '.</li><li><b>Pipedrive:</b> ' + pd + '.</li><li><b>Financeiro:</b> ' + fin + '.</li></ul>';
  };
  f.addEventListener("change", e => { if(e.target.name === "tipo") campos(); else efeito(); });
  f.addEventListener("submit", async e => {
    e.preventDefault();
    const g = k => f[k] ? String(f[k].value || "").trim() : "";
    const t = g("tipo");
    const p = {tipo: t, id_matricula: id, data: g("data"), motivo: g("motivo") || null, detalhamento: g("detalhamento") || null,
      pedido_original: g("pedido_original") || null, solucao: g("solucao") || null, turma_destino: g("turma_destino") || null,
      a_pedido: f.a_pedido ? f.a_pedido.value === "true" : null, valores: {}};
    ["valor_curso", "valor_recebido", "valor_multa", "valor_aberto", "taxa", "valor_mes", "valor_total"].forEach(k => { if(g(k)) p.valores[k] = g(k); });
    if(t === "Cancelamento" && !confirm("Confirmar o cancelamento de " + (A.a.NomeCompleto || "") + " em " + cursoNome(m.IDCurso) + "? A matrícula fica Cancelada na hora.")) return;
    const b = f.querySelector("button[type=submit]"); b.disabled = true; b.textContent = "Registrando…";
    const r = await sb.rpc("cora_mov_registrar", {p});
    if(r.error){ b.disabled = false; b.textContent = "Registrar"; movToast(r.error.message); return; }
    // depois da migração (21/12/2026) o banco aplica na hora (cora_mov_aplicar_pedido); o Pipedrive depende de cora_mov_cfg.pipedrive_auto
    const {data: ped} = await sb.from("cora_mov_pedidos").select("situacao,etapas,erro").eq("id", r.data).maybeSingle();
    const et = (ped && ped.etapas) || {}, feito = et.cora && et.cora.ok;
    $("dlg").close();
    movToast(!feito ? t + " registrado. O CORA, o Pipedrive e o financeiro são atualizados em alguns minutos."
      : ped.erro ? t + " registrado, mas com aviso: " + ped.erro
      : t + " aplicado na matrícula." + (et.tarefa && et.tarefa.ok ? " O financeiro recebeu a tarefa do Sophia." : "") + (et.pipedrive && et.pipedrive.ok === false ? " Atualize o negócio no Pipedrive à mão." : " O Pipedrive é atualizado em alguns minutos."));
    ALU.dados = null; render(true);
  });
  campos();
  $("dlg").showModal();
}

/* ---------- etapas de cada movimentação (mesma régua do Acompanhamento das solicitações: cora_andamento) ----------
   1 Registrada · 2 Matrícula atualizada · 3 Pipedrive · 4 Tarefa do financeiro · 5 Sophia atualizado.
   Situação de cada etapa: ok feita · pe pendente no prazo · at atrasada · er erro · na não se aplica.
   Marcações à mão: cora_andamento_marcas (RPC cora_andamento_marcar, permissão educacional.novos).
   Prazos: cora_andamento_prazos (padrão abaixo quando a pessoa não pode ler a tabela). */
const MV_PRAZO = {mov_cora: 1, mov_tarefa: 24, mov_pipedrive: 24, mov_sophia: 120};
const MV_ST = {ok: ["Feita", "✓"], pe: ["Pendente", "•"], at: ["Atrasada", "!"], er: ["Com erro", "!"], na: ["Não se aplica", "–"], sr: ["Sem registro", "?"]};
const MV_GERAL = {er: ["Com erro", "r"], at: ["Atrasada", "a"], pe: ["Em andamento", "c"], ok: ["Tudo feito", "v"]};
const MVX = {marcas: {}, prazos: null, tarefas: {}};
const PD_MOV = "https://wainerpsicologiacognitiva.pipedrive.com/deal/";
const mvPodeMarcar = () => !!EU && P.tem(EU.permissoes, "educacional.novos");
const mvDH = v => v ? new Date(v).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit"}) : "";
const mvNome = e => String(e || "").split("@")[0].replace(/[._]/g, " ").replace(/\b\w/g, c => c.toUpperCase());
async function mvExtras(lista){
  const ids = lista.map(x => x.id); if(!ids.length) return;
  const [mk, pz, tf] = await Promise.all([
    sb.from("cora_andamento_marcas").select("ref,etapa,por,em,obs").eq("tipo", "movimentacao").in("ref", ids.map(String)).then(r => r.data || [], () => []),
    MVX.prazos ? Promise.resolve(null) : sb.from("cora_andamento_prazos").select("etapa,horas").eq("tipo", "movimentacao").then(r => r.error ? [] : r.data || [], () => []),
    sb.from("minha_tarefas").select("dono,status,prazo,mov_pedido_id").in("mov_pedido_id", ids).then(r => r.data || [], () => [])]);
  ids.forEach(i => { MVX.marcas[i] = {}; MVX.tarefas[i] = []; });
  mk.forEach(m => { (MVX.marcas[+m.ref] = MVX.marcas[+m.ref] || {})[m.etapa] = m; });
  tf.forEach(t => (MVX.tarefas[t.mov_pedido_id] = MVX.tarefas[t.mov_pedido_id] || []).push(t));
  if(pz){ MVX.prazos = {}; pz.forEach(p => { if(p.horas != null) MVX.prazos[p.etapa] = +p.horas; }); }
}
function movEtapas(x){
  const et = x.etapas || {}, mk = MVX.marcas[x.id] || {}, base = new Date(x.criado_em), coraOk = !!(et.cora && et.cora.ok);
  const p = (k, n, st, o) => {
    o = o || {};
    if(st === "na") return Object.assign({k, n, st}, o);
    if(st !== "ok" && mk[k]) return {k, n, st: "ok", em: mk[k].em, msg: "feito à mão por " + mvNome(mk[k].por) + (mk[k].obs ? " · " + mk[k].obs : ""), mao: true};
    let prazo = null;
    if(st === "pe" && !coraOk && k !== "mov_cora") return Object.assign({k, n, st}, o, {msg: "depois da matrícula"});
    if(st === "pe"){ prazo = new Date(base.getTime() + ((MVX.prazos && MVX.prazos[k] != null ? MVX.prazos[k] : MV_PRAZO[k]) || 24) * 36e5); if(Date.now() > prazo) st = "at"; }
    return Object.assign({k, n, st, prazo}, o);
  };
  const pd = et.pipedrive || {}, tar = et.tarefa;
  return [
    {k: "mov_registro", n: "Registrada", st: "ok", em: x.criado_em, msg: "por " + mvNome(x.criado_por), d: "Pedido salvo no Cora Wainer."},
    p("mov_cora", "Matrícula atualizada", coraOk ? "ok" : x.erro ? "er" : "pe", {em: coraOk ? (et.cora.em || x.criado_em) : null,
      msg: coraOk ? (x.tipo === "Transferência" && x.id_mat_nova ? "nova matrícula " + x.id_mat_nova : et.cora.msg || "situação da matrícula alterada") : x.erro || (et.cora && et.cora.msg) || "aguardando",
      d: x.tipo === "Transferência" ? "A matrícula atual fica Transferida e nasce a nova na turma de destino." : "A situação da matrícula muda no Cora Wainer."}),
    x.pd_sem_negocio && !pd.ok ? {k: "mov_pipedrive", n: "Pipedrive", st: "na", msg: "seguiu sem Pipedrive", d: "Nenhum negócio foi atualizado."}
      : p("mov_pipedrive", "Pipedrive", pd.ok ? "ok" : x.situacao === "Aguardando negócio" ? "at" : /desligad/i.test(pd.msg || "") ? "pe" : "ok" in pd ? "er" : "pe",
        {em: pd.ok ? (pd.em || null) : null, msg: pd.ok ? (pd.msg || "negócio atualizado") : x.situacao === "Aguardando negócio" ? "escolher o negócio" : /desligad/i.test(pd.msg || "") ? "atualizar o negócio à mão" : pd.msg || "aguardando",
         d: x.tipo === "Cancelamento" ? "Negócio marcado como perdido, com anotação." : x.tipo === "Transferência" ? "Negócio anterior atualizado e negócio novo criado para a nova turma." : "Anotação e situação da matrícula no negócio."}),
    !x.avisar_financeiro ? {k: "mov_tarefa", n: "Tarefa do financeiro", st: "na", msg: "não se aplica"}
      : p("mov_tarefa", "Tarefa do financeiro", tar && tar.ok ? "ok" : tar && "ok" in tar ? "er" : "pe", {em: tar && tar.ok ? tar.em : null,
        msg: tar && tar.ok ? "para " + tar.qtd + (tar.qtd > 1 ? " pessoas" : " pessoa") : tar ? "ninguém do financeiro configurado" : coraOk ? "aguardando" : "depois da matrícula",
        d: "Tarefa \"Atualizar no Sophia\" em Minha área › Minhas tarefas, com e-mail para o financeiro."}),
    x.sophia_por === "não se aplica" ? {k: "mov_sophia", n: "Sophia atualizado", st: "na", msg: "não se aplica"}
      : p("mov_sophia", "Sophia atualizado", x.sophia_ok ? "ok" : "pe", {em: x.sophia_em, msg: x.sophia_ok ? "por " + mvNome(x.sophia_por) : "com o financeiro", d: "O financeiro lança a movimentação no Sophia e marca a tarefa como feita."})];
}
function movResumo(x){ return mvRes(movEtapas(x), x.situacao === "Erro"); }
function mvRes(e, erro){
  const cont = e.filter(s => s.st !== "na" && s.st !== "sr"), feitas = cont.filter(s => s.st === "ok").length;
  const g = e.some(s => s.st === "er") || erro ? "er" : e.some(s => s.st === "at") ? "at" : feitas === cont.length ? "ok" : "pe";
  const prob = cont.filter(s => s.st === "er" || s.st === "at");
  return {e, feitas, total: cont.length, g, falta: prob.length ? prob : cont.filter(s => s.st !== "ok")};
}
const mvTrilha = (e, mini) => '<ol class="mv-trilha' + (mini ? ' mini' : '') + '">' + e.map(s => '<li class="' + s.st + '" title="' + esc(s.n + ": " + MV_ST[s.st][0] + (s.msg ? " · " + s.msg : "")) + '"><i>' + MV_ST[s.st][1] + '</i><span>' + esc(s.n) + '</span>' + (mini ? '' : '<small>' + esc(s.st === "ok" ? (s.mao ? "à mão" : (String(s.em || "").length === 10 ? fds(s.em).slice(0, 6) + fds(s.em).slice(8) : mvDH(s.em).slice(0, 8)) || "feita") : s.st === "na" ? (s.msg || "—") : s.msg && s.msg.length < 30 ? s.msg : MV_ST[s.st][0]) + '</small>') + '</li>').join("") + '</ol>';
const mvBarra = r => '<div class="mv-prog ' + r.g + '"><i style="width:' + Math.round(r.feitas / Math.max(1, r.total) * 100) + '%"></i></div>';
/* cartão de uma movimentação (lista e ficha do aluno) */
function movCartao(x, semAluno){
  const r = movResumo(x), g = MV_GERAL[r.g], t = MOV_TIPOS[x.tipo] || {};
  return '<article class="mv-card ' + r.g + '" data-movped="' + x.id + '" tabindex="0" role="button" aria-label="Abrir a movimentação de ' + esc(x.nome_aluno || "") + '">'
    + '<div class="mv-top"><span class="mv-ic t-' + esc(String(x.tipo).normalize("NFD").replace(/[^a-zA-Z]/g, "").toLowerCase()) + '">' + (t.ic || "•") + '</span><div class="mv-tit">'
    + (semAluno ? '<b>' + esc(x.tipo) + '</b>' : '<b>' + esc(x.nome_aluno || x.id_aluno) + '</b><span class="mv-tipo">' + esc(x.tipo) + (x.pedido_original ? ' · pediu ' + esc(x.pedido_original.toLowerCase()) : '') + '</span>')
    + '<small>' + esc(cursoTurma(x.id_turma, x.id_curso)) + (x.turma_destino ? ' → ' + esc(cursoTurma(x.turma_destino)) : '') + ' · ' + esc(fds(x.data_evento)) + '</small></div>'
    + '<div class="mv-st"><span class="pill ' + g[1] + '">' + g[0] + '</span><small>' + r.feitas + ' de ' + r.total + ' etapas</small></div></div>'
    + mvBarra(r) + mvTrilha(r.e)
    + (r.falta.length ? '<p class="mv-falta">' + (/er|at/.test(r.g) ? "Resolver: " : "Falta: ") + esc(r.falta.map(s => s.n.toLowerCase()).join(", ")) + '</p>' : '') + '</article>';
}

/* ---------- movimentações do CORA antigo (tabela movimentacoes, sem pedido no Cora Wainer) ----------
   Etapas que dá para conferir pelos dados: Solicitada → Decisão (Efetivado / Retido / Regularizado) → Matrícula atualizada
   (a situação da matrícula hoje bate com a decisão). Sem registro de Pipedrive nem Sophia nessas. */
const mvDataDecisao = x => x.DataCancelamento_C || x.DataTrancamento || x.DataRetencao || x["DataTransferência"] || x.DataRegularizacao_TR || null;
function mvCoraEtapas(x, mst){
  const st = x.StatusSolicitacao || "", fech = /efetiv|retid|regulariz/i.test(st), dias = x.DataSolicitacao ? (Date.now() - new Date(x.DataSolicitacao + "T12:00:00")) / 864e5 : 0;
  // só a decisão que muda a matrícula é conferida; movimentações posteriores (ex.: trancou e depois cancelou) podem mudar a situação de novo
  const efet = /efetiv/i.test(st), esperado = efet && x.TipoMovimentacao === "Cancelamento" ? [/cancel|transf/i, "Cancelada"] : efet && x.TipoMovimentacao === "Transferência" ? [/transf|cancel/i, "Transferida"] : [/./, ""];
  return [
    {k: "c_sol", n: "Solicitada", st: "ok", em: x.DataSolicitacao, msg: x.Responsavel ? "por " + x.Responsavel : "", d: ""},
    {k: "c_dec", n: "Decisão", st: fech ? "ok" : dias > 7 ? "at" : "pe", em: fech ? mvDataDecisao(x) : null, msg: fech ? st : (st || "aguardando") + (dias > 7 ? " há " + Math.round(dias) + " dias" : ""), d: "Efetivar, reter ou regularizar a solicitação."},
    !fech ? {k: "c_mat", n: "Matrícula atualizada", st: "pe", msg: "depois da decisão"}
      : !mst ? {k: "c_mat", n: "Matrícula atualizada", st: "sr", msg: "matrícula não encontrada"}
      : esperado[0].test(mst) ? {k: "c_mat", n: "Matrícula atualizada", st: "ok", msg: "matrícula hoje: " + mst}
      : {k: "c_mat", n: "Matrícula atualizada", st: "at", msg: "matrícula está " + mst + (esperado[1] ? " (esperado " + esperado[1] + ")" : ""), d: "A situação da matrícula não bate com a decisão. Corrija em Editar matrícula ou registre a movimentação de novo."}];
}
function movCartaoCora(x, i, mst){
  const e = mvCoraEtapas(x, mst), r = mvRes(e), g = MV_GERAL[r.g], t = MOV_TIPOS[x.TipoMovimentacao] || {};
  return '<article class="mv-card ' + r.g + '" data-mvi="' + i + '" tabindex="0" role="button">'
    + '<div class="mv-top"><span class="mv-ic t-' + esc(String(x.TipoMovimentacao || "").normalize("NFD").replace(/[^a-zA-Z]/g, "").toLowerCase()) + '">' + (t.ic || "•") + '</span><div class="mv-tit">'
    + '<b>' + esc(x.NomeCompleto || x.IDAluno || "") + '</b><span class="mv-tipo">' + esc(x.TipoMovimentacao || "") + (x.Motivo ? ' · ' + esc(x.Motivo) : '') + '</span>'
    + '<small>' + esc(cursoTurma(x.IDTurma, x["ID Curso"]) || "") + ' · ' + esc(fds(x.DataSolicitacao)) + '</small></div>'
    + '<div class="mv-st">' + pill(x.StatusSolicitacao) + '<span class="pill ' + g[1] + '">' + (r.g === "ok" ? "✓ concluída" : g[0]) + '</span></div></div>'
    + mvBarra(r) + mvTrilha(e) + '<p class="mv-orig">Registrada no CORA antigo</p></article>';
}
function fichaMovCora(x, mst){
  const e = mvCoraEtapas(x, mst), r = mvRes(e), g = MV_GERAL[r.g], t = MOV_TIPOS[x.TipoMovimentacao] || {};
  let h = '<div class="dlg mv-dlg"><header class="mv-hd"><span class="mv-ic grande t-' + esc(String(x.TipoMovimentacao || "").normalize("NFD").replace(/[^a-zA-Z]/g, "").toLowerCase()) + '">' + (t.ic || "•") + '</span><div><span class="md-rot">' + esc(x.TipoMovimentacao || "") + ' · ' + esc(x.StatusSolicitacao || "") + '</span>'
    + '<h2>' + esc(x.NomeCompleto || x.IDAluno || "") + '</h2><p class="hint">' + esc(cursoTurma(x.IDTurma, x["ID Curso"]) || "") + (x.NovaTurma_TF ? ' → <b>' + esc(cursoTurma(x.NovaTurma_TF, x.NovoCurso_TF)) + '</b>' : '') + ' · ' + esc(fds(x.DataSolicitacao)) + '</p></div></header>'
    + '<div class="mv-res ' + r.g + '"><span class="pill ' + g[1] + '">' + g[0] + '</span><b>' + r.feitas + ' de ' + r.total + ' etapas feitas</b>' + mvBarra(r) + '</div>'
    + '<ol class="mv-check">' + e.map((s, i) => '<li class="' + s.st + '"><span class="mv-b">' + (s.st === "ok" ? "✓" : s.st === "sr" ? "?" : s.st === "pe" ? i + 1 : "!") + '</span><div class="mv-c"><div class="mv-c-t"><b>' + esc(s.n) + '</b><span class="mv-sit">' + MV_ST[s.st][0] + '</span></div><p>' + esc(s.msg || "") + (s.em ? ' <span class="hint">· ' + esc(fds(s.em)) + '</span>' : '') + '</p>' + (s.d && s.st !== "ok" ? '<small>' + esc(s.d) + '</small>' : '') + '</div></li>').join("") + '</ol>'
    + '<p class="hint">Registrada no CORA antigo: Pipedrive, tarefa do financeiro e Sophia não eram acompanhados por aqui.</p>';
  const vals = [["Valor do curso", x.ValorCurso_C], ["Recebido", x.ValorRecebido_C], ["Multa", x.ValorMulta_C], ["Em aberto", x.ValorAberto_C], ["Mensal negociado", x.ValorMesNegociacao_RT], ["Total a entrar", x.ValorTotalEntrar_RT], ["Taxa", x.Taxa_TR]].filter(([, v]) => v !== null && v !== undefined && v !== "" && Number(v));
  const dados = [["Motivo", x.Motivo], ["Detalhamento", x.Detalhamento], ["Solução", x.Solucao_RT], ["Observações da retenção", x.ObservacoesRetencao], ["Observações da transferência", x["Observações_TF"]], ["Responsável", x.Responsavel], ["Matrícula", x.Matricula], ["Situação da matrícula hoje", mst], ["Código", x.IDMovimentacao]].filter(([, v]) => v);
  h += '<div id="mv-mdl"><p class="hint">Carregando os cursos do Moodle…</p></div>';
  h += '<h3 class="mv-h3">Dados da movimentação</h3>' + (vals.length ? '<div class="mv-val">' + vals.map(([k, v]) => '<span><small>' + esc(k) + '</small><b>' + moeda(v) + '</b></span>').join("") + '</div>' : '') + '<dl class="kv2">' + dados.map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>').join("") + '</dl>'
    + '<div class="mv-pe"><a class="btn" href="#aluno/' + encodeURIComponent(x.IDAluno || "") + (x.Matricula ? '/m/' + encodeURIComponent(x.Matricula) : '') + '">Abrir a matrícula do aluno</a><button class="btn primary" type="button" data-fechar="1">Fechar</button></div></div>';
  $("dlg").innerHTML = h; if(!$("dlg").open) $("dlg").showModal();
  mvMoodle(x.IDAluno, x.Matricula, /efetiv/i.test(x.StatusSolicitacao || "") ? x.TipoMovimentacao : "", mst);
}

/* ---------- tela de acompanhamento ---------- */
let MOVP = [];
TELAS["mov-pedidos"] = async m => {
  const {data, error} = await sb.from("cora_mov_pedidos").select("*").order("criado_em", {ascending: false}).limit(500);
  if(error) throw error;
  MOVP = data || []; await mvExtras(MOVP);
  const R = new Map(MOVP.map(x => [x.id, movResumo(x)])), c = g => MOVP.filter(x => R.get(x.id).g === g).length;
  const sophia = MOVP.filter(x => movEtapas(x).some(s => s.k === "mov_sophia" && s.st !== "ok" && s.st !== "na")).length;
  const f = st.filtro, tipo = st.f.tipo || "";
  const l = MOVP.filter(x => !f || (f === "sophia" ? movEtapas(x).some(s => s.k === "mov_sophia" && s.st !== "ok" && s.st !== "na") : f === "acao" ? /er|at/.test(R.get(x.id).g) : R.get(x.id).g === f))
    .filter(x => !tipo || x.tipo === tipo).filter(x => busca({a: x.nome_aluno, t: x.tipo, c: cursoNome(x.id_curso), tu: turmaNome(x.id_turma)}, st.q));
  m.insertAdjacentHTML("beforeend", '<p class="hint" style="margin-top:-6px">Cada movimentação passa por 5 etapas: registro, matrícula, Pipedrive, tarefa do financeiro e Sophia. Toque numa para ver o que já foi feito e o que falta.' + (movPode() ? ' Para registrar, abra a ficha do aluno › Matrículas.' : '') + '</p>'
    + kpis([{n: "Pedem ação", v: c("er") + c("at"), filtro: "acao", tom: c("er") + c("at") ? "mau" : "", d: "erro ou etapa atrasada"}, {n: "Em andamento", v: c("pe"), filtro: "pe"},
      {n: "Sophia a atualizar", v: sophia, filtro: "sophia", d: "tarefa com o financeiro"}, {n: "Tudo feito", v: c("ok"), filtro: "ok", tom: "ok"}])
    + '<div class="bar"><input id="q" type="search" placeholder="Buscar aluno, curso ou turma" value="' + esc(st.q) + '">' + selecao("tipo", "Tipo", Object.keys(MOV_TIPOS), tipo) + '<span class="hint">' + l.length + ' movimentaç' + (l.length === 1 ? 'ão' : 'ões') + '</span></div>'
    + (l.length ? '<div class="mv-lista">' + l.map(x => movCartao(x)).join("") + '</div>' : '<div class="empty">Nenhuma movimentação neste filtro.</div>'));
};

/* ---------- detalhe de uma movimentação ---------- */
async function fichaMov(id){
  id = +id;
  let x = MOVP.find(y => y.id === id);
  if(!x){ const r = await sb.from("cora_mov_pedidos").select("*").eq("id", id).maybeSingle(); x = r.data; if(!x){ movToast("Movimentação não encontrada."); return; } MOVP.push(x); }
  await mvExtras([x]);
  const r = movResumo(x), g = MV_GERAL[r.g], t = MOV_TIPOS[x.tipo] || {}, v = x.valores || {}, tf = MVX.tarefas[x.id] || [], mk = MVX.marcas[x.id] || {}, marca = mvPodeMarcar();
  const acoes = s => {
    let a = "";
    if(s.k === "mov_cora" && s.st === "er" && movPode()) a += '<button type="button" class="btn primary" data-movrep="' + x.id + '">Tentar de novo</button>';
    if(s.k === "mov_pipedrive"){
      if(x.pd_deal_id) a += '<a class="btn" href="' + PD_MOV + x.pd_deal_id + '" target="_blank" rel="noopener">Negócio ↗</a>';
      if(x.pd_novo_deal_id) a += '<a class="btn" href="' + PD_MOV + x.pd_novo_deal_id + '" target="_blank" rel="noopener">Negócio novo ↗</a>';
    }
    if(s.k === "mov_tarefa" && tf.length) a += '<span class="mv-tf">' + tf.map(q => '<span class="' + (q.status === "Feita" ? "ok" : "") + '">' + esc(mvNome(q.dono)) + ' · ' + esc(q.status || "") + '</span>').join("") + '</span>';
    if(marca && (s.k === "mov_pipedrive" || s.k === "mov_sophia") && s.st !== "ok" && s.st !== "na" && x.situacao !== "Aguardando negócio") a += '<button type="button" class="btn" data-mvmarca="' + x.id + '|' + s.k + '">' + P.icon("check") + 'Marcar como feita</button>';
    if(marca && s.mao && mk[s.k]) a += '<button type="button" class="lk" data-mvdesf="' + x.id + '|' + s.k + '">desfazer</button>';
    return a ? '<div class="mv-acs">' + a + '</div>' : '';
  };
  let h = '<div class="dlg mv-dlg"><header class="mv-hd"><span class="mv-ic grande t-' + esc(String(x.tipo).normalize("NFD").replace(/[^a-zA-Z]/g, "").toLowerCase()) + '">' + (t.ic || "•") + '</span><div><span class="md-rot">' + esc(x.tipo) + (x.pedido_original ? ' · o aluno pediu ' + esc(x.pedido_original.toLowerCase()) : '') + '</span>'
    + '<h2>' + esc(x.nome_aluno || x.id_aluno) + '</h2><p class="hint">' + esc(cursoTurma(x.id_turma, x.id_curso)) + (x.turma_destino ? ' → <b>' + esc(cursoTurma(x.turma_destino)) + '</b>' : '') + ' · ' + esc(fds(x.data_evento)) + '</p></div></header>'
    + '<div class="mv-res ' + r.g + '"><span class="pill ' + g[1] + '">' + g[0] + '</span><b>' + r.feitas + ' de ' + r.total + ' etapas feitas</b>' + mvBarra(r) + '</div>';
  if(x.erro) h += '<div class="mv-erro">' + P.icon("alert") + '<span>' + esc(x.erro) + '</span></div>';
  h += '<ol class="mv-check">' + r.e.map((s, i) => '<li class="' + s.st + '"><span class="mv-b">' + (s.st === "ok" ? "✓" : s.st === "na" ? "–" : s.st === "pe" ? i + 1 : "!") + '</span><div class="mv-c"><div class="mv-c-t"><b>' + esc(s.n) + '</b><span class="mv-sit">' + MV_ST[s.st][0] + '</span></div>'
    + '<p>' + esc(s.msg || "") + (s.st === "ok" && s.em ? ' <span class="hint">· ' + esc(mvDH(s.em)) + '</span>' : '') + (s.prazo && s.st !== "ok" ? ' <span class="hint">· ' + (s.st === "at" ? "prazo era " : "prazo ") + esc(mvDH(s.prazo)) + '</span>' : '') + '</p>'
    + (s.d && s.st !== "ok" ? '<small>' + esc(s.d) + '</small>' : '') + acoes(s) + '</div></li>').join("") + '</ol>';
  if(movPode() && x.situacao === "Aguardando negócio"){
    const c = x.pd_candidatos || [];
    h += '<div class="mov-cand"><h3>Qual é o negócio desta matrícula no Pipedrive?</h3>' + (c.length ? c.map(d => '<button type="button" class="mov-c" data-movdeal="' + x.id + '|' + d.id + '"><b>' + esc(d.titulo) + '</b><small>' + esc({won: "ganho", lost: "perdido", open: "aberto"}[d.status] || d.status) + (d.ganho_em ? " em " + new Date(d.ganho_em).toLocaleDateString("pt-BR") : "") + (d.valor ? " · " + moeda(d.valor) : "") + (d.dono ? " · " + esc(d.dono) : "") + ' · nº ' + d.id + '</small></button>').join("") : '<p class="hint">Não achei a pessoa no Pipedrive pelo e-mail e CPF.</p>')
      + '<div class="pd-form" style="margin-top:8px"><div class="pd-g2"><label>Ou informe o número do negócio<input id="mov-deal-n" inputmode="numeric" placeholder="ex.: 151112"></label></div></div>'
      + '<div class="pd-acoes"><button class="btn" type="button" data-movdeal="' + x.id + '|0">Seguir sem Pipedrive</button><button class="btn primary" type="button" data-movdealn="' + x.id + '">Usar este número</button></div></div>';
  }
  const val = Object.entries(v).filter(([, y]) => y !== null && y !== "").map(([k, y]) => '<span><small>' + esc({valor_curso: "Valor do curso", valor_recebido: "Recebido", valor_multa: "Multa", valor_aberto: "Em aberto", taxa: "Taxa", valor_mes: "Mensal negociado", valor_total: "Total a entrar"}[k] || k) + '</small><b>' + moeda(y) + '</b></span>').join("");
  const dados = [["Motivo", x.motivo], ["Solução", x.solucao], ["Acesso", x.a_pedido === true ? "A pedido do aluno (acesso retirado)" : x.a_pedido === false ? "Inadimplência (mantém o acesso)" : ""], ["Observações", x.detalhamento], ["Registrado por", mvNome(x.criado_por) + " em " + mvDH(x.criado_em)], ["Matrícula", x.id_matricula], ["Matrícula nova", x.id_mat_nova], ["Código no CORA", x.id_mov_cora], ["Pedido nº", String(x.id)]].filter(([, y]) => y);
  h += '<div id="mv-mdl"><p class="hint">Carregando os cursos do Moodle…</p></div>';
  h += '<h3 class="mv-h3">Dados da movimentação</h3>' + (val ? '<div class="mv-val">' + val + '</div>' : '') + '<dl class="kv2">' + dados.map(([k, y]) => '<dt>' + esc(k) + '</dt><dd>' + esc(y) + '</dd>').join("") + '</dl>';
  h += '<div class="mv-pe"><a class="btn" href="#aluno/' + encodeURIComponent(x.id_aluno) + (x.id_matricula ? '/m/' + encodeURIComponent(x.id_matricula) : '') + '">Abrir a matrícula do aluno</a>'
    + (movPode() && /fila|negócio|Erro/.test(x.situacao) && !(x.etapas && x.etapas.cora && x.etapas.cora.ok) ? '<button class="btn" type="button" data-movdel="' + x.id + '">Desistir desta movimentação</button>' : '')
    + '<button class="btn primary" type="button" data-fechar="1">Fechar</button></div></div>';
  $("dlg").innerHTML = h;
  if(!$("dlg").open) $("dlg").showModal();
  mvMoodle(x.id_aluno, x.tipo === "Transferência" && x.id_mat_nova ? x.id_matricula : x.id_matricula, x.tipo, x.etapas && x.etapas.cora && x.etapas.cora.ok ? x.tipo : "");
}

/* cursos do Moodle ligados à matrícula da movimentação (RPC aluno_moodle) — preenche #mv-mdl depois de abrir o detalhe */
async function mvMoodle(idAluno, idMat, tipo, status){
  const el = () => document.getElementById("mv-mdl"); if(!el() || !idAluno) return;
  const {data: M, error} = await sb.rpc("aluno_moodle", {p_id: String(idAluno)});
  if(!el()) return;
  if(error || !M){ el().innerHTML = ''; return; }
  const cs = M.cursos || [], d = cs.filter(c => (c.mats || []).includes(idMat) && c.situacao !== "removida"), falt = (M.faltando || []).filter(f => f.mat === idMat);
  const saiu = /cancel|transf/i.test(String(status || ""));
  const lin = c => '<li><a href="https://wainerpsicologiaead.com.br/course/view.php?id=' + c.id + '" target="_blank" rel="noopener">' + esc(c.nome) + '</a><small>' + (c.situacao === "suspensa" ? 'suspenso ou expirado · ' : 'acesso ativo · ') + (c.ultimo_acesso ? 'último acesso ' + fds(String(c.ultimo_acesso).slice(0, 10)) : 'nunca acessou') + (c.progresso != null ? ' · ' + Math.round(+c.progresso) + '%' : '') + '</small></li>';
  let h = '<h3 class="mv-h3">Moodle</h3>';
  if(!(M.usuarios || []).length && !cs.length) h += '<p class="hint">Não achei o aluno no Moodle.</p>';
  else {
    const at = d.filter(c => c.situacao !== "suspensa");
    h += '<div class="mv-mdl' + (saiu && at.length ? ' alerta' : '') + '"><b>' + (d.length ? at.length + ' com acesso ativo' + (d.length > at.length ? ' · ' + (d.length - at.length) + ' suspenso(s) ou expirado(s)' : '') : 'Nenhum curso desta matrícula') + '</b>'
      + (saiu ? '<span>' + (at.length ? 'o aluno ainda tem acesso; retire se a regra pedir' : 'o aluno já não tem acesso ativo aos cursos desta matrícula') + '</span>' : '') + '</div>'
      + (d.length ? '<ul class="mv-mdl-l">' + d.map(lin).join("") + '</ul>' : '')
      + (falt.length && !saiu ? '<p class="hint">Falta inscrição em: ' + falt.map(f => esc(f.nome)).join(", ") + '</p>' : '')
      + '<p class="hint">' + cs.length + (cs.length === 1 ? ' curso' : ' cursos') + ' no Moodle no total. <a href="#aluno/' + encodeURIComponent(idAluno) + (idMat ? '/m/' + encodeURIComponent(idMat) : '') + '">Ver todos na ficha da matrícula › Estudos</a></p>';
  }
  el().innerHTML = h;
}

async function movMarcar(id, etapa, desfazer){
  let obs = null;
  if(!desfazer){ obs = prompt("Marcar \"" + (etapa === "mov_sophia" ? "Sophia atualizado" : "Pipedrive") + "\" como feita. Quer deixar uma observação? (opcional)", ""); if(obs === null) return; }
  const {error} = await sb.rpc("cora_andamento_marcar", {p_tipo: "movimentacao", p_ref: String(id), p_etapa: etapa, p_obs: obs || null, p_desfazer: !!desfazer});
  if(error){ movToast(error.message); return; }
  if(etapa === "mov_sophia"){ const r = await sb.from("cora_mov_pedidos").select("*").eq("id", id).maybeSingle(); if(r.data){ const i = MOVP.findIndex(y => y.id === id); if(i >= 0) MOVP[i] = r.data; } }
  movToast(desfazer ? "Marcação desfeita." : "Etapa marcada como feita."); await fichaMov(id); ALU.dados = null; if(location.hash.startsWith("#mov-pedidos")) render(true);
}
async function movAcao(fn, args, msg){
  const r = await sb.rpc(fn, args);
  if(r.error){ movToast(r.error.message); return; }
  if($("dlg").open) $("dlg").close();
  movToast(msg); ALU.dados = null; render(true);
}
document.addEventListener("click", e => {
  const a = e.target.closest("[data-mov]"); if(a){ e.stopPropagation(); formMov(a.dataset.mov); return; }
  const mm = e.target.closest("[data-mvmarca]"); if(mm){ const [id, k] = mm.dataset.mvmarca.split("|"); movMarcar(+id, k); return; }
  const md = e.target.closest("[data-mvdesf]"); if(md){ const [id, k] = md.dataset.mvdesf.split("|"); if(confirm("Desfazer a marcação à mão desta etapa?")) movMarcar(+id, k, true); return; }
  const pd = e.target.closest("[data-movped]"); if(pd && !e.target.closest("a[href]")){ e.stopPropagation(); fichaMov(+pd.dataset.movped); return; }
  const d = e.target.closest("[data-movdeal]"); if(d){ const [id, deal] = d.dataset.movdeal.split("|").map(Number);
    if(deal === 0 && !confirm("Seguir sem Pipedrive? A movimentação vai para o CORA e para o financeiro, mas nenhum negócio será atualizado.")) return;
    movAcao("cora_mov_escolher_negocio", {p_id: id, p_deal: deal}, deal ? "Negócio escolhido. Seguindo com a movimentação." : "Seguindo sem Pipedrive."); return; }
  const dn = e.target.closest("[data-movdealn]"); if(dn){ const n = +(String(($("mov-deal-n") || {}).value || "").replace(/\D/g, "")); if(!n){ movToast("Informe o número do negócio."); return; }
    movAcao("cora_mov_escolher_negocio", {p_id: +dn.dataset.movdealn, p_deal: n}, "Negócio nº " + n + " escolhido."); return; }
  const rp = e.target.closest("[data-movrep]"); if(rp){ movAcao("cora_mov_reprocessar", {p_id: +rp.dataset.movrep}, "Enviada de novo para a fila."); return; }
  const dl = e.target.closest("[data-movdel]"); if(dl){ if(!confirm("Desistir desta movimentação? Nada foi gravado no CORA ainda.")) return; movAcao("cora_mov_cancelar_pedido", {p_id: +dl.dataset.movdel}, "Movimentação descartada."); return; }
}, true);
document.addEventListener("keydown", e => { if((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches(".mv-card[data-movped]")){ e.preventDefault(); fichaMov(+e.target.dataset.movped); } else if((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches(".mv-card[data-mvi]")){ e.preventDefault(); e.target.click(); } });
