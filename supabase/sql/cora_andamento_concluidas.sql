-- Acompanhamento das solicitações: concluídas saem da lista, ficam no botão do mês e depois só na ficha da matrícula.
-- O retrato da trilha é gravado quando a solicitação conclui (pg_cron cora-andamento-concluidas) e não muda mais.
create table if not exists public.cora_andamento_concluidas (
  tipo text not null, ref text not null, vez integer not null default 1,
  id_aluno text, grupo text, concluida_em timestamptz not null, item jsonb not null, registrado_em timestamptz not null default now(),
  primary key (tipo, ref, vez));
create index if not exists cora_andamento_concluidas_em on public.cora_andamento_concluidas (concluida_em);
create index if not exists cora_andamento_concluidas_aluno on public.cora_andamento_concluidas (id_aluno);
alter table public.cora_andamento_concluidas enable row level security;
revoke all on public.cora_andamento_concluidas from anon, authenticated;

-- a rotina do banco (pg_cron, sessão postgres) lê o andamento sem usuário; pelo portal a sessão é sempre "authenticator" e a permissão continua valendo
do $m$
declare d text; a text; b text;
begin
  select pg_get_functiondef('public.cora_andamento(integer)'::regprocedure) into d;
  if position('session_user' in d) = 0 then
    a := $a$if not (select portal_tem('educacional.solicitacoes') or portal_tem('educacional.novos')) then$a$;
    b := $b$if session_user <> 'postgres' and not (select portal_tem('educacional.solicitacoes') or portal_tem('educacional.novos')) then$b$;
    if position(a in d) = 0 then raise exception 'cora_andamento mudou (permissão)'; end if;
    d := replace(d, a, b);
    a := 'v_completo := coalesce(';
    if position(a in d) = 0 then raise exception 'cora_andamento mudou (completo)'; end if;
    execute replace(d, a, $b$v_completo := session_user = 'postgres' or coalesce($b$);
  end if;
end $m$;

create or replace function public.cora_andamento_arquivar(p_dias integer default 35, p_inicial boolean default false) returns integer
language plpgsql security definer set search_path to 'public' as $f$
declare n integer;
begin
  insert into cora_andamento_concluidas (tipo, ref, vez, id_aluno, grupo, concluida_em, item)
  select i->>'tipo', i->>'ref', coalesce((i->>'vez')::integer, 1), i->>'aluno', i->>'grupo',
         case when p_inicial or f.fim > now() - interval '2 days' then least(coalesce(f.fim, (i->>'quando')::timestamptz), now()) else now() end, i
  from jsonb_array_elements(cora_andamento(p_dias)->'itens') i
  cross join lateral (select max(nullif(e->>'em', '')::timestamptz) fim from jsonb_array_elements(coalesce(i->'etapas', '[]'::jsonb)) e) f
  where i->>'situacao' = 'ok' and coalesce(i->>'ref', '') <> ''
  on conflict do nothing;
  get diagnostics n = row_count; return n;
end $f$;
revoke execute on function public.cora_andamento_arquivar(integer, boolean) from anon, authenticated, public;

-- concluídas no mês corrente: só a contagem por aba, ou a lista
create or replace function public.cora_andamento_concluidas_mes(p_lista boolean default false) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $f$
declare v_ini timestamptz := date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'; v_it jsonb; v_c jsonb;
begin
  if not (select portal_tem('educacional.solicitacoes') or portal_tem('educacional.novos')) then raise exception 'Sem permissão para o acompanhamento das solicitações.'; end if;
  select coalesce(jsonb_object_agg(g, n), '{}'::jsonb) into v_c from (select coalesce(grupo, 'outras') g, count(*) n from cora_andamento_concluidas where concluida_em >= v_ini group by 1) x;
  if not p_lista then return jsonb_build_object('contagem', v_c); end if;
  select coalesce(jsonb_agg(item || jsonb_build_object('grupo', coalesce(grupo, 'outras')) order by concluida_em desc), '[]'::jsonb) into v_it from cora_andamento_concluidas where concluida_em >= v_ini;
  if not coalesce(portal_permissoes_menu() && array['*', 'educacional', 'educacional.novos', 'educacional.alunos'], false) then v_it := cora_andamento_resumido(v_it); end if;
  return jsonb_build_object('contagem', v_c, 'itens', v_it);
end $f$;
revoke execute on function public.cora_andamento_concluidas_mes(boolean) from anon, public;
grant execute on function public.cora_andamento_concluidas_mes(boolean) to authenticated;

-- ficha do aluno: trilhas concluídas das matrículas dele
create or replace function public.cora_andamento_aluno(p_id text) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $f$
begin
  if not (portal_tem('educacional.alunos') or portal_tem('educacional.relacionamento')) then raise exception 'sem permissão'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('ref', ref, 'tipo', tipo, 'matricula', case when tipo = 'matricula' then ref else item->>'matricula' end, 'vez', vez, 'sub', item->>'sub', 'grupo', grupo,
            'titulo', item->>'titulo', 'quem', item->>'quem', 'via', item->>'via', 'quando', item->>'quando', 'concluida_em', concluida_em, 'etapas', item->'etapas') order by concluida_em desc), '[]'::jsonb)
          from cora_andamento_concluidas where id_aluno = p_id and tipo in ('matricula', 'movimentacao'));
end $f$;
revoke execute on function public.cora_andamento_aluno(text) from anon, public;
grant execute on function public.cora_andamento_aluno(text) to authenticated;

select cron.schedule('cora-andamento-concluidas', '4-59/15 * * * *', $c$select public.cora_andamento_arquivar(35)$c$);
select cron.schedule('cora-andamento-concluidas-noite', '40 5 * * *', $c$select public.cora_andamento_arquivar(120)$c$);
