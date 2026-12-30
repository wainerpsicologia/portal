-- Feedback SCI (Situação, Comportamento, Impacto): minha/sci.js. Rode depois de minha_area.sql.
-- O supervisor escreve como rascunho (só ele vê). Ao enviar, a Edge Function feedback-reuniao marca a reunião no
-- Google Agenda dos dois e chama fb_sci_enviar: a partir daí a pessoa vê o texto e recebe o aviso.
alter table fb_registros add column if not exists sci jsonb;            -- {tom, quando, situacao, comportamento, impacto, proximo}
alter table fb_registros add column if not exists enviado_em timestamptz; -- nulo = rascunho
alter table fb_registros add column if not exists reuniao jsonb;        -- {inicio, fim, onde, local, link, evento_id, agenda_link}
update fb_registros set enviado_em = criado_em where enviado_em is null and sci is null;
alter table fb_registros drop constraint if exists fb_registros_tipo_check;
alter table fb_registros add constraint fb_registros_tipo_check check (tipo in ('Feedback SCI','1:1','Reconhecimento','Ponto de desenvolvimento','Metas','Avaliação','Outro'));
alter table fb_registros drop constraint if exists fb_registros_sci_check;
alter table fb_registros add constraint fb_registros_sci_check check ((tipo = 'Feedback SCI') = (sci is not null));

-- rascunho: só quem escreveu. As regras de fb_versoes, fb_comentarios e dos anexos consultam fb_registros e herdam isto.
drop policy if exists fb_ler on fb_registros;
create policy fb_ler on fb_registros for select to authenticated using ((select fb_pode_ver(pessoa)) and (enviado_em is not null or autor = (select portal_meu_email())));
-- só rascunho pode ser apagado; feedback enviado continua sem exclusão
drop policy if exists fb_del on fb_registros;
create policy fb_del on fb_registros for delete to authenticated using (enviado_em is null and autor = (select portal_meu_email()) and (select fb_sou_supervisor(pessoa)));
drop policy if exists fbc_ins on fb_comentarios;
create policy fbc_ins on fb_comentarios for insert to authenticated with check (autor = (select portal_meu_email()) and exists (select 1 from fb_registros r where r.id = registro_id and r.enviado_em is not null and fb_pode_ver(r.pessoa)));
drop policy if exists fb_anexo_apagar on storage.objects;
create policy fb_anexo_apagar on storage.objects for delete to authenticated using (
  bucket_id = 'feedbacks' and exists (select 1 from fb_registros r where r.id::text = (storage.foldername(name))[1] and r.enviado_em is null and r.autor = portal_meu_email()));

create or replace function fb_sci_texto(s jsonb) returns text language sql stable set search_path = public as $$
  select 'Situação' || coalesce(' (' || to_char(nullif(s->>'quando', '')::date, 'DD/MM/YYYY') || ')', '') || E'\n' || coalesce(s->>'situacao', '')
    || E'\n\nComportamento\n' || coalesce(s->>'comportamento', '') || E'\n\nImpacto\n' || coalesce(s->>'impacto', '')
    || coalesce(E'\n\nPara conversarmos\n' || nullif(trim(s->>'proximo'), ''), '');
$$;

create or replace function fb_registros_trg() returns trigger language plpgsql security definer set search_path = public as $$
declare v_envio boolean := coalesce(current_setting('fb.envio', true), '') = '1';
begin
  if new.sci is not null then new.texto := fb_sci_texto(new.sci); end if;
  if tg_op = 'INSERT' then
    new.pessoa := lower(new.pessoa); new.autor := lower(new.autor); new.criado_em := now(); new.ciente_em := null; new.editado_em := null; new.editado_por := null;
    new.enviado_em := case when new.sci is null then now() end; new.reuniao := null; -- SCI nasce rascunho; os outros tipos já saem enviados
    return new;
  end if;
  new.id := old.id; new.pessoa := old.pessoa; new.autor := old.autor; new.criado_em := old.criado_em;
  if (new.sci is null) <> (old.sci is null) then raise exception 'O tipo Feedback SCI não pode ser trocado depois de criado.'; end if;
  if not v_envio then new.enviado_em := old.enviado_em; new.reuniao := old.reuniao; end if; -- só fb_sci_enviar muda
  if coalesce(current_setting('fb.ciencia', true), '') <> '1' then new.ciente_em := old.ciente_em; end if;
  if old.enviado_em is not null and (new.tipo, new.titulo, new.texto, new.data_conversa) is distinct from (old.tipo, old.titulo, old.texto, old.data_conversa) then
    insert into fb_versoes(registro_id, tipo, titulo, texto, data_conversa, alterado_por) values (old.id, old.tipo, old.titulo, old.texto, old.data_conversa, nullif(portal_meu_email(), ''));
    new.editado_em := now(); new.editado_por := nullif(portal_meu_email(), '');
  else
    new.editado_em := old.editado_em; new.editado_por := old.editado_por;
  end if;
  return new;
end $$;

