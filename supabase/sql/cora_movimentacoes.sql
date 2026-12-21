-- Movimentações de matrícula pelo CORA Wainer (Educacional › Alunos › ficha do aluno › Registrar movimentação)
-- Cancelamento, trancamento, transferência, retenção e regularização passam a nascer no CORA Wainer.
-- Fluxo: a equipe registra (cora_mov_registrar) → o n8n "CORA · Movimentações do CORA Wainer → CORA, Pipedrive e financeiro"
-- pega um pedido por vez (cora_mov_pegar), grava no CORA (planilha/AppSheet), atualiza o Pipedrive e devolve o resultado
-- (cora_mov_resultado). Com o CORA gravado: e-mail para o financeiro (regra de e-mail "movimentacao_financeiro") e
-- tarefa "Atualizar no Sophia" na Minha área de quem está em cora_mov_cfg.tarefa_para. Quando um deles conclui a tarefa,
-- a dos outros fecha junto e o pedido fica com o Sophia atualizado.
-- O fluxo SOPHIA → CORA ignora as matrículas com pedido ainda sem o Sophia atualizado (cora_mov_sophia_pendentes).

create table if not exists public.cora_mov_cfg(
  id int primary key default 1 check (id = 1),
  tarefa_para text[] not null default '{}',
  prazo_dias int not null default 2,
  pd_dono_transferencia bigint not null default 13370446,   -- Acadêmico Wainer
  pd_funil bigint not null default 15,                     -- FUNIL NOVO - WAINER COMERCIAL
  pd_etapa_transferencia bigint not null default 86,       -- FECHAMENTO (o Acadêmico preenche e passa para CONTRATO)
  atualizado_em timestamptz not null default now()
);
insert into public.cora_mov_cfg(id, tarefa_para) values (1, array['matheus.coelho@wainerpsicologia.com.br','gabriel.menezes@wainerpsicologia.com.br'])
  on conflict (id) do nothing;
alter table public.cora_mov_cfg enable row level security;
drop policy if exists cora_mov_cfg_ver on public.cora_mov_cfg;
create policy cora_mov_cfg_ver on public.cora_mov_cfg for select to authenticated using ((select portal_tem('config')));

create table if not exists public.cora_mov_pedidos(
  id bigserial primary key,
  tipo text not null check (tipo in ('Cancelamento','Trancamento','Transferência','Retenção','Regularização')),
  pedido_original text check (pedido_original in ('Cancelamento','Trancamento')),  -- retenção ou transferência que veio de retenção
  id_matricula text not null,
  id_aluno text not null,
  nome_aluno text,
  id_curso text, id_turma text, status_antes text,
  data_evento date not null,
  data_solicitacao date not null default (now() at time zone 'America/Sao_Paulo')::date,
  motivo text, detalhamento text,
  a_pedido boolean,                      -- cancelamento/trancamento a pedido do aluno (retira o acesso); falso = inadimplência
  solucao text,                          -- retenção: Decisão revertida, Congelamento de parcelas, Reparcelamento…
  valores jsonb not null default '{}',   -- valor_curso, valor_recebido, valor_multa, valor_aberto, taxa, valor_mes, valor_total
  turma_destino text, curso_destino text,
  avisar_financeiro boolean not null default true,
  situacao text not null default 'Na fila' check (situacao in ('Na fila','Processando','Aguardando negócio','Concluído','Erro')),
  etapas jsonb not null default '{}',
  erro text, tentativas int not null default 0, pego_em timestamptz,
  pd_deal_id bigint, pd_sem_negocio boolean not null default false, pd_candidatos jsonb, pd_novo_deal_id bigint,
  id_mov_cora text, id_mat_nova text,
  sophia_ok boolean not null default false, sophia_em timestamptz, sophia_por text,
  criado_por text not null, criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now()
);
create index if not exists cora_mov_pedidos_sit on public.cora_mov_pedidos(situacao, criado_em);
create index if not exists cora_mov_pedidos_mat on public.cora_mov_pedidos(id_matricula);
create index if not exists cora_mov_pedidos_aluno on public.cora_mov_pedidos(id_aluno);
alter table public.cora_mov_pedidos enable row level security;
drop policy if exists cora_mov_ver on public.cora_mov_pedidos;
create policy cora_mov_ver on public.cora_mov_pedidos for select to authenticated
  using ((select portal_tem('educacional.alunos')) or (select portal_tem('educacional.movimentar')) or (select portal_tem('financeiro')));

