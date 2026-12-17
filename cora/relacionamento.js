/* ---------- Quem chamar (Relacionamento com o aluno) ----------
   Lista priorizada de alunos com matrícula ativa que precisam de contato, com o motivo de cada um,
   botões de WhatsApp, ligação e e-mail e o registro de cada contato (rel_contatos).
   Dados: RPC rel_quem_chamar (supabase/sql/relacionamento.sql). Permissão: educacional.acompanhamento. */
const REL_MOT = {
  nunca_acessou: ["Nunca acessou", "var(--critico)"], risco: ["Em risco no Moodle", "var(--critico-texto)"], atencao: ["Atenção no Moodle", "var(--atencao)"],
  doc_ajuste: ["Documentação com ajustes", "var(--v-laranja)"], doc_pendente: ["Documentação pendente", "var(--v-ouro)"],
  financeiro: ["Parcelas em atraso", "var(--v-roxo)"], acesso_fim: ["Acesso terminando", "var(--v-azul)"], certificar: ["Pronto para certificar", "var(--ok)"]
};
const REL_NIVEL = {urgente: ["Urgente", "var(--critico)"], alta: ["Alta", "var(--atencao)"], media: ["Média", "var(--marca)"]};
const REL_CANAIS = ["WhatsApp", "Ligação", "E-mail", "Presencial", "Outro"];
const REL_RES = ["Conversou", "Não atendeu", "Deixou recado", "Resolvido", "Pediu para não ser contatado"];
const REL_DIAS = 7; // quem foi contatado há menos de 7 dias sai da fila (volta na data de retorno)
const REL = {mais: 60};

