/* ---------- Moodle: espelho de cursos e coortes, com criação e alteração ----------
   Espelho no Supabase (escrito só pelo n8n): moodle_categorias, moodle_cursos, moodle_coortes, moodle_curso_coortes,
   moodle_coorte_membros_v (membros com nome/e-mail), moodle_sync (quando rodou e erros).
   Mudanças viram pedidos em moodle_pedidos; o fluxo "MOODLE · Pedidos do CORA Wainer → Moodle" aplica em até 1 minuto
   e quem pediu recebe aviso no sino. Ver: educacional.moodle. Criar e alterar: educacional.moodle_editar. */
const MD = {cat: null, cursos: null, coortes: null, vinc: null, sync: null, ped: null, membros: {}, vigia: null, sel: new Set(), qm: ""};
const MD_URL = "https://wainerpsicologiaead.com.br";
const mdPode = () => EU && P.tem(EU.permissoes, "educacional.moodle_editar");
const TIPO_PED = {criar_curso: "Criar curso", copiar_curso: "Copiar curso", editar_curso: "Alterar curso", criar_coorte: "Criar coorte", editar_coorte: "Alterar coorte",
  incluir_membros: "Incluir na coorte", remover_membros: "Tirar da coorte", sincronizar: "Sincronizar agora",
  vincular_coorte: "Ligar curso e coorte", desvincular_coorte: "Tirar curso da coorte", status_vinculo: "Ativar ou desativar coorte no curso", estender_acesso: "Estender acesso"};
const ST_PED = {pendente: ["a", "Na fila"], processando: ["a", "Enviando ao Moodle"], feito: ["v", "Feito"], erro: ["r", "Erro"], cancelado: ["", "Cancelado"]};
const mdTxt = h => { const d = document.createElement("div"); d.innerHTML = String(h || ""); return (d.textContent || "").replace(/\s+\n/g, "\n").trim(); };
const mdData = s => s ? new Date(s).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit"}) : "—";
const mdDia = s => { if(!s) return "—"; const [a, m, d] = String(s).slice(0, 10).split("-"); return d + "/" + m + "/" + a; };
const mdCat = id => { const c = (MD.cat || []).find(x => x.id === id); return c ? (c.caminho || c.nome) : "—"; };
const mdCurso = id => (MD.cursos || []).find(x => x.id === +id);
const mdCoorte = id => (MD.coortes || []).find(x => x.id === +id);
const mdEmFila = (tipo, alvo) => (MD.ped || []).filter(p => ["pendente", "processando"].includes(p.status) && (!tipo || tipo.includes(p.tipo)) && (alvo === undefined || p.alvo_id === alvo));

async function mdCarregar(forcar){
  if(MD.cursos && !forcar) return;
  const ler = async (t, ordem, sel) => { let out = [], de = 0; for(;;){ const {data, error} = await sb.from(t).select(sel || "*").order(ordem).range(de, de + 999); if(error) throw error; out = out.concat(data); if(data.length < 1000) break; de += 1000; } return out; };
  const [cat, cur, coo, vin, syn] = await Promise.all([ler("moodle_categorias", "caminho"), ler("moodle_cursos", "nome", "id,nome,nome_curto,id_number,categoria_id,visivel,inicio,fim,resumo,excluido,alterado_moodle,primeiro_visto"),
    ler("moodle_coortes", "nome"), ler("moodle_curso_coortes", "curso_id"), ler("moodle_sync", "parte")]);
  MD.cat = cat; MD.cursos = cur; MD.coortes = coo; MD.vinc = vin; MD.sync = syn;
  await mdCarregarPedidos();
}
async function mdCarregarPedidos(){
  const {data, error} = await sb.from("moodle_pedidos").select("*").order("criado_em", {ascending: false}).limit(300);
  if(error) throw error; MD.ped = data || [];
}
const coortesDoCurso = id => (MD.vinc || []).filter(v => v.curso_id === id);
const cursosDaCoorte = id => (MD.vinc || []).filter(v => v.coorte_id === id);
// vínculos coorte → curso ("Sincronização de coorte") lidos pelo plugin local_wainercohort; sem leitura, as colunas e números ficam escondidos
const temVinc = () => (MD.vinc || []).length > 0 || (MD.sync || []).some(x => x.parte === "vinculos" && x.ok);
const VINC_PED = ["vincular_coorte", "desvincular_coorte", "status_vinculo"];
// lista de vínculos na ficha do curso (modo "curso": mostra a coorte) ou da coorte (modo "coorte": mostra o curso), com os botões
function mdVincLista(v, modo, alvo){
  const pode = mdPode();
  const fila = (MD.ped || []).filter(p => ["pendente", "processando"].includes(p.status) && VINC_PED.includes(p.tipo)
    && (modo === "curso" ? p.alvo_id === alvo : String((p.dados || {}).coorte_id) === String(alvo) || v.some(x => x.curso_id === p.alvo_id && String((p.dados || {}).instancia_id) === String(x.instancia_id))));
  const naFila = x => fila.some(p => p.alvo_id === x.curso_id && String((p.dados || {}).instancia_id) === String(x.instancia_id));
  const linhas = v.slice().sort((a, b) => (b.ativo - a.ativo)).map(x => {
    const co = mdCoorte(x.coorte_id), cu = mdCurso(x.curso_id);
    const nome = modo === "curso"
      ? (co ? '<button type="button" class="lnk" data-md-coorte="' + co.id + '">' + esc(co.nome) + '</button>' : esc(x.nome_metodo || ("Coorte " + x.coorte_id)))
      : (cu ? '<button type="button" class="lnk" data-md-curso="' + cu.id + '">' + esc(cu.nome) + '</button>' + (cu.visivel ? '' : ' <span class="pill">curso oculto</span>') : 'Curso ' + x.curso_id);
    const info = (modo === "curso" && co ? num(co.qtd_membros) + ' na coorte · ' : '') + (x.usuarios != null ? num(x.usuarios) + ' inscritos por ela' : '');
    return '<li class="md-vinc' + (x.ativo ? '' : ' off') + '"><span><span>' + nome + (x.ativo ? ' <span class="pill v">ativa</span>' : ' <span class="pill r">desativada</span>') + (naFila(x) ? ' <span class="pill a">pedido na fila</span>' : '') + '</span>'
      + (info ? '<small class="hint">' + info + '</small>' : '') + '</span>'
      + (pode && !naFila(x) ? '<span class="md-vinc-b"><button class="btn" type="button" data-md-vstatus="' + x.curso_id + ':' + x.instancia_id + ':' + (x.ativo ? 0 : 1) + '">' + (x.ativo ? 'Desativar' : 'Ativar') + '</button>'
        + '<button class="btn md-perigo" type="button" data-md-vtirar="' + x.curso_id + ':' + x.instancia_id + '">Tirar</button></span>' : '') + '</li>';
  }).join("");
  const novos = fila.filter(p => p.tipo === "vincular_coorte").map(p => '<li class="md-vinc"><span>' + esc(modo === "curso" ? ((mdCoorte(p.dados.coorte_id) || {}).nome || "Coorte") : ((mdCurso(p.alvo_id) || {}).nome || "Curso")) + ' <span class="pill a">sendo colocada no Moodle</span></span></li>').join("");
  return (linhas || novos ? '<ul class="md-lista md-vincs">' + linhas + novos + '</ul>'
    : '<p class="hint">' + (modo === "curso" ? 'Nenhuma coorte inscreve alunos neste curso.' : 'Esta coorte ainda não tem nenhum curso.') + '</p>')
    + (pode ? mdVincForm(v, modo, alvo) : '');
}
function mdVincForm(v, modo, alvo){
  const ja = new Set(v.map(x => modo === "curso" ? x.coorte_id : x.curso_id));
  mdEmFila(["vincular_coorte"]).forEach(p => { if(modo === "curso" && p.alvo_id === alvo) ja.add(+p.dados.coorte_id); if(modo === "coorte" && +p.dados.coorte_id === alvo) ja.add(p.alvo_id); });
  const ops = modo === "curso"
    ? MD.coortes.filter(c => !c.excluida && !ja.has(c.id)).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")).map(c => '<option value="' + c.id + '">' + esc(c.nome) + ' (' + num(c.qtd_membros) + ' membros)</option>').join("")
    : MD.cursos.filter(c => !c.excluido && !ja.has(c.id)).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")).map(c => '<option value="' + c.id + '">' + esc(c.nome) + (c.nome_curto ? ' (' + esc(c.nome_curto) + ')' : '') + (c.visivel ? '' : ' · oculto') + '</option>').join("");
  return '<form class="pd-form md-vinc-form" data-md-vincular="' + modo + ':' + alvo + '"><label>' + (modo === "curso" ? 'Colocar uma coorte neste curso' : 'Colocar um curso nesta coorte')
    + '<input type="search" data-md-vbusca="1" placeholder="' + (modo === "curso" ? 'Filtrar coortes' : 'Filtrar cursos') + '"><select name="alvo" required size="6">' + ops + '</select></label>'
    + '<label class="chk"><input type="checkbox" name="criar_grupo"> Criar no curso um grupo com o nome da coorte</label>'
    + '<p class="hint" style="margin:0">' + (modo === "curso" ? 'Todos os membros da coorte escolhida passam a ter este curso' : 'Todos os membros desta coorte passam a ter o curso escolhido') + ' (inscritos como estudantes em até 1 minuto). Quem entrar depois na coorte também ganha o curso.</p>'
    + '<div class="pd-acoes"><button class="btn primary" type="submit">' + (modo === "curso" ? 'Colocar a coorte no curso' : 'Colocar o curso na coorte') + '</button></div></form>';
}

