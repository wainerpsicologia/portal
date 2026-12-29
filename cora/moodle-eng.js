/* ---------- Moodle › Engajamento dos alunos (régua de e-mails) ----------
   Piloto na Pós em TCC. O fluxo n8n moA5z2Z210erK1us lê o progresso no Moodle todo dia (eng_progresso) e monta a lista do dia (eng_envios).
   Aqui a pessoa do Moodle revisa e aprova (eng_aprovar → email_fila), ajusta as regras (eng_regras) e edita os e-mails (modelos do tipo Engajamento,
   no editor da Secretaria). Nada sai sem aprovação. */
const ENG = {d: null, lista: null, aba: "revisar", sel: new Set(), alunos: null, qa: "", ord: "pct"};
const ENG_REGRA_IC = {aula_vespera: "📅", aula_faltou: "🎬", sumiu: "👋", progresso: "📈"};
const engPode = () => !!(ENG.d && ENG.d.pode);
const engRegra = id => ((ENG.d || {}).regras || []).find(r => r.id === id) || {nome: id};
const engPct = v => v == null ? "—" : Math.round(v) + "%";
const engDias = s => { if(!s) return "nunca entrou"; const d = Math.floor((Date.now() - new Date(s)) / 86400000); return d <= 0 ? "hoje" : d === 1 ? "ontem" : "há " + d + " dias"; };

async function engCarregar(){
  const [a, b] = await Promise.all([sb.rpc("eng_painel"), sb.rpc("eng_lista", {p_status: ENG.aba === "enviados" ? "enviados" : "a_revisar", p_regra: null})]);
  if(a.error) throw a.error; if(b.error) throw b.error;
  ENG.d = a.data; ENG.lista = b.data || [];
}

TELAS["moodle-engajamento"] = async m => {
  await engCarregar();
  const d = ENG.d, al = d.alunos || {}, rs = d.resultado || {}, rev = (d.regras || []).reduce((s, r) => s + Number(r.a_revisar || 0), 0);
  const volta = rs.enviados ? Math.round(rs.voltaram_3d / rs.enviados * 100) + "%" : "—";
  m.innerHTML += '<div class="mp-intro">Régua de e-mails para o aluno voltar e seguir no curso: resumo de progresso, quem sumiu e os encontros ao vivo. Piloto: '
    + esc(d.config.nome_curso) + ' (' + (d.coortes || []).map(c => esc(c.nome)).join(", ") + '). O progresso é lido do Moodle todo dia às 7h10 e a lista do dia fica aqui para revisar. <b>Nenhum e-mail sai sem aprovação.</b></div>'
    + (d.config.envio_pausado ? '<div class="pd-aviso eng-pausa">⏸️ <b>Envio pausado.</b> A lista é montada todo dia para revisão, mas nenhum e-mail sai para os alunos, nem com aprovação. Para liberar, desmarque "Envio pausado" em Limites.</div>' : '')
    + kpis([
      {v: al.total || 0, n: "Alunos no piloto", d: al.lido_em ? "lido em " + mdData(al.lido_em) : "ainda não lido"},
      {v: al.ativos_7d || 0, n: "Entraram nos últimos 7 dias", d: al.total ? Math.round(al.ativos_7d / al.total * 100) + "% do piloto" : ""},
      {v: al.nunca || 0, n: "Nunca entraram", tom: al.nunca ? "a" : ""},
      {v: engPct(al.media), n: "Progresso médio"},
      {v: rs.enviados || 0, n: "E-mails enviados (60 dias)"},
      {v: volta, n: "Voltaram em até 3 dias", d: "entre quem recebeu e-mail"}])
    + '<div class="mp-vis eng-abas" role="tablist">' + [["revisar", "Para revisar", rev], ["enviados", "Enviados"], ["regras", "Regras e e-mails"], ["alunos", "Alunos"]]
      .map(([k, t, n]) => '<button type="button" class="chip" data-eng-aba="' + k + '" aria-pressed="' + (ENG.aba === k) + '">' + t + (n ? ' <b>' + n + '</b>' : '') + '</button>').join("") + '</div>'
    + '<div id="eng-corpo"></div>';
  await engPintar();
};

async function engPintar(){
  const box = $("eng-corpo"); if(!box) return;
  if(ENG.aba === "revisar") box.innerHTML = engRevisarHtml();
  else if(ENG.aba === "enviados") box.innerHTML = engEnviadosHtml();
  else if(ENG.aba === "regras") box.innerHTML = engRegrasHtml();
  else { if(!ENG.alunos) await engCarregarAlunos(); box.innerHTML = engAlunosHtml(); }
}

