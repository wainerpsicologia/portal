/* Ponte do Painel de Marketing: no portal, os dados vêm do Supabase (espelho das tabelas do n8n)
   e as anotações ficam na tabela mkt_docs. Mantém a mesma interface que o painel usava no Claude. */
(function(){
"use strict";
const P = window.Portal, sb = P.sb;
/* módulo: marketing (padrão) ou comercial (distribuição de leads) */
window.__modulo = new URLSearchParams(location.search).get('modulo') === 'comercial' ? 'comercial' : 'marketing';
document.addEventListener('DOMContentLoaded', () => {
  if(window.__modulo !== 'comercial') return;
  document.title = 'Distribuição de leads · Comercial · Wainer';
  const n = document.getElementById('modnome'); if(n) n.textContent = 'Comercial';
  const e = document.getElementById('eyebrow'); if(e) e.textContent = 'Comercial';
  const v = document.querySelector('.foot .voltar'); if(v) v.setAttribute('href', '../#comercial');
});
const FONTE = { x1HlYDABzf4em5Wq:'dia', '6AJ7qAwVLqfNNclx':'painel', '7lrTrx2LGj4kmj42':'posts', IS8Snwma3O6DtTc4:'redes', BqR3x4Pa8iCFcFEv:'dispRes', PXy82qmVXZB4Jv5D:'artes', zovAO5vWsBkjLPK4:'stories', iapGh44atuGJMdFz:'dist' };
const T_PED = 'keEDiSJLJVqRXtQL';
const erro = (code, msg) => Object.assign(new Error(msg || code), {code});

let sessao = null, eu = null;
const pronto = (async () => {
  const {data:{session}} = await sb.auth.getSession();
  if(!session){ location.replace('../?volta=' + encodeURIComponent('marketing/' + location.search + location.hash)); throw erro('sem_sessao'); }
  sessao = session;
  try{ eu = await P.eu(); }catch(_){ eu = null; }
  const perms = (eu && eu.ativo && eu.permissoes) || [];
  window.__podeDist = P.tem(perms, 'comercial.leads_alterar') || P.tem(perms, 'marketing.distribuicao');
  window.__podeVer = window.__modulo === 'comercial' ? P.tem(perms, 'comercial.leads') : P.tem(perms, 'marketing.painel');
  // menu do setor dentro da barra lateral do painel
  if(window.__modulo === 'comercial'){
    // menu igual ao do portal: Comercial › páginas, com as subpáginas da distribuição abaixo de "Distribuição de leads"
    window.__navSetor = sub => P.navSetorHtml({base: '../', eu, setor: 'comercial', pagina: 'comercial.leads', sub});
    const st = document.createElement('style');
    st.textContent = '#nav.portal-nav a{display:flex;align-items:center;gap:11px;width:100%;padding:9px 10px;border-radius:11px;color:rgba(255,255,255,.86);text-decoration:none;font-weight:700;font-size:14px}'
      + '#nav.portal-nav a:hover{background:rgba(255,255,255,.09);color:#fff}#nav.portal-nav a[aria-current="page"]{background:#fff;color:#073f3e;box-shadow:0 6px 18px -10px rgba(0,0,0,.5)}'
      + '#nav.portal-nav svg{width:18px;height:18px;flex:none}#nav.portal-nav a.voltar{color:var(--hi,#9ed86b);font-size:13.5px}'
      + '#nav.portal-nav .setor-t{display:flex;align-items:center;gap:10px;margin:10px 10px 6px;color:#fff;font-weight:800;font-size:17px}#nav.portal-nav .setor-t svg{width:20px;height:20px;color:var(--hi,#9ed86b)}'
      + '#nav.portal-nav .sub{display:flex;flex-direction:column;margin:2px 0 6px 28px;border-left:1px solid rgba(255,255,255,.15);padding-left:8px}#nav.portal-nav .sub a{font-size:13.5px;padding:7px 10px;font-weight:600}'
      + '.foot .voltar{display:none}';
    document.head.appendChild(st);
    const refazer = () => { try{ if(typeof window.__refazerNav === 'function') window.__refazerNav(); }catch(_){} };
    if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refazer); else refazer();
    return eu;
  }
  const montarSetor = () => {
    const side = document.getElementById('side'), nav = document.getElementById('nav'); if(!side || !nav || document.getElementById('setorbox')) return;
    const setorId = window.__modulo === 'comercial' ? 'comercial' : 'marketing', atual = window.__modulo === 'comercial' ? 'comercial.leads' : 'marketing.painel';
    const s = P.SETORES.find(x => x.id === setorId); const outras = s ? P.paginasVisiveis(perms, s).filter(p => p.id !== atual) : [];
    const box = document.createElement('div'); box.id = 'setorbox';
    box.innerHTML = '<a class="sb-voltar" href="../">← Todos os setores</a>' + (outras.length ? '<div class="sb-t">Outras páginas de ' + P.esc(s.nome) + '</div>' + outras.map(p => '<a class="sb-l" href="../' + p.href + '">' + P.esc(p.nome) + '</a>').join('') : '');
    nav.parentNode.insertBefore(box, nav);
    const st = document.createElement('style');
    st.textContent = '#setorbox{display:flex;flex-direction:column;gap:2px;margin:4px 0 8px}#setorbox a{color:rgba(255,255,255,.85);text-decoration:none;font-weight:700;font-size:13.5px;padding:7px 12px;border-radius:10px}#setorbox a:hover{background:rgba(255,255,255,.1);color:#fff}#setorbox .sb-voltar{color:var(--hi)}.foot .voltar{display:none}#setorbox .sb-t{font-size:10.5px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:rgba(255,255,255,.55);margin:12px 12px 4px}';
    document.head.appendChild(st);
  };
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montarSetor); else montarSetor();
  return eu;
})();

