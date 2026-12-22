-- =====================================================================
-- BotConversa e RD Station em todos os fluxos (22/12/2026)
-- Toda matrícula nova e toda mudança de situação (cancelamento, trancamento,
-- transferência, conclusão, reativação) marca o aluno em cora_canais_mudancas.
-- cora_canais_planejar() calcula, para cada etiqueta/tag do Mapeamento de integrações,
-- se o aluno é ganho ou perdido e põe na fila cora_canais_sync o que mudou.
-- O fluxo n8n "CANAIS · BotConversa e RD Station do CORA" aplica a fila.
-- Regras (as mesmas do plano de etiquetas e do fluxo CORA → RD):
--  * ganho  = Ativa, Concluída, ou Cancelada/Trancada por inadimplência (o aluno continua aluno);
--  * perdido = Cancelada/Trancada por outro motivo, sem nenhuma outra matrícula ganha com a mesma etiqueta;
--  * Transferida sozinha não muda nada (a matrícula nova decide).
--  * BotConversa: ganho põe EtiquetaGanhoBot e tira EtiquetaPerdidoBot; perdido faz o contrário
--    (o mesmo por turma com EtiquetaGanhoTurmaBot/EtiquetaPerdidoTurmaBot). Cria o contato se não existir.
--  * RD Station: ganho registra a conversão cora-<tag> com a TagGanhoRD (sem duplicar perfil);
--    perdido acrescenta a tag ex_<TagGanhoRD> (o RD não tira tag pela API).
--    Formação em TE: tags extras aluno_formacao_te_em_andamento / aluno_formacao_te_concluido.
--  * Só entram cursos com etiqueta/tag preenchida no Mapeamento. Preencher ou trocar a etiqueta
--    de um curso no Mapeamento põe todos os alunos desse curso na fila.
-- =====================================================================

create table if not exists public.cora_canais_sync (
  id bigserial primary key,
  canal text not null check (canal in ('bot', 'rd')),
  id_aluno text not null,
  grupo text not null,
  nivel text not null default 'curso' check (nivel in ('curso', 'turma', 'situacao')),
  estado text not null check (estado in ('ganho', 'perdido')),
  adicionar text[] not null default '{}',
  remover text[] not null default '{}',
  cursos text[] not null default '{}',
  turmas text[] not null default '{}',
  status text not null default 'pendente' check (status in ('pendente', 'processando', 'aplicado', 'erro', 'sem_contato', 'sem_email', 'ignorado')),
  detalhe text,
  tentativas integer not null default 0,
  pego_em timestamptz,
  aplicado_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (canal, id_aluno, grupo)
);
create index if not exists cora_canais_sync_fila_idx on public.cora_canais_sync (canal, status);
create index if not exists cora_canais_sync_aluno_idx on public.cora_canais_sync (id_aluno);
alter table public.cora_canais_sync enable row level security;
drop policy if exists cora_canais_sync_ler on public.cora_canais_sync;
create policy cora_canais_sync_ler on public.cora_canais_sync for select to authenticated using ((select portal_tem('educacional.novos')));

