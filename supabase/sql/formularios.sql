-- Formulários (Configurações gerais › Formulários): criar, enviar e ligar as respostas aos cadastros.
-- Público (anon) só chama form_publico e form_responder. Todo o resto exige config; base Paciente exige também Clínica › Pacientes.

create table if not exists formularios_campos_sistema (
  id text primary key, base text not null check (base in ('aluno','paciente','pipedrive')),
  rotulo text not null, tipo text not null, coluna text, ordem int not null default 0);
insert into formularios_campos_sistema(id, base, rotulo, tipo, coluna, ordem) values
 ('aluno.nome','aluno','Nome completo','texto','NomeCompleto',1),
 ('aluno.cpf','aluno','CPF','cpf','CPF',2),
 ('aluno.nascimento','aluno','Data de nascimento','data','DataNasc',3),
 ('aluno.rg','aluno','RG','texto','RG',4),
 ('aluno.sexo','aluno','Gênero','escolha','Sexo',5),
 ('aluno.estado_civil','aluno','Estado civil','escolha','EstCivil',6),
 ('aluno.email','aluno','E-mail','email','Email',7),
 ('aluno.telefone','aluno','Celular','telefone','Telefone',8),
 ('aluno.telefone2','aluno','Telefone 2','telefone','Telefone 2',9),
 ('aluno.cep','aluno','CEP','cep','CEP',10),
 ('aluno.rua','aluno','Rua','texto','Endereço',11),
 ('aluno.numero','aluno','Número','texto','Número',12),
 ('aluno.complemento','aluno','Complemento','texto','Complemento',13),
 ('aluno.bairro','aluno','Bairro','texto','Bairro',14),
 ('aluno.cidade','aluno','Cidade','texto','Cidade',15),
 ('aluno.uf','aluno','Estado (UF)','uf','Estado',16),
 ('aluno.pais','aluno','País','texto','País',17),
 ('pipedrive.crp','pipedrive','CRP','texto',null,30),
 ('pipedrive.formacao','pipedrive','Formação','escolha',null,31),
 ('paciente.nome','paciente','Nome completo','texto','nome',1),
 ('paciente.cpf','paciente','CPF','cpf','cpf',2),
 ('paciente.nascimento','paciente','Data de nascimento','data','nascimento',3),
 ('paciente.whatsapp','paciente','WhatsApp','telefone','whatsapp',4),
 ('paciente.telefone','paciente','Telefone','telefone','telefone',5),
 ('paciente.email','paciente','E-mail','email','email',6),
 ('paciente.responsavel','paciente','Responsável','texto','responsavel',7),
 ('paciente.tel_responsavel','paciente','Telefone do responsável','telefone','tel_responsavel',8),
 ('paciente.cep','paciente','CEP','cep','cep',9),
 ('paciente.rua','paciente','Rua','texto',null,10),
 ('paciente.numero','paciente','Número','texto',null,11),
 ('paciente.complemento','paciente','Complemento','texto',null,12),
 ('paciente.bairro','paciente','Bairro','texto',null,13),
 ('paciente.endereco','paciente','Endereço completo (uma linha)','texto','endereco',14),
 ('paciente.cidade','paciente','Cidade','texto','cidade',15),
 ('paciente.uf','paciente','Estado (UF)','uf','uf',16),
 ('paciente.nf_nome','paciente','Nota fiscal: nome','texto','nf_nome',17),
 ('paciente.nf_cpf','paciente','Nota fiscal: CPF','cpf','nf_cpf',18),
 ('paciente.nf_email','paciente','Nota fiscal: e-mail','email','nf_email',19)
on conflict (id) do update set rotulo=excluded.rotulo, tipo=excluded.tipo, coluna=excluded.coluna, ordem=excluded.ordem;

create table if not exists formularios (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nome text not null check (length(trim(nome)) > 0),
  titulo text, intro text, mensagem_final text, aceite text,
  tipo text not null default 'padrao' check (tipo in ('padrao','clinica_cadastro','inscricao')),
  base text not null default 'nenhuma' check (base in ('aluno','paciente','nenhuma')),
  situacao text not null default 'rascunho' check (situacao in ('rascunho','ativo','pausado','arquivado')),
  modo text not null default 'conferir' check (modo in ('conferir','automatico')),
  pipedrive boolean not null default false,
  campos jsonb not null default '[]' check (jsonb_typeof(campos) = 'array'),
  criado_por text, criado_em timestamptz not null default now(), atualizado_por text, atualizado_em timestamptz not null default now(),
  -- dado de paciente nunca vai para o Pipedrive
  constraint formularios_pipe_so_aluno check (not pipedrive or base = 'aluno'));

create table if not exists formularios_links (
  token text primary key, formulario_id uuid not null references formularios(id) on delete cascade,
  alvo_id text not null, alvo_nome text, criado_por text, criado_em timestamptz not null default now(),
  expira_em timestamptz not null, usado_em timestamptz);
create index if not exists formularios_links_form on formularios_links(formulario_id);
create unique index if not exists formularios_um_por_tipo on formularios(tipo) where tipo <> 'padrao';

create table if not exists formularios_respostas (
  id bigint generated always as identity primary key,
  formulario_id uuid not null references formularios(id) on delete restrict,
  recebido_em timestamptz not null default now(), nome text, cpf text,
  alvo_id text, alvo_nome text, via text not null default 'geral' check (via in ('geral','individual')),
  situacao text not null default 'registrada' check (situacao in ('registrada','aplicada','conferir','concluida')),
  dados jsonb not null, ligados jsonb not null default '{}', alteracoes jsonb not null default '[]', aviso text,
  pipe_situacao text check (pipe_situacao in ('enviando','enviado','falhou')), pipe_req bigint, pipe_em timestamptz, pipe_tentativas int not null default 0,
  conferido_por text, conferido_em timestamptz);
