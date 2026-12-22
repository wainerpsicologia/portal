-- =====================================================================
-- Educacional › Novos › Andamento das solicitações
-- Junta, por solicitação, o que cada etapa já registrou no Cora Wainer:
--   matrícula  · contrato financeiro, acesso no Moodle, e-mail de boas-vindas,
--                contrato assinado (ZapSign) e documentação (Pós/Especialização)
--   movimentação · pedidos de cora_mov_pedidos (matrícula, tarefa do financeiro,
--                Pipedrive, Sophia)
--   venda parada · erros pendentes da central de vendas (erros_automacoes)
--   turma      · turmas novas ou começando: produto à venda, coorte do Moodle,
--                cronograma e aulas no calendário
-- Prazos de cada etapa em cora_andamento_prazos (editáveis por educacional.configuracoes).
-- Etapas feitas à mão ficam em cora_andamento_marcas (RPC cora_andamento_marcar).
-- =====================================================================

alter table public.turmas add column if not exists criado_em timestamptz;
alter table public.turmas alter column criado_em set default now();

create table if not exists public.cora_andamento_prazos (
  etapa text primary key,
  tipo text not null,            -- matricula, movimentacao, turma, venda
  nome text not null,
  horas integer not null default 24,
  referencia text not null default 'depois' check (referencia in ('depois', 'antes')), -- depois do pedido / antes do início da turma
  ativo boolean not null default true,
  ordem integer not null default 0,
  explicacao text,
  atualizado_por text,
  atualizado_em timestamptz default now()
);
alter table public.cora_andamento_prazos enable row level security;
drop policy if exists andamento_prazos_ver on public.cora_andamento_prazos;
create policy andamento_prazos_ver on public.cora_andamento_prazos for select to authenticated
  using ((select portal_tem('educacional.novos')) or (select portal_tem('educacional.configuracoes')));
drop policy if exists andamento_prazos_editar on public.cora_andamento_prazos;
create policy andamento_prazos_editar on public.cora_andamento_prazos for update to authenticated
  using ((select portal_tem('educacional.configuracoes'))) with check ((select portal_tem('educacional.configuracoes')));
grant select, update on public.cora_andamento_prazos to authenticated;

insert into public.cora_andamento_prazos (etapa, tipo, nome, horas, referencia, ordem, explicacao) values
 ('central',          'matricula',    'Central de vendas',       0,   'depois', 1,  'Erro pendente da central de vendas para o aluno'),
 ('matricula',        'matricula',    'Matrícula',               0,   'depois', 2,  'Matrícula registrada no Cora Wainer'),
 ('contrato',         'matricula',    'Contrato financeiro',     24,  'depois', 3,  'Contrato financeiro criado pela central de vendas ou pela Hotmart'),
 ('moodle',           'matricula',    'Acesso no Moodle',        24,  'depois', 4,  'Liberação do aluno no Moodle (cursos com sala ou coorte no Mapeamento)'),
 ('email',            'matricula',    'E-mail de boas-vindas',   48,  'depois', 5,  'E-mail de liberação enviado (cursos com modelo de e-mail no Mapeamento)'),
 ('assinatura',       'matricula',    'Contrato assinado',       168, 'depois', 6,  'Contrato enviado pelo ZapSign e assinado pelo aluno'),
 ('documentacao',     'matricula',    'Documentação',            720, 'depois', 7,  'Documentos da Pós aprovados no Moodle'),
 ('mov_registro',     'movimentacao', 'Registrada',              0,   'depois', 1,  'Pedido registrado no Cora Wainer'),
 ('mov_cora',         'movimentacao', 'Matrícula atualizada',    1,   'depois', 2,  'Movimentação aplicada na matrícula'),
 ('mov_tarefa',       'movimentacao', 'Tarefa do financeiro',    24,  'depois', 3,  'Tarefa criada para o financeiro'),
 ('mov_pipedrive',    'movimentacao', 'Pipedrive',               24,  'depois', 4,  'Negócio atualizado no Pipedrive (automático ou à mão)'),
 ('mov_sophia',       'movimentacao', 'Sophia atualizado',       120, 'depois', 5,  'Situação lançada no Sophia'),
 ('venda',            'venda',        'Venda',                   0,   'depois', 1,  'Negócio ganho ou venda da Hotmart'),
 ('venda_central',    'venda',        'Aluno e matrícula',       0,   'depois', 2,  'A central de vendas parou antes de criar o aluno ou a matrícula'),
 ('turma',            'turma',        'Turma criada',            0,   'depois', 1,  'Turma cadastrada no Cora Wainer'),
 ('turma_produto',    'turma',        'Produto à venda',         720, 'antes',  2,  'Linha ativa no Mapeamento das integrações (dias antes do início)'),
 ('turma_moodle',     'turma',        'Coorte no Moodle',        720, 'antes',  3,  'Coorte do Moodle ligada à turma no Mapeamento'),
 ('turma_cronograma', 'turma',        'Cronograma',              720, 'antes',  4,  'Disciplinas da turma no cronograma'),
 ('turma_calendario', 'turma',        'Aulas no calendário',     360, 'antes',  5,  'Eventos da turma no Calendário educacional')
on conflict (etapa) do nothing;

