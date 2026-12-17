/* ---------- Pedagógico: projetos, produção e agenda de gravações ----------
   Base própria do CORA Wainer (Supabase): ped_projetos, ped_gravacoes, ped_registros, ped_etapas.
   Ver: educacional.pedagogico (ou educacional.cora). Editar projetos: educacional.pedagogico_editar.
   Marcar e editar gravações: educacional.gravacoes_editar (ou pedagogico_editar).
   Cada gravação marcada, mudada ou cancelada vai sozinha para o Google Agenda do estúdio (Edge Function gravacoes-google). */
const PD = {proj: null, grav: null, etapas: null, vista: "semana", ref: null, mod: "", verTudo: false, aval: false, tipo: null, sit: "ativos"};
const pdPodeProj = () => EU && P.tem(EU.permissoes, "educacional.pedagogico_editar");
const pdPodeGrav = () => EU && (P.tem(EU.permissoes, "educacional.gravacoes_editar") || pdPodeProj());
const CAMPOS = ["convite", "orientacao", "ebook", "materiais", "gravacao", "edicao", "publicacao", "liberado"];
const SITUACOES = ["Não iniciado", "Em produção", "Pausado", "Concluído", "Cancelado"];
const TIPOS = ["Pós-Graduação", "Especialização", "Formação", "Extensão", "Wainer Play"];
const ST_GRAV = {Agendada: ["a", "Agendada"], Confirmada: ["v", "Confirmada"], Realizada: ["v", "Realizada"], Reagendada: ["", "Reagendada"], Cancelada: ["r", "Cancelada"]};
const isoD = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const dISO = s => { if(!s) return null; const [a, m, d] = String(s).slice(0, 10).split("-"); return new Date(+a, m - 1, +d); };
const fdc = s => { const d = dISO(s); return d ? d.toLocaleDateString("pt-BR", {day: "2-digit", month: "2-digit", year: "2-digit"}) : "—"; };
const pdHm = t => t ? String(t).slice(0, 5) : "";
const HOJE = isoD(hoje);

async function pdCarregar(forcar){
  if(PD.proj && !forcar) return;
  const ler = async (t, ordem) => { let out = [], de = 0; for(;;){ const {data, error} = await sb.from(t).select("*").order(ordem).range(de, de + 999); if(error) throw error; out = out.concat(data); if(data.length < 1000) break; de += 1000; } return out; };
  const [pr, gr, et] = await Promise.all([ler("ped_projetos", "titulo"), ler("ped_gravacoes", "data"), ler("ped_etapas", "ordem")]);
  PD.proj = pr; PD.grav = gr; PD.etapas = et;
}
const projDe = id => (PD.proj || []).find(p => p.id === id);
function pdEtapasDe(p){
  const l = (PD.etapas || []).filter(e => e.ativo && e.tipo_produto === p.tipo_produto).sort((a, b) => a.ordem - b.ordem);
  return l.length ? l : (PD.etapas || []).filter(e => e.ativo && e.tipo_produto === "Pós-Graduação").sort((a, b) => a.ordem - b.ordem);
}
function etapaAtual(p){ const l = pdEtapasDe(p); const i = l.findIndex(e => !p[e.campo + "_em"]); return {lista: l, atual: i < 0 ? null : l[i], feitas: i < 0 ? l.length : l.filter(e => p[e.campo + "_em"]).length}; }
const gravsDe = id => (PD.grav || []).filter(g => g.projeto_id === id).sort((a, b) => (a.data + (a.inicio || "")).localeCompare(b.data + (b.inicio || "")));
const ativaG = g => g.status === "Agendada" || g.status === "Confirmada";
const proximaG = id => gravsDe(id).find(g => ativaG(g) && g.data >= HOJE);
const atrasado = p => p.prazo_producao && p.prazo_producao < HOJE && !p.liberado_em && !["Concluído", "Cancelado"].includes(p.situacao);
const nomeCurso = id => id ? cursoNome(id) : "";
function pdAviso(){ return '<div class="aviso pd-aviso"><b>Lugar oficial do pedagógico.</b> Projetos e gravações agora são editados aqui no CORA Wainer' + (pdPodeGrav() ? '' : ' (seu grupo só vê; para editar, peça a permissão em Configurações gerais)') + '. A planilha "Gerenciamento dos projetos pedagógicos" e o Pedagógico do CORA ficam só para consulta.</div>'; }
function pdBarraEtapa(p){ const e = etapaAtual(p), pct = e.lista.length ? Math.round(e.feitas / e.lista.length * 100) : 0;
  return '<div class="pd-et"><b>' + esc(e.atual ? e.atual.nome : "Concluída") + '</b><i><em style="width:' + pct + '%"></em></i><small>' + e.feitas + '/' + e.lista.length + '</small></div>'; }

/* conflitos: duas gravações presenciais (estúdio) no mesmo horário, ou o mesmo professor em dois lugares */
function conflitos(lista){
  const c = {}, at = lista.filter(ativaG);
  for(let i = 0; i < at.length; i++) for(let j = i + 1; j < at.length; j++){
    const a = at[i], b = at[j]; if(a.data !== b.data) continue;
    const sobre = (a.inicio || "09:00") < (b.fim || "17:00") && (b.inicio || "09:00") < (a.fim || "17:00"); if(!sobre) continue;
    const estudio = a.modalidade === "Presencial" && b.modalidade === "Presencial";
    const prof = a.professor && b.professor && norm(a.professor) === norm(b.professor) && a.projeto_id !== b.projeto_id;
    if(estudio || prof){ const m = estudio ? "Choque no estúdio" : "Professor em duas gravações"; (c[a.id] = c[a.id] || []).push(m); (c[b.id] = c[b.id] || []).push(m); }
  }
  return c;
}

