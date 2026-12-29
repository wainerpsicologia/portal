-- Aviso "Aluno recebeu o acesso" para a consultora (29/12/2026)
-- Antes só saía quando a liberação passava por moodle_liberacoes com a pessoa do Pipedrive; quem era colocado na coorte à mão não gerava aviso.
-- Agora vale o acesso real no Moodle (espelho de coortes de hora em hora + acessos do dia), um aviso por venda.

-- o aluno (qualquer e-mail dele ou o ID do Moodle) está na coorte, ou tem acesso ativo a todos os cursos dela?
create or replace function cora_moodle_no_curso(p_coortes integer[], p_emails text[], p_usuario integer) returns boolean
language sql stable security definer set search_path = public as $$
  with u as (select id from moodle_usuarios where id = p_usuario or lower(email) = any (p_emails))
  select coalesce(cardinality(p_coortes), 0) > 0 and (
    exists (select 1 from moodle_coorte_membros m join u on u.id = m.usuario_id where m.coorte_id = any (p_coortes))
    or exists (select 1 from u where exists (select 1 from moodle_curso_coortes cc where cc.coorte_id = any (p_coortes) and cc.ativo)
         and not exists (select 1 from moodle_curso_coortes cc where cc.coorte_id = any (p_coortes) and cc.ativo
                           and not exists (select 1 from moodle_acessos a where a.usuario_id = u.id and a.curso_id = cc.curso_id and a.ativo and (a.fim is null or a.fim > now())))));
$$;
revoke execute on function cora_moodle_no_curso(integer[], text[], integer) from public, anon, authenticated;

create table if not exists com_acesso_avisos (
  deal_id bigint primary key,
  como text not null,               -- base (já tinha acesso antes da regra) | liberacao | moodle
  em timestamptz not null default now()
);
alter table com_acesso_avisos enable row level security;
revoke all on com_acesso_avisos from anon, authenticated;

-- situação do acesso de uma venda: todas as matrículas ativas dela (sem o curso cortesia) precisam estar liberadas
create or replace function com_acesso_da_venda(p_deal bigint) returns table (tem boolean, texto text)
language sql stable security definer set search_path = public as $$
  with m as (
    select x."IDMatrícula" idm, a."NomeCompleto" nome, coalesce(c."NomeCurto", c."NomeCurso", x."IDCurso") curso,
      cora_aluno_emails(a."Email", a."EmailMoodle", a."EmailsAlternativos") ems, case when a."IDMoodleUsuario" ~ '^\d{1,9}$' then a."IDMoodleUsuario"::integer end uid,
      (select array_agg(k::integer) from regexp_split_to_table(coalesce(cora_json_seguro(substring(coalesce(x."Observacoes", '') from 'INTEGRACAO_CORA\s*(\{.*\})'))->>'coortes', ''), '\s*[,;]\s*') k where k ~ '^\d+$') coortes
    from matriculas x join alunos a on a."IDAluno" = x."IDAluno" left join cursos c on c."IDCurso" = x."IDCurso"
    where (x."IDMatrícula" = 'MT9P' || p_deal or x."IDMatrícula" like 'MT9P' || p_deal || '\_\_%') and x."StatusMatricula" = 'Ativa' and x."IDCurso" <> 'EXT124'
  )
  select bool_and(cora_moodle_no_curso(m.coortes, m.ems, m.uid)
      or exists (select 1 from moodle_liberacoes l where l.cora_id_matricula = m.idm and l.status in ('Inserido', 'Já tinha acesso'))
      or exists (select 1 from cora_andamento_marcas k where k.tipo = 'matricula' and k.ref = m.idm and k.etapa = 'moodle')
      or coalesce((select v.ok from cora_andamento_verif v where v.ref = m.idm and v.etapa = 'moodle' and v.status = 'feito' order by v.feito_em desc limit 1), false)),
    max(m.nome) || ' · ' || string_agg(distinct m.curso, ', ')
  from m having count(*) > 0;
$$;
revoke execute on function com_acesso_da_venda(bigint) from public, anon, authenticated;

create or replace function com_acesso_avisar(p_deal bigint, p_como text) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_owner bigint; s record; n integer;
begin
  select owner_id into v_owner from dist_negocios where id = p_deal and status = 'won' and pipeline_id in (15, 16);
  if v_owner is null then return false; end if;
  select * into s from com_acesso_da_venda(p_deal);
  if s.tem is not true then return false; end if;
  insert into com_acesso_avisos (deal_id, como) values (p_deal, p_como) on conflict do nothing;
  get diagnostics n = row_count;
  if n = 0 then return false; end if;
  perform com_evento(v_owner, 'acesso', p_deal, 'Aluno recebeu o acesso ✅', s.texto, true);
  return true;
