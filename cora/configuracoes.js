/* ---------- Educacional › Configurações (permissão educacional.configuracoes) ----------
   O que antes ficava só na planilha do CORA e define como o Calendário educacional distribui as tarefas:
   - Tipos de evento (cora_regras_tipos_evento / REGRAS_TIPOS_EVENTO): quais regras cada tipo de evento usa.
   - Regras de tarefas (cora_regras_tarefas / REGRAS_TAREFAS_EVENTO): tarefa, responsável, prazo e coluna de preparo do calendário.
   - Lembretes (cora_config_lembretes / CONFIG_LEMBRETES): quantos dias antes sai o lembrete antecipado e o de véspera, por dia da aula.
   - Equipe (cora_equipe / EQUIPE_EDUCACIONAL): quem pode ser responsável por tarefa e suporte de evento.
   Editável depois da virada (cora_dono = 'cora'); a planilha recebe a cópia pelo espelho reverso.
   Mudar uma regra NÃO altera tarefas já distribuídas (cada tarefa guarda o retrato da regra). */
"use strict";
const CF = {dono: "planilha", d: null};
const CF_TAB = {tipos: ["cora_regras_tipos_evento", "IDTiposEventos"], regras: ["cora_regras_tarefas", "IDRegra"], lembretes: ["cora_config_lembretes", "DiaSemana"], equipe: ["cora_equipe", "IDEquipe"]};
const cfAtiva = v => /^(true|sim|1|ativ)/i.test(String(v || "").trim());
const cfPode = () => !!EU && P.tem(EU.permissoes, "educacional.configuracoes") && CF.dono === "cora";
const CF_CALC = {Offset: "Dias a partir da data do evento", Antecipado: "Lembrete antecipado (pelo dia da semana da aula)", Vespera: "Lembrete de véspera (pelo dia da semana da aula)"};

async function cfCarregar(forcar){
  if(CF.d && !forcar) return CF.d;
  const [t, r, l, q, dn] = await Promise.all(["cora_regras_tipos_evento", "cora_regras_tarefas", "cora_config_lembretes", "cora_equipe"].map(x => sb.from(x).select("*"))
    .concat([sb.rpc("cora_dono_de", {p_tabela: "cora_regras_tarefas"})]));
  [t, r, l, q].forEach(x => { if(x.error) throw x.error; });
  CF.dono = dn.data || "planilha";
  CF.d = {tipos: t.data.sort((a, b) => String(a.TipoEvento).localeCompare(b.TipoEvento, "pt-BR")), regras: r.data.sort((a, b) => String(a.IDRegra).localeCompare(b.IDRegra)),
    lembretes: l.data.sort((a, b) => ((+a.DiaSemana + 5) % 7) - ((+b.DiaSemana + 5) % 7)), equipe: q.data.sort((a, b) => String(a.Nome || a.IDEquipe).localeCompare(b.Nome || b.IDEquipe, "pt-BR"))};
  return CF.d;
}
const cfNomeEq = id => { const q = (CF.d ? CF.d.equipe : []).find(x => String(x.IDEquipe).toLowerCase() === String(id || "").toLowerCase()); return q ? (q.Nome || q.IDEquipe) : (id || ""); };
const cfRegrasDe = t => String(t.RegrasPermitidas || "").split(/[,;\n]+/).map(s => s.trim()).filter(Boolean);
const cfPrazo = r => { const c = String(r.TipoCalculoPrazo || "Offset"); if(/antecip/i.test(c)) return "Lembrete antecipado"; if(/v[eé]sp/i.test(c)) return "Véspera" ;
  const n = parseInt(r.OffsetPrazoDias, 10); return isNaN(n) ? "—" : n === 0 ? "No dia do evento" : n < 0 ? (-n) + (n === -1 ? " dia antes" : " dias antes") : n + (n === 1 ? " dia depois" : " dias depois"); };
