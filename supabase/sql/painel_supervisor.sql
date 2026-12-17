-- Painel do supervisor comercial (Comercial › Gestão comercial › Painel do supervisor, vendas/#supervisor)
-- Só a gestão comercial (comercial.leads). Lê as tabelas do bot e do Pipedrive; não altera nada.
create or replace function com_supervisor(p_mes text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date; ini date := to_date(p_mes || '-01', 'YYYY-MM-DD'); fim date; r jsonb;
begin
  if not portal_tem('comercial.leads') then raise exception 'Painel só para a gestão comercial.'; end if;
  fim := (ini + interval '1 month')::date;
  with e as (
    select (x.entrada at time zone 'America/Sao_Paulo') em, x.bot, x.produto, coalesce(nullif(trim(x.origem), ''), 'Sem origem') origem,
           nullif(split_part(coalesce(c.nome, split_part(x.consultora, '@', 1)), ' ', 1), '') consultora
      from dist_entradas x left join dist_consultoras c on lower(c.email) = lower(x.consultora)
     where x.entrada >= (hoje - 7)::timestamp at time zone 'America/Sao_Paulo'
    union all
    select (coalesce(m.distribuido_em, m.recebido_em) at time zone 'America/Sao_Paulo'), 'meta', m.produto, 'Meta (formulário)', nullif(split_part(m.consultora, ' ', 1), '')
      from dist_meta_leads m where coalesce(m.distribuido_em, m.recebido_em) >= (hoje - 7)::timestamp at time zone 'America/Sao_Paulo'
  ), h as (select * from e where em::date = hoje),
  cons as (select c.id, c.nome, split_part(c.nome, ' ', 1) curto, lower(c.email) email, c.pipedrive_user_id owner, c.folga_ate, c.folga_motivo,
             (select valor from dist_bot_status s where s.origem = 'central' and s.campo = c.campo_status limit 1) status_central,
             (select valor from dist_bot_status s where s.origem = 'disparos' and s.campo = c.campo_status limit 1) status_disparos
             from dist_consultoras c where c.ativa),
  neg as (select n.* from dist_negocios n where n.pipeline_id = 15 and n.status <> 'deleted')
  select jsonb_build_object(
    'agora', now(),
    'leads_hoje', (select count(*) from h),
    'leads_ontem_ate_agora', (select count(*) from e where em::date = hoje - 1 and em::time <= (now() at time zone 'America/Sao_Paulo')::time),
    'leads_media_7d', (select round(count(*)::numeric / 7, 1) from e where em::date < hoje and em::date >= hoje - 7),
    'hoje_origem', coalesce((select jsonb_agg(jsonb_build_array(k, n) order by n desc) from (select origem k, count(*) n from h group by 1) z), '[]'),
    'hoje_produto', coalesce((select jsonb_agg(jsonb_build_array(k, n) order by n desc) from (select coalesce(produto, '(sem produto)') k, count(*) n from h group by 1) z), '[]'),
    'hoje_bot', coalesce((select jsonb_agg(jsonb_build_array(k, n) order by n desc) from (select bot k, count(*) n from h group by 1) z), '[]'),
    'hoje_consultora', coalesce((select jsonb_agg(jsonb_build_array(k, n) order by n desc) from (select coalesce(consultora, 'Sem consultora') k, count(*) n from h group by 1) z), '[]'),
    'hoje_hora', coalesce((select jsonb_agg(jsonb_build_array(k, n) order by k) from (select extract(hour from em)::int k, count(*) n from h group by 1) z), '[]'),
    'semana_dia', coalesce((select jsonb_agg(jsonb_build_array(k, n) order by k) from (select em::date k, count(*) n from e group by 1) z), '[]'),
    'consultoras', coalesce((select jsonb_agg(jsonb_build_object(
        'nome', c.nome, 'curto', c.curto, 'email', c.email, 'central', c.status_central, 'disparos', c.status_disparos,
        'folga', case when c.folga_ate >= hoje then c.folga_ate end,
        'leads_hoje', (select count(*) from h where lower(h.consultora) = lower(c.curto)),
        'mes_leads', (select count(*) from neg n where n.owner_id = c.owner and n.add_time >= ini and n.add_time < fim),
        'mes_leads_pos', (select count(*) from neg n where n.owner_id = c.owner and n.add_time >= ini and n.add_time < fim and n.grupo = 'pos'),
        'mes_por_grupo', (select jsonb_object_agg(g, q) from (select coalesce(n.grupo, 'desconhecido') g, count(*) q from neg n where n.owner_id = c.owner and n.add_time >= ini and n.add_time < fim group by 1) z),
        'mes_ganhos', (select count(*) from neg n where n.owner_id = c.owner and n.status = 'won' and n.won_time >= ini and n.won_time < fim),
        'mes_perdidos', (select count(*) from neg n where n.owner_id = c.owner and n.status = 'lost' and n.lost_time >= ini and n.lost_time < fim),
        'abertos', (select count(*) from neg n where n.owner_id = c.owner and n.status = 'open'),
        'sem_atividade_7d', (select count(*) from neg n where n.owner_id = c.owner and n.status = 'open' and coalesce(n.last_activity_date, n.add_time::date) < hoje - 7),
        'posse_vencendo', (select count(*) from dist_v_posse_situacao p where p.owner_id = c.owner and p.situacao = 'vencendo'),
        'posse_vencidos', (select count(*) from dist_v_posse_situacao p where p.owner_id = c.owner and p.situacao = 'vencida'),
        'funil', (select jsonb_object_agg(coalesce(et.nome, n.stage_id::text), q) from (select stage_id, count(*) q from neg where owner_id = c.owner and status = 'open' group by 1) n left join com_etapas et on et.stage_id = n.stage_id)
      ) order by c.nome) from cons c), '[]'),
    'andamento', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'titulo', n.titulo, 'pessoa', n.person_nome, 'etapa', et.nome, 'stage_id', n.stage_id, 'desde', n.stage_change_time,
          'consultora', (select split_part(c.nome, ' ', 1) from dist_consultoras c where c.pipedrive_user_id = n.owner_id limit 1),
          'cobranca', (select b.situacao_integracao from cobranca_contratos b where b.pipedrive_deal_id = n.id order by b.atualizado_em desc nulls last limit 1),
          'contrato', (select d."Status" from documentos_legais d where d."IDNegocioPipedrive" = n.id and d."TipoDocumento" = 'Contrato' order by d.created_at desc limit 1)) order by n.stage_change_time)
        from neg n left join com_etapas et on et.stage_id = n.stage_id where n.status = 'open' and n.stage_id in (99, 100, 101)), '[]'),
    'funil_total', coalesce((select jsonb_agg(jsonb_build_array(et.nome, q, et.ordem) order by et.ordem) from (select stage_id, count(*) q from neg where status = 'open' group by 1) n join com_etapas et on et.stage_id = n.stage_id), '[]'),
    'eventos_hoje', coalesce((select jsonb_object_agg(tipo, q) from (select tipo, count(*) q from com_eventos where (em at time zone 'America/Sao_Paulo')::date = hoje group by 1) z), '{}'),
    'mes_leads_dia', coalesce((select jsonb_agg(jsonb_build_array(k, n) order by k) from (select (add_time at time zone 'America/Sao_Paulo')::date k, count(*) n from neg where add_time >= ini and add_time < fim group by 1) z), '[]')
  ) into r;
  return r;
end $$;
grant execute on function com_supervisor(text) to authenticated;
