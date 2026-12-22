create table if not exists public.moodle_inscricoes(
  curso_id integer not null, usuario_id integer not null, papeis text, ultimo_acesso timestamptz, sincronizado_em timestamptz default now(),
  primary key (curso_id, usuario_id));
alter table public.moodle_inscricoes add column if not exists situacao text not null default 'ativa';
alter table public.moodle_inscricoes add column if not exists primeiro_visto timestamptz default now();
alter table public.moodle_inscricoes add column if not exists removido_em timestamptz;
alter table public.moodle_inscricoes add column if not exists suspensa_em timestamptz;
create index if not exists moodle_inscricoes_usuario on public.moodle_inscricoes(usuario_id);
alter table public.moodle_inscricoes enable row level security;
drop policy if exists moodle_inscricoes_ver on public.moodle_inscricoes;
create policy moodle_inscricoes_ver on public.moodle_inscricoes for select to authenticated using ((select portal_tem('educacional.moodle')));
-- grava as inscrições guardando o histórico: quem sai do curso fica 'removida' (removido_em); inscrição suspensa/expirada fica 'suspensa' (suspensa_em)
create or replace function public.moodle_inscricoes_gravar(p jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare n int := 0;
begin
  create temp table _i on commit drop as
    select distinct on ((x->>0)::int, (x->>1)::int) (x->>0)::int curso_id, (x->>1)::int usuario_id, nullif(x->>2,'') papeis, nullif(x->>3,'')::timestamptz ultimo_acesso,
           case when jsonb_array_length(x) > 4 and (x->>4) = 'false' then 'suspensa' else 'ativa' end situacao
      from jsonb_array_elements(p->'inscricoes') x;
  update moodle_inscricoes m set situacao = 'removida', removido_em = now(), sincronizado_em = now()
   where m.situacao <> 'removida' and not exists (select 1 from _i where _i.curso_id = m.curso_id and _i.usuario_id = m.usuario_id);
  insert into moodle_inscricoes(curso_id, usuario_id, papeis, ultimo_acesso, situacao, primeiro_visto, removido_em, sincronizado_em)
    select curso_id, usuario_id, papeis, ultimo_acesso, situacao, now(), null, now() from _i
  on conflict (curso_id, usuario_id) do update set papeis = excluded.papeis, ultimo_acesso = coalesce(excluded.ultimo_acesso, moodle_inscricoes.ultimo_acesso),
    situacao = excluded.situacao, removido_em = null,
    suspensa_em = case when excluded.situacao = 'suspensa' and moodle_inscricoes.situacao <> 'suspensa' then now() when excluded.situacao = 'suspensa' then moodle_inscricoes.suspensa_em end,
    sincronizado_em = now();
  select count(*) into n from _i;
  insert into moodle_sync(parte, ok, itens, erro, rodou_em) values ('inscricoes', true, n, null, now())
    on conflict (parte) do update set ok = true, itens = excluded.itens, erro = null, rodou_em = now();
  return n;
end $$;
revoke execute on function public.moodle_inscricoes_gravar(jsonb) from anon, authenticated, public;

CREATE OR REPLACE FUNCTION public.moodle_espelho_gravar(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n_cat int := 0; n_cur int := 0; n_coo int := 0; n_usu int := 0; n_mem int := 0; n_cc int := 0; n_ins int := 0; k text;
begin
  if jsonb_typeof(p->'categorias') = 'array' and jsonb_array_length(p->'categorias') > 0 then
    insert into moodle_categorias(id, nome, pai, caminho, profundidade, qtd_cursos, visivel, sincronizado_em)
    select (x->>'id')::int, x->>'nome', nullif(x->>'pai','')::int, x->>'caminho', nullif(x->>'profundidade','')::int, nullif(x->>'qtd_cursos','')::int, (x->>'visivel')::boolean, now()
      from jsonb_array_elements(p->'categorias') x
    on conflict (id) do update set nome = excluded.nome, pai = excluded.pai, caminho = excluded.caminho, profundidade = excluded.profundidade,
      qtd_cursos = excluded.qtd_cursos, visivel = excluded.visivel, sincronizado_em = now();
    get diagnostics n_cat = row_count;
    delete from moodle_categorias where id not in (select (x->>'id')::int from jsonb_array_elements(p->'categorias') x);
    insert into moodle_sync(parte, ok, itens, erro, rodou_em) values ('categorias', true, n_cat, null, now())
      on conflict (parte) do update set ok = true, itens = excluded.itens, erro = null, rodou_em = now();
  end if;
  if jsonb_typeof(p->'cursos') = 'array' and jsonb_array_length(p->'cursos') > 0 then
    insert into moodle_cursos(id, nome, nome_curto, id_number, categoria_id, visivel, inicio, fim, resumo, formato, criado_moodle, alterado_moodle, excluido, sincronizado_em)
    select (x->>'id')::int, x->>'nome', x->>'nome_curto', nullif(x->>'id_number',''), nullif(x->>'categoria_id','')::int, (x->>'visivel')::boolean,
           nullif(x->>'inicio','')::date, nullif(x->>'fim','')::date, x->>'resumo', x->>'formato',
           nullif(x->>'criado','')::timestamptz, nullif(x->>'alterado','')::timestamptz, false, now()
      from jsonb_array_elements(p->'cursos') x
    on conflict (id) do update set nome = excluded.nome, nome_curto = excluded.nome_curto, id_number = excluded.id_number, categoria_id = excluded.categoria_id,
      visivel = excluded.visivel, inicio = excluded.inicio, fim = excluded.fim, resumo = excluded.resumo, formato = excluded.formato,
      criado_moodle = excluded.criado_moodle, alterado_moodle = excluded.alterado_moodle, excluido = false, sincronizado_em = now();
    get diagnostics n_cur = row_count;
    update moodle_cursos set excluido = true, sincronizado_em = now()
     where not excluido and id not in (select (x->>'id')::int from jsonb_array_elements(p->'cursos') x);
    insert into moodle_sync(parte, ok, itens, erro, rodou_em) values ('cursos', true, n_cur, null, now())
      on conflict (parte) do update set ok = true, itens = excluded.itens, erro = null, rodou_em = now();
  end if;
  if jsonb_typeof(p->'coortes') = 'array' and jsonb_array_length(p->'coortes') > 0 then
    insert into moodle_coortes(id, nome, id_number, descricao, visivel, duracao_dias, qtd_membros, excluida, sincronizado_em)
    select (x->>'id')::int, x->>'nome', nullif(x->>'id_number',''), x->>'descricao', (x->>'visivel')::boolean,
           nullif(x->>'duracao_dias','')::int, nullif(x->>'qtd_membros','')::int, false, now()
      from jsonb_array_elements(p->'coortes') x
    on conflict (id) do update set nome = excluded.nome, id_number = excluded.id_number, descricao = excluded.descricao, visivel = excluded.visivel,
      duracao_dias = excluded.duracao_dias, qtd_membros = excluded.qtd_membros, excluida = false, sincronizado_em = now();
    get diagnostics n_coo = row_count;
    update moodle_coortes set excluida = true, sincronizado_em = now()
     where not excluida and id not in (select (x->>'id')::int from jsonb_array_elements(p->'coortes') x);
    insert into moodle_sync(parte, ok, itens, erro, rodou_em) values ('coortes', true, n_coo, null, now())
      on conflict (parte) do update set ok = true, itens = excluded.itens, erro = null, rodou_em = now();
  end if;
  if jsonb_typeof(p->'usuarios') = 'array' and jsonb_array_length(p->'usuarios') > 0 then
    insert into moodle_usuarios(id, nome, email, suspenso, ultimo_acesso, sincronizado_em)
    select (x->>'id')::int, x->>'nome', x->>'email', (x->>'suspenso')::boolean, nullif(x->>'ultimo_acesso','')::timestamptz, now()
      from jsonb_array_elements(p->'usuarios') x
    on conflict (id) do update set nome = excluded.nome, email = excluded.email, suspenso = excluded.suspenso,
      ultimo_acesso = coalesce(excluded.ultimo_acesso, moodle_usuarios.ultimo_acesso), sincronizado_em = now();
    get diagnostics n_usu = row_count;
  end if;
  if jsonb_typeof(p->'membros') = 'array' and (p->>'membros_ok')::boolean is true then
    create temp table _m on commit drop as
      select distinct (x->>0)::int as coorte_id, (x->>1)::int as usuario_id from jsonb_array_elements(p->'membros') x;
    delete from moodle_coorte_membros m where not exists (select 1 from _m where _m.coorte_id = m.coorte_id and _m.usuario_id = m.usuario_id);
    insert into moodle_coorte_membros(coorte_id, usuario_id, sincronizado_em) select coorte_id, usuario_id, now() from _m on conflict do nothing;
    select count(*) into n_mem from _m;
    insert into moodle_sync(parte, ok, itens, erro, rodou_em) values ('membros', true, n_mem, null, now())
      on conflict (parte) do update set ok = true, itens = excluded.itens, erro = null, rodou_em = now();
  end if;
  if jsonb_typeof(p->'cursos_metodos') = 'array' and jsonb_array_length(p->'cursos_metodos') > 0 then
    delete from moodle_curso_coortes where curso_id in (select (x#>>'{}')::int from jsonb_array_elements(p->'cursos_metodos') x);
    insert into moodle_curso_coortes(curso_id, instancia_id, coorte_id, nome_metodo, ativo, sincronizado_em)
    select (x->>'curso_id')::int, (x->>'instancia_id')::int, nullif(x->>'coorte_id','')::int, x->>'nome_metodo', (x->>'ativo')::boolean, now()
      from jsonb_array_elements(coalesce(p->'curso_coortes','[]')) x
    on conflict (curso_id, instancia_id) do update set coorte_id = excluded.coorte_id, nome_metodo = excluded.nome_metodo, ativo = excluded.ativo, sincronizado_em = now();
    get diagnostics n_cc = row_count;
    if (p->>'metodos_completo')::boolean is true then
      insert into moodle_sync(parte, ok, itens, erro, rodou_em) values ('vinculos', true, n_cc, null, now())
        on conflict (parte) do update set ok = true, itens = excluded.itens, erro = null, rodou_em = now();
    end if;
  end if;
  -- inscrições: histórico em moodle_inscricoes_gravar
  if jsonb_typeof(p->'inscricoes') = 'array' and (p->>'inscricoes_ok')::boolean is true then
    n_ins := moodle_inscricoes_gravar(p);
  end if;
  for k in select jsonb_object_keys(coalesce(p->'erros', '{}')) loop
    insert into moodle_sync(parte, ok, itens, erro, rodou_em) values (k, false, null, left(p->'erros'->>k, 500), now())
      on conflict (parte) do update set ok = false, erro = excluded.erro, rodou_em = now();
  end loop;
  return jsonb_build_object('categorias', n_cat, 'cursos', n_cur, 'coortes', n_coo, 'usuarios', n_usu, 'membros', n_mem, 'vinculos', n_cc, 'inscricoes', n_ins);
end $function$
;
revoke execute on function public.moodle_espelho_gravar(jsonb) from anon, authenticated, public;
