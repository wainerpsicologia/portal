/* ---------- Códigos do Laboratório Wainer (Pós TCC) ----------
   Tabela cora_codigos_laboratorio (acesso restrito: permissão educacional.laboratorio).
   Cada linha é uma vaga de um código do terceirizado. As vagas livres são usadas sozinhas pelo fluxo
   "E-MAILS · Boas-vindas" quando a atividade do código do Laboratório é concluída no Pipedrive.
   Aqui a equipe cadastra códigos novos e corrige vagas. A planilha do CORA recebe a cópia pelo espelho reverso. */
const LAB_ST = ["Livre", "Enviado", "Enviado - aluno a identificar", "Cancelado"];
const LAB_TIPOS = [["turma", "Turma (prazo fixo do código)"], ["futuros", "Futuros (prazo a partir da ativação)"]];
const labNum = v => { const n = parseInt(String(v || "").replace(/\D/g, ""), 10); return isNaN(n) ? 0 : n; };
const labDataISO = s => { const d = dataBR(s); return d ? iso(d) : ""; };
const labDataBR = s => { const m = String(s || "").match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? m[3] + "/" + m[2] + "/" + m[1] : ""; };

async function labCarregar(forcar){
  if(forcar) delete D.lab;
  const l = await todas("cora_codigos_laboratorio", "*", null, "lab");
  return l.sort((a, b) => String(a.Codigo || "").localeCompare(String(b.Codigo || ""), "pt-BR") || labNum(a.NumVaga) - labNum(b.NumVaga));
}

TELAS.laboratorio = async m => {
  const l = await labCarregar();
  const livres = l.filter(v => v.StatusVaga === "Livre");
  const semAluno = l.filter(v => /identificar/i.test(v.StatusVaga || "") || (/^Enviado/.test(v.StatusVaga || "") && !v.IDAluno));
  const ver = st.filtro;
  const lista = l.filter(v => (ver === "livres" ? v.StatusVaga === "Livre" : ver === "identificar" ? semAluno.includes(v) : true)
    && (!st.f.status || v.StatusVaga === st.f.status) && (!st.f.codigo || v.Codigo === st.f.codigo) && (!st.f.tipo || v.TipoCodigo === st.f.tipo) && busca(v, st.q));
  LISTA = lista; ABRIR = v => labForm(v);
  const porCodigo = contar(livres, v => v.Codigo);
  m.innerHTML += '<div class="aviso"><b>As vagas livres são usadas automaticamente</b> pelo e-mail do código do Laboratório (quando a atividade é concluída no Pipedrive). '
    + 'Aqui você cadastra os códigos novos que chegam do terceirizado e corrige vagas. Com menos de 10 vagas livres, o educacional@ e a Julia recebem aviso por e-mail.</div>'
    + kpis([{n: "Vagas livres", v: livres.length, filtro: "livres", tom: livres.length < 10 ? "mau" : "ok", d: porCodigo.length + " código(s) com vaga"},
      {n: "Enviadas", v: l.filter(v => /^Enviado/.test(v.StatusVaga || "")).length, filtro: null},
      {n: "Aluno a identificar", v: semAluno.length, filtro: "identificar", tom: semAluno.length ? "mau" : "ok"},
      {n: "Vagas cadastradas", v: l.length, filtro: null}])
    + '<div class="bar"><input type="search" id="q" placeholder="Buscar código, aluno ou observação" value="' + esc(st.q) + '">'
    + selecao("status", "Situação", unicos(l, "StatusVaga"), st.f.status) + selecao("codigo", "Código", unicos(l, "Codigo"), st.f.codigo) + selecao("tipo", "Tipo", unicos(l, "TipoCodigo"), st.f.tipo)
    + '<span class="hint">' + num(lista.length) + ' vagas</span>'
    + (labPode() ? '<button class="btn primary" type="button" data-lab-novo="1" style="margin-left:auto">Cadastrar código novo</button>' : '') + '</div>'
    + tabelaHtml([["Código", v => '<b>' + esc(v.Codigo || "") + '</b><div class="hint">' + esc(v.RegraPrazo || "") + '</div>'], ["Vaga", v => esc(v.NumVaga || ""), 1],
      ["Tipo", v => esc(v.TipoCodigo || "")], ["Situação", v => pill(v.StatusVaga)],
      ["Aluno", v => v.NomeAluno || v.IDAluno ? esc(v.NomeAluno || "") + (v.IDAluno ? '<div class="hint">' + esc(v.IDAluno) + '</div>' : '') : '<span class="hint">—</span>'],
      ["Envio", v => esc(v.DataEnvio || "—")], ["Fim do acesso", v => esc(v.DataFimAcesso || "—")]], lista);
};
const labPode = () => !!EU && P.tem(EU.permissoes, "educacional.laboratorio");

