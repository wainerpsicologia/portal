-- E-mails automáticos · revisão de 21/12/2026
-- 1) Resumo da semana (diretoria): vendas do painel da Diretoria, Educacional sem o Wainer Play (que vem à parte),
--    parcelas em aberto sem as já baixadas na origem, comparação com a semana anterior, clínica só quando há sessões.
-- 2) Chamado atualizado: quem abriu o chamado recebe o novo status/resposta e o link direto para o chamado.
-- 3) Minhas tarefas do dia: cada pessoa recebe as tarefas que vencem hoje e as atrasadas (todas as origens da Minha área).
-- 4) Cabeçalho dos e-mails: "CORA WAINER" (antes "PORTAL WAINER PSICOLOGIA").

-- ---------- helpers ----------
create or replace function public.email_brl(v numeric) returns text language sql immutable as $$
  select 'R$ ' || replace(to_char(round(coalesce(v,0)), 'FM999,999,990'), ',', '.');
$$;

create or replace function public.email_ant(t text) returns text language sql immutable as $$
  select ' <span style="color:#6b7f7c;font-size:14px">(semana anterior: ' || coalesce(t,'0') || ')</span>';
$$;

create or replace function public.email_secao(t text) returns text language sql immutable as $$
  select '<div style="margin:18px 0 4px;font-weight:bold;color:#21776a;font-size:15px">' || t || '</div>';
$$;

