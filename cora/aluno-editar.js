/* ---------- Editar aluno, aluno novo e matrícula (desde a migração de 21/12/2026) ----------
   Permissão educacional.alunos_editar; o banco confere de novo (RLS) e só aceita depois da virada (cora_dono = 'cora').
   Aluno novo: confere duplicados (CPF, e-mail, telefone) pela RPC cora_alunos_parecidos antes de gravar.
   IDs (AS…/MT…), "Ativa" e a data de entrada de hoje vêm do gatilho cora_a_valores quando ficam em branco. */
const AED = {parecidos: null, aluno: null, alvo: null}; // alvo: elemento da página (área Novos); sem alvo, abre na janela
const aedPode = () => !!EU && P.tem(EU.permissoes, "educacional.alunos_editar");
const aedSo = s => String(s || "").replace(/\D/g, "");
function aedCpfValido(c){
  c = aedSo(c); if(c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  for(let n = 9; n < 11; n++){ let s = 0; for(let i = 0; i < n; i++) s += +c[i] * (n + 1 - i); if((s * 10 % 11) % 10 !== +c[n]) return false; }
  return true;
}
const aedCpfFmt = c => (c = aedSo(c)).length === 11 ? c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4") : c;
const aedIso = v => { const d = dataBR(v); return d ? iso(d) : ""; };
const AED_SEXO = [["F", "Feminino"], ["M", "Masculino"], ["Não-binário", "Não-binário"]];
const AED_EC = ["Solteiro(a)", "Casado(a)", "União estável", "Divorciado(a)", "Viúvo(a)", "Outros"];
const AED_UF = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
const AED_TIPO = ["Individual", "Combo", "Combo especial"];

function aedOpt(lista, v){
  const l = lista.map(o => Array.isArray(o) ? o : [o, o]); if(v && !l.some(o => o[0] === v)) l.unshift([v, v]);
  return '<option value="">—</option>' + l.map(([k, n]) => '<option value="' + esc(k) + '"' + (k === (v || "") ? " selected" : "") + '>' + esc(n) + '</option>').join("");
}
function aedCampo(k, rot, v, o){
  o = o || {}; v = v == null ? "" : String(v);
  const req = o.req ? " required" : "", extra = (o.attrs || "") + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : "");
  let inp;
  if(o.sel) inp = '<select name="' + k + '"' + req + extra + '>' + aedOpt(o.sel, v) + '</select>';
  else if(o.data) inp = '<input type="date" name="' + k + '" value="' + esc(aedIso(v)) + '"' + req + extra + '>';
  else if(o.area) inp = '<textarea name="' + k + '" rows="3"' + extra + '>' + esc(v) + '</textarea>';
  else inp = '<input name="' + k + '" value="' + esc(v) + '"' + (o.tipo ? ' type="' + o.tipo + '"' : '') + req + extra + '>';
  return '<label' + (o.larga ? ' class="cad-larga"' : '') + '><span class="aed-rot">' + esc(rot) + (o.req ? ' <span class="aed-obr" aria-hidden="true">*</span>' : '') + '</span>' + inp + (o.dica ? '<small class="hint">' + o.dica + '</small>' : '') + '</label>';
}
function aedAbrir(html){ if(AED.alvo){ AED.alvo.innerHTML = html; return; } $("dlg").innerHTML = html; if(!$("dlg").open) $("dlg").showModal(); }
const aedCab = (titulo, sub) => '<div class="pd-cab"><div><h2>' + esc(titulo) + '</h2>' + (sub ? '<p class="hint" style="margin:0">' + sub + '</p>' : '') + '</div><button class="pd-x" type="button" data-fechar="1" aria-label="Fechar">×</button></div>';

