/* ---------- Moodle › Inconsistências (CORA × Moodle) ----------
   Cruza as matrículas do CORA (só produtos que acontecem no Moodle) com o espelho do Moodle e lista o que precisa de análise.
   A lista é refeita pela função inc_atualizar (todo hora pelo pg_cron e depois do fluxo n8n 9Cu389eplyLuEDBG, que lê os prazos de acesso
   de cada aluno no Moodle às 6h40). As correções viram pedidos ao Moodle (moodle_pedidos) pela função inc_corrigir.
   Wainer Play, Formação em Raciocínio Clínico e a turma Hotmart da Formação em TCC acontecem na Hotmart e ficam fora (inc_fora_moodle).
   Ver: educacional.moodle. Corrigir: educacional.moodle_editar. */
const INC = {itens: null, analis: null, corr: null, ped: {}, fora: null, sync: null, tipo: "sem_acesso", q: "", curso: "", sel: new Set(), ver: "abertos", sub: ""};
const INC_TIPOS = [
  ["sem_acesso", "Matrícula sem acesso ao Moodle", "Matrícula ativa no CORA e a pessoa não está em nenhum curso do produto no Moodle (ou nem tem usuário)."],
  ["vencido_indevido", "Prazo vencido no Moodle", "A matrícula está ativa no CORA, mas no Moodle a inscrição está suspensa ou com o prazo já vencido."],
  ["sem_prazo", "Acesso infinito", "O CORA tem data de fim do acesso, mas no Moodle a inscrição não tem data de fim."],
  ["acesso_indevido", "Acesso liberado sem matrícula válida", "Matrícula cancelada, trancada, transferida ou com o prazo vencido no CORA, e o Moodle continua liberando o curso."],
  ["sem_matricula", "No Moodle sem matrícula", "Aluno ativo num curso de produto do Moodle sem nenhuma matrícula do CORA que dê esse acesso."],
  ["sem_mapeamento", "Produto sem curso no Mapeamento", "Há matrículas ativas e o Mapeamento não diz em que curso ou coorte do Moodle elas entram."]];
const incTipo = id => INC_TIPOS.find(t => t[0] === id) || [id, id, ""];
const incChave = x => x.tipo + "|" + x.chave;
const incCursoNome = id => { const c = mdCurso(id); return c ? c.nome : "Curso " + id; };
const incTurma = x => { try { const t = turmaNome(x.id_turma); return t && t !== x.id_turma ? t : "turma " + x.id_turma; } catch(e){ return "turma " + x.id_turma; } };
const incCoorteNome = id => { const c = mdCoorte(id); return c ? c.nome : "Coorte " + id; };

async function incCarregar(){
  const ler = async (t, sel, ord) => { let out = [], de = 0; for(;;){ let q = sb.from(t).select(sel || "*"); if(ord) q = q.order(ord, {ascending: false}); const {data, error} = await q.range(de, de + 999); if(error) throw error; out = out.concat(data); if(data.length < 1000 || out.length >= 6000) break; de += 1000; } return out; };
  const [it, an, co, fo] = await Promise.all([ler("inc_itens"), ler("inc_analisados"), ler("inc_correcoes", "*", "em"), ler("inc_fora_moodle")]);
  INC.itens = it; INC.fora = fo;
  INC.analis = {}; an.forEach(a => INC.analis[a.tipo + "|" + a.chave] = a);
  INC.corr = {}; co.forEach(c => { const k = c.tipo + "|" + c.chave; if(!INC.corr[k]) INC.corr[k] = c; });
  const ids = [...new Set(co.map(c => c.pedido_id).filter(Boolean))].slice(0, 600);
  INC.ped = {};
  for(let i = 0; i < ids.length; i += 200){ const {data, error} = await sb.from("moodle_pedidos").select("id,status,erro").in("id", ids.slice(i, i + 200)); if(error) throw error; (data || []).forEach(p => INC.ped[p.id] = p); }
}