-- Cursos que o antigo fluxo CORA → RD levava e que não têm linha (ou tag) no Mapeamento de integrações:
-- a tag fica aqui para o controle de canais continuar cobrindo. O Mapeamento, quando preenchido, vale primeiro.
create table if not exists public.cora_canais_cursos_rd (
  id_curso text primary key,
  tag_rd text not null,
  observacao text default 'herdado do fluxo CORA → RD · Alunos das Pós e Formações'
);
alter table public.cora_canais_cursos_rd enable row level security;
insert into public.cora_canais_cursos_rd (id_curso, tag_rd) values
 ('PTCC', 'aluno_pos_tcc'),
 ('ETCC', 'aluno_pos_tcc'),
 ('ETCCCON', 'aluno_pos_tcc'),
 ('PCXT', 'aluno_pos_contextuais'),
 ('ECXT', 'aluno_pos_contextuais'),
 ('PNEURO', 'aluno_pos_neurociencias'),
 ('PPBE', 'aluno_pos_pbe'),
 ('PTBP', 'aluno_pos_processos'),
 ('PTRAUMA', 'aluno_pos_trauma'),
 ('FTEON', 'aluno_formacao_te'),
 ('FTEPRES', 'aluno_formacao_te'),
 ('FTCC', 'aluno_formacao_tcc'),
 ('EXT001', 'aluno_extensao_te'),
 ('EXT003', 'aluno_extensao_te'),
 ('EXT004', 'aluno_extensao_te'),
 ('EXT007', 'aluno_extensao_te'),
 ('EXT008', 'aluno_extensao_te'),
 ('EXT012', 'aluno_extensao_te'),
 ('EXT013', 'aluno_extensao_te'),
 ('EXT015', 'aluno_extensao_te'),
 ('EXT016', 'aluno_extensao_te'),
 ('EXT023', 'aluno_extensao_te'),
 ('EXT024', 'aluno_extensao_te'),
 ('EXT025', 'aluno_extensao_te'),
 ('EXT032', 'aluno_extensao_te'),
 ('EXT033', 'aluno_extensao_te'),
 ('EXT038', 'aluno_extensao_te'),
 ('EXT039', 'aluno_extensao_te'),
 ('EXT040', 'aluno_extensao_te'),
 ('EXT041', 'aluno_extensao_te'),
 ('EXT049', 'aluno_extensao_te'),
 ('EXT053', 'aluno_extensao_te'),
 ('EXT054', 'aluno_extensao_te'),
 ('EXT055', 'aluno_extensao_te'),
 ('EXT060', 'aluno_extensao_te'),
 ('EXT063', 'aluno_extensao_te'),
 ('EXT064', 'aluno_extensao_te'),
 ('EXT066', 'aluno_extensao_te'),
 ('EXT067', 'aluno_extensao_te'),
 ('EXT068', 'aluno_extensao_te'),
 ('EXT070', 'aluno_extensao_te'),
 ('EXT076', 'aluno_extensao_te'),
 ('EXT077', 'aluno_extensao_te'),
 ('EXT088', 'aluno_extensao_te'),
 ('EXT089', 'aluno_extensao_te'),
 ('EXT109', 'aluno_extensao_te'),
 ('EXT110', 'aluno_extensao_te'),
 ('EXT113', 'aluno_extensao_te'),
 ('EXT114', 'aluno_extensao_te'),
 ('EXT116', 'aluno_extensao_te'),
 ('EXT119', 'aluno_extensao_te'),
 ('EXT120', 'aluno_extensao_te'),
 ('EXT121', 'aluno_extensao_te'),
 ('EXT014', 'aluno_extensao_tcc'),
 ('EXT028', 'aluno_extensao_tcc'),
 ('EXT029', 'aluno_extensao_tcc'),
 ('EXT030', 'aluno_extensao_tcc'),
 ('EXT031', 'aluno_extensao_tcc'),
 ('EXT034', 'aluno_extensao_tcc'),
 ('EXT058', 'aluno_extensao_tcc'),
 ('EXT081', 'aluno_extensao_tcc'),
 ('EXT082', 'aluno_extensao_tcc'),
 ('EXT087', 'aluno_extensao_tcc'),
 ('EXT091', 'aluno_extensao_tcc'),
 ('EXT098', 'aluno_extensao_tcc'),
 ('EXT101', 'aluno_extensao_tcc'),
 ('EXT102', 'aluno_extensao_tcc'),
 ('EXT103', 'aluno_extensao_tcc'),
 ('EXT104', 'aluno_extensao_tcc'),
 ('EXT105', 'aluno_extensao_tcc'),
 ('EXT106', 'aluno_extensao_tcc'),
 ('EXT107', 'aluno_extensao_tcc'),
 ('EXT111', 'aluno_extensao_tcc'),
 ('EXT112', 'aluno_extensao_tcc'),
 ('EXT115', 'aluno_extensao_tcc'),
 ('EXT118', 'aluno_extensao_tcc'),
 ('EXT123', 'aluno_extensao_tcc')
