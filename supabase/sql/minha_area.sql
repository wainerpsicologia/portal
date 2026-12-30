-- Minha área: tarefas pessoais, feedbacks e perfil profissional.
-- ATENÇÃO: fb_ler, fbc_ins, fb_registros_trg, fb_avisar_trg, fb_ciente e minha_equipe foram redefinidos em feedback_sci.sql. Rode aquele arquivo depois deste.
--
-- Regras (definidas pela Julia em 16/12/2026):
--   * Cada setor tem o seu supervisor (tabela portal_supervisores, definida em Configurações gerais).
--   * O supervisor de quem é supervisor de algum setor (ou de quem é do setor Diretoria) é a Diretoria
--     (os supervisores definidos para o setor "diretoria").
--   * Feedbacks e perfil profissional: só a própria pessoa e o supervisor dela veem. Ninguém mais,
--     nem quem tem acesso total (*) ou Configurações gerais. A regra fica no banco (RLS), não só na tela.
--   * Só o supervisor registra feedback. A pessoa lê, confirma ciência e comenta. Nada é apagado:
--     editar guarda a versão anterior em fb_versoes.
--   * Psicólogos da Clínica (cadastrados como Psicólogo ativo, sem outro setor) não têm feedbacks.
--   * Tarefas: cada pessoa vê as próprias e as que criou para alguém. O supervisor pode criar tarefa
--     para quem ele supervisiona; quem recebe só muda situação e checklist.

-- ---------- supervisores por setor ----------
create table if not exists portal_supervisores (
  setor text not null,
  email text not null,
  definido_por text,
  definido_em timestamptz not null default now(),
  primary key (setor, email)
);
create table if not exists portal_supervisores_log (
  id bigserial primary key,
  setor text not null,
  email text not null,
  acao text not null,            -- incluido | removido
  por text,
  em timestamptz not null default now()
);
alter table portal_supervisores enable row level security;
alter table portal_supervisores_log enable row level security;

drop policy if exists sup_ler on portal_supervisores;
create policy sup_ler on portal_supervisores for select to authenticated using ((select portal_ativo()));
drop policy if exists sup_ins on portal_supervisores;
create policy sup_ins on portal_supervisores for insert to authenticated with check ((select portal_tem('config')));
drop policy if exists sup_del on portal_supervisores;
create policy sup_del on portal_supervisores for delete to authenticated using ((select portal_tem('config')));
drop policy if exists sup_log_ler on portal_supervisores_log;
create policy sup_log_ler on portal_supervisores_log for select to authenticated using ((select portal_tem('config')));

create or replace function portal_supervisores_trg() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.email := lower(new.email); new.definido_por := nullif(portal_meu_email(), ''); new.definido_em := now();
    insert into portal_supervisores_log(setor, email, acao, por) values (new.setor, new.email, 'incluido', new.definido_por);
    return new;
  end if;
  insert into portal_supervisores_log(setor, email, acao, por) values (old.setor, old.email, 'removido', nullif(portal_meu_email(), ''));
  return old;
end $$;
drop trigger if exists portal_supervisores_trg on portal_supervisores;
create trigger portal_supervisores_trg before insert or delete on portal_supervisores for each row execute function portal_supervisores_trg();

-- quem supervisiona uma pessoa
create or replace function portal_supervisores_de(p_email text) returns text[] language plpgsql stable security definer set search_path = public as $$
declare v_email text := lower(coalesce(p_email, '')); v_setor text;
begin
  select setor into v_setor from portal_usuarios where lower(email) = v_email;
  if v_setor = 'diretoria' or exists (select 1 from portal_supervisores where email = v_email and setor <> 'diretoria') then
    return array(select email from portal_supervisores where setor = 'diretoria' and email <> v_email order by email);
  end if;
  return array(select email from portal_supervisores where setor = v_setor and email <> v_email order by email);
end $$;

-- psicólogo da Clínica sem outro setor: não tem feedbacks
create or replace function fb_aplica(p_email text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from portal_usuarios u where lower(u.email) = lower(p_email) and u.ativo is not false)
     and not exists (
       select 1 from portal_usuarios u join clin_profissionais c
         on lower(u.email) in (lower(coalesce(c.email, '')), lower(coalesce(c.email_login, '')))
       where lower(u.email) = lower(p_email) and c.tipo = 'Psicólogo' and c.status = 'Ativo' and coalesce(u.setor, 'clinica') = 'clinica');