/* faixa de estado: última leitura, erros do Moodle, pedidos na fila e botões */
function mdBarraSync(extra){
  const s = MD.sync || [], ok = s.filter(x => x.ok), err = s.filter(x => !x.ok);
  const ult = ok.length ? ok.map(x => x.rodou_em).sort().pop() : null;
  const fila = mdEmFila();
  return '<div class="md-sync">'
    + '<div><b>Espelho do Moodle</b><span class="hint">' + (ult ? 'Lido em ' + mdData(ult) + ' · atualiza de hora em hora' : 'Ainda não foi lido do Moodle') + '</span>'
    + (err.length ? '<span class="md-erro">O Moodle não respondeu na última leitura (' + esc(err.map(x => x.parte).join(", ")) + '): ' + esc((err[0].erro || "").slice(0, 140)) + '. O espelho mostra a última leitura boa.</span>' : '')
    + (fila.length ? '<a class="md-fila" href="#moodle-pedidos">' + fila.length + (fila.length === 1 ? ' pedido' : ' pedidos') + ' a caminho do Moodle</a>' : '') + '</div>'
    + '<div class="md-botoes">' + (extra || '') + '<button class="btn" type="button" data-md-sync="1"' + (mdEmFila(["sincronizar"]).length ? ' disabled' : '') + '>Sincronizar agora</button></div></div>';
}
function mdAviso(){
  return mdPode() ? '' : '<p class="hint md-so-ver">Seu grupo só vê o espelho. Para criar e alterar cursos e coortes, peça a permissão “Criar e alterar no Moodle” em Configurações gerais.</p>';
}
const mdSel = (k, rot, ops) => '<select class="sel" data-f="' + k + '"><option value="">' + esc(rot) + '</option>' + ops.map(([v, n]) => '<option value="' + esc(v) + '"' + (String(st.f[k] || "") === String(v) ? " selected" : "") + '>' + esc(n) + '</option>').join("") + '</select>';

/* ================= Cursos ================= */
TELAS["moodle-cursos"] = async m => {
  await mdCarregar();
  m.innerHTML += mdBarraSync(mdPode() ? '<button class="btn primary" type="button" data-md-novo-curso="1">Novo curso</button>' : '') + mdAviso();
  const vivos = MD.cursos.filter(c => !c.excluido);
  let l = vivos.filter(c => (!st.f.mcat || String(c.categoria_id) === st.f.mcat) && (!st.f.mvis || (st.f.mvis === "1") === !!c.visivel)
    && (!st.q || norm(c.nome + " " + (c.nome_curto || "") + " " + (c.id_number || "") + " " + c.id).includes(norm(st.q))));
  if(st.filtro === "novos"){ const lim = Date.now() - 30 * 864e5; l = l.filter(c => new Date(c.primeiro_visto).getTime() > lim); }
  if(st.filtro === "semcoorte") l = l.filter(c => c.visivel && !coortesDoCurso(c.id).length);
  if(st.f.mexc){ l = MD.cursos.filter(c => c.excluido); }
  const usadas = new Set(vivos.map(c => c.categoria_id));
  const cats = MD.cat.filter(c => usadas.has(c.id)).map(c => [c.id, c.caminho || c.nome]);
  const lim = Date.now() - 30 * 864e5;
  m.innerHTML += kpis([{v: vivos.length, n: "Cursos no Moodle", filtro: ""}, {v: vivos.filter(c => c.visivel).length, n: "Visíveis para os alunos"},
    {v: vivos.filter(c => new Date(c.primeiro_visto).getTime() > lim).length, n: "Novos nos últimos 30 dias", filtro: "novos"},
    ...(temVinc() ? [{v: vivos.filter(c => c.visivel && !coortesDoCurso(c.id).length).length, n: "Visíveis sem coorte vinculada", filtro: "semcoorte", tom: "atencao"}] : [])])
    + '<div class="bar"><input type="search" id="q" placeholder="Buscar curso, nome curto ou código" value="' + esc(st.q) + '">' + mdSel("mcat", "Categoria: todas", cats)
    + mdSel("mvis", "Visíveis e ocultos", [["1", "Só visíveis"], ["0", "Só ocultos"]])
    + '<label class="chk md-chk"><input type="checkbox" data-md-exc="1"' + (st.f.mexc ? " checked" : "") + '> Excluídos no Moodle</label><span class="hint">' + l.length + ' cursos</span></div>';
  LISTA = l; ABRIR = c => mdFichaCurso(c.id);
  m.innerHTML += '<div class="pd-tab">' + tabelaHtml([
    ["Curso", c => '<b>' + esc(c.nome) + '</b><br><small class="hint">' + esc(c.nome_curto || "") + (mdEmFila(["editar_curso"], c.id).length ? ' · <span class="pill a">alteração na fila</span>' : '') + '</small>'],
    ["Categoria", c => esc(mdCat(c.categoria_id))],
    ["Início", c => esc(mdDia(c.inicio))], ["Fim", c => esc(mdDia(c.fim))],
    ...(temVinc() ? [["Coortes que inscrevem", c => { const v = coortesDoCurso(c.id); return v.length ? v.map(x => '<span class="pill' + (x.ativo ? '' : ' r') + '" title="' + (x.ativo ? 'ativa' : 'desativada') + '">' + esc((mdCoorte(x.coorte_id) || {}).nome || x.nome_metodo) + '</span>').join(" ") : '<span class="hint">—</span>'; }]] : []),
    ["Situação", c => c.excluido ? pill("Excluído no Moodle") : c.visivel ? '<span class="pill v">Visível</span>' : '<span class="pill">Oculto</span>']], l) + '</div>';
};

