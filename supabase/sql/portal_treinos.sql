-- Treinamentos obrigatórios: pop-up + tour (treino.js). Rascunho aparece só para quem está em "previa".
-- Ativar:  update portal_treinos set situacao = 'ativo', ativado_em = now() where id = 'solicitacoes';
-- Agendar: update portal_treinos set ativar_em = '2027-01-04 00:00:00-03' where id = 'solicitacoes';  (vira obrigatório sozinho; null cancela)
-- Refazer com todos: update portal_treinos set versao = versao + 1 where id = '…';
create table if not exists public.portal_treinos (
  id text primary key, titulo text not null, versao integer not null default 1,
  situacao text not null default 'rascunho' check (situacao in ('rascunho', 'ativo', 'encerrado')),
  setores text[] not null default '{}', permissoes text[] not null default '{}', previa text[] not null default '{}',
  criado_em timestamptz not null default now(), ativado_em timestamptz, ativar_em timestamptz);
alter table public.portal_treinos add column if not exists ativar_em timestamptz;
create table if not exists public.portal_treinos_feitos (
  treino text not null references public.portal_treinos(id), versao integer not null, email text not null, setor text, feito_em timestamptz not null default now(),
  primary key (treino, versao, email));
alter table public.portal_treinos enable row level security;
alter table public.portal_treinos_feitos enable row level security;
revoke all on public.portal_treinos, public.portal_treinos_feitos from anon, authenticated;

create or replace function public.treino_pendente() returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select jsonb_build_object('id', t.id, 'titulo', t.titulo, 'setor', u.setor, 'previa', not t.vale)
  from (select *, situacao = 'ativo' or (situacao = 'rascunho' and coalesce(ativar_em <= now(), false)) vale from portal_treinos where situacao <> 'encerrado') t join portal_usuarios u on lower(u.email) = portal_meu_email() and u.ativo is not false
  where (not t.vale and lower(u.email) = any (t.previa))
     or (t.vale and u.setor = any (t.setores) and exists (select 1 from unnest(t.permissoes) p where portal_tem(p))
         and not exists (select 1 from portal_treinos_feitos f where f.treino = t.id and f.versao = t.versao and f.email = lower(u.email)))
  order by t.criado_em limit 1;
$f$;
create or replace function public.treino_concluir(p_id text) returns void language sql security definer set search_path to 'public' as $f$
  insert into portal_treinos_feitos (treino, versao, email, setor)
  select t.id, t.versao, lower(u.email), u.setor from portal_treinos t join portal_usuarios u on lower(u.email) = portal_meu_email() and u.ativo is not false
  where t.id = p_id and (t.situacao = 'ativo' or (t.situacao = 'rascunho' and t.ativar_em <= now())) and u.setor = any (t.setores)
  on conflict do nothing;
$f$;
revoke execute on function public.treino_pendente() from anon, public;
revoke execute on function public.treino_concluir(text) from anon, public;
grant execute on function public.treino_pendente() to authenticated;
grant execute on function public.treino_concluir(text) to authenticated;
-- cora_andamento_resumido também devolve status_erro, link, diag {o_que, como} e central_diag {status, o_que, como, link}
-- (sem as matrículas do aluno), para o Comercial ver o motivo da venda parada.
