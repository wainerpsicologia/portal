-- Mesclar cadastros repetidos de aluno (Educacional › Alunos › Cadastros repetidos; cora/mesclar.js). Permissão: educacional.alunos_editar.
-- cora_aluno_mesclar passa tudo o que aponta para o cadastro que sai (toda tabela com coluna de aluno) para o que fica e guarda o retrato
-- em cora_aluno_mesclas; cora_aluno_desmesclar desfaz. Tabela nova com o código do aluno: use coluna "IDAluno" ou id_aluno para entrar sozinha.
-- CPFsAlternativos: CPFs também da pessoa; lidos por cora_alunos_parecidos, cora_buscar_alunos, cora_n8n_alunos_cpf e pela Edge Function cora-appsheet.
alter table public.alunos add column if not exists "CPFsAlternativos" text;
create table if not exists public.cora_aluno_mesclas (
  id bigint generated always as identity primary key, ficou text not null, saiu text not null, nome text,
  antes_ficou jsonb not null, antes_saiu jsonb not null, depois_ficou jsonb, mexidas jsonb not null default '[]', removidas jsonb not null default '[]',
  por text, em timestamptz not null default now(), desfeita_por text, desfeita_em timestamptz);
create index if not exists cora_aluno_mesclas_saiu on public.cora_aluno_mesclas (saiu);
create table if not exists public.cora_aluno_distintos (a text not null, b text not null, por text, em timestamptz not null default now(), primary key (a, b), check (a < b));
alter table public.cora_aluno_mesclas enable row level security;
alter table public.cora_aluno_distintos enable row level security;
revoke all on public.cora_aluno_mesclas, public.cora_aluno_distintos from anon, authenticated;

