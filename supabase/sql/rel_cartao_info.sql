-- Detalhes do cartão do Quem chamar (cora/relacionamento.js › relInfoHtml), por matrícula da fila:
-- data de matrícula, Moodle (dias sem acesso, atividades feitas/liberadas), situação financeira e parcelas vencidas.
create or replace function rel_cartao_info(p_mats text[]) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not ((select portal_tem('educacional.relacionamento')) or (select portal_tem('educacional.acompanhamento'))) then raise exception 'sem permissão'; end if;
  return coalesce((select jsonb_object_agg(m."IDMatrícula", jsonb_build_object(
      'entrada', m."DataEntrada", 'fim', m."DataFimAcesso",
      'dias', e."DiasSemAcesso", 'ultimo', e."UltimoAcesso", 'moodle', e."IDMoodleUsuario" is not null or e."UltimoAcesso" is not null,
      'feitas', e."AtividadesConcluidas", 'liberadas', e."AtividadesDisponiveis", 'total', e."AtividadesTotal",
      'pct_lib', e."PercentualDisponivel", 'pct', e."PercentualConclusao",
      'fin', cf."SituacaoFinanceira", 'vencido', cf."ValorVencido", 'aberto', cf."ValorEmAberto",
      'parc_venc', (select count(*) from titulos_financeiros t where t."IDMatrícula" = m."IDMatrícula" and t."SituacaoOriginal" = 'Vencido' and t."DataRecebimento" is null)))
    from matriculas m
    left join engajamento_moodle e on e."IDMatrícula" = m."IDMatrícula"
    left join lateral (select * from contratos_financeiros c where c."IDMatrícula" = m."IDMatrícula" order by c."DataContrato" desc nulls last limit 1) cf on true
    where m."IDMatrícula" = any(p_mats[1:400])), '{}'::jsonb);
end $$;
revoke execute on function rel_cartao_info(text[]) from anon, public;
grant execute on function rel_cartao_info(text[]) to authenticated;