TELAS["moodle-inconsistencias"] = async m => {
  await mdCarregar();
  await incCarregar();
  const s = k => (MD.sync || []).find(x => x.parte === k) || {};
  const abertos = t => INC.itens.filter(x => x.tipo === t && !INC.analis[incChave(x)]);
  const nAnal = INC.itens.filter(x => INC.analis[incChave(x)]).length;
  m.innerHTML += '<div class="mp-intro">Cruza as matrículas do CORA com o Moodle e mostra o que precisa de análise. A conferência roda de hora em hora; os prazos de acesso de cada aluno são lidos no Moodle todo dia às 6h40.'
    + ' Ficam de fora os produtos que não acontecem no Moodle: ' + (INC.fora || []).map(f => '<b>' + esc(f.motivo || f.id_curso) + '</b>').join("; ") + '.'
    + ' As correções feitas aqui viram pedidos ao Moodle e saem em até 1 minuto.</div>'
    + '<div class="inc-topo"><small class="hint">Conferido ' + esc(s("inconsistencias").rodou_em ? mdData(s("inconsistencias").rodou_em) : "ainda não") + ' · prazos lidos ' + esc(s("acessos").rodou_em ? mdData(s("acessos").rodou_em) : "ainda não") + '</small>'
    + '<button class="btn" type="button" data-inc-conferir="1">Conferir agora</button></div>'
    + '<div class="inc-tipos" role="tablist">' + INC_TIPOS.map(t => { const n = abertos(t[0]).length;
      return '<button type="button" class="inc-tipo' + (n ? '' : ' ok') + '" data-inc-tipo="' + t[0] + '" aria-pressed="' + (INC.tipo === t[0] && INC.ver === "abertos") + '"><b>' + num(n) + '</b><span>' + esc(t[1]) + '</span></button>'; }).join("")
    + '<button type="button" class="inc-tipo ok" data-inc-tipo="analisados" aria-pressed="' + (INC.ver === "analisados") + '"><b>' + num(nAnal) + '</b><span>Analisados</span></button></div>'
    + '<div id="inc-corpo"></div>';
  incPintar();
};

// grupos dentro de cada tipo: [id, rótulo, teste]
const incSug = x => Array.isArray(x.sugestoes) ? x.sugestoes : [];
const incSugAcesso = x => incSug(x).find(s => s.tem_acesso);
const incSugMat = x => incSug(x).find(s => s.tem_matricula);
function incSubs(tipo){
  if(tipo === "acesso_indevido") return [
    ["Cancelada", "Cancelada", x => x.status_cora === "Cancelada"],
    ["Trancada", "Trancada", x => x.status_cora === "Trancada"],
    ["Transferida", "Transferida", x => x.status_cora === "Transferida"],
    ["Concluída", "Concluída com o prazo vencido", x => x.status_cora === "Concluída"],
    ["Ativa", "Ativa com o prazo vencido", x => x.status_cora === "Ativa"]];
  if(tipo === "sem_acesso" || tipo === "vencido_indevido") return [
    ["outro_acesso", "Tem acesso com outro e-mail", x => !!incSugAcesso(x)],
    ["outro_usuario", "Outro usuário encontrado, sem acesso", x => incSug(x).length && !incSugAcesso(x)],
    ["nada", "Nenhum outro usuário encontrado", x => !incSug(x).length]];
  if(tipo === "sem_matricula") return [
    ["aluno_mat", "É aluno do CORA com matrícula, em outro usuário", x => !!incSugMat(x)],
    ["aluno_sem", "Achamos o aluno no CORA, sem matrícula deste produto", x => incSug(x).length && !incSugMat(x)],
    ["nada", "Não encontrado no CORA", x => !incSug(x).length]];
  return [];
}
function incBase(){
  return INC.itens.filter(x => INC.ver === "analisados" ? !!INC.analis[incChave(x)] : (x.tipo === INC.tipo && !INC.analis[incChave(x)]))
    .filter(x => !INC.curso || x.id_curso === INC.curso);
}
function incLista(){
  const q = norm(INC.q);
  const sub = INC.ver === "analisados" ? null : incSubs(INC.tipo).find(s => s[0] === INC.sub);
  return incBase().filter(x => !sub || sub[2](x))
    .filter(x => !q || norm([x.nome, x.email, x.id_aluno, x.id_matricula, x.curso_nome, x.id_curso, x.id_turma].join(" ")).includes(q))
    .sort((a, b) => String(a.curso_nome || a.nome || "").localeCompare(String(b.curso_nome || b.nome || ""), "pt-BR") || String(a.nome || "").localeCompare(String(b.nome || ""), "pt-BR"));
}