function mdFichaCurso(id){
  const c = mdCurso(id); if(!c) return;
  const v = coortesDoCurso(c.id), fila = mdEmFila(null, c.id).filter(p => /_curso$/.test(p.tipo));
  $("dlg").innerHTML = '<div class="dlg pd-ficha"><div class="pd-cab"><div><h2>' + esc(c.nome) + '</h2><p class="hint" style="margin:0">' + esc(c.nome_curto || "") + ' · ' + esc(mdCat(c.categoria_id)) + '</p></div><button class="pd-x" type="button" data-fechar="1" aria-label="Fechar">×</button></div>'
    + (fila.length ? '<div class="aviso">Há ' + fila.length + ' alteração(ões) deste curso a caminho do Moodle. O que aparece aqui muda quando o Moodle confirmar.</div>' : '')
    + '<dl class="kv"><dt>Situação</dt><dd>' + (c.excluido ? "Excluído no Moodle" : c.visivel ? "Visível para os alunos" : "Oculto para os alunos") + '</dd>'
    + '<dt>Início</dt><dd>' + esc(mdDia(c.inicio)) + '</dd><dt>Fim</dt><dd>' + esc(mdDia(c.fim)) + '</dd>'
    + (c.id_number ? '<dt>Código (ID number)</dt><dd>' + esc(c.id_number) + '</dd>' : '')
    + '<dt>Última alteração no Moodle</dt><dd>' + esc(mdData(c.alterado_moodle)) + '</dd>'
    + (mdTxt(c.resumo) ? '<dt>Resumo</dt><dd>' + esc(mdTxt(c.resumo).slice(0, 600)) + '</dd>' : '') + '</dl>'
    + (temVinc() ? '<h3 class="pd-h3">Coortes que inscrevem neste curso</h3>' + (c.excluido ? '' : mdVincLista(v, "curso", c.id)) : '')
    + '<div class="pd-acoes"><a class="btn" href="' + MD_URL + '/course/view.php?id=' + c.id + '" target="_blank" rel="noopener">Abrir no Moodle ↗</a>'
    + (mdPode() && !c.excluido ? '<button class="btn" type="button" data-md-copiar="' + c.id + '">Copiar como curso novo</button><button class="btn primary" type="button" data-md-editar-curso="' + c.id + '">Alterar</button>' : '') + '</div></div>';
  if(!$("dlg").open) $("dlg").showModal();
}

function mdFormCurso(modo, c){
  c = c || {};
  const titulo = {novo: "Novo curso no Moodle", copiar: "Copiar curso", editar: "Alterar curso"}[modo];
  const catOps = MD.cat.slice().sort((a, b) => String(a.caminho).localeCompare(String(b.caminho), "pt-BR")).map(x => '<option value="' + x.id + '"' + (x.id === c.categoria_id ? " selected" : "") + '>' + esc(x.caminho || x.nome) + '</option>').join("");
  const modelos = MD.cursos.filter(x => !x.excluido).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")).map(x => '<option value="' + x.id + '"' + (x.id === c.modelo_id ? " selected" : "") + '>' + esc(x.nome) + ' (' + esc(x.nome_curto || x.id) + ')</option>').join("");
  $("dlg").innerHTML = '<div class="dlg pd-ficha"><div class="pd-cab"><div><h2>' + titulo + '</h2><p class="hint" style="margin:0">'
    + (modo === "copiar" ? 'O Moodle copia o conteúdo do curso modelo (aulas, atividades e configurações), sem os alunos.' : modo === "novo" ? 'O curso é criado vazio. Para aproveitar um curso pronto, use “Copiar de um curso existente”.' : 'Só o que você mudar é enviado ao Moodle.')
    + '</p></div><button class="pd-x" type="button" data-fechar="1" aria-label="Fechar">×</button></div>'
    + '<form class="pd-form" data-md-salvar-curso="' + modo + '"' + (modo === "editar" ? ' data-id="' + c.id + '"' : '') + '>'
    + (modo === "novo" ? '<div class="md-modo"><label class="chk"><input type="radio" name="como" value="vazio" checked> Curso em branco</label><label class="chk"><input type="radio" name="como" value="copiar"> Copiar de um curso existente</label></div>' : '')
    + (modo !== "editar" ? '<label data-md-modelo' + (modo === "copiar" ? '' : ' hidden') + '>Curso modelo<select name="modelo_id">' + '<option value="">Escolha…</option>' + modelos + '</select></label>' : '')
    + '<label>Nome completo<input name="nome" required maxlength="254" value="' + esc(c.nome || "") + '"></label>'
    + '<div class="pd-g2"><label>Nome curto (único no Moodle)<input name="nome_curto" required maxlength="100" value="' + esc(c.nome_curto || "") + '"></label>'
    + '<label>Código (ID number, opcional)<input name="id_number" maxlength="100" value="' + esc(c.id_number || "") + '"></label></div>'
    + '<label>Categoria<select name="categoria_id" required><option value="">Escolha…</option>' + catOps + '</select></label>'
    + '<div class="pd-g2"><label>Início<input type="date" name="inicio" value="' + esc(c.inicio || "") + '"></label><label>Fim (opcional)<input type="date" name="fim" value="' + esc(c.fim || "") + '"></label></div>'
    + (modo !== "copiar" ? '<label data-md-resumo>Resumo (opcional)<textarea name="resumo" rows="3">' + esc(mdTxt(c.resumo)) + '</textarea></label>' : '')
    + '<label class="chk"><input type="checkbox" name="visivel"' + (c.visivel === false ? '' : ' checked') + '> Visível para os alunos</label>'
    + '<div class="pd-acoes"><button class="btn" type="button" data-fechar="1">Cancelar</button><button class="btn primary" type="submit">' + (modo === "editar" ? "Enviar alteração" : "Criar no Moodle") + '</button></div></form></div>';
  if(!$("dlg").open) $("dlg").showModal();
}

