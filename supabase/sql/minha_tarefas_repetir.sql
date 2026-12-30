-- Minha área › Minhas tarefas: tarefas que se repetem (chamado #42).
-- Coluna repetir: diaria | dias_uteis | semanal | mensal (nula = não repete).
-- Ao concluir uma tarefa que se repete, o gatilho cria a próxima (mesmo dono, título, detalhes, prioridade,
-- checklist desmarcado) com o prazo seguinte, nunca antes de hoje, e guarda o id dela em proxima_id
-- (reabrir e concluir de novo não cria outra). Só quem criou muda a repetição; tarefas de chamado
-- e de movimentação não repetem. A próxima não gera o aviso "Nova tarefa para você".

alter table minha_tarefas add column if not exists repetir text;
alter table minha_tarefas add column if not exists proxima_id uuid;
alter table minha_tarefas drop constraint if exists minha_tarefas_repetir_chk;
alter table minha_tarefas add constraint minha_tarefas_repetir_chk check (repetir is null or repetir in ('diaria', 'dias_uteis', 'semanal', 'mensal'));

-- próximo prazo: avança a partir do prazo (ou de hoje) até chegar a uma data depois do prazo e não antes de hoje
create or replace function minha_tarefas_proximo_prazo(p_base date, p_rep text) returns date
language plpgsql stable set search_path = public as $$
declare v_hoje date := (now() at time zone 'America/Sao_Paulo')::date; d date := coalesce(p_base, v_hoje); i int := 0;
begin
  loop
    i := i + 1;
    d := case p_rep when 'semanal' then d + 7 when 'mensal' then (d + interval '1 month')::date else d + 1 end;
    if p_rep = 'dias_uteis' then
      while extract(isodow from d) > 5 loop d := d + 1; end loop;
    end if;
    exit when d >= v_hoje or i > 1000;
  end loop;
  return d;
end $$;
revoke execute on function minha_tarefas_proximo_prazo(date, text) from anon, public;

create or replace function public.minha_tarefas_trg() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
declare v_eu text := portal_meu_email(); v_sync boolean := coalesce(current_setting('mt.sync', true), '') = '1';
begin
  if tg_op = 'INSERT' then
    new.dono := lower(new.dono); new.criada_por := lower(new.criada_por); new.criada_em := now();
    if new.feedback_id is not null and not exists (select 1 from fb_registros r where r.id = new.feedback_id and r.pessoa = new.dono) then new.feedback_id := null; end if;
    if not v_sync then new.chamado_id := null; new.proxima_id := null; end if;
  else
    new.id := old.id; new.criada_em := old.criada_em; new.feedback_id := old.feedback_id;
    if not v_sync then
      new.dono := old.dono; new.criada_por := old.criada_por; new.chamado_id := old.chamado_id; new.proxima_id := old.proxima_id;
      if v_eu <> old.criada_por or old.chamado_id is not null then
        new.titulo := old.titulo; new.descricao := old.descricao; new.prazo := old.prazo; new.prioridade := old.prioridade; new.repetir := old.repetir;
      end if;
    end if;
  end if;
  if new.chamado_id is not null or new.mov_pedido_id is not null then new.repetir := null; end if;
  new.atualizada_em := now();
  if new.status = 'Feita' and (tg_op = 'INSERT' or old.status <> 'Feita') then new.concluida_em := now(); end if;
  if new.status <> 'Feita' then new.concluida_em := null; end if;
  return new;
end $function$;

create or replace function public.minha_tarefas_repetir_trg() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
declare v_id uuid;
begin
  if new.repetir is null or new.proxima_id is not null or new.status <> 'Feita' or old.status = 'Feita' then return new; end if;
  perform set_config('mt.rep', '1', true);
  insert into minha_tarefas(dono, criada_por, titulo, descricao, prazo, prioridade, status, checklist, repetir)
  values (new.dono, new.criada_por, new.titulo, new.descricao, minha_tarefas_proximo_prazo(new.prazo, new.repetir), new.prioridade, 'A fazer',
          coalesce((select jsonb_agg(case when jsonb_typeof(c) = 'object' then c || jsonb_build_object('ok', false) else c end) from jsonb_array_elements(case when jsonb_typeof(new.checklist) = 'array' then new.checklist else '[]'::jsonb end) c), '[]'::jsonb),
          new.repetir)
  returning id into v_id;
  perform set_config('mt.rep', '', true);
  perform set_config('mt.sync', '1', true);
  update minha_tarefas set proxima_id = v_id where id = new.id;
  perform set_config('mt.sync', '', true);
  return new;
end $function$;
revoke execute on function minha_tarefas_repetir_trg() from anon, authenticated, public;
drop trigger if exists minha_tarefas_repetir on minha_tarefas;
create trigger minha_tarefas_repetir after update of status on minha_tarefas for each row execute function minha_tarefas_repetir_trg();

-- a próxima de uma tarefa que se repete não avisa "Nova tarefa para você" de novo
create or replace function public.minha_tarefas_aviso_trg() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
begin
  -- tarefa ligada a chamado: o aviso do próprio chamado já basta
  if new.chamado_id is not null then return new; end if;
  if tg_op = 'INSERT' and new.dono <> new.criada_por and coalesce(current_setting('mt.rep', true), '') <> '1' then
    insert into portal_notificacoes(para, de, titulo, texto, link)
    values (new.dono, new.criada_por, 'Nova tarefa para você', new.titulo, 'https://cora.wainerpsicologia.com.br/minha/#tarefas');
  elsif tg_op = 'UPDATE' and new.status = 'Feita' and old.status <> 'Feita' and new.dono <> new.criada_por then
    insert into portal_notificacoes(para, de, titulo, texto, link)
    values (new.criada_por, new.dono, 'Tarefa concluída', new.titulo, 'https://cora.wainerpsicologia.com.br/minha/#passadas');
  end if;
  return new;
end $function$;