CREATE OR REPLACE FUNCTION public.cora_aluno_atual(p_id text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v text := p_id; w text; i int := 0;
begin
  loop select ficou into w from cora_aluno_mesclas where saiu = v and desfeita_em is null order by id desc limit 1; exit when w is null or i > 9; v := w; i := i + 1; end loop;
  return v;
end $function$
;

CREATE OR REPLACE FUNCTION public.cora_aluno_desmesclar(p_id bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m cora_aluno_mesclas%rowtype; x jsonb; y jsonb; v_volta jsonb; v_cond text; v_por text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not (select portal_tem('educacional.alunos_editar')) then raise exception 'Sem permissão para mesclar alunos.'; end if;
  perform pg_advisory_xact_lock(hashtext('cora_aluno_mesclar'));
  select * into m from cora_aluno_mesclas where id = p_id for update; if not found then raise exception 'Mesclagem não encontrada.'; end if;
  if m.desfeita_em is not null then raise exception 'Esta mesclagem já foi desfeita.'; end if;
  if exists (select 1 from cora_aluno_mesclas z where z.id > m.id and z.desfeita_em is null and (z.ficou = m.ficou or z.saiu = m.ficou)) then raise exception 'Houve outra mesclagem depois desta no mesmo aluno. Desfaça a mais recente primeiro.'; end if;
  if exists (select 1 from alunos where "IDAluno" = m.saiu) then raise exception 'Já existe um cadastro com o código %.', m.saiu; end if;
  insert into alunos select * from jsonb_populate_record(null::alunos, m.antes_saiu);
  for x in select * from jsonb_array_elements(m.mexidas) loop
    if x ? 'semchave' then continue; end if;
    select string_agg(format('a.%I::text = j.v ->> %L', key, key), ' and ') into v_cond from jsonb_object_keys(x -> 'k' -> 0) key;
    execute format('update public.%I a set %I = $1 from jsonb_array_elements($2) j(v) where %s and a.%I = $3', x ->> 't', x ->> 'c', v_cond, x ->> 'c') using m.saiu, x -> 'k', m.ficou;
  end loop;
  update cora_andamento_concluidas set item = jsonb_set(item, '{aluno}', to_jsonb(m.saiu)) where id_aluno = m.saiu and item ->> 'aluno' = m.ficou;
  for x in select * from jsonb_array_elements(m.removidas) loop
    execute format('insert into public.%I select * from jsonb_populate_recordset(null::public.%I, $1) on conflict do nothing', x ->> 't', x ->> 't') using x -> 'l';
  end loop;
  -- devolve ao que ficou só o que a mesclagem mudou e ninguém editou depois
  select coalesce(jsonb_object_agg(d.key, m.antes_ficou -> d.key), '{}') into v_volta from jsonb_each(m.depois_ficou) d, (select to_jsonb(a) j from alunos a where a."IDAluno" = m.ficou) h
    where d.key <> 'updated_at' and d.value is distinct from m.antes_ficou -> d.key and h.j -> d.key is not distinct from d.value;
  if v_volta <> '{}' then
    execute format('update alunos set (%s) = (select %s from jsonb_populate_record(null::alunos, $1)) where "IDAluno" = $2', (select string_agg(format('%I', key), ', ') || ', updated_at' from jsonb_object_keys(v_volta) key),
      (select string_agg(format('%I', key), ', ') || ', now()' from jsonb_object_keys(v_volta) key)) using v_volta, m.ficou;
  end if;
  update cora_aluno_mesclas set desfeita_em = now(), desfeita_por = v_por where id = m.id;
  perform play_ciclos_numerar(m.ficou); perform play_ciclos_numerar(m.saiu);
  return jsonb_build_object('ok', true, 'voltou', m.saiu, 'ficou', m.ficou);
end $function$
;

CREATE OR REPLACE FUNCTION public.cora_aluno_mesclar(p_ficar text, p_sair text[], p_campos jsonb DEFAULT '{}'::jsonb, p_cpfs_dela text[] DEFAULT '{}'::text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_por text := lower(coalesce(auth.jwt() ->> 'email', '')); f alunos%rowtype; s alunos%rowtype; v_id text; t record; k jsonb; rem jsonb; mex jsonb; n int; v_campos jsonb; v_f jsonb; v_s jsonb; v_novo jsonb; out jsonb := '[]'; v_mid bigint; v_tot int := 0;
begin
  if not (select portal_tem('educacional.alunos_editar')) then raise exception 'Sem permissão para mesclar alunos.'; end if;
  if cora_dono_de('alunos') <> 'cora' then raise exception 'A tabela de alunos ainda pertence à planilha.'; end if;
  if coalesce(array_length(p_sair, 1), 0) = 0 or p_ficar = any(p_sair) then raise exception 'Escolha o cadastro que fica e pelo menos um que sai.'; end if;
  if (select count(*) from (select distinct unnest(p_sair)) z) > 9 then raise exception 'No máximo 10 cadastros por vez.'; end if;
  perform pg_advisory_xact_lock(hashtext('cora_aluno_mesclar'));
  foreach v_id in array (select array_agg(distinct x) from unnest(p_sair) x) loop
    select * into f from alunos where "IDAluno" = p_ficar for update; if not found then raise exception 'O cadastro que fica (%) não existe mais. Atualize a tela.', p_ficar; end if;
    select * into s from alunos where "IDAluno" = v_id for update; if not found then raise exception 'O cadastro % não existe mais. Atualize a tela.', v_id; end if;
    if exists (select 1 from cora_professores where "IDAluno" = v_id) then raise exception '% também é professor neste cadastro (%). Deixe este cadastro como o que fica.', s."NomeCompleto", v_id; end if;
    v_f := to_jsonb(f); v_s := to_jsonb(s); mex := '[]'; rem := '[]';
    -- o que é só cálculo ou fila: sai junto com o cadastro (guardado para desfazer)
    for t in select * from (values ('aluno_indicadores_cache', 'id_aluno', ''), ('aluno_score_historico', 'id_aluno', ''), ('cora_canais_mudancas', 'id_aluno', ''),
        ('cora_canais_sync', 'id_aluno', ' and exists (select 1 from cora_canais_sync y where y.id_aluno = $2 and y.canal = x.canal and y.grupo = x.grupo)')) v(tab, col, cond) loop
      execute format('with d as (delete from public.%I x where x.%I = $1%s returning to_jsonb(x) j) select coalesce(jsonb_agg(j), ''[]'') from d', t.tab, t.col, t.cond) into k using v_id, p_ficar;
      if jsonb_array_length(k) > 0 then rem := rem || jsonb_build_object('t', t.tab, 'l', k); end if;
    end loop;
    -- todo o resto passa para o cadastro que fica
    for t in select c.table_name tab, c.column_name col,
        (select array_agg(at.attname order by at.attnum) from pg_index i join pg_attribute at on at.attrelid = i.indrelid and at.attnum = any(i.indkey) where i.indisprimary and i.indrelid = format('public.%I', c.table_name)::regclass) pk
      from information_schema.columns c join information_schema.tables b using (table_schema, table_name)
      where c.table_schema = 'public' and b.table_type = 'BASE TABLE' and c.data_type = 'text' and c.column_name in ('IDAluno', 'id_aluno', 'cora_id_aluno', 'aluno_id', 'id_aluno_cora', 'aluno')
        and c.table_name not in ('alunos', 'cora_professores', 'aluno_indicadores_cache', 'aluno_score_historico', 'cora_canais_mudancas') and c.table_name !~ '^_?(bkp|backup)|_backup$|_snap$'
      order by 1, 2 loop
      if t.pk is null then
        execute format('update public.%I set %I = $1 where %I = $2', t.tab, t.col, t.col) using p_ficar, v_id; get diagnostics n = row_count;
        if n > 0 then mex := mex || jsonb_build_object('t', t.tab, 'c', t.col, 'n', n, 'semchave', true); end if;
      else
        execute format('select coalesce(jsonb_agg(jsonb_build_object(%s)), ''[]'') from public.%I x where %I = $1',
          (select string_agg(format('%L, x.%I', p, p), ', ') from unnest(t.pk) p), t.tab, t.col) into k using v_id;
        n := jsonb_array_length(k);
        if n > 0 then
          execute format('update public.%I set %I = $1 where %I = $2', t.tab, t.col, t.col) using p_ficar, v_id;
          mex := mex || jsonb_build_object('t', t.tab, 'c', t.col, 'n', n, 'k', k);
        end if;
      end if;
      v_tot := v_tot + coalesce(n, 0);
    end loop;
    update cora_andamento_concluidas set item = jsonb_set(item, '{aluno}', to_jsonb(p_ficar)) where id_aluno = p_ficar and item ->> 'aluno' = v_id;
    -- dados pessoais: escolhas da tela; o que estiver vazio no que fica é completado com o do que sai
    select coalesce(jsonb_object_agg(key, value), '{}') into v_campos from jsonb_each(coalesce(p_campos, '{}')) where v_f ? key and key not in ('IDAluno', 'created_at', 'updated_at', 'EmailsAlternativos', 'CPFsAlternativos');
    select v_campos || coalesce(jsonb_object_agg(z.key, z.value), '{}') into v_campos from jsonb_each(v_s) z
      where not v_campos ? z.key and coalesce(btrim(v_f ->> z.key), '') = '' and coalesce(btrim(z.value #>> '{}'), '') <> ''
        and z.key not in ('IDAluno', 'created_at', 'updated_at', 'EmailsAlternativos', 'CPFsAlternativos', 'CPF', 'Pesquisar', 'StatusSyncMoodle')
        and not (z.key in ('CEP', 'Endereço', 'Número', 'Complemento', 'Bairro', 'Cidade', 'Estado', 'País') and coalesce(v_campos ->> 'CEP', f."CEP", v_campos ->> 'Endereço', f."Endereço", '') <> '')
        and not (z.key in ('DDD Telefone', 'Telefone') and coalesce(f."Telefone", '') <> '') and not (z.key in ('DDD Telefone 2', 'Telefone 2') and coalesce(f."Telefone 2", '') <> '')
        and not (z.key like 'RespFin%' and coalesce(f."RespFinNome", '') <> '')
        and not (z.key in ('IDMoodleUsuario', 'UsuarioMoodle', 'EmailMoodle') and coalesce(f."IDMoodleUsuario", '') <> '');
    v_campos := v_campos || jsonb_build_object(
      'EmailsAlternativos', concat_ws('; ', nullif(f."EmailsAlternativos", ''), nullif(f."Email", ''), nullif(s."Email", ''), nullif(s."EmailMoodle", ''), nullif(s."EmailsAlternativos", '')),
      'CPFsAlternativos', (select nullif(string_agg(d, '; ' order by d), '') from (
          select unnest(cora_cpfs(concat_ws(';', f."CPFsAlternativos", s."CPFsAlternativos"))) d
          union select d from unnest(cora_cpfs(array_to_string(p_cpfs_dela, ';'))) d where d = any(cora_cpfs(concat_ws(';', f."CPF", s."CPF")))) q
        where d <> all(cora_cpfs(coalesce(v_campos ->> 'CPF', f."CPF")))));
    v_novo := v_f || v_campos || jsonb_build_object('updated_at', now());
    -- sai antes de gravar o que fica
    delete from alunos where "IDAluno" = v_id; get diagnostics n = row_count; if n <> 1 then raise exception 'Não consegui retirar o cadastro %.', v_id; end if;
    execute format('update alunos set (%s) = (select %s from jsonb_populate_record(null::alunos, $1)) where "IDAluno" = $2',
      (select string_agg(format('%I', key), ', ') from jsonb_object_keys(v_campos) key), (select string_agg(format('%I', key), ', ') from jsonb_object_keys(v_campos) key)) using v_novo, p_ficar;
    insert into cora_aluno_mesclas (ficou, saiu, nome, antes_ficou, antes_saiu, depois_ficou, mexidas, removidas, por)
      values (p_ficar, v_id, s."NomeCompleto", v_f, v_s, (select to_jsonb(a) from alunos a where a."IDAluno" = p_ficar), mex, rem, v_por) returning id into v_mid;
    out := out || to_jsonb(v_mid);
  end loop;
  perform play_ciclos_numerar(p_ficar);
  return jsonb_build_object('ok', true, 'ficou', p_ficar, 'mesclas', out, 'registros', v_tot);
end $function$
;

CREATE OR REPLACE FUNCTION public.cora_aluno_mesclar_previa(p_ids text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r jsonb;
begin
  if not (select portal_tem('educacional.alunos_editar')) then raise exception 'Sem permissão para mesclar alunos.'; end if;
  select jsonb_build_object('alunos', (select jsonb_agg(to_jsonb(a) || jsonb_build_object('_cpf_ok', cora_cpf_ok(a."CPF"), '_professor', exists (select 1 from cora_professores p where p."IDAluno" = a."IDAluno"),
      '_mats', (select coalesce(jsonb_agg(jsonb_build_object('curso', coalesce(c."NomeCurso", m."IDCurso"), 'id_curso', m."IDCurso", 'turma', m."IDTurma", 'status', m."StatusMatricula", 'entrada', m."DataEntrada") order by m."DataEntrada" desc nulls last), '[]')
                from matriculas m left join cursos c on c."IDCurso" = m."IDCurso" where m."IDAluno" = a."IDAluno"),
      '_contratos', (select count(*) from contratos_financeiros k where k."IDAluno" = a."IDAluno"), '_titulos', (select count(*) from titulos_financeiros k where k."IDAluno" = a."IDAluno"),
      '_movs', (select count(*) from movimentacoes k where k."IDAluno" = a."IDAluno")) order by a.created_at) from alunos a where a."IDAluno" = any(p_ids))) into r;
  return r;
end $function$
;

CREATE OR REPLACE FUNCTION public.cora_aluno_mesclas_lista(p_aluno text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not (select portal_tem('educacional.alunos_editar')) then raise exception 'Sem permissão para mesclar alunos.'; end if;
  return (select coalesce(jsonb_agg(z), '[]') from (select m.id, m.ficou, m.saiu, m.nome, m.em, coalesce(u.nome, m.por) por, m.desfeita_em, m.antes_saiu ->> 'CPF' cpf, m.antes_saiu ->> 'Email' email,
      (select coalesce(sum((x ->> 'n')::int), 0) from jsonb_array_elements(m.mexidas) x where x ->> 't' in ('matriculas')) matriculas
    from cora_aluno_mesclas m left join portal_usuarios u on lower(u.email) = m.por where p_aluno is null or m.ficou = p_aluno order by m.id desc limit 200) z);
end $function$
;

CREATE OR REPLACE FUNCTION public.cora_aluno_nao_repetido(p_ids text[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not (select portal_tem('educacional.alunos_editar')) then raise exception 'Sem permissão para mesclar alunos.'; end if;
  insert into cora_aluno_distintos (a, b, por) select x, y, lower(auth.jwt() ->> 'email') from unnest(p_ids) x, unnest(p_ids) y where x < y on conflict do nothing;
end $function$
;

CREATE OR REPLACE FUNCTION public.cora_alunos_repetidos(p_id text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r jsonb;
begin
  if not (select portal_tem('educacional.alunos_editar')) then raise exception 'Sem permissão para mesclar alunos.'; end if;
  with a as materialized (
    select "IDAluno" id, translate(lower(regexp_replace(btrim("NomeCompleto"), '\s+', ' ', 'g')), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc') nome,
      cora_cpfs(coalesce("CPF", '') || ';' || coalesce("CPFsAlternativos", '')) cpfs, cora_aluno_emails("Email", "EmailMoodle", "EmailsAlternativos") emails,
      right(nullif(regexp_replace(coalesce("DDD Telefone", '') || coalesce("Telefone", ''), '\D', '', 'g'), ''), 8) tel, "DataNasc" nasc, nullif(btrim("IDMoodleUsuario"), '') mo
    from alunos),
  n as (select *, split_part(nome, ' ', 1) p1 from a),
  c as (select id, p1, unnest(cpfs) v from n), e as (select id, p1, unnest(emails) v from n),
  p as (
    select x.id a, y.id b, 'mesmo CPF' m, true f from c x join c y on x.v = y.v and x.id < y.id
    union select x.id, y.id, 'mesmo e-mail', true from e x join e y on x.v = y.v and x.p1 = y.p1 and x.id < y.id where x.v like '%@%'
    union select x.id, y.id, 'mesma conta no Moodle', true from n x join n y on x.mo = y.mo and x.p1 = y.p1 and x.id < y.id where x.mo ~ '^\d+$'
    union select x.id, y.id, 'mesmo nome', false from n x join n y on x.nome = y.nome and x.id < y.id where x.nome like '% %'
    union select x.id, y.id, 'mesmo telefone', true from n x join n y on x.tel = y.tel and x.p1 = y.p1 and x.id < y.id where length(x.tel) = 8
    union select x.id, y.id, 'mesmo nascimento', true from n x join n y on x.nome = y.nome and x.nasc = y.nasc and x.id < y.id),
  g as (select a, b, jsonb_agg(m order by m) m, bool_or(f) f from p where not exists (select 1 from cora_aluno_distintos d where d.a = p.a and d.b = p.b) group by a, b),
  s as (select * from g where p_id is null or a = p_id or b = p_id),
  ids as (select a id from s union select b from s)
  select jsonb_build_object('pares', coalesce((select jsonb_agg(jsonb_build_object('a', a, 'b', b, 'm', m, 'f', f)) from s), '[]'),
    'alunos', coalesce((select jsonb_object_agg(l."IDAluno", jsonb_build_object('nome', l."NomeCompleto", 'cpf', l."CPF", 'cpf_ok', cora_cpf_ok(l."CPF"), 'email', l."Email",
        'tel', concat_ws(' ', nullif(l."DDD Telefone", ''), nullif(l."Telefone", '')), 'criado', l.created_at,
        'mats', (select count(*) from matriculas m where m."IDAluno" = l."IDAluno"), 'ativas', (select count(*) from matriculas m where m."IDAluno" = l."IDAluno" and m."StatusMatricula" = 'Ativa'),
        'contratos', (select count(*) from contratos_financeiros k where k."IDAluno" = l."IDAluno"))) from alunos l join ids on ids.id = l."IDAluno"), '{}')) into r;
  return r;
end $function$
;

CREATE OR REPLACE FUNCTION public.cora_cpf_ok(p text)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
declare c text := regexp_replace(coalesce(p, ''), '\D', '', 'g'); s int; n int; i int;
begin
  if length(c) <> 11 or c ~ '^(\d)\1{10}$' then return false; end if;
  for n in 9..10 loop
    s := 0; for i in 1..n loop s := s + substr(c, i, 1)::int * (n + 2 - i); end loop;
    if (s * 10 % 11) % 10 <> substr(c, n + 1, 1)::int then return false; end if;
  end loop;
  return true;
end $function$
;

CREATE OR REPLACE FUNCTION public.cora_cpfs(p text)
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  select coalesce(array_agg(distinct d), '{}') from (select regexp_replace(x, '\D', '', 'g') d from unnest(regexp_split_to_array(coalesce(p, ''), '[;,]')) x) z where length(d) = 11 and d !~ '^(\d)\1{10}$' $function$
;

revoke execute on function public.cora_alunos_repetidos(text), public.cora_aluno_mesclar_previa(text[]), public.cora_aluno_mesclar(text, text[], jsonb, text[]), public.cora_aluno_desmesclar(bigint), public.cora_aluno_mesclas_lista(text), public.cora_aluno_nao_repetido(text[]), public.cora_aluno_atual(text) from anon, public;
grant execute on function public.cora_alunos_repetidos(text), public.cora_aluno_mesclar_previa(text[]), public.cora_aluno_mesclar(text, text[], jsonb, text[]), public.cora_aluno_desmesclar(bigint), public.cora_aluno_mesclas_lista(text), public.cora_aluno_nao_repetido(text[]), public.cora_aluno_atual(text) to authenticated;