-- avisos sem o conteúdo; rascunho não avisa ninguém
create or replace function fb_avisar_trg() returns trigger language plpgsql security definer set search_path = public as $$
declare r fb_registros; d text; v_quando text;
begin
  if tg_table_name = 'fb_registros' then
    if new.enviado_em is null then return new; end if;
    v_quando := to_char((new.reuniao->>'inicio')::timestamptz at time zone 'America/Sao_Paulo', 'DD/MM "às" HH24:MI');
    if tg_op = 'INSERT' or old.enviado_em is null then
      insert into portal_notificacoes(para, de, titulo, texto, link)
      values (new.pessoa, new.autor, 'Novo feedback na sua Minha área', coalesce('A conversa ficou marcada para ' || v_quando || '. ', '') || 'Abra para ler e confirmar que está ciente.', 'https://cora.wainerpsicologia.com.br/minha/#feedbacks/' || new.id);
    elsif new.reuniao->>'inicio' is distinct from old.reuniao->>'inicio' then
      insert into portal_notificacoes(para, de, titulo, texto, link)
      values (new.pessoa, new.autor, 'Reunião de feedback remarcada', 'Novo horário: ' || v_quando || '.', 'https://cora.wainerpsicologia.com.br/minha/#feedbacks/' || new.id);
    end if;
    return new;
  end if;
  select * into r from fb_registros where id = new.registro_id;
  if new.autor = r.pessoa then
    foreach d in array portal_supervisores_de(r.pessoa) loop
      insert into portal_notificacoes(para, de, titulo, texto, link)
      values (d, new.autor, 'Comentário num feedback da sua equipe', 'Abra na Área do supervisor › Feedbacks da equipe.', 'https://cora.wainerpsicologia.com.br/minha/#feedbacks/' || r.id);
    end loop;
  else
    insert into portal_notificacoes(para, de, titulo, texto, link)
    values (r.pessoa, new.autor, 'Comentário num feedback seu', 'Abra na sua Minha área.', 'https://cora.wainerpsicologia.com.br/minha/#feedbacks/' || r.id);
  end if;
  return new;
end $$;
drop trigger if exists fb_avisar_reg on fb_registros;
create trigger fb_avisar_reg after insert or update on fb_registros for each row execute function fb_avisar_trg();

-- envia (1ª vez) ou só troca a reunião (remarcar). Só a Edge Function feedback-reuniao chama, depois de conferir quem pediu.
create or replace function fb_sci_enviar(p_id uuid, p_autor text, p_reuniao jsonb) returns timestamptz language plpgsql security definer set search_path = public as $$
declare r fb_registros;
begin
  select * into r from fb_registros where id = p_id for update;
  if r.id is null or r.autor <> lower(p_autor) or r.sci is null then raise exception 'Feedback não encontrado.'; end if;
  if coalesce(trim(r.sci->>'situacao'), '') = '' or coalesce(trim(r.sci->>'comportamento'), '') = '' or coalesce(trim(r.sci->>'impacto'), '') = '' then raise exception 'Preencha Situação, Comportamento e Impacto antes de enviar.'; end if;
  perform set_config('fb.envio', '1', true);
  update fb_registros set reuniao = p_reuniao, enviado_em = coalesce(enviado_em, now()),
    data_conversa = case when enviado_em is null then (now() at time zone 'America/Sao_Paulo')::date else data_conversa end
  where id = p_id returning * into r;
  perform set_config('fb.envio', '', true);
  return r.enviado_em;
end $$;

-- ciência só do que foi enviado
create or replace function fb_ciente(p_id uuid) returns timestamptz language plpgsql security definer set search_path = public as $$
declare r fb_registros;
begin
  select * into r from fb_registros where id = p_id;
  if r.id is null or r.enviado_em is null or r.pessoa <> portal_meu_email() or not fb_aplica(r.pessoa) then raise exception 'Só a própria pessoa confirma a ciência.'; end if;
  if r.ciente_em is not null then return r.ciente_em; end if;
  perform set_config('fb.ciencia', '1', true);
  update fb_registros set ciente_em = now() where id = p_id;
  perform set_config('fb.ciencia', '', true);
  return now();
end $$;

-- equipe: rascunho não conta como feedback dado; 'rascunhos' = os do próprio supervisor
create or replace function minha_equipe() returns jsonb language sql stable security definer set search_path = public as $$
  with eu as (select portal_meu_email() e),
  eq as (select lower(u.email) email, u.nome, u.cargo, u.setor, u.foto_url from portal_usuarios u
         where u.ativo is not false and lower(u.email) <> (select e from eu) and fb_sou_supervisor(lower(u.email)))
  select coalesce(jsonb_agg(jsonb_build_object(
    'email', eq.email, 'nome', eq.nome, 'cargo', eq.cargo, 'setor', eq.setor, 'foto_url', eq.foto_url,
    'ultimo_feedback', (select max(data_conversa) from fb_registros r where r.pessoa = eq.email and r.enviado_em is not null),
    'feedbacks', (select count(*) from fb_registros r where r.pessoa = eq.email and r.enviado_em is not null),
    'sem_ciencia', (select count(*) from fb_registros r where r.pessoa = eq.email and r.enviado_em is not null and r.ciente_em is null),
    'rascunhos', (select count(*) from fb_registros r where r.pessoa = eq.email and r.enviado_em is null and r.autor = (select e from eu)),
    'tarefas_abertas', (select count(*) from minha_tarefas t where t.dono = eq.email and t.criada_por = (select e from eu) and t.status <> 'Feita'),
    'tarefas_atrasadas', (select count(*) from minha_tarefas t where t.dono = eq.email and t.criada_por = (select e from eu) and t.status <> 'Feita' and t.prazo < current_date)
  ) order by coalesce(eq.nome, eq.email)), '[]') from eq where portal_ativo();
$$;

revoke execute on function fb_sci_enviar(uuid, text, jsonb), fb_registros_trg(), fb_avisar_trg() from anon, public, authenticated;
grant execute on function fb_sci_enviar(uuid, text, jsonb) to service_role;
revoke execute on function fb_sci_texto(jsonb), fb_ciente(uuid), minha_equipe() from anon, public;
grant execute on function fb_sci_texto(jsonb), fb_ciente(uuid), minha_equipe() to authenticated, service_role;