function incCorrHtml(x){
  const c = INC.corr[incChave(x)]; if(!c) return '';
  const p = c.pedido_id ? INC.ped[c.pedido_id] : null, s = p ? (ST_PED[p.status] || ["", p.status]) : null;
  return '<div class="inc-corr"><small>' + esc(c.resumo || c.acao) + ' · ' + esc((c.por || "").split("@")[0]) + ' ' + esc(mdData(c.em)) + '</small>'
    + (s ? ' <span class="pill ' + s[0] + '"' + (p.erro ? ' title="' + esc(p.erro) + '"' : '') + '>' + esc(s[1]) + '</span>' : '') + '</div>';
}

// ações de cada linha: [rótulo, ação, principal?]
function incAcoes(x){
  const a = [];
  const sa = (x.tipo === "sem_acesso" || x.tipo === "vencido_indevido") && incSugAcesso(x);
  if(sa) a.push(["Ligar ao usuário com acesso (" + sa.email + ")", "ligar_sug:" + sa.usuario_id, 1]);
  const sm = x.tipo === "sem_matricula" && incSugMat(x);
  if(sm) a.push(["Ligar ao aluno " + (sm.nome || sm.id_aluno), "ligar_aluno:" + sm.id_aluno, 1]);
  if(x.tipo === "sem_acesso"){
    if(sa){}
    else if(!x.usuario_id) a.push(["Ligar a um usuário do Moodle", "ligar", 1]);
    else if((x.coortes || []).length) (x.coortes || []).forEach((co, i) => a.push(["Incluir na coorte " + incCoorteNome(co), "coorte:" + co, i === 0]));
    else a.push(["Inscrever nos cursos" + (x.fim_cora ? " até " + mdDia(x.fim_cora) : ""), "inscrever", 1]);
  } else if(x.tipo === "vencido_indevido") a.push(["Liberar " + (x.fim_cora ? "até " + mdDia(x.fim_cora) : "sem data de fim"), "prazo", !sa]);
  else if(x.tipo === "sem_prazo") a.push(["Colocar o fim em " + mdDia(x.fim_cora), "prazo", 1]);
  else if(x.tipo === "acesso_indevido" || x.tipo === "sem_matricula"){
    a.push(["Encerrar o acesso", "encerrar", !sm]);
    if(x.tipo === "acesso_indevido" && (x.coortes || []).length) a.push(["Tirar das coortes do produto", "tirar_coorte", 0]);
  } else if(x.tipo === "sem_mapeamento"){
    a.push(["Mapear em Produtos × Moodle", "mapear", 1]);
    a.push(["Não usa o Moodle", "fora", 0]);
  }
  return a;
}

