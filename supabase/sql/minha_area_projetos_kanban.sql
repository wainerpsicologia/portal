-- Minha área (18/12/2026): Minhas tarefas reunidas, Kanban pessoal, Meus projetos para todos e relatório de produtividade.
--
-- 1) Login do CORA por usuário (portal_usuarios.login_cora): quando o IDEquipe do CORA é diferente do e-mail do
--    CORA Wainer (ex.: thayna.alves no CORA = thayna.oliveira no CORA Wainer). Substitui o "casamento pelo primeiro nome".
-- 2) Chamados de sistemas sem responsável viram tarefa de quem é o responsável pelos sistemas (portal_resp_sistemas).
-- 3) Projetos para todos: cada pessoa vê os projetos que criou, coordena, supervisiona, participa ou em que tem tarefa;
--    quem tem integracoes.projetos vê todos (e integracoes.projetos_editar edita todos, como antes).
-- 4) Atividade de projeto ganha "status" (A fazer / Fazendo / Feita), sincronizado com "concluida".
-- 5) Kanban pessoal: minha_colunas (colunas de cada pessoa) e minha_quadro (em que coluna está cada cartão).
-- 6) minhas_tarefas_externas() devolve mais campos (prioridade, início, datas) para lista, cards, kanban e relatório.

-- ---------- 1) login do CORA ----------
alter table portal_usuarios add column if not exists login_cora text;
update portal_usuarios set login_cora = 'thayna.alves' where lower(email) = 'thayna.oliveira@wainerpsicologia.com.br';

create or replace function public.portal_meus_logins() returns text[]
language sql stable security definer set search_path = public as $$
  select array_remove(array[split_part(portal_meu_email(), '@', 1),
         (select lower(nullif(trim(login_cora), '')) from portal_usuarios where lower(email) = portal_meu_email() limit 1)], null)
$$;
revoke execute on function public.portal_meus_logins() from anon, public;
grant execute on function public.portal_meus_logins() to authenticated;

-- fotos do suporte no Calendário: devolve também o login do CORA de quem tem um diferente
create or replace function public.portal_fotos_equipe()
returns table(login text, nome text, foto_url text)
language sql stable security definer set search_path = public as $$
  select l, u.nome, u.foto_url
  from portal_usuarios u, lateral (select split_part(lower(u.email),'@',1) l union select lower(nullif(trim(u.login_cora), ''))) x
  where u.ativo is not false and x.l is not null
    and (portal_tem('educacional.calendario') or portal_tem('educacional.cora'));
$$;

-- Minha agenda: tarefas dos eventos pelo login (ou login do CORA), sem casar pelo primeiro nome
do $do$ declare d text; begin
  d := pg_get_functiondef('public.portal_minha_agenda(date,date)'::regprocedure);
  d := replace(d, $x$(lower(t.dados->>'IDEquipe') = eu2.login or (eu2.primeiro_unico and split_part(lower(t.dados->>'IDEquipe'),'.',1) = split_part(eu2.login,'.',1)))$x$,
                  $x$lower(t.dados->>'IDEquipe') = any(portal_meus_logins())$x$);
  execute d;
end $do$;

-- ---------- 2) chamados de sistemas → tarefas do responsável pelos sistemas ----------
do $do$ declare d text; begin
  d := pg_get_functiondef('public.chamado_tarefa_sync(bigint)'::regprocedure);
  d := replace(d, $x$v_dono := lower(nullif(trim(coalesce(c.responsavel, '')), ''));$x$,
    $x$v_dono := lower(coalesce(nullif(trim(coalesce(c.responsavel, '')), ''),
      case when coalesce(c.area, 'sistemas') = 'sistemas' then (select r.email from portal_resp_sistemas r order by r.id desc limit 1) end));$x$);
  execute d;
end $do$;
select chamado_tarefa_sync(id) from chamados where status not in ('Concluído', 'Cancelado');

-- ---------- 3) projetos para todos ----------
alter table proj_projetos add column if not exists criado_por text default portal_meu_email();

-- ids de pessoa (proj_pessoas) de quem está logado
create or replace function public.proj_eu() returns setof text
language sql stable security definer set search_path = public as $$
  select id from proj_pessoas where lower(email) = portal_meu_email() and portal_meu_email() <> ''
