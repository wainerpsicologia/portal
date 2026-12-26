/* ---------- Moodle › Uso dos alunos ----------
   Indicadores de comportamento dos alunos no Moodle: tempo até o primeiro acesso depois da inscrição, até a primeira atividade
   concluída e até concluir o curso; progresso; quem parou; se entrar na primeira semana muda a conclusão; movimento por dia e hora.
   Dados pela RPC moodle_indicadores(p_dias, p_tipo, p_curso) (SQL em supabase/sql/moodle_uso.sql), alimentada pelo ramo
   "Uso" do fluxo n8n 9Cu389eplyLuEDBG com o plugin local_wainercohort 1.3.0 (get_usage e get_activity). Ver: educacional.moodle. */
const MUS = {dias: 365, tipo: "", curso: "", dados: null, chave: "", em: 0, todos: false};
const MUS_DIAS = [[90, "90 dias"], [180, "6 meses"], [365, "1 ano"], [730, "2 anos"]];
const DOW = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const musD = v => v === null || v === undefined ? "—" : (Number(v) < 1 ? "menos de 1 dia" : String(Number(v).toLocaleString("pt-BR", {maximumFractionDigits: 1})) + (Number(v) === 1 ? " dia" : " dias"));
const musN = v => v === null || v === undefined ? "—" : Number(v).toLocaleString("pt-BR", {maximumFractionDigits: 1});

