/* Administrativo › Notas e materiais: notas fiscais e recibos item a item, com o rateio de cada item.
   Ex.: uma lata de tinta usada em 4 salas é dividida entre os 4 serviços (o custo entra em cada serviço, com o setor e a área dele)
   ou direto entre setores/áreas (clínica, administrativo, marketing…). XML da NF-e é lido na hora; PDF/foto: preencher à mão. */
(function(){
"use strict";
const A = window.ADM, esc = A.esc, $ = A.$;
const S = {aba: "notas", q: "", aberta: null};

A.TELAS.notas = async (el) => pintar(el);
function pintar(el){
  el = el || $("corpo");
  const ed = !A.DIR && A.pode.notas, q = A.norm(S.q).trim();
  const byId = Object.fromEntries(A.d.servicos.map(r => [r.id, r]));
  let h = '<div class="topo"><div><h1>Notas e materiais</h1><p class="sub-t">Cada item da nota vai para um ou vários serviços, setores e áreas: é assim que o custo se divide entre os setores</p></div>' + (ed ? '<div class="acoes-l"><button type="button" class="btn primary" id="nt-nova">' + A.P.icon("edit") + ' Lançar nota ou recibo</button></div>' : '') + '</div>'
    + '<div class="ad-filtros"><div class="seg">' + [["notas", "Notas e recibos"], ["prod", "Buscar produto"]].map(([k, n]) => '<button type="button" data-aba="' + k + '" aria-pressed="' + (S.aba === k) + '">' + n + '</button>').join("") + '</div>'
    + '<input type="search" id="nt-q" class="sel" placeholder="' + (S.aba === "prod" ? "Produto, código ou fornecedor (ex.: tinta, plafon)" : "Número, fornecedor ou item") + '" value="' + esc(S.q) + '"></div>';
  if(S.aba === "notas"){
    const notas = A.d.notas.filter(n => !q || A.norm([n.numero, n.fornecedor, n.cnpj, n.obs, ...(n.itens || []).map(i => i.desc + " " + (i.codigo || ""))].join(" ")).includes(q)).sort((a, b) => String(b.data || "").localeCompare(String(a.data || "")));
    if(!A.d.notas.length) h += '<div class="empty"><b>Nenhuma nota lançada ainda.</b><br>Lance as notas fiscais e recibos de material e de serviço. Cada item pode ser rateado entre os serviços realizados, setores e áreas.</div>';
    h += notas.map(n => { const T = (n.itens || []).reduce((a, i) => a + A.itemTot(i), 0); const sem = (n.itens || []).filter(i => Math.abs((i.rateio || []).reduce((a, l) => a + A.num(l.pct), 0) - 100) > 0.5).length; const ab = S.aberta === n.id;
      return '<article class="ad-nota"><button type="button" class="ad-nota-h" data-ab="' + esc(n.id) + '" aria-expanded="' + ab + '"><span class="ic">' + A.P.icon("note") + '</span><span><b>' + esc((n.doc || "NF") + " " + (n.numero || "s/n") + " · " + (n.fornecedor || "")) + '</b><small>' + A.fd(n.data) + ' · ' + (n.itens || []).length + ' item(ns)' + ((n.arquivos || []).length ? ' · ' + n.arquivos.length + ' anexo(s)' : '') + '</small></span>'
        + (sem ? '<span class="ad-st t-atencao">' + sem + ' sem rateio</span>' : '<span class="ad-st t-ok">rateada</span>') + '<b class="v">' + A.brl(T) + '</b></button>'
        + (ab ? '<div class="ad-nota-c"><div class="tblw"><table class="dt"><thead><tr><th>Item</th><th class="n">Qtd</th><th class="n">Unitário</th><th class="n">Total</th><th>Para onde foi</th></tr></thead><tbody>'
          + (n.itens || []).map(i => '<tr><td>' + esc(i.desc) + (i.codigo ? ' <small>· ' + esc(i.codigo) + '</small>' : '') + '</td><td class="n">' + A.num(i.qtd).toLocaleString("pt-BR") + ' ' + esc(i.un || "") + '</td><td class="n">' + A.brl(A.num(i.vUnit)) + '</td><td class="n"><b>' + A.brl(A.itemTot(i)) + '</b></td><td>' + ((i.rateio || []).length ? i.rateio.map(l => '<small class="bl">' + A.str(A.num(l.pct)) + '% · ' + esc(destino(l, byId)) + '</small>').join("") : '<span class="at-t">Sem destino</span>') + '</td></tr>').join("") + '</tbody></table></div>'
          + ((n.arquivos || []).length ? '<div class="ad-tags">' + n.arquivos.map(a => '<a class="tag" href="' + esc(a.url) + '" target="_blank" rel="noopener">' + A.P.icon("link") + esc(a.nome || "Arquivo") + '</a>').join("") + '</div>' : '') + (n.obs ? '<p class="nota">' + esc(n.obs) + '</p>' : '')
          + '<div class="acoes"><button type="button" class="btn small" data-ednota="' + esc(n.id) + '">' + (ed ? 'Editar e ratear' : 'Ver detalhes') + '</button>' + (ed ? '<button type="button" class="btn small mau" data-delnota="' + esc(n.id) + '">Excluir</button>' : '') + '</div></div>' : '') + '</article>'; }).join("");
  } else {
    const itens = A.d.notas.flatMap(n => (n.itens || []).map(i => Object.assign({}, i, {nota: n, T: A.itemTot(i)}))).sort((a, b) => String(b.nota.data || "").localeCompare(String(a.nota.data || "")));
    const ach = itens.filter(i => !q || A.norm([i.desc, i.codigo, i.nota.fornecedor].join(" ")).includes(q)); const pr = ach.map(i => A.num(i.vUnit)).filter(Boolean);
    if(q && pr.length) h += A.kpis([{v: String(ach.length), n: "Compras encontradas"}, {v: A.brl(A.num(ach[0].vUnit)), n: "Último preço unitário", d: ach[0].un ? "por " + ach[0].un : ""}, {v: A.brl(Math.min(...pr)), n: "Menor preço"}, {v: A.brl(Math.max(...pr)), n: "Maior preço"}]);
    h += !itens.length ? '<div class="empty">Os produtos aparecem aqui conforme as notas forem lançadas. Depois é só buscar por nome, código ou fornecedor para ver preço, data e onde foi usado.</div>' : !ach.length ? '<div class="empty">Nenhum produto encontrado.</div>'
      : '<div class="tblw"><table class="dt"><thead><tr><th>Data</th><th>Produto</th><th>Fornecedor</th><th class="n">Qtd</th><th class="n">Unitário</th><th class="n">Total</th><th>Usado em</th></tr></thead><tbody>' + ach.slice(0, 200).map(i => '<tr><td>' + A.fd(i.nota.data) + '</td><td><b>' + esc(i.desc) + '</b>' + (i.codigo ? '<small class="bl">Cód. ' + esc(i.codigo) + '</small>' : '') + '</td><td>' + esc(i.nota.fornecedor || "") + '<small class="bl">' + esc((i.nota.doc || "NF") + " " + (i.nota.numero || "")) + '</small></td><td class="n">' + A.num(i.qtd).toLocaleString("pt-BR") + ' ' + esc(i.un || "") + '</td><td class="n">' + A.brl(A.num(i.vUnit)) + '</td><td class="n"><b>' + A.brl(i.T) + '</b></td><td>' + ((i.rateio || []).map(l => '<small class="bl">' + esc(destino(l, byId)) + '</small>').join("") || "—") + '</td></tr>').join("") + '</tbody></table></div>';
  }
  el.innerHTML = h;
  el.querySelectorAll("[data-aba]").forEach(b => b.onclick = () => { S.aba = b.dataset.aba; pintar(); });
  $("nt-q").oninput = e => { S.q = e.target.value; clearTimeout(S.t); S.t = setTimeout(() => { pintar(); const i = $("nt-q"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); };
  if($("nt-nova")) $("nt-nova").onclick = () => form(null);
  el.querySelectorAll("[data-ab]").forEach(b => b.onclick = () => { S.aberta = S.aberta === b.dataset.ab ? null : b.dataset.ab; pintar(); });
  el.querySelectorAll("[data-ednota]").forEach(b => b.onclick = () => form(A.d.notas.find(n => n.id === b.dataset.ednota)));
  el.querySelectorAll("[data-delnota]").forEach(b => b.onclick = () => { const n = A.d.notas.find(x => x.id === b.dataset.delnota); A.confirmar("A nota " + (n.numero || "") + " de " + (n.fornecedor || "") + " e o rateio dela serão removidos.", async () => { await A.excluir("notas", n.id); pintar(); }); });
}
function destino(l, byId){ const r = byId[l.servicoId]; return r ? A.curto(r) + " (" + (r.local || "") + ", " + A.mes3(r.mes) + ")" : [l.setor, l.local].filter(Boolean).join(" · ") || "Sem destino"; }

/* NF-e (XML): leitura exata dos itens */
function parseNFe(xml){
  const d = new DOMParser().parseFromString(xml, "application/xml"); const g = (el, t) => (el && el.getElementsByTagName(t)[0] && el.getElementsByTagName(t)[0].textContent.trim()) || "";
  const ide = d.getElementsByTagName("ide")[0], emit = d.getElementsByTagName("emit")[0], tot = d.getElementsByTagName("ICMSTot")[0], inf = d.getElementsByTagName("infNFe")[0];
  if(!emit || !d.getElementsByTagName("det").length) return null;
  const itens = [...d.getElementsByTagName("det")].map(det => { const p = det.getElementsByTagName("prod")[0]; const q = A.num(g(p, "qCom").replace(".", ",")) || 1; const t = A.num(g(p, "vProd").replace(".", ",")) - A.num(g(p, "vDesc").replace(".", ","));
    return {desc: g(p, "xProd"), codigo: g(p, "cProd"), un: g(p, "uCom"), qtd: q, vUnit: Math.round(t / q * 10000) / 10000, cat: "mat", rateio: []}; });
  const pag = {"01": "Dinheiro", "03": "Cartão de crédito", "04": "Cartão de débito", "15": "Boleto", "17": "PIX"}[g(d, "tPag")] || "";
  return {doc: "NF", numero: g(ide, "nNF"), serie: g(ide, "serie"), chave: ((inf && inf.getAttribute("Id")) || "").replace(/^NFe/, ""), fornecedor: g(emit, "xNome"), cnpj: g(emit, "CNPJ") || g(emit, "CPF"), data: (g(ide, "dhEmi") || g(ide, "dEmi")).slice(0, 10), total_inf: A.num(g(tot, "vNF").replace(".", ",")), pagamento: pag, itens};
}

function form(n){
  const ed = !A.DIR && A.pode.notas;
  const d = JSON.parse(JSON.stringify(Object.assign({doc: "NF", numero: "", fornecedor: "", cnpj: "", data: A.hoje(), mes: "", pagamento: "", total_inf: null, obs: "", arquivos: [], itens: [{desc: "", qtd: 1, vUnit: 0, cat: "mat", rateio: []}]}, n || {})));
  const svcOpts = mesRef => { const ref = mesRef || A.mesAtual(); const dist = m => Math.abs((+m.slice(0, 4) * 12 + +m.slice(5, 7)) - (+ref.slice(0, 4) * 12 + +ref.slice(5, 7)));
    return A.d.servicos.filter(r => r.mes).sort((a, b) => dist(a.mes) - dist(b.mes) || String(b.ini || "").localeCompare(String(a.ini || ""))).slice(0, 80); };
  const html = () => {
    const mesRef = d.mes || String(d.data || "").slice(0, 7), ops = svcOpts(mesRef), total = d.itens.reduce((a, i) => a + A.itemTot(i), 0);
    return '<h2>' + (n ? "Nota / recibo" : "Lançar nota fiscal ou recibo") + '</h2><form id="f-nota">'
      + (ed ? '<div class="ad-import"><b>Importar o XML da NF-e</b><span>Lê fornecedor, número, data e todos os itens na hora. PDF ou foto: preencha à mão e cole o link do arquivo em Anexos.</span><label class="btn small">' + A.P.icon("baixar") + ' Escolher XML<input type="file" id="nt-xml" accept=".xml" hidden></label><span class="msg" id="nt-imsg"></span></div>' : '')
      + '<div class="pac-bloco"><h3>Documento</h3>' + A.chips("doc", ["NF", "Recibo", "Cupom", "Outro"], d.doc) + '<div class="form-g">'
        + A.campo("Número", '<input data-n="numero" value="' + esc(d.numero || "") + '">') + A.campo("Data de emissão", '<input type="date" data-n="data" value="' + esc(d.data || "") + '">')
        + A.campo("Mês de referência", '<input type="month" data-n="mes" value="' + esc(mesRef) + '">', false, "Para os resultados") + A.campo("Valor total da nota", A.dinheiro("", d.total_inf, ' data-n="total_inf"'), false, "Para conferir com os itens")
        + A.campo("Fornecedor / emitente", '<input data-n="fornecedor" list="dl-prest" value="' + esc(d.fornecedor || "") + '">') + A.campo("CNPJ / CPF", '<input data-n="cnpj" value="' + esc(d.cnpj || "") + '">')
        + A.campo("Forma de pagamento", '<input data-n="pagamento" list="dl-pag" value="' + esc(d.pagamento || "") + '">') + '</div>'
        + '<div class="ad-anexos"><span class="rot">Anexos (link do Drive ou do arquivo)</span>' + (d.arquivos || []).map((a, i) => '<div class="ad-add"><input data-anome="' + i + '" placeholder="Nome" value="' + esc(a.nome || "") + '"><input data-aurl="' + i + '" placeholder="https://…" value="' + esc(a.url || "") + '">' + (ed ? '<button type="button" class="ad-ic" data-adel="' + i + '" aria-label="Tirar anexo">×</button>' : '<a href="' + esc(a.url) + '" target="_blank" rel="noopener">abrir</a>') + '</div>').join("") + (ed ? '<button type="button" class="btn small ghost" id="nt-addarq">+ Anexo</button>' : '') + '</div></div>'
      + '<div class="pac-bloco"><h3>Itens e rateio</h3><p class="nota">Para cada item, diga para onde vai o custo: um ou vários <b>serviços realizados</b> (o custo entra no serviço, com o setor e a área dele) ou direto para um <b>setor / área</b>.</p>'
        + d.itens.map((it, i) => itemHtml(it, i, ops, i > 0 ? d.itens[i - 1] : null, ed)).join("")
        + (ed ? '<button type="button" class="btn small" id="nt-additem">+ Adicionar item</button>' : '')
        + '<div class="ad-nt-tot">Itens: <b>' + A.brl(total) + '</b>' + (A.num(d.total_inf) && Math.abs(A.num(d.total_inf) - total) > 0.05 ? '<small class="at-t">Diferença de ' + A.brl(A.num(d.total_inf) - total) + ' para o total da nota (frete, desconto ou item faltando)</small>' : '') + '</div></div>'
      + '<div class="pac-bloco"><h3>Observações</h3><textarea data-n="obs" rows="2" style="width:100%">' + esc(d.obs || "") + '</textarea></div>'
      + (ed ? '<div class="pac-rodape acoes"><button class="btn primary">Salvar nota</button><button type="button" class="btn" data-fechar>Cancelar</button><span class="msg" id="nt-msg"></span></div>' : '') + '</form>';
  };
  const ler = () => { const f = $("f-nota"); if(!f) return;
    f.querySelectorAll("[data-n]").forEach(i => d[i.dataset.n] = i.dataset.n === "total_inf" ? (i.value.trim() ? A.num(i.value) : null) : i.value);
    d.doc = A.lerChips(f, "doc") || d.doc;
    (d.arquivos || []).forEach((a, i) => { const n1 = f.querySelector('[data-anome="' + i + '"]'), u = f.querySelector('[data-aurl="' + i + '"]'); if(n1) a.nome = n1.value; if(u) a.url = u.value; });
    f.querySelectorAll("[data-it]").forEach(box => { const it = d.itens[+box.dataset.it];
      box.querySelectorAll("[data-ik]").forEach(i => it[i.dataset.ik] = ["qtd", "vUnit"].includes(i.dataset.ik) ? A.num(i.value) : i.value);
      it.cat = A.lerChips(box, "cat" + box.dataset.it) || it.cat;
      box.querySelectorAll("[data-rl]").forEach(r => { const l = it.rateio[+r.dataset.rl]; r.querySelectorAll("[data-rk]").forEach(i => l[i.dataset.rk] = i.dataset.rk === "pct" ? A.num(i.value) : i.value); }); }); };
  const repintar = () => { ler(); const sc = $("dlg").querySelector(".dlg").scrollTop; A.abrir(html()); $("dlg").querySelector(".dlg").scrollTop = sc; ligar(); };
  const ligar = () => {
    const f = $("f-nota"); if(!ed){ f.querySelectorAll("input,select,textarea,.chip").forEach(i => i.disabled = true); return; }
    f.addEventListener("change", e => { if(e.target.matches('[data-n="mes"],[data-n="data"],[data-ik="qtd"],[data-ik="vUnit"],[data-rk="pct"],[data-n="total_inf"]')) repintar(); });
    $("nt-additem").onclick = () => { ler(); d.itens.push({desc: "", qtd: 1, vUnit: 0, cat: "mat", rateio: []}); repintar(); };
    $("nt-addarq").onclick = () => { ler(); d.arquivos = (d.arquivos || []).concat([{nome: "", url: ""}]); repintar(); };
    f.querySelectorAll("[data-adel]").forEach(b => b.onclick = () => { ler(); d.arquivos.splice(+b.dataset.adel, 1); repintar(); });
    f.querySelectorAll("[data-it]").forEach(box => { const i = +box.dataset.it, it = () => d.itens[i];
      const on = (sel, fn) => { const b = box.querySelector(sel); if(b) b.onclick = () => { ler(); fn(); repintar(); }; };
      on("[data-idel]", () => d.itens.splice(i, 1));
      on("[data-addsrv]", () => it().rateio.push({modo: "srv", servicoId: "", pct: it().rateio.length ? 0 : 100}));
      on("[data-addset]", () => it().rateio.push({modo: "area", setor: "", local: "", pct: it().rateio.length ? 0 : 100}));
      on("[data-igual]", () => { const n1 = it().rateio.length; const b = Math.floor(10000 / n1) / 100; it().rateio.forEach((l, k) => l.pct = k === n1 - 1 ? Math.round((100 - b * (n1 - 1)) * 100) / 100 : b); });
      on("[data-ant]", () => it().rateio = JSON.parse(JSON.stringify(d.itens[i - 1].rateio)));
      on("[data-todos]", () => d.itens.forEach(o => o.rateio = JSON.parse(JSON.stringify(it().rateio))));
      box.querySelectorAll("[data-rdel]").forEach(b => b.onclick = () => { ler(); it().rateio.splice(+b.dataset.rdel, 1); repintar(); }); });
    $("nt-xml").onchange = async e => { const file = e.target.files[0]; if(!file) return; const x = parseNFe(await file.text());
      if(!x){ $("nt-imsg").textContent = "Esse XML não tem o formato de NF-e."; return; }
      ler(); const vazio = d.itens.length === 1 && !d.itens[0].desc && !A.num(d.itens[0].vUnit);
      Object.keys(x).forEach(k => { if(k !== "itens" && (!d[k] || k === "data")) d[k] = x[k]; }); d.itens = vazio ? x.itens : d.itens.concat(x.itens);
      repintar(); $("nt-imsg").textContent = "Li " + x.itens.length + " item(ns). Confira e defina o destino de cada um."; };
    f.onsubmit = async ev => { ev.preventDefault(); ler();
      if(!(String(d.fornecedor || "").trim() || String(d.numero || "").trim())){ $("nt-msg").textContent = "Informe o fornecedor ou o número da nota."; return; }
      if(!d.itens.some(i => String(i.desc || "").trim())){ $("nt-msg").textContent = "Inclua ao menos um item."; return; }
      const obj = {doc: d.doc, numero: String(d.numero || "").trim() || null, serie: d.serie || null, chave: d.chave || null, fornecedor: String(d.fornecedor || "").trim() || null, cnpj: d.cnpj || null, data: d.data || null, mes: d.mes || String(d.data || "").slice(0, 7) || null,
        pagamento: d.pagamento || null, total_inf: d.total_inf, obs: d.obs || null, arquivos: (d.arquivos || []).filter(a => String(a.url || "").trim()).map(a => ({nome: String(a.nome || "").trim() || "Arquivo", url: a.url.trim()})),
        itens: d.itens.filter(i => String(i.desc || "").trim() || A.itemTot(i)).map(i => ({desc: String(i.desc || "").trim(), codigo: i.codigo || "", un: i.un || "", qtd: A.num(i.qtd), vUnit: A.num(i.vUnit), cat: i.cat || "mat",
          rateio: (i.rateio || []).filter(l => A.num(l.pct) && (l.servicoId || l.setor || l.local)).map(l => l.modo === "srv" || l.servicoId ? {servicoId: l.servicoId, pct: A.num(l.pct)} : {setor: l.setor || "", local: String(l.local || "").trim(), pct: A.num(l.pct)})}))};
      try{ if(n) await A.atualizar("notas", n.id, obj); else await A.salvar("notas", obj); A.fechar(); A.toast("Nota salva"); pintar(); }catch(e){ $("nt-msg").textContent = "Não salvou: " + A.erro(e); } };
  };
  d.itens.forEach(it => (it.rateio || []).forEach(l => l.modo = l.servicoId ? "srv" : (l.modo || "area")));
  A.abrir(html()); ligar();
}
function itemHtml(it, i, ops, prev, ed){
  const T = A.itemTot(it), soma = (it.rateio || []).reduce((a, l) => a + A.num(l.pct), 0); const okR = Math.abs(soma - 100) <= 0.5;
  const sel = l => { const extra = l.servicoId && !ops.some(r => r.id === l.servicoId) ? A.d.servicos.filter(r => r.id === l.servicoId) : [];
    return '<select data-rk="servicoId" class="sel"><option value="">Escolha o serviço realizado…</option>' + extra.concat(ops).map(r => '<option value="' + esc(r.id) + '"' + (r.id === l.servicoId ? " selected" : "") + '>' + esc(A.mesCurto(r.mes) + " · " + (r.local || "") + " · " + String(r.problema || (r.servico || "").split(/\n| \/ |, /)[0] || "serviço").slice(0, 60)) + '</option>').join("") + '</select>'; };
  return '<div class="ad-item" data-it="' + i + '"><div class="ad-item-g">' + A.campo("Item " + (i + 1), '<input data-ik="desc" value="' + esc(it.desc || "") + '" placeholder="Ex.: Tinta acrílica branco neve 18 L">')
    + A.campo("Un.", '<input data-ik="un" value="' + esc(it.un || "") + '" placeholder="UN">') + A.campo("Qtd", '<input data-ik="qtd" inputmode="decimal" value="' + esc(A.str(A.num(it.qtd)) || "1") + '">')
    + A.campo("Valor unitário", A.dinheiro("", it.vUnit, ' data-ik="vUnit"')) + (ed ? '<button type="button" class="ad-ic" data-idel aria-label="Tirar item">×</button>' : '') + '</div>'
    + '<div class="ad-item-r">' + A.chips("cat" + i, [["mat", "Material"], ["mo", "Mão de obra / serviço"]], it.cat || "mat") + '<b>Total ' + A.brl(T) + '</b></div>'
    + '<div class="ad-rat"><div class="ad-rat-h"><b>Para onde vai o custo deste item</b><span class="' + (!(it.rateio || []).length ? "at-t" : okR ? "ok-t" : "mau-t") + '">' + (!(it.rateio || []).length ? "Sem destino ainda" : okR ? "100% rateado" : "Rateado " + A.str(soma) + "% (falta " + A.str(Math.round((100 - soma) * 100) / 100) + "%)") + '</span></div>'
      + (it.rateio || []).map((l, j) => '<div class="ad-rat-l" data-rl="' + j + '">' + (l.modo === "srv" ? sel(l) : '<span class="dupla"><select data-rk="setor" class="sel">' + A.opts(A.SETORES, l.setor, "Setor…") + '</select><input data-rk="local" list="dl-locais" placeholder="Área / local" value="' + esc(l.local || "") + '"></span>')
        + '<span class="pct"><input data-rk="pct" inputmode="decimal" value="' + esc(A.str(A.num(l.pct)) || "0") + '"><i>%</i></span><small>' + A.brl(T * A.num(l.pct) / 100) + '</small>' + (ed ? '<button type="button" class="ad-ic" data-rdel="' + j + '" aria-label="Tirar destino">×</button>' : '') + '</div>').join("")
      + (ed ? '<div class="ad-rat-b"><button type="button" class="btn small" data-addsrv>+ Serviço realizado</button><button type="button" class="btn small" data-addset>+ Setor / área</button>' + ((it.rateio || []).length > 1 ? '<button type="button" class="btn small ghost" data-igual>Dividir igualmente</button>' : '')
        + (prev && (prev.rateio || []).length ? '<button type="button" class="btn small ghost" data-ant>Igual ao item anterior</button>' : '') + ((it.rateio || []).length ? '<button type="button" class="btn small ghost" data-todos>Usar em todos os itens</button>' : '') + '</div>' : '') + '</div></div>';
}
})();
