-- Financeiro › Pendências da migração CORA → Omie (financeiro/migracao/).
-- Junta, numa lista só, tudo o que impede ou distorce a carga no Omie, calculado ao vivo sobre a base:
-- contratos sem curso, títulos em aberto sem contrato (ou com contrato que não existe), contratos com saldo sem título,
-- contratos de aluno inexistente, CPF e endereço dos alunos que migram, saídas efetivadas não aplicadas,
-- assinaturas com acesso vencido, contratos em divergência, cancelados/trancados com parcelas futuras e turmas sem serviço do Omie.
-- Cada caso pode ser marcado (em análise, resolvido fora do CORA Wainer, não migra) em mig_pendencias_notas.
-- Gravações: mig_pendencia_marcar (nota) e mig_definir_curso (curso/turma de contrato sem curso), ambas com registro em mig_correcoes.
-- As exportações migracao_contratos_omie / migracao_titulos_omie só levam títulos com contrato: por isso esta lista existe.

-- registro de todas as correções da migração (com o antes, para desfazer por lote)
create table if not exists mig_correcoes (
  id bigserial primary key, quando timestamptz not null default now(), lote text not null, tabela text not null,
  chave text not null, acao text not null, antes jsonb, depois jsonb, motivo text
);
alter table mig_correcoes enable row level security;
drop policy if exists mig_correcoes_ler on mig_correcoes;
create policy mig_correcoes_ler on mig_correcoes for select to authenticated using ((select fin_contratos_admin()));

create table if not exists mig_pendencias_notas (
  tipo text not null, chave text not null,
  situacao text not null check (situacao in ('Em análise','Resolvido','Não migra')),
  nota text, autor text, quando timestamptz not null default now(),
  primary key (tipo, chave)
);
alter table mig_pendencias_notas enable row level security;
drop policy if exists mig_pendencias_notas_ler on mig_pendencias_notas;
create policy mig_pendencias_notas_ler on mig_pendencias_notas for select to authenticated using ((select fin_contratos_pode() or portal_tem('financeiro.migracao')));

-- CPF válido (dígitos verificadores)
create or replace function mig_cpf_ok(p text) returns boolean language sql immutable as $$
  with d as (select regexp_replace(coalesce(p,''),'\D','','g') d)
  select case when length(d) <> 11 or d ~ '^(\d)\1{10}$' then false else
    (select (sum(substr(d,i,1)::int*(11-i))*10)%11%10 from generate_series(1,9) i) = substr(d,10,1)::int and
    (select (sum(substr(d,i,1)::int*(12-i))*10)%11%10 from generate_series(1,10) i) = substr(d,11,1)::int end from d;
$$;