/* ================= Projetos ================= */
async function telaPedProjetos(m){
  await pdCarregar();
  m.innerHTML += pdAviso();
  let l = PD.proj.filter(p => (PD.aval || p.categoria !== "Avaliação"));
  if(PD.sit === "ativos") l = l.filter(p => ["Não iniciado", "Em produção", "Pausado"].includes(p.situacao)); else if(PD.sit) l = l.filter(p => p.situacao === PD.sit);
  if(st.f.pdtipo) l = l.filter(p => p.tipo_produto === st.f.pdtipo);
  if(st.f.pdcurso) l = l.filter(p => p.curso_id === st.f.pdcurso);
  const ativos = PD.proj.filter(p => p.situacao === "Em produção");
  const em30 = isoD(new Date(hoje.getTime() + 30 * 864e5));
  const prox30 = PD.grav.filter(g => ativaG(g) && g.data >= HOJE && g.data <= em30);
  const venc = PD.proj.filter(atrasado), semData = ativos.filter(p => { const e = etapaAtual(p); return e.atual && CAMPOS.indexOf(e.atual.campo) <= CAMPOS.indexOf("gravacao") && !proximaG(p.id) && !p.gravacao_em; });
  if(st.filtro === "venc") l = l.filter(atrasado); else if(st.filtro === "semdata") l = l.filter(p => semData.includes(p)); else if(st.filtro === "prod") l = l.filter(p => p.situacao === "Em produção");
  l = l.filter(p => busca({t: p.titulo, p: p.professores, c: nomeCurso(p.curso_id), m: p.modulo, i: p.id}, st.q));
  l.sort((a, b) => (SITUACOES.indexOf(a.situacao) - SITUACOES.indexOf(b.situacao)) || String(a.prazo_producao || "9").localeCompare(String(b.prazo_producao || "9")) || a.titulo.localeCompare(b.titulo));
  LISTA = l; ABRIR = null;
  m.innerHTML += kpis([{v: ativos.length, n: "Em produção", filtro: "prod"}, {v: prox30.length, n: "Gravações nos próximos 30 dias", d: "abre a agenda", tom: "ok", link: 1},
    {v: venc.length, n: "Com prazo vencido", filtro: "venc", tom: venc.length ? "mau" : ""}, {v: semData.length, n: "Sem gravação marcada", d: "ainda vão gravar", filtro: "semdata", tom: semData.length ? "atencao" : ""}]).replace(/<div class="kpi ok"/, '<a href="#ped-gravacoes" class="kpi ok" style="text-decoration:none"').replace(/(abre a agenda<\/small>)<\/div>/, "$1</a>")
    + '<div class="bar"><input type="search" id="q" placeholder="Buscar projeto, professor, curso" value="' + esc(st.q) + '">'
    + '<select class="sel" data-pdf="pdtipo"><option value="">Tipo: todos</option>' + TIPOS.map(t => '<option' + (st.f.pdtipo === t ? ' selected' : '') + '>' + esc(t) + '</option>').join("") + '</select>'
    + '<select class="sel" data-pdf="pdcurso"><option value="">Curso: todos</option>' + unicos(PD.proj, "curso_id").map(c => '<option value="' + esc(c) + '"' + (st.f.pdcurso === c ? ' selected' : '') + '>' + esc(nomeCurso(c)) + '</option>').join("") + '</select>'
    + '<select class="sel" data-pdsit><option value="ativos"' + (PD.sit === "ativos" ? ' selected' : '') + '>Em andamento</option><option value=""' + (!PD.sit ? ' selected' : '') + '>Todas as situações</option>' + SITUACOES.map(s => '<option' + (PD.sit === s ? ' selected' : '') + '>' + s + '</option>').join("") + '</select>'
    + '<label class="pd-ck"><input type="checkbox" data-pdaval' + (PD.aval ? ' checked' : '') + '> Avaliações</label>'
    + (pdPodeProj() ? '<button class="btn primary" type="button" data-pd-novoproj>+ Novo projeto</button>' : '') + '</div>'
    + '<div class="tblw"><table class="dt pd-tab"><thead><tr><th>Projeto</th><th>Professor</th><th>Etapa</th><th>Próxima gravação</th><th>Prazo</th><th>Situação</th></tr></thead><tbody>'
    + (l.length ? l.map(p => { const g = proximaG(p.id);
      return '<tr data-pd-proj="' + esc(p.id) + '"><td><b>' + esc(p.titulo) + '</b><div class="hint">' + esc([p.tipo_produto, nomeCurso(p.curso_id)].filter(Boolean).join(" · ")) + '</div></td><td>' + esc(p.professores || "—") + '</td><td>' + pdBarraEtapa(p) + '</td>'
        + '<td>' + (g ? '<b>' + fdc(g.data) + '</b><div class="hint">' + pdHm(g.inicio) + (g.fim ? '–' + pdHm(g.fim) : '') + ' · ' + esc(g.modalidade) + '</div>' : '<span class="hint">—</span>') + '</td>'
        + '<td>' + (p.prazo_producao ? '<span class="' + (atrasado(p) ? 'pd-venc' : '') + '">' + fdc(p.prazo_producao) + '</span>' : '<span class="hint">—</span>') + '</td><td>' + pill(p.situacao) + '</td></tr>'; }).join("")
      : '<tr><td colspan="6" class="hint" style="padding:18px">Nenhum projeto com esses filtros.</td></tr>') + '</tbody></table></div>';
}

