/* ---------- Calendário › Importar eventos (quem tem educacional.calendario_editar) ----------
   1) A equipe cola as linhas copiadas do Excel/Google Sheets (com o cabeçalho) ou envia um .xlsx/.csv. Há um modelo para baixar.
   2) A tela confere linha por linha: data, horário, tipo de evento, curso e turma(s) (obrigatórios e casados com o CORA),
      suporte, duplicados (mesmo dia, título e curso já no calendário ou repetidos no arquivo). Onde não reconheceu,
      dá para escolher o curso, a turma e o tipo na própria linha; "Curso/Turma para todas" preenche o que veio vazio.
   3) Importa só as linhas prontas, num lote (OrigemAba "Importação Cora Wainer", OrigemLinha = id do lote), e pode já
      distribuir as tarefas. "Desfazer esta importação" apaga o lote. O banco confere os vínculos de novo (cora_calendario_vinculos). */
"use strict";
const IMP = {linhas: [], padrao: {curso: "", turma: "", tipo: ""}, dist: true, resultado: null, existentes: null};
const IMP_COLS = {DataEvento: ["data", "data do evento", "dataevento", "dia"], HoraInicio: ["inicio", "hora inicio", "horainicio", "horario", "hora", "hora de inicio"],
  HoraFim: ["fim", "hora fim", "horafim", "termino", "hora de termino", "hora final"], EventoDiaInteiro: ["dia inteiro", "diainteiro"],
  TipoEvento: ["tipo", "tipo de evento", "tipoevento", "tipo do evento"], TituloEvento: ["titulo", "tituloevento", "disciplina", "aula", "tema", "evento", "nome", "titulo do evento"],
  IDCurso: ["curso", "idcurso", "id curso"], IDTurma: ["turma", "turmas", "idturma", "id turma"], Professor: ["professor", "professores", "docente", "professora", "professor(a)"],
  Modalidade: ["modalidade", "plataforma", "local"], LinkZoom: ["link", "link do zoom", "linkzoom", "zoom", "link da aula", "link da reuniao"], Suporte: ["suporte", "responsavel pelo suporte"],
  InformacoesGerais: ["informacoes", "informacoes gerais", "observacoes", "obs", "observacao"]};
const IMP_MODELO = [["Data", "Início", "Fim", "Dia inteiro", "Tipo de evento", "Título", "Curso", "Turma", "Professor", "Modalidade", "Link", "Suporte", "Informações"],
  ["15/03/2027", "19:00", "21:00", "", "Live", "Formulação de caso na depressão", "Especialização em Terapias Comportamentais Contextuais", "3ª Turma", "Nome do professor", "Zoom", "https://zoom.us/j/…", "bianca.reinaldo", ""],
  ["20/03/2027", "", "", "Sim", "Aula Gravada", "Disciplina 12 — Ansiedade", "Especialização em Terapias Comportamentais Contextuais", "3ª Turma", "", "Moodle", "", "", "Liberar às 8h"]];

