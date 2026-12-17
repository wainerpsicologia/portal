-- Relacionamento com o aluno: quem precisa ser chamado e o registro de cada contato.
-- Tela: Educacional › Engajamento e certificação › Quem chamar (cora/relacionamento.js).
-- Permissão: educacional.acompanhamento.
--
-- Motivos por matrícula ativa (um aluno pode ter vários):
--   nunca_acessou  Nunca acessou o Moodle (urgente depois de 7 dias da entrada; antes disso é boas-vindas)
--   risco          Em risco no Moodle (alta)            atencao   Atenção no Moodle (média)
--   doc_ajuste     Documentação "Necessita ajustes" (alta)
--   doc_pendente   Documentação pendente há mais de 60 dias da entrada (média)
--   financeiro     Parcelas vencidas em aberto nos últimos 24 meses (alta se a mais antiga passa de 30 dias)
--   acesso_fim     Acesso termina nos próximos 30 dias (média)
--   certificar     Pós/Especialização com 1 ano completo e documentação aprovada (média, contato positivo)
-- Prioridade = soma dos pesos (urgente 100, alta 60, média 30).

create table if not exists rel_contatos (
  id bigserial primary key,
  "IDAluno" text not null,
  motivos text[] not null default '{}',
  canal text not null check (canal in ('WhatsApp','Ligação','E-mail','Presencial','Outro')),
  resultado text not null check (resultado in ('Conversou','Não atendeu','Deixou recado','Resolvido','Pediu para não ser contatado')),
  observacao text,
  retorno date,
  por text not null default lower(coalesce(auth.jwt()->>'email','')),
  em timestamptz not null default now()
);
create index if not exists rel_contatos_aluno on rel_contatos("IDAluno", em desc);
alter table rel_contatos enable row level security;
revoke all on rel_contatos from anon;
drop policy if exists relc_ler on rel_contatos;
create policy relc_ler on rel_contatos for select to authenticated using ((select portal_tem('educacional.acompanhamento')));
drop policy if exists relc_ins on rel_contatos;
create policy relc_ins on rel_contatos for insert to authenticated with check ((select portal_tem('educacional.acompanhamento')) and por = (select portal_meu_email()));
drop policy if exists relc_del on rel_contatos;
create policy relc_del on rel_contatos for delete to authenticated using (por = (select portal_meu_email()) and em > now() - interval '1 day');

