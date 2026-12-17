-- Relatórios: a equipe pesquisa na base e exporta listas (página relatorios/).
-- Cada "fonte" é uma visão no schema rel (fora da API) com colunas de nome amigável; rel_fontes diz quem pode usar cada uma (permissões do CORA Wainer).
-- rel_consultar monta a consulta com filtros validados (colunas conferidas na visão, operadores fixos, valores como literal).
-- rel_salvos: relatórios salvos (meus, do meu setor ou da empresa). rel_exportacoes: registro de cada exportação (quem, o quê, quantas linhas).

create schema if not exists rel;
revoke all on schema rel from public, anon, authenticated;

create table if not exists public.rel_fontes(
  id text primary key, nome text not null, descricao text, setor text not null, icone text,
  permissoes text[] not null, ordem_padrao text, ordem int not null default 0
);
alter table public.rel_fontes enable row level security;

create table if not exists public.rel_salvos(
  id uuid primary key default gen_random_uuid(),
  nome text not null, descricao text, fonte text not null references public.rel_fontes(id) on delete cascade,
  config jsonb not null default '{}'::jsonb,
  visibilidade text not null default 'eu' check (visibilidade in ('eu','setor','empresa')),
  setor text, dono text not null, criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now()
);
alter table public.rel_salvos enable row level security;

create table if not exists public.rel_exportacoes(
  id bigserial primary key, quem text not null, fonte text not null, config jsonb, linhas int, formato text, em timestamptz not null default now()
);
alter table public.rel_exportacoes enable row level security;
drop policy if exists rel_exp_ver on public.rel_exportacoes;
create policy rel_exp_ver on public.rel_exportacoes for select to authenticated using (portal_tem('config'));

-- ---------- fontes ----------
create or replace view rel.alunos_matriculas as
select m."IDMatrícula" as "Matrícula", a."NomeCompleto" as "Aluno", a."CPF" as "CPF", a."Email" as "E-mail",
  nullif(trim(coalesce(a."DDD Telefone",'') || ' ' || coalesce(a."Telefone",'')), '') as "Telefone",
  a."Cidade" as "Cidade", a."Estado" as "UF", c."CategoriaCurso" as "Categoria do curso", c."NomeCurso" as "Curso",
  t."NomeTurma" as "Turma", t."SituacaoTurma" as "Situação da turma", m."StatusMatricula" as "Status da matrícula",
  m."TipoAcesso" as "Tipo de acesso", m."DataEntrada" as "Data de entrada", m."DataFimAcesso" as "Fim do acesso",
  m."DataCancelamento" as "Data de cancelamento", m."DataTrancamento" as "Data de trancamento", m."MotivoCancelamento" as "Motivo do cancelamento",
  ic.score as "Score Wainer", ic.faixa as "Faixa do score", ic.nivel as "Nível da jornada", a."IDAluno" as "ID do aluno"
from public.matriculas m
left join public.alunos a on a."IDAluno" = m."IDAluno"
left join public.cursos c on c."IDCurso" = m."IDCurso"
left join public.turmas t on t."IDTurma" = m."IDTurma"
left join public.aluno_indicadores_cache ic on ic.id_aluno = m."IDAluno";

create or replace view rel.alunos as
select a."IDAluno" as "ID do aluno", a."NomeCompleto" as "Aluno", a."CPF" as "CPF", a."Email" as "E-mail",
  nullif(trim(coalesce(a."DDD Telefone",'') || ' ' || coalesce(a."Telefone",'')), '') as "Telefone",
  a."DataNasc" as "Nascimento", a."Sexo" as "Sexo", a."Cidade" as "Cidade", a."Estado" as "UF", a."País" as "País",
  (select count(*) from public.matriculas m where m."IDAluno" = a."IDAluno")::int as "Matrículas",
  (select count(*) from public.matriculas m where m."IDAluno" = a."IDAluno" and m."StatusMatricula" = 'Ativa')::int as "Matrículas ativas",
  (select string_agg(distinct c."NomeCurso", '; ') from public.matriculas m join public.cursos c on c."IDCurso" = m."IDCurso" where m."IDAluno" = a."IDAluno" and m."StatusMatricula" = 'Ativa') as "Cursos ativos",
  ic.score as "Score Wainer", ic.faixa as "Faixa do score", ic.nivel as "Nível da jornada",
  a."created_at"::date as "Cadastrado em"
