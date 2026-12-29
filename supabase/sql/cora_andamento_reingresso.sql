-- Acompanhamento das solicitações: reingressos, recompras e filtro por curso (29/12/2026)
-- Ajusta cora_andamento, cora_andamento_resumido, cora_andamento_verificar, cora_venda_diagnostico e cora_venda_resolver
-- trocando só os trechos abaixo na versão que estiver no banco (para se algum trecho não existir).
create or replace function public.cora_and_cursos(p text[]) returns jsonb language sql stable set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('n', q.n, 'c', q.c) order by q.n), '[]'::jsonb)
  from (select distinct coalesce(c."NomeCurto", c."NomeCurso", x) n, coalesce(nullif(c."CategoriaCurso", ''), 'Outros') c
        from unnest(p) x left join cursos c on c."IDCurso" = btrim(x) where btrim(coalesce(x, '')) <> '') q
$$;
revoke execute on function public.cora_and_cursos(text[]) from public, anon;

create function pg_temp.trocar(p_fn regproc, p_pares text[]) returns void language plpgsql as $$
declare f text := pg_get_functiondef(p_fn); i int;
begin
  for i in 1 .. array_length(p_pares, 1) loop
    if position(p_pares[i][1] in f) = 0 then raise exception 'Trecho % não encontrado em %', i, p_fn; end if;
    f := replace(f, p_pares[i][1], p_pares[i][2]);
  end loop;
  execute f;
end $$;

