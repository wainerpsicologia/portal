-- =====================================================================
-- Mapeamento das integrações por PRODUTO (22/12/2026)
-- Antes: uma linha por nome em cada sistema (Pipedrive, Hotmart, Sophia, site), então o produto se repetia.
-- Agora: cora_produtos tem UM cadastro por curso, combo ou módulo; cada linha de cora_integracoes
-- (um nome/código em um sistema) pertence a um produto por cora_produto_itens.
-- As automações continuam lendo cora_integracoes (cora_integracoes_n8n): nada muda para elas.
-- =====================================================================
create table if not exists public.cora_produtos (
  id text primary key,
  nome text not null,
  cursos text[] not null default '{}',
  tipo text not null default 'curso' check (tipo in ('curso', 'combo', 'modulo', 'sem_curso')),
  chave text unique,
  obs text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  atualizado_por text
);
create sequence if not exists public.cora_produtos_seq;
revoke all on sequence public.cora_produtos_seq from anon, authenticated;

-- sem chave estrangeira para cora_integracoes de propósito: a cópia da planilha apaga e regrava aquela tabela
create table if not exists public.cora_produto_itens (
  id_integracao text primary key,
  id_produto text not null references public.cora_produtos(id),
  chave text,
  manual boolean not null default false,
  em timestamptz not null default now(),
  por text
);
create index if not exists cora_produto_itens_produto_idx on public.cora_produto_itens (id_produto);

alter table public.cora_produtos enable row level security;
alter table public.cora_produto_itens enable row level security;
drop policy if exists portal_ler on public.cora_produtos;
create policy portal_ler on public.cora_produtos for select to authenticated using ((select portal_tem('integracoes.mapeamento')));
drop policy if exists portal_ler on public.cora_produto_itens;
create policy portal_ler on public.cora_produto_itens for select to authenticated using ((select portal_tem('integracoes.mapeamento')));
revoke all on public.cora_produtos, public.cora_produto_itens from anon, authenticated;
grant select on public.cora_produtos, public.cora_produto_itens to authenticated;

create or replace function public.cora_produto_norm(t text) returns text
language sql stable set search_path = public as $$
  select btrim(regexp_replace(lower(unaccent(regexp_replace(coalesce(t, ''), '[ªº]', '', 'g'))), '[^a-z0-9]+', ' ', 'g'))
$$;