const cfColuna = k => { const c = (typeof CAL_CHECK !== "undefined" ? CAL_CHECK : []).find(x => x[0] === k); return c ? c[1] : (k || ""); };
function cfAviso(){
  if(CF.dono !== "cora") return '<div class="aviso">Estas configurações ainda são alteradas na planilha do CORA (AppSheet). Aqui é só consulta.</div>';
  if(!cfPode()) return '<div class="aviso">Só consulta: para alterar, peça a permissão <b>Configurações do Educacional</b>.</div>';
  return '<div class="aviso"><b>Estas regras valem para as próximas distribuições de tarefas do Calendário.</b> Tarefas já distribuídas não mudam. A planilha do CORA recebe a cópia em alguns minutos.</div>';
}
const cfNovo = (tipo, txt) => cfPode() ? '<button class="btn primary" type="button" data-cf-novo="' + tipo + '" style="margin-left:auto">' + esc(txt) + '</button>' : '';

TELAS["conf-tipos"] = async m => {
  const d = await cfCarregar(); const rg = Object.fromEntries(d.regras.map(r => [r.IDRegra, r]));
  const l = d.tipos.filter(t => busca(t, st.q));
  LISTA = l; ABRIR = t => cfForm("tipos", t);
  m.innerHTML += cfAviso() + '<div class="bar"><input type="search" id="q" placeholder="Buscar tipo de evento" value="' + esc(st.q) + '"><span class="hint">' + l.length + ' tipos</span>' + cfNovo("tipos", "Novo tipo de evento") + '</div>'
    + tabelaHtml([["Tipo de evento", t => '<b>' + esc(t.TipoEvento) + '</b>'], ["Aula", t => esc(t.TipoAula || "")], ["Modalidade padrão", t => esc(t.Modalidade || "")],
      ["Tarefas que gera", t => cfRegrasDe(t).map(id => '<span class="pill' + (rg[id] && cfAtiva(rg[id].Ativa) ? '' : ' r') + '" title="' + esc(id) + '">' + esc(rg[id] ? rg[id].Tarefa : id + " (não existe)") + '</span>').join(" ")],
      ["Situação", t => pill(cfAtiva(t.Ativa) ? "Ativo" : "Inativo")]], l);
};
TELAS["conf-regras"] = async m => {
  const d = await cfCarregar();
  const usos = {}; d.tipos.filter(t => cfAtiva(t.Ativa)).forEach(t => cfRegrasDe(t).forEach(id => (usos[id] = usos[id] || []).push(t.TipoEvento)));
  const l = d.regras.filter(r => busca(r, st.q));
  LISTA = l; ABRIR = r => cfForm("regras", r);
  m.innerHTML += cfAviso() + '<div class="bar"><input type="search" id="q" placeholder="Buscar tarefa ou responsável" value="' + esc(st.q) + '"><span class="hint">' + l.length + ' regras</span>' + cfNovo("regras", "Nova regra de tarefa") + '</div>'
    + tabelaHtml([["Tarefa", r => '<b>' + esc(r.Tarefa || "") + '</b><div class="hint">' + esc(r.IDRegra) + '</div>'], ["Responsável", r => esc(cfNomeEq(r.IDEquipe) || "—")],
      ["Prazo", r => esc(cfPrazo(r))], ["Aula", r => esc(r.TipoAula || "Todas")], ["Só na modalidade", r => esc(r.ModalidadeObrigatoria || "—")],
      ["Preparo no calendário", r => esc(cfColuna(r.ColunaStatusCalendario) || "—")],
      ["Usada em", r => usos[r.IDRegra] ? '<span title="' + esc(usos[r.IDRegra].join(", ")) + '">' + usos[r.IDRegra].length + ' tipo(s)</span>' : '<span class="hint">nenhum tipo</span>'],
      ["Situação", r => pill(cfAtiva(r.Ativa) ? "Ativo" : "Inativo")]], l);
};
TELAS["conf-lembretes"] = async m => {
  const d = await cfCarregar(), ed = cfPode(), dis = ed ? "" : " disabled";
  LISTA = []; ABRIR = null;
  const inp = (r, k, tipo) => '<input name="' + esc(r.DiaSemana) + '|' + k + '" type="' + tipo + '" value="' + esc(tipo === "time" ? hm(r[k]) : (r[k] || "")) + '"' + (tipo === "number" ? ' min="0" max="14" style="width:80px"' : '') + dis + '>';
  m.innerHTML += cfAviso() + '<p class="hint">Para uma aula em cada dia da semana: quantos dias antes vence a tarefa de <b>lembrete antecipado</b> e a de <b>lembrete de véspera</b>, e até que horas. Dia em branco = não gera esses lembretes.</p>'
    + '<form data-cf-lembretes="1"><div class="tblw"><table class="dt"><thead><tr><th>Dia da aula</th><th>Lembrete antecipado (dias antes)</th><th>Lembrete de véspera (dias antes)</th><th>Horário-limite da véspera</th><th>Exemplo</th></tr></thead><tbody>'
    + d.lembretes.map(r => { const a = parseInt(r.AntecipadoDias, 10), v = parseInt(r.VesperaDias, 10), dia = (+r.DiaSemana - 1);
        const ex = isNaN(a) && isNaN(v) ? '<span class="hint">sem lembretes</span>' : [isNaN(a) ? "" : "antecipado na " + DIAS_SEM[(dia - a + 70) % 7].toLowerCase(), isNaN(v) ? "" : "véspera " + (v === 0 ? "no próprio dia" : "na " + DIAS_SEM[(dia - v + 70) % 7].toLowerCase())].filter(Boolean).join(" · ");
        return '<tr><td><b>' + esc(r.DiaAula || DIAS_SEM[dia]) + '</b></td><td>' + inp(r, "AntecipadoDias", "number") + '</td><td>' + inp(r, "VesperaDias", "number") + '</td><td>' + inp(r, "HorarioLimite", "time") + '</td><td class="hint">' + ex + '</td></tr>'; }).join("")
    + '</tbody></table></div>' + (ed ? '<div class="pd-acoes" style="margin-top:12px"><button class="btn primary" type="submit">Salvar lembretes</button></div>' : '') + '</form>';
};
TELAS["conf-equipe"] = async m => {
  const d = await cfCarregar();
  const cont = {}; d.regras.filter(r => cfAtiva(r.Ativa)).forEach(r => cont[String(r.IDEquipe).toLowerCase()] = (cont[String(r.IDEquipe).toLowerCase()] || 0) + 1);
  const l = d.equipe.filter(q => busca(q, st.q));
  LISTA = l; ABRIR = q => cfForm("equipe", q);
  m.innerHTML += cfAviso() + '<div class="bar"><input type="search" id="q" placeholder="Buscar pessoa" value="' + esc(st.q) + '"><span class="hint">' + l.length + ' pessoas</span>' + cfNovo("equipe", "Incluir pessoa") + '</div>'
    + tabelaHtml([["Nome", q => '<b>' + esc(q.Nome || "") + '</b>'], ["Login no CORA", q => esc(q.IDEquipe)], ["E-mail", q => esc(q.Email || "")], ["Função", q => esc(q.Funcao || "")],
      ["Regras sob a pessoa", q => cont[String(q.IDEquipe).toLowerCase()] || '<span class="hint">0</span>'], ["Situação", q => pill(/inativ/i.test(q.Ativo || "") ? "Inativo" : "Ativo")]], l);
};

