/* Clínica: agenda (dia e semana), minha agenda, lista com registro em lote, sessões sem registro, ficha e formulário da sessão. */
(function(){
"use strict";
const CL = window.CL, sb = CL.sb, esc = CL.esc, $ = CL.$;
const A = {data: CL.hoje(), modo: "dia", pros: null, lista: {de: null, ate: null, pro: "", st: "", sel: new Set()}};
try{ const s = JSON.parse(sessionStorage.getItem("clin_agenda") || "{}"); if(s.modo) A.modo = s.modo; if(Array.isArray(s.pros)) A.pros = s.pros; }catch(_){}
const salvar = () => { try{ sessionStorage.setItem("clin_agenda", JSON.stringify({modo: A.modo, pros: A.pros})); }catch(_){} };
const PXMIN = 1.1; // altura por minuto na grade
const cfg = () => CL.cad.cfg || {};
const HI = () => CL.min(cfg().hora_ini || "07:00"), HF = () => CL.min(cfg().hora_fim || "21:00");
const SEL = "id,paciente_id,profissional_id,servico_id,data,inicio,fim,modalidade,sala_id,status,obs,valor_cobrado,valor_tabela,serie_id,cobrar,confirmacao,origem,criado_por,clin_pacientes(nome,whatsapp,telefone)";

async function sessoes(de, ate, pros){
  return CL.tudo(() => { let q = sb.from("clin_sessoes").select(SEL).gte("data", de).lte("data", ate).order("data").order("inicio"); if(pros && pros.length) q = q.in("profissional_id", pros); return q; });
}
async function bloqueios(de, ate){
  const {data} = await sb.from("clin_bloqueios").select("*").lte("data_ini", ate).gte("data_fim", de); return data || [];
}
const nomePac = s => (s.clin_pacientes && s.clin_pacientes.nome) || s.paciente_id;

/* ---------- grade ---------- */
function lanes(evs){ // coloca sessões que se cruzam lado a lado
  evs.sort((a, b) => CL.min(a.inicio) - CL.min(b.inicio));
  const fins = []; evs.forEach(e => { let i = fins.findIndex(f => f <= CL.min(e.inicio)); if(i < 0){ i = fins.length; fins.push(0); } fins[i] = CL.min(e.fim); e._lane = i; });
  evs.forEach(e => e._lanes = fins.length);
  return evs;
}
function bloco(s, mostrarPro){
  const top = (CL.min(s.inicio) - HI()) * PXMIN, h = Math.max(22, (CL.min(s.fim) - CL.min(s.inicio)) * PXMIN - 2);
  const w = 100 / (s._lanes || 1), l = (s._lane || 0) * w;
  return '<button type="button" class="ag-ev ' + CL.stCls(s.status) + (s.modalidade === "Online" ? " online" : "") + '" data-sessao="' + esc(s.id) + '" style="top:' + top + 'px;height:' + h + 'px;left:calc(' + l + '% + 2px);width:calc(' + w + '% - 4px)" title="' + esc(CL.hm(s.inicio) + "–" + CL.hm(s.fim) + " · " + nomePac(s) + " · " + s.status) + '">'
    + '<b>' + esc(CL.curto(nomePac(s))) + '</b><small>' + esc(CL.hm(s.inicio) + (mostrarPro ? " · " + CL.curto(CL.pro(s.profissional_id).nome) : "") + (s.modalidade === "Online" ? " · online" : s.sala_id ? " · " + CL.sala(s.sala_id).nome : "")) + '</small></button>';
}
function blocoBloq(b, dia){
  const ini = b.dia_inteiro || !b.inicio ? HI() : Math.max(HI(), CL.min(b.inicio)), fim = b.dia_inteiro || !b.fim ? HF() : Math.min(HF(), CL.min(b.fim));
  return '<div class="ag-bloq" style="top:' + (ini - HI()) * PXMIN + 'px;height:' + Math.max(18, (fim - ini) * PXMIN) + 'px" title="' + esc(b.motivo || "Bloqueio") + '"><span>' + esc(b.motivo || "Bloqueado") + '</span></div>';
}
function grade(colunas){ // colunas: [{titulo, sub, eventos, bloqs, data, pro}]
  const hi = HI(), hf = HF(), alt = (hf - hi) * PXMIN, agora = new Date(), minAgora = agora.getHours() * 60 + agora.getMinutes();
  let horas = ''; for(let m = Math.ceil(hi / 60) * 60; m < hf; m += 60) horas += '<div class="ag-h" style="top:' + (m - hi) * PXMIN + 'px"><b>' + CL.hhmm(m) + '</b></div>';
  return '<div class="ag-wrap"><div class="ag-cab"><div class="ag-hcol"></div>' + colunas.map(c => '<div class="ag-ct">' + c.titulo + (c.sub ? '<small>' + c.sub + '</small>' : '') + '</div>').join("") + '</div>'
    + '<div class="ag-corpo"><div class="ag-hcol" style="height:' + alt + 'px">' + horas + '</div>'
    + colunas.map(c => '<div class="ag-col' + (c.data === CL.hoje() ? ' hoje' : '') + '" style="height:' + alt + 'px" data-slot-data="' + esc(c.data) + '" data-slot-pro="' + esc(c.pro || "") + '">' + horas.replace(/<b>.*?<\/b>/g, '')
      + (c.data === CL.hoje() && minAgora > hi && minAgora < hf ? '<div class="ag-agora" style="top:' + (minAgora - hi) * PXMIN + 'px"></div>' : '')
      + (c.bloqs || []).map(b => blocoBloq(b, c.data)).join("") + lanes(c.eventos).map(s => bloco(s, c.mostrarPro)).join("") + '</div>').join("")
    + '</div></div>';
}
function semanaLista(cols){ // semana com vários profissionais: cartões por dia, em ordem de horário
  return '<div class="ag-sem">' + cols.map(c => '<div class="ag-sd' + (c.data === CL.hoje() ? ' hoje' : '') + '"><div class="ag-ct">' + c.titulo + '<small>' + c.sub + '</small></div>'
    + (c.eventos.length ? c.eventos.sort((a, b) => CL.min(a.inicio) - CL.min(b.inicio)).map(s => '<button type="button" class="ag-ev ag-card ' + CL.stCls(s.status) + (s.modalidade === "Online" ? " online" : "") + '" data-sessao="' + esc(s.id) + '"><b>' + esc(CL.hm(s.inicio) + " · " + CL.curto(nomePac(s))) + '</b><small>' + esc(CL.curto(CL.pro(s.profissional_id).nome) + (s.modalidade === "Online" ? " · online" : s.sala_id ? " · " + CL.sala(s.sala_id).nome : "")) + '</small></button>').join("") : '<div class="vazio">Livre</div>')
    + '</div>').join("") + '</div><p class="hint">Escolha um profissional nos botões acima para ver a semana dele em grade de horários.</p>';
}
const bloqsDo = (bl, data, pro) => bl.filter(b => b.data_ini <= data && b.data_fim >= data && (b.tipo === "Geral" || (b.tipo === "Profissional" && (!pro || b.profissional_id === pro))));

/* ---------- tela: agenda (todos ou só o meu) ---------- */
async function telaAgenda(el, minha){
  if(minha && !CL.euPro){ el.innerHTML = '<h1>Minha agenda</h1><div class="empty">Seu e-mail de login (' + esc(CL.eu.email) + ') não está ligado a nenhum profissional da clínica. Peça para a recepção preencher o "E-mail de login no portal" no seu cadastro em Cadastros e configurações › Profissionais.</div>'; return; }
  const ativos = CL.prosAtivos();
  const selPros = minha ? [CL.euPro.id] : (A.pros && A.pros.length ? A.pros : ativos.map(p => p.id));
  const de = A.modo === "dia" ? A.data : CL.segunda(A.data), ate = A.modo === "dia" ? A.data : CL.addDias(de, 6);
  const [evs, bl] = await Promise.all([sessoes(de, ate, minha ? [CL.euPro.id] : (A.pros && A.pros.length ? A.pros : null)), bloqueios(de, ate)]);
  const vivos = evs.filter(s => s.status !== "Desmarcado");
  const titulo = A.modo === "dia" ? CL.DIAS[CL.dt(A.data).getDay()] + ", " + CL.fd(A.data) : "Semana de " + CL.fdc(de) + " a " + CL.fdc(ate);
  let h = '<div class="topo"><h1>' + (minha ? "Minha agenda" : "Agenda da clínica") + '</h1>'
    + (CL.pode.agenda && !minha ? '<button class="btn primary" type="button" data-nova-sessao="">+ Marcar sessão</button>' : '') + '</div>'
    + '<div class="ag-barra"><div class="ag-nav"><button type="button" class="btn" data-ag-mover="-1" aria-label="Anterior">‹</button><button type="button" class="btn" data-ag-hoje>Hoje</button><button type="button" class="btn" data-ag-mover="1" aria-label="Próximo">›</button>'
    + '<input type="date" class="sel" id="ag-data" value="' + A.data + '"><b class="ag-tit">' + esc(titulo) + '</b></div>'
    + '<div class="seg"><button type="button" data-ag-modo="dia" aria-pressed="' + (A.modo === "dia") + '">Dia</button><button type="button" data-ag-modo="semana" aria-pressed="' + (A.modo === "semana") + '">Semana</button></div></div>';
  if(!minha) h += '<div class="chips ag-pros"><button type="button" class="chip" data-ag-pro="*" aria-pressed="' + !(A.pros && A.pros.length) + '">Todos os ativos</button>'
    + ativos.map(p => '<button type="button" class="chip" data-ag-pro="' + esc(p.id) + '" aria-pressed="' + !!(A.pros && A.pros.includes(p.id)) + '">' + esc(CL.curto(p.nome)) + (A.pros && A.pros.length ? '' : ' <em>' + vivos.filter(s => s.profissional_id === p.id).length + '</em>') + '</button>').join("") + '</div>';
  const cont = l => ({tot: l.length, re: l.filter(s => s.status === "Realizado").length, fs: l.filter(s => s.status === "Falta sem aviso").length, ab: l.filter(s => ["Agendado", "Confirmado"].includes(s.status)).length});
  const c = cont(vivos);
  h += '<p class="hint ag-res">' + c.tot + ' sessões · ' + c.ab + ' a acontecer ou sem registro · ' + c.re + ' realizadas' + (c.fs ? ' · ' + c.fs + ' faltas sem aviso' : '') + (evs.length - vivos.length ? ' · ' + (evs.length - vivos.length) + ' desmarcadas (não aparecem na grade)' : '') + '</p>';
  let cols;
  if(A.modo === "dia") cols = selPros.map(id => ({titulo: esc(CL.curto(CL.pro(id).nome)), data: A.data, pro: id, eventos: vivos.filter(s => s.profissional_id === id), bloqs: bloqsDo(bl, A.data, id)}));
  else { cols = []; for(let i = 0; i < 7; i++){ const d = CL.addDias(de, i); const evd = vivos.filter(s => s.data === d); if(i >= 5 && !evd.length) continue; cols.push({titulo: CL.DIAS[CL.dt(d).getDay()].slice(0, 3), sub: CL.fdc(d), data: d, pro: selPros.length === 1 ? selPros[0] : "", eventos: evd, mostrarPro: selPros.length > 1, bloqs: bloqsDo(bl, d, selPros.length === 1 ? selPros[0] : null)}); } }
  if(A.modo === "semana" && selPros.length > 1) h += semanaLista(cols);
  else h += cols.length ? grade(cols) : '<div class="empty">Nenhum profissional ativo selecionado.</div>';
  h += '<p class="hint">Clique num horário vazio para marcar' + (CL.pode.agenda ? '' : ' (só a recepção marca)') + ', ou numa sessão para ver, confirmar e registrar o que aconteceu. Para registrar várias de uma vez, use "Lista e registro em lote".</p>'
    + '<div class="leg-st">' + CL.STATUS.filter(s => s !== "Desmarcado").map(CL.chip).join("") + '<span class="chip-st online-l">online</span></div>';
  el.innerHTML = h;
}
CL.TELAS.agenda = el => telaAgenda(el, false);
CL.TELAS.minha = el => telaAgenda(el, true);

/* ---------- tela: lista do período e registro em lote ---------- */
async function telaLista(el, pend){
  const L = A.lista;
  if(!L.de){ L.de = CL.segunda(CL.hoje()); L.ate = CL.addDias(L.de, 6); }
  let evs;
  if(pend){
    evs = (await CL.tudo(() => sb.from("clin_sessoes").select(SEL).in("status", ["Agendado", "Confirmado"]).lt("data", CL.hoje()).order("data", {ascending: false}).order("inicio"))).filter(s => !L.pro || s.profissional_id === L.pro);
  } else evs = (await sessoes(L.de, L.ate, L.pro ? [L.pro] : null)).filter(s => !L.st || s.status === L.st);
  [...L.sel].forEach(id => { if(!evs.some(s => s.id === id)) L.sel.delete(id); });
  let h = '<div class="topo"><h1>' + (pend ? "Sessões sem registro" : "Lista e registro em lote") + '</h1>' + (CL.pode.agenda ? '<button class="btn primary" type="button" data-nova-sessao="">+ Marcar sessão</button>' : '') + '</div>'
    + '<p class="hint">' + (pend ? 'Sessões que já passaram e continuam como agendadas ou confirmadas: marque o que aconteceu para entrarem nas cobranças e no repasse.' : 'Marque as sessões e registre o que aconteceu em todas de uma vez.') + '</p>'
    + '<div class="bar">' + (pend ? '' : CL.campo("De", '<input type="date" class="sel" data-l="de" value="' + L.de + '">') + CL.campo("Até", '<input type="date" class="sel" data-l="ate" value="' + L.ate + '">'))
    + CL.campo("Profissional", '<select class="sel" data-l="pro">' + CL.opts(CL.cad.pros.filter(p => p.status === "Ativo" || evs.some(s => s.profissional_id === p.id)).map(p => [p.id, p.nome]), L.pro, "Todos") + '</select>')
    + (pend ? '' : CL.campo("Situação", '<select class="sel" data-l="st">' + CL.opts(CL.STATUS, L.st, "Todas") + '</select>')) + '</div>'
    + '<div class="lote"><b>' + L.sel.size + ' selecionada(s)</b>' + [["Realizado", "Realizadas"], ["Falta sem aviso", "Falta sem aviso"], ["Falta justificada", "Falta justificada"], ["Desmarcado", "Desmarcar"], ["Agendado", "Voltar para agendada"]].map(([s, n]) => '<button type="button" class="btn" data-lote="' + esc(s) + '"' + (L.sel.size ? '' : ' disabled') + '>' + esc(n) + '</button>').join("") + (L.sel.size ? '<button type="button" class="btn ghost" data-lote-limpar>Limpar seleção</button>' : '') + '</div>';
  h += CL.tabela([
    ['<input type="checkbox" data-sel-todas aria-label="Selecionar todas"' + (evs.length && evs.every(s => L.sel.has(s.id)) ? ' checked' : '') + '>', s => '<input type="checkbox" data-sel="' + esc(s.id) + '"' + (L.sel.has(s.id) ? ' checked' : '') + ' aria-label="Selecionar">'],
    ["Data", s => CL.DIAS[CL.dt(s.data).getDay()].slice(0, 3) + " " + CL.fdc(s.data) + '<br><small>' + CL.hm(s.inicio) + "–" + CL.hm(s.fim) + '</small>'],
    ["Paciente", s => '<b>' + esc(nomePac(s)) + '</b>'], ["Profissional", s => esc(CL.curto(CL.pro(s.profissional_id).nome))],
    ["Serviço", s => esc(CL.serv(s.servico_id).nome) + '<br><small>' + esc(s.modalidade || "") + (s.sala_id ? " · " + esc(CL.sala(s.sala_id).nome) : "") + '</small>'],
    ["Situação", s => CL.chip(s.status)], ["Valor", s => CL.R$(s.valor_cobrado), 1]
  ].map(c => c), evs.map(s => Object.assign({_attr: ' class="lin" data-sessao="' + esc(s.id) + '"'}, s)), pend ? "Nenhuma sessão passada sem registro." : "Nenhuma sessão no período.");
  el.innerHTML = h;
}
CL.TELAS.lista = el => telaLista(el, false);
CL.TELAS.pendencias = el => telaLista(el, true);

/* ---------- ficha da sessão ---------- */
CL.fichaSessao = async id => {
  const {data: s, error} = await sb.from("clin_sessoes").select(SEL.replace("clin_pacientes(nome,whatsapp,telefone)", "clin_pacientes(nome,whatsapp,telefone,cobranca)")).eq("id", id).maybeSingle();
  if(error || !s){ alert("Não encontrei a sessão: " + CL.erro(error)); return; }
  const meu = CL.euPro && s.profissional_id === CL.euPro.id;
  const podeSt = CL.pode.agenda || (CL.pode.minha && meu);
  let mov = [];
  if(CL.pode.agenda || CL.pode.fin || CL.pode.pacientes){ const r = await sb.from("clin_movimentacoes").select("*").eq("sessao_id", id).order("em", {ascending: false}).limit(30); mov = r.data || []; }
  const fone = s.clin_pacientes && (s.clin_pacientes.whatsapp || s.clin_pacientes.telefone);
  const lin = [["Quando", CL.DIAS[CL.dt(s.data).getDay()] + ", " + CL.fd(s.data) + " · " + CL.hm(s.inicio) + "–" + CL.hm(s.fim)], ["Profissional", CL.pro(s.profissional_id).nome], ["Serviço", CL.serv(s.servico_id).nome],
    ["Atendimento", (s.modalidade || "") + (s.sala_id ? " · " + CL.sala(s.sala_id).nome : "")], ["Situação", CL.chip(s.status), 1],
    (CL.pode.agenda || CL.pode.fin) ? ["Valor da sessão", CL.R$(s.valor_cobrado) + (s.valor_tabela !== null && s.valor_tabela !== s.valor_cobrado ? ' <small>(tabela ' + CL.R$(s.valor_tabela) + ')</small>' : '') + (s.cobrar ? '' : ' <small>· fora das cobranças (histórico importado)</small>'), 1] : null,
    fone && CL.pode.verPaciente ? ["Contato", '<a href="https://wa.me/' + CL.tel(fone) + '" target="_blank" rel="noopener">' + esc(fone) + ' (WhatsApp)</a>', 1] : null,
    s.obs ? ["Observação", s.obs] : null, s.serie_id ? ["Série", "Repete toda semana"] : null, ["Marcada por", (s.criado_por || "—") + (s.origem ? " · " + s.origem : "")]].filter(Boolean);
  let h = '<h2>' + esc(nomePac(s)) + '</h2><p class="hint" style="margin:0 0 6px">' + esc(s.id) + '</p><dl class="kv">' + lin.map(([k, v, html]) => '<dt>' + esc(k) + '</dt><dd>' + (html ? v : esc(v)) + '</dd>').join("") + '</dl>';
  if(podeSt){
    h += '<h3 class="sec2">O que aconteceu</h3><div class="st-acoes">' + [["Confirmado", "Confirmada"], ["Realizado", "Realizada"], ["Falta sem aviso", "Falta sem aviso"], ["Falta justificada", "Falta justificada"], ["Desmarcado", "Desmarcar"], ["Agendado", "Voltar para agendada"]]
      .filter(([v]) => v !== s.status).map(([v, n]) => '<button type="button" class="btn ' + CL.stCls(v) + '-b" data-st="' + esc(v) + '" data-id="' + esc(s.id) + '">' + esc(n) + '</button>').join("") + '</div>';
  }
  h += '<div class="acoes">' + (CL.pode.agenda ? '<button type="button" class="btn" data-editar-sessao="' + esc(s.id) + '">Editar ou remarcar</button><button type="button" class="btn" data-repetir="' + esc(s.id) + '">Marcar outra para o paciente</button>' : '')
    + (CL.pode.verPaciente ? '<button type="button" class="btn" data-paciente="' + esc(s.paciente_id) + '">Abrir paciente</button>' : '')
    + (CL.pode.agenda ? '<button type="button" class="btn ghost mau" data-excluir-sessao="' + esc(s.id) + '"' + (s.serie_id ? ' data-serie="' + esc(s.serie_id) + '" data-data="' + s.data + '"' : '') + '>Excluir</button>' : '')
    + '<button type="button" class="btn ghost" data-fechar>Fechar</button></div>';
  if(mov.length) h += '<h3 class="sec2">Histórico</h3><ul class="hist">' + mov.map(m => '<li><b>' + esc(m.tipo) + '</b> · ' + new Date(m.em).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit"}) + ' · ' + esc(m.usuario || "")
    + (m.antes && m.depois && (m.antes.data !== m.depois.data || m.antes.inicio !== m.depois.inicio) ? '<small>de ' + CL.fdc(m.antes.data) + ' ' + CL.hm(m.antes.inicio) + ' para ' + CL.fdc(m.depois.data) + ' ' + CL.hm(m.depois.inicio) + '</small>' : '') + '</li>').join("") + '</ul>';
  CL.abrir(h);
};

/* ---------- formulário: marcar ou editar ---------- */
CL.formSessao = async (s, preset) => {
  s = s || {}; preset = preset || {};
  const novo = !s.id;
  const pro = s.profissional_id || preset.pro || (A.pros && A.pros.length === 1 ? A.pros[0] : "");
  const servPadrao = s.servico_id || preset.serv || (CL.cad.servs.find(x => x.status === "Ativo") || {}).id || "";
  const dur = s.id ? CL.min(s.fim) - CL.min(s.inicio) : (CL.serv(servPadrao).duracao_min || (CL.pro(pro).duracao_min) || cfg().duracao || 50);
  let nomeP = s.clin_pacientes ? s.clin_pacientes.nome : (preset.pacNome || "");
  if(!nomeP && (s.paciente_id || preset.pac)){ const r = await sb.from("clin_pacientes").select("nome").eq("id", s.paciente_id || preset.pac).maybeSingle(); nomeP = r.data ? r.data.nome : ""; }
  const h = '<h2>' + (novo ? "Marcar sessão" : "Editar sessão") + '</h2><form id="f-sessao" class="form-g">'
    + CL.campo("Paciente", CL.seletorPaciente(s.paciente_id || preset.pac, nomeP), 1)
    + CL.campo("Profissional", '<select name="profissional_id" required>' + CL.opts(CL.cad.pros.filter(p => p.status === "Ativo" || p.id === pro).map(p => [p.id, p.nome]), pro, "Escolha") + '</select>')
    + CL.campo("Serviço", '<select name="servico_id" id="fs-serv">' + CL.opts(CL.cad.servs.filter(x => x.status === "Ativo" || x.id === servPadrao).map(x => [x.id, x.nome]), servPadrao) + '</select>')
    + CL.campo("Data", '<input type="date" name="data" required value="' + esc(s.data || preset.data || A.data) + '">')
    + CL.campo("Início", '<input type="time" name="inicio" required step="300" value="' + esc(CL.hm(s.inicio) || preset.hora || "") + '">')
    + CL.campo("Duração (min)", '<input type="number" name="dur" min="10" max="480" step="5" value="' + dur + '">')
    + CL.campo("Atendimento", '<select name="modalidade">' + CL.opts(["Presencial", "Online"], s.modalidade || "Presencial") + '</select>')
    + CL.campo("Sala", '<select name="sala_id">' + CL.opts(CL.cad.salas.filter(x => x.status === "Ativa" || x.id === s.sala_id).map(x => [x.id, x.nome]), s.sala_id || "", "Sem sala") + '</select>')
    + CL.campo("Valor (R$)", '<input name="valor" inputmode="decimal" placeholder="automático" value="' + (s.valor_cobrado !== null && s.valor_cobrado !== undefined ? String(s.valor_cobrado).replace(".", ",") : "") + '">')
    + (novo ? '' : CL.campo("Situação", '<select name="status">' + CL.opts(CL.STATUS, s.status) + '</select>'))
    + CL.campo("Observação para a recepção", '<input name="obs" value="' + esc(s.obs || "") + '">', 1)
    + (novo ? '<label class="chk larga"><input type="checkbox" name="repetir"> <span>Repetir toda semana até</span> <input type="date" name="ate" value="' + CL.addDias(s.data || preset.data || A.data, 7 * 12) + '"></label>' : '')
    + '<p class="hint larga">O valor em branco vem do cadastro do paciente (valor por serviço) ou do valor padrão do serviço. O portal não deixa marcar duas sessões do mesmo profissional, ou na mesma sala, no mesmo horário.</p>'
    + '<div class="acoes larga"><button class="btn primary" type="submit">' + (novo ? "Marcar sessão" : "Salvar") + '</button><button class="btn ghost" type="button" data-fechar>Cancelar</button><span class="msg" id="fs-msg"></span></div></form>';
  CL.abrir(h);
  $("fs-serv").onchange = e => { const d = CL.serv(e.target.value).duracao_min; if(d) $("f-sessao").dur.value = d; };
  $("f-sessao").onsubmit = async ev => {
    ev.preventDefault(); const f = CL.lerForm(ev.target), msg = $("fs-msg");
    if(!f.paciente_id){ msg.textContent = "Escolha o paciente na lista."; return; }
    const ini = CL.min(f.inicio), fim = CL.hhmm(ini + (Number(f.dur) || 50));
    const base = {paciente_id: f.paciente_id, profissional_id: f.profissional_id, servico_id: f.servico_id || null, inicio: f.inicio, fim, modalidade: f.modalidade, sala_id: f.sala_id || null, obs: f.obs || null};
    const v = CL.dinheiro(f.valor); if(v !== null) base.valor_cobrado = v;
    msg.textContent = "Salvando…";
    let r;
    if(novo){
      const datas = [f.data]; if(f.repetir && f.ate){ let d = CL.addDias(f.data, 7); while(d <= f.ate && datas.length < 60){ datas.push(d); d = CL.addDias(d, 7); } }
      const serie = datas.length > 1 ? "SER" + Date.now().toString(36) : null;
      const linhas = datas.map(d => Object.assign({}, base, {data: d, serie_id: serie, origem: "Portal"}));
      const falhas = [];
      if(linhas.length === 1) r = await sb.from("clin_sessoes").insert(linhas[0]);
      else { for(const l of linhas){ const x = await sb.from("clin_sessoes").insert(l); if(x.error) falhas.push(CL.fd(l.data) + ": " + x.error.message); } r = {error: falhas.length === linhas.length ? {message: falhas[0]} : null}; }
      if(r.error){ msg.textContent = r.error.message; return; }
      CL.fechar(); CL.toast(linhas.length > 1 ? (linhas.length - falhas.length) + " sessões marcadas" + (falhas.length ? "; " + falhas.length + " não (horário ocupado)" : "") : "Sessão marcada");
      if(falhas.length) alert("Não marquei estas datas:\n" + falhas.join("\n"));
    } else {
      base.data = f.data; base.status = f.status; if(v === null && s.valor_cobrado !== null && f.valor === "") base.valor_cobrado = null;
      r = await sb.from("clin_sessoes").update(base).eq("id", s.id);
      if(r.error){ msg.textContent = r.error.message; return; }
      CL.fechar(); CL.toast("Sessão salva");
    }
    CL.render();
  };
};

function loteInfo(){ const b = document.querySelector(".lote b"); if(b) b.textContent = A.lista.sel.size + " selecionada(s)"; document.querySelectorAll("[data-lote]").forEach(x => x.disabled = !A.lista.sel.size); }

/* ---------- eventos ---------- */
document.addEventListener("click", async e => {
  const t = e.target;
  const ev = t.closest(".ag-ev"); if(ev){ CL.fichaSessao(ev.dataset.sessao); return; }
  const col = t.closest(".ag-col");
  if(col && !t.closest(".ag-bloq") && CL.pode.agenda && CL.rota().r === "agenda"){
    const r = col.getBoundingClientRect(), mm = Math.floor(((e.clientY - r.top) / PXMIN + HI()) / 30) * 30;
    const hora = CL.hhmm(Math.max(HI(), Math.min(HF() - 30, mm)));
    CL.formSessao(null, {data: col.dataset.slotData, pro: col.dataset.slotPro, hora}); return;
  }
  const nv = t.closest("[data-nova-sessao]"); if(nv){ CL.formSessao(null, {pac: nv.dataset.novaSessao || "", data: A.data}); return; }
  const mv = t.closest("[data-ag-mover]"); if(mv){ A.data = CL.addDias(A.data, Number(mv.dataset.agMover) * (A.modo === "dia" ? 1 : 7)); CL.render(); return; }
  if(t.closest("[data-ag-hoje]")){ A.data = CL.hoje(); CL.render(); return; }
  const md = t.closest("[data-ag-modo]"); if(md){ A.modo = md.dataset.agModo; salvar(); CL.render(); return; }
  const ap = t.closest("[data-ag-pro]"); if(ap){ const id = ap.dataset.agPro; if(id === "*") A.pros = null; else { A.pros = A.pros || []; A.pros = A.pros.includes(id) ? A.pros.filter(x => x !== id) : A.pros.concat(id); } salvar(); CL.render(); return; }
  const stb = t.closest("[data-st]"); if(stb){
    stb.disabled = true; const {error} = await sb.rpc("clin_sessao_status", {p_id: stb.dataset.id, p_status: stb.dataset.st});
    if(error){ alert("Não consegui: " + error.message); stb.disabled = false; return; }
    CL.fechar(); CL.toast("Sessão: " + stb.dataset.st); CL.render(); return;
  }
  const ed = t.closest("[data-editar-sessao]"); if(ed){ const {data} = await sb.from("clin_sessoes").select(SEL).eq("id", ed.dataset.editarSessao).maybeSingle(); if(data) CL.formSessao(data); return; }
  const rp = t.closest("[data-repetir]"); if(rp){ const {data} = await sb.from("clin_sessoes").select(SEL).eq("id", rp.dataset.repetir).maybeSingle(); if(data) CL.formSessao(null, {pac: data.paciente_id, pacNome: nomePac(data), pro: data.profissional_id, serv: data.servico_id, data: CL.addDias(data.data, 7), hora: CL.hm(data.inicio)}); return; }
  const ex = t.closest("[data-excluir-sessao]"); if(ex){
    let serie = false;
    if(ex.dataset.serie) serie = confirm("Esta sessão faz parte de uma série semanal.\n\nOK = excluir esta e as próximas da série\nCancelar = escolher só esta");
    if(!serie && !confirm("Excluir esta sessão? Para guardar o histórico, prefira \"Desmarcar\".")) return;
    let q = sb.from("clin_sessoes").delete();
    q = serie ? q.eq("serie_id", ex.dataset.serie).gte("data", ex.dataset.data).in("status", ["Agendado", "Confirmado"]) : q.eq("id", ex.dataset.excluirSessao);
    const {error} = await q; if(error){ alert("Não consegui excluir: " + error.message); return; }
    CL.fechar(); CL.toast("Excluída"); CL.render(); return;
  }
  const sel = t.closest("[data-sel]"); if(sel){ sel.checked ? A.lista.sel.add(sel.dataset.sel) : A.lista.sel.delete(sel.dataset.sel); loteInfo(); return; }
  const st = t.closest("[data-sel-todas]"); if(st){ document.querySelectorAll("[data-sel]").forEach(x => { x.checked = st.checked; st.checked ? A.lista.sel.add(x.dataset.sel) : A.lista.sel.delete(x.dataset.sel); }); loteInfo(); return; }
  if(t.closest("[data-lote-limpar]")){ A.lista.sel.clear(); CL.render(); return; }
  const lt = t.closest("[data-lote]"); if(lt){
    const ids = [...A.lista.sel]; if(!ids.length) return; if(!confirm("Marcar " + ids.length + " sessão(ões) como \"" + lt.dataset.lote + "\"?")) return;
    lt.disabled = true; let erros = 0;
    for(const id of ids){ const {error} = await sb.rpc("clin_sessao_status", {p_id: id, p_status: lt.dataset.lote}); if(error) erros++; }
    A.lista.sel.clear(); CL.toast((ids.length - erros) + " sessão(ões) atualizada(s)" + (erros ? ", " + erros + " com erro" : "")); CL.render(); return;
  }
  const lin = t.closest("tr.lin[data-sessao]"); if(lin && !t.closest("input")){ CL.fichaSessao(lin.dataset.sessao); return; }
});
document.addEventListener("change", e => {
  if(e.target.id === "ag-data" && e.target.value){ A.data = e.target.value; CL.render(); return; }
  const l = e.target.closest("[data-l]"); if(l){ A.lista[l.dataset.l] = l.value; A.lista.sel.clear(); CL.render(); }
});
})();
