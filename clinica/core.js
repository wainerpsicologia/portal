/* Clínica Wainer no CORA Wainer: base comum (dados de apoio, permissões, formatos, diálogo, rotas).
   Dados no Supabase (tabelas clin_*), importados uma vez do AppSheet da Clínica; daqui em diante tudo é feito no CORA Wainer. */
(function(){
"use strict";
const P = window.Portal, sb = P.sb, esc = P.esc;
const $ = id => document.getElementById(id);
const CL = window.CL = {P, sb, esc, $, TELAS: {}, cad: {pros: [], servs: [], salas: [], cfg: {}}, pode: {}, eu: null, euPro: null};

/* ---------- formatos ---------- */
CL.R$ = n => n === null || n === undefined || n === "" ? "—" : Number(n).toLocaleString("pt-BR", {style: "currency", currency: "BRL"});
CL.num = n => Number(n || 0).toLocaleString("pt-BR");
CL.hm = s => String(s || "").slice(0, 5);
CL.iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
CL.hoje = () => CL.iso(new Date());
CL.dt = s => { const [a, m, d] = String(s || "").slice(0, 10).split("-").map(Number); return new Date(a, (m || 1) - 1, d || 1); };
CL.addDias = (s, n) => { const d = CL.dt(s); d.setDate(d.getDate() + n); return CL.iso(d); };
CL.fd = s => { if(!s) return "—"; const [a, m, d] = String(s).slice(0, 10).split("-"); return d + "/" + m + "/" + a; };
CL.fdc = s => { if(!s) return "—"; const [, m, d] = String(s).slice(0, 10).split("-"); return d + "/" + m; };
CL.DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
CL.MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
CL.nomeMes = m => { const [a, mm] = String(m).split("-"); return CL.MESES[+mm - 1] + " de " + a; };
CL.mesAtual = () => CL.hoje().slice(0, 7);
CL.mesSoma = (m, n) => { const [a, mm] = m.split("-").map(Number); const d = new Date(a, mm - 1 + n, 1); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); };
CL.fimMes = m => { const [a, mm] = m.split("-").map(Number); return CL.iso(new Date(a, mm, 0)); };
CL.segunda = s => { const d = CL.dt(s); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return CL.iso(d); };
CL.min = s => { const [h, m] = String(s || "0:0").split(":").map(Number); return h * 60 + (m || 0); };
CL.hhmm = n => String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0");
CL.norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
CL.tel = s => { const d = String(s || "").replace(/\D/g, ""); if(!d) return ""; return d.length <= 11 ? "55" + d : d; };
CL.cpfOk = c => { c = String(c || "").replace(/\D/g, ""); if(c.length >= 7 && c.length < 11) c = c.padStart(11, "0"); if(!/^\d{11}$/.test(c) || /^(\d)\1{10}$/.test(c)) return false;
  let s = 0; for(let i = 0; i < 9; i++) s += +c[i] * (10 - i); const d1 = (s * 10) % 11 % 10;
  s = 0; for(let i = 0; i < 10; i++) s += +c[i] * (11 - i); const d2 = (s * 10) % 11 % 10; return d1 === +c[9] && d2 === +c[10]; };
CL.cpfFmt = c => { c = String(c || "").replace(/\D/g, ""); return c.length === 11 ? c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4") : c; };
CL.erro = e => (e && (e.message || e.error_description)) || String(e);

/* ---------- situação da sessão ---------- */
CL.STATUS = ["Agendado", "Confirmado", "Realizado", "Falta sem aviso", "Falta justificada", "Desmarcado"];
CL.stCls = s => ({"Agendado": "st-ag", "Confirmado": "st-co", "Realizado": "st-re", "Falta sem aviso": "st-fs", "Falta justificada": "st-fj", "Desmarcado": "st-de"}[s] || "st-ag");
CL.chip = s => '<span class="chip-st ' + CL.stCls(s) + '">' + esc(s) + '</span>';

/* ---------- nomes ---------- */
CL.pro = id => CL.cad.pros.find(x => x.id === id) || {nome: id || "—"};
CL.serv = id => CL.cad.servs.find(x => x.id === id) || {nome: id || "—"};
CL.sala = id => CL.cad.salas.find(x => x.id === id) || {nome: id || "—"};
CL.curto = n => { const p = String(n || "").trim().split(/\s+/); return p.length > 1 ? p[0] + " " + p[p.length - 1] : (p[0] || ""); };
CL.prosAtivos = () => CL.cad.pros.filter(p => p.status === "Ativo");

/* ---------- carregamento ---------- */
CL.tudo = async (q) => { // pagina de 1000 em 1000
  let out = [], de = 0;
  for(;;){ const {data, error} = await q().range(de, de + 999); if(error) throw error; out = out.concat(data || []); if(!data || data.length < 1000) break; de += 1000; }
  return out;
};
CL.carregarCadastros = async () => {
  const [p, s, sa, c] = await Promise.all([
    sb.from("clin_profissionais").select("*").order("nome"), sb.from("clin_servicos").select("*").order("nome"),
    sb.from("clin_salas").select("*").order("numero"), sb.from("clin_config").select("dados").eq("id", 1).maybeSingle()]);
  if(p.error) throw p.error;
  CL.cad.pros = p.data || []; CL.cad.servs = s.data || []; CL.cad.salas = sa.data || []; CL.cad.cfg = (c.data && c.data.dados) || {};
  const em = String((CL.eu && CL.eu.email) || "").toLowerCase();
  try{ const f = await sb.from("clin_profissional_prefs").select("*"); CL.cad.prefs = f.data || []; }catch(_){ CL.cad.prefs = []; }
  CL.euPro = CL.cad.pros.find(x => em && [String(x.email || "").toLowerCase(), String(x.email_login || "").toLowerCase()].includes(em)) || null;
};

/* ---------- interface comum ---------- */
CL.toast = msg => { let t = $("toast"); if(!t){ t = document.createElement("div"); t.id = "toast"; t.className = "toast"; document.body.appendChild(t); } t.textContent = msg; t.hidden = false; clearTimeout(CL.toast.t); CL.toast.t = setTimeout(() => t.hidden = true, 3500); };
CL.abrir = html => { const d = $("dlg"); d.classList.add("gaveta"); d.innerHTML = '<button type="button" class="dlg-x" data-fechar aria-label="Fechar">×</button><div class="dlg">' + html + '</div>';
  if(!d._fora){ d._fora = true; d.addEventListener("click", e => { if(e.target === d) d.close(); }); } if(!d.open) d.showModal(); d.scrollTop = 0; return d; };
CL.fechar = () => { const d = $("dlg"); if(d.open) d.close(); };
CL.kpis = l => '<div class="kpis">' + l.filter(Boolean).map(k => '<div class="kpi' + (k.tom ? " " + k.tom : "") + '"><b>' + k.v + '</b><span>' + esc(k.n) + '</span>' + (k.d ? '<small>' + k.d + '</small>' : '') + '</div>').join("") + '</div>';
CL.tabela = (cols, linhas, vazio, extra) => '<div class="tblw"><table class="dt"><thead><tr>' + cols.map(c => '<th' + (c[2] ? ' style="text-align:right"' : '') + '>' + c[0] + '</th>').join("") + '</tr></thead><tbody>'
  + (linhas.length ? linhas.map(r => '<tr' + (r._attr || '') + '>' + cols.map(c => '<td' + (c[2] ? ' class="n"' : '') + '>' + c[1](r) + '</td>').join("") + '</tr>').join("") : '<tr><td colspan="' + cols.length + '"><div class="vazio">' + esc(vazio || "Nada por aqui.") + '</div></td></tr>')
  + '</tbody>' + (extra || '') + '</table></div>';
CL.opts = (l, sel, vazio) => (vazio !== undefined ? '<option value="">' + esc(vazio) + '</option>' : '') + l.map(o => { const v = Array.isArray(o) ? o[0] : o, n = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(v) + '"' + (String(v) === String(sel == null ? "" : sel) ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join("");
CL.campo = (rot, html, larg) => '<label' + (larg ? ' class="larga"' : '') + '><span>' + esc(rot) + '</span>' + html + '</label>';
CL.lerForm = f => { const o = {}; new FormData(f).forEach((v, k) => { o[k] = typeof v === "string" ? v.trim() : v; }); f.querySelectorAll('input[type=checkbox][name]').forEach(c => o[c.name] = c.checked); return o; };
CL.dinheiro = s => { s = String(s == null ? "" : s).trim(); if(!s) return null; s = s.replace(/[^0-9,.-]/g, ""); if(s.includes(",")) s = s.replace(/\./g, "").replace(",", "."); const n = Number(s); return isFinite(n) ? n : null; };

/* paciente: busca no servidor (são milhares) */
CL.buscarPacientes = async (q, limite) => {
  q = String(q || "").trim(); if(q.length < 2) return [];
  let r = sb.from("clin_pacientes").select("id,nome,cpf,whatsapp,telefone,status,profissional_ref,cobranca").order("nome").limit(limite || 25);
  const d = q.replace(/\D/g, "");
  r = d.length >= 5 ? r.or("cpf.ilike.%" + d + "%,telefone.ilike.%" + d + "%,whatsapp.ilike.%" + d + "%") : r.ilike("nome", "%" + q.replace(/[%,()]/g, " ") + "%");
  const {data, error} = await r; if(error) throw error; return data || [];
};
CL.seletorPaciente = (id, nome) => '<div class="pac-sel"><input type="search" id="pac-busca" placeholder="Digite 2 letras do nome ou o CPF" autocomplete="off" value="' + esc(nome || "") + '"><input type="hidden" name="paciente_id" id="pac-id" value="' + esc(id || "") + '"><div class="pac-res" id="pac-res" hidden></div></div>';
document.addEventListener("input", e => {
  if(e.target.id !== "pac-busca") return;
  $("pac-id").value = "";
  clearTimeout(CL._pb); const q = e.target.value;
  CL._pb = setTimeout(async () => {
    const res = $("pac-res"); if(!res) return;
    if(q.trim().length < 2){ res.hidden = true; return; }
    try{ const l = await CL.buscarPacientes(q); res.innerHTML = l.length ? l.map(p => '<button type="button" data-pac-esc="' + esc(p.id) + '" data-nome="' + esc(p.nome) + '"><b>' + esc(p.nome) + '</b><small>' + esc([p.status !== "Ativo" ? p.status : "", p.whatsapp || p.telefone || "", p.id].filter(Boolean).join(" · ")) + '</small></button>').join("") : '<div class="vazio">Ninguém com esse nome. Cadastre o paciente antes.</div>'; res.hidden = false; }
    catch(err){ res.innerHTML = '<div class="vazio">' + esc(CL.erro(err)) + '</div>'; res.hidden = false; }
  }, 250);
});
document.addEventListener("click", e => {
  const b = e.target.closest("[data-pac-esc]"); if(b){ $("pac-id").value = b.dataset.pacEsc; $("pac-busca").value = b.dataset.nome; $("pac-res").hidden = true; if(CL.aoEscolherPaciente) CL.aoEscolherPaciente(b.dataset.pacEsc); return; }
  if(e.target.closest("[data-fechar]")){ CL.fechar(); return; }
});

/* ---------- rotas ---------- */
/* id da rota → página do menu (permissão) e sub-itens */
const PAGINAS = {
  agenda: {id: "clinica.agenda", nome: "Agenda da clínica", sub: []}, // dia, semana, lista e sem registro ficam na própria tela da agenda
  minha: {id: "clinica.minha_agenda", nome: "Minha agenda", sub: []}, // cada seção da área do psicólogo é uma página do menu (visão Psicólogo)
  pacientes: {id: "clinica.pacientes", nome: "Pacientes", sub: []},
  financeiro: {id: "clinica.financeiro", nome: "Financeiro da clínica", sub: [["painel", "Resumo do mês", "Mês"], ["faturamento", "Faturamento (nota fiscal)", "Mês"], ["cobrancas", "Cobranças", "Pacientes"], ["recebimentos", "Recebimentos", "Pacientes"], ["repasses", "Repasse dos psicólogos", "Equipe"]]},
  cadastros: {id: "clinica.cadastros", nome: "Cadastros e configurações", sub: [["cadastros", "Profissionais", "Equipe"], ["cadastros/disponibilidade", "Horários disponíveis", "Equipe"], ["cadastros/bloqueios", "Bloqueios de agenda", "Equipe"], ["cadastros/regras", "Regras de repasse", "Equipe"], ["cadastros/servicos", "Serviços", "Clínica"], ["cadastros/salas", "Salas", "Clínica"], ["cadastros/config", "Cobrança e agenda", "Clínica"]]}
};
const ROTA_PAGINA = {agenda: "agenda", lista: "agenda", pendencias: "agenda", minha: "minha", pacientes: "pacientes", painel: "financeiro", cobrancas: "financeiro", recebimentos: "financeiro", faturamento: "financeiro", repasses: "financeiro", cadastros: "cadastros"};
CL.rota = () => { const h = decodeURIComponent(location.hash.replace("#", "")); const [r, sub] = h.split("/"); return {r: r || "", sub: sub || "", h}; };
let shellFeito = false;
CL.render = async (recarregar) => {
  let {r, h} = CL.rota();
  let pg = ROTA_PAGINA[r];
  const pode = k => CL.pode[{agenda: "agenda", minha: "minha", pacientes: "pacientes", financeiro: "fin", cadastros: "cad"}[k]];
  // regras de repasse também ficam com o financeiro
  const soRegras = pg === "cadastros" && !CL.pode.cad && CL.pode.fin && CL.rota().sub === "regras";
  if(soRegras){}
  else if(!pg || !pode(pg)){
    const ord = [["agenda", "agenda"], ["minha", "minha"], ["financeiro", "painel"], ["pacientes", "pacientes"], ["cadastros", "cadastros"]];
    const ok = ord.find(([k]) => pode(k)); if(!ok){ location.hash = ""; return; }
    if(location.hash.replace("#", "") !== ok[1]){ location.replace("#" + ok[1]); return; }
    r = ok[1]; pg = ok[0]; h = ok[1];
  }
  const pag = PAGINAS[pg];
  const sub = pag.sub.filter(([k]) => !soRegras || k === "cadastros/regras").map(([k, n, g]) => ({nome: n, grupo: g, href: "#" + k, atual: k === h || (k === r && !h.includes("/"))}));
  const minhaSub = pg === "minha" ? CL.rota().sub : "";
  const nav = {base: "../", eu: CL.eu, setor: "clinica", pagina: minhaSub ? "clinica.minha." + minhaSub : pag.id, sub};
  // a visão do menu (Psicólogo ou Equipe) acompanha a página aberta
  if(P.visaoMudar){ const perms = (CL.eu && CL.eu.permissoes) || [], setor = P.SETORES.find(x => x.id === "clinica");
    if(setor && P.visoesDe(perms, setor).length > 1) P.visaoMudar("clinica", pg === "minha" ? "psicologo" : "equipe"); }
  if(!shellFeito){ P.shell(nav); shellFeito = true; } else P.shellAtualizar(nav);
  const tela = CL.TELAS[r];
  const atual = pag.sub.find(([k]) => k === h) || pag.sub.find(([k]) => k === r);
  const nomeMinha = minhaSub && CL.MINHA_SUBS ? (CL.MINHA_SUBS.find(x => x[0] === minhaSub) || [])[1] : "";
  document.title = (nomeMinha || (atual ? atual[1] : pag.nome)) + " · Clínica · CORA Wainer";
  const m = $("main");
  m.innerHTML = '<nav class="crumbs"><a href="../">Início</a><span>›</span><a href="../#clinica">Clínica</a><span>›</span><span>' + esc(pag.nome) + '</span></nav><div id="corpo"><p class="hint">Carregando…</p></div>';
  try{ if(recarregar) await CL.carregarCadastros(); await tela($("corpo"), CL.rota()); }
  catch(e){ console.error(e); $("corpo").innerHTML = '<div class="empty">Não consegui carregar: ' + esc(CL.erro(e)) + '</div>'; }
};
window.addEventListener("hashchange", () => { CL.fechar(); CL.render(); });

CL.iniciar = async () => {
  const {data: {session}} = await sb.auth.getSession();
  if(!session){ location.replace("../?volta=" + encodeURIComponent("clinica/" + location.hash)); return; }
  try{ CL.eu = await P.eu(); }catch(_){}
  const perms = (CL.eu && CL.eu.ativo && CL.eu.permissoes) || [];
  const algo = id => P.temAlgo ? P.temAlgo(perms, id) : P.tem(perms, id);
  CL.pode = {agenda: algo("clinica.agenda"), minha: ["clinica.minha_agenda", "clinica.minha.agenda", "clinica.minha.pacientes", "clinica.minha.horarios", "clinica.minha.repasses", "clinica.minha.google"].some(algo), pacientes: algo("clinica.pacientes"), fin: algo("clinica.financeiro"), cad: algo("clinica.cadastros")};
  CL.pode.verPaciente = CL.pode.agenda || CL.pode.pacientes || CL.pode.fin;
  CL.pode.editarPaciente = CL.pode.verPaciente;
  /* link de pagamento pelo Omie: em teste, só para os e-mails liberados em clin_config (link_omie_emails) */
  CL.linkOmie = false;
  if(CL.pode.fin){ try{ const r = await sb.rpc("clin_link_omie_pode"); CL.linkOmie = r.data === true; }catch(_){} }
  /* busca rápida do CORA Wainer (Ctrl K): pacientes por nome, código ou CPF */
  if(CL.pode.verPaciente && P.busca) P.busca.fonte({grupo: "Pacientes", ic: "user", min: 2, buscar: async q => {
    const t = q.replace(/[%,()*]/g, " ").trim(), dig = t.replace(/\D/g, "");
    const f = ["nome.ilike.%" + t + "%", "id.ilike.%" + t + "%"]; if(dig.length >= 3) f.push("cpf.ilike.%" + dig + "%");
    const {data} = await sb.from("clin_pacientes").select("id,nome,status").or(f.join(",")).order("nome").limit(8);
    return (data || []).map(p => ({t: p.nome, sub: [p.status, p.id].filter(Boolean).join(" · "), go: () => CL.fichaPaciente(p.id)}));
  }});
  if(!Object.values(CL.pode).some(Boolean)){
    P.shell({base: "../", eu: CL.eu, setor: "clinica"});
    $("main").innerHTML = '<h1>Sem acesso</h1><p>Seu grupo não inclui a Clínica. Peça a liberação a um supervisor em Configurações gerais.</p>'; return;
  }
  try{ await CL.carregarCadastros(); }catch(e){ $("main").innerHTML = '<div class="empty">Não consegui carregar a Clínica: ' + esc(CL.erro(e)) + '</div>'; return; }
  CL.render();
};
})();