on conflict (id_curso) do nothing;

create table if not exists public.cora_canais_mudancas (
  id_aluno text primary key,
  em timestamptz not null default now()
);
alter table public.cora_canais_mudancas enable row level security;

create or replace function public.cora_canais_marcar_mudanca()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new."IDAluno" is null then return new; end if;
  if tg_op = 'INSERT' or new."StatusMatricula" is distinct from old."StatusMatricula" or new."IDCurso" is distinct from old."IDCurso"
     or new."IDTurma" is distinct from old."IDTurma" or new."MotivoCancelamento" is distinct from old."MotivoCancelamento"
     or new."IDAluno" is distinct from old."IDAluno" then
    insert into cora_canais_mudancas (id_aluno) values (new."IDAluno") on conflict (id_aluno) do update set em = now();
  end if;
  return new;
end $$;
revoke execute on function public.cora_canais_marcar_mudanca() from public, anon, authenticated;
drop trigger if exists cora_canais_mudanca on public.matriculas;
create trigger cora_canais_mudanca after insert or update on public.matriculas for each row execute function public.cora_canais_marcar_mudanca();

-- Mudou a etiqueta/tag de um curso ou turma no Mapeamento: todos os alunos dele entram na fila.
create or replace function public.cora_canais_marcar_mapeamento()
returns trigger language plpgsql security definer set search_path = public as $$
declare k text; mudou boolean := false;
begin
  foreach k in array array['EtiquetaGanhoBot', 'EtiquetaPerdidoBot', 'EtiquetaGanhoTurmaBot', 'EtiquetaPerdidoTurmaBot', 'TagGanhoRD', 'IDCurso', 'IDTurma'] loop
    if coalesce(new.dados->>k, '') is distinct from coalesce(case when tg_op = 'UPDATE' then old.dados->>k end, '') then mudou := true; end if;
  end loop;
  if tg_op = 'UPDATE' and new.ativo is distinct from old.ativo then mudou := true; end if;
  if not mudou then return new; end if;
  if coalesce(new.dados->>'EtiquetaGanhoBot', '') = '' and coalesce(new.dados->>'TagGanhoRD', '') = '' and coalesce(new.dados->>'EtiquetaGanhoTurmaBot', '') = ''
     and (tg_op = 'INSERT' or (coalesce(old.dados->>'EtiquetaGanhoBot', '') = '' and coalesce(old.dados->>'TagGanhoRD', '') = '' and coalesce(old.dados->>'EtiquetaGanhoTurmaBot', '') = '')) then
    return new;
  end if;
  insert into cora_canais_mudancas (id_aluno)
  select distinct m."IDAluno" from matriculas m
  where m."IDAluno" is not null
    and (m."IDCurso" = any (array_remove(regexp_split_to_array(btrim(coalesce(new.dados->>'IDCurso', '')), '\s*[,;]\s*'), ''))
         or (coalesce(new.dados->>'IDTurma', '') <> '' and m."IDTurma" = new.dados->>'IDTurma'))
  on conflict (id_aluno) do update set em = now();
  return new;
end $$;
revoke execute on function public.cora_canais_marcar_mapeamento() from public, anon, authenticated;
drop trigger if exists cora_canais_mapeamento on public.cora_integracoes;
create trigger cora_canais_mapeamento after insert or update on public.cora_integracoes for each row execute function public.cora_canais_marcar_mapeamento();

