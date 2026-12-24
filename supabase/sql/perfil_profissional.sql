-- Minha área › Meu perfil (minha/perfil.js) e Departamento Pessoal › Fichas e holerites (dp/fichas.js).
-- Dados no schema "rh", que NÃO é exposto pela API: ninguém lê as tabelas direto, só pelas funções rh_* abaixo.
-- Quem vê: a própria pessoa, o Departamento Pessoal e a Diretoria (av_gestao()). Supervisor, config e "*" não abrem.
-- Só tem perfil quem tem linha em rh.fichas. ficticio = true: dados de exemplo; a própria pessoa pode testar o lado do DP nela mesma.
create schema if not exists rh;
revoke all on schema rh from public, anon, authenticated;

create table rh.fichas (
  email text primary key check (email = lower(email)),
  ficticio boolean not null default false,
  cargo text, vinculo text, jornada text, local_trabalho text,
  admissao date, salario numeric(12,2) check (salario >= 0),
  -- informações pessoais (só a própria pessoa edita)
  nome_completo text, nascimento date, telefone text, email_pessoal text,
  cep text, rua text, numero text, complemento text, bairro text, cidade text, uf text,
  emergencia_nome text, emergencia_parentesco text, emergencia_telefone text,
  pessoal_em timestamptz, criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now()
);
create table rh.linha_tempo (
  id uuid primary key default gen_random_uuid(),
  pessoa text not null references rh.fichas(email) on delete cascade,
  data date not null, tipo text not null check (tipo in ('Admissão','Promoção','Mudança de setor','Reajuste','Formação','Reconhecimento','Outro')),
  titulo text not null, descricao text, salario numeric(12,2) check (salario >= 0),
  criado_por text, criado_em timestamptz not null default now()
);
create index on rh.linha_tempo(pessoa, data);
create table rh.ferias_periodos (
  id uuid primary key default gen_random_uuid(),
  pessoa text not null references rh.fichas(email) on delete cascade,
  inicio date not null, fim date not null, limite date not null, dias_direito int not null default 30,
  unique (pessoa, inicio)
);
create table rh.ferias (
  id uuid primary key default gen_random_uuid(),
  periodo_id uuid not null references rh.ferias_periodos(id) on delete cascade,
  pessoa text not null references rh.fichas(email) on delete cascade,
  inicio date not null, dias int not null check (dias between 5 and 30),
  fim date generated always as (inicio + dias - 1) stored,
  status text not null default 'Solicitada' check (status in ('Solicitada','Aprovada','Recusada','Cancelada')),
  observacao text, resposta text, pedido_em timestamptz not null default now(), decidido_por text, decidido_em timestamptz
);
create index on rh.ferias(pessoa, inicio);
create index on rh.ferias(periodo_id);
create table rh.holerites (
  id uuid primary key default gen_random_uuid(),
  pessoa text not null references rh.fichas(email) on delete cascade,
  competencia date not null, tipo text not null default 'Mensal' check (tipo in ('Mensal','Adiantamento','13º salário','Férias','Outro')),
  arquivo text not null, nome_arquivo text, hash text not null check (hash ~ '^[0-9a-f]{64}$'),
  exemplo boolean not null default false,
  enviado_por text, enviado_em timestamptz not null default now(),
  assinado_em timestamptz, assinado_nome text, assinado_ip text, assinado_aparelho text
);
create index on rh.holerites(pessoa, competencia desc);
create index on rh.holerites(arquivo);
create table rh.registro (
  id bigint generated always as identity primary key,
  quando timestamptz not null default now(), quem text not null, pessoa text not null, acao text not null
);
create index on rh.registro(pessoa, quando desc);
do $$ declare t text; begin
  foreach t in array array['fichas','linha_tempo','ferias_periodos','ferias','holerites','registro'] loop
    execute format('alter table rh.%I enable row level security', t);
    execute format('revoke all on rh.%I from public, anon, authenticated', t);
  end loop;
end $$;