/* ficha do projeto */
async function fichaProjeto(id, aba){
  await pdCarregar(); const p = projDe(id); if(!p) return;
  const {data: regs} = await sb.from("ped_registros").select("*").eq("projeto_id", id).order("quando", {ascending: false}).limit(200);
  const e = etapaAtual(p), pode = pdPodeProj(), gs = gravsDe(id), cf = conflitos(PD.grav);
  const campo = (k, rot, tipo, extra) => '<label>' + rot + (tipo === "area" ? '<textarea name="' + k + '" rows="3"' + (pode ? '' : ' disabled') + '>' + esc(p[k] || "") + '</textarea>' : tipo === "sel" ? '<select name="' + k + '"' + (pode ? '' : ' disabled') + '>' + extra + '</select>' : '<input name="' + k + '" type="' + (tipo || "text") + '" value="' + esc(p[k] ?? "") + '"' + (pode ? '' : ' disabled') + '>') + '</label>';
  const ops = (l, v, vazio) => (vazio ? '<option value="">' + vazio + '</option>' : '') + l.map(x => Array.isArray(x) ? '<option value="' + esc(x[0]) + '"' + (x[0] === v ? ' selected' : '') + '>' + esc(x[1]) + '</option>' : '<option' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>').join("");
  const cursos = (D.cursos || []).map(c => [c.IDCurso, c.NomeCurso || c.IDCurso]).sort((a, b) => String(a[1]).localeCompare(String(b[1]), "pt-BR"));
  $("dlg").innerHTML = '<div class="dlg pd-ficha"><div class="pd-cab"><div><h2>' + esc(p.titulo) + '</h2><p class="hint" style="margin:2px 0 0">' + esc([p.tipo_produto, nomeCurso(p.curso_id), p.professores].filter(Boolean).join(" · ")) + '</p></div>'
    + (pode ? '<select class="sel" data-pd-sit="' + esc(id) + '">' + ops(SITUACOES, p.situacao) + '</select>' : pill(p.situacao)) + '<button class="pd-x" type="button" data-fechar="1" aria-label="Fechar">×</button></div>'
    + '<h3 class="pd-h3">Etapas da produção' + (p.etapas_inferidas ? ' <small class="hint">· datas das etapas já feitas vieram da importação (aproximadas)</small>' : '') + '</h3>'
    + '<ol class="pd-steps">' + e.lista.map((et, i) => { const d = p[et.campo + "_em"], atual = e.atual && e.atual.id === et.id;
      return '<li class="' + (d ? 'ok' : atual ? 'atual' : '') + '"><button type="button" ' + (pode ? 'data-pd-etapa="' + esc(et.campo) + '"' : 'disabled') + ' title="' + esc(et.descricao || "") + '"><span class="n">' + (d ? '✓' : i + 1) + '</span><b>' + esc(et.nome) + '</b><small>' + (d ? fdc(d) : esc(et.responsavel || "")) + '</small></button></li>'; }).join("") + '</ol>'
    + (pode ? '<p class="hint pd-dica">Clique numa etapa para marcar como feita hoje (ou desmarcar). A etapa Gravação se marca sozinha quando todas as gravações ficam realizadas.</p>' : '')
    + '<div class="pd-abas" role="tablist">' + [["grav", "Gravações (" + gs.filter(g => g.status !== "Reagendada" && g.status !== "Cancelada").length + ")"], ["dados", "Dados do projeto"], ["hist", "Histórico (" + (regs || []).length + ")"]].map(([k, n]) => '<button type="button" role="tab" data-pd-aba="' + k + '" aria-selected="' + ((aba || "grav") === k) + '">' + n + '</button>').join("") + '</div>'
    // gravações
    + '<section data-pd-painel="grav"' + ((aba || "grav") === "grav" ? '' : ' hidden') + '>' + (pdPodeGrav() ? '<div class="pd-acoes"><button class="btn primary" type="button" data-pd-novagrav="' + esc(id) + '">+ Marcar gravação</button></div>' : '')
    + (gs.length ? '<div class="pd-glista">' + gs.map(g => cartaoGrav(g, cf[g.id], true)).join("") + '</div>' : '<p class="hint">Nenhuma gravação marcada ainda.</p>') + '</section>'
    // dados
    + '<section data-pd-painel="dados"' + (aba === "dados" ? '' : ' hidden') + '><form class="pd-form" data-pd-salvarproj="' + esc(id) + '"><div class="pd-g2">'
    + campo("titulo", "Título") + campo("curso_id", "Curso", "sel", ops(cursos, p.curso_id, "—")) + campo("tipo_produto", "Tipo de produto", "sel", ops(TIPOS, p.tipo_produto, "—")) + campo("categoria", "Categoria", "sel", ops(["Disciplina", "Curso", "Avaliação", "Atividade", "Live", "Outro"], p.categoria))
    + campo("professores", "Professor(es)") + campo("contatos", "Contatos") + campo("carga_horaria", "Carga horária (h)", "number") + campo("responsavel", "Assistente responsável")
    + campo("modalidade", "Modelo de gravação", "sel", ops(["Presencial", "Remota"], p.modalidade, "—")) + campo("turno", "Turno", "sel", ops(["Manhã", "Tarde", "Integral"], p.turno, "—"))
    + campo("prazo_producao", "Prazo (Moodle / lançamento)", "date") + campo("lancamento", "Data de lançamento", "date") + campo("prazo_contrato", "Fim do contrato", "date") + campo("modulo", "Módulo")
    + campo("link_drive", "Pasta no Drive", "url") + campo("link_moodle", "Link do Moodle / Wainer Play", "url") + '</div>' + campo("observacoes", "Observações", "area")
    + '<div class="pd-links">' + (p.link_drive ? '<a href="' + esc(p.link_drive) + '" target="_blank" rel="noopener">Abrir pasta ↗</a>' : '') + (p.link_moodle ? '<a href="' + esc(p.link_moodle) + '" target="_blank" rel="noopener">Abrir no Moodle ↗</a>' : '') + '</div>'
    + (pode ? '<div class="pd-acoes"><button class="btn" type="button" data-pd-apagarproj="' + esc(id) + '">Apagar projeto</button><button class="btn primary" type="submit">Salvar dados</button></div>' : '')
    + '<p class="hint">Origem: ' + esc(p.origem || "portal") + (p.atualizado_por ? ' · última alteração por ' + esc(p.atualizado_por) + ' em ' + new Date(p.atualizado_em).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}) : '') + ' · código ' + esc(p.id) + '</p></form></section>'
    // histórico
    + '<section data-pd-painel="hist"' + (aba === "hist" ? '' : ' hidden') + '>' + (pode || pdPodeGrav() ? '<form class="pd-nota" data-pd-nota="' + esc(id) + '"><textarea name="texto" rows="2" placeholder="Anotar um contato, combinado ou pendência…" required></textarea><button class="btn primary" type="submit">Anotar</button></form>' : '')
    + '<ol class="pd-hist">' + (regs || []).map(r => '<li><span class="pill">' + esc(r.tipo) + '</span><div><p>' + esc(r.texto) + '</p><small>' + new Date(r.quando).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit"}) + ' · ' + esc(r.autor || "") + '</small></div></li>').join("") + '</ol></section>'
    + '</div>';
  if(!$("dlg").open) $("dlg").showModal();
}