-- Calcula o estado desejado dos alunos marcados e põe na fila o que mudou. Só para o n8n.
create or replace function public.cora_canais_planejar(p_limite integer default 2000)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_alunos text[]; v_novos integer := 0; v_mudados integer := 0;
begin
  select array_agg(id_aluno) into v_alunos from (select id_aluno from cora_canais_mudancas order by em limit p_limite) x;
  if v_alunos is null then return jsonb_build_object('alunos', 0); end if;

  create temp table _desejado on commit drop as
  with m as (
    select m."IDAluno" a, m."IDCurso" c, m."IDTurma" t, m."StatusMatricula" st,
           (coalesce(m."MotivoCancelamento", '') || ' ' || coalesce(m."Observacoes", '')) ilike '%inadimpl%' inad
    from matriculas m where m."IDAluno" = any (v_alunos)
  ),
  m2 as (
    select *, (st in ('Ativa', 'Concluída') or (st in ('Cancelada', 'Trancada') and inad)) ganho,
              (st in ('Cancelada', 'Trancada') and not inad) perdido
    from m
  ),
  mc as (   -- Mapeamento por curso (um curso pode estar em várias linhas)
    select c.idc, max(nullif(i.dados->>'EtiquetaGanhoBot', '')) bg, max(nullif(i.dados->>'EtiquetaPerdidoBot', '')) bp,
           coalesce(max(nullif(i.dados->>'TagGanhoRD', '')), max(x.tag_rd)) rt
    from cora_integracoes i
    cross join lateral unnest(array_remove(regexp_split_to_array(btrim(coalesce(i.dados->>'IDCurso', '')), '\s*[,;]\s*'), '')) c(idc)
    left join cora_canais_cursos_rd x on x.id_curso = c.idc
    where i.ativo group by c.idc
    union all   -- cursos fora do Mapeamento que o antigo fluxo CORA → RD levava
    select x.id_curso, null, null, x.tag_rd from cora_canais_cursos_rd x
    where not exists (select 1 from cora_integracoes i where i.ativo and x.id_curso = any (array_remove(regexp_split_to_array(btrim(coalesce(i.dados->>'IDCurso', '')), '\s*[,;]\s*'), '')))
  ),
  mt as (
    select i.dados->>'IDTurma' idt, max(nullif(i.dados->>'EtiquetaGanhoTurmaBot', '')) bg, max(nullif(i.dados->>'EtiquetaPerdidoTurmaBot', '')) bp
    from cora_integracoes i where i.ativo and coalesce(i.dados->>'IDTurma', '') <> '' group by 1
  ),
  linhas as (
    select 'bot' canal, m2.a, mc.bg grupo, 'curso' nivel, mc.bg g, mc.bp p, m2.c, m2.t, m2.ganho, m2.perdido from m2 join mc on mc.idc = m2.c where mc.bg is not null
    union all
    select 'bot', m2.a, mt.bg, 'turma', mt.bg, mt.bp, m2.c, m2.t, m2.ganho, m2.perdido from m2 join mt on mt.idt = m2.t where mt.bg is not null
    union all
    select 'rd', m2.a, mc.rt, 'curso', mc.rt, 'ex_' || mc.rt, m2.c, m2.t, m2.ganho, m2.perdido from m2 join mc on mc.idc = m2.c where mc.rt is not null
    union all   -- Formação em TE: situação da formação (só acrescenta)
    select 'rd', m2.a, case when m2.st = 'Ativa' then 'aluno_formacao_te_em_andamento' else 'aluno_formacao_te_concluido' end, 'situacao',
           case when m2.st = 'Ativa' then 'aluno_formacao_te_em_andamento' else 'aluno_formacao_te_concluido' end, null, m2.c, m2.t, true, false
    from m2 where m2.c in ('FTEON', 'FTEPRES') and m2.st in ('Ativa', 'Concluída')
  )
  select canal, a id_aluno, grupo, min(nivel) nivel,
         case when bool_or(ganho) then 'ganho' else 'perdido' end estado,
         case when bool_or(ganho) then array[max(g)] when max(p) is not null then array[max(p)] else '{}'::text[] end adicionar,
         case when canal = 'rd' then '{}'::text[] when bool_or(ganho) then array_remove(array[max(p)], null) else array[max(g)] end remover,
         array_agg(distinct c) filter (where c is not null) cursos, array_agg(distinct t) filter (where t is not null) turmas
  from linhas
  group by canal, a, grupo
  having bool_or(ganho) or bool_or(perdido);

  -- o que já está feito antes deste controle (plano de etiquetas aplicado / fluxo CORA → RD) não é refeito
  insert into cora_canais_sync (canal, id_aluno, grupo, nivel, estado, adicionar, remover, cursos, turmas, status, detalhe, aplicado_em)
  select d.canal, d.id_aluno, d.grupo, d.nivel, d.estado, d.adicionar, d.remover, coalesce(d.cursos, '{}'), coalesce(d.turmas, '{}'),
         case when ja.em is not null then 'aplicado' else 'pendente' end,
         case when ja.em is not null then ja.como end, ja.em
  from _desejado d
  left join lateral (
    select b.updated_at em, 'já aplicado pelo plano de etiquetas' como from bot_etiquetas_plano b
    where d.canal = 'bot' and d.estado = 'ganho' and b."IDAluno" = d.id_aluno and b.status like '%aplicado'
      and (',' || replace(coalesce(b.adicionar, ''), ' ', '') || ',') like '%,' || d.grupo || ',%'
    union all
    select r.enviado_em, 'já enviado pelo fluxo CORA → RD' from rd_sync_cora_alunos r
    where d.canal = 'rd' and d.estado = 'ganho' and r.id_aluno = d.id_aluno and r.tag_rd = d.grupo and r.resultado = 'enviado'
    limit 1
  ) ja on true
  where not exists (select 1 from cora_canais_sync s where s.canal = d.canal and s.id_aluno = d.id_aluno and s.grupo = d.grupo);
  get diagnostics v_novos = row_count;

  update cora_canais_sync s set estado = d.estado, adicionar = d.adicionar, remover = d.remover, nivel = d.nivel,
         cursos = coalesce(d.cursos, '{}'), turmas = coalesce(d.turmas, '{}'),
         status = 'pendente', detalhe = null, tentativas = 0, pego_em = null, atualizado_em = now()
  from _desejado d
  where s.canal = d.canal and s.id_aluno = d.id_aluno and s.grupo = d.grupo and s.estado <> d.estado;
  get diagnostics v_mudados = row_count;

  -- cursos/turmas da linha sempre atualizados (o Andamento usa)
  update cora_canais_sync s set cursos = coalesce(d.cursos, '{}'), turmas = coalesce(d.turmas, '{}')
  from _desejado d where s.canal = d.canal and s.id_aluno = d.id_aluno and s.grupo = d.grupo
    and (s.cursos is distinct from coalesce(d.cursos, '{}') or s.turmas is distinct from coalesce(d.turmas, '{}'));

  delete from cora_canais_mudancas where id_aluno = any (v_alunos);
  return jsonb_build_object('alunos', cardinality(v_alunos), 'novos', v_novos, 'mudaram', v_mudados);
