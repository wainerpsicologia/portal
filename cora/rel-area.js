/* ---------- Relacionamento com o Cliente: Contatos realizados, Painel de indicadores e Como definimos quem chamar ----------
   Contatos e painel: RPC rel_painel(de, ate) — cada contato com curso, categoria e o que aconteceu depois
   (voltou ao Moodle, pagou parcela vencida, cancelou/trancou em até 90 dias).
   Critérios: tabelas rel_config (geral) e rel_criterios (um por motivo), editáveis por quem tem educacional.relacionamento_criterios;
   ideias em rel_ideias; cada alteração fica em rel_criterios_hist. A lista de Quem chamar (rel_quem_chamar) lê os critérios na hora.
   SQL: supabase/sql/relacionamento_criterios.sql */

const REL_NIVEIS = [["urgente", "Urgente"], ["alta", "Alta"], ["media", "Média"]];
const relNivelNome = n => n === "nenhum" ? "Não entra na lista" : (REL_NIVEL[n] || [n])[0];
/* parâmetros de cada critério: [chave, rótulo, unidade] — unidade "nivel" vira seleção de nível (com opção de não entrar) */
const REL_PARAMS = {
  perigo: [["meses_matricula", "Matrícula com mais de", "meses"], ["dias_sem_acesso", "Sem acessar o Moodle há mais de", "dias"], ["conclusao_max", "Só se tiver feito menos de (% do já liberado)", "%"]],
  nunca_acessou: [["carencia_dias", "Dias de carência depois da entrada", "dias"], ["nivel_carencia", "Nível durante a carência", "nivel"]],
  risco: [["dias_sem_acesso", "Dias sem acessar o Moodle (a partir de)", "dias"], ["conclusao_max", "Só se tiver feito menos de (% do já liberado)", "%"]],
  atencao: [["dias_sem_acesso", "Dias sem acessar o Moodle (a partir de)", "dias"], ["conclusao_max", "Só se tiver feito menos de (% do já liberado)", "%"]],
  doc_ajuste: [],
  doc_pendente: [["dias_entrada", "Dias depois da entrada sem enviar", "dias"]],
  financeiro: [["dias_alta", "Atraso que usa o nível do critério (mais de)", "dias"], ["nivel_recente", "Nível para atraso mais recente", "nivel"], ["janela_dias", "Considerar parcelas vencidas dos últimos", "dias"], ["valor_minimo", "Valor mínimo em aberto", "R$"]],
  acesso_fim: [["dias_antes", "Avisar quando faltarem", "dias"], ["conclusao_max", "Só se tiver feito menos de (% do já liberado)", "%"]],
  certificar: [["dias_entrada", "Tempo mínimo desde a entrada", "dias"]],
  abaixo_turma: [["pontos_abaixo", "Pontos percentuais abaixo da média da turma", "pontos"], ["dias_entrada", "Só depois de quantos dias da entrada", "dias"]],
  sem_retorno: [["tentativas", "Tentativas sem retorno (a partir de)", "vezes"], ["dias", "Dentro dos últimos", "dias"]]
};
/* a regra em uma frase, montada com os valores atuais */
function relRegra(c){
  const p = c.params || {}, n = relNivelNome(c.nivel), v = k => '<b>' + esc(String(p[k] ?? "—")) + '</b>';
  switch(c.tipo){
    case "perigo": return 'A matrícula tem mais de ' + v("meses_matricula") + ' meses e o aluno está <b>há mais de ' + v("dias_sem_acesso") + ' dias sem acessar o Moodle</b> (ou nunca acessou), com menos de ' + v("conclusao_max") + '% do que já foi liberado feito. Nível <b>' + n + '</b>. Quando o aluno entra aqui, a mesma matrícula não repete Nunca acessou, Em risco, Atenção ou Abaixo da turma.';
    case "nunca_acessou": return 'A matrícula está ativa e o aluno <b>nunca entrou no Moodle</b>. Depois de ' + v("carencia_dias") + ' dias da entrada vira <b>' + n + '</b>; antes disso: <b>' + relNivelNome(p.nivel_carencia) + '</b> (boas-vindas).';
    case "risco": return 'O aluno está há ' + v("dias_sem_acesso") + ' dias ou mais <b>sem acessar o Moodle</b> e fez menos de ' + v("conclusao_max") + '% do que já foi liberado. Nível <b>' + n + '</b>.';
    case "atencao": return 'O aluno está há ' + v("dias_sem_acesso") + ' dias ou mais <b>sem acessar o Moodle</b> (e ainda não chegou ao prazo de "Em risco") com menos de ' + v("conclusao_max") + '% do que já foi liberado feito. Nível <b>' + n + '</b>.';
    case "doc_ajuste": return 'A documentação enviada no Moodle foi avaliada como <b>"Necessita ajustes"</b>. Nível <b>' + n + '</b>.';
    case "doc_pendente": return 'A documentação ainda está <b>pendente</b> ' + v("dias_entrada") + ' dias depois da entrada. Nível <b>' + n + '</b>.';
    case "financeiro": return 'Há <b>parcelas vencidas e não pagas</b> (vencidas nos últimos ' + v("janela_dias") + ' dias, somando pelo menos R$ ' + v("valor_minimo") + '). Se a mais antiga passa de ' + v("dias_alta") + ' dias: <b>' + n + '</b>; se é mais recente: <b>' + relNivelNome(p.nivel_recente) + '</b>.';
    case "acesso_fim": return 'O <b>acesso ao curso termina</b> nos próximos ' + v("dias_antes") + ' dias e o aluno <b>ainda não concluiu</b> (fez menos de ' + v("conclusao_max") + '% do que já foi liberado). Nível <b>' + n + '</b>. Quando o Moodle não informa a conclusão do curso, o aluno entra e o motivo avisa.';
    case "certificar": return 'Passaram ' + v("dias_entrada") + ' dias da entrada e a <b>documentação está aprovada</b>: o aluno já pode certificar. Nível <b>' + n + '</b> (contato positivo).';
    case "abaixo_turma": return 'Depois de ' + v("dias_entrada") + ' dias da entrada, a conclusão do aluno está ' + v("pontos_abaixo") + ' pontos ou mais <b>abaixo da média da turma</b>. Nível <b>' + n + '</b>.';
    case "sem_retorno": return 'O aluno já está na lista por outro motivo e teve ' + v("tentativas") + ' ou mais <b>contatos sem retorno</b> (sem retorno, não atendeu ou deixou recado) nos últimos ' + v("dias") + ' dias: soma este motivo com nível <b>' + n + '</b>.';
  }
  return 'Nível <b>' + n + '</b>.';
}
const relPodeEditar = () => !!EU && P.tem(EU.permissoes, "educacional.relacionamento_criterios");
const relQuem = e => String(e || "").split("@")[0].replace(/\./g, " ").replace(/\b\w/g, c => c.toUpperCase());
const relSemResposta = r => !r || /sem retorno|não atendeu|deixou recado/i.test(r);

