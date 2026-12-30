-- Pendências da migração v4 (30/12/2026): filtro por turma.
-- A turma de cada caso vem do contrato do caso (id_contrato) ou, quando o caso é um título, do contrato desse título.
-- mig_pendencias_resumo e mig_pendencias_lista ganham p_turma; o resumo devolve também a lista de turmas com casos em análise.

create or replace function public.mig_pendencia_turma(p_contrato text, p_chave text) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select c."IDTurma" from contratos_financeiros c where c."IDContrato" = p_contrato and coalesce(c."IDTurma",'') <> ''),
    (select c."IDTurma" from titulos_financeiros t join contratos_financeiros c on c."IDContrato" = t."IDContrato" where t."IDTitulo" = p_chave and coalesce(c."IDTurma",'') <> '' limit 1),
    (select c."IDTurma" from titulos_quitados t join contratos_financeiros c on c."IDContrato" = t."IDContrato" where t."IDTitulo" = p_chave and coalesce(c."IDTurma",'') <> '' limit 1))
$$;
revoke execute on function public.mig_pendencia_turma(text, text) from anon, public;

-- Chave do CASO: aluno + contrato; sem aluno, o pagador escrito no detalhe ("cadastro no CORA: Nome"),
-- ou a série de parcelas do Sophia (número do título menos o número da parcela), ou o contrato, ou o próprio título.
create or replace function public.mig_pendencia_caso(p_aluno text, p_contrato text, p_chave text, p_detalhe text) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(
    nullif(p_aluno,'') || '|' || coalesce(p_contrato,''),
    'p:' || lower(trim(substring(p_detalhe from 'cadastro no CORA: ([^,·]+)'))),
    (select 'sophia:' || (t."NumeroTituloSophia"::bigint - t."NumeroParcela"::bigint) || ':' || coalesce(t."TotalParcelas"::text,'')
       from titulos_financeiros t where t."IDTitulo" = p_chave and p_chave like 'SOPHIA-%' and t."NumeroTituloSophia" ~ '^\d+$' and t."NumeroParcela" is not null),
    'c:' || nullif(p_contrato,''),
    p_chave)
$$;
revoke execute on function public.mig_pendencia_caso(text,text,text,text) from anon, public;

drop function if exists public.mig_pendencias_resumo(text);
-- Contagem por CASO (pessoa + contrato), não por parcela: n/abertos = casos; parcelas/parcelas_abertas = linhas.
create or replace function public.mig_pendencias_resumo(p_curso text default '', p_turma text default '')
returns jsonb language plpgsql security definer set search_path = public as $function$
declare r jsonb; cs jsonb; ts jsonb;
begin
  if not (fin_contratos_pode() or portal_tem('financeiro.migracao')) then raise exception 'Seu acesso não inclui as pendências da migração.'; end if;
  create temporary table if not exists _mig_b2 on commit drop as select b.*, null::text turma, null::text caso, null::boolean ab from mig_pendencias_base() b limit 0;
  truncate _mig_b2;
  insert into _mig_b2 select b.*, mig_pendencia_turma(b.id_contrato, b.chave), mig_pendencia_caso(b.id_aluno, b.id_contrato, b.chave, b.detalhe),
         coalesce(n2.situacao,'Em análise') = 'Em análise'
  from mig_pendencias_base() b left join mig_pendencias_notas n2 on n2.tipo = b.tipo and n2.chave = b.chave;
  select coalesce(jsonb_object_agg(tipo, jsonb_build_object('n', n, 'v', v, 'abertos', ab, 'v_abertos', vab, 'parcelas', np, 'parcelas_abertas', npa)), '{}') into r from (
    select b.tipo, count(distinct b.caso) n, coalesce(sum(b.valor),0) v, count(distinct b.caso) filter (where b.ab) ab,
           coalesce(sum(b.valor) filter (where b.ab),0) vab, count(*) np, count(*) filter (where b.ab) npa
    from _mig_b2 b
    where (coalesce(p_curso,'') = '' or coalesce(b.curso,'(sem produto)') = p_curso)
      and (coalesce(p_turma,'') = '' or coalesce(b.turma,'(sem turma)') = p_turma) group by 1) x;
  select coalesce(jsonb_agg(jsonb_build_object('curso', y.k, 'nome', coalesce(cu."NomeCurso", case when y.k = '(sem produto)' then 'Sem produto' else y.k end), 'abertos', y.ab) order by y.ab desc), '[]') into cs from (
    select coalesce(b.curso,'(sem produto)') k, count(distinct b.tipo || b.caso) filter (where b.ab) ab from _mig_b2 b group by 1) y
    left join cursos cu on cu."IDCurso" = y.k where y.ab > 0;
  -- turmas de todos os produtos (a tela filtra pelo produto escolhido antes de aplicar)
  select coalesce(jsonb_agg(jsonb_build_object('turma', y.k, 'nome', case when y.k = '(sem turma)' then 'Sem turma' else coalesce(nullif(tu."NomeExibicao",''), tu."NomeTurma", y.k) end,
           'curso', coalesce(cu."NomeCurso", tu."IDCurso", 'Sem produto'), 'cod_curso', y.c, 'abertos', y.ab) order by coalesce(cu."NomeCurso", 'zz'), coalesce(nullif(tu."NomeExibicao",''), tu."NomeTurma", y.k)), '[]') into ts from (
    select coalesce(b.turma,'(sem turma)') k, coalesce(b.curso,'(sem produto)') c, count(distinct b.tipo || b.caso) filter (where b.ab) ab from _mig_b2 b group by 1, 2) y
    left join turmas tu on tu."IDTurma" = y.k left join cursos cu on cu."IDCurso" = tu."IDCurso" where y.ab > 0;
  return jsonb_build_object('tipos', r, 'cursos', cs, 'turmas', ts, 'pode_editar', fin_contratos_admin(), 'hoje', current_date,
    'foto', (select max(criado) from mig_pendencias_snap));
