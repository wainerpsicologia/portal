-- Integrações › Saúde dos sistemas (integracoes/#saude)
-- Sonda de estabilidade (5 min), medida de uso do banco (1 h) e painel. Permissão: integracoes.saude.
create extension if not exists http with schema extensions;

create table if not exists public.sis_alvos(
  id text primary key, nome text not null, url text not null, descricao text,
  apikey text,               -- só a chave pública (anon), nunca a service role
  ordem int not null default 0, ativo boolean not null default true);
create table if not exists public.sis_sondas(
  id bigint generated always as identity primary key,
  alvo text not null references public.sis_alvos(id), em timestamptz not null default now(),
  ok boolean not null, ms int, status int, erro text);
create index if not exists sis_sondas_alvo_em on public.sis_sondas(alvo, em desc);
create table if not exists public.sis_medidas(
  em timestamptz primary key default now(), banco bigint, wal bigint, arquivos bigint, arquivos_n int,
  conexoes int, req_automacoes bigint, req_pessoas bigint, req_publico bigint, cache_pct numeric);
create table if not exists public.sis_transferencia(
  id bigint generated always as identity primary key, em timestamptz not null default now(), por text,
  gb numeric not null check (gb >= 0), ciclo_ini date not null, ciclo_fim date not null, check (ciclo_fim > ciclo_ini));
alter table public.sis_alvos enable row level security;
alter table public.sis_sondas enable row level security;
alter table public.sis_medidas enable row level security;
alter table public.sis_transferencia enable row level security;
revoke all on public.sis_alvos, public.sis_sondas, public.sis_medidas, public.sis_transferencia from anon, authenticated;

-- resposta mínima para a sonda testar a API + o banco pela internet
create or replace function public.sis_ping() returns text language sql stable set search_path = '' as $$ select 'ok'::text $$;
grant execute on function public.sis_ping() to anon;

create or replace function public.sis_sondar() returns void language plpgsql security definer set search_path = '' as $$
declare a record; r extensions.http_response; t0 timestamptz; v_ok boolean; v_ms int; v_st int; v_er text; i int;
begin
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '10000');
  for a in select * from public.sis_alvos where ativo order by ordem loop
    for i in 1..2 loop   -- segunda tentativa evita alarme falso por oscilação de rede
      v_st := null; v_er := null; t0 := clock_timestamp();
      begin
        r := extensions.http(('GET', a.url,
          case when a.apikey is null then array[]::extensions.http_header[] else array[extensions.http_header('apikey', a.apikey)] end,
          null, null)::extensions.http_request);
        v_st := r.status; v_ok := r.status = 200;
        if not v_ok then v_er := 'Respondeu com o código ' || r.status; end if;
      exception when others then v_ok := false; v_er := left(sqlerrm, 200); end;
      v_ms := extract(epoch from clock_timestamp() - t0) * 1000;
      exit when v_ok;
      if i = 1 then perform pg_sleep(3); end if;
    end loop;
    insert into public.sis_sondas(alvo, em, ok, ms, status, erro) values (a.id, clock_timestamp(), v_ok, v_ms, v_st, v_er);
  end loop;
end $$;

create or replace function public.sis_medir() returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.sis_medidas
  select now(), pg_database_size(current_database()), (select sum(size) from pg_ls_waldir()),
    coalesce((select sum((metadata->>'size')::bigint) from storage.objects), 0), (select count(*) from storage.objects),
    (select count(*) from pg_stat_activity where datname is not null),
    q.a, q.p, q.n,
    (select round(100.0 * blks_hit / nullif(blks_hit + blks_read, 0), 2) from pg_stat_database where datname = current_database())
  from (select coalesce(sum(s.calls) filter (where r.rolname = 'service_role'), 0) a,
               coalesce(sum(s.calls) filter (where r.rolname = 'authenticated'), 0) p,
               coalesce(sum(s.calls) filter (where r.rolname = 'anon'), 0) n
        from extensions.pg_stat_statements s join pg_roles r on r.oid = s.userid where s.query ilike 'with pgrst%') q
  on conflict do nothing;
  delete from public.sis_sondas where em < now() - interval '120 days';
  delete from public.sis_medidas where em < now() - interval '400 days';
end $$;
revoke execute on function public.sis_sondar(), public.sis_medir() from public, anon, authenticated;

