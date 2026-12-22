-- =====================================================================
-- Fluxos do n8n sem a planilha do CORA e sem o AppSheet (22/12/2026)
-- Funções só do n8n (service role) que devolvem os dados no formato que cada fluxo já esperava.
-- =====================================================================

-- Contratos financeiros: recebe o mesmo corpo da API do AppSheet {Action, Rows} e devolve {Rows}.
create or replace function public.cora_n8n_contratos(p_corpo jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_acao text := coalesce(p_corpo->>'Action', ''); r jsonb; rl jsonb; k text; v jsonb; tipo text; colinfo jsonb; cols text[]; saida jsonb := '[]'; linha jsonb; v_id text;
begin
  if v_acao = 'Find' then return jsonb_build_object('Rows', '[]'::jsonb); end if; -- item que não é contrato: só mantém a ordem do fluxo
  if v_acao not in ('Add', 'Edit') then raise exception 'ACAO_INVALIDA: %', v_acao; end if;
  select jsonb_object_agg(column_name, data_type) into colinfo from information_schema.columns
    where table_schema = 'public' and table_name = 'contratos_financeiros' and column_name not in ('created_at', 'updated_at');
  for r in select * from jsonb_array_elements(coalesce(p_corpo->'Rows', '[]'::jsonb)) loop
    v_id := btrim(coalesce(r->>'IDContrato', ''));
    if v_id = '' then raise exception 'SEM_IDCONTRATO: nada foi gravado.'; end if;
    rl := '{}'::jsonb;
    for k, v in select * from jsonb_each(r) loop
      tipo := colinfo->>k;
      if tipo is null then raise exception 'COLUNA_DESCONHECIDA: % não existe em contratos_financeiros; nada foi gravado.', k; end if;
      if jsonb_typeof(v) = 'string' and btrim(v #>> '{}') = '' then v := 'null'::jsonb;
      elsif tipo = 'date' and (v #>> '{}') ~ '^\d{1,2}/\d{1,2}/\d{4}' then v := to_jsonb(to_char(to_date(substring(v #>> '{}' from '^\d{1,2}/\d{1,2}/\d{4}'), 'DD/MM/YYYY'), 'YYYY-MM-DD'));
      elsif tipo = 'text' and jsonb_typeof(v) in ('number', 'boolean') then v := to_jsonb(v #>> '{}');
      end if;
      rl := rl || jsonb_build_object(k, v);
    end loop;
    select array_agg(x) into cols from jsonb_object_keys(rl) x;
    linha := null;
    if v_acao = 'Add' then
      execute format('insert into contratos_financeiros (%1$s) select %1$s from jsonb_populate_record(null::contratos_financeiros, $1) returning to_jsonb(contratos_financeiros)',
        (select string_agg(format('%I', c), ', ') from unnest(cols) c)) into linha using rl;
    else
      cols := array_remove(cols, 'IDContrato');
      if cardinality(cols) = 0 then raise exception 'EDIT_VAZIO: contrato % sem campos.', v_id; end if;
      execute format('update contratos_financeiros t set (%1$s) = (select %1$s from (select (jsonb_populate_record(null::contratos_financeiros, $1)).*) p) where t."IDContrato" = $2 returning to_jsonb(t)',
        (select string_agg(format('%I', c), ', ') from unnest(cols) c)) into linha using rl, v_id;
      if linha is null then raise exception 'CONTRATO_NAO_ENCONTRADO: %', v_id; end if;
    end if;
    saida := saida || jsonb_build_array(linha);
  end loop;
  return jsonb_build_object('Rows', saida);
end $$;

-- Nomes das colunas, no formato da leitura da linha 1 de uma aba (values) e do batchGet (valueRanges)
create or replace function public.cora_n8n_cabecalho(p_tabela text) returns jsonb
language sql stable security definer set search_path = public as $$
  with c as (select coalesce(jsonb_agg(column_name order by ordinal_position), '[]'::jsonb) h from information_schema.columns
    where table_schema = 'public' and table_name = p_tabela and exists (select 1 from cora_dono d where d.tabela = p_tabela)
      and column_name !~ '_texto$' and column_name not in ('created_at', 'updated_at', 'atualizado_em', 'atualizado_por'))
  select jsonb_build_object('values', jsonb_build_array(h), 'valueRanges', jsonb_build_array(jsonb_build_object('values', jsonb_build_array(h)))) from c
$$;

-- Alunos e matrículas que cada fluxo do Moodle usa: só as colunas e as linhas necessárias (economiza tráfego)
create or replace function public.cora_n8n_moodle_base(p_tabela text, p_uso text) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if p_uso not in ('engajamento', 'documentacao', 'vinculo') or p_tabela not in ('alunos', 'matriculas') or (p_uso = 'vinculo' and p_tabela = 'matriculas') then
    raise exception 'USO_INVALIDO: % / %', p_tabela, p_uso; end if;
  if p_uso = 'vinculo' then
    return (select coalesce(json_agg(json_build_object('IDAluno', "IDAluno", 'Email', "Email", 'IDMoodleUsuario', '', 'StatusSyncMoodle', coalesce("StatusSyncMoodle", '')) order by created_at, "IDAluno"), '[]'::json)
      from alunos where btrim(coalesce("IDMoodleUsuario", '')) = '' and "Email" like '%@%');
  end if;
  if p_tabela = 'matriculas' then
    return (select coalesce(json_agg(json_build_object('IDMatrícula', m."IDMatrícula", 'IDAluno', m."IDAluno", 'IDCurso', m."IDCurso", 'IDTurma', coalesce(m."IDTurma", ''), 'StatusMatricula', m."StatusMatricula") order by m.created_at, m."IDMatrícula"), '[]'::json)
      from matriculas m where case when p_uso = 'engajamento'
        then btrim(m."StatusMatricula") = 'Ativa' and btrim(m."IDTurma") in (select btrim(p."IDTurma") from cora_programas_moodle p where upper(btrim(p."Ativo")) = 'SIM')
        else btrim(m."StatusMatricula") in ('Ativa', 'Concluída', 'Concluida') and btrim(m."IDCurso") in (select btrim(d."IDCurso") from cora_doc_moodle_cursos d where upper(btrim(d."Ativo")) = 'SIM') end);
  end if;
  return (select coalesce(json_agg(json_build_object('IDAluno', a."IDAluno", 'NomeCompleto', coalesce(a."NomeCompleto", ''), 'CPF', coalesce(a."CPF", ''), 'Email', coalesce(a."Email", ''), 'IDMoodleUsuario', coalesce(a."IDMoodleUsuario", '')) order by a.created_at, a."IDAluno"), '[]'::json)
    from alunos a where case when p_uso = 'engajamento'
      then a."IDAluno" in (select m."IDAluno" from matriculas m where btrim(m."StatusMatricula") = 'Ativa' and btrim(m."IDTurma") in (select btrim(p."IDTurma") from cora_programas_moodle p where upper(btrim(p."Ativo")) = 'SIM'))
      else btrim(coalesce(a."IDMoodleUsuario", '')) <> '' or a."IDAluno" in (select m."IDAluno" from matriculas m where btrim(m."IDCurso") in (select btrim(d."IDCurso") from cora_doc_moodle_cursos d where upper(btrim(d."Ativo")) = 'SIM')) end);
end $$;

-- IDAluno × e-mail em duas colunas (formato do batchGet em colunas), para o e-mail do código do Laboratório.
-- E-mail repetido em dois cadastros: vem primeiro quem tem matrícula ativa na Pós em TCC.
create or replace function public.cora_n8n_alunos_email() returns jsonb
language sql stable security definer set search_path = public as $$
  with a as (select "IDAluno" id, "Email" em, row_number() over (order by exists (select 1 from matriculas m where m."IDAluno" = al."IDAluno" and m."IDCurso" = 'PTCC' and m."StatusMatricula" = 'Ativa') desc, created_at, "IDAluno") n
    from alunos al where "Email" like '%@%')
  select jsonb_build_object('valueRanges', jsonb_build_array(
    jsonb_build_object('values', jsonb_build_array('["IDAluno"]'::jsonb || coalesce(jsonb_agg(id order by n), '[]'::jsonb))),
    jsonb_build_object('values', jsonb_build_array('["Email"]'::jsonb || coalesce(jsonb_agg(em order by n), '[]'::jsonb))))) from a
$$;

-- Movimentações vindas do Sophia: o fluxo já atualizou a matrícula (e criou a de destino na transferência),
-- então cada movimentação entra marcada como processada, para a regra cora_mov_aplicar não repetir a ação.
create or replace function public.cora_n8n_sophia_movimentacoes(p_cabecalho jsonb, p_linhas jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare v_rows jsonb;
begin
  select coalesce(jsonb_agg(o), '[]'::jsonb) into v_rows from (
    select (select jsonb_object_agg(h.nome, l.val->(h.ord::int - 1)) from jsonb_array_elements_text(p_cabecalho) with ordinality h(nome, ord)
            where coalesce(l.val->>(h.ord::int - 1), '') <> '') o
    from jsonb_array_elements(coalesce(p_linhas, '[]'::jsonb)) l(val)) x where coalesce(o->>'IDMovimentacao', '') <> '';
  insert into cora_mov_processadas (assinatura, id_movimentacao, matricula, resultado, mensagem)
    select (o->>'IDMovimentacao') || '|' || coalesce(o->>'TipoMovimentacao', '') || '|' || coalesce(o->>'StatusSolicitacao', '') || '|' || coalesce(o->>'Solucao_RT', ''),
      o->>'IDMovimentacao', o->>'Matricula', 'sophia', 'Matrícula já atualizada pelo fluxo do Sophia'
    from jsonb_array_elements(v_rows) o on conflict do nothing;
  return cora_n8n_gravar('movimentacoes', v_rows, 'n8n-sophia');
end $$;

revoke execute on function public.cora_n8n_contratos(jsonb), public.cora_n8n_cabecalho(text), public.cora_n8n_moodle_base(text, text), public.cora_n8n_alunos_email(), public.cora_n8n_sophia_movimentacoes(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.cora_n8n_contratos(jsonb), public.cora_n8n_cabecalho(text), public.cora_n8n_moodle_base(text, text), public.cora_n8n_alunos_email(), public.cora_n8n_sophia_movimentacoes(jsonb, jsonb) to service_role;

-- Cursos e coortes novos do Moodle também aparecem em cora_abas (listas e conferência do Mapeamento)
create or replace trigger z_cora_abas_refletir after insert or delete or update on public.cora_cursos_moodle for each row execute function public.cora_abas_refletir();
create or replace trigger z_cora_abas_refletir after insert or delete or update on public.cora_coortes_moodle for each row execute function public.cora_abas_refletir();
