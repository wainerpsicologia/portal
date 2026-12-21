/* Clínica: agenda (dia, semana, lista e sem registro na mesma tela), minha agenda, ficha da sessão com confirmação pelo WhatsApp e formulário visual para marcar. */
(function(){
"use strict";
const CL = window.CL, sb = CL.sb, esc = CL.esc, $ = CL.$;
const A = {data: CL.hoje(), modo: "dia", pros: null, lista: {de: null, ate: null, pro: "", st: "", sel: new Set()}};
try{ const s = JSON.parse(sessionStorage.getItem("clin_agenda") || "{}"); if(s.modo) A.modo = s.modo; if(Array.isArray(s.pros)) A.pros = s.pros; }catch(_){}
const salvar = () => { try{ sessionStorage.setItem("clin_agenda", JSON.stringify({modo: A.modo, pros: A.pros})); }catch(_){} };
const PXMIN = 1.1; // altura por minuto na grade
const cfg = () => CL.cad.cfg || {};
const HI = () => CL.min(cfg().hora_ini || "07:00"), HF = () => CL.min(cfg().hora_fim || "21:00");
const SEL = "id,paciente_id,profissional_id,servico_id,data,inicio,fim,modalidade,sala_id,status,obs,valor_cobrado,valor_tabela,serie_id,cobrar,confirmacao,origem,criado_por,cobranca_status,cobranca_msg,pix_copia_cola,omie_vencimento,clin_pacientes(nome,whatsapp,telefone,responsavel,tel_responsavel)";

/* ---------- ícones (traço, 24x24) ---------- */
const ICS = {
  dia: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="M8 14h3v3H8z"/>',
  semana: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M8 14v4M12 14v4M16 14v4"/>',
  lista: '<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  alerta: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  pac: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  pro: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="12" r="2.5"/><path d="M14 10h4M14 14h4"/>',
  serv: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  hora: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  online: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-3v10l-6-3z"/>',
  presencial: '<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M2 21h20M8 7h4M8 11h4M8 15h4"/>',
  sala: '<path d="M4 21h16M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17"/><path d="M14 12h.01"/>',
  repetir: '<path d="m17 2 4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
  zap: '<path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.6A8.4 8.4 0 1 1 21 11.5z"/><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  conf: '<path d="M20 6 9 17l-5-5"/>',
  falta: '<circle cx="12" cy="12" r="9"/><path d="m15 9-6 6M9 9l6 6"/>',
  just: '<circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/>',
  desm: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M3 10h18m-11 4 4 4m0-4-4 4"/>',
  voltar: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  valor: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
  nota: '<path d="M4 4h16v12H8l-4 4z"/><path d="M8 8h8M8 12h5"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  editar: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  lixo: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
  esq: '<path d="m15 18-6-6 6-6"/>', dir: '<path d="m9 18 6-6-6-6"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  pix: '<path d="M12 3l4 4-4 4-4-4z"/><path d="M12 13l4 4-4 4-4-4z"/><path d="M3 12l4-4 4 4-4 4z"/><path d="M13 12l4-4 4 4-4 4z"/>',
  copiar: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  enviado: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>'
};
const ic = k => '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICS[k] || "") + '</svg>';
CL.ic = ic;
const ST_IC = {"Agendado": "cal", "Confirmado": "conf", "Realizado": "ok", "Falta sem aviso": "falta", "Falta justificada": "just", "Desmarcado": "desm"};

async function sessoes(de, ate, pros){
  return CL.tudo(() => { let q = sb.from("clin_sessoes").select(SEL).gte("data", de).lte("data", ate).order("data").order("inicio"); if(pros && pros.length) q = q.in("profissional_id", pros); return q; });
}
async function bloqueios(de, ate){
  const {data} = await sb.from("clin_bloqueios").select("*").lte("data_ini", ate).gte("data_fim", de); return data || [];
}
const nomePac = s => (s.clin_pacientes && s.clin_pacientes.nome) || s.paciente_id;
const primeiro = n => { const p = String(n || "").trim().split(/\s+/)[0] || ""; return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase(); };

/* ---------- confirmação pelo WhatsApp ---------- */
CL.MSG_CONFIRMACAO = "Olá, [NOME]! Tudo bem? Aqui é da Clínica Wainer.\n\nPassando para confirmar a sessão de [PACIENTE] com [PROFISSIONAL] [QUANDO], às [HORA] ([LOCAL]).\n\nVocê confirma? É só responder esta mensagem. Se precisar remarcar, é só avisar por aqui.\n\nAté lá!";
const quando = d => d === CL.hoje() ? "hoje" : d === CL.addDias(CL.hoje(), 1) ? "amanhã (" + CL.DIAS[CL.dt(d).getDay()].toLowerCase() + ", " + CL.fdc(d) + ")" : "na " + CL.DIAS[CL.dt(d).getDay()].toLowerCase() + ", " + CL.fdc(d);
const contatos = s => { // para quem dá para mandar: paciente e, se houver, o responsável
  const p = s.clin_pacientes || {}, l = [];
  const fp = p.whatsapp || p.telefone; if(fp) l.push({quem: "paciente", nome: p.nome, fone: fp});
  if(p.tel_responsavel && CL.tel(p.tel_responsavel) !== CL.tel(fp)) l.push({quem: "responsavel", nome: p.responsavel || "Responsável", fone: p.tel_responsavel});
  return l;
};
const textoConfirmacao = (s, c) => {
  const p = s.clin_pacientes || {}, resp = c && c.quem === "responsavel";
  const local = s.modalidade === "Online" ? "online" : "presencial" + (s.sala_id ? ", " + CL.sala(s.sala_id).nome : "");
  let t = (cfg().msg_confirmacao || CL.MSG_CONFIRMACAO)
    .replace(/\[NOME\]/g, primeiro(resp ? c.nome : p.nome)).replace(/\[PACIENTE\]/g, resp ? primeiro(p.nome) : "você")
    .replace(/\[PROFISSIONAL\]/g, CL.curto(CL.pro(s.profissional_id).nome)).replace(/\[QUANDO\]/g, quando(s.data))
    .replace(/\[HORA\]/g, CL.hm(s.inicio)).replace(/\[LOCAL\]/g, local);
  if(!resp) t = t.replace("a sessão de você", "sua sessão"); // texto padrão, quando quem recebe é o próprio paciente
  return t;
};
/* cobrança Pix (Omie.CASH): a automação cria a conta a receber e o Pix quando a sessão fica Realizada */
const COB_DESDE = "2026-12-01";
const textoPix = (s, c) => {
  const p = s.clin_pacientes || {}, resp = c && c.quem === "responsavel";
  return "Olá, " + primeiro(resp ? c.nome : p.nome) + "! Segue o Pix da sessão de " + (resp ? primeiro(p.nome) + " " : "") + "do dia " + CL.fd(s.data) + " com " + CL.curto(CL.pro(s.profissional_id).nome)
    + ", no valor de " + CL.R$(s.valor_cobrado) + (s.omie_vencimento ? ", com vencimento em " + CL.fd(s.omie_vencimento) : "") + ".\n\nPix copia e cola:\n" + s.pix_copia_cola + "\n\nQualquer dúvida, é só responder esta mensagem.";
};
function blocoCobranca(s){
  if(!(CL.pode.agenda || CL.pode.fin) || s.status !== "Realizado" || !s.cobrar || !(Number(s.valor_cobrado) > 0) || s.data < COB_DESDE) return "";
  let h = '<section class="ses-cob"><h3>' + ic("pix") + 'Cobrança Pix</h3>';
  if(s.pix_copia_cola){
    const cs = contatos(s);
    h += '<p class="ses-ok">' + ic("ok") + 'Pix gerado no Omie · ' + esc(CL.R$(s.valor_cobrado)) + (s.omie_vencimento ? ' · vence em ' + esc(CL.fd(s.omie_vencimento)) : '') + '</p>'
      + '<label class="ses-msg"><small>Pix copia e cola</small><textarea id="pix-cc" rows="3" readonly>' + esc(s.pix_copia_cola) + '</textarea></label>'
      + '<div class="ses-zap-b"><button type="button" class="btn btn-ic" data-pix-copiar>' + ic("copiar") + 'Copiar o Pix</button>'
      + cs.map((c, i) => '<button type="button" class="btn btn-ic btn-zap" data-pix-zap="' + i + '">' + ic("zap") + (c.quem === "responsavel" ? "Mandar ao responsável" : "Mandar ao paciente") + '<small>' + esc(primeiro(c.nome) + " · " + c.fone) + '</small></button>').join("") + '</div>';
  } else if(s.cobranca_status === "erro"){
    h += '<p class="ses-erro">' + ic("alerta") + esc(s.cobranca_msg || "O Omie não gerou a cobrança.") + '</p><div class="ses-zap-b">'
      + '<button type="button" class="btn btn-ic" data-paciente="' + esc(s.paciente_id) + '">' + ic("pac") + 'Abrir o cadastro</button>'
      + '<button type="button" class="btn btn-ic" data-cob-denovo="' + esc(s.id) + '">' + ic("repetir") + 'Tentar de novo</button></div>';
  } else h += '<p class="ses-pedido">' + ic("hora") + 'Gerando a conta a receber e o Pix no Omie. Leva até 5 minutos depois de marcar como realizada.</p>';
  return h + '</section>';
}
const linkWa = (fone, texto) => "https://wa.me/" + CL.tel(fone) + "?text=" + encodeURIComponent(texto);
const pedidoEnviado = s => /^Pedido enviado/i.test(s.confirmacao || "");
async function registrarPedido(id){
  const quem = (CL.eu && (CL.eu.nome || CL.eu.email)) || "";
  const agora = new Date().toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"});
  await sb.from("clin_sessoes").update({confirmacao: "Pedido enviado pelo WhatsApp em " + agora + (quem ? " por " + CL.curto(quem) : "")}).eq("id", id);
}
const podeConfirmar = s => ["Agendado", "Confirmado"].includes(s.status) && s.data >= CL.hoje();

/* ---------- seletor de visualização (fica na própria agenda) ---------- */
async function barraVisoes(atual, minha){
  let pend = 0;
  if(!minha){ const r = await sb.from("clin_sessoes").select("id", {count: "exact", head: true}).in("status", ["Agendado", "Confirmado"]).lt("data", CL.hoje()); pend = r.count || 0; }
  const v = [["dia", "Dia", "dia"], ["semana", "Semana", "semana"]].concat(minha ? [] : [["lista", "Lista e lote", "lista"], ["pendencias", "Sem registro", "alerta"]]);
  return '<div class="ag-visoes" role="tablist">' + v.map(([k, n, i]) => '<button type="button" role="tab" data-ag-visao="' + k + '" aria-selected="' + (k === atual) + '">' + ic(i) + '<span>' + n + '</span>'
    + (k === "pendencias" && pend ? '<em class="ag-badge">' + pend + '</em>' : '') + '</button>').join("") + '</div>';
}

/* ---------- grade ---------- */
function lanes(evs){ // coloca sessões que se cruzam lado a lado
  evs.sort((a, b) => CL.min(a.inicio) - CL.min(b.inicio));
  const fins = []; evs.forEach(e => { let i = fins.findIndex(f => f <= CL.min(e.inicio)); if(i < 0){ i = fins.length; fins.push(0); } fins[i] = CL.min(e.fim); e._lane = i; });
  evs.forEach(e => e._lanes = fins.length);
  return evs;
}
const marcas = s => (s.modalidade === "Online" ? ic("online") : "") + (s.serie_id ? ic("repetir") : "");
const ST_VIS = s => s.status === "Agendado" ? (pedidoEnviado(s) ? ["enviado", "st-pe", "Confirmação pedida pelo WhatsApp"] : ["hora", "st-ag", "Agendada, ainda sem confirmação"])
  : ({"Confirmado": ["conf", "st-co", "Confirmada"], "Realizado": ["ok", "st-re", "Realizada"], "Falta sem aviso": ["falta", "st-fs", "Falta sem aviso"], "Falta justificada": ["just", "st-fj", "Falta justificada"], "Desmarcado": ["desm", "st-de", "Desmarcada"]}[s.status] || ["hora", "st-ag", s.status]);
const stIcone = s => { const [i, cls, t] = ST_VIS(s); return '<span class="ag-st ' + cls + '" title="' + esc(t) + '" aria-label="' + esc(t) + '">' + ic(i) + '</span>'; };
function bloco(s, mostrarPro){
  const top = (CL.min(s.inicio) - HI()) * PXMIN, h = Math.max(22, (CL.min(s.fim) - CL.min(s.inicio)) * PXMIN - 2);
  const w = 100 / (s._lanes || 1), l = (s._lane || 0) * w;
  return '<button type="button" class="ag-ev ' + CL.stCls(s.status) + (s.modalidade === "Online" ? " online" : "") + '" data-sessao="' + esc(s.id) + '" style="top:' + top + 'px;height:' + h + 'px;left:calc(' + l + '% + 2px);width:calc(' + w + '% - 4px)" title="' + esc(CL.hm(s.inicio) + "–" + CL.hm(s.fim) + " · " + nomePac(s) + " · " + s.status + (s.confirmacao ? " · " + s.confirmacao : "")) + '">'
    + stIcone(s) + '<b><span class="ag-ics">' + marcas(s) + '</span>' + esc(CL.curto(nomePac(s))) + '</b><small>' + esc(CL.hm(s.inicio) + (mostrarPro ? " · " + CL.curto(CL.pro(s.profissional_id).nome) : "") + (s.modalidade === "Online" ? " · online" : s.sala_id ? " · " + CL.sala(s.sala_id).nome : "")) + '</small></button>';
}
function blocoBloq(b){
  const ini = b.dia_inteiro || !b.inicio ? HI() : Math.max(HI(), CL.min(b.inicio)), fim = b.dia_inteiro || !b.fim ? HF() : Math.min(HF(), CL.min(b.fim));
  return '<div class="ag-bloq" style="top:' + (ini - HI()) * PXMIN + 'px;height:' + Math.max(18, (fim - ini) * PXMIN) + 'px" title="' + esc(b.motivo || "Bloqueio") + '"><span>' + esc(b.motivo || "Bloqueado") + '</span></div>';
}
const dataLocal = ts => CL.iso(new Date(ts));
const minLocal = ts => { const d = new Date(ts); return d.getHours() * 60 + d.getMinutes(); };
function blocoGoogle(g, data){ // compromisso do Google Agenda do psicólogo: título só para ele
  let ini = g.dia_inteiro || dataLocal(g.inicio) < data ? HI() : Math.max(HI(), minLocal(g.inicio));
  let fim = g.dia_inteiro || dataLocal(g.fim) > data ? HF() : Math.min(HF(), minLocal(g.fim));
  if(fim <= ini) return "";
  const t = g.titulo ? g.titulo : "Ocupado no Google";
  return '<div class="ag-goo" style="top:' + (ini - HI()) * PXMIN + 'px;height:' + Math.max(18, (fim - ini) * PXMIN - 2) + 'px" title="' + esc(t + " · Google Agenda") + '"><span>' + esc(t) + '</span></div>';
}
function grade(colunas){ // colunas: [{titulo, sub, eventos, bloqs, data, pro}]
  const hi = HI(), hf = HF(), alt = (hf - hi) * PXMIN, agora = new Date(), minAgora = agora.getHours() * 60 + agora.getMinutes();
  let horas = ''; for(let m = Math.ceil(hi / 60) * 60; m < hf; m += 60) horas += '<div class="ag-h" style="top:' + (m - hi) * PXMIN + 'px"><b>' + CL.hhmm(m) + '</b></div>';
  return '<div class="ag-wrap"><div class="ag-cab"><div class="ag-hcol"></div>' + colunas.map(c => '<div class="ag-ct">' + (c.proLink ? '<button type="button" class="ag-ct-b" data-pro-ficha="' + esc(c.pro) + '" data-aba="horarios" title="Perfil e horários">' + c.titulo + '</button>' : c.titulo) + (c.sub ? '<small>' + c.sub + '</small>' : '') + '</div>').join("") + '</div>'
    + '<div class="ag-corpo"><div class="ag-hcol" style="height:' + alt + 'px">' + horas + '</div>'
    + colunas.map(c => '<div class="ag-col' + (c.data === CL.hoje() ? ' hoje' : '') + (c.temDisp ? ' com-disp' : '') + '" style="height:' + alt + 'px" data-slot-data="' + esc(c.data) + '" data-slot-pro="' + esc(c.pro || "") + '">' + horas.replace(/<b>.*?<\/b>/g, '')
      + (c.data === CL.hoje() && minAgora > hi && minAgora < hf ? '<div class="ag-agora" style="top:' + (minAgora - hi) * PXMIN + 'px"></div>' : '')
      + (c.disp || []).map(([a, b]) => '<div class="ag-disp" style="top:' + (Math.max(a, hi) - hi) * PXMIN + 'px;height:' + (Math.min(b, hf) - Math.max(a, hi)) * PXMIN + 'px"></div>').join("")
      + (c.bloqs || []).map(blocoBloq).join("") + (c.goo || []).map(g => blocoGoogle(g, c.data)).join("") + lanes(c.eventos).map(s => bloco(s, c.mostrarPro)).join("") + '</div>').join("")
    + '</div></div>';
}
function semanaLista(cols){ // semana com vários profissionais: cartões por dia, em ordem de horário
  return '<div class="ag-sem">' + cols.map(c => '<div class="ag-sd' + (c.data === CL.hoje() ? ' hoje' : '') + '"><div class="ag-ct">' + c.titulo + '<small>' + c.sub + '</small></div>'
    + (c.eventos.length ? c.eventos.sort((a, b) => CL.min(a.inicio) - CL.min(b.inicio)).map(s => '<button type="button" class="ag-ev ag-card ' + CL.stCls(s.status) + (s.modalidade === "Online" ? " online" : "") + '" data-sessao="' + esc(s.id) + '">' + stIcone(s) + '<b><span class="ag-ics">' + marcas(s) + '</span>' + esc(CL.hm(s.inicio) + " · " + CL.curto(nomePac(s))) + '</b><small>' + esc(CL.curto(CL.pro(s.profissional_id).nome) + (s.modalidade === "Online" ? " · online" : s.sala_id ? " · " + CL.sala(s.sala_id).nome : "")) + '</small></button>').join("") : '<div class="vazio">Livre</div>')
    + '</div>').join("") + '</div><p class="hint">Escolha um profissional nos botões acima para ver a semana dele em grade de horários.</p>';
}
const bloqsDo = (bl, data, pro) => bl.filter(b => b.data_ini <= data && b.data_fim >= data && (b.tipo === "Geral" || (b.tipo === "Profissional" && (!pro || b.profissional_id === pro))));
const legenda = () => '<div class="leg-st">' + [["hora", "st-ag", "Agendada"], ["enviado", "st-pe", "Confirmação pedida"], ["conf", "st-co", "Confirmada"], ["ok", "st-re", "Realizada"], ["falta", "st-fs", "Falta sem aviso"], ["just", "st-fj", "Falta justificada"]]
    .map(([i, c, t]) => '<span class="leg-i"><span class="ag-st ' + c + '">' + ic(i) + '</span>' + t + '</span>').join("")
  + '<span class="leg-i">' + ic("online") + 'online</span><span class="leg-i">' + ic("repetir") + 'repete toda semana</span><span class="leg-i"><span class="leg-disp"></span>horário de atendimento</span><span class="leg-i"><span class="leg-bloq"></span>fechado</span><span class="leg-i"><span class="leg-goo"></span>ocupado no Google</span></div>';

/* ---------- quem aparece na "Minha agenda" ----------
   (quem escolhe o psicólogo e o "Ver como" é a área Minha agenda, em consultorio.js) */
const euMinha = () => (CL.euMinha ? CL.euMinha() : CL.euPro);

/* novos pacientes: o que o psicólogo marcou na área dele */
const prefsDe = id => (CL.cad.prefs || []).find(x => x.profissional_id === id) || null;
const vagaFechada = id => { const f = prefsDe(id); return f && (f.aceita_novos !== "Sim" || (f.agenda_aberta_ate && f.agenda_aberta_ate < CL.hoje())); };
const vagaIc = id => vagaFechada(id) ? '<span class="vaga-x" aria-hidden="true">' + (prefsDe(id).aceita_novos === "Lista de espera" ? "⏳" : "🔒") + '</span>' : '';
const vagaTit = id => { const f = prefsDe(id); if(!f) return ''; const l = [f.aceita_novos === "Sim" ? "Aceitando novos pacientes" : f.aceita_novos === "Não" ? "Não está aceitando novos pacientes" : "Novos só pela lista de espera", f.vagas_semana ? f.vagas_semana + " vaga(s) por semana" : "", f.agenda_aberta_ate ? "agenda aberta até " + CL.fd(f.agenda_aberta_ate) : "", f.publico || "", f.obs_novos || ""].filter(Boolean); return ' title="' + esc(l.join(" · ")) + '"'; };
CL.vagaTexto = id => { const f = prefsDe(id); if(!f) return ""; return f.aceita_novos === "Sim" ? (f.agenda_aberta_ate && f.agenda_aberta_ate < CL.hoje() ? "agenda fechada desde " + CL.fd(f.agenda_aberta_ate) : "") : f.aceita_novos === "Não" ? "não está aceitando novos pacientes" : "novos só pela lista de espera"; };

/* ---------- tela: agenda (todos ou só o meu) ---------- */
async function telaAgenda(el, minha){
  const eu = minha ? euMinha() : null;
  if(minha && !eu){ el.innerHTML = '<h1>Minha agenda</h1><div class="empty">Seu e-mail de login (' + esc(CL.eu.email) + ') não está ligado a nenhum profissional da clínica. Peça para a recepção preencher o "E-mail de login no CORA Wainer" no seu cadastro em Cadastros e configurações › Profissionais.</div>'; return; }
  const ativos = CL.prosAtivos();
  const selPros = minha ? [eu.id] : (A.pros && A.pros.length ? A.pros : ativos.map(p => p.id));
  const de = A.modo === "dia" ? A.data : CL.segunda(A.data), ate = A.modo === "dia" ? A.data : CL.addDias(de, 6);
  const [evs, bl, visoes, dispR] = await Promise.all([sessoes(de, ate, minha ? [eu.id] : (A.pros && A.pros.length ? A.pros : null)), bloqueios(de, ate), barraVisoes(A.modo, minha),
    sb.from("clin_disponibilidade").select("profissional_id,dia_semana,inicio,fim").eq("ativa", true).in("profissional_id", selPros)]);
  const disp = dispR.data || [];
  let goo = []; try{ const g = await sb.rpc("clin_google_ocupado", {p_de: de, p_ate: ate, p_pros: selPros}); goo = g.data || []; }catch(_){}
  const gooDo = (data, pro) => goo.filter(x => (!pro || x.profissional_id === pro) && dataLocal(x.inicio) <= data && dataLocal(x.fim) >= data);
  const dispDo = (pro, data) => pro ? disp.filter(x => x.profissional_id === pro && Number(x.dia_semana) === CL.dt(data).getDay()).map(x => [CL.min(x.inicio), CL.min(x.fim)]) : [];
  const vivos = evs.filter(s => s.status !== "Desmarcado");
  const titulo = A.modo === "dia" ? CL.DIAS[CL.dt(A.data).getDay()] + ", " + CL.fd(A.data) : "Semana de " + CL.fdc(de) + " a " + CL.fdc(ate);
  // barra única: Dia/Semana · ‹ Hoje › · data (toque abre o calendário) · ações à direita
  const acoes = minha
    ? (CL.pode.agenda ? '<button class="btn primary btn-ic" type="button" data-nova-sessao="" data-pro="' + esc(eu.id) + '">' + ic("mais") + '<span>Marcar sessão</span></button>' : '') + '<button class="btn btn-ic" type="button" data-pro-ficha="' + esc(eu.id) + '" data-aba="horarios" title="Dias e horas em que você atende">' + ic("hora") + '<span>Meus horários</span></button><button class="btn btn-ic" type="button" data-fechar-horario="' + esc(eu.id) + '" title="Folga, almoço ou compromisso">' + ic("desm") + '<span>Fechar horário</span></button><button class="btn btn-ic ghost" type="button" data-pro-ficha="' + esc(eu.id) + '" title="Meu perfil">' + ic("pro") + '<span>Perfil</span></button>'
    : (CL.pode.agenda ? '<button class="btn primary btn-ic" type="button" data-nova-sessao="">' + ic("mais") + '<span>Marcar sessão</span></button>' : '');
  let h = (minha ? '' : '<h1 class="ag-h1">Agenda da clínica</h1>')
    + '<div class="ag-tb">' + visoes
    + '<div class="ag-nav"><button type="button" class="btn btn-ic" data-ag-mover="-1" aria-label="Anterior">' + ic("esq") + '</button><button type="button" class="btn" data-ag-hoje>Hoje</button><button type="button" class="btn btn-ic" data-ag-mover="1" aria-label="Próximo">' + ic("dir") + '</button>'
    + '<label class="ag-data" title="Escolher a data" onclick="var i=this.querySelector(\'input\');try{i.showPicker()}catch(e){}"><b class="ag-tit">' + esc(titulo) + '</b>' + ic("cal") + '<input type="date" id="ag-data" value="' + A.data + '" aria-label="Escolher a data"></label></div>'
    + (acoes ? '<div class="ag-acoes">' + acoes + '</div>' : '') + '</div>';
  if(!minha) h += '<div class="chips ag-pros"><button type="button" class="chip" data-ag-pro="*" aria-pressed="' + !(A.pros && A.pros.length) + '">Todos os ativos</button>'
    + ativos.map(p => '<button type="button" class="chip" data-ag-pro="' + esc(p.id) + '" aria-pressed="' + !!(A.pros && A.pros.includes(p.id)) + '"' + vagaTit(p.id) + '>' + vagaIc(p.id) + esc(CL.curto(p.nome)) + (A.pros && A.pros.length ? '' : ' <em>' + vivos.filter(s => s.profissional_id === p.id).length + '</em>') + '</button>').join("") + '</div>';
  const n = st => vivos.filter(s => st.includes(s.status)).length;
  const aConf = vivos.filter(s => s.status === "Agendado" && s.data >= CL.hoje()).length;
  // resumo numa linha só de texto; mostra só o que tem (sessões sempre)
  const rs = [[vivos.length, vivos.length === 1 ? "sessão" : "sessões", true], [n(["Confirmado"]), "confirmadas"], [aConf, "a confirmar"], [n(["Realizado"]), "realizadas"], [n(["Falta sem aviso"]), "faltas sem aviso"], [evs.length - vivos.length, "desmarcadas"]].filter(x => x[2] || x[0]);
  h += '<p class="ag-resumo2">' + rs.map(([v, t]) => '<b>' + v + '</b> ' + t).join('<span>·</span>') + '</p>';
  let cols;
  if(A.modo === "dia") cols = selPros.map(id => ({titulo: esc(CL.curto(CL.pro(id).nome)), data: A.data, pro: id, proLink: true, eventos: vivos.filter(s => s.profissional_id === id), bloqs: bloqsDo(bl, A.data, id), goo: gooDo(A.data, id), disp: dispDo(id, A.data), temDisp: disp.some(x => x.profissional_id === id)}));
  else { cols = []; const um = selPros.length === 1 ? selPros[0] : ""; for(let i = 0; i < 7; i++){ const d = CL.addDias(de, i); const evd = vivos.filter(s => s.data === d); if(i >= 5 && !evd.length && !dispDo(um, d).length) continue; cols.push({titulo: CL.DIAS[CL.dt(d).getDay()].slice(0, 3), sub: CL.fdc(d), data: d, pro: um, eventos: evd, mostrarPro: selPros.length > 1, bloqs: bloqsDo(bl, d, um || null), goo: um ? gooDo(d, um) : [], disp: dispDo(um, d), temDisp: !!um && disp.some(x => x.profissional_id === um)}); } }
  if(A.modo === "semana" && selPros.length > 1) h += semanaLista(cols);
  else h += cols.length ? grade(cols) : '<div class="empty">Nenhum profissional ativo selecionado.</div>';
  h += '<p class="hint">' + (minha ? (CL.pode.agenda ? 'Clique num horário vazio para marcar uma sessão (ou fechar o horário, pelo mesmo formulário)' : 'Clique num horário vazio para fechá-lo (folga, almoço, compromisso)') + ' ou numa sessão para ver os detalhes. Em "Meus horários" você marca os dias e horas em que atende.'
    : 'Clique num horário vazio para marcar' + (CL.pode.agenda ? '' : ' (só a recepção marca)') + ', numa sessão para ver e pedir a confirmação pelo WhatsApp, ou no nome do profissional para ver o perfil e os horários dele.') + '</p>' + legenda();
  el.innerHTML = h;
}
CL.TELAS.agenda = el => telaAgenda(el, false);
CL.telaAgenda = telaAgenda; // a "Minha agenda" (consultorio.js) usa a mesma grade

/* ---------- tela: lista do período e registro em lote ---------- */
async function telaLista(el, pend){
  const L = A.lista;
  if(!L.de){ L.de = CL.segunda(CL.hoje()); L.ate = CL.addDias(L.de, 6); }
  let evs;
  if(pend){
    evs = (await CL.tudo(() => sb.from("clin_sessoes").select(SEL).in("status", ["Agendado", "Confirmado"]).lt("data", CL.hoje()).order("data", {ascending: false}).order("inicio"))).filter(s => !L.pro || s.profissional_id === L.pro);
  } else evs = (await sessoes(L.de, L.ate, L.pro ? [L.pro] : null)).filter(s => !L.st || s.status === L.st);
  [...L.sel].forEach(id => { if(!evs.some(s => s.id === id)) L.sel.delete(id); });
  CL._listaSess = evs;
  let h = '<div class="topo"><h1>Agenda da clínica</h1>' + (CL.pode.agenda ? '<button class="btn primary btn-ic" type="button" data-nova-sessao="">' + ic("mais") + 'Marcar sessão</button>' : '') + '</div>'
    + await barraVisoes(pend ? "pendencias" : "lista", false)
    + '<p class="hint">' + (pend ? 'Sessões que já passaram e continuam como agendadas ou confirmadas: marque o que aconteceu para entrarem nas cobranças e no repasse.' : 'Marque as sessões e registre o que aconteceu em todas de uma vez. Na coluna Confirmação, o botão do WhatsApp abre a mensagem pronta para o paciente.') + '</p>'
    + '<div class="bar">' + (pend ? '' : CL.campo("De", '<input type="date" class="sel" data-l="de" value="' + L.de + '">') + CL.campo("Até", '<input type="date" class="sel" data-l="ate" value="' + L.ate + '">'))
    + CL.campo("Profissional", '<select class="sel" data-l="pro">' + CL.opts(CL.cad.pros.filter(p => p.status === "Ativo" || evs.some(s => s.profissional_id === p.id)).map(p => [p.id, p.nome]), L.pro, "Todos") + '</select>')
    + (pend ? '' : CL.campo("Situação", '<select class="sel" data-l="st">' + CL.opts(CL.STATUS, L.st, "Todas") + '</select>')) + '</div>'
    + '<div class="lote"><b>' + L.sel.size + ' selecionada(s)</b>' + [["Realizado", "Realizadas", "ok"], ["Falta sem aviso", "Falta sem aviso", "falta"], ["Falta justificada", "Falta justificada", "just"], ["Desmarcado", "Desmarcar", "desm"], ["Agendado", "Voltar para agendada", "voltar"]].map(([s, n, i]) => '<button type="button" class="btn btn-ic ' + CL.stCls(s) + '-b" data-lote="' + esc(s) + '"' + (L.sel.size ? '' : ' disabled') + '>' + ic(i) + esc(n) + '</button>').join("") + (L.sel.size ? '<button type="button" class="btn ghost" data-lote-limpar>Limpar seleção</button>' : '') + '</div>';
  const confCol = s => {
    if(s.status === "Confirmado") return '<span class="ok-t">' + ic("conf") + ' confirmada</span>';
    if(!podeConfirmar(s)) return '';
    const c = contatos(s)[0]; if(!c) return '<small class="suave">sem telefone</small>';
    return '<a class="btn small btn-zap" href="' + esc(linkWa(c.fone, textoConfirmacao(s, c))) + '" target="_blank" rel="noopener" data-wa-sessao="' + esc(s.id) + '" title="Abrir a mensagem de confirmação no WhatsApp">' + ic("zap") + (pedidoEnviado(s) ? "Reenviar" : "Pedir") + '</a>'
      + (pedidoEnviado(s) ? '<br><small class="suave">' + esc(s.confirmacao.replace("Pedido enviado pelo WhatsApp em ", "pedida ")) + '</small>' : '');
  };
  h += CL.tabela([
    ['<input type="checkbox" data-sel-todas aria-label="Selecionar todas"' + (evs.length && evs.every(s => L.sel.has(s.id)) ? ' checked' : '') + '>', s => '<input type="checkbox" data-sel="' + esc(s.id) + '"' + (L.sel.has(s.id) ? ' checked' : '') + ' aria-label="Selecionar">'],
    ["Data", s => CL.DIAS[CL.dt(s.data).getDay()].slice(0, 3) + " " + CL.fdc(s.data) + '<br><small>' + CL.hm(s.inicio) + "–" + CL.hm(s.fim) + '</small>'],
    ["Paciente", s => '<b>' + esc(nomePac(s)) + '</b>'], ["Profissional", s => esc(CL.curto(CL.pro(s.profissional_id).nome))],
    ["Serviço", s => esc(CL.serv(s.servico_id).nome) + '<br><small>' + (s.modalidade === "Online" ? ic("online") + " online" : esc(s.modalidade || "") + (s.sala_id ? " · " + esc(CL.sala(s.sala_id).nome) : "")) + '</small>'],
    ["Situação", s => CL.chip(s.status)], pend ? null : ["Confirmação", confCol], ["Valor", s => CL.R$(s.valor_cobrado), 1]
  ].filter(Boolean), evs.map(s => Object.assign({_attr: ' class="lin" data-sessao="' + esc(s.id) + '"'}, s)), pend ? "Nenhuma sessão passada sem registro." : "Nenhuma sessão no período.");
  el.innerHTML = h;
}
CL.TELAS.lista = el => telaLista(el, false);
CL.TELAS.pendencias = el => telaLista(el, true);

/* ---------- ficha da sessão ---------- */
CL.fichaSessao = async id => {
  const {data: s, error} = await sb.from("clin_sessoes").select(SEL).eq("id", id).maybeSingle();
  if(error || !s){ alert("Não encontrei a sessão: " + CL.erro(error)); return; }
  CL._sessao = s;
  const meu = (CL.euPro && s.profissional_id === CL.euPro.id) || (CL.rota().r === "minha" && euMinha() && euMinha().id === s.profissional_id);
  const podeSt = CL.pode.agenda || (CL.pode.minha && meu);
  let mov = [];
  if(CL.pode.agenda || CL.pode.fin || CL.pode.pacientes){ const r = await sb.from("clin_movimentacoes").select("*").eq("sessao_id", id).order("em", {ascending: false}).limit(30); mov = r.data || []; }
  const linha = (i, k, v) => '<div class="ses-l">' + ic(i) + '<div><small>' + esc(k) + '</small><span>' + v + '</span></div></div>';
  let h = '<div class="ses-cab"><div class="ses-data"><b>' + CL.dt(s.data).getDate() + '</b><small>' + CL.MESES[CL.dt(s.data).getMonth()].slice(0, 3) + '</small></div>'
    + '<div><h2>' + esc(nomePac(s)) + '</h2><div class="pac-tags"><span class="chip-st ' + CL.stCls(s.status) + '">' + ic(ST_IC[s.status]) + esc(s.status) + '</span><span class="pac-id">' + esc(s.id) + '</span></div></div></div>'
    + '<div class="ses-grid">'
    + linha("hora", "Quando", esc(CL.DIAS[CL.dt(s.data).getDay()] + ", " + CL.fd(s.data) + " · " + CL.hm(s.inicio) + "–" + CL.hm(s.fim)))
    + linha("pro", "Profissional", esc(CL.pro(s.profissional_id).nome))
    + linha("serv", "Serviço", esc(CL.serv(s.servico_id).nome))
    + linha(s.modalidade === "Online" ? "online" : "presencial", "Atendimento", esc((s.modalidade || "") + (s.sala_id ? " · " + CL.sala(s.sala_id).nome : "")))
    + ((CL.pode.agenda || CL.pode.fin) ? linha("valor", "Valor", CL.R$(s.valor_cobrado) + (s.valor_tabela !== null && s.valor_tabela !== s.valor_cobrado ? ' <small>(tabela ' + CL.R$(s.valor_tabela) + ')</small>' : '') + (s.cobrar ? '' : ' <small>· fora das cobranças</small>')) : '')
    + (s.serie_id ? linha("repetir", "Série", "Repete toda semana") : '')
    + (s.obs ? linha("nota", "Observação", esc(s.obs)) : '')
    + '</div>';

  // confirmação pelo WhatsApp
  if(podeConfirmar(s) && CL.pode.verPaciente){
    const cs = contatos(s);
    h += '<section class="ses-zap"><h3>' + ic("zap") + 'Confirmação pelo WhatsApp</h3>';
    if(s.status === "Confirmado") h += '<p class="ses-ok">' + ic("conf") + 'Paciente já confirmou.</p>';
    else if(pedidoEnviado(s)) h += '<p class="ses-pedido">' + ic("enviado") + esc(s.confirmacao) + '. Quando o paciente responder, marque como confirmada.</p>';
    if(!cs.length) h += '<p class="hint">O paciente não tem WhatsApp nem telefone no cadastro. <button type="button" class="lnk" data-paciente="' + esc(s.paciente_id) + '">Abrir o cadastro</button></p>';
    else {
      h += '<label class="ses-msg"><small>Mensagem (dá para ajustar antes de abrir o WhatsApp)</small><textarea id="zap-txt" rows="7">' + esc(textoConfirmacao(s, cs[0])) + '</textarea></label><div class="ses-zap-b">'
        + cs.map((c, i) => '<button type="button" class="btn btn-ic btn-zap" data-zap-enviar="' + i + '">' + ic("zap") + (c.quem === "responsavel" ? "Enviar ao responsável" : "Enviar ao paciente") + '<small>' + esc(primeiro(c.nome) + " · " + c.fone) + '</small></button>').join("")
        + (s.status !== "Confirmado" && podeSt ? '<button type="button" class="btn btn-ic st-co-b" data-st="Confirmado" data-id="' + esc(s.id) + '">' + ic("conf") + 'Paciente confirmou</button>' : '') + '</div>';
    }
    h += '</section>';
  }

  h += blocoCobranca(s);

  if(podeSt){
    h += '<h3 class="sec2">O que aconteceu</h3><div class="st-acoes">' + [["Confirmado", "Confirmada"], ["Realizado", "Realizada"], ["Falta sem aviso", "Falta sem aviso"], ["Falta justificada", "Falta justificada"], ["Desmarcado", "Desmarcar"], ["Agendado", "Voltar para agendada"]]
      .filter(([v]) => v !== s.status).map(([v, n]) => '<button type="button" class="btn btn-st ' + CL.stCls(v) + '-b" data-st="' + esc(v) + '" data-id="' + esc(s.id) + '">' + ic(v === "Agendado" ? "voltar" : ST_IC[v]) + '<span>' + esc(n) + '</span></button>').join("") + '</div>';
  }
  h += '<div class="acoes">' + (CL.pode.agenda ? '<button type="button" class="btn btn-ic" data-editar-sessao="' + esc(s.id) + '">' + ic("editar") + 'Editar ou remarcar</button><button type="button" class="btn btn-ic" data-repetir="' + esc(s.id) + '">' + ic("mais") + 'Marcar outra</button>' : '')
    + (CL.pode.verPaciente ? '<button type="button" class="btn btn-ic" data-paciente="' + esc(s.paciente_id) + '">' + ic("pac") + 'Abrir paciente</button>' : '')
    + (CL.pode.agenda ? '<button type="button" class="btn btn-ic ghost mau" data-excluir-sessao="' + esc(s.id) + '"' + (s.serie_id ? ' data-serie="' + esc(s.serie_id) + '" data-data="' + s.data + '"' : '') + '>' + ic("lixo") + 'Excluir</button>' : '')
    + '</div>';
  if(mov.length) h += '<h3 class="sec2">Histórico</h3><ul class="hist">' + mov.map(m => '<li><b>' + esc(m.tipo) + '</b> · ' + new Date(m.em).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit"}) + ' · ' + esc(m.usuario || "")
    + (m.antes && m.depois && (m.antes.data !== m.depois.data || m.antes.inicio !== m.depois.inicio) ? '<small>de ' + CL.fdc(m.antes.data) + ' ' + CL.hm(m.antes.inicio) + ' para ' + CL.fdc(m.depois.data) + ' ' + CL.hm(m.depois.inicio) + '</small>' : '') + '</li>').join("") + '</ul>';
  CL.abrir(h);
};

/* ---------- formulário visual: marcar ou editar ---------- */
const DURS = [30, 45, 50, 60, 90];
async function horariosLivres(pro, data, dur, ignorar){
  if(!pro || !data) return null;
  const [r, bl, dp] = await Promise.all([
    sb.from("clin_sessoes").select("id,inicio,fim,status").eq("profissional_id", pro).eq("data", data).neq("status", "Desmarcado"),
    bloqueios(data, data), sb.from("clin_disponibilidade").select("dia_semana,inicio,fim").eq("profissional_id", pro).eq("ativa", true)]);
  const ocup = (r.data || []).filter(x => x.id !== ignorar).map(x => [CL.min(x.inicio), CL.min(x.fim)])
    .concat(bloqsDo(bl, data, pro).map(b => b.dia_inteiro || !b.inicio ? [0, 24 * 60] : [CL.min(b.inicio), CL.min(b.fim)]));
  const dow = CL.dt(data).getDay(), janelas = (dp.data || []).filter(x => Number(x.dia_semana) === dow).map(x => [CL.min(x.inicio), CL.min(x.fim)]);
  const agora = new Date(), minAgora = data === CL.hoje() ? agora.getHours() * 60 + agora.getMinutes() : -1;
  const out = [];
  for(let m = Math.ceil(HI() / 30) * 30; m + dur <= HF(); m += 30){
    if(m <= minAgora) continue;
    if(janelas.length && !janelas.some(([a, b]) => m >= a && m + dur <= b)) continue;
    if(ocup.some(([a, b]) => m < b && m + dur > a)) continue;
    out.push(m);
  }
  return {livres: out, temDisp: janelas.length > 0, ocupadas: (r.data || []).filter(x => x.id !== ignorar).length};
}

CL.formSessao = async (s, preset) => {
  s = s || {}; preset = preset || {};
  const novo = !s.id;
  const F = {
    pro: s.profissional_id || preset.pro || (A.pros && A.pros.length === 1 ? A.pros[0] : ""),
    serv: s.servico_id || preset.serv || (CL.cad.servs.find(x => x.status === "Ativo" && /^consulta psicologia$/i.test(x.nome)) || CL.cad.servs.find(x => x.status === "Ativo") || {}).id || "",
    data: s.data || preset.data || A.data,
    hora: CL.hm(s.inicio) || preset.hora || "",
    mod: s.modalidade || "Presencial", sala: s.sala_id || ""
  };
  F.dur = s.id ? CL.min(s.fim) - CL.min(s.inicio) : (CL.serv(F.serv).duracao_min || CL.pro(F.pro).duracao_min || cfg().duracao || 50);
  let nomeP = s.clin_pacientes ? s.clin_pacientes.nome : (preset.pacNome || "");
  if(!nomeP && (s.paciente_id || preset.pac)){ const r = await sb.from("clin_pacientes").select("nome").eq("id", s.paciente_id || preset.pac).maybeSingle(); nomeP = r.data ? r.data.nome : ""; }
  const servs = CL.cad.servs.filter(x => x.status === "Ativo" || x.id === F.serv), salas = CL.cad.salas.filter(x => x.status === "Ativa" || x.id === F.sala);
  const bloco = (i, t, html) => '<section class="pac-bloco">' + '<h3>' + ic(i) + esc(t) + '</h3>' + html + '</section>';
  const opcoes = (nome, l, sel) => '<div class="opc" data-opc="' + nome + '">' + l.map(([v, n, i, sub]) => '<button type="button" class="opc-b" data-v="' + esc(v) + '" aria-pressed="' + (String(v) === String(sel)) + '">' + (i ? ic(i) : '') + '<span>' + esc(n) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span></button>').join("") + '</div>';
  const h = '<div class="ses-cab"><div class="ses-data ses-novo">' + ic(novo ? "mais" : "editar") + '</div><div><h2>' + (novo ? "Marcar sessão" : "Editar ou remarcar") + '</h2><p class="hint" style="margin:0">' + (novo ? "Escolha o paciente, o horário e como vai ser o atendimento." : esc(s.id)) + '</p></div></div>'
    + (novo && F.pro && preset.hora ? '<button type="button" class="pac-add" data-fechar-horario="' + esc(F.pro) + '" data-data="' + esc(F.data) + '" data-hora="' + esc(F.hora) + '">' + ic("desm") + 'Fechar este horário de ' + esc(CL.curto(CL.pro(F.pro).nome)) + ' <small>em vez de marcar sessão</small></button>' : '')
    + '<form id="f-sessao" class="ses-form">'
    + bloco("pac", "Paciente e profissional", '<div class="form-g">' + CL.campo("Paciente", CL.seletorPaciente(s.paciente_id || preset.pac, nomeP), 1)
      + CL.campo("Profissional", '<select name="profissional_id" id="fs-pro" required>' + CL.opts(CL.cad.pros.filter(p => p.status === "Ativo" || p.id === F.pro).map(p => [p.id, p.nome + (CL.vagaTexto(p.id) ? " · " + CL.vagaTexto(p.id) : "")]), F.pro, "Escolha o profissional") + '</select>', 1) + '</div>')
    + bloco("serv", "Serviço", opcoes("serv", servs.map(x => [x.id, x.nome, "", x.duracao_min ? x.duracao_min + " min" : ""]), F.serv))
    + bloco("cal", "Dia e horário", '<div class="ses-dia"><input type="date" name="data" id="fs-data" required value="' + esc(F.data) + '">'
        + '<div class="opc opc-curta" data-opc="atalho">' + [["0", "Hoje"], ["1", "Amanhã"], ["7", "+1 semana"]].map(([d, n]) => '<button type="button" class="opc-b" data-dias="' + d + '">' + n + '</button>').join("") + '</div></div>'
      + '<div class="ses-sub">' + ic("hora") + 'Horários livres do profissional</div><div id="fs-livres" class="slots"><p class="hint">Escolha o profissional para ver os horários livres.</p></div>'
      + '<div class="ses-linha"><label class="ses-hora">' + ic("hora") + '<span>Início</span><input type="time" name="inicio" id="fs-hora" required step="300" value="' + esc(F.hora) + '"></label>'
      + '<div><div class="ses-sub">Duração</div>' + opcoes("dur", DURS.map(d => [d, d + " min"]), DURS.includes(F.dur) ? F.dur : "") + '<input type="number" name="dur" id="fs-dur" min="10" max="480" step="5" value="' + F.dur + '" aria-label="Duração em minutos" class="dur-n"></div></div>')
    + bloco(F.mod === "Online" ? "online" : "presencial", "Atendimento", opcoes("mod", [["Presencial", "Presencial", "presencial"], ["Online", "Online", "online"]], F.mod)
      + '<div id="fs-salas"' + (F.mod === "Online" ? ' hidden' : '') + '><div class="ses-sub">' + ic("sala") + 'Sala</div>' + opcoes("sala", [["", "Sem sala"]].concat(salas.map(x => [x.id, x.nome, "", x.unidade || ""])), F.sala) + '</div>')
    + bloco("valor", "Valor e repetição", '<div class="form-g">'
      + CL.campo("Valor (R$)", '<input name="valor" id="fs-valor" inputmode="decimal" placeholder="automático" value="' + (s.valor_cobrado !== null && s.valor_cobrado !== undefined ? String(s.valor_cobrado).replace(".", ",") : "") + '"><small class="ses-auto" id="fs-auto"></small>')
      + (novo ? '' : CL.campo("Situação", '<select name="status">' + CL.opts(CL.STATUS, s.status) + '</select>'))
      + CL.campo("Observação para a recepção", '<input name="obs" value="' + esc(s.obs || "") + '">', 1) + '</div>'
      + (novo ? '<label class="ses-rep"><input type="checkbox" name="repetir" id="fs-rep"> ' + ic("repetir") + '<span>Repetir toda semana até</span> <input type="date" name="ate" id="fs-ate" value="' + CL.addDias(F.data, 7 * 12) + '"><b id="fs-qtd"></b></label>' : ''))
    + '<input type="hidden" name="servico_id" id="fs-serv" value="' + esc(F.serv) + '"><input type="hidden" name="modalidade" id="fs-mod" value="' + esc(F.mod) + '"><input type="hidden" name="sala_id" id="fs-sala" value="' + esc(F.sala) + '">'
    + '<div class="pac-rodape ses-rodape"><div id="fs-resumo" class="ses-resumo"></div><div class="acoes"><button class="btn primary btn-ic" type="submit">' + ic(novo ? "conf" : "conf") + (novo ? "Marcar sessão" : "Salvar") + '</button><button class="btn ghost" type="button" data-fechar>Cancelar</button><span class="msg" id="fs-msg"></span></div></div></form>';
  CL.abrir(h);
  const f = $("f-sessao");

  const resumo = () => {
    const pac = $("pac-busca") ? $("pac-busca").value : "", ini = f.inicio.value ? CL.min(f.inicio.value) : null, d = Number(f.dur.value) || 50;
    const rep = f.repetir && f.repetir.checked && f.ate.value ? (() => { let n = 1, x = CL.addDias(f.data.value, 7); while(x <= f.ate.value && n < 60){ n++; x = CL.addDias(x, 7); } return n; })() : 1;
    if($("fs-qtd")) $("fs-qtd").textContent = f.repetir && f.repetir.checked ? rep + " sessões" : "";
    $("fs-resumo").innerHTML = '<b>' + esc(pac || "Paciente?") + '</b><span>' + ic("cal") + esc(f.data.value ? CL.DIAS[CL.dt(f.data.value).getDay()].slice(0, 3) + " " + CL.fdc(f.data.value) : "dia?") + '</span><span>' + ic("hora") + (ini !== null ? CL.hhmm(ini) + "–" + CL.hhmm(ini + d) : "horário?") + '</span>'
      + '<span>' + ic(f.modalidade.value === "Online" ? "online" : "presencial") + esc(f.modalidade.value === "Online" ? "online" : (f.sala_id.value ? CL.sala(f.sala_id.value).nome : "presencial")) + '</span>' + (rep > 1 ? '<span>' + ic("repetir") + rep + 'x</span>' : '');
  };
  let valoresPac = [], pacValores = null, auto = null;
  const valoresDoPaciente = async (escolher) => { // valores ativos do paciente: aparecem nos botões de serviço
    const pac = $("pac-id") ? $("pac-id").value : "";
    f.querySelectorAll('[data-opc="serv"] .opc-b').forEach(b => { const t = b.querySelector(".opc-val"); if(t) t.remove(); b.classList.remove("tem-valor"); });
    if(!pac){ valoresPac = []; pacValores = null; return; }
    if(pacValores !== pac){ const {data} = await sb.from("clin_valores").select("servico_id,valor").eq("paciente_id", pac).eq("ativo", true); valoresPac = (data || []).filter(v => v.servico_id); pacValores = pac; }
    valoresPac.forEach(v => { const b = f.querySelector('[data-opc="serv"] .opc-b[data-v="' + v.servico_id + '"]'); if(b){ b.classList.add("tem-valor"); b.querySelector("span").insertAdjacentHTML("beforeend", '<small class="opc-val">' + CL.R$(v.valor) + ' do paciente</small>'); } });
    // paciente novo escolhido: se o serviço marcado não tem valor e o paciente tem valor em outro serviço, troca para ele
    if(escolher && novo && valoresPac.length && !valoresPac.some(v => v.servico_id === f.servico_id.value)){
      const v = valoresPac[0], b = f.querySelector('[data-opc="serv"] .opc-b[data-v="' + v.servico_id + '"]'); if(b) b.click();
    }
  };
  const valorAuto = async () => {
    const pac = $("pac-id") ? $("pac-id").value : ""; const el = $("fs-auto"); if(!el) return;
    auto = null; el.classList.remove("sem-valor");
    if(!pac || !f.servico_id.value || !f.data.value){ el.textContent = pac ? "" : "Escolha o paciente para ver o valor."; return; }
    const {data, error} = await sb.rpc("clin_valor_tabela", {p_pac: pac, p_ser: f.servico_id.value, p_data: f.data.value});
    if(error){ el.textContent = ""; return; }
    auto = data;
    if(data === null){ el.classList.add("sem-valor"); el.textContent = "Este paciente não tem valor para " + CL.serv(f.servico_id.value).nome + " e o serviço não tem valor padrão. Digite o valor ou escolha outro serviço" + (valoresPac.length ? " (os que têm valor estão marcados)." : "."); return; }
    el.textContent = "Automático: " + CL.R$(data) + (f.valor.value ? " (você digitou outro valor)" : "");
  };
  const livres = async () => {
    const box = $("fs-livres"); if(!box) return;
    if(!f.profissional_id.value){ box.innerHTML = '<p class="hint">Escolha o profissional para ver os horários livres.</p>'; return; }
    box.innerHTML = '<p class="hint">Buscando horários…</p>';
    const r = await horariosLivres(f.profissional_id.value, f.data.value, Number(f.dur.value) || 50, s.id);
    if(!r){ box.innerHTML = ''; return; }
    if(!r.livres.length){ box.innerHTML = '<p class="hint">Nenhum horário livre de ' + (Number(f.dur.value) || 50) + ' min nesse dia' + (r.temDisp ? ' dentro da disponibilidade do profissional' : '') + '. Você ainda pode digitar o horário.</p>'; return; }
    const turnos = [["Manhã", 0, 720], ["Tarde", 720, 1080], ["Noite", 1080, 1440]];
    box.innerHTML = turnos.map(([n, a, b]) => { const l = r.livres.filter(m => m >= a && m < b); return l.length ? '<div class="slot-t"><small>' + n + '</small><div>' + l.map(m => '<button type="button" class="slot" data-slot="' + CL.hhmm(m) + '" aria-pressed="' + (f.inicio.value === CL.hhmm(m)) + '">' + CL.hhmm(m) + '</button>').join("") + '</div></div>' : ''; }).join("")
      + '<p class="hint" style="margin:4px 0 0">' + r.ocupadas + ' sessão(ões) já marcada(s) nesse dia' + (r.temDisp ? ' · só os horários da disponibilidade do profissional' : '') + '.</p>';
  };
  const pressionar = (grupo, v) => f.querySelectorAll('[data-opc="' + grupo + '"] .opc-b').forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === String(v))));

  f.addEventListener("click", e => {
    const b = e.target.closest(".opc-b, .slot"); if(!b) return;
    const g = b.closest("[data-opc]");
    if(b.classList.contains("slot")){ f.inicio.value = b.dataset.slot; f.querySelectorAll(".slot").forEach(x => x.setAttribute("aria-pressed", String(x === b))); resumo(); return; }
    if(!g) return;
    const k = g.dataset.opc, v = b.dataset.v;
    if(k === "atalho"){ f.data.value = CL.addDias(CL.hoje(), Number(b.dataset.dias)); livres(); valorAuto(); resumo(); return; }
    pressionar(k, v);
    if(k === "serv"){ f.servico_id.value = v; const d = CL.serv(v).duracao_min; if(d){ f.dur.value = d; pressionar("dur", d); livres(); } valorAuto(); }
    if(k === "dur"){ f.dur.value = v; livres(); }
    if(k === "mod"){ f.modalidade.value = v; $("fs-salas").hidden = v === "Online"; if(v === "Online"){ f.sala_id.value = ""; pressionar("sala", ""); } }
    if(k === "sala") f.sala_id.value = v;
    resumo();
  });
  f.profissional_id.onchange = () => { const d = CL.pro(f.profissional_id.value).duracao_min; if(novo && d && !CL.serv(f.servico_id.value).duracao_min){ f.dur.value = d; pressionar("dur", d); } livres(); };
  f.data.onchange = () => { livres(); valorAuto(); resumo(); };
  f.dur.oninput = () => { pressionar("dur", f.dur.value); clearTimeout(f._t); f._t = setTimeout(livres, 400); resumo(); };
  f.inicio.oninput = () => { f.querySelectorAll(".slot").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.slot === f.inicio.value))); resumo(); };
  f.valor.oninput = valorAuto;
  if(f.repetir){ f.repetir.onchange = resumo; f.ate.onchange = resumo; }
  CL.aoEscolherPaciente = async () => { await valoresDoPaciente(true); valorAuto(); resumo(); };
  $("pac-busca") && $("pac-busca").addEventListener("input", () => { valoresDoPaciente(false); valorAuto(); resumo(); });
  livres(); valoresDoPaciente(!s.id).then(valorAuto); resumo();

  f.onsubmit = async ev => {
    ev.preventDefault(); const o = CL.lerForm(ev.target), msg = $("fs-msg");
    if(!o.paciente_id){ msg.textContent = "Escolha o paciente na lista."; return; }
    if(!o.profissional_id){ msg.textContent = "Escolha o profissional."; return; }
    if(!o.inicio){ msg.textContent = "Escolha o horário."; return; }
    if(novo && auto === null && CL.dinheiro(o.valor) === null){ msg.textContent = "Esta sessão ficaria sem valor: digite o valor ou escolha o serviço que tem valor para o paciente."; f.valor.focus(); return; }
    const ini = CL.min(o.inicio), fim = CL.hhmm(ini + (Number(o.dur) || 50));
    const base = {paciente_id: o.paciente_id, profissional_id: o.profissional_id, servico_id: o.servico_id || null, inicio: o.inicio, fim, modalidade: o.modalidade, sala_id: o.modalidade === "Online" ? null : (o.sala_id || null), obs: o.obs || null};
    const v = CL.dinheiro(o.valor); if(v !== null) base.valor_cobrado = v;
    msg.textContent = "Salvando…";
    let r;
    if(novo){
      const datas = [o.data]; if(o.repetir && o.ate){ let d = CL.addDias(o.data, 7); while(d <= o.ate && datas.length < 60){ datas.push(d); d = CL.addDias(d, 7); } }
      const serie = datas.length > 1 ? "SER" + Date.now().toString(36) : null;
      const linhas = datas.map(d => Object.assign({}, base, {data: d, serie_id: serie, origem: "Portal"}));
      const falhas = [];
      if(linhas.length === 1) r = await sb.from("clin_sessoes").insert(linhas[0]);
      else { for(const l of linhas){ const x = await sb.from("clin_sessoes").insert(l); if(x.error) falhas.push(CL.fd(l.data) + ": " + x.error.message); } r = {error: falhas.length === linhas.length ? {message: falhas[0]} : null}; }
      if(r.error){ msg.textContent = r.error.message; return; }
      CL.fechar(); CL.toast(linhas.length > 1 ? (linhas.length - falhas.length) + " sessões marcadas" + (falhas.length ? "; " + falhas.length + " não (horário ocupado)" : "") : "Sessão marcada");
      if(falhas.length) alert("Não marquei estas datas:\n" + falhas.join("\n"));
    } else {
      base.data = o.data; base.status = o.status; if(v === null && s.valor_cobrado !== null && o.valor === "") base.valor_cobrado = null;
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
  const wa = t.closest("[data-wa-sessao]"); if(wa){ e.stopPropagation(); registrarPedido(wa.dataset.waSessao).then(() => setTimeout(() => CL.render(), 800)); return; } // o link abre o WhatsApp sozinho
  const ze = t.closest("[data-zap-enviar]"); if(ze){
    const s = CL._sessao; const c = contatos(s)[Number(ze.dataset.zapEnviar)]; if(!c) return;
    let txt = $("zap-txt").value; if(c.quem === "responsavel" && txt === textoConfirmacao(s, contatos(s)[0])) txt = textoConfirmacao(s, c);
    window.open(linkWa(c.fone, txt), "_blank", "noopener");
    await registrarPedido(s.id); CL.toast("WhatsApp aberto. Quando o paciente responder, marque como confirmada."); CL.fichaSessao(s.id); CL.render(); return;
  }
  if(t.closest("[data-pix-copiar]")){ try{ await navigator.clipboard.writeText(CL._sessao.pix_copia_cola); CL.toast("Pix copiado"); }catch(_){ $("pix-cc").select(); } return; }
  const pz = t.closest("[data-pix-zap]"); if(pz){ const s = CL._sessao, c = contatos(s)[Number(pz.dataset.pixZap)]; if(c) window.open(linkWa(c.fone, textoPix(s, c)), "_blank", "noopener"); return; }
  const dn = t.closest("[data-cob-denovo]"); if(dn){ const {error} = await sb.rpc("clin_cob_tentar_de_novo", {p_sessao: dn.dataset.cobDenovo}); if(error){ alert("Não consegui: " + CL.erro(error)); return; } CL.toast("Vou tentar de novo em até 5 minutos."); CL.fichaSessao(dn.dataset.cobDenovo); return; }
  const ev = t.closest(".ag-ev"); if(ev){ CL.fichaSessao(ev.dataset.sessao); return; }
  const col = t.closest(".ag-col");
  if(col && !t.closest(".ag-bloq") && CL.rota().r === "minha" && euMinha()){
    const r = col.getBoundingClientRect(), mm = Math.floor(((e.clientY - r.top) / PXMIN + HI()) / 30) * 30;
    const hora = CL.hhmm(Math.max(HI(), Math.min(HF() - 30, mm)));
    // quem marca sessões (recepção, direção) agenda direto no horário clicado; o formulário também tem "Fechar este horário".
    // o psicólogo sem essa permissão continua só fechando o horário.
    if(CL.pode.agenda) CL.formSessao(null, {data: col.dataset.slotData, pro: euMinha().id, hora});
    else CL.formFechar(euMinha().id, {data: col.dataset.slotData, hora});
    return;
  }
  const fh = t.closest("[data-fechar-horario]"); if(fh){ CL.formFechar(fh.dataset.fecharHorario, {data: fh.dataset.data || A.data, hora: fh.dataset.hora || ""}); return; }
  if(col && !t.closest(".ag-bloq") && CL.pode.agenda && CL.rota().r === "agenda"){
    const r = col.getBoundingClientRect(), mm = Math.floor(((e.clientY - r.top) / PXMIN + HI()) / 30) * 30;
    const hora = CL.hhmm(Math.max(HI(), Math.min(HF() - 30, mm)));
    CL.formSessao(null, {data: col.dataset.slotData, pro: col.dataset.slotPro, hora}); return;
  }
  const vs = t.closest("[data-ag-visao]"); if(vs){
    const k = vs.dataset.agVisao, minha = CL.rota().r === "minha";
    if(k === "dia" || k === "semana"){ A.modo = k; salvar(); if(minha || CL.rota().r === "agenda") CL.render(); else location.hash = "agenda"; }
    else location.hash = k;
    return;
  }
  const nv = t.closest("[data-nova-sessao]"); if(nv){ CL.formSessao(null, Object.assign({pac: nv.dataset.novaSessao || "", data: A.data}, nv.dataset.pro ? {pro: nv.dataset.pro} : {})); return; }
  const mv = t.closest("[data-ag-mover]"); if(mv){ A.data = CL.addDias(A.data, Number(mv.dataset.agMover) * (A.modo === "dia" ? 1 : 7)); CL.render(); return; }
  if(t.closest("[data-ag-hoje]")){ A.data = CL.hoje(); CL.render(); return; }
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
  const lin = t.closest("tr.lin[data-sessao]"); if(lin && !t.closest("input") && !t.closest("a")){ CL.fichaSessao(lin.dataset.sessao); return; }
});
document.addEventListener("change", e => {
  if(e.target.id === "ag-data" && e.target.value){ A.data = e.target.value; CL.render(); return; }
  const l = e.target.closest("[data-l]"); if(l){ A.lista[l.dataset.l] = l.value; A.lista.sel.clear(); CL.render(); }
});
})();
