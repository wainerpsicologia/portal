-- Clínica › Minha agenda (área do psicólogo): preferências, visão do dia, pacientes, repasses e Google Agenda.
-- Só psicólogos cadastrados e ativos em clin_profissionais (tipo Psicólogo), ligados ao login do CORA Wainer, com a página clinica.minha_agenda.
-- Quem tem clinica.cadastros (ou *) pode "ver como" qualquer psicólogo.

create table if not exists clin_profissional_prefs (
  profissional_id text primary key references clin_profissionais(id) on delete cascade,
  aceita_novos text not null default 'Sim' check (aceita_novos in ('Sim','Lista de espera','Não')),
  vagas_semana integer,
  publico text,
  obs_novos text,
  agenda_aberta_ate date,
  google_conectado boolean not null default false,
  google_mostrar boolean not null default true,
  google_bloquear boolean not null default true,
  google_enviar boolean not null default false,
  google_email text,
  atualizado_em timestamptz default now(),
  atualizado_por text
);
alter table clin_profissional_prefs enable row level security;
drop policy if exists ler on clin_profissional_prefs;
create policy ler on clin_profissional_prefs for select using ((select clin_algum()));

-- sessões já enviadas ao Google Agenda do psicólogo (só a função agenda-google mexe)
create table if not exists clin_google_eventos (
  sessao_id text primary key,
  email text not null,
  evento_id text not null,
  assinatura text,
  atualizado_em timestamptz default now()
);
alter table clin_google_eventos enable row level security;

create or replace function clin_sou_psicologo() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from clin_profissionais p where p.id = clin_eu_profissional() and p.status = 'Ativo' and p.tipo = 'Psicólogo')
     and clin_tem('minha_agenda');
$$;

create or replace function clin_pode_ver_pro(p_pro text) returns boolean language sql stable security definer set search_path = public as $$
  select clin_tem('cadastros') or (clin_sou_psicologo() and p_pro = clin_eu_profissional());
$$;

create or replace function clin_pro_emails(p_pro text) returns text[] language sql stable security definer set search_path = public as $$
  select array_remove(array[lower(nullif(p.email,'')), lower(nullif(p.email_login,'')), lower(nullif(f.google_email,''))], null)
    from clin_profissionais p left join clin_profissional_prefs f on f.profissional_id = p.id where p.id = p_pro;
$$;