/* ================= Produção (kanban) ================= */
async function telaPedProducao(m){
  await pdCarregar();
  m.innerHTML += pdAviso();
  const tipos = TIPOS.filter(t => PD.proj.some(p => p.tipo_produto === t && p.categoria !== "Avaliação" && ["Não iniciado", "Em produção", "Pausado"].includes(p.situacao)));
  if(!PD.tipo || !tipos.includes(PD.tipo)) PD.tipo = tipos[0] || "Pós-Graduação";
  const ps = PD.proj.filter(p => p.tipo_produto === PD.tipo && p.categoria !== "Avaliação" && ["Não iniciado", "Em produção", "Pausado"].includes(p.situacao) && busca({t: p.titulo, p: p.professores, c: nomeCurso(p.curso_id)}, st.q));
  const et = pdEtapasDe({tipo_produto: PD.tipo});
  let h = '<div class="bar"><input type="search" id="q" placeholder="Buscar no kanban" value="' + esc(st.q) + '">' + tipos.map(t => '<button class="chip" type="button" data-pd-tipo="' + esc(t) + '" aria-pressed="' + (t === PD.tipo) + '">' + esc(t) + ' <span class="hint">' + PD.proj.filter(p => p.tipo_produto === t && p.categoria !== "Avaliação" && ["Não iniciado", "Em produção", "Pausado"].includes(p.situacao)).length + '</span></button>').join("") + '</div>';
  h += '<div class="pd-kanban">' + et.map(e => {
    const l = ps.filter(p => { const a = etapaAtual(p).atual; return a && a.campo === e.campo; });
    return '<div class="col"><h3>' + esc(e.nome) + '<span>' + l.length + '</span></h3><div class="hint" style="margin:-4px 4px 4px">' + esc(e.responsavel || "") + '</div>' + l.map(p => { const g = proximaG(p.id);
      return '<div class="kc pd-kc' + (atrasado(p) ? ' atraso' : '') + (p.situacao === "Pausado" ? ' pd-pausa' : '') + '" data-pd-proj="' + esc(p.id) + '"><b>' + esc(p.titulo) + '</b><span>' + esc(p.professores || "sem professor") + '</span><span>' + esc(nomeCurso(p.curso_id) || "") + '</span>'
        + (g ? '<span class="pd-kg">🎬 ' + fdc(g.data) + ' · ' + pdHm(g.inicio) + '</span>' : '') + (p.prazo_producao ? '<span class="' + (atrasado(p) ? 'pd-venc' : '') + '">Prazo ' + fdc(p.prazo_producao) + '</span>' : '') + (p.situacao === "Pausado" ? '<span>⏸ Pausado</span>' : '')
        + (pdPodeProj() ? '<button class="pd-avanca" type="button" data-pd-avancar="' + esc(p.id) + '">Concluir etapa ›</button>' : '') + '</div>'; }).join("") + '</div>'; }).join("") + '</div>';
  m.innerHTML += h;
}

