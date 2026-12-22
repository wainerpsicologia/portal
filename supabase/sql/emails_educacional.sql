-- =====================================================================
-- E-mails do Educacional no Cora Wainer (22/12/2026)
-- Os modelos saem do Google Docs: o texto fica em modelos_email.corpo_html (editável na tela
-- Educacional › E-mails do educacional), com anexos no Storage (bucket emails-educacional),
-- tipos de e-mail (email_tipos), cursos vinculados e histórico de versões.
-- Boas-vindas (Liberação de acesso): o vínculo com curso/produto é a coluna IDModeloEmailLiberacao
-- das linhas do Mapeamento de integrações (a mesma que os fluxos leem). Outros tipos: modelos_email_vinculos.
-- Envio: fila email_fila (Andamento, teste) e subfluxo n8n "E-MAILS · Sub · Enviar modelo do educacional",
-- que monta o texto, baixa os anexos e envia pelo Gmail do Educacional.
-- =====================================================================

-- ---------- tipos ----------
create table if not exists public.email_tipos (
  id text primary key,
  nome text not null unique,
  descricao text,
  quando_sai text,
  usa_mapeamento boolean not null default false,
  ordem integer not null default 100,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
alter table public.email_tipos enable row level security;
drop policy if exists email_tipos_ler on public.email_tipos;
create policy email_tipos_ler on public.email_tipos for select to authenticated using ((select portal_tem('educacional.emails')));
insert into public.email_tipos (id, nome, descricao, quando_sai, usa_mapeamento, ordem) values
 ('liberacao', 'Liberação de acesso', 'E-mail de boas-vindas com o acesso ao curso.',
  'Sai sozinho quando a atividade "E-mail de liberação de acesso" é concluída no Pipedrive e nos cursos cortesia; também pelo botão "Enviar e-mail de boas-vindas" do Andamento. O e-mail de cada curso ou produto é o vinculado aqui (coluna do Mapeamento de integrações).', true, 1),
 ('documentos', 'Solicitação de documentos', 'Pede os documentos de matrícula das Pós.',
  'Sai sozinho quando a atividade "E-mail solicitação de documentação" é concluída no Pipedrive (um modelo para todas as Pós).', false, 2),
 ('laboratorio', 'Acesso ao Laboratório', 'Envia o código do Laboratório Wainer (Pós TCC).',
  'Sai sozinho quando a atividade "E-mail do código de laboratório" é concluída no Pipedrive; o fluxo reserva um código livre.', false, 3),
 ('outro', 'Outro', 'E-mails avulsos do Educacional.', 'Sem envio automático: use o teste ou peça uma automação.', false, 99)
on conflict (id) do nothing;

-- ---------- modelos ----------
alter table public.modelos_email add column if not exists corpo_html text;
alter table public.modelos_email add column if not exists nome_remetente text default 'Educacional Wainer Psicologia';
alter table public.modelos_email add column if not exists atualizado_por text;
alter table public.modelos_email enable row level security;
drop policy if exists modelos_email_ler_portal on public.modelos_email;
create policy modelos_email_ler_portal on public.modelos_email for select to authenticated using ((select portal_tem('educacional.emails')));

create table if not exists public.modelos_email_versoes (
  id bigserial primary key,
  id_modelo text not null references public.modelos_email(id_modelo) on update cascade on delete cascade,
  assunto text, corpo_html text, salvo_por text, salvo_em timestamptz not null default now()
);
create index if not exists modelos_email_versoes_idx on public.modelos_email_versoes (id_modelo, salvo_em desc);
alter table public.modelos_email_versoes enable row level security;

create table if not exists public.modelos_email_vinculos (
  id bigserial primary key,
  id_modelo text not null references public.modelos_email(id_modelo) on update cascade on delete cascade,
  id_curso text not null,
  criado_por text, criado_em timestamptz not null default now(),
  unique (id_modelo, id_curso)
);
alter table public.modelos_email_vinculos enable row level security;
drop policy if exists modelos_email_vinculos_ler on public.modelos_email_vinculos;
create policy modelos_email_vinculos_ler on public.modelos_email_vinculos for select to authenticated using ((select portal_tem('educacional.emails')));

create table if not exists public.modelos_email_anexos (
  id uuid primary key default gen_random_uuid(),
  id_modelo text not null references public.modelos_email(id_modelo) on update cascade on delete cascade,
  nome text not null, caminho text not null unique, tamanho bigint, mime text,
  criado_por text, criado_em timestamptz not null default now()
);
alter table public.modelos_email_anexos enable row level security;
drop policy if exists modelos_email_anexos_ler on public.modelos_email_anexos;
create policy modelos_email_anexos_ler on public.modelos_email_anexos for select to authenticated using ((select portal_tem('educacional.emails')));

-- ---------- Storage dos anexos (privado, 10 MB por arquivo) ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('emails-educacional', 'emails-educacional', false, 10485760)
on conflict (id) do update set public = false, file_size_limit = 10485760;
drop policy if exists emails_edu_ler on storage.objects;
create policy emails_edu_ler on storage.objects for select to authenticated
  using (bucket_id = 'emails-educacional' and (select portal_tem('educacional.emails')));
drop policy if exists emails_edu_subir on storage.objects;
create policy emails_edu_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'emails-educacional' and (select portal_tem('educacional.emails_editar')));
drop policy if exists emails_edu_apagar on storage.objects;
create policy emails_edu_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'emails-educacional' and (select portal_tem('educacional.emails_editar')));