/* ================= Coortes ================= */
TELAS["moodle-coortes"] = async m => {
  await mdCarregar();
  m.innerHTML += mdBarraSync(mdPode() ? '<button class="btn primary" type="button" data-md-nova-coorte="1">Nova coorte</button>' : '') + mdAviso();
  const vivas = MD.coortes.filter(c => !c.excluida);
  let l = vivas.filter(c => (!st.f.mvis || (st.f.mvis === "1") === !!c.visivel) && (!st.q || norm(c.nome + " " + (c.id_number || "") + " " + c.id).includes(norm(st.q))));
  if(st.filtro === "semcurso") l = l.filter(c => !cursosDaCoorte(c.id).length);
  if(st.filtro === "vazias") l = l.filter(c => !Number(c.qtd_membros));
  if(st.f.mexc) l = MD.coortes.filter(c => c.excluida);
  m.innerHTML += kpis([{v: vivas.length, n: "Coortes no Moodle", filtro: ""}, {v: vivas.reduce((s, c) => s + Number(c.qtd_membros || 0), 0), n: "Inscrições em coortes"},
    ...(temVinc() ? [{v: vivas.filter(c => !cursosDaCoorte(c.id).length).length, n: "Sem curso vinculado", filtro: "semcurso", tom: "atencao"}] : []),
    {v: vivas.filter(c => !Number(c.qtd_membros)).length, n: "Sem membros", filtro: "vazias"}])
    + '<div class="bar"><input type="search" id="q" placeholder="Buscar coorte ou código" value="' + esc(st.q) + '">'
    + mdSel("mvis", "Visíveis e ocultas", [["1", "Só visíveis"], ["0", "Só ocultas"]])
    + '<label class="chk md-chk"><input type="checkbox" data-md-exc="1"' + (st.f.mexc ? " checked" : "") + '> Excluídas no Moodle</label><span class="hint">' + l.length + ' coortes</span></div>';
  LISTA = l; ABRIR = c => mdFichaCoorte(c.id);
  m.innerHTML += '<div class="pd-tab">' + tabelaHtml([
    ["Coorte", c => '<b>' + esc(c.nome) + '</b>' + (c.id_number ? '<br><small class="hint">' + esc(c.id_number) + '</small>' : '') + (mdEmFila(null, c.id).filter(p => /coorte|membros/.test(p.tipo)).length ? ' <span class="pill a">pedido na fila</span>' : '')],
    ["Membros", c => num(c.qtd_membros), 1],
    ["Duração da inscrição", c => c.duracao_dias ? esc(c.duracao_dias + " dias") : '<span class="hint">sem limite</span>'],
    ...(temVinc() ? [["Cursos que libera", c => { const v = cursosDaCoorte(c.id).slice().sort((a, b) => b.ativo - a.ativo); return v.length ? v.slice(0, 4).map(x => '<span class="pill' + (x.ativo ? '' : ' r') + '" title="' + (x.ativo ? 'ativa' : 'desativada') + '">' + esc((mdCurso(x.curso_id) || {}).nome || "Curso " + x.curso_id) + '</span>').join(" ") + (v.length > 4 ? ' <span class="hint">+' + (v.length - 4) + '</span>' : '') : '<span class="hint">nenhum</span>'; }]] : []),
    ["Situação", c => c.excluida ? pill("Excluída no Moodle") : c.visivel ? '<span class="pill v">Visível</span>' : '<span class="pill">Oculta</span>']], l) + '</div>';
};