create index if not exists erros_automacoes_idaluno_idx on public.erros_automacoes ("IDAluno");
create index if not exists matriculas_dataentrada_idx on public.matriculas ("DataEntrada");

create table if not exists public.cora_andamento_marcas (
  tipo text not null,
  ref text not null,
  etapa text not null,
  por text,
  em timestamptz not null default now(),
  obs text,
  primary key (tipo, ref, etapa)
);
alter table public.cora_andamento_marcas enable row level security;
drop policy if exists andamento_marcas_ver on public.cora_andamento_marcas;
create policy andamento_marcas_ver on public.cora_andamento_marcas for select to authenticated
  using ((select portal_tem('educacional.novos')));
grant select on public.cora_andamento_marcas to authenticated;

-- Monta uma etapa: aplica prazo (atrasada), marca manual e esconde etapas desligadas.
create or replace function public.cora_and_passo(p_k text, p_st text, p_em timestamptz, p_msg text, p_base timestamptz, p_marcas jsonb)
returns jsonb
language sql stable
set search_path = public
as $$
  select case
    when p_st is null or z.etapa is null or not z.ativo then null
    when p_st in ('pe', 'er', 'sr') and p_marcas ? p_k then
      jsonb_build_object('k', p_k, 'n', z.nome, 'st', 'ok', 'em', p_marcas->p_k->>'em',
                         'msg', 'feito à mão por ' || coalesce(p_marcas->p_k->>'por', '?') || coalesce(' · ' || nullif(p_marcas->p_k->>'obs', ''), ''), 'mao', true)
    else jsonb_build_object('k', p_k, 'n', z.nome, 'em', p_em, 'msg', p_msg,
      'st', case when p_st = 'pe' and p_base is not null and now() > z.lim then 'at' else p_st end,
      'prazo', case when p_st = 'pe' and p_base is not null then z.lim end)
  end
  from (select 1) d
  left join lateral (select pz.*, case when pz.referencia = 'antes' then p_base - make_interval(hours => pz.horas)
                                       else p_base + make_interval(hours => pz.horas) end lim
                     from cora_andamento_prazos pz where pz.etapa = p_k) z on true
$$;
revoke execute on function public.cora_and_passo(text, text, timestamptz, text, timestamptz, jsonb) from public, anon, authenticated;

-- Lê o JSON que a central grava na matrícula (INTEGRACAO_CORA {...}) sem quebrar se vier cortado
create or replace function public.cora_json_seguro(p text)
returns jsonb language plpgsql immutable set search_path = public as $$
begin
  if p is null or p = '' then return null; end if;
  return p::jsonb;
exception when others then return null;
end $$;
revoke execute on function public.cora_json_seguro(text) from public, anon, authenticated;

create or replace function public.cora_andamento(p_dias integer default 30)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
  v_dias integer := least(greatest(coalesce(p_dias, 30), 1), 120);
  v_desde date := (now() at time zone 'America/Sao_Paulo')::date - v_dias;
  v_out jsonb;
