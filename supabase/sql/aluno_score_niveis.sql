-- Score Wainer e Níveis da jornada do aluno (ficha do aluno no CORA Wainer, cora/#aluno/<id>)
-- Lido pelo CORA Wainer em cora/aluno.js (RPC aluno_indicadores) e cora/jornada.js (RPC cora_niveis_resumo).
-- Só quem tem educacional.alunos lê. As funções devolvem só números e textos prontos, nunca linhas de títulos.

-- 0) valor em reais no formato brasileiro
create or replace function public.cora_brl(v numeric) returns text language sql immutable set search_path to 'public' as $$
  select 'R$ ' || translate(to_char(coalesce(v,0), 'FM999,999,990.00'), ',.', '.,');
$$;

-- 1) Nível, grau e carteira de cada aluno (p_id nulo = todos)
create or replace function public.cora_niveis(p_id text default null)
returns table(id_aluno text, nivel int, grau int, trilha boolean,
              cortesia int, eventos int, cursos int, formacoes int, pos int, te int)
language sql stable security definer set search_path to 'public' as $$
  with m as (
    select m."IDAluno", m."IDCurso", m."IDTurma", case
      when m."IDCurso" in ('FTEON','FTEPRES') then 6
      when c."CategoriaCurso" in ('Pós-Graduação','Especialização') then 5
      when c."CategoriaCurso" in ('Formação','Aperfeiçoamento','Supervisão') then 4
      when c."CategoriaCurso" = 'Assinatura' or (c."CategoriaCurso" = 'Extensão' and coalesce(c."NomeCurto",'') not ilike 'Básico%') then 3
      when c."CategoriaCurso" in ('Evento','Workshop','Grupo de Estudos') then 2
      when coalesce(c."NomeCurto",'') ilike 'Básico%' then 1 end t
    from matriculas m join cursos c on c."IDCurso" = m."IDCurso"
    where (p_id is null or m."IDAluno" = p_id)
      and coalesce(m."StatusMatricula",'') not ilike 'cancel%'
      and coalesce(m."StatusMatricula",'') not ilike 'transf%'),
  k as (select *, case when t = 2 then coalesce("IDTurma","IDCurso") else "IDCurso" end chave from m where t is not null),
  a as (
    select "IDAluno",
      count(distinct chave) filter (where t = 1)::int c1, count(distinct chave) filter (where t = 2)::int c2,
      count(distinct chave) filter (where t = 3)::int c3, count(distinct chave) filter (where t = 4)::int c4,
      count(distinct chave) filter (where t = 5)::int c5, count(distinct chave) filter (where t = 6)::int c6,
      max(t) nv
    from k group by 1)
  select "IDAluno", nv,
    case nv
      when 1 then 1
      when 2 then least(c2, 3)
      when 3 then case when c3 >= 5 then 3 when c3 >= 2 then 2 else 1 end
      when 4 then least(c4, 3)
      when 5 then least(c5, 3)
      when 6 then case when c4 + c5 >= 2 then 3 when c4 + c5 = 1 then 2 else 1 end end,
    (c6 > 0 and c5 > 0), c1, c2, c3, c4, c5, c6
  from a
  where (select portal_tem('educacional.alunos'));
$$;

-- 2) Resumo para a página Níveis da jornada
create or replace function public.cora_niveis_resumo()
returns table(nivel int, grau int, qtd bigint, trilha bigint)
language sql stable security definer set search_path to 'public' as $$
  select nivel, grau, count(*), count(*) filter (where trilha) from cora_niveis(null) group by 1, 2 order by 1, 2;
$$;

