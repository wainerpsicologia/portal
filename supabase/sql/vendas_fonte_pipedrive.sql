-- Vendas do Comercial vindas do Pipedrive (18/12/2026)
-- Cada mês tem uma fonte: 'planilha' (planilha "Vendas <mês> <ano>", tabela vendas) ou 'pipedrive' (tabela vendas_pipedrive).
-- A partir de jan/2027 a fonte padrão é o Pipedrive; dezembro/2026 vira por vendas_fonte_mes. A planilha segue sendo copiada
-- (tabela vendas) como backup até o fim de dezembro, e a conferência Pipedrive × planilha compara as duas.
-- Todos os painéis leem vendas_v / vendas_origem, que agora partem de vendas_base (a fonte escolhida para cada mês).
-- Transferências de turma (Acadêmico Wainer) ficam fora de vendas_base: não contam para meta nem comissão; aparecem só no aviso.

create table if not exists vendas_fonte_mes (
  mes text primary key check (mes ~ '^\d{4}-\d{2}$'),
  fonte text not null check (fonte in ('planilha', 'pipedrive')),
  por text, em timestamptz not null default now(), obs text);
alter table vendas_fonte_mes enable row level security;
drop policy if exists vfm_ler on vendas_fonte_mes;
create policy vfm_ler on vendas_fonte_mes for select to authenticated using ((select portal_ativo()));

create or replace function vendas_fonte(p_mes text) returns text language sql stable security definer set search_path = public as $$
  select coalesce((select fonte from vendas_fonte_mes where mes = p_mes), case when p_mes >= '2027-01' then 'pipedrive' else 'planilha' end);
$$;
grant execute on function vendas_fonte(text) to authenticated;

-- negócios ganhos que não são venda (teste etc.): ficam fora dos painéis
create table if not exists vendas_pd_ignorar (
  deal_id bigint primary key, motivo text not null, por text, em timestamptz not null default now());
alter table vendas_pd_ignorar enable row level security;
drop policy if exists vpi_ler on vendas_pd_ignorar;
create policy vpi_ler on vendas_pd_ignorar for select to authenticated using ((select portal_tem('comercial.vendas')));

-- produto (grupo e curso) pelo título do negócio, que é o campo confiável no Pipedrive
create or replace function vendas_pd_produto(p_titulo text) returns table(grupo text, curso text) language sql immutable set search_path = public as $$
  select case
      when t ilike 'instituto p%s%' or t ilike 'p%s em %' then 'Pós-Graduação'
      when t ilike '%forma%o em tcc%' then 'Formação em TCC'
      when t ilike '%forma%o em te%' then 'Formação em TE'
      when t ilike '%racioc%nio cl%nico%' then 'Raciocínio Clínico'
      when t ilike '%wainer play%' then 'Wainer Play'
      when t ilike '%jornada acad%' then 'Jornada Acadêmica'
      when t ilike '%ida e joan%' then 'Workshop Ida e Joan'
      else 'EAD' end,
    case
      when t ilike 'instituto p%s%' or t ilike 'p%s em %' then
        case when t ilike '%contextua%' then 'Pós em Contextuais' when t ilike '%processo%' then 'Pós em Processos'
             when t ilike '%neuroci%' then 'Pós em Neurociências' when t ilike '%trauma%' then 'Pós em Trauma'
             when t ilike '%tcc%' then 'Pós em TCC' else 'Pós-Graduação' end
      when t ilike '%forma%o em tcc%' then 'Formação em TCC'
      when t ilike '%forma%o em te%' then 'FTE'
      when t ilike '%racioc%nio cl%nico%' then 'Raciocínio Clínico'
      when t ilike '%wainer play%' then 'Wainer Play'
      when t ilike '%ida e joan%' then 'Workshop Ida e Joan'
      else t end
  from (select coalesce(trim(p_titulo), '') t) x;
$$;

-- vendas do Pipedrive no formato da planilha (todos os meses; sem transferências e sem os ignorados)
create or replace view vendas_pd_linhas with (security_invoker = true) as
select 'pd:' || p.deal_id as id, p.mes, p.data_venda as dia, pr.grupo, pr.curso,
  case when cons.id is not null then 'Consultora' else 'Site' end as canal,
  case when cons.id is not null then p.consultora end as consultora,
  p.pessoa as aluno, p.telefone, p.email, p.valor,
  null::numeric as matricula, p.parcelas::text as parcelas,
  case when coalesce(p.parcelas, 0) > 0 then round(p.valor / p.parcelas, 2) end as valor_parcela,
  p.forma, p.forma as canal_venda,
  coalesce(nullif(n.origem_final, ''), nullif(n.origem_lead, ''), p.origem) as origem,
  case when exists (select 1 from pd_negocios_origem a where a.person_id = p.person_id and a.status = 'won' and a.id <> p.deal_id
                      and a.won_time < p.won_time - interval '1 day') then 'Recompra' else 'Compra' end as compra,
  null::boolean as conferida_planilha,
  to_char(p.add_time at time zone 'America/Sao_Paulo', 'DD/MM/YYYY') as data_criacao,
  null::text as tempo_venda,
  round(extract(epoch from (p.won_time - p.add_time)) / 86400.0, 1) as tempo_venda_dias,
  null::text as obs,
  case when p.pipeline_id = 6 then 'Pipedrive · Vendas site' else 'Pipedrive · Funil comercial' end as aba,
  null::integer as linha, 'pipedrive'::text as fonte, null::text as planilha_id, p.atualizado_em,
  p.deal_id
