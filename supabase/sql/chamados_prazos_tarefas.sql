-- Chamados: prazo de conclusão por urgência e ligação com as Minhas tarefas (17/12/2026).
--
--   * chamado_prazos: dias úteis para concluir cada prioridade (Urgente, Alta, Média, Baixa). Quem gere os chamados muda
--     em Chamados › Prazos por urgência. O prazo do chamado é calculado na abertura e recalculado quando a prioridade muda,
--     a não ser que alguém tenha definido um prazo à mão (prazo_manual).
--   * Responsável definido → o chamado vira uma tarefa na Minha área do responsável (minha_tarefas.chamado_id), com o mesmo prazo.
--     Trocou o responsável → a tarefa passa para a nova pessoa. Chamado concluído → tarefa feita; cancelado → tarefa sai.
--     Do outro lado: a tarefa marcada como "Fazendo" põe o chamado Em andamento; "Feita" conclui o chamado e avisa quem abriu.
--   * Os prazos dos chamados abertos vão para o Google Agenda de sistemas@ (Edge Function agenda-google, tabela chamado_google_eventos).

create table if not exists chamado_prazos (
  prioridade text primary key check (prioridade in ('Urgente','Alta','Média','Baixa')),
  dias_uteis int not null check (dias_uteis between 0 and 120),
  atualizado_por text,
  atualizado_em timestamptz not null default now()
);
insert into chamado_prazos(prioridade, dias_uteis) values ('Urgente', 1), ('Alta', 3), ('Média', 7), ('Baixa', 20) on conflict do nothing;
alter table chamado_prazos enable row level security;
revoke all on chamado_prazos from anon;
drop policy if exists chp_ler on chamado_prazos;
create policy chp_ler on chamado_prazos for select to authenticated using ((select portal_ativo()));

alter table chamados add column if not exists prazo date;
alter table chamados add column if not exists prazo_manual boolean not null default false;
alter table minha_tarefas add column if not exists chamado_id bigint references chamados(id) on delete set null;
create unique index if not exists minha_tarefas_chamado on minha_tarefas(chamado_id) where chamado_id is not null;

create table if not exists chamado_google_eventos (
  chamado_id bigint primary key,
  evento_id text not null,
  assinatura text,
  atualizado_em timestamptz not null default now()
);
alter table chamado_google_eventos enable row level security;
revoke all on chamado_google_eventos from anon, authenticated;

-- soma dias úteis (segunda a sexta) a uma data; 0 = no mesmo dia (ou no próximo dia útil, se cair no fim de semana)
create or replace function dias_uteis_somar(p_data date, p_dias int) returns date language plpgsql immutable as $$
declare d date := p_data; n int := greatest(coalesce(p_dias, 0), 0);
begin
  while extract(isodow from d) > 5 loop d := d + 1; end loop;
  while n > 0 loop d := d + 1; if extract(isodow from d) <= 5 then n := n - 1; end if; end loop;
  return d;
end $$;

create or replace function chamado_prazo_calc(p_prioridade text, p_base timestamptz) returns date language sql stable security definer set search_path = public as $$
  select dias_uteis_somar((coalesce(p_base, now()) at time zone 'America/Sao_Paulo')::date,
    coalesce((select dias_uteis from chamado_prazos where prioridade = p_prioridade), 7));
$$;

create or replace function chamados_prazo_trg() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.prazo is null then new.prazo := chamado_prazo_calc(new.prioridade, coalesce(new.criado_em, now())); new.prazo_manual := false; end if;
  elsif new.prioridade is distinct from old.prioridade and not new.prazo_manual and new.prazo is not distinct from old.prazo then
    new.prazo := chamado_prazo_calc(new.prioridade, new.criado_em);
  end if;
  return new;
end $$;
drop trigger if exists chamados_prazo on chamados;
create trigger chamados_prazo before insert or update on chamados for each row execute function chamados_prazo_trg();

-- prazos dos chamados que já existiam
update chamados set prazo = chamado_prazo_calc(prioridade, criado_em) where prazo is null;