async function mdFichaCoorte(id, aba){
  const c = mdCoorte(id); if(!c) return;
  aba = aba || (temVinc() ? "cursos" : "membros"); MD.sel = new Set(); MD.qm = "";
  const v = cursosDaCoorte(c.id), fila = mdEmFila(null, c.id).filter(p => /coorte|membros/.test(p.tipo));
  $("dlg").innerHTML = '<div class="dlg pd-ficha md-coorte" data-id="' + c.id + '"><div class="pd-cab"><div><h2>' + esc(c.nome) + '</h2><p class="hint" style="margin:0">' + (c.id_number ? esc(c.id_number) + ' · ' : '') + num(c.qtd_membros) + ' membros · ' + (c.duracao_dias ? 'inscrição de ' + esc(c.duracao_dias) + ' dias' : 'inscrição sem limite') + (c.visivel ? '' : ' · oculta') + '</p></div><button class="pd-x" type="button" data-fechar="1" aria-label="Fechar">×</button></div>'
    + (fila.length ? '<div class="aviso">Há ' + fila.length + ' pedido(s) desta coorte a caminho do Moodle. A lista muda quando o Moodle confirmar.</div>' : '')
    + '<div class="pd-abas" role="tablist">' + (temVinc() ? '<button type="button" data-md-aba="cursos" aria-selected="' + (aba === "cursos") + '">Cursos que libera (' + v.length + ')</button>' : '') + '<button type="button" data-md-aba="membros" aria-selected="' + (aba === "membros") + '">Membros (' + num(c.qtd_membros) + ')</button>' + '' + (mdPode() ? '<button type="button" data-md-aba="incluir" aria-selected="' + (aba === "incluir") + '">Incluir pessoas</button>' : '') + '</div>'
    + '<section data-md-painel="membros"' + (aba === "membros" ? '' : ' hidden') + '><p class="hint">Carregando membros…</p></section>'
    + '<section data-md-painel="cursos"' + (aba === "cursos" ? '' : ' hidden') + '>' + (temVinc() && !c.excluida ? mdVincLista(v, "coorte", c.id) : '') + '</section>'
    + (mdPode() ? '<section data-md-painel="incluir"' + (aba === "incluir" ? '' : ' hidden') + '><form class="pd-form" data-md-incluir="' + c.id + '"><label>E-mails das pessoas (um por linha, ou separados por vírgula)<textarea name="emails" rows="6" placeholder="aluna@exemplo.com&#10;aluno@exemplo.com" required></textarea></label><p class="hint" style="margin:0">Só entra quem já tem cadastro no Moodle com esse e-mail. Quem não tiver aparece no resultado do pedido. Até 300 por vez.</p><div class="pd-acoes"><button class="btn primary" type="submit">Incluir na coorte</button></div></form></section>' : '')
    + '<div class="pd-acoes"><a class="btn" href="' + MD_URL + '/cohort/assign.php?id=' + c.id + '" target="_blank" rel="noopener">Abrir no Moodle ↗</a>' + (mdPode() && !c.excluida ? '<button class="btn primary" type="button" data-md-editar-coorte="' + c.id + '">Alterar coorte</button>' : '') + '</div></div>';
  if(!$("dlg").open) $("dlg").showModal();
  await mdMembros(c.id);
}
async function mdMembros(id, forcar){
  if(!MD.membros[id] || forcar){
    let out = [], de = 0;
    for(;;){ const {data, error} = await sb.from("moodle_coorte_membros_v").select("*").eq("coorte_id", id).order("nome").range(de, de + 999); if(error){ out = null; break; } out = out.concat(data); if(data.length < 1000) break; de += 1000; }
    MD.membros[id] = out;
  }
  mdPintarMembros(id);
}
function mdPintarMembros(id){
  const box = document.querySelector('[data-md-painel="membros"]'); if(!box) return;
  const l0 = MD.membros[id]; if(!l0){ box.innerHTML = '<p class="hint">Não consegui ler os membros.</p>'; return; }
  const l = l0.filter(x => !MD.qm || norm((x.nome || "") + " " + (x.email || "")).includes(norm(MD.qm)));
  const pode = mdPode();
  box.innerHTML = '<div class="bar md-bar-m"><input type="search" data-md-qm="1" placeholder="Buscar membro por nome ou e-mail" value="' + esc(MD.qm) + '"><span class="hint">' + l.length + ' de ' + l0.length + '</span>'
    + (pode ? '<button class="btn" type="button" data-md-remover="' + id + '"' + (MD.sel.size ? '' : ' disabled') + '>Tirar ' + (MD.sel.size || '') + ' selecionado(s)</button>' : '') + '</div>'
    + (l0.length && !l0.some(x => x.nome) ? '<p class="hint">Os nomes aparecem depois da próxima leitura do Moodle.</p>' : '')
    + '<div class="md-membros">' + (l.length ? l.slice(0, 500).map(x => '<div class="md-m">' + (pode ? '<input type="checkbox" data-md-sel="' + x.usuario_id + '"' + (MD.sel.has(x.usuario_id) ? ' checked' : '') + ' aria-label="Selecionar ' + esc(x.nome || "") + '">' : '')
      + '<span><b>' + esc(x.nome || ("Usuário " + x.usuario_id)) + '</b>' + (x.suspenso ? ' <span class="pill r">suspenso</span>' : '') + '<small>' + esc(x.email || "sem e-mail") + '</small></span>'
      + (x.id_aluno ? '<a class="md-al" href="#aluno/' + encodeURIComponent(x.id_aluno) + '" data-fechar="1">ver aluno</a>' : '') + '</div>').join("")
      : '<p class="hint" style="padding:12px">Nenhum membro.</p>') + '</div>'
    + (l.length > 500 ? '<p class="hint">Mostrando 500. Use a busca para achar outros.</p>' : '');
}

function mdFormCoorte(c){
  const novo = !c; c = c || {visivel: true};
  $("dlg").innerHTML = '<div class="dlg pd-ficha"><div class="pd-cab"><div><h2>' + (novo ? "Nova coorte no Moodle" : "Alterar coorte") + '</h2><p class="hint" style="margin:0">'
    + (novo ? 'Depois de criada, coloque a coorte nos cursos (ficha da coorte › Cursos) e inclua as pessoas por aqui.' : 'Mudar o nome não tira ninguém da coorte nem dos cursos.') + '</p></div><button class="pd-x" type="button" data-fechar="1" aria-label="Fechar">×</button></div>'
    + '<form class="pd-form" data-md-salvar-coorte="' + (novo ? "" : c.id) + '">'
    + '<label>Nome<input name="nome" required maxlength="254" value="' + esc(c.nome || "") + '"></label>'
    + '<div class="pd-g2"><label>Código (ID number, opcional)<input name="id_number" maxlength="100" value="' + esc(c.id_number || "") + '"></label>'
    + '<label>Duração da inscrição (dias)<input type="number" min="0" step="1" name="duracao_dias" value="' + esc(c.duracao_dias || "") + '" placeholder="vazio = sem limite"></label></div>'
    + '<label>Descrição (opcional)<textarea name="descricao" rows="3">' + esc(mdTxt(c.descricao)) + '</textarea></label>'
    + '<label class="chk"><input type="checkbox" name="visivel"' + (c.visivel === false ? '' : ' checked') + '> Visível</label>'
    + '<div class="pd-acoes"><button class="btn" type="button" data-fechar="1">Cancelar</button><button class="btn primary" type="submit">' + (novo ? "Criar no Moodle" : "Enviar alteração") + '</button></div></form></div>';
  if(!$("dlg").open) $("dlg").showModal();
}

