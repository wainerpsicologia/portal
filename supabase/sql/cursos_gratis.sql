-- Marketing › Cursos gratuitos (24/12/2026): formulários públicos que dão um curso cortesia.
-- Página interna: marketing/cursos-gratis/ · página pública: curso-gratis/?f=<endereço> · fluxo n8n: CURSOS GRATUITOS (webhook curso-gratis-cora).
-- Acesso restrito às pessoas de cg_acessos (nem "*" nem o setor Marketing inteiro liberam). Público (anon) só chama cg_publico e cg_inscrever.

create table if not exists cg_acessos (email text primary key check (email = lower(email)), incluido_em timestamptz not null default now());
insert into cg_acessos(email) values ('julia.ribeiro@wainerpsicologia.com.br') on conflict do nothing;

create table if not exists cg_formularios (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  nome text not null check (length(trim(nome)) > 0),
  titulo text, intro text, mensagem_final text, aceite text, texto_novidades text,
  situacao text not null default 'rascunho' check (situacao in ('rascunho','ativo','pausado','arquivado')),
  id_integracao text references cora_integracoes(id),
  aceita_estrangeiro boolean not null default false,
  encerra_em date, vagas int check (vagas is null or vagas > 0),
  rd_ativo boolean not null default true,
  campos jsonb not null default '[]' check (jsonb_typeof(campos) = 'array'),
  criado_por text, criado_em timestamptz not null default now(), atualizado_por text, atualizado_em timestamptz not null default now());

create table if not exists cg_inscricoes (
  id bigint generated always as identity primary key,
  formulario_id uuid not null references cg_formularios(id) on delete restrict,
  recebido_em timestamptz not null default now(),
  nome text not null, email text not null, celular text not null, cpf text, cep text, estrangeiro boolean not null default false,
  respostas jsonb not null default '{}', novidades boolean not null default false,
  situacao text not null default 'pendente' check (situacao in ('pendente','processando','concluida','ja_tinha','falhou')),
  etapa text, motivo text, aviso text, tentativas int not null default 0, proxima_em timestamptz not null default now(), pego_em timestamptz, concluido_em timestamptz,
  id_integracao text, id_curso text, nome_curso text, id_aluno text, ja_tem boolean not null default false,
  pessoa_id bigint, negocio_id bigint,
  moodle_ok boolean not null default false, moodle_usuario_id bigint, moodle_detalhe text,
  email_ok boolean not null default false, email_para text,
  matricula_ok boolean not null default false, id_matricula text, contrato_ok boolean not null default false, id_contrato text,
  rd_ok boolean not null default false, rd_detalhe text);
create unique index if not exists cg_insc_email on cg_inscricoes(formulario_id, email);
create unique index if not exists cg_insc_cpf on cg_inscricoes(formulario_id, cpf) where cpf is not null;
create index if not exists cg_insc_fila on cg_inscricoes(proxima_em) where situacao in ('pendente','processando');

create table if not exists cg_rd_campos (id text primary key, nome text not null, tipo text, opcoes jsonb not null default '[]', atualizado_em timestamptz not null default now());

create or replace function cg_pode() returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from cg_acessos a join portal_usuarios u on lower(u.email) = a.email and u.ativo is not false where a.email = portal_meu_email()) $$;

-- a permissão marketing.cursos_gratis só existe para quem está em cg_acessos (marcar no grupo não libera)
create or replace function portal_permissoes_menu() returns text[] language sql stable security definer set search_path to 'public' as $function$
  with base as (
    select coalesce((
      select coalesce(g.permissoes,'{}') || coalesce(u.permissoes_extras,'{}')
      from portal_usuarios u left join portal_grupos g on g.id=u.grupo
      where lower(u.email)=lower(coalesce(auth.jwt()->>'email','')) and u.ativo is not false
      limit 1), '{}'::text[]) p)
  select array_remove(p, 'marketing.cursos_gratis')
    || case when p && array['diretoria','diretoria.vendas'] then array['comercial.vendas'] else '{}'::text[] end
    || case when p && array['diretoria','diretoria.academico'] then array['educacional.academico'] else '{}'::text[] end
    || case when cg_pode() then array['marketing.cursos_gratis'] else '{}'::text[] end
  from base;
$function$;

alter table cg_acessos enable row level security; alter table cg_formularios enable row level security;
alter table cg_inscricoes enable row level security; alter table cg_rd_campos enable row level security;
revoke all on cg_acessos, cg_formularios, cg_inscricoes, cg_rd_campos from anon, authenticated;
grant select on cg_formularios, cg_inscricoes, cg_rd_campos to authenticated;
grant insert, update on cg_formularios to authenticated;
drop policy if exists ler on cg_formularios; create policy ler on cg_formularios for select to authenticated using ((select cg_pode()));
drop policy if exists criar on cg_formularios; create policy criar on cg_formularios for insert to authenticated with check ((select cg_pode()));
drop policy if exists alterar on cg_formularios; create policy alterar on cg_formularios for update to authenticated using ((select cg_pode())) with check ((select cg_pode()));
drop policy if exists ler on cg_inscricoes; create policy ler on cg_inscricoes for select to authenticated using ((select cg_pode()));
drop policy if exists ler on cg_rd_campos; create policy ler on cg_rd_campos for select to authenticated using ((select cg_pode()));