from vendas_pipedrive p
  cross join lateral vendas_pd_produto(p.titulo) pr
  left join dist_consultoras cons on cons.pipedrive_user_id = p.owner_id
  left join pd_negocios_origem n on n.id = p.deal_id
where not p.transferencia
  and not exists (select 1 from vendas_pd_ignorar i where i.deal_id = p.deal_id);

-- a fonte escolhida para cada mês
create or replace view vendas_base with (security_invoker = true) as
select v.id, v.mes, v.dia, v.grupo, v.curso, v.canal, v.consultora, v.aluno, v.telefone, v.email, v.valor, v.matricula, v.parcelas,
  v.valor_parcela, v.forma, v.canal_venda, v.origem, v.compra, v.conferida_planilha, v.data_criacao, v.tempo_venda, v.tempo_venda_dias,
  v.obs, v.aba, v.linha, v.fonte, v.planilha_id, v.atualizado_em, null::bigint as deal_id
from vendas v where vendas_fonte(v.mes) = 'planilha'
union all
select l.id, l.mes, l.dia, l.grupo, l.curso, l.canal, l.consultora, l.aluno, l.telefone, l.email, l.valor, l.matricula, l.parcelas,
  l.valor_parcela, l.forma, l.canal_venda, l.origem, l.compra, l.conferida_planilha, l.data_criacao, l.tempo_venda, l.tempo_venda_dias,
  l.obs, l.aba, l.linha, l.fonte, l.planilha_id, l.atualizado_em, l.deal_id
from vendas_pd_linhas l where vendas_fonte(l.mes) = 'pipedrive';

-- painéis: vendas_v (com a conferência do supervisor) e vendas_origem partem da fonte do mês
drop view if exists vendas_v;
create view vendas_v with (security_invoker = true) as
select v.id, v.mes, v.dia, v.grupo, v.curso, v.canal, v.consultora, v.aluno, v.telefone, v.email, v.valor, v.matricula, v.parcelas,
  v.valor_parcela, v.forma, v.canal_venda, v.origem, v.compra, v.conferida_planilha, v.data_criacao, v.tempo_venda, v.tempo_venda_dias,
  v.obs, v.aba, v.linha, v.fonte, v.planilha_id, v.atualizado_em,
  coalesce(c.conferida, v.conferida_planilha, false) as conferida,
  c.conferida is not null as conferida_no_portal, c.por as conferida_por, c.em as conferida_em,
  v.deal_id
from vendas_base v left join vendas_conferencia c on c.venda_id = v.id;

-- origem de cada venda: as da planilha casam com o negócio pelo telefone/nome; as do Pipedrive já são o negócio
drop view if exists vendas_origem;
create view vendas_origem with (security_invoker = true) as
with b as (
  select v.id, v.mes, v.dia, v.grupo, v.curso, v.canal, v.consultora, v.aluno, v.telefone, v.email, v.valor, v.origem, null::bigint deal_id from vendas v
  union all
  select l.id, l.mes, l.dia, l.grupo, l.curso, l.canal, l.consultora, l.aluno, l.telefone, l.email, l.valor, l.origem, l.deal_id from vendas_pd_linhas l)
select v.id as venda_id, v.mes, v.dia, v.grupo, v.curso, v.canal, v.consultora, v.aluno, v.telefone, v.email, v.valor,
  v.origem as origem_planilha, n.id as deal_id, n.titulo as deal_titulo, n.pipeline_id, n.dono as deal_dono, n.casado_por,
  (n.add_time at time zone 'America/Sao_Paulo')::date as lead_entrou_em, (n.won_time at time zone 'America/Sao_Paulo')::date as deal_ganho_em,
  n.origem_lead, n.origem_final, n.origem_bot, n.suborigem_bot, n.utm_source, n.utm_medium, n.utm_campaign, n.utm_content, n.anuncio,
  coalesce(nullif(n.origem_familia, 'Sem origem'), case when coalesce(v.origem, '') <> '' then pd_origem_familia(v.origem, null, null) end, n.origem_familia, 'Sem origem') as origem_familia,
  case when n.id is not null then 'pipedrive' when coalesce(v.origem, '') <> '' then 'planilha' else 'sem origem' end as origem_fonte
