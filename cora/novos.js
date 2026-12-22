/* ---------- Educacional › Novos: tudo o que se cria, num lugar só, com formulários guiados ----------
   Novo curso, nova turma (com edição), novo aluno, nova matrícula e nova movimentação.
   Cada campo diz para que serve e quais integrações dependem dele (vendas do Pipedrive/Hotmart, Moodle, Sophia, Omie).
   Gravação: cursos/turmas/edições com educacional.cadastros (RLS dos cadastros); aluno e matrícula com
   educacional.alunos_editar (aluno-editar.js); movimentação com educacional.movimentar (movimentar.js).
   Depois de salvar, a tela mostra os próximos passos para a oferta funcionar nas integrações. */
const NV = {pref: {}, feito: null};
const nvTem = p => !!EU && P.tem(EU.permissoes, p);
const NV_INT = {vendas: ["Vendas", "Usado pela central de vendas (Pipedrive e Hotmart) para criar a matrícula sozinha."], moodle: ["Moodle", "Usado para liberar o acesso no Moodle (curso, coorte, engajamento)."],
  sophia: ["Sophia", "Usado na ligação com o Sophia (financeiro acadêmico)."], omie: ["Omie", "Usado no faturamento e nos contratos (Omie)."], cal: ["Calendário", "Aparece no calendário e nas agendas do curso e da turma."],
  bot: ["WhatsApp", "Usado pelo bot e pelo Relacionamento com o Cliente."], email: ["E-mails", "Usado nos e-mails do educacional (boas-vindas, documentos, certificados)."], cert: ["Certificação", "Usado para saber quando o aluno pode certificar."]};
const nvChips = l => (l || []).map(k => '<span class="nv-int" title="' + esc(NV_INT[k][1]) + '">' + esc(NV_INT[k][0]) + '</span>').join("");
/* campo com explicação: [nome, rótulo, html do input, ajuda, integrações, obrigatório] */
function nvCampo(o){
  return '<div class="nv-campo' + (o.larga ? ' larga' : '') + '"><label for="nv-' + esc(o.k) + '"><span class="aed-rot">' + esc(o.rot) + (o.req ? ' <span class="aed-obr" aria-hidden="true">*</span>' : '') + '</span>' + (o.int ? '<span class="nv-ints">' + nvChips(o.int) + '</span>' : '') + '</label>'
    + o.inp.replace(/^<(input|select|textarea)/, '<$1 id="nv-' + esc(o.k) + '"' + (o.req ? ' required' : '')) + (o.ajuda ? '<small class="hint">' + o.ajuda + '</small>' : '') + '</div>';
}
const nvInp = (k, v, extra) => '<input name="' + k + '" value="' + esc(v == null ? "" : v) + '"' + (extra || "") + '>';
const nvSel = (k, lista, v, vazio) => '<select name="' + k + '">' + (vazio === false ? '' : '<option value="">' + esc(vazio || "Escolha…") + '</option>') + lista.map(o => Array.isArray(o) ? o : [o, o]).map(([a, b]) => '<option value="' + esc(a) + '"' + (a === v ? ' selected' : '') + '>' + esc(b) + '</option>').join("") + '</select>';
const nvSecao = (n, tit, txt, h) => '<section class="nv-passo"><header><span class="nv-n">' + n + '</span><div><h2>' + esc(tit) + '</h2>' + (txt ? '<p class="hint">' + txt + '</p>' : '') + '</div></header><div class="nv-grade">' + h + '</div></section>';
const nvSemPerm = (perm, nome) => '<div class="aviso nv-aviso"><span>Para isso é preciso a permissão <b>' + esc(nome) + '</b>. Peça a liberação a um supervisor em Configurações gerais.</span></div>';
const nvErro = (msg, el) => { const e = $("nv-erro"); if(e){ e.textContent = msg; e.hidden = !msg; if(msg) e.scrollIntoView({block: "nearest"}); } if(el) el.focus(); };
const nvRodape = rot => '<p id="nv-erro" class="aed-erro" role="alert" hidden></p><div class="pd-acoes nv-acoes"><a class="btn" href="#novos">Cancelar</a><button class="btn primary" type="submit">' + esc(rot) + '</button></div>';
const nvCodigo = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const nvMsg = e => { const m = String((e && e.message) || e); if(/row-level security|permission denied/i.test(m)) return "sem permissão para gravar aqui."; if(/duplicate key/i.test(m)) return "esse código já existe."; return m.replace(/^VINCULO: /, ""); };

/* ---------- código do curso gerado pelo padrão do CORA ----------
   Extensão: EXT + próximo número. Pós P, Formação F, Especialização E, Aperfeiçoamento AP, Supervisão GSUP, Grupo de Estudos GES
   + siglas dos temas (TCC, TE, CXT, NEURO, ON, PRES…; temas longos juntos viram iniciais). Workshop: WORK-palavra.
   Outros (eventos, assinaturas): nome junto até 10 letras ou iniciais. Repetido ganha 2, 3… Confere 158 de 160 códigos de 21/12/2026. */