from public.alunos a left join public.aluno_indicadores_cache ic on ic.id_aluno = a."IDAluno";

create or replace view rel.turmas as
select t."IDTurma" as "ID da turma", c."CategoriaCurso" as "Categoria do curso", c."NomeCurso" as "Curso", t."NomeTurma" as "Turma",
  t."SituacaoTurma" as "Situação", t."DataInicio" as "Início", t."DataFim" as "Fim", t."Polo" as "Polo", t."Professores" as "Professores",
  (select count(*) from public.matriculas m where m."IDTurma" = t."IDTurma" and m."StatusMatricula" = 'Ativa')::int as "Alunos ativos",
  (select count(*) from public.matriculas m where m."IDTurma" = t."IDTurma")::int as "Matrículas (todas)",
  (select round(avg(ic.score)) from public.matriculas m join public.aluno_indicadores_cache ic on ic.id_aluno = m."IDAluno" where m."IDTurma" = t."IDTurma" and m."StatusMatricula" = 'Ativa')::int as "Score médio"
from public.turmas t left join public.cursos c on c."IDCurso" = t."IDCurso";

create or replace view rel.engajamento as
select e."NomeAluno" as "Aluno", c."NomeCurso" as "Curso", t."NomeTurma" as "Turma", e."PercentualConclusao" as "% de conclusão",
  e."AtividadesConcluidas" as "Atividades concluídas", e."AtividadesTotal" as "Atividades no total", e."UltimoAcesso" as "Último acesso",
  e."DiasSemAcesso" as "Dias sem acesso", e."StatusEngajamento" as "Status do engajamento", e."MediaTurma" as "Média da turma",
  a."Email" as "E-mail", nullif(trim(coalesce(a."DDD Telefone",'') || ' ' || coalesce(a."Telefone",'')), '') as "Telefone",
  e."DataSync" as "Atualizado em", e."IDMatrícula" as "Matrícula"
from public.engajamento_moodle e
left join public.alunos a on a."IDAluno" = e."IDAluno"
left join public.cursos c on c."IDCurso" = e."IDCurso"
left join public.turmas t on t."IDTurma" = e."IDTurma";

create or replace view rel.documentacao as
select d."NomeAluno" as "Aluno", c."NomeCurso" as "Curso", t."NomeTurma" as "Turma", d."StatusDoc" as "Status do documento",
  d."Tentativa" as "Tentativa", d."DataEnvio" as "Enviado em", d."DataAvaliacao" as "Avaliado em", d."Comentario" as "Comentário",
  a."Email" as "E-mail", d."IDMatrícula" as "Matrícula"
from public.documentacao_moodle d
left join public.alunos a on a."IDAluno" = d."IDAluno"
left join public.cursos c on c."IDCurso" = d."IDCurso"
left join public.turmas t on t."IDTurma" = d."IDTurma";

create or replace view rel.movimentacoes as
select mv."NomeCompleto" as "Aluno", c."NomeCurso" as "Curso", t."NomeTurma" as "Turma", mv."TipoMovimentacao" as "Tipo",
  mv."DataSolicitacao" as "Solicitada em", mv."StatusSolicitacao" as "Status", mv."Motivo" as "Motivo", mv."Detalhamento" as "Detalhamento",
  mv."Responsavel" as "Responsável", mv."ContatoRealizado" as "Contato realizado", mv."Matricula" as "Matrícula"
from public.movimentacoes mv
left join public.cursos c on c."IDCurso" = mv."ID Curso"
left join public.turmas t on t."IDTurma" = mv."IDTurma";