end $$;
revoke execute on function public.cora_canais_planejar(integer) from public, anon, authenticated;

-- Pega um lote da fila (com os dados do aluno). Só para o n8n.
create or replace function public.cora_canais_pegar(p_canal text, p_limite integer default 40)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  -- RD sem e-mail não tem como ir: marca e segue
  if p_canal = 'rd' then
    update cora_canais_sync s set status = 'sem_email', detalhe = 'aluno sem e-mail no CORA', atualizado_em = now()
    from alunos a
    where s.canal = 'rd' and s.status = 'pendente' and a."IDAluno" = s.id_aluno
      and coalesce(substring(lower(a."Email") from '[^@\s,;]+@[^@\s,;]+\.[a-z]{2,}'), '') = '';
  end if;

  with lote as (
    select s.id from cora_canais_sync s
    where s.canal = p_canal and (s.status = 'pendente'
       or (s.status = 'erro' and s.tentativas < 3 and s.atualizado_em < now() - interval '30 minutes')
       or (s.status = 'processando' and s.pego_em < now() - interval '20 minutes'))
    order by s.atualizado_em limit p_limite for update skip locked
  ), up as (
    update cora_canais_sync s set status = 'processando', pego_em = now(), tentativas = s.tentativas + 1, atualizado_em = now()
    from lote where s.id = lote.id returning s.*
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', u.id, 'canal', u.canal, 'id_aluno', u.id_aluno, 'grupo', u.grupo, 'estado', u.estado, 'nivel', u.nivel,
    'adicionar', to_jsonb(u.adicionar), 'remover', to_jsonb(u.remover), 'curso', u.cursos[1], 'turma', u.turmas[1],
    'nome', btrim(coalesce(a."NomeCompleto", '')),
    'telefone', coalesce(bc.telefone, tel.t),
    'subscriber_id', bc.subscriber_id,
    'email', substring(lower(coalesce(a."Email", '')) from '[^@\s,;]+@[^@\s,;]+\.[a-z]{2,}'),
    'cidade', nullif(btrim(coalesce(a."Cidade", '')), ''),
    'uf', case when upper(btrim(coalesce(a."Estado", ''))) in ('AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO') then upper(btrim(a."Estado")) end,
    'nascimento', case when extract(year from a."DataNasc") between 1920 and 2015 then to_char(a."DataNasc", 'YYYY-MM-DD') end
  )), '[]'::jsonb) into v
  from up u
  left join alunos a on a."IDAluno" = u.id_aluno
  left join lateral (select coalesce(cora_tel_bot(a."DDD Telefone", a."Telefone"), cora_tel_bot(a."DDD Telefone 2", a."Telefone 2")) t) tel on true
  left join lateral (select b.subscriber_id, b.telefone from bot_contatos b
                     where tel.t is not null and b.chave = substr(tel.t, 3, 2) || right(tel.t, 8) limit 1) bc on true;
  return v;
