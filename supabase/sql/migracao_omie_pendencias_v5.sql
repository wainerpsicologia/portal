-- Pendências da migração v5 (30/12/2026): turmas de antes de 2023 sem cobrança ativa não são urgentes.
-- Um caso é "antigo" quando o aluno começou (venda/entrada/início da turma) antes de 01/01/2023
-- e não está mais sendo cobrado: sem parcela a receber, sem cobrança ativa no Asaas e sem parcela vencida nos últimos 6 meses.
-- Esses casos saem dos cartões do seu tipo e vão para o cartão virtual "antigas" (nível Pode esperar).

create or replace function public.mig_pendencia_antiga(p_aluno text, p_contrato text, p_chave text) returns boolean
language plpgsql stable security definer set search_path=public as $$
declare ini date; ct text := nullif(p_contrato,''); al text := nullif(p_aluno,'');
begin
  if ct is null and p_chave ~ '^(SOPHIA|ASW|ASP|ASWW|ASL|PGM|PGP|PIX|WIX|HOT)-' then
    select nullif(t."IDContrato",''), coalesce(al, nullif(t."IDAluno",'')) into ct, al from titulos_financeiros t where t."IDTitulo" = p_chave;
  end if;
  if ct is not null then
    select coalesce(c."DataVenda", c."DataContrato", m."DataEntrada", tu."DataInicio"), coalesce(al, c."IDAluno") into ini, al
    from contratos_financeiros c left join matriculas m on m."IDMatrícula" = c."IDMatrícula" left join turmas tu on tu."IDTurma" = c."IDTurma"
    where c."IDContrato" = ct;
  end if;
  if ini is null then
    select coalesce(m."DataEntrada", tu."DataInicio"), coalesce(al, m."IDAluno") into ini, al from matriculas m left join turmas tu on tu."IDTurma" = m."IDTurma" where m."IDMatrícula" = p_chave;
  end if;
  if ini is null and al is not null then
    select max(coalesce(m."DataEntrada", tu."DataInicio")) into ini from matriculas m left join turmas tu on tu."IDTurma" = m."IDTurma" where m."IDAluno" = al;
  end if;
  if ini is null or ini >= date '2023-01-01' then return false; end if;
  return not exists (
    select 1 from titulos_financeiros t
    where ((ct is not null and t."IDContrato" = ct) or (al is not null and t."IDAluno" = al))
      and t."DataRecebimento" is null
      and (t."SituacaoOriginal" = 'A receber' or t."SituacaoAsaas" in ('Aguardando pagamento','Vencida')
           or (t."SituacaoOriginal" = 'Vencido' and t."DataVencimento" >= current_date - 180)));
end $$;
revoke execute on function public.mig_pendencia_antiga(text,text,text) from anon, public;

-- 30/12 17:10: cache do cálculo (mig_pendencias_base levava ~6 s e estourava o limite de 8 s).
-- Tabela mig_pendencias_cache + mig_pendencias_cache_atualizar() a cada 5 min (pg_cron 'mig-pendencias-cache').
-- mig_pendencias_resumo e mig_pendencias_lista leem da tabela; as notas (mig_pendencias_notas) continuam ao vivo.
-- Definições aplicadas direto no banco (migração migracao_pendencias_cache e ajuste das duas funções).
