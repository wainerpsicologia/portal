-- Avaliação de desempenho 180° (Departamento Pessoal + Minha área).
--
-- Regras (definidas pela Julia em 17/12/2026):
--   * A pessoa faz a autoavaliação e o líder (supervisor dela, o mesmo dos feedbacks: portal_supervisores_de)
--     avalia com as mesmas perguntas, escala de 1 a 4, justificativa obrigatória nas notas 1 e 4.
--   * Quem vê a avaliação de alguém: a própria pessoa, o supervisor dela, o Departamento Pessoal (tabela dp_membros)
--     e a Diretoria (setor "diretoria"). Mais ninguém: acesso total (*) e Configurações gerais NÃO abrem estes dados.
--   * A pessoa só vê a avaliação do líder, a nota final e o PDI depois que o DP libera a devolutiva.
--     O líder só vê a autoavaliação depois de enviar a dele (para não influenciar as notas). Potencial e 9-Box
--     ficam só com o líder, o DP e a Diretoria.
--   * As tabelas não têm política de leitura: tudo passa pelas funções abaixo, que conferem quem está pedindo.

-- ---------- quem é do Departamento Pessoal ----------
create table if not exists dp_membros (
  email text primary key,
  incluido_por text,
  incluido_em timestamptz not null default now()
);
alter table dp_membros enable row level security;
revoke all on dp_membros from anon, authenticated;
insert into dp_membros(email, incluido_por) values
  ('maria.dias@wainerpsicologia.com.br', 'implantação'),
  ('patrick.machado@wainerpsicologia.com.br', 'implantação'),
  ('leonardo.wainer@wainerpsicologia.com.br', 'implantação'),
  ('ricardowainer@wainerpsicologia.com.br', 'implantação')
on conflict (email) do nothing;

create or replace function av_diretor() returns boolean language sql stable security definer set search_path = public as $$
  select portal_ativo() and exists (select 1 from portal_usuarios where lower(email) = portal_meu_email() and setor = 'diretoria' and ativo is not false);
$$;
-- DP ou Diretoria: veem e administram todas as avaliações
create or replace function av_gestao() returns boolean language sql stable security definer set search_path = public as $$
  select portal_ativo() and portal_meu_email() <> '' and (exists (select 1 from dp_membros where email = portal_meu_email()) or av_diretor());
$$;

-- ---------- modelo das perguntas (cada ciclo guarda uma cópia) ----------
create or replace function av_modelo_padrao() returns jsonb language sql immutable as $$
  select '{
    "competencias": [
      {"id":"com","bloco":"A","nome":"Comunicação","pergunta":"Comunica ideias de forma clara, objetiva e adapta a linguagem ao público?"},
      {"id":"col","bloco":"A","nome":"Colaboração","pergunta":"Ajuda colegas de outras áreas e contribui para um ambiente de trabalho positivo?"},
      {"id":"pro","bloco":"A","nome":"Protagonismo","pergunta":"Antecipa problemas e propõe soluções sem esperar ser cobrado?"},
      {"id":"tec","bloco":"B","nome":"Qualidade técnica","pergunta":"Aplica os conhecimentos técnicos necessários para resolver os desafios da função?"},
      {"id":"pra","bloco":"B","nome":"Cumprimento de prazos","pergunta":"As entregas são feitas dentro do prazo e com baixo índice de retrabalho?"}
    ],
    "abertas": [
      {"id":"cont","nome":"Continue fazendo","pergunta":"Qual foi a principal entrega ou comportamento positivo neste ciclo?"},
      {"id":"come","nome":"Comece a fazer","pergunta":"O que precisa ser desenvolvido ou ajustado para o próximo nível?"},
      {"id":"pare","nome":"Pare de fazer","pergunta":"Existe algum hábito ou atitude que está atrapalhando os resultados?"}
    ]
  }'::jsonb;
$$;

