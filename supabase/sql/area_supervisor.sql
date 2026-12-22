-- Área do supervisor (minha/supervisor.js). Só quem está em portal_supervisores; a equipe é decidida por fb_sou_supervisor().
-- Feedbacks, perfil e avaliação usam as mesmas tabelas e regras da Minha área (minha_area.sql, avaliacao_desempenho.sql).

create or replace function sup_sou() returns boolean language sql stable security definer set search_path = public as $$
  select portal_ativo() and exists (select 1 from portal_supervisores where email = portal_meu_email());
$$;

-- portal_eu(): igual à versão anterior + 'supervisor' (mostra o item no menu; a proteção é nas funções abaixo)
create or replace function portal_eu() returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'email', u.email, 'nome', u.nome, 'grupo', u.grupo, 'grupo_nome', g.nome,
    'setor', u.setor, 'cargo', u.cargo, 'foto_url', u.foto_url, 'preferencias', coalesce(u.preferencias,'{}'::jsonb),
    'ativo', u.ativo is not false, 'permissoes', portal_permissoes_menu(), 'trocar_senha', coalesce(u.trocar_senha, false),
    'perfis', portal_perfis_troca(), 'supervisor', sup_sou())
  from portal_usuarios u left join portal_grupos g on g.id=u.grupo
  where lower(u.email)=lower(coalesce(auth.jwt()->>'email',''))
  limit 1;
$$;

-- tarefas de cada pessoa da equipe: abertas + concluídas nos últimos 180 dias.
-- O que a pessoa anotou só para ela conta nos números, mas vai sem título ('particular'); projeto que o supervisor não vê também.
create or replace function sup_tarefas() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_eu text := portal_meu_email(); r jsonb;
begin
  if not sup_sou() then raise exception 'Área só para supervisores.'; end if;
  with pv as materialized (select id from proj_projetos where proj_ve(id)), eq as (
    select lower(u.email) email, array_remove(array[split_part(lower(u.email), '@', 1), lower(nullif(trim(u.login_cora), ''))], null) logins
    from portal_usuarios u where u.ativo is not false and lower(u.email) <> v_eu and fb_sou_supervisor(lower(u.email))
  ), t as (
    select m.dono, case when m.chamado_id is not null then 'chamado' when m.mov_pedido_id is not null then 'sophia' else 'minha' end origem,
           m.id::text id, m.titulo, m.prazo, m.status, m.concluida_em, m.criada_em, m.prioridade, m.criada_por,
           (m.dono = m.criada_por and m.chamado_id is null and m.mov_pedido_id is null) particular, null::text sub, null::text link
    from minha_tarefas m join eq on eq.email = m.dono
    union all
    select eq.email, x.origem, x.id, x.titulo, x.prazo, coalesce(x.status, 'A fazer'), x.concluida_em, x.criada_em, x.prioridade, null,
           (x.origem = 'projeto' and not exists (select 1 from pv where pv.id = x.ref)), x.sub, x.link
    from eq cross join lateral tarefas_externas_de(eq.email, eq.logins) x
  )
  select coalesce(jsonb_agg(jsonb_build_object('dono', dono, 'origem', origem, 'id', id, 'titulo', case when particular then null else titulo end,
      'particular', particular, 'sub', case when particular then null else sub end, 'link', case when particular then null else link end,
      'prazo', prazo, 'status', status, 'concluida_em', concluida_em, 'criada_em', criada_em, 'prioridade', prioridade,
      'criada_por', criada_por, 'minha', criada_por = v_eu) order by prazo nulls last), '[]') into r
  from t where status <> 'Feita' or concluida_em > now() - interval '180 days';
  return r;
end $$;

-- indicadores dos setores que a pessoa supervisiona (Diretoria: todos). ant = mesmo período do mês passado (até o mesmo dia).
create or replace function sup_indicadores() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date; ini date := date_trunc('month', hoje)::date;
  aini date := (date_trunc('month', hoje) - interval '1 month')::date; afim date := least((hoje - interval '1 month')::date, ini - 1);
  v_set text[]; s text; k jsonb; serie jsonb; serie_nome text; r jsonb := '[]';
