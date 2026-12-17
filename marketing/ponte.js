/* Ponte do Painel de Marketing: no CORA Wainer, os dados vêm do Supabase (espelho das tabelas do n8n)
   e as anotações ficam na tabela mkt_docs. Mantém a mesma interface que o painel usava no Claude. */
(function(){
"use strict";
const P = window.Portal, sb = P.sb;
/* módulo: marketing (padrão) ou comercial (distribuição de leads) */
window.__modulo = new URLSearchParams(location.search).get('modulo') === 'comercial' ? 'comercial' : 'marketing';
document.addEventListener('DOMContentLoaded', () => {
  if(window.__modulo !== 'comercial') return;
  document.title = 'Bot · Comercial · CORA Wainer';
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
  // Comercial › bot: a gestão (comercial.leads) vê tudo; o Marketing vê só Leads (painel do dia, leads recebidos, campanhas) e Consultoras no bot
  const gestaoCom = P.tem(perms, 'comercial.leads'), leadsCom = P.tem(perms, 'comercial.bot_leads'), equipeCom = P.tem(perms, 'comercial.equipe_bot');
  // cada página do menu (e cada aba dela) tem permissão própria: lista das abas liberadas neste módulo (null = todas)
  const setorMod = window.__modulo === 'comercial' ? 'comercial' : 'marketing';
  const pags = ((P.SETORES.find(x => x.id === setorMod) || {}).paginas || []).filter(p => !p.oculta && (setorMod === 'marketing' ? p.mktGrupo : (p.subs || []).some(x => /^marketing\//.test(x[1]))));
  const abasMod = p => setorMod === 'marketing' ? P.abasDe(p) : (p.subs || []).filter(x => /^marketing\//.test(x[1])).map(x => [P.chaveAba(x[1]), x[0]]);
  const todas = pags.every(p => P.temPagina(perms, p)) || (setorMod === 'comercial' && gestaoCom);
  window.__podeVer = pags.some(p => P.temAlgo(perms, p)) || (setorMod === 'comercial' && (gestaoCom || leadsCom || equipeCom));
  window.__comPermitidas = todas ? null : [].concat(...pags.map(p => abasMod(p).filter(([k]) => P.temAba(perms, p, k)).map(([k]) => k)));
  // estrutura comum do CORA Wainer: menu lateral (setor › páginas › submenu do painel), barra do topo e rodapé do menu
  const com = window.__modulo === 'comercial';
  const montar = () => {
    if(document.body.classList.contains('com-shell')) return;
    const sub = typeof window.__subNav === 'function' ? window.__subNav() : [];
    const pag = typeof window.__paginaAtual === 'function' ? window.__paginaAtual() : (com ? 'comercial.bot_leads' : 'marketing.painel');
    P.shell({base: '../', eu, setor: com ? 'comercial' : 'marketing', pagina: pag, sub});
    const e = document.getElementById('eyebrow');
    if(e) e.innerHTML = '<a href="../">Início</a><span>›</span><a href="../#' + (com ? 'comercial' : 'marketing') + '">' + (com ? 'Comercial' : 'Marketing') + '</a><span>›</span><span>' + (com ? ((P.paginaPorId(pag) || {}).nome || 'Bot') : 'Painel de Marketing') + '</span>';
    window.__montarNavPortal = () => { if(window.__paginaAtual) P.shellAtualizar({pagina: window.__paginaAtual()}); };
  };
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();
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