-- ---------- regras ----------
create or replace function rh_pode_ver(p_email text) returns boolean language sql stable security definer set search_path = '' as $$
  select public.portal_ativo() and exists (select 1 from rh.fichas f where f.email = lower(p_email))
     and (lower(p_email) = public.portal_meu_email() or public.av_gestao());
$$;
create or replace function rh_pode_gerir(p_email text) returns boolean language sql stable security definer set search_path = '' as $$
  select public.portal_ativo() and exists (select 1 from rh.fichas f where f.email = lower(p_email)
     and (public.av_gestao() or (f.ficticio and f.email = public.portal_meu_email())));
$$;
create or replace function rh_registrar(p_pessoa text, p_acao text) returns void language sql security definer set search_path = '' as $$
  insert into rh.registro(quem, pessoa, acao) values (public.portal_meu_email(), lower(p_pessoa), p_acao);
$$;
-- avisa o DP (quem recebe chamados); perfil fictício não incomoda ninguém
create or replace function rh_avisar_dp(p_pessoa text, p_titulo text, p_texto text) returns void language sql security definer set search_path = '' as $$
  insert into public.portal_notificacoes(para, de, titulo, texto, link)
  select m.email, public.portal_meu_email(), p_titulo, p_texto, 'dp/#fichas/' || lower(p_pessoa)
    from public.dp_membros m where m.recebe_chamados and m.email <> public.portal_meu_email()
     and exists (select 1 from rh.fichas f where f.email = lower(p_pessoa) and not f.ficticio);
$$;

create or replace function rh_ficha_json(p_email text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'ficha', to_jsonb(f) || jsonb_build_object('nome', u.nome, 'foto_url', u.foto_url, 'setor', u.setor),
    'linha', coalesce((select jsonb_agg(to_jsonb(l) - 'criado_por' order by l.data desc, l.criado_em desc) from rh.linha_tempo l where l.pessoa = f.email), '[]'),
    'periodos', coalesce((select jsonb_agg(to_jsonb(p) || jsonb_build_object('usados', coalesce((select sum(x.dias) from rh.ferias x where x.periodo_id = p.id and x.status in ('Aprovada','Solicitada')), 0)) order by p.inicio desc) from rh.ferias_periodos p where p.pessoa = f.email), '[]'),
    'ferias', coalesce((select jsonb_agg(to_jsonb(x) order by x.inicio desc) from rh.ferias x where x.pessoa = f.email), '[]'),
    'holerites', coalesce((select jsonb_agg(to_jsonb(h) order by h.competencia desc, h.enviado_em desc) from rh.holerites h where h.pessoa = f.email), '[]'),
    'supervisores', coalesce((select jsonb_agg(jsonb_build_object('email', s, 'nome', us.nome, 'cargo', us.cargo, 'foto_url', us.foto_url)) from unnest(public.portal_supervisores_de(f.email)) s left join public.portal_usuarios us on lower(us.email) = s), '[]'),
    'colegas', coalesce((select jsonb_agg(jsonb_build_object('email', lower(c.email), 'nome', c.nome, 'cargo', c.cargo, 'foto_url', c.foto_url) order by c.nome)
        from public.portal_usuarios c where c.setor = u.setor and c.ativo is not false and lower(c.email) <> f.email
         and lower(c.email) not like 'sistemas@%' and lower(c.email) not like 'mkt@%' and coalesce(c.nome, '') not ilike '%(conta)%'), '[]'))
  from rh.fichas f left join public.portal_usuarios u on lower(u.email) = f.email where f.email = lower(p_email);
$$;

-- ---------- a própria pessoa ----------
create or replace function rh_meu_perfil() returns jsonb language sql stable security definer set search_path = '' as $$
  select public.rh_ficha_json(public.portal_meu_email()) where public.rh_pode_ver(public.portal_meu_email());