function relAreaCss(){
  relCss();
  if(document.getElementById("rela-css")) return;
  const s = document.createElement("style"); s.id = "rela-css";
  s.textContent = `
.rela-per{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 14px}
.rela-per select,.rela-per input{border:1px solid var(--line-strong);background:var(--surface);color:var(--ink);border-radius:12px;padding:8px 11px;font:inherit;font-size:13.5px}
.rela-sem{display:flex;gap:6px;align-items:flex-end;height:150px;padding-top:6px}
.rela-sem .m{flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;min-width:0}
.rela-sem .b{flex:1;width:100%;display:flex;align-items:flex-end;justify-content:center}
.rela-sem .b i{display:block;width:60%;max-width:26px;border-radius:4px 4px 0 0;background:var(--v-azul);min-height:2px}
.rela-sem .m:hover .b i{background:var(--marca)}
.rela-sem span{font-size:11px;color:var(--muted);font-weight:700;white-space:nowrap}
.rela-sem em{font-style:normal;font-size:11.5px;font-weight:800;color:var(--ink)}
.rela-res{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:10px;margin:0 0 16px}
.rela-res div{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:12px 14px}
.rela-res b{display:block;font-size:24px;font-weight:800}
.rela-res small{display:block;color:var(--muted);font-weight:600;font-size:12.5px;line-height:1.4}
.rela-res .ok b{color:var(--ok)} .rela-res .mau b{color:var(--critico-texto)}
.rela-intro{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:10px;margin:0 0 18px}
.rela-intro div{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:12px 14px;font-size:13.5px;line-height:1.5;color:var(--muted)}
.rela-intro div b{color:var(--ink)} .rela-intro div strong{display:block;color:var(--ink);font-size:14.5px;margin-bottom:4px}
.rela-intro .n{display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;background:var(--marca-suave);color:var(--marca);font-weight:800;font-size:13px;margin-right:6px}
.rela-h2{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:22px 0 10px;flex-wrap:wrap}
.rela-h2 h2{margin:0;font-size:17px}
.rela-geral{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:14px 16px;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:12px}
.rela-geral div small{display:block;color:var(--muted);font-weight:700;font-size:12px}
.rela-geral div b{font-size:18px}
.rela-geral .obs{grid-column:1/-1;font-size:13.5px;color:var(--muted);white-space:pre-wrap;border-top:1px dashed var(--line);padding-top:10px}
.rela-crits{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,420px),1fr));gap:12px}
.rela-cr{background:var(--surface);border:1px solid var(--line);border-left:5px solid var(--k);border-radius:16px;padding:12px 14px;display:flex;flex-direction:column;gap:8px}
.rela-cr.off{opacity:.62;border-left-style:dashed}
.rela-cr header{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.rela-cr header h3{margin:0;font-size:15.5px;flex:1;min-width:0}
.rela-cr .regra{font-size:13.5px;line-height:1.5;background:var(--surface-2);border-radius:12px;padding:8px 10px}
.rela-cr p{margin:0;font-size:13px;line-height:1.5;color:var(--muted)} .rela-cr p b{color:var(--ink)}
.rela-cr .rodape{display:flex;align-items:center;gap:8px;justify-content:space-between;flex-wrap:wrap;font-size:12px;color:var(--muted);font-weight:600;border-top:1px dashed var(--line);padding-top:7px}
.rela-cr .notas{background:var(--atencao-suave);color:var(--ink);border-radius:12px;padding:8px 10px;font-size:13px;white-space:pre-wrap}
.rela-tag{font-size:11.5px;font-weight:800;border-radius:999px;padding:2px 9px;background:var(--surface-2);color:var(--muted);border:1px solid var(--line)}
.rela-tag.on{background:var(--ok-suave);color:var(--ok);border-color:transparent}
.rela-tag.niv{background:var(--k);color:#fff;border-color:transparent}
.rela-cont{font-weight:800;color:var(--ink)}
.rela-ideias{display:flex;flex-direction:column;gap:8px}
.rela-id{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:10px 12px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;align-items:start}
.rela-id b{font-size:14px} .rela-id p{grid-column:1/-1;margin:0;font-size:13px;color:var(--muted);white-space:pre-wrap}
.rela-id small{grid-column:1/-1;color:var(--muted);font-weight:600;font-size:12px}
.rela-id select{border:1px solid var(--line-strong);background:var(--surface);color:var(--ink);border-radius:10px;padding:5px 8px;font:inherit;font-size:12.5px}
.rela-hist{font-size:13px} .rela-hist li{margin:4px 0;color:var(--muted)} .rela-hist li b{color:var(--ink)}
.rela-f .pr{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:10px}
.rela-f input[type=number],.rela-f input[type=text]{border:1px solid var(--line-strong);background:var(--surface);color:var(--ink);border-radius:12px;padding:9px 11px;font:inherit;font-size:14px}
.rela-f .sw{flex-direction:row!important;align-items:center;gap:8px!important;font-size:14px!important;color:var(--ink)!important}
@media (max-width:700px){ .rela-sem span{font-size:10px} .rela-cr{padding:10px 12px} }`;
  document.head.appendChild(s);
}