$$;

create or replace function fb_sou_supervisor(p_email text) returns boolean language sql stable security definer set search_path = public as $$
  select portal_ativo() and portal_meu_email() <> '' and portal_meu_email() = any(portal_supervisores_de(p_email)) and fb_aplica(p_email);
$$;
create or replace function fb_pode_ver(p_email text) returns boolean language sql stable security definer set search_path = public as $$
  select portal_ativo() and ((portal_meu_email() = lower(p_email) and fb_aplica(p_email)) or fb_sou_supervisor(p_email));
$$;

-- ---------- feedbacks ----------
create table if not exists fb_registros (
  id uuid primary key default gen_random_uuid(),
  pessoa text not null,
  autor text not null,
  tipo text not null default '1:1' check (tipo in ('1:1','Reconhecimento','Ponto de desenvolvimento','Metas','Avaliação','Outro')),
  titulo text not null,
  texto text not null,
  data_conversa date not null default current_date,
  anexos jsonb not null default '[]',
  ciente_em timestamptz,
  criado_em timestamptz not null default now(),
  editado_em timestamptz,
  editado_por text
);
create index if not exists fb_registros_pessoa on fb_registros(pessoa, data_conversa desc);
create table if not exists fb_versoes (
  id bigserial primary key,
  registro_id uuid not null references fb_registros(id),
  tipo text, titulo text, texto text, data_conversa date,
  alterado_por text, alterado_em timestamptz not null default now()
);
create table if not exists fb_comentarios (
  id bigserial primary key,
  registro_id uuid not null references fb_registros(id),
  autor text not null,
  texto text not null,
  criado_em timestamptz not null default now()
);
create table if not exists fb_perfil (
  pessoa text primary key,
  data_entrada date,
  formacao text,
  metas text,
  pdi text,
  observacoes text,
  atualizado_por text,
  atualizado_em timestamptz not null default now()
);
alter table fb_registros enable row level security;
alter table fb_versoes enable row level security;
alter table fb_comentarios enable row level security;
alter table fb_perfil enable row level security;

drop policy if exists fb_ler on fb_registros;
create policy fb_ler on fb_registros for select to authenticated using ((select fb_pode_ver(pessoa)));
drop policy if exists fb_ins on fb_registros;
create policy fb_ins on fb_registros for insert to authenticated with check (autor = (select portal_meu_email()) and (select fb_sou_supervisor(pessoa)));
drop policy if exists fb_upd on fb_registros;
create policy fb_upd on fb_registros for update to authenticated using (autor = (select portal_meu_email()) and (select fb_sou_supervisor(pessoa))) with check (autor = (select portal_meu_email()));
-- sem política de delete: feedback não se apaga

drop policy if exists fbv_ler on fb_versoes;
create policy fbv_ler on fb_versoes for select to authenticated using (exists (select 1 from fb_registros r where r.id = registro_id and fb_pode_ver(r.pessoa)));
drop policy if exists fbc_ler on fb_comentarios;
create policy fbc_ler on fb_comentarios for select to authenticated using (exists (select 1 from fb_registros r where r.id = registro_id and fb_pode_ver(r.pessoa)));
drop policy if exists fbc_ins on fb_comentarios;
create policy fbc_ins on fb_comentarios for insert to authenticated with check (autor = (select portal_meu_email()) and exists (select 1 from fb_registros r where r.id = registro_id and fb_pode_ver(r.pessoa)));

drop policy if exists fbp_ler on fb_perfil;
create policy fbp_ler on fb_perfil for select to authenticated using ((select fb_pode_ver(pessoa)));
drop policy if exists fbp_ins on fb_perfil;
create policy fbp_ins on fb_perfil for insert to authenticated with check ((select fb_sou_supervisor(pessoa)));
drop policy if exists fbp_upd on fb_perfil;
create policy fbp_upd on fb_perfil for update to authenticated using ((select fb_sou_supervisor(pessoa))) with check ((select fb_sou_supervisor(pessoa)));

