-- E-mails automáticos para o time (Configurações gerais › E-mails automáticos).
-- portal_email_regras: cada e-mail configurável (gatilho, parâmetros, destinatários, assunto e texto com {{variáveis}}).
-- portal_email_fila: cada e-mail gerado (um por pessoa e por ocorrência; a chave impede repetir).
-- email_gerar() roda a cada 15 min pelo n8n (fluxo "PORTAL · E-mails automáticos do time"), que envia a fila pelo Gmail.
-- Gatilhos: mural_novo, mural_lembrete, tarefas_atrasadas, clinica_agenda_dia, erros_automacoes, chat_nao_lidas, resumo_semanal, novo_acesso.

create table if not exists public.portal_email_regras(
  id text primary key,
  nome text not null,
  descricao text,
  gatilho text not null,
  ativo boolean not null default false,
  params jsonb not null default '{}'::jsonb,
  dest jsonb not null default '{}'::jsonb,
  assunto text not null,
  corpo text not null,
  botao text,
  desde timestamptz,
  criado_por text, criado_em timestamptz not null default now(),
  atualizado_por text, atualizado_em timestamptz not null default now()
);
create table if not exists public.portal_email_fila(
  id bigserial primary key,
  regra_id text references public.portal_email_regras(id) on delete set null,
  para text not null, nome text,
  assunto text not null, html text not null,
  chave text not null,
  status text not null default 'pendente',
  erro text, tentativas int not null default 0, msg_id text,
  criado_em timestamptz not null default now(), enviado_em timestamptz,
  unique(regra_id, para, chave)
);
create index if not exists portal_email_fila_pend on public.portal_email_fila(status, criado_em);
alter table public.portal_email_regras enable row level security;
alter table public.portal_email_fila enable row level security;
drop policy if exists email_regras_ver on public.portal_email_regras;
create policy email_regras_ver on public.portal_email_regras for select to authenticated using (portal_tem('config'));
drop policy if exists email_fila_ver on public.portal_email_fila;
create policy email_fila_ver on public.portal_email_fila for select to authenticated using (portal_tem('config'));

