-- =====================================================================
-- Mapeamento das integrações (antiga aba INTEGRAÇÕES do CORA) no Cora Wainer
-- Fase 1 da troca: a tabela cora_integracoes vira o cadastro editável.
--
-- Enquanto cora_integracoes_cfg.fonte = 'planilha', a planilha continua mandando:
--   o fluxo "PORTAL · Mapeamento de integrações" (n8n) substitui a tabela a cada 5 min
--   e o portal só valida (não grava).
-- Na virada (Fase 3) a fonte passa a 'portal' com cora_integracoes_definir_fonte('portal'):
--   a cópia da planilha passa a ser ignorada e as edições do portal valem.
-- O formato continua o mesmo (id, ordem, dados jsonb com os nomes das colunas da planilha),
-- então as funções e fluxos que já leem a tabela não mudam.
-- =====================================================================

-- ---------- 1. Fonte do mapeamento ----------
create table if not exists public.cora_integracoes_cfg (
  id int primary key default 1 check (id = 1),
  fonte text not null default 'planilha' check (fonte in ('planilha', 'portal')),
  mudado_por text,
  mudado_em timestamptz not null default now()
);
insert into public.cora_integracoes_cfg (id) values (1) on conflict (id) do nothing;
alter table public.cora_integracoes_cfg enable row level security;
drop policy if exists portal_ler on public.cora_integracoes_cfg;
create policy portal_ler on public.cora_integracoes_cfg for select to authenticated
  using ((select portal_tem('integracoes.mapeamento')));
revoke all on public.cora_integracoes_cfg from anon;
grant select on public.cora_integracoes_cfg to authenticated;

-- ---------- 2. Colunas de apoio (buscas rápidas, sem ler a tabela inteira) ----------
alter table public.cora_integracoes
  add column if not exists titulo_norm text generated always as
    (lower(regexp_replace(btrim(coalesce(dados->>'TítuloPipedrive', '')), '\s+', ' ', 'g'))) stored,
  add column if not exists id_produtos_hotmart text[] generated always as
    (array_remove(string_to_array(regexp_replace(coalesce(dados->>'IDProdutoHotmart', ''), '[\s;]', '', 'g'), ','), '')) stored,
  add column if not exists ativo boolean generated always as
    (coalesce(btrim(dados->>'Ativo'), '') !~* '^n(ã|a)o$') stored,
  add column if not exists atualizado_por text;
create index if not exists cora_integracoes_titulo_idx on public.cora_integracoes (titulo_norm) where titulo_norm <> '';
create index if not exists cora_integracoes_hotmart_idx on public.cora_integracoes using gin (id_produtos_hotmart);

-- ---------- 3. Histórico de alterações ----------
create table if not exists public.cora_integracoes_hist (
  id bigint generated always as identity primary key,
  id_integracao text not null,
  acao text not null check (acao in ('criar', 'alterar', 'ativar', 'desativar', 'planilha', 'fonte')),
  campos text[] not null default '{}',
  antes jsonb,
  depois jsonb,
  motivo text,
  por text,
  em timestamptz not null default now()
);
create index if not exists cora_integracoes_hist_id_idx on public.cora_integracoes_hist (id_integracao, em desc);
alter table public.cora_integracoes_hist enable row level security;
drop policy if exists portal_ler on public.cora_integracoes_hist;
create policy portal_ler on public.cora_integracoes_hist for select to authenticated
  using ((select portal_tem('integracoes.mapeamento')));
revoke all on public.cora_integracoes_hist from anon;
grant select on public.cora_integracoes_hist to authenticated;

-- ---------- 4. Validação (usada pela tela e pelo salvar) ----------
-- Devolve {erros:[...], avisos:[...], dados:{...normalizado}}. Erros impedem salvar; avisos não.
create or replace function public.cora_integracao_validar(p_id text, p_dados jsonb)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
  d jsonb := '{}'::jsonb;
  k text; v text;
  erros text[] := '{}'; avisos text[] := '{}';
  x text; outro text; tit text;
  origens text[] := array['Pipedrive', 'Hotmart', 'Sophia', 'Outros'];
