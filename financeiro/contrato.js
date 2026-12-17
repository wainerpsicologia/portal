/* Ficha do contrato do Cora Wainer (janela reutilizável).
   Usada em Financeiro › Contratos e títulos, Títulos a receber, Contas a Receber e na ficha do aluno (cora/#aluno/...).
   FinContrato.abrir({contrato: "CTR-..."})  → contrato com todas as parcelas, pagamentos e renegociações
   FinContrato.abrir({titulo: "ASAAS-..."})  → abre o contrato do título; título sem contrato mostra os contratos do aluno para ligar
   FinContrato.aluno(caixa, {cpf, aluno})    → monta, dentro de outra tela, a lista de contratos do aluno (cada um abre a ficha)
   Dados: RPCs fin_contrato_detalhe, fin_aluno_contratos e fin_vincular_titulo (supabase/sql/fin_contratos.sql). */
(function(){
"use strict";
const P = window.Portal; if(!P || window.FinContrato) return;
const sb = P.sb, esc = P.esc;
const base = (() => { const s = document.querySelector('script[src*="financeiro/contrato.js"]'); return s ? s.getAttribute("src").replace(/financeiro\/contrato\.js.*$/, "") : "../../"; })();
const brl = v => (Number(v) || 0).toLocaleString("pt-BR", {style: "currency", currency: "BRL"});
const dt = d => d ? String(d).slice(0, 10).split("-").reverse().join("/") : "—";
const tom = s => /vencid|inadimpl|divergên|chargeback|estorn/i.test(s || "") ? "r" : /a vencer|andamento|aberto|ativa/i.test(s || "") ? "a" : /pago|quitad|recebid|conclu/i.test(s || "") ? "v" : "";
const pill = s => s ? '<span class="fc-p ' + tom(s) + '">' + esc(s) + '</span>' : "";
let EU = null, perms = [];
async function eu(){ if(EU) return; try{ EU = await P.eu(); perms = (EU && EU.ativo && EU.permissoes) || []; }catch(_){ EU = {}; } }
const podeAluno = () => P.tem(perms, "educacional.alunos");

const CSS = `
#fc-dlg{width:min(980px,96vw);max-height:92vh;padding:0;border:1px solid var(--line);border-radius:22px;background:var(--surface);color:var(--ink)}
#fc-dlg::backdrop{background:rgba(10,30,28,.45)}
.fc{padding:22px 24px 20px;font-family:"Mona Sans","Segoe UI",system-ui,sans-serif}
.fc-cab{display:flex;gap:14px;justify-content:space-between;align-items:flex-start}
.fc-cab h2{margin:0;font-size:21px;line-height:1.25}
.fc-sub{margin:4px 0 0;color:var(--muted);font-size:13.5px}
.fc-x{all:unset;cursor:pointer;width:34px;height:34px;border-radius:10px;display:grid;place-items:center;font-size:22px;color:var(--muted);background:var(--sunken,#f3efe7);flex:none}
.fc-x:hover{color:var(--ink)}
.fc-tags{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 0}
.fc-p{display:inline-block;padding:2px 9px;border-radius:99px;font-size:11.5px;font-weight:800;background:var(--sunken,#f3efe7);color:var(--muted);white-space:nowrap}
.fc-p.r{background:var(--rose-soft,#f6e1da);color:var(--rose,#a8473a)}.fc-p.a{background:var(--amber-soft,#f8ecd2);color:var(--amber,#9a6a12)}.fc-p.v{background:var(--teal-soft,#dcefe9);color:var(--teal,#1f7a62)}
.fc-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:16px 0 6px}
.fc-k div{border:1px solid var(--line);border-radius:14px;padding:10px 12px;background:var(--surface-2,#fbf9f4)}
.fc-k span{display:block;font-size:12px;font-weight:700;color:var(--muted)}.fc-k b{font-size:19px;font-variant-numeric:tabular-nums}.fc-k small{display:block;font-size:11.5px;color:var(--muted)}
.fc-k .r b{color:var(--rose,#a8473a)}.fc-k .v b{color:var(--teal,#1f7a62)}
.fc h3{font-size:13px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);margin:20px 0 8px}
.fc-kv{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px 18px;margin:0;font-size:13.5px}
.fc-kv dt{font-size:11.5px;font-weight:700;color:var(--muted)}.fc-kv dd{margin:1px 0 0;overflow-wrap:anywhere}
.fc a{color:var(--accent)}
.fc-bar{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px}
.fc-ch{all:unset;cursor:pointer;padding:5px 11px;border-radius:99px;border:1px solid var(--line);font-size:12.5px;font-weight:700;color:var(--muted)}
.fc-ch[aria-pressed="true"]{background:var(--accent);border-color:var(--accent);color:#fff}
.fc-t{width:100%;border-collapse:collapse;font-size:13.5px}
.fc-t th{text-align:left;font-size:11.5px;color:var(--muted);font-weight:700;padding:6px 8px;border-bottom:1px solid var(--line)}
.fc-t td{padding:8px;border-bottom:1px solid var(--line);vertical-align:top}
.fc-t .n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.fc-t small{display:block;color:var(--muted);font-size:11.5px}
.fc-t small.sm{display:none}
.fc-t tr.fc-lin{cursor:pointer}.fc-t tr.fc-lin:hover td{background:var(--surface-2,#fbf9f4)}
.fc-t tr.fc-det td{background:var(--surface-2,#fbf9f4);font-size:12.5px}
.fc-t tr.fc-v td:first-child{box-shadow:inset 3px 0 0 var(--rose,#a8473a)}
.fc-tw{overflow-x:auto;border:1px solid var(--line);border-radius:14px}
.fc-vazio{color:var(--muted);font-size:13.5px;padding:10px 0}
.fc-av{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:12px;background:var(--amber-soft,#f8ecd2);font-size:13.5px;margin:12px 0 0}
.fc-btn{border:1px solid var(--line-strong,#cfc8ba);background:var(--surface);border-radius:10px;padding:7px 12px;font:inherit;font-weight:700;cursor:pointer;color:var(--ink);text-decoration:none;display:inline-block}
.fc-btn:hover{border-color:var(--accent)}.fc-btn.pri{background:var(--accent);border-color:var(--accent);color:#fff}
.fc-btn:disabled{opacity:.55;cursor:default}
.fc-pe{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin-top:18px}
.fc-cand{display:flex;flex-direction:column;gap:8px}
.fc-cand>div{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:space-between;border:1px solid var(--line);border-radius:12px;padding:10px 12px}
.fc-cand>div.s{border-color:var(--accent);background:var(--accent-soft,#e3f0ec)}
.fc-cand b{font-size:14px}.fc-cand small{display:block;color:var(--muted);font-size:12px}
.fc-ou{display:flex;flex-direction:column;gap:6px}
.fc-ou button{all:unset;cursor:pointer;display:flex;justify-content:space-between;gap:10px;padding:8px 10px;border:1px solid var(--line);border-radius:10px;font-size:13px}
.fc-ou button:hover{border-color:var(--accent)}
.fc-al{display:flex;flex-direction:column;gap:6px}
.fc-al button{all:unset;box-sizing:border-box;cursor:pointer;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;padding:9px 11px;border:1px solid var(--line);border-radius:12px;font-size:13px;width:100%}
.fc-al button:hover{border-color:var(--accent)}
.fc-al small{color:var(--muted);font-size:11.5px}
.fc-al .n{text-align:right;font-variant-numeric:tabular-nums;font-weight:700}
@media (max-width:640px){.fc-t small.sm{display:block}.fc-t td,.fc-t th{padding:7px 6px}.fc{padding:16px 14px}.fc-k{grid-template-columns:1fr 1fr}.fc-t .hm{display:none}.fc-cab h2{font-size:18px}}
`;
function dlg(){
  let d = document.getElementById("fc-dlg"); if(d) return d;
  const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  d = document.createElement("dialog"); d.id = "fc-dlg"; d.setAttribute("aria-label", "Contrato"); document.body.appendChild(d);
  d.addEventListener("click", e => { if(e.target === d) d.close(); });
  return d;
}
const S = {filtro: "todos", aberto: null, hist: []};

async function abrir(o){
  await eu();
  const d = dlg(); d.innerHTML = '<div class="fc"><p class="fc-vazio">Carregando…</p></div>'; if(!d.open) d.showModal();
  if(o.contrato && S.atual && S.atual !== o.contrato && !o.voltar) S.hist.push(S.atual);
  const {data, error} = await sb.rpc("fin_contrato_detalhe", {p_contrato: o.contrato || null, p_titulo: o.titulo || null});
  if(error){ d.innerHTML = '<div class="fc"><div class="fc-cab"><h2>Não consegui abrir</h2><button class="fc-x" type="button" data-fc-x aria-label="Fechar">×</button></div><p>' + esc(error.message) + '</p></div>'; return; }
  S.filtro = "todos"; S.aberto = null; S.dados = data;
  if(data.solto){ S.atual = null; pintarSolto(data); } else { S.atual = data.contrato.IDContrato; pintar(data); }
  d.scrollTop = 0;
}

function cabAluno(a){
  if(!a) return '<span>Aluno não encontrado no Cora</span>';
  const nome = esc(a.nome || a.IDAluno);
  return (podeAluno() ? '<a href="' + base + 'cora/#aluno/' + encodeURIComponent(a.IDAluno) + '" target="_blank" rel="noopener">' + nome + ' ↗</a>' : nome) + (a.cpf ? ' · ' + esc(a.cpf) : '');
}
function pintar(D){
  const c = D.contrato, T = D.totais || {}, a = D.aluno, d = dlg();
  const tits = D.titulos || [];
  const f = S.filtro, l = tits.filter(t => f === "todos" || (f === "abertos" ? /a vencer|vencido/i.test(t.estado) : f === "vencidos" ? t.estado === "Vencido" : f === "pagos" ? t.estado === "Pago" : !/a vencer|vencido|pago/i.test(t.estado)));
  const cnt = k => tits.filter(t => k === "abertos" ? /a vencer|vencido/i.test(t.estado) : k === "vencidos" ? t.estado === "Vencido" : k === "pagos" ? t.estado === "Pago" : !/a vencer|vencido|pago/i.test(t.estado)).length;
  const ch = (k, n, x) => '<button type="button" class="fc-ch" data-fc-f="' + k + '" aria-pressed="' + (f === k) + '">' + n + ' (' + x + ')</button>';
  const kv = [["Contrato", c.IDContrato], ["Matrícula", c["IDMatrícula"] + (D.matricula ? " · " + (D.matricula.status || "") : "")], ["Data do contrato", dt(c.DataContrato)], ["Venda", [c.DataVenda ? dt(c.DataVenda) : "", c.ConsultorVenda, c.CanalVenda].filter(Boolean).join(" · ")],
    ["Item vendido", c.ItemVendido], ["Forma de pagamento", c.FormaPagamentoVenda || c.MetodoPagamentoPipedrive], ["Parcelas", c.QuantidadeParcelas ? c.QuantidadeParcelas + "x" + (c.ValorParcelaPadrao ? " de " + brl(c.ValorParcelaPadrao) : "") : ""],
    ["Taxa de matrícula", c.ValorTaxaMatricula ? brl(c.ValorTaxaMatricula) + (c.SituacaoTaxaMatricula ? " · " + c.SituacaoTaxaMatricula : "") : ""], ["Origem", c.OrigemContrato], ["Gateways", c.GatewaysUtilizados],
    ["Nº no Sophia", c.NumeroContratoSophia], ["Renegociações", c.QtdRenegociacoes ? c.QtdRenegociacoes + " (" + (c.QtdParcelasRenegociadas || 0) + " parcelas)" : ""]].filter(([, v]) => v && String(v).trim());
  const links = [c.IDNegocioPipedrive ? '<a href="https://wainerpsicologiacognitiva.pipedrive.com/deal/' + encodeURIComponent(c.IDNegocioPipedrive) + '" target="_blank" rel="noopener">Negócio no Pipedrive ↗</a>' : "",
    c.LinkContratoAssinado ? '<a href="' + esc(c.LinkContratoAssinado) + '" target="_blank" rel="noopener">Contrato assinado' + (c.DataContratoAssinado ? " em " + dt(c.DataContratoAssinado) : "") + ' ↗</a>' : ""].filter(Boolean);
  const difAberto = Math.abs((Number(c.ValorEmAberto) || 0) - (Number(T.aberto) || 0)) > 1;
  d.innerHTML = '<div class="fc"><div class="fc-cab"><div>' + (S.hist.length ? '<button class="fc-btn" type="button" data-fc-voltar style="padding:3px 10px;margin-bottom:8px">‹ Contrato anterior</button>' : '')
    + '<h2>' + esc(D.curso || c.ItemVendido || c.IDCurso || "Contrato") + '</h2><p class="fc-sub">' + [esc(D.turma || ""), cabAluno(a)].filter(Boolean).join(" · ") + '</p>'
    + '<div class="fc-tags">' + pill(c.StatusContrato) + (c.SituacaoFinanceira && c.SituacaoFinanceira !== c.StatusContrato ? pill(c.SituacaoFinanceira) : "") + (D.matricula ? pill("Matrícula " + (D.matricula.status || "").toLowerCase()) : "") + (c.PossuiRenegociacao === "Sim" ? pill("Renegociado") : "") + '</div></div>'
    + '<button class="fc-x" type="button" data-fc-x aria-label="Fechar">×</button></div>'
    + '<div class="fc-k"><div><span>Contratado</span><b>' + brl(c.ValorContratado) + '</b>' + (c.QuantidadeParcelas ? '<small>' + c.QuantidadeParcelas + ' parcelas</small>' : '') + '</div>'
    + '<div class="v"><span>Recebido</span><b>' + brl(T.recebido) + '</b><small>pelas parcelas pagas</small></div>'
    + '<div><span>Em aberto</span><b>' + brl(T.aberto) + '</b><small>' + (T.proximo ? 'próxima em ' + dt(T.proximo) : 'sem parcela a vencer') + '</small></div>'
    + '<div class="' + (T.vencido > 0 ? 'r' : '') + '"><span>Vencido</span><b>' + brl(T.vencido) + '</b><small>' + (T.n_vencido || 0) + (T.n_vencido === 1 ? ' parcela' : ' parcelas') + '</small></div></div>'
    + (difAberto ? '<p class="fc-sub">No cadastro do contrato o em aberto está ' + brl(c.ValorEmAberto) + '; os valores acima são somados das parcelas agora. O contrato é recalculado toda madrugada.</p>' : '')
    + (c.MotivoStatusContrato || c.DetalheDivergencia ? '<div class="fc-av"><b>!</b><div>' + esc([c.MotivoStatusContrato, c.DetalheDivergencia].filter(Boolean).join(" · ")) + '</div></div>' : '')
    + '<h3>Dados do contrato</h3><dl class="fc-kv">' + kv.map(([k, v]) => '<div><dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd></div>').join("") + (links.length ? '<div><dt>Links</dt><dd>' + links.join("<br>") + '</dd></div>' : '') + '</dl>'
    + '<h3>Parcelas (' + tits.length + ')</h3>'
    + (tits.length ? '<div class="fc-bar">' + ch("todos", "Todas", tits.length) + ch("abertos", "Em aberto", cnt("abertos")) + ch("vencidos", "Vencidas", cnt("vencidos")) + ch("pagos", "Pagas", cnt("pagos")) + (cnt("outros") ? ch("outros", "Renegociadas, baixadas e outras", cnt("outros")) : "") + '</div>'
      + '<div class="fc-tw"><table class="fc-t"><thead><tr><th>Vencimento</th><th class="hm">Parcela</th><th class="n">Valor</th><th class="n">Pago</th><th>Situação</th><th class="hm">Origem</th></tr></thead><tbody>'
      + (l.map(t => {
          const aberto = S.aberto === t.IDTitulo, pg = t.pagamentos || [];
          return '<tr class="fc-lin' + (t.estado === "Vencido" ? " fc-v" : "") + '" data-fc-t="' + esc(t.IDTitulo) + '" aria-expanded="' + aberto + '"><td>' + dt(t.DataVencimento) + (t.NumeroParcela && t.TotalParcelas ? '<small class="sm">' + esc(t.NumeroParcela) + ' de ' + esc(t.TotalParcelas) + '</small>' : '') + '</td><td class="hm">' + esc(t.Descricao || "Parcela") + (t.NumeroParcela && t.TotalParcelas ? '<small>' + esc(t.NumeroParcela) + ' de ' + esc(t.TotalParcelas) + '</small>' : '') + '</td>'
            + '<td class="n">' + brl(t.ValorPrevisto) + '</td><td class="n">' + (t.DataRecebimento || Number(t.ValorRecebido) > 0 ? brl(t.ValorRecebido) + '<small>' + dt(t.DataRecebimento) + '</small>' : '—') + '</td><td>' + pill(t.estado) + '</td>'
            + '<td class="hm">' + esc(t.Origem || "") + '<small>' + esc([t.GatewayCobranca, t.FormaPagamento || t.MeioRecebimento].filter(Boolean).join(" · ")) + '</small></td></tr>'
            + (aberto ? '<tr class="fc-det"><td colspan="6"><b>Pagamentos:</b> ' + (pg.length ? pg.map(p => dt(p.data) + ' · ' + brl(p.valor) + ' · ' + esc([p.forma, p.origem, p.status].filter(Boolean).join(" · ")) + (p.extrato ? ' · extrato: ' + esc(p.extrato) : '')).join("<br>") : 'nenhum registrado')
              + '<br><b>Título:</b> ' + esc(t.IDTitulo) + (t.NumeroTituloSophia ? ' · Sophia ' + esc(t.NumeroTituloSophia) : '') + (t.IDCobrancaAsaas ? ' · Asaas ' + esc(t.IDCobrancaAsaas) : '') + (t.IDTransacaoPagarme ? ' · Pagar.me ' + esc(t.IDTransacaoPagarme) : '')
              + (t.SituacaoOriginal && t.SituacaoOriginal !== t.estado ? ' · situação no Cora: ' + esc(t.SituacaoOriginal) : '') + (t.PapelRenegociacao ? ' · ' + esc(t.PapelRenegociacao) + ' da renegociação ' + esc(t.IDRenegociacao || "") : '') + '</td></tr>' : '');
        }).join("") || '<tr><td colspan="6" class="fc-vazio">Nenhuma parcela nesse filtro.</td></tr>') + '</tbody></table></div><p class="fc-sub">Toque numa parcela para ver os pagamentos e os códigos dela.</p>'
      : '<p class="fc-vazio">Este contrato não tem parcelas no Cora.</p>')
    + ((D.renegociacoes || []).length ? '<h3>Renegociações</h3><div class="fc-tw"><table class="fc-t"><thead><tr><th>Data</th><th>Nº</th><th class="n">Antes</th><th class="n">Depois</th><th>Situação</th><th class="hm">Observação</th></tr></thead><tbody>'
      + D.renegociacoes.map(r => '<tr><td>' + dt(r.DataRenegociacao) + '</td><td>' + esc(r.NumeroRenegociacao || "") + '</td><td class="n">' + brl(r.ValorOriginal) + '<small>' + (r.QtdTitulosOriginais || 0) + ' parcelas</small></td><td class="n">' + brl(r.ValorNovosTitulos) + '<small>' + (r.QtdNovosTitulos || 0) + ' parcelas</small></td><td>' + pill(r.StatusRenegociacao) + '</td><td class="hm">' + esc(r.Observacao || "") + '</td></tr>').join("") + '</tbody></table></div>' : '')
    + (D.soltos ? '<div class="fc-av"><b>!</b><div>Este aluno tem <b>' + D.soltos + (D.soltos === 1 ? ' título' : ' títulos') + ' sem contrato</b> no Cora. <a href="' + base + 'financeiro/contratos/#soltos?q=' + encodeURIComponent((a && a.cpf) || "") + '">Ver e ligar ao contrato certo ›</a></div></div>' : '')
    + ((D.outros || []).length ? '<h3>Outros contratos do aluno</h3><div class="fc-ou">' + D.outros.map(o => '<button type="button" data-fc-c="' + esc(o.IDContrato) + '"><span><b>' + esc(o.curso || o.item || o.IDContrato) + '</b> ' + pill(o.status) + '</span><span>' + (Number(o.vencido) > 0 ? '<b style="color:var(--rose,#a8473a)">' + brl(o.vencido) + ' vencido</b>' : Number(o.aberto) > 0 ? brl(o.aberto) + ' em aberto' : '') + '</span></button>').join("") + '</div>' : '')
    + '<div class="fc-pe">' + (podeAluno() && a ? '<a class="fc-btn" href="' + base + 'cora/#aluno/' + encodeURIComponent(a.IDAluno) + '" target="_blank" rel="noopener">Ficha do aluno ↗</a>' : '')
    + (P.tem(perms, "financeiro.receber") && location.pathname.indexOf("/financeiro/receber/") < 0 ? '<a class="fc-btn" href="' + base + 'financeiro/receber/">Contas a Receber</a>' : '')
    + '<button class="fc-btn pri" type="button" data-fc-x>Fechar</button></div></div>';
}

function pintarSolto(D){
  const t = D.titulo, a = D.aluno, d = dlg(), cand = D.candidatos || [];
  const melhor = cand.length && cand[0].pontos >= 2 && (!cand[1] || cand[1].pontos < cand[0].pontos) ? cand[0].IDContrato : null;
  d.innerHTML = '<div class="fc"><div class="fc-cab"><div><h2>Título sem contrato</h2><p class="fc-sub">' + cabAluno(a) + '</p><div class="fc-tags">' + pill(t.estado) + pill(t.Origem) + (t.IDContrato ? pill("contrato " + t.IDContrato + " não existe mais") : "") + '</div></div>'
    + '<button class="fc-x" type="button" data-fc-x aria-label="Fechar">×</button></div>'
    + '<div class="fc-k"><div><span>Vencimento</span><b>' + dt(t.DataVencimento) + '</b></div><div class="' + (t.estado === "Vencido" ? "r" : "") + '"><span>Valor</span><b>' + brl(t.ValorPrevisto) + '</b></div><div class="v"><span>Pago</span><b>' + (Number(t.ValorRecebido) > 0 ? brl(t.ValorRecebido) : "—") + '</b><small>' + (t.DataRecebimento ? dt(t.DataRecebimento) : "") + '</small></div></div>'
    + '<dl class="fc-kv"><div><dt>Descrição</dt><dd>' + esc(t.Descricao || "—") + '</dd></div><div><dt>Título</dt><dd>' + esc(t.IDTitulo) + (t.IDCobrancaAsaas ? '<br>Asaas ' + esc(t.IDCobrancaAsaas) : '') + (t.NumeroTituloSophia ? '<br>Sophia ' + esc(t.NumeroTituloSophia) : '') + '</dd></div>'
    + '<div><dt>Forma</dt><dd>' + esc([t.GatewayCobranca, t.FormaPagamento || t.MeioRecebimento].filter(Boolean).join(" · ") || "—") + '</dd></div><div><dt>Pagamentos</dt><dd>' + ((D.pagamentos || []).map(p => dt(p.DataPagamento) + ' · ' + brl(p.ValorPago)).join("<br>") || "nenhum") + '</dd></div></dl>'
    + '<h3>Contratos deste aluno</h3>'
    + (cand.length ? '<p class="fc-sub" style="margin:-2px 0 8px">' + (melhor ? 'O destacado é o mais provável (vencimento no período do contrato e valor igual à parcela). Confira antes de ligar.' : 'Nenhum contrato se destaca: confira curso, data e valor da parcela antes de ligar.') + '</p>'
      + '<div class="fc-cand">' + cand.map(c => '<div class="' + (c.IDContrato === melhor ? "s" : "") + '"><div><b>' + esc(c.curso || c.item || c.IDContrato) + '</b> ' + pill(c.status) + '<small>' + esc([c.turma, c.data ? "contrato de " + dt(c.data) : "", c.parcela ? "parcela " + brl(c.parcela) : "", c.IDContrato].filter(Boolean).join(" · ")) + '</small></div>'
        + '<span style="display:flex;gap:6px"><button class="fc-btn" type="button" data-fc-c="' + esc(c.IDContrato) + '">Ver</button>' + (D.pode_vincular ? '<button class="fc-btn' + (c.IDContrato === melhor ? " pri" : "") + '" type="button" data-fc-lig="' + esc(c.IDContrato) + '">Ligar a este</button>' : '') + '</span></div>').join("") + '</div>'
      + (D.pode_vincular ? '' : '<p class="fc-sub">Quem administra o Contas a Receber pode ligar o título ao contrato certo.</p>')
      : '<p class="fc-vazio">Este aluno não tem nenhum contrato no Cora. O contrato precisa ser criado no Cora antes de ligar o título.</p>')
    + '<div class="fc-pe">' + (podeAluno() && a ? '<a class="fc-btn" href="' + base + 'cora/#aluno/' + encodeURIComponent(a.IDAluno) + '" target="_blank" rel="noopener">Ficha do aluno ↗</a>' : '') + '<button class="fc-btn pri" type="button" data-fc-x>Fechar</button></div></div>';
}

async function ligar(idContrato, btn){
  const t = S.dados && S.dados.titulo; if(!t) return;
  if(btn.dataset.ok !== "1"){ btn.dataset.ok = "1"; btn.textContent = "Confirmar"; setTimeout(() => { if(btn.isConnected){ btn.dataset.ok = ""; btn.textContent = "Ligar a este"; } }, 4000); return; }
  btn.disabled = true; btn.textContent = "Ligando…";
  const {error} = await sb.rpc("fin_vincular_titulo", {p_titulo: t.IDTitulo, p_contrato: idContrato, p_motivo: "Ligado pela ficha do contrato"});
  if(error){ btn.disabled = false; btn.textContent = "Ligar a este"; alert("Não consegui ligar: " + error.message); return; }
  document.dispatchEvent(new CustomEvent("fincontrato:ligado", {detail: {titulo: t.IDTitulo, contrato: idContrato}}));
  abrir({contrato: idContrato});
}

// atalhos para outras telas: qualquer elemento com data-fc-abrir="<IDContrato>" ou data-fc-titulo="<IDTitulo>" abre a ficha
document.addEventListener("click", e => {
  const ab = e.target.closest("[data-fc-abrir],[data-fc-titulo]"); if(!ab || (document.getElementById("fc-dlg") || {contains: () => false}).contains(ab)) return;
  e.preventDefault(); e.stopPropagation(); abrir(ab.dataset.fcAbrir ? {contrato: ab.dataset.fcAbrir} : {titulo: ab.dataset.fcTitulo});
}, true);
document.addEventListener("click", e => {
  const d = document.getElementById("fc-dlg"); if(!d || !d.contains(e.target)) return;
  if(e.target.closest("[data-fc-x]")){ d.close(); return; }
  if(e.target.closest("[data-fc-voltar]")){ const v = S.hist.pop(); if(v) abrir({contrato: v, voltar: true}); return; }
  const f = e.target.closest("[data-fc-f]"); if(f){ S.filtro = f.dataset.fcF; pintar(S.dados); return; }
  const tr = e.target.closest("[data-fc-t]"); if(tr){ S.aberto = S.aberto === tr.dataset.fcT ? null : tr.dataset.fcT; pintar(S.dados); return; }
  const c = e.target.closest("[data-fc-c]"); if(c){ abrir({contrato: c.dataset.fcC}); return; }
  const lg = e.target.closest("[data-fc-lig]"); if(lg){ ligar(lg.dataset.fcLig, lg); return; }
});
document.addEventListener("close", e => { if(e.target && e.target.id === "fc-dlg"){ S.hist = []; S.atual = null; } }, true);

// lista de contratos de um aluno dentro de outra tela (ex.: ficha do aluno no Contas a Receber)
async function aluno(caixa, o){
  await eu(); dlg();
  caixa.innerHTML = '<p class="fc-vazio">Buscando no Cora…</p>';
  const {data, error} = await sb.rpc("fin_aluno_contratos", {p_aluno: o.aluno || null, p_cpf: o.cpf || null});
  if(error){ caixa.innerHTML = '<p class="fc-vazio">Não consegui ler o Cora: ' + esc(error.message) + '</p>'; return null; }
  if(!data.achou){ caixa.innerHTML = '<p class="fc-vazio">Não achei este CPF entre os alunos do Cora.</p>'; return data; }
  const cs = data.contratos || [], so = data.soltos || [];
  caixa.innerHTML = '<div class="fc-al">' + (cs.map(c => '<button type="button" data-fca="' + esc(c.IDContrato) + '"><span><b>' + esc(c.curso || c.item || c.IDContrato) + '</b> ' + pill(c.status) + '<br><small>' + esc([c.turma, c.data ? "desde " + dt(c.data) : ""].filter(Boolean).join(" · ")) + '</small></span>'
      + '<span class="n">' + (Number(c.vencido) > 0 ? '<span style="color:var(--rose,#a8473a)">' + brl(c.vencido) + ' vencido</span>' : Number(c.aberto) > 0 ? brl(c.aberto) + ' em aberto' : brl(c.recebido) + ' pago') + '<br><small>de ' + brl(c.contratado) + '</small></span></button>').join("") || '<p class="fc-vazio">Nenhum contrato no Cora.</p>')
    + so.map(t => '<button type="button" data-fcat="' + esc(t.IDTitulo) + '"><span><b>Título sem contrato</b> ' + pill(t.estado) + '<br><small>' + esc([dt(t.venc), t.descricao, t.origem].filter(Boolean).join(" · ")) + '</small></span><span class="n">' + brl(t.valor) + '</span></button>').join("") + '</div>';
  caixa.querySelectorAll("[data-fca]").forEach(b => b.onclick = () => abrir({contrato: b.dataset.fca}));
  caixa.querySelectorAll("[data-fcat]").forEach(b => b.onclick = () => abrir({titulo: b.dataset.fcat}));
  return data;
}

window.FinContrato = {abrir, aluno};
})();
