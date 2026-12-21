/* ---------- Calendário educacional: edição no Cora Wainer ----------
   Vale depois da virada (cora_dono: cora_calendario e cora_evento_tarefas = 'cora'). Antes disso a tela fica só leitura.
   - Novo evento / Editar evento / Excluir: tabela cora_calendario (permissão educacional.calendario_editar).
   - Distribuir tarefas (do evento ou do mês): RPC cora_cal_gerar_tarefas, com as regras REGRAS_TIPOS_EVENTO,
     REGRAS_TAREFAS_EVENTO e CONFIG_LEMBRETES (simula antes e mostra o que vai criar).
   - Tarefa OK / Reabrir: RPC cora_tarefa_status (o responsável da tarefa ou quem edita o calendário).
   O banco mantém tarefa ↔ preparo do calendário sincronizados e copia tudo para a planilha (espelho reverso). */
"use strict";
const CALED = {pronto: false, dono: "planilha", pode: false, tipos: [], equipe: []};
const CAL_ST_OPC = ["Pendente", "OK", "-"];
async function calEdInit(){
  if(CALED.pronto) return CALED;
  CALED.pode = !!EU && P.tem(EU.permissoes, "educacional.calendario_editar");
  try{ const {data} = await sb.rpc("cora_dono_de", {p_tabela: "cora_calendario"}); CALED.dono = data || "planilha"; }catch(_){}
  CALED.edita = CALED.pode && CALED.dono === "cora";
  try{ const [t, q, r] = await Promise.all([sb.from("cora_regras_tipos_evento").select("TipoEvento,Modalidade,Ativa,RegrasPermitidas"), sb.from("cora_equipe").select("IDEquipe,Nome,Email,Ativo"),
      sb.from("cora_regras_tarefas").select("IDRegra,ColunaStatusCalendario,ModalidadeObrigatoria,Ativa")]);
    CALED.tipos = (t.data || []).filter(x => /true|sim|1/i.test(x.Ativa || "")); CALED.equipe = (q.data || []).filter(x => !/inativ/i.test(x.Ativo || ""));
    CALED.regras = (r.data || []).filter(x => /true|sim|1/i.test(x.Ativa || "")); }catch(_){}
  await Promise.all([tabela("cursos"), tabela("turmas")]).catch(() => {});
  CALED.pronto = true; return CALED;
}
/* itens de preparo que valem para um tipo de evento (pelas regras dele): Pendente nesses, "-" nos outros */
function calPreparoDoTipo(tipo, modalidade){
  const t = (CALED.tipos || []).find(x => norm(x.TipoEvento) === norm(tipo)); if(!t) return null;
  const ids = String(t.RegrasPermitidas || "").split(/[,;\n]+/).map(x => x.trim()).filter(Boolean), mod = norm(modalidade || t.Modalidade);
  const cols = new Set((CALED.regras || []).filter(r => ids.includes(r.IDRegra) && r.ColunaStatusCalendario && (!r.ModalidadeObrigatoria || norm(r.ModalidadeObrigatoria) === mod)).map(r => r.ColunaStatusCalendario));
  return Object.fromEntries(CAL_CHECK.map(([k]) => [k, cols.has(k) ? "Pendente" : "-"]));
}
function calLimparCache(){ delete D["aba:CALENDARIO_GERAL"]; delete D["aba:EVENTO_TAREFAS"]; CONF_CACHE = null; }
const calBR = iso => { const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? m[3] + "/" + m[2] + "/" + m[1] : ""; };
const calISO = s => { const d = dataBR(s); return d ? iso(d) : ""; };
const calMeu = t => { const l = String(t.IDEquipe || "").trim().toLowerCase(); if(!EU || !l) return false;
  const email = String(EU.email || "").toLowerCase(); const q = CALED.equipe.find(x => String(x.IDEquipe).toLowerCase() === l);
  return email.split("@")[0] === l || (q && String(q.Email || "").toLowerCase() === email); };

