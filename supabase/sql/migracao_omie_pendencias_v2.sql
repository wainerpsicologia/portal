-- Financeiro › Pendências da migração CORA → Omie — versão 2 (21/12/2026).
-- Acrescenta ao painel o que saiu do cruzamento do CORA com os gateways (Sophia, Asaas, Pagar.me, Hotmart)
-- e com as matrículas do Sophia, e o filtro por produto (curso).
--
-- Dois tipos de caso:
--  * AO VIVO (calculados sobre a base a cada abertura): os 11 tipos da v1 e mais
--      cob_saida        — título em aberto de quem saiu (cancelou, transferiu) ou trancou, vencendo depois da saída
--      titulo_sem_aluno — título (desde 2025) sem aluno ligado: o Omie não tem para quem lançar
--  * FOTO DE AUDITORIA (mig_pendencias_snap, gravada pelo Claude a cada cruzamento): cobranças indevidas nos gateways
--    e diferenças com as matrículas do Sophia. Cada linha tem uma regra que a faz sumir sozinha:
--      regra 'a' — some quando o título do CORA deixa de estar em aberto e a cobrança do Asaas não está mais pendente
--      regra 's' — some quando a cobrança do Asaas deixa de estar pendente (o webhook do Asaas atualiza o CORA)
--      regra 'm' — o problema está fora do CORA (ex.: no Sophia): só sai quando alguém marca Resolvido / Não migra
--      mat_status_sophia — some quando a matrícula do CORA fica com o mesmo status do Sophia
--      mat_falta_cora    — some quando o aluno passa a ter matrícula do curso no CORA

create table if not exists mig_pendencias_snap (
  tipo text not null, chave text not null,
  titulo text, id_aluno text, id_contrato text, curso text,
  regra text not null default 'm', ref text, nome text, detalhe text, valor numeric,
  fonte text, criado timestamptz not null default now(),
  primary key (tipo, chave)
);
alter table mig_pendencias_snap enable row level security;   -- sem política: só as funções (security definer) leem
revoke all on mig_pendencias_snap from anon, authenticated;

drop function if exists mig_pendencias_lista(text, text, text, int, int);
drop function if exists mig_pendencias_resumo();
drop function if exists mig_pendencias_base();