$$;
create or replace function rh_pessoal_salvar(p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare v_eu text := public.portal_meu_email(); g text;
begin
  if not public.rh_pode_ver(v_eu) then raise exception 'O seu perfil ainda não foi aberto.'; end if;
  if length(p::text) > 6000 then raise exception 'Texto longo demais.'; end if;
  if coalesce(p->>'cep','') <> '' and regexp_replace(p->>'cep','\D','','g') !~ '^\d{8}$' then raise exception 'O CEP precisa ter 8 números.'; end if;
  if coalesce(p->>'email_pessoal','') <> '' and p->>'email_pessoal' !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Confira o e-mail pessoal.'; end if;
  if nullif(p->>'nascimento','')::date > current_date then raise exception 'Confira a data de nascimento.'; end if;
  update rh.fichas set
    nome_completo = nullif(trim(p->>'nome_completo'),''), nascimento = nullif(p->>'nascimento','')::date,
    telefone = nullif(trim(p->>'telefone'),''), email_pessoal = nullif(lower(trim(p->>'email_pessoal')),''),
    cep = nullif(regexp_replace(coalesce(p->>'cep',''),'\D','','g'),''), rua = nullif(trim(p->>'rua'),''), numero = nullif(trim(p->>'numero'),''),
    complemento = nullif(trim(p->>'complemento'),''), bairro = nullif(trim(p->>'bairro'),''), cidade = nullif(trim(p->>'cidade'),''), uf = nullif(upper(trim(p->>'uf')),''),
    emergencia_nome = nullif(trim(p->>'emergencia_nome'),''), emergencia_parentesco = nullif(trim(p->>'emergencia_parentesco'),''), emergencia_telefone = nullif(trim(p->>'emergencia_telefone'),''),
    pessoal_em = now(), atualizado_em = now() where email = v_eu;
  perform public.rh_registrar(v_eu, 'atualizou as informações pessoais');
  select coalesce(nome, email) into g from public.portal_usuarios where lower(email) = v_eu;
  perform public.rh_avisar_dp(v_eu, 'Dados pessoais atualizados', g || ' atualizou as informações pessoais.');
end $$;
create or replace function rh_ferias_pedir(p_periodo uuid, p_inicio date, p_dias int, p_obs text default null) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_eu text := public.portal_meu_email(); per rh.ferias_periodos; v_us int; v_id uuid; g text;
begin
  if not public.rh_pode_ver(v_eu) then raise exception 'O seu perfil ainda não foi aberto.'; end if;
  select * into per from rh.ferias_periodos where id = p_periodo and pessoa = v_eu for update;
  if not found then raise exception 'Escolha o período das férias.'; end if;
  if per.fim >= current_date then raise exception 'Este período ainda não fechou: as férias dele só abrem depois de %.', to_char(per.fim, 'DD/MM/YYYY'); end if;
  if p_inicio is null or p_inicio <= current_date then raise exception 'Escolha uma data de início futura.'; end if;
  if p_dias is null or p_dias not between 5 and 30 then raise exception 'Cada parte das férias precisa ter de 5 a 30 dias.'; end if;
  if p_inicio + p_dias - 1 > per.limite then raise exception 'As férias deste período precisam terminar até %.', to_char(per.limite, 'DD/MM/YYYY'); end if;
  select coalesce(sum(dias),0) into v_us from rh.ferias where periodo_id = per.id and status in ('Aprovada','Solicitada');
  if v_us + p_dias > per.dias_direito then raise exception 'Restam % dias neste período.', per.dias_direito - v_us; end if;
  if exists (select 1 from rh.ferias where pessoa = v_eu and status in ('Aprovada','Solicitada') and inicio <= p_inicio + p_dias - 1 and fim >= p_inicio) then raise exception 'Já existem férias marcadas nestas datas.'; end if;
  insert into rh.ferias(periodo_id, pessoa, inicio, dias, observacao) values (per.id, v_eu, p_inicio, p_dias, nullif(left(trim(p_obs),500),'')) returning id into v_id;
  perform public.rh_registrar(v_eu, 'pediu férias');
  select coalesce(nome, email) into g from public.portal_usuarios where lower(email) = v_eu;
  perform public.rh_avisar_dp(v_eu, 'Pedido de férias', g || ' pediu ' || p_dias || ' dias a partir de ' || to_char(p_inicio,'DD/MM/YYYY') || '.');
  return v_id;
end $$;
create or replace function rh_ferias_cancelar(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.portal_ativo() then raise exception 'Sem acesso ao CORA Wainer.'; end if;
  update rh.ferias set status = 'Cancelada' where id = p_id and pessoa = public.portal_meu_email() and status = 'Solicitada';
  if not found then raise exception 'Só dá para cancelar um pedido que ainda não foi respondido.'; end if;
  perform public.rh_registrar(public.portal_meu_email(), 'cancelou um pedido de férias');
end $$;
-- p_hash: SHA-256 do arquivo que a pessoa abriu; precisa ser o mesmo que o DP enviou
create or replace function rh_holerite_assinar(p_id uuid, p_nome text, p_hash text) returns timestamptz language plpgsql security definer set search_path = '' as $$
declare v_eu text := public.portal_meu_email(); h rh.holerites; cab jsonb := coalesce(nullif(current_setting('request.headers', true),''),'{}')::jsonb; v_em timestamptz := now(); g text;
begin
  if not public.portal_ativo() then raise exception 'Sem acesso ao CORA Wainer.'; end if;
  select * into h from rh.holerites where id = p_id and pessoa = v_eu for update;
  if not found then raise exception 'Holerite não encontrado.'; end if;
  if h.assinado_em is not null then raise exception 'Este holerite já foi assinado.'; end if;
  if length(trim(coalesce(p_nome,''))) < 5 then raise exception 'Escreva o seu nome completo.'; end if;
  if lower(coalesce(p_hash,'')) <> h.hash then raise exception 'O arquivo aberto não é o mesmo que foi enviado. Avise o Departamento Pessoal.'; end if;
  update rh.holerites set assinado_em = v_em, assinado_nome = left(trim(p_nome),160),
    assinado_ip = nullif(trim(split_part(coalesce(cab->>'x-forwarded-for',''),',',1)),''), assinado_aparelho = left(cab->>'user-agent',300) where id = p_id;
  perform public.rh_registrar(v_eu, 'assinou o holerite ' || to_char(h.competencia,'MM/YYYY'));
  select coalesce(nome, email) into g from public.portal_usuarios where lower(email) = v_eu;
  perform public.rh_avisar_dp(v_eu, 'Holerite assinado', g || ' assinou o holerite de ' || to_char(h.competencia,'MM/YYYY') || '.');
  return v_em;
end $$;

-- ---------- Departamento Pessoal ----------
create or replace function rh_dp_listar() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('email', f.email, 'nome', u.nome, 'foto_url', u.foto_url, 'setor', u.setor, 'cargo', f.cargo, 'ficticio', f.ficticio,
      'a_assinar', (select count(*) from rh.holerites h where h.pessoa = f.email and h.assinado_em is null),
      'ferias_pedidas', (select count(*) from rh.ferias x where x.pessoa = f.email and x.status = 'Solicitada'),
      'pessoal_em', f.pessoal_em) order by u.nome), '[]')
  from rh.fichas f left join public.portal_usuarios u on lower(u.email) = f.email where public.rh_pode_gerir(f.email);