end $function$;

drop function if exists public.mig_pendencias_lista(text, text, text, integer, integer, text);
create or replace function public.mig_pendencias_lista(p_tipo text, p_busca text default '', p_situacao text default '', p_limite integer default 50, p_offset integer default 0, p_curso text default '', p_turma text default '')
returns jsonb language plpgsql stable security definer set search_path = public as $function$
declare r jsonb; q text := lower(trim(coalesce(p_busca,'')));
begin
  if not (fin_contratos_pode() or portal_tem('financeiro.migracao')) then raise exception 'Seu acesso não inclui as pendências da migração.'; end if;
  with base as materialized (
    select b.* from mig_pendencias_base() b where coalesce(p_tipo,'') = '' or b.tipo = p_tipo
  ), b0 as (
    select * from (
      select u1.*, mig_pendencia_turma(u1.id_contrato, u1.chave) id_turma from (
        select b.*, false saiu from base b
        union all
        select n.tipo, n.chave, n.dados->>'id_aluno', n.dados->>'id_contrato', (n.dados->>'valor')::numeric, n.dados->>'detalhe', null, n.dados->>'curso', true
        from mig_pendencias_notas n
        where n.situacao = 'Resolvido' and n.dados is not null and (coalesce(p_tipo,'') = '' or n.tipo = p_tipo)
          and not exists (select 1 from base b where b.tipo = n.tipo and b.chave = n.chave)
      ) u1 where coalesce(p_curso,'') = '' or coalesce(u1.curso,'(sem produto)') = p_curso
    ) u where coalesce(p_turma,'') = '' or coalesce(u.id_turma,'(sem turma)') = p_turma
  ), b as (
    select b0.*,
      coalesce(initcap(lower(trim(a."NomeCompleto"))), sn.nome,
        (select ac.nome from titulos_financeiros t2 join mig_asaas_cob ac on ac.chave_cora = t2."IDCobrancaAsaas" where t2."IDTitulo" = b0.chave limit 1),
        case when b0.tipo = 'titulo_sem_aluno' then b0.sugestao end) nome,
      a."CPF" cpf, a."Email" email,
      coalesce(cu."NomeCurso", cu2."NomeCurso") curso_nome, coalesce(nullif(tu."NomeExibicao",''), tu."NomeTurma") turma,
      coalesce(n.situacao, 'Em análise') situacao, n.nota, n.autor, n.quando, n.conferencia, n.conferencia_msg, n.conferencia_em,
      case when b0.chave ~ '^(SOPHIA|ASW|ASP|ASWW|ASL|PGM|PGP|PIX|WIX|HOT)-' then b0.chave end titulo, mig_pendencia_caso(b0.id_aluno, b0.id_contrato, b0.chave, b0.detalhe) caso
    from b0
    left join alunos a on a."IDAluno" = b0.id_aluno
    left join contratos_financeiros c on c."IDContrato" = b0.id_contrato
    left join cursos cu on cu."IDCurso" = c."IDCurso"
    left join turmas tu on tu."IDTurma" = b0.id_turma
    left join cursos cu2 on cu2."IDCurso" = b0.curso
    left join mig_pendencias_snap sn on sn.tipo = b0.tipo and sn.chave = b0.chave
    left join mig_pendencias_notas n on n.tipo = b0.tipo and n.chave = b0.chave
  ), f as (
    select *, (situacao = 'Em análise') ea, (situacao = 'Em análise' and coalesce(conferencia,'') = 'aberto') voltou from b where (p_situacao = '' or situacao = p_situacao)
      and (q = '' or lower(coalesce(nome,'')) like '%'||q||'%' or lower(chave) like '%'||q||'%' or lower(coalesce(detalhe,'')) like '%'||q||'%'
           or (length(regexp_replace(q,'\D','','g')) >= 5 and regexp_replace(coalesce(cpf,''),'\D','','g') like '%'||regexp_replace(q,'\D','','g')||'%'))
  ), pag as (select * from f order by voltou desc, ea desc, valor desc nulls last, nome, chave limit greatest(1, least(p_limite, 200)) offset greatest(0, p_offset))
  select jsonb_build_object('n', (select count(*) from f), 'casos', (select count(distinct caso) from f), 'v', (select coalesce(sum(valor),0) from f),
    'linhas', coalesce((select jsonb_agg((to_jsonb(pag) - 'curso' - 'curso_nome' - 'ea') || jsonb_build_object('curso', pag.curso_nome, 'cod_curso', pag.curso)
      order by pag.voltou desc, pag.ea desc, pag.valor desc nulls last, pag.nome, pag.chave) from pag), '[]')) into r;
  return r;
end $function$;

revoke execute on function public.mig_pendencias_resumo(text, text) from anon, public;
revoke execute on function public.mig_pendencias_lista(text, text, text, integer, integer, text, text) from anon, public;
grant execute on function public.mig_pendencias_resumo(text, text) to authenticated;
grant execute on function public.mig_pendencias_lista(text, text, text, integer, integer, text, text) to authenticated;
