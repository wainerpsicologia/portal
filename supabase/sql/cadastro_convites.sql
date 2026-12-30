-- Convites para o aluno atualizar o cadastro pela ficha de inscrição (30/12/2026).
-- Link: cora.wainerpsicologia.com.br/inscricao/?atualizar=<codigo>. A ficha manda o código em d.convite;
-- inscricao_enviar guarda em dados.convite e o gatilho abaixo atualiza o aluno do convite no CORA
-- (CPF só se o atual estiver vazio ou inválido; endereço completo; nascimento se faltar). A ficha segue para o Pipedrive como sempre.

create table if not exists public.cad_convites (
  codigo uuid primary key default gen_random_uuid(),
  id_aluno text not null,
  motivo text,
  criado_em timestamptz not null default now(),
  enviado_em timestamptz,
  respondido_em timestamptz,
  ficha_id bigint
);
create index if not exists cad_convites_aluno on public.cad_convites (id_aluno);
alter table public.cad_convites enable row level security;
revoke all on public.cad_convites from anon, authenticated;

create or replace function public.cad_convite_aplicar() returns trigger
language plpgsql security definer set search_path = public as $$
declare c cad_convites; a alunos; d jsonb := new.dados; novo jsonb;
begin
  if coalesce(d->>'convite','') = '' then return new; end if;
  select * into c from cad_convites where codigo::text = d->>'convite';
  if not found then return new; end if;
  select * into a from alunos where "IDAluno" = c.id_aluno;
  if not found then return new; end if;
  novo := jsonb_strip_nulls(jsonb_build_object(
    'CPF', case when coalesce(d->>'cpf','') <> '' and not mig_cpf_ok(a."CPF") then substr(d->>'cpf',1,3)||'.'||substr(d->>'cpf',4,3)||'.'||substr(d->>'cpf',7,3)||'-'||substr(d->>'cpf',10,2) end,
    'Endereço', nullif(d->>'rua',''), 'Número', nullif(d->>'numero',''), 'Complemento', nullif(d->>'complemento',''),
    'Bairro', nullif(d->>'bairro',''), 'Cidade', nullif(d->>'cidade',''), 'Estado', nullif(d->>'uf',''), 'CEP', nullif(d->>'cep',''),
    'País', 'Brasil',
    'DataNasc', case when a."DataNasc" is null then d->>'nascimento' end));
  insert into mig_correcoes(lote, tabela, chave, acao, antes, depois, motivo)
  values ('ficha_atualizacao', 'alunos', a."IDAluno", 'update',
    jsonb_build_object('CPF', a."CPF", 'Endereço', a."Endereço", 'Número', a."Número", 'Complemento', a."Complemento", 'Bairro', a."Bairro", 'Cidade', a."Cidade", 'Estado', a."Estado", 'CEP', a."CEP", 'DataNasc', a."DataNasc"),
    novo, 'Aluno atualizou o cadastro pela ficha (convite ' || c.codigo || ', ficha ' || new.id || ')');
  update alunos set
    "CPF" = coalesce(novo->>'CPF', "CPF"), "Endereço" = coalesce(novo->>'Endereço', "Endereço"), "Número" = coalesce(novo->>'Número', "Número"),
    "Complemento" = coalesce(novo->>'Complemento', "Complemento"), "Bairro" = coalesce(novo->>'Bairro', "Bairro"), "Cidade" = coalesce(novo->>'Cidade', "Cidade"),
    "Estado" = coalesce(novo->>'Estado', "Estado"), "CEP" = coalesce(novo->>'CEP', "CEP"), "País" = coalesce(novo->>'País', "País"),
    "DataNasc" = coalesce((novo->>'DataNasc')::date, "DataNasc")
  where "IDAluno" = a."IDAluno";
  update cad_convites set respondido_em = now(), ficha_id = new.id where codigo = c.codigo;
  return new;
end $$;
revoke execute on function public.cad_convite_aplicar() from anon, authenticated, public;
drop trigger if exists cad_convite_aplicar on public.inscricao_fichas;
create trigger cad_convite_aplicar after insert on public.inscricao_fichas for each row execute function public.cad_convite_aplicar();

-- inscricao_enviar passa a guardar o código do convite (se for um uuid) em dados.convite
do $d$ declare s text; begin
  select pg_get_functiondef('public.inscricao_enviar(jsonb)'::regprocedure) into s;
  if position('convite' in s) = 0 then
    s := replace(s, $x$  if jsonb_typeof(d->'extras') = 'object'$x$,
      $x$  if coalesce(d->>'convite','') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then j := j || jsonb_build_object('convite', d->>'convite'); end if;
  if jsonb_typeof(d->'extras') = 'object'$x$);
    if position('convite' in s) = 0 then raise exception 'não achei onde incluir o convite'; end if;
    execute s;
  end if;
end $d$;