select pg_temp.trocar('public.cora_andamento', array[
 array[$a$m."IDTurma" idt, m."DataEntrada" de,$a$, $b$m."IDTurma" idt, coalesce(per.inicio, m."DataEntrada") de, per.tipo per_tipo, per.numero per_n, per.id_contrato per_ctr,
           coalesce(per.inicio > m."DataEntrada", false) renov, m."DataFimAcesso" fim_ac,$b$],
 array[$a$((m."DataEntrada" + 1)::timestamp at time zone 'America/Sao_Paulo') base$a$, $b$((coalesce(per.inicio, m."DataEntrada") + 1)::timestamp at time zone 'America/Sao_Paulo') base$b$],
 array[$a$    left join turmas t on t."IDTurma" = m."IDTurma"
    where m."DataEntrada" >= v_desde
  ),$a$, $b$    left join turmas t on t."IDTurma" = m."IDTurma"
    -- quem voltou usa a mesma matrícula: vale a data do ciclo (Wainer Play) ou do período (extensão) mais recente
    left join lateral (
      select * from (
        (select c.entrada inicio, c.tipo, c.numero, null::text id_contrato from play_ciclos c where c.id_matricula = m."IDMatrícula" order by c.entrada desc, c.id desc limit 1)
        union all
        (select p.inicio, p.tipo, p.numero, p.id_contrato from matricula_periodos p where p.id_matricula = m."IDMatrícula" order by p.numero desc limit 1)
      ) z where z.numero > 1 and z.tipo in ('Reingresso', 'Nova assinatura', 'Recompra', 'Prorrogação') order by z.inicio desc limit 1) per on true
    where coalesce(per.inicio, m."DataEntrada") >= v_desde
  ),$b$],
 array[$a$      (m.coortes is not null and exists ($a$, $b$      (not m.renov and m.coortes is not null and exists ($b$],
 array[$a$           and (lower(u.email) in (m.em, m.emm) or u.id = m.idmu_n))) na_coorte,$a$, $b$           and (lower(u.email) in (m.em, m.emm) or u.id = m.idmu_n))) na_coorte,
      -- quem já tinha a matrícula: o que vale é o prazo novo no Moodle, não estar na coorte
      (m.renov and m.coortes is not null and exists (
         select 1 from moodle_usuarios u join moodle_acessos ma on ma.usuario_id = u.id
         where ma.coorte_id = any (m.coortes) and ma.ativo and (ma.fim is null or m.fim_ac is null or (ma.fim at time zone 'America/Sao_Paulo')::date >= m.fim_ac - 2)
           and (lower(u.email) in (m.em, m.emm) or u.id = m.idmu_n))) prazo_moodle,$b$],
 array[$a$where mk.tipo = 'matricula' and mk.ref = m.idm), '{}'::jsonb) marcas$a$, $b$where mk.tipo = 'matricula' and mk.ref = m.idm and (not m.renov or mk.em >= m.de)), '{}'::jsonb) marcas$b$],
 array[$a$where x."IDMatrícula" = m.idm order by x.created_at desc limit 1) ct on true$a$, $b$where x."IDMatrícula" = m.idm and (m.per_ctr is null or x."IDContrato" = m.per_ctr) order by x.created_at desc limit 1) ct on true$b$],
 array[$a$                       where x.cora_id_matricula = m.idm
                          or (x.id_curso = m.idc and (coalesce(x.cora_id_aluno, x.id_aluno) = m.ida or (m.em <> '' and lower(x.email_aluno) in (m.em, m.emm))))$a$,
       $b$                       where (x.cora_id_matricula = m.idm
                          or (x.id_curso = m.idc and (coalesce(x.cora_id_aluno, x.id_aluno) = m.ida or (m.em <> '' and lower(x.email_aluno) in (m.em, m.emm)))))
                         and (not m.renov or x.criado_em >= m.de)$b$],
 array[$a$                         and x.id_modelo in (select id_modelo from modelos_email where finalidade = 'Liberação de acesso')$a$, $b$                         and x.id_modelo in (select id_modelo from modelos_email where finalidade = 'Liberação de acesso')
                         and (not m.renov or coalesce(x.enviado_em, x.criado_em) >= m.de)$b$],
 -- erro da central só na matrícula do curso que deu erro (antes aparecia em todas as matrículas do aluno)
 array[$a$                         and x."DataHora" >= m.base - interval '4 days') er on true$a$, $b$                         and x."DataHora" >= m.base - interval '4 days'
                         and (coalesce(cora_json_seguro(x."Detalhes")->'matriculas', '[]'::jsonb) = '[]'::jsonb or cora_json_seguro(x."Detalhes")->'matriculas' @> jsonb_build_array(jsonb_build_object('curso', m.idc)))
                         and not (m.idc = 'WPLAY' and x."Status" = 'REVISAO_MATRICULAS' and m.stm in ('Ativa', 'Trancada', 'Cancelada')
                                  and exists (select 1 from play_ciclos pc where pc.id_matricula = m.idm and pc.assinatura is not null and pc.qtd_pagamentos > 0))) er on true$b$],
 array[$a$and x."Status" not like 'PROCESSAMENTO%' and x."Status" not like 'TESTE%'
                                     order by x."DataHora" desc limit 1) end,$a$, $b$and x."Status" not like 'PROCESSAMENTO%' and x."Status" not like 'TESTE%'
                                       and (coalesce(cora_json_seguro(x."Detalhes")->'matriculas', '[]'::jsonb) = '[]'::jsonb or cora_json_seguro(x."Detalhes")->'matriculas' @> jsonb_build_array(jsonb_build_object('curso', d.idc)))
                                     order by x."DataHora" desc limit 1) end,$b$],
 array[$a$      case when b.ant is not null and b.ant <> '' then 'transferencia'$a$, $b$      case when b.per_tipo = 'Reingresso' then 'reingresso' when b.per_tipo = 'Nova assinatura' then 'nova_assinatura'
           when b.per_tipo = 'Recompra' then 'recompra' when b.per_tipo = 'Prorrogação' then 'prorrogacao'
           when b.ant is not null and b.ant <> '' then 'transferencia'$b$],
 array[$a$      case when not coalesce(o.moodle, false) and not$a$, $b$      case when o.renov and coalesce(o.moodle, false) then case when o.lb_st in ('Inserido', 'Já tinha acesso') or o.prazo_moodle then 'ok' when o.lb_st = 'Falhou' then 'er' else 'pe' end
           when not coalesce(o.moodle, false) and not$b$],
 array[$a$      case when d0.mo_st0 in ('sr', 'pe') and vm.status = 'feito'$a$, $b$      case when d0.mo_st0 in ('sr', 'pe') and vm.status = 'feito' and not d0.renov$b$],
 array[$a$x.ref = d0.idm and x.etapa = 'moodle' order$a$, $b$x.ref = d0.idm and x.etapa = 'moodle' and not d0.renov order$b$],
 array[$a$x.ref = d0.idm and x.etapa = 'email' order$a$, $b$x.ref = d0.idm and x.etapa = 'email' and (not d0.renov or x.pedido_em >= d0.de) order$b$],
 array[$a$                        case when d.vm_msg is not null then d.vm_msg$a$, $b$                        case when d.renov and d.mo_st = 'ok' and d.lb_st is null then 'prazo novo já está no Moodle'
                             when d.renov and d.mo_st = 'pe' and d.lb_st is null then 'aluno que voltou: conferir ou estender o prazo no Moodle' || coalesce(' até ' || to_char(d.fim_ac, 'DD/MM/YYYY'), '')
                             when d.vm_msg is not null then d.vm_msg$b$],
 array[$a$      'tipo', 'matricula', 'sub', d.origem, 'ref', d.idm, 'aluno', d.ida,$a$, $b$      'tipo', 'matricula', 'sub', d.origem, 'ref', d.idm, 'aluno', d.ida, 'cursos', cora_and_cursos(array[d.idc]), 'vez', d.per_n, 'acesso_ate', case when d.per_n is not null then d.fim_ac end,$b$],
 array[$a$      'tipo', 'movimentacao', 'sub', p.tipo, 'ref', p.id::text, 'aluno', p.id_aluno,$a$, $b$      'tipo', 'movimentacao', 'sub', p.tipo, 'ref', p.id::text, 'aluno', p.id_aluno, 'cursos', cora_and_cursos(array[p.id_curso]),$b$],
 array[$a$'ref', coalesce(nullif(v.neg, ''), v.titulo), 'aluno', v.ida,$a$, $b$'ref', coalesce(nullif(v.neg, ''), v.titulo), 'aluno', v.ida,
      'cursos', cora_and_cursos(coalesce(
         (select array_agg(distinct mt->>'curso') from jsonb_array_elements(coalesce(cora_json_seguro(v.det)->'matriculas', '[]')) mt where coalesce(mt->>'curso', '') <> ''),
         (select array_agg(distinct cc) from cora_integracoes ci cross join lateral unnest(regexp_split_to_array(btrim(coalesce(ci.dados->>'IDCurso', '')), '\s*[,;]\s*')) cc
           where cc <> '' and ci.titulo_norm <> '' and ci.titulo_norm = lower(regexp_replace(btrim(coalesce(v.titulo, '')), '\s+', ' ', 'g'))))),$b$],
 array[$a$      from erros_automacoes e
      where coalesce(e."Tratamento", '') = 'PENDENTE' and e."DataHora" >= v_desde$a$, $b$      from (select e0.* from erros_automacoes e0 where e0."Fluxo" ilike 'CORA · Alunos e matrículas%'
            union all   -- vendas barradas antes da central (negócio duplicado em 180 dias, valor zerado): o número vem na mensagem
            select (jsonb_populate_record(e1, jsonb_build_object('Fluxo', 'CORA · Alunos e matrículas', 'Status', b.m[1], 'IDNegocio', b.m[2], 'TituloNegocio', b.m[3],
                      'LinkNegocio', 'https://wainerpsicologiacognitiva.pipedrive.com/deal/' || b.m[2], 'Mensagem', regexp_replace(e1."Mensagem", '\s*\[line \d+\]\s*$', '')))).*
            from erros_automacoes e1 cross join lateral (select regexp_match(e1."Mensagem", '^(NEGOCIO_DUPLICADO|VALOR_ZERADO): negócio (\d+) \((.*)\) não foi enviado') m) b
            where e1."Fluxo" ilike 'CORA · Ganhos do Pipedrive%' and b.m is not null) e
      where coalesce(e."Tratamento", '') = 'PENDENTE' and e."DataHora" >= v_desde
        and not exists (select 1 from play_ciclos pc where pc.assinatura = e."IDNegocio" and pc.qtd_pagamentos > 0)   -- assinatura já ligada a um ciclo$b$],
 array[$a$      'curso', t."IDCurso", 'titulo', t.ncurso$a$, $b$      'curso', t."IDCurso", 'cursos', cora_and_cursos(array[t."IDCurso"]), 'titulo', t.ncurso$b$]
]);