create index if not exists formularios_respostas_form on formularios_respostas(formulario_id, recebido_em desc);
create index if not exists formularios_respostas_cpf on formularios_respostas(cpf, recebido_em desc);

create or replace function form_pode(p_base text) returns boolean language sql stable security definer set search_path = public as $$
  select portal_tem('config') and (p_base is distinct from 'paciente' or clin_tem('pacientes')) $$;
create or replace function form_pode_id(p_id uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from formularios f where f.id = p_id and form_pode(f.base)) $$;

alter table formularios_campos_sistema enable row level security;
alter table formularios enable row level security;
alter table formularios_links enable row level security;
alter table formularios_respostas enable row level security;
drop policy if exists ler on formularios_campos_sistema; create policy ler on formularios_campos_sistema for select to authenticated using ((select portal_tem('config')));
drop policy if exists ler on formularios; create policy ler on formularios for select to authenticated using ((select portal_tem('config')));
drop policy if exists criar on formularios; create policy criar on formularios for insert to authenticated with check (form_pode(base));
drop policy if exists alterar on formularios; create policy alterar on formularios for update to authenticated using (form_pode(base)) with check (form_pode(base));
drop policy if exists ler on formularios_links; create policy ler on formularios_links for select to authenticated using (form_pode_id(formulario_id));
drop policy if exists ler on formularios_respostas; create policy ler on formularios_respostas for select to authenticated using (form_pode_id(formulario_id));
revoke all on formularios_campos_sistema, formularios, formularios_links, formularios_respostas from anon, authenticated;
grant select on formularios_campos_sistema, formularios, formularios_links, formularios_respostas to authenticated;
grant insert, update on formularios to authenticated;

-- confere a definição antes de gravar
create or replace function form_antes() returns trigger language plpgsql security definer set search_path = public as $$
declare c jsonb; v_ids text[] := '{}'; v_ligas text[] := '{}'; v_liga text; v_base text;
begin
  new.atualizado_em := now(); new.atualizado_por := coalesce(portal_meu_email(), new.atualizado_por);
  if tg_op = 'INSERT' then new.criado_por := coalesce(portal_meu_email(), new.criado_por);
  else
    new.tipo := old.tipo; new.criado_por := old.criado_por; new.criado_em := old.criado_em;
    if new.base <> old.base and exists(select 1 from formularios_respostas where formulario_id = old.id) then
      raise exception 'Este formulário já tem respostas: o cadastro ligado a ele não pode mudar.'; end if;
    if new.base <> old.base then delete from formularios_links where formulario_id = old.id; end if;
  end if;
  if jsonb_array_length(new.campos) > 80 then raise exception 'O formulário passou de 80 campos.'; end if;
  for c in select * from jsonb_array_elements(new.campos) loop
    if coalesce(c->>'id','') !~ '^[a-z0-9_]{1,40}$' or c->>'id' = any(v_ids) then raise exception 'Campo com código inválido ou repetido.'; end if;
    v_ids := v_ids || (c->>'id');
    if trim(coalesce(c->>'rotulo','')) = '' then raise exception 'Há um campo sem nome.'; end if;
    if coalesce(c->>'tipo','') not in ('secao','texto','texto_longo','cpf','telefone','email','data','cep','uf','escolha','multipla','sim_nao') then raise exception 'Tipo de campo inválido.'; end if;
    if c->>'tipo' in ('escolha','multipla') and (jsonb_typeof(c->'opcoes') is distinct from 'array' or jsonb_array_length(c->'opcoes') = 0) then raise exception 'Informe as opções de "%".', c->>'rotulo'; end if;
    v_liga := nullif(c->>'liga','');
    if v_liga is not null then
      select base into v_base from formularios_campos_sistema where id = v_liga;
      if v_base is null or not (v_base = new.base or (v_base = 'pipedrive' and new.pipedrive)) then raise exception 'O campo "%" está ligado a um cadastro que não é o deste formulário.', c->>'rotulo'; end if;
      if v_liga = any(v_ligas) then raise exception 'Dois campos estão ligados ao mesmo campo do sistema ("%").', c->>'rotulo'; end if;
      v_ligas := v_ligas || v_liga;
    end if;
  end loop;
  if new.situacao = 'ativo' and new.tipo = 'padrao' and not exists(select 1 from jsonb_array_elements(new.campos) x where x->>'tipo' <> 'secao') then raise exception 'Coloque pelo menos um campo antes de ativar.'; end if;
  return new;
end $$;
drop trigger if exists form_antes on formularios;
create trigger form_antes before insert or update on formularios for each row execute function form_antes();

-- valor limpo por tipo; erro com mensagem para quem está preenchendo
create or replace function form_limpar(p_tipo text, p_rotulo text, p_valor text) returns text language plpgsql stable set search_path = public as $$
declare v text := nullif(trim(coalesce(p_valor,'')),''); d text; dt date;
begin
  if v is null then return null; end if;
  d := regexp_replace(v,'\D','','g');
  if p_tipo = 'cpf' then
    if not cpf_valido(d) then raise exception 'Confira o CPF em "%".', p_rotulo; end if; return d;
  elsif p_tipo = 'telefone' then
    if v like '+%' and v not like '+55%' then
      if length(d) not between 8 and 15 then raise exception 'Confira o telefone em "%".', p_rotulo; end if; return '+'||d; end if;
    if length(d) in (12,13) and d like '55%' then d := substr(d,3); end if;
    if length(d) not in (10,11) then raise exception 'Informe o telefone com DDD em "%".', p_rotulo; end if; return d;
  elsif p_tipo = 'email' then
    v := lower(v); if v !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v) > 200 then raise exception 'Confira o e-mail em "%".', p_rotulo; end if; return v;
  elsif p_tipo = 'cep' then
    if length(d) <> 8 then raise exception 'Confira o CEP em "%".', p_rotulo; end if; return d;
  elsif p_tipo = 'uf' then
    v := upper(v); if v !~ '^(AC|AL|AM|AP|BA|CE|DF|ES|GO|MA|MG|MS|MT|PA|PB|PE|PI|PR|RJ|RN|RO|RR|RS|SC|SE|SP|TO)$' then raise exception 'Confira a UF em "%".', p_rotulo; end if; return v;
  elsif p_tipo = 'data' then
    begin dt := v::date; exception when others then dt := null; end;
    if dt is null or dt < date '1900-01-01' or dt > date '2100-12-31' then raise exception 'Confira a data em "%".', p_rotulo; end if; return to_char(dt,'YYYY-MM-DD');
  elsif p_tipo = 'texto_longo' then return left(v, 4000);
  end if;
  return left(regexp_replace(v,'\s+',' ','g'), 300);
