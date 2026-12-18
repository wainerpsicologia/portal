-- Administrativo › Manutenção predial, obras e projetos (18/12/2026)
-- Substitui o app "Manutenção predial e equipamentos" (artefato) e leva os dados de 18/12/2026 para o CORA Wainer.
--   adm_obras        obras e projetos fora da rotina: status, responsável, prazo, orçamento aprovado, andamento,
--                    etapas (vão para Minhas tarefas do responsável) e cronograma de pagamentos (parcelas por mês)
--   adm_registros    linha do tempo de andamento de cada obra (o responsável recebe aviso)
--   adm_servicos     manutenções realizadas mês a mês (rotina ou ligadas a uma obra)
--   adm_orcamentos   manutenções a fazer, com as cotações dos prestadores, prioridade, previsão (mês) e aprovação
--   adm_notas        notas fiscais e recibos, com o rateio de cada item para serviços ou setor/área
--   adm_destaques    texto "o que marcou o mês" escrito pela equipe
--   adm_config       teto de gastos de cada ano (orçamento anual de manutenção) e rotina mensal estimada
-- Permissões (portal.js › SETORES › administrativo):
--   administrativo.painel, .projecao (ver), .obras, .servicos, .orcamentos, .notas (editar o que é seu),
--   administrativo.aprovar (oculta: aprova orçamentos e obras e define o teto do ano), diretoria.administrativo (só ver).

create or replace function public.adm_ve() returns boolean
language sql stable security definer set search_path = public as $$
  select portal_tem('administrativo.painel') or portal_tem('administrativo.projecao') or portal_tem('administrativo.obras')
      or portal_tem('administrativo.servicos') or portal_tem('administrativo.orcamentos') or portal_tem('administrativo.notas')
      or portal_tem('diretoria.administrativo')
$$;
revoke execute on function public.adm_ve() from anon, public;
grant execute on function public.adm_ve() to authenticated;

create table if not exists public.adm_obras (
  id text primary key default 'o' || to_char(clock_timestamp(), 'YYMMDDHH24MISSMS'),
  nome text not null,
  tipo text not null default 'Obra',               -- Obra, Reforma, Projeto, Equipamento
  local text, setores text[] not null default '{}', descricao text,
  responsavel text,                                -- e-mail do login
  status text not null default 'Planejamento',
  prioridade text not null default 'media',
  inicio date, fim_previsto date, fim_real date,
  orcamento numeric,                               -- valor aprovado (teto da obra)
  andamento int not null default 0 check (andamento between 0 and 100),
  etapas jsonb not null default '[]',              -- [{id, nome, responsavel, prazo, feito, feito_em}]
  parcelas jsonb not null default '[]',            -- [{id, mes:'AAAA-MM', valor, desc, pago}]
  obs text,
  aprovado_por text, aprovado_em timestamptz,
  criado_por text default portal_meu_email(), criado_em timestamptz not null default now(),
  atualizado_por text, atualizado_em timestamptz not null default now(),
  constraint adm_obras_status_ck check (status in ('Planejamento','Em orçamento','Aguardando aprovação','Aprovada','Em andamento','Parada','Concluída','Cancelada')),
  constraint adm_obras_prio_ck check (prioridade in ('alta','media','baixa'))
);

create table if not exists public.adm_registros (
  id bigserial primary key,
  obra_id text not null references public.adm_obras(id) on delete cascade,
  texto text not null, andamento int, status text,
  autor text default portal_meu_email(), criado_em timestamptz not null default now()
);
create index if not exists adm_registros_obra on public.adm_registros(obra_id, criado_em desc);

create table if not exists public.adm_servicos (
  id text primary key default 'r' || to_char(clock_timestamp(), 'YYMMDDHH24MISSMS'),
  mes text not null check (mes ~ '^\d{4}-\d{2}$'),
  ini date, fim date, local text,
  setores text[] not null default '{}', tipos text[] not null default '{}', cats text[] not null default '{}',
  problema text, servico text, prestador text,
  mat numeric not null default 0, mo numeric not null default 0, projetado numeric,
  pagamento text, nf text, arquivo text, status text not null default 'Concluída',
  garantia text, proxima date, obs text,
  obra_id text references public.adm_obras(id) on delete set null,
  orcamento_ids text[] not null default '{}',
  origem text,
  criado_por text default portal_meu_email(), criado_em timestamptz not null default now(),
  atualizado_por text, atualizado_em timestamptz not null default now()
);
create index if not exists adm_servicos_mes on public.adm_servicos(mes);
create index if not exists adm_servicos_obra on public.adm_servicos(obra_id);

