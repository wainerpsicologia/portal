/* ---------- E-mails do educacional (modelos, tipos, anexos e vínculos) ----------
   Tabelas modelos_email (texto em corpo_html), email_tipos, modelos_email_anexos (Storage emails-educacional),
   modelos_email_vinculos e modelos_email_versoes. Boas-vindas (tipo "Liberação de acesso"): o vínculo com curso/produto
   é a coluna IDModeloEmailLiberacao das linhas do Mapeamento de integrações (o que os fluxos de envio leem).
   Permissões: educacional.emails (ver) e educacional.emails_editar (criar, editar, anexar, vincular).
   Envio: subfluxo n8n "E-MAILS · Sub · Enviar modelo do educacional"; teste pela fila email_fila. */
const EM = {dados: null, edit: null, novo: false, sujo: false, linhas: null, cursoSel: ""};
const EM_CAMPOS = [["primeiro_nome", "Primeiro nome"], ["nome", "Nome completo"], ["curso", "Nome do curso"], ["curso_maiusculo", "CURSO EM MAIÚSCULAS"],
  ["turma", "Turma"], ["email", "E-mail do aluno"], ["data_hoje", "Data de hoje"], ["codigo_laboratorio", "Código do Laboratório"],
  ["percentual", "% do curso concluído"], ["modulo_atual", "Módulo em que está"], ["proxima_atividade", "Próxima atividade"], ["dias_sem_acesso", "Dias sem acessar"],
  ["aula_titulo", "Encontro: título"], ["aula_data", "Encontro: data"], ["aula_hora", "Encontro: hora"], ["link_aula", "Encontro: link"], ["link_gravacao", "Encontro: link da gravação"], ["link_continuar", "Link para continuar"], ["link_documentos", "Link para enviar os documentos (Moodle)"], ["link_sala_documentos", "Link da sala de documentação (Moodle)"]];
const EM_DICA = {turma: "só nos envios pelo Cora Wainer (Andamento)", codigo_laboratorio: "só no e-mail do Laboratório"};
["percentual", "modulo_atual", "proxima_atividade", "dias_sem_acesso", "link_continuar"].forEach(k => { EM_DICA[k] = "só nos e-mails de Engajamento"; });
["aula_titulo", "aula_data", "aula_hora", "link_aula", "link_gravacao"].forEach(k => { EM_DICA[k] = "só nos e-mails de Engajamento sobre encontros"; });
EM_DICA.link_documentos = EM_DICA.link_sala_documentos = "muda conforme o curso do aluno";

async function emCarregar(forcar){
  if(EM.dados && !forcar) return EM.dados;
  const {data, error} = await sb.rpc("email_modelos_lista");
  if(error) throw error;
  EM.dados = data; return data;
}
const emPode = () => !!(EM.dados && (EM.dados.pode_editar
  || (EM.edit && EM.edit.finalidade === "Engajamento" && typeof EU !== "undefined" && EU && P.tem(EU.permissoes, "educacional.moodle_engajamento"))));
const emCurso = id => { const c = ((EM.dados || {}).cursos || []).find(x => x.id === id); return c ? c.nome : id; };
const emTipo = nome => ((EM.dados || {}).tipos || []).find(t => t.nome === nome);
const emData = s => s ? new Date(s).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit"}) : "—";
const emTam = n => n > 1048576 ? (n / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round((n || 0) / 1024)) + " KB";

/* ---------- lista ---------- */
TELAS["email-modelos"] = async m => {
  if(EM.edit){ return emEditor(m); }
  const d = await emCarregar(true);
  const l = d.modelos.filter(x => (!st.f.tipo || x.tipo === st.f.tipo) && (!st.f.curso || (x.cursos || []).includes(st.f.curso))
    && (!st.f.sit || (st.f.sit === "ativos" ? x.ativo : !x.ativo)) && busca({n: x.nome, a: x.assunto, i: x.id, c: (x.cursos || []).map(emCurso).join(" ")}, st.q));
  const cursosUsados = [...new Set(d.modelos.flatMap(x => x.cursos || []))].sort((a, b) => emCurso(a).localeCompare(emCurso(b), "pt-BR"));
  const sel = (id, rot, ops, atual) => '<select class="sel" data-f="' + id + '" aria-label="' + rot + '"><option value="">' + rot + ': todos</option>' + ops.map(([v, n]) => '<option value="' + esc(v) + '"' + (v === atual ? " selected" : "") + '>' + esc(n) + '</option>').join("") + '</select>';
  m.innerHTML += '<div class="em-topo"><div class="bar" style="margin:0;flex:1"><input type="search" id="q" placeholder="Buscar e-mail, assunto ou curso" value="' + esc(st.q) + '">'
    + sel("tipo", "Tipo", d.tipos.map(t => [t.nome, t.nome]), st.f.tipo) + sel("curso", "Curso", cursosUsados.map(c => [c, emCurso(c)]), st.f.curso)
    + sel("sit", "Situação", [["ativos", "Ativados"], ["inativos", "Desativados"]], st.f.sit) + '</div>'
    + '<button class="btn" type="button" data-em-enviar-card="">' + P.icon("mail") + 'Enviar e-mail</button>'
    + (emPode() ? '<button class="btn primary" type="button" data-em-novo="1">' + P.icon("plus") + 'Novo e-mail</button>' : '') + '</div>';
  if(!l.length){ m.innerHTML += '<div class="vazio-grande"><b>Nenhum e-mail encontrado</b><span>Mude os filtros' + (emPode() ? ' ou crie um e-mail novo' : '') + '.</span></div>'; return; }
  m.innerHTML += d.tipos.filter(t => l.some(x => x.tipo === t.nome)).concat(l.some(x => !emTipo(x.tipo)) ? [{nome: "", quando_sai: ""}] : []).map(t => {
    const its = l.filter(x => t.nome ? x.tipo === t.nome : !emTipo(x.tipo));
    return '<section class="em-grupo"><header><h2>' + esc(t.nome || "Sem tipo") + ' <span class="em-n">' + its.length + '</span></h2>' + (t.quando_sai ? '<p class="hint">' + esc(t.quando_sai) + '</p>' : '') + '</header>'
      + '<div class="em-cards">' + its.map(x => {
        const cs = x.cursos || [];
        const chave = emPode() ? '<button type="button" class="em-switch' + (x.ativo ? ' on' : '') + '" role="switch" aria-checked="' + !!x.ativo + '" data-em-ativar="' + esc(x.id) + '" title="' + (x.ativo ? 'Ativado: sai nos envios. Clique para desativar.' : 'Desativado: não sai em nenhum envio automático. Clique para ativar.') + '"><i></i>' + (x.ativo ? 'Ativado' : 'Desativado') + '</button>'
          : (x.ativo ? '' : '<span class="em-tag">Desativado</span>');
        return '<div class="em-card' + (x.ativo ? '' : ' off') + '" role="button" tabindex="0" data-em-abrir="' + esc(x.id) + '">'
          + '<span class="em-card-top"><b>' + esc(x.nome) + '</b>' + chave + (x.tem_texto ? '' : '<span class="em-tag mau">Sem texto</span>') + '</span>'
          + '<span class="em-assunto">' + esc(x.assunto || "") + '</span>'
          + '<span class="em-chips">' + (cs.length ? cs.slice(0, 3).map(c => '<span class="em-chip">' + esc(emCurso(c)) + '</span>').join("") + (cs.length > 3 ? '<span class="em-chip mais">+' + (cs.length - 3) + ' curso' + (cs.length - 3 > 1 ? 's' : '') + '</span>' : '') : '<span class="em-chip vazio">Sem curso vinculado</span>') + '</span>'
          + '<span class="em-rodape"><span>' + P.icon("mail") + num(x.envios_30d) + ' em 30 dias</span>' + (x.anexos ? '<span>📎 ' + x.anexos + ' anexo' + (x.anexos > 1 ? 's' : '') + '</span>' : '') + '<button type="button" class="lnk em-dup" data-em-enviar-card="' + esc(x.id) + '" title="Enviar este e-mail para um aluno">✉ Enviar</button>' + (emPode() ? '<button type="button" class="lnk em-dup2" data-em-duplicar="' + esc(x.id) + '" title="Criar uma cópia deste e-mail para usar o mesmo layout">⧉ Duplicar</button>' : '') + '<span class="hint">' + esc(x.id) + '</span></span>'
          + '</div>';
      }).join("") + '</div></section>';
  }).join("");
};