/* ----- leitura do espelho ----- */
const cache = {};
async function lerFonte(f){
  if(cache[f]) return cache[f];
  cache[f] = (async () => {
    let out = [], de = 0;
    for(;;){
      const {data, error} = await sb.from('mkt_espelho').select('dados').eq('fonte', f).order('ordem').range(de, de + 999);
      if(error) throw erro('server_unavailable', error.message);
      out = out.concat(data.map(r => r.dados));
      if(data.length < 1000) break; de += 1000;
    }
    return out;
  })();
  try{ return await cache[f]; }catch(e){ delete cache[f]; throw e; }
}
async function metaEspelho(){
  const {data} = await sb.from('mkt_espelho_meta').select('fonte,atualizado_em,conferido_em');
  return data || [];
}
window.__mktMeta = metaEspelho;

const mcp = {
  async callTool(server, tool, args){
    if(tool === 'get_data_table_rows'){
      const f = FONTE[args.dataTableId]; if(!f) return {payload:{rows:[]}};
      const rows = await lerFonte(f);
      const skip = args.skip || 0, lim = args.limit || 100;
      return {payload:{rows: rows.slice(skip, skip + lim)}};
    }
    if(tool === 'add_data_table_rows' && args.dataTableId === T_PED){
      if(!window.__podeDist) throw erro('not_granted', 'Sem permissão para alterar a distribuição');
      const autor = (eu && (eu.nome || eu.email)) || 'portal';
      const linhas = (args.rows || []).map(r => { let d = r.dados; try{ d = JSON.parse(r.dados); }catch(_){} return {acao: r.acao, dados: d, autor}; });
      const {error} = await sb.from('mkt_pedidos').insert(linhas);
      if(error) throw erro('server_unavailable', error.message);
      return {ok:true};
    }
    throw erro('not_in_manifest');
  },
  invalidate(){ Object.keys(cache).forEach(k => delete cache[k]); }
};

/* ----- documentos (anotações, observações, configurações) ----- */
const ouvintes = [];
const partes = path => { const i = path.indexOf('/'); return [path.slice(0, i), path.slice(i + 1)]; };
async function lerDoc(col, id){
  const {data, error} = await sb.from('mkt_docs').select('dados').eq('colecao', col).eq('id', id).maybeSingle();
  if(error) throw erro('permission-denied', error.message);
  return {exists: !!data, id, data: () => data ? data.dados : undefined};
}
async function lerCol(col){
  const {data, error} = await sb.from('mkt_docs').select('id,dados').eq('colecao', col);
  if(error) throw erro('permission-denied', error.message);
  return {docs: (data || []).map(r => ({id: r.id, data: () => r.dados})), size: (data || []).length};
}
async function avisar(col){ for(const o of ouvintes){ if(o.col === col) o.fire(); } }
function docRef(col, id){
  return {
    id,
    async get(){ if(col === 'espelho') return {exists:false, data:() => undefined}; return lerDoc(col, id); },
    async set(dados){
      if(col === 'espelho') return;
      const autor = (eu && eu.email) || null;
      const {error} = await sb.from('mkt_docs').upsert({colecao: col, id, dados, atualizado_por: autor, atualizado_em: new Date().toISOString()});
      if(error) throw erro('permission-denied', error.message);
      avisar(col);
    },
    async delete(){
      const {error} = await sb.from('mkt_docs').delete().eq('colecao', col).eq('id', id);
      if(error) throw erro('permission-denied', error.message);
      avisar(col);
    },
    onSnapshot(cb, onErr){
      const o = {col, fire: () => lerDoc(col, id).then(cb, onErr || (() => {}))};
      ouvintes.push(o); o.fire(); return () => ouvintes.splice(ouvintes.indexOf(o), 1);
    }
  };
}
const db = {
  doc(path){ const [c, i] = partes(path); return docRef(c, i); },
  collection(col){
    return {
      doc(id){ return docRef(col, id || (Date.now().toString(36) + Math.random().toString(36).slice(2, 8))); },
      async get(){ return lerCol(col); },
      onSnapshot(cb, onErr){
        const o = {col, fire: () => lerCol(col).then(cb, onErr || (() => {}))};
        ouvintes.push(o); o.fire(); return () => ouvintes.splice(ouvintes.indexOf(o), 1);
      }
    };
  }
};
setInterval(() => { if(document.visibilityState === 'visible') ouvintes.forEach(o => o.fire()); }, 60000);

const user = { async canEdit(){ return false; }, async id(){ return (eu && (eu.nome || eu.email)) || 'portal'; } };

window.claude = { use: async name => {
  await pronto;
  if(name === 'mcp'){ if(!window.__podeVer) throw erro('sem_permissao'); return mcp; }
  if(name === 'db') return window.__podeVer ? db : null;
  if(name === 'user') return user;
  if(name === 'downloads') return null;
  return null;
}};
})();
