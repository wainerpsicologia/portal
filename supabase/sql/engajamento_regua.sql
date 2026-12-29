-- Régua de engajamento (Educacional › Moodle › Engajamento dos alunos). Migrações aplicadas: eng_regua_tabelas, eng_regua_funcoes, eng_regua_modelos_blocos (22/12/2026).
-- Régua de engajamento (área Moodle do CORA Wainer). Piloto: Pós em TCC.
-- Configuração, regras, progresso de cada aluno (lido do Moodle pelo n8n), histórico diário e envios a revisar.

insert into email_tipos (id, nome, descricao, quando_sai, usa_mapeamento, ordem, ativo)
select 'engajamento', 'Engajamento', 'E-mails da régua de engajamento da área Moodle: progresso, aluno que sumiu e aulas ao vivo.',
       'Montados todo dia pelo fluxo de engajamento; saem depois que a pessoa do Moodle aprova em Moodle › Engajamento.', false, 4, true
where not exists (select 1 from email_tipos where nome = 'Engajamento');

create table if not exists eng_config (
  id int primary key default 1 check (id = 1),
  coortes int[] not null default '{}',
  cursos_progresso int[] not null default '{}',
  curso_encontros int,
  curso_cora text,
  nome_curso text,
  limite_semana int not null default 1,
  dias_expira int not null default 2,
  atualizado_em timestamptz default now(),
  atualizado_por text
);
insert into eng_config (id, coortes, cursos_progresso, curso_encontros, curso_cora, nome_curso)
values (1, '{32,87}', '{408,409,410,411,431,466}', 467, 'PTCC', 'Pós-Graduação em TCC') on conflict (id) do nothing;

create table if not exists eng_regras (
  id text primary key,
  nome text not null,
  descricao text,
  ativo boolean not null default true,
  id_modelo text,
  prioridade int not null default 9,
  params jsonb not null default '{}',
  atualizado_em timestamptz default now(),
  atualizado_por text
);

create table if not exists eng_progresso (
  usuario_id int primary key,
  nome text, email text, id_aluno text,
  coortes int[],
  percentual numeric, feitas int, total int,
  disciplinas_concluidas jsonb, qtd_disciplinas int, total_disciplinas int,
  modulo_atual text, proximas jsonb, link_continuar text,
  ultimo_acesso timestamptz,
  encontros jsonb,
  atualizado_em timestamptz default now()
);

create table if not exists eng_progresso_hist (
  usuario_id int not null,
  dia date not null,
  percentual numeric, feitas int, ultimo_acesso timestamptz,
  primary key (usuario_id, dia)
);

create table if not exists eng_envios (
  id bigserial primary key,
  regra text not null,
  chave text not null,
  usuario_id int not null,
  id_aluno text, nome text, email text,
  resumo text,
  campos jsonb not null default '{}',
  status text not null default 'a_revisar' check (status in ('a_revisar','aprovado','pulado','expirado')),
  motivo text,
  criado_em timestamptz not null default now(),
  revisado_por text, revisado_em timestamptz,
  fila_id bigint,
  unique (regra, usuario_id, chave)
);
create index if not exists eng_envios_status on eng_envios (status, criado_em);
create index if not exists eng_envios_usuario on eng_envios (usuario_id, criado_em);

alter table eng_config enable row level security;
alter table eng_regras enable row level security;
alter table eng_progresso enable row level security;
alter table eng_progresso_hist enable row level security;
alter table eng_envios enable row level security;
drop policy if exists eng_config_ler on eng_config;
create policy eng_config_ler on eng_config for select to authenticated using ((select portal_tem('educacional.moodle')));
drop policy if exists eng_regras_ler on eng_regras;
create policy eng_regras_ler on eng_regras for select to authenticated using ((select portal_tem('educacional.moodle')));
drop policy if exists eng_progresso_ler on eng_progresso;
create policy eng_progresso_ler on eng_progresso for select to authenticated using ((select portal_tem('educacional.moodle')));
drop policy if exists eng_hist_ler on eng_progresso_hist;
create policy eng_hist_ler on eng_progresso_hist for select to authenticated using ((select portal_tem('educacional.moodle')));
drop policy if exists eng_envios_ler on eng_envios;
create policy eng_envios_ler on eng_envios for select to authenticated using ((select portal_tem('educacional.moodle')));
revoke all on eng_config, eng_regras, eng_progresso, eng_progresso_hist, eng_envios from anon;
-- Funções da régua de engajamento

-- encontros ao vivo do curso do piloto no calendário educacional (data em texto DD/MM/AAAA)
create or replace function eng_aulas(p_de date, p_ate date)
returns table (dia date, titulo text, hora text, link text, gravacao text)
language sql stable security definer set search_path = public as $$
  select to_date(k."DataEvento", 'DD/MM/YYYY') dia,
         btrim(regexp_replace(coalesce(k."TituloEvento", 'Encontro ao vivo'), '\s+', ' ', 'g')) titulo,
         left(coalesce(nullif(k."HoraInicio", ''), ''), 5) hora,
         coalesce(nullif(btrim(k."LinkZoom"), ''), 'https://wainerpsicologiaead.com.br/course/view.php?id=' || cf.curso_encontros) link,
         coalesce(nullif(btrim(k."GravacaoMoodle"), ''), 'https://wainerpsicologiaead.com.br/course/view.php?id=' || cf.curso_encontros) gravacao
  from cora_calendario k cross join eng_config cf
  where k."IDCurso" = cf.curso_cora and k."DataEvento" ~ '^\d{2}/\d{2}/\d{4}$'
    and (k."TipoEvento" ilike '%live%' or k."TituloEvento" ilike '%encontro%' or k."TituloEvento" ilike '%ao vivo%')
    and coalesce(k."StatusEvento", '') !~* 'cancel'
    and to_date(k."DataEvento", 'DD/MM/YYYY') between p_de and p_ate
  order by 1, 3
$$;

-- campos comuns de um aluno para os e-mails
create or replace function eng_campos(g eng_progresso)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare cf eng_config; hoje date := (now() at time zone 'America/Sao_Paulo')::date; v_aulas jsonb;
begin
  select * into cf from eng_config where id = 1;
  select coalesce(jsonb_agg(jsonb_build_object('titulo', a.titulo, 'data', to_char(a.dia, 'DD/MM'), 'hora', a.hora, 'link', a.link) order by a.dia, a.hora), '[]')
    into v_aulas from (select * from eng_aulas(hoje, hoje + 60) limit 3) a;
  return jsonb_strip_nulls(jsonb_build_object(
    'nome', g.nome, 'primeiro_nome', initcap(split_part(btrim(coalesce(g.nome, '')), ' ', 1)), 'email', g.email,
    'curso', cf.nome_curso, 'percentual', round(coalesce(g.percentual, 0))::text, 'feitas', g.feitas, 'total', g.total,
    'qtd_disciplinas', g.qtd_disciplinas, 'total_disciplinas', g.total_disciplinas, 'modulo_atual', g.modulo_atual,
    'disciplinas_concluidas', coalesce(g.disciplinas_concluidas, '[]'), 'proximas', coalesce(g.proximas, '[]'),
    'proxima_atividade', g.proximas->0->>'nome', 'link_continuar', g.link_continuar, 'aulas', v_aulas,
    'dias_sem_acesso', case when g.ultimo_acesso is null then null else greatest(0, hoje - (g.ultimo_acesso at time zone 'America/Sao_Paulo')::date)::text end,
    'ultimo_acesso_data', to_char(g.ultimo_acesso at time zone 'America/Sao_Paulo', 'DD/MM/YYYY'),
    'data_hoje', to_char(hoje, 'DD/MM/YYYY')));