/* ================= Agenda de gravações ================= */
function cartaoGrav(g, cf, comData){
  const p = projDe(g.projeto_id) || {titulo: "(projeto apagado)"}, [tom, rot] = ST_GRAV[g.status] || ["", g.status], passou = ativaG(g) && g.data < HOJE;
  return '<button type="button" class="pd-g ' + (g.modalidade === "Remota" ? 'rem' : 'pres') + (cf ? ' conf' : '') + (passou ? ' passou' : '') + (/Reagendada|Cancelada/.test(g.status) ? ' off' : '') + '" data-pd-grav="' + esc(g.id) + '">'
    + '<span class="pd-gh">' + (comData ? '<b>' + fdc(g.data) + '</b> · ' : '') + pdHm(g.inicio) + (g.fim ? '–' + pdHm(g.fim) : '') + ' <span class="pill ' + tom + '">' + rot + '</span>' + (g.google_evento_id ? '<span class="pd-goo" title="No Google Agenda do estúdio">G</span>' : g.google_erro ? '<span class="pd-goo erro" title="' + esc(g.google_erro) + '">G!</span>' : '') + '</span>'
    + '<b class="pd-gt">' + esc(p.titulo) + '</b><span class="pd-gs">' + esc([g.professor, g.modalidade === "Remota" ? "Remota" : (g.local || "Estúdio")].filter(Boolean).join(" · ")) + '</span>'
    + (cf ? '<span class="pd-alerta">⚠ ' + esc([...new Set(cf)].join(" · ")) + '</span>' : '') + (passou ? '<span class="pd-alerta">Já passou: marque se aconteceu</span>' : '') + '</button>';
}
async function telaPedGravacoes(m){
  await pdCarregar();
  m.innerHTML += pdAviso();
  if(!PD.ref) PD.ref = new Date(hoje);
  const ref = PD.ref, cf = conflitos(PD.grav);
  let vis = PD.grav.filter(g => (PD.verTudo || !/Reagendada|Cancelada/.test(g.status)) && (!PD.mod || g.modalidade === PD.mod));
  if(st.q) vis = vis.filter(g => { const p = projDe(g.projeto_id) || {}; return busca({t: p.titulo, p: g.professor, c: nomeCurso(p.curso_id), o: g.operador}, st.q); });
  const pend = PD.grav.filter(g => ativaG(g) && g.data < HOJE);
  // período
  let ini, fim, rotulo;
  if(PD.vista === "mes"){ ini = new Date(ref.getFullYear(), ref.getMonth(), 1); fim = new Date(ref.getFullYear(), ref.getMonth() + 1, 0); rotulo = mesNome(ini); }
  else if(PD.vista === "lista"){ ini = new Date(ref); fim = new Date(ref.getTime() + 89 * 864e5); rotulo = "Próximos 90 dias a partir de " + ini.toLocaleDateString("pt-BR"); }
  else { ini = new Date(ref); ini.setDate(ini.getDate() - ((ini.getDay() + 6) % 7)); fim = new Date(ini.getTime() + 6 * 864e5); rotulo = "Semana de " + ini.toLocaleDateString("pt-BR", {day: "numeric", month: "short"}) + " a " + fim.toLocaleDateString("pt-BR", {day: "numeric", month: "short", year: "numeric"}); }
  const I = isoD(ini), F = isoD(fim), noPer = vis.filter(g => g.data >= I && g.data <= F);
  const porDia = {}; noPer.forEach(g => (porDia[g.data] = porDia[g.data] || []).push(g)); Object.values(porDia).forEach(l => l.sort((a, b) => String(a.inicio || "").localeCompare(String(b.inicio || ""))));
  const nConf = Object.keys(cf).length, sem = PD.grav.filter(g => ativaG(g) && g.data >= HOJE).length;
  let h = kpis([{v: sem, n: "Gravações marcadas", d: "de hoje em diante", tom: "ok"}, {v: PD.grav.filter(g => ativaG(g) && g.data >= HOJE && g.modalidade === "Presencial").length, n: "No estúdio (presenciais)"},
    {v: pend.length, n: "Já passaram sem confirmar", tom: pend.length ? "atencao" : ""}, {v: nConf, n: "Com choque de horário", tom: nConf ? "mau" : ""}]);
  if(pend.length) h += '<details class="pd-pend"' + (PD.pendAberto ? ' open' : '') + '><summary><b>⚠ ' + pend.length + (pend.length > 1 ? ' gravações já passaram' : ' gravação já passou') + ' e continua' + (pend.length > 1 ? 'm' : '') + ' como agendada' + (pend.length > 1 ? 's' : '') + '.</b> <span>Ver e marcar o que aconteceu</span></summary><div class="pd-glista">' + pend.map(g => '<div class="pd-pl">' + cartaoGrav(g, cf[g.id], true) + (pdPodeGrav() ? '<span class="pd-rap"><button class="btn" type="button" data-pd-rapido="' + esc(g.id) + '" data-st="Realizada">✓ Realizada</button><button class="btn" type="button" data-pd-reagendar="' + esc(g.id) + '">Reagendar</button></span>' : '') + '</div>').join("") + '</div></details>';
  h += '<div class="bar pd-agbar"><span class="pd-nav"><button class="btn" type="button" data-pd-mov="-1" aria-label="Anterior">‹</button><button class="btn" type="button" data-pd-mov="0">Hoje</button><button class="btn" type="button" data-pd-mov="1" aria-label="Próximo">›</button></span><b class="pd-per">' + esc(rotulo) + '</b>'
    + ["semana", "mes", "lista"].map(v => '<button class="chip" type="button" data-pd-vista="' + v + '" aria-pressed="' + (PD.vista === v) + '">' + {semana: "Semana", mes: "Mês", lista: "Lista"}[v] + '</button>').join("")
    + '<select class="sel" data-pdmod><option value="">Presencial e remota</option><option' + (PD.mod === "Presencial" ? ' selected' : '') + '>Presencial</option><option' + (PD.mod === "Remota" ? ' selected' : '') + '>Remota</option></select>'
    + '<label class="pd-ck"><input type="checkbox" data-pdtudo' + (PD.verTudo ? ' checked' : '') + '> Reagendadas e canceladas</label>'
    + '<input type="search" id="q" placeholder="Buscar" value="' + esc(st.q) + '" style="min-width:160px;flex:1">'
    + (pdPodeGrav() ? '<button class="btn" type="button" data-pd-google title="Envia de novo as gravações para o Google Agenda do estúdio">↻ Google Agenda</button><button class="btn primary" type="button" data-pd-novagrav="">+ Marcar gravação</button>' : '') + '</div>';
  if(PD.vista === "mes"){
    const g0 = new Date(ini); g0.setDate(g0.getDate() - ((g0.getDay() + 6) % 7)); let cel = '';
    for(let d = new Date(g0), n = 0; n < 42; n++, d.setDate(d.getDate() + 1)){ const k = isoD(d), l = (porDia[k] || []); if(n >= 35 && d > fim) break;
      cel += '<div class="pd-mc' + (d.getMonth() !== ini.getMonth() ? ' fora' : '') + (k === HOJE ? ' hoje' : '') + '"><span class="pd-md">' + d.getDate() + '</span>' + l.slice(0, 3).map(g => { const p = projDe(g.projeto_id) || {};
        return '<button type="button" class="pd-mi ' + (g.modalidade === "Remota" ? 'rem' : 'pres') + (cf[g.id] ? ' conf' : '') + '" data-pd-grav="' + esc(g.id) + '">' + pdHm(g.inicio) + ' ' + esc(String(p.titulo || "").slice(0, 34)) + '</button>'; }).join("") + (l.length > 3 ? '<button type="button" class="pd-mais" data-pd-dia="' + k + '">+' + (l.length - 3) + '</button>' : '') + '</div>'; }
    h += '<div class="pd-mes">' + ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"].map(x => '<span class="pd-dw">' + x + '</span>').join("") + cel + '</div>';
  } else if(PD.vista === "lista"){
    const dias = Object.keys(porDia).sort();
    h += dias.length ? dias.map(k => '<h3 class="pd-dia">' + esc((s => s[0].toUpperCase() + s.slice(1))(dISO(k).toLocaleDateString("pt-BR", {weekday: "long", day: "numeric", month: "long"}))) + '</h3><div class="pd-glista">' + porDia[k].map(g => cartaoGrav(g, cf[g.id])).join("") + '</div>').join("") : '<div class="vazio-grande"><b>Nenhuma gravação nos próximos 90 dias</b><span>Use "+ Marcar gravação" para agendar.</span></div>';
  } else {
    let cols = ''; for(let i = 0; i < 7; i++){ const d = new Date(ini.getTime() + i * 864e5), k = isoD(d), l = porDia[k] || []; if(i === 6 && !l.length) continue;
      cols += '<div class="pd-dcol' + (k === HOJE ? ' hoje' : '') + '"><h3>' + esc(d.toLocaleDateString("pt-BR", {weekday: "short"}).replace(".", "")) + ' <b>' + d.getDate() + '</b></h3>' + (l.length ? l.map(g => cartaoGrav(g, cf[g.id])).join("") : '<p class="hint pd-livre">Livre</p>') + (pdPodeGrav() ? '<button type="button" class="pd-addd" data-pd-novagrav="" data-pd-data="' + k + '">+ marcar</button>' : '') + '</div>'; }
    h += '<div class="pd-semana">' + cols + '</div>';
  }
  h += '<p class="hint pd-leg"><span class="pd-sw pres"></span>Presencial (estúdio) <span class="pd-sw rem"></span>Remota · <span class="pd-goo">G</span> já está no Google Agenda do estúdio (agendaestudio@wainerpsicologia.com.br)</p>';
  LISTA = []; ABRIR = null;
  m.innerHTML += h;
}

