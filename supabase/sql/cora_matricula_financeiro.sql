-- Pós, especialização e formação: etapas manuais do financeiro (Cliente no Omie, Cadastro no Sophia).
-- cora_mat_fin_criar (pg_cron, 5 min) acha a matrícula nova, liga as etapas no Acompanhamento das solicitações e cria a tarefa
-- para a equipe do financeiro (Minha área + aviso + push). Concluir a tarefa marca as etapas; marcar as etapas conclui a tarefa.
create table if not exists public.cora_mat_financeiro (id_matricula text primary key, etapas text[] not null, criado_em timestamptz not null default now());
alter table public.cora_mat_financeiro enable row level security;
revoke all on public.cora_mat_financeiro from anon, authenticated;
alter table public.minha_tarefas add column if not exists mat_ref text;
create index if not exists minha_tarefas_mat_ref on public.minha_tarefas (mat_ref) where mat_ref is not null;

insert into public.cora_andamento_prazos (tipo, etapa, nome, ordem, horas, ativo, referencia, explicacao) values
  ('matricula', 'omie', 'Cliente no Omie', 9, 48, true, 'depois', 'Pós e formações: o financeiro cria o cliente no Omie (à mão)'),
  ('matricula', 'sophia', 'Cadastro no Sophia', 10, 48, true, 'depois', 'Pós e formações: o financeiro cadastra o aluno no Sophia (à mão)')
on conflict do nothing;

-- pelo portal ninguém liga nem troca a matrícula de uma tarefa
create or replace function public.minha_tarefas_mat_trg() returns trigger language plpgsql set search_path to 'public' as $f$
begin
  if session_user = 'authenticator' then new.mat_ref := case when tg_op = 'UPDATE' then old.mat_ref end; end if;
  return new;
end $f$;
create or replace trigger minha_tarefas_mat before insert or update on public.minha_tarefas for each row execute function public.minha_tarefas_mat_trg();

-- tarefa feita → etapas feitas; a dos colegas sai da lista
create or replace function public.cora_mat_fin_tarefa_trg() returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin
  if new.mat_ref is not null and new.status = 'Feita' and old.status is distinct from 'Feita' then
    delete from minha_tarefas where mat_ref = new.mat_ref and id <> new.id and status <> 'Feita';
    insert into cora_andamento_marcas (tipo, ref, etapa, por, obs)
    select 'matricula', f.id_matricula, e, coalesce((select nullif(u.nome, '') from portal_usuarios u where lower(u.email) = new.dono), new.dono), 'tarefa concluída em Minha área'
    from cora_mat_financeiro f cross join unnest(f.etapas) e where f.id_matricula = new.mat_ref
    on conflict (tipo, ref, etapa) do nothing;
  end if;
  return new;
end $f$;
create or replace trigger cora_mat_fin_tarefa after update of status on public.minha_tarefas for each row execute function public.cora_mat_fin_tarefa_trg();

-- todas as etapas marcadas na tela → tarefa concluída
create or replace function public.cora_mat_fin_marca_trg() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare f cora_mat_financeiro; v uuid;
begin
  if new.tipo <> 'matricula' or new.etapa not in ('omie', 'sophia') then return new; end if;
  select * into f from cora_mat_financeiro where id_matricula = new.ref;
  if f.id_matricula is null or exists (select 1 from unnest(f.etapas) e where not exists (select 1 from cora_andamento_marcas m where m.tipo = 'matricula' and m.ref = new.ref and m.etapa = e)) then return new; end if;
  if exists (select 1 from minha_tarefas where mat_ref = new.ref and status = 'Feita') then return new; end if;
  select id into v from minha_tarefas where mat_ref = new.ref and status <> 'Feita' order by (dono = portal_meu_email()) desc, criada_em limit 1;
  if v is not null then update minha_tarefas set status = 'Feita' where id = v; end if;
  return new;
end $f$;
create or replace trigger cora_mat_fin_marca after insert or update on public.cora_andamento_marcas for each row execute function public.cora_mat_fin_marca_trg();