end $$;

-- chave de comparação (ignora máscara, acento e maiúsculas)
create or replace function form_chave(p_tipo text, v text) returns text language sql stable set search_path = public as $$
  select nullif(case when p_tipo in ('cpf','cep','telefone') then regexp_replace(regexp_replace(coalesce(v,''),'\D','','g'), case when p_tipo='telefone' then '^55(\d{10,11})$' else '^$' end, '\1')
    else lower(unaccent(regexp_replace(trim(coalesce(v,'')),'\s+',' ','g'))) end, '') $$;

-- valor atual no cadastro
create or replace function form_atual(p_base text, p_alvo text, p_campo text) returns text language plpgsql stable security definer set search_path = public as $$
declare r jsonb; col text;
begin
  select coluna into col from formularios_campos_sistema where id = p_campo;
  if p_base = 'aluno' then
    select to_jsonb(a) into r from alunos a where a."IDAluno" = p_alvo;
    if p_campo = 'aluno.telefone' then return nullif(trim(concat(r->>'DDD Telefone',' ',r->>'Telefone')),''); end if;
    if p_campo = 'aluno.telefone2' then return nullif(trim(concat(r->>'DDD Telefone 2',' ',r->>'Telefone 2')),''); end if;
  else select to_jsonb(p) into r from clin_pacientes p where p.id = p_alvo; end if;
  return nullif(trim(coalesce(r->>col,'')),'');
end $$;

-- grava um campo no cadastro (coluna sempre vem do catálogo)
create or replace function form_gravar(p_base text, p_alvo text, p_campo text, v text) returns void language plpgsql security definer set search_path = public as $$
declare col text; tp text; n int; ddd text; tel text;
begin
  select coluna, tipo into col, tp from formularios_campos_sistema where id = p_campo and base = p_base;
  if col is null then raise exception 'Campo sem coluna: %', p_campo; end if;
  if p_base = 'aluno' then
    if tp = 'telefone' then
      if v like '+%' then ddd := null; tel := v;
      else ddd := left(v,2); tel := regexp_replace(substr(v,3),'^(\d+)(\d{4})$','\1-\2'); end if;
      execute format('update alunos set %I = $1, %I = $2 where "IDAluno" = $3', 'DDD '||col, col) using ddd, tel, p_alvo;
    elsif tp = 'data' then execute format('update alunos set %I = $1 where "IDAluno" = $2', col) using v::date, p_alvo;
    else
      if tp = 'cpf' then v := regexp_replace(v,'^(\d{3})(\d{3})(\d{3})(\d{2})$','\1.\2.\3-\4'); end if;
      if tp = 'cep' then v := regexp_replace(v,'^(\d{5})(\d{3})$','\1-\2'); end if;
      execute format('update alunos set %I = $1 where "IDAluno" = $2', col) using v, p_alvo;
    end if;
  elsif p_base = 'paciente' then
    if tp = 'data' then execute format('update clin_pacientes set %I = $1 where id = $2', col) using v::date, p_alvo;
    else execute format('update clin_pacientes set %I = $1 where id = $2', col) using v, p_alvo; end if;
  else raise exception 'Cadastro desconhecido.'; end if;
  get diagnostics n = row_count; if n <> 1 then raise exception 'O cadastro não foi encontrado.'; end if;
end $$;

-- compara a resposta com o cadastro e grava o que a regra permite sem conferência:
--   link individual + modo automático: grava tudo, menos troca de CPF já existente
--   link geral + modo automático: só preenche campo vazio (e-mail vazio também vai para conferência)
--   modo conferir: nada é gravado sozinho
create or replace function form_processar(p_id bigint) returns void language plpgsql security definer set search_path = public as $$
declare r formularios_respostas; f formularios; k text; v text; de text; tp text; rot text; alt jsonb := '[]'; sit text; pend int := 0; err text;
begin
  select * into r from formularios_respostas where id = p_id for update;
  select * into f from formularios where id = r.formulario_id;
  if r.alvo_id is null then return; end if;
  perform set_config('cora.por', 'Formulário: '||f.nome, true);
  for k, v in select e.key, e.value from jsonb_each_text(r.ligados) e join formularios_campos_sistema s on s.id = e.key and s.base = f.base and s.coluna is not null order by s.ordem loop
    select tipo, rotulo into tp, rot from formularios_campos_sistema where id = k;
    de := form_atual(f.base, r.alvo_id, k);
    continue when form_chave(tp, v) is not distinct from form_chave(tp, de);
    sit := 'pendente'; err := null;
    if f.modo = 'automatico' and ((r.via = 'individual' and not (tp = 'cpf' and de is not null)) or (r.via = 'geral' and de is null and tp <> 'email')) then
      begin perform form_gravar(f.base, r.alvo_id, k, v); sit := 'gravado';
      exception when others then err := left(sqlerrm, 200); end;
    end if;
    if sit = 'pendente' then pend := pend + 1; end if;
    alt := alt || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('campo',k,'rotulo',rot,'tipo',tp,'de',de,'para',v,'situacao',sit,'erro',err)));
  end loop;
  update formularios_respostas set alteracoes = alt, situacao = case when pend > 0 then 'conferir' when jsonb_array_length(alt) > 0 then 'aplicada' else 'registrada' end where id = p_id;
