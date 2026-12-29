/* ---------- Relacionamento com o Cliente › Quem chamar ----------
   Lista priorizada de alunos com matrícula ativa que precisam de contato, com o motivo de cada um,
   botões de WhatsApp, ligação e e-mail e o registro de cada contato (rel_contatos).
   Dados: RPC rel_quem_chamar, que lê a régua editável rel_config + rel_criterios (supabase/sql/relacionamento_criterios.sql).
   Permissão: educacional.relacionamento. As outras abas (contatos, painel, critérios) ficam em rel-area.js. */
const REL_MOT = {
  perigo: ["Perigo: matrícula antiga sem acesso", "var(--critico)"],
  nunca_acessou: ["Nunca acessou", "var(--critico)"], risco: ["Em risco no Moodle", "var(--critico-texto)"], atencao: ["Atenção no Moodle", "var(--atencao)"],
  doc_ajuste: ["Documentação com ajustes", "var(--v-laranja)"], doc_pendente: ["Documentação pendente", "var(--v-ouro)"],
  financeiro: ["Parcelas em atraso", "var(--v-roxo)"], acesso_fim: ["Acesso terminando", "var(--v-azul)"], certificar: ["Pronto para certificar", "var(--ok)"],
  abaixo_turma: ["Abaixo da média da turma", "var(--v-rosa)"], sem_retorno: ["Várias tentativas sem retorno", "var(--v-cinza)"]
};
const REL_NIVEL = {urgente: ["Urgente", "var(--critico)"], alta: ["Alta", "var(--atencao)"], media: ["Média", "var(--marca)"]};
/* mesmos campos e valores da aba COMUNICACOES_ALUNOS do CORA (o fluxo do n8n "PORTAL · Contatos com alunos ⇄ CORA" copia nos dois sentidos) */
const REL_CANAIS = ["WhatsApp", "Ligação", "E-mail", "Presencial"];
const REL_MOTIVO_CONTATO = ["Baixo engajamento", "Muitos dias sem acessar o Moodle", "Nunca acessou o Moodle", "Documentação pendente", "Parcelas em atraso", "Acesso terminando", "Pronto para certificar", "Outro"];
const REL_MOTIVO_DE = {perigo: "Muitos dias sem acessar o Moodle", abaixo_turma: "Baixo engajamento", sem_retorno: "Outro", nunca_acessou: "Nunca acessou o Moodle", risco: "Muitos dias sem acessar o Moodle", atencao: "Baixo engajamento", doc_ajuste: "Documentação pendente", doc_pendente: "Documentação pendente", financeiro: "Parcelas em atraso", acesso_fim: "Acesso terminando", certificar: "Pronto para certificar"};
const REL_MOTIVO_ALUNO = ["Não respondeu ao contato", "Falta de tempo / rotina", "Questões de saúde ou pessoais", "Questões financeiras", "Dificuldade com o Moodle ou o acesso", "Dificuldade com o conteúdo", "Outro"];
// resultado do contato em destaque no histórico (antes ficava discreto na linha de cima; chamado #35)
const relResHtml = r => r ? '<b class="rel-res">' + esc(r) + '</b>' : '';
// "Acertou os valores em aberto": a pessoa registra que o aluno quitou as parcelas atrasadas (chamado #41)
const REL_RES = ["Sem retorno do aluno", "Vai retomar os estudos", "Acesso resolvido", "Acertou os valores em aberto", "Vai pedir trancamento ou cancelamento", "Pediu para não ser contatado"];
/* equipes que chamam: cada critério tem a sua (Como definimos quem chamar); a fila filtra por equipe */
const REL_EQUIPES = {relacionamento: ["Relacionamento com o Cliente", "Educacional"], documentacao: ["Documentação e certificação", "Educacional"], cobranca: ["Cobrança", "Financeiro"]};
const relEqNome = k => (REL_EQUIPES[k] || [k || "Relacionamento com o Cliente"])[0];
// equipe da tela: escolhida (fica salva), vinda do link (?equipe=) ou, na primeira vez, pelo setor da pessoa (Financeiro = Cobrança)
function relEquipe(){
  if(st.f.equipe === undefined){ const u = new URLSearchParams(location.search).get("equipe"); st.f.equipe = REL_EQUIPES[u] ? u : (EU && EU.setor === "financeiro" ? "cobranca" : ""); }
  return st.f.equipe || "";
}
// só os motivos da equipe, com nível, pontos e último contato dessa equipe
function relDaEquipe(l, eq){
  if(!eq) return l;
  const g = (D.relCfg && D.relCfg.geral) || {peso_urgente: 100, peso_alta: 60, peso_media: 30}, pts = n => n === "urgente" ? g.peso_urgente : n === "alta" ? g.peso_alta : g.peso_media, ord = {urgente: 3, alta: 2, media: 1};
  return l.map(a => { const mt = a.motivos.filter(x => (x.equipe || "relacionamento") === eq); if(!mt.length) return null;
    const nv = mt.reduce((m, x) => ord[x.nivel] > ord[m] ? x.nivel : m, "media");
    return Object.assign({}, a, {motivos: mt, nivel: nv, prioridade: mt.reduce((t, x) => t + pts(x.nivel), 0), ultimo: (a.ultimos || {})[eq] || null,
      cursos: [...new Set(mt.map(x => x.curso).filter(Boolean))], turmas: [...new Set(mt.map(x => x.turma).filter(Boolean))]}); })
    .filter(Boolean).sort((x, y) => y.prioridade - x.prioridade || String(x.nome).localeCompare(String(y.nome), "pt-BR"));
}
/* régua editável (Como definimos quem chamar): rel_config (geral) + rel_criterios (um por motivo) */
async function relCfg(forcar){
  if(D.relCfg && !forcar) return D.relCfg;
  const [g, c] = await Promise.all([sb.from("rel_config").select("*").eq("id", 1).maybeSingle(), sb.from("rel_criterios").select("*").order("ordem")]);
  if(c.error) throw c.error;
  const cfg = {geral: g.data || {dias_fora_fila: 7, peso_urgente: 100, peso_alta: 60, peso_media: 30, categorias: []}, crit: c.data || []};
  cfg.crit.forEach(x => { if(REL_MOT[x.tipo]) REL_MOT[x.tipo][0] = x.nome; });
  return (D.relCfg = cfg);
}
const relDiasFila = () => (D.relCfg && D.relCfg.geral.dias_fora_fila) || 7; // contatado sai da fila por N dias (volta na data de retorno)
const REL = {mais: 60, dt: {}, info: {}};
/* data de entrada (matrícula) das matrículas que colocaram o aluno na fila: carregada só para os cartões que estão na tela (chamado #31) */
const relMatsFila = a => [...new Set(a.motivos.map(x => x.mat).filter(Boolean))];
const relDtTxt = a => { const ds = [...new Set(relMatsFila(a).map(id => REL.dt[id]).filter(Boolean))].sort(); return ds.length ? (ds.length > 1 ? "Matrículas em " : "Matrícula em ") + ds.map(fds).join(" · ") : ""; };
async function relDatasCarregar(lista){
  const falta = [...new Set(lista.flatMap(relMatsFila))].filter(id => !(id in REL.info));
  if(!falta.length) return;
  falta.forEach(id => { REL.info[id] = null; REL.dt[id] = ""; });
  for(let i = 0; i < falta.length; i += 300){
    const {data, error} = await sb.rpc("rel_cartao_info", {p_mats: falta.slice(i, i + 300)});
    if(error) throw error;
    Object.entries(data || {}).forEach(([id, x]) => { REL.info[id] = x; REL.dt[id] = x.entrada || ""; });
  }
  lista.forEach(a => document.querySelectorAll('[data-rel-info="' + CSS.escape(a.id) + '"]').forEach(el => el.innerHTML = relInfoHtml(a)));
}
/* corpo do cartão: linhas com rótulo (curso, data de matrícula, Moodle, progresso, parcelas) + os outros motivos */
const REL_MOT_MOODLE = ["perigo", "nunca_acessou", "risco", "atencao"];
function relInfoHtml(a){
  const mats = relMatsFila(a), x = mats.map(id => REL.info[id]).find(Boolean), carregou = !!x;
  const lin = (ic, rot, val, cls) => '<div class="rel-l' + (cls ? " " + cls : "") + '">' + (cls === "mau" ? '<i class="rel-pt"></i>' : P.icon(ic)) + '<span><b>' + rot + '</b> ' + val + '</span></div>';
  const rotCur = relMatsRot(a) || (a.cursos || []).map(cursoNome).join(" · ") || "Matrículas";
  let h = lin("educacional", "Curso matriculado:", '<button type="button" class="rel-vermat" data-rel-mats="' + esc(a.id) + '" title="Ver todas as matrículas deste aluno">' + esc(rotCur) + '</button>');
  const outros = a.motivos.filter(m => !carregou || !(REL_MOT_MOODLE.includes(m.tipo) || m.tipo === "financeiro"));
  if(carregou && mats.length > 1){
    mats.forEach(id => {
      const y = REL.info[id]; if(!y) return;
      const mo = a.motivos.find(m => m.mat === id) || {}, dias = y.dias === null || y.dias === undefined ? null : Number(y.dias), venc = Number(y.vencido || 0);
      const lib = Number(y.liberadas || y.total || 0), pct = y.pct_lib !== null && y.pct_lib !== undefined ? Math.round(y.pct_lib) : (lib && y.feitas !== null ? Math.round(y.feitas / lib * 100) : null);
      const mau = (dias === null && !y.ultimo) || dias > 30 || venc > 0;
      const partes = [y.entrada ? "matrícula em " + fds(y.entrada) + " (há " + num(Math.round((hoje - dataBR(y.entrada)) / 864e5)) + " dias)" : "",
        !y.ultimo && dias === null ? "nunca acessou o Moodle" : dias > 30 ? "<b>" + num(dias) + " dias sem acessar o Moodle</b>" : dias !== null ? "último acesso há " + num(dias) + " dia(s)" : "",
        pct !== null ? pct + "% do liberado" : "", venc > 0 ? "<b>" + moeda(venc) + " vencido</b>" : ""].filter(Boolean);
      h += '<div class="rel-l rel-lm' + (mau ? ' mau-m' : '') + '">' + (mau ? '<i class="rel-pt"></i>' : P.icon("educacional")) + '<span><b>' + esc(cursoTurma(mo.turma, mo.curso)) + ':</b> ' + partes.join(" · ") + '</span></div>';
    });
  } else if(carregou){
    const ents = [...new Set(mats.map(id => REL.info[id] && REL.info[id].entrada).filter(Boolean))].sort();
    if(ents.length){ const d = Math.round((hoje - dataBR(ents[0])) / 864e5); h += lin("cal", ents.length > 1 ? "Datas de matrícula:" : "Data de matrícula:", ents.map(fds).join(" · ") + (d >= 0 ? ' <span class="rel-mu">(há ' + num(d) + ' dia' + (d === 1 ? '' : 's') + ')</span>' : '')); }
    const dias = x.dias === null || x.dias === undefined ? null : Number(x.dias);
    if(!x.ultimo && dias === null) h += lin("activity", "Moodle:", x.moodle ? "nunca acessou" : "sem cadastro no Moodle", x.moodle || REL_MOT_MOODLE.some(t => a.motivos.some(m => m.tipo === t)) ? "mau" : "");
    else if(dias > 30) h += lin("activity", "Sem acessar o Moodle:", num(dias) + " dias", "mau");
    else if(dias !== null) h += lin("activity", "Último acesso ao Moodle:", dias === 0 ? "hoje" : "há " + num(dias) + " dia" + (dias === 1 ? "" : "s"));
    if(x.feitas !== null && x.feitas !== undefined){
      const lib = Number(x.liberadas || x.total || 0), pct = x.pct_lib !== null && x.pct_lib !== undefined ? Math.round(x.pct_lib) : (lib ? Math.round(x.feitas / lib * 100) : 0);
      h += lin("chart", "Progresso:", num(x.feitas) + (lib ? " de " + num(lib) + (x.liberadas ? " atividades liberadas" : " atividades") : " atividades feitas") + " (" + pct + "%)")
        + '<div class="rel-bar-p"><i style="width:' + Math.max(2, Math.min(100, pct)) + '%"></i></div>';
    }
    const venc = Number(x.vencido || 0), fin = x.fin || "";
    h += lin("wallet", "Parcelas:", venc > 0 ? moeda(venc) + " vencido" + (x.parc_venc ? " · " + x.parc_venc + " parcela" + (x.parc_venc > 1 ? "s" : "") + " em atraso" : "")
      : /^Em dia/.test(fin) ? "em dia" + (Number(x.aberto) > 0 ? ' <span class="rel-mu">(' + moeda(x.aberto) + ' a vencer)</span>' : '')
      : /^Quitado/.test(fin) ? "quitadas" : fin ? esc(fin.toLowerCase()) : "situação não informada", venc > 0 ? "mau" : "");
  } else if(relDtTxt(a)) h += lin("cal", "Data de matrícula:", esc(relDtTxt(a).replace(/^Matrículas? em /, "")));
  const grp = []; outros.forEach(m => { const g = grp.find(z => z.m.texto === m.texto && z.m.tipo === m.tipo); if(g) g.n++; else grp.push({m, n: 1}); });
  if(grp.length) h += '<ul>' + grp.map(({m, n}) => { const c = (REL_MOT[m.tipo] || [0, "var(--dado-outros)"])[1]; return '<li' + (m.tipo === "financeiro" ? ' class="fin"' : '') + '><i style="background:' + c + '"></i><span>' + esc(m.texto || (REL_MOT[m.tipo] || [m.tipo])[0]) + (n > 1 ? ' <span class="hint">(' + n + ' matrículas)</span>' : m.turma && (a.turmas || []).length > 1 ? ' <span class="hint">(' + esc(cursoTurma(m.turma, m.curso)) + ')</span>' : '') + (!st.f.equipe ? '<span class="rel-eqt">' + esc(relEqNome(m.equipe)) + '</span>' : '') + '</span></li>'; }).join("") + '</ul>';
  return h;
}

