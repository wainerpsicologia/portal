/* Clínica: resumo do mês, cobranças, recebimentos, faturamento mensal (nota/Omie) e repasse dos psicólogos. */
(function(){
"use strict";
const CL = window.CL, sb = CL.sb, esc = CL.esc, $ = CL.$;
const F = {mes: CL.mesAtual(), sit: "abertos", q: "", tipo: "", rec: CL.mesAtual(), fat: CL.mesSoma(CL.mesAtual(), -1), rep: {mes: CL.mesAtual(), per: "q1", crit: "pagamento"}};
if(new Date().getDate() > 15) F.rep.per = "q1"; else { F.rep.mes = CL.mesSoma(CL.mesAtual(), -1); F.rep.per = "q2"; }

CL.tagOmie = x => x.omie ? ' <span class="tag-omie" title="Cobrada pela OS no Omie Wainer: o pagamento entra sozinho quando o Omie dá baixa">Omie</span>' : '';
/* ---------- link de pagamento pelo Omie (em teste) ---------- */
CL.linkOmieAbrir = async chave => {
  CL.abrir('<h2>Link de pagamento pelo Omie</h2><p class="hint">Em teste: cria a conta a receber no Omie Wainer e gera o Pix pelo Omie.CASH. Quando o Omie der baixa, o recebimento entra sozinho aqui.</p><div id="lk-corpo"><p class="hint">Pedindo ao Omie…</p></div>');
  const corpo = () => $("lk-corpo");
  const {data, error} = await sb.rpc("clin_link_omie_pedir", {p_chave: chave});
  if(error){ if(corpo()) corpo().innerHTML = '<p class="ses-erro">' + esc(CL.erro ? CL.erro(error) : error.message) + '</p>'; return; }
  let x = data, n = 0;
  const pinta = () => {
    const el = corpo(); if(!el) return false;
    if(x.status === "ok"){
      el.innerHTML = '<p class="ses-ok">Pix gerado no Omie · ' + esc(CL.R$(x.valor)) + ' · vence em ' + esc(CL.fd(x.vencimento)) + '</p>'
        + '<label class="larga"><span>Pix copia e cola</span><textarea id="lk-cc" rows="3" readonly>' + esc(x.copia_cola || "") + '</textarea></label>'
        + '<div class="acoes"><button type="button" class="btn primary" id="lk-cp">Copiar o Pix</button>' + (x.url ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(x.url) + '">Abrir o PDF do Omie</a>' : '') + '</div>'
        + '<p class="hint">O PDF do Omie vale por pouco tempo; o copia e cola não muda. Pedido ' + esc(x.id) + (x.titulo ? ' · título ' + esc(x.titulo) + ' no Omie' : '') + '.</p>';
      $("lk-cp").onclick = async () => { try{ await navigator.clipboard.writeText(x.copia_cola); CL.toast("Pix copiado"); }catch(_){ $("lk-cc").select(); } };
      return false;
    }
    if(x.status === "erro"){ el.innerHTML = '<p class="ses-erro">' + esc(x.msg || "O Omie não gerou o link.") + '</p>'; return false; }
    el.innerHTML = '<p class="hint">Gerando no Omie… leva até 1 minuto. Pode fechar esta janela: o link fica guardado e aparece aqui quando você abrir de novo.</p>'; return true;
  };
  while(pinta() && n++ < 40){
    await new Promise(r => setTimeout(r, 5000));
    const r = await sb.from("clin_omie_links").select("*").eq("id", x.id).maybeSingle(); if(r.data) x = r.data;
  }
};
CL.chipConta = s => '<span class="chip-st ' + ({"Recebido": "st-re", "Atrasado": "st-fs", "Aberto": "st-ag"}[s] || "st-ag") + '">' + esc(s) + '</span>';
const seletorMes = (k, m) => '<div class="mesbox"><button type="button" data-fmes="' + k + '" data-d="-1" aria-label="Mês anterior">‹</button><input type="month" class="sel" data-fmes-v="' + k + '" value="' + m + '"><button type="button" data-fmes="' + k + '" data-d="1" aria-label="Próximo mês">›</button></div>';

/* ---------- mensagem de cobrança ---------- */
function mensagem(nome, valor, ref){
  const c = CL.cad.cfg || {};
  return String(c.mensagem || "Olá, [NOME]! Consta em aberto [VALOR], referente [REFERÊNCIA]. Pix: [PIX].")
    .replace(/\[NOME\]/g, String(nome || "").split(" ")[0]).replace(/\[VALOR\]/g, CL.R$(valor)).replace(/\[REFER[ÊE]NCIA\]/g, ref).replace(/\[PIX\]/g, c.pix || "").replace(/\[CONTATOS\]/g, c.contatos || "");
}
async function cobrar(pacId, contas){
  const {data: p} = await sb.from("clin_pacientes").select("nome,whatsapp,telefone,tel_responsavel,responsavel").eq("id", pacId).maybeSingle();
  if(!contas){ const r = await sb.from("clin_contas").select("*").eq("paciente_id", pacId).neq("situacao", "Recebido").order("vencimento"); contas = r.data || []; }
  const total = contas.reduce((a, x) => a + Number(x.saldo), 0);
  const ref = contas.map(x => x.referencia).join("; ");
  const fone = (p && (p.whatsapp || p.telefone || p.tel_responsavel)) || "";
  const msg = mensagem(p && (p.responsavel || p.nome), total, ref);
  CL.abrir('<h2>Cobrar pelo WhatsApp</h2><p class="hint">' + esc((p && p.nome) || "") + ' · ' + esc(fone || "sem telefone") + '</p>'
    + '<label class="larga"><span>Mensagem (pode editar antes de enviar)</span><textarea id="cb-msg" rows="7">' + esc(msg) + '</textarea></label>'
    + '<div class="acoes">' + (fone ? '<a class="btn primary" id="cb-wa" target="_blank" rel="noopener" href="#">Abrir no WhatsApp</a>' : '') + '<button type="button" class="btn" id="cb-cp">Copiar mensagem</button>' + (fone ? '<a class="btn" href="tel:' + esc(String(fone).replace(/[^\d+]/g, "")) + '">Ligar</a>' : '') + '<button type="button" class="btn ghost" data-fechar>Fechar</button></div>');
  const upd = () => { const a = $("cb-wa"); if(a) a.href = "https://wa.me/" + CL.tel(fone) + "?text=" + encodeURIComponent($("cb-msg").value); };
  upd(); $("cb-msg").oninput = upd;
  $("cb-cp").onclick = async () => { try{ await navigator.clipboard.writeText($("cb-msg").value); CL.toast("Mensagem copiada"); }catch(_){ $("cb-msg").select(); } };
}

/* ---------- registrar recebimento ---------- */
async function receber(chave){
  const {data: x} = await sb.from("clin_contas").select("*").eq("chave", chave).maybeSingle();
  if(!x){ alert("Conta não encontrada."); return; }
  CL.abrir('<h2>Dar baixa (pago)</h2><p class="hint">' + esc(x.paciente) + ' · ' + esc(x.referencia) + ' · saldo ' + CL.R$(x.saldo) + '</p><form id="f-rec" class="form-g">'
    + CL.campo("Valor recebido (R$)", '<input name="valor" required inputmode="decimal" value="' + String(x.saldo).replace(".", ",") + '">')
    + CL.campo("Recebido em", '<input type="date" name="data" required value="' + CL.hoje() + '">')
    + CL.campo("Forma", '<select name="forma">' + CL.opts(["Pix", "Cartão de crédito", "Cartão de débito", "Dinheiro", "Transferência", "Boleto"], "Pix") + '</select>')
    + CL.campo("Observação", '<input name="obs">', 1)
    + '<p class="hint larga">Pagamento menor que o saldo fica como pagamento parcial (paga primeiro as sessões mais antigas). O repasse guarda o percentual do psicólogo vigente na sessão.</p>'
    + '<div class="acoes larga"><button class="btn primary" type="submit">Confirmar baixa</button><button class="btn ghost" type="button" data-fechar>Cancelar</button><span class="msg" id="fr-msg"></span></div></form>');
  $("f-rec").onsubmit = async ev => {
    ev.preventDefault(); const f = CL.lerForm(ev.target);
    const {error} = await sb.rpc("clin_receber", {p_paciente: x.paciente_id, p_sessoes: x.sessoes, p_valor: CL.dinheiro(f.valor), p_data: f.data, p_forma: f.forma, p_obs: f.obs || null});
    if(error){ $("fr-msg").textContent = error.message; return; }
    CL.fechar(); CL.toast("Recebimento registrado"); CL.render();
  };
}

/* ---------- resumo do mês ---------- */
CL.TELAS.painel = async el => {
  const m = F.mes, de = m + "-01", ate = CL.fimMes(m);
  const [ses, rec, ab] = await Promise.all([
    CL.tudo(() => sb.from("clin_sessoes").select("profissional_id,status,valor_cobrado,cobrar").gte("data", de).lte("data", ate)),
    CL.tudo(() => sb.from("clin_recebimentos").select("valor,estornado,forma").gte("recebido_em", de).lte("recebido_em", ate)),
    CL.tudo(() => sb.from("clin_contas").select("saldo,situacao").neq("situacao", "Recebido"))]);
  const conta = st => ses.filter(s => s.status === st);
  const prod = ses.filter(s => s.status === "Realizado" || s.status === "Falta sem aviso").reduce((a, s) => a + Number(s.valor_cobrado || 0), 0);
  const recebido = rec.filter(r => !r.estornado).reduce((a, r) => a + Number(r.valor), 0);
  const aberto = ab.reduce((a, x) => a + Number(x.saldo), 0), atras = ab.filter(x => x.situacao === "Atrasado").reduce((a, x) => a + Number(x.saldo), 0);
  const marcadas = ses.filter(s => s.status !== "Desmarcado").length;
  let h = '<div class="topo"><h1>Resumo do mês</h1>' + seletorMes("mes", m) + '</div>'
    + CL.kpis([{n: "Sessões realizadas", v: CL.num(conta("Realizado").length), d: marcadas ? Math.round(conta("Realizado").length / marcadas * 100) + "% das marcadas" : ""},
      {n: "Faltas sem aviso", v: CL.num(conta("Falta sem aviso").length), tom: conta("Falta sem aviso").length ? "atencao" : ""},
      {n: "Faltas justificadas", v: CL.num(conta("Falta justificada").length)}, {n: "Desmarcadas", v: CL.num(conta("Desmarcado").length)},
      {n: "A acontecer ou sem registro", v: CL.num(ses.filter(s => ["Agendado", "Confirmado"].includes(s.status)).length)},
      {n: "Produção do mês", v: CL.R$(prod), d: "realizadas + faltas sem aviso"}, {n: "Recebido no mês", v: CL.R$(recebido), d: rec.filter(r => !r.estornado).length + " recebimentos"},
      {n: "Em aberto (todos os meses)", v: CL.R$(aberto), d: "atrasado " + CL.R$(atras), tom: atras ? "mau" : ""}]);
  const pros = [...new Set(ses.map(s => s.profissional_id))].map(id => { const l = ses.filter(s => s.profissional_id === id);
    return {id, nome: CL.pro(id).nome, re: l.filter(s => s.status === "Realizado").length, fs: l.filter(s => s.status === "Falta sem aviso").length, fj: l.filter(s => s.status === "Falta justificada").length,
      de: l.filter(s => s.status === "Desmarcado").length, ab: l.filter(s => ["Agendado", "Confirmado"].includes(s.status)).length, v: l.filter(s => s.status === "Realizado" || s.status === "Falta sem aviso").reduce((a, s) => a + Number(s.valor_cobrado || 0), 0)}; }).sort((a, b) => b.v - a.v);
  h += '<h2 class="sec">Por profissional</h2>' + CL.tabela([["Profissional", p => '<b>' + esc(p.nome) + '</b>'], ["Realizadas", p => p.re, 1], ["Faltas sem aviso", p => p.fs, 1], ["Faltas justificadas", p => p.fj, 1], ["Desmarcadas", p => p.de, 1], ["Sem registro", p => p.ab ? '<b class="at-t">' + p.ab + '</b>' : 0, 1], ["Produção", p => '<b>' + CL.R$(p.v) + '</b>', 1]], pros, "Nenhuma sessão no mês.");
  const fora = ses.filter(s => !s.cobrar && (s.status === "Realizado" || s.status === "Falta sem aviso")).length;
  if(fora) h += '<p class="nota">' + fora + ' sessão(ões) deste mês vieram do histórico do AppSheet e ficaram fora das cobranças (já tratadas fora do CORA Wainer).</p>';
  el.innerHTML = h;
};

/* ---------- cobranças ---------- */
CL.TELAS.cobrancas = async el => {
  let q = sb.from("clin_contas").select("*").order("vencimento").limit(2000);
  if(F.sit === "abertos") q = q.neq("situacao", "Recebido"); else if(F.sit === "atrasados") q = q.eq("situacao", "Atrasado"); else if(F.sit === "recebidos") q = q.eq("situacao", "Recebido");
  if(F.tipo) q = q.eq("cobranca", F.tipo);
  const {data, error} = await q; if(error) throw error;
  let l = data || []; if(F.q) l = l.filter(x => CL.norm(x.paciente).includes(CL.norm(F.q)));
  const soma = k => l.reduce((a, x) => a + Number(x[k] || 0), 0);
  const atr = l.filter(x => x.situacao === "Atrasado");
  let h = '<div class="topo"><h1>Cobranças</h1></div>'
    + '<p class="hint">Entram aqui as sessões <b>realizadas</b> e as <b>faltas sem aviso</b>. Paciente <b>por sessão</b>: uma conta por sessão, que vence no dia. Paciente <b>mensal</b>: as sessões do mês somam numa conta só, que vence no dia combinado do mês seguinte.</p>'
    + CL.kpis([{n: "Contas na lista", v: CL.num(l.length)}, {n: "Saldo", v: CL.R$(soma("saldo")), tom: soma("saldo") > 0 ? "atencao" : ""}, {n: "Atrasado", v: CL.R$(atr.reduce((a, x) => a + Number(x.saldo), 0)), d: atr.length + " contas", tom: atr.length ? "mau" : ""}, F.sit === "recebidos" || F.sit === "todos" ? {n: "Recebido", v: CL.R$(soma("pago"))} : null])
    + '<div class="bar"><input type="search" id="cb-q" placeholder="Buscar paciente" value="' + esc(F.q) + '"><div class="chips">' + [["abertos", "Abertos e atrasados"], ["atrasados", "Só atrasados"], ["recebidos", "Recebidos"], ["todos", "Todos"]].map(([k, n]) => '<button type="button" class="chip" data-fsit="' + k + '" aria-pressed="' + (F.sit === k) + '">' + n + '</button>').join("") + '</div>'
    + '<select class="sel" data-ftipo>' + CL.opts([["sessao", "Por sessão"], ["mensal", "Mensal"]], F.tipo, "Por sessão e mensal") + '</select></div>';
  h += CL.tabela([["Paciente", x => '<b>' + esc(x.paciente) + '</b>'], ["Referência", x => esc(x.referencia)], ["Vencimento", x => CL.fd(x.vencimento)], ["Valor", x => CL.R$(x.valor), 1], ["Pago", x => CL.R$(x.pago), 1], ["Saldo", x => '<b>' + CL.R$(x.saldo) + '</b>', 1], ["Situação", x => CL.chipConta(x.situacao) + CL.tagOmie(x)],
    ["", x => '<span class="acoes-l">' + (x.situacao !== "Recebido" && !x.omie ? '<button type="button" class="btn small primary" data-receber="' + esc(x.chave) + '" title="Marcar como pago (baixa manual)">Dar baixa</button>' + (CL.linkOmie ? '<button type="button" class="btn small" data-link-omie="' + esc(x.chave) + '" title="Em teste: gera a cobrança e o Pix no Omie.CASH">Link Omie</button>' : '') + '<button type="button" class="btn small" data-cobrar-pac="' + esc(x.paciente_id) + '" data-chave="' + esc(x.chave) + '">WhatsApp</button>' : '') + '<button type="button" class="btn small ghost" data-paciente-fin="' + esc(x.paciente_id) + '">Paciente</button></span>']],
    l, "Nenhuma conta nessa seleção.");
  el.innerHTML = h;
  const qi = $("cb-q"); if(F._foco){ qi.focus(); qi.setSelectionRange(qi.value.length, qi.value.length); F._foco = false; }
  qi.oninput = () => { clearTimeout(F._t); F._t = setTimeout(() => { F.q = qi.value; F._foco = true; CL.render(); }, 300); };
};

/* ---------- recebimentos ---------- */
CL.TELAS.recebimentos = async el => {
  const de = F.rec + "-01", ate = CL.fimMes(F.rec);
  const {data, error} = await sb.from("clin_recebimentos").select("*,clin_pacientes(nome),clin_recebimento_sessoes(sessao_id,valor,repasse,repasse_id)").gte("recebido_em", de).lte("recebido_em", ate).order("recebido_em", {ascending: false}).order("criado_em", {ascending: false});
  if(error) throw error;
  const l = data || [], ok = l.filter(r => !r.estornado);
  const porForma = {}; ok.forEach(r => porForma[r.forma || "—"] = (porForma[r.forma || "—"] || 0) + Number(r.valor));
  let h = '<div class="topo"><h1>Recebimentos</h1>' + seletorMes("rec", F.rec) + '</div>'
    + CL.kpis([{n: "Recebido no mês", v: CL.R$(ok.reduce((a, r) => a + Number(r.valor), 0)), d: ok.length + " recebimentos"}].concat(Object.entries(porForma).map(([k, v]) => ({n: k, v: CL.R$(v)}))))
    + CL.tabela([["Data", r => CL.fd(r.recebido_em)], ["Paciente", r => '<b>' + esc(r.clin_pacientes ? r.clin_pacientes.nome : r.paciente_id) + '</b>'], ["Valor", r => (r.estornado ? '<s>' : '<b>') + CL.R$(r.valor) + (r.estornado ? '</s>' : '</b>'), 1], ["Forma", r => esc(r.forma || "—")],
      ["Sessões", r => (r.clin_recebimento_sessoes || []).length], ["Repasse", r => CL.R$((r.clin_recebimento_sessoes || []).reduce((a, x) => a + Number(x.repasse || 0), 0)), 1],
      ["Registrado por", r => esc(r.criado_por || "") + (r.obs ? '<br><small>' + esc(r.obs) + '</small>' : '')],
      ["", r => r.estornado ? '<span class="pill r">Estornado</span>' : '<button type="button" class="btn small ghost mau" data-estornar="' + esc(r.id) + '">Estornar</button>']], l, "Nenhum recebimento no mês.");
  el.innerHTML = h;
};

/* ---------- faturamento mensal ---------- */
const FAT_ST = ["Aberto", "Fechado", "Enviado ao Omie", "Faturado", "Erro", "Cancelado"];
CL.TELAS.faturamento = async el => {
  const {data, error} = await sb.from("clin_faturamento").select("*,clin_pacientes(nome,cpf)").eq("competencia", F.fat).order("status").limit(2000);
  if(error) throw error;
  const l = (data || []).sort((a, b) => String(a.clin_pacientes && a.clin_pacientes.nome).localeCompare(String(b.clin_pacientes && b.clin_pacientes.nome), "pt-BR"));
  const tot = l.filter(x => x.status !== "Cancelado").reduce((a, x) => a + Number(x.valor_total), 0);
  let h = '<div class="topo"><h1>Faturamento mensal</h1>' + seletorMes("fat", F.fat) + '</div>'
    + '<p class="hint">Uma linha por paciente com as sessões realizadas (e faltas sem aviso) da competência, para emitir a nota fiscal no Omie. "Gerar / atualizar" soma as sessões; linhas já fechadas não mudam.</p>'
    + CL.kpis([{n: "Pacientes", v: CL.num(l.length)}, {n: "Valor da competência", v: CL.R$(tot)}].concat(FAT_ST.map(s => { const n = l.filter(x => x.status === s).length; return n ? {n: s, v: n} : null; })))
    + '<div class="acoes"><button type="button" class="btn primary" data-fat-gerar>Gerar / atualizar ' + esc(CL.nomeMes(F.fat)) + '</button>' + (l.some(x => x.status === "Aberto") ? '<button type="button" class="btn" data-fat-fechar>Fechar os abertos</button>' : '') + (l.length ? '<button type="button" class="btn ghost" data-fat-csv>Baixar planilha (CSV)</button>' : '') + '</div>'
    + CL.tabela([["Paciente", x => '<b>' + esc(x.clin_pacientes ? x.clin_pacientes.nome : x.paciente_id) + '</b><br><small>CPF ' + esc((x.clin_pacientes && x.clin_pacientes.cpf) || "—") + '</small>'], ["Sessões", x => x.qtd, 1], ["Valor", x => '<b>' + CL.R$(x.valor_total) + '</b>', 1],
      ["Situação", x => '<select class="sel mini" data-fat="' + esc(x.id) + '" data-k="status">' + CL.opts(FAT_ST, x.status) + '</select>'],
      ["Nota fiscal", x => '<input class="sel mini" data-fat="' + esc(x.id) + '" data-k="numero_nf" placeholder="nº" value="' + esc(x.numero_nf || "") + '"> <input type="date" class="sel mini" data-fat="' + esc(x.id) + '" data-k="data_nf" value="' + esc(x.data_nf || "") + '">'],
      ["Cliente Omie", x => '<input class="sel mini" data-fat="' + esc(x.id) + '" data-k="codigo_cliente_omie" value="' + esc(x.codigo_cliente_omie || "") + '">']], l, "Nada gerado para esta competência ainda.");
  el.innerHTML = h; CL._fat = l;
};

/* ---------- repasse ---------- */
function periodo(){
  const m = F.rep.mes; if(F.rep.per === "q1") return [m + "-01", m + "-15"]; if(F.rep.per === "q2") return [m + "-16", CL.fimMes(m)]; return [m + "-01", CL.fimMes(m)];
}
CL.TELAS.repasses = async el => {
  const [ini, fim] = periodo();
  const [it, fe] = await Promise.all([sb.rpc("clin_repasse_itens", {p_ini: ini, p_fim: fim, p_criterio: F.rep.crit, p_pro: null, p_abertos: true}),
    sb.from("clin_repasses").select("*").gte("periodo_fim", CL.mesSoma(F.rep.mes, -2) + "-01").order("fechado_em", {ascending: false}).limit(100)]);
  if(it.error) throw it.error;
  const itens = it.data || []; CL._repItens = itens;
  const pros = [...new Set(itens.map(x => x.profissional_id))].map(id => { const l = itens.filter(x => x.profissional_id === id);
    return {id, nome: l[0].profissional, qtd: l.length, bruto: l.reduce((a, x) => a + Number(x.valor), 0), rep: l.reduce((a, x) => a + Number(x.repasse || 0), 0), sem: l.filter(x => x.repasse === null).length}; }).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const tot = pros.reduce((a, p) => a + p.rep, 0), totB = pros.reduce((a, p) => a + p.bruto, 0);
  let h = '<div class="topo"><h1>Repasse dos psicólogos</h1></div>'
    + '<p class="hint">' + (F.rep.crit === "pagamento" ? 'Conta pelo dia em que o paciente <b>pagou</b>: uma sessão de outubro paga em novembro entra no repasse de novembro.' : 'Conta pela <b>data da sessão</b> (competência), só o que já foi pago.') + ' O percentual ou valor fixo vem das regras de repasse vigentes na data da sessão e fica guardado no recebimento.</p>'
    + '<div class="bar">' + seletorMes("rep", F.rep.mes) + '<div class="seg">' + [["q1", "1ª quinzena"], ["q2", "2ª quinzena"], ["mes", "Mês inteiro"]].map(([k, n]) => '<button type="button" data-rper="' + k + '" aria-pressed="' + (F.rep.per === k) + '">' + n + '</button>').join("") + '</div>'
    + '<select class="sel" data-rcrit>' + CL.opts([["pagamento", "Pela data do pagamento"], ["competencia", "Pela data da sessão"]], F.rep.crit) + '</select></div>'
    + '<p class="hint"><b>' + CL.fd(ini) + ' a ' + CL.fd(fim) + '</b> · em aberto (ainda não fechado)</p>'
    + CL.kpis([{n: "Recebido no período", v: CL.R$(totB)}, {n: "Repasse a fechar", v: CL.R$(tot)}, {n: "Fica com a Wainer", v: CL.R$(totB - tot)}, pros.some(p => p.sem) ? {n: "Pagas sem regra", v: pros.reduce((a, p) => a + p.sem, 0), tom: "mau", d: "cadastre a regra e recalcule"} : null])
    + CL.tabela([["Profissional", p => '<b>' + esc(p.nome) + '</b>'], ["Sessões pagas", p => p.qtd, 1], ["Recebido", p => CL.R$(p.bruto), 1], ["Repasse", p => '<b>' + CL.R$(p.rep) + '</b>', 1], ["Sem regra", p => p.sem ? '<b class="mau-t">' + p.sem + '</b>' : '—', 1],
      ["", p => '<span class="acoes-l"><button type="button" class="btn small" data-rep-ver="' + esc(p.id) + '">Ver sessões</button><button type="button" class="btn small primary" data-rep-fechar="' + esc(p.id) + '"' + (p.sem ? ' disabled' : '') + '>Fechar</button></span>']], pros, "Nada em aberto neste período.")
    + '<div class="acoes"><button type="button" class="btn ghost" data-rep-recalc>Recalcular as pagas sem regra</button>' + (CL.pode.cad || CL.pode.fin ? '<a class="btn ghost" href="#cadastros/regras">Regras de repasse</a>' : '') + '</div>';
  const fl = fe.data || [];
  h += '<h2 class="sec">Repasses fechados</h2>' + CL.tabela([["Profissional", r => '<b>' + esc(CL.pro(r.profissional_id).nome) + '</b>'], ["Período", r => CL.fd(r.periodo_ini) + " a " + CL.fd(r.periodo_fim) + '<br><small>' + (r.criterio === "pagamento" ? "pela data do pagamento" : "pela data da sessão") + '</small>'],
    ["Sessões", r => r.qtd, 1], ["Recebido", r => CL.R$(r.bruto), 1], ["Repasse", r => '<b>' + CL.R$(r.repasse) + '</b>', 1],
    ["Situação", r => r.status === "Pago" ? '<span class="pill v">Pago ' + CL.fdc(r.pago_em) + '</span>' : r.status === "Cancelado" ? '<span class="pill">Cancelado</span>' : '<span class="pill a">Fechado</span>'],
    ["", r => '<span class="acoes-l">' + (r.status === "Fechado" ? '<button type="button" class="btn small primary" data-rep-pago="' + esc(r.id) + '">Marcar pago</button><button type="button" class="btn small ghost mau" data-rep-cancelar="' + esc(r.id) + '">Cancelar</button>' : '') + (r.status === "Pago" ? '<button type="button" class="btn small ghost" data-rep-despagar="' + esc(r.id) + '">Desmarcar pago</button>' : '') + '<button type="button" class="btn small ghost" data-rep-det="' + esc(r.id) + '" data-pro="' + esc(r.profissional_id) + '" data-ini="' + r.periodo_ini + '" data-fim="' + r.periodo_fim + '" data-crit="' + r.criterio + '">Sessões</button></span>']], fl, "Nenhum repasse fechado nos últimos meses.");
  el.innerHTML = h;
};
function detalheRep(l, titulo){
  CL.abrir('<h2>' + esc(titulo) + '</h2>' + CL.tabela([["Sessão", x => CL.fd(x.data)], ["Paciente", x => esc(x.paciente)], ["Serviço", x => esc(x.servico || "—")], ["Pago em", x => CL.fd(x.recebido_em)], ["Recebido", x => CL.R$(x.valor), 1],
    ["Regra", x => x.tipo_repasse === "Percentual" ? Math.round(Number(x.percentual) * 1000) / 10 + "%" : x.tipo_repasse ? "fixo " + CL.R$(x.valor_fixo) : '<b class="mau-t">sem regra</b>'], ["Repasse", x => '<b>' + CL.R$(x.repasse) + '</b>', 1]], l, "Nenhuma sessão.")
    + '<div class="acoes"><button type="button" class="btn ghost" data-fechar>Fechar</button></div>');
}

/* ---------- eventos ---------- */
document.addEventListener("click", async e => {
  const t = e.target;
  const fm = t.closest("[data-fmes]"); if(fm){ const k = fm.dataset.fmes, d = Number(fm.dataset.d); if(k === "rep") F.rep.mes = CL.mesSoma(F.rep.mes, d); else F[k] = CL.mesSoma(F[k], d); CL.render(); return; }
  const fs = t.closest("[data-fsit]"); if(fs){ F.sit = fs.dataset.fsit; CL.render(); return; }
  const rc = t.closest("[data-receber]"); if(rc){ receber(rc.dataset.receber); return; }
  const lk = t.closest("[data-link-omie]"); if(lk){ CL.linkOmieAbrir(lk.dataset.linkOmie); return; }
  const cp = t.closest("[data-cobrar-pac]"); if(cp){ let contas = null; if(cp.dataset.chave){ const r = await sb.from("clin_contas").select("*").eq("chave", cp.dataset.chave); contas = r.data || []; } cobrar(cp.dataset.cobrarPac, contas); return; }
  const pf = t.closest("[data-paciente-fin]"); if(pf){ CL.fichaPaciente(pf.dataset.pacienteFin, "contas"); return; }
  const es = t.closest("[data-estornar]"); if(es){ const mot = prompt("Estornar este recebimento? As sessões voltam a ficar em aberto.\n\nMotivo (opcional):"); if(mot === null) return;
    const {error} = await sb.rpc("clin_estornar", {p_recebimento: es.dataset.estornar, p_motivo: mot || null}); if(error){ alert(error.message); return; } CL.toast("Recebimento estornado"); CL.render(); return; }
  if(t.closest("[data-fat-gerar]")){ const b = t.closest("[data-fat-gerar]"); b.disabled = true; const {data, error} = await sb.rpc("clin_faturamento_gerar", {p_comp: F.fat}); if(error){ alert(error.message); b.disabled = false; return; } CL.toast((data && data.pacientes) + " paciente(s) atualizados"); CL.render(); return; }
  if(t.closest("[data-fat-fechar]")){ if(!confirm("Fechar todas as linhas abertas de " + CL.nomeMes(F.fat) + "? Depois de fechadas elas não mudam mais quando você gerar de novo.")) return;
    const {error} = await sb.from("clin_faturamento").update({status: "Fechado", data_fechamento: new Date().toISOString()}).eq("competencia", F.fat).eq("status", "Aberto"); if(error){ alert(error.message); return; } CL.render(); return; }
  if(t.closest("[data-fat-csv]")){
    const l = CL._fat || [], q = v => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
    const csv = [["Competência", "Paciente", "CPF", "Sessões", "Valor", "Situação", "Nota", "Data da nota", "Cliente Omie"].map(q).join(";")].concat(l.map(x => [x.competencia, x.clin_pacientes && x.clin_pacientes.nome, x.clin_pacientes && x.clin_pacientes.cpf, x.qtd, String(x.valor_total).replace(".", ","), x.status, x.numero_nf, x.data_nf, x.codigo_cliente_omie].map(q).join(";"))).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + csv], {type: "text/csv"})); a.download = "faturamento-clinica-" + F.fat + ".csv"; a.click(); return; }
  const rp = t.closest("[data-rper]"); if(rp){ F.rep.per = rp.dataset.rper; CL.render(); return; }
  const rv = t.closest("[data-rep-ver]"); if(rv){ const l = (CL._repItens || []).filter(x => x.profissional_id === rv.dataset.repVer); detalheRep(l, "Em aberto · " + CL.pro(rv.dataset.repVer).nome); return; }
  const rf = t.closest("[data-rep-fechar]"); if(rf){ const [ini, fim] = periodo(); const nome = CL.pro(rf.dataset.repFechar).nome;
    if(!confirm("Fechar o repasse de " + nome + " de " + CL.fd(ini) + " a " + CL.fd(fim) + "?")) return;
    const {data, error} = await sb.rpc("clin_repasse_fechar", {p_pro: rf.dataset.repFechar, p_ini: ini, p_fim: fim, p_criterio: F.rep.crit, p_obs: null});
    if(error){ alert(error.message); return; } CL.toast("Repasse fechado: " + CL.R$(data.repasse)); CL.render(); return; }
  if(t.closest("[data-rep-recalc]")){ const {data, error} = await sb.rpc("clin_repasse_recalcular"); if(error){ alert(error.message); return; } CL.toast((data && data.atualizados) + " atualizada(s)"); CL.render(); return; }
  const pg = t.closest("[data-rep-pago]"); if(pg){ const d = prompt("Data do pagamento (dd/mm/aaaa):", CL.fd(CL.hoje())); if(!d) return; const m = d.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); if(!m){ alert("Data inválida."); return; }
    const {error} = await sb.from("clin_repasses").update({status: "Pago", pago_em: m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0")}).eq("id", pg.dataset.repPago); if(error){ alert(error.message); return; } CL.render(); return; }
  const dp = t.closest("[data-rep-despagar]"); if(dp){ const {error} = await sb.from("clin_repasses").update({status: "Fechado", pago_em: null}).eq("id", dp.dataset.repDespagar); if(error){ alert(error.message); return; } CL.render(); return; }
  const rcn = t.closest("[data-rep-cancelar]"); if(rcn){ if(!confirm("Cancelar este fechamento? As sessões voltam para o repasse em aberto.")) return; const {error} = await sb.rpc("clin_repasse_cancelar", {p_id: rcn.dataset.repCancelar}); if(error){ alert(error.message); return; } CL.render(); return; }
  const rd = t.closest("[data-rep-det]"); if(rd){ const {data, error} = await sb.rpc("clin_repasse_itens", {p_ini: rd.dataset.ini, p_fim: rd.dataset.fim, p_criterio: rd.dataset.crit, p_pro: rd.dataset.pro, p_abertos: false});
    if(error){ alert(error.message); return; } detalheRep((data || []).filter(x => x.repasse_id === rd.dataset.repDet), "Repasse " + rd.dataset.repDet + " · " + CL.pro(rd.dataset.pro).nome); return; }
});
document.addEventListener("change", async e => {
  const t = e.target;
  const mv = t.closest("[data-fmes-v]"); if(mv && mv.value){ const k = mv.dataset.fmesV; if(k === "rep") F.rep.mes = mv.value; else F[k] = mv.value; CL.render(); return; }
  if(t.matches("[data-ftipo]")){ F.tipo = t.value; CL.render(); return; }
  if(t.matches("[data-rcrit]")){ F.rep.crit = t.value; CL.render(); return; }
  const fa = t.closest("[data-fat]"); if(fa){ const o = {}; o[fa.dataset.k] = fa.value || null; if(fa.dataset.k === "status" && fa.value === "Fechado") o.data_fechamento = new Date().toISOString();
    const {error} = await sb.from("clin_faturamento").update(o).eq("id", fa.dataset.fat); if(error){ alert(error.message); return; } CL.toast("Salvo"); if(fa.dataset.k === "status") CL.render(); return; }
});
})();