/* ---------- Aluno ---------- */
function alunoForm(a){
  if(!aedPode()) return;
  const novo = !a; a = a || {"País": "Brasil"}; AED.aluno = a; AED.parecidos = null;
  const intl = /^(sim|s|true|1)$/i.test(String(a.AlunoInternacional || "").trim());
  const sec = (t, h) => '<fieldset class="aed-sec"><legend>' + esc(t) + '</legend><div class="pd-g2">' + h + '</div></fieldset>';
  aedAbrir('<div class="dlg pd-ficha aed">' + aedCab(novo ? "Novo aluno" : "Editar dados de " + (a.NomeCompleto || "aluno"), novo ? "O código do aluno é gerado ao salvar." : "Código " + esc(a.IDAluno))
    + '<form class="pd-form" id="aed-aluno" data-id="' + esc(novo ? "" : a.IDAluno) + '" novalidate>'
    + sec("Identificação",
        aedCampo("NomeCompleto", "Nome completo", a.NomeCompleto, {req: 1, larga: 1, attrs: ' autocomplete="off"'})
      + '<label class="chk cad-larga"><input type="checkbox" name="AlunoInternacional"' + (intl ? " checked" : "") + '> Aluno internacional (CPF e CEP não obrigatórios)</label>'
      + aedCampo("CPF", "CPF", aedCpfFmt(a.CPF), {req: !intl, ph: "000.000.000-00", attrs: ' inputmode="numeric" data-aed-cpf="1"', dica: "É por ele que as vendas (Pipedrive/Hotmart) e o financeiro acham o aluno: sem CPF, a venda pode criar outro cadastro."})
      + (novo ? '' : aedCampo("CPFsAlternativos", "Outros CPFs desta pessoa", a.CPFsAlternativos, {ph: "separe por ponto e vírgula", dica: "Uma compra com um destes CPFs entra neste cadastro. Deixe em branco se não houver."}))
      + aedCampo("RG", "RG", a.RG)
      + aedCampo("DataNasc", "Nascimento", a.DataNasc, {data: 1})
      + aedCampo("Sexo", "Sexo", a.Sexo, {sel: AED_SEXO})
      + aedCampo("EstCivil", "Estado civil", a.EstCivil, {sel: AED_EC}))
    + sec("Contato",
        aedCampo("Email", "E-mail", a.Email, {req: 1, tipo: "email", larga: 1, dica: "Recebe os e-mails do educacional (boas-vindas, documentos, certificado) e costuma ser o login do Moodle."})
      + (novo ? '' : aedCampo("EmailsAlternativos", "E-mails alternativos", a.EmailsAlternativos, {larga: 1, ph: "outro@email.com; mais@email.com", dica: "Outros e-mails da pessoa, separados por ponto e vírgula. Quando o e-mail principal ou o do Moodle mudam, o anterior fica aqui sozinho. As conferências de duplicados leem todos."}))
      + aedCampo("DDD Telefone", "DDD", a["DDD Telefone"], {ph: "51", attrs: ' inputmode="numeric" maxlength="4"'})
      + aedCampo("Telefone", "Telefone (WhatsApp)", a.Telefone, {ph: "99999-9999", dica: intl ? "Internacional: número completo com o código do país." : "WhatsApp usado pelo bot e pelo Relacionamento com o Cliente."})
      + aedCampo("DDD Telefone 2", "DDD 2", a["DDD Telefone 2"], {attrs: ' inputmode="numeric" maxlength="4"'})
      + aedCampo("Telefone 2", "Telefone 2", a["Telefone 2"]))
    + sec("Endereço",
        aedCampo("CEP", "CEP", a.CEP, {ph: "00000-000", attrs: ' inputmode="numeric"'})
      + aedCampo("Endereço", "Rua / avenida", a["Endereço"], {larga: 1})
      + aedCampo("Número", "Número", a["Número"])
      + aedCampo("Complemento", "Complemento", a.Complemento)
      + aedCampo("Bairro", "Bairro", a.Bairro)
      + aedCampo("Cidade", "Cidade", a.Cidade)
      + aedCampo("Estado", "Estado", a.Estado, {sel: AED_UF})
      + aedCampo("País", "País", a["País"]))
    + sec("Responsável financeiro",
        '<p class="hint cad-larga">Preencha só quando outra pessoa paga o curso (mãe, pai, cônjuge, empresa). Em branco, o responsável é o próprio aluno. No Sophia é o "Responsável financeiro" dos títulos.</p>'
      + aedCampo("RespFinNome", "Nome do responsável", a.RespFinNome, {larga: 1, attrs: ' autocomplete="off"'})
      + aedCampo("RespFinParentesco", "Relação com o aluno", a.RespFinParentesco, {ph: "Mãe, pai, cônjuge, empresa…"})
      + aedCampo("RespFinCPF", "CPF (ou CNPJ)", a.RespFinCPF, {attrs: ' inputmode="numeric"'})
      + aedCampo("RespFinEmail", "E-mail do responsável", a.RespFinEmail, {tipo: "email"})
      + aedCampo("RespFinTelefone", "Telefone do responsável", a.RespFinTelefone, {ph: "(51) 99999-9999"}))
    + sec("Moodle",
        aedCampo("EmailMoodle", "E-mail no Moodle", a.EmailMoodle, {tipo: "email"})
      + aedCampo("UsuarioMoodle", "Usuário no Moodle", a.UsuarioMoodle)
      + aedCampo("IDMoodleUsuario", "ID do usuário no Moodle", a.IDMoodleUsuario, {attrs: ' inputmode="numeric"', dica: "Preenchido sozinho pela integração do Moodle; altere só se tiver certeza."}))
    + '<div id="aed-dup" class="aed-dup" hidden></div><p id="aed-erro" class="aed-erro" role="alert" hidden></p>'
    + '<div class="pd-acoes"><button class="btn" type="button" data-fechar="1">Cancelar</button><button class="btn primary" type="submit">' + (novo ? "Cadastrar aluno" : "Salvar") + '</button></div></form></div>');
  const f = $("aed-aluno"); if(f && novo) f.NomeCompleto.focus({preventScroll: !!AED.alvo});
}
function aedErro(msg, f){ const e = $("aed-erro"); if(e){ e.textContent = msg; e.hidden = !msg; } if(f) f.focus(); }

