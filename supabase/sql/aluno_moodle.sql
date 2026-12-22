-- Tudo do aluno no Moodle, para a ficha do aluno (detalhe da matrícula) e o detalhe das movimentações.
-- Usuário do Moodle: alunos.IDMoodleUsuario, EmailMoodle ou Email (moodle_usuarios).
-- Cursos: moodle_inscricoes (todas as inscrições, espelho a cada 3 h pelo fluxo h661qmdiN7fps01r) + moodle_cursos/categorias.
-- Cada curso é ligado às matrículas do aluno pelo engajamento (engajamento_moodle_cursos) ou pelo mapeamento das integrações
-- (cora_integracoes.IDMoodle da turma, ou do curso quando a linha não tem turma). Coortes: moodle_coorte_membros.
create or replace function public.aluno_moodle(p_id text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare a record; v_us int[]; r jsonb;
begin
  if not (portal_tem('educacional.alunos') or portal_tem('educacional.relacionamento') or portal_tem('educacional.moodle')) then
    raise exception 'sem permissão';
  end if;
  select * into a from alunos where "IDAluno" = p_id;
  if not found then return null; end if;
  select array_agg(distinct u.id) into v_us from moodle_usuarios u
   where (a."IDMoodleUsuario" ~ '^\d{1,9}$' and u.id = a."IDMoodleUsuario"::int)
      or (coalesce(a."EmailMoodle", '') <> '' and lower(u.email) = lower(trim(a."EmailMoodle")))
      or (coalesce(a."Email", '') <> '' and lower(u.email) = lower(trim(a."Email")));
  if v_us is null and a."IDMoodleUsuario" ~ '^\d{1,9}$' then v_us := array[a."IDMoodleUsuario"::int]; end if;

  with mapa as (   -- cursos do Moodle de cada matrícula pelo mapeamento das integrações
    select m."IDMatrícula" mat, x::int curso
      from matriculas m
      join cora_integracoes i on (coalesce(i.dados->>'IDTurma', '') <> '' and i.dados->>'IDTurma' = m."IDTurma")
                              or (coalesce(i.dados->>'IDTurma', '') = '' and i.dados->>'IDCurso' = m."IDCurso")
      cross join lateral regexp_split_to_table(coalesce(i.dados->>'IDMoodle', ''), '\s*[,;]\s*') x
     where m."IDAluno" = p_id and x ~ '^\d{1,9}$'
    union
    select e."IDMatrícula", e."IDMoodleCurso"::text::int from engajamento_moodle_cursos e
     where e."IDAluno" = p_id and e."IDMoodleCurso"::text ~ '^\d{1,9}$' and coalesce(e."IDMatrícula", '') <> ''
  ),
  ins as (select i.* from moodle_inscricoes i where i.usuario_id = any(coalesce(v_us, '{}')))
  select jsonb_build_object(
    'usuarios', coalesce((select jsonb_agg(jsonb_build_object('id', u.id, 'nome', u.nome, 'email', u.email, 'suspenso', u.suspenso, 'ultimo_acesso', u.ultimo_acesso)) from moodle_usuarios u where u.id = any(coalesce(v_us, '{}'))), '[]'),
    'id_no_cadastro', a."IDMoodleUsuario",
    'sincronizado', (select rodou_em from moodle_sync where parte = 'inscricoes' and ok),
    'coortes', coalesce((select jsonb_agg(distinct jsonb_build_object('id', c.id, 'nome', c.nome)) from moodle_coorte_membros cm join moodle_coortes c on c.id = cm.coorte_id where cm.usuario_id = any(coalesce(v_us, '{}'))), '[]'),
    'cursos', coalesce((select jsonb_agg(jsonb_build_object(
        'id', i.curso_id, 'nome', coalesce(c.nome, 'Curso ' || i.curso_id), 'categoria', cat.caminho, 'visivel', c.visivel, 'excluido', c.excluido,
        'papeis', i.papeis, 'ultimo_acesso', i.ultimo_acesso, 'situacao', i.situacao, 'visto_em', i.primeiro_visto, 'removido_em', i.removido_em, 'suspensa_em', i.suspensa_em,
        'progresso', (select max(e."PercentualConclusao"::text::numeric) from engajamento_moodle_cursos e where e."IDAluno" = p_id and e."IDMoodleCurso"::text = i.curso_id::text and e."PercentualConclusao"::text ~ '^[\d.]+$'),
        'mats', (select coalesce(jsonb_agg(distinct mp.mat), '[]') from mapa mp where mp.curso = i.curso_id)
      ) order by (i.situacao = 'removida'), i.ultimo_acesso desc nulls last, c.nome) from ins i left join moodle_cursos c on c.id = i.curso_id left join moodle_categorias cat on cat.id = c.categoria_id), '[]'),
    -- cursos que o mapeamento diz que as matrículas deveriam ter e o aluno não está inscrito
    'faltando', coalesce((select jsonb_agg(jsonb_build_object('mat', mp.mat, 'id', mp.curso, 'nome', coalesce(c.nome, 'Curso ' || mp.curso)))
        from mapa mp left join moodle_cursos c on c.id = mp.curso
       where not exists (select 1 from ins where ins.curso_id = mp.curso and ins.situacao <> 'removida') and coalesce(c.excluido, false) = false), '[]')
  ) into r;
  return r;
end $$;
revoke execute on function public.aluno_moodle(text) from anon, public;
grant execute on function public.aluno_moodle(text) to authenticated;
