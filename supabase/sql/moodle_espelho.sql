-- Educacional › Moodle (21/12/2026)
-- Espelho do Moodle no CORA Wainer: categorias, cursos, coortes, membros das coortes e quais coortes inscrevem em cada curso.
-- O espelho é escrito só pelo n8n (fluxo "MOODLE · Espelho do Moodle → CORA Wainer", service role).
-- Mudanças no Moodle feitas pelo portal viram pedidos em moodle_pedidos; o fluxo "MOODLE · Pedidos do CORA Wainer → Moodle"
-- aplica no Moodle (o token fica só no n8n), grava o resultado e atualiza o espelho.
-- Permissões: educacional.moodle (ver) e educacional.moodle_editar (criar e alterar cursos e coortes, incluir e tirar membros).

create table if not exists public.moodle_categorias (
  id int primary key,
  nome text not null,
  pai int,
  caminho text,
  profundidade int,
  qtd_cursos int,
  visivel boolean,
  sincronizado_em timestamptz not null default now()
);

create table if not exists public.moodle_cursos (
  id int primary key,
  nome text not null,
  nome_curto text,
  id_number text,
  categoria_id int,
  visivel boolean,
  inicio date,
  fim date,
  resumo text,
  formato text,
  criado_moodle timestamptz,
  alterado_moodle timestamptz,
  excluido boolean not null default false,
  primeiro_visto timestamptz not null default now(),
  sincronizado_em timestamptz not null default now()
);
create index if not exists moodle_cursos_cat_idx on public.moodle_cursos(categoria_id);

create table if not exists public.moodle_coortes (
  id int primary key,
  nome text not null,
  id_number text,
  descricao text,
  visivel boolean,
  duracao_dias int,
  qtd_membros int,
  excluida boolean not null default false,
  primeiro_visto timestamptz not null default now(),
  sincronizado_em timestamptz not null default now()
);

-- usuários do Moodle que aparecem nas coortes (nome e e-mail, para mostrar quem está em cada coorte)
create table if not exists public.moodle_usuarios (
  id int primary key,
  nome text,
  email text,
  suspenso boolean,
  ultimo_acesso timestamptz,
  sincronizado_em timestamptz not null default now()
);
create index if not exists moodle_usuarios_email_idx on public.moodle_usuarios(lower(email));

create table if not exists public.moodle_coorte_membros (
  coorte_id int not null,
  usuario_id int not null,
  sincronizado_em timestamptz not null default now(),
  primary key (coorte_id, usuario_id)
);
create index if not exists moodle_coorte_membros_usu_idx on public.moodle_coorte_membros(usuario_id);

-- métodos de inscrição por coorte de cada curso (sincronização de coorte)
create table if not exists public.moodle_curso_coortes (
  curso_id int not null,
  instancia_id int not null,
  coorte_id int,
  nome_metodo text,
  ativo boolean,
  sincronizado_em timestamptz not null default now(),
  primary key (curso_id, instancia_id)
);
create index if not exists moodle_curso_coortes_coorte_idx on public.moodle_curso_coortes(coorte_id);

-- estado de cada parte do espelho (quando rodou, quantos itens, erro)
create table if not exists public.moodle_sync (
  parte text primary key,
  ok boolean,
  itens int,
  erro text,
  rodou_em timestamptz not null default now()
);

create table if not exists public.moodle_pedidos (
  id bigint generated always as identity primary key,
  tipo text not null check (tipo in ('criar_curso','copiar_curso','editar_curso','criar_coorte','editar_coorte','incluir_membros','remover_membros','sincronizar')),
  alvo_id int,
  resumo text,
  dados jsonb not null default '{}',
  status text not null default 'pendente' check (status in ('pendente','processando','feito','erro','cancelado')),
  resultado jsonb,
  erro text,
  tentativas int not null default 0,
  criado_por text default portal_meu_email(),
  criado_em timestamptz not null default now(),
  processado_em timestamptz
);
create index if not exists moodle_pedidos_status_idx on public.moodle_pedidos(status, criado_em);