/* ---------- período (Contatos e Painel) ---------- */
function relPeriodo(){
  const f = st.f, h = iso(hoje);
  const p = f.per || "mes";
  if(p === "mes") return [iso(inicioMes(hoje)), h, "este mês"];
  if(p === "mes_ant"){ const i = inicioMes(hoje, -1); return [iso(i), iso(new Date(i.getFullYear(), i.getMonth() + 1, 0)), mesNome(i).toLowerCase()]; }
  if(p === "30") return [iso(new Date(hoje.getTime() - 29 * 864e5)), h, "últimos 30 dias"];
  if(p === "90") return [iso(new Date(hoje.getTime() - 89 * 864e5)), h, "últimos 90 dias"];
  if(p === "tudo") return ["2020-01-01", h, "todo o período"];
  return [f.de || iso(inicioMes(hoje)), f.ate || h, "período escolhido"];
}
function relPeriodoHtml(){
  const p = st.f.per || "mes", op = [["mes", "Este mês"], ["mes_ant", "Mês anterior"], ["30", "Últimos 30 dias"], ["90", "Últimos 90 dias"], ["tudo", "Tudo"], ["outro", "Escolher datas"]];
  const [de, ate] = relPeriodo();
  return '<div class="rela-per"><select data-f="per" aria-label="Período">' + op.map(([k, n]) => '<option value="' + k + '"' + (k === p ? ' selected' : '') + '>' + n + '</option>').join("") + '</select>'
    + (p === "outro" ? '<input type="date" data-f="de" value="' + de + '" aria-label="De"><span class="hint">até</span><input type="date" data-f="ate" value="' + ate + '" aria-label="Até">' : '') + '</div>';
}
async function relContatosPeriodo(){
  const [de, ate] = relPeriodo(), k = "relp:" + de + ":" + ate;
  if(D[k]) return D[k];
  const {data, error} = await sb.rpc("rel_painel", {de, ate}); if(error) throw error;
  return (D[k] = Array.isArray(data) ? data : []);
}

