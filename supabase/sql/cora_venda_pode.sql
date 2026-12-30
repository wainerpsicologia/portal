-- Venda parada é do Comercial: a consultora trata os negócios dela; a gestão comercial (comercial.leads) e o Educacional, qualquer um.
-- Usada por cora_venda_reprocessar, cora_venda_resolver e cora_andamento (campo pode_vendas).
create or replace function public.cora_venda_pode(p_neg text) returns boolean language sql stable security definer set search_path to 'public' as $f$
  select coalesce(portal_tem('educacional.novos') or portal_tem('comercial.leads')
    or exists (select 1 from vendas_pipedrive v join dist_consultoras d on d.pipedrive_user_id::text = v.owner_id::text
               where v.deal_id::text = p_neg and lower(d.email) = portal_meu_email()), false);
$f$;
revoke execute on function public.cora_venda_pode(text) from anon, authenticated, public;
