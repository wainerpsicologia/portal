-- Pendências da migração · v3 (22/12/2026): botão Resolvido + conferência automática do que foi marcado.
-- conferencia: null = aguardando a 1ª conferência · aguardando · ok · aberto (voltou para Em análise) · sem_fonte · justificado (não confere)
alter table mig_pendencias_notas
  add column if not exists conferencia text check (conferencia in ('aguardando','ok','aberto','sem_fonte','justificado')),
  add column if not exists conferencia_msg text,
  add column if not exists conferencia_em timestamptz,
  add column if not exists dados jsonb;

-- Rota de boletos do Sophia: título baixado responde 409; em aberto E recebido respondem 200 (testado em 22/12/2026 com 48 títulos).
-- Por isso só a passagem de 200 para 409 prova a baixa. http_base = primeira leitura; quem já nasce em 409 não pode ser confirmado por aqui.
create table if not exists mig_boleto_sophia (
  numero text primary key, http_base int not null, base_em timestamptz not null default now(),
  http_ultimo int not null, ultimo_em timestamptz not null default now());
alter table mig_boleto_sophia enable row level security;
revoke all on mig_boleto_sophia from anon, authenticated;

drop function if exists mig_pendencia_marcar(text, text, text, text);
create or replace function mig_pendencia_marcar(p_tipo text, p_chave text, p_situacao text, p_nota text default null, p_aceitar boolean default false, p_dados jsonb default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare antes jsonb; v_nota text := nullif(trim(coalesce(p_nota,'')),''); v_conf text; v_dados jsonb;
begin
  if not fin_contratos_admin() then raise exception 'Só quem administra contratos e títulos pode marcar as pendências.'; end if;
  if p_situacao not in ('Em análise','Resolvido','Não migra') then raise exception 'Situação inválida.'; end if;
  if p_aceitar and p_situacao = 'Resolvido' then
    if v_nota is null then raise exception 'Escreva na nota por que o caso está certo assim.'; end if;
    v_conf := 'justificado';
  end if;
  -- o caso some da lista quando é corrigido: guarda o que a tela mostrava, para ele continuar em Resolvidos
  if jsonb_typeof(p_dados) = 'object' then
    v_dados := jsonb_build_object('id_aluno', left(p_dados->>'id_aluno',60), 'id_contrato', left(p_dados->>'id_contrato',60),
      'valor', case when p_dados->>'valor' ~ '^-?[0-9]+(\.[0-9]+)?$' then (p_dados->>'valor')::numeric end,
      'detalhe', left(p_dados->>'detalhe',600), 'curso', left(p_dados->>'curso',60));
  end if;
  select to_jsonb(n) into antes from mig_pendencias_notas n where tipo = p_tipo and chave = p_chave;
  insert into mig_pendencias_notas (tipo, chave, situacao, nota, autor, quando, conferencia, conferencia_em, dados)
    values (p_tipo, p_chave, p_situacao, v_nota, portal_meu_email(), now(), v_conf, case when v_conf is not null then now() end, v_dados)
    on conflict (tipo, chave) do update set situacao = excluded.situacao, nota = excluded.nota, autor = excluded.autor, quando = now(),
      conferencia = excluded.conferencia, conferencia_msg = null, conferencia_em = excluded.conferencia_em, dados = coalesce(excluded.dados, mig_pendencias_notas.dados);
  insert into mig_correcoes (lote, tabela, chave, acao, antes, depois, motivo)
    values ('pendencias_tela', 'mig_pendencias_notas', p_tipo || ':' || p_chave, 'marcar', antes,
      jsonb_build_object('situacao', p_situacao, 'nota', v_nota, 'conferencia', v_conf), 'Marcado por ' || coalesce(portal_meu_email(),'?'));
  return jsonb_build_object('ok', true);
end $$;

-- n8n: quais boletos do Sophia consultar (primeira leitura dos casos novos + casos marcados como resolvidos ainda não confirmados)
create or replace function mig_conferencia_fila() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('boletos', coalesce(jsonb_agg(jsonb_build_object('numero', x.numero, 'aluno', x.cod)), '[]')) from (
    select distinct on (t."NumeroTituloSophia") t."NumeroTituloSophia" numero,
      coalesce((select z.codigo_aluno from sophia_lancamentos_leitura z join alunos a on z.cpf = regexp_replace(a."CPF",'\D','','g')
        where a."IDAluno" = t."IDAluno" and length(z.cpf) = 11 limit 1), 952) cod
    from mig_pendencias_snap s join titulos_financeiros t on t."IDTitulo" = s.titulo
    left join mig_boleto_sophia b on b.numero = t."NumeroTituloSophia"
    left join mig_pendencias_notas n on n.tipo = s.tipo and n.chave = s.chave
    where s.tipo = 'cob_sophia_aberto' and s.chave like 'SOPHIA-%' and t."NumeroTituloSophia" ~ '^[0-9]+$'
      and (b.numero is null or (b.http_base = 200 and n.situacao = 'Resolvido' and coalesce(n.conferencia,'') not in ('ok','justificado')))
  ) x;
$$;

-- n8n: grava a leitura dos boletos
create or replace function mig_conferencia_boletos(p_boletos jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v int;
begin
  insert into mig_boleto_sophia (numero, http_base, http_ultimo)
    select distinct on (x->>'numero') x->>'numero', (x->>'http')::int, (x->>'http')::int
    from jsonb_array_elements(coalesce(p_boletos,'[]')) x where x->>'http' in ('200','409') and coalesce(x->>'numero','') <> ''
    on conflict (numero) do update set http_ultimo = excluded.http_ultimo, ultimo_em = now();
  get diagnostics v = row_count;
  return jsonb_build_object('boletos', v);
end $$;

-- pg_cron (de hora em hora): confere tudo o que está marcado como Resolvido. Roda no banco porque a base leva ~7 s e a API corta em 8 s.
create or replace function mig_conferencia_aplicar() returns jsonb
language plpgsql security definer set search_path = public as $$
declare r record; res jsonb;
begin
  if not exists (select 1 from mig_pendencias_notas where situacao = 'Resolvido' and coalesce(conferencia,'') <> 'justificado') then
    return jsonb_build_object('conferidos', 0);
  end if;

  drop table if exists _conf;
  create temporary table _conf on commit drop as
  with base as materialized (select * from mig_pendencias_base()),
  n as (
    select n.tipo, n.chave, n.autor, n.quando, n.conferencia antes, b.chave is not null aparece, b.detalhe,
      s.regra, s.criado, t."SituacaoOriginal" cora, t."SituacaoAsaas" asaas, bo.http_base, bo.http_ultimo, bo.ultimo_em, sl.recebido, sl.lido_em
    from mig_pendencias_notas n
    left join base b on b.tipo = n.tipo and b.chave = n.chave
    left join mig_pendencias_snap s on s.tipo = n.tipo and s.chave = n.chave
    left join titulos_financeiros t on t."IDTitulo" = s.titulo
    left join mig_boleto_sophia bo on bo.numero = t."NumeroTituloSophia"
    left join sophia_lancamentos sl on sl.codigo::text = t."NumeroTituloSophia"
    where n.situacao = 'Resolvido' and coalesce(n.conferencia,'') <> 'justificado'
  ), c as (
    select n.*, (coalesce(http_base = 200 and http_ultimo = 409 and ultimo_em > quando, false)
        or coalesce(recebido in (1,2) and lido_em > quando, false)) sophia_ok,
      coalesce(cora in ('A receber','Vencido'), false) cora_aberto, quando < now() - interval '2 hours' passou
    from n
  )
  select tipo, chave, autor, antes, v[1] conf, v[2] msg from (select c.*, case
    when not aparece then array['ok','Corrigido: o caso não aparece mais no sistema.']
    when coalesce(regra,'') <> 'm' then case when passou then array['aberto','O sistema ainda mostra este caso: ' || coalesce(detalhe,'')] else array['aguardando','Marcado há menos de 2 horas; o sistema pode estar atualizando.'] end
    when criado > quando then array['aberto','A conferência com os gateways de ' || to_char(criado at time zone 'America/Sao_Paulo','DD/MM/YYYY') || ' ainda mostra este caso.']
    when tipo = 'cob_sophia_aberto' and chave like 'SOPHIA-%' then case
      when sophia_ok and not cora_aberto then array['ok','Baixado no Sophia e sem saldo em aberto no CORA.']
      when sophia_ok then array['aguardando','Baixado no Sophia, mas no CORA o título segue ' || lower(cora) || '.']
      when http_base = 409 then array['aguardando','O Sophia não emite boleto deste título, então a baixa só dá para confirmar na próxima exportação do Sophia.']
      when http_ultimo = 200 and ultimo_em > quando then array['aguardando','O Sophia ainda emite o boleto: ou segue em aberto, ou foi baixado como recebido. A próxima exportação do Sophia confirma.']
      else array['aguardando','Ainda não consegui consultar o boleto no Sophia.'] end
    when tipo = 'cob_sophia_aberto' then case
      when asaas in ('Aguardando pagamento','Vencida') then case when passou then array['aberto','No Asaas a cobrança segue ' || lower(asaas) || '.'] else array['aguardando','Marcado há menos de 2 horas; o Asaas pode estar atualizando.'] end
      when cora_aberto then array['aguardando','No CORA o título segue ' || lower(cora) || '.']
      else array['ok','Cobrança sem pendência no Asaas e no CORA.'] end
    when tipo = 'cob_asaas_sem_titulo' and exists (select 1 from titulos_financeiros x where x."IDCobrancaAsaas" = c.chave) then array['ok','A cobrança agora tem título no CORA.']
    when tipo = 'recebido_sem_comprovante' and cora is distinct from 'Recebido' then array['ok','O título não está mais como recebido no CORA.']
    else array['sem_fonte','Nenhum sistema informa isso automaticamente; vale a marcação de quem conferiu.'] end v
  from c) z;

  update mig_pendencias_notas n set conferencia = f.conf, conferencia_msg = f.msg, conferencia_em = now(),
      situacao = case when f.conf = 'aberto' then 'Em análise' else n.situacao end
    from _conf f where n.tipo = f.tipo and n.chave = f.chave and n.situacao = 'Resolvido';

  insert into mig_correcoes (lote, tabela, chave, acao, antes, depois, motivo)
    select 'pendencias_conferencia', 'mig_pendencias_notas', tipo || ':' || chave, 'conferir', jsonb_build_object('conferencia', antes),
      jsonb_build_object('conferencia', conf), msg from _conf where conf is distinct from antes and conf in ('ok','aberto');

  -- só quem marcou recebe o aviso, um por pessoa
  for r in select f.autor, count(*) q, min(f.tipo) tp from _conf f join portal_usuarios u on lower(u.email) = lower(f.autor) and u.ativo is not false
           where f.conf = 'aberto' group by 1 loop
    insert into portal_notificacoes (para, de, titulo, texto, link) values (lower(r.autor), 'CORA Wainer',
      case when r.q = 1 then 'Uma pendência voltou para análise' else r.q || ' pendências voltaram para análise' end,
      'Você marcou como resolvido, mas a conferência automática ainda encontrou o problema no sistema. O motivo está em cada caso.',
      'financeiro/migracao/#' || r.tp);
  end loop;
  select jsonb_build_object('conferidos', count(*), 'ok', count(*) filter (where conf='ok'), 'voltaram', count(*) filter (where conf='aberto'),
    'aguardando', count(*) filter (where conf='aguardando'), 'sem_fonte', count(*) filter (where conf='sem_fonte')) into res from _conf;
  return res;
end $$;

create or replace function mig_pendencias_lista(p_tipo text, p_busca text default '', p_situacao text default '', p_limite int default 50, p_offset int default 0, p_curso text default '')
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb; q text := lower(trim(coalesce(p_busca,'')));
begin
  if not (fin_contratos_pode() or portal_tem('financeiro.migracao')) then raise exception 'Seu acesso não inclui as pendências da migração.'; end if;
  with base as materialized (
    select b.* from mig_pendencias_base() b where coalesce(p_tipo,'') = '' or b.tipo = p_tipo
  ), b0 as (
    select * from (
      select b.*, false saiu from base b
      union all
      select n.tipo, n.chave, n.dados->>'id_aluno', n.dados->>'id_contrato', (n.dados->>'valor')::numeric, n.dados->>'detalhe', null, n.dados->>'curso', true
      from mig_pendencias_notas n
      where n.situacao = 'Resolvido' and n.dados is not null and (coalesce(p_tipo,'') = '' or n.tipo = p_tipo)
        and not exists (select 1 from base b where b.tipo = n.tipo and b.chave = n.chave)
    ) u where coalesce(p_curso,'') = '' or coalesce(u.curso,'(sem produto)') = p_curso
  ), b as (
    select b0.*,
      coalesce(initcap(lower(trim(a."NomeCompleto"))), sn.nome,
        (select ac.nome from titulos_financeiros t2 join mig_asaas_cob ac on ac.chave_cora = t2."IDCobrancaAsaas" where t2."IDTitulo" = b0.chave limit 1),
        case when b0.tipo = 'titulo_sem_aluno' then b0.sugestao end) nome,
      a."CPF" cpf, a."Email" email,
      coalesce(cu."NomeCurso", cu2."NomeCurso") curso_nome, coalesce(tu."NomeExibicao", tu."NomeTurma") turma,
      coalesce(n.situacao, 'Em análise') situacao, n.nota, n.autor, n.quando, n.conferencia, n.conferencia_msg, n.conferencia_em,
      case when b0.chave ~ '^(SOPHIA|ASW|ASP|ASWW|ASL|PGM|PGP|PIX|WIX|HOT)-' then b0.chave end titulo
    from b0
    left join alunos a on a."IDAluno" = b0.id_aluno
    left join contratos_financeiros c on c."IDContrato" = b0.id_contrato
    left join cursos cu on cu."IDCurso" = c."IDCurso" left join turmas tu on tu."IDTurma" = c."IDTurma"
    left join cursos cu2 on cu2."IDCurso" = b0.curso
    left join mig_pendencias_snap sn on sn.tipo = b0.tipo and sn.chave = b0.chave
    left join mig_pendencias_notas n on n.tipo = b0.tipo and n.chave = b0.chave
  ), f as (
    select *, (situacao = 'Em análise') ea, (situacao = 'Em análise' and coalesce(conferencia,'') = 'aberto') voltou from b where (p_situacao = '' or situacao = p_situacao)
      and (q = '' or lower(coalesce(nome,'')) like '%'||q||'%' or lower(chave) like '%'||q||'%' or lower(coalesce(detalhe,'')) like '%'||q||'%'
           or (length(regexp_replace(q,'\D','','g')) >= 5 and regexp_replace(coalesce(cpf,''),'\D','','g') like '%'||regexp_replace(q,'\D','','g')||'%'))
  ), pag as (select * from f order by voltou desc, ea desc, valor desc nulls last, nome, chave limit greatest(1, least(p_limite, 200)) offset greatest(0, p_offset))
  select jsonb_build_object('n', (select count(*) from f), 'v', (select coalesce(sum(valor),0) from f),
    'linhas', coalesce((select jsonb_agg((to_jsonb(pag) - 'curso' - 'curso_nome' - 'ea') || jsonb_build_object('curso', pag.curso_nome, 'cod_curso', pag.curso)
      order by pag.voltou desc, pag.ea desc, pag.valor desc nulls last, pag.nome, pag.chave) from pag), '[]')) into r;
  return r;
end $$;

revoke execute on function mig_pendencia_marcar(text, text, text, text, boolean, jsonb), mig_pendencias_lista(text, text, text, int, int, text) from public, anon;
grant execute on function mig_pendencia_marcar(text, text, text, text, boolean, jsonb), mig_pendencias_lista(text, text, text, int, int, text) to authenticated;
revoke execute on function mig_conferencia_fila(), mig_conferencia_boletos(jsonb), mig_conferencia_aplicar() from public, anon, authenticated;
grant execute on function mig_conferencia_fila(), mig_conferencia_boletos(jsonb) to service_role;
select cron.schedule('mig-conferir-resolvidos', '30 * * * *', 'select public.mig_conferencia_aplicar()');
