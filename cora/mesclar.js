/* ---------- Mesclar cadastros repetidos de aluno (Alunos › Cadastros repetidos, ficha do aluno e venda parada por CPF repetido) ----------
   Permissão educacional.alunos_editar (o banco confere de novo). Banco: supabase/sql/cora_mesclar_alunos.sql.
   cora_alunos_repetidos acha os pares; cora_aluno_mesclar_previa traz os cadastros lado a lado; cora_aluno_mesclar passa matrículas, contratos,
   parcelas, documentos e histórico para o cadastro que fica; cora_aluno_desmesclar desfaz. CPF que também é da pessoa vai para "CPFsAlternativos":
   as automações de venda (cora-appsheet) acham o aluno por ele e não criam outro cadastro. */
const MS = {dados: null, aba: "certos", ver: 40, l: [], ficar: "", fora: new Set(), esc: {}, cpf: {}, volta: ""};
const mescPode = () => typeof aedPode === "function" && aedPode();
const mescData = v => v ? new Date(String(v).length === 10 ? v + "T12:00:00" : v).toLocaleDateString("pt-BR") : "";
const mescCpfTag = (c, ok) => c ? esc(fCPF(c)) + (ok ? '' : ' <span class="pill r">CPF inválido</span>') : '<span class="hint">sem CPF</span>';
const mescPl = (n, s, p) => n + " " + (n === 1 ? s : p);