-- 3) Score Wainer de um aluno: nota geral, perfil, 4 pilares com subindicadores e motivos
create or replace function public.aluno_indicadores(p_id text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare
  hoje date := current_date;
  niv record;
  perfil text; pesos numeric[];
  -- adimplência
  n_pag int; n_dia int; n_5 int; n_15 int; n_mais int; pont numeric;
  n_venc int; v_venc numeric; max_d int; sit numeric; pen numeric;
  n_quit int; n_reneg int; hist numeric; adim numeric; mot_a jsonb := '[]';
  -- engajamento
  prog numeric; rec numeric; docn numeric; eng numeric; mot_e jsonb := '[]';
  e record; d record; n_eng int;
  -- relacionamento
  anos_compra int; valor numeric; anos_casa numeric; recp numeric; valn numeric; casan numeric; rel numeric; mot_r jsonb := '[]';
  -- estabilidade
  n_canc int; n_tranc int; n_transf int; movn numeric; cad numeric; n_div int; n_sem int; est numeric; mot_s jsonb := '[]';
  a record;
  pil jsonb := '[]'; tot numeric := 0; soma_p numeric := 0; score int; faixa text;
begin
  if not (select portal_tem('educacional.alunos')) then raise exception 'sem permissão'; end if;
  select * into a from alunos where "IDAluno" = p_id;
  if not found then return null; end if;
  select * into niv from cora_niveis(p_id);

  -- perfil de cálculo pela matrícula ativa mais alta
  select case
      when bool_or(c."CategoriaCurso" in ('Pós-Graduação','Especialização')) then 'pos'
      when bool_or(c."CategoriaCurso" in ('Formação','Aperfeiçoamento','Supervisão')) then 'formacao'
      else null end into perfil
  from matriculas m join cursos c on c."IDCurso" = m."IDCurso" where m."IDAluno" = p_id and m."StatusMatricula" = 'Ativa';
  perfil := coalesce(perfil, 'ead');
  pesos := case perfil when 'pos' then array[40,30,15,15] when 'formacao' then array[35,35,15,15] else array[5,45,40,10] end;

  ------------------------------------------------------------------ Adimplência (24 meses)
  select count(*) filter (where "DataRecebimento" is not null),
         count(*) filter (where "DataRecebimento" <= "DataVencimento"),
         count(*) filter (where "DataRecebimento" - "DataVencimento" between 1 and 5),
         count(*) filter (where "DataRecebimento" - "DataVencimento" between 6 and 15),
         count(*) filter (where "DataRecebimento" - "DataVencimento" > 15)
    into n_pag, n_dia, n_5, n_15, n_mais
  from titulos_financeiros
  where "IDAluno" = p_id and "DataVencimento" between hoje - interval '24 months' and hoje
    and coalesce("ClassificacaoTitulo",'') <> 'Sem matrícula vinculada' and "DataRecebimento" is not null and coalesce("ValorRecebido",0) > 0;
  select count(*), coalesce(sum("ValorPrevisto"),0), coalesce(max(hoje - "DataVencimento"),0)
    into n_venc, v_venc, max_d
  from titulos_financeiros
  where "IDAluno" = p_id and "SituacaoOriginal" = 'Vencido' and "DataRecebimento" is null
    and "DataVencimento" >= hoje - interval '24 months' and coalesce("ClassificacaoTitulo",'') <> 'Sem matrícula vinculada';
  select count(*) filter (where "StatusContrato" = 'Quitado'), coalesce(sum(coalesce("QtdRenegociacoes",0)),0)
    into n_quit, n_reneg from contratos_financeiros where "IDAluno" = p_id;

  if n_pag + n_venc > 0 then
    pont := case when n_pag > 0 then round((n_dia + n_5 * 0.8 + n_15 * 0.5 + n_mais * 0.2) / n_pag * 1000) else 0 end;
    select coalesce(sum(case when hoje - "DataVencimento" <= 15 then 150 when hoje - "DataVencimento" <= 60 then 300 else 500 end),0) into pen
      from titulos_financeiros where "IDAluno" = p_id and "SituacaoOriginal" = 'Vencido' and "DataRecebimento" is null
      and "DataVencimento" >= hoje - interval '24 months' and coalesce("ClassificacaoTitulo",'') <> 'Sem matrícula vinculada';
    sit := greatest(0, 1000 - pen);
    hist := case when n_quit = 0 then 800 else greatest(500, 1000 - 100 * n_reneg) end;
    adim := round(pont * 0.5 + sit * 0.3 + hist * 0.2);
    if n_pag > 0 then mot_a := mot_a || jsonb_build_object('s', case when n_dia::numeric / n_pag >= 0.8 then '+' else '•' end,
      't', n_pag || ' parcelas pagas nos últimos 24 meses: ' || n_dia || ' em dia, ' || n_5 || ' com 1 a 5 dias de atraso, ' || n_15 || ' com 6 a 15 dias' || case when n_mais > 0 then ' e ' || n_mais || ' com mais de 15' else '' end); end if;
    mot_a := mot_a || case when n_venc = 0 then jsonb_build_object('s','+','t','Nenhuma parcela vencida em aberto')
      else jsonb_build_object('s','−','t', n_venc || case when n_venc > 1 then ' parcelas vencidas' else ' parcela vencida' end || ' em aberto: ' || cora_brl(v_venc) || ' (a mais antiga há ' || max_d || ' dias)') end;
    mot_a := mot_a || jsonb_build_object('s', case when n_reneg > 0 then '•' else '+' end, 't', n_quit || ' contratos quitados' || case when n_reneg > 0 then '; ' || n_reneg || ' renegociação(ões)' else ', sem renegociação' end);
    pil := pil || jsonb_build_object('id','adim','nome','Adimplência','nota',adim,'peso',pesos[1],
      'fonte','Títulos e contratos do CORA (Sophia, Asaas, Pagar.me)',
      'subs', jsonb_build_array(jsonb_build_object('nome','Pontualidade','peso',50,'nota',pont), jsonb_build_object('nome','Situação atual','peso',30,'nota',sit), jsonb_build_object('nome','Histórico de contratos','peso',20,'nota',hist)),
      'motivos', mot_a, 'extra', jsonb_build_object('pagas',n_pag,'em_dia',n_dia,'ate5',n_5,'ate15',n_15,'mais15',n_mais,'vencidas',n_venc,'valor_vencido',v_venc));
  end if;

  ------------------------------------------------------------------ Engajamento (matrículas ativas com Moodle)
  select count(*), avg(case when coalesce(em."MediaTurma",0) > 0 then least(1, coalesce(em."PercentualConclusao",0) / em."MediaTurma") * 1000 when coalesce(em."PercentualConclusao",0) > 0 then 1000 else 500 end),
         avg(case when em."DiasSemAcesso" is null then 0 when em."DiasSemAcesso" <= 7 then 1000 when em."DiasSemAcesso" <= 15 then 750 when em."DiasSemAcesso" <= 30 then 500 when em."DiasSemAcesso" <= 60 then 250 else 0 end)
    into n_eng, prog, rec
  from engajamento_moodle em join matriculas m on m."IDMatrícula" = em."IDMatrícula"
  where em."IDAluno" = p_id and m."StatusMatricula" = 'Ativa';
  if n_eng > 0 then
    select avg(case when dm."StatusDoc" = 'Aprovado' then 1000 when dm."StatusDoc" in ('Em análise','Necessita ajustes') then 700
                    when dm."StatusDoc" = 'Pendente' and hoje - m."DataEntrada" > 60 then 200 when dm."StatusDoc" = 'Pendente' then 600 end)
      into docn
    from documentacao_moodle dm join matriculas m on m."IDMatrícula" = dm."IDMatrícula"
    where dm."IDAluno" = p_id and m."StatusMatricula" = 'Ativa';
    eng := round(case when docn is null then prog * 0.6 + rec * 0.4 else prog * 0.5 + rec * 0.3 + docn * 0.2 end);
    for e in select em.*, m."DataEntrada" from engajamento_moodle em join matriculas m on m."IDMatrícula" = em."IDMatrícula" where em."IDAluno" = p_id and m."StatusMatricula" = 'Ativa' loop
      mot_e := mot_e || jsonb_build_object('s', case when coalesce(e."PercentualConclusao",0) >= coalesce(e."MediaTurma",0) then '+' else '−' end,
        't', coalesce(e."AtividadesConcluidas",0) || ' de ' || coalesce(e."AtividadesTotal",0) || ' atividades (' || round(coalesce(e."PercentualConclusao",0)) || '%), média da turma ' || round(coalesce(e."MediaTurma",0)) || '%');
      mot_e := mot_e || jsonb_build_object('s', case when coalesce(e."DiasSemAcesso",999) <= 15 then '+' when e."DiasSemAcesso" <= 30 then '•' else '−' end,
        't', case when e."UltimoAcesso" is null then 'Sem acesso registrado no Moodle' else 'Último acesso em ' || to_char(e."UltimoAcesso"::date, 'DD/MM/YYYY') || ' (' || coalesce(e."DiasSemAcesso",0) || ' dias)' end);
    end loop;
    for d in select dm."StatusDoc", m."DataEntrada" from documentacao_moodle dm join matriculas m on m."IDMatrícula" = dm."IDMatrícula" where dm."IDAluno" = p_id and m."StatusMatricula" = 'Ativa' loop
      mot_e := mot_e || jsonb_build_object('s', case when d."StatusDoc" = 'Aprovado' then '+' when d."StatusDoc" = 'Pendente' then '−' else '•' end,
        't', 'Documentação: ' || lower(coalesce(d."StatusDoc",'sem informação')) || case when d."StatusDoc" = 'Pendente' then ' desde a matrícula (' || to_char(d."DataEntrada", 'MM/YYYY') || ')' else '' end);
    end loop;
    pil := pil || jsonb_build_object('id','eng','nome','Engajamento','nota',eng,'peso',pesos[2],'fonte','Moodle: matrículas ativas',
      'subs', case when docn is null then jsonb_build_array(jsonb_build_object('nome','Progresso × turma','peso',60,'nota',round(prog)), jsonb_build_object('nome','Acesso recente','peso',40,'nota',round(rec)))
              else jsonb_build_array(jsonb_build_object('nome','Progresso × turma','peso',50,'nota',round(prog)), jsonb_build_object('nome','Acesso recente','peso',30,'nota',round(rec)), jsonb_build_object('nome','Documentação','peso',20,'nota',round(docn))) end,
      'motivos', mot_e);
  end if;

  ------------------------------------------------------------------ Relacionamento
  select count(distinct extract(year from "DataEntrada")), extract(epoch from age(hoje, min("DataEntrada"))) / 31557600
    into anos_compra, anos_casa
  from matriculas where "IDAluno" = p_id and coalesce("StatusMatricula",'') not ilike 'cancel%' and "DataEntrada" is not null;
  select coalesce(sum("ValorRecebido"),0) into valor from contratos_financeiros where "IDAluno" = p_id;
  if anos_compra > 0 then
    recp := case when anos_compra >= 4 then 1000 when anos_compra = 3 then 800 when anos_compra = 2 then 600 else 300 end;
    valn := case when valor >= 40000 then 1000 when valor >= 20000 then 850 + (valor - 20000) / 20000 * 150 when valor >= 10000 then 700 + (valor - 10000) / 10000 * 150
                 when valor >= 5000 then 550 + (valor - 5000) / 5000 * 150 when valor >= 1000 then 350 + (valor - 1000) / 4000 * 200 else 100 + valor / 1000 * 250 end;
    casan := least(1000, 200 + coalesce(anos_casa,0) * 180);
    rel := round(recp * 0.4 + valn * 0.35 + casan * 0.25);
    mot_r := jsonb_build_array(
      jsonb_build_object('s', case when anos_compra >= 2 then '+' else '•' end, 't', 'Comprou em ' || anos_compra || case when anos_compra > 1 then ' anos diferentes' else ' ano' end),
      jsonb_build_object('s', case when valor >= 5000 then '+' else '•' end, 't', cora_brl(valor) || ' já recebidos'),
      jsonb_build_object('s', case when anos_casa >= 2 then '+' else '•' end, 't', 'Aluno há ' || case when anos_casa < 1 then 'menos de 1 ano' else floor(anos_casa) || case when floor(anos_casa) > 1 then ' anos' else ' ano' end end));
    pil := pil || jsonb_build_object('id','rel','nome','Relacionamento','nota',rel,'peso',pesos[3],'fonte','Matrículas e contratos do CORA',
      'subs', jsonb_build_array(jsonb_build_object('nome','Recompra','peso',40,'nota',recp), jsonb_build_object('nome','Valor investido','peso',35,'nota',round(valn)), jsonb_build_object('nome','Tempo de casa','peso',25,'nota',round(casan))),
      'motivos', mot_r);
  end if;

  ------------------------------------------------------------------ Estabilidade
  select count(*) filter (where "StatusMatricula" = 'Cancelada'), count(*) filter (where "StatusMatricula" = 'Trancada'), count(*) filter (where "StatusMatricula" = 'Transferida')
    into n_canc, n_tranc, n_transf from matriculas where "IDAluno" = p_id;
  movn := greatest(0, 1000 - 400 * n_canc - 200 * n_tranc - 100 * n_transf);
  select count(*) into n_div from contratos_financeiros where "IDAluno" = p_id and "StatusContrato" = 'Divergência encontrada';
  select count(*) into n_sem from titulos_financeiros where "IDAluno" = p_id and "ClassificacaoTitulo" = 'Sem matrícula vinculada' and "DataRecebimento" is null and "SituacaoOriginal" in ('Vencido','A receber');
  -- Aluno internacional (coluna AlunoInternacional = Sim): CPF e CEP não são obrigatórios e contam como completos
  cad := (case when length(regexp_replace(coalesce(a."CPF",''),'\D','','g')) = 11 or coalesce(a."AlunoInternacional",'') ~* '^(sim|s|true|1)$' then 200 else 0 end)
       + (case when coalesce(a."CEP",'') <> '' or coalesce(a."AlunoInternacional",'') ~* '^(sim|s|true|1)$' then 200 else 0 end)
       + (case when coalesce(a."Telefone",'') <> '' then 200 else 0 end)
       + (case when a."DataNasc" is not null then 200 else 0 end)
       + (case when coalesce(a."IDMoodleUsuario",'') <> '' then 200 else 0 end);
  cad := greatest(0, cad - 100 * least(3, n_div + n_sem));
  est := round(movn * 0.6 + cad * 0.4);
  mot_s := jsonb_build_array(jsonb_build_object('s', case when n_canc + n_tranc + n_transf = 0 then '+' else '−' end,
    't', case when n_canc + n_tranc + n_transf = 0 then 'Nenhum cancelamento, trancamento ou transferência'
      else concat_ws(', ', case when n_canc > 0 then n_canc || ' cancelamento(s)' end, case when n_tranc > 0 then n_tranc || ' trancamento(s)' end, case when n_transf > 0 then n_transf || ' transferência(s)' end) end));
  mot_s := mot_s || jsonb_build_object('s', case when cad + 100 * least(3, n_div + n_sem) >= 1000 then '+' else '−' end, 't', 'Cadastro: ' || ((cad + 100 * least(3, n_div + n_sem)) / 200)::int || ' de 5 itens completos (CPF, CEP, telefone, nascimento, Moodle)');
  if n_div + n_sem > 0 then mot_s := mot_s || jsonb_build_object('s','−','t', concat_ws(' e ', case when n_div > 0 then n_div || ' contrato(s) com divergência' end, case when n_sem > 0 then n_sem || ' título(s) sem matrícula' end) || ' para revisar'); end if;
  pil := pil || jsonb_build_object('id','est','nome','Estabilidade','nota',est,'peso',pesos[4],'fonte','Movimentações e cadastro do CORA',
    'subs', jsonb_build_array(jsonb_build_object('nome','Movimentações','peso',60,'nota',movn), jsonb_build_object('nome','Qualidade do cadastro','peso',40,'nota',cad)),
    'motivos', mot_s);

  -- pesos: pilar sem dados sai e os outros dividem o peso
  select sum((p->>'peso')::numeric) into soma_p from jsonb_array_elements(pil) p;
  select coalesce(jsonb_agg(p || jsonb_build_object('peso_efetivo', round((p->>'peso')::numeric / soma_p * 100), 'pontos', round((p->>'nota')::numeric * (p->>'peso')::numeric / soma_p))), '[]')
    into pil from jsonb_array_elements(pil) p;
  select sum((p->>'pontos')::numeric) into tot from jsonb_array_elements(pil) p;
  score := round(tot);
  faixa := case when score > 800 then 'Excelente' when score > 600 then 'Bom' when score > 300 then 'Atenção' else 'Risco alto' end;

  return jsonb_build_object('score', score, 'faixa', faixa, 'perfil', perfil, 'calculado_em', now(), 'pilares', pil,
    'nivel', jsonb_build_object('nivel', niv.nivel, 'grau', niv.grau, 'trilha', niv.trilha,
      'carteira', jsonb_build_object('cortesia', niv.cortesia, 'eventos', niv.eventos, 'cursos', niv.cursos, 'formacoes', niv.formacoes, 'pos', niv.pos, 'te', niv.te)));
end $$;

revoke all on function public.cora_niveis(text) from public, anon;
revoke all on function public.cora_niveis_resumo() from public, anon;
revoke all on function public.aluno_indicadores(text) from public, anon;
grant execute on function public.cora_niveis(text) to authenticated;
grant execute on function public.cora_niveis_resumo() to authenticated;
grant execute on function public.aluno_indicadores(text) to authenticated;

-- 4) Gravação noturna (16/12/2026): tabelas aluno_indicadores_cache e aluno_score_historico, funções internas
--    aluno_indicadores_calc / cora_niveis_calc (sem checar permissão, só para o recálculo) e
--    cora_recalcular_indicadores(p_lote), chamada pelo n8n toda madrugada. aluno_indicadores passou a só
--    conferir a permissão e chamar aluno_indicadores_calc; cora_niveis_resumo passou a contar aluno_indicadores_cache.
--    O SQL completo está na migração "aluno_indicadores_cache" do Supabase.

-- Aluno internacional (16/12/2026): coluna vinda da aba ALUNOS do CORA
alter table public.alunos add column if not exists "AlunoInternacional" text;

-- 24/12/2026: cortesia é nível 1 em qualquer categoria. Em cora_niveis_calc e cora_niveis, antes do "FTEON/FTEPRES → 6":
--   when coalesce(c."NomeCurto",'') ilike 'Básico%'
--     or coalesce(m."Observacoes",'') like '%"origem":"formulario_cortesia"%'
--     or exists (select 1 from contratos_financeiros k where k."IDMatrícula" = m."IDMatrícula" and coalesce(k."ValorContratado", 0) = 0
--                and (k."FormaPagamentoVenda" ilike '%cortesia%' or k."CategoriaIngresso" ilike '%cortesia%' or k."OrigemContrato" ilike '%cortesia%')) then 1
-- (a versão em vigor está no banco: pg_get_functiondef('cora_niveis_calc(text)'))
