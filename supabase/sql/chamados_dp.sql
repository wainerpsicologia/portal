-- Chamados para o Departamento Pessoal (17/12/2026).
--   * Cada chamado tem uma área: "sistemas" (o de sempre) ou "dp" (Departamento Pessoal).
--   * Chamado do DP: só quem abriu, o Departamento Pessoal (dp_membros) e a Diretoria veem e respondem (av_gestao()).
--     Quem gere os chamados de sistemas (integracoes.chamados ou acesso total) NÃO vê os do DP: podem ter dados pessoais.
--   * Chamado de sistemas: como antes (chamado_gestor()). Só os de sistemas vão para o Google Agenda de sistemas@.
--   * Prazo por urgência, tarefa do responsável e o resto funcionam igual nas duas áreas.

alter table chamados add column if not exists area text not null default 'sistemas';
do $$ begin
  alter table chamados add constraint chamados_area_ck check (area in ('sistemas', 'dp'));
exception when duplicate_object then null; end $$;

create or replace function chamado_gerente(p_area text) returns boolean language sql stable security definer set search_path = public as $$
  select case when p_area = 'dp' then av_gestao() else chamado_gestor() end;
$$;
create or replace function chamado_pode_ver(p_area text, p_solicitante text) returns boolean language sql stable security definer set search_path = public as $$
  select portal_ativo() and (lower(p_solicitante) = portal_meu_email() or chamado_gerente(p_area));
$$;
-- o que a pessoa gere: a tela usa para mostrar o kanban de cada área
create or replace function chamado_areas() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('sistemas', chamado_gestor(), 'dp', av_gestao());
$$;

drop policy if exists chamados_ler on chamados;
create policy chamados_ler on chamados for select to authenticated using ((select chamado_pode_ver(area, solicitante)));

drop policy if exists chamados_anexo_enviar on storage.objects;
create policy chamados_anexo_enviar on storage.objects for insert to authenticated with check (
  bucket_id = 'chamados' and exists (select 1 from chamados c where c.id::text = split_part(name, '/', 1) and chamado_pode_ver(c.area, c.solicitante)));
drop policy if exists chamados_anexo_ler on storage.objects;
create policy chamados_anexo_ler on storage.objects for select to authenticated using (
  bucket_id = 'chamados' and exists (select 1 from chamados c where c.id::text = split_part(name, '/', 1) and chamado_pode_ver(c.area, c.solicitante)));

-- abrir: agora com a área (o antigo, sem área, continua abrindo para sistemas)
create or replace function chamado_abrir(p_titulo text, p_descricao text, p_sistema text, p_prioridade text, p_area text) returns bigint language plpgsql security definer set search_path = public as $$
declare v_eu text := portal_meu_email(); v_id bigint; v_nome text; v_area text := case when p_area = 'dp' then 'dp' else 'sistemas' end;
begin
  if not portal_ativo() then raise exception 'Sem acesso ao CORA Wainer.'; end if;
  if coalesce(trim(p_titulo),'') = '' then raise exception 'Dê um título ao chamado.'; end if;
  if coalesce(trim(p_descricao),'') = '' then raise exception 'Descreva o que você precisa.'; end if;
  insert into chamados(titulo, descricao, sistema, prioridade, solicitante, area)
  values (trim(p_titulo), trim(p_descricao), coalesce(nullif(trim(p_sistema),''), case when v_area = 'dp' then 'Outro' else 'CORA' end), coalesce(nullif(trim(p_prioridade),''),'Média'), v_eu, v_area)
  returning id into v_id;
  select coalesce(nome, v_eu) into v_nome from portal_usuarios where lower(email) = v_eu;
  insert into portal_notificacoes(para, de, titulo, texto, link)
  select distinct lower(u.email), v_eu,
    (case p_prioridade when 'Urgente' then '🔴' when 'Alta' then '🟠' when 'Média' then '🟡' else '🟢' end) || ' Chamado novo' || case when v_area = 'dp' then ' para o DP' else '' end || ' #' || v_id || ': ' || left(trim(p_titulo), 80),
    coalesce(v_nome, v_eu) || ' · ' || coalesce(p_sistema,'') || ' · prioridade ' || coalesce(p_prioridade,'Média'),
    'chamados/#' || v_id
  from portal_usuarios u left join portal_grupos g on g.id = u.grupo
  where u.ativo is not false and lower(u.email) <> v_eu
    and case when v_area = 'dp' then lower(u.email) in (select email from dp_membros where recebe_chamados)
             else (coalesce(g.permissoes,'{}') || coalesce(u.permissoes_extras,'{}')) && array['*','integracoes','integracoes.chamados'] end;
  return v_id;