async function alunoSalvar(f){
  const novo = !f.dataset.id, bt = f.querySelector('[type="submit"]'), dados = {};
  for(const el of f.elements){ if(!el.name) continue; dados[el.name] = el.type === "checkbox" ? (el.checked ? "Sim" : null) : (String(el.value || "").trim() || null); }
  const intl = dados.AlunoInternacional === "Sim";
  if(!dados.NomeCompleto || dados.NomeCompleto.split(/\s+/).length < 2) return aedErro("Informe o nome completo (nome e sobrenome).", f.NomeCompleto);
  dados.NomeCompleto = dados.NomeCompleto.replace(/\s+/g, " ");
  if(dados.CPF){ if(!intl && !aedCpfValido(dados.CPF)) return aedErro("CPF inválido. Confira os números.", f.CPF); if(!intl) dados.CPF = aedCpfFmt(dados.CPF); }
  else if(!intl) return aedErro("Informe o CPF (ou marque Aluno internacional).", f.CPF);
  if(dados.CPFsAlternativos){ const l = dados.CPFsAlternativos.split(/[;,]+/).map(aedSo).filter(Boolean), ruim = l.find(c => !aedCpfValido(c)); if(ruim) return aedErro("Outro CPF inválido: " + ruim, f.CPFsAlternativos); dados.CPFsAlternativos = [...new Set(l)].filter(c => c !== aedSo(dados.CPF)).join("; ") || null; }
  if(!dados.Email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(dados.Email)) return aedErro("Informe um e-mail válido.", f.Email);
  dados.Email = dados.Email.toLowerCase(); if(dados.EmailMoodle) dados.EmailMoodle = dados.EmailMoodle.toLowerCase();
  if(dados.EmailsAlternativos){ const l = dados.EmailsAlternativos.toLowerCase().split(/[;,\s]+/).filter(Boolean); const ruim = l.find(e => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
    if(ruim) return aedErro("E-mail alternativo inválido: " + ruim, f.EmailsAlternativos); dados.EmailsAlternativos = [...new Set(l)].join("; "); }
  if(dados.RespFinEmail){ dados.RespFinEmail = dados.RespFinEmail.toLowerCase(); if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(dados.RespFinEmail)) return aedErro("E-mail do responsável financeiro inválido.", f.RespFinEmail); }
  if(dados.RespFinCPF){ const c = aedSo(dados.RespFinCPF); if(c.length === 11){ if(!aedCpfValido(c)) return aedErro("CPF do responsável financeiro inválido.", f.RespFinCPF); dados.RespFinCPF = aedCpfFmt(c); } else if(c.length !== 14) return aedErro("Informe o CPF (11 números) ou o CNPJ (14 números) do responsável.", f.RespFinCPF); }
  if(!dados.RespFinNome && (dados.RespFinCPF || dados.RespFinEmail || dados.RespFinTelefone || dados.RespFinParentesco)) return aedErro("Informe o nome do responsável financeiro.", f.RespFinNome);
  if(dados["DDD Telefone"]) dados["DDD Telefone"] = aedSo(dados["DDD Telefone"]);
  if(dados["DDD Telefone 2"]) dados["DDD Telefone 2"] = aedSo(dados["DDD Telefone 2"]);
  if(!intl && dados.CEP){ const c = aedSo(dados.CEP); if(c.length === 8) dados.CEP = c.slice(0, 5) + "-" + c.slice(5); }
  aedErro("");
  // duplicados: mesmo CPF, e-mail ou telefone em outro aluno
  const conf = f.querySelector('[name="__outro"]');
  if(!(conf && conf.checked)){
    const {data: par, error} = await sb.rpc("cora_alunos_parecidos", {p_cpf: dados.CPF || "", p_email: dados.Email || "", p_tel: (dados["DDD Telefone"] || "") + (dados.Telefone || ""), p_ignorar: novo ? null : f.dataset.id});
    if(error) return aedErro("Não consegui conferir duplicados: " + error.message);
    if(par && par.length){
      const forte = par.some(p => /CPF/.test(p.motivo || ""));
      const box = $("aed-dup"); box.hidden = false;
      box.innerHTML = '<b>' + (novo ? "Já existe aluno parecido no CORA" : "Outro aluno tem os mesmos dados") + '</b><ul>' + par.map(p => '<li><a href="#aluno/' + encodeURIComponent(p.IDAluno) + '" data-fechar="1">' + esc(p.NomeCompleto || p.IDAluno) + '</a> <span class="hint">' + esc([p.CPF ? "CPF " + p.CPF : "", p.Email, p.telefone].filter(Boolean).join(" · ")) + '</span> <span class="pill a">' + esc(p.motivo) + '</span></li>').join("") + '</ul>'
        + (forte && novo ? '<p>Com o mesmo CPF, abra o cadastro existente em vez de criar outro.</p>' : '<label class="chk"><input type="checkbox" name="__outro"> Conferi: é outra pessoa, ' + (novo ? "cadastrar mesmo assim" : "salvar mesmo assim") + '</label>');
      box.scrollIntoView({block: "nearest"});
      return;
    }
  }
  delete dados.__outro;
  bt.disabled = true; bt.textContent = "Salvando…";
  const r = novo ? await sb.from("alunos").insert(dados).select("IDAluno").single() : await sb.from("alunos").update(dados).eq("IDAluno", f.dataset.id).select("IDAluno").single();
  if(r.error){ bt.disabled = false; bt.textContent = novo ? "Cadastrar aluno" : "Salvar"; return aedErro("Não consegui salvar: " + aedMsg(r.error)); }
  $("dlg").close(); NOMES[r.data.IDAluno] = dados.NomeCompleto;
  if(typeof ALU !== "undefined"){ ALU.dados = null; ALU.id = null; }
  if(novo){ location.hash = "aluno/" + encodeURIComponent(r.data.IDAluno); } else render(true);
}
function aedMsg(e){
  const m = String((e && e.message) || e);
  if(/row-level security|permission denied/i.test(m)) return "sem permissão para editar alunos e matrículas (ou a tabela ainda pertence à planilha).";
  if(/duplicate key/i.test(m)) return "já existe um registro com esse código.";
  return m;
}

