-- Cliente no Omie (LMW) para cada matrícula nova de pós, especialização e formação com cobrança.
-- O fluxo do n8n "OMIE · Matrícula nova → cliente na LMW" chama cora_omie_pegar (a cada 10 min), procura o CPF no Omie, cria só se não existir
-- e devolve por cora_omie_gravar. A situação aparece na etapa Cliente no Omie do Acompanhamento das solicitações.
-- Só cadastro: nenhum contrato, título ou cobrança.
create table if not exists public.cora_omie_clientes (
  id_matricula text primary key, status text not null default 'pendente' check (status in ('pendente', 'processando', 'ok', 'erro', 'revisar')),
  codigo_cliente bigint, criado boolean, msg text, tentativas integer not null default 0,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(), feito_em timestamptz);
alter table public.cora_omie_clientes enable row level security;
revoke all on public.cora_omie_clientes from anon, authenticated;

create or replace function public.cora_omie_pegar(p_simular boolean default false) returns setof jsonb
language plpgsql security definer set search_path to 'public' as $f$
begin
  -- matrículas novas (as mesmas da tarefa do Sophia), menos cortesia
  insert into cora_omie_clientes (id_matricula)
  select f.id_matricula from cora_mat_financeiro f
    left join lateral (select * from contratos_financeiros x where x."IDMatrícula" = f.id_matricula order by x.created_at desc limit 1) ct on true
    left join vendas_pipedrive v on v.deal_id = substring(f.id_matricula from '^MT9P(\d{1,15})')::bigint
   where not coalesce(ct."FormaPagamentoVenda" = 'Cortesia' or ct."OrigemContrato" ilike '%CURSOS CORTESIA%' or v.cortesia, false)
  on conflict do nothing;
  return query
  with alvo as (
    select o.id_matricula from cora_omie_clientes o join matriculas m on m."IDMatrícula" = o.id_matricula and m."StatusMatricula" = 'Ativa'
     where o.status = 'pendente' or (o.status = 'erro' and o.tentativas < 5 and o.atualizado_em < now() - interval '30 minutes')
        or (o.status = 'processando' and o.tentativas < 5 and o.atualizado_em < now() - interval '20 minutes')
        or (o.status = 'revisar' and o.atualizado_em < now() - interval '6 hours')     -- falta CPF: tenta de novo quando o cadastro for corrigido
     order by o.criado_em limit 5
  ), up as (
    update cora_omie_clientes o set status = 'processando', tentativas = case when o.status = 'revisar' then o.tentativas else o.tentativas + 1 end, atualizado_em = now()
     from alvo where o.id_matricula = alvo.id_matricula and not p_simular returning o.id_matricula
  )
  select jsonb_build_object('id_matricula', o.id_matricula, 'tentativas', o.tentativas, 'simular', p_simular, 'id_aluno', a."IDAluno", 'pagador', r.pagador,
    'nome', btrim(case when r.pagador then a."RespFinNome" else a."NomeCompleto" end),
    'doc', case when r.pagador then r.doc else regexp_replace(coalesce(a."CPF", ''), '\D', '', 'g') end,
    'email', lower(btrim(coalesce(case when r.pagador then nullif(a."RespFinEmail", '') end, a."Email", ''))),
    'fone', regexp_replace(case when r.pagador then coalesce(a."RespFinTelefone", '') else coalesce(a."DDD Telefone", '') || coalesce(a."Telefone", '') end, '\D', '', 'g'),
    'endereco', case when r.pagador then '' else coalesce(btrim(a."Endereço"), '') end, 'numero', case when r.pagador then '' else coalesce(btrim(a."Número"), '') end,
    'complemento', case when r.pagador then '' else coalesce(btrim(a."Complemento"), '') end, 'bairro', case when r.pagador then '' else coalesce(btrim(a."Bairro"), '') end,
    'cidade', case when r.pagador then '' else coalesce(btrim(a."Cidade"), '') end, 'estado', case when r.pagador then '' else upper(coalesce(btrim(a."Estado"), '')) end,
    'cep', case when r.pagador then '' else regexp_replace(coalesce(a."CEP", ''), '\D', '', 'g') end)
  from cora_omie_clientes o join alvo on alvo.id_matricula = o.id_matricula
  join matriculas m on m."IDMatrícula" = o.id_matricula join alunos a on a."IDAluno" = m."IDAluno"
  cross join lateral (select regexp_replace(coalesce(a."RespFinCPF", ''), '\D', '', 'g') doc) d
  cross join lateral (select d.doc, (length(d.doc) in (11, 14) and coalesce(btrim(a."RespFinNome"), '') <> '') pagador) r;
end $f$;

create or replace function public.cora_omie_gravar(p_id text, p_status text, p_codigo bigint default null, p_criado boolean default null, p_msg text default null) returns void
language sql security definer set search_path to 'public' as $f$
  update cora_omie_clientes set status = p_status, codigo_cliente = coalesce(p_codigo, codigo_cliente), criado = coalesce(p_criado, criado), msg = left(p_msg, 300),
    atualizado_em = now(), feito_em = case when p_status = 'ok' then now() end where id_matricula = p_id;
$f$;
revoke execute on function public.cora_omie_pegar(boolean) from anon, authenticated, public;
revoke execute on function public.cora_omie_gravar(text, text, bigint, boolean, text) from anon, authenticated, public;
grant execute on function public.cora_omie_pegar(boolean) to service_role;
grant execute on function public.cora_omie_gravar(text, text, bigint, boolean, text) to service_role;

update public.cora_andamento_prazos set ativo = true, horas = 24, explicacao = 'Pós e formações: cliente criado sozinho no Omie da LMW (a cada 10 minutos)' where etapa = 'omie';
do $m$
declare d text; a text;
begin
  select pg_get_functiondef('public.cora_andamento(integer)'::regprocedure) into d;
  if position('cora_omie_clientes' in d) = 0 then
    a := $a$cora_and_passo('omie', case when d.stm <> 'Cancelada' and 'omie' = any (fm.etapas) then 'pe' end, null, 'cadastro pelo financeiro', fm.criado_em, d.marcas)$a$;
    if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'cora_andamento mudou (omie)'; end if;
    d := replace(d, a, $b$cora_and_passo('omie', case when d.stm = 'Cancelada' or ox.status is null then null when ox.status = 'ok' then 'ok' when ox.status in ('erro', 'revisar') then 'er' else 'pe' end,
                        ox.feito_em, coalesce(ox.msg, 'entra sozinho em até 10 minutos'), ox.criado_em, d.marcas)$b$);
    a := 'left join cora_mat_financeiro fm on fm.id_matricula = d.idm';
    if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'cora_andamento mudou (join)'; end if;
    execute replace(d, a, a || E'\n    left join cora_omie_clientes ox on ox.id_matricula = d.idm');
  end if;
end $m$;
