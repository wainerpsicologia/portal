-- Relacionamento com o Cliente: equipe responsável por critério, critério "Perigo" e acesso terminando só para quem não concluiu.
-- Equipes: relacionamento (Educacional · Relacionamento com o Cliente), documentacao (Educacional · Documentação e certificação),
--          cobranca (Financeiro · Cobrança). A fila de Quem chamar filtra por equipe; cada contato guarda a equipe que chamou.

alter table rel_criterios add column if not exists equipe text not null default 'relacionamento';
alter table rel_criterios drop constraint if exists rel_criterios_equipe_chk;
alter table rel_criterios add constraint rel_criterios_equipe_chk check (equipe in ('relacionamento','documentacao','cobranca'));
alter table rel_contatos add column if not exists equipe text;

update rel_criterios set equipe = 'documentacao' where tipo in ('doc_ajuste','doc_pendente','certificar');
update rel_criterios set equipe = 'cobranca' where tipo = 'financeiro';

-- Perigo: matrícula com mais de 3 meses e mais de 30 dias sem acessar o Moodle (ou nunca acessou)
insert into rel_criterios (tipo, nome, ativo, nivel, params, categorias, explicacao, como_abordar, ordem, equipe) values
 ('perigo', 'Perigo: matrícula antiga sem acesso', true, 'urgente', '{"meses_matricula":3,"dias_sem_acesso":30,"conclusao_max":90}', '{}',
  'Matrícula com mais de 3 meses e o aluno sem acessar o Moodle há mais de 30 dias (ou nunca acessou). É o maior risco de cancelamento: ele já pagou por um tempo e se afastou.',
  'Contato de cuidado: entender o que aconteceu, oferecer um plano para retomar (por onde começar, aulas gravadas, prazos) e, se for o caso, encaminhar para retenção.', 5, 'relacionamento')
on conflict (tipo) do nothing;
-- nunca acessou continua, mas o urgente passa a ser o Perigo
update rel_criterios set nivel = 'alta',
  explicacao = 'O aluno pagou e ainda não entrou na plataforma. Quanto antes o contato, maior a chance de ele começar. Matrícula com mais de 3 meses sem acesso vira "Perigo".'
where tipo = 'nunca_acessou' and nivel = 'urgente';
-- acesso terminando: só quem ainda não concluiu
update rel_criterios set params = params || '{"conclusao_max":100}',
  explicacao = 'O prazo de acesso ao curso termina em breve e o aluno ainda não concluiu.'
where tipo = 'acesso_fim' and not params ? 'conclusao_max';

-- Cobrança (Financeiro) também usa a fila
update portal_grupos set permissoes = (select array_agg(distinct p) from unnest(permissoes || array['educacional.relacionamento','financeiro.cobranca']) p)
where id in ('financeiro','sup-financeiro');

-- % sobre o que já foi liberado no Moodle (não sobre o curso inteiro)
alter table engajamento_moodle add column if not exists "AtividadesDisponiveis" numeric, add column if not exists "PercentualDisponivel" numeric;
alter table engajamento_moodle_cursos add column if not exists "AtividadesDisponiveis" numeric, add column if not exists "PercentualDisponivel" numeric;
create or replace view engajamento_disponivel with (security_invoker = true) as
select x."IDMatrícula", x."IDAluno", x."IDTurma", x."StatusEngajamento", x."DiasSemAcesso", x."UltimoAcesso", x."AtividadesConcluidas", x."AtividadesTotal",
  x.disp "AtividadesLiberadas", x."PercentualConclusao" "PercentualDoTotal",
  case when x.disp > 0 and x."AtividadesConcluidas" is not null then least(100, round(100.0 * x."AtividadesConcluidas" / x.disp)) else x."PercentualConclusao" end "PercentualLiberado"
from (select e.*,
        -- liberadas = o máximo que alguém da turma já concluiu (ninguém conclui o que não foi liberado),
        -- sem passar do que o Moodle diz que já abriu por data nem do total do próprio aluno; se ninguém fez nada, vale o do Moodle
        least(coalesce(nullif(e."AtividadesTotal", 0), 1e9), coalesce(nullif(e."AtividadesDisponiveis", 0), 1e9),
              coalesce(nullif(max(e."AtividadesConcluidas") over (partition by e."IDTurma"), 0), e."AtividadesDisponiveis", e."AtividadesTotal")) disp
      from engajamento_moodle e) x;
revoke all on engajamento_disponivel from anon;
grant select on engajamento_disponivel to authenticated;

-- ---------- o que já foi liberado, pelo cronograma da turma (calendário educacional) ----------
-- O fluxo n8n MOODLE · Engajamento → CORA grava em moodle_secoes_atividades as atividades com conclusão de cada seção dos cursos.
create table if not exists moodle_secoes_atividades (
  id_curso text not null, secao int not null, nome text, atividades int not null default 0, visivel boolean not null default true,
  atualizado_em timestamptz not null default now(), primary key (id_curso, secao));
