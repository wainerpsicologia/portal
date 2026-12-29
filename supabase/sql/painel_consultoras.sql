-- Painel das consultoras (Comercial › Painel das consultoras, vendas/#minhas)
-- Cada consultora vê só o próprio painel; a gestão comercial (comercial.leads) escolhe a consultora.
-- Avisos automáticos (sino do CORA Wainer + push) quando um negócio dela muda no Pipedrive:
-- pagamento confirmado, contrato, ganho e negócio que passou para ela; contrato assinado no ZapSign.
-- Os gatilhos nunca travam as sincronizações (qualquer erro é ignorado).

-- etapas do Pipedrive (nome por etapa)
create table if not exists com_etapas(stage_id int primary key, pipeline_id int, nome text, ordem int);
insert into com_etapas(stage_id, pipeline_id, nome, ordem) values
 (82,15,'Novos leads',1),(83,15,'FUP',2),(84,15,'Apresentação',3),(85,15,'Negociação',4),(86,15,'Fechamento',5),
 (99,15,'Link de pagamento',6),(100,15,'Pagamento confirmado',7),(101,15,'Contrato',8),(88,15,'Ganho',9),(87,15,'Perda',10),
 (89,16,'Novos leads (teste)',1),(90,16,'FUP (teste)',2),(91,16,'Apresentação (teste)',3),(92,16,'Negociação (teste)',4),(93,16,'Fechamento (teste)',5),
 (94,16,'Link de pagamento (teste)',6),(95,16,'Pagamento confirmado (teste)',7),(98,16,'Contrato (teste)',8),(96,16,'Ganho (teste)',9),(97,16,'Perda (teste)',10),
 (40,6,'Entrada da venda do site',2),(60,6,'Confirmar pagamento',1)
on conflict (stage_id) do update set pipeline_id = excluded.pipeline_id, nome = excluded.nome, ordem = excluded.ordem;
alter table com_etapas enable row level security;
drop policy if exists com_etapas_ler on com_etapas;
create policy com_etapas_ler on com_etapas for select using (portal_tem('comercial.vendas') or portal_tem('comercial.leads'));

-- histórico das atualizações dos negócios de cada consultora
create table if not exists com_eventos(
  id bigint generated always as identity primary key,
  para text not null, consultora_id int, tipo text not null, deal_id bigint,
  titulo text not null, texto text, em timestamptz not null default now(), avisou boolean not null default false);
create index if not exists com_eventos_para on com_eventos(para, em desc);
alter table com_eventos enable row level security;
drop policy if exists com_eventos_ler on com_eventos;
create policy com_eventos_ler on com_eventos for select using (para = portal_meu_email() or portal_tem('comercial.leads'));

-- registra o evento e, se for importante, avisa no sino (portal_notificacoes → push)
create or replace function com_evento(p_owner bigint, p_tipo text, p_deal bigint, p_titulo text, p_texto text, p_avisar boolean)
returns void language plpgsql security definer set search_path = public as $$
declare c record;
begin
  select id, lower(email) email into c from dist_consultoras where pipedrive_user_id = p_owner and coalesce(email,'') <> '' limit 1;
  if c.email is null then return; end if;
  insert into com_eventos(para, consultora_id, tipo, deal_id, titulo, texto, avisou) values (c.email, c.id, p_tipo, p_deal, p_titulo, p_texto, p_avisar);
  if p_avisar then
    insert into portal_notificacoes(para, de, titulo, texto, link)
    values (c.email, 'CORA Wainer', p_titulo, p_texto, 'https://cora.wainerpsicologia.com.br/vendas/#minhas');
  end if;
end $$;

create or replace function com_negocio_mudou() returns trigger language plpgsql security definer set search_path = public as $$
declare et text; t text := coalesce(new.titulo, 'Negócio ' || new.id);
begin
  begin
    if new.pipeline_id not in (15, 16) then return null; end if;
    if tg_op = 'UPDATE' and old.owner_id is distinct from new.owner_id and new.owner_id is not null and new.status = 'open' then
      perform com_evento(new.owner_id, 'dono', new.id, 'Negócio passou para você', t || coalesce(' · ' || new.person_nome, ''), true);
      return null;
    end if;
    if tg_op = 'UPDATE' and old.status is distinct from new.status then
      if new.status = 'won' then perform com_evento(new.owner_id, 'ganho', new.id, 'Negócio ganho 🎉', t || coalesce(' · ' || new.person_nome, ''), true);
      elsif new.status = 'lost' then perform com_evento(new.owner_id, 'perdido', new.id, 'Negócio perdido', t || coalesce(' · ' || new.lost_reason, ''), false);
      end if;
      return null;
    end if;
    if tg_op = 'UPDATE' and old.stage_id is distinct from new.stage_id and new.status = 'open' then
      select nome into et from com_etapas where stage_id = new.stage_id;
      if new.stage_id in (100, 95) then
        perform com_evento(new.owner_id, 'pagamento', new.id, 'Pagamento confirmado 💳', t || coalesce(' · ' || new.person_nome, ''), true);
      elsif new.stage_id in (101, 98) then
        perform com_evento(new.owner_id, 'contrato_enviado', new.id, 'Negócio foi para Contrato', t || coalesce(' · ' || new.person_nome, ''), true);
      elsif new.stage_id in (99, 94) then
        perform com_evento(new.owner_id, 'link', new.id, 'Link de pagamento', t || coalesce(' · ' || new.person_nome, ''), false);
      else
        perform com_evento(new.owner_id, 'etapa', new.id, 'Mudou de etapa: ' || coalesce(et, 'etapa ' || new.stage_id), t, false);
      end if;
    end if;
  exception when others then null; -- nunca travar a sincronização do Pipedrive
  end;
  return null;
end $$;
drop trigger if exists com_negocio_mudou on dist_negocios;
create trigger com_negocio_mudou after update on dist_negocios for each row execute function com_negocio_mudou();

create or replace function com_contrato_mudou() returns trigger language plpgsql security definer set search_path = public as $$
declare n record;
begin
  begin
    if new."IDNegocioPipedrive" is null or new."TipoDocumento" is distinct from 'Contrato' then return null; end if;
    if tg_op = 'UPDATE' and old."Status" is not distinct from new."Status" then return null; end if;
    select id, owner_id, titulo into n from dist_negocios where id = new."IDNegocioPipedrive";
    if n.owner_id is null then return null; end if;
    if new."Status" = 'Assinado' then
      perform com_evento(n.owner_id, 'contrato_assinado', n.id, 'Contrato assinado ✍️', coalesce(new."NomeContratante", n.titulo), true);
    elsif new."Status" = 'Enviado' then
      perform com_evento(n.owner_id, 'contrato_enviado', n.id, 'Contrato enviado para assinatura', coalesce(new."NomeContratante", n.titulo), false);
    end if;
  exception when others then null;
  end;
  return null;
end $$;
drop trigger if exists com_contrato_mudou on documentos_legais;
create trigger com_contrato_mudou after insert or update on documentos_legais for each row execute function com_contrato_mudou();

-- dados do painel (uma consultora por vez)
create or replace function com_painel_consultora(p_mes text, p_email text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_eu text := portal_meu_email(); v_email text := lower(coalesce(nullif(trim(p_email), ''), portal_meu_email()));
  v_gestao boolean := portal_tem('comercial.leads'); c record; v_nome text; r jsonb;
begin
  if not (portal_tem('comercial.vendas') or v_gestao) then raise exception 'Seu acesso não inclui o Painel das consultoras.'; end if;
  if v_email <> v_eu and not v_gestao then raise exception 'Você só pode ver o seu próprio painel.'; end if;
  select id, nome, lower(email) email, pipedrive_user_id owner into c from dist_consultoras where lower(email) = v_email limit 1;
  if c.id is null then
    return jsonb_build_object('consultora', null, 'gestao', v_gestao,
      'consultoras', case when v_gestao then (select jsonb_agg(jsonb_build_object('email', lower(email), 'nome', nome) order by nome) from dist_consultoras where ativa) end);
  end if;
  v_nome := coalesce((select v.nome from vendas_consultores v where lower(v.nome_completo) = lower(c.nome) or lower(v.nome) = lower(c.nome) limit 1), split_part(c.nome, ' ', 1));
  select jsonb_build_object(
    'consultora', jsonb_build_object('id', c.id, 'nome', c.nome, 'email', c.email, 'nome_venda', v_nome),
    'gestao', v_gestao,
    'consultoras', case when v_gestao then (select jsonb_agg(jsonb_build_object('email', lower(email), 'nome', nome) order by nome) from dist_consultoras where ativa) end,
    'vendas', coalesce((select jsonb_agg(x order by x->>'dia' desc) from (
        select jsonb_build_object('id', v.id, 'dia', v.dia, 'aluno', v.aluno, 'email', v.email, 'grupo', v.grupo, 'curso', v.curso, 'valor', v.valor, 'conferida', v.conferida,
          'deal_id', o.deal_id,
          'acesso', (select jsonb_build_object('status', l.status, 'cora', l.cora_status, 'em', coalesce(l.data_liberacao, l.atualizado_em)) from moodle_liberacoes l
                      where l.criado_em >= v.dia - 20 and ((coalesce(v.email, '') <> '' and lower(l.email_aluno) = lower(v.email))
                        or (o.deal_id is not null and l.pipedrive_pessoa_id = (select n2.person_id from dist_negocios n2 where n2.id = o.deal_id))
                        or (coalesce(v.aluno, '') <> '' and lower(trim(l.nome_aluno)) = lower(trim(v.aluno)))) order by l.criado_em desc limit 1),
          'matricula', (select jsonb_build_object('status', m."StatusMatricula", 'entrada', m."DataEntrada", 'curso', m."IDCurso", 'fim_acesso', m."DataFimAcesso")
                      from matriculas m join alunos a on a."IDAluno" = m."IDAluno"
                      where m."DataEntrada" >= v.dia - 10 and ((coalesce(v.email, '') <> '' and lower(a."Email") = lower(v.email))
                        or (coalesce(v.aluno, '') <> '' and lower(trim(a."NomeCompleto")) = lower(trim(v.aluno)))) order by m."DataEntrada" desc limit 1),
          'contrato', (select jsonb_build_object('status', d."Status", 'assinado_em', d."DataAssinaturaAluno") from documentos_legais d
                      where o.deal_id is not null and d."IDNegocioPipedrive" = o.deal_id and d."TipoDocumento" = 'Contrato' order by d.created_at desc limit 1)) x
          from vendas_v v left join vendas_origem o on o.venda_id = v.id
         where v.mes = p_mes and v.canal = 'Consultora' and lower(v.consultora) = lower(v_nome)) z), '[]'),
    'aguardando', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'titulo', n.titulo, 'pessoa', n.person_nome, 'etapa', e.nome, 'stage_id', n.stage_id, 'desde', n.stage_change_time,
          'cobranca', (select jsonb_build_object('situacao', b.situacao_integracao, 'cartao', b.situacao_cartao, 'link', b.link_primeira_cobranca) from cobranca_contratos b where b.pipedrive_deal_id = n.id order by b.atualizado_em desc nulls last limit 1),
          'contrato', (select jsonb_build_object('status', d."Status") from documentos_legais d where d."IDNegocioPipedrive" = n.id and d."TipoDocumento" = 'Contrato' order by d.created_at desc limit 1))
          order by n.stage_change_time)
        from dist_negocios n left join com_etapas e on e.stage_id = n.stage_id
       where n.owner_id = c.owner and n.status = 'open' and n.stage_id in (99, 100, 101, 94, 95, 98, 60)), '[]'),
    'posse_vencendo', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'titulo', p.titulo, 'pessoa', p.person_nome, 'etapa', p.etapa, 'vence_em', p.vence_em, 'ultima_atividade', p.last_activity_date) order by p.vence_em)
        from dist_v_posse_situacao p where p.owner_id = c.owner and p.situacao = 'vencendo'), '[]'),
    'posse_vencidos', (select count(*) from dist_v_posse_situacao p where p.owner_id = c.owner and p.situacao = 'vencida'),
    'posse_vencidos_lista', coalesce((select jsonb_agg(y) from (select jsonb_build_object('id', p.id, 'titulo', p.titulo, 'pessoa', p.person_nome, 'etapa', p.etapa, 'vence_em', p.vence_em) y
        from dist_v_posse_situacao p where p.owner_id = c.owner and p.situacao = 'vencida' order by p.vence_em desc limit 30) w), '[]'),
    'eventos', coalesce((select jsonb_agg(jsonb_build_object('tipo', ev.tipo, 'titulo', ev.titulo, 'texto', ev.texto, 'deal_id', ev.deal_id, 'em', ev.em) order by ev.em desc)
        from (select * from com_eventos where para = c.email and em > now() - interval '30 days' order by em desc limit 60) ev), '[]')
  ) into r;
  return r;