-- todos os casos, ao vivo (só leitura; uso interno das funções abaixo)
create or replace function mig_pendencias_base() returns table (tipo text, chave text, id_aluno text, id_contrato text, valor numeric, detalhe text, sugestao text)
language sql stable security definer set search_path = public as $$
  with abertos as (
    select t.* from titulos_financeiros t where t."SituacaoOriginal" in ('A receber','Vencido') and t."DataRecebimento" is null
  ), soma as (
    select "IDContrato", sum("ValorBruto") ab, count(*) filter (where "DataVencimento" > current_date) fut from abertos where coalesce("IDContrato",'') <> '' group by 1
  ), ctr as (
    select c.*, m."StatusMatricula" sm, coalesce(s.ab,0) ab, coalesce(s.fut,0) fut,
      (select count(*) from titulos_financeiros x where x."IDContrato" = c."IDContrato") ntit
    from contratos_financeiros c left join matriculas m on m."IDMatrícula" = c."IDMatrícula" left join soma s on s."IDContrato" = c."IDContrato"
  ), migra as (   -- contratos que migram (mesma regra do BPO, sem a parte de "movimento em 2026")
    select * from ctr where coalesce(sm, "StatusMatriculaCORA") in ('Ativa','Trancada') or ab > 0.009 or coalesce("ValorEmAberto",0) > 0.009
  ), alunos_migra as (
    select distinct a.* from alunos a join migra on migra."IDAluno" = a."IDAluno"
  ), mapa as (
    select distinct dados->>'IDTurma' turma from cora_integracoes where coalesce(dados->>'IDTurma','') <> '' and coalesce(dados->>'IDServicoOMIE','') <> ''
  )
  -- 1. contrato sem curso
  select 'contrato_sem_curso', c."IDContrato", c."IDAluno", c."IDContrato", c."ValorContratado",
    concat_ws(' · ', nullif(c."ItemVendido",''), 'matrícula ' || lower(coalesce(c.sm, c."StatusMatriculaCORA",'?')), case when c.ab > 0 then 'R$ ' || to_char(c.ab,'FM999G990D00') || ' em aberto' end),
    nullif(c."ItemVendido",'')
  from migra c where coalesce(c."IDCurso",'') = ''
  union all
  -- 2. título em aberto sem contrato (ou com contrato que não existe)
  select 'titulo_sem_contrato', t."IDTitulo", t."IDAluno", nullif(t."IDContrato",''), t."ValorBruto",
    concat_ws(' · ', t."Descricao", to_char(t."DataVencimento",'DD/MM/YYYY'), t."Origem", case when coalesce(t."IDContrato",'') <> '' then 'contrato ' || t."IDContrato" || ' não existe' end),
    null
  from abertos t where coalesce(t."IDContrato",'') = '' or not exists (select 1 from contratos_financeiros c where c."IDContrato" = t."IDContrato")
  union all
  -- 3. contrato com saldo e nenhum título (fora Hotmart, que vira OS)
  select 'contrato_sem_titulo', c."IDContrato", c."IDAluno", c."IDContrato", c."ValorEmAberto",
    concat_ws(' · ', nullif(c."ItemVendido",''), c."OrigemContrato", 'venda ' || to_char(c."DataVenda",'DD/MM/YYYY')), null
  from ctr c where c.ntit = 0 and coalesce(c."ValorEmAberto",0) > 0.009 and coalesce(c."OrigemContrato",'') not ilike '%hotmart%'
  union all
  -- 4. contrato de aluno que não existe
  select 'contrato_aluno_inexistente', c."IDContrato", c."IDAluno", c."IDContrato", c."ValorContratado", 'IDAluno ' || coalesce(c."IDAluno",'vazio') || ' não está na aba Alunos', null
  from ctr c where not exists (select 1 from alunos a where a."IDAluno" = c."IDAluno") and (c.ab > 0 or coalesce(c.sm,'') in ('Ativa','Trancada'))
  union all
  -- 5. CPF ausente ou inválido (aluno internacional não precisa)
  select 'cpf', a."IDAluno", a."IDAluno", null, null::numeric,
    case when regexp_replace(coalesce(a."CPF",''),'\D','','g') = '' then 'CPF ausente' else 'CPF inválido: ' || a."CPF" end, null
  from alunos_migra a where coalesce(a."AlunoInternacional"::text,'') not in ('Sim','true') and not mig_cpf_ok(a."CPF")
  union all
  -- 6. endereço ausente ou incompleto (o Omie não fatura)
  select 'endereco', a."IDAluno", a."IDAluno", null, null::numeric,
    case when coalesce(trim(a."Endereço"),'') = '' then 'Sem endereço'
      else 'Endereço incompleto: falta ' || concat_ws(', ',
        case when coalesce(trim(a."Cidade"),'') = '' then 'cidade' end,
        case when coalesce(trim(a."Estado"),'') !~ '^[A-Za-z]{2}$' then 'UF (2 letras)' end,
        case when length(regexp_replace(coalesce(a."CEP",''),'\D','','g')) <> 8 then 'CEP' end) end, null
  from alunos_migra a where coalesce(a."AlunoInternacional"::text,'') not in ('Sim','true')
    and (coalesce(trim(a."Endereço"),'') = '' or coalesce(trim(a."Cidade"),'') = '' or coalesce(trim(a."Estado"),'') !~ '^[A-Za-z]{2}$'
         or length(regexp_replace(coalesce(a."CEP",''),'\D','','g')) <> 8)
  union all
  -- 7. cancelamento/trancamento efetivado e matrícula ainda Ativa
  select 'saida_nao_aplicada', v."IDMovimentacao", m."IDAluno", (select c."IDContrato" from contratos_financeiros c where c."IDMatrícula" = m."IDMatrícula" limit 1), null::numeric,
    v."TipoMovimentacao" || ' efetivado em ' || coalesce(to_char(coalesce(v."DataCancelamento_C", v."DataTrancamento", v."DataSolicitacao"),'DD/MM/YYYY'),'?') || ' · matrícula ' || m."IDMatrícula" || ' Ativa'
      || coalesce(' · outras: ' || (select string_agg(v2."TipoMovimentacao" || ' ' || lower(v2."StatusSolicitacao"), ', ') from movimentacoes v2 where v2."Matricula" = v."Matricula" and v2."IDMovimentacao" <> v."IDMovimentacao"), ''),
    case when v."TipoMovimentacao" ilike 'cancel%' then 'Cancelada' else 'Trancada (ou registrar a volta do aluno)' end
  from movimentacoes v join matriculas m on m."IDMatrícula" = v."Matricula"
  where v."StatusSolicitacao" ilike 'efetiv%' and m."StatusMatricula" = 'Ativa' and (v."TipoMovimentacao" ilike 'cancel%' or v."TipoMovimentacao" ilike 'tranc%')
  union all
  -- 8. matrícula ativa com fim de acesso passado
  select 'acesso_vencido', m."IDMatrícula", m."IDAluno", null, null::numeric,
    m."IDCurso" || ' · acesso até ' || to_char(m."DataFimAcesso",'DD/MM/YYYY'),
    case when m."IDCurso" like 'EXT%' then 'Concluída' else 'Conferir renovação na Hotmart' end
  from matriculas m where m."StatusMatricula" = 'Ativa' and m."DataFimAcesso" < current_date
  union all
  -- 9. contrato em divergência que migra
  select 'divergencia', c."IDContrato", c."IDAluno", c."IDContrato", c.ab, coalesce(c."DetalheDivergencia", c."MotivoStatusContrato", 'Divergência encontrada'), null
  from migra c where c."StatusContrato" = 'Divergência encontrada'
  union all
  -- 10. saiu do curso e tem parcelas futuras em aberto
  select 'saida_com_parcelas', c."IDContrato", c."IDAluno", c."IDContrato", c.ab,
    'matrícula ' || lower(c.sm) || ' · ' || c.fut || ' parcela(s) a vencer', 'Confirmar acordo/multa ou baixar'
  from ctr c where c.sm in ('Cancelada','Trancada','Transferida') and c.fut > 0
  union all
  -- 11. contrato com parcelas futuras e turma sem serviço do Omie (cai sem projeto/serviço)
  select 'turma_sem_omie', c."IDContrato", c."IDAluno", c."IDContrato", c.ab, 'turma ' || coalesce(nullif(c."IDTurma",''),'vazia') || ' sem serviço do Omie na aba INTEGRAÇÕES', null
  from ctr c where c.fut > 0 and coalesce(c."IDCurso",'') <> '' and not exists (select 1 from mapa where mapa.turma = c."IDTurma");