-- RLS: ler com educacional.moodle; pedidos de mudança com educacional.moodle_editar; "Sincronizar agora" com educacional.moodle
do $$ declare t text; begin
  foreach t in array array['moodle_categorias','moodle_cursos','moodle_coortes','moodle_usuarios','moodle_coorte_membros','moodle_curso_coortes','moodle_sync','moodle_pedidos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_ler', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select portal_tem(''educacional.moodle'')))', t || '_ler', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

drop policy if exists moodle_pedidos_inserir on public.moodle_pedidos;
create policy moodle_pedidos_inserir on public.moodle_pedidos for insert to authenticated with check (
  status = 'pendente' and criado_por = portal_meu_email()
  and (case when tipo = 'sincronizar' then (select portal_tem('educacional.moodle')) else (select portal_tem('educacional.moodle_editar')) end)
);
grant insert (tipo, alvo_id, resumo, dados) on public.moodle_pedidos to authenticated;

-- confere o pedido antes de gravar (erros claros já na tela, sem esperar o Moodle)
create or replace function public.moodle_pedidos_antes() returns trigger
language plpgsql security definer set search_path = public as $$
declare d jsonb := coalesce(new.dados, '{}'); v_n int;
begin
  new.criado_por := portal_meu_email(); new.status := 'pendente'; new.criado_em := now();
  new.resultado := null; new.erro := null; new.tentativas := 0; new.processado_em := null;
  if new.tipo in ('criar_curso','copiar_curso') then
    if coalesce(trim(d->>'nome'),'') = '' then raise exception 'Informe o nome do curso.'; end if;
    if coalesce(trim(d->>'nome_curto'),'') = '' then raise exception 'Informe o nome curto do curso.'; end if;
    if exists (select 1 from moodle_cursos where not excluido and lower(nome_curto) = lower(trim(d->>'nome_curto'))) then
      raise exception 'Já existe um curso no Moodle com o nome curto "%". Use outro.', trim(d->>'nome_curto'); end if;
    if (d->>'categoria_id') is null or not exists (select 1 from moodle_categorias where id = (d->>'categoria_id')::int) then
      raise exception 'Escolha a categoria do curso.'; end if;
    if new.tipo = 'copiar_curso' and not exists (select 1 from moodle_cursos where id = (d->>'modelo_id')::int and not excluido) then
      raise exception 'Escolha o curso que será copiado.'; end if;
  elsif new.tipo = 'editar_curso' then
    if not exists (select 1 from moodle_cursos where id = new.alvo_id and not excluido) then raise exception 'Curso não encontrado no espelho do Moodle.'; end if;
    if d ? 'nome_curto' and exists (select 1 from moodle_cursos where not excluido and id <> new.alvo_id and lower(nome_curto) = lower(trim(d->>'nome_curto'))) then
      raise exception 'Já existe outro curso com o nome curto "%".', trim(d->>'nome_curto'); end if;
  elsif new.tipo = 'criar_coorte' then
    if coalesce(trim(d->>'nome'),'') = '' then raise exception 'Informe o nome da coorte.'; end if;
    if coalesce(trim(d->>'id_number'),'') <> '' and exists (select 1 from moodle_coortes where not excluida and lower(id_number) = lower(trim(d->>'id_number'))) then
      raise exception 'Já existe uma coorte com o código "%".', trim(d->>'id_number'); end if;
  elsif new.tipo = 'editar_coorte' then
    if not exists (select 1 from moodle_coortes where id = new.alvo_id and not excluida) then raise exception 'Coorte não encontrada no espelho do Moodle.'; end if;
    if coalesce(trim(d->>'id_number'),'') <> '' and exists (select 1 from moodle_coortes where not excluida and id <> new.alvo_id and lower(id_number) = lower(trim(d->>'id_number'))) then
      raise exception 'Já existe outra coorte com o código "%".', trim(d->>'id_number'); end if;
  elsif new.tipo in ('incluir_membros','remover_membros') then
    if not exists (select 1 from moodle_coortes where id = new.alvo_id and not excluida) then raise exception 'Coorte não encontrada no espelho do Moodle.'; end if;
    v_n := jsonb_array_length(coalesce(case when new.tipo = 'incluir_membros' then d->'emails' else d->'usuarios' end, '[]'));
    if v_n = 0 then raise exception 'Nenhuma pessoa informada.'; end if;
    if v_n > 300 then raise exception 'Máximo de 300 pessoas por pedido.'; end if;
  elsif new.tipo = 'sincronizar' then
    if exists (select 1 from moodle_pedidos where tipo = 'sincronizar' and status in ('pendente','processando')) then
      raise exception 'Já existe uma sincronização na fila. Ela roda em até 1 minuto.'; end if;
  end if;
  return new;
