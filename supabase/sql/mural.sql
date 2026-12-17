-- Mural de avisos do Início: avisos da empresa (para todos) e do setor (só para quem é do setor),
-- com imagem quadrada, enquete, validade e confirmação de leitura registrada.
-- Quem publica: empresa = diretoria.mural ou config; setor = <setor>.mural (ou o setor inteiro, ou acesso total).
-- Quem vê um aviso de setor: quem tem portal_usuarios.setor igual ao do aviso, quem publicou e quem pode publicar nele.

create table if not exists portal_mural (
  id uuid primary key default gen_random_uuid(),
  publico text not null check (publico in ('empresa','setor')),
  setor text,
  titulo text not null check (length(trim(titulo)) between 1 and 140),
  texto text check (texto is null or length(texto) <= 3000),
  imagem text,              -- caminho no bucket "mural" (imagem quadrada)
  link text,
  link_rotulo text,
  cor text,                 -- cor do cartão (token da paleta) quando não tem imagem
  enquete jsonb,            -- {"pergunta": "...", "opcoes": ["A","B"], "multipla": false}
  exige_confirmacao boolean not null default false,
  fixado boolean not null default false,
  inicio timestamptz not null default now(),
  fim timestamptz not null default now() + interval '7 days',
  criado_por text not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz,
  removido boolean not null default false,
  check (publico = 'empresa' or setor is not null)
);
create table if not exists portal_mural_respostas (
  aviso_id uuid not null references portal_mural(id) on delete cascade,
  email text not null,
  visto_em timestamptz,
  confirmado_em timestamptz,
  voto int[],
  votado_em timestamptz,
  primary key (aviso_id, email)
);
alter table portal_mural enable row level security;
alter table portal_mural_respostas enable row level security;
create index if not exists portal_mural_fim on portal_mural (fim) where not removido;

create or replace function mural_meu_setor() returns text language sql stable security definer set search_path = public as $$
  select setor from portal_usuarios where lower(email) = portal_meu_email() limit 1;
$$;
create or replace function mural_pode_setor(p_setor text) returns boolean language sql stable security definer set search_path = public as $$
  select case when p_setor is null then portal_tem('diretoria.mural') or portal_tem('config') else portal_tem(p_setor || '.mural') end;
$$;
create or replace function mural_pode_algum() returns boolean language sql stable security definer set search_path = public as $$
  select portal_tem('diretoria.mural') or portal_tem('config')
      or exists (select 1 from unnest(array['comercial','marketing','educacional','clinica','financeiro','diretoria','administrativo','integracoes']) s where portal_tem(s || '.mural'));
$$;
create or replace function mural_pode() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('empresa', mural_pode_setor(null),
    'setores', coalesce((select jsonb_agg(s) from unnest(array['comercial','marketing','educacional','clinica','financeiro','diretoria','administrativo','integracoes']) s where portal_tem(s || '.mural')), '[]'),
    'meu_setor', mural_meu_setor());
$$;
create or replace function mural_ve(a portal_mural) returns boolean language sql stable security definer set search_path = public as $$
  select portal_ativo() and not a.removido and (a.publico = 'empresa' or a.setor = mural_meu_setor() or a.criado_por = portal_meu_email() or mural_pode_setor(a.setor));
$$;

insert into storage.buckets (id, name, public) values ('mural', 'mural', false) on conflict (id) do nothing;
drop policy if exists mural_ver on storage.objects;
create policy mural_ver on storage.objects for select using (bucket_id = 'mural' and (select portal_ativo()));
drop policy if exists mural_enviar on storage.objects;
create policy mural_enviar on storage.objects for insert with check (bucket_id = 'mural' and (select mural_pode_algum()));


-- quem deveria ver o aviso (para a lista de confirmações)
create or replace function mural_destinatarios(a portal_mural) returns table(email text, nome text, setor text) language sql stable security definer set search_path = public as $$
  select lower(u.email), coalesce(u.nome, u.email), u.setor from portal_usuarios u
   where u.ativo is not false and lower(u.email) <> a.criado_por and (a.publico = 'empresa' or u.setor = a.setor);
$$;

