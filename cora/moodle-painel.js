/* ---------- Moodle › Painel de números ----------
   Visão do Moodle a partir do espelho: quem acessa, como estão as inscrições, cursos e coortes.
   Dados pela RPC moodle_painel(p_dias) (SQL em supabase/sql/moodle_painel.sql), que lê as tabelas moodle_* preenchidas pelo n8n.
   O Moodle só informa o ÚLTIMO acesso de cada pessoa e de cada curso; por isso "acessaram nos últimos X dias" conta quem teve
   o último acesso dentro do período (não é a quantidade de logins). Ver: educacional.moodle. */
const MPN = {dias: 30, dados: null, carregadoDias: null, todos: false, todasCoortes: false, em: 0};
const MPN_DIAS = [[1, "24 horas"], [7, "7 dias"], [15, "15 dias"], [30, "30 dias"], [90, "90 dias"], [180, "6 meses"], [365, "1 ano"]];
const mpnP = (a, b) => b ? a / b * 100 : 0;
const mpnPct = (a, b) => b ? (mpnP(a, b) < 1 && a ? "<1" : Math.round(mpnP(a, b))) + "%" : "—";

// anel de progresso (um valor sobre um total)
function mpnAnel(v, total, cor){
  const p = Math.min(100, mpnP(v, total)), r = 34, c = 2 * Math.PI * r;
  return '<svg class="mpn-anel" viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="' + r + '" class="mpn-anel-fundo"/>'
    + '<circle cx="42" cy="42" r="' + r + '" class="mpn-anel-v" style="stroke:var(' + cor + ');stroke-dasharray:' + (c * p / 100).toFixed(1) + ' ' + c.toFixed(1) + '"/></svg>';
}
function mpnDestaque(titulo, v, total, rotTotal, cor, href){
  return '<a class="mpn-dest" href="' + (href || "#moodle-painel") + '">' + mpnAnel(v, total, cor)
    + '<div class="mpn-dest-t"><b>' + mpnPct(v, total) + '</b><span>' + esc(titulo) + '</span>'
    + '<small>' + num(v) + ' de ' + num(total) + ' ' + esc(rotTotal) + '</small></div></a>';
}
// barra empilhada com legenda: [[rótulo, valor, token de cor, explicação], ...]
function mpnPilha(l){
  const t = l.reduce((s, x) => s + x[1], 0) || 1;
  return '<div class="mpn-pilha" role="img" aria-label="' + esc(l.map(x => x[0] + ": " + num(x[1])).join("; ")) + '">'
    + l.filter(x => x[1]).map(x => '<i style="flex-grow:' + x[1] + ';background:var(' + x[2] + ')" title="' + esc(x[0] + ": " + num(x[1]) + " (" + mpnPct(x[1], t) + ")") + '"></i>').join("") + '</div>'
    + '<div class="mpn-leg">' + l.map(x => '<div><span class="mpn-cor" style="background:var(' + x[2] + ')"></span><div><b>' + num(x[1]) + ' <em>' + mpnPct(x[1], t) + '</em></b><span>' + esc(x[0]) + '</span>'
      + (x[3] ? '<small>' + esc(x[3]) + '</small>' : '') + '</div></div>').join("") + '</div>';
}
// funil: [[rótulo, valor], ...]
function mpnFunil(l){
  const m = Math.max(1, l[0][1]);
  return '<div class="mpn-funil">' + l.map((x, k) => '<div class="mpn-f"><span>' + esc(x[0]) + '</span><i><em style="width:' + Math.max(0.6, x[1] / m * 100) + '%"></em></i>'
    + '<b>' + num(x[1]) + '</b><small>' + (k ? mpnPct(x[1], l[k - 1][1]) + ' da linha de cima' : '') + '</small></div>').join("") + '</div>';
}
// colunas do último acesso: do mais recente (mais escuro) ao mais antigo (mais claro); "nunca" em cinza
function mpnColunas(l){
  const m = Math.max(1, ...l.map(x => x.n)), tot = l.reduce((s, x) => s + x.n, 0);
  const tons = [100, 85, 70, 55, 40, 28];
  return '<div class="mpn-cols">' + l.map((x, k) => { const nunca = /Nunca/.test(x.rotulo);
    const cor = nunca ? 'var(--dado-outros)' : 'color-mix(in srgb, var(--ok) ' + (tons[k] || 28) + '%, var(--surface))';
    return '<div class="mpn-col" title="' + esc(x.rotulo + ": " + num(x.n) + " usuários (" + mpnPct(x.n, tot) + ")") + '"><b>' + num(x.n) + '</b>'
      + '<i><em style="height:' + Math.max(1, x.n / m * 100) + '%;background:' + cor + '"></em></i><span>' + esc(x.rotulo) + '</span></div>'; }).join("") + '</div>';
}
const mpnMini = (ic, v, rot, det, href, tom) => '<' + (href ? 'a href="' + href + '"' : 'div') + ' class="mpn-mini' + (tom ? " " + tom : "") + '">' + P.icon(ic)
  + '<div><b>' + (typeof v === "number" ? num(v) : esc(v)) + '</b><span>' + esc(rot) + '</span>' + (det ? '<small>' + det + '</small>' : '') + '</div></' + (href ? 'a' : 'div') + '>';
