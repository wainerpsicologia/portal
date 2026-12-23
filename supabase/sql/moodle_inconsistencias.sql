-- Moodle › Inconsistências (CORA × Moodle). Tabelas inc_*, moodle_acessos; funções inc_atualizar, inc_acessos_alvo/gravar (n8n 9Cu389eplyLuEDBG), inc_corrigir.
-- Inconsistências Cora × Moodle (Educacional › Moodle › Inconsistências)

create table if not exists inc_fora_moodle (
  id_curso text not null, id_turma text not null default '', motivo text,
  criado_por text, criado_em timestamptz default now(),
  primary key (id_curso, id_turma)
);
insert into inc_fora_moodle (id_curso, id_turma, motivo, criado_por) values
  ('WPLAY', '', 'Wainer Play acontece na Hotmart', 'Claude'),
  ('FRC', '', 'Formação em Raciocínio Clínico acontece na Hotmart', 'Claude'),
  ('FTCC', 'FTCCONHOT', 'Turma da Formação em TCC na Hotmart', 'Claude')
on conflict do nothing;

-- inscrições lidas no Moodle com prazo (plugin local_wainercohort_get_user_enrolments), pelo fluxo de prazos de acesso
create table if not exists moodle_acessos (
  usuario_id int not null, curso_id int not null, metodo text not null, instancia_id int not null,
  coorte_id int, metodo_ativo boolean, ativo boolean, inicio timestamptz, fim timestamptz, lido_em timestamptz default now(),
  primary key (usuario_id, instancia_id)
);
create index if not exists moodle_acessos_curso on moodle_acessos (curso_id);

create table if not exists inc_analisados (
  tipo text not null, chave text not null, motivo text, por text, em timestamptz default now(),
  primary key (tipo, chave)
);

create table if not exists inc_itens (
  id bigserial primary key,
  tipo text not null, chave text not null,
  id_aluno text, id_matricula text, nome text, email text, usuario_id int,
  id_curso text, id_turma text, curso_nome text,
  cursos int[], coortes int[], qtd int,
  status_cora text, fim_cora date, fim_moodle timestamptz,
  detalhe text, gerado_em timestamptz default now(),
  unique (tipo, chave)
);

alter table inc_fora_moodle enable row level security;
alter table moodle_acessos enable row level security;
alter table inc_analisados enable row level security;
alter table inc_itens enable row level security;
drop policy if exists inc_fora_ler on inc_fora_moodle;
create policy inc_fora_ler on inc_fora_moodle for select to authenticated using ((select portal_tem('educacional.moodle')));
drop policy if exists moodle_acessos_ler on moodle_acessos;
create policy moodle_acessos_ler on moodle_acessos for select to authenticated using ((select portal_tem('educacional.moodle')));
drop policy if exists inc_analisados_ler on inc_analisados;
create policy inc_analisados_ler on inc_analisados for select to authenticated using ((select portal_tem('educacional.moodle')));
drop policy if exists inc_itens_ler on inc_itens;
create policy inc_itens_ler on inc_itens for select to authenticated using ((select portal_tem('educacional.moodle')));
revoke all on inc_fora_moodle, moodle_acessos, inc_analisados, inc_itens from anon;

create index if not exists moodle_inscricoes_usuario on moodle_inscricoes (usuario_id);


create table if not exists inc_alvo (usuario_id int primary key, cursos int[] not null);
alter table inc_alvo enable row level security;
revoke all on inc_alvo from anon, authenticated;

create table if not exists inc_correcoes (
  id bigserial primary key, tipo text not null, chave text not null, acao text not null, resumo text,
  pedido_id bigint, por text, em timestamptz default now()
);
create index if not exists inc_correcoes_chave on inc_correcoes (tipo, chave);
alter table inc_correcoes enable row level security;
drop policy if exists inc_correcoes_ler on inc_correcoes;
create policy inc_correcoes_ler on inc_correcoes for select to authenticated using ((select portal_tem('educacional.moodle')));
revoke all on inc_correcoes from anon;

