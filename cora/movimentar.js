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

/* ---------- tela de acompanhamento ---------- */
let MOVP = [];
TELAS["mov-pedidos"] = async m => {
  const {data, error} = await sb.from("cora_mov_pedidos").select("*").order("criado_em", {ascending: false}).limit(500);
  if(error) throw error;
  MOVP = data || [];
  const c = s => MOVP.filter(x => x.situacao === s).length, sophia = MOVP.filter(x => x.situacao === "Concluído" && !x.sophia_ok).length;
  const f = st.filtro;
  const l = MOVP.filter(x => !f || (f === "sophia" ? x.situacao === "Concluído" && !x.sophia_ok : f === "andamento" ? /fila|process/i.test(x.situacao) : x.situacao === f)).filter(x => busca({a: x.nome_aluno, t: x.tipo, c: cursoNome(x.id_curso), tu: turmaNome(x.id_turma)}, st.q));
  m.insertAdjacentHTML("beforeend", '<p class="hint" style="margin-top:-6px">Cancelamentos, trancamentos, transferências, retenções e regularizações registrados na ficha do aluno. Cada um passa pelo CORA, pelo Pipedrive e vira tarefa do financeiro para atualizar o Sophia.' + (movPode() ? ' Para registrar, abra a ficha do aluno › Matrículas.' : '') + '</p>'
    + kpis([{n: "Em andamento", v: c("Na fila") + c("Processando"), filtro: "andamento"}, {n: "Escolher negócio", v: c("Aguardando negócio"), filtro: "Aguardando negócio", tom: c("Aguardando negócio") ? "mau" : ""}, {n: "Com erro", v: c("Erro"), filtro: "Erro", tom: c("Erro") ? "mau" : ""},
      {n: "Sophia a atualizar", v: sophia, filtro: "sophia", d: "tarefa com o financeiro"}, {n: "Concluídas", v: c("Concluído"), filtro: "Concluído"}])
    + '<div class="bar"><input id="q" type="search" placeholder="Buscar aluno, curso ou turma" value="' + esc(st.q) + '"></div>');
  LISTA = l; ABRIR = x => fichaMov(x.id);
  m.insertAdjacentHTML("beforeend", tabelaHtml([["Registrado", x => esc(new Date(x.criado_em).toLocaleDateString("pt-BR"))], ["Aluno", x => '<button type="button" class="lk" data-aluno="' + esc(x.id_aluno) + '">' + esc(x.nome_aluno || x.id_aluno) + '</button>'],
    ["Movimentação", x => esc(x.tipo) + (x.pedido_original ? ' <small class="hint">(pediu ' + esc(x.pedido_original.toLowerCase()) + ')</small>' : '')], ["Curso / turma", x => esc(cursoTurma(x.id_turma, x.id_curso)) + (x.turma_destino ? ' → ' + esc(cursoTurma(x.turma_destino)) : '')],
    ["Data", x => fds(x.data_evento)], ["Situação", x => pill(x.situacao)], ["Sophia", x => x.sophia_ok ? (x.sophia_por === "não se aplica" ? '<span class="hint">não se aplica</span>' : pill("Atualizado")) : x.situacao === "Concluído" ? pill("Aguardando") : '<span class="hint">—</span>'],
    ["Por", x => esc(String(x.criado_por || "").split("@")[0])]], l));
};
function fichaMov(id){
  const x = MOVP.find(y => y.id === +id) || (ALU.dados && null); if(!x){ location.hash = "mov-pedidos"; return; }
  const et = x.etapas || {}, v = x.valores || {}, ok = e => e ? (e.ok ? "✅ " : "⚠️ ") + (e.msg || (e.ok ? "feito" : "")) + (e.em ? " · " + new Date(e.em).toLocaleString("pt-BR") : "") : "—";
  const PD = "https://wainerpsicologiacognitiva.pipedrive.com/deal/";
  const campos = [["Aluno", x.nome_aluno], ["Movimentação", x.tipo + (x.pedido_original ? " (o aluno pediu " + x.pedido_original.toLowerCase() + ")" : "")], ["Curso", cursoNome(x.id_curso)], ["Turma", turmaNome(x.id_turma)],
    ["Turma de destino", x.turma_destino ? cursoTurma(x.turma_destino) : ""], ["Data", fds(x.data_evento)], ["Motivo", x.motivo], ["Solução", x.solucao],
    ["Acesso", x.a_pedido === true ? "A pedido do aluno (acesso retirado)" : x.a_pedido === false ? "Inadimplência (mantém o acesso)" : ""],
    ["Valores", Object.entries(v).map(([k, y]) => ({valor_curso: "curso", valor_recebido: "recebido", valor_multa: "multa", valor_aberto: "em aberto", taxa: "taxa", valor_mes: "mensal negociado", valor_total: "total a entrar"}[k] || k) + " R$ " + y).join(" · ")],
    ["Observações", x.detalhamento], ["Registrado por", x.criado_por + " em " + new Date(x.criado_em).toLocaleString("pt-BR")], ["Situação", x.situacao], ["Aviso / erro", x.erro],
    ["CORA", ok(et.cora)], ["Pipedrive", ok(et.pipedrive)], ["Negócio", x.pd_deal_id ? '<a href="' + PD + x.pd_deal_id + '" target="_blank" rel="noopener">abrir no Pipedrive ↗</a>' : (x.pd_sem_negocio ? "seguiu sem Pipedrive" : ""), true],
    ["Negócio novo", x.pd_novo_deal_id ? '<a href="' + PD + x.pd_novo_deal_id + '" target="_blank" rel="noopener">abrir no Pipedrive ↗</a>' : "", true],
    ["Tarefa do financeiro", et.tarefa ? (et.tarefa.ok ? "criada para " + et.tarefa.qtd + " pessoa(s)" : "ninguém do financeiro configurado") : (x.avisar_financeiro ? "" : "não se aplica")],
    ["Sophia", x.sophia_ok ? (x.sophia_por === "não se aplica" ? "não se aplica" : "atualizado por " + x.sophia_por + " em " + new Date(x.sophia_em).toLocaleString("pt-BR")) : (x.situacao === "Concluído" ? "aguardando o financeiro" : "")]];
  let extra = "";
  if(movPode() && x.situacao === "Aguardando negócio"){
    const c = x.pd_candidatos || [];
    extra += '<div class="mov-cand"><h3>Qual é o negócio desta matrícula no Pipedrive?</h3>' + (c.length ? c.map(d => '<button type="button" class="mov-c" data-movdeal="' + x.id + '|' + d.id + '"><b>' + esc(d.titulo) + '</b><small>' + esc({won: "ganho", lost: "perdido", open: "aberto"}[d.status] || d.status) + (d.ganho_em ? " em " + new Date(d.ganho_em).toLocaleDateString("pt-BR") : "") + (d.valor ? " · " + moeda(d.valor) : "") + (d.dono ? " · " + esc(d.dono) : "") + ' · nº ' + d.id + '</small></button>').join("") : '<p class="hint">Não achei a pessoa no Pipedrive pelo e-mail e CPF do CORA.</p>')
      + '<div class="pd-form" style="margin-top:8px"><div class="pd-g2"><label>Ou informe o número do negócio<input id="mov-deal-n" inputmode="numeric" placeholder="ex.: 151112"></label></div></div>'
      + '<div class="pd-acoes"><button class="btn" type="button" data-movdeal="' + x.id + '|0">Seguir sem Pipedrive</button><button class="btn primary" type="button" data-movdealn="' + x.id + '">Usar este número</button></div></div>';
  }
  if(movPode() && x.situacao === "Erro") extra += '<div class="pd-acoes"><button class="btn primary" type="button" data-movrep="' + x.id + '">Tentar de novo</button></div>';
  if(movPode() && /fila|negócio|Erro/.test(x.situacao) && !(et.cora && et.cora.ok)) extra += '<div class="pd-acoes"><button class="btn" type="button" data-movdel="' + x.id + '">Desistir desta movimentação</button></div>';
  ficha("Movimentação de " + (x.nome_aluno || ""), x.tipo + " · " + x.situacao, campos, extra);
}
async function movAcao(fn, args, msg){
  const r = await sb.rpc(fn, args);
  if(r.error){ movToast(r.error.message); return; }
  if($("dlg").open) $("dlg").close();
  movToast(msg); ALU.dados = null; render(true);
}
document.addEventListener("click", e => {
  const a = e.target.closest("[data-mov]"); if(a){ e.stopPropagation(); formMov(a.dataset.mov); return; }
  const pd = e.target.closest("[data-movped]"); if(pd){ e.stopPropagation(); const id = +pd.dataset.movped;
    if(!MOVP.find(y => y.id === id)) sb.from("cora_mov_pedidos").select("*").eq("id", id).maybeSingle().then(r => { if(r.data){ MOVP.push(r.data); fichaMov(id); } }); else fichaMov(id); return; }
  const d = e.target.closest("[data-movdeal]"); if(d){ const [id, deal] = d.dataset.movdeal.split("|").map(Number);
    if(deal === 0 && !confirm("Seguir sem Pipedrive? A movimentação vai para o CORA e para o financeiro, mas nenhum negócio será atualizado.")) return;
    movAcao("cora_mov_escolher_negocio", {p_id: id, p_deal: deal}, deal ? "Negócio escolhido. Seguindo com a movimentação." : "Seguindo sem Pipedrive."); return; }
  const dn = e.target.closest("[data-movdealn]"); if(dn){ const n = +(String(($("mov-deal-n") || {}).value || "").replace(/\D/g, "")); if(!n){ movToast("Informe o número do negócio."); return; }
    movAcao("cora_mov_escolher_negocio", {p_id: +dn.dataset.movdealn, p_deal: n}, "Negócio nº " + n + " escolhido."); return; }
  const rp = e.target.closest("[data-movrep]"); if(rp){ movAcao("cora_mov_reprocessar", {p_id: +rp.dataset.movrep}, "Enviada de novo para a fila."); return; }
  const dl = e.target.closest("[data-movdel]"); if(dl){ if(!confirm("Desistir desta movimentação? Nada foi gravado no CORA ainda.")) return; movAcao("cora_mov_cancelar_pedido", {p_id: +dl.dataset.movdel}, "Movimentação descartada."); return; }
}, true);
