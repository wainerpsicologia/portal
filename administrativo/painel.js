/* Administrativo › Resultados: o relatório mensal da manutenção (mesmos números da apresentação) + PowerPoint e planilhas. */
(function(){
"use strict";
const A = window.ADM, esc = A.esc, $ = A.$;
const S = {de: "", ate: "", f: Object.assign({}, A.F0), editM: null};
const PPTXJS = "https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js";

function periodoPadrao(){
  const meses = [...new Set(A.d.servicos.map(r => r.mes).filter(Boolean))].sort(); const ult = meses[meses.length - 1] || A.mesAtual();
  return {de: ult.slice(0, 4) + "-01", ate: ult, ult};
}
A.TELAS.painel = async (el) => {
  if(!S.de){ let p = null; try{ p = JSON.parse(localStorage.getItem("adm-periodo") || "null"); }catch(_){} const d = periodoPadrao(); S.de = (p && p.de) || d.de; S.ate = (p && p.ate) || d.ate; }
  pintar(el);
};
function pintar(el){
  el = el || $("corpo");
  try{ localStorage.setItem("adm-periodo", JSON.stringify({de: S.de, ate: S.ate})); }catch(_){}
  const R = A.resultados(A.C, S.de, S.ate, S.f), k = R.k, multi = R.meses.length > 1, PR = A.resumoOrc();
  const dest = Object.fromEntries(A.d.destaques.map(d => [d.mes, d.texto]));
  const ult = periodoPadrao().ult, ano = S.ate.slice(0, 4);
  const presets = [["Último mês", ult, ult], ["Acumulado do ano", ult.slice(0, 4) + "-01", ult], ["Ano todo", ano + "-01", ano + "-12"]];
  const mesesOp = []; const y0 = Math.min(+((A.d.servicos.map(r => r.mes).filter(Boolean).sort()[0]) || ult).slice(0, 4), +ult.slice(0, 4)); for(let y = y0; y <= +ult.slice(0, 4) + 1; y++) for(let m = 1; m <= 12; m++) mesesOp.push(y + "-" + A.pad(m));
  const op = k0 => [...new Set(A.C.flatMap(e => k0 === "setor" ? e.setores : k0 === "cat" ? e.cats : k0 === "tipo" ? e.tipos : [k0 === "local" ? e.local : e.prestador]).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const podeEditar = !A.DIR && (A.pode.servicos || A.pode.obras);
  let h = '<div class="topo"><div><h1>Manutenção predial / equipamento</h1><p class="sub-t">Resultados de ' + esc(A.periodoTexto(S.de, S.ate)) + '</p></div>'
    + '<div class="acoes-l"><button type="button" class="btn primary" id="pn-pptx">' + A.P.icon("baixar") + ' Slides (PowerPoint)</button><button type="button" class="btn" id="pn-csv">' + A.P.icon("baixar") + ' Planilhas</button></div></div>'
    + '<div class="ad-filtros"><div class="seg">' + presets.map(([n, d, a]) => '<button type="button" data-per="' + d + '|' + a + '" aria-pressed="' + (S.de === d && S.ate === a) + '">' + n + '</button>').join("") + '</div>'
    + '<span class="mesbox"><select id="pn-de" aria-label="De" class="sel">' + A.opts(mesesOp.map(m => [m, A.mesCurto(m)]), S.de) + '</select><span class="nota" style="margin:0">a</span><select id="pn-ate" aria-label="Até" class="sel">' + A.opts(mesesOp.map(m => [m, A.mesCurto(m)]), S.ate) + '</select></span></div>'
    + '<div class="ad-filtros">' + [["setor", "Todos os setores"], ["local", "Todas as áreas"], ["cat", "Todas as categorias"], ["tipo", "Todos os tipos"], ["prest", "Todos os prestadores"]].map(([k0, l]) => '<select class="sel" data-f="' + k0 + '" aria-label="' + l + '">' + A.opts(op(k0), S.f[k0], l) + '</select>').join("")
    + (Object.values(S.f).some(Boolean) ? '<button type="button" class="btn small ghost" id="pn-limpar">Limpar filtros</button>' : '') + '</div>';
  // destaques do período (como no slide 3)
  h += '<div class="ad-hero">' + [[A.mil(k.total), "Custo total de manutenções"], [String(k.n), "Serviços realizados"], k.obra ? [A.mil(k.obra), R.projetos.map(x => x[0]).join(", ") + " (" + A.pct(k.obra, k.total) + "% do total)", 1] : null, [A.mil(k.rot), "Manutenção de rotina (" + k.nRot + " serviços)"]].filter(Boolean)
    .map(([v, l, o]) => '<div class="ad-hero-c' + (o ? ' obra' : '') + '"><b>' + esc(v) + '</b><span>' + esc(l) + '</span></div>').join("") + '</div>';
  h += A.kpis([{v: A.brl0(k.mat), n: "Material"}, {v: A.brl0(k.mo), n: "Mão de obra"}, {v: A.brl0(k.nRot ? k.rotSrv / k.nRot : 0), n: "Média por serviço de rotina"}, {v: k.pend + " · " + k.semValor, n: "Pendentes · sem valor", tom: k.pend || k.semValor ? "atencao" : ""}]);
  if(multi){
    const maxM = Math.max(1, ...R.meses.map(m => R.porMes[m].rot));
    h += '<section class="painel ad-sec"><h3>Comparativo ' + esc(S.ate.slice(0, 4)) + ' <small>manutenções de rotina por mês, sem obras</small></h3><div class="ad-colw"><div class="ad-cols">' + R.meses.map((m, i) => { const v = R.porMes[m].rot, ob = R.porMes[m].obra, last = i === R.meses.length - 1;
      return '<div class="ad-col">' + (ob > 0 ? '<em class="ob">+ obra<br>' + esc(A.mil(ob)) + '</em>' : '') + '<small>' + A.rs(v) + '</small><i class="' + (ob > 0 ? "c-obra" : last ? "c-ult" : "c-rot") + '" style="height:' + (v / maxM * 100).toFixed(1) + '%"></i><span>' + A.mes3(m) + '</span></div>'; }).join("") + '</div></div>'
      + '<div class="leg"><span><i class="c-rot"></i>Rotina</span><span><i class="c-ult"></i>Último mês</span><span><i class="c-obra"></i>Mês com obra</span></div>'
      + (R.meses.some(m => !R.porMes[m].n) ? '<p class="nota">' + esc(R.meses.filter(m => !R.porMes[m].n).map(A.mesNome).join(", ")) + ': nenhuma manutenção no mês</p>' : '') + '</section>';
  }
  h += '<section class="painel ad-sec"><h3>O que marcou ' + (multi ? 'cada mês' : 'o mês') + ' <small>texto automático; ' + (podeEditar ? 'clique no lápis para escrever o seu' : 'a equipe pode escrever o seu') + '</small></h3><div class="ad-marcou">' + R.meses.map(m => { const pm = R.porMes[m], ob = pm.obra > 0;
    return '<div class="ad-mrow' + (ob ? ' obra' : '') + '"><b>' + A.mes3(m) + '</b><span class="v">' + A.rs(pm.rot + pm.obra) + '</span>'
      + (S.editM === m ? '<form class="ad-dest" data-mes="' + m + '"><input id="dest-in" value="' + esc(dest[m] || "") + '" placeholder="' + esc(A.destaqueAuto(pm)) + '"><button class="btn small primary">Salvar</button></form>' : '<span class="t">' + esc(dest[m] || A.destaqueAuto(pm)) + '</span>')
      + (podeEditar && S.editM !== m ? '<button type="button" class="ad-ic" data-dest="' + m + '" aria-label="Editar o destaque de ' + A.mesNome(m) + '">' + A.P.icon("edit") + '</button>' : '<span></span>') + '</div>'; }).join("") + '</div></section>';
  h += '<div class="dois">'
    + '<section class="painel"><h3>Por setor <small>rotina; serviço de vários setores é dividido igualmente</small></h3>' + A.barras(R.setor, k.rot) + '</section>'
    + '<section class="painel"><h3>Por categoria <small>rotina</small></h3>' + A.barras(R.cat, k.rot) + '</section>'
    + '<section class="painel"><h3>Onde mais gastamos <small>os 8 locais de maior custo</small></h3>' + A.barras(R.local, k.rot, 8) + '</section>'
    + '<section class="painel"><h3>Prestadores <small>rotina, por valor pago</small></h3>' + (R.prest.length ? '<div class="ad-lista">' + R.prest.slice(0, 8).map(([n, o]) => '<div><span>' + esc(n) + '</span><small>' + o.n + ' serviço(s) · <b>' + A.rs(o.v) + '</b></small></div>').join("") + '</div>' : '<p class="vazio">Sem serviços no período.</p>') + '</section>'
    + '<section class="painel"><h3>Por tipo de serviço <small>rotina</small></h3>' + A.barras(R.tipo, k.rot) + '</section>'
    + '<section class="painel"><h3>Material x mão de obra por mês <small>inclui as notas rateadas</small></h3><div class="tblw"><table class="dt"><thead><tr><th>Mês</th><th class="n">Material</th><th class="n">Mão de obra</th><th class="n">Total</th></tr></thead><tbody>'
      + R.meses.map(m => { const pm = R.porMes[m]; return '<tr><td>' + A.mes3(m) + '</td><td class="n">' + A.rs(pm.mat) + '</td><td class="n">' + A.rs(pm.mo) + '</td><td class="n"><b>' + A.rs(pm.mat + pm.mo) + '</b></td></tr>'; }).join("")
      + '<tr class="tot"><td>Total</td><td class="n">' + A.rs(k.mat) + '</td><td class="n">' + A.rs(k.mo) + '</td><td class="n">' + A.rs(k.total) + '</td></tr></tbody></table></div></section>';
  // notas
  const notasP = A.d.notas.filter(n => { const m = n.mes || String(n.data || "").slice(0, 7); return m >= S.de && m <= S.ate; });
  const prod = Object.values(notasP.flatMap(n => (n.itens || [])).reduce((o, i) => { const key = A.norm(i.desc).replace(/\s+/g, " ").trim(); if(!key) return o; o[key] = o[key] || {d: i.desc, v: 0, q: 0, un: i.un}; o[key].v += A.itemTot(i); o[key].q += A.num(i.qtd); return o; }, {})).sort((a, b) => b.v - a.v).slice(0, 6);
  h += '<section class="painel"><h3>Notas e materiais <small>notas fiscais e recibos do período</small></h3>' + A.kpis([{v: String(notasP.length), n: "Notas no período"}, {v: A.rs(k.nfTotal), n: "Lançado por nota"}, {v: k.comNF + " de " + k.n, n: "Serviços com NF"}])
    + (k.semDestino ? '<p class="nota at-t">' + k.semDestino + ' item(ns) de nota sem rateio completo: entram como "Sem setor".</p>' : '')
    + (prod.length ? '<div class="ad-lista">' + prod.map(x => '<div><span>' + esc(x.d) + '</span><small>' + x.q.toLocaleString("pt-BR") + ' ' + esc(x.un || "un") + ' · <b>' + A.rs(x.v) + '</b></small></div>').join("") + '</div>' : '<p class="vazio">Nenhuma nota lançada neste período.</p>') + '</section>';
  // próximas manutenções programadas
  const prox = A.d.servicos.filter(r => r.proxima && r.proxima >= A.hoje()).sort((a, b) => a.proxima.localeCompare(b.proxima)).slice(0, 6);
  h += '<section class="painel"><h3>Próximas manutenções programadas <small>pela data de próxima manutenção dos serviços</small></h3>' + (prox.length ? '<div class="ad-lista">' + prox.map(r => '<div><span>' + esc(A.curto(r)) + ' <small>· ' + esc(r.local || "") + '</small></span><b>' + A.fd(r.proxima) + '</b></div>').join("") + '</div>' : '<p class="vazio">Nenhuma data preenchida. Preencha "Próxima manutenção" no serviço (limpeza dos ares, extintores…) para acompanhar aqui.</p>') + '</section>';
  h += '</div><div class="dois">';
  h += '<section class="painel"><h3>Projetado x executado <small>só serviços que tinham orçamento antes</small></h3>' + (R.pj.n ? A.kpis([{v: A.rs(R.pj.proj), n: "Projetado"}, {v: A.rs(R.pj.exec), n: "Executado"}, {v: (R.pj.exec >= R.pj.proj ? "+" : "") + A.pct(R.pj.exec - R.pj.proj, R.pj.proj) + "%", n: "Desvio", tom: R.pj.exec > R.pj.proj ? "mau" : "ok"}])
    + '<div class="ad-lista">' + R.pj.list.map(r => { const d = A.valor(r) - A.num(r.projetado); return '<div><span>' + esc(A.curtoE(r)) + '</span><small>' + A.rs(A.num(r.projetado)) + ' → <b>' + A.rs(A.valor(r)) + '</b> <em class="' + (d > 0.5 ? "mau-t" : d < -0.5 ? "ok-t" : "") + '">(' + (d > 0 ? "+" : "") + A.rs(d) + ')</em></small></div>'; }).join("") + '</div>'
    : '<p class="vazio">Nenhum serviço deste período tinha valor projetado. Ao registrar a execução de um orçamento, o valor orçado vira o projetado.</p>') + '</section>';
  h += '<section class="painel"><h3>Projetos e investimento mapeado <small>etapas ainda não executadas</small></h3><div class="ad-big">' + A.brl0(PR.total) + '</div><p class="nota">' + PR.n + ' etapas pendentes · ' + PR.semValor + ' ainda sem valor' + (PR.parado ? ' · ' + A.brl0(PR.parado) + ' parados' : '') + ' · ' + PR.exec + ' de ' + PR.base + ' já executados</p>'
    + A.kpis(["alta", "media", "baixa"].map(u => ({v: A.brl0(PR[u]), n: "Prioridade " + A.PRIOR[u][0].toLowerCase(), tom: u === "alta" ? "mau" : ""})))
    + '<p class="nota">' + A.ST_ORC.filter(s => PR.st[s]).map(s => esc(s) + ': <b>' + PR.st[s] + '</b>').join(" · ") + '</p></section></div>';
  const resumo = A.resumoTexto(R, S.de, S.ate, PR);
  h += '<section class="painel ad-sec"><h3>Resumo do período <small>pronto para colar na apresentação ou num e-mail</small> <button type="button" class="btn small" id="pn-copiar">Copiar</button></h3><pre class="ad-resumo">' + esc(resumo) + '</pre></section>';
  el.innerHTML = h;
  // eventos
  el.querySelectorAll("[data-per]").forEach(b => b.onclick = () => { [S.de, S.ate] = b.dataset.per.split("|"); pintar(); });
  $("pn-de").onchange = e => { S.de = e.target.value; if(S.de > S.ate) S.ate = S.de; pintar(); };
  $("pn-ate").onchange = e => { S.ate = e.target.value; if(S.ate < S.de) S.de = S.ate; pintar(); };
  el.querySelectorAll("[data-f]").forEach(s => s.onchange = () => { S.f[s.dataset.f] = s.value; pintar(); });
  if($("pn-limpar")) $("pn-limpar").onclick = () => { S.f = Object.assign({}, A.F0); pintar(); };
  el.querySelectorAll("[data-dest]").forEach(b => b.onclick = () => { S.editM = b.dataset.dest; pintar(); setTimeout(() => $("dest-in") && $("dest-in").focus(), 30); });
  const f = el.querySelector(".ad-dest"); if(f) f.onsubmit = async ev => { ev.preventDefault(); const m = f.dataset.mes, t = $("dest-in").value.trim();
    try{ if(t){ const {error} = await A.sb.from("adm_destaques").upsert({mes: m, texto: t}); if(error) throw error; A.d.destaques = A.d.destaques.filter(x => x.mes !== m).concat([{mes: m, texto: t}]); }
      else { await A.sb.from("adm_destaques").delete().eq("mes", m); A.d.destaques = A.d.destaques.filter(x => x.mes !== m); } }catch(e){ A.toast("Não salvou: " + A.erro(e)); }
    S.editM = null; pintar(); };
  $("pn-copiar").onclick = () => navigator.clipboard.writeText(resumo).then(() => A.toast("Resumo copiado"), () => A.toast("Selecione e copie manualmente"));
  $("pn-pptx").onclick = async () => { const b = $("pn-pptx"); b.disabled = true; b.textContent = "Gerando slides…";
    try{ if(!window.PptxGenJS) await A.carregarScript(PPTXJS); const blob = await gerarPptx(window.PptxGenJS, R, S.de, S.ate, PR, dest); A.baixar("Resultados manutencao " + S.de + " a " + S.ate + ".pptx", blob); }
    catch(e){ A.toast("Não foi possível gerar os slides: " + A.erro(e)); } b.disabled = false; b.innerHTML = A.P.icon("baixar") + " Slides (PowerPoint)"; };
  $("pn-csv").onclick = () => menuCsv(R);
}
A.resumoTexto = (R, de, ate, PR) => {
  const k = R.k, L = [];
  L.push("Resultados de " + A.periodoTexto(de, ate));
  L.push("• Custo total de manutenções: " + A.mil(k.total) + " (" + k.n + " serviços realizados)");
  R.projetos.forEach(([n, v]) => L.push("• " + n + ": " + A.mil(v) + " (" + A.pct(v, k.total) + "% do total)"));
  L.push("• Manutenção de rotina: " + A.mil(k.rot) + " em " + k.nRot + " serviços (média de " + A.rs(k.nRot ? k.rotSrv / k.nRot : 0) + " por serviço)");
  L.push("• Material " + A.mil(k.mat) + " · mão de obra " + A.mil(k.mo));
  const mm = R.meses.map(m => [m, R.porMes[m].rot]).sort((a, b) => b[1] - a[1])[0];
  if(mm && mm[1] > 0 && R.meses.length > 1) L.push("• Mês de maior gasto de rotina: " + A.mesNome(mm[0]) + " (" + A.rs(mm[1]) + ")");
  if(R.setor[0]) L.push("• Setor com maior custo de rotina: " + R.setor[0][0] + " (" + A.pct(R.setor[0][1], k.rot) + "%)");
  if(k.nfTotal) L.push("• Lançado por notas fiscais e recibos: " + A.mil(k.nfTotal) + (k.semDestino ? " (" + k.semDestino + " item(ns) ainda sem rateio)" : ""));
  L.push("• Serviços com nota fiscal: " + k.comNF + " de " + k.n + " (" + A.pct(k.comNF, k.n) + "%)");
  if(R.pj.n) L.push("• " + R.pj.n + " serviços tinham valor projetado: " + A.rs(R.pj.proj) + " projetado x " + A.rs(R.pj.exec) + " executado (" + (R.pj.exec >= R.pj.proj ? "+" : "") + A.pct(R.pj.exec - R.pj.proj, R.pj.proj) + "%)");
  if(PR) L.push("• Orçamentos: " + A.mil(PR.total) + " mapeados em " + PR.n + " etapas pendentes de projetos (alta " + A.mil(PR.alta) + ", média " + A.mil(PR.media) + ", baixa " + A.mil(PR.baixa) + ")");
  return L.join("\n");
};

/* ---------- planilhas (CSV, abre no Excel) ---------- */
function menuCsv(R){
  const per = S.de + " a " + S.ate;
  const op = [["Serviços realizados", () => csvServicos(R.list.filter(e => e.kind === "srv").map(e => e.ref)), "Servicos realizados " + per + ".csv"],
    ["Etapas dos projetos (orçamentos)", csvOrcamentos, "Etapas e orcamentos " + A.hoje() + ".csv"],
    ["Projetos", csvObras, "Projetos " + A.hoje() + ".csv"],
    ["Notas e rateio dos itens", () => csvNotas(A.d.notas.filter(n => { const m = n.mes || String(n.data || "").slice(0, 7); return m >= S.de && m <= S.ate; })), "Notas e rateio " + per + ".csv"],
    ["Custo por setor e mês", () => csvPivot(R, "setor"), "Custo por setor e mes " + per + ".csv"],
    ["Custo por área e mês", () => csvPivot(R, "local"), "Custo por area e mes " + per + ".csv"]];
  A.abrir('<h2>Baixar planilhas</h2><p class="nota">Arquivos CSV, abrem direto no Excel ou no Google Planilhas. Período: ' + esc(A.periodoTexto(S.de, S.ate)) + '.</p><div class="ad-menu">' + op.map(([n], i) => '<button type="button" class="btn" data-csv="' + i + '">' + A.P.icon("baixar") + ' ' + esc(n) + '</button>').join("") + '</div>');
  document.querySelectorAll("[data-csv]").forEach(b => b.onclick = () => { const [, fn, nm] = op[+b.dataset.csv]; A.baixar(nm, fn()); });
}
function csvServicos(list){ const AL = A.AL || {svc: {}};
  return A.csv([["Mês", "Data início", "Data conclusão", "Área / local", "Setor", "Tipo", "Categoria", "Problema / demanda", "Serviço executado", "Empresa / profissional", "Material (R$)", "Mão de obra (R$)", "Material de notas (R$)", "Mão de obra de notas (R$)", "Total (R$)", "Valor projetado (R$)", "Forma de pagamento", "Nota fiscal", "Arquivo", "Status", "Garantia", "Próxima manutenção", "Obra / projeto", "Observações"],
    ...[...list].sort((a, b) => ((a.mes || "") + (a.ini || "")).localeCompare((b.mes || "") + (b.ini || ""))).map(r => { const a = AL.svc[r.id] || {mat: 0, mo: 0}; const pj = A.projetadoDe(r); const o = r.obra_id && A.obra(r.obra_id);
      return [A.mesNome(r.mes) + "/" + String(r.mes || "").slice(0, 4), A.fd(r.ini), A.fd(r.fim), r.local, (r.setores || []).join(", "), (r.tipos || []).join(", "), (r.cats || []).join(", "), r.problema, r.servico, r.prestador, A.num(r.mat), A.num(r.mo), a.mat, a.mo, A.valor(r) + a.mat + a.mo, pj == null || pj === "" ? "" : A.num(pj), r.pagamento, r.nf === "sim" ? "SIM" : r.nf === "nao" ? "NÃO" : "", r.arquivo, r.status, r.garantia, A.fd(r.proxima), o ? o.nome : "", r.obs]; })]); }
function csvOrcamentos(){ const P = A.d.orcamentos; const N = Math.max(2, ...P.map(p => (p.cotacoes || []).length)); const H = [];
  for(let i = 1; i <= N; i++) H.push("Prestador " + A.pad(i), "Mão de obra", "Materiais", "Total", "Forma de pagamento", "Proposta", "Escolhido");
  return A.csv([["Nº", "Local", "Etapa", "Prioridade", "Urgência", "Status", "Previsão", "Projeto", ...H, "Valor considerado", "Incluído no item", "Obs"],
    ...P.map(p => { const c = []; for(let i = 0; i < N; i++){ const x = (p.cotacoes || [])[i] || {}; c.push(x.prestador || "", A.num(x.mo), A.num(x.mat), A.cotTot(x), x.pagamento || "", x.proposta || "", x.esc ? "SIM" : ""); }
      const o = p.obra_id && A.obra(p.obra_id); return [p.ordem, p.local, p.servico, (A.PRIOR[p.prioridade] || [""])[0], p.urgencia || "", p.status, p.previsao ? A.mesCurto(p.previsao) : "", o ? o.nome : "", ...c, A.orcValor(p), p.grupo ? "#" + ((P.find(x => x.id === p.grupo) || {}).ordem || "") : "", p.obs || ""]; })]); }
function csvObras(){ return A.csv([["Projeto", "Tipo", "Local", "Setores", "Responsável", "Status", "Prioridade", "Fora da rotina", "Início", "Fim previsto", "Fim real", "Orçado nas etapas (R$)", "Orçamento aprovado (R$)", "Realizado (R$)", "Saldo (R$)", "Andamento (%)", "Etapas concluídas", "Ideia", "Como será feito", "Aprovado por"],
  ...A.d.obras.map(o => { const x = A.projNums(o); return [o.nome, o.tipo, o.local, (o.setores || []).join(", "), A.nomePessoa(o.responsavel), o.status, (A.PRIOR[o.prioridade] || [""])[0], o.fora_rotina ? "SIM" : "", A.fd(o.inicio), A.fd(o.fim_previsto), A.fd(o.fim_real), x.orcado, A.num(o.orcamento), x.gasto, x.saldo, x.andamento, x.feitas + " de " + x.total, o.descricao || "", o.plano || "", A.nomePessoa(o.aprovado_por)]; })]); }
function csvNotas(N){ const byId = Object.fromEntries(A.d.servicos.map(r => [r.id, r])); const rows = [];
  for(const n of N) (n.itens || []).forEach(it => { const T = A.itemTot(it); const ls = (it.rateio || []).filter(l => A.num(l.pct)); const base = [n.doc || "NF", n.numero, A.fd(n.data), n.fornecedor, n.cnpj || "", it.desc, it.codigo || "", it.un || "", A.num(it.qtd), A.num(it.vUnit), T, it.cat === "mo" ? "Mão de obra" : "Material"];
    if(!ls.length) rows.push([...base, "", "", "", "", 0, T]);
    ls.forEach(l => { const r = byId[l.servicoId]; rows.push([...base, r ? A.curto(r) : "", r ? (r.setores || []).join(", ") : l.setor || "", r ? r.local : l.local || "", r ? A.mesNome(r.mes) : "", A.num(l.pct), T * A.num(l.pct) / 100]); }); });
  return A.csv([["Documento", "Número", "Data", "Fornecedor", "CNPJ", "Item", "Código", "Unidade", "Qtd", "Valor unitário", "Total do item", "Tipo", "Serviço", "Setor", "Área / local", "Mês do serviço", "% rateado", "Valor rateado"], ...rows]); }
function csvPivot(R, dim){ const tab = {}; for(const e of R.list){ const v = A.valor(e); const keys = dim === "setor" ? (e.setores && e.setores.length ? e.setores : ["Sem setor"]) : [e.local || "Sem local"]; keys.forEach(kk => { tab[kk] = tab[kk] || {}; tab[kk][e.mes] = (tab[kk][e.mes] || 0) + v / keys.length; }); }
  const sum = o => Object.values(o).reduce((x, y) => x + y, 0);
  return A.csv([[dim === "setor" ? "Setor" : "Área / local", ...R.meses.map(A.mesCurto), "Total"], ...Object.entries(tab).sort((a, b) => sum(b[1]) - sum(a[1])).map(([kk, o]) => [kk, ...R.meses.map(m => o[m] || 0), sum(o)])]); }

/* ---------- slides (PowerPoint), no modelo da apresentação mensal ----------
   Cores do arquivo .pptx: as do manual do CORA Wainer (tema claro). O PowerPoint não lê variáveis CSS, por isso ficam aqui. */
async function gerarPptx(PptxGenJS, R, de, ate, PR, dest){
  const ORIG = "073F3E", MARCA = "21776A", SUAVE = "DCEBD6", AMB = "F1AB55", AMBS = "FBE9CF", INK = "073F3E", MUTE = "4F6B66", CRIT = "A8473A", LINHA = "E4DCCD", F = "Mona Sans";
  const pp = new PptxGenJS(); pp.layout = "LAYOUT_16x9"; pp.title = "Resultados de manutenção";
  const k = R.k, per = A.periodoTexto(de, ate), perCap = per.charAt(0).toUpperCase() + per.slice(1);
  const titulo = (s, t, sub) => { s.background = {color: "FFFFFF"}; s.addText(t, {x: 0.4, y: 0.25, w: 9.2, h: 0.6, fontFace: F, fontSize: 26, bold: true, color: ORIG}); if(sub) s.addText(sub, {x: 0.4, y: 0.8, w: 9.2, h: 0.35, fontFace: F, fontSize: 12, color: MUTE}); s.addText("Grupo Wainer · Administrativo", {x: 6.6, y: 5.2, w: 3, h: 0.3, fontFace: F, fontSize: 8, color: MUTE, align: "right"}); };
  let s = pp.addSlide(); s.background = {color: "FFFFFF"}; s.addShape(pp.ShapeType.rect, {x: 0, y: 0, w: 10, h: 0.18, fill: {color: MARCA}});
  s.addText("Resultados " + perCap, {x: 0.5, y: 1.9, w: 9, h: 0.9, fontFace: F, fontSize: 34, bold: true, color: ORIG, align: "center"});
  s.addText("Administrativo · Manutenção predial / equipamento", {x: 0.5, y: 2.8, w: 9, h: 0.5, fontFace: F, fontSize: 16, color: MARCA, align: "center"});
  s = pp.addSlide(); titulo(s, "Manutenção predial / equipamento", "Resultados de " + per);
  const cards = [[A.mil(k.total), "Custo total de manutenções"], [String(k.n), "Serviços realizados"], ...(k.obra ? [[A.mil(k.obra), R.projetos.map(x => x[0]).join(", ") + " (" + A.pct(k.obra, k.total) + "% do total)", 1]] : []), [A.mil(k.rot), "Manutenção de rotina (" + k.nRot + " serviços)"]];
  cards.forEach(([v, l, a], i) => { const x = 0.4 + (i % 2) * 4.65, y = 1.35 + Math.floor(i / 2) * 1.85; s.addShape(pp.ShapeType.roundRect, {x, y, w: 4.5, h: 1.65, fill: {color: ORIG}, rectRadius: 0.08, line: {color: ORIG}}); s.addText(v, {x: x + 0.25, y: y + 0.2, w: 4, h: 0.8, fontFace: F, fontSize: 32, bold: true, color: a ? AMB : "FFFFFF"}); s.addText(l, {x: x + 0.25, y: y + 1.0, w: 4, h: 0.45, fontFace: F, fontSize: 12, color: "DCEBD6"}); });
  if(R.meses.length > 1){
    s = pp.addSlide(); titulo(s, "Comparativo " + ate.slice(0, 4), "Manutenções de rotina por mês, sem obras (R$)");
    s.addChart(pp.ChartType.bar, [{name: "Rotina", labels: R.meses.map(A.mes3), values: R.meses.map(m => Math.round(R.porMes[m].rot * 100) / 100)}], {x: 0.3, y: 1.2, w: 6.2, h: 3.9, barDir: "col", chartColors: R.meses.map((m, i) => R.porMes[m].obra > 0 ? AMB : i === R.meses.length - 1 ? ORIG : "9ED86B"), showValue: true, dataLabelFormatCode: '"R$"#,##0', dataLabelFontSize: 8, dataLabelColor: INK, catAxisLabelFontSize: 10, valAxisHidden: true, valGridLine: {style: "none"}, showLegend: false, barGapWidthPct: 40, catAxisLabelFontFace: F, dataLabelFontFace: F});
    [[A.rs(k.total), k.obra ? "Total com obras" : "Total do período"], [A.rs(k.rot), "Total de manutenções de rotina" + (k.obra ? ", sem obras" : "")]].forEach(([v, l], i) => { const y = 1.3 + i * 1.15; s.addShape(pp.ShapeType.roundRect, {x: 6.75, y, w: 2.9, h: 1.0, fill: {color: SUAVE}, line: {color: SUAVE}, rectRadius: 0.06}); s.addText(v, {x: 6.9, y: y + 0.08, w: 2.7, h: 0.5, fontFace: F, fontSize: 18, bold: true, color: MARCA}); s.addText(l, {x: 6.9, y: y + 0.55, w: 2.7, h: 0.4, fontFace: F, fontSize: 9, color: INK}); });
    const mo = R.meses.filter(m => R.porMes[m].obra > 0);
    if(mo.length){ const t = mo.map(m => A.mesNome(m) + ": " + A.rs(R.porMes[m].rot + R.porMes[m].obra) + "\n" + (dest[m] || A.destaqueAuto(R.porMes[m]))).join("\n"); s.addShape(pp.ShapeType.roundRect, {x: 6.75, y: 3.6, w: 2.9, h: 1.45, fill: {color: AMBS}, line: {color: AMBS}, rectRadius: 0.06}); s.addText(t, {x: 6.9, y: 3.65, w: 2.7, h: 1.35, fontFace: F, fontSize: 9, color: INK, valign: "top"}); }
    const zero = R.meses.filter(m => !R.porMes[m].n); if(zero.length) s.addText(zero.map(A.mesNome).join(", ") + ": nenhuma manutenção no mês", {x: 0.4, y: 5.15, w: 6, h: 0.3, fontFace: F, fontSize: 8, color: MUTE});
  }
  s = pp.addSlide(); titulo(s, R.meses.length > 1 ? "O que marcou cada mês" : "O que marcou o mês");
  const rows = R.meses.map(m => { const pm = R.porMes[m]; const ob = pm.obra > 0; const f = {fontFace: F, fontSize: R.meses.length > 8 ? 10 : 11, color: INK, fill: {color: ob ? AMBS : "FFFFFF"}}; return [{text: A.mes3(m), options: Object.assign({}, f, {bold: true})}, {text: A.rs(pm.rot + pm.obra), options: Object.assign({}, f, {bold: true, color: ob ? "9A5B12" : MARCA})}, {text: dest[m] || A.destaqueAuto(pm), options: f}]; });
  s.addTable(rows, {x: 0.4, y: 1.05, w: 9.2, colW: [0.7, 1.2, 7.3], border: {type: "solid", pt: 0.5, color: LINHA}, rowH: Math.min(0.36, 4 / Math.max(1, rows.length))});
  if(R.setor.length){ s = pp.addSlide(); titulo(s, "Por setor", "Manutenção de rotina, sem obras"); const top = R.setor.slice(0, 9);
    s.addChart(pp.ChartType.bar, [{name: "Setores", labels: top.map(([n, v]) => n + " (" + A.pct(v, k.rot) + "%)"), values: top.map(x => Math.round(x[1] * 100) / 100)}], {x: 0.3, y: 1.2, w: 6.3, h: 3.9, barDir: "bar", chartColors: [MARCA], showValue: true, dataLabelFormatCode: '"R$"#,##0', dataLabelFontSize: 9, catAxisLabelFontSize: 10, catAxisOrientation: "maxMin", valAxisHidden: true, valGridLine: {style: "none"}, showLegend: false, catAxisLabelFontFace: F, dataLabelFontFace: F});
    s.addText([{text: "Administrativo", options: {bold: true, breakLine: true}}, {text: "Estrutura de uso coletivo: banheiros, corredores, recepção, fachada, pátio, cozinha e portões", options: {breakLine: true}}, {text: " ", options: {breakLine: true}}, {text: "Clínica", options: {bold: true, breakLine: true}}, {text: "Salas de atendimento (serviço clínico)", options: {breakLine: true}}, {text: " ", options: {breakLine: true}}, {text: "Casa Verissimo", options: {bold: true, breakLine: true}}, {text: "Imóvel externo"}], {x: 6.8, y: 1.3, w: 2.9, h: 3.6, fontFace: F, fontSize: 10, color: INK, valign: "top"}); }
  if(R.cat.length){ s = pp.addSlide(); titulo(s, "Por categoria e local", "Manutenção de rotina, sem obras"); const c = R.cat.slice(0, 8), l = R.local.slice(0, 8);
    s.addChart(pp.ChartType.bar, [{name: "Categoria", labels: c.map(([n, v]) => n + " (" + A.pct(v, k.rot) + "%)"), values: c.map(x => Math.round(x[1]))}], {x: 0.3, y: 1.2, w: 4.6, h: 3.9, barDir: "bar", chartColors: [MARCA], showValue: true, dataLabelFormatCode: '"R$"#,##0', dataLabelFontSize: 8, catAxisLabelFontSize: 9, catAxisOrientation: "maxMin", valAxisHidden: true, valGridLine: {style: "none"}, showLegend: false, showTitle: true, title: "Categorias", titleFontSize: 11, titleColor: ORIG});
    s.addChart(pp.ChartType.bar, [{name: "Local", labels: l.map(x => x[0]), values: l.map(x => Math.round(x[1]))}], {x: 5.1, y: 1.2, w: 4.6, h: 3.9, barDir: "bar", chartColors: [ORIG], showValue: true, dataLabelFormatCode: '"R$"#,##0', dataLabelFontSize: 8, catAxisLabelFontSize: 9, catAxisOrientation: "maxMin", valAxisHidden: true, valGridLine: {style: "none"}, showLegend: false, showTitle: true, title: "Locais com maior custo", titleFontSize: 11, titleColor: ORIG}); }
  // projetos: os que andaram (aguardando aprovação, aprovados, em andamento) e os com gasto ou concluídos no período
  const obras = A.d.obras.filter(o => ["Aguardando aprovação", "Aprovado", "Em andamento", "Parado"].includes(o.status) || (o.fim_real && o.fim_real.slice(0, 7) >= de && o.fim_real.slice(0, 7) <= ate) || A.projNums(o).gastos.some(e => e.mes >= de && e.mes <= ate));
  if(obras.length){ s = pp.addSlide(); titulo(s, "Projetos", "Andamento, orçamento e realizado dos projetos que andaram no período");
    s.addTable([[..."Projeto|Status|Prazo|Etapas|Orçamento|Realizado".split("|").map(t => ({text: t, options: {bold: true, color: "FFFFFF", fill: {color: ORIG}}}))], ...obras.slice(0, 9).map(o => { const x = A.projNums(o); return [o.nome, o.status, A.fd(o.fim_previsto) || "—", x.feitas + "/" + x.total, x.teto ? A.rs(x.teto) : "—", {text: A.rs(x.gasto), options: {color: x.estouro ? CRIT : INK, bold: x.estouro}}]; })], {x: 0.4, y: 1.25, w: 9.2, colW: [3.4, 1.4, 1.1, 1.0, 1.15, 1.15], fontFace: F, fontSize: 10, color: INK, border: {type: "solid", pt: 0.5, color: LINHA}}); }
  // planejamento
  s = pp.addSlide(); titulo(s, "Planejamento", "Investimento mapeado nas etapas pendentes dos projetos");
  [["Total", PR.total, ORIG], ["Alta", PR.alta, CRIT], ["Média", PR.media, MARCA], ["Baixa", PR.baixa, MUTE]].forEach(([l, v, c], i) => { const x = 0.4 + i * 2.32; s.addShape(pp.ShapeType.roundRect, {x, y: 1.3, w: 2.15, h: 1.2, fill: {color: i ? SUAVE : ORIG}, line: {color: i ? SUAVE : ORIG}, rectRadius: 0.06}); s.addText(A.mil(v), {x: x + 0.15, y: 1.38, w: 1.9, h: 0.6, fontFace: F, fontSize: 20, bold: true, color: i ? c : "FFFFFF"}); s.addText(l === "Total" ? PR.n + " etapas pendentes" : "Prioridade " + l.toLowerCase(), {x: x + 0.15, y: 1.95, w: 1.9, h: 0.4, fontFace: F, fontSize: 9, color: i ? INK : "DCEBD6"}); });
  s.addText(A.d.obras.filter(A.projAtivo).length + " projetos em aberto · " + PR.semValor + " etapas ainda sem valor orçado. " + A.ST_ORC.filter(x => PR.st[x]).map(x => x + ": " + PR.st[x]).join(" · "), {x: 0.4, y: 2.65, w: 9.2, h: 0.4, fontFace: F, fontSize: 10, color: MUTE});
  if(A.projecaoAno){ const anoP = +ate.slice(0, 4), prox = +A.mesAtual().slice(5, 7) >= 11 && anoP === +A.mesAtual().slice(0, 4);
    if(prox){ const p2 = A.projecaoAno(anoP + 1); s.addText("Previsto para " + (anoP + 1) + ": " + A.rs(p2.previsto) + " (obras " + A.rs(p2.pObra) + ", orçamentos com mês " + A.rs(p2.pOrc) + ", rotina estimada " + A.rs(p2.pRot) + ")" + (p2.teto ? " · teto " + A.rs(p2.teto) : "") + ". Ainda sem mês: " + A.rs(p2.semMesV) + ".", {x: 0.4, y: 4.2, w: 9.2, h: 0.5, fontFace: F, fontSize: 11, color: INK}); }
    const pj = A.projecaoAno(anoP); s.addText("Projeção de " + ate.slice(0, 4) + ": " + A.rs(pj.realizado) + " realizado + " + A.rs(pj.previsto) + " previsto até dezembro = " + A.rs(pj.total) + (pj.teto ? " (teto do ano " + A.rs(pj.teto) + ", " + A.pct(pj.total, pj.teto) + "%)" : ""), {x: 0.4, y: 3.15, w: 9.2, h: 0.5, fontFace: F, fontSize: 12, bold: true, color: ORIG}); }
  if(R.pj.n){ s.addText("Projetado x executado: " + R.pj.n + " serviços com valor previsto. Projetado " + A.rs(R.pj.proj) + ", executado " + A.rs(R.pj.exec) + " (" + (R.pj.exec >= R.pj.proj ? "+" : "") + A.pct(R.pj.exec - R.pj.proj, R.pj.proj) + "%).", {x: 0.4, y: 3.7, w: 9.2, h: 0.4, fontFace: F, fontSize: 11, color: INK}); }
  return pp.write({outputType: "blob"});
}
})();