begin
  if not sup_sou() then raise exception 'Área só para supervisores.'; end if;
  select array_agg(distinct setor) into v_set from portal_supervisores where email = portal_meu_email();
  if 'diretoria' = any(v_set) then v_set := array['comercial','marketing','educacional','financeiro','clinica','administrativo','dp','integracoes']; end if;
  foreach s in array v_set loop
    k := null; serie := null; serie_nome := null;
    if s = 'comercial' then
      select jsonb_build_array(
        jsonb_build_object('r','Vendas do mês','v',count(*) filter (where conferida and mes = to_char(ini,'YYYY-MM')),'ant',count(*) filter (where conferida and mes = to_char(aini,'YYYY-MM') and dia <= afim),'s','conferidas, consultoras e site','link','vendas/'),
        jsonb_build_object('r','Valor vendido','f','brl','v',coalesce(sum(valor) filter (where conferida and mes = to_char(ini,'YYYY-MM')),0),'ant',coalesce(sum(valor) filter (where conferida and mes = to_char(aini,'YYYY-MM') and dia <= afim),0),'s','das vendas conferidas','link','vendas/'),
        jsonb_build_object('r','Vendas a conferir','v',count(*) filter (where not conferida and mes = to_char(ini,'YYYY-MM')),'s','esperando a sua conferência','ruim',true,'link','vendas/')) into k
      from vendas_v where mes >= to_char(aini,'YYYY-MM');
      k := k || (select jsonb_build_array(jsonb_build_object('r','Leads novos','v',count(*) filter (where d between ini and hoje),'ant',count(*) filter (where d between aini and afim),'s','negócios criados no funil do Pipedrive','link','vendas/#supervisor'))
                 from (select (add_time at time zone 'America/Sao_Paulo')::date d from dist_negocios where pipeline_id = 15 and status <> 'deleted' and add_time >= aini) n);
      serie_nome := 'Vendas conferidas por mês';
      select jsonb_agg(jsonb_build_array(m, n) order by m) into serie from (select mes m, count(*) n from vendas_v where conferida and mes between to_char(ini - interval '5 months','YYYY-MM') and to_char(ini,'YYYY-MM') group by 1) z;
    elsif s = 'marketing' then
      select jsonb_build_array(
        jsonb_build_object('r','Conteúdos publicados','v',count(*) filter (where status='enviado' and data between ini and hoje),'ant',count(*) filter (where status='enviado' and data between aini and afim),'s','no mês, pelo calendário de conteúdo','link','marketing/calendario/'),
        jsonb_build_object('r','Próximos 7 dias','v',count(*) filter (where status not in ('enviado','cancelado') and data between hoje and hoje+7),'s',count(*) filter (where status in ('aprovado','programado') and data between hoje and hoje+7) || ' já aprovados ou programados','link','marketing/calendario/'),
        jsonb_build_object('r','Passaram da data','v',count(*) filter (where status not in ('enviado','cancelado') and data < hoje),'s','sem confirmação de publicação','ruim',true,'link','marketing/calendario/')) into k from mkt_conteudo;
      k := k || (select jsonb_build_array(jsonb_build_object('r','Leads novos','v',count(*) filter (where d between ini and hoje),'ant',count(*) filter (where d between aini and afim),'s','negócios criados no funil do Pipedrive'))
                 from (select (add_time at time zone 'America/Sao_Paulo')::date d from dist_negocios where pipeline_id = 15 and status <> 'deleted' and add_time >= aini) n);
    elsif s = 'educacional' then
      select jsonb_build_array(jsonb_build_object('r','Matrículas novas','v',count(*) filter (where "DataEntrada" between ini and hoje),'ant',count(*) filter (where "DataEntrada" between aini and afim),'s','todos os cursos, com Wainer Play','link','cora/')) into k from matriculas where "DataEntrada" >= aini;
      k := k || (select jsonb_build_array(
          jsonb_build_object('r','Cancelamentos e trancamentos','v',count(*) filter (where "StatusSolicitacao"='Efetivado' and "DataSolicitacao"::date between ini and hoje),'ant',count(*) filter (where "StatusSolicitacao"='Efetivado' and "DataSolicitacao"::date between aini and afim),'s','efetivados, pela data do pedido','menor',true,'link','cora/#movimentacoes'),
          jsonb_build_object('r','Pedidos em tratativa','v',count(*) filter (where "StatusSolicitacao" in ('Solicitado','Em tratativa')),'s','cancelamento ou trancamento sem desfecho','ruim',true,'link','cora/#movimentacoes'))
        from movimentacoes where "TipoMovimentacao" in ('Cancelamento','Trancamento'));
      k := k || (select jsonb_build_array(jsonb_build_object('r','Contatos com alunos','v',count(*) filter (where d between ini and hoje),'ant',count(*) filter (where d between aini and afim),'s','registrados pelo Relacionamento'))
        from (select coalesce(data_contato, em::date) d from rel_contatos) c);
      k := k || (select jsonb_build_array(jsonb_build_object('r','Tarefas de eventos atrasadas','v',count(*),'s','do calendário educacional','ruim',true,'link','cora/#calendario'))
        from cora_evento_tarefas where "Status" not ilike 'ok%' and cora_data("Prazo") < hoje);
      serie_nome := 'Matrículas novas por mês';
      select jsonb_agg(jsonb_build_array(m, n) order by m) into serie from (select to_char("DataEntrada",'YYYY-MM') m, count(*) n from matriculas where "DataEntrada" >= ini - interval '5 months' and "DataEntrada" <= hoje group by 1) z;
    elsif s = 'administrativo' then
      select jsonb_build_array(
        jsonb_build_object('r','Projetos em andamento','v',count(*) filter (where status='Em andamento'),'s',count(*) filter (where status='Em orçamento') || ' em orçamento','link','administrativo/#projetos'),
        jsonb_build_object('r','Projetos fora do prazo','v',count(*) filter (where status not in ('Concluído','Cancelado') and fim_previsto < hoje),'s','passaram do fim previsto','ruim',true,'link','administrativo/#projetos')) into k from adm_obras;
      k := k || (select jsonb_build_array(
        jsonb_build_object('r','Etapas prontas para decidir','v',count(*) filter (where status='Orçado'),'s','já com orçamento','link','administrativo/#projetos'),
        jsonb_build_object('r','Etapas atrasadas','v',count(*) filter (where status not in ('Concluído','Cancelado') and prazo < hoje),'s','com prazo vencido','ruim',true,'link','administrativo/#projetos')) from adm_orcamentos);
    elsif s in ('dp','integracoes') then
      select jsonb_build_array(
        jsonb_build_object('r','Chamados em aberto','v',count(*) filter (where status not in ('Concluído','Cancelado')),'s','agora','link','chamados/'),
        jsonb_build_object('r','Chamados atrasados','v',count(*) filter (where status not in ('Concluído','Cancelado') and prazo < hoje),'s','com prazo vencido','ruim',true,'link','chamados/'),
        jsonb_build_object('r','Chamados concluídos','v',count(*) filter (where status='Concluído' and (concluido_em at time zone 'America/Sao_Paulo')::date between ini and hoje),'ant',count(*) filter (where status='Concluído' and (concluido_em at time zone 'America/Sao_Paulo')::date between aini and afim),'s','no mês','link','chamados/')) into k
      from chamados where area = case s when 'dp' then 'dp' else 'sistemas' end;
    elsif s = 'financeiro' then
      select jsonb_build_array(
        jsonb_build_object('r','Títulos recebidos','f','brl','v',coalesce(sum("ValorRecebido") filter (where "DataRecebimento" between ini and hoje),0),'ant',coalesce(sum("ValorRecebido") filter (where "DataRecebimento" between aini and afim),0),'s','títulos de alunos no CORA (sem o Omie)','link','financeiro/titulos/'),
        jsonb_build_object('r','Vencidos no mês','f','brl','v',coalesce(sum("ValorPrevisto") filter (where "SituacaoOriginal" in ('A receber','Vencido') and "DataVencimento" >= ini and "DataVencimento" < hoje),0),'s',count(*) filter (where "SituacaoOriginal" in ('A receber','Vencido') and "DataVencimento" >= ini and "DataVencimento" < hoje) || ' títulos sem pagamento','ruim',true,'link','financeiro/titulos/')) into k
      from titulos_financeiros where coalesce("EscopoApp", true);
      k := k || (select jsonb_build_array(jsonb_build_object('r','Atualizar no Sophia','v',count(*),'s','movimentações pendentes','ruim',true)) from cora_mov_pedidos where avisar_financeiro and not coalesce(sophia_ok, false));
    elsif s = 'clinica' then
      select jsonb_build_array(
        jsonb_build_object('r','Sessões realizadas','v',count(*) filter (where status='Realizado' and data between ini and hoje),'ant',count(*) filter (where status='Realizado' and data between aini and afim),'s','no mês','link','clinica/'),
        jsonb_build_object('r','Desmarcadas e faltas','v',count(*) filter (where (status = 'Desmarcado' or status like 'Falta%') and data between ini and hoje),'ant',count(*) filter (where (status = 'Desmarcado' or status like 'Falta%') and data between aini and afim),'s','no mês','menor',true,'link','clinica/'),
        jsonb_build_object('r','Próximos 7 dias','v',count(*) filter (where status in ('Agendado','Confirmado') and data between hoje and hoje+7),'s','sessões marcadas','link','clinica/')) into k from clin_sessoes;
    end if;
    if k is not null then r := r || jsonb_build_array(jsonb_build_object('setor', s, 'kpis', k, 'serie', serie, 'serie_nome', serie_nome, 'ate', hoje)); end if;
  end loop;
  return r;
end $$;

revoke execute on function sup_sou(), sup_tarefas(), sup_indicadores() from public, anon;
grant execute on function sup_sou(), sup_tarefas(), sup_indicadores() to authenticated, service_role;
