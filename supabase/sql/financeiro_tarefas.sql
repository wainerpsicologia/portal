-- Financeiro › Tarefas da equipe (quadro kanban).
-- fin_tarefas: tarefas do quadro. responsavel vazio = "Para toda a equipe" (alguém pega e resolve).
-- Quem move para Feita fica em resolvida_por (pode ser editado depois); o histórico fica em fin_tarefas_notas.
-- fin_tarefas_equipe(): as tarefas em aberto (e feitas nos últimos 14 dias) de cada pessoa do setor Financeiro
-- que estão na Minha área (minha_tarefas sem as de feedback + tarefas_externas_de), só leitura no quadro.
-- As tarefas do quadro com responsável aparecem também em Minha área › Minhas tarefas (origem 'financeiro').

create table if not exists public.fin_tarefas (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  descricao text,
  etapa text not null default 'a_fazer' check (etapa in ('a_fazer','fazendo','aguardando','feita')),
  prioridade text not null default 'normal' check (prioridade in ('alta','normal','baixa')),
  responsavel text,
  prazo date,
  categoria text,
  aluno_id text,
  aluno_nome text,
  valor numeric,
  link text,
  origem text,
  chave text,
  ordem double precision not null default extract(epoch from now()),
  criada_por text default public.portal_meu_email(),
  criada_em timestamptz not null default now(),
  atualizada_em timestamptz not null default now(),
  resolvida_por text,
  resolvida_em timestamptz
);
create index if not exists fin_tarefas_etapa on public.fin_tarefas (etapa, ordem);
create index if not exists fin_tarefas_resp on public.fin_tarefas (lower(responsavel));

create table if not exists public.fin_tarefas_notas (
  id bigserial primary key,
  tarefa_id uuid not null references public.fin_tarefas(id) on delete cascade,
  autor text default public.portal_meu_email(),
  texto text not null,
  quando timestamptz not null default now()
);
create index if not exists fin_tarefas_notas_t on public.fin_tarefas_notas (tarefa_id, quando);

alter table public.fin_tarefas enable row level security;
alter table public.fin_tarefas_notas enable row level security;

drop policy if exists fin_tarefas_ler on public.fin_tarefas;
drop policy if exists fin_tarefas_ins on public.fin_tarefas;
drop policy if exists fin_tarefas_upd on public.fin_tarefas;
drop policy if exists fin_tarefas_del on public.fin_tarefas;
create policy fin_tarefas_ler on public.fin_tarefas for select to authenticated using ((select public.portal_tem('financeiro.tarefas')));
create policy fin_tarefas_ins on public.fin_tarefas for insert to authenticated with check ((select public.portal_tem('financeiro.tarefas')));
create policy fin_tarefas_upd on public.fin_tarefas for update to authenticated using ((select public.portal_tem('financeiro.tarefas'))) with check ((select public.portal_tem('financeiro.tarefas')));
create policy fin_tarefas_del on public.fin_tarefas for delete to authenticated
  using ((select public.portal_tem('financeiro.tarefas')) and (lower(coalesce(criada_por,'')) = (select public.portal_meu_email()) or (select public.portal_tem('config'))));

drop policy if exists fin_tarefas_notas_ler on public.fin_tarefas_notas;
drop policy if exists fin_tarefas_notas_ins on public.fin_tarefas_notas;
create policy fin_tarefas_notas_ler on public.fin_tarefas_notas for select to authenticated using ((select public.portal_tem('financeiro.tarefas')));
create policy fin_tarefas_notas_ins on public.fin_tarefas_notas for insert to authenticated
  with check ((select public.portal_tem('financeiro.tarefas')) and lower(coalesce(autor,'')) = (select public.portal_meu_email()));

revoke all on public.fin_tarefas, public.fin_tarefas_notas from anon;
grant select, insert, update, delete on public.fin_tarefas to authenticated;
grant select, insert on public.fin_tarefas_notas to authenticated;
grant usage on sequence public.fin_tarefas_notas_id_seq to authenticated;

-- Quem conclui fica como quem resolveu (se ninguém editou esse campo na mesma gravação).
create or replace function public.fin_tarefas_antes() returns trigger
language plpgsql security definer set search_path = public as $$
declare eu text := public.portal_meu_email();
begin
  new.atualizada_em := now();
  if new.etapa = 'feita' and (tg_op = 'INSERT' or old.etapa <> 'feita') then
    new.resolvida_em := coalesce(new.resolvida_em, now());
    if tg_op = 'INSERT' or new.resolvida_por is not distinct from old.resolvida_por then
      new.resolvida_por := coalesce(nullif(eu,''), new.resolvida_por, new.responsavel);
    end if;
    new.responsavel := coalesce(new.responsavel, new.resolvida_por);
  elsif tg_op = 'UPDATE' and new.etapa <> 'feita' and old.etapa = 'feita' then
    new.resolvida_por := null; new.resolvida_em := null;
  end if;
  return new;