create table if not exists public.adm_orcamentos (
  id text primary key default 'p' || to_char(clock_timestamp(), 'YYMMDDHH24MISSMS'),
  ordem int not null default 0,
  local text not null, servico text not null,
  prioridade text not null default 'media', urgencia text, status text not null default 'Realizar orçamento',
  previsao text check (previsao is null or previsao = '' or previsao ~ '^\d{4}-\d{2}$'),
  grupo text,                                      -- incluído no orçamento de outro item (como as células mescladas da planilha)
  cotacoes jsonb not null default '[]',            -- [{prestador, mo, mat, pagamento, proposta, data, esc}]
  obs text,
  obra_id text references public.adm_obras(id) on delete set null,
  servico_id text,                                 -- serviço realizado que executou o item
  aprovado_por text, aprovado_em timestamptz,
  criado_por text default portal_meu_email(), criado_em timestamptz not null default now(),
  atualizado_por text, atualizado_em timestamptz not null default now(),
  constraint adm_orc_status_ck check (status in ('Realizar orçamento','Em orçamento','Orçado','Aprovado','Em andamento','Parado','Concluído','Cancelado')),
  constraint adm_orc_prio_ck check (prioridade in ('alta','media','baixa'))
);

create table if not exists public.adm_notas (
  id text primary key default 'n' || to_char(clock_timestamp(), 'YYMMDDHH24MISSMS'),
  doc text not null default 'NF', numero text, serie text, chave text,
  fornecedor text, cnpj text, data date, mes text, pagamento text, total_inf numeric, obs text,
  itens jsonb not null default '[]',               -- [{desc, codigo, un, qtd, vUnit, cat:'mat'|'mo', rateio:[{servicoId|setor,local, pct}]}]
  arquivos jsonb not null default '[]',            -- [{nome, url}]
  criado_por text default portal_meu_email(), criado_em timestamptz not null default now(),
  atualizado_por text, atualizado_em timestamptz not null default now()
);

create table if not exists public.adm_destaques (
  mes text primary key, texto text not null,
  atualizado_por text default portal_meu_email(), atualizado_em timestamptz not null default now()
);

create table if not exists public.adm_config (
  ano int primary key, teto numeric, rotina_mensal numeric, obs text,
  atualizado_por text default portal_meu_email(), atualizado_em timestamptz not null default now()
);

-- quem alterou e quando
create or replace function public.adm_carimbo() returns trigger
language plpgsql set search_path = public as $$
begin
  new.atualizado_em := now(); new.atualizado_por := portal_meu_email();
  return new;
end $$;

-- aprovar (orçamento → Aprovado, obra → Aprovada) só com administrativo.aprovar; avisa quem aprova quando algo fica pronto
create or replace function public.adm_aprovadores() returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct lower(u.email)), '{}')
  from portal_usuarios u left join portal_grupos g on g.id = u.grupo
  where u.ativo is not false
    and (coalesce(g.permissoes, '{}') || coalesce(u.permissoes_extras, '{}')) && array['administrativo', 'administrativo.aprovar']
$$;
revoke execute on function public.adm_aprovadores() from anon, public, authenticated;

create or replace function public.adm_aprovacao() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_aprov text := case when tg_table_name = 'adm_obras' then 'Aprovada' else 'Aprovado' end;
        v_pronto text := case when tg_table_name = 'adm_obras' then 'Aguardando aprovação' else 'Orçado' end;
        v_nome text; v_link text;
begin
  if new.status = v_aprov and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    if not portal_tem('administrativo.aprovar') then raise exception 'Só quem aprova no Administrativo pode marcar como %.', v_aprov; end if;
    new.aprovado_por := portal_meu_email(); new.aprovado_em := now();
  end if;
  if new.status = v_pronto and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    if tg_table_name = 'adm_obras' then v_nome := new.nome; v_link := 'administrativo/#obras/' || new.id;
    else v_nome := new.local || ': ' || new.servico; v_link := 'administrativo/#orcamentos'; end if;
    insert into portal_notificacoes(para, de, titulo, texto, link)
    select a, portal_meu_email(), 'Para aprovar: ' || left(v_nome, 90),
           case when tg_table_name = 'adm_obras' then 'Obra aguardando aprovação no Administrativo.' else 'Orçamento pronto para aprovação no Administrativo.' end, v_link
    from unnest(adm_aprovadores()) a where a <> portal_meu_email();
  end if;
  return new;
end $$;

-- aviso ao responsável quando alguém registra andamento na obra dele
create or replace function public.adm_registro_aviso() returns trigger
language plpgsql security definer set search_path = public as $$
declare o record;
begin
  select * into o from adm_obras where id = new.obra_id;
  if o.responsavel is not null and lower(o.responsavel) <> portal_meu_email() then
    insert into portal_notificacoes(para, de, titulo, texto, link)
    values (lower(o.responsavel), portal_meu_email(), 'Andamento na obra: ' || left(o.nome, 80), left(new.texto, 240), 'administrativo/#obras/' || o.id);
  end if;
  return new;
end $$;

do $$ declare t text; begin
  foreach t in array array['adm_obras','adm_servicos','adm_orcamentos','adm_notas'] loop
    execute format('drop trigger if exists %1$s_carimbo on public.%1$s; create trigger %1$s_carimbo before insert or update on public.%1$s for each row execute function public.adm_carimbo();', t);
  end loop;
