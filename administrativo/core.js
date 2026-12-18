/* Administrativo › Manutenção predial, obras e projetos: base comum (dados, permissões, cálculos, formatos, rotas).
   Dados no Supabase (tabelas adm_*). Veio do app "Manutenção predial e equipamentos" (planilhas de 2026).
   Fluxo: Projetos (ideia, planejamento e etapas; cada etapa com as cotações dos prestadores = a projeção)
          → Serviços realizados (o que foi feito) → Notas e materiais (rateio de cada item entre serviços/setores)
          → Resultados e Projeção do ano.
   Tabelas: adm_obras = projetos; adm_orcamentos = etapas dos projetos (obra_id = projeto). */
(function(){
"use strict";
const P = window.Portal, sb = P.sb, esc = P.esc;
const $ = id => document.getElementById(id);
const DIR = new URLSearchParams(location.search).get("de") === "diretoria"; // aberto pela área Diretoria (só leitura)
const A = window.ADM = {P, sb, esc, $, DIR, TELAS: {}, d: {servicos: [], orcamentos: [], obras: [], notas: [], destaques: [], config: [], registros: []}, pode: {}, eu: null, pessoas: []};

/* ---------- listas (as mesmas da planilha) ---------- */
A.SETORES = ["Administrativo", "Clínica", "Casa Verissimo", "Comercial", "Educacional", "Eventos", "Financeiro", "Marketing"];
A.TIPOS = ["Manutenção / Reparo", "Serviço", "Obra"];
A.CATS = ["Elétrica", "Hidráulica", "Estrutural", "Pintura", "Equipamentos", "Telhado", "Frete", "Serviço / outro"];
A.ST_ORC = ["Realizar orçamento", "Em orçamento", "Orçado", "Aprovado", "Em andamento", "Parado", "Concluído", "Cancelado"];
A.ST_PROJ = ["Ideia", "Planejamento", "Em orçamento", "Aguardando aprovação", "Aprovado", "Em andamento", "Parado", "Concluído", "Cancelado"];
A.TIPOS_PROJ = ["Manutenção", "Reforma", "Obra", "Melhoria", "Equipamento", "Projeto"];
A.PRIOR = {alta: ["Alta", "p-alta"], media: ["Média", "p-media"], baixa: ["Baixa", "p-baixa"]};
A.PAG = ["PIX", "Boleto", "Cartão de crédito", "Dinheiro", "Transferência"];
A.MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
A.MES3 = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

/* ---------- formatos ---------- */
A.num = s => { if(typeof s === "number") return isFinite(s) ? s : 0; s = String(s == null ? "" : s).trim().replace(/[R$\s]/g, ""); if(!s) return 0; if(s.includes(",")) s = s.replace(/\./g, "").replace(",", "."); const v = parseFloat(s); return isFinite(v) ? v : 0; };
A.brl = n => (n || 0).toLocaleString("pt-BR", {style: "currency", currency: "BRL"});
A.brl0 = n => (n || 0).toLocaleString("pt-BR", {style: "currency", currency: "BRL", maximumFractionDigits: 0});
A.rs = n => "R$" + Math.round(n || 0).toLocaleString("pt-BR");
A.mil = n => Math.abs(n) >= 1000 ? "R$" + (n / 1000).toLocaleString("pt-BR", {minimumFractionDigits: 1, maximumFractionDigits: 1}) + " mil" : A.rs(n);
A.pct = (a, b) => b ? Math.round(a / b * 100) : 0;
A.str = n => n ? String(Math.round(n * 100) / 100).replace(".", ",") : "";
A.pad = n => String(n).padStart(2, "0");
A.hoje = () => { const d = new Date(); return d.getFullYear() + "-" + A.pad(d.getMonth() + 1) + "-" + A.pad(d.getDate()); };
A.mesAtual = () => A.hoje().slice(0, 7);
A.fd = s => s ? String(s).slice(0, 10).split("-").reverse().join("/") : "";
A.mesNome = m => m ? A.MESES[+m.slice(5, 7) - 1] : "";
A.mes3 = m => m ? A.MES3[+m.slice(5, 7) - 1] : "";
A.mesCurto = m => m ? A.mes3(m) + "/" + m.slice(2, 4) : "";
A.mesSoma = (m, n) => { const [a, mm] = m.split("-").map(Number); const d = new Date(a, mm - 1 + n, 1); return d.getFullYear() + "-" + A.pad(d.getMonth() + 1); };
A.mesesEntre = (de, ate) => { const out = []; let m = de; while(m <= ate && out.length < 60){ out.push(m); m = A.mesSoma(m, 1); } return out; };
A.periodoTexto = (de, ate) => { if(de === ate) return A.mesNome(de).toLowerCase() + " de " + de.slice(0, 4); const a = de.slice(0, 4), b = ate.slice(0, 4);
  return a === b ? A.mesNome(de).toLowerCase() + " a " + A.mesNome(ate).toLowerCase() + " de " + a : A.mesNome(de).toLowerCase() + " de " + a + " a " + A.mesNome(ate).toLowerCase() + " de " + b; };
A.norm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
A.erro = e => (e && (e.message || e.error_description)) || String(e);
A.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
A.nomePessoa = e => { e = String(e || "").toLowerCase(); if(!e) return ""; const p = A.pessoas.find(x => x.email === e); return p ? (p.nome || e) : e.split("@")[0].replace(/\./g, " ").replace(/\b\w/g, c => c.toUpperCase()); };

/* ---------- cálculos (os mesmos critérios da apresentação mensal) ---------- */
A.valor = r => A.num(r.mat) + A.num(r.mo);
A.cotTot = c => A.num(c.mo) + A.num(c.mat);
/* valor considerado de um orçamento: o escolhido; sem escolha, o menor. Item incluído em outro (grupo) não soma. */
A.orcValor = p => { if(p.grupo) return 0; const v = (p.cotacoes || []).filter(c => A.cotTot(c) > 0); if(!v.length) return 0; const e = v.find(c => c.esc); return e ? A.cotTot(e) : Math.min(...v.map(A.cotTot)); };
A.orcBase = p => { const v = (p.cotacoes || []).filter(c => A.cotTot(c) > 0); if(!v.length) return null; return v.find(c => c.esc) || v.reduce((a, b) => A.cotTot(b) < A.cotTot(a) ? b : a); };
A.orcPendente = p => !["Concluído", "Cancelado"].includes(p.status);
A.obra = id => A.d.obras.find(o => o.id === id);
A.itemTot = i => Math.round(A.num(i.qtd) * A.num(i.vUnit) * 100) / 100;
A.curto = r => { const t = (r.problema || ((r.local ? r.local + ": " : "") + ((r.servico || "").split(/\n| \/ |, /)[0] || "serviço"))).replace(/\s+/g, " ").trim(); return t.length > 58 ? t.slice(0, 56) + "…" : t; };

/* rateio das notas: cada item vai para serviços (entra no custo do serviço) ou direto para setor/área */
A.alocacoes = () => {
  const ids = new Set(A.d.servicos.map(r => r.id)); const svc = {}, avulsos = []; let semDestino = 0;
  for(const n of A.d.notas){ const mes = n.mes || String(n.data || "").slice(0, 7);
    (n.itens || []).forEach((it, i) => { const T = A.itemTot(it); if(!T) return; const key = it.cat === "mo" ? "mo" : "mat"; let usado = 0;
      (it.rateio || []).forEach((l, j) => { const p = A.num(l.pct); const v = T * p / 100; if(!v) return; usado += p;
        if(l.servicoId && ids.has(l.servicoId)){ const s = svc[l.servicoId] = svc[l.servicoId] || {mat: 0, mo: 0, linhas: []}; s[key] += v; s.linhas.push({nota: n, item: it, v, pct: p}); }
        else avulsos.push(avulso(n, it, mes, key, v, [l.setor].filter(Boolean), l.local || "", n.id + "-" + i + "-" + j, false)); });
      const resto = Math.max(0, 100 - usado); if(resto > 0.5){ semDestino++; avulsos.push(avulso(n, it, mes, key, T * resto / 100, [], "", n.id + "-" + i + "-x", true)); }
    }); }
  return {svc, avulsos, semDestino};
};
function avulso(n, it, mes, key, v, setores, local, id, sem){ return {kind: "nf", id, ref: n, item: it, mes, setores, local, cats: [key === "mo" ? "Mão de obra (nota)" : "Material (nota)"], tipos: ["Compra por nota"], prestador: n.fornecedor || "", mat: key === "mat" ? v : 0, mo: key === "mo" ? v : 0, nf: v, obra: false, projeto: "", semDestino: sem}; }
A.projetadoDe = r => { const ids = r.orcamento_ids || []; if(ids.length){ const v = ids.reduce((a, id) => { const p = A.d.orcamentos.find(x => x.id === id); return a + (p ? A.orcValor(p) : 0); }, 0); return v || r.projetado; } return r.projetado; };
/* todos os custos: serviços (com o que veio das notas) + itens de nota que foram direto para setor/área */
A.custos = () => { const AL = A.AL = A.alocacoes();
  return A.d.servicos.map(r => { const a = AL.svc[r.id] || {mat: 0, mo: 0}; const o = r.obra_id && A.obra(r.obra_id); const fora = !!(o && o.fora_rotina);
    return {kind: "srv", id: r.id, ref: r, mes: r.mes, setores: r.setores || [], local: r.local || "", cats: r.cats || [], tipos: r.tipos || [], prestador: r.prestador || "",
      mat: A.num(r.mat) + a.mat, mo: A.num(r.mo) + a.mo, nf: a.mat + a.mo, obra: fora, obra_id: r.obra_id || "", projeto: o ? o.nome : "", status: r.status, projetado: A.projetadoDe(r)}; }).concat(AL.avulsos); };
A.curtoE = e => e.kind === "nf" ? (String((e.item && e.item.desc) || "Item").slice(0, 50) + " (nota " + (e.ref.numero || "s/n") + ")") : A.curto(e.ref);
A.F0 = {setor: "", local: "", cat: "", prest: "", tipo: ""};
A.resultados = (C, de, ate, f) => {
  f = f || A.F0;
  const list = C.filter(e => e.mes && e.mes >= de && e.mes <= ate && (!f.setor || e.setores.includes(f.setor)) && (!f.local || e.local === f.local) && (!f.cat || e.cats.includes(f.cat)) && (!f.prest || e.prestador === f.prest) && (!f.tipo || e.tipos.includes(f.tipo)))
    .map(e => f.setor && e.setores.length > 1 ? Object.assign({}, e, {mat: e.mat / e.setores.length, mo: e.mo / e.setores.length, nf: e.nf / e.setores.length, setores: [f.setor]}) : e);
  const meses = A.mesesEntre(de, ate);
  const k = {total: 0, rot: 0, obra: 0, n: 0, nRot: 0, nObra: 0, mat: 0, mo: 0, pend: 0, semValor: 0, nfTotal: 0, nfAvulso: 0, semDestino: 0, comNF: 0, rotSrv: 0};
  const porMes = {}, setor = {}, cat = {}, local = {}, prest = {}, projetos = {}, tipo = {};
  meses.forEach(m => porMes[m] = {rot: 0, obra: 0, n: 0, mat: 0, mo: 0, list: []});
  for(const e of list){
    const v = A.valor(e); k.total += v; k.mat += e.mat; k.mo += e.mo; k.nfTotal += e.nf || 0;
    const pm = porMes[e.mes]; if(pm){ pm.mat += e.mat; pm.mo += e.mo; pm.list.push(e); }
    if(e.kind === "srv"){ k.n++; if(pm) pm.n++; if(e.status === "Pendente") k.pend++; if(!v) k.semValor++; if(e.nf > 0 || e.ref.nf === "sim") k.comNF++; }
    else { k.nfAvulso += v; if(e.semDestino) k.semDestino++; }
    if(e.obra){ k.obra += v; k.nObra++; const nm = e.projeto || "Obras"; projetos[nm] = (projetos[nm] || 0) + v; if(pm) pm.obra += v; continue; }
    k.rot += v; if(e.kind === "srv"){ k.nRot++; k.rotSrv += v; } if(pm) pm.rot += v;
    const ss = e.setores && e.setores.length ? e.setores : ["Sem setor"]; ss.forEach(s => setor[s] = (setor[s] || 0) + v / ss.length);
    const cc = e.cats && e.cats.length ? e.cats : ["Sem categoria"]; cc.forEach(c => cat[c] = (cat[c] || 0) + v / cc.length);
    const tt = e.tipos && e.tipos.length ? e.tipos : ["Sem tipo"]; tt.forEach(c => tipo[c] = (tipo[c] || 0) + v / tt.length);
    const l = e.local || "Sem local"; local[l] = (local[l] || 0) + v;
    const p = e.prestador || "Não informado"; prest[p] = prest[p] || {v: 0, n: 0}; prest[p].v += v; prest[p].n++;
  }
  const comProj = list.filter(e => e.kind === "srv" && e.projetado != null && e.projetado !== "");
  const pj = {n: comProj.length, proj: comProj.reduce((a, r) => a + A.num(r.projetado), 0), exec: comProj.reduce((a, r) => a + A.valor(r), 0), list: comProj};
  const sort = o => Object.entries(o).sort((a, b) => b[1] - a[1]);
  return {list, meses, k, porMes, setor: sort(setor), cat: sort(cat), tipo: sort(tipo), local: sort(local), prest: Object.entries(prest).sort((a, b) => b[1].v - a[1].v), projetos: sort(projetos), pj};
};
A.destaqueAuto = pm => {
  if(!pm || !pm.list.length) return "Nenhuma manutenção no mês";
  const ob = pm.list.filter(r => r.obra);
  if(ob.length){ const nomes = [...new Set(ob.map(r => r.projeto || "Obra"))]; return nomes.join(", ") + " (" + A.rs(pm.obra) + ") e " + A.rs(pm.rot) + " de rotina no mês"; }
  const g = {}; for(const r of pm.list){ const v = A.valor(r); if(!v) continue; const t = A.curtoE(r); g[t] = g[t] || {t, v: 0, n: 0}; g[t].v += v; g[t].n++; }
  const top = Object.values(g).sort((a, b) => b.v - a.v);
  if(!top.length) return "Serviços sem custo registrado";
  if(top[0].v < 300) return "Mês apenas com pequenos reparos (" + pm.n + " serviços)";
  return top.slice(0, 2).filter((x, i) => i === 0 || x.v >= 300).map(x => x.t + (x.n > 1 ? " (" + x.n + "x, " + A.rs(x.v) + ")" : " (" + A.rs(x.v) + ")")).join("; ");
};
A.resumoOrc = () => { const o = {total: 0, n: 0, alta: 0, media: 0, baixa: 0, semValor: 0, semMes: 0, st: {}, parado: 0, aprovado: 0, exec: 0, base: 0};
  for(const p of A.d.orcamentos){ o.st[p.status] = (o.st[p.status] || 0) + 1; if(!p.grupo){ o.base++; if(p.status === "Concluído") o.exec++; }
    if(!A.orcPendente(p)) continue; const v = A.orcValor(p); if(p.status === "Parado") o.parado += v; if(["Aprovado", "Em andamento"].includes(p.status)) o.aprovado += v;
    o.n++; o.total += v; o[p.prioridade] = (o[p.prioridade] || 0) + v; if(!v && !p.grupo) o.semValor++; if(!p.grupo && !p.previsao) o.semMes += v; }
  return o; };
/* projeto: etapas (adm_orcamentos), orçado (soma das etapas), aprovado (teto), realizado (serviços do projeto ou das etapas + notas), saldo */
A.projNums = o => {
  const etapas = A.d.orcamentos.filter(p => p.obra_id === o.id).sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
  const srvIds = new Set(etapas.map(p => p.servico_id).filter(Boolean));
  const C = A.C || []; const gastos = C.filter(e => e.obra_id === o.id || (e.kind === "srv" && srvIds.has(e.id))); const gasto = gastos.reduce((a, e) => a + A.valor(e), 0);
  const ativas = etapas.filter(p => p.status !== "Cancelado"); const feitas = ativas.filter(p => p.status === "Concluído").length;
  const orcado = etapas.filter(p => p.status !== "Cancelado").reduce((a, p) => a + A.orcValor(p), 0);
  const pendente = etapas.filter(A.orcPendente).reduce((a, p) => a + A.orcValor(p), 0);
  const teto = A.num(o.orcamento) || orcado;
  const atrasada = A.projAtivo(o) && o.fim_previsto && o.fim_previsto < A.hoje();
  const parcelas = (o.parcelas || []).slice().sort((a, b) => String(a.mes).localeCompare(String(b.mes)));
  const semValor = etapas.filter(p => A.orcPendente(p) && !p.grupo && !A.orcValor(p)).length;
  const prox = etapas.filter(p => A.orcPendente(p)).sort((a, b) => String(a.prazo || a.previsao || "9").localeCompare(String(b.prazo || b.previsao || "9")))[0];
  return {etapas, gastos, gasto, orcado, pendente, teto, saldo: Math.max(0, teto - gasto), estouro: teto > 0 && gasto > teto + 0.5, feitas, total: ativas.length, atrasada, parcelas, semValor, prox,
    andamento: ativas.length ? Math.round(feitas / ativas.length * 100) : (o.andamento || 0)};
};
A.obraNums = A.projNums;
A.projAtivo = o => !["Concluído", "Cancelado"].includes(o.status);
A.obraAtiva = A.projAtivo;

/* ---------- interface comum ---------- */
A.toast = msg => { let t = $("toast"); if(!t){ t = document.createElement("div"); t.id = "toast"; t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); } t.textContent = msg; t.hidden = false; clearTimeout(A.toast.t); A.toast.t = setTimeout(() => t.hidden = true, 3500); };
A.abrir = html => { const d = $("dlg"); d.classList.add("gaveta"); d.innerHTML = '<button type="button" class="dlg-x" data-fechar aria-label="Fechar">×</button><div class="dlg">' + html + '</div>';
  if(!d._fora){ d._fora = true; d.addEventListener("click", e => { if(e.target === d) d.close(); }); } if(!d.open) d.showModal(); d.scrollTop = 0; return d; };
A.fechar = () => { const d = $("dlg"); if(d.open) d.close(); };
A.confirmar = (texto, ok) => { A.abrir('<h2>Excluir?</h2><p class="nota">' + esc(texto) + '</p><div class="acoes"><button type="button" class="btn" data-fechar>Cancelar</button><button type="button" class="btn mau" id="cf-ok">Excluir</button></div>');
  $("cf-ok").onclick = async () => { $("cf-ok").disabled = true; try{ await ok(); A.fechar(); }catch(e){ A.toast("Não foi possível: " + A.erro(e)); $("cf-ok").disabled = false; } }; };
A.kpis = l => '<div class="kpis">' + l.filter(Boolean).map(k => '<div class="kpi' + (k.tom ? " " + k.tom : "") + '"><b>' + k.v + '</b><span>' + esc(k.n) + '</span>' + (k.d ? '<small>' + k.d + '</small>' : '') + '</div>').join("") + '</div>';
A.opts = (l, sel, vazio) => (vazio !== undefined ? '<option value="">' + esc(vazio) + '</option>' : '') + l.map(o => { const v = Array.isArray(o) ? o[0] : o, n = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(v) + '"' + (String(v) === String(sel == null ? "" : sel) ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join("");
A.campo = (rot, html, larg, dica) => '<label' + (larg ? ' class="larga"' : '') + '><span>' + esc(rot) + '</span>' + html + (dica ? '<small>' + esc(dica) + '</small>' : '') + '</label>';
A.chips = (nome, opcoes, sel, multi) => '<div class="ad-chips" data-chips="' + esc(nome) + '"' + (multi ? ' data-multi="1"' : '') + '>' + opcoes.map(o => { const v = Array.isArray(o) ? o[0] : o, n = Array.isArray(o) ? o[1] : o; const on = multi ? (sel || []).includes(v) : sel === v; return '<button type="button" class="chip" data-v="' + esc(v) + '" aria-pressed="' + on + '">' + esc(n) + '</button>'; }).join("") + '</div>';
A.lerChips = (raiz, nome) => { const c = raiz.querySelector('[data-chips="' + nome + '"]'); if(!c) return null; const on = [...c.querySelectorAll('[aria-pressed="true"]')].map(b => b.dataset.v); return c.dataset.multi ? on : (on[0] || ""); };
document.addEventListener("click", e => {
  const b = e.target.closest(".ad-chips .chip"); if(b){ const c = b.closest(".ad-chips"); const on = b.getAttribute("aria-pressed") === "true";
    if(!c.dataset.multi) c.querySelectorAll(".chip").forEach(x => x.setAttribute("aria-pressed", "false"));
    b.setAttribute("aria-pressed", c.dataset.multi ? String(!on) : (on && c.dataset.solto ? "false" : "true")); c.dispatchEvent(new Event("change", {bubbles: true})); return; }
  if(e.target.closest("[data-fechar]")){ A.fechar(); }
});
A.dinheiro = (nome, v, extra) => '<span class="ad-money"><i>R$</i><input name="' + esc(nome) + '" inputmode="decimal" placeholder="0,00" value="' + esc(v == null || v === "" || v === 0 ? "" : A.str(A.num(v))) + '"' + (extra || "") + '></span>';
A.prio = p => '<span class="ad-prio ' + (A.PRIOR[p] || A.PRIOR.media)[1] + '">' + (A.PRIOR[p] || A.PRIOR.media)[0] + '</span>';
const ST_TOM = {"Concluído": "ok", "Concluída": "ok", "Aprovado": "marca", "Em andamento": "marca", "Orçado": "atencao", "Aguardando aprovação": "atencao", "Parado": "critico", "Cancelado": "neutro", "Pendente": "atencao", "Ideia": "neutro"};
A.st = s => '<span class="ad-st t-' + (ST_TOM[s] || "neutro") + '">' + esc(s || "—") + '</span>';
A.barra = (v, max, tom) => '<span class="ad-barra"><i class="' + (tom || "") + '" style="width:' + Math.max(0, Math.min(100, max ? v / max * 100 : 0)).toFixed(1) + '%"></i></span>';
A.barras = (rows, total, n) => { rows = rows.slice(0, n || 99); const max = Math.max(1, ...rows.map(r => r[1])); if(!rows.length) return '<p class="vazio">Sem gastos no período.</p>';
  return rows.map(([nm, v]) => '<div class="hb"><span title="' + esc(nm) + '">' + esc(nm) + ' <small>' + A.pct(v, total) + '%</small></span><i><em style="width:' + (v / max * 100).toFixed(1) + '%"></em></i><b>' + A.rs(v) + '</b></div>').join(""); };
A.baixar = (nome, conteudo, tipo) => { const blob = conteudo instanceof Blob ? conteudo : new Blob([conteudo], {type: tipo || "text/csv;charset=utf-8"}); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
A.csv = rows => "\ufeff" + rows.map(r => r.map(c => { let s = typeof c === "number" ? c.toFixed(2).replace(".", ",") : String(c == null ? "" : c); if(/[";\r\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"'; return s; }).join(";")).join("\r\n");
A.carregarScript = src => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error("não carregou " + src)); document.head.appendChild(s); });
/* listas para autocompletar (locais e prestadores já usados) */
A.datalists = () => {
  const loc = [...new Set([...A.d.servicos.map(r => r.local), ...A.d.orcamentos.map(p => p.local), ...A.d.obras.map(o => o.local)].filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const pre = [...new Set([...A.d.servicos.map(r => r.prestador), ...A.d.notas.map(n => n.fornecedor), ...A.d.orcamentos.flatMap(p => (p.cotacoes || []).map(c => c.prestador))].filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const put = (id, l) => { let d = $(id); if(!d){ d = document.createElement("datalist"); d.id = id; document.body.appendChild(d); } d.innerHTML = l.map(x => '<option value="' + esc(x) + '">').join(""); };
  put("dl-locais", loc); put("dl-prest", pre); put("dl-pag", A.PAG);
};

/* ---------- dados ---------- */
const TAB = {servicos: "adm_servicos", orcamentos: "adm_orcamentos", obras: "adm_obras", notas: "adm_notas", destaques: "adm_destaques", config: "adm_config"};
A.carregar = async () => {
  const r = await Promise.all(Object.entries(TAB).map(([k, t]) => sb.from(t).select("*").limit(5000).then(x => [k, x])));
  for(const [k, x] of r){ if(x.error) throw x.error; A.d[k] = x.data || []; }
  A.d.orcamentos.sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
  A.C = A.custos(); A.datalists();
};
A.salvar = async (k, obj) => { const {data, error} = await sb.from(TAB[k]).upsert(obj).select().single(); if(error) throw error;
  const l = A.d[k], i = l.findIndex(x => x.id === data.id); if(i < 0) l.push(data); else l[i] = data; A.C = A.custos(); A.datalists(); return data; };
A.atualizar = async (k, id, patch) => { const {data, error} = await sb.from(TAB[k]).update(patch).eq("id", id).select().single(); if(error) throw error;
  const l = A.d[k], i = l.findIndex(x => x.id === id); if(i >= 0) l[i] = data; A.C = A.custos(); return data; };
A.excluir = async (k, id) => { const {error} = await sb.from(TAB[k]).delete().eq("id", id); if(error) throw error; A.d[k] = A.d[k].filter(x => x.id !== id); A.C = A.custos(); };

/* ---------- rotas ---------- */
const PAGINAS = {
  painel: {id: "administrativo.painel", nome: "Resultados", pode: "painel"},
  projecao: {id: "administrativo.projecao", nome: "Projeção do ano", pode: "projecao"},
  projetos: {id: "administrativo.obras", nome: "Projetos", pode: "verObras"},
  servicos: {id: "administrativo.servicos", nome: "Serviços realizados", pode: "verSrv"},
  notas: {id: "administrativo.notas", nome: "Notas e materiais", pode: "notas"}
};
const ORDEM = DIR ? ["painel", "projecao", "projetos"] : ["painel", "projecao", "projetos", "servicos", "notas"];
const ANTIGAS = {obras: "projetos", orcamentos: "projetos/etapas"}; // links antigos (avisos já enviados)
A.rota = () => { const h = decodeURIComponent(location.hash.replace("#", "")); const [r, sub] = h.split("/"); return {r: r || "", sub: sub || "", h}; };
let shellFeito = false;
A.render = async () => {
  let {r, sub} = A.rota();
  if(ANTIGAS[r]){ location.replace("#" + (sub ? "projetos/" + sub : ANTIGAS[r])); return; }
  if(!PAGINAS[r] || !ORDEM.includes(r) || !A.pode[PAGINAS[r].pode]){ const ok = ORDEM.find(k => A.pode[PAGINAS[k].pode]); if(!ok) return; location.replace("#" + ok); return; }
  const pag = PAGINAS[r];
  const nav = DIR ? {base: "../", eu: A.eu, setor: "diretoria", pagina: "diretoria.administrativo", sub: ORDEM.map(k => ({nome: PAGINAS[k].nome, href: "#" + k, atual: k === r}))}
                  : {base: "../", eu: A.eu, setor: "administrativo", pagina: pag.id, sub: []};
  if(!shellFeito){ P.shell(nav); shellFeito = true; } else P.shellAtualizar(nav);
  document.title = pag.nome + " · Administrativo · CORA Wainer";
  const m = $("main");
  m.innerHTML = '<nav class="crumbs"><a href="../">Início</a><span>›</span>' + (DIR ? '<a href="../#diretoria">Diretoria</a><span>›</span><span>Manutenção e obras</span><span>›</span>' : '<a href="../#administrativo">Administrativo</a><span>›</span>') + '<span>' + esc(pag.nome) + '</span></nav><div id="corpo"><p class="hint">Carregando…</p></div>';
  try{ await A.TELAS[r]($("corpo"), A.rota()); }
  catch(e){ console.error(e); $("corpo").innerHTML = '<div class="empty">Não consegui carregar: ' + esc(A.erro(e)) + '</div>'; }
};
A.recarregarTela = () => A.TELAS[A.rota().r]($("corpo"), A.rota());
window.addEventListener("hashchange", () => { A.fechar(); A.render(); });

A.iniciar = async () => {
  const {data: {session}} = await sb.auth.getSession();
  if(!session){ location.replace("../?volta=" + encodeURIComponent("administrativo/" + location.search + location.hash)); return; }
  try{ A.eu = await P.eu(); }catch(_){}
  const perms = (A.eu && A.eu.ativo && A.eu.permissoes) || [];
  const t = id => P.tem(perms, id);
  const dir = t("diretoria.administrativo");
  A.pode = {painel: t("administrativo.painel"), projecao: t("administrativo.projecao"), obras: t("administrativo.obras"), orcamentos: t("administrativo.orcamentos"),
    servicos: t("administrativo.servicos"), notas: t("administrativo.notas"), aprovar: t("administrativo.aprovar")};
  if(DIR){ // Diretoria: só leitura de resultados, projeção e obras
    if(!dir){ P.shell({base: "../", eu: A.eu, setor: "diretoria"}); $("main").innerHTML = '<h1>Sem acesso</h1><p>Seu grupo não inclui Manutenção e obras na Diretoria.</p>'; return; }
    A.pode = {painel: true, projecao: true, verObras: true, aprovar: A.pode.aprovar};
  } else {
    A.pode.verObras = A.pode.obras || A.pode.orcamentos || A.pode.painel || A.pode.projecao;
    A.pode.editar = A.pode.obras || A.pode.orcamentos; // criar e editar projetos e etapas
        A.pode.verSrv = A.pode.servicos || A.pode.notas;
  }
  if(!Object.values(A.pode).some(Boolean)){
    P.shell({base: "../", eu: A.eu, setor: "administrativo"});
    $("main").innerHTML = '<h1>Sem acesso</h1><p>Seu grupo não inclui as telas do Administrativo. Peça a liberação em Configurações gerais.</p>'; return;
  }
  try{ const {data} = await sb.rpc("portal_pessoas"); A.pessoas = (data || []).map(p => Object.assign(p, {email: String(p.email || "").toLowerCase()})).sort((a, b) => String(a.nome || a.email).localeCompare(String(b.nome || b.email))); }catch(_){}
  try{ await A.carregar(); }catch(e){ P.shell({base: "../", eu: A.eu, setor: DIR ? "diretoria" : "administrativo"}); $("main").innerHTML = '<div class="empty">Não consegui carregar o Administrativo: ' + esc(A.erro(e)) + '</div>'; return; }
  /* busca rápida (Ctrl K): projetos e etapas */
  if(P.busca) P.busca.fonte({grupo: "Projetos do Administrativo", ic: "administrativo", min: 2, buscar: async q => { const n = A.norm(q);
    return A.d.obras.filter(o => A.norm(o.nome + " " + o.local).includes(n)).slice(0, 5).map(o => ({t: o.nome, sub: "Projeto · " + o.status, go: () => location.hash = "projetos/" + o.id}))
      .concat(A.d.orcamentos.filter(p => A.norm(p.servico + " " + p.local).includes(n)).slice(0, 5).map(p => { const o = A.obra(p.obra_id); return {t: p.servico, sub: "Etapa · " + (o ? o.nome : p.local), go: () => location.hash = "projetos/" + (p.obra_id || "")}; })); }});
  A.render();
};
})();