/* formulário de gravação (marcar, editar, reagendar) */
function formGrav(g, opts){
  opts = opts || {}; const novo = !g || opts.reagendar;
  const base = g || {projeto_id: opts.projeto || "", data: opts.data || HOJE, inicio: "09:00", fim: "12:00", modalidade: "Presencial", local: "Estúdio Wainer", status: "Agendada"};
  const proj = projDe(base.projeto_id);
  const ativos = PD.proj.filter(p => p.categoria !== "Avaliação" && (["Não iniciado", "Em produção", "Pausado"].includes(p.situacao) || p.id === base.projeto_id)).sort((a, b) => (a.tipo_produto || "").localeCompare(b.tipo_produto || "") || a.titulo.localeCompare(b.titulo));
  const grupos = {}; ativos.forEach(p => (grupos[p.tipo_produto || "Outros"] = grupos[p.tipo_produto || "Outros"] || []).push(p));
  const pode = pdPodeGrav(), dis = pode ? '' : ' disabled';
  $("dlg").innerHTML = '<div class="dlg pd-ficha"><div class="pd-cab"><div><h2>' + (opts.reagendar ? 'Reagendar gravação' : novo ? 'Marcar gravação' : 'Gravação') + '</h2>' + (opts.reagendar ? '<p class="hint" style="margin:2px 0 0">A de ' + fdc(g.data) + ' fica como "Reagendada" no histórico e sai do Google Agenda; a nova entra no lugar.</p>' : '') + '</div><button class="pd-x" type="button" data-fechar="1" aria-label="Fechar">×</button></div>'
    + '<form class="pd-form" data-pd-salvargrav="' + esc(novo ? "" : g.id) + '"' + (opts.reagendar ? ' data-de="' + esc(g.id) + '"' : '') + '>'
    + '<label>Projeto<select name="projeto_id" required' + dis + (opts.reagendar ? ' disabled' : '') + '><option value="">Escolha…</option>' + Object.entries(grupos).map(([t, l]) => '<optgroup label="' + esc(t) + '">' + l.map(p => '<option value="' + esc(p.id) + '"' + (p.id === base.projeto_id ? ' selected' : '') + '>' + esc(p.titulo + (p.professores ? " · " + p.professores : "")) + '</option>').join("") + '</optgroup>').join("") + '</select></label>'
    + '<div class="pd-g2"><label>Data<input name="data" type="date" required value="' + esc(opts.reagendar ? "" : base.data) + '"' + dis + '></label>'
    + '<div class="pd-turnos"><span>Horário</span><div>' + [["Manhã", "09:00", "12:00"], ["Tarde", "13:00", "17:00"], ["Integral", "09:00", "17:00"]].map(([n, a, b]) => '<button type="button" class="chip" data-pd-turno="' + a + '|' + b + '"' + dis + '>' + n + '</button>').join("") + '</div>'
    + '<div class="pd-hh"><input name="inicio" type="time" required value="' + esc(pdHm(base.inicio)) + '"' + dis + '><span>às</span><input name="fim" type="time" required value="' + esc(pdHm(base.fim)) + '"' + dis + '></div></div></div>'
    + (novo && !opts.reagendar ? '<label>Outros dias da mesma gravação <small class="hint">(opcional; o mesmo horário em cada dia)</small><input name="mais" type="text" placeholder="ex.: 21/12/2026, 22/12/2026"' + dis + '></label>' : '')
    + '<div class="pd-g2"><label>Modelo<select name="modalidade"' + dis + '>' + ["Presencial", "Remota"].map(x => '<option' + (x === base.modalidade ? ' selected' : '') + '>' + x + '</option>').join("") + '</select></label>'
    + '<label>Local<input name="local" value="' + esc(base.local || "") + '" placeholder="Estúdio Wainer"' + dis + '></label>'
    + '<label>Professor(es)<input name="professor" value="' + esc(base.professor || (proj && proj.professores) || "") + '"' + dis + '></label>'
    + '<label>Operador da gravação<input name="operador" value="' + esc(base.operador || "") + '"' + dis + '></label>'
    + '<label>Editor<input name="editor" value="' + esc(base.editor || "") + '"' + dis + '></label>'
    + '<label>Situação<select name="status"' + dis + '>' + Object.keys(ST_GRAV).map(x => '<option' + (x === (opts.reagendar ? "Agendada" : base.status) ? ' selected' : '') + '>' + x + '</option>').join("") + '</select></label></div>'
    + '<label>Observações<textarea name="observacoes" rows="2"' + dis + '>' + esc(opts.reagendar ? "" : (base.observacoes || "")) + '</textarea></label>'
    + '<div class="pd-conf" id="pd-conf" hidden></div>'
    + (!novo ? '<p class="hint">' + (g.google_evento_id ? '✓ No Google Agenda do estúdio' + (g.google_em ? ' (atualizado em ' + new Date(g.google_em).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}) + ')' : '') : g.google_erro ? '⚠ Google Agenda: ' + esc(g.google_erro) : /Reagendada|Cancelada/.test(g.status) ? 'Fora do Google Agenda (reagendada ou cancelada).' : 'Ainda não foi para o Google Agenda do estúdio.') + (g.atualizado_por ? ' · última alteração por ' + esc(g.atualizado_por) : '') + '</p>' : '')
    + (pode ? '<div class="pd-acoes">' + (!novo ? '<button class="btn" type="button" data-pd-apagargrav="' + esc(g.id) + '">Apagar</button>' + (ativaG(g) ? '<button class="btn" type="button" data-pd-reagendar="' + esc(g.id) + '">Reagendar</button>' : '') : '') + '<span style="flex:1"></span>'
      + (!novo && g.projeto_id ? '<button class="btn" type="button" data-pd-proj="' + esc(g.projeto_id) + '">Abrir projeto</button>' : '') + '<button class="btn primary" type="submit">' + (opts.reagendar ? 'Reagendar' : novo ? 'Marcar' : 'Salvar') + '</button></div>'
      : (!novo && g.projeto_id ? '<div class="pd-acoes"><span style="flex:1"></span><button class="btn" type="button" data-pd-proj="' + esc(g.projeto_id) + '">Abrir projeto</button></div>' : ''))
    + '</form></div>';
  if(!$("dlg").open) $("dlg").showModal();
  checarConflito();
}
function checarConflito(){
  const f = document.querySelector("[data-pd-salvargrav]"), box = $("pd-conf"); if(!f || !box) return;
  const v = n => f.elements[n] ? f.elements[n].value : "", eu = f.dataset.pdSalvargrav;
  const teste = {id: "__novo", projeto_id: v("projeto_id") || (f.dataset.de && (PD.grav.find(x => x.id === f.dataset.de) || {}).projeto_id), data: v("data"), inicio: v("inicio"), fim: v("fim"), modalidade: v("modalidade"), professor: v("professor"), status: "Agendada"};
  if(!teste.data){ box.hidden = true; return; }
  const outras = PD.grav.filter(g => g.id !== eu && g.id !== f.dataset.de && g.data === teste.data);
  const c = conflitos(outras.concat([teste]))["__novo"];
  box.hidden = !c; if(c){ const quem = outras.filter(o => conflitos([o, teste])[o.id]).map(o => (projDe(o.projeto_id) || {}).titulo + " (" + pdHm(o.inicio) + "–" + pdHm(o.fim) + ")");
    box.innerHTML = '⚠ <b>' + esc([...new Set(c)].join(" e ")) + '</b> com: ' + esc(quem.join("; ")) + '. Dá para salvar assim mesmo.'; }
}
const dataDeTexto = t => { const m = String(t).trim().match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/); if(!m) return null; const a = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : hoje.getFullYear(); return isoD(new Date(a, m[2] - 1, +m[1])); };

