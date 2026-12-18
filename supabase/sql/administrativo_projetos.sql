-- Administrativo (18/12/2026, 2ª parte): orçamentos e obras viram uma coisa só, PROJETOS.
--   adm_obras passa a ser a tabela de projetos (o nome da tabela fica, para não quebrar nada):
--     + plano (como será feito), links (referências, fotos, propostas), fora_rotina (conta separado da rotina nos Resultados)
--     status no masculino, iguais aos do orçamento.
--   adm_orcamentos passa a ser as ETAPAS do projeto (cada item com as cotações dos prestadores):
--     + responsavel e prazo (a etapa aparece em Minha área › Minhas tarefas).
--   Cada local da planilha de orçamentos virou um projeto, com os itens dele como etapas.
alter table public.adm_obras add column if not exists plano text;
alter table public.adm_obras add column if not exists links jsonb not null default '[]';
alter table public.adm_obras add column if not exists fora_rotina boolean not null default false;
alter table public.adm_orcamentos add column if not exists responsavel text;
alter table public.adm_orcamentos add column if not exists prazo date;

alter table public.adm_obras drop constraint if exists adm_obras_status_ck;
update public.adm_obras set status = case status when 'Aprovada' then 'Aprovado' when 'Parada' then 'Parado' when 'Concluída' then 'Concluído' when 'Cancelada' then 'Cancelado' else status end;
alter table public.adm_obras add constraint adm_obras_status_ck check (status in ('Ideia','Planejamento','Em orçamento','Aguardando aprovação','Aprovado','Em andamento','Parado','Concluído','Cancelado'));
alter table public.adm_obras alter column tipo set default 'Manutenção';
update public.adm_obras set fora_rotina = true where id = 'o-telhado';

-- aprovação: agora "Aprovado" nas duas tabelas; aviso aponta para a página do projeto
create or replace function public.adm_aprovacao() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_pronto text := case when tg_table_name = 'adm_obras' then 'Aguardando aprovação' else 'Orçado' end;
        v_nome text; v_link text;
begin
  if new.status = 'Aprovado' and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    if not portal_tem('administrativo.aprovar') then raise exception 'Só quem aprova no Administrativo pode marcar como Aprovado.'; end if;
    new.aprovado_por := portal_meu_email(); new.aprovado_em := now();
  end if;
  if new.status = v_pronto and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    if tg_table_name = 'adm_obras' then v_nome := new.nome; v_link := 'administrativo/#projetos/' || new.id;
    else v_nome := new.local || ': ' || new.servico; v_link := 'administrativo/#projetos/' || coalesce(new.obra_id, ''); end if;
    insert into portal_notificacoes(para, de, titulo, texto, link)
    select a, portal_meu_email(), 'Para aprovar: ' || left(v_nome, 90),
           case when tg_table_name = 'adm_obras' then 'Projeto aguardando aprovação no Administrativo.' else 'Etapa orçada, pronta para aprovação no Administrativo.' end, v_link
    from unnest(adm_aprovadores()) a where a <> portal_meu_email();
  end if;
  return new;
end $$;

create or replace function public.adm_registro_aviso() returns trigger
language plpgsql security definer set search_path = public as $$
declare o record;
begin
  select * into o from adm_obras where id = new.obra_id;
  if o.responsavel is not null and lower(o.responsavel) <> portal_meu_email() then
    insert into portal_notificacoes(para, de, titulo, texto, link)
    values (lower(o.responsavel), portal_meu_email(), 'Andamento no projeto: ' || left(o.nome, 80), left(new.texto, 240), 'administrativo/#projetos/' || o.id);
  end if;
  return new;
end $$;