// colunas simples: [[rótulo, valor, cor?], ...]
function musColunas(l, unidade){
  const m = Math.max(1, ...l.map(x => x[1])), tot = l.reduce((s, x) => s + x[1], 0);
  return '<div class="mpn-cols" style="grid-template-columns:repeat(' + l.length + ',minmax(0,1fr))">' + l.map(x => '<div class="mpn-col" title="' + esc(x[0] + ": " + num(x[1]) + " " + (unidade || "") + " (" + mpnPct(x[1], tot) + ")") + '"><b>' + mpnPct(x[1], tot) + '</b>'
    + '<i><em style="height:' + Math.max(1, x[1] / m * 100) + '%;background:' + (x[2] || "var(--dado-1)") + '"></em></i><span>' + esc(x[0]) + '</span></div>').join("") + '</div>';
}
// linha das pessoas por dia
function musLinha(l){
  if(l.length < 2) return '<p class="hint">Ainda sem dias suficientes.</p>';
  const W = 1100, H = 220, pl = 40, pb = 22, pt = 8, max = Math.max(1, ...l.map(x => x.usuarios));
  const x = i => pl + i * (W - pl - 6) / (l.length - 1), y = v => pt + (H - pt - pb) * (1 - v / max);
  const pts = l.map((d, i) => x(i).toFixed(1) + "," + y(d.usuarios).toFixed(1)).join(" ");
  const marcas = [0, Math.round(max / 2), max];
  const dm = s => { const [a, m, d] = String(s).split("-"); return d + "/" + m; };
  const passo = Math.max(1, Math.ceil(l.length / 8));
  return '<div class="mus-linha-w"><svg class="mus-linha" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Pessoas por dia nos últimos ' + l.length + ' dias">'
    + marcas.map(v => '<line x1="' + pl + '" x2="' + (W - 6) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="mus-grade"/><text x="' + (pl - 6) + '" y="' + (y(v) + 4) + '" class="mus-eixo" text-anchor="end">' + num(v) + '</text>').join("")
    + '<polygon points="' + pl + ',' + y(0) + ' ' + pts + ' ' + x(l.length - 1) + ',' + y(0) + '" class="mus-area"/>'
    + '<polyline points="' + pts + '" class="mus-traco"/>'
    + l.map((d, i) => (i % passo === 0 ? '<text x="' + x(i) + '" y="' + (H - 6) + '" class="mus-eixo" text-anchor="middle">' + dm(d.dia) + '</text>' : '')
      + '<rect x="' + (x(i) - (W - pl) / l.length / 2) + '" y="' + pt + '" width="' + ((W - pl) / l.length) + '" height="' + (H - pt - pb) + '" class="mus-alvo"><title>' + esc(dm(d.dia) + " (" + DOW[new Date(d.dia + "T12:00").getDay()] + "): " + num(d.usuarios) + " pessoas · " + num(d.acoes) + " ações") + '</title></rect>').join("")
    + '</svg></div>';
}
// mapa de calor dia da semana × hora (média de pessoas por hora)
function musCalor(l){
  if(!l.length) return '<p class="hint">Ainda sem movimento registrado.</p>';
  const v = {}; l.forEach(x => v[x.dow + "-" + x.hora] = x.usuarios);
  const max = Math.max(1, ...l.map(x => x.usuarios));
  let h = '<div class="mus-calor"><span></span>' + Array.from({length: 24}, (_, i) => '<small>' + (i % 3 === 0 ? i + "h" : "") + '</small>').join("");
  [1, 2, 3, 4, 5, 6, 0].forEach(d => { h += '<b>' + DOW[d] + '</b>';
    for(let i = 0; i < 24; i++){ const n = v[d + "-" + i] || 0, p = n / max;
      h += '<i title="' + esc(DOW[d] + " às " + i + "h: média de " + num(n) + " pessoas") + '" style="background:' + (n ? 'color-mix(in srgb, var(--dado-1) ' + Math.round(12 + p * 88) + '%, var(--surface))' : 'var(--surface-2)') + '"></i>'; } });
  return h + '</div><div class="mus-calor-leg"><span>menos</span><i style="background:color-mix(in srgb, var(--dado-1) 15%, var(--surface))"></i><i style="background:color-mix(in srgb, var(--dado-1) 50%, var(--surface))"></i><i style="background:var(--dado-1)"></i><span>mais pessoas</span></div>';
}
function musComparar(s){
  const pc = (a, b) => b ? Math.round(a / b * 100) : 0;
  const rc = pc(s.rapido_conc, s.rapido_n), lc = pc(s.lento_conc, s.lento_n);
  const linha = (rot, v, cor, det) => '<div class="mus-cmp-l"><span>' + esc(rot) + '</span><i><em style="width:' + Math.max(1, v) + '%;background:var(' + cor + ')"></em></i><b>' + v + '%</b><small>' + det + '</small></div>';
  const vezes = lc ? (rc / lc) : 0;
  return '<p class="mus-frase">' + (s.rapido_n && s.lento_n ? (vezes >= 1.2 ? 'Quem entra no curso na <b>primeira semana</b> conclui <b>' + vezes.toLocaleString("pt-BR", {maximumFractionDigits: 1}) + ' vezes mais</b> do que quem demora.' : vezes && vezes <= 0.8 ? 'Entrar na primeira semana não aumentou a conclusão neste recorte.' : 'A conclusão é parecida entre quem entra na primeira semana e quem demora.') : 'Ainda faltam inscrições com mais de 30 dias para comparar.') + '</p>'
    + '<h4 class="mus-h4">Concluíram o curso</h4>'
    + linha("Entraram na 1ª semana", rc, "--ok", num(s.rapido_conc) + " de " + num(s.rapido_n))
    + linha("Demoraram ou nunca entraram", lc, "--atencao", num(s.lento_conc) + " de " + num(s.lento_n))
    + '<h4 class="mus-h4">Progresso médio nas atividades</h4>'
    + linha("Entraram na 1ª semana", Math.round(s.rapido_prog || 0), "--ok", "")
    + linha("Demoraram ou nunca entraram", Math.round(s.lento_prog || 0), "--atencao", "");
}

TELAS["moodle-uso"] = async m => {
  await mdCarregar();
  const chave = MUS.dias + "|" + MUS.tipo + "|" + MUS.curso;
  if(!MUS.dados || MUS.chave !== chave || Date.now() - MUS.em > 5 * 60e3){
    const {data, error} = await sb.rpc("moodle_indicadores", {p_dias: MUS.dias, p_tipo: MUS.tipo || null, p_curso: MUS.curso ? +MUS.curso : null});
    if(error) throw error;
    MUS.dados = data; MUS.chave = chave; MUS.em = Date.now();
  }
  const D = MUS.dados;
  if(!D.tem_dados){
    m.innerHTML += '<div class="painel mus-vazio"><h3>Os indicadores de uso começam a aparecer quando o plugin do Moodle for atualizado</h3>'
      + '<p>Para medir o comportamento dos alunos, o Cora precisa de dados que o Moodle não entrega pelas funções padrão: quando a pessoa foi colocada no curso, quando entrou nele pela primeira vez e quando concluiu cada atividade. '
      + 'A versão 1.3.0 do plugin da Wainer no Moodle traz esses dados; depois de instalada, a leitura roda todo dia às 5h10.</p>'
      + '<p><b>O que vai aparecer aqui:</b></p><ul>'
      + '<li>Tempo médio e típico até o primeiro acesso depois da inscrição, e quantos nunca entram</li>'
      + '<li>Tempo até concluir a primeira atividade e até concluir o curso (por tipo de curso: extensão, formação, pós…)</li>'
      + '<li>Progresso dos alunos nas atividades e quem parou há mais de 30 dias sem concluir</li>'
      + '<li>Se quem entra na primeira semana conclui mais do que quem demora</li>'
      + '<li>Pessoas na plataforma por dia (últimos 90 dias) e os dias e horários de mais movimento</li></ul></div>';
    return;
  }
  const pa = D.primeiro_acesso, pat = D.primeira_atividade, co = D.conclusao, pr = D.progresso;
  const tipos = (D.tipos || []).map(t => t.tipo);
  const cursos = D.cursos || [];

  m.innerHTML += '<div class="mpn-topo"><div class="mpn-per" role="group" aria-label="Inscrições feitas nos últimos">' + MUS_DIAS.map(([d, r]) => '<button type="button" class="chip" data-mus-dias="' + d + '" aria-pressed="' + (MUS.dias === d) + '">' + r + '</button>').join("") + '</div>'
    + '<div class="mus-filtros"><select class="sel" data-mus-tipo="1"><option value="">Todos os tipos de curso</option>' + tipos.map(t => '<option' + (t === MUS.tipo ? ' selected' : '') + '>' + esc(t) + '</option>').join("") + '</select>'
    + (MUS.curso || cursos.length ? '<select class="sel" data-mus-curso="1"><option value="">Todos os cursos</option>' + cursos.map(c => '<option value="' + c.id + '"' + (String(c.id) === MUS.curso ? ' selected' : '') + '>' + esc(c.nome) + '</option>').join("") + '</select>' : '') + '</div></div>'
    + '<p class="hint mus-nota">Inscrições feitas nos últimos ' + esc((MUS_DIAS.find(x => x[0] === MUS.dias) || [0, MUS.dias + " dias"])[1]) + ' (' + num(D.inscricoes) + (D.nao_abertos ? '; ' + num(D.nao_abertos) + ' em módulos que ainda não abriram ficaram de fora' : '') + '). O tempo conta a partir de quando o curso ou módulo abriu para a pessoa: a liberação do acesso ou, se depois, quando 5% dos colegas que entraram no mesmo mês começaram a acessar. Salas de envio de documentação não entram. "Típico" é a mediana: metade dos alunos leva menos que isso. Lido do Moodle ' + esc(mdData(D.lido_em)) + '.</p>'

    + '<div class="mus-kpis">'
    + '<div class="mus-k"><span>Até o primeiro acesso</span><b>' + musD(pa.mediana) + '</b><small>típico · média ' + musD(pa.media) + '</small></div>'
    + '<div class="mus-k mau"><span>Nunca acessaram</span><b>' + mpnPct(D.nunca, D.inscricoes) + '</b><small>' + num(D.nunca) + ' inscrições</small></div>'
    + '<div class="mus-k"><span>Até a primeira atividade concluída</span><b>' + musD(pat.mediana) + '</b><small>típico · média ' + musD(pat.media) + '</small></div>'
    + '<div class="mus-k"><span>Até concluir o curso</span><b>' + musD(co.mediana) + '</b><small>típico · ' + num(co.n) + ' conclusões registradas</small></div>'
    + '<div class="mus-k ok"><span>Concluíram</span><b>' + mpnPct(co.concluiram, co.taxa_base) + '</b><small>das inscrições com mais de 30 dias</small></div>'
    + '<div class="mus-k"><span>Progresso médio</span><b>' + (pr.media === null ? "—" : musN(pr.media) + "%") + '</b><small>das atividades com conclusão</small></div>'
    + '<div class="mus-k atencao"><span>Pararam há mais de 30 dias</span><b>' + num(D.parados) + '</b><small>sem concluir e com acesso liberado</small></div>'
    + '</div>'

    + '<div class="dois mpn-dois">'
    + '<div class="painel"><h3>Quanto tempo levam para entrar no curso</h3><p class="hint mpn-sub">Dias entre a liberação do acesso e o primeiro acesso</p>'
    + musColunas([["No mesmo dia", pa.faixas[0], "var(--ok)"], ["1 a 2 dias", pa.faixas[1], "var(--ok)"], ["3 a 6 dias", pa.faixas[2], "var(--dado-1)"], ["7 a 14 dias", pa.faixas[3], "var(--atencao)"], ["15 a 29 dias", pa.faixas[4], "var(--atencao)"], ["30 dias ou mais", pa.faixas[5], "var(--critico)"]], "alunos") + '</div>'
    + '<div class="painel"><h3>Até onde os alunos chegam</h3><p class="hint mpn-sub">Parte das atividades concluída por inscrição</p>'
    + (pr.faixas ? musColunas([["Nenhuma", pr.faixas[0], "var(--critico)"], ["Até 25%", pr.faixas[1], "var(--atencao)"], ["25 a 50%", pr.faixas[2], "var(--atencao)"], ["50 a 75%", pr.faixas[3], "var(--dado-1)"], ["75 a 99%", pr.faixas[4], "var(--dado-1)"], ["Tudo", pr.faixas[5], "var(--ok)"]], "inscrições") : '<p class="hint">Os cursos deste recorte não têm atividades com conclusão.</p>') + '</div>'
    + '</div>'

    + '<div class="dois mpn-dois">'
    + '<div class="painel"><h3>Entrar na primeira semana faz diferença?</h3><p class="hint mpn-sub">Inscrições com mais de 30 dias</p>' + musComparar(D.semana) + '</div>'
    + '<div class="painel"><h3>Dias e horários de mais movimento</h3><p class="hint mpn-sub">Média de pessoas na plataforma por hora, últimos 60 dias</p>' + musCalor(D.mov_horas || []) + '</div>'
    + '</div>'

    + '<div class="painel mus-bloco"><h3>Pessoas na plataforma por dia</h3><p class="hint mpn-sub">Últimos 90 dias · passe o mouse para ver o dia</p>' + musLinha(D.mov_dias || []) + '</div>';

  const pt = D.por_tipo || [];
  if(pt.length > 1 && !MUS.tipo){
    m.innerHTML += '<div class="mpn-sec"><h3>Por tipo de curso</h3></div><div class="pd-tab">' + tabelaHtml([
      ["Tipo de curso", x => '<b>' + esc(x.tipo) + '</b>'], ["Inscrições", x => num(x.n), 1],
      ["Até o 1º acesso (típico)", x => musD(x.mediana_acesso), 1], ["Nunca acessaram", x => x.nunca === null ? "—" : musN(x.nunca) + "%", 1],
      ["Progresso médio", x => x.progresso === null ? '—' : mpnBarraPct(x.progresso, 100)], ["Até concluir (típico)", x => musD(x.mediana_conclusao), 1]], pt).replace(/class="lin/g, 'class="mpn-sem-clique lin') + '</div>';
  }
  const lc = MUS.todos ? cursos : cursos.slice(0, 15);
  LISTA = lc; ABRIR = x => { if(mdCurso(x.id)) mdFichaCurso(x.id); };
  m.innerHTML += '<div class="mpn-sec"><h3>Por curso</h3><small class="hint">cursos com pelo menos 3 inscrições no período</small></div><div class="pd-tab">' + tabelaHtml([
      ["Curso", x => '<b>' + esc(x.nome) + '</b><br><small class="hint">' + esc(x.tipo) + ' · ' + num(x.atividades) + ' atividades</small>'], ["Inscrições", x => num(x.n), 1],
      ["Até o 1º acesso (típico)", x => musD(x.mediana_acesso), 1], ["Nunca acessaram", x => x.nunca ? '<span class="mpn-nunca">' + num(x.nunca) + '</span>' : '0', 1],
      ["Progresso médio", x => x.progresso === null ? '—' : mpnBarraPct(x.progresso, 100)], ["Concluíram", x => num(x.concluiram), 1], ["Até concluir (típico)", x => musD(x.mediana_conclusao), 1]], lc) + '</div>'
    + (cursos.length > 15 ? '<p><button class="btn" type="button" data-mus-todos="1">' + (MUS.todos ? 'Mostrar só os 15 primeiros' : 'Ver os ' + num(cursos.length) + ' cursos') + '</button></p>' : '');
};

document.addEventListener("click", e => {
  const d = e.target.closest("[data-mus-dias]");
  if(d){ MUS.dias = +d.dataset.musDias; render(true); return; }
  if(e.target.closest("[data-mus-todos]")){ MUS.todos = !MUS.todos; render(true); }
}, true);
document.addEventListener("change", e => {
  if(e.target.closest("[data-mus-tipo]")){ MUS.tipo = e.target.value; MUS.curso = ""; render(true); return; }
  if(e.target.closest("[data-mus-curso]")){ MUS.curso = e.target.value; render(true); }
});