async function salvarGrav(f){
  const v = n => f.elements[n] ? f.elements[n].value.trim() : "", id = f.dataset.pdSalvargrav, de = f.dataset.de;
  const ant = de ? PD.grav.find(g => g.id === de) : null;
  const row = {projeto_id: ant ? ant.projeto_id : v("projeto_id"), data: v("data"), inicio: v("inicio"), fim: v("fim"), modalidade: v("modalidade"), local: v("local") || (v("modalidade") === "Remota" ? "Online" : "Estúdio Wainer"),
    professor: v("professor") || null, operador: v("operador") || null, editor: v("editor") || null, status: v("status"), observacoes: v("observacoes") || null,
    turno: v("fim") <= "12:00" ? "Manhã" : v("inicio") >= "13:00" ? "Tarde" : "Integral"};
  if(!row.projeto_id || !row.data) return toastPd("Escolha o projeto e a data.");
  if(row.fim <= row.inicio) return toastPd("O fim precisa ser depois do início.");
  let r;
  if(de){ // reagendar: a antiga vira Reagendada e a nova entra
    r = await sb.from("ped_gravacoes").update({status: "Reagendada", observacoes: [ant.observacoes, "Remarcada para " + fdc(row.data) + " " + row.inicio].filter(Boolean).join(" · ")}).eq("id", de);
    if(!r.error) r = await sb.from("ped_gravacoes").insert(Object.assign(row, {observacoes: [row.observacoes, "Remarcada de " + fdc(ant.data)].filter(Boolean).join(" · "), origem: "portal"}));
  } else if(id) r = await sb.from("ped_gravacoes").update(row).eq("id", id);
  else {
    const datas = [row.data].concat(v("mais").split(/[,;\s]+/).filter(Boolean).map(dataDeTexto).filter(Boolean));
    r = await sb.from("ped_gravacoes").insert([...new Set(datas)].map(d => Object.assign({}, row, {data: d, origem: "portal"})));
  }
  if(r.error) return toastPd("Não consegui salvar: " + r.error.message);
  await pdCarregar(true); $("dlg").close(); render(true);
  toastPd(de ? "Gravação reagendada." : id ? "Gravação salva." : "Gravação marcada. Ela vai para o Google Agenda do estúdio em instantes.");
  setTimeout(async () => { await pdCarregar(true); if(atual === "ped-gravacoes" && !$("dlg").open) render(true); }, 6000); // traz o "G" do Google
}
function toastPd(t){ let el = $("pd-toast"); if(!el){ el = document.createElement("div"); el.id = "pd-toast"; el.className = "pd-toast"; document.body.appendChild(el); } el.textContent = t; el.hidden = false; clearTimeout(toastPd.h); toastPd.h = setTimeout(() => el.hidden = true, 3200); return false; }