-- ---------- fila de envio (Andamento e testes) ----------
create table if not exists public.email_fila (
  id bigserial primary key,
  origem text not null check (origem in ('andamento', 'teste')),
  id_modelo text not null references public.modelos_email(id_modelo) on update cascade,
  para text not null,
  campos jsonb not null default '{}'::jsonb,
  id_matricula text, id_aluno text, id_curso text,
  status text not null default 'pendente' check (status in ('pendente', 'processando', 'enviado', 'erro')),
  erro text, gmail_id text, assunto_final text,
  tentativas integer not null default 0,
  pedido_por text, pedido_em timestamptz not null default now(), pego_em timestamptz, feito_em timestamptz
);
create index if not exists email_fila_mat_idx on public.email_fila (id_matricula, pedido_em desc);
create index if not exists email_fila_status_idx on public.email_fila (status);
alter table public.email_fila enable row level security;
drop policy if exists email_fila_ler on public.email_fila;
create policy email_fila_ler on public.email_fila for select to authenticated
  using ((select portal_tem('educacional.emails')) or (select portal_tem('educacional.novos')));

-- ---------- funções da tela ----------
create or replace function public.email_ids_curso(p text)
returns text[] language sql immutable set search_path = public as $$
  select array_remove(regexp_split_to_array(btrim(coalesce(p, '')), '\s*[,;]\s*'), '')
$$;

create or replace function public.email_modelos_lista()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not portal_tem('educacional.emails') then raise exception 'Sem permissão'; end if;
  return jsonb_build_object(
    'pode_editar', portal_tem('educacional.emails_editar'),
    'tipos', (select coalesce(jsonb_agg(to_jsonb(t) order by t.ordem, t.nome), '[]') from email_tipos t),
    'cursos', (select coalesce(jsonb_agg(jsonb_build_object('id', c."IDCurso", 'nome', coalesce(c."NomeCurso", c."IDCurso"), 'cat', c."CategoriaCurso", 'situacao', c."Situacao") order by c."NomeCurso"), '[]') from cursos c),
    'modelos', (select coalesce(jsonb_agg(x order by x->>'tipo_ordem', x->>'nome'), '[]') from (
      select jsonb_build_object(
        'id', m.id_modelo, 'nome', m.nome_modelo, 'tipo', m.finalidade, 'tipo_ordem', lpad(coalesce(t.ordem, 999)::text, 4, '0'),
        'assunto', m.assunto, 'ativo', m.ativo, 'atualizado_em', m.atualizado_em, 'atualizado_por', m.atualizado_por,
        'tem_texto', coalesce(m.corpo_html, '') <> '', 'observacoes', m.observacoes,
        'anexos', (select count(*) from modelos_email_anexos a where a.id_modelo = m.id_modelo),
        'cursos', (select coalesce(jsonb_agg(distinct c), '[]') from (
                     select unnest(email_ids_curso(i.dados->>'IDCurso')) c from cora_integracoes i
                     where i.ativo and i.dados->>'IDModeloEmailLiberacao' = m.id_modelo
                     union select v.id_curso from modelos_email_vinculos v where v.id_modelo = m.id_modelo) z),
        'envios_30d', (select count(*) from envios_email e where e.id_modelo = m.id_modelo and e.status = 'Enviado' and e.criado_em > now() - interval '30 days'),
        'ultimo_envio', (select max(e.enviado_em) from envios_email e where e.id_modelo = m.id_modelo and e.status = 'Enviado')) x
      from modelos_email m left join email_tipos t on t.nome = m.finalidade) y));
end $$;
revoke execute on function public.email_modelos_lista() from public, anon;
grant execute on function public.email_modelos_lista() to authenticated;