-- tarefa do financeiro ligada ao pedido
alter table public.minha_tarefas add column if not exists mov_pedido_id bigint references public.cora_mov_pedidos(id) on delete set null;
create index if not exists minha_tarefas_mov on public.minha_tarefas(mov_pedido_id) where mov_pedido_id is not null;

-- ---------- registrar (tela) ----------
create or replace function public.cora_mov_registrar(p jsonb) returns bigint
language plpgsql volatile security definer set search_path = public as $$
declare
  eu text := portal_meu_email();
  m matriculas; a alunos; t turmas; v_tipo text := p->>'tipo'; v_id bigint; v_st text; v_data date; v_orig text := nullif(p->>'pedido_original','');
  v_sol text := nullif(trim(p->>'solucao'),''); v_mot text := nullif(trim(p->>'motivo'),''); v_avisa boolean;
begin
  if not portal_ativo() or not portal_tem('educacional.movimentar') then raise exception 'Seu grupo não pode registrar movimentações. Peça a liberação em Configurações gerais.'; end if;
  select * into m from matriculas where "IDMatrícula" = p->>'id_matricula';
  if m."IDMatrícula" is null then raise exception 'Matrícula não encontrada no CORA.'; end if;
  select * into a from alunos where "IDAluno" = m."IDAluno";
  v_st := m."StatusMatricula";
  begin v_data := (p->>'data')::date; exception when others then v_data := null; end;
  if v_data is null then raise exception 'Informe a data.'; end if;
  if v_data > (now() at time zone 'America/Sao_Paulo')::date + 60 then raise exception 'A data está muito no futuro. Confira.'; end if;
  if exists (select 1 from cora_mov_pedidos x where x.id_matricula = m."IDMatrícula" and x.situacao <> 'Concluído') then
    raise exception 'Esta matrícula já tem uma movimentação em andamento no CORA Wainer. Espere terminar ou resolva a pendência.'; end if;

  if v_tipo = 'Cancelamento' then
    if v_st not in ('Ativa','Trancada') then raise exception 'Só dá para cancelar matrícula Ativa ou Trancada (esta está %).', v_st; end if;
  elsif v_tipo = 'Trancamento' then
    if v_st <> 'Ativa' then raise exception 'Só dá para trancar matrícula Ativa (esta está %).', v_st; end if;
  elsif v_tipo = 'Transferência' then
    if v_st not in ('Ativa','Trancada') then raise exception 'Só dá para transferir matrícula Ativa ou Trancada (esta está %).', v_st; end if;
    select * into t from turmas where "IDTurma" = p->>'turma_destino';
    if t."IDTurma" is null then raise exception 'Escolha a turma de destino.'; end if;
    if t."IDTurma" = m."IDTurma" then raise exception 'A turma de destino é a mesma da matrícula atual.'; end if;
    if exists (select 1 from matriculas x where x."IDAluno" = m."IDAluno" and x."IDTurma" = t."IDTurma" and x."StatusMatricula" = 'Ativa') then
      raise exception 'O aluno já tem matrícula Ativa na turma de destino.'; end if;
  elsif v_tipo = 'Retenção' then
    if v_st not in ('Ativa','Trancada') then raise exception 'Retenção só para matrícula Ativa ou Trancada (esta está %).', v_st; end if;
    if v_orig is null then raise exception 'Informe o que o aluno pediu (cancelamento ou trancamento).'; end if;
    if v_sol is null then raise exception 'Informe a solução combinada com o aluno.'; end if;
  elsif v_tipo = 'Regularização' then
    if v_st <> 'Trancada' then raise exception 'Só dá para regularizar matrícula Trancada (esta está %).', v_st; end if;
  else raise exception 'Tipo de movimentação inválido.'; end if;
  if v_tipo in ('Cancelamento','Trancamento') and v_mot is null then raise exception 'Informe o motivo.'; end if;

  -- retenção sem mudança financeira (decisão revertida) não vai para o financeiro
  v_avisa := not (v_tipo = 'Retenção' and coalesce(v_sol,'') ~* '^decis');

  insert into cora_mov_pedidos(tipo, pedido_original, id_matricula, id_aluno, nome_aluno, id_curso, id_turma, status_antes, data_evento,
      motivo, detalhamento, a_pedido, solucao, valores, turma_destino, curso_destino, avisar_financeiro, criado_por)
  values (v_tipo, case when v_tipo in ('Retenção','Transferência') then v_orig end, m."IDMatrícula", m."IDAluno", a."NomeCompleto", m."IDCurso", m."IDTurma", v_st, v_data,
      v_mot, nullif(trim(p->>'detalhamento'),''),
      case when v_tipo in ('Cancelamento','Trancamento') then coalesce((p->>'a_pedido')::boolean, true) end,
      v_sol, coalesce(p->'valores','{}'::jsonb),
      case when v_tipo = 'Transferência' then t."IDTurma" end, case when v_tipo = 'Transferência' then t."IDCurso" end, v_avisa, eu)
  returning id into v_id;
  return v_id;
