-- 29/12/2026: "Andamento das solicitações" vira página própria: Educacional › Acompanhamento das solicitações
-- (permissão educacional.solicitacoes). Quem não tem Novos nem a ficha completa dos alunos recebe só o andamento:
-- aluno, curso/turma, tipo e etapas; sem mensagens, motivos, observações, diagnóstico nem links.
create or replace function public.cora_andamento_resumido(p jsonb)
returns jsonb language sql immutable set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'tipo', i->'tipo', 'sub', i->'sub', 'ref', i->'ref', 'aluno', i->'aluno', 'titulo', i->'titulo',
      'quando', i->'quando', 'quem', i->'quem', 'inicio', i->'inicio', 'situacao', i->'situacao',
      'etapas', (select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('k', e->'k', 'n', e->'n', 'st', e->'st', 'em', e->'em', 'prazo', e->'prazo', 'mao', e->'mao')) order by eo), '[]'::jsonb)
                 from jsonb_array_elements(coalesce(i->'etapas', '[]'::jsonb)) with ordinality t(e, eo)))) order by o), '[]'::jsonb)
  from jsonb_array_elements(coalesce(p, '[]'::jsonb)) with ordinality x(i, o)
$$;
revoke execute on function public.cora_andamento_resumido(jsonb) from public, anon, authenticated;

-- portal_permissoes_menu e não portal_tem: portal_tem trata quem só tem uma aba (educacional.alunos#alunos) como dono da página inteira.
-- cora_andamento: muda só a porta de entrada e o retorno (o corpo é o de cora_andamento.sql e revisões seguintes)
do $do$
declare d text := pg_get_functiondef('public.cora_andamento(integer)'::regprocedure); n text;
begin
  if d like '%educacional.solicitacoes%' then return; end if;
  n := replace(d, $a$if not (select portal_tem('educacional.novos')) then raise exception 'Sem permissão para o andamento das solicitações.'; end if;$a$,
    $b$if not (select portal_tem('educacional.solicitacoes') or portal_tem('educacional.novos')) then raise exception 'Sem permissão para o acompanhamento das solicitações.'; end if;
  v_completo := coalesce(portal_permissoes_menu() && array['*', 'educacional', 'educacional.novos', 'educacional.alunos'], false);$b$);
  if n = d then raise exception 'porta de entrada não encontrada'; end if; d := n;
  n := replace(d, 'v_out jsonb;', 'v_out jsonb; v_completo boolean;'); if n = d then raise exception 'declare não encontrado'; end if; d := n;
  n := replace(d, $a$'itens', v_out,$a$, $b$'completo', v_completo, 'itens', case when v_completo then v_out else cora_andamento_resumido(v_out) end,$b$);
  if n = d then raise exception 'retorno não encontrado'; end if;
  execute n;
end $do$;

-- quem lida com alunos: Educacional, Financeiro, Marketing e Comercial (com as consultoras)
update public.portal_grupos set permissoes = array_append(permissoes, 'educacional.solicitacoes')
 where id in ('educacional','pedagogico','financeiro','sup-financeiro','marketing','sup-marketing','comercial','sup-comercial','consultoras')
   and not ('educacional.solicitacoes' = any (permissoes));