create or replace function public.email_modelo(p_id text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare m modelos_email;
begin
  if not portal_tem('educacional.emails') then raise exception 'Sem permissão'; end if;
  select * into m from modelos_email where id_modelo = p_id;
  if m.id_modelo is null then raise exception 'Modelo % não encontrado', p_id; end if;
  return to_jsonb(m) || jsonb_build_object(
    'anexos', (select coalesce(jsonb_agg(to_jsonb(a) order by a.criado_em), '[]') from modelos_email_anexos a where a.id_modelo = p_id),
    'linhas', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'id_integracao', i.dados->>'IDIntegracao', 'origem', i.dados->>'Origem',
                 'titulo', coalesce(nullif(i.dados->>'TítuloPipedrive', ''), nullif(i.dados->>'NomesAlternativos', ''), i.dados->>'IDIntegracao'),
                 'cursos', email_ids_curso(i.dados->>'IDCurso'), 'turma', nullif(i.dados->>'IDTurma', '')) order by i.dados->>'IDCurso', i.dados->>'TítuloPipedrive'), '[]')
               from cora_integracoes i where i.ativo and i.dados->>'IDModeloEmailLiberacao' = p_id),
    'vinculos', (select coalesce(jsonb_agg(v.id_curso order by v.id_curso), '[]') from modelos_email_vinculos v where v.id_modelo = p_id),
    'versoes', (select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'por', v.salvo_por, 'em', v.salvo_em, 'assunto', v.assunto) order by v.salvo_em desc), '[]')
                from (select * from modelos_email_versoes where id_modelo = p_id order by salvo_em desc limit 15) v),
    'envios', (select coalesce(jsonb_agg(jsonb_build_object('em', e.enviado_em, 'para', e.email_aluno, 'nome', e.nome_aluno, 'origem', e.origem) order by e.enviado_em desc), '[]')
               from (select * from envios_email where id_modelo = p_id and status = 'Enviado' order by enviado_em desc nulls last limit 10) e));
end $$;
revoke execute on function public.email_modelo(text) from public, anon;
grant execute on function public.email_modelo(text) to authenticated;

-- Linhas do Mapeamento de um curso (para escolher os produtos que usam um e-mail de boas-vindas)
create or replace function public.email_linhas_curso(p_id_curso text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not portal_tem('educacional.emails') then raise exception 'Sem permissão'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'id_integracao', i.dados->>'IDIntegracao', 'origem', i.dados->>'Origem',
            'titulo', coalesce(nullif(i.dados->>'TítuloPipedrive', ''), nullif(i.dados->>'NomesAlternativos', ''), i.dados->>'IDIntegracao'),
            'turma', nullif(i.dados->>'IDTurma', ''), 'modelo', nullif(i.dados->>'IDModeloEmailLiberacao', ''),
            'combo', cardinality(email_ids_curso(i.dados->>'IDCurso')) > 1) order by i.dados->>'TítuloPipedrive'), '[]')
          from cora_integracoes i where i.ativo and p_id_curso = any (email_ids_curso(i.dados->>'IDCurso')));
end $$;
revoke execute on function public.email_linhas_curso(text) from public, anon;
grant execute on function public.email_linhas_curso(text) to authenticated;

