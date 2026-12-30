-- Responsável financeiro do aluno (quem paga quando não é o próprio aluno, como no Sophia).
-- Vazio = o próprio aluno paga. Editado na ficha (Editar dados pessoais) e mostrado em Dados pessoais e no Financeiro.
alter table public.alunos add column if not exists "RespFinNome" text;
alter table public.alunos add column if not exists "RespFinCPF" text;
alter table public.alunos add column if not exists "RespFinEmail" text;
alter table public.alunos add column if not exists "RespFinTelefone" text;
alter table public.alunos add column if not exists "RespFinParentesco" text;
comment on column public.alunos."RespFinNome" is 'Responsável financeiro (quem paga) quando não é o próprio aluno. Vazio = o próprio aluno.';
