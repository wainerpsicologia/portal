-- Bot do atendimento por setor (piloto: Educacional) — 22/12/2026
-- Cada motivo (campo "Problema" do bot Central) tem uma responsável e reservas em ordem.
-- O plantão vem do Calendário educacional (Suporte + PlantaoInicio/PlantaoFim do dia).
-- O bot chama o n8n (webhook atendimento-escolher), que chama atd_escolher.

create table if not exists public.atd_setores (
  setor text primary key,
  nome text not null,
  dias int[] not null default '{1,2,3,4,5}',
  hora_inicio time not null default '08:00',
  hora_fim time not null default '17:00',
  usar_plantao boolean not null default true,
  ativo boolean not null default true,
  atualizado_em timestamptz default now(), atualizado_por text);

create table if not exists public.atd_atendentes (
  id serial primary key,
  setor text not null references public.atd_setores(setor),
  login text not null,               -- IDEquipe do CORA (o mesmo do campo Suporte do calendário)
  nome text not null,
  nome_bot text not null,            -- valor do campo "Quem vai atender" no bot
  campo_status text,                 -- campo ONLINE/OFFLINE no bot Central (ex.: StatusLaura)
  ativo boolean not null default true,
  atualizado_em timestamptz default now(), atualizado_por text,
  unique (setor, login));

create table if not exists public.atd_motivos (
  id serial primary key,
  setor text not null references public.atd_setores(setor),
  problema text not null,            -- valor exato do campo "Problema" no bot
  nome text,
  ativo boolean not null default true,
  plantao boolean not null default false,       -- motivo atendido por quem está de plantão no calendário
  responsavel_id int references public.atd_atendentes(id),
  reservas int[] not null default '{}',         -- ids de atd_atendentes, em ordem
  se_ninguem text not null default 'responsavel' check (se_ninguem in ('responsavel','nenhum')),
  ordem int not null default 100,
  atualizado_em timestamptz default now(), atualizado_por text,
  unique (setor, problema));

create table if not exists public.atd_ausencias (
  id bigserial primary key,
  atendente_id int not null references public.atd_atendentes(id),
  inicio timestamptz not null, fim timestamptz not null,
  motivo text not null default 'Folga',
  status text not null default 'agendada' check (status in ('agendada','em_andamento','concluida','cancelada')),
  criado_por text, criado_em timestamptz not null default now(),
  offline_aplicado_em timestamptz, online_aplicado_em timestamptz, cancelada_em timestamptz,
  check (fim > inicio));

create table if not exists public.atd_decisoes (
  id bigserial primary key,
  criado_em timestamptz not null default now(),
  setor text, problema text, telefone text, acao text,
  atendente_id int, nome_bot text, regra text, detalhes jsonb);

alter table public.atd_setores enable row level security;
alter table public.atd_atendentes enable row level security;
alter table public.atd_motivos enable row level security;
alter table public.atd_ausencias enable row level security;
alter table public.atd_decisoes enable row level security;

do $$ declare t text; begin
  foreach t in array array['atd_setores','atd_atendentes','atd_motivos','atd_ausencias'] loop
    execute format('drop policy if exists %1$s_ler on public.%1$s', t);
    execute format('drop policy if exists %1$s_gravar on public.%1$s', t);
    execute format('create policy %1$s_ler on public.%1$s for select to authenticated using ((select portal_tem(''educacional.bot'')))', t);
    execute format('create policy %1$s_gravar on public.%1$s for all to authenticated using ((select portal_tem(''educacional.bot_editar''))) with check ((select portal_tem(''educacional.bot_editar'')))', t);
    execute format('revoke all on public.%1$s from anon', t);
  end loop;
end $$;
drop policy if exists atd_decisoes_ler on public.atd_decisoes;
create policy atd_decisoes_ler on public.atd_decisoes for select to authenticated using ((select portal_tem('educacional.bot')));
revoke all on public.atd_decisoes from anon;

-- quem está de plantão agora (calendário educacional do dia)
create or replace function public.atd_plantonista(p_setor text default 'educacional', p_em timestamptz default now())
returns table (atendente_id int, nome_bot text, evento text, inicio time, fim time)
language sql stable security definer set search_path = public as $$
  with agora as (select (p_em at time zone 'America/Sao_Paulo') t)
  select a.id, a.nome_bot, c."TituloEvento", c."PlantaoInicio"::time, c."PlantaoFim"::time
  from public.cora_calendario c, agora
  join public.atd_atendentes a on a.setor = p_setor and a.ativo
  where p_setor = 'educacional'
    and nullif(c."Suporte",'') is not null and lower(a.login) = lower(trim(c."Suporte"))
    and nullif(c."PlantaoInicio",'') is not null and nullif(c."PlantaoFim",'') is not null
    and coalesce(c."StatusEvento",'') !~* 'cancel'
    and to_date(c."DataEvento", 'DD/MM/YYYY') = agora.t::date
    and agora.t::time >= c."PlantaoInicio"::time and agora.t::time < c."PlantaoFim"::time
  order by c."PlantaoInicio"::time
$$;

create or replace function public.atd_em_ausencia(p_atendente int, p_em timestamptz default now()) returns boolean
language sql stable set search_path = public as $$
  select exists (select 1 from public.atd_ausencias x where x.atendente_id = p_atendente and x.status <> 'cancelada' and x.inicio <= p_em and x.fim > p_em)