-- ---------- chamado → tarefa do responsável ----------
create or replace function chamado_tarefa_sync(p_id bigint) returns void language plpgsql security definer set search_path = public as $$
declare c chamados; t minha_tarefas; v_dono text; v_por text; v_st text; v_prio text; v_tit text; v_desc text;
begin
  select * into c from chamados where id = p_id; if c.id is null then return; end if;
  select * into t from minha_tarefas where chamado_id = p_id;
  v_dono := lower(nullif(trim(coalesce(c.responsavel, '')), ''));
  perform set_config('mt.sync', '1', true);
  -- sem responsável ou cancelado: a tarefa em aberto sai
  if v_dono is null or c.status = 'Cancelado' then
    if t.id is not null and t.status <> 'Feita' then delete from minha_tarefas where id = t.id; end if;
    perform set_config('mt.sync', '', true); return;
  end if;
  -- trocou o responsável: a tarefa antiga sai (se ainda não foi feita) e nasce uma nova
  if t.id is not null and t.dono <> v_dono then
    if t.status <> 'Feita' then delete from minha_tarefas where id = t.id; else update minha_tarefas set chamado_id = null where id = t.id; end if;
    t := null;
  end if;
  v_tit := left('Chamado #' || c.id || ' · ' || c.titulo, 200);
  v_desc := left(coalesce(c.descricao, ''), 1500) || E'\n\nSistema: ' || coalesce(c.sistema, '') || ' · prioridade ' || c.prioridade || E'\nAbra o chamado: https://cora.wainerpsicologia.com.br/chamados/#' || c.id;
  v_prio := case c.prioridade when 'Urgente' then 'Alta' when 'Alta' then 'Alta' when 'Baixa' then 'Baixa' else 'Média' end;
  v_st := case when c.status = 'Concluído' then 'Feita' when c.status = 'Em andamento' then 'Fazendo'
               when t.id is not null and t.status = 'Feita' then 'A fazer' when t.id is not null then t.status else 'A fazer' end;
  if t.id is null then
    v_por := coalesce(nullif(portal_meu_email(), ''), 'sistemas@wainerpsicologia.com.br');
    insert into minha_tarefas(dono, titulo, descricao, prazo, prioridade, status, criada_por, chamado_id)
    values (v_dono, v_tit, v_desc, c.prazo, v_prio, v_st, v_por, c.id);
  else
    update minha_tarefas set titulo = v_tit, descricao = v_desc, prazo = c.prazo, prioridade = v_prio, status = v_st where id = t.id
      and (titulo, coalesce(descricao, ''), prazo, prioridade, status) is distinct from (v_tit, v_desc, c.prazo, v_prio, v_st);
  end if;
  perform set_config('mt.sync', '', true);
end $$;

create or replace function chamados_tarefa_trg() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('ch.sync', true), '') = '1' and tg_op = 'UPDATE' and new.responsavel is not distinct from old.responsavel
     and new.prazo is not distinct from old.prazo and new.titulo is not distinct from old.titulo then return new; end if;
  if tg_op = 'INSERT' or (new.responsavel, new.status, new.prazo, new.titulo, new.prioridade, new.descricao, new.sistema)
       is distinct from (old.responsavel, old.status, old.prazo, old.titulo, old.prioridade, old.descricao, old.sistema) then
    perform chamado_tarefa_sync(new.id);
  end if;
  return new;
end $$;
drop trigger if exists chamados_tarefa on chamados;
create trigger chamados_tarefa after insert or update on chamados for each row execute function chamados_tarefa_trg();

-- ---------- tarefa → chamado ----------
-- a tarefa ligada a um chamado é mantida pelo próprio chamado: título, prazo e prioridade não mudam pela tarefa
create or replace function minha_tarefas_trg() returns trigger language plpgsql security definer set search_path = public as $$
declare v_eu text := portal_meu_email(); v_sync boolean := coalesce(current_setting('mt.sync', true), '') = '1';
begin
  if tg_op = 'INSERT' then
    new.dono := lower(new.dono); new.criada_por := lower(new.criada_por); new.criada_em := now();
    if new.feedback_id is not null and not exists (select 1 from fb_registros r where r.id = new.feedback_id and r.pessoa = new.dono) then new.feedback_id := null; end if;
    if not v_sync then new.chamado_id := null; end if;
  else
    new.id := old.id; new.criada_em := old.criada_em; new.feedback_id := old.feedback_id;
    if not v_sync then
      new.dono := old.dono; new.criada_por := old.criada_por; new.chamado_id := old.chamado_id;
      -- quem recebeu uma tarefa de outra pessoa (ou de um chamado) só muda situação, checklist e ordem
      if v_eu <> old.criada_por or old.chamado_id is not null then
        new.titulo := old.titulo; new.descricao := old.descricao; new.prazo := old.prazo; new.prioridade := old.prioridade;
      end if;
    end if;
  end if;
  new.atualizada_em := now();
  if new.status = 'Feita' and (tg_op = 'INSERT' or old.status <> 'Feita') then new.concluida_em := now(); end if;
  if new.status <> 'Feita' then new.concluida_em := null; end if;
  return new;
end $$;

create or replace function minha_tarefas_chamado_trg() returns trigger language plpgsql security definer set search_path = public as $$
declare c chamados; v_novo text;
begin
  if coalesce(current_setting('mt.sync', true), '') = '1' or new.chamado_id is null or new.status is not distinct from old.status then return new; end if;
  select * into c from chamados where id = new.chamado_id; if c.id is null then return new; end if;
  v_novo := case
    when new.status = 'Feita' and c.status not in ('Concluído', 'Cancelado') then 'Concluído'
    when new.status = 'Fazendo' and c.status in ('Aberto', 'Em análise', 'Aguardando', 'Concluído') then 'Em andamento'
    when new.status = 'A fazer' and c.status = 'Concluído' then 'Em andamento'
    else null end;
  if v_novo is null then return new; end if;
  perform set_config('ch.sync', '1', true);
  update chamados set status = v_novo, concluido_em = case when v_novo = 'Concluído' then now() else null end, atualizado_em = now() where id = c.id;
  perform set_config('ch.sync', '', true);
  if lower(c.solicitante) <> new.dono then
    insert into portal_notificacoes(para, de, titulo, texto, link)
    values (lower(c.solicitante), new.dono, 'Chamado #' || c.id || ': ' || left(c.titulo, 80), 'Status: ' || v_novo, 'chamados/#' || c.id);
  end if;
  return new;