-- ---------- tabelas ----------
create table if not exists av_ciclos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  inicio_auto date not null,
  fim_auto date not null,
  fim_gestor date not null,
  fim_calibracao date not null,
  fim_devolutiva date not null,
  situacao text not null default 'preparacao' check (situacao in ('preparacao','aberto','encerrado')),
  modelo jsonb not null default av_modelo_padrao(),
  criado_por text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create table if not exists av_participantes (
  ciclo_id uuid not null references av_ciclos(id) on delete cascade,
  pessoa text not null,
  nota_calibrada numeric(3,1) check (nota_calibrada between 1 and 4),
  potencial smallint check (potencial between 1 and 3),
  calibrado_por text, calibrado_em timestamptz,
  liberado_em timestamptz, liberado_por text,
  incluido_em timestamptz not null default now(),
  primary key (ciclo_id, pessoa)
);
create table if not exists av_respostas (
  ciclo_id uuid not null,
  pessoa text not null,
  tipo text not null check (tipo in ('auto','gestor')),
  notas jsonb not null default '{}',
  justificativas jsonb not null default '{}',
  abertas jsonb not null default '{}',
  potencial smallint check (potencial between 1 and 3),
  autor text,
  enviado_em timestamptz,
  atualizado_em timestamptz not null default now(),
  primary key (ciclo_id, pessoa, tipo),
  foreign key (ciclo_id, pessoa) references av_participantes(ciclo_id, pessoa) on delete cascade
);
create table if not exists av_pdi (
  id uuid primary key default gen_random_uuid(),
  ciclo_id uuid not null,
  pessoa text not null,
  acao text not null,
  como text,
  prazo date,
  responsavel text not null default 'Colaborador' check (responsavel in ('Colaborador','Líder','DP')),
  status text not null default 'A fazer' check (status in ('A fazer','Em andamento','Concluído')),
  criado_por text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  foreign key (ciclo_id, pessoa) references av_participantes(ciclo_id, pessoa) on delete cascade
);
create index if not exists av_pdi_pessoa on av_pdi(ciclo_id, pessoa);
create table if not exists av_log (
  id bigserial primary key,
  ciclo_id uuid,
  pessoa text,
  acao text not null,
  detalhe text,
  por text,
  em timestamptz not null default now()
);
alter table av_ciclos enable row level security;
alter table av_participantes enable row level security;
alter table av_respostas enable row level security;
alter table av_pdi enable row level security;
alter table av_log enable row level security;
-- sem políticas: ninguém lê ou grava direto, só pelas funções av_*
revoke all on av_ciclos, av_participantes, av_respostas, av_pdi, av_log from anon, authenticated;

create or replace function av_registrar(p_ciclo uuid, p_pessoa text, p_acao text, p_detalhe text default null) returns void language sql security definer set search_path = public as $$
  insert into av_log(ciclo_id, pessoa, acao, detalhe, por) values (p_ciclo, p_pessoa, p_acao, p_detalhe, nullif(portal_meu_email(), ''));
$$;

-- quem entra por padrão num ciclo novo: pessoas ativas com Minha área de feedbacks, menos a Diretoria e as contas de sistema
create or replace function av_candidatos_padrao() returns setof text language sql stable security definer set search_path = public as $$
  select lower(u.email) from portal_usuarios u
  where u.ativo is not false and fb_aplica(u.email) and coalesce(u.setor, '') <> 'diretoria'
    and lower(u.email) not like 'sistemas@%' and lower(u.email) not like 'mkt@%' and coalesce(u.nome, '') not ilike '%(conta)%';
$$;

-- ---------- montagem do que cada um vê ----------
-- modo: 'gestao' (DP e Diretoria), 'lider' (supervisor da pessoa) ou 'eu' (a própria pessoa)
create or replace function av_pessoa_json(p_ciclo uuid, p_pessoa text, p_modo text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  pa av_participantes; ra av_respostas; rg av_respostas; u portal_usuarios; lib boolean; j jsonb;
begin
  select * into pa from av_participantes where ciclo_id = p_ciclo and pessoa = p_pessoa;
  if pa.pessoa is null then return null; end if;
  select * into u from portal_usuarios where lower(email) = p_pessoa;
  select * into ra from av_respostas where ciclo_id = p_ciclo and pessoa = p_pessoa and tipo = 'auto';
  select * into rg from av_respostas where ciclo_id = p_ciclo and pessoa = p_pessoa and tipo = 'gestor';
  lib := pa.liberado_em is not null;
  j := jsonb_build_object(
    'email', p_pessoa, 'nome', coalesce(u.nome, p_pessoa), 'cargo', u.cargo, 'setor', u.setor, 'foto_url', u.foto_url,
    'lideres', coalesce((select jsonb_agg(jsonb_build_object('email', s, 'nome', coalesce(x.nome, s)) order by s)
                         from unnest(portal_supervisores_de(p_pessoa)) s left join portal_usuarios x on lower(x.email) = s), '[]'),
    'auto_enviado', ra.enviado_em is not null, 'gest_enviado', rg.enviado_em is not null,
    'auto_em', ra.enviado_em, 'gest_em', rg.enviado_em,
    'liberado_em', pa.liberado_em);
  -- autoavaliação
  if (p_modo = 'eu') or (p_modo = 'gestao' and ra.enviado_em is not null) or (p_modo = 'lider' and ra.enviado_em is not null and rg.enviado_em is not null) then
    if ra.pessoa is not null then
      j := j || jsonb_build_object('auto', jsonb_build_object('notas', ra.notas, 'just', ra.justificativas, 'abertas', ra.abertas, 'enviado_em', ra.enviado_em, 'atualizado_em', ra.atualizado_em));
    end if;
  end if;
  -- avaliação do líder
  if rg.pessoa is not null and ((p_modo = 'lider') or (p_modo = 'gestao' and rg.enviado_em is not null) or (p_modo = 'eu' and lib and rg.enviado_em is not null)) then
    j := j || jsonb_build_object('gest', jsonb_build_object('notas', rg.notas, 'just', rg.justificativas, 'abertas', rg.abertas,
      'potencial', case when p_modo = 'eu' then null else rg.potencial end, 'autor', rg.autor, 'autor_nome', (select nome from portal_usuarios where lower(email) = rg.autor),
      'enviado_em', rg.enviado_em, 'atualizado_em', rg.atualizado_em));
  end if;
  -- calibração, potencial e PDI
  if p_modo in ('gestao', 'lider') then
    j := j || jsonb_build_object('cal', pa.nota_calibrada, 'pot', coalesce(pa.potencial, rg.potencial), 'pot_calibrado', pa.potencial is not null);
  elsif lib then
    j := j || jsonb_build_object('cal', pa.nota_calibrada);
  end if;
  if p_modo in ('gestao', 'lider') or lib then
    j := j || jsonb_build_object('pdi', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'acao', d.acao, 'como', d.como, 'prazo', d.prazo, 'responsavel', d.responsavel, 'status', d.status) order by d.prazo nulls last, d.criado_em)
                                                 from av_pdi d where d.ciclo_id = p_ciclo and d.pessoa = p_pessoa), '[]'));
  end if;
  return j;
