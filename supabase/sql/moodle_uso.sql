-- Moodle › Indicadores de uso dos alunos (Painel de números, bloco "Uso dos alunos").
-- Dados lidos pelo fluxo n8n "MOODLE · Uso dos alunos" com o plugin local_wainercohort 1.3.0:
--   get_usage   → moodle_uso (uma linha por aluno e curso) e moodle_curso_ativ (atividades com conclusão por curso)
--   get_activity → moodle_mov_dia e moodle_mov_hora (pessoas e ações por dia e por hora, horário de Brasília)
-- Leitura: educacional.moodle. Gravação só pelo n8n (moodle_uso_gravar).

create table if not exists public.moodle_uso (
  usuario_id int not null,
  curso_id int not null,
  inscrito_em timestamptz,
  inicio timestamptz,
  fim timestamptz,
  suspensa boolean not null default false,
  primeiro_acesso timestamptz,
  ultimo_acesso timestamptz,
  atividades int not null default 0,
  primeira_conclusao timestamptz,
  ultima_conclusao timestamptz,
  concluido_em timestamptz,
  lido_em timestamptz not null default now(),
  primary key (usuario_id, curso_id)
);
create index if not exists moodle_uso_curso on public.moodle_uso (curso_id);
create index if not exists moodle_uso_inscrito on public.moodle_uso (inscrito_em);

create table if not exists public.moodle_curso_ativ (
  curso_id int primary key,
  atividades int not null default 0,
  lido_em timestamptz not null default now()
);
create table if not exists public.moodle_mov_dia (
  dia date primary key,
  usuarios int not null default 0,
  acoes int not null default 0
);
create table if not exists public.moodle_mov_hora (
  dia date not null,
  hora int not null,
  usuarios int not null default 0,
  acoes int not null default 0,
  primary key (dia, hora)
);

alter table public.moodle_uso enable row level security;
alter table public.moodle_curso_ativ enable row level security;
alter table public.moodle_mov_dia enable row level security;
alter table public.moodle_mov_hora enable row level security;
drop policy if exists moodle_uso_ler on public.moodle_uso;
create policy moodle_uso_ler on public.moodle_uso for select to authenticated using ((select portal_tem('educacional.moodle')));
drop policy if exists moodle_curso_ativ_ler on public.moodle_curso_ativ;
create policy moodle_curso_ativ_ler on public.moodle_curso_ativ for select to authenticated using ((select portal_tem('educacional.moodle')));
drop policy if exists moodle_mov_dia_ler on public.moodle_mov_dia;
create policy moodle_mov_dia_ler on public.moodle_mov_dia for select to authenticated using ((select portal_tem('educacional.moodle')));
drop policy if exists moodle_mov_hora_ler on public.moodle_mov_hora;
create policy moodle_mov_hora_ler on public.moodle_mov_hora for select to authenticated using ((select portal_tem('educacional.moodle')));