create or replace function inc_atualizar()
returns jsonb language plpgsql security definer set search_path = public as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date; v jsonb;
begin
  if session_user not in ('postgres', 'supabase_admin') and coalesce(auth.jwt()->>'role', '') <> 'service_role' and not portal_tem('educacional.moodle') then
    raise exception 'Sem permissão'; end if;

  drop table if exists _map, _esp, _au, _mat, _ins;
  -- cursos e coortes esperados por curso/turma do CORA (Mapeamento)
  create temp table _map on commit drop as
  select c curso, coalesce(nullif(i.dados->>'IDTurma', ''), '') turma,
         array(select distinct x::int from regexp_split_to_table(coalesce(i.dados->>'IDMoodle', ''), '[^0-9]+') x where x <> '') cursos,
         array(select distinct x::int from regexp_split_to_table(coalesce(i.dados->>'IDCoortesMoodle', ''), '[^0-9]+') x where x <> '') coortes
  from cora_integracoes i cross join lateral unnest(email_ids_curso(i.dados->>'IDCurso')) c where i.ativo;

  create temp table _esp on commit drop as
  select m.curso, m.turma,
         array(select distinct z from (select unnest(m2.cursos) z from _map m2 where m2.curso = m.curso and (m2.turma = '' or m2.turma = m.turma)
                union select cc.curso_id from _map m2 cross join unnest(m2.coortes) co join moodle_curso_coortes cc on cc.coorte_id = co and cc.ativo
                       where m2.curso = m.curso and (m2.turma = '' or m2.turma = m.turma)) q) cursos,
         array(select distinct co from _map m2 cross join unnest(m2.coortes) co where m2.curso = m.curso and (m2.turma = '' or m2.turma = m.turma)) coortes
  from (select distinct "IDCurso" curso, coalesce("IDTurma", '') turma from matriculas) m;

  -- aluno → usuário do Moodle
  create temp table _au on commit drop as
  select a."IDAluno"::text id_aluno, a."NomeCompleto" nome,
         lower(btrim(split_part(regexp_replace(coalesce(nullif(a."EmailMoodle", ''), a."Email", ''), '[;,\s]+', ' ', 'g'), ' ', 1))) email,
         coalesce(case when a."IDMoodleUsuario" ~ '^\d{1,9}$' then a."IDMoodleUsuario"::int end,
                  (select u.id from moodle_usuarios u where lower(u.email) in (lower(btrim(coalesce(a."EmailMoodle", ''))), lower(btrim(split_part(regexp_replace(coalesce(a."Email", ''), '[;,\s]+', ' ', 'g'), ' ', 1)))) limit 1)) usuario_id
  from alunos a;
  create index on _au (id_aluno); create index on _au (usuario_id);

  -- matrículas de produtos que usam o Moodle
  create temp table _mat on commit drop as
  select m."IDMatrícula" id_mat, m."IDAluno"::text id_aluno, m."IDCurso" curso, coalesce(m."IDTurma", '') turma, m."StatusMatricula" status, m."DataFimAcesso" fim,
         (m."StatusMatricula" = 'Ativa' and (m."DataFimAcesso" is null or m."DataFimAcesso" >= hoje)) valida,
         e.cursos, e.coortes, au.usuario_id, au.nome, au.email, cu."NomeCurso" curso_nome
  from matriculas m
  join _esp e on e.curso = m."IDCurso" and e.turma = coalesce(m."IDTurma", '')
  left join _au au on au.id_aluno = m."IDAluno"::text
  left join cursos cu on cu."IDCurso" = m."IDCurso"
  where not exists (select 1 from inc_fora_moodle f where f.id_curso = m."IDCurso" and (f.id_turma = '' or f.id_turma = coalesce(m."IDTurma", '')))
    and coalesce(m."IDTurma", '') !~* 'hot';

  create temp table _ins on commit drop as
  select i.usuario_id, i.curso_id, i.situacao, coalesce(i.papeis, '') papeis from moodle_inscricoes i where i.removido_em is null;
  create index on _ins (usuario_id, curso_id);

  -- quem o fluxo de prazos deve ler no Moodle (alunos com matrícula ativa em produto do Moodle)
  delete from inc_alvo where true;
  insert into inc_alvo (usuario_id, cursos)
  select usuario_id, array_agg(distinct c) from _mat cross join unnest(cursos) c where valida and usuario_id is not null group by 1;

  delete from inc_itens where true;

  -- 1) produto sem Moodle no Mapeamento (matrículas válidas sem curso nem coorte esperados)
  insert into inc_itens (tipo, chave, id_curso, id_turma, curso_nome, qtd, detalhe)
  select 'sem_mapeamento', curso || '|' || turma, curso, nullif(turma, ''), max(curso_nome), count(*),
         count(*) || ' matrícula(s) ativa(s) e o Mapeamento não diz em que curso ou coorte do Moodle elas entram.'
  from _mat where valida and cardinality(cursos) = 0 group by curso, turma;

  -- 2) matrícula válida sem acesso no Moodle
  insert into inc_itens (tipo, chave, id_aluno, id_matricula, nome, email, usuario_id, id_curso, id_turma, curso_nome, cursos, coortes, status_cora, fim_cora, detalhe)
  select 'sem_acesso', m.id_mat, m.id_aluno, m.id_mat, m.nome, m.email, m.usuario_id, m.curso, nullif(m.turma, ''), m.curso_nome, m.cursos, m.coortes, m.status, m.fim,
         case when m.usuario_id is null then 'Não tem usuário no Moodle com o e-mail ' || coalesce(nullif(m.email, ''), '(sem e-mail)') || '.'
              else 'Tem usuário no Moodle, mas não está inscrito em nenhum curso deste produto.' end
  from _mat m
  where m.valida and cardinality(m.cursos) > 0
    and (m.usuario_id is null or not exists (select 1 from _ins i where i.usuario_id = m.usuario_id and i.curso_id = any(m.cursos)));

  -- 3) prazo vencido no Moodle quando deveria estar liberado
  insert into inc_itens (tipo, chave, id_aluno, id_matricula, nome, email, usuario_id, id_curso, id_turma, curso_nome, cursos, coortes, status_cora, fim_cora, fim_moodle, detalhe)
  select 'vencido_indevido', m.id_mat, m.id_aluno, m.id_mat, m.nome, m.email, m.usuario_id, m.curso, nullif(m.turma, ''), m.curso_nome,
         array(select i.curso_id from _ins i where i.usuario_id = m.usuario_id and i.curso_id = any(m.cursos)), m.coortes, m.status, m.fim,
         (select max(a.fim) from moodle_acessos a where a.usuario_id = m.usuario_id and a.curso_id = any(m.cursos)),
         'No CORA o acesso vai ' || coalesce('até ' || to_char(m.fim, 'DD/MM/YYYY'), 'sem data de fim') || ', mas no Moodle a inscrição está suspensa ou vencida.'
  from _mat m
  where m.valida and m.usuario_id is not null and cardinality(m.cursos) > 0
    and exists (select 1 from _ins i where i.usuario_id = m.usuario_id and i.curso_id = any(m.cursos))
    and (not exists (select 1 from _ins i where i.usuario_id = m.usuario_id and i.curso_id = any(m.cursos) and i.situacao = 'ativa')
         or (exists (select 1 from moodle_acessos a where a.usuario_id = m.usuario_id and a.curso_id = any(m.cursos))
             and not exists (select 1 from moodle_acessos a where a.usuario_id = m.usuario_id and a.curso_id = any(m.cursos)
                             and a.ativo and coalesce(a.metodo_ativo, true) and (a.fim is null or a.fim > now()))));

  -- 4) acesso sem prazo no Moodle quando o CORA tem data de fim
  insert into inc_itens (tipo, chave, id_aluno, id_matricula, nome, email, usuario_id, id_curso, id_turma, curso_nome, cursos, coortes, status_cora, fim_cora, detalhe)
  select 'sem_prazo', m.id_mat, m.id_aluno, m.id_mat, m.nome, m.email, m.usuario_id, m.curso, nullif(m.turma, ''), m.curso_nome,
         array(select distinct a.curso_id from moodle_acessos a where a.usuario_id = m.usuario_id and a.curso_id = any(m.cursos) and a.ativo and a.fim is null), m.coortes, m.status, m.fim,
         'No CORA o acesso termina em ' || to_char(m.fim, 'DD/MM/YYYY') || ', mas no Moodle não tem data de fim (acesso infinito).'
  from _mat m
  where m.valida and m.fim is not null and m.usuario_id is not null
    and exists (select 1 from moodle_acessos a where a.usuario_id = m.usuario_id and a.curso_id = any(m.cursos) and a.ativo and coalesce(a.metodo_ativo, true) and a.fim is null);

  -- 5) acesso liberado no Moodle com a matrícula encerrada (cancelada, trancada, transferida ou prazo vencido no CORA)
  insert into inc_itens (tipo, chave, id_aluno, id_matricula, nome, email, usuario_id, id_curso, id_turma, curso_nome, cursos, coortes, status_cora, fim_cora, detalhe)
  select 'acesso_indevido', m.id_mat, m.id_aluno, m.id_mat, m.nome, m.email, m.usuario_id, m.curso, nullif(m.turma, ''), m.curso_nome,
         array(select i.curso_id from _ins i where i.usuario_id = m.usuario_id and i.curso_id = any(m.cursos) and i.situacao = 'ativa'
               and not exists (select 1 from _mat v where v.id_aluno = m.id_aluno and v.valida and i.curso_id = any(v.cursos))), m.coortes, m.status, m.fim,
         case when m.status in ('Cancelada', 'Trancada', 'Transferida') then 'Matrícula ' || lower(m.status) || ' no CORA, mas o acesso no Moodle continua liberado.'
              else 'O prazo de acesso no CORA terminou em ' || to_char(m.fim, 'DD/MM/YYYY') || ', mas o acesso no Moodle continua liberado.' end
  from _mat m
  where not m.valida and m.usuario_id is not null and cardinality(m.cursos) > 0
    and (m.status in ('Cancelada', 'Trancada', 'Transferida') or m.fim < hoje)
    and exists (select 1 from _ins i where i.usuario_id = m.usuario_id and i.curso_id = any(m.cursos) and i.situacao = 'ativa' and i.papeis ~* 'student'
                and not exists (select 1 from _mat v where v.id_aluno = m.id_aluno and v.valida and i.curso_id = any(v.cursos)))
  on conflict (tipo, chave) do nothing;

  -- 6) no Moodle sem matrícula no CORA (aluno ativo num curso de produto e nenhuma matrícula do produto)
  insert into inc_itens (tipo, chave, nome, email, usuario_id, id_aluno, cursos, qtd, detalhe)
  select 'sem_matricula', 'u' || i.usuario_id, u.nome, u.email, i.usuario_id, max(au.id_aluno), array_agg(distinct i.curso_id), count(distinct i.curso_id),
         case when max(au.id_aluno) is null then 'Está ativo no Moodle e não foi encontrado como aluno no CORA.'
              else 'É aluno no CORA, mas não tem matrícula de nenhum produto que dá acesso a estes cursos.' end
  from _ins i join moodle_usuarios u on u.id = i.usuario_id left join _au au on au.usuario_id = i.usuario_id
  where i.situacao = 'ativa' and i.papeis ~* 'student' and lower(coalesce(u.email, '')) !~ '@wainerpsicologia\.com\.br$'
    and exists (select 1 from _esp e where i.curso_id = any(e.cursos))
    and not exists (select 1 from _mat m where m.usuario_id = i.usuario_id and i.curso_id = any(m.cursos))
    and not exists (select 1 from matriculas mm join _au a2 on a2.id_aluno = mm."IDAluno"::text join _esp e2 on e2.curso = mm."IDCurso" and e2.turma = coalesce(mm."IDTurma", '')
                    where a2.usuario_id = i.usuario_id and i.curso_id = any(e2.cursos))
  group by i.usuario_id, u.nome, u.email;

  select jsonb_object_agg(tipo, n) into v from (select tipo, count(*) n from inc_itens group by 1) z;
  insert into moodle_sync(parte, ok, itens, erro, rodou_em) values ('inconsistencias', true, (select count(*) from inc_itens), null, now())
    on conflict (parte) do update set ok = true, itens = excluded.itens, erro = null, rodou_em = now();
  return coalesce(v, '{}');