end $$;

create or replace function av_ciclo_json(c av_ciclos) returns jsonb language sql stable as $$
  select jsonb_build_object('id', c.id, 'nome', c.nome, 'inicio_auto', c.inicio_auto, 'fim_auto', c.fim_auto, 'fim_gestor', c.fim_gestor,
    'fim_calibracao', c.fim_calibracao, 'fim_devolutiva', c.fim_devolutiva, 'situacao', c.situacao, 'modelo', c.modelo);
$$;

-- ---------- telas ----------
-- Minha área › Minha avaliação
create or replace function av_minha() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('ciclo', av_ciclo_json(c), 'pessoa', av_pessoa_json(c.id, portal_meu_email(), 'eu')) order by c.inicio_auto desc), '[]')
  from av_ciclos c join av_participantes p on p.ciclo_id = c.id and p.pessoa = portal_meu_email()
  where portal_ativo() and c.situacao <> 'preparacao';
$$;

-- Minha área › Avaliar a equipe (o supervisor)
create or replace function av_equipe() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x.j order by x.ini desc), '[]') from (
    select c.inicio_auto ini, jsonb_build_object('ciclo', av_ciclo_json(c), 'pessoas',
      (select jsonb_agg(av_pessoa_json(c.id, p.pessoa, 'lider') order by p.pessoa) from av_participantes p
        where p.ciclo_id = c.id and p.pessoa <> portal_meu_email() and fb_sou_supervisor(p.pessoa))) j
    from av_ciclos c
    where portal_ativo() and c.situacao <> 'preparacao'
      and exists (select 1 from av_participantes p where p.ciclo_id = c.id and p.pessoa <> portal_meu_email() and fb_sou_supervisor(p.pessoa))
  ) x;
$$;

-- Departamento Pessoal › painel (DP e Diretoria)
create or replace function av_painel(p_ciclo uuid default null) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_id uuid; c av_ciclos;
begin
  if not av_gestao() then raise exception 'Só o Departamento Pessoal e a Diretoria abrem as avaliações.'; end if;
  v_id := coalesce(p_ciclo,
    (select id from av_ciclos where situacao = 'aberto' order by inicio_auto desc limit 1),
    (select id from av_ciclos order by inicio_auto desc limit 1));
  select * into c from av_ciclos where id = v_id;
  return jsonb_build_object(
    'eu', jsonb_build_object('email', portal_meu_email(), 'diretor', av_diretor()),
    'ciclos', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'nome', x.nome, 'situacao', x.situacao, 'inicio_auto', x.inicio_auto,
                         'participantes', (select count(*) from av_participantes p where p.ciclo_id = x.id)) order by x.inicio_auto desc) from av_ciclos x), '[]'),
    'ciclo', case when c.id is null then null else av_ciclo_json(c) end,
    'pessoas', case when c.id is null then '[]'::jsonb else coalesce((select jsonb_agg(av_pessoa_json(c.id, p.pessoa, 'gestao') order by p.pessoa) from av_participantes p where p.ciclo_id = c.id), '[]') end,
    'candidatos', coalesce((select jsonb_agg(jsonb_build_object('email', lower(u.email), 'nome', u.nome, 'setor', u.setor, 'cargo', u.cargo,
                         'padrao', lower(u.email) in (select av_candidatos_padrao())) order by u.nome)
                       from portal_usuarios u where u.ativo is not false and fb_aplica(u.email)
                         and (c.id is null or not exists (select 1 from av_participantes p where p.ciclo_id = c.id and p.pessoa = lower(u.email)))), '[]'),
    'modelo_padrao', av_modelo_padrao());