-- Gravação pelo n8n. p = {cursos:[{courseid,activities}], rows:[...get_usage], dias:[...], horas:[...], parte:'uso'|'mov'}
create or replace function public.moodle_uso_gravar(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare n_uso int := 0; n_dia int := 0; n_hora int := 0;
begin
  if jsonb_typeof(p->'cursos') = 'array' then
    insert into moodle_curso_ativ (curso_id, atividades, lido_em)
    select (x->>'courseid')::int, coalesce((x->>'activities')::int, 0), now() from jsonb_array_elements(p->'cursos') x
    on conflict (curso_id) do update set atividades = excluded.atividades, lido_em = now();
    -- inscrições que sumiram dos cursos lidos agora saem da tabela
    delete from moodle_uso u where u.curso_id in (select (x->>'courseid')::int from jsonb_array_elements(p->'cursos') x)
      and not exists (select 1 from jsonb_array_elements(coalesce(p->'rows', '[]')) r where (r->>'userid')::int = u.usuario_id and (r->>'courseid')::int = u.curso_id);
  end if;
  if jsonb_typeof(p->'rows') = 'array' then
    insert into moodle_uso (usuario_id, curso_id, inscrito_em, inicio, fim, suspensa, primeiro_acesso, ultimo_acesso, atividades, primeira_conclusao, ultima_conclusao, concluido_em, lido_em)
    select (r->>'userid')::int, (r->>'courseid')::int,
      nullif((r->>'enrolled')::bigint, 0) * interval '1 second' + 'epoch'::timestamptz,
      nullif((r->>'timestart')::bigint, 0) * interval '1 second' + 'epoch'::timestamptz,
      nullif((r->>'timeend')::bigint, 0) * interval '1 second' + 'epoch'::timestamptz,
      coalesce((r->>'suspended')::int, 0) = 1,
      nullif((r->>'firstaccess')::bigint, 0) * interval '1 second' + 'epoch'::timestamptz,
      nullif((r->>'lastaccess')::bigint, 0) * interval '1 second' + 'epoch'::timestamptz,
      coalesce((r->>'completions')::int, 0),
      nullif((r->>'firstcompletion')::bigint, 0) * interval '1 second' + 'epoch'::timestamptz,
      nullif((r->>'lastcompletion')::bigint, 0) * interval '1 second' + 'epoch'::timestamptz,
      nullif((r->>'completed')::bigint, 0) * interval '1 second' + 'epoch'::timestamptz,
      now()
    from jsonb_array_elements(p->'rows') r
    on conflict (usuario_id, curso_id) do update set inscrito_em = excluded.inscrito_em, inicio = excluded.inicio, fim = excluded.fim,
      suspensa = excluded.suspensa, primeiro_acesso = coalesce(excluded.primeiro_acesso, moodle_uso.primeiro_acesso),
      ultimo_acesso = excluded.ultimo_acesso, atividades = excluded.atividades, primeira_conclusao = excluded.primeira_conclusao,
      ultima_conclusao = excluded.ultima_conclusao, concluido_em = excluded.concluido_em, lido_em = now();
    get diagnostics n_uso = row_count;
  end if;
  if jsonb_typeof(p->'dias') = 'array' then
    insert into moodle_mov_dia (dia, usuarios, acoes)
    select (x->>'day')::date, (x->>'users')::int, (x->>'events')::int from jsonb_array_elements(p->'dias') x
    on conflict (dia) do update set usuarios = excluded.usuarios, acoes = excluded.acoes;
    get diagnostics n_dia = row_count;
  end if;
  if jsonb_typeof(p->'horas') = 'array' then
    insert into moodle_mov_hora (dia, hora, usuarios, acoes)
    select (x->>'day')::date, (x->>'hour')::int, (x->>'users')::int, (x->>'events')::int from jsonb_array_elements(p->'horas') x
    on conflict (dia, hora) do update set usuarios = excluded.usuarios, acoes = excluded.acoes;
    get diagnostics n_hora = row_count;
  end if;
  if p ? 'parte' then
    insert into moodle_sync (parte, ok, itens, erro, rodou_em) values (p->>'parte', true, n_uso + n_dia, null, now())
    on conflict (parte) do update set ok = true, itens = excluded.itens, erro = null, rodou_em = now();
  end if;
  return jsonb_build_object('uso', n_uso, 'dias', n_dia, 'horas', n_hora);
end $$;
revoke execute on function public.moodle_uso_gravar(jsonb) from public, anon, authenticated;

-- Para o fluxo: cursos com alunos no espelho e de quando ler o movimento (3 dias antes do último dia gravado; na primeira vez, 400 dias)
create or replace function public.moodle_uso_alvo()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'cursos', (select coalesce(jsonb_agg(distinct curso_id order by curso_id), '[]') from moodle_inscricoes where removido_em is null and papeis ~ '(^|,)student(,|$)'),
    'mov_desde', extract(epoch from coalesce((select max(dia) - 3 from moodle_mov_dia)::timestamptz, now() - interval '400 days'))::bigint);
$$;
revoke execute on function public.moodle_uso_alvo() from public, anon, authenticated;