/* ---------- editor ---------- */
async function emAbrir(id){
  EM.sujo = false; EM.linhas = null; EM.cursoSel = ""; EM.envio = {};
  if(id){ const {data, error} = await sb.rpc("email_modelo", {p_id: id}); if(error){ toastPd(error.message); return; } EM.edit = data; EM.novo = false; }
  else { EM.edit = {id_modelo: "", nome_modelo: "", finalidade: (EM.dados.tipos[0] || {}).nome || "", assunto: "", corpo_html: "<p><br></p>", nome_remetente: "Educacional Wainer Psicologia", ativo: true, anexos: [], linhas: [], vinculos: [], versoes: [], envios: []}; EM.novo = true; }
  if(location.hash !== "#email-modelos") location.hash = "email-modelos"; else render(true);
  scrollTo(0, 0);
}
function emVoltar(){ if(EM.sujo && !confirm("Sair sem salvar as alterações deste e-mail?")) return; EM.edit = null; EM.sujo = false;
  if(EM.volta){ const v = EM.volta; EM.volta = null; location.hash = v; return; } render(true); }

function emEditor(m){
  const e = EM.edit, pode = emPode(), so = pode ? "" : " disabled", tipo = emTipo(e.finalidade) || {};
  m.querySelector("h1").textContent = EM.novo ? "Novo e-mail" : e.nome_modelo;
  const p = m.querySelector("h1 + p"); if(p) p.textContent = EM.novo ? "Escreva o texto, escolha o tipo e salve. Depois vincule os cursos e, se precisar, anexe arquivos." : (e.id_modelo + " · última alteração " + emData(e.atualizado_em) + (e.atualizado_por ? " por " + e.atualizado_por : ""));
  m.innerHTML += '<div class="em-voltar"><button class="btn" type="button" data-em-voltar="1">← Todos os e-mails</button>'
    + (pode && !EM.novo ? '<button class="btn" type="button" data-em-duplicar="' + esc(e.id_modelo) + '" title="Cria uma cópia desativada, sem cursos vinculados, para usar o mesmo layout em outro e-mail">⧉ Duplicar este e-mail</button>' : '') + '</div>'
    + '<div class="em-ed">'
    + '<div class="em-col">'
    + '<section class="em-box"><h2>Identificação</h2><div class="em-g2">'
    + '<label>Nome do e-mail<input id="em-nome" maxlength="120" value="' + esc(e.nome_modelo || "") + '" placeholder="ex.: Boas-vindas – Pós em TCC"' + so + '></label>'
    + '<label>Tipo de e-mail<select id="em-tipo"' + so + '>' + EM.dados.tipos.map(t => '<option' + (t.nome === e.finalidade ? " selected" : "") + '>' + esc(t.nome) + '</option>').join("") + '</select></label></div>'
    + '<p class="hint em-quando" id="em-quando">' + esc(tipo.quando_sai || "") + '</p>'
    + '<label class="em-chk"><input type="checkbox" id="em-ativo"' + (e.ativo ? " checked" : "") + so + '> Ativado (sai nos envios; desativado não sai em nenhum envio automático, só no teste)</label></section>'
    + '<section class="em-box"><h2>Mensagem</h2>'
    + '<label>Assunto<input id="em-assunto" maxlength="200" value="' + esc(e.assunto || "") + '"' + so + '></label>'
    + '<div class="em-g2"><label>Nome de quem envia<input id="em-remetente" maxlength="80" value="' + esc(e.nome_remetente || "Educacional Wainer Psicologia") + '"' + so + '></label>'
    + '<label>Sai de<input value="educacional@wainerpsicologia.com.br" disabled></label></div>'
    + (pode ? '<div class="em-barra" role="toolbar" aria-label="Formatação">'
      + [["bold", "<b>N</b>", "Negrito"], ["italic", "<i>I</i>", "Itálico"], ["underline", "<u>S</u>", "Sublinhado"]].map(([c, t, n]) => '<button type="button" data-em-cmd="' + c + '" title="' + n + '" aria-label="' + n + '">' + t + '</button>').join("")
      + '<span class="em-sep"></span><button type="button" data-em-cmd="link" title="Inserir link">🔗 Link</button><button type="button" data-em-cmd="unlink" title="Tirar link">Tirar link</button>'
      + '<span class="em-sep"></span><button type="button" data-em-cmd="insertUnorderedList" title="Lista">• Lista</button><button type="button" data-em-cmd="insertOrderedList" title="Lista numerada">1. Lista</button>'
      + '<span class="em-sep"></span><button type="button" data-em-cmd="removeFormat" title="Limpar formatação">Limpar</button>'
      + '<span class="em-sep"></span><select data-em-campo="1" aria-label="Inserir campo do aluno"><option value="">+ Inserir campo do aluno</option>' + EM_CAMPOS.map(([k, n]) => '<option value="' + k + '">' + esc(n) + (EM_DICA[k] ? " (" + EM_DICA[k] + ")" : "") + '</option>').join("") + '</select>'
      + '</div>' : '')
    + (e.layout ? '<p class="hint">Clique num texto (cabeçalho ou bloco) e use a barra para formatar ou inserir um campo do aluno.</p></section>' + emLayoutHtml(e.layout, pode)
      : '<div id="em-corpo" class="em-corpo"' + (pode ? ' contenteditable="true"' : '') + ' aria-label="Texto do e-mail">' + emLimpar(e.corpo_html || "<p><br></p>") + '</div>'
      + '<p class="hint">Os campos entre chaves, como <code>{{primeiro_nome}}</code>, viram os dados de cada aluno no envio. Colar de outro lugar mantém só negrito, itálico, sublinhado, links e listas.</p>'
      + (pode ? '<div class="em-design-cta"><div><b>Design novo</b><span class="hint">Cabeçalho com o nome do aluno, quadro de acesso com botão, itens com ícone e contatos. O texto atual vira o primeiro bloco.</span></div><button class="btn" type="button" data-em-design="1">Usar o design novo</button></div>' : '')
      + '</section>')
    + '<section class="em-box"><h2>Anotações internas</h2><textarea id="em-obs" rows="3" placeholder="Para a equipe: quando usar este e-mail, o que muda por turma…"' + so + '>' + esc(e.observacoes || "") + '</textarea></section>'
    + '</div>'
    + '<div class="em-col">'
    + '<section class="em-box"><div class="em-box-cab"><h2>Prévia</h2><button class="btn" type="button" data-em-previa="1">Atualizar prévia</button></div>'
    + '<p class="hint">Com um aluno de exemplo (Maria da Silva).</p><div class="em-prev-assunto" id="em-prev-assunto"></div><div class="em-prev" id="em-prev"></div>'
    + (EM.novo ? '' : '<button class="btn" type="button" data-em-teste="1" style="margin-top:10px">' + P.icon("mail") + 'Enviar teste para mim</button>') + '</section>'
    + emAnexosHtml()
    + emVinculosHtml()
    + (EM.novo ? '' : emHistoricoHtml())
    + '</div></div>'
    + (pode ? '<div class="em-salvar"><span class="hint" id="em-estado">' + (EM.novo ? 'E-mail novo, ainda não salvo.' : 'Sem alterações.') + '</span><button class="btn" type="button" data-em-voltar="1">Cancelar</button><button class="btn primary" type="button" data-em-salvar="1">Salvar e-mail</button></div>' : '');
  emPrevia();
}