function relCss(){
  if(document.getElementById("rel-css")) return;
  const s = document.createElement("style"); s.id = "rel-css";
  s.textContent = `
.rel-ex{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,330px),1fr));gap:10px;margin:0 0 16px}
.rel-ex div{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:10px 12px;font-size:13px;color:var(--muted);line-height:1.45}
.rel-ex b{color:var(--ink)}
.rel-mots{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 14px}
.rel-mots button{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);background:var(--surface);border-radius:999px;padding:6px 11px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;color:var(--ink)}
.rel-mots button i{width:9px;height:9px;border-radius:50%;display:inline-block}
.rel-mots button b{color:var(--muted);font-weight:800}
.rel-mots button[aria-pressed="true"]{border-color:var(--marca);background:var(--marca-suave)}
.rel-eqs{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 14px}
.rel-eqs>span{font-size:12.5px;font-weight:800;color:var(--muted);margin-right:2px}
.rel-eqs button{border:1px solid var(--line-strong);background:var(--surface);border-radius:12px;padding:7px 12px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;color:var(--ink)}
.rel-eqs button b{color:var(--muted);font-weight:800;margin-left:2px}
.rel-eqs button[aria-pressed="true"]{border-color:var(--marca);background:var(--marca);color:#fff}.rel-eqs button[aria-pressed="true"] b{color:#fff}
.rel-eqt{font-size:10.5px;font-weight:800;border-radius:999px;padding:1px 7px;margin-left:6px;background:var(--surface-2);color:var(--muted);border:1px solid var(--line);white-space:nowrap}
.rel-lista{display:flex;flex-direction:column;gap:10px}
.rel-c{background:var(--surface);border:1px solid var(--line);border-left:5px solid var(--k);border-radius:16px;padding:12px 14px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px 14px}
.rel-c .nm{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.rel-c .nm button{border:0;background:none;padding:0;font:inherit;font-weight:800;font-size:15.5px;color:var(--ink);cursor:pointer;text-align:left}
.rel-c .nm button:hover{text-decoration:underline}
.rel-niv{font-size:11.5px;font-weight:800;border-radius:999px;padding:2px 9px;color:#fff;background:var(--k)}
.rel-c .cur{font-size:12.5px;color:var(--muted);font-weight:600;margin-top:2px}
.rel-c .rel-ct{font-size:13.5px;color:var(--ink);margin-top:3px;overflow-wrap:anywhere}
.rel-c .rel-sep{color:var(--muted);margin:0 4px}
.rel-c .rel-info{display:flex;flex-direction:column;gap:5px;margin-top:9px}
.rel-l{display:flex;gap:8px;align-items:flex-start;font-size:13.5px;line-height:1.4}
.rel-l>svg{flex:none;width:16px;height:16px;color:var(--marca);margin-top:1px}
.rel-l b{color:var(--marca);font-weight:800}
.rel-l .rel-vermat{border:0;background:none;padding:0;font:inherit;color:var(--ink);cursor:pointer;text-align:left}
.rel-l .rel-vermat:hover{text-decoration:underline}
.rel-l .rel-mu{color:var(--muted)}
.rel-l.mau,.rel-l.mau b{color:var(--critico-texto);font-weight:800}
.rel-lm.mau-m span>b:not(:first-child){color:var(--critico-texto)}
.rel-lm.mau-m>span>b:first-child{color:var(--marca)}
.rel-pt{flex:none;width:12px;height:12px;border-radius:50%;background:var(--critico);margin:3px 2px 0}
.rel-bar-p{height:7px;border-radius:99px;background:var(--line);margin:0 0 2px 24px;overflow:hidden;max-width:520px}
.rel-bar-p i{display:block;height:100%;border-radius:99px;background:var(--marca)}
.rel-c ul{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:4px}
.rel-c li{display:flex;gap:8px;align-items:baseline;font-size:13.5px;line-height:1.35}
.rel-c li i{flex:none;width:9px;height:9px;border-radius:50%;transform:translateY(1px)}
.rel-c li b{font-weight:800}
.rel-c li.fin{font-weight:800;color:var(--ink)}
.rel-c li.fin i{width:11px;height:11px}
.rel-c .ult{grid-column:1/-1;font-size:12.5px;color:var(--muted);font-weight:600;border-top:1px dashed var(--line);padding-top:7px}
.rel-c .ult.ret{color:var(--atencao-texto)}
.rel-ac{display:flex;flex-direction:column;gap:6px;align-items:stretch;min-width:150px}
.rel-ac a,.rel-ac button{display:flex;align-items:center;gap:7px;justify-content:center;border:1px solid var(--line-strong);background:var(--surface);color:var(--ink);border-radius:11px;padding:7px 10px;font:inherit;font-size:13px;font-weight:700;text-decoration:none;cursor:pointer;white-space:nowrap}
.rel-ac a svg,.rel-ac button svg{width:15px;height:15px}
.rel-ac .wa{background:#1f8f4e;border-color:#1f8f4e;color:#fff}
.rel-ac .reg{background:var(--marca);border-color:var(--marca);color:#fff}
.rel-ac .off{opacity:.45;pointer-events:none}
.rel-vermat{display:inline-flex;align-items:center;gap:5px;border:0;background:none;padding:0;font:inherit;font-size:12.5px;font-weight:700;color:var(--marca);cursor:pointer;text-align:left}
.rel-vermat:hover{text-decoration:underline}.rel-vermat svg{width:14px;height:14px;flex:none}
dialog:has(.rel-mf){width:min(1100px,96vw)}
.rel-mf .topo{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:flex-start;justify-content:space-between;margin:0 0 12px}
.rel-mf .topo .hint{margin:2px 0 0}
.rel-mf a.btn{text-decoration:none;color:var(--ink)}.rel-mf a.btn.primary{color:#fff}
.rel-mf .kpis{grid-template-columns:repeat(auto-fit,minmax(110px,1fr))}
@media (max-width:700px){ .rel-mf .kpis .kpi{padding:8px 10px} .rel-mf .kpis .kpi b{font-size:20px} }
.rel-mf .acoes{display:flex;flex-wrap:wrap;gap:6px}
.rel-mf .mot{display:flex;flex-direction:column;gap:4px;background:var(--surface-2);border-radius:14px;padding:10px 12px;margin:0 0 14px;font-size:13.5px}
.rel-mf .mot div{display:flex;gap:8px;align-items:baseline}.rel-mf .mot i{flex:none;width:9px;height:9px;border-radius:50%}
.rel-mf .mcard.na-fila{outline:2px solid var(--atencao);outline-offset:-2px}
.rel-mf .mcard .na-fila-tag{display:inline-block;font-size:11px;font-weight:800;border-radius:999px;padding:1px 8px;background:var(--atencao-suave);color:var(--atencao-texto);margin:0 0 6px}
.rel-mf h3.sec2{font-size:15px;margin:18px 0 8px}
.rel-mais{display:flex;justify-content:center;margin:14px 0}
.rel-bar{display:grid;grid-template-columns:minmax(200px,2fr) repeat(3,minmax(150px,1fr));gap:8px;margin:0 0 8px}
.rel-bar input[type=search],.rel-bar select{width:100%;box-sizing:border-box;border:1px solid var(--line-strong);background:var(--surface);color:var(--ink);border-radius:12px;padding:9px 12px;font:inherit;font-size:14px;min-width:0}
.rel-bar2{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;margin:0 0 10px}
.rel-wp{display:inline-flex;gap:6px;align-items:center;font-size:12.5px;color:var(--muted);font-weight:600}.rel-wp svg{width:14px;height:14px}.rel-wp a{color:var(--marca);font-weight:700}
.rel-csv{margin-left:auto;display:inline-flex!important;align-items:center;gap:6px;width:auto!important;height:auto!important;flex-direction:row!important}
.rel-csv svg{width:16px!important;height:16px!important;flex:none}
@media (max-width:800px){ .rel-bar{grid-template-columns:1fr 1fr} .rel-bar input[type=search]{grid-column:1/-1} .rel-csv{margin-left:0} }
.rel-chk{display:inline-flex!important;flex-direction:row!important;gap:6px;align-items:center;font-size:13px;font-weight:700;color:var(--muted);cursor:pointer}
.rel-f{display:flex;flex-direction:column;gap:12px}
.rel-f label{display:flex;flex-direction:column;gap:5px;font-size:12.5px;font-weight:700;color:var(--muted)}
.rel-f select,.rel-f input[type=date],.rel-f textarea{border:1px solid var(--line-strong);background:var(--surface);color:var(--ink);border-radius:12px;padding:9px 11px;font:inherit;font-size:14px}
.rel-f .g2{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px}
.rel-f .ops{display:flex;flex-wrap:wrap;gap:6px}
.rel-f .ops label{flex-direction:row;align-items:center;gap:6px;border:1px solid var(--line-strong);border-radius:999px;padding:5px 10px;color:var(--ink);cursor:pointer}
.rel-f .ops label:has(input:checked){border-color:var(--marca);background:var(--marca-suave)}
.tag-cora{display:inline-block;margin-left:4px;font-size:11px;font-weight:800;border-radius:999px;padding:0 7px;background:var(--surface-2);color:var(--muted);border:1px solid var(--line)}
.tag-cora.ok{background:var(--ok-suave);color:var(--ok);border-color:transparent}.tag-cora.erro{background:var(--critico-suave);color:var(--critico-texto);border-color:transparent}
.rel-hist{display:flex;flex-direction:column;gap:6px;max-height:220px;overflow:auto}
.rel-hist div{background:var(--surface-2);border-radius:10px;padding:8px 10px;font-size:13px}
.rel-hist small{display:block;color:var(--muted);font-weight:700}
.rel-hist .rel-res{display:block;margin:3px 0 2px;font-weight:800;color:var(--ink)}
@media (max-width:700px){ .rel-c{grid-template-columns:1fr} .rel-ac{flex-direction:row;flex-wrap:wrap;min-width:0} .rel-ac a,.rel-ac button{flex:1 1 40%} }`;
  document.head.appendChild(s);
}
const relTel = t => { t = String(t || "").replace(/\D/g, ""); if(!t) return ""; if(t.length <= 11 && !t.startsWith("55")) t = "55" + t; return t; };
const relTelFmt = t => { t = String(t || "").replace(/\D/g, ""); const m = t.match(/^(\d{2})(\d{4,5})(\d{4})$/); return m ? "(" + m[1] + ") " + m[2] + "-" + m[3] : t; };
const relMatsRot = a => [...new Set(a.motivos.filter(x => x.curso || x.turma).map(x => cursoTurma(x.turma, x.curso)))].join(" · ");
/* mensagem do WhatsApp com o nome de quem está chamando: "Olá, Maria! Aqui é Julia da Wainer Psicologia. Tudo bem?" */
const relPrimeiro = n => { const p = String(n || "").trim().split(/\s+/)[0] || ""; return p ? p.charAt(0).toUpperCase() + p.slice(1).toLowerCase() : ""; };
function relMsgWa(nomeAluno){
  const al = relPrimeiro(nomeAluno), eu = relPrimeiro(EU && (EU.nome || String(EU.email || "").split(/[.@]/)[0]));
  return "Olá" + (al ? ", " + al : "") + "! Aqui é " + (eu ? eu + " " : "") + "da Wainer Psicologia. Tudo bem?";
}
/* quem entrou na fila desde o dia anterior (chamado #36): guarda neste navegador os ids da fila do último dia visto */
function relEntraram(eq, fila){
  try{
    const k = "cora_rel_fila_" + (eq || "todas"), hj = relIso(), ids = fila.map(a => a.id);
    let o = JSON.parse(localStorage.getItem(k) || "null");
    if(!o || o.dia !== hj) o = {dia: hj, ref: o ? o.ids : null, refDia: o ? o.dia : null, ids};
    else o.ids = ids;
    localStorage.setItem(k, JSON.stringify(o));
    if(!o.ref) return null;
    const ref = new Set(o.ref);
    return {n: ids.filter(id => !ref.has(id)).length, desde: fds(o.refDia)};
  }catch(_){ return null; }
}
const relDias = d => Math.floor((Date.now() - new Date(d).getTime()) / 864e5);
const relIso = () => iso(hoje);
async function relDados(forcar){
  if(D.rel && !forcar) return D.rel;
  const {data, error} = await sb.rpc("rel_quem_chamar"); if(error) throw error;
  return (D.rel = Array.isArray(data) ? data : []);
}
// na fila: não contatado nos últimos 7 dias, ou com retorno marcado para hoje ou antes; quem pediu para não ser contatado sai
function relNaFila(a){
  const u = a.ultimo; if(!u) return true;
  if(u.resultado === "Pediu para não ser contatado") return false;
  if(u.retorno) return u.retorno <= relIso();
  return relDias(u.em) >= relDiasFila();
}
async function telaRelacionamento(m){
  relCss();
  m.querySelector(".aviso") && m.querySelector(".aviso").remove();
  const [todos0, cfg] = await Promise.all([relDados(), relCfg(), tabela("cursos"), tabela("turmas")]);
  const eq = relEquipe(), todos = relDaEquipe(todos0, eq);
  const REL_DIAS = relDiasFila(), ativos = new Set(cfg.crit.filter(x => x.ativo && (!eq || (x.equipe || "relacionamento") === eq)).map(x => x.tipo));
  const daEquipe = k => !eq || ((cfg.crit.find(x => x.tipo === k) || {}).equipe || "relacionamento") === eq;
  const f = st.f, filtro = st.filtro;
  // o que mostrar (chamado #34): "" = fila de hoje, "tambem" = fila + já contatados, "so" = só quem já foi contatado, "eu" = só quem eu contatei
  const modo = f.contatados === true ? "tambem" : (f.contatados || ""), me = String(EU.email || "").toLowerCase();
  const contatei = a => Object.values(a.ultimos || {}).concat(a.ultimo ? [a.ultimo] : []).some(u => u && String(u.por || "").toLowerCase() === me);
  const fila = todos.filter(relNaFila);
  const base = modo === "tambem" ? todos : modo === "so" ? todos.filter(a => a.ultimo) : modo === "eu" ? todos.filter(contatei) : fila;
  const soCont = modo === "so" || modo === "eu";
  const temMot = (a, t) => a.motivos.some(x => x.tipo === t);
  const retornos = todos.filter(a => a.ultimo && a.ultimo.retorno && a.ultimo.retorno <= relIso() && a.ultimo.resultado !== "Pediu para não ser contatado");
  const contatados7 = todos.filter(a => a.ultimo && relDias(a.ultimo.em) < REL_DIAS);
  let lista = base.filter(a => (!filtro || (filtro === "urgente" ? a.nivel === "urgente" : filtro === "retorno" ? retornos.includes(a) : temMot(a, filtro)))
    && (!f.curso || (a.cursos || []).includes(f.curso)) && (!f.turma || (a.turmas || []).includes(f.turma))
    && busca({n: a.nome, e: a.email, t: (a.turmas || []).map(turmaNome).join(" ")}, st.q));
  if(f.ordem === "nome") lista.sort((x, y) => String(x.nome).localeCompare(String(y.nome), "pt-BR"));
  else if(soCont) lista.sort((x, y) => String((y.ultimo || {}).em || "").localeCompare(String((x.ultimo || {}).em || "")));
  // contador do topo (chamado #36): quem foi contatado hoje e quem entrou na fila desde o dia anterior
  const contHoje = todos.filter(a => a.ultimo && new Date(a.ultimo.em).toDateString() === new Date().toDateString()).length;
  const novos = relEntraram(eq, fila);
  LISTA = lista; ABRIR = a => fichaAluno(a.id);
  const cnt = t => base.filter(a => temMot(a, t)).length;
  const cursos = [...new Set(todos.flatMap(a => a.cursos || []))], turmas = [...new Set(todos.flatMap(a => (f.curso ? a.motivos.filter(x => x.curso === f.curso) : a.motivos).map(x => x.turma)).filter(Boolean))];
  const eqBtn = (k, n) => '<button type="button" data-rel-eq="' + k + '" aria-pressed="' + (eq === k) + '">' + esc(n) + (k ? ' <b>' + num(relDaEquipe(todos0, k).filter(relNaFila).length) + '</b>' : '') + '</button>';
  m.innerHTML += '<div class="rel-eqs" role="group" aria-label="Equipe que chama"><span>Equipe:</span>' + eqBtn("", "Todas") + Object.entries(REL_EQUIPES).map(([k, [n, s]]) => eqBtn(k, n + " · " + s)).join("") + '</div>'
    + kpis([
      {n: "Para chamar agora", v: fila.length, filtro: null, d: (novos ? num(novos.n) + " entraram desde " + novos.desde + " · " : "") + num(contHoje) + " contatado(s) hoje · " + num(contatados7.length) + " nos últimos " + REL_DIAS + " dias (saem da fila)"},
      {n: "Urgentes", v: base.filter(a => a.nivel === "urgente").length, filtro: "urgente", tom: "mau"},
      {n: "Retornos para hoje", v: retornos.length, filtro: "retorno", tom: retornos.length ? "atencao" : ""}])
    + '<div class="rel-mots" role="group" aria-label="Motivo">' + Object.entries(REL_MOT).filter(([k]) => daEquipe(k) && (ativos.has(k) || cnt(k))).map(([k, [n, c]]) => '<button type="button" data-filtro="' + k + '" aria-pressed="' + (filtro === k) + '"><i style="background:' + c + '"></i>' + esc(n) + ' <b>' + num(cnt(k)) + '</b></button>').join("") + '</div>'
    + '<div class="rel-bar"><input type="search" id="q" placeholder="Buscar aluno, e-mail ou turma" value="' + esc(st.q) + '">' + selecao("curso", "Curso", cursos, f.curso) + selecao("turma", "Turma", turmas, f.turma)
    + '<select class="sel" data-f="ordem"><option value=""' + (f.ordem ? '' : ' selected') + '>Ordem: prioridade</option><option value="nome"' + (f.ordem === "nome" ? ' selected' : '') + '>Ordem: nome</option></select></div>'
    + '<div class="rel-bar2"><select class="sel" id="rel-cont" aria-label="Quem mostrar">' + [["", "Mostrar: fila de hoje"], ["tambem", "Mostrar: fila + quem já foi contatado"], ["so", "Mostrar: só quem já foi contatado"], ["eu", "Mostrar: só quem eu contatei"]].map(([v, n]) => '<option value="' + v + '"' + (modo === v ? ' selected' : '') + '>' + n + '</option>').join("") + '</select>'
    + '<span class="rel-wp">' + P.icon("activity") + 'O Wainer Play fica fora desta lista: renovações em <a href="#wp-assinantes">Wainer Play › Assinantes</a></span>'
    + '<button class="btn sm rel-csv" type="button" id="rel-csv">' + P.icon("baixar") + '<span>Baixar relatório (Excel)</span></button></div>'
    + '<p class="hint" style="margin:-4px 0 12px">' + num(lista.length) + ' aluno(s) · ' + (soCont ? 'do contato mais recente para o mais antigo (último contato de cada aluno; a lista completa de contatos fica em <a href="#rel-contatos" style="font-weight:700;color:var(--marca)">Contatos realizados</a>).' : 'os mais urgentes primeiro. Quem foi contatado sai da fila por ' + REL_DIAS + ' dias ou até a data de retorno marcada. O total pode subir de um dia para o outro porque entram alunos novos (Moodle, documentação, parcelas).') + '</p>'
    + (lista.length ? '<div class="rel-lista">' + lista.slice(0, REL.mais).map(relCartao).join("") + '</div>' + (lista.length > REL.mais ? '<div class="rel-mais"><button class="btn" type="button" id="rel-mais">Mostrar mais ' + Math.min(60, lista.length - REL.mais) + ' de ' + num(lista.length - REL.mais) + '</button></div>' : '')
      : '<div class="empty">' + (eq && !ativos.size ? 'Nenhum critério ligado para a equipe ' + esc(relEqNome(eq)) + '. Os critérios desta equipe ficam em <a href="#rel-criterios" style="color:var(--marca);font-weight:700">Como definimos quem chamar</a>.' : 'Ninguém para chamar com esses filtros. 🎉') + '</div>')
    + '<p class="hint" style="margin-top:18px">' + P.icon("note") + ' Os prazos, níveis e pesos que montam esta lista ficam em <a href="#rel-criterios" style="font-weight:700;color:var(--marca)">Como definimos quem chamar</a>' + (P.tem(EU.permissoes, "educacional.relacionamento_criterios") ? ', onde a equipe pode ajustá-los.' : '.') + '</p>';
  $("rel-cont").onchange = e => { st.f.contatados = e.target.value; REL.mais = 60; render(true); };
  relDatasCarregar(lista.slice(0, REL.mais)).catch(() => {});
  const mais = $("rel-mais"); if(mais) mais.onclick = () => { REL.mais += 60; render(true); };
  $("rel-csv").onclick = e => relExcel(fila, lista, !!(filtro || f.curso || f.turma || f.contatados || st.q), e.currentTarget);
}
function relCartao(a){
  const nv = REL_NIVEL[a.nivel] || REL_NIVEL.media, tel = relTel(a.tel || a.tel2), u = a.ultimo;
  const msg = relMsgWa(a.nome);
  const ret = u && u.retorno && u.retorno <= relIso();
  const cont = [a.tel || a.tel2 ? esc(relTelFmt(a.tel || a.tel2)) : "", a.email ? esc(String(a.email).split(/[;,]\s*/).filter(Boolean).join(" · ")) : ""].filter(Boolean).join(' <span class="rel-sep">|</span> ');
  return '<article class="rel-c" style="--k:' + nv[1] + '"><div><div class="nm"><button type="button" data-aluno="' + esc(a.id) + '">' + esc(a.nome || a.id) + '</button><span class="rel-niv">' + nv[0] + '</span></div>'
    + (cont ? '<div class="rel-ct">' + cont + '</div>' : '')
    + '<div class="rel-info" data-rel-info="' + esc(a.id) + '">' + relInfoHtml(a) + '</div></div>'
    + '<div class="rel-ac">'
    + '<a class="wa' + (tel ? '' : ' off') + '" href="' + (tel ? 'https://wa.me/' + tel + '?text=' + encodeURIComponent(msg) : '#') + '" target="_blank" rel="noopener">' + P.icon("chat") + 'WhatsApp</a>'
    + '<a class="' + (tel ? '' : 'off') + '" href="' + (tel ? 'tel:+' + tel : '#') + '">' + P.icon("activity") + 'Ligar</a>'
    + '<a class="' + (a.email ? '' : 'off') + '" href="' + (a.email ? 'mailto:' + esc(a.email) : '#') + '">' + P.icon("mail") + 'E-mail</a>'
    + '<button type="button" data-rel-mats="' + esc(a.id) + '">' + P.icon("educacional") + 'Ver matrículas</button>'
    + '<button type="button" class="reg" data-rel-reg="' + esc(a.id) + '">' + P.icon("check") + 'Registrar contato</button></div>'
    + (u ? '<div class="ult' + (ret ? ' ret' : '') + '">Último contato: ' + esc(new Date(u.em).toLocaleDateString("pt-BR")) + ' · ' + esc(u.canal || "") + (u.motivo_contato ? ' · ' + esc(u.motivo_contato) : '') + (u.resultado ? ' · <b>' + esc(u.resultado) + '</b>' : '') + (u.motivo_aluno ? ' · ' + esc(u.motivo_aluno) : '') + ' · por ' + esc(String(u.por || "").split("@")[0].replace(/\./g, " ")) + (u.origem === "cora" ? ' <span class="tag-cora">no app CORA</span>' : '') + (u.observacao ? ' · “' + esc(u.observacao.slice(0, 140)) + '”' : '') + (u.retorno ? ' · próximo contato ' + (ret ? '<b>hoje</b>' : 'em ' + esc(new Date(u.retorno + "T12:00").toLocaleDateString("pt-BR"))) : '') + '</div>' : '')
    + '</article>';
}
async function relRegistrar(id){
  const a = (D.rel || []).find(x => x.id === id); if(!a) return;
  const {data: hist} = await sb.from("rel_contatos").select("*").eq("IDAluno", id).order("em", {ascending: false}).limit(20);
  const tipos = [...new Set(a.motivos.filter(x => !st.f.equipe || (x.equipe || "relacionamento") === st.f.equipe).map(x => x.tipo))];
  const eqs = [...new Set(a.motivos.map(x => x.equipe || "relacionamento"))], eqPadrao = st.f.equipe || (eqs.length === 1 ? eqs[0] : "relacionamento");
  const mats = [...new Set(a.motivos.map(x => x.mat).filter(Boolean).concat(a.mats || []))];
  const turmaDaMat = m => { const x = a.motivos.find(y => y.mat === m); return x && x.turma ? cursoTurma(x.turma, x.curso) : ""; };
  const motPadrao = [...new Set(tipos.map(t => REL_MOTIVO_DE[t]).filter(Boolean))]; if(!motPadrao.length) motPadrao.push("Baixo engajamento");
  const op = (l, sel) => l.map(v => '<option' + (v === sel ? ' selected' : '') + '>' + esc(v) + '</option>').join("");
  const sync = h => h.origem === "cora" ? '<span class="tag-cora">veio do app CORA antigo</span>' : "";
  $("dlg").innerHTML = '<form class="dlg rel-f" id="rel-f"><h2>Registrar contato · ' + esc(a.nome || id) + '</h2>'
    + '<p class="hint" style="margin:-6px 0 0">O contato fica salvo aqui e vai sozinho para o CORA (aba de comunicações com o aluno) em até 5 minutos.</p>'
    + '<div class="g2"><label>Matrícula<select name="mat" required>' + mats.map(m => '<option value="' + esc(m) + '">' + esc(m) + (turmaDaMat(m) ? ' · ' + esc(turmaDaMat(m)) : '') + '</option>').join("") + '</select></label>'
    + '<label>Equipe que chamou<select name="equipe">' + Object.entries(REL_EQUIPES).map(([k, [n]]) => '<option value="' + k + '"' + (k === eqPadrao ? ' selected' : '') + '>' + esc(n) + '</option>').join("") + '</select></label>'
    + '<label>Data do contato<input type="date" name="data" value="' + relIso() + '" max="' + relIso() + '" required></label></div>'
    + '<label>Canal<span class="ops">' + REL_CANAIS.map((c, i) => '<label><input type="radio" name="canal" value="' + c + '"' + (i === 0 ? ' checked' : '') + '>' + c + '</label>').join("") + '</span></label>'
    + '<label>Motivos do contato <span class="hint" style="font-weight:600">(marque todos que se aplicam)</span><span class="ops">' + REL_MOTIVO_CONTATO.map(v => '<label><input type="checkbox" name="motc" value="' + esc(v) + '"' + (motPadrao.includes(v) ? ' checked' : '') + '>' + esc(v) + '</label>').join("") + '</span></label>'
    + '<label>O que o aluno disse<select name="mota"><option value="">—</option>' + op(REL_MOTIVO_ALUNO) + '</select></label>'
    + '<label>Resultado<select name="resultado"><option value="">—</option>' + op(REL_RES) + '</select></label>'
    + '<label>Observações<textarea name="obs" rows="3" placeholder="Ex.: vai acessar o Moodle hoje à noite; pediu o link da aula gravada"></textarea></label>'
    + '<div class="g2"><label>Próximo contato (opcional)<input type="date" name="retorno" min="' + relIso() + '"></label></div>'
    + ((hist || []).length ? '<div><b class="hint">Contatos anteriores</b><div class="rel-hist">' + hist.map(h => '<div><small>' + esc(new Date(h.em).toLocaleString("pt-BR", {dateStyle: "short", timeStyle: "short"})) + ' · ' + esc(h.canal || "") + (h.motivo_contato ? ' · ' + esc(h.motivo_contato) : '') + ' · ' + esc(String(h.por).split("@")[0]) + ' ' + sync(h) + '</small>' + relResHtml(h.resultado) + esc([h.motivo_aluno, h.observacao].filter(Boolean).join(" · ")) + '</div>').join("") + '</div></div>' : '')
    + '<div class="hint" id="rel-msg"></div><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn" type="button" data-fechar="1">Cancelar</button><button class="btn primary" type="submit">Salvar contato</button></div></form>';
  $("dlg").showModal();
  $("rel-f").onsubmit = async e => {
    e.preventDefault(); const F = e.target.elements, b = e.target.querySelector("[type=submit]"); b.disabled = true;
    const motc = [...e.target.querySelectorAll('input[name=motc]:checked')].map(x => x.value);
    if(!motc.length){ b.disabled = false; $("rel-msg").textContent = "Marque pelo menos um motivo do contato."; return; }
    const reg = {IDAluno: id, equipe: F.equipe.value, id_matricula: F.mat.value || null, data_contato: F.data.value, canal: F.canal.value, motivo_contato: motc.join(", "), motivos_contato: motc, motivo_aluno: F.mota.value || null,
      resultado: F.resultado.value || null, motivos: tipos, observacao: F.obs.value.trim() || null, retorno: F.retorno.value || null, por: String(EU.email || "").toLowerCase()};
    const {error} = await sb.from("rel_contatos").insert(reg);
    if(error){ b.disabled = false; $("rel-msg").textContent = "Não salvou: " + error.message; return; }
    a.ultimo = {em: new Date().toISOString(), por: reg.por, canal: reg.canal, resultado: reg.resultado, observacao: reg.observacao, retorno: reg.retorno, motivo_contato: reg.motivo_contato, motivo_aluno: reg.motivo_aluno, origem: "portal"};
    a.ultimos = Object.assign({}, a.ultimos || {}, {[reg.equipe]: a.ultimo});
    $("dlg").close(); render(true);
  };
}
/* todas as matrículas do aluno sem sair da lista: mesmos cartões da ficha (compra, Moodle, documentação, movimentações),
   parcelas vencidas e contatos anteriores. A matrícula que colocou o aluno na fila fica destacada. */
