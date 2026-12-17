-- Financeiro › Contratos e títulos (financeiro/contratos/) e ficha do contrato (financeiro/contrato.js),
-- usada também em Títulos a receber, Contas a Receber e na ficha do aluno (cora/#aluno/...).
-- Lê contratos_financeiros, titulos_financeiros + titulos_quitados (sem repetir o mesmo título),
-- pagamentos_financeiros + pagamentos_quitados e renegociacoes. Tudo paginado, para não pesar no tráfego do Supabase.
-- Só uma função grava: fin_vincular_titulo (liga um título sem contrato ao contrato certo do mesmo aluno), com registro em fin_vinculos_log.

-- quem pode ver contratos e títulos
create or replace function fin_contratos_pode() returns boolean
language sql stable security definer set search_path = public as $$
  select portal_tem('financeiro.contratos') or portal_tem('financeiro.titulos') or portal_tem('financeiro.receber')
      or portal_tem('educacional.secretaria');
$$;
-- quem pode ligar um título a um contrato
create or replace function fin_contratos_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select portal_tem('financeiro.contratos_admin') or portal_tem('financeiro.receber_admin');
$$;

create table if not exists fin_vinculos_log (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  autor text,
  "IDTitulo" text not null,
  contrato_antes text, contrato_depois text,
  matricula_antes text, matricula_depois text,
  motivo text
);
alter table fin_vinculos_log enable row level security;
drop policy if exists fin_vinculos_log_ler on fin_vinculos_log;
create policy fin_vinculos_log_ler on fin_vinculos_log for select using ((select fin_contratos_pode()));

-- títulos dos dois lugares, sem repetir (o de titulos_financeiros vale quando o título está nos dois)
create or replace function fin_titulos_todos() returns setof titulos_financeiros
language sql stable security definer set search_path = public as $$
  select * from titulos_financeiros
  union all
  select q.* from titulos_quitados q where not exists (select 1 from titulos_financeiros f where f."IDTitulo" = q."IDTitulo");
$$;
revoke execute on function fin_titulos_todos() from public, anon, authenticated;

-- situação de um título para a tela (aberto, vencido, pago, renegociado, baixado, estornado)
create or replace function fin_titulo_estado(t titulos_financeiros) returns text
language sql stable as $$
  select case
    when t."SituacaoOriginal" in ('A receber','Vencido') and t."DataRecebimento" is null
      then case when t."DataVencimento" < (now() at time zone 'America/Sao_Paulo')::date then 'Vencido' else 'A vencer' end
    when t."DataRecebimento" is not null or t."SituacaoOriginal" = 'Recebido' then 'Pago'
    else coalesce(nullif(t."SituacaoOriginal",''), 'Sem situação') end;
$$;

-- ---------- lista de contratos ----------
create or replace function fin_contratos_lista(p_busca text default '', p_status text default '', p_filtro text default '',
  p_limite int default 50, p_offset int default 0) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb; q text := lower(trim(coalesce(p_busca,''))); qd text := regexp_replace(coalesce(p_busca,''),'\D','','g');
begin
  if not fin_contratos_pode() then raise exception 'Seu acesso não inclui os contratos.'; end if;
  with b as (
    select c."IDContrato", c."IDAluno", c."IDMatrícula", c."IDCurso", c."IDTurma", c."StatusContrato", c."SituacaoFinanceira",
      c."DataContrato", c."DataVenda", c."ValorContratado", c."ValorRecebido", c."ValorEmAberto", c."ValorVencido", c."QuantidadeParcelas",
      c."OrigemContrato", c."ItemVendido", c."ConsultorVenda", c."PossuiRenegociacao", c."LinkContratoAssinado",
      initcap(lower(trim(a."NomeCompleto"))) nome, a."CPF" cpf, cu."NomeCurso" curso, coalesce(tu."NomeExibicao", tu."NomeTurma") turma
    from contratos_financeiros c
    left join alunos a on a."IDAluno" = c."IDAluno"
    left join cursos cu on cu."IDCurso" = c."IDCurso"
    left join turmas tu on tu."IDTurma" = c."IDTurma"
    where (p_status = '' or c."StatusContrato" = p_status)
      and (p_filtro = '' or (p_filtro = 'aberto' and coalesce(c."ValorEmAberto",0) > 0.009) or (p_filtro = 'vencido' and coalesce(c."ValorVencido",0) > 0.009)
           or (p_filtro = 'divergencia' and c."StatusContrato" = 'Divergência encontrada')
           or (p_filtro = 'sem_titulos' and not exists (select 1 from titulos_financeiros t where t."IDContrato" = c."IDContrato")
                                        and not exists (select 1 from titulos_quitados t where t."IDContrato" = c."IDContrato")))
      and (q = '' or lower(a."NomeCompleto") like '%' || q || '%' or (qd <> '' and length(qd) >= 5 and regexp_replace(coalesce(a."CPF",''),'\D','','g') like '%' || qd || '%')
           or lower(c."IDContrato") = q or lower(c."IDMatrícula") = q or lower(coalesce(cu."NomeCurso",'')) like '%' || q || '%'
           or lower(coalesce(tu."NomeExibicao",'')) like '%' || q || '%' or lower(coalesce(c."IDTurma",'')) = q or lower(coalesce(c."ItemVendido",'')) like '%' || q || '%')
  )
  select jsonb_build_object(
    'n', (select count(*) from b),
    'contratado', (select coalesce(sum("ValorContratado"),0) from b), 'recebido', (select coalesce(sum("ValorRecebido"),0) from b),
    'aberto', (select coalesce(sum("ValorEmAberto"),0) from b), 'vencido', (select coalesce(sum("ValorVencido"),0) from b),
    'status', (select coalesce(jsonb_object_agg(k, n), '{}') from (select coalesce("StatusContrato",'Sem status') k, count(*) n from b group by 1) s),
    'linhas', coalesce((select jsonb_agg(to_jsonb(x)) from (select * from b order by coalesce("ValorVencido",0) desc, coalesce("DataContrato","DataVenda") desc nulls last, nome
       limit greatest(1, least(p_limite, 200)) offset greatest(0, p_offset)) x), '[]'))
  into r;
  return r;
end $$;

-- ---------- ficha do contrato ----------
-- p_contrato: IDContrato. Ou p_titulo: um IDTitulo (abre o contrato dele; título sem contrato volta com os contratos candidatos do aluno).
create or replace function fin_contrato_detalhe(p_contrato text default null, p_titulo text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c contratos_financeiros; t titulos_financeiros; id_aluno text; r jsonb; hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if not fin_contratos_pode() then raise exception 'Seu acesso não inclui os contratos.'; end if;
  if coalesce(p_contrato,'') = '' and coalesce(p_titulo,'') <> '' then
    select * into t from fin_titulos_todos() x where x."IDTitulo" = p_titulo limit 1;
    if t."IDTitulo" is null then raise exception 'Título não encontrado no Cora.'; end if;
    p_contrato := nullif(t."IDContrato",'');
    if p_contrato is null or not exists (select 1 from contratos_financeiros where "IDContrato" = p_contrato) then
      -- título solto: devolve o título, o aluno e os contratos do aluno para ligar
      return jsonb_build_object('solto', true,
        'titulo', to_jsonb(t) || jsonb_build_object('estado', fin_titulo_estado(t)),
        'pagamentos', coalesce((select jsonb_agg(to_jsonb(p) order by p."DataPagamento") from (select * from pagamentos_financeiros where "IDTitulo" = t."IDTitulo"
            union all select * from pagamentos_quitados q where q."IDTitulo" = t."IDTitulo" and not exists (select 1 from pagamentos_financeiros f where f."IDPagamento" = q."IDPagamento")) p), '[]'),
        'aluno', (select jsonb_build_object('IDAluno', a."IDAluno", 'nome', initcap(lower(trim(a."NomeCompleto"))), 'cpf', a."CPF", 'email', a."Email",
            'tel', nullif(trim(coalesce('(' || nullif(a."DDD Telefone",'') || ') ','') || coalesce(a."Telefone",'')),'')) from alunos a where a."IDAluno" = t."IDAluno"),
        'candidatos', fin_contratos_candidatos(t."IDTitulo"),
        'pode_vincular', fin_contratos_admin());
    end if;
  end if;
  select * into c from contratos_financeiros where "IDContrato" = p_contrato;
  if c."IDContrato" is null then raise exception 'Contrato não encontrado no Cora.'; end if;
  with tit as (
    select x.*, fin_titulo_estado(x) estado from fin_titulos_todos() x where x."IDContrato" = c."IDContrato"
  ), pag as (
    select * from pagamentos_financeiros where "IDTitulo" in (select "IDTitulo" from tit)
    union all select q.* from pagamentos_quitados q where q."IDTitulo" in (select "IDTitulo" from tit)
      and not exists (select 1 from pagamentos_financeiros f where f."IDPagamento" = q."IDPagamento")
  )
  select jsonb_build_object(
    'contrato', to_jsonb(c),
    'aluno', (select jsonb_build_object('IDAluno', a."IDAluno", 'nome', initcap(lower(trim(a."NomeCompleto"))), 'cpf', a."CPF", 'email', a."Email",
        'tel', nullif(trim(coalesce('(' || nullif(a."DDD Telefone",'') || ') ','') || coalesce(a."Telefone",'')),'')) from alunos a where a."IDAluno" = c."IDAluno"),
    'matricula', (select jsonb_build_object('IDMatrícula', m."IDMatrícula", 'status', m."StatusMatricula", 'entrada', m."DataEntrada") from matriculas m where m."IDMatrícula" = c."IDMatrícula"),
    'curso', (select "NomeCurso" from cursos where "IDCurso" = c."IDCurso"),
    'turma', (select coalesce("NomeExibicao", "NomeTurma") from turmas where "IDTurma" = c."IDTurma"),
    'titulos', coalesce((select jsonb_agg(to_jsonb(tit) || jsonb_build_object('pagamentos',
        coalesce((select jsonb_agg(jsonb_build_object('data', p."DataPagamento", 'valor', p."ValorPago", 'forma', p."FormaPagamento", 'origem', p."OrigemPagamento",
          'status', p."StatusPagamento", 'extrato', p."ConfirmacaoExtrato") order by p."DataPagamento") from pag p where p."IDTitulo" = tit."IDTitulo"), '[]'))
        order by tit."DataVencimento", tit."NumeroParcela") from tit), '[]'),
    'totais', (select jsonb_build_object('n', count(*),
        'previsto', coalesce(sum("ValorPrevisto") filter (where estado not in ('Renegociado','Baixado','Estornado','Cancelado')),0),
        'recebido', coalesce(sum("ValorRecebido"),0),
        'aberto', coalesce(sum("ValorPrevisto") filter (where estado in ('A vencer','Vencido')),0),
        'vencido', coalesce(sum("ValorPrevisto") filter (where estado = 'Vencido'),0),
        'n_vencido', count(*) filter (where estado = 'Vencido'),
        'proximo', min("DataVencimento") filter (where estado = 'A vencer')) from tit),
    'renegociacoes', coalesce((select jsonb_agg(to_jsonb(rg) order by rg."DataRenegociacao") from renegociacoes rg where rg."IDContrato" = c."IDContrato"), '[]'),
    'outros', coalesce((select jsonb_agg(jsonb_build_object('IDContrato', o."IDContrato", 'curso', cu."NomeCurso", 'item', o."ItemVendido", 'status', o."StatusContrato",
        'aberto', o."ValorEmAberto", 'vencido', o."ValorVencido") order by o."DataContrato" desc nulls last)
        from contratos_financeiros o left join cursos cu on cu."IDCurso" = o."IDCurso" where o."IDAluno" = c."IDAluno" and o."IDContrato" <> c."IDContrato"), '[]'),
    'soltos', (select count(*) from titulos_financeiros s where s."IDAluno" = c."IDAluno" and coalesce(s."IDContrato",'') = ''),
    'hoje', hoje
  ) into r;
  return r;
end $$;

-- contratos do mesmo aluno que podem receber um título solto, do mais provável ao menos provável
create or replace function fin_contratos_candidatos(p_titulo text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare t titulos_financeiros; r jsonb;
begin
  select * into t from titulos_financeiros where "IDTitulo" = p_titulo;
  if t."IDTitulo" is null then return '[]'; end if;
  select coalesce(jsonb_agg(x order by x.pontos desc, x.data desc nulls last), '[]') into r from (
    select c."IDContrato", c."IDMatrícula", cu."NomeCurso" curso, coalesce(tu."NomeExibicao", tu."NomeTurma") turma, c."ItemVendido" item, c."StatusContrato" status,
      coalesce(c."DataContrato", c."DataVenda") data, c."ValorContratado" valor, c."ValorParcelaPadrao" parcela,
      -- pontos: vencimento dentro do período do contrato, valor igual à parcela padrão, mesma empresa (origem)
      (case when coalesce(c."DataContrato", c."DataVenda") is not null and t."DataVencimento" between coalesce(c."DataContrato", c."DataVenda") - 60 and coalesce(c."DataContrato", c."DataVenda") + 1200 then 2 else 0 end
       + case when c."ValorParcelaPadrao" is not null and abs(c."ValorParcelaPadrao" - coalesce(t."ValorPrevisto",0)) < 1 then 2 else 0 end
       + case when coalesce(c."GatewaysUtilizados",'') <> '' and coalesce(t."Origem",'') <> '' and position(lower(split_part(t."Origem",' ',1)) in lower(c."GatewaysUtilizados")) > 0 then 1 else 0 end) pontos
    from contratos_financeiros c
    left join cursos cu on cu."IDCurso" = c."IDCurso" left join turmas tu on tu."IDTurma" = c."IDTurma"
    where c."IDAluno" = t."IDAluno") x;
  return r;
end $$;
revoke execute on function fin_contratos_candidatos(text) from public, anon, authenticated;

-- ---------- contratos de um aluno (Contas a Receber e ficha) ----------
create or replace function fin_aluno_contratos(p_aluno text default null, p_cpf text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare a alunos; cpf text := regexp_replace(coalesce(p_cpf,''),'\D','','g');
begin
  if not fin_contratos_pode() then raise exception 'Seu acesso não inclui os contratos.'; end if;
  if coalesce(p_aluno,'') <> '' then select * into a from alunos where "IDAluno" = p_aluno;
  elsif length(cpf) = 11 then select * into a from alunos where regexp_replace(coalesce("CPF",''),'\D','','g') = cpf order by "IDAluno" limit 1; end if;
  if a."IDAluno" is null then return jsonb_build_object('achou', false); end if;
  return jsonb_build_object('achou', true,
    'aluno', jsonb_build_object('IDAluno', a."IDAluno", 'nome', initcap(lower(trim(a."NomeCompleto"))), 'cpf', a."CPF"),
    'contratos', coalesce((select jsonb_agg(jsonb_build_object('IDContrato', c."IDContrato", 'curso', cu."NomeCurso", 'turma', coalesce(tu."NomeExibicao", tu."NomeTurma"),
        'item', c."ItemVendido", 'status', c."StatusContrato", 'situacao', c."SituacaoFinanceira", 'contratado', c."ValorContratado", 'recebido', c."ValorRecebido",
        'aberto', c."ValorEmAberto", 'vencido', c."ValorVencido", 'data', coalesce(c."DataContrato", c."DataVenda")) order by coalesce(c."ValorVencido",0) desc, coalesce(c."DataContrato", c."DataVenda") desc nulls last)
      from contratos_financeiros c left join cursos cu on cu."IDCurso" = c."IDCurso" left join turmas tu on tu."IDTurma" = c."IDTurma" where c."IDAluno" = a."IDAluno"), '[]'),
    'soltos', coalesce((select jsonb_agg(jsonb_build_object('IDTitulo', t."IDTitulo", 'venc', t."DataVencimento", 'valor', t."ValorPrevisto", 'descricao', t."Descricao",
        'origem', t."Origem", 'estado', fin_titulo_estado(t)) order by t."DataVencimento") from titulos_financeiros t where t."IDAluno" = a."IDAluno" and coalesce(t."IDContrato",'') = ''), '[]'));
end $$;

-- ---------- títulos sem contrato ----------
create or replace function fin_titulos_sem_contrato(p_busca text default '', p_so_abertos boolean default true, p_limite int default 50, p_offset int default 0) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb; q text := lower(trim(coalesce(p_busca,''))); qd text := regexp_replace(coalesce(p_busca,''),'\D','','g');
begin
  if not fin_contratos_pode() then raise exception 'Seu acesso não inclui os contratos.'; end if;
  with b as (
    select t."IDTitulo", t."IDAluno", t."DataVencimento", t."ValorPrevisto", t."Descricao", t."Origem", t."ClassificacaoTitulo", fin_titulo_estado(t) estado,
      initcap(lower(trim(a."NomeCompleto"))) nome, a."CPF" cpf,
      (select count(*) from contratos_financeiros c where c."IDAluno" = t."IDAluno") n_contratos,
      case when coalesce(t."IDContrato",'') <> '' then 'Contrato não existe mais' when a."IDAluno" is null then 'Aluno não encontrado' else 'Sem contrato' end motivo
    from titulos_financeiros t left join alunos a on a."IDAluno" = t."IDAluno"
    where (coalesce(t."IDContrato",'') = '' or not exists (select 1 from contratos_financeiros c where c."IDContrato" = t."IDContrato"))
      and (not p_so_abertos or (t."SituacaoOriginal" in ('A receber','Vencido') and t."DataRecebimento" is null))
      and (q = '' or lower(a."NomeCompleto") like '%' || q || '%' or (qd <> '' and length(qd) >= 5 and regexp_replace(coalesce(a."CPF",''),'\D','','g') like '%' || qd || '%')
           or lower(coalesce(t."Descricao",'')) like '%' || q || '%' or lower(t."IDTitulo") = q or lower(coalesce(t."Origem",'')) like '%' || q || '%')
  ), pag as (select * from b order by (estado = 'Vencido') desc, "DataVencimento" limit greatest(1, least(p_limite, 200)) offset greatest(0, p_offset))
  select jsonb_build_object('n', (select count(*) from b), 'v', (select coalesce(sum("ValorPrevisto"),0) from b),
    'por_motivo', (select coalesce(jsonb_object_agg(motivo, n), '{}') from (select motivo, count(*) n from b group by 1) m),
    'linhas', coalesce((select jsonb_agg(to_jsonb(pag) || jsonb_build_object('sugestao', (select case when (k->0->>'pontos')::int >= 2 and coalesce((k->1->>'pontos')::int, -1) < (k->0->>'pontos')::int then k->0 end
        from (select fin_contratos_candidatos(pag."IDTitulo") k) kk)) order by (pag.estado = 'Vencido') desc, pag."DataVencimento") from pag), '[]'),
    'pode_vincular', fin_contratos_admin())
  into r;
  return r;
end $$;

-- ---------- ligar um título solto a um contrato do mesmo aluno ----------
create or replace function fin_vincular_titulo(p_titulo text, p_contrato text, p_motivo text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare t titulos_financeiros; c contratos_financeiros;
begin
  if not fin_contratos_admin() then raise exception 'Só quem administra o Contas a Receber pode ligar títulos a contratos.'; end if;
  select * into t from titulos_financeiros where "IDTitulo" = p_titulo for update;
  if t."IDTitulo" is null then raise exception 'Título não encontrado (só títulos ativos podem ser ligados).'; end if;
  select * into c from contratos_financeiros where "IDContrato" = p_contrato;
  if c."IDContrato" is null then raise exception 'Contrato não encontrado.'; end if;
  if c."IDAluno" is distinct from t."IDAluno" then raise exception 'O contrato é de outro aluno.'; end if;
  insert into fin_vinculos_log (autor, "IDTitulo", contrato_antes, contrato_depois, matricula_antes, matricula_depois, motivo)
    values (portal_meu_email(), t."IDTitulo", t."IDContrato", c."IDContrato", t."IDMatrícula", c."IDMatrícula", nullif(trim(coalesce(p_motivo,'')),''));
  update titulos_financeiros set "IDContrato" = c."IDContrato", "IDMatrícula" = c."IDMatrícula",
    "ClassificacaoTitulo" = case when "ClassificacaoTitulo" = 'Sem matrícula vinculada' then null else "ClassificacaoTitulo" end, updated_at = now()
  where "IDTitulo" = t."IDTitulo";
  return jsonb_build_object('ok', true, 'IDTitulo', t."IDTitulo", 'IDContrato', c."IDContrato");
end $$;

revoke execute on function fin_contratos_lista(text, text, text, int, int) from public, anon;
revoke execute on function fin_contrato_detalhe(text, text) from public, anon;
revoke execute on function fin_aluno_contratos(text, text) from public, anon;
revoke execute on function fin_titulos_sem_contrato(text, boolean, int, int) from public, anon;
revoke execute on function fin_vincular_titulo(text, text, text) from public, anon;
grant execute on function fin_contratos_lista(text, text, text, int, int), fin_contrato_detalhe(text, text), fin_aluno_contratos(text, text),
  fin_titulos_sem_contrato(text, boolean, int, int), fin_vincular_titulo(text, text, text), fin_contratos_pode(), fin_contratos_admin() to authenticated;