begin
  if not (select portal_tem('educacional.novos')) then raise exception 'Sem permissão para o andamento das solicitações.'; end if;

  with
  rd_cursos as (select distinct id_curso from rd_sync_cora_alunos where atualizado_em > now() - interval '30 days'),
  integ as (   -- o que o Mapeamento diz de cada curso
    select c.idc,
           bool_or(coalesce(i.dados->>'IDMoodle', '') <> '' or coalesce(i.dados->>'IDCoortesMoodle', '') <> '') moodle,
           max(nullif(i.dados->>'IDModeloEmailLiberacao', '')) modelo,
           array_agg(distinct co::integer) filter (where co ~ '^\d+$') coortes,
           max(nullif(i.dados->>'EtiquetaGanhoBot', '')) bot_tag
    from cora_integracoes i
    cross join lateral unnest(array_remove(regexp_split_to_array(btrim(coalesce(i.dados->>'IDCurso', '')), '\s*[,;]\s*'), '')) c(idc)
    left join lateral unnest(regexp_split_to_array(btrim(coalesce(i.dados->>'IDCoortesMoodle', '')), '\s*[,;]\s*')) co on true
    group by c.idc
  ),
  mats as (
    select m."IDMatrícula" idm, m."IDAluno" ida, m."IDCurso" idc, m."IDTurma" idt, m."DataEntrada" de,
           m."StatusMatricula" stm, coalesce(m."ResponsavelCadastro", '') resp, m."MatriculaAnterior" ant,
           a."NomeCompleto" nome, coalesce(c."NomeCurto", c."NomeCurso", m."IDCurso") ncurso, c."CategoriaCurso" cat,
           coalesce(t."NomeExibicao", t."NomeTurma") nturma,
           lower(btrim(coalesce(a."Email", ''))) em, lower(btrim(coalesce(a."EmailMoodle", ''))) emm, case when a."IDMoodleUsuario" ~ '^\d{1,9}$' then a."IDMoodleUsuario"::integer end idmu_n,
           coalesce(m."Observacoes", '') ~ '"moodle_pendente":\s*true' moodle_pend,
           cora_json_seguro(substring(coalesce(m."Observacoes", '') from 'INTEGRACAO_CORA\s*(\{.*\})')) ic,
           ((m."DataEntrada" + 1)::timestamp at time zone 'America/Sao_Paulo') base
    from matriculas m
    left join alunos a on a."IDAluno" = m."IDAluno"
    left join cursos c on c."IDCurso" = m."IDCurso"
    left join turmas t on t."IDTurma" = m."IDTurma"
    where m."DataEntrada" >= v_desde
  ),
  mats2 as (   -- o que vale para a matrícula: a linha do Mapeamento que a central usou; sem ela, o curso
    select m.*,
      case when m.ic is not null then coalesce(m.ic->>'moodle', '') <> '' or coalesce(m.ic->>'coortes', '') <> '' else ig.moodle end moodle,
      coalesce((select nullif(ii.dados->>'IDModeloEmailLiberacao', '') from cora_integracoes ii where ii.id = m.ic->>'integracao' limit 1), ig.modelo) modelo,
      coalesce((select array_agg(x::integer) from regexp_split_to_table(coalesce(m.ic->>'coortes', ''), '\s*[,;]\s*') x where x ~ '^\d+$'), ig.coortes) coortes,
      ig.bot_tag
    from mats m
    left join integ ig on ig.idc = m.idc
  ),
  mat_base as (
    select m.*,
      ct."IDContrato" idct, ct.created_at ct_em, ct."IDDocumentoContrato" zap_doc, ct."DataContratoAssinado" zap_em,
      coalesce(ct."ConsultorVenda", '') consultor, coalesce(ct."OrigemContrato", nullif(m.resp, '')) via,
      lb.status lb_st, lb.motivo lb_msg, lb.atualizado_em lb_em, lb.cora_status lb_cora, lb.cora_id_matricula lb_idm,
      en.status en_st, en.observacoes en_msg, coalesce(en.enviado_em, en.atualizado_em) en_em,
      dc."StatusDoc" doc_st, dc."DataAvaliacao" doc_em,
      er.msgs er_msgs,
      (m.coortes is not null and exists (
         select 1 from moodle_usuarios u join moodle_coorte_membros cm on cm.usuario_id = u.id
         where cm.coorte_id = any (m.coortes)
           and (lower(u.email) in (m.em, m.emm) or u.id = m.idmu_n))) na_coorte,
      coalesce((select jsonb_object_agg(mk.etapa, jsonb_build_object('por', mk.por, 'em', mk.em, 'obs', mk.obs))
                from cora_andamento_marcas mk where mk.tipo = 'matricula' and mk.ref = m.idm), '{}'::jsonb) marcas
    from mats2 m
    left join lateral (select * from contratos_financeiros x where x."IDMatrícula" = m.idm order by x.created_at desc limit 1) ct on true
    left join lateral (select * from moodle_liberacoes x
                       where x.cora_id_matricula = m.idm
                          or (x.id_curso = m.idc and (coalesce(x.cora_id_aluno, x.id_aluno) = m.ida or (m.em <> '' and lower(x.email_aluno) in (m.em, m.emm))))
                       order by (x.status in ('Inserido', 'Já tinha acesso')) desc, x.atualizado_em desc limit 1) lb on true
    left join lateral (select * from envios_email x
                       where m.em <> '' and lower(x.email_aluno) in (m.em, m.emm)
                         and (x.id_curso = m.idc or (x.id_curso is null and x.id_modelo = m.modelo))
                         and x.id_modelo in (select id_modelo from modelos_email where finalidade = 'Liberação de acesso')
                       order by (x.status = 'Enviado') desc, x.criado_em desc limit 1) en on true
    left join lateral (select * from documentacao_moodle x where x."IDMatrícula" = m.idm
                       order by (x."StatusDoc" = 'Aprovado') desc, x.updated_at desc limit 1) dc on true
    left join lateral (select string_agg(distinct coalesce(nullif(x."Mensagem", ''), x."Status"), ' · ') msgs
                       from erros_automacoes x
                       where x."IDAluno" = m.ida and coalesce(x."Tratamento", '') = 'PENDENTE'
                         and x."Fluxo" ilike 'CORA · Alunos e matrículas%'
                         and x."Status" not like 'PROCESSAMENTO%' and x."Status" not like 'TESTE%'
                         and x."DataHora" >= m.base - interval '4 days') er on true
  ),
  mat_orig as (
    select b.*,
      case when b.ant is not null and b.ant <> '' then 'transferencia'
           when b.resp ilike 'cora wainer%' or b.resp ilike 'cadastro manual%' then 'manual'
           when b.idct is null and b.lb_idm = b.idm and b.lb_cora = 'Matrícula criada' then 'liberacao'
           else 'venda' end origem
    from mat_base b
  ),
  mat_dados as (
    select o.*,
      -- Acesso no Moodle: ok com registro da liberação ou aluno dentro da coorte do curso;
      -- sr = nenhum fluxo registra a liberação dessa origem (não dá para confirmar daqui)
      case when not coalesce(o.moodle, false) and not (coalesce(o.lb_st, '') in ('Inserido', 'Já tinha acesso') or o.na_coorte) then null
           when o.lb_st in ('Inserido', 'Já tinha acesso') or o.na_coorte then 'ok'
           when o.lb_st = 'Falhou' then 'er'
           when o.lb_st is not null or o.origem = 'manual' or o.moodle_pend then 'pe'
           when o.coortes is not null and coalesce(o.cat, '') in ('Pós-Graduação', 'Especialização', 'Formação', 'Aperfeiçoamento') then 'pe'
           else 'sr' end mo_st0
    from mat_orig o
  ),
  mat_dados2 as (   -- conferências pedidas pelo botão Verificar (Moodle e Gmail)
    select d0.*,
      case when d0.mo_st0 in ('sr', 'pe') and vm.status = 'feito'
           then case when vm.ok then 'ok' when not coalesce((vm.resultado->>'achou')::boolean, true) then 'er' else 'pe' end
           else d0.mo_st0 end mo_st,
      case when d0.mo_st0 not in ('sr', 'pe') then null
           when vm.status in ('pendente', 'processando') then 'conferindo no Moodle…'
           when vm.status = 'feito' then vm.msg || ' (conferido em ' || to_char(vm.feito_em at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI') || ')'
           when vm.status = 'erro' then 'não deu para conferir no Moodle: ' || coalesce(vm.msg, '') end vm_msg,
      vm.feito_em vm_em,
      case when d0.en_st is null and ve.status = 'feito' then case when ve.ok then 'ok' else 'pe' end end ve_st,
      case when d0.en_st is not null then null
           when ve.status in ('pendente', 'processando') then 'conferindo no Gmail…'
           when ve.status = 'feito' then ve.msg || ' (conferido em ' || to_char(ve.feito_em at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI') || ')'
           when ve.status = 'erro' then 'não deu para conferir no Gmail: ' || coalesce(ve.msg, '') end ve_msg,
      coalesce((ve.resultado->>'data')::timestamptz, ve.feito_em) ve_em
    from mat_dados d0
    left join lateral (select * from cora_andamento_verif x where x.ref = d0.idm and x.etapa = 'moodle' order by x.pedido_em desc limit 1) vm on true
    left join lateral (select * from cora_andamento_verif x where x.ref = d0.idm and x.etapa = 'email' order by x.pedido_em desc limit 1) ve on true
  ),
  mat_dados3 as (   -- BotConversa e RD Station
    select d2.*,
      rd.resultado rd_res, rd.tag_rd rd_tag, rd.detalhe rd_det, rd.atualizado_em rd_em,
      (d2.idc in (select id_curso from rd_cursos)) rd_escopo,
      bp.status bp_st, bp.updated_at bp_em,
      vb.status vb_status, vb.ok vb_ok, vb.msg vb_msg, vb.feito_em vb_em, vb.resultado vb_res
    from mat_dados2 d2
    left join lateral (select * from rd_sync_cora_alunos r where r.id_aluno = d2.ida and r.id_curso = d2.idc order by r.atualizado_em desc limit 1) rd on true
    left join lateral (select b.status, b.updated_at from bot_etiquetas_plano b where d2.bot_tag is not null and b."IDAluno" = d2.ida and b.status like '%aplicado'
                         and b.updated_at >= d2.de and coalesce(b.adicionar, '') ilike '%' || d2.bot_tag || '%' order by b.updated_at desc limit 1) bp on true
    left join lateral (select * from cora_andamento_verif x where x.ref = d2.idm and x.etapa = 'bot' order by x.pedido_em desc limit 1) vb on true
  ),
  itens_mat as (
    select jsonb_build_object(
      'tipo', 'matricula', 'sub', d.origem, 'ref', d.idm, 'aluno', d.ida,
      'titulo', coalesce(d.nome, d.ida) || ' · ' || d.ncurso || coalesce(' · ' || d.nturma, ''),
      'quando', d.de, 'quem', nullif(d.consultor, ''), 'via', d.via, 'status_matricula', d.stm,
      'central_diag', case when d.er_msgs is not null then (select cora_venda_diagnostico(x."Status", x."Detalhes", x."TituloNegocio", x."IDAluno", x."IDNegocio", x."Mensagem")
                                     || jsonb_build_object('status', x."Status", 'neg', x."IDNegocio", 'link', x."LinkNegocio", 'notas', nullif(x."Observacoes", ''))
                                     from erros_automacoes x where x."IDAluno" = d.ida and coalesce(x."Tratamento", '') = 'PENDENTE'
                                       and x."Fluxo" ilike 'CORA · Alunos e matrículas%' and x."Status" not like 'PROCESSAMENTO%' and x."Status" not like 'TESTE%'
                                     order by x."DataHora" desc limit 1) end,
      'etapas', (select jsonb_agg(e) from unnest(array[
         cora_and_passo('central', case when d.er_msgs is not null then 'er' end, null, d.er_msgs, d.base, d.marcas),
         cora_and_passo('aluno', case when d.nome is not null then 'ok' else 'er' end, null,
                        case when d.nome is null then 'aluno não encontrado no cadastro do CORA' else 'cadastro ' || d.ida end, d.base, d.marcas),
         cora_and_passo('matricula', 'ok', d.de::timestamp at time zone 'America/Sao_Paulo', null, d.base, d.marcas),
         cora_and_passo('contrato', case when d.idct is not null then 'ok' when d.origem in ('manual', 'transferencia', 'liberacao') then null else 'pe' end,
                        d.ct_em, case when d.idct is not null then null
                                      when d.origem = 'liberacao' then 'matrícula criada pela liberação do Moodle; o contrato não é ligado sozinho'
                                      else 'a central ainda não criou o contrato' end, d.base, d.marcas),
         cora_and_passo('moodle', d.mo_st,
                        case when d.mo_st = 'ok' then coalesce(d.lb_em, d.vm_em) end,
                        case when d.vm_msg is not null then d.vm_msg
                             when d.mo_st = 'ok' and d.lb_st is null then 'aluno está na coorte do curso'
                             when d.lb_st = 'Falhou' then coalesce(d.lb_msg, 'a liberação falhou')
                             when d.mo_st = 'pe' and d.origem = 'manual' and d.lb_st is null then 'liberar à mão (matrícula criada sem venda)'
                             when d.mo_st = 'pe' and d.lb_st is null and d.moodle_pend then 'a central marcou o Moodle como pendente'
                             when d.mo_st = 'pe' and d.lb_st is null then 'aluno ainda fora da coorte do curso'
                             when d.mo_st = 'pe' then d.lb_st
                             when d.mo_st = 'sr' then 'nenhum fluxo registrou a liberação' end, d.base, d.marcas),
         cora_and_passo('email', case when d.modelo is null then null when d.en_st = 'Enviado' then 'ok' when d.ve_st is not null then d.ve_st
                                      when d.en_st is not null then 'er'
                                      when d.mo_st in ('ok', 'pe') or d.origem = 'manual' then 'pe' else 'sr' end,
                        case when d.en_st = 'Enviado' then d.en_em when d.ve_st = 'ok' then d.ve_em end,
                        case when d.en_st is null and d.ve_msg is not null then d.ve_msg
                             when d.en_st is not null and d.en_st <> 'Enviado' then coalesce(d.en_msg, d.en_st)
                             when d.en_st is null and d.mo_st = 'pe' then 'espera o acesso ao Moodle'
                             when d.en_st is null and d.mo_st = 'ok' then 'acesso liberado, e-mail não registrado'
                             when d.en_st is null then 'nenhum envio registrado' end,
                        d.base, d.marcas),
         cora_and_passo('bot', case when d.bot_tag is null then null
                                    when d.vb_status = 'feito' then case when d.vb_ok then 'ok' when coalesce((d.vb_res->>'achou')::boolean, true) then 'pe' else 'er' end
                                    when d.bp_st is not null then 'ok' else 'sr' end,
                        coalesce(case when d.vb_status = 'feito' and d.vb_ok then d.vb_em end, d.bp_em),
                        case when d.vb_status in ('pendente', 'processando') then 'conferindo no BotConversa…'
                             when d.vb_status = 'feito' then d.vb_msg || ' (conferido em ' || to_char(d.vb_em at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI') || ')'
                             when d.vb_status = 'erro' then 'não deu para conferir no BotConversa: ' || coalesce(d.vb_msg, '')
                             when d.bp_st is not null then 'etiqueta ' || d.bot_tag
                             else 'etiqueta ' || d.bot_tag || ': nenhum fluxo aplica sozinho hoje' end, d.base, d.marcas),
         cora_and_passo('rd', case when not d.rd_escopo then null
                                   when d.rd_res is null and d.stm not in ('Ativa', 'Concluída') then null
                                   when d.rd_res = 'enviado' then 'ok' when d.rd_res is not null then 'er' else 'pe' end,
                        d.rd_em, case when d.rd_res = 'enviado' then 'tag ' || coalesce(d.rd_tag, '')
                                      when d.rd_res = 'sem_email' then 'aluno sem e-mail: não foi para o RD'
                                      when d.rd_res is not null then coalesce(left(d.rd_det::text, 200), d.rd_res)
                                      else 'ainda não foi para o RD (o fluxo roda a cada 2 horas)' end, d.base, d.marcas),
         cora_and_passo('assinatura', case when d.zap_doc is null then null when d.zap_em is not null then 'ok' else 'pe' end,
                        d.zap_em, case when d.zap_em is null then 'enviado, falta o aluno assinar' end, d.base, d.marcas),
         cora_and_passo('documentacao', case when coalesce(d.cat, '') not in ('Pós-Graduação', 'Especialização') then null
                                             when d.doc_st = 'Aprovado' then 'ok'
                                             when d.doc_st in ('Erro na leitura', 'Necessita ajustes', 'Sem ID Moodle', 'Fora da coorte da turma') then 'er'
                                             else 'pe' end,
                        case when d.doc_st = 'Aprovado' then d.doc_em::timestamp at time zone 'America/Sao_Paulo' end,
                        case when d.doc_st is distinct from 'Aprovado' then coalesce(d.doc_st, 'ainda não enviou') end, d.base, d.marcas)
      ]) e where e is not null)
    ) item
    from mat_dados3 d
  ),
  itens_mov as (
    select jsonb_build_object(
      'tipo', 'movimentacao', 'sub', p.tipo, 'ref', p.id::text, 'aluno', p.id_aluno,
      'titulo', coalesce(p.nome_aluno, p.id_aluno) || ' · ' || p.tipo || ' · ' || coalesce(c."NomeCurto", c."NomeCurso", p.id_curso, '')
                || coalesce(' · ' || coalesce(t."NomeExibicao", t."NomeTurma"), ''),
      'quando', p.criado_em, 'quem', coalesce((select nullif(u.nome, '') from portal_usuarios u where u.email = p.criado_por), p.criado_por), 'a_pedido', p.a_pedido, 'situacao_pedido', p.situacao, 'matricula', p.id_matricula,
      'etapas', (select jsonb_agg(e) from unnest(array[
         cora_and_passo('mov_registro', 'ok', p.criado_em, null, p.criado_em, mk.marcas),
         cora_and_passo('mov_cora', case when (p.etapas->'cora'->>'ok')::boolean then 'ok' when p.erro is not null then 'er' else 'pe' end,
                        case when (p.etapas->'cora'->>'ok')::boolean then coalesce((p.etapas->'cora'->>'em')::timestamptz, p.criado_em) end,
                        case when (p.etapas->'cora'->>'ok')::boolean then nullif(p.id_mat_nova, '') else coalesce(p.erro, p.etapas->'cora'->>'msg') end,
                        p.criado_em, mk.marcas),
         cora_and_passo('mov_tarefa', case when not coalesce(p.avisar_financeiro, true) then null
                                           when (p.etapas->'tarefa'->>'ok')::boolean then 'ok'
                                           when p.etapas->'tarefa' ? 'ok' then 'er' else 'pe' end,
                        case when (p.etapas->'tarefa'->>'ok')::boolean then coalesce((p.etapas->'tarefa'->>'em')::timestamptz, p.criado_em) end,
                        p.etapas->'tarefa'->>'msg', p.criado_em, mk.marcas),
         cora_and_passo('mov_pipedrive', case when (p.etapas->'pipedrive'->>'ok')::boolean then 'ok'
                                              when coalesce(p.etapas->'pipedrive'->>'msg', '') ilike '%desligada%' then 'pe'
                                              when p.etapas->'pipedrive' ? 'ok' then 'er' else 'pe' end,
                        case when (p.etapas->'pipedrive'->>'ok')::boolean then coalesce((p.etapas->'pipedrive'->>'em')::timestamptz, p.criado_em) end,
                        case when coalesce(p.etapas->'pipedrive'->>'msg', '') ilike '%desligada%' then 'atualizar o negócio à mão'
                             else p.etapas->'pipedrive'->>'msg' end, p.criado_em, mk.marcas),
         cora_and_passo('mov_moodle', case when p.tipo <> 'Cancelamento' then null
                                           when vmm.status = 'feito' then case when coalesce(vmm.ok, false) then 'pe' else 'ok' end
                                           else 'sr' end,
                        case when vmm.status = 'feito' and not coalesce(vmm.ok, false) then vmm.feito_em end,
                        case when vmm.status in ('pendente', 'processando') then 'conferindo no Moodle…'
                             when vmm.status = 'feito' and coalesce(vmm.ok, false) then 'o aluno ainda está no curso do Moodle: retire o acesso (conferido em ' || to_char(vmm.feito_em at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI') || ')'
                             when vmm.status = 'feito' then 'sem acesso ao curso no Moodle (conferido em ' || to_char(vmm.feito_em at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI') || ')'
                             when vmm.status = 'erro' then 'não deu para conferir no Moodle: ' || coalesce(vmm.msg, '')
                             else 'retirar o acesso no Moodle e clicar em Verificar' end, p.criado_em, mk.marcas),
         cora_and_passo('mov_sophia', case when coalesce(p.sophia_ok, false) then 'ok' else 'pe' end,
                        p.sophia_em, case when coalesce(p.sophia_ok, false) then 'por ' || p.sophia_por end, p.criado_em, mk.marcas)
      ]) e where e is not null)
    ) item
    from cora_mov_pedidos p
    left join cursos c on c."IDCurso" = p.id_curso
    left join turmas t on t."IDTurma" = p.id_turma
    cross join lateral (select coalesce(jsonb_object_agg(x.etapa, jsonb_build_object('por', x.por, 'em', x.em, 'obs', x.obs)), '{}'::jsonb) marcas
                        from cora_andamento_marcas x where x.tipo = 'movimentacao' and x.ref = p.id::text) mk
    left join lateral (select * from cora_andamento_verif v where v.ref = 'mov:' || p.id and v.etapa = 'moodle_saida' order by v.pedido_em desc limit 1) vmm on true
    where p.criado_em >= v_desde and coalesce(p.situacao, '') not in ('Cancelado', 'Cancelada')
  ),
  itens_venda as (
    select jsonb_build_object(
      'tipo', 'venda', 'sub', 'parada', 'ref', coalesce(nullif(v.neg, ''), v.titulo), 'aluno', v.ida,
      'titulo', coalesce(nullif(v.titulo, ''), 'Negócio ' || v.neg), 'quando', v.primeiro, 'link', v.link, 'status_erro', v.status,
      'diag', cora_venda_diagnostico(v.status, v.det, v.titulo, v.ida, v.neg, v.msg),
      'notas', nullif(v.obs, ''),
      'reprocesso', (select jsonb_build_object('status', r.status, 'em', coalesce(r.feito_em, r.pedido_em), 'erro', r.erro)
                     from cora_reprocessar r where r.id_negocio = v.neg order by r.pedido_em desc limit 1),
      'etapas', jsonb_build_array(
         jsonb_build_object('k', 'venda', 'n', 'Venda', 'st', 'ok', 'em', v.primeiro),
         jsonb_build_object('k', 'venda_central', 'n', 'Aluno e matrícula', 'st', 'er', 'msg', v.msg, 'em', v.ultimo))
    ) item
    from (
      select e."IDNegocio" neg, max(e."TituloNegocio") titulo, max(nullif(e."IDAluno", '')) ida, min(e."DataHora") primeiro, max(e."DataHora") ultimo,
             (array_agg(e."LinkNegocio" order by e."DataHora" desc))[1] link,
             (array_agg(e."Status" order by e."DataHora" desc))[1] status,
             (array_agg(e."Detalhes" order by e."DataHora" desc))[1] det,
             (array_agg(e."Observacoes" order by e."DataHora" desc))[1] obs,
             (array_agg(coalesce(nullif(e."Mensagem", ''), e."Status") order by e."DataHora" desc))[1] msg
      from erros_automacoes e
      where coalesce(e."Tratamento", '') = 'PENDENTE' and e."DataHora" >= v_desde
        and e."Status" not like 'PROCESSAMENTO%' and e."Status" not like 'TESTE%'
        and e."Fluxo" ilike 'CORA · Alunos e matrículas%'
        and not exists (select 1 from mats m where m.ida = e."IDAluno")
        and not exists (select 1 from erros_automacoes z where coalesce(e."IDNegocio", '') <> '' and z."IDNegocio" = e."IDNegocio"
                          and z."Status" like 'PROCESSAMENTO_CONCLUIDO%' and z."DataHora" > e."DataHora")
      group by e."IDNegocio", case when coalesce(e."IDNegocio", '') = '' then e."IDErro" end
    ) v
  ),
  turmas_alvo as (
    select t.*, coalesce(c."NomeCurto", c."NomeCurso", t."IDCurso") ncurso,
           (t."DataInicio"::timestamp at time zone 'America/Sao_Paulo') base
    from turmas t left join cursos c on c."IDCurso" = t."IDCurso"
    where coalesce(t."SituacaoTurma", '') not ilike any (array['encerrad%', 'cancelad%', 'inativ%'])
      and (t.criado_em >= v_desde
           or t."DataInicio" between (now() at time zone 'America/Sao_Paulo')::date - 7 and (now() at time zone 'America/Sao_Paulo')::date + 60)
  ),
  itens_turma as (
    select jsonb_build_object(
      'tipo', 'turma', 'sub', case when t.criado_em >= v_desde then 'nova' else 'comecando' end, 'ref', t."IDTurma",
      'curso', t."IDCurso", 'titulo', t.ncurso || ' · ' || coalesce(t."NomeExibicao", t."NomeTurma", t."IDTurma"),
      'quando', coalesce(t.criado_em, t.updated_at), 'inicio', t."DataInicio",
      'etapas', (select jsonb_agg(e) from unnest(array[
         cora_and_passo('turma', 'ok', t.criado_em, null, null, mk.marcas),
         cora_and_passo('turma_produto', case when ig.ativas > 0 then 'ok' else 'pe' end, null,
                        case when ig.linhas = 0 then 'sem linha no Mapeamento' when ig.ativas = 0 then 'linha do Mapeamento inativa' end, t.base, mk.marcas),
         cora_and_passo('turma_moodle', case when ig.coorte then 'ok' else 'pe' end, null,
                        case when not ig.coorte then 'sem coorte ligada no Mapeamento' end, t.base, mk.marcas),
         cora_and_passo('turma_cronograma', case when cr.n > 0 then 'ok' else 'pe' end, null,
                        case when cr.n > 0 then cr.n || ' disciplinas' else 'nenhuma disciplina' end, t.base, mk.marcas),
         cora_and_passo('turma_calendario', case when ca.n > 0 then 'ok' else 'pe' end, null,
                        case when ca.n > 0 then ca.n || ' eventos' else 'nenhum evento' end, t.base, mk.marcas)
      ]) e where e is not null)
    ) item
    from turmas_alvo t
    cross join lateral (select count(*) linhas, count(*) filter (where i.ativo) ativas,
                               coalesce(bool_or(coalesce(i.dados->>'IDCoortesMoodle', '') <> ''), false) coorte
                        from cora_integracoes i
                        where t."IDTurma" = any (array_remove(regexp_split_to_array(btrim(coalesce(i.dados->>'IDTurma', '')), '\s*[,;]\s*'), ''))) ig
    cross join lateral (select count(*) n from cronogramas x where x."IDTurma" = t."IDTurma") cr
    cross join lateral (select count(*) n from cora_calendario x
                        where x."IDTurma" = t."IDTurma" or coalesce(x."IDTurmasVinculadas", '') ilike '%' || t."IDTurma" || '%') ca
    cross join lateral (select coalesce(jsonb_object_agg(x.etapa, jsonb_build_object('por', x.por, 'em', x.em, 'obs', x.obs)), '{}'::jsonb) marcas
                        from cora_andamento_marcas x where x.tipo = 'turma' and x.ref = t."IDTurma") mk
  ),
  todos as (
    select item from itens_mat union all select item from itens_mov
    union all select item from itens_venda union all select item from itens_turma
  )
  select coalesce(jsonb_agg(
           x.item || jsonb_build_object('situacao',
             case when x.item->'etapas' @> '[{"st":"er"}]' then 'er'
                  when x.item->'etapas' @> '[{"st":"at"}]' then 'at'
                  when x.item->'etapas' @> '[{"st":"pe"}]' then 'pe'
                  when x.item->'etapas' @> '[{"st":"sr"}]' then 'sr' else 'ok' end)
           order by x.item->>'quando' desc), '[]'::jsonb)
    into v_out from todos x;

  return jsonb_build_object('desde', v_desde, 'gerado', now(), 'itens', v_out,
    'pode_marcar', (select portal_tem('educacional.novos')),
    'pode_prazos', (select portal_tem('educacional.configuracoes')));
