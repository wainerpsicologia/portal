-- Pendências da migração v6 (30/12/2026): classificação sem repetição.
-- Cada caso (unidade) fica em UM cartão (grupo); o tipo original de cada linha vira subproblema (sub).
-- Unidades: contrato (blocos saídas/cobrança/contrato), pessoa (cadastro), o próprio registro (espelho do Sophia/acesso).
-- Saídas separadas pela situação da matrícula: cancelado, transferido, trancado por inadimplência, a pedido, sem motivo registrado.

alter table public.mig_pendencias_cache add column if not exists grupo text, add column if not exists unidade text,
  add column if not exists extra text, add column if not exists antiga_u boolean;

create or replace function public.mig_pendencias_cache_atualizar() returns int
language plpgsql security definer set search_path = public set statement_timeout = '120s' as $$
declare n int;
begin
  create temporary table _mpc on commit drop as
    select b.tipo, b.chave, b.id_aluno, b.id_contrato, b.valor, b.detalhe, b.sugestao, b.curso,
      mig_pendencia_turma(b.id_contrato, b.chave) turma, mig_pendencia_caso(b.id_aluno, b.id_contrato, b.chave, b.detalhe) caso,
      mig_pendencia_antiga(b.id_aluno, b.id_contrato, b.chave) antiga
    from (select distinct on (tipo, chave) * from mig_pendencias_base()) b;

  create temporary table _mpu on commit drop as
    select x.*,
      case when x.tipo in ('cpf','endereco') then 'cad'
           when x.tipo in ('acesso_vencido','mat_status_sophia','mat_falta_cora') then 'esp'
           else 'fin' end bloco,
      case when x.tipo in ('cpf','endereco') then 'p:' || coalesce(x.id_aluno, x.chave)
           when x.tipo in ('acesso_vencido','mat_status_sophia','mat_falta_cora') then 'e:' || x.tipo || ':' || x.chave
           when x.id_contrato is not null then 'c:' || x.id_contrato
           else 'x:' || x.caso end unidade
    from _mpc x;

  -- situação da matrícula e motivo do trancamento por contrato
  create temporary table _mps on commit drop as
    select k."IDContrato" id_contrato, m."StatusMatricula" sm, m."DataTrancamento" dt,
      (select v."Motivo" from movimentacoes v where v."Matricula" = m."IDMatrícula" and v."TipoMovimentacao" = 'Trancamento'
        order by v."DataSolicitacao" desc nulls last limit 1) mot,
      (select count(*) from titulos_financeiros t where t."IDContrato" = k."IDContrato" and t."DataRecebimento" is null
        and t."SituacaoOriginal" in ('Vencido','A receber') and t."DataVencimento" < coalesce(m."DataTrancamento", current_date)) venc_antes
    from contratos_financeiros k join matriculas m on m."IDMatrícula" = k."IDMatrícula"
    where k."IDContrato" in (select id_contrato from _mpu where id_contrato is not null);

  -- grupo de cada unidade do bloco financeiro: o de maior prioridade entre as suas linhas
  create temporary table _mpg on commit drop as
    with r as (
      select u.unidade, u.tipo, s.sm, s.mot, s.venc_antes,
        coalesce(case
          when u.tipo = 'saida_nao_aplicada' then 1
          when not (u.tipo like 'cob\_%' or u.tipo in ('saida_com_parcelas','divergencia','recebido_sem_comprovante','asaas_sem_cadastro')) then null
          when s.sm = 'Cancelada' then 2 when s.sm = 'Transferida' then 3
          when s.sm = 'Trancada' and s.mot ilike '%inadimpl%' then 4
          when s.sm = 'Trancada' and coalesce(s.mot,'') <> '' then 5
          when s.sm = 'Trancada' then 6 end, case
          when u.tipo = 'cob_pago_2x' then 10
          when u.tipo in ('cob_ja_paga','cob_dobro','cob_sophia_aberto','cob_encerrado','cob_asaas_sem_titulo','asaas_sem_cadastro','cob_saida','saida_com_parcelas') then 11
          when u.tipo = 'recebido_sem_comprovante' then 12
          when u.tipo in ('contrato_sem_curso','contrato_sem_titulo','contrato_aluno_inexistente') then 20
          when u.tipo in ('titulo_sem_contrato','titulo_sem_aluno') then 21
          when u.tipo = 'divergencia' then 22
          when u.tipo = 'turma_sem_omie' then 23
          else 30 end) pr
      from _mpu u left join _mps s on s.id_contrato = u.id_contrato where u.bloco = 'fin'
    )
    select distinct on (unidade) unidade,
      case pr when 1 then 'saida_nao_aplicada' when 2 then 'saida_cancelado' when 3 then 'saida_transferido'
        when 4 then 'saida_tranc_inad' when 5 then 'saida_tranc_pedido' when 6 then 'saida_tranc_sem'
        when 10 then 'cob_2x' when 11 then 'cob_indevida' when 12 then 'recebido_sem_comprovante'
        when 20 then 'contrato_incompleto' when 21 then 'titulo_solto' when 22 then 'divergencia' when 23 then 'turma_sem_omie'
        else tipo end grupo,
      case when pr = 5 then 'Motivo do trancamento: ' || mot
           when pr = 6 then 'Trancamento sem motivo registrado' || case when venc_antes > 0 then ' · ' || venc_antes || ' parcela(s) já vencida(s) antes do trancamento' else '' end
           when pr = 4 and venc_antes > 0 then venc_antes || ' parcela(s) vencida(s) antes do trancamento' end extra
    from r order by unidade, pr;

  delete from mig_pendencias_cache where true;
  insert into mig_pendencias_cache(tipo, chave, id_aluno, id_contrato, valor, detalhe, sugestao, curso, turma, caso, antiga, grupo, unidade, extra, antiga_u)
    select u.tipo, u.chave, u.id_aluno, u.id_contrato, u.valor, u.detalhe, u.sugestao, u.curso, u.turma, u.caso, u.antiga,
      case u.bloco when 'cad' then 'cadastro' when 'esp' then u.tipo else g.grupo end, u.unidade, g.extra,
      case when u.bloco = 'fin' then bool_and(coalesce(u.antiga,false)) over (partition by u.unidade) else false end
    from _mpu u left join _mpg g on g.unidade = u.unidade;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.mig_pendencias_cache_atualizar() from anon, authenticated, public;
