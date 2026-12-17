/* CORA Wainer · Avaliação de desempenho 180° (módulo comum)
   Usado pela Minha área (minha/: Minha avaliação e Avaliar a equipe) e pelo Departamento Pessoal (dp/: painel e demonstração).
   Este arquivo só desenha as telas e guarda o rascunho no aparelho. Quem decide o que cada pessoa vê é o banco
   (supabase/sql/avaliacao_desempenho.sql): pessoa, supervisor dela, Departamento Pessoal e Diretoria.

   window.AV:
     telaMinha(o)  — tela do colaborador: autoavaliação, resultado depois da devolutiva e PDI
     telaLider(o)  — tela do líder: equipe, formulário do líder, comparativo e PDI
     compHtml, nineBox, pdiHtml, formHtml, fasesHtml, chip, status, media, final, banda …
   As telas recebem uma "api" com: salvar(cicloId, email, tipo, rascunho, enviar) → pessoa atualizada,
   reabrir(cicloId, email, tipo), pdiSalvar(obj), pdiExcluir(id). A Minha área liga a api ao Supabase;
   a demonstração do DP liga a dados fictícios guardados no navegador. */
(function(){
"use strict";
const P = window.Portal, esc = P.esc;
const ESCALA = [
  [1, "Abaixo do esperado", "Não entrega o básico combinado ou precisa de supervisão constante."],
  [2, "Em desenvolvimento", "Entrega parcialmente, mas ainda comete falhas recorrentes na competência."],
  [3, "Atende ao esperado", "Entrega com consistência, qualidade e autonomia o que o cargo exige."],
  [4, "Supera as expectativas", "É referência na área, traz melhorias e eleva o padrão da equipe."]];
const POT = ["", "Baixo", "Médio", "Alto"];
const BOX = [["Enigma", "Forte potencial", "Estrela"], ["Dilema", "Mantenedor", "Alto desempenho"], ["Insuficiente", "Eficaz", "Profissional confiável"]];
const STS = ["A fazer", "Em andamento", "Concluído"];
const RESP = ["Colaborador", "Líder", "DP"];
const BLOCOS = {A: "Bloco A · Competências comportamentais", B: "Bloco B · Entregas e resultados"};
const SIT = {preparacao: "Em preparação", aberto: "Aberto", encerrado: "Encerrado"};

const num = x => x == null || isNaN(x) ? "—" : Number(x).toFixed(1).replace(".", ",");
const hoje = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const dBr = d => d ? String(d).slice(0, 10).split("-").reverse().join("/") : "—";
const prim = n => esc(String(n || "").split(" ")[0]);
const comps = m => (m && m.competencias) || [];
const abertas = m => (m && m.abertas) || [];
const lideresTxt = p => (p.lideres || []).map(l => l.nome || l.email).join(" e ") || "seu líder";
function media(r, m){ if(!r || !r.notas) return null; const cs = comps(m); if(!cs.length || cs.some(c => !r.notas[c.id])) return null; return cs.reduce((s, c) => s + +r.notas[c.id], 0) / cs.length; }
function final(p, m){ return p.cal != null && p.cal !== "" ? +p.cal : media(p.gest, m); }
const banda = x => x < 2.5 ? 0 : x < 3.25 ? 1 : 2;
function status(p){ return p.auto_enviado && p.gest_enviado ? "Concluído" : p.auto_enviado ? "Aguardando líder" : p.gest_enviado ? "Aguardando autoavaliação" : "Pendente"; }
function chip(p){ const s = status(p); return '<span class="av-chip ' + (s === "Concluído" ? "ok" : s === "Pendente" ? "pend" : "esp") + '">' + s + '</span>'; }
function fases(c){ return [["Autoavaliação", c.fim_auto], ["Avaliação do líder", c.fim_gestor], ["Calibração", c.fim_calibracao], ["Devolutiva e PDI", c.fim_devolutiva]]; }
function faseAtual(c){ if(c.situacao === "encerrado") return -1; const h = hoje(); return fases(c).findIndex(f => h <= f[1]); }
function fasesHtml(c){ const ci = faseAtual(c); return '<div class="av-fases">' + fases(c).map((f, i) => '<div class="av-fase ' + (i === ci ? "agora" : ci < 0 || i < ci ? "feita" : "") + '"><b>' + f[0] + '</b><small>até ' + dBr(f[1]) + '</small></div>').join("") + '</div>'; }

/* ---------- aviso rápido ---------- */
function aviso(t){ let el = document.getElementById("av-toast"); if(!el){ el = document.createElement("div"); el.id = "av-toast"; el.className = "av-toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
  el.textContent = t; el.classList.add("on"); clearTimeout(aviso.h); aviso.h = setTimeout(() => el.classList.remove("on"), 3400); }

/* ---------- estilos ---------- */
const CSS = `
.av-hero{background:var(--origem);color:#f3ede2;border-radius:20px;padding:clamp(20px,3.5vw,32px);display:grid;gap:10px;margin-bottom:14px}
.av-hero h1{color:#f3ede2;margin:0;font-size:clamp(28px,4.4vw,42px);line-height:1.08}
.av-hero p{margin:0;color:#d6e6e0;max-width:64ch;line-height:1.5}
.av-hero .k{color:var(--crescimento);font-weight:800;font-size:13px;letter-spacing:.02em}
.av-hero .meta{display:flex;flex-wrap:wrap;gap:4px 18px;font-size:13.5px;color:#b9d3cb;padding-top:8px;border-top:1px solid rgba(255,255,255,.14)}
.av-passos{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:0 0 14px}
@media(max-width:700px){.av-passos{grid-template-columns:1fr}}
.av-passo{background:var(--surface);border:1px solid var(--line);border-top:4px solid var(--line);border-radius:14px;padding:11px 14px}
.av-passo.agora{border-top-color:var(--crescimento)}.av-passo.feita{border-top-color:var(--marca)}
.av-passo b{display:block;font-size:14.5px}.av-passo span{font-size:13px;color:var(--muted);font-weight:600}
.av-card{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:18px 20px;margin-bottom:14px}
.av-card>h2{font-size:18px;margin:0 0 6px}
.av-sec{font-size:19px;margin:26px 0 10px}
.av-lock{background:var(--surface-2);border:1px dashed var(--line-strong,var(--line));border-radius:16px;padding:18px 20px;color:var(--muted);font-weight:600;margin-bottom:14px}
.av-nota{font-size:13px;color:var(--muted);margin:2px 0 6px}
.av-chip{display:inline-block;padding:2px 10px;border-radius:999px;font-size:12.5px;font-weight:800;white-space:nowrap;border:1px solid var(--line)}
.av-chip.ok{background:var(--ok-suave);color:var(--ok);border-color:transparent}
.av-chip.esp{background:var(--atencao-suave);color:var(--atencao-texto);border-color:transparent}
.av-chip.pend{background:var(--critico-suave);color:var(--critico-texto);border-color:transparent}
.av-chip.neu{background:var(--surface-2);color:var(--muted)}
.av-topo{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;background:var(--marca-suave);border-radius:12px;padding:10px 14px;font-weight:700;color:var(--marca)}
.av-leg{margin:12px 0 4px}.av-leg summary{cursor:pointer;font-weight:700;font-size:14px}
.av-leg>div{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px 14px;margin-top:8px}
.av-leg p{margin:0;font-size:13.5px;color:var(--muted)}.av-leg p b{display:block;color:var(--ink)}
.av-leg small{display:block;margin-top:6px;color:var(--muted);font-weight:600}
.av-blk{margin-top:24px}.av-blk>h2{font-size:17px;margin:0 0 4px}
.av-comp{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px 22px;padding:14px 0;border-top:1px solid var(--line);align-items:center}
@media(max-width:820px){.av-comp{grid-template-columns:1fr}}
.av-comp h3{font-size:15.5px;margin:0}.av-comp p{margin:3px 0 0;color:var(--muted);font-size:14px}
.av-escala{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;width:460px;max-width:100%;border-radius:10px}
.av-escala button{border:1px solid var(--line);background:var(--surface);border-radius:10px;min-height:56px;padding:6px 8px;text-align:left;font:inherit;font-size:11.5px;line-height:1.2;color:var(--muted);cursor:pointer}
.av-escala button b{display:block;font-size:18px;color:var(--ink)}
.av-escala button.on{background:var(--origem);color:#f3ede2;border-color:var(--origem)}.av-escala button.on b{color:#f3ede2}
.av-escala button.on.s1{background:var(--critico);border-color:var(--critico);color:#fff}.av-escala button.on.s1 b{color:#fff}
.av-escala button:disabled{cursor:default}
.av-just{grid-column:1/-1}
.av-form label{display:block;font-weight:700;font-size:13.5px;margin-bottom:4px}
.av-form textarea{display:block;width:100%;box-sizing:border-box;min-height:84px;resize:vertical;border:1px solid var(--line-strong,var(--line));background:var(--surface);color:var(--ink);border-radius:12px;padding:9px 11px;font:inherit;font-size:14.5px}
.av-form textarea[readonly]{background:var(--surface-2)}
.av-ab{margin-top:14px}
.av-seg{display:inline-flex;flex-wrap:wrap;gap:3px;border:1px solid var(--line);border-radius:12px;padding:3px;background:var(--surface)}
.av-seg button{border:0;background:none;padding:8px 16px;border-radius:9px;font:inherit;font-weight:700;color:var(--muted);cursor:pointer}
.av-seg button.on,.av-seg button.on:disabled{background:var(--origem);color:#f3ede2;opacity:1}
.av-seg button:disabled{cursor:default}
.av-form .err,.av-escala.err,.av-seg.err{border-color:var(--critico)!important;box-shadow:0 0 0 1px var(--critico)}
.av-err{color:var(--critico-texto);font-weight:700;font-size:14px;margin:0}
.av-envio{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:flex-end;margin-top:24px;padding-top:16px;border-top:2px solid var(--ink)}
.av-envio .av-nota{margin:0 auto 0 0}
.av-tops{display:flex;flex-wrap:wrap;gap:8px 28px;margin:12px 0 6px}.av-tops div{font-size:13px;color:var(--muted);font-weight:600}
.av-tops b{display:block;font-size:28px;line-height:1.1;color:var(--ink);font-variant-numeric:tabular-nums}
.av-cmp{display:grid;grid-template-columns:150px minmax(0,1fr) 96px;gap:6px 16px;align-items:center;padding:11px 0;border-top:1px solid var(--line)}
.av-bars{display:grid;gap:5px}.av-br{display:grid;grid-template-columns:70px minmax(0,1fr);gap:8px;align-items:center;font-size:12.5px;color:var(--muted);font-weight:600}
.av-tr{display:block;height:12px;border-radius:4px;background:var(--surface-2)}.av-tr i{display:block;height:100%;border-radius:4px}
.av-tr .a{background:var(--crescimento)}.av-tr .g{background:var(--marca)}
.av-gap{font-weight:800;text-align:right;font-size:15px}.av-gap small{display:block;font-weight:600;font-size:12px;color:var(--muted)}.av-gap.hi{color:var(--critico-texto)}
.av-cmp .av-nota{grid-column:1/-1;margin:0}
@media(max-width:600px){.av-cmp{grid-template-columns:minmax(0,1fr) auto}.av-cmp .av-bars{grid-column:1/-1;grid-row:2}}
.av-oa{display:grid;grid-template-columns:1fr 1fr;gap:8px 14px;margin-top:4px}@media(max-width:600px){.av-oa{grid-template-columns:1fr}}
.av-oa p{margin:3px 0 0;background:var(--surface-2);padding:9px 12px;border-radius:10px;font-size:14.5px;white-space:pre-wrap}
.av-nine{display:grid;grid-template-columns:46px repeat(3,minmax(0,1fr));gap:6px;margin-top:10px}
.av-cel{background:var(--surface-2);border-radius:10px;padding:9px;display:flex;flex-direction:column;align-items:flex-start;gap:5px;min-height:104px}
.av-cel h4{font-size:12.5px;color:var(--muted);font-weight:700;margin:0}
.av-cel.estrela{background:var(--origem)}.av-cel.estrela h4{color:#b9d3cb}.av-cel.risco{box-shadow:inset 0 0 0 2px var(--critico)}
.av-yl,.av-xl{font-size:12px;color:var(--muted);font-weight:700;display:flex;align-items:center;justify-content:center;text-align:center}
.av-pc{border:0;border-radius:10px;padding:5px 9px;line-height:1.3;background:var(--surface);color:var(--ink);font:inherit;font-size:12.5px;font-weight:700;text-align:left;cursor:pointer}
.av-pc.on{outline:2px solid var(--marca)}
.av-eixo{display:flex;justify-content:space-between;font-size:12.5px;color:var(--muted);margin-top:8px;font-weight:600}
.av-prog{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;margin:8px 0 12px}.av-prog .av-tr i{background:var(--crescimento)}
.av-pdi{display:flex;flex-direction:column;gap:8px}
.av-acao{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;align-items:center;background:var(--surface-2);border-radius:12px;padding:10px 12px}
.av-acao b{font-size:14.5px}.av-acao .m{display:flex;flex-wrap:wrap;gap:6px 12px;font-size:12.5px;color:var(--muted);font-weight:600;grid-column:1}
.av-acao .c{font-size:13.5px;color:var(--muted);grid-column:1}
.av-acao .lado{grid-column:2;grid-row:1/span 3;display:flex;gap:6px;align-items:center}
.av-acao select{border:1px solid var(--line);border-radius:10px;padding:6px 8px;font:inherit;font-size:13px;background:var(--surface);color:var(--ink)}
.av-acao .x{border:0;background:none;color:var(--muted);font-size:20px;cursor:pointer;width:34px;height:34px;border-radius:8px}.av-acao .x:hover{color:var(--critico-texto)}
.av-atr{color:var(--critico-texto);font-weight:800}
.av-nova{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;align-items:end;margin-top:12px}
.av-nova label{display:flex;flex-direction:column;gap:4px;font-size:12.5px;font-weight:700;color:var(--muted)}
.av-nova input,.av-nova select{border:1px solid var(--line-strong,var(--line));border-radius:10px;padding:9px 10px;font:inherit;font-size:14px;background:var(--surface);color:var(--ink);width:100%;box-sizing:border-box}
.av-ctx{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px}@media(max-width:600px){.av-ctx{grid-template-columns:1fr}}
.av-ctx p{margin:3px 0 0;background:var(--surface-2);border-radius:10px;padding:9px 12px;font-size:14.5px;white-space:pre-wrap}
.av-equipe{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px;margin:0 0 14px}
.av-tm{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:12px 14px;text-align:left;display:grid;gap:4px;justify-items:start;text-decoration:none;color:inherit;font:inherit;cursor:pointer}
.av-tm:hover{border-color:var(--marca)}.av-tm.on{border-color:var(--marca);box-shadow:0 0 0 2px var(--marca)}
.av-tm small{color:var(--muted);font-weight:600}
.av-fases{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:12px 0}@media(max-width:700px){.av-fases{grid-template-columns:1fr 1fr}}
.av-fase{border-top:4px solid var(--line);padding-top:7px}.av-fase.feita{border-color:var(--ink)}.av-fase.agora{border-color:var(--crescimento)}
.av-fase b{font-size:14px;display:block}.av-fase small{color:var(--muted);font-size:12.5px;font-weight:600}
.av-sel{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px}
.av-sel select{border:1px solid var(--line);border-radius:10px;padding:8px 10px;font:inherit;background:var(--surface);color:var(--ink)}
.av-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:var(--ink);color:var(--bg);padding:11px 16px;border-radius:12px;font-weight:700;font-size:14px;z-index:90;opacity:0;pointer-events:none;transition:opacity .2s;max-width:90vw}
.av-toast.on{opacity:1}
@media(prefers-reduced-motion:reduce){.av-toast{transition:none}}
`;
function css(){ if(document.getElementById("av-css")) return; const s = document.createElement("style"); s.id = "av-css"; s.textContent = CSS; document.head.appendChild(s); }
css();

/* ---------- formulário ---------- */
function validar(m, d, tipo){
  const E = [];
  comps(m).forEach(c => { const s = +d.notas[c.id]; if(!s) E.push("n:" + c.id); else if((s === 1 || s === 4) && !String(d.just[c.id] || "").trim()) E.push("j:" + c.id); });
  abertas(m).forEach(o => { if(!String(d.abertas[o.id] || "").trim()) E.push("a:" + o.id); });
  if(tipo === "gestor" && !d.pot) E.push("pot");
  return E;
}
function formHtml(o){
  const m = o.ciclo.modelo, d = o.d, E = new Set(o.erros || []), ro = !!o.ro;
  const comp = c => { const s = +d.notas[c.id] || 0;
    return '<div class="av-comp"><div><h3>' + esc(c.nome) + '</h3><p>' + esc(c.pergunta) + '</p></div>'
      + '<div class="av-escala' + (E.has("n:" + c.id) ? " err" : "") + '" role="group" aria-label="' + esc(c.nome) + '">' + ESCALA.map(([k, l]) => '<button type="button" class="' + (s === k ? "on " : "") + "s" + k + '" data-av-nota="' + esc(c.id) + '" data-v="' + k + '" aria-pressed="' + (s === k) + '"' + (ro ? " disabled" : "") + '><b>' + k + '</b>' + l + '</button>').join("") + '</div>'
      + (s === 1 || s === 4 ? '<div class="av-just"><label for="avj-' + esc(c.id) + '">Justificativa da nota ' + s + (ro ? '' : ' (obrigatória)') + '</label><textarea id="avj-' + esc(c.id) + '" data-av-txt="just:' + esc(c.id) + '" class="' + (E.has("j:" + c.id) ? "err" : "") + '"' + (ro ? " readonly" : "") + ' placeholder="Descreva um fato concreto do ciclo que sustente a nota.">' + esc(d.just[c.id] || "") + '</textarea></div>' : '') + '</div>'; };
  let h = o.topo || "";
  h += '<details class="av-leg"><summary>Como usar a escala de 1 a 4</summary><div>' + ESCALA.map(s => '<p><b>' + s[0] + ' · ' + s[1] + '</b>' + s[2] + '</p>').join("") + '</div><small>Notas 1 e 4 exigem justificativa por escrito.</small></details>';
  [...new Set(comps(m).map(c => c.bloco))].forEach(b => { h += '<section class="av-blk"><h2>' + esc(BLOCOS[b] || ("Bloco " + b)) + '</h2>' + comps(m).filter(c => c.bloco === b).map(comp).join("") + '</section>'; });
  h += '<section class="av-blk"><h2>Bloco C · Perguntas abertas</h2><p class="av-nota">Obrigatórias. São a base da conversa de devolutiva e do PDI.</p>'
    + abertas(m).map(q => '<div class="av-ab"><label for="ava-' + esc(q.id) + '">' + esc(q.nome) + '</label><p class="av-nota">' + esc(q.pergunta) + '</p><textarea id="ava-' + esc(q.id) + '" data-av-txt="abertas:' + esc(q.id) + '" class="' + (E.has("a:" + q.id) ? "err" : "") + '"' + (ro ? " readonly" : "") + '>' + esc(d.abertas[q.id] || "") + '</textarea></div>').join("") + '</section>';
  if(o.tipo === "gestor") h += '<section class="av-blk"><h2>Potencial</h2><p class="av-nota">Capacidade de assumir desafios maiores nos próximos 12 a 24 meses. Define o eixo vertical da 9-Box e não aparece para o colaborador.</p><div class="av-seg' + (E.has("pot") ? " err" : "") + '" role="group" aria-label="Potencial">' + [1, 2, 3].map(k => '<button type="button" class="' + (d.pot === k ? "on" : "") + '" data-av-pot="' + k + '" aria-pressed="' + (d.pot === k) + '"' + (ro ? " disabled" : "") + '>' + POT[k] + '</button>').join("") + '</div></section>';
  if(!ro) h += '<div class="av-envio">' + (E.size ? '<p class="av-err">Faltam ' + E.size + (E.size > 1 ? ' itens obrigatórios, marcados' : ' item obrigatório, marcado') + ' em vermelho.</p>' : '<span class="av-nota">' + esc(o.salvoTxt || "Seu rascunho fica guardado neste aparelho enquanto você responde.") + '</span>')
    + '<button type="button" class="btn" data-av-acao="rascunho">Salvar rascunho</button><button type="button" class="btn primary" data-av-acao="enviar">' + (o.tipo === "auto" ? "Enviar autoavaliação" : "Enviar avaliação") + '</button></div>';
  return '<div class="av-form" data-av-form>' + h + '</div>';
}
/* rascunho: do aparelho, senão o que está salvo no banco, senão em branco */
const chaveRasc = (c, e, t) => "av-rasc:" + c + ":" + e + ":" + t;
function rascunho(ciclo, email, tipo, r, pot){
  if(r && r.enviado_em) return {notas: Object.assign({}, r.notas), just: Object.assign({}, r.just), abertas: Object.assign({}, r.abertas), pot: pot || null};
  try{ const l = JSON.parse(localStorage.getItem(chaveRasc(ciclo.id, email, tipo)) || "null"); if(l && l.notas) return l; }catch(_){}
  return {notas: Object.assign({}, r && r.notas), just: Object.assign({}, r && r.just), abertas: Object.assign({}, r && r.abertas), pot: (r && r.potencial) || pot || null};
}
function guardar(c){ try{ localStorage.setItem(chaveRasc(c.ciclo.id, c.email, c.tipo), JSON.stringify(c.d)); }catch(_){} }
function esquecer(c){ try{ localStorage.removeItem(chaveRasc(c.ciclo.id, c.email, c.tipo)); }catch(_){} }

/* controle do formulário aberto (um por tela) */
const F = {ctl: null, pdi: null};
document.addEventListener("click", async e => {
  const c = F.ctl; if(!c) return;
  const b = e.target.closest("[data-av-nota],[data-av-pot],[data-av-acao]"); if(!b || b.disabled || !b.closest("[data-av-form]")) return;
  if(b.dataset.avNota){
    const k = b.dataset.avNota, v = +b.dataset.v; c.d.notas[k] = v;
    if(c.erros) c.erros = c.erros.filter(x => x !== "n:" + k && (v === 1 || v === 4 || x !== "j:" + k));
    guardar(c); c.render();
    const f = document.querySelector('[data-av-nota="' + k + '"][data-v="' + v + '"]'); if(f) f.focus({preventScroll: true});
  } else if(b.dataset.avPot){
    c.d.pot = +b.dataset.avPot; if(c.erros) c.erros = c.erros.filter(x => x !== "pot"); guardar(c); c.render();
  } else if(b.dataset.avAcao === "reabrir"){
    if(!confirm("Reabrir esta avaliação para edição? Ela volta a ficar como rascunho até ser enviada de novo.")) return;
    b.disabled = true; try{ await c.reabrir(); aviso("Avaliação reaberta."); }catch(er){ b.disabled = false; aviso(er.message || String(er)); }
  } else if(b.dataset.avAcao === "rascunho"){
    b.disabled = true; try{ guardar(c); await c.salvar(false); aviso("Rascunho salvo."); }catch(er){ aviso("Não salvou: " + (er.message || er)); } b.disabled = false;
  } else if(b.dataset.avAcao === "enviar"){
    const E = validar(c.ciclo.modelo, c.d, c.tipo);
    if(E.length){ c.erros = E; c.render(); const x = document.querySelector("[data-av-form] .err"); if(x) x.scrollIntoView({block: "center", behavior: "smooth"}); return; }
    if(!confirm(c.tipo === "auto" ? "Enviar a autoavaliação? Depois de enviada, só o Departamento Pessoal reabre." : "Enviar a avaliação? Depois de enviada, você vê a autoavaliação e o comparativo.")) return;
    b.disabled = true; c.erros = null;
    try{ await c.salvar(true); esquecer(c); aviso(c.tipo === "auto" ? "Autoavaliação enviada." : "Avaliação enviada."); }
    catch(er){ b.disabled = false; aviso("Não enviou: " + (er.message || er)); }
  }
});
document.addEventListener("input", e => {
  const c = F.ctl, t = e.target; if(!c || !t.dataset || !t.dataset.avTxt || t.readOnly) return;
  const [k, id] = t.dataset.avTxt.split(":"); c.d[k][id] = t.value; if(t.value.trim()) t.classList.remove("err"); guardar(c);
});

/* ---------- comparativo ---------- */
function compHtml(p, m, o){
  o = o || {};
  const a = media(p.auto, m), g = media(p.gest, m), f = final(p, m), nA = o.nomeAuto || "Autoavaliação", nG = o.nomeGest || "Líder";
  const x0 = c => p.auto && p.auto.notas ? +p.auto.notas[c.id] || null : null, y0 = c => p.gest && p.gest.notas ? +p.gest.notas[c.id] || null : null;
  return '<div class="av-tops"><div>' + esc(nA) + '<b>' + num(a) + '</b></div><div>' + esc(nG) + '<b>' + num(g) + '</b></div><div>Nota final' + (o.completo && p.cal != null && p.cal !== "" ? ' (calibrada)' : '') + '<b>' + num(f) + '</b></div>'
    + (o.completo ? '<div>Potencial<b>' + (POT[p.pot] || "—") + '</b></div>' : '') + '</div>'
    + comps(m).map(c => { const x = x0(c), y = y0(c), df = x && y ? y - x : null;
      const jg = p.gest && p.gest.just && p.gest.just[c.id], ja = p.auto && p.auto.just && p.auto.just[c.id];
      return '<div class="av-cmp"><b>' + esc(c.nome) + '</b><div class="av-bars"><div class="av-br"><span>Auto ' + (x || "—") + '</span><span class="av-tr"><i class="a" style="width:' + (x || 0) * 25 + '%"></i></span></div><div class="av-br"><span>Líder ' + (y || "—") + '</span><span class="av-tr"><i class="g" style="width:' + (y || 0) * 25 + '%"></i></span></div></div>'
        + '<div class="av-gap ' + (df != null && Math.abs(df) >= 2 ? "hi" : "") + '">' + (df == null ? "—" : df === 0 ? "Alinhado" : (df > 0 ? "+" : "") + df) + '<small>' + (df == null ? "falta uma nota" : df === 0 ? "mesma nota" : Math.abs(df) >= 2 ? "gap alto" : df > 0 ? "líder acima" : "líder abaixo") + '</small></div>'
        + (jg ? '<p class="av-nota">' + esc(nG) + ': ' + esc(jg) + '</p>' : '') + (ja ? '<p class="av-nota">' + esc(nA) + ': ' + esc(ja) + '</p>' : '') + '</div>'; }).join("")
    + '<h3 style="margin:22px 0 4px;font-size:16px">Perguntas abertas</h3>' + abertas(m).map(q => '<div style="margin-top:10px"><b style="font-size:14px">' + esc(q.nome) + '</b><div class="av-oa"><div><span class="av-nota">' + esc(nA) + '</span><p>' + esc((p.auto && p.auto.abertas && p.auto.abertas[q.id]) || "—") + '</p></div><div><span class="av-nota">' + esc(nG) + '</span><p>' + esc((p.gest && p.gest.abertas && p.gest.abertas[q.id]) || "—") + '</p></div></div></div>').join("");
}

/* ---------- 9-Box ---------- */
function nineBox(pessoas, m, sel){
  const dentro = pessoas.filter(x => final(x, m) != null && x.pot);
  let h = "";
  for(let r = 0; r < 3; r++){
    h += '<div class="av-yl">' + POT[3 - r] + '</div>';
    for(let c = 0; c < 3; c++){
      const ins = dentro.filter(x => 3 - x.pot === r && banda(final(x, m)) === c);
      h += '<div class="av-cel ' + (r === 0 && c === 2 ? "estrela" : "") + ' ' + (r === 2 && c === 0 ? "risco" : "") + '"><h4>' + BOX[r][c] + '</h4>' + ins.map(x => '<button type="button" class="av-pc ' + (x.email === sel ? "on" : "") + '" data-av-chip="' + esc(x.email) + '">' + esc(x.nome) + ' · ' + num(final(x, m)) + '</button>').join("") + '</div>';
    }
  }
  h += '<div></div>' + ["Baixo<br>abaixo de 2,5", "Médio<br>2,5 a 3,2", "Alto<br>3,25 ou mais"].map(x => '<div class="av-xl">' + x + '</div>').join("");
  const fora = pessoas.filter(x => !dentro.includes(x));
  return '<div class="av-nine">' + h + '</div><div class="av-eixo"><span>↑ Potencial</span><span>Desempenho →</span></div>'
    + (fora.length ? '<p class="av-nota" style="margin-top:10px">Fora da matriz até a avaliação do líder: ' + fora.map(x => esc(x.nome)).join(", ") + '.</p>' : '');
}

/* ---------- PDI ---------- */
function pdiHtml(p, o){
  o = o || {}; const l = p.pdi || [], dn = l.filter(x => x.status === "Concluído").length, pc = l.length ? Math.round(dn / l.length * 100) : 0, h0 = hoje();
  return '<div class="av-prog"><span class="av-tr"><i style="width:' + pc + '%"></i></span><b>' + dn + ' de ' + l.length + ' concluída' + (l.length === 1 ? '' : 's') + '</b></div>'
    + (l.length ? '<div class="av-pdi">' + l.map(x => '<div class="av-acao"><b>' + esc(x.acao) + '</b>' + (x.como ? '<span class="c">' + esc(x.como) + '</span>' : '')
      + '<span class="m"><span>Prazo ' + dBr(x.prazo) + (x.prazo && x.prazo < h0 && x.status !== "Concluído" ? ' · <span class="av-atr">atrasada</span>' : '') + '</span><span>Responsável: ' + esc(x.responsavel) + '</span></span>'
      + '<span class="lado">' + (o.editar || o.status ? '<select data-av-pdi-st="' + esc(x.id) + '" aria-label="Situação">' + STS.map(s => '<option' + (x.status === s ? " selected" : "") + '>' + s + '</option>').join("") + '</select>' : '<span class="av-chip ' + (x.status === "Concluído" ? "ok" : x.status === "Em andamento" ? "esp" : "neu") + '">' + esc(x.status) + '</span>')
      + (o.editar ? '<button type="button" class="x" data-av-pdi-del="' + esc(x.id) + '" aria-label="Remover ação">×</button>' : '') + '</span></div>').join("") + '</div>' : '<p class="av-nota">Nenhuma ação ainda.</p>')
    + (o.editar ? '<h3 style="margin:18px 0 0;font-size:15px">Nova ação</h3><div class="av-nova"><label>O que fazer<input type="text" id="av-n-acao" maxlength="200"></label><label>Como fazer<input type="text" id="av-n-como" maxlength="300"></label><label>Prazo<input type="date" id="av-n-prazo"></label><label>Responsável<select id="av-n-resp">' + RESP.map(r => '<option>' + r + '</option>').join("") + '</select></label><button type="button" class="btn primary" data-av-pdi-add>Adicionar ação</button></div><p class="av-err" id="av-n-err" style="margin-top:6px"></p>' : '');
}
function pdiContexto(p){
  const src = p.gest && p.gest.abertas ? p.gest : p.auto && p.auto.abertas ? p.auto : null; if(!src) return "";
  return '<div class="av-ctx"><div><span class="av-nota">Comece a fazer (' + (src === p.gest ? "líder" : "colaborador") + ')</span><p>' + esc(src.abertas.come || "—") + '</p></div><div><span class="av-nota">Pare de fazer (' + (src === p.gest ? "líder" : "colaborador") + ')</span><p>' + esc(src.abertas.pare || "—") + '</p></div></div>';
}
/* F.pdi = {ciclo, email, salvar(obj), excluir(id), depois()} */
document.addEventListener("click", async e => {
  const c = F.pdi; if(!c) return;
  const add = e.target.closest("[data-av-pdi-add]"), del = e.target.closest("[data-av-pdi-del]");
  if(add){
    const g = id => document.getElementById(id), acao = g("av-n-acao").value.trim(), prazo = g("av-n-prazo").value;
    if(!acao || !prazo){ g("av-n-err").textContent = "Preencha pelo menos “O que fazer” e o prazo."; return; }
    add.disabled = true;
    try{ await c.salvar({ciclo_id: c.ciclo.id, pessoa: c.email, acao, como: g("av-n-como").value.trim(), prazo, responsavel: g("av-n-resp").value, status: "A fazer"}); aviso("Ação adicionada ao PDI."); await c.depois(); }
    catch(er){ add.disabled = false; g("av-n-err").textContent = er.message || String(er); }
  } else if(del){
    if(!confirm("Remover esta ação do PDI?")) return;
    try{ await c.excluir(del.dataset.avPdiDel); await c.depois(); }catch(er){ aviso(er.message || String(er)); }
  }
});
document.addEventListener("change", async e => {
  const c = F.pdi, s = e.target.closest && e.target.closest("[data-av-pdi-st]"); if(!c || !s) return;
  const x = (c.lista() || []).find(y => y.id === s.dataset.avPdiSt); if(!x) return;
  try{ await c.salvar(Object.assign({}, x, {status: s.value})); x.status = s.value; aviso("Situação atualizada."); await c.depois(); }catch(er){ aviso(er.message || String(er)); }
});

/* ---------- tela do colaborador (Minha avaliação) ----------
   o = {el, itens:[{ciclo, pessoa}], sel: id do ciclo, api, aoTrocar(id)} */
function telaMinha(o){
  F.ctl = null; F.pdi = null;
  const el = o.el;
  if(!o.itens.length){ el.innerHTML = '<div class="av-lock">Você ainda não tem avaliação de desempenho. Quando o Departamento Pessoal abrir um ciclo, ele aparece aqui e você recebe um aviso.</div>'; return; }
  const it = o.itens.find(x => x.ciclo.id === o.sel) || o.itens[0], c = it.ciclo, p = it.pessoa, lib = !!p.liberado_em;
  o.sel = c.id;
  const ctl = o._ctl && o._ctl.ciclo.id === c.id ? o._ctl : (o._ctl = {ciclo: c, email: p.email, tipo: "auto", erros: null, d: rascunho(c, p.email, "auto", p.auto)});
  ctl.render = () => telaMinha(o);
  ctl.salvar = async env => { const np = await o.api.salvar(c.id, p.email, "auto", ctl.d, env); if(np) it.pessoa = np; if(env){ ctl.d = rascunho(c, p.email, "auto", it.pessoa.auto); } telaMinha(o); if(env) scrollTo({top: 0, behavior: "smooth"}); };
  ctl.reabrir = async () => {};
  if(p.auto_enviado && p.auto) ctl.d = rascunho(c, p.email, "auto", p.auto);
  F.ctl = ctl;
  const fechado = c.situacao !== "aberto";
  const ro = p.auto_enviado || fechado;
  const passos = [["Sua autoavaliação", "até " + dBr(c.fim_auto), p.auto_enviado ? "feita" : "agora"], ["Avaliação do líder", "feita por " + esc(lideresTxt(p)), p.gest_enviado ? "feita" : p.auto_enviado ? "agora" : ""], ["Devolutiva e PDI", "conversa com " + esc(lideresTxt(p)) + " até " + dBr(c.fim_devolutiva), lib ? "feita" : ""]];
  const topo = p.auto_enviado ? '<div class="av-topo"><span>Autoavaliação enviada em ' + dBr(p.auto_em) + '.</span><span style="font-weight:600">Precisa corrigir algo? Fale com o Departamento Pessoal.</span></div>'
    : fechado ? '<div class="av-topo"><span>Este ciclo está ' + esc((SIT[c.situacao] || "").toLowerCase()) + '. Não dá mais para responder.</span></div>'
    : '<p style="margin:0"><b>' + esc(p.nome) + ', avalie o seu próprio desempenho neste ciclo.</b> ' + esc(lideresTxt(p)) + ' responde às mesmas perguntas sobre você.</p>';
  el.innerHTML = (o.itens.length > 1 ? '<div class="av-sel"><label for="av-ciclo"><b>Ciclo</b></label><select id="av-ciclo" data-av-ciclo>' + o.itens.map(x => '<option value="' + esc(x.ciclo.id) + '"' + (x.ciclo.id === c.id ? " selected" : "") + '>' + esc(x.ciclo.nome) + ' · ' + esc(SIT[x.ciclo.situacao] || "") + '</option>').join("") + '</select></div>' : '')
    + '<section class="av-hero"><span class="k">Avaliação de desempenho · ' + esc(c.nome) + '</span><h1>Olá, ' + prim(p.nome) + '</h1>'
    + '<p>Esta é a sua autoavaliação. Responda pensando em fatos deste ciclo. ' + esc(lideresTxt(p)) + ' responde às mesmas perguntas sobre você, e as duas visões são comparadas na conversa de devolutiva.</p>'
    + '<div class="meta"><span>' + esc(p.nome) + '</span>' + (p.cargo ? '<span>' + esc(p.cargo) + '</span>' : '') + (p.setor ? '<span>' + esc(P.nomeSetor(p.setor) || p.setor) + '</span>' : '') + '<span>Líder: ' + esc(lideresTxt(p)) + '</span></div></section>'
    + (!(p.lideres || []).length ? '<div class="av-lock" style="border-style:solid">O seu setor ainda não tem supervisor definido. A sua autoavaliação vale normalmente; a avaliação do líder começa quando o supervisor for definido em Configurações gerais.</div>' : '')
    + '<div class="av-passos">' + passos.map(s => '<div class="av-passo ' + s[2] + '"><b>' + s[0] + '</b><span>' + (s[2] === "feita" ? "Concluída" : s[1]) + '</span></div>').join("") + '</div>'
    + '<div class="av-card">' + formHtml({ciclo: c, tipo: "auto", d: ctl.d, ro, erros: ctl.erros, topo}) + '</div>'
    + '<h2 class="av-sec">Seu resultado</h2>' + (lib ? '<div class="av-card">' + compHtml(p, c.modelo, {nomeAuto: "Você", nomeGest: "Líder"}) + '</div>' : '<div class="av-lock">Seu resultado aparece aqui depois da conversa de devolutiva com ' + esc(lideresTxt(p)) + '.</div>')
    + '<h2 class="av-sec">Seu PDI</h2>' + (lib && (p.pdi || []).length ? '<div class="av-card"><p class="av-nota">Atualize a situação de cada ação conforme for avançando.</p>' + pdiHtml(p, {status: c.situacao !== "encerrado"}) + '</div>' : '<div class="av-lock">Seu plano de desenvolvimento é montado com ' + esc(lideresTxt(p)) + ' na devolutiva.</div>');
  if(lib) F.pdi = {ciclo: c, email: p.email, lista: () => it.pessoa.pdi, salvar: x => o.api.pdiSalvar(x), excluir: () => {}, depois: async () => { if(o.api.recarregar) await o.api.recarregar(); else telaMinha(o); }};
  const s = el.querySelector("[data-av-ciclo]"); if(s) s.onchange = () => { o.sel = s.value; o._ctl = null; if(o.aoTrocar) o.aoTrocar(s.value); telaMinha(o); };
}

/* ---------- tela do líder (Avaliar a equipe) ----------
   o = {el, itens:[{ciclo, pessoas}], sel: {ciclo, email}, lider: nome, api, href(email) → link da pessoa, hrefLista} */
function telaLider(o){
  F.ctl = null; F.pdi = null;
  const el = o.el;
  if(!o.itens.length){ el.innerHTML = '<div class="av-lock">Ninguém da sua equipe está num ciclo de avaliação aberto.</div>'; return; }
  const it = o.itens.find(x => x.ciclo.id === (o.sel && o.sel.ciclo)) || o.itens[0], c = it.ciclo, T = it.pessoas || [];
  const p = o.sel && o.sel.email ? T.find(x => x.email === o.sel.email) : null;
  const dn = T.filter(x => x.gest_enviado).length;
  const seletor = o.itens.length > 1 ? '<div class="av-sel"><label for="av-ciclo-l"><b>Ciclo</b></label><select id="av-ciclo-l" data-av-ciclo>' + o.itens.map(x => '<option value="' + esc(x.ciclo.id) + '"' + (x.ciclo.id === c.id ? " selected" : "") + '>' + esc(x.ciclo.nome) + '</option>').join("") + '</select></div>' : '';
  const cartoes = '<div class="av-equipe">' + T.map(x => '<a class="av-tm ' + (p && x.email === p.email ? "on" : "") + '" href="' + esc(o.href(x.email, c.id)) + '"><b>' + esc(x.nome) + '</b><small>' + esc(x.cargo || P.nomeSetor(x.setor) || "") + '</small>' + (x.gest_enviado ? '<span class="av-chip ok">Avaliação enviada</span>' : '<span class="av-chip pend">A avaliar</span>') + (x.auto_enviado ? '<small>Autoavaliação enviada</small>' : '<small>Autoavaliação pendente</small>') + '</a>').join("") + '</div>';
  const hero = '<section class="av-hero"><span class="k">Avaliação de desempenho · ' + esc(c.nome) + '</span><h1>Olá, ' + prim(o.lider) + '</h1>'
    + '<p>Avalie cada pessoa da sua equipe até ' + dBr(c.fim_gestor) + '. A autoavaliação de cada um só aparece depois que você enviar a sua avaliação, para não influenciar as notas.</p>'
    + '<div class="meta"><span>' + dn + ' de ' + T.length + ' avaliações enviadas</span><span>Equipe: ' + T.length + ' pessoa' + (T.length === 1 ? '' : 's') + '</span></div></section>';
  const seta = s => { const x = el.querySelector("[data-av-ciclo]"); if(x) x.onchange = () => { o.sel = {ciclo: x.value}; o._ctl = null; telaLider(o); }; return s; };
  if(!p){ el.innerHTML = seletor + hero + '<h2 class="av-sec" style="margin-top:6px">Sua equipe</h2>' + cartoes; seta(); return; }
  const lib = !!p.liberado_em, fechado = c.situacao !== "aberto", ro = p.gest_enviado || fechado;
  const ctl = o._ctl && o._ctl.ciclo.id === c.id && o._ctl.email === p.email ? o._ctl : (o._ctl = {ciclo: c, email: p.email, tipo: "gestor", erros: null, d: rascunho(c, p.email, "gestor", p.gest, p.pot)});
  if(p.gest_enviado && p.gest) ctl.d = rascunho(c, p.email, "gestor", p.gest, p.pot);
  ctl.render = () => telaLider(o);
  const troca = np => { if(np){ const i = T.findIndex(x => x.email === p.email); if(i >= 0) T[i] = np; } };
  ctl.salvar = async env => { const np = await o.api.salvar(c.id, p.email, "gestor", ctl.d, env); troca(np); if(env) o._ctl = null; telaLider(o); };
  ctl.reabrir = async () => { await o.api.reabrir(c.id, p.email, "gestor"); if(o.api.recarregar) await o.api.recarregar(); else { p.gest_enviado = false; if(p.gest) p.gest.enviado_em = null; o._ctl = null; telaLider(o); } };
  F.ctl = ctl;
  const topo = p.gest_enviado ? '<div class="av-topo"><span>Avaliação enviada em ' + dBr(p.gest_em) + '.</span>' + (!lib && !fechado ? '<button type="button" class="btn" data-av-acao="reabrir">Reabrir para edição</button>' : '<span style="font-weight:600">Para corrigir, fale com o Departamento Pessoal.</span>') + '</div>'
    : fechado ? '<div class="av-topo"><span>Este ciclo está ' + esc((SIT[c.situacao] || "").toLowerCase()) + '.</span></div>'
    : '<p style="margin:0"><b>' + esc(prim(o.lider)) + ', avalie ' + esc(p.nome) + '.</b> A autoavaliação fica oculta até o envio, para não influenciar as notas.</p>';
  el.innerHTML = seletor + hero + cartoes
    + '<div class="av-card"><h2>' + esc(p.nome) + '</h2><p class="av-nota">' + esc([p.cargo, P.nomeSetor(p.setor)].filter(Boolean).join(" · ")) + '</p>' + formHtml({ciclo: c, tipo: "gestor", d: ctl.d, ro, erros: ctl.erros, topo}) + '</div>'
    + (p.gest_enviado ? '<h2 class="av-sec">Comparativo de ' + prim(p.nome) + '</h2>' + (p.auto_enviado && p.auto ? '<div class="av-card">' + compHtml(p, c.modelo, {completo: true, nomeAuto: "Colaborador"}) + '</div>' : '<div class="av-lock">' + prim(p.nome) + ' ainda não enviou a autoavaliação.</div>')
      + '<h2 class="av-sec">PDI de ' + prim(p.nome) + '</h2><div class="av-card"><p class="av-nota">Monte o plano na conversa de devolutiva. ' + prim(p.nome) + ' vê o PDI depois que o Departamento Pessoal liberar a devolutiva' + (lib ? ' (já liberada)' : '') + '.</p>' + pdiContexto(p) + pdiHtml(p, {editar: c.situacao !== "encerrado"}) + '</div>' : '');
  F.pdi = {ciclo: c, email: p.email, lista: () => p.pdi, salvar: x => o.api.pdiSalvar(x), excluir: id => o.api.pdiExcluir(id), depois: async () => { if(o.api.recarregar) await o.api.recarregar(); else telaLider(o); }};
  seta();
}

window.AV = {ESCALA, POT, BOX, STS, RESP, SIT, num, dBr, hoje, media, final, banda, status, chip, fases, faseAtual, fasesHtml, validar, formHtml, rascunho, compHtml, nineBox, pdiHtml, pdiContexto, telaMinha, telaLider, aviso, F, lideresTxt};
})();
