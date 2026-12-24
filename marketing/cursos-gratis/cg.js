/* Marketing › Cursos gratuitos: formulários públicos que dão um curso cortesia e o acompanhamento de cada inscrição.
   Acesso restrito ao grupo Sistemas e integrações (permissão marketing.cursos_gratis, página "restrita" no portal.js).
   Banco: cg_formularios, cg_inscricoes, cg_rd_campos e RPCs cg_* (supabase/sql/cursos_gratis.sql). Página pública: curso-gratis/?f=<endereço>.
   Processamento: n8n "CURSOS GRATUITOS · Inscrição → …" + Edge Function cursos-gratis-moodle. */
(async function(){
"use strict";
const P = window.Portal, sb = P.sb, esc = P.esc, $ = i => document.getElementById(i), PAG = "marketing.cursos_gratis";
const RAIZ = location.origin + location.pathname.replace(/marketing\/cursos-gratis\/.*$/, "");
const VIEWS = [["formularios", "Formulários"], ["inscritos", "Inscritos"], ["como", "Como funciona"]];
const TIPOS = {escolha: "Escolher uma opção", multipla: "Marcar várias opções", sim_nao: "Sim ou não", texto: "Texto curto", texto_longo: "Texto longo", data: "Data", uf: "Estado (UF)", secao: "Título de seção"};
const SIT = {rascunho: ["Rascunho", ""], ativo: ["Ativo", "v"], pausado: ["Pausado", "a"], arquivado: ["Arquivado", ""]};
const ISIT = {pendente: ["Na fila", "a"], processando: ["Liberando", "a"], concluida: ["Liberado", "v"], ja_tinha: ["Já tinha o curso", ""], falhou: ["Precisa de atenção", "r"]};
const LIM = 500, S = {eu: null, feito: false, view: "formularios", forms: null, res: {}, cursos: [], rd: [], insc: null, moodle: null, ed: null, sujo: false, aberta: null, arq: false, ff: "", fs: "", fq: "", erro: null};
const msg = e => { const m = String((e && e.message) || e); return /cg_formularios_slug_key/.test(m) ? "Já existe um formulário com este endereço." : /row-level security|permission denied/i.test(m) ? "Sem permissão." : m; };
const toast = t => { const el = $("toast"); el.textContent = t; el.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => el.hidden = true, 3500); };
const slugar = (t, s) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, s).replace(new RegExp("^" + s + "|" + s + "$", "g"), "");
const pill = (m, k) => { const x = m[k] || [k, ""]; return '<span class="pill ' + x[1] + '">' + esc(x[0]) + '</span>'; };
const quando = i => i ? new Date(i).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit"}) : "";
const dia = d => d ? String(d).slice(0, 10).split("-").reverse().join("/") : "";
const link = f => RAIZ + "curso-gratis/?f=" + f.slug;
const F = id => (S.forms || []).find(f => f.id === id), C = id => S.cursos.find(c => c.id === id);
const nomeCurso = c => c ? c.nome + (c.turma ? " · " + c.turma : "") : "";
async function copiar(t, a){ try{ await navigator.clipboard.writeText(t); toast(a || "Copiado."); }catch(_){ window.prompt("Copie:", t); } }

async function carregar(){
  const r = await Promise.all([sb.from("cg_formularios").select("*").order("criado_em", {ascending: false}), sb.rpc("cg_resumo"), sb.rpc("cg_cursos"), sb.from("cg_rd_campos").select("*").order("nome")]);
  const e = r.find(x => x.error); if(e) throw e.error;
  S.forms = r[0].data; S.res = {}; r[1].data.forEach(x => S.res[x.id] = x); S.cursos = r[2].data; S.rd = r[3].data;
}
async function carregarInsc(){ const {data, error} = await sb.from("cg_inscricoes").select("*").order("recebido_em", {ascending: false}).limit(LIM); if(error) throw error; S.insc = data; }
async function testarMoodle(){ try{ const {data, error} = await sb.functions.invoke("cursos-gratis-moodle", {body: {acao: "testar"}}); S.moodle = error ? {ok: false, erro: "não respondeu"} : data; }catch(_){ S.moodle = {ok: false, erro: "não respondeu"}; } if(!S.ed) pintar(); }