end $$;

-- negócio do Pipedrive escolhido na tela (quando o fluxo achou mais de um ou nenhum); 0 = seguir sem Pipedrive
create or replace function public.cora_mov_escolher_negocio(p_id bigint, p_deal bigint) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not portal_tem('educacional.movimentar') then raise exception 'Sem permissão.'; end if;
  update cora_mov_pedidos set pd_deal_id = nullif(p_deal, 0), pd_sem_negocio = (coalesce(p_deal,0) = 0), situacao = 'Na fila', erro = null, atualizado_em = now()
   where id = p_id and situacao in ('Aguardando negócio','Erro');
  if not found then raise exception 'Esta movimentação não está esperando a escolha do negócio.'; end if;
end $$;

create or replace function public.cora_mov_reprocessar(p_id bigint) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not portal_tem('educacional.movimentar') then raise exception 'Sem permissão.'; end if;
  update cora_mov_pedidos set situacao = 'Na fila', erro = null, atualizado_em = now() where id = p_id and situacao = 'Erro';
  if not found then raise exception 'Só movimentações com erro podem ser reenviadas.'; end if;
end $$;

-- desistir de um pedido que ainda não foi gravado no CORA
create or replace function public.cora_mov_cancelar_pedido(p_id bigint) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not portal_tem('educacional.movimentar') then raise exception 'Sem permissão.'; end if;
  delete from cora_mov_pedidos where id = p_id and situacao in ('Na fila','Aguardando negócio','Erro') and coalesce((etapas->'cora'->>'ok')::boolean, false) = false;
  if not found then raise exception 'Esta movimentação já foi gravada no CORA e não pode ser desfeita por aqui.'; end if;
end $$;

grant execute on function public.cora_mov_registrar(jsonb), public.cora_mov_escolher_negocio(bigint, bigint), public.cora_mov_reprocessar(bigint), public.cora_mov_cancelar_pedido(bigint) to authenticated;
revoke execute on function public.cora_mov_registrar(jsonb), public.cora_mov_escolher_negocio(bigint, bigint), public.cora_mov_reprocessar(bigint), public.cora_mov_cancelar_pedido(bigint) from anon, public;

