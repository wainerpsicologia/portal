-- Chamados: tipo de chamado, responsável pelos sistemas e relatório de desempenho (18/12/2026)
-- 1) Todo chamado tem um tipo (lista em chamado_tipos, por área). Quem abre escolhe; quem gere pode trocar.
-- 2) Chamado novo de Sistemas vai sozinho para a pessoa marcada como responsável pelos sistemas
--    (portal_resp_sistemas.email): vira responsável, recebe o aviso e o chamado entra nas tarefas dela (chamado_tarefa_sync).
--    Ao trocar o responsável em Configurações gerais, os chamados abertos dele passam para o novo.
-- 3) chamados_relatorio(p_ini, p_fim): números do painel Integrações › Relatório dos chamados.

-- ---------- 1) tipos ----------
create table if not exists chamado_tipos (
  area text not null default 'sistemas' check (area in ('sistemas', 'dp')),
  nome text not null,
  descricao text,
  ordem int not null default 0,
  ativo boolean not null default true,
  primary key (area, nome)
);
alter table chamado_tipos enable row level security;
drop policy if exists chamado_tipos_ler on chamado_tipos;
create policy chamado_tipos_ler on chamado_tipos for select to authenticated using ((select portal_ativo()));
revoke all on chamado_tipos from anon;

insert into chamado_tipos(area, nome, descricao, ordem) values
  ('sistemas', 'Erro ou falha', 'algo que deveria funcionar e não está funcionando', 1),
  ('sistemas', 'Melhoria', 'ajustar algo que já existe (tela, filtro, campo, visual)', 2),
  ('sistemas', 'Nova funcionalidade', 'criar algo que ainda não existe no sistema', 3),
  ('sistemas', 'Dados e relatórios', 'relatório, extração, importação ou correção de dados', 4),
  ('sistemas', 'Acesso e permissões', 'login, senha, liberar ou tirar acesso', 5),
  ('sistemas', 'Dúvida ou orientação', 'como fazer algo no sistema', 6),
  ('dp', 'Solicitação', 'pedir algo ao DP (férias, documento, ajuste)', 1),
  ('dp', 'Correção', 'algo saiu errado (ponto, holerite, benefício)', 2),
  ('dp', 'Dúvida', 'tirar uma dúvida com o DP', 3)
on conflict (area, nome) do update set descricao = excluded.descricao, ordem = excluded.ordem;

alter table chamados add column if not exists tipo text;

-- classificação dos chamados que já existiam (feita em 18/12/2026)
update chamados c set tipo = v.tipo from (values
  (1,'Melhoria'),(2,'Nova funcionalidade'),(3,'Melhoria'),(4,'Melhoria'),(5,'Melhoria'),(6,'Melhoria'),(7,'Melhoria'),
  (8,'Erro ou falha'),(9,'Erro ou falha'),(10,'Nova funcionalidade'),(11,'Melhoria'),(12,'Nova funcionalidade'),(13,'Melhoria'),
  (14,'Melhoria'),(15,'Melhoria'),(16,'Melhoria'),(17,'Melhoria'),(18,'Melhoria'),(19,'Erro ou falha'),(20,'Melhoria'),
  (21,'Erro ou falha'),(22,'Dados e relatórios'),(24,'Erro ou falha'),(25,'Nova funcionalidade'),(26,'Dados e relatórios')
) v(id, tipo) where c.id = v.id and c.tipo is null;
update chamados set tipo = case when area = 'dp' then 'Solicitação' else 'Melhoria' end where tipo is null;

-- ---------- 2) responsável pelos sistemas ----------
create or replace function chamado_resp_sistemas() returns text language sql stable security definer set search_path = public as $$
  select lower(r.email) from portal_resp_sistemas r join portal_usuarios u on lower(u.email) = lower(r.email) and u.ativo is not false
  where r.id = 1 and r.email is not null;
$$;
revoke execute on function chamado_resp_sistemas() from anon, public;

create or replace function chamados_resp_trg() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.area, 'sistemas') = 'sistemas' and nullif(trim(coalesce(new.responsavel, '')), '') is null then
    new.responsavel := chamado_resp_sistemas();
  end if;
  if new.tipo is null then new.tipo := case when new.area = 'dp' then 'Solicitação' else 'Melhoria' end; end if;
  return new;
end $$;
drop trigger if exists chamados_resp on chamados;
create trigger chamados_resp before insert on chamados for each row execute function chamados_resp_trg();

