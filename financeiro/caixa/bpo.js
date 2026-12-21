/* BPO no Caixa Wainer (Contas a pagar) — 21/12/2026
   - Coluna "BPO" em toda lista de contas: quem é do BPO marca "Vi" (RPC fin_bpo_visto); a equipe vê se o BPO já viu e quando.
   - Faixa "Sem visto do BPO": contas lançadas desde o início do acompanhamento (cashcfg/bpo.desde) que o BPO ainda não marcou,
     e contas que mudaram depois do visto (dados.bpoAlt, posto pelo banco quando muda data, valor, fornecedor, empresa,
     descrição, NF, CNPJ ou anexos).
   - Tela do BPO (financeiro.caixa_bpo, ou ?ver=bpo para quem tem tudo): só Contas a pagar e só leitura; os anexos continuam baixáveis.
   O painel (index.html) não muda: este arquivo envolve payTable, payMenu e render, que são globais do painel. */
(function(){
"use strict";
const F = window.__fin; if(!F || F.painel !== 'caixa') return;
let modo = false, marca = false, aberto = null, desde = '';

const st = document.createElement('style');
st.textContent = `
.mtable th.pgbpo,.mtable td.pgbpo{width:74px;text-align:center;white-space:nowrap}
.pgbpo label{display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-size:12px;font-weight:700;color:var(--muted)}
.pgbpo input{width:18px;height:18px;accent-color:var(--ok);cursor:pointer;margin:0}
.pgbpo label.on{color:var(--ok)}
.bpov{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:700;padding:2px 8px;border-radius:999px;background:var(--ok-soft);color:var(--ok)}
.bpon{font-size:12px;color:var(--muted)}
.bpoalt{display:inline-block;margin:4px 6px 0 0;font-size:11px;font-weight:700;padding:1px 7px;border-radius:999px;background:var(--warn-soft);color:var(--warn)}
.bpobar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 12px;padding:10px 14px;border-radius:12px;background:var(--info-soft);color:var(--info);font-weight:600}
.bpobar .grow{flex:1}
.bpobar .btn{flex:none}
body.bpo-ro #pg-new,body.bpo-ro #pg-formcard,body.bpo-ro #pg-bulk,body.bpo-ro #pg-recbar,body.bpo-ro .pgacts,body.bpo-ro #bellw,
body.bpo-ro .mtable th.pgc,body.bpo-ro .mtable td.pgc{display:none!important}
body.bpo-ro .pgdots{display:none!important}
.bpoaviso{margin:0 0 12px;padding:10px 14px;border-radius:12px;background:var(--sunken);font-size:13.5px}
@media (max-width:620px){.mtable th.pgbpo,.mtable td.pgbpo{width:56px}.pgbpo label span{display:none}}
`;
document.head.appendChild(st);

const quando = iso => { try{ const d = new Date(iso); return d.toLocaleDateString('pt-BR', {day:'2-digit', month:'2-digit'}) + ' às ' + d.toLocaleTimeString('pt-BR', {hour:'2-digit', minute:'2-digit'}); }catch(_){ return ''; } };
const g = n => { try{ return (0, eval)(n); }catch(_){ return undefined; } };   // globais do painel (let/function)
const lista = () => g('pays') || [];
const pend = () => lista().filter(p => !p.bpo && (p.bpoAlt || (desde && (p.createdAt || '') >= desde)));

async function marcar(p, on, box){
  box.disabled = true;
  const {data, error} = await F.sb.rpc('fin_bpo_visto', {p_id: p.id, p_visto: on});
  box.disabled = false;
  if(error){ box.checked = !on; try{ g('toast')('Não foi possível salvar o visto. Tente de novo.'); }catch(_){} return; }
  if(on){ p.bpo = data; delete p.bpoAlt; } else delete p.bpo;
  try{ g('render')(); }catch(_){}
}

function celula(p){
  const td = document.createElement('td'); td.className = 'pgbpo';
  const txt = p.bpo ? 'Visto pelo BPO em ' + quando(p.bpo.at) + (p.bpo.nome ? ' (' + p.bpo.nome + ')' : '') : (p.bpoAlt ? 'Mudou depois do visto: o BPO ainda não viu a versão atual' : 'O BPO ainda não viu');
  if(marca){
    const lb = document.createElement('label'); lb.className = p.bpo ? 'on' : ''; lb.title = txt;
    const c = document.createElement('input'); c.type = 'checkbox'; c.checked = !!p.bpo; c.setAttribute('aria-label', (p.bpo ? 'Desmarcar visto: ' : 'Marcar como visto: ') + (p.fornecedor || ''));
    c.onchange = () => marcar(p, c.checked, c);
    const s = document.createElement('span'); s.textContent = 'Vi';
    lb.append(c, s); td.appendChild(lb);
  }else if(p.bpo){
    const s = document.createElement('span'); s.className = 'bpov'; s.textContent = '✓ BPO'; s.title = txt; td.appendChild(s);
  }else{
    const s = document.createElement('span'); s.className = 'bpon'; s.textContent = '—'; s.title = txt; td.appendChild(s);
  }
  return td;
}

function envolver(){
  const pt = g('payTable'); if(typeof pt !== 'function' || pt._bpo) return false;
  const novo = function(box, L, opt){
    pt.apply(this, arguments);
    const t = box.querySelector('table'); if(!t) return;
    const byId = new Map((L || []).map(p => [p.id, p]));
    const hr = t.querySelector('thead tr');
    if(hr){ const th = document.createElement('th'); th.className = 'pgbpo'; th.textContent = 'BPO'; th.title = 'O BPO já viu esta conta?'; hr.insertBefore(th, hr.lastElementChild); }
    t.querySelectorAll('tbody tr').forEach(tr => {
      const p = byId.get(tr.dataset.id);
      if(!p){ const td = tr.querySelector('td.emptytd'); if(td) td.colSpan = (td.colSpan || 1) + 1; return; }
      tr.insertBefore(celula(p), tr.lastElementChild);
      if(p.bpoAlt && !p.bpo){ const f = tr.querySelector('.pgforn'); if(f){ const s = document.createElement('span'); s.className = 'bpoalt'; s.textContent = 'Mudou depois do visto do BPO'; f.after(s); } }
    });
    const ft = t.querySelector('tfoot tr'); if(ft) ft.insertBefore(document.createElement('td'), ft.lastElementChild);
  };
  novo._bpo = true;
  window.__bpoPayTable = novo; (0, eval)('payTable = window.__bpoPayTable');

  const pm = g('payMenu');
  if(typeof pm === 'function'){
    window.__bpoPayMenu = function(btn, p){
      pm.apply(this, arguments);
      if(!modo) return;
      const m = document.querySelector('body>.pgmenu'); if(!m) return;
      [...m.children].forEach(x => { if(!(x.classList.contains('att') || x.classList.contains('pgmlab') || x.classList.contains('pgmsep'))) x.remove(); });
      if(!m.querySelector('.att')) g('payMenuClose')();
    };
    (0, eval)('payMenu = window.__bpoPayMenu');
  }
  return true;
}

function faixa(){
  const ref = document.getElementById('pg-latebar'); if(!ref) return;
  let bar = document.getElementById('bpo-bar'), card = document.getElementById('bpo-card');
  if(!bar){
    bar = document.createElement('div'); bar.id = 'bpo-bar'; bar.className = 'bpobar'; bar.setAttribute('data-noexport', '');
    card = document.createElement('section'); card.id = 'bpo-card'; card.className = 'card pglate'; card.setAttribute('data-noexport', '');
    const tb = document.createElement('div'); tb.className = 'mtable'; tb.id = 'bpo-table'; card.appendChild(tb);
    ref.parentNode.insertBefore(bar, ref); ref.parentNode.insertBefore(card, ref);
    if(modo){ const av = document.createElement('p'); av.className = 'bpoaviso'; av.id = 'bpo-aviso';
      av.innerHTML = '<b>Acompanhamento do BPO.</b> Aqui você vê as contas a pagar das empresas do Grupo Wainer, baixa os anexos e marca <b>Vi</b> em cada conta conferida. Quando a equipe lança uma conta nova, chega um aviso no sino do CORA Wainer e por e-mail.';
      ref.parentNode.insertBefore(av, bar); }
  }
  const L = pend().sort((a, b) => a.date.localeCompare(b.date) || String(a.fornecedor).localeCompare(String(b.fornecedor), 'pt-BR'));
  if(aberto === null) aberto = modo;
  bar.hidden = !L.length; card.hidden = !L.length || !aberto;
  bar.textContent = '';
  const t = document.createElement('span'); t.className = 'grow';
  const nAlt = L.filter(p => p.bpoAlt).length;
  t.textContent = L.length + (L.length === 1 ? ' conta sem visto do BPO' : ' contas sem visto do BPO') + (nAlt ? ' (' + nAlt + (nAlt === 1 ? ' mudou' : ' mudaram') + ' depois do visto)' : '');
  const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm'; b.textContent = aberto ? 'Ocultar' : 'Ver contas';
  b.onclick = () => { aberto = !aberto; faixa(); };
  bar.append(t, b);
  if(L.length && aberto) g('payTable')(document.getElementById('bpo-table'), L, {date: true, empty: ''});
}

F.pronto.then(() => {
  modo = F.bpo();
  const eu = F.eu() || {}, perms = (eu.ativo && eu.permissoes) || [];
  marca = modo || perms.includes('*');
  if(modo) document.body.classList.add('bpo-ro');
  let n = 0;
  const iv = setInterval(() => {
    if(envolver() || ++n > 100){
      clearInterval(iv);
      const r = g('render');
      if(typeof r === 'function'){
        window.__bpoRender = async function(){ const x = await r.apply(this, arguments); try{ const c = g('cashCfg') || {}; desde = (c.bpo && c.bpo.desde) || ''; faixa(); }catch(_){ } return x; };
        (0, eval)('render = window.__bpoRender');
        window.__bpoRender();
      }
    }
  }, 100);
}).catch(() => {});
})();