end $$;
revoke execute on function public.cora_canais_pegar(text, integer) from public, anon, authenticated;

-- Grava o resultado do lote: [{id, status, detalhe, subscriber_id?, telefone?}]. Só para o n8n.
create or replace function public.cora_canais_gravar(p_res jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  update cora_canais_sync s set status = r.status, detalhe = left(r.detalhe, 500), atualizado_em = now(),
         aplicado_em = case when r.status = 'aplicado' then now() else s.aplicado_em end
  from jsonb_to_recordset(coalesce(p_res, '[]')) r(id bigint, status text, detalhe text)
  where s.id = r.id and r.status in ('aplicado', 'erro', 'sem_contato', 'sem_email', 'ignorado');
  get diagnostics n = row_count;
  -- guarda o contato do BotConversa encontrado/criado, para as próximas vezes
  insert into bot_contatos (subscriber_id, telefone, chave, origem, atualizado_em)
  select distinct on (substr(r.telefone, 3, 2) || right(r.telefone, 8)) r.subscriber_id, r.telefone, substr(r.telefone, 3, 2) || right(r.telefone, 8), 'cora_canais', now()
  from jsonb_to_recordset(coalesce(p_res, '[]')) r(subscriber_id text, telefone text)
  where coalesce(r.subscriber_id, '') <> '' and r.telefone ~ '^55\d{10,11}$'
    and not exists (select 1 from bot_contatos b where b.chave = substr(r.telefone, 3, 2) || right(r.telefone, 8))
  on conflict (subscriber_id) do nothing;
  return n;
end $$;
revoke execute on function public.cora_canais_gravar(jsonb) from public, anon, authenticated;

-- Carga inicial: alunos com matrícula nova ou movimentada desde o último plano de etiquetas (07/12/2026)
insert into public.cora_canais_mudancas (id_aluno)
select distinct "IDAluno" from public.matriculas
where "IDAluno" is not null and ("DataEntrada" >= date '2026-12-07'
   or greatest("DataCancelamento", "DataTrancamento", "DataTransferência") >= date '2026-12-07')
on conflict do nothing;
