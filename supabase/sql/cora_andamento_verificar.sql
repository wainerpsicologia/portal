-- =====================================================================
-- Andamento das solicitações: conferir etapas "sem registro" e resolver vendas paradas
--  1) Verificar (botão): para matrículas com Moodle ou e-mail sem confirmação, pergunta ao
--     Moodle e ao Gmail do Educacional (fluxo n8n "ANDAMENTO · Conferir etapas e reprocessar vendas").
--     Fila e resultado em cora_andamento_verif, lido por cora_andamento.
--  2) Vendas paradas: diagnóstico legível por tipo de erro (cora_venda_diagnostico),
--     reprocessar o ganho (fila cora_reprocessar, mesmo fluxo, que chama o 02 · GANHOS dS3DNYjjwcbaUV76)
--     e marcar como resolvido (cora_venda_resolver).
-- =====================================================================

create table if not exists public.cora_andamento_verif (
  id bigint generated always as identity primary key,
  ref text not null,                 -- IDMatrícula
  etapa text not null check (etapa in ('moodle', 'email')),
  dados jsonb not null default '{}', -- e-mails, cursos do Moodle, desde quando procurar
  status text not null default 'pendente' check (status in ('pendente', 'processando', 'feito', 'erro')),
  ok boolean,
  msg text,
  resultado jsonb,
  pedido_por text default portal_meu_email(),
  pedido_em timestamptz not null default now(),
  feito_em timestamptz,
  tentativas integer not null default 0
);
create index if not exists cora_andamento_verif_ref_idx on public.cora_andamento_verif (ref, etapa, pedido_em desc);
create index if not exists cora_andamento_verif_fila_idx on public.cora_andamento_verif (status, etapa, pedido_em);
alter table public.cora_andamento_verif enable row level security;
drop policy if exists andamento_verif_ver on public.cora_andamento_verif;
create policy andamento_verif_ver on public.cora_andamento_verif for select to authenticated using ((select portal_tem('educacional.novos')));
grant select on public.cora_andamento_verif to authenticated;

create table if not exists public.cora_reprocessar (
  id bigint generated always as identity primary key,
  id_negocio text not null,
  status text not null default 'pendente' check (status in ('pendente', 'processando', 'feito', 'erro')),
  erro text,
  pedido_por text default portal_meu_email(),
  pedido_em timestamptz not null default now(),
  feito_em timestamptz,
  tentativas integer not null default 0
);
create index if not exists cora_reprocessar_fila_idx on public.cora_reprocessar (status, pedido_em);
alter table public.cora_reprocessar enable row level security;
drop policy if exists cora_reprocessar_ver on public.cora_reprocessar;
create policy cora_reprocessar_ver on public.cora_reprocessar for select to authenticated using ((select portal_tem('educacional.novos')));
grant select on public.cora_reprocessar to authenticated;

-- A conferência do Moodle e do Gmail é feita pelo fluxo n8n "ANDAMENTO · Conferir etapas e reprocessar vendas",
-- que pega a fila por cora_andamento_verif_pegar('moodle'|'email') e grava por cora_andamento_verif_gravar.

