/* Painel de vendas (visão geral de todo o histórico), no formato do dashboard de vendas do comercial.
   Usa as vendas copiadas das planilhas (vendas_v). Regras:
   - data da venda = data da linha, só quando cai no mês da planilha (datas de outros meses ficam fora, como no dashboard original);
   - repetições entre aba da consultora e aba SITE (mesmo dia, aluno, produto e valor) contam uma vez, ficando a da consultora;
   - todas as vendas entram no total; o filtro "Conferência" separa conferidas e pendentes. */
(function(){
"use strict";
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const money = n => Number(n || 0).toLocaleString("pt-BR", {style: "currency", currency: "BRL"});
const money0 = n => Number(n || 0).toLocaleString("pt-BR", {style: "currency", currency: "BRL", maximumFractionDigits: 0});
const pct = n => (n * 100).toLocaleString("pt-BR", {maximumFractionDigits: 1}) + "%";
const dBR = s => s ? s.slice(0, 10).split("-").reverse().join("/") : "—";
const soma = l => Math.round(l.reduce((t, x) => t + Number(x.valor || 0), 0) * 100) / 100;
const agrupar = (l, f) => { const m = new Map(); l.forEach(x => { const k = f(x) || "Não informado"; if(!m.has(k)) m.set(k, []); m.get(k).push(x); }); return [...m]; };
function canal(v){
  if(v.canal === "Site") return "Site";
  const o = norm(v.origem);
  if(!o) return "Consultoras · sem origem";
  if(/^lp|landing|meta|anuncio|trafego|google|facebook ads|instagram ads|pago/.test(o)) return "Consultoras · anúncios / LP";
  if(/api|disparo|ativacao/.test(o)) return "Consultoras · disparos";
  return "Consultoras · orgânico";
}

const S = {todas: null, carregado: null, periodo: "all", de: "", ate: "", resp: "", cat: "", conf: "", q: "", pag: 0, filtradas: [], dup: 0, fora: 0};

async function carregar(sb, forcar){
  if(S.todas && !forcar) return;
  let out = [], de = 0;
  for(;;){
    const {data, error} = await sb.from("vendas_v").select("id,mes,dia,grupo,curso,canal,consultora,aluno,valor,conferida,origem,aba,linha,forma").order("mes").order("id").range(de, de + 999);
    if(error) throw error; out = out.concat(data); if(data.length < 1000) break; de += 1000;
  }
  // data válida: dentro do mês da planilha
  let fora = 0;
  out = out.filter(v => { const ok = v.dia && v.dia.slice(0, 7) === v.mes; if(!ok) fora++; return ok && Number(v.valor) > 0; });
  // repetições entre aba da consultora e aba SITE
  const vistos = new Map(); let dup = 0;
  out.sort((a, b) => (a.canal === "Site") - (b.canal === "Site"));
  const final = [];
  out.forEach(v => { const k = [v.dia, norm(v.aluno), v.grupo, Number(v.valor).toFixed(2)].join("|"); const ant = vistos.get(k);
    if(ant && ant.canal !== v.canal){ dup++; return; } vistos.set(k, v); final.push(v); });
  final.forEach(v => { v.responsavel = v.canal === "Site" ? "Site / sem consultora" : (v.consultora || "Sem responsável"); v.canalPainel = canal(v); v.cursoNome = v.curso && v.curso !== v.grupo ? v.curso : v.grupo; });
  S.todas = final; S.dup = dup; S.fora = fora; S.carregado = new Date();
}

function hojeSP(){ const p = new Intl.DateTimeFormat("en-CA", {timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit"}).formatToParts(new Date()); const g = t => Number(p.find(x => x.type === t).value); return [g("year"), g("month") - 1, g("day")]; }
const iso = (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
function limites(){
  const p = S.periodo, [y, m, d] = hojeSP();
  if(p === "custom") return [S.de, S.ate];
  if(p === "all"){ const ds = S.todas.map(v => v.dia).sort(); return [ds[0] || "", ds[ds.length - 1] || ""]; }
  if(p === "today") return [iso(y, m, d), iso(y, m, d)];
  if(p === "yesterday") return [iso(y, m, d - 1), iso(y, m, d - 1)];
  if(p === "this-month") return [iso(y, m, 1), iso(y, m + 1, 0)];
  if(p === "last-month") return [iso(y, m - 1, 1), iso(y, m, 0)];
  if(p === "last-year") return [iso(y - 1, 0, 1), iso(y - 1, 11, 31)];
  if(p === "last-quarter" || p === "last-semester"){ const t = p === "last-quarter" ? 3 : 6, ini = Math.floor(m / t) * t; return [iso(y, ini - t, 1), iso(y, ini, 0)]; }
  const [a, mm] = p.split("-").map(Number); return [iso(a, mm - 1, 1), iso(a, mm, 0)];
}
const mesesDados = () => [...new Set(S.todas.map(v => v.mes))].sort().reverse();
const nomeMes = m => MESES[+m.slice(5) - 1] + " de " + m.slice(0, 4);

function filtrar(){
  const [ini, fim] = limites();
  return S.todas.filter(v => (!ini || v.dia >= ini) && (!fim || v.dia <= fim) && (!S.resp || v.responsavel === S.resp) && (!S.cat || v.grupo === S.cat) && (!S.conf || (S.conf === "conferidas" ? v.conferida : !v.conferida)));
}

function graficoEvolucao(sel){
  const [ini, fim] = limites(); const mesmoMes = ini && fim && ini.slice(0, 7) === fim.slice(0, 7);
  let pts;
  if(mesmoMes){
    const p = ini.slice(0, 7), a = +ini.slice(8), b = +fim.slice(8); pts = [];
    for(let s = a; s <= b; s += 7){ const lo = p + "-" + String(s).padStart(2, "0"), hi = p + "-" + String(Math.min(b, s + 6)).padStart(2, "0");
      pts.push({rot: lo.slice(8) + "–" + hi.slice(8), v: soma(sel.filter(x => x.dia >= lo && x.dia <= hi))}); }
  } else {
    const ms = mesesDados().slice().reverse().filter(m => (!ini || m + "-31" >= ini) && (!fim || m + "-01" <= fim));
    pts = ms.map(m => ({rot: MESES[+m.slice(5) - 1].slice(0, 3).toLowerCase() + "/" + m.slice(2, 4), v: soma(sel.filter(x => x.mes === m))}));
  }
  if(!pts.length) return '<div class="vazio">Nenhum período.</div>';
  const max = Math.max(1, ...pts.map(p => p.v)), W = Math.max(640, pts.length * 54 + 80), H = 240, L = 64, R = 14, T = 16, B = 34, cw = W - L - R, ch = H - T - B;
  let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" style="min-width:' + (pts.length > 14 ? W : 0) + 'px" role="img" aria-label="Valor vendido no período">';
  for(let i = 0; i <= 3; i++){ const y = T + i * ch / 3, v = max * (1 - i / 3); svg += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" stroke="currentColor" opacity=".08" stroke-dasharray="3 5"/><text x="' + (L - 8) + '" y="' + (y + 4) + '" text-anchor="end" font-size="11" fill="currentColor" opacity=".6">' + (v >= 1000 ? (v / 1000).toLocaleString("pt-BR", {maximumFractionDigits: 0}) + " mil" : Math.round(v)) + '</text>'; }
  pts.forEach((p, i) => { const slot = cw / pts.length, bw = Math.min(42, slot * .58), x = L + slot * i + (slot - bw) / 2, h = p.v / max * ch;
    svg += '<rect x="' + x + '" y="' + (T + ch - h) + '" width="' + bw + '" height="' + h + '" rx="4" style="fill:' + (i === pts.length - 1 ? "var(--origem)" : "var(--dado-1)") + '"><title>' + p.rot + ": " + money(p.v) + '</title></rect><text x="' + (x + bw / 2) + '" y="' + (H - 12) + '" text-anchor="middle" font-size="11" fill="currentColor" opacity=".65">' + p.rot + '</text>'; });
  return '<div class="pv-chart">' + svg + '</svg></div>';
}

function render(el, ctx){
  const esc = ctx.esc;
  const sel = filtrar(); S.filtradas = sel;
  const total = soma(sel), [ini, fim] = limites();
  const site = sel.filter(v => v.canal === "Site"), cons = sel.filter(v => v.canal !== "Site");
  const alunos = new Set(sel.map(v => norm(v.aluno))).size;
  const opt = (v, t, a) => '<option value="' + esc(v) + '"' + (v === a ? " selected" : "") + '>' + esc(t) + '</option>';
  const resps = [...new Set(S.todas.map(v => v.responsavel))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const cats = [...new Set(S.todas.map(v => v.grupo))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const primeiro = S.todas.map(v => v.dia).sort()[0];
  let h = '<div class="pv-acoes"><button class="btn primary" type="button" data-pv="atualizar">Atualizar agora</button><button class="btn" type="button" data-pv="csv">Exportar visão (CSV)</button>'
    + '<span class="hint">' + S.todas.length.toLocaleString("pt-BR") + ' vendas de ' + (primeiro ? nomeMes(primeiro.slice(0, 7)) : "—") + ' a ' + (mesesDados()[0] ? nomeMes(mesesDados()[0]) : "—") + ' · lido às ' + S.carregado.toLocaleTimeString("pt-BR", {hour: "2-digit", minute: "2-digit"}) + '</span></div>';
  h += '<section class="pv-filtros"><label>Período de vendas<select class="sel" data-pvf="periodo">'
    + opt("custom", "Personalizado", S.periodo) + opt("today", "Hoje", S.periodo) + opt("yesterday", "Ontem", S.periodo) + opt("this-month", "Este mês", S.periodo) + opt("last-month", "Mês passado", S.periodo)
    + opt("last-year", "Último ano", S.periodo) + opt("last-quarter", "Último trimestre", S.periodo) + opt("last-semester", "Último semestre", S.periodo) + opt("all", "Todo o período", S.periodo)
    + mesesDados().map(m => opt(m, nomeMes(m), S.periodo)).join("") + '</select></label>'
    + (S.periodo === "custom" ? '<label>De<input type="date" class="sel" data-pvf="de" value="' + esc(S.de) + '"></label><label>Até<input type="date" class="sel" data-pvf="ate" value="' + esc(S.ate) + '"></label>' : '')
    + '<label>Responsável<select class="sel" data-pvf="resp">' + opt("", "Toda a equipe", S.resp) + resps.map(r => opt(r, r, S.resp)).join("") + '</select></label>'
    + '<label>Categoria<select class="sel" data-pvf="cat">' + opt("", "Todas as categorias", S.cat) + cats.map(c => opt(c, c, S.cat)).join("") + '</select></label>'
    + '<label>Conferência<select class="sel" data-pvf="conf">' + opt("", "Todas as vendas", S.conf) + opt("conferidas", "Conferidas", S.conf) + opt("pendentes", "Sem conferência", S.conf) + '</select></label>'
    + '<span class="pv-faixa">' + dBR(ini) + ' — ' + dBR(fim) + '</span></section>';

  // indicadores
  const tk = l => l.length ? soma(l) / l.length : null;
  h += '<section class="pv-kpis"><article class="pv-card pv-destaque"><span>Valor vendido</span><b>' + money(total) + '</b><small><strong>' + sel.length + '</strong> vendas registradas</small></article>'
    + '<article class="pv-card"><span>Vendas registradas</span><b>' + sel.length.toLocaleString("pt-BR") + '</b><small>' + alunos + ' alunos distintos na seleção · ' + sel.filter(v => !v.conferida).length + ' sem conferência</small></article>'
    + '<article class="pv-card"><span>Ticket médio</span><b>' + (tk(sel) === null ? "—" : money(tk(sel))) + '</b><small>Ticket geral</small><div class="pv-tk"><div><span>Site<small>' + site.length + ' vendas</small></span><strong>' + (tk(site) === null ? "—" : money(tk(site))) + '</strong></div><div><span>Consultoras<small>' + cons.length + ' vendas</small></span><strong>' + (tk(cons) === null ? "—" : money(tk(cons))) + '</strong></div></div></article></section>';

  // evolução + canais
  const canais = agrupar(sel, v => v.canalPainel).sort((a, b) => soma(b[1]) - soma(a[1]));
  h += '<section class="pv-dois"><article class="pv-card pv-pad"><div class="pv-cab"><div><h3>Evolução das vendas</h3><small>' + (ini && fim && ini.slice(0, 7) === fim.slice(0, 7) ? "Valor vendido por semana do mês" : "Valor vendido por mês") + '</small></div></div>' + graficoEvolucao(sel) + '<div class="pv-rod"><span>Vendas da seleção atual</span><b>' + money(total) + '</b></div></article>'
    + '<article class="pv-card pv-pad"><div class="pv-cab"><div><h3>Vendas por canal</h3><small>Participação no valor vendido</small></div><small>' + sel.length + ' vendas</small></div>'
    + (canais.length ? canais.map(([n, l], i) => '<div class="pv-barra"><div><span>' + esc(n) + ' · ' + l.length + ' vendas</span><b>' + money(soma(l)) + ' · ' + (total ? pct(soma(l) / total) : "0%") + '</b></div><i><em style="width:' + (total ? soma(l) / total * 100 : 0) + '%;opacity:' + Math.max(.35, 1 - i * .15) + '"></em></i></div>').join("") : '<div class="vazio">Nenhuma venda nesta seleção.</div>')
    + '<p class="nota">Site: vendas do site (Pipedrive desde dezembro/2026; abas "- SITE" da planilha antes). Consultoras: separadas pela origem do lead.</p></article></section>';

  // comparativo mensal
  const ms = mesesDados().slice().reverse().filter(m => (!ini || m + "-31" >= ini) && (!fim || m + "-01" <= fim));
  let ant = null;
  const linhasMes = ms.map(m => { const l = sel.filter(v => v.mes === m), t = soma(l); const r = {m, n: l.length, t, tk: l.length ? t / l.length : null, var: ant && ant > 0 ? (t - ant) / ant : null}; ant = t; return r; }).reverse();
  h += '<section class="pv-card pv-pad"><div class="pv-cab"><div><h3>Comparativo mensal</h3><small>Segue os filtros · variação sobre o mês anterior</small></div></div><div class="tblw"><table class="dt"><thead><tr><th>Mês</th><th style="text-align:right">Vendas</th><th style="text-align:right">Valor vendido</th><th style="text-align:right">Ticket médio</th><th style="text-align:right">Variação do valor</th></tr></thead><tbody>'
    + linhasMes.map(r => '<tr><td><b>' + esc(nomeMes(r.m)) + '</b></td><td class="n">' + r.n + '</td><td class="n">' + money(r.t) + '</td><td class="n">' + (r.tk === null ? "—" : money(r.tk)) + '</td><td class="n ' + (r.var === null ? "" : r.var >= 0 ? "ok-t" : "mau-t") + '">' + (r.var === null ? "—" : (r.var >= 0 ? "+" : "") + pct(r.var)) + '</td></tr>').join("") + '</tbody></table></div></section>';

  // vendedoras
  const vend = agrupar(cons, v => v.responsavel).map(([n, l]) => ({n, l, t: soma(l)})).sort((a, b) => b.t - a.t);
  const maxV = Math.max(1, ...vend.map(v => v.t));
  h += '<section class="pv-card pv-pad"><div class="pv-cab"><div><h3>Vendas por vendedora</h3><small>Barras por valor vendido · quantidade de vendas ao lado</small></div></div>'
    + (vend.length ? vend.map(v => '<div class="pv-vend"><div><b>' + esc(v.n) + '</b><span><strong>' + money(v.t) + '</strong><em>' + v.l.length + ' ' + (v.l.length === 1 ? "venda" : "vendas") + '</em></span></div><i><em style="width:' + (v.t / maxV * 100) + '%"></em></i></div>').join("") : '<div class="vazio">Nenhuma venda com responsável nesta seleção.</div>')
    + (site.length ? '<p class="nota">Site / sem responsável: <b>' + site.length + ' vendas</b> · ' + money(soma(site)) + '. Entram no total do painel e não são atribuídas a uma vendedora.</p>' : '') + '</section>';

  // equipe + cursos
  const equipe = agrupar(sel, v => v.responsavel).map(([n, l]) => ({n, l, t: soma(l)})).sort((a, b) => b.t - a.t);
  const cursos = agrupar(sel, v => v.cursoNome).map(([n, l]) => ({n, l, t: soma(l)})).sort((a, b) => b.t - a.t).slice(0, 5);
  const cores = [["var(--marca-suave)", "var(--marca)"]];
  h += '<section class="pv-dois pv-dois-b"><article class="pv-card pv-pad"><div class="pv-cab"><div><h3>Desempenho da equipe</h3><small>Ranking por valor vendido</small></div><small>Vendas / participação</small></div>'
    + (equipe.length ? equipe.map((p, i) => '<div class="pv-pess"><span class="pv-rank">' + (i + 1) + '</span><span class="pv-av" style="background:' + cores[0][0] + ';color:' + cores[0][1] + '">' + esc(p.n === "Site / sem consultora" ? "S" : p.n.split(" ").map(x => x[0]).slice(0, 2).join("")) + '</span><div><b>' + esc(p.n) + '</b><small>' + p.l.length + ' vendas · ' + p.l.filter(v => !v.conferida).length + ' sem conferência</small></div><span class="pv-val">' + money(p.t) + '<small>' + (total ? pct(p.t / total) : "0%") + ' do valor vendido</small></span></div>').join("") : '<div class="vazio">Nenhuma venda nesta seleção.</div>') + '</article>'
    + '<article class="pv-card pv-pad"><div class="pv-cab"><div><h3>Vendas por curso</h3><small>Os 5 cursos com maior valor vendido</small></div><small>Participação</small></div>'
    + (cursos.length ? cursos.map(c => '<div class="pv-curso"><span>' + esc(c.n) + ' <em>· ' + c.l.length + ' ' + (c.l.length === 1 ? "venda" : "vendas") + '</em></span><b>' + money(c.t) + ' <em>' + (total ? pct(c.t / total) : "0%") + '</em></b><i><em style="width:' + (total ? c.t / total * 100 : 0) + '%"></em></i></div>').join("") : '<div class="vazio">Nenhuma venda nesta seleção.</div>') + '</article></section>';

  // vendas em detalhe
  const q = norm(S.q), tab = sel.filter(v => !q || norm(v.aluno + " " + v.cursoNome).includes(q)).sort((a, b) => b.dia.localeCompare(a.dia) || String(a.aluno).localeCompare(String(b.aluno), "pt-BR"));
  S.tabela = tab; const tam = 10, pags = Math.max(1, Math.ceil(tab.length / tam)); S.pag = Math.min(S.pag, pags - 1);
  h += '<section class="pv-card pv-pad"><div class="pv-cab"><div><h3>Vendas em detalhe</h3><small>Consulte alunos, cursos, valores e conferência.</small></div><input type="search" id="q" class="sel" placeholder="Buscar aluno ou curso..." value="' + esc(S.q) + '"></div>'
    + '<div class="tblw"><table class="dt"><thead><tr><th>Aluno / curso</th><th>Responsável</th><th style="text-align:right">Valor</th><th>Conferência</th><th>Venda</th></tr></thead><tbody>'
    + (tab.length ? tab.slice(S.pag * tam, S.pag * tam + tam).map(v => '<tr class="lin" data-venda-pv="' + esc(v.id) + '" title="' + esc((v.aba || "") + (v.linha ? " · linha " + v.linha : "")) + '"><td><b>' + esc(v.aluno || "") + '</b><div class="hint">' + esc(v.cursoNome || "") + '</div></td><td>' + esc(v.responsavel) + '</td><td class="n">' + money(v.valor) + '</td><td>' + (v.conferida ? '<span class="pill v">Conferida</span>' : '<span class="pill a">Pendente</span>') + '</td><td>' + dBR(v.dia) + '</td></tr>').join("") : '<tr><td colspan="5" class="hint" style="padding:16px">Nenhuma venda encontrada.</td></tr>')
    + '</tbody></table></div><div class="pv-pag"><span>' + (tab.length ? (S.pag * tam + 1) + "–" + Math.min((S.pag + 1) * tam, tab.length) + " de " + tab.length + " vendas" : "0 vendas") + '</span><span><button class="chip" type="button" data-pv="ant"' + (S.pag ? "" : " disabled") + '>←</button> <button class="chip" type="button" data-pv="prox"' + ((S.pag + 1) * tam >= tab.length ? " disabled" : "") + '>→</button></span></div></section>';
  h += '<p class="nota">Período pela data da venda. Valor vendido = valor do negócio no Pipedrive (coluna Valor das planilhas nos meses antigos), sem somar matrícula nem parcelas. Vendas sem conferência entram no total, a menos que você filtre só as conferidas. ' + S.dup + ' repetições entre aba da consultora e aba SITE foram contadas uma vez; ' + S.fora + ' linhas com data fora do mês (ou sem data) ficam fora deste painel. Cortesias de R$ 0 não entram.</p>';
  el.innerHTML = h;
}

function csv(){
  const linhas = [["Data da venda", "Aluno", "Curso", "Categoria", "Responsável", "Canal", "Valor", "Conferência", "Origem", "Aba da planilha", "Linha"]].concat((S.tabela || []).map(v => [dBR(v.dia), v.aluno, v.cursoNome, v.grupo, v.responsavel, v.canalPainel, Number(v.valor).toFixed(2).replace(".", ","), v.conferida ? "Conferida" : "Pendente", v.origem || "", v.aba || "", v.linha || ""]));
  const seguro = x => { let s = String(x ?? ""); if(/^[=+@\-\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const blob = new Blob(["﻿" + linhas.map(l => l.map(seguro).join(";")).join("\r\n")], {type: "text/csv;charset=utf-8"});
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "wainer-vendas-" + S.periodo + ".csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

window.VendasPainel = {S, carregar, render, csv};
})();