create or replace function public.cora_mat_fin_criar() returns integer language plpgsql security definer set search_path to 'public' as $f$
declare r record; v_et text[]; v_desc text; v_dias integer; n integer := 0;
begin
  select ceil(max(horas) / 24.0)::integer into v_dias from cora_andamento_prazos where etapa in ('omie', 'sophia') and ativo;
  if v_dias is null then return 0; end if;
  for r in
    select m."IDMatrícula" idm, m."IDAluno" ida, m."DataEntrada" de, a."NomeCompleto" nome, a."CPF" cpf, a."Email" email, coalesce(c."NomeCurto", c."NomeCurso") curso,
           coalesce(nullif(t."NomeExibicao", ''), t."NomeTurma") turma, ct."FormaPagamentoVenda" forma, ct."ConsultorVenda" consultora, ct."OrigemContrato" via,
           substring(m."IDMatrícula" from '^MT9P(\d+)') deal,
           coalesce(ct."FormaPagamentoVenda" = 'Cortesia' or ct."OrigemContrato" ilike '%CURSOS CORTESIA%' or v.cortesia, false) cortesia
    from matriculas m
    join cursos c on c."IDCurso" = m."IDCurso" and c."CategoriaCurso" in ('Pós-Graduação', 'Especialização', 'Formação')
    join alunos a on a."IDAluno" = m."IDAluno"
    left join turmas t on t."IDTurma" = m."IDTurma"
    left join lateral (select * from contratos_financeiros x where x."IDMatrícula" = m."IDMatrícula" order by x.created_at desc limit 1) ct on true
    left join vendas_pipedrive v on v.deal_id = substring(m."IDMatrícula" from '^MT9P(\d{1,15})')::bigint
    where m."StatusMatricula" = 'Ativa' and m.created_at >= timestamptz '2026-12-30 00:00-03' and m."DataEntrada" >= date '2026-12-15'
      and m.created_at < now() - interval '3 minutes'                       -- dá tempo de o contrato ser criado
      and coalesce(m."MatriculaAnterior", '') = ''                          -- transferência tem a própria tarefa de Sophia
      and coalesce(m."IDTurma", '') !~ 'HOT$' and coalesce(ct."OrigemContrato", '') !~* '(hotmart|TESTE)'
      and not exists (select 1 from cora_mat_financeiro f where f.id_matricula = m."IDMatrícula")
    order by m.created_at
  loop
    v_et := case when r.cortesia then array['sophia'] else array['omie', 'sophia'] end;
    insert into cora_mat_financeiro (id_matricula, etapas) values (r.idm, v_et);
    delete from cora_andamento_concluidas where tipo = 'matricula' and ref = r.idm;   -- volta a ficar em aberto até o financeiro cadastrar
    v_desc := concat_ws(E'\n',
      case when r.cortesia then 'Cadastrar o aluno no Sophia (cortesia: não precisa de cliente no Omie).' else E'1. Criar o cliente no Omie\n2. Cadastrar o aluno no Sophia' end, '',
      'Aluno: ' || r.nome || coalesce(' (CPF ' || nullif(r.cpf, '') || ')', ''), 'E-mail: ' || nullif(r.email, ''),
      'Curso: ' || r.curso, 'Turma: ' || r.turma, 'Entrada: ' || to_char(r.de, 'DD/MM/YYYY'), 'Forma de pagamento: ' || nullif(r.forma, ''), 'Venda de: ' || nullif(r.consultora, ''),
      'Ficha do aluno: https://cora.wainerpsicologia.com.br/cora/#aluno/' || r.ida,
      'Negócio no Pipedrive: https://wainerpsicologiacognitiva.pipedrive.com/deal/' || r.deal, '',
      'Quando terminar, marque esta tarefa como feita (a dos colegas sai da lista e as etapas ficam feitas no Acompanhamento das solicitações).');
    insert into minha_tarefas (dono, titulo, descricao, prazo, prioridade, status, criada_por, mat_ref)
    select lower(u.email), left(case when r.cortesia then 'Cadastrar no Sophia: ' else 'Cadastrar no Omie e no Sophia: ' end || r.nome || ' · ' || r.curso, 200), v_desc,
           (now() at time zone 'America/Sao_Paulo')::date + v_dias, 'Alta', 'A fazer', 'sistemas@wainerpsicologia.com.br', r.idm
    from portal_usuarios u where u.setor = 'financeiro' and u.ativo and coalesce(u.grupo, '') <> 'bpo';
    n := n + 1;
  end loop;
  return n;
end $f$;
revoke execute on function public.cora_mat_fin_criar() from anon, authenticated, public;
revoke execute on function public.minha_tarefas_mat_trg() from anon, authenticated, public;
revoke execute on function public.cora_mat_fin_tarefa_trg() from anon, authenticated, public;
revoke execute on function public.cora_mat_fin_marca_trg() from anon, authenticated, public;

do $m$
declare d text; a text;
begin
  select pg_get_functiondef('public.cora_andamento(integer)'::regprocedure) into d;
  if position('cora_mat_financeiro' in d) = 0 then
    a := $a$         cora_and_passo('documentacao', case when$a$;
    if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'cora_andamento mudou (documentacao)'; end if;
    d := replace(d, a, $b$         cora_and_passo('omie', case when d.stm <> 'Cancelada' and 'omie' = any (fm.etapas) then 'pe' end, null, 'cadastro pelo financeiro', fm.criado_em, d.marcas),
         cora_and_passo('sophia', case when d.stm <> 'Cancelada' and 'sophia' = any (fm.etapas) then 'pe' end, null, 'cadastro pelo financeiro', fm.criado_em, d.marcas),
$b$ || a);
    a := E'\n    from mat_dados3 d\n';
    if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'cora_andamento mudou (mat_dados3)'; end if;
    execute replace(d, a, a || E'    left join cora_mat_financeiro fm on fm.id_matricula = d.idm\n');
  end if;
  -- concluir esta tarefa não manda aviso para a conta de sistemas
  select pg_get_functiondef('public.minha_tarefas_aviso_trg()'::regprocedure) into d;
  if position('mat_ref' in d) = 0 then
    a := $a$new.dono <> new.criada_por then
    insert into portal_notificacoes(para, de, titulo, texto, link)
    values (new.criada_por,$a$;
    if position(a in d) = 0 then raise exception 'minha_tarefas_aviso_trg mudou'; end if;
    execute replace(d, a, $b$new.dono <> new.criada_por and new.mat_ref is null then
    insert into portal_notificacoes(para, de, titulo, texto, link)
    values (new.criada_por,$b$);
  end if;
end $m$;
select cron.schedule('cora-mat-financeiro', '*/5 * * * *', $c$select public.cora_mat_fin_criar()$c$);