create or replace function cg_slug(t text) returns text language sql stable set search_path = public as $$
  select trim(both '_' from regexp_replace(lower(unaccent(coalesce(t,''))), '[^a-z0-9]+', '_', 'g')) $$;

create or replace function cg_lista(t text) returns text[] language sql immutable set search_path = public as $$
  select array_remove(regexp_split_to_array(btrim(coalesce(t,'')), '\s*[,;]\s*'), '') $$;

-- fim do acesso: a mesma ordem do fluxo CORA · Alunos e matrículas (Mapeamento → combo até 3 cursos → TempoAcesso do curso → extensão 90 dias)
create or replace function cg_fim_acesso(d jsonb, p_ini date) returns date language plpgsql stable security definer set search_path = public as $$
declare v text := btrim(coalesce(d->>'PrazoAcessoValor','')); u text := cg_slug(d->>'PrazoAcessoUnidade'); cs text[] := cg_lista(d->>'IDCurso'); t text;
begin
  if v ~ '^\d{1,5}$' then
    return (p_ini + case when u like 'mes%' then make_interval(months => v::int) when u like 'ano%' then make_interval(years => v::int) else make_interval(days => v::int) end)::date; end if;
  if cardinality(cs) > 1 then return case when cardinality(cs) <= 3 then (p_ini + interval '6 months')::date end; end if;
  select btrim("TempoAcesso"::text) into t from cursos where "IDCurso" = cs[1];
  if t ~ '^\d{1,5}$' then return p_ini + t::int; end if;
  if cs[1] like 'EXT%' then return p_ini + 90; end if;
  return null;
end $$;

-- cursos que podem ser dados: linhas ativas do Mapeamento vendidas pelo Pipedrive, com o que ainda falta em cada uma
create or replace function _cg_cursos() returns table(id text, nome text, turma text, titulo text, id_curso text, moodle text, modelo text, fim date, extensao boolean, falta text[]) language sql stable security definer set search_path = public as $$
  select i.id, coalesce(p.nome, c."NomeCurso", i.dados->>'TítuloPipedrive', i.id),
    (select coalesce(nullif(t."TurmaOriginal",''), nullif(t."NomeExibicao",'')) from turmas t where t."IDTurma" = nullif(i.dados->>'IDTurma','') limit 1),
    i.dados->>'TítuloPipedrive', i.dados->>'IDCurso',
    case when coalesce(i.dados->>'IDCoortesMoodle','') <> '' then
      (select string_agg(coalesce(mc.nome, 'coorte '||x), ', ') from unnest(cg_lista(i.dados->>'IDCoortesMoodle')) x left join moodle_coortes mc on mc.id::text = x)
    else (select string_agg(coalesce(mc.nome, 'curso '||x), ', ') from unnest(cg_lista(i.dados->>'IDMoodle')) x left join moodle_cursos mc on mc.id::text = x) end,
    m.nome_modelo, cg_fim_acesso(i.dados, (now() at time zone 'America/Sao_Paulo')::date), coalesce(i.dados->>'IDCurso','') like 'EXT%',
    array_remove(array[
      case when coalesce(i.dados->>'IDPipedrive','') !~ '^\s*\d+\s*$' then 'produto do Pipedrive' end,
      case when coalesce(btrim(i.dados->>'TítuloPipedrive'),'') = '' then 'título no Pipedrive' end,
      case when coalesce(btrim(i.dados->>'IDCurso'),'') = '' then 'curso do CORA' end,
      case when coalesce(btrim(i.dados->>'IDMoodle'),'') = '' and coalesce(btrim(i.dados->>'IDCoortesMoodle'),'') = '' then 'curso ou coorte do Moodle' end,
      case when m.id_modelo is null or m.ativo is not true then 'e-mail de boas-vindas ativo' end,
      case when cg_fim_acesso(i.dados, current_date) is null then 'prazo de acesso' end], null)
  from cora_integracoes i
  left join cora_produto_itens pi on pi.id_integracao = i.id left join cora_produtos p on p.id = pi.id_produto
  left join cursos c on c."IDCurso" = i.dados->>'IDCurso'
  left join modelos_email_fluxos m on m.id_modelo = nullif(btrim(i.dados->>'IDModeloEmailLiberacao'),'')
  where i.ativo and coalesce(i.dados->>'Origem','') ilike '%pipedrive%' $$;

