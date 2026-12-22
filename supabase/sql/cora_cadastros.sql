
-- 22/12/2026: lista de professores (Turmas e cursos › Professores) lida da tabela cora_professores
drop function if exists public.cora_professores();
create function public.cora_professores()
returns table(id_aluno text, nome text, email text, telefone text, cidade text, ativo text, titulacao text, naturalidade text, cadastro text)
language sql stable security definer set search_path = public as $$
  select c."IDAluno"::text, a."NomeCompleto", a."Email",
    nullif(trim(coalesce(a."DDD Telefone",'') || ' ' || coalesce(a."Telefone",'')), ''), a."Cidade",
    c."AtivoProfessor"::text, c."ProfissaoTitulacao"::text, c."Naturalidade"::text, c."DataCadastroProfessor"::text
  from cora_professores c left join alunos a on a."IDAluno"::text = c."IDAluno"::text
  where portal_tem('educacional.cora');
$$;
revoke execute on function public.cora_professores() from anon, public;
grant execute on function public.cora_professores() to authenticated;