alter table moodle_secoes_atividades enable row level security;
revoke all on moodle_secoes_atividades from anon;
drop policy if exists msa_ler on moodle_secoes_atividades;
create policy msa_ler on moodle_secoes_atividades for select to authenticated using ((select portal_tem('educacional.relacionamento')) or (select portal_tem('educacional.academico')));
grant select on moodle_secoes_atividades to authenticated;

create or replace function rel_norm(t text) returns text language sql immutable set search_path = public as $$
  select trim(regexp_replace(regexp_replace(lower(public.unaccent(coalesce(t, ''))), '^\s*(disciplina|modulo|aula|unidade)\s*\d+\s*[-–|:.]*\s*', ''), '[^a-z0-9]+', ' ', 'g'))
$$;

-- seção com o nome de uma disciplina do cronograma = liberada quando a data da disciplina chega;
-- seção sem disciplina correspondente segue a seção anterior que tem (no começo do curso, liberada)
create or replace view rel_secoes_liberadas with (security_invoker = true) as
with ct as (select distinct "IDTurma" turma, "IDMoodleCurso" curso from engajamento_moodle_cursos where "IDMoodleCurso" is not null),
s as (
  select ct.turma, s.id_curso, s.secao, s.nome, s.atividades,
    (select min(c."DataEvento"::date) from cronogramas c
      where (c."IDTurma" = ct.turma or (',' || replace(coalesce(c."IDTurmasVinculadas", ''), ' ', '') || ',') like '%,' || ct.turma || ',%')
        and coalesce(c."Ativa", 'Sim') <> 'Não' and length(rel_norm(c."NomeDisciplina")) >= 6
        and rel_norm(s.nome) like '%' || rel_norm(c."NomeDisciplina") || '%') data_cronograma
  from ct join moodle_secoes_atividades s on s.id_curso = ct.curso
  where s.visivel
),
g as (select s.*, count(data_cronograma) over (partition by turma, id_curso order by secao) grp from s)
select turma, id_curso, secao, nome, atividades, data_cronograma,
  coalesce(first_value(data_cronograma) over (partition by turma, id_curso, grp order by secao), date '1900-01-01') <= current_date liberada,
  grp > 0 or data_cronograma is not null tem_cronograma
from g;
revoke all on rel_secoes_liberadas from anon;
grant select on rel_secoes_liberadas to authenticated;

-- liberadas por matrícula: pelo cronograma quando a turma tem; sem cronograma, o máximo concluído na turma
create or replace view engajamento_disponivel with (security_invoker = true) as
with lib_curso as (
  select turma, id_curso, sum(atividades) filter (where liberada) lib, bool_or(data_cronograma is not null) usa_crono
  from rel_secoes_liberadas group by 1, 2
),
lib_mat as (
  select ec."IDMatrícula" mid, sum(coalesce(case when lc.usa_crono then lc.lib end, ec."AtividadesTotal")) lib, bool_or(coalesce(lc.usa_crono, false)) usa_crono
  from engajamento_moodle_cursos ec left join lib_curso lc on lc.turma = ec."IDTurma" and lc.id_curso = ec."IDMoodleCurso"
  group by 1
)
select x."IDMatrícula", x."IDAluno", x."IDTurma", x."StatusEngajamento", x."DiasSemAcesso", x."UltimoAcesso", x."AtividadesConcluidas", x."AtividadesTotal",
  x.disp "AtividadesLiberadas", x."PercentualConclusao" "PercentualDoTotal",
  case when x.disp > 0 and x."AtividadesConcluidas" is not null then least(100, round(100.0 * x."AtividadesConcluidas" / x.disp)) else x."PercentualConclusao" end "PercentualLiberado",
  x.fonte "FonteLiberacao"
from (select e.*,
        case when lm.usa_crono then least(coalesce(nullif(e."AtividadesTotal", 0), 1e9), greatest(coalesce(lm.lib, 0), coalesce(e."AtividadesConcluidas", 0)))
             else least(coalesce(nullif(e."AtividadesTotal", 0), 1e9), coalesce(nullif(e."AtividadesDisponiveis", 0), 1e9),
                        coalesce(nullif(max(e."AtividadesConcluidas") over (partition by e."IDTurma"), 0), e."AtividadesDisponiveis", e."AtividadesTotal"))
        end disp,
        case when lm.usa_crono then 'cronograma' else 'turma' end fonte
      from engajamento_moodle e left join lib_mat lm on lm.mid = e."IDMatrícula") x;
revoke all on engajamento_disponivel from anon;
grant select on engajamento_disponivel to authenticated;
