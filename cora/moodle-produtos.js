/* ---------- Moodle › Produtos × Moodle ----------
   Um cartão por produto (e por turma, quando há) em venda, com a forma de entrada no Moodle (por coorte ou por curso),
   os cursos/coortes ligados e a conferência de quem cuida do Moodle.
   Lê: RPC moodle_produtos_listar (linhas em venda do Mapeamento + moodle_produto_acesso).
   Grava: RPC moodle_produto_salvar → grava IDMoodle/IDCoortesMoodle direto nas linhas do Mapeamento (cora_integracoes, com histórico).
   Usa os helpers e o espelho de moodle.js (MD, mdCarregar, mdCurso, mdCoorte, mdBarraSync). */
const MP = {lista: null, f: "", cat: "", ed: null, vis: (() => { try{ return localStorage.getItem("mp-vis") || "cards"; }catch(_){ return "cards"; } })()};
const mpPode = () => EU && (P.tem(EU.permissoes, "educacional.moodle_editar") || P.tem(EU.permissoes, "integracoes.mapeamento_moodle") || P.tem(EU.permissoes, "integracoes.mapeamento_editar"));
const mpIds = arr => [...new Set((arr || []).flatMap(v => String(v || "").split(/\s*[,;]\s*/)).map(x => x.trim()).filter(Boolean))];
const mpValor = (forma, ids) => forma ? forma + ":" + ids.slice().sort().join(",") : "";

async function mpCarregar(forcar){
  if(MP.lista && !forcar) return;
  const {data, error} = await sb.rpc("moodle_produtos_listar");
  if(error) throw error;
  MP.lista = (data || []).map(g => {
    const cursos = mpIds(g.moodle), coortes = mpIds(g.coortes);
    const div = (g.moodle || []).length > 1 || (g.coortes || []).length > 1;
    const atual = g.forma ? mpValor(g.forma, g.forma === "curso" ? cursos : coortes) : "";
    const conf = g.conferido_em && g.conferido_valor === atual && !div;
    return Object.assign(g, {cursos, coortes, div, atual, conf, mudou: !!(g.conferido_em && !conf)});
  });
}
// problemas de cada produto, do mais grave ao mais leve
function mpProblemas(g){
  const p = [];
  if(!g.cursos.length && !g.coortes.length) p.push(["r", "Sem curso nem coorte do Moodle: a matrícula entra, mas o acesso fica para fazer à mão."]);
  if(!g.forma) p.push(["a", "Falta marcar se o aluno entra por coorte ou por curso."]);
  if(g.forma === "coorte" && !g.coortes.length) p.push(["r", "Marcado por coorte, mas sem coorte."]);
  if(g.forma === "curso" && !g.cursos.length) p.push(["r", "Marcado por curso, mas sem curso (sala)."]);
  if(g.forma && g.cursos.length && g.coortes.length) p.push(["a", "Tem curso e coorte ao mesmo tempo: ao salvar, fica só " + (g.forma === "coorte" ? "a coorte" : "o curso") + "."]);
  if(g.div) p.push(["a", "Os nomes deste produto estão com cursos ou coortes diferentes entre si."]);
  g.cursos.forEach(id => { const c = mdCurso(id); if(!c) p.push(["r", "Curso " + id + " não existe mais no Moodle."]); else if(c.excluido) p.push(["r", "Curso " + c.nome + " foi excluído no Moodle."]); else if(!c.visivel) p.push(["a", "Curso " + c.nome + " está oculto para os alunos."]); });
  g.coortes.forEach(id => { const c = mdCoorte(id); if(!c) p.push(["r", "Coorte " + id + " não existe mais no Moodle."]); else if(c.excluida) p.push(["r", "Coorte " + c.nome + " foi excluída no Moodle."]); });
  if(g.mudou) p.push(["a", "Mudou depois da última conferência."]);
  return p;
}
const mpGrave = g => mpProblemas(g).some(x => x[0] === "r");
// coluna do kanban / situação na lista (a mais urgente primeiro)
const COLS_MP = [["sem", "Sem Moodle", "r"], ["problema", "Com problema", "r"], ["definir", "Forma a definir", "a"], ["conferir", "Falta conferir", "a"], ["ok", "Conferido", "v"]];
const mpCol = g => !g.cursos.length && !g.coortes.length ? "sem" : mpGrave(g) ? "problema" : !g.forma ? "definir" : !g.conf ? "conferir" : "ok";
const mpForma = g => g.forma === "coorte" ? '<span class="mp-forma c">Entra por coorte</span>' : g.forma === "curso" ? '<span class="mp-forma s">Entra por curso (sala)</span>' : '<span class="mp-forma n">Forma a definir</span>';
const mpNomeCurso = id => (mdCurso(id) || {}).nome || "Curso " + id, mpNomeCoorte = id => (mdCoorte(id) || {}).nome || "Coorte " + id;
const FILTROS_MP = {
  "": ["Todos", () => true],
  definir: ["Falta definir a forma", g => !g.forma],
  sem: ["Sem Moodle", g => !g.cursos.length && !g.coortes.length],
  problema: ["Com problema", g => mpGrave(g)],
  conferir: ["Falta conferir", g => !g.conf],
  ok: ["Conferidos", g => g.conf]
};

