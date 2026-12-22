-- Moodle: vínculos coorte → curso pelo plugin local_wainercohort (22/12/2026). Migração aplicada: moodle_vinculos_coortes_pedidos
-- Espelho: moodle_espelho_gravar grava usuarios e grupo_id em moodle_curso_coortes. Pedidos: vincular_coorte, desvincular_coorte, status_vinculo.

alter table moodle_curso_coortes add column if not exists usuarios int, add column if not exists grupo_id int;
alter table moodle_pedidos drop constraint moodle_pedidos_tipo_check;
alter table moodle_pedidos add constraint moodle_pedidos_tipo_check check (tipo = any (array['criar_curso','copiar_curso','editar_curso','criar_coorte','editar_coorte','incluir_membros','remover_membros','sincronizar','estender_acesso','vincular_coorte','desvincular_coorte','status_vinculo']));
CREATE OR REPLACE FUNCTION public.moodle_pedidos_antes()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare d jsonb := coalesce(new.dados, '{}'); v_n int;
begin
  new.criado_por := portal_meu_email(); new.status := 'pendente'; new.criado_em := now();
  new.resultado := null; new.erro := null; new.tentativas := 0; new.processado_em := null;
  if new.tipo in ('criar_curso','copiar_curso') then
    if coalesce(trim(d->>'nome'),'') = '' then raise exception 'Informe o nome do curso.'; end if;
    if coalesce(trim(d->>'nome_curto'),'') = '' then raise exception 'Informe o nome curto do curso.'; end if;
    if exists (select 1 from moodle_cursos where not excluido and lower(nome_curto) = lower(trim(d->>'nome_curto'))) then
      raise exception 'Já existe um curso no Moodle com o nome curto "%". Use outro.', trim(d->>'nome_curto'); end if;
    if (d->>'categoria_id') is null or not exists (select 1 from moodle_categorias where id = (d->>'categoria_id')::int) then
      raise exception 'Escolha a categoria do curso.'; end if;
    if new.tipo = 'copiar_curso' and not exists (select 1 from moodle_cursos where id = (d->>'modelo_id')::int and not excluido) then
      raise exception 'Escolha o curso que será copiado.'; end if;
  elsif new.tipo = 'editar_curso' then
    if not exists (select 1 from moodle_cursos where id = new.alvo_id and not excluido) then raise exception 'Curso não encontrado no espelho do Moodle.'; end if;
    if d ? 'nome_curto' and exists (select 1 from moodle_cursos where not excluido and id <> new.alvo_id and lower(nome_curto) = lower(trim(d->>'nome_curto'))) then
      raise exception 'Já existe outro curso com o nome curto "%".', trim(d->>'nome_curto'); end if;
  elsif new.tipo = 'criar_coorte' then
    if coalesce(trim(d->>'nome'),'') = '' then raise exception 'Informe o nome da coorte.'; end if;
    if coalesce(trim(d->>'id_number'),'') <> '' and exists (select 1 from moodle_coortes where not excluida and lower(id_number) = lower(trim(d->>'id_number'))) then
      raise exception 'Já existe uma coorte com o código "%".', trim(d->>'id_number'); end if;
  elsif new.tipo = 'editar_coorte' then
    if not exists (select 1 from moodle_coortes where id = new.alvo_id and not excluida) then raise exception 'Coorte não encontrada no espelho do Moodle.'; end if;
    if coalesce(trim(d->>'id_number'),'') <> '' and exists (select 1 from moodle_coortes where not excluida and id <> new.alvo_id and lower(id_number) = lower(trim(d->>'id_number'))) then
      raise exception 'Já existe outra coorte com o código "%".', trim(d->>'id_number'); end if;
  elsif new.tipo in ('incluir_membros','remover_membros') then
    if not exists (select 1 from moodle_coortes where id = new.alvo_id and not excluida) then raise exception 'Coorte não encontrada no espelho do Moodle.'; end if;
    v_n := jsonb_array_length(coalesce(case when new.tipo = 'incluir_membros' then d->'emails' else d->'usuarios' end, '[]'));
    if v_n = 0 then raise exception 'Nenhuma pessoa informada.'; end if;
    if v_n > 300 then raise exception 'Máximo de 300 pessoas por pedido.'; end if;
  elsif new.tipo = 'vincular_coorte' then
    if not exists (select 1 from moodle_cursos where id = new.alvo_id and not excluido) then raise exception 'Curso não encontrado no espelho do Moodle.'; end if;
    if (d->>'coorte_id') is null or not exists (select 1 from moodle_coortes where id = (d->>'coorte_id')::int and not excluida) then
      raise exception 'Escolha a coorte.'; end if;
    if exists (select 1 from moodle_curso_coortes where curso_id = new.alvo_id and coorte_id = (d->>'coorte_id')::int) then
      raise exception 'Essa coorte já está neste curso.'; end if;
    if exists (select 1 from moodle_pedidos where tipo = 'vincular_coorte' and alvo_id = new.alvo_id and status in ('pendente','processando')
                and dados->>'coorte_id' = d->>'coorte_id') then
      raise exception 'Esse pedido já está na fila.'; end if;
  elsif new.tipo in ('desvincular_coorte','status_vinculo') then
    if not exists (select 1 from moodle_curso_coortes where curso_id = new.alvo_id and instancia_id = (d->>'instancia_id')::int) then
      raise exception 'Vínculo não encontrado no espelho do Moodle. Sincronize e tente de novo.'; end if;
    if new.tipo = 'status_vinculo' and jsonb_typeof(d->'ativo') is distinct from 'boolean' then raise exception 'Informe se o vínculo fica ativo.'; end if;
  elsif new.tipo = 'sincronizar' then
    if exists (select 1 from moodle_pedidos where tipo = 'sincronizar' and status in ('pendente','processando')) then
      raise exception 'Já existe uma sincronização na fila. Ela roda em até 1 minuto.'; end if;
  end if;
  return new;
end $function$;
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
    insert into moodle_curso_coortes(curso_id, instancia_id, coorte_id, nome_metodo, ativo, usuarios, grupo_id, sincronizado_em)
    select (x->>'curso_id')::int, (x->>'instancia_id')::int, nullif(x->>'coorte_id','')::int, x->>'nome_metodo', (x->>'ativo')::boolean, nullif(x->>'usuarios','')::int, nullif(x->>'grupo_id','')::int, now()
      from jsonb_array_elements(coalesce(p->'curso_coortes','[]')) x
    on conflict (curso_id, instancia_id) do update set coorte_id = excluded.coorte_id, nome_metodo = excluded.nome_metodo, ativo = excluded.ativo, usuarios = excluded.usuarios, grupo_id = excluded.grupo_id, sincronizado_em = now();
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
end $function$;