/* ---------- enviar para um aluno específico ---------- */
const emUsaLab = e => (String(e.corpo_html || "") + JSON.stringify(e.layout || {}) + String(e.assunto || "")).includes("codigo_laboratorio");
const emPodeLab = () => !!(typeof EU !== "undefined" && EU && P.tem(EU.permissoes, "educacional.laboratorio"));
function emEnvioAbrir(id){
  EM.envio = {modelo: id || ""};
  $("dlg").innerHTML = '<div class="dlg pd-ficha em-envio-dlg"><div class="pd-cab"><div><h2>Enviar e-mail para um aluno</h2><p class="hint">Escolha o e-mail e o aluno. Sai do educacional@, com os anexos, em até 1 minuto.</p></div><button class="pd-x" type="button" data-fechar="1" aria-label="Fechar">×</button></div><div id="em-envio-corpo">' + emEnviarHtml() + '</div></div>';
  if(!$("dlg").open) $("dlg").showModal();
  const f = $(id ? "em-envio-busca" : "em-envio-modelo"); if(f) f.focus();
}
function emEnvioModelos(){
  const tipos = (EM.dados.tipos || []).map(t => t.nome), grupos = {};
  (EM.dados.modelos || []).filter(m => m.ativo && m.tem_texto).forEach(m => (grupos[m.tipo] = grupos[m.tipo] || []).push(m));
  return Object.keys(grupos).sort((a, b) => tipos.indexOf(a) - tipos.indexOf(b)).map(g => '<optgroup label="' + esc(g) + '">' + grupos[g].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")).map(m => '<option value="' + esc(m.id) + '"' + (m.id === EM.envio.modelo ? " selected" : "") + '>' + esc(m.nome) + '</option>').join("") + '</optgroup>').join("");
}
function emEnviarHtml(){
  const A = EM.envio || {}, mod = ((EM.dados || {}).modelos || []).find(m => m.id === A.modelo);
  const lab = mod && /laborat/i.test(mod.tipo + " " + mod.nome) && !emPodeLab();
  return '<section class="em-envio" id="em-envio">'
    + '<label>E-mail<select class="sel" id="em-envio-modelo"><option value="">Escolha o e-mail…</option>' + emEnvioModelos() + '</select></label>'
    + (mod && !mod.ativo ? '<p class="hint em-aviso">Este e-mail está desativado: ative para poder enviar.</p>' : '')
    + (lab ? '<p class="hint em-aviso">Este e-mail leva o código do Laboratório e só pode ser enviado por quem cuida dos Códigos do Laboratório.</p>' : '')
    + (A.aluno
      ? '<div class="em-envio-aluno"><div><b>' + esc(A.aluno.nome || "") + '</b><span class="hint">' + esc(A.aluno.email || "sem e-mail") + '</span></div><button type="button" class="lnk" data-em-envio="trocar">Trocar aluno</button></div>'
        + '<label>Matrícula (curso e turma no e-mail)<select class="sel" id="em-envio-mat"><option value="">Sem matrícula</option>' + (A.aluno.matriculas || []).map(m => '<option value="' + esc(m.id) + '"' + (m.id === A.mat ? " selected" : "") + '>' + esc(m.curso + (m.turma ? " · " + m.turma : "") + " (" + (m.status || "?") + ")") + '</option>').join("") + '</select></label>'
        + '<label>Enviar para o e-mail<input id="em-envio-email" type="email" value="' + esc(A.email || "") + '"></label>'
        + '<div class="em-envio-acoes"><button class="btn primary" type="button" data-em-envio="enviar"' + (A.enviando ? " disabled" : "") + '>' + P.icon("mail") + (A.enviando ? "Enviando…" : "Enviar para o aluno") + '</button></div>'
        + (A.msg ? '<p class="em-envio-msg ' + (A.ok ? "ok" : A.erro ? "mau" : "") + '">' + esc(A.msg) + '</p>' : '')
      : '<label>Aluno<input id="em-envio-busca" placeholder="Busque pelo nome, e-mail ou CPF" autocomplete="off" value="' + esc(A.q || "") + '"></label><div id="em-envio-res">' + emEnvioRes() + '</div>')
    + '</section>';
}
function emEnvioRes(){
  const A = EM.envio || {};
  if(A.buscando) return '<p class="hint">Buscando…</p>';
  if(!A.res) return '';
  if(!A.res.length) return '<p class="hint">Nenhum aluno encontrado.</p>';
  return '<ul class="em-envio-lista">' + A.res.map((a, i) => '<li><button type="button" data-em-envio-escolher="' + i + '"><b>' + esc(a.nome || "") + '</b><span>' + esc(a.email || "sem e-mail") + ' · ' + (a.matriculas || []).length + ' matrícula(s)</span></button></li>').join("") + '</ul>';
}
function emEnvioRedesenhar(){ const w = $("em-envio-corpo"); if(w) w.innerHTML = emEnviarHtml(); }
async function emEnvioBuscar(q){
  EM.envio = Object.assign(EM.envio || {}, {q, res: null});
  if(q.trim().length < 3){ const r = $("em-envio-res"); if(r) r.innerHTML = ""; return; }
  EM.envio.buscando = true; const r0 = $("em-envio-res"); if(r0) r0.innerHTML = emEnvioRes();
  const {data, error} = await sb.rpc("email_alunos_buscar", {p_q: q.trim()});
  if((EM.envio || {}).q !== q) return;
  EM.envio.buscando = false; EM.envio.res = error ? [] : (data || []);
  if(error) toastPd(error.message);
  const r = $("em-envio-res"); if(r) r.innerHTML = emEnvioRes();
}
async function emEnvioEnviar(){
  const A = EM.envio, e = ((EM.dados || {}).modelos || []).find(m => m.id === A.modelo);
  if(!e){ toastPd("Escolha o e-mail."); const s = $("em-envio-modelo"); if(s) s.focus(); return; }
  A.mat = $("em-envio-mat").value; A.email = $("em-envio-email").value.trim();
  if(!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(A.email)){ toastPd("Informe um e-mail válido."); return; }
   if(!confirm("Enviar \"" + e.nome + "\" para " + A.aluno.nome + " (" + A.email + ")?")) return;
  A.enviando = true; A.msg = ""; emEnvioRedesenhar();
  const {data, error} = await sb.rpc("email_enviar_aluno", {p_id_modelo: e.id, p_id_aluno: A.aluno.id, p_id_matricula: A.mat || null, p_email: A.email});
  if(error){ A.enviando = false; A.erro = true; A.ok = false; A.msg = error.message; emEnvioRedesenhar(); return; }
  A.msg = "Na fila: sai em até 1 minuto…"; A.erro = false; emEnvioRedesenhar();
  for(let i = 0; i < 40; i++){
    await new Promise(r => setTimeout(r, 4000));
    if(EM.envio !== A) return;
    const {data: st} = await sb.rpc("email_fila_situacao", {p_id: data.id});
    if(st && st.status === "enviado"){ A.enviando = false; A.ok = true; A.msg = "Enviado para " + st.para + "."; emEnvioRedesenhar(); toastPd("E-mail enviado para " + A.aluno.nome + "."); return; }
    if(st && st.status === "erro"){ A.enviando = false; A.erro = true; A.msg = "Não saiu: " + (st.erro || "erro no envio"); emEnvioRedesenhar(); return; }
  }
  A.enviando = false; A.msg = "Ainda na fila. Confira em alguns minutos nos envios recentes."; emEnvioRedesenhar();
}

function emAnexosHtml(){
  const e = EM.edit, pode = emPode();
  return '<section class="em-box"><h2>Anexos</h2>'
    + (EM.novo ? '<p class="hint">Salve o e-mail para anexar arquivos.</p>'
      : ((e.anexos || []).length ? '<ul class="em-anexos">' + e.anexos.map(a => '<li><span>📎 <a href="#" data-em-baixar="' + esc(a.caminho) + '">' + esc(a.nome) + '</a> <span class="hint">' + emTam(a.tamanho) + '</span></span>'
          + (pode ? '<button type="button" class="lnk" data-em-tirar-anexo="' + esc(a.id) + '">Tirar</button>' : '') + '</li>').join("") + '</ul>' : '<p class="hint">Nenhum anexo. Os anexos vão em todo envio deste e-mail.</p>')
        + (pode ? '<label class="btn em-subir">' + P.icon("plus") + 'Anexar arquivo<input type="file" id="em-arquivo" multiple hidden></label><p class="hint">Até 10 MB por arquivo (PDF, imagem, documento).</p>' : ''))
    + '</section>';
}

function emVinculosHtml(){
  const e = EM.edit, pode = emPode(), tipo = emTipo(e.finalidade) || {};
  if(EM.novo) return '<section class="em-box"><h2>Cursos vinculados</h2><p class="hint">Salve o e-mail para vincular cursos.</p></section>';
  if(tipo.usa_mapeamento){
    const porCurso = {};
    (e.linhas || []).forEach(l => (l.cursos.length ? l.cursos : ["—"]).forEach(c => (porCurso[c] = porCurso[c] || []).push(l)));
    const cursos = Object.keys(porCurso).sort((a, b) => emCurso(a).localeCompare(emCurso(b), "pt-BR"));
    return '<section class="em-box"><h2>Cursos e produtos que recebem este e-mail</h2>'
      + '<p class="hint">Cada produto vendido (linha do Mapeamento de integrações) tem um e-mail de boas-vindas. Um curso pode ter e-mails diferentes por produto (ex.: avulso, combo, combo de 1 ano).</p>'
      + (cursos.length ? '<p class="em-vinc-resumo">' + cursos.length + ' curso' + (cursos.length > 1 ? 's' : '') + ' · ' + (e.linhas || []).length + ' produto' + ((e.linhas || []).length > 1 ? 's' : '') + '</p><div class="em-vinc">' + cursos.map(c => '<details' + (cursos.length <= 3 ? ' open' : '') + '><summary><b>' + esc(emCurso(c)) + '</b> <span class="hint">' + porCurso[c].length + ' produto' + (porCurso[c].length > 1 ? 's' : '') + '</span></summary><ul>'
          + porCurso[c].map(l => '<li><span>' + esc(l.titulo || l.id_integracao) + ' <span class="hint">' + esc(l.origem || "") + (l.cursos.length > 1 ? ' · combo' : '') + (l.turma ? ' · turma ' + esc(l.turma) : '') + '</span></span>'
            + (pode ? '<button type="button" class="lnk" data-em-desv-linha="' + esc(l.id) + '">Desvincular</button>' : '') + '</li>').join("") + '</ul></details>').join("") + '</div>'
        : '<p class="hint em-aviso">Nenhum produto usa este e-mail ainda.</p>')
      + (pode ? '<div class="em-add"><label>Vincular a um curso<select id="em-curso-add"><option value="">Escolha o curso…</option>' + EM.dados.cursos.filter(c => !/encerr|inativ/i.test(c.situacao || "")).map(c => '<option value="' + esc(c.id) + '"' + (c.id === EM.cursoSel ? " selected" : "") + '>' + esc(c.nome) + '</option>').join("") + '</select></label>'
        + (EM.linhas ? emLinhasHtml() : '') + '</div>' : '')
      + '</section>';
  }
  return '<section class="em-box"><h2>Cursos vinculados</h2>'
    + '<p class="hint">' + esc(tipo.quando_sai || "") + '</p>'
    + ((e.vinculos || []).length ? '<div class="em-chips">' + e.vinculos.map(c => '<span class="em-chip">' + esc(emCurso(c)) + (pode ? ' <button type="button" class="em-x" data-em-desv-curso="' + esc(c) + '" aria-label="Desvincular ' + esc(emCurso(c)) + '">×</button>' : '') + '</span>').join("") + '</div>' : '<p class="hint em-aviso">Nenhum curso vinculado.</p>')
    + (pode ? '<div class="em-add"><label>Vincular a um curso<select id="em-curso-vinc"><option value="">Escolha o curso…</option>' + EM.dados.cursos.filter(c => !(e.vinculos || []).includes(c.id)).map(c => '<option value="' + esc(c.id) + '">' + esc(c.nome) + '</option>').join("") + '</select></label></div>' : '')
    + '</section>';
}

function emLinhasHtml(){
  const e = EM.edit;
  if(!EM.linhas.length) return '<p class="hint">Este curso não tem produtos ativos no Mapeamento de integrações.</p>';
  return '<div class="em-linhas"><p class="hint">Marque os produtos de <b>' + esc(emCurso(EM.cursoSel)) + '</b> que devem receber este e-mail:</p>'
    + EM.linhas.map(l => '<label class="em-linha"><input type="checkbox" value="' + esc(l.id) + '"' + (l.modelo === e.id_modelo ? " checked" : "") + '><span><b>' + esc(l.titulo || l.id_integracao) + '</b><small>' + esc(l.origem || "") + (l.combo ? ' · combo' : '') + (l.turma ? ' · turma ' + esc(l.turma) : '')
      + (l.modelo && l.modelo !== e.id_modelo ? ' · hoje recebe <b>' + esc(emNomeModelo(l.modelo)) + '</b>' : !l.modelo ? ' · hoje sem e-mail' : '') + '</small></span></label>').join("")
    + '<div class="em-linhas-acoes"><button type="button" class="lnk" data-em-marcar="1">Marcar todos</button><button class="btn primary" type="button" data-em-salvar-linhas="1">Salvar vínculos</button></div></div>';
}
const emNomeModelo = id => { const x = ((EM.dados || {}).modelos || []).find(m => m.id === id); return x ? x.nome : id; };

function emHistoricoHtml(){
  const e = EM.edit, pode = emPode();
  return '<section class="em-box"><h2>Envios recentes</h2>'
    + ((e.envios || []).length ? '<ul class="em-lista">' + e.envios.map(x => '<li><span>' + esc(x.nome || x.para || "") + ' <span class="hint">' + esc(x.para || "") + '</span></span><span class="hint">' + emData(x.em) + (x.origem && x.origem !== "Automático" ? ' · ' + esc(x.origem) : '') + '</span></li>').join("") + '</ul>' : '<p class="hint">Nenhum envio registrado.</p>')
    + '<h2 style="margin-top:16px">Versões anteriores</h2>'
    + ((e.versoes || []).length ? '<ul class="em-lista">' + e.versoes.map(v => '<li><span>' + emData(v.em) + ' <span class="hint">' + esc(v.por || "") + '</span></span>' + (pode ? '<button type="button" class="lnk" data-em-restaurar="' + v.id + '">Voltar para esta</button>' : '') + '</li>').join("") + '</ul>' : '<p class="hint">A cada alteração no texto ou no assunto, a versão anterior fica guardada aqui.</p>')
    + '</section>';
}

/* ---------- design em blocos (modelos_email.layout) ---------- */
const EM_BLOCOS = {
  texto: {nome: "Texto", campos: [["html", "Texto", "rico"]]},
  secao: {nome: "Título de seção", campos: [["titulo", "Título (sai em letras maiúsculas)", "linha"]]},
  acesso: {nome: "Quadro de acesso", campos: [["titulo", "Título", "linha"], ["usuario", "Usuário", "linha"], ["senha", "Senha", "linha"], ["link", "Link do botão", "link"], ["botao", "Texto do botão", "linha"], ["obs", "Observação", "rico"]]},
  item: {nome: "Item com ícone", campos: [["icone", "Ícone (emoji)", "icone"], ["titulo", "Título", "linha"], ["html", "Texto", "rico"], ["link", "Link de um botão (opcional)", "link"], ["botao", "Texto do botão", "linha"]]},
  destaque: {nome: "Destaque", campos: [["icone", "Ícone (emoji)", "icone"], ["html", "Texto", "rico"]]},
  codigo: {nome: "Código em destaque", campos: [["titulo", "Título", "linha"], ["valor", "Código", "linha"], ["obs", "Observação", "rico"]]},
  botao: {nome: "Botão", campos: [["texto", "Texto do botão", "linha"], ["link", "Link", "link"], ["estilo", "Estilo", "estilo"]]},
  contatos: {nome: "Contatos", campos: [["itens", "", "itens"]]},
  despedida: {nome: "Despedida", campos: [["html", "Texto", "rico"]]},
  progresso: {nome: "Progresso do aluno (Engajamento)", campos: [["titulo", "Título", "linha"], ["html", "Texto abaixo (opcional)", "rico"]]},
  proximas: {nome: "Próximos passos no curso (Engajamento)", campos: [["titulo", "Título", "linha"], ["botao", "Texto do botão para continuar", "linha"], ["max", "Quantas atividades mostrar (1 a 3)", "linha"]]},
  aulas: {nome: "Próximos encontros ao vivo (Engajamento)", campos: [["titulo", "Título", "linha"], ["html", "Texto abaixo (opcional)", "rico"]]}
};
const emBlocoNovo = tp => ({
  texto: {tipo: "texto", html: "<p><br></p>"}, secao: {tipo: "secao", titulo: "Novo título"},
  acesso: {tipo: "acesso", titulo: "Seu acesso ao Portal EAD Wainer", usuario: "{{email}}", senha: "123456", link: "https://wainerpsicologiaead.com.br/", botao: "Entrar no Portal EAD →", obs: "<p>Já tem cadastro? Use a sua senha atual.</p>"},
  item: {tipo: "item", icone: "📌", titulo: "Título do item", html: "<p><br></p>"}, destaque: {tipo: "destaque", icone: "⚠️", html: "<p><br></p>"},
  codigo: {tipo: "codigo", titulo: "Seu código", valor: "{{codigo_laboratorio}}", obs: ""}, botao: {tipo: "botao", texto: "Abrir", link: "https://", estilo: "cheio"},
  contatos: {tipo: "contatos", itens: [{titulo: "Acadêmico", texto: "educacional@wainerpsicologia.com.br\nWhatsApp 55 51 9590-6685"}, {titulo: "Financeiro", texto: "financeiro@wainerpsicologia.com.br\nWhatsApp 55 51 9590-6685"}]},
  despedida: {tipo: "despedida", html: "<p>Um abraço carinhoso,</p><p><b>Equipe Educacional Wainer</b></p>"},
  progresso: {tipo: "progresso", titulo: "Seu progresso", html: ""}, proximas: {tipo: "proximas", titulo: "Seus próximos passos", botao: "Continuar meus estudos →", max: "3"},
  aulas: {tipo: "aulas", titulo: "Próximos encontros ao vivo", html: ""}
}[tp] || {tipo: "texto", html: "<p><br></p>"});
const emAddSel = at => '<label class="em-add-bl"><select data-em-add="' + at + '" aria-label="Adicionar bloco"><option value="">+ Adicionar bloco aqui</option>' + Object.entries(EM_BLOCOS).map(([k, b]) => '<option value="' + k + '">' + esc(b.nome) + '</option>').join("") + '</select></label>';
function emCampoBloco(b, [k, rot, kind], pode){
  const so = pode ? "" : " disabled", v = b[k] == null ? "" : b[k];
  if(kind === "rico") return '<div class="em-campo"><span>' + esc(rot) + '</span><div class="em-rico" data-k="' + k + '"' + (pode ? ' contenteditable="true"' : '') + ' aria-label="' + esc(rot) + '">' + emLimpar(v || "<p><br></p>") + '</div></div>';
  if(kind === "estilo") return '<label class="em-campo">' + esc(rot) + '<select class="sel" data-k="' + k + '"' + so + '><option value="cheio"' + (v !== "contorno" ? " selected" : "") + '>Verde cheio</option><option value="contorno"' + (v === "contorno" ? " selected" : "") + '>Só contorno</option></select></label>';
  if(kind === "itens") return '<div class="em-contatos">' + (b.itens || []).map((c, j) => '<div class="em-contato" data-j="' + j + '"><input data-c="titulo" value="' + esc(c.titulo || "") + '" placeholder="Título (ex.: Acadêmico)"' + so + '><textarea data-c="texto" rows="2" placeholder="E-mail, WhatsApp…"' + so + '>' + esc(c.texto || "") + '</textarea>'
      + (pode ? '<button type="button" class="lnk" data-em-bl="menos-contato" data-k="' + j + '">Tirar</button>' : '') + '</div>').join("") + (pode ? '<button type="button" class="lnk" data-em-bl="mais-contato">+ Contato</button>' : '') + '</div>';
  return '<label class="em-campo' + (kind === "icone" ? ' curto' : '') + '">' + esc(rot) + '<input data-k="' + k + '" value="' + esc(v) + '"' + (kind === "link" ? ' type="url" placeholder="https://"' : '') + (kind === "icone" ? ' maxlength="8"' : '') + so + '></label>';
}
function emBlocoHtml(b, i, n, pode){
  const d = EM_BLOCOS[b.tipo] || EM_BLOCOS.texto;
  return '<div class="em-bl" data-i="' + i + '" data-tipo="' + esc(b.tipo) + '"><div class="em-bl-cab"><b>' + esc(d.nome) + '</b>'
    + (pode ? '<span class="em-bl-acoes"><button type="button" data-em-bl="sobe" title="Subir"' + (i ? '' : ' disabled') + '>↑</button><button type="button" data-em-bl="desce" title="Descer"' + (i < n - 1 ? '' : ' disabled') + '>↓</button><button type="button" data-em-bl="copia" title="Duplicar bloco">⧉</button><button type="button" data-em-bl="tira" title="Tirar bloco">×</button></span>' : '')
    + '</div><div class="em-bl-campos">' + d.campos.map(c => emCampoBloco(b, c, pode)).join("") + '</div></div>';
}
function emBlocosHtml(L, pode){
  const bl = L.blocos || [];
  return bl.map((b, i) => (pode ? emAddSel(i) : '') + emBlocoHtml(b, i, bl.length, pode)).join("") + (pode ? emAddSel(bl.length) : '');
}
function emLayoutHtml(L, pode){
  const c = L.cab || {}, so = pode ? "" : " disabled";
  return '<section class="em-box em-cab-l"><h2>Cabeçalho</h2>'
    + '<div class="em-g2"><label>Rótulo (acima do título)<input data-cab="rotulo" value="' + esc(c.rotulo || "") + '" placeholder="ex.: Pós-Graduação · Boas-vindas"' + so + '></label>'
    + '<label>Título<input data-cab="titulo" value="' + esc(c.titulo || "") + '" placeholder="ex.: Boas-vindas, {{primeiro_nome}}!"' + so + '></label></div>'
    + '<label>Linha abaixo do título<input data-cab="sub" value="' + esc(c.sub || "") + '" placeholder="ex.: {{curso_turma}}"' + so + '></label>'
    + '<p class="hint">Use <code>{{curso_turma}}</code> (curso com a turma) ou o nome do curso seguido de <code>{{turma_sep}}</code>. A turma só aparece em Pós-Graduação, Especialização e Formação em Terapia do Esquema, e não aparece quando é "Única".</p>'
    + '<label>Resumo na caixa de entrada<input data-cab="preheader" value="' + esc(c.preheader || "") + '" placeholder="Aparece ao lado do assunto no Gmail"' + so + '></label></section>'
    + '<section class="em-box"><h2>Blocos do e-mail</h2><p class="hint">Na ordem em que aparecem. Use ↑ ↓ para mudar a ordem e ⧉ para repetir um bloco.</p><div id="em-blocos">' + emBlocosHtml(L, pode) + '</div></section>';
}
function emRedesenharBlocos(){ const w = $("em-blocos"); if(w) w.innerHTML = emBlocosHtml(EM.edit.layout, emPode()); }
function emLerLayout(){
  const L = EM.edit.layout || {cab: {}, blocos: []}, cab = Object.assign({}, L.cab);
  document.querySelectorAll(".em-cab-l [data-cab]").forEach(x => cab[x.dataset.cab] = x.value.trim());
  const els = [...document.querySelectorAll("#em-blocos .em-bl")];
  if(!els.length && document.getElementById("em-blocos") === null) return {cab, blocos: L.blocos || []};
  const blocos = els.map(el => {
    const b = {tipo: el.dataset.tipo};
    el.querySelectorAll("[data-k]").forEach(x => { if(x.matches(".em-rico")) b[x.dataset.k] = emLimpar(x.innerHTML); else if(x.matches("input, select, textarea")) b[x.dataset.k] = x.value.trim(); });
    if(b.tipo === "contatos") b.itens = [...el.querySelectorAll(".em-contato")].map(c => ({titulo: c.querySelector("[data-c=titulo]").value.trim(), texto: c.querySelector("[data-c=texto]").value.trim()}));
    return b;
  });
  return {cab, blocos};
}
const emTextoDoLayout = L => (L.blocos || []).map(b => b.html || b.obs || (b.titulo ? "<p>" + esc(b.titulo) + "</p>" : "")).filter(Boolean).join("") || "<p>(e-mail com design em blocos)</p>";
async function emDuplicar(id){
  if(emDuplicar.ocupado) return;
  if(EM.sujo && !confirm("Duplicar a versão salva? As alterações não salvas deste e-mail não vão para a cópia.")) return;
  emDuplicar.ocupado = true; toastPd("Criando a cópia…");
  const {data, error} = await sb.rpc("email_modelo_duplicar", {p_id_modelo: id});
  emDuplicar.ocupado = false;
  if(error) return toastPd("Não consegui duplicar: " + error.message);
  EM.sujo = false; await emCarregar(true); await emAbrir(data);
  toastPd("Você está na cópia (" + data + "): desativada e sem cursos vinculados. Ajuste o nome e o texto, salve, vincule os cursos e ative.");
  const n = $("em-nome"); if(n){ n.focus(); n.select(); }
}

/* ---------- texto: só formatação simples e segura ---------- */
function emLimpar(html){
  const doc = new DOMParser().parseFromString('<div>' + String(html || "") + '</div>', "text/html"), raiz = doc.body.firstChild;
  const OK = {P: 1, BR: 1, B: 1, I: 1, U: 1, A: 1, UL: 1, OL: 1, LI: 1, H3: 1};
  const troca = {STRONG: "B", EM: "I", DIV: "P", H1: "H3", H2: "H3", H4: "H3"};
  (function limpar(no){
    [...no.childNodes].forEach(c => {
      if(c.nodeType === 3) return;
      if(c.nodeType !== 1){ c.remove(); return; }
      limpar(c);
      let tag = troca[c.tagName] || c.tagName;
      if(c.tagName === "SPAN"){ const s = c.getAttribute("style") || ""; const w = [];
        if(/font-weight:\s*(bold|[6-9]00)/i.test(s)) w.push("B"); if(/font-style:\s*italic/i.test(s)) w.push("I"); if(/text-decoration[^;]*underline/i.test(s)) w.push("U");
        if(w.length){ let el = doc.createElement(w[0]); let dentro = el; w.slice(1).forEach(t => { const x = doc.createElement(t); dentro.appendChild(x); dentro = x; }); while(c.firstChild) dentro.appendChild(c.firstChild); c.replaceWith(el); return; } }
      if(!OK[tag]){ if(/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|FORM|INPUT|BUTTON|SELECT|TEXTAREA|META|LINK)$/.test(c.tagName)){ c.remove(); return; } c.replaceWith(...c.childNodes); return; }
      const n = tag === c.tagName ? c : doc.createElement(tag); if(n !== c){ while(c.firstChild) n.appendChild(c.firstChild); c.replaceWith(n); }
      const href = n.tagName === "A" ? (n.getAttribute("href") || "") : null;
      [...n.attributes].forEach(a => n.removeAttribute(a.name));
      if(href !== null){ if(/^(https?:|mailto:)/i.test(href.trim())) n.setAttribute("href", href.trim()); else n.replaceWith(...n.childNodes); }
    });
  })(raiz);
  // texto solto vira parágrafo
  [...raiz.childNodes].forEach(c => { if(c.nodeType === 3 && c.textContent.trim()){ const p = doc.createElement("p"); c.replaceWith(p); p.appendChild(c); } else if(c.nodeType === 1 && /^(B|I|U|A|BR)$/.test(c.tagName)){ const p = doc.createElement("p"); c.replaceWith(p); p.appendChild(c); } });
  raiz.querySelectorAll("p").forEach(p => { if(!p.textContent.trim() && !p.querySelector("br")) p.innerHTML = "<br>"; });
  return raiz.innerHTML.replace(/&nbsp;/g, " ") || "<p><br></p>";
}