end $$;

-- monta a lista do dia (pedidos a revisar), respeitando prioridade e limite por semana
create or replace function eng_planejar()
returns jsonb language plpgsql security definer set search_path = public as $$
declare cf eng_config; hoje date := (now() at time zone 'America/Sao_Paulo')::date; r eng_regras; v jsonb := '{}'; n int; a record;
begin
  if coalesce(auth.jwt()->>'role', '') <> 'service_role' and not portal_tem('educacional.moodle_engajamento') then raise exception 'Sem permissão'; end if;
  select * into cf from eng_config where id = 1;
  update eng_envios set status = 'expirado', motivo = 'Não revisado a tempo'
   where status = 'a_revisar' and (criado_em < now() - make_interval(days => cf.dias_expira)
      or (regra = 'aula_vespera' and substring(chave from 6)::date < hoje + 1));

  create temp table _c (usuario_id int, regra text, chave text, prio int, resumo text, extra jsonb) on commit drop;

  select * into r from eng_regras where id = 'progresso' and ativo;
  if found then
    insert into _c select g.usuario_id, r.id, hoje::text, r.prioridade,
      round(coalesce(g.percentual, 0)) || '% concluído' || coalesce(' · próxima: ' || (g.proximas->0->>'nome'), ''), '{}'::jsonb
    from eng_progresso g
    where coalesce(g.percentual, 0) < 100
      and (coalesce((r.params->>'so_quem_acessou')::boolean, false) = false or g.ultimo_acesso is not null)
      and not exists (select 1 from eng_envios e where e.usuario_id = g.usuario_id and e.regra = r.id and e.status in ('a_revisar', 'aprovado')
                      and e.criado_em > now() - make_interval(days => coalesce((r.params->>'intervalo_dias')::int, 14)));
  end if;

  select * into r from eng_regras where id = 'sumiu' and ativo;
  if found then
    insert into _c select g.usuario_id, r.id, 'd' || d.dias || '-' || coalesce((g.ultimo_acesso at time zone 'America/Sao_Paulo')::date::text, 'nunca'), r.prioridade,
      case when g.ultimo_acesso is null then 'Ainda não entrou no curso' else 'Sem acessar há ' || (hoje - (g.ultimo_acesso at time zone 'America/Sao_Paulo')::date) || ' dias' end, '{}'::jsonb
    from eng_progresso g
    cross join lateral (select max(x::int) dias from jsonb_array_elements_text(coalesce(r.params->'dias', '[14,30]')) x
                        where g.ultimo_acesso < now() - make_interval(days => x::int)
                           or (g.ultimo_acesso is null and coalesce((r.params->>'incluir_nunca')::boolean, true))) d
    where d.dias is not null and coalesce(g.percentual, 0) < 100;
  end if;

  select * into r from eng_regras where id = 'aula_vespera' and ativo;
  if found then
    for a in select * from eng_aulas(hoje + 1, hoje + 1) limit 1 loop
      insert into _c select g.usuario_id, r.id, 'aula-' || a.dia, r.prioridade, 'Encontro amanhã, ' || to_char(a.dia, 'DD/MM') || coalesce(' às ' || nullif(a.hora, ''), ''),
        jsonb_build_object('aula_titulo', a.titulo, 'aula_data', to_char(a.dia, 'DD/MM/YYYY'), 'aula_hora', a.hora, 'link_aula', a.link)
      from eng_progresso g;
    end loop;
  end if;

  select * into r from eng_regras where id = 'aula_faltou' and ativo;
  if found then
    for a in select * from eng_aulas(hoje - coalesce((r.params->>'dias_depois')::int, 1), hoje - coalesce((r.params->>'dias_depois')::int, 1)) limit 1 loop
      insert into _c select g.usuario_id, r.id, 'faltou-' || a.dia, r.prioridade, 'Não entrou no encontro de ' || to_char(a.dia, 'DD/MM'),
        jsonb_build_object('aula_titulo', a.titulo, 'aula_data', to_char(a.dia, 'DD/MM/YYYY'), 'link_gravacao', coalesce(nullif(x->>'gravacao', ''), a.gravacao))
      from eng_progresso g cross join lateral jsonb_array_elements(coalesce(g.encontros, '[]')) x
      where x->>'data' = a.dia::text and (x->>'presente')::boolean is false;
    end loop;
  end if;

  with recentes as (
    select usuario_id, count(*) q from eng_envios where status in ('a_revisar', 'aprovado') and criado_em > now() - interval '7 days' group by 1
  ), esc as (
    select c.*, row_number() over (partition by c.usuario_id order by c.prio, c.regra) rn
    from _c c left join recentes q on q.usuario_id = c.usuario_id
    where coalesce(q.q, 0) < cf.limite_semana
      and not exists (select 1 from eng_envios e where e.regra = c.regra and e.usuario_id = c.usuario_id and e.chave = c.chave)
  ), ins as (
    insert into eng_envios (regra, chave, usuario_id, id_aluno, nome, email, resumo, campos)
    select e.regra, e.chave, g.usuario_id, g.id_aluno, g.nome, g.email, e.resumo, eng_campos(g) || e.extra
    from esc e join eng_progresso g on g.usuario_id = e.usuario_id where e.rn = 1
    on conflict (regra, usuario_id, chave) do nothing returning regra
  )
  select coalesce(jsonb_object_agg(regra, q), '{}') into v from (select regra, count(*) q from ins group by 1) z;
  select count(*) into n from _c;
  return jsonb_build_object('criados', v, 'candidatos', n);
end $$;

-- n8n: quem está no piloto (alunos das coortes, sem a equipe Wainer)
create or replace function eng_alvo()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('config', to_jsonb(cf), 'alunos', coalesce((
    select jsonb_agg(jsonb_build_object('id', u.id, 'nome', u.nome, 'email', u.email, 'coortes', z.coortes,
      'ultimo_acesso', (select max(i.ultimo_acesso) from moodle_inscricoes i where i.usuario_id = u.id and (i.curso_id = any(cf.cursos_progresso) or i.curso_id = cf.curso_encontros))))
    from (select m.usuario_id, array_agg(distinct m.coorte_id) coortes from moodle_coorte_membros m where m.coorte_id = any(cf.coortes) group by 1) z
    join moodle_usuarios u on u.id = z.usuario_id
    where not coalesce(u.suspenso, false) and coalesce(u.email, '') ~ '@' and lower(u.email) !~ '@wainerpsicologia\.com\.br$'
      and not exists (select 1 from moodle_inscricoes i where i.usuario_id = u.id and i.curso_id = any(cf.cursos_progresso)
                      and coalesce(i.papeis, '') <> '' and i.papeis !~* 'student')), '[]'))
  from eng_config cf where cf.id = 1
$$;