end $$;
drop trigger if exists adm_obras_aprov on public.adm_obras;
create trigger adm_obras_aprov before insert or update of status on public.adm_obras for each row execute function public.adm_aprovacao();
drop trigger if exists adm_orc_aprov on public.adm_orcamentos;
create trigger adm_orc_aprov before insert or update of status on public.adm_orcamentos for each row execute function public.adm_aprovacao();
drop trigger if exists adm_registros_aviso on public.adm_registros;
create trigger adm_registros_aviso after insert on public.adm_registros for each row execute function public.adm_registro_aviso();

-- RLS: ver com qualquer página do Administrativo (ou Diretoria › Manutenção e obras); editar com a página da tabela
alter table public.adm_obras enable row level security;
alter table public.adm_registros enable row level security;
alter table public.adm_servicos enable row level security;
alter table public.adm_orcamentos enable row level security;
alter table public.adm_notas enable row level security;
alter table public.adm_destaques enable row level security;
alter table public.adm_config enable row level security;

do $$ declare t text; begin
  foreach t in array array['adm_obras','adm_registros','adm_servicos','adm_orcamentos','adm_notas','adm_destaques','adm_config'] loop
    execute format('drop policy if exists %1$s_ver on public.%1$s; create policy %1$s_ver on public.%1$s for select to authenticated using ((select adm_ve()));', t);
    execute format('revoke all on public.%1$s from anon; grant select, insert, update, delete on public.%1$s to authenticated;', t);
  end loop;
end $$;
grant usage on sequence public.adm_registros_id_seq to authenticated;

drop policy if exists adm_obras_ed on public.adm_obras;
create policy adm_obras_ed on public.adm_obras for all to authenticated
  using ((select portal_tem('administrativo.obras')) or lower(coalesce(responsavel,'')) = (select portal_meu_email()))
  with check ((select portal_tem('administrativo.obras')) or lower(coalesce(responsavel,'')) = (select portal_meu_email()));
drop policy if exists adm_registros_ed on public.adm_registros;
create policy adm_registros_ed on public.adm_registros for insert to authenticated
  with check ((select portal_tem('administrativo.obras')) or exists (select 1 from adm_obras o where o.id = obra_id and lower(coalesce(o.responsavel,'')) = (select portal_meu_email())));
drop policy if exists adm_registros_del on public.adm_registros;
create policy adm_registros_del on public.adm_registros for delete to authenticated
  using ((select portal_tem('administrativo.obras')) or autor = (select portal_meu_email()));
drop policy if exists adm_servicos_ed on public.adm_servicos;
create policy adm_servicos_ed on public.adm_servicos for all to authenticated
  using ((select portal_tem('administrativo.servicos'))) with check ((select portal_tem('administrativo.servicos')));
drop policy if exists adm_orcamentos_ed on public.adm_orcamentos;
create policy adm_orcamentos_ed on public.adm_orcamentos for all to authenticated
  using ((select portal_tem('administrativo.orcamentos')) or (select portal_tem('administrativo.servicos')) or (select portal_tem('administrativo.obras')))
  with check ((select portal_tem('administrativo.orcamentos')) or (select portal_tem('administrativo.servicos')) or (select portal_tem('administrativo.obras')));
drop policy if exists adm_notas_ed on public.adm_notas;
create policy adm_notas_ed on public.adm_notas for all to authenticated
  using ((select portal_tem('administrativo.notas'))) with check ((select portal_tem('administrativo.notas')));
drop policy if exists adm_destaques_ed on public.adm_destaques;
create policy adm_destaques_ed on public.adm_destaques for all to authenticated
  using ((select portal_tem('administrativo.servicos')) or (select portal_tem('administrativo.obras')))
  with check ((select portal_tem('administrativo.servicos')) or (select portal_tem('administrativo.obras')));
drop policy if exists adm_config_ed on public.adm_config;
create policy adm_config_ed on public.adm_config for all to authenticated
  using ((select portal_tem('administrativo.aprovar'))) with check ((select portal_tem('administrativo.aprovar')));

-- etapa da obra marcada como feita (pela tela da obra ou por Minhas tarefas do responsável da etapa)
create or replace function public.adm_etapa_status(p_obra text, p_etapa text, p_feito boolean)
returns void language plpgsql security definer set search_path = public as $$
declare o record; v_eu text := portal_meu_email(); v_ok boolean;
begin
  select * into o from adm_obras where id = p_obra;
  if o is null then raise exception 'Obra não encontrada.'; end if;
  select bool_or(lower(coalesce(e->>'responsavel','')) = v_eu) into v_ok from jsonb_array_elements(o.etapas) e where e->>'id' = p_etapa;
  if not (portal_tem('administrativo.obras') or lower(coalesce(o.responsavel,'')) = v_eu or coalesce(v_ok, false)) then
    raise exception 'Sem permissão para mudar esta etapa.'; end if;
  update adm_obras set etapas = (
    select coalesce(jsonb_agg(case when e->>'id' = p_etapa then e || jsonb_build_object('feito', p_feito, 'feito_em', case when p_feito then to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM-DD') end) else e end order by n), '[]')
    from jsonb_array_elements(o.etapas) with ordinality x(e, n))
  where id = p_obra;
end $$;
revoke execute on function public.adm_etapa_status(text, text, boolean) from anon, public;
grant execute on function public.adm_etapa_status(text, text, boolean) to authenticated;