create or replace function cg_cursos() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not cg_pode() then raise exception 'Sem permissão.'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.nome, x.turma nulls first, x.titulo), '[]') from _cg_cursos() x);
end $$;

create or replace function cg_form_antes() returns trigger language plpgsql security definer set search_path = public as $$
declare c jsonb; ids text[] := '{}'; ks text[] := '{}'; cfs text[] := '{}'; v_falta text[]; r cg_rd_campos; k text; m text;
begin
  new.atualizado_em := now(); new.atualizado_por := coalesce(nullif(portal_meu_email(),''), new.atualizado_por);
  if tg_op = 'INSERT' then new.criado_por := coalesce(nullif(portal_meu_email(),''), new.criado_por); new.criado_em := now();
  else
    new.criado_por := old.criado_por; new.criado_em := old.criado_em;
    if exists(select 1 from cg_inscricoes where formulario_id = old.id) then
      if new.slug <> old.slug then raise exception 'Este formulário já tem inscritos: o endereço (que também é a conversão no RD) não pode mudar.'; end if;
      if new.id_integracao is distinct from old.id_integracao then raise exception 'Este formulário já tem inscritos: para dar outro curso, duplique o formulário.'; end if;
    end if;
  end if;
  if jsonb_array_length(new.campos) > 40 then raise exception 'O formulário passou de 40 perguntas.'; end if;
  for c in select * from jsonb_array_elements(new.campos) loop
    if coalesce(c->>'id','') !~ '^q[a-z0-9]{1,30}$' or c->>'id' = any(ids) then raise exception 'Pergunta com código inválido ou repetido.'; end if;
    ids := ids || (c->>'id');
    if trim(coalesce(c->>'rotulo','')) = '' then raise exception 'Há uma pergunta sem texto.'; end if;
    if coalesce(c->>'tipo','') not in ('secao','texto','texto_longo','data','uf','escolha','multipla','sim_nao') then raise exception 'Tipo de resposta inválido.'; end if;
    if c->>'tipo' in ('escolha','multipla') and (jsonb_typeof(c->'opcoes') is distinct from 'array' or jsonb_array_length(c->'opcoes') = 0) then raise exception 'Informe as opções de "%".', c->>'rotulo'; end if;
    m := coalesce(c->'rd'->>'modo','nao');
    if m = 'tag' then
      if c->>'tipo' not in ('escolha','multipla','sim_nao','uf') then raise exception 'A pergunta "%" é de texto livre: mande para um campo do RD, não para etiqueta.', c->>'rotulo'; end if;
      k := cg_slug(c->'rd'->>'chave'); if k = '' then raise exception 'Informe o nome curto da etiqueta de "%".', c->>'rotulo'; end if;
      if k = any(ks) then raise exception 'Duas perguntas usam a mesma etiqueta "%".', k; end if; ks := ks || k;
    elsif m = 'campo' then
      select * into r from cg_rd_campos where id = c->'rd'->>'campo';
      if r.id is null then raise exception 'Escolha o campo do RD para "%".', c->>'rotulo'; end if;
      if r.id = any(cfs) then raise exception 'Duas perguntas gravam no mesmo campo do RD ("%").', r.nome; end if; cfs := cfs || r.id;
      if jsonb_array_length(r.opcoes) > 0 and (c->>'tipo' not in ('escolha','multipla') or exists(select 1 from jsonb_array_elements_text(c->'opcoes') o where not r.opcoes ? o)) then
        raise exception 'O campo "%" do RD só aceita as opções dele. Use as mesmas opções em "%".', r.nome, c->>'rotulo'; end if;
      if c->>'tipo' = 'multipla' and coalesce(r.tipo,'') <> 'STRING[]' and jsonb_array_length(r.opcoes) > 0 then raise exception 'O campo "%" do RD aceita uma opção só.', r.nome; end if;
    elsif m <> 'nao' then raise exception 'Destino no RD inválido.'; end if;
  end loop;
  if new.situacao = 'ativo' then
    if new.id_integracao is null then raise exception 'Escolha o curso antes de ativar.'; end if;
    select falta into v_falta from _cg_cursos() x where x.id = new.id_integracao;
    if v_falta is null then raise exception 'O curso escolhido não está mais ativo no Mapeamento.'; end if;
    if cardinality(v_falta) > 0 then raise exception 'Falta no Mapeamento deste curso: %.', array_to_string(v_falta, ', '); end if;
    if trim(coalesce(new.aceite,'')) = '' then raise exception 'Escreva a autorização de uso dos dados (LGPD) antes de ativar.'; end if;
  end if;
  return new;
end $$;
drop trigger if exists cg_form_antes on cg_formularios;
create trigger cg_form_antes before insert or update on cg_formularios for each row execute function cg_form_antes();

