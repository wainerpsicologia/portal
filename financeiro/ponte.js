/* Ponte do Painel Financeiro (Caixa Wainer e Contas a Receber).
   Os dois painéis nasceram como artefatos do Claude e usam window.claude.use('db' | 'user' | 'mcp' | 'downloads' | 'assets').
   Aqui a mesma interface é atendida pelo Supabase do CORA Wainer:
   - db: tabela fin_docs (painel, colecao, id, dados), com as regras de acesso do CORA Wainer (financeiro.caixa / financeiro.receber)
   - mcp (só Caixa): fin_espelho (foto do Omie e fechamento, copiados do n8n) e fin_pedidos (pedir ao n8n para ler o Omie agora)
   - downloads: baixa o arquivo no navegador
   - anexos antigos (/_blob/<id>) ficam em fin_docs, coleção blobs; anexos novos vão em partes para a coleção attfiles
   O painel é definido em <html data-painel="caixa|receber">. */
(function(){
"use strict";
const P = window.Portal, sb = P.sb;
const PAINEL = document.documentElement.getAttribute('data-painel');
const PAG = 'financeiro.' + PAINEL;
const erro = (code, msg) => Object.assign(new Error(msg || code), {code});
const T = 'fin_docs';

let eu = null, perms = [], meuId = null, meuNome = '', meuEmail = '', pode = false, dono = false, bpo = false;

/* ---------- sessão, permissões e identidade ---------- */
const pronto = (async () => {
  const {data:{session}} = await sb.auth.getSession();
  if(!session){ location.replace('../../?volta=' + encodeURIComponent('financeiro/' + PAINEL + '/' + location.hash)); throw erro('sem_sessao'); }
  try{ eu = await P.eu(); }catch(_){ eu = null; }
  perms = (eu && eu.ativo && eu.permissoes) || [];
  pode = P.tem(perms, PAG);
  dono = P.tem(perms, PAG + '_admin');
  /* BPO (financeiro.caixa_bpo sem financeiro.caixa): só Contas a pagar, sem alterar nada. ?ver=bpo mostra essa tela a quem tem tudo (*). */
  bpo = PAINEL === 'caixa' && ((perms.includes('financeiro.caixa_bpo') && !P.tem(perms.filter(x => x !== 'financeiro.caixa_bpo'), PAG))
        || (perms.includes('*') && /[?&]ver=bpo\b/.test(location.search)));
  if(bpo) dono = false;
  meuEmail = String((eu && eu.email) || session.user.email || '').toLowerCase();
  meuNome = (eu && eu.nome) || meuEmail.split('@')[0];
  meuId = 'p:' + meuEmail;
  // quem já estava na equipe do artefato continua com o mesmo id (o histórico e os responsáveis seguem valendo)
  if(pode){
    try{
      const ref = PAINEL === 'caixa' ? ['cashcfg','access'] : ['access','config'];
      const {data} = await sb.from(T).select('dados').eq('painel', PAINEL).eq('colecao', ref[0]).eq('id', ref[1]).maybeSingle();
      const pessoa = ((data && data.dados && data.dados.people) || []).find(p => p.uid && String(p.email || '').toLowerCase() === meuEmail);
      if(pessoa) meuId = pessoa.uid;
    }catch(_){}
  }
  montarMenu();
  return eu;
})();

/* ---------- leitura e escrita dos documentos ---------- */
const snapDoc = (id, dados) => ({id, exists: dados !== undefined && dados !== null, data: () => dados == null ? undefined : JSON.parse(JSON.stringify(dados))});
const snapCol = docs => ({docs, size: docs.length, empty: !docs.length, forEach: fn => docs.forEach(fn)});
const limpar = d => JSON.parse(JSON.stringify(d === undefined ? null : d));
const autoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

/* Quem entra é decidido pelas permissões do CORA Wainer (Configurações gerais): Financeiro › Caixa/Contas a Receber para usar
   e "_admin" para administrar. A equipe própria dos painéis não é mais editada aqui; a pessoa logada é incluída na lista
   de acesso do painel na hora da leitura, com o tipo que a permissão do CORA Wainer dá. */
const ACESSO = PAINEL === 'caixa' ? ['cashcfg', 'access'] : ['access', 'config'];
function comigo(col, id, dados){
  if(col !== ACESSO[0] || id !== ACESSO[1] || !pode || !meuEmail) return dados;
  const d = Object.assign({}, dados || {}); const ps = (d.people || []).slice();
  if(bpo){ d.people = ps.filter(p => !(p.uid === meuId || String(p.email || '').toLowerCase() === meuEmail))
      .concat([{key: 'portal', uid: meuId, name: meuNome, cargo: 'BPO', email: meuEmail, type: 'colab', notify: false, hide: ['dia', 'prev', 'ano', 'dem', 'rel', 'imp']}]); return d; }
  if(ps.some(p => p.uid === meuId || String(p.email || '').toLowerCase() === meuEmail)) return d;
  ps.push(PAINEL === 'caixa' ? {key: 'portal', uid: meuId, name: meuNome, cargo: (eu && eu.cargo) || '', email: meuEmail, type: dono ? 'admin' : 'colab'}
                             : {id: 'portal-' + meuEmail, uid: meuId, name: meuNome, email: meuEmail, role: dono ? 'admin' : 'equipe'});
  d.people = ps; return d;
}
async function lerDoc(col, id){
  const {data, error} = await sb.from(T).select('dados,atualizado_em').eq('painel', PAINEL).eq('colecao', col).eq('id', id).maybeSingle();
  if(error) throw erro('permission_denied', error.message);
  if(col === ACESSO[0] && id === ACESSO[1]){ await pronto.catch(() => null); return {dados: comigo(col, id, data && data.dados), atualizado_em: data && data.atualizado_em}; }
  return data;
}
async function lerCol(col){
  let out = [], de = 0;
  for(;;){
    const {data, error} = await sb.from(T).select('id,dados').eq('painel', PAINEL).eq('colecao', col).order('id').range(de, de + 499);
    if(error) throw erro('permission_denied', error.message);
    out = out.concat(data);
    if(data.length < 500) break; de += 500;
  }
  if(col === ACESSO[0]){ await pronto.catch(() => null); if(!out.some(r => r.id === ACESSO[1])) out.push({id: ACESSO[1], dados: null}); out = out.map(r => r.id === ACESSO[1] ? {id: r.id, dados: comigo(col, r.id, r.dados)} : r); }
  return out.map(r => snapDoc(r.id, r.dados));
}
async function assinatura(col){
  const {data, count, error} = await sb.from(T).select('atualizado_em', {count: 'exact'}).eq('painel', PAINEL).eq('colecao', col).order('atualizado_em', {ascending: false}).limit(1);
  if(error) throw erro('permission_denied', error.message);
  return (count || 0) + '|' + ((data && data[0] && data[0].atualizado_em) || '');
}
async function gravar(col, id, dados){
  if(!pode) throw erro('not_granted');
  const {error} = await sb.from(T).upsert({painel: PAINEL, colecao: col, id, dados: limpar(dados), atualizado_por: meuEmail, atualizado_em: new Date().toISOString()});
  if(error) throw erro('permission_denied', error.message);
  mudou(col);
}
async function atualizar(col, id, parte){
  if(!pode) throw erro('not_granted');
  const {error} = await sb.rpc('fin_doc_atualizar', {p_painel: PAINEL, p_colecao: col, p_id: id, p_parte: limpar(parte)});
  if(error) throw erro(/não existe/.test(error.message) ? 'not_found' : 'permission_denied', error.message);
  mudou(col);
}
async function apagar(col, id){
  if(!pode) throw erro('not_granted');
  const {error} = await sb.from(T).delete().eq('painel', PAINEL).eq('colecao', col).eq('id', id);
  if(error) throw erro('permission_denied', error.message);
  mudou(col);
}

/* ---------- ouvintes (onSnapshot): conferem a cada 20 s se a coleção mudou ---------- */
const colOuv = {};   // col -> {subs:Set, sig, docs}
const docOuv = [];   // {col, id, cb, sig}
const pend = {};
function mudou(col){ clearTimeout(pend[col]); pend[col] = setTimeout(() => recarregar(col, true), 150); }
async function recarregar(col, forcar){
  const o = colOuv[col];
  const dOs = docOuv.filter(d => d.col === col);
  if(!o && !dOs.length) return;
  let sig = null;
  try{ sig = await assinatura(col); }catch(e){ if(o) o.subs.forEach(s => s.err && s.err(e)); return; }
  if(o && (forcar || sig !== o.sig)){
    o.sig = sig;
    try{ const docs = await lerCol(col); o.subs.forEach(s => { try{ s.cb(snapCol(docs)); }catch(e){ console.error(e); } }); }
    catch(e){ o.subs.forEach(s => s.err && s.err(e)); }
  }
  for(const d of dOs){
    if(!forcar && d.sig === sig) continue;
    d.sig = sig;
    try{ const r = await lerDoc(col, d.id); d.cb(snapDoc(d.id, r ? r.dados : undefined)); }catch(e){ d.err && d.err(e); }
  }
}
setInterval(() => { if(document.visibilityState === 'visible') new Set([...Object.keys(colOuv), ...docOuv.map(d => d.col)]).forEach(c => recarregar(c, false)); }, 20000);
document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'visible') new Set([...Object.keys(colOuv), ...docOuv.map(d => d.col)]).forEach(c => recarregar(c, false)); });