$$;

create or replace function public.atd_disponivel(p_atendente int) returns boolean
language sql stable set search_path = public as $$
  select coalesce((select a.ativo and not public.atd_em_ausencia(a.id)
      and coalesce((select upper(s.valor) = 'ONLINE' from public.dist_bot_status s where s.origem = 'central' and s.campo = a.campo_status), true)
    from public.atd_atendentes a where a.id = p_atendente), false)
$$;

-- p: {setor, problema, telefone, acao: 'escolher' | 'plantao'}
create or replace function public.atd_escolher(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_setor text := coalesce(nullif(p->>'setor',''), 'educacional');
  v_prob text := trim(coalesce(p->>'problema',''));
  v_acao text := coalesce(nullif(p->>'acao',''), 'escolher');
  m record; pl record; v_id int; v_regra text; v_cand int[]; c int; v_nome text;
begin
  select * into pl from public.atd_plantonista(v_setor) limit 1;
  if v_acao = 'plantao' then
    insert into public.atd_decisoes(setor, problema, telefone, acao, atendente_id, nome_bot, regra)
      values (v_setor, v_prob, p->>'telefone', 'plantao', pl.atendente_id, pl.nome_bot, case when pl.atendente_id is null then 'sem_plantao' else 'plantao' end);
    return jsonb_build_object('plantao', pl.atendente_id is not null, 'atendente', coalesce(pl.nome_bot,''), 'evento', coalesce(pl.evento,''));
  end if;

  select * into m from public.atd_motivos where setor = v_setor and lower(problema) = lower(v_prob) and ativo;
  if m.id is null then
    select * into m from public.atd_motivos where setor = v_setor and lower(problema) = 'outros' and ativo;
  end if;

  if (m.plantao or v_prob ilike 'plant%') and pl.atendente_id is not null then
    v_id := pl.atendente_id; v_regra := 'plantao';
  elsif m.id is not null then
    v_cand := array_remove(array[m.responsavel_id] || coalesce(m.reservas, '{}'), null);
    foreach c in array v_cand loop
      if public.atd_disponivel(c) then v_id := c; v_regra := case when c = m.responsavel_id then 'responsavel' else 'reserva' end; exit; end if;
    end loop;
    if v_id is null and m.se_ninguem = 'responsavel' and m.responsavel_id is not null then
      v_id := m.responsavel_id; v_regra := 'responsavel_indisponivel';
    end if;
  end if;

  select nome_bot into v_nome from public.atd_atendentes where id = v_id;
  insert into public.atd_decisoes(setor, problema, telefone, acao, atendente_id, nome_bot, regra, detalhes)
    values (v_setor, v_prob, p->>'telefone', 'escolher', v_id, v_nome, coalesce(v_regra, 'sem_atendente'),
            jsonb_build_object('motivo_id', m.id, 'plantonista', pl.nome_bot));
  return jsonb_build_object('atendente', coalesce(v_nome,''), 'regra', coalesce(v_regra,'sem_atendente'), 'motivo', coalesce(m.problema, v_prob));
end $$;

revoke execute on function public.atd_escolher(jsonb) from anon, authenticated, public;
revoke execute on function public.atd_plantonista(text, timestamptz) from anon, public;
grant execute on function public.atd_plantonista(text, timestamptz) to authenticated;

-- ===== v2 (22/12/2026 16h): ONLINE/OFFLINE no Cora Wainer, escalas, férias com substituta, horário =====
-- (não usa mais o campo Status do bot: atd_disponivel = ativo and online and sem ausência)
alter table atd_atendentes add column if not exists online boolean not null default true,
  add column if not exists email text, add column if not exists foto text,
  add column if not exists online_em timestamptz, add column if not exists online_por text;
alter table atd_ausencias add column if not exists substituto_id int references atd_atendentes(id);
create table if not exists atd_escalas (id bigserial primary key, setor text not null references atd_setores(setor),
  data_inicio date not null, data_fim date not null, hora_inicio time, hora_fim time,
  atendente_id int not null references atd_atendentes(id), motivo_id int references atd_motivos(id),
  obs text, criado_por text, criado_em timestamptz default now(), check (data_fim >= data_inicio));
create table if not exists atd_horarios (id serial primary key, setor text not null references atd_setores(setor),
  dia_semana int not null check (dia_semana between 0 and 6), inicio time not null, fim time not null, check (fim > inicio));
create table if not exists atd_fechamentos (id bigserial primary key, setor text not null references atd_setores(setor),
  data date not null, hora_inicio time, hora_fim time, motivo text, criado_por text, criado_em timestamptz default now());
-- RLS igual às outras atd_* (ler: educacional.bot; gravar: educacional.bot_editar)
-- Funções: atd_disponivel, atd_resolver(id) (ausência → substituta, até 3 níveis), atd_aberto(setor),
-- atd_escalado(setor, motivo), atd_escolher (acao horario | plantao | escolher: plantão → escala → responsável → reservas),
-- atd_online(id, bool) (portal, exige educacional.bot_editar). Definições atuais: select pg_get_functiondef('atd_escolher'::regproc);
-- As ausências atd_* NÃO mexem mais no campo Status do bot (dist_ausencias_tick só trata dist_ausencias).
