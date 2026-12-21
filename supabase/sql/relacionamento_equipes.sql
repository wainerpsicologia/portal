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