-- avisos para o Início (vigentes) ou, com p_meus, os que eu publiquei (inclusive vencidos)
create or replace function mural_listar(p_meus boolean default false) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by (x->>'fixado')::boolean desc, x->>'inicio' desc), '[]') from (
    select jsonb_build_object('id', a.id, 'publico', a.publico, 'setor', a.setor, 'titulo', a.titulo, 'texto', a.texto, 'imagem', a.imagem,
      'link', a.link, 'link_rotulo', a.link_rotulo, 'cor', a.cor, 'enquete', a.enquete, 'exige_confirmacao', a.exige_confirmacao, 'fixado', a.fixado,
      'inicio', a.inicio, 'fim', a.fim, 'criado_por', a.criado_por, 'autor', coalesce((select nome from portal_usuarios u where lower(u.email) = a.criado_por limit 1), a.criado_por),
      'autor_foto', (select foto_url from portal_usuarios u where lower(u.email) = a.criado_por limit 1),
      'meu', a.criado_por = portal_meu_email(), 'pode_editar', a.criado_por = portal_meu_email() or mural_pode_setor(a.setor),
      'eu', (select jsonb_build_object('visto', r.visto_em, 'confirmado', r.confirmado_em, 'voto', r.voto) from portal_mural_respostas r where r.aviso_id = a.id and r.email = portal_meu_email()),
      'votos', case when a.enquete is not null then (select jsonb_agg(c order by i) from (select i, (select count(*) from portal_mural_respostas r where r.aviso_id = a.id and i = any(r.voto)) c
                 from generate_series(0, jsonb_array_length(a.enquete->'opcoes') - 1) i) q) end,
      'votantes', case when a.enquete is not null then (select count(*) from portal_mural_respostas r where r.aviso_id = a.id and r.voto is not null) end,
      'confirmados', case when a.exige_confirmacao and (a.criado_por = portal_meu_email() or mural_pode_setor(a.setor)) then (select count(*) from portal_mural_respostas r where r.aviso_id = a.id and r.confirmado_em is not null) end,
      'destinatarios', case when a.criado_por = portal_meu_email() or mural_pode_setor(a.setor) then (select count(*) from mural_destinatarios(a)) end,
      'vigente', now() between a.inicio and a.fim) x
    from portal_mural a
    where mural_ve(a) and (case when p_meus then a.criado_por = portal_meu_email() or mural_pode_setor(a.setor) else now() between a.inicio and a.fim end)
    order by a.inicio desc limit case when p_meus then 100 else 40 end) q;
$$;