$$;
create or replace function public.proj_ve(p_proj text) returns boolean
language sql stable security definer set search_path = public as $$
  select portal_tem('integracoes.projetos') or exists (
    select 1 from proj_projetos p where p.id = p_proj and (
      lower(p.criado_por) = portal_meu_email() or p.coordenador in (select proj_eu()) or p.supervisor in (select proj_eu())
      or exists (select 1 from proj_participantes x where x.projeto_id = p.id and x.pessoa_id in (select proj_eu()))
      or exists (select 1 from proj_atividades a where a.projeto_id = p.id and a.responsavel in (select proj_eu()))))
$$;
create or replace function public.proj_edita(p_proj text) returns boolean
language sql stable security definer set search_path = public as $$
  select portal_tem('integracoes.projetos_editar') or exists (
    select 1 from proj_projetos p where p.id = p_proj and (
      lower(p.criado_por) = portal_meu_email() or p.coordenador in (select proj_eu()) or p.supervisor in (select proj_eu())
      or exists (select 1 from proj_participantes x where x.projeto_id = p.id and x.pessoa_id in (select proj_eu()))))
$$;
revoke execute on function public.proj_eu(), public.proj_ve(text), public.proj_edita(text) from anon, public;
grant execute on function public.proj_eu(), public.proj_ve(text), public.proj_edita(text) to authenticated;

-- projetos
drop policy if exists ler on proj_projetos; drop policy if exists gravar on proj_projetos; drop policy if exists alterar on proj_projetos; drop policy if exists apagar on proj_projetos;
create policy ler on proj_projetos for select to authenticated using ((select portal_tem('integracoes.projetos')) or proj_ve(id));
create policy gravar on proj_projetos for insert to authenticated with check ((select portal_ativo()) and (lower(criado_por) = (select portal_meu_email()) or (select portal_tem('integracoes.projetos_editar'))));
create policy alterar on proj_projetos for update to authenticated using ((select portal_tem('integracoes.projetos_editar')) or proj_edita(id)) with check ((select portal_tem('integracoes.projetos_editar')) or proj_edita(id) or lower(criado_por) = (select portal_meu_email()));
create policy apagar on proj_projetos for delete to authenticated using ((select portal_tem('integracoes.projetos_editar')) or lower(criado_por) = (select portal_meu_email()));
-- fases, atividades e participantes seguem o projeto
drop policy if exists ler on proj_fases; drop policy if exists gravar on proj_fases; drop policy if exists alterar on proj_fases; drop policy if exists apagar on proj_fases;
create policy ler on proj_fases for select to authenticated using ((select portal_tem('integracoes.projetos')) or proj_ve(projeto_id));
create policy gravar on proj_fases for insert to authenticated with check (proj_edita(projeto_id));
create policy alterar on proj_fases for update to authenticated using (proj_edita(projeto_id)) with check (proj_edita(projeto_id));
create policy apagar on proj_fases for delete to authenticated using (proj_edita(projeto_id));
drop policy if exists ler on proj_atividades; drop policy if exists gravar on proj_atividades; drop policy if exists alterar on proj_atividades; drop policy if exists apagar on proj_atividades;
create policy ler on proj_atividades for select to authenticated using ((select portal_tem('integracoes.projetos')) or proj_ve(projeto_id));
create policy gravar on proj_atividades for insert to authenticated with check (proj_edita(projeto_id));
create policy alterar on proj_atividades for update to authenticated using (proj_edita(projeto_id)) with check (proj_edita(projeto_id));
create policy apagar on proj_atividades for delete to authenticated using (proj_edita(projeto_id));
drop policy if exists ler on proj_participantes; drop policy if exists gravar on proj_participantes; drop policy if exists alterar on proj_participantes; drop policy if exists apagar on proj_participantes;
create policy ler on proj_participantes for select to authenticated using ((select portal_tem('integracoes.projetos')) or proj_ve(projeto_id));
create policy gravar on proj_participantes for insert to authenticated with check (proj_edita(projeto_id));
create policy alterar on proj_participantes for update to authenticated using (proj_edita(projeto_id)) with check (proj_edita(projeto_id));
create policy apagar on proj_participantes for delete to authenticated using (proj_edita(projeto_id));
drop policy if exists ler on proj_historico; drop policy if exists gravar on proj_historico;
create policy ler on proj_historico for select to authenticated using ((select portal_tem('integracoes.projetos')) or (projeto_id is not null and proj_ve(projeto_id)));
create policy gravar on proj_historico for insert to authenticated with check ((select portal_tem('integracoes.projetos_editar')) or (projeto_id is not null and proj_edita(projeto_id)));
-- pessoas: todo usuário ativo lê (nome, função, foto) para escolher responsáveis; cadastro manual continua com quem edita os projetos
drop policy if exists ler on proj_pessoas;
create policy ler on proj_pessoas for select to authenticated using ((select portal_ativo()));