create or replace function public.email_modelo_salvar(p jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare v_id text := nullif(p->>'id', ''); v_quem text := coalesce(auth.jwt()->>'email', 'portal'); v_antes modelos_email; v_html text;
begin
  if not portal_tem('educacional.emails_editar') then raise exception 'Sem permissão para editar e-mails'; end if;
  if coalesce(btrim(p->>'nome'), '') = '' then raise exception 'Dê um nome ao e-mail.'; end if;
  if coalesce(btrim(p->>'assunto'), '') = '' then raise exception 'Preencha o assunto.'; end if;
  if not exists (select 1 from email_tipos where nome = p->>'tipo') then raise exception 'Escolha o tipo de e-mail.'; end if;
  v_html := p->>'corpo_html';
  if v_html ~* '<\s*(script|iframe|object|embed|form)' or v_html ~* '\son\w+\s*=' or v_html ~* 'javascript:' then raise exception 'O texto tem código não permitido.'; end if;
  if v_id is null then
    select 'MOD' || lpad((coalesce(max(substring(id_modelo from '^MOD(\d+)$')::int), 0) + 1)::text, 3, '0') into v_id from modelos_email;
    insert into modelos_email (id_modelo, nome_modelo, finalidade, assunto, corpo_html, remetente, nome_remetente, ativo, observacoes, atualizado_por, criado_em, atualizado_em)
    values (v_id, btrim(p->>'nome'), p->>'tipo', btrim(p->>'assunto'), v_html, 'educacional@wainerpsicologia.com.br',
            coalesce(nullif(btrim(p->>'nome_remetente'), ''), 'Educacional Wainer Psicologia'), coalesce((p->>'ativo')::boolean, true), nullif(p->>'observacoes', ''), v_quem, now(), now());
  else
    select * into v_antes from modelos_email where id_modelo = v_id for update;
    if v_antes.id_modelo is null then raise exception 'Modelo % não encontrado', v_id; end if;
    if v_antes.corpo_html is distinct from v_html or v_antes.assunto is distinct from btrim(p->>'assunto') then
      insert into modelos_email_versoes (id_modelo, assunto, corpo_html, salvo_por) values (v_id, v_antes.assunto, v_antes.corpo_html, coalesce(v_antes.atualizado_por, 'antes do Cora Wainer'));
    end if;
    update modelos_email set nome_modelo = btrim(p->>'nome'), finalidade = p->>'tipo', assunto = btrim(p->>'assunto'), corpo_html = v_html,
           nome_remetente = coalesce(nullif(btrim(p->>'nome_remetente'), ''), 'Educacional Wainer Psicologia'),
           ativo = coalesce((p->>'ativo')::boolean, ativo), observacoes = nullif(p->>'observacoes', ''), atualizado_por = v_quem, atualizado_em = now()
    where id_modelo = v_id;
  end if;
  return v_id;
end $$;
revoke execute on function public.email_modelo_salvar(jsonb) from public, anon;
grant execute on function public.email_modelo_salvar(jsonb) to authenticated;

create or replace function public.email_modelo_restaurar(p_versao bigint)
returns text language plpgsql security definer set search_path = public as $$
declare v modelos_email_versoes;
begin
  if not portal_tem('educacional.emails_editar') then raise exception 'Sem permissão para editar e-mails'; end if;
  select * into v from modelos_email_versoes where id = p_versao;
  if v.id is null then raise exception 'Versão não encontrada'; end if;
  perform email_modelo_salvar((select jsonb_build_object('id', m.id_modelo, 'nome', m.nome_modelo, 'tipo', m.finalidade, 'assunto', v.assunto,
          'corpo_html', v.corpo_html, 'nome_remetente', m.nome_remetente, 'ativo', m.ativo, 'observacoes', m.observacoes) from modelos_email m where m.id_modelo = v.id_modelo));
  return v.id_modelo;
end $$;
revoke execute on function public.email_modelo_restaurar(bigint) from public, anon;
grant execute on function public.email_modelo_restaurar(bigint) to authenticated;

-- Vincular/desvincular. Boas-vindas: grava IDModeloEmailLiberacao nas linhas do Mapeamento (p_linhas);
-- outros tipos: curso em modelos_email_vinculos (p_curso).
create or replace function public.email_vincular(p_id_modelo text, p_linhas text[] default null, p_curso text default null, p_ligar boolean default true)
returns integer language plpgsql security definer set search_path = public as $$
declare v_quem text := coalesce(auth.jwt()->>'email', 'portal'); n integer := 0;
begin
  if not portal_tem('educacional.emails_editar') then raise exception 'Sem permissão para editar e-mails'; end if;
  if not exists (select 1 from modelos_email where id_modelo = p_id_modelo) then raise exception 'Modelo não encontrado'; end if;
  if p_linhas is not null then
    if p_ligar then
      update cora_integracoes set dados = jsonb_set(dados, '{IDModeloEmailLiberacao}', to_jsonb(p_id_modelo)), updated_at = now(), atualizado_por = v_quem
      where id::text = any (p_linhas) and coalesce(dados->>'IDModeloEmailLiberacao', '') is distinct from p_id_modelo;
    else
      update cora_integracoes set dados = jsonb_set(dados, '{IDModeloEmailLiberacao}', '""'::jsonb), updated_at = now(), atualizado_por = v_quem
      where id::text = any (p_linhas) and dados->>'IDModeloEmailLiberacao' = p_id_modelo;
    end if;
    get diagnostics n = row_count;
  end if;
  if p_curso is not null then
    if p_ligar then insert into modelos_email_vinculos (id_modelo, id_curso, criado_por) values (p_id_modelo, p_curso, v_quem) on conflict do nothing;
    else delete from modelos_email_vinculos where id_modelo = p_id_modelo and id_curso = p_curso; end if;
    get diagnostics n = row_count;
  end if;
  return n;
end $$;
revoke execute on function public.email_vincular(text, text[], text, boolean) from public, anon;
grant execute on function public.email_vincular(text, text[], text, boolean) to authenticated;

create or replace function public.email_anexo_registrar(p_id_modelo text, p_nome text, p_caminho text, p_tamanho bigint, p_mime text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if not portal_tem('educacional.emails_editar') then raise exception 'Sem permissão para editar e-mails'; end if;
  if p_caminho !~ ('^' || p_id_modelo || '/') then raise exception 'Caminho inválido'; end if;
  insert into modelos_email_anexos (id_modelo, nome, caminho, tamanho, mime, criado_por)
  values (p_id_modelo, p_nome, p_caminho, p_tamanho, p_mime, coalesce(auth.jwt()->>'email', 'portal')) returning id into v;
  return v;
end $$;
revoke execute on function public.email_anexo_registrar(text, text, text, bigint, text) from public, anon;
grant execute on function public.email_anexo_registrar(text, text, text, bigint, text) to authenticated;

create or replace function public.email_anexo_remover(p_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v text;
begin
  if not portal_tem('educacional.emails_editar') then raise exception 'Sem permissão para editar e-mails'; end if;
  delete from modelos_email_anexos where id = p_id returning caminho into v;
  return v;   -- a tela apaga o arquivo do Storage com esse caminho
end $$;
revoke execute on function public.email_anexo_remover(uuid) from public, anon;
grant execute on function public.email_anexo_remover(uuid) to authenticated;

create or replace function public.email_tipo_salvar(p jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare v_id text;
begin
  if not portal_tem('educacional.emails_editar') then raise exception 'Sem permissão para editar e-mails'; end if;
  if coalesce(btrim(p->>'nome'), '') = '' then raise exception 'Dê um nome ao tipo.'; end if;
  v_id := coalesce(nullif(p->>'id', ''), trim(both '_' from regexp_replace(lower(unaccent(btrim(p->>'nome'))), '[^a-z0-9]+', '_', 'g')));
  insert into email_tipos (id, nome, descricao, quando_sai, ordem)
  values (v_id, btrim(p->>'nome'), nullif(p->>'descricao', ''), coalesce(nullif(p->>'quando_sai', ''), 'Sem envio automático: use o teste ou peça uma automação.'), coalesce((p->>'ordem')::int, 50))
  on conflict (id) do update set descricao = excluded.descricao, quando_sai = case when email_tipos.usa_mapeamento or email_tipos.id in ('documentos', 'laboratorio') then email_tipos.quando_sai else excluded.quando_sai end,
     nome = case when email_tipos.id in ('liberacao', 'documentos', 'laboratorio') then email_tipos.nome else excluded.nome end;
  return v_id;
end $$;
revoke execute on function public.email_tipo_salvar(jsonb) from public, anon;
grant execute on function public.email_tipo_salvar(jsonb) to authenticated;

-- ---------- texto pronto ----------
create or replace function public.email_render(p_html text, p_campos jsonb)
returns text language plpgsql immutable set search_path = public as $$
declare k text; v text; h text := coalesce(p_html, '');
begin
  for k, v in select key, value from jsonb_each_text(coalesce(p_campos, '{}')) loop
    if coalesce(v, '') <> '' then h := regexp_replace(h, '\{\{\s*' || k || '\s*\}\}', replace(replace(replace(replace(v, '\', '\\'), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), 'g'); end if;
  end loop;
  return h;
end $$;

create or replace function public.email_html_final(p_corpo text)
returns text language sql immutable set search_path = public as $$
  select '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#222222">'
    || replace(replace(replace(replace(coalesce(p_corpo, ''), '<p>', '<p style="margin:0">'), '<ul>', '<ul style="margin:0 0 0 22px;padding:0">'), '<ol>', '<ol style="margin:0 0 0 22px;padding:0">'), '<h3>', '<h3 style="margin:8px 0 4px;font-size:16px">')
    || '</div>'
$$;

-- Prévia na tela: com os dados de um aluno de exemplo
create or replace function public.email_edu_previa(p_id_modelo text, p_assunto text, p_corpo text, p_campos jsonb default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c jsonb := coalesce(p_campos, '{"nome":"Maria da Silva","primeiro_nome":"Maria","email":"maria@exemplo.com","curso":"Pós-Graduação em Terapia Cognitivo-Comportamental","curso_maiusculo":"PÓS-GRADUAÇÃO EM TERAPIA COGNITIVO-COMPORTAMENTAL","turma":"Turma 12","codigo_laboratorio":"ABC-1234","data_hoje":"22/12/2026"}'::jsonb);
begin
  if not portal_tem('educacional.emails') then raise exception 'Sem permissão'; end if;
  return jsonb_build_object('assunto', email_render(p_assunto, c), 'html', email_html_final(email_render(p_corpo, c)));
end $$;
revoke execute on function public.email_edu_previa(text, text, text, jsonb) from public, anon;
grant execute on function public.email_edu_previa(text, text, text, jsonb) to authenticated;

-- Teste: manda o e-mail (com os dados de exemplo e os anexos) para quem pediu
create or replace function public.email_edu_testar(p_id_modelo text, p_para text default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare v bigint; v_para text := lower(btrim(coalesce(nullif(p_para, ''), auth.jwt()->>'email')));
begin
  if not portal_tem('educacional.emails') then raise exception 'Sem permissão'; end if;
  if v_para !~ '^[^@\s]+@wainerpsicologia\.com\.br$' then raise exception 'O teste só vai para e-mails @wainerpsicologia.com.br.'; end if;
  insert into email_fila (origem, id_modelo, para, campos, pedido_por)
  values ('teste', p_id_modelo, v_para, '{"nome":"Maria da Silva (teste)","primeiro_nome":"Maria","email":"maria@exemplo.com","curso":"Curso de exemplo","curso_maiusculo":"CURSO DE EXEMPLO","turma":"Turma 12","codigo_laboratorio":"ABC-1234 (teste)"}'::jsonb,
          coalesce(auth.jwt()->>'email', 'portal'))
  returning id into v;
  return v;
end $$;
revoke execute on function public.email_edu_testar(text, text) from public, anon;
grant execute on function public.email_edu_testar(text, text) to authenticated;

-- ---------- n8n ----------
create or replace function public.email_modelo_conteudo(p_id_modelo text, p_campos jsonb default '{}'::jsonb)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id_modelo', m.id_modelo, 'ativo', m.ativo, 'tem_texto', coalesce(m.corpo_html, '') <> '',
    'assunto', email_render(m.assunto, p_campos), 'html', email_html_final(email_render(m.corpo_html, p_campos)),
    'nome_remetente', coalesce(m.nome_remetente, 'Educacional Wainer Psicologia'),
    'anexos', (select coalesce(jsonb_agg(jsonb_build_object('nome', a.nome, 'caminho', a.caminho, 'mime', a.mime) order by a.criado_em), '[]') from modelos_email_anexos a where a.id_modelo = m.id_modelo))
  from modelos_email m where m.id_modelo = p_id_modelo
$$;
revoke execute on function public.email_modelo_conteudo(text, jsonb) from public, anon, authenticated;

create or replace function public.email_fila_pegar()
returns jsonb language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  with lote as (
    select f.id from email_fila f
    where f.status = 'pendente' or (f.status = 'processando' and f.pego_em < now() - interval '15 minutes' and f.tentativas < 3)
    order by f.pedido_em limit 10 for update skip locked
  ), up as (
    update email_fila f set status = 'processando', pego_em = now(), tentativas = f.tentativas + 1 from lote where f.id = lote.id returning f.*
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'origem', u.origem, 'para', u.para, 'id_modelo', u.id_modelo, 'campos', u.campos)), '[]') into v from up u;
  return v;
end $$;
revoke execute on function public.email_fila_pegar() from public, anon, authenticated;

create or replace function public.email_fila_gravar(p_res jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  update email_fila f set status = r.status, gmail_id = r.gmail_id, erro = left(r.erro, 500), assunto_final = r.assunto, feito_em = now()
  from jsonb_to_recordset(coalesce(p_res, '[]')) r(id bigint, status text, gmail_id text, erro text, assunto text)
  where f.id = r.id and r.status in ('enviado', 'erro');
  get diagnostics n = row_count;
  insert into envios_email (chave_unica, status, id_modelo, id_curso, id_aluno, nome_aluno, email_aluno, gmail_mensagem_id, tentativas, origem, observacoes, enviado_em, pipedrive_atividade_tipo)
  select 'FILA|' || f.id, 'Enviado', f.id_modelo, f.id_curso, f.id_aluno, f.campos->>'nome', f.para, f.gmail_id, 1,
         case when f.origem = 'teste' then 'Teste' else 'Reenvio manual' end,
         case when f.origem = 'teste' then 'Teste pedido na tela de E-mails por ' else 'Enviado pelo Andamento das solicitações a pedido de ' end
           || coalesce(f.pedido_por, '?') || coalesce(' (matrícula ' || f.id_matricula || ')', '') || '.', now(), f.origem
  from email_fila f join jsonb_to_recordset(coalesce(p_res, '[]')) r(id bigint, status text) on r.id = f.id and r.status = 'enviado'
  where not exists (select 1 from envios_email x where x.chave_unica = 'FILA|' || f.id);
  return n;
end $$;
revoke execute on function public.email_fila_gravar(jsonb) from public, anon, authenticated;

-- ---------- Andamento: botão "Enviar e-mail de boas-vindas" ----------
create or replace function public.cora_andamento_email_dados(p_ref text)
returns jsonb language sql stable security definer set search_path = public as $$
  with m as (
    select m."IDMatrícula" idm, m."IDAluno" ida, m."IDCurso" idc, m."IDTurma" idt, m."StatusMatricula" st,
           cora_json_seguro(substring(coalesce(m."Observacoes", '') from 'INTEGRACAO_CORA\s*(\{.*\})')) ic
    from matriculas m where m."IDMatrícula" = p_ref
  ), mm as (
    select m.*, a."NomeCompleto" nome,
           substring(lower(coalesce(a."Email", '')) from '[^@\s,;]+@[^@\s,;]+\.[a-z]{2,}') email,
           c."NomeCurso" curso, coalesce(t."NomeExibicao", t."NomeTurma") turma,
           coalesce((select nullif(ii.dados->>'IDModeloEmailLiberacao', '') from cora_integracoes ii where ii.id::text = m.ic->>'integracao' limit 1),
                    (select max(nullif(i.dados->>'IDModeloEmailLiberacao', '')) from cora_integracoes i
                     where i.ativo and m.idc = any (email_ids_curso(i.dados->>'IDCurso')))) modelo
    from m left join alunos a on a."IDAluno" = m.ida left join cursos c on c."IDCurso" = m.idc left join turmas t on t."IDTurma" = m.idt
  )
  select case when mm.idm is null then null else jsonb_build_object(
    'id_matricula', mm.idm, 'id_aluno', mm.ida, 'id_curso', mm.idc, 'situacao', mm.st,
    'nome', btrim(coalesce(mm.nome, '')), 'primeiro_nome', initcap(split_part(btrim(coalesce(mm.nome, '')), ' ', 1)),
    'email', mm.email, 'curso', coalesce(mm.curso, mm.idc), 'turma', mm.turma,
    'id_modelo', mm.modelo, 'nome_modelo', me.nome_modelo, 'assunto', me.assunto, 'modelo_ativo', coalesce(me.ativo, false),
    'tem_texto', coalesce(me.corpo_html, '') <> '',
    'curso_maiusculo', coalesce(substring(me.assunto from '^\[([^\]]+)\]'), upper(coalesce(mm.curso, mm.idc))),
    'ja_enviado', (select max(x.enviado_em) from envios_email x where x.status = 'Enviado' and mm.email is not null
                     and lower(x.email_aluno) = mm.email and (x.id_curso = mm.idc or x.id_modelo = mm.modelo)),
    'pedido', (select jsonb_build_object('status', f.status, 'em', coalesce(f.feito_em, f.pedido_em), 'erro', f.erro, 'por', f.pedido_por)
               from email_fila f where f.id_matricula = mm.idm order by f.pedido_em desc limit 1)
  ) end
  from mm left join modelos_email me on me.id_modelo = mm.modelo
$$;
revoke execute on function public.cora_andamento_email_dados(text) from public, anon, authenticated;

create or replace function public.cora_andamento_email_enviar(p_ref text, p_enviar boolean default false, p_email text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare d jsonb; v_email text; v_id bigint;
begin
  if not portal_tem('educacional.novos') then raise exception 'Sem permissão'; end if;
  d := cora_andamento_email_dados(p_ref);
  if d is null then raise exception 'Matrícula % não encontrada', p_ref; end if;
  v_email := coalesce(nullif(lower(btrim(p_email)), ''), d->>'email');
  d := d || jsonb_build_object('email', v_email);
  if not p_enviar then return d; end if;
  if v_email is null or v_email !~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' then raise exception 'O aluno não tem e-mail válido: corrija no cadastro ou informe o e-mail.'; end if;
  if d->>'id_modelo' is null then raise exception 'O curso não tem e-mail de boas-vindas vinculado. Vincule em Educacional › E-mails do educacional.'; end if;
  if not (d->>'modelo_ativo')::boolean then raise exception 'O e-mail % está inativo.', d->>'id_modelo'; end if;
  if not (d->>'tem_texto')::boolean then raise exception 'O e-mail % ainda não tem texto.', d->>'id_modelo'; end if;
  if exists (select 1 from email_fila f where f.id_matricula = p_ref and f.status in ('pendente', 'processando')) then
    raise exception 'Já há um envio pedido para esta matrícula. Aguarde até 2 minutos.';
  end if;
  insert into email_fila (origem, id_modelo, para, campos, id_matricula, id_aluno, id_curso, pedido_por)
  values ('andamento', d->>'id_modelo', v_email,
          jsonb_build_object('nome', d->>'nome', 'primeiro_nome', d->>'primeiro_nome', 'email', v_email, 'curso', d->>'curso',
                             'curso_maiusculo', d->>'curso_maiusculo', 'turma', d->>'turma', 'data_hoje', to_char(now() at time zone 'America/Sao_Paulo', 'DD/MM/YYYY')),
          p_ref, d->>'id_aluno', d->>'id_curso', coalesce(auth.jwt()->>'email', 'portal'))
  returning id into v_id;
  return d || jsonb_build_object('pedido_id', v_id);
end $$;
revoke execute on function public.cora_andamento_email_enviar(text, boolean, text) from public, anon;
grant execute on function public.cora_andamento_email_enviar(text, boolean, text) to authenticated;

-- ---------- permissões ----------
update public.portal_grupos set permissoes = array(select distinct unnest(permissoes || array['educacional.emails', 'educacional.emails_editar']))
where id in ('educacional', 'pedagogico');

-- ---------- leitura pelos fluxos dos cursos cortesia ----------
create or replace view public.modelos_email_fluxos with (security_invoker = true) as
select m.id_modelo, m.nome_modelo, m.finalidade, m.assunto, m.ativo, m.corpo_html, m.nome_remetente, m.remetente,
       case when coalesce(m.corpo_html, '') = '' then null else coalesce(m.link_modelo_doc, 'https://cora.wainerpsicologia.com.br/cora/d/' || m.id_modelo) end link_modelo_doc
from public.modelos_email m;
revoke all on public.modelos_email_fluxos from anon, authenticated, public;
grant select on public.modelos_email_fluxos to service_role;

-- Migração (22/12/2026): os textos dos 14 modelos foram copiados do Google Docs para corpo_html
-- (negrito, itálico, sublinhado e links; espaços entre parágrafos mantidos). Vínculos de informação:
-- MOD007 (Solicitação de documentos) → PTCC, PCXT, PNEURO, PTBP, PTRAUMA; MOD008 (Laboratório) → PTCC.
-- Fluxos trocados para o subfluxo L3fhFuxOtTzZXazg: D10YqiAYpG6pjKSv, DHj7nNp6jyDQg8BI, 9NAunEI1icYm49id; fila: lNAhfEBxdAVpfmWJ.

-- 22/12/2026 16:00: ativar/desativar no cartão; teste passa _teste para o subfluxo aceitar modelo desativado
create or replace function public.email_modelo_ativar(p_id_modelo text, p_ativo boolean)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_quem text := coalesce(auth.jwt()->>'email', 'portal');
begin
  if not portal_tem('educacional.emails_editar') then raise exception 'Sem permissão para ativar ou desativar e-mails.'; end if;
  update modelos_email set ativo = p_ativo, atualizado_por = v_quem, atualizado_em = now() where id_modelo = p_id_modelo;
  if not found then raise exception 'E-mail % não encontrado.', p_id_modelo; end if;
  return p_ativo;
end $$;
revoke execute on function public.email_modelo_ativar(text, boolean) from anon, public;
grant execute on function public.email_modelo_ativar(text, boolean) to authenticated;
-- email_edu_testar: campos ganhou "_teste": true (ver migração email_modelo_ativar)

-- 22/12/2026 12:00: e-mails do educacional com a mesma moldura dos e-mails do Cora Wainer para a equipe
-- (cabeçalho verde com o logo, rótulo EDUCACIONAL, rodapé "Equipe Educacional da Wainer Psicologia"), sem citar o Cora Wainer.
create or replace function public.email_html_final(p_corpo text)
returns text language sql immutable set search_path = public as $$
  select '<div style="background:#f3efe6;padding:28px 12px;font-family:Arial,Helvetica,sans-serif">'
    || '<div style="max-width:600px;margin:0 auto;background:#fffdf8;border-radius:16px;overflow:hidden;border:1px solid #e6e0d4">'
    || '<div style="background:#0b4a45;background:linear-gradient(135deg,#073f3e,#21776a);padding:22px 28px">'
    || '<img src="https://cora.wainerpsicologia.com.br/email/logo-wainer.png" width="230" height="49" alt="Wainer Psicologia" style="display:block;border:0;outline:none;width:230px;height:49px">'
    || '<div style="color:#b8e68f;font-size:12px;font-weight:bold;letter-spacing:2px;margin-top:12px">EDUCACIONAL</div></div>'
    || '<div style="padding:28px;color:#073f3e;font-size:15px;line-height:1.6">'
    || replace(replace(replace(replace(replace(coalesce(p_corpo, ''),
         '<p>', '<p style="margin:0">'),
         '<ul>', '<ul style="margin:0 0 0 22px;padding:0">'),
         '<ol>', '<ol style="margin:0 0 0 22px;padding:0">'),
         '<h3>', '<h3 style="margin:8px 0 4px;font-size:17px;color:#073f3e">'),
         '<a href=', '<a style="color:#21776a;font-weight:bold" href=')
    || '</div><div style="padding:16px 28px;border-top:1px solid #eee4d4;color:#6b7f7c;font-size:12px;line-height:1.5">'
    || 'Equipe Educacional da <b>Wainer Psicologia</b>. Dúvidas? É só responder este e-mail.<br>'
    || '<a href="https://wainerpsicologia.com.br/" style="color:#21776a">wainerpsicologia.com.br</a></div></div></div>'
$$;
