/* Clínica: pacientes (busca, cadastro, valores por serviço, sessões, contas e cobrança pelo WhatsApp). */
(function(){
"use strict";
const CL = window.CL, sb = CL.sb, esc = CL.esc, $ = CL.$;
const S = {q: "", filtro: "ativos"};

CL.TELAS.pacientes = async el => {
  let l = [];
  const q = S.q.trim();
  if(S.filtro === "pendencia" && CL.pode.fin){
    const {data, error} = await sb.from("clin_contas").select("paciente_id,saldo,situacao").neq("situacao", "Recebido").limit(5000); if(error) throw error;
    const tot = {}; (data || []).forEach(c => { tot[c.paciente_id] = (tot[c.paciente_id] || 0) + Number(c.saldo || 0); });
    const ids = Object.keys(tot);
    if(ids.length){ const r = await sb.from("clin_pacientes").select("*").in("id", ids.slice(0, 500)).order("nome"); l = (r.data || []).map(p => Object.assign(p, {_saldo: tot[p.id]})); }
    if(q) l = l.filter(p => CL.norm(p.nome).includes(CL.norm(q)));
  } else if(q.length >= 2){
    l = await CL.buscarPacientes(q, 200);
    if(S.filtro === "ativos") l = l.filter(p => p.status === "Ativo"); else if(S.filtro === "inativos") l = l.filter(p => p.status !== "Ativo");
  } else {
    let r = sb.from("clin_pacientes").select("id,nome,cpf,whatsapp,telefone,status,profissional_ref,cobranca").order("nome").limit(300);
    if(S.filtro === "ativos") r = r.eq("status", "Ativo"); else if(S.filtro === "inativos") r = r.neq("status", "Ativo");
    const {data, error} = await r; if(error) throw error; l = data || [];
  }
  const {count: nAtivos} = await sb.from("clin_pacientes").select("id", {count: "exact", head: true}).eq("status", "Ativo");
  let h = '<div class="topo"><h1>Pacientes</h1>' + (CL.pode.editarPaciente ? '<button class="btn primary" type="button" data-novo-paciente>+ Cadastrar paciente</button>' : '') + '</div>'
    + '<p class="hint">' + CL.num(nAtivos || 0) + ' pacientes ativos. Busque pelo nome, CPF ou telefone para achar também os antigos.</p>'
    + '<div class="bar"><input type="search" id="pac-q" placeholder="Nome, CPF ou telefone" value="' + esc(S.q) + '">'
    + '<div class="chips">' + [["ativos", "Ativos"], CL.pode.fin ? ["pendencia", "Com conta em aberto"] : null, ["inativos", "Inativos"], ["todos", "Todos"]].filter(Boolean).map(([k, n]) => '<button type="button" class="chip" data-pf="' + k + '" aria-pressed="' + (S.filtro === k) + '">' + n + '</button>').join("") + '</div></div>';
  h += CL.tabela([
    ["Paciente", p => '<b>' + esc(p.nome) + '</b><br><small>' + esc(p.id) + '</small>'],
    ["Contato", p => esc(p.whatsapp || p.telefone || "—")],
    ["Psicólogo de referência", p => esc(p.profissional_ref ? CL.curto(CL.pro(p.profissional_ref).nome) : "—")],
    ["Cobrança", p => p.cobranca === "mensal" ? "Mensal" : "Por sessão"],
    S.filtro === "pendencia" ? ["Em aberto", p => '<b class="mau-t">' + CL.R$(p._saldo) + '</b>', 1] : ["Situação", p => '<span class="pill' + (p.status === "Ativo" ? " v" : "") + '">' + esc(p.status) + '</span>']
  ], l.map(p => Object.assign({_attr: ' class="lin" data-paciente="' + esc(p.id) + '"'}, p)), q.length === 1 ? "Digite pelo menos 2 letras." : "Ninguém encontrado.");
  if(l.length >= 300 && !q) h += '<p class="hint">Mostrando os 300 primeiros. Use a busca para achar os outros.</p>';
  el.innerHTML = h;
  const qi = $("pac-q"); if(S._foco){ qi.focus(); qi.setSelectionRange(qi.value.length, qi.value.length); }
  qi.oninput = () => { clearTimeout(S._t); S._t = setTimeout(() => { S.q = qi.value; S._foco = true; CL.render(); }, 300); };
};

/* ---------- ficha ---------- */
const ab = {aba: "cadastro"};
CL.fichaPaciente = async (id, aba) => {
  if(aba) ab.aba = aba;
  let p = {status: "Ativo", cobranca: "sessao"};
  if(id){ const r = await sb.from("clin_pacientes").select("*").eq("id", id).maybeSingle(); if(r.error || !r.data){ alert("Não encontrei o paciente."); return; } p = r.data; }
  const novo = !p.id, pode = CL.pode.editarPaciente;
  const abas = novo ? [["cadastro", "Cadastro"]] : [["cadastro", "Cadastro"], ["valores", "Valores por serviço"], ["sessoes", "Sessões"], CL.pode.fin ? ["contas", "Contas e cobrança"] : null].filter(Boolean);
  if(!abas.some(a => a[0] === ab.aba)) ab.aba = "cadastro";
  let h = '<h2>' + esc(p.nome || "Novo paciente") + '</h2>' + (novo ? '' : '<p class="hint" style="margin:0">' + esc(p.id + " · " + p.status + (p.cadastro ? " · cadastro em " + CL.fd(p.cadastro) : "")) + '</p>')
    + '<div class="seg abas">' + abas.map(([k, n]) => '<button type="button" data-pac-aba="' + k + '" data-id="' + esc(p.id || "") + '" aria-pressed="' + (ab.aba === k) + '">' + n + '</button>').join("") + '</div><div id="pac-corpo"></div>';
  CL.abrir(h);
  const c = $("pac-corpo");
  if(ab.aba === "cadastro"){
    const dis = pode ? "" : " disabled";
    c.innerHTML = '<form id="f-pac" class="form-g">'
      + CL.campo("Nome completo", '<input name="nome" required value="' + esc(p.nome || "") + '"' + dis + '>', 1)
      + CL.campo("WhatsApp", '<input name="whatsapp" inputmode="tel" value="' + esc(p.whatsapp || "") + '"' + dis + '>')
      + CL.campo("Telefone", '<input name="telefone" inputmode="tel" value="' + esc(p.telefone || "") + '"' + dis + '>')
      + CL.campo("E-mail", '<input name="email" type="email" value="' + esc(p.email || "") + '"' + dis + '>')
      + CL.campo("CPF (para recibo e nota)", '<input name="cpf" inputmode="numeric" value="' + esc(p.cpf || "") + '"' + dis + '>')
      + CL.campo("Nascimento", '<input name="nascimento" type="date" value="' + esc(p.nascimento || "") + '"' + dis + '>')
      + CL.campo("Psicólogo de referência", '<select name="profissional_ref"' + dis + '>' + CL.opts(CL.cad.pros.filter(x => x.status === "Ativo" || x.id === p.profissional_ref).map(x => [x.id, x.nome]), p.profissional_ref || "", "—") + '</select>')
      + CL.campo("Cobrança", '<select name="cobranca"' + dis + '>' + CL.opts([["sessao", "Por sessão (vence no dia)"], ["mensal", "Mensal (soma o mês)"]], p.cobranca) + '</select>')
      + CL.campo("Vencimento do mensal (dia)", '<input name="dia_vencimento" type="number" min="1" max="28" placeholder="' + (CL.cad.cfg.dia_vencimento || 10) + '" value="' + esc(p.dia_vencimento || "") + '"' + dis + '>')
      + CL.campo("Valor da sessão (R$)", '<input name="valor_sessao" inputmode="decimal" placeholder="usa o valor por serviço" value="' + (p.valor_sessao !== null && p.valor_sessao !== undefined ? String(p.valor_sessao).replace(".", ",") : "") + '"' + dis + '>')
      + CL.campo("Responsável financeiro", '<input name="responsavel" value="' + esc(p.responsavel || "") + '"' + dis + '>')
      + CL.campo("Telefone do responsável", '<input name="tel_responsavel" value="' + esc(p.tel_responsavel || "") + '"' + dis + '>')
      + CL.campo("Endereço", '<input name="endereco" value="' + esc(p.endereco || "") + '"' + dis + '>', 1)
      + CL.campo("Cidade", '<input name="cidade" value="' + esc(p.cidade || "") + '"' + dis + '>') + CL.campo("UF", '<input name="uf" maxlength="2" value="' + esc(p.uf || "") + '"' + dis + '>') + CL.campo("CEP", '<input name="cep" value="' + esc(p.cep || "") + '"' + dis + '>')
      + CL.campo("Código do cliente no Omie", '<input name="codigo_omie" value="' + esc(p.codigo_omie || "") + '"' + dis + '>')
      + CL.campo("Situação", '<select name="status"' + dis + '>' + CL.opts(["Ativo", "Inativo", "Alta"], p.status) + '</select>')
      + CL.campo("Observações administrativas (não é prontuário)", '<textarea name="obs" rows="3"' + dis + '>' + esc(p.obs || "") + '</textarea>', 1)
      + '<div class="acoes larga">' + (pode ? '<button class="btn primary" type="submit">' + (novo ? "Cadastrar" : "Salvar cadastro") + '</button>' : '')
      + (!novo && CL.pode.agenda ? '<button class="btn" type="button" data-nova-sessao="' + esc(p.id) + '">Marcar sessão</button>' : '')
      + '<button class="btn ghost" type="button" data-fechar>Fechar</button><span class="msg" id="fp-msg"></span></div></form>';
    if(pode) $("f-pac").onsubmit = async ev => {
      ev.preventDefault(); const f = CL.lerForm(ev.target), msg = $("fp-msg");
      const o = {nome: f.nome, whatsapp: f.whatsapp || null, telefone: f.telefone || null, email: f.email || null, cpf: (f.cpf || "").replace(/\D/g, "") || null, nascimento: f.nascimento || null,
        profissional_ref: f.profissional_ref || null, cobranca: f.cobranca, dia_vencimento: f.dia_vencimento ? Number(f.dia_vencimento) : null, valor_sessao: CL.dinheiro(f.valor_sessao),
        responsavel: f.responsavel || null, tel_responsavel: f.tel_responsavel || null, endereco: f.endereco || null, cidade: f.cidade || null, uf: (f.uf || "").toUpperCase() || null, cep: f.cep || null,
        codigo_omie: f.codigo_omie || null, status: f.status, obs: f.obs || null};
      msg.textContent = "Salvando…";
      if(novo && o.cpf){ const d = await sb.from("clin_pacientes").select("id,nome").eq("cpf", o.cpf).limit(1); if(d.data && d.data.length && !confirm("Já existe " + d.data[0].nome + " (" + d.data[0].id + ") com esse CPF. Cadastrar mesmo assim?")){ msg.textContent = ""; return; } }
      const r = novo ? await sb.from("clin_pacientes").insert(o).select("id").single() : await sb.from("clin_pacientes").update(o).eq("id", p.id).select("id").single();
      if(r.error){ msg.textContent = r.error.message; return; }
      CL.toast(novo ? "Paciente cadastrado" : "Cadastro salvo"); CL.fichaPaciente(r.data.id); if(CL.rota().r === "pacientes") CL.render();
    };
  }
  if(ab.aba === "valores"){
    const {data} = await sb.from("clin_valores").select("*").eq("paciente_id", p.id).order("ativo", {ascending: false}).order("inicio", {ascending: false});
    const podeV = CL.pode.pacientes || CL.pode.fin;
    c.innerHTML = '<p class="hint">O valor de cada sessão vem daqui (pelo serviço e pela vigência). Sem valor aqui, vale o "Valor da sessão" do cadastro e depois o valor padrão do serviço.</p>'
      + CL.tabela([["Serviço", v => esc(v.servico_id ? CL.serv(v.servico_id).nome : "Todos")], ["Valor", v => '<b>' + CL.R$(v.valor) + '</b>', 1], ["Vigência", v => (v.inicio ? CL.fd(v.inicio) : "sempre") + (v.fim ? " a " + CL.fd(v.fim) : "")],
        ["Situação", v => v.ativo ? '<span class="pill v">Ativo</span>' : '<span class="pill">Inativo</span>'], ["", v => podeV ? '<button type="button" class="btn small" data-valor="' + esc(v.id) + '" data-pac="' + esc(p.id) + '">Editar</button>' : '']],
        data || [], "Nenhum valor cadastrado.")
      + (podeV ? '<div class="acoes"><button type="button" class="btn primary" data-valor="" data-pac="' + esc(p.id) + '">+ Valor por serviço</button></div>' : '');
    CL._valores = data || [];
  }
  if(ab.aba === "sessoes"){
    const {data} = await sb.from("clin_sessoes").select("id,data,inicio,fim,profissional_id,servico_id,status,valor_cobrado,modalidade").eq("paciente_id", p.id).order("data", {ascending: false}).limit(200);
    const l = data || [];
    const cont = s => l.filter(x => x.status === s).length;
    c.innerHTML = '<p class="hint">' + l.length + ' sessões' + (l.length === 200 ? ' (as 200 mais recentes)' : '') + ' · ' + cont("Realizado") + ' realizadas · ' + cont("Falta sem aviso") + ' faltas sem aviso · ' + cont("Desmarcado") + ' desmarcadas</p>'
      + CL.tabela([["Data", s => CL.fd(s.data) + ' <small>' + CL.hm(s.inicio) + '</small>'], ["Profissional", s => esc(CL.curto(CL.pro(s.profissional_id).nome))], ["Serviço", s => esc(CL.serv(s.servico_id).nome)],
        ["Situação", s => CL.chip(s.status)], ["Valor", s => CL.R$(s.valor_cobrado), 1]], l.map(s => Object.assign({_attr: ' class="lin" data-sessao-f="' + esc(s.id) + '"'}, s)), "Nenhuma sessão.")
      + (CL.pode.agenda ? '<div class="acoes"><button type="button" class="btn primary" data-nova-sessao="' + esc(p.id) + '">+ Marcar sessão</button></div>' : '');
  }
  if(ab.aba === "contas"){
    const {data} = await sb.from("clin_contas").select("*").eq("paciente_id", p.id).order("vencimento", {ascending: false}).limit(200);
    const l = data || [], abertas = l.filter(x => x.situacao !== "Recebido"), saldo = abertas.reduce((a, x) => a + Number(x.saldo), 0);
    c.innerHTML = CL.kpis([{n: "Em aberto", v: CL.R$(saldo), tom: saldo > 0 ? "mau" : "ok"}, {n: "Contas abertas", v: abertas.length}, {n: "Cobrança", v: p.cobranca === "mensal" ? "Mensal" : "Por sessão"}])
      + CL.tabela([["Referência", x => esc(x.referencia)], ["Vencimento", x => CL.fd(x.vencimento)], ["Valor", x => CL.R$(x.valor), 1], ["Pago", x => CL.R$(x.pago), 1], ["Saldo", x => '<b>' + CL.R$(x.saldo) + '</b>', 1], ["Situação", x => CL.chipConta(x.situacao)],
        ["", x => x.situacao !== "Recebido" ? '<button type="button" class="btn small primary" data-receber="' + esc(x.chave) + '">Receber</button>' : '']], l, "Nenhuma conta: entram aqui as sessões realizadas e as faltas sem aviso.")
      + (saldo > 0 ? '<div class="acoes"><button type="button" class="btn" data-cobrar-pac="' + esc(p.id) + '">Cobrar pelo WhatsApp (tudo em aberto)</button></div>' : '');
    CL._contas = l;
  }
};

/* valor por serviço */
async function formValor(pac, v){
  v = v || {ativo: true};
  CL.abrir('<h2>' + (v.id ? "Editar valor" : "Novo valor por serviço") + '</h2><form id="f-valor" class="form-g">'
    + CL.campo("Serviço", '<select name="servico_id">' + CL.opts(CL.cad.servs.map(x => [x.id, x.nome]), v.servico_id || "", "Todos os serviços") + '</select>')
    + CL.campo("Valor (R$)", '<input name="valor" required inputmode="decimal" value="' + (v.valor !== undefined && v.valor !== null ? String(v.valor).replace(".", ",") : "") + '">')
    + CL.campo("Vale a partir de", '<input type="date" name="inicio" value="' + esc(v.inicio || "") + '">') + CL.campo("Até", '<input type="date" name="fim" value="' + esc(v.fim || "") + '">')
    + '<label class="chk"><input type="checkbox" name="ativo"' + (v.ativo ? ' checked' : '') + '> <span>Ativo</span></label>'
    + '<div class="acoes larga"><button class="btn primary" type="submit">Salvar</button>' + (v.id ? '<button class="btn ghost mau" type="button" id="fv-del">Excluir</button>' : '') + '<button class="btn ghost" type="button" data-voltar-pac="' + esc(pac) + '">Voltar</button><span class="msg" id="fv-msg"></span></div></form>');
  $("f-valor").onsubmit = async ev => {
    ev.preventDefault(); const f = CL.lerForm(ev.target);
    const o = {paciente_id: pac, servico_id: f.servico_id || null, valor: CL.dinheiro(f.valor), inicio: f.inicio || null, fim: f.fim || null, ativo: f.ativo, fonte: v.fonte || "Portal"};
    if(o.valor === null){ $("fv-msg").textContent = "Informe o valor."; return; }
    const r = v.id ? await sb.from("clin_valores").update(o).eq("id", v.id) : await sb.from("clin_valores").insert(o);
    if(r.error){ $("fv-msg").textContent = r.error.message; return; }
    CL.toast("Valor salvo"); CL.fichaPaciente(pac, "valores");
  };
  if(v.id) $("fv-del").onclick = async () => { if(!confirm("Excluir este valor?")) return; const r = await sb.from("clin_valores").delete().eq("id", v.id); if(r.error){ alert(r.error.message); return; } CL.fichaPaciente(pac, "valores"); };
}

document.addEventListener("click", e => {
  const t = e.target;
  const pf = t.closest("[data-pf]"); if(pf){ S.filtro = pf.dataset.pf; CL.render(); return; }
  if(t.closest("[data-novo-paciente]")){ ab.aba = "cadastro"; CL.fichaPaciente(null); return; }
  const pa = t.closest("[data-paciente]"); if(pa){ ab.aba = "cadastro"; CL.fichaPaciente(pa.dataset.paciente); return; }
  const a = t.closest("[data-pac-aba]"); if(a){ if(a.dataset.id) CL.fichaPaciente(a.dataset.id, a.dataset.pacAba); return; }
  const vl = t.closest("[data-valor]"); if(vl){ formValor(vl.dataset.pac, (CL._valores || []).find(x => x.id === vl.dataset.valor)); return; }
  const vp = t.closest("[data-voltar-pac]"); if(vp){ CL.fichaPaciente(vp.dataset.voltarPac, "valores"); return; }
  const sf = t.closest("[data-sessao-f]"); if(sf){ CL.fichaSessao(sf.dataset.sessaoF); return; }
});
})();