create or replace view rel.titulos as
select a."NomeCompleto" as "Aluno", a."CPF" as "CPF", a."Email" as "E-mail", c."NomeCurso" as "Curso", t."NomeTurma" as "Turma",
  ti."Descricao" as "Descrição", ti."NumeroParcela"::int as "Parcela", ti."TotalParcelas"::int as "De",
  ti."DataVencimento" as "Vencimento", ti."ValorPrevisto" as "Valor previsto", ti."ValorRecebido" as "Valor recebido",
  ti."DataRecebimento" as "Recebido em",
  case when ti."SituacaoOriginal" = 'A receber' and ti."DataVencimento" < current_date then 'Vencido' else ti."SituacaoOriginal" end as "Situação",
  ti."FormaPagamento" as "Forma de pagamento", ti."GatewayCobranca" as "Gateway", ti."ClassificacaoTitulo" as "Classificação",
  ti."IDTitulo" as "ID do título", ti."IDMatrícula" as "Matrícula"
from public.titulos_financeiros ti
left join public.alunos a on a."IDAluno" = ti."IDAluno"
left join public.matriculas m on m."IDMatrícula" = ti."IDMatrícula"
left join public.cursos c on c."IDCurso" = m."IDCurso"
left join public.turmas t on t."IDTurma" = m."IDTurma";

create or replace view rel.contratos as
select a."NomeCompleto" as "Aluno", a."CPF" as "CPF", c."NomeCurso" as "Curso", t."NomeTurma" as "Turma",
  k."DataContrato" as "Data do contrato", k."ValorContratado" as "Valor contratado", k."QuantidadeParcelas"::int as "Parcelas",
  k."ValorRecebido" as "Recebido", k."ValorEmAberto" as "Em aberto", k."ValorVencido" as "Vencido",
  k."StatusContrato" as "Status do contrato", k."SituacaoFinanceira" as "Situação financeira", k."PossuiRenegociacao" as "Renegociado",
  k."ConsultorVenda" as "Consultora", k."CanalVenda" as "Canal da venda", k."FormaPagamentoVenda" as "Forma de pagamento",
  k."IDContrato" as "ID do contrato", k."IDMatrícula" as "Matrícula"
from public.contratos_financeiros k
left join public.alunos a on a."IDAluno" = k."IDAluno"
left join public.cursos c on c."IDCurso" = k."IDCurso"
left join public.turmas t on t."IDTurma" = k."IDTurma";

create or replace view rel.vendas as
select v.dia as "Data", v.mes as "Mês", v.grupo as "Grupo", v.curso as "Curso", v.canal as "Canal", v.consultora as "Consultora",
  v.aluno as "Aluno", v.telefone as "Telefone", v.email as "E-mail", v.valor as "Valor", v.matricula as "Matrícula (taxa)",
  v.parcelas as "Parcelas", v.forma as "Forma de pagamento", v.origem as "Origem", v.tempo_venda_dias as "Dias até a venda"
from public.vendas v;

create or replace view rel.leads as
select l.entrada as "Entrada", l.nome as "Nome", l.telefone as "Telefone", l.produto as "Produto", l.subproduto as "Subproduto",
  l.origem as "Origem", l.suborigem as "Suborigem", l.consultora as "Consultora", l.situacao as "Situação", l.bot as "Bot"
from public.dist_entradas l;

create or replace view rel.clinica_pacientes as
select p.nome as "Paciente", p.telefone as "Telefone", p.whatsapp as "WhatsApp", p.email as "E-mail", p.nascimento as "Nascimento",
  p.cidade as "Cidade", p.uf as "UF", p.status as "Status", pr.nome as "Psicólogo de referência", p.cobranca as "Cobrança",
  p.valor_sessao as "Valor da sessão", p.cadastro as "Cadastrado em",
  (select max(s.data) from public.clin_sessoes s where s.paciente_id = p.id and s.status = 'Realizado') as "Última sessão",
  (select min(s.data) from public.clin_sessoes s where s.paciente_id = p.id and s.data >= current_date and s.status in ('Agendado','Confirmado')) as "Próxima sessão"
from public.clin_pacientes p left join public.clin_profissionais pr on pr.id = p.profissional_ref;