function emColetar(){
  const layout = EM.edit.layout ? emLerLayout() : null;
  const corpo = layout ? (EM.edit.corpo_html && EM.edit.corpo_html.replace(/<[^>]+>/g, "").trim() ? EM.edit.corpo_html : emTextoDoLayout(layout)) : emLimpar($("em-corpo").innerHTML);
  return {id: EM.novo ? null : EM.edit.id_modelo, nome: $("em-nome").value.trim(), tipo: $("em-tipo").value, assunto: $("em-assunto").value.trim(),
    corpo_html: corpo, layout, nome_remetente: $("em-remetente").value.trim(), ativo: $("em-ativo").checked, observacoes: $("em-obs").value.trim()};
}
async function emPrevia(){
  const c = $("em-corpo"); if(!c && !EM.edit.layout) return;
  const {data, error} = await sb.rpc("email_edu_previa", {p_id_modelo: EM.edit.id_modelo || null, p_assunto: $("em-assunto").value, p_corpo: c ? emLimpar(c.innerHTML) : "", p_layout: EM.edit.layout ? emLerLayout() : null});
  if(error){ $("em-prev").textContent = "Não consegui montar a prévia: " + error.message; return; }
  $("em-prev-assunto").textContent = data.assunto || "(sem assunto)";
  $("em-prev").innerHTML = data.html;
}
function emSujo(){ EM.sujo = true; const s = $("em-estado"); if(s) s.textContent = "Alterações não salvas."; clearTimeout(emSujo.t); emSujo.t = setTimeout(emPrevia, 800); }

