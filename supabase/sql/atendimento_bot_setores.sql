-- Bot do atendimento por setor (Educacional + Financeiro) — 22/12/2026
-- Permissões por setor: <setor>.bot (ver) e <setor>.bot_editar (alterar).
-- Assuntos com apelidos (outros textos que o bot grava no campo Problema) e modo rodízio (divide entre responsável e reservas).

create or replace function public.atd_pode(p_setor text, p_editar boolean default false) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select public.portal_tem(p_setor || case when p_editar then '.bot_editar' else '.bot' end)
$$;
revoke execute on function public.atd_pode(text, boolean) from anon, public;
grant execute on function public.atd_pode(text, boolean) to authenticated;

alter table public.atd_motivos add column if not exists apelidos text[] not null default '{}',
                               add column if not exists rodizio boolean not null default false;

do $$ declare t text; begin
  foreach t in array array['atd_setores','atd_atendentes','atd_motivos','atd_escalas','atd_horarios','atd_fechamentos'] loop
    execute format('drop policy if exists %1$s_ler on public.%1$s', t);
    execute format('drop policy if exists %1$s_gravar on public.%1$s', t);
    execute format('create policy %1$s_ler on public.%1$s for select to authenticated using (public.atd_pode(setor))', t);
    execute format('create policy %1$s_gravar on public.%1$s for all to authenticated using (public.atd_pode(setor, true)) with check (public.atd_pode(setor, true))', t);
  end loop;
end $$;
drop policy if exists atd_decisoes_ler on public.atd_decisoes;
create policy atd_decisoes_ler on public.atd_decisoes for select to authenticated using (public.atd_pode(setor));
drop policy if exists atd_entradas_ler on public.atd_entradas;
create policy atd_entradas_ler on public.atd_entradas for select to authenticated using (public.atd_pode(setor));
drop policy if exists atd_ausencias_ler on public.atd_ausencias;
drop policy if exists atd_ausencias_gravar on public.atd_ausencias;
create policy atd_ausencias_ler on public.atd_ausencias for select to authenticated
  using (exists (select 1 from public.atd_atendentes a where a.id = atendente_id and public.atd_pode(a.setor)));
create policy atd_ausencias_gravar on public.atd_ausencias for all to authenticated
  using (exists (select 1 from public.atd_atendentes a where a.id = atendente_id and public.atd_pode(a.setor, true)))
  with check (exists (select 1 from public.atd_atendentes a where a.id = atendente_id and public.atd_pode(a.setor, true)));

create or replace function public.atd_online(p_id integer, p_online boolean) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  if not exists (select 1 from public.atd_atendentes a where a.id = p_id and public.atd_pode(a.setor, true)) then raise exception 'sem permissão'; end if;
  update public.atd_atendentes set online = p_online, online_em = now(), online_por = coalesce((select auth.jwt()->>'email'), '') where id = p_id;
end $$;

-- assunto pelo texto do bot: nome do assunto ou um dos apelidos (sem diferenciar maiúsculas); senão "Outros"
create or replace function public.atd_motivo_de(p_setor text, p_prob text) returns setof public.atd_motivos
language sql stable set search_path to 'public' as $$
  select m.* from public.atd_motivos m where m.setor = p_setor and m.ativo
    and (lower(m.problema) = lower(trim(p_prob)) or lower(trim(p_prob)) = any (select lower(x) from unnest(m.apelidos) x)
         or lower(m.problema) = 'outros')
  order by (lower(m.problema) = lower(trim(p_prob)) or lower(trim(p_prob)) = any (select lower(x) from unnest(m.apelidos) x)) desc, m.ordem
  limit 1
$$;

create or replace function public.atd_escolher(p jsonb) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare
  v_setor text := coalesce(nullif(p->>'setor',''), 'educacional');
  v_prob text := trim(coalesce(p->>'problema',''));
  v_acao text := coalesce(nullif(p->>'acao',''), 'escolher');
  m record; pl record; v_id int; v_regra text; c int; v_nome text; v_esc int; v_cand int[] := '{}';
