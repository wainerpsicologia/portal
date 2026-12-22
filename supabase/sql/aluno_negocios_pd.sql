-- Negócios do Pipedrive de um aluno, para a ficha do aluno (Matrículas e detalhe da matrícula).
-- Fonte: pd_negocios_origem (espelho dos negócios do Pipedrive, sincronizado pelo n8n; sem leitura direta).
-- Acha a pessoa do Pipedrive por: negócios já ligados ao aluno (código da matrícula MT9P<negócio>, contrato, movimentação, ZapSign, e-mails),
-- pessoa já ligada (ZapSign, e-mails, liberações do Moodle), CPF/e-mail em pd_dup_base e telefone (DDD + 8 últimos dígitos).
-- Devolve {negocios:[...], titulos:[{mat, turma:[...], curso:[...]}]}; o casamento negócio ↔ matrícula é feito na tela
-- (vínculo explícito primeiro; depois título do negócio = TítuloPipedrive da turma/curso no mapeamento das integrações).
create or replace function public.aluno_negocios_pd(p_id text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  a record; v_cpf text; v_fone text; v_email text;
  v_deals bigint[]; v_pessoas bigint[]; r jsonb;
begin
  if not (portal_tem('educacional.alunos') or portal_tem('educacional.relacionamento')) then
    raise exception 'sem permissão';
  end if;
  select * into a from alunos where "IDAluno" = p_id;
  if not found then return jsonb_build_object('negocios', '[]'::jsonb, 'titulos', '[]'::jsonb); end if;
  v_cpf := nullif(regexp_replace(coalesce(a."CPF", ''), '\D', '', 'g'), '');
  if length(v_cpf) <> 11 then v_cpf := null; end if;
  v_email := nullif(lower(trim(coalesce(a."Email", ''))), '');
  v_fone := regexp_replace(coalesce(a."DDD Telefone", '') || coalesce(a."Telefone", ''), '\D', '', 'g');
  v_fone := case when length(v_fone) >= 10 then left(v_fone, 2) || right(v_fone, 8) else null end;

  -- negócios ligados ao aluno nas outras bases
  select array_agg(distinct d) into v_deals from (
    select nullif(regexp_replace(coalesce(c."IDNegocioPipedrive"::text, ''), '\D', '', 'g'), '')::bigint d from contratos_financeiros c where c."IDAluno" = p_id
    union select (regexp_match(m."IDMatrícula", '^MT9P(\d+)'))[1]::bigint from matriculas m where m."IDAluno" = p_id
    union select pd_deal_id from cora_mov_pedidos where id_aluno = p_id
    union select pd_novo_deal_id from cora_mov_pedidos where id_aluno = p_id
    union select nullif(regexp_replace(coalesce(x."IDNegocioPipedrive"::text, ''), '\D', '', 'g'), '')::bigint from documentos_legais x where x."IDAluno" = p_id
    union select nullif(regexp_replace(coalesce(e.pipedrive_negocio_id::text, ''), '\D', '', 'g'), '')::bigint from envios_email e where e.id_aluno = p_id
  ) s where d is not null;

  -- pessoas do Pipedrive deste aluno
  select array_agg(distinct pp) into v_pessoas from (
    select person_id pp from pd_negocios_origem where id = any(coalesce(v_deals, '{}'))
    union select nullif(regexp_replace(coalesce(x."IDPessoaPipedrive"::text, ''), '\D', '', 'g'), '')::bigint from documentos_legais x where x."IDAluno" = p_id
    union select nullif(regexp_replace(coalesce(e.pipedrive_pessoa_id::text, ''), '\D', '', 'g'), '')::bigint from envios_email e where e.id_aluno = p_id
    union select nullif(regexp_replace(coalesce(l.pipedrive_pessoa_id::text, ''), '\D', '', 'g'), '')::bigint from moodle_liberacoes l where l.id_aluno = p_id or l.cora_id_aluno = p_id
    union select b.id from pd_dup_base b where v_cpf is not null and b.cpf = v_cpf
    union select b.id from pd_dup_base b where v_email is not null and v_email = any(b.emails)
  ) s where pp is not null;

  select jsonb_build_object(
    'negocios', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', n.id, 'titulo', n.titulo, 'status', n.status, 'valor', n.valor, 'dono', n.dono, 'pipeline_id', n.pipeline_id,
        'add_time', n.add_time, 'won_time', n.won_time, 'lost_time', n.lost_time, 'pessoa', n.pessoa,
        'motivo_perda', (select dn.lost_reason from dist_negocios dn where dn.id = n.id),
        'por_telefone', not (n.id = any(coalesce(v_deals, '{}')) or n.person_id = any(coalesce(v_pessoas, '{}'))),
        'mats', (select coalesce(jsonb_agg(distinct m), '[]') from (
                   select c."IDMatrícula" m from contratos_financeiros c where c."IDAluno" = p_id and regexp_replace(coalesce(c."IDNegocioPipedrive"::text, ''), '\D', '', 'g') = n.id::text
                   union select m2."IDMatrícula" from matriculas m2 where m2."IDAluno" = p_id and (regexp_match(m2."IDMatrícula", '^MT9P(\d+)'))[1] = n.id::text
                   union select id_matricula from cora_mov_pedidos where id_aluno = p_id and pd_deal_id = n.id
                   union select id_mat_nova from cora_mov_pedidos where id_aluno = p_id and pd_novo_deal_id = n.id
                   union select x."IDMatrícula" from documentos_legais x where x."IDAluno" = p_id and regexp_replace(coalesce(x."IDNegocioPipedrive"::text, ''), '\D', '', 'g') = n.id::text) q where m is not null)
      ) order by coalesce(n.won_time, n.add_time) desc)
      from pd_negocios_origem n
      where n.status <> 'deleted' and (
        n.id = any(coalesce(v_deals, '{}')) or n.person_id = any(coalesce(v_pessoas, '{}'))
        or (v_fone is not null and coalesce(array_length(v_pessoas, 1), 0) = 0 and n.fones @> array[v_fone]))
    ), '[]'::jsonb),
    'titulos', coalesce((
      select jsonb_agg(jsonb_build_object('mat', m."IDMatrícula",
        'turma', (select coalesce(jsonb_agg(distinct x.dados->>'TítuloPipedrive'), '[]') from cora_integracoes x where m."IDTurma" is not null and x.dados->>'IDTurma' = m."IDTurma" and coalesce(x.dados->>'TítuloPipedrive', '') <> ''),
        'curso', (select coalesce(jsonb_agg(distinct x.dados->>'TítuloPipedrive'), '[]') from cora_integracoes x where x.dados->>'IDCurso' = m."IDCurso" and coalesce(x.dados->>'TítuloPipedrive', '') <> '')))
      from matriculas m where m."IDAluno" = p_id), '[]'::jsonb)
  ) into r;
  return r;
end $$;
revoke execute on function public.aluno_negocios_pd(text) from anon, public;
grant execute on function public.aluno_negocios_pd(text) to authenticated;