function mpChipCurso(id){
  const c = mdCurso(id);
  if(!c) return '<span class="mp-chip r"><b>Curso ' + esc(id) + '</b><small>não encontrado no Moodle</small></span>';
  return '<a class="mp-chip' + (c.excluido ? ' r' : c.visivel ? '' : ' a') + '" href="' + MD_URL + '/course/view.php?id=' + c.id + '" target="_blank" rel="noopener" title="Abrir no Moodle"><b>' + esc(c.nome) + '</b><small>sala ' + c.id + (c.excluido ? ' · excluído' : c.visivel ? '' : ' · oculto') + (c.inscritos_em ? ' · ' + num(c.qtd_ativos) + ' alunos ativos' : '') + '</small></a>';
}
function mpChipCoorte(id){
  const c = mdCoorte(id);
  if(!c) return '<span class="mp-chip r"><b>Coorte ' + esc(id) + '</b><small>não encontrada no Moodle</small></span>';
  const cursos = typeof cursosDaCoorte === "function" ? cursosDaCoorte(c.id) : [];
  return '<div class="mp-coorte"><button type="button" class="mp-chip' + (c.excluida ? ' r' : '') + '" data-md-coorte="' + c.id + '" title="Ver membros e cursos"><b>' + esc(c.nome) + '</b><small>coorte ' + c.id + ' · ' + num(c.qtd_membros) + ' membros' + (c.excluida ? ' · excluída' : '') + '</small></button>'
    + mpCursosDaCoorte(c.id) + '</div>';
}
// cursos que a coorte libera (Sincronização de coorte no Moodle), para conferir no cartão
function mpCursosDaCoorte(id){
  if(typeof temVinc !== "function" || !temVinc()) return '';
  const v = cursosDaCoorte(+id);
  if(!v.length) return '<small class="mp-cc r">Esta coorte não libera nenhum curso no Moodle.</small>';
  return '<ul class="mp-cc">' + v.slice().sort((a, b) => b.ativo - a.ativo).map(x => { const cu = mdCurso(x.curso_id);
    return '<li' + (x.ativo ? '' : ' class="off"') + '>' + esc(cu ? cu.nome : "Curso " + x.curso_id) + (x.ativo ? '' : ' <span class="pill r">desativada</span>') + (cu && !cu.visivel ? ' <span class="pill">oculto</span>' : '') + '</li>'; }).join("") + '</ul>';
}