create or replace function mural_publicar(p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid := nullif(p->>'id','')::uuid; v_setor text := case when p->>'publico' = 'setor' then nullif(p->>'setor','') end; a portal_mural;
begin
  if not portal_ativo() then raise exception 'Sem acesso ao CORA Wainer.'; end if;
  if p->>'publico' not in ('empresa','setor') then raise exception 'Escolha para quem é o aviso.'; end if;
  if p->>'publico' = 'setor' and v_setor is null then raise exception 'Escolha o setor.'; end if;
  if not mural_pode_setor(v_setor) then raise exception 'Você não pode publicar avisos para %.', coalesce(v_setor, 'a empresa toda'); end if;
  if v_id is not null then
    select * into a from portal_mural where id = v_id;
    if a.id is null or not (a.criado_por = portal_meu_email() or mural_pode_setor(a.setor)) then raise exception 'Você não pode alterar este aviso.'; end if;
    update portal_mural set publico = p->>'publico', setor = v_setor, titulo = trim(p->>'titulo'), texto = nullif(trim(p->>'texto'),''), imagem = nullif(p->>'imagem',''),
      link = nullif(trim(p->>'link'),''), link_rotulo = nullif(trim(p->>'link_rotulo'),''), cor = nullif(p->>'cor',''), enquete = case when p ? 'enquete' and jsonb_typeof(p->'enquete') = 'object' then p->'enquete' end,
      exige_confirmacao = coalesce((p->>'exige_confirmacao')::boolean, false), fixado = coalesce((p->>'fixado')::boolean, false),
      inicio = coalesce((p->>'inicio')::timestamptz, inicio), fim = coalesce((p->>'fim')::timestamptz, fim), atualizado_em = now()
    where id = v_id;
    return v_id;
  end if;
  insert into portal_mural(publico, setor, titulo, texto, imagem, link, link_rotulo, cor, enquete, exige_confirmacao, fixado, inicio, fim, criado_por)
  values (p->>'publico', v_setor, trim(p->>'titulo'), nullif(trim(p->>'texto'),''), nullif(p->>'imagem',''), nullif(trim(p->>'link'),''), nullif(trim(p->>'link_rotulo'),''), nullif(p->>'cor',''),
    case when p ? 'enquete' and jsonb_typeof(p->'enquete') = 'object' then p->'enquete' end,
    coalesce((p->>'exige_confirmacao')::boolean, false), coalesce((p->>'fixado')::boolean, false),
    coalesce((p->>'inicio')::timestamptz, now()), coalesce((p->>'fim')::timestamptz, now() + interval '7 days'), portal_meu_email())
  returning id into v_id;
  -- avisa no sino quem precisa ver
  begin
    perform portal_notificar(null, v_setor, v_setor is null, '📌 ' || trim(p->>'titulo'),
      case when coalesce((p->>'exige_confirmacao')::boolean, false) then 'Novo aviso no Início. Confirme a leitura.' else 'Novo aviso no Início.' end, './');
  exception when others then null; end;
  return v_id;
end $$;

create or replace function mural_remover(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare a portal_mural;
begin
  select * into a from portal_mural where id = p_id;
  if a.id is null or not (a.criado_por = portal_meu_email() or mural_pode_setor(a.setor)) then raise exception 'Você não pode remover este aviso.'; end if;
  update portal_mural set removido = true, atualizado_em = now() where id = p_id;
end $$;

-- p_acao: 'visto' | 'confirmar' | 'votar' (com p_voto)
create or replace function mural_responder(p_id uuid, p_acao text, p_voto int[] default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare a portal_mural; me text := portal_meu_email();
begin
  select * into a from portal_mural where id = p_id;
  if a.id is null or not mural_ve(a) then raise exception 'Aviso não encontrado.'; end if;
  insert into portal_mural_respostas(aviso_id, email, visto_em) values (p_id, me, now()) on conflict (aviso_id, email) do nothing;
  if p_acao = 'confirmar' then
    update portal_mural_respostas set confirmado_em = coalesce(confirmado_em, now()) where aviso_id = p_id and email = me;
  elsif p_acao = 'votar' then
    if a.enquete is null then raise exception 'Este aviso não tem enquete.'; end if;
    if p_voto is null or cardinality(p_voto) = 0 then raise exception 'Escolha uma opção.'; end if;
    if not coalesce((a.enquete->>'multipla')::boolean, false) and cardinality(p_voto) > 1 then raise exception 'Escolha só uma opção.'; end if;
    if exists (select 1 from unnest(p_voto) v where v < 0 or v >= jsonb_array_length(a.enquete->'opcoes')) then raise exception 'Opção inválida.'; end if;
    update portal_mural_respostas set voto = p_voto, votado_em = now() where aviso_id = p_id and email = me;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- quem confirmou, quem falta e os votos (só para quem publicou ou pode publicar no setor)
create or replace function mural_detalhe(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare a portal_mural;
begin
  select * into a from portal_mural where id = p_id;
  if a.id is null or not (a.criado_por = portal_meu_email() or mural_pode_setor(a.setor)) then raise exception 'Só quem publicou (ou o supervisor do setor) vê as confirmações.'; end if;
  return jsonb_build_object(
    'pessoas', coalesce((select jsonb_agg(jsonb_build_object('email', d.email, 'nome', d.nome, 'setor', d.setor, 'visto', r.visto_em, 'confirmado', r.confirmado_em, 'voto', r.voto)
        order by (r.confirmado_em is null), d.nome) from mural_destinatarios(a) d left join portal_mural_respostas r on r.aviso_id = a.id and r.email = d.email), '[]'));
end $$;

revoke execute on function mural_meu_setor(), mural_pode_setor(text), mural_pode_algum(), mural_pode(), mural_ve(portal_mural), mural_destinatarios(portal_mural),
  mural_listar(boolean), mural_publicar(jsonb), mural_remover(uuid), mural_responder(uuid, text, int[]), mural_detalhe(uuid) from anon;

-- 16/12: avisos para a empresa toda não vão para quem é só psicólogo da clínica (grupo "psicologos")
-- (migração mural_empresa_sem_psicologos: mural_so_psicologo, mural_ve, mural_destinatarios e mural_avisar; o sino usa a mesma lista)