function incPintar(){
  const box = $("inc-corpo"); if(!box) return;
  const pode = mdPode(), l = incLista(), t = incTipo(INC.tipo), anal = INC.ver === "analisados";
  const cursos = [...new Map(INC.itens.filter(x => x.id_curso && (anal ? INC.analis[incChave(x)] : x.tipo === INC.tipo)).map(x => [x.id_curso, x.curso_nome || x.id_curso])).entries()].sort((a, b) => String(a[1]).localeCompare(String(b[1]), "pt-BR"));
  INC.sel = new Set([...INC.sel].filter(k => l.some(x => incChave(x) === k)));
  const n = INC.sel.size, porPessoa = INC.tipo !== "sem_mapeamento" || anal;
  let h = '<p class="hint inc-desc">' + esc(anal ? "Itens que alguém analisou e decidiu deixar como estão. Voltam para a lista se a análise for desfeita." : t[2]) + '</p>'
    + '<div class="bar"><input type="search" data-inc-q="1" placeholder="Buscar nome, e-mail, matrícula ou curso" value="' + esc(INC.q) + '">'
    + (cursos.length > 1 ? '<select class="sel" data-inc-curso="1"><option value="">Todos os produtos</option>' + cursos.map(([id, nm]) => '<option value="' + esc(id) + '"' + (INC.curso === id ? ' selected' : '') + '>' + esc(nm) + '</option>').join("") + '</select>' : '')
    + '<span class="hint">' + num(l.length) + ' ' + (l.length === 1 ? "item" : "itens") + '</span></div>';
  const subs = anal ? [] : incSubs(INC.tipo), base = subs.length ? incBase() : [];
  if(subs.length) h += '<div class="inc-subs">' + [["", "Todos", () => true]].concat(subs).map(s => { const k = base.filter(s[2]).length;
    return (s[0] && !k) ? '' : '<button type="button" class="chip' + (INC.sub === s[0] ? ' on' : '') + '" data-inc-sub="' + esc(s[0]) + '" aria-pressed="' + (INC.sub === s[0]) + '">' + esc(s[1]) + ' <b>' + num(k) + '</b></button>'; }).join("") + '</div>';
  if(pode && l.length && !anal) h += '<div class="eng-barra"><label class="eng-chk"><input type="checkbox" data-inc-todos="1"' + (n && n === l.length ? ' checked' : '') + '> Marcar todos (' + num(l.length) + ')</label>'
    + (INC.tipo !== "sem_mapeamento" ? '<button class="btn primary" type="button" data-inc-lote="principal"' + (n ? '' : ' disabled') + '>' + esc(incLoteRotulo()) + (n ? ' (' + n + ')' : '') + '</button>' : '')
    + '<button class="btn" type="button" data-inc-lote="analisado"' + (n ? '' : ' disabled') + '>Marcar como analisado' + (n ? ' (' + n + ')' : '') + '</button></div>';
  if(!pode) h += '<p class="hint">Seu grupo só vê o painel. Para corrigir, peça a permissão “Criar e alterar no Moodle” em Configurações gerais.</p>';
  if(!l.length){ box.innerHTML = h + '<div class="vazio-grande"><b>' + (anal ? "Nada analisado ainda" : "Nada aqui") + '</b><span>' + (anal ? "" : "Nenhuma inconsistência deste tipo na última conferência.") + '</span></div>'; return; }
  const cols = [];
  if(pode && !anal) cols.push(["", x => '<input type="checkbox" data-inc-sel="' + esc(incChave(x)) + '"' + (INC.sel.has(incChave(x)) ? ' checked' : '') + ' aria-label="Marcar">']);
  if(anal) cols.push(["Tipo", x => esc(incTipo(x.tipo)[1])]);
  if(porPessoa) cols.push(["Aluno", x => (x.id_aluno ? '<a href="#aluno/' + encodeURIComponent(x.id_aluno) + '"><b>' + esc(x.nome || x.id_aluno) + '</b></a>' : '<b>' + esc(x.nome || "—") + '</b>')
    + '<br><small class="hint">' + esc(x.email || "") + (x.usuario_id ? ' · Moodle ' + x.usuario_id : '') + '</small>']);
  cols.push(["Produto no CORA", x => x.id_curso ? esc(x.curso_nome || x.id_curso) + (x.id_turma ? '<br><small class="hint">' + esc(incTurma(x)) + '</small>' : '') : '<span class="hint">—</span>']);
  if(porPessoa) cols.push(["No CORA", x => x.status_cora ? esc(x.status_cora) + '<br><small class="hint">' + (x.fim_cora ? "acesso até " + esc(mdDia(x.fim_cora)) : "sem data de fim") + '</small>' : '<span class="hint">—</span>']);
  else cols.push(["Matrículas", x => num(x.qtd), 1]);
  cols.push(["O que está errado", x => esc(x.detalhe || "") + ((x.cursos || []).length ? '<br><small class="hint">' + x.cursos.slice(0, 4).map(c => esc(incCursoNome(c))).join(" · ") + (x.cursos.length > 4 ? ' e mais ' + (x.cursos.length - 4) : '') + '</small>' : '') + incSugHtml(x) + incCorrHtml(x)]);
  cols.push(["", x => { const an = INC.analis[incChave(x)];
    if(an) return '<small class="hint">' + esc(an.motivo) + ' · ' + esc((an.por || "").split("@")[0]) + '</small>' + (pode ? '<br><button class="lnk" type="button" data-inc-acao="reabrir" data-inc-k="' + esc(incChave(x)) + '">Voltar para a lista</button>' : '');
    if(!pode) return '';
    return '<div class="inc-acoes">' + incAcoes(x).map(([r, ac, pr]) => '<button class="btn sm' + (pr ? ' primary' : '') + '" type="button" data-inc-acao="' + esc(ac) + '" data-inc-k="' + esc(incChave(x)) + '">' + esc(r) + '</button>').join("")
      + '<button class="lnk" type="button" data-inc-acao="analisado" data-inc-k="' + esc(incChave(x)) + '">Analisado</button></div>'; }]);
  box.innerHTML = h + tabelaHtml(cols, l.slice(0, 500)) + (l.length > 500 ? '<p class="hint">Mostrando 500 de ' + num(l.length) + '. Use a busca ou o filtro de produto.</p>' : '');
}