function engRevisarHtml(){
  const l = ENG.lista || [];
  if(!l.length) return '<div class="vazio-grande"><b>Nada para revisar agora</b><span>A lista é montada todo dia às 7h10, depois de ler o progresso no Moodle.'
    + (engPode() ? ' Para montar de novo com o progresso de hoje, use o botão abaixo.' : '') + '</span>' + (engPode() ? '<button class="btn" type="button" data-eng-planejar="1">Montar a lista agora</button>' : '') + '</div>';
  const grupos = {}; l.forEach(x => (grupos[x.regra] = grupos[x.regra] || []).push(x));
  const ordem = (ENG.d.regras || []).map(r => r.id).filter(id => grupos[id]);
  const n = ENG.sel.size;
  return '<div class="eng-barra">' + (engPode() ? '<label class="eng-chk"><input type="checkbox" data-eng-todos="1"' + (n && n === l.length ? ' checked' : '') + '> Marcar todos (' + l.length + ')</label>'
      + '<button class="btn primary" type="button" data-eng-aprovar="sel"' + (n && !ENG.d.config.envio_pausado ? '' : ' disabled') + (ENG.d.config.envio_pausado ? ' title="Envio pausado"' : '') + '>Aprovar e enviar ' + (n ? n : '') + '</button>'
      + '<button class="btn" type="button" data-eng-pular="sel"' + (n ? '' : ' disabled') + '>Pular ' + (n ? n : '') + '</button>' : '<span class="hint">Só quem tem a permissão de engajamento aprova os envios.</span>')
    + '<span class="hint">Cada aluno recebe no máximo ' + ENG.d.config.limite_semana + ' e-mail' + (ENG.d.config.limite_semana > 1 ? 's' : '') + ' por semana. O que não for revisado em ' + ENG.d.config.dias_expira + ' dias sai da lista.</span></div>'
    + ordem.map(id => { const r = engRegra(id), g = grupos[id];
      return '<section class="eng-grupo"><header><h3>' + (ENG_REGRA_IC[id] || "") + ' ' + esc(r.nome) + ' <span class="hint">' + g.length + '</span></h3>'
        + '<span class="eng-gbt"><button class="lnk" type="button" data-eng-previa="' + g[0].id + '">Ver um exemplo do e-mail</button>'
        + (engPode() ? '<button class="lnk" type="button" data-eng-marcar="' + esc(id) + '">Marcar estes</button>' : '') + '</span></header>'
        + tabelaHtml([
          ["", x => engPode() ? '<input type="checkbox" data-eng-sel="' + x.id + '"' + (ENG.sel.has(x.id) ? ' checked' : '') + ' aria-label="Marcar ' + esc(x.nome || "") + '">' : ''],
          ["Aluno", x => '<b>' + esc(x.nome || "—") + '</b><br><small class="hint">' + esc(x.email || "") + '</small>'],
          ["Por quê", x => esc(x.resumo || "")],
          ["Progresso", x => engPct(x.percentual), 1],
          ["Último acesso", x => esc(engDias(x.ultimo_acesso))],
          ["", x => '<button class="lnk" type="button" data-eng-previa="' + x.id + '">Ver e-mail</button>']], g) + '</section>'; }).join("");
}

function engEnviadosHtml(){
  const l = ENG.lista || [];
  if(!l.length) return '<div class="vazio-grande"><b>Nenhum e-mail enviado ainda</b><span>Os e-mails aprovados aparecem aqui, com a situação do envio e se o aluno voltou ao Moodle.</span></div>';
  const stt = x => x.envio === "enviado" ? '<span class="pill v">Enviado</span>' : x.envio === "erro" ? '<span class="pill r" title="' + esc(x.erro || "") + '">Erro</span>' : '<span class="pill a">Na fila</span>';
  const volt = x => !x.enviado_em ? '—' : x.ultimo_acesso && new Date(x.ultimo_acesso) > new Date(x.enviado_em) ? '<span class="pill v">Voltou ' + esc(engDias(x.ultimo_acesso)) + '</span>' : '<span class="hint">ainda não</span>';
  return tabelaHtml([
    ["Enviado em", x => esc(mdData(x.enviado_em || x.revisado_em))],
    ["E-mail", x => (ENG_REGRA_IC[x.regra] || "") + ' ' + esc(engRegra(x.regra).nome)],
    ["Aluno", x => '<b>' + esc(x.nome || "—") + '</b><br><small class="hint">' + esc(x.email || "") + '</small>'],
    ["Situação", stt], ["Entrou no Moodle depois?", volt],
    ["Aprovado por", x => esc((x.revisado_por || "").split("@")[0])],
    ["", x => '<button class="lnk" type="button" data-eng-previa="' + x.id + '">Ver e-mail</button>']], l);
}