-- Botão Verificar: p_refs = matrículas (vazio = todas com Moodle/e-mail sem confirmação ou pendente no período)
create or replace function public.cora_andamento_verificar(p_refs text[] default null, p_dias integer default 30)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare v jsonb; v_m jsonb := '[]'; v_n_m int := 0; v_n_e int := 0; r record; v_id bigint;
begin
  if not (select portal_tem('educacional.novos')) then raise exception 'Sem permissão para verificar.'; end if;
  v := cora_andamento(p_dias);
  for r in
    select i->>'ref' ref, e->>'k' etapa
    from jsonb_array_elements(v->'itens') i, jsonb_array_elements(i->'etapas') e
    where i->>'tipo' = 'matricula' and e->>'k' in ('moodle', 'email') and e->>'st' in ('sr', 'pe', 'at')
      and (p_refs is null or i->>'ref' = any (p_refs))
    limit 400
  loop
    -- já tem verificação na fila ou feita há menos de 10 minutos: não repete
    if exists (select 1 from cora_andamento_verif x where x.ref = r.ref and x.etapa = r.etapa
               and (x.status in ('pendente', 'processando') or x.feito_em > now() - interval '10 minutes')) then continue; end if;
    insert into cora_andamento_verif (ref, etapa, dados)
    select r.ref, r.etapa, jsonb_build_object(
             'emails', to_jsonb(array_remove(array[nullif(lower(btrim(a."Email")), ''), nullif(lower(btrim(a."EmailMoodle")), '')], null)),
             'cursos', coalesce((select to_jsonb(array_agg(distinct x::int)) from (
                 select regexp_split_to_table(coalesce(cora_json_seguro(substring(coalesce(m."Observacoes", '') from 'INTEGRACAO_CORA\s*(\{.*\})'))->>'moodle', ''), '\s*[,;]\s*') x
                 union all
                 select regexp_split_to_table(coalesce(ci.dados->>'IDMoodle', ''), '\s*[,;]\s*')
                 from cora_integracoes ci
                 where m."IDCurso" = any (array_remove(regexp_split_to_array(btrim(coalesce(ci.dados->>'IDCurso', '')), '\s*[,;]\s*'), ''))
               ) s where x ~ '^\d+$'), '[]'),
             'desde', to_char(m."DataEntrada" - 3, 'YYYY/MM/DD'),
             'aluno', a."NomeCompleto", 'curso', m."IDCurso")
    from matriculas m left join alunos a on a."IDAluno" = m."IDAluno"
    where m."IDMatrícula" = r.ref
    returning id into v_id;
    if r.etapa = 'moodle' then
      v_m := v_m || jsonb_build_array((select jsonb_build_object('id', x.id, 'emails', x.dados->'emails', 'cursos', x.dados->'cursos') from cora_andamento_verif x where x.id = v_id));
      v_n_m := v_n_m + 1;
    else v_n_e := v_n_e + 1; end if;
  end loop;
  return jsonb_build_object('moodle', v_n_m, 'email', v_n_e);
end $$;
revoke execute on function public.cora_andamento_verificar(text[], integer) from public, anon;
grant execute on function public.cora_andamento_verificar(text[], integer) to authenticated;

-- n8n (Gmail): pega e grava verificações de e-mail
create or replace function public.cora_andamento_verif_pegar(p_etapa text default 'email', p_max integer default 30)
returns setof public.cora_andamento_verif
language sql security definer set search_path = public as $$
  update cora_andamento_verif v set status = 'processando', tentativas = v.tentativas + 1
   where v.id in (select id from cora_andamento_verif where etapa = p_etapa
                    and (status = 'pendente' or (status = 'processando' and pedido_em < now() - interval '15 minutes' and tentativas < 3))
                  order by pedido_em limit p_max for update skip locked)
  returning v.*;
$$;
revoke execute on function public.cora_andamento_verif_pegar(text, integer) from public, anon, authenticated;

create or replace function public.cora_andamento_verif_gravar(p_itens jsonb)
returns integer
language plpgsql security definer set search_path = public as $$
declare it jsonb; n int := 0;
begin
  for it in select * from jsonb_array_elements(coalesce(p_itens, '[]')) loop
    update cora_andamento_verif set status = coalesce(it->>'status', 'feito'), ok = (it->>'ok')::boolean,
           msg = left(it->>'msg', 400), resultado = it->'resultado', feito_em = now()
     where id = (it->>'id')::bigint;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.cora_andamento_verif_gravar(jsonb) from public, anon, authenticated;

