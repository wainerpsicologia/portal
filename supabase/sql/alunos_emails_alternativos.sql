-- E-mails alternativos do aluno (24/12/2026)
-- alunos."EmailsAlternativos": outros e-mails da pessoa, separados por "; ". Nenhum e-mail some:
--   quando o e-mail principal ou o e-mail do Moodle mudam, o anterior vai para cá; o e-mail do Moodle diferente do principal também fica aqui.
-- cora_aluno_emails(Email, EmailMoodle, EmailsAlternativos) = todos os e-mails da pessoa (minúsculos), usado nas conferências de duplicados.

alter table public.alunos add column if not exists "EmailsAlternativos" text;

-- lista de e-mails válidos (minúsculos, sem repetir) de um texto com vários e-mails
create or replace function public.cora_emails(p text)
returns text[] language sql immutable parallel safe set search_path = public as $$
  select coalesce(array_agg(distinct e order by e), '{}')
  from (select lower(btrim(x)) e from regexp_split_to_table(coalesce(p, ''), '[;,\s]+') x) z
  where e ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
$$;

-- todos os e-mails de um aluno
create or replace function public.cora_aluno_emails(p_email text, p_email_moodle text, p_alternativos text)
returns text[] language sql immutable parallel safe set search_path = public as $$
  select public.cora_emails(coalesce(p_email, '') || ' ' || coalesce(p_email_moodle, '') || ' ' || coalesce(p_alternativos, ''))
$$;

create index if not exists alunos_todos_emails on public.alunos using gin (public.cora_aluno_emails("Email", "EmailMoodle", "EmailsAlternativos"));

-- guarda os e-mails anteriores e o do Moodle como alternativos
create or replace function public.cora_alunos_emails_alt()
returns trigger language plpgsql set search_path = public as $$
declare v text[]; principal text[];
begin
  principal := public.cora_emails(new."Email");
  v := public.cora_emails(new."EmailsAlternativos") || public.cora_emails(new."EmailMoodle");
  if tg_op = 'UPDATE' then
    -- o e-mail principal e o do Moodle anteriores nunca somem (os alternativos podem ser editados à mão)
    v := v || public.cora_emails(old."Email") || public.cora_emails(old."EmailMoodle");
  end if;
  -- o primeiro e-mail do campo principal é o principal; os outros do mesmo campo também valem como alternativos
  v := v || principal;
  select string_agg(e, '; ' order by e) into new."EmailsAlternativos"
  from (select distinct e from unnest(v) e where e is distinct from lower(btrim(split_part(regexp_replace(coalesce(new."Email", ''), '[;,\s]+', ' ', 'g'), ' ', 1)))) z;
  return new;
end $$;

drop trigger if exists cora_emails_alternativos on public.alunos;
create trigger cora_emails_alternativos before insert or update of "Email", "EmailMoodle", "EmailsAlternativos" on public.alunos
  for each row execute function public.cora_alunos_emails_alt();

-- quem já tem e-mail do Moodle diferente do principal
update public.alunos set "EmailsAlternativos" = "EmailsAlternativos"
where coalesce("EmailMoodle", '') ~ '@' and lower(btrim("EmailMoodle")) <> lower(btrim(coalesce("Email", '')));