-- todo usuário ativo do CORA Wainer vira "pessoa dos projetos" (para poder ser responsável); roda ao abrir Meus projetos
create or replace function public.proj_sincronizar_pessoas() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not portal_ativo() then return 0; end if;
  insert into proj_pessoas(id, nome, vinculo, funcao, foto_url, ativo, email)
  select 'u-' || replace(split_part(lower(u.email), '@', 1), '.', '-'), coalesce(nullif(u.nome, ''), split_part(u.email, '@', 1)), 'Wainer', nullif(coalesce(u.cargo, u.setor), ''), u.foto_url, true, lower(u.email)
  from portal_usuarios u
  where u.ativo is not false and lower(u.email) not like 'sistemas@%'
    and not exists (select 1 from proj_pessoas p where lower(p.email) = lower(u.email))
  on conflict (id) do nothing;
  get diagnostics n = row_count; return n;
end $$;
revoke execute on function public.proj_sincronizar_pessoas() from anon, public;
grant execute on function public.proj_sincronizar_pessoas() to authenticated;

-- ---------- 4) status da atividade (kanban) ----------
alter table proj_atividades add column if not exists status text;
update proj_atividades set status = case when concluida then 'Feita' else 'A fazer' end where status is null;
alter table proj_atividades alter column status set default 'A fazer';
create or replace function public.proj_atv_toque() returns trigger language plpgsql as $$ begin
  new.atualizado_em := now();
  if tg_op = 'INSERT' then
    if new.concluida then new.status := 'Feita'; elsif new.status = 'Feita' then new.concluida := true; end if;
  elsif new.concluida is distinct from old.concluida then
    new.status := case when new.concluida then 'Feita' when old.status = 'Feita' or new.status = 'Feita' then 'A fazer' else new.status end;
  elsif new.status is distinct from old.status then
    new.concluida := new.status = 'Feita';
  end if;
  if new.status is null or new.status not in ('A fazer', 'Fazendo', 'Feita') then new.status := case when new.concluida then 'Feita' else 'A fazer' end; end if;
  if new.concluida and not coalesce(old.concluida, false) then new.concluida_em := now(); new.atual := false; end if;
  if not new.concluida then new.concluida_em := null; end if;
  return new; end $$;

-- quem é responsável pela atividade muda a situação dela pela Minha área (mesmo sem editar o projeto)
create or replace function public.minha_atividade_status(p_id text, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare a proj_atividades;
begin
  if p_status not in ('A fazer', 'Fazendo', 'Feita') then raise exception 'Situação inválida'; end if;
  select * into a from proj_atividades where id = p_id; if a.id is null then raise exception 'Atividade não encontrada'; end if;
  if not (a.responsavel in (select proj_eu()) or proj_edita(a.projeto_id)) then raise exception 'Só o responsável ou quem edita o projeto muda esta atividade'; end if;
  update proj_atividades set status = p_status where id = p_id;
  insert into proj_historico(descricao, projeto_id) values ((case p_status when 'Feita' then 'Concluída · ' when 'Fazendo' then 'Em andamento · ' else 'Reaberta · ' end) || a.nome || ' (pela Minha área)', a.projeto_id);
end $$;
revoke execute on function public.minha_atividade_status(text, text) from anon, public;
grant execute on function public.minha_atividade_status(text, text) to authenticated;

-- ---------- 5) Kanban pessoal ----------
create table if not exists minha_colunas (
  id uuid primary key default gen_random_uuid(),
  dono text not null default portal_meu_email(),
  nome text not null,
  etapa text not null default 'a_fazer' check (etapa in ('a_fazer', 'fazendo', 'feita')),
  cor text,
  ordem double precision not null default 0,
  criada_em timestamptz not null default now());
create index if not exists minha_colunas_dono on minha_colunas(dono, ordem);
alter table minha_colunas enable row level security;
drop policy if exists mc_tudo on minha_colunas;
create policy mc_tudo on minha_colunas for all to authenticated
  using (dono = (select portal_meu_email())) with check (dono = (select portal_meu_email()) and (select portal_ativo()));

