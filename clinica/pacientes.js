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
  const form = await sb.from("clin_formulario_respostas").select("id,recebido_em,situacao,paciente_id,dados").is("conferido_em", null).order("recebido_em", {ascending: false}).limit(50);
  const novos = form.error ? [] : (form.data || []);
  let h = '<div class="topo"><h1>Pacientes</h1>' + (CL.pode.editarPaciente ? '<button class="btn primary" type="button" data-novo-paciente>+ Cadastrar paciente</button>' : '') + '</div>'
    + '<p class="hint">' + CL.num(nAtivos || 0) + ' pacientes ativos. Busque pelo nome, CPF ou telefone para achar também os antigos.</p>'
    + '<div class="bar"><input type="search" id="pac-q" placeholder="Nome, CPF ou telefone" value="' + esc(S.q) + '">'
    + '<div class="chips">' + [["ativos", "Ativos"], CL.pode.fin ? ["pendencia", "Com conta em aberto"] : null, ["inativos", "Inativos"], ["todos", "Todos"]].filter(Boolean).map(([k, n]) => '<button type="button" class="chip" data-pf="' + k + '" aria-pressed="' + (S.filtro === k) + '">' + n + '</button>').join("") + '</div></div>';
  const linkForm = location.origin + location.pathname.replace(/\/clinica\/.*$/, "/clinica/cadastro/");
  h += '<section class="pac-form"><div class="pac-form-cab"><b>Formulário de cadastro</b><span class="hint">Link para o paciente preencher: <a href="' + esc(linkForm) + '" target="_blank" rel="noopener">' + esc(linkForm.replace(/^https?:\/\//, "")) + '</a></span>'
    + '<button type="button" class="btn small" data-copiar-form="' + esc(linkForm) + '">Copiar link</button></div>'
    + (novos.length ? CL.tabela([
        ["Recebido", x => esc(CL.fd(x.recebido_em)) + '<br><small>' + esc(String(x.recebido_em).slice(11, 16)) + '</small>'],
        ["Nome enviado", x => '<b>' + esc((x.dados || {}).nome || "—") + '</b>'],
        ["O que aconteceu", x => x.situacao === "cadastrado" ? '<span class="pill v">Paciente novo cadastrado</span>' : '<span class="pill">CPF já tinha cadastro: confira os dados enviados</span>'],
        ["", x => '<span class="acoes-l">' + (x.paciente_id ? '<button type="button" class="btn small" data-form-ver="' + x.id + '">Ver</button>' : '') + (CL.pode.editarPaciente ? '<button type="button" class="btn small ghost" data-form-ok="' + x.id + '">Conferido</button>' : '') + '</span>']
      ], novos) : '<p class="hint" style="margin:6px 0 0">Nenhum cadastro novo para conferir.</p>') + '</section>';
  CL._formNovos = novos;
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

/* ---------- formulário público: ver o que foi enviado ---------- */
const ROT = [["nome", "Nome"], ["cpf", "CPF"], ["nascimento", "Nascimento"], ["whatsapp", "WhatsApp"], ["email", "E-mail"], ["responsavel", "Responsável"], ["tel_responsavel", "Telefone do responsável"],
  ["cep", "CEP"], ["rua", "Rua"], ["numero", "Número"], ["complemento", "Complemento"], ["bairro", "Bairro"], ["cidade", "Cidade"], ["uf", "UF"], ["nf_nome", "Nota em nome de"], ["nf_cpf", "CPF da nota"], ["nf_email", "E-mail da nota"]];
function verForm(id){
  const x = (CL._formNovos || []).find(r => r.id === id); if(!x) return; const d = x.dados || {};
  CL.abrir('<h2>Enviado pelo formulário</h2><p class="hint">' + esc(CL.fd(x.recebido_em)) + ' · ' + (x.situacao === "cadastrado" ? "virou um paciente novo (" + esc(x.paciente_id) + ")" : "o CPF já era do paciente " + esc(x.paciente_id) + ": nada foi alterado no cadastro dele. Copie o que estiver diferente.") + '</p>'
    + CL.tabela([["Campo", r => esc(r[1])], ["Enviado", r => esc(d[r[0]] === undefined || d[r[0]] === "" ? "—" : String(d[r[0]]))]], ROT.filter(r => d[r[0]] !== undefined && d[r[0]] !== ""))
    + '<div class="acoes"><button type="button" class="btn primary" data-paciente="' + esc(x.paciente_id) + '">Abrir paciente</button>' + (CL.pode.editarPaciente ? '<button type="button" class="btn" data-form-ok="' + x.id + '">Conferido</button>' : '') + '<button type="button" class="btn ghost" data-fechar>Fechar</button></div>');
}

/* ---------- ficha ---------- */
const ab = {aba: "cadastro"};
CL.fichaPaciente = async (id, aba) => {
  if(aba) ab.aba = aba;
  let p = {status: "Ativo", cobranca: "sessao"};
  if(id){ const r = await sb.from("clin_pacientes").select("*").eq("id", id).maybeSingle(); if(r.error || !r.data){ alert("Não encontrei o paciente."); return; } p = r.data; }
  const novo = !p.id, pode = CL.pode.editarPaciente;
  const abas = novo ? [["cadastro", "Cadastro"]] : [["cadastro", "Cadastro"], ["valores", "Valores por serviço"], ["sessoes", "Sessões"], CL.pode.fin ? ["contas", "Contas e cobrança"] : null].filter(Boolean);
  if(!abas.some(a => a[0] === ab.aba)) ab.aba = "cadastro";
  const fone = p.whatsapp || p.telefone;
  const ini = String(p.nome || "?").trim().split(/\s+/); const sig = ((ini[0] || "?")[0] + (ini.length > 1 ? ini[ini.length - 1][0] : "")).toUpperCase();
  let h = '<div class="pac-cab"><span class="pac-av">' + esc(novo ? "+" : sig) + '</span><div class="pac-tit"><h2>' + esc(p.nome || "Novo paciente") + '</h2>'
    + (novo ? '<p class="hint" style="margin:0">Preencha pelo menos o nome e um contato.</p>' : '<div class="pac-tags"><span class="pill' + (p.status === "Ativo" ? " v" : "") + '">' + esc(p.status) + '</span><span class="pill">' + (p.cobranca === "mensal" ? "Cobrança mensal" : "Cobrança por sessão") + '</span>'
      + (p.profissional_ref ? '<span class="pill">' + esc(CL.curto(CL.pro(p.profissional_ref).nome)) + '</span>' : '') + '<span class="pac-id">' + esc(p.id) + (p.cadastro ? " · desde " + CL.fd(p.cadastro) : "") + '</span></div>') + '</div></div>'
    + (novo ? '' : '<div class="pac-rap">' + (fone ? '<a class="btn small" target="_blank" rel="noopener" href="https://wa.me/' + CL.tel(fone) + '">WhatsApp</a>' : '') + (p.email ? '<a class="btn small" href="mailto:' + esc(p.email) + '">E-mail</a>' : '')
      + (CL.pode.agenda ? '<button class="btn small" type="button" data-nova-sessao="' + esc(p.id) + '">Marcar sessão</button>' : '') + '</div>')
    + '<div class="seg abas">' + abas.map(([k, n]) => '<button type="button" data-pac-aba="' + k + '" data-id="' + esc(p.id || "") + '" aria-pressed="' + (ab.aba === k) + '">' + n + '</button>').join("") + '</div><div id="pac-corpo"></div>';
  CL.abrir(h);
  const c = $("pac-corpo");
  if(ab.aba === "cadastro"){
    const dis = pode ? "" : " disabled";
    const I = (n, extra) => '<input name="' + n + '" value="' + esc(p[n] == null ? "" : p[n]) + '"' + (extra || "") + dis + '>';
    const bloco = (ic, tit, html) => '<section class="pac-bloco"><h3>' + CL.P.icon(ic) + esc(tit) + '</h3><div class="form-g">' + html + '</div></section>';
    c.innerHTML = '<form id="f-pac">'
      + bloco("user", "Identificação", CL.campo("Nome completo", I("nome", " required"), 1) + CL.campo("CPF (para recibo e nota)", '<input name="cpf" value="' + esc(CL.cpfFmt(p.cpf)) + '" inputmode="numeric" data-cpf' + dis + '>') + CL.campo("Nascimento", I("nascimento", ' type="date"'))
        + CL.campo("Situação", '<select name="status"' + dis + '>' + CL.opts(["Ativo", "Inativo", "Alta"], p.status) + '</select>'))
      + bloco("bell", "Contato", CL.campo("WhatsApp", I("whatsapp", ' inputmode="tel"')) + CL.campo("Telefone", I("telefone", ' inputmode="tel"')) + CL.campo("E-mail", I("email", ' type="email"'), 1))
      + bloco("clinica", "Atendimento", CL.campo("Psicólogo de referência", '<select name="profissional_ref"' + dis + '>' + CL.opts(CL.cad.pros.filter(x => x.status === "Ativo" || x.id === p.profissional_ref).map(x => [x.id, x.nome]), p.profissional_ref || "", "—") + '</select>', 1))
      + bloco("financeiro", "Cobrança", CL.campo("Forma de cobrança", '<select name="cobranca"' + dis + '>' + CL.opts([["sessao", "Por sessão (vence no dia)"], ["mensal", "Mensal (soma o mês)"]], p.cobranca) + '</select>')
        + CL.campo("Vencimento do mensal (dia)", '<input name="dia_vencimento" type="number" min="1" max="28" placeholder="' + (CL.cad.cfg.dia_vencimento || 10) + '" value="' + esc(p.dia_vencimento || "") + '"' + dis + '>')
        + CL.campo("Valor da sessão (R$)", '<input name="valor_sessao" inputmode="decimal" placeholder="usa o valor por serviço" value="' + (p.valor_sessao !== null && p.valor_sessao !== undefined ? String(p.valor_sessao).replace(".", ",") : "") + '"' + dis + '>')
        + CL.campo("Código do cliente no Omie", I("codigo_omie")))
      + bloco("user", "Responsável financeiro", CL.campo("Nome do responsável", I("responsavel")) + CL.campo("Telefone do responsável", I("tel_responsavel", ' inputmode="tel"'))
        + CL.campo("Nota fiscal em nome de (se não for o paciente)", I("nf_nome"), 1) + CL.campo("CPF de quem recebe a nota", '<input name="nf_cpf" value="' + esc(CL.cpfFmt(p.nf_cpf)) + '" inputmode="numeric" data-cpf' + dis + '>') + CL.campo("E-mail para a nota", I("nf_email", ' type="email"')))
      + bloco("home", "Endereço", CL.campo("Rua, número e bairro", I("endereco"), 1) + CL.campo("Cidade", I("cidade")) + CL.campo("UF", I("uf", ' maxlength="2"')) + CL.campo("CEP", I("cep", ' inputmode="numeric"')))
      + bloco("note", "Observações administrativas", '<label class="larga"><span>Não é prontuário: só o que a recepção e o financeiro precisam saber.</span><textarea name="obs" rows="3"' + dis + '>' + esc(p.obs || "") + '</textarea></label>')
      + '<div class="acoes pac-rodape">' + (pode ? '<button class="btn primary" type="submit">' + (novo ? "Cadastrar paciente" : "Salvar cadastro") + '</button>' : '')
      + '<button class="btn ghost" type="button" data-fechar>Fechar</button><span class="msg" id="fp-msg"></span></div></form>';
    if(pode) $("f-pac").querySelectorAll("[data-cpf]").forEach(i => i.addEventListener("blur", () => {
      const d = i.value.replace(/\D/g, ""); if(!d){ i.removeAttribute("aria-invalid"); return; }
      const ok = CL.cpfOk(d); i.toggleAttribute("aria-invalid", !ok); if(ok) i.value = CL.cpfFmt(d.padStart(11, "0"));
      $("fp-msg").textContent = ok ? "" : "CPF inválido: confira os números.";
    }));
    if(pode) $("f-pac").onsubmit = async ev => {
      ev.preventDefault(); const f = CL.lerForm(ev.target), msg = $("fp-msg");
      const o = {nome: f.nome, whatsapp: f.whatsapp || null, telefone: f.telefone || null, email: f.email || null, cpf: (f.cpf || "").replace(/\D/g, "").replace(/^(\d{7,10})$/, m => m.padStart(11, "0")) || null, nascimento: f.nascimento || null,
        profissional_ref: f.profissional_ref || null, cobranca: f.cobranca, dia_vencimento: f.dia_vencimento ? Number(f.dia_vencimento) : null, valor_sessao: CL.dinheiro(f.valor_sessao),
        responsavel: f.responsavel || null, tel_responsavel: f.tel_responsavel || null, endereco: f.endereco || null, cidade: f.cidade || null, uf: (f.uf || "").toUpperCase() || null, cep: f.cep || null,
        codigo_omie: f.codigo_omie || null, status: f.status, obs: f.obs || null,
        nf_nome: f.nf_nome || null, nf_cpf: (f.nf_cpf || "").replace(/\D/g, "") || null, nf_email: f.nf_email || null};
      const fCpf = ev.target.querySelector('[name=cpf]'), fNf = ev.target.querySelector('[name=nf_cpf]');
      [fCpf, fNf].forEach(i => i && i.removeAttribute("aria-invalid"));
      if(o.cpf && !CL.cpfOk(o.cpf)){ msg.textContent = "CPF inválido: confira os números."; fCpf.setAttribute("aria-invalid", "true"); fCpf.focus(); return; }
      if(o.nf_cpf && !CL.cpfOk(o.nf_cpf)){ msg.textContent = "CPF de quem recebe a nota inválido: confira os números."; fNf.setAttribute("aria-invalid", "true"); fNf.focus(); return; }
      if(o.nf_nome && !o.nf_cpf){ msg.textContent = "Informe o CPF de quem recebe a nota."; fNf.focus(); return; }
      msg.textContent = "Salvando…";
      if(novo && o.cpf){ const d = await sb.from("clin_pacientes").select("id,nome").eq("cpf", o.cpf).limit(1); if(d.data && d.data.length && !confirm("Já existe " + d.data[0].nome + " (" + d.data[0].id + ") com esse CPF. Cadastrar mesmo assim?")){ msg.textContent = ""; return; } }
      const r = novo ? await sb.from("clin_pacientes").insert(o).select("id").single() : await sb.from("clin_pacientes").update(o).eq("id", p.id).select("id").single();
      if(r.error){ msg.textContent = r.error.message; return; }
      CL.toast(novo ? "Paciente cadastrado" : "Cadastro salvo"); CL.fichaPaciente(r.data.id); if(CL.rota().r === "pacientes") CL.render();
    };
  }
  if(ab.aba === "valores"){
    const {data} = await sb.from("clin_valores").select("*").eq("paciente_id", p.id).order("ativo", {ascending: false}).order("inicio", {ascending: false, nullsFirst: false});
    const podeV = CL.pode.pacientes || CL.pode.fin;
    const l = data || [], ativos = l.filter(v => v.ativo), hist = l.filter(v => !v.ativo);
    const vig = v => (v.inicio ? "desde " + CL.fd(v.inicio) : "desde o início") + (v.fim ? " até " + CL.fd(v.fim) : "");
    c.innerHTML = '<p class="hint">Cada serviço tem um só valor ativo. Para mudar o valor, cadastre um novo a partir de uma data: o anterior vai para o histórico sozinho, e as sessões de antes continuam com o valor da época.</p>'
      + '<h3 class="sub">Valores ativos</h3>'
      + CL.tabela([["Serviço", v => esc(CL.nomeValor(v))], ["Valor", v => '<b>' + CL.R$(v.valor) + '</b>', 1], ["Vigência", v => vig(v)],
        ["", v => podeV ? '<span class="acoes-l"><button type="button" class="btn small" data-valor="' + esc(v.id) + '" data-pac="' + esc(p.id) + '">Mudar valor</button><button type="button" class="btn small ghost" data-valor-on="0" data-id="' + esc(v.id) + '" data-pac="' + esc(p.id) + '">Desativar</button></span>' : '']],
        ativos, "Nenhum valor ativo.")
      + (podeV ? '<div class="acoes"><button type="button" class="btn primary" data-valor="" data-pac="' + esc(p.id) + '">+ Valor por serviço</button></div>' : '')
      + '<h3 class="sub">Histórico</h3>'
      + CL.tabela([["Serviço", v => esc(CL.nomeValor(v))], ["Valor", v => CL.R$(v.valor), 1], ["Vigência", v => vig(v)],
        ["", v => podeV ? '<button type="button" class="btn small ghost" data-valor-on="1" data-id="' + esc(v.id) + '" data-pac="' + esc(p.id) + '">Reativar</button>' : '']],
        hist, "Nenhum valor no histórico.");
    CL._valores = l;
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

/* valor por serviço: só um ativo por serviço; mudar o valor = novo valor a partir de uma data (o anterior vai para o histórico) */
CL.nomeValor = v => v.servico_id ? CL.serv(v.servico_id).nome : (v.produto_original ? v.produto_original + " (sem serviço ligado)" : "Todos os serviços");
async function formValor(pac, v){
  const mudar = !!(v && v.id);
  CL.abrir('<h2>' + (mudar ? "Mudar valor" : "Novo valor por serviço") + '</h2>'
    + (mudar ? '<p class="hint">' + esc(CL.nomeValor(v)) + ': hoje ' + CL.R$(v.valor) + '. O valor atual vai para o histórico, com fim no dia anterior ao início do novo.</p>' : '<p class="hint">Se o serviço já tiver um valor ativo, ele vai para o histórico.</p>')
    + '<form id="f-valor" class="form-g">'
    + (mudar ? '' : CL.campo("Serviço", '<select name="servico_id">' + CL.opts(CL.cad.servs.filter(x => x.status === "Ativo").map(x => [x.id, x.nome]), "", "Todos os serviços") + '</select>'))
    + CL.campo(mudar ? "Novo valor (R$)" : "Valor (R$)", '<input name="valor" required inputmode="decimal" autofocus>')
    + CL.campo("Vale a partir de", '<input type="date" name="inicio" required value="' + CL.hoje() + '">')
    + '<div class="acoes larga"><button class="btn primary" type="submit">Salvar</button><button class="btn ghost" type="button" data-voltar-pac="' + esc(pac) + '">Voltar</button><span class="msg" id="fv-msg"></span></div></form>');
  $("f-valor").onsubmit = async ev => {
    ev.preventDefault(); const f = CL.lerForm(ev.target), msg = $("fv-msg");
    const o = {paciente_id: pac, servico_id: mudar ? v.servico_id : (f.servico_id || null), produto_original: mudar ? v.produto_original : null,
      valor: CL.dinheiro(f.valor), inicio: f.inicio || CL.hoje(), ativo: true, fonte: "Portal"};
    if(o.valor === null){ msg.textContent = "Informe o valor."; return; }
    const corrigir = mudar && v.inicio && o.inicio === v.inicio; // mesma data de início: é correção do valor, não um valor novo
    if(mudar && v.inicio && o.inicio < v.inicio){ msg.textContent = "O novo valor precisa começar a partir de " + CL.fd(v.inicio) + "."; return; }
    msg.textContent = "Salvando…";
    const r = corrigir ? await sb.from("clin_valores").update({valor: o.valor}).eq("id", v.id) : await sb.from("clin_valores").insert(o);
    if(r.error){ msg.textContent = r.error.message; return; }
    CL.toast("Valor salvo"); CL.fichaPaciente(pac, "valores");
  };
}
async function ligarValor(pac, id, on){
  const v = (CL._valores || []).find(x => x.id === id); if(!v) return;
  if(on){ const atual = (CL._valores || []).find(x => x.ativo && x.servico_id === v.servico_id && (v.servico_id || x.produto_original === v.produto_original));
    if(!confirm("Reativar " + CL.R$(v.valor) + " para " + CL.nomeValor(v) + " a partir de hoje?" + (atual ? "\nO valor ativo hoje (" + CL.R$(atual.valor) + ") vai para o histórico." : ""))) return; }
  else if(!confirm("Desativar " + CL.R$(v.valor) + " para " + CL.nomeValor(v) + "? Ele fica no histórico.")) return;
  // reativar cria um valor novo a partir de hoje, igual ao antigo, para não mexer na vigência guardada no histórico
  const r = on ? await sb.from("clin_valores").insert({paciente_id: pac, servico_id: v.servico_id, produto_original: v.produto_original, valor: v.valor, inicio: CL.hoje(), ativo: true, fonte: "Portal (reativado de " + v.id + ")"})
               : await sb.from("clin_valores").update({ativo: false}).eq("id", id);
  if(r.error){ alert(r.error.message); return; }
  CL.toast(on ? "Valor reativado" : "Valor desativado"); CL.fichaPaciente(pac, "valores");
}

document.addEventListener("click", e => {
  const t = e.target;
  const pf = t.closest("[data-pf]"); if(pf){ S.filtro = pf.dataset.pf; CL.render(); return; }
  const cp = t.closest("[data-copiar-form]"); if(cp){ navigator.clipboard.writeText(cp.dataset.copiarForm).then(() => CL.toast("Link copiado")); return; }
  const fv = t.closest("[data-form-ver]"); if(fv){ verForm(Number(fv.dataset.formVer)); return; }
  const fo = t.closest("[data-form-ok]"); if(fo){ (async () => {
    const r = await sb.from("clin_formulario_respostas").update({conferido_em: new Date().toISOString(), conferido_por: (CL.eu && (CL.eu.nome || CL.eu.email)) || null}).eq("id", Number(fo.dataset.formOk));
    if(r.error){ alert(r.error.message); return; } CL.fechar(); CL.toast("Marcado como conferido"); CL.render(); })(); return; }
  if(t.closest("[data-novo-paciente]")){ ab.aba = "cadastro"; CL.fichaPaciente(null); return; }
  const pa = t.closest("[data-paciente]"); if(pa){ ab.aba = "cadastro"; CL.fichaPaciente(pa.dataset.paciente); return; }
  const a = t.closest("[data-pac-aba]"); if(a){ if(a.dataset.id) CL.fichaPaciente(a.dataset.id, a.dataset.pacAba); return; }
  const vo = t.closest("[data-valor-on]"); if(vo){ ligarValor(vo.dataset.pac, vo.dataset.id, vo.dataset.valorOn === "1"); return; }
  const vl = t.closest("[data-valor]"); if(vl){ formValor(vl.dataset.pac, (CL._valores || []).find(x => x.id === vl.dataset.valor)); return; }
  const vp = t.closest("[data-voltar-pac]"); if(vp){ CL.fichaPaciente(vp.dataset.voltarPac, "valores"); return; }
  const sf = t.closest("[data-sessao-f]"); if(sf){ CL.fichaSessao(sf.dataset.sessaoF); return; }
});
})();