function cfForm(tipo, x){
  const novo = !x, ed = cfPode(), dis = ed ? "" : " disabled"; x = x || {};
  const d = CF.d, opt = (lista, v) => lista.map(o => { const [val, txt] = Array.isArray(o) ? o : [o, o]; return '<option value="' + esc(val) + '"' + (String(val) === String(v || "") ? ' selected' : '') + '>' + esc(txt) + '</option>'; }).join("");
  const inp = (n, rot, v, extra) => '<label>' + esc(rot) + '<input name="' + n + '" value="' + esc(v || "") + '"' + (extra || "") + dis + '></label>';
  const sel = (n, rot, lista, v) => '<label>' + esc(rot) + '<select name="' + n + '"' + dis + '>' + opt(lista, v) + '</select></label>';
  const ativa = sel("Ativa", "Situação", [["TRUE", "Ativo"], ["FALSE", "Inativo"]], x.Ativa === undefined ? "TRUE" : (cfAtiva(x.Ativa) ? "TRUE" : "FALSE"));
  let corpo = "", tit = "";
  if(tipo === "tipos"){
    tit = novo ? "Novo tipo de evento" : x.TipoEvento; const tem = cfRegrasDe(x);
    corpo = '<div class="pd-g2">' + inp("TipoEvento", "Nome do tipo (como aparece no calendário)", x.TipoEvento, " required maxlength=\"80\"") + sel("TipoAula", "Aula", ["Síncrona", "Assíncrona"], x.TipoAula) + '</div>'
      + '<div class="pd-g2">' + sel("Modalidade", "Modalidade padrão", ["", "Zoom", "Meet", "Moodle", "Hotmart", "Presencial", "Online"], x.Modalidade) + ativa + '</div>'
      + '<fieldset style="border:1px solid var(--line);border-radius:12px;padding:10px"><legend class="hint">Tarefas que este tipo de evento gera</legend>'
      + d.regras.map(r => '<label class="chk" style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" name="regra" value="' + esc(r.IDRegra) + '"' + (tem.includes(r.IDRegra) ? ' checked' : '') + dis + '> '
        + esc(r.Tarefa) + ' <span class="hint">· ' + esc(cfNomeEq(r.IDEquipe) || "sem responsável") + ' · ' + esc(cfPrazo(r)) + (r.TipoAula ? ' · ' + esc(r.TipoAula) : '') + (cfAtiva(r.Ativa) ? '' : ' · inativa') + '</span></label>').join("") + '</fieldset>';
  } else if(tipo === "regras"){
    tit = novo ? "Nova regra de tarefa" : x.Tarefa;
    corpo = inp("Tarefa", "Tarefa (o que a pessoa vai fazer)", x.Tarefa, " required maxlength=\"200\"")
      + '<div class="pd-g2">' + sel("IDEquipe", "Responsável", [["", "—"]].concat(d.equipe.filter(q => !/inativ/i.test(q.Ativo || "") || q.IDEquipe === x.IDEquipe).map(q => [q.IDEquipe, q.Nome || q.IDEquipe])), x.IDEquipe) + ativa + '</div>'
      + '<div class="pd-g2">' + sel("TipoCalculoPrazo", "Como calcular o prazo", Object.entries(CF_CALC), x.TipoCalculoPrazo || "Offset")
      + inp("OffsetPrazoDias", "Dias a partir do evento (negativo = antes; ex.: -5)", x.OffsetPrazoDias, ' type="number" min="-60" max="60"') + '</div>'
      + '<div class="pd-g2">' + sel("TipoAula", "Vale para aula", [["", "Todas"], "Síncrona", "Assíncrona"], x.TipoAula) + sel("ModalidadeObrigatoria", "Só na modalidade", [["", "Qualquer"], "Zoom", "Meet", "Moodle", "Hotmart", "Presencial", "Online"], x.ModalidadeObrigatoria) + '</div>'
      + sel("ColunaStatusCalendario", "Item do preparo do evento que esta tarefa marca", [["", "Nenhum (tarefa avulsa)"]].concat((typeof CAL_CHECK !== "undefined" ? CAL_CHECK : []).map(([k, n]) => [k, n])), x.ColunaStatusCalendario)
      + '<p class="hint">Com item de preparo: a tarefa só é criada se o item estiver <b>Pendente</b> no evento, e marcar a tarefa OK marca o item. Para a regra gerar tarefas, ela também precisa estar marcada nos <b>Tipos de evento</b>.</p>';
  } else {
    tit = novo ? "Incluir pessoa na equipe" : (x.Nome || x.IDEquipe);
    corpo = '<div class="pd-g2">' + inp("IDEquipe", "Login no CORA (ex.: nome.sobrenome)", x.IDEquipe, (novo ? ' required pattern="[a-z0-9._-]+"' : ' disabled') + ' maxlength="60"') + inp("Nome", "Nome", x.Nome, ' required maxlength="80"') + '</div>'
      + '<div class="pd-g2">' + inp("Email", "E-mail", x.Email, ' type="email" required') + inp("Funcao", "Função", x.Funcao, ' maxlength="80"') + '</div>'
      + sel("Ativo", "Situação", ["Ativo", "Inativo"], /inativ/i.test(x.Ativo || "") ? "Inativo" : "Ativo")
      + (novo ? '' : '<p class="hint">O login não muda, porque as tarefas e regras apontam para ele. Para tirar alguém, marque Inativo.</p>');
  }
  $("dlg").innerHTML = '<div class="dlg pd-ficha"><div class="pd-cab"><div><h2>' + esc(tit || "") + '</h2></div><button class="pd-x" type="button" data-fechar="1" aria-label="Fechar">×</button></div>'
    + '<form class="pd-form" data-cf-salvar="' + tipo + '" data-id="' + esc(novo ? "" : x[CF_TAB[tipo][1]]) + '">' + corpo
    + '<div class="pd-acoes">' + (ed && !novo && tipo !== "equipe" ? '<button class="btn" type="button" data-cf-excluir="' + tipo + '" data-id="' + esc(x[CF_TAB[tipo][1]]) + '" style="margin-right:auto;color:var(--critico-texto)">Excluir</button>' : '')
    + '<button class="btn" type="button" data-fechar="1">' + (ed ? "Cancelar" : "Fechar") + '</button>' + (ed ? '<button class="btn primary" type="submit">Salvar</button>' : '') + '</div></form></div>';
  if(!$("dlg").open) $("dlg").showModal();
}

