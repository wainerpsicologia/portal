-- Estender o prazo de acesso de uma matrícula (Cora Wainer › ficha do aluno).
-- 1) muda matriculas.DataFimAcesso; 2) registra em cora_acesso_extensoes (aparece na linha do tempo);
-- 3) cria um pedido 'estender_acesso' em moodle_pedidos, que o fluxo n8n DVlCSu99lKiVCVZu aplica no Moodle
--    pela função local_wainercohort_set_user_timeend do plugin da Wainer (fim da inscrição do aluno nos cursos escolhidos).
-- Permissão: educacional.acesso_estender (ou educacional.alunos_editar).
create table if not exists public.cora_acesso_extensoes(
  id bigserial primary key,
  id_matricula text not null, id_aluno text, id_curso text, id_turma text,
  fim_antes date, fim_novo date not null, motivo text not null,
  moodle_usuario integer, cursos integer[] default '{}', incluir_manual boolean default false,
  moodle_pedido_id bigint, moodle_status text not null default 'pendente', moodle_resultado jsonb, moodle_erro text,
  criado_por text, criado_em timestamptz default now());
create index if not exists cora_acesso_ext_aluno on public.cora_acesso_extensoes(id_aluno);
create index if not exists cora_acesso_ext_mat on public.cora_acesso_extensoes(id_matricula);
alter table public.cora_acesso_extensoes enable row level security;
drop policy if exists cora_acesso_ext_ver on public.cora_acesso_extensoes;
create policy cora_acesso_ext_ver on public.cora_acesso_extensoes for select to authenticated
  using ((select portal_tem('educacional.alunos')) or (select portal_tem('educacional.relacionamento')));

alter table public.moodle_pedidos drop constraint if exists moodle_pedidos_tipo_check;
alter table public.moodle_pedidos add constraint moodle_pedidos_tipo_check check (tipo = any (array['criar_curso','copiar_curso','editar_curso','criar_coorte','editar_coorte','incluir_membros','remover_membros','sincronizar','estender_acesso']));

create or replace function public.cora_estender_acesso(p_mat text, p_fim date, p_motivo text, p_cursos integer[] default '{}', p_incluir_manual boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare m record; a record; v_por text; v_us int; v_id bigint; v_ped bigint; v_cursos int[];
begin
  if not ((select portal_tem('educacional.acesso_estender')) or (select portal_tem('educacional.alunos_editar'))) then
    raise exception 'Sem permissão para estender o acesso.';
  end if;
  if p_fim is null then raise exception 'Informe a nova data de fim do acesso.'; end if;
  if coalesce(btrim(p_motivo), '') = '' then raise exception 'Informe o motivo da extensão.'; end if;
  select * into m from matriculas where "IDMatrícula" = p_mat;
  if not found then raise exception 'Matrícula % não encontrada.', p_mat; end if;
  select * into a from alunos where "IDAluno" = m."IDAluno";
  v_por := coalesce((select nome from portal_usuarios where lower(email) = lower(portal_meu_email())), portal_meu_email());
  v_cursos := coalesce((select array_agg(distinct x) from unnest(p_cursos) x where x is not null), '{}');
  if a."IDMoodleUsuario" ~ '^\d{1,9}$' then v_us := a."IDMoodleUsuario"::int;
  else select u.id into v_us from moodle_usuarios u where lower(u.email) in (lower(trim(coalesce(a."EmailMoodle",''))), lower(trim(coalesce(a."Email",'')))) limit 1; end if;

  update matriculas set "DataFimAcesso" = p_fim where "IDMatrícula" = p_mat;

  insert into cora_acesso_extensoes(id_matricula, id_aluno, id_curso, id_turma, fim_antes, fim_novo, motivo, moodle_usuario, cursos, incluir_manual, moodle_status, criado_por)
  values (p_mat, m."IDAluno", m."IDCurso", m."IDTurma", m."DataFimAcesso", p_fim, btrim(p_motivo), v_us, v_cursos, p_incluir_manual,
          case when cardinality(v_cursos) = 0 then 'nao_pedido' when v_us is null then 'sem_moodle' else 'pendente' end, portal_meu_email())
  returning id into v_id;

  if cardinality(v_cursos) > 0 and v_us is not null then
    insert into moodle_pedidos(tipo, alvo_id, resumo, dados, status, criado_por)
    values ('estender_acesso', v_us, 'Estender acesso de ' || coalesce(a."NomeCompleto", m."IDAluno") || ' até ' || to_char(p_fim, 'DD/MM/YYYY'),
            jsonb_build_object('extensao_id', v_id, 'usuario_id', v_us, 'cursos', to_jsonb(v_cursos), 'fim', p_fim, 'incluir_manual', p_incluir_manual), 'pendente', portal_meu_email())
    returning id into v_ped;
    update cora_acesso_extensoes set moodle_pedido_id = v_ped where id = v_id;
  end if;
  return jsonb_build_object('id', v_id, 'pedido', v_ped, 'moodle_usuario', v_us, 'por', v_por);
end $$;
revoke execute on function public.cora_estender_acesso(text, date, text, integer[], boolean) from anon, public;
grant execute on function public.cora_estender_acesso(text, date, text, integer[], boolean) to authenticated;

-- resultado do pedido no Moodle volta para a extensão
create or replace function public.cora_acesso_ext_resultado() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.tipo = 'estender_acesso' and new.status in ('feito', 'erro') and new.status is distinct from old.status then
    update cora_acesso_extensoes set moodle_status = new.status, moodle_resultado = new.resultado, moodle_erro = new.erro
     where id = (new.dados->>'extensao_id')::bigint;
  end if;
  return new;
end $$;
drop trigger if exists cora_acesso_ext_resultado on public.moodle_pedidos;
create trigger cora_acesso_ext_resultado after update on public.moodle_pedidos for each row execute function public.cora_acesso_ext_resultado();

-- tentar de novo no Moodle (ex.: depois de atualizar o plugin)
create or replace function public.cora_estender_acesso_reenviar(p_id bigint)
returns bigint language plpgsql security definer set search_path = public as $$
declare x cora_acesso_extensoes; v_ped bigint;
begin
  if not ((select portal_tem('educacional.acesso_estender')) or (select portal_tem('educacional.alunos_editar'))) then
    raise exception 'Sem permissão para estender o acesso.';
  end if;
  select * into x from cora_acesso_extensoes where id = p_id;
  if x.id is null then raise exception 'Extensão % não encontrada.', p_id; end if;
  if x.moodle_usuario is null or cardinality(x.cursos) = 0 then raise exception 'Esta extensão não tem usuário do Moodle ou cursos para atualizar.'; end if;
  insert into moodle_pedidos(tipo, alvo_id, resumo, dados, status, criado_por)
  values ('estender_acesso', x.moodle_usuario, 'Estender acesso (de novo) até ' || to_char(x.fim_novo, 'DD/MM/YYYY'),
          jsonb_build_object('extensao_id', x.id, 'usuario_id', x.moodle_usuario, 'cursos', to_jsonb(x.cursos), 'fim', x.fim_novo, 'incluir_manual', x.incluir_manual), 'pendente', portal_meu_email())
  returning id into v_ped;
  update cora_acesso_extensoes set moodle_pedido_id = v_ped, moodle_status = 'pendente', moodle_erro = null where id = p_id;
  return v_ped;
end $$;
revoke execute on function public.cora_estender_acesso_reenviar(bigint) from anon, public;
grant execute on function public.cora_estender_acesso_reenviar(bigint) to authenticated;