$$;
revoke execute on function mig_pendencias_base() from public, anon, authenticated;

-- resumo por tipo (para os cartões da tela)
create or replace function mig_pendencias_resumo() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not (fin_contratos_pode() or portal_tem('financeiro.migracao')) then raise exception 'Seu acesso não inclui as pendências da migração.'; end if;
  select coalesce(jsonb_object_agg(tipo, jsonb_build_object('n', n, 'v', v, 'abertos', ab)), '{}') into r from (
    select b.tipo, count(*) n, coalesce(sum(b.valor),0) v, count(*) filter (where coalesce(n2.situacao,'Em análise') = 'Em análise') ab
    from mig_pendencias_base() b left join mig_pendencias_notas n2 on n2.tipo = b.tipo and n2.chave = b.chave group by 1) x;
  return jsonb_build_object('tipos', r, 'pode_editar', fin_contratos_admin(), 'hoje', current_date);
end $$;

-- lista de um tipo, com aluno, curso e a nota
create or replace function mig_pendencias_lista(p_tipo text, p_busca text default '', p_situacao text default '', p_limite int default 50, p_offset int default 0) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb; q text := lower(trim(coalesce(p_busca,'')));
begin
  if not (fin_contratos_pode() or portal_tem('financeiro.migracao')) then raise exception 'Seu acesso não inclui as pendências da migração.'; end if;
  with b as (
    select b.*, initcap(lower(trim(a."NomeCompleto"))) nome, a."CPF" cpf, a."Email" email,
      cu."NomeCurso" curso, coalesce(tu."NomeExibicao", tu."NomeTurma") turma,
      coalesce(n.situacao, 'Em análise') situacao, n.nota, n.autor, n.quando
    from mig_pendencias_base() b
    left join alunos a on a."IDAluno" = b.id_aluno
    left join contratos_financeiros c on c."IDContrato" = b.id_contrato
    left join cursos cu on cu."IDCurso" = c."IDCurso" left join turmas tu on tu."IDTurma" = c."IDTurma"
    left join mig_pendencias_notas n on n.tipo = b.tipo and n.chave = b.chave
    where b.tipo = p_tipo
      and (p_situacao = '' or coalesce(n.situacao,'Em análise') = p_situacao)
      and (q = '' or lower(coalesce(a."NomeCompleto",'')) like '%'||q||'%' or lower(b.chave) like '%'||q||'%' or lower(coalesce(b.detalhe,'')) like '%'||q||'%'
           or (length(regexp_replace(q,'\D','','g')) >= 5 and regexp_replace(coalesce(a."CPF",''),'\D','','g') like '%'||regexp_replace(q,'\D','','g')||'%'))
  ), pag as (select * from b order by (situacao = 'Em análise') desc, valor desc nulls last, nome limit greatest(1, least(p_limite, 200)) offset greatest(0, p_offset))
  select jsonb_build_object('n', (select count(*) from b), 'v', (select coalesce(sum(valor),0) from b),
    'linhas', coalesce((select jsonb_agg(to_jsonb(pag) order by (pag.situacao = 'Em análise') desc, pag.valor desc nulls last, pag.nome) from pag), '[]')) into r;
  return r;