create or replace function mig_pendencias_base() returns table (tipo text, chave text, id_aluno text, id_contrato text, valor numeric, detalhe text, sugestao text, curso text)
language sql stable security definer set search_path = public as $$
  with abertos as (
    select t.* from titulos_financeiros t where t."SituacaoOriginal" in ('A receber','Vencido') and t."DataRecebimento" is null
  ), soma as (
    select "IDContrato", sum("ValorBruto") ab, count(*) filter (where "DataVencimento" > current_date) fut from abertos where coalesce("IDContrato",'') <> '' group by 1
  ), ctr as (
    select c.*, m."StatusMatricula" sm, coalesce(s.ab,0) ab, coalesce(s.fut,0) fut,
      (select count(*) from titulos_financeiros x where x."IDContrato" = c."IDContrato") ntit
    from contratos_financeiros c left join matriculas m on m."IDMatrícula" = c."IDMatrícula" left join soma s on s."IDContrato" = c."IDContrato"
  ), migra as (
    select * from ctr where coalesce(sm, "StatusMatriculaCORA") in ('Ativa','Trancada') or ab > 0.009 or coalesce("ValorEmAberto",0) > 0.009
  ), alunos_migra as (
    select distinct a.* from alunos a join migra on migra."IDAluno" = a."IDAluno"
  ), mapa as (
    select distinct dados->>'IDTurma' turma from cora_integracoes where coalesce(dados->>'IDTurma','') <> '' and coalesce(dados->>'IDServicoOMIE','') <> ''
  ), casos as (
  -- 1. contrato sem curso
  select 'contrato_sem_curso' tipo, c."IDContrato" chave, c."IDAluno" id_aluno, c."IDContrato" id_contrato, c."ValorContratado" valor,
    concat_ws(' · ', nullif(c."ItemVendido",''), 'matrícula ' || lower(coalesce(c.sm, c."StatusMatriculaCORA",'?')), case when c.ab > 0 then 'R$ ' || to_char(c.ab,'FM999G990D00') || ' em aberto' end) detalhe,
    nullif(c."ItemVendido",'') sugestao, null::text curso
  from migra c where coalesce(c."IDCurso",'') = ''
  union all
  -- 2. título em aberto sem contrato (ou com contrato que não existe)
  select 'titulo_sem_contrato', t."IDTitulo", t."IDAluno", nullif(t."IDContrato",''), t."ValorBruto",
    concat_ws(' · ', t."Descricao", to_char(t."DataVencimento",'DD/MM/YYYY'), t."Origem", case when coalesce(t."IDContrato",'') <> '' then 'contrato ' || t."IDContrato" || ' não existe' end),
    null, null
  from abertos t where coalesce(t."IDContrato",'') = '' or not exists (select 1 from contratos_financeiros c where c."IDContrato" = t."IDContrato")
  union all
  -- 3. contrato com saldo e nenhum título (fora Hotmart, que vira OS)
  select 'contrato_sem_titulo', c."IDContrato", c."IDAluno", c."IDContrato", c."ValorEmAberto",
    concat_ws(' · ', nullif(c."ItemVendido",''), c."OrigemContrato", 'venda ' || to_char(c."DataVenda",'DD/MM/YYYY')), null, null
  from ctr c where c.ntit = 0 and coalesce(c."ValorEmAberto",0) > 0.009 and coalesce(c."OrigemContrato",'') not ilike '%hotmart%'
  union all
  -- 4. contrato de aluno que não existe
  select 'contrato_aluno_inexistente', c."IDContrato", c."IDAluno", c."IDContrato", c."ValorContratado", 'IDAluno ' || coalesce(c."IDAluno",'vazio') || ' não está na aba Alunos', null, null
  from ctr c where not exists (select 1 from alunos a where a."IDAluno" = c."IDAluno") and (c.ab > 0 or coalesce(c.sm,'') in ('Ativa','Trancada'))
  union all
  -- 5. CPF ausente ou inválido
  select 'cpf', a."IDAluno", a."IDAluno", null, null::numeric,
    case when regexp_replace(coalesce(a."CPF",''),'\D','','g') = '' then 'CPF ausente' else 'CPF inválido: ' || a."CPF" end, null, null
  from alunos_migra a where coalesce(a."AlunoInternacional"::text,'') not in ('Sim','true') and not mig_cpf_ok(a."CPF")
  union all
  -- 6. endereço ausente ou incompleto
  select 'endereco', a."IDAluno", a."IDAluno", null, null::numeric,
    case when coalesce(trim(a."Endereço"),'') = '' then 'Sem endereço'
      else 'Endereço incompleto: falta ' || concat_ws(', ',
        case when coalesce(trim(a."Cidade"),'') = '' then 'cidade' end,
        case when coalesce(trim(a."Estado"),'') !~ '^[A-Za-z]{2}$' then 'UF (2 letras)' end,
        case when length(regexp_replace(coalesce(a."CEP",''),'\D','','g')) <> 8 then 'CEP' end) end, null, null
  from alunos_migra a where coalesce(a."AlunoInternacional"::text,'') not in ('Sim','true')
    and (coalesce(trim(a."Endereço"),'') = '' or coalesce(trim(a."Cidade"),'') = '' or coalesce(trim(a."Estado"),'') !~ '^[A-Za-z]{2}$'
         or length(regexp_replace(coalesce(a."CEP",''),'\D','','g')) <> 8)
  union all
  -- 7. cancelamento/trancamento efetivado e matrícula ainda Ativa
  select 'saida_nao_aplicada', v."IDMovimentacao", m."IDAluno", (select c."IDContrato" from contratos_financeiros c where c."IDMatrícula" = m."IDMatrícula" limit 1), null::numeric,
    v."TipoMovimentacao" || ' efetivado em ' || coalesce(to_char(coalesce(v."DataCancelamento_C", v."DataTrancamento", v."DataSolicitacao"),'DD/MM/YYYY'),'?') || ' · matrícula ' || m."IDMatrícula" || ' Ativa'
      || coalesce(' · outras: ' || (select string_agg(v2."TipoMovimentacao" || ' ' || lower(v2."StatusSolicitacao"), ', ') from movimentacoes v2 where v2."Matricula" = v."Matricula" and v2."IDMovimentacao" <> v."IDMovimentacao"), ''),
    case when v."TipoMovimentacao" ilike 'cancel%' then 'Cancelada' else 'Trancada (ou registrar a volta do aluno)' end, m."IDCurso"
  from movimentacoes v join matriculas m on m."IDMatrícula" = v."Matricula"
  where v."StatusSolicitacao" ilike 'efetiv%' and m."StatusMatricula" = 'Ativa' and (v."TipoMovimentacao" ilike 'cancel%' or v."TipoMovimentacao" ilike 'tranc%')
  union all
  -- 8. matrícula ativa com fim de acesso passado
  select 'acesso_vencido', m."IDMatrícula", m."IDAluno", null, null::numeric,
    m."IDCurso" || ' · acesso até ' || to_char(m."DataFimAcesso",'DD/MM/YYYY'),
    case when m."IDCurso" like 'EXT%' then 'Concluída' else 'Conferir renovação na Hotmart' end, m."IDCurso"
  from matriculas m where m."StatusMatricula" = 'Ativa' and m."DataFimAcesso" < current_date
  union all
  -- 9. contrato em divergência que migra
  select 'divergencia', c."IDContrato", c."IDAluno", c."IDContrato", c.ab, coalesce(c."DetalheDivergencia", c."MotivoStatusContrato", 'Divergência encontrada'), null, null
  from migra c where c."StatusContrato" = 'Divergência encontrada'
  union all
  -- 10. saiu do curso e tem parcelas futuras em aberto
  select 'saida_com_parcelas', c."IDContrato", c."IDAluno", c."IDContrato", c.ab,
    'matrícula ' || lower(c.sm) || ' · ' || c.fut || ' parcela(s) a vencer', 'Confirmar acordo/multa ou baixar', null
  from ctr c where c.sm in ('Cancelada','Trancada','Transferida') and c.fut > 0
  union all
  -- 11. turma sem serviço do Omie
  select 'turma_sem_omie', c."IDContrato", c."IDAluno", c."IDContrato", c.ab, 'turma ' || coalesce(nullif(c."IDTurma",''),'vazia') || ' sem serviço do Omie na aba INTEGRAÇÕES', null, null
  from ctr c where c.fut > 0 and coalesce(c."IDCurso",'') <> '' and not exists (select 1 from mapa where mapa.turma = c."IDTurma")
  union all
  -- 12. (ao vivo) título em aberto de quem saiu ou trancou, vencendo depois da saída
  select 'cob_saida', t."IDTitulo", t."IDAluno", t."IDContrato", t."ValorBruto",
    concat_ws(' · ', t."Descricao", 'vence ' || to_char(t."DataVencimento",'DD/MM/YYYY'),
      'matrícula ' || lower(m."StatusMatricula") || coalesce(' em ' || to_char(coalesce(m."DataCancelamento", m."DataTransferência", m."DataTrancamento"),'DD/MM/YYYY'),''),
      'cobrado em ' || coalesce(t."GatewayCobranca", t."Origem"),
      case when t."SituacaoAsaas" in ('Aguardando pagamento','Vencida') then 'Asaas ' || lower(t."SituacaoAsaas") end),
    case when m."StatusMatricula" = 'Trancada' then 'Suspender no gateway se o trancamento para a cobrança' else 'Baixar no gateway, salvo acordo/multa' end, null
  from abertos t join contratos_financeiros c on c."IDContrato" = t."IDContrato" join matriculas m on m."IDMatrícula" = c."IDMatrícula"
  where m."StatusMatricula" in ('Cancelada','Trancada','Transferida')
    and t."DataVencimento" > coalesce(m."DataCancelamento", m."DataTransferência", m."DataTrancamento", date '1900-01-01')
    and coalesce(t."ClassificacaoTitulo",'') not in ('Rescisão / multa','Taxa de trancamento')
  union all
  -- 13. (ao vivo) título desde 2025 sem aluno ligado
  select 'titulo_sem_aluno', t."IDTitulo", null, nullif(t."IDContrato",''), coalesce(t."ValorRecebido", t."ValorBruto"),
    concat_ws(' · ', t."Descricao", t."SituacaoOriginal", to_char(coalesce(t."DataRecebimento", t."DataVencimento"),'DD/MM/YYYY'), t."Origem"),
    (select substring(mc.motivo from 'sacado: ([^)]+)') from mig_correcoes mc where mc.chave = t."IDTitulo" and mc.acao = 'insert' and mc.motivo like '%sacado:%' limit 1), null
  from titulos_financeiros t where coalesce(t."IDAluno",'') = '' and t."DataVencimento" >= date '2025-01-01'
    and t."SituacaoOriginal" in ('A receber','Vencido','Recebido')
  union all
  -- 14. (foto de auditoria) cobranças indevidas nos gateways
  select s.tipo, s.chave, coalesce(s.id_aluno, t."IDAluno"), coalesce(s.id_contrato, nullif(t."IDContrato",'')), coalesce(s.valor, t."ValorBruto", t."ValorPrevisto"),
    concat_ws(' · ', coalesce(t."Descricao", s.titulo), 'vence ' || to_char(t."DataVencimento",'DD/MM/YYYY'),
      'cobrado em ' || coalesce(t."GatewayCobranca", t."Origem"),
      'no CORA: ' || lower(t."SituacaoOriginal") || case when t."SituacaoAsaas" is not null then ' · Asaas: ' || lower(t."SituacaoAsaas") else '' end,
      case s.tipo
        when 'cob_ja_paga' then case when s.ref <> '' then 'pago em ' || s.ref || coalesce(' (' || lower(r."SituacaoOriginal") || coalesce(' em ' || to_char(r."DataRecebimento",'DD/MM/YYYY'),'') || ')','') else 'parcela já paga ou baixada no CORA' end
        when 'cob_dobro' then 'mesma parcela também em ' || s.ref || coalesce(' (' || lower(r."SituacaoOriginal") || ')','')
        when 'cob_encerrado' then 'contrato ' || lower(coalesce(c."StatusContrato",'?'))
        when 'asaas_sem_cadastro' then 'pagador sem cadastro no CORA'
        else s.ref end),
    case s.tipo
      when 'cob_ja_paga' then 'Baixar/cancelar no gateway onde ainda está em aberto'
      when 'cob_sophia_aberto' then 'Baixar no Sophia (o pagamento já entrou no gateway)'
      when 'cob_dobro' then 'Baixar uma das duas no gateway'
      when 'cob_encerrado' then 'Cancelar no gateway ou rever o status do contrato'
      when 'cob_pago_2x' then 'Conferir no extrato; se entrou duas vezes, devolver ou abater'
      when 'asaas_sem_cadastro' then coalesce('Pagador: ' || nullif(s.nome,'') || ' · ','') || 'conferir se a venda existe; se não, cancelar no Asaas'
      when 'recebido_sem_comprovante' then 'Conferir no extrato se o pagamento entrou'
    end, null
  from mig_pendencias_snap s
  left join titulos_financeiros t on t."IDTitulo" = s.titulo
  left join titulos_financeiros r on r."IDTitulo" = s.ref
  left join contratos_financeiros c on c."IDContrato" = coalesce(s.id_contrato, t."IDContrato")
  where (s.tipo like 'cob\_%' or s.tipo in ('asaas_sem_cadastro','recebido_sem_comprovante'))
    and (
      s.regra = 'm'
      or (s.regra = 's' and t."SituacaoAsaas" in ('Aguardando pagamento','Vencida') and (s.tipo <> 'asaas_sem_cadastro' or coalesce(t."IDAluno",'') = ''))
      or (s.regra = 'a' and (t."SituacaoOriginal" in ('A receber','Vencido') or t."SituacaoAsaas" in ('Aguardando pagamento','Vencida')))
    )
  union all
  -- 15. (foto do Sophia) matrícula com status diferente do Sophia — some quando o CORA fica igual
  select s.tipo, s.chave, m."IDAluno", (select c."IDContrato" from contratos_financeiros c where c."IDMatrícula" = m."IDMatrícula" limit 1), null::numeric,
    s.detalhe, 'Conferir com o Educacional qual está certo; se for o Sophia, aplicar ' || s.ref || ' na matrícula', m."IDCurso"
  from mig_pendencias_snap s join matriculas m on m."IDMatrícula" = s.chave
  where s.tipo = 'mat_status_sophia' and m."StatusMatricula" is distinct from s.ref
  union all
  -- 16. (foto do Sophia) matrícula do Sophia sem matrícula no CORA — some quando o aluno passa a ter o curso
  select s.tipo, s.chave, s.id_aluno, null, null::numeric, s.detalhe,
    'Conferir a venda (Pipedrive/Sophia) e criar a matrícula no CORA, ou corrigir o curso', s.curso
  from mig_pendencias_snap s
  where s.tipo = 'mat_falta_cora'
    and not (s.id_aluno is not null and s.curso is not null and exists (select 1 from matriculas m where m."IDAluno" = s.id_aluno and m."IDCurso" = s.curso))
  )
  select x.tipo, x.chave, x.id_aluno, x.id_contrato, x.valor, x.detalhe, x.sugestao,
    coalesce(nullif(c2."IDCurso",''), x.curso) curso
  from casos x left join contratos_financeiros c2 on c2."IDContrato" = x.id_contrato;