const NV_COD_PREF = [[/^p[oó]s/i, "P"], [/^forma/i, "F"], [/^especiali/i, "E"], [/^aperfei/i, "AP"], [/^supervis/i, "GSUP"], [/^grupo de estudo/i, "GES"]];
const NV_COD_TIRA = /^(pos[ -]?graduacao|formacao|especializacao|aperfeicoamento|grupo de supervisao|grupo de estudos?|curso de extensao|curso)( em| de| na| no)?\s+/;
const NV_COD_TERMOS = [["terapias? cognitivo comportamenta(l|is)", "TCC"], ["terapia do esquema", "TE"], ["terapias? comportamenta(l|is) contextua(l|is)", "CXT"], ["contextua(l|is)", "CXT"],
  ["terapia focada na compaixao", "TFC"], ["terapia baseada em processos", "TBP"], ["pratica baseada em evidencias", "PBE"], ["raciocinio clinico", "RC"], ["relacao terapeutica", "RT"],
  ["supervisao( clinica)?", "SUP"], ["psicopatologia", "PSICOPATO"], ["neurociencias?", "NEURO"], ["trauma", "TRAUMA"], ["infancia e adolescencia", "INF"], ["continuada", "CON"],
  ["competencias", "COMP"], ["online|on line|ead", "ON"], ["presencial", "PRES"], ["dbt", "DBT"], ["act", "ACT"], ["tcc", "TCC"], ["te", "TE"]];
const NV_COD_PALAVRAS_FORA = new Set("em de da do das dos e para na no nas nos a o as os com sobre por ao à".split(" "));
function nvGerarCodigo(categoria, nome, existentes){
  const norm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const usados = new Set((existentes || []).map(x => String(x).toUpperCase()));
  const unico = base => { if(!base) return ""; base = base.slice(0, 14); if(!usados.has(base)) return base; for(let i = 2; i < 100; i++) if(!usados.has(base + i)) return base + i; return base; };
  if(/extens/i.test(categoria || "")){ const n = Math.max(0, ...[...usados].map(c => (c.match(/^EXT(\d+)$/) || [])[1]).filter(Boolean).map(Number)); return "EXT" + String(n + 1).padStart(3, "0"); }
  const pref0 = (NV_COD_PREF.find(([re]) => re.test(categoria || "")) || [null, ""])[1];
  let t = norm(pref0 ? nome : String(nome || "").split(/\s[-–|]\s/)[0]); if(!t) return ""; // sem prefixo (eventos, assinaturas): só o nome antes do " - " 
  const pref = (NV_COD_PREF.find(([re]) => re.test(categoria || "")) || [null, ""])[1];
  if(pref) t = t.replace(NV_COD_TIRA, "");
  if(pref){ // procura os temas conhecidos, na ordem em que aparecem
    const achados = []; let resto = " " + t + " ";
    NV_COD_TERMOS.forEach(([re, sig]) => { const m = new RegExp("\\s(" + re + ")\\s").exec(resto); if(m){ achados.push([m.index, sig]); resto = resto.slice(0, m.index) + " " + "#".repeat(m[0].length - 2) + " " + resto.slice(m.index + m[0].length); } });
    if(achados.length){ const sigs = achados.sort((a, b) => a[0] - b[0]).map(x => x[1]), junto = sigs.join("");
      return unico(pref + (junto.length > 8 && sigs.length > 1 ? sigs.map(x => x.length <= 3 ? x : x[0]).join("") : junto)); } // temas longos juntos viram iniciais (FPRC)
  }
  const pal = t.split(" ").filter(w => w && !NV_COD_PALAVRAS_FORA.has(w));
  if(/workshop/i.test(categoria || "") && pal[0] && /^workshops?$/.test(pal[0]) && pal[1]){ const w = pal[1].toUpperCase(); return unico("WORK-" + (w.length <= 10 ? w : w.slice(0, 5))); } // WORK-SOLIDARIO, WORK-INTER
  const junto = pal.join("").toUpperCase();
  const base = pal.length === 1 ? junto.slice(0, 10) : (junto.length <= 10 ? junto : pal.map(w => w[0]).join("").toUpperCase());
  return unico(pref + base);
}

/* ---------- visão geral ---------- */
TELAS.novos = async m => {
  const card = (href, ic, tit, txt, perm, permNome, extra) => { const ok = !perm || nvTem(perm);
    return '<a class="nv-card' + (ok ? '' : ' off') + '" href="' + (ok ? href : '#novos') + '"' + (ok ? '' : ' aria-disabled="true" title="Precisa da permissão ' + esc(permNome) + '"') + '><span class="nv-ic">' + P.icon(ic) + '</span><span class="nv-ct"><b>' + esc(tit) + '</b><small>' + txt + '</small>' + (ok ? '' : '<em>Precisa da permissão ' + esc(permNome) + '</em>') + (extra || '') + '</span></a>'; };
  m.innerHTML += '<a class="nv-andamento" href="#andamento">' + P.icon("activity") + '<span><b>Andamento das solicitações</b><small>Matrículas, movimentações, vendas paradas e turmas novas, etapa por etapa: o que foi feito, o que falta e o que deu erro.</small></span><em>Abrir ›</em></a>'
    + '<div class="nv-grupo"><h2>Alunos</h2><div class="nv-cards">'
    + card("#novo-aluno", "user", "Novo aluno", "Cadastro da pessoa. O sistema confere se ela já existe (CPF, e-mail e telefone).", "educacional.alunos_editar", "Editar alunos e matrículas")
    + card("#nova-matricula", "educacional", "Nova matrícula", "Colocar um aluno num curso ou turma fora da venda: cortesia, correção, caso especial.", "educacional.alunos_editar", "Editar alunos e matrículas")
    + card("#nova-movimentacao", "edit", "Nova movimentação", "Cancelamento, trancamento, transferência, retenção ou volta do trancamento.", "educacional.movimentar", "Registrar movimentações de matrícula")
    + '</div></div><div class="nv-grupo"><h2>Oferta (cursos e turmas)</h2><div class="nv-cards">'
    + card("#novo-curso", "book", "Novo curso", "Um curso que ainda não existe no CORA: pós, formação, extensão, evento.", "educacional.cadastros", "Criar e alterar cursos, turmas e cadastros")
    + card("#nova-turma", "users", "Nova turma", "Uma turma nova de um curso que já existe (com a edição, se for o caso).", "educacional.cadastros", "Criar e alterar cursos, turmas e cadastros")
    + card("#cal-importar", "cal", "Eventos no calendário", "Aulas, lives e práticas da turma: um a um no Calendário ou importando a planilha.", "educacional.calendario_editar", "Editar o calendário")
    + '</div></div>'
    + '<section class="nv-roteiro"><h2 class="tit-ic">' + P.icon("compass") + 'Lançar um curso ou turma nova: a ordem que funciona</h2><ol>'
    + '<li><b>Curso</b> (se ainda não existe): nome, categoria, modelo de acesso e prazo.</li>'
    + '<li><b>Turma</b> com a edição: datas, polo, empresa que fatura.</li>'
    + '<li><b>Moodle</b>: o curso ou a coorte da turma no Moodle (Educacional › Moodle), e o programa da turma (Cadastros › Programas do Moodle).</li>'
    + '<li><b>Produto à venda</b>: a equipe de Sistemas liga o produto do Pipedrive ou da Hotmart a este curso/turma no Mapeamento das integrações. <b>Sem isso a venda não vira matrícula sozinha.</b></li>'
    + '<li><b>Cronograma e calendário</b>: disciplinas da turma (Cadastros › Cronogramas) e aulas (Calendário).</li></ol></section>';
};