end $$;

-- envia a ficha ao fluxo do n8n que já cuida do Pipedrive (LEADS · Jotform → Pipedrive (fichas), xKulToCHLnhdCayY)
create or replace function form_pipedrive_enviar(p_id bigint) returns void language plpgsql security definer set search_path = public as $$
declare r formularios_respostas; f formularios; l jsonb; raw jsonb; pretty text; nome text; req bigint;
begin
  select * into r from formularios_respostas where id = p_id for update;
  select * into f from formularios where id = r.formulario_id;
  if not f.pipedrive or f.base <> 'aluno' then return; end if;
  l := r.ligados; nome := l->>'aluno.nome';
  raw := jsonb_strip_nulls(jsonb_build_object(
    'primeironome', case when nome like '% %' then split_part(nome,' ',1) end, 'sobrenomecompleto', case when nome like '% %' then substr(nome, strpos(nome,' ')+1) end,
    'nomedoclientenopipedrive', nome, 'cpf', l->>'aluno.cpf', 'nascimento', l->>'aluno.nascimento', 'rg', l->>'aluno.rg', 'email', l->>'aluno.email',
    'telefone', l->>'aluno.telefone', 'genero', case l->>'aluno.sexo' when 'F' then 'Feminino' when 'M' then 'Masculino' else l->>'aluno.sexo' end,
    'estadocivil', l->>'aluno.estado_civil', 'crp', l->>'pipedrive.crp', 'formacao', l->>'pipedrive.formacao'));
  if coalesce(l->>'aluno.rua', l->>'aluno.cep', l->>'aluno.cidade') is not null then
    raw := raw || jsonb_build_object('endereco', jsonb_build_object('addr_line1', concat_ws(', ', l->>'aluno.rua', l->>'aluno.numero'), 'addr_line2', concat_ws(', ', l->>'aluno.bairro', l->>'aluno.complemento'),
      'city', coalesce(l->>'aluno.cidade',''), 'state', coalesce(l->>'aluno.uf',''), 'postal', coalesce(l->>'aluno.cep','')));
  end if;
  select string_agg(upper(left(q,1))||substr(q,2)||': '||a, ', ' order by o) into pretty from (
    select o, left(regexp_replace(c->>'rotulo','[,:]','','g'),85) q,
      case jsonb_typeof(r.dados->(c->>'id')) when 'array' then (select string_agg(x,' / ') from jsonb_array_elements_text(r.dados->(c->>'id')) x) else r.dados->>(c->>'id') end a
    from jsonb_array_elements(f.campos) with ordinality t(c,o)) z where coalesce(a,'') <> '';
  select net.http_post(url := 'https://wainer.vps-kinghost.net/webhook/jotform-pipedrive',
    body := jsonb_build_object('formTitle', f.nome||' (Cora Wainer)', 'submissionID', 'cora-'||r.id, 'pretty', pretty, 'rawRequest', raw::text), timeout_milliseconds := 20000) into req;
  update formularios_respostas set pipe_situacao = 'enviando', pipe_req = req, pipe_em = now(), pipe_tentativas = pipe_tentativas + 1 where id = p_id;
end $$;

-- a cada 5 min: confirma se o n8n recebeu; se não, reenvia (até 5 vezes)
create or replace function form_pipedrive_conferir() returns void language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select x.id, x.pipe_tentativas t, x.pipe_em, h.status_code, h.id hid, h.error_msg from formularios_respostas x left join net._http_response h on h.id = x.pipe_req where x.pipe_situacao = 'enviando' loop
    if r.status_code between 200 and 299 then update formularios_respostas set pipe_situacao = 'enviado' where id = r.id;
    elsif r.hid is not null or r.pipe_em < now() - interval '15 minutes' then
      if r.t >= 5 then update formularios_respostas set pipe_situacao = 'falhou' where id = r.id; else perform form_pipedrive_enviar(r.id); end if;
    end if;
  end loop;
end $$;

create or replace function form_link_ok(p_token text) returns formularios_links language sql stable security definer set search_path = public as $$
  select l from formularios_links l where l.token = p_token and l.usado_em is null and l.expira_em > now() $$;

-- o que a página pública precisa para desenhar o formulário (sem revelar as ligações com o sistema)
create or replace function form_publico(p_slug text default null, p_token text default null) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare f formularios; l formularios_links;
begin
  if p_token is not null then
    select * into l from form_link_ok(p_token);
    if l.token is null then return jsonb_build_object('estado','link_invalido'); end if;
    select * into f from formularios where id = l.formulario_id;
  else select * into f from formularios where slug = p_slug; end if;
  if f.id is null or f.situacao <> 'ativo' then return jsonb_build_object('estado', case when f.situacao = 'pausado' then 'pausado' else 'nao_encontrado' end); end if;
  return jsonb_build_object('estado','ok','tipo',f.tipo,'base',f.base,'titulo',coalesce(nullif(f.titulo,''),f.nome),'intro',f.intro,'mensagem_final',f.mensagem_final,'aceite',f.aceite,
    'primeiro_nome', split_part(l.alvo_nome,' ',1),
    'campos', (select coalesce(jsonb_agg((c - 'liga') || jsonb_strip_nulls(jsonb_build_object('end', case when c->>'liga' ~ '\.(rua|bairro|cidade|uf|cep|numero)$' then split_part(c->>'liga','.',2) end)) order by o),'[]') from jsonb_array_elements(f.campos) with ordinality t(c,o)));