function docRef(col, id){
  return {
    id,
    async get(){ const r = await lerDoc(col, id); return snapDoc(id, r ? r.dados : undefined); },
    async set(dados, opts){
      if(opts && opts.merge){ const r = await lerDoc(col, id); return gravar(col, id, Object.assign({}, (r && r.dados) || {}, dados)); }
      return gravar(col, id, dados);
    },
    update(parte){ return atualizar(col, id, parte); },
    delete(){ return apagar(col, id); },
    onSnapshot(cb, err){
      const o = {col, id, cb, err, sig: null}; docOuv.push(o);
      (async () => { try{ o.sig = await assinatura(col); const r = await lerDoc(col, id); cb(snapDoc(id, r ? r.dados : undefined)); }catch(e){ err && err(e); } })();
      return () => { const i = docOuv.indexOf(o); if(i >= 0) docOuv.splice(i, 1); };
    }
  };
}
function colRef(col){
  return {
    id: col,
    doc(id){ return docRef(col, id || autoId()); },
    async get(){ return snapCol(await lerCol(col)); },
    async add(dados){ const id = autoId(); await gravar(col, id, dados); return docRef(col, id); },
    onSnapshot(cb, err){
      const o = colOuv[col] || (colOuv[col] = {subs: new Set(), sig: null, docs: null});
      const s = {cb, err}; o.subs.add(s);
      (async () => { try{ o.sig = await assinatura(col); const docs = await lerCol(col); cb(snapCol(docs)); }catch(e){ err && err(e); } })();
      return () => o.subs.delete(s);
    }
  };
}
const partes = path => { const i = path.indexOf('/'); return [path.slice(0, i), path.slice(i + 1)]; };
const db = { doc(path){ const [c, i] = partes(path); return docRef(c, i); }, collection: colRef };

