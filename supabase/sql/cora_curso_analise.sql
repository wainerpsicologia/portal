-- Análise completa de um curso (Educacional › Turmas e cursos › Cursos › clique no curso: cora/#curso/<IDCurso>).
-- Junta todas as turmas do curso: números, turmas, matrículas, evolução, movimentações, Moodle, score,
-- cronograma, professores e alunos. Financeiro só para quem tem Financeiro › Títulos, Educacional › Secretaria
-- ou Diretoria (mesma regra da análise da turma).
create or replace function cora_curso_analise(p_curso text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  c cursos; ver_fin boolean; r jsonb := '{}'::jsonb; ini date; n_al int;
begin
  if not (portal_tem('educacional.cora') or portal_tem('educacional.academico') or portal_tem('diretoria')) then
    raise exception 'Seu acesso não inclui os cursos do CORA.';
  end if;
  ver_fin := portal_tem('financeiro.titulos') or portal_tem('educacional.secretaria') or portal_tem('diretoria');
  select * into c from cursos where "IDCurso" = p_curso;
  if c."IDCurso" is null then raise exception 'Curso não encontrado.'; end if;

  create temp table if not exists _cm on commit drop as select * from matriculas limit 0;
  truncate _cm; insert into _cm select * from matriculas where "IDCurso" = p_curso; analyze _cm;
  create temp table if not exists _cc on commit drop as select * from cronogramas limit 0;
  truncate _cc; insert into _cc select * from cronogramas x where x."IDCurso" = p_curso or x."IDTurma" in (select "IDTurma" from turmas where "IDCurso" = p_curso);

  r := jsonb_build_object('curso', jsonb_build_object('id', c."IDCurso", 'nome', c."NomeCurso", 'curto', c."NomeCurto", 'categoria', c."CategoriaCurso",
      'modelo', c."ModeloAcesso", 'tempo_acesso', c."TempoAcesso", 'tempo_cert', c."TempoCertificacao", 'situacao', c."Situacao",
      'edicoes', (select count(*) from cora_edicoes where "IDCurso" = p_curso),
      'disciplinas', (select count(*) from cora_catalogo_disciplinas where "IDCurso" = p_curso)),
    'hoje', hoje, 've_fin', ver_fin);

  r := r || jsonb_build_object('status', coalesce((select jsonb_object_agg(coalesce("StatusMatricula",'Sem situação'), n) from (select "StatusMatricula", count(*) n from _cm group by 1) x), '{}'),
    'alunos_unicos', (select count(distinct "IDAluno") from _cm),
    'alunos_ativos', (select count(distinct "IDAluno") from _cm where "StatusMatricula" = 'Ativa'),
    'sem_turma', (select count(*) from _cm where coalesce("IDTurma",'') = ''),
    'acesso_vencendo', (select count(*) from _cm where "StatusMatricula" = 'Ativa' and "DataFimAcesso" between hoje and hoje + 30),
    'acesso_vencido', (select count(*) from _cm where "StatusMatricula" = 'Ativa' and "DataFimAcesso" < hoje),
    'tipo_acesso', coalesce((select jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc) from (select coalesce(nullif("TipoAcesso",''),'Não informado') k, count(*) n from _cm group by 1) x), '[]'),
    'por_ano', coalesce((select jsonb_agg(jsonb_build_object('ano', a, 'n', n) order by a) from (select extract(year from "DataEntrada")::int a, count(*) n from _cm where "DataEntrada" is not null group by 1) x), '[]'));

  -- turmas do curso, cada uma com os seus números
  r := r || jsonb_build_object('turmas', coalesce((select jsonb_agg(x order by x->>'inicio' desc nulls last, x->>'nome') from (select jsonb_build_object(
      'id', t."IDTurma", 'nome', coalesce(t."NomeExibicao", t."NomeTurma", t."IDTurma"), 'situacao', t."SituacaoTurma", 'polo', t."Polo",
      'inicio', t."DataInicio", 'fim', t."DataFim", 'edicao', coalesce(e."NomeEdicao", t."IDEdicao"),
      'total', (select count(*) from _cm m where m."IDTurma" = t."IDTurma"),
      'ativas', (select count(*) from _cm m where m."IDTurma" = t."IDTurma" and m."StatusMatricula" = 'Ativa'),
      'concluidas', (select count(*) from _cm m where m."IDTurma" = t."IDTurma" and m."StatusMatricula" ilike 'conclu%'),
      'saidas', (select count(*) from _cm m where m."IDTurma" = t."IDTurma" and (m."StatusMatricula" ilike 'cancel%' or m."StatusMatricula" ilike 'transf%')),
      'trancadas', (select count(*) from _cm m where m."IDTurma" = t."IDTurma" and m."StatusMatricula" ilike 'tranc%'),
      'crono_total', (select count(*) from _cc x where x."IDTurma" = t."IDTurma"),
      'crono_feitos', (select count(*) from _cc x where x."IDTurma" = t."IDTurma" and x."DataEvento" < hoje),
      'conclusao', (select round(avg(en."PercentualConclusao")::numeric) from engajamento_moodle en join _cm m on m."IDMatrícula" = en."IDMatrícula" and m."StatusMatricula" = 'Ativa' where m."IDTurma" = t."IDTurma"),
      'score', (select round(avg(ac.score)) from aluno_indicadores_cache ac where ac.id_aluno in (select m."IDAluno" from _cm m where m."IDTurma" = t."IDTurma" and m."StatusMatricula" = 'Ativa')),
      'vencido', case when ver_fin then (select coalesce(sum(cf."ValorVencido"),0) from contratos_financeiros cf join _cm m on m."IDMatrícula" = cf."IDMatrícula" where m."IDTurma" = t."IDTurma") end,
      'contratado', case when ver_fin then (select coalesce(sum(cf."ValorContratado"),0) from contratos_financeiros cf join _cm m on m."IDMatrícula" = cf."IDMatrícula" where m."IDTurma" = t."IDTurma") end) x
    from turmas t left join cora_edicoes e on e."IDEdicao" = t."IDEdicao" where t."IDCurso" = p_curso) q), '[]'));

  -- evolução mês a mês (até 36 meses)
  select greatest(date_trunc('month', min("DataEntrada"))::date, (date_trunc('month', hoje) - interval '35 months')::date) into ini from _cm where "DataEntrada" is not null;
  if ini is not null then
    r := r || jsonb_build_object('meses', (select jsonb_agg(jsonb_build_object('mes', to_char(m, 'YYYY-MM'),
        'entradas', (select count(*) from _cm where date_trunc('month', "DataEntrada") = m),
        'cancel', (select count(*) from _cm where date_trunc('month', "DataCancelamento") = m),
        'tranc', (select count(*) from _cm where date_trunc('month', "DataTrancamento") = m),
        'transf', (select count(*) from _cm where date_trunc('month', "DataTransferência") = m),
        'ativos', (select count(*) from _cm where "DataEntrada" < m + interval '1 month'
                     and coalesce(case when "StatusMatricula" ilike 'cancel%' then coalesce("DataCancelamento", 'infinity') end, 'infinity') >= m + interval '1 month'
                     and coalesce(case when "StatusMatricula" ilike 'tranc%' then coalesce("DataTrancamento", 'infinity') end, 'infinity') >= m + interval '1 month'
                     and coalesce(case when "StatusMatricula" ilike 'transf%' then coalesce("DataTransferência", 'infinity') end, 'infinity') >= m + interval '1 month'
                     and coalesce("StatusMatricula",'') not ilike 'conclu%'))
        order by m) from generate_series(ini, date_trunc('month', hoje)::date, interval '1 month') m));
  end if;

  -- movimentações
  r := r || jsonb_build_object('mov', jsonb_build_object(
    'por_tipo', coalesce((select jsonb_object_agg(k, n) from (select coalesce("TipoMovimentacao",'Outro') k, count(*) n from movimentacoes where "ID Curso" = p_curso group by 1) x), '{}'),
    'por_motivo', coalesce((select jsonb_agg(jsonb_build_object('motivo', k, 'n', n) order by n desc) from (select coalesce(nullif("Motivo",''),'Sem motivo') k, count(*) n from movimentacoes where "ID Curso" = p_curso group by 1 order by 2 desc limit 10) x), '[]'),
    'por_status', coalesce((select jsonb_object_agg(k, n) from (select coalesce("StatusSolicitacao",'—') k, count(*) n from movimentacoes where "ID Curso" = p_curso group by 1) x), '{}'),
    'lista', coalesce((select jsonb_agg(x order by x->>'data' desc) from (select jsonb_build_object('data', "DataSolicitacao", 'tipo', "TipoMovimentacao", 'aluno', "NomeCompleto", 'id_aluno', "IDAluno", 'turma', "IDTurma",
        'motivo', "Motivo", 'status', "StatusSolicitacao", 'detalhe', left("Detalhamento", 200)) x from movimentacoes where "ID Curso" = p_curso order by "DataSolicitacao" desc nulls last limit 30) q), '[]')));

  -- Moodle, documentação e score dos ativos
  r := r || jsonb_build_object('eng', (select jsonb_build_object(
      'com_moodle', count(*), 'media_conclusao', round(avg(e."PercentualConclusao")::numeric, 1),
      'acesso', jsonb_build_object('ate7', count(*) filter (where e."DiasSemAcesso" <= 7), 'ate15', count(*) filter (where e."DiasSemAcesso" between 8 and 15),
        'ate30', count(*) filter (where e."DiasSemAcesso" between 16 and 30), 'ate60', count(*) filter (where e."DiasSemAcesso" between 31 and 60),
        'mais60', count(*) filter (where e."DiasSemAcesso" > 60), 'nunca', count(*) filter (where e."UltimoAcesso" is null)),
      'conclusao', jsonb_build_object('f0', count(*) filter (where coalesce(e."PercentualConclusao",0) < 25), 'f25', count(*) filter (where e."PercentualConclusao" >= 25 and e."PercentualConclusao" < 50),
        'f50', count(*) filter (where e."PercentualConclusao" >= 50 and e."PercentualConclusao" < 75), 'f75', count(*) filter (where e."PercentualConclusao" >= 75)))
    from engajamento_moodle e join _cm m on m."IDMatrícula" = e."IDMatrícula" and m."StatusMatricula" = 'Ativa'),
    'docs', coalesce((select jsonb_object_agg(k, n) from (select coalesce(d."StatusDoc",'Sem informação') k, count(*) n from documentacao_moodle d join _cm m on m."IDMatrícula" = d."IDMatrícula" and m."StatusMatricula" = 'Ativa' group by 1) x), '{}'),
    'faixas', coalesce((select jsonb_object_agg(faixa, n) from (select coalesce(ac.faixa, 'Sem score') faixa, count(distinct ac.id_aluno) n from aluno_indicadores_cache ac where ac.id_aluno in (select "IDAluno" from _cm where "StatusMatricula" = 'Ativa') group by 1) x), '{}'),
    'score_medio', (select round(avg(ac.score)) from aluno_indicadores_cache ac where ac.id_aluno in (select "IDAluno" from _cm where "StatusMatricula" = 'Ativa')));

  -- cronograma (todas as turmas)
  r := r || jsonb_build_object('crono', (select jsonb_build_object('total', count(*), 'feitos', count(*) filter (where "DataEvento" < hoje),
      'disciplinas', count(distinct coalesce(nullif("IDDisciplina",''), "NomeDisciplina")),
      'horas', (select max(h) from (select sum(case when y."CargaHoraria" ~ '^\s*[0-9]+([.,][0-9]+)?\s*h?\s*$' then replace(regexp_replace(y."CargaHoraria", '[^0-9,.]', '', 'g'), ',', '.')::numeric end) h from _cc y group by y."IDTurma") hh),
      'proximos', coalesce((select jsonb_agg(jsonb_build_object('data', x."DataEvento", 'hora', x."HoraInicio", 'disciplina', x."NomeDisciplina", 'turma', x."IDTurma", 'tipo', coalesce(x."TipoAula", x."TipoConteudo"), 'professores', x."Professores") order by x."DataEvento", x."HoraInicio")
        from (select * from _cc where "DataEvento" >= hoje order by "DataEvento", "HoraInicio" limit 10) x), '[]'))
    from _cc));

  -- professores (do cronograma: nomes separados por ";" e ids na mesma ordem)
  r := r || jsonb_build_object('professores', coalesce((select jsonb_agg(x order by (x->>'aulas')::int desc, x->>'nome') from (select jsonb_build_object(
      'nome', p.nome, 'id', max(p.id), 'aulas', count(*), 'feitas', count(*) filter (where p.data < hoje),
      'turmas', count(distinct p.turma), 'disciplinas', count(distinct p.disc),
      'lista_disc', (array_agg(distinct p.disc) filter (where p.disc is not null))[1:6],
      'ultima', max(p.data) filter (where p.data < hoje), 'proxima', min(p.data) filter (where p.data >= hoje)) x
    from (select trim(n.nome) nome, nullif(trim(case when trim(i.id) ~* '^sem' then '' else i.id end), '') id, cr."DataEvento" data, cr."IDTurma" turma, cr."NomeDisciplina" disc
          from _cc cr
          cross join lateral unnest(string_to_array(cr."Professores", ';')) with ordinality n(nome, o)
          left join lateral unnest(string_to_array(cr."IDProfessoresVinculados", ',')) with ordinality i(id, o2) on i.o2 = n.o
          where trim(coalesce(n.nome,'')) <> '') p
    group by p.nome) q), '[]'));

  -- financeiro
  if ver_fin then
    r := r || jsonb_build_object('fin', (select jsonb_build_object(
        'contratos', count(*), 'contratado', coalesce(sum(cf."ValorContratado"),0), 'recebido', coalesce(sum(cf."ValorRecebido"),0),
        'aberto', coalesce(sum(cf."ValorEmAberto"),0), 'vencido', coalesce(sum(cf."ValorVencido"),0),
        'inadimplentes', count(*) filter (where coalesce(cf."ValorVencido",0) > 0), 'renegociados', count(*) filter (where coalesce(cf."QtdRenegociacoes",0) > 0),
        'baixado_cancel', coalesce(sum(cf."ValorBaixadoCancelamento"),0), 'ticket', round(avg(nullif(cf."ValorContratado",0))),
        'situacao', coalesce((select jsonb_object_agg(k, n) from (select coalesce(c2."SituacaoFinanceira",'Sem informação') k, count(*) n from contratos_financeiros c2 join _cm m2 on m2."IDMatrícula" = c2."IDMatrícula" group by 1) x), '{}'),
        'forma', coalesce((select jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc) from (select coalesce(nullif(c2."FormaPagamentoVenda",''), nullif(c2."MetodoPagamentoPipedrive",''), 'Não informado') k, count(*) n from contratos_financeiros c2 join _cm m2 on m2."IDMatrícula" = c2."IDMatrícula" group by 1) x), '[]'),
        'canal', coalesce((select jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc) from (select coalesce(nullif(c2."CanalVenda",''), nullif(c2."OrigemContrato",''), 'Não informado') k, count(*) n from contratos_financeiros c2 join _cm m2 on m2."IDMatrícula" = c2."IDMatrícula" group by 1) x), '[]'),
        'consultor', coalesce((select jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc) from (select coalesce(nullif(c2."ConsultorVenda",''), 'Não informado') k, count(*) n from contratos_financeiros c2 join _cm m2 on m2."IDMatrícula" = c2."IDMatrícula" group by 1) x), '[]'))
      from contratos_financeiros cf join _cm m on m."IDMatrícula" = cf."IDMatrícula"));
    create temp table if not exists _ct on commit drop as select "ValorPrevisto" vp, "ValorRecebido" vr, "DataVencimento" dv, "DataRecebimento" dr, "SituacaoOriginal" so from titulos_financeiros limit 0;
    truncate _ct; insert into _ct select x."ValorPrevisto", x."ValorRecebido", x."DataVencimento", x."DataRecebimento", x."SituacaoOriginal" from titulos_financeiros x where x."IDMatrícula" in (select "IDMatrícula" from _cm);
    r := r || jsonb_build_object('parcelas', (select jsonb_agg(jsonb_build_object('mes', to_char(g.m, 'YYYY-MM'), 'previsto', coalesce(p.prev, 0), 'recebido', coalesce(q.rec, 0), 'vencido', coalesce(p.venc, 0)) order by g.m)
      from generate_series((date_trunc('month', hoje) - interval '11 months')::date, (date_trunc('month', hoje) + interval '6 months')::date, interval '1 month') g(m)
      left join (select date_trunc('month', dv) m, sum(vp) filter (where coalesce(so,'') not in ('Baixado','Estornado','Renegociado')) prev, sum(vp) filter (where so = 'Vencido' and dr is null) venc from _ct group by 1) p on p.m = g.m
      left join (select date_trunc('month', dr) m, sum(vr) rec from _ct where dr is not null group by 1) q on q.m = g.m));
  end if;

  -- alunos: todos os ativos + as 300 matrículas não ativas mais recentes (o resto fica na tela Matrículas)
  select count(*) into n_al from _cm;
  r := r || jsonb_build_object('alunos_total', n_al, 'alunos', coalesce((select jsonb_agg(x) from (select jsonb_build_object(
      'id', m."IDAluno", 'nome', a."NomeCompleto", 'status', m."StatusMatricula", 'entrada', m."DataEntrada", 'fim_acesso', m."DataFimAcesso", 'turma', m."IDTurma",
      'conclusao', e."PercentualConclusao", 'media_turma', e."MediaTurma", 'dias', e."DiasSemAcesso", 'eng', e."StatusEngajamento",
      'doc', d."StatusDoc", 'score', ac.score, 'faixa', ac.faixa,
      'vencido', case when ver_fin then cf."ValorVencido" end) x
    from (select * from _cm where "StatusMatricula" = 'Ativa' union all (select * from _cm where "StatusMatricula" is distinct from 'Ativa' order by "DataEntrada" desc nulls last limit 300)) m
    left join alunos a on a."IDAluno" = m."IDAluno"
    left join lateral (select * from engajamento_moodle e where e."IDMatrícula" = m."IDMatrícula" limit 1) e on true
    left join lateral (select * from documentacao_moodle d where d."IDMatrícula" = m."IDMatrícula" order by d."DataSync" desc nulls last limit 1) d on true
    left join aluno_indicadores_cache ac on ac.id_aluno = m."IDAluno"
    left join lateral (select * from contratos_financeiros cf where cf."IDMatrícula" = m."IDMatrícula" limit 1) cf on true
    order by a."NomeCompleto") q), '[]'));
  return r;
end $$;
revoke execute on function cora_curso_analise(text) from anon, public;
grant execute on function cora_curso_analise(text) to authenticated;