$$;
revoke execute on function mig_pendencias_base() from public, anon, authenticated;

-- resumo por tipo (cartões), com filtro opcional de produto
create or replace function mig_pendencias_resumo(p_curso text default '') returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r jsonb; cs jsonb;
begin
  if not (fin_contratos_pode() or portal_tem('financeiro.migracao')) then raise exception 'Seu acesso não inclui as pendências da migração.'; end if;
  create temporary table if not exists _mig_b on commit drop as select * from mig_pendencias_base() limit 0;
  truncate _mig_b; insert into _mig_b select * from mig_pendencias_base();
  select coalesce(jsonb_object_agg(tipo, jsonb_build_object('n', n, 'v', v, 'abertos', ab)), '{}') into r from (
    select b.tipo, count(*) n, coalesce(sum(b.valor),0) v, count(*) filter (where coalesce(n2.situacao,'Em análise') = 'Em análise') ab
    from _mig_b b left join mig_pendencias_notas n2 on n2.tipo = b.tipo and n2.chave = b.chave
    where coalesce(p_curso,'') = '' or coalesce(b.curso,'(sem produto)') = p_curso group by 1) x;
  select coalesce(jsonb_agg(jsonb_build_object('curso', k, 'nome', coalesce(cu."NomeCurso", case when k = '(sem produto)' then 'Sem produto' else k end), 'abertos', ab) order by ab desc), '[]') into cs from (
    select coalesce(b.curso,'(sem produto)') k, count(*) filter (where coalesce(n2.situacao,'Em análise') = 'Em análise') ab
    from _mig_b b left join mig_pendencias_notas n2 on n2.tipo = b.tipo and n2.chave = b.chave group by 1) y
    left join cursos cu on cu."IDCurso" = y.k where y.ab > 0;
  return jsonb_build_object('tipos', r, 'cursos', cs, 'pode_editar', fin_contratos_admin(), 'hoje', current_date,
    'foto', (select max(criado) from mig_pendencias_snap));