-- abrir com o tipo (as versões antigas continuam funcionando e caem no tipo padrão)
create or replace function chamado_abrir(p_titulo text, p_descricao text, p_sistema text, p_prioridade text, p_area text, p_tipo text) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_eu text := portal_meu_email(); v_id bigint; v_nome text; v_area text := case when p_area = 'dp' then 'dp' else 'sistemas' end; v_resp text; v_tipo text;
begin
  if not portal_ativo() then raise exception 'Sem acesso ao CORA Wainer.'; end if;
  if coalesce(trim(p_titulo),'') = '' then raise exception 'Dê um título ao chamado.'; end if;
  if coalesce(trim(p_descricao),'') = '' then raise exception 'Descreva o que você precisa.'; end if;
  select nome into v_tipo from chamado_tipos where area = v_area and ativo and nome = trim(coalesce(p_tipo, ''));
  insert into chamados(titulo, descricao, sistema, prioridade, solicitante, area, tipo)
  values (trim(p_titulo), trim(p_descricao), coalesce(nullif(trim(p_sistema),''), case when v_area = 'dp' then 'Outro' else 'CORA' end), coalesce(nullif(trim(p_prioridade),''),'Média'), v_eu, v_area, v_tipo)
  returning id, responsavel into v_id, v_resp;
  select coalesce(nome, v_eu) into v_nome from portal_usuarios where lower(email) = v_eu;
  -- avisa quem recebe: DP → quem está em dp_membros.recebe_chamados; Sistemas → o responsável pelos sistemas e quem gere chamados
  insert into portal_notificacoes(para, de, titulo, texto, link)
  select distinct x.email, v_eu,
    (case p_prioridade when 'Urgente' then '🔴' when 'Alta' then '🟠' when 'Média' then '🟡' else '🟢' end) || ' Chamado novo' || case when v_area = 'dp' then ' para o DP' else '' end || ' #' || v_id || ': ' || left(trim(p_titulo), 80),
    coalesce(v_nome, v_eu) || ' · ' || coalesce(v_tipo || ' · ', '') || coalesce(p_sistema,'') || ' · prioridade ' || coalesce(p_prioridade,'Média')
      || case when v_area = 'sistemas' and v_resp is not null then ' · nas tarefas de ' || split_part(v_resp, '@', 1) else '' end,
    'chamados/#' || v_id
  from (
    select lower(u.email) email from portal_usuarios u left join portal_grupos g on g.id = u.grupo
    where u.ativo is not false
      and case when v_area = 'dp' then lower(u.email) in (select email from dp_membros where recebe_chamados)
               else (coalesce(g.permissoes,'{}') || coalesce(u.permissoes_extras,'{}')) && array['*','integracoes','integracoes.chamados'] end
    union select v_resp where v_area = 'sistemas' and v_resp is not null
  ) x where x.email is not null and x.email <> v_eu;
  return v_id;
end $$;
create or replace function chamado_abrir(p_titulo text, p_descricao text, p_sistema text, p_prioridade text, p_area text) returns bigint
language sql security definer set search_path = public as $$
  select chamado_abrir(p_titulo, p_descricao, p_sistema, p_prioridade, p_area, null);
$$;
create or replace function chamado_abrir(p_titulo text, p_descricao text, p_sistema text, p_prioridade text) returns bigint
language sql security definer set search_path = public as $$
  select chamado_abrir(p_titulo, p_descricao, p_sistema, p_prioridade, 'sistemas', null);
$$;
revoke execute on function chamado_abrir(text, text, text, text, text, text) from anon, public;
grant execute on function chamado_abrir(text, text, text, text, text, text) to authenticated;

-- salvar: agora também o tipo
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
    tipo = coalesce((select t.nome from chamado_tipos t where t.area = a.area and t.nome = p_campos->>'tipo'), tipo),
    titulo = coalesce(nullif(trim(p_campos->>'titulo'),''), titulo),
    responsavel = case when p_campos ? 'responsavel' then nullif(trim(p_campos->>'responsavel'),'') else responsavel end,
    resposta = case when p_campos ? 'resposta' then nullif(trim(p_campos->>'resposta'),'') else resposta end,
    prazo_manual = case when p_campos ? 'prazo' then nullif(p_campos->>'prazo', '') is not null else prazo_manual end,
    prazo = case when p_campos ? 'prazo' then coalesce(nullif(p_campos->>'prazo', '')::date, chamado_prazo_calc(area, coalesce(p_campos->>'prioridade', prioridade), criado_em)) else prazo end,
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