create or replace function public.sis_transferencia_salvar(p_gb numeric, p_ini date, p_fim date) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.portal_tem('integracoes.saude') then raise exception 'Sem permissão.'; end if;
  if p_gb is null or p_gb < 0 then raise exception 'Informe o consumo em GB.'; end if;
  if p_ini is null or p_fim is null or p_fim <= p_ini then raise exception 'Confira as datas do ciclo.'; end if;
  insert into public.sis_transferencia(por, gb, ciclo_ini, ciclo_fim) values (public.portal_meu_email(), p_gb, p_ini, p_fim);
end $$;

-- itens de segurança: nivel ok | atencao | critico | info
create or replace function public.sis_seguranca() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare j jsonb := '[]'; v text[]; n int; m int; t timestamptz;
  esperadas text[] := array['cg_inscrever','cg_publico','clin_formulario_cadastro','form_publico','form_responder','inscricao_enviar'];
begin
  select array_agg(relname::text order by relname) into v from pg_class where relkind in ('r','p') and relnamespace = 'public'::regnamespace and not relrowsecurity;
  j := j || jsonb_build_object('id','rls','titulo','Tabelas protegidas por permissão','nivel',case when v is null then 'ok' else 'critico' end,
    'valor',case when v is null then 'Todas' else cardinality(v)||' sem proteção' end,'texto','Toda tabela precisa conferir a permissão de quem lê (RLS). Sem isso, qualquer pessoa com a chave pública leria os dados.','itens',to_jsonb(coalesce(v,'{}')));

  select array_agg(distinct p.tablename::text) into v from pg_policies p
   where p.schemaname='public' and p.cmd in ('SELECT','ALL') and (p.roles && array['anon','public']::name[]) and p.qual = 'true'
     and has_table_privilege('anon', format('%I.%I', p.schemaname, p.tablename), 'select');
  j := j || jsonb_build_object('id','aberta','titulo','Tabelas que abrem sem login','nivel',case when v is null then 'ok' else 'atencao' end,
    'valor',case when v is null then 'Nenhuma' else cardinality(v)::text end,'texto','Tabelas que um visitante sem login consegue ler. O esperado é nenhuma.','itens',to_jsonb(coalesce(v,'{}')));

  select count(*) filter (where not relrowsecurity) into n from pg_class where relkind='r' and relnamespace='public'::regnamespace and relname like 'clin\_%';
  select count(*) into m from pg_namespace where nspname in ('rh','aud') and (has_schema_privilege('anon',oid,'usage') or has_schema_privilege('authenticated',oid,'usage'));
  j := j || jsonb_build_object('id','sigilo','titulo','Dados sigilosos fechados (Clínica e DP)','nivel',case when n+m=0 then 'ok' else 'critico' end,
    'valor',case when n+m=0 then 'Fechados' else 'Verificar' end,'texto','As tabelas da Clínica exigem permissão e as fichas do Departamento Pessoal ficam numa área que nem o site acessa direto.','itens','[]'::jsonb);

  select array_agg(distinct p.proname::text order by p.proname::text) into v from pg_proc p where p.pronamespace='public'::regnamespace and p.prosecdef
    and has_function_privilege('anon', p.oid, 'execute') and p.proname::text <> all(esperadas)
    and not exists (select 1 from pg_depend d where d.objid=p.oid and d.deptype='e');
  j := j || jsonb_build_object('id','funcoes','titulo','Funções abertas ao público','nivel',case when v is null then 'ok' else 'atencao' end,
    'valor',case when v is null then 'Só as dos formulários' else cardinality(v)||' a conferir' end,'texto','Só os formulários públicos (inscrição, cadastro da Clínica, cursos gratuitos e formulários) podem ser chamados sem login.','itens',to_jsonb(coalesce(v,'{}')));

  select array_agg(id::text) into v from storage.buckets where public and id <> 'avatares';
  j := j || jsonb_build_object('id','pastas','titulo','Arquivos privados','nivel',case when v is null then 'ok' else 'critico' end,
    'valor',case when v is null then 'Só fotos de perfil são públicas' else cardinality(v)||' pastas abertas' end,'texto','Holerites, anexos e arquivos do chat precisam de login. Só as fotos de perfil abrem por link.','itens',to_jsonb(coalesce(v,'{}')));

  select last_archived_time into t from pg_stat_archiver;
  j := j || jsonb_build_object('id','copia','titulo','Cópia de segurança contínua','nivel',case when t > now()-interval '1 hour' then 'ok' when t > now()-interval '6 hours' then 'atencao' else 'critico' end,
    'valor',t,'texto','Última vez que o Supabase guardou as mudanças do banco fora do servidor. Para restaurar: Supabase › Database › Backups.','itens','[]'::jsonb);

  select count(*) into n from auth.users; select count(distinct user_id) into m from auth.mfa_factors where status='verified';
  j := j || jsonb_build_object('id','mfa','titulo','Verificação em duas etapas','nivel',case when m >= n then 'ok' else 'atencao' end,
    'valor',m||' de '||n||' pessoas','texto','Sem a segunda etapa, quem descobrir uma senha entra direto. O mais urgente é quem tem acesso total.','itens','[]'::jsonb);

  select array_agg(u.nome order by u.nome) into v from public.portal_usuarios u left join public.portal_grupos g on g.id=u.grupo
   where u.ativo is not false and (coalesce(g.permissoes::text[],'{}') || coalesce(u.permissoes_extras::text[],'{}')) && array['*','config'];
  j := j || jsonb_build_object('id','admins','titulo','Pessoas com acesso total ou às Configurações','nivel','info','valor',coalesce(cardinality(v),0)||' pessoas',
    'texto','Veem todos os setores ou podem criar usuários e mudar permissões. Confira se todas ainda precisam.','itens',to_jsonb(coalesce(v,'{}')));

  select array_agg(coalesce(p.nome,u.email::text) order by coalesce(p.nome,u.email::text)) into v from auth.users u left join public.portal_usuarios p on lower(p.email)=lower(u.email) where p.email is null or p.ativo is false;
  j := j || jsonb_build_object('id','orfaos','titulo','Logins de quem não está mais ativo','nivel',case when v is null then 'ok' else 'atencao' end,
    'valor',case when v is null then 'Nenhum' else cardinality(v)::text end,'texto','Logins sem cadastro ou de pessoas desativadas, que devem ser apagados.','itens',to_jsonb(coalesce(v,'{}')));

  select array_agg(coalesce(p.nome,u.email::text) order by coalesce(p.nome,u.email::text)) into v from auth.users u join public.portal_usuarios p on lower(p.email)=lower(u.email)
   where p.ativo is not false and coalesce(u.last_sign_in_at, u.created_at) < now()-interval '30 days';
  j := j || jsonb_build_object('id','parados','titulo','Logins sem uso há mais de 30 dias','nivel',case when v is null then 'ok' else 'atencao' end,
    'valor',case when v is null then 'Nenhum' else cardinality(v)::text end,'texto','Conta parada é porta esquecida aberta. Vale confirmar se a pessoa ainda precisa.','itens',to_jsonb(coalesce(v,'{}')));

  select count(*) into n from pg_proc p where p.pronamespace='public'::regnamespace and p.prokind='f' and not exists (select 1 from unnest(coalesce(p.proconfig,'{}')) c where c like 'search_path=%')
    and not exists (select 1 from pg_depend d where d.objid=p.oid and d.deptype='e');
  j := j || jsonb_build_object('id','caminho','titulo','Funções com ajuste técnico pendente','nivel',case when n=0 then 'ok' else 'atencao' end,'valor',n||' funções',
    'texto','Recomendação do Supabase (fixar o search_path). Risco baixo, mas convém corrigir aos poucos.','itens','[]'::jsonb);
  return j;