end $$;
revoke execute on function inc_atualizar() from anon, public;
grant execute on function inc_atualizar() to authenticated;

-- n8n: quem ler no Moodle (prazos de acesso por aluno)
create or replace function inc_acessos_alvo()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', usuario_id, 'cursos', cursos) order by usuario_id), '[]') from inc_alvo
$$;

-- n8n: grava as inscrições lidas (com início e fim) e, no último lote, refaz as inconsistências
create or replace function inc_acessos_gravar(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare n int; r jsonb;
begin
  delete from moodle_acessos where usuario_id in (select x::int from jsonb_array_elements_text(coalesce(p->'usuarios', '[]')) x);
  insert into moodle_acessos (usuario_id, curso_id, metodo, instancia_id, coorte_id, metodo_ativo, ativo, inicio, fim, lido_em)
  select (x->>'usuario_id')::int, (x->>'curso_id')::int, x->>'metodo', (x->>'instancia_id')::int, nullif((x->>'coorte_id')::int, 0),
         (x->>'metodo_ativo')::boolean, (x->>'ativo')::boolean,
         case when coalesce((x->>'inicio')::bigint, 0) > 0 then to_timestamp((x->>'inicio')::bigint) end,
         case when coalesce((x->>'fim')::bigint, 0) > 0 then to_timestamp((x->>'fim')::bigint) end, now()
  from jsonb_array_elements(coalesce(p->'acessos', '[]')) x
  on conflict (usuario_id, instancia_id) do update set curso_id = excluded.curso_id, metodo = excluded.metodo, coorte_id = excluded.coorte_id,
    metodo_ativo = excluded.metodo_ativo, ativo = excluded.ativo, inicio = excluded.inicio, fim = excluded.fim, lido_em = now();
  get diagnostics n = row_count;
  if (p->>'ultimo')::boolean is true then
    delete from moodle_acessos where lido_em < now() - interval '3 days';
    insert into moodle_sync(parte, ok, itens, erro, rodou_em) values ('acessos', true, (select count(*) from moodle_acessos), null, now())
      on conflict (parte) do update set ok = true, itens = excluded.itens, erro = null, rodou_em = now();
    r := inc_atualizar();
  end if;
  return jsonb_build_object('gravados', n, 'inconsistencias', r);
end $$;
revoke execute on function inc_acessos_alvo(), inc_acessos_gravar(jsonb) from anon, authenticated, public;

-- tela: correções feitas pelo painel (viram pedidos ao Moodle pela fila moodle_pedidos)
create or replace function inc_corrigir(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a jsonb; v_por text := portal_meu_email(); v_ped bigint; v_peds bigint[] := '{}'; v_n int := 0;
        v_acao text; v_tipo text; v_chave text; v_us int; v_cursos int[]; v_fim date; v_resumo text; v_email text; co int;
        hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if not (select portal_tem('educacional.moodle_editar')) then raise exception 'Sem permissão para corrigir no Moodle.'; end if;
  for a in select * from jsonb_array_elements(case when jsonb_typeof(p->'lista') = 'array' then p->'lista' else jsonb_build_array(p) end) loop
    v_acao := a->>'acao'; v_tipo := coalesce(a->>'tipo', ''); v_chave := coalesce(a->>'chave', '');
    v_us := nullif(a->>'usuario_id', '')::int;
    v_cursos := coalesce((select array_agg(distinct x::int) from jsonb_array_elements_text(coalesce(a->'cursos', '[]')) x where x ~ '^\d+$'), '{}');
    v_ped := null; v_resumo := null;

    if v_acao in ('prazo', 'encerrar') then
      if v_us is null then raise exception 'Essa pessoa não tem usuário no Moodle.'; end if;
      if cardinality(v_cursos) = 0 then raise exception 'Nenhum curso do Moodle para ajustar.'; end if;
      v_fim := case when v_acao = 'encerrar' then hoje - 1 else nullif(a->>'fim', '')::date end;
      v_email := coalesce((select nome from moodle_usuarios where id = v_us), 'usuário ' || v_us);
      v_resumo := case when v_acao = 'encerrar' then 'Encerrar acesso de ' || v_email
                       when v_fim is null then 'Acesso sem data de fim para ' || v_email
                       else 'Acesso de ' || v_email || ' até ' || to_char(v_fim, 'DD/MM/YYYY') end;
      insert into moodle_pedidos(tipo, alvo_id, resumo, dados, status, criado_por)
      values ('estender_acesso', v_us, v_resumo,
              jsonb_build_object('usuario_id', v_us, 'cursos', to_jsonb(v_cursos), 'fim', v_fim, 'incluir_manual', coalesce((a->>'incluir_manual')::boolean, false),
                                 'inconsistencia', jsonb_build_object('tipo', v_tipo, 'chave', v_chave)), 'pendente', v_por)
      returning id into v_ped;

    elsif v_acao = 'coorte' then
      co := nullif(a->>'coorte_id', '')::int;
      if co is null then raise exception 'Escolha a coorte.'; end if;
      v_email := lower(btrim(coalesce(nullif(a->>'email', ''), (select email from moodle_usuarios where id = v_us))));
      if coalesce(v_email, '') = '' then raise exception 'Essa pessoa não tem e-mail para procurar no Moodle.'; end if;
      v_resumo := 'Incluir ' || v_email || ' na coorte ' || coalesce((select nome from moodle_coortes where id = co), co::text);
      insert into moodle_pedidos(tipo, alvo_id, resumo, dados, status, criado_por)
      values ('incluir_membros', co, v_resumo, jsonb_build_object('emails', jsonb_build_array(v_email), 'inconsistencia', jsonb_build_object('tipo', v_tipo, 'chave', v_chave)), 'pendente', v_por)
      returning id into v_ped;

    elsif v_acao = 'tirar_coorte' then
      if v_us is null then raise exception 'Essa pessoa não tem usuário no Moodle.'; end if;
      for co in select m.coorte_id from moodle_coorte_membros m where m.usuario_id = v_us
                 and m.coorte_id in (select (x)::int from jsonb_array_elements_text(coalesce(a->'coortes', '[]')) x) loop
        insert into moodle_pedidos(tipo, alvo_id, resumo, dados, status, criado_por)
        values ('remover_membros', co, 'Tirar ' || coalesce((select nome from moodle_usuarios where id = v_us), v_us::text) || ' da coorte ' || coalesce((select nome from moodle_coortes where id = co), co::text),
                jsonb_build_object('usuarios', jsonb_build_array(v_us), 'inconsistencia', jsonb_build_object('tipo', v_tipo, 'chave', v_chave)), 'pendente', v_por)
        returning id into v_ped;
        v_peds := v_peds || v_ped;
      end loop;
      if v_ped is null then raise exception 'A pessoa não está em nenhuma das coortes deste produto.'; end if;
      v_resumo := 'Tirar das coortes do produto';

    elsif v_acao = 'ligar_usuario' then
      if v_us is null or not exists (select 1 from moodle_usuarios where id = v_us) then raise exception 'Usuário do Moodle não encontrado no espelho.'; end if;
      if coalesce(a->>'id_aluno', '') = '' then raise exception 'Aluno não informado.'; end if;
      update alunos set "IDMoodleUsuario" = v_us::text where "IDAluno"::text = a->>'id_aluno';
      if not found then raise exception 'Aluno % não encontrado no CORA.', a->>'id_aluno'; end if;
      v_resumo := 'Aluno ' || (a->>'id_aluno') || ' ligado ao usuário ' || v_us || ' do Moodle';

    elsif v_acao = 'fora_moodle' then
      if coalesce(a->>'id_curso', '') = '' then raise exception 'Curso não informado.'; end if;
      insert into inc_fora_moodle (id_curso, id_turma, motivo, criado_por)
      values (a->>'id_curso', coalesce(a->>'id_turma', ''), coalesce(nullif(btrim(a->>'motivo'), ''), 'Não usa o Moodle'), v_por)
      on conflict (id_curso, id_turma) do update set motivo = excluded.motivo, criado_por = excluded.criado_por, criado_em = now();
      v_resumo := 'Produto marcado como fora do Moodle';

    elsif v_acao = 'volta_moodle' then
      delete from inc_fora_moodle where id_curso = a->>'id_curso' and id_turma = coalesce(a->>'id_turma', '');
      v_resumo := 'Produto voltou a ser conferido no Moodle';

    elsif v_acao = 'analisado' then
      if coalesce(btrim(a->>'motivo'), '') = '' then raise exception 'Escreva o motivo (fica registrado).'; end if;
      insert into inc_analisados (tipo, chave, motivo, por) values (v_tipo, v_chave, btrim(a->>'motivo'), v_por)
      on conflict (tipo, chave) do update set motivo = excluded.motivo, por = excluded.por, em = now();
      v_resumo := 'Marcado como analisado: ' || btrim(a->>'motivo');

    elsif v_acao = 'reabrir' then
      delete from inc_analisados where tipo = v_tipo and chave = v_chave;
      v_resumo := 'Voltou para a lista';

    else
      raise exception 'Ação desconhecida: %', v_acao;
    end if;

    if v_ped is not null and v_acao <> 'tirar_coorte' then v_peds := v_peds || v_ped; end if;
    insert into inc_correcoes (tipo, chave, acao, resumo, pedido_id, por) values (v_tipo, v_chave, v_acao, v_resumo, v_ped, v_por);
    v_n := v_n + 1;
  end loop;
  return jsonb_build_object('feitas', v_n, 'pedidos', to_jsonb(v_peds));
end $$;
revoke execute on function inc_corrigir(jsonb) from anon, public;
grant execute on function inc_corrigir(jsonb) to authenticated;

-- conferência de hora em hora
select cron.schedule('moodle-inconsistencias', '25 * * * *', 'select public.inc_atualizar()');

-- 23/12/2026: pessoas com acesso em outro e-mail. inc_itens.sugestoes (jsonb) preenchido no fim de inc_atualizar:
--   sem_acesso / vencido_indevido: usuários do Moodle (moodle_usuarios) com outro e-mail do cadastro do aluno, mesmo nome (sem acento) ou mesmo começo de e-mail; tem_acesso = inscrito ativo em algum curso do produto.
--   sem_matricula: alunos do CORA com o mesmo e-mail em outro campo, mesmo nome ou mesmo começo de e-mail; tem_matricula/matricula = matrícula do produto.
-- inc_corrigir › ligar_usuario grava também alunos."EmailMoodle". A versão em vigor está no banco (pg_get_functiondef).
alter table inc_itens add column if not exists sugestoes jsonb;