-- ---------- n8n ----------
-- pega o próximo pedido (um por vez) com tudo o que o fluxo precisa
create or replace function public.cora_mov_pegar() returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r cora_mov_pedidos; cfg cora_mov_cfg; a alunos; m matriculas;
begin
  select * into r from cora_mov_pedidos
   where situacao = 'Na fila' or (situacao = 'Processando' and pego_em < now() - interval '15 minutes')
   order by criado_em limit 1 for update skip locked;
  if r.id is null then return '[]'::jsonb; end if;
  update cora_mov_pedidos set situacao = 'Processando', pego_em = now(), tentativas = tentativas + 1, atualizado_em = now() where id = r.id;
  select * into cfg from cora_mov_cfg where id = 1;
  select * into a from alunos where "IDAluno" = r.id_aluno;
  select * into m from matriculas where "IDMatrícula" = r.id_matricula;
  return jsonb_build_array(to_jsonb(r) || jsonb_build_object(
    'responsavel', coalesce((select u.nome from portal_usuarios u where lower(u.email) = r.criado_por), r.criado_por),
    'aluno', jsonb_build_object('nome', a."NomeCompleto", 'cpf', a."CPF", 'email', a."Email", 'telefone', concat(a."DDD Telefone", a."Telefone")),
    'tipo_acesso', m."TipoAcesso",
    'curso_nome', (select coalesce(c."NomeCurso", c."IDCurso") from cursos c where c."IDCurso" = r.id_curso),
    'turma_nome', (select coalesce(nullif(t."NomeExibicao",''), t."NomeTurma", t."IDTurma") from turmas t where t."IDTurma" = r.id_turma),
    'curso_destino_nome', (select coalesce(c."NomeCurso", c."IDCurso") from cursos c where c."IDCurso" = r.curso_destino),
    'turma_destino_nome', (select coalesce(nullif(t."NomeExibicao",''), t."NomeTurma", t."IDTurma") from turmas t where t."IDTurma" = r.turma_destino),
    -- títulos de negócio do Pipedrive que representam a matrícula de origem (turma; se não houver, curso)
    'titulos_origem', coalesce((select jsonb_agg(distinct x.dados->>'TítuloPipedrive') from cora_integracoes x where x.dados->>'IDTurma' = r.id_turma and coalesce(x.dados->>'TítuloPipedrive','') <> ''),
                               (select jsonb_agg(distinct x.dados->>'TítuloPipedrive') from cora_integracoes x where x.dados->>'IDCurso' = r.id_curso and coalesce(x.dados->>'TítuloPipedrive','') <> ''), '[]'),
    'destino_pd', (select jsonb_build_object('titulo', x.dados->>'TítuloPipedrive', 'produto', nullif(x.dados->>'IDPipedrive','')) from cora_integracoes x
                    where r.turma_destino is not null and coalesce(x.dados->>'TítuloPipedrive','') <> '' and (x.dados->>'IDTurma' = r.turma_destino or x.dados->>'IDCurso' = r.curso_destino)
                    order by (x.dados->>'IDTurma' = r.turma_destino) desc, x.ativo desc, x.ordem limit 1),
    'deal_contrato', (select nullif(c."IDNegocioPipedrive",'') from contratos_financeiros c where c."IDMatrícula" = r.id_matricula and coalesce(c."IDNegocioPipedrive",'') <> '' limit 1),
    'mov_trancamento', (select x."IDMovimentacao" from movimentacoes x where x."Matricula" = r.id_matricula and x."TipoMovimentacao" = 'Trancamento' and x."StatusSolicitacao" = 'Efetivado'
                         order by x."DataSolicitacao" desc nulls last limit 1),
    'cfg', jsonb_build_object('pd_dono', cfg.pd_dono_transferencia, 'pd_funil', cfg.pd_funil, 'pd_etapa', cfg.pd_etapa_transferencia)));
