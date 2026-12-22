-- Calendário de funcionamento do bot do atendimento (22/12/2026)
-- atd_dias: funcionamento de um dia específico, que substitui o horário da semana naquele dia
--   tipo 'horario' = abre só de inicio a fim; tipo 'fechado' = não abre no dia.
--   mensagem (opcional) = mensagem de atendimento fechado usada naquele dia.
-- atd_fechamentos continua existindo e agora é "pausa": intervalo sem atendimento dentro do funcionamento.
create table if not exists public.atd_dias (
  id bigserial primary key,
  setor text not null references public.atd_setores(setor),
  data date not null,
  tipo text not null default 'horario' check (tipo in ('horario','fechado')),
  inicio time, fim time,
  motivo text, mensagem text,
  criado_por text, criado_em timestamptz not null default now(),
  unique (setor, data),
  check (tipo = 'fechado' or (inicio is not null and fim is not null and fim > inicio)));
alter table public.atd_dias enable row level security;
drop policy if exists atd_dias_ler on public.atd_dias;
drop policy if exists atd_dias_editar on public.atd_dias;
create policy atd_dias_ler on public.atd_dias for select to authenticated using ((select public.atd_pode(setor)));
create policy atd_dias_editar on public.atd_dias for all to authenticated using ((select public.atd_pode(setor, true))) with check ((select public.atd_pode(setor, true)));
grant select, insert, update, delete on public.atd_dias to authenticated;
grant usage on sequence public.atd_dias_id_seq to authenticated;

create or replace function public.atd_aberto(p_setor text, p_em timestamptz default now())
returns boolean language sql stable set search_path to 'public' as $$
  with t as (select (p_em at time zone 'America/Sao_Paulo') l),
  d as (select x.* from public.atd_dias x, t where x.setor = p_setor and x.data = t.l::date)
  select not exists (select 1 from public.atd_fechamentos f, t where f.setor = p_setor
                       and t.l >= f.data + coalesce(f.hora_inicio, '00:00')
                       and t.l < case when f.hora_fim is null then f.data_fim + 1 else f.data_fim + f.hora_fim end)
     and case when exists (select 1 from d)
              then exists (select 1 from d, t where d.tipo = 'horario' and t.l::time >= d.inicio and t.l::time < d.fim)
              else exists (select 1 from public.atd_horarios h, t where h.setor = p_setor and h.dia_semana = extract(dow from t.l)::int and t.l::time >= h.inicio and t.l::time < h.fim)
         end
$$;

create or replace function public.atd_msg_fechado(p_setor text, p_em timestamptz default now())
returns text language sql stable set search_path to 'public' as $$
  with t as (select (p_em at time zone 'America/Sao_Paulo') l)
  select coalesce(
    (select nullif(trim(f.mensagem),'') from public.atd_fechamentos f, t where f.setor = p_setor
       and t.l >= f.data + coalesce(f.hora_inicio, '00:00')
       and t.l < case when f.hora_fim is null then f.data_fim + 1 else f.data_fim + f.hora_fim end
       and nullif(trim(f.mensagem),'') is not null order by f.data desc limit 1),
    (select nullif(trim(d.mensagem),'') from public.atd_dias d, t where d.setor = p_setor and d.data = t.l::date),
    (select nullif(trim(s.msg_fechado),'') from public.atd_setores s where s.setor = p_setor), '')
$$;