-- n8n: grava o progresso lido do Moodle, guarda a foto do dia e monta a lista
create or replace function eng_progresso_gravar(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date; n int;
begin
  insert into eng_progresso (usuario_id, nome, email, coortes, percentual, feitas, total, disciplinas_concluidas, qtd_disciplinas, total_disciplinas,
                             modulo_atual, proximas, link_continuar, ultimo_acesso, encontros, atualizado_em)
  select (x->>'usuario_id')::int, x->>'nome', lower(x->>'email'), array(select jsonb_array_elements_text(coalesce(x->'coortes', '[]'))::int),
         nullif(x->>'percentual', '')::numeric, nullif(x->>'feitas', '')::int, nullif(x->>'total', '')::int, x->'disciplinas_concluidas',
         nullif(x->>'qtd_disciplinas', '')::int, nullif(x->>'total_disciplinas', '')::int, x->>'modulo_atual', x->'proximas', x->>'link_continuar',
         nullif(x->>'ultimo_acesso', '')::timestamptz, x->'encontros', now()
  from jsonb_array_elements(coalesce(p->'alunos', '[]')) x
  on conflict (usuario_id) do update set nome = excluded.nome, email = excluded.email, coortes = excluded.coortes, percentual = excluded.percentual,
    feitas = excluded.feitas, total = excluded.total, disciplinas_concluidas = excluded.disciplinas_concluidas, qtd_disciplinas = excluded.qtd_disciplinas,
    total_disciplinas = excluded.total_disciplinas, modulo_atual = excluded.modulo_atual, proximas = excluded.proximas, link_continuar = excluded.link_continuar,
    ultimo_acesso = excluded.ultimo_acesso, encontros = excluded.encontros, atualizado_em = now();
  get diagnostics n = row_count;
  if (p->>'completo')::boolean is true then
    delete from eng_progresso where usuario_id not in (select (x->>'usuario_id')::int from jsonb_array_elements(coalesce(p->'alunos', '[]')) x);
  elsif jsonb_typeof(p->'todos') = 'array' and jsonb_array_length(p->'todos') > 0 then
    -- leitura em lotes: o último lote manda a lista completa do piloto
    delete from eng_progresso where usuario_id not in (select x::int from jsonb_array_elements_text(p->'todos') x);
  end if;
  update eng_progresso g set id_aluno = a."IDAluno"::text
    from alunos a where g.id_aluno is null and coalesce(a."Email", '') <> '' and lower(a."Email") like '%' || g.email || '%';
  insert into eng_progresso_hist (usuario_id, dia, percentual, feitas, ultimo_acesso)
  select usuario_id, hoje, percentual, feitas, ultimo_acesso from eng_progresso
  where atualizado_em >= now() - interval '10 minutes' or (p->>'planejar')::boolean is true
  on conflict (usuario_id, dia) do update set percentual = excluded.percentual, feitas = excluded.feitas, ultimo_acesso = excluded.ultimo_acesso;
  return jsonb_build_object('alunos', n, 'lista', case when coalesce((p->>'planejar')::boolean, true) then eng_planejar() else null end);
end $$;

-- tela: aprovar, pular, prévia, regras, configuração, painel e lista
create or replace function eng_aprovar(p_ids bigint[])
returns jsonb language plpgsql security definer set search_path = public as $$
declare e record; n int := 0; v_fila bigint;
begin
  if not portal_tem('educacional.moodle_engajamento') then raise exception 'Sem permissão para aprovar e-mails de engajamento'; end if;
  for e in select x.*, r.id_modelo, m.ativo modelo_ativo from eng_envios x join eng_regras r on r.id = x.regra left join modelos_email m on m.id_modelo = r.id_modelo
           where x.id = any(p_ids) and x.status = 'a_revisar' for update of x loop
    if e.id_modelo is null or e.modelo_ativo is distinct from true then raise exception 'O e-mail da regra "%" está sem modelo ou desativado. Ative o modelo antes de aprovar.', e.regra; end if;
    if coalesce(e.email, '') !~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' then
      update eng_envios set status = 'pulado', motivo = 'E-mail inválido', revisado_por = auth.jwt()->>'email', revisado_em = now() where id = e.id; continue;
    end if;
    insert into email_fila (origem, id_modelo, para, campos, id_aluno, pedido_por)
    values ('engajamento', e.id_modelo, e.email, e.campos, e.id_aluno, coalesce(auth.jwt()->>'email', 'portal')) returning id into v_fila;
    update eng_envios set status = 'aprovado', fila_id = v_fila, revisado_por = auth.jwt()->>'email', revisado_em = now() where id = e.id;
    n := n + 1;
  end loop;
  return jsonb_build_object('aprovados', n);
end $$;

create or replace function eng_pular(p_ids bigint[], p_motivo text default null)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not portal_tem('educacional.moodle_engajamento') then raise exception 'Sem permissão'; end if;
  update eng_envios set status = 'pulado', motivo = coalesce(nullif(btrim(p_motivo), ''), 'Pulado na revisão'), revisado_por = auth.jwt()->>'email', revisado_em = now()
   where id = any(p_ids) and status = 'a_revisar';
  get diagnostics n = row_count; return n;
end $$;

create or replace function eng_previa(p_id bigint)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare e eng_envios; v_mod text;
begin
  if not portal_tem('educacional.moodle') then raise exception 'Sem permissão'; end if;
  select * into e from eng_envios where id = p_id;
  select id_modelo into v_mod from eng_regras where id = e.regra;
  if v_mod is null then raise exception 'A regra está sem modelo de e-mail.'; end if;
  return email_modelo_conteudo(v_mod, e.campos) || jsonb_build_object('para', e.email);
end $$;

create or replace function eng_regra_salvar(p jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not portal_tem('educacional.moodle_engajamento') then raise exception 'Sem permissão'; end if;
  if p ? 'id_modelo' and nullif(p->>'id_modelo', '') is not null and not exists (select 1 from modelos_email where id_modelo = p->>'id_modelo' and finalidade = 'Engajamento') then
    raise exception 'Escolha um e-mail do tipo Engajamento.'; end if;
  update eng_regras set ativo = coalesce((p->>'ativo')::boolean, ativo), prioridade = coalesce((p->>'prioridade')::int, prioridade),
    params = case when jsonb_typeof(p->'params') = 'object' then p->'params' else params end,
    id_modelo = case when p ? 'id_modelo' then nullif(p->>'id_modelo', '') else id_modelo end,
    atualizado_em = now(), atualizado_por = auth.jwt()->>'email'
  where id = p->>'id';
  if not found then raise exception 'Regra não encontrada.'; end if;
end $$;

create or replace function eng_config_salvar(p jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not portal_tem('educacional.moodle_engajamento') then raise exception 'Sem permissão'; end if;
  if (p->>'limite_semana')::int not between 1 and 7 then raise exception 'O limite por semana vai de 1 a 7.'; end if;
  update eng_config set limite_semana = (p->>'limite_semana')::int, dias_expira = greatest(1, least(7, coalesce((p->>'dias_expira')::int, dias_expira))),
    atualizado_em = now(), atualizado_por = auth.jwt()->>'email' where id = 1;
end $$;

create or replace function eng_painel()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if not portal_tem('educacional.moodle') then raise exception 'Sem permissão'; end if;
  return jsonb_build_object(
    'pode', portal_tem('educacional.moodle_engajamento'),
    'config', (select to_jsonb(c) from eng_config c where id = 1),
    'coortes', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'nome', m.nome)), '[]') from moodle_coortes m, eng_config c where m.id = any(c.coortes)),
    'regras', (select coalesce(jsonb_agg(to_jsonb(r) || jsonb_build_object('modelo_nome', m.nome_modelo, 'modelo_ativo', m.ativo,
                 'a_revisar', (select count(*) from eng_envios e where e.regra = r.id and e.status = 'a_revisar'),
                 'enviados_30d', (select count(*) from eng_envios e join email_fila f on f.id = e.fila_id where e.regra = r.id and f.status = 'enviado' and f.feito_em > now() - interval '30 days'))
               order by r.prioridade), '[]') from eng_regras r left join modelos_email m on m.id_modelo = r.id_modelo),
    'modelos', (select coalesce(jsonb_agg(jsonb_build_object('id', id_modelo, 'nome', nome_modelo, 'ativo', ativo) order by nome_modelo), '[]') from modelos_email where finalidade = 'Engajamento'),
    'alunos', (select jsonb_build_object('total', count(*), 'ativos_7d', count(*) filter (where ultimo_acesso > now() - interval '7 days'),
                 'ativos_30d', count(*) filter (where ultimo_acesso > now() - interval '30 days'), 'nunca', count(*) filter (where ultimo_acesso is null),
                 'media', round(avg(percentual)), 'concluiram', count(*) filter (where percentual >= 100), 'lido_em', max(atualizado_em)) from eng_progresso),
    'resultado', (select jsonb_build_object('enviados', count(*), 'voltaram_3d', count(*) filter (where v.voltou)) from (
                    select exists (select 1 from eng_progresso_hist h where h.usuario_id = e.usuario_id and h.dia between f.feito_em::date and f.feito_em::date + 3
                                   and h.ultimo_acesso > f.feito_em) voltou
                    from eng_envios e join email_fila f on f.id = e.fila_id where f.status = 'enviado' and f.feito_em > now() - interval '60 days' and f.feito_em < now() - interval '3 days') v),
    'semanas', (select coalesce(jsonb_agg(jsonb_build_object('semana', s, 'ativos', a) order by s), '[]') from (
                  select date_trunc('week', dia)::date s, count(distinct usuario_id) filter (where ultimo_acesso > dia - 7) a
                  from eng_progresso_hist where dia > hoje - 84 group by 1) w));