end $$;

-- espelho do CORA no Supabase: aplica na hora o que acabou de ser gravado na planilha (a cópia de hora em hora confirma depois)
create or replace function public.cora_mov_espelhar(r cora_mov_pedidos) returns void
language plpgsql volatile security definer set search_path = public as $$
declare v_novo text := r.id_mat_nova; v_st text; v_tipo_mov text; v_status_sol text;
begin
  v_st := case r.tipo when 'Cancelamento' then 'Cancelada' when 'Trancamento' then 'Trancada' when 'Transferência' then 'Transferida' when 'Regularização' then 'Ativa' end;
  if v_st is not null then
    update matriculas set "StatusMatricula" = v_st,
      "DataCancelamento" = case when r.tipo = 'Cancelamento' then r.data_evento else "DataCancelamento" end,
      "MotivoCancelamento" = case when r.tipo = 'Cancelamento' then r.motivo else "MotivoCancelamento" end,
      "DataTrancamento" = case when r.tipo = 'Trancamento' then r.data_evento else "DataTrancamento" end,
      "DataTransferência" = case when r.tipo = 'Transferência' then r.data_evento else "DataTransferência" end,
      "NovaMatricula" = case when r.tipo = 'Transferência' then v_novo else "NovaMatricula" end,
      updated_at = now()
    where "IDMatrícula" = r.id_matricula;
  end if;
  if r.tipo = 'Transferência' and v_novo is not null then
    insert into matriculas("IDMatrícula", "IDAluno", "IDCurso", "IDTurma", "StatusMatricula", "DataEntrada", "MatriculaAnterior", "ResponsavelCadastro", "TipoAcesso", updated_at)
    select v_novo, r.id_aluno, r.curso_destino, r.turma_destino, 'Ativa', r.data_evento, r.id_matricula, 'CORA Wainer', m."TipoAcesso", now() from matriculas m where m."IDMatrícula" = r.id_matricula
    on conflict ("IDMatrícula") do nothing;
  end if;
  if r.id_mov_cora is not null then
    if r.tipo = 'Regularização' and r.id_mov_cora not like 'MVW%' then
      update movimentacoes set "StatusSolicitacao" = 'Regularizado', "DataRegularizacao_TR" = r.data_evento, updated_at = now() where "IDMovimentacao" = r.id_mov_cora;
    else
      v_tipo_mov := case when r.tipo = 'Retenção' or (r.tipo = 'Transferência' and r.pedido_original is not null) then r.pedido_original when r.tipo = 'Regularização' then 'Trancamento' else r.tipo end;
      v_status_sol := case when r.tipo = 'Retenção' or (r.tipo = 'Transferência' and r.pedido_original is not null) then 'Retido' when r.tipo = 'Regularização' then 'Regularizado' else 'Efetivado' end;
      insert into movimentacoes("IDMovimentacao", "Matricula", "IDAluno", "NomeCompleto", "ID Curso", "IDTurma", "TipoMovimentacao", "DataSolicitacao", "Responsavel",
          "StatusSolicitacao", "Motivo", "Detalhamento", "DataCancelamento_C", "DataTrancamento", "DataTransferência", "DataRetencao", "DataRegularizacao_TR",
          "Solucao_RT", "NovaTurma_TF", "NovoCurso_TF", updated_at)
      values (r.id_mov_cora, r.id_matricula, r.id_aluno, r.nome_aluno, r.id_curso, r.id_turma, v_tipo_mov, r.data_solicitacao,
          coalesce((select u.nome from portal_usuarios u where lower(u.email) = r.criado_por), r.criado_por), v_status_sol, r.motivo, r.detalhamento,
          case when r.tipo = 'Cancelamento' then r.data_evento end, case when r.tipo = 'Trancamento' then r.data_evento end,
          case when r.tipo = 'Transferência' then r.data_evento end, case when r.tipo = 'Retenção' then r.data_evento end,
          case when r.tipo = 'Regularização' then r.data_evento end,
          case when r.tipo = 'Retenção' then r.solucao when r.tipo = 'Transferência' and r.pedido_original is not null then 'Transferência de Turma' end,
          r.turma_destino, r.curso_destino, now())
      on conflict ("IDMovimentacao") do nothing;
    end if;
  end if;