end $$;
drop trigger if exists moodle_pedidos_antes on public.moodle_pedidos;
create trigger moodle_pedidos_antes before insert on public.moodle_pedidos for each row execute function public.moodle_pedidos_antes();

-- avisa quem pediu quando o Moodle terminou (ou deu erro)
create or replace function public.moodle_pedidos_aviso() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.tipo <> 'sincronizar' and new.status in ('feito','erro') and old.status is distinct from new.status and new.criado_por is not null then
    insert into portal_notificacoes(para, de, titulo, texto, link)
    values (new.criado_por, 'sistemas@wainerpsicologia.com.br',
            case when new.status = 'feito' then 'Moodle atualizado: ' else 'Moodle não aceitou: ' end || left(coalesce(new.resumo, new.tipo), 90),
            case when new.status = 'feito' then 'O pedido foi aplicado no Moodle.' else left(coalesce(new.erro, 'Erro sem detalhe.'), 300) end,
            'cora/#moodle-pedidos');
  end if;
  return new;
end $$;
drop trigger if exists moodle_pedidos_aviso on public.moodle_pedidos;
create trigger moodle_pedidos_aviso after update of status on public.moodle_pedidos for each row execute function public.moodle_pedidos_aviso();

-- quem pediu pode cancelar enquanto o pedido ainda está na fila
create or replace function public.moodle_pedido_cancelar(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  update moodle_pedidos set status = 'cancelado', processado_em = now()
   where id = p_id and status = 'pendente' and (criado_por = portal_meu_email() or portal_tem('educacional.moodle_editar'));
  if not found then raise exception 'Só dá para cancelar pedidos que ainda estão na fila.'; end if;
end $$;
revoke execute on function public.moodle_pedido_cancelar(bigint) from anon, public;
grant execute on function public.moodle_pedido_cancelar(bigint) to authenticated;
revoke execute on function public.moodle_pedidos_antes() from anon, authenticated, public;
revoke execute on function public.moodle_pedidos_aviso() from anon, authenticated, public;

-- n8n: pega os pedidos da fila (marca como processando) — só service role
create or replace function public.moodle_pedidos_pegar(p_max int default 20) returns setof public.moodle_pedidos
language sql security definer set search_path = public as $$
  update moodle_pedidos p set status = 'processando', tentativas = p.tentativas + 1
   where p.id in (select id from moodle_pedidos where status = 'pendente'
                   or (status = 'processando' and criado_em < now() - interval '15 minutes' and tentativas < 3)
                   order by criado_em limit p_max for update skip locked)
  returning p.*;
$$;
revoke execute on function public.moodle_pedidos_pegar(int) from anon, authenticated, public;

-- visão para a tela: membros com nome/e-mail e se a pessoa é aluno do CORA
create or replace view public.moodle_coorte_membros_v with (security_invoker = true) as
  select m.coorte_id, m.usuario_id, u.nome, u.email, u.suspenso, u.ultimo_acesso,
         (select a."IDAluno" from alunos a where a."IDMoodleUsuario"::text = m.usuario_id::text limit 1) as id_aluno
    from moodle_coorte_membros m left join moodle_usuarios u on u.id = m.usuario_id;
revoke all on public.moodle_coorte_membros_v from anon;
grant select on public.moodle_coorte_membros_v to authenticated;

-- grupos: equipe do Educacional e pedagógico veem e alteram; supervisão já tem "educacional"
update portal_grupos set permissoes = (select array_agg(distinct x) from unnest(permissoes || array['educacional.moodle','educacional.moodle_editar']) x)
 where id in ('educacional','pedagogico');