revoke all on fb_registros, fb_versoes, fb_comentarios, fb_perfil, portal_supervisores, portal_supervisores_log from anon;

-- quem registrou fica guardado; editar guarda a versão anterior; ciência só pela RPC fb_ciente
create or replace function fb_registros_trg() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.pessoa := lower(new.pessoa); new.autor := lower(new.autor); new.criado_em := now(); new.ciente_em := null; new.editado_em := null; new.editado_por := null;
    return new;
  end if;
  new.id := old.id; new.pessoa := old.pessoa; new.autor := old.autor; new.criado_em := old.criado_em;
  if coalesce(current_setting('fb.ciencia', true), '') <> '1' then new.ciente_em := old.ciente_em; end if;
  if (new.tipo, new.titulo, new.texto, new.data_conversa) is distinct from (old.tipo, old.titulo, old.texto, old.data_conversa) then
    insert into fb_versoes(registro_id, tipo, titulo, texto, data_conversa, alterado_por) values (old.id, old.tipo, old.titulo, old.texto, old.data_conversa, nullif(portal_meu_email(), ''));
    new.editado_em := now(); new.editado_por := nullif(portal_meu_email(), '');
  else
    new.editado_em := old.editado_em; new.editado_por := old.editado_por;
  end if;
  return new;
end $$;
drop trigger if exists fb_registros_trg on fb_registros;
create trigger fb_registros_trg before insert or update on fb_registros for each row execute function fb_registros_trg();

create or replace function fb_perfil_trg() returns trigger language plpgsql security definer set search_path = public as $$
begin new.pessoa := lower(new.pessoa); new.atualizado_por := nullif(portal_meu_email(), ''); new.atualizado_em := now(); return new; end $$;
drop trigger if exists fb_perfil_trg on fb_perfil;
create trigger fb_perfil_trg before insert or update on fb_perfil for each row execute function fb_perfil_trg();

-- avisos (sem o conteúdo do feedback: só o título genérico e o link)
create or replace function fb_avisar_trg() returns trigger language plpgsql security definer set search_path = public as $$
declare r fb_registros; v_eu text := nullif(portal_meu_email(), ''); d text;
begin
  if tg_table_name = 'fb_registros' then
    insert into portal_notificacoes(para, de, titulo, texto, link)
    values (new.pessoa, new.autor, 'Novo feedback na sua Minha área', 'Abra para ler e confirmar que está ciente.', 'https://cora.wainerpsicologia.com.br/minha/#feedbacks/' || new.id);
    return new;
  end if;
  select * into r from fb_registros where id = new.registro_id;
  if new.autor = r.pessoa then
    foreach d in array portal_supervisores_de(r.pessoa) loop
      insert into portal_notificacoes(para, de, titulo, texto, link)
      values (d, new.autor, 'Comentário num feedback da sua equipe', 'Abra na Minha área › Minha equipe.', 'https://cora.wainerpsicologia.com.br/minha/#feedbacks/' || r.id);
    end loop;
  else
    insert into portal_notificacoes(para, de, titulo, texto, link)
    values (r.pessoa, new.autor, 'Comentário num feedback seu', 'Abra na sua Minha área.', 'https://cora.wainerpsicologia.com.br/minha/#feedbacks/' || r.id);
  end if;
  return new;
end $$;
drop trigger if exists fb_avisar_reg on fb_registros;
create trigger fb_avisar_reg after insert on fb_registros for each row execute function fb_avisar_trg();
drop trigger if exists fb_avisar_com on fb_comentarios;
create trigger fb_avisar_com after insert on fb_comentarios for each row execute function fb_avisar_trg();

create or replace function fb_ciente(p_id uuid) returns timestamptz language plpgsql security definer set search_path = public as $$
declare r fb_registros;
begin
  select * into r from fb_registros where id = p_id;
  if r.id is null or r.pessoa <> portal_meu_email() or not fb_aplica(r.pessoa) then raise exception 'Só a própria pessoa confirma a ciência.'; end if;
  if r.ciente_em is not null then return r.ciente_em; end if;
  perform set_config('fb.ciencia', '1', true);
  update fb_registros set ciente_em = now() where id = p_id;
  perform set_config('fb.ciencia', '', true);
  return now();