end $$;

-- resultado do fluxo: p = {situacao, erro, etapas{...}, pd_deal_id, pd_novo_deal_id, pd_candidatos, id_mov_cora, id_mat_nova}
create or replace function public.cora_mov_resultado(p_id bigint, p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r cora_mov_pedidos; antes boolean; sit_antes text; cfg cora_mov_cfg; d text; v_tit text; v_desc text; n int := 0;
begin
  select * into r from cora_mov_pedidos where id = p_id for update;
  if r.id is null then raise exception 'pedido % não existe', p_id; end if;
  antes := coalesce((r.etapas->'cora'->>'ok')::boolean, false); sit_antes := r.situacao;
  update cora_mov_pedidos set
    situacao = coalesce(p->>'situacao', situacao),
    erro = case when p ? 'erro' then nullif(p->>'erro','') else erro end,
    etapas = etapas || coalesce(p->'etapas','{}'::jsonb),
    pd_deal_id = coalesce((p->>'pd_deal_id')::bigint, pd_deal_id),
    pd_novo_deal_id = coalesce((p->>'pd_novo_deal_id')::bigint, pd_novo_deal_id),
    pd_candidatos = case when p ? 'pd_candidatos' then p->'pd_candidatos' else pd_candidatos end,
    id_mov_cora = coalesce(nullif(p->>'id_mov_cora',''), id_mov_cora),
    id_mat_nova = coalesce(nullif(p->>'id_mat_nova',''), id_mat_nova),
    atualizado_em = now()
  where id = p_id returning * into r;

  -- CORA gravado agora: espelho, tarefa do financeiro e aviso para quem registrou
  if not antes and coalesce((r.etapas->'cora'->>'ok')::boolean, false) then
    perform cora_mov_espelhar(r);
    if r.avisar_financeiro then
      select * into cfg from cora_mov_cfg where id = 1;
      v_tit := 'Atualizar no Sophia: ' || lower(r.tipo) || ' de ' || coalesce(r.nome_aluno, r.id_aluno);
      v_desc := cora_mov_resumo(r) || E'\n\nQuando terminar no Sophia, marque esta tarefa como feita (a dos colegas sai da lista).';
      foreach d in array cfg.tarefa_para loop
        if exists (select 1 from portal_usuarios u where lower(u.email) = lower(d) and u.ativo) then
          insert into minha_tarefas(dono, titulo, descricao, prazo, prioridade, status, criada_por, mov_pedido_id)
          values (lower(d), v_tit, v_desc, (now() at time zone 'America/Sao_Paulo')::date + cfg.prazo_dias, 'Alta', 'A fazer', r.criado_por, r.id);
          n := n + 1;
        end if;
      end loop;
      update cora_mov_pedidos set etapas = etapas || jsonb_build_object('tarefa', jsonb_build_object('ok', n > 0, 'qtd', n, 'em', now())) where id = r.id;
    else
      update cora_mov_pedidos set sophia_ok = true, sophia_em = now(), sophia_por = 'não se aplica' where id = r.id;
    end if;
  end if;

  if r.situacao in ('Concluído','Aguardando negócio','Erro') and r.situacao is distinct from sit_antes then
    insert into portal_notificacoes(para, de, titulo, texto, link)
    values (r.criado_por, 'sistemas@wainerpsicologia.com.br',
      case r.situacao when 'Concluído' then r.tipo || ' registrado' when 'Aguardando negócio' then 'Escolha o negócio no Pipedrive' else 'Movimentação com erro' end,
      coalesce(r.nome_aluno, r.id_aluno) || ' · ' || r.tipo || case when r.situacao = 'Erro' then ': ' || coalesce(r.erro,'') else '' end,
      'https://cora.wainerpsicologia.com.br/cora/#mov-pedidos');
  end if;
  return to_jsonb(r);
end $$;

-- texto com os dados da movimentação (tarefa e e-mail)
create or replace function public.cora_mov_resumo(r cora_mov_pedidos) returns text
language sql stable security definer set search_path = public as $$
  select concat_ws(E'\n',
    'Aluno: ' || coalesce(r.nome_aluno,'') || coalesce(' (CPF ' || nullif(a."CPF",'') || ')', ''),
    'Movimentação: ' || r.tipo || coalesce(' (pedido de ' || lower(r.pedido_original) || ')', ''),
    'Curso: ' || coalesce((select c."NomeCurso" from cursos c where c."IDCurso" = r.id_curso), r.id_curso, ''),
    'Turma: ' || coalesce((select coalesce(nullif(t."NomeExibicao",''), t."NomeTurma") from turmas t where t."IDTurma" = r.id_turma), r.id_turma, ''),
    case when r.tipo = 'Transferência' then 'Nova turma: ' || coalesce((select coalesce(nullif(t."NomeExibicao",''), t."NomeTurma") from turmas t where t."IDTurma" = r.turma_destino), r.turma_destino) end,
    'Data: ' || to_char(r.data_evento, 'DD/MM/YYYY'),
    case when r.motivo is not null then 'Motivo: ' || r.motivo end,
    case when r.a_pedido is not null then case when r.a_pedido then 'A pedido do aluno (acesso retirado)' else 'Por inadimplência (o aluno mantém o acesso)' end end,
    case when r.solucao is not null then 'Solução: ' || r.solucao end,
    case when nullif(r.valores->>'valor_curso','') is not null then 'Valor do curso: R$ ' || (r.valores->>'valor_curso') end,
    case when nullif(r.valores->>'valor_recebido','') is not null then 'Valor recebido: R$ ' || (r.valores->>'valor_recebido') end,
    case when nullif(r.valores->>'valor_multa','') is not null then 'Multa: R$ ' || (r.valores->>'valor_multa') end,
    case when nullif(r.valores->>'valor_aberto','') is not null then 'Valor em aberto: R$ ' || (r.valores->>'valor_aberto') end,
    case when nullif(r.valores->>'taxa','') is not null then 'Taxa de trancamento: R$ ' || (r.valores->>'taxa') end,
    case when nullif(r.valores->>'valor_mes','') is not null then 'Valor mensal negociado: R$ ' || (r.valores->>'valor_mes') end,
    case when nullif(r.valores->>'valor_total','') is not null then 'Valor total a entrar: R$ ' || (r.valores->>'valor_total') end,
    case when r.detalhamento is not null then 'Observações: ' || r.detalhamento end,
    'Registrado por: ' || coalesce((select u.nome from portal_usuarios u where lower(u.email) = r.criado_por), r.criado_por),
    case when r.pd_deal_id is not null then 'Negócio no Pipedrive: https://wainerpsicologia.pipedrive.com/deal/' || r.pd_deal_id end,
    case when r.pd_novo_deal_id is not null then 'Negócio novo (turma de destino): https://wainerpsicologia.pipedrive.com/deal/' || r.pd_novo_deal_id end)
  from (select 1) x left join alunos a on a."IDAluno" = r.id_aluno;
$$;

-- matrículas com movimentação do CORA Wainer ainda não lançada no Sophia (o SOPHIA → CORA não mexe nelas)
create or replace function public.cora_mov_sophia_pendentes() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(distinct x), '[]') from (
    select id_matricula x from cora_mov_pedidos where not sophia_ok and situacao <> 'Erro'
    union select id_mat_nova from cora_mov_pedidos where not sophia_ok and id_mat_nova is not null
    union select id_matricula from cora_mov_pedidos where sophia_em > now() - interval '1 day') s where x is not null;