function engRegrasHtml(){
  const d = ENG.d, pode = engPode(), so = pode ? '' : ' disabled';
  const modelos = d.modelos || [];
  const campo = (r, k, rot, tipo, extra) => { const v = (r.params || {})[k];
    if(tipo === "bool") return '<label class="eng-chk"><input type="checkbox" data-eng-p="' + k + '"' + (v ? ' checked' : '') + so + '> ' + esc(rot) + '</label>';
    if(tipo === "lista") return '<label>' + esc(rot) + '<input data-eng-p="' + k + '" data-tipo="lista" value="' + esc((v || []).join(", ")) + '"' + so + '></label>';
    return '<label>' + esc(rot) + '<input type="number" min="1" max="90" data-eng-p="' + k + '" value="' + esc(v == null ? "" : v) + '"' + so + (extra || '') + '></label>'; };
  const params = r => r.id === "progresso" ? campo(r, "intervalo_dias", "A cada quantos dias", "num") + campo(r, "so_quem_acessou", "Só para quem já entrou no curso alguma vez", "bool")
    : r.id === "sumiu" ? campo(r, "dias", "Dias sem acessar (separe por vírgula)", "lista") + campo(r, "incluir_nunca", "Incluir quem nunca entrou no curso", "bool")
    : r.id === "aula_faltou" ? campo(r, "dias_depois", "Quantos dias depois do encontro", "num") : '<p class="hint" style="margin:0">Sai na véspera de cada encontro ao vivo do calendário educacional (' + esc(d.config.curso_cora) + ').</p>';
  return '<div class="eng-regras">' + (d.regras || []).map(r => '<form class="eng-regra' + (r.ativo ? '' : ' off') + '" data-eng-regra="' + esc(r.id) + '">'
      + '<header><h3>' + (ENG_REGRA_IC[r.id] || "") + ' ' + esc(r.nome) + '</h3><label class="eng-chk"><input type="checkbox" name="ativo"' + (r.ativo ? ' checked' : '') + so + '> Ligada</label></header>'
      + '<p class="hint">' + esc(r.descricao || "") + '</p>'
      + '<div class="eng-ps">' + params(r) + '<label>Prioridade (1 = mais importante)<input type="number" min="1" max="9" name="prioridade" value="' + r.prioridade + '"' + so + '></label></div>'
      + '<div class="eng-mod"><label>E-mail que sai<select class="sel" name="id_modelo"' + so + '>' + modelos.map(x => '<option value="' + esc(x.id) + '"' + (x.id === r.id_modelo ? ' selected' : '') + '>' + esc(x.nome) + (x.ativo ? '' : ' (desativado)') + '</option>').join("") + '</select></label>'
      + (r.id_modelo ? '<button class="btn" type="button" data-eng-editar="' + esc(r.id_modelo) + '">Editar o e-mail</button>' : '') + '</div>'
      + '<footer><small class="hint">' + num(r.enviados_30d) + ' enviados em 30 dias · ' + num(r.a_revisar) + ' para revisar' + (r.atualizado_por ? ' · alterada por ' + esc(String(r.atualizado_por).split("@")[0]) : '') + '</small>'
      + (pode ? '<button class="btn primary" type="submit">Salvar</button>' : '') + '</footer></form>').join("") + '</div>'
    + '<form class="eng-regra eng-cfg" data-eng-cfg="1"><header><h3>⚙️ Limites</h3></header><div class="eng-ps">'
    + '<label>E-mails por aluno por semana, no máximo<input type="number" min="1" max="7" name="limite_semana" value="' + d.config.limite_semana + '"' + so + '></label>'
    + '<label>Dias para revisar antes de sair da lista<input type="number" min="1" max="7" name="dias_expira" value="' + d.config.dias_expira + '"' + so + '></label>'
    + '<label class="eng-chk"><input type="checkbox" name="envio_pausado"' + (d.config.envio_pausado ? ' checked' : '') + (so ? ' disabled' : '') + '> Envio pausado (monta a lista, mas não deixa enviar)</label></div>'
    + '<p class="hint">Quando mais de uma regra vale para o mesmo aluno no dia, sai só a de prioridade mais alta. Os e-mails usam o editor da Secretaria (tipo Engajamento), com os blocos Progresso, Próximos passos e Próximos encontros.</p>'
    + '<footer><span></span>' + (pode ? '<span class="eng-gbt"><button class="btn" type="button" data-eng-planejar="1">Montar a lista agora</button><button class="btn primary" type="submit">Salvar</button></span>' : '') + '</footer></form>';
}