create or replace view rel.clinica_sessoes as
select s.data as "Data", to_char(s.inicio, 'HH24:MI') as "Início", p.nome as "Paciente", pr.nome as "Psicólogo", sv.nome as "Serviço",
  s.modalidade as "Modalidade", s.status as "Status", s.confirmacao as "Confirmação", s.valor_cobrado as "Valor cobrado",
  s.status_financeiro as "Status financeiro", s.nf_status as "Nota fiscal", s.competencia as "Competência"
from public.clin_sessoes s
left join public.clin_pacientes p on p.id = s.paciente_id
left join public.clin_profissionais pr on pr.id = s.profissional_id
left join public.clin_servicos sv on sv.id = s.servico_id;

insert into public.rel_fontes(id, nome, descricao, setor, icone, permissoes, ordem_padrao, ordem) values
('alunos_matriculas', 'Alunos e matrículas', 'Uma linha por matrícula: aluno, contato, curso, turma, status, datas e score.', 'educacional', 'educacional', array['educacional.alunos','educacional.secretaria','educacional.acompanhamento','educacional.academico','financeiro.titulos','diretoria.academico'], 'Aluno', 1),
('alunos', 'Alunos (cadastro)', 'Uma linha por aluno: contato, nascimento, cidade, quantas matrículas tem e o score.', 'educacional', 'user', array['educacional.alunos','educacional.secretaria','educacional.acompanhamento','educacional.academico','financeiro.titulos','diretoria.academico'], 'Aluno', 2),
('turmas', 'Turmas', 'Cada turma com curso, situação, datas, alunos ativos e score médio.', 'educacional', 'grid', array['educacional','diretoria.academico','financeiro.titulos'], 'Curso', 3),
('engajamento', 'Engajamento no Moodle', 'Progresso de cada aluno no Moodle: % de conclusão, último acesso e dias sem acesso.', 'educacional', 'activity', array['educacional.acompanhamento','educacional.secretaria','diretoria.academico'], 'Aluno', 4),
('documentacao', 'Documentação (Moodle)', 'Documentos enviados pelos alunos no Moodle e a situação da avaliação.', 'educacional', 'note', array['educacional.acompanhamento','educacional.secretaria'], 'Aluno', 5),
('movimentacoes', 'Movimentações', 'Cancelamentos, trancamentos, transferências e retenções.', 'educacional', 'stairs', array['educacional.alunos','educacional.secretaria','financeiro.titulos','diretoria.academico'], 'Solicitada em', 6),
('titulos', 'Parcelas dos alunos', 'Uma linha por parcela: vencimento, valor, recebimento e situação.', 'financeiro', 'coins', array['financeiro.titulos','financeiro.receber','educacional.secretaria'], 'Vencimento', 7),
('contratos', 'Contratos dos alunos', 'Valor contratado, recebido, em aberto e vencido de cada contrato.', 'financeiro', 'wallet', array['financeiro.titulos','financeiro.receber','educacional.secretaria'], 'Aluno', 8),
('vendas', 'Vendas', 'Vendas das consultoras: curso, canal, valor, forma de pagamento e origem.', 'comercial', 'comercial', array['comercial.vendas','diretoria.vendas'], 'Data', 9),
('leads', 'Leads recebidos', 'Leads que entraram pelos bots: produto, origem, consultora e situação.', 'comercial', 'target', array['comercial.leads'], 'Entrada', 10),
('clinica_pacientes', 'Pacientes da clínica', 'Pacientes com contato, status, psicólogo de referência, última e próxima sessão.', 'clinica', 'heart', array['clinica.pacientes','clinica.cadastros'], 'Paciente', 11),
('clinica_sessoes', 'Sessões da clínica', 'Atendimentos com paciente, psicólogo, serviço, status e valores.', 'clinica', 'cal', array['clinica.agenda','clinica.financeiro'], 'Data', 12)
on conflict (id) do update set nome = excluded.nome, descricao = excluded.descricao, setor = excluded.setor, icone = excluded.icone, permissoes = excluded.permissoes, ordem_padrao = excluded.ordem_padrao, ordem = excluded.ordem;