create table if not exists minha_quadro (
  dono text not null default portal_meu_email(),
  item text not null,               -- t:<minha_tarefas.id> · projeto:<proj_atividades.id> · evento:<IDTarefa>
  coluna uuid references minha_colunas(id) on delete set null,
  ordem double precision not null default 0,
  primary key (dono, item));
alter table minha_quadro enable row level security;
drop policy if exists mq_tudo on minha_quadro;
create policy mq_tudo on minha_quadro for all to authenticated
  using (dono = (select portal_meu_email())) with check (dono = (select portal_meu_email()) and (select portal_ativo()));

-- ---------- 6) tarefas de outros sistemas (mais campos) ----------
drop function if exists public.minhas_tarefas_externas();
create or replace function public.minhas_tarefas_externas()
returns table(origem text, id text, titulo text, sub text, prazo date, hora text, status text, feita boolean, concluida_em timestamptz,
              link text, ref text, prioridade text, inicio date, criada_em timestamptz, projeto text, editavel boolean)
language sql stable security definer set search_path = public as $$
  with eu as (select portal_meu_email() email, portal_meus_logins() logins),
  equipe as (select lower(dados->>'IDEquipe') id_equipe, lower(dados->>'Email') email from cora_abas where aba = 'EQUIPE_EDUCACIONAL'),
  cal as (select dados->>'IDEvento' id_ev, dados from cora_abas where aba = 'CALENDARIO_GERAL')
  select 'evento', t.dados->>'IDTarefa', t.dados->>'Tarefa',
         concat_ws(' · ', coalesce(nullif(c.dados->>'TituloEvento',''), nullif(c.dados->>'TipoEvento','')),
                   case when cora_data(c.dados->>'DataEvento') is not null then to_char(cora_data(c.dados->>'DataEvento'), 'DD/MM') end,
                   coalesce((select coalesce(nullif(tu."NomeExibicao",''), tu."NomeTurma") from turmas tu where tu."IDTurma" = c.dados->>'IDTurma' limit 1), nullif(c.dados->>'IDTurma',''))),
         cora_data(t.dados->>'Prazo'), nullif(t.dados->>'HorarioLimite',''),
         case when t.dados->>'Status' ilike 'ok%' then 'Feita' else 'A fazer' end, (t.dados->>'Status' ilike 'ok%'),
         case when t.dados->>'DataConclusao' ~ '^\d{2}/\d{2}/\d{4}' then to_timestamp(left(t.dados->>'DataConclusao', 16), 'DD/MM/YYYY HH24:MI') at time zone 'America/Sao_Paulo'
              when t.dados->>'DataConclusao' ~ '^\d{4}-\d{2}-\d{2}' then (t.dados->>'DataConclusao')::timestamptz end,
         'cora/#calendario', t.dados->>'IDEvento', null, null,
         case when t.dados->>'DataDistribuicao' ~ '^\d{4}-\d{2}-\d{2}' then (t.dados->>'DataDistribuicao')::timestamptz end,
         null, false
  from cora_abas t left join cal c on c.id_ev = t.dados->>'IDEvento', eu
  where t.aba = 'EVENTO_TAREFAS' and eu.email <> ''
    and (lower(t.dados->>'IDEquipe') = any(eu.logins)
      or exists (select 1 from equipe q where q.id_equipe = lower(t.dados->>'IDEquipe') and q.email = eu.email))
  union all
  select 'projeto', a.id, a.nome, concat_ws(' · ', pr.nome, f.nome), a.prazo, null, coalesce(a.status, case when a.concluida then 'Feita' else 'A fazer' end),
         coalesce(a.concluida, false), a.concluida_em, 'minha/#projetos', a.projeto_id, a.prioridade, a.inicio, coalesce(a.inicio::timestamptz, pr.criado_em), pr.nome, true
  from proj_atividades a join proj_pessoas pp on pp.id = a.responsavel join proj_projetos pr on pr.id = a.projeto_id left join proj_fases f on f.id = a.fase_id, eu
  where lower(pp.email) = eu.email and eu.email <> ''
$$;
revoke execute on function public.minhas_tarefas_externas() from anon, public;
grant execute on function public.minhas_tarefas_externas() to authenticated;