end $$;
drop trigger if exists fin_tarefas_antes on public.fin_tarefas;
create trigger fin_tarefas_antes before insert or update on public.fin_tarefas for each row execute function public.fin_tarefas_antes();

-- Histórico automático + aviso para quem recebe a tarefa.
create or replace function public.fin_tarefas_depois() returns trigger
language plpgsql security definer set search_path = public as $$
declare eu text := public.portal_meu_email();
        nm text;
        et text[] := array['a_fazer','fazendo','aguardando','feita'];
        en text[] := array['A fazer','Fazendo','Aguardando alguém','Feita'];
begin
  if tg_op = 'INSERT' then
    insert into fin_tarefas_notas(tarefa_id, autor, texto) values (new.id, eu, 'Criou a tarefa' || case when new.responsavel is null then ' para toda a equipe' else '' end);
  else
    if new.responsavel is distinct from old.responsavel then
      select nome into nm from portal_usuarios where lower(email) = lower(new.responsavel);
      insert into fin_tarefas_notas(tarefa_id, autor, texto) values (new.id, eu,
        case when new.responsavel is null then 'Devolveu para toda a equipe'
             when lower(new.responsavel) = lower(coalesce(eu,'')) then 'Pegou a tarefa'
             else 'Passou para ' || coalesce(nm, new.responsavel) end);
    end if;
    if new.etapa is distinct from old.etapa then
      insert into fin_tarefas_notas(tarefa_id, autor, texto) values (new.id, eu, 'Moveu para ' || en[array_position(et, new.etapa)]);
    end if;
    if new.resolvida_por is distinct from old.resolvida_por and new.etapa = old.etapa and new.resolvida_por is not null then
      select nome into nm from portal_usuarios where lower(email) = lower(new.resolvida_por);
      insert into fin_tarefas_notas(tarefa_id, autor, texto) values (new.id, eu, 'Marcou como resolvida por ' || coalesce(nm, new.resolvida_por));
    end if;
  end if;
  if new.responsavel is not null and lower(new.responsavel) <> lower(coalesce(eu,''))
     and (tg_op = 'INSERT' or new.responsavel is distinct from old.responsavel) and new.etapa <> 'feita' then
    insert into portal_notificacoes(para, de, titulo, texto, link)
    values (lower(new.responsavel), eu, 'Nova tarefa do Financeiro para você', new.titulo, 'financeiro/tarefas/#t/' || new.id);
  end if;
  return null;
end $$;
drop trigger if exists fin_tarefas_depois on public.fin_tarefas;
create trigger fin_tarefas_depois after insert or update on public.fin_tarefas for each row execute function public.fin_tarefas_depois();

-- Tarefas da Minha área de cada pessoa do Financeiro (só leitura no quadro; tarefas de feedback ficam de fora).
-- grupo: tarefas que o sistema manda para todo o setor (uma cópia por pessoa: matrícula nova → Sophia, movimentação → Sophia)
-- vêm com a mesma chave e aparecem no quadro como UMA tarefa da parte geral ("Para toda a equipe").
drop function if exists public.fin_tarefas_equipe();
create or replace function public.fin_tarefas_equipe()
returns table(pessoa text, nome text, origem text, id text, titulo text, sub text, prazo date, status text, feita boolean, concluida_em timestamptz, link text, prioridade text, grupo text)
language sql stable security definer set search_path = public as $$
  with eq as (
    select lower(u.email) email, u.nome from portal_usuarios u
    where u.ativo and u.setor = 'financeiro' and (select portal_tem('financeiro.tarefas'))
  )
  select eq.email, eq.nome, 'minha', m.id::text, m.titulo, nullif(left(coalesce(m.descricao,''), 600), ''), m.prazo,
         coalesce(m.status, 'A fazer'), coalesce(m.status,'') = 'Feita', m.concluida_em, 'minha/#tarefas',
         case m.prioridade when 'alta' then 'Alta' when 'Alta' then 'Alta' when 'baixa' then 'Baixa' else 'Média' end,
         case when m.mat_ref is not null then 'mat:' || m.mat_ref when m.mov_pedido_id is not null then 'mov:' || m.mov_pedido_id end
  from eq join minha_tarefas m on lower(m.dono) = eq.email
  where m.feedback_id is null and (coalesce(m.status,'') <> 'Feita' or m.concluida_em > now() - interval '14 days')
  union all
  select eq.email, eq.nome, x.origem, x.id, x.titulo, x.sub, x.prazo, x.status, x.feita, x.concluida_em, x.link, x.prioridade, null
  from eq cross join lateral tarefas_externas_de(eq.email, array[eq.email]) x
  where x.origem <> 'financeiro' and (not x.feita or x.concluida_em > now() - interval '14 days')