async function engCarregarAlunos(){
  const {data, error} = await sb.from("eng_progresso").select("usuario_id,nome,email,id_aluno,percentual,feitas,total,qtd_disciplinas,total_disciplinas,modulo_atual,proximas,ultimo_acesso,encontros").limit(2000);
  if(error) throw error; ENG.alunos = data || [];
}
function engAlunosHtml(){
  const q = norm(ENG.qa), l = (ENG.alunos || []).filter(x => !q || norm((x.nome || "") + " " + (x.email || "")).includes(q))
    .sort((a, b) => ENG.ord === "acesso" ? (new Date(a.ultimo_acesso || 0) - new Date(b.ultimo_acesso || 0)) : ENG.ord === "nome" ? String(a.nome).localeCompare(String(b.nome), "pt-BR") : (Number(a.percentual) - Number(b.percentual)));
  const pres = x => { const e = x.encontros || []; if(!e.length) return '<span class="hint">—</span>'; const p = e.filter(y => y.presente).length; return p + ' de ' + e.length; };
  return '<div class="bar"><input type="search" data-eng-qa="1" placeholder="Buscar aluno" value="' + esc(ENG.qa) + '"><select class="sel" data-eng-ord="1">'
    + [["pct", "Menor progresso primeiro"], ["acesso", "Há mais tempo sem entrar"], ["nome", "Nome"]].map(([k, t]) => '<option value="' + k + '"' + (ENG.ord === k ? ' selected' : '') + '>' + t + '</option>').join("")
    + '</select><span class="hint">' + l.length + ' alunos</span></div>'
    + tabelaHtml([
      ["Aluno", x => (x.id_aluno ? '<a href="#aluno/' + encodeURIComponent(x.id_aluno) + '"><b>' + esc(x.nome || "—") + '</b></a>' : '<b>' + esc(x.nome || "—") + '</b>') + '<br><small class="hint">' + esc(x.email || "") + '</small>'],
      ["Progresso", x => '<span class="eng-bar"><i style="width:' + Math.min(100, Number(x.percentual) || 0) + '%"></i></span> ' + engPct(x.percentual), 1],
      ["Disciplinas", x => x.total_disciplinas ? x.qtd_disciplinas + ' de ' + x.total_disciplinas : '—', 1],
      ["Onde está", x => esc(x.modulo_atual || "—")],
      ["Próxima atividade", x => (x.proximas || [])[0] ? '<a href="' + esc(x.proximas[0].link) + '" target="_blank" rel="noopener">' + esc(x.proximas[0].nome) + ' ↗</a>' : '<span class="hint">—</span>'],
      ["Último acesso", x => '<span' + (!x.ultimo_acesso || Date.now() - new Date(x.ultimo_acesso) > 14 * 864e5 ? ' class="eng-alerta"' : '') + '>' + esc(engDias(x.ultimo_acesso)) + '</span>'],
      ["Encontros (30 dias)", pres, 1]], l);
}

async function engPrevia(id){
  const {data, error} = await sb.rpc("eng_previa", {p_id: +id}); if(error) return toastPd(error.message);
  $("dlg").innerHTML = '<div class="dlg pd-ficha eng-prev"><div class="pd-cab"><div><h2>' + esc(data.assunto || "(sem assunto)") + '</h2><p class="hint" style="margin:0">Para: ' + esc(data.para || "")
    + (data.ativo === false ? ' · <b>o e-mail desta regra está desativado</b>' : '') + '</p></div><button class="pd-x" type="button" data-fechar="1" aria-label="Fechar">×</button></div>'
    + '<iframe title="Prévia do e-mail" sandbox="" class="eng-frame"></iframe></div>';
  $("dlg").querySelector("iframe").srcdoc = data.html || "";
  if(!$("dlg").open) $("dlg").showModal();
}

