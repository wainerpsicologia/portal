-- Minha área › Minhas tarefas: tarefas que nascem em outros sistemas e aparecem para a pessoa (só leitura aqui).
--  1) tarefas dos eventos do Calendário educacional (aba EVENTO_TAREFAS do CORA, IDEquipe = login da pessoa)
--  2) atividades de projetos (proj_atividades, responsável = proj_pessoas.email)
-- A pessoa é reconhecida pelo e-mail do login; para o CORA casa o IDEquipe com o login (parte antes do @),
-- com o e-mail da EQUIPE_EDUCACIONAL ou, se o primeiro nome for único entre os usuários, pelo primeiro nome
-- (ex.: thayna.alves no CORA = thayna.oliveira no CORA Wainer).
create or replace function public.cora_data(t text) returns date
language sql immutable set search_path = public as $$
  select case when t ~ '^\d{4}-\d{2}-\d{2}' then to_date(left(t, 10), 'YYYY-MM-DD')
              when t ~ '^\d{1,2}/\d{1,2}/\d{4}' then to_date(substring(t from '^\d{1,2}/\d{1,2}/\d{4}'), 'DD/MM/YYYY') end
$$;

create or replace function public.minhas_tarefas_externas()
returns table(origem text, id text, titulo text, sub text, prazo date, hora text, status text, feita boolean, concluida_em text, link text, ref text)
language sql stable security definer set search_path = public as $$
  with eu as (
    select lower(coalesce(auth.jwt()->>'email','')) email, split_part(lower(coalesce(auth.jwt()->>'email','')), '@', 1) login),
  eu2 as (select *, (select count(*) from portal_usuarios u where split_part(split_part(lower(u.email),'@',1),'.',1) = split_part(login,'.',1)) = 1 primeiro_unico from eu),
  equipe as (select lower(dados->>'IDEquipe') id_equipe, lower(dados->>'Email') email from cora_abas where aba = 'EQUIPE_EDUCACIONAL'),
  cal as (select dados->>'IDEvento' id_ev, dados from cora_abas where aba = 'CALENDARIO_GERAL')
  select 'evento', t.dados->>'IDTarefa', t.dados->>'Tarefa',
         concat_ws(' · ', coalesce(nullif(c.dados->>'TituloEvento',''), nullif(c.dados->>'TipoEvento','')),
                   case when cora_data(c.dados->>'DataEvento') is not null then to_char(cora_data(c.dados->>'DataEvento'), 'DD/MM') end,
                   coalesce((select coalesce(nullif(tu."NomeExibicao",''), tu."NomeTurma") from turmas tu where tu."IDTurma" = c.dados->>'IDTurma' limit 1), nullif(c.dados->>'IDTurma',''))),
         cora_data(t.dados->>'Prazo'), nullif(t.dados->>'HorarioLimite',''), coalesce(nullif(t.dados->>'Status',''), 'Pendente'),
         (t.dados->>'Status' ilike 'ok%'), nullif(t.dados->>'DataConclusao',''), 'cora/#calendario', t.dados->>'IDEvento'
  from cora_abas t left join cal c on c.id_ev = t.dados->>'IDEvento', eu2
  where t.aba = 'EVENTO_TAREFAS' and eu2.email <> ''
    and (lower(t.dados->>'IDEquipe') = eu2.login
      or exists (select 1 from equipe q where q.id_equipe = lower(t.dados->>'IDEquipe') and q.email = eu2.email)
      or (eu2.primeiro_unico and split_part(lower(t.dados->>'IDEquipe'),'.',1) = split_part(eu2.login,'.',1)))
  union all
  select 'projeto', a.id::text, a.nome, pr.nome, a.prazo, null, case when a.concluida then 'Concluída' else 'A fazer' end,
         coalesce(a.concluida, false), to_char(a.concluida_em, 'DD/MM/YYYY'), 'integracoes/#projetos', a.projeto_id::text
  from proj_atividades a join proj_pessoas pp on pp.id = a.responsavel join proj_projetos pr on pr.id = a.projeto_id, eu2
  where lower(pp.email) = eu2.email and eu2.email <> ''
$$;
revoke execute on function public.minhas_tarefas_externas() from anon, public;
grant execute on function public.minhas_tarefas_externas() to authenticated;

-- Correção (18/12/2026): o Prazo das tarefas dos eventos vem em AAAA-MM-DD (a maioria) ou DD/MM/AAAA;
-- portal_minha_agenda (Início › Minha agenda) só lia DD/MM/AAAA. Passa a usar cora_data().
do $do$ declare d text; begin
  d := pg_get_functiondef('public.portal_minha_agenda(date,date)'::regprocedure);
  d := replace(d, $x$where t.p ~ '^\d{2}/\d{2}/\d{4}$' and to_date(t.p, 'DD/MM/YYYY') between$x$, 'where cora_data(t.p) between');
  d := replace(d, $x$to_date(t.p, 'DD/MM/YYYY')$x$, 'cora_data(t.p)');
  execute d;
end $do$;