-- trocar o responsável pelos sistemas: os chamados abertos de Sistemas sem responsável ou com o anterior passam para o novo
create or replace function portal_resp_sistemas_definir(p_email text) returns void language plpgsql security definer set search_path = public as $$
declare v_ant text; v_novo text := nullif(lower(trim(coalesce(p_email, ''))), '');
begin
  if not portal_tem('config') then raise exception 'Sem permissão.'; end if;
  if v_novo is not null and not exists (select 1 from portal_usuarios where lower(email) = v_novo and ativo is not false) then
    raise exception 'Essa pessoa não está ativa no CORA Wainer.';
  end if;
  select lower(email) into v_ant from portal_resp_sistemas where id = 1;
  update portal_resp_sistemas set email = v_novo, definido_em = now(), definido_por = portal_meu_email() where id = 1;
  if v_novo is not null then
    update chamados set responsavel = v_novo, atualizado_em = now()
    where coalesce(area, 'sistemas') = 'sistemas' and status not in ('Concluído', 'Cancelado')
      and (nullif(trim(coalesce(responsavel, '')), '') is null or lower(responsavel) = v_ant);
  end if;
end $$;

-- quem é o responsável hoje (para a tela de Configurações e de chamados)
create or replace function portal_resp_sistemas_ver() returns json language sql stable security definer set search_path = public as $$
  select json_build_object('email', r.email, 'nome', u.nome, 'conta_sistemas', r.conta_sistemas, 'definido_em', r.definido_em, 'definido_por', r.definido_por)
  from portal_resp_sistemas r left join portal_usuarios u on lower(u.email) = lower(r.email) where r.id = 1 and portal_ativo();
$$;
revoke execute on function portal_resp_sistemas_ver() from anon, public;
grant execute on function portal_resp_sistemas_ver() to authenticated;

-- chamados de Sistemas abertos e sem responsável vão para o responsável atual
update chamados set responsavel = chamado_resp_sistemas(), atualizado_em = now()
where coalesce(area, 'sistemas') = 'sistemas' and status not in ('Concluído', 'Cancelado')
  and nullif(trim(coalesce(responsavel, '')), '') is null and chamado_resp_sistemas() is not null;

-- ---------- 3) relatório dos chamados ----------
create or replace function chamados_relatorio(p_ini date, p_fim date) returns json language plpgsql stable security definer set search_path = public as $$
declare r json;
begin
  if not (portal_tem('integracoes.relatorio_chamados') or chamado_gestor()) then raise exception 'Sem permissão para o relatório dos chamados.'; end if;
  with c as (
    select ch.*, coalesce(u.setor, '') setor_solic, coalesce(u.nome, ch.solicitante) nome_solic, coalesce(ur.nome, ch.responsavel) nome_resp
    from chamados ch
    left join portal_usuarios u on lower(u.email) = lower(ch.solicitante)
    left join portal_usuarios ur on lower(ur.email) = lower(ch.responsavel)
    where coalesce(ch.area, 'sistemas') = 'sistemas'
  )
  select json_build_object(
    'hoje', current_date,
    'lista', coalesce((select json_agg(json_build_object(
        'id', id, 'titulo', titulo, 'tipo', tipo, 'sistema', sistema, 'prioridade', prioridade, 'status', status,
        'solicitante', solicitante, 'nome_solic', nome_solic, 'setor', setor_solic, 'responsavel', responsavel, 'nome_resp', nome_resp,
        'criado_em', criado_em, 'prazo', prazo, 'concluido_em', concluido_em) order by criado_em)
      from c where (criado_em at time zone 'America/Sao_Paulo')::date <= p_fim
        and ((criado_em at time zone 'America/Sao_Paulo')::date >= p_ini
             or status not in ('Concluído', 'Cancelado')
             or (concluido_em at time zone 'America/Sao_Paulo')::date >= p_ini)), '[]'::json),
    'tipos', coalesce((select json_agg(nome order by ordem) from chamado_tipos where area = 'sistemas' and ativo), '[]'::json)
  ) into r;
  return r;
end $$;
revoke execute on function chamados_relatorio(date, date) from anon, public;
grant execute on function chamados_relatorio(date, date) to authenticated;