begin
  if v_acao = 'horario' then
    return jsonb_build_object('aberto', case when public.atd_aberto(v_setor) then 'SIM' else 'NAO' end);
  end if;
  select * into pl from public.atd_plantonista(v_setor) limit 1;
  if v_acao = 'plantao' then
    insert into public.atd_decisoes(setor, problema, telefone, acao, atendente_id, nome_bot, regra)
      values (v_setor, v_prob, p->>'telefone', 'plantao', pl.atendente_id, pl.nome_bot, case when pl.atendente_id is null then 'sem_plantao' else 'plantao' end);
    return jsonb_build_object('plantao', pl.atendente_id is not null, 'atendente', coalesce(pl.nome_bot,''), 'evento', coalesce(pl.evento,''), 'aberto', case when public.atd_aberto(v_setor) then 'SIM' else 'NAO' end);
  end if;
  select * into m from public.atd_motivo_de(v_setor, v_prob);

  if (coalesce(m.plantao,false) or (v_setor = 'educacional' and v_prob ilike 'plant%')) and pl.atendente_id is not null then
    v_id := pl.atendente_id; v_regra := 'plantao';
  end if;
  if v_id is null then
    v_esc := public.atd_escalado(v_setor, m.id);
    if v_esc is not null then v_id := public.atd_resolver(v_esc); v_regra := case when v_id = v_esc then 'escala' else 'escala_substituta' end; end if;
  end if;
  if v_id is null and m.id is not null and m.rodizio then
    -- rodízio: entre responsável e reservas disponíveis, quem recebeu menos conversas do setor hoje
    select array_agg(distinct r) into v_cand from (
      select public.atd_resolver(x) r from unnest(array[m.responsavel_id] || coalesce(m.reservas, '{}')) x) z where r is not null;
    if coalesce(array_length(v_cand, 1), 0) > 0 then
      select k into v_id from unnest(v_cand) with ordinality u(k, o)
        order by (select count(*) from public.atd_decisoes d where d.setor = v_setor and d.acao = 'escolher' and d.atendente_id = u.k
                    and (d.criado_em at time zone 'America/Sao_Paulo')::date = (now() at time zone 'America/Sao_Paulo')::date),
                 (select max(d.criado_em) from public.atd_decisoes d where d.setor = v_setor and d.acao = 'escolher' and d.atendente_id = u.k) nulls first, o
        limit 1;
      v_regra := 'rodizio';
    end if;
  end if;
  if v_id is null and m.id is not null then
    c := public.atd_resolver(m.responsavel_id);
    if c is not null then v_id := c; v_regra := case when c = m.responsavel_id then 'responsavel' else 'substituta' end; end if;
    if v_id is null then
      foreach c in array coalesce(m.reservas, '{}') loop
        v_id := public.atd_resolver(c); if v_id is not null then v_regra := 'reserva'; exit; end if;
      end loop;
    end if;
    if v_id is null and m.se_ninguem = 'responsavel' and m.responsavel_id is not null then
      v_id := m.responsavel_id; v_regra := 'responsavel_indisponivel';
    end if;
  end if;
  select nome_bot into v_nome from public.atd_atendentes where id = v_id;
  insert into public.atd_decisoes(setor, problema, telefone, acao, atendente_id, nome_bot, regra, detalhes)
    values (v_setor, v_prob, p->>'telefone', 'escolher', v_id, v_nome, coalesce(v_regra, 'sem_atendente'),
            jsonb_build_object('motivo_id', m.id, 'plantonista', pl.nome_bot, 'escala', v_esc));
  return jsonb_build_object('atendente', coalesce(v_nome,''), 'regra', coalesce(v_regra,'sem_atendente'), 'motivo', coalesce(m.problema, v_prob),
    'aberto', case when public.atd_aberto(v_setor) then 'SIM' else 'NAO' end);
end $$;
revoke execute on function public.atd_escolher(jsonb) from anon, authenticated, public;

-- painel: permissão pelo setor pedido
do $$ declare d text; begin
  select pg_get_functiondef('public.atd_painel(text,date,date)'::regprocedure) into d;
  d := replace(d, 'public.portal_tem(''educacional.bot'')', 'public.atd_pode(p_setor)');
  execute d;
end $$;

-- 22/12 18:00 — mensagem de atendimento fechado (padrão do setor + própria do período)
alter table public.atd_setores add column if not exists msg_fechado text;
alter table public.atd_fechamentos add column if not exists mensagem text;
create or replace function public.atd_msg_fechado(p_setor text, p_em timestamptz default now()) returns text
language sql stable set search_path to 'public' as $$
  with t as (select (p_em at time zone 'America/Sao_Paulo') l)
  select coalesce(
    (select nullif(trim(f.mensagem),'') from public.atd_fechamentos f, t where f.setor = p_setor
       and t.l >= f.data + coalesce(f.hora_inicio, '00:00')
       and t.l < case when f.hora_fim is null then f.data_fim + 1 else f.data_fim + f.hora_fim end
       and nullif(trim(f.mensagem),'') is not null
     order by f.data desc limit 1),
    (select nullif(trim(s.msg_fechado),'') from public.atd_setores s where s.setor = p_setor), '')
$$;
-- atd_escolher: acao 'horario' e 'plantao' devolvem também 'mensagem' = atd_msg_fechado(setor)

-- 22/12 18:10 — Indicadores agrupam o assunto pelo nome do assunto (com apelidos): "Boleto", "Não recebi boleto"... → "Boletos"
create or replace function public.atd_assunto_nome(p_setor text, p_txt text) returns text
language sql stable set search_path to 'public' as $$
  select coalesce((select coalesce(m.nome, m.problema) from public.atd_motivos m where m.setor = p_setor
      and (lower(m.problema) = lower(trim(p_txt)) or lower(trim(p_txt)) = any (select lower(x) from unnest(m.apelidos) x)) limit 1), nullif(trim(p_txt),''))
$$;
-- atd_painel: por_assunto usa atd_assunto_nome(p_setor, assunto)
