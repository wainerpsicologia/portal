/* Pesquisar e exportar (relatórios da equipe).
   A pessoa escolhe uma fonte de dados (só as que a permissão dela libera), filtra, escolhe colunas e baixa a lista em planilha (CSV para o Excel).
   Banco: rel_catalogo, rel_consultar, rel_valores, rel_salvar, rel_excluir (supabase/sql/relatorios.sql). Cada exportação fica registrada em rel_exportacoes. */
(function(){
"use strict";
const P = window.Portal, sb = P.sb, esc = P.esc, $ = id => document.getElementById(id);
const S = {eu: null, cat: null, setor: "", fonte: null, cfg: null, res: null, carregando: false, erro: null, salvo: null, vals: {}, feito: false};
const PAL = ["var(--dado-1)", "var(--dado-2)", "var(--dado-4)", "var(--dado-3)", "var(--dado-5)"];
const OPS = {
  texto: [["em", "é um destes"], ["contem", "contém"], ["igual", "é igual a"], ["comeca", "começa com"], ["fora", "não é nenhum destes"], ["nao_contem", "não contém"], ["diferente", "é diferente de"], ["preenchido", "está preenchido"], ["vazio", "está vazio"]],
  numero: [["maior", "maior ou igual a"], ["menor", "menor ou igual a"], ["entre", "entre"], ["igual", "igual a"], ["preenchido", "está preenchido"], ["vazio", "está vazio"]],
  data: [["entre", "entre"], ["maior", "a partir de"], ["menor", "até"], ["ultimos_dias", "nos últimos … dias"], ["proximos_dias", "nos próximos … dias"], ["este_mes", "neste mês"], ["mes_passado", "no mês passado"], ["preenchido", "está preenchido"], ["vazio", "está vazio"]],
  sim_nao: [["sim", "sim"], ["nao", "não"]]
};
// sugestões prontas (só aparecem para quem tem a fonte)
const SUGESTOES = [
  {fonte: "alunos_matriculas", nome: "Alunos com matrícula ativa", d: "Nome, contato, curso e turma de quem está ativo.", cfg: {filtros: [{col: "Status da matrícula", op: "em", vals: ["Ativa"]}], colunas: ["Aluno", "E-mail", "Telefone", "Curso", "Turma", "Data de entrada", "Fim do acesso"]}},
  {fonte: "alunos_matriculas", nome: "Acesso vencendo nos próximos 30 dias", d: "Para avisar e oferecer renovação.", cfg: {filtros: [{col: "Status da matrícula", op: "em", vals: ["Ativa"]}, {col: "Fim do acesso", op: "proximos_dias", val: "30"}], colunas: ["Aluno", "E-mail", "Telefone", "Curso", "Turma", "Fim do acesso"], ordem: {col: "Fim do acesso"}}},
  {fonte: "engajamento", nome: "Alunos sem acessar o Moodle há mais de 15 dias", d: "Risco de evasão: contato do educacional.", cfg: {filtros: [{col: "Dias sem acesso", op: "maior", val: "15"}], colunas: ["Aluno", "E-mail", "Telefone", "Curso", "Turma", "% de conclusão", "Último acesso", "Dias sem acesso"], ordem: {col: "Dias sem acesso", desc: true}}},
  {fonte: "titulos", nome: "Parcelas vencidas nos últimos 30 dias", d: "Quem cobrar agora, com valor e contato.", cfg: {filtros: [{col: "Situação", op: "em", vals: ["Vencido"]}, {col: "Vencimento", op: "ultimos_dias", val: "30"}], colunas: ["Aluno", "CPF", "E-mail", "Curso", "Parcela", "De", "Vencimento", "Valor previsto"], ordem: {col: "Vencimento"}}},
  {fonte: "alunos_matriculas", nome: "Cancelamentos e trancamentos do mês", d: "Todas as saídas do mês, com curso, turma, data e motivo. Troque o mês no filtro \"Data da saída\".", cfg: {filtros: [{col: "Data da saída", op: "este_mes"}], colunas: ["Aluno", "CPF", "E-mail", "Telefone", "Curso", "Turma", "Saída", "Data da saída", "Motivo do cancelamento"], ordem: {col: "Data da saída"}}},
  {fonte: "contatos_relacionamento", nome: "Contatos com alunos no mês", d: "Todos os contatos feitos com alunos no mês (Quem chamar e CORA): quem fez, por onde, o assunto e como foi.", cfg: {filtros: [{col: "Data", op: "este_mes"}], colunas: ["Data", "Hora", "Aluno", "Curso", "Turma", "Feito por", "Canal", "Assuntos tratados", "Motivo do contato", "Resultado", "Motivo do aluno", "Observação", "Retornar em", "Telefone", "E-mail"], ordem: {col: "Data", desc: true}}},
  {fonte: "movimentacoes", nome: "Movimentações do mês", d: "Cancelamentos, trancamentos, transferências e retenções pedidos no mês, com o status de cada um.", cfg: {filtros: [{col: "Solicitada em", op: "este_mes"}], colunas: ["Aluno", "Curso", "Turma", "Tipo", "Solicitada em", "Status", "Concluída em", "Motivo", "Solução da retenção", "Transferido para", "Responsável"], ordem: {col: "Solicitada em"}}},
  {fonte: "movimentacoes", nome: "Cancelamentos do mês passado", d: "Com motivo e responsável.", cfg: {filtros: [{col: "Tipo", op: "contem", val: "cancel"}, {col: "Solicitada em", op: "mes_passado"}], colunas: ["Aluno", "Curso", "Turma", "Solicitada em", "Status", "Motivo", "Responsável"]}},
  {fonte: "vendas", nome: "Vendas deste mês", d: "Por consultora, curso, valor e forma de pagamento.", cfg: {filtros: [{col: "Data", op: "este_mes"}], colunas: ["Data", "Consultora", "Curso", "Aluno", "Valor", "Forma de pagamento", "Origem"], ordem: {col: "Data", desc: true}}},
  {fonte: "leads", nome: "Leads dos últimos 7 dias", d: "Produto, origem e consultora de cada lead.", cfg: {filtros: [{col: "Entrada", op: "ultimos_dias", val: "7"}], colunas: ["Entrada", "Nome", "Telefone", "Produto", "Origem", "Consultora", "Situação"], ordem: {col: "Entrada", desc: true}}},
  {fonte: "clinica_pacientes", nome: "Pacientes ativos sem sessão marcada", d: "Para a equipe da clínica retomar o contato.", cfg: {filtros: [{col: "Status", op: "contem", val: "ativ"}, {col: "Próxima sessão", op: "vazio"}], colunas: ["Paciente", "Telefone", "E-mail", "Psicólogo de referência", "Última sessão"], ordem: {col: "Última sessão"}}}
];

function toast(t){ const el = $("rl-toast"); el.textContent = t; el.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => el.hidden = true, 3200); }
const fonteDe = id => (S.cat.fontes || []).find(f => f.id === id);
const corDe = id => PAL[Math.max(0, (S.cat.fontes || []).findIndex(f => f.id === id)) % PAL.length];
const novoCfg = f => ({filtros: [], colunas: null, busca: "", ordem: null});
const dinheiro = n => /valor|recebido|em aberto|vencido|contratado|taxa/i.test(n);
function fmt(v, c){
  if(v === null || v === undefined || v === "") return "";
  if(c.tipo === "data"){ const s = String(v); if(/^\d{4}-\d{2}-\d{2}$/.test(s)){ const [a, m, d] = s.split("-"); return d + "/" + m + "/" + a; }
    const d = new Date(s); return isNaN(d) ? s : d.toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit"}); }
  if(c.tipo === "numero"){ const n = +v; return dinheiro(c.nome) ? n.toLocaleString("pt-BR", {style: "currency", currency: "BRL"}) : n.toLocaleString("pt-BR", {maximumFractionDigits: 2}); }
  if(c.tipo === "sim_nao") return v ? "Sim" : "Não";
  return String(v);
}
function fmtCsv(v, c){
  if(v === null || v === undefined) return "";
  if(c.tipo === "numero") return String(v).replace(".", ",");
  return fmt(v, c);
}

/* ---------- telas ---------- */
function nav(){
  const n = {base: "../", eu: S.eu, setor: S.setor, pagina: S.setor + ".relatorios_listas", sub: []};
  if(!S.feito){ P.shell(n); S.feito = true; } else P.shellAtualizar(n);
}
function render(){
  nav();
  const m = $("main"), Set = P.SETORES.find(s => s.id === S.setor) || {nome: ""};
  let h = '<nav class="crumbs"><a href="../">Início</a><span>›</span>' + (Set.nome ? '<a href="../#' + esc(S.setor) + '">' + esc(Set.nome) + '</a><span>›</span>' : '') + '<span>Pesquisar e exportar</span></nav>';
  if(S.erro && !S.cat){ m.innerHTML = h + '<div class="empty">Não consegui abrir os relatórios: ' + esc(S.erro) + '</div>'; return; }
  if(!S.cat){ m.innerHTML = h + '<p class="em">Carregando…</p>'; return; }
  if(!S.cat.fontes.length){ m.innerHTML = h + '<div class="empty">Você ainda não tem acesso a nenhuma base para pesquisar. Peça para um supervisor liberar as telas do seu setor.</div>'; return; }
  m.innerHTML = h + (S.fonte ? telaMontar() : telaInicio());
  if(S.fonte) pintarResultado();
}
function telaInicio(){
  const doSetor = f => S.setor === "diretoria" || f.setor === S.setor;
  const minhas = S.cat.fontes.filter(doSetor), outras = S.cat.fontes.filter(f => !doSetor(f));
  const salvos = S.cat.salvos || [];
  const sug = SUGESTOES.filter(x => fonteDe(x.fonte)).sort((a, b) => (doSetor(fonteDe(b.fonte)) ? 1 : 0) - (doSetor(fonteDe(a.fonte)) ? 1 : 0));
  const cartaoFonte = f => '<button type="button" class="rl-fonte" data-fonte="' + esc(f.id) + '" style="--k:' + corDe(f.id) + '"><span class="rl-fic">' + P.icon(f.icone || "chart") + '</span><span class="rl-ftx"><b>' + esc(f.nome) + '</b><small>' + esc(f.descricao || "") + '</small><em>' + f.colunas.length + ' colunas · ' + esc(P.nomeSetor(f.setor) || f.setor) + '</em></span></button>';
  const vis = {eu: ["user", "Só eu"], setor: ["users", "Meu setor"], empresa: ["sparkle", "Empresa toda"]};
  return '<section class="rl-hero">' + P.icon("busca") + '<div><h1>Pesquisar e exportar</h1><p>Monte a lista que você precisa: escolha uma base, filtre do jeito que quiser, escolha as colunas e baixe em planilha. Você só vê as bases que o seu acesso libera.</p></div></section>'
    + (salvos.length ? '<h2 class="rl-sec">' + P.icon("note") + 'Relatórios salvos<small>seus e os compartilhados com você</small></h2><div class="rl-salvos">' + salvos.map(s => { const f = fonteDe(s.fonte) || {};
        return '<div class="rl-salvo" style="--k:' + corDe(s.fonte) + '"><button type="button" data-abrir-salvo="' + esc(s.id) + '"><b>' + esc(s.nome) + '</b><small>' + esc(s.descricao || f.nome || "") + '</small><em>' + P.icon(vis[s.visibilidade][0]) + vis[s.visibilidade][1] + (s.meu ? '' : ' · de ' + esc((s.dono_nome || s.dono).split(" ")[0])) + '</em></button>'
          + (s.meu ? '<button type="button" class="rl-x" data-excluir-salvo="' + esc(s.id) + '" title="Excluir" aria-label="Excluir ' + esc(s.nome) + '">×</button>' : '') + '</div>'; }).join("") + '</div>' : '')
    + (podeBase() ? '<div class="rl-base"><div><b>' + P.icon("grid") + 'Base completa</b><p>Todos os dados de alunos, matrículas, contratos, títulos, pagamentos e renegociações, com todas as colunas, numa planilha com uma aba para cada base.</p></div><button type="button" class="btn primary" data-base-completa>Exportar base completa</button></div>' : '')
    + (sug.length ? '<h2 class="rl-sec">' + P.icon("sparkle") + 'Sugestões para começar<small>abre pronto; dá para mudar tudo</small></h2><div class="rl-sug">' + sug.map(x => '<button type="button" data-sug="' + SUGESTOES.indexOf(x) + '" style="--k:' + corDe(x.fonte) + '"><b>' + esc(x.nome) + '</b><small>' + esc(x.d) + '</small><em>' + esc(fonteDe(x.fonte).nome) + '</em></button>').join("") + '</div>' : '')
    + '<h2 class="rl-sec">' + P.icon("grid") + 'Ou comece do zero: escolha a base</h2><div class="rl-fontes">' + (minhas.length ? minhas : outras).map(cartaoFonte).join("") + '</div>'
    + (minhas.length && outras.length ? '<h3 class="rl-sub">Outras bases que você também pode usar</h3><div class="rl-fontes">' + outras.map(cartaoFonte).join("") + '</div>' : '');
}
/* ---------- Base completa (permissão relatorios.base_completa) ---------- */
const BASES = [
  {id: "alunos", aba: "Alunos", partes: ["alunos"]},
  {id: "matriculas", aba: "Matrículas", partes: ["matriculas"]},
  {id: "contratos", aba: "Contratos", partes: ["contratos"]},
  {id: "titulos", aba: "Títulos", partes: ["titulos", "titulos_quitados"]},
  {id: "pagamentos", aba: "Pagamentos", partes: ["pagamentos", "pagamentos_quitados"]},
  {id: "renegociacoes", aba: "Renegociações", partes: ["renegociacoes"]}
];
const podeBase = () => P.tem((S.eu && S.eu.permissoes) || [], "relatorios.base_completa");
let baseOcupada = false;
async function abrirBaseCompleta(){
  let d = document.getElementById("rl-dlg-base");
  if(!d){ d = document.createElement("dialog"); d.id = "rl-dlg-base"; d.className = "rl-dlg"; document.body.appendChild(d); }
  d.innerHTML = '<form method="dialog" class="rl-bf"><h2>Exportar base completa</h2><p class="rl-bh">Escolha as bases. Cada uma vira uma aba da planilha, com todas as colunas. Pode levar alguns minutos: deixe esta aba aberta até terminar.</p>'
    + '<div class="rl-bl">' + BASES.map(b => '<label><input type="checkbox" name="b" value="' + b.id + '" checked> <span>' + b.aba + '</span><small data-tot="' + b.id + '">…</small></label>').join("") + '</div>'
    + '<p class="rl-bh rl-lgpd">' + P.icon("alert") + 'A planilha tem CPF, contatos e dados financeiros de todos os alunos. Guarde só pelo tempo necessário, não envie por WhatsApp ou e-mail pessoal e apague depois de usar. A exportação fica registrada.</p>'
    + '<div class="rl-bp" hidden><div class="rl-bbar"><i style="width:0%"></i></div><small></small></div>'
    + '<div class="rl-bfoot"><button class="btn" type="button" data-base-fechar>Fechar</button><button class="btn primary" type="button" data-base-gerar>Gerar planilha (.xlsx)</button></div></form>';
  d.showModal();
  try{ const {data} = await sb.rpc("rel_base_totais"); if(data) Object.entries(data).forEach(([k, v]) => { const el = d.querySelector('[data-tot="' + k + '"]'); if(el) el.textContent = Number(v).toLocaleString("pt-BR") + " linhas"; }); }catch(_){}
}
function carregarXlsx(){
  if(window.XLSX) return Promise.resolve();
  return new Promise((ok, erro) => { const sc = document.createElement("script"); sc.src = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"; sc.onload = ok; sc.onerror = () => erro(new Error("Não consegui carregar o gerador de planilhas.")); document.head.appendChild(sc); });
}
async function gerarBase(){
  if(baseOcupada) return; baseOcupada = true;
  const d = document.getElementById("rl-dlg-base"), escolhidas = [...d.querySelectorAll('input[name=b]:checked')].map(i => i.value);
  const bp = d.querySelector(".rl-bp"), bar = bp.querySelector("i"), txt = bp.querySelector("small"), bt = d.querySelector("[data-base-gerar]");
  if(!escolhidas.length){ baseOcupada = false; return; }
  bp.hidden = false; bt.disabled = true;
  const tot = {}; d.querySelectorAll("[data-tot]").forEach(el => tot[el.dataset.tot] = parseInt(el.textContent.replace(/\D/g, "")) || 0);
  const totalGeral = escolhidas.reduce((a, k) => a + (tot[k] || 0), 0) || 1;
  let feitas = 0;
  try{
    await carregarXlsx();
    const wb = XLSX.utils.book_new(), resumo = [["Base", "Linhas"]];
    for(const id of escolhidas){
      const b = BASES.find(x => x.id === id); let cab = null; const linhas = [];
      for(const parte of b.partes){
        let depois = null;
        for(;;){
          const {data, error} = await sb.rpc("rel_base_pagina", {p_base: parte, p_depois: depois, p_limite: 5000});
          if(error) throw new Error(error.message);
          const l = (data && data.linhas) || [];
          for(const r of l){
            delete r.k;
            if(!cab){ cab = Object.keys(r); }
            linhas.push(cab.map(c => { const v = r[c]; return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(v + "T12:00:00") : (v && typeof v === "object" ? JSON.stringify(v) : v); }));
          }
          feitas += l.length;
          bar.style.width = Math.min(100, Math.round(feitas / totalGeral * 100)) + "%";
          txt.textContent = b.aba + ": " + linhas.length.toLocaleString("pt-BR") + " linhas…";
          if(l.length < 5000 || !data.ultimo) break;
          depois = data.ultimo;
        }
      }
      const ws = XLSX.utils.aoa_to_sheet([cab || ["Sem dados"]].concat(linhas), {cellDates: true, dateNF: "dd/mm/yyyy"});
      if(cab) ws["!autofilter"] = {ref: XLSX.utils.encode_range({s: {r: 0, c: 0}, e: {r: linhas.length, c: cab.length - 1}})};
      XLSX.utils.book_append_sheet(wb, ws, b.aba);
      resumo.push([b.aba, linhas.length]);
    }
    resumo.push([], ["Gerado em", new Date().toLocaleString("pt-BR")], ["Por", (S.eu && S.eu.email) || ""], ["Atenção", "Dados pessoais e financeiros: uso interno, apague depois de usar (Política de uso interno, seção 6)."]);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(resumo), "Sobre");
    txt.textContent = "Montando o arquivo…";
    await new Promise(r => setTimeout(r, 30));
    const hoje = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, "Base completa Wainer " + hoje + ".xlsx", {compression: true});
    bar.style.width = "100%"; txt.textContent = "Pronto! " + feitas.toLocaleString("pt-BR") + " linhas exportadas.";
  }catch(e){ txt.textContent = "Não deu certo: " + (e.message || e); }
  bt.disabled = false; baseOcupada = false;
}

function telaMontar(){
  const f = S.fonte, c = S.cfg, cols = f.colunas, sel = c.colunas || cols.map(x => x.nome);
  let h = '<div class="rl-topo"><button type="button" class="btn sm" data-voltar>‹ Bases</button><span class="rl-fic sm" style="--k:' + corDe(f.id) + '">' + P.icon(f.icone || "chart") + '</span><div><h1>' + esc(S.salvo ? S.salvo.nome : f.nome) + '</h1><p>' + esc(S.salvo ? f.nome + (S.salvo.descricao ? ' · ' + S.salvo.descricao : '') : f.descricao) + '</p></div></div>'
    + '<div class="rl-grid"><aside class="rl-ctl">'
    + '<label class="rl-busca">' + P.icon("busca") + '<input type="search" id="rl-busca" placeholder="Procurar em tudo (nome, e-mail, curso…)" value="' + esc(c.busca || "") + '"></label>'
    + '<section class="rl-box"><h3>' + P.icon("activity") + 'Filtros</h3><div id="rl-filtros">' + c.filtros.map(filtroHtml).join("") + '</div>'
    + '<button type="button" class="btn sm" data-add-filtro>+ Adicionar filtro</button>' + (c.filtros.length ? '' : '<p class="rl-dica">Sem filtro, vem a base toda. Ex.: Status da matrícula é "Ativa" e Curso contém "TCC".</p>') + '</section>'
    + '<section class="rl-box"><h3>' + P.icon("grid") + 'Colunas<small>' + sel.length + ' de ' + cols.length + '</small></h3><div class="rl-cols">' + cols.map(x => '<label><input type="checkbox" data-col="' + esc(x.nome) + '"' + (sel.includes(x.nome) ? ' checked' : '') + '>' + esc(x.nome) + '</label>').join("") + '</div>'
    + '<div class="rl-mini"><button type="button" class="lk" data-cols="todas">todas</button> · <button type="button" class="lk" data-cols="nenhuma">nenhuma</button></div></section>'
    + '<section class="rl-box"><h3>' + P.icon("stairs") + 'Ordenar por</h3><div class="rl-row"><select id="rl-ordem"><option value="">padrão</option>' + cols.map(x => '<option' + (c.ordem && c.ordem.col === x.nome ? ' selected' : '') + '>' + esc(x.nome) + '</option>').join("") + '</select>'
    + '<select id="rl-ordem-d"><option value="0">crescente</option><option value="1"' + (c.ordem && c.ordem.desc ? ' selected' : '') + '>decrescente</option></select></div></section>'
    + '</aside><section class="rl-res"><div class="rl-acoes"><span id="rl-total" class="rl-total"></span><span class="sp"></span>'
    + '<button type="button" class="btn sm" data-salvar>' + P.icon("note") + (S.salvo && S.salvo.meu ? 'Salvar alterações' : 'Salvar relatório') + '</button>'
    + '<button type="button" class="btn sm primary" data-exportar>' + P.icon("baixar") + 'Baixar planilha</button></div><div id="rl-tab" class="rl-tab"></div></section></div>';
  return h;
}
function filtroHtml(fl, i){
  const f = S.fonte, col = f.colunas.find(x => x.nome === fl.col) || f.colunas[0], ops = OPS[col.tipo] || OPS.texto;
  let v = '';
  if(["contem", "nao_contem", "comeca", "igual", "diferente"].includes(fl.op) && col.tipo === "texto") v = '<input type="text" data-f="val" value="' + esc(fl.val || "") + '" placeholder="digite…">';
  else if(["em", "fora"].includes(fl.op)) v = valoresHtml(fl, i);
  else if(["ultimos_dias", "proximos_dias"].includes(fl.op)) v = '<input type="number" min="1" data-f="val" value="' + esc(fl.val || "30") + '"> <span class="rl-u">dias</span>';
  else if(fl.op === "entre") v = col.tipo === "data" ? '<input type="date" data-f="val" value="' + esc(fl.val || "") + '"><span class="rl-u">e</span><input type="date" data-f="val2" value="' + esc(fl.val2 || "") + '">'
    : '<input type="text" inputmode="decimal" data-f="val" value="' + esc(fl.val || "") + '"><span class="rl-u">e</span><input type="text" inputmode="decimal" data-f="val2" value="' + esc(fl.val2 || "") + '">';
  else if(["maior", "menor", "igual"].includes(fl.op)) v = col.tipo === "data" ? '<input type="date" data-f="val" value="' + esc(fl.val || "") + '">' : '<input type="text" inputmode="decimal" data-f="val" value="' + esc(fl.val || "") + '" placeholder="ex.: 1.500,00">';
  return '<div class="rl-f" data-i="' + i + '"><div class="rl-row"><select data-f="col">' + f.colunas.map(x => '<option' + (x.nome === col.nome ? ' selected' : '') + '>' + esc(x.nome) + '</option>').join("") + '</select>'
    + '<button type="button" class="rl-x" data-rm="' + i + '" aria-label="Tirar filtro">×</button></div>'
    + '<select data-f="op">' + ops.map(([k, n]) => '<option value="' + k + '"' + (k === fl.op ? ' selected' : '') + '>' + n + '</option>').join("") + '</select>'
    + (v ? '<div class="rl-fv">' + v + '</div>' : '') + '</div>';
}
function valoresHtml(fl, i){
  const k = S.fonte.id + "|" + fl.col, l = S.vals[k], marcados = fl.vals || [];
  if(!l){ carregarValores(fl.col, i); return '<p class="rl-u">Carregando opções…</p>'; }
  if(!l.length) return '<p class="rl-u">Sem opções para listar: use "contém".</p>';
  return '<div class="rl-vals">' + l.map(([x, n]) => '<label><input type="checkbox" data-f="vals" value="' + esc(x) + '"' + (marcados.includes(x) ? ' checked' : '') + '><span>' + esc(x) + '</span><em>' + n.toLocaleString("pt-BR") + '</em></label>').join("") + '</div>'
    + (l.length >= 60 ? '<p class="rl-u">Mostrando os 60 mais comuns. Para outros, use "contém".</p>' : '');
}
async function carregarValores(col, i){
  const k = S.fonte.id + "|" + col; if(S.vals[k] || carregarValores[k]) return; carregarValores[k] = true;
  const {data, error} = await sb.rpc("rel_valores", {p_fonte: S.fonte.id, p_col: col}); carregarValores[k] = false;
  S.vals[k] = error ? [] : (data || []);
  // se muitos valores diferentes, o melhor é "contém"
  const fl = S.cfg.filtros[i]; if(fl && fl.col === col && fl.op === "em" && !(fl.vals || []).length && S.vals[k].length >= 60) fl.op = "contem";
  pintarFiltros();
}
function pintarFiltros(){ const b = $("rl-filtros"); if(b) b.innerHTML = S.cfg.filtros.map(filtroHtml).join(""); }

async function consultar(){
  if(!S.fonte) return;
  const meu = ++consultar.n; S.carregando = true; pintarResultado();
  const {data, error} = await sb.rpc("rel_consultar", {p_fonte: S.fonte.id, p_config: S.cfg, p_limite: 200});
  if(meu !== consultar.n) return;
  S.carregando = false; S.res = error ? {erro: error.message} : data; pintarResultado();
}
consultar.n = 0;
function pintarResultado(){
  const tb = $("rl-tab"), tt = $("rl-total"); if(!tb) return;
  const r = S.res;
  if(S.carregando && !r){ tb.innerHTML = '<p class="em rl-pad">Pesquisando…</p>'; return; }
  if(!r){ tb.innerHTML = ''; return; }
  tb.classList.toggle("ocupado", S.carregando);
  if(r.erro){ tt.textContent = ""; tb.innerHTML = '<div class="empty rl-pad">' + esc(r.erro) + '</div>'; return; }
  tt.innerHTML = '<b>' + r.total.toLocaleString("pt-BR") + '</b> ' + (r.total === 1 ? "registro" : "registros") + (r.total > r.linhas.length ? '<small>mostrando ' + r.linhas.length + '; a planilha leva tudo</small>' : '');
  if(!r.linhas.length){ tb.innerHTML = '<div class="empty rl-pad">Nada encontrado com esses filtros.</div>'; return; }
  const oc = S.cfg.ordem || {};
  tb.innerHTML = '<table><thead><tr>' + r.colunas.map(c => '<th class="' + c.tipo + '"><button type="button" data-ord="' + esc(c.nome) + '">' + esc(c.nome) + (oc.col === c.nome ? (oc.desc ? ' ↓' : ' ↑') : '') + '</button></th>').join("") + '</tr></thead><tbody>'
    + r.linhas.map(l => '<tr>' + l.map((v, i) => '<td class="' + r.colunas[i].tipo + '">' + esc(fmt(v, r.colunas[i])) + '</td>').join("") + '</tr>').join("") + '</tbody></table>';
}
const consultarDepois = () => { clearTimeout(consultarDepois.t); consultarDepois.t = setTimeout(consultar, 450); };

/* ---------- abrir, salvar, exportar ---------- */
function abrirFonte(id, cfg, salvo){
  const f = fonteDe(id); if(!f) return;
  S.fonte = f; S.cfg = Object.assign(novoCfg(f), JSON.parse(JSON.stringify(cfg || {}))); S.salvo = salvo || null; S.res = null;
  (S.cfg.filtros || []).forEach(fl => { const c = f.colunas.find(x => x.nome === fl.col); if(!c) fl.col = f.colunas[0].nome; });
  history.pushState({rl: 1}, "", "#" + S.setor + "/" + id); render(); scrollTo(0, 0); consultar();
}
async function exportar(b){
  b.disabled = true; const t0 = b.innerHTML; b.textContent = "Preparando…";
  const {data, error} = await sb.rpc("rel_consultar", {p_fonte: S.fonte.id, p_config: S.cfg, p_limite: 50000, p_exportar: "csv"});
  b.disabled = false; b.innerHTML = t0;
  if(error){ toast(error.message); return; }
  const cols = data.colunas, q = s => '"' + String(s).replace(/"/g, '""') + '"';
  const csv = "﻿" + cols.map(c => q(c.nome)).join(";") + "\r\n" + data.linhas.map(l => l.map((v, i) => q(fmtCsv(v, cols[i]))).join(";")).join("\r\n");
  const nome = ((S.salvo ? S.salvo.nome : S.fonte.nome) + " " + new Date().toLocaleDateString("pt-BR").replace(/\//g, "-")).replace(/[^\p{L}\p{N} ._-]/gu, "").trim() + ".csv";
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], {type: "text/csv;charset=utf-8"})); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast(data.linhas.length.toLocaleString("pt-BR") + " linhas baixadas" + (data.total > data.linhas.length ? " (limite de 50 mil; filtre mais para levar o resto)" : "") + ".");
}
function dlgSalvar(){
  const d = $("rl-dlg"), s = S.salvo && S.salvo.meu ? S.salvo : null;
  d.innerHTML = '<form class="rl-form" method="dialog"><h2>' + (s ? "Salvar alterações" : "Salvar relatório") + '</h2><p>Fica guardado com a base, os filtros e as colunas. Os dados são sempre os de agora quando abrir.</p>'
    + '<label>Nome<input name="nome" required value="' + esc(s ? s.nome : "") + '" placeholder="Ex.: Ativos da Pós em TCC"></label>'
    + '<label>Para que serve (opcional)<input name="descricao" value="' + esc(s ? s.descricao || "" : "") + '"></label>'
    + '<fieldset><legend>Quem pode usar</legend>' + [["eu", "Só eu"], ["setor", "Meu setor"], ["empresa", "Empresa toda"]].map(([k, n]) => '<label class="rl-rad"><input type="radio" name="vis" value="' + k + '"' + ((s ? s.visibilidade : "eu") === k ? ' checked' : '') + '>' + n + '</label>').join("")
    + '<small>Quem não tem acesso a esta base não vê o relatório, mesmo compartilhado.</small></fieldset>'
    + '<div class="rl-row end"><button type="button" class="btn" data-fechar>Cancelar</button>' + (s ? '<button type="button" class="btn" data-salvar-novo>Salvar como novo</button>' : '') + '<button type="submit" class="btn primary">Salvar</button></div></form>';
  d.showModal();
  const f = d.querySelector("form");
  const enviar = async novo => { if(!f.nome.value.trim()){ f.nome.focus(); return; }
    const {data, error} = await sb.rpc("rel_salvar", {p: {id: novo || !s ? null : s.id, nome: f.nome.value, descricao: f.descricao.value, fonte: S.fonte.id, config: S.cfg, visibilidade: f.vis.value}});
    if(error){ toast(error.message); return; } d.close(); toast("Relatório salvo.");
    await carregar(); S.salvo = (S.cat.salvos || []).find(x => x.id === data.id) || null; render(); };
  f.addEventListener("submit", e => { e.preventDefault(); enviar(false); });
  const nv = d.querySelector("[data-salvar-novo]"); if(nv) nv.onclick = () => enviar(true);
  d.querySelector("[data-fechar]").onclick = () => d.close();
}

/* ---------- eventos ---------- */
document.addEventListener("click", async e => {
  const t = e.target; if(!t.closest) return;
  if(t.closest("[data-base-gerar]")){ gerarBase(); return; }
  if(t.closest("[data-base-fechar]")){ if(!baseOcupada) document.getElementById("rl-dlg-base").close(); return; }
  if(!t.closest("#main")) return;
  const fo = t.closest("[data-fonte]"); if(fo){ abrirFonte(fo.dataset.fonte); return; }
  if(t.closest("[data-base-completa]")){ abrirBaseCompleta(); return; }
  const sg = t.closest("[data-sug]"); if(sg){ const x = SUGESTOES[+sg.dataset.sug]; abrirFonte(x.fonte, x.cfg, {nome: x.nome, descricao: x.d, sugestao: true}); return; }
  const as = t.closest("[data-abrir-salvo]"); if(as){ const s = S.cat.salvos.find(x => x.id === as.dataset.abrirSalvo); if(s) abrirFonte(s.fonte, s.config, s); return; }
  const ex = t.closest("[data-excluir-salvo]"); if(ex){ if(ex.dataset.ok !== "1"){ ex.dataset.ok = "1"; ex.textContent = "excluir?"; setTimeout(() => { if(ex.isConnected){ ex.dataset.ok = ""; ex.textContent = "×"; } }, 3000); return; }
    const {error} = await sb.rpc("rel_excluir", {p_id: ex.dataset.excluirSalvo}); if(error){ toast(error.message); return; } toast("Relatório excluído."); await carregar(); render(); return; }
  if(t.closest("[data-voltar]")){ S.fonte = null; S.salvo = null; history.pushState(null, "", "#" + S.setor); render(); return; }
  if(t.closest("[data-add-filtro]")){ const c = S.fonte.colunas.find(x => x.tipo === "texto") || S.fonte.colunas[0]; S.cfg.filtros.push({col: c.nome, op: OPS[c.tipo][0][0]}); pintarFiltros(); const l = document.querySelectorAll(".rl-f"); if(l.length) l[l.length - 1].querySelector("select").focus(); return; }
  const rm = t.closest("[data-rm]"); if(rm){ S.cfg.filtros.splice(+rm.dataset.rm, 1); pintarFiltros(); consultarDepois(); return; }
  const cs = t.closest("[data-cols]"); if(cs){ S.cfg.colunas = cs.dataset.cols === "todas" ? null : [S.fonte.colunas[0].nome]; render(); consultar(); return; }
  const od = t.closest("[data-ord]"); if(od){ const c = od.dataset.ord, o = S.cfg.ordem; S.cfg.ordem = {col: c, desc: o && o.col === c ? !o.desc : false}; const so = $("rl-ordem"); if(so){ so.value = c; $("rl-ordem-d").value = S.cfg.ordem.desc ? "1" : "0"; } consultar(); return; }
  if(t.closest("[data-salvar]")){ dlgSalvar(); return; }
  const xp = t.closest("[data-exportar]"); if(xp){ exportar(xp); return; }
});
document.addEventListener("input", e => { const t = e.target;
  if(t.id === "rl-busca"){ S.cfg.busca = t.value; consultarDepois(); return; }
  const fe = t.closest && t.closest(".rl-f"); if(fe && t.dataset.f && ["val", "val2"].includes(t.dataset.f)){ S.cfg.filtros[+fe.dataset.i][t.dataset.f] = t.value; consultarDepois(); }
});
document.addEventListener("change", e => { const t = e.target; if(!t.closest || !t.closest("#main")) return;
  const fe = t.closest(".rl-f");
  if(fe){ const i = +fe.dataset.i, fl = S.cfg.filtros[i];
    if(t.dataset.f === "col"){ const c = S.fonte.colunas.find(x => x.nome === t.value); S.cfg.filtros[i] = {col: c.nome, op: OPS[c.tipo][0][0]}; pintarFiltros(); consultarDepois(); return; }
    if(t.dataset.f === "op"){ fl.op = t.value; delete fl.val; delete fl.val2; if(!["em", "fora"].includes(t.value)) delete fl.vals; pintarFiltros(); consultarDepois(); return; }
    if(t.dataset.f === "vals"){ fl.vals = [...fe.querySelectorAll("[data-f=vals]:checked")].map(x => x.value); consultarDepois(); return; }
    if(["val", "val2"].includes(t.dataset.f)){ fl[t.dataset.f] = t.value; consultarDepois(); return; }
  }
  if(t.dataset.col !== undefined){ const sel = [...document.querySelectorAll("[data-col]:checked")].map(x => x.dataset.col); S.cfg.colunas = sel.length === S.fonte.colunas.length ? null : sel.length ? sel : [S.fonte.colunas[0].nome];
    const h = document.querySelector(".rl-box h3 small"); if(h) h.textContent = (S.cfg.colunas || S.fonte.colunas).length + " de " + S.fonte.colunas.length; consultarDepois(); return; }
  if(t.id === "rl-ordem" || t.id === "rl-ordem-d"){ const c = $("rl-ordem").value; S.cfg.ordem = c ? {col: c, desc: $("rl-ordem-d").value === "1"} : null; consultar(); }
});
window.addEventListener("popstate", () => { lerHash(); render(); if(S.fonte) consultar(); });

function lerHash(){
  const [st, fid] = location.hash.replace(/^#\/?/, "").split("/");
  const comPag = P.SETORES.filter(s => P.paginasTodas((S.eu && S.eu.permissoes) || [], s).some(p => p.geral));
  S.setor = comPag.some(s => s.id === st) ? st : (comPag[0] || {id: ""}).id;
  if(fid && S.cat && fonteDe(fid)){ if(!S.fonte || S.fonte.id !== fid){ S.fonte = fonteDe(fid); S.cfg = novoCfg(S.fonte); S.salvo = null; S.res = null; } } else { S.fonte = null; S.salvo = null; }
}
async function carregar(){
  const {data, error} = await sb.rpc("rel_catalogo");
  if(error){ S.erro = error.message; return; } S.erro = null; S.cat = data;
}
(async () => {
  const {data: {session}} = await sb.auth.getSession();
  if(!session){ location.replace("../?volta=" + encodeURIComponent("relatorios/" + location.hash)); return; }
  try{ S.eu = await P.eu(); }catch(_){}
  lerHash(); render();
  await carregar(); lerHash(); render(); if(S.fonte) consultar();
})();
})();
