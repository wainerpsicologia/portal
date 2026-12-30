-- Acompanhamento das solicitações: separa venda de consultora, site/Hotmart, curso gratuito, movimentação e turma.
-- cora_andamento junta o resultado em cada item: x.item || cora_and_grupo(x.item) || jsonb_build_object('situacao', …)
-- cora_andamento_resumido repassa 'grupo'. Rode depois de recriar qualquer uma das duas.
create or replace function public.cora_and_grupo(p jsonb) returns jsonb language sql stable security definer set search_path to 'public' as $f$
  with b as (
    select p->>'tipo' tipo, coalesce(p->>'sub','') sub, coalesce(p->>'via','') via, coalesce(p->>'ref','') ref,
      case when p->>'tipo' = 'venda' and p->>'ref' ~ '^\d{1,15}$' then (p->>'ref')::bigint
           when p->>'ref' ~ '^MT9P\d{1,15}' then substring(p->>'ref' from '^MT9P(\d{1,15})')::bigint end deal
  ), v as (select b.*, x.canal, x.cortesia, x.transferencia, x.consultora, x.owner_nome from b left join vendas_pipedrive x on x.deal_id = b.deal)
  select jsonb_strip_nulls(jsonb_build_object('grupo',
    case when tipo = 'movimentacao' then 'mov' when tipo = 'turma' then 'turma'
         when via ilike '%TESTE%' then 'outras'
         when sub = 'liberacao' or ref ~ 'EXT124$' or via ilike '%CURSOS CORTESIA%' or cortesia then 'gratis'
         when transferencia or sub = 'transferencia' then 'mov'
         when canal = 'Consultora' and coalesce(consultora,'') not in ('Marketing','Robson','Acadêmico') then 'consultora'
         when canal = 'Site' or via ~* '(VENDAS SITE|hotmart)' or ref !~ '^\d*$' and tipo = 'venda' then 'site'
         when canal = 'Consultora' or via ilike '%FUNIL NOVO%' or via ilike 'Pipedrive (venda%' then 'consultora'
         else 'outras' end,
    'quem', case when tipo = 'venda' then nullif(owner_nome,'') end)) from v
$f$;
revoke execute on function public.cora_and_grupo(jsonb) from anon, authenticated, public;
do $m$
declare d text; a text;
begin
  select pg_get_functiondef('public.cora_andamento(integer)'::regprocedure) into d;
  a := $a$x.item || jsonb_build_object('situacao',$a$;
  if position(a in d) > 0 then execute replace(d, a, $b$x.item || cora_and_grupo(x.item) || jsonb_build_object('situacao',$b$); end if;
  select pg_get_functiondef('public.cora_andamento_resumido(jsonb)'::regprocedure) into d;
  a := $a$'tipo', i->'tipo', 'sub'$a$;
  if position(a in d) > 0 then execute replace(d, a, $b$'tipo', i->'tipo', 'grupo', i->'grupo', 'sub'$b$); end if;
end $m$;