/* ================= Pedidos ================= */
TELAS["moodle-pedidos"] = async m => {
  await mdCarregar(); await mdCarregarPedidos();
  m.innerHTML += mdBarraSync();
  let l = MD.ped.filter(p => p.tipo !== "sincronizar" || st.f.msync);
  if(st.f.mst) l = l.filter(p => p.status === st.f.mst);
  if(st.f.meus) l = l.filter(p => p.criado_por === EU.email);
  if(st.q) l = l.filter(p => norm((p.resumo || "") + " " + (p.criado_por || "") + " " + (p.erro || "")).includes(norm(st.q)));
  m.innerHTML += '<p class="hint">Tudo o que foi pedido ao Moodle por aqui. Os pedidos vão em até 1 minuto; quem pediu recebe aviso no sino quando o Moodle confirma ou recusa.</p>'
    + '<div class="bar"><input type="search" id="q" placeholder="Buscar pedido, pessoa ou erro" value="' + esc(st.q) + '">' + mdSel("mst", "Situação: todas", Object.entries(ST_PED).map(([k, v]) => [k, v[1]]))
    + '<label class="chk md-chk"><input type="checkbox" data-md-meus="1"' + (st.f.meus ? " checked" : "") + '> Só os meus</label><label class="chk md-chk"><input type="checkbox" data-md-vsync="1"' + (st.f.msync ? " checked" : "") + '> Mostrar sincronizações</label><span class="hint">' + l.length + ' pedidos</span></div>';
  LISTA = l; ABRIR = p => mdFichaPedido(p.id);
  m.innerHTML += '<div class="pd-tab">' + tabelaHtml([
    ["Quando", p => esc(mdData(p.criado_em))], ["Pedido", p => '<b>' + esc(TIPO_PED[p.tipo] || p.tipo) + '</b><br><small class="hint">' + esc(p.resumo || "") + '</small>'],
    ["Quem pediu", p => esc((p.criado_por || "").split("@")[0])],
    ["Situação", p => { const s = ST_PED[p.status] || ["", p.status]; return '<span class="pill ' + s[0] + '">' + esc(s[1]) + '</span>' + (p.status === "erro" ? '<br><small class="md-erro-p">' + esc((p.erro || "").slice(0, 120)) + '</small>' : ''); }]], l) + '</div>';
};
function mdFichaPedido(id){
  const p = MD.ped.find(x => x.id === id); if(!p) return;
  const r = p.resultado || {}, s = ST_PED[p.status] || ["", p.status];
  const extra = [];
  if(r.link) extra.push('<a class="btn" href="' + esc(r.link) + '" target="_blank" rel="noopener">Abrir curso no Moodle ↗</a>');
  if(r.curso_id && mdCurso(r.curso_id)) extra.push('<button class="btn" type="button" data-md-curso="' + r.curso_id + '">Ver no espelho</button>');
  if(VINC_PED.includes(p.tipo) && mdCurso(p.alvo_id)) extra.push('<button class="btn" type="button" data-md-curso="' + p.alvo_id + '">Ver curso</button>');
  if(r.coorte_id && mdCoorte(r.coorte_id)) extra.push('<button class="btn" type="button" data-md-coorte="' + r.coorte_id + '">Ver coorte</button>');
  if(p.status === "pendente") extra.push('<button class="btn" type="button" data-md-cancelar="' + p.id + '">Cancelar pedido</button>');
  if(p.status === "erro" && mdPode() && p.tipo !== "sincronizar") extra.push('<button class="btn primary" type="button" data-md-repetir="' + p.id + '">Pedir de novo</button>');
  const dados = Object.entries(p.dados || {}).filter(([k, v]) => v !== "" && v !== null && !(Array.isArray(v) && !v.length)).map(([k, v]) => {
    const rot = {nome: "Nome", nome_curto: "Nome curto", id_number: "Código", categoria_id: "Categoria", inicio: "Início", fim: "Fim", visivel: "Visível", resumo: "Resumo", descricao: "Descrição", duracao_dias: "Duração da inscrição (dias)", modelo_id: "Curso modelo", emails: "E-mails", usuarios: "Pessoas", coorte_id: "Coorte", instancia_id: "Vínculo no Moodle (nº)", criar_grupo: "Criar grupo", ativo: "Fica ativa"}[k] || k;
    const val = k === "categoria_id" ? mdCat(+v) : k === "modelo_id" ? ((mdCurso(v) || {}).nome || v) : k === "coorte_id" ? ((mdCoorte(v) || {}).nome || v) : typeof v === "boolean" ? (v ? "Sim" : "Não") : k === "inicio" || k === "fim" ? mdDia(v) : Array.isArray(v) ? v.length + ": " + v.slice(0, 20).join(", ") + (v.length > 20 ? "…" : "") : String(v);
    return '<dt>' + esc(rot) + '</dt><dd>' + esc(val) + '</dd>'; }).join("");
  $("dlg").innerHTML = '<div class="dlg pd-ficha"><div class="pd-cab"><div><h2>' + esc(TIPO_PED[p.tipo] || p.tipo) + '</h2><p class="hint" style="margin:0">' + esc(p.resumo || "") + '</p></div><button class="pd-x" type="button" data-fechar="1" aria-label="Fechar">×</button></div>'
    + '<dl class="kv"><dt>Situação</dt><dd><span class="pill ' + s[0] + '">' + esc(s[1]) + '</span></dd><dt>Pedido por</dt><dd>' + esc(p.criado_por || "—") + ' em ' + esc(mdData(p.criado_em)) + '</dd>'
    + (p.processado_em ? '<dt>Respondido pelo Moodle</dt><dd>' + esc(mdData(p.processado_em)) + '</dd>' : '') + (p.erro ? '<dt>Erro</dt><dd class="md-erro-p">' + esc(p.erro) + '</dd>' : '') + dados
    + (r.incluidos ? '<dt>Incluídos</dt><dd>' + r.incluidos.length + '</dd>' : '') + (r.nao_encontrados && r.nao_encontrados.length ? '<dt>Sem cadastro no Moodle</dt><dd>' + esc(r.nao_encontrados.join(", ")) + '</dd>' : '')
    + (r.removidos ? '<dt>Tirados da coorte</dt><dd>' + r.removidos + '</dd>' : '') + (r.avisos ? '<dt>Avisos do Moodle</dt><dd>' + esc(r.avisos.join(" | ")) + '</dd>' : '') + '</dl>'
    + '<div class="pd-acoes">' + extra.join("") + '</div></div>';
  if(!$("dlg").open) $("dlg").showModal();
}

/* ================= envio de pedidos ================= */
async function mdPedir(tipo, alvo, resumo, dados){
  const {error} = await sb.from("moodle_pedidos").insert({tipo, alvo_id: alvo || null, resumo, dados});
  if(error){ toastPd(/row-level security/i.test(error.message || "") ? "Seu grupo não tem permissão para pedir mudanças no Moodle." : (error.message || String(error))); return false; }
  await mdCarregarPedidos(); mdVigiar();
  return true;
}
// enquanto houver pedidos na fila, confere a cada 8 s e atualiza a tela quando o Moodle responder
function mdVigiar(){
  if(MD.vigia) return;
  let voltas = 0;
  MD.vigia = setInterval(async () => {
    voltas++;
    const antes = new Map(MD.ped.map(p => [p.id, p.status]));
    try{ await mdCarregarPedidos(); }catch(_){ return; }
    const mudou = MD.ped.filter(p => antes.has(p.id) && antes.get(p.id) !== p.status && ["feito", "erro"].includes(p.status));
    if(mudou.length){
      mudou.forEach(p => toastPd((p.status === "feito" ? "Moodle confirmou: " : "Moodle não aceitou: ") + (p.resumo || TIPO_PED[p.tipo]) + (p.status === "erro" ? " — " + (p.erro || "").slice(0, 120) : "")));
      setTimeout(async () => { await mdCarregar(true); MD.membros = {}; if(!$("dlg").open && /^moodle-/.test(atual)) render(true); }, mudou.some(p => p.status === "feito") ? 4000 : 0);
    } else if(!$("dlg").open && /^moodle-/.test(atual)) render(true);
    if(!mdEmFila().length || voltas > 40){ clearInterval(MD.vigia); MD.vigia = null; }
  }, 8000);
}
const mdForm = f => Object.fromEntries(new FormData(f).entries());
// redesenha a ficha aberta (curso ou coorte) depois de um pedido de vínculo
function mdReabrir(){
  const d = $("dlg"); if(!d.open) return;
  if($("mp-vinc") && typeof mpPintarVinc === "function"){ mpPintarVinc(); return; }
  const co = d.querySelector(".md-coorte"); if(co){ mdFichaCoorte(+co.dataset.id, "cursos"); return; }
  const f = d.querySelector("[data-md-vincular]"); if(f){ const [modo, alvo] = f.dataset.mdVincular.split(":"); if(modo === "curso") mdFichaCurso(+alvo); }
  else { const b = d.querySelector("[data-md-vstatus]"); if(b) mdFichaCurso(+b.dataset.mdVstatus.split(":")[0]); }
}