/* ---------- eventos ---------- */
document.addEventListener("click", async e => {
  const t = e.target;
  const pj = t.closest("[data-pd-proj]"); if(pj && !t.closest("[data-pd-avancar]")){ e.stopPropagation(); fichaProjeto(pj.dataset.pdProj); return; }
  const gv = t.closest("[data-pd-grav]"); if(gv){ e.stopPropagation(); formGrav(PD.grav.find(g => g.id === gv.dataset.pdGrav)); return; }
  const ng = t.closest("[data-pd-novagrav]"); if(ng){ formGrav(null, {projeto: ng.dataset.pdNovagrav, data: ng.dataset.pdData}); return; }
  const rg = t.closest("[data-pd-reagendar]"); if(rg){ formGrav(PD.grav.find(g => g.id === rg.dataset.pdReagendar), {reagendar: true}); return; }
  const tu = t.closest("[data-pd-turno]"); if(tu){ const [a, b] = tu.dataset.pdTurno.split("|"), f = tu.closest("form"); f.elements.inicio.value = a; f.elements.fim.value = b; checarConflito(); return; }
  const ab = t.closest("[data-pd-aba]"); if(ab){ const d = ab.closest(".dlg"); d.querySelectorAll("[data-pd-aba]").forEach(x => x.setAttribute("aria-selected", String(x === ab))); d.querySelectorAll("[data-pd-painel]").forEach(x => x.hidden = x.dataset.pdPainel !== ab.dataset.pdAba); return; }
  const et = t.closest("[data-pd-etapa]"); if(et){ const f = t.closest(".dlg").querySelector("[data-pd-salvarproj]"), id = f.dataset.pdSalvarproj, p = projDe(id), c = et.dataset.pdEtapa + "_em";
    const upd = {[c]: p[c] ? null : HOJE}; if(!p[c] && p.situacao === "Não iniciado") upd.situacao = "Em produção";
    const ets = pdEtapasDe(p); if(!p[c] && ets.every(x => x.campo === et.dataset.pdEtapa || p[x.campo + "_em"])) upd.situacao = "Concluído";
    const {error} = await sb.from("ped_projetos").update(upd).eq("id", id); if(error) return toastPd("Não consegui marcar: " + error.message);
    await pdCarregar(true); fichaProjeto(id, "grav"); render(true); return; }
  const av = t.closest("[data-pd-avancar]"); if(av){ e.stopPropagation(); const p = projDe(av.dataset.pdAvancar), a = etapaAtual(p).atual; if(!a) return;
    const upd = {[a.campo + "_em"]: HOJE}; if(p.situacao === "Não iniciado") upd.situacao = "Em produção"; if(etapaAtual(Object.assign({}, p, upd)).atual === null) upd.situacao = "Concluído";
    const {error} = await sb.from("ped_projetos").update(upd).eq("id", p.id); if(error) return toastPd("Não consegui avançar: " + error.message);
    await pdCarregar(true); render(true); toastPd("“" + a.nome + "” concluída."); return; }
  const tp = t.closest("[data-pd-tipo]"); if(tp){ PD.tipo = tp.dataset.pdTipo; render(true); return; }
  const vi = t.closest("[data-pd-vista]"); if(vi){ PD.vista = vi.dataset.pdVista; render(true); return; }
  const mv = t.closest("[data-pd-mov]"); if(mv){ const n = +mv.dataset.pdMov, r = PD.ref;
    PD.ref = n === 0 ? new Date(hoje) : PD.vista === "mes" ? new Date(r.getFullYear(), r.getMonth() + n, 1) : new Date(r.getTime() + n * (PD.vista === "lista" ? 90 : 7) * 864e5); render(true); return; }
  const di = t.closest("[data-pd-dia]"); if(di){ PD.vista = "semana"; PD.ref = dISO(di.dataset.pdDia); render(true); return; }
  const ra = t.closest("[data-pd-rapido]"); if(ra){ const {error} = await sb.from("ped_gravacoes").update({status: ra.dataset.st}).eq("id", ra.dataset.pdRapido); if(error) return toastPd(error.message); await pdCarregar(true); render(true); toastPd("Marcada como realizada."); return; }
  const ap = t.closest("[data-pd-apagargrav]"); if(ap){ if(!confirm("Apagar esta gravação? Ela sai também do Google Agenda do estúdio. Para guardar no histórico, prefira mudar a situação para Cancelada.")) return;
    const {error} = await sb.from("ped_gravacoes").delete().eq("id", ap.dataset.pdApagargrav); if(error) return toastPd(error.message); await pdCarregar(true); $("dlg").close(); render(true); toastPd("Gravação apagada."); return; }
  const apj = t.closest("[data-pd-apagarproj]"); if(apj){ if(!confirm("Apagar este projeto com as gravações e o histórico dele? Não dá para desfazer. Para tirar da lista sem apagar, mude a situação para Cancelado.")) return;
    const {error} = await sb.from("ped_projetos").delete().eq("id", apj.dataset.pdApagarproj); if(error) return toastPd(error.message); await pdCarregar(true); $("dlg").close(); render(true); toastPd("Projeto apagado."); return; }
  if(t.closest("[data-pd-novoproj]")){
    const id = "PED-" + Date.now().toString(36).toUpperCase();
    const {error} = await sb.from("ped_projetos").insert({id, titulo: "Novo projeto", situacao: "Não iniciado", origem: "portal"}); if(error) return toastPd(error.message);
    await pdCarregar(true); render(true); fichaProjeto(id, "dados"); setTimeout(() => { const i = document.querySelector('[data-pd-salvarproj] [name=titulo]'); if(i){ i.focus(); i.select(); } }, 80); return; }
  if(t.closest("[data-pd-google]")){ const b = t.closest("[data-pd-google]"); b.disabled = true; b.textContent = "Enviando…";
    try{ const {data, error} = await sb.functions.invoke("gravacoes-google", {body: {todos: true}}); if(error) throw error;
      toastPd(data && data.configurado === false ? "O Google Agenda do estúdio ainda não foi ligado (falta a chave da conta de serviço no Supabase)." : data && data.erro ? data.erro : "Google Agenda do estúdio: " + (data.gravada || 0) + " enviadas, " + (data.removida || 0) + " retiradas" + (data.erro ? ", " + data.erro + " com erro" : "") + ".");
      await pdCarregar(true); render(true);
    }catch(err){ toastPd("Não consegui falar com o Google: " + (err.message || err)); b.disabled = false; b.textContent = "↻ Google Agenda"; } return; }
}, true);
document.addEventListener("submit", async e => {
  const f = e.target;
  if(f.matches("[data-pd-salvargrav]")){ e.preventDefault(); const b = f.querySelector("[type=submit]"); b.disabled = true; await salvarGrav(f); b.disabled = false; return; }
  if(f.matches("[data-pd-salvarproj]")){ e.preventDefault(); const id = f.dataset.pdSalvarproj, upd = {};
    ["titulo", "curso_id", "tipo_produto", "categoria", "professores", "contatos", "carga_horaria", "responsavel", "modalidade", "turno", "prazo_producao", "lancamento", "prazo_contrato", "modulo", "link_drive", "link_moodle", "observacoes"].forEach(k => { const x = f.elements[k]; if(x) upd[k] = x.value.trim() === "" ? null : x.value.trim(); });
    if(!upd.titulo) return toastPd("O projeto precisa de um título.");
    const {error} = await sb.from("ped_projetos").update(upd).eq("id", id); if(error) return toastPd("Não consegui salvar: " + error.message);
    await pdCarregar(true); render(true); fichaProjeto(id, "dados"); toastPd("Dados salvos."); return; }
  if(f.matches("[data-pd-nota]")){ e.preventDefault(); const id = f.dataset.pdNota, texto = f.elements.texto.value.trim(); if(!texto) return;
    const {error} = await sb.from("ped_registros").insert({projeto_id: id, texto, tipo: "Anotação", autor: (EU && EU.email) || null}); if(error) return toastPd(error.message);
    fichaProjeto(id, "hist"); return; }
}, true);
document.addEventListener("change", async e => {
  const t = e.target;
  if(t.matches("[data-pdf]")){ st.f[t.dataset.pdf] = t.value; render(true); return; }
  if(t.matches("[data-pdsit]")){ PD.sit = t.value; render(true); return; }
  if(t.matches("[data-pdaval]")){ PD.aval = t.checked; render(true); return; }
  if(t.matches("[data-pdmod]")){ PD.mod = t.value; render(true); return; }
  if(t.matches("[data-pdtudo]")){ PD.verTudo = t.checked; render(true); return; }
  if(t.matches("[data-pd-sit]")){ const id = t.dataset.pdSit; const {error} = await sb.from("ped_projetos").update({situacao: t.value}).eq("id", id); if(error) return toastPd(error.message); await pdCarregar(true); render(true); toastPd("Situação: " + t.value + "."); return; }
  if(t.closest("[data-pd-salvargrav]")){ checarConflito(); if(t.name === "modalidade"){ const l = t.form.elements.local; if(l && (!l.value || /^(Online|Estúdio Wainer)$/.test(l.value))) l.value = t.value === "Remota" ? "Online" : "Estúdio Wainer"; }
    if(t.name === "projeto_id"){ const p = projDe(t.value), pr = t.form.elements.professor; if(p && pr && !pr.value) pr.value = p.professores || ""; } }
}, true);
document.addEventListener("toggle", e => { if(e.target.matches && e.target.matches("details.pd-pend")) PD.pendAberto = e.target.open; }, true);
document.addEventListener("input", e => { if(e.target.closest && e.target.closest("[data-pd-salvargrav]") && /^(inicio|fim|data)$/.test(e.target.name)) checarConflito(); }, true);

Object.assign(TELAS, {"ped-projetos": telaPedProjetos, "ped-producao": telaPedProducao, "ped-gravacoes": telaPedGravacoes});
