-- Comercial › Cancelar link de pagamento (vendas/cancelar-link/): a consultora cola o link do Asaas gerado errado,
-- confere o que será cancelado e confirma. Quem fala com o Asaas (conta LMW) e o Pipedrive é o n8n
-- (LINK · Cancelar link de pagamento, webhook cancelar-link-asaas-cora), que pega o pedido aqui e grava o resultado.
create table if not exists public.com_cancelar_links (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  criado_por text not null,
  autor_nome text,
  gestao boolean not null default false,
  link text not null,
  payment_id text not null,
  situacao text not null default 'conferir' check (situacao in ('conferir','conferindo','pronto','bloqueado','cancelar','cancelando','cancelado','erro')),
  deal_id bigint,
  motivo text,
  resumo jsonb,
  msg text,
  atualizado_em timestamptz not null default now(),
  cancelado_em timestamptz
);
create index if not exists com_cancelar_links_fila on public.com_cancelar_links (id) where situacao in ('conferir','conferindo','cancelar','cancelando');
create index if not exists com_cancelar_links_autor on public.com_cancelar_links (criado_por, id desc);
alter table public.com_cancelar_links enable row level security;
revoke all on public.com_cancelar_links from anon, authenticated;
grant select on public.com_cancelar_links to authenticated;
drop policy if exists com_cancelar_links_ver on public.com_cancelar_links;
create policy com_cancelar_links_ver on public.com_cancelar_links for select to authenticated
  using ((select portal_tem('comercial.cancelar_link')) and (criado_por = (select portal_meu_email()) or (select portal_tem('comercial.leads'))));

-- acorda o fluxo (não leva dado nenhum; o fluxo busca o pedido com a credencial dele)
create or replace function public.com_link_acordar() returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform net.http_post(url := 'https://wainer.vps-kinghost.net/webhook/cancelar-link-asaas-cora',
    body := '{"acordar":true}'::jsonb, headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 8000);
end $$;
revoke execute on function public.com_link_acordar() from public, anon, authenticated;

-- 1º passo: só confere (nada é cancelado)
create or replace function public.com_link_conferir(p_link text) returns bigint
language plpgsql security definer set search_path to 'public' as $$
declare v_cod text; v_id bigint; v_eu text := portal_meu_email();
begin
  if v_eu = '' or not portal_tem('comercial.cancelar_link') then raise exception 'Seu acesso não inclui o cancelamento de links.'; end if;
  v_cod := coalesce(substring(trim(p_link) from '^(?:https?://)?(?:www\.)?asaas\.com/i/([A-Za-z0-9_-]{6,60})/?(?:[?#].*)?$'),
                    substring(trim(p_link) from '^pay_([A-Za-z0-9_-]{6,60})$'));
  if v_cod is null then raise exception 'Este não parece um link de pagamento do Asaas. Ele começa com https://www.asaas.com/i/ e está na anotação do negócio no Pipedrive.'; end if;
  if (select count(*) from com_cancelar_links where criado_por = v_eu and criado_em > now() - interval '10 minutes') >= 20 then
    raise exception 'Muitas consultas seguidas. Espere alguns minutos.'; end if;
  insert into com_cancelar_links(criado_por, autor_nome, gestao, link, payment_id)
  values (v_eu, coalesce((select nome from portal_usuarios where lower(email) = v_eu), v_eu), portal_tem('comercial.leads'), 'https://www.asaas.com/i/' || v_cod, 'pay_' || v_cod)
  returning id into v_id;
  perform com_link_acordar();
  return v_id;
end $$;

-- 2º passo: a pessoa conferiu e confirmou; o fluxo confere tudo de novo no Asaas antes de cancelar
create or replace function public.com_link_cancelar(p_id bigint, p_motivo text) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  if not portal_tem('comercial.cancelar_link') then raise exception 'Seu acesso não inclui o cancelamento de links.'; end if;
  if length(trim(coalesce(p_motivo, ''))) < 3 then raise exception 'Informe o que estava errado no link.'; end if;
  update com_cancelar_links set situacao = 'cancelar', motivo = left(trim(p_motivo), 300), msg = null, gestao = portal_tem('comercial.leads'), atualizado_em = now()
   where id = p_id and criado_por = portal_meu_email() and situacao = 'pronto' and atualizado_em > now() - interval '30 minutes';
  if not found then raise exception 'Esta conferência expirou. Cole o link e confira de novo.'; end if;
  perform com_link_acordar();
end $$;
revoke execute on function public.com_link_conferir(text) from public, anon;
revoke execute on function public.com_link_cancelar(bigint, text) from public, anon;
grant execute on function public.com_link_conferir(text) to authenticated;
grant execute on function public.com_link_cancelar(bigint, text) to authenticated;

-- n8n: pega um pedido por vez. Pedido parado não é executado atrasado: vira erro e a pessoa confere de novo.
create or replace function public.com_link_pegar() returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare r com_cancelar_links;
begin
  update com_cancelar_links set situacao = 'erro', msg = 'O pedido demorou demais e não foi concluído. Confira o link de novo.', atualizado_em = now()
   where situacao in ('conferir','conferindo','cancelar','cancelando') and atualizado_em < now() - interval '5 minutes';
  select * into r from com_cancelar_links where situacao in ('conferir','cancelar') order by id for update skip locked limit 1;
  if r.id is null then return '[]'::jsonb; end if;
  update com_cancelar_links set situacao = case r.situacao when 'conferir' then 'conferindo' else 'cancelando' end, atualizado_em = now() where id = r.id;
  return jsonb_build_array(jsonb_build_object('id', r.id, 'passo', r.situacao, 'payment_id', r.payment_id, 'link', r.link, 'motivo', r.motivo,
    'autor', r.autor_nome, 'gestao', r.gestao,
    'autor_pd', (select pipedrive_user_id from dist_consultoras where lower(email) = r.criado_por limit 1)));
end $$;

create or replace function public.com_link_resultado(p jsonb) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  update com_cancelar_links set situacao = p->>'situacao', msg = left(p->>'msg', 600),
    deal_id = coalesce((p->>'deal_id')::bigint, deal_id),
    resumo = case when jsonb_typeof(p->'resumo') = 'object' then (p->'resumo') || jsonb_build_object('cliente',
      (select person_nome from dist_negocios where id = (p->>'deal_id')::bigint)) else resumo end,
    cancelado_em = case when p->>'situacao' = 'cancelado' then now() else cancelado_em end, atualizado_em = now()
   where id = (p->>'id')::bigint and situacao in ('conferindo','cancelando');
  return jsonb_build_object('ok', found);
end $$;
revoke execute on function public.com_link_pegar() from public, anon, authenticated;
revoke execute on function public.com_link_resultado(jsonb) from public, anon, authenticated;
grant execute on function public.com_link_pegar() to service_role;
grant execute on function public.com_link_resultado(jsonb) to service_role;

-- quem usa: consultoras e equipe do Comercial (a supervisão já tem o setor inteiro)
update public.portal_grupos set permissoes = array_append(permissoes, 'comercial.cancelar_link')
 where id::text in ('consultoras','comercial') and not ('comercial.cancelar_link' = any(permissoes));