$$;
revoke execute on function public.fin_tarefas_equipe() from anon, public;
grant execute on function public.fin_tarefas_equipe() to authenticated;

-- Minhas tarefas: mudar o status de uma tarefa do quadro do Financeiro.
create or replace function public.fin_tarefa_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.portal_tem('financeiro.tarefas') then raise exception 'Sem permissão para as tarefas do Financeiro'; end if;
  update fin_tarefas set etapa = case p_status when 'Feita' then 'feita' when 'Fazendo' then 'fazendo' else 'a_fazer' end
  where id = p_id and lower(coalesce(responsavel,'')) = public.portal_meu_email();
end $$;
revoke execute on function public.fin_tarefa_status(uuid, text) from anon, public;
grant execute on function public.fin_tarefa_status(uuid, text) to authenticated;

-- Tarefas do quadro com responsável entram em Minha área › Minhas tarefas (origem 'financeiro').
do $do$
declare d text;
begin
  d := pg_get_functiondef('public.tarefas_externas_de(text, text[])'::regprocedure);
  if position('fin_tarefas' in d) = 0 then
    d := regexp_replace(d, '\$function\$\s*$', $u$
  union all
  select 'financeiro', ft.id::text, ft.titulo, concat_ws(' · ', 'Tarefas do Financeiro', ft.categoria, ft.aluno_nome), ft.prazo, null,
         case ft.etapa when 'feita' then 'Feita' when 'a_fazer' then 'A fazer' else 'Fazendo' end, ft.etapa = 'feita', ft.resolvida_em,
         'financeiro/tarefas/#t/' || ft.id, ft.id::text,
         case ft.prioridade when 'alta' then 'Alta' when 'baixa' then 'Baixa' else 'Média' end, null, ft.criada_em, 'Tarefas do Financeiro', true
  from fin_tarefas ft, eu
  where lower(coalesce(ft.responsavel,'')) = eu.email and eu.email <> ''
$function$
$u$);
    execute d;
  end if;
end $do$;

-- Permissão para quem é do setor.
update public.portal_grupos set permissoes = permissoes || array['financeiro.tarefas']
where id in ('financeiro','bpo') and not ('financeiro.tarefas' = any(permissoes));

-- Tarefas do sistema para todo o setor (cópias em minha_tarefas): trocar quem resolveu (o dono da cópia feita).
create or replace function public.fin_tarefa_resolvedor(p_id uuid, p_email text) returns void
language plpgsql security definer set search_path = public as $$
declare t minha_tarefas; nm text;
begin
  if not public.portal_tem('financeiro.tarefas') then raise exception 'Sem permissão para as tarefas do Financeiro'; end if;
  select * into t from minha_tarefas where id = p_id;
  if t.id is null or coalesce(t.status,'') <> 'Feita' or (t.mat_ref is null and t.mov_pedido_id is null) then raise exception 'Só dá para trocar quem resolveu numa tarefa do setor já feita'; end if;
  select nome into nm from portal_usuarios where lower(email) = lower(p_email) and ativo and setor = 'financeiro';
  if nm is null then raise exception 'Pessoa fora da equipe do Financeiro'; end if;
  perform set_config('mt.sync', '1', true);
  update minha_tarefas set dono = lower(p_email) where id = p_id;
  perform set_config('mt.sync', '', true);
  if t.mov_pedido_id is not null then update cora_mov_pedidos set sophia_por = lower(p_email) where id = t.mov_pedido_id; end if;
  if t.mat_ref is not null then update cora_andamento_marcas set por = nm where tipo = 'matricula' and ref = t.mat_ref and obs = 'tarefa concluída em Minha área'; end if;
end $$;
revoke execute on function public.fin_tarefa_resolvedor(uuid, text) from anon, public;
grant execute on function public.fin_tarefa_resolvedor(uuid, text) to authenticated;