async function emSalvar(){
  const p = emColetar();
  if(!p.nome) return toastPd("Dê um nome ao e-mail.");
  if(!p.assunto) return toastPd("Preencha o assunto.");
  if(p.layout ? !p.layout.blocos.length : !p.corpo_html.replace(/<[^>]+>/g, "").trim()) return toastPd(p.layout ? "Adicione pelo menos um bloco ao e-mail." : "Escreva o texto do e-mail.");
  const b = document.querySelector("[data-em-salvar]"); if(b){ b.disabled = true; b.textContent = "Salvando…"; }
  const {data, error} = await sb.rpc("email_modelo_salvar", {p});
  if(b){ b.disabled = false; b.textContent = "Salvar e-mail"; }
  if(error) return toastPd(error.message);
  toastPd(EM.novo ? "E-mail criado (" + data + "). Agora vincule os cursos." : "E-mail salvo. Os próximos envios já saem com este texto.");
  EM.sujo = false; await emCarregar(true); await emAbrir(data);
}

async function emSubir(files){
  const e = EM.edit;
  for(const f of files){
    if(f.size > 10485760){ toastPd(f.name + ": maior que 10 MB."); continue; }
    const seguro = f.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w.\-]+/g, "_").slice(-80);
    const caminho = e.id_modelo + "/" + Date.now() + "-" + seguro;
    toastPd("Enviando " + f.name + "…");
    const up = await sb.storage.from("emails-educacional").upload(caminho, f, {contentType: f.type || "application/octet-stream", upsert: false});
    if(up.error){ toastPd("Não consegui enviar " + f.name + ": " + up.error.message); continue; }
    const {error} = await sb.rpc("email_anexo_registrar", {p_id_modelo: e.id_modelo, p_nome: f.name, p_caminho: caminho, p_tamanho: f.size, p_mime: f.type || null});
    if(error){ await sb.storage.from("emails-educacional").remove([caminho]); toastPd(error.message); continue; }
  }
  toastPd("Anexo salvo: vai em todo envio deste e-mail.");
  await emRecarregarEdicao();
}
async function emRecarregarEdicao(){
  const sujo = EM.sujo, rascunho = sujo ? emColetar() : null, cursoSel = EM.cursoSel, linhas = EM.linhas;
  const {data, error} = await sb.rpc("email_modelo", {p_id: EM.edit.id_modelo}); if(error) return toastPd(error.message);
  EM.edit = data; await emCarregar(true);
  if(rascunho){ Object.assign(EM.edit, {nome_modelo: rascunho.nome, finalidade: rascunho.tipo, assunto: rascunho.assunto, corpo_html: rascunho.corpo_html, layout: rascunho.layout, nome_remetente: rascunho.nome_remetente, ativo: rascunho.ativo, observacoes: rascunho.observacoes}); }
  EM.cursoSel = cursoSel; EM.linhas = linhas; render(true); EM.sujo = sujo;
  if(cursoSel){ await emCarregarLinhas(cursoSel); }
}
async function emCarregarLinhas(c){
  EM.cursoSel = c; EM.linhas = null;
  if(c){ const {data, error} = await sb.rpc("email_linhas_curso", {p_id_curso: c}); if(error) return toastPd(error.message); EM.linhas = data || []; }
  const box = $("em-curso-add"); if(box){ const add = box.closest(".em-add"); const ant = add.querySelector(".em-linhas, .em-add > p.hint:last-child"); if(ant) ant.remove(); if(EM.linhas) add.insertAdjacentHTML("beforeend", emLinhasHtml()); }
}

