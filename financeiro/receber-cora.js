/* Contas a Receber no CORA Wainer: importação direto do CORA.
   - Títulos em aberto: RPC fin_receber_titulos (títulos A receber/Vencido já vencidos, das turmas em andamento,
     de todas as origens do CORA: Sophia, Asaas e Pagar.me), no mesmo formato de linha da planilha.
   - Alunos ativos: RPC fin_receber_ativos (matrículas Ativa por curso e turma).
   - Opcional: atualização automática diária (cfg/auto), na primeira abertura do dia por um administrador.
   Usa as funções do próprio painel (impDraft, drawImpPrev, saveImport, write, logAct…). */
(function(){
"use strict";
const F = window.__fin; if(!F) return;
const sb = F.sb;
const hoje = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const quando = () => new Date().toLocaleString('pt-BR', {day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'});
const ehAdm = () => { try{ return !!canAdm; }catch(_){ return false; } };

async function titulosCora(){
  const {data, error} = await sb.rpc('fin_receber_titulos');
  if(error) throw new Error(error.message);
  return (data || []).map(r => [r[0], r[1], r[2] || '', Number(r[3]) || 0, Number(r[4]) || Number(r[3]) || 0, r[5] || '', r[6] || '', r[7] || 'Sem turma', r[8] || '', r[9] || '']);
}

async function puxarTitulos(auto){
  const b = $('i-cora');
  if(!ehAdm()){ toast('Só quem administra o Contas a Receber pode importar.'); return false; }
  b.disabled = true; $('i-file-n').textContent = 'Buscando no CORA e no Omie os títulos vencidos e não pagos…';
  try{
    const rows = await titulosCora();
    if(!rows.length){ $('i-file-n').textContent = 'Nenhum título vencido no CORA nem no Omie.'; return false; }
    impDraft = {file: 'CORA e Omie · ' + quando(), rows, skipped: 0, ref: hoje().slice(0, 7), origem: 'cora'};
    $('i-file-n').textContent = rows.length + ' títulos lidos do CORA e do Omie. Confira o resumo e salve.';
    drawImpPrev();
    if(auto) await saveImport();
    return true;
  }catch(e){
    $('i-file-n').textContent = 'Não consegui ler o CORA e o Omie agora: ' + (e && e.message || 'erro') + '. Tente de novo ou use a planilha.';
    return false;
  }finally{ b.disabled = false; }
}

async function puxarAtivos(){
  if(!ehAdm()){ toast('Só quem administra o Contas a Receber pode importar.'); return; }
  const b = $('a-cora'); b.disabled = true;
  try{
    const {data, error} = await sb.rpc('fin_receber_ativos');
    if(error) throw new Error(error.message);
    const out = (data || []).filter(r => r.curso && r.n > 0);
    const antes = (cfg.ativos && cfg.ativos.excl) || null;
    const excl = antes || [...new Set(out.map(r => r.curso))].filter(c => /jornada|congresso|evento/i.test(c));
    const ok = await write(() => db.doc('cfg/ativos').set({rows: out, excl, at: new Date().toISOString(), by: myId, file: 'CORA · ' + quando()}), 'Base de alunos ativos atualizada pelo CORA');
    if(ok) logAct('Puxou do CORA a base de alunos ativos (' + out.reduce((s, r) => s + r.n, 0) + ' alunos)');
  }catch(e){ toast('Não consegui ler o CORA agora.'); }
  finally{ b.disabled = false; }
}

$('i-cora').onclick = () => puxarTitulos(false);
$('a-cora').onclick = puxarAtivos;
$('i-auto').onchange = async () => {
  const on = $('i-auto').checked;
  const ok = await write(() => db.doc('cfg/auto').set({on, at: new Date().toISOString(), by: myId}), on ? 'Atualização diária ligada' : 'Atualização diária desligada');
  if(ok) logAct(on ? 'Ligou a atualização diária pelo CORA' : 'Desligou a atualização diária pelo CORA');
};

/* mostra o estado da opção e roda a atualização do dia, se ligada */
let rodouHoje = false;
setInterval(() => {
  try{
    const a = cfg && cfg.auto; const box = $('i-auto');
    if(box && document.activeElement !== box) box.checked = !!(a && a.on);
    $('i-auto-l').hidden = !ehAdm(); $('i-cora').hidden = !ehAdm(); $('a-cora').hidden = !ehAdm();
    if(rodouHoje || !a || !a.on || !ehAdm() || !loaded.imp || !loaded.cfg || !loaded.al) return;
    const im = latestImp();
    if(im && String(im.at || '').slice(0, 10) === hoje()) { rodouHoje = true; return; }
    if(impDraft) return;
    rodouHoje = true;
    puxarTitulos(true).then(ok => { if(ok) toast('Títulos atualizados pelo CORA'); });
  }catch(_){}
}, 1500);
})();