end $$;
revoke execute on function public.sis_seguranca() from public, anon, authenticated;

create or replace function public.sis_painel(p_dias int default 1) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare d int := case when p_dias in (1,7,30) then p_dias else 1 end; ini timestamptz; g text; fds boolean := extract(isodow from now() at time zone 'America/Sao_Paulo') in (6,7,1);
begin
  if not public.portal_tem('integracoes.saude') then raise exception 'Sem permissão para ver a saúde dos sistemas.'; end if;
  g := case when d = 1 then 'hour' else 'day' end;
  ini := case when d = 1 then date_trunc('hour', now()) - interval '23 hours'
         else (date_trunc('day', now() at time zone 'America/Sao_Paulo') - make_interval(days => d-1)) at time zone 'America/Sao_Paulo' end;
  return jsonb_build_object(
   'agora', now(), 'dias', d, 'inicio', ini, 'grao', g,
   'desde', (select min(em) from public.sis_sondas),
   'servicos', (select jsonb_agg(x order by x.ordem) from (
      select a.id, a.nome, a.descricao, a.ordem, u.ok, u.ms, u.em, u.erro, t.n, t.bons, t.media,
        (select jsonb_agg(b order by b.t) from (
           select date_trunc(g, s.em, 'America/Sao_Paulo') t, count(*) n, count(*) filter (where s.ok) ok, round(avg(s.ms) filter (where s.ok)) ms
           from public.sis_sondas s where s.alvo=a.id and s.em>=ini group by 1) b) baldes
      from public.sis_alvos a
      left join lateral (select s.* from public.sis_sondas s where s.alvo=a.id order by s.em desc limit 1) u on true
      left join lateral (select count(*) n, count(*) filter (where s.ok) bons, round(avg(s.ms) filter (where s.ok)) media from public.sis_sondas s where s.alvo=a.id and s.em>=ini) t on true
      where a.ativo) x),
   'quedas', (select coalesce(jsonb_agg(x order by x.ini desc), '[]') from (
      select nome, min(em) ini, max(em) ult, (array_agg(prox order by em desc))[1] fim, max(erro) erro from (
        select s.*, a.nome, lead(s.em) over w prox, count(*) filter (where s.ok) over (partition by s.alvo order by s.em) grp
        from public.sis_sondas s join public.sis_alvos a on a.id=s.alvo where s.em>=now()-make_interval(days=>greatest(d,7)) window w as (partition by s.alvo order by s.em)) z
      where not ok group by alvo, nome, grp
      union all
      select 'Medição parada (o próprio Supabase pode ter ficado fora)', em, em, prox, null from (
        select em, lead(em) over (order by em) prox from public.sis_sondas where alvo='supabase' and em>=now()-make_interval(days=>greatest(d,7))) z where prox-em > interval '16 minutes'
      order by 2 desc limit 30) x),
   'uso', jsonb_build_object('banco', pg_database_size(current_database()), 'wal', (select sum(size) from pg_ls_waldir()),
      'arquivos', coalesce((select sum((metadata->>'size')::bigint) from storage.objects),0), 'arquivos_n', (select count(*) from storage.objects),
      'conexoes', (select count(*) from pg_stat_activity where datname is not null), 'conexoes_max', current_setting('max_connections')::int,
      'cache', (select round(100.0*blks_hit/nullif(blks_hit+blks_read,0),1) from pg_stat_database where datname=current_database())),
   'medidas', (select coalesce(jsonb_agg(x order by x.t), '[]') from (
      select date_trunc(g, em, 'America/Sao_Paulo') t, max(banco) banco, max(conexoes) conexoes, sum(da) automacoes, sum(dp) pessoas, sum(dn) publico from (
        select em, banco, conexoes, greatest(req_automacoes-lag(req_automacoes) over w,0) da, greatest(req_pessoas-lag(req_pessoas) over w,0) dp, greatest(req_publico-lag(req_publico) over w,0) dn
        from public.sis_medidas where em>=ini-interval '1 hour' window w as (order by em)) m where em>=ini group by 1) x),
   'crescimento', (select jsonb_build_object('de', a.em, 'bytes', pg_database_size(current_database())-a.banco) from public.sis_medidas a where a.em>=now()-interval '30 days' order by a.em limit 1),
   'tabelas', (select jsonb_agg(x) from (select n.nspname esquema, c.relname nome, pg_total_relation_size(c.oid) bytes, greatest(c.reltuples,0)::bigint linhas
      from pg_class c join pg_namespace n on n.oid=c.relnamespace where c.relkind in ('r','m') order by 3 desc limit 15) x),
   'consultas', (select jsonb_agg(x) from (select o nome, papel, sum(calls) vezes, round((sum(total_exec_time)/1000)::numeric) seg, round((sum(total_exec_time)/nullif(sum(calls),0))::numeric) media from (
        select coalesce(substring(s.query from 'FROM \(SELECT "public"\."([^"]+)"'), substring(s.query from 'LATERAL \(SELECT "public"\."([^"]+)"'), substring(s.query from '"public"\."([^"]+)"')) o,
          r.rolname::text papel, s.calls, s.total_exec_time from extensions.pg_stat_statements s join pg_roles r on r.oid=s.userid
        where s.query ilike 'with pgrst%' and r.rolname in ('service_role','authenticated','anon')) q where o is not null group by 1,2 order by 4 desc limit 12) x),
   'consultas_desde', (select stats_reset from extensions.pg_stat_statements_info),
   'dados', (select jsonb_agg(jsonb_build_object('nome',nome,'em',em,'limite',lim,'cada',cada,'ok',coalesce(em > now()-make_interval(mins=>lim),false)) order by ord) from (values
      (1,'Leads e Controle do Bot','2 min',(select conferido_em from public.mkt_espelho_meta where fonte='dist'),15),
      (2,'Painel de Marketing','10 min',(select conferido_em from public.mkt_espelho_meta where fonte='dia'),40),
      (3,'Google Agenda','15 min',(select max(atualizado_em) from public.agenda_externa),60),
      (4,'Moodle: cursos e coortes','1 h',(select rodou_em from public.moodle_sync where parte='cursos'),130),
      (5,'Moodle: inscrições','1 h',(select rodou_em from public.moodle_sync where parte='inscricoes'),130),
      (6,'Moodle: últimos acessos','1 dia',(select rodou_em from public.moodle_sync where parte='acessos'),1800),
      (7,'Caixa e Omie','1 h, dias úteis',(select max(atualizado_em) from public.fin_espelho),case when fds then 4500 else 1500 end),
      (8,'Score dos alunos','1 dia',(select max(calculado_em) from public.aluno_indicadores_cache),1800)) f(ord,nome,cada,em,lim)),
   'rotinas', (select jsonb_agg(x order by x.nome) from (select j.jobname nome, j.active ativa, count(r.*) n, count(*) filter (where r.status='failed') falhas, max(r.start_time) ultima,
        (array_agg(r.status order by r.start_time desc))[1] situacao
      from cron.job j left join cron.job_run_details r on r.jobid=j.jobid and r.start_time>=ini group by j.jobid, j.jobname, j.active) x),
   'erros', (select coalesce(jsonb_agg(x order by x.t),'[]') from (select date_trunc(g,"DataHora",'America/Sao_Paulo') t, count(*) filter (where "Severidade"='ERRO') erros, count(*) filter (where "Severidade"='PENDENCIA') pendencias, count(*) filter (where "Severidade"='SUCESSO') certos
      from public.erros_automacoes where "DataHora">=ini and coalesce("ModoTeste",'NAO') not in ('SIM','true') group by 1) x),
   'erros_abertos', (select count(*) from public.erros_automacoes where "Severidade"='ERRO' and "Tratamento"='PENDENTE'),
   'transferencia', (select to_jsonb(t) from public.sis_transferencia t order by em desc limit 1),
   'seguranca', public.sis_seguranca());
end $$;
revoke execute on function public.sis_painel(int), public.sis_transferencia_salvar(numeric,date,date) from public, anon;
grant execute on function public.sis_painel(int), public.sis_transferencia_salvar(numeric,date,date) to authenticated;

insert into public.sis_alvos(id,nome,url,descricao,ordem) values
 ('cora','CORA Wainer','https://cora.wainerpsicologia.com.br/','O site que a equipe usa',1),
 ('supabase','Supabase','https://udrkosneptkoidnxyqjx.supabase.co/rest/v1/rpc/sis_ping','Banco de dados e login',2),
 ('n8n','n8n','https://wainer.vps-kinghost.net/healthz','Onde rodam as automações',3),
 ('moodle','Moodle','https://wainerpsicologiaead.com.br/login/index.php','Ambiente de aulas dos alunos',4)
on conflict (id) do nothing;
-- a sonda do Supabase usa a chave pública do config.js:
-- update public.sis_alvos set apikey = '<chave anon do config.js>' where id = 'supabase';

select cron.schedule('sis-sondar', '*/5 * * * *', 'select public.sis_sondar()');
select cron.schedule('sis-medir', '2 * * * *', 'select public.sis_medir()');
notify pgrst, 'reload schema';