TELAS["moodle-produtos"] = async m => {
  await mdCarregar(); await mpCarregar();
  m.innerHTML += mdBarraSync()
    + '<div class="mp-intro">Cada produto em venda do Mapeamento do CORA, com a forma de entrada no Moodle. O que for salvo aqui atualiza o Mapeamento na hora: na próxima venda, o aluno entra no Moodle pelo que estiver marcado.'
    + (mpPode() ? '' : ' Seu grupo só confere; para alterar, é preciso a permissão "Criar e alterar no Moodle".') + '</div>';
  const cats = Object.entries(MP.lista.reduce((o, g) => { const c = g.categoria || "Sem categoria"; o[c] = (o[c] || 0) + 1; return o; }, {})).sort((a, b) => a[0].localeCompare(b[0], "pt-BR"));
  if(MP.cat && !cats.some(c => c[0] === MP.cat)) MP.cat = "";
  const base = MP.lista.filter(g => !MP.cat || (g.categoria || "Sem categoria") === MP.cat);
  const l = base.filter(g => FILTROS_MP[MP.f][1](g) && (!st.q || norm([g.nome, g.turma_nome, g.turma, (g.cursos_cora || []).join(" "), g.linhas.map(x => x.nome).join(" "),
    g.cursos.map(id => (mdCurso(id) || {}).nome || id).join(" "), g.coortes.map(id => (mdCoorte(id) || {}).nome || id).join(" ")].join(" ")).includes(norm(st.q))));
  m.innerHTML += '<div class="mp-kpis">' + Object.entries(FILTROS_MP).map(([k, [t, fn]]) => '<button type="button" class="mp-k mp-k-' + (k || "todos") + '" data-mp-f="' + k + '" aria-pressed="' + (MP.f === k) + '"><b>' + base.filter(fn).length + '</b><span>' + esc(t) + '</span></button>').join("") + '</div>'
    + '<div class="bar"><input type="search" id="q" placeholder="Buscar produto, turma, curso ou coorte do Moodle" value="' + esc(st.q) + '">'
    + '<span class="hint">' + l.length + (l.length === 1 ? ' produto' : ' produtos') + '</span>'
    + '<div class="mp-vis" role="group" aria-label="Visualização">' + [["cards", "Cards"], ["lista", "Lista"], ["kanban", "Kanban"]].map(([k, t]) => '<button type="button" class="chip" data-mp-vis="' + k + '" aria-pressed="' + (MP.vis === k) + '">' + t + '</button>').join("") + '</div></div>'
    + '<div class="mp-cats" role="group" aria-label="Categoria"><button type="button" class="chip" data-mp-cat="" aria-pressed="' + (!MP.cat) + '">Todas <b>' + MP.lista.length + '</b></button>'
    + cats.map(([c, n]) => '<button type="button" class="chip" data-mp-cat="' + esc(c) + '" aria-pressed="' + (MP.cat === c) + '">' + esc(c) + ' <b>' + n + '</b></button>').join("") + '</div>';
  if(!l.length){ m.innerHTML += '<div class="empty">Nenhum produto com esse filtro.</div>'; return; }
  m.innerHTML += MP.vis === "lista" ? mpLista(l) : MP.vis === "kanban" ? mpKanban(l) : '<div class="mp-lista">' + l.map(mpCartao).join("") + '</div>';
};

