/* ---------- Wainer Play: área própria de análise ----------
   Assinatura do Wainer Play (curso WPLAY, vendida e cancelada pela Hotmart). Fica separada das pós e formações
   porque o volume de cancelamentos da assinatura atrapalhava o acompanhamento dos outros cursos.
   Ativo = matrícula Ativa com o fim do acesso vazio ou no futuro. Saída = data de cancelamento ou de trancamento.
   Churn do mês = (cancelamentos + trancamentos do mês) ÷ ativos no início do mês. */
const WP = {};
async function wpDados(){
  if(WP.l) return WP.l;
  const l = await todas("matriculas", 'IDMatrícula,IDAluno,StatusMatricula,DataEntrada,DataCancelamento,DataTrancamento,DataFimAcesso,MotivoCancelamento,TipoAcesso', x => x.eq("IDCurso", WP_ID), "wp-mats");
  const h = iso(hoje);
  l.forEach(x => {
    x._saida = x.DataCancelamento || x.DataTrancamento || null;
    x._tipo = x.DataCancelamento ? "Cancelamento" : x.DataTrancamento ? "Trancamento" : null;
    x._ativo = x.StatusMatricula === "Ativa" && (!x.DataFimAcesso || x.DataFimAcesso >= h);
    x._expirado = x.StatusMatricula === "Ativa" && x.DataFimAcesso && x.DataFimAcesso < h;
    const fim = x._saida || (x._ativo ? h : x.DataFimAcesso);
    x._dias = x.DataEntrada && fim ? Math.max(0, Math.round((new Date(fim) - new Date(x.DataEntrada)) / 864e5)) : null;
  });
  return (WP.l = l);
}
function wpSerie(l, n){
  const out = [];
  for(let i = n - 1; i >= 0; i--){
    const ini = inicioMes(hoje, -i), fim = new Date(ini.getFullYear(), ini.getMonth() + 1, 0), k = iso(ini).slice(0, 7), fi = iso(fim), ii = iso(ini);
    const ativoEm = d => l.filter(x => x.DataEntrada && x.DataEntrada <= d && (!x._saida || x._saida > d) && !(x.DataFimAcesso && x.DataFimAcesso < d && !x._saida)).length;
    const antes = iso(new Date(ini.getTime() - 864e5));
    const ent = l.filter(x => (x.DataEntrada || "").startsWith(k)).length, can = l.filter(x => (x.DataCancelamento || "").startsWith(k)).length, tra = l.filter(x => (x.DataTrancamento || "").startsWith(k)).length;
    const a0 = ativoEm(antes);
    out.push({k, rot: ini.toLocaleDateString("pt-BR", {month: "short"}).replace(".", "") + "/" + String(ini.getFullYear()).slice(2), ent, can, tra, ini: a0, fim: ativoEm(fi < iso(hoje) ? fi : iso(hoje)), churn: a0 ? (can + tra) / a0 * 100 : null});
  }
  return out;
}
const wpPct = v => v == null ? "—" : v.toLocaleString("pt-BR", {maximumFractionDigits: 1}) + "%";
const wpTempo = d => d == null ? "—" : d < 31 ? d + " dias" : d < 365 ? Math.round(d / 30.4) + " meses" : (d / 365).toLocaleString("pt-BR", {maximumFractionDigits: 1}) + " anos";
function wpCss(){
  if(document.getElementById("wp-css")) return;
  const s = document.createElement("style"); s.id = "wp-css";
  s.textContent = `.wp-col{display:flex;gap:8px;align-items:flex-end;height:170px;padding-top:8px}
.wp-col .m{flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;min-width:0}
.wp-col .b{flex:1;width:100%;display:flex;gap:2px;align-items:flex-end;justify-content:center}
.wp-col .b i{display:block;width:42%;max-width:14px;border-radius:4px 4px 0 0}
.wp-col .e{background:var(--ok)} .wp-col .c{background:var(--rose)} .wp-col .t{background:var(--amber)}
.wp-col .b .s{display:flex;flex-direction:column;justify-content:flex-end;width:42%;max-width:14px;gap:1px}.wp-col .b .s i{width:100%;max-width:none}
.wp-col span{font-size:11px;color:var(--muted);font-weight:700;white-space:nowrap}
.wp-aviso{background:var(--marca-suave);color:var(--marca);border-radius:14px;padding:10px 14px;font-size:13.5px;font-weight:600;margin:0 0 14px}`;
  document.head.appendChild(s);
}
async function telaWpPainel(m){
  wpCss(); m.querySelector(".aviso") && m.querySelector(".aviso").remove();
  const l = await wpDados(), s = wpSerie(l, 12), mes = s[s.length - 1], h = iso(hoje), em30 = iso(new Date(hoje.getTime() + 30 * 864e5));
  const ativos = l.filter(x => x._ativo), venc = ativos.filter(x => x.DataFimAcesso && x.DataFimAcesso <= em30), exp = l.filter(x => x._expirado);
  const d12 = iso(inicioMes(hoje, -11)), saidas12 = l.filter(x => x._saida && x._saida >= d12);
  const churnMed = s.slice(0, -1).filter(x => x.churn != null), cm = churnMed.length ? churnMed.reduce((a, x) => a + x.churn, 0) / churnMed.length : null;
  const perm = saidas12.map(x => x._dias).filter(v => v != null).sort((a, b) => a - b), med = perm.length ? perm[Math.floor(perm.length / 2)] : null;
  const mx = Math.max(1, ...s.map(x => Math.max(x.ent, x.can + x.tra)));
  m.innerHTML += '<div class="wp-aviso">O Wainer Play é uma assinatura da Hotmart e tem um ritmo de entradas e cancelamentos bem diferente das pós e formações. Por isso ele fica nesta área e sai das contas de saídas das outras telas (lá dá para incluir de volta).</div>'
    + kpis([{n: "Assinantes ativos", v: ativos.length, d: exp.length ? exp.length + " com acesso vencido e matrícula ainda ativa" : ""},
      {n: "Entradas no mês", v: mes.ent, tom: "ok"}, {n: "Cancelamentos no mês", v: mes.can, tom: "mau"}, {n: "Trancamentos no mês", v: mes.tra, tom: "atencao"},
      {n: "Churn do mês", v: wpPct(mes.churn), d: "média de 12 meses: " + wpPct(cm)}, {n: "Permanência de quem saiu", v: wpTempo(med), d: "mediana dos últimos 12 meses"},
      {n: "Acesso vencendo em 30 dias", v: venc.length, tom: venc.length ? "atencao" : "", d: "chance de renovação"}])
    + '<div class="painel"><h3>Entradas e saídas por mês</h3><div class="wp-col">' + s.map(x => '<div class="m" title="' + x.rot + ': ' + x.ent + ' entradas, ' + x.can + ' cancelamentos, ' + x.tra + ' trancamentos"><div class="b"><i class="e" style="height:' + (x.ent / mx * 100) + '%"></i><span class="s"><i class="t" style="height:' + (x.tra / mx * 100) + '%;display:block"></i><i class="c" style="height:' + (x.can / mx * 100) + '%;display:block"></i></span></div><span>' + x.rot + '</span></div>').join("") + '</div>'
    + '<div class="leg"><span><i style="background:var(--ok)"></i>Entradas</span><span><i style="background:var(--rose)"></i>Cancelamentos</span><span><i style="background:var(--amber)"></i>Trancamentos</span></div></div>'
    + '<div class="dois">' + barras("Motivos dos cancelamentos (12 meses)", contar(l.filter(x => x.DataCancelamento && x.DataCancelamento >= d12), x => x.MotivoCancelamento || "Sem motivo"), 8)
    + barras("Quanto tempo ficaram antes de sair (12 meses)", [["Até 1 mês", perm.filter(d => d <= 31).length], ["1 a 3 meses", perm.filter(d => d > 31 && d <= 92).length], ["3 a 6 meses", perm.filter(d => d > 92 && d <= 183).length], ["6 a 12 meses", perm.filter(d => d > 183 && d <= 366).length], ["Mais de 1 ano", perm.filter(d => d > 366).length]], 5) + '</div>'
    + '<h3 style="margin:18px 0 8px">Mês a mês</h3>' + tabelaHtml([["Mês", x => '<b>' + esc(x.rot) + '</b>'], ["Ativos no início", x => num(x.ini), 1], ["Entradas", x => num(x.ent), 1], ["Cancelamentos", x => num(x.can), 1], ["Trancamentos", x => num(x.tra), 1], ["Saldo", x => { const v = x.ent - x.can - x.tra; return '<b style="color:' + (v >= 0 ? "var(--ok)" : "var(--critico-texto)") + '">' + (v > 0 ? "+" : "") + num(v) + '</b>'; }, 1], ["Ativos no fim", x => num(x.fim), 1], ["Churn", x => wpPct(x.churn), 1]], s.slice().reverse());
  LISTA = []; ABRIR = null;
}
async function telaWpSaidas(m){
  wpCss(); m.querySelector(".aviso") && m.querySelector(".aviso").remove();
  const l = await wpDados(), d12 = iso(inicioMes(hoje, -11)), ini = iso(inicioMes(hoje));
  const base = l.filter(x => x._saida && (st.f.todos || x._saida >= d12));
  let lista = base.filter(x => (!st.filtro || (st.filtro === "mes" ? x._saida >= ini : x._tipo === st.filtro)) && (!st.f.motivo || (x.MotivoCancelamento || "Sem motivo") === st.f.motivo));
  await nomesAlunos(lista.slice(0, 3000).map(x => x.IDAluno));
  lista = lista.filter(x => busca({n: nomeAluno(x.IDAluno), mo: x.MotivoCancelamento}, st.q)).sort((a, b) => b._saida.localeCompare(a._saida));
  LISTA = lista; ABRIR = x => fichaAluno(x.IDAluno);
  m.innerHTML += kpis([{n: "Saídas " + (st.f.todos ? "(todo o histórico)" : "(12 meses)"), v: base.length, filtro: null}, {n: "No mês", v: base.filter(x => x._saida >= ini).length, filtro: "mes"},
      {n: "Cancelamentos", v: base.filter(x => x._tipo === "Cancelamento").length, filtro: "Cancelamento", tom: "mau"}, {n: "Trancamentos", v: base.filter(x => x._tipo === "Trancamento").length, filtro: "Trancamento", tom: "atencao"}])
    + '<div class="bar"><input type="search" id="q" placeholder="Buscar aluno ou motivo" value="' + esc(st.q) + '">' + selecao("motivo", "Motivo", [...new Set(base.map(x => x.MotivoCancelamento || "Sem motivo"))], st.f.motivo)
    + '<label class="chk"><input type="checkbox" data-todos="1"' + (st.f.todos ? " checked" : "") + '> Ver todo o histórico</label><span class="hint">' + num(lista.length) + ' saídas</span></div>'
    + tabelaHtml([["Data", x => fds(x._saida)], ["Aluno", x => '<b>' + esc(nomeAluno(x.IDAluno)) + '</b>'], ["Tipo", x => pill(x._tipo)], ["Motivo", x => esc(x.MotivoCancelamento || "—")], ["Entrou em", x => fds(x.DataEntrada)], ["Ficou", x => esc(wpTempo(x._dias)), 1]], lista.slice(0, 500))
    + (lista.length > 500 ? '<p class="hint">Mostrando 500 de ' + num(lista.length) + '. Use a busca ou os filtros.</p>' : '');
}
async function telaWpAssinantes(m){
  wpCss(); m.querySelector(".aviso") && m.querySelector(".aviso").remove();
  const l = await wpDados(), em30 = iso(new Date(hoje.getTime() + 30 * 864e5)), ini = iso(inicioMes(hoje));
  const ativos = l.filter(x => x._ativo), exp = l.filter(x => x._expirado);
  const grupos = {venc: ativos.filter(x => x.DataFimAcesso && x.DataFimAcesso <= em30), novos: ativos.filter(x => (x.DataEntrada || "") >= ini), expirado: exp};
  let lista = (st.filtro === "expirado" ? exp : st.filtro && grupos[st.filtro] ? grupos[st.filtro] : ativos);
  await nomesAlunos(lista.slice(0, 3000).map(x => x.IDAluno));
  lista = lista.filter(x => busca({n: nomeAluno(x.IDAluno)}, st.q)).sort((a, b) => st.filtro === "venc" ? String(a.DataFimAcesso).localeCompare(String(b.DataFimAcesso)) : String(b.DataEntrada).localeCompare(String(a.DataEntrada)));
  LISTA = lista; ABRIR = x => fichaAluno(x.IDAluno);
  m.innerHTML += kpis([{n: "Assinantes ativos", v: ativos.length, filtro: null}, {n: "Novos no mês", v: grupos.novos.length, filtro: "novos", tom: "ok"},
      {n: "Acesso vencendo em 30 dias", v: grupos.venc.length, filtro: "venc", tom: "atencao", d: "chance de renovação"}, {n: "Acesso vencido, matrícula ativa", v: exp.length, filtro: "expirado", tom: exp.length ? "mau" : "", d: "conferir na Hotmart"}])
    + '<div class="bar"><input type="search" id="q" placeholder="Buscar aluno" value="' + esc(st.q) + '"><span class="hint">' + num(lista.length) + ' assinantes</span></div>'
    + tabelaHtml([["Aluno", x => '<b>' + esc(nomeAluno(x.IDAluno)) + '</b>'], ["Entrou em", x => fds(x.DataEntrada)], ["Acesso até", x => fds(x.DataFimAcesso)], ["Assinante há", x => esc(wpTempo(x._dias)), 1], ["Situação", x => pill(x._expirado ? "Acesso vencido" : x.StatusMatricula)]], lista.slice(0, 500))
    + (lista.length > 500 ? '<p class="hint">Mostrando 500 de ' + num(lista.length) + '. Use a busca ou os filtros.</p>' : '');
}
Object.assign(TELAS, {"wp-painel": telaWpPainel, "wp-saidas": telaWpSaidas, "wp-assinantes": telaWpAssinantes});