function labForm(v){
  const ops = LAB_ST.concat(LAB_ST.includes(v.StatusVaga) || !v.StatusVaga ? [] : [v.StatusVaga]).map(s => '<option' + (s === v.StatusVaga ? " selected" : "") + '>' + esc(s) + '</option>').join("");
  const so = !labPode() ? " disabled" : "";
  $("dlg").innerHTML = '<div class="dlg pd-ficha"><div class="pd-cab"><div><h2>Código ' + esc(v.Codigo || "") + ' · vaga ' + esc(v.NumVaga || "") + '</h2><p class="hint" style="margin:0">' + esc(v.RegraPrazo || "") + ' · ' + esc(v.TipoCodigo || "") + '</p></div><button class="pd-x" type="button" data-fechar="1" aria-label="Fechar">×</button></div>'
    + '<form class="pd-form" data-lab-salvar="' + esc(v.IDVaga) + '">'
    + '<label>Situação<select name="StatusVaga"' + so + '>' + ops + '</select></label>'
    + '<div class="pd-g2"><label>Aluno (ID do CORA)<input name="IDAluno" value="' + esc(v.IDAluno || "") + '"' + so + '></label><label>Nome do aluno<input name="NomeAluno" value="' + esc(v.NomeAluno || "") + '"' + so + '></label></div>'
    + '<label>Matrícula (ID)<input name="IDMatricula" value="' + esc(v.IDMatricula || "") + '"' + so + '></label>'
    + '<div class="pd-g2"><label>Data do envio<input type="date" name="DataEnvio" value="' + esc(labDataISO(v.DataEnvio)) + '"' + so + '></label><label>Data da liberação<input type="date" name="DataLiberacao" value="' + esc(labDataISO(v.DataLiberacao)) + '"' + so + '></label></div>'
    + '<div class="pd-g2"><label>Fim do acesso<input type="date" name="DataFimAcesso" value="' + esc(labDataISO(v.DataFimAcesso)) + '"' + so + '></label><label>Enviado por<input name="EnviadoPor" value="' + esc(v.EnviadoPor || "") + '"' + so + '></label></div>'
    + '<label>Observações<textarea name="Observacoes" rows="3"' + so + '>' + esc(v.Observacoes || "") + '</textarea></label>'
    + (v.atualizado_por ? '<p class="hint">Última alteração: ' + esc(v.atualizado_por) + (v.atualizado_em ? ' em ' + esc(new Date(v.atualizado_em).toLocaleString("pt-BR")) : '') + '</p>' : '')
    + '<div class="pd-acoes">' + (v.IDAluno ? '<button class="btn" type="button" data-aluno="' + esc(v.IDAluno) + '">Abrir ficha do aluno</button>' : '')
    + '<button class="btn" type="button" data-fechar="1">' + (labPode() ? "Cancelar" : "Fechar") + '</button>' + (labPode() ? '<button class="btn primary" type="submit">Salvar</button>' : '') + '</div></form></div>';
  if(!$("dlg").open) $("dlg").showModal();
}