/* ---------- telas ---------- */
function nav(){ const n = {base: "../../", eu: S.eu, setor: "marketing", pagina: PAG, sub: VIEWS.map(([k, t]) => ({nome: t, href: "#" + k, atual: k === S.view}))}; if(!S.feito){ P.shell(n); S.feito = true; } else P.shellAtualizar(n); }
function pintar(){
  nav(); const m = $("main"); m.classList.add("cg");
  if(S.erro){ m.innerHTML = '<h1>Cursos gratuitos</h1><div class="msg err">Não consegui carregar: ' + esc(S.erro) + '</div>'; return; }
  if(!S.forms){ m.innerHTML = '<h1>Cursos gratuitos</h1><p>Carregando…</p>'; return; }
  m.innerHTML = S.ed ? telaEditar() : S.view === "inscritos" ? telaInsc() : S.view === "como" ? telaComo() : telaLista();
}
const avisoMoodle = () => !S.moodle || S.moodle.ok ? "" : '<div class="cg-nota warn"><b>O Moodle ainda não está ligado.</b> ' + (S.moodle.erro === "sem_chave" ? "Falta cadastrar a chave no Supabase, no segredo MOODLE_TOKEN." : S.moodle.falta ? "A chave não tem permissão para: " + esc(S.moodle.falta.join(", ")) + "." : "Resposta: " + esc(S.moodle.erro)) + ' As inscrições ficam guardadas, mas o acesso não é liberado até isso ser resolvido.</div>';
function telaLista(){
  const arq = S.forms.filter(f => f.situacao === "arquivado").length, l = S.forms.filter(f => S.arq || f.situacao !== "arquivado");
  return '<div class="cg-topo"><h1>Cursos gratuitos</h1><button type="button" class="btn primary" data-a="novo">+ Novo formulário</button><p>Só o grupo Sistemas e integrações vê esta área.</p></div>' + avisoMoodle() + '<div class="cg-lista">'
    + (l.map(f => { const r = S.res[f.id] || {}, n = +r.total || 0, c = C(f.id_integracao);
      return '<article class="cg-row"><div><h3>' + esc(f.nome) + ' ' + pill(SIT, f.situacao) + (+r.falhas ? ' <span class="pill r">' + r.falhas + ' com problema</span>' : '') + '</h3><p>' + esc(nomeCurso(c) || (f.id_integracao ? "Curso fora do Mapeamento ativo" : "Curso ainda não escolhido")) + '</p><p>'
        + (n ? n + (n === 1 ? " inscrito" : " inscritos") + (f.vagas ? " de " + f.vagas + " vagas" : "") + " · " + (+r.liberados) + " com acesso" + (+r.andamento ? " · " + r.andamento + " na fila" : "") : "Nenhum inscrito") + (f.encerra_em ? " · até " + dia(f.encerra_em) : "") + '</p></div><div class="cg-acts">'
        + (f.situacao === "ativo" ? '<button type="button" class="btn sm primary" data-a="link" data-id="' + f.id + '">Copiar link</button>' : '') + '<button type="button" class="btn sm" data-a="editar" data-id="' + f.id + '">Editar</button>'
        + (n ? '<button type="button" class="btn sm" data-a="ver-insc" data-id="' + f.id + '">Inscritos</button>' : '') + (f.rd_ativo ? '<button type="button" class="btn sm" data-a="rd" data-id="' + f.id + '">RD</button>' : '') + '<button type="button" class="btn sm" data-a="duplicar" data-id="' + f.id + '">Duplicar</button></div></article>'; }).join("")
      || '<div class="cg-vazio">Nenhum formulário ainda. Crie o primeiro: escolha o curso, acrescente as perguntas e copie o link.</div>') + '</div>'
    + (arq ? '<p><button type="button" class="btn sm" data-a="arq">' + (S.arq ? "Esconder arquivados" : "Ver arquivados (" + arq + ")") + '</button></p>' : '');
}
const campo = (n, rot, v, o) => { o = o || {}; const at = ' data-p="' + n + '"' + (o.i != null ? ' data-i="' + o.i + '"' : '') + (o.dis ? " disabled" : "");
  return '<label class="cg-l' + (o.tudo ? ' tudo' : '') + '"><span>' + rot + '</span>' + (o.sel ? '<select' + at + '>' + o.sel.map(([k, t]) => '<option value="' + esc(k) + '"' + (String(v == null ? "" : v) === k ? " selected" : "") + '>' + esc(t) + '</option>').join("") + '</select>' : o.area ? '<textarea' + at + '>' + esc(v || "") + '</textarea>' : '<input' + at + ' type="' + (o.t || "text") + '" value="' + esc(v == null ? "" : v) + '"' + (o.min ? ' min="' + o.min + '"' : '') + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + '>') + (o.dica ? '<small>' + o.dica + '</small>' : '') + '</label>'; };