end $$;
revoke execute on function com_acesso_avisar(bigint, text) from public, anon, authenticated;

-- a cada 10 min: vendas ganhas nos últimos 90 dias que ainda não geraram aviso
create or replace function com_acessos_conferir() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0;
begin
  for r in select d.id from dist_negocios d where d.status = 'won' and d.pipeline_id in (15, 16) and d.won_time > now() - interval '90 days'
             and not exists (select 1 from com_acesso_avisos x where x.deal_id = d.id) loop
    begin
      if com_acesso_avisar(r.id, 'moodle') then n := n + 1; end if;
    exception when others then raise warning 'aviso de acesso da venda %: %', r.id, sqlerrm;
    end;
  end loop;
  return n;
end $$;
revoke execute on function com_acessos_conferir() from public, anon, authenticated;

-- liberação registrada: acha a venda pela matrícula (MT9P<negócio>); sem ela, pela pessoa do Pipedrive. Cortesia não avisa.
create or replace function com_acesso_mudou() returns trigger language plpgsql security definer set search_path = public as $$
declare v_deal bigint; n record;
begin
  begin
    if tg_op = 'UPDATE' and old.status is not distinct from new.status then return null; end if;
    if new.status not in ('Inserido', 'Já tinha acesso', 'Falhou') or new.origem = 'formulário' or coalesce(new.id_curso, '') = 'EXT124' then return null; end if;
    v_deal := substring(new.cora_id_matricula from '^MT9P(\d+)')::bigint;
    select id, owner_id into n from dist_negocios where status = 'won' and pipeline_id in (15, 16)
      and (id = v_deal or (v_deal is null and person_id = new.pipedrive_pessoa_id)) order by won_time desc nulls last limit 1;
    if n.owner_id is null then return null; end if;
    if new.status = 'Falhou' then
      perform com_evento(n.owner_id, 'acesso_falhou', n.id, 'Liberação de acesso falhou ⚠️', coalesce(new.nome_aluno, '') || coalesce(' · ' || new.projeto_titulo, '') || ' · avise o Educacional', true);
    else
      perform com_acesso_avisar(n.id, 'liberacao');
    end if;
  exception when others then raise warning 'com_acesso_mudou: %', sqlerrm;
  end;
  return null;
end $$;
revoke execute on function com_acesso_mudou() from public, anon, authenticated;

-- ponto de partida: quem já tem acesso hoje não gera aviso atrasado
insert into com_acesso_avisos (deal_id, como)
select d.id, 'base' from dist_negocios d cross join lateral com_acesso_da_venda(d.id) s
where d.status = 'won' and d.pipeline_id in (15, 16) and s.tem on conflict do nothing;
insert into com_acesso_avisos (deal_id, como) select distinct deal_id, 'liberacao' from com_eventos where tipo = 'acesso' and deal_id is not null on conflict do nothing;

select cron.schedule('com-acessos-conferir', '7-59/10 * * * *', 'select public.com_acessos_conferir()');

-- Acompanhamento das solicitações (e Painel das consultoras): mesma regra, com todos os e-mails do aluno e o acesso dado direto no curso
do $do$
declare f text := pg_get_functiondef('cora_andamento(integer)'::regprocedure); a text; b text;
begin
  if position('cora_moodle_no_curso' in f) > 0 then return; end if;
  a := '(not m.renov and m.coortes is not null and exists (
         select 1 from moodle_usuarios u join moodle_coorte_membros cm on cm.usuario_id = u.id
         where cm.coorte_id = any (m.coortes)
           and (lower(u.email) in (m.em, m.emm) or u.id = m.idmu_n))) na_coorte';
  b := '(not m.renov and cora_moodle_no_curso(m.coortes, m.ems, m.idmu_n)) na_coorte';
  if position(a in f) = 0 then raise exception 'trecho na_coorte não encontrado'; end if;
  f := replace(f, a, b);
  a := 'lower(btrim(coalesce(a."Email", ''''))) em,';
  if position(a in f) = 0 then raise exception 'trecho em não encontrado'; end if;
  f := overlay(f placing 'cora_aluno_emails(a."Email", a."EmailMoodle", a."EmailsAlternativos") ems, ' || a from position(a in f) for length(a));
  execute f;
end $do$;