/* pares → grupos da mesma pessoa */
function mescGrupos(d){
  const pai = {}, raiz = x => pai[x] === x ? x : (pai[x] = raiz(pai[x])); Object.keys(d.alunos).forEach(k => pai[k] = k);
  d.pares.forEach(p => { pai[raiz(p.a)] = raiz(p.b); });
  const g = {}; Object.keys(d.alunos).forEach(k => { const r = raiz(k); (g[r] = g[r] || {ids: [], m: new Set(), f: false}).ids.push(k); });
  d.pares.forEach(p => { const x = g[raiz(p.a)]; p.m.forEach(m => x.m.add(m)); x.f = x.f || p.f; });
  return Object.values(g).map(x => { const cpfs = new Set(x.ids.map(i => so(d.alunos[i].cpf)).filter(Boolean)); return Object.assign(x, {nome: d.alunos[x.ids[0]].nome || "(sem nome)", cpfs: cpfs.size, motivos: [...x.m]}); })
    .sort((a, b) => String(a.nome).localeCompare(String(b.nome), "pt-BR"));
}
TELAS.repetidos = async m => {
  if(!mescPode()){ m.innerHTML += '<div class="empty">Para mesclar cadastros é preciso a permissão Editar alunos e matrículas.</div>'; return; }
  if(!MS.dados || Date.now() - MS.lido > 12e4){
    const {data, error} = await sb.rpc("cora_alunos_repetidos"); if(error) throw error; MS.dados = data; MS.lido = Date.now(); }
  const av = m.querySelector(".aviso"), ds = m.querySelector("h1 + p"); if(av) av.remove(); if(ds) ds.textContent = "Quando a mesma pessoa tem mais de um cadastro, junte tudo em um só.";
  const gs = mescGrupos(MS.dados), de = {certos: gs.filter(g => g.f), nome: gs.filter(g => !g.f)};
  const hist = await sb.rpc("cora_aluno_mesclas_lista").then(r => r.data || [], () => []);
  const q = String(st.q || "").trim().toLowerCase(), qd = so(q);
  const acha = g => !q || g.ids.some(i => { const a = MS.dados.alunos[i]; return (a.nome + " " + a.email + " " + i).toLowerCase().includes(q) || qd.length > 3 && so(a.cpf).includes(qd); });
  const aba = (k, t, n) => '<button type="button" data-mesc-aba="' + k + '" aria-pressed="' + (MS.aba === k) + '">' + t + ' <i>' + n + '</i></button>';
  const l = (de[MS.aba] || []).filter(acha);
  m.innerHTML += '<div class="and-abas" role="group" aria-label="Situação">' + aba("certos", "Provavelmente a mesma pessoa", de.certos.length) + aba("nome", "Só o nome é igual", de.nome.length) + aba("feitos", "Já mesclados", hist.filter(h => !h.desfeita_em).length) + '</div>'
    + '<p class="hint">' + {certos: "Têm o mesmo CPF, e-mail, telefone ou conta do Moodle. Compare e escolha o cadastro que fica: matrículas, contratos e histórico dos outros passam para ele.", nome: "Pode ser a mesma pessoa ou alguém com o mesmo nome. Confira antes de mesclar.", feitos: "Mesclou por engano? Desfazer devolve o cadastro e tudo o que era dele."}[MS.aba] + '</p>'
    + (MS.aba === "feitos" ? '' : '<div class="bar"><input type="search" id="q" placeholder="Nome, CPF ou e-mail" value="' + esc(st.q) + '"></div>')
    + (MS.aba === "feitos" ? (hist.length ? '<div class="ms-l">' + hist.map(h => '<article class="ms-c"><header><b>' + esc(h.nome || h.saiu) + '</b>' + (h.desfeita_em ? '<span class="pill">Desfeita</span>' : '') + '</header><p class="hint">Cadastro ' + esc(h.saiu) + (h.cpf ? ' · CPF ' + esc(fCPF(h.cpf)) : '') + (h.email ? ' · ' + esc(h.email) : '') + '<br>Entrou no cadastro <a href="#aluno/' + encodeURIComponent(h.ficou) + '">' + esc(h.ficou) + '</a> em ' + mescData(h.em) + (h.por ? ', por ' + esc(h.por) : '') + (h.matriculas ? ' · ' + mescPl(h.matriculas, "matrícula", "matrículas") : '') + '</p>'
        + (h.desfeita_em ? '' : '<div class="ms-a"><button type="button" class="btn" data-mesc-desfaz="' + h.id + '">Desfazer</button></div>') + '</article>').join("") + '</div>' : '<div class="empty">Nenhum cadastro mesclado ainda.</div>')
      : l.length ? '<div class="ms-l">' + l.slice(0, MS.ver).map(g => '<article class="ms-c"><header><b>' + esc(g.nome) + '</b>' + (g.cpfs > 1 ? '<span class="pill a">' + g.cpfs + ' CPFs diferentes</span>' : '') + '</header>'
          + '<p class="hint">' + esc(g.motivos.join(", ").replace(/^./, c => c.toUpperCase())) + '</p><ul>'
          + g.ids.map(i => { const a = MS.dados.alunos[i]; return '<li><a href="#aluno/' + encodeURIComponent(i) + '">' + esc(a.nome || i) + '</a><span>' + mescCpfTag(a.cpf, a.cpf_ok) + '</span><span>' + esc(a.email || "sem e-mail") + '</span><span>' + (a.mats ? mescPl(a.mats, "matrícula", "matrículas") + (a.ativas ? " (" + mescPl(a.ativas, "ativa", "ativas") + ")" : "") : "sem matrícula") + '</span></li>'; }).join("") + '</ul>'
          + '<div class="ms-a"><button type="button" class="btn" data-mesc-nao="' + esc(g.ids.join(",")) + '">Não é a mesma pessoa</button><button type="button" class="btn primary" data-mesc-ids="' + esc(g.ids.join(",")) + '">Comparar e mesclar</button></div></article>').join("") + '</div>'
          + (l.length > MS.ver ? '<p class="and-mais-wrap"><button type="button" class="btn" data-mesc-mais="1">Mostrar mais (' + (l.length - MS.ver) + ')</button></p>' : '')
        : '<div class="empty">' + (q ? 'Nada encontrado.' : 'Nenhum cadastro repetido aqui.') + '</div>');
};

