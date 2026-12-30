-- Anotação final no negócio do Pipedrive quando o processo da matrícula conclui. Fluxo n8n K8loUTpUYaX1alk0 (a cada 15 min):
-- cora_and_notas_reservar -> POST /v1/notes -> cora_and_notas_gravar. pd_nota: null = a anotar; 'anterior' = concluída antes de 30/12/2026;
-- 'enviando' = reservada (se ficar assim, o Pipedrive recusou: conferir o fluxo e voltar para null); número = id da anotação.
alter table public.cora_andamento_concluidas add column if not exists pd_nota text;
alter table public.cora_andamento_concluidas add column if not exists pd_nota_em timestamptz;

create or replace function public.cora_and_notas_pegar() returns setof jsonb language sql stable security definer set search_path to 'public' as $f$
  with c as (
    select substring(ref from '^MT9P(\d{1,15})')::bigint deal, ref, item, concluida_em from cora_andamento_concluidas
    where tipo = 'matricula' and vez = 1 and pd_nota is null and ref ~ '^MT9P\d' and concluida_em > now() - interval '15 days'
  ), pronto as (   -- combo: espera todas as matrículas do negócio concluírem
    select deal from c group by deal
    having not exists (select 1 from matriculas m where m."IDMatrícula" ~ ('^MT9P' || deal || '(__|$)') and m."StatusMatricula" = 'Ativa'
                         and not exists (select 1 from cora_andamento_concluidas z where z.tipo = 'matricula' and z.ref = m."IDMatrícula"))
    order by deal limit 10)
  select jsonb_build_object('deal_id', c.deal, 'refs', jsonb_agg(c.ref), 'content',
    '<b>✅ PROCESSO CONCLUÍDO NO CORA</b><br>' || string_agg('<br><b>' || replace(replace(split_part(c.item->>'titulo', ' · ', 2), '&', '&amp;'), '<', '&lt;') || '</b><br>' ||
      (select string_agg('✓ ' || (e->>'n') || coalesce(' · ' || to_char((nullif(e->>'em', ''))::timestamptz at time zone 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI'), '')
                || case when (e->>'mao')::boolean then ' · ' || replace(replace(coalesce(e->>'msg', 'feito à mão'), '&', '&amp;'), '<', '&lt;') else '' end, '<br>' order by o)
         from jsonb_array_elements(c.item->'etapas') with ordinality t(e, o)), '<br>' order by c.ref)
    || '<br><br>Ficha do aluno: <a href="https://cora.wainerpsicologia.com.br/cora/#aluno/' || min(c.item->>'aluno') || '">abrir no Cora</a>')
  from c join pronto using (deal) group by c.deal;
$f$;
create or replace function public.cora_and_notas_reservar() returns setof jsonb language plpgsql security definer set search_path to 'public' as $f$
declare n jsonb;
begin
  for n in select * from cora_and_notas_pegar() loop
    update cora_andamento_concluidas set pd_nota = 'enviando', pd_nota_em = now() where tipo = 'matricula' and vez = 1 and pd_nota is null and n->'refs' ? ref;
    return next n;
  end loop;
end $f$;
create or replace function public.cora_and_notas_gravar(p_refs jsonb, p_nota text) returns void language sql security definer set search_path to 'public' as $f$
  update cora_andamento_concluidas set pd_nota = coalesce(nullif(p_nota, ''), 'feita'), pd_nota_em = now() where tipo = 'matricula' and vez = 1 and (pd_nota is null or pd_nota = 'enviando') and p_refs ? ref;
$f$;
revoke execute on function public.cora_and_notas_pegar(), public.cora_and_notas_reservar(), public.cora_and_notas_gravar(jsonb, text) from anon, authenticated, public;
grant execute on function public.cora_and_notas_pegar(), public.cora_and_notas_reservar(), public.cora_and_notas_gravar(jsonb, text) to service_role;

-- cora_andamento também devolve 'prazos' = {etapa: {n, h, a, r}} (logo depois de pode_marcar), para a consulta "Como funciona"