create or replace function clin_minhas_prefs(p_pro text, p_dados jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare r clin_profissional_prefs;
begin
  if not clin_pode_ver_pro(p_pro) then raise exception 'Só o próprio psicólogo (ou cadastros da clínica) altera estas preferências.'; end if;
  insert into clin_profissional_prefs(profissional_id) values (p_pro) on conflict do nothing;
  update clin_profissional_prefs set
    aceita_novos = coalesce(p_dados->>'aceita_novos', aceita_novos),
    vagas_semana = case when p_dados ? 'vagas_semana' then nullif(p_dados->>'vagas_semana','')::int else vagas_semana end,
    publico = case when p_dados ? 'publico' then nullif(p_dados->>'publico','') else publico end,
    obs_novos = case when p_dados ? 'obs_novos' then nullif(p_dados->>'obs_novos','') else obs_novos end,
    agenda_aberta_ate = case when p_dados ? 'agenda_aberta_ate' then nullif(p_dados->>'agenda_aberta_ate','')::date else agenda_aberta_ate end,
    google_conectado = coalesce((p_dados->>'google_conectado')::boolean, google_conectado),
    google_mostrar = coalesce((p_dados->>'google_mostrar')::boolean, google_mostrar),
    google_bloquear = coalesce((p_dados->>'google_bloquear')::boolean, google_bloquear),
    google_enviar = coalesce((p_dados->>'google_enviar')::boolean, google_enviar),
    google_email = case when p_dados ? 'google_email' then lower(nullif(p_dados->>'google_email','')) else google_email end,
    atualizado_em = now(), atualizado_por = auth.jwt()->>'email'
  where profissional_id = p_pro returning * into r;
  return to_jsonb(r);
end $$;

-- visão inicial: hoje, próximos atendimentos, números e resumo do repasse
create or replace function clin_minha_visao(p_pro text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date; agora time := (now() at time zone 'America/Sao_Paulo')::time;
  seg date; r jsonb; emails text[]; proprio boolean;
begin
  if not clin_pode_ver_pro(p_pro) then raise exception 'Área só para o próprio psicólogo.'; end if;
  seg := hoje - ((extract(isodow from hoje)::int) - 1);
  emails := clin_pro_emails(p_pro); proprio := p_pro = clin_eu_profissional();
  with s as (
    select s.*, pa.nome paciente, pa.whatsapp, pa.telefone, sv.nome servico, sa.nome sala
      from clin_sessoes s join clin_pacientes pa on pa.id = s.paciente_id
      left join clin_servicos sv on sv.id = s.servico_id left join clin_salas sa on sa.id = s.sala_id
     where s.profissional_id = p_pro and s.data between hoje - 180 and hoje + 120)
  select jsonb_build_object(
    'hoje', hoje,
    'prefs', (select to_jsonb(f) from clin_profissional_prefs f where f.profissional_id = p_pro),
    'sessoes_hoje', coalesce((select jsonb_agg(jsonb_build_object('id',id,'inicio',inicio,'fim',fim,'status',status,'modalidade',modalidade,'sala',sala,'servico',servico,'paciente_id',paciente_id,'paciente',paciente,'fone',coalesce(whatsapp,telefone),'confirmacao',confirmacao) order by inicio) from s where data = hoje and status <> 'Desmarcado'), '[]'),
    'proximas', coalesce((select jsonb_agg(x order by x->>'data', x->>'inicio') from (select jsonb_build_object('id',id,'data',data,'inicio',inicio,'fim',fim,'status',status,'modalidade',modalidade,'sala',sala,'paciente_id',paciente_id,'paciente',paciente,'confirmacao',confirmacao) x
        from s where status in ('Agendado','Confirmado') and (data > hoje) and data <= hoje + 30 order by data, inicio limit 15) q), '[]'),
    'k', jsonb_build_object(
      'hoje_sessoes', (select count(*) from s where data = hoje and status <> 'Desmarcado'),
      'hoje_pacientes', (select count(distinct paciente_id) from s where data = hoje and status <> 'Desmarcado'),
      'hoje_restantes', (select count(*) from s where data = hoje and status in ('Agendado','Confirmado') and fim > agora),
      'semana_sessoes', (select count(*) from s where data between seg and seg + 6 and status <> 'Desmarcado'),
      'semana_a_confirmar', (select count(*) from s where data between hoje and seg + 6 and status = 'Agendado'),
      'semana_min', (select coalesce(sum(extract(epoch from (fim - inicio))/60),0)::int from s where data between seg and seg + 6 and status <> 'Desmarcado'),
      'disp_min', (select coalesce(sum(extract(epoch from (fim - inicio))/60),0)::int from clin_disponibilidade where profissional_id = p_pro and ativa),
      'mes_realizadas', (select count(*) from s where date_trunc('month', data) = date_trunc('month', hoje) and status = 'Realizado'),
      'pacientes_ativos', (select count(*) from clin_pacientes where profissional_ref = p_pro and status = 'Ativo'),
      'atendidos_90', (select count(distinct paciente_id) from s where data between hoje - 90 and hoje and status = 'Realizado'),
      'faltas_90', (select count(*) from s where data between hoje - 90 and hoje and status = 'Falta sem aviso'),
      'presenca_90', (select round(100.0 * count(*) filter (where status = 'Realizado') / nullif(count(*) filter (where status in ('Realizado','Falta sem aviso','Falta justificada')),0)) from s where data between hoje - 90 and hoje),
      'novos_mes', (select count(*) from (select paciente_id, min(data) d from clin_sessoes where profissional_id = p_pro and status <> 'Desmarcado' group by 1) q where date_trunc('month', d) = date_trunc('month', hoje)),
      'sem_registro', (select count(*) from s where data < hoje and status in ('Agendado','Confirmado'))),
    'repasse', (select jsonb_build_object(
        'a_receber', coalesce((select sum(repasse) from clin_repasses where profissional_id = p_pro and status = 'Fechado'),0),
        'em_apuracao', coalesce((select sum(rs.repasse) from clin_recebimento_sessoes rs join clin_recebimentos rc on rc.id = rs.recebimento_id and not rc.estornado join clin_sessoes x on x.id = rs.sessao_id
            left join clin_repasses rp on rp.id = rs.repasse_id and rp.status <> 'Cancelado' where x.profissional_id = p_pro and rp.id is null),0),
        'ultimo_pago', (select jsonb_build_object('valor',repasse,'pago_em',pago_em) from clin_repasses where profissional_id = p_pro and status = 'Pago' order by pago_em desc nulls last limit 1))),
    'google', jsonb_build_object(
      'emails', to_jsonb(emails),
      'eventos_30d', (select count(*) from agenda_externa a where a.email = any(emails) and a.origem = 'google' and a.inicio between now() and now() + interval '30 days' and a.id_evento not like 'clin%'),
      'ultima_sync', (select max(atualizado_em) from agenda_externa a where a.email = any(emails) and a.origem = 'google'),
      'enviadas', (select count(*) from clin_google_eventos g join clin_sessoes x on x.id = g.sessao_id where x.profissional_id = p_pro),
      'proprio', proprio)
  ) into r;
  return r;
end $$;

-- pacientes do psicólogo: referenciados a ele ou atendidos por ele
create or replace function clin_meus_pacientes(p_pro text) returns table(id text, nome text, status text, fone text, email text, nascimento date, cadastro date, referencia boolean,
  primeira date, ultima date, proxima date, proxima_hora time, realizadas_12m bigint, faltas_12m bigint, desmarcadas_12m bigint, servico text)
language plpgsql stable security definer set search_path = public as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if not clin_pode_ver_pro(p_pro) then raise exception 'Área só para o próprio psicólogo.'; end if;
  return query
  with alvo as (select pa.id from clin_pacientes pa where pa.profissional_ref = p_pro union select distinct s.paciente_id from clin_sessoes s where s.profissional_id = p_pro),
  ag as (select s.paciente_id,
      min(s.data) filter (where s.status <> 'Desmarcado') primeira,
      max(s.data) filter (where s.status = 'Realizado') ultima,
      min(s.data) filter (where s.data >= hoje and s.status in ('Agendado','Confirmado')) proxima,
      count(*) filter (where s.status = 'Realizado' and s.data > hoje - 365) r12, count(*) filter (where s.status = 'Falta sem aviso' and s.data > hoje - 365) f12,
      count(*) filter (where s.status = 'Desmarcado' and s.data > hoje - 365) d12,
      (array_agg(s.servico_id order by s.data desc) filter (where s.status <> 'Desmarcado'))[1] serv
    from clin_sessoes s where s.profissional_id = p_pro group by 1)
  select pa.id, pa.nome, pa.status, coalesce(pa.whatsapp, pa.telefone), pa.email, pa.nascimento, pa.cadastro, pa.profissional_ref = p_pro,
    ag.primeira, ag.ultima, ag.proxima,
    (select min(s2.inicio) from clin_sessoes s2 where s2.paciente_id = pa.id and s2.profissional_id = p_pro and s2.data = ag.proxima and s2.status in ('Agendado','Confirmado')),
    coalesce(ag.r12,0), coalesce(ag.f12,0), coalesce(ag.d12,0), sv.nome
  from alvo join clin_pacientes pa on pa.id = alvo.id left join ag on ag.paciente_id = pa.id left join clin_servicos sv on sv.id = ag.serv
  order by (pa.status = 'Ativo') desc, pa.nome;
end $$;

-- repasses do psicólogo: a receber (fechado), em apuração (pago pelo paciente), previsão (atendido e ainda não pago) e recebidos
create or replace function clin_meus_repasses(p_pro text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date; r jsonb;
begin
  if not clin_pode_ver_pro(p_pro) then raise exception 'Área só para o próprio psicólogo.'; end if;
  with apur as (
    select rs.sessao_id, s.data, pa.nome paciente, sv.nome servico, rc.recebido_em, rs.valor, rs.tipo_repasse, rs.percentual, rs.valor_fixo, rs.repasse
      from clin_recebimento_sessoes rs join clin_recebimentos rc on rc.id = rs.recebimento_id and not rc.estornado
      join clin_sessoes s on s.id = rs.sessao_id join clin_pacientes pa on pa.id = s.paciente_id left join clin_servicos sv on sv.id = s.servico_id
      left join clin_repasses rp on rp.id = rs.repasse_id and rp.status <> 'Cancelado'
     where s.profissional_id = p_pro and rp.id is null),
  prev as (
    select s.id sessao_id, s.data, s.status, pa.nome paciente, sv.nome servico, coalesce(s.valor_cobrado, s.valor_tabela) valor,
           (clin_calc_repasse(s.id, coalesce(s.valor_cobrado, s.valor_tabela, 0))).repasse repasse
      from clin_sessoes s join clin_pacientes pa on pa.id = s.paciente_id left join clin_servicos sv on sv.id = s.servico_id
     where s.profissional_id = p_pro and s.cobrar and s.status in ('Realizado','Falta sem aviso') and s.data > hoje - 365
       and not exists (select 1 from clin_recebimento_sessoes rs join clin_recebimentos rc on rc.id = rs.recebimento_id and not rc.estornado where rs.sessao_id = s.id))
  select jsonb_build_object(
    'regras', coalesce((select jsonb_agg(jsonb_build_object('servico', coalesce(sv.nome,'Todos os serviços'), 'tipo', g.tipo, 'percentual', g.percentual, 'valor_fixo', g.valor_fixo, 'obs', g.obs))
        from clin_regras_repasse g left join clin_servicos sv on sv.id = g.servico_id where g.profissional_id = p_pro and g.ativo and (g.fim is null or g.fim >= hoje)), '[]'),
    'a_receber', coalesce((select jsonb_agg(to_jsonb(x) order by x.periodo_fim desc) from (select id, periodo_ini, periodo_fim, criterio, qtd, bruto, repasse, fechado_em from clin_repasses where profissional_id = p_pro and status = 'Fechado') x), '[]'),
    'recebidos', coalesce((select jsonb_agg(to_jsonb(x) order by x.pago_em desc) from (select id, periodo_ini, periodo_fim, criterio, qtd, bruto, repasse, pago_em from clin_repasses where profissional_id = p_pro and status = 'Pago' and coalesce(pago_em, periodo_fim) > hoje - 400) x), '[]'),
    'apuracao', coalesce((select jsonb_agg(to_jsonb(a) order by a.recebido_em desc) from apur a), '[]'),
    'previsao', coalesce((select jsonb_agg(to_jsonb(p) order by p.data desc) from prev p), '[]'),
    'tot', jsonb_build_object(
      'a_receber', coalesce((select sum(repasse) from clin_repasses where profissional_id = p_pro and status = 'Fechado'),0),
      'apuracao', coalesce((select sum(repasse) from apur),0), 'apuracao_qtd', (select count(*) from apur),
      'previsao', coalesce((select sum(repasse) from prev),0), 'previsao_qtd', (select count(*) from prev),
      'sem_regra', (select count(*) from prev where repasse is null) + (select count(*) from apur where repasse is null),
      'recebido_ano', coalesce((select sum(repasse) from clin_repasses where profissional_id = p_pro and status = 'Pago' and date_trunc('year', pago_em) = date_trunc('year', hoje)),0))
  ) into r;
  return r;
end $$;

-- horários ocupados no Google Agenda: o próprio vê o título; a recepção e a área de cadastros veem só "ocupado"
create or replace function clin_google_ocupado(p_de date, p_ate date, p_pros text[]) returns table(profissional_id text, inicio timestamptz, fim timestamptz, dia_inteiro boolean, titulo text)
language sql stable security definer set search_path = public as $$
  select p.id, a.inicio, a.fim, a.dia_inteiro, case when p.id = clin_eu_profissional() then a.titulo else null end
    from clin_profissionais p join clin_profissional_prefs f on f.profissional_id = p.id and f.google_conectado
    join agenda_externa a on a.email = any(clin_pro_emails(p.id)) and a.origem = 'google' and a.id_evento not like 'clin%'
   where p.id = any(p_pros)
     and a.inicio < (p_ate + 1)::timestamp at time zone 'America/Sao_Paulo' and a.fim > p_de::timestamp at time zone 'America/Sao_Paulo'
     and ((p.id = clin_eu_profissional() and clin_sou_psicologo() and f.google_mostrar)
       or (f.google_bloquear and clin_tem('agenda','cadastros')));
$$;

revoke execute on function clin_minhas_prefs(text, jsonb), clin_minha_visao(text), clin_meus_pacientes(text), clin_meus_repasses(text), clin_google_ocupado(date, date, text[]), clin_sou_psicologo(), clin_pode_ver_pro(text), clin_pro_emails(text) from anon;

-- grupo do CORA Wainer para os psicólogos (só a área Minha agenda da Clínica)
insert into portal_grupos(id, nome, descricao, permissoes) values ('psicologos', 'Psicólogos da clínica', 'Só a área Minha agenda da Clínica: agenda, pacientes, horários, vagas, repasses e Google Agenda do próprio psicólogo.', array['clinica.minha_agenda'])
on conflict (id) do nothing;