end $$;

-- marcar um caso
create or replace function mig_pendencia_marcar(p_tipo text, p_chave text, p_situacao text, p_nota text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare antes jsonb;
begin
  if not fin_contratos_admin() then raise exception 'Só quem administra contratos e títulos pode marcar as pendências.'; end if;
  if p_situacao not in ('Em análise','Resolvido','Não migra') then raise exception 'Situação inválida.'; end if;
  select to_jsonb(n) into antes from mig_pendencias_notas n where tipo = p_tipo and chave = p_chave;
  insert into mig_pendencias_notas (tipo, chave, situacao, nota, autor, quando)
    values (p_tipo, p_chave, p_situacao, nullif(trim(coalesce(p_nota,'')),''), portal_meu_email(), now())
    on conflict (tipo, chave) do update set situacao = excluded.situacao, nota = excluded.nota, autor = excluded.autor, quando = now();
  insert into mig_correcoes (lote, tabela, chave, acao, antes, depois, motivo)
    values ('pendencias_tela', 'mig_pendencias_notas', p_tipo || ':' || p_chave, 'marcar', antes,
      jsonb_build_object('situacao', p_situacao, 'nota', p_nota), 'Marcado por ' || coalesce(portal_meu_email(),'?'));
  return jsonb_build_object('ok', true);
end $$;

-- definir o curso e a turma de um contrato sem curso (a turma diz o curso)
create or replace function mig_definir_curso(p_contrato text, p_turma text, p_nota text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare c contratos_financeiros; t turmas;
begin
  if not fin_contratos_admin() then raise exception 'Só quem administra contratos e títulos pode definir o curso.'; end if;
  select * into c from contratos_financeiros where "IDContrato" = p_contrato for update;
  if c."IDContrato" is null then raise exception 'Contrato não encontrado.'; end if;
  select * into t from turmas where "IDTurma" = p_turma;
  if t."IDTurma" is null then raise exception 'Turma não encontrada.'; end if;
  insert into mig_correcoes (lote, tabela, chave, acao, antes, depois, motivo)
    values ('pendencias_tela', 'contratos_financeiros', c."IDContrato", 'definir_curso',
      jsonb_build_object('IDCurso', c."IDCurso", 'IDTurma', c."IDTurma"), jsonb_build_object('IDCurso', t."IDCurso", 'IDTurma', t."IDTurma"),
      coalesce(nullif(trim(coalesce(p_nota,'')),''), 'Curso definido na tela de pendências') || ' · ' || coalesce(portal_meu_email(),'?'));
  update contratos_financeiros set "IDCurso" = t."IDCurso", "IDTurma" = t."IDTurma", updated_at = now() where "IDContrato" = c."IDContrato";
  insert into mig_pendencias_notas (tipo, chave, situacao, nota, autor) values ('contrato_sem_curso', c."IDContrato", 'Resolvido', 'Curso definido: ' || t."IDTurma", portal_meu_email())
    on conflict (tipo, chave) do update set situacao = 'Resolvido', nota = excluded.nota, autor = excluded.autor, quando = now();
  return jsonb_build_object('ok', true, 'IDCurso', t."IDCurso", 'IDTurma', t."IDTurma");
end $$;

-- turmas para o seletor (curso › turma)
create or replace function mig_turmas_opcoes() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('turma', t."IDTurma", 'curso', cu."NomeCurso", 'nome', coalesce(t."NomeExibicao", t."NomeTurma"), 'situacao', t."SituacaoTurma")
    order by cu."NomeCurso", t."DataInicio" desc nulls last), '[]')
  from turmas t left join cursos cu on cu."IDCurso" = t."IDCurso" where (select fin_contratos_pode() or portal_tem('financeiro.migracao'));
$$;

revoke execute on function mig_pendencias_resumo(), mig_pendencias_lista(text, text, text, int, int), mig_pendencia_marcar(text, text, text, text),
  mig_definir_curso(text, text, text), mig_turmas_opcoes(), mig_cpf_ok(text) from public, anon;
grant execute on function mig_pendencias_resumo(), mig_pendencias_lista(text, text, text, int, int), mig_pendencia_marcar(text, text, text, text),
  mig_definir_curso(text, text, text), mig_turmas_opcoes() to authenticated;

-- exportações da carga: não ficam abertas para quem não está logado
revoke execute on function migracao_contratos_omie(date), migracao_titulos_omie(date) from public, anon;