end $$;
grant execute on function com_painel_consultora(text, text) to authenticated;
revoke execute on function com_evento(bigint, text, bigint, text, text, boolean) from public, anon, authenticated;

-- ATENÇÃO: com_acesso_mudou foi substituída em 29/12/2026 por acesso_consultoras_aviso.sql (não reaplicar esta versão)
-- liberação de acesso no Moodle (moodle_liberacoes): avisa a consultora do último negócio ganho da pessoa
create or replace function com_acesso_mudou() returns trigger language plpgsql security definer set search_path = public as $$
declare n record;
begin
  begin
    if tg_op = 'UPDATE' and old.status is not distinct from new.status then return null; end if;
    if new.status not in ('Inserido', 'Já tinha acesso', 'Falhou') or new.pipedrive_pessoa_id is null then return null; end if;
    select id, owner_id, titulo into n from dist_negocios where person_id = new.pipedrive_pessoa_id and pipeline_id in (15, 16) and status = 'won' order by won_time desc nulls last limit 1;
    if n.owner_id is null then return null; end if;
    if new.status = 'Falhou' then
      perform com_evento(n.owner_id, 'acesso_falhou', n.id, 'Liberação de acesso falhou ⚠️', coalesce(new.nome_aluno, '') || coalesce(' · ' || new.projeto_titulo, '') || ' · avise o Educacional', true);
    else
      perform com_evento(n.owner_id, 'acesso', n.id, 'Aluno recebeu o acesso ✅', coalesce(new.nome_aluno, '') || coalesce(' · ' || new.projeto_titulo, ''), true);
    end if;
  exception when others then null;
  end;
  return null;
end $$;
drop trigger if exists com_acesso_mudou on moodle_liberacoes;
create trigger com_acesso_mudou after insert or update on moodle_liberacoes for each row execute function com_acesso_mudou();

-- plano de comissão: ver a migração com_comissao_planos (tabela com versões por vigente_desde, seed do plano de dez/2026)