function mpCartao(g){
  const k = g.produto + "|" + g.turma, pr = mpProblemas(g);
  const forma = mpForma(g);
  const est = g.conf ? '<span class="pill v">Conferido</span>' : g.mudou ? '<span class="pill a">Mudou depois da conferência</span>' : '<span class="pill">Não conferido</span>';
  const vazio = t => '<span class="mp-vazio">' + t + '</span>';
  return '<article class="mp-card' + (pr.some(x => x[0] === "r") ? ' r' : pr.length ? ' a' : g.conf ? ' v' : '') + '">'
    + '<header><div><h3>' + esc(g.nome) + '</h3><p class="hint">' + esc([g.categoria || "Sem categoria", g.turma ? "Turma " + (g.turma_nome || g.turma) : "", g.tipo === "combo" ? (g.cursos_cora || []).join(" · ") : ""].filter(Boolean).join(" · ")) + '</p></div>'
    + '<div class="mp-est">' + forma + est + '</div></header>'
    + '<div class="mp-cols"><div><h4>Coortes</h4><div class="mp-chips">' + (g.coortes.length ? g.coortes.map(mpChipCoorte).join("") : vazio("nenhuma")) + '</div></div>'
    + '<div><h4>Cursos (salas)</h4><div class="mp-chips">' + (g.cursos.length ? g.cursos.map(mpChipCurso).join("") : vazio("nenhum")) + '</div></div></div>'
    + (pr.length ? '<ul class="mp-prob">' + pr.map(([t, x]) => '<li class="' + t + '">' + esc(x) + '</li>').join("") + '</ul>' : '')
    + '<footer><small class="hint">' + esc(g.linhas.length + (g.linhas.length === 1 ? " nome no Mapeamento: " : " nomes no Mapeamento: ") + g.linhas.map(x => x.nome).join(" · "))
    + (g.conferido_em ? ' · conferido por ' + esc((g.conferido_por || "").split("@")[0]) + ' em ' + esc(mdData(g.conferido_em)) : '') + '</small>'
    + (mpPode() ? '<span class="mp-bts">' + (mpPodeConf(g) ? '<button type="button" class="btn" data-mp-conf="' + esc(k) + '">Está certo</button>' : '') + '<button type="button" class="btn primary" data-mp-ed="' + esc(k) + '">' + (g.forma ? 'Editar' : 'Definir') + '</button></span>' : '')
    + '</footer></article>';
}
const mpGrupo = k => MP.lista.find(g => g.produto + "|" + g.turma === k);
const mpPodeConf = g => g.forma && !g.conf && !mpGrave(g) && !g.div && !(g.cursos.length && g.coortes.length);
const mpSit = g => { const c = COLS_MP.find(x => x[0] === mpCol(g)); return '<span class="pill ' + c[2] + '">' + esc(c[1]) + '</span>'; };

/* ---------- lista ---------- */
function mpLista(l){
  return '<div class="tblw mp-tbl"><table class="dt"><thead><tr><th>Produto</th><th>Categoria</th><th>Entra por</th><th>Coortes</th><th>Cursos (salas)</th><th>Situação</th>' + (mpPode() ? '<th></th>' : '') + '</tr></thead><tbody>'
    + l.map(g => { const k = g.produto + "|" + g.turma, pr = mpProblemas(g);
      return '<tr><td><b>' + esc(g.nome) + '</b>' + (g.turma ? '<br><small class="hint">Turma ' + esc(g.turma_nome || g.turma) + '</small>' : '') + '</td>'
        + '<td>' + esc(g.categoria || "Sem categoria") + '</td><td>' + mpForma(g) + '</td>'
        + '<td>' + (g.coortes.length ? g.coortes.map(id => '<button type="button" class="lnk mp-lnk" data-md-coorte="' + esc(id) + '">' + esc(mpNomeCoorte(id)) + '</button>' + mpCursosDaCoorte(id)).join("") : '<span class="hint">—</span>') + '</td>'
        + '<td>' + (g.cursos.length ? g.cursos.map(id => esc(mpNomeCurso(id)) + ((mdCurso(id) || {}).visivel === false ? ' <span class="pill a">oculto</span>' : '')).join("<br>") : '<span class="hint">—</span>') + '</td>'
        + '<td>' + mpSit(g) + (pr.length ? '<br><small class="hint" title="' + esc(pr.map(x => x[1]).join("\n")) + '">' + esc(pr[0][1]) + (pr.length > 1 ? ' (+' + (pr.length - 1) + ')' : '') + '</small>' : '') + '</td>'
        + (mpPode() ? '<td class="mp-acs">' + (mpPodeConf(g) ? '<button type="button" class="btn" data-mp-conf="' + esc(k) + '">Está certo</button>' : '') + '<button type="button" class="btn primary" data-mp-ed="' + esc(k) + '">' + (g.forma ? 'Editar' : 'Definir') + '</button></td>' : '') + '</tr>'; }).join("")
    + '</tbody></table></div>';
}
/* ---------- kanban: uma coluna por situação ---------- */
function mpKanban(l){
  return '<div class="mp-kb">' + COLS_MP.map(([c, t, tom]) => { const it = l.filter(g => mpCol(g) === c);
    return '<section class="mp-kc ' + tom + '"><h3>' + esc(t) + ' <b>' + it.length + '</b></h3><div class="mp-kl">'
      + (it.length ? it.map(g => { const k = g.produto + "|" + g.turma, pr = mpProblemas(g);
        return '<div class="mp-kcard"' + (mpPode() ? ' role="button" tabindex="0" data-mp-ed="' + esc(k) + '"' : '') + '><b>' + esc(g.nome) + '</b>'
          + '<small class="hint">' + esc([g.categoria, g.turma ? "Turma " + (g.turma_nome || g.turma) : ""].filter(Boolean).join(" · ")) + '</small>' + mpForma(g)
          + '<span class="mp-kv">' + (g.coortes.length ? esc(g.coortes.map(mpNomeCoorte).join(" · ")) : g.cursos.length ? esc(g.cursos.map(mpNomeCurso).join(" · ")) : '<i>sem Moodle</i>') + '</span>'
          + (pr.length && c !== "ok" ? '<small class="mp-kp">' + esc(pr[0][1]) + '</small>' : '')
          + (mpPode() && mpPodeConf(g) ? '<button type="button" class="chip" data-mp-conf="' + esc(k) + '">Está certo</button>' : '') + '</div>'; }).join("") : '<p class="hint">Nada aqui.</p>')
      + '</div></section>'; }).join("") + '</div>';
}