async function relMatriculas(id){
  const a = (D.rel || []).find(x => x.id === id) || {id, motivos: []};
  $("dlg").innerHTML = '<div class="dlg rel-mf"><h2>' + esc(a.nome || id) + '</h2><p class="hint">Carregando as matrículas…</p></div>';
  if(!$("dlg").open) $("dlg").showModal();
  let A, hist;
  try{
    [A, hist] = await Promise.all([carregarAluno(id), sb.from("rel_contatos").select("*").eq("IDAluno", id).order("em", {ascending: false}).limit(10).then(r => r.data || [])]);
  }catch(e){ $("dlg").querySelector(".hint").textContent = "Não consegui carregar: " + (e.message || e); return; }
  ALU.id = id; ALU.aba = "matriculas"; ALU.dados = A; // a ficha completa e o Registrar movimentação usam os mesmos dados
  const naFila = new Set(a.motivos.map(x => x.mat).filter(Boolean));
  const tel = relTel(a.tel || a.tel2);
  const vc = (A.titulos || []).filter(t => /vencid/i.test(t.SituacaoOriginal || "") && !t.DataRecebimento).sort((x, y) => String(x.DataVencimento).localeCompare(String(y.DataVencimento)));
  let h = '<div class="dlg rel-mf"><div class="topo"><div><h2>' + esc(A.a.NomeCompleto || a.nome || id) + '</h2><p class="hint">' + [a.tel || a.tel2 ? relTelFmt(a.tel || a.tel2) : "", A.a.Email || a.email].filter(Boolean).map(esc).join(" · ") + '</p></div>'
    + '<div class="acoes">' + (tel ? '<a class="btn sm" href="https://wa.me/' + tel + '?text=' + encodeURIComponent(relMsgWa(A.a.NomeCompleto || a.nome)) + '" target="_blank" rel="noopener">WhatsApp</a>' : '');
  h += '<button class="btn sm primary" type="button" data-rel-reg="' + esc(id) + '">Registrar contato</button><a class="btn sm" href="#aluno/' + encodeURIComponent(id) + '" data-fechar-ir="1">Ficha completa</a><button class="btn sm" type="button" data-fechar="1">Fechar</button></div></div>';
  if(a.motivos.length) h += '<div class="mot"><b>Por que está na lista</b>' + a.motivos.map(x => '<div><i style="background:' + (REL_MOT[x.tipo] || [0, "var(--dado-outros)"])[1] + '"></i><span>' + esc(x.texto || "") + (x.turma || x.curso ? ' <span class="hint">(' + esc(cursoTurma(x.turma, x.curso)) + ')</span>' : '') + '</span></div>').join("") + '</div>';
  // ordem: as matrículas do motivo da lista, depois as ativas, depois as outras
  const peso = m => naFila.has(idMat(m)) ? 0 : /ativ/i.test(m.StatusMatricula || "") ? 1 : 2;
  const mats = A.mats.slice().sort((x, y) => peso(x) - peso(y));
  h += abaMatriculas(Object.assign({}, A, {mats}));
  if(vc.length) h += '<h3 class="sec2">Parcelas vencidas em aberto (' + vc.length + ')</h3>' + tabelaHtml([["Vencimento", t => fds(t.DataVencimento)], ["Descrição", t => esc(t.Descricao || "") + (t.NumeroParcela && t.TotalParcelas ? '<div class="hint">parcela ' + t.NumeroParcela + '/' + t.TotalParcelas + '</div>' : '')], ["Valor", t => moeda(t.ValorPrevisto), 1], ["Como", t => esc([t.GatewayCobranca, t.FormaPagamento || t.MeioRecebimento].filter(Boolean).join(" · "))]], vc);
  else if(!podeT("fin")) h += '<p class="hint" style="margin-top:12px">Seu acesso não mostra as parcelas do aluno.</p>';
  h += '<h3 class="sec2">Contatos anteriores</h3>' + (hist.length ? '<div class="rel-hist">' + hist.map(x => '<div><small>' + esc(new Date(x.em).toLocaleString("pt-BR", {dateStyle: "short", timeStyle: "short"})) + ' · ' + esc(x.canal || "") + (x.motivo_contato ? ' · ' + esc(x.motivo_contato) : '') + ' · ' + esc(String(x.por || "").split("@")[0].replace(/\./g, " ")) + (x.id_matricula ? ' · ' + esc(x.id_matricula) : '') + '</small>' + relResHtml(x.resultado) + esc([x.motivo_aluno, x.observacao].filter(Boolean).join(" · ")) + '</div>').join("") + '</div>' : '<p class="hint">Nenhum contato registrado ainda.</p>');
  h += '</div>';
  $("dlg").innerHTML = h;
  // destaca as matrículas que colocaram o aluno na fila
  const ids = mats.map(idMat);
  $("dlg").querySelectorAll(".mcard").forEach((c, i) => { if(naFila.has(ids[i])){ c.classList.add("na-fila"); c.insertAdjacentHTML("afterbegin", '<span class="na-fila-tag">Motivo da lista</span>'); } });
}
function relXlsxCarregar(){
  if(window.XLSX) return Promise.resolve();
  return new Promise((ok, erro) => { const sc = document.createElement("script"); sc.src = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"; sc.onload = ok; sc.onerror = () => erro(new Error("Não consegui carregar o gerador de planilhas.")); document.head.appendChild(sc); });
}
// todos os contatos já registrados (Quem chamar e app CORA), com curso, turma e categoria da matrícula
async function relContatosTodos(){
  let out = [], de = 0;
  for(;;){ const {data, error} = await sb.from("rel_contatos").select("*").order("em", {ascending: false}).range(de, de + 999); if(error) throw error; out = out.concat(data); if(data.length < 1000) break; de += 1000; }
  const mids = [...new Set(out.map(c => c.id_matricula).filter(Boolean))], mats = {};
  for(let i = 0; i < mids.length; i += 150){
    const {data} = await sb.from("matriculas").select('"IDMatrícula","IDCurso","IDTurma"').in("IDMatrícula", mids.slice(i, i + 150));
    (data || []).forEach(m => mats[m["IDMatrícula"]] = m);
  }
  await nomesAlunos(out.map(c => c.IDAluno));
  return out.map(c => { const m = mats[c.id_matricula] || {}; const cur = (D.cursos || []).find(x => x.IDCurso === m.IDCurso) || {};
    return Object.assign({}, c, {curso: m.IDCurso || "", turma: m.IDTurma || "", categoria: cur.CategoriaCurso || "(sem matrícula)"}); });
}
const relMotivosTxt = c => (Array.isArray(c.motivos_contato) && c.motivos_contato.length ? c.motivos_contato.join(", ") : (c.motivo_contato || ""));
// relatório em Excel: aba "Para chamar" com todos da fila (sem os filtros da tela), "Contatos feitos" com todos os contatos registrados
// (todas as categorias: pós, especialização, formações etc.) e, se houver filtro, aba "Com os filtros"
async function relExcel(fila, lista, comFiltro, botao){
  const rot = botao.querySelector("span"), txt = rot.textContent; botao.disabled = true; rot.textContent = "Gerando…";
  try{
    await relXlsxCarregar();
    const data = v => { if(!v) return null; const d = new Date(String(v).length === 10 ? v + "T12:00:00" : v); return isNaN(d) ? null : d; };
    const cab = ["Prioridade", "Aluno", "Telefone", "Telefone 2", "E-mail", "Curso", "Turma"].concat(Object.values(REL_MOT).map(x => x[0])).concat(["Último contato", "Feito por", "Canal", "Resultado", "Retornar em"]);
    const linha = a => { const u = a.ultimo;
      return [(REL_NIVEL[a.nivel] || [""])[0], a.nome, relTelFmt(a.tel), relTelFmt(a.tel2), a.email, (a.cursos || []).map(cursoNome).join(" | "), (a.turmas || []).map(turmaNome).join(" | ")]
        .concat(Object.keys(REL_MOT).map(k => a.motivos.filter(x => x.tipo === k).map(x => x.texto).join(" | ") || ""))
        .concat([u ? data(u.em) : null, u ? (u.por || "") : "", u ? (u.canal || "") : "", u ? (u.resultado || "") : "", u && u.retorno ? data(u.retorno) : null]); };
    const aba = l => { const ws = XLSX.utils.aoa_to_sheet([cab].concat(l.map(linha)), {cellDates: true, dateNF: "dd/mm/yyyy"});
      ws["!cols"] = cab.map((c, i) => ({wch: i === 1 ? 34 : i === 4 ? 30 : i >= 7 && i < 7 + Object.keys(REL_MOT).length ? 36 : 16})); ws["!autofilter"] = {ref: XLSX.utils.encode_range({s: {r: 0, c: 0}, e: {r: l.length, c: cab.length - 1}})}; return ws; };
    const wb = XLSX.utils.book_new();
    const cont = await relContatosTodos();
    const cabC = ["Data do contato", "Registrado em", "Aluno", "Categoria", "Curso", "Turma", "Matrícula", "Feito por", "Canal", "Motivos do contato", "O que o aluno disse", "Resultado", "Observações", "Próximo contato", "Onde foi registrado"];
    const wc = XLSX.utils.aoa_to_sheet([cabC].concat(cont.map(c => [data(c.data_contato), data(c.em), nomeAluno(c.IDAluno), c.categoria, c.curso ? cursoNome(c.curso) : "", c.turma ? turmaNome(c.turma) : "", c.id_matricula || "",
      String(c.por || "").split("@")[0].replace(/\./g, " "), c.canal || "", relMotivosTxt(c), c.motivo_aluno || "", c.resultado || "", c.observacao || "", data(c.retorno), c.origem === "cora" ? "App CORA antigo" : "CORA Wainer"])), {cellDates: true, dateNF: "dd/mm/yyyy"});
    wc["!cols"] = cabC.map((c, i) => ({wch: i === 2 ? 34 : i === 12 ? 50 : i === 9 ? 36 : 16})); wc["!autofilter"] = {ref: XLSX.utils.encode_range({s: {r: 0, c: 0}, e: {r: cont.length, c: cabC.length - 1}})};
    // chamado #46: a aba dos contatos feitos vem primeiro (quem foi contatado sai da aba Para chamar)
    XLSX.utils.book_append_sheet(wb, wc, "Contatos feitos");
    XLSX.utils.book_append_sheet(wb, aba(fila), "Para chamar");
    if(comFiltro) XLSX.utils.book_append_sheet(wb, aba(lista), "Com os filtros");
    const resumo = [["Relacionamento com o Cliente · Quem chamar"], ["Gerado em", new Date().toLocaleString("pt-BR")], [], ["Para chamar", fila.length], ["Urgentes", fila.filter(a => a.nivel === "urgente").length]]
      .concat(Object.entries(REL_MOT).map(([k, [n]]) => [n, fila.filter(a => a.motivos.some(x => x.tipo === k)).length]))
      .concat([[], ["Contatos feitos (todos)", cont.length], ["Contatos feitos nos últimos " + relDiasFila() + " dias", cont.filter(c => relDias(c.em) < relDiasFila()).length]]).concat(contar(cont, c => c.categoria).map(([k, v]) => ["  " + (k || "(sem categoria)"), v]))
      .concat([[], ["A aba Contatos feitos (a primeira) traz todos os contatos já registrados com os alunos (no CORA Wainer e no app CORA), de todos os cursos, do mais recente para o mais antigo."], ["A aba Para chamar tem só quem está na fila hoje: matrículas ativas com algum motivo, sem contato nos últimos " + relDiasFila() + " dias (ou com retorno marcado até hoje). Quem acabou de ser contatado sai dela e aparece em Contatos feitos. Quem pediu para não ser contatado fica de fora."]]);
    const wr = XLSX.utils.aoa_to_sheet(resumo); wr["!cols"] = [{wch: 32}, {wch: 22}];
    XLSX.utils.book_append_sheet(wb, wr, "Resumo");
    XLSX.writeFile(wb, "Quem chamar " + relIso() + ".xlsx");
  }catch(e){ alert("Não consegui gerar o relatório: " + (e.message || e)); }
  finally{ botao.disabled = false; rot.textContent = txt; }
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-rel-reg]"); if(b){ relRegistrar(b.dataset.relReg); return; }
  const eqb = e.target.closest("[data-rel-eq]"); if(eqb){ st.f.equipe = eqb.dataset.relEq; st.filtro = null; REL.mais = 60; render(true); return; }
  const mt = e.target.closest("[data-rel-mats]"); if(mt){ e.stopPropagation(); relMatriculas(mt.dataset.relMats); return; }
  if(e.target.closest("[data-fechar-ir]")) $("dlg").close();
});
Object.assign(TELAS, {relacionamento: telaRelacionamento});
