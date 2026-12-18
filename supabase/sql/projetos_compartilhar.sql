-- Projetos compartilháveis (18/12/2026)
-- Todos os envolvidos num projeto veem o projeto inteiro (fases, todas as tarefas e quem faz cada uma):
-- quem criou, coordenação, supervisão, equipe (proj_participantes) e quem é responsável por alguma tarefa.
-- Papéis da equipe: Coordenação, Supervisão, Apoio técnico e Operação editam; "Visualização" só vê.
-- Quem recebe uma tarefa e ainda não estava no projeto entra na equipe como Operação.
-- Avisos (sininho do CORA Wainer): quem é incluído no projeto e quem recebe uma tarefa.

-- quem edita: participantes, menos quem só visualiza
create or replace function public.proj_edita(p_proj text) returns boolean
language sql stable security definer set search_path = public as $$
  select portal_tem('integracoes.projetos_editar') or exists (
    select 1 from proj_projetos p where p.id = p_proj and (
      lower(p.criado_por) = portal_meu_email() or p.coordenador in (select proj_eu()) or p.supervisor in (select proj_eu())
      or exists (select 1 from proj_participantes x where x.projeto_id = p.id and x.papel <> 'Visualização' and x.pessoa_id in (select proj_eu()))))
$$;

-- aviso para uma pessoa dos projetos (só se ela tem login ativo e não é quem fez a ação)
create or replace function public.proj_avisar(p_pessoa text, p_titulo text, p_texto text, p_proj text) returns void
language plpgsql security definer set search_path = public as $$
declare v_email text; v_eu text := portal_meu_email();
begin
  select lower(email) into v_email from proj_pessoas where id = p_pessoa;
  if v_email is null or v_email = v_eu then return; end if;
  if not exists (select 1 from portal_usuarios u where lower(u.email) = v_email and u.ativo is not false) then return; end if;
  -- não repete o mesmo aviso em 10 minutos
  if exists (select 1 from portal_notificacoes n where n.para = v_email and n.titulo = p_titulo and n.criada_em > now() - interval '10 minutes') then return; end if;
  insert into portal_notificacoes(para, de, titulo, texto, link)
  values (v_email, nullif(v_eu, ''), p_titulo, p_texto, 'https://cora.wainerpsicologia.com.br/minha/#projetos/' || p_proj);
end $$;
revoke execute on function public.proj_avisar(text, text, text, text) from anon, authenticated, public;

-- incluído na equipe → aviso
create or replace function public.proj_participante_trg() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_nome text;
begin
  if coalesce(current_setting('proj.deleg', true), '') = '1' then return new; end if; -- entrou por receber tarefa: o aviso é o da tarefa
  if exists (select 1 from proj_participantes x where x.projeto_id = new.projeto_id and x.pessoa_id = new.pessoa_id and x.papel <> new.papel) then return new; end if; -- só mudou/acrescentou papel
  select nome into v_nome from proj_projetos where id = new.projeto_id;
  perform proj_avisar(new.pessoa_id, 'Você foi incluída(o) no projeto ' || coalesce(v_nome, ''),
    case when new.papel = 'Visualização' then 'Você pode acompanhar o projeto e as tarefas.' else 'Papel: ' || new.papel || '. Você vê e edita o projeto e as tarefas.' end, new.projeto_id);
  return new;
end $$;
create or replace trigger proj_participante_aviso after insert on proj_participantes for each row execute function proj_participante_trg();

-- tarefa delegada → quem recebe entra no projeto (se ainda não está) e recebe aviso
create or replace function public.proj_atividade_resp_trg() returns trigger
language plpgsql security definer set search_path = public as $$
declare p proj_projetos;
begin
  if new.responsavel is null or (tg_op = 'UPDATE' and new.responsavel is not distinct from old.responsavel) then return new; end if;
  select * into p from proj_projetos where id = new.projeto_id; if p.id is null then return new; end if;
  if new.responsavel is distinct from p.coordenador and new.responsavel is distinct from p.supervisor
     and not exists (select 1 from proj_participantes x where x.projeto_id = p.id and x.pessoa_id = new.responsavel)
     and not exists (select 1 from proj_pessoas pp where pp.id = new.responsavel and lower(pp.email) = lower(p.criado_por)) then
    perform set_config('proj.deleg', '1', true);
    insert into proj_participantes(projeto_id, pessoa_id, papel) values (p.id, new.responsavel, 'Operação') on conflict do nothing;
    perform set_config('proj.deleg', '', true);
  end if;
  if not coalesce(new.concluida, false) then
    perform proj_avisar(new.responsavel, 'Nova tarefa para você: ' || left(new.nome, 120),
      'Projeto ' || p.nome || coalesce(' · prazo ' || to_char(new.prazo, 'DD/MM/YYYY'), '') || '. Está em Minhas tarefas.', p.id);
  end if;
  return new;
end $$;
create or replace trigger proj_atividade_resp after insert or update of responsavel on proj_atividades for each row execute function proj_atividade_resp_trg();