-- Números de um período (usado pelo resumo da semana).
create or replace function public.email_resumo_num(p_ini date, p_fim date) returns jsonb
language sql stable security definer set search_path = public as $$
  with v as (select * from vendas_v x where x.dia between p_ini and p_fim and coalesce(x.valor,0) > 0 and coalesce(x.canal,'') <> 'Transferência'),
  m as (select x.*, coalesce(c."CategoriaCurso",'') cat from matriculas x left join cursos c on c."IDCurso" = x."IDCurso"),
  t as (select * from titulos_financeiros x where x."DataVencimento" between p_ini and p_fim and x."DataRecebimento" is null
          and coalesce(x."ValorRecebido",0) = 0 and coalesce(x."SituacaoOriginal",'') !~* 'cancel|estorn|renegoc|baixad|pago|recebid')
  select jsonb_build_object(
    'v_n', (select count(*) from v), 'v_val', (select coalesce(sum(valor),0) from v),
    'vc_n', (select count(*) from v where canal = 'Consultora'), 'vc_val', (select coalesce(sum(valor),0) from v where canal = 'Consultora'),
    'vs_n', (select count(*) from v where canal = 'Site'), 'vs_val', (select coalesce(sum(valor),0) from v where canal = 'Site'),
    'v_top', (select string_agg(email_esc(g) || ' ' || email_brl(s), ' · ' order by s desc) from
                (select coalesce(nullif(grupo,''),'Outros') g, sum(valor) s from v group by 1 order by 2 desc limit 4) z),
    'm_ent', (select count(*) from m where "DataEntrada" between p_ini and p_fim and "IDCurso" <> 'WPLAY' and coalesce("MatriculaAnterior",'') = ''),
    'm_pos', (select count(*) from m where "DataEntrada" between p_ini and p_fim and "IDCurso" <> 'WPLAY' and coalesce("MatriculaAnterior",'') = '' and cat ~* 'p[oó]s'),
    'm_form', (select count(*) from m where "DataEntrada" between p_ini and p_fim and "IDCurso" <> 'WPLAY' and coalesce("MatriculaAnterior",'') = '' and cat ~* 'forma'),
    'm_ext', (select count(*) from m where "DataEntrada" between p_ini and p_fim and "IDCurso" <> 'WPLAY' and coalesce("MatriculaAnterior",'') = '' and cat ~* 'extens'),
    'm_can', (select count(*) from m where "DataCancelamento" between p_ini and p_fim and "IDCurso" <> 'WPLAY'),
    'm_tra', (select count(*) from m where "DataTrancamento" between p_ini and p_fim and "IDCurso" <> 'WPLAY'),
    'wp_ent', (select count(*) from m where "DataEntrada" between p_ini and p_fim and "IDCurso" = 'WPLAY'),
    'wp_can', (select count(*) from m where "DataCancelamento" between p_ini and p_fim and "IDCurso" = 'WPLAY'),
    'wp_tra', (select count(*) from m where "DataTrancamento" between p_ini and p_fim and "IDCurso" = 'WPLAY'),
    'tit_n', (select count(*) from t), 'tit_val', (select coalesce(sum("ValorPrevisto"),0) from t),
    'clin', (select count(*) from clin_sessoes s where s.data between p_ini and p_fim and s.status = 'Realizado'),
    'ch_novos', (select count(*) from chamados c where (c.criado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim),
    'ch_conc', (select count(*) from chamados c where (c.concluido_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim),
    'ch_abertos', (select count(*) from chamados c where c.status not in ('Concluído','Cancelado'))
  );
$$;
revoke execute on function public.email_resumo_num(date, date) from anon, authenticated, public;

-- ---------- Chamados: registro das atualizações ----------
create table if not exists public.chamados_eventos (
  id bigserial primary key,
  chamado_id bigint not null references public.chamados(id) on delete cascade,
  status_antes text, status_novo text,
  resposta_mudou boolean not null default false,
  prazo_novo date,
  por text,
  em timestamptz not null default now()
);
create index if not exists chamados_eventos_em on public.chamados_eventos (em);
alter table public.chamados_eventos enable row level security;
revoke all on public.chamados_eventos from anon, authenticated;

create or replace function public.chamados_evento_trg() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status or coalesce(new.resposta,'') is distinct from coalesce(old.resposta,'') then
    insert into chamados_eventos(chamado_id, status_antes, status_novo, resposta_mudou, prazo_novo, por)
    values (new.id, old.status, new.status, coalesce(new.resposta,'') is distinct from coalesce(old.resposta,''), new.prazo, nullif(portal_meu_email(), ''));
  end if;
  return new;
end $$;
drop trigger if exists chamados_evento on public.chamados;
create trigger chamados_evento after update on public.chamados for each row execute function public.chamados_evento_trg();

-- ---------- Tarefas de qualquer pessoa (mesma lógica de "Minhas tarefas") ----------
create or replace function public.tarefas_externas_de(p_email text, p_logins text[])
 returns table(origem text, id text, titulo text, sub text, prazo date, hora text, status text, feita boolean, concluida_em timestamp with time zone, link text, ref text, prioridade text, inicio date, criada_em timestamp with time zone, projeto text, editavel boolean)
 language sql stable security definer set search_path = public as $function$
  with eu as (select lower(coalesce(p_email,'')) email, coalesce(p_logins, '{}') logins),
  equipe as (select lower(dados->>'IDEquipe') id_equipe, lower(dados->>'Email') email from cora_abas where aba = 'EQUIPE_EDUCACIONAL'),
  cal as (select dados->>'IDEvento' id_ev, dados from cora_abas where aba = 'CALENDARIO_GERAL')
  select 'evento', t.dados->>'IDTarefa', t.dados->>'Tarefa',
         concat_ws(' · ', coalesce(nullif(c.dados->>'TituloEvento',''), nullif(c.dados->>'TipoEvento','')),
                   case when cora_data(c.dados->>'DataEvento') is not null then to_char(cora_data(c.dados->>'DataEvento'), 'DD/MM') end,
                   coalesce((select coalesce(nullif(tu."NomeExibicao",''), tu."NomeTurma") from turmas tu where tu."IDTurma" = c.dados->>'IDTurma' limit 1), nullif(c.dados->>'IDTurma',''))),
         cora_data(t.dados->>'Prazo'), nullif(t.dados->>'HorarioLimite',''),
         case when t.dados->>'Status' ilike 'ok%' then 'Feita' else 'A fazer' end, (t.dados->>'Status' ilike 'ok%'),
         case when t.dados->>'DataConclusao' ~ '^\d{2}/\d{2}/\d{4}' then to_timestamp(left(t.dados->>'DataConclusao', 16), 'DD/MM/YYYY HH24:MI') at time zone 'America/Sao_Paulo'
              when t.dados->>'DataConclusao' ~ '^\d{4}-\d{2}-\d{2}' then (t.dados->>'DataConclusao')::timestamptz end,
         'cora/#calendario', t.dados->>'IDEvento', null, null,
         case when t.dados->>'DataDistribuicao' ~ '^\d{4}-\d{2}-\d{2}' then (t.dados->>'DataDistribuicao')::timestamptz end,
         null, false
  from cora_abas t left join cal c on c.id_ev = t.dados->>'IDEvento', eu
  where t.aba = 'EVENTO_TAREFAS' and eu.email <> ''
    and (lower(t.dados->>'IDEquipe') = any(eu.logins)
      or exists (select 1 from equipe q where q.id_equipe = lower(t.dados->>'IDEquipe') and q.email = eu.email))
  union all
  select 'projeto', a.id, a.nome, concat_ws(' · ', pr.nome, f.nome), a.prazo, null, coalesce(a.status, case when a.concluida then 'Feita' else 'A fazer' end),
         coalesce(a.concluida, false), a.concluida_em, 'minha/#projetos', a.projeto_id, a.prioridade, a.inicio, coalesce(a.inicio::timestamptz, pr.criado_em), pr.nome, true
  from proj_atividades a join proj_pessoas pp on pp.id = a.responsavel join proj_projetos pr on pr.id = a.projeto_id left join proj_fases f on f.id = a.fase_id, eu
  where lower(pp.email) = eu.email and eu.email <> ''
  union all
  select 'obra', e.id, e.servico, concat_ws(' · ', o.nome, e.local), e.prazo, null,
         case when e.status = 'Concluído' then 'Feita' else 'A fazer' end, e.status = 'Concluído',
         case when e.status = 'Concluído' then e.atualizado_em end, 'administrativo/#projetos/' || coalesce(e.obra_id, ''), e.obra_id,
         case e.prioridade when 'alta' then 'Alta' when 'baixa' then 'Baixa' else 'Média' end, null, e.criado_em, o.nome, true
  from adm_orcamentos e left join adm_obras o on o.id = e.obra_id, eu
  where lower(coalesce(e.responsavel,'')) = eu.email and eu.email <> '' and e.status <> 'Cancelado'
  union all
  select 'conteudo', c.id::text, 'Entrega: ' || c.titulo,
         concat_ws(' · ', case c.tipo when 'disparo' then 'Disparo' when 'email' then 'E-mail' else 'Post' end, c.canal,
                   case when c.tipo = 'rede' then 'publica ' else 'envia ' end || to_char(c.data, 'DD/MM')),
         c.data - 2, null,
         case when c.status in ('aprovado','enviado') then 'Feita' when c.status in ('producao','revisao') then 'Fazendo' else 'A fazer' end,
         c.status in ('aprovado','enviado'), case when c.status in ('aprovado','enviado') then c.atualizado_em end,
         'marketing/calendario/#c/' || c.id, c.id::text,
         case c.prioridade when 'alta' then 'Alta' when 'baixa' then 'Baixa' else 'Média' end, null, c.criado_em, 'Calendário de conteúdo', true
  from mkt_conteudo c, eu
  where lower(coalesce(c.responsavel,'')) = eu.email and eu.email <> '' and c.status <> 'cancelado'
$function$;
revoke execute on function public.tarefas_externas_de(text, text[]) from anon, authenticated, public;

-- "Minhas tarefas" continua igual, agora lendo a função acima com o login de quem está no portal.
create or replace function public.minhas_tarefas_externas()
 returns table(origem text, id text, titulo text, sub text, prazo date, hora text, status text, feita boolean, concluida_em timestamp with time zone, link text, ref text, prioridade text, inicio date, criada_em timestamp with time zone, projeto text, editavel boolean)
 language sql stable security definer set search_path = public as $$
  select * from tarefas_externas_de(portal_meu_email(), portal_meus_logins());
$$;

-- Tarefas abertas de uma pessoa até uma data (para o e-mail do dia).
create or replace function public.email_tarefas_pessoa(p_email text, p_ate date)
returns table(origem text, titulo text, sub text, prazo date, hora text, link text)
language sql stable security definer set search_path = public as $$
  with u as (select lower(p_email) email,
                    array_remove(array[split_part(lower(p_email),'@',1), (select lower(nullif(trim(x.login_cora),'')) from portal_usuarios x where lower(x.email) = lower(p_email) limit 1)], null) logins)
  select case e.origem when 'evento' then 'Calendário educacional' when 'projeto' then 'Projeto' when 'obra' then 'Obra/manutenção' when 'conteudo' then 'Conteúdo' else e.origem end,
         e.titulo, e.sub, e.prazo, nullif(trim(e.hora),''), e.link
    from u, tarefas_externas_de(u.email, u.logins) e
   where not coalesce(e.feita,false) and e.prazo is not null and e.prazo <= p_ate
  union all
  select case when t.chamado_id is not null then 'Chamado' else 'Tarefa' end, t.titulo, null, t.prazo, null,
         case when t.chamado_id is not null then 'chamados/#' || t.chamado_id else 'minha/#tarefas' end
    from minha_tarefas t, u
   where lower(t.dono) = u.email and t.status <> 'Feita' and t.prazo is not null and t.prazo <= p_ate;
$$;
revoke execute on function public.email_tarefas_pessoa(text, date) from anon, authenticated, public;

-- ---------- Gatilhos ----------
create or replace function public.email_gatilho(p_gat text, p jsonb, p_desde timestamptz, p_forcar boolean)
 returns table(para text, nome text, chave text, vars jsonb)
 language plpgsql stable security definer set search_path = public as $function$
declare
  hoje date := email_agora()::date;
  url text := 'https://cora.wainerpsicologia.com.br/';
  agenda boolean := p_forcar or email_na_hora(p);
  a jsonb; b jsonb;
begin
  if p_gat = 'mural_novo' then
    return query
      select d.email, d.nome, 'mural:' || x.id::text,
        jsonb_build_object('nome', split_part(d.nome,' ',1), 'titulo', x.titulo, 'texto', left(coalesce(x.texto,''), 500),
          'publico', case when x.publico = 'empresa' then 'a empresa toda' else 'o setor ' || initcap(x.setor) end,
          'autor', coalesce((select u.nome from portal_usuarios u where lower(u.email) = x.criado_por), x.criado_por),
          'ate', to_char(x.fim at time zone 'America/Sao_Paulo', 'DD/MM'),
          'acao', case when x.exige_confirmacao then 'Este aviso pede que você confirme a leitura no CORA Wainer.' else '' end,
          'link', url)
      from (select * from portal_mural m where not m.removido and m.inicio <= now() and m.fim > now()
              and (not coalesce((p->>'so_confirmacao')::boolean, true) or m.exige_confirmacao)
              and (p_forcar or m.criado_em >= coalesce(p_desde, now()))
            order by m.criado_em desc limit case when p_forcar then 1 else 50 end) x
      cross join lateral mural_destinatarios(x) d;

  elsif p_gat = 'mural_lembrete' then
    if not agenda then return; end if;
    return query
      select d.email, d.nome, 'lembrete:' || x.id::text,
        jsonb_build_object('nome', split_part(d.nome,' ',1), 'titulo', x.titulo,
          'dias', greatest(1, (hoje - (x.inicio at time zone 'America/Sao_Paulo')::date))::text,
          'ate', to_char(x.fim at time zone 'America/Sao_Paulo', 'DD/MM'), 'link', url)
      from portal_mural x cross join lateral mural_destinatarios(x) d
      where not x.removido and x.exige_confirmacao and x.fim > now()
        and (p_forcar or x.inicio <= now() - make_interval(days => coalesce((p->>'apos_dias')::int, 2)))
        and not exists (select 1 from portal_mural_respostas r where r.aviso_id = x.id and lower(r.email) = d.email and r.confirmado_em is not null);

  elsif p_gat in ('tarefas_dia', 'tarefas_atrasadas') then
    if not agenda then return; end if;
    -- já gerado hoje? não recalcula a cada 5 minutos
    if not p_forcar and exists (select 1 from portal_email_fila f where f.chave = 'tdia:' || hoje::text) then return; end if;
    return query
      with pes as (select lower(u.email) email, u.nome from portal_usuarios u
                    where u.ativo and (not p_forcar or lower(u.email) = portal_meu_email())),
      it as (select pes.email, pes.nome, t.* from pes cross join lateral email_tarefas_pessoa(pes.email, hoje) t),
      num as (select it.*, row_number() over (partition by it.email order by (it.prazo < hoje), it.prazo desc, it.hora nulls last) rn from it)
      select n.email, min(n.nome), 'tdia:' || hoje::text,
        jsonb_build_object('nome', split_part(min(n.nome),' ',1),
          'qtd', count(*)::text,
          'hoje', count(*) filter (where n.prazo = hoje)::text,
          'atrasadas', count(*) filter (where n.prazo < hoje)::text,
          'lista',
            coalesce(email_secao('📌 Para hoje') || email_ul(string_agg(email_li('<b>' || email_esc(n.titulo) || '</b>'
                 || coalesce(' · ' || email_esc(nullif(n.sub,'')), '') || coalesce(' · até ' || email_esc(n.hora), '')
                 || ' <span style="color:#6b7f7c;font-size:14px">(' || n.origem || ')</span>'), '' order by n.hora nulls last, n.titulo) filter (where n.prazo = hoje and n.rn <= 15)), '')
         || coalesce(email_secao('⏰ Atrasadas') || email_ul(string_agg(email_li('<b>' || email_esc(n.titulo) || '</b>'
                 || coalesce(' · ' || email_esc(nullif(n.sub,'')), '')
                 || ' · <span style="color:#b4432f">venceu ' || to_char(n.prazo,'DD/MM') || ' (' || (hoje - n.prazo) || ' dia' || case when hoje - n.prazo > 1 then 's' else '' end || ')</span>'
                 || ' <span style="color:#6b7f7c;font-size:14px">(' || n.origem || ')</span>'), '' order by n.prazo desc) filter (where n.prazo < hoje and n.rn <= 15)), '')
         || case when count(*) > 15 then '<div style="color:#6b7f7c;font-size:14px">… e mais ' || (count(*) - 15) || ' no CORA Wainer.</div>' else '' end,
          'link', url || 'minha/#tarefas')
      from num n group by n.email;

  elsif p_gat = 'chamado_atualizado' then
    return query
      with ult as (
        select distinct on (e.chamado_id) e.* from chamados_eventos e
         where e.em > now() - interval '3 days'
           and (p_forcar or (e.em >= coalesce(p_desde, now()) and e.em < now() - interval '2 minutes'))
         order by e.chamado_id, e.id desc),
      sel as (select * from ult order by ult.id desc limit case when p_forcar then 1 else 200 end)
      select lower(c.solicitante), u.nome, 'chev:' || s.id::text,
        jsonb_build_object('nome', split_part(coalesce(u.nome, c.solicitante),' ',1), 'id', c.id::text, 'titulo', c.titulo,
          'status', c.status,
          'emoji', case c.status when 'Concluído' then '✅' when 'Em análise' then '🔎' when 'Em andamento' then '🛠️' when 'Aguardando' then '⏳' when 'Cancelado' then '✖️' else '📝' end,
          'quem', coalesce((select v.nome from portal_usuarios v where lower(v.email) = lower(s.por)), 'a equipe de ' || case when c.area = 'dp' then 'Departamento Pessoal' else 'Sistemas' end),
          'lista',
              email_ul(
                 email_li('Status: <b>' || email_esc(c.status) || '</b>' || case when s.status_antes is distinct from s.status_novo and s.status_antes is not null then ' <span style="color:#6b7f7c">(antes: ' || email_esc(s.status_antes) || ')</span>' else '' end)
              || case when c.prazo >= hoje and c.status not in ('Concluído','Cancelado') then email_li('Previsão de conclusão: <b>' || to_char(c.prazo,'DD/MM') || '</b>') else '' end)
           || case when coalesce(c.resposta,'') <> '' then
                '<div style="background:#eef6ea;border-left:4px solid #21776a;border-radius:8px;padding:12px 14px;margin:6px 0 12px"><div style="font-size:13px;color:#21776a;font-weight:bold;margin-bottom:4px">Resposta</div>'
                || replace(email_esc(left(c.resposta, 700)), E'\n', '<br>') || case when length(c.resposta) > 700 then '…' else '' end || '</div>' else '' end,
          'link', url || 'chamados/' || case when c.area = 'dp' then '?area=dp' else '' end || '#' || c.id)
      from sel s join chamados c on c.id = s.chamado_id
      left join portal_usuarios u on lower(u.email) = lower(c.solicitante)
      where coalesce(u.ativo, true) and c.solicitante like '%@%'
        and lower(c.solicitante) <> coalesce(lower(s.por), '');

  elsif p_gat = 'clinica_agenda_dia' then
    if not agenda then return; end if;
    return query
      select lower(coalesce(nullif(pf.email_login,''), pf.email)), pf.nome, 'dia:' || hoje::text,
        jsonb_build_object('nome', split_part(pf.nome,' ',1), 'qtd', count(*)::text,
          'lista', email_ul(string_agg(email_li('<b>' || to_char(s.inicio,'HH24:MI') || '</b> · '
              || email_esc(split_part(coalesce(pa.nome,'Paciente'),' ',1) || coalesce(' ' || left(nullif(split_part(pa.nome,' ',2),''),1) || '.', ''))
              || ' · ' || email_esc(coalesce(s.modalidade,'')) || ' · ' || email_esc(s.status)), '' order by s.inicio)),
          'link', url || 'clinica/#minha')
      from clin_sessoes s join clin_profissionais pf on pf.id = s.profissional_id and coalesce(pf.status,'Ativo') ~* 'ativ'
      left join clin_pacientes pa on pa.id = s.paciente_id
      where s.data = hoje and s.status in ('Agendado','Confirmado') and coalesce(nullif(pf.email_login,''), pf.email) is not null
      group by pf.email_login, pf.email, pf.nome;

  elsif p_gat = 'erros_automacoes' then
    if not agenda then return; end if;
    return query
      with e as (select * from erros_automacoes x where x."DataHora" >= now() - interval '24 hours' and x."Severidade" in ('ERRO','PENDENCIA')),
      g as (select coalesce(e."Fluxo",'(sem fluxo)') fl, e."Status" stt, e."Severidade" sev, count(*) n from e group by 1,2,3)
      select null::text, null::text, 'dia:' || hoje::text,
        jsonb_build_object('erros', (select count(*) from e where "Severidade" = 'ERRO')::text,
          'pendencias', (select count(*) from e where "Severidade" = 'PENDENCIA')::text,
          'lista', email_ul((select string_agg(email_li('<b>' || g.n || '×</b> ' || email_esc(replace(g.stt,'_',' ')) || ' · ' || email_esc(g.fl)
              || case when g.sev = 'ERRO' then ' <span style="color:#b4432f">(erro)</span>' else '' end), '' order by g.sev, g.n desc)
              from (select * from g order by sev, n desc limit 20) g)),
          'link', url || 'integracoes/')
      where p_forcar or coalesce((p->>'enviar_vazio')::boolean, false) or exists (select 1 from e);

  elsif p_gat = 'chat_nao_lidas' then
    if not agenda then return; end if;
    return query
      with pend as (
        select lower(m.email) em, msg.de, count(*) n
        from chat_membros m join chat_mensagens msg on msg.conversa_id = m.conversa_id
        where msg.de <> m.email and not coalesce(msg.apagada,false)
          and msg.criada_em > coalesce(m.lida_em, m.entrou_em, '-infinity')
          and msg.criada_em < now() - make_interval(hours => coalesce((p->>'horas')::int, 4))
          and msg.criada_em > now() - interval '7 days'
        group by 1, 2)
      select pend.em, u.nome, 'dia:' || hoje::text,
        jsonb_build_object('nome', split_part(coalesce(u.nome, pend.em),' ',1), 'qtd', sum(pend.n)::text,
          'lista', email_ul(string_agg(email_li('<b>' || pend.n || '</b> de ' || email_esc(coalesce((select v.nome from portal_usuarios v where lower(v.email) = lower(pend.de)), pend.de))), '' order by pend.n desc)),
          'link', url)
      from pend join portal_usuarios u on lower(u.email) = pend.em and u.ativo
      group by pend.em, u.nome;

  elsif p_gat = 'resumo_semanal' then
    if not agenda then return; end if;
    if not p_forcar and exists (select 1 from portal_email_fila f where f.chave = 'semana:' || to_char(hoje, 'IYYY-IW')) then return; end if;
    a := email_resumo_num(hoje - 7, hoje - 1);
    b := email_resumo_num(hoje - 14, hoje - 8);
    return query
      select null::text, null::text, 'semana:' || to_char(hoje, 'IYYY-IW'),
        jsonb_build_object(
          'periodo', to_char(hoje - 7, 'DD/MM') || ' a ' || to_char(hoje - 1, 'DD/MM'),
          'lista',
             email_secao('💰 Vendas')
          || email_ul(
                email_li('<b>' || (a->>'v_n') || '</b> vendas · <b>' || email_brl((a->>'v_val')::numeric) || '</b>' || email_ant((b->>'v_n') || ' · ' || email_brl((b->>'v_val')::numeric)))
             || email_li('Consultoras: <b>' || (a->>'vc_n') || '</b> · ' || email_brl((a->>'vc_val')::numeric) || ' &nbsp;|&nbsp; Site: <b>' || (a->>'vs_n') || '</b> · ' || email_brl((a->>'vs_val')::numeric))
             || coalesce(email_li('Mais vendidos: ' || (a->>'v_top')), ''))
          || email_secao('🎓 Educacional <span style="font-weight:normal;color:#6b7f7c;font-size:13px">(sem o Wainer Play)</span>')
          || email_ul(
                email_li('<b>' || (a->>'m_ent') || '</b> matrículas novas · Pós ' || (a->>'m_pos') || ' · Formação ' || (a->>'m_form') || ' · Extensão ' || (a->>'m_ext') || email_ant(b->>'m_ent'))
             || email_li('<b>' || (a->>'m_can') || '</b> cancelamentos e <b>' || (a->>'m_tra') || '</b> trancamentos' || email_ant((b->>'m_can') || ' e ' || (b->>'m_tra'))))
          || email_secao('▶️ Wainer Play')
          || email_ul(email_li('<b>' || (a->>'wp_ent') || '</b> entradas · <b>' || (a->>'wp_can') || '</b> cancelamentos · <b>' || (a->>'wp_tra') || '</b> trancamentos'
                || email_ant((b->>'wp_ent') || ' · ' || (b->>'wp_can') || ' · ' || (b->>'wp_tra'))))
          || email_secao('🧾 Financeiro')
          || email_ul(email_li('<b>' || (a->>'tit_n') || '</b> parcelas venceram na semana e seguem em aberto · <b>' || email_brl((a->>'tit_val')::numeric) || '</b>' || email_ant((b->>'tit_n') || ' · ' || email_brl((b->>'tit_val')::numeric))))
          || case when (a->>'clin')::int > 0 or (b->>'clin')::int > 0 then
                email_secao('🌿 Clínica') || email_ul(email_li('<b>' || (a->>'clin') || '</b> sessões realizadas' || email_ant(b->>'clin'))) else '' end
          || email_secao('🛠️ Projetos e chamados')
          || email_ul(
                email_li('<b>' || (select count(*) from proj_atividades t left join proj_projetos pr on pr.id = t.projeto_id where not coalesce(t.concluida,false) and t.prazo < hoje and coalesce(pr.status,'') !~* 'conclu|cancel|arquiv')
                   || '</b> atividades de projetos atrasadas (' || (select count(*) from proj_atividades t left join proj_projetos pr on pr.id = t.projeto_id where not coalesce(t.concluida,false) and t.prazo < hoje and t.responsavel is null and coalesce(pr.status,'') !~* 'conclu|cancel|arquiv') || ' sem responsável)')
             || email_li('Chamados: <b>' || (a->>'ch_novos') || '</b> abertos e <b>' || (a->>'ch_conc') || '</b> concluídos na semana · ' || (a->>'ch_abertos') || ' em andamento hoje')),
          'link', url || 'diretoria/');

  elsif p_gat = 'novo_acesso' then
    return query
      select lower(u.email), u.nome, 'boasvindas',
        jsonb_build_object('nome', split_part(coalesce(u.nome, u.email),' ',1), 'email', lower(u.email), 'link', url)
      from portal_usuarios u
      where u.ativo and (case when p_forcar then lower(u.email) = portal_meu_email() else false end);
  end if;
end $function$;

-- ---------- Cabeçalho com o nome novo ----------
create or replace function public.email_render(r portal_email_regras, v jsonb, out assunto text, out html text)
 returns record language plpgsql stable as $function$
declare k text; val text; corpo text; link text := v->>'link';
begin
  assunto := r.assunto;
  corpo := regexp_replace(email_esc(r.corpo), '\*\*(.+?)\*\*', '<b>\1</b>', 'g');
  for k, val in select * from jsonb_each_text(coalesce(v,'{}'::jsonb)) loop
    assunto := replace(assunto, '{{' || k || '}}', coalesce(val,''));
    corpo := replace(corpo, '{{' || k || '}}', case
      when k = 'lista' then coalesce(val,'')
      when k = 'senha' then '<span data-senha="1" style="font-family:Consolas,Menlo,monospace;font-size:17px;background:#e6f3da;color:#073f3e;padding:3px 10px;border-radius:6px;letter-spacing:1px"><b>' || email_esc(coalesce(val,'')) || '</b></span>'
      else replace(email_esc(val), E'\n', '<br>') end);
  end loop;
  assunto := regexp_replace(assunto, '\{\{[a-z_]+\}\}', '', 'g');
  corpo := regexp_replace(corpo, '\{\{[a-z_]+\}\}', '', 'g');
  corpo := '<p style="margin:0 0 16px">' || replace(replace(replace(regexp_replace(corpo, E'\n\\s*\n', '</p><p style="margin:0 0 16px">', 'g'), E'\n', '<br>'), '<br><ul', '<ul'), '</ul><br>', '</ul>') || '</p>';
  corpo := replace(replace(corpo, '<p style="margin:0 0 16px"><ul', '<ul'), '</ul></p>', '</ul>');
  corpo := replace(replace(corpo, '<br><div', '<div'), '</div><br>', '</div>');
  html := '<div style="background:#f3efe6;padding:28px 12px;font-family:Arial,Helvetica,sans-serif">'
    || '<div style="max-width:580px;margin:0 auto;background:#fffdf8;border-radius:16px;overflow:hidden;border:1px solid #e6e0d4">'
    || '<div style="background:#0b4a45;background:linear-gradient(135deg,#073f3e,#21776a);padding:22px 28px">'
    || '<img src="https://cora.wainerpsicologia.com.br/email/logo-wainer.png" width="230" height="49" alt="Grupo Wainer Psicologia" style="display:block;border:0;outline:none;width:230px;height:49px">'
    || '<div style="color:#b8e68f;font-size:12px;font-weight:bold;letter-spacing:2px;margin-top:12px">CORA WAINER</div></div>'
    || '<div style="padding:28px;color:#073f3e;font-size:16px;line-height:1.6">' || corpo
    || case when coalesce(link,'') <> '' and coalesce(r.botao,'') <> '' then '<p style="margin:24px 0 6px"><a href="' || email_esc(link) || '" style="display:inline-block;background:#21776a;color:#ffffff;padding:13px 24px;border-radius:12px;text-decoration:none;font-weight:bold;font-size:16px">' || email_esc(r.botao) || '</a></p>' else '' end
    || '<p style="margin:26px 0 0;color:#21776a"><b>Com carinho,<br>equipe Wainer 💚</b></p>'
    || '</div><div style="padding:16px 28px;border-top:1px solid #eee4d4;color:#6b7f7c;font-size:12px;line-height:1.5">E-mail automático do <b>CORA Wainer</b> (' || email_esc(r.nome) || '). Não precisa responder: dúvidas e sugestões pelo chat do CORA Wainer.<br><a href="https://cora.wainerpsicologia.com.br/" style="color:#21776a">cora.wainerpsicologia.com.br</a></div></div></div>';
end $function$;

-- ---------- Regras ----------
update portal_email_regras set
  descricao = 'Toda segunda-feira de manhã, os números da semana anterior comparados com a semana de antes: vendas (painel da Diretoria), Educacional sem o Wainer Play, Wainer Play à parte, parcelas em aberto, clínica (quando houver sessões), projetos e chamados.',
  corpo = E'Bom dia, {{nome}}! ☕\n\nAqui estão os principais números da semana de **{{periodo}}**, comparados com a semana anterior:\n{{lista}}\nOs painéis completos estão na área da **Diretoria**, no CORA Wainer. Boa semana!',
  atualizado_por = 'Julia (revisão no chat)', atualizado_em = now()
where id = 'resumo_semanal';

update portal_email_regras set
  nome = 'Minhas tarefas do dia',
  descricao = 'Todo dia útil de manhã, cada pessoa recebe as tarefas que vencem hoje e as atrasadas: tarefas da Minha área, chamados, projetos, calendário educacional, obras e conteúdo. Só vai para quem tem alguma.',
  gatilho = 'tarefas_dia', params = '{"hora":"07:45","semana":[1,2,3,4,5]}',
  assunto = '{{nome}}, seu dia no CORA Wainer: {{hoje}} para hoje, {{atrasadas}} atrasada(s)',
  corpo = E'Bom dia, {{nome}}! ☀️\n\nEstas são as suas tarefas de hoje no CORA Wainer:\n{{lista}}\nJá fez alguma? Marque como **feita** na Minha área para ela sair da lista. Se o prazo mudou, é só ajustar a data. Bom trabalho!',
  botao = 'Abrir Minhas tarefas', atualizado_por = 'Julia (pedido no chat)', atualizado_em = now()
where id = 'tarefas_atrasadas';

insert into portal_email_regras(id, nome, descricao, gatilho, ativo, params, dest, assunto, corpo, botao, desde, criado_por)
values ('chamado_atualizado', 'Chamado atualizado',
  'Quando um chamado muda de status ou recebe resposta, quem abriu o chamado recebe o que mudou e o link direto para ver a resposta. Mudanças seguidas no mesmo chamado viram um e-mail só.',
  'chamado_atualizado', false, '{}', '{}',
  '{{emoji}} Seu chamado #{{id}} foi atualizado: {{status}}',
  E'Olá, {{nome}}!\n\n**{{quem}}** atualizou o seu chamado **#{{id}} · {{titulo}}**:\n{{lista}}\nPara ver a resposta completa, conversar sobre o chamado ou acompanhar os próximos passos, abra o chamado no CORA Wainer.',
  'Ver meu chamado', now(), 'sistema')
on conflict (id) do nothing;