/* ---- comparação lado a lado ---- */
const MESC_CAMPOS = [["Nome", ["NomeCompleto"]], ["CPF", ["CPF"]], ["E-mail", ["Email"]], ["Telefone", ["DDD Telefone", "Telefone"]], ["Telefone 2", ["DDD Telefone 2", "Telefone 2"]], ["Nascimento", ["DataNasc"]], ["RG", ["RG"]], ["Sexo", ["Sexo"]], ["Estado civil", ["EstCivil"]],
  ["Endereço", ["Endereço", "Número", "Complemento", "Bairro", "Cidade", "Estado", "CEP", "País"]], ["Responsável financeiro", ["RespFinNome", "RespFinParentesco", "RespFinCPF", "RespFinEmail", "RespFinTelefone"]], ["Conta no Moodle", ["IDMoodleUsuario", "UsuarioMoodle", "EmailMoodle"]]];
const mescTxt = (a, c) => c[0] === "CPF" ? fCPF(a.CPF) : c[0] === "Nascimento" ? mescData(a.DataNasc) : c[0] === "Conta no Moodle" ? (String(a.IDMoodleUsuario || "").trim() ? (a.EmailMoodle || a.UsuarioMoodle || "usuário") + " (nº " + a.IDMoodleUsuario + ")" : "")
  : c[0] === "Endereço" ? (a["Endereço"] || a.CEP || a.Cidade ? c[1].filter(k => k !== "País").map(k => a[k]).filter(Boolean).join(", ") : "") : c[0] === "Telefone" && !a.Telefone || c[0] === "Telefone 2" && !a["Telefone 2"] || c[0] === "Responsável financeiro" && !a.RespFinNome ? "" : c[1].map(k => a[k]).filter(Boolean).join(" ");