/* ---------- edição ---------- */
function mpEditar(k){
  const g = mpGrupo(k); if(!g) return;
  const forma = g.forma || (g.coortes.length && !g.cursos.length ? "coorte" : g.cursos.length && !g.coortes.length ? "curso" : "");
  MP.ed = {k, forma, cursos: g.cursos.slice(), coortes: g.coortes.slice(), q: ""};
  $("dlg").innerHTML = '<div class="dlg pd-ficha"><div class="pd-cab"><div><h2>' + esc(g.nome) + '</h2><p class="hint" style="margin:0">' + esc(g.turma ? "Turma " + (g.turma_nome || g.turma) : "Sem turma") + ' · vale para ' + g.linhas.length + (g.linhas.length === 1 ? ' nome em venda no Mapeamento' : ' nomes em venda no Mapeamento') + '</p></div><button class="pd-x" type="button" data-fechar="1" aria-label="Fechar">×</button></div>'
    + '<form class="pd-form" id="mp-form"><fieldset class="mp-fs"><legend>Um aluno novo deste produto entra no Moodle…</legend>'
    + '<label class="mp-op"><input type="radio" name="forma" value="coorte"' + (forma === "coorte" ? " checked" : "") + '><span><b>Por coorte</b><small>A pessoa entra na coorte e ganha os cursos que a coorte libera. Use para combos, pós, formações e turmas.</small></span></label>'
    + '<label class="mp-op"><input type="radio" name="forma" value="curso"' + (forma === "curso" ? " checked" : "") + '><span><b>Por curso (sala)</b><small>A pessoa é inscrita direto no curso do Moodle. Use para extensões individuais.</small></span></label></fieldset>'
    + '<div id="mp-esc"></div>'
    + '<label class="chk md-chk"><input type="checkbox" name="conf" checked> Conferi e está certo</label>'
    + '<label>Motivo (opcional, vai para o histórico do Mapeamento)<input name="motivo" maxlength="200"></label>'
    + '<div class="pd-acoes"><button class="btn" type="button" data-fechar="1">Cancelar</button><button class="btn primary" type="submit">Salvar no Mapeamento</button></div></form>'
    + '<div id="mp-vinc"></div></div>';
  if(!$("dlg").open) $("dlg").showModal();
  mpPintarEsc();
}
// no editor, por coorte escolhida: os cursos que ela libera no Moodle, com colocar, desativar e tirar (pedidos ao Moodle)
function mpPintarVinc(){
  const box = $("mp-vinc"), e = MP.ed; if(!box || !e) return;
  if(e.forma !== "coorte" || !e.coortes.length || typeof temVinc !== "function" || !temVinc()){ box.innerHTML = ''; return; }
  const abertos = new Set([...box.querySelectorAll("details[open]")].map(d => d.dataset.id));
  box.innerHTML = '<h3 class="pd-h3">Cursos que cada coorte libera no Moodle</h3><p class="hint" style="margin-top:0">Confira se a coorte dá acesso aos cursos certos. Se faltar ou sobrar curso, corrija aqui: vai como pedido ao Moodle (até 1 minuto) e não precisa salvar o Mapeamento.</p>'
    + e.coortes.map(id => { const c = mdCoorte(id); if(!c) return ''; const v = cursosDaCoorte(c.id), pend = mdEmFila(["vincular_coorte"]).filter(p => +p.dados.coorte_id === c.id).length;
      return '<details class="mp-vc" data-id="' + c.id + '"' + (abertos.has(String(c.id)) || !v.length || e.coortes.length === 1 ? ' open' : '') + '><summary><b>' + esc(c.nome) + '</b> <span class="hint">' + v.length + (v.length === 1 ? ' curso' : ' cursos') + (pend ? ' · ' + pend + ' a caminho' : '') + '</span>' + (v.length ? '' : ' <span class="pill r">nenhum curso</span>') + '</summary>'
        + (mdPode() ? mdVincLista(v, "coorte", c.id) : (v.length ? '<ul class="mp-cc">' + v.map(x => '<li>' + esc((mdCurso(x.curso_id) || {}).nome || x.curso_id) + '</li>').join("") + '</ul>' : '<p class="hint">Nenhum curso.</p>') + '<p class="hint">Para mudar os cursos da coorte é preciso a permissão "Criar e alterar no Moodle".</p>') + '</details>'; }).join("");
}
function mpPintarEsc(){
  mpPintarVinc();
  const box = $("mp-esc"), e = MP.ed; if(!box || !e) return;
  if(!e.forma){ box.innerHTML = '<p class="hint">Escolha acima como o aluno entra para escolher as coortes ou os cursos.</p>'; return; }
  const ehC = e.forma === "coorte", sel = ehC ? e.coortes : e.cursos;
  const todos = ehC ? MD.coortes.filter(c => !c.excluida) : MD.cursos.filter(c => !c.excluido);
  const q = norm(e.q), achados = todos.filter(c => !sel.includes(String(c.id)) && (!q || norm(c.nome + " " + (c.id_number || "") + " " + (c.nome_curto || "") + " " + c.id).includes(q)))
    .sort((a, b) => (ehC ? 0 : (b.visivel ? 1 : 0) - (a.visivel ? 1 : 0)) || b.id - a.id).slice(0, 40);
  const outro = ehC ? e.cursos : e.coortes;
  box.innerHTML = '<h3 class="pd-h3">' + (ehC ? 'Coortes' : 'Cursos (salas)') + ' escolhidos</h3>'
    + '<div class="mp-chips">' + (sel.length ? sel.map(id => '<span class="mp-chip sel">' + (ehC ? '<b>' + esc((mdCoorte(id) || {}).nome || "Coorte " + id) + '</b><small>coorte ' + esc(id) + ' · ' + num((mdCoorte(id) || {}).qtd_membros) + ' membros</small>' : '<b>' + esc((mdCurso(id) || {}).nome || "Curso " + id) + '</b><small>sala ' + esc(id) + ((mdCurso(id) || {}).visivel === false ? ' · oculto' : '') + '</small>') + '<button type="button" class="mp-x" data-mp-tira="' + esc(id) + '" aria-label="Tirar">×</button></span>').join("") : '<span class="mp-vazio">nenhum ainda</span>') + '</div>'
    + (outro.length ? '<p class="hint mp-aviso">Hoje este produto também tem ' + (ehC ? 'curso (sala) ' + outro.join(", ") : 'coorte ' + outro.join(", ")) + '. Ao salvar ' + (ehC ? 'por coorte, a sala sai' : 'por curso, a coorte sai') + ' do Mapeamento.</p>' : '')
    + '<input type="search" class="mp-busca" data-mp-q="1" placeholder="Buscar ' + (ehC ? 'coorte' : 'curso') + ' do Moodle pelo nome ou código" value="' + esc(e.q) + '">'
    + '<div class="mp-opcoes">' + (achados.length ? achados.map(c => '<button type="button" class="mp-opc" data-mp-poe="' + c.id + '"><b>' + esc(c.nome) + '</b><small>' + (ehC ? 'coorte ' + c.id + (c.id_number ? ' · ' + esc(c.id_number) : '') + ' · ' + num(c.qtd_membros) + ' membros' : 'sala ' + c.id + ' · ' + esc(c.nome_curto || "") + (c.visivel ? '' : ' · oculto')) + '</small></button>').join("") : '<p class="hint">Nada encontrado.</p>') + '</div>';
}
async function mpSalvar(f){
  const e = MP.ed, g = mpGrupo(e.k); if(!e.forma) return toastPd("Escolha se o aluno entra por coorte ou por curso.");
  const sel = e.forma === "coorte" ? e.coortes : e.cursos; if(!sel.length) return toastPd(e.forma === "coorte" ? "Escolha pelo menos uma coorte." : "Escolha pelo menos um curso.");
  const bt = f.querySelector("[type=submit]"); bt.disabled = true;
  const {error} = await sb.rpc("moodle_produto_salvar", {p_produto: g.produto, p_turma: g.turma, p_forma: e.forma, p_cursos: e.cursos.join(", "), p_coortes: e.coortes.join(", "), p_conferir: !!f.conf.checked, p_motivo: f.motivo.value || null});
  bt.disabled = false;
  if(error) return toastPd(error.message);
  $("dlg").close(); await mpCarregar(true); render(true); toastPd("Salvo no Mapeamento do CORA.");
}
async function mpConferir(k){
  const g = mpGrupo(k); if(!g) return;
  const {error} = await sb.rpc("moodle_produto_salvar", {p_produto: g.produto, p_turma: g.turma, p_forma: g.forma, p_cursos: g.cursos.join(", "), p_coortes: g.coortes.join(", "), p_conferir: true, p_motivo: "Conferido em Produtos × Moodle"});
  if(error) return toastPd(error.message);
  await mpCarregar(true); render(true); toastPd("Marcado como conferido.");
}