document.addEventListener("click", async e => {
  const t = e.target;
  if(t.closest("[data-md-sync]")){ if(await mdPedir("sincronizar", null, "Sincronizar agora", {})){ toastPd("Sincronização pedida. O espelho é relido em até 2 minutos."); render(true); } return; }
  if(t.closest("[data-md-novo-curso]")){ mdFormCurso("novo"); return; }
  if(t.closest("[data-md-nova-coorte]")){ mdFormCoorte(null); return; }
  const ec = t.closest("[data-md-editar-curso]"); if(ec){ mdFormCurso("editar", mdCurso(ec.dataset.mdEditarCurso)); return; }
  const cp = t.closest("[data-md-copiar]"); if(cp){ const c = mdCurso(cp.dataset.mdCopiar); mdFormCurso("copiar", {modelo_id: c.id, nome: c.nome + " (cópia)", nome_curto: "", categoria_id: c.categoria_id, visivel: false}); return; }
  const eo = t.closest("[data-md-editar-coorte]"); if(eo){ mdFormCoorte(mdCoorte(eo.dataset.mdEditarCoorte)); return; }
  const ac = t.closest("[data-md-curso]"); if(ac){ e.preventDefault(); mdFichaCurso(+ac.dataset.mdCurso); return; }
  const ao = t.closest("[data-md-coorte]"); if(ao){ e.preventDefault(); mdFichaCoorte(+ao.dataset.mdCoorte); return; }
  const ab = t.closest("[data-md-aba]"); if(ab){ document.querySelectorAll("[data-md-aba]").forEach(b => b.setAttribute("aria-selected", b === ab)); document.querySelectorAll("[data-md-painel]").forEach(s => s.hidden = s.dataset.mdPainel !== ab.dataset.mdAba); return; }
  const vs = t.closest("[data-md-vstatus]"); if(vs){
    const [cid, iid, liga] = vs.dataset.mdVstatus.split(":").map(Number), x = (MD.vinc || []).find(y => y.curso_id === cid && y.instancia_id === iid); if(!x) return;
    const co = mdCoorte(x.coorte_id) || {nome: x.nome_metodo}, cu = mdCurso(cid) || {nome: "curso " + cid};
    if(!liga && !confirm("Desativar a coorte “" + co.nome + "” no curso “" + cu.nome + "”?\n\nQuem entrou no curso por essa coorte fica sem acesso enquanto ela estiver desativada (a inscrição continua lá e volta ao ativar).")) return;
    if(await mdPedir("status_vinculo", cid, (liga ? "Ativar " : "Desativar ") + co.nome + " em " + cu.nome, {instancia_id: iid, coorte_id: x.coorte_id, ativo: !!liga})){ toastPd("Pedido enviado. O Moodle muda em até 1 minuto."); mdReabrir(); }
    return; }
  const vt = t.closest("[data-md-vtirar]"); if(vt){
    const [cid, iid] = vt.dataset.mdVtirar.split(":").map(Number), x = (MD.vinc || []).find(y => y.curso_id === cid && y.instancia_id === iid); if(!x) return;
    const co = mdCoorte(x.coorte_id) || {nome: x.nome_metodo}, cu = mdCurso(cid) || {nome: "curso " + cid};
    if(!confirm("Tirar a coorte “" + co.nome + "” do curso “" + cu.nome + "”?\n\n" + (x.usuarios ? num(x.usuarios) + " pessoa(s) entraram no curso por essa coorte e perdem a inscrição (notas e progresso podem se perder). " : "") + "Se a ideia é só pausar o acesso, use Desativar.")) return;
    if(await mdPedir("desvincular_coorte", cid, "Tirar " + co.nome + " de " + cu.nome, {instancia_id: iid, coorte_id: x.coorte_id})){ toastPd("Pedido enviado. O Moodle tira a coorte em até 1 minuto."); mdReabrir(); }
    return; }
  const rm = t.closest("[data-md-remover]"); if(rm){
    const id = +rm.dataset.mdRemover, c = mdCoorte(id), us = [...MD.sel];
    if(!us.length || !confirm("Tirar " + us.length + " pessoa(s) da coorte “" + c.nome + "”? Elas perdem o acesso aos cursos que essa coorte libera.")) return;
    if(await mdPedir("remover_membros", id, "Tirar " + us.length + " pessoa(s) de " + c.nome, {usuarios: us})){ MD.sel = new Set(); toastPd("Pedido enviado. O Moodle tira as pessoas em até 1 minuto."); mdPintarMembros(id); }
    return; }
  const ca = t.closest("[data-md-cancelar]"); if(ca){ const {error} = await sb.rpc("moodle_pedido_cancelar", {p_id: +ca.dataset.mdCancelar}); if(error) return toastPd(error.message); await mdCarregarPedidos(); $("dlg").close(); render(true); toastPd("Pedido cancelado."); return; }
  const rp = t.closest("[data-md-repetir]"); if(rp){ const p = MD.ped.find(x => x.id === +rp.dataset.mdRepetir); if(p && await mdPedir(p.tipo, p.alvo_id, p.resumo, p.dados)){ $("dlg").close(); render(true); toastPd("Pedido enviado de novo."); } return; }
});
document.addEventListener("change", e => {
  const t = e.target;
  if(t.closest("[data-md-exc]")){ st.f.mexc = t.checked; render(true); return; }
  if(t.closest("[data-md-meus]")){ st.f.meus = t.checked; render(true); return; }
  if(t.closest("[data-md-vsync]")){ st.f.msync = t.checked; render(true); return; }
  const s = t.closest("[data-md-sel]"); if(s){ const id = +s.dataset.mdSel; s.checked ? MD.sel.add(id) : MD.sel.delete(id); const b = document.querySelector("[data-md-remover]"); if(b){ b.disabled = !MD.sel.size; b.textContent = "Tirar " + (MD.sel.size || "") + " selecionado(s)"; } return; }
  if(t.name === "como" && t.closest("[data-md-salvar-curso]")){ const cp = t.value === "copiar"; const f = t.closest("form"); f.querySelector("[data-md-modelo]").hidden = !cp; const r = f.querySelector("[data-md-resumo]"); if(r) r.hidden = cp; return; }
  if(t.name === "modelo_id" && t.closest("[data-md-salvar-curso]")){ const c = mdCurso(t.value), f = t.closest("form"); if(c){ if(!f.nome.value) f.nome.value = c.nome + " (cópia)"; if(!f.categoria_id.value) f.categoria_id.value = c.categoria_id; } }
});
document.addEventListener("input", e => {
  const vb = e.target.closest("[data-md-vbusca]"); if(vb){ const sel = vb.parentElement.querySelector("select"), q = norm(vb.value); [...sel.options].forEach(o => { o.hidden = !!q && !norm(o.textContent).includes(q); }); return; }
  const q = e.target.closest("[data-md-qm]"); if(q){ MD.qm = q.value; const id = +document.querySelector(".md-coorte").dataset.id; clearTimeout(mdPintarMembros.t); mdPintarMembros.t = setTimeout(() => { mdPintarMembros(id); const n = document.querySelector("[data-md-qm]"); if(n){ n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 200); }
});
document.addEventListener("submit", async e => {
  const f = e.target;
  if(f.matches("[data-md-salvar-curso]")){
    e.preventDefault(); const modo = f.dataset.mdSalvarCurso, v = mdForm(f);
    const d = {nome: v.nome.trim(), nome_curto: v.nome_curto.trim(), id_number: (v.id_number || "").trim(), categoria_id: +v.categoria_id || null, inicio: v.inicio || "", fim: v.fim || "", visivel: !!f.visivel.checked};
    if(d.fim && d.inicio && d.fim < d.inicio) return toastPd("O fim precisa ser depois do início.");
    let ok;
    if(modo === "editar"){
      const c = mdCurso(f.dataset.id), mud = {};
      ["nome", "nome_curto", "id_number", "inicio", "fim"].forEach(k => { if(String(d[k] || "") !== String(c[k] || "")) mud[k] = d[k]; });
      if(d.categoria_id !== c.categoria_id) mud.categoria_id = d.categoria_id;
      if(d.visivel !== !!c.visivel) mud.visivel = d.visivel;
      if((v.resumo || "").trim() !== mdTxt(c.resumo)) mud.resumo = (v.resumo || "").trim().replace(/\n/g, "<br>");
      if(!Object.keys(mud).length) return toastPd("Nada foi alterado.");
      ok = await mdPedir("editar_curso", c.id, "Alterar " + c.nome, mud);
    } else {
      const copiar = modo === "copiar" || (f.como && f.como.value === "copiar");
      if(copiar){ d.modelo_id = +v.modelo_id; if(!d.modelo_id) return toastPd("Escolha o curso modelo."); }
      else d.resumo = (v.resumo || "").trim().replace(/\n/g, "<br>");
      ok = await mdPedir(copiar ? "copiar_curso" : "criar_curso", null, (copiar ? "Copiar " + ((mdCurso(d.modelo_id) || {}).nome || "") + " como " : "Criar ") + d.nome, d);
    }
    if(ok){ $("dlg").close(); render(true); toastPd("Pedido enviado. O Moodle recebe em até 1 minuto (cópias levam alguns minutos)."); }
    return;
  }
  if(f.matches("[data-md-salvar-coorte]")){
    e.preventDefault(); const id = f.dataset.mdSalvarCoorte, v = mdForm(f);
    const d = {nome: v.nome.trim(), id_number: (v.id_number || "").trim(), descricao: (v.descricao || "").trim().replace(/\n/g, "<br>"), visivel: !!f.visivel.checked, duracao_dias: v.duracao_dias === "" ? "" : String(Math.max(0, parseInt(v.duracao_dias, 10) || 0))};
    let ok;
    if(id){ const c = mdCoorte(id);
      if(d.nome === c.nome && d.id_number === (c.id_number || "") && (v.descricao || "").trim() === mdTxt(c.descricao) && d.visivel === !!c.visivel && String(d.duracao_dias) === String(c.duracao_dias || "")) return toastPd("Nada foi alterado.");
      if((v.descricao || "").trim() === mdTxt(c.descricao)) d.descricao = c.descricao || ""; // mantém a formatação original
      ok = await mdPedir("editar_coorte", +id, "Alterar coorte " + c.nome, d);
    } else ok = await mdPedir("criar_coorte", null, "Criar coorte " + d.nome, d);
    if(ok){ $("dlg").close(); render(true); toastPd("Pedido enviado. O Moodle recebe em até 1 minuto."); }
    return;
  }
  if(f.matches("[data-md-vincular]")){
    e.preventDefault(); const [modo, alvo] = f.dataset.mdVincular.split(":"), outro = +f.alvo.value; if(!outro) return toastPd("Escolha " + (modo === "curso" ? "a coorte." : "o curso."));
    const cid = modo === "curso" ? +alvo : outro, coid = modo === "curso" ? outro : +alvo, cu = mdCurso(cid), co = mdCoorte(coid);
    if(!confirm((modo === "curso" ? "Colocar a coorte “" + co.nome + "” no curso “" + cu.nome + "”?" : "Colocar o curso “" + cu.nome + "” na coorte “" + co.nome + "”?") + "\n\nOs " + num(co.qtd_membros) + " membros da coorte passam a ter o curso (inscritos como estudantes).")) return;
    if(await mdPedir("vincular_coorte", cid, modo === "curso" ? "Colocar " + co.nome + " em " + cu.nome : "Colocar " + cu.nome + " na coorte " + co.nome, {coorte_id: coid, criar_grupo: !!f.criar_grupo.checked})){ toastPd("Pedido enviado. Em até 1 minuto os membros da coorte estão no curso."); mdReabrir(); }
    return;
  }
  if(f.matches("[data-md-incluir]")){
    e.preventDefault(); const id = +f.dataset.mdIncluir, c = mdCoorte(id);
    const emails = [...new Set(String(f.emails.value).split(/[\s,;]+/).map(x => x.trim().toLowerCase()).filter(Boolean))];
    const ruins = emails.filter(x => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));
    if(ruins.length) return toastPd("E-mail inválido: " + ruins.slice(0, 3).join(", "));
    const ja = new Set((MD.membros[id] || []).map(x => String(x.email || "").toLowerCase()));
    const novos = emails.filter(x => !ja.has(x));
    if(!novos.length) return toastPd("Todas essas pessoas já estão na coorte.");
    if(await mdPedir("incluir_membros", id, "Incluir " + novos.length + " pessoa(s) em " + c.nome, {emails: novos})){ f.reset(); toastPd((emails.length - novos.length ? (emails.length - novos.length) + " já estavam na coorte. " : "") + "Pedido enviado: " + novos.length + " pessoa(s) entram em até 1 minuto."); }
  }
});