function incSugHtml(x){
  const l = incSug(x); if(!l.length) return '';
  const moodle = x.tipo !== "sem_matricula";
  return '<div class="inc-sug"><small><b>' + (moodle ? "Possível outro usuário no Moodle" : "Possível aluno do CORA") + ':</b></small>' + l.slice(0, 3).map(s =>
    '<div><small>' + esc(s.nome || "") + ' · ' + esc(s.email || "") + ' <span class="hint">(' + esc(s.motivo || "") + ')</span> '
    + (moodle ? (s.tem_acesso ? '<span class="pill ok">tem acesso aos cursos</span>' : '<span class="pill">sem acesso aos cursos</span>')
              : (s.matricula ? '<span class="pill ok">matrícula ' + esc(s.matricula) + '</span>' : '<span class="pill">sem matrícula deste produto</span>'))
    + (mdPode() ? ' <button class="lnk" type="button" data-inc-acao="' + (moodle ? 'ligar_sug:' + s.usuario_id : 'ligar_aluno:' + esc(s.id_aluno)) + '" data-inc-k="' + esc(incChave(x)) + '">Ligar</button>' : '')
    + (!moodle && s.id_aluno ? ' <a class="lnk" href="#aluno/' + encodeURIComponent(s.id_aluno) + '">Ver aluno</a>' : '')
    + '</small></div>').join("") + '</div>';
}
function incLoteRotulo(){
  if(INC.sub === "outro_acesso") return "Ligar ao usuário com acesso";
  if(INC.sub === "aluno_mat") return "Ligar ao aluno do CORA";
  return {sem_acesso: "Liberar o acesso", vencido_indevido: "Liberar como no CORA", sem_prazo: "Colocar o fim como no CORA", acesso_indevido: "Encerrar o acesso", sem_matricula: "Encerrar o acesso"}[INC.tipo] || "Corrigir";
}