end $$;

create or replace function eng_lista(p_status text default 'a_revisar', p_regra text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not portal_tem('educacional.moodle') then raise exception 'Sem permissão'; end if;
  return (select coalesce(jsonb_agg(z order by z.criado_em desc), '[]') from (
    select e.id, e.regra, e.usuario_id, e.id_aluno, e.nome, e.email, e.resumo, e.status, e.motivo, e.criado_em, e.revisado_por, e.revisado_em,
           f.status envio, f.feito_em enviado_em, f.erro, g.percentual, g.ultimo_acesso, g.modulo_atual
    from eng_envios e left join email_fila f on f.id = e.fila_id left join eng_progresso g on g.usuario_id = e.usuario_id
    where (p_status = 'todos' or (p_status = 'enviados' and e.status = 'aprovado') or e.status = p_status)
      and (p_regra is null or e.regra = p_regra)
    order by e.criado_em desc limit 800) z);
end $$;

revoke execute on function eng_alvo(), eng_progresso_gravar(jsonb) from anon, authenticated, public;
revoke execute on function eng_aulas(date, date), eng_campos(eng_progresso) from anon, authenticated, public;
revoke execute on function eng_planejar(), eng_aprovar(bigint[]), eng_pular(bigint[], text), eng_previa(bigint), eng_regra_salvar(jsonb),
  eng_config_salvar(jsonb), eng_painel(), eng_lista(text, text) from anon, public;
grant execute on function eng_planejar(), eng_aprovar(bigint[]), eng_pular(bigint[], text), eng_previa(bigint), eng_regra_salvar(jsonb),
  eng_config_salvar(jsonb), eng_painel(), eng_lista(text, text) to authenticated;
create or replace function eng_exemplo() returns jsonb language sql immutable as $$ select '{"percentual": "42", "feitas": "38", "total": "90", "qtd_disciplinas": "5", "total_disciplinas": "14", "modulo_atual": "Módulo 02", "curso": "Pós-Graduação em TCC", "disciplinas_concluidas": ["Módulo 01 · Disciplina 01 - História e Fundamentos da TCC", "Módulo 01 · Disciplina 02 - Conceitualização Cognitiva", "Módulo 02 · Disciplina 01 - Reestruturação Cognitiva"], "proximas": [{"nome": "Videoaula 3 - Questionamento Socrático", "disciplina": "Módulo 02 · Disciplina 02 - Técnicas Cognitivas", "link": "https://wainerpsicologiaead.com.br/"}, {"nome": "Leitura complementar", "disciplina": "Módulo 02 · Disciplina 02 - Técnicas Cognitivas", "link": "https://wainerpsicologiaead.com.br/"}, {"nome": "Questionário da disciplina", "disciplina": "Módulo 02 · Disciplina 02 - Técnicas Cognitivas", "link": "https://wainerpsicologiaead.com.br/"}], "proxima_atividade": "Videoaula 3 - Questionamento Socrático", "link_continuar": "https://wainerpsicologiaead.com.br/", "aulas": [{"titulo": "TCC Sem Dúvidas | Encontro Online", "data": "14/01", "hora": "19:00", "link": "https://wainerpsicologiaead.com.br/course/view.php?id=467"}, {"titulo": "TCC Sem Dúvidas | Encontro Online", "data": "18/02", "hora": "19:00", "link": "https://wainerpsicologiaead.com.br/course/view.php?id=467"}], "dias_sem_acesso": "21", "ultimo_acesso_data": "01/12/2026", "aula_titulo": "TCC Sem Dúvidas | Encontro Online", "aula_data": "14/01/2027", "aula_hora": "19:00", "link_aula": "https://wainerpsicologiaead.com.br/course/view.php?id=467", "link_gravacao": "https://wainerpsicologiaead.com.br/course/view.php?id=467"}'::jsonb $$;

create or replace function email_link_campos(t text, c jsonb) returns text language plpgsql immutable set search_path = public as $$
declare k text; v text; h text := coalesce(t, '');
begin
  for k, v in select key, value from jsonb_each_text(coalesce(c, '{}')) loop
    if coalesce(v, '') <> '' and jsonb_typeof(c->k) in ('string', 'number') then h := replace(h, '{{' || k || '}}', v); end if;
  end loop;
  return h;
end $$;

CREATE OR REPLACE FUNCTION public.email_layout_html(l jsonb, c jsonb)
 RETURNS text
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
declare
  V constant text := '#073f3e'; V2 constant text := '#21776a'; MUT constant text := '#5f7471'; LN constant text := '#e6e0d4'; SOFT constant text := '#eef6e6';
  cab jsonb := coalesce(l->'cab', '{}'::jsonb); b jsonb; i jsonb; h text := ''; t text; n int; w int;
  rot text; tit text; sub text; pre text; pct int; x jsonb; k int;
  fx text := '<table role="presentation" width="100%" cellspacing="0" cellpadding="0"';
  fbotao text;
begin
  for b in select value from jsonb_array_elements(coalesce(l->'blocos', '[]'::jsonb)) loop
    t := b->>'tipo';
    if b ? 'link' and b->>'link' like '%{{%' then b := jsonb_set(b, '{link}', to_jsonb(email_link_campos(b->>'link', c))); end if;
    if t = 'texto' then
      h := h || '<tr><td class="pad" style="padding:10px 32px;color:' || V || ';font-size:15px;line-height:1.6">' || email_rico(b->>'html') || '</td></tr>';
    elsif t = 'secao' then
      h := h || '<tr><td class="pad" style="padding:22px 32px 4px;color:' || V || ';font-size:12px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase">' || email_esc(b->>'titulo') || '</td></tr>';
    elsif t = 'acesso' then
      h := h || '<tr><td class="pad" style="padding:12px 32px">' || fx || ' style="background:' || SOFT || ';border-radius:16px"><tr><td style="padding:22px 24px;color:' || V || ';font-size:15px;line-height:1.6">'
        || case when coalesce(b->>'titulo', '') <> '' then '<div style="font-size:12px;font-weight:bold;letter-spacing:1.5px;color:' || V2 || ';margin-bottom:10px;text-transform:uppercase">' || email_esc(b->>'titulo') || '</div>' else '' end
        || case when coalesce(b->>'usuario', '') <> '' or coalesce(b->>'senha', '') <> '' then
             '<table role="presentation" cellspacing="0" cellpadding="0" style="font-size:15px;color:' || V || '">'
             || case when coalesce(b->>'usuario', '') <> '' then '<tr><td style="padding:3px 18px 3px 0;color:' || MUT || '">Usuário</td><td style="padding:3px 0"><b>' || email_esc(b->>'usuario') || '</b></td></tr>' else '' end
             || case when coalesce(b->>'senha', '') <> '' then '<tr><td style="padding:3px 18px 3px 0;color:' || MUT || '">Senha</td><td style="padding:3px 0"><span style="font-family:Consolas,Menlo,monospace;background:#ffffff;border:1px solid ' || LN || ';border-radius:6px;padding:2px 10px;letter-spacing:1px"><b>' || email_esc(b->>'senha') || '</b></span></td></tr>' else '' end
             || '</table>' else '' end
        || case when coalesce(b->>'link', '') ~* '^(https?://|mailto:)' then '<div style="margin:18px 0 8px"><a href="' || email_esc(b->>'link') || '" style="display:inline-block;background:' || V2 || ';color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:14px 26px;border-radius:12px">' || email_esc(coalesce(nullif(b->>'botao', ''), 'Entrar no Portal EAD →')) || '</a></div>' else '' end
        || case when coalesce(b->>'obs', '') <> '' then '<div style="font-size:13px;color:' || MUT || ';line-height:1.55">' || email_rico(b->>'obs', MUT) || '</div>' else '' end
        || '</td></tr></table></td></tr>';
    elsif t = 'codigo' then
      h := h || '<tr><td class="pad" style="padding:12px 32px">' || fx || ' style="background:' || SOFT || ';border-radius:16px"><tr><td style="padding:22px 24px;color:' || V || ';font-size:15px;line-height:1.6">'
        || case when coalesce(b->>'titulo', '') <> '' then '<div style="font-size:12px;font-weight:bold;letter-spacing:1.5px;color:' || V2 || ';margin-bottom:10px;text-transform:uppercase">' || email_esc(b->>'titulo') || '</div>' else '' end
        || '<div style="font-family:Consolas,Menlo,monospace;font-size:24px;font-weight:bold;letter-spacing:2px;background:#ffffff;border:1px solid ' || LN || ';border-radius:10px;padding:10px 16px;display:inline-block">' || email_esc(b->>'valor') || '</div>'
        || case when coalesce(b->>'obs', '') <> '' then '<div style="font-size:13px;color:' || MUT || ';line-height:1.55;margin-top:12px">' || email_rico(b->>'obs', MUT) || '</div>' else '' end
        || '</td></tr></table></td></tr>';
    elsif t = 'item' then
      fbotao := case when coalesce(b->>'link', '') ~* '^(https?://|mailto:)' then '<div style="margin-top:12px"><a href="' || email_esc(b->>'link') || '" style="display:inline-block;border:2px solid ' || V2 || ';color:' || V2 || ';text-decoration:none;font-weight:bold;font-size:14px;padding:9px 18px;border-radius:10px">' || email_esc(coalesce(nullif(b->>'botao', ''), 'Abrir')) || '</a></div>' else '' end;
      h := h || '<tr><td class="pad" style="padding:6px 32px">' || fx || ' style="border:1px solid ' || LN || ';border-radius:14px;background:#ffffff"><tr>'
        || case when coalesce(b->>'icone', '') <> '' then '<td width="52" valign="top" style="padding:18px 0 18px 18px;font-size:24px;line-height:1">' || email_esc(b->>'icone') || '</td>' else '' end
        || '<td style="padding:16px 20px 16px ' || case when coalesce(b->>'icone', '') <> '' then '12' else '20' end || 'px;color:' || V || ';font-size:15px;line-height:1.55">'
        || case when coalesce(b->>'titulo', '') <> '' then '<div style="font-weight:bold;font-size:16px;margin:0 0 4px">' || email_esc(b->>'titulo') || '</div>' else '' end
        || email_rico(b->>'html') || fbotao || '</td></tr></table></td></tr>';
    elsif t = 'destaque' then
      h := h || '<tr><td class="pad" style="padding:8px 32px">' || fx || ' style="background:' || SOFT || ';border-radius:14px"><tr>'
        || case when coalesce(b->>'icone', '') <> '' then '<td width="44" valign="top" style="padding:16px 0 16px 18px;font-size:20px;line-height:1.2">' || email_esc(b->>'icone') || '</td>' else '' end
        || '<td style="padding:16px 20px 16px ' || case when coalesce(b->>'icone', '') <> '' then '10' else '20' end || 'px;color:' || V || ';font-size:15px;line-height:1.55">' || email_rico(b->>'html') || '</td></tr></table></td></tr>';
    elsif t = 'botao' then
      if coalesce(b->>'link', '') ~* '^(https?://|mailto:)' then
        h := h || '<tr><td class="pad" style="padding:12px 32px"><a href="' || email_esc(b->>'link') || '" style="display:inline-block;text-decoration:none;font-weight:bold;font-size:16px;border-radius:12px;'
          || case when b->>'estilo' = 'contorno' then 'border:2px solid ' || V2 || ';color:' || V2 || ';padding:12px 24px' else 'background:' || V2 || ';color:#ffffff;padding:14px 26px' end
          || '">' || email_esc(coalesce(nullif(b->>'texto', ''), 'Abrir')) || '</a></td></tr>';
      end if;
    elsif t = 'contatos' then
      n := greatest(jsonb_array_length(coalesce(b->'itens', '[]'::jsonb)), 1); w := 100 / n;
      h := h || '<tr><td class="pad" style="padding:8px 32px 10px">' || fx || '><tr>';
      for i in select value from jsonb_array_elements(coalesce(b->'itens', '[]'::jsonb)) loop
        h := h || '<td class="col" width="' || w || '%" valign="top" style="padding:0 6px 0 0">' || fx || ' style="border:1px solid ' || LN || ';border-radius:14px;background:#ffffff"><tr><td style="padding:16px 18px;color:' || V || ';font-size:14px;line-height:1.55"><b>'
          || email_esc(i->>'titulo') || '</b><br><span style="color:' || MUT || '">' || replace(email_esc(i->>'texto'), E'\n', '<br>') || '</span></td></tr></table></td>';
      end loop;
      h := h || '</tr></table></td></tr>';
    elsif t = 'progresso' then
      if coalesce(c->>'percentual', '') ~ '^\d+([.,]\d+)?$' then
        pct := least(100, greatest(0, round(replace(c->>'percentual', ',', '.')::numeric)));
        h := h || '<tr><td class="pad" style="padding:12px 32px">' || fx || ' style="background:' || SOFT || ';border-radius:16px"><tr><td style="padding:22px 24px;color:' || V || ';font-size:15px;line-height:1.55">'
          || '<div style="font-size:12px;font-weight:bold;letter-spacing:1.5px;color:' || V2 || ';margin-bottom:6px;text-transform:uppercase">' || email_esc(coalesce(nullif(b->>'titulo', ''), 'Seu progresso')) || '</div>'
          || '<div style="font-family:Georgia,''Times New Roman'',serif;font-size:36px;line-height:1.1;font-weight:bold">' || pct || '%<span style="font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:normal;color:' || MUT || '"> do curso concluído</span></div>'
          || '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:12px 0 10px;border-radius:6px;overflow:hidden"><tr>'
          || case when pct > 0 then '<td width="' || pct || '%" style="background:' || V2 || ';height:10px;line-height:10px;font-size:0">&nbsp;</td>' else '' end
          || case when pct < 100 then '<td style="background:#d6e6cc;height:10px;line-height:10px;font-size:0">&nbsp;</td>' else '' end || '</tr></table>'
          || case when coalesce(c->>'total_disciplinas', '') <> '' then '<div style="color:' || MUT || ';font-size:14px">' || email_esc(coalesce(c->>'qtd_disciplinas', '0')) || ' de ' || email_esc(c->>'total_disciplinas') || ' disciplinas concluídas'
               || case when coalesce(c->>'modulo_atual', '') <> '' then ' · agora em <b style="color:' || V || '">' || email_esc(c->>'modulo_atual') || '</b>' else '' end || '</div>' else '' end
          || case when jsonb_typeof(c->'disciplinas_concluidas') = 'array' and jsonb_array_length(c->'disciplinas_concluidas') > 0 then
               '<div style="margin-top:12px;font-size:14px">' || (select string_agg('<div style="padding:2px 0">✓ ' || email_esc(z.v) || '</div>', '' order by z.o desc)
                 from (select value #>> '{}' v, ordinality o from jsonb_array_elements(c->'disciplinas_concluidas') with ordinality order by ordinality desc limit coalesce(nullif(b->>'max', '')::int, 4)) z) || '</div>' else '' end
          || case when coalesce(b->>'html', '') <> '' then '<div style="margin-top:12px">' || email_rico(b->>'html') || '</div>' else '' end
          || '</td></tr></table></td></tr>';
      end if;
    elsif t = 'proximas' then
      if (jsonb_typeof(c->'proximas') = 'array' and jsonb_array_length(c->'proximas') > 0) or coalesce(c->>'link_continuar', '') ~* '^https?://' then
        h := h || '<tr><td class="pad" style="padding:10px 32px 4px;color:' || V || ';font-size:12px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase">' || email_esc(coalesce(nullif(b->>'titulo', ''), 'Seus próximos passos')) || '</td></tr>';
        k := 0;
        for x in select value from jsonb_array_elements(case when jsonb_typeof(c->'proximas') = 'array' then c->'proximas' else '[]'::jsonb end) limit coalesce(nullif(b->>'max', '')::int, 3) loop
          k := k + 1;
          h := h || '<tr><td class="pad" style="padding:5px 32px">' || fx || ' style="border:1px solid ' || LN || ';border-radius:14px;background:#ffffff"><tr>'
            || '<td width="44" valign="top" style="padding:16px 0 16px 18px"><div style="width:28px;height:28px;line-height:28px;border-radius:14px;background:' || SOFT || ';color:' || V2 || ';font-weight:bold;text-align:center;font-size:14px">' || k || '</div></td>'
            || '<td style="padding:14px 18px 14px 10px;color:' || V || ';font-size:15px;line-height:1.45">'
            || case when coalesce(x->>'link', '') ~* '^https?://' then '<a href="' || email_esc(x->>'link') || '" style="color:' || V || ';font-weight:bold;text-decoration:none">' || email_esc(x->>'nome') || '</a>' else '<b>' || email_esc(x->>'nome') || '</b>' end
            || case when coalesce(x->>'disciplina', '') <> '' then '<div style="color:' || MUT || ';font-size:13px">' || email_esc(x->>'disciplina') || '</div>' else '' end
            || '</td></tr></table></td></tr>';
        end loop;
        if coalesce(c->>'link_continuar', '') ~* '^https?://' then
          h := h || '<tr><td class="pad" style="padding:12px 32px"><a href="' || email_esc(c->>'link_continuar') || '" style="display:inline-block;background:' || V2 || ';color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:14px 26px;border-radius:12px">'
            || email_esc(coalesce(nullif(b->>'botao', ''), 'Continuar meus estudos →')) || '</a></td></tr>';
        end if;
      end if;
    elsif t = 'aulas' then
      if jsonb_typeof(c->'aulas') = 'array' and jsonb_array_length(c->'aulas') > 0 then
        h := h || '<tr><td class="pad" style="padding:10px 32px 4px;color:' || V || ';font-size:12px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase">' || email_esc(coalesce(nullif(b->>'titulo', ''), 'Próximos encontros ao vivo')) || '</td></tr>';
        for x in select value from jsonb_array_elements(c->'aulas') limit coalesce(nullif(b->>'max', '')::int, 3) loop
          h := h || '<tr><td class="pad" style="padding:5px 32px">' || fx || ' style="border:1px solid ' || LN || ';border-radius:14px;background:#ffffff"><tr>'
            || '<td width="78" valign="top" style="padding:14px 0 14px 18px;color:' || V2 || ';font-weight:bold;font-size:15px;line-height:1.3">' || email_esc(x->>'data') || '<div style="font-weight:normal;color:' || MUT || ';font-size:13px">' || email_esc(coalesce(x->>'hora', '')) || '</div></td>'
            || '<td style="padding:14px 18px 14px 10px;color:' || V || ';font-size:15px;line-height:1.45"><b>' || email_esc(x->>'titulo') || '</b>'
            || case when coalesce(x->>'link', '') ~* '^https?://' then '<div style="margin-top:6px"><a href="' || email_esc(x->>'link') || '" style="color:' || V2 || ';font-weight:bold;font-size:14px">Acessar o encontro →</a></div>' else '' end
            || '</td></tr></table></td></tr>';
        end loop;
        if coalesce(b->>'html', '') <> '' then h := h || '<tr><td class="pad" style="padding:6px 32px;color:' || V || ';font-size:14px;line-height:1.55">' || email_rico(b->>'html') || '</td></tr>'; end if;
      end if;
    elsif t = 'despedida' then
      h := h || '<tr><td class="pad" style="padding:18px 32px 8px;color:' || V || ';font-size:15px;line-height:1.6">' || email_rico(b->>'html') || '</td></tr>';
    end if;
  end loop;

  rot := btrim(email_tira_campos(email_render(email_esc(cab->>'rotulo'), c)));
  tit := btrim(email_tira_campos(email_render(email_esc(cab->>'titulo'), c)));
  sub := btrim(email_tira_campos(email_render(email_esc(cab->>'sub'), c)), ' ·');
  pre := btrim(email_tira_campos(email_render(email_esc(cab->>'preheader'), c)));

  h := '<style>@media (max-width:520px){.col{display:block!important;width:100%!important;padding:0 0 10px!important}.pad{padding-left:20px!important;padding-right:20px!important}}</style>'
    || case when pre <> '' then '<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">' || pre || '</div>' else '' end
    || fx || ' style="background:#f3efe6;font-family:Arial,Helvetica,sans-serif"><tr><td align="center" style="padding:28px 12px">'
    || fx || ' style="max-width:600px;width:100%;background:#fffdf8;border-radius:18px;overflow:hidden;border:1px solid ' || LN || '">'
    || '<tr><td class="pad" style="background:' || V || ';background:linear-gradient(135deg,' || V || ',' || V2 || ');padding:26px 32px 30px">'
    || '<img src="https://cora.wainerpsicologia.com.br/email/logo-wainer.png" width="200" height="43" alt="Wainer Psicologia" style="display:block;border:0;outline:none;width:200px;height:43px">'
    || case when rot <> '' then '<div style="color:#b8e68f;font-size:12px;font-weight:bold;letter-spacing:2px;margin:22px 0 6px;text-transform:uppercase">' || rot || '</div>' else '' end
    || case when tit <> '' then '<div style="color:#ffffff;font-family:Georgia,''Times New Roman'',serif;font-size:28px;line-height:1.25;' || case when rot = '' then 'margin-top:22px' else '' end || '">' || tit || '</div>' else '' end
    || case when sub <> '' then '<div style="color:#d7eee6;font-size:15px;line-height:1.5;margin-top:8px">' || sub || '</div>' else '' end
    || '</td></tr><tr><td style="height:16px;line-height:16px;font-size:0">&nbsp;</td></tr>'
    || h
    || '<tr><td style="height:18px;line-height:18px;font-size:0">&nbsp;</td></tr>'
    || '<tr><td class="pad" style="padding:18px 32px;border-top:1px solid #eee4d4;color:#6b7f7c;font-size:12px;line-height:1.6">'
    || '<b>Wainer Psicologia</b> · <a href="https://wainerpsicologia.com.br/" style="color:' || V2 || '">wainerpsicologia.com.br</a><br>Equipe Educacional. Dúvidas? É só responder este e-mail.</td></tr>'
    || '</table></td></tr></table>';
  return email_tira_campos(email_render(h, c));
end $function$;


CREATE OR REPLACE FUNCTION public.email_modelo_salvar(p jsonb)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id text := nullif(p->>'id', ''); v_quem text := coalesce(auth.jwt()->>'email', 'portal'); v_antes modelos_email; v_html text;
  v_layout jsonb := case when jsonb_typeof(p->'layout') = 'object' then p->'layout' else null end; v_txt text;
begin
  if not (portal_tem('educacional.emails_editar')
          or (portal_tem('educacional.moodle_engajamento') and p->>'tipo' = 'Engajamento'
              and (v_id is null or exists (select 1 from modelos_email where id_modelo = v_id and finalidade = 'Engajamento')))) then
    raise exception 'Sem permissão para editar e-mails'; end if;
  if coalesce(btrim(p->>'nome'), '') = '' then raise exception 'Dê um nome ao e-mail.'; end if;
  if coalesce(btrim(p->>'assunto'), '') = '' then raise exception 'Preencha o assunto.'; end if;
  if not exists (select 1 from email_tipos where nome = p->>'tipo') then raise exception 'Escolha o tipo de e-mail.'; end if;
  v_html := p->>'corpo_html';
  v_txt := coalesce(v_html, '') || ' ' || coalesce(v_layout::text, '');
  if v_txt ~* '<\s*(script|iframe|object|embed|form|style|img)' or v_txt ~* '\son\w+\s*=' or v_txt ~* 'javascript:' then raise exception 'O texto tem código não permitido.'; end if;
  if v_layout is not null and jsonb_typeof(v_layout->'blocos') is distinct from 'array' then raise exception 'Layout inválido.'; end if;
  if v_id is null then
    select 'MOD' || lpad((coalesce(max(substring(id_modelo from '^MOD(\d+)$')::int), 0) + 1)::text, 3, '0') into v_id from modelos_email;
    insert into modelos_email (id_modelo, nome_modelo, finalidade, assunto, corpo_html, layout, remetente, nome_remetente, ativo, observacoes, atualizado_por, criado_em, atualizado_em)
    values (v_id, btrim(p->>'nome'), p->>'tipo', btrim(p->>'assunto'), v_html, v_layout, 'educacional@wainerpsicologia.com.br',
            coalesce(nullif(btrim(p->>'nome_remetente'), ''), 'Educacional Wainer Psicologia'), coalesce((p->>'ativo')::boolean, true), nullif(p->>'observacoes', ''), v_quem, now(), now());
  else
    select * into v_antes from modelos_email where id_modelo = v_id for update;
    if v_antes.id_modelo is null then raise exception 'Modelo % não encontrado', v_id; end if;
    if v_antes.corpo_html is distinct from v_html or v_antes.assunto is distinct from btrim(p->>'assunto') or v_antes.layout is distinct from v_layout then
      insert into modelos_email_versoes (id_modelo, assunto, corpo_html, layout, salvo_por) values (v_id, v_antes.assunto, v_antes.corpo_html, v_antes.layout, coalesce(v_antes.atualizado_por, 'antes do Cora Wainer'));
    end if;
    update modelos_email set nome_modelo = btrim(p->>'nome'), finalidade = p->>'tipo', assunto = btrim(p->>'assunto'), corpo_html = v_html, layout = v_layout,
           nome_remetente = coalesce(nullif(btrim(p->>'nome_remetente'), ''), 'Educacional Wainer Psicologia'),
           ativo = coalesce((p->>'ativo')::boolean, ativo), observacoes = nullif(p->>'observacoes', ''), atualizado_por = v_quem, atualizado_em = now()
    where id_modelo = v_id;
  end if;
  return v_id;
end $function$;

CREATE OR REPLACE FUNCTION public.email_edu_previa(p_id_modelo text, p_assunto text, p_corpo text, p_layout jsonb, p_campos jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c jsonb; v_cur text; v_nome text;
begin
  if not portal_tem('educacional.emails') then raise exception 'Sem permissão'; end if;
  select z.c into v_cur from (
    select unnest(email_ids_curso(i.dados->>'IDCurso')) c from cora_integracoes i where i.ativo and i.dados->>'IDModeloEmailLiberacao' = p_id_modelo
    union all select v.id_curso from modelos_email_vinculos v where v.id_modelo = p_id_modelo) z
  join cursos cu on cu."IDCurso" = z.c
  order by (cu."CategoriaCurso" in ('Pós-Graduação', 'Especialização') or cu."IDCurso" in ('FTEON', 'FTEPRES')) desc, z.c limit 1;
  select "NomeCurso" into v_nome from cursos where "IDCurso" = v_cur;
  c := coalesce(p_campos, jsonb_build_object('nome', 'Maria da Silva', 'primeiro_nome', 'Maria', 'email', 'maria@exemplo.com',
         'curso', coalesce(v_nome, 'Curso de exemplo'), 'curso_maiusculo', upper(coalesce(v_nome, 'Curso de exemplo')), 'id_curso', v_cur,
         'turma', '12ª Turma', 'codigo_laboratorio', 'ABC-1234', 'data_hoje', to_char(now() at time zone 'America/Sao_Paulo', 'DD/MM/YYYY')));
  c := eng_exemplo() || c;
  c := email_campos_mais(c);
  return jsonb_build_object('assunto', btrim(email_tira_campos(email_render(p_assunto, c))),
    'html', case when p_layout is not null then email_layout_html(p_layout, c) else email_html_final(email_tira_campos(email_render(p_corpo, c))) end);
end $function$;

insert into modelos_email (id_modelo, nome_modelo, finalidade, assunto, corpo_html, layout, remetente, nome_remetente, ativo, observacoes, atualizado_por, criado_em, atualizado_em) values ('ENG01', 'Engajamento · Resumo de progresso', 'Engajamento', '{{primeiro_nome}}, veja como está sua jornada na Pós', '<p>(e-mail com design em blocos)</p>', '{"cab": {"rotulo": "Minha Jornada Wainer", "titulo": "Olá, {{primeiro_nome}}!", "sub": "{{curso}}", "preheader": "Você já concluiu {{percentual}}% do curso. Veja o próximo passo."}, "blocos": [{"tipo": "texto", "html": "<p>Passamos para mostrar como está a sua caminhada na {{curso}}. Cada aula concluída é um passo a mais na sua formação, e queremos acompanhar você de perto.</p>"}, {"tipo": "progresso", "titulo": "Seu progresso"}, {"tipo": "proximas", "titulo": "Por onde continuar", "botao": "Continuar meus estudos →"}, {"tipo": "aulas", "titulo": "Próximos encontros ao vivo", "html": "<p>Os encontros são o momento de tirar dúvidas com os professores. Se não puder ir, a gravação fica no Moodle.</p>"}, {"tipo": "despedida", "html": "<p>Bons estudos e conte com a gente,</p><p><b>Equipe Educacional Wainer</b></p>"}]}'::jsonb, 'educacional@wainerpsicologia.com.br', 'Educacional Wainer Psicologia', true, 'Régua de engajamento da área Moodle (piloto Pós em TCC).', 'Claude', now(), now()) on conflict (id_modelo) do nothing;
insert into modelos_email (id_modelo, nome_modelo, finalidade, assunto, corpo_html, layout, remetente, nome_remetente, ativo, observacoes, atualizado_por, criado_em, atualizado_em) values ('ENG02', 'Engajamento · Sentimos sua falta', 'Engajamento', '{{primeiro_nome}}, sentimos sua falta na Pós', '<p>(e-mail com design em blocos)</p>', '{"cab": {"rotulo": "Minha Jornada Wainer", "titulo": "Que tal retomar hoje, {{primeiro_nome}}?", "sub": "{{curso}}", "preheader": "Separamos o próximo passo para facilitar a sua volta."}, "blocos": [{"tipo": "texto", "html": "<p>Faz um tempo que você não entra no curso. A rotina aperta, a gente sabe. Separamos o próximo passo para facilitar a volta: são poucos minutos para retomar o ritmo.</p>"}, {"tipo": "progresso", "titulo": "Onde você parou"}, {"tipo": "proximas", "titulo": "Seu próximo passo", "max": "1", "botao": "Retomar de onde parei →"}, {"tipo": "destaque", "icone": "💬", "html": "<p>Está com alguma dificuldade de acesso ou com o conteúdo? É só responder este e-mail que a equipe ajuda você.</p>"}, {"tipo": "despedida", "html": "<p>Bons estudos e conte com a gente,</p><p><b>Equipe Educacional Wainer</b></p>"}]}'::jsonb, 'educacional@wainerpsicologia.com.br', 'Educacional Wainer Psicologia', true, 'Régua de engajamento da área Moodle (piloto Pós em TCC).', 'Claude', now(), now()) on conflict (id_modelo) do nothing;
insert into modelos_email (id_modelo, nome_modelo, finalidade, assunto, corpo_html, layout, remetente, nome_remetente, ativo, observacoes, atualizado_por, criado_em, atualizado_em) values ('ENG03', 'Engajamento · Lembrete do encontro ao vivo', 'Engajamento', 'Amanhã tem encontro ao vivo: {{aula_titulo}}', '<p>(e-mail com design em blocos)</p>', '{"cab": {"rotulo": "Encontro ao vivo", "titulo": "Amanhã, às {{aula_hora}}", "sub": "{{aula_titulo}}", "preheader": "Amanhã, {{aula_data}}, tem encontro ao vivo da Pós."}, "blocos": [{"tipo": "texto", "html": "<p>Oi, {{primeiro_nome}}! Amanhã, {{aula_data}}, tem encontro ao vivo da {{curso}}. É a sua chance de tirar dúvidas e trocar com os professores e colegas.</p>"}, {"tipo": "botao", "texto": "Acessar o encontro →", "link": "{{link_aula}}", "estilo": "cheio"}, {"tipo": "texto", "html": "<p>Para entrar, acesse pelo Moodle e clique em <b>Entrar</b> na atividade do Zoom. Se não puder participar, a gravação fica disponível depois.</p>"}, {"tipo": "despedida", "html": "<p>Bons estudos e conte com a gente,</p><p><b>Equipe Educacional Wainer</b></p>"}]}'::jsonb, 'educacional@wainerpsicologia.com.br', 'Educacional Wainer Psicologia', true, 'Régua de engajamento da área Moodle (piloto Pós em TCC).', 'Claude', now(), now()) on conflict (id_modelo) do nothing;
insert into modelos_email (id_modelo, nome_modelo, finalidade, assunto, corpo_html, layout, remetente, nome_remetente, ativo, observacoes, atualizado_por, criado_em, atualizado_em) values ('ENG04', 'Engajamento · Gravação do encontro', 'Engajamento', 'A gravação do encontro de {{aula_data}} já está no Moodle', '<p>(e-mail com design em blocos)</p>', '{"cab": {"rotulo": "Encontro ao vivo", "titulo": "Sentimos sua falta, {{primeiro_nome}}", "sub": "{{aula_titulo}}", "preheader": "A gravação do encontro já está disponível."}, "blocos": [{"tipo": "texto", "html": "<p>O encontro de {{aula_data}} foi gravado e já está disponível no Moodle. Vale assistir: as dúvidas trazidas pela turma costumam ajudar muito nos estudos.</p>"}, {"tipo": "botao", "texto": "Assistir à gravação →", "link": "{{link_gravacao}}", "estilo": "cheio"}, {"tipo": "proximas", "titulo": "E para seguir no curso", "max": "1"}, {"tipo": "aulas", "titulo": "Próximos encontros", "max": "2"}, {"tipo": "despedida", "html": "<p>Bons estudos e conte com a gente,</p><p><b>Equipe Educacional Wainer</b></p>"}]}'::jsonb, 'educacional@wainerpsicologia.com.br', 'Educacional Wainer Psicologia', true, 'Régua de engajamento da área Moodle (piloto Pós em TCC).', 'Claude', now(), now()) on conflict (id_modelo) do nothing;
insert into eng_regras (id, nome, descricao, prioridade, params, id_modelo) values ('progresso', 'Resumo de progresso', 'A cada 14 dias, o aluno recebe o que já fez, o % concluído, as próximas atividades e os próximos encontros.', 4, '{"intervalo_dias": 14, "so_quem_acessou": false}'::jsonb, 'ENG01') on conflict (id) do nothing;
insert into eng_regras (id, nome, descricao, prioridade, params, id_modelo) values ('sumiu', 'Sumiu do curso', 'Quem está sem acessar o curso há 14 ou 30 dias (ou nunca entrou) recebe um convite para voltar, com o próximo passo.', 3, '{"dias": [14, 30], "incluir_nunca": true}'::jsonb, 'ENG02') on conflict (id) do nothing;
insert into eng_regras (id, nome, descricao, prioridade, params, id_modelo) values ('aula_vespera', 'Lembrete do encontro ao vivo', 'Na véspera de cada encontro ao vivo do calendário educacional, todos os alunos recebem o lembrete.', 1, '{}'::jsonb, 'ENG03') on conflict (id) do nothing;
insert into eng_regras (id, nome, descricao, prioridade, params, id_modelo) values ('aula_faltou', 'Faltou ao encontro', 'No dia seguinte ao encontro, quem não clicou em Entrar no Zoom do Moodle recebe o link da gravação.', 2, '{"dias_depois": 1}'::jsonb, 'ENG04') on conflict (id) do nothing;

update portal_grupos set permissoes = array(select distinct unnest(permissoes || array['educacional.moodle_engajamento','educacional.emails']))
 where nome = 'Moodle · administração';
update portal_grupos set permissoes = array(select distinct unnest(permissoes || array['educacional.moodle_engajamento']))
 where nome in ('Educacional · equipe', 'Educacional · pedagógico e estúdio');

-- 22/12 23:50: eng_alvo passou a mandar, por aluno, os cursos do piloto em que está inscrito ('cursos') e se precisa reler ('ler').
-- A versão em vigor está no banco (pg_get_functiondef('eng_alvo()')); a leitura usa local_wainercohort_get_completions (plugin 1.2.0).

-- 29/12/2026: trava de envio. Com envio_pausado = true, eng_aprovar recusa aprovações (nada vai para email_fila).
alter table public.eng_config add column if not exists envio_pausado boolean not null default true;
-- eng_aprovar: no início, depois da checagem de permissão:
--   if (select envio_pausado from eng_config where id = 1) then raise exception 'O envio da régua de engajamento está pausado...'; end if;
-- eng_config_salvar: envio_pausado = coalesce((p->>'envio_pausado')::boolean, envio_pausado)
