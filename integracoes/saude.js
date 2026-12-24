/* Integrações › Saúde dos sistemas (#saude): estabilidade, uso do Supabase, automações e segurança.
   Dados: RPC sis_painel(p_dias) — permissão integracoes.saude; SQL em supabase/sql/saude_sistemas.sql.
   Coleta no próprio banco (pg_cron): sis-sondar (5 min) e sis-medir (1 h).
   Exposto em window.SaudeSistemas = {render(main, abasHtml), clique(e, render)}. */
(function(){
"use strict";
const P = window.Portal, sb = P.sb, esc = P.esc;
const R = {dias: 1, d: null, erro: "", lendo: false, form: false, tudo: false};
/* cotas do plano Pro do Supabase (supabase.com/docs › billing), conferidas em 24/12/2026 */
const COTA = {banco: 8e9, arquivos: 100e9, gb: 250, porGb: 0.09};
const IC = {
  ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  atencao: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M12 5v9M12 19v.01"/></svg>',
  critico: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M12 11v8M12 5v.01"/></svg>'
};
const num = n => Number(n || 0).toLocaleString("pt-BR");
const dec = (n, c) => Number(n || 0).toLocaleString("pt-BR", {minimumFractionDigits: 0, maximumFractionDigits: c == null ? 1 : c});
const tam = b => { b = Number(b || 0); const a = Math.abs(b); return a >= 1e9 ? dec(b / 1e9, 2) + " GB" : a >= 1e6 ? dec(b / 1e6, 0) + " MB" : dec(b / 1e3, 0) + " KB"; };
const TZ = {timeZone: "America/Sao_Paulo"};
const dh = t => t ? new Date(t).toLocaleString("pt-BR", Object.assign({day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}, TZ)).replace(",", "") : "—";
const dia = t => new Date(t).toLocaleDateString("pt-BR", Object.assign({day: "2-digit", month: "2-digit"}, TZ));
const hora = t => new Date(t).toLocaleTimeString("pt-BR", Object.assign({hour: "2-digit", minute: "2-digit"}, TZ));
const dur = ms => { const m = Math.max(1, Math.round(ms / 6e4)); return m < 60 ? m + " min" : m < 2880 ? dec(m / 60, 1) + " h" : Math.round(m / 1440) + " dias"; };
const ha = t => t ? "há " + dur(new Date(R.d.agora) - new Date(t)) : "sem registro";
const brD = d => String(d).slice(0, 10).split("-").reverse().join("/");
const selo = (n, t) => '<span class="sd-st ' + n + '">' + (IC[n] || "") + esc(t) + '</span>';
/* percentual sem arredondar 99,96 para 100 quando houve falha */
const pctUp = (b, n) => !n ? "—" : b === n ? "100%" : dec(Math.min(99.99, Math.floor(b * 1e4 / n) / 100), 2) + "%";
const nivel = (p) => p >= 90 ? "critico" : p >= 70 ? "atencao" : "ok";
const ROT = {"portal-push-resumo": "Avisos no celular", "portal-email": "E-mails automáticos", "vendas-backup-alerta": "Conferência das vendas", "chamados-tarefas-conferir": "Chamados e tarefas", "mkt-conteudo-programados": "Conteúdos programados", "form-pipedrive": "Formulários para o Pipedrive", "mig-conferir-resolvidos": "Pendências da migração", "moodle-inconsistencias": "Inconsistências do Moodle", "sis-sondar": "Teste dos sistemas (este painel)", "sis-medir": "Medida de uso (este painel)"};

/* nome claro das tabelas e funções mais pesadas (o nome técnico aparece ao lado) */
const NOMES = {sophia_lancamentos: "Lançamentos do Sophia", bot_etiquetas_plano: "Etiquetas do bot de disparos", aluno_indicadores_cache: "Score e indicadores dos alunos", aud_snap: "Cópias das auditorias", fin_docs: "Painéis do Financeiro", titulos_financeiros: "Títulos a receber", titulos_quitados: "Títulos quitados", cora_verificacao_asaas: "Verificação do Asaas", pagamentos_quitados: "Pagamentos quitados", contratos_financeiros: "Contratos financeiros", t_tit: "Auditoria de títulos", cora_conciliacao_financeira: "Conciliação financeira", sophia_conciliacao: "Conciliação do Sophia", rd_contatos: "Contatos do RD Station", matriculas: "Matrículas", pagamentos_financeiros: "Pagamentos", alunos: "Alunos", dist_painel: "Distribuição de leads", cora_recalcular_indicadores: "Recálculo do score dos alunos", cora_estornos_processar: "Conferência de estornos", vincular_documentos_legais: "Vínculo dos contratos assinados", pd_upsert_origem: "Origem dos negócios do Pipedrive", mkt_espelho_substituir: "Painel de Marketing", vendas_pd_sincronizar: "Vendas do Pipedrive", com_painel_consultora: "Painel das consultoras"};
const nomeT = n => NOMES[n] ? esc(NOMES[n]) + ' <small>' + esc(n) + ' · ' : esc(n) + ' <small>';

async function ler(){
  R.lendo = true; R.erro = ""; const q = R.dias;
  try{ const {data, error} = await sb.rpc("sis_painel", {p_dias: q}); if(error) throw error; if(q === R.dias) R.d = data; }
  catch(e){ if(q === R.dias) R.erro = e.message || String(e); }
  if(q === R.dias) R.lendo = false;
}
/* todos os intervalos do período, mesmo os sem medida */
function casas(){
  const d = R.d, h = d.grao === "hour", n = h ? 24 : d.dias, p = h ? 36e5 : 864e5, t0 = new Date(d.inicio).getTime();
  return Array.from({length: n}, (_, i) => t0 + i * p);
}
const achar = (L, t) => (L || []).find(x => Math.abs(new Date(x.t).getTime() - t) < 6e4);
const rotulo = t => R.d.grao === "hour" ? dia(t) + " às " + hora(t) : dia(t);
const eixo = () => { const c = casas(), f = R.d.grao === "hour" ? hora : dia; return '<div class="sd-eixo"><span>' + f(c[0]) + '</span><span>' + (R.d.grao === "hour" ? "agora" : "hoje") + '</span></div>'; };

function servico(s){
  const velho = !s.em || new Date(R.d.agora) - new Date(s.em) > 16 * 6e4;
  const st = velho ? ["", "Sem medida"] : s.ok ? ["ok", "No ar"] : ["critico", "Fora do ar"];
  const fita = casas().map(t => { const b = achar(s.baldes, t); if(!b) return '<i data-dica="' + esc(rotulo(t) + "\nSem medida") + '"></i>';
    const f = b.n - b.ok; return '<i class="' + (!f ? "ok" : b.ok / b.n < .9 ? "critico" : "atencao") + '" data-dica="' + esc(rotulo(t) + "\n" + (f ? f + " de " + b.n + " testes falharam" : "No ar em " + b.n + (b.n === 1 ? " teste" : " testes")) + (b.ms ? "\nResposta média: " + num(b.ms) + " ms" : "")) + '"></i>'; }).join("");
  return '<div class="sd-c"><div class="sd-sv"><div><h3>' + esc(s.nome) + '</h3><small>' + esc(s.descricao || "") + '</small></div>' + selo(st[0], st[1]) + '</div>'
    + '<div class="sd-num">' + pctUp(s.bons, s.n) + ' <small>no ar</small></div><div class="sd-fita" role="img" aria-label="' + esc(s.nome + ": " + pctUp(s.bons, s.n) + " no ar em " + s.n + " testes") + '">' + fita + '</div>' + eixo()
    + '<p class="nota" style="margin-top:8px">' + (s.media ? "Responde em " + num(s.media) + " ms" : "Sem resposta no período") + '</p>' + (!velho && !s.ok ? '<p class="nota">' + esc(s.erro || "") + '</p>' : '') + '</div>';
}
function medidor(t, desc, val, max, txt, nota){
  const p = max ? val * 100 / max : 0, n = nivel(p);
  return '<div class="sd-c"><h3>' + t + '</h3><p>' + desc + '</p><div class="sd-num">' + txt + '</div><div class="sd-med" role="img" aria-label="' + dec(p, 1) + '% usado"><i class="' + n + '" style="width:' + Math.min(100, p).toFixed(1) + '%"></i></div><p class="nota">' + (n === "ok" ? "" : selo(n, n === "critico" ? "No limite" : "Atenção") + " ") + nota + '</p></div>';
}
function transf(){
  const t = R.d.transferencia; let p = null, h;
  if(t){
    const a = new Date(t.ciclo_ini + "T00:00-03:00"), f = new Date(t.ciclo_fim + "T00:00-03:00"), tot = (f - a) / 864e5, ja = Math.min(tot, Math.max(1, (new Date(t.em) - a) / 864e5));
    p = {gb: +t.gb, prev: t.gb / ja * tot, velho: new Date(R.d.agora) > f || new Date(R.d.agora) - new Date(t.em) > 7 * 864e5};
    const n = p.prev > COTA.gb ? (p.gb >= COTA.gb * .9 ? "critico" : "atencao") : nivel(p.gb * 100 / COTA.gb);
    p.n = n;
    h = '<div class="sd-num">' + dec(p.gb) + ' <small>de ' + COTA.gb + ' GB</small></div><div class="sd-med"><i class="' + n + '" style="width:' + Math.min(100, p.gb * 100 / COTA.gb).toFixed(1) + '%"></i></div><p class="nota">No ritmo de quando foi anotado, fecha o ciclo com ' + dec(p.prev, 0) + ' GB' + (p.prev > COTA.gb ? ' (cerca de US$ ' + dec((p.prev - COTA.gb) * COTA.porGb, 2) + ' de excedente).' : ', dentro da cota.') + ' Anotado em ' + dh(t.em) + (p.velho ? '. Vale atualizar.' : '.') + '</p>';
  } else h = '<div class="sd-num">— <small>de ' + COTA.gb + ' GB</small></div><div class="sd-med"></div><p class="nota">Ainda sem anotação.</p>';
  h = '<div class="sd-c"><h3>Transferência do mês</h3><p>Dados que saem do Supabase (egress)</p>' + h + '<button type="button" class="sd-lk" data-sd-form style="margin-top:6px">' + (t ? "Atualizar" : "Anotar consumo") + '</button></div>';
  return {h, p};
}
function formTransf(){
  if(!R.form) return "";
  const t = R.d.transferencia || {};
  return '<div class="sd-c" style="margin-top:12px"><h3>Anotar a transferência</h3><p>O Supabase não deixa ler este número de forma automática. Abra a <a href="https://supabase.com/dashboard/org/_/usage" target="_blank" rel="noopener">página de uso do Supabase</a>, veja o total de Egress e as datas do ciclo e copie aqui.</p>'
    + '<div class="sd-form"><label>Consumo (GB)<input id="sd-gb" type="number" min="0" step="0.1" inputmode="decimal"></label><label>Início do ciclo<input id="sd-ini" type="date" value="' + esc(t.ciclo_ini || "") + '"></label><label>Fim do ciclo<input id="sd-fim" type="date" value="' + esc(t.ciclo_fim || "") + '"></label></div>'
    + '<button type="button" class="chip" aria-pressed="true" data-sd-salvar>Salvar</button> <button type="button" class="chip" data-sd-form>Cancelar</button></div>';
}
/* colunas empilhadas; séries de cima para baixo */
function colunas(L, series, vazio){
  const c = casas(), tot = c.map(t => { const x = achar(L, t); return x ? series.reduce((a, s) => a + Number(x[s.k] || 0), 0) : 0; }), mx = Math.max(...tot);
  if(!mx) return '<div class="sd-vz">' + vazio + '</div>';
  return (series.length > 1 ? '<div class="sd-leg">' + series.slice().reverse().map(s => '<span><i style="background:' + s.cor + '"></i>' + s.n + '</span>').join("") + '</div>' : '')
    + '<div class="sd-cols">' + c.map((t, i) => { const x = achar(L, t) || {};
      return '<span data-dica="' + esc(rotulo(t) + "\n" + series.slice().reverse().map(s => s.n + ": " + num(x[s.k])).join("\n")) + '">' + series.filter(s => Number(x[s.k])).map(s => '<i style="background:' + s.cor + ';height:' + Math.max(1.5, x[s.k] * 92 / mx).toFixed(1) + '%"></i>').join("") + '</span>'; }).join("") + '</div>' + eixo()
    + '<p class="nota" style="margin-top:6px">Maior ' + (R.d.grao === "hour" ? "hora" : "dia") + ': ' + num(mx) + '. Total no período: ' + num(tot.reduce((a, b) => a + b, 0)) + '.</p>';
}
function alertas(tr){
  const d = R.d, A = [];
  const add = (n, t, a) => A.push({n, t, a});
  (d.servicos || []).forEach(s => { if(!s.em || new Date(d.agora) - new Date(s.em) > 16 * 6e4) add("atencao", s.nome + " sem medida recente", "sd-est"); else if(!s.ok) add("critico", s.nome + " fora do ar", "sd-est"); });
  [["O banco", d.uso.banco + Number(d.uso.wal || 0), COTA.banco], ["O espaço de arquivos", d.uso.arquivos, COTA.arquivos], ["O número de conexões", d.uso.conexoes, d.uso.conexoes_max]].forEach(x => { const p = x[1] * 100 / x[2], n = nivel(p); if(n !== "ok") add(n, x[0] + " está em " + dec(p, 0) + "% do limite", "sd-uso"); });
  if(tr.p && tr.p.n !== "ok") add(tr.p.n, "Transferência perto ou acima da cota", "sd-uso");
  const at = (d.dados || []).filter(x => !x.ok); if(at.length) add("atencao", at.length === 1 ? "Dados de " + at[0].nome + " atrasados" : at.length + " fontes de dados atrasadas", "sd-aut");
  const rf = (d.rotinas || []).filter(x => x.situacao === "failed"); if(rf.length) add("atencao", rf.length === 1 ? "Rotina " + (ROT[rf[0].nome] || rf[0].nome) + " falhou na última vez" : rf.length + " rotinas falharam na última vez", "sd-aut");
  if(d.erros_abertos) add("atencao", num(d.erros_abertos) + (d.erros_abertos === 1 ? " erro de automação sem tratar" : " erros de automação sem tratar"), "sd-aut");
  const sg = d.seguranca.filter(x => x.nivel === "critico"), sa = d.seguranca.filter(x => x.nivel === "atencao");
  if(sg.length) add("critico", sg.length + (sg.length === 1 ? " ponto grave" : " pontos graves") + " de segurança", "sd-seg");
  if(sa.length) add("atencao", sa.length + (sa.length === 1 ? " ponto" : " pontos") + " de segurança para melhorar", "sd-seg");
  return A;
}
function corpo(){
  if(R.erro) return '<div class="panel"><p>Não consegui carregar o painel: ' + esc(R.erro) + '</p></div>';
  if(!R.d) return '<div class="panel"><p>Carregando…</p></div>';
  const d = R.d, tr = transf(), A = alertas(tr), pior = A.some(a => a.n === "critico") ? "critico" : A.length ? "atencao" : "ok";
  const noAr = (d.servicos || []).every(s => s.ok);
  const tit = pior === "critico" ? "Precisa de ação agora" : noAr ? (A.length ? "Sistemas no ar, com pontos para acompanhar" : "Tudo funcionando") : "Há sistemas para conferir";
  let h = '<div class="sd-topo ' + pior + '"><span class="ic">' + IC[pior] + '</span><div><b>' + tit + '</b><p>' + (A.length ? A.map(a => '<a href="#" data-sd-ir="' + a.a + '">' + esc(a.t) + '</a>').join(" · ") : "Nenhum alerta de estabilidade, uso, automações ou segurança.") + '</p></div></div>';
  h += '<div class="sd-bar">' + [[1, "24 horas"], [7, "7 dias"], [30, "30 dias"]].map(x => '<button type="button" class="chip" data-sd-dias="' + x[0] + '" aria-pressed="' + (R.dias === x[0]) + '">' + x[1] + '</button>').join("") + '<span class="sp"></span><small>Lido às ' + hora(d.agora) + '</small><button type="button" class="chip" data-sd-ler>Atualizar</button></div>';

  h += '<h2 class="sd-h" id="sd-est">Estabilidade</h2><p class="sd-sub">Cada sistema é testado a cada 5 minutos pela internet. Verde é no ar; cinza ainda não tem medida' + (d.desde && new Date(d.desde) > new Date(d.inicio) ? ' (os testes começaram em ' + dh(d.desde) + ')' : '') + '.</p>'
    + '<div class="sd-g4">' + (d.servicos || []).map(servico).join("") + '</div>';
  h += '<div class="sd-c" style="margin-top:12px"><h3>Quedas dos últimos ' + Math.max(7, d.dias) + ' dias</h3>' + (d.quedas.length ? '<ul class="sd-l">' + d.quedas.map(q => '<li><div><b>' + esc(q.nome) + '</b><small>' + dh(q.ini) + (q.erro ? ' · ' + esc(q.erro) : '') + '</small></div>' + (q.fim ? '<span class="sd-st">durou até ' + dur(new Date(q.fim) - new Date(q.ini)) + '</span>' : selo("critico", "Ainda fora")) + '</li>').join("") + '</ul>' : '<p style="margin:0">Nenhuma queda registrada' + (d.desde ? ' desde ' + dh(d.desde) : '') + '.</p>') + '</div>';

  const cr = d.crescimento, dc = cr ? (new Date(d.agora) - new Date(cr.de)) / 864e5 : 0;
  const usado = Number(d.uso.banco) + Number(d.uso.wal || 0);
  let notaB = dec(usado * 100 / COTA.banco, 0) + "% do espaço incluído no plano. ";
  if(dc >= 3){ const pd = cr.bytes / dc; notaB += pd > 1e5 ? "Cresce " + tam(pd) + " por dia; nesse ritmo enche em " + dur((COTA.banco - usado) / pd * 864e5) + "." : "Tamanho estável."; } else notaB += "O ritmo de crescimento aparece após 3 dias de medida.";
  h += '<h2 class="sd-h" id="sd-uso">Uso do Supabase</h2><p class="sd-sub">Quanto já usamos do que o plano Pro inclui, para não ter cobrança extra.</p><div class="sd-g4">'
    + medidor("Banco de dados", "Dados e registro de mudanças", usado, COTA.banco, tam(usado) + ' <small>de 8 GB</small>', notaB)
    + tr.h
    + medidor("Arquivos", "Fotos, anexos e documentos", d.uso.arquivos, COTA.arquivos, tam(d.uso.arquivos) + ' <small>de 100 GB</small>', num(d.uso.arquivos_n) + " arquivos guardados.")
    + medidor("Conexões agora", "Ligações abertas com o banco", d.uso.conexoes, d.uso.conexoes_max, num(d.uso.conexoes) + ' <small>de ' + num(d.uso.conexoes_max) + '</small>', "Se encher, o CORA e as automações travam. " + dec(d.uso.cache, 1) + "% das leituras saem da memória" + (d.uso.cache >= 95 ? " (ótimo)." : " (abaixo do ideal, 95%)."))
    + '</div>' + formTransf();
  h += '<div class="sd-g2" style="margin-top:14px"><div class="sd-c"><h3>Quem consulta o banco</h3><p>Número de consultas, por ' + (d.grao === "hour" ? "hora" : "dia") + '</p>'
    + colunas(d.medidas, [{k: "publico", n: "Formulários públicos", cor: "var(--dado-4)"}, {k: "pessoas", n: "Pessoas no CORA", cor: "var(--dado-2)"}, {k: "automacoes", n: "Automações", cor: "var(--dado-1)"}], "O gráfico começa a se formar após a segunda medida (uma por hora).") + '</div>';
  const T = (d.tabelas || []).slice(0, R.tudo ? 15 : 6), mt = Math.max(1, ...T.map(t => t.bytes));
  h += '<div class="sd-c"><h3>O que mais ocupa espaço</h3><p>Maiores tabelas do banco</p>' + T.map(t => '<div class="sd-hb"><b>' + nomeT(t.nome) + (t.linhas ? "~" + num(t.linhas) + " linhas" : "") + '</small></b><span>' + tam(t.bytes) + '</span><i style="width:' + (t.bytes * 100 / mt).toFixed(1) + '%"></i></div>').join("") + '<button type="button" class="sd-lk" data-sd-tudo>' + (R.tudo ? "Ver menos" : "Ver mais") + '</button></div></div>';
  const Q = (d.consultas || []).slice(0, 8), mq = Math.max(1, ...Q.map(q => q.seg));
  h += '<div class="sd-c" style="margin-top:14px"><h3>O que mais exige do banco</h3><p>Tempo somado de trabalho desde ' + dia(d.consultas_desde) + '. É por aqui que se começa quando o sistema fica lento.</p><div class="sd-leg"><span><i style="background:var(--dado-1)"></i>Automações</span><span><i style="background:var(--dado-2)"></i>Pessoas no CORA</span></div>'
    + Q.map(q => '<div class="sd-hb"><b>' + nomeT(q.nome) + num(q.vezes) + ' vezes, ' + (q.media >= 1000 ? dec(q.media / 1000) + " s" : num(q.media) + " ms") + ' cada</small></b><span>' + dur(q.seg * 1000) + '</span><i class="' + (q.papel === "service_role" ? "" : "p") + '" style="width:' + (q.seg * 100 / mq).toFixed(1) + '%"></i></div>').join("") + '</div>';

  const dt = d.dados || [], ok = dt.filter(x => x.ok).length;
  h += '<h2 class="sd-h" id="sd-aut">Automações</h2><p class="sd-sub">Estar no ar não basta: aqui se vê se os dados estão mesmo chegando.</p><div class="sd-g2"><div class="sd-c"><h3>Dados chegando ao CORA</h3><p>' + ok + ' de ' + dt.length + ' fontes em dia</p><ul class="sd-l">'
    + dt.map(x => '<li><div>' + esc(x.nome) + '<small>Última ' + ha(x.em) + ' · a cada ' + esc(x.cada) + '</small></div>' + selo(x.ok ? "ok" : "atencao", x.ok ? "Em dia" : "Atrasado") + '</li>').join("") + '</ul></div>'
    + '<div class="sd-c"><h3>Rotinas internas do banco</h3><p>Tarefas automáticas, no período escolhido</p><ul class="sd-l">'
    + (d.rotinas || []).map(x => '<li><div>' + esc(ROT[x.nome] || x.nome) + '<small>' + (x.n ? num(x.n) + (x.n === 1 ? " execução" : " execuções") + (x.falhas ? ", " + num(x.falhas) + (x.falhas === 1 ? " falha" : " falhas") : "") : "Ainda não rodou no período") + '</small></div>' + (!x.ativa ? selo("", "Desligada") : x.situacao === "failed" ? selo("critico", "Falhou") : !x.n ? selo("", "Sem registro") : selo("ok", "Funcionando")) + '</li>').join("") + '</ul></div></div>';
  h += '<div class="sd-c" style="margin-top:14px"><h3>Erros e pendências das automações</h3><p>Da central de erros. ' + (d.erros_abertos ? num(d.erros_abertos) + ' erros ainda sem tratar. ' : 'Nenhum erro sem tratar. ') + '<a href="#mapa">Ver por fluxo no Mapa de integrações</a></p>'
    + colunas(d.erros, [{k: "pendencias", n: "Pendências", cor: "var(--dado-2)"}, {k: "erros", n: "Erros", cor: "var(--dado-4)"}], "Nenhum erro ou pendência no período.") + '</div>';

  const O = {critico: 0, atencao: 1, info: 2, ok: 3}, S = d.seguranca.slice().sort((a, b) => O[a.nivel] - O[b.nivel]), av = S.filter(x => x.nivel !== "info");
  h += '<h2 class="sd-h" id="sd-seg">Segurança das informações</h2><p class="sd-sub">' + av.filter(x => x.nivel === "ok").length + ' de ' + av.length + ' verificações em ordem, conferidas agora. Toque num item para entender.</p><div class="sd-c sd-sg">'
    + S.map(x => '<details' + (x.nivel === "critico" ? " open" : "") + '><summary><span class="bo ' + x.nivel + '" title="' + ({ok: "Em ordem", atencao: "Atenção", critico: "Grave", info: "Para conferir"})[x.nivel] + '">' + IC[x.nivel] + '</span><span>' + esc(x.titulo) + '</span><em>' + esc(x.id === "copia" ? ha(x.valor) : x.valor) + '</em></summary><div><p>' + esc(x.texto) + '</p>' + (x.itens.length ? '<p><b>' + x.itens.map(esc).join(", ") + '</b></p>' : '') + '</div></details>').join("") + '</div>';
  h += '<p class="sd-sub" style="margin-top:16px">Mais detalhes: <a href="https://supabase.com/dashboard/project/udrkosneptkoidnxyqjx/advisors/security" target="_blank" rel="noopener">recomendações do Supabase</a> · <a href="https://status.supabase.com" target="_blank" rel="noopener">situação geral do Supabase</a></p>';
  return h;
}
let tempo = null;
function pintar(){ const b = document.getElementById("sd-corpo"); if(b) b.innerHTML = corpo(); }
function atualizar(){ return ler().then(pintar); }
function render(main, abas){
  main.innerHTML = abas + '<h1>Saúde dos sistemas</h1><p style="color:var(--muted);margin-top:4px">Se está tudo no ar, quanto usamos do banco de dados e se as informações estão protegidas.</p><div id="sd-corpo">' + corpo() + '</div>';
  if(!R.lendo && (!R.d || Date.now() - new Date(R.d.agora) > 6e4)) atualizar();
  if(!tempo) tempo = setInterval(() => { if(document.getElementById("sd-corpo") && !document.hidden && !R.form && !R.lendo && !document.querySelector(".sd-sg details[open]")) atualizar(); }, 3e5);
}
function clique(e){
  const t = e.target, c = s => t.closest(s); let x;
  if((x = c("[data-sd-dias]"))){ R.dias = +x.dataset.sdDias; document.querySelectorAll("[data-sd-dias]").forEach(b => b.setAttribute("aria-pressed", String(b === x))); atualizar(); return true; }
  if((x = c("[data-sd-ler]"))){ x.disabled = true; x.textContent = "Lendo…"; atualizar(); return true; }
  if((x = c("[data-sd-ir]"))){ e.preventDefault(); const a = document.getElementById(x.dataset.sdIr); if(a) a.scrollIntoView({behavior: "smooth", block: "start"}); return true; }
  if(c("[data-sd-tudo]")){ R.tudo = !R.tudo; pintar(); return true; }
  if(c("[data-sd-form]")){ R.form = !R.form; pintar(); if(R.form){ const g = document.getElementById("sd-gb"); if(g) g.focus(); } return true; }
  if((x = c("[data-sd-salvar]"))){
    const v = id => document.getElementById(id).value; if(v("sd-gb") === "" || !v("sd-ini") || !v("sd-fim")){ alert("Preencha o consumo e as datas do ciclo."); return true; }
    x.disabled = true; sb.rpc("sis_transferencia_salvar", {p_gb: +v("sd-gb"), p_ini: v("sd-ini"), p_fim: v("sd-fim")}).then(({error}) => { if(error){ alert(error.message); x.disabled = false; return; } R.form = false; atualizar(); }); return true;
  }
  return false;
}
/* dica ao passar o mouse ou tocar */
function dica(e){
  const a = e.target.closest && e.target.closest("[data-dica]"); let b = document.getElementById("sd-dica");
  if(!a){ if(b) b.remove(); return; }
  if(!b){ b = document.createElement("div"); b.id = "sd-dica"; document.body.appendChild(b); }
  b.textContent = a.dataset.dica; const r = a.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight;
  b.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + "px"; b.style.top = (r.top - h - 8 < 8 ? r.bottom + 8 : r.top - h - 8) + "px";
}
document.addEventListener("pointerover", dica); document.addEventListener("pointerdown", dica);
document.addEventListener("scroll", () => { const b = document.getElementById("sd-dica"); if(b) b.remove(); }, {passive: true, capture: true});
window.SaudeSistemas = {render, clique};
})();
