/* Configurações gerais › Formulários: criar formulários, ligar cada campo a um campo do cadastro, gerar links e conferir respostas.
   Banco: formularios, formularios_respostas, formularios_links, formularios_campos_sistema e RPCs form_* (supabase/sql/formularios.sql).
   Página pública: formulario/?f=<endereço> (link geral) ou ?t=<token> (link individual, uso único). 
   Dois têm página e campos fixos (tipo clinica_cadastro = clinica/cadastro/, tipo inscricao = inscricao/): aqui se mudam textos, pausa e perguntas extras. */
(function(){
"use strict";
const P = window.Portal, sb = P.sb, esc = P.esc;
const RAIZ = location.origin + location.pathname.replace(/config\/.*$/, "");
const TIPOS = {texto: "Texto curto", texto_longo: "Texto longo", escolha: "Escolher uma opção", multipla: "Marcar várias opções", sim_nao: "Sim ou não", cpf: "CPF", telefone: "Telefone", email: "E-mail", data: "Data", cep: "CEP", uf: "Estado (UF)", secao: "Título de seção"};
const SIT = {rascunho: ["Rascunho", "mut"], ativo: ["Ativo", ""], pausado: ["Pausado", "off"], arquivado: ["Arquivado", "mut"]};
const RSIT = {registrada: ["Recebida", "mut"], aplicada: ["Cadastro atualizado", ""], conferir: ["Conferir", "warn"], concluida: ["Conferida", "mut"]};
const BASE = {aluno: "Aluno", paciente: "Paciente da Clínica", nenhuma: "Nenhum"};
const OPC_PADRAO = {"aluno.sexo": ["Feminino", "Masculino", "Não-binário", "Outros"], "aluno.estado_civil": ["Solteiro(a)", "Casado(a)", "União estável", "Divorciado(a)", "Viúvo(a)"], "pipedrive.formacao": ["Psicólogo(a)", "Psiquiatria", "Outros"]};
const S = {box: null, lista: null, resumo: {}, sis: [], tela: "lista", id: null, ed: null, sujo: false, aberto: null, resp: null, rf: "", arq: false, erro: null};
const LIMITE = 300;
// campos fixos da ficha de inscrição (inscricao/), na ordem da página
const INSC = [["primeiro_nome", "Primeiro nome"], ["sobrenome", "Sobrenome"], ["nome_social", "Nome social"], ["nascimento", "Nascimento", "data"], ["cpf", "CPF", "cpf"], ["rg", "RG"], ["genero", "Gênero"], ["estado_civil", "Estado civil"], ["fora_brasil", "Mora fora do Brasil"], ["email", "E-mail"], ["celular", "Celular"], ["telefone_fixo", "Telefone fixo", "telefone"], ["instagram", "Instagram"],
  ["escolaridade", "Escolaridade"], ["formacao", "Formação"], ["crp", "CRP"], ["sem_crp", "Ainda sem CRP"], ["crm", "CRM"], ["instituicao", "Instituição de ensino"], ["previsao_graduacao", "Previsão de graduação"], ["especifique", "Outra formação"], ["estado_conselho", "Estado do CRP, CRM ou instituição"],
  ["pais", "País"], ["cep", "CEP"], ["rua", "Rua"], ["numero", "Número"], ["complemento", "Complemento"], ["bairro", "Bairro"], ["cidade", "Cidade"], ["uf", "UF"], ["atendimento_especial", "Atendimento especial"], ["aceite_email", "Aceita e-mail"], ["aceite_whatsapp", "Aceita WhatsApp"]];
const simNao = v => v === true ? "Sim" : v === false ? "Não" : v;
// respostas prontas para mostrar: [pergunta, valor]
function pares(f, r){
  if(f.tipo === "inscricao") return INSC.map(([k, n, t]) => [n, r.dados[k] === "" || r.dados[k] == null ? "" : dado(t, simNao(r.dados[k]))]).concat(Object.entries(r.dados.extras || {}));
  const cs = new Set(f.campos.map(c => c.id));
  return f.campos.filter(c => c.tipo !== "secao").map(c => [c.rotulo, r.dados[c.id] === undefined ? "" : dado(c.tipo, r.dados[c.id])]).concat(Object.keys(r.dados).filter(k => !cs.has(k)).map(k => [k + " (campo retirado)", dado("", r.dados[k])]));
}

function css(){
  if(document.getElementById("fo-css")) return;
  const s = document.createElement("style"); s.id = "fo-css"; s.textContent = `
.fo-cab{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:0 0 14px} .fo-cab h2{margin:0;font-size:20px} .fo-cab .sp{flex:1}
.fo-lista{background:var(--superficie);border:1px solid var(--linha);border-radius:16px}
.fo-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px 14px;align-items:center;padding:14px 16px;border-bottom:1px solid var(--linha)} .fo-row:last-child{border-bottom:0}
.fo-row h3{margin:0;font-size:15.5px;display:flex;gap:8px;align-items:center;flex-wrap:wrap} .fo-row p{margin:3px 0 0;font-size:13px;color:var(--texto-suave)}
.fo-acts{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.fo .pill{margin:0} .fo .pill.warn{background:var(--atencao-suave);color:var(--atencao-texto)}
.fo-bl{background:var(--superficie);border:1px solid var(--linha);border-radius:16px;padding:16px;margin:0 0 14px} .fo-bl > h3{margin:0 0 4px;font-size:16px} .fo-bl > p{margin:0 0 12px;font-size:13.5px;color:var(--texto-suave)}
.fo-g{display:grid;grid-template-columns:1fr 1fr;gap:12px} .fo-g .tudo{grid-column:1/-1}
.fo label.fo-l,#dlg label.fo-l{display:flex;flex-direction:column;gap:5px;font-weight:700;font-size:13.5px;color:var(--texto)}
.fo :is(input:not([type=checkbox]):not([type=radio]),select,textarea){border:1px solid var(--linha);background:var(--superficie);color:var(--texto);border-radius:10px;padding:9px 11px;font:inherit;font-weight:400;font-size:14.5px;width:100%;box-sizing:border-box}
.fo textarea{min-height:70px;resize:vertical}
.fo-l small,.fo-chk small{font-weight:400;color:var(--texto-suave);font-size:12.5px;line-height:1.4}
.fo-chk{display:flex!important;flex-direction:row!important;gap:10px;align-items:flex-start;font-weight:600;font-size:14px;cursor:pointer;color:var(--texto)} .fo-chk input{width:18px;height:18px;margin:1px 0 0;flex:none;accent-color:var(--marca)} .fo-chk small{display:block}
.fo-c{border:1px solid var(--linha);border-radius:12px;margin:0 0 8px;background:var(--superficie)} .fo-c.sec{background:var(--superficie-2)}
.fo-ct{display:flex;align-items:center;gap:6px;padding:6px 8px 6px 12px}
.fo-ct > button:first-child{flex:1;min-width:0;text-align:left;border:0;background:none;font:inherit;color:inherit;cursor:pointer;padding:6px 0}
.fo-ct b{display:block;font-size:14.5px} .fo-ct small{display:block;color:var(--texto-suave);font-size:12.5px}
.fo-ic{border:0;background:none;color:var(--texto-suave);cursor:pointer;width:36px;height:36px;border-radius:8px;font:inherit;font-size:17px;flex:none} .fo-ic:hover{background:var(--superficie-2);color:var(--texto)} .fo-ic:disabled{opacity:.3;cursor:default}
.fo-ce{padding:12px;border-top:1px solid var(--linha)}
.fo-add{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px} .fo-add select{width:auto;flex:1 1 220px}
.fo-pe{position:sticky;bottom:0;z-index:3;display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:var(--superficie);border:1px solid var(--linha);border-radius:14px;padding:10px 12px;margin-top:14px} .fo-pe span{flex:1;font-size:13.5px;color:var(--texto-suave);min-width:120px} .fo-pe .ruim{color:var(--critico-texto);font-weight:600}
.fo-url{display:flex;gap:8px;align-items:center} .fo-url input{flex:1;min-width:0}
.fo-dif{list-style:none;margin:0;padding:0} .fo-dif li{padding:9px 0;border-bottom:1px solid var(--linha);font-size:14px} .fo-dif li:last-child{border:0}
.fo-dif s{color:var(--texto-suave)} .fo-dif .q{color:var(--texto-suave);font-size:12.5px;display:block} .fo-dif span{overflow-wrap:anywhere}
.fo-res{max-height:230px;overflow:auto} .fo-res button[data-n]{display:block;width:100%;text-align:left;border:0;border-bottom:1px solid var(--linha);background:none;color:inherit;font:inherit;padding:9px 4px;cursor:pointer} .fo-res button[data-n]:hover{background:var(--superficie-2)} .fo-res small{display:block;color:var(--texto-suave)}
.fo .foot a.btn{text-decoration:none;color:var(--texto)}
.fo-kv{font-size:14px;margin:0} .fo-kv div{display:grid;grid-template-columns:minmax(110px,38%) 1fr;gap:10px;padding:6px 0;border-bottom:1px solid var(--linha)} .fo-kv dt{color:var(--texto-suave)} .fo-kv dd{margin:0;overflow-wrap:anywhere}
.fo-previa{padding:18px;border:1px solid var(--linha);border-radius:14px}
@media (max-width:640px){.fo-row{grid-template-columns:1fr}.fo-acts{justify-content:flex-start}.fo-g{grid-template-columns:1fr}.fo-bl{padding:14px 12px}}
`; document.head.appendChild(s);
}
const pill = (m, k) => { const x = m[k] || [k, "mut"]; return '<span class="pill ' + x[1] + '">' + esc(x[0]) + '</span>'; };
const quando = i => i ? new Date(i).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit"}) : "";
const F = id => (S.lista || []).find(f => f.id === (id || S.id));
const link = f => f.tipo === "clinica_cadastro" ? RAIZ + "clinica/cadastro/" : f.tipo === "inscricao" ? RAIZ + "inscricao/" : RAIZ + "formulario/?f=" + f.slug;
const nomeSis = id => (S.sis.find(x => x.id === id) || {}).rotulo || id;
const msg = e => { const m = String((e && e.message) || e); return /row-level security|permission denied/i.test(m) ? "Sem permissão. Formulário de paciente exige também acesso a Clínica › Pacientes." : /formularios_slug_key/.test(m) ? "Já existe um formulário com este endereço." : m; };
const slugar = t => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60).replace(/-$/, "");
function toast(t){ const el = document.getElementById("toast"); el.textContent = t; el.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => el.hidden = true, 3200); }
async function copiar(t, aviso){ try{ await navigator.clipboard.writeText(t); toast(aviso || "Link copiado."); }catch(_){ window.prompt("Copie o link:", t); } }
function dado(tipo, v){
  if(v == null || v === "") return "vazio";
  if(Array.isArray(v)) return v.join(", ");
  const d = String(v).replace(/\D/g, "");
  if(tipo === "cpf" && d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  if(tipo === "cep" && d.length === 8) return d.replace(/(\d{5})(\d{3})/, "$1-$2");
  if(tipo === "telefone" && (d.length === 10 || d.length === 11)) return d.replace(/(\d{2})(\d+)(\d{4})$/, "($1) $2-$3");
  if(tipo === "data" && /^\d{4}-\d\d-\d\d/.test(v)) return v.slice(8, 10) + "/" + v.slice(5, 7) + "/" + v.slice(0, 4);
  return String(v);
}

async function carregar(){
  const [a, b, c] = await Promise.all([sb.from("formularios").select("*").order("nome"), sb.rpc("form_resumo"), sb.from("formularios_campos_sistema").select("*").order("ordem")]);
  const e = a.error || b.error || c.error; if(e) throw e;
  S.lista = a.data; S.sis = c.data; S.resumo = {}; b.data.forEach(r => S.resumo[r.id] = r);
}
async function abrirResp(id){
  S.tela = "respostas"; S.id = id; S.resp = null; pintar();
  const f = F(id);
  const r = f.tipo === "clinica_cadastro"
    ? await sb.from("clin_formulario_respostas").select("id,recebido_em,situacao,dados,conferido_em").order("recebido_em", {ascending: false}).limit(LIMITE)
    : await sb.from("formularios_respostas").select("*").eq("formulario_id", id).order("recebido_em", {ascending: false}).limit(LIMITE);
  S.erro = r.error ? msg(r.error) : null; S.resp = r.data || []; if(S.tela === "respostas" && S.id === id) pintar();
}

/* ---------- telas ---------- */
function pintar(){
  const b = S.box; if(!b || !b.isConnected) return;
  if(!S.lista){ b.innerHTML = S.erro ? '<div class="msg err">Não consegui carregar: ' + esc(S.erro) + '</div>' : '<p class="em">Carregando…</p>'; return; }
  b.innerHTML = S.tela === "editar" ? telaEditar() : S.tela === "respostas" ? telaRespostas() : telaLista();
}
function telaLista(){
  const arq = S.lista.filter(f => f.situacao === "arquivado"), l = S.lista.filter(f => S.arq || f.situacao !== "arquivado");
  return '<div class="fo-cab"><span class="sp"></span><button type="button" class="btn primary" data-fo="novo">+ Novo formulário</button></div><div class="fo-lista">'
    + (l.map(f => { const r = S.resumo[f.id] || {}, n = Number(r.total || 0), c = Number(r.conferir || 0);
      return '<article class="fo-row"><div><h3>' + esc(f.nome) + ' ' + pill(SIT, f.situacao) + (c ? ' <span class="pill warn">' + c + ' para conferir</span>' : '') + '</h3><p>'
        + (f.tipo === "clinica_cadastro" ? "Cria o paciente na Clínica e no Omie" : f.base === "nenhuma" ? "Só guarda as respostas" : "Atualiza " + (f.base === "aluno" ? "o cadastro do aluno" : "o cadastro do paciente")) + (f.pipedrive || f.tipo === "inscricao" ? " e o Pipedrive" : "")
        + ' · ' + (n ? n + (n === 1 ? " resposta" : " respostas") + ", última em " + esc(quando(r.ultima)) : "nenhuma resposta ainda") + '</p></div><div class="fo-acts">'
        + (f.situacao === "ativo" ? '<button type="button" class="btn sm primary" data-fo="enviar" data-id="' + f.id + '">Enviar</button>' : '')
        + '<button type="button" class="btn sm" data-fo="respostas" data-id="' + f.id + '">Respostas</button><button type="button" class="btn sm" data-fo="editar" data-id="' + f.id + '">Editar</button></div></article>'; }).join("") || '<div class="fo-row"><p>Nenhum formulário. Crie o primeiro em Novo formulário.</p></div>')
    + '</div>' + (arq.length ? '<p><button type="button" class="btn sm" data-fo="arq">' + (S.arq ? "Esconder arquivados" : "Ver arquivados (" + arq.length + ")") + '</button></p>' : '');
}
const campo = (n, rot, v, o) => { o = o || {}; const at = ' data-p="' + n + '"' + (o.dis ? " disabled" : "");
  return '<label class="fo-l' + (o.tudo ? ' tudo' : '') + '">' + rot + (o.sel ? '<select' + at + '>' + o.sel.map(([k, t]) => '<option value="' + esc(k) + '"' + (String(v || "") === k ? " selected" : "") + '>' + esc(t) + '</option>').join("") + '</select>' : o.area ? '<textarea' + at + '>' + esc(v || "") + '</textarea>' : '<input' + at + ' value="' + esc(v || "") + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + '>') + (o.dica ? '<small>' + o.dica + '</small>' : '') + '</label>'; };
const chk = (n, rot, v, dica) => '<label class="fo-chk tudo"><input type="checkbox" data-p="' + n + '"' + (v ? " checked" : "") + '><span>' + rot + (dica ? '<small>' + dica + '</small>' : '') + '</span></label>';
const sisDisp = () => S.sis.filter(x => x.base === S.ed.base || (x.base === "pipedrive" && S.ed.pipedrive));

function telaEditar(){
  const f = S.ed, clin = f.tipo === "clinica_cadastro", fixo = f.tipo !== "padrao", temResp = Number((S.resumo[f.id] || {}).total || 0) > 0;
  let h = '<div class="fo-cab"><button type="button" class="btn sm" data-fo="voltar">‹ Formulários</button><h2>' + esc(f.nome || "Novo formulário") + '</h2>' + (f.id ? pill(SIT, F(f.id).situacao) : '') + '<span class="sp"></span><button type="button" class="btn sm" data-fo="previa">Ver prévia</button></div>';
  h += '<section class="fo-bl"><h3>Dados do formulário</h3><div class="fo-g" style="margin-top:12px">'
    + campo("nome", "Nome para a equipe", f.nome) + campo("titulo", "Título que o cliente vê", f.titulo, {ph: "Igual ao nome, se ficar vazio"})
    + campo("intro", "Texto de abertura", f.intro, {area: 1, tudo: 1}) + campo("mensagem_final", "Mensagem depois do envio", f.mensagem_final, {area: 1, tudo: 1})
    + (fixo ? '' : campo("aceite", "Autorização de uso dos dados (LGPD)", f.aceite, {area: 1, tudo: 1, dica: "O cliente precisa marcar para enviar. Vazio: não aparece."})
      + campo("slug", "Endereço do link", f.slug, {dica: "formulario/?f=" + esc(f.slug || "…") + (F(f.id) && F(f.id).situacao === "ativo" ? ". Mudar o endereço faz os links gerais já enviados pararem de abrir." : "")}))
    + campo("situacao", "Situação", f.situacao, {sel: (fixo ? [["ativo", "Ativo: recebe respostas"], ["pausado", "Pausado: mostra aviso de pausa"]] : [["rascunho", "Rascunho: só a equipe vê"], ["ativo", "Ativo: recebe respostas"], ["pausado", "Pausado: mostra aviso de pausa"], ["arquivado", "Arquivado: sai da lista"]])}) + '</div></section>';
  if(clin) h += '<section class="fo-bl"><h3>Campos fixos</h3><p style="margin:0">Dados do paciente, responsável, endereço e nota fiscal são fixos, porque criam o paciente na Clínica e o cliente no Omie. Abaixo você acrescenta perguntas, que aparecem antes da autorização. As respostas ficam na ficha do envio, em Clínica › Pacientes.</p></section>';
  else if(fixo) h += '<section class="fo-bl"><h3>Campos fixos</h3><p>Dados pessoais, contato, formação e endereço são fixos: vão para o Pipedrive na hora e são comparados com o cadastro do aluno pelo CPF. Abaixo você acrescenta perguntas, que aparecem antes das autorizações e só guardam a resposta.</p><div class="fo-g">' + campo("modo", "O que gravar sem conferência", f.modo, {sel: [["conferir", "Nada: conferir tudo antes"], ["automatico", "Gravar sozinho o que for seguro"]], dica: f.modo === "automatico" ? "Só preenche o que está vazio no cadastro; e-mail e dados diferentes ficam para conferir." : "Toda mudança espera a aprovação da equipe em Respostas."}) + '</div></section>';
  else h += '<section class="fo-bl"><h3>Ligação com o sistema</h3><div class="fo-g" style="margin-top:12px">'
    + campo("base", "Cadastro que este formulário atualiza", f.base, {sel: Object.entries(BASE), dis: temResp, dica: temResp ? "Não muda depois que chegam respostas." : ""})
    + (f.base === "nenhuma" ? '' : campo("modo", "O que gravar sem conferência", f.modo, {sel: [["conferir", "Nada: conferir tudo antes"], ["automatico", "Gravar sozinho o que for seguro"]], dica: f.modo === "automatico" ? "Link individual: grava as mudanças, menos troca de CPF. Link geral: só preenche o que está vazio; e-mail e dados diferentes ficam para conferir." : "Toda mudança espera a aprovação da equipe em Respostas."}))
    + (f.base === "aluno" ? chk("pipedrive", "Enviar também para o Pipedrive", f.pipedrive, "Cada resposta vai na hora, sem esperar conferência: atualiza ou cria a pessoa e anexa a ficha como anotação.") : '')
    + (f.base === "paciente" ? '<p class="tudo hint">Dados de paciente ficam só na Clínica: não vão para Pipedrive nem Marketing.</p>' : '') + '</div></section>';
  h += '<section class="fo-bl"><h3>' + (fixo ? "Perguntas extras" : "Campos") + '</h3><p>' + (fixo ? "Só guardam a resposta." : f.base === "nenhuma" ? "As respostas ficam guardadas, sem mexer em cadastro." : "Campo ligado ao cadastro atualiza o sistema. Pergunta livre só guarda a resposta.") + '</p><div id="fo-campos">' + f.campos.map(cartao).join("") + '</div>'
    + '<div class="fo-add">' + (fixo || f.base === "nenhuma" ? '' : '<select data-fo-add="sis" aria-label="Adicionar campo do cadastro"><option value="">+ Campo do cadastro…</option>' + sisDisp().map(x => '<option value="' + x.id + '"' + (f.campos.some(c => c.liga === x.id) ? " disabled" : "") + '>' + esc(x.rotulo) + (x.base === "pipedrive" ? " (só no Pipedrive)" : "") + '</option>').join("") + '</select>')
    + '<select data-fo-add="livre" aria-label="Adicionar pergunta livre"><option value="">+ ' + (fixo ? "Pergunta" : "Pergunta livre ou título") + '…</option>' + Object.entries(TIPOS).map(([k, n]) => '<option value="' + k + '">' + n + '</option>').join("") + '</select></div>';
  if(!fixo && f.base !== "nenhuma" && !f.campos.some(c => c.liga === f.base + ".cpf")) h += '<p class="msg" style="background:var(--atencao-suave);color:var(--atencao-texto);margin:12px 0 0">Sem o campo CPF, o link geral não descobre de quem é a resposta. O link individual funciona normalmente.</p>';
  return h + '</section><div class="fo-pe"><span id="fo-msg">' + (S.sujo ? "Alterações não salvas" : "") + '</span><button type="button" class="btn primary" data-fo="salvar">Salvar</button></div>';
}
function cartao(c, i){
  const f = S.ed, ab = S.aberto === c.id, sec = c.tipo === "secao";
  let h = '<div class="fo-c' + (sec ? ' sec' : '') + '"><div class="fo-ct"><button type="button" data-fo="abre" data-i="' + i + '" aria-expanded="' + ab + '"><b>' + esc(c.rotulo || "Sem nome") + (c.obrigatorio ? ' *' : '') + '</b><small>' + TIPOS[c.tipo] + (c.liga ? ' · atualiza ' + esc(nomeSis(c.liga)) + (c.liga.startsWith("pipedrive.") ? " no Pipedrive" : "") : sec ? '' : ' · só guarda a resposta') + (c.se && c.se.campo ? ' · condicional' : '') + '</small></button>'
    + '<button type="button" class="fo-ic" data-fo="sobe" data-i="' + i + '" aria-label="Subir"' + (i ? '' : ' disabled') + '>↑</button><button type="button" class="fo-ic" data-fo="desce" data-i="' + i + '" aria-label="Descer"' + (i < f.campos.length - 1 ? '' : ' disabled') + '>↓</button><button type="button" class="fo-ic" data-fo="tira" data-i="' + i + '" aria-label="Tirar campo">×</button></div>';
  if(!ab) return h + '</div>';
  const antes = f.campos.slice(0, i).filter(x => ["escolha", "multipla", "sim_nao"].includes(x.tipo)), se = c.se || {}, dep = antes.find(x => x.id === se.campo);
  const at = 'data-c="' + i + '" ';
  const cc = (n, r, v, o) => campo(n, r, v, o).replace(/data-p="/g, at + 'data-p="'), ck = (n, r, v, d) => chk(n, r, v, d).replace(/data-p="/g, at + 'data-p="');
  h += '<div class="fo-ce"><div class="fo-g">' + cc("rotulo", sec ? "Título" : "Pergunta", c.rotulo, {tudo: sec}) + (sec ? '' : cc("tipo", "Tipo de resposta", c.tipo, {sel: tiposDe(c)})) + cc("ajuda", "Texto de ajuda", c.ajuda, {ph: "Opcional", tudo: 1});
  if(c.tipo === "escolha" || c.tipo === "multipla") h += cc("opcoes", "Opções, uma por linha", (c.opcoes || []).join("\n"), {area: 1, tudo: 1, dica: c.liga === "aluno.sexo" ? "Só Feminino, Masculino e Não-binário atualizam o cadastro. As outras ficam na resposta." : ""});
  if(!sec) h += ck("obrigatorio", "Resposta obrigatória", c.obrigatorio) + ck("meia", "Meia largura no computador", c.meia);
  if(!sec && antes.length){
    h += cc("se_campo", "Mostrar só quando", se.campo, {sel: [["", "Sempre mostrar"]].concat(antes.map(x => [x.id, x.rotulo])), tudo: 1});
    if(dep) h += '<div class="tudo"><p class="hint">for uma destas respostas:</p>' + (dep.tipo === "sim_nao" ? ["Sim", "Não"] : dep.opcoes || []).map(o => '<label class="fo-chk" style="margin-top:8px"><input type="checkbox" ' + at + 'data-p="se_valor" value="' + esc(o) + '"' + ((se.valores || []).includes(o) ? " checked" : "") + '><span>' + esc(o) + '</span></label>').join("") + '</div>';
  }
  return h + '</div></div></div>';
}
// campo ligado só aceita tipos que o cadastro entende
function tiposDe(c){
  const t = c.liga ? (S.sis.find(x => x.id === c.liga) || {}).tipo : null;
  const ks = !t ? Object.keys(TIPOS).filter(k => k !== "secao") : t === "texto" || t === "escolha" ? (c.liga === "aluno.sexo" ? ["escolha"] : ["texto", "escolha"]) : [t];
  return ks.map(k => [k, TIPOS[k]]);
}

function telaRespostas(){
  const f = F(), clin = f.tipo === "clinica_cadastro";
  let h = '<div class="fo-cab"><button type="button" class="btn sm" data-fo="voltar">‹ Formulários</button><h2>Respostas: ' + esc(f.nome) + '</h2><span class="sp"></span>' + (S.resp && S.resp.length && !clin ? '<button type="button" class="btn sm" data-fo="csv">Baixar planilha (CSV)</button>' : '') + '</div>';
  if(!S.resp) return h + '<p class="em">Carregando…</p>';
  if(S.erro) return h + '<div class="msg err">' + esc(S.erro) + '</div>';
  if(clin) h += '<p class="hint" style="margin-bottom:12px">A conferência é feita pela recepção em <a href="../clinica/#pacientes">Clínica › Pacientes</a>.</p>';
  else h += (f.tipo === "inscricao" ? '<p class="hint" style="margin-bottom:12px">Aqui você confere o cadastro do aluno. O envio ao Pipedrive aparece em <a href="../vendas/fichas/">Comercial › Fichas de inscrição</a>.</p>' : '') + '<div class="ufil" style="margin-bottom:12px"><label>Situação<select data-fo-rf><option value="">Todas</option>' + Object.entries(RSIT).map(([k, v]) => '<option value="' + k + '"' + (S.rf === k ? " selected" : "") + '>' + v[0] + '</option>').join("") + '</select></label></div>';
  const l = S.resp.filter(r => clin || !S.rf || r.situacao === S.rf);
  h += '<div class="fo-lista">' + (l.map(r => clin
    ? '<article class="fo-row"><div><h3>' + esc((r.dados || {}).nome || "Sem nome") + ' ' + (r.conferido_em ? '<span class="pill mut">Conferida</span>' : '<span class="pill warn">Conferir</span>') + '</h3><p>' + esc(quando(r.recebido_em)) + ' · ' + (r.situacao === "cadastrado" ? "paciente novo cadastrado" : "CPF já tinha cadastro") + '</p></div></article>'
    : '<article class="fo-row"><div><h3>' + esc(r.nome || r.alvo_nome || "Resposta " + r.id) + ' ' + pill(RSIT, r.situacao) + (r.pipe_situacao === "falhou" ? ' <span class="pill off">Não chegou ao Pipedrive</span>' : '') + '</h3><p>' + esc(quando(r.recebido_em)) + ' · link ' + r.via + (r.aviso ? ' · ' + esc(r.aviso) : '') + '</p></div><div class="fo-acts"><button type="button" class="btn sm' + (r.situacao === "conferir" ? ' primary' : '') + '" data-fo="ver" data-r="' + r.id + '">' + (r.situacao === "conferir" ? "Conferir" : "Abrir") + '</button></div></article>').join("") || '<div class="fo-row"><p>' + (S.resp.length ? "Nenhuma resposta nesta situação." : "Nenhuma resposta ainda.") + '</p></div>') + '</div>';
  if(S.resp.length >= LIMITE) h += '<p class="hint" style="margin-top:10px">Mostrando as ' + LIMITE + ' mais recentes.</p>';
  return h;
}

/* ---------- janelas ---------- */
function dlg(html){ const d = document.getElementById("dlg"), f = document.getElementById("dlg-form"); f.onsubmit = e => e.preventDefault(); f.innerHTML = '<div class="fo" style="display:flex;flex-direction:column;gap:14px">' + html + '</div>'; f.querySelectorAll("[data-close]").forEach(x => x.onclick = () => d.close()); if(!d.open) d.showModal(); return f; }
const fechar = () => document.getElementById("dlg").close();
const erroDlg = (f, e) => { const m = f.querySelector(".dmsg"); m.className = "dmsg msg err"; m.textContent = msg(e); };
function busca(f, base, escolhe){
  const i = f.querySelector("[data-busca]"), b = f.querySelector(".fo-res"); let h, vez = 0;
  i.oninput = () => { clearTimeout(h); const q = i.value.trim(), v = ++vez; if(q.length < 3){ b.innerHTML = ""; return; }
    h = setTimeout(async () => { const {data, error} = await sb.rpc("form_pessoas", {p_base: base, p_q: q}); if(v !== vez) return; if(error){ erroDlg(f, error); return; }
      b.innerHTML = data.map((p, n) => '<button type="button" data-n="' + n + '"><b>' + esc(p.nome) + '</b><small>' + esc(p.detalhe || "") + '</small></button>').join("") || '<p class="hint">Ninguém encontrado.</p>';
      b.querySelectorAll("button").forEach(x => x.onclick = () => escolhe(data[+x.dataset.n])); }, 300); };
}
const campoUrl = u => '<div class="fo-url"><input readonly value="' + esc(u) + '" aria-label="Link"><button type="button" class="btn sm primary" data-copia="' + esc(u) + '">Copiar</button></div>';
const ligaCopia = f => f.querySelectorAll("[data-copia]").forEach(b => b.onclick = () => copiar(b.dataset.copia));
function dlgEnviar(f){
  const u = link(f), ind = f.tipo === "padrao" && f.base !== "nenhuma";
  const d = dlg('<h2>Enviar: ' + esc(f.nome) + '</h2><div><b>Link geral</b><p class="hint" style="margin:2px 0 8px">O mesmo para todo mundo.' + (ind ? ' A pessoa é encontrada pelo CPF.' : '') + '</p>' + campoUrl(u) + '</div>'
    + (ind ? '<div><b>Link individual</b><p class="hint" style="margin:2px 0 8px">Já ligado a uma pessoa. Vale 15 dias e uma resposta só. Mande apenas para ela.</p><label class="fo-l">' + (f.base === "aluno" ? "Aluno" : "Paciente") + '<input data-busca type="search" placeholder="Nome, e-mail ou CPF" autocomplete="off"></label><div class="fo-res"></div></div>' : '')
    + '<div class="dmsg"></div><div class="foot"><a class="btn" href="' + esc(u) + '" target="_blank" rel="noopener">Abrir formulário</a><button type="button" class="btn" data-close>Fechar</button></div>');
  ligaCopia(d);
  if(ind) busca(d, f.base, async p => {
    const {data, error} = await sb.rpc("form_link_criar", {p_form: f.id, p_alvo: p.id, p_dias: 15}); if(error) return erroDlg(d, error);
    const url = RAIZ + "formulario/?t=" + data, texto = "Olá, " + p.nome.split(" ")[0] + "! Pode preencher este formulário da Wainer? " + url;
    d.querySelector(".fo-res").innerHTML = '<p style="margin:4px 0 8px"><b>' + esc(p.nome) + '</b></p>' + campoUrl(url) + '<p style="margin:8px 0 0"><button type="button" class="btn sm" data-copia="' + esc(texto) + '">Copiar mensagem com o link</button></p>'; ligaCopia(d);
  });
}
function dlgResposta(id){
  const r = S.resp.find(x => x.id === id), f = F(); if(!r) return;
  const pend = r.alteracoes.filter(a => a.situacao === "pendente"), feitas = r.alteracoes.filter(a => a.situacao !== "pendente");
  let h = '<h2>' + esc(r.nome || "Resposta") + '</h2><p class="hint">' + esc(quando(r.recebido_em)) + ' · link ' + r.via + (r.alvo_nome ? ' · cadastro: ' + esc(r.alvo_nome) : '') + (r.conferido_por ? '<br>Conferida por ' + esc(r.conferido_por) + ' em ' + esc(quando(r.conferido_em)) : '') + '</p>';
  if(r.aviso) h += '<div class="msg" style="background:var(--atencao-suave);color:var(--atencao-texto)">' + esc(r.aviso) + '</div>';
  if(!r.alvo_id && f.base !== "nenhuma") h += '<div><label class="fo-l">De quem é esta resposta?<input data-busca type="search" placeholder="Nome, e-mail ou CPF" autocomplete="off"></label><div class="fo-res"></div></div>';
  if(pend.length && r.alvo_id) h += '<div><b>Diferente do cadastro</b><p class="hint" style="margin:2px 0 6px">Marque o que deve ser gravado. O resto fica como está.</p><ul class="fo-dif">' + pend.map(a => '<li><label class="fo-chk"><input type="checkbox" name="alt" value="' + esc(a.campo) + '"><span><span class="q">' + esc(a.rotulo) + '</span><s>' + esc(dado(a.tipo, a.de)) + '</s> → <b>' + esc(dado(a.tipo, a.para)) + '</b>' + (a.erro ? '<small>' + esc(a.erro) + '</small>' : '') + '</span></label></li>').join("") + '</ul></div>';
  if(feitas.length) h += '<details><summary>Mudanças já resolvidas (' + feitas.length + ')</summary><ul class="fo-dif">' + feitas.map(a => '<li><span class="q">' + esc(a.rotulo) + ' · ' + (a.situacao === "gravado" ? "gravado" : "não gravado") + '</span>' + esc(dado(a.tipo, a.de)) + ' → <b>' + esc(dado(a.tipo, a.para)) + '</b></li>').join("") + '</ul></details>';
  h += '<details' + (pend.length ? '' : ' open') + '><summary>Respostas completas</summary><dl class="fo-kv">' + pares(f, r).filter(x => x[1] !== "").map(([k, v]) => '<div><dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd></div>').join("") + '</dl></details>';
  if(f.pipedrive) h += '<p class="hint">Pipedrive: ' + ({enviado: "recebido em " + quando(r.pipe_em), enviando: "enviando", falhou: "não chegou"}[r.pipe_situacao] || "não enviado") + (r.pipe_situacao === "falhou" || !r.pipe_situacao ? ' <button type="button" class="btn sm" data-reenviar>Reenviar</button>' : '') + '</p>';
  h += '<div class="dmsg"></div><div class="foot"><button type="button" class="btn" data-close>Fechar</button>' + (r.situacao === "conferir" ? (r.alvo_id ? '<button type="button" class="btn" data-comparar>Comparar de novo</button><button type="button" class="btn primary" data-gravar>Concluir sem gravar</button>' : '<button type="button" class="btn" data-gravar>Encerrar sem vincular</button>') : '') + '</div>';
  const d = dlg(h);
  const faz = async (nome, args, aviso, reabre) => {
    d.querySelectorAll("button").forEach(b => b.disabled = true);
    const {error} = await sb.rpc(nome, args);
    if(error){ d.querySelectorAll("button").forEach(b => b.disabled = false); return erroDlg(d, error); }
    fechar(); toast(aviso); try{ await carregar(); }catch(_){ } await abrirResp(f.id); if(reabre) dlgResposta(id);
  };
  if(d.querySelector("[data-busca]")) busca(d, f.base, p => faz("form_vincular", {p_id: id, p_alvo: p.id}, "Resposta ligada a " + p.nome + ".", true));
  const g = d.querySelector("[data-gravar]"), marcados = () => [...d.querySelectorAll('[name="alt"]:checked')].map(i => i.value);
  if(g){ g.onclick = () => { const m = marcados(); faz("form_conferir", {p_id: id, p_campos: m}, m.length ? "Cadastro atualizado." : "Resposta concluída, sem mudar o cadastro."); };
    d.querySelectorAll('[name="alt"]').forEach(i => i.onchange = () => { const n = marcados().length; g.textContent = n ? "Gravar " + n + (n === 1 ? " campo" : " campos") : "Concluir sem gravar"; }); }
  const c = d.querySelector("[data-comparar]"); if(c) c.onclick = () => faz("form_vincular", {p_id: id}, "Comparado com o cadastro atual.", true);
  const re = d.querySelector("[data-reenviar]"); if(re) re.onclick = () => faz("form_reenviar_pipedrive", {p_id: id}, "Reenviado. A confirmação leva até 5 minutos.");
}
function previa(){
  const f = S.ed, d = dlg('<h2>' + esc(f.titulo || f.nome || "Prévia") + '</h2>' + (f.intro ? '<p style="margin:0;white-space:pre-line">' + esc(f.intro) + '</p>' : '') + (f.tipo !== "padrao" ? '<p class="hint">Aqui aparecem só as perguntas extras.</p>' : '') + '<div class="fo-previa"><div id="fo-pv"></div></div><div class="foot"><button type="button" class="btn" data-close>Fechar</button></div>');
  d.querySelector(".fo").classList.remove("fo");
  if(!f.campos.length) document.getElementById("fo-pv").innerHTML = '<p class="hint">Nenhum campo ainda.</p>';
  else FormCampos.montar(document.getElementById("fo-pv"), f.campos.map(c => Object.assign({}, c, {end: (/\.(rua|bairro|cidade|uf|cep|numero)$/.exec(c.liga || "") || [])[1]})), "pv");
}
function csv(){
  const f = F(), q = v => { v = Array.isArray(v) ? v.join(", ") : String(v == null ? "" : v); if(/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
  const l = S.resp.filter(r => !S.rf || r.situacao === S.rf), ps = l.map(r => pares(f, r)), cs = [...new Set(ps.flatMap(p => p.map(x => x[0])))];
  const t = [["Recebida em", "Situação", "Link", "Cadastro ligado"].concat(cs)].concat(l.map((r, i) => { const m = Object.fromEntries(ps[i]); return [quando(r.recebido_em), RSIT[r.situacao][0], r.via, r.alvo_nome || ""].concat(cs.map(c => m[c] || "")); }));
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + t.map(x => x.map(q).join(";")).join("\r\n")], {type: "text/csv"})); a.download = f.slug + "-respostas.csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/* ---------- edição ---------- */
const sujar = () => { S.sujo = true; const m = document.getElementById("fo-msg"); if(m){ m.className = ""; m.textContent = "Alterações não salvas"; } };
function novoId(base){ let b = slugar(base).replace(/-/g, "_").slice(0, 30).replace(/_$/, "") || "campo", i = b, n = 2; while(S.ed.campos.some(c => c.id === i)) i = b + "_" + n++; return i; }
function limparSe(){ // condição que ficou apontando para campo removido, movido para depois ou opção que não existe mais
  S.ed.campos.forEach((c, i) => { if(!c.se) return; const d = S.ed.campos.slice(0, i).find(x => x.id === c.se.campo && ["escolha", "multipla", "sim_nao"].includes(x.tipo)); if(!d){ delete c.se; return; }
    const ops = d.tipo === "sim_nao" ? ["Sim", "Não"] : d.opcoes || []; c.se.valores = (c.se.valores || []).filter(v => ops.includes(v)); }); }
function abrirEditor(f){
  S.ed = f ? JSON.parse(JSON.stringify(f)) : {nome: "", titulo: "", slug: "", intro: "", mensagem_final: "Obrigado! Recebemos suas respostas.", aceite: "Autorizo a Wainer a usar estes dados para o meu cadastro e atendimento, conforme a LGPD.", tipo: "padrao", base: "aluno", situacao: "rascunho", modo: "conferir", pipedrive: false,
    campos: [{id: "nome", tipo: "texto", rotulo: "Nome completo", liga: "aluno.nome", obrigatorio: true}, {id: "cpf", tipo: "cpf", rotulo: "CPF", liga: "aluno.cpf", obrigatorio: true}]};
  S.slugAuto = !f; S.sujo = false; S.aberto = null; S.tela = "editar"; S.id = f ? f.id : null; pintar(); window.scrollTo({top: 0});
}
async function salvar(bt){
  const f = S.ed, m = document.getElementById("fo-msg"), falha = t => { m.className = "ruim"; m.textContent = t; };
  if(!f.nome.trim()) return falha("Dê um nome ao formulário.");
  f.slug = slugar(f.slug || f.nome); if(!f.slug) return falha("Informe o endereço do link.");
  limparSe();
  const ruim = f.campos.find(c => !String(c.rotulo || "").trim() || (["escolha", "multipla"].includes(c.tipo) && !(c.opcoes || []).length) || (c.se && !c.se.valores.length));
  if(ruim){ S.aberto = ruim.id; pintar(); const n = document.getElementById("fo-msg"); n.className = "ruim"; n.textContent = !String(ruim.rotulo || "").trim() ? "Há um campo sem nome." : ruim.se && !ruim.se.valores.length ? 'Marque as respostas que mostram "' + ruim.rotulo + '".' : 'Informe as opções de "' + ruim.rotulo + '".'; return; }
  const d = {}; ["nome", "titulo", "slug", "intro", "mensagem_final", "aceite", "tipo", "base", "situacao", "modo", "pipedrive", "campos"].forEach(k => d[k] = typeof f[k] === "string" ? f[k].trim() || null : f[k]);
  bt.disabled = true; bt.textContent = "Salvando…";
  // confere se outra pessoa salvou no meio do caminho
  const r = f.id ? await sb.from("formularios").update(d).eq("id", f.id).eq("atualizado_em", f.atualizado_em).select() : await sb.from("formularios").insert(d).select();
  bt.disabled = false; bt.textContent = "Salvar";
  if(r.error) return falha(msg(r.error));
  if(!r.data.length) return falha("Não salvei: outra pessoa mudou este formulário, ou você não tem permissão. Volte à lista e abra de novo.");
  S.sujo = false; try{ await carregar(); }catch(_){ } const ab = S.aberto; abrirEditor(F(r.data[0].id) || r.data[0]); S.aberto = ab; pintar(); toast("Formulário salvo.");
}
const podeSair = () => !S.sujo || confirm("Sair sem salvar as alterações?");

function mudou(el){
  const p = el.dataset.p, f = S.ed, v = el.type === "checkbox" ? el.checked : el.value; let refaz = false;
  if(el.dataset.c !== undefined){
    const c = f.campos[+el.dataset.c];
    if(p === "opcoes"){ c.opcoes = [...new Set(v.split("\n").map(x => x.trim()).filter(Boolean))]; }
    else if(p === "se_campo"){ if(v) c.se = {campo: v, valores: []}; else delete c.se; refaz = true; }
    else if(p === "se_valor"){ const s = new Set(c.se.valores); if(v) s.add(el.value); else s.delete(el.value); c.se.valores = [...s]; }
    else if(p === "tipo"){ c.tipo = v; if(["escolha", "multipla"].includes(v)) c.opcoes = c.opcoes || OPC_PADRAO[c.liga] || []; else delete c.opcoes; limparSe(); refaz = true; }
    else { c[p] = v; if(p === "rotulo"){ const b = el.closest(".fo-c").querySelector(".fo-ct b"); b.textContent = (v || "Sem nome") + (c.obrigatorio ? " *" : ""); } }
  } else {
    if(p === "base" && v !== f.base){
      const n = f.campos.filter(c => c.liga).length;
      if(n && !confirm("Trocar o cadastro desliga " + n + " campo(s) ligado(s). Eles continuam no formulário como perguntas livres. Trocar?")){ pintar(); return; }
      f.campos.forEach(c => delete c.liga); f.pipedrive = false; if(v === "nenhuma") f.modo = "conferir";
    }
    if(p === "pipedrive" && !v) f.campos.forEach(c => { if((c.liga || "").startsWith("pipedrive.")) delete c.liga; });
    f[p] = v;
    if(p === "nome" && S.slugAuto){ f.slug = slugar(v); const s = S.box.querySelector('[data-p="slug"]'); if(s) s.value = f.slug; }
    if(p === "slug") S.slugAuto = false;
    refaz = ["base", "modo", "pipedrive"].includes(p);
  }
  sujar(); if(refaz) pintar();
}
function adicionar(sel){
  const f = S.ed, k = sel.value; if(!k) return; let c;
  if(sel.dataset.foAdd === "sis"){ const x = S.sis.find(s => s.id === k); c = {id: novoId(x.rotulo), tipo: x.tipo, rotulo: x.rotulo, liga: x.id, obrigatorio: true}; if(x.tipo === "escolha") c.opcoes = (OPC_PADRAO[k] || []).slice(); }
  else { c = {id: novoId(k === "secao" ? "secao" : "pergunta"), tipo: k, rotulo: ""}; if(k !== "secao") c.obrigatorio = false; if(["escolha", "multipla"].includes(k)) c.opcoes = []; }
  f.campos.push(c); S.aberto = c.id; sujar(); pintar();
  const n = S.box.querySelector('.fo-ce [data-p="rotulo"]'); if(n){ n.focus(); n.closest(".fo-c").scrollIntoView({block: "center"}); }
}
function clique(e){
  const b = e.target.closest("[data-fo]"); if(!b) return; const a = b.dataset.fo, i = +b.dataset.i, f = S.ed;
  if(a === "novo") abrirEditor(null);
  else if(a === "editar") abrirEditor(F(b.dataset.id));
  else if(a === "respostas"){ S.rf = ""; abrirResp(b.dataset.id); }
  else if(a === "enviar") dlgEnviar(F(b.dataset.id));
  else if(a === "arq"){ S.arq = !S.arq; pintar(); }
  else if(a === "voltar"){ if(!podeSair()) return; S.sujo = false; S.tela = "lista"; pintar(); }
  else if(a === "previa") previa();
  else if(a === "salvar") salvar(b);
  else if(a === "ver") dlgResposta(+b.dataset.r);
  else if(a === "csv") csv();
  else if(a === "abre"){ S.aberto = S.aberto === f.campos[i].id ? null : f.campos[i].id; pintar(); const x = S.box.querySelector('[data-fo="abre"][data-i="' + i + '"]'); if(x) x.focus(); }
  else if(a === "sobe" || a === "desce"){ const j = a === "sobe" ? i - 1 : i + 1; [f.campos[i], f.campos[j]] = [f.campos[j], f.campos[i]]; limparSe(); sujar(); pintar(); const x = S.box.querySelector('[data-fo="' + a + '"][data-i="' + j + '"]'); if(x) x.focus(); }
  else if(a === "tira"){ if(!confirm('Tirar "' + (f.campos[i].rotulo || "este campo") + '" do formulário?')) return; f.campos.splice(i, 1); limparSe(); sujar(); pintar(); }
}
window.addEventListener("beforeunload", e => { if(S.sujo){ e.preventDefault(); e.returnValue = ""; } });

window.Formularios = {
  async montar(box){
    css(); S.box = box; box.classList.add("fo"); box.onclick = clique;
    box.oninput = e => { if(e.target.matches("[data-p]") && e.target.matches("input:not([type=checkbox]),textarea")) mudou(e.target); };
    box.onchange = e => { const t = e.target; if(t.matches("[data-fo-add]")) adicionar(t); else if(t.matches("[data-fo-rf]")){ S.rf = t.value; pintar(); } else if(t.matches("select[data-p],[type=checkbox][data-p]")) mudou(t); };
    pintar();
    if(!S.sujo){ try{ S.erro = null; await carregar(); }catch(e){ S.erro = msg(e); } if(S.tela === "respostas" && F()) abrirResp(S.id); else pintar(); }
  },
  podeSair, limpar(){ S.sujo = false; S.tela = "lista"; }
};
})();