function labFormNovo(){
  $("dlg").innerHTML = '<div class="dlg pd-ficha"><div class="pd-cab"><div><h2>Cadastrar código novo</h2><p class="hint" style="margin:0">Uma vaga por aluno: informe quantas pessoas o código atende. As vagas entram como <b>Livre</b>.</p></div><button class="pd-x" type="button" data-fechar="1" aria-label="Fechar">×</button></div>'
    + '<form class="pd-form" data-lab-novo-form="1">'
    + '<div class="pd-g2"><label>Código (como veio do terceirizado)<input name="Codigo" required maxlength="60"></label><label>Quantidade de vagas<input type="number" name="qtd" required min="1" max="200" value="20"></label></div>'
    + '<label>Tipo<select name="TipoCodigo">' + LAB_TIPOS.map(([k, n]) => '<option value="' + k + '">' + esc(n) + '</option>').join("") + '</select></label>'
    + '<div class="pd-g2"><label>Válido até (se o código tem data fixa)<input type="date" name="ate"></label><label>Ou prazo a partir da ativação<input name="regra" placeholder="ex.: 24 meses a partir da ativação"></label></div>'
    + '<label>Observações (opcional)<textarea name="Observacoes" rows="2"></textarea></label>'
    + '<div class="pd-acoes"><button class="btn" type="button" data-fechar="1">Cancelar</button><button class="btn primary" type="submit">Cadastrar vagas</button></div></form></div>';
  if(!$("dlg").open) $("dlg").showModal();
}

document.addEventListener("click", e => { if(e.target.closest("[data-lab-novo]")) labFormNovo(); });
document.addEventListener("submit", async e => {
  const fs = e.target.closest("[data-lab-salvar]"), fn = e.target.closest("[data-lab-novo-form]");
  if(!fs && !fn) return;
  e.preventDefault();
  const f = new FormData(e.target), bt = e.target.querySelector('[type="submit"]');
  if(bt){ bt.disabled = true; bt.textContent = "Salvando…"; }
  try{
    if(fs){
      const id = fs.dataset.labSalvar;
      const dados = {StatusVaga: f.get("StatusVaga"), IDAluno: f.get("IDAluno").trim() || null, NomeAluno: f.get("NomeAluno").trim() || null, IDMatricula: f.get("IDMatricula").trim() || null,
        DataEnvio: labDataBR(f.get("DataEnvio")) || null, DataLiberacao: labDataBR(f.get("DataLiberacao")) || null, DataFimAcesso: labDataBR(f.get("DataFimAcesso")) || null,
        EnviadoPor: f.get("EnviadoPor").trim() || null, Observacoes: f.get("Observacoes").trim() || null};
      const {error} = await sb.from("cora_codigos_laboratorio").update(dados).eq("IDVaga", id);
      if(error) throw error;
    }else{
      const cod = String(f.get("Codigo") || "").trim(), qtd = Math.max(1, Math.min(200, parseInt(f.get("qtd"), 10) || 0));
      if(!cod) throw new Error("Informe o código.");
      const ate = labDataBR(f.get("ate")), regra = ate ? "Data fixa do código (até " + ate + ")" : (String(f.get("regra") || "").trim() || "24 meses a partir da ativação");
      const atuais = await labCarregar(true);
      if(atuais.some(v => String(v.Codigo).toLowerCase() === cod.toLowerCase()) && !confirm("O código " + cod + " já tem vagas cadastradas. Cadastrar mais " + qtd + " vagas nele?")) throw new Error("Cadastro cancelado.");
      const ids = new Set(atuais.map(v => v.IDVaga)), base = "LAB-" + cod.replace(/[^A-Za-z0-9]/g, "").slice(-4).toUpperCase() + "-";
      const ini = atuais.filter(v => String(v.Codigo).toLowerCase() === cod.toLowerCase()).reduce((mx, v) => Math.max(mx, labNum(v.NumVaga)), 0);
      const linhas = [];
      for(let i = 1; i <= qtd; i++){ const n = ini + i; let id = base + String(n).padStart(2, "0"), k = 1; while(ids.has(id)) id = base + String(n).padStart(2, "0") + "-" + (++k); ids.add(id);
        linhas.push({IDVaga: id, Codigo: cod, NumVaga: String(n), TipoCodigo: f.get("TipoCodigo"), RegraPrazo: regra, StatusVaga: "Livre", Observacoes: f.get("Observacoes").trim() || null}); }
      const {error} = await sb.from("cora_codigos_laboratorio").insert(linhas);
      if(error) throw error;
    }
    delete D.lab; $("dlg").close(); render(true);
  }catch(err){
    if(bt){ bt.disabled = false; bt.textContent = fs ? "Salvar" : "Cadastrar vagas"; }
    alert("Não consegui salvar: " + (err.message || err));
  }
});