// monta o pedido de correção de um item; ac = ação da linha (ou "principal" no lote)
function incPedido(x, ac){
  const base = {tipo: x.tipo, chave: x.chave, usuario_id: x.usuario_id};
  if(ac === "principal"){ const liga = INC.sub === "outro_acesso" || INC.sub === "aluno_mat";
    ac = (incAcoes(x).find(a => a[2] && (liga ? /^ligar_/.test(a[1]) : !/^ligar_/.test(a[1]))) || [])[1]; }
  if(!ac || ac === "ligar" || ac === "mapear") return null;
  if(ac.startsWith("ligar_sug:")) return Object.assign(base, {acao: "ligar_usuario", id_aluno: x.id_aluno, usuario_id: +ac.split(":")[1]});
  if(ac.startsWith("ligar_aluno:")) return Object.assign(base, {acao: "ligar_usuario", id_aluno: ac.slice(12), usuario_id: x.usuario_id});
  if(ac.startsWith("coorte:")) return Object.assign(base, {acao: "coorte", coorte_id: +ac.split(":")[1], email: x.email});
  if(ac === "inscrever") return Object.assign(base, {acao: "prazo", cursos: x.cursos, fim: x.fim_cora, incluir_manual: true});
  if(ac === "prazo") return Object.assign(base, {acao: "prazo", cursos: x.cursos, fim: x.fim_cora});
  if(ac === "encerrar") return Object.assign(base, {acao: "encerrar", cursos: x.cursos});
  if(ac === "tirar_coorte") return Object.assign(base, {acao: "tirar_coorte", coortes: x.coortes});
  if(ac === "fora") return Object.assign(base, {acao: "fora_moodle", id_curso: x.id_curso, id_turma: x.id_turma || ""});
  return Object.assign(base, {acao: ac});
}

async function incEnviar(lista, ok){
  const {data, error} = await sb.rpc("inc_corrigir", {p: {lista}}); if(error) return toastPd(error.message);
  toastPd(ok || (num(data.feitas) + " correção(ões) registrada(s)" + ((data.pedidos || []).length ? ", " + data.pedidos.length + " pedido(s) ao Moodle na fila." : ".")));
  INC.sel.clear(); MD.ped = null; await mdCarregarPedidos(); render(true);
}

async function incLigar(x){
  const email = prompt("E-mail do usuário no Moodle para ligar a " + (x.nome || "este aluno") + ":", x.email || ""); if(!email) return;
  const {data, error} = await sb.from("moodle_usuarios").select("id,nome,email").ilike("email", email.trim()).limit(2);
  if(error) return toastPd(error.message);
  if(!data || !data.length) return toastPd("Nenhum usuário do Moodle com esse e-mail no espelho. Se a pessoa ainda não tem cadastro, crie no Moodle e sincronize.");
  const u = data[0]; if(!confirm("Ligar o aluno " + (x.nome || x.id_aluno) + " ao usuário " + u.nome + " (" + u.email + ", id " + u.id + ") do Moodle?")) return;
  incEnviar([{acao: "ligar_usuario", tipo: x.tipo, chave: x.chave, id_aluno: x.id_aluno, usuario_id: u.id}], "Aluno ligado ao usuário do Moodle. Ele sai da lista na próxima conferência.");
}