$$;

revoke execute on function public.cora_mov_pegar(), public.cora_mov_espelhar(cora_mov_pedidos), public.cora_mov_resultado(bigint, jsonb), public.cora_mov_resumo(cora_mov_pedidos), public.cora_mov_sophia_pendentes() from anon, authenticated, public;

-- ---------- tarefa do financeiro concluída → Sophia atualizado; a dos colegas sai da lista ----------
create or replace function public.cora_mov_tarefa_trg() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.mov_pedido_id is not null and new.status = 'Feita' and old.status <> 'Feita' then
    update cora_mov_pedidos set sophia_ok = true, sophia_em = now(), sophia_por = new.dono, atualizado_em = now()
     where id = new.mov_pedido_id and not sophia_ok;
    if found then
      -- as tarefas dos colegas saem da lista (quem registrou recebe o aviso "Tarefa concluída" da Minha área)
      delete from minha_tarefas where mov_pedido_id = new.mov_pedido_id and id <> new.id and status <> 'Feita';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists cora_mov_tarefa on public.minha_tarefas;
create trigger cora_mov_tarefa after update of status on public.minha_tarefas for each row execute function public.cora_mov_tarefa_trg();

-- permissão: a equipe do Educacional registra movimentações (a supervisão já tem "educacional" inteiro)
update portal_grupos set permissoes = array_append(permissoes, 'educacional.movimentar')
 where id = 'educacional' and not ('educacional.movimentar' = any(permissoes));

