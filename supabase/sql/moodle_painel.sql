-- Moodle › Painel de números: totais do espelho do Moodle (usuários, cursos, coortes, inscrições, acessos).
-- Lê só as tabelas moodle_* que os fluxos n8n já preenchem. Permissão: educacional.moodle.
create or replace function public.moodle_painel(p_dias int default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  d int := greatest(1, least(coalesce(p_dias, 30), 3650));
  corte timestamptz := now() - make_interval(days => d);
  r jsonb;
begin
  if not (select portal_tem('educacional.moodle')) then
    raise exception 'sem permissão';
  end if;

  with
  -- último acesso da pessoa = o mais recente entre o do usuário e o de cada curso (o de curso é lido de hora em hora)
  ia as (select usuario_id, max(ultimo_acesso) ua from moodle_inscricoes group by usuario_id),
  u as (select mu.id, mu.suspenso, greatest(mu.ultimo_acesso, ia.ua) ultimo_acesso from moodle_usuarios mu left join ia on ia.usuario_id = mu.id),
  desde as (select min(primeiro_visto) inicio from moodle_inscricoes),
  i as (select * from moodle_inscricoes where removido_em is null),
  ie as (select * from i where papeis ~ '(^|,)student(,|$)'),
  c as (select * from moodle_cursos where not coalesce(excluido, false)),
  co as (select * from moodle_coortes where not coalesce(excluida, false)),
  cora as (select distinct "IDMoodleUsuario" mid from alunos where coalesce("IDMoodleUsuario", '') <> '')
  select jsonb_build_object(
    'dias', d,
    'usuarios', jsonb_build_object(
      'total', (select count(*) from u),
      'suspensos', (select count(*) from u where suspenso),
      'nunca', (select count(*) from u where ultimo_acesso is null),
      'acessaram', (select count(*) from u where ultimo_acesso >= corte),
      'hoje', (select count(*) from u where ultimo_acesso >= date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'),
      'sem_inscricao', (select count(*) from u where not exists (select 1 from i where i.usuario_id = u.id)),
      'com_inscricao_ativa', (select count(distinct usuario_id) from ie where situacao = 'ativa'),
      'ligados_cora', (select count(*) from u where u.id::text in (select mid from cora)),
      'professores', (select count(distinct usuario_id) from i where papeis ~ '(teacher|editingteacher|manager)')),
    'cursos', jsonb_build_object(
      'total', (select count(*) from c),
      'visiveis', (select count(*) from c where visivel),
      'ocultos', (select count(*) from c where not visivel),
      'com_alunos', (select count(distinct curso_id) from ie where situacao = 'ativa'),
      'com_acesso', (select count(distinct curso_id) from ie where ultimo_acesso >= corte),
      'categorias', (select count(*) from moodle_categorias)),
    'coortes', jsonb_build_object(
      'total', (select count(*) from co),
      'visiveis', (select count(*) from co where visivel),
      'membros', (select count(*) from moodle_coorte_membros m where m.coorte_id in (select id from co)),
      'pessoas', (select count(distinct usuario_id) from moodle_coorte_membros m where m.coorte_id in (select id from co)),
      'vazias', (select count(*) from co where not exists (select 1 from moodle_coorte_membros m where m.coorte_id = co.id)),
      'ligadas_cursos', (select count(distinct coorte_id) from moodle_curso_coortes where ativo)),
    'inscricoes', jsonb_build_object(
      'total', (select count(*) from ie),
      'ativas', (select count(*) from ie where situacao = 'ativa'),
      'suspensas', (select count(*) from ie where situacao <> 'ativa'),
      'acessaram', (select count(*) from ie where ultimo_acesso >= corte),
      'ativas_sem_acesso', (select count(*) from ie where situacao = 'ativa' and (ultimo_acesso is null or ultimo_acesso < corte)),
      'nunca', (select count(*) from ie where situacao = 'ativa' and ultimo_acesso is null),
      'novas', (select count(*) from ie where primeiro_visto >= corte and primeiro_visto > (select inicio from desde) + interval '1 day'),
      'espelho_desde', (select inicio from desde)),
    'faixas', (select jsonb_agg(jsonb_build_object('rotulo', f.rotulo, 'n', f.n) order by f.ord) from (
        select 1 ord, 'Últimas 24 horas' rotulo, count(*) filter (where ultimo_acesso >= now() - interval '1 day') n from u
        union all select 2, '2 a 7 dias', count(*) filter (where ultimo_acesso < now() - interval '1 day' and ultimo_acesso >= now() - interval '7 days') from u
        union all select 3, '8 a 30 dias', count(*) filter (where ultimo_acesso < now() - interval '7 days' and ultimo_acesso >= now() - interval '30 days') from u
        union all select 4, '31 a 90 dias', count(*) filter (where ultimo_acesso < now() - interval '30 days' and ultimo_acesso >= now() - interval '90 days') from u
        union all select 5, '91 dias a 1 ano', count(*) filter (where ultimo_acesso < now() - interval '90 days' and ultimo_acesso >= now() - interval '365 days') from u
        union all select 6, 'Mais de 1 ano', count(*) filter (where ultimo_acesso < now() - interval '365 days') from u
        union all select 7, 'Nunca acessou', count(*) filter (where ultimo_acesso is null) from u) f),
    'cursos_top', (select coalesce(jsonb_agg(x order by (x->>'acessaram')::int desc, (x->>'ativas')::int desc), '[]') from (
        select jsonb_build_object('id', c.id, 'nome', c.nome, 'visivel', c.visivel,
          'ativas', count(*) filter (where ie.situacao = 'ativa'),
          'acessaram', count(*) filter (where ie.ultimo_acesso >= corte),
          'nunca', count(*) filter (where ie.situacao = 'ativa' and ie.ultimo_acesso is null),
          'ultimo', max(ie.ultimo_acesso)) x
        from c join ie on ie.curso_id = c.id
        group by c.id, c.nome, c.visivel
        having count(*) filter (where ie.situacao = 'ativa') > 0 or count(*) filter (where ie.ultimo_acesso >= corte) > 0) s),
    'coortes_top', (select coalesce(jsonb_agg(x order by (x->>'membros')::int desc), '[]') from (
        select jsonb_build_object('id', co.id, 'nome', co.nome, 'membros', count(m.usuario_id),
          'acessaram', count(*) filter (where uu.ultimo_acesso >= corte),
          'cursos', (select count(*) from moodle_curso_coortes cc where cc.coorte_id = co.id and cc.ativo)) x
        from co left join moodle_coorte_membros m on m.coorte_id = co.id left join u uu on uu.id = m.usuario_id
        group by co.id, co.nome) s),
    'pedidos', jsonb_build_object(
      'total', (select count(*) from moodle_pedidos where criado_em >= corte),
      'feitos', (select count(*) from moodle_pedidos where criado_em >= corte and status = 'feito'),
      'erros', (select count(*) from moodle_pedidos where criado_em >= corte and status = 'erro'),
      'fila', (select count(*) from moodle_pedidos where status in ('pendente', 'processando'))),
    'inconsistencias', (select count(*) from inc_itens it where not exists (select 1 from inc_analisados a where a.tipo = it.tipo and a.chave = it.chave)),
    'sync', (select coalesce(jsonb_agg(jsonb_build_object('parte', parte, 'ok', ok, 'itens', itens, 'rodou_em', rodou_em)), '[]') from moodle_sync)
  ) into r;
  return r;
end $$;

revoke execute on function public.moodle_painel(int) from public, anon;
grant execute on function public.moodle_painel(int) to authenticated;
