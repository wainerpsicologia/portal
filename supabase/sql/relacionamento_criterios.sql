-- Relacionamento com o Cliente: critérios editáveis de quem chamar, ideias em discussão e painel.
-- Tela: Educacional › Relacionamento com o Cliente (cora/relacionamento.js + cora/rel-area.js).
-- Permissões: educacional.relacionamento (ver, chamar e registrar contatos)
--             educacional.relacionamento_criterios (alterar critérios, prazos e pesos)
-- A RPC rel_quem_chamar() passa a ler rel_config e rel_criterios: mudou um prazo na tela, a lista muda na hora.

-- ---------- configuração geral (uma linha) ----------
create table if not exists rel_config (
  id int primary key default 1 check (id = 1),
  dias_fora_fila int not null default 7,           -- depois de um contato, o aluno sai da fila por N dias (ou até o retorno marcado)
  peso_urgente int not null default 100,
  peso_alta int not null default 60,
  peso_media int not null default 30,
  categorias text[] not null default '{}',          -- categorias de curso que entram na lista; vazio = todas
  observacoes text,                                 -- anotações gerais da equipe sobre a régua
  atualizado_por text,
  atualizado_em timestamptz not null default now()
);
insert into rel_config (id) values (1) on conflict do nothing;

-- ---------- um critério por motivo ----------
create table if not exists rel_criterios (
  tipo text primary key,
  nome text not null,
  ativo boolean not null default true,
  nivel text not null check (nivel in ('urgente','alta','media')),
  params jsonb not null default '{}',
  categorias text[] not null default '{}',          -- vazio = todas as categorias
  explicacao text,                                  -- por que chamar (texto livre da equipe)
  como_abordar text,                                -- sugestão de abordagem / roteiro
  notas text,                                       -- ideias e dúvidas em discussão sobre este critério
  ordem int not null default 0,
  atualizado_por text,
  atualizado_em timestamptz not null default now()
);

insert into rel_criterios (tipo, nome, ativo, nivel, params, categorias, explicacao, como_abordar, ordem) values
 ('nunca_acessou', 'Nunca acessou o Moodle', true, 'urgente', '{"carencia_dias":7,"nivel_carencia":"media"}', '{}',
  'O aluno pagou e ainda não entrou na plataforma. É o maior sinal de risco de cancelamento: quanto antes o contato, maior a chance de ele começar.',
  'Boas-vindas: confirmar se recebeu o e-mail de acesso, ajudar no primeiro login e mostrar por onde começar.', 10),
 ('risco', 'Em risco no Moodle', true, 'alta', '{"dias_sem_acesso":31,"conclusao_max":90}', '{}',
  'Muitos dias sem acessar o curso e ainda longe de concluir.',
  'Perguntar como está a rotina, lembrar o que falta e oferecer ajuda (aulas gravadas, prazos).', 20),
 ('atencao', 'Atenção no Moodle', true, 'media', '{"dias_sem_acesso":15,"conclusao_max":90}', '{}',
  'Começou a se afastar do curso. Contato leve, antes de virar risco.',
  'Mensagem curta de incentivo com o próximo conteúdo a assistir.', 30),
 ('doc_ajuste', 'Documentação com ajustes', true, 'alta', '{}', '{}',
  'A documentação enviada foi avaliada como "Necessita ajustes". Sem ela o aluno não certifica.',
  'Explicar exatamente o que precisa ser corrigido (o comentário da avaliação aparece no motivo).', 40),
 ('doc_pendente', 'Documentação pendente', true, 'media', '{"dias_entrada":60}', '{}',
  'O aluno ainda não enviou a documentação depois de um tempo da entrada.',
  'Lembrar quais documentos faltam e onde enviar no Moodle.', 50),
 ('financeiro', 'Parcelas em atraso', true, 'alta', '{"dias_alta":30,"nivel_recente":"media","janela_dias":730,"valor_minimo":0}', '{}',
  'Parcelas vencidas e não pagas. Atraso costuma vir junto com afastamento do curso.',
  'Abordagem de cuidado, não de cobrança: entender o momento do aluno e, se for o caso, passar para o financeiro negociar.', 60),
 ('acesso_fim', 'Acesso terminando', true, 'media', '{"dias_antes":30}', '{}',
  'O prazo de acesso ao curso termina em breve.',
  'Avisar a data, sugerir o que priorizar e, quando fizer sentido, oferecer renovação ou próximo curso.', 70),
 ('certificar', 'Pronto para certificar', true, 'media', '{"dias_entrada":365}', '{Pós-Graduação,Especialização}',
  'Contato positivo: o aluno já cumpriu o tempo mínimo e tem a documentação aprovada.',
  'Parabenizar, explicar o processo de certificação e apresentar os próximos passos na jornada Wainer.', 80),
 ('abaixo_turma', 'Abaixo da média da turma', false, 'media', '{"pontos_abaixo":30,"dias_entrada":60}', '{}',
  'Em estudo: o aluno acessa, mas está bem atrás do restante da turma na conclusão das atividades.',
  'Oferecer apoio com o conteúdo e um plano para recuperar.', 90),
 ('sem_retorno', 'Várias tentativas sem retorno', false, 'alta', '{"tentativas":2,"dias":30}', '{}',
  'Em estudo: a equipe já tentou falar e o aluno não respondeu. Sobe a prioridade para trocar de canal (ex.: ligação em vez de WhatsApp).',
  'Tentar outro canal e outro horário.', 100)
