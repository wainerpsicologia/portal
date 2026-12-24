/* ---------- Moodle › Painel de números ----------
   Totais do espelho do Moodle: usuários, cursos, coortes, inscrições, acessos no período, pedidos e inconsistências.
   Dados pela RPC moodle_painel(p_dias) (SQL em supabase/sql/moodle_painel.sql), que lê as tabelas moodle_* preenchidas pelo n8n.
   O Moodle só informa o ÚLTIMO acesso de cada pessoa e de cada curso; por isso "acessaram nos últimos X dias" conta quem teve
   o último acesso dentro do período (não é a quantidade de logins). Ver: educacional.moodle. */
const MPN = {dias: 30, dados: null, carregadoDias: null, todos: false, todasCoortes: false, em: 0};
const MPN_DIAS = [[1, "24 horas"], [7, "7 dias"], [15, "15 dias"], [30, "30 dias"], [90, "90 dias"], [180, "6 meses"], [365, "1 ano"]];
const mpnPct = (a, b) => b ? Math.round(a / b * 100) + "%" : "—";

TELAS["moodle-painel"] = async m => {
  await mdCarregar();
  if(!MPN.dados || MPN.carregadoDias !== MPN.dias || Date.now() - MPN.em > 5 * 60e3){
    const {data, error} = await sb.rpc("moodle_painel", {p_dias: MPN.dias});
    if(error) throw error;
    MPN.dados = data; MPN.carregadoDias = MPN.dias; MPN.em = Date.now();
  }
  const D = MPN.dados, u = D.usuarios, c = D.cursos, co = D.coortes, i = D.inscricoes, p = D.pedidos;
  const per = MPN.dias === 1 ? "nas últimas 24 horas" : "nos últimos " + MPN.dias + " dias";
  const s = k => (D.sync || []).find(x => x.parte === k) || {};
  const novasOk = i.espelho_desde && (Date.now() - new Date(i.espelho_desde).getTime()) / 864e5 > MPN.dias;

  m.innerHTML += '<div class="mp-intro">Números do Moodle a partir do espelho que o Cora lê de hora em hora. O Moodle guarda só o <b>último acesso</b> de cada pessoa e de cada curso: '
    + '"acessaram ' + esc(per) + '" conta quem entrou pelo menos uma vez no período, não o número de entradas.</div>'
    + '<div class="mpn-topo"><div class="mpn-per" role="group" aria-label="Período">' + MPN_DIAS.map(([d, r]) => '<button type="button" class="chip" data-mpn-dias="' + d + '" aria-pressed="' + (MPN.dias === d) + '">' + r + '</button>').join("") + '</div>'
    + '<small class="hint">Usuários e cursos lidos ' + esc(mdData(s("cursos").rodou_em)) + ' · inscrições ' + esc(mdData(s("inscricoes").rodou_em)) + ' · prazos ' + esc(mdData(s("acessos").rodou_em)) + '</small></div>'

    + '<h3 class="mpn-h">Pessoas</h3>' + kpis([
      {v: u.total, n: "Usuários no Moodle", d: num(u.suspensos) + " suspensos · " + num(u.professores) + " professores ou gestores"},
      {v: u.acessaram, n: "Acessaram " + per, d: mpnPct(u.acessaram, u.total) + " dos usuários", tom: "ok"},
      {v: u.hoje, n: "Acessaram hoje"},
      {v: u.com_inscricao_ativa, n: "Alunos com inscrição ativa", d: "em pelo menos um curso"},
      {v: u.nunca, n: "Nunca acessaram", d: mpnPct(u.nunca, u.total) + " dos usuários", tom: "atencao"},
      {v: u.ligados_cora, n: "Ligados a um aluno do Cora", d: num(u.total - u.ligados_cora) + " sem cadastro ligado"}])

    + '<h3 class="mpn-h">Cursos e coortes</h3>' + kpis([
      {v: c.total, n: "Cursos", d: num(c.visiveis) + " visíveis · " + num(c.ocultos) + " ocultos · " + num(c.categorias) + " categorias"},
      {v: c.com_alunos, n: "Cursos com alunos ativos"},
      {v: c.com_acesso, n: "Cursos acessados " + per, tom: "ok"},
      {v: co.total, n: "Coortes", d: num(co.visiveis) + " visíveis · " + num(co.vazias) + " vazias"},
      {v: co.ligadas_cursos, n: "Coortes ligadas a cursos"},
      {v: co.pessoas, n: "Pessoas em coortes", d: num(co.membros) + " participações no total"}])

    + '<h3 class="mpn-h">Inscrições de alunos nos cursos</h3>' + kpis([
      {v: i.total, n: "Inscrições de alunos", d: num(i.ativas) + " ativas · " + num(i.suspensas) + " suspensas ou vencidas"},
      {v: i.acessaram, n: "Inscrições acessadas " + per, d: mpnPct(i.acessaram, i.ativas) + " das ativas", tom: "ok"},
      {v: i.ativas_sem_acesso, n: "Ativas sem acesso " + per, tom: "atencao"},
      {v: i.nunca, n: "Ativas que nunca foram acessadas", tom: "mau"},
      {v: novasOk ? i.novas : "—", n: "Inscrições novas " + per, d: novasOk ? "" : "o Cora acompanha as inscrições desde " + esc(mdDia(i.espelho_desde))}])

    + '<h3 class="mpn-h">Operação</h3>' + kpis([
      {v: p.total, n: "Pedidos ao Moodle " + per, d: num(p.feitos) + " feitos · " + num(p.erros) + " com erro", tom: p.erros ? "mau" : ""},
      {v: p.fila, n: "Pedidos na fila"},
      {v: D.inconsistencias, n: "Inconsistências abertas", tom: D.inconsistencias ? "atencao" : "ok"}])

    + '<div class="dois">' + barras("Último acesso dos usuários", (D.faixas || []).map(f => [f.rotulo, f.n]), 10)
    + barras("Coortes com mais pessoas", (D.coortes_top || []).map(x => [x.nome, x.membros]), 10) + '</div>';

  const cursos = D.cursos_top || [];
  const lc = MPN.todos ? cursos : cursos.slice(0, 15);
  LISTA = lc; ABRIR = x => { if(mdCurso(x.id)) mdFichaCurso(x.id); };
  m.innerHTML += '<h3 class="mpn-h">Cursos por acesso ' + esc(per) + '</h3><div class="pd-tab">' + tabelaHtml([
      ["Curso", x => '<b>' + esc(x.nome) + '</b>' + (x.visivel ? '' : ' <span class="pill">Oculto</span>')],
      ["Alunos ativos", x => num(x.ativas), 1],
      ["Acessaram", x => num(x.acessaram), 1],
      ["% das ativas", x => mpnPct(x.acessaram, x.ativas), 1],
      ["Nunca acessaram", x => num(x.nunca), 1],
      ["Último acesso", x => esc(mdData(x.ultimo))]], lc) + '</div>'
    + (cursos.length > 15 ? '<p><button class="btn" type="button" data-mpn-todos="1">' + (MPN.todos ? 'Mostrar só os 15 primeiros' : 'Ver os ' + num(cursos.length) + ' cursos') + '</button></p>' : '');

  const lco = MPN.todasCoortes ? (D.coortes_top || []) : (D.coortes_top || []).slice(0, 10);
  m.innerHTML += '<h3 class="mpn-h">Coortes</h3><div class="pd-tab">' + tabelaHtml([
      ["Coorte", x => '<b>' + esc(x.nome) + '</b>'],
      ["Pessoas", x => num(x.membros), 1],
      ["Acessaram " + per, x => num(x.acessaram), 1],
      ["% acessaram", x => mpnPct(x.acessaram, x.membros), 1],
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