function relCss(){
  if(document.getElementById("rel-css")) return;
  const s = document.createElement("style"); s.id = "rel-css";
  s.textContent = `
.rel-ex{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,330px),1fr));gap:10px;margin:0 0 16px}
.rel-ex div{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:10px 12px;font-size:13px;color:var(--muted);line-height:1.45}
.rel-ex b{color:var(--ink)}
.rel-mots{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 14px}
.rel-mots button{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);background:var(--surface);border-radius:999px;padding:6px 11px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;color:var(--ink)}
.rel-mots button i{width:9px;height:9px;border-radius:50%;display:inline-block}
.rel-mots button b{color:var(--muted);font-weight:800}
.rel-mots button[aria-pressed="true"]{border-color:var(--marca);background:var(--marca-suave)}
.rel-lista{display:flex;flex-direction:column;gap:10px}
.rel-c{background:var(--surface);border:1px solid var(--line);border-left:5px solid var(--k);border-radius:16px;padding:12px 14px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px 14px}
.rel-c .nm{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.rel-c .nm button{border:0;background:none;padding:0;font:inherit;font-weight:800;font-size:15.5px;color:var(--ink);cursor:pointer;text-align:left}
.rel-c .nm button:hover{text-decoration:underline}
.rel-niv{font-size:11.5px;font-weight:800;border-radius:999px;padding:2px 9px;color:#fff;background:var(--k)}
.rel-c .cur{font-size:12.5px;color:var(--muted);font-weight:600;margin-top:2px}
.rel-c ul{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:4px}
.rel-c li{display:flex;gap:8px;align-items:baseline;font-size:13.5px;line-height:1.35}
.rel-c li i{flex:none;width:9px;height:9px;border-radius:50%;transform:translateY(1px)}
.rel-c li b{font-weight:800}
.rel-c .ult{grid-column:1/-1;font-size:12.5px;color:var(--muted);font-weight:600;border-top:1px dashed var(--line);padding-top:7px}
.rel-c .ult.ret{color:var(--atencao-texto)}
.rel-ac{display:flex;flex-direction:column;gap:6px;align-items:stretch;min-width:150px}
.rel-ac a,.rel-ac button{display:flex;align-items:center;gap:7px;justify-content:center;border:1px solid var(--line-strong);background:var(--surface);color:var(--ink);border-radius:11px;padding:7px 10px;font:inherit;font-size:13px;font-weight:700;text-decoration:none;cursor:pointer;white-space:nowrap}
.rel-ac a svg,.rel-ac button svg{width:15px;height:15px}
.rel-ac .wa{background:#1f8f4e;border-color:#1f8f4e;color:#fff}
.rel-ac .reg{background:var(--marca);border-color:var(--marca);color:#fff}
.rel-ac .off{opacity:.45;pointer-events:none}
.rel-mais{display:flex;justify-content:center;margin:14px 0}
.rel-chk{display:inline-flex;gap:6px;align-items:center;font-size:13px;font-weight:700;color:var(--muted);cursor:pointer}
.rel-f{display:flex;flex-direction:column;gap:12px}
.rel-f label{display:flex;flex-direction:column;gap:5px;font-size:12.5px;font-weight:700;color:var(--muted)}
.rel-f select,.rel-f input[type=date],.rel-f textarea{border:1px solid var(--line-strong);background:var(--surface);color:var(--ink);border-radius:12px;padding:9px 11px;font:inherit;font-size:14px}
.rel-f .g2{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px}
.rel-f .ops{display:flex;flex-wrap:wrap;gap:6px}
.rel-f .ops label{flex-direction:row;align-items:center;gap:6px;border:1px solid var(--line-strong);border-radius:999px;padding:5px 10px;color:var(--ink);cursor:pointer}
.rel-f .ops label:has(input:checked){border-color:var(--marca);background:var(--marca-suave)}
.rel-hist{display:flex;flex-direction:column;gap:6px;max-height:220px;overflow:auto}
.rel-hist div{background:var(--surface-2);border-radius:10px;padding:8px 10px;font-size:13px}
.rel-hist small{display:block;color:var(--muted);font-weight:700}
@media (max-width:700px){ .rel-c{grid-template-columns:1fr} .rel-ac{flex-direction:row;flex-wrap:wrap;min-width:0} .rel-ac a,.rel-ac button{flex:1 1 40%} }`;
  document.head.appendChild(s);
}
const relTel = t => { t = String(t || "").replace(/\D/g, ""); if(!t) return ""; if(t.length <= 11 && !t.startsWith("55")) t = "55" + t; return t; };
const relTelFmt = t => { t = String(t || "").replace(/\D/g, ""); const m = t.match(/^(\d{2})(\d{4,5})(\d{4})$/); return m ? "(" + m[1] + ") " + m[2] + "-" + m[3] : t; };
const relDias = d => Math.floor((Date.now() - new Date(d).getTime()) / 864e5);
const relIso = () => iso(hoje);
async function relDados(forcar){
  if(D.rel && !forcar) return D.rel;
  const {data, error} = await sb.rpc("rel_quem_chamar"); if(error) throw error;
  return (D.rel = Array.isArray(data) ? data : []);
}
// na fila: não contatado nos últimos 7 dias, ou com retorno marcado para hoje ou antes; quem pediu para não ser contatado sai
function relNaFila(a){
  const u = a.ultimo; if(!u) return true;
  if(u.resultado === "Pediu para não ser contatado") return false;
  if(u.retorno) return u.retorno <= relIso();
  return relDias(u.em) >= REL_DIAS;
}
async function telaRelacionamento(m){
  relCss();
  m.querySelector(".aviso") && m.querySelector(".aviso").remove();
  const todos = await relDados();
  const f = st.f, filtro = st.filtro;
  const base = todos.filter(a => f.contatados ? true : relNaFila(a));
  const temMot = (a, t) => a.motivos.some(x => x.tipo === t);
  const retornos = todos.filter(a => a.ultimo && a.ultimo.retorno && a.ultimo.retorno <= relIso() && a.ultimo.resultado !== "Pediu para não ser contatado");
  const contatados7 = todos.filter(a => a.ultimo && relDias(a.ultimo.em) < REL_DIAS);
  let lista = base.filter(a => (!filtro || (filtro === "urgente" ? a.nivel === "urgente" : filtro === "retorno" ? retornos.includes(a) : temMot(a, filtro)))
    && (!f.curso || (a.cursos || []).includes(f.curso)) && (!f.turma || (a.turmas || []).includes(f.turma))
    && busca({n: a.nome, e: a.email, t: (a.turmas || []).map(turmaNome).join(" ")}, st.q));
  if(f.ordem === "nome") lista.sort((x, y) => String(x.nome).localeCompare(String(y.nome), "pt-BR"));
  LISTA = lista; ABRIR = a => fichaAluno(a.id);
  const cnt = t => base.filter(a => temMot(a, t)).length;
  const cursos = [...new Set(todos.flatMap(a => a.cursos || []))], turmas = [...new Set(todos.flatMap(a => (f.curso ? a.motivos.filter(x => x.curso === f.curso) : a.motivos).map(x => x.turma)).filter(Boolean))];
  m.innerHTML += kpis([
      {n: "Para chamar agora", v: base.length, filtro: null, d: contatados7.length ? contatados7.length + " já contatado(s) nos últimos " + REL_DIAS + " dias" : "ninguém contatado nos últimos " + REL_DIAS + " dias"},
      {n: "Urgentes", v: base.filter(a => a.nivel === "urgente").length, filtro: "urgente", tom: "mau"},
      {n: "Retornos para hoje", v: retornos.length, filtro: "retorno", tom: retornos.length ? "atencao" : ""}])
    + '<div class="rel-mots" role="group" aria-label="Motivo">' + Object.entries(REL_MOT).map(([k, [n, c]]) => '<button type="button" data-filtro="' + k + '" aria-pressed="' + (filtro === k) + '"><i style="background:' + c + '"></i>' + esc(n) + ' <b>' + num(cnt(k)) + '</b></button>').join("") + '</div>'
    + '<div class="bar"><input type="search" id="q" placeholder="Buscar aluno, e-mail ou turma" value="' + esc(st.q) + '">' + selecao("curso", "Curso", cursos, f.curso) + selecao("turma", "Turma", turmas, f.turma)
    + '<select class="sel" data-f="ordem"><option value=""' + (f.ordem ? '' : ' selected') + '>Ordem: prioridade</option><option value="nome"' + (f.ordem === "nome" ? ' selected' : '') + '>Ordem: nome</option></select>'
    + '<label class="rel-chk"><input type="checkbox" id="rel-cont"' + (f.contatados ? ' checked' : '') + '> Mostrar quem já foi contatado</label>'
    + '<button class="btn sm" type="button" id="rel-csv">' + P.icon("baixar") + ' Baixar lista</button></div>'
    + '<p class="hint" style="margin:-4px 0 12px">' + num(lista.length) + ' aluno(s) · os mais urgentes primeiro. Quem foi contatado sai da fila por ' + REL_DIAS + ' dias ou até a data de retorno marcada.</p>'
    + (lista.length ? '<div class="rel-lista">' + lista.slice(0, REL.mais).map(relCartao).join("") + '</div>' + (lista.length > REL.mais ? '<div class="rel-mais"><button class="btn" type="button" id="rel-mais">Mostrar mais ' + Math.min(60, lista.length - REL.mais) + ' de ' + num(lista.length - REL.mais) + '</button></div>' : '')
      : '<div class="empty">Ninguém para chamar com esses filtros. 🎉</div>')
    + '<details style="margin-top:18px"><summary class="hint" style="cursor:pointer;font-weight:700">Como a lista é montada</summary><div class="rel-ex" style="margin-top:10px">'
    + '<div><b>Urgente:</b> nunca acessou o Moodle depois de 7 dias da entrada.</div><div><b>Alta:</b> em risco no Moodle, documentação com ajustes ou parcela atrasada há mais de 30 dias.</div>'
    + '<div><b>Média:</b> atenção no Moodle, documentação pendente há mais de 60 dias, acesso terminando em 30 dias, parcela atrasada recente, pós pronta para certificar ou aluno novo que ainda não acessou.</div>'
    + '<div>Só entram matrículas <b>ativas</b>. Os dados vêm do Moodle, da documentação e dos títulos do CORA e são relidos a cada abertura da tela.</div></div></details>';
  $("rel-cont").onchange = e => { st.f.contatados = e.target.checked; render(true); };
  const mais = $("rel-mais"); if(mais) mais.onclick = () => { REL.mais += 60; render(true); };
  $("rel-csv").onclick = () => relCsv(lista);
}
function relCartao(a){
  const nv = REL_NIVEL[a.nivel] || REL_NIVEL.media, tel = relTel(a.tel || a.tel2), u = a.ultimo;
  const primeiro = (a.nome || "").split(" ")[0];
  const msg = "Olá, " + primeiro + "! Aqui é da Wainer Psicologia. Tudo bem?";
  const ret = u && u.retorno && u.retorno <= relIso();
  return '<article class="rel-c" style="--k:' + nv[1] + '"><div><div class="nm"><button type="button" data-aluno="' + esc(a.id) + '">' + esc(a.nome || a.id) + '</button><span class="rel-niv">' + nv[0] + '</span></div>'
    + '<div class="cur">' + esc((a.turmas || []).map(turmaNome).join(" · ") || (a.cursos || []).map(cursoNome).join(" · ")) + (a.tel || a.tel2 ? ' · ' + esc(relTelFmt(a.tel || a.tel2)) : '') + (a.email ? ' · ' + esc(a.email) : '') + '</div>'
    + '<ul>' + a.motivos.map(x => { const c = (REL_MOT[x.tipo] || [0, "var(--dado-outros)"])[1]; return '<li><i style="background:' + c + '"></i><span>' + esc(x.texto || (REL_MOT[x.tipo] || [x.tipo])[0]) + (x.turma && (a.turmas || []).length > 1 ? ' <span class="hint">(' + esc(turmaNome(x.turma)) + ')</span>' : '') + '</span></li>'; }).join("") + '</ul></div>'
    + '<div class="rel-ac">'
    + '<a class="wa' + (tel ? '' : ' off') + '" href="' + (tel ? 'https://wa.me/' + tel + '?text=' + encodeURIComponent(msg) : '#') + '" target="_blank" rel="noopener">' + P.icon("chat") + 'WhatsApp</a>'
    + '<a class="' + (tel ? '' : 'off') + '" href="' + (tel ? 'tel:+' + tel : '#') + '">' + P.icon("activity") + 'Ligar</a>'
    + '<a class="' + (a.email ? '' : 'off') + '" href="' + (a.email ? 'mailto:' + esc(a.email) : '#') + '">' + P.icon("mail") + 'E-mail</a>'
    + '<button type="button" class="reg" data-rel-reg="' + esc(a.id) + '">' + P.icon("check") + 'Registrar contato</button></div>'
    + (u ? '<div class="ult' + (ret ? ' ret' : '') + '">Último contato: ' + esc(new Date(u.em).toLocaleDateString("pt-BR")) + ' · ' + esc(u.canal) + ' · ' + esc(u.resultado) + ' · por ' + esc(String(u.por || "").split("@")[0].replace(/\./g, " ")) + (u.observacao ? ' · “' + esc(u.observacao.slice(0, 140)) + '”' : '') + (u.retorno ? ' · retorno ' + (ret ? '<b>para hoje</b>' : 'em ' + esc(new Date(u.retorno + "T12:00").toLocaleDateString("pt-BR"))) : '') + '</div>' : '')
    + '</article>';
}
async function relRegistrar(id){
  const a = (D.rel || []).find(x => x.id === id); if(!a) return;
  const {data: hist} = await sb.from("rel_contatos").select("*").eq("IDAluno", id).order("em", {ascending: false}).limit(20);
  const tipos = [...new Set(a.motivos.map(x => x.tipo))];
  $("dlg").innerHTML = '<form class="dlg rel-f" id="rel-f"><h2>Registrar contato · ' + esc(a.nome || id) + '</h2>'
    + '<label>Por onde<span class="ops">' + REL_CANAIS.map((c, i) => '<label><input type="radio" name="canal" value="' + c + '"' + (i === 0 ? ' checked' : '') + '>' + c + '</label>').join("") + '</span></label>'
    + '<label>Como foi<span class="ops">' + REL_RES.map((c, i) => '<label><input type="radio" name="resultado" value="' + c + '"' + (i === 0 ? ' checked' : '') + '>' + c + '</label>').join("") + '</span></label>'
    + '<label>Assuntos tratados<span class="ops">' + tipos.map(t => '<label><input type="checkbox" name="mot" value="' + t + '" checked>' + esc((REL_MOT[t] || [t])[0]) + '</label>').join("") + '</span></label>'
    + '<label>O que foi combinado<textarea name="obs" rows="3" placeholder="Ex.: vai acessar o Moodle hoje à noite; pediu o link da aula gravada"></textarea></label>'
    + '<div class="g2"><label>Retornar em (opcional)<input type="date" name="retorno" min="' + relIso() + '"></label></div>'
    + ((hist || []).length ? '<div><b class="hint">Contatos anteriores</b><div class="rel-hist">' + hist.map(h => '<div><small>' + esc(new Date(h.em).toLocaleString("pt-BR", {dateStyle: "short", timeStyle: "short"})) + ' · ' + esc(h.canal) + ' · ' + esc(h.resultado) + ' · ' + esc(String(h.por).split("@")[0]) + '</small>' + esc(h.observacao || "") + '</div>').join("") + '</div></div>' : '')
    + '<div class="hint" id="rel-msg"></div><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn" type="button" data-fechar="1">Cancelar</button><button class="btn primary" type="submit">Salvar contato</button></div></form>';
  $("dlg").showModal();
  $("rel-f").onsubmit = async e => {
    e.preventDefault(); const F = e.target.elements, b = e.target.querySelector("[type=submit]"); b.disabled = true;
    const reg = {IDAluno: id, canal: F.canal.value, resultado: F.resultado.value, motivos: [...e.target.querySelectorAll('[name=mot]:checked')].map(x => x.value), observacao: F.obs.value.trim() || null, retorno: F.retorno.value || null, por: String(EU.email || "").toLowerCase()};
    const {error} = await sb.from("rel_contatos").insert(reg);
    if(error){ b.disabled = false; $("rel-msg").textContent = "Não salvou: " + error.message; return; }
    a.ultimo = {em: new Date().toISOString(), por: reg.por, canal: reg.canal, resultado: reg.resultado, observacao: reg.observacao, retorno: reg.retorno};
    $("dlg").close(); render(true);
  };
}
function relCsv(l){
  const q = v => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
  const linhas = [["Aluno", "Prioridade", "Telefone", "E-mail", "Turmas", "Motivos", "Último contato", "Resultado", "Retorno"]].concat(l.map(a => [a.nome, (REL_NIVEL[a.nivel] || [""])[0], relTelFmt(a.tel || a.tel2), a.email, (a.turmas || []).map(turmaNome).join(" | "), a.motivos.map(x => (REL_MOT[x.tipo] || [x.tipo])[0] + ": " + x.texto).join(" | "), a.ultimo ? new Date(a.ultimo.em).toLocaleDateString("pt-BR") : "", a.ultimo ? a.ultimo.resultado : "", a.ultimo && a.ultimo.retorno ? a.ultimo.retorno : ""]));
  const b = new Blob(["\ufeff" + linhas.map(r => r.map(q).join(";")).join("\r\n")], {type: "text/csv;charset=utf-8"});
  const x = document.createElement("a"); x.href = URL.createObjectURL(b); x.download = "Quem chamar " + relIso() + ".csv"; document.body.appendChild(x); x.click(); x.remove();
}
document.addEventListener("click", e => { const b = e.target.closest("[data-rel-reg]"); if(b) relRegistrar(b.dataset.relReg); });
Object.assign(TELAS, {relacionamento: telaRelacionamento});