end $$;

create or replace function form_avisar(p_id bigint) returns void language plpgsql security definer set search_path = public as $$
begin
  insert into portal_notificacoes(para, de, titulo, texto, link)
  select x, 'cora@wainerpsicologia.com.br', 'Formulário para conferir', 'Chegou resposta de "'||f.nome||'" para conferir.', 'config/#formularios'
  from formularios_respostas r join formularios f on f.id = r.formulario_id cross join portal_aviso_destinos('formulario_conferir') x
  where r.id = p_id and r.situacao = 'conferir'
    and not exists(select 1 from portal_notificacoes p where p.para = x and p.titulo = 'Formulário para conferir' and p.lida_em is null and p.criada_em > now() - interval '1 hour');
exception when others then null; end $$;
revoke execute on function form_avisar(bigint) from public, anon, authenticated;

create or replace function form_responder(p_slug text default null, p_token text default null, d jsonb default '{}') returns jsonb language plpgsql security definer set search_path = public as $$
declare f formularios; l formularios_links; c jsonb; cid text; v jsonb; s text; limpos jsonb := '{}'; lig jsonb := '{}'; resp jsonb; ok boolean; v_id bigint; v_cpf text; v_nome text; v_alvo text; v_anome text; n int; v_aviso text; arr jsonb; e text;
begin
  if coalesce(d->>'site','') <> '' then return jsonb_build_object('ok',true); end if;
  if length(d::text) > 40000 then raise exception 'O envio ficou grande demais.'; end if;
  if p_token is not null then
    select * into l from formularios_links where token = p_token and usado_em is null and expira_em > now() for update;
    if l.token is null then raise exception 'Este link já foi usado ou venceu. Peça um novo para a equipe.'; end if;
    select * into f from formularios where id = l.formulario_id;
  else select * into f from formularios where slug = p_slug; end if;
  if f.id is null or f.situacao <> 'ativo' or f.tipo <> 'padrao' then raise exception 'Este formulário não está recebendo respostas.'; end if;
  if coalesce(f.aceite,'') <> '' and d->>'aceite' is distinct from 'true' then raise exception 'Marque a autorização de uso dos dados para enviar.'; end if;
  if (select count(*) from formularios_respostas where formulario_id = f.id and recebido_em > now() - interval '10 minutes') >= 100 then raise exception 'Muitos envios agora. Tente de novo em alguns minutos.'; end if;
  resp := coalesce(d->'respostas','{}');
  for c in select x from jsonb_array_elements(f.campos) with ordinality t(x,o) order by o loop
    continue when c->>'tipo' = 'secao';
    cid := c->>'id'; v := resp->cid;
    -- campo condicional: só vale se a pergunta de que depende foi respondida com um dos valores
    if jsonb_typeof(c->'se') = 'object' and coalesce(c->'se'->>'campo','') <> '' then
      ok := case jsonb_typeof(limpos->(c->'se'->>'campo')) when 'array' then exists(select 1 from jsonb_array_elements_text(limpos->(c->'se'->>'campo')) a where c->'se'->'valores' ? a)
        else coalesce(c->'se'->'valores' ? (limpos->>(c->'se'->>'campo')), false) end;
      continue when not ok;
    end if;
    if c->>'tipo' = 'multipla' then
      arr := '[]';
      if jsonb_typeof(v) = 'array' then for e in select distinct jsonb_array_elements_text(v) loop if c->'opcoes' ? e then arr := arr || to_jsonb(e); end if; end loop; end if;
      if jsonb_array_length(arr) = 0 then
        if coalesce((c->>'obrigatorio')::boolean,false) then raise exception 'Responda "%".', c->>'rotulo'; end if; continue; end if;
      limpos := limpos || jsonb_build_object(cid, arr); s := null;
      select string_agg(x,', ') into s from jsonb_array_elements_text(arr) x;
    else
      s := form_limpar(c->>'tipo', c->>'rotulo', case when jsonb_typeof(v) in ('string','number') then v #>> '{}' end);
      if s is null then if coalesce((c->>'obrigatorio')::boolean,false) then raise exception 'Responda "%".', c->>'rotulo'; end if; continue; end if;
      if c->>'tipo' = 'escolha' and not (c->'opcoes' ? s) or c->>'tipo' = 'sim_nao' and s not in ('Sim','Não') then raise exception 'Escolha uma opção em "%".', c->>'rotulo'; end if;
      limpos := limpos || jsonb_build_object(cid, s);
    end if;
    if coalesce(c->>'liga','') <> '' then
      if c->>'liga' = 'aluno.sexo' then s := case s when 'Feminino' then 'F' when 'Masculino' then 'M' when 'Não-binário' then 'Não-binário' else null end; end if;
      if c->>'liga' ~ '\.nome$' and strpos(s,' ') = 0 then raise exception 'Informe o nome completo em "%".', c->>'rotulo'; end if;
      if s is not null then
        if c->>'liga' ~ '\.(cpf|nf_cpf)$' then s := form_limpar('cpf', c->>'rotulo', s); end if;
        if c->>'liga' ~ '\.(email|nf_email)$' then s := form_limpar('email', c->>'rotulo', s); end if;
        if c->>'liga' ~ '\.nascimento$' and s::date > current_date then raise exception 'Confira a data em "%".', c->>'rotulo'; end if;
        lig := lig || jsonb_build_object(c->>'liga', s);
      end if;
    end if;
  end loop;
  -- endereço do paciente é uma coluna só
  if f.base = 'paciente' and lig ? 'paciente.rua' then
    lig := lig || jsonb_build_object('paciente.endereco', concat_ws(', ', lig->>'paciente.rua', lig->>'paciente.numero', lig->>'paciente.complemento', lig->>'paciente.bairro')); end if;
  v_cpf := lig->>(f.base||'.cpf'); v_nome := coalesce(lig->>(f.base||'.nome'), l.alvo_nome);
  if v_cpf is not null and (select count(*) from formularios_respostas where cpf = v_cpf and formulario_id = f.id and recebido_em > now() - interval '1 day') >= 5 then raise exception 'Já recebemos seus dados. Nossa equipe vai entrar em contato.'; end if;
  if l.token is not null then v_alvo := l.alvo_id; v_anome := l.alvo_nome;
  elsif v_cpf is not null and f.base = 'aluno' then
    select count(*), min("IDAluno"), min("NomeCompleto") into n, v_alvo, v_anome from alunos where lpad(regexp_replace(coalesce("CPF",''),'\D','','g'),11,'0') = v_cpf;
    if n > 1 then v_alvo := null; v_anome := null; v_aviso := 'Há '||n||' alunos com este CPF. Escolha qual atualizar.'; end if;
  elsif v_cpf is not null and f.base = 'paciente' then
    select count(*), min(id), min(nome) into n, v_alvo, v_anome from clin_pacientes where lpad(regexp_replace(coalesce(cpf,''),'\D','','g'),11,'0') = v_cpf;
    if n > 1 then v_alvo := null; v_anome := null; v_aviso := 'Há '||n||' pacientes com este CPF. Escolha qual atualizar.'; end if;
  end if;
  if v_alvo is null and f.base <> 'nenhuma' and v_aviso is null then v_aviso := 'Ninguém com este CPF no cadastro.'; end if;
  insert into formularios_respostas(formulario_id, nome, cpf, alvo_id, alvo_nome, via, dados, ligados, aviso, situacao)
  values (f.id, v_nome, v_cpf, v_alvo, v_anome, case when l.token is null then 'geral' else 'individual' end, limpos, lig, v_aviso,
    case when v_alvo is null and (v_aviso like 'Há %' or (f.base = 'paciente')) then 'conferir' else 'registrada' end) returning id into v_id;
  if l.token is not null then update formularios_links set usado_em = now() where token = l.token; end if;
  -- a resposta já está salva: problema daqui para baixo não pode derrubar o envio
  begin perform form_processar(v_id);
  exception when others then update formularios_respostas set situacao = 'conferir', aviso = left('Não consegui comparar com o cadastro: '||sqlerrm, 300) where id = v_id; end;
  if f.pipedrive then
    begin perform form_pipedrive_enviar(v_id);
    exception when others then update formularios_respostas set pipe_situacao = 'falhou' where id = v_id; end;
  end if;
  perform form_avisar(v_id);
  return jsonb_build_object('ok',true);
end $$;

-- conferência: grava os campos marcados e descarta o resto
create or replace function form_conferir(p_id bigint, p_campos text[] default '{}') returns void language plpgsql security definer set search_path = public as $$
declare r formularios_respostas; f formularios; a jsonb; novo jsonb := '[]'; eu text := portal_meu_email(); atual text;
begin
  select * into r from formularios_respostas where id = p_id for update;
  select * into f from formularios where id = r.formulario_id;
  if f.id is null or not form_pode(f.base) then raise exception 'Sem permissão.'; end if;
  perform set_config('cora.por', eu||' (formulário '||f.nome||')', true);
  for a in select * from jsonb_array_elements(r.alteracoes) loop
    if a->>'situacao' = 'pendente' then
      if a->>'campo' = any(p_campos) then
        if r.alvo_id is null then raise exception 'Escolha antes de quem é esta resposta.'; end if;
        atual := form_atual(f.base, r.alvo_id, a->>'campo');
        if form_chave(a->>'tipo', atual) is distinct from form_chave(a->>'tipo', a->>'de') and form_chave(a->>'tipo', atual) is distinct from form_chave(a->>'tipo', a->>'para') then
          raise exception 'O campo "%" mudou no cadastro depois deste envio. Toque em Comparar de novo.', a->>'rotulo'; end if;
        perform form_gravar(f.base, r.alvo_id, a->>'campo', a->>'para');
        a := (a - 'erro') || '{"situacao":"gravado"}';
      else a := a || '{"situacao":"descartado"}'; end if;
    end if;
    novo := novo || jsonb_build_array(a);
  end loop;
  update formularios_respostas set alteracoes = novo, situacao = 'concluida', conferido_por = eu, conferido_em = now() where id = p_id;
end $$;

-- diz de quem é a resposta (ou compara de novo com o cadastro atual); nada é gravado aqui
create or replace function form_vincular(p_id bigint, p_alvo text default null) returns void language plpgsql security definer set search_path = public as $$
declare r formularios_respostas; f formularios; v_nome text; k text; v text; de text; tp text; rot text; alt jsonb := '[]'; v_alvo text;
begin
  select * into r from formularios_respostas where id = p_id for update;
  select * into f from formularios where id = r.formulario_id;
  if f.id is null or not form_pode(f.base) then raise exception 'Sem permissão.'; end if;
  v_alvo := coalesce(p_alvo, r.alvo_id);
  if f.base = 'aluno' then select "NomeCompleto" into v_nome from alunos where "IDAluno" = v_alvo; elsif f.base = 'paciente' then select nome into v_nome from clin_pacientes where id = v_alvo; end if;
  if v_nome is null then raise exception 'Cadastro não encontrado.'; end if;
  for k, v in select e.key, e.value from jsonb_each_text(r.ligados) e join formularios_campos_sistema s on s.id = e.key and s.base = f.base and s.coluna is not null order by s.ordem loop
    select tipo, rotulo into tp, rot from formularios_campos_sistema where id = k; de := form_atual(f.base, v_alvo, k);
    continue when form_chave(tp, v) is not distinct from form_chave(tp, de);
    alt := alt || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('campo',k,'rotulo',rot,'tipo',tp,'de',de,'para',v,'situacao','pendente')));
  end loop;
  update formularios_respostas set alvo_id = v_alvo, alvo_nome = v_nome, aviso = null, alteracoes = alt, situacao = case when jsonb_array_length(alt) > 0 then 'conferir' else 'concluida' end where id = p_id;