-- De qual produto é esta linha: {chave, tipo, cursos, nome}
create or replace function public.cora_produto_identificar(d jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  cs text[]; tit text := btrim(coalesce(d->>'TítuloPipedrive', '')); tsop text := btrim(coalesce(d->>'TurmaSophia', ''));
  limpo text; moodle text := btrim(coalesce(d->>'IDMoodle', '')); nomecurso text; achado text; combo boolean;
begin
  select coalesce(array_agg(distinct x order by x), '{}') into cs
    from unnest(regexp_split_to_array(coalesce(d->>'IDCurso', ''), '\s*[,;]\s*')) x where btrim(x) <> '';
  -- turma do Sophia sem curso ligado: usa o curso do CORA de mesmo nome (só para agrupar; a linha não muda)
  if cardinality(cs) = 0 and tit = '' and tsop <> '' then
    select min("IDCurso") into achado from cursos where cora_produto_norm("NomeCurso") = cora_produto_norm(tsop);
    if achado is not null then cs := array[achado]; end if;
  end if;
  limpo := btrim(regexp_replace(regexp_replace(regexp_replace(tit, '^(EAD\s*-?\s*|Hotmart\s*·\s*)', '', 'i'), '\s*\(.*$', ''), '\s+', ' ', 'g'));
  combo := cardinality(cs) > 1 or tit ~* '\mcombo\M' or lower(coalesce(d->>'TipoOferta', '')) = 'combo';
  if cardinality(cs) = 0 then
    if moodle <> '' then return jsonb_build_object('chave', 'moodle:' || moodle, 'tipo', 'sem_curso', 'cursos', cs, 'nome', coalesce(nullif(limpo, ''), nullif(tsop, ''), 'Sem nome')); end if;
    return jsonb_build_object('chave', 'nome:' || cora_produto_norm(coalesce(nullif(tit, ''), tsop)), 'tipo', 'sem_curso', 'cursos', cs, 'nome', coalesce(nullif(tit, ''), nullif(tsop, ''), 'Sem nome'));
  end if;
  -- Avançado em TE: o curso inteiro e cada módulo são produtos próprios (salas diferentes do Moodle)
  if cs = array['EXT114'] and moodle <> '' then
    return jsonb_build_object('chave', 'modulo:EXT114:' || regexp_replace(moodle, '\s', '', 'g'), 'tipo', case when position(',' in moodle) > 0 then 'curso' else 'modulo' end, 'cursos', cs,
      'nome', case when position(',' in moodle) > 0 then (select "NomeCurso" from cursos where "IDCurso" = 'EXT114') else btrim(regexp_replace(tit, '^EAD\s*', '', 'i')) end);
  end if;
  if combo and (cardinality(cs) > 1 or cs[1] like 'EXT%') then
    return jsonb_build_object('chave', 'combo:' || array_to_string(cs, '+'), 'tipo', 'combo', 'cursos', cs, 'nome', coalesce(nullif(limpo, ''), 'Combo'));
  end if;
  select "NomeCurso" into nomecurso from cursos where "IDCurso" = cs[1];
  return jsonb_build_object('chave', 'curso:' || cs[1], 'tipo', 'curso', 'cursos', cs, 'nome', coalesce(nullif(nomecurso, ''), nullif(limpo, ''), cs[1]));
end $$;

-- Liga a linha ao produto (cria o produto se for novo). O que foi movido à mão não é mexido.
create or replace function public.cora_produto_ligar(p_id text, d jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare it cora_produto_itens; k jsonb := cora_produto_identificar(d); pid text; antigo text;
begin
  select * into it from cora_produto_itens where id_integracao = p_id;
  if found and (it.manual or it.chave = k->>'chave') then return it.id_produto; end if;
  antigo := it.id_produto;
  perform pg_advisory_xact_lock(hashtext('cora_produtos'));
  select id into pid from cora_produtos where chave = k->>'chave';
  -- produto juntado a outro: a linha nova segue as linhas da mesma chave
  if pid is null then
    select id_produto into pid from cora_produto_itens where chave = k->>'chave' and id_integracao <> p_id group by id_produto order by count(*) desc limit 1;
  end if;
  if pid is null then
    pid := 'PR' || lpad(nextval('cora_produtos_seq')::text, 4, '0');
    insert into cora_produtos (id, nome, cursos, tipo, chave)
      values (pid, k->>'nome', array(select jsonb_array_elements_text(k->'cursos')), k->>'tipo', k->>'chave');
  end if;
  insert into cora_produto_itens (id_integracao, id_produto, chave) values (p_id, pid, k->>'chave')
    on conflict (id_integracao) do update set id_produto = excluded.id_produto, chave = excluded.chave, em = now();
  if antigo is not null and antigo <> pid then
    delete from cora_produtos p where p.id = antigo and not exists (select 1 from cora_produto_itens i where i.id_produto = p.id);
  end if;
  return pid;
end $$;

create or replace function public.cora_produto_ligar_gatilho() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform cora_produto_ligar(new.id, new.dados);
  return null;
exception when others then
  raise warning 'cora_produto_ligar %: %', new.id, sqlerrm; -- nunca impede gravar o mapeamento
  return null;
end $$;
drop trigger if exists cora_produto_ligar on public.cora_integracoes;
create trigger cora_produto_ligar after insert or update on public.cora_integracoes
  for each row execute function public.cora_produto_ligar_gatilho();

-- ---------- Edição pela tela ----------
create or replace function public.cora_produto_salvar(p_id text, p_nome text, p_obs text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not (select portal_tem('integracoes.mapeamento_editar')) then raise exception 'Sem permissão para editar o mapeamento das integrações.'; end if;
  if length(btrim(coalesce(p_nome, ''))) < 2 then raise exception 'Escreva o nome do produto.'; end if;
  update cora_produtos set nome = btrim(p_nome), obs = nullif(btrim(coalesce(p_obs, '')), ''), atualizado_em = now(), atualizado_por = lower(coalesce(auth.jwt()->>'email', '')) where id = p_id;
  if not found then raise exception 'Produto não encontrado.'; end if;
  return jsonb_build_object('ok', true);
end $$;

-- Move linhas para outro produto (ou para um produto novo, com p_nome). Juntar dois produtos = mover todas as linhas.
create or replace function public.cora_produto_mover(p_ids text[], p_produto text, p_nome text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pid text := nullif(btrim(coalesce(p_produto, '')), ''); quem text := lower(coalesce(auth.jwt()->>'email', '')); n int; antigos text[];
begin
  if not (select portal_tem('integracoes.mapeamento_editar')) then raise exception 'Sem permissão para editar o mapeamento das integrações.'; end if;
  if coalesce(cardinality(p_ids), 0) = 0 then raise exception 'Escolha o que mover.'; end if;
  perform pg_advisory_xact_lock(hashtext('cora_produtos'));
  if pid is null then
    if length(btrim(coalesce(p_nome, ''))) < 2 then raise exception 'Escreva o nome do produto novo.'; end if;
    pid := 'PR' || lpad(nextval('cora_produtos_seq')::text, 4, '0');
    insert into cora_produtos (id, nome, cursos, tipo, atualizado_por)
      select pid, btrim(p_nome), p.cursos, p.tipo, quem from cora_produtos p join cora_produto_itens i on i.id_produto = p.id where i.id_integracao = p_ids[1];
    if not found then raise exception 'Linha não encontrada.'; end if;
  elsif not exists (select 1 from cora_produtos where id = pid) then raise exception 'Produto de destino não encontrado.';
  end if;
  select array_agg(distinct id_produto) into antigos from cora_produto_itens where id_integracao = any(p_ids) and id_produto <> pid;
  update cora_produto_itens set id_produto = pid, manual = true, em = now(), por = quem where id_integracao = any(p_ids) and id_produto <> pid;
  get diagnostics n = row_count;
  delete from cora_produtos p where p.id = any(coalesce(antigos, '{}')) and not exists (select 1 from cora_produto_itens i where i.id_produto = p.id);
  return jsonb_build_object('ok', true, 'produto', pid, 'movidas', n);
end $$;

-- Altera de uma vez os dados comuns (Moodle, prazo, e-mail, Omie, bot, RD, contrato) em várias linhas do mesmo produto.
-- Tudo ou nada: se uma linha não passar na validação, nada é gravado. Cada linha entra no histórico.
create or replace function public.cora_produto_aplicar(p_ids text[], p_campos jsonb, p_motivo text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare x text; ant jsonb; r jsonb; n int := 0; k text; quantos int;
  ok_campos text[] := array['IDMoodle','IDCoortesMoodle','PrazoAcessoValor','PrazoAcessoUnidade','IDModeloEmailLiberacao','ModeloZapSign','NomeOficialContrato','CargaHorariaContrato',
    'DepartamentoOMIE','ProjetoOMIE','CodServicoOMIE','IDServicoOMIE','CidadePrestacaoOMIE','EtiquetaGanhoBot','EtiquetaPerdidoBot','EtiquetaGanhoTurmaBot','EtiquetaPerdidoTurmaBot','SegmentacaoGanhoRD','TagGanhoRD'];
begin
  if not (select portal_tem('integracoes.mapeamento_editar')) then raise exception 'Sem permissão para editar o mapeamento das integrações.'; end if;
  if coalesce(cardinality(p_ids), 0) = 0 then raise exception 'Nenhuma linha para alterar.'; end if;
  for k in select jsonb_object_keys(p_campos) loop
    if not (k = any(ok_campos)) then raise exception 'O campo % é próprio de cada nome: edite a linha.', k; end if;
  end loop;
  select count(distinct id_produto) into quantos from cora_produto_itens where id_integracao = any(p_ids);
  if quantos <> 1 then raise exception 'As linhas precisam ser do mesmo produto.'; end if;
  foreach x in array p_ids loop
    select dados into ant from cora_integracoes where id = x;
    if ant is null then raise exception 'Linha % não encontrada.', x; end if;
    r := cora_integracao_salvar(x, ant || p_campos, p_motivo);
    if not coalesce((r->>'ok')::boolean, false) then
      raise exception '% (%): %', coalesce(nullif(ant->>'TítuloPipedrive', ''), x), x, (select string_agg(e, ' ') from jsonb_array_elements_text(r->'erros') e);
    end if;
    if (r->>'mudou')::boolean then n := n + 1; end if;
  end loop;
  return jsonb_build_object('ok', true, 'alteradas', n);
end $$;

-- ---------- n8n ----------
-- De-para de turmas do Sophia, no formato que o fluxo lia da aba INTEGRAÇÕES
create or replace function public.cora_n8n_depara_sophia() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('values', jsonb_build_array(jsonb_build_array('IDTurma', 'IDTurmaSophia'))
    || coalesce((select jsonb_agg(jsonb_build_array(coalesce(dados->>'IDTurma', ''), coalesce(dados->>'IDTurmaSophia', '')) order by ordem) from cora_integracoes), '[]'::jsonb))
$$;

revoke execute on function public.cora_produto_norm(text), public.cora_produto_identificar(jsonb), public.cora_produto_ligar(text, jsonb), public.cora_produto_ligar_gatilho(), public.cora_n8n_depara_sophia() from public, anon, authenticated;
grant execute on function public.cora_n8n_depara_sophia() to service_role;
revoke execute on function public.cora_produto_salvar(text, text, text), public.cora_produto_mover(text[], text, text), public.cora_produto_aplicar(text[], jsonb, text) from public, anon;
grant execute on function public.cora_produto_salvar(text, text, text), public.cora_produto_mover(text[], text, text), public.cora_produto_aplicar(text[], jsonb, text) to authenticated;

-- ---------- Carga: linhas ativas primeiro, para o nome do produto vir de um cadastro em uso ----------
do $$ declare r record; begin
  for r in select id, dados from cora_integracoes
    order by ativo desc, (dados->>'Origem' = 'Hotmart' and dados->>'TítuloPipedrive' ilike '%combo%') desc, (dados->>'Origem' = 'Sophia'), ordem loop
    perform cora_produto_ligar(r.id, r.dados);
  end loop;
end $$;

-- ---------- Virada (22/12/2026) ----------
-- A fonte passou a 'portal' (cora_integracoes_cfg). O fluxo dl9NME6KuM2Vk9Sk leva as edições de volta para a aba
-- INTEGRAÇÕES, só para consulta: cora_n8n_reverso_pendentes ganhou um lote de cora_integracoes (linhas com
-- updated_at > cora_integracoes_cfg.espelho_ultimo) e cora_n8n_reverso_confirmar avança esse marcador.
-- Corpo atual das duas funções: migração integracoes_produtos_virada.
alter table public.cora_integracoes_cfg add column if not exists espelho_ultimo timestamptz not null default now();