document.addEventListener("click", async e => {
  const n = e.target.closest("[data-cf-novo]"); if(n){ await cfCarregar(); cfForm(n.dataset.cfNovo, null); return; }
  const x = e.target.closest("[data-cf-excluir]"); if(!x) return;
  const [tab, ch] = CF_TAB[x.dataset.cfExcluir], id = x.dataset.id;
  if(x.dataset.cfExcluir === "regras"){ const us = CF.d.tipos.filter(t => cfRegrasDe(t).includes(id)); if(us.length && !confirm("Esta regra está marcada em " + us.length + " tipo(s) de evento (" + us.map(t => t.TipoEvento).join(", ") + "). Prefira deixar Inativa. Excluir mesmo assim?")) return; }
  if(!confirm("Excluir de vez? Para só parar de usar, marque Inativo.")) return;
  const {error} = await sb.from(tab).delete().eq(ch, id); if(error) return alert("Não consegui excluir: " + error.message);
  $("dlg").close(); await cfCarregar(true); CALED.pronto = false; render(true);
});
document.addEventListener("submit", async e => {
  const fl = e.target.closest("[data-cf-lembretes]"), fs = e.target.closest("[data-cf-salvar]"); if(!fl && !fs) return;
  e.preventDefault();
  const bt = e.target.querySelector('[type="submit"]'); if(bt){ bt.disabled = true; bt.textContent = "Salvando…"; }
  try{
    if(fl){
      const fd3 = new FormData(fl), porDia = {};
      for(const [k, v] of fd3.entries()){ const [dia, col] = k.split("|"); (porDia[dia] = porDia[dia] || {})[col] = String(v).trim(); }
      for(const [dia, dados] of Object.entries(porDia)){
        const atual = CF.d.lembretes.find(r => r.DiaSemana === dia) || {};
        const igual = k => (k === "HorarioLimite" ? hm(atual[k]) : String(atual[k] || "").trim()) === dados[k];
        if(["AntecipadoDias", "VesperaDias", "HorarioLimite"].every(igual)) continue;
        const {error} = await sb.from("cora_config_lembretes").update(dados).eq("DiaSemana", dia); if(error) throw error;
      }
    } else {
      const tipo = fs.dataset.cfSalvar, id = fs.dataset.id, [tab, ch] = CF_TAB[tipo], fd3 = new FormData(fs);
      const dados = {}; for(const [k, v] of fd3.entries()) if(k !== "regra") dados[k] = String(v).trim();
      if(tipo === "tipos") dados.RegrasPermitidas = fd3.getAll("regra").join(", ");
      if(tipo === "regras"){ if(dados.TipoCalculoPrazo !== "Offset") dados.OffsetPrazoDias = dados.OffsetPrazoDias || ""; else if(!/^-?\d+$/.test(dados.OffsetPrazoDias || "")) throw new Error("Informe os dias a partir do evento (ex.: -5)."); }
      if(tipo === "equipe"){ if(id) delete dados.IDEquipe; else dados.IDEquipe = dados.IDEquipe.toLowerCase(); }
      const r = id ? await sb.from(tab).update(dados).eq(ch, id) : await sb.from(tab).insert(dados);
      if(r.error) throw r.error;
    }
    if($("dlg").open) $("dlg").close();
    await cfCarregar(true); if(typeof CALED !== "undefined") CALED.pronto = false; render(true);
  }catch(err){ if(bt){ bt.disabled = false; bt.textContent = fl ? "Salvar lembretes" : "Salvar"; } alert("Não consegui salvar: " + (err.message || err)); }
});