/* ---- leitura do texto colado / arquivo ---- */
function impParseTexto(txt){
  txt = String(txt || "").replace(/\r\n?/g, "\n").replace(/\n+$/, "");
  const sep = txt.includes("\t") ? "\t" : (txt.split("\n")[0].split(";").length > txt.split("\n")[0].split(",").length ? ";" : ",");
  const rows = []; let row = [], cel = "", q = false;
  for(let i = 0; i < txt.length; i++){ const ch = txt[i];
    if(q){ if(ch === '"'){ if(txt[i + 1] === '"'){ cel += '"'; i++; } else q = false; } else cel += ch; continue; }
    if(ch === '"' && cel === ""){ q = true; continue; }
    if(ch === sep){ row.push(cel); cel = ""; continue; }
    if(ch === "\n"){ row.push(cel); rows.push(row); row = []; cel = ""; continue; }
    cel += ch; }
  row.push(cel); rows.push(row);
  return rows.filter(r => r.some(c => String(c).trim()));
}
function impMapear(rows){
  const campo = h => { const n = norm(h).replace(/[^a-z0-9() ]/g, " ").replace(/\s+/g, " ").trim(); return Object.keys(IMP_COLS).find(k => IMP_COLS[k].includes(n) || norm(k) === n.replace(/ /g, "")); };
  let ih = rows.findIndex(r => r.filter(c => campo(c)).length >= 2);
  if(ih < 0) throw new Error("Não achei o cabeçalho. A primeira linha precisa ter os nomes das colunas (Data, Tipo de evento, Título, Curso, Turma…). Baixe o modelo para ver.");
  const mapa = rows[ih].map(campo);
  return rows.slice(ih + 1).map((r, i) => { const o = {_linha: ih + i + 2}; mapa.forEach((k, j) => { if(k && String(r[j] || "").trim()) o[k] = String(r[j]).trim(); }); return o; })
    .filter(o => Object.keys(o).length > 1);
}
async function impLerArquivo(f){
  if(/\.csv$|\.txt$/i.test(f.name)) return impParseTexto(await f.text());
  if(!window.XLSX) await new Promise((ok, erro) => { const sc = document.createElement("script"); sc.src = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"; sc.onload = ok; sc.onerror = () => erro(new Error("Não consegui carregar o leitor de planilhas.")); document.head.appendChild(sc); });
  const wb = XLSX.read(await f.arrayBuffer(), {cellDates: true});
  return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {header: 1, raw: false, dateNF: "dd/mm/yyyy", defval: ""});
}

/* ---- conferência de cada linha ---- */
const impData = s => { s = String(s || "").trim(); let m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/); if(m){ const a = m[3].length === 2 ? "20" + m[3] : m[3]; const d = new Date(+a, +m[2] - 1, +m[1]); return d.getMonth() === +m[2] - 1 ? d : null; }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if(m) return new Date(+m[1], +m[2] - 1, +m[3]); return null; };
const impHora = s => { const m = String(s || "").trim().match(/^(\d{1,2})\s*(?:[:hH]\s*(\d{2})?)?/); if(!m || +m[1] > 23) return ""; return m[1].padStart(2, "0") + ":" + (m[2] || "00"); };
function impCurso(txt){
  const n = norm(txt); if(!n) return null; const cs = D.cursos || [];
  return cs.find(c => norm(c.IDCurso) === n) || cs.find(c => norm(c.NomeCurso) === n || norm(c.NomeCurto) === n)
    || (l => l.length === 1 ? l[0] : null)(cs.filter(c => norm(c.NomeCurso).includes(n) || (n.length > 6 && n.includes(norm(c.NomeCurso)))));
}
function impTurma(txt, idCurso){
  const n = norm(txt); if(!n) return null; const ts = (D.turmas || []).filter(t => !idCurso || t.IDCurso === idCurso);
  const nomes = t => [t.IDTurma, t.NomeExibicao, t.NomeTurma].map(norm);
  return ts.find(t => norm(t.IDTurma) === n) || ts.find(t => nomes(t).includes(n))
    || (l => l.length === 1 ? l[0] : null)(ts.filter(t => nomes(t).some(x => x && (x.startsWith(n) || x.includes(" " + n) || x.includes(n + " ")))));
}
function impConferir(o){
  const r = {_linha: o._linha, orig: o, prob: [], aviso: [], dados: {}}, P2 = IMP.padrao, dd = r.dados;
  const dt = impData(o.DataEvento); if(dt) dd.DataEvento = fd(dt); else r.prob.push(o.DataEvento ? "data “" + o.DataEvento + "” não reconhecida" : "falta a data");
  let ini = o.HoraInicio || "", fim = o.HoraFim || "";
  const faixa = String(ini).match(/^(.+?)\s*(?:às|as|a|-|–|até)\s*(.+)$/i); if(faixa && !fim){ ini = faixa[1]; fim = faixa[2]; }
  dd.HoraInicio = impHora(ini); dd.HoraFim = impHora(fim);
  dd.EventoDiaInteiro = /^(sim|s|x|true|1|dia inteiro)$/i.test(o.EventoDiaInteiro || "") || (!dd.HoraInicio && !dd.HoraFim) ? "Sim" : "Não";
  if(dd.EventoDiaInteiro === "Sim" && !dd.HoraInicio){ dd.HoraInicio = "00:00"; dd.HoraFim = "23:59"; }
  const tipoTxt = o._tipo || o.TipoEvento || P2.tipo, tp = (CALED.tipos || []).find(t => norm(t.TipoEvento) === norm(tipoTxt));
  if(tp) dd.TipoEvento = tp.TipoEvento; else r.prob.push(tipoTxt ? "tipo “" + tipoTxt + "” não existe nas Configurações" : "falta o tipo de evento");
  dd.TituloEvento = o.TituloEvento || dd.TipoEvento || ""; if(!o.TituloEvento) r.aviso.push("sem título (usei o tipo)");
  // curso e turma(s)
  let curso = o._curso ? (D.cursos || []).find(c => c.IDCurso === o._curso) : impCurso(o.IDCurso || P2.curso);
  const tTxt = (o._turma !== undefined ? [] : String(o.IDTurma || "").split(/\s*[;,\/]\s*/).filter(Boolean));
  let turmas = o._turma !== undefined ? (o._turma ? [(D.turmas || []).find(t => t.IDTurma === o._turma)].filter(Boolean) : []) : [];
  const naoAchou = [];
  tTxt.forEach(x => { const t = impTurma(x, curso && curso.IDCurso) || (!curso ? impTurma(x) : null); if(t) turmas.push(t); else naoAchou.push(x); });
  if(!tTxt.length && o._turma === undefined && P2.turma){ const t = (D.turmas || []).find(x => x.IDTurma === P2.turma); if(t) turmas.push(t); }
  if(!curso && turmas[0]) curso = (D.cursos || []).find(c => c.IDCurso === turmas[0].IDCurso);
  if(!curso) r.prob.push(o.IDCurso ? "curso “" + o.IDCurso + "” não encontrado" : "falta o curso");
  else { dd.IDCurso = curso.IDCurso; turmas = turmas.filter(t => t.IDCurso === curso.IDCurso || turmas.indexOf(t) > 0); }
  naoAchou.forEach(x => r.prob.push("turma “" + x + "” não encontrada" + (curso ? " no curso" : "")));
  if(turmas[0] && curso && turmas[0].IDCurso !== curso.IDCurso) r.prob.push("a turma não é deste curso");
  dd.IDTurma = turmas[0] ? turmas[0].IDTurma : ""; dd.IDTurmasVinculadas = turmas.slice(1).map(t => t.IDTurma).join(",");
  if(curso && !turmas.length && !naoAchou.length) r.aviso.push("sem turma: vale para o curso todo");
  // demais campos
  ["Professor", "LinkZoom", "InformacoesGerais"].forEach(k => { if(o[k]) dd[k] = o[k]; });
  const ehWP = dd.IDCurso === "WPLAY" || /^WPLAY/i.test(dd.IDTurma || "");
  dd.Modalidade = o.Modalidade || (ehWP ? "Hotmart" : "") || (tp && tp.Modalidade) || "";
  if(o.Suporte){ const q = (CALED.equipe || []).filter(x => String(o.Suporte).split(/[,;\/]\s*/).some(s => norm(s) === norm(x.IDEquipe) || norm(s) === norm(x.Nome)));
    if(q.length) dd.Suporte = q.map(x => x.IDEquipe).join(","); else r.aviso.push("suporte “" + o.Suporte + "” não está na Equipe"); }
  if(dd.LinkZoom && !/^https?:\/\//i.test(dd.LinkZoom)){ r.aviso.push("link sem http (ignorado)"); delete dd.LinkZoom; }
  // preparo pelas regras do tipo
  if(tp){ const p = calPreparoDoTipo(dd.TipoEvento, dd.Modalidade); if(p) Object.assign(dd, p); }
  return r;
}
function impConferirTudo(){
  const exist = IMP.existentes || [], chave = d => [d.DataEvento, norm(d.TituloEvento), d.IDCurso, d.HoraInicio || ""].join("|");
  const ja = new Map(exist.map(e => [[e.DataEvento ? fd(dataBR(e.DataEvento)) : "", norm(e.TituloEvento), e.IDCurso, hm(e.HoraInicio) || ""].join("|"), e.IDEvento]));
  const vistos = new Set();
  IMP.linhas = IMP.linhas.map(l => { const r = impConferir(l.orig); r.pular = l.pular;
    if(!r.prob.length){ const k = chave(r.dados); if(ja.has(k)) r.dup = "já está no calendário"; else if(vistos.has(k)) r.dup = "repetida no arquivo"; vistos.add(k); }
    r.st = r.prob.length ? "corrigir" : r.dup ? "existe" : "pronto"; return r; });
}

/* ---- tela ---- */
TELAS["cal-importar"] = async m => {
  await calEdInit(); await Promise.all([tabela("cursos"), tabela("turmas")]);
  LISTA = []; ABRIR = null;
  if(!CALED.edita){ m.innerHTML += '<div class="aviso">Para importar eventos é preciso a permissão <b>Editar o calendário</b>.</div>'; return; }
  if(IMP.resultado) return impTelaResultado(m);
  const cursos = (D.cursos || []).slice().sort((a, b) => String(a.NomeCurso).localeCompare(b.NomeCurso, "pt-BR"));
  const turmasP = (D.turmas || []).filter(t => t.IDCurso === IMP.padrao.curso);
  const opt = (l, v) => l.map(([k, n]) => '<option value="' + esc(k) + '"' + (k === v ? ' selected' : '') + '>' + esc(n) + '</option>').join("");
  let h = '<div class="imp-passos"><section class="tu-card"><h3>1. Traga os eventos</h3>'
    + '<p class="hint" style="margin-top:0">Copie as linhas da planilha (com a linha de títulos) e cole abaixo, ou envie o arquivo. Colunas reconhecidas: Data, Início, Fim, Dia inteiro, Tipo de evento, Título, Curso, Turma, Professor, Modalidade, Link, Suporte, Informações.</p>'
    + '<textarea id="imp-txt" rows="6" placeholder="Cole aqui (Ctrl+V)…" style="width:100%;font:inherit;font-size:13px;border:1px solid var(--line-strong);border-radius:11px;padding:9px 11px;background:var(--surface);color:var(--ink)"></textarea>'
    + '<div class="ag-acoes" style="margin-top:8px"><button class="btn primary" type="button" data-imp-ler="1">Conferir</button><label class="btn" style="cursor:pointer">Enviar arquivo (.xlsx ou .csv)<input type="file" id="imp-arq" accept=".xlsx,.xls,.csv,.txt" hidden></label><button class="btn" type="button" data-imp-modelo="1">Baixar modelo</button></div></section>'
    + '<section class="tu-card"><h3>2. Para todas as linhas</h3><p class="hint" style="margin-top:0">Usado só onde a coluna veio vazia. Útil para importar a agenda de uma turma inteira.</p><div class="pd-form"><div class="pd-g2">'
    + '<label>Curso<select data-imp-pad="curso"><option value="">— cada linha diz o seu —</option>' + opt(cursos.map(c => [c.IDCurso, c.NomeCurso]), IMP.padrao.curso) + '</select></label>'
    + '<label>Turma<select data-imp-pad="turma"' + (IMP.padrao.curso ? '' : ' disabled') + '><option value="">— nenhuma / cada linha diz —</option>' + opt(turmasP.map(t => [t.IDTurma, cursoTurma(t.IDTurma, t.IDCurso)]), IMP.padrao.turma) + '</select></label>'
    + '<label>Tipo de evento<select data-imp-pad="tipo"><option value="">— cada linha diz o seu —</option>' + opt([...new Set(CALED.tipos.map(t => t.TipoEvento))].map(t => [t, t]), IMP.padrao.tipo) + '</select></label>'
    + '</div></div></section></div>';
  if(IMP.linhas.length){
    const n = s => IMP.linhas.filter(l => l.st === s).length, prontas = IMP.linhas.filter(l => l.st === "pronto" && !l.pular);
    h += '<h2 class="sec">3. Confira antes de importar</h2>' + kpis([{n: "Prontas para importar", v: prontas.length, tom: "ok"}, {n: "Precisam de correção", v: n("corrigir"), tom: n("corrigir") ? "mau" : "ok"}, {n: "Já existem (não entram)", v: n("existe")}])
      + '<div class="tblw"><table class="dt imp"><thead><tr><th>Linha</th><th>Situação</th><th>Data e horário</th><th>Tipo</th><th>Título</th><th>Curso e turma</th><th>Observações</th></tr></thead><tbody>'
      + IMP.linhas.map((l, i) => { const d = l.dados, cor = l.st === "pronto" ? (l.pular ? "" : "v") : l.st === "existe" ? "" : "r";
          const precisaCurso = l.prob.some(p => /curso|turma/.test(p)), precisaTipo = l.prob.some(p => /tipo/.test(p));
          const cursoSel = '<select data-imp-curso="' + i + '"><option value="">Escolha o curso</option>' + opt(cursos.map(c => [c.IDCurso, c.NomeCurso]), d.IDCurso || "") + '</select>';
          const turmaSel = d.IDCurso ? '<select data-imp-turma="' + i + '"><option value="">Sem turma (curso todo)</option>' + opt((D.turmas || []).filter(t => t.IDCurso === d.IDCurso).map(t => [t.IDTurma, turmaNome(t.IDTurma)]), d.IDTurma || "") + '</select>' : '';
          return '<tr class="imp-' + l.st + (l.pular ? ' imp-pulada' : '') + '"><td class="n">' + l._linha + '</td>'
            + '<td>' + pill(l.st === "pronto" ? (l.pular ? "Não importar" : "Pronta") : l.st === "existe" ? "Já existe" : "Corrigir") + (l.st === "pronto" ? '<label class="chk" style="display:block;margin-top:4px;font-size:12px"><input type="checkbox" data-imp-pular="' + i + '"' + (l.pular ? '' : ' checked') + '> importar</label>' : '') + '</td>'
            + '<td>' + esc(d.DataEvento || "—") + '<div class="hint">' + esc(d.EventoDiaInteiro === "Sim" ? "dia inteiro" : [d.HoraInicio, d.HoraFim].filter(Boolean).join("–")) + '</div></td>'
            + '<td>' + (precisaTipo ? '<select data-imp-tipo="' + i + '"><option value="">Escolha</option>' + opt([...new Set(CALED.tipos.map(t => t.TipoEvento))].map(t => [t, t]), "") + '</select>' : esc(d.TipoEvento || "")) + '</td>'
            + '<td><b>' + esc(d.TituloEvento || "") + '</b>' + (d.Professor ? '<div class="hint">' + esc(d.Professor) + '</div>' : '') + '</td>'
            + '<td class="imp-ct">' + (precisaCurso ? cursoSel + turmaSel : esc(rotuloTurmas(d)) + ' <button type="button" class="tu-lk" data-imp-trocar="' + i + '">trocar</button>') + '</td>'
            + '<td>' + l.prob.map(p => '<div class="imp-p">✗ ' + esc(p) + '</div>').join("") + (l.dup ? '<div class="hint">' + esc(l.dup) + '</div>' : '') + l.aviso.map(a => '<div class="hint">• ' + esc(a) + '</div>').join("") + '</td></tr>'; }).join("")
      + '</tbody></table></div>'
      + '<div class="ag-acoes" style="margin-top:14px;align-items:center"><button class="btn primary" type="button" data-imp-gravar="1"' + (prontas.length ? '' : ' disabled') + '>Importar ' + prontas.length + ' evento(s)</button>'
      + '<label class="chk"><input type="checkbox" data-imp-dist="1"' + (IMP.dist ? ' checked' : '') + '> já distribuir as tarefas da equipe</label><button class="btn" type="button" data-imp-limpar="1">Começar de novo</button></div>'
      + '<p class="hint">Só entram as linhas “Pronta” marcadas. As linhas que precisam de correção podem ser ajustadas aqui ou na planilha (cole de novo).</p>';
  }
  m.innerHTML += h;
};
function impTelaResultado(m){
  const r = IMP.resultado;
  m.innerHTML += '<div class="tu-card" style="max-width:720px"><h3>✓ ' + r.ids.length + ' evento(s) importado(s)</h3><p>Lote <b>' + esc(r.lote) + '</b>' + (r.dist !== null ? ' · ' + r.dist + ' tarefa(s) distribuída(s)' : '') + (r.erroDist ? ' · <span class="hint">' + esc(r.erroDist) + '</span>' : '') + '</p>'
    + '<div class="ag-acoes"><a class="btn primary" href="#calendario">Ver no calendário</a><button class="btn" type="button" data-imp-novo="1">Importar mais</button><button class="btn" type="button" data-imp-desfazer="1" style="color:var(--critico-texto)">Desfazer esta importação</button></div></div>';
}
async function impCarregar(rows){
  const lin = impMapear(rows); if(!lin.length) throw new Error("Não achei linhas de eventos abaixo do cabeçalho.");
  calLimparCache(); IMP.existentes = await aba("CALENDARIO_GERAL");
  IMP.linhas = lin.map(o => ({orig: o})); impConferirTudo(); render(true);
}

document.addEventListener("click", async ev => {
  const b = ev.target.closest("[data-imp-ler],[data-imp-modelo],[data-imp-gravar],[data-imp-limpar],[data-imp-novo],[data-imp-desfazer],[data-imp-trocar],[data-imp-curso-ir],[data-imp-curso]"); if(!b || b.tagName === "SELECT") return;
  if(b.dataset.impCurso !== undefined && b.tagName === "A"){ IMP.padrao = {curso: b.dataset.impCurso, turma: "", tipo: ""}; IMP.linhas = []; IMP.resultado = null; if($("dlg").open) $("dlg").close(); return; }
  ev.preventDefault();
  try{
    if(b.dataset.impLer){ const t = $("imp-txt").value; if(!t.trim()) return alert("Cole as linhas da planilha primeiro."); await impCarregar(impParseTexto(t)); }
    else if(b.dataset.impModelo){ const csv = "\ufeff" + IMP_MODELO.map(r => r.map(c => /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c).join(";")).join("\r\n");
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], {type: "text/csv;charset=utf-8"})); a.download = "modelo-importar-eventos.csv"; a.click(); }
    else if(b.dataset.impLimpar || b.dataset.impNovo){ IMP.linhas = []; IMP.resultado = null; render(true); }
    else if(b.dataset.impTrocar){ const l = IMP.linhas[+b.dataset.impTrocar]; l.orig._curso = ""; l.orig._turma = undefined; l.orig.IDCurso = ""; l.orig.IDTurma = ""; impConferirTudo(); render(true); }
    else if(b.dataset.impGravar){ await impGravar(b); }
    else if(b.dataset.impDesfazer){ const r = IMP.resultado; if(!confirm("Apagar os " + r.ids.length + " eventos deste lote e as tarefas deles?")) return;
      const t = await sb.from("cora_evento_tarefas").delete().in("IDEvento", r.ids); if(t.error) throw t.error;
      const e = await sb.from("cora_calendario").delete().eq("OrigemLinha", r.lote); if(e.error) throw e.error;
      calLimparCache(); IMP.resultado = null; alert("Importação desfeita."); render(true); }
  }catch(err){ alert(err.message || err); }
});
document.addEventListener("change", async ev => {
  const t = ev.target;
  if(t.id === "imp-arq" && t.files[0]){ try{ await impCarregar(await impLerArquivo(t.files[0])); }catch(err){ alert(err.message || err); } return; }
  if(t.dataset.impPad){ IMP.padrao[t.dataset.impPad] = t.value; if(t.dataset.impPad === "curso") IMP.padrao.turma = ""; if(IMP.linhas.length) impConferirTudo(); render(true); return; }
  if(t.dataset.impDist){ IMP.dist = t.checked; return; }
  if(t.dataset.impPular !== undefined){ IMP.linhas[+t.dataset.impPular].pular = !t.checked; render(true); return; }
  const i = t.dataset.impCurso ?? t.dataset.impTurma ?? t.dataset.impTipo; if(i === undefined || t.tagName !== "SELECT") return;
  const o = IMP.linhas[+i].orig;
  if(t.dataset.impCurso !== undefined){ o._curso = t.value; o._turma = ""; }
  if(t.dataset.impTurma !== undefined){ o._curso = o._curso || IMP.linhas[+i].dados.IDCurso; o._turma = t.value; }
  if(t.dataset.impTipo !== undefined) o._tipo = t.value;
  impConferirTudo(); render(true);
});
async function impGravar(b){
  const ok = IMP.linhas.filter(l => l.st === "pronto" && !l.pular); if(!ok.length) return;
  const agora = new Date(), lote = "IMP-" + iso(agora).replace(/-/g, "") + "-" + String(agora.getHours()).padStart(2, "0") + String(agora.getMinutes()).padStart(2, "0") + "-" + ((EU && EU.email) || "").split("@")[0];
  const quem = ((EU && EU.email) || "").split("@")[0];
  const linhas = ok.map(l => Object.assign({StatusEvento: "Planejado", OrigemAba: "Importação Cora Wainer", OrigemLinha: lote, LoginResponsavel: quem}, l.dados));
  b.disabled = true; b.textContent = "Importando…";
  const {data, error} = await sb.from("cora_calendario").insert(linhas).select("IDEvento");
  if(error){ b.disabled = false; b.textContent = "Importar " + ok.length + " evento(s)"; throw new Error("Nada foi importado: " + error.message.replace(/^VINCULO: /, "")); }
  const ids = data.map(x => x.IDEvento); let dist = null, erroDist = "";
  if(IMP.dist){ dist = 0; b.textContent = "Distribuindo tarefas…";
    for(const id of ids){ const r = await sb.rpc("cora_cal_gerar_tarefas", {p_modo: "evento", p_evento: id, p_simular: false}); if(r.error){ erroDist = "algumas tarefas não foram distribuídas: " + r.error.message; break; } dist += r.data.gravadas || 0; } }
  calLimparCache(); IMP.linhas = []; IMP.resultado = {lote, ids, dist, erroDist}; render(true);
}