on conflict (tipo) do nothing;

-- ---------- ideias em discussão (critérios novos, prazos, regras) ----------
create table if not exists rel_ideias (
  id bigserial primary key,
  titulo text not null,
  descricao text,
  situacao text not null default 'Em discussão' check (situacao in ('Em discussão','Aprovada','Implementada','Descartada')),
  por text not null default lower(coalesce(auth.jwt()->>'email','')),
  em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- ---------- histórico de alterações dos critérios ----------
create table if not exists rel_criterios_hist (
  id bigserial primary key,
  tabela text not null,
  chave text not null,
  antes jsonb,
  depois jsonb,
  por text not null default lower(coalesce(auth.jwt()->>'email','')),
  em timestamptz not null default now()
);

create or replace function rel_criterios_log() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.atualizado_em := now();
  new.atualizado_por := lower(coalesce(auth.jwt()->>'email', new.atualizado_por, ''));
  insert into rel_criterios_hist(tabela, chave, antes, depois, por)
  values (tg_table_name, case when tg_table_name = 'rel_config' then 'geral' else to_jsonb(new)->>'tipo' end,
          to_jsonb(old) - 'atualizado_em' - 'atualizado_por', to_jsonb(new) - 'atualizado_em' - 'atualizado_por', coalesce(new.atualizado_por, ''));
  return new;
end $$;
revoke execute on function rel_criterios_log() from anon, authenticated, public;
drop trigger if exists rel_criterios_log on rel_criterios;
create trigger rel_criterios_log before update on rel_criterios for each row execute function rel_criterios_log();
drop trigger if exists rel_config_log on rel_config;
create trigger rel_config_log before update on rel_config for each row execute function rel_criterios_log();

-- ---------- RLS ----------
alter table rel_config enable row level security;
alter table rel_criterios enable row level security;
alter table rel_ideias enable row level security;
alter table rel_criterios_hist enable row level security;
revoke all on rel_config, rel_criterios, rel_ideias, rel_criterios_hist from anon;

drop policy if exists relcfg_ler on rel_config;
create policy relcfg_ler on rel_config for select to authenticated using ((select portal_tem('educacional.relacionamento')) or (select portal_tem('educacional.acompanhamento')));
drop policy if exists relcfg_upd on rel_config;
create policy relcfg_upd on rel_config for update to authenticated using ((select portal_tem('educacional.relacionamento_criterios'))) with check ((select portal_tem('educacional.relacionamento_criterios')));

drop policy if exists relcri_ler on rel_criterios;
create policy relcri_ler on rel_criterios for select to authenticated using ((select portal_tem('educacional.relacionamento')) or (select portal_tem('educacional.acompanhamento')));
drop policy if exists relcri_upd on rel_criterios;
create policy relcri_upd on rel_criterios for update to authenticated using ((select portal_tem('educacional.relacionamento_criterios'))) with check ((select portal_tem('educacional.relacionamento_criterios')));

drop policy if exists relid_ler on rel_ideias;
create policy relid_ler on rel_ideias for select to authenticated using ((select portal_tem('educacional.relacionamento')));
drop policy if exists relid_ins on rel_ideias;
create policy relid_ins on rel_ideias for insert to authenticated with check ((select portal_tem('educacional.relacionamento')) and por = (select portal_meu_email()));
drop policy if exists relid_upd on rel_ideias;
create policy relid_upd on rel_ideias for update to authenticated using (por = (select portal_meu_email()) or (select portal_tem('educacional.relacionamento_criterios')))
  with check ((select portal_tem('educacional.relacionamento')));
drop policy if exists relid_del on rel_ideias;
create policy relid_del on rel_ideias for delete to authenticated using (por = (select portal_meu_email()) or (select portal_tem('educacional.relacionamento_criterios')));

drop policy if exists relhist_ler on rel_criterios_hist;
create policy relhist_ler on rel_criterios_hist for select to authenticated using ((select portal_tem('educacional.relacionamento')));

grant select, update on rel_config, rel_criterios to authenticated;
grant select, insert, update, delete on rel_ideias to authenticated;
grant select on rel_criterios_hist to authenticated;
grant usage on sequence rel_ideias_id_seq to authenticated;

-- contatos: a nova área também lê e registra
drop policy if exists relc_ler on rel_contatos;
create policy relc_ler on rel_contatos for select to authenticated using ((select portal_tem('educacional.relacionamento')) or (select portal_tem('educacional.acompanhamento')));
drop policy if exists relc_ins on rel_contatos;
create policy relc_ins on rel_contatos for insert to authenticated with check (((select portal_tem('educacional.relacionamento')) or (select portal_tem('educacional.acompanhamento'))) and por = (select portal_meu_email()));

-- ---------- quem chamar, lendo os critérios ----------
create or replace function rel_quem_chamar() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare hoje date := current_date; r jsonb; cfg rel_config; c jsonb;
begin
  if not ((select portal_tem('educacional.relacionamento')) or (select portal_tem('educacional.acompanhamento'))) then raise exception 'sem permissão'; end if;
  select * into cfg from rel_config where id = 1;
  select jsonb_object_agg(tipo, jsonb_build_object('on', ativo, 'nivel', nivel, 'p', params, 'cat', categorias, 'eq', equipe)) into c from rel_criterios;
  with mat as (
    select m."IDMatrícula" mid, m."IDAluno" aid, m."IDCurso" cid, m."IDTurma" tid, m."DataEntrada" ent, m."DataFimAcesso" fim, cu."CategoriaCurso" cat
    from matriculas m left join cursos cu on cu."IDCurso" = m."IDCurso"
    where m."StatusMatricula" = 'Ativa' and m."IDCurso" <> 'WPLAY'  -- Wainer Play tem área própria
      and (cardinality(cfg.categorias) = 0 or cu."CategoriaCurso" = any(cfg.categorias))
  ),
  -- engajamento com a % sobre o que JÁ FOI LIBERADO no Moodle (view engajamento_disponivel), não sobre o curso inteiro
  engp as (
    select v."IDMatrícula", v."StatusEngajamento", v."DiasSemAcesso", v."PercentualLiberado" "PercentualConclusao",
      round(avg(v."PercentualLiberado") over (partition by v."IDTurma")) "MediaTurma"
    from engajamento_disponivel v
  ),
  -- liga/desliga e categorias de cada critério
  ok as (select k tipo, (v->>'on')::boolean liga, v->>'nivel' nivel, v->'p' p, array(select jsonb_array_elements_text(v->'cat')) cat, v->>'eq' eq from jsonb_each(c) x(k, v)),
  -- perigo: matrícula com mais de N meses e mais de N dias sem acesso (ou nunca acessou), ainda longe de concluir
  perigo as (
    select mt.aid, mt.mid, mt.cid, mt.tid, 'perigo' tipo, o.nivel,
      'Perigo: matrícula há ' || (hoje - mt.ent) || ' dias e ' || case when e."StatusEngajamento" = 'Nunca acessou' then 'nunca acessou o Moodle' else e."DiasSemAcesso"::int || ' dias sem acessar o Moodle' end
        || coalesce(', ' || round(e."PercentualConclusao") || '% do que já foi liberado', '') texto
    from mat mt join engp e on e."IDMatrícula" = mt.mid join ok o on o.tipo = 'perigo'
    where o.liga and mt.ent <= hoje - make_interval(months => coalesce((o.p->>'meses_matricula')::int, 3))
      and (e."StatusEngajamento" = 'Nunca acessou' or e."DiasSemAcesso" > coalesce((o.p->>'dias_sem_acesso')::numeric, 30))
      and e."StatusEngajamento" <> 'Concluído' and coalesce(e."PercentualConclusao", 0) < coalesce((o.p->>'conclusao_max')::numeric, 90)
      and (cardinality(o.cat) = 0 or mt.cat = any(o.cat))
  ),
  mot0 as (
    -- nunca acessou
    select mt.aid, mt.mid, mt.cid, mt.tid, 'nunca_acessou' tipo,
      case when mt.ent is null or mt.ent <= hoje - coalesce((o.p->>'carencia_dias')::int, 7) then o.nivel else o.p->>'nivel_carencia' end nivel,
      'Nunca acessou o Moodle' || coalesce(' (entrou em ' || to_char(mt.ent, 'DD/MM/YYYY') || ', há ' || (hoje - mt.ent) || ' dias)', '') texto
    from mat mt join engp e on e."IDMatrícula" = mt.mid join ok o on o.tipo = 'nunca_acessou'
    where o.liga and e."StatusEngajamento" = 'Nunca acessou' and (cardinality(o.cat) = 0 or mt.cat = any(o.cat))
    union all
    -- em risco / atenção pelos dias sem acesso (o maior que se aplica)
    select mt.aid, mt.mid, mt.cid, mt.tid, o.tipo, o.nivel,
      case when o.tipo = 'risco' then 'Em risco' else 'Atenção' end || ' no Moodle: ' || e."DiasSemAcesso"::int || ' dias sem acessar' || coalesce(', ' || round(e."PercentualConclusao") || '% do que já foi liberado', '')
    from mat mt join engp e on e."IDMatrícula" = mt.mid
    join lateral (select * from ok where ok.tipo in ('risco','atencao') and ok.liga
                    and e."DiasSemAcesso" >= coalesce((ok.p->>'dias_sem_acesso')::numeric, 9999)
                    and coalesce(e."PercentualConclusao", 0) < coalesce((ok.p->>'conclusao_max')::numeric, 90)
                    and (cardinality(ok.cat) = 0 or mt.cat = any(ok.cat))
                  order by (ok.p->>'dias_sem_acesso')::numeric desc limit 1) o on true
    where e."StatusEngajamento" not in ('Nunca acessou','Concluído')
    union all
    -- documentação com ajustes
    select mt.aid, mt.mid, mt.cid, mt.tid, 'doc_ajuste', o.nivel, 'Documentação precisa de ajustes' || coalesce(': ' || left(d."Comentario", 120), '')
    from mat mt join documentacao_moodle d on d."IDMatrícula" = mt.mid join ok o on o.tipo = 'doc_ajuste'
    where o.liga and d."StatusDoc" = 'Necessita ajustes' and (cardinality(o.cat) = 0 or mt.cat = any(o.cat))
    union all
    -- documentação pendente
    select mt.aid, mt.mid, mt.cid, mt.tid, 'doc_pendente', o.nivel, 'Documentação pendente desde a entrada (' || (hoje - mt.ent) || ' dias)'
    from mat mt join documentacao_moodle d on d."IDMatrícula" = mt.mid join ok o on o.tipo = 'doc_pendente'
    where o.liga and d."StatusDoc" = 'Pendente' and mt.ent <= hoje - coalesce((o.p->>'dias_entrada')::int, 60) and (cardinality(o.cat) = 0 or mt.cat = any(o.cat))
    union all
    -- acesso terminando
    -- acesso terminando e o aluno ainda não concluiu: conclusão pela turma (engajamento_moodle) ou, se não houver, pelos cursos do Moodle da matrícula
    select mt.aid, mt.mid, mt.cid, mt.tid, 'acesso_fim', o.nivel, 'Acesso termina em ' || to_char(mt.fim, 'DD/MM/YYYY') || ' (' || (mt.fim - hoje) || ' dias)'
      || coalesce(' e o aluno está com ' || round(coalesce(e."PercentualConclusao", ec.pct)) || '% do que já foi liberado', ' (o Moodle não informa a conclusão deste curso)')
    from mat mt join ok o on o.tipo = 'acesso_fim' left join engp e on e."IDMatrícula" = mt.mid
    left join lateral (select avg(coalesce(x."PercentualDisponivel", x."PercentualConclusao")) pct, bool_and(x."CursoConcluido" = 'Sim') concl from engajamento_moodle_cursos x where x."IDMatrícula" = mt.mid) ec on true
    where o.liga and mt.fim between hoje and hoje + coalesce((o.p->>'dias_antes')::int, 30) and (cardinality(o.cat) = 0 or mt.cat = any(o.cat))
      and coalesce(e."StatusEngajamento", '') <> 'Concluído' and not coalesce(ec.concl, false)
      and coalesce(e."PercentualConclusao", ec.pct, 0) < coalesce((o.p->>'conclusao_max')::numeric, 100)
    union all
    -- pronto para certificar
    select mt.aid, mt.mid, mt.cid, mt.tid, 'certificar', o.nivel, 'Pronto para certificar: tempo mínimo cumprido e documentação aprovada'
    from mat mt join documentacao_moodle d on d."IDMatrícula" = mt.mid join ok o on o.tipo = 'certificar'
    where o.liga and d."StatusDoc" = 'Aprovado' and mt.ent <= hoje - coalesce((o.p->>'dias_entrada')::int, 365) and (cardinality(o.cat) = 0 or mt.cat = any(o.cat))
    union all
    -- abaixo da média da turma
    select mt.aid, mt.mid, mt.cid, mt.tid, 'abaixo_turma', o.nivel,
      'Conclusão ' || round(e."PercentualConclusao") || '% do liberado contra ' || round(e."MediaTurma") || '% da média da turma'
    from mat mt join engp e on e."IDMatrícula" = mt.mid join ok o on o.tipo = 'abaixo_turma'
    where o.liga and e."MediaTurma" is not null and e."PercentualConclusao" is not null
      and e."StatusEngajamento" not in ('Nunca acessou','Concluído')
      and e."MediaTurma" - e."PercentualConclusao" >= coalesce((o.p->>'pontos_abaixo')::numeric, 30)
      and mt.ent <= hoje - coalesce((o.p->>'dias_entrada')::int, 60) and (cardinality(o.cat) = 0 or mt.cat = any(o.cat))
  ),
  -- com Perigo, a mesma matrícula não repete Nunca acessou / Em risco / Atenção / Abaixo da turma
  mot as (
    select * from perigo
    union all
    select * from mot0 m where not (m.tipo in ('nunca_acessou','risco','atencao','abaixo_turma') and m.mid in (select mid from perigo))
  ),
  fin as (
    select t."IDAluno" aid, count(*) n, sum(coalesce(t."ValorPrevisto",0)) v, max(hoje - t."DataVencimento") d
    from titulos_financeiros t, ok o
    where o.tipo = 'financeiro' and o.liga
      and t."SituacaoOriginal" = 'Vencido' and t."DataRecebimento" is null and t."DataVencimento" >= hoje - coalesce((o.p->>'janela_dias')::int, 730)
      and coalesce(t."ClassificacaoTitulo",'') <> 'Sem matrícula vinculada'
      and exists (select 1 from mat where mat.aid = t."IDAluno" and (cardinality(o.cat) = 0 or mat.cat = any(o.cat)))
    group by 1 having sum(coalesce(t."ValorPrevisto",0)) >= coalesce(max((o.p->>'valor_minimo')::numeric), 0)
  ),
  sret as (
    select x."IDAluno" aid, count(*) n
    from rel_contatos x, ok o
    where o.tipo = 'sem_retorno' and o.liga and x.resultado in ('Sem retorno do aluno','Não atendeu','Deixou recado')
      and x.em >= now() - make_interval(days => coalesce((o.p->>'dias')::int, 30))
      and exists (select 1 from mat where mat.aid = x."IDAluno")
    group by 1 having count(*) >= coalesce(max((o.p->>'tentativas')::int), 2)
  ),
  todos as (
    select aid, mid, cid, tid, tipo, nivel, texto from mot where nivel in ('urgente','alta','media')
    union all
    select f.aid, null, null, null, 'financeiro',
      case when f.d > coalesce((o.p->>'dias_alta')::int, 30) then o.nivel else o.p->>'nivel_recente' end,
      f.n || case when f.n > 1 then ' parcelas vencidas' else ' parcela vencida' end || ' em aberto: ' || cora_brl(f.v) || ' (a mais antiga há ' || f.d || ' dias)'
    from fin f join ok o on o.tipo = 'financeiro'
    union all
    select s.aid, null, null, null, 'sem_retorno', o.nivel, s.n || ' tentativas de contato sem retorno nos últimos ' || coalesce((o.p->>'dias')::int, 30) || ' dias'
    from sret s join ok o on o.tipo = 'sem_retorno'
  ),
  todos2 as (select t.*, coalesce(o.eq, 'relacionamento') eq from todos t left join ok o on o.tipo = t.tipo
             where t.nivel in ('urgente','alta','media') and t.aid in (select aid from todos where tipo <> 'sem_retorno')),
  ult as (
    select distinct on ("IDAluno") "IDAluno" aid, em, por, canal, resultado, observacao, retorno, motivo_contato, motivo_aluno, origem, equipe from rel_contatos order by "IDAluno", em desc
  ),
  -- último contato de cada equipe (contato antigo sem equipe = Relacionamento): uma equipe chamar não tira o aluno da fila da outra
  ult_eq as (
    select aid, jsonb_object_agg(eq, jsonb_build_object('em', em, 'por', por, 'canal', canal, 'resultado', resultado, 'observacao', observacao, 'retorno', retorno, 'motivo_contato', motivo_contato, 'motivo_aluno', motivo_aluno, 'origem', origem)) por_eq
    from (select distinct on ("IDAluno", coalesce(equipe, 'relacionamento')) "IDAluno" aid, coalesce(equipe, 'relacionamento') eq, em, por, canal, resultado, observacao, retorno, motivo_contato, motivo_aluno, origem
          from rel_contatos order by "IDAluno", coalesce(equipe, 'relacionamento'), em desc) z
    group by aid
  ),
  por_aluno as (
    select t.aid,
      sum(case t.nivel when 'urgente' then cfg.peso_urgente when 'alta' then cfg.peso_alta else cfg.peso_media end) prioridade,
      max(case t.nivel when 'urgente' then 3 when 'alta' then 2 else 1 end) nivel_max,
      jsonb_agg(jsonb_build_object('tipo', t.tipo, 'nivel', t.nivel, 'texto', t.texto, 'curso', t.cid, 'turma', t.tid, 'mat', t.mid, 'equipe', t.eq) order by case t.nivel when 'urgente' then 0 when 'alta' then 1 else 2 end) motivos,
      array_agg(distinct t.cid) filter (where t.cid is not null) cursos,
      array_agg(distinct t.tid) filter (where t.tid is not null) turmas,
      (select array_agg(mm.mid) from mat mm where mm.aid = t.aid) mats,
      (select array_agg(distinct mm.cat) from mat mm where mm.aid = t.aid) cats
    from todos2 t group by t.aid
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.aid, 'nome', a."NomeCompleto", 'email', a."Email",
    'tel', nullif(regexp_replace(coalesce(a."DDD Telefone",'') || coalesce(a."Telefone",''), '\D', '', 'g'), ''),
    'tel2', nullif(regexp_replace(coalesce(a."DDD Telefone 2",'') || coalesce(a."Telefone 2",''), '\D', '', 'g'), ''),
    'prioridade', p.prioridade, 'nivel', case p.nivel_max when 3 then 'urgente' when 2 then 'alta' else 'media' end,
    'motivos', p.motivos, 'cursos', p.cursos, 'turmas', p.turmas, 'mats', p.mats, 'categorias', p.cats,
    'ultimo', case when u.aid is null then null else jsonb_build_object('em', u.em, 'por', u.por, 'canal', u.canal, 'resultado', u.resultado, 'observacao', u.observacao, 'retorno', u.retorno, 'motivo_contato', u.motivo_contato, 'motivo_aluno', u.motivo_aluno, 'origem', u.origem, 'equipe', u.equipe) end
  , 'ultimos', ue.por_eq) order by p.prioridade desc, a."NomeCompleto"), '[]') into r
  from por_aluno p left join alunos a on a."IDAluno" = p.aid left join ult u on u.aid = p.aid left join ult_eq ue on ue.aid = p.aid;
  return r;