from b v
left join lateral (
  select n1.*, m.casado_por from (
    select x.id, 'negócio'::text casado_por, 0 pri from pd_negocios_origem x where v.deal_id is not null and x.id = v.deal_id
    union all
    select x.id, 'telefone', 1 from pd_negocios_origem x
     where v.deal_id is null and x.status = 'won' and dist_fone_chave(v.telefone) is not null and dist_fone_chave(v.telefone) = any (x.fones)
       and (x.won_time at time zone 'America/Sao_Paulo')::date between v.dia - 15 and v.dia + 15
    union all
    select x.id, 'nome', 2 from pd_negocios_origem x
     where v.deal_id is null and x.status = 'won' and nome_chave(v.aluno) is not null and x.pessoa_chave = nome_chave(v.aluno)
       and (x.won_time at time zone 'America/Sao_Paulo')::date between v.dia - 15 and v.dia + 15) m
  join pd_negocios_origem n1 on n1.id = m.id
  order by m.pri, abs((n1.won_time at time zone 'America/Sao_Paulo')::date - v.dia), abs(coalesce(n1.valor, 0) - coalesce(v.valor, 0))
  limit 1) n on true;

revoke all on vendas_v, vendas_origem, vendas_base, vendas_pd_linhas from anon, public;
grant select on vendas_v, vendas_origem, vendas_base, vendas_pd_linhas to authenticated, service_role;

-- a consultora vê as próprias vendas do Pipedrive (como já vê as da planilha)
drop policy if exists vpd_ler on vendas_pipedrive;
create policy vpd_ler on vendas_pipedrive for select to authenticated using (
  (select portal_tem('comercial.vendas'))
  or ((select portal_tem('comercial.consultoras')) and lower(unaccent(coalesce(consultora, ''))) = (select vendas_minha_consultora())));

-- funções que liam a tabela vendas direto passam a ler a fonte do mês (vendas_base)
do $$ declare f text; d text; n text; begin
  foreach f in array array['vendas_conferir(text,boolean)', 'diretoria_indicadores()', 'mkt_indicadores_semanas(date)'] loop
    d := pg_get_functiondef(f::regprocedure);
    n := regexp_replace(d, '\mfrom vendas(\s+(where|group|v\M)|\))', 'from vendas_base\1', 'g');
    if n = d then raise exception '% sem trecho "from vendas"', f; end if;
    execute n;
  end loop;
end $$;

-- conferência Pipedrive × planilha: a planilha (backup) contra o Pipedrive, com a mesma regra de canal dos painéis
do $$ declare d text; n text; begin
  d := pg_get_functiondef('vendas_pd_conferencia(text)'::regprocedure);
  n := replace(d, 'from vendas_v v left join vendas_origem o on o.venda_id = v.id where v.mes = p_mes',
    'from (select v.*, coalesce(c.conferida, v.conferida_planilha, false) conferida from vendas v left join vendas_conferencia c on c.venda_id = v.id) v left join vendas_origem o on o.venda_id = v.id where v.mes = p_mes');
  n := replace(n, 'pd as (select * from vendas_pipedrive where mes = p_mes)',
    'pd as (select p.deal_id, p.titulo, p.pessoa, p.valor, case when p.transferencia then ''Transferência'' when exists (select 1 from dist_consultoras c where c.pipedrive_user_id = p.owner_id) then ''Consultora'' else ''Site'' end canal, p.consultora, p.owner_nome, p.data_venda, p.forma, p.parcelas, p.produto, p.transferencia, p.cortesia from vendas_pipedrive p where p.mes = p_mes and not exists (select 1 from vendas_pd_ignorar i where i.deal_id = p.deal_id))');
  if (length(n) - length(d)) < 300 then raise exception 'vendas_pd_conferencia: trechos não encontrados'; end if;
  execute n;
end $$;

-- 18/12/2026 (desempenho): com_painel_consultora e vendas_pd_conferencia juntam vendas_origem filtrando o mês
-- ("... on o.venda_id = v.id and o.mes = p_mes"); sem o filtro o banco casava a origem de todas as vendas de todos os meses
-- (Painel das consultoras levava ~20 s, Pipedrive × planilha ~18 s; agora ~1,5 s e ~0,5 s). Migração vendas_origem_filtro_mes_desempenho.

-- 18/12/2026 (14h): consultoras (comercial.consultoras) também leem vendas_conferencia; sem isso o Painel das consultoras
-- mostrava tudo como não conferido (zerado), já que as vendas do Pipedrive não têm a caixinha da planilha.
-- Migração vendas_conferencia_leitura_consultoras.

-- 18/12/2026 (14h15): aviso de venda nova para conferir. Trigger vendas_pd_aviso_conferir em vendas_pipedrive
-- (after insert or update of owner_id, mes): venda de consultora (meses com fonte Pipedrive, valor > 0, sem transferência,
-- não ignorada, ainda sem conferência) gera notificação "🧾 Venda nova para conferir #<deal>" para o grupo sup-comercial,
-- link vendas/#conferir, uma por negócio. Erros no aviso nunca travam a sincronização.
-- Migrações vendas_aviso_supervisora_conferir e vendas_aviso_supervisora_formato_valor.