-- campos fixos: o mínimo para acesso ao Moodle, matrícula e contrato
create or replace function cg_fixos(p_estrangeiro boolean) returns jsonb language sql immutable set search_path = public as $$
  select '[{"id":"fx_nome","tipo":"texto","rotulo":"Nome completo","obrigatorio":true},
    {"id":"fx_email","tipo":"email","rotulo":"E-mail","obrigatorio":true,"ajuda":"É por ele que você vai entrar no curso."},
    {"id":"fx_celular","tipo":"telefone","rotulo":"Celular com WhatsApp","obrigatorio":true}]'::jsonb
  || case when p_estrangeiro then '[{"id":"fx_tem_cpf","tipo":"sim_nao","rotulo":"Você tem CPF?","obrigatorio":true,"ajuda":"Responda Não só se você é estrangeiro(a) e não tem CPF. Nesse caso, escreva o celular com + e o código do país."},
    {"id":"fx_cpf","tipo":"cpf","rotulo":"CPF","obrigatorio":true,"meia":true,"se":{"campo":"fx_tem_cpf","valores":["Sim"]}},
    {"id":"fx_cep","tipo":"cep","rotulo":"CEP","obrigatorio":true,"meia":true,"se":{"campo":"fx_tem_cpf","valores":["Sim"]}}]'::jsonb
  else '[{"id":"fx_cpf","tipo":"cpf","rotulo":"CPF","obrigatorio":true,"meia":true},{"id":"fx_cep","tipo":"cep","rotulo":"CEP","obrigatorio":true,"meia":true}]'::jsonb end $$;

create or replace function cg_estado(f cg_formularios) returns text language sql stable security definer set search_path = public as $$
  select case when f.id is null or f.situacao in ('rascunho','arquivado') then 'nao_encontrado' when f.situacao = 'pausado' then 'pausado'
    when f.encerra_em < (now() at time zone 'America/Sao_Paulo')::date then 'encerrado'
    when f.vagas is not null and (select count(*) from cg_inscricoes i where i.formulario_id = f.id) >= f.vagas then 'esgotado' else 'ok' end $$;