end $$;

create or replace function form_pessoas(p_base text, p_q text) returns table(id text, nome text, detalhe text) language plpgsql stable security definer set search_path = public as $$
declare q text := '%'||replace(replace(trim(p_q),'%',''),'_','')||'%'; d text := regexp_replace(p_q,'\D','','g');
begin
  if not form_pode(p_base) then raise exception 'Sem permissão.'; end if;
  if length(trim(p_q)) < 3 then return; end if;
  if p_base = 'aluno' then return query select a."IDAluno", a."NomeCompleto", concat_ws(' · ', a."CPF", a."Email") from alunos a
    where a."NomeCompleto" ilike q or a."Email" ilike q or (length(d) >= 6 and regexp_replace(coalesce(a."CPF",''),'\D','','g') like d||'%') order by a."NomeCompleto" limit 15;
  elsif p_base = 'paciente' then return query select p.id, p.nome, concat_ws(' · ', p.cpf, p.email) from clin_pacientes p
    where p.nome ilike q or p.email ilike q or (length(d) >= 6 and p.cpf like d||'%') order by p.nome limit 15; end if;
end $$;

create or replace function form_link_criar(p_form uuid, p_alvo text, p_dias int default 15) returns text language plpgsql security definer set search_path = public, extensions as $$
declare f formularios; v_nome text; t text;
begin
  select * into f from formularios where id = p_form;
  if f.id is null or not form_pode(f.base) then raise exception 'Sem permissão.'; end if;
  if f.tipo <> 'padrao' or f.situacao <> 'ativo' then raise exception 'Ative o formulário antes de criar o link.'; end if;
  if f.base = 'aluno' then select "NomeCompleto" into v_nome from alunos where "IDAluno" = p_alvo; elsif f.base = 'paciente' then select nome into v_nome from clin_pacientes where id = p_alvo; end if;
  if v_nome is null then raise exception 'Cadastro não encontrado.'; end if;
  t := encode(gen_random_bytes(18),'hex');
  insert into formularios_links(token, formulario_id, alvo_id, alvo_nome, criado_por, expira_em) values (t, p_form, p_alvo, v_nome, portal_meu_email(), now() + make_interval(days => greatest(1, least(coalesce(p_dias,15), 90))));
  return t;