end $$;

-- ---------- tarefas ----------
create table if not exists minha_tarefas (
  id uuid primary key default gen_random_uuid(),
  dono text not null,
  titulo text not null,
  descricao text,
  prazo date,
  prioridade text not null default 'Média' check (prioridade in ('Alta','Média','Baixa')),
  status text not null default 'A fazer' check (status in ('A fazer','Fazendo','Feita')),
  checklist jsonb not null default '[]',
  criada_por text not null,
  feedback_id uuid references fb_registros(id),
  ordem double precision not null default 0,
  criada_em timestamptz not null default now(),
  atualizada_em timestamptz not null default now(),
  concluida_em timestamptz
);
create index if not exists minha_tarefas_dono on minha_tarefas(dono, status);
create index if not exists minha_tarefas_criada_por on minha_tarefas(criada_por);
alter table minha_tarefas enable row level security;
revoke all on minha_tarefas from anon;

drop policy if exists mt_ler on minha_tarefas;
create policy mt_ler on minha_tarefas for select to authenticated using ((select portal_ativo()) and (dono = (select portal_meu_email()) or criada_por = (select portal_meu_email())));
drop policy if exists mt_ins on minha_tarefas;
create policy mt_ins on minha_tarefas for insert to authenticated with check ((select portal_ativo()) and criada_por = (select portal_meu_email()) and (dono = (select portal_meu_email()) or (select fb_sou_supervisor(dono))));
drop policy if exists mt_upd on minha_tarefas;
create policy mt_upd on minha_tarefas for update to authenticated using (dono = (select portal_meu_email()) or criada_por = (select portal_meu_email()));
drop policy if exists mt_del on minha_tarefas;
create policy mt_del on minha_tarefas for delete to authenticated using (criada_por = (select portal_meu_email()));

create or replace function minha_tarefas_trg() returns trigger language plpgsql security definer set search_path = public as $$
declare v_eu text := portal_meu_email();
begin
  if tg_op = 'INSERT' then
    new.dono := lower(new.dono); new.criada_por := lower(new.criada_por); new.criada_em := now();
    if new.feedback_id is not null and not exists (select 1 from fb_registros r where r.id = new.feedback_id and r.pessoa = new.dono) then new.feedback_id := null; end if;
  else
    new.id := old.id; new.dono := old.dono; new.criada_por := old.criada_por; new.criada_em := old.criada_em; new.feedback_id := old.feedback_id;
    -- quem recebeu uma tarefa de outra pessoa só muda situação, checklist e ordem
    if v_eu <> old.criada_por then
      new.titulo := old.titulo; new.descricao := old.descricao; new.prazo := old.prazo; new.prioridade := old.prioridade;
    end if;
  end if;
  new.atualizada_em := now();
  if new.status = 'Feita' and (tg_op = 'INSERT' or old.status <> 'Feita') then new.concluida_em := now(); end if;
  if new.status <> 'Feita' then new.concluida_em := null; end if;
  return new;
end $$;
drop trigger if exists minha_tarefas_trg on minha_tarefas;
create trigger minha_tarefas_trg before insert or update on minha_tarefas for each row execute function minha_tarefas_trg();

create or replace function minha_tarefas_aviso_trg() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and new.dono <> new.criada_por then
    insert into portal_notificacoes(para, de, titulo, texto, link)
    values (new.dono, new.criada_por, 'Nova tarefa para você', new.titulo, 'https://cora.wainerpsicologia.com.br/minha/#tarefas');
  elsif tg_op = 'UPDATE' and new.status = 'Feita' and old.status <> 'Feita' and new.dono <> new.criada_por then
    insert into portal_notificacoes(para, de, titulo, texto, link)
    values (new.criada_por, new.dono, 'Tarefa concluída', new.titulo, 'https://cora.wainerpsicologia.com.br/minha/#equipe');
  end if;
  return new;
end $$;
drop trigger if exists minha_tarefas_aviso on minha_tarefas;
create trigger minha_tarefas_aviso after insert or update on minha_tarefas for each row execute function minha_tarefas_aviso_trg();

