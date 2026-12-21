/* Configurações gerais › E-mails automáticos para o time.
   Cada e-mail = gatilho (o que dispara) + parâmetros (hora, dias…) + destinatários + assunto e texto com {{variáveis}}.
   Banco: portal_email_regras / portal_email_fila e RPCs email_* (supabase/sql/emails_automaticos.sql).
   Envio: Edge Function portal-email, a cada 5 min (pg_cron), pelo Gmail da Wainer com o remetente cora@wainerpsicologia.com.br (portal_email_cfg). Negrito no texto: **assim**. */
(function(){
"use strict";
const P = window.Portal, sb = P.sb, esc = P.esc;
const REMETENTE = "CORA Wainer <cora@wainerpsicologia.com.br>";
const DIAS = [[1,"seg"],[2,"ter"],[3,"qua"],[4,"qui"],[5,"sex"],[6,"sáb"],[7,"dom"]];
const GAT = {
  mural_novo: {nome: "Aviso novo no mural", tipo: "evento", alvo: "pessoa", ic: "bell", quando: "Assim que o aviso entra no ar",
    para: "Cada pessoa que precisa ler o aviso (empresa toda ou o setor do aviso)",
    params: ["so_confirmacao"], vars: ["nome","titulo","texto","publico","autor","ate","acao"],
    ex: {titulo: "Recesso de fim de ano", texto: "A Wainer fecha de 24/12 a 02/01.", publico: "a empresa toda", autor: "Ricardo Wainer", ate: "02/01", acao: "Este aviso pede que você confirme a leitura no CORA Wainer.", link: "https://cora.wainerpsicologia.com.br/"}},
  mural_lembrete: {nome: "Leitura pendente no mural", tipo: "agenda", alvo: "pessoa", ic: "alert", quando: "Uma vez por aviso, depois de alguns dias sem confirmação",
    para: "Quem ainda não confirmou a leitura do aviso",
    params: ["apos_dias","hora","semana"], vars: ["nome","titulo","dias","ate"],
    ex: {titulo: "Nova regra de documentação", dias: "2", ate: "30/12", link: "https://cora.wainerpsicologia.com.br/"}},
  tarefas_dia: {nome: "Minhas tarefas do dia", tipo: "agenda", alvo: "pessoa", ic: "clock", quando: "Uma vez por dia, no horário escolhido",
    para: "Cada pessoa com tarefa vencendo hoje ou atrasada (Minha área, chamados, projetos, calendário educacional, obras e conteúdo)",
    params: ["hora","semana"], vars: ["nome","qtd","hoje","atrasadas","lista"],
    ex: {qtd: "3", hoje: "1", atrasadas: "2", lista: '<div style="margin:18px 0 4px;font-weight:bold;color:#21776a">📌 Para hoje</div><ul style="padding-left:18px"><li><b>Programar no Moodle</b> · Aula 3 · 4ª Turma (Calendário educacional)</li></ul><div style="margin:18px 0 4px;font-weight:bold;color:#21776a">⏰ Atrasadas</div><ul style="padding-left:18px"><li><b>Revisar contrato</b> · <span style="color:#b4432f">venceu 19/12 (2 dias)</span> (Projeto)</li></ul>', link: "https://cora.wainerpsicologia.com.br/minha/#tarefas"}},
  chamado_atualizado: {nome: "Chamado atualizado", tipo: "evento", alvo: "pessoa", ic: "bell", quando: "Alguns minutos depois que o chamado muda de status ou recebe resposta",
    para: "Quem abriu o chamado (não vai quando a própria pessoa fez a mudança)",
    params: [], vars: ["nome","id","titulo","status","emoji","quem","lista"],
    ex: {id: "25", titulo: "Saldo das contas - Caixa Wainer", status: "Concluído", emoji: "✅", quem: "Julia Ribeiro", lista: '<ul style="padding-left:18px"><li>Status: <b>Concluído</b> (antes: Em análise)</li></ul><div style="background:#eef6ea;border-left:4px solid #21776a;border-radius:8px;padding:12px 14px"><b>Resposta</b><br>Feito!</div>', link: "https://cora.wainerpsicologia.com.br/chamados/#25"}},
  clinica_agenda_dia: {nome: "Agenda do dia da clínica", tipo: "agenda", alvo: "pessoa", ic: "clinica", quando: "Uma vez por dia, no horário escolhido",
    para: "Cada psicólogo com atendimento marcado no dia",
    params: ["hora","semana"], vars: ["nome","qtd","lista"],
    ex: {qtd: "3", lista: '<ul style="padding-left:18px"><li><b>09:00</b> · Ana S. · Online · Confirmado</li><li><b>10:00</b> · Pedro M. · Presencial · Agendado</li></ul>', link: "https://cora.wainerpsicologia.com.br/clinica/#minha"}},
  erros_automacoes: {nome: "Erros das automações (n8n)", tipo: "agenda", alvo: "lista", ic: "integracoes", quando: "Uma vez por dia, com o que aconteceu nas últimas 24 horas",
    para: "A lista de destinatários escolhida abaixo",
    params: ["hora","semana","enviar_vazio"], vars: ["nome","erros","pendencias","lista"],
    ex: {erros: "2", pendencias: "10", lista: '<ul style="padding-left:18px"><li><b>4×</b> PENDENCIA CPF INVALIDO · Hotmart → CORA</li></ul>', link: "https://cora.wainerpsicologia.com.br/integracoes/"}},
  chat_nao_lidas: {nome: "Mensagens não lidas no chat", tipo: "agenda", alvo: "pessoa", ic: "chat", quando: "No máximo uma vez por dia, no horário escolhido",
    para: "Quem tem mensagens sem ler há mais tempo que o limite",
    params: ["hora","semana","horas"], vars: ["nome","qtd","lista"],
    ex: {qtd: "3", lista: '<ul style="padding-left:18px"><li><b>2</b> de Bianca Reinaldo</li><li><b>1</b> de Mateus Brum</li></ul>', link: "https://cora.wainerpsicologia.com.br/"}},
  resumo_semanal: {nome: "Resumo da semana", tipo: "agenda", alvo: "lista", ic: "gauge", quando: "Uma vez por semana, no dia e horário escolhidos",
    para: "A lista de destinatários escolhida abaixo",
    params: ["hora","semana"], vars: ["nome","periodo","lista"],
    ex: {periodo: "09/12 a 15/12", lista: '<ul style="padding-left:18px"><li><b>12</b> matrículas novas</li><li><b>3</b> cancelamentos</li></ul>', link: "https://cora.wainerpsicologia.com.br/diretoria/"}},
  movimentacao_financeiro: {nome: "Movimentação de matrícula para o financeiro", tipo: "evento", alvo: "lista", ic: "financeiro", quando: "Alguns minutos depois que a movimentação registrada no CORA Wainer é gravada no CORA",
    para: "A lista de destinatários escolhida abaixo (financeiro)",
    params: [], vars: ["tipo","tipo_min","aluno","curso","turma","data","responsavel","lista"],
    ex: {tipo: "Cancelamento", tipo_min: "cancelamento", aluno: "Maria Exemplo", curso: "Pós-Graduação em TCC", turma: "Única", data: "21/12/2026", responsavel: "Márcio Oliveira",
      lista: '<ul style="padding-left:18px"><li><b>Movimentação:</b> Cancelamento</li><li><b>Data:</b> 21/12/2026</li><li><b>Motivo:</b> Indisponibilidade de tempo</li><li><b>Multa:</b> R$ 300,00</li></ul>', link: "https://cora.wainerpsicologia.com.br/minha/#tarefas"}},
  contas_pagar_novas: {nome: "Contas a pagar novas (BPO)", tipo: "evento", alvo: "lista", ic: "financeiro", quando: "Até 15 minutos depois que entram contas novas no Caixa Wainer (várias seguidas vão num e-mail só)",
    para: "A lista de destinatários escolhida abaixo (o grupo BPO financeiro)",
    params: [], vars: ["nome","qtd","total","lista"],
    ex: {qtd: "3", total: "R$ 4.210,90", lista: '<ul style="padding-left:18px"><li><b>Unimed</b> · Wainer · R$ 1.700,00 · vence 05/01/2027</li><li><b>Claro</b> · LMW · R$ 219,95 · vence 10/01/2027</li></ul>', link: "https://cora.wainerpsicologia.com.br/financeiro/caixa/#contas-a-pagar"}},
  novo_acesso: {nome: "Primeiro acesso", tipo: "evento", alvo: "pessoa", ic: "user", quando: "Quando você toca em Enviar primeiro acesso, em Usuários",
    para: "A pessoa escolhida em Usuários",
    params: [], vars: ["nome","email","senha"],
    ex: {email: "nome@wainerpsicologia.com.br", senha: "Wainer-Kabc2345", link: "https://cora.wainerpsicologia.com.br/"}}
};
const VAR_DESC = {nome: "primeiro nome de quem recebe", senha: "senha provisória do primeiro acesso", titulo: "título do aviso", texto: "texto do aviso", publico: "para quem é o aviso", autor: "quem publicou", ate: "até quando fica no ar",
  acao: "frase pedindo a confirmação", hoje: "quantas vencem hoje", id: "número do chamado", status: "status atual do chamado", emoji: "emoji do status", quem: "quem atualizou", dias: "há quantos dias foi publicado", qtd: "quantidade", atrasadas: "quantas já venceram", lista: "a lista com os itens",
  erros: "quantos erros", pendencias: "quantas pendências", tipo: "tipo da movimentação", tipo_min: "tipo da movimentação em minúsculas", aluno: "nome do aluno", curso: "curso", turma: "turma", data: "data da movimentação", responsavel: "quem registrou", periodo: "datas da semana", email: "e-mail de acesso", total: "soma dos valores"};
const S = {regras: [], hist: [], pessoas: [], grupos: [], aba: "regras", box: null, ed: null, carregando: true, erro: null};

function css(){
  if(document.getElementById("em-css")) return;
  const s = document.createElement("style"); s.id = "em-css"; s.textContent = `
.em-topo{display:flex;gap:14px;align-items:center;flex-wrap:wrap;padding:14px 16px;border-radius:14px;background:var(--marca-suave,#e3f0ec);margin:4px 0 16px}
.em-topo .ic{flex:none;display:grid;place-items:center;width:40px;height:40px;border-radius:12px;background:var(--marca);color:#fff}
.em-topo .ic svg{width:20px;height:20px}
.em-topo div{flex:1;min-width:220px} .em-topo b{display:block;font-size:14.5px} .em-topo small{color:var(--texto-suave);font-size:12.5px;line-height:1.45}
.em-sub{display:flex;gap:6px;margin:0 0 14px;flex-wrap:wrap;align-items:center}
.em-sub button[aria-pressed=true]{background:var(--marca);color:#fff;border-color:var(--marca)}
.em-grade{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:14px}
.em-card{display:flex;flex-direction:column;gap:10px;padding:16px;border-radius:16px;border:1px solid var(--linha);background:var(--superficie);min-width:0}
.em-card.off{opacity:.92} .em-card.off .em-gic{filter:grayscale(.7);opacity:.7}
.em-ch{display:flex;gap:12px;align-items:flex-start}
.em-gic{flex:none;display:grid;place-items:center;width:38px;height:38px;border-radius:11px;color:#fff}
.em-gic svg{width:19px;height:19px}
.em-ch h3{margin:0;font-size:15.5px;line-height:1.25} .em-ch p{margin:3px 0 0;font-size:12.8px;color:var(--texto-suave);line-height:1.45}
.em-ch > div{flex:1;min-width:0}
.em-tg{flex:none;position:relative;width:44px;height:26px;border-radius:999px;border:0;background:var(--linha,#d9e0dd);cursor:pointer;transition:background .2s}
.em-tg::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:left .2s}
.em-tg[aria-checked=true]{background:var(--ok,#2c8a5f)} .em-tg[aria-checked=true]::after{left:21px}
.em-info{display:flex;flex-direction:column;gap:5px;font-size:12.8px;color:var(--texto)}
.em-info span{display:flex;gap:7px;align-items:flex-start} .em-info svg{width:14px;height:14px;flex:none;margin-top:2px;color:var(--texto-suave)}
.em-ass{font-size:13px;padding:8px 10px;border-radius:10px;background:var(--superficie-2);color:var(--texto);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.em-num{display:flex;gap:6px;flex-wrap:wrap}
.em-pill{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:800;padding:3px 9px;border-radius:999px;background:var(--superficie-2);color:var(--texto-suave)}
.em-pill.ok{background:var(--ok-suave,#dff1e6);color:var(--ok,#2c8a5f)} .em-pill.at{background:var(--atencao-suave);color:var(--atencao-texto)} .em-pill.cr{background:var(--critico-suave);color:var(--critico-texto)}
.em-ac{display:flex;gap:6px;flex-wrap:wrap;margin-top:auto}
.em-ac .btn{display:inline-flex;align-items:center;gap:6px}.em-ac .btn svg{width:15px;height:15px;flex:none}
.em-dlg{border:0;padding:0;border-radius:18px;width:min(1080px,96vw);max-height:94dvh;background:var(--superficie);color:var(--texto)}
.em-dlg::backdrop{background:rgba(4,30,29,.5)}
.em-ed{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);max-height:94dvh}
.em-form{padding:20px 22px;overflow:auto;display:flex;flex-direction:column;gap:12px}
.em-form h2{margin:0;font-size:19px}
.em-form label{display:flex;flex-direction:column;gap:5px;font-size:12.5px;font-weight:700;color:var(--texto-suave)}
.em-form input[type=text],.em-form input[type=number],.em-form input[type=time],.em-form select,.em-form textarea{font:inherit;font-size:14px;font-weight:500;color:var(--texto);padding:9px 11px;border-radius:10px;border:1px solid var(--linha);background:var(--superficie)}
.em-form textarea{min-height:170px;resize:vertical;line-height:1.5}
.em-row{display:flex;gap:10px;flex-wrap:wrap} .em-row > label{flex:1;min-width:120px}
.em-box{padding:12px;border-radius:12px;background:var(--superficie-2);display:flex;flex-direction:column;gap:10px}
.em-box > b{font-size:13px} .em-box small{font-size:12px;color:var(--texto-suave);line-height:1.45}
.em-dias{display:flex;gap:5px;flex-wrap:wrap}
.em-dias label,.em-chk{flex-direction:row!important;align-items:center;gap:6px!important;font-weight:600!important;color:var(--texto)!important;font-size:13px!important}
.em-dias label{padding:5px 9px;border-radius:9px;border:1px solid var(--linha);background:var(--superficie);cursor:pointer}
.em-vars{display:flex;gap:5px;flex-wrap:wrap}
.em-vars button{font:inherit;font-size:12px;font-weight:700;padding:4px 8px;border-radius:8px;border:1px dashed var(--marca);background:transparent;color:var(--marca);cursor:pointer}
.em-chips{display:flex;gap:6px;flex-wrap:wrap}
.em-chips label{flex-direction:row!important;align-items:center;gap:6px!important;padding:5px 10px;border-radius:999px;border:1px solid var(--linha);background:var(--superficie);font-size:12.5px!important;font-weight:600!important;color:var(--texto)!important;cursor:pointer}
.em-chips label:has(input:checked){border-color:var(--marca);background:var(--marca-suave)}
.em-chips input{margin:0}
.em-prev{background:#efe9dd;display:flex;flex-direction:column;min-height:0;border-left:1px solid var(--linha)}
.em-ph{display:flex;align-items:center;gap:8px;padding:12px 56px 12px 14px;border-bottom:1px solid var(--linha);background:var(--superficie);flex-wrap:wrap}
.em-ph b{font-size:13px} .em-ph small{font-size:12px;color:var(--texto-suave);flex:1;min-width:160px}
.em-meta{padding:10px 14px;font-size:12.5px;line-height:1.5;background:var(--superficie);border-bottom:1px solid var(--linha)}
.em-meta div{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.em-prev iframe{flex:1;border:0;width:100%;min-height:420px;background:#f3efe6}
.em-pe{display:flex;gap:8px;flex-wrap:wrap;padding-top:6px;border-top:1px solid var(--linha);margin-top:4px;position:sticky;bottom:-20px;background:var(--superficie);padding-bottom:14px}
.em-x{position:absolute;right:12px;top:10px;border:0;background:var(--superficie-2);width:32px;height:32px;border-radius:50%;font-size:20px;cursor:pointer;color:var(--texto);z-index:2}
.em-hist td{font-size:13px;vertical-align:top} .em-hist td small{display:block;color:var(--texto-suave);font-size:11.5px}
@media (max-width:860px){.em-ed{grid-template-columns:1fr;max-height:none}.em-dlg{max-height:96dvh;overflow:auto}.em-prev{border-left:0;border-top:1px solid var(--linha)}.em-prev iframe{min-height:480px}}
`; document.head.appendChild(s);
}
const COR = ["var(--dado-1)","var(--dado-2)","var(--dado-4)","var(--dado-3)","var(--dado-5)"];
const hora = p => (p && p.hora) || "08:00";
const diasTxt = p => { const d = (p && Array.isArray(p.semana) && p.semana.length ? p.semana : [1,2,3,4,5]).map(Number).sort();
  if(d.join() === "1,2,3,4,5") return "dias úteis"; if(d.length === 7) return "todos os dias"; if(d.join() === "1,2,3,4,5,6") return "seg a sáb";
  return d.map(n => (DIAS.find(x => x[0] === n) || [0,"?"])[1]).join(", "); };
function quandoTxt(r){ const g = GAT[r.gatilho] || {}, p = r.params || {};
  if(g.tipo !== "agenda") return g.quando || "";
  if(r.gatilho === "mural_lembrete") return (p.apos_dias || 2) + " dia(s) sem confirmação · checa às " + hora(p) + " (" + diasTxt(p) + ")";
  return "Às " + hora(p) + " · " + diasTxt(p) + (r.gatilho === "chat_nao_lidas" ? " · sem ler há " + (p.horas || 4) + "h" : "") + (r.gatilho === "tarefas_atrasadas" && +p.antecedencia ? " · inclui as que vencem em até " + p.antecedencia + " dia(s)" : ""); }
function destTxt(r){ const g = GAT[r.gatilho] || {}, d = r.dest || {};
  const setores = (d.setores || []).map(s => P.nomeSetor(s) || s), grupos = (d.grupos || []).map(id => (S.grupos.find(x => x.id === id) || {}).nome || id), emails = (d.emails || []).map(e => (S.pessoas.find(x => x.email === e) || {}).nome || e);
  if(g.alvo === "lista"){ const t = [].concat(setores.map(s => "setor " + s), grupos.map(x => "grupo " + x), emails); return t.length ? t.join(", ") : "ninguém escolhido ainda"; }
  return g.para + (setores.length || grupos.length ? " · só de " + [].concat(setores, grupos).join(", ") : ""); }
const quando = s => s ? new Date(s).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}) : "";
function toast(t){ let el = document.getElementById("em-toast"); if(!el){ el = document.createElement("div"); el.id = "em-toast"; el.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#073f3e;color:#fff;padding:10px 16px;border-radius:12px;font-weight:700;font-size:14px;z-index:99999;box-shadow:0 8px 24px rgba(0,0,0,.25)"; document.body.appendChild(el); } el.textContent = t; el.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => el.hidden = true, 3200); }

async function carregar(){
  const {data, error} = await sb.rpc("email_regras");
  if(error){ S.erro = error.message; return; }
  S.erro = null; S.regras = data.regras || []; S.hist = data.historico || []; S.pessoas = data.pessoas || []; S.grupos = data.grupos || [];
}
function pintar(){
  const box = S.box; if(!box || !box.isConnected) return;
  if(S.carregando){ box.innerHTML = '<p class="em">Carregando…</p>'; return; }
  if(S.erro){ box.innerHTML = '<p class="em">Não consegui carregar: ' + esc(S.erro) + '</p>'; return; }
  const fila = S.hist.filter(h => h.status === "pendente" || h.status === "enviando").length, ult = S.hist.find(h => h.status === "enviado"), errs = S.hist.filter(h => h.status === "erro").length;
  let h = '<div class="em-topo"><span class="ic">' + P.icon("mail") + '</span><div><b>Os e-mails saem como ' + esc(REMETENTE) + '</b><small>O CORA Wainer confere os gatilhos a cada 15 minutos e manda pelo Gmail do marketing. Cada pessoa recebe cada ocorrência uma vez só. '
    + (ult ? 'Último envio: ' + quando(ult.enviado_em) + '. ' : 'Nenhum e-mail enviado ainda. ') + (fila ? fila + ' na fila. ' : '') + (errs ? '<b style="display:inline;color:var(--critico-texto)">' + errs + ' com erro no histórico.</b>' : '') + '</small></div>'
    + '<button class="btn primary" type="button" data-em-novo>+ Novo e-mail</button></div>'
    + '<div class="em-sub"><button class="btn sm" type="button" data-em-aba="regras" aria-pressed="' + (S.aba === "regras") + '">E-mails (' + S.regras.length + ')</button><button class="btn sm" type="button" data-em-aba="hist" aria-pressed="' + (S.aba === "hist") + '">Histórico de envios</button></div>';
  if(S.aba === "regras"){
    h += '<div class="em-grade">' + S.regras.map((r, i) => { const g = GAT[r.gatilho] || {nome: r.gatilho, ic: "mail"};
      return '<article class="em-card' + (r.ativo ? '' : ' off') + '"><div class="em-ch"><span class="em-gic" style="background:' + COR[i % COR.length] + '">' + P.icon(g.ic) + '</span><div><h3>' + esc(r.nome) + '</h3><p>' + esc(r.descricao || g.nome) + '</p></div>'
        + '<button type="button" class="em-tg" role="switch" aria-checked="' + !!r.ativo + '" aria-label="' + (r.ativo ? "Desligar" : "Ligar") + ' ' + esc(r.nome) + '" title="' + (r.ativo ? "Ligado: clique para desligar" : "Desligado: clique para ligar") + '" data-em-tg="' + esc(r.id) + '"></button></div>'
        + '<div class="em-info"><span>' + P.icon("activity") + '<span><b>Gatilho:</b> ' + esc(g.nome) + '</span></span><span>' + P.icon("clock") + '<span>' + esc(quandoTxt(r)) + '</span></span><span>' + P.icon("users") + '<span>' + esc(destTxt(r)) + '</span></span></div>'
        + '<div class="em-ass" title="' + esc(r.assunto) + '">' + P.icon("mail").replace("<svg", '<svg style="width:13px;height:13px;vertical-align:-2px;margin-right:5px"') + esc(r.assunto) + '</div>'
        + '<div class="em-num">' + (r.ativo ? '<span class="em-pill ok">' + P.icon("check") + 'Ligado</span>' : '<span class="em-pill">Desligado</span>') + '<span class="em-pill">' + (r.enviados_30d || 0) + ' enviados em 30 dias</span>'
        + (r.na_fila ? '<span class="em-pill at">' + r.na_fila + ' na fila</span>' : '') + (r.erros_30d ? '<span class="em-pill cr">' + r.erros_30d + ' com erro</span>' : '') + (r.ultimo ? '<span class="em-pill">último ' + quando(r.ultimo) + '</span>' : '') + '</div>'
        + '<div class="em-ac"><button class="btn sm primary" type="button" data-em-ed="' + esc(r.id) + '">' + P.icon("edit") + 'Editar e ver prévia</button><button class="btn sm" type="button" data-em-teste="' + esc(r.id) + '">Enviar teste para mim</button></div></article>'; }).join("") + '</div>';
  } else {
    const nomeR = id => (S.regras.find(r => r.id === id) || {}).nome || (id ? id : "Teste");
    const pill = s => ({enviado: '<span class="em-pill ok">enviado</span>', erro: '<span class="em-pill cr">erro</span>', pendente: '<span class="em-pill at">na fila</span>', enviando: '<span class="em-pill at">enviando</span>'})[s] || '<span class="em-pill">' + esc(s) + '</span>';
    h += S.hist.length ? '<table class="tbl em-hist"><thead><tr><th>Quando</th><th>E-mail</th><th>Para</th><th>Situação</th></tr></thead><tbody>' + S.hist.map(x => '<tr><td>' + quando(x.enviado_em || x.criado_em) + '</td><td><b>' + esc(x.assunto) + '</b><small>' + esc(nomeR(x.regra_id)) + '</small></td><td>' + esc(x.nome || "") + '<small>' + esc(x.para) + '</small></td><td>' + pill(x.status) + (x.erro ? '<small>' + esc(x.erro) + '</small>' : '') + '</td></tr>').join("") + '</tbody></table>'
      : '<p class="em">Nenhum e-mail gerado ainda. Ligue um e-mail ou mande um teste para começar.</p>';
  }
  box.innerHTML = h;
}

/* ---------- editor ---------- */
function dlg(){ let d = document.getElementById("em-dlg"); if(!d){ d = document.createElement("dialog"); d.id = "em-dlg"; d.className = "em-dlg"; document.body.appendChild(d); d.addEventListener("click", e => { if(e.target === d) d.close(); }); } return d; }
function paramsHtml(gid, p){
  const g = GAT[gid] || {params: []}; p = p || {};
  const has = k => g.params.includes(k);
  let h = '';
  if(has("hora") || has("apos_dias") || has("horas") || has("antecedencia")) h += '<div class="em-row">'
    + (has("apos_dias") ? '<label>Lembrar depois de (dias)<input type="number" min="1" max="30" name="p_apos_dias" value="' + esc(p.apos_dias || 2) + '"></label>' : '')
    + (has("hora") ? '<label>' + (gid === "mural_lembrete" ? 'Conferir às' : 'Enviar às') + '<input type="time" name="p_hora" value="' + esc(hora(p)) + '"></label>' : '')
    + (has("horas") ? '<label>Mensagens sem ler há mais de (horas)<input type="number" min="1" max="72" name="p_horas" value="' + esc(p.horas || 4) + '"></label>' : '')
    + (has("antecedencia") ? '<label>Incluir as que vencem nos próximos (dias)<input type="number" min="0" max="14" name="p_antecedencia" value="' + esc(p.antecedencia || 0) + '"></label>' : '') + '</div>';
  if(has("semana")){ const d = Array.isArray(p.semana) && p.semana.length ? p.semana.map(Number) : [1,2,3,4,5];
    h += '<div><small style="display:block;font-size:12.5px;font-weight:700;color:var(--texto-suave);margin-bottom:5px">Em quais dias</small><div class="em-dias">' + DIAS.map(([n, t]) => '<label><input type="checkbox" name="p_semana" value="' + n + '"' + (d.includes(n) ? ' checked' : '') + '>' + t + '</label>').join("") + '</div></div>'; }
  if(has("so_confirmacao")) h += '<label class="em-chk"><input type="checkbox" name="p_so_confirmacao"' + (p.so_confirmacao !== false ? ' checked' : '') + '>Só avisos que pedem confirmação de leitura</label>';
  if(has("enviar_vazio")) h += '<label class="em-chk"><input type="checkbox" name="p_enviar_vazio"' + (p.enviar_vazio ? ' checked' : '') + '>Mandar mesmo quando não houver nada (ex.: "nenhum erro hoje")</label>';
  return h;
}
function destHtml(gid, d){
  const g = GAT[gid] || {}; d = d || {};
  const chip = (nome, val, lista) => '<label><input type="checkbox" name="' + nome + '" value="' + esc(val) + '"' + ((d[lista] || []).includes(val) ? ' checked' : '') + '>';
  const setores = P.SETORES.map(s => chip("d_setores", s.id, "setores") + esc(s.nome) + '</label>').join("");
  const grupos = S.grupos.map(x => chip("d_grupos", x.id, "grupos") + esc(x.nome) + '</label>').join("");
  if(g.alvo === "lista") return '<small>Quem recebe: marque setores, grupos e pessoas. Cada pessoa recebe uma vez, mesmo se estiver em mais de um.</small>'
    + '<div><small><b>Setores</b></small><div class="em-chips">' + setores + '</div></div>'
    + '<div><small><b>Grupos de acesso</b></small><div class="em-chips">' + grupos + '</div></div>'
    + '<div><small><b>Pessoas</b></small><div class="em-chips">' + S.pessoas.map(x => chip("d_emails", x.email, "emails") + esc(x.nome || x.email) + '</label>').join("") + '</div></div>';
  return '<small><b>' + esc(g.para || "") + '.</b> Se quiser limitar, marque setores ou grupos: só quem for deles recebe. Sem nada marcado, vai para todos os envolvidos.</small>'
    + '<div><small><b>Setores</b></small><div class="em-chips">' + setores + '</div></div><div><small><b>Grupos de acesso</b></small><div class="em-chips">' + grupos + '</div></div>';
}
function editor(r){
  r = r ? JSON.parse(JSON.stringify(r)) : {id: "", nome: "", descricao: "", gatilho: "tarefas_dia", ativo: false, params: {hora: "08:00"}, dest: {}, assunto: "", corpo: "Olá, {{nome}}!\n\n", botao: "Abrir o CORA Wainer"};
  S.ed = r;
  const d = dlg(), g = GAT[r.gatilho] || {vars: []};
  d.innerHTML = '<button type="button" class="em-x" data-em-fechar aria-label="Fechar">×</button><div class="em-ed"><form class="em-form" id="em-form" autocomplete="off">'
    + '<h2>' + (r.id ? "Editar e-mail" : "Novo e-mail automático") + '</h2>'
    + '<label>Nome (só para vocês se organizarem)<input type="text" name="nome" value="' + esc(r.nome) + '" placeholder="Ex.: Lembrete de documentos pendentes"></label>'
    + '<label>Para que serve<input type="text" name="descricao" value="' + esc(r.descricao || "") + '"></label>'
    + '<div class="em-box"><b>' + P.icon("activity").replace("<svg", '<svg style="width:14px;height:14px;vertical-align:-2px;margin-right:4px"') + 'Gatilho: o que faz o e-mail sair</b>'
    + '<select name="gatilho">' + Object.entries(GAT).map(([k, x]) => '<option value="' + k + '"' + (k === r.gatilho ? ' selected' : '') + '>' + esc(x.nome) + '</option>').join("") + '</select>'
    + '<small id="em-gq">' + esc(g.quando || "") + '</small><div id="em-params">' + paramsHtml(r.gatilho, r.params) + '</div></div>'
    + '<div class="em-box"><b>' + P.icon("users").replace("<svg", '<svg style="width:14px;height:14px;vertical-align:-2px;margin-right:4px"') + 'Quem recebe</b><div id="em-dest">' + destHtml(r.gatilho, r.dest) + '</div></div>'
    + '<label>Assunto<input type="text" name="assunto" value="' + esc(r.assunto) + '"></label>'
    + '<label>Texto do e-mail<textarea name="corpo">' + esc(r.corpo) + '</textarea></label>'
    + '<div><small style="font-size:12px;color:var(--texto-suave)">Toque para inserir no texto (troca pelo dado de cada pessoa). Para negrito, escreva entre dois asteriscos: **assim**.</small><div class="em-vars" id="em-vars">' + varsHtml(r.gatilho) + '</div></div>'
    + '<label>Texto do botão (deixe vazio para não ter botão)<input type="text" name="botao" value="' + esc(r.botao || "") + '"></label>'
    + '<label class="em-chk"><input type="checkbox" name="ativo"' + (r.ativo ? ' checked' : '') + '>Ligado (começa a valer ao salvar; o que aconteceu antes não dispara)</label>'
    + '<div class="em-pe"><button class="btn primary" type="submit">Salvar</button><button class="btn" type="button" data-em-teste-ed>Enviar teste para mim</button><span style="flex:1"></span>' + (r.id ? '<button class="btn danger" type="button" data-em-excluir="' + esc(r.id) + '">Excluir</button>' : '') + '</div>'
    + '</form><div class="em-prev"><div class="em-ph"><b>Prévia</b><small id="em-pinfo">Montando…</small><button class="btn sm" type="button" data-em-prev>Atualizar</button></div><div class="em-meta" id="em-meta"></div><iframe id="em-if" title="Prévia do e-mail"></iframe></div></div>';
  if(!d.open) d.showModal();
  const f = document.getElementById("em-form");
  f.addEventListener("input", () => { clearTimeout(editor.t); editor.t = setTimeout(previa, 700); });
  f.addEventListener("focusin", e => { if(e.target.name === "corpo" || e.target.name === "assunto") S.foco = e.target; });
  f.gatilho.addEventListener("change", () => { const k = f.gatilho.value, x = GAT[k]; S.ed.gatilho = k;
    document.getElementById("em-params").innerHTML = paramsHtml(k, k === r.gatilho ? r.params : {hora: "08:00"});
    document.getElementById("em-dest").innerHTML = destHtml(k, k === r.gatilho ? r.dest : {});
    document.getElementById("em-vars").innerHTML = varsHtml(k); document.getElementById("em-gq").textContent = x.quando; previa(); });
  f.addEventListener("submit", async e => { e.preventDefault(); await salvar(); });
  previa();
}
const varsHtml = gid => ["nome"].concat((GAT[gid] || {vars: []}).vars.filter(v => v !== "nome")).map(v => '<button type="button" data-em-var="' + v + '" title="' + esc(VAR_DESC[v] || v) + '">{{' + v + '}}</button>').join("");
function lerForm(){
  const f = document.getElementById("em-form"); if(!f) return S.ed;
  const gid = f.gatilho.value, g = GAT[gid], p = {}, d = {};
  if(f.p_hora) p.hora = f.p_hora.value || "08:00";
  if(f.p_apos_dias) p.apos_dias = +f.p_apos_dias.value || 2;
  if(f.p_horas) p.horas = +f.p_horas.value || 4;
  if(f.p_antecedencia) p.antecedencia = +f.p_antecedencia.value || 0;
  if(f.p_so_confirmacao) p.so_confirmacao = f.p_so_confirmacao.checked;
  if(f.p_enviar_vazio) p.enviar_vazio = f.p_enviar_vazio.checked;
  const sem = [...f.querySelectorAll("[name=p_semana]:checked")].map(x => +x.value); if(f.querySelector("[name=p_semana]")) p.semana = sem.length ? sem : [1,2,3,4,5];
  ["setores","grupos","emails"].forEach(k => { const v = [...f.querySelectorAll("[name=d_" + k + "]:checked")].map(x => x.value); if(v.length) d[k] = v; });
  return Object.assign({}, S.ed, {nome: f.nome.value.trim(), descricao: f.descricao.value.trim(), gatilho: gid, params: p, dest: d, assunto: f.assunto.value, corpo: f.corpo.value, botao: f.botao.value.trim(), ativo: f.ativo.checked, _g: g});
}
async function previa(){
  const r = lerForm(), info = document.getElementById("em-pinfo"); if(!info) return;
  const ex = Object.assign({}, (GAT[r.gatilho] || {}).ex || {}); delete r._g;
  info.textContent = "Montando…";
  const {data, error} = await sb.rpc("email_previa", {p: r, p_exemplo: ex});
  if(!document.getElementById("em-if")) return;
  if(error){ info.textContent = "Erro: " + error.message; return; }
  const it = (data.itens || [])[0] || {}, g = GAT[r.gatilho] || {};
  info.textContent = data.exemplo ? "Agora não há nada que dispare este e-mail; a prévia usa dados de exemplo." : (g.alvo === "lista" ? "Com os dados de agora iria para " + data.total + " pessoa(s)." : "Com os dados de agora sairiam " + data.total + " e-mail(s), um por pessoa. Mostrando o 1º.");
  document.getElementById("em-meta").innerHTML = '<div><b>De:</b> ' + esc(REMETENTE) + '</div><div><b>Para:</b> ' + esc((it.nome && it.nome !== "Exemplo" ? it.nome + " · " : "") + (it.para || "")) + '</div><div><b>Assunto:</b> ' + esc(it.assunto || "") + '</div>';
  document.getElementById("em-if").srcdoc = it.html || "";
}
async function salvar(){
  const r = lerForm(); delete r._g;
  if(!r.nome || !r.assunto.trim() || !r.corpo.trim()){ toast("Preencha nome, assunto e texto."); return; }
  if((GAT[r.gatilho] || {}).alvo === "lista" && !Object.keys(r.dest).length){ toast("Escolha quem recebe."); return; }
  const {data, error} = await sb.rpc("email_salvar", {p: r}); if(error){ toast(error.message); return; }
  S.ed = data; toast(r.ativo ? "Salvo e ligado." : "Salvo (desligado)."); dlg().close(); await recarregar();
}
async function testar(r){
  const ex = Object.assign({}, (GAT[r.gatilho] || {}).ex || {}); r = Object.assign({}, r); delete r._g;
  const {data, error} = await sb.rpc("email_testar", {p: r, p_exemplo: ex}); if(error){ toast(error.message); return; }
  toast("Teste na fila: chega em " + data.para + " em até 15 minutos."); recarregar();
}
async function recarregar(){ await carregar(); pintar(); }

document.addEventListener("click", async e => {
  const t = e.target; if(!t.closest) return;
  if(!S.box || !(t.closest("#em-box") || t.closest("#em-dlg"))) return;
  const ab = t.closest("[data-em-aba]"); if(ab){ S.aba = ab.dataset.emAba; pintar(); return; }
  if(t.closest("[data-em-novo]")){ editor(null); return; }
  const ed = t.closest("[data-em-ed]"); if(ed){ editor(S.regras.find(r => r.id === ed.dataset.emEd)); return; }
  const tg = t.closest("[data-em-tg]"); if(tg){ const r = S.regras.find(x => x.id === tg.dataset.emTg); if(!r) return;
    if(!r.ativo && (GAT[r.gatilho] || {}).alvo === "lista" && !Object.keys(r.dest || {}).length){ toast("Escolha quem recebe antes de ligar."); editor(r); return; }
    tg.disabled = true; const {error} = await sb.rpc("email_salvar", {p: Object.assign({}, r, {ativo: !r.ativo})}); tg.disabled = false;
    if(error){ toast(error.message); return; } toast(!r.ativo ? "Ligado. Vale a partir de agora." : "Desligado."); recarregar(); return; }
  const te = t.closest("[data-em-teste]"); if(te){ const r = S.regras.find(x => x.id === te.dataset.emTeste); if(r){ te.disabled = true; await testar(r); te.disabled = false; } return; }
  if(t.closest("[data-em-teste-ed]")){ await testar(lerForm()); return; }
  if(t.closest("[data-em-prev]")){ previa(); return; }
  if(t.closest("[data-em-fechar]")){ dlg().close(); return; }
  const ex = t.closest("[data-em-excluir]"); if(ex){ if(!confirmar(ex)) return; const {error} = await sb.rpc("email_excluir", {p_id: ex.dataset.emExcluir}); if(error){ toast(error.message); return; } dlg().close(); toast("E-mail excluído."); recarregar(); return; }
  const v = t.closest("[data-em-var]"); if(v){ const alvo = S.foco && S.foco.isConnected ? S.foco : document.querySelector("#em-form [name=corpo]"); const ins = "{{" + v.dataset.emVar + "}}";
    const a = alvo.selectionStart ?? alvo.value.length, b = alvo.selectionEnd ?? a; alvo.value = alvo.value.slice(0, a) + ins + alvo.value.slice(b); alvo.focus(); alvo.setSelectionRange(a + ins.length, a + ins.length); alvo.dispatchEvent(new Event("input", {bubbles: true})); return; }
});
// exclusão em dois toques (sem caixa de confirmação do navegador)
function confirmar(b){ if(b.dataset.ok === "1") return true; b.dataset.ok = "1"; const t0 = b.textContent; b.textContent = "Toque de novo para excluir"; setTimeout(() => { if(b.isConnected){ b.dataset.ok = ""; b.textContent = t0; } }, 3500); return false; }

window.EmailsAuto = {montar: async el => { css(); S.box = el; el.id = "em-box"; if(S.regras.length){ S.carregando = false; pintar(); } else { S.carregando = true; pintar(); } await carregar(); S.carregando = false; pintar(); }};
})();