-- ---------- e-mail para o financeiro (Configurações › E-mails automáticos) ----------
-- Gatilho "movimentacao_financeiro" acrescentado em email_gatilho (aplicado como migração email_gatilho_movimentacao_financeiro:
-- um DO que lê a função atual e insere o ramo antes do último "end if"). Se email_gatilho for recriado a partir de outro
-- arquivo, este ramo precisa ir junto:
--   elsif p_gat = 'movimentacao_financeiro' then
--     return query
--       select null::text, null::text, 'mov:' || r.id::text,
--         jsonb_build_object('tipo', r.tipo, 'tipo_min', lower(r.tipo), 'aluno', coalesce(r.nome_aluno, r.id_aluno),
--           'curso', coalesce((select c."NomeCurso" from cursos c where c."IDCurso" = r.id_curso), r.id_curso, ''),
--           'turma', coalesce((select coalesce(nullif(t."NomeExibicao",''), t."NomeTurma") from turmas t where t."IDTurma" = r.id_turma), r.id_turma, ''),
--           'data', to_char(r.data_evento, 'DD/MM/YYYY'),
--           'responsavel', coalesce((select u.nome from portal_usuarios u where lower(u.email) = r.criado_por), r.criado_por),
--           'lista', email_ul((select string_agg(email_li(regexp_replace(email_esc(l), '^([^:]{1,40}):', '<b>\1:</b>')), '') from unnest(string_to_array(cora_mov_resumo(r), E'\n')) l)),
--           'link', url || 'minha/#tarefas')
--       from cora_mov_pedidos r
--       where r.avisar_financeiro and coalesce((r.etapas->'cora'->>'ok')::boolean, false)
--         and (case when p_forcar then r.id = (select max(x.id) from cora_mov_pedidos x where coalesce((x.etapas->'cora'->>'ok')::boolean, false))
--                   else r.criado_em >= coalesce(p_desde, now()) end);
-- Regra: insert into portal_email_regras(id 'movimentacoes_financeiro', gatilho 'movimentacao_financeiro', ativo,
--   dest {"emails":["financeiro@…","matheus.coelho@…","gabriel.menezes@…"]}, assunto '🔁 {{tipo}} no CORA: {{aluno}}', botão "Abrir minhas tarefas").