-- ---------------- Vendas paradas ----------------
create or replace function public.cora_venda_reprocessar(p_neg text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not (select portal_tem('educacional.novos')) then raise exception 'Sem permissão.'; end if;
  if coalesce(p_neg, '') !~ '^\d+$' then raise exception 'Só dá para reprocessar negócios do Pipedrive (venda da Hotmart volta sozinha na próxima notificação da Hotmart).'; end if;
  if exists (select 1 from cora_reprocessar where id_negocio = p_neg and status in ('pendente', 'processando')) then raise exception 'Esse negócio já está na fila para reprocessar.'; end if;
  insert into cora_reprocessar (id_negocio) values (p_neg);
end $$;
revoke execute on function public.cora_venda_reprocessar(text) from public, anon;
grant execute on function public.cora_venda_reprocessar(text) to authenticated;

create or replace function public.cora_venda_resolver(p_neg text, p_obs text)
returns integer language plpgsql security definer set search_path = public as $$
declare v_nome text; n int;
begin
  if not (select portal_tem('educacional.novos')) then raise exception 'Sem permissão.'; end if;
  if coalesce(btrim(p_obs), '') = '' then raise exception 'Conte em uma frase o que foi feito.'; end if;
  select coalesce(nullif(nome, ''), email) into v_nome from portal_usuarios where email = portal_meu_email();
  update erros_automacoes set "Tratamento" = 'RESOLVIDO',
         "Observacoes" = coalesce(nullif("Observacoes", '') || ' | ', '') || to_char(now() at time zone 'America/Sao_Paulo', 'DD/MM/YYYY') || ' (Cora Wainer · ' || coalesce(v_nome, '?') || '): ' || btrim(p_obs)
   where coalesce("Tratamento", '') = 'PENDENTE' and (coalesce(nullif("IDNegocio", ''), "TituloNegocio") = p_neg);
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.cora_venda_resolver(text, text) from public, anon;
grant execute on function public.cora_venda_resolver(text, text) to authenticated;

create or replace function public.cora_reprocessar_pegar(p_max integer default 5)
returns setof public.cora_reprocessar
language sql security definer set search_path = public as $$
  update cora_reprocessar r set status = 'processando', tentativas = r.tentativas + 1
   where r.id in (select id from cora_reprocessar where status = 'pendente'
                    or (status = 'processando' and pedido_em < now() - interval '20 minutes' and tentativas < 2)
                  order by pedido_em limit p_max for update skip locked)
  returning r.*;
$$;
revoke execute on function public.cora_reprocessar_pegar(integer) from public, anon, authenticated;

create or replace function public.cora_reprocessar_fim(p_id bigint, p_ok boolean, p_erro text default null)
returns void language sql security definer set search_path = public as $$
  update cora_reprocessar set status = case when p_ok then 'feito' else 'erro' end, erro = left(p_erro, 500), feito_em = now() where id = p_id;
$$;
revoke execute on function public.cora_reprocessar_fim(bigint, boolean, text) from public, anon, authenticated;

-- Diagnóstico legível de um erro da central: o que aconteceu, o que fazer e onde
create or replace function public.cora_venda_diagnostico(p_status text, p_detalhes text, p_titulo text, p_id_aluno text, p_neg text, p_msg text)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
  d jsonb := cora_json_seguro(p_detalhes);
  v_tn text := lower(regexp_replace(btrim(coalesce(p_titulo, '')), '\s+', ' ', 'g'));
  v_linhas jsonb; v_itens jsonb := '[]'; v_o text; v_c text; v_acoes jsonb := '[]';
  v_email text; v_cpf text; mt jsonb; v_aluno text := nullif(btrim(coalesce(p_id_aluno, '')), '');
begin
  v_linhas := (select jsonb_agg(jsonb_build_object('id', ci.id, 'ativo', ci.ativo, 'curso', coalesce(c."NomeCurto", c."NomeCurso", ci.dados->>'IDCurso'),
                 'id_curso', ci.dados->>'IDCurso', 'turma', ci.dados->>'IDTurma', 'origem', ci.dados->>'Origem',
                 'prazo', coalesce(nullif(ci.dados->>'PrazoAcessoValor', ''), c."TempoAcesso")) order by ci.ordem)
               from cora_integracoes ci left join cursos c on c."IDCurso" = split_part(ci.dados->>'IDCurso', ',', 1)
               where ci.titulo_norm <> '' and ci.titulo_norm = v_tn);
  select lower(v.email) into v_email from vendas_pipedrive v where v.deal_id::text = p_neg limit 1;

  if p_status = 'REVISAO_MATRICULAS' then
    v_o := 'A venda foi lida, mas a central parou antes de gravar porque achou algo que precisa de uma pessoa decidir.';
    for mt in select * from jsonb_array_elements(coalesce(d->'matriculas', '[]')) loop
      v_itens := v_itens || jsonb_build_array(jsonb_build_object(
        'curso', coalesce((select coalesce("NomeCurto", "NomeCurso") from cursos where "IDCurso" = mt->>'curso'), mt->>'curso'),
        'turma', (select coalesce("NomeExibicao", "NomeTurma") from turmas where "IDTurma" = nullif(mt->>'turma', '')),
        'situacao', case mt->>'status'
            when 'REVISAO_REINGRESSO' then 'O aluno já teve matrícula neste curso (encerrada, cancelada ou vencida). A central não cria outra sozinha.'
            when 'REVISAO_ACESSO_ATIVO_EXISTENTE' then 'O aluno já tem acesso ativo neste curso. A central não sabe se é renovação (estender o prazo) ou compra repetida.'
            when 'REVISAO_SEM_CONTRATO' then 'A matrícula existe, mas sem contrato financeiro ligado.'
            when 'ERRO_NAO_GRAVADA' then 'A matrícula não foi gravada.'
            when 'ERRO_GRAVACAO_NAO_CONFIRMADA' then 'A gravação não foi confirmada.'
            when 'MATRICULA_CRIADA' then 'Criada.' when 'MATRICULA_JA_EXISTE' then 'Já existia.' when 'ATUALIZADA' then 'Atualizada.'
            else coalesce(mt->>'status', '') end,
        'pede_acao', coalesce(mt->>'status', '') like 'REVISAO%' or coalesce(mt->>'status', '') like 'ERRO%',
        'existentes', (select jsonb_agg(jsonb_build_object('id', x."IDMatrícula", 'turma', coalesce(t."NomeExibicao", t."NomeTurma", x."IDTurma"), 'status', x."StatusMatricula",
                         'entrada', x."DataEntrada", 'fim', x."DataFimAcesso") order by x."DataEntrada" desc)
                       from matriculas x left join turmas t on t."IDTurma" = x."IDTurma"
                       where x."IDAluno" = v_aluno and x."IDCurso" = mt->>'curso')));
    end loop;
    v_c := case when exists (select 1 from jsonb_array_elements(coalesce(d->'matriculas', '[]')) x where x->>'status' = 'REVISAO_ACESSO_ATIVO_EXISTENTE')
             then 'Se é renovação, abra a matrícula ativa e estenda o fim do acesso (Editar matrícula). Se foi compra repetida por engano, combine o estorno com o Financeiro. Depois marque como resolvido.'
             when exists (select 1 from jsonb_array_elements(coalesce(d->'matriculas', '[]')) x where x->>'status' = 'REVISAO_REINGRESSO')
             then 'Se o aluno está voltando, crie a matrícula nova em Novos › Nova matrícula (ou reative a antiga em Editar matrícula, se for o mesmo acesso). Depois marque como resolvido.'
             when exists (select 1 from jsonb_array_elements(coalesce(d->'matriculas', '[]')) x where x->>'status' = 'REVISAO_SEM_CONTRATO')
             then 'Peça ao Financeiro para ligar o contrato à matrícula (ou criar o contrato). Depois marque como resolvido.'
             else 'Confira as matrículas do aluno e reprocesse a venda.' end;
    if v_aluno is not null then v_acoes := v_acoes || jsonb_build_array(jsonb_build_object('t', 'Abrir a ficha do aluno', 'href', '#aluno/' || v_aluno)); end if;
    v_acoes := v_acoes || jsonb_build_array(jsonb_build_object('t', 'Nova matrícula', 'href', '#nova-matricula'));
  elsif p_status in ('PENDENCIA_PRAZO_CURSO', 'PENDENCIA_PRAZO', 'PENDENCIA_PRAZO_COMBO', 'REVISAO_PRAZO_LINHAS_COMBO') then
    v_o := 'A central não sabe por quanto tempo liberar o acesso: o curso não tem prazo de acesso no cadastro e a linha do Mapeamento também não tem.';
    v_c := 'Preencha o prazo de acesso (em dias) no cadastro do curso, ou o prazo na linha do Mapeamento, e reprocesse a venda.';
    v_itens := coalesce((select jsonb_agg(jsonb_build_object('curso', l->>'curso', 'situacao', case when coalesce(l->>'prazo', '') = '' then 'sem prazo de acesso' else 'prazo ' || (l->>'prazo') end,
                 'pede_acao', coalesce(l->>'prazo', '') = '', 'linha', l->>'id')) from jsonb_array_elements(coalesce(v_linhas, '[]')) l), '[]');
    v_acoes := jsonb_build_array(jsonb_build_object('t', 'Abrir Cadastros › Cursos', 'href', '#cad-cursos'), jsonb_build_object('t', 'Abrir o Mapeamento', 'href', '../integracoes/#mapeamento'));
  elsif p_status = 'REVISAO_TITULO_AMBIGUO' then
    v_o := 'Mais de uma linha ativa do Mapeamento reconhece o título deste negócio, então a central não sabe qual curso/turma é.';
    v_c := 'Deixe ativa só a linha certa (ou diferencie os títulos) no Mapeamento e reprocesse a venda.';
    v_itens := coalesce((select jsonb_agg(jsonb_build_object('curso', (l->>'curso') || coalesce(' · ' || nullif(l->>'turma', ''), ''), 'situacao', 'linha ' || (l->>'id') || case when (l->>'ativo')::boolean then ' · ativa' else ' · inativa' end || coalesce(' · ' || nullif(l->>'origem', ''), ''),
                 'pede_acao', (l->>'ativo')::boolean)) from jsonb_array_elements(coalesce(v_linhas, '[]')) l), '[]');
    v_acoes := jsonb_build_array(jsonb_build_object('t', 'Abrir o Mapeamento', 'href', '../integracoes/#mapeamento'));
  elsif p_status = 'PENDENCIA_TITULO_NAO_MAPEADO' then
    v_o := 'Nenhuma linha do Mapeamento reconhece o título "' || coalesce(p_titulo, '') || '".';
    v_c := 'Peça a Sistemas para ligar o produto (chamado) ou corrija o título do negócio no Pipedrive, e reprocesse a venda.';
    v_acoes := jsonb_build_array(jsonb_build_object('t', 'Abrir o Mapeamento', 'href', '../integracoes/#mapeamento'), jsonb_build_object('t', 'Abrir chamado para Sistemas', 'href', '../chamados/'));
  elsif p_status = 'REVISAO_CPF_DUPLICADO' then
    v_o := 'Existe mais de um aluno com o mesmo CPF, e a central não sabe em qual gravar a matrícula.';
    v_c := 'Junte os cadastros repetidos (fique com o que tem mais matrículas e corrija o CPF do outro) e reprocesse a venda.';
    select regexp_replace(a."CPF", '\D', '', 'g') into v_cpf from alunos a where lower(a."Email") = v_email or lower(a."EmailMoodle") = v_email limit 1;
    v_itens := coalesce((select jsonb_agg(jsonb_build_object('curso', a."NomeCompleto", 'situacao', 'aluno ' || a."IDAluno" || coalesce(' · ' || a."Email", '') || ' · ' ||
                   (select count(*) from matriculas m where m."IDAluno" = a."IDAluno") || ' matrícula(s)', 'aluno', a."IDAluno", 'pede_acao', true))
                 from alunos a where v_cpf <> '' and regexp_replace(a."CPF", '\D', '', 'g') = v_cpf), '[]');
    if jsonb_array_length(v_itens) = 0 then v_c := v_c || ' (Não achei o CPF pela venda; busque o aluno pelo nome em Alunos.)'; end if;
    v_acoes := jsonb_build_array(jsonb_build_object('t', 'Buscar em Alunos', 'href', '#alunos'));
  elsif p_status in ('PENDENCIA_DADOS_OBRIGATORIOS', 'PENDENCIA_CPF_INVALIDO') then
    v_o := case when p_status = 'PENDENCIA_CPF_INVALIDO' then 'O CPF da pessoa no Pipedrive está vazio ou inválido.' else 'Faltam dados obrigatórios da pessoa no Pipedrive para criar o aluno.' end;
    v_c := 'Na pessoa do Pipedrive, confira nome completo, e-mail, CPF válido e endereço com CEP. Corrija e reprocesse a venda.';
  elsif p_status in ('ERRO_APPSHEET', 'ERRO_ALUNO_NAO_CONFIRMADO', 'ERRO_APPSHEET_GRAVACAO', 'ERRO_TECNICO') then
    v_o := 'Falha técnica na gravação' || case when p_status like 'ERRO_APPSHEET%' or p_status = 'ERRO_ALUNO_NAO_CONFIRMADO' then ', da época em que a central ainda gravava pelo AppSheet (antes da migração).' else '.' end
           || case when coalesce((d->>'aluno_pode_ter_sido_criado')::boolean, false) then ' O aluno pode ter sido criado; as matrículas não foram.' else ' Nada foi gravado.' end;
    v_c := 'Reprocesse a venda: a central confere o que já existe e não duplica.';
    v_itens := coalesce((select jsonb_agg(jsonb_build_object('curso', coalesce((select coalesce("NomeCurto", "NomeCurso") from cursos where "IDCurso" = x->>'curso'), x->>'curso'), 'situacao', 'não gravada', 'pede_acao', true))
                 from jsonb_array_elements(coalesce(d->'matriculas', '[]')) x), '[]');
  else
    v_o := coalesce(nullif(p_msg, ''), p_status);
    v_c := 'Confira o negócio e reprocesse a venda.';
  end if;
  return jsonb_build_object('o_que', v_o, 'como', v_c, 'itens', v_itens, 'acoes', v_acoes,
    'pode_reprocessar', coalesce(p_neg, '') ~ '^\d+$');
end $$;
revoke execute on function public.cora_venda_diagnostico(text, text, text, text, text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 22/12/2026 · Verificar também a etiqueta no BotConversa (etapa 'bot') e, no cancelamento,
-- se o aluno saiu do curso no Moodle (etapa 'moodle_saida', ref 'mov:<id do pedido>').
-- O fluxo 0iV7Vd0f3MUCdiE1 consulta o BotConversa Disparos pelo celular (tenta também sem o 9)
-- e o Moodle (a mesma conferência de inscrição; para 'moodle_saida' estar inscrito = pendente).
-- Versões em vigor no banco: migrações cora_andamento_etapas_bot_rd e cora_andamento_verificar_v2.
-- ---------------------------------------------------------------------
alter table public.cora_andamento_verif drop constraint if exists cora_andamento_verif_etapa_check;
alter table public.cora_andamento_verif add constraint cora_andamento_verif_etapa_check check (etapa in ('moodle', 'email', 'bot', 'moodle_saida'));

create or replace function public.cora_tel_bot(p_ddd text, p_tel text)
returns text language sql immutable set search_path = public as $$
  select case when t = '' then null when t ~ '^55\d{10,11}$' then t when length(t) between 10 and 11 then '55' || t else null end
  from (select regexp_replace(coalesce(p_ddd, '') || coalesce(p_tel, ''), '\D', '', 'g') t) x
$$;
revoke execute on function public.cora_tel_bot(text, text) from public, anon, authenticated;
-- cora_andamento_verif_pegar: p_etapa 'moodle' também pega 'moodle_saida'.
-- cora_andamento_verificar(p_refs, p_dias): matrícula → moodle, email, bot; movimentação → mov_moodle (vira moodle_saida);
-- dados: e-mails, telefones (cora_tel_bot), etiqueta de ganho do curso (Mapeamento), cursos do Moodle, desde quando procurar.
