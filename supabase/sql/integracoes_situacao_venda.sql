-- =====================================================================
-- Mapeamento: situação de venda do produto ou da turma (22/12/2026)
-- 'nao_vende' = não é mais vendido · 'sem_matriculas' = não aceita novas matrículas. Sem registro = em venda.
-- Só tira da conferência o que serve para venda nova. As automações continuam reconhecendo o produto.
-- =====================================================================
create table if not exists public.cora_produto_vendas (
  id_produto text not null references public.cora_produtos(id) on delete cascade,
  turma text not null default '',           -- '' = o produto inteiro
  situacao text not null check (situacao in ('nao_vende', 'sem_matriculas')),
  motivo text, por text, em timestamptz not null default now(),
  primary key (id_produto, turma)
);
alter table public.cora_produto_vendas enable row level security;
create policy portal_ler on public.cora_produto_vendas for select to authenticated using ((select portal_tem('integracoes.mapeamento')));
revoke all on public.cora_produto_vendas from anon, authenticated;
grant select on public.cora_produto_vendas to authenticated;
grant all on public.cora_produto_vendas to service_role;

create or replace function public.cora_produto_situacao(p_id text, p_turma text, p_situacao text, p_motivo text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare quem text := lower(coalesce(auth.jwt()->>'email', '')); t text := btrim(coalesce(p_turma, '')); ant text; r text;
begin
  if not (select portal_tem('integracoes.mapeamento_editar')) then raise exception 'Sem permissão para editar o mapeamento das integrações.'; end if;
  if p_situacao is null or p_situacao not in ('venda', 'nao_vende', 'sem_matriculas') then raise exception 'Situação desconhecida.'; end if;
  if not exists (select 1 from cora_produtos where id = p_id) then raise exception 'Produto não encontrado.'; end if;
  if t <> '' and not exists (select 1 from cora_produto_itens i join cora_integracoes c on c.id = i.id_integracao where i.id_produto = p_id and btrim(coalesce(c.dados->>'IDTurma', '')) = t) then
    raise exception 'Turma não encontrada neste produto.'; end if;
  select situacao into ant from cora_produto_vendas where id_produto = p_id and turma = t;
  ant := coalesce(ant, 'venda');
  if ant = p_situacao then return jsonb_build_object('ok', true, 'mudou', false); end if;
  if p_situacao = 'venda' then delete from cora_produto_vendas where id_produto = p_id and turma = t;
  else insert into cora_produto_vendas (id_produto, turma, situacao, motivo, por, em) values (p_id, t, p_situacao, nullif(btrim(coalesce(p_motivo, '')), ''), quem, now())
    on conflict (id_produto, turma) do update set situacao = excluded.situacao, motivo = excluded.motivo, por = excluded.por, em = now();
  end if;
  insert into cora_integracoes_hist (id_integracao, acao, campos, antes, depois, motivo, por)
    select c.id, 'alterar', array['SituacaoVenda'], jsonb_build_object('SituacaoVenda', case ant when 'nao_vende' then 'Não é mais vendido' when 'sem_matriculas' then 'Sem novas matrículas' else 'Em venda' end), jsonb_build_object('SituacaoVenda', case p_situacao when 'nao_vende' then 'Não é mais vendido' when 'sem_matriculas' then 'Sem novas matrículas' else 'Em venda' end), nullif(btrim(coalesce(p_motivo, '')), ''), quem
    from cora_produto_itens i join cora_integracoes c on c.id = i.id_integracao
    where i.id_produto = p_id and c.ativo and (t = '' or btrim(coalesce(c.dados->>'IDTurma', '')) = t);
  return jsonb_build_object('ok', true, 'mudou', true);
end $$;
revoke execute on function public.cora_produto_situacao(text, text, text, text) from public, anon;
grant execute on function public.cora_produto_situacao(text, text, text, text) to authenticated;

-- Conferência: fora de venda, o que só serve para venda nova vira "não se aplica" (bot, Sophia e RD continuam)
do $patch$
declare d text := pg_get_functiondef('public.cora_integracao_checar(text, jsonb)'::regprocedure); a text; n text;
begin
  if d like '%cora_produto_vendas%' then return; end if;
  a := E'  primeiro record;\n';
  if position(a in d) = 0 then raise exception 'PATCH: declaração não encontrada'; end if;
  d := replace(d, a, a || E'  fv record; fvtem boolean; fvtxt text;\n');
  a := E'  return jsonb_build_object(\n    ''id'', p_id,\n    ''v'', ehVenda,';
  if position(a in d) = 0 then raise exception 'PATCH: retorno não encontrado'; end if;
  n := $n$  -- situação de venda do produto ou da turma (integracoes_situacao_venda.sql)
  select pv.* into fv from cora_produto_itens pi join cora_produto_vendas pv on pv.id_produto = pi.id_produto and pv.turma in ('', btrim(coalesce(d->>'IDTurma', '')))
    where pi.id_integracao = p_id order by (pv.turma = '') desc limit 1;
  fvtem := found and ehVenda;
  if fvtem then
    fvtxt := case when fv.turma = '' then 'produto ' else 'turma ' end || case fv.situacao when 'nao_vende' then 'que não é mais vendid' || case when fv.turma = '' then 'o' else 'a' end else 'sem novas matrículas' end;
    it := coalesce((select jsonb_agg(case when e->>'n' <> 'na' and e->>'a' in ('venda', 'matricula', 'prazo', 'moodle', 'email', 'contrato', 'omie')
        then e || jsonb_build_object('n', 'na', 'm', 'Não se aplica: ' || fvtxt || coalesce(' (' || fv.motivo || ')', ''), 'orig', e->>'m', 'orig_n', e->>'n', 'por', fv.por, 'em', fv.em, 'fv', true) else e end order by o)
      from jsonb_array_elements(it) with ordinality t(e, o)), '[]'::jsonb);
  end if;

  return jsonb_build_object(
    'fora', case when fvtem then fv.situacao end,
    'id', p_id,
    'v', ehVenda,$n$;
  execute replace(d, a, n);
end $patch$;

-- Prazo de acesso de turma conta da data de início da turma (22/12/2026): a conferência diz de quando conta e avisa quando falta o início
do $patch$
declare d text := pg_get_functiondef('public.cora_integracao_checar(text, jsonb)'::regprocedure); a text; n text;
begin
  if d like '%prazo conta do início da turma%' then return; end if;
  a := E'  fv record; fvtem boolean; fvtxt text;\n';
  if position(a in d) = 0 then raise exception 'PATCH: declaração não encontrada'; end if;
  d := replace(d, a, a || E'  ti record; tfim date; tdias text;\n');
  a := '  -- situação de venda do produto ou da turma (integracoes_situacao_venda.sql)';
  if position(a in d) = 0 then raise exception 'PATCH: ponto não encontrado'; end if;
  n := $n$  -- prazo conta do início da turma, quando a turma tem data de início no CORA
  if ehVenda and coalesce(array_length(vturmas, 1), 0) = 1 and exists (select 1 from jsonb_array_elements(it) e where e->>'a' = 'prazo' and e->>'n' = 'ok') then
    select tt."DataInicio" ini, coalesce(nullif(tt."NomeExibicao", ''), tt."TurmaOriginal", tt."IDTurma") nome, cc."ModeloAcesso" modelo, btrim(coalesce(cc."TempoAcesso", '')) tempo,
        exists (select 1 from turmas o where o."IDCurso" = tt."IDCurso" and o."DataInicio" is not null and coalesce(o."SituacaoTurma", '') ~* 'andamento') irmas
      into ti from turmas tt left join cursos cc on cc."IDCurso" = tt."IDCurso" where tt."IDTurma" = vturmas[1];
    if found then
      tdias := case when nprazo <> '' then nprazo else ti.tempo end;
      if ti.ini is not null and tdias ~ '^\d{1,5}$' then
        tfim := case when nprazo <> '' and unid = 'meses' then (ti.ini + make_interval(months => tdias::int))::date else ti.ini + tdias::int end;
        it := (select jsonb_agg(case when e->>'a' <> 'prazo' then e when tfim <= hoje
            then e || jsonb_build_object('n', 'falta', 'm', (e->>'m') || ' · conta do início da turma (' || to_char(ti.ini, 'DD/MM/YYYY') || ') e já terminou em ' || to_char(tfim, 'DD/MM/YYYY') || ': uma venda nova vai parar.', 'c', jsonb_build_array('PrazoAcessoValor', 'IDTurma'))
            else e || jsonb_build_object('m', (e->>'m') || ' · conta do início da turma (' || to_char(ti.ini, 'DD/MM/YYYY') || '), acesso até ' || to_char(tfim, 'DD/MM/YYYY')) end order by o)
          from jsonb_array_elements(it) with ordinality t(e, o));
      elsif ti.ini is null and coalesce(ti.modelo, '') ~* 'turma' and ti.irmas then
        it := (select jsonb_agg(case when e->>'a' <> 'prazo' then e
            else e || jsonb_build_object('n', 'aviso', 'm', (e->>'m') || ' · a turma ' || ti.nome || ' está sem data de início no CORA: o prazo contaria da data da compra. Preencha o início no cadastro da turma.', 'c', jsonb_build_array('IDTurma')) end order by o)
          from jsonb_array_elements(it) with ordinality t(e, o));
      else
        it := (select jsonb_agg(case when e->>'a' <> 'prazo' then e else e || jsonb_build_object('m', (e->>'m') || ' · conta da data da compra') end order by o) from jsonb_array_elements(it) with ordinality t(e, o));
      end if;
    end if;
  end if;

$n$ || a;
  execute replace(d, a, n);
end $patch$;