-- Indicadores. p_dias = inscrições feitas nos últimos N dias; p_tipo = tipo de curso (raiz da categoria) ou null; p_curso = um curso.
create or replace function public.moodle_indicadores(p_dias int default 365, p_tipo text default null, p_curso int default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  d int := greatest(7, least(coalesce(p_dias, 365), 3650));
  corte timestamptz := now() - make_interval(days => d);
  r jsonb;
begin
  if not (select portal_tem('educacional.moodle')) then raise exception 'sem permissão'; end if;

  with
  cur as (
    select c.id, c.nome, coalesce(nullif(btrim(regexp_replace(split_part(cat.caminho, ' › ', 1), '^[^[:alnum:]]+', '')), ''), 'Sem categoria') tipo,
      coalesce(a.atividades, 0) atividades, ab.abertura
    from moodle_cursos c left join moodle_categorias cat on cat.id = c.categoria_id left join moodle_curso_ativ a on a.curso_id = c.id
    -- abertura do curso/módulo: quando os primeiros alunos (2% mais cedo) entraram; sem nenhum acesso = ainda não abriu
    left join (select curso_id, percentile_disc(0.02) within group (order by primeiro_acesso) abertura from moodle_uso where primeiro_acesso is not null group by curso_id) ab on ab.curso_id = c.id
    where not coalesce(c.excluido, false)),
  -- turma de entrada = curso + mês da inscrição. Na pós o aluno é inscrito em todos os módulos de uma vez e cada módulo abre
  -- depois; o módulo conta como aberto para a pessoa quando 5% dos colegas da mesma entrada já tinham entrado nele.
  -- Entradas com menos de 10 pessoas usam a abertura do curso. Menos de 5% de acesso = ainda não abriu (fica de fora).
  grp as (
    select curso_id, date_trunc('month', inscrito_em) mes, count(*) n,
      percentile_disc(0.05) within group (order by coalesce(primeiro_acesso, 'infinity'::timestamptz)) abertura
    from moodle_uso group by 1, 2),
  base_all as (
    select u.*, cur.nome, cur.tipo, cur.atividades tot,
      greatest(u.inscrito_em, coalesce(u.inicio, u.inscrito_em),
        case when g.n >= 10 then coalesce(g.abertura, 'infinity'::timestamptz) else coalesce(cur.abertura, 'infinity'::timestamptz) end) liberado
    from moodle_uso u join cur on cur.id = u.curso_id
    left join grp g on g.curso_id = u.curso_id and g.mes = date_trunc('month', u.inscrito_em)
    -- salas de envio de documentação para certificação não são curso
    where u.inscrito_em >= corte and cur.nome !~* '^\s*envio de documenta'),
  b as (select * from base_all where liberado <= now() and (p_tipo is null or tipo = p_tipo) and (p_curso is null or curso_id = p_curso)),
  -- dias até o primeiro acesso, contando da liberação (inscrição ou início do acesso)
  pa as (select greatest(0, extract(epoch from (primeiro_acesso - liberado)) / 86400.0) dias from b where primeiro_acesso is not null and primeiro_acesso >= liberado - interval '1 day'),
  pc as (select greatest(0, extract(epoch from (primeira_conclusao - liberado)) / 86400.0) dias from b where primeira_conclusao is not null),
  cc as (select greatest(0, extract(epoch from (concluido_em - liberado)) / 86400.0) dias from b where concluido_em is not null),
  -- quem acessou na primeira semana conclui mais?
  sem as (select (primeiro_acesso is not null and primeiro_acesso <= liberado + interval '7 days') rapido,
                 (concluido_em is not null or (tot > 0 and atividades >= tot)) concluiu,
                 case when tot > 0 then least(1.0, atividades::numeric / tot) end prog
          from b where liberado <= now() - interval '30 days')
  select jsonb_build_object(
    'dias', d,
    'tem_dados', (select count(*) > 0 from moodle_uso),
    'lido_em', (select max(lido_em) from moodle_uso),
    'tipos', (select coalesce(jsonb_agg(jsonb_build_object('tipo', tipo, 'n', n) order by n desc), '[]') from (select tipo, count(*) n from base_all group by tipo) t),
    'inscricoes', (select count(*) from b),
    'nao_abertos', (select count(*) from base_all where liberado > now() and (p_tipo is null or tipo = p_tipo) and (p_curso is null or curso_id = p_curso)),
    'acessaram', (select count(*) from b where primeiro_acesso is not null or ultimo_acesso is not null),
    'nunca', (select count(*) from b where primeiro_acesso is null and ultimo_acesso is null and liberado <= now()),
    'primeiro_acesso', jsonb_build_object(
      'n', (select count(*) from pa),
      'media', (select round(avg(dias)::numeric, 1) from pa),
      'mediana', (select round((percentile_cont(0.5) within group (order by dias))::numeric, 1) from pa),
      'faixas', (select jsonb_build_array(
          count(*) filter (where dias < 1), count(*) filter (where dias >= 1 and dias < 3), count(*) filter (where dias >= 3 and dias < 7),
          count(*) filter (where dias >= 7 and dias < 15), count(*) filter (where dias >= 15 and dias < 30), count(*) filter (where dias >= 30)) from pa)),
    'primeira_atividade', jsonb_build_object(
      'n', (select count(*) from pc),
      'media', (select round(avg(dias)::numeric, 1) from pc),
      'mediana', (select round((percentile_cont(0.5) within group (order by dias))::numeric, 1) from pc)),
    'conclusao', jsonb_build_object(
      'n', (select count(*) from cc),
      'media', (select round(avg(dias)::numeric, 1) from cc),
      'mediana', (select round((percentile_cont(0.5) within group (order by dias))::numeric, 1) from cc),
      'taxa_base', (select count(*) from b where liberado <= now() - interval '30 days'),
      'concluiram', (select count(*) from b where liberado <= now() - interval '30 days' and (concluido_em is not null or (tot > 0 and atividades >= tot)))),
    'progresso', jsonb_build_object(
      'media', (select round(avg(least(1.0, atividades::numeric / tot)) * 100, 1) from b where tot > 0),
      'faixas', (select jsonb_build_array(
          count(*) filter (where atividades = 0), count(*) filter (where atividades > 0 and atividades::numeric / tot < 0.25),
          count(*) filter (where atividades::numeric / tot >= 0.25 and atividades::numeric / tot < 0.5),
          count(*) filter (where atividades::numeric / tot >= 0.5 and atividades::numeric / tot < 0.75),
          count(*) filter (where atividades::numeric / tot >= 0.75 and atividades < tot), count(*) filter (where atividades >= tot)) from b where tot > 0)),
    'parados', (select count(*) from b where concluido_em is null and not (tot > 0 and atividades >= tot) and (fim is null or fim > now()) and not suspensa
                   and coalesce(ultimo_acesso, primeiro_acesso) is not null and coalesce(ultimo_acesso, primeiro_acesso) < now() - interval '30 days'),
    'semana', jsonb_build_object(
      'rapido_n', (select count(*) from sem where rapido), 'rapido_conc', (select count(*) from sem where rapido and concluiu), 'rapido_prog', (select round(avg(prog) * 100, 1) from sem where rapido),
      'lento_n', (select count(*) from sem where not rapido), 'lento_conc', (select count(*) from sem where not rapido and concluiu), 'lento_prog', (select round(avg(prog) * 100, 1) from sem where not rapido)),
    'por_tipo', (select coalesce(jsonb_agg(x order by (x->>'n')::int desc), '[]') from (
        select jsonb_build_object('tipo', tipo, 'n', count(*),
          'mediana_acesso', round((percentile_cont(0.5) within group (order by greatest(0, extract(epoch from (primeiro_acesso - liberado)) / 86400.0)) filter (where primeiro_acesso >= liberado - interval '1 day'))::numeric, 1),
          'nunca', round(100.0 * count(*) filter (where primeiro_acesso is null and ultimo_acesso is null) / count(*), 1),
          'progresso', round(avg(least(1.0, atividades::numeric / nullif(tot, 0))) * 100, 1),
          'mediana_conclusao', round((percentile_cont(0.5) within group (order by extract(epoch from (concluido_em - liberado)) / 86400.0) filter (where concluido_em is not null))::numeric, 1)) x
        from base_all where liberado <= now() and (p_curso is null or curso_id = p_curso) group by tipo having count(*) >= 5) t),
    'cursos', (select coalesce(jsonb_agg(x order by (x->>'n')::int desc), '[]') from (
        select jsonb_build_object('id', curso_id, 'nome', nome, 'tipo', tipo, 'n', count(*), 'atividades', max(tot),
          'mediana_acesso', round((percentile_cont(0.5) within group (order by greatest(0, extract(epoch from (primeiro_acesso - liberado)) / 86400.0)) filter (where primeiro_acesso >= liberado - interval '1 day'))::numeric, 1),
          'nunca', count(*) filter (where primeiro_acesso is null and ultimo_acesso is null),
          'progresso', round(avg(least(1.0, atividades::numeric / nullif(tot, 0))) * 100, 1),
          'concluiram', count(*) filter (where concluido_em is not null or (tot > 0 and atividades >= tot)),
          'mediana_conclusao', round((percentile_cont(0.5) within group (order by extract(epoch from (concluido_em - liberado)) / 86400.0) filter (where concluido_em is not null))::numeric, 1)) x
        from b group by curso_id, nome, tipo having count(*) >= 3) t),
    'mov_dias', (select coalesce(jsonb_agg(jsonb_build_object('dia', dia, 'usuarios', usuarios, 'acoes', acoes) order by dia), '[]') from moodle_mov_dia where dia >= (now() - interval '90 days')::date),
    'mov_horas', (select coalesce(jsonb_agg(jsonb_build_object('dow', dow, 'hora', hora, 'acoes', acoes, 'usuarios', usuarios)), '[]') from (
        select extract(dow from dia)::int dow, hora, round(avg(acoes))::int acoes, round(avg(usuarios))::int usuarios
        from moodle_mov_hora where dia >= (now() - interval '60 days')::date group by 1, 2) h)
  ) into r;
  return r;
end $$;
revoke execute on function public.moodle_indicadores(int, text, int) from public, anon;
grant execute on function public.moodle_indicadores(int, text, int) to authenticated;