const incAchar = k => INC.itens.find(x => incChave(x) === k);
document.addEventListener("click", async e => {
  const t = e.target; let b;
  if((b = t.closest("[data-inc-sub]"))){ INC.sub = b.dataset.incSub; INC.sel.clear(); incPintar(); return; }
  if((b = t.closest("[data-inc-tipo]"))){ INC.sub = ""; const v = b.dataset.incTipo; if(v === "analisados") INC.ver = "analisados"; else { INC.ver = "abertos"; INC.tipo = v; } INC.sel.clear(); INC.curso = ""; render(true); return; }
  if((b = t.closest("[data-inc-conferir]"))){ b.disabled = true; b.textContent = "Conferindo…"; const {error} = await sb.rpc("inc_atualizar"); if(error){ b.disabled = false; b.textContent = "Conferir agora"; return toastPd(error.message); }
    MD.cursos = null; render(true); return; }
  if((b = t.closest("[data-inc-lote]"))){
    const l = [...INC.sel].map(incAchar).filter(Boolean); if(!l.length) return;
    if(b.dataset.incLote === "analisado"){ const mo = prompt("Marcar " + l.length + " item(ns) como analisado(s). Motivo (fica registrado):", ""); if(!mo) return;
      return incEnviar(l.map(x => ({acao: "analisado", tipo: x.tipo, chave: x.chave, motivo: mo}))); }
    const ped = l.map(x => incPedido(x, "principal")).filter(Boolean), sem = l.length - ped.length;
    if(!ped.length) return toastPd("Nenhum dos itens marcados pode ser corrigido com esta ação em lote. Use o grupo certo ou corrija um a um.");
    if(!confirm(incLoteRotulo() + " de " + ped.length + " item(ns)?" + (sem ? "\n\n" + sem + " item(ns) ficam de fora (sem usuário do Moodle ou com outro usuário encontrado: use o grupo certo)." : "") + "\n\nIsso vira pedido ao Moodle e sai em até 1 minuto.")) return;
    return incEnviar(ped);
  }
  if((b = t.closest("[data-inc-acao]"))){
    const x = incAchar(b.dataset.incK), ac = b.dataset.incAcao; if(!x) return;
    if(ac === "mapear"){ location.hash = "moodle-produtos"; return; }
    if(ac === "ligar") return incLigar(x);
    if(ac === "analisado"){ const mo = prompt("Por que este item fica como está? (fica registrado)", ""); if(!mo) return; return incEnviar([{acao: "analisado", tipo: x.tipo, chave: x.chave, motivo: mo}], "Marcado como analisado."); }
    if(ac === "reabrir") return incEnviar([{acao: "reabrir", tipo: x.tipo, chave: x.chave}], "Voltou para a lista.");
    if(ac === "fora"){ const mo = prompt("Este produto não usa o Moodle (ex.: acontece na Hotmart). Motivo:", "Acontece na Hotmart"); if(!mo) return;
      return incEnviar([Object.assign(incPedido(x, "fora"), {motivo: mo})], "Produto marcado como fora do Moodle. Clique em Conferir agora para refazer a lista."); }
    const p = incPedido(x, ac); if(!p) return;
    if(p.acao === "ligar_usuario"){
      const s = incSug(x).find(s => String(s.usuario_id) === String(p.usuario_id) || String(s.id_aluno) === String(p.id_aluno)) || {};
      const quem = x.tipo === "sem_matricula" ? "o aluno " + (s.nome || p.id_aluno) + " do CORA ao usuário " + (x.email || x.usuario_id) + " do Moodle" : "o aluno " + (x.nome || x.id_aluno) + " ao usuário " + (s.email || p.usuario_id) + " do Moodle";
      if(!confirm("Ligar " + quem + "?\n\nO cadastro do aluno passa a apontar para esse usuário (ID e e-mail do Moodle). Não muda nada no Moodle.")) return;
      return incEnviar([p], "Aluno ligado ao usuário do Moodle. A lista se atualiza na próxima conferência (ou clique em Conferir agora).");
    }
    const txt = b.textContent.trim();
    if(!confirm(txt + (x.nome ? " — " + x.nome : "") + "?\n\nIsso vira pedido ao Moodle e sai em até 1 minuto.")) return;
    return incEnviar([p]);
  }
});
document.addEventListener("change", e => {
  const t = e.target;
  if(t.matches("[data-inc-sel]")){ t.checked ? INC.sel.add(t.dataset.incSel) : INC.sel.delete(t.dataset.incSel); incPintar(); return; }
  if(t.matches("[data-inc-todos]")){ INC.sel = new Set(t.checked ? incLista().map(incChave) : []); incPintar(); return; }
  if(t.matches("[data-inc-curso]")){ INC.curso = t.value; INC.sel.clear(); incPintar(); }
});
document.addEventListener("input", e => {
  const q = e.target.closest("[data-inc-q]"); if(!q) return;
  INC.q = q.value; clearTimeout(incPintar.t); incPintar.t = setTimeout(() => { incPintar(); const n = document.querySelector("[data-inc-q]"); if(n){ n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 200);
});