end $$;
create or replace function chamado_abrir(p_titulo text, p_descricao text, p_sistema text, p_prioridade text) returns bigint language sql security definer set search_path = public as $$
  select chamado_abrir(p_titulo, p_descricao, p_sistema, p_prioridade, 'sistemas');
$$;

create or replace function chamado_anexar(p_id bigint, p_anexos jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from chamados where id = p_id and chamado_pode_ver(area, solicitante)) then raise exception 'Chamado não encontrado.'; end if;
  update chamados set anexos = anexos || coalesce(p_anexos,'[]'::jsonb), atualizado_em = now() where id = p_id;
end $$;

create or replace function chamado_conversa(p_id bigint) returns uuid language plpgsql security definer set search_path = public as $$
declare v_eu text := portal_meu_email(); c chamados; v_conv uuid;
begin
  select * into c from chamados where id = p_id and chamado_pode_ver(area, solicitante);
  if not found then raise exception 'Chamado não encontrado.'; end if;
  v_conv := c.conversa_id;
  if v_conv is null or not exists (select 1 from chat_conversas where id = v_conv) then
    insert into chat_conversas(tipo, nome, criada_por, chave) values ('grupo', left('Chamado #' || c.id || ' · ' || c.titulo, 80), v_eu, 'chamado:' || c.id)
    returning id into v_conv;
    update chamados set conversa_id = v_conv where id = c.id;
    insert into chat_membros(conversa_id, email)
    select v_conv, e from (select v_eu e union select lower(c.solicitante) union select lower(c.responsavel) where c.responsavel is not null) s
    where e in (select lower(email) from portal_usuarios where ativo is not false) or e = v_eu;
    insert into chat_mensagens(conversa_id, de, texto)
    values (v_conv, v_eu, '📌 Chamado #' || c.id || ' · ' || c.titulo || E'\nStatus: ' || c.status || ' · prioridade ' || c.prioridade || E'\n\n' || left(coalesce(c.descricao,''), 600));
  else
    insert into chat_membros(conversa_id, email) values (v_conv, v_eu) on conflict do nothing;
  end if;
  return v_conv;
end $$;

create or replace function chamado_salvar(p_id bigint, p_campos jsonb) returns chamados language plpgsql security definer set search_path = public as $$
declare v_eu text := portal_meu_email(); a chamados; n chamados; v_msg text;
begin
  select * into a from chamados where id = p_id for update;
  if not found then raise exception 'Chamado não encontrado.'; end if;
  if not chamado_gerente(a.area) then raise exception 'Só quem gere estes chamados pode alterar.'; end if;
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
  return n;
end $$;

-- prazos por urgência: quem gere qualquer uma das áreas pode mudar (a tabela é a mesma para as duas)
create or replace function chamado_prazos_salvar(p jsonb) returns void language plpgsql security definer set search_path = public as $$
declare k text;
begin
  if not (chamado_gestor() or av_gestao()) then raise exception 'Só quem gere os chamados muda os prazos.'; end if;
  for k in select jsonb_object_keys(p) loop
    update chamado_prazos set dias_uteis = greatest(0, least(120, (p->>k)::int)), atualizado_por = portal_meu_email(), atualizado_em = now() where prioridade = k;
  end loop;
  update chamados set prazo = chamado_prazo_calc(prioridade, criado_em) where not prazo_manual and status not in ('Concluído', 'Cancelado');
end $$;

revoke execute on function chamado_gerente(text), chamado_pode_ver(text, text), chamado_areas(), chamado_abrir(text, text, text, text, text) from anon, public;
grant execute on function chamado_gerente(text), chamado_pode_ver(text, text), chamado_areas(), chamado_abrir(text, text, text, text, text) to authenticated;

-- 17/12/2026: o aviso de chamado novo para o DP vai só para quem está marcado em dp_membros.recebe_chamados (a Maria Vitória).
-- Patrick e a Diretoria continuam vendo e respondendo, só não recebem o aviso. (chamado_abrir foi refeito com esse filtro.)
alter table dp_membros add column if not exists recebe_chamados boolean not null default false;
update dp_membros set recebe_chamados = (email = 'maria.dias@wainerpsicologia.com.br');

-- 17/12/2026 (22:20): DP com área própria. Prazos por urgência separados por área.
-- chamado_prazos(area, prioridade) é a chave; chamado_prazo_calc(area, prioridade, base); chamado_prazos_salvar(p_area, p)
-- exige gerir aquela área (chamado_gerente) e recalcula só os chamados dela. Migração: chamados_dp_area_propria.