-- etapa concluída / reaberta pelo responsável (Minhas tarefas) ou por quem edita projetos
create or replace function public.adm_etapa_feita(p_id text, p_feito boolean)
returns void language plpgsql security definer set search_path = public as $$
declare e record; v_eu text := portal_meu_email();
begin
  select * into e from adm_orcamentos where id = p_id;
  if e is null then raise exception 'Etapa não encontrada.'; end if;
  if not (portal_tem('administrativo.obras') or portal_tem('administrativo.orcamentos') or lower(coalesce(e.responsavel,'')) = v_eu) then
    raise exception 'Sem permissão para mudar esta etapa.'; end if;
  update adm_orcamentos set status = case when p_feito then 'Concluído' when e.status = 'Concluído' then 'Em andamento' else e.status end where id = p_id;
end $$;
revoke execute on function public.adm_etapa_feita(text, boolean) from anon, public;
grant execute on function public.adm_etapa_feita(text, boolean) to authenticated;
drop function if exists public.adm_etapa_status(text, text, boolean);

-- Minhas tarefas: a união "obra" passa a ler as etapas (adm_orcamentos) com responsável
do $do$ declare d text; arm text; begin
  d := pg_get_functiondef('public.minhas_tarefas_externas()'::regprocedure);
  d := regexp_replace(d, '\s*union all\s+select ''obra''.*?o\.status <> ''Cancelada''', '', 's');
  arm := $a$
  union all
  select 'obra', e.id, e.servico, concat_ws(' · ', o.nome, e.local), e.prazo, null,
         case when e.status = 'Concluído' then 'Feita' else 'A fazer' end, e.status = 'Concluído',
         case when e.status = 'Concluído' then e.atualizado_em end, 'administrativo/#projetos/' || coalesce(e.obra_id, ''), e.obra_id,
         case e.prioridade when 'alta' then 'Alta' when 'baixa' then 'Baixa' else 'Média' end, null, e.criado_em, o.nome, true
  from adm_orcamentos e left join adm_obras o on o.id = e.obra_id, eu
  where lower(coalesce(e.responsavel,'')) = eu.email and eu.email <> '' and e.status <> 'Cancelado'
$a$;
  d := regexp_replace(d, '\n\$function\$\s*$', arm || E'\n$function$');
  execute d;
end $do$;

-- cada local dos orçamentos vira um projeto, com os itens como etapas
alter table public.adm_obras disable trigger adm_obras_aprov;
insert into public.adm_obras(id, nome, tipo, local, status, prioridade, obs)
select 'pj-' || substr(md5(local), 1, 10), local, 'Manutenção', local,
       case when bool_and(status = 'Concluído') then 'Concluído' when bool_or(status = 'Em andamento') then 'Em andamento'
            when bool_or(status = 'Aprovado') then 'Aprovado' when bool_and(status = 'Realizar orçamento') then 'Planejamento' else 'Em orçamento' end,
       case when bool_or(prioridade = 'alta') then 'alta' when bool_or(prioridade = 'media') then 'media' else 'baixa' end,
       'Criado a partir da planilha de orçamentos (itens do local ' || local || ').'
from public.adm_orcamentos where obra_id is null group by local
on conflict (id) do nothing;
alter table public.adm_obras enable trigger adm_obras_aprov;
update public.adm_orcamentos set obra_id = 'pj-' || substr(md5(local), 1, 10) where obra_id is null;

-- quem edita etapas (administrativo.orcamentos) também edita o projeto e registra andamento
drop policy if exists adm_obras_ed on public.adm_obras;
create policy adm_obras_ed on public.adm_obras for all to authenticated
  using ((select portal_tem('administrativo.obras')) or (select portal_tem('administrativo.orcamentos')) or lower(coalesce(responsavel,'')) = (select portal_meu_email()))
  with check ((select portal_tem('administrativo.obras')) or (select portal_tem('administrativo.orcamentos')) or lower(coalesce(responsavel,'')) = (select portal_meu_email()));
drop policy if exists adm_registros_ed on public.adm_registros;
create policy adm_registros_ed on public.adm_registros for insert to authenticated
  with check ((select portal_tem('administrativo.obras')) or (select portal_tem('administrativo.orcamentos')) or exists (select 1 from adm_obras o where o.id = obra_id and lower(coalesce(o.responsavel,'')) = (select portal_meu_email())));
