/* ---------- Estender o prazo de acesso de uma matrícula ----------
   Botão "Estender acesso" no cartão da matrícula e no detalhe. Muda matriculas.DataFimAcesso, registra em
   cora_acesso_extensoes (linha do tempo) e pede ao Moodle a nova data de fim nos cursos escolhidos
   (RPC cora_estender_acesso → moodle_pedidos 'estender_acesso' → fluxo n8n DVlCSu99lKiVCVZu → plugin local_wainercohort ≥ 1.1.0).
   Permissão: educacional.acesso_estender (ou educacional.alunos_editar). */
const acPode = () => !!EU && (P.tem(EU.permissoes, "educacional.acesso_estender") || P.tem(EU.permissoes, "educacional.alunos_editar"));
const AC_MOTIVOS = ["Pedido do aluno", "Atraso da turma ou do curso", "Saúde ou motivo pessoal", "Negociação financeira", "Cortesia", "Correção de prazo", "Outro"];
const AC_ST = {pendente: ["Enviando ao Moodle", "c"], feito: ["Atualizado no Moodle", "v"], erro: ["Erro no Moodle", "r"], sem_moodle: ["Aluno sem usuário no Moodle", "a"], nao_pedido: ["Só no Cora (Moodle não alterado)", ""]};
const acBotao = m => acPode() && idMat(m) ? '<button type="button" class="btn" data-ac-estender="' + esc(idMat(m)) + '">' + P.icon("cal") + 'Estender acesso</button>' : '';
const acIso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
function acSoma(base, meses){ const d = new Date(base.getTime()); d.setMonth(d.getMonth() + meses); return acIso(d); }