/* ---------- Matrícula ---------- */
async function matriculaForm(idAluno, m){
  if(!aedPode()) return;
  await Promise.all([tabela("cursos"), tabela("turmas")]);
  const novo = !m; m = m || {StatusMatricula: "Ativa", DataEntrada: iso(new Date())};
  const cursos = (D.cursos || []).filter(c => novo ? !/cancel|hist/i.test(c.Situacao || "") : true).slice().sort((a, b) => String(a.NomeCurso || "").localeCompare(String(b.NomeCurso || ""), "pt-BR"));
  const nome = (typeof ALU !== "undefined" && ALU.dados && ALU.dados.a && ALU.dados.a.NomeCompleto) || nomeAluno(idAluno);
  aedAbrir('<div class="dlg pd-ficha aed">' + aedCab(novo ? "Nova matrícula" : "Editar matrícula", esc(nome) + (novo ? "" : " · " + esc(m["IDMatrícula"])))
    + '<form class="pd-form" id="aed-mat" data-aed-aluno="' + esc(idAluno) + '" data-id="' + esc(novo ? "" : m["IDMatrícula"]) + '" novalidate><div class="pd-g2">'
    + '<label class="cad-larga"><span class="aed-rot">Curso <span class="aed-obr" aria-hidden="true">*</span></span><select name="IDCurso" required data-aed-curso="1"' + (novo ? "" : " disabled") + '><option value="">Escolha o curso</option>' + cursos.map(c => '<option value="' + esc(c.IDCurso) + '"' + (c.IDCurso === m.IDCurso ? " selected" : "") + '>' + esc(c.NomeCurso || c.IDCurso) + '</option>').join("") + '</select>' + (novo ? "" : '<small class="hint">Para trocar de curso, use a transferência (movimentação).</small>') + '</label>'
    + '<label class="cad-larga"><span class="aed-rot">Turma <span class="aed-obr" id="aed-turma-obr" aria-hidden="true" hidden>*</span></span><select name="IDTurma" id="aed-turma">' + aedTurmas(m.IDCurso, m.IDTurma) + '</select><small class="hint" id="aed-turma-dica"></small></label>'
    + (novo ? aedCampo("StatusMatricula", "Situação", m.StatusMatricula, {sel: ["Ativa", "Concluída"]}) : '<label>Situação<input value="' + esc(m.StatusMatricula || "") + '" disabled><small class="hint">Muda pelas movimentações (cancelar, trancar, transferir).</small></label>')
    + aedCampo("TipoAcesso", "Tipo de acesso", m.TipoAcesso, {sel: AED_TIPO, dica: "Em branco nos cursos de Extensão vira Individual."})
    + aedCampo("DataEntrada", "Entrada", m.DataEntrada, {data: 1, req: 1})
    + aedCampo("DataFimAcesso", "Fim do acesso", m.DataFimAcesso, {data: 1, dica: '<span id="aed-fim-dica"></span>'})
    + aedCampo("Observacoes", "Observações", m.Observacoes, {area: 1, larga: 1, dica: /^INTEGRACAO_CORA/.test(m.Observacoes || "") ? "Registro técnico da integração: mantenha o texto que começa com INTEGRACAO_CORA." : ""})
    + '</div>' + (novo ? aedFinHtml() : '') + '<p id="aed-erro" class="aed-erro" role="alert" hidden></p>'
    + '<div class="pd-acoes"><button class="btn" type="button" data-fechar="1">Cancelar</button><button class="btn primary" type="submit">' + (novo ? "Criar matrícula e contrato" : "Salvar") + '</button></div></form></div>');
  aedCursoMudou(novo);
}
/* ---------- financeiro: toda matrícula nova nasce com o contrato (contratos_financeiros, CTR-<matrícula>) ---------- */
const AED_FORMAS = ["Boleto ou Pix (Omie.CASH)", "Cartão recorrente (Asaas)", "Cartão parcelado (Asaas)", "Pix à vista", "Hotmart", "Pagar.me", "Outra"];
function aedFinHtml(){
  const hoje = iso(new Date()), d = new Date(); d.setDate(d.getDate() + 7);
  return '<fieldset class="aed-fin"><legend>Financeiro · contrato</legend><p class="hint">O contrato financeiro é criado junto com a matrícula e aparece em Financeiro › Contratos.</p>'
    + '<div class="aed-fin-tipo" role="radiogroup" aria-label="Tipo de venda"><label class="chk"><input type="radio" name="fin_tipo" value="paga" checked> Venda paga</label><label class="chk"><input type="radio" name="fin_tipo" value="cortesia"> Cortesia (sem cobrança)</label></div>'
    + '<div class="pd-g2" id="aed-fin-pago">'
    + '<label><span class="aed-rot">Valor total (R$) <span class="aed-obr" aria-hidden="true">*</span></span><input name="fin_valor" inputmode="decimal" placeholder="ex.: 850,00"></label>'
    + '<label><span class="aed-rot">Taxa de matrícula (R$)</span><input name="fin_taxa" inputmode="decimal" placeholder="0,00"><small class="hint">Faz parte do valor total.</small></label>'
    + '<label><span class="aed-rot">Parcelas <span class="aed-obr" aria-hidden="true">*</span></span><input name="fin_parcelas" type="number" min="1" max="60" value="1"><small class="hint" id="aed-fin-parcela"></small></label>'
    + '<label><span class="aed-rot">Forma de pagamento <span class="aed-obr" aria-hidden="true">*</span></span><select name="fin_forma"><option value="">Escolha</option>' + AED_FORMAS.map(x => '<option>' + esc(x) + '</option>').join("") + '</select></label>'
    + '<label><span class="aed-rot">1º vencimento <span class="aed-obr" aria-hidden="true">*</span></span><input type="date" name="fin_vencimento" value="' + iso(d) + '"></label>'
    + '<label><span class="aed-rot">Data da venda</span><input type="date" name="fin_data_venda" value="' + hoje + '"></label>'
    + '<label><span class="aed-rot">Negócio no Pipedrive (nº)</span><input name="fin_pipedrive" inputmode="numeric" placeholder="opcional"></label>'
    + '<label><span class="aed-rot">Consultora</span><input name="fin_consultor" placeholder="opcional"></label>'
    + '</div><label class="cad-larga"><span class="aed-rot">Observação do contrato</span><textarea name="fin_obs" rows="2" placeholder="Desconto, condição especial, combinado com o aluno…"></textarea></label></fieldset>';
}
const aedNum = v => { v = String(v || "").trim().replace(/\s|R\$/g, ""); if(!v) return null; if(/,/.test(v)) v = v.replace(/\./g, "").replace(",", "."); const n = Number(v); return isFinite(n) ? n : NaN; };
const aedReais = n => n.toLocaleString("pt-BR", {minimumFractionDigits: 2, maximumFractionDigits: 2});
function aedFinMudou(){
  const f = $("aed-mat"); if(!f || !f.fin_tipo) return;
  const paga = f.querySelector('[name=fin_tipo]:checked').value === "paga";
  $("aed-fin-pago").hidden = !paga;
  const t = aedNum(f.fin_valor.value) || 0, x = aedNum(f.fin_taxa.value) || 0, q = Math.max(parseInt(f.fin_parcelas.value, 10) || 1, 1), d = $("aed-fin-parcela");
  if(d) d.textContent = t > 0 ? q + "x de R$ " + aedReais(Math.round((t - x) / q * 100) / 100) + (x > 0 ? " + taxa de R$ " + aedReais(x) : "") : "";
}
function aedFinColetar(f){
  const tipo = f.querySelector('[name=fin_tipo]:checked').value;
  if(tipo === "cortesia") return {tipo, obs: f.fin_obs.value.trim(), data_venda: f.fin_data_venda.value};
  const valor = aedNum(f.fin_valor.value), taxa = aedNum(f.fin_taxa.value) || 0, parcelas = parseInt(f.fin_parcelas.value, 10);
  if(!(valor > 0)) return aedErro("Informe o valor total da venda (ou marque Cortesia).", f.fin_valor), null;
  if(isNaN(taxa) || taxa < 0 || taxa > valor) return aedErro("A taxa de matrícula precisa estar entre zero e o valor total.", f.fin_taxa), null;
  if(!(parcelas >= 1)) return aedErro("Informe o número de parcelas.", f.fin_parcelas), null;
  if(!f.fin_forma.value) return aedErro("Escolha a forma de pagamento.", f.fin_forma), null;
  if(!f.fin_vencimento.value) return aedErro("Informe o vencimento da 1ª parcela.", f.fin_vencimento), null;
  return {tipo, valor, taxa, parcelas, forma: f.fin_forma.value, vencimento: f.fin_vencimento.value, data_venda: f.fin_data_venda.value,
    pipedrive: f.fin_pipedrive.value.trim(), consultor: f.fin_consultor.value.trim(), obs: f.fin_obs.value.trim()};
}
function aedTurmas(idCurso, v){
  const ts = (D.turmas || []).filter(t => t.IDCurso === idCurso && (!/cancel/i.test(t.SituacaoTurma || "") || t.IDTurma === v))
    .sort((a, b) => (emAndamento(b) - emAndamento(a)) || String(b.IDTurma).localeCompare(String(a.IDTurma), "pt-BR"));
  return '<option value="">' + (idCurso ? (ts.length ? "Sem turma" : "Este curso não tem turmas") : "Escolha o curso primeiro") + '</option>' + ts.map(t => '<option value="' + esc(t.IDTurma) + '"' + (t.IDTurma === v ? " selected" : "") + '>' + esc((t.NomeExibicao || t.NomeTurma || t.IDTurma) + (emAndamento(t) ? " · em andamento" : t.SituacaoTurma ? " · " + t.SituacaoTurma.toLowerCase() : "")) + '</option>').join("");
}
function aedCursoMudou(novo){
  const f = $("aed-mat"); if(!f) return;
  const c = (D.cursos || []).find(x => x.IDCurso === f.IDCurso.value) || {};
  const porTurma = /turma/i.test(c.ModeloAcesso || "");
  $("aed-turma-obr").hidden = !porTurma; f.IDTurma.required = porTurma;
  $("aed-turma-dica").textContent = c.IDCurso ? (porTurma ? "Curso por turma: escolha a turma." : "Curso de acesso " + String(c.ModeloAcesso || "individual").toLowerCase() + ": turma opcional.") : "";
  const dias = parseInt(c.TempoAcesso, 10), dica = $("aed-fim-dica");
  // turma com data de início: o prazo conta do início da turma; sem início (turma única) ou sem turma, conta da entrada
  const tu = (D.turmas || []).find(x => x.IDTurma === f.IDTurma.value) || {}, ini = String(tu.DataInicio || "").slice(0, 10), deTurma = /^\d{4}-\d{2}-\d{2}$/.test(ini);
  if(dica) dica.textContent = dias > 1 ? "Este curso dá " + dias + " dias de acesso, contados " + (deTurma ? "do início da turma (" + ini.split("-").reverse().join("/") + ")" : "da entrada") + (novo ? " (preenchido sozinho)." : ".") : "";
  if(novo && !f.DataFimAcesso.dataset.mexeu){ // preenche sozinho pelo prazo do curso (e limpa se o curso não tem prazo)
    const base = deTurma ? ini : f.DataEntrada.value;
    if(dias > 1 && base){ const d = new Date(base + "T12:00"); d.setDate(d.getDate() + dias); f.DataFimAcesso.value = iso(d); } else f.DataFimAcesso.value = ""; }
}
async function matriculaSalvar(f){
  const novo = !f.dataset.id, idAluno = f.dataset.aedAluno, bt = f.querySelector('[type="submit"]'), dados = {};
  for(const el of f.elements){ if(!el.name || el.disabled || /^fin_/.test(el.name)) continue; dados[el.name] = String(el.value || "").trim() || null; }
  if(novo && !dados.IDCurso) return aedErro("Escolha o curso.", f.IDCurso);
  if(f.IDTurma.required && !dados.IDTurma) return aedErro("Este curso é por turma: escolha a turma.", f.IDTurma);
  if(!dados.DataEntrada) return aedErro("Informe a data de entrada.", f.DataEntrada);
  if(dados.DataFimAcesso && dados.DataFimAcesso < dados.DataEntrada) return aedErro("O fim do acesso não pode ser antes da entrada.", f.DataFimAcesso);
  aedErro("");
  if(novo){
    const {data: ja} = await sb.from("matriculas").select('"IDMatrícula",StatusMatricula,IDTurma').eq("IDAluno", idAluno).eq("IDCurso", dados.IDCurso);
    const ativa = (ja || []).filter(x => /ativ|tranc/i.test(x.StatusMatricula || ""));
    if(ativa.length && !(f.__repetir && f.__repetir.checked)){
      const p = f.querySelector(".pd-acoes");
      if(!f.__repetir) p.insertAdjacentHTML("beforebegin", '<div class="aed-dup"><b>O aluno já tem matrícula ' + esc(ativa.map(x => x.StatusMatricula.toLowerCase()).join(", ")) + ' neste curso</b> (' + esc(ativa.map(x => x["IDMatrícula"] + (x.IDTurma ? " · " + turmaNome(x.IDTurma) : "")).join("; ")) + ').<label class="chk"><input type="checkbox" name="__repetir"> Criar outra matrícula mesmo assim (ex.: nova turma, combo)</label></div>');
      return;
    }
    dados.IDAluno = idAluno; dados.ResponsavelCadastro = "Cora Wainer · " + ((EU && (EU.nome || EU.email)) || "");
  }
  delete dados.__repetir;
  const fin = novo ? aedFinColetar(f) : null; if(novo && !fin) return;
  bt.disabled = true; bt.textContent = "Salvando…";
  const r = novo ? await sb.rpc("cora_matricula_com_contrato", {p_mat: dados, p_fin: fin}) : await sb.from("matriculas").update(dados).eq("IDMatrícula", f.dataset.id).select('"IDMatrícula"').single();
  if(r.error){ bt.disabled = false; bt.textContent = novo ? "Criar matrícula e contrato" : "Salvar"; return aedErro("Não consegui salvar: " + aedMsg(r.error)); }
  if(novo && typeof toastPd === "function") toastPd("Matrícula " + r.data.matricula + " e contrato " + r.data.contrato + " criados.");
  if($("dlg").open) $("dlg").close();
  if(typeof ALU !== "undefined"){ ALU.dados = null; ALU.aba = "matriculas"; ALU.mat = null; }
  location.hash = "aluno/" + encodeURIComponent(idAluno); render(true);
}

