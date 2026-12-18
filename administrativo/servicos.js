/* Administrativo › Serviços realizados: as manutenções feitas mês a mês (as abas Janeiro…Dezembro da planilha). */
(function(){
"use strict";
const A = window.ADM, esc = A.esc, $ = A.$;
const S = {mes: "", q: "", setor: "", cat: "", obra: ""};

A.TELAS.servicos = async (el) => { const meses = [...new Set(A.d.servicos.map(r => r.mes))].sort().reverse(); if(!S.mes){ try{ S.mes = localStorage.getItem("adm-mes") || ""; }catch(_){} if(!S.mes || (S.mes !== "todos" && !meses.includes(S.mes))) S.mes = meses[0] || "todos"; } pintar(el); };
const V = r => { const a = (A.AL && A.AL.svc[r.id]) || {mat: 0, mo: 0}; return A.valor(r) + a.mat + a.mo; };
function pintar(el){
  el = el || $("corpo");
  try{ localStorage.setItem("adm-mes", S.mes); }catch(_){}
  const meses = [...new Set(A.d.servicos.map(r => r.mes))].sort().reverse(), q = A.norm(S.q);
  const list = A.d.servicos.filter(r => (S.mes === "todos" || r.mes === S.mes) && (!S.setor || (r.setores || []).includes(S.setor)) && (!S.cat || (r.cats || []).includes(S.cat))
    && (!S.obra || (S.obra === "rotina" ? !r.obra_id : r.obra_id === S.obra)) && (!q || A.norm([r.local, r.problema, r.servico, r.prestador, r.obs].join(" ")).includes(q)));
  const grupos = [...new Set(list.map(r => r.mes))].sort().reverse();
  const ed = !A.DIR && A.pode.servicos;
  let h = '<div class="topo"><div><h1>Serviços realizados</h1><p class="sub-t">O que foi feito, por quem, quanto custou e para qual setor</p></div>' + (ed ? '<div class="acoes-l"><button type="button" class="btn primary" id="sv-novo">' + A.P.icon("edit") + ' Registrar manutenção</button></div>' : '') + '</div>';
  h += '<div class="ad-meses">' + [["todos", "Todos"]].concat(meses.map(m => [m, A.mesCurto(m)])).map(([v, l]) => '<button type="button" class="chip" data-m="' + v + '" aria-pressed="' + (S.mes === v) + '">' + l + ' <small>' + (v === "todos" ? A.d.servicos.length : A.d.servicos.filter(r => r.mes === v).length) + '</small></button>').join("") + '</div>';
  h += '<div class="ad-filtros"><input type="search" id="sv-q" class="sel" placeholder="Buscar local, serviço ou prestador" value="' + esc(S.q) + '">'
    + '<select class="sel" id="sv-setor" aria-label="Setor">' + A.opts(A.SETORES, S.setor, "Todos os setores") + '</select><select class="sel" id="sv-cat" aria-label="Categoria">' + A.opts(A.CATS, S.cat, "Todas as categorias") + '</select>'
    + '<select class="sel" id="sv-obra" aria-label="Obra">' + A.opts([["rotina", "Sem projeto"]].concat(A.d.obras.filter(o => A.d.servicos.some(r => r.obra_id === o.id)).map(o => [o.id, o.nome])), S.obra, "Todos os projetos") + '</select></div>';
  if(!grupos.length) h += '<div class="empty">Nenhuma manutenção encontrada.</div>';
  h += grupos.map(m => { const l = list.filter(r => r.mes === m).sort((a, b) => String(a.ini || "9").localeCompare(String(b.ini || "9"))); const t = l.reduce((a, r) => a + V(r), 0), ob = l.filter(r => (A.obra(r.obra_id) || {}).fora_rotina).reduce((a, r) => a + V(r), 0);
    return '<section class="ad-mesbloco"><header><h2>' + A.mesNome(m) + ' ' + m.slice(0, 4) + '</h2><span>' + l.length + ' serviço(s) · <b>' + A.brl(t) + '</b>' + (ob ? ' · rotina ' + A.brl(t - ob) + ' · <em class="ob">obra ' + A.brl(ob) + '</em>' : '') + '</span></header>'
      + '<div class="tblw"><table class="dt ad-tab"><thead><tr><th>Data</th><th>Local / setor</th><th>Serviço</th><th>Prestador</th><th class="n">Material</th><th class="n">Mão de obra</th><th class="n">Total</th><th>NF / status</th></tr></thead><tbody>'
      + l.map(r => { const a = A.AL && A.AL.svc[r.id]; const pj = A.projetadoDe(r); const o = r.obra_id && A.obra(r.obra_id);
        return '<tr class="lin' + ((o && o.fora_rotina) ? ' obra' : '') + '" data-id="' + esc(r.id) + '" tabindex="0"><td data-l="Data">' + (A.fd(r.ini) || "—") + (r.fim && r.fim !== r.ini ? '<small>até ' + A.fd(r.fim) + '</small>' : '') + '</td>'
          + '<td data-l="Local"><b>' + esc(r.local || "—") + '</b><small>' + esc((r.setores || []).join(", ")) + '</small></td>'
          + '<td data-l="Serviço" class="ad-srv"><b>' + esc(r.problema || A.curto(r)) + '</b>' + (r.servico && r.servico !== r.problema ? '<small class="cl">' + esc(r.servico) + '</small>' : '') + '<span class="ad-tags">' + (r.cats || []).map(c => '<span class="tag">' + esc(c) + '</span>').join("") + (o ? '<a class="tag' + (o.fora_rotina ? ' obra' : '') + '" href="#projetos/' + esc(o.id) + '">' + esc(o.nome) + '</a>' : '') + '</span></td>'
          + '<td data-l="Prestador">' + esc(r.prestador || "") + '</td><td class="n" data-l="Material">' + (A.num(r.mat) ? A.brl(A.num(r.mat)) : '') + '</td><td class="n" data-l="Mão de obra">' + (A.num(r.mo) ? A.brl(A.num(r.mo)) : '') + '</td>'
          + '<td class="n" data-l="Total"><b>' + (V(r) ? A.brl(V(r)) : '<span class="nota">sem valor</span>') + '</b>' + (a ? '<small class="ok-t">inclui ' + A.brl(a.mat + a.mo) + ' de notas</small>' : '') + (pj != null && pj !== "" ? '<small>projetado ' + A.brl(A.num(pj)) + '</small>' : '') + '</td>'
          + '<td data-l="NF / status">' + (r.nf === "sim" ? '<span class="ad-st t-ok">NF</span> ' : '') + A.st(r.status || "Concluída") + '</td></tr>'; }).join("") + '</tbody></table></div></section>'; }).join("");
  el.innerHTML = h;
  el.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { S.mes = b.dataset.m; pintar(); });
  $("sv-q").oninput = e => { S.q = e.target.value; clearTimeout(S.t); S.t = setTimeout(() => { pintar(); const i = $("sv-q"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); };
  $("sv-setor").onchange = e => { S.setor = e.target.value; pintar(); }; $("sv-cat").onchange = e => { S.cat = e.target.value; pintar(); }; $("sv-obra").onchange = e => { S.obra = e.target.value; pintar(); };
  if($("sv-novo")) $("sv-novo").onclick = () => A.formServico(null, {mes: S.mes !== "todos" ? S.mes : A.mesAtual()});
  el.querySelectorAll("tr[data-id]").forEach(t => { const abrir = () => A.formServico(A.d.servicos.find(r => r.id === t.dataset.id)); t.onclick = abrir; t.onkeydown = e => { if(e.key === "Enter") abrir(); }; });
}

/* formulário: registrar ou editar uma manutenção. pre = valores iniciais (ex.: vindo de um orçamento ou de uma obra) */
A.formServico = (r, pre, depois) => {
  const ed = !A.DIR && A.pode.servicos;
  const d = Object.assign({mes: A.mesAtual(), ini: A.hoje(), fim: "", local: "", setores: [], tipos: [], cats: [], problema: "", servico: "", prestador: "", mat: 0, mo: 0, projetado: null, pagamento: "", nf: "", arquivo: "", status: "Concluída", garantia: "", proxima: "", obs: "", obra_id: "", orcamento_ids: []}, r || {}, pre || {});
  const al = r && A.AL && A.AL.svc[r.id];
  A.abrir('<h2>' + (r ? (ed ? "Editar manutenção" : "Manutenção") : "Registrar manutenção") + '</h2>' + (d.origem ? '<p class="nota">Origem: planilha, ' + esc(d.origem) + '.</p>' : '') + '<form id="f-srv" class="ad-form">'
    + '<div class="pac-bloco"><h3>Quando e onde</h3><div class="form-g">'
      + A.campo("Mês de referência", '<input type="month" name="mes" required value="' + esc(d.mes) + '">', false, "Em que mês entra nos resultados")
      + A.campo("Data início", '<input type="date" name="ini" value="' + esc(d.ini || "") + '">') + A.campo("Data conclusão", '<input type="date" name="fim" value="' + esc(d.fim || "") + '">')
      + A.campo("Área / local", '<input name="local" list="dl-locais" required value="' + esc(d.local || "") + '" placeholder="Ex.: Sala 04, Recepção, Fachada">', true)
      + '<div class="larga"><span class="rot">Setor <small>com mais de um, o custo é dividido igualmente entre eles</small></span>' + A.chips("setores", A.SETORES, d.setores || [], true) + '</div></div></div>'
    + '<div class="pac-bloco"><h3>O que foi feito</h3><div class="form-g">'
      + '<div class="larga"><span class="rot">Tipo</span>' + A.chips("tipos", A.TIPOS, d.tipos || [], true) + '</div>'
      + '<div class="larga"><span class="rot">Categoria</span>' + A.chips("cats", A.CATS, d.cats || [], true) + '</div>'
      + A.campo("Problema / demanda", '<input name="problema" value="' + esc(d.problema || "") + '">', true)
      + A.campo("Serviço executado", '<textarea name="servico" rows="3">' + esc(d.servico || "") + '</textarea>', true, "Vários itens na mesma sala: um por linha (conta como 1 serviço)")
      + A.campo("Empresa / profissional", '<input name="prestador" list="dl-prest" value="' + esc(d.prestador || "") + '">', true) + '</div></div>'
    + '<div class="pac-bloco"><h3>Valores</h3><div class="form-g">'
      + A.campo("Material (R$)", A.dinheiro("mat", d.mat)) + A.campo("Mão de obra (R$)", A.dinheiro("mo", d.mo))
      + '<div class="ad-totbox"><span>Total</span><b id="sv-tot">' + A.brl(A.valor(d)) + '</b></div>'
      + A.campo("Valor projetado", A.dinheiro("projetado", d.projetado), false, "Vem dos orçamentos marcados abaixo")
      + A.campo("Forma de pagamento", '<input name="pagamento" list="dl-pag" value="' + esc(d.pagamento || "") + '" placeholder="PIX, boleto, cartão em 2x…">', false)
      + A.campo("Projeto", '<select name="obra_id">' + A.opts(A.d.obras.filter(o => A.projAtivo(o) || o.id === d.obra_id).map(o => [o.id, o.nome + (o.fora_rotina ? " (fora da rotina)" : "")]), d.obra_id || "", "Nenhum (manutenção avulsa)") + '</select>', false, "Projeto marcado “fora da rotina” fica separado nos Resultados")
      + '</div>' + (al ? '<div class="ad-alloc"><b>+ ' + A.brl(al.mat + al.mo) + ' vindos de notas rateadas para este serviço</b>' + al.linhas.map(l => '<div><span>' + esc(l.item.desc) + ' <small>(nota ' + esc(l.nota.numero || "s/n") + ', ' + A.str(l.pct) + '%)</small></span><b>' + A.brl(l.v) + '</b></div>').join("") + '<small>Para não contar duas vezes, deixe em “Material” só o que não está nessas notas.</small></div>' : '') + '</div>'
    + '<div class="pac-bloco"><h3>Etapas de projeto atendidas <small>opcional</small></h3><p class="nota" style="margin-top:4px">Marque as etapas que este serviço executou: elas passam para Concluído, o valor orçado vira o projetado e o serviço entra no realizado do projeto.</p><input type="search" id="op-q" class="sel" placeholder="Buscar etapa por projeto, local ou serviço" style="width:100%;margin-top:6px"><div class="ad-pick" id="op-l"></div></div>'
    + '<div class="pac-bloco"><h3>Documentos e acompanhamento</h3><div class="form-g">'
      + '<div><span class="rot">Nota fiscal</span>' + A.chips("nf", [["sim", "Sim"], ["nao", "Não"]], d.nf || "") + '</div>'
      + '<div><span class="rot">Status</span>' + A.chips("status", ["Concluída", "Pendente"], d.status || "Concluída") + '</div>'
      + A.campo("Arquivo da NF / fotos", '<input name="arquivo" value="' + esc(d.arquivo || "") + '" placeholder="Nome do arquivo ou link do Drive">', false, "Para lançar a nota item a item, use Notas e materiais")
      + A.campo("Garantia do serviço", '<input name="garantia" value="' + esc(d.garantia || "") + '" placeholder="Ex.: 90 dias">')
      + A.campo("Próxima manutenção", '<input type="date" name="proxima" value="' + esc(d.proxima || "") + '">', false, "Ex.: limpeza dos ares, recarga dos extintores")
      + A.campo("Observações", '<textarea name="obs" rows="2">' + esc(d.obs || "") + '</textarea>', true) + '</div></div>'
    + (ed ? '<div class="pac-rodape acoes"><button class="btn primary">Salvar</button><button type="button" class="btn" data-fechar>Cancelar</button><span class="msg" id="sv-msg"></span>' + (r ? '<button type="button" class="btn mau" id="sv-del" style="margin-left:auto">Excluir</button>' : '') + '</div>' : '') + '</form>');
  const f = $("f-srv"); if(!ed) f.querySelectorAll("input,select,textarea,.chip").forEach(i => i.disabled = true);
  const tot = () => $("sv-tot").textContent = A.brl(A.num(f.mat.value) + A.num(f.mo.value)); f.mat.oninput = tot; f.mo.oninput = tot;
  if(!r) f.ini.onchange = () => { if(f.ini.value) f.mes.value = f.ini.value.slice(0, 7); };
  // orçamentos atendidos
  const sel = new Set(d.orcamento_ids || []); let projAuto = d.projetado == null || d.projetado === "";
  f.projetado.oninput = () => projAuto = false;
  const pintaOrc = () => { const q = A.norm($("op-q").value), loc = A.norm(f.local.value).slice(0, 8);
    const base = A.d.orcamentos.filter(p => !p.grupo && (A.orcPendente(p) || sel.has(p.id)));
    const l = base.filter(p => sel.has(p.id) || (q ? A.norm(p.local + " " + p.servico + " " + ((A.obra(p.obra_id) || {}).nome || "")).includes(q) : (loc && (A.norm(p.local).includes(loc) || loc.includes(A.norm(p.local).slice(0, 8)))))).slice(0, 40);
    $("op-l").innerHTML = l.length ? l.map(p => { const g = A.d.orcamentos.filter(x => x.grupo === p.id); return '<label><input type="checkbox" value="' + esc(p.id) + '"' + (sel.has(p.id) ? " checked" : "") + '><span><b>#' + p.ordem + ' ' + esc(p.servico) + '</b>' + (g.length ? ' <small>+ ' + esc(g.map(x => x.servico).join(" + ")) + '</small>' : '') + '<small>' + esc([(A.obra(p.obra_id) || {}).nome, p.local !== (A.obra(p.obra_id) || {}).nome ? p.local : "", p.status].filter(Boolean).join(" · ")) + '</small></span><b>' + (A.orcValor(p) ? A.brl0(A.orcValor(p)) : "—") + '</b></label>'; }).join("") : '<p class="vazio">' + (q ? "Nada encontrado." : "Digite para buscar, ou preencha a área para ver os orçamentos daquele local.") + '</p>';
    $("op-l").querySelectorAll("input").forEach(c => c.onchange = () => { c.checked ? sel.add(c.value) : sel.delete(c.value);
      if(projAuto){ const v = [...sel].reduce((a, id) => { const p = A.d.orcamentos.find(x => x.id === id); return a + (p ? A.orcValor(p) : 0); }, 0); f.projetado.value = v ? A.str(v) : ""; } }); };
  $("op-q").oninput = pintaOrc; f.local.addEventListener("change", pintaOrc); pintaOrc();
  if(!ed) return;
  f.onsubmit = async ev => { ev.preventDefault(); const v = k => f[k].value.trim();
    if(!v("local")){ $("sv-msg").textContent = "Informe a área ou local."; return; }
    if(!v("problema") && !v("servico")){ $("sv-msg").textContent = "Descreva o problema ou o serviço."; return; }
    const obj = {mes: v("mes"), ini: v("ini") || null, fim: v("fim") || null, local: v("local"), setores: A.lerChips(f, "setores"), tipos: A.lerChips(f, "tipos"), cats: A.lerChips(f, "cats"),
      problema: v("problema") || null, servico: v("servico") || null, prestador: v("prestador") || null, mat: A.num(v("mat")), mo: A.num(v("mo")), projetado: v("projetado") ? A.num(v("projetado")) : null,
      pagamento: v("pagamento") || null, nf: A.lerChips(f, "nf") || null, arquivo: v("arquivo") || null, status: A.lerChips(f, "status") || "Concluída", garantia: v("garantia") || null, proxima: v("proxima") || null, obs: v("obs") || null,
      obra_id: v("obra_id") || ((A.d.orcamentos.find(p => sel.has(p.id) && p.obra_id) || {}).obra_id) || null, orcamento_ids: [...sel]};
    const b = f.querySelector(".btn.primary"); b.disabled = true;
    try{
      const s = r ? await A.atualizar("servicos", r.id, obj) : await A.salvar("servicos", obj);
      // orçamentos atendidos (e os itens incluídos neles) passam para Concluído
      const ids = new Set(sel); A.d.orcamentos.forEach(p => { if(ids.has(p.grupo)) ids.add(p.id); });
      for(const id of ids){ const p = A.d.orcamentos.find(x => x.id === id); if(p && (p.servico_id !== s.id || p.status !== "Concluído")) await A.atualizar("orcamentos", id, {status: "Concluído", servico_id: s.id}); }
      A.fechar(); A.toast(ids.size ? "Serviço salvo e " + ids.size + " orçamento(s) marcado(s) como concluído" : "Serviço salvo");
      if(depois) depois(); else A.recarregarTela();
    }catch(e){ $("sv-msg").textContent = "Não salvou: " + A.erro(e); b.disabled = false; }
  };
  if($("sv-del")) $("sv-del").onclick = () => A.confirmar("“" + A.curto(r) + "” será removido para toda a equipe.", async () => { await A.excluir("servicos", r.id); if(depois) depois(); else A.recarregarTela(); });
};
})();