-- ---------- utilitários ----------
create or replace function public.email_esc(t text) returns text language sql immutable as $$
  select replace(replace(replace(replace(coalesce(t,''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;');
$$;
create or replace function public.email_agora() returns timestamp language sql stable as $$ select (now() at time zone 'America/Sao_Paulo'); $$;
-- agendados: já passou da hora do dia e hoje é um dos dias escolhidos (1 = segunda … 7 = domingo)
create or replace function public.email_na_hora(p jsonb) returns boolean language sql stable as $$
  select email_agora()::time >= coalesce(nullif(p->>'hora',''), '08:00')::time
     and extract(isodow from email_agora())::int = any(coalesce((select array_agg(x::int) from jsonb_array_elements_text(case when jsonb_typeof(p->'semana') = 'array' then p->'semana' else '[]' end) x), array[1,2,3,4,5]));
$$;
create or replace function public.email_li(t text) returns text language sql immutable as $$
  select '<li style="margin:0 0 6px">' || t || '</li>';
$$;
create or replace function public.email_ul(itens text) returns text language sql immutable as $$
  select '<ul style="padding-left:18px;margin:12px 0 16px">' || coalesce(itens,'') || '</ul>';
$$;

-- ---------- gatilhos: devolvem (para, nome, chave, vars). para nulo = vai para a lista de destinatários da regra ----------
create or replace function public.email_gatilho(p_gat text, p jsonb, p_desde timestamptz, p_forcar boolean)
returns table(para text, nome text, chave text, vars jsonb)
language plpgsql stable security definer set search_path = public as $$
declare
  hoje date := email_agora()::date;
  url text := 'https://portal.wainerpsicologia.com.br/';
  agenda boolean := p_forcar or email_na_hora(p);
begin
  if p_gat = 'mural_novo' then
    return query
      select d.email, d.nome, 'mural:' || a.id::text,
        jsonb_build_object('nome', split_part(d.nome,' ',1), 'titulo', a.titulo, 'texto', left(coalesce(a.texto,''), 500),
          'publico', case when a.publico = 'empresa' then 'a empresa toda' else 'o setor ' || initcap(a.setor) end,
          'autor', coalesce((select u.nome from portal_usuarios u where lower(u.email) = a.criado_por), a.criado_por),
          'ate', to_char(a.fim at time zone 'America/Sao_Paulo', 'DD/MM'),
          'acao', case when a.exige_confirmacao then 'Este aviso pede que você confirme a leitura no CORA Wainer.' else '' end,
          'link', url)
      from (select * from portal_mural m where not m.removido and m.inicio <= now() and m.fim > now()
              and (not coalesce((p->>'so_confirmacao')::boolean, true) or m.exige_confirmacao)
              and (p_forcar or m.criado_em >= coalesce(p_desde, now()))
            order by m.criado_em desc limit case when p_forcar then 1 else 50 end) a
      cross join lateral mural_destinatarios(a) d;

  elsif p_gat = 'mural_lembrete' then
    if not agenda then return; end if;
    return query
      select d.email, d.nome, 'lembrete:' || a.id::text,
        jsonb_build_object('nome', split_part(d.nome,' ',1), 'titulo', a.titulo,
          'dias', greatest(1, (hoje - (a.inicio at time zone 'America/Sao_Paulo')::date))::text,
          'ate', to_char(a.fim at time zone 'America/Sao_Paulo', 'DD/MM'), 'link', url)
      from portal_mural a cross join lateral mural_destinatarios(a) d
      where not a.removido and a.exige_confirmacao and a.fim > now()
        and (p_forcar or a.inicio <= now() - make_interval(days => coalesce((p->>'apos_dias')::int, 2)))
        and not exists (select 1 from portal_mural_respostas r where r.aviso_id = a.id and lower(r.email) = d.email and r.confirmado_em is not null);

  elsif p_gat = 'tarefas_atrasadas' then
    if not agenda then return; end if;
    return query
      select lower(pe.email), pe.nome, 'dia:' || hoje::text,
        jsonb_build_object('nome', split_part(pe.nome,' ',1), 'qtd', count(*)::text,
          'atrasadas', count(*) filter (where t.prazo < hoje)::text,
          'lista', email_ul(string_agg(email_li('<b>' || email_esc(t.nome) || '</b> · ' || email_esc(coalesce(pr.nome,'')) || ' · '
              || case when t.prazo < hoje then '<span style="color:#b4432f">atrasada ' || (hoje - t.prazo) || ' dia(s)</span>'
                      when t.prazo = hoje then '<span style="color:#9a5b12">vence hoje</span>'
                      else 'vence ' || to_char(t.prazo,'DD/MM') end), '' order by t.prazo)),
          'link', url || 'integracoes/#projetos')
      from proj_atividades t join proj_pessoas pe on pe.id = t.responsavel and pe.email is not null and coalesce(pe.ativo, true)
      left join proj_projetos pr on pr.id = t.projeto_id
      where not coalesce(t.concluida,false) and t.prazo is not null and t.prazo <= hoje + coalesce((p->>'antecedencia')::int, 0)
        and coalesce(pr.status,'') !~* 'conclu|cancel|arquiv'
      group by pe.email, pe.nome;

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
    return query
      select null::text, null::text, 'semana:' || to_char(hoje, 'IYYY-IW'),
        jsonb_build_object(
          'periodo', to_char(hoje - 7, 'DD/MM') || ' a ' || to_char(hoje - 1, 'DD/MM'),
          'lista', email_ul(
              email_li('<b>' || (select count(*) from matriculas m where m."DataEntrada" between hoje - 7 and hoje - 1) || '</b> matrículas novas')
           || email_li('<b>' || (select count(*) from matriculas m where m."DataCancelamento" between hoje - 7 and hoje - 1) || '</b> cancelamentos')
           || email_li('<b>' || (select count(*) from matriculas m where m."DataTrancamento" between hoje - 7 and hoje - 1) || '</b> trancamentos')
           || email_li('<b>' || (select count(*) from titulos_financeiros t where t."DataVencimento" between hoje - 7 and hoje - 1 and t."DataRecebimento" is null and coalesce(t."ValorRecebido",0) = 0 and coalesce(t."SituacaoOriginal",'') !~* 'cancel|estorn|renegoc') || '</b> parcelas que venceram na semana sem baixa no CORA ('
                || 'R$ ' || translate(to_char(coalesce((select sum(t."ValorPrevisto") from titulos_financeiros t where t."DataVencimento" between hoje - 7 and hoje - 1 and t."DataRecebimento" is null and coalesce(t."ValorRecebido",0) = 0 and coalesce(t."SituacaoOriginal",'') !~* 'cancel|estorn|renegoc'),0), 'FM999,999,990.00'), ',.', '.,') || ')')
           || email_li('<b>' || (select count(*) from clin_sessoes s where s.data between hoje - 7 and hoje - 1 and s.status = 'Realizado') || '</b> sessões realizadas na clínica')
           || email_li('<b>' || (select count(*) from proj_atividades t where not coalesce(t.concluida,false) and t.prazo < hoje) || '</b> atividades de projetos atrasadas')),
          'link', url || 'diretoria/');

  elsif p_gat = 'novo_acesso' then
    return query
      select lower(u.email), u.nome, 'boasvindas',
        jsonb_build_object('nome', split_part(coalesce(u.nome, u.email),' ',1), 'email', lower(u.email), 'link', url)
      from portal_usuarios u
      where u.ativo and (case when p_forcar then lower(u.email) = portal_meu_email() else u.criado_em >= coalesce(p_desde, now()) end);
  end if;
end $$;

-- ---------- montagem do e-mail ----------
create or replace function public.email_render(r portal_email_regras, v jsonb, out assunto text, out html text)
language plpgsql stable as $$
declare k text; val text; corpo text; link text := v->>'link';
begin
  assunto := r.assunto; corpo := email_esc(r.corpo);
  for k, val in select * from jsonb_each_text(coalesce(v,'{}'::jsonb)) loop
    assunto := replace(assunto, '{{' || k || '}}', coalesce(val,''));
    corpo := replace(corpo, '{{' || k || '}}', case when k = 'lista' then coalesce(val,'') else replace(email_esc(val), E'\n', '<br>') end);
  end loop;
  assunto := regexp_replace(assunto, '\{\{[a-z_]+\}\}', '', 'g');
  corpo := regexp_replace(corpo, '\{\{[a-z_]+\}\}', '', 'g');
  -- parágrafos: linha em branco separa parágrafos; quebra simples vira <br>
  corpo := '<p style="margin:0 0 14px">' || replace(replace(replace(regexp_replace(corpo, E'\n\\s*\n', '</p><p style="margin:0 0 14px">', 'g'), E'\n', '<br>'), '<br><ul', '<ul'), '</ul><br>', '</ul>') || '</p>';
  corpo := replace(replace(corpo, '<p style="margin:0 0 14px"><ul', '<ul'), '</ul></p>', '</ul>');
  html := '<div style="background:#f3efe6;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">'
    || '<div style="max-width:580px;margin:0 auto;background:#fffdf8;border-radius:14px;overflow:hidden;border:1px solid #e6e0d4">'
    || '<div style="background:#073f3e;background:linear-gradient(135deg,#073f3e,#21776a);padding:18px 24px;color:#9ed86b;font-size:12px;font-weight:bold;letter-spacing:2px">CORA WAINER · PORTAL</div>'
    || '<div style="padding:24px;color:#073f3e;font-size:15px;line-height:1.55">' || corpo
    || case when coalesce(link,'') <> '' and coalesce(r.botao,'') <> '' then '<p style="margin:20px 0 4px"><a href="' || email_esc(link) || '" style="display:inline-block;background:#21776a;color:#ffffff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">' || email_esc(r.botao) || '</a></p>' else '' end
    || '</div><div style="padding:14px 24px;border-top:1px solid #eee4d4;color:#6b7f7c;font-size:12px;line-height:1.45">E-mail automático do CORA Wainer (' || email_esc(r.nome) || '). Não precisa responder: dúvidas e sugestões pelo chat do CORA Wainer.</div></div></div>';
end $$;

-- quem recebe um e-mail de lista (emails + setores + grupos), ou o filtro de setores para e-mails por pessoa
create or replace function public.email_lista(d jsonb) returns table(email text, nome text)
language sql stable security definer set search_path = public as $$
  select distinct on (e) e, n from (
    select lower(trim(x)) e, (select u.nome from portal_usuarios u where lower(u.email) = lower(trim(x))) n from jsonb_array_elements_text(coalesce(d->'emails','[]')) x where trim(x) like '%@%'
    union all
    select lower(u.email), u.nome from portal_usuarios u where u.ativo and (u.setor = any(coalesce((select array_agg(s) from jsonb_array_elements_text(d->'setores') s), '{}'))
      or u.grupo = any(coalesce((select array_agg(g) from jsonb_array_elements_text(d->'grupos') g), '{}')))
  ) z order by e, n nulls last;
$$;

-- itens que uma regra geraria agora (p_forcar ignora horário e "só o que é novo", para a prévia e o teste)
create or replace function public.email_itens(r portal_email_regras, p_forcar boolean)
returns table(para text, nome text, chave text, assunto text, html text)
language plpgsql stable security definer set search_path = public as $$
declare filtro boolean := jsonb_array_length(coalesce(r.dest->'setores','[]')) + jsonb_array_length(coalesce(r.dest->'grupos','[]')) > 0;
begin
  return query
  with g as (select * from email_gatilho(r.gatilho, r.params, r.desde, p_forcar)),
  alvo as (
    select l.email para, coalesce(l.nome, g.nome) nome, g.chave, g.vars || jsonb_build_object('nome', split_part(coalesce(l.nome, l.email),' ',1)) v
      from g cross join email_lista(r.dest) l where g.para is null
    union all
    select g.para, g.nome, g.chave, g.vars from g
     where g.para is not null and (not filtro or exists (select 1 from email_lista(r.dest - 'emails') l where l.email = g.para))
  )
  select a.para, a.nome, a.chave, (email_render(r, a.v)).assunto, (email_render(r, a.v)).html from alvo a;
end $$;

-- ---------- execução (só o n8n, com a chave de serviço) ----------
create or replace function public.email_gerar() returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r portal_email_regras; n int; tot int := 0; res jsonb := '{}';
begin
  for r in select * from portal_email_regras where ativo loop
    begin
      insert into portal_email_fila(regra_id, para, nome, chave, assunto, html)
        select r.id, i.para, i.nome, i.chave, i.assunto, i.html from email_itens(r, false) i
        on conflict (regra_id, para, chave) do nothing;
      get diagnostics n = row_count; tot := tot + n;
      if n > 0 then res := res || jsonb_build_object(r.id, n); end if;
    exception when others then res := res || jsonb_build_object(r.id, 'erro: ' || sqlerrm);
    end;
  end loop;
  return jsonb_build_object('gerados', tot, 'por_regra', res);
end $$;
create or replace function public.email_pendentes(p_lim int default 40)
returns table(id bigint, para text, assunto text, html text)
language sql volatile security definer set search_path = public as $$
  update portal_email_fila f set status = 'enviando', tentativas = f.tentativas + 1
   where f.id in (select x.id from portal_email_fila x where x.status = 'pendente' or (x.status = 'enviando' and x.tentativas < 3 and x.criado_em < now() - interval '20 minutes')
                  order by x.criado_em limit p_lim for update skip locked)
  returning f.id, f.para, f.assunto, f.html;
$$;
create or replace function public.email_marcar(p_id bigint, p_ok boolean, p_erro text default null, p_msg_id text default null) returns void
language sql volatile security definer set search_path = public as $$
  update portal_email_fila set status = case when p_ok then 'enviado' else 'erro' end, erro = case when p_ok then null else left(p_erro, 500) end,
    msg_id = p_msg_id, enviado_em = case when p_ok then now() end where id = p_id;
$$;
revoke all on function public.email_gerar() from public, anon, authenticated;
revoke all on function public.email_pendentes(int) from public, anon, authenticated;
revoke all on function public.email_marcar(bigint, boolean, text, text) from public, anon, authenticated;
revoke all on function public.email_gatilho(text, jsonb, timestamptz, boolean) from public, anon, authenticated;
revoke all on function public.email_itens(portal_email_regras, boolean) from public, anon, authenticated;
revoke all on function public.email_lista(jsonb) from public, anon, authenticated;

-- ---------- tela de configuração (Configurações gerais) ----------
create or replace function public.email_regras() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not portal_tem('config') then raise exception 'Sem permissão.'; end if;
  return jsonb_build_object(
    'regras', coalesce((select jsonb_agg(to_jsonb(r) || jsonb_build_object(
        'enviados_30d', (select count(*) from portal_email_fila f where f.regra_id = r.id and f.status = 'enviado' and f.enviado_em > now() - interval '30 days'),
        'erros_30d', (select count(*) from portal_email_fila f where f.regra_id = r.id and f.status = 'erro' and f.criado_em > now() - interval '30 days'),
        'na_fila', (select count(*) from portal_email_fila f where f.regra_id = r.id and f.status in ('pendente','enviando')),
        'ultimo', (select max(f.enviado_em) from portal_email_fila f where f.regra_id = r.id and f.status = 'enviado')) order by r.criado_em) from portal_email_regras r), '[]'),
    'historico', coalesce((select jsonb_agg(h) from (select f.id, f.regra_id, f.para, f.nome, f.assunto, f.status, f.erro, f.chave, f.criado_em, f.enviado_em from portal_email_fila f order by f.criado_em desc limit 150) h), '[]'),
    'pessoas', coalesce((select jsonb_agg(jsonb_build_object('email', lower(u.email), 'nome', u.nome, 'setor', u.setor, 'grupo', u.grupo) order by u.nome) from portal_usuarios u where u.ativo), '[]'),
    'grupos', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'nome', g.nome) order by g.nome) from portal_grupos g), '[]'));
end $$;

create or replace function public.email_salvar(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v portal_email_regras; id_ text := coalesce(nullif(p->>'id',''), 'r' || substr(md5(random()::text), 1, 8)); ativo_ boolean := coalesce((p->>'ativo')::boolean, false);
begin
  if not portal_tem('config') then raise exception 'Sem permissão.'; end if;
  if coalesce(trim(p->>'nome'),'') = '' or coalesce(trim(p->>'assunto'),'') = '' or coalesce(trim(p->>'corpo'),'') = '' then raise exception 'Preencha nome, assunto e texto.'; end if;
  insert into portal_email_regras as r(id, nome, descricao, gatilho, ativo, params, dest, assunto, corpo, botao, desde, criado_por, atualizado_por)
  values (id_, trim(p->>'nome'), p->>'descricao', p->>'gatilho', ativo_, coalesce(p->'params','{}'), coalesce(p->'dest','{}'), trim(p->>'assunto'), p->>'corpo', nullif(trim(p->>'botao'),''),
          case when ativo_ then now() end, portal_meu_email(), portal_meu_email())
  on conflict (id) do update set nome = excluded.nome, descricao = excluded.descricao, gatilho = excluded.gatilho, ativo = excluded.ativo,
    params = excluded.params, dest = excluded.dest, assunto = excluded.assunto, corpo = excluded.corpo, botao = excluded.botao,
    desde = case when excluded.ativo and not r.ativo then now() when excluded.ativo then r.desde end,
    atualizado_por = portal_meu_email(), atualizado_em = now()
  returning * into v;
  return to_jsonb(v);
end $$;

create or replace function public.email_excluir(p_id text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not portal_tem('config') then raise exception 'Sem permissão.'; end if;
  delete from portal_email_regras where id = p_id;
end $$;

-- prévia com os dados de agora (ou o exemplo, quando não há nada para mostrar)
create or replace function public.email_previa(p jsonb, p_exemplo jsonb default '{}') returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r portal_email_regras; itens jsonb; total int; ex jsonb;
begin
  if not portal_tem('config') then raise exception 'Sem permissão.'; end if;
  r := jsonb_populate_record(null::portal_email_regras, p || jsonb_build_object('id', coalesce(nullif(p->>'id',''),'previa'), 'params', coalesce(p->'params','{}'), 'dest', coalesce(p->'dest','{}')));
  select count(*), jsonb_agg(to_jsonb(i)) filter (where rn <= 5) into total, itens
    from (select i.*, row_number() over () rn from email_itens(r, true) i) i;
  if coalesce(total,0) = 0 then
    select to_jsonb(x) into ex from email_render(r, coalesce(p_exemplo,'{}') || jsonb_build_object('nome', split_part(coalesce((select u.nome from portal_usuarios u where lower(u.email) = portal_meu_email()), 'Julia'),' ',1))) x;
    return jsonb_build_object('total', 0, 'exemplo', true, 'itens', jsonb_build_array(ex || jsonb_build_object('para', portal_meu_email(), 'nome', 'Exemplo')));
  end if;
  return jsonb_build_object('total', total, 'exemplo', false, 'itens', itens, 'agendado_agora', email_na_hora(r.params));
end $$;

-- manda a prévia para quem está testando (entra na fila e o n8n envia em até 15 min)
create or replace function public.email_testar(p jsonb, p_exemplo jsonb default '{}') returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare pv jsonb := email_previa(p, p_exemplo); it jsonb := pv->'itens'->0; eu text := portal_meu_email(); rid text := nullif(p->>'id','');
begin
  if it is null then raise exception 'Nada para enviar.'; end if;
  if rid is not null and not exists (select 1 from portal_email_regras where id = rid) then rid := null; end if;
  insert into portal_email_fila(regra_id, para, nome, chave, assunto, html)
  values (rid, eu, 'Teste', 'teste:' || now()::text, '[TESTE] ' || (it->>'assunto'), it->>'html');
  return jsonb_build_object('para', eu);
end $$;
grant execute on function public.email_regras(), public.email_salvar(jsonb), public.email_excluir(text), public.email_previa(jsonb, jsonb), public.email_testar(jsonb, jsonb) to authenticated;
revoke execute on function public.email_regras(), public.email_salvar(jsonb), public.email_excluir(text), public.email_previa(jsonb, jsonb), public.email_testar(jsonb, jsonb) from anon;

-- ---------- e-mails iniciais (todos desligados: revise, teste e ligue) ----------
insert into portal_email_regras(id, nome, descricao, gatilho, ativo, params, dest, assunto, corpo, botao, criado_por) values
('mural_novo', 'Aviso novo no mural', 'Quando um aviso que pede confirmação de leitura entra no mural, cada pessoa que precisa ler recebe por e-mail.', 'mural_novo', false,
 '{"so_confirmacao": true}', '{}',
 'Novo aviso para {{publico}}: {{titulo}}',
 E'Olá, {{nome}}!\n\n{{autor}} publicou um aviso para {{publico}} no mural do CORA Wainer:\n\n{{titulo}}\n{{texto}}\n\n{{acao}} O aviso fica no ar até {{ate}}.', 'Abrir o CORA Wainer', 'sistema'),
('mural_lembrete', 'Lembrete de leitura pendente', 'Lembra quem ainda não confirmou a leitura de um aviso, alguns dias depois da publicação. Vai uma vez por aviso.', 'mural_lembrete', false,
 '{"apos_dias": 2, "hora": "09:00"}', '{}',
 'Falta confirmar a leitura: {{titulo}}',
 E'Olá, {{nome}}!\n\nO aviso "{{titulo}}" foi publicado há {{dias}} dia(s) e ainda está esperando a sua confirmação de leitura.\n\nLeva só um clique: abra o mural no início do CORA Wainer e toque em "Li e estou ciente". O aviso fica no ar até {{ate}}.', 'Confirmar no CORA Wainer', 'sistema'),
('tarefas_atrasadas', 'Minhas atividades atrasadas', 'Todo dia útil de manhã, cada pessoa recebe as atividades de projetos atrasadas ou vencendo hoje que estão com ela.', 'tarefas_atrasadas', false,
 '{"hora": "08:00", "antecedencia": 0}', '{}',
 '{{nome}}, você tem {{qtd}} atividade(s) para olhar hoje',
 E'Bom dia, {{nome}}!\n\nEstas atividades de projetos estão com você e já venceram ou vencem hoje:\n{{lista}}\nSe alguma já foi feita, marque como concluída no CORA Wainer para ela sair da lista. Se o prazo mudou, ajuste a data.', 'Ver meus projetos', 'sistema'),
('clinica_agenda_dia', 'Agenda do dia (psicólogos)', 'Às 7h dos dias úteis, cada psicólogo recebe os atendimentos marcados para o dia. Só vai para quem tem sessão no dia.', 'clinica_agenda_dia', false,
 '{"hora": "07:00", "semana": [1,2,3,4,5,6]}', '{}',
 'Sua agenda de hoje: {{qtd}} atendimento(s)',
 E'Bom dia, {{nome}}!\n\nEstes são os seus atendimentos de hoje na Clínica Wainer:\n{{lista}}\nAlguma mudança? Atualize na sua área "Minha agenda" do CORA Wainer, para a equipe ver também.', 'Abrir Minha agenda', 'sistema'),
('erros_automacoes', 'Resumo de erros das automações', 'Todo dia útil de manhã, um resumo dos erros e pendências que as automações (n8n) registraram nas últimas 24 horas. Não envia nada se não houver erro.', 'erros_automacoes', false,
 '{"hora": "08:30", "enviar_vazio": false}', '{"emails": ["julia.ribeiro@wainerpsicologia.com.br"], "grupos": ["integracoes"]}',
 'Automações: {{erros}} erro(s) e {{pendencias}} pendência(s) nas últimas 24h',
 E'Olá, {{nome}}!\n\nAs automações registraram {{erros}} erro(s) e {{pendencias}} pendência(s) nas últimas 24 horas. Os mais frequentes:\n{{lista}}\nOs detalhes e o link de cada execução estão em Integrações, no CORA Wainer.', 'Ver em Integrações', 'sistema'),
('chat_nao_lidas', 'Mensagens não lidas no chat', 'Uma vez por dia útil, avisa quem tem mensagens do chat do CORA Wainer sem ler há mais de 4 horas.', 'chat_nao_lidas', false,
 '{"hora": "10:00", "horas": 4}', '{}',
 'Você tem {{qtd}} mensagem(ns) esperando no CORA Wainer',
 E'Olá, {{nome}}!\n\nTem gente esperando a sua resposta no chat do CORA Wainer:\n{{lista}}\nAbra o CORA Wainer e toque no balão de mensagens, no topo da tela.', 'Abrir o chat', 'sistema'),
('resumo_semanal', 'Resumo da semana (diretoria)', 'Toda segunda-feira de manhã, os números da semana anterior: matrículas, cancelamentos, parcelas sem baixa, clínica e projetos.', 'resumo_semanal', false,
 '{"hora": "08:00", "semana": [1]}', '{"setores": ["diretoria"], "emails": ["julia.ribeiro@wainerpsicologia.com.br"]}',
 'Resumo da semana Wainer ({{periodo}})',
 E'Bom dia, {{nome}}!\n\nOs principais números da semana de {{periodo}}:\n{{lista}}\nOs painéis completos estão na área da Diretoria, no CORA Wainer.', 'Abrir a Diretoria', 'sistema'),
('novo_acesso', 'Boas-vindas a quem ganhou acesso', 'Quando alguém novo é cadastrado no CORA Wainer, recebe um e-mail de boas-vindas com o link de acesso.', 'novo_acesso', false,
 '{}', '{}',
 'Boas-vindas ao CORA Wainer, {{nome}}! 💚',
 E'Olá, {{nome}}!\n\nQue alegria ter você no CORA Wainer, o novo CORA Wainer da Wainer Psicologia. Seu acesso já está liberado: é só entrar com o seu e-mail {{email}}.\n\nNo primeiro acesso, faça o tour guiado: em poucos minutos você conhece onde fica cada coisa.\n\nO portal está sendo construído junto com cada setor, então sua opinião vale muito. Achou algo confuso ou teve uma ideia? Conte pra gente pelo chat do CORA Wainer.', 'Entrar no CORA Wainer', 'sistema')
on conflict (id) do nothing;