end $$;
revoke execute on function public.cora_andamento(integer) from public, anon;
grant execute on function public.cora_andamento(integer) to authenticated;

-- Marcar (ou desmarcar) uma etapa feita à mão: Pipedrive atualizado, Moodle liberado, Sophia lançado…
create or replace function public.cora_andamento_marcar(p_tipo text, p_ref text, p_etapa text, p_obs text default null, p_desfazer boolean default false)
returns void
language plpgsql security definer
set search_path = public
as $$
declare v_nome text;
begin
  if not (select portal_tem('educacional.novos')) then raise exception 'Sem permissão para marcar etapas.'; end if;
  if p_tipo not in ('matricula', 'movimentacao', 'turma') then raise exception 'Tipo inválido.'; end if;
  if not exists (select 1 from cora_andamento_prazos where etapa = p_etapa and tipo = p_tipo) then raise exception 'Etapa inválida.'; end if;
  if p_desfazer then
    delete from cora_andamento_marcas where tipo = p_tipo and ref = p_ref and etapa = p_etapa;
    return;
  end if;
  select coalesce(nullif(nome, ''), email) into v_nome from portal_usuarios where email = portal_meu_email();
  insert into cora_andamento_marcas (tipo, ref, etapa, por, obs)
  values (p_tipo, p_ref, p_etapa, coalesce(v_nome, portal_meu_email()), nullif(btrim(coalesce(p_obs, '')), ''))
  on conflict (tipo, ref, etapa) do update set por = excluded.por, em = now(), obs = excluded.obs;
  -- Sophia da movimentação também fica registrado no pedido
  if p_tipo = 'movimentacao' and p_etapa = 'mov_sophia' and p_ref ~ '^\d+$' then
    update cora_mov_pedidos set sophia_ok = true, sophia_em = now(), sophia_por = coalesce(v_nome, portal_meu_email())
    where id = p_ref::bigint and not coalesce(sophia_ok, false);
  end if;