end $$;

create or replace function form_reenviar_pipedrive(p_id bigint) returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists(select 1 from formularios_respostas r join formularios f on f.id = r.formulario_id where r.id = p_id and f.pipedrive and form_pode(f.base)) then raise exception 'Sem permissão.'; end if;
  update formularios_respostas set pipe_tentativas = 0 where id = p_id; perform form_pipedrive_enviar(p_id);
end $$;

create or replace function form_resumo() returns table(id uuid, total bigint, conferir bigint, ultima timestamptz) language sql stable security definer set search_path = public as $$
  select f.id, case when f.tipo = 'clinica_cadastro' then (select count(*) from clin_formulario_respostas) else (select count(*) from formularios_respostas r where r.formulario_id = f.id) end,
    case when f.tipo = 'clinica_cadastro' then (select count(*) from clin_formulario_respostas where conferido_em is null) else (select count(*) from formularios_respostas r where r.formulario_id = f.id and r.situacao = 'conferir') end,
    case when f.tipo = 'clinica_cadastro' then (select max(recebido_em) from clin_formulario_respostas) else (select max(r.recebido_em) from formularios_respostas r where r.formulario_id = f.id) end
  from formularios f where portal_tem('config') $$;

revoke execute on function form_pode(text), form_pode_id(uuid), form_antes(), form_limpar(text,text,text), form_chave(text,text), form_atual(text,text,text), form_gravar(text,text,text,text), form_processar(bigint), form_pipedrive_enviar(bigint), form_pipedrive_conferir(), form_link_ok(text),
  form_publico(text,text), form_responder(text,text,jsonb), form_conferir(bigint,text[]), form_vincular(bigint,text), form_pessoas(text,text), form_link_criar(uuid,text,int), form_reenviar_pipedrive(bigint), form_resumo() from public, anon, authenticated;
grant execute on function form_publico(text,text), form_responder(text,text,jsonb) to anon, authenticated;
grant execute on function form_pode(text), form_pode_id(uuid), form_conferir(bigint,text[]), form_vincular(bigint,text), form_pessoas(text,text), form_link_criar(uuid,text,int), form_reenviar_pipedrive(bigint), form_resumo() to authenticated;

insert into portal_avisos_regras(id, nome, descricao, dest, ordem) values ('formulario_conferir','Resposta de formulário para conferir','Quando uma resposta de formulário traz dados diferentes do cadastro e precisa de conferência.',
  '{"emails":["julia.ribeiro@wainerpsicologia.com.br"],"grupos":[],"setores":[]}', 4) on conflict (id) do nothing;
select cron.schedule('form-pipedrive', '*/5 * * * *', 'select public.form_pipedrive_conferir()');

-- o cadastro da Clínica respeita a situação definida em Formulários
do $do$ declare d text; begin
  d := pg_get_functiondef('public.clin_formulario_cadastro(jsonb)'::regprocedure);
  if d not like '%clinica_cadastro%' then
    d := replace(d, '  -- limite de envios', E'  if length(d::text) > 40000 then raise exception ''O envio ficou grande demais.''; end if;\n  if exists(select 1 from formularios where tipo = ''clinica_cadastro'' and situacao <> ''ativo'') then raise exception ''Este formulário não está recebendo cadastros agora. Fale com a recepção.''; end if;\n  -- limite de envios');
    execute d;
  end if; end $do$;