function acForm(idm){
  const A = ALU.dados; if(!A) return;
  const m = A.mats.find(x => idMat(x) === idm); if(!m) return;
  const fim = dt(m.DataFimAcesso), base = fim && fim > hoje ? fim : hoje;
  const M = A.moodle, g = typeof mdlDaMat === "function" && M ? mdlDaMat(A, idm) : {desta: [], removidos: [], faltando: []};
  const temUser = typeof mdlTem === "function" && mdlTem(M);
  const cursos = g.desta.concat(g.removidos), falt = g.faltando || [];
  const ck = (c, on, extra) => '<label class="ac-c"><input type="checkbox" name="ac-curso" value="' + c.id + '"' + (on ? ' checked' : '') + '><span><b>' + esc(c.nome) + '</b><small>' + extra + '</small></span></label>';
  const sit = c => c.situacao === "removida" ? "removido do curso" : c.situacao === "suspensa" ? "suspenso ou expirado" : "acesso ativo";
  $("dlg").innerHTML = '<form class="dlg ac-dlg" id="ac-form"><h2>Estender acesso</h2>'
    + '<p class="hint"><b>' + esc(cursoNome(m.IDCurso)) + '</b>' + (m.IDTurma ? ' · ' + esc(turmaNome(m.IDTurma)) : '') + ' · ' + esc(A.a.NomeCompleto || "") + '</p>'
    + '<div class="ac-atual"><span>Acesso hoje vai até</span><b>' + (m.DataFimAcesso ? esc(fds(m.DataFimAcesso)) : 'sem data') + '</b>' + (fim && fim < hoje ? '<span class="pill r">já terminou</span>' : '') + '</div>'
    + '<label>Novo fim do acesso<input type="date" id="ac-data" required min="' + acIso(hoje) + '" value="' + acSoma(base, 3) + '"></label>'
    + '<div class="ac-rap">' + [[1, "+1 mês"], [3, "+3 meses"], [6, "+6 meses"], [12, "+1 ano"]].map(([n, t]) => '<button type="button" class="chip" data-ac-mais="' + n + '" data-ac-base="' + acIso(base) + '">' + t + '</button>').join("") + '</div>'
    + '<label>Motivo<select id="ac-motivo" required><option value="">Escolha…</option>' + AC_MOTIVOS.map(x => '<option>' + x + '</option>').join("") + '</select></label>'
    + '<label>Observação<textarea id="ac-obs" rows="2" placeholder="O que foi combinado, quem pediu, número do chamado…"></textarea></label>'
    + '<fieldset class="ac-mdl"><legend>Moodle</legend>'
    + (!temUser ? '<p class="hint">Não achei o aluno no Moodle: só o prazo no Cora Wainer será alterado.</p>'
      : (cursos.length || falt.length ? '<p class="hint">A nova data também vira o fim do acesso nestes cursos do Moodle. Desmarque os que não devem mudar.</p>'
        + cursos.map(c => ck(c, true, sit(c))).join("") + falt.map(f => ck(f, false, "o aluno não está inscrito")).join("")
        + '<label class="ac-c ac-man"><input type="checkbox" id="ac-manual"' + (falt.length ? '' : '') + '><span><b>Inscrever se não estiver no curso</b><small>usa a inscrição manual do Moodle, com a mesma data de fim</small></span></label>'
        : '<p class="hint">Nenhum curso do Moodle está ligado a esta matrícula no mapeamento das integrações: só o prazo no Cora Wainer será alterado.</p>'))
    + '</fieldset>'
    + '<p class="ac-erro" id="ac-erro" hidden></p>'
    + '<div class="pd-acoes"><button type="button" class="btn" data-fechar="1">Cancelar</button><button type="submit" class="btn primary">Estender acesso</button></div></form>';
  if(!$("dlg").open) $("dlg").showModal();
  $("ac-form").onsubmit = async ev => {
    ev.preventDefault();
    const data = $("ac-data").value, mot = $("ac-motivo").value, obs = $("ac-obs").value.trim(), err = $("ac-erro");
    const cs = [...document.querySelectorAll('input[name="ac-curso"]:checked')].map(i => +i.value);
    if(!data || !mot){ err.hidden = false; err.textContent = "Informe a nova data e o motivo."; return; }
    if(mot === "Outro" && !obs){ err.hidden = false; err.textContent = "Conte na observação qual é o motivo."; return; }
    const b = ev.submitter || $("ac-form").querySelector('[type=submit]'); b.disabled = true; b.textContent = "Salvando…";
    const {error} = await sb.rpc("cora_estender_acesso", {p_mat: idm, p_fim: data, p_motivo: mot + (obs ? " · " + obs : ""), p_cursos: cs, p_incluir_manual: !!($("ac-manual") && $("ac-manual").checked)});
    if(error){ b.disabled = false; b.textContent = "Estender acesso"; err.hidden = false; err.textContent = error.message; return; }
    $("dlg").close();
    if(typeof movToast === "function") movToast(cs.length && temUser ? "Prazo estendido. O Moodle é atualizado em até 1 minuto." : "Prazo estendido no Cora Wainer.");
    ALU.dados = null; render(true);
  };
}
/* extensões na ficha: lista com a situação no Moodle */
function acLista(A, idm){
  const l = (A.ext || []).filter(x => !idm || x.id_matricula === idm); if(!l.length) return '';
  return '<div class="ac-lista">' + l.map(x => { const s = AC_ST[x.moodle_status] || [x.moodle_status, ""];
    return '<div class="ac-i"><div><b>' + (x.fim_antes ? esc(fds(x.fim_antes)) + ' → ' : 'até ') + esc(fds(x.fim_novo)) + '</b>' + (idm ? '' : ' <small>' + esc(cursoNome(x.id_curso)) + '</small>')
      + '<small>' + esc(x.motivo || "") + ' · por ' + esc(String(x.criado_por || "").split("@")[0]) + ' em ' + new Date(x.criado_em).toLocaleDateString("pt-BR") + '</small>'
      + (x.moodle_erro ? '<small class="mau-t">' + esc(x.moodle_erro) + '</small>' : '') + (x.moodle_resultado && (x.moodle_resultado.cursos || []).some(c => /fora_da_coorte/.test(c.avisos || "")) ? '<small class="mau-t">O aluno não está mais na coorte: o Moodle pode voltar a suspender o acesso. Inclua-o na coorte.</small>' : '') + '</div>'
      + '<span class="pill ' + s[1] + '">' + esc(s[0]) + '</span>' + (x.moodle_status === "erro" && acPode() ? '<button type="button" class="lk" data-ac-reenviar="' + x.id + '">Tentar de novo no Moodle</button>' : '') + '</div>'; }).join("") + '</div>';
}
document.addEventListener("click", async e => {
  const b = e.target.closest("[data-ac-estender]"); if(b){ e.preventDefault(); acForm(b.dataset.acEstender); return; }
  const mais = e.target.closest("[data-ac-mais]"); if(mais){ const [a, mm, d] = mais.dataset.acBase.split("-").map(Number); $("ac-data").value = acSoma(new Date(a, mm - 1, d), +mais.dataset.acMais); return; }
  const r = e.target.closest("[data-ac-reenviar]"); if(r){ r.disabled = true; const {error} = await sb.rpc("cora_estender_acesso_reenviar", {p_id: +r.dataset.acReenviar});
    if(error){ alert(error.message); r.disabled = false; return; } if(typeof movToast === "function") movToast("Enviado de novo ao Moodle."); ALU.dados = null; render(true); }
});