create or replace function rel_quem_chamar() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare hoje date := current_date; r jsonb;
begin
  if not (select portal_tem('educacional.acompanhamento')) then raise exception 'sem permissão'; end if;
  with mat as (
    select m."IDMatrícula" mid, m."IDAluno" aid, m."IDCurso" cid, m."IDTurma" tid, m."DataEntrada" ent, m."DataFimAcesso" fim, c."CategoriaCurso" cat
    from matriculas m left join cursos c on c."IDCurso" = m."IDCurso"
    where m."StatusMatricula" = 'Ativa'
  ),
  mot as (
    -- Moodle
    select mt.aid, mt.mid, mt.cid, mt.tid,
      case e."StatusEngajamento" when 'Nunca acessou' then 'nunca_acessou' when 'Em risco' then 'risco' else 'atencao' end tipo,
      case when e."StatusEngajamento" = 'Nunca acessou' and (mt.ent is null or mt.ent <= hoje - 7) then 'urgente'
           when e."StatusEngajamento" = 'Nunca acessou' then 'media'
           when e."StatusEngajamento" = 'Em risco' then 'alta' else 'media' end nivel,
      case when e."StatusEngajamento" = 'Nunca acessou' then 'Nunca acessou o Moodle' || coalesce(' (entrou em ' || to_char(mt.ent, 'DD/MM/YYYY') || ')', '')
           else e."StatusEngajamento" || ' no Moodle' || coalesce(': ' || e."DiasSemAcesso" || ' dias sem acessar', '') || coalesce(', ' || round(e."PercentualConclusao") || '% concluído', '') end texto
    from mat mt join engajamento_moodle e on e."IDMatrícula" = mt.mid
    where e."StatusEngajamento" in ('Nunca acessou','Em risco','Atenção')
    union all
    -- documentação
    select mt.aid, mt.mid, mt.cid, mt.tid,
      case when d."StatusDoc" = 'Necessita ajustes' then 'doc_ajuste' else 'doc_pendente' end,
      case when d."StatusDoc" = 'Necessita ajustes' then 'alta' else 'media' end,
      case when d."StatusDoc" = 'Necessita ajustes' then 'Documentação precisa de ajustes' || coalesce(': ' || left(d."Comentario", 120), '')
           else 'Documentação pendente desde a entrada (' || (hoje - mt.ent) || ' dias)' end
    from mat mt join documentacao_moodle d on d."IDMatrícula" = mt.mid
    where d."StatusDoc" = 'Necessita ajustes' or (d."StatusDoc" = 'Pendente' and mt.ent <= hoje - 60)
    union all
    -- acesso terminando
    select mt.aid, mt.mid, mt.cid, mt.tid, 'acesso_fim', 'media', 'Acesso termina em ' || to_char(mt.fim, 'DD/MM/YYYY') || ' (' || (mt.fim - hoje) || ' dias)'
    from mat mt where mt.fim between hoje and hoje + 30 and mt.cid <> 'WPLAY'  -- renovação do Wainer Play fica na área própria
    union all
    -- pronto para certificar
    select mt.aid, mt.mid, mt.cid, mt.tid, 'certificar', 'media', 'Pronto para certificar: 1 ano completo e documentação aprovada'
    from mat mt join documentacao_moodle d on d."IDMatrícula" = mt.mid
    where mt.cat in ('Pós-Graduação','Especialização') and mt.ent <= hoje - 365 and d."StatusDoc" = 'Aprovado'
  ),
  fin as (
    select t."IDAluno" aid, count(*) n, sum(coalesce(t."ValorPrevisto",0)) v, max(hoje - t."DataVencimento") d
    from titulos_financeiros t
    where t."SituacaoOriginal" = 'Vencido' and t."DataRecebimento" is null and t."DataVencimento" >= hoje - 730
      and coalesce(t."ClassificacaoTitulo",'') <> 'Sem matrícula vinculada'
      and exists (select 1 from mat where mat.aid = t."IDAluno")
    group by 1
  ),
  todos as (
    select aid, mid, cid, tid, tipo, nivel, texto from mot
    union all
    select aid, null, null, null, 'financeiro', case when d > 30 then 'alta' else 'media' end,
      n || case when n > 1 then ' parcelas vencidas' else ' parcela vencida' end || ' em aberto: ' || cora_brl(v) || ' (a mais antiga há ' || d || ' dias)'
    from fin
  ),
  ult as (
    select distinct on ("IDAluno") "IDAluno" aid, em, por, canal, resultado, observacao, retorno from rel_contatos order by "IDAluno", em desc
  ),
  por_aluno as (
    select t.aid,
      sum(case t.nivel when 'urgente' then 100 when 'alta' then 60 else 30 end) prioridade,
      max(case t.nivel when 'urgente' then 3 when 'alta' then 2 else 1 end) nivel_max,
      jsonb_agg(jsonb_build_object('tipo', t.tipo, 'nivel', t.nivel, 'texto', t.texto, 'curso', t.cid, 'turma', t.tid) order by case t.nivel when 'urgente' then 0 when 'alta' then 1 else 2 end) motivos,
      array_agg(distinct t.cid) filter (where t.cid is not null) cursos,
      array_agg(distinct t.tid) filter (where t.tid is not null) turmas
    from todos t group by t.aid
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.aid, 'nome', a."NomeCompleto", 'email', a."Email",
    'tel', nullif(regexp_replace(coalesce(a."DDD Telefone",'') || coalesce(a."Telefone",''), '\D', '', 'g'), ''),
    'tel2', nullif(regexp_replace(coalesce(a."DDD Telefone 2",'') || coalesce(a."Telefone 2",''), '\D', '', 'g'), ''),
    'prioridade', p.prioridade, 'nivel', case p.nivel_max when 3 then 'urgente' when 2 then 'alta' else 'media' end,
    'motivos', p.motivos, 'cursos', p.cursos, 'turmas', p.turmas,
    'ultimo', case when u.aid is null then null else jsonb_build_object('em', u.em, 'por', u.por, 'canal', u.canal, 'resultado', u.resultado, 'observacao', u.observacao, 'retorno', u.retorno) end
  ) order by p.prioridade desc, a."NomeCompleto"), '[]') into r
  from por_aluno p left join alunos a on a."IDAluno" = p.aid left join ult u on u.aid = p.aid;
  return r;
end $$;
revoke execute on function rel_quem_chamar() from anon, public;
grant execute on function rel_quem_chamar() to authenticated;
