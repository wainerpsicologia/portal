/* Clínica: cadastros (profissionais, serviços, salas, regras de repasse, disponibilidade, bloqueios) e configurações da cobrança/agenda. */
(function(){
"use strict";
const CL = window.CL, sb = CL.sb, esc = CL.esc, $ = CL.$;
const SN = [["true", "Sim"], ["false", "Não"]];
const proOpts = () => CL.cad.pros.map(p => [p.id, p.nome + (p.status !== "Ativo" ? " (" + p.status + ")" : "")]);
/* tipo: t texto · n número · r dinheiro · p percentual · b sim/não · s lista · d data · h hora · a texto longo */
const CAD = {
  profissionais: {tabela: "clin_profissionais", nome: "Profissionais", ordem: "nome", campos: [
    ["nome", "Nome", "t", 1], ["email", "E-mail", "t"], ["email_login", "E-mail de login no CORA Wainer (se for outro)", "t"], ["telefone", "Telefone", "t"], ["tipo", "Tipo", "t"], ["especialidade", "Especialidade", "t"], ["conselho", "Conselho (CRP)", "t"],
    ["duracao_min", "Duração padrão (min)", "n"], ["atende_online", "Atende online", "b"], ["atende_presencial", "Atende presencial", "b"], ["status", "Situação", "s", 0, ["Ativo", "Inativo", "Férias"]], ["cor", "Cor na agenda (opcional)", "t"]],
    colunas: [["Nome", x => '<b>' + esc(x.nome) + '</b><br><small>' + esc(x.id) + '</small>'], ["E-mail", x => esc(x.email || "—") + (x.email_login ? '<br><small>login: ' + esc(x.email_login) + '</small>' : '')], ["Duração", x => (x.duracao_min || "—") + " min"], ["Situação", x => '<span class="pill' + (x.status === "Ativo" ? " v" : "") + '">' + esc(x.status) + '</span>']],
    filtro: x => CAD._inativos || x.status === "Ativo"},
  servicos: {tabela: "clin_servicos", nome: "Serviços", ordem: "nome", campos: [
    ["nome", "Nome", "t", 1], ["categoria", "Categoria", "t"], ["duracao_min", "Duração (min)", "n"], ["valor_padrao", "Valor padrão (R$)", "r"], ["online", "Permite online", "b"], ["presencial", "Permite presencial", "b"], ["exige_sala", "Exige sala", "b"], ["status", "Situação", "s", 0, ["Ativo", "Inativo"]]],
    colunas: [["Serviço", x => '<b>' + esc(x.nome) + '</b><br><small>' + esc(x.id) + '</small>'], ["Categoria", x => esc(x.categoria || "—")], ["Duração", x => (x.duracao_min || "—") + " min"], ["Valor padrão", x => CL.R$(x.valor_padrao), 1], ["Situação", x => esc(x.status)]]},
  salas: {tabela: "clin_salas", nome: "Salas", ordem: "numero", campos: [
    ["nome", "Nome", "t", 1], ["numero", "Número", "n"], ["unidade", "Unidade", "t"], ["tipo", "Tipo", "t"], ["capacidade", "Capacidade", "t"], ["status", "Situação", "s", 0, ["Ativa", "Inativa", "Manutenção"]], ["obs", "Observações", "a"]],
    colunas: [["Sala", x => '<b>' + esc(x.nome) + '</b>'], ["Unidade", x => esc(x.unidade || "—")], ["Tipo", x => esc(x.tipo || "—")], ["Situação", x => esc(x.status)]]},
  regras: {tabela: "clin_regras_repasse", nome: "Regras de repasse", ordem: "profissional_id", campos: [
    ["profissional_id", "Profissional", "s", 1, proOpts], ["servico_id", "Serviço", "s", 0, () => [["", "Todos os serviços"]].concat(CL.cad.servs.map(s => [s.id, s.nome]))], ["tipo", "Tipo", "s", 0, ["Percentual", "Valor fixo"]],
    ["percentual", "Percentual do psicólogo (%)", "p"], ["valor_fixo", "Valor fixo por sessão (R$)", "r"], ["inicio", "Vale a partir de", "d"], ["fim", "Até", "d"], ["ativo", "Ativa", "b"], ["obs", "Observações", "a"]],
    colunas: [["Profissional", x => '<b>' + esc(CL.pro(x.profissional_id).nome) + '</b>'], ["Serviço", x => esc(x.servico_id ? CL.serv(x.servico_id).nome : "Todos")], ["Repasse", x => x.tipo === "Percentual" ? Math.round(Number(x.percentual || 0) * 1000) / 10 + "% do valor" : CL.R$(x.valor_fixo) + " por sessão"],
      ["Vigência", x => (x.inicio ? CL.fd(x.inicio) : "sempre") + (x.fim ? " a " + CL.fd(x.fim) : "")], ["Situação", x => x.ativo ? '<span class="pill v">Ativa</span>' : '<span class="pill">Inativa</span>'], ["Obs.", x => esc(x.obs || "")]],
    nota: "A regra mais específica vale: primeiro a do profissional para aquele serviço, depois a do profissional para todos os serviços. O repasse de cada pagamento guarda a regra da época; mudar aqui vale para os próximos recebimentos."},
  disponibilidade: {tabela: "clin_disponibilidade", nome: "Disponibilidade", ordem: "profissional_id", campos: [
    ["profissional_id", "Profissional", "s", 1, proOpts], ["dia_semana", "Dia da semana", "s", 0, () => CL.DIAS.map((d, i) => [String(i), d])], ["inicio", "Início", "h"], ["fim", "Fim", "h"],
    ["sala_id", "Sala preferencial", "s", 0, () => [["", "—"]].concat(CL.cad.salas.map(s => [s.id, s.nome]))], ["modalidade", "Atendimento", "s", 0, ["Presencial", "Online", "Presencial e online"]], ["ativa", "Ativa", "b"]],
    colunas: [["Profissional", x => '<b>' + esc(CL.pro(x.profissional_id).nome) + '</b>'], ["Dia", x => CL.DIAS[x.dia_semana]], ["Horário", x => CL.hm(x.inicio) + "–" + CL.hm(x.fim)], ["Sala", x => esc(x.sala_id ? CL.sala(x.sala_id).nome : "—")], ["Atendimento", x => esc(x.modalidade || "—")], ["Situação", x => x.ativa ? "Ativa" : "Inativa"]]},
  bloqueios: {tabela: "clin_bloqueios", nome: "Bloqueios", ordem: "data_ini", desc: true, campos: [
    ["tipo", "Tipo", "s", 0, ["Profissional", "Sala", "Geral"]], ["profissional_id", "Profissional", "s", 0, () => [["", "—"]].concat(proOpts())], ["sala_id", "Sala", "s", 0, () => [["", "—"]].concat(CL.cad.salas.map(s => [s.id, s.nome]))],
    ["data_ini", "De", "d", 1], ["data_fim", "Até", "d", 1], ["dia_inteiro", "Dia inteiro", "b"], ["inicio", "Início (se não for o dia inteiro)", "h"], ["fim", "Fim", "h"], ["motivo", "Motivo (férias, feriado, manutenção…)", "t", 1]],
    colunas: [["Período", x => CL.fd(x.data_ini) + (x.data_fim !== x.data_ini ? " a " + CL.fd(x.data_fim) : "") + (x.dia_inteiro ? "" : '<br><small>' + CL.hm(x.inicio) + "–" + CL.hm(x.fim) + '</small>')], ["Tipo", x => esc(x.tipo)],
      ["De quem", x => esc(x.profissional_id ? CL.pro(x.profissional_id).nome : x.sala_id ? CL.sala(x.sala_id).nome : "Clínica toda")], ["Motivo", x => esc(x.motivo || "—")]],
    nota: "Bloqueios aparecem hachurados na agenda. Eles avisam, mas não impedem marcar."}
};

CL.TELAS.cadastros = async (el, rota) => {
  const k = rota.sub || "profissionais";
  if(k === "config") return telaConfig(el);
  const c = CAD[k]; if(!c){ location.replace("#cadastros"); return; }
  const pode = CL.pode.cad || (k === "regras" && CL.pode.fin) || (["disponibilidade", "bloqueios"].includes(k) && CL.pode.agenda);
  const {data, error} = await sb.from(c.tabela).select("*").order(c.ordem, {ascending: !c.desc}).limit(2000); if(error) throw error;
  let l = (data || []); const todos = l.length; if(c.filtro) l = l.filter(c.filtro);
  CL._cad = {k, l: data || []};
  let h = '<div class="topo"><h1>' + esc(c.nome) + '</h1>' + (pode ? '<button type="button" class="btn primary" ' + (k === "profissionais" ? 'data-pro-novo>+ Novo profissional' : 'data-cad-novo="' + k + '">+ Cadastrar') + '</button>' : '') + '</div>'
    + (k === "profissionais" ? '<p class="hint">Clique num profissional para abrir o perfil: dados, horários de atendimento, horários fechados e repasse.</p>' : '')
    + (c.nota ? '<p class="hint">' + esc(c.nota) + '</p>' : '')
    + (c.filtro ? '<p class="hint">' + l.length + ' de ' + todos + ' · <a href="#" data-cad-inativos>' + (CAD._inativos ? "esconder inativos" : "mostrar inativos") + '</a></p>' : '')
    + CL.tabela(c.colunas, l.map(x => Object.assign({_attr: k === "profissionais" ? ' class="lin" data-pro-ficha="' + esc(x.id) + '"' : pode ? ' class="lin" data-cad-ed="' + esc(x.id) + '"' : ''}, x)), "Nada cadastrado.");
  if(k === "profissionais" && CL.euPro === null && CL.eu) h += '<p class="nota">Para o psicólogo ver a própria agenda em "Minha agenda", o e-mail de login dele no CORA Wainer precisa estar no "E-mail" ou no "E-mail de login no CORA Wainer" do cadastro.</p>';
  el.innerHTML = h;
};

CL.formCad = (k, x, preset) => formCad(k, x, preset);
async function formCad(k, x, preset){
  const c = CAD[k], novo = !x; const volta = (x && x.profissional_id && k === "regras") || (preset && preset.profissional_id) ? (x || preset).profissional_id : null; x = x || {ativo: true, ativa: true, status: (c.campos.find(f => f[0] === "status") || [])[4] ? c.campos.find(f => f[0] === "status")[4][0] : undefined, dia_inteiro: true, tipo: k === "regras" ? "Percentual" : k === "bloqueios" ? "Profissional" : undefined, online: true, presencial: true, atende_online: true, atende_presencial: true};
  if(novo && preset) Object.assign(x, preset);
  let dados = null;
  if(k === "profissionais" && !novo && (CL.pode.fin || CL.pode.cad)){ const r = await sb.from("clin_profissionais_dados").select("*").eq("profissional_id", x.id).maybeSingle(); dados = r.data || {}; }
  const val = f => { const v = x[f[0]]; if(v === null || v === undefined) return ""; if(f[2] === "p") return String(Math.round(Number(v) * 10000) / 100).replace(".", ","); if(f[2] === "r") return String(v).replace(".", ","); if(f[2] === "h") return CL.hm(v); return String(v); };
  const inp = f => { const [n, , t] = f; const v = val(f);
    if(t === "b") return '<select name="' + n + '">' + CL.opts(SN, String(x[n] !== false)) + '</select>';
    if(t === "s"){ const o = typeof f[4] === "function" ? f[4]() : f[4]; return '<select name="' + n + '"' + (f[3] ? ' required' : '') + '>' + CL.opts(o, v, f[3] ? "Escolha" : undefined) + '</select>'; }
    if(t === "a") return '<textarea name="' + n + '" rows="2">' + esc(v) + '</textarea>';
    return '<input name="' + n + '" type="' + ({n: "number", d: "date", h: "time"}[t] || "text") + '"' + (t === "r" || t === "p" ? ' inputmode="decimal"' : '') + (f[3] ? ' required' : '') + ' value="' + esc(v) + '">'; };
  let h = '<h2>' + (novo ? "Cadastrar · " : "Editar · ") + esc(c.nome) + '</h2><form id="f-cad" class="form-g">' + c.campos.map(f => CL.campo(f[1], inp(f), f[2] === "a" || f[0] === "nome" || f[0] === "motivo")).join("");
  if(dados) h += '<h3 class="sec2 larga">Dados para nota e pagamento (só financeiro)</h3>' + [["cpf", "CPF"], ["pix", "Chave Pix"], ["logradouro", "Endereço"], ["numero", "Número"], ["complemento", "Complemento"], ["bairro", "Bairro"], ["cidade", "Cidade"], ["uf", "UF"], ["cep", "CEP"]]
    .map(([n, r]) => CL.campo(r, '<input name="d_' + n + '" value="' + esc(dados[n] || "") + '">')).join("");
  h += '<div class="acoes larga"><button class="btn primary" type="submit">Salvar</button>' + (!novo && k !== "profissionais" && k !== "servicos" && k !== "salas" ? '<button class="btn ghost mau" type="button" id="fc-del">Excluir</button>' : '') + '<button class="btn ghost" type="button" data-fechar>Cancelar</button><span class="msg" id="fc-msg"></span></div></form>';
  CL.abrir(h);
  $("f-cad").onsubmit = async ev => {
    ev.preventDefault(); const f = CL.lerForm(ev.target), o = {};
    c.campos.forEach(([n, , t]) => { let v = f[n]; if(t === "b") v = v === "true"; else if(t === "n") v = v === "" ? null : Number(v); else if(t === "r") v = CL.dinheiro(v); else if(t === "p"){ const p = CL.dinheiro(v); v = p === null ? null : p / 100; } else if(v === "") v = null; o[n] = v; });
    if(k === "disponibilidade") o.dia_semana = Number(o.dia_semana);
    if(k === "bloqueios" && o.data_fim < o.data_ini){ $("fc-msg").textContent = "A data final é antes da inicial."; return; }
    if(k === "regras" && o.tipo === "Percentual" && (o.percentual === null || o.percentual > 1)){ $("fc-msg").textContent = "Informe o percentual (0 a 100)."; return; }
    const r = novo ? await sb.from(c.tabela).insert(o).select("id").single() : await sb.from(c.tabela).update(o).eq("id", x.id).select("id").single();
    if(r.error){ $("fc-msg").textContent = r.error.message; return; }
    if(dados){ const d = {profissional_id: r.data.id}; ["cpf", "pix", "logradouro", "numero", "complemento", "bairro", "cidade", "uf", "cep"].forEach(n => d[n] = f["d_" + n] || null);
      const r2 = await sb.from("clin_profissionais_dados").upsert(d); if(r2.error){ $("fc-msg").textContent = r2.error.message; return; } }
    CL.toast("Salvo"); if(volta && CL.fichaPro){ await CL.carregarCadastros(); CL.fichaPro(volta, "repasse"); } else { CL.fechar(); CL.render(true); }
  };
  const del = $("fc-del"); if(del) del.onclick = async () => { if(!confirm("Excluir este cadastro?")) return; const r = await sb.from(c.tabela).delete().eq("id", x.id); if(r.error){ alert(r.error.message); return; } CL.fechar(); CL.render(true); };
}

/* ---------- configurações ---------- */
async function telaConfig(el){
  const c = CL.cad.cfg || {};
  const pode = CL.pode.cad;
  el.innerHTML = '<div class="topo"><h1>Cobrança e agenda</h1></div><form id="f-cfg" class="form-g painel-f">'
    + CL.campo("Chave Pix", '<input name="pix" value="' + esc(c.pix || "") + '">') + CL.campo("Contatos do financeiro", '<input name="contatos" value="' + esc(c.contatos || "") + '">')
    + CL.campo("Vencimento do mensal (dia do mês seguinte)", '<input name="dia_vencimento" type="number" min="1" max="28" value="' + esc(c.dia_vencimento || 10) + '">')
    + CL.campo("Duração padrão da sessão (min)", '<input name="duracao" type="number" min="10" max="240" value="' + esc(c.duracao || 50) + '">')
    + CL.campo("Agenda começa às", '<input name="hora_ini" type="time" value="' + esc(c.hora_ini || "07:00") + '">') + CL.campo("Agenda termina às", '<input name="hora_fim" type="time" value="' + esc(c.hora_fim || "21:00") + '">')
    + CL.campo("Mensagem de cobrança", '<textarea name="mensagem" rows="4">' + esc(c.mensagem || "") + '</textarea>', 1)
    + '<p class="hint larga">Na mensagem, [NOME], [VALOR], [REFERÊNCIA], [PIX] e [CONTATOS] são preenchidos sozinhos.</p>'
    + CL.campo("Mensagem de confirmação da sessão (WhatsApp)", '<textarea name="msg_confirmacao" rows="5" placeholder="' + esc(CL.MSG_CONFIRMACAO) + '">' + esc(c.msg_confirmacao || "") + '</textarea>', 1)
    + '<p class="hint larga">Em branco, vale o texto de exemplo. [NOME] é quem recebe a mensagem (o paciente ou o responsável), [PACIENTE], [PROFISSIONAL], [QUANDO] (hoje, amanhã ou o dia), [HORA] e [LOCAL] (presencial e sala, ou online) são preenchidos sozinhos.</p>'
    + '<label class="chk larga"><input type="checkbox" name="falta_sem_aviso_cobra"' + (c.falta_sem_aviso_cobra !== false ? ' checked' : '') + '> <span>Falta sem aviso é cobrada do paciente</span></label>'
    + '<label class="chk larga"><input type="checkbox" name="falta_sem_aviso_repasse"' + (c.falta_sem_aviso_repasse !== false ? ' checked' : '') + '> <span>Faltas sem aviso pagas entram no repasse do psicólogo</span></label>'
    + (pode ? '<div class="acoes larga"><button class="btn primary" type="submit">Salvar</button><span class="msg" id="cfg-msg"></span></div>' : '<p class="hint larga">Só quem tem "Cadastros e configurações" altera.</p>') + '</form>'
    + (c.importado_em ? '<p class="nota">Dados importados do AppSheet da Clínica em ' + new Date(c.importado_em).toLocaleString("pt-BR") + '.</p>' : '');
  if(pode) $("f-cfg").onsubmit = async ev => {
    ev.preventDefault(); const f = CL.lerForm(ev.target);
    const d = Object.assign({}, c, {pix: f.pix, contatos: f.contatos, dia_vencimento: Number(f.dia_vencimento) || 10, duracao: Number(f.duracao) || 50, hora_ini: f.hora_ini, hora_fim: f.hora_fim, mensagem: f.mensagem, msg_confirmacao: f.msg_confirmacao || "", falta_sem_aviso_cobra: f.falta_sem_aviso_cobra, falta_sem_aviso_repasse: f.falta_sem_aviso_repasse});
    const {error} = await sb.from("clin_config").update({dados: d, atualizado_em: new Date().toISOString(), atualizado_por: CL.eu.email}).eq("id", 1);
    if(error){ $("cfg-msg").textContent = error.message; return; } CL.cad.cfg = d; CL.toast("Configurações salvas");
  };
}

document.addEventListener("click", e => {
  const t = e.target;
  const nv = t.closest("[data-cad-novo]"); if(nv){ formCad(nv.dataset.cadNovo); return; }
  const ed = t.closest("[data-cad-ed]"); if(ed && CL._cad){ formCad(CL._cad.k, CL._cad.l.find(x => x.id === ed.dataset.cadEd)); return; }
  if(t.closest("[data-cad-inativos]")){ e.preventDefault(); CAD._inativos = !CAD._inativos; CL.render(); return; }
});
})();