begin
  if not (select portal_tem('integracoes.mapeamento')) then
    raise exception 'Sem permissão para o mapeamento das integrações.';
  end if;
  -- normaliza: só texto, sem espaços nas pontas
  for k, v in select key, value #>> '{}' from jsonb_each(coalesce(p_dados, '{}'::jsonb)) loop
    d := d || jsonb_build_object(k, btrim(coalesce(v, '')));
  end loop;
  d := d || jsonb_build_object('IDIntegracao', coalesce(nullif(btrim(p_id), ''), d->>'IDIntegracao', ''));

  -- Origem
  if coalesce(d->>'Origem', '') = '' then erros := erros || 'Escolha a origem da venda.'::text;
  else
    foreach x in array regexp_split_to_array(d->>'Origem', '\s*,\s*') loop
      if not (x = any(origens)) then erros := erros || ('Origem desconhecida: ' || x || '. Use Pipedrive, Hotmart, Sophia ou Outros.'); end if;
    end loop;
  end if;
  -- Ativo
  if coalesce(d->>'Ativo', '') not in ('Sim', 'Não', '') then erros := erros || 'Ativo deve ser Sim ou Não.'::text; end if;
  if coalesce(d->>'Ativo', '') = '' then d := d || '{"Ativo":"Sim"}'; end if;

  -- Curso(s) e turma(s) do CORA
  if coalesce(d->>'IDCurso', '') = '' and coalesce(d->>'Origem', '') <> 'Sophia' then
    avisos := avisos || 'Sem curso do CORA: a venda não vai gerar matrícula (num combo, informe todos os cursos).'::text;
  end if;
  foreach x in array regexp_split_to_array(coalesce(d->>'IDCurso', ''), '\s*[,;]\s*') loop
    if x <> '' and not exists (select 1 from cursos where "IDCurso" = x) then erros := erros || ('Curso ' || x || ' não existe no CORA.'); end if;
  end loop;
  foreach x in array regexp_split_to_array(coalesce(d->>'IDTurma', ''), '\s*[,;]\s*') loop
    if x <> '' and not exists (select 1 from turmas where "IDTurma" = x) then erros := erros || ('Turma ' || x || ' não existe no CORA.'); end if;
  end loop;
  if coalesce(d->>'IDTurma', '') <> '' and coalesce(d->>'IDCurso', '') <> '' and position(',' in d->>'IDTurma') = 0 and position(',' in d->>'IDCurso') = 0
     and exists (select 1 from turmas where "IDTurma" = d->>'IDTurma' and "IDCurso" <> d->>'IDCurso') then
    avisos := avisos || 'A turma escolhida é de outro curso.'::text;
  end if;
  if coalesce(d->>'IDEdicao', '') <> '' and not exists (select 1 from turmas where "IDEdicao" = d->>'IDEdicao')
     and not exists (select 1 from cora_abas where aba = 'EDIÇÕES' and dados->>'IDEdicao' = d->>'IDEdicao') then
    avisos := avisos || ('Edição ' || (d->>'IDEdicao') || ' não encontrada no CORA.');
  end if;

  -- Prazo de acesso
  if coalesce(d->>'PrazoAcessoValor', '') <> '' and (d->>'PrazoAcessoValor') !~ '^\d+$' then erros := erros || 'Prazo de acesso deve ser um número inteiro.'::text; end if;
  if coalesce(d->>'PrazoAcessoValor', '') <> '' and coalesce(d->>'PrazoAcessoUnidade', '') = '' then d := d || '{"PrazoAcessoUnidade":"dias"}'; end if;
  if lower(coalesce(d->>'PrazoAcessoUnidade', '')) not in ('', 'dias', 'meses') then erros := erros || 'Unidade do prazo deve ser dias ou meses.'::text; end if;

  -- Pipedrive
  if d->>'Origem' ilike '%Pipedrive%' and coalesce(d->>'TítuloPipedrive', '') = '' then erros := erros || 'Venda do Pipedrive precisa do título do produto no Pipedrive.'::text; end if;
  if coalesce(d->>'IDPipedrive', '') <> '' and (d->>'IDPipedrive') !~ '^\d+$' then erros := erros || 'ID do produto no Pipedrive deve ser só números.'::text; end if;
  tit := lower(regexp_replace(coalesce(d->>'TítuloPipedrive', ''), '\s+', ' ', 'g'));
  if tit <> '' and coalesce(d->>'Ativo', 'Sim') <> 'Não' then
    select string_agg(id, ', ') into outro from cora_integracoes
      where id <> d->>'IDIntegracao' and ativo and titulo_norm = tit;
    if outro is not null then avisos := avisos || ('O mesmo título já está em ' || outro || ': as automações vão usar só uma das linhas.'); end if;
  end if;

  -- Hotmart
  if d->>'Origem' ilike '%Hotmart%' and coalesce(d->>'IDProdutoHotmart', '') = '' then avisos := avisos || 'Sem o ID do produto na Hotmart: as vendas da Hotmart não vão achar esta linha.'::text; end if;
  if coalesce(d->>'IDProdutoHotmart', '') <> '' and (d->>'IDProdutoHotmart') !~ '^\d+(\s*,\s*\d+)*$' then erros := erros || 'ID do produto na Hotmart: só números, separados por vírgula.'::text; end if;
  if coalesce(d->>'IDProdutoHotmart', '') <> '' and coalesce(d->>'Ativo', 'Sim') <> 'Não' then
    select string_agg(id, ', ') into outro from cora_integracoes
      where id <> d->>'IDIntegracao' and ativo and id_produtos_hotmart && regexp_split_to_array(regexp_replace(d->>'IDProdutoHotmart', '\s', '', 'g'), ',');
    if outro is not null then avisos := avisos || ('O mesmo produto da Hotmart também está em ' || outro || '. Confira se a oferta e a turma separam as linhas.'); end if;
  end if;
  if coalesce(d->>'TipoOferta', '') not in ('', 'Combo') then erros := erros || 'Tipo de oferta deve ficar vazio ou ser Combo.'::text; end if;
  if position(',' in coalesce(d->>'IDCurso', '')) > 0 and coalesce(d->>'TipoOferta', '') = '' then
    avisos := avisos || 'Há vários cursos nesta linha: marque o tipo de oferta como Combo.'::text;
  end if;

  -- Moodle
  foreach x in array regexp_split_to_array(coalesce(d->>'IDMoodle', ''), '\s*[,;]\s*') loop
    if x <> '' and not exists (select 1 from cora_abas where aba = 'CURSOS_MOODLE' and chave = x) then erros := erros || ('Curso ' || x || ' não existe no Moodle (espelho do CORA).'); end if;
  end loop;
  foreach x in array regexp_split_to_array(coalesce(d->>'IDCoortesMoodle', ''), '\s*[,;]\s*') loop
    if x <> '' and not exists (select 1 from cora_abas where aba = 'COORTES_MOODLE' and chave = x) then erros := erros || ('Coorte ' || x || ' não existe no Moodle (espelho do CORA).'); end if;
  end loop;

  -- E-mail de liberação e ZapSign
  if coalesce(d->>'IDModeloEmailLiberacao', '') <> '' and not exists (select 1 from modelos_email where id_modelo = d->>'IDModeloEmailLiberacao') then
    erros := erros || ('Modelo de e-mail ' || (d->>'IDModeloEmailLiberacao') || ' não existe.');
  end if;
  foreach x in array regexp_split_to_array(coalesce(d->>'ModeloZapSign', ''), '\s*,\s*') loop
    if x <> '' and not exists (select 1 from modelos_documentos where "IDModelo" = x) then erros := erros || ('Modelo do ZapSign ' || x || ' não existe.'); end if;
  end loop;

  -- Etiquetas do bot: no máximo 20 caracteres
  foreach k in array array['EtiquetaGanhoBot', 'EtiquetaPerdidoBot'] loop
    if length(coalesce(d->>k, '')) > 20 then erros := erros || ('Etiqueta do bot com mais de 20 caracteres: ' || (d->>k)); end if;
  end loop;

  return jsonb_build_object('erros', to_jsonb(erros), 'avisos', to_jsonb(avisos), 'dados', d, 'prontidao', cora_integracao_checar(nullif(d->>'IDIntegracao', ''), d)); -- cora_integracao_checar: integracoes_prontidao.sql
