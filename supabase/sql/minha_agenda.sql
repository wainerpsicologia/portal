-- Minha área › Minha agenda (21/12/2026)
-- A tela junta duas fontes:
--  1) minha_tarefas + minhas_tarefas_externas() → tudo que tem prazo (tarefas e entregas), igual a Minhas tarefas;
--  2) minha_agenda_marcados(p_ini, p_fim) → o que tem dia marcado e não é tarefa: reuniões (Google Agenda), compromissos
--     pessoais, gravações, aulas/eventos em que a pessoa é professor, responsável ou suporte, sessões da Clínica,
--     publicações do Marketing, retornos do Relacionamento e prazo final dos projetos que ela coordena.
-- Cada pessoa só recebe o que é dela (e-mail do login). Dados da Clínica: só as sessões do próprio profissional.
create or replace function public.minha_agenda_marcados(p_ini date, p_fim date)
returns table(tipo text, id text, titulo text, sub text, data date, hora text, hora_fim text, status text, feito boolean, link text)
language sql stable security definer set search_path = public as $$
  with u as (select lower(email) email, nome, lower(unaccent(regexp_replace(trim(coalesce(nome,'')), '\s+', ' ', 'g'))) n
             from portal_usuarios where ativo is not false),
  eu as (select portal_meu_email() email, portal_meus_logins() logins, u.n,
                split_part(u.n, ' ', 1) primeiro,
                (select count(*) from u x where split_part(x.n, ' ', 1) = split_part(u.n, ' ', 1)) = 1 primeiro_unico,
                -- "Leonardo Wainer" também casa com "Leonardo Mendes Wainer"
                case when u.n ~ '^[a-z]+( [a-z]+)+$' then '\m' || split_part(u.n, ' ', 1) || '(\s+[a-z]+)?\s+' || regexp_replace(u.n, '^.* ', '') || '\M' end padrao
         from u where u.email = portal_meu_email() and portal_ativo()),
  cal as (select dados d, cora_data(dados->>'DataEvento') dia from cora_abas where aba = 'CALENDARIO_GERAL')
  -- aulas e eventos do calendário educacional
  select 'evento', c.d->>'IDEvento', coalesce(nullif(c.d->>'TituloEvento',''), nullif(c.d->>'TipoEvento',''), 'Evento'),
         concat_ws(' · ', nullif(c.d->>'TipoEvento',''),
           coalesce((select coalesce(nullif(t."NomeExibicao",''), t."NomeTurma") from turmas t where t."IDTurma" = c.d->>'IDTurma' limit 1), nullif(c.d->>'IDTurma','')),
           case when exists (select 1 from unnest(string_to_array(lower(coalesce(c.d->>'Suporte','')), ',')) s where trim(s) = any(eu.logins)) then 'você no suporte' end),
         c.dia, nullif(left(c.d->>'HoraInicio', 5),''), nullif(left(c.d->>'HoraFim', 5),''), nullif(c.d->>'StatusEvento',''),
         coalesce(c.d->>'StatusEvento' ilike 'conclu%', false), 'cora/#evento/' || (c.d->>'IDEvento')
  from cal c, eu
  where c.dia between p_ini and p_fim and coalesce(c.d->>'StatusEvento','') not ilike 'cancel%'
    and (lower(unaccent(coalesce(c.d->>'Professor',''))) ~ eu.padrao
      or (eu.primeiro_unico and eu.primeiro <> '' and lower(unaccent(trim(coalesce(c.d->>'LoginResponsavel','')))) = eu.primeiro)
      or lower(trim(coalesce(c.d->>'LoginResponsavel',''))) = any(eu.logins)
      or exists (select 1 from unnest(string_to_array(lower(coalesce(c.d->>'Suporte','')), ',')) s where trim(s) = any(eu.logins)))
  union all
  -- gravações do estúdio
  select 'gravacao', g.id::text, 'Gravação · ' || coalesce(p.titulo, 'estúdio'), concat_ws(' · ', nullif(g.modalidade,''), nullif(g.local,'')),
         g.data, to_char(g.inicio, 'HH24:MI'), to_char(g.fim, 'HH24:MI'), g.status, g.status = 'Realizada', null
  from ped_gravacoes g left join ped_projetos p on p.id = g.projeto_id, eu
  where g.data between p_ini and p_fim and g.status in ('Agendada','Confirmada','Realizada')
    and lower(unaccent(concat_ws(' ; ', g.professor, g.operador, g.editor))) ~ eu.padrao
  union all
  -- sessões da Clínica de quem atende (só o primeiro nome do paciente)
  select 'clinica', s.id::text, 'Sessão · ' || coalesce(split_part(pc.nome, ' ', 1), 'paciente'), concat_ws(' · ', s.modalidade, s.status),
         s.data, to_char(s.inicio, 'HH24:MI'), to_char(s.fim, 'HH24:MI'), s.status, s.status = 'Realizado', 'clinica/#minha'
  from clin_sessoes s join clin_profissionais pf on pf.id = s.profissional_id left join clin_pacientes pc on pc.id = s.paciente_id, eu
  where eu.email in (lower(pf.email), lower(pf.email_login)) and s.data between p_ini and p_fim and s.status <> 'Desmarcado'
  union all
  -- compromissos anotados pela pessoa
  select 'pessoal', g.id::text, g.titulo, g.notas, g.data, to_char(g.hora_inicio, 'HH24:MI'), to_char(g.hora_fim, 'HH24:MI'), null, false, null
  from portal_agenda g, eu where g.email = eu.email and g.data between p_ini and p_fim
  union all
  -- Google Agenda (reuniões e convites)
  select 'google', x.id_evento, x.titulo, x.local, (x.inicio at time zone 'America/Sao_Paulo')::date,
         case when x.dia_inteiro then null else to_char(x.inicio at time zone 'America/Sao_Paulo', 'HH24:MI') end,
         case when x.dia_inteiro then null else to_char(x.fim at time zone 'America/Sao_Paulo', 'HH24:MI') end, null, false, x.link
  from agenda_externa x, eu where x.email = eu.email and (x.inicio at time zone 'America/Sao_Paulo')::date between p_ini and p_fim
  union all
  -- Marketing: dia em que o conteúdo publica/envia (a entrega do material já vem como tarefa)
  select 'publicacao', c.id::text, case c.tipo when 'rede' then 'Publica: ' else 'Envia: ' end || c.titulo, c.canal, c.data, nullif(c.hora,''), null,
         case c.status when 'enviado' then case c.tipo when 'rede' then 'Publicado' else 'Enviado' end when 'programado' then 'Programado' when 'aprovado' then 'Aprovado' when 'revisao' then 'Em revisão' when 'producao' then 'Em produção' else 'Planejado' end,
         c.status = 'enviado', 'marketing/calendario/#c/' || c.id
  from mkt_conteudo c, eu
  where lower(coalesce(c.responsavel,'')) = eu.email and c.data between p_ini and p_fim and c.status <> 'cancelado'
  union all
  -- Relacionamento: retorno combinado com o aluno (feito quando houve contato depois do combinado)
  select 'retorno', r.id::text, 'Retornar contato: ' || coalesce(a."NomeCompleto", 'aluno'), nullif(array_to_string(r.motivos_contato, ', '), ''), r.retorno, null, null, null,
         exists (select 1 from rel_contatos r2 where r2."IDAluno" = r."IDAluno" and r2.em > r.em), 'cora/#relacionamento'
  from rel_contatos r left join alunos a on a."IDAluno" = r."IDAluno", eu
  where lower(r.por) = eu.email and r.retorno between p_ini and p_fim
  union all
  -- prazo final dos projetos que a pessoa coordena
  select 'prazo_projeto', p.id::text, 'Prazo do projeto: ' || p.nome, p.area, p.prazo, null, null, p.status, coalesce(p.status ilike 'conclu%', false), 'minha/#projetos/' || p.id
  from proj_projetos p join proj_pessoas pp on pp.id = p.coordenador, eu
  where lower(pp.email) = eu.email and p.prazo between p_ini and p_fim and coalesce(p.status,'') not ilike 'cancel%'
$$;
revoke execute on function public.minha_agenda_marcados(date, date) from anon, public;
grant execute on function public.minha_agenda_marcados(date, date) to authenticated;

-- Correção: em tarefas_externas_de a entrega de um conteúdo já "programado" tinha voltado a contar como A fazer
do $do$ declare d text; begin
  d := pg_get_functiondef('public.tarefas_externas_de(text,text[])'::regprocedure);
  d := replace(d, 'c.status in (''aprovado'',''enviado'')', 'c.status in (''aprovado'',''programado'',''enviado'')');
  execute d;
end $do$;