-- ---------- acesso ----------
create or replace function public.rel_pode(p_fonte text) returns boolean
language sql stable security definer set search_path = public as $$
  select portal_ativo() and exists (select 1 from rel_fontes f, unnest(f.permissoes) p where f.id = p_fonte and portal_tem(p));
$$;

create or replace function public.rel_colunas(p_fonte text) returns table(nome text, tipo text)
language sql stable security definer set search_path = public as $$
  select c.column_name::text, case when c.data_type in ('integer','bigint','numeric','double precision','real','smallint') then 'numero'
    when c.data_type in ('date','timestamp with time zone','timestamp without time zone') then 'data' when c.data_type = 'boolean' then 'sim_nao' else 'texto' end
  from information_schema.columns c where c.table_schema = 'rel' and c.table_name = p_fonte order by c.ordinal_position;
$$;

create or replace function public.rel_catalogo() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not portal_ativo() then raise exception 'Sem acesso.'; end if;
  return jsonb_build_object(
    'fontes', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'nome', f.nome, 'descricao', f.descricao, 'setor', f.setor, 'icone', f.icone, 'ordem_padrao', f.ordem_padrao,
        'colunas', (select jsonb_agg(jsonb_build_object('nome', c.nome, 'tipo', c.tipo)) from rel_colunas(f.id) c)) order by f.ordem)
      from rel_fontes f where rel_pode(f.id)), '[]'),
    'salvos', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'nome', s.nome, 'descricao', s.descricao, 'fonte', s.fonte, 'config', s.config, 'visibilidade', s.visibilidade,
        'setor', s.setor, 'dono', s.dono, 'dono_nome', (select u.nome from portal_usuarios u where lower(u.email) = s.dono), 'meu', s.dono = portal_meu_email(), 'atualizado_em', s.atualizado_em) order by s.nome)
      from rel_salvos s where rel_pode(s.fonte) and (s.dono = portal_meu_email() or s.visibilidade = 'empresa'
        or (s.visibilidade = 'setor' and s.setor = (select u.setor from portal_usuarios u where lower(u.email) = portal_meu_email())))), '[]'),
    'meu_setor', (select u.setor from portal_usuarios u where lower(u.email) = portal_meu_email()));
end $$;