-- ficha de inscrição (página inscricao/, tabela inscricao_fichas, fila própria para o Pipedrive): cada ficha também vira
-- uma resposta aqui, para comparar com o cadastro do aluno. Qualquer erro deste lado não pode derrubar a ficha.
create or replace function form_limpar_ou_nulo(p_tipo text, p_valor text) returns text language plpgsql stable set search_path = public as $$
begin return form_limpar(p_tipo, '', p_valor); exception when others then return null; end $$;
create or replace function form_da_inscricao() returns trigger language plpgsql security definer set search_path = public as $$
declare f formularios; d jsonb := new.dados; l jsonb; n int; v_alvo text; v_nome text; v_aviso text; v_id bigint;
begin
  begin
    select * into f from formularios where tipo = 'inscricao';
    if f.id is null then return new; end if;
    l := jsonb_strip_nulls(jsonb_build_object('aluno.nome', nullif(new.nome,''), 'aluno.cpf', form_limpar_ou_nulo('cpf', d->>'cpf'), 'aluno.nascimento', form_limpar_ou_nulo('data', d->>'nascimento'),
      'aluno.rg', nullif(d->>'rg',''), 'aluno.sexo', case d->>'genero' when 'Feminino' then 'F' when 'Masculino' then 'M' when 'Não-Binário' then 'Não-binário' end, 'aluno.estado_civil', nullif(d->>'estado_civil',''),
      'aluno.email', form_limpar_ou_nulo('email', d->>'email'), 'aluno.telefone', form_limpar_ou_nulo('telefone', d->>'celular'), 'aluno.telefone2', form_limpar_ou_nulo('telefone', d->>'telefone_fixo'),
      'aluno.cep', form_limpar_ou_nulo('cep', d->>'cep'), 'aluno.rua', nullif(d->>'rua',''), 'aluno.numero', nullif(d->>'numero',''), 'aluno.complemento', nullif(d->>'complemento',''),
      'aluno.bairro', nullif(d->>'bairro',''), 'aluno.cidade', nullif(d->>'cidade',''), 'aluno.uf', nullif(d->>'uf',''), 'aluno.pais', nullif(d->>'pais','')));
    if l ? 'aluno.cpf' then
      select count(*), min("IDAluno"), min("NomeCompleto") into n, v_alvo, v_nome from alunos where lpad(regexp_replace(coalesce("CPF",''),'\D','','g'),11,'0') = l->>'aluno.cpf';
      if n > 1 then v_alvo := null; v_nome := null; v_aviso := 'Há '||n||' alunos com este CPF. Escolha qual atualizar.'; end if;
    end if;
    if v_alvo is null and v_aviso is null then v_aviso := 'Ainda não há aluno com este CPF.'; end if;
    insert into formularios_respostas(formulario_id, nome, cpf, alvo_id, alvo_nome, dados, ligados, aviso, situacao)
    values (f.id, new.nome, l->>'aluno.cpf', v_alvo, v_nome, d, l, v_aviso, case when v_aviso like 'Há %' then 'conferir' else 'registrada' end) returning id into v_id;
    perform form_processar(v_id);
    perform form_avisar(v_id);
  exception when others then raise warning 'form_da_inscricao: %', sqlerrm; end;
  return new;
end $$;
drop trigger if exists form_da_inscricao on inscricao_fichas;
create trigger form_da_inscricao after insert on inscricao_fichas for each row execute function form_da_inscricao();
revoke execute on function form_limpar_ou_nulo(text,text), form_da_inscricao() from public, anon, authenticated;

-- a ficha respeita a pausa e guarda as perguntas extras
do $do$ declare d text; begin
  d := pg_get_functiondef('public.inscricao_enviar(jsonb)'::regprocedure);
  if d not like '%tipo = ''inscricao''%' then
    d := replace(d, E'  if (select count(*) from inscricao_fichas where recebido_em', E'  if exists(select 1 from formularios where tipo = ''inscricao'' and situacao <> ''ativo'') then raise exception ''Esta ficha não está recebendo inscrições agora. Fale com a nossa equipe.''; end if;\n  if (select count(*) from inscricao_fichas where recebido_em');
    d := replace(d, '  -- clique duplo', E'  if jsonb_typeof(d->''extras'') = ''object'' and d->''extras'' <> ''{}'' then j := j || jsonb_build_object(''extras'', d->''extras''); end if;\n  -- clique duplo');
    execute d;
  end if; end $do$;

-- formulários iniciais (campos fixos nas próprias páginas; "campos" guarda só as perguntas extras)
insert into formularios(slug,nome,titulo,intro,mensagem_final,tipo,base,situacao,modo,criado_por) values
('ficha-de-inscricao','Ficha de inscrição','Ficha de inscrição','Queremos que você saiba como tratamos seus dados pessoais na Wainer: coletamos os dados abaixo para manter o registro histórico de atendimentos pelo prazo previsto na legislação vigente, de 5 anos.',
 'Obrigado! A equipe da Wainer já tem os seus dados e segue com a sua inscrição.','inscricao','aluno','ativo','automatico','sistemas@wainerpsicologia.com.br'),
('clinica-cadastro','Cadastro de paciente (Clínica)','Cadastro de paciente','Preencha seus dados para a gente organizar seu atendimento e emitir sua nota fiscal. Leva uns 3 minutos.','Obrigado! A recepção da Clínica Wainer já tem os seus dados.',
 'clinica_cadastro','paciente','ativo','conferir','sistemas@wainerpsicologia.com.br')
on conflict (slug) do nothing;
