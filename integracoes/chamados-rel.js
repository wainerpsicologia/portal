/* Integrações › Relatório dos chamados (só chamados de Sistemas).
   Dados: RPC chamados_relatorio(p_ini, p_fim) — permissão integracoes.relatorio_chamados ou quem gere chamados (chamado_gestor()).
   Traz os chamados abertos no período, os que ainda estavam abertos e os concluídos no período; os números são calculados aqui.
   Exposto em window.ChamadosRel = {render(main, abasHtml), clique(e, render)}. */
(function(){
"use strict";
const P = window.Portal, sb = P.sb, esc = P.esc;
const R = {per: "mes", ini: "", fim: "", dados: null, erro: "", lendo: false, agrupar: "tipo", sit: ""};
const FECHADO = ["Concluído", "Cancelado"];
const iso = d => { d = new Date(d); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const hoje = () => iso(new Date());
const dSP = t => t ? iso(t) : "";   // data (fuso do navegador = São Paulo) de um timestamp
const br = d => d ? String(d).slice(0, 10).split("-").reverse().join("/") : "";
const num = n => Number(n || 0).toLocaleString("pt-BR");
const pct = (a, b) => b ? Math.round(a * 100 / b) + "%" : "—";
function periodo(p){
  const h = new Date(), y = h.getFullYear(), m = h.getMonth();
  if(p === "mes") return [iso(new Date(y, m, 1)), hoje()];
  if(p === "mesant") return [iso(new Date(y, m - 1, 1)), iso(new Date(y, m, 0))];
  if(p === "90") return [iso(new Date(Date.now() - 89 * 864e5)), hoje()];
  if(p === "ano") return [iso(new Date(y, 0, 1)), hoje()];
  return [R.ini || iso(new Date(y, m, 1)), R.fim || hoje()];
}
/* dias úteis entre duas datas (seg–sex), para o tempo de conclusão */
function uteis(a, b){
  let d = new Date(a + "T12:00"), f = new Date(b + "T12:00"), n = 0; if(f < d) return 0;
  while(d < f){ d.setDate(d.getDate() + 1); if(d.getDay() % 6) n++; }
  return n;
}
async function ler(){
  const [ini, fim] = periodo(R.per); R.ini = ini; R.fim = fim; R.lendo = true; R.erro = "";
  try{ const {data, error} = await sb.rpc("chamados_relatorio", {p_ini: ini, p_fim: fim}); if(error) throw error; R.dados = data || {lista: [], tipos: []}; }
  catch(e){ R.erro = e.message || String(e); R.dados = null; }
  R.lendo = false;
}
function calc(){
  const L = (R.dados && R.dados.lista) || [], ini = R.ini, fim = R.fim, hj = hoje();
  return L.map(c => {
    const cri = dSP(c.criado_em), con = c.concluido_em ? dSP(c.concluido_em) : "";
    const fechado = FECHADO.includes(c.status);
    return Object.assign({}, c, {
      cri, con, fechado,
      novo: cri >= ini && cri <= fim,
      concl: c.status === "Concluído" && con && con >= ini && con <= fim,
      aberto: !fechado,
      atrasado: !fechado && c.prazo && c.prazo < hj,
      noPrazo: c.status === "Concluído" && c.prazo && con ? con <= c.prazo : null,
      dias: c.status === "Concluído" && con ? uteis(cri, con) : null
    });
  });
}
const GRUPOS = [["tipo", "Tipo"], ["sistema", "Sistema"], ["setor", "Setor de quem abriu"], ["nome_resp", "Responsável"], ["prioridade", "Prioridade"], ["nome_solic", "Quem abriu"]];
function porGrupo(L, k){
  const g = {};
  L.forEach(c => { const v = c[k] || "(sem " + (k === "nome_resp" ? "responsável" : k === "setor" ? "setor" : "informação") + ")"; (g[v] = g[v] || []).push(c); });
  const ordemTipo = (R.dados && R.dados.tipos) || [];
  return Object.entries(g).map(([n, l]) => {
    const conc = l.filter(c => c.concl), comPrazo = conc.filter(c => c.noPrazo !== null), d = conc.filter(c => c.dias !== null);
    return {n, novos: l.filter(c => c.novo).length, concl: conc.length, abertos: l.filter(c => c.aberto).length, atras: l.filter(c => c.atrasado).length,
      prazo: pct(comPrazo.filter(c => c.noPrazo).length, comPrazo.length), media: d.length ? (d.reduce((a, c) => a + c.dias, 0) / d.length).toFixed(1).replace(".", ",") : "—"};
  }).sort((a, b) => k === "tipo" && ordemTipo.includes(a.n) && ordemTipo.includes(b.n) ? ordemTipo.indexOf(a.n) - ordemTipo.indexOf(b.n) : (b.novos + b.abertos) - (a.novos + a.abertos) || a.n.localeCompare(b.n, "pt-BR"));
}
function css(){
  if(document.getElementById("crel-css")) return;
  const s = document.createElement("style"); s.id = "crel-css";
  s.textContent = ".crel-per{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 16px}.crel-per input[type=date]{padding:6px 10px}.crel-per .sp{flex:1}"
    + ".crel-k .kpi{text-align:left;font:inherit;color:inherit;cursor:default}.crel-k .kpi small{display:block;font-size:12px;color:var(--muted);margin-top:2px}.crel-k button.kpi{cursor:pointer}.crel-k button.kpi[aria-pressed=true]{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}"
    + ".crel-k .kpi.ok b{color:var(--ok)}.crel-k .kpi.mau b{color:var(--critico-texto)}.crel-k .kpi.at b{color:var(--atencao-texto)}"
    + ".crel-t{width:100%;border-collapse:collapse;font-size:13.5px}.crel-t th{text-align:left;font-size:12px;color:var(--muted);font-weight:700;padding:8px 10px;border-bottom:1px solid var(--line)}.crel-t td{padding:8px 10px;border-bottom:1px solid var(--line);vertical-align:top}.crel-t .n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}"
    + ".crel-t tr:last-child td{border-bottom:0}.crel-w{overflow-x:auto}.crel-bar{display:inline-block;height:8px;border-radius:4px;background:var(--dado-1);vertical-align:middle;margin-right:6px;min-width:2px}.crel-bar.c{background:var(--dado-2)}"
    + ".crel-t a{color:var(--ink);font-weight:700;text-decoration:none}.crel-t a:hover{text-decoration:underline}.crel-st{font-size:11.5px;font-weight:700;border-radius:999px;padding:2px 8px;background:var(--superficie-2);white-space:nowrap}.crel-st.atr{background:var(--critico-suave);color:var(--critico-texto)}.crel-st.ok{background:var(--ok-suave);color:var(--ok)}"
    + ".crel-leg{display:flex;gap:14px;font-size:12px;color:var(--muted);font-weight:600;margin:0 0 8px}.crel-leg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px;background:var(--dado-1)}.crel-leg i.c{background:var(--dado-2)}";
  document.head.appendChild(s);
}
function corpo(){
  if(R.lendo && !R.dados) return '<div class="panel"><p>Carregando os chamados…</p></div>';
  if(R.erro) return '<div class="panel"><p>Não consegui carregar o relatório: ' + esc(R.erro) + '</p></div>';
  if(!R.dados) return '';
  const L = calc(), novos = L.filter(c => c.novo), conc = L.filter(c => c.concl), abertos = L.filter(c => c.aberto), atras = abertos.filter(c => c.atrasado);
  const comPrazo = conc.filter(c => c.noPrazo !== null), dd = conc.filter(c => c.dias !== null);
  const media = dd.length ? (dd.reduce((a, c) => a + c.dias, 0) / dd.length).toFixed(1).replace(".", ",") : "—";
  const k = (id, n, v, d, cls) => '<button type="button" class="kpi ' + (cls || "") + '" data-crel-sit="' + id + '" aria-pressed="' + (R.sit === id) + '"><span>' + n + '</span><b>' + v + '</b>' + (d ? '<small>' + d + '</small>' : '') + '</button>';
  let h = '<div class="kpis crel-k">'
    + k("novos", "Abertos no período", num(novos.length), br(R.ini) + " a " + br(R.fim))
    + k("concl", "Concluídos no período", num(conc.length), novos.length ? pct(conc.filter(c => c.novo).length, novos.length) + " dos abertos no período já concluídos" : "", "ok")
    + k("abertos", "Em aberto hoje", num(abertos.length), "", "")
    + k("atras", "Fora do prazo hoje", num(atras.length), abertos.length ? pct(atras.length, abertos.length) + " dos em aberto" : "", atras.length ? "mau" : "ok")
    + '<div class="kpi' + (comPrazo.length && comPrazo.filter(c => c.noPrazo).length / comPrazo.length < .7 ? ' at' : ' ok') + '"><span>Concluídos dentro do prazo</span><b>' + pct(comPrazo.filter(c => c.noPrazo).length, comPrazo.length) + '</b><small>' + num(comPrazo.length) + ' com prazo definido</small></div>'
    + '<div class="kpi"><span>Tempo médio até concluir</span><b>' + media + '</b><small>dias úteis, dos concluídos no período</small></div></div>';
  // por grupo
  const G = porGrupo(L.filter(c => c.novo || c.concl || c.aberto), R.agrupar), mx = Math.max(1, ...G.map(g => Math.max(g.novos, g.concl)));
  h += '<div class="panel"><h2>Por ' + esc((GRUPOS.find(x => x[0] === R.agrupar) || GRUPOS[0])[1].toLowerCase()) + '</h2><div class="bar" style="margin-top:8px">' + GRUPOS.map(([v, n]) => '<button type="button" class="chip" data-crel-g="' + v + '" aria-pressed="' + (R.agrupar === v) + '">' + n + '</button>').join("") + '</div>'
    + '<div class="crel-leg"><span><i></i>Abertos no período</span><span><i class="c"></i>Concluídos no período</span></div>'
    + '<div class="crel-w"><table class="crel-t"><thead><tr><th>' + esc((GRUPOS.find(x => x[0] === R.agrupar) || GRUPOS[0])[1]) + '</th><th style="min-width:160px"></th><th class="n">Abertos</th><th class="n">Concluídos</th><th class="n">Em aberto hoje</th><th class="n">Fora do prazo</th><th class="n">No prazo</th><th class="n">Média (dias úteis)</th></tr></thead><tbody>'
    + (G.map(g => '<tr><td><b>' + esc(g.n) + '</b></td><td><span class="crel-bar" style="width:' + Math.round(g.novos * 140 / mx) + 'px"></span><br><span class="crel-bar c" style="width:' + Math.round(g.concl * 140 / mx) + 'px"></span></td><td class="n">' + g.novos + '</td><td class="n">' + g.concl + '</td><td class="n">' + g.abertos + '</td><td class="n"' + (g.atras ? ' style="color:var(--critico-texto);font-weight:700"' : '') + '>' + g.atras + '</td><td class="n">' + g.prazo + '</td><td class="n">' + g.media + '</td></tr>').join("") || '<tr><td colspan="8">Nenhum chamado no período.</td></tr>')
    + '</tbody></table></div></div>';
  // lista
  const filtro = {novos: c => c.novo, concl: c => c.concl, abertos: c => c.aberto, atras: c => c.atrasado}[R.sit] || (c => c.novo || c.concl || c.aberto);
  const lista = L.filter(filtro).sort((a, b) => String(b.criado_em).localeCompare(String(a.criado_em)));
  const nomeSit = {novos: "abertos no período", concl: "concluídos no período", abertos: "em aberto hoje", atras: "fora do prazo hoje"}[R.sit];
  h += '<div class="panel"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><h2 style="flex:1">Chamados' + (nomeSit ? ' ' + nomeSit : ' do período') + ' <small style="font-family:var(--font);font-size:13px;color:var(--muted)">' + lista.length + '</small></h2>'
    + (R.sit ? '<button type="button" class="chip" data-crel-sit="">Ver todos</button>' : '') + '<button type="button" class="chip" data-crel-csv>Baixar planilha (CSV)</button></div>'
    + '<div class="crel-w"><table class="crel-t"><thead><tr><th>#</th><th>Chamado</th><th>Tipo</th><th>Sistema</th><th>Quem abriu</th><th>Responsável</th><th>Aberto</th><th>Prazo</th><th>Situação</th></tr></thead><tbody>'
    + (lista.map(c => '<tr><td class="n">' + c.id + '</td><td><a href="../chamados/#' + c.id + '">' + esc(c.titulo) + '</a></td><td>' + esc(c.tipo || "—") + '</td><td>' + esc(c.sistema || "") + '</td><td>' + esc(c.nome_solic || "") + (c.setor ? '<br><small style="color:var(--muted)">' + esc(c.setor) + '</small>' : '') + '</td><td>' + esc(c.nome_resp || "—") + '</td><td class="n">' + br(c.cri) + '</td><td class="n">' + br(c.prazo) + '</td><td>'
      + (c.status === "Concluído" ? '<span class="crel-st ok">Concluído ' + br(c.con).slice(0, 5) + (c.noPrazo === false ? ' · fora do prazo' : '') + '</span>' : c.atrasado ? '<span class="crel-st atr">' + esc(c.status) + ' · atrasado</span>' : '<span class="crel-st">' + esc(c.status) + '</span>') + '</td></tr>').join("") || '<tr><td colspan="9">Nenhum chamado.</td></tr>')
    + '</tbody></table></div></div>';
  R.listaAtual = lista;
  return h;
}
function render(main, abas){
  css();
  const per = [["mes", "Este mês"], ["mesant", "Mês passado"], ["90", "Últimos 90 dias"], ["ano", "Este ano"], ["outro", "Outro período"]];
  main.innerHTML = abas + '<h1>Relatório dos chamados</h1><p style="color:var(--muted);margin-top:4px">Como estão os chamados de Sistemas: quantos chegam, quantos são concluídos, dentro do prazo ou não, por tipo, sistema, setor e responsável. Clique num número para ver os chamados dele.</p>'
    + '<div class="crel-per">' + per.map(([v, n]) => '<button type="button" class="chip" data-crel-per="' + v + '" aria-pressed="' + (R.per === v) + '">' + n + '</button>').join("")
    + (R.per === "outro" ? '<label>De <input type="date" id="crel-ini" value="' + esc(R.ini) + '"></label><label>até <input type="date" id="crel-fim" value="' + esc(R.fim) + '" max="' + hoje() + '"></label>' : '') + '</div>'
    + '<div id="crel-corpo">' + corpo() + '</div>';
  if(!R.dados && !R.lendo && !R.erro) ler().then(() => { const b = document.getElementById("crel-corpo"); if(b) b.innerHTML = corpo(); });
  ["crel-ini", "crel-fim"].forEach(id => { const i = document.getElementById(id); if(i) i.onchange = () => { R[id === "crel-ini" ? "ini" : "fim"] = i.value; if(R.ini && R.fim && R.ini <= R.fim){ R.dados = null; render(main, abas); } }; });
}
function csv(){
  const L = R.listaAtual || [], q = v => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
  const linhas = [["Número", "Título", "Tipo", "Sistema", "Prioridade", "Status", "Quem abriu", "Setor", "Responsável", "Aberto em", "Prazo", "Concluído em", "Dentro do prazo", "Dias úteis até concluir"]]
    .concat(L.map(c => [c.id, c.titulo, c.tipo, c.sistema, c.prioridade, c.status, c.nome_solic, c.setor, c.nome_resp, br(c.cri), br(c.prazo), br(c.con), c.noPrazo === null ? "" : c.noPrazo ? "Sim" : "Não", c.dias == null ? "" : c.dias]));
  const b = new Blob(["\ufeff" + linhas.map(l => l.map(q).join(";")).join("\r\n")], {type: "text/csv;charset=utf-8"});
  const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "Chamados " + R.ini + " a " + R.fim + ".csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function clique(e, rerender){
  const p = e.target.closest("[data-crel-per]"); if(p){ R.per = p.dataset.crelPer; if(R.per !== "outro"){ R.ini = R.fim = ""; } R.dados = null; R.sit = ""; rerender(); return true; }
  const g = e.target.closest("[data-crel-g]"); if(g){ R.agrupar = g.dataset.crelG; document.getElementById("crel-corpo").innerHTML = corpo(); return true; }
  const s = e.target.closest("[data-crel-sit]"); if(s){ R.sit = R.sit === s.dataset.crelSit ? "" : s.dataset.crelSit; document.getElementById("crel-corpo").innerHTML = corpo(); return true; }
  if(e.target.closest("[data-crel-csv]")){ csv(); return true; }
  return false;
}
window.ChamadosRel = {render, clique};
})();