/* ---------- Contatos realizados ---------- */
async function telaRelContatos(m){
  relAreaCss();
  const [l] = await Promise.all([relContatosPeriodo(), relCfg(), tabela("cursos"), tabela("turmas")]);
  const f = st.f, filtro = st.filtro, h = iso(hoje);
  const defs = {equipe: x => [x.equipe || "relacionamento"], pessoa: x => [x.por], canal: x => [x.canal], resultado: x => [x.resultado || "(sem resultado)"], categoria: x => [x.categoria || "(sem matrícula)"]};
  const fac = facetas(l, defs);
  const retornos = l.filter(x => x.retorno && x.retorno >= h);
  let lista = l.filter(x => facetaOk(x, defs) && busca({n: x.nome, c: x.curso && cursoNome(x.curso), t: x.turma && turmaNome(x.turma), o: x.obs}, st.q)
    && (!filtro || (filtro === "retorno" ? retornos.includes(x) : filtro === "semresp" ? relSemResposta(x.resultado) : filtro === "resp" ? !relSemResposta(x.resultado) : true)));
  LISTA = lista; ABRIR = relContatoFicha;
  const alunos = new Set(l.map(x => x.aluno)).size;
  const sel = (k, rot, vals, lb) => '<select class="sel" data-f="' + k + '"><option value="">' + esc(rot) + ': todos</option>' + vals.sort((a, b) => String(lb ? lb(a) : a).localeCompare(String(lb ? lb(b) : b), "pt-BR")).map(v => '<option value="' + esc(v) + '"' + (f[k] === v ? ' selected' : '') + '>' + esc(lb ? lb(v) : v) + '</option>').join("") + '</select>';
  m.innerHTML += relPeriodoHtml()
    + kpis([{n: "Contatos registrados", v: l.length, filtro: null, d: relPeriodo()[2]},
      {n: "Alunos contatados", v: alunos},
      {n: "Aluno respondeu", v: l.filter(x => !relSemResposta(x.resultado)).length, filtro: "resp", tom: "ok"},
      {n: "Sem resposta ou sem resultado", v: l.filter(x => relSemResposta(x.resultado)).length, filtro: "semresp", tom: "atencao"},
      {n: "Retornos marcados", v: retornos.length, filtro: "retorno", d: "próximos contatos a fazer"}])
    + '<div class="rel-bar"><input type="search" id="q" placeholder="Buscar aluno, curso, turma ou observação" value="' + esc(st.q) + '">'
    + sel("pessoa", "Feito por", fac.pessoa, relQuem) + sel("canal", "Canal", fac.canal) + sel("resultado", "Resultado", fac.resultado) + '</div>'
    + '<div class="rel-bar2">' + sel("equipe", "Equipe", fac.equipe, relEqNome) + sel("categoria", "Categoria", fac.categoria)
    + '<button class="btn sm rel-csv" type="button" id="rela-xls">' + P.icon("baixar") + '<span>Baixar lista (Excel)</span></button></div>'
    + '<p class="hint" style="margin:-4px 0 10px">' + num(lista.length) + ' contato(s), do mais recente para o mais antigo. Inclui os registrados aqui e no app CORA. Clique na linha para ver tudo.</p>'
    + tabelaHtml([
      ["Data", x => esc(fds(x.data))],
      ["Aluno", x => '<button type="button" class="lnk" data-aluno="' + esc(x.aluno) + '" style="border:0;background:none;padding:0;font:inherit;font-weight:700;color:var(--ink);cursor:pointer;text-align:left">' + esc(x.nome || x.aluno) + '</button>'],
      ["Curso / turma", x => x.curso ? esc(cursoNome(x.curso)) + (x.turma ? '<br><span class="hint">' + esc(turmaNome(x.turma)) + '</span>' : '') : '<span class="hint">—</span>'],
      ["Canal", x => esc(x.canal || "")],
      ["Motivos do contato", x => esc((x.motivos_contato || []).join(", "))],
      ["O que o aluno disse", x => esc(x.motivo_aluno || "—")],
      ["Resultado", x => x.resultado ? pill(x.resultado) : '<span class="hint">—</span>'],
      ["Próximo contato", x => x.retorno ? (x.retorno <= h ? '<b style="color:var(--atencao-texto)">' + esc(fds(x.retorno)) + '</b>' : esc(fds(x.retorno))) : '<span class="hint">—</span>'],
      ["Feito por", x => esc(relQuem(x.por)) + '<div class="hint">' + esc(relEqNome(x.equipe)) + '</div>' + (x.origem === "cora" ? ' <span class="tag-cora">app CORA</span>' : '')]], lista.slice(0, 300))
    + (lista.length > 300 ? '<p class="hint">Mostrando 300 de ' + num(lista.length) + '. Baixe a lista para ver todos.</p>' : '');
  $("rela-xls").onclick = e => relContatosExcel(lista, e.currentTarget);
}
function relContatoFicha(x){
  ficha(x.nome || x.aluno, fds(x.data) + " · " + (x.canal || "") + " · por " + relQuem(x.por), [
    ["Curso", x.curso ? cursoNome(x.curso) : ""], ["Turma", x.turma ? turmaNome(x.turma) : ""], ["Categoria", x.categoria || ""], ["Matrícula", x.mat || ""],
    ["Motivos do contato", (x.motivos_contato || []).join(", ")], ["Motivos na lista", (x.motivos || []).map(t => (REL_MOT[t] || [t])[0]).join(", ")],
    ["O que o aluno disse", x.motivo_aluno || ""], ["Resultado", x.resultado || "Não registrado"], ["Observações", x.obs || ""],
    ["Próximo contato", x.retorno ? fds(x.retorno) : ""],
    ["Depois do contato", [x.voltou_moodle ? "voltou ao Moodle" : "", x.pagou ? "pagou parcela vencida" : "", x.saiu ? "pediu " + x.saiu.toLowerCase() : ""].filter(Boolean).join(" · ") || "nada registrado ainda"],
    ["Equipe", relEqNome(x.equipe)], ["Registrado", x.origem === "cora" ? "no app CORA" : "no CORA Wainer" + (x.cora_status ? " (" + x.cora_status.toLowerCase() + " no CORA)" : "")]],
    '<div style="margin-top:12px"><a class="btn sm" href="#aluno/' + encodeURIComponent(x.aluno) + '">Abrir a ficha do aluno</a></div>');
}
async function relContatosExcel(l, botao){
  const rot = botao.querySelector("span"), txt = rot.textContent; botao.disabled = true; rot.textContent = "Gerando…";
  try{
    await relXlsxCarregar();
    const d = v => v ? new Date(String(v).length === 10 ? v + "T12:00:00" : v) : null;
    const cab = ["Data", "Equipe", "Aluno", "Categoria", "Curso", "Turma", "Canal", "Motivos do contato", "O que o aluno disse", "Resultado", "Observações", "Próximo contato", "Feito por", "Voltou ao Moodle", "Pagou parcela vencida", "Cancelou/trancou em 90 dias", "Onde foi registrado"];
    const ws = XLSX.utils.aoa_to_sheet([cab].concat(l.map(x => [d(x.data), relEqNome(x.equipe), x.nome || x.aluno, x.categoria || "", x.curso ? cursoNome(x.curso) : "", x.turma ? turmaNome(x.turma) : "", x.canal || "", (x.motivos_contato || []).join(", "), x.motivo_aluno || "", x.resultado || "", x.obs || "", d(x.retorno), relQuem(x.por), x.voltou_moodle ? "Sim" : "Não", x.pagou ? "Sim" : "Não", x.saiu || "", x.origem === "cora" ? "App CORA" : "CORA Wainer"])), {cellDates: true, dateNF: "dd/mm/yyyy"});
    ws["!cols"] = cab.map((c, i) => ({wch: [1, 2, 7, 10].includes(i) ? 32 : 16}));
    ws["!autofilter"] = {ref: XLSX.utils.encode_range({s: {r: 0, c: 0}, e: {r: l.length, c: cab.length - 1}})};
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Contatos"); XLSX.writeFile(wb, "Contatos realizados " + iso(hoje) + ".xlsx");
  }catch(e){ alert("Não consegui gerar a planilha: " + (e.message || e)); }
  finally{ botao.disabled = false; rot.textContent = txt; }
}