create or replace function cg_publico(p_slug text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare f cg_formularios; e text;
begin
  select * into f from cg_formularios where slug = p_slug; e := cg_estado(f);
  if e <> 'ok' then return jsonb_build_object('estado', e); end if;
  return jsonb_build_object('estado','ok','titulo',coalesce(nullif(f.titulo,''),f.nome),'intro',f.intro,'mensagem_final',f.mensagem_final,'aceite',f.aceite,
    'novidades', case when f.rd_ativo then nullif(f.texto_novidades,'') end,
    'campos', cg_fixos(f.aceita_estrangeiro) || (select coalesce(jsonb_agg(c - 'rd' order by o),'[]') from jsonb_array_elements(f.campos) with ordinality t(c,o)));
end $$;

create or replace function cg_acordar() returns void language plpgsql security definer set search_path = public as $$
begin perform net.http_post(url := 'https://wainer.vps-kinghost.net/webhook/curso-gratis-cora', body := '{"acordar":true}'::jsonb, headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 8000);
exception when others then null; end $$; -- o fluxo também confere a fila sozinho a cada 5 min

create or replace function cg_inscrever(p_slug text, d jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare f cg_formularios; e text; c jsonb; cid text; v jsonb; s text; ok boolean; arr jsonb; x text; l jsonb := '{}'; est boolean;
begin
  if coalesce(d->>'site','') <> '' then return '{"ok":true}'; end if;
  if length(d::text) > 40000 then raise exception 'O envio ficou grande demais.'; end if;
  select * into f from cg_formularios where slug = p_slug for update; e := cg_estado(f);
  if e = 'esgotado' then raise exception 'As vagas deste curso acabaram.'; elsif e = 'encerrado' then raise exception 'As inscrições deste curso já terminaram.';
  elsif e <> 'ok' then raise exception 'Este formulário não está recebendo inscrições.'; end if;
  if d->>'aceite' is distinct from 'true' then raise exception 'Marque a autorização de uso dos dados para enviar.'; end if;
  if (select count(*) from cg_inscricoes where formulario_id = f.id and recebido_em > now() - interval '10 minutes') >= 400 then raise exception 'Muitos envios agora. Tente de novo em alguns minutos.'; end if;
  for c in select t.q from jsonb_array_elements(cg_fixos(f.aceita_estrangeiro) || f.campos) with ordinality t(q,o) order by o loop
    continue when c->>'tipo' = 'secao';
    cid := c->>'id'; v := d->'respostas'->cid;
    if jsonb_typeof(c->'se') = 'object' and coalesce(c->'se'->>'campo','') <> '' then
      ok := case jsonb_typeof(l->(c->'se'->>'campo')) when 'array' then exists(select 1 from jsonb_array_elements_text(l->(c->'se'->>'campo')) a where c->'se'->'valores' ? a)
        else coalesce(c->'se'->'valores' ? (l->>(c->'se'->>'campo')), false) end;
      continue when not ok;
    end if;
    if c->>'tipo' = 'multipla' then
      arr := '[]';
      if jsonb_typeof(v) = 'array' then for x in select distinct jsonb_array_elements_text(v) loop if c->'opcoes' ? x then arr := arr || to_jsonb(x); end if; end loop; end if;
      if jsonb_array_length(arr) = 0 then
        if coalesce((c->>'obrigatorio')::boolean,false) then raise exception 'Responda "%".', c->>'rotulo'; end if; continue; end if;
      l := l || jsonb_build_object(cid, arr);
    else
      s := form_limpar(c->>'tipo', c->>'rotulo', case when jsonb_typeof(v) in ('string','number') then v #>> '{}' end);
      if s is null then if coalesce((c->>'obrigatorio')::boolean,false) then raise exception 'Responda "%".', c->>'rotulo'; end if; continue; end if;
      if c->>'tipo' = 'escolha' and not (c->'opcoes' ? s) or c->>'tipo' = 'sim_nao' and s not in ('Sim','Não') then raise exception 'Escolha uma opção em "%".', c->>'rotulo'; end if;
      l := l || jsonb_build_object(cid, s);
    end if;
  end loop;
  if strpos(l->>'fx_nome',' ') = 0 then raise exception 'Informe o nome completo.'; end if;
  est := coalesce(l->>'fx_tem_cpf' = 'Não', false);
  if est and l->>'fx_celular' not like '+%' then raise exception 'Sem CPF, escreva o celular com + e o código do país.'; end if;
  -- quem já se inscreveu recebe a mesma resposta (não revela se a pessoa está na base)
  insert into cg_inscricoes(formulario_id, nome, email, celular, cpf, cep, estrangeiro, respostas, novidades, id_integracao)
  values (f.id, l->>'fx_nome', l->>'fx_email', l->>'fx_celular', l->>'fx_cpf', l->>'fx_cep', est, l - array['fx_nome','fx_email','fx_celular','fx_tem_cpf','fx_cpf','fx_cep'], coalesce(d->>'novidades' = 'true', false), f.id_integracao)
  on conflict do nothing;
  if found then perform cg_acordar(); end if;
  return '{"ok":true}';
end $$;

-- o que vai para o RD: conversão curso-gratis-<endereço>, etiquetas e campos escolhidos em cada pergunta
create or replace function cg_rd_payload(i cg_inscricoes, f cg_formularios) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare p jsonb; tags jsonb := jsonb_build_array('curso_gratis', 'curso_gratis_'||cg_slug(f.slug)); c jsonb; v jsonb; a text; r cg_rd_campos; tel text;
begin
  tel := case when i.celular like '+%' then regexp_replace(i.celular,'\D','','g') else '55'||i.celular end;
  p := jsonb_build_object('conversion_identifier','curso-gratis-'||f.slug,'email',i.email,'name',i.nome,'mobile_phone',tel,
    'legal_bases', jsonb_build_array(jsonb_build_object('category','communications','type','consent','status', case when i.novidades then 'granted' else 'declined' end)));
  if not i.estrangeiro then p := p || '{"country":"Brasil"}'; end if;
  for c in select * from jsonb_array_elements(f.campos) loop
    v := i.respostas->(c->>'id'); continue when v is null;
    if c->'rd'->>'modo' = 'tag' then
      for a in select * from jsonb_array_elements_text(case jsonb_typeof(v) when 'array' then v else jsonb_build_array(v) end) loop
        tags := tags || to_jsonb(left(cg_slug(c->'rd'->>'chave')||'_'||cg_slug(a), 100)); end loop;
    elsif c->'rd'->>'modo' = 'campo' then
      select * into r from cg_rd_campos where id = c->'rd'->>'campo';
      if r.tipo = 'STRING[]' then p := p || jsonb_build_object(r.id, case jsonb_typeof(v) when 'array' then v else jsonb_build_array(v) end);
      elsif r.id is not null then p := p || jsonb_build_object(r.id, case jsonb_typeof(v) when 'array' then to_jsonb((select string_agg(y,', ') from jsonb_array_elements_text(v) y)) else v end); end if;
    end if;
  end loop;
  return p || jsonb_build_object('tags', tags);
end $$;

create or replace function cg_avisar(p_id bigint) returns void language plpgsql security definer set search_path = public as $$
begin
  insert into portal_notificacoes(para, de, titulo, texto, link)
  select a.email, 'cora@wainerpsicologia.com.br', 'Curso gratuito com pendência', i.nome||' ('||f.nome||'): '||left(coalesce(i.motivo,'veja a inscrição'),200), 'marketing/cursos-gratis/#inscritos'
  from cg_inscricoes i join cg_formularios f on f.id = i.formulario_id cross join cg_acessos a where i.id = p_id
    and not exists(select 1 from portal_notificacoes n where n.para = a.email and n.titulo = 'Curso gratuito com pendência' and n.lida_em is null and n.criada_em > now() - interval '1 hour');
exception when others then null; end $$;

-- n8n: pega uma inscrição por vez, já com o curso, o aluno encontrado e o que falta fazer
create or replace function cg_n8n_pegar() returns setof jsonb language plpgsql security definer set search_path = public as $$
declare i cg_inscricoes; f cg_formularios; g cora_integracoes; al alunos; n int; cs text[]; v_emails text[]; v_aviso text; v_para text; v_ja boolean; v_nome text; hoje date := (now() at time zone 'America/Sao_Paulo')::date; q record;
begin
  for q in update cg_inscricoes set situacao = 'falhou', motivo = coalesce(motivo, 'O processamento parou em "'||coalesce(etapa,'início')||'" depois de várias tentativas.')
    where situacao = 'processando' and tentativas >= 5 and pego_em < now() - interval '20 minutes' returning id loop perform cg_avisar(q.id); end loop;
  update cg_inscricoes z set situacao = 'processando', tentativas = z.tentativas + 1, pego_em = now()
  where z.id = (select x.id from cg_inscricoes x where (x.situacao = 'pendente' and x.proxima_em <= now()) or (x.situacao = 'processando' and x.pego_em < now() - interval '20 minutes')
    order by x.proxima_em, x.id limit 1 for update skip locked) returning z.* into i;
  if i.id is null then return; end if;
  select * into f from cg_formularios where id = i.formulario_id;
  select * into g from cora_integracoes where id = i.id_integracao;
  cs := cg_lista(g.dados->>'IDCurso');
  if i.cpf is not null then
    select count(*) into n from alunos where lpad(regexp_replace(coalesce("CPF",''),'\D','','g'),11,'0') = i.cpf;
    if n = 1 then select * into al from alunos where lpad(regexp_replace(coalesce("CPF",''),'\D','','g'),11,'0') = i.cpf;
    elsif n > 1 then v_aviso := 'Há '||n||' alunos com este CPF no Cora Wainer.'; end if;
  end if;
  if al."IDAluno" is null and coalesce(n,0) = 0 then
    select count(*) into n from alunos a where cora_aluno_emails(a."Email", a."EmailMoodle", a."EmailsAlternativos") @> array[i.email];
    if n = 1 then
      select * into al from alunos a where cora_aluno_emails(a."Email", a."EmailMoodle", a."EmailsAlternativos") @> array[i.email];
      if i.cpf is not null and coalesce(regexp_replace(al."CPF",'\D','','g'),'') not in ('', i.cpf) then v_aviso := 'O e-mail já é de outro aluno ('||al."NomeCompleto"||'), com CPF diferente.'; al := null; end if;
    elsif n > 1 then v_aviso := 'Há '||n||' alunos com este e-mail no Cora Wainer.'; end if;
  end if;
  v_para := i.email;
  if al."IDAluno" is not null then
    v_emails := cora_aluno_emails(al."Email", al."EmailMoodle", al."EmailsAlternativos");
    -- aluno conhecido: o acesso e o e-mail vão para o cadastro dele, nunca para um e-mail novo digitado num formulário público
    v_para := lower(coalesce(nullif(btrim(al."EmailMoodle"),''), nullif(btrim(al."Email"),''), i.email));
    if v_emails is not null and cardinality(v_emails) > 0 and not v_emails @> array[i.email] then v_aviso := 'Já é aluno(a) com outro e-mail: o acesso foi para '||v_para||', e não para '||i.email||'.'; end if;
  end if;
  v_ja := i.ja_tem or (i.negocio_id is null and al."IDAluno" is not null and cardinality(cs) > 0 and not exists(select 1 from unnest(cs) c where not exists(
    select 1 from matriculas m where m."IDAluno" = al."IDAluno" and m."IDCurso" = c and m."StatusMatricula" = 'Ativa' and (m."DataFimAcesso" is null or m."DataFimAcesso" >= hoje))));
  select x.nome into v_nome from _cg_cursos() x where x.id = i.id_integracao;
  v_nome := coalesce(v_nome, i.nome_curso, g.dados->>'TítuloPipedrive');
  update cg_inscricoes set ja_tem = v_ja, id_aluno = al."IDAluno", aviso = v_aviso, id_curso = g.dados->>'IDCurso', nome_curso = v_nome, email_para = v_para, etapa = 'Começou' where id = i.id;
  return next jsonb_build_object('inscricao_id', i.id, 'formulario', f.nome, 'slug', f.slug, 'nome', i.nome, 'email', i.email, 'celular', i.celular, 'cpf', i.cpf, 'cep', i.cep, 'estrangeiro', i.estrangeiro,
    'ja_tem', v_ja, 'aviso', v_aviso, 'email_acesso', v_para, 'tentativas', i.tentativas, 'pessoa_id', i.pessoa_id, 'negocio_id', i.negocio_id, 'recebido_em', i.recebido_em,
    'moodle_ok', i.moodle_ok, 'email_ok', i.email_ok, 'matricula_ok', i.matricula_ok, 'rd_ok', i.rd_ok, 'rd_ativo', f.rd_ativo, 'rd', cg_rd_payload(i, f),
    'produto_id', nullif(regexp_replace(coalesce(g.dados->>'IDPipedrive',''),'\D','','g'),''), 'titulo', btrim(g.dados->>'TítuloPipedrive'), 'id_curso', g.dados->>'IDCurso', 'nome_curso', v_nome,
    'id_modelo', btrim(g.dados->>'IDModeloEmailLiberacao'), 'moodle_usuario_id', case when al."IDMoodleUsuario" ~ '^\d+$' then al."IDMoodleUsuario"::bigint end,
    'moodle_coortes', to_jsonb(cg_lista(g.dados->>'IDCoortesMoodle')), 'moodle_cursos', to_jsonb(cg_lista(g.dados->>'IDMoodle')), 'fim_acesso', cg_fim_acesso(g.dados, (i.recebido_em at time zone 'America/Sao_Paulo')::date),
    'respostas', (select coalesce(jsonb_agg(jsonb_build_array(c->>'rotulo', case jsonb_typeof(i.respostas->(c->>'id')) when 'array' then (select string_agg(y,', ') from jsonb_array_elements_text(i.respostas->(c->>'id')) y) else i.respostas->>(c->>'id') end) order by o),'[]')
      from jsonb_array_elements(f.campos) with ordinality t(c,o) where i.respostas ? (c->>'id')));
end $$;

create or replace function cg_n8n_gravar(p_id bigint, p jsonb) returns void language sql security definer set search_path = public as $$
  update cg_inscricoes set etapa = coalesce(p->>'etapa', etapa), pessoa_id = coalesce((p->>'pessoa_id')::bigint, pessoa_id), negocio_id = coalesce((p->>'negocio_id')::bigint, negocio_id),
    moodle_ok = coalesce((p->>'moodle_ok')::boolean, moodle_ok), moodle_usuario_id = coalesce((p->>'moodle_usuario_id')::bigint, moodle_usuario_id), moodle_detalhe = coalesce(p->>'moodle_detalhe', moodle_detalhe),
    email_ok = coalesce((p->>'email_ok')::boolean, email_ok), rd_ok = coalesce((p->>'rd_ok')::boolean, rd_ok), rd_detalhe = coalesce(p->>'rd_detalhe', rd_detalhe), aviso = coalesce(p->>'aviso', aviso) where id = p_id $$;

-- fecha a rodada: matrícula e contrato são conferidos aqui, nas tabelas, e não pelo retorno do fluxo
create or replace function cg_n8n_concluir(p_id bigint, p_problemas jsonb default '[]') returns jsonb language plpgsql security definer set search_path = public as $$
declare i cg_inscricoes; f cg_formularios; b text; v_mat text; v_ctr text; v_al text; n int; nc int; pr text[]; esperado int; v_ok boolean;
begin
  select * into i from cg_inscricoes where id = p_id for update; if i.id is null then return null; end if;
  select * into f from cg_formularios where id = i.formulario_id;
  pr := array(select jsonb_array_elements_text(coalesce(p_problemas,'[]')));
  if not i.ja_tem then
    esperado := greatest(cardinality(cg_lista(i.id_curso)), 1); b := 'MT9P'||i.negocio_id;
    select count(*), string_agg(m."IDMatrícula", ', '), min(m."IDAluno"), count(c."IDContrato"), string_agg(c."IDContrato", ', ') into n, v_mat, v_al, nc, v_ctr
      from matriculas m left join contratos_financeiros c on c."IDMatrícula" = m."IDMatrícula" where m."IDMatrícula" = b or left(m."IDMatrícula", length(b)+2) = b||'__';
    if i.negocio_id is null then n := 0; nc := 0; v_mat := null; v_ctr := null; end if;
    update cg_inscricoes set matricula_ok = n >= esperado, id_matricula = v_mat, contrato_ok = nc >= esperado, id_contrato = v_ctr, id_aluno = coalesce(v_al, id_aluno) where id = p_id returning * into i;
    if not i.matricula_ok then pr := pr || ('Matrícula: '||coalesce((select string_agg(distinct coalesce(nullif(e."Mensagem",''), e."Status"),'; ') from erros_automacoes e where e."IDNegocio"::text = i.negocio_id::text and e."Tratamento" = 'PENDENTE'), 'ainda não apareceu no Cora Wainer'));
    elsif not i.contrato_ok then pr := pr || 'Contrato financeiro: não foi criado com a matrícula'::text; end if;
    if not i.moodle_ok and not exists(select 1 from unnest(pr) x where x like 'Moodle%') then pr := pr || 'Moodle: acesso não liberado'::text; end if;
  end if;
  if not i.email_ok and not exists(select 1 from unnest(pr) x where x like 'E-mail%') then pr := pr || 'E-mail: boas-vindas não enviado'::text; end if;
  if f.rd_ativo and not i.rd_ok and not exists(select 1 from unnest(pr) x where x like 'RD%') then pr := pr || 'RD Station: resposta não registrada'::text; end if;
  v_ok := cardinality(pr) = 0;
  update cg_inscricoes set motivo = nullif(left(array_to_string(pr,' | '),1500),''), etapa = case when v_ok then 'Pronto' else 'Com pendência' end,
    situacao = case when v_ok and i.ja_tem then 'ja_tinha' when v_ok then 'concluida' when i.tentativas >= 5 then 'falhou' else 'pendente' end,
    proxima_em = now() + make_interval(mins => 10 * greatest(i.tentativas,1)), concluido_em = case when v_ok then now() end where id = p_id returning * into i;
  if i.situacao = 'falhou' then perform cg_avisar(p_id); end if;
  return jsonb_build_object('ok', v_ok, 'situacao', i.situacao, 'problemas', to_jsonb(pr), 'negocio_id', i.negocio_id, 'matricula', i.id_matricula, 'contrato', i.id_contrato);
end $$;

create or replace function cg_n8n_rd_campos(p jsonb) returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if jsonb_typeof(p) <> 'array' or jsonb_array_length(p) = 0 then return 0; end if;
  insert into cg_rd_campos(id, nome, tipo, opcoes, atualizado_em) select x->>'id', x->>'nome', x->>'tipo', coalesce(x->'opcoes','[]'), now() from jsonb_array_elements(p) x
  on conflict (id) do update set nome = excluded.nome, tipo = excluded.tipo, opcoes = excluded.opcoes, atualizado_em = now();
  get diagnostics n = row_count;
  delete from cg_rd_campos where not exists(select 1 from jsonb_array_elements(p) x where x->>'id' = cg_rd_campos.id); return n;
end $$;
create or replace function cg_moodle_pode() returns boolean language sql immutable set search_path = public as $$ select true $$; -- só a service role executa: é a senha da Edge Function cursos-gratis-moodle

create or replace function cg_reprocessar(p_id bigint default null) returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not cg_pode() then raise exception 'Sem permissão.'; end if;
  update cg_inscricoes set situacao = 'pendente', tentativas = 0, proxima_em = now() where (id = p_id and situacao in ('falhou','pendente')) or (p_id is null and situacao = 'falhou');
  get diagnostics n = row_count; if n > 0 then perform cg_acordar(); end if; return n;
end $$;
create or replace function cg_rd_atualizar() returns void language plpgsql security definer set search_path = public as $$
begin
  if not cg_pode() then raise exception 'Sem permissão.'; end if;
  perform net.http_post(url := 'https://wainer.vps-kinghost.net/webhook/curso-gratis-rd-campos', body := '{}'::jsonb, headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 8000);
end $$;

create or replace function cg_resumo() returns table(id uuid, total bigint, liberados bigint, andamento bigint, falhas bigint, ultima timestamptz) language sql stable security definer set search_path = public as $$
  select i.formulario_id, count(*), count(*) filter (where situacao in ('concluida','ja_tinha')), count(*) filter (where situacao in ('pendente','processando')), count(*) filter (where situacao = 'falhou'), max(recebido_em)
  from cg_inscricoes i where cg_pode() group by 1 $$;

revoke execute on function cg_resumo(), cg_pode(), cg_slug(text), cg_lista(text), cg_fim_acesso(jsonb,date), _cg_cursos(), cg_cursos(), cg_form_antes(), cg_fixos(boolean), cg_estado(cg_formularios), cg_publico(text), cg_acordar(), cg_inscrever(text,jsonb),
  cg_rd_payload(cg_inscricoes,cg_formularios), cg_avisar(bigint), cg_n8n_pegar(), cg_n8n_gravar(bigint,jsonb), cg_n8n_concluir(bigint,jsonb), cg_n8n_rd_campos(jsonb), cg_moodle_pode(), cg_reprocessar(bigint), cg_rd_atualizar() from public, anon, authenticated;
grant execute on function cg_publico(text), cg_inscrever(text,jsonb) to anon, authenticated;
grant execute on function cg_resumo(), cg_pode(), cg_cursos(), cg_reprocessar(bigint), cg_rd_atualizar() to authenticated;
grant execute on function cg_n8n_pegar(), cg_n8n_gravar(bigint,jsonb), cg_n8n_concluir(bigint,jsonb), cg_n8n_rd_campos(jsonb), cg_moodle_pode() to service_role;