end $$;

-- ---------- 5. Salvar (criar ou alterar) ----------
create or replace function public.cora_integracao_salvar(p_id text, p_dados jsonb, p_motivo text default null)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  cfg text; val jsonb; d jsonb; novo boolean; ant jsonb; nid text; muda text[]; quem text := lower(coalesce(auth.jwt()->>'email', ''));
begin
  if not (select portal_tem('integracoes.mapeamento_editar')) then
    raise exception 'Sem permissão para editar o mapeamento das integrações.';
  end if;
  select fonte into cfg from cora_integracoes_cfg where id = 1;
  if cfg is distinct from 'portal' then
    raise exception 'A edição no Cora Wainer ainda não foi liberada: a planilha do CORA continua sendo a fonte do mapeamento.';
  end if;
  novo := coalesce(btrim(p_id), '') = '';
  if novo then
    perform pg_advisory_xact_lock(hashtext('cora_integracoes_novo_id'));
    select 'VI' || lpad((coalesce(max(substring(id from '^VI(\d+)$')::int), 0) + 1)::text, 4, '0') into nid from cora_integracoes;
  else
    nid := btrim(p_id);
    select dados into ant from cora_integracoes where id = nid for update;
    if ant is null then raise exception 'Linha % não encontrada.', nid; end if;
  end if;
  val := cora_integracao_validar(nid, p_dados);
  if jsonb_array_length(val->'erros') > 0 then
    return jsonb_build_object('ok', false, 'erros', val->'erros', 'avisos', val->'avisos');
  end if;
  d := val->'dados';
  if novo then
    insert into cora_integracoes (id, ordem, dados, updated_at, atualizado_por)
      values (nid, (select coalesce(max(ordem), 0) + 1 from cora_integracoes), d, now(), quem);
    insert into cora_integracoes_hist (id_integracao, acao, campos, depois, motivo, por)
      values (nid, 'criar', array(select jsonb_object_keys(d)), d, p_motivo, quem);
  else
    select coalesce(array_agg(k order by k), '{}') into muda from (
      select key k from jsonb_each_text(d) union select key from jsonb_each_text(ant)) t
      where coalesce(d->>k, '') is distinct from coalesce(ant->>k, '');
    if cardinality(muda) = 0 then
      return jsonb_build_object('ok', true, 'id', nid, 'mudou', false, 'avisos', val->'avisos');
    end if;
    update cora_integracoes set dados = d, updated_at = now(), atualizado_por = quem where id = nid;
    insert into cora_integracoes_hist (id_integracao, acao, campos, antes, depois, motivo, por)
      values (nid,
        case when muda = array['Ativo'] then (case when d->>'Ativo' = 'Não' then 'desativar' else 'ativar' end) else 'alterar' end,
        muda,
        (select jsonb_object_agg(k, coalesce(ant->>k, '')) from unnest(muda) k),
        (select jsonb_object_agg(k, coalesce(d->>k, '')) from unnest(muda) k),
        p_motivo, quem);
  end if;
  return jsonb_build_object('ok', true, 'id', nid, 'mudou', true, 'avisos', val->'avisos');