/* botões na barra do Calendário */
function calBotoes(){
  if(!CALED.edita) return CALED.pode && CALED.dono !== "cora" ? '<span class="hint" style="margin-left:auto">Edição do calendário ainda pelo AppSheet</span>' : '';
  const mes = st.calmes && st.calmes !== "prox" ? st.calmes : null;
  return '<span style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap">'
    + (mes ? '<button class="btn" type="button" data-cal-distmes="' + esc(mes) + '" title="Cria as tarefas da equipe de todos os eventos deste mês, pelas regras do calendário">Distribuir tarefas do mês</button>' : '')
    + '<a class="btn" href="#cal-importar">Importar eventos</a><button class="btn primary" type="button" data-cal-novo="1">Novo evento</button></span>';
}
/* ações no rodapé dos detalhes do evento */
function calAcoesEvento(e){
  if(!CALED.edita) return '';
  return '<button class="btn" type="button" data-cal-dist="' + esc(e.IDEvento) + '">Distribuir tarefas</button>'
    + '<button class="btn" type="button" data-cal-editar="' + esc(e.IDEvento) + '">Editar evento</button>';
}
/* botão em cada tarefa do evento */
function calAcaoTarefa(t){
  if(CALED.dono !== "cora" || !(CALED.pode || calMeu(t))) return '';
  const ok = okVal(t.Status);
  return '<button class="btn sm" type="button" data-cal-tarefa="' + esc(t.IDTarefa) + '" data-st="' + (ok ? 'Pendente' : 'OK') + '">' + (ok ? 'Reabrir' : 'Marcar OK') + '</button>';
}