-- conferências de duplicados e buscas passam a ler todos os e-mails da pessoa
do $mig$
declare d text;
begin
  -- cora_alunos_parecidos
  d := pg_get_functiondef('public.cora_alunos_parecidos(text,text,text,text)'::regprocedure);
  if position($a$(lower(btrim(coalesce(a."Email", ''))) = e.email or lower(btrim(coalesce(a."EmailMoodle", ''))) = e.email)$a$ in d) = 0 then raise exception 'cora_alunos_parecidos mudou'; end if;
  d := replace(d, $a$case when e.email is not null and (lower(btrim(coalesce(a."Email", ''))) = e.email or lower(btrim(coalesce(a."EmailMoodle", ''))) = e.email) then 'mesmo e-mail' end$a$,
                  $a$case when e.email is not null and public.cora_aluno_emails(a."Email", a."EmailMoodle", a."EmailsAlternativos") @> array[e.email] then (case when lower(btrim(coalesce(a."Email", ''))) = e.email then 'mesmo e-mail' else 'mesmo e-mail (alternativo)' end) end$a$);
  d := replace(d, $a$(e.email is not null and (lower(btrim(coalesce(a."Email", ''))) = e.email or lower(btrim(coalesce(a."EmailMoodle", ''))) = e.email))$a$,
                  $a$(e.email is not null and public.cora_aluno_emails(a."Email", a."EmailMoodle", a."EmailsAlternativos") @> array[e.email])$a$);
  execute d;

  -- cora_hotmart_ja_matriculou
  d := pg_get_functiondef('public.cora_hotmart_ja_matriculou(text,text,text,integer)'::regprocedure);
  if position($a$(em <> '' and lower(trim(a."Email")) = em)$a$ in d) = 0 then raise exception 'cora_hotmart_ja_matriculou mudou'; end if;
  d := replace(d, $a$(em <> '' and lower(trim(a."Email")) = em)$a$, $a$(em <> '' and public.cora_aluno_emails(a."Email", a."EmailMoodle", a."EmailsAlternativos") @> array[em])$a$);
  execute d;

  -- cora_venda_diagnostico
  d := pg_get_functiondef('public.cora_venda_diagnostico(text,text,text,text,text,text)'::regprocedure);
  if position($a$lower(a."Email") = v_email or lower(a."EmailMoodle") = v_email$a$ in d) = 0 then raise exception 'cora_venda_diagnostico mudou'; end if;
  d := replace(d, $a$lower(a."Email") = v_email or lower(a."EmailMoodle") = v_email$a$, $a$public.cora_aluno_emails(a."Email", a."EmailMoodle", a."EmailsAlternativos") @> array[lower(btrim(v_email))]$a$);
  execute d;

  -- com_painel_consultora
  d := pg_get_functiondef('public.com_painel_consultora(text,text)'::regprocedure);
  if position($a$lower(a."Email") = lower(v.email)$a$ in d) = 0 then raise exception 'com_painel_consultora mudou'; end if;
  d := replace(d, $a$lower(a."Email") = lower(v.email)$a$, $a$public.cora_aluno_emails(a."Email", a."EmailMoodle", a."EmailsAlternativos") @> array[lower(btrim(v.email))]$a$);
  execute d;

  -- buscas
  d := pg_get_functiondef('public.cora_buscar_alunos(text)'::regprocedure);
  if position($a$or lower(a."Email") like '%' || lower(trim(q)) || '%'$a$ in d) = 0 then raise exception 'cora_buscar_alunos mudou'; end if;
  d := replace(d, $a$or lower(a."Email") like '%' || lower(trim(q)) || '%'$a$, $a$or lower(a."Email") like '%' || lower(trim(q)) || '%' or lower(coalesce(a."EmailsAlternativos", '')) like '%' || lower(trim(q)) || '%'$a$);
  execute d;

  d := pg_get_functiondef('public.email_alunos_buscar(text)'::regprocedure);
  if position($a$or a."Email" ilike '%' || q || '%'$a$ in d) = 0 then raise exception 'email_alunos_buscar mudou'; end if;
  d := replace(d, $a$or a."Email" ilike '%' || q || '%'$a$, $a$or a."Email" ilike '%' || q || '%' or a."EmailsAlternativos" ilike '%' || q || '%'$a$);
  execute d;

  d := pg_get_functiondef('public.form_pessoas(text,text)'::regprocedure);
  if position($a$or a."Email" ilike q$a$ in d) = 0 then raise exception 'form_pessoas mudou'; end if;
  d := replace(d, $a$or a."Email" ilike q$a$, $a$or a."Email" ilike q or a."EmailsAlternativos" ilike q$a$);
  execute d;

  -- n8n (curso cortesia, Sophia, boas-vindas): pares IDAluno × e-mail; os alternativos vêm depois dos principais
  d := pg_get_functiondef('public.cora_n8n_alunos_email()'::regprocedure);
  if position($a$from alunos al where "Email" like '%@%')$a$ in d) = 0 then raise exception 'cora_n8n_alunos_email mudou'; end if;
  d := replace(d, $a$from alunos al where "Email" like '%@%')$a$,
    $a$from alunos al where "Email" like '%@%'
    union all
    select al."IDAluno", x.e, 1000000 + row_number() over (order by al.created_at, al."IDAluno", x.e)
    from alunos al cross join lateral unnest(public.cora_emails(al."EmailsAlternativos")) x(e)
    where coalesce(al."EmailsAlternativos", '') like '%@%')$a$);
  execute d;

  -- inconsistências do Moodle: aluno ↔ usuário e sugestões leem os alternativos
  d := pg_get_functiondef('public.inc_atualizar()'::regprocedure);
  if position($a$coalesce(a."Email", '') || ' ' || coalesce(a."EmailMoodle", ''), '[;,\s]+') e$a$ in d) = 0 then raise exception 'inc_atualizar mudou'; end if;
  d := replace(d, $a$coalesce(a."Email", '') || ' ' || coalesce(a."EmailMoodle", ''), '[;,\s]+') e$a$,
                  $a$coalesce(a."Email", '') || ' ' || coalesce(a."EmailMoodle", '') || ' ' || coalesce(a."EmailsAlternativos", ''), '[;,\s]+') e$a$);
  if position($a$(select u.id from moodle_usuarios u where lower(u.email) in ($a$ in d) = 0 then raise exception 'inc_atualizar (_au) mudou'; end if;
  d := regexp_replace(d, '\(select u\.id from moodle_usuarios u where lower\(u\.email\) in \(.*?\) limit 1\)',
    $a$(select u.id from moodle_usuarios u where lower(u.email) = any(public.cora_aluno_emails(a."Email", a."EmailMoodle", a."EmailsAlternativos"))
        order by (lower(u.email) = lower(btrim(coalesce(a."EmailMoodle", '')))) desc, (lower(u.email) = lower(btrim(coalesce(a."Email", '')))) desc, u.id limit 1)$a$);
  execute d;
end $mig$;
