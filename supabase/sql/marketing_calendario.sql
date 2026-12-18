-- Marketing › Calendário de conteúdo (18/12/2026)
-- Veio do calendário de conteúdo do artefato "Wainer · Tarefas e Feedback": disparos de WhatsApp, posts nas redes e e-mails,
-- cada um com data de publicação/envio, canal, responsável, status e revisão (comentar, pedir ajuste, aprovar).
-- A entrega do material é sempre 2 dias antes da publicação; ela aparece para o responsável em Minha área › Minhas tarefas.
-- Permissão: marketing.calendario (o grupo Marketing · equipe ganha; a supervisão já tem "marketing").
create table if not exists public.mkt_conteudo (
  id uuid primary key default gen_random_uuid(),
  tipo text not null default 'rede' check (tipo in ('disparo','rede','email')),
  titulo text not null,
  data date not null,
  hora text,
  canal text,
  status text not null default 'planejado' check (status in ('planejado','producao','revisao','aprovado','enviado')),
  responsavel text,
  produto text,
  campanha text,
  publico text,
  link text,
  texto text,
  prioridade text not null default 'media' check (prioridade in ('alta','media','baixa')),
  coments jsonb not null default '[]',
  criado_por text default portal_meu_email(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  atualizado_por text
);
create index if not exists mkt_conteudo_data_idx on public.mkt_conteudo(data);
create index if not exists mkt_conteudo_resp_idx on public.mkt_conteudo(lower(responsavel));
alter table public.mkt_conteudo enable row level security;
drop policy if exists mkt_conteudo_ler on public.mkt_conteudo;
drop policy if exists mkt_conteudo_inserir on public.mkt_conteudo;
drop policy if exists mkt_conteudo_alterar on public.mkt_conteudo;
drop policy if exists mkt_conteudo_excluir on public.mkt_conteudo;
create policy mkt_conteudo_ler on public.mkt_conteudo for select to authenticated using ((select portal_tem('marketing.calendario')));
create policy mkt_conteudo_inserir on public.mkt_conteudo for insert to authenticated with check ((select portal_tem('marketing.calendario')));
create policy mkt_conteudo_alterar on public.mkt_conteudo for update to authenticated using ((select portal_tem('marketing.calendario'))) with check ((select portal_tem('marketing.calendario')));
create policy mkt_conteudo_excluir on public.mkt_conteudo for delete to authenticated using ((select portal_tem('marketing.calendario')));
revoke all on public.mkt_conteudo from anon;
grant select, insert, update, delete on public.mkt_conteudo to authenticated;

-- carimbo de alteração + aviso ao responsável quando o conteúdo é passado para ele ou quando pedem ajuste / aprovam
create or replace function public.mkt_conteudo_antes() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_eu text := portal_meu_email(); c jsonb; v_rot text;
begin
  new.atualizado_em := now(); new.atualizado_por := v_eu;
  new.responsavel := nullif(lower(trim(coalesce(new.responsavel,''))), '');
  v_rot := case new.tipo when 'disparo' then 'Disparo' when 'email' then 'E-mail' else 'Post' end;
  if new.responsavel is not null and new.responsavel <> coalesce(v_eu,'')
     and (tg_op = 'INSERT' or old.responsavel is distinct from new.responsavel) then
    insert into portal_notificacoes(para, de, titulo, texto, link)
    values (new.responsavel, v_eu, v_rot || ' para você: ' || left(new.titulo, 90),
            'Publica em ' || to_char(new.data, 'DD/MM') || '. Entrega do material até ' || to_char(new.data - 2, 'DD/MM') || '.',
            'marketing/calendario/#c/' || new.id);
  end if;
  if tg_op = 'UPDATE' and jsonb_array_length(new.coments) > jsonb_array_length(old.coments) then
    c := new.coments -> (jsonb_array_length(new.coments) - 1);
    if c->>'tipo' in ('ajuste','aprovado') and new.responsavel is not null and new.responsavel <> coalesce(v_eu,'') then
      insert into portal_notificacoes(para, de, titulo, texto, link)
      values (new.responsavel, v_eu, case when c->>'tipo' = 'ajuste' then 'Ajuste pedido: ' else 'Aprovado: ' end || left(new.titulo, 90),
              left(coalesce(c->>'txt',''), 240), 'marketing/calendario/#c/' || new.id);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists mkt_conteudo_antes on public.mkt_conteudo;
create trigger mkt_conteudo_antes before insert or update on public.mkt_conteudo for each row execute function public.mkt_conteudo_antes();

-- Minhas tarefas: marcar a entrega como feita / a fazer / fazendo
create or replace function public.mkt_conteudo_tarefa(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare x record; v_eu text := portal_meu_email();
begin
  select * into x from mkt_conteudo where id = p_id;
  if x is null then raise exception 'Conteúdo não encontrado.'; end if;
  if not (portal_tem('marketing.calendario') or lower(coalesce(x.responsavel,'')) = v_eu) then raise exception 'Sem permissão para mudar este conteúdo.'; end if;
  update mkt_conteudo set status = case
    when p_status = 'Feita' then case when x.status = 'enviado' then 'enviado' else 'aprovado' end
    when p_status = 'Fazendo' then 'producao'
    else 'planejado' end
  where id = p_id;
end $$;
revoke execute on function public.mkt_conteudo_tarefa(uuid, text) from anon, public;
grant execute on function public.mkt_conteudo_tarefa(uuid, text) to authenticated;

-- a entrega (2 dias antes da publicação) entra em Minhas tarefas do responsável
do $do$ declare d text; arm text; begin
  d := pg_get_functiondef('public.minhas_tarefas_externas()'::regprocedure);
  d := regexp_replace(d, '\s*union all\s+select ''conteudo''.*?-- fim conteudo', '', 's');
  arm := $a$
  union all
  select 'conteudo', c.id::text, 'Entrega: ' || c.titulo,
         concat_ws(' · ', case c.tipo when 'disparo' then 'Disparo' when 'email' then 'E-mail' else 'Post' end, c.canal,
                   case when c.tipo = 'rede' then 'publica ' else 'envia ' end || to_char(c.data, 'DD/MM')),
         c.data - 2, null,
         case when c.status in ('aprovado','enviado') then 'Feita' when c.status in ('producao','revisao') then 'Fazendo' else 'A fazer' end,
         c.status in ('aprovado','enviado'), case when c.status in ('aprovado','enviado') then c.atualizado_em end,
         'marketing/calendario/#c/' || c.id, c.id::text,
         case c.prioridade when 'alta' then 'Alta' when 'baixa' then 'Baixa' else 'Média' end, null, c.criado_em, 'Calendário de conteúdo', true
  from mkt_conteudo c, eu
  where lower(coalesce(c.responsavel,'')) = eu.email and eu.email <> '' -- fim conteudo
$a$;
  d := regexp_replace(d, '\$function\$\s*$', arm || E'\n$function$');
  execute d;
end $do$;

-- o grupo da equipe de Marketing ganha a tela
update public.portal_grupos set permissoes = array_append(permissoes, 'marketing.calendario')
where id = 'marketing' and not ('marketing.calendario' = any(permissoes));
