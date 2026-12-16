-- Análise completa de uma turma (CORA › Turmas e cursos › Painel de turmas › clique na turma: cora/#turma/<IDTurma>).
-- Educacional, movimentações e engajamento para quem tem o CORA; financeiro só para quem tem
-- Financeiro › Títulos, Educacional › Secretaria ou Diretoria (mesma regra da aba Financeiro da ficha do aluno).
create or replace function cora_turma_analise(p_turma text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  t turmas; c cursos; ver_fin boolean; r jsonb := '{}'::jsonb; ini date;
begin
  if not (portal_tem('educacional.cora') or portal_tem('educacional.academico') or portal_tem('diretoria')) then
    raise exception 'Seu acesso não inclui as turmas do CORA.';
  end if;
  ver_fin := portal_tem('financeiro.titulos') or portal_tem('educacional.secretaria') or portal_tem('diretoria');
  select * into t from turmas where "IDTurma" = p_turma;
  if t."IDTurma" is null then raise exception 'Turma não encontrada.'; end if;
  select * into c from cursos where "IDCurso" = t."IDCurso";

  create temp table if not exists _tm on commit drop as select * from matriculas limit 0;
  truncate _tm; insert into _tm select * from matriculas where "IDTurma" = p_turma;

  -- turma
  r := r || jsonb_build_object('turma', jsonb_build_object('id', t."IDTurma", 'nome', coalesce(t."NomeExibicao", t."NomeTurma", t."IDTurma"), 'curso', coalesce(c."NomeCurso", t."IDCurso"),
    'categoria', c."CategoriaCurso", 'polo', t."Polo", 'situacao', t."SituacaoTurma", 'inicio', t."DataInicio", 'fim', t."DataFim", 'professores', t."Professores",
    'tempo_pct', case when t."DataInicio" is not null and t."DataFim" > t."DataInicio" then greatest(0, least(100, round(100.0 * (hoje - t."DataInicio") / (t."DataFim" - t."DataInicio")))) end),
    'hoje', hoje, 've_fin', ver_fin);

  -- matrículas por situação
  r := r || jsonb_build_object('status', coalesce((select jsonb_object_agg(coalesce("StatusMatricula",'Sem situação'), n) from (select "StatusMatricula", count(*) n from _tm group by 1) x), '{}'));

  -- evolução mês a mês (calculada das datas das matrículas)
  select greatest(date_trunc('month', min("DataEntrada"))::date, (date_trunc('month', hoje) - interval '35 months')::date) into ini from _tm where "DataEntrada" is not null;
  if ini is not null then
    r := r || jsonb_build_object('meses', (select jsonb_agg(jsonb_build_object('mes', to_char(m, 'YYYY-MM'),
        'entradas', (select count(*) from _tm where date_trunc('month', "DataEntrada") = m),
        'cancel', (select count(*) from _tm where date_trunc('month', "DataCancelamento") = m),
        'tranc', (select count(*) from _tm where date_trunc('month', "DataTrancamento") = m),
        'transf', (select count(*) from _tm where date_trunc('month', "DataTransferência") = m),
        'ativos', (select count(*) from _tm where "DataEntrada" < m + interval '1 month'
                     and coalesce(case when "StatusMatricula" ilike 'cancel%' then coalesce("DataCancelamento", 'infinity') end, 'infinity') >= m + interval '1 month'
                     and coalesce(case when "StatusMatricula" ilike 'tranc%' then coalesce("DataTrancamento", 'infinity') end, 'infinity') >= m + interval '1 month'
                     and coalesce(case when "StatusMatricula" ilike 'transf%' then coalesce("DataTransferência", 'infinity') end, 'infinity') >= m + interval '1 month'
                     and coalesce("StatusMatricula",'') not ilike 'conclu%'))
        order by m) from generate_series(ini, date_trunc('month', hoje)::date, interval '1 month') m));
  end if;

  -- movimentações
  r := r || jsonb_build_object('mov', jsonb_build_object(
    'por_tipo', coalesce((select jsonb_object_agg(k, n) from (select coalesce("TipoMovimentacao",'Outro') k, count(*) n from movimentacoes where "IDTurma" = p_turma group by 1) x), '{}'),
    'por_motivo', coalesce((select jsonb_agg(jsonb_build_object('motivo', k, 'n', n) order by n desc) from (select coalesce(nullif("Motivo",''),'Sem motivo') k, count(*) n from movimentacoes where "IDTurma" = p_turma group by 1) x), '[]'),
    'por_status', coalesce((select jsonb_object_agg(k, n) from (select coalesce("StatusSolicitacao",'—') k, count(*) n from movimentacoes where "IDTurma" = p_turma group by 1) x), '{}'),
    'lista', coalesce((select jsonb_agg(x order by x->>'data' desc) from (select jsonb_build_object('data', "DataSolicitacao", 'tipo', "TipoMovimentacao", 'aluno', "NomeCompleto", 'id_aluno', "IDAluno",
        'motivo', "Motivo", 'status', "StatusSolicitacao", 'detalhe', left("Detalhamento", 200)) x from movimentacoes where "IDTurma" = p_turma order by "DataSolicitacao" desc nulls last limit 40) q), '[]')));

  -- engajamento no Moodle (matrículas ativas)
  r := r || jsonb_build_object('eng', (select jsonb_build_object(
      'com_moodle', count(*), 'media_conclusao', round(avg(e."PercentualConclusao")::numeric, 1), 'media_turma', round(avg(e."MediaTurma")::numeric, 1),
      'status', coalesce((select jsonb_object_agg(k, n) from (select coalesce(e2."StatusEngajamento",'Sem informação') k, count(*) n from engajamento_moodle e2 join _tm m2 on m2."IDMatrícula" = e2."IDMatrícula" and m2."StatusMatricula" = 'Ativa' group by 1) x), '{}'),
      'acesso', jsonb_build_object('ate7', count(*) filter (where e."DiasSemAcesso" <= 7), 'ate15', count(*) filter (where e."DiasSemAcesso" between 8 and 15),
        'ate30', count(*) filter (where e."DiasSemAcesso" between 16 and 30), 'ate60', count(*) filter (where e."DiasSemAcesso" between 31 and 60),
        'mais60', count(*) filter (where e."DiasSemAcesso" > 60), 'nunca', count(*) filter (where e."UltimoAcesso" is null)),
      'conclusao', jsonb_build_object('f0', count(*) filter (where coalesce(e."PercentualConclusao",0) < 25), 'f25', count(*) filter (where e."PercentualConclusao" >= 25 and e."PercentualConclusao" < 50),
        'f50', count(*) filter (where e."PercentualConclusao" >= 50 and e."PercentualConclusao" < 75), 'f75', count(*) filter (where e."PercentualConclusao" >= 75)))
    from engajamento_moodle e join _tm m on m."IDMatrícula" = e."IDMatrícula" and m."StatusMatricula" = 'Ativa'));
  r := r || jsonb_build_object('docs', coalesce((select jsonb_object_agg(k, n) from (select coalesce(d."StatusDoc",'Sem informação') k, count(*) n from documentacao_moodle d join _tm m on m."IDMatrícula" = d."IDMatrícula" and m."StatusMatricula" = 'Ativa' group by 1) x), '{}'));

  -- score e nível dos alunos ativos
  r := r || jsonb_build_object(
    'faixas', coalesce((select jsonb_object_agg(faixa, n) from (select ac.faixa, count(distinct ac.id_aluno) n from aluno_indicadores_cache ac join _tm m on m."IDAluno" = ac.id_aluno and m."StatusMatricula" = 'Ativa' group by 1) x), '{}'),
    'score_medio', (select round(avg(s)) from (select distinct on (ac.id_aluno) ac.score s from aluno_indicadores_cache ac join _tm m on m."IDAluno" = ac.id_aluno and m."StatusMatricula" = 'Ativa') x));

  -- cronograma
  r := r || jsonb_build_object('crono', (select jsonb_build_object('total', count(*), 'feitos', count(*) filter (where "DataEvento" < hoje),
      'proximos', coalesce((select jsonb_agg(jsonb_build_object('data', x."DataEvento", 'hora', x."HoraInicio", 'disciplina', x."NomeDisciplina", 'tipo', coalesce(x."TipoAula", x."TipoConteudo"), 'professores', x."Professores") order by x."DataEvento")
        from (select * from cronogramas where "IDTurma" = p_turma and "DataEvento" >= hoje order by "DataEvento" limit 6) x), '[]'),
      'ultimo', (select jsonb_build_object('data', "DataEvento", 'disciplina', "NomeDisciplina") from cronogramas where "IDTurma" = p_turma and "DataEvento" < hoje order by "DataEvento" desc limit 1))
    from cronogramas where "IDTurma" = p_turma));

  -- financeiro
  if ver_fin then
    r := r || jsonb_build_object('fin', (select jsonb_build_object(
        'contratos', count(*), 'contratado', coalesce(sum(cf."ValorContratado"),0), 'recebido', coalesce(sum(cf."ValorRecebido"),0),
        'aberto', coalesce(sum(cf."ValorEmAberto"),0), 'vencido', coalesce(sum(cf."ValorVencido"),0),
        'inadimplentes', count(*) filter (where coalesce(cf."ValorVencido",0) > 0), 'renegociados', count(*) filter (where coalesce(cf."QtdRenegociacoes",0) > 0),
        'baixado_cancel', coalesce(sum(cf."ValorBaixadoCancelamento"),0), 'ticket', round(avg(nullif(cf."ValorContratado",0))),
        'situacao', coalesce((select jsonb_object_agg(k, n) from (select coalesce(c2."SituacaoFinanceira",'Sem informação') k, count(*) n from contratos_financeiros c2 where c2."IDTurma" = p_turma group by 1) x), '{}'),
        'forma', coalesce((select jsonb_agg(jsonb_build_object('k', k, 'n', n, 'v', v) order by n desc) from (select coalesce(nullif(c2."FormaPagamentoVenda",''), nullif(c2."MetodoPagamentoPipedrive",''), 'Não informado') k, count(*) n, sum(c2."ValorContratado") v from contratos_financeiros c2 where c2."IDTurma" = p_turma group by 1) x), '[]'),
        'canal', coalesce((select jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc) from (select coalesce(nullif(c2."CanalVenda",''), nullif(c2."OrigemContrato",''), 'Não informado') k, count(*) n from contratos_financeiros c2 where c2."IDTurma" = p_turma group by 1) x), '[]'),
        'consultor', coalesce((select jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc) from (select coalesce(nullif(c2."ConsultorVenda",''), 'Não informado') k, count(*) n from contratos_financeiros c2 where c2."IDTurma" = p_turma group by 1) x), '[]'))
      from contratos_financeiros cf where cf."IDTurma" = p_turma));
    -- parcelas por mês: previsto × recebido (12 meses para trás e 6 para frente)
    r := r || jsonb_build_object('parcelas', (select jsonb_agg(jsonb_build_object('mes', to_char(m, 'YYYY-MM'),
        'previsto', coalesce((select sum(x."ValorPrevisto") from titulos_financeiros x join _tm mm on mm."IDMatrícula" = x."IDMatrícula" where date_trunc('month', x."DataVencimento") = m and coalesce(x."SituacaoOriginal",'') not in ('Baixado','Estornado','Renegociado')), 0),
        'recebido', coalesce((select sum(x."ValorRecebido") from titulos_financeiros x join _tm mm on mm."IDMatrícula" = x."IDMatrícula" where date_trunc('month', x."DataRecebimento") = m), 0),
        'vencido', coalesce((select sum(x."ValorPrevisto") from titulos_financeiros x join _tm mm on mm."IDMatrícula" = x."IDMatrícula" where date_trunc('month', x."DataVencimento") = m and x."SituacaoOriginal" = 'Vencido' and x."DataRecebimento" is null), 0)) order by m)
      from generate_series((date_trunc('month', hoje) - interval '11 months')::date, (date_trunc('month', hoje) + interval '6 months')::date, interval '1 month') m));
  end if;

  -- alunos da turma (para a lista e os alertas)
  r := r || jsonb_build_object('alunos', coalesce((select jsonb_agg(x order by x->>'nome') from (select jsonb_build_object(
      'id', m."IDAluno", 'nome', a."NomeCompleto", 'status', m."StatusMatricula", 'entrada', m."DataEntrada",
      'conclusao', e."PercentualConclusao", 'media_turma', e."MediaTurma", 'dias', e."DiasSemAcesso", 'eng', e."StatusEngajamento",
      'doc', d."StatusDoc", 'score', ac.score, 'faixa', ac.faixa,
      'vencido', case when ver_fin then cf."ValorVencido" end, 'sit_fin', case when ver_fin then cf."SituacaoFinanceira" end) x
    from _tm m left join alunos a on a."IDAluno" = m."IDAluno"
    left join lateral (select * from engajamento_moodle e where e."IDMatrícula" = m."IDMatrícula" limit 1) e on true
    left join lateral (select * from documentacao_moodle d where d."IDMatrícula" = m."IDMatrícula" order by d."DataSync" desc nulls last limit 1) d on true
    left join aluno_indicadores_cache ac on ac.id_aluno = m."IDAluno"
    left join lateral (select * from contratos_financeiros cf where cf."IDMatrícula" = m."IDMatrícula" limit 1) cf on true) q), '[]'));
  return r;
end $$;
revoke execute on function cora_turma_analise(text) from anon;