-- monta o WHERE a partir dos filtros (cada um: {col, op, val, val2, vals[]}) e da busca livre
create or replace function public.rel_where(p_fonte text, p_filtros jsonb, p_busca text) returns text
language plpgsql stable security definer set search_path = public as $$
declare f jsonb; col text; tipo text; op text; v text; v2 text; w text[] := array['true']; cond text; cast_ text;
begin
  for f in select * from jsonb_array_elements(case when jsonb_typeof(p_filtros) = 'array' then p_filtros else '[]'::jsonb end) loop
    col := f->>'col'; op := f->>'op'; v := nullif(f->>'val',''); v2 := nullif(f->>'val2','');
    select c.tipo into tipo from rel_colunas(p_fonte) c where c.nome = col;
    if tipo is null then raise exception 'Coluna desconhecida: %', col; end if;
    cast_ := case tipo when 'numero' then 'numeric' when 'data' then 'date' else 'text' end;
    if op in ('maior','menor','entre','igual','diferente') and tipo in ('numero','data') and v is not null then
      if tipo = 'numero' then v := replace(replace(v, '.', ''), ',', '.'); if v2 is not null then v2 := replace(replace(v2, '.', ''), ',', '.'); end if; end if;
    end if;
    cond := case op
      when 'contem' then format('unaccent(%I::text) ilike unaccent(%L)', col, '%' || v || '%')
      when 'nao_contem' then format('coalesce(unaccent(%I::text),'''') not ilike unaccent(%L)', col, '%' || v || '%')
      when 'comeca' then format('unaccent(%I::text) ilike unaccent(%L)', col, v || '%')
      when 'igual' then case when tipo = 'texto' then format('lower(unaccent(%I)) = lower(unaccent(%L))', col, v) else format('%I = %L::%s', col, v, cast_) end
      when 'diferente' then case when tipo = 'texto' then format('coalesce(lower(unaccent(%I)),'''') <> lower(unaccent(%L))', col, v) else format('%I is distinct from %L::%s', col, v, cast_) end
      when 'em' then format('%I::text = any(%L::text[])', col, (select array_agg(x) from jsonb_array_elements_text((case when jsonb_typeof(f->'vals') = 'array' then f->'vals' else '[]'::jsonb end)) x))
      when 'fora' then format('coalesce(%I::text,'''') <> all(%L::text[])', col, (select array_agg(x) from jsonb_array_elements_text((case when jsonb_typeof(f->'vals') = 'array' then f->'vals' else '[]'::jsonb end)) x))
      when 'maior' then format('%I >= %L::%s', col, v, cast_)
      when 'menor' then format('%I <= %L::%s', col, v, cast_)
      when 'entre' then format('%I between %L::%s and %L::%s', col, v, cast_, v2, cast_)
      when 'vazio' then format('(%I is null or %I::text = '''')', col, col)
      when 'preenchido' then format('(%I is not null and %I::text <> '''')', col, col)
      when 'ultimos_dias' then format('%I >= current_date - %L::int', col, coalesce(v,'30'))
      when 'proximos_dias' then format('%I between current_date and current_date + %L::int', col, coalesce(v,'30'))
      when 'este_mes' then format('date_trunc(''month'', %I) = date_trunc(''month'', current_date)', col)
      when 'mes_passado' then format('date_trunc(''month'', %I) = date_trunc(''month'', current_date - interval ''1 month'')', col)
      when 'sim' then format('%I is true', col) when 'nao' then format('%I is not true', col)
      else null end;
    if op in ('contem','nao_contem','comeca','igual','diferente','maior','menor') and v is null then continue; end if;
    if op in ('em','fora') and jsonb_array_length((case when jsonb_typeof(f->'vals') = 'array' then f->'vals' else '[]'::jsonb end)) = 0 then continue; end if;
    if cond is null then raise exception 'Filtro incompleto em "%".', col; end if;
    if op = 'entre' and (v is null or v2 is null) then raise exception 'Preencha os dois valores de "%".', col; end if;
    w := w || cond;
  end loop;
  if coalesce(trim(p_busca),'') <> '' then w := w || format('unaccent(v::text) ilike unaccent(%L)', '%' || trim(p_busca) || '%'); end if;
  return array_to_string(w, ' and ');
end $$;

-- consulta: devolve colunas, linhas (como listas, na ordem das colunas) e o total
create or replace function public.rel_consultar(p_fonte text, p_config jsonb, p_limite int default 200, p_exportar text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare cols text[]; todas text[]; w text; ordem text; total int; linhas jsonb; lim int := least(greatest(coalesce(p_limite, 200), 1), 50000); oc text; od boolean;
begin
  if not rel_pode(p_fonte) then raise exception 'Você não tem acesso a esta fonte de dados.'; end if;
  select array_agg(c.nome) into todas from rel_colunas(p_fonte) c;
  select array_agg(x) into cols from jsonb_array_elements_text(case when jsonb_typeof(p_config->'colunas') = 'array' then p_config->'colunas' else '[]'::jsonb end) x where x = any(todas);
  if cols is null then cols := todas; end if;
  w := rel_where(p_fonte, p_config->'filtros', p_config->>'busca');
  oc := case when jsonb_typeof(p_config->'ordem') = 'object' then p_config->'ordem'->>'col' end; od := coalesce(case when jsonb_typeof(p_config->'ordem') = 'object' then (p_config->'ordem'->>'desc')::boolean end, false);
  if oc is null or not oc = any(todas) then oc := (select f.ordem_padrao from rel_fontes f where f.id = p_fonte); od := oc in ('Data','Entrada','Solicitada em','Vencimento'); end if;
  ordem := case when oc = any(todas) then format('%I %s nulls last', oc, case when od then 'desc' else 'asc' end) else '1' end;
  execute format('select count(*) from rel.%I v where %s', p_fonte, w) into total;
  execute format('select coalesce(jsonb_agg(jsonb_build_array(%s) order by %s), ''[]'') from (select * from rel.%I v where %s order by %s limit %s) v',
    (select string_agg(format('v.%I', c), ', ') from unnest(cols) c), ordem, p_fonte, w, ordem, lim) into linhas;
  if p_exportar is not null then
    insert into rel_exportacoes(quem, fonte, config, linhas, formato) values (portal_meu_email(), p_fonte, p_config, jsonb_array_length(linhas), p_exportar);
  end if;
  return jsonb_build_object('total', total, 'colunas', (select jsonb_agg(jsonb_build_object('nome', c.nome, 'tipo', c.tipo) order by array_position(cols, c.nome)) from rel_colunas(p_fonte) c where c.nome = any(cols)), 'linhas', linhas);
exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then
  raise exception 'Algum valor de filtro não está no formato certo (datas como 31/12/2026 ou 2026-12-31, números como 1.234,56).';
end $$;

-- valores mais comuns de uma coluna (para montar as opções do filtro)
create or replace function public.rel_valores(p_fonte text, p_col text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not rel_pode(p_fonte) then raise exception 'Sem acesso.'; end if;
  if not exists (select 1 from rel_colunas(p_fonte) c where c.nome = p_col and c.tipo in ('texto','sim_nao')) then return '[]'; end if;
  execute format('select coalesce(jsonb_agg(jsonb_build_array(x, n) order by n desc), ''[]'') from (select %I::text x, count(*) n from rel.%I where %I is not null and %I::text <> '''' group by 1 order by 2 desc limit 60) z',
    p_col, p_fonte, p_col, p_col) into r;
  return r;