/* ---------- Painel de indicadores ---------- */
async function telaRelPainel(m){
  relAreaCss();
  const [l, fila, cfg] = await Promise.all([relContatosPeriodo(), relDados(), relCfg(), tabela("cursos"), tabela("turmas")]);
  const [de, ate, rotPer] = relPeriodo();
  const naFila = fila.filter(relNaFila), urg = fila.filter(a => a.nivel === "urgente"), urgSem = urg.filter(relNaFila);
  const pct = (a, b) => b ? Math.round(a / b * 100) + "%" : "—";
  const resp = l.filter(x => !relSemResposta(x.resultado));
  const engT = ["risco", "atencao", "nunca_acessou", "abaixo_turma"], comEng = l.filter(x => (x.motivos || []).some(t => engT.includes(t)) && x.mat), voltou = comEng.filter(x => x.voltou_moodle);
  const comFin = l.filter(x => (x.motivos || []).includes("financeiro")), pagou = comFin.filter(x => x.pagou);
  const saiu = l.filter(x => x.saiu);
  const alunos = new Set(l.map(x => x.aluno)).size;
  // contatos por semana do período (no máximo 16 semanas)
  const ini = new Date(de + "T12:00:00"), fim = new Date(ate + "T12:00:00"), sem = [];
  let s0 = new Date(ini); s0.setDate(s0.getDate() - ((s0.getDay() + 6) % 7));
  while(s0 <= fim){ const s1 = new Date(s0.getTime() + 6 * 864e5), a = iso(s0), b = iso(s1); sem.push({rot: s0.toLocaleDateString("pt-BR", {day: "2-digit", month: "2-digit"}), n: l.filter(x => x.data >= a && x.data <= b).length, a, b}); s0 = new Date(s1.getTime() + 864e5); }
  const semV = sem.slice(-16), mx = Math.max(1, ...semV.map(x => x.n));
  const motFila = Object.keys(REL_MOT).map(k => [(REL_MOT[k] || [k])[0], naFila.filter(a => a.motivos.some(x => x.tipo === k)).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
  m.innerHTML += relPeriodoHtml()
    + '<h2 style="font-size:16px;margin:4px 0 10px">A fila hoje</h2>'
    + kpis([{n: "Para chamar agora", v: naFila.length, d: "fora quem já foi contatado nos últimos " + relDiasFila() + " dias"},
      {n: "Urgentes sem contato", v: urgSem.length, tom: urgSem.length ? "mau" : "ok", d: urg.length ? pct(urg.length - urgSem.length, urg.length) + " dos " + num(urg.length) + " urgentes já contatados" : ""},
      {n: "Alta prioridade", v: naFila.filter(a => a.nivel === "alta").length, tom: "atencao"},
      {n: "Retornos para hoje ou atrasados", v: fila.filter(a => a.ultimo && a.ultimo.retorno && a.ultimo.retorno <= iso(hoje) && a.ultimo.resultado !== "Pediu para não ser contatado").length}])
    + '<h2 style="font-size:16px;margin:18px 0 10px">Contatos · ' + esc(rotPer) + '</h2>'
    + kpis([{n: "Contatos registrados", v: l.length}, {n: "Alunos contatados", v: alunos, d: l.length ? (l.length / Math.max(1, alunos)).toLocaleString("pt-BR", {maximumFractionDigits: 1}) + " contato(s) por aluno" : ""},
      {n: "Taxa de resposta", v: pct(resp.length, l.length), tom: "ok", d: num(resp.length) + " com retorno do aluno"},
      {n: "Retornos marcados", v: l.filter(x => x.retorno).length}])
    + '<h2 style="font-size:16px;margin:18px 0 6px">O que aconteceu depois do contato</h2><p class="hint" style="margin:0 0 10px">Compara a data do contato com o Moodle, os títulos e as movimentações do CORA.</p>'
    + '<div class="rela-res">'
    + '<div class="ok"><b>' + pct(voltou.length, comEng.length) + '</b><small>voltaram ao Moodle depois do contato<br>' + num(voltou.length) + ' de ' + num(comEng.length) + ' contatos por engajamento</small></div>'
    + '<div class="ok"><b>' + pct(pagou.length, comFin.length) + '</b><small>pagaram uma parcela vencida depois do contato<br>' + num(pagou.length) + ' de ' + num(comFin.length) + ' contatos com atraso</small></div>'
    + '<div class="mau"><b>' + num(saiu.length) + '</b><small>pediram cancelamento ou trancamento em até 90 dias depois do contato<br>' + num(saiu.filter(x => x.saiu === "Cancelamento").length) + ' cancelamento(s) · ' + num(saiu.filter(x => x.saiu === "Trancamento").length) + ' trancamento(s)</small></div></div>'
    + '<div class="painel" style="margin:0 0 14px"><h3>Contatos por semana</h3>' + (l.length ? '<div class="rela-sem" role="img" aria-label="Contatos por semana">' + semV.map(x => '<div class="m" title="Semana de ' + esc(fds(x.a)) + ' a ' + esc(fds(x.b)) + ': ' + x.n + ' contato(s)"><em>' + (x.n || "") + '</em><div class="b"><i style="height:' + (x.n / mx * 100) + '%"></i></div><span>' + esc(x.rot) + '</span></div>').join("") + '</div>' : '<p class="hint">Nenhum contato no período.</p>') + '</div>'
    + '<div class="dois">' + barras("Contatos por equipe", contar(l, x => relEqNome(x.equipe)), 4) + barras("Fila de hoje por equipe", Object.keys(REL_EQUIPES).map(k => [relEqNome(k), relDaEquipe(fila, k).filter(relNaFila).length]).sort((a, b) => b[1] - a[1]), 4) + '</div>'
    + '<div class="dois">' + barras("Contatos por pessoa", contar(l, x => relQuem(x.por)), 10) + barras("Por canal", contar(l, x => x.canal), 6) + '</div>'
    + '<div class="dois">' + barras("Resultado", contar(l, x => x.resultado || "Sem resultado registrado"), 8) + barras("O que o aluno disse", contar(l.filter(x => x.motivo_aluno), x => x.motivo_aluno), 8) + '</div>'
    + '<div class="dois">' + barras("Motivos do contato", contar(l.flatMap(x => (x.motivos_contato || []).map(v => ({v}))), x => x.v), 8) + barras("Por categoria de curso", contar(l, x => x.categoria || "(sem matrícula)"), 8) + '</div>'
    + '<div class="dois">' + barras("Fila de hoje por motivo", motFila, 10) + barras("Fila de hoje por curso", contar(naFila.flatMap(a => (a.cursos || []).map(c => ({c}))), x => cursoNome(x.c)), 10) + '</div>';
}

/* ---------- Como definimos quem chamar (explicação + edição) ---------- */
async function telaRelCriterios(m){
  relAreaCss();
  const [cfg, fila, hist, ideias] = await Promise.all([relCfg(true), relDados().catch(() => []),
    sb.from("rel_criterios_hist").select("*").order("em", {ascending: false}).limit(25).then(r => r.data || []),
    sb.from("rel_ideias").select("*").order("em", {ascending: false}).then(r => r.data || [])]);
  const g = cfg.geral, pode = relPodeEditar();
  const naFila = fila.filter(relNaFila);
  const qtd = t => naFila.filter(a => a.motivos.some(x => x.tipo === t)).length;
  const btn = (attr, txt, cls) => pode ? '<button class="btn sm' + (cls ? " " + cls : "") + '" type="button" ' + attr + '>' + txt + '</button>' : '';
  m.innerHTML += '<div class="rela-intro">'
    + '<div><strong><span class="n">1</span>Quem entra</strong>Só alunos com <b>matrícula ativa</b>' + ((g.categorias || []).length ? ' nas categorias <b>' + esc(g.categorias.join(", ")) + '</b>' : ' de todos os cursos') + '. O <b>Wainer Play</b> fica fora (tem área própria). Cada critério ligado abaixo pode colocar o aluno na lista, e um aluno pode ter vários motivos ao mesmo tempo.</div>'
    + '<div><strong><span class="n">%</span>Conclusão = o que já foi liberado</strong>Toda porcentagem de conclusão da régua é sobre as atividades <b>já liberadas</b> no Moodle, não sobre o curso inteiro: quem está em dia com o que já abriu não aparece como atrasado. Liberadas = as disciplinas cuja data no <b>cronograma da turma</b> (calendário educacional) já chegou. Turma sem cronograma no CORA: o máximo de atividades que alguém da turma já concluiu.</div>'
    + '<div><strong><span class="n">2</span>Nível de cada motivo</strong>Cada motivo tem um nível: <b>Urgente</b>, <b>Alta</b> ou <b>Média</b>. O nível do aluno é o mais alto entre os motivos dele.</div>'
    + '<div><strong><span class="n">3</span>Pontuação de risco</strong>Cada motivo soma pontos pelo nível (Urgente <b>' + g.peso_urgente + '</b>, Alta <b>' + g.peso_alta + '</b>, Média <b>' + g.peso_media + '</b>). A lista é ordenada pela soma: quem tem mais motivos e mais graves aparece primeiro.</div>'
    + '<div><strong><span class="n">4</span>Quem chama</strong>Cada critério tem a equipe responsável: <b>Relacionamento com o Cliente</b> e <b>Documentação e certificação</b> (Educacional) ou <b>Cobrança</b> (Financeiro). Em Quem chamar, cada equipe vê só os motivos dela.</div>'
    + '<div><strong><span class="n">5</span>Depois do contato</strong>Quem foi contatado sai da fila <b>daquela equipe</b> por <b>' + g.dias_fora_fila + ' dias</b>, ou até a data de próximo contato marcada. Quem "pediu para não ser contatado" sai de vez.</div></div>'
    + '<div class="aviso"><span>' + (pode ? '<b>Você pode editar esta régua.</b> Mudou um prazo ou um nível, a lista de Quem chamar muda na hora. Cada alteração fica no histórico no fim da página, com quem mudou e quando.' : 'Esta é a régua usada hoje. Para sugerir uma mudança, registre uma ideia no fim da página.') + '</span></div>'
    + '<div class="rela-h2"><h2>Configuração geral</h2>' + btn('data-rela-geral="1"', 'Editar') + '</div>'
    + '<div class="rela-geral"><div><small>Sai da fila depois do contato</small><b>' + g.dias_fora_fila + ' dias</b></div><div><small>Pontos · Urgente</small><b>' + g.peso_urgente + '</b></div><div><small>Pontos · Alta</small><b>' + g.peso_alta + '</b></div><div><small>Pontos · Média</small><b>' + g.peso_media + '</b></div>'
    + '<div><small>Categorias que entram</small><b style="font-size:14px">' + esc((g.categorias || []).length ? g.categorias.join(", ") : "Todas") + '</b></div>'
    + (g.observacoes ? '<div class="obs"><b>Anotações da equipe:</b> ' + esc(g.observacoes) + '</div>' : '') + '</div>'
    + '<div class="rela-h2"><h2>Critérios</h2><span class="hint">' + cfg.crit.filter(c => c.ativo).length + ' ligados · ' + cfg.crit.filter(c => !c.ativo).length + ' em estudo (desligados)</span></div>'
    + '<div class="rela-crits">' + cfg.crit.map(c => { const cor = (REL_NIVEL[c.nivel] || REL_NIVEL.media)[1], n = qtd(c.tipo);
      return '<article class="rela-cr' + (c.ativo ? '' : ' off') + '" style="--k:' + cor + '"><header><h3>' + esc(c.nome) + '</h3><span class="rela-tag ' + (c.ativo ? 'on' : '') + '">' + (c.ativo ? 'Ligado' : 'Desligado · em estudo') + '</span><span class="rela-tag niv">' + esc(relNivelNome(c.nivel)) + '</span></header>'
        + '<p><b>Quem chama:</b> ' + esc(relEqNome(c.equipe)) + ' <span class="hint">(' + esc((REL_EQUIPES[c.equipe] || ["", "Educacional"])[1]) + ')</span></p>'
        + '<div class="regra"><b>Entra na lista quando:</b> ' + relRegra(c) + ((c.categorias || []).length ? ' Só para <b>' + esc(c.categorias.join(", ")) + '</b>.' : '') + '</div>'
        + (c.explicacao ? '<p><b>Por que chamar:</b> ' + esc(c.explicacao) + '</p>' : '')
        + (c.como_abordar ? '<p><b>Como abordar:</b> ' + esc(c.como_abordar) + '</p>' : '')
        + (c.notas ? '<div class="notas"><b>Em discussão:</b> ' + esc(c.notas) + '</div>' : '')
        + '<div class="rodape"><span>' + (c.ativo ? '<span class="rela-cont">' + num(n) + '</span> aluno(s) na fila hoje por este motivo' : 'Desligado: não coloca ninguém na lista') + (c.atualizado_por ? ' · alterado por ' + esc(relQuem(c.atualizado_por)) + ' em ' + esc(new Date(c.atualizado_em).toLocaleDateString("pt-BR")) : '') + '</span>'
        + btn('data-rela-crit="' + esc(c.tipo) + '"', 'Editar') + '</div></article>'; }).join("") + '</div>'
    + '<div class="rela-h2"><h2>Ideias e pontos para pensar</h2><button class="btn sm" type="button" data-rela-ideia="nova">+ Nova ideia</button></div>'
    + '<p class="hint" style="margin:-4px 0 10px">Prazos a testar, critérios novos, coisas que a equipe percebeu nos contatos. Quando uma ideia for aprovada, ela vira um critério ou uma mudança acima.</p>'
    + '<div class="rela-ideias">' + (ideias.length ? ideias.map(i => '<div class="rela-id"><b>' + esc(i.titulo) + '</b>'
      + (pode || i.por === String(EU.email || "").toLowerCase() ? '<select data-rela-sit="' + i.id + '" aria-label="Situação">' + ["Em discussão", "Aprovada", "Implementada", "Descartada"].map(s => '<option' + (s === i.situacao ? ' selected' : '') + '>' + s + '</option>').join("") + '</select>' : '<span class="rela-tag">' + esc(i.situacao) + '</span>')
      + (i.descricao ? '<p>' + esc(i.descricao) + '</p>' : '') + '<small>por ' + esc(relQuem(i.por)) + ' em ' + esc(new Date(i.em).toLocaleDateString("pt-BR")) + '</small></div>').join("") : '<div class="empty">Nenhuma ideia registrada ainda.</div>') + '</div>'
    + '<details style="margin-top:20px"><summary class="hint" style="cursor:pointer;font-weight:700">Histórico de alterações da régua</summary><ul class="rela-hist">'
    + (hist.length ? hist.map(h => '<li><b>' + esc(new Date(h.em).toLocaleString("pt-BR", {dateStyle: "short", timeStyle: "short"})) + '</b> · ' + esc(relQuem(h.por)) + ' · ' + esc(h.chave === "geral" ? "Configuração geral" : ((cfg.crit.find(c => c.tipo === h.chave) || {}).nome || h.chave)) + ': ' + esc(relDiff(h.antes, h.depois)) + '</li>').join("") : '<li>Nenhuma alteração ainda.</li>') + '</ul></details>';
}
const REL_CAMPOS = {equipe: "equipe", ativo: "ligado", nivel: "nível", nome: "nome", categorias: "categorias", explicacao: "por que chamar", como_abordar: "como abordar", notas: "em discussão", dias_fora_fila: "dias fora da fila", peso_urgente: "pontos urgente", peso_alta: "pontos alta", peso_media: "pontos média", observacoes: "anotações"};
function relDiff(a, b){
  a = a || {}; b = b || {}; const out = [];
  Object.keys(b).forEach(k => {
    if(k === "params"){ Object.keys(Object.assign({}, a.params, b.params)).forEach(p => { if(String((a.params || {})[p]) !== String((b.params || {})[p])) out.push(p.replace(/_/g, " ") + " " + ((a.params || {})[p] ?? "—") + " → " + ((b.params || {})[p] ?? "—")); }); return; }
    if(JSON.stringify(a[k]) === JSON.stringify(b[k]) || !REL_CAMPOS[k]) return;
    const fmt = v => Array.isArray(v) ? (v.join(", ") || "todas") : typeof v === "boolean" ? (v ? "sim" : "não") : k === "nivel" ? relNivelNome(v) : k === "equipe" ? relEqNome(v) : (String(v ?? "—").length > 40 ? "texto alterado" : String(v ?? "—"));
    out.push(REL_CAMPOS[k] + " " + fmt(a[k]) + " → " + fmt(b[k]));
  });
  return out.join("; ") || "sem mudança visível";
}
const relCategorias = () => [...new Set((D.cursos || []).map(c => c.CategoriaCurso).filter(Boolean))].filter(c => c !== "Assinatura").sort((a, b) => a.localeCompare(b, "pt-BR"));
const relCatsHtml = (nome, marcadas) => '<span class="ops">' + relCategorias().map(c => '<label><input type="checkbox" name="' + nome + '" value="' + esc(c) + '"' + ((marcadas || []).includes(c) ? ' checked' : '') + '>' + esc(c) + '</label>').join("") + '</span>';
const relNivelSel = (nome, v, comNenhum) => '<select name="' + nome + '">' + (comNenhum ? [["nenhum", "Não entra na lista"]] : []).concat(REL_NIVEIS).map(([k, n]) => '<option value="' + k + '"' + (k === v ? ' selected' : '') + '>' + n + '</option>').join("") + '</select>';
function relDlgFim(){ return '<div class="hint" id="rela-msg"></div><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn" type="button" data-fechar="1">Cancelar</button><button class="btn primary" type="submit">Salvar</button></div></form>'; }
async function relSalvou(){ $("dlg").close(); D.rel = null; await relCfg(true); render(true); }

function relEditarCriterio(tipo){
  const c = (D.relCfg.crit || []).find(x => x.tipo === tipo); if(!c) return;
  const ps = REL_PARAMS[tipo] || [], p = c.params || {};
  $("dlg").innerHTML = '<form class="dlg rel-f rela-f" id="rela-f"><h2>Editar critério</h2>'
    + '<label class="sw"><input type="checkbox" name="ativo"' + (c.ativo ? ' checked' : '') + '> Critério ligado (coloca alunos na lista)</label>'
    + '<div class="pr"><label>Nome<input type="text" name="nome" value="' + esc(c.nome) + '" required></label><label>Nível<select name="nivel">' + REL_NIVEIS.map(([k, n]) => '<option value="' + k + '"' + (k === c.nivel ? ' selected' : '') + '>' + n + '</option>').join("") + '</select></label>'
    + '<label>Equipe que chama<select name="equipe">' + Object.entries(REL_EQUIPES).map(([k, [n, st2]]) => '<option value="' + k + '"' + (k === (c.equipe || "relacionamento") ? ' selected' : '') + '>' + esc(n) + ' (' + st2 + ')</option>').join("") + '</select></label></div>'
    + (ps.length ? '<div class="pr">' + ps.map(([k, rot, u]) => '<label>' + esc(rot) + (u === "nivel" ? relNivelSel("p_" + k, p[k], true) : '<input type="number" name="p_' + k + '" min="0" step="1" value="' + esc(p[k] ?? "") + '" required>' + '<span class="hint" style="font-weight:600">' + esc(u) + '</span>') + '</label>').join("") + '</div>' : '')
    + '<label>Só para estas categorias <span class="hint" style="font-weight:600">(nenhuma marcada = todas)</span>' + relCatsHtml("cat", c.categorias) + '</label>'
    + '<label>Por que chamar<textarea name="explicacao" rows="2">' + esc(c.explicacao || "") + '</textarea></label>'
    + '<label>Como abordar<textarea name="como_abordar" rows="2">' + esc(c.como_abordar || "") + '</textarea></label>'
    + '<label>Em discussão <span class="hint" style="font-weight:600">(dúvidas, prazos a testar, o que considerar)</span><textarea name="notas" rows="3">' + esc(c.notas || "") + '</textarea></label>'
    + relDlgFim();
  $("dlg").showModal();
  $("rela-f").onsubmit = async e => {
    e.preventDefault(); const F = e.target.elements, b = e.target.querySelector("[type=submit]"); b.disabled = true;
    const params = Object.assign({}, p); ps.forEach(([k, , u]) => { const v = F["p_" + k].value; params[k] = u === "nivel" ? v : Number(v); });
    const upd = {ativo: F.ativo.checked, nome: F.nome.value.trim(), nivel: F.nivel.value, equipe: F.equipe.value, params, categorias: [...e.target.querySelectorAll('input[name=cat]:checked')].map(x => x.value),
      explicacao: F.explicacao.value.trim() || null, como_abordar: F.como_abordar.value.trim() || null, notas: F.notas.value.trim() || null};
    const {error} = await sb.from("rel_criterios").update(upd).eq("tipo", tipo);
    if(error){ b.disabled = false; $("rela-msg").textContent = "Não salvou: " + error.message; return; }
    relSalvou();
  };
}
function relEditarGeral(){
  const g = D.relCfg.geral;
  $("dlg").innerHTML = '<form class="dlg rel-f rela-f" id="rela-f"><h2>Configuração geral</h2>'
    + '<div class="pr"><label>Dias fora da fila depois do contato<input type="number" name="dias_fora_fila" min="0" value="' + g.dias_fora_fila + '" required></label>'
    + '<label>Pontos · Urgente<input type="number" name="peso_urgente" min="0" value="' + g.peso_urgente + '" required></label>'
    + '<label>Pontos · Alta<input type="number" name="peso_alta" min="0" value="' + g.peso_alta + '" required></label>'
    + '<label>Pontos · Média<input type="number" name="peso_media" min="0" value="' + g.peso_media + '" required></label></div>'
    + '<label>Categorias de curso que entram na lista <span class="hint" style="font-weight:600">(nenhuma marcada = todas)</span>' + relCatsHtml("cat", g.categorias) + '</label>'
    + '<label>Anotações da equipe sobre a régua<textarea name="observacoes" rows="3">' + esc(g.observacoes || "") + '</textarea></label>'
    + relDlgFim();
  $("dlg").showModal();
  $("rela-f").onsubmit = async e => {
    e.preventDefault(); const F = e.target.elements, b = e.target.querySelector("[type=submit]"); b.disabled = true;
    const upd = {dias_fora_fila: +F.dias_fora_fila.value, peso_urgente: +F.peso_urgente.value, peso_alta: +F.peso_alta.value, peso_media: +F.peso_media.value,
      categorias: [...e.target.querySelectorAll('input[name=cat]:checked')].map(x => x.value), observacoes: F.observacoes.value.trim() || null};
    const {error} = await sb.from("rel_config").update(upd).eq("id", 1);
    if(error){ b.disabled = false; $("rela-msg").textContent = "Não salvou: " + error.message; return; }
    relSalvou();
  };
}
function relNovaIdeia(){
  $("dlg").innerHTML = '<form class="dlg rel-f rela-f" id="rela-f"><h2>Nova ideia para a régua</h2>'
    + '<label>Título<input type="text" name="titulo" required placeholder="Ex.: chamar quem não assistiu à primeira aula ao vivo"></label>'
    + '<label>Detalhes<textarea name="descricao" rows="4" placeholder="O que considerar, qual prazo testar, por que faz sentido"></textarea></label>' + relDlgFim();
  $("dlg").showModal();
  $("rela-f").onsubmit = async e => {
    e.preventDefault(); const F = e.target.elements, b = e.target.querySelector("[type=submit]"); b.disabled = true;
    const {error} = await sb.from("rel_ideias").insert({titulo: F.titulo.value.trim(), descricao: F.descricao.value.trim() || null, por: String(EU.email || "").toLowerCase()});
    if(error){ b.disabled = false; $("rela-msg").textContent = "Não salvou: " + error.message; return; }
    $("dlg").close(); render(true);
  };
}
document.addEventListener("click", e => {
  const c = e.target.closest("[data-rela-crit]"); if(c){ relEditarCriterio(c.dataset.relaCrit); return; }
  if(e.target.closest("[data-rela-geral]")){ relEditarGeral(); return; }
  if(e.target.closest("[data-rela-ideia]")){ relNovaIdeia(); return; }
});
document.addEventListener("change", async e => {
  const s = e.target.closest("[data-rela-sit]"); if(!s) return;
  const {error} = await sb.from("rel_ideias").update({situacao: s.value, atualizado_em: new Date().toISOString()}).eq("id", +s.dataset.relaSit);
  if(error) alert("Não salvou: " + error.message);
});
Object.assign(TELAS, {"rel-contatos": telaRelContatos, "rel-painel": telaRelPainel, "rel-criterios": telaRelCriterios});
