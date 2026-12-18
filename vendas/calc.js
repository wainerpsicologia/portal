/* Vendas do mês: os cálculos do "Quadro virtual" da planilha Vendas <mês> <ano>.
   Regras da planilha:
   - Consultoras: só vendas conferidas (coluna Conferência = TRUE) entram nas somas.
   - Individual da consultora = todas as vendas conferidas dela, de qualquer produto (desde 18/12/2026; antes só Pós + FTCC + EAD + Wainer Play + Raciocínio + FTE).
   - Site (marketing): a planilha soma todas as linhas das abas "- SITE", conferidas ou não.
   - Semanas do mês: dias 1–7, 8–14, 15–21, 22–28 e 29 ao fim do mês. */
(function(){
"use strict";
const CURSOS_POS = ["Pós em TCC", "Pós em Trauma", "Pós em Neurociências", "Pós em Processos", "Pós em Contextuais"];
const BREVES = ["Formação em TCC", "EAD", "Wainer Play", "Raciocínio Clínico"];
const MKT = [["FTCC", "Formação em TCC"], ["EAD", "EAD"], ["Wainer Play", "Wainer Play"], ["FRC", "Raciocínio Clínico"]];
const soma = l => Math.round(l.reduce((s, x) => s + Number(x.valor || 0), 0) * 100) / 100;

function semanas(mes){
  const [a, m] = mes.split("-").map(Number); const ult = new Date(a, m, 0).getDate(); const out = [];
  for(let ini = 1, n = 1; ini <= ult; ini += 7, n++) out.push({n, ini, fim: Math.min(ini + 6, ult), rot: "Semana " + n});
  return out;
}
const semanaDe = (dia, sem) => { if(!dia) return null; const d = +String(dia).slice(8, 10); return sem.find(s => d >= s.ini && d <= s.fim) || null; };

const normT = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
// venda entra numa meta cadastrada? (consultoras só conferidas; site sempre, como na planilha)
function casa(v, d, prod){
  if(d.canal !== "Todos" && v.canal !== d.canal) return false;
  if(d.consultor && v.consultora !== d.consultor) return false;
  if(prod){ if(v.grupo !== prod.grupo) return false; if(prod.curso_contem && !normT(v.curso).includes(normT(prod.curso_contem))) return false; }
  return v.canal === "Site" || !!v.conferida;
}
function calcular(vendas, metas, mes, extra){
  extra = extra || {}; const defs = extra.defs || [], produtos = extra.produtos || [], consultores = extra.consultores || [];
  const prodDe = id => produtos.find(p => String(p.id) === String(id)) || null;
  // metas cadastradas no CORA Wainer valem por cima das metas do Quadro virtual da planilha
  const porCima = (tipo, chave) => {
    const g = tipo === "marketing" ? (MKT.find(m => m[0].toLowerCase() === String(chave).toLowerCase()) || [])[1] : chave;
    const d = defs.find(d => { const pr = prodDe(d.produto_id);
      if(tipo === "consultora") return d.consultor === chave && !pr && d.medida === "valor";
      if(tipo === "inscricoes_pos") return d.consultor === chave && pr && pr.grupo === "Pós-Graduação" && !pr.curso_contem && d.medida === "quantidade";
      if(tipo === "marketing") return !d.consultor && d.canal === "Site" && pr && pr.grupo === g && !pr.curso_contem && d.medida === "valor";
      if(tipo === "evento_inscricoes") return !d.consultor && d.canal === "Site" && pr && pr.grupo === g && d.medida === "quantidade";
      return false; });
    return d ? Number(d.meta) : null;
  };
  const meta = (tipo, chave) => { const pc = porCima(tipo, chave); if(pc !== null) return pc; const x = metas.find(m => m.tipo === tipo && String(m.chave).toLowerCase() === String(chave).toLowerCase()); return x ? Number(x.meta) : null; };
  const cons = vendas.filter(v => v.canal === "Consultora");
  const consConf = cons.filter(v => v.conferida);
  const site = vendas.filter(v => v.canal === "Site");
  const nomes = [...new Set(metas.filter(m => m.tipo === "consultora").map(m => m.chave).concat(consultores.filter(c => c.ativo).map(c => c.nome), defs.map(d => d.consultor).filter(Boolean), cons.map(v => v.consultora).filter(Boolean)))];
  const R = {mes, semanas: semanas(mes)};

  // metas individuais
  R.consultoras = nomes.map(c => {
    const minhas = consConf.filter(v => v.consultora === c); // todas as vendas dela contam para a meta, de qualquer produto
    const pos = minhas.filter(v => v.grupo === "Pós-Graduação");
    const mt = meta("consultora", c);
    const tempos = pos.map(v => v.tempo_venda_dias).filter(t => t !== null && t !== undefined);
    return {nome: c, meta: mt, realizado: soma(minhas), pct: mt ? soma(minhas) / mt : null, falta: mt ? Math.max(0, mt - soma(minhas)) : null,
      vendas: minhas.length, ticket: minhas.length ? soma(minhas) / minhas.length : 0,
      pos: {valor: soma(pos), inscricoes: pos.length, meta: meta("inscricoes_pos", c)},
      breves: Object.fromEntries([...new Set(BREVES.concat(["Formação em TE"], minhas.map(v => v.grupo).filter(g => g && g !== "Pós-Graduação")))].map(g => [g, soma(minhas.filter(v => v.grupo === g))])),
      tempoMedio: tempos.length ? tempos.reduce((s, t) => s + Number(t), 0) / tempos.length : null,
      aConferir: cons.filter(v => v.consultora === c && !v.conferida).length,
      compras: minhas.filter(v => /^compra/i.test(v.compra || "")).length, recompras: minhas.filter(v => /recompra/i.test(v.compra || "")).length,
      origens: contar(minhas, v => v.origem || "Sem origem")};
  }).sort((a, b) => b.realizado - a.realizado);

  // cursos longos
  const posConf = consConf.filter(v => v.grupo === "Pós-Graduação");
  const cursos = [...new Set(CURSOS_POS.concat(posConf.map(v => v.curso)))];
  R.pos = {valor: soma(posConf), inscricoes: posConf.length, metaInscricoes: R.consultoras.reduce((s, c) => s + (c.pos.meta || 0), 0),
    cursos: cursos.map(c => ({curso: c, valor: soma(posConf.filter(v => v.curso === c)), inscricoes: posConf.filter(v => v.curso === c).length}))};

  // cursos breves (consultoras)
  R.breves = [...new Set(BREVES.concat(consConf.some(v => v.grupo === "Formação em TE") ? ["Formação em TE"] : [], consConf.map(v => v.grupo).filter(g => g && g !== "Pós-Graduação" && !BREVES.includes(g) && g !== "Formação em TE")))].map(g => ({grupo: g, valor: soma(consConf.filter(v => v.grupo === g)), vendas: consConf.filter(v => v.grupo === g).length}));

  // marketing (site): soma todas as linhas, como a planilha
  R.marketing = MKT.map(([rot, g]) => { const l = site.filter(v => v.grupo === g); const mt = meta("marketing", rot);
    return {rot, grupo: g, meta: mt, realizado: soma(l), vendas: l.length, aConferir: l.filter(v => !v.conferida).length, valorAConferir: soma(l.filter(v => !v.conferida)), falta: mt ? Math.max(0, mt - soma(l)) : null}; });
  const outrosSite = [...new Set(site.map(v => v.grupo).filter(g => !MKT.some(m => m[1] === g)))];
  R.eventos = outrosSite.map(g => { const l = site.filter(v => v.grupo === g); return {grupo: g, valor: soma(l), inscricoes: l.length, meta: meta("evento_inscricoes", g)}; });
  R.marketingTotal = {meta: R.marketing.reduce((s, m) => s + (m.meta || 0), 0), realizado: soma(site.filter(v => MKT.some(m => m[1] === v.grupo)))};
  R.marketingTotal.falta = Math.max(0, R.marketingTotal.meta - R.marketingTotal.realizado);

  // totais do mês
  R.total = {consultoras: soma(consConf), site: soma(site), geral: Math.round((soma(consConf) + soma(site)) * 100) / 100,
    vendas: consConf.length + site.length, metaConsultoras: R.consultoras.reduce((s, c) => s + (c.meta || 0), 0),
    aConferir: vendas.filter(v => !v.conferida).length, valorAConferir: soma(vendas.filter(v => !v.conferida))};
  R.total.ticket = R.total.vendas ? R.total.geral / R.total.vendas : 0;

  // evolução semanal (consultoras só conferidas; site tudo)
  const porSemana = (l, grupos) => grupos.map(g => ({grupo: g, semanas: R.semanas.map(s => soma(l.filter(v => v.grupo === g && semanaDe(v.dia, R.semanas) === s)))}));
  R.evolucao = {consultoras: porSemana(consConf, ["Formação em TCC", "Pós-Graduação", "Wainer Play", "EAD", "Raciocínio Clínico"].concat(consConf.some(v => v.grupo === "Formação em TE") ? ["Formação em TE"] : [])),
    site: porSemana(site, [...new Set(["Formação em TCC", "Wainer Play", "EAD", "Raciocínio Clínico"].concat(site.map(v => v.grupo)))])};

  // ritmo do mês (projeção) — só para o mês corrente
  const hoje = new Date(); const atual = hoje.getFullYear() + "-" + String(hoje.getMonth() + 1).padStart(2, "0") === mes;
  const [a, m] = mes.split("-").map(Number); const ult = new Date(a, m, 0).getDate();
  R.ritmo = {atual, diasPassados: atual ? hoje.getDate() : ult, diasMes: ult};
  R.ritmo.fator = R.ritmo.diasMes / Math.max(1, R.ritmo.diasPassados);

  // metas cadastradas no CORA Wainer (personalizadas)
  R.metasDef = defs.map(d => { const pr = prodDe(d.produto_id); const l = vendas.filter(v => casa(v, d, pr));
    const real = d.medida === "quantidade" ? l.length : soma(l);
    return Object.assign({}, d, {produto: pr, realizado: real, vendas: l.length, pct: d.meta ? real / d.meta : null, falta: Math.max(0, Number(d.meta) - real)}); });
  R.metaDe = meta;

  // diário acumulado
  const dias = Array.from({length: ult}, (_, i) => mes + "-" + String(i + 1).padStart(2, "0"));
  R.diario = dias.map(d => ({dia: d, consultoras: soma(consConf.filter(v => v.dia === d)), site: soma(site.filter(v => v.dia === d))}));
  return R;
}
function contar(l, f){ const c = {}; l.forEach(x => { const k = f(x); c[k] = (c[k] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1]); }

window.VendasCalc = {calcular, semanas, CURSOS_POS, BREVES, MKT, soma, contar, casa};
})();