/* ---------- a equipe é gerida em Configurações gerais ---------- */
document.addEventListener('DOMContentLoaded', () => pronto.then(() => {
  const sec = PAINEL === 'caixa' ? document.getElementById('fold-team') : (document.getElementById('acc-list') || {}).closest && document.getElementById('acc-list').closest('section');
  if(!sec) return;
  sec.style.display = 'none'; // a equipe fica em Configurações gerais; a seção continua escondida (o código do painel ainda usa os campos dela)
}).catch(() => {}));

/* ---------- pessoa ---------- */
const nomesPortal = {};
const user = {
  async id(){ return meuId; },
  async me(){ return {id: meuId, name: meuNome, email: meuEmail}; },
  async can(){ return pode; },
  async canEdit(){ return pode; },
  async isOwner(){ return dono; },
  async profiles(ids){
    const out = {};
    (ids || []).forEach(id => {
      if(id === meuId){ out[id] = {name: meuNome}; return; }
      const em = String(id || '').startsWith('p:') ? id.slice(2) : '';
      if(em){ const n = nomesPortal[em] || em.split('@')[0].split(/[._]/).map(x => x.charAt(0).toUpperCase() + x.slice(1)).join(' '); out[id] = {name: n}; }
    });
    return out;
  }
};

/* ---------- downloads: arquivo direto no navegador ---------- */
const downloads = {
  async save({filename, data, mimeType}){
    let blob = data;
    if(!(blob instanceof Blob)) blob = new Blob([data], {type: mimeType || 'application/octet-stream'});
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = filename || 'arquivo'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return {ok: true};
  }
};
/* anexos novos: o painel guarda em partes no banco (coleção attfiles) quando o armazenamento de arquivos recusa */
const assets = { async upload(){ throw erro('too_large'); } };