end $$;
revoke execute on function public.cora_andamento_marcar(text, text, text, text, boolean) from public, anon;
grant execute on function public.cora_andamento_marcar(text, text, text, text, boolean) to authenticated;


-- 22/12/2026 · etapas novas: Aluno no CORA, Etiqueta no BotConversa, RD Station (matrícula) e Acesso no Moodle retirado (cancelamento);
-- Documentação desligada nos prazos (o Andamento confere só integrações e automações).
create index if not exists bot_etiquetas_plano_aluno_idx on public.bot_etiquetas_plano ("IDAluno");
create index if not exists rd_sync_cora_alunos_aluno_idx on public.rd_sync_cora_alunos (id_aluno, id_curso);
update public.cora_andamento_prazos set ativo = false where etapa = 'documentacao';
insert into public.cora_andamento_prazos (etapa, tipo, nome, horas, referencia, ordem, explicacao) values
 ('aluno', 'matricula', 'Aluno no CORA', 0, 'depois', 2, 'Cadastro do aluno no Cora Wainer'),
 ('bot', 'matricula', 'Etiqueta no BotConversa', 48, 'depois', 7, 'Etiqueta de ganho do curso no BotConversa Disparos (Mapeamento: Etiqueta de ganho do bot)'),
 ('rd', 'matricula', 'RD Station', 6, 'depois', 8, 'Aluno registrado no RD Station com a tag do curso (cursos levados ao RD)'),
 ('mov_moodle', 'movimentacao', 'Acesso no Moodle retirado', 48, 'depois', 5, 'No cancelamento, o aluno sai do curso no Moodle')
on conflict (etapa) do nothing;

-- 22/12/2026 09:10 · etapas bot/rd leem a fila cora_canais_sync (fluxo de canais); movimentação ganhou mov_bot e mov_rd.
-- Aplicado no banco pelas migrações cora_andamento_canais e cora_andamento_canais_prioridade (replace sobre pg_get_functiondef).
insert into public.cora_andamento_prazos (etapa, tipo, nome, horas, referencia, ordem, explicacao) values
 ('mov_bot', 'movimentacao', 'Etiqueta no BotConversa', 1, 'depois', 6, 'No cancelamento ou trancamento, a etiqueta de ganho vira perdido (fluxo de canais)'),
 ('mov_rd', 'movimentacao', 'RD Station', 1, 'depois', 7, 'No cancelamento ou trancamento, o aluno ganha a tag ex_<tag do curso> no RD (fluxo de canais)')
on conflict (etapa) do nothing;
update public.cora_andamento_prazos set horas = 1 where etapa in ('bot', 'rd');
update public.cora_andamento_prazos set ordem = 8 where etapa = 'mov_sophia';