document.addEventListener("click", e => {
  const t = e.target; let x;
  if((x = t.closest("[data-mp-f]"))){ MP.f = x.dataset.mpF; render(true); return; }
  if((x = t.closest("[data-mp-cat]"))){ MP.cat = x.dataset.mpCat; render(true); return; }
  if((x = t.closest("[data-mp-vis]"))){ MP.vis = x.dataset.mpVis; try{ localStorage.setItem("mp-vis", MP.vis); }catch(_){} render(true); return; }
  if((x = t.closest("[data-mp-conf]"))){ e.stopPropagation(); x.disabled = true; mpConferir(x.dataset.mpConf); return; }
  if((x = t.closest("[data-mp-ed]"))){ mpEditar(x.dataset.mpEd); return; }
  if((x = t.closest("[data-mp-poe]")) && MP.ed){ (MP.ed.forma === "coorte" ? MP.ed.coortes : MP.ed.cursos).push(x.dataset.mpPoe); mpPintarEsc(); return; }
  if((x = t.closest("[data-mp-tira]")) && MP.ed){ const a = MP.ed.forma === "coorte" ? MP.ed.coortes : MP.ed.cursos, i = a.indexOf(x.dataset.mpTira); if(i >= 0) a.splice(i, 1); mpPintarEsc(); return; }
});
document.addEventListener("change", e => {
  const t = e.target;
  if(t.name === "forma" && t.closest("#mp-form") && MP.ed){ MP.ed.forma = t.value; MP.ed.q = ""; mpPintarEsc(); }
});
document.addEventListener("input", e => {
  const q = e.target.closest("[data-mp-q]"); if(!q || !MP.ed) return;
  MP.ed.q = q.value; clearTimeout(mpPintarEsc.t);
  mpPintarEsc.t = setTimeout(() => { mpPintarEsc(); const n = document.querySelector("[data-mp-q]"); if(n){ n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 150);
});
document.addEventListener("keydown", e => { const x = e.target.closest && e.target.closest(".mp-kcard[data-mp-ed]"); if(x && (e.key === "Enter" || e.key === " ")){ e.preventDefault(); mpEditar(x.dataset.mpEd); } });
document.addEventListener("submit", e => { if(e.target.id === "mp-form"){ e.preventDefault(); mpSalvar(e.target); } });