select pg_temp.trocar('public.cora_andamento_resumido', array[
 array[$a$'aluno', i->'aluno', 'titulo', i->'titulo',$a$, $b$'aluno', i->'aluno', 'cursos', i->'cursos', 'vez', i->'vez', 'titulo', i->'titulo',$b$]]);

select pg_temp.trocar('public.cora_andamento_verificar', array[
 array[$a$'desde', to_char(m."DataEntrada" - 3, 'YYYY/MM/DD'),$a$, $b$'desde', to_char(greatest(m."DataEntrada", (select max(c.entrada) from play_ciclos c where c.id_matricula = m."IDMatrícula" and c.numero > 1),
                                (select max(pp.inicio) from matricula_periodos pp where pp.id_matricula = m."IDMatrícula" and pp.numero > 1)) - 3, 'YYYY/MM/DD'),$b$]]);

select pg_temp.trocar('public.cora_venda_diagnostico', array[
 array[$a$            when 'REVISAO_REINGRESSO' then 'O aluno já teve$a$, $b$            when 'REVISAO_REINGRESSO' then case when exists (select 1 from cursos where "IDCurso" = mt->>'curso' and "CategoriaCurso" ilike 'extens%' and coalesce("ModeloAcesso", '') <> 'Turma')
               then 'O aluno já teve matrícula neste curso e a data desta venda é igual, anterior ou até 7 dias depois da entrada dele: parece a mesma compra. Compra nova reativa a matrícula sozinha.'
               else 'O aluno já teve$b$],
 array[$a$A central não cria outra sozinha.'$a$, $b$A central não cria outra sozinha.' end$b$],
 array[$a$             then 'Se o aluno está voltando, crie$a$, $b$             then 'Se for a mesma compra, marque como resolvido. Se o aluno está voltando, crie$b$],
 array[$a$ no cadastro do curso, ou o prazo na linha do Mapeamento, e reprocesse a venda.';$a$, $b$ no cadastro do curso, ou o prazo na linha do Mapeamento, e reprocesse a venda.';
    if jsonb_array_length(coalesce(v_linhas, '[]')) > 0 and not exists (select 1 from jsonb_array_elements(v_linhas) l where coalesce(l->>'prazo', '') = '') then
      v_o := 'Na hora da venda faltava o prazo de acesso do curso. Agora ele já está preenchido.'; v_c := 'É só reprocessar a venda.';
    end if;$b$],
 array[$a$(ou diferencie os títulos) no Mapeamento e reprocesse a venda.';$a$, $b$(ou diferencie os títulos) no Mapeamento e reprocesse a venda.';
    if (select count(*) from jsonb_array_elements(coalesce(v_linhas, '[]')) l where (l->>'ativo')::boolean) = 1 then
      v_o := 'Na hora da venda havia mais de uma linha ativa do Mapeamento com este título. Agora só uma está ativa.'; v_c := 'Se a venda for válida, é só reprocessar.';
    end if;$b$],
 array[$a$  elsif p_status = 'PENDENCIA_TITULO_NAO_MAPEADO' then$a$, $b$  elsif p_status = 'NEGOCIO_DUPLICADO' then
    v_o := coalesce(nullif(p_msg, ''), 'A pessoa já tem outro negócio ganho do mesmo produto nos últimos 180 dias.');
    v_c := 'Se for a mesma venda, marque o negócio como perdido no Pipedrive. Se for uma compra nova de verdade, ajuste o título do negócio e dê o ganho de novo. Depois marque como resolvido.';
  elsif p_status = 'VALOR_ZERADO' then
    v_o := 'O negócio foi ganho com valor zero e não está marcado como Cortesia.';
    v_c := 'Preencha o valor da venda (ou marque Cortesia na forma de pagamento do curso) no Pipedrive e dê o ganho de novo.';
  elsif p_status = 'PENDENCIA_TITULO_NAO_MAPEADO' then$b$]]);

select pg_temp.trocar('public.cora_venda_resolver', array[
 array[$a$(coalesce(nullif("IDNegocio", ''), "TituloNegocio") = p_neg)$a$, $b$(coalesce(nullif("IDNegocio", ''), "TituloNegocio") = p_neg
          or (p_neg ~ '^\d+$' and "Mensagem" ~ ('^(NEGOCIO_DUPLICADO|VALOR_ZERADO): negócio ' || p_neg || ' ')))$b$]]);

-- Venda da Hotmart vale o modelo de e-mail da própria linha do Mapeamento; vazio = sem etapa de e-mail (não herda o do curso).
-- Formação em TCC pela Hotmart (linha VI0334) não tem e-mail de boas-vindas. (aplicado antes do trecho acima)
update public.cora_integracoes set dados = dados || '{"IDModeloEmailLiberacao": ""}'::jsonb where id = 'VI0334';
do $m$
declare f text; a text; b text;
begin
  f := pg_get_functiondef('public.cora_andamento'::regproc);
  if position('ih.dados' in f) = 0 then
    a := $a$coalesce((select nullif(ii.dados->>'IDModeloEmailLiberacao', '') from cora_integracoes ii where ii.id = m.ic->>'integracao' limit 1), ig.modelo) modelo,$a$;
    b := $b$case when exists (select 1 from cora_integracoes ih where ih.id = m.ic->>'integracao' and btrim(ih.dados->>'Origem') = 'Hotmart')
           then (select nullif(ih.dados->>'IDModeloEmailLiberacao', '') from cora_integracoes ih where ih.id = m.ic->>'integracao' limit 1)
           else coalesce((select nullif(ii.dados->>'IDModeloEmailLiberacao', '') from cora_integracoes ii where ii.id = m.ic->>'integracao' limit 1), ig.modelo) end modelo,$b$;
    execute replace(f, a, b);
  end if;
  f := pg_get_functiondef('public.cora_andamento_email_dados'::regproc);
  if position('ih.dados' in f) = 0 then
    a := $a$                    (select max(nullif(i.dados->>'IDModeloEmailLiberacao', '')) from cora_integracoes i
                     where i.ativo$a$;
    execute replace(f, a, a || $b$ and not exists (select 1 from cora_integracoes ih where ih.id::text = m.ic->>'integracao' and btrim(ih.dados->>'Origem') = 'Hotmart')$b$);
  end if;
end $m$;