end $$;

create or replace function public.rel_salvar(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v rel_salvos; eu text := portal_meu_email(); vis text := coalesce(p->>'visibilidade','eu');
begin
  if not rel_pode(p->>'fonte') then raise exception 'Sem acesso a esta fonte.'; end if;
  if coalesce(trim(p->>'nome'),'') = '' then raise exception 'Dê um nome ao relatório.'; end if;
  if nullif(p->>'id','') is not null then
    update rel_salvos set nome = trim(p->>'nome'), descricao = p->>'descricao', config = coalesce(p->'config','{}'), visibilidade = vis,
      setor = (select u.setor from portal_usuarios u where lower(u.email) = eu), atualizado_em = now()
    where id = (p->>'id')::uuid and (dono = eu or portal_tem('config')) returning * into v;
    if v.id is null then raise exception 'Só quem criou pode alterar este relatório.'; end if;
  else
    insert into rel_salvos(nome, descricao, fonte, config, visibilidade, setor, dono)
    values (trim(p->>'nome'), p->>'descricao', p->>'fonte', coalesce(p->'config','{}'), vis, (select u.setor from portal_usuarios u where lower(u.email) = eu), eu) returning * into v;
  end if;
  return to_jsonb(v);
end $$;

create or replace function public.rel_excluir(p_id uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  delete from rel_salvos where id = p_id and (dono = portal_meu_email() or portal_tem('config'));
  if not found then raise exception 'Só quem criou pode excluir este relatório.'; end if;
end $$;

revoke all on function public.rel_where(text, jsonb, text), public.rel_colunas(text) from public, anon, authenticated;
revoke all on function public.rel_catalogo(), public.rel_consultar(text, jsonb, int, text), public.rel_valores(text, text), public.rel_salvar(jsonb), public.rel_excluir(uuid), public.rel_pode(text) from public, anon;
grant execute on function public.rel_catalogo(), public.rel_consultar(text, jsonb, int, text), public.rel_valores(text, text), public.rel_salvar(jsonb), public.rel_excluir(uuid), public.rel_pode(text) to authenticated;

-- 17/12/2026: rel.alunos_matriculas ganhou "Saída" (Cancelamento/Trancamento, pelo status da matrícula) e "Data da saída"
-- (data de cancelamento ou de trancamento), para filtrar todas as saídas de um período num filtro só. Migração rel_alunos_matriculas_saida.
-- 17/12/2026: rel.movimentacoes ganhou Concluída em, Solução da retenção, Transferido para, Data do contato, CPF, E-mail e Telefone (migração rel_movimentacoes_detalhes).