-- ---------- RPCs da tela ----------
-- ATENÇÃO: minha_area_info() foi redefinida em avaliacao_desempenho.sql (inclui avaliacao, av_equipe e dp). Rode aquele arquivo depois deste.
-- o que a pessoa tem na Minha área
create or replace function minha_area_info() returns jsonb language sql stable security definer set search_path = public as $$
  with eu as (select portal_meu_email() e)
  select jsonb_build_object(
    'feedbacks', fb_aplica((select e from eu)),
    'supervisores', coalesce((select jsonb_agg(jsonb_build_object('email', s, 'nome', u.nome, 'foto_url', u.foto_url) order by s)
                              from unnest(portal_supervisores_de((select e from eu))) s left join portal_usuarios u on lower(u.email) = s), '[]'),
    'equipe', exists (select 1 from portal_usuarios u where u.ativo is not false and lower(u.email) <> (select e from eu) and fb_sou_supervisor(lower(u.email)))
  ) where portal_ativo();
$$;

-- equipe de quem é supervisor, com o resumo de cada pessoa
create or replace function minha_equipe() returns jsonb language sql stable security definer set search_path = public as $$
  with eu as (select portal_meu_email() e),
  eq as (select lower(u.email) email, u.nome, u.cargo, u.setor, u.foto_url from portal_usuarios u
         where u.ativo is not false and lower(u.email) <> (select e from eu) and fb_sou_supervisor(lower(u.email)))
  select coalesce(jsonb_agg(jsonb_build_object(
    'email', eq.email, 'nome', eq.nome, 'cargo', eq.cargo, 'setor', eq.setor, 'foto_url', eq.foto_url,
    'ultimo_feedback', (select max(data_conversa) from fb_registros r where r.pessoa = eq.email),
    'feedbacks', (select count(*) from fb_registros r where r.pessoa = eq.email),
    'sem_ciencia', (select count(*) from fb_registros r where r.pessoa = eq.email and r.ciente_em is null),
    'tarefas_abertas', (select count(*) from minha_tarefas t where t.dono = eq.email and t.criada_por = (select e from eu) and t.status <> 'Feita'),
    'tarefas_atrasadas', (select count(*) from minha_tarefas t where t.dono = eq.email and t.criada_por = (select e from eu) and t.status <> 'Feita' and t.prazo < current_date)
  ) order by coalesce(eq.nome, eq.email)), '[]') from eq where portal_ativo();
$$;

revoke execute on function portal_supervisores_de(text), fb_aplica(text), fb_sou_supervisor(text), fb_pode_ver(text), fb_ciente(uuid), minha_area_info(), minha_equipe() from anon, public;
grant execute on function portal_supervisores_de(text), fb_aplica(text), fb_sou_supervisor(text), fb_pode_ver(text), fb_ciente(uuid), minha_area_info(), minha_equipe() to authenticated;
revoke execute on function portal_supervisores_trg(), fb_registros_trg(), fb_perfil_trg(), fb_avisar_trg(), minha_tarefas_trg(), minha_tarefas_aviso_trg() from anon, public, authenticated;

-- ---------- anexos dos feedbacks (bucket privado, pasta = id do feedback) ----------
insert into storage.buckets (id, name, public) values ('feedbacks', 'feedbacks', false) on conflict (id) do nothing;
drop policy if exists fb_anexo_ler on storage.objects;
create policy fb_anexo_ler on storage.objects for select to authenticated using (
  bucket_id = 'feedbacks' and exists (select 1 from fb_registros r where r.id::text = (storage.foldername(name))[1] and fb_pode_ver(r.pessoa)));
drop policy if exists fb_anexo_enviar on storage.objects;
create policy fb_anexo_enviar on storage.objects for insert to authenticated with check (
  bucket_id = 'feedbacks' and exists (select 1 from fb_registros r where r.id::text = (storage.foldername(name))[1] and r.autor = portal_meu_email() and fb_sou_supervisor(r.pessoa)));

-- tempo real para a tela atualizar sozinha (a RLS continua valendo)
do $$ begin
  begin alter publication supabase_realtime add table minha_tarefas; exception when others then null; end;
end $$;