const chk = (n, rot, v, dica, i, val) => '<label class="cg-chk tudo"><input type="checkbox" data-p="' + n + '"' + (i != null ? ' data-i="' + i + '"' : '') + (val != null ? ' value="' + esc(val) + '"' : '') + (v ? " checked" : "") + '><span>' + rot + (dica ? '<small>' + dica + '</small>' : '') + '</span></label>';
function telaEditar(){
  const f = S.ed, c = C(f.id_integracao), trava = +(S.res[f.id] || {}).total > 0, salvo = F(f.id);
  const ops = [["", "Escolha o curso"]].concat(S.cursos.map(x => [x.id, nomeCurso(x) + (S.cursos.filter(y => nomeCurso(y) === nomeCurso(x)).length > 1 ? " (" + x.titulo + ")" : "") + (x.falta.length ? " · incompleto" : "")]));
  if(f.id_integracao && !c) ops.push([f.id_integracao, "Curso atual (fora do Mapeamento ativo)"]);
  return '<div class="cg-topo"><button type="button" class="btn sm" data-a="voltar">‹ Formulários</button><h1>' + esc(f.nome || "Novo formulário") + '</h1><button type="button" class="btn sm" data-a="previa">Ver prévia</button></div>'
  + '<section class="cg-bl"><h2>1. Curso</h2><p>A lista vem do Mapeamento (Integrações).</p>' + campo("id_integracao", "Curso que a pessoa ganha", f.id_integracao, {sel: ops, dis: trava, dica: trava ? "Não muda depois do primeiro inscrito. Para dar outro curso, duplique o formulário." : ""})
    + (c ? '<dl class="cg-kv"><div><dt>Moodle</dt><dd>' + esc(c.moodle || "não informado") + '</dd></div><div><dt>Acesso</dt><dd>' + (c.fim ? "se entrar hoje, até " + dia(c.fim) : "prazo não definido") + '</dd></div><div><dt>Boas-vindas</dt><dd>' + esc(c.modelo || "sem modelo") + '</dd></div><div><dt>Negócio</dt><dd>' + esc(c.titulo || "") + ', ganho em CURSOS CORTESIA com valor zero</dd></div></dl>' : '')
    + (c && c.falta.length ? '<div class="cg-nota mau" style="margin:12px 0 0">Falta no Mapeamento: ' + esc(c.falta.join(", ")) + '. <a href="../../integracoes/">Abrir o Mapeamento</a></div>' : c && !c.extensao ? '<div class="cg-nota warn" style="margin:12px 0 0">Este não é um curso de extensão. Qualquer pessoa com o link vai receber o acesso de graça.</div>' : '') + '</section>'
  + '<section class="cg-bl"><h2>2. Página</h2><p>O que a pessoa lê.</p><div class="cg-g">' + campo("nome", "Nome para a equipe", f.nome) + campo("titulo", "Título da página", f.titulo, {ph: "Igual ao nome, se ficar vazio"}) + campo("intro", "Texto de abertura", f.intro, {area: 1, tudo: 1}) + campo("mensagem_final", "Mensagem depois do envio", f.mensagem_final, {area: 1, tudo: 1})
    + campo("aceite", "Autorização de uso dos dados (LGPD, obrigatória)", f.aceite, {area: 1, tudo: 1}) + campo("slug", "Endereço do link", f.slug, {tudo: 1, dis: trava, dica: esc(link(f)) + (trava ? ". Não muda depois do primeiro inscrito." : "")}) + '</div></section>'
  + '<section class="cg-bl"><h2>3. Perguntas</h2><p>Estes campos já vêm prontos, porque o Moodle e a matrícula precisam deles:</p><ul class="cg-fixos"><li>Nome completo</li><li>E-mail</li><li>Celular</li><li>CPF</li><li>CEP</li></ul>'
    + chk("aceita_estrangeiro", "Aceitar estrangeiro sem CPF", f.aceita_estrangeiro, "Pergunta se a pessoa tem CPF. Quem responde Não entra como aluno internacional.") + '<div style="height:12px"></div>' + f.campos.map(cartao).join("")
    + '<label class="cg-l"><span>Acrescentar</span><select data-add><option value="">+ Pergunta ou título…</option>' + Object.entries(TIPOS).map(([k, n]) => '<option value="' + k + '">' + n + '</option>').join("") + '</select></label></section>'
  + '<section class="cg-bl"><h2>4. RD Station</h2><p>Cada inscrição vira uma conversão no RD, e as respostas viram etiquetas ou campos do contato.</p><div class="cg-g">' + chk("rd_ativo", "Mandar as inscrições para o RD", f.rd_ativo) + (f.rd_ativo ? campo("texto_novidades", "Convite para receber novidades (opcional para a pessoa)", f.texto_novidades, {area: 1, tudo: 1, dica: "Quem não marcar entra no RD com o consentimento de comunicação recusado."}) : '') + '</div>' + (f.rd_ativo ? guiaRd(f) + '<p style="margin:10px 0 0"><button type="button" class="btn sm" data-a="rd-campos">Atualizar campos do RD</button></p>' : '') + '</section>'
  + '<section class="cg-bl"><h2>5. Publicação</h2><div class="cg-g" style="margin-top:12px">' + campo("situacao", "Situação", f.situacao, {tudo: 1, sel: [["rascunho", "Rascunho: o link não abre"], ["ativo", "Ativo: recebe inscrições e libera o curso"], ["pausado", "Pausado: mostra aviso de pausa"], ["arquivado", "Arquivado: sai da lista"]]}) + campo("vagas", "Limite de vagas", f.vagas, {t: "number", min: "1", ph: "Sem limite"}) + campo("encerra_em", "Último dia de inscrição", f.encerra_em, {t: "date"}) + '</div></section>'
  + '<div class="cg-pe"><span id="cg-msg">' + (S.sujo ? "Alterações não salvas" : "") + '</span>' + (salvo && salvo.situacao === "ativo" ? '<button type="button" class="btn sm" data-a="link" data-id="' + f.id + '">Copiar link</button>' : '') + '<button type="button" class="btn primary" data-a="salvar">Salvar</button></div>';
}
function cartao(c, i){
  const f = S.ed, ab = S.aberta === c.id, sec = c.tipo === "secao", rd = c.rd || {modo: "nao"}, o = x => Object.assign({i}, x);
  let h = '<div class="cg-c' + (sec ? ' sec' : '') + '"><div class="cg-ct"><button type="button" data-a="abre" data-i="' + i + '" aria-expanded="' + ab + '"><b>' + esc(c.rotulo || "Sem texto") + (c.obrigatorio ? ' *' : '') + '</b><small>' + TIPOS[c.tipo] + (sec || !f.rd_ativo ? '' : rd.modo === "tag" ? ' · etiqueta no RD' : rd.modo === "campo" ? ' · campo no RD' : ' · só aqui') + (c.se && c.se.campo ? ' · condicional' : '') + '</small></button>'
    + '<button type="button" class="cg-ic" data-a="sobe" data-i="' + i + '" aria-label="Subir"' + (i ? '' : ' disabled') + '>↑</button><button type="button" class="cg-ic" data-a="desce" data-i="' + i + '" aria-label="Descer"' + (i < f.campos.length - 1 ? '' : ' disabled') + '>↓</button><button type="button" class="cg-ic" data-a="tira" data-i="' + i + '" aria-label="Tirar">×</button></div>';
  if(!ab) return h + '</div>';
  const antes = f.campos.slice(0, i).filter(x => ["escolha", "multipla", "sim_nao"].includes(x.tipo)), se = c.se || {}, dep = antes.find(x => x.id === se.campo), lista = c.tipo === "escolha" || c.tipo === "multipla";
  h += '<div class="cg-ce"><div class="cg-g">' + campo("rotulo", sec ? "Título" : "Pergunta", c.rotulo, o({tudo: 1})) + (sec ? '' : campo("tipo", "Tipo de resposta", c.tipo, o({sel: Object.entries(TIPOS).filter(([k]) => k !== "secao")}))) + campo("ajuda", "Texto de ajuda", c.ajuda, o({ph: "Opcional"}));
  if(lista) h += campo("opcoes", "Opções, uma por linha", (c.opcoes || []).join("\n"), o({area: 1, tudo: 1}));
  if(!sec) h += chk("obrigatorio", "Resposta obrigatória", c.obrigatorio, "", i);
  if(!sec && f.rd_ativo){
    const cs = S.rd.filter(x => c.tipo === "multipla" ? x.tipo === "STRING[]" || !x.opcoes.length : lista || !x.opcoes.length);
    h += campo("rd_modo", "No RD Station", rd.modo, o({sel: (c.tipo === "texto" || c.tipo === "texto_longo" || c.tipo === "data" ? [] : [["tag", "Virar etiqueta"]]).concat([["campo", "Gravar num campo do contato"], ["nao", "Não mandar"]])}));
    if(rd.modo === "tag") h += campo("rd_chave", "Nome curto da etiqueta", rd.chave, o({dica: "Fica assim: " + esc((slugar(rd.chave, "_") || "…") + "_" + (slugar((c.tipo === "sim_nao" ? "Sim" : c.tipo === "uf" ? "RS" : (c.opcoes || [])[0]) || "resposta", "_")))}));
    if(rd.modo === "campo") h += campo("rd_campo", "Campo do RD", rd.campo, o({sel: [["", "Escolha o campo"]].concat(cs.map(x => [x.id, x.nome + (x.opcoes.length ? " (opções fixas)" : "")])), dica: "Campo com opções fixas traz as opções dele para a pergunta."}));
  }
  if(!sec && antes.length){ h += campo("se_campo", "Mostrar só quando", se.campo, o({tudo: 1, sel: [["", "Sempre mostrar"]].concat(antes.map(x => [x.id, x.rotulo]))}));
    if(dep) h += '<div class="tudo"><small>for uma destas respostas:</small>' + (dep.tipo === "sim_nao" ? ["Sim", "Não"] : dep.opcoes || []).map(v => '<div style="margin-top:8px">' + chk("se_valor", esc(v), (se.valores || []).includes(v), "", i, v) + '</div>').join("") + '</div>'; }
  return h + '</div></div></div>';
}
function etiquetas(f){ const l = []; (f.campos || []).forEach(c => { if(c.rd && c.rd.modo === "tag") (c.tipo === "sim_nao" ? ["Sim", "Não"] : c.tipo === "uf" ? ["(UF)"] : c.opcoes || []).forEach(o => l.push((slugar(c.rd.chave, "_") + "_" + slugar(o, "_")).slice(0, 100))); }); return l; }
function guiaRd(f){
  const t = etiquetas(f), cs = (f.campos || []).filter(c => c.rd && c.rd.modo === "campo" && c.rd.campo).map(c => c.rotulo + " → " + ((S.rd.find(x => x.id === c.rd.campo) || {}).nome || c.rd.campo));
  return '<div class="cg-nota" style="margin:12px 0 0"><b>Segmentação no RD:</b> o RD não deixa criar por integração, então ela é criada uma vez lá, com a condição abaixo. Depois se atualiza sozinha.<div class="cg-tags"><code>Converteu em: curso-gratis-' + esc(f.slug || "…") + '</code><code>Etiqueta: curso_gratis_' + esc(slugar(f.slug, "_") || "…") + '</code></div>' + (t.length ? 'Para separar por resposta, some uma etiqueta:<div class="cg-tags">' + t.map(x => '<code>' + esc(x) + '</code>').join("") + '</div>' : '') + (cs.length ? 'Campos gravados: ' + esc(cs.join("; ")) + '.' : '') + '</div>';
}
const ETAPAS = [["negocio_id", "Pipedrive"], ["moodle_ok", "Moodle"], ["email_ok", "E-mail"], ["matricula_ok", "Matrícula"], ["contrato_ok", "Contrato"], ["rd_ok", "RD"]];
const etapas = r => { const f = F(r.formulario_id) || {}; return '<ul class="cg-et">' + ETAPAS.filter(([k]) => (k !== "rd_ok" || f.rd_ativo) && (!r.ja_tem || k === "email_ok" || k === "rd_ok")).map(([k, n]) => '<li' + (r[k] ? ' class="ok">✓ ' : '>○ ') + n + '</li>').join("") + '</ul>'; };
function filtradas(){ const q = slugar(S.fq, " "); return (S.insc || []).filter(r => (!S.ff || r.formulario_id === S.ff) && (!S.fs || r.situacao === S.fs) && (!q || slugar(r.nome + " " + r.email + " " + (r.cpf || ""), " ").includes(q))); }
function telaInsc(){
  let h = '<div class="cg-topo"><h1>Inscritos</h1><button type="button" class="btn sm" data-a="recarregar">Atualizar</button><button type="button" class="btn sm" data-a="csv">Baixar planilha</button></div>' + avisoMoodle();
  if(!S.insc) return h + '<p>Carregando…</p>';
  const falhas = S.insc.filter(r => r.situacao === "falhou").length;
  if(falhas) h += '<div class="cg-nota mau">' + falhas + (falhas === 1 ? " inscrição parou" : " inscrições pararam") + ' depois de 5 tentativas. <button type="button" class="btn sm" data-a="todas">Tentar todas de novo</button></div>';
  h += '<div class="cg-fil"><select data-f="ff" aria-label="Formulário"><option value="">Todos os formulários</option>' + S.forms.map(f => '<option value="' + f.id + '"' + (S.ff === f.id ? " selected" : "") + '>' + esc(f.nome) + '</option>').join("") + '</select><select data-f="fs" aria-label="Situação"><option value="">Todas as situações</option>' + Object.entries(ISIT).map(([k, v]) => '<option value="' + k + '"' + (S.fs === k ? " selected" : "") + '>' + v[0] + '</option>').join("") + '</select><input type="search" data-f="fq" placeholder="Nome, e-mail ou CPF" aria-label="Buscar" value="' + esc(S.fq) + '"></div>';
  return h + '<div class="cg-lista" id="cg-insc">' + linhas() + '</div>' + (S.insc.length >= LIM ? '<p class="hint">Mostrando as ' + LIM + ' inscrições mais recentes.</p>' : '');
}
const linhas = () => filtradas().map(r => '<article class="cg-row"><div><h3>' + esc(r.nome) + ' ' + pill(ISIT, r.situacao) + (r.aviso ? ' <span class="pill warn">conferir</span>' : '') + '</h3><p>' + esc(r.email) + ' · ' + esc((F(r.formulario_id) || {}).nome || "") + ' · ' + quando(r.recebido_em) + '</p>' + etapas(r) + '</div><div class="cg-acts"><button type="button" class="btn sm" data-a="abrir" data-id="' + r.id + '">Abrir</button></div></article>').join("") || '<div class="cg-vazio">' + (S.insc.length ? "Ninguém com estes filtros." : "Nenhuma inscrição ainda.") + '</div>';
function telaComo(){
  const p = [["A pessoa preenche o formulário", "CPF, e-mail e CEP são conferidos na hora. Cada pessoa se inscreve uma vez por formulário."], ["Pipedrive", "O sistema procura a pessoa por CPF, e-mail e telefone com nome. Se existir, só completa o que está vazio. Cria o negócio do curso já ganho, no funil CURSOS CORTESIA, com valor zero e forma Cortesia. As respostas ficam na anotação."], ["Moodle", "Cadastra a pessoa, se for nova, e libera o curso pela coorte ou pela inscrição direta, conforme o Mapeamento."], ["Boas-vindas", "Manda o e-mail do curso, o mesmo de Modelos de e-mail do Educacional."], ["RD Station", "Registra a conversão, as etiquetas e os campos das respostas, sem duplicar o contato."], ["Matrícula e contrato financeiro", "Cria a matrícula e o contrato no Cora Wainer, quitado como cortesia. O aluno é criado se não existir. Leva cerca de 2 minutos."]];
  return '<h1>Como funciona</h1><div class="cg-lista" style="margin-top:14px">' + p.map((x, i) => '<div class="cg-row"><div><h3>' + (i + 1) + '. ' + x[0] + '</h3><p>' + x[1] + '</p></div></div>').join("") + '</div><section class="cg-bl" style="margin-top:14px"><h2>Casos especiais</h2><dl class="cg-kv"><div><dt>Já tem o curso ativo</dt><dd>Não cria negócio nem matrícula repetida. Recebe o e-mail de acesso e entra no RD.</dd></div><div><dt>Já é aluno com outro e-mail</dt><dd>O acesso vai para o e-mail do cadastro, por segurança. A inscrição aparece com "conferir".</dd></div><div><dt>Algo falhou</dt><dd>O sistema tenta até 5 vezes, só o que faltou. Depois avisa você no sino, e dá para tentar de novo em Inscritos.</dd></div></dl></section>';
}