/* anexos antigos do artefato: /_blob/<id> vem da coleção blobs */
const fetchOrig = window.fetch.bind(window);
async function blobResp(id){
  const r = await lerDoc('blobs', id);
  if(!r) return new Response('', {status: 404});
  const bin = atob(r.dados.d || ''), u = new Uint8Array(bin.length);
  for(let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new Response(u, {status: 200, headers: {'Content-Type': r.dados.ct || 'application/octet-stream'}});
}
window.fetch = function(input, init){
  const url = typeof input === 'string' ? input : (input && input.url) || '';
  const m = url.match(/\/_blob\/([0-9a-f]{32})/);
  if(m) return blobResp(m[1]);
  return fetchOrig(input, init);
};
document.addEventListener('click', async e => {
  const a = e.target.closest && e.target.closest('a[href*="/_blob/"]');
  if(!a || e.defaultPrevented) return;
  const m = a.getAttribute('href').match(/\/_blob\/([0-9a-f]{32})/); if(!m) return;
  e.preventDefault();
  const w = window.open('', '_blank');
  try{ const r = await blobResp(m[1]); const u = URL.createObjectURL(await r.blob()); if(w) w.location = u; else location.href = u; }
  catch(_){ if(w) w.close(); }
}, true);

/* ---------- mcp (só Caixa): foto do Omie e fechamento vêm do espelho do n8n ---------- */
const FONTE = { DadZme8nRm3RWmhJ: 'omie_snapshot', '45dfF1TcYEO8zdf9': 'omie_fechamento' };
async function lerEspelho(fonte, filtro){
  let q = sb.from('fin_espelho').select('dados').eq('fonte', fonte);
  (filtro && filtro.filters || []).forEach(f => { if(f.condition === 'eq' || !f.condition) q = q.eq('dados->>' + f.columnName, String(f.value)); });
  const {data, error} = await q.limit(1000);
  if(error) throw erro('server_unavailable', error.message);
  return data.map(r => r.dados);
}
const mcp = {
  async callTool(server, tool, args){
    args = args || {};
    if(tool === 'get_data_table_rows'){
      const f = FONTE[args.dataTableId]; if(!f) return {payload: {rows: []}};
      const rows = await lerEspelho(f, args.filter);
      const de = args.skip || 0, lim = args.limit || 100;
      return {payload: {rows: rows.slice(de, de + lim)}};
    }
    if(tool === 'execute_workflow'){
      if(!pode) throw erro('not_granted');
      const {error} = await sb.from('fin_pedidos').insert({acao: 'atualizar_omie', dados: {workflowId: args.workflowId || null}, autor: meuEmail});
      if(error) throw erro('server_unavailable', error.message);
      return {payload: {ok: true}};
    }
    throw erro('not_in_manifest');
  },
  watchTool(server, tool, args, cb, opts){
    let vivo = true;
    const rodar = async () => { if(!vivo) return; try{ const result = await mcp.callTool(server, tool, args); cb({type: 'data', result}); }catch(error){ cb({type: 'error', error}); } };
    rodar();
    const iv = setInterval(() => { if(document.visibilityState === 'visible') rodar(); }, Math.max(30000, (opts && opts.refetchInterval) || 60000));
    return () => { vivo = false; clearInterval(iv); };
  }
};

window.claude = { use: async name => {
  await pronto;
  if(name === 'user') return user;
  if(!pode){ if(name === 'db') throw erro('not_granted'); return null; }
  if(name === 'db') return db;
  if(name === 'downloads') return downloads;
  if(name === 'assets') return PAINEL === 'caixa' ? assets : null;
  if(name === 'mcp') return PAINEL === 'caixa' ? mcp : null;
  return null;
}};
window.__fin = { pronto, painel: PAINEL, sb, pode: () => pode, dono: () => dono, bpo: () => bpo, eu: () => eu };

/* ---------- menu lateral do CORA Wainer: o menu do painel vira o submenu da página ---------- */
function montarMenu(){
  const fazer = () => {
    const rail = document.querySelector('.rail'); const nav = document.getElementById('nav');
    if(!rail || !nav || rail.classList.contains('psb')) return;
    rail.classList.add('psb');
    const s = P.SETORES.find(x => x.id === 'financeiro');
    const pags = s ? P.paginasVisiveis(perms, s) : [];
    const topo = document.createElement('div'); topo.className = 'psb-topo';
    topo.innerHTML = '<a class="marca" href="../../"><svg viewBox="10 70 940 415" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="30" stroke-linejoin="miter" stroke-miterlimit="10"><path d="M400 100H40L315 455L570 100H920L645 455Z"/><path d="M230 100L480 455L735 100"/></svg><span><span class="gw">Grupo Wainer</span><b>CORA</b></span></a>'
      + '<a class="me" href="../../" title="Ir para o meu início">' + P.avatar(eu || {}, 42) + '<span class="t"><b>' + P.esc((eu && (eu.nome || eu.email)) || 'Meu início') + '</b><small>' + P.esc([eu && eu.cargo, P.nomeSetor(eu && eu.setor)].filter(Boolean).join(' · ') || (eu && eu.email) || '') + '</small></span></a>'
      + (eu ? P.trocaPerfilHtml(eu) : '');
    // mesmo menu de todas as telas (21/12): Início, Minha área, Meus arquivos, Chamados e os setores em sanfona;
    // o menu do painel (Dia a dia e fechamento, Importar e configurar...) vira o submenu da página aberta
    const lista = document.createElement('nav'); lista.className = 'nav psb-nav'; lista.setAttribute('aria-label', 'Menu do CORA Wainer');
    lista.innerHTML = P.navSetorHtml({base: '../../', eu: eu || {}, setor: 'financeiro', pagina: PAG, subPainel: true});
    const sub = lista.querySelector('[data-sub-painel]');
    if(sub) sub.appendChild(nav); else { const s2 = document.createElement('div'); s2.className = 'sub psb-sub'; s2.appendChild(nav); (lista.querySelector('details.pt-acc.atual .acc-c') || lista).appendChild(s2); }
    const pe = document.createElement('div'); pe.className = 'psb-pe';
    pe.innerHTML = P.instalarBotao() + (P.tem(perms, 'config') ? '<a href="../../config/">' + P.icon('config') + 'Configurações gerais</a>' : '') + '<button type="button" id="psb-sair">' + P.icon('out') + 'Sair</button>';
    rail.prepend(topo); topo.after(lista); rail.appendChild(pe);
    document.getElementById('psb-sair').onclick = async () => { await sb.auth.signOut(); location.href = '../../'; };
    document.documentElement.classList.remove('railopen');
    const pb = document.querySelector('.band .portalbtn'); if(pb){ pb.href = '../../'; pb.removeAttribute('target'); }
    // barra do topo e ferramentas comuns do CORA Wainer (iguais às outras páginas)
    if(!document.querySelector('.pt-topo')){
      const tb = document.createElement('div'); tb.className = 'topbar pt-topo';
      tb.innerHTML = P.topoHtml('pt-menu', '../../');
      const band = document.querySelector('.band'); (band || document.body.firstElementChild).before(tb);
      P.ferramentas({mount: tb, base: '../../', eu});
      document.querySelectorAll('.av-float').forEach(x => x.remove());
      tb.querySelector('#pt-menu').onclick = e => { e.stopPropagation(); document.body.classList.toggle('pt-gaveta'); };
      document.addEventListener('click', e => { if(document.body.classList.contains('pt-gaveta') && !e.target.closest('.rail')) document.body.classList.remove('pt-gaveta'); });
      rail.addEventListener('click', e => { if(e.target.closest('a,.nvi')) document.body.classList.remove('pt-gaveta'); });
    }
    // título com o caminho, como nas outras páginas
    const ey = document.querySelector('.band .eyebrow'), pg = pags.find(p => p.id === PAG);
    if(ey) ey.innerHTML = '<a href="../../">Início</a><span>›</span><a href="../../#financeiro">Financeiro</a><span>›</span><span>' + P.esc(pg ? pg.nome : '') + '</span>';
  };
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fazer); else fazer();
}
/* tema: o painel usa data-mode; o manual de cores do CORA Wainer usa data-theme */
new MutationObserver(() => { const m = document.documentElement.getAttribute('data-mode'); if(m && document.documentElement.getAttribute('data-theme') !== m) document.documentElement.setAttribute('data-theme', m); })
  .observe(document.documentElement, {attributes: true, attributeFilter: ['data-mode']});
})();