/* ativar ou desativar direto no cartão: desativado não sai em nenhum envio automático (o teste continua funcionando) */
async function emAtivar(b){
  const id = b.dataset.emAtivar, novo = b.getAttribute("aria-checked") !== "true";
  const x = ((EM.dados || {}).modelos || []).find(y => y.id === id) || {};
  if(!novo && (x.cursos || []).length && !confirm("Desativar \"" + (x.nome || id) + "\"?\n\nEle está ligado a " + x.cursos.length + " curso(s) e deixa de sair para os alunos até ser ativado de novo.")) return;
  b.disabled = true;
  const {error} = await sb.rpc("email_modelo_ativar", {p_id_modelo: id, p_ativo: novo});
  b.disabled = false;
  if(error) return alert("Não consegui mudar: " + error.message);
  x.ativo = novo; toastPd(novo ? "E-mail ativado: volta a sair nos envios." : "E-mail desativado: não sai mais nos envios automáticos."); render(true);
}
document.addEventListener("keydown", ev => { if((ev.key === "Enter" || ev.key === " ") && ev.target.matches && ev.target.matches(".em-card[data-em-abrir]")){ ev.preventDefault(); emAbrir(ev.target.dataset.emAbrir); } });
document.addEventListener("click", async ev => {
  const t = ev.target;
  if(t.closest("[data-em-novo]")){ await emAbrir(null); return; }
  const ev1 = t.closest("[data-em-envio-escolher]"); if(ev1){ const a = EM.envio.res[+ev1.dataset.emEnvioEscolher]; EM.envio = {modelo: EM.envio.modelo, aluno: a, mat: ((a.matriculas || []).find(m => m.status === "Ativa") || (a.matriculas || [])[0] || {}).id || "", email: String(a.email || "").split(/[;,\s]+/)[0]}; emEnvioRedesenhar(); return; }
  const ev2 = t.closest("[data-em-envio]"); if(ev2){ if(ev2.dataset.emEnvio === "trocar"){ EM.envio = {modelo: EM.envio.modelo}; emEnvioRedesenhar(); const b = $("em-envio-busca"); if(b) b.focus(); } else await emEnvioEnviar(); return; }
  const ec = t.closest("[data-em-enviar-card]"); if(ec){ ev.stopPropagation(); emEnvioAbrir(ec.dataset.emEnviarCard || ""); return; }
  const dup = t.closest("[data-em-duplicar]"); if(dup){ ev.stopPropagation(); await emDuplicar(dup.dataset.emDuplicar); return; }
  const at = t.closest("[data-em-ativar]"); if(at){ ev.stopPropagation(); await emAtivar(at); return; }
  const ab = t.closest("[data-em-abrir]"); if(ab){ await emAbrir(ab.dataset.emAbrir); return; }
  if(t.closest("[data-em-voltar]")){ emVoltar(); return; }
  if(t.closest("[data-em-design]")){ const c = $("em-corpo"); EM.edit.corpo_html = emLimpar(c.innerHTML);
    EM.edit.layout = {cab: {rotulo: "Educacional", titulo: "Olá, {{primeiro_nome}}!", sub: "{{curso_turma}}", preheader: ""}, blocos: [{tipo: "texto", html: EM.edit.corpo_html}]};
    EM.edit.finalidade = $("em-tipo").value; EM.edit.nome_modelo = $("em-nome").value; EM.edit.assunto = $("em-assunto").value; EM.edit.nome_remetente = $("em-remetente").value; EM.edit.ativo = $("em-ativo").checked; EM.edit.observacoes = $("em-obs").value;
    render(true); EM.sujo = true; const s = $("em-estado"); if(s) s.textContent = "Design novo aplicado: confira e salve."; return; }
  const ba = t.closest("[data-em-bl]"); if(ba){ const L = emLerLayout(), i = +ba.closest(".em-bl").dataset.i, a = ba.dataset.emBl;
    if(a === "sobe" && i > 0) [L.blocos[i - 1], L.blocos[i]] = [L.blocos[i], L.blocos[i - 1]];
    else if(a === "desce" && i < L.blocos.length - 1) [L.blocos[i + 1], L.blocos[i]] = [L.blocos[i], L.blocos[i + 1]];
    else if(a === "copia") L.blocos.splice(i + 1, 0, JSON.parse(JSON.stringify(L.blocos[i])));
    else if(a === "tira"){ if(!confirm("Tirar este bloco do e-mail?")) return; L.blocos.splice(i, 1); }
    else if(a === "mais-contato") (L.blocos[i].itens = L.blocos[i].itens || []).push({titulo: "", texto: ""});
    else if(a === "menos-contato") (L.blocos[i].itens || []).splice(+ba.dataset.k, 1);
    EM.edit.layout = L; emRedesenharBlocos(); emSujo(); return; }
  if(t.closest("[data-em-salvar]")){ emSalvar(); return; }
  if(t.closest("[data-em-previa]")){ emPrevia(); return; }
  const cmd = t.closest("[data-em-cmd]"); if(cmd){ ev.preventDefault(); const c = cmd.dataset.emCmd; const alvo = $("em-corpo") || (EM.foco && EM.foco.isConnected && EM.foco.matches(".em-rico") ? EM.foco : null);
    if(!alvo){ toastPd("Clique antes num texto de bloco para formatar."); return; } alvo.focus();
    if(c === "link"){ const u = prompt("Endereço do link (https://… ou mailto:…)", "https://"); if(!u || !/^(https?:\/\/|mailto:)/i.test(u.trim())) return; document.execCommand("createLink", false, u.trim()); }
    else document.execCommand(c, false, null);
    emSujo(); return; }
  if(t.closest("[data-em-teste]")){
    if(EM.sujo){ toastPd("Salve o e-mail antes: o teste sai com o texto salvo."); return; }
    const {error} = await sb.rpc("email_edu_testar", {p_id_modelo: EM.edit.id_modelo});
    toastPd(error ? error.message : "Teste na fila: chega no seu e-mail em até 1 minuto, com os anexos."); return; }
  const bx = t.closest("[data-em-baixar]"); if(bx){ ev.preventDefault(); const {data, error} = await sb.storage.from("emails-educacional").createSignedUrl(bx.dataset.emBaixar, 300); if(error) return toastPd(error.message); window.open(data.signedUrl, "_blank", "noopener"); return; }
  const ta = t.closest("[data-em-tirar-anexo]"); if(ta){ if(!confirm("Tirar este anexo do e-mail?")) return; const {data, error} = await sb.rpc("email_anexo_remover", {p_id: ta.dataset.emTirarAnexo}); if(error) return toastPd(error.message); if(data) await sb.storage.from("emails-educacional").remove([data]); toastPd("Anexo tirado."); await emRecarregarEdicao(); return; }
  const dl = t.closest("[data-em-desv-linha]"); if(dl){ if(!confirm("Este produto deixa de receber este e-mail de boas-vindas (fica sem e-mail até vincular outro). Continuar?")) return;
    const {error} = await sb.rpc("email_vincular", {p_id_modelo: EM.edit.id_modelo, p_linhas: [dl.dataset.emDesvLinha], p_ligar: false}); if(error) return toastPd(error.message); toastPd("Desvinculado."); await emRecarregarEdicao(); return; }
  const dc = t.closest("[data-em-desv-curso]"); if(dc){ const {error} = await sb.rpc("email_vincular", {p_id_modelo: EM.edit.id_modelo, p_curso: dc.dataset.emDesvCurso, p_ligar: false}); if(error) return toastPd(error.message); await emRecarregarEdicao(); return; }
  if(t.closest("[data-em-marcar]")){ document.querySelectorAll(".em-linhas input[type=checkbox]").forEach(c => c.checked = true); return; }
  if(t.closest("[data-em-salvar-linhas]")){
    const cks = [...document.querySelectorAll(".em-linhas input[type=checkbox]")], lig = cks.filter(c => c.checked).map(c => c.value), des = cks.filter(c => !c.checked && (EM.linhas.find(l => l.id === c.value) || {}).modelo === EM.edit.id_modelo).map(c => c.value);
    const troca = EM.linhas.filter(l => lig.includes(l.id) && l.modelo && l.modelo !== EM.edit.id_modelo);
    if(troca.length && !confirm(troca.length + " produto(s) hoje recebem outro e-mail e passam a receber este. Continuar?")) return;
    if(lig.length){ const {error} = await sb.rpc("email_vincular", {p_id_modelo: EM.edit.id_modelo, p_linhas: lig, p_ligar: true}); if(error) return toastPd(error.message); }
    if(des.length){ const {error} = await sb.rpc("email_vincular", {p_id_modelo: EM.edit.id_modelo, p_linhas: des, p_ligar: false}); if(error) return toastPd(error.message); }
    toastPd("Vínculos salvos: valem para as próximas vendas."); EM.cursoSel = ""; EM.linhas = null; await emRecarregarEdicao(); return; }
  const rs = t.closest("[data-em-restaurar]"); if(rs){ if(EM.sujo){ toastPd("Salve ou descarte as alterações antes."); return; } if(!confirm("Voltar o assunto e o texto para esta versão? A versão atual fica guardada no histórico.")) return;
    const {error} = await sb.rpc("email_modelo_restaurar", {p_versao: +rs.dataset.emRestaurar}); if(error) return toastPd(error.message); toastPd("Versão restaurada."); await emAbrir(EM.edit.id_modelo); return; }
  // tipos
  if(t.closest("[data-emt-novo]")){ emTipoForm({}); return; }
  const te = t.closest("[data-emt-editar]"); if(te){ emTipoForm(EM.dados.tipos.find(x => x.id === te.dataset.emtEditar) || {}); return; }
});
document.addEventListener("input", ev => { if(ev.target.closest("#em-corpo, #em-nome, #em-assunto, #em-remetente, #em-obs, .em-bl, .em-cab-l")) emSujo(); });
document.addEventListener("input", ev => { if(ev.target.id === "em-envio-busca"){ clearTimeout(emEnvioBuscar.t); const q = ev.target.value; emEnvioBuscar.t = setTimeout(() => emEnvioBuscar(q), 350); } });
document.addEventListener("focusin", ev => { const f = ev.target.closest && ev.target.closest(".em-rico, .em-bl input, .em-bl textarea, .em-cab-l input, #em-assunto"); if(f) EM.foco = f; });
document.addEventListener("change", async ev => {
  const t = ev.target;
  if(t.id === "em-envio-modelo"){ EM.envio.modelo = t.value; if(EM.envio.aluno){ EM.envio.mat = ($("em-envio-mat") || {}).value || EM.envio.mat; EM.envio.email = ($("em-envio-email") || {}).value || EM.envio.email; } EM.envio.msg = ""; emEnvioRedesenhar(); return; }
  if(t.id === "em-tipo"){ emSujo(); const q = $("em-quando"); if(q) q.textContent = (emTipo(t.value) || {}).quando_sai || ""; return; }
  if(t.id === "em-ativo"){ emSujo(); return; }
  if(t.matches("[data-em-campo]")){ const k = t.value; t.value = ""; if(!k) return; const txt = "{{" + k + "}}";
    const c = $("em-corpo") || (EM.foco && EM.foco.isConnected ? EM.foco : null); if(!c){ toastPd("Clique antes no texto onde o campo deve entrar."); return; }
    if(c.matches("input, textarea")){ const a = c.selectionStart ?? c.value.length, z = c.selectionEnd ?? a; c.value = c.value.slice(0, a) + txt + c.value.slice(z); c.focus(); c.selectionStart = c.selectionEnd = a + txt.length; }
    else { c.focus(); document.execCommand("insertText", false, txt); }
    emSujo(); return; }
  if(t.matches("[data-em-add]")){ const tp = t.value; t.value = ""; if(!tp) return; const L = emLerLayout(), at = +t.dataset.emAdd; L.blocos.splice(at, 0, emBlocoNovo(tp)); EM.edit.layout = L; emRedesenharBlocos(); emSujo(); return; }
  if(t.closest(".em-bl, .em-cab-l")){ emSujo(); return; }
  if(t.id === "em-arquivo"){ if(t.files.length) await emSubir([...t.files]); return; }
  if(t.id === "em-curso-add"){ await emCarregarLinhas(t.value); return; }
  if(t.id === "em-curso-vinc"){ if(!t.value) return; const {error} = await sb.rpc("email_vincular", {p_id_modelo: EM.edit.id_modelo, p_curso: t.value, p_ligar: true}); if(error) return toastPd(error.message); toastPd("Curso vinculado."); await emRecarregarEdicao(); return; }
});
document.addEventListener("paste", ev => {
  const c = ev.target.closest && ev.target.closest("#em-corpo, .em-rico"); if(!c) return;
  ev.preventDefault();
  const html = ev.clipboardData.getData("text/html"), txt = ev.clipboardData.getData("text/plain");
  const limpo = html ? emLimpar(html) : esc(txt).split(/\r?\n/).map(l => "<p>" + (l || "<br>") + "</p>").join("");
  document.execCommand("insertHTML", false, limpo); emSujo();
});
window.addEventListener("beforeunload", ev => { if(EM.sujo && EM.edit){ ev.preventDefault(); ev.returnValue = ""; } });
window.addEventListener("hashchange", () => { if(location.hash !== "#email-modelos" && EM.edit){ EM.edit = null; EM.sujo = false; } });