const mpnBarraPct = (a, b) => '<span class="mpn-bp"><i><em style="width:' + Math.min(100, mpnP(a, b)) + '%"></em></i><b>' + mpnPct(a, b) + '</b></span>';

TELAS["moodle-painel"] = async m => {
  await mdCarregar();
  if(!MPN.dados || MPN.carregadoDias !== MPN.dias || Date.now() - MPN.em > 5 * 60e3){
    const {data, error} = await sb.rpc("moodle_painel", {p_dias: MPN.dias});
    if(error) throw error;
    MPN.dados = data; MPN.carregadoDias = MPN.dias; MPN.em = Date.now();
  }
  const D = MPN.dados, u = D.usuarios, c = D.cursos, co = D.coortes, i = D.inscricoes, p = D.pedidos;
  const per = MPN.dias === 1 ? "nas últimas 24 horas" : "nos últimos " + (MPN_DIAS.find(x => x[0] === MPN.dias) || [0, MPN.dias + " dias"])[1];
  const s = k => (D.sync || []).find(x => x.parte === k) || {};
  const novasOk = i.espelho_desde && (Date.now() - new Date(i.espelho_desde).getTime()) / 864e5 > MPN.dias;
  const jaAcessaram = Math.max(0, i.ativas_sem_acesso - i.nunca);

  m.innerHTML += '<div class="mpn-topo"><div class="mpn-per" role="group" aria-label="Período">' + MPN_DIAS.map(([d, r]) => '<button type="button" class="chip" data-mpn-dias="' + d + '" aria-pressed="' + (MPN.dias === d) + '">' + r + '</button>').join("") + '</div>'
    + '<small class="hint">Atualizado ' + esc(mdData(s("inscricoes").rodou_em)) + ' · o Moodle guarda só o último acesso de cada pessoa, então contamos quem entrou ao menos uma vez no período</small></div>'

    // 1. destaques
    + '<div class="mpn-dests">'
    + mpnDestaque("dos usuários acessaram " + per, u.acessaram, u.total, "usuários", "--ok")
    + mpnDestaque("das inscrições ativas foram acessadas " + per, i.acessaram, i.ativas, "inscrições ativas", "--dado-1")
    + mpnDestaque("dos cursos com alunos tiveram acesso " + per, c.com_acesso, c.com_alunos, "cursos com alunos", "--dado-2", "#moodle-cursos")
    + '</div>'

    // 2. números rápidos
    + '<div class="mpn-minis">'
    + mpnMini("users", u.total, "Usuários", num(u.hoje) + " acessaram hoje")
    + mpnMini("educacional", u.com_inscricao_ativa, "Alunos com inscrição ativa", num(u.ligados_cora) + " ligados a um aluno do Cora")
    + mpnMini("book", c.total, "Cursos", num(c.visiveis) + " visíveis · " + num(c.ocultos) + " ocultos", "#moodle-cursos")
    + mpnMini("grid", co.total, "Coortes", num(co.pessoas) + " pessoas · " + num(co.vazias) + " vazias", "#moodle-coortes")
    + mpnMini("activity", p.total, "Pedidos ao Moodle " + per, p.fila ? num(p.fila) + " na fila" : (p.erros ? num(p.erros) + " com erro" : "nenhum na fila"), "#moodle-pedidos", p.erros ? "mau" : "")
    + mpnMini("alert", D.inconsistencias, "Inconsistências abertas", "CORA × Moodle", "#moodle-inconsistencias", D.inconsistencias ? "atencao" : "ok")
    + '</div>'

    // 3. inscrições + funil
    + '<div class="dois mpn-dois">'
    + '<div class="painel"><h3>Como estão as inscrições dos alunos</h3><p class="hint mpn-sub">' + num(i.total) + ' inscrições em cursos' + (novasOk ? ' · ' + num(i.novas) + ' novas ' + esc(per) : '') + '</p>'
    + mpnPilha([["Ativas e acessadas " + per, i.acessaram, "--ok", ""],
        ["Ativas, sem acesso " + per, jaAcessaram, "--atencao", "já entraram antes"],
        ["Ativas que nunca foram acessadas", i.nunca, "--critico", "a pessoa nunca abriu o curso"],
        ["Suspensas ou vencidas", i.suspensas, "--dado-outros", "sem acesso liberado"]]) + '</div>'
    + '<div class="painel"><h3>Do cadastro ao acesso</h3><p class="hint mpn-sub">Quantas pessoas chegam a cada etapa</p>'
    + mpnFunil([["Usuários no Moodle", u.total], ["Com inscrição ativa", u.com_inscricao_ativa], ["Acessaram " + per, u.acessaram], ["Acessaram hoje", u.hoje]]) + '</div>'
    + '</div>'

    // 4. último acesso + coortes
    + '<div class="dois mpn-dois">'
    + '<div class="painel"><h3>Há quanto tempo os usuários acessaram</h3><p class="hint mpn-sub">Último acesso de cada usuário, do mais recente ao mais antigo</p>' + mpnColunas(D.faixas || []) + '</div>'
    + barras("Coortes com mais pessoas", (D.coortes_top || []).map(x => [x.nome, x.membros]), 8)
    + '</div>';

  // 5. cursos
  const cursos = D.cursos_top || [];
  const filtrados = st.q ? cursos.filter(x => norm(x.nome).includes(norm(st.q))) : cursos;
  const lc = MPN.todos || st.q ? filtrados : filtrados.slice(0, 15);
  LISTA = lc; ABRIR = x => { if(mdCurso(x.id)) mdFichaCurso(x.id); };
  m.innerHTML += '<div class="mpn-sec"><h3>Cursos por acesso ' + esc(per) + '</h3><input type="search" class="mpn-busca" id="q" placeholder="Buscar curso" value="' + esc(st.q || "") + '"></div>'
    + '<div class="pd-tab">' + tabelaHtml([
      ["Curso", x => '<b>' + esc(x.nome) + '</b>' + (x.visivel ? '' : ' <span class="pill">Oculto</span>') + '<br><small class="hint">último acesso ' + esc(mdData(x.ultimo)) + '</small>'],
      ["Alunos ativos", x => num(x.ativas), 1],
      ["Acessaram", x => num(x.acessaram), 1],
      ["Acesso das ativas", x => mpnBarraPct(x.acessaram, x.ativas)],
      ["Nunca acessaram", x => x.nunca ? '<span class="mpn-nunca">' + num(x.nunca) + '</span>' : '0', 1]], lc) + '</div>'
    + (!st.q && cursos.length > 15 ? '<p><button class="btn" type="button" data-mpn-todos="1">' + (MPN.todos ? 'Mostrar só os 15 primeiros' : 'Ver os ' + num(cursos.length) + ' cursos') + '</button></p>' : '');

  // 6. coortes
  const lco = MPN.todasCoortes ? (D.coortes_top || []) : (D.coortes_top || []).slice(0, 10);
  m.innerHTML += '<div class="mpn-sec"><h3>Coortes</h3></div><div class="pd-tab">' + tabelaHtml([
      ["Coorte", x => '<b>' + esc(x.nome) + '</b>'],
      ["Pessoas", x => num(x.membros), 1],
      ["Acessaram " + per, x => num(x.acessaram), 1],
      ["Acesso", x => mpnBarraPct(x.acessaram, x.membros)],
      ["Cursos ligados", x => num(x.cursos), 1]], lco).replace(/class="lin/g, 'class="mpn-sem-clique lin') + '</div>'
    + ((D.coortes_top || []).length > 10 ? '<p><button class="btn" type="button" data-mpn-coortes="1">' + (MPN.todasCoortes ? 'Mostrar só as 10 maiores' : 'Ver as ' + num(D.coortes_top.length) + ' coortes') + '</button></p>' : '');
};

document.addEventListener("click", e => {
  const d = e.target.closest("[data-mpn-dias]");
  if(d){ MPN.dias = +d.dataset.mpnDias; render(true); return; }
  if(e.target.closest("[data-mpn-todos]")){ MPN.todos = !MPN.todos; render(true); return; }
  if(e.target.closest("[data-mpn-coortes]")){ MPN.todasCoortes = !MPN.todasCoortes; render(true); return; }
  // a tabela de coortes não abre ficha (as linhas não estão em LISTA)
  if(e.target.closest(".mpn-sem-clique")) e.stopPropagation();
}, true);