end $$;

-- lista de um tipo (ou de todos, p_tipo = ''), com filtro de produto
create or replace function mig_pendencias_lista(p_tipo text, p_busca text default '', p_situacao text default '', p_limite int default 50, p_offset int default 0, p_curso text default '') returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb; q text := lower(trim(coalesce(p_busca,'')));
begin
  if not (fin_contratos_pode() or portal_tem('financeiro.migracao')) then raise exception 'Seu acesso não inclui as pendências da migração.'; end if;
  with b as (
    select b.*, coalesce(initcap(lower(trim(a."NomeCompleto"))), sn.nome) nome, a."CPF" cpf, a."Email" email,
      coalesce(cu."NomeCurso", cu2."NomeCurso") curso_nome, coalesce(tu."NomeExibicao", tu."NomeTurma") turma,
      coalesce(n.situacao, 'Em análise') situacao, n.nota, n.autor, n.quando,
      case when b.chave ~ '^(SOPHIA|ASW|ASP|ASWW|ASL|PGM|PGP|PIX|WIX|HOT)-' then b.chave end titulo
    from mig_pendencias_base() b
    left join alunos a on a."IDAluno" = b.id_aluno
    left join contratos_financeiros c on c."IDContrato" = b.id_contrato
    left join cursos cu on cu."IDCurso" = c."IDCurso" left join turmas tu on tu."IDTurma" = c."IDTurma"
    left join cursos cu2 on cu2."IDCurso" = b.curso
    left join mig_pendencias_snap sn on sn.tipo = b.tipo and sn.chave = b.chave
    left join mig_pendencias_notas n on n.tipo = b.tipo and n.chave = b.chave
    where (coalesce(p_tipo,'') = '' or b.tipo = p_tipo)
      and (coalesce(p_curso,'') = '' or coalesce(b.curso,'(sem produto)') = p_curso)
      and (p_situacao = '' or coalesce(n.situacao,'Em análise') = p_situacao)
      and (q = '' or lower(coalesce(a."NomeCompleto", sn.nome, '')) like '%'||q||'%' or lower(b.chave) like '%'||q||'%' or lower(coalesce(b.detalhe,'')) like '%'||q||'%'
           or (length(regexp_replace(q,'\D','','g')) >= 5 and regexp_replace(coalesce(a."CPF",''),'\D','','g') like '%'||regexp_replace(q,'\D','','g')||'%'))
  ), pag as (select * from b order by (situacao = 'Em análise') desc, valor desc nulls last, nome limit greatest(1, least(p_limite, 200)) offset greatest(0, p_offset))
  select jsonb_build_object('n', (select count(*) from b), 'v', (select coalesce(sum(valor),0) from b),
    'linhas', coalesce((select jsonb_agg(to_jsonb(pag) - 'curso' || jsonb_build_object('curso', pag.curso_nome, 'cod_curso', pag.curso)
      order by (pag.situacao = 'Em análise') desc, pag.valor desc nulls last, pag.nome) from pag), '[]')) into r;
  return r;
end $$;

revoke execute on function mig_pendencias_resumo(text), mig_pendencias_lista(text, text, text, int, int, text) from public, anon;
grant execute on function mig_pendencias_resumo(text), mig_pendencias_lista(text, text, text, int, int, text) to authenticated;
