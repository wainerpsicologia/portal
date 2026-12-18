-- Troca de perfil do responsável pelos sistemas (aplicado em 18/12/2026, migração portal_troca_perfil_sistemas)
--   * portal_resp_sistemas (1 linha): email = pessoa delegada; conta_sistemas = sistemas@wainerpsicologia.com.br
--   * portal_perfis_troca(): para onde quem está logado pode trocar (responsável → conta dos Sistemas e volta); vazio para os outros
--   * portal_resp_sistemas_definir(p_email): Configurações gerais › Supervisores (exige config)
--   * portal_troca_perfil_log: toda tentativa de troca (Edge Function portal-perfil)
--   * portal_eu() passou a devolver 'perfis'
create table if not exists public.portal_resp_sistemas (
  id int primary key default 1 check (id = 1),
  email text,
  conta_sistemas text not null default 'sistemas@wainerpsicologia.com.br',
  definido_em timestamptz default now(),
  definido_por text
);
alter table public.portal_resp_sistemas enable row level security;
create policy resp_sis_ler on public.portal_resp_sistemas for select to authenticated using ((select portal_tem('config')));

create table if not exists public.portal_troca_perfil_log (
  id bigint generated always as identity primary key,
  em timestamptz not null default now(),
  de text not null, para text not null, ok boolean not null default true, detalhe text
);
alter table public.portal_troca_perfil_log enable row level security;
create policy troca_log_ler on public.portal_troca_perfil_log for select to authenticated using ((select portal_tem('config')));

create or replace function public.portal_perfis_troca()
returns json language sql stable security definer set search_path = public as $$
  with r as (select lower(email) resp, lower(conta_sistemas) sis from portal_resp_sistemas where id = 1 and email is not null),
  me as (select lower(coalesce(auth.jwt()->>'email','')) e),
  alvo as (
    select case when me.e = r.resp then r.sis when me.e = r.sis then r.resp end email
    from r, me where me.e in (r.resp, r.sis) and r.resp <> r.sis
  )
  select coalesce(json_agg(json_build_object('email', u.email, 'nome', coalesce(u.nome, u.email), 'foto_url', u.foto_url, 'cargo', u.cargo)), '[]'::json)
  from alvo join portal_usuarios u on lower(u.email) = alvo.email and u.ativo is not false;
$$;
revoke execute on function public.portal_perfis_troca() from anon, public;
grant execute on function public.portal_perfis_troca() to authenticated;

create or replace function public.portal_resp_sistemas_definir(p_email text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not portal_tem('config') then raise exception 'Sem permissão.'; end if;
  if p_email is not null and p_email <> '' and not exists (select 1 from portal_usuarios where lower(email) = lower(p_email) and ativo is not false) then
    raise exception 'Essa pessoa não está ativa no CORA Wainer.';
  end if;
  update portal_resp_sistemas set email = nullif(lower(trim(p_email)), ''), definido_em = now(), definido_por = portal_meu_email() where id = 1;
end $$;
revoke execute on function public.portal_resp_sistemas_definir(text) from anon, public;
grant execute on function public.portal_resp_sistemas_definir(text) to authenticated;

-- portal_eu(): igual a antes, mais 'perfis', portal_perfis_troca()