end $$;
drop trigger if exists minha_tarefas_chamado on minha_tarefas;
create trigger minha_tarefas_chamado after update on minha_tarefas for each row execute function minha_tarefas_chamado_trg();

-- tarefa de chamado não se apaga pela Minha área (sai sozinha quando o chamado muda de responsável ou é cancelado)
drop policy if exists mt_del on minha_tarefas;
create policy mt_del on minha_tarefas for delete to authenticated using (criada_por = (select portal_meu_email()) and chamado_id is null);

-- ---------- RPCs ----------
-- chamado_salvar aceita também "prazo": uma data fixa o prazo à mão; vazio volta ao prazo da urgência
create or replace function chamado_salvar(p_id bigint, p_campos jsonb) returns chamados language plpgsql security definer set search_path = public as $$
declare v_eu text := portal_meu_email(); a chamados; n chamados; v_msg text;
begin
  if not chamado_gestor() then raise exception 'Só quem gere os chamados pode alterar.'; end if;
  select * into a from chamados where id = p_id for update;
  if not found then raise exception 'Chamado não encontrado.'; end if;
  update chamados set
    status = coalesce(p_campos->>'status', status),
    ordem = coalesce((p_campos->>'ordem')::double precision, ordem),
    prioridade = coalesce(p_campos->>'prioridade', prioridade),
    sistema = coalesce(p_campos->>'sistema', sistema),
    titulo = coalesce(nullif(trim(p_campos->>'titulo'),''), titulo),
    responsavel = case when p_campos ? 'responsavel' then nullif(trim(p_campos->>'responsavel'),'') else responsavel end,
    resposta = case when p_campos ? 'resposta' then nullif(trim(p_campos->>'resposta'),'') else resposta end,
    prazo_manual = case when p_campos ? 'prazo' then nullif(p_campos->>'prazo', '') is not null else prazo_manual end,
    prazo = case when p_campos ? 'prazo' then coalesce(nullif(p_campos->>'prazo', '')::date, chamado_prazo_calc(coalesce(p_campos->>'prioridade', prioridade), criado_em)) else prazo end,
    concluido_em = case when coalesce(p_campos->>'status', status) = 'Concluído' then coalesce(concluido_em, now()) when p_campos ? 'status' then null else concluido_em end,
    atualizado_em = now()
  where id = p_id returning * into n;
  if lower(n.solicitante) <> v_eu and (n.status is distinct from a.status or coalesce(n.resposta,'') is distinct from coalesce(a.resposta,'')) then
    v_msg := case when n.status is distinct from a.status then 'Status: ' || n.status else 'Resposta nova' end;
    insert into portal_notificacoes(para, de, titulo, texto, link)
    values (lower(n.solicitante), v_eu, 'Chamado #' || n.id || ': ' || left(n.titulo, 80), v_msg || coalesce(' · ' || left(n.resposta, 160), ''), 'chamados/#' || n.id);
  end if;
  -- o aviso ao responsável sai da própria tarefa criada para ele ("Nova tarefa para você")
  return n;
end $$;

-- prazos por urgência: quem gere os chamados muda; refaz o prazo dos chamados abertos sem prazo à mão
create or replace function chamado_prazos_salvar(p jsonb) returns void language plpgsql security definer set search_path = public as $$
declare k text;
begin
  if not chamado_gestor() then raise exception 'Só quem gere os chamados muda os prazos.'; end if;
  for k in select jsonb_object_keys(p) loop
    update chamado_prazos set dias_uteis = greatest(0, least(120, (p->>k)::int)), atualizado_por = portal_meu_email(), atualizado_em = now() where prioridade = k;
  end loop;
  update chamados set prazo = chamado_prazo_calc(prioridade, criado_em) where not prazo_manual and status not in ('Concluído', 'Cancelado');
end $$;

revoke execute on function dias_uteis_somar(date, int), chamado_prazo_calc(text, timestamptz), chamados_prazo_trg(), chamado_tarefa_sync(bigint), chamados_tarefa_trg(),
  minha_tarefas_chamado_trg(), minha_tarefas_trg(), chamado_prazos_salvar(jsonb), chamado_salvar(bigint, jsonb) from anon, public;
revoke execute on function chamado_tarefa_sync(bigint), chamados_tarefa_trg(), chamados_prazo_trg(), minha_tarefas_chamado_trg(), minha_tarefas_trg() from authenticated;
grant execute on function chamado_prazos_salvar(jsonb), chamado_salvar(bigint, jsonb) to authenticated;

-- tarefas para os chamados abertos que já têm responsável
do $$ declare r record; begin
  for r in select id from chamados where responsavel is not null and status not in ('Concluído', 'Cancelado') loop perform chamado_tarefa_sync(r.id); end loop;
end $$;