/* ---------- novo curso ---------- */
TELAS["novo-curso"] = async m => {
  if(!nvTem("educacional.cadastros")) return void (m.innerHTML += nvSemPerm("educacional.cadastros", "Criar e alterar cursos, turmas e cadastros"));
  await tabela("cursos");
  const cats = [...new Set((D.cursos || []).map(c => c.CategoriaCurso).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const modelo = (v, t, d) => '<label class="nv-op"><input type="radio" name="ModeloAcesso" value="' + v + '"' + (v === "Turma" ? " checked" : "") + '><span><b>' + t + '</b><small>' + d + '</small></span></label>';
  m.innerHTML += '<form class="pd-form nv-form" id="nv-curso" novalidate>'
    + nvSecao(1, "Que curso é este", "", 
        nvCampo({k: "NomeCurso", rot: "Nome oficial do curso", req: 1, larga: 1, inp: nvInp("NomeCurso", "", ' maxlength="200" autocomplete="off"'), ajuda: "Como aparece no certificado, no contrato e nos relatórios. Ex.: Pós-Graduação em Terapia Cognitivo-Comportamental.", int: ["email", "cert"]})
      + nvCampo({k: "NomeCurto", rot: "Nome curto", req: 1, inp: nvInp("NomeCurto", "", ' maxlength="60"'), ajuda: "Para listas, cartões e o menu. Ex.: Pós em TCC."})
      + nvCampo({k: "CategoriaCurso", rot: "Categoria", req: 1, inp: nvSel("CategoriaCurso", cats), ajuda: "Define as regras do curso: Extensão sem turma vira acesso individual; Pós e Formação são por turma.", int: ["vendas"]})
      + nvCampo({k: "IDCurso", rot: "Código do curso", req: 1, inp: nvInp("IDCurso", "", ' maxlength="20" style="text-transform:uppercase" autocomplete="off" readonly data-nv-cod="1" placeholder="Gerado ao preencher nome e categoria"'), ajuda: "<b>Gerado sozinho</b> pelo padrão do CORA: Pós = P, Formação = F, Especialização = E + sigla do tema (ex.: PTCC, FTEON, ETCCINF); Extensão = EXT + próximo número. <b>Não muda depois:</b> é a chave que liga vendas, matrículas, Moodle e relatórios. <button type=\"button\" class=\"lk\" data-nv-cod-alterar=\"1\">Alterar o código</button><span id=\"nv-cod-aviso\" class=\"nv-cod-aviso\" hidden></span>", int: ["vendas", "moodle", "sophia"]}))
    + nvSecao(2, "Como o aluno acessa", "Escolha o modelo. Ele decide se a venda precisa de turma e como se calcula o fim do acesso.",
        '<div class="nv-ops larga">' + modelo("Turma", "Por turma", "Os alunos entram numa turma com início e fim (Pós, Formação, Especialização, eventos). A venda precisa dizer a turma.")
        + modelo("Individual", "Individual", "Cada aluno tem o seu prazo, contado da compra (Extensão, cursos gravados). Não usa turma.")
        + modelo("Único", "Turma única contínua", "Uma turma sempre aberta, mas com prazo por aluno (ex.: Especialização continuada).") + '</div>'
      + nvCampo({k: "TempoAcesso", rot: "Prazo de acesso (dias)", inp: nvInp("TempoAcesso", "", ' type="number" min="1" step="1" inputmode="numeric" placeholder="ex.: 90, 365"'), ajuda: "Quantos dias o aluno tem de acesso: contados do início da turma, quando ela tem data de início, ou da entrada do aluno nos outros casos. <b>Obrigatório em Individual e Turma única:</b> a central de vendas usa este número para o fim do acesso quando o produto não traz prazo próprio.", int: ["vendas", "moodle"]})
      + nvCampo({k: "TempoCertificacao", rot: "Tempo mínimo para certificar (dias)", inp: nvInp("TempoCertificacao", "", ' type="number" min="0" step="1" inputmode="numeric"'), ajuda: "Dias depois da entrada até o aluno poder pedir certificado. Deixe em branco se não houver regra.", int: ["cert"]}))
    + nvSecao(3, "Situação", "",
        nvCampo({k: "Situacao", rot: "Situação", req: 1, inp: nvSel("Situacao", ["Ativo", "Histórico", "Cancelado"], "Ativo", false), ajuda: "Só curso <b>Ativo</b> recebe matrícula das vendas. Histórico = não é mais vendido, mas tem alunos.", int: ["vendas"]}))
    + nvRodape("Criar curso") + '</form>';
  nvModeloMudou();
};
function nvModeloMudou(){
  const f = $("nv-curso"); if(!f) return; const v = (f.querySelector('[name="ModeloAcesso"]:checked') || {}).value;
  const lab = f.TempoAcesso.closest(".nv-campo").querySelector(".aed-rot"), tem = lab.querySelector(".aed-obr");
  if(v !== "Turma" && !tem) lab.insertAdjacentHTML("beforeend", ' <span class="aed-obr" aria-hidden="true">*</span>'); if(v === "Turma" && tem) tem.remove();
}
function nvSugerirCodigo(){
  const f = $("nv-curso"); if(!f || f.IDCurso.dataset.mexeu) return;
  f.IDCurso.value = nvGerarCodigo(f.CategoriaCurso.value, f.NomeCurso.value, (D.cursos || []).map(c => c.IDCurso));
  // o código padrão já existe? quase sempre é o mesmo curso cadastrado de novo
  const base = /extens/i.test(f.CategoriaCurso.value) ? "" : nvGerarCodigo(f.CategoriaCurso.value, f.NomeCurso.value, []), ja = base && (D.cursos || []).find(c => String(c.IDCurso).toUpperCase() === base);
  const av = $("nv-cod-aviso"); if(av){ av.hidden = !ja; av.textContent = ja ? "Já existe o curso " + base + " (" + (ja.NomeCurso || ja.NomeCurto || "") + "). Confira se não é o mesmo antes de criar outro." : ""; }
}
async function nvSalvarCurso(f){
  const d = {}; for(const el of f.elements){ if(!el.name || (el.type === "radio" && !el.checked)) continue; d[el.name] = String(el.value || "").trim() || null; }
  if(!d.NomeCurso) return nvErro("Informe o nome oficial do curso.", f.NomeCurso);
  if(!d.NomeCurto) d.NomeCurto = d.NomeCurso.length <= 60 ? d.NomeCurso : null;
  if(!d.NomeCurto) return nvErro("Informe um nome curto (até 60 letras).", f.NomeCurto);
  if(!d.CategoriaCurso) return nvErro("Escolha a categoria.", f.CategoriaCurso);
  d.IDCurso = String(d.IDCurso || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9-]/g, ""); if(!d.IDCurso || d.IDCurso.length < 2) return nvErro("Informe o código do curso (letras e números).", f.IDCurso);
  if((D.cursos || []).some(c => String(c.IDCurso).toUpperCase() === d.IDCurso)) return nvErro("Já existe um curso com o código " + d.IDCurso + ".", f.IDCurso);
  if(d.ModeloAcesso !== "Turma" && !(+d.TempoAcesso >= 1)) return nvErro("Neste modelo o prazo de acesso (em dias) é obrigatório.", f.TempoAcesso);
  const bt = f.querySelector('[type="submit"]'); bt.disabled = true; bt.textContent = "Criando…";
  const r = await sb.from("cursos").insert(d);
  if(r.error){ bt.disabled = false; bt.textContent = "Criar curso"; return nvErro("Não consegui criar: " + nvMsg(r.error)); }
  delete D.cursos; await tabela("cursos");
  NV.feito = {tipo: "curso", d}; location.hash = "novos-pronto";
}

/* ---------- nova turma ---------- */
TELAS["nova-turma"] = async m => {
  if(!nvTem("educacional.cadastros")) return void (m.innerHTML += nvSemPerm("educacional.cadastros", "Criar e alterar cursos, turmas e cadastros"));
  await Promise.all([tabela("cursos"), tabela("turmas")]);
  if(!D.cora_edicoes){ const {data} = await sb.from("cora_edicoes").select("*"); D.cora_edicoes = data || []; }
  const cursos = (D.cursos || []).filter(c => !/cancel/i.test(c.Situacao || "")).sort((a, b) => String(a.NomeCurso).localeCompare(String(b.NomeCurso), "pt-BR"));
  const polos = [...new Set((D.turmas || []).map(t => t.Polo).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const pre = NV.pref.curso || ""; NV.pref = {};
  m.innerHTML += '<form class="pd-form nv-form" id="nv-turma" novalidate>'
    + nvSecao(1, "De qual curso", "",
        nvCampo({k: "IDCurso", rot: "Curso", req: 1, larga: 1, inp: '<select name="IDCurso" data-nv-curso="1"><option value="">Escolha o curso…</option>' + cursos.map(c => '<option value="' + esc(c.IDCurso) + '"' + (c.IDCurso === pre ? " selected" : "") + '>' + esc(c.NomeCurso + " (" + c.IDCurso + ")" + (c.Situacao && c.Situacao !== "Ativo" ? " · " + c.Situacao : "")) + '</option>').join("") + '</select>', ajuda: '<span id="nv-curso-info">O curso ainda não existe? <a href="#novo-curso">Crie o curso primeiro</a>.</span>', int: ["vendas"]})
      + nvCampo({k: "IDEdicao", rot: "Edição", larga: 1, inp: '<select name="IDEdicao" data-nv-edicao="1"></select>', ajuda: "A edição junta as turmas que começam juntas (ex.: \"11ª Turma\" com os polos Online e Porto Alegre). Escolha uma existente ou crie a nova aqui.", int: ["vendas", "moodle"]})
      + '<div class="nv-nova-ed larga" id="nv-nova-ed" hidden>'
        + nvCampo({k: "NovaEdNome", rot: "Nome da nova edição", req: 1, inp: nvInp("NovaEdNome", "", ' placeholder="ex.: 12ª Turma de Pós em TCC"')})
        + nvCampo({k: "NovaEdCod", rot: "Código da nova edição", req: 1, inp: nvInp("NovaEdCod", "", ' style="text-transform:uppercase" placeholder="ex.: PTCC12"'), ajuda: "Código do curso + número da edição."}) + '</div>')
    + nvSecao(2, "A turma", "",
        nvCampo({k: "NomeTurma", rot: "Nome da turma", req: 1, inp: nvInp("NomeTurma", "", ' placeholder="ex.: 12ª Turma Online"'), ajuda: "Como a equipe chama a turma."})
      + nvCampo({k: "Polo", rot: "Polo / local", inp: '<input name="Polo" list="nv-polos" placeholder="ex.: Online, Porto Alegre"><datalist id="nv-polos">' + polos.map(p => '<option value="' + esc(p) + '">').join("") + '</datalist>', ajuda: "Onde acontece. Turmas da mesma edição em lugares diferentes têm polos diferentes."})
      + nvCampo({k: "NomeExibicao", rot: "Nome nas telas", req: 1, larga: 1, inp: nvInp("NomeExibicao", "", ' data-nv-exib="1"'), ajuda: "Preenchido sozinho (nome | polo); ajuste se quiser. É o nome que aparece em todo o Cora Wainer.", int: ["cal", "email"]})
      + nvCampo({k: "IDTurma", rot: "Código da turma", req: 1, inp: nvInp("IDTurma", "", ' style="text-transform:uppercase" data-nv-cod-turma="1"'), ajuda: "Sugerido a partir da edição e do polo; único e <b>não muda depois</b>. É a chave da turma nas vendas, no Moodle e no calendário.", int: ["vendas", "moodle", "cal"]}))
    + nvSecao(3, "Datas e situação", "",
        nvCampo({k: "DataInicio", rot: "Início", req: 1, inp: '<input type="date" name="DataInicio">', ajuda: "Primeiro encontro ou liberação do conteúdo.", int: ["cal"]})
      + nvCampo({k: "DataFim", rot: "Fim", req: 1, inp: '<input type="date" name="DataFim">', ajuda: "Último encontro. Usado para encerrar a turma e para os relatórios.", int: ["cal", "cert"]})
      + nvCampo({k: "SituacaoTurma", rot: "Situação", req: 1, inp: nvSel("SituacaoTurma", ["Em andamento", "Histórica", "Cancelada"], "Em andamento", false), ajuda: "<b>Em andamento</b> recebe vendas novas. Histórica = encerrada (a venda nova não deve cair nela).", int: ["vendas"]}))
    + nvSecao(4, "Faturamento e equipe", "",
        nvCampo({k: "CNPJ", rot: "Empresa que fatura", inp: nvSel("CNPJ", [["WAINER", "Wainer"], ["LMW", "LMW"]], "", "Não sei / não se aplica"), ajuda: "Qual empresa emite a cobrança e o contrato desta turma.", int: ["omie"]})
      + nvCampo({k: "Professores", rot: "Professores", larga: 1, inp: nvInp("Professores", "", ' placeholder="Nomes separados por vírgula"'), ajuda: "Opcional. As aulas de cada professor ficam no calendário."})
      + '<details class="nv-avancado larga"><summary>Campos de integrações antigas (só se a equipe de Sistemas pedir)</summary><div class="nv-grade">'
      + nvCampo({k: "TurmaOriginal", rot: "Nome da turma em outros sistemas", inp: nvInp("TurmaOriginal", ""), ajuda: "Nome usado no Sophia ou em planilhas antigas. Se ficar em branco, recebe o nome nas telas.", int: ["sophia"]})
      + nvCampo({k: "ChaveIntegracao", rot: "Chave de integração", inp: nvInp("ChaveIntegracao", ""), ajuda: "Usada por integrações antigas. Deixe em branco se não souber.", int: ["sophia"]}) + '</div></details>')
    + nvRodape("Criar turma") + '</form>';
  nvCursoMudou();
};
function nvEdicoesDo(idCurso){ return (D.cora_edicoes || []).filter(e => e.IDCurso === idCurso).sort((a, b) => (/hist|cancel/i.test(a.SituacaoEdicao || "") - /hist|cancel/i.test(b.SituacaoEdicao || "")) || String(b.IDEdicao).localeCompare(String(a.IDEdicao), "pt-BR", {numeric: true})); }
function nvCursoMudou(){
  const f = $("nv-turma"); if(!f) return; const c = (D.cursos || []).find(x => x.IDCurso === f.IDCurso.value);
  const eds = c ? nvEdicoesDo(c.IDCurso) : [];
  f.IDEdicao.innerHTML = '<option value="">' + (c ? "Sem edição" : "Escolha o curso primeiro") + '</option>' + eds.map(e => '<option value="' + esc(e.IDEdicao) + '">' + esc((e.NomeEdicao || e.IDEdicao) + (e.SituacaoEdicao ? " · " + e.SituacaoEdicao.toLowerCase() : "")) + '</option>').join("") + (c ? '<option value="__nova">+ Criar uma edição nova…</option>' : '');
  const info = $("nv-curso-info");
  if(info && c){ const n = (D.turmas || []).filter(t => t.IDCurso === c.IDCurso).length;
    info.innerHTML = esc(c.CategoriaCurso || "") + ' · modelo ' + esc(String(c.ModeloAcesso || "?").toLowerCase()) + ' · ' + n + ' turma' + (n === 1 ? '' : 's') + ' já cadastrada' + (n === 1 ? '' : 's') + '.' + (c.ModeloAcesso && !/turma|único|unico/i.test(c.ModeloAcesso) ? ' <b>Atenção:</b> este curso é de acesso individual; normalmente não tem turma.' : ''); }
  nvEdicaoMudou();
}
function nvEdicaoMudou(){
  const f = $("nv-turma"); if(!f) return; const nova = f.IDEdicao.value === "__nova", box = $("nv-nova-ed"); box.hidden = !nova;
  if(nova && !f.NovaEdCod.value && f.IDCurso.value){ const ids = nvEdicoesDo(f.IDCurso.value).map(e => (String(e.IDEdicao).match(/(\d+)$/) || [])[1]).filter(Boolean).map(Number); f.NovaEdCod.value = f.IDCurso.value + ((ids.length ? Math.max(...ids) : 0) + 1); }
  nvSugerirTurma();
}
function nvSugerirTurma(){
  const f = $("nv-turma"); if(!f) return;
  if(!f.NomeExibicao.dataset.mexeu) f.NomeExibicao.value = [f.NomeTurma.value.trim(), f.Polo.value.trim()].filter(Boolean).join(" | ");
  if(!f.IDTurma.dataset.mexeu){ const ed = f.IDEdicao.value === "__nova" ? nvCodigo(f.NovaEdCod.value) : f.IDEdicao.value; const base = ed || f.IDCurso.value;
    f.IDTurma.value = base ? base + nvCodigo(f.Polo.value).slice(0, 6) : ""; }
}
async function nvSalvarTurma(f){
  const d = {}; for(const el of f.elements){ if(!el.name || el.name.startsWith("NovaEd")) continue; d[el.name] = String(el.value || "").trim() || null; }
  if(!d.IDCurso) return nvErro("Escolha o curso.", f.IDCurso);
  let novaEd = null;
  if(d.IDEdicao === "__nova"){ const cod = nvCodigo(f.NovaEdCod.value), nome = f.NovaEdNome.value.trim();
    if(!nome) return nvErro("Informe o nome da nova edição.", f.NovaEdNome); if(!cod) return nvErro("Informe o código da nova edição.", f.NovaEdCod);
    if((D.cora_edicoes || []).some(e => String(e.IDEdicao).toUpperCase() === cod)) return nvErro("Já existe uma edição com o código " + cod + ".", f.NovaEdCod);
    novaEd = {IDEdicao: cod, IDCurso: d.IDCurso, NomeEdicao: nome, SituacaoEdicao: "Em andamento"}; d.IDEdicao = cod; }
  if(!d.NomeTurma) return nvErro("Informe o nome da turma.", f.NomeTurma);
  if(!d.NomeExibicao) d.NomeExibicao = d.NomeTurma;
  d.IDTurma = nvCodigo(d.IDTurma); if(!d.IDTurma) return nvErro("Informe o código da turma.", f.IDTurma);
  if((D.turmas || []).some(t => String(t.IDTurma).toUpperCase() === d.IDTurma)) return nvErro("Já existe uma turma com o código " + d.IDTurma + ".", f.IDTurma);
  if(!d.DataInicio || !d.DataFim) return nvErro("Informe as datas de início e fim.", d.DataInicio ? f.DataFim : f.DataInicio);
  if(d.DataFim < d.DataInicio) return nvErro("O fim não pode ser antes do início.", f.DataFim);
  if(!d.TurmaOriginal) d.TurmaOriginal = d.NomeExibicao;
  const bt = f.querySelector('[type="submit"]'); bt.disabled = true; bt.textContent = "Criando…";
  if(novaEd){ const r1 = await sb.from("cora_edicoes").insert(novaEd); if(r1.error){ bt.disabled = false; bt.textContent = "Criar turma"; return nvErro("Não consegui criar a edição: " + nvMsg(r1.error)); } D.cora_edicoes = null; }
  const r = await sb.from("turmas").insert(d);
  if(r.error){ bt.disabled = false; bt.textContent = "Criar turma"; return nvErro("Não consegui criar a turma: " + nvMsg(r.error) + (novaEd ? " (a edição " + novaEd.IDEdicao + " já foi criada)" : "")); }
  delete D.turmas; await tabela("turmas");
  NV.feito = {tipo: "turma", d, novaEd}; location.hash = "novos-pronto";
}

/* ---------- pronto: próximos passos para a oferta funcionar nas integrações ---------- */
TELAS["novos-pronto"] = async m => {
  const x = NV.feito; if(!x){ location.hash = "novos"; return; }
  const h1 = m.querySelector("h1"); if(h1) h1.textContent = x.tipo === "curso" ? "Curso criado" : "Turma criada";
  const passo = (ok, tit, txt, link) => '<li class="' + (ok ? "ok" : "") + '"><span class="nv-ck" aria-hidden="true">' + (ok ? "✓" : "") + '</span><div><b>' + tit + '</b><small>' + txt + '</small>' + (link || '') + '</div></li>';
  const lk = (href, t, ext) => '<a class="btn" href="' + href + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + '>' + esc(t) + '</a>';
  let h = '<section class="nv-pronto"><p class="nv-ok">' + P.icon("check") + '<span>' + (x.tipo === "curso" ? '<b>' + esc(x.d.NomeCurso) + '</b> (' + esc(x.d.IDCurso) + ') foi criado.' : '<b>' + esc(x.d.NomeExibicao) + '</b> (' + esc(x.d.IDTurma) + ') foi criada' + (x.novaEd ? ', com a edição ' + esc(x.novaEd.NomeEdicao) : '') + '.') + ' A planilha antiga recebe a cópia em até 5 minutos.</span></p>'
    + '<h2>Para funcionar nas vendas e no Moodle, falta:</h2><ol class="nv-passos">';
  if(x.tipo === "curso"){
    const turma = /turma|único|unico/i.test(x.d.ModeloAcesso || "");
    if(turma) h += passo(false, "Criar a turma", "Curso por turma: a venda precisa de uma turma Em andamento para virar matrícula.", '<a class="btn primary" href="#nova-turma" data-nv-pref-curso="' + esc(x.d.IDCurso) + '">Criar a turma agora</a>');
    h += passo(false, "Curso no Moodle", "Criar (ou copiar) a sala do curso no Moodle para o acesso ser liberado.", lk("#moodle-cursos", "Abrir Educacional › Moodle"));
    h += passo(false, "Produto à venda", "A equipe de Sistemas liga o produto do Pipedrive ou da Hotmart a este curso no Mapeamento. Sem isso, a venda para com o erro \"produto não mapeado\". Mande o código <b>" + esc(x.d.IDCurso) + "</b>.", lk("../chamados/", "Abrir chamado para Sistemas"));
  } else {
    h += passo(false, "Coorte da turma no Moodle", "A coorte é o grupo da turma no Moodle; é por ela que os alunos recebem o acesso às salas.", lk("#moodle-coortes", "Abrir Moodle › Coortes"));
    h += passo(false, "Programa do Moodle", "Diz quais categorias do Moodle são desta turma (engajamento e certificação).", lk("#cad-moodle", "Abrir Programas do Moodle"));
    h += passo(false, "Produto à venda", "A equipe de Sistemas liga o produto do Pipedrive/Hotmart a esta turma no Mapeamento (e a turma do Sophia, se houver). Mande o código <b>" + esc(x.d.IDTurma) + "</b>.", lk("../chamados/", "Abrir chamado para Sistemas"));
    h += passo(false, "Cronograma", "As disciplinas da turma, com datas e professores.", lk("#cad-cronogramas", "Abrir Cronogramas"));
    h += passo(false, "Aulas no calendário", "Lives, práticas e avaliações: um a um ou importando a planilha.", lk("#cal-importar", "Importar eventos"));
  }
  m.innerHTML += h + '</ol><div class="pd-acoes" style="justify-content:flex-start">' + lk("#novos", "Voltar para Novos") + '</div></section>';
};

/* ---------- novo aluno, nova matrícula, nova movimentação ---------- */
TELAS["novo-aluno"] = async m => {
  if(!nvTem("educacional.alunos_editar")) return void (m.innerHTML += nvSemPerm("educacional.alunos_editar", "Editar alunos e matrículas"));
  m.innerHTML += '<div class="aviso nv-aviso"><span>Aluno que comprou pelo Pipedrive ou pela Hotmart já é cadastrado sozinho pela venda. Use aqui para quem entra por outro caminho (cortesia, convênio, correção). "Antes, busque o nome em <a href="#alunos">Alunos</a>.</span></div><div id="nv-alvo" class="nv-alvo"></div>';
  AED.alvo = $("nv-alvo"); alunoForm(null); AED.alvo = null;
};
function nvEscolherAluno(m, titulo, ajuda, depois){
  m.innerHTML += '<section class="nv-passo"><header><span class="nv-n">1</span><div><h2>' + esc(titulo) + '</h2><p class="hint">' + ajuda + '</p></div></header>'
    + '<div class="nv-busca"><input type="search" id="nv-q" placeholder="Nome, CPF, e-mail ou telefone" autocomplete="off"></div><div id="nv-res" class="nv-res"></div></section><div id="nv-alvo" class="nv-alvo"></div>';
  NV.depois = depois; setTimeout(() => $("nv-q") && $("nv-q").focus(), 0);
}
TELAS["nova-matricula"] = async m => {
  if(!nvTem("educacional.alunos_editar")) return void (m.innerHTML += nvSemPerm("educacional.alunos_editar", "Editar alunos e matrículas"));
  m.innerHTML += '<div class="aviso nv-aviso"><span><b>Matrícula de venda é criada sozinha</b> pela central (Pipedrive/Hotmart), junto com o acesso ao Moodle e o contrato. Criar aqui <b>já cria o contrato financeiro</b>, mas <b>não</b> libera o Moodle: use para cortesias, correções e casos especiais, e libere o acesso em Educacional › Moodle.</span></div>';
  nvEscolherAluno(m, "Qual aluno", 'Busque e escolha. Ainda não está cadastrado? <a href="#novo-aluno">Cadastre o aluno primeiro</a>.', async a => {
    const alvo = $("nv-alvo"); alvo.innerHTML = '<section class="nv-passo"><header><span class="nv-n">2</span><div><h2>A matrícula de ' + esc(a.NomeCompleto || a.IDAluno) + '</h2></div></header><div id="nv-mat"></div></section>';
    if(typeof ALU !== "undefined") ALU.dados = {a, mats: []};
    AED.alvo = $("nv-mat"); await matriculaForm(a.IDAluno, null); AED.alvo = null;
  });
};
TELAS["nova-movimentacao"] = async m => {
  if(!nvTem("educacional.movimentar")) return void (m.innerHTML += nvSemPerm("educacional.movimentar", "Registrar movimentações de matrícula"));
  nvEscolherAluno(m, "Qual aluno", "Busque e escolha. Depois escolha a matrícula e o tipo de movimentação.", async a => {
    const alvo = $("nv-alvo"); alvo.innerHTML = '<p class="hint">Carregando as matrículas…</p>';
    const A = await carregarAluno(a.IDAluno); if(typeof ALU !== "undefined"){ ALU.id = a.IDAluno; ALU.dados = A; }
    const pode = A.mats.filter(x => Object.values(MOV_TIPOS).some(t => t.pode(x.StatusMatricula || "")));
    alvo.innerHTML = '<section class="nv-passo"><header><span class="nv-n">2</span><div><h2>Qual matrícula de ' + esc(A.a.NomeCompleto || a.IDAluno) + '</h2><p class="hint">Só aparecem as matrículas que podem ser movimentadas (ativas ou trancadas).</p></div></header>'
      + (pode.length ? '<div class="nv-mats">' + pode.map(x => { const ab = (A.movped || []).find(p => p.id_matricula === idMat(x) && movAberto(p));
          return '<button type="button" class="nv-mat" data-nv-mov="' + esc(idMat(x)) + '"' + (ab ? ' disabled' : '') + '><b>' + esc(cursoNome(x.IDCurso)) + '</b><span>' + esc(x.IDTurma ? turmaNome(x.IDTurma) : "Sem turma") + '</span>' + pill(x.StatusMatricula) + (ab ? '<small>Já tem ' + esc(ab.tipo.toLowerCase()) + ' em andamento</small>' : '<small>Entrada ' + fds(x.DataEntrada) + '</small>') + '</button>'; }).join("") + '</div>'
        : '<div class="empty">Este aluno não tem matrícula ativa ou trancada.</div>') + '</section>';
  });
};
let nvT = null;
document.addEventListener("input", e => {
  if(e.target.id === "nv-q"){ clearTimeout(nvT); const q = e.target.value.trim(); nvT = setTimeout(async () => {
    const box = $("nv-res"); if(!box) return; if(q.length < 3){ box.innerHTML = ""; return; }
    box.innerHTML = '<p class="hint">Buscando…</p>';
    const {data, error} = await sb.rpc("cora_buscar_alunos", {q}); if(error){ box.innerHTML = '<div class="empty">' + esc(error.message) + '</div>'; return; }
    NV.lista = (data || []).slice(0, 12);
    box.innerHTML = NV.lista.length ? NV.lista.map((a, i) => '<button type="button" class="nv-al" data-nv-al="' + i + '"><b>' + esc(a.NomeCompleto || a.nome || a.IDAluno) + '</b><span>' + esc([a.CPF ? "CPF " + a.CPF : "", a.Email || a.email].filter(Boolean).join(" · ")) + '</span></button>').join("") : '<div class="empty">Nenhum aluno encontrado.</div>';
  }, 300); return; }
  const f = e.target.closest("#nv-turma"); if(f){ if(e.target.name === "NomeExibicao") e.target.dataset.mexeu = "1"; else if(e.target.name === "IDTurma") e.target.dataset.mexeu = "1"; else if(["NomeTurma", "Polo", "NovaEdCod"].includes(e.target.name)) nvSugerirTurma(); return; }
  if(e.target.closest("#nv-curso")){ if(e.target.name === "IDCurso") e.target.dataset.mexeu = "1"; else if(e.target.name === "NomeCurso") nvSugerirCodigo(); return; }
  // Cadastros › Cursos (cadastros.js): o mesmo código gerado, enquanto a pessoa não mexer no campo
  const cf = e.target.closest('[data-cad-salvar="cad-cursos"]');
  if(cf && cf.__id && !cf.dataset.id){ if(e.target.name === "__id") e.target.dataset.mexeu = "1"; else if((e.target.name === "NomeCurso" || e.target.name === "CategoriaCurso") && !cf.__id.dataset.mexeu) cf.__id.value = nvGerarCodigo(cf.CategoriaCurso.value, cf.NomeCurso.value, (D.cursos || []).map(c => c.IDCurso)); }
});
document.addEventListener("change", e => {
  if(e.target.closest("#nv-curso")){ if(e.target.name === "ModeloAcesso") nvModeloMudou(); if(e.target.name === "CategoriaCurso") nvSugerirCodigo(); return; }
  if(e.target.dataset && e.target.dataset.nvCurso){ nvCursoMudou(); return; }
  if(e.target.dataset && e.target.dataset.nvEdicao){ nvEdicaoMudou(); return; }
});
document.addEventListener("click", e => {
  const al = e.target.closest("[data-nv-al]"); if(al){ const a = NV.lista[+al.dataset.nvAl]; const box = $("nv-res");
    if(box) box.innerHTML = '<div class="nv-escolhido">' + P.icon("check") + '<b>' + esc(a.NomeCompleto || a.IDAluno) + '</b> <button type="button" class="lk" data-nv-trocar="1">trocar</button></div>';
    const q = $("nv-q"); if(q) q.closest(".nv-busca").hidden = true; if(NV.depois) NV.depois(a); return; }
  if(e.target.closest("[data-nv-trocar]")){ render(true); return; }
  const mv = e.target.closest("[data-nv-mov]"); if(mv && !mv.disabled){ formMov(mv.dataset.nvMov); return; }
  if(e.target.closest("[data-nv-cod-alterar]")){ const f = $("nv-curso"); if(f){ f.IDCurso.readOnly = false; f.IDCurso.dataset.mexeu = "1"; f.IDCurso.focus(); f.IDCurso.select(); } return; }
  const pc = e.target.closest("[data-nv-pref-curso]"); if(pc){ NV.pref.curso = pc.dataset.nvPrefCurso; return; }
  if(e.target.closest(".nv-alvo [data-fechar]")){ location.hash = "novos"; }
});
document.addEventListener("submit", e => {
  if(e.target.id === "nv-curso"){ e.preventDefault(); nvSalvarCurso(e.target); }
  else if(e.target.id === "nv-turma"){ e.preventDefault(); nvSalvarTurma(e.target); }
});