$$;
create or replace function rh_dp_ficha(p_email text) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.rh_pode_gerir(p_email) then raise exception 'Só o Departamento Pessoal e a Diretoria abrem esta ficha.'; end if;
  if lower(p_email) <> public.portal_meu_email() then perform public.rh_registrar(p_email, 'abriu a ficha'); end if;
  return public.rh_ficha_json(p_email) || jsonb_build_object('gestao', public.av_gestao(),
    'registro', coalesce((select jsonb_agg(to_jsonb(r)) from (select r.quando, coalesce(u.nome, r.quem) quem, r.acao from rh.registro r left join public.portal_usuarios u on lower(u.email) = r.quem where r.pessoa = lower(p_email) order by r.quando desc limit 30) r), '[]'));
end $$;
create or replace function rh_dp_vinculo_salvar(p_email text, p jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.rh_pode_gerir(p_email) then raise exception 'Só o Departamento Pessoal e a Diretoria mudam estes dados.'; end if;
  update rh.fichas set cargo = nullif(trim(p->>'cargo'),''), vinculo = nullif(trim(p->>'vinculo'),''), jornada = nullif(trim(p->>'jornada'),''),
    local_trabalho = nullif(trim(p->>'local_trabalho'),''), admissao = nullif(p->>'admissao','')::date, salario = nullif(p->>'salario','')::numeric, atualizado_em = now()
   where email = lower(p_email);
  perform public.rh_registrar(p_email, 'mudou cargo, admissão ou salário');
end $$;
create or replace function rh_dp_linha_salvar(p_email text, p jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not public.rh_pode_gerir(p_email) then raise exception 'Só o Departamento Pessoal e a Diretoria mudam a linha do tempo.'; end if;
  if nullif(trim(p->>'titulo'),'') is null or nullif(p->>'data','') is null then raise exception 'Preencha a data e o título.'; end if;
  insert into rh.linha_tempo(pessoa, data, tipo, titulo, descricao, salario, criado_por)
  values (lower(p_email), (p->>'data')::date, coalesce(nullif(p->>'tipo',''),'Outro'), left(trim(p->>'titulo'),160), nullif(left(trim(p->>'descricao'),600),''), nullif(p->>'salario','')::numeric, public.portal_meu_email()) returning id into v_id;
  perform public.rh_registrar(p_email, 'incluiu um marco na linha do tempo');
  return v_id;
end $$;
create or replace function rh_dp_linha_excluir(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v_p text;
begin
  select pessoa into v_p from rh.linha_tempo where id = p_id;
  if v_p is null or not public.rh_pode_gerir(v_p) then raise exception 'Só o Departamento Pessoal e a Diretoria mudam a linha do tempo.'; end if;
  delete from rh.linha_tempo where id = p_id;
  perform public.rh_registrar(v_p, 'excluiu um marco da linha do tempo');
end $$;
create or replace function rh_dp_ferias_decidir(p_id uuid, p_aprovar boolean, p_resposta text default null) returns void language plpgsql security definer set search_path = '' as $$
declare x rh.ferias;
begin
  select * into x from rh.ferias where id = p_id for update;
  if not found or not public.rh_pode_gerir(x.pessoa) then raise exception 'Só o Departamento Pessoal e a Diretoria respondem férias.'; end if;
  if x.status <> 'Solicitada' then raise exception 'Este pedido já foi respondido.'; end if;
  update rh.ferias set status = case when p_aprovar then 'Aprovada' else 'Recusada' end, resposta = nullif(left(trim(p_resposta),500),''), decidido_por = public.portal_meu_email(), decidido_em = now() where id = p_id;
  perform public.rh_registrar(x.pessoa, case when p_aprovar then 'aprovou férias' else 'recusou férias' end);
  insert into public.portal_notificacoes(para, de, titulo, texto, link)
  values (x.pessoa, public.portal_meu_email(), case when p_aprovar then 'Férias aprovadas' else 'Pedido de férias recusado' end, 'Início em ' || to_char(x.inicio,'DD/MM/YYYY') || ', ' || x.dias || ' dias.', 'minha/#perfil/ferias');
end $$;
-- chamada depois de subir o PDF no bucket privado "holerites" (caminho: <e-mail>/<arquivo>)
create or replace function rh_dp_holerite_salvar(p_email text, p_competencia date, p_tipo text, p_arquivo text, p_nome text, p_hash text) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not public.rh_pode_gerir(p_email) then raise exception 'Só o Departamento Pessoal e a Diretoria enviam holerites.'; end if;
  if split_part(p_arquivo,'/',1) <> lower(p_email) or not exists (select 1 from storage.objects o where o.bucket_id = 'holerites' and o.name = p_arquivo) then raise exception 'O arquivo não chegou. Envie de novo.'; end if;
  insert into rh.holerites(pessoa, competencia, tipo, arquivo, nome_arquivo, hash, enviado_por)
  values (lower(p_email), date_trunc('month', p_competencia)::date, coalesce(nullif(p_tipo,''),'Mensal'), p_arquivo, left(p_nome,200), lower(p_hash), public.portal_meu_email()) returning id into v_id;
  perform public.rh_registrar(p_email, 'enviou o holerite ' || to_char(p_competencia,'MM/YYYY'));
  insert into public.portal_notificacoes(para, de, titulo, texto, link)
  values (lower(p_email), public.portal_meu_email(), 'Holerite disponível', 'O holerite de ' || to_char(p_competencia,'MM/YYYY') || ' está pronto para você ver e assinar.', 'minha/#perfil/holerites');
  return v_id;
end $$;
create or replace function rh_dp_holerite_excluir(p_id uuid) returns text language plpgsql security definer set search_path = '' as $$
declare h rh.holerites;
begin
  select * into h from rh.holerites where id = p_id for update;
  if not found or not public.rh_pode_gerir(h.pessoa) then raise exception 'Só o Departamento Pessoal e a Diretoria excluem holerites.'; end if;
  if h.assinado_em is not null then raise exception 'Holerite assinado não pode ser excluído.'; end if;
  delete from rh.holerites where id = p_id;
  perform public.rh_registrar(h.pessoa, 'excluiu o holerite ' || to_char(h.competencia,'MM/YYYY') || ' (sem assinatura)');
  return case when h.exemplo then null else h.arquivo end;
end $$;
-- arquivo sem linha em rh.holerites pode ser apagado (envio que falhou ou holerite excluído); com linha, nunca
create or replace function rh_arquivo_solto(p_nome text) returns boolean language sql stable security definer set search_path = '' as $$
  select public.rh_pode_gerir(split_part(p_nome,'/',1)) and not exists (select 1 from rh.holerites h where h.arquivo = p_nome);
$$;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types) values ('holerites','holerites',false,10485760,array['application/pdf']);
create policy holerites_ver on storage.objects for select to authenticated using (bucket_id = 'holerites' and (select public.rh_pode_ver(split_part(name,'/',1))));
create policy holerites_enviar on storage.objects for insert to authenticated with check (bucket_id = 'holerites' and public.rh_pode_gerir(split_part(name,'/',1)));
create policy holerites_apagar on storage.objects for delete to authenticated using (bucket_id = 'holerites' and public.rh_arquivo_solto(name));

-- menu: "Meu perfil" só aparece para quem tem ficha
create or replace function public.minha_area_info() returns jsonb language sql stable security definer set search_path to 'public' as $function$
  with eu as (select portal_meu_email() e)
  select jsonb_build_object(
    'feedbacks', fb_aplica((select e from eu)),
    'supervisores', coalesce((select jsonb_agg(jsonb_build_object('email', s, 'nome', u.nome, 'foto_url', u.foto_url) order by s)
                              from unnest(portal_supervisores_de((select e from eu))) s left join portal_usuarios u on lower(u.email) = s), '[]'),
    'equipe', exists (select 1 from portal_usuarios u where u.ativo is not false and lower(u.email) <> (select e from eu) and fb_sou_supervisor(lower(u.email))),
    'avaliacao', exists (select 1 from av_participantes p join av_ciclos c on c.id = p.ciclo_id where p.pessoa = (select e from eu) and c.situacao <> 'preparacao'),
    'av_equipe', exists (select 1 from av_participantes p join av_ciclos c on c.id = p.ciclo_id where c.situacao <> 'preparacao' and p.pessoa <> (select e from eu) and fb_sou_supervisor(p.pessoa)),
    'dp', av_gestao(),
    'perfil', rh_pode_ver((select e from eu))
  ) where portal_ativo();
$function$;

do $$ declare f text; begin
  for f in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'rh\_%' loop
    execute 'revoke execute on function ' || f || ' from public, anon, authenticated, service_role';
  end loop;
  for f in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in
    ('rh_pode_ver','rh_pode_gerir','rh_arquivo_solto','rh_meu_perfil','rh_pessoal_salvar','rh_ferias_pedir','rh_ferias_cancelar','rh_holerite_assinar',
     'rh_dp_listar','rh_dp_ficha','rh_dp_vinculo_salvar','rh_dp_linha_salvar','rh_dp_linha_excluir','rh_dp_ferias_decidir','rh_dp_holerite_salvar','rh_dp_holerite_excluir') loop
    execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
end $$;
