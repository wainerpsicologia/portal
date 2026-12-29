-- 29/12/2026: com_painel_consultora devolve em cada venda 'matriculas' [{id, status}], a matrícula daquela venda:
-- pelo número do negócio (MT9P<negócio> ou MT9P<negócio>__<curso>, criada pela central) e, nas da Hotmart, pelo aluno e pela data.
-- A tela cruza esses ids com cora_andamento (mesma fonte do Acompanhamento das solicitações).
-- Antes a tela lia v.matricula, que a função deixou de devolver em 24/12, e quase toda venda aparecia "Sem matrícula no CORA".
do $do$
declare d text := pg_get_functiondef('public.com_painel_consultora(text,text)'::regprocedure); n text;
begin
  if d like '%''matriculas''%' then return; end if;
  n := replace(d, $a$          'contrato', (select jsonb_build_object('status', d."Status", 'assinado_em'$a$,
$b$          'matriculas', coalesce(
             (select jsonb_agg(jsonb_build_object('id', m."IDMatrícula", 'status', m."StatusMatricula")) from matriculas m
               where v.deal_id is not null and (m."IDMatrícula" = 'MT9P' || v.deal_id or m."IDMatrícula" like 'MT9P' || v.deal_id || '\_\_%')),
             (select jsonb_agg(jsonb_build_object('id', m."IDMatrícula", 'status', m."StatusMatricula")) from matriculas m join alunos a on a."IDAluno" = m."IDAluno"
               where m."IDMatrícula" not like 'MT9P%' and m."DataEntrada" between v.dia - 5 and v.dia + 15
                 and ((coalesce(v.email, '') <> '' and public.cora_aluno_emails(a."Email", a."EmailMoodle", a."EmailsAlternativos") @> array[lower(btrim(v.email))])
                   or nome_chave(a."NomeCompleto") = nome_chave(v.aluno))), '[]'::jsonb),
          'contrato', (select jsonb_build_object('status', d."Status", 'assinado_em'$b$);
  if n = d then raise exception 'trecho não encontrado'; end if;
  execute n;
end $do$;