end $$;

-- ---------- 6. Trocar a fonte (virada da Fase 3; só Configurações gerais) ----------
create or replace function public.cora_integracoes_definir_fonte(p_fonte text)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare quem text := lower(coalesce(auth.jwt()->>'email', '')); ant text;
begin
  if not (select portal_tem('config')) then raise exception 'Só quem tem Configurações gerais troca a fonte do mapeamento.'; end if;
  if p_fonte not in ('planilha', 'portal') then raise exception 'Fonte inválida: %', p_fonte; end if;
  select fonte into ant from cora_integracoes_cfg where id = 1 for update;
  update cora_integracoes_cfg set fonte = p_fonte, mudado_por = quem, mudado_em = now() where id = 1;
  insert into cora_integracoes_hist (id_integracao, acao, antes, depois, por)
    values ('*', 'fonte', jsonb_build_object('fonte', ant), jsonb_build_object('fonte', p_fonte), quem);
  return jsonb_build_object('ok', true, 'fonte', p_fonte);
end $$;

-- ---------- 7. Cópia da planilha (n8n): respeita a fonte e registra o que mudou ----------
create or replace function public.cora_integracoes_substituir(p_rows jsonb)
returns json
language plpgsql security definer
set search_path = public
as $$
declare h text := md5(p_rows::text); n int := jsonb_array_length(p_rows); ant text; cfg text;
begin
  select fonte into cfg from cora_integracoes_cfg where id = 1;
  if cfg = 'portal' then
    -- Depois da virada a planilha não manda mais: a cópia é ignorada (nada é apagado).
    update portal_sync_meta set conferido_em = now() where fonte = 'cora_integracoes';
    return json_build_object('linhas', n, 'mudou', false, 'ignorado', true, 'motivo', 'fonte = portal');
  end if;
  select hash into ant from portal_sync_meta where fonte = 'cora_integracoes';
  if ant is not distinct from h then
    update portal_sync_meta set conferido_em = now() where fonte = 'cora_integracoes';
    return json_build_object('linhas', n, 'mudou', false);
  end if;
  -- histórico do que mudou na planilha (por linha)
  insert into cora_integracoes_hist (id_integracao, acao, campos, antes, depois, por)
  select coalesce(o.id, nv.id), 'planilha',
         array(select k from (select jsonb_object_keys(coalesce(o.dados, '{}')) k union select jsonb_object_keys(coalesce(nv.dados, '{}'))) z
               where coalesce(o.dados->>k, '') is distinct from coalesce(nv.dados->>k, '') order by k),
         o.dados, nv.dados, 'planilha do CORA'
  from (select e.val->>'IDIntegracao' id, e.val dados from jsonb_array_elements(p_rows) e(val) where coalesce(e.val->>'IDIntegracao', '') <> '') nv
  full join cora_integracoes o on o.id = nv.id
  where o.id is null or nv.id is null or exists (
      select 1 from (select jsonb_object_keys(o.dados) k union select jsonb_object_keys(nv.dados)) z
      where coalesce(o.dados->>k, '') is distinct from coalesce(nv.dados->>k, ''));
  delete from cora_integracoes where id is not null;
  insert into cora_integracoes (id, ordem, dados)
    select e.val->>'IDIntegracao', (e.ord)::int, e.val from jsonb_array_elements(p_rows) with ordinality e(val, ord)
    where coalesce(e.val->>'IDIntegracao', '') <> ''
    on conflict (id) do nothing;
  insert into portal_sync_meta (fonte, linhas, hash, atualizado_em, conferido_em) values ('cora_integracoes', n, h, now(), now())
    on conflict (fonte) do update set linhas = excluded.linhas, hash = excluded.hash, atualizado_em = now(), conferido_em = now();
  return json_build_object('linhas', n, 'mudou', true);