function calForm(e, forcarNovo){
  const novo = !e || !!forcarNovo;
  e = novo ? Object.assign({StatusEvento: "Planejado", EventoDiaInteiro: "Não"}, e || {}) : e;
  const opt = (lista, v) => { const l = lista.slice(); if(v && !l.includes(v)) l.unshift(v); return l.map(x => '<option' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>').join(""); };
  const tipos = [...new Set(CALED.tipos.map(x => x.TipoEvento))];
  const mods = ["Zoom", "Meet", "Moodle", "Hotmart", "Presencial", "Online"];
  const cursos = (D.cursos || []).slice().sort((a, b) => String(cursoNome(a.IDCurso)).localeCompare(cursoNome(b.IDCurso), "pt-BR"));
  const turmas = (D.turmas || []).filter(t => !e.IDCurso || t.IDCurso === e.IDCurso || t.IDTurma === e.IDTurma).sort((a, b) => String(turmaNome(a.IDTurma)).localeCompare(turmaNome(b.IDTurma), "pt-BR"));
  const sel = (nome, lista, v, vazio) => '<select name="' + nome + '">' + (vazio ? '<option value="">' + esc(vazio) + '</option>' : '') + lista + '</select>';
  const inp = (nome, v, tipo, extra) => '<input name="' + nome + '" type="' + (tipo || "text") + '" value="' + esc(v || "") + '"' + (extra || "") + '>';
  const di = /^sim|true/i.test(e.EventoDiaInteiro || "");
  $("dlg").innerHTML = '<div class="dlg pd-ficha"><div class="pd-cab"><div><h2>' + (novo ? 'Novo evento' : 'Editar evento') + '</h2><p class="hint" style="margin:0">Salva no Cora Wainer; a planilha do CORA recebe a cópia em alguns minutos.</p></div><button class="pd-x" type="button" data-fechar="1" aria-label="Fechar">×</button></div>'
    + '<form class="pd-form" data-cal-salvar="' + esc(novo ? "" : e.IDEvento) + '">'
    + '<div class="pd-g2"><label>Tipo de evento' + sel("TipoEvento", opt(tipos, e.TipoEvento), e.TipoEvento, "Escolha") + '</label><label>Título' + inp("TituloEvento", e.TituloEvento, "text", ' required maxlength="200"') + '</label></div>'
    + '<div class="pd-g2"><label>Data' + inp("DataEvento", calISO(e.DataEvento), "date", " required") + '</label><label>Dia inteiro<select name="EventoDiaInteiro">' + opt(["Não", "Sim"], di ? "Sim" : "Não") + '</select></label></div>'
    + '<div class="pd-g2"><label>Início' + inp("HoraInicio", hm(e.HoraInicio), "time") + '</label><label>Fim' + inp("HoraFim", hm(e.HoraFim), "time") + '</label></div>'
    + '<div class="pd-g2"><label>Curso' + sel("IDCurso", cursos.map(c => '<option value="' + esc(c.IDCurso) + '"' + (c.IDCurso === e.IDCurso ? ' selected' : '') + '>' + esc(cursoNome(c.IDCurso)) + '</option>').join(""), e.IDCurso, "—") + '</label>'
    + '<label>Turma' + sel("IDTurma", turmas.map(t => '<option value="' + esc(t.IDTurma) + '"' + (t.IDTurma === e.IDTurma ? ' selected' : '') + '>' + esc(cursoTurma(t.IDTurma, t.IDCurso)) + '</option>').join(""), e.IDTurma, "—") + '</label></div>'
    + '<label>Outras turmas juntas (códigos separados por vírgula)' + inp("IDTurmasVinculadas", e.IDTurmasVinculadas) + '</label>'
    + '<div class="pd-g2"><label>Professor(es)' + inp("Professor", e.Professor) + '</label><label>Modalidade' + sel("Modalidade", opt(mods, e.Modalidade), e.Modalidade, "—") + '</label></div>'
    + '<div class="pd-g2"><label>Suporte' + sel("Suporte", CALED.equipe.map(q => '<option value="' + esc(q.IDEquipe) + '"' + (String(e.Suporte || "").split(/[,;]\s*/).includes(q.IDEquipe) ? ' selected' : '') + '>' + esc(q.Nome || pessoaLogin(q.IDEquipe)) + '</option>').join(""), e.Suporte, "—") + '</label>'
    + '<label>Situação' + sel("StatusEvento", opt(["Planejado", "Concluído", "Cancelado"], e.StatusEvento), e.StatusEvento) + '</label></div>'
    + '<div class="pd-g2"><label>Plantão: início' + inp("PlantaoInicio", hm(e.PlantaoInicio), "time") + '</label><label>Plantão: fim' + inp("PlantaoFim", hm(e.PlantaoFim), "time") + '</label></div>'
    + '<label>Link do Zoom / Meet' + inp("LinkZoom", e.LinkZoom, "url") + '</label>'
    + '<fieldset class="pd-g2" style="border:1px solid var(--line);border-radius:12px;padding:10px"><legend class="hint">Preparo do evento (OK some das pendências; “-” = não se aplica)</legend>'
    + CAL_CHECK.map(([k, n]) => '<label>' + esc(n) + sel(k, opt(CAL_ST_OPC, e[k] || ""), e[k], "(vazio)") + '</label>').join("") + '</fieldset>'
    + '<label>Informações gerais<textarea name="InformacoesGerais" rows="3">' + esc(e.InformacoesGerais || "") + '</textarea></label>'
    + '<details><summary class="hint">Logística (presencial)</summary><div class="pd-g2" style="margin-top:8px"><label>Hotel' + inp("Hotel", e.Hotel) + '</label><label>Voos' + inp("StatusVoos", e.StatusVoos) + '</label><label>Hospedagem' + inp("StatusHospedagem", e.StatusHospedagem) + '</label><label>Equipamentos' + inp("Equipamentos", e.Equipamentos) + '</label></div></details>'
    + '<div class="pd-acoes">' + (novo ? '' : '<button class="btn" type="button" data-cal-excluir="' + esc(e.IDEvento) + '" style="margin-right:auto;color:var(--critico-texto)">Excluir evento</button>')
    + '<button class="btn" type="button" data-fechar="1">Cancelar</button><button class="btn primary" type="submit">' + (novo ? 'Criar evento' : 'Salvar') + '</button></div></form></div>';
  if(!$("dlg").open) $("dlg").showModal();
  $("dlg").querySelector('[name="IDCurso"]').addEventListener("change", ev => { const c = ev.target.value, s = $("dlg").querySelector('[name="IDTurma"]');
    s.innerHTML = '<option value="">—</option>' + (D.turmas || []).filter(t => !c || t.IDCurso === c).map(t => '<option value="' + esc(t.IDTurma) + '">' + esc(cursoTurma(t.IDTurma, t.IDCurso)) + '</option>').join(""); });
  $("dlg").querySelector('[name="IDCurso"]').required = true;
  $("dlg").querySelector('[name="TipoEvento"]').required = true;
  const ajustarPreparo = () => { if(!novo) return; const f = $("dlg").querySelector("form"), p = calPreparoDoTipo(f.TipoEvento.value, f.Modalidade.value); if(!p) return;
    CAL_CHECK.forEach(([k]) => { const s2 = f.querySelector('[name="' + k + '"]'); if(s2){ if(![...s2.options].some(o => o.value === p[k])) s2.add(new Option(p[k], p[k])); s2.value = p[k]; } }); };
  $("dlg").querySelector('[name="TipoEvento"]').addEventListener("change", ev => { const t = CALED.tipos.find(x => x.TipoEvento === ev.target.value), m = $("dlg").querySelector('[name="Modalidade"]');
    if(t && t.Modalidade && !m.value){ if(![...m.options].some(o => o.value === t.Modalidade)) m.add(new Option(t.Modalidade, t.Modalidade)); m.value = t.Modalidade; } ajustarPreparo(); });
  $("dlg").querySelector('[name="Modalidade"]').addEventListener("change", ajustarPreparo);
  if(novo && e.TipoEvento) ajustarPreparo();
}

async function calDistribuir(rotulo, args){
  try{
    const s = await sb.rpc("cora_cal_gerar_tarefas", Object.assign({p_simular: true}, args)); if(s.error) throw s.error;
    const r = s.data, n = r.tarefasNovas, er = r.erros || [];
    const quem = {}; (r.amostra || []).forEach(t => quem[t.IDEquipe] = (quem[t.IDEquipe] || 0) + 1);
    if(!n){ alert("Nenhuma tarefa nova para " + rotulo + "." + (r.metricas.jaExistentes ? "\n" + r.metricas.jaExistentes + " já estavam distribuídas." : "") + (er.length ? "\n\nAvisos:\n" + er.slice(0, 8).map(x => "• " + x.erro).join("\n") : "")); return; }
    if(!confirm("Distribuir " + n + " tarefa(s) para " + rotulo + "?" + (r.metricas.jaExistentes ? "\n(" + r.metricas.jaExistentes + " já existiam e não mudam.)" : "")
      + (er.length ? "\n\nAvisos (" + er.length + "):\n" + er.slice(0, 6).map(x => "• " + x.erro).join("\n") : ""))) return;
    const g = await sb.rpc("cora_cal_gerar_tarefas", Object.assign({p_simular: false}, args)); if(g.error) throw g.error;
    calLimparCache(); alert(g.data.gravadas + " tarefa(s) distribuída(s). Elas já aparecem em Minha área de cada responsável.");
    return true;
  }catch(err){ alert("Não consegui distribuir: " + (err.message || err)); }
}
async function calReabrir(id){ calLimparCache(); const l = await aba("CALENDARIO_GERAL"); const x = l.find(y => y.IDEvento === id); if(x) fichaEvento(x); else { $("dlg").close(); render(true); } }

document.addEventListener("click", async ev => {
  const b = ev.target.closest("[data-cal-novo],[data-cal-editar],[data-cal-dist],[data-cal-distmes],[data-cal-tarefa],[data-cal-excluir]"); if(!b) return;
  ev.preventDefault(); ev.stopPropagation();
  await calEdInit();
  if(b.dataset.calNovo) return calForm(b.dataset.curso ? {IDCurso: b.dataset.curso} : null, true);
  if(b.dataset.calEditar){ const x = (D["aba:CALENDARIO_GERAL"] || []).find(y => y.IDEvento === b.dataset.calEditar); return calForm(x); }
  if(b.dataset.calDist){ if(await calDistribuir("este evento", {p_modo: "evento", p_evento: b.dataset.calDist})) calReabrir(b.dataset.calDist); return; }
  if(b.dataset.calDistmes){ const [a, m] = b.dataset.calDistmes.split("-").map(Number);
    if(await calDistribuir(new Date(a, m, 1).toLocaleDateString("pt-BR", {month: "long", year: "numeric"}), {p_modo: "mes", p_ano: a, p_mes: m + 1, p_passados: false})) render(true); return; }
  if(b.dataset.calTarefa){ b.disabled = true;
    const {error} = await sb.rpc("cora_tarefa_status", {p_id: b.dataset.calTarefa, p_status: b.dataset.st});
    if(error){ b.disabled = false; alert("Não consegui alterar: " + error.message); return; }
    const evId = (D["aba:EVENTO_TAREFAS"] || []).find(t => t.IDTarefa === b.dataset.calTarefa)?.IDEvento; return calReabrir(evId); }
  if(b.dataset.calExcluir){ const id = b.dataset.calExcluir;
    const nt = (D["aba:EVENTO_TAREFAS"] || []).filter(t => t.IDEvento === id).length;
    if(!confirm("Excluir este evento" + (nt ? " e as " + nt + " tarefa(s) dele" : "") + "? Não dá para desfazer.\nSe a aula só foi cancelada, prefira mudar a situação para Cancelado.")) return;
    if(nt){ const r1 = await sb.from("cora_evento_tarefas").delete().eq("IDEvento", id); if(r1.error) return alert("Não consegui excluir as tarefas: " + r1.error.message); }
    const r2 = await sb.from("cora_calendario").delete().eq("IDEvento", id); if(r2.error) return alert("Não consegui excluir: " + r2.error.message);
    calLimparCache(); $("dlg").close(); render(true); }
}, true);

document.addEventListener("submit", async ev => {
  const f = ev.target.closest("[data-cal-salvar]"); if(!f) return;
  ev.preventDefault();
  const id = f.dataset.calSalvar, fd2 = new FormData(f), bt = f.querySelector('[type="submit"]');
  const v = k => String(fd2.get(k) || "").trim();
  const dados = {TipoEvento: v("TipoEvento"), TituloEvento: v("TituloEvento"), DataEvento: calBR(v("DataEvento")), EventoDiaInteiro: v("EventoDiaInteiro"),
    HoraInicio: v("HoraInicio"), HoraFim: v("HoraFim"), IDCurso: v("IDCurso"), IDTurma: v("IDTurma"), IDTurmasVinculadas: v("IDTurmasVinculadas"),
    Professor: v("Professor"), Modalidade: v("Modalidade"), Suporte: v("Suporte"), StatusEvento: v("StatusEvento"), PlantaoInicio: v("PlantaoInicio"), PlantaoFim: v("PlantaoFim"),
    LinkZoom: v("LinkZoom"), InformacoesGerais: v("InformacoesGerais"), Hotel: v("Hotel"), StatusVoos: v("StatusVoos"), StatusHospedagem: v("StatusHospedagem"), Equipamentos: v("Equipamentos")};
  CAL_CHECK.forEach(([k]) => dados[k] = v(k));
  if(!dados.DataEvento){ alert("Informe a data."); return; }
  if(dados.EventoDiaInteiro === "Sim" && !dados.HoraInicio){ dados.HoraInicio = "00:00"; dados.HoraFim = dados.HoraFim || "23:59"; }
  if(!id){ dados.OrigemAba = "Cora Wainer"; dados.LoginResponsavel = EU && EU.email ? EU.email.split("@")[0] : ""; }
  bt.disabled = true; bt.textContent = "Salvando…";
  const r = id ? await sb.from("cora_calendario").update(dados).eq("IDEvento", id).select("IDEvento").single()
               : await sb.from("cora_calendario").insert(dados).select("IDEvento").single();
  if(r.error){ bt.disabled = false; bt.textContent = id ? "Salvar" : "Criar evento"; alert("Não consegui salvar: " + r.error.message); return; }
  const novoId = r.data.IDEvento;
  if(!id && dados.TipoEvento && confirm("Evento criado. Distribuir agora as tarefas da equipe deste evento?")) await calDistribuir("este evento", {p_modo: "evento", p_evento: novoId});
  calReabrir(novoId);
});