async function engAprovar(ids){
  if(!ids.length) return;
  if(!confirm("Enviar " + ids.length + (ids.length === 1 ? " e-mail" : " e-mails") + " agora?\n\nEles entram na fila de envio do Educacional e saem em até 5 minutos.")) return;
  const {data, error} = await sb.rpc("eng_aprovar", {p_ids: ids}); if(error) return toastPd(error.message);
  ENG.sel.clear(); toastPd(num(data.aprovados) + " e-mail(s) na fila de envio."); render(true);
}
async function engPular(ids){
  if(!ids.length) return;
  const motivo = prompt("Pular " + ids.length + " e-mail(s). Motivo (opcional):", ""); if(motivo === null) return;
  const {error} = await sb.rpc("eng_pular", {p_ids: ids, p_motivo: motivo}); if(error) return toastPd(error.message);
  ENG.sel.clear(); toastPd("Pulado(s). Eles não saem."); render(true);
}

document.addEventListener("click", async e => {
  const t = e.target; let x;
  if((x = t.closest("[data-eng-aba]"))){ ENG.aba = x.dataset.engAba; ENG.sel.clear(); render(true); return; }
  if((x = t.closest("[data-eng-previa]"))){ engPrevia(x.dataset.engPrevia); return; }
  if((x = t.closest("[data-eng-marcar]"))){ (ENG.lista || []).filter(y => y.regra === x.dataset.engMarcar).forEach(y => ENG.sel.add(y.id)); engPintar(); return; }
  if((x = t.closest("[data-eng-aprovar]"))){ engAprovar([...ENG.sel]); return; }
  if((x = t.closest("[data-eng-pular]"))){ engPular([...ENG.sel]); return; }
  if((x = t.closest("[data-eng-editar]"))){ EM.volta = "moodle-engajamento"; await emCarregar(true); emAbrir(x.dataset.engEditar); return; }
  if((x = t.closest("[data-eng-planejar]"))){ x.disabled = true; const {data, error} = await sb.rpc("eng_planejar"); x.disabled = false; if(error) return toastPd(error.message);
    const n = Object.values(data.criados || {}).reduce((s, v) => s + v, 0); toastPd(n ? n + " e-mail(s) novos para revisar." : "Nenhum e-mail novo: ninguém se encaixa nas regras agora (ou já recebeu nesta semana)."); ENG.aba = "revisar"; render(true); return; }
});
document.addEventListener("change", e => {
  const t = e.target;
  if(t.matches("[data-eng-sel]")){ const id = +t.dataset.engSel; t.checked ? ENG.sel.add(id) : ENG.sel.delete(id); engPintar(); return; }
  if(t.matches("[data-eng-todos]")){ ENG.sel = new Set(t.checked ? (ENG.lista || []).map(y => y.id) : []); engPintar(); return; }
  if(t.matches("[data-eng-ord]")){ ENG.ord = t.value; engPintar(); }
});
document.addEventListener("input", e => {
  const q = e.target.closest("[data-eng-qa]"); if(!q) return;
  ENG.qa = q.value; clearTimeout(engPintar.t); engPintar.t = setTimeout(() => { engPintar(); const n = document.querySelector("[data-eng-qa]"); if(n){ n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 200);
});
document.addEventListener("submit", async e => {
  const f = e.target;
  if(f.matches("[data-eng-regra]")){
    e.preventDefault(); const r = engRegra(f.dataset.engRegra), params = Object.assign({}, r.params || {});
    f.querySelectorAll("[data-eng-p]").forEach(i => { const k = i.dataset.engP;
      params[k] = i.type === "checkbox" ? i.checked : i.dataset.tipo === "lista" ? i.value.split(/[,;\s]+/).map(Number).filter(n => n > 0) : (i.value === "" ? null : Number(i.value)); });
    const {error} = await sb.rpc("eng_regra_salvar", {p: {id: r.id, ativo: f.ativo.checked, prioridade: +f.prioridade.value, params, id_modelo: f.id_modelo.value}});
    if(error) return toastPd(error.message); toastPd("Regra salva. Vale a partir da próxima lista."); render(true); return;
  }
  if(f.matches("[data-eng-cfg]")){
    e.preventDefault();
    const {error} = await sb.rpc("eng_config_salvar", {p: {limite_semana: +f.limite_semana.value, dias_expira: +f.dias_expira.value, envio_pausado: f.envio_pausado.checked}});
    if(error) return toastPd(error.message); toastPd("Limites salvos."); render(true);
  }
});