end $$;

-- ---------- respostas ----------
create or replace function av_salvar(p_ciclo uuid, p_pessoa text, p_tipo text, p_notas jsonb, p_just jsonb, p_abertas jsonb, p_potencial int, p_enviar boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  c av_ciclos; r av_respostas; v_eu text := portal_meu_email(); v_p text := lower(coalesce(p_pessoa, ''));
  n jsonb := '{}'; jj jsonb := '{}'; ab jsonb := '{}'; k jsonb; v int; t text; faltam int := 0; d text;
begin
  if not portal_ativo() then raise exception 'Acesso inativo.'; end if;
  select * into c from av_ciclos where id = p_ciclo;
  if c.id is null then raise exception 'Ciclo não encontrado.'; end if;
  if c.situacao <> 'aberto' then raise exception 'Este ciclo não está aberto para respostas.'; end if;
  if not exists (select 1 from av_participantes where ciclo_id = p_ciclo and pessoa = v_p) then raise exception 'Esta pessoa não participa deste ciclo.'; end if;
  if p_tipo = 'auto' then
    if v_p <> v_eu then raise exception 'Só a própria pessoa responde a autoavaliação.'; end if;
  elsif p_tipo = 'gestor' then
    if v_p = v_eu or not fb_sou_supervisor(v_p) then raise exception 'Só o líder da pessoa responde a avaliação do líder.'; end if;
  else raise exception 'Tipo inválido.'; end if;
  select * into r from av_respostas where ciclo_id = p_ciclo and pessoa = v_p and tipo = p_tipo;
  if r.enviado_em is not null then raise exception 'Esta avaliação já foi enviada. Para corrigir, peça ao Departamento Pessoal para reabrir.'; end if;
  -- limpa o que chegou: só as perguntas do modelo, notas de 1 a 4, justificativa só nas notas 1 e 4
  for k in select * from jsonb_array_elements(c.modelo->'competencias') loop
    begin v := (p_notas->>(k->>'id'))::int; exception when others then v := null; end;
    if v between 1 and 4 then
      n := n || jsonb_build_object(k->>'id', v);
      if v in (1, 4) then
        t := left(btrim(coalesce(p_just->>(k->>'id'), '')), 4000);
        if t <> '' then jj := jj || jsonb_build_object(k->>'id', t); elsif p_enviar then faltam := faltam + 1; end if;
      end if;
    elsif p_enviar then faltam := faltam + 1; end if;
  end loop;
  for k in select * from jsonb_array_elements(c.modelo->'abertas') loop
    t := left(btrim(coalesce(p_abertas->>(k->>'id'), '')), 6000);
    if t <> '' then ab := ab || jsonb_build_object(k->>'id', t); elsif p_enviar then faltam := faltam + 1; end if;
  end loop;
  if p_tipo = 'gestor' and p_enviar and not coalesce(p_potencial between 1 and 3, false) then faltam := faltam + 1; end if;
  if faltam > 0 then raise exception 'Faltam % item(ns) obrigatório(s).', faltam; end if;
  insert into av_respostas(ciclo_id, pessoa, tipo, notas, justificativas, abertas, potencial, autor, enviado_em, atualizado_em)
  values (p_ciclo, v_p, p_tipo, n, jj, ab, case when p_tipo = 'gestor' and p_potencial between 1 and 3 then p_potencial end, v_eu, case when p_enviar then now() end, now())
  on conflict (ciclo_id, pessoa, tipo) do update set notas = excluded.notas, justificativas = excluded.justificativas, abertas = excluded.abertas,
    potencial = excluded.potencial, autor = excluded.autor, enviado_em = excluded.enviado_em, atualizado_em = now();
  if p_enviar then
    perform av_registrar(p_ciclo, v_p, case when p_tipo = 'auto' then 'autoavaliação enviada' else 'avaliação do líder enviada' end);
    if p_tipo = 'auto' then
      foreach d in array portal_supervisores_de(v_p) loop
        insert into portal_notificacoes(para, de, titulo, texto, link)
        values (d, v_eu, 'Autoavaliação enviada', (select coalesce(nome, v_p) from portal_usuarios where lower(email) = v_p) || ' enviou a autoavaliação. Falta a sua avaliação.',
                'https://cora.wainerpsicologia.com.br/minha/#avaliar/' || v_p);
      end loop;
    end if;
  end if;
  return av_pessoa_json(p_ciclo, v_p, case when p_tipo = 'auto' then 'eu' else 'lider' end);
end $$;

-- reabrir: o DP reabre qualquer uma; o líder reabre a própria antes da devolutiva
create or replace function av_reabrir(p_ciclo uuid, p_pessoa text, p_tipo text) returns void language plpgsql security definer set search_path = public as $$
declare pa av_participantes; r av_respostas; v_p text := lower(p_pessoa);
begin
  select * into pa from av_participantes where ciclo_id = p_ciclo and pessoa = v_p;
  select * into r from av_respostas where ciclo_id = p_ciclo and pessoa = v_p and tipo = p_tipo;
  if r.enviado_em is null then return; end if;
  if pa.liberado_em is not null then raise exception 'A devolutiva já foi liberada. Bloqueie a devolutiva antes de reabrir.'; end if;
  if not (av_gestao() or (p_tipo = 'gestor' and r.autor = portal_meu_email() and fb_sou_supervisor(v_p))) then
    raise exception 'Só o Departamento Pessoal reabre esta avaliação.';
  end if;
  update av_respostas set enviado_em = null, atualizado_em = now() where ciclo_id = p_ciclo and pessoa = v_p and tipo = p_tipo;
  perform av_registrar(p_ciclo, v_p, 'reaberta', p_tipo);
  if p_tipo = 'auto' and portal_meu_email() <> v_p then
    insert into portal_notificacoes(para, de, titulo, texto, link)
    values (v_p, portal_meu_email(), 'Sua autoavaliação foi reaberta', 'Você pode corrigir e enviar de novo.', 'https://cora.wainerpsicologia.com.br/minha/#avaliacao');
  end if;
end $$;

-- ---------- calibração, devolutiva e PDI ----------
create or replace function av_calibrar(p_ciclo uuid, p_pessoa text, p_nota numeric, p_potencial int) returns void language plpgsql security definer set search_path = public as $$
begin
  if not av_gestao() then raise exception 'Só o Departamento Pessoal e a Diretoria calibram.'; end if;
  if p_nota is not null and (p_nota < 1 or p_nota > 4) then raise exception 'A nota calibrada vai de 1 a 4.'; end if;
  update av_participantes set nota_calibrada = round(p_nota, 1), potencial = case when p_potencial between 1 and 3 then p_potencial end,
    calibrado_por = portal_meu_email(), calibrado_em = now()
  where ciclo_id = p_ciclo and pessoa = lower(p_pessoa);
  perform av_registrar(p_ciclo, lower(p_pessoa), 'calibração', 'nota ' || coalesce(p_nota::text, 'média do líder') || ', potencial ' || coalesce(p_potencial::text, 'do líder'));
end $$;

create or replace function av_liberar(p_ciclo uuid, p_pessoa text, p_liberar boolean) returns void language plpgsql security definer set search_path = public as $$
declare v_p text := lower(p_pessoa);
begin
  if not av_gestao() then raise exception 'Só o Departamento Pessoal e a Diretoria liberam a devolutiva.'; end if;
  if p_liberar and (select count(*) from av_respostas where ciclo_id = p_ciclo and pessoa = v_p and enviado_em is not null) < 2 then
    raise exception 'A devolutiva só é liberada com as duas avaliações enviadas.';
  end if;
  update av_participantes set liberado_em = case when p_liberar then now() end, liberado_por = case when p_liberar then portal_meu_email() end
  where ciclo_id = p_ciclo and pessoa = v_p;
  perform av_registrar(p_ciclo, v_p, case when p_liberar then 'devolutiva liberada' else 'devolutiva bloqueada' end);
  if p_liberar then
    insert into portal_notificacoes(para, de, titulo, texto, link)
    values (v_p, portal_meu_email(), 'Seu resultado da avaliação de desempenho', 'O resultado e o seu PDI já estão na sua Minha área.', 'https://cora.wainerpsicologia.com.br/minha/#avaliacao');
  end if;
end $$;

create or replace function av_pdi_salvar(p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare d av_pdi; v_id uuid := nullif(p->>'id', '')::uuid; v_c uuid; v_p text; v_eu text := portal_meu_email(); pode_tudo boolean;
begin
  if v_id is not null then select * into d from av_pdi where id = v_id; if d.id is null then raise exception 'Ação não encontrada.'; end if; v_c := d.ciclo_id; v_p := d.pessoa;
  else v_c := (p->>'ciclo_id')::uuid; v_p := lower(p->>'pessoa'); end if;
  if not exists (select 1 from av_participantes where ciclo_id = v_c and pessoa = v_p) then raise exception 'Esta pessoa não participa deste ciclo.'; end if;
  pode_tudo := av_gestao() or (v_p <> v_eu and fb_sou_supervisor(v_p));
  if not pode_tudo then
    -- a própria pessoa só muda a situação das ações, depois da devolutiva
    if v_id is null or v_p <> v_eu or not exists (select 1 from av_participantes where ciclo_id = v_c and pessoa = v_p and liberado_em is not null) then
      raise exception 'Só o líder e o Departamento Pessoal montam o PDI.';
    end if;
    update av_pdi set status = coalesce(p->>'status', status), atualizado_em = now() where id = v_id;
    return v_id;
  end if;
  if coalesce(btrim(p->>'acao'), '') = '' then raise exception 'Escreva o que fazer.'; end if;
  if v_id is null then
    insert into av_pdi(ciclo_id, pessoa, acao, como, prazo, responsavel, status, criado_por)
    values (v_c, v_p, btrim(p->>'acao'), nullif(btrim(coalesce(p->>'como', '')), ''), nullif(p->>'prazo', '')::date, coalesce(nullif(p->>'responsavel', ''), 'Colaborador'), coalesce(nullif(p->>'status', ''), 'A fazer'), v_eu)
    returning id into v_id;
    perform av_registrar(v_c, v_p, 'ação de PDI incluída', btrim(p->>'acao'));
  else
    update av_pdi set acao = btrim(p->>'acao'), como = nullif(btrim(coalesce(p->>'como', '')), ''), prazo = nullif(p->>'prazo', '')::date,
      responsavel = coalesce(nullif(p->>'responsavel', ''), responsavel), status = coalesce(nullif(p->>'status', ''), status), atualizado_em = now()
    where id = v_id;
  end if;
  return v_id;
end $$;

create or replace function av_pdi_excluir(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare d av_pdi;
begin
  select * into d from av_pdi where id = p_id; if d.id is null then return; end if;
  if not (av_gestao() or (d.pessoa <> portal_meu_email() and fb_sou_supervisor(d.pessoa))) then raise exception 'Só o líder e o Departamento Pessoal mexem no PDI.'; end if;
  delete from av_pdi where id = p_id;
  perform av_registrar(d.ciclo_id, d.pessoa, 'ação de PDI excluída', d.acao);
end $$;

-- ---------- ciclos e participantes (DP e Diretoria) ----------
create or replace function av_ciclo_salvar(p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid := nullif(p->>'id', '')::uuid; antes text; v_sit text := coalesce(nullif(p->>'situacao', ''), 'preparacao'); x text;
begin
  if not av_gestao() then raise exception 'Só o Departamento Pessoal e a Diretoria configuram os ciclos.'; end if;
  if coalesce(btrim(p->>'nome'), '') = '' then raise exception 'Dê um nome ao ciclo.'; end if;
  if not ((p->>'inicio_auto')::date <= (p->>'fim_auto')::date and (p->>'fim_auto')::date <= (p->>'fim_gestor')::date
          and (p->>'fim_gestor')::date <= (p->>'fim_calibracao')::date and (p->>'fim_calibracao')::date <= (p->>'fim_devolutiva')::date) then
    raise exception 'As datas precisam seguir a ordem: autoavaliação, líder, calibração e devolutiva.';
  end if;
  if v_id is null then
    insert into av_ciclos(nome, inicio_auto, fim_auto, fim_gestor, fim_calibracao, fim_devolutiva, situacao, criado_por)
    values (btrim(p->>'nome'), (p->>'inicio_auto')::date, (p->>'fim_auto')::date, (p->>'fim_gestor')::date, (p->>'fim_calibracao')::date, (p->>'fim_devolutiva')::date, 'preparacao', portal_meu_email())
    returning id into v_id;
    insert into av_participantes(ciclo_id, pessoa) select v_id, e from av_candidatos_padrao() e on conflict do nothing;
    antes := 'preparacao';
    perform av_registrar(v_id, null, 'ciclo criado', btrim(p->>'nome'));
  else
    select situacao into antes from av_ciclos where id = v_id;
    if antes is null then raise exception 'Ciclo não encontrado.'; end if;
    update av_ciclos set nome = btrim(p->>'nome'), inicio_auto = (p->>'inicio_auto')::date, fim_auto = (p->>'fim_auto')::date, fim_gestor = (p->>'fim_gestor')::date,
      fim_calibracao = (p->>'fim_calibracao')::date, fim_devolutiva = (p->>'fim_devolutiva')::date, atualizado_em = now() where id = v_id;
  end if;
  if v_sit not in ('preparacao','aberto','encerrado') then v_sit := antes; end if;
  if v_sit <> antes then
    update av_ciclos set situacao = v_sit, atualizado_em = now() where id = v_id;
    perform av_registrar(v_id, null, 'situação do ciclo', antes || ' → ' || v_sit);
    if v_sit = 'aberto' and antes = 'preparacao' then
      for x in select pessoa from av_participantes where ciclo_id = v_id loop
        insert into portal_notificacoes(para, de, titulo, texto, link)
        values (x, portal_meu_email(), 'Avaliação de desempenho: sua autoavaliação', 'O ciclo "' || btrim(p->>'nome') || '" começou. Responda até ' || to_char((p->>'fim_auto')::date, 'DD/MM/YYYY') || '.', 'https://cora.wainerpsicologia.com.br/minha/#avaliacao');
      end loop;
    end if;
  end if;
  return v_id;
end $$;

create or replace function av_ciclo_excluir(p_ciclo uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not av_gestao() then raise exception 'Só o Departamento Pessoal e a Diretoria excluem ciclos.'; end if;
  if (select situacao from av_ciclos where id = p_ciclo) <> 'preparacao' then raise exception 'Só dá para excluir um ciclo em preparação. Um ciclo aberto pode ser encerrado.'; end if;
  perform av_registrar(p_ciclo, null, 'ciclo excluído', (select nome from av_ciclos where id = p_ciclo));
  delete from av_ciclos where id = p_ciclo;
end $$;

create or replace function av_participantes_definir(p_ciclo uuid, p_incluir text[], p_tirar text[]) returns jsonb language plpgsql security definer set search_path = public as $$
declare e text; ficaram text[] := '{}';
begin
  if not av_gestao() then raise exception 'Só o Departamento Pessoal e a Diretoria escolhem os participantes.'; end if;
  foreach e in array coalesce(p_incluir, '{}') loop
    if exists (select 1 from portal_usuarios where lower(email) = lower(e) and ativo is not false) then
      insert into av_participantes(ciclo_id, pessoa) values (p_ciclo, lower(e)) on conflict do nothing;
      perform av_registrar(p_ciclo, lower(e), 'participante incluído');
    end if;
  end loop;
  foreach e in array coalesce(p_tirar, '{}') loop
    if exists (select 1 from av_respostas where ciclo_id = p_ciclo and pessoa = lower(e) and enviado_em is not null) then ficaram := ficaram || lower(e);
    else delete from av_participantes where ciclo_id = p_ciclo and pessoa = lower(e); perform av_registrar(p_ciclo, lower(e), 'participante retirado'); end if;
  end loop;
  return jsonb_build_object('nao_retirados', to_jsonb(ficaram));
end $$;

-- lembrete para quem está pendente (aviso no sino e no celular)
create or replace function av_lembrete(p_ciclo uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare c av_ciclos; x record; d text; na int := 0; ng int := 0;
begin
  if not av_gestao() then raise exception 'Só o Departamento Pessoal e a Diretoria enviam lembretes.'; end if;
  select * into c from av_ciclos where id = p_ciclo;
  if c.situacao <> 'aberto' then raise exception 'O ciclo não está aberto.'; end if;
  for x in select p.pessoa, (select enviado_em from av_respostas r where r.ciclo_id = p.ciclo_id and r.pessoa = p.pessoa and r.tipo = 'auto') a,
                  (select enviado_em from av_respostas r where r.ciclo_id = p.ciclo_id and r.pessoa = p.pessoa and r.tipo = 'gestor') g
           from av_participantes p where p.ciclo_id = p_ciclo loop
    if x.a is null then
      na := na + 1;
      insert into portal_notificacoes(para, de, titulo, texto, link) values (x.pessoa, portal_meu_email(), 'Lembrete: sua autoavaliação', 'O prazo da autoavaliação é ' || to_char(c.fim_auto, 'DD/MM/YYYY') || '.', 'https://cora.wainerpsicologia.com.br/minha/#avaliacao');
    end if;
    if x.g is null then
      foreach d in array portal_supervisores_de(x.pessoa) loop
        ng := ng + 1;
        insert into portal_notificacoes(para, de, titulo, texto, link) values (d, portal_meu_email(), 'Lembrete: avaliação da sua equipe', 'Falta a sua avaliação de ' || coalesce((select nome from portal_usuarios where lower(email) = x.pessoa), x.pessoa) || '. Prazo: ' || to_char(c.fim_gestor, 'DD/MM/YYYY') || '.', 'https://cora.wainerpsicologia.com.br/minha/#avaliar/' || x.pessoa);
      end loop;
    end if;
  end loop;
  perform av_registrar(p_ciclo, null, 'lembrete enviado', na || ' autoavaliações, ' || ng || ' avisos a líderes');
  return jsonb_build_object('autoavaliacoes', na, 'lideres', ng);
end $$;

-- ---------- quem é do Departamento Pessoal (a Diretoria inclui e tira) ----------
create or replace function dp_membros_listar() returns jsonb language sql stable security definer set search_path = public as $$
  select case when av_gestao() then coalesce((select jsonb_agg(jsonb_build_object('email', m.email, 'nome', u.nome, 'cargo', u.cargo, 'setor', u.setor, 'foto_url', u.foto_url, 'incluido_em', m.incluido_em) order by u.nome)
    from dp_membros m left join portal_usuarios u on lower(u.email) = m.email), '[]') end;
$$;
create or replace function dp_membro_definir(p_email text, p_incluir boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not av_diretor() then raise exception 'Só a Diretoria muda quem é do Departamento Pessoal.'; end if;
  if p_incluir then
    if not exists (select 1 from portal_usuarios where lower(email) = lower(p_email) and ativo is not false) then raise exception 'Usuário não encontrado.'; end if;
    insert into dp_membros(email, incluido_por) values (lower(p_email), portal_meu_email()) on conflict do nothing;
  else
    delete from dp_membros where email = lower(p_email);
  end if;
  perform av_registrar(null, lower(p_email), case when p_incluir then 'incluído no DP' else 'retirado do DP' end);
end $$;

-- ---------- Minha área: avisa a tela se há avaliação para a pessoa ----------
create or replace function minha_area_info() returns jsonb language sql stable security definer set search_path = public as $$
  with eu as (select portal_meu_email() e)
  select jsonb_build_object(
    'feedbacks', fb_aplica((select e from eu)),
    'supervisores', coalesce((select jsonb_agg(jsonb_build_object('email', s, 'nome', u.nome, 'foto_url', u.foto_url) order by s)
                              from unnest(portal_supervisores_de((select e from eu))) s left join portal_usuarios u on lower(u.email) = s), '[]'),
    'equipe', exists (select 1 from portal_usuarios u where u.ativo is not false and lower(u.email) <> (select e from eu) and fb_sou_supervisor(lower(u.email))),
    'avaliacao', exists (select 1 from av_participantes p join av_ciclos c on c.id = p.ciclo_id where p.pessoa = (select e from eu) and c.situacao <> 'preparacao'),
    'av_equipe', exists (select 1 from av_participantes p join av_ciclos c on c.id = p.ciclo_id where c.situacao <> 'preparacao' and p.pessoa <> (select e from eu) and fb_sou_supervisor(p.pessoa)),
    'dp', av_gestao()
  ) where portal_ativo();
$$;

-- ---------- permissões das funções ----------
revoke execute on function av_diretor(), av_gestao(), av_modelo_padrao(), av_registrar(uuid, text, text, text), av_candidatos_padrao(), av_pessoa_json(uuid, text, text), av_ciclo_json(av_ciclos),
  av_minha(), av_equipe(), av_painel(uuid), av_salvar(uuid, text, text, jsonb, jsonb, jsonb, int, boolean), av_reabrir(uuid, text, text), av_calibrar(uuid, text, numeric, int),
  av_liberar(uuid, text, boolean), av_pdi_salvar(jsonb), av_pdi_excluir(uuid), av_ciclo_salvar(jsonb), av_ciclo_excluir(uuid), av_participantes_definir(uuid, text[], text[]),
  av_lembrete(uuid), dp_membros_listar(), dp_membro_definir(text, boolean), minha_area_info() from anon, public;
grant execute on function av_minha(), av_equipe(), av_painel(uuid), av_salvar(uuid, text, text, jsonb, jsonb, jsonb, int, boolean), av_reabrir(uuid, text, text), av_calibrar(uuid, text, numeric, int),
  av_liberar(uuid, text, boolean), av_pdi_salvar(jsonb), av_pdi_excluir(uuid), av_ciclo_salvar(jsonb), av_ciclo_excluir(uuid), av_participantes_definir(uuid, text[], text[]),
  av_lembrete(uuid), dp_membros_listar(), dp_membro_definir(text, boolean), minha_area_info(), av_gestao() to authenticated;
-- as internas (montam o JSON sem conferir quem pede) não ficam abertas a ninguém
revoke execute on function av_pessoa_json(uuid, text, text), av_registrar(uuid, text, text, text), av_candidatos_padrao() from authenticated;

-- Departamento Pessoal no menu de Maria Vitória e Patrick Machado (a Diretoria já tem acesso total).
-- O menu só mostra o setor; os dados vêm de dp_membros acima, não da permissão.
update portal_usuarios set permissoes_extras = array_append(coalesce(permissoes_extras, '{}'), 'dp')
where lower(email) in ('maria.dias@wainerpsicologia.com.br', 'patrick.machado@wainerpsicologia.com.br') and not ('dp' = any(coalesce(permissoes_extras, '{}')));