/* ---------- janelas ---------- */
function dlg(h){ const d = $("dlg"); d.innerHTML = '<div class="cg">' + h + '</div>'; if(!d.open) d.showModal(); return d; }
const pe = x => '<div class="cg-pes">' + (x || "") + '<button type="button" class="btn" data-a="fecha">Fechar</button></div>';
function abrir(id){
  const r = S.insc.find(x => x.id === id), f = F(r.formulario_id) || {campos: []}; const kv = l => '<dl class="cg-kv">' + l.filter(x => x[1]).map(x => '<div><dt>' + esc(x[0]) + '</dt><dd>' + (x[2] ? x[1] : esc(x[1])) + '</dd></div>').join("") + '</dl>';
  dlg('<h2>' + esc(r.nome) + '</h2>' + pill(ISIT, r.situacao) + etapas(r) + (r.aviso ? '<div class="cg-nota warn" style="margin:12px 0 0">' + esc(r.aviso) + '</div>' : '') + (r.motivo ? '<div class="cg-nota mau" style="margin:12px 0 0">' + esc(r.motivo) + (r.situacao === "pendente" ? "<br>Nova tentativa às " + quando(r.proxima_em).slice(-5) + "." : "") + '</div>' : '')
    + kv([["Curso", r.nome_curso || nomeCurso(C(r.id_integracao))], ["Inscrição", quando(r.recebido_em)], ["E-mail", r.email], ["Celular", r.celular], ["CPF", r.cpf ? r.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4") : r.estrangeiro ? "Estrangeiro sem CPF" : ""], ["Novidades", r.novidades ? "Aceitou receber" : "Não aceitou"],
      ["Negócio", r.negocio_id ? '<a target="_blank" rel="noopener" href="https://wainerpsicologiacognitiva.pipedrive.com/deal/' + r.negocio_id + '">Abrir no Pipedrive</a>' : "", 1], ["Moodle", r.moodle_detalhe], ["Matrícula", r.id_matricula], ["Contrato", r.id_contrato], ["Aluno", r.id_aluno ? '<a href="../../cora/#aluno/' + encodeURIComponent(r.id_aluno) + '">Abrir a ficha</a>' : "", 1], ["RD", r.rd_detalhe]])
    + kv(f.campos.filter(c => c.tipo !== "secao").map(c => [c.rotulo, [].concat(r.respostas[c.id] == null ? [] : r.respostas[c.id]).join(", ")])) + pe(["falhou", "pendente"].includes(r.situacao) ? '<button type="button" class="btn primary" data-a="tentar" data-id="' + r.id + '">Tentar de novo agora</button>' : ''));
}
function previa(){
  const f = S.ed, fx = [{id: "fx_nome", tipo: "texto", rotulo: "Nome completo", obrigatorio: true}, {id: "fx_email", tipo: "email", rotulo: "E-mail", obrigatorio: true}, {id: "fx_celular", tipo: "telefone", rotulo: "Celular com WhatsApp", obrigatorio: true}, {id: "fx_cpf", tipo: "cpf", rotulo: "CPF", obrigatorio: true, meia: true}, {id: "fx_cep", tipo: "cep", rotulo: "CEP", obrigatorio: true, meia: true}];
  const d = dlg('<h2>' + esc(f.titulo || f.nome || "Sem título") + '</h2><p style="white-space:pre-line">' + esc(f.intro || "") + '</p><div id="cg-prev"></div>' + (f.aceite ? '<p class="hint">☐ ' + esc(f.aceite) + '</p>' : '') + (f.rd_ativo && f.texto_novidades ? '<p class="hint">☐ ' + esc(f.texto_novidades) + '</p>' : '') + pe());
  FormCampos.montar(d.querySelector("#cg-prev"), fx.concat(f.campos), "prev");
}

/* ---------- ações ---------- */
function novo(b){ const id = () => "q" + Math.random().toString(36).slice(2, 9); S.ed = b ? Object.assign(JSON.parse(JSON.stringify(b)), {id: null, nome: b.nome + " (cópia)", slug: (b.slug + "-" + id().slice(1, 5)).slice(0, 60), situacao: "rascunho"}) : {id: null, nome: "", titulo: "", slug: "", intro: "", situacao: "rascunho", id_integracao: "", aceita_estrangeiro: false, vagas: null, encerra_em: null, rd_ativo: true, campos: [],
  mensagem_final: "Inscrição recebida! Em alguns minutos você recebe por e-mail as instruções de acesso. Se não encontrar, olhe também a caixa de spam. Se você já é nosso aluno, entre com o login que já usa.",
  aceite: "Autorizo a Wainer Psicologia a usar meus dados para fazer minha matrícula, liberar o acesso ao curso e falar comigo sobre ele.", texto_novidades: "Quero receber conteúdos e novidades da Wainer por e-mail e WhatsApp."}; S.sujo = !!b; S.aberta = null; pintar(); scrollTo(0, 0); }
const COL = ["slug", "nome", "titulo", "intro", "mensagem_final", "aceite", "texto_novidades", "situacao", "id_integracao", "aceita_estrangeiro", "encerra_em", "vagas", "rd_ativo", "campos"];
async function salvar(b){
  const f = S.ed, d = {}; COL.forEach(k => d[k] = f[k] === "" ? null : f[k]); d.nome = String(f.nome || "").trim(); d.slug = f.slug || slugar(f.nome, "-").slice(0, 60); d.vagas = f.vagas ? +f.vagas : null;
  const er = t => { const m = $("cg-msg"); m.textContent = t; m.className = "ruim"; };
  if(!d.nome) return er("Dê um nome ao formulário.");
  if(d.situacao === "ativo" && !(S.moodle && S.moodle.ok)){ await testarMoodle(); if(!(S.moodle && S.moodle.ok)) return er("O Moodle ainda não está ligado: salve como Rascunho por enquanto."); }
  const at = F(f.id); if(d.situacao === "ativo" && (!at || at.situacao !== "ativo") && !confirm("Ativar? Quem preencher vai receber o curso de verdade: negócio, Moodle, e-mail, matrícula e contrato.")) return;
  b.disabled = true; const q = f.id ? sb.from("cg_formularios").update(d).eq("id", f.id) : sb.from("cg_formularios").insert(d); const {data, error} = await q.select().single(); b.disabled = false;
  if(error) return er(msg(error));
  const i = S.forms.findIndex(x => x.id === data.id); if(i < 0) S.forms.unshift(data); else S.forms[i] = data; S.ed = JSON.parse(JSON.stringify(data)); S.sujo = false; pintar(); toast(data.situacao === "ativo" ? "Salvo. O link já funciona." : "Salvo.");
}
function csv(){
  const l = filtradas(), qs = []; S.forms.filter(f => !S.ff || f.id === S.ff).forEach(f => f.campos.forEach(c => { if(c.tipo !== "secao") qs.push(c); }));
  const cel = v => { v = String(v == null ? "" : v); if(/^[=+\-@\t]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
  const t = [["Data", "Formulário", "Situação", "Nome", "E-mail", "Celular", "CPF", "CEP", "Aceitou novidades", "Matrícula", "Pendência"].concat(qs.map(c => c.rotulo))].concat(l.map(r => [quando(r.recebido_em), (F(r.formulario_id) || {}).nome, (ISIT[r.situacao] || [])[0], r.nome, r.email, r.celular, r.cpf, r.cep, r.novidades ? "Sim" : "Não", r.id_matricula, r.motivo].concat(qs.map(c => [].concat(r.respostas[c.id] == null ? [] : r.respostas[c.id]).join(", ")))));
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + t.map(x => x.map(cel).join(";")).join("\r\n")], {type: "text/csv;charset=utf-8"})); a.download = "inscritos-cursos-gratuitos.csv"; a.click();
}
async function tentar(id){ const {data, error} = await sb.rpc("cg_reprocessar", {p_id: id}); if(error) return toast(msg(error)); toast(data ? "De volta para a fila." : "Nada para tentar de novo."); await carregarInsc(); pintar(); }
const mudou = () => { S.sujo = true; const m = $("cg-msg"); if(m){ m.textContent = "Alterações não salvas"; m.className = ""; } };
const sair = () => !S.sujo || confirm("Sair sem salvar as alterações?");
document.addEventListener("click", async e => {
  const b = e.target.closest("[data-a]"); if(!b) return; const a = b.dataset.a, id = b.dataset.id, i = +b.dataset.i, cs = S.ed && S.ed.campos;
  try{
    if(a === "novo") novo(); else if(a === "duplicar") novo(F(id));
    else if(a === "editar"){ S.ed = JSON.parse(JSON.stringify(F(id))); S.sujo = false; S.aberta = null; pintar(); scrollTo(0, 0); }
    else if(a === "voltar"){ if(sair()){ S.ed = null; S.sujo = false; pintar(); } }
    else if(a === "link") copiar(link(F(id)), "Link copiado."); else if(a === "arq"){ S.arq = !S.arq; pintar(); }
    else if(a === "ver-insc"){ S.ff = id; location.hash = "inscritos"; } else if(a === "rd") dlg('<h2>No RD Station</h2>' + guiaRd(F(id)) + pe('<button type="button" class="btn primary" data-a="copia-rd" data-id="' + id + '">Copiar nome da conversão</button>'));
    else if(a === "copia-rd") copiar("curso-gratis-" + F(id).slug); else if(a === "previa") previa(); else if(a === "fecha") $("dlg").close(); else if(a === "salvar") await salvar(b);
    else if(a === "abre"){ S.aberta = S.aberta === cs[i].id ? null : cs[i].id; pintar(); }
    else if(a === "sobe" || a === "desce"){ const j = i + (a === "sobe" ? -1 : 1); [cs[i], cs[j]] = [cs[j], cs[i]]; cs.forEach((c, k) => { if(c.se && !cs.slice(0, k).some(x => x.id === c.se.campo)) delete c.se; }); S.sujo = true; pintar(); }
    else if(a === "tira"){ if(confirm('Tirar "' + (cs[i].rotulo || "esta pergunta") + '"?')){ const x = cs.splice(i, 1)[0]; cs.forEach(c => { if(c.se && c.se.campo === x.id) delete c.se; }); S.sujo = true; pintar(); } }
    else if(a === "rd-campos"){ const {error} = await sb.rpc("cg_rd_atualizar"); if(error) throw error; toast("Buscando os campos no RD…"); setTimeout(async () => { const {data} = await sb.from("cg_rd_campos").select("*").order("nome"); if(data){ S.rd = data; if(S.ed) pintar(); toast(data.length + " campos do RD disponíveis."); } }, 6000); }
    else if(a === "recarregar"){ await carregarInsc(); pintar(); } else if(a === "csv") csv(); else if(a === "todas") await tentar(null); else if(a === "abrir") abrir(+id); else if(a === "tentar"){ $("dlg").close(); await tentar(+id); }
  }catch(x){ toast(msg(x)); }
});
function mudar(el, fim){
  if(el.dataset.f){ S[el.dataset.f] = el.value; if(el.dataset.f === "fq"){ $("cg-insc").innerHTML = linhas(); } else pintar(); return; }
  if(el.hasAttribute("data-add")){ const t = el.value; if(!t) return; const c = {id: "q" + Math.random().toString(36).slice(2, 9), tipo: t, rotulo: t === "secao" ? "Novo título" : "Nova pergunta"}; if(t === "escolha" || t === "multipla") c.opcoes = ["Opção 1", "Opção 2"]; if(t !== "secao") c.rd = ["texto", "texto_longo", "data"].includes(t) ? {modo: "nao"} : {modo: "tag", chave: ""}; S.ed.campos.push(c); S.aberta = c.id; S.sujo = true; pintar(); return; }
  const p = el.dataset.p; if(!p || !S.ed) return; mudou(); const v = el.type === "checkbox" ? el.checked : el.value;
  if(el.dataset.i == null){ const antes = S.ed.nome; S.ed[p] = v; if(p === "nome" && !S.ed.id && (!S.ed.slug || S.ed.slug === slugar(antes, "-").slice(0, 60))){ S.ed.slug = slugar(v, "-").slice(0, 60).replace(/-$/, ""); if(fim) pintar(); } if(p === "slug" && fim){ S.ed.slug = slugar(v, "-").slice(0, 60).replace(/-$/, ""); pintar(); } if(["id_integracao", "rd_ativo"].includes(p)) pintar(); return; }
  const c = S.ed.campos[+el.dataset.i]; c.rd = c.rd || {modo: "nao"};
  if(p === "opcoes") c.opcoes = [...new Set(v.split("\n").map(x => x.trim()).filter(Boolean))];
  else if(p === "rd_modo"){ c.rd = v === "tag" ? {modo: "tag", chave: slugar(c.rotulo, "_").slice(0, 30)} : {modo: v}; pintar(); return; }
  else if(p === "rd_chave") c.rd.chave = v;
  else if(p === "rd_campo"){ c.rd.campo = v; const r = S.rd.find(x => x.id === v); if(r && r.opcoes.length && (c.tipo === "escolha" || c.tipo === "multipla")) c.opcoes = r.opcoes.slice(); pintar(); return; }
  else if(p === "se_campo"){ if(v) c.se = {campo: v, valores: []}; else delete c.se; pintar(); return; }
  else if(p === "se_valor"){ const l = new Set(c.se.valores); v ? l.add(el.value) : l.delete(el.value); c.se.valores = [...l]; return; }
  else if(p === "tipo"){ c.tipo = v; if((v === "escolha" || v === "multipla") && !(c.opcoes || []).length) c.opcoes = ["Opção 1", "Opção 2"]; if(v !== "escolha" && v !== "multipla") delete c.opcoes; c.rd = {modo: "nao"}; S.ed.campos.forEach(x => { if(x.se && x.se.campo === c.id) delete x.se; }); pintar(); return; }
  else { c[p] = v; if(p === "rotulo" && c.rd.modo === "tag" && !c.rd.chaveManual && fim && (!c.rd.chave || c.rd.chave === "nova_pergunta")) c.rd.chave = slugar(v, "_").slice(0, 30); }
  if(fim && p !== "obrigatorio") pintar();
}
document.addEventListener("input", e => { if(e.target.closest("#main") && e.target.matches("input:not([type=checkbox]),textarea")) mudar(e.target, false); });
document.addEventListener("change", e => { if(e.target.closest("#main") && !(e.target.dataset.f === "fq")) mudar(e.target, true); });
addEventListener("beforeunload", e => { if(S.sujo) e.preventDefault(); });
async function rota(){ const h = location.hash.slice(1); const v = VIEWS.some(x => x[0] === h) ? h : "formularios"; if(S.ed && !sair()) return; S.ed = null; S.sujo = false; S.view = v; pintar(); if(v === "inscritos"){ try{ await carregarInsc(); pintar(); }catch(e){ toast(msg(e)); } } else if(v === "formularios" && S.feito && S.forms){ const {data} = await sb.rpc("cg_resumo"); if(data){ S.res = {}; data.forEach(x => S.res[x.id] = x); if(!S.ed) pintar(); } } }

/* ---------- início ---------- */
const {data: {session}} = await sb.auth.getSession();
if(!session){ location.replace("../../?volta=" + encodeURIComponent("marketing/cursos-gratis/" + location.hash)); return; }
try{ S.eu = await P.eu(); }catch(_){}
const perms = (S.eu && S.eu.ativo && S.eu.permissoes) || [];
if(!P.tem(perms, PAG)){ P.shell({base: "../../", eu: S.eu, setor: "marketing"}); $("main").innerHTML = "<h1>Sem acesso</h1><p>Esta área está liberada só para o grupo Sistemas e integrações.</p>"; return; }
pintar(); try{ await carregar(); }catch(e){ S.erro = msg(e); }
addEventListener("hashchange", rota); await rota(); testarMoodle();
})();