/* ---------- botões nas telas ---------- */
function aedBotaoNovoAluno(){ return aedPode() ? '<button class="btn primary" type="button" data-aed-novo-aluno="1">' + P.icon("plus") + 'Novo aluno</button>' : ''; }
function aedBotoesFicha(A){
  if(!aedPode()) return '';
  return '<div class="aed-acoes"><button class="btn" type="button" data-aed-editar-aluno="1">' + P.icon("edit") + 'Editar dados</button><button class="btn" type="button" data-mesc-ficha="1">' + P.icon("users") + 'Mesclar cadastro</button><button class="btn primary" type="button" data-aed-nova-mat="1">' + P.icon("plus") + 'Nova matrícula</button></div>';
}
function aedBotaoEditarMat(m){ return aedPode() ? '<button class="btn" type="button" data-aed-editar-mat="' + esc(idMat(m)) + '">' + P.icon("edit") + 'Editar matrícula</button>' : ''; }

document.addEventListener("click", e => {
  if(e.target.closest("[data-aed-novo-aluno]")) return alunoForm(null);
  if(e.target.closest("[data-aed-editar-aluno]") && ALU.dados) return alunoForm(ALU.dados.a);
  if(e.target.closest("[data-aed-nova-mat]") && ALU.dados) return matriculaForm(ALU.dados.a.IDAluno, null);
  const em = e.target.closest("[data-aed-editar-mat]");
  if(em && ALU.dados){ const m = ALU.dados.mats.find(x => idMat(x) === em.dataset.aedEditarMat); if(m) matriculaForm(ALU.dados.a.IDAluno, m); }
});
document.addEventListener("change", e => {
  const t = e.target;
  if(t.dataset && t.dataset.aedCurso){ const f = $("aed-mat"); f.IDTurma.innerHTML = aedTurmas(t.value, ""); aedCursoMudou(!f.dataset.id); return; }
  if(t.name && /^fin_/.test(t.name) && t.closest("#aed-mat")){ aedFinMudou(); return; }
  if((t.name === "DataEntrada" || t.name === "IDTurma") && t.closest("#aed-mat")){ aedCursoMudou(!$("aed-mat").dataset.id); return; }
  if(t.name === "DataFimAcesso" && t.closest("#aed-mat")){ t.dataset.mexeu = "1"; return; }
  if(t.name === "AlunoInternacional" && t.closest("#aed-aluno")){ const f = $("aed-aluno"); f.CPF.required = !t.checked; const o = f.CPF.closest("label").querySelector(".aed-obr"); if(o) o.hidden = t.checked; else if(!t.checked) f.CPF.closest("label").querySelector(".aed-rot").insertAdjacentHTML("beforeend", ' <span class="aed-obr" aria-hidden="true">*</span>'); return; }
  if(t.closest("#aed-aluno") && ["CPF", "Email", "Telefone", "DDD Telefone"].includes(t.name)){ const b = $("aed-dup"); if(b && !b.hidden){ b.hidden = true; b.innerHTML = ""; } }
});
document.addEventListener("input", e => {
  const t = e.target; if(t.name && /^fin_(valor|taxa|parcelas)$/.test(t.name) && t.closest("#aed-mat")){ aedFinMudou(); return; }
  if(!(t.dataset && t.dataset.aedCpf)) return;
  const f = $("aed-aluno"); if(f && f.AlunoInternacional.checked) return;
  const d = aedSo(t.value).slice(0, 11); let s = d;
  if(d.length > 9) s = d.replace(/(\d{3})(\d{3})(\d{3})(\d{1,2})/, "$1.$2.$3-$4"); else if(d.length > 6) s = d.replace(/(\d{3})(\d{3})(\d{1,3})/, "$1.$2.$3"); else if(d.length > 3) s = d.replace(/(\d{3})(\d{1,3})/, "$1.$2");
  if(s !== t.value) t.value = s;
});
document.addEventListener("submit", ev => {
  const f = ev.target; if(f.id === "aed-aluno"){ ev.preventDefault(); alunoSalvar(f); } else if(f.id === "aed-mat"){ ev.preventDefault(); matriculaSalvar(f); }
});
