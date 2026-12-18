-- Revisão de segurança de 18/12/2026 (já aplicada no Supabase; arquivo para registro).
-- Antes de mudar: conferido nos registros do Supabase (3 dias) que o n8n só usa a chave secreta (service role)
-- e não chama nenhuma destas funções; as telas do portal chamam com a pessoa logada.

-- 1) 75 funções security definer deixaram de aceitar chamadas sem login (anon/public).
--    Continuam para authenticated e service_role. Fica pública só clin_formulario_cadastro (cadastro de paciente novo, sem login).
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as f
    from pg_proc p join pg_namespace s on s.oid = p.pronamespace
    where s.nspname = 'public' and p.prosecdef
      and p.proname = any (array['chat_excluir','chat_pode_excluir','chat_pode_excluir_pasta','clin_algum','clin_calc_repasse','clin_estornar','clin_eu_profissional','clin_faturamento_gerar','clin_google_ocupado','clin_meus_pacientes','clin_meus_repasses','clin_minha_visao','clin_minhas_prefs','clin_pacientes_antes','clin_pode_ver_pro','clin_pro_emails','clin_quem','clin_receber','clin_regra','clin_repasse_cancelar','clin_repasse_fechar','clin_repasse_itens','clin_repasse_recalcular','clin_sessao_status','clin_sessoes_antes','clin_sessoes_log','clin_sou_psicologo','clin_tem','clin_valor_tabela','clin_ve_paciente','clin_ve_sessao','com_acesso_mudou','com_contrato_mudou','com_negocio_mudou','com_painel_consultora','com_supervisor','cora_turma_analise','cora_turmas_score','dist_auditar','dist_historico_lista','email_excluir','email_previa','email_regras','email_salvar','email_testar','fin_contratos_admin','fin_contratos_pode','fin_pode','fin_receber_ativos','fin_receber_titulos','fin_titulos_lista','fin_titulos_resumo','mural_avisar','mural_destinatarios','mural_detalhe','mural_listar','mural_meu_setor','mural_pode','mural_pode_algum','mural_pode_setor','mural_publicar','mural_remover','mural_responder','mural_so_psicologo','mural_ve','portal_em_silencio','portal_email_disparar','portal_plantao_definir','portal_push_resumo_disparar','portal_senha_trocada','portal_silencio_salvar','rel_base_pagina','rel_base_totais','rel_fontes_lista','vendas_pd_conferencia'])
  loop
    execute format('grant execute on function %s to authenticated, service_role', r.f);
    execute format('revoke execute on function %s from public, anon', r.f);
  end loop;
end $$;

-- 2) Views financeiras (nome, CPF, valores) estavam legíveis sem login e ignoravam o RLS.
alter view public.vw_financeiro_pendencias set (security_invoker = true);
alter view public.vw_sophia_parcelas_a_cancelar set (security_invoker = true);
alter view public.vw_omie_enderecos_reprocessar set (security_invoker = true);
revoke all on public.vw_financeiro_pendencias, public.vw_sophia_parcelas_a_cancelar, public.vw_omie_enderecos_reprocessar from anon, authenticated, public;
grant select on public.vw_financeiro_pendencias, public.vw_sophia_parcelas_a_cancelar, public.vw_omie_enderecos_reprocessar to service_role;

-- 3) Funções internas (só chamadas por outras funções, gatilhos, pg_cron ou Edge Functions com a chave secreta).
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef and p.proname = any (array[
      'clin_calc_repasse','clin_regra','clin_pro_emails','mural_avisar','mural_destinatarios',
      'portal_email_disparar','portal_push_resumo_disparar','portal_em_silencio',
      'clin_pacientes_antes','clin_sessoes_antes','clin_sessoes_log','com_acesso_mudou','com_contrato_mudou','com_negocio_mudou'])
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', r.f);
    execute format('grant execute on function %s to service_role', r.f);
  end loop;
end $$;

-- 4) Valor de tabela do paciente: só quem tem acesso à Clínica (chave secreta e gatilhos continuam).
create or replace function public.clin_valor_tabela(p_pac text, p_ser text, p_data date)
 returns numeric language sql stable security definer set search_path to 'public'
as $function$
  select case when coalesce(auth.role(), '') = 'authenticated' and not clin_algum() then null else coalesce(
    (select valor from clin_valores where paciente_id = p_pac and (servico_id = p_ser or servico_id is null)
       and (ativo or fim is not null)
       and (inicio is null or inicio <= p_data) and (fim is null or fim >= p_data)
     order by (servico_id is null), ativo desc, inicio desc nulls last limit 1),
    (select valor_sessao from clin_pacientes where id = p_pac),
    (select valor_padrao from clin_servicos where id = p_ser)) end;
$function$;

-- 5) Desligar notificação no celular: cada pessoa só remove o próprio aparelho.
create or replace function public.portal_push_remover(p_endpoint text)
 returns void language sql security definer set search_path to 'public'
as $function$
  delete from portal_push where endpoint = p_endpoint and lower(email) = portal_meu_email()
$function$;
revoke execute on function public.portal_push_remover(text) from public, anon;
grant execute on function public.portal_push_remover(text) to authenticated, service_role;
revoke execute on function public.clin_valor_tabela(text,text,date) from public, anon;
grant execute on function public.clin_valor_tabela(text,text,date) to authenticated, service_role;

-- 6) (10:55) Funções novas das permissões por tela e do painel das consultoras: sem acesso sem login.
grant execute on function public.portal_permissoes_menu(), public.vendas_fonte(text), public.vendas_minha_consultora() to authenticated, service_role;
revoke execute on function public.portal_permissoes_menu(), public.vendas_fonte(text), public.vendas_minha_consultora() from public, anon;

-- 7) Padrão: função nova no esquema public nasce sem acesso para anon/public (continua para authenticated e service_role).
--    Função que precise ser pública (como clin_formulario_cadastro) exige grant explícito para anon.
alter default privileges for role postgres revoke execute on functions from public;
alter default privileges for role postgres in schema public revoke execute on functions from anon;