end $$;

-- ---------- 8. Permissões de execução ----------
revoke execute on function public.cora_integracao_validar(text, jsonb) from public, anon;
revoke execute on function public.cora_integracao_salvar(text, jsonb, text) from public, anon;
revoke execute on function public.cora_integracoes_definir_fonte(text) from public, anon;
grant execute on function public.cora_integracao_validar(text, jsonb) to authenticated;
grant execute on function public.cora_integracao_salvar(text, jsonb, text) to authenticated;
grant execute on function public.cora_integracoes_definir_fonte(text) to authenticated;
-- só o n8n (service role) copia a planilha
revoke execute on function public.cora_integracoes_substituir(jsonb) from public, anon, authenticated;

-- ---------- 9. Nomes alternativos: separados por | (como o subfluxo de matrículas e a planilha) ----------
-- curso_do_titulo_pipedrive e integracao_contrato_pipedrive passaram a usar string_to_array(..., '|') em 18/12/2026.

-- ---------- 10. Leitura pelos fluxos do n8n (desde 18/12/2026) ----------
create or replace function public.cora_integracoes_n8n(p_com_sophia boolean default false, p_origem text default null)
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(
           (select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) from jsonb_each(ci.dados) e(k, v) where v <> '""'::jsonb and v <> 'null'::jsonb)
           || jsonb_build_object('IDIntegracao', ci.id, 'row_number', ci.ordem + 1)
           order by ci.ordem), '[]'::jsonb)
  from cora_integracoes ci
  where (p_com_sophia or coalesce(btrim(ci.dados->>'Origem'), '') <> 'Sophia')
    and (coalesce(btrim(p_origem), '') = '' or coalesce(ci.dados->>'Origem', '') ilike '%' || btrim(p_origem) || '%');
$$;
revoke execute on function public.cora_integracoes_n8n(boolean, text) from public, anon, authenticated;