const mescChave = (a, c) => { const t = mescTxt(a, c); return /CPF|Telefone|RG/.test(c[0]) ? so(t) || t : t.trim().toLowerCase(); };
const mescDentro = () => MS.l.filter(a => !MS.fora.has(a.IDAluno));
const mescAtivas = a => (a._mats || []).filter(m => m.status === "Ativa").length;
function mescSugere(l){ return l.slice().sort((a, b) => (b._professor - a._professor) || (mescAtivas(b) - mescAtivas(a)) || ((b._mats || []).length - (a._mats || []).length) || (b._contratos - a._contratos) || (b._cpf_ok - a._cpf_ok) || String(a.created_at).localeCompare(String(b.created_at)))[0].IDAluno; }
/* opções diferentes de um campo, com a do cadastro que fica na frente */
function mescOpcoes(c){
  const l = mescDentro().slice().sort((a, b) => (b.IDAluno === MS.ficar) - (a.IDAluno === MS.ficar)), v = new Map();
  l.forEach(a => { const k = mescChave(a, c); if(k && !v.has(k)) v.set(k, a); }); return [...v.entries()].map(([k, a]) => ({k, a}));
}
function mescEscolha(c){ const o = mescOpcoes(c); return o.find(x => x.k === MS.esc[c[0]]) || (c[0] === "CPF" && o.find(x => x.a._cpf_ok)) || o[0]; }
async function mescAbrir(ids, volta){
  ids = [...new Set(ids)].slice(0, 10);
  const {data, error} = await sb.rpc("cora_aluno_mesclar_previa", {p_ids: ids}); if(error){ toastPd(error.message); return; }
  MS.l = (data && data.alunos) || []; if(MS.l.length < 2){ toastPd("Um dos cadastros não existe mais. Atualize a tela."); return; }
  Object.assign(MS, {ficar: mescSugere(MS.l), fora: new Set(), esc: {}, cpf: {}, ok: false, volta: volta || ""}); MS.sug = MS.ficar; mescPintar();
}
function mescPintar(erro){
  const d = mescDentro(), sai = d.filter(a => a.IDAluno !== MS.ficar), dlg = $("dlg"), rol = dlg.querySelector(".ms") ? dlg.scrollTop : 0;
  const cards = MS.l.map(a => { const f = a.IDAluno === MS.ficar, fora = MS.fora.has(a.IDAluno), n = (a._mats || []).length;
    return '<div class="ms-k' + (f ? ' fica' : fora ? ' fora' : '') + '"><label><input type="radio" name="ms-fica" value="' + esc(a.IDAluno) + '"' + (f ? ' checked' : '') + (fora ? ' disabled' : '') + '><b>' + esc(a.NomeCompleto || "(sem nome)") + '</b></label>'
      + '<p>' + (f ? '<span class="pill v">Este fica</span>' : fora ? '<span class="pill">Não entra</span>' : '<span class="pill">Entra no outro</span>') + (a.IDAluno === MS.sug ? ' <span class="hint">sugerido</span>' : '') + '</p>'
      + '<p>' + mescCpfTag(a.CPF, a._cpf_ok) + '</p><p>' + (n ? mescPl(n, "matrícula", "matrículas") + (mescAtivas(a) ? ", " + mescPl(mescAtivas(a), "ativa", "ativas") : "") : "Sem matrícula") + (a._contratos ? " · " + mescPl(a._contratos, "contrato", "contratos") : "") + '</p>'
      + (n ? '<ul>' + a._mats.slice(0, 4).map(m => '<li>' + esc(m.curso || "") + ' <small>' + esc(m.status || "") + '</small></li>').join("") + (n > 4 ? '<li><small>e mais ' + (n - 4) + '</small></li>' : '') + '</ul>' : '')
      + '<p class="hint">Cadastrado em ' + mescData(a.created_at) + ' · ' + esc(a.IDAluno) + '</p>' + (MS.l.length > 2 && !f ? '<label class="chk"><input type="checkbox" data-mesc-fora="' + esc(a.IDAluno) + '"' + (fora ? '' : ' checked') + '> Mesclar este também</label>' : '') + '</div>'; }).join("");
  const dif = MESC_CAMPOS.map(c => ({c, o: mescOpcoes(c)})).filter(x => x.o.length > 1);
  const campos = dif.map(({c, o}) => { const e = mescEscolha(c); return '<fieldset><legend>' + c[0] + '</legend>' + o.map(x => '<label><input type="radio" name="ms-c-' + esc(c[0]) + '" data-mesc-campo="' + esc(c[0]) + '" value="' + esc(x.k) + '"' + (x.k === e.k ? ' checked' : '') + '><span>' + esc(mescTxt(x.a, c)) + (c[0] === "CPF" && !x.a._cpf_ok ? ' <span class="pill r">CPF inválido</span>' : '') + '</span></label>').join("") + '</fieldset>'; }).join("");
  const cp = MESC_CAMPOS[1], ec = mescEscolha(cp), outros = mescOpcoes(cp).filter(x => x.k !== ec.k && x.k.length === 11);
  const perg = outros.map(x => { const v = MS.cpf[x.k] || (x.a._cpf_ok ? "" : "nao"); return '<fieldset class="ms-cpf"><legend>O CPF ' + esc(fCPF(x.k)) + ' também é desta pessoa?</legend>'
      + '<label><input type="radio" name="ms-p-' + x.k + '" data-mesc-cpf="' + x.k + '" value="sim"' + (v === "sim" ? ' checked' : '') + '><span><b>Sim.</b> Uma compra feita com ele entra neste cadastro.</span></label>'
      + '<label><input type="radio" name="ms-p-' + x.k + '" data-mesc-cpf="' + x.k + '" value="nao"' + (v === "nao" ? ' checked' : '') + '><span><b>Não.</b> Está errado ou é de outra pessoa, como quem pagou.</span></label></fieldset>'; }).join("");
  const av = [], p1 = new Set(d.map(a => semAcentoMs(String(a.NomeCompleto || "").trim().split(/\s+/)[0])));
  if(p1.size > 1) av.push("Os nomes são diferentes. Confirme que é mesmo a mesma pessoa.");
  const at = {}; d.forEach(a => new Set((a._mats || []).filter(m => m.status === "Ativa").map(m => m.id_curso + "|" + (m.curso || ""))).forEach(k => at[k] = (at[k] || 0) + 1));
  Object.keys(at).filter(k => at[k] > 1).forEach(k => av.push("Há matrícula ativa em " + k.split("|")[1] + " em mais de um cadastro. As duas continuam na ficha: depois, veja se uma é repetida."));
  if(mescOpcoes(MESC_CAMPOS[11]).length > 1) av.push("São contas diferentes no Moodle. A mesclagem vale só no Cora: confira no Moodle se os cursos estão na conta que o aluno usa.");
  if(sai.some(a => a._professor)) av.push("Um dos cadastros que sai é de professor. Escolha ele como o que fica.");
  const soma = k => sai.reduce((t, a) => t + (k === "_mats" ? (a._mats || []).length : a[k] || 0), 0);
  const passa = [[soma("_mats"), "matrícula", "matrículas"], [soma("_contratos"), "contrato", "contratos"], [soma("_titulos"), "parcela", "parcelas"], [soma("_movs"), "movimentação", "movimentações"]].filter(x => x[0]).map(x => mescPl(...x));
  dlg.innerHTML = '<div class="dlg pd-ficha ms"><div class="pd-cab"><div><h2>Mesclar cadastros</h2></div><button class="pd-x" type="button" data-fechar="1" aria-label="Fechar">×</button></div>'
    + '<h3>Qual cadastro fica?</h3><div class="ms-ks">' + cards + '</div>'
    + (campos ? '<h3>O que é diferente entre eles</h3><p class="hint">Escolha o dado certo. O e-mail que não for escolhido continua guardado como alternativo.</p><div class="ms-cs">' + campos + '</div>' : '<p class="hint">Os dados são iguais. O que faltar em um é completado com o do outro.</p>')
    + perg + (av.length ? '<div class="aed-dup"><b>Atenção</b><ul>' + av.map(x => '<li>' + esc(x) + '</li>').join("") + '</ul></div>' : '')
    + '<p class="ms-res">' + (sai.length ? (passa.length ? 'Passam para o cadastro que fica: <b>' + passa.join(", ") + '</b>, além de documentos, e-mails e histórico.' : 'O cadastro que sai não tem matrícula nem contrato.') : 'Escolha pelo menos dois cadastros.') + ' Dá para desfazer depois em Cadastros repetidos. Pipedrive, Moodle, Omie e Sophia não mudam.</p>'
    + '<label class="chk"><input type="checkbox" id="ms-ok"' + (MS.ok ? ' checked' : '') + '> Conferi: é a mesma pessoa</label><p class="aed-erro" role="alert"' + (erro ? '' : ' hidden') + '>' + esc(erro || "") + '</p>'
    + '<div class="pd-acoes"><button type="button" class="btn" data-fechar="1">Cancelar</button><button type="button" class="btn primary" data-mesc-vai="1"' + (sai.length ? '' : ' disabled') + '>Mesclar ' + mescPl(d.length, "cadastro", "cadastros") + '</button></div></div>';
  if(!dlg.open) dlg.showModal(); dlg.scrollTop = erro ? dlg.scrollHeight : rol;
}
const semAcentoMs = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
async function mescVai(b){
  const d = mescDentro(), sai = d.filter(a => a.IDAluno !== MS.ficar), campos = {}, ec = mescEscolha(MESC_CAMPOS[1]);
  const outros = mescOpcoes(MESC_CAMPOS[1]).filter(x => ec && x.k !== ec.k && x.k.length === 11), resp = x => MS.cpf[x.k] || (x.a._cpf_ok ? "" : "nao");
  const falta = outros.find(x => !resp(x)); if(falta) return mescPintar("Responda se o CPF " + fCPF(falta.k) + " também é desta pessoa.");
  if(!MS.ok) return mescPintar("Marque que você conferiu que é a mesma pessoa.");
  MESC_CAMPOS.forEach(c => { const e = mescEscolha(c); if(e) c[1].forEach(k => campos[k] = e.a[k] == null ? null : e.a[k]); });
  b.disabled = true; b.textContent = "Mesclando…";
  const {data, error} = await sb.rpc("cora_aluno_mesclar", {p_ficar: MS.ficar, p_sair: sai.map(a => a.IDAluno), p_campos: campos, p_cpfs_dela: outros.filter(x => resp(x) === "sim").map(x => x.k)});
  if(error) return mescPintar("Não consegui mesclar, e nada foi alterado: " + error.message);
  $("dlg").close(); MS.dados = null; if(typeof ALU !== "undefined") ALU.dados = null;
  if(MS.volta === "solicitacoes"){ toastPd("Cadastros mesclados. Agora clique em Reprocessar a venda."); return; }
  toastPd("Cadastros mesclados. Se precisar, desfaça em Alunos › Cadastros repetidos.");
  if(atual === "repetidos" && !/^#aluno\//.test(location.hash)) render(true); else { const h = "#aluno/" + encodeURIComponent(data.ficou); if(location.hash === h) render(true); else location.hash = h; }
}

/* ---- a partir da ficha: sugestões e busca do outro cadastro ---- */
async function mescProcurar(id){
  const dlg = $("dlg"); dlg.innerHTML = '<div class="dlg pd-ficha ms"><div class="pd-cab"><div><h2>Mesclar com outro cadastro</h2></div><button class="pd-x" type="button" data-fechar="1" aria-label="Fechar">×</button></div><p class="hint">Procure o outro cadastro desta pessoa. Na próxima tela você compara os dois antes de confirmar.</p><input type="search" id="ms-q" placeholder="Nome, CPF, e-mail ou telefone" aria-label="Procurar aluno"><div id="ms-r"><p class="hint">Procurando parecidos…</p></div></div>';
  dlg.showModal();
  const linha = (i, n, det) => '<button type="button" class="ms-op" data-mesc-ids="' + esc(id + "," + i) + '"><b>' + esc(n || i) + '</b><span>' + det + '</span></button>';
  const par = await sb.rpc("cora_alunos_repetidos", {p_id: id}).then(r => r.data, () => null), box = () => $("ms-r");
  const sug = par ? Object.keys(par.alunos).filter(i => i !== id).map(i => { const a = par.alunos[i], p = par.pares.find(x => x.a === i || x.b === i); return linha(i, a.nome, esc([fCPF(a.cpf), a.email, p ? p.m.join(", ") : ""].filter(Boolean).join(" · "))); }).join("") : "";
  const ini = sug ? '<h3>Parecidos com este</h3>' + sug : '<p class="hint">Não achei parecidos. Use a busca.</p>'; if(box()) box().innerHTML = ini;
  const q = $("ms-q"); let t; if(q) q.addEventListener("input", () => { clearTimeout(t); t = setTimeout(async () => { const v = q.value.trim(); if(v.length < 3){ if(box()) box().innerHTML = ini; return; }
    const {data} = await sb.rpc("cora_buscar_alunos", {q: v}); if(!box() || q.value.trim() !== v) return; const l = (data || []).filter(a => a.IDAluno !== id).slice(0, 15);
    box().innerHTML = l.length ? l.map(a => linha(a.IDAluno, a.NomeCompleto, esc([fCPF(a.CPF), a.Email, a.telefone].filter(Boolean).join(" · ")))).join("") : '<p class="hint">Ninguém encontrado.</p>'; }, 300); });
}
/* aviso no topo da ficha quando existe outro cadastro que parece da mesma pessoa */
async function mescAvisoFicha(id){
  if(!mescPode()) return; const par = await sb.rpc("cora_alunos_repetidos", {p_id: id}).then(r => r.data, () => null);
  const box = $("alu"); if(!par || !box || ALU.id !== id || box.querySelector(".ms-av")) return;
  const l = par.pares.filter(p => p.f); if(!l.length) return; const ids = [id].concat(l.map(p => p.a === id ? p.b : p.a));
  box.insertAdjacentHTML("afterbegin", '<div class="aed-dup ms-av"><span><b>' + (l.length === 1 ? 'Existe outro cadastro que parece desta pessoa' : 'Existem outros ' + l.length + ' cadastros que parecem desta pessoa') + '</b> (' + esc([...new Set(l.flatMap(p => p.m))].join(", ")) + ').</span><button type="button" class="btn" data-mesc-ids="' + esc(ids.join(",")) + '">Comparar e mesclar</button></div>');
}
/* endereço de um cadastro que foi mesclado: leva para o que ficou */
async function mescRedireciona(id){
  const r = await sb.rpc("cora_aluno_atual", {p_id: id}).then(x => x.data, () => null); if(!r || r === id) return false;
  ALU.dados = null; location.replace("#aluno/" + encodeURIComponent(r)); return true;
}

document.addEventListener("click", async e => {
  const t = e.target, ab = t.closest("[data-mesc-aba]"); if(ab){ MS.aba = ab.dataset.mescAba; MS.ver = 40; render(true); return; }
  if(t.closest("[data-mesc-mais]")){ MS.ver += 40; render(true); return; }
  const i = t.closest("[data-mesc-ids]"); if(i){ i.disabled = true; await mescAbrir(i.dataset.mescIds.split(","), i.dataset.mescVolta); i.disabled = false; return; }
  const v = t.closest("[data-mesc-vai]"); if(v){ mescVai(v); return; }
  if(t.closest("[data-mesc-ficha]") && ALU.id){ mescProcurar(ALU.id); return; }
  const n = t.closest("[data-mesc-nao]"); if(n){ if(!confirm("Marcar que são pessoas diferentes? Elas saem desta lista.")) return; const {error} = await sb.rpc("cora_aluno_nao_repetido", {p_ids: n.dataset.mescNao.split(",")}); if(error){ toastPd(error.message); return; } MS.dados = null; render(true); return; }
  const d = t.closest("[data-mesc-desfaz]"); if(d){ if(!confirm("Desfazer esta mesclagem? O cadastro volta com as matrículas e contratos que eram dele.")) return; d.disabled = true; const {error} = await sb.rpc("cora_aluno_desmesclar", {p_id: +d.dataset.mescDesfaz}); if(error){ d.disabled = false; toastPd(error.message); return; } toastPd("Mesclagem desfeita."); MS.dados = null; render(true); }
});
document.addEventListener("change", e => {
  const t = e.target; if(!t.closest || !t.closest(".ms")) return;
  if(t.name === "ms-fica"){ MS.ficar = t.value; MS.esc = {}; } else if(t.dataset.mescFora){ t.checked ? MS.fora.delete(t.dataset.mescFora) : MS.fora.add(t.dataset.mescFora); }
  else if(t.dataset.mescCampo) MS.esc[t.dataset.mescCampo] = t.value; else if(t.dataset.mescCpf) MS.cpf[t.dataset.mescCpf] = t.value; else if(t.id === "ms-ok"){ MS.ok = t.checked; return; } else return;
  const f = t.name ? [t.name, t.value] : null; mescPintar(); if(f){ const el = [...$("dlg").querySelectorAll("input")].find(x => x.name === f[0] && x.value === f[1]); if(el) el.focus({preventScroll: true}); }
});