/* ---------- tipos ---------- */
TELAS["email-tipos"] = async m => {
  const d = await emCarregar(true);
  m.innerHTML += '<div class="em-topo"><p class="hint" style="margin:0;flex:1">O tipo diz para que serve o e-mail e quando ele sai. Os três primeiros têm envio automático; tipos novos ficam para envio manual até ganharem uma automação.</p>'
    + (emPode() ? '<button class="btn primary" type="button" data-emt-novo="1">' + P.icon("plus") + 'Novo tipo</button>' : '') + '</div>'
    + tabelaHtml([["Tipo", t => '<b>' + esc(t.nome) + '</b><div class="hint">' + esc(t.descricao || "") + '</div>'], ["Quando sai", t => esc(t.quando_sai || "")],
      ["E-mails", t => num(d.modelos.filter(x => x.tipo === t.nome).length), 1],
      ["", t => emPode() ? '<button type="button" class="lnk" data-emt-editar="' + esc(t.id) + '">Editar</button>' : '']], d.tipos);
};
function emTipoForm(t){
  const fixo = ["liberacao", "documentos", "laboratorio"].includes(t.id);
  $("dlg").innerHTML = '<div class="dlg pd-ficha"><div class="pd-cab"><div><h2>' + (t.id ? "Tipo de e-mail" : "Novo tipo de e-mail") + '</h2></div><button class="pd-x" type="button" data-fechar="1" aria-label="Fechar">×</button></div>'
    + '<form class="pd-form" data-emt-form="' + esc(t.id || "") + '">'
    + '<label>Nome<input name="nome" required maxlength="60" value="' + esc(t.nome || "") + '"' + (fixo ? " disabled" : "") + '></label>'
    + '<label>Para que serve<textarea name="descricao" rows="2">' + esc(t.descricao || "") + '</textarea></label>'
    + (fixo ? '<p class="hint">' + esc(t.quando_sai || "") + '</p>' : '<label>Quando sai<textarea name="quando_sai" rows="2" placeholder="Sem envio automático: use o teste ou peça uma automação.">' + esc(t.quando_sai || "") + '</textarea></label>')
    + '<div class="pd-acoes"><button class="btn" type="button" data-fechar="1">Cancelar</button><button class="btn primary" type="submit">Salvar</button></div></form></div>';
  if(!$("dlg").open) $("dlg").showModal();
}
document.addEventListener("submit", async ev => {
  const f = ev.target.closest("[data-emt-form]"); if(!f) return; ev.preventDefault();
  const fd = new FormData(f), id = f.dataset.emtForm, t = EM.dados.tipos.find(x => x.id === id) || {};
  const {error} = await sb.rpc("email_tipo_salvar", {p: {id: id || null, nome: fd.get("nome") || t.nome, descricao: fd.get("descricao"), quando_sai: fd.get("quando_sai") || t.quando_sai}});
  if(error) return toastPd(error.message);
  $("dlg").close(); toastPd("Tipo salvo."); render(true);
});