end $$;
revoke execute on function rel_quem_chamar() from anon, public;
grant execute on function rel_quem_chamar() to authenticated;

-- ---------- painel: contatos com o que aconteceu depois ----------
-- Para cada contato do período: categoria do curso, se voltou ao Moodle depois, se pagou alguma parcela vencida depois
-- e se houve cancelamento/trancamento da matrícula até 90 dias depois.
create or replace function rel_painel(de date, ate date) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not (select portal_tem('educacional.relacionamento')) then raise exception 'sem permissão'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', x.id, 'aluno', x."IDAluno", 'nome', a."NomeCompleto", 'mat', x.id_matricula, 'data', coalesce(x.data_contato, x.em::date), 'em', x.em,
    'por', x.por, 'canal', x.canal, 'resultado', x.resultado, 'motivo_aluno', x.motivo_aluno, 'motivos', x.motivos,
    'motivos_contato', coalesce(x.motivos_contato, case when x.motivo_contato is null then '{}'::text[] else string_to_array(x.motivo_contato, ', ') end),
    'retorno', x.retorno, 'origem', x.origem, 'equipe', x.equipe, 'cora_status', x.cora_status, 'obs', x.observacao,
    'curso', m."IDCurso", 'turma', m."IDTurma", 'categoria', cu."CategoriaCurso",
    'voltou_moodle', (e."UltimoAcesso" is not null and e."UltimoAcesso" > coalesce(x.data_contato, x.em::date)),
    'pagou', exists (select 1 from titulos_financeiros t where t."IDAluno" = x."IDAluno" and t."DataRecebimento" > coalesce(x.data_contato, x.em::date)
                       and t."DataVencimento" <= coalesce(x.data_contato, x.em::date)),
    'saiu', (select mv."TipoMovimentacao" from movimentacoes mv where mv."Matricula" = x.id_matricula and mv."TipoMovimentacao" in ('Cancelamento','Trancamento')
               and mv."DataSolicitacao"::date between coalesce(x.data_contato, x.em::date) and coalesce(x.data_contato, x.em::date) + 90 limit 1)
  ) order by x.em desc), '[]') into r
  from rel_contatos x
  left join alunos a on a."IDAluno" = x."IDAluno"
  left join matriculas m on m."IDMatrícula" = x.id_matricula
  left join cursos cu on cu."IDCurso" = m."IDCurso"
  left join engajamento_moodle e on e."IDMatrícula" = x.id_matricula
  where coalesce(x.data_contato, x.em::date) between de and ate;
  return r;
end $$;
revoke execute on function rel_painel(date, date) from anon, public;
grant execute on function rel_painel(date, date) to authenticated;

-- ---------- permissões nos grupos do Educacional ----------
update portal_grupos set permissoes = (select array_agg(distinct p) from unnest(permissoes || array['educacional.relacionamento','educacional.relacionamento_criterios']) p)
where id in ('educacional','pedagogico');
