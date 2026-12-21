-- 21/12/2026 · BPO no Caixa Wainer (Contas a pagar)
-- Permissão financeiro.caixa_bpo (grupo "BPO financeiro"): vê só Contas a pagar, sem alterar nada,
-- recebe aviso no CORA Wainer (sino + push) e e-mail quando entra conta nova, e marca "BPO viu" em cada conta.
--   · leitura: fin_docs (painel caixa: payables, attfiles, blobs, cashcfg) — escrita continua só com financeiro.caixa
--   · fin_bpo_visto(id, visto): única escrita do BPO (grava dados.bpo = {at, por, nome} na conta)
--   · dados.bpo some sozinho quando a equipe muda data, valor, fornecedor, empresa, descrição, NF, CNPJ ou anexos
--   · fin_pagar_avisos: registro de cada conta nova (alimenta o aviso no sino e o e-mail "contas_pagar_novas")

-- ---------- grupo ----------
insert into public.portal_grupos(id, nome, descricao, permissoes)
values ('bpo', 'BPO financeiro', 'Empresa de BPO: acompanha as contas a pagar do Caixa Wainer (só leitura), recebe aviso de conta nova e marca o que já viu.',
        array['financeiro.caixa_bpo'])
on conflict (id) do update set nome = excluded.nome, descricao = excluded.descricao, permissoes = excluded.permissoes, atualizado_em = now();

-- ---------- leitura da fin_docs para o BPO ----------
drop policy if exists fin_docs_ler on public.fin_docs;
create policy fin_docs_ler on public.fin_docs for select using (
     (painel = 'caixa' and (select portal_tem('financeiro.caixa')))
  or (painel = 'receber' and (select portal_tem('financeiro.receber')))
  or (painel = 'caixa' and colecao in ('payables', 'attfiles', 'blobs', 'cashcfg') and (select portal_tem('financeiro.caixa_bpo'))));

-- ---------- visto do BPO ----------
-- quem é do BPO: grupo ou permissão extra com financeiro.caixa_bpo (não vale o "*" de quem vê tudo)
create or replace function public.fin_bpo_emails() returns setof text language sql stable security definer set search_path = public as $$
  select lower(u.email) from portal_usuarios u left join portal_grupos g on g.id = u.grupo
   where u.ativo is not false
     and ('financeiro.caixa_bpo' = any(coalesce(g.permissoes, '{}')) or 'financeiro.caixa_bpo' = any(coalesce(u.permissoes_extras, '{}')));
$$;
revoke execute on function public.fin_bpo_emails() from anon, authenticated, public;

-- marca/desmarca: só quem é do BPO (ou quem tem tudo, para conferir a tela)
create or replace function public.fin_bpo_visto(p_id text, p_visto boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  if not (portal_meu_email() in (select fin_bpo_emails()) or '*' = any(portal_permissoes())) then
    raise exception 'Só o BPO marca o visto.';
  end if;
  if p_visto then
    v := jsonb_build_object('at', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), 'por', portal_meu_email(),
                            'nome', coalesce((select u.nome from portal_usuarios u where lower(u.email) = portal_meu_email()), portal_meu_email()));
  end if;
  perform set_config('fin.bpo_visto', '1', true);
  update fin_docs set dados = case when p_visto then (dados - 'bpoAlt') || jsonb_build_object('bpo', v) else dados - 'bpo' end, atualizado_em = now()
   where painel = 'caixa' and colecao = 'payables' and id = p_id;
  if not found then raise exception 'Conta não encontrada.'; end if;
  perform set_config('fin.bpo_visto', '', true);
  return v;
end $$;
revoke execute on function public.fin_bpo_visto(text, boolean) from anon, public;
grant execute on function public.fin_bpo_visto(text, boolean) to authenticated;

-- regravar a conta sem mexer no que o BPO viu mantém o visto; mudar data, valor, fornecedor, empresa, descrição, NF,
-- CNPJ ou anexos tira o visto e marca dados.bpoAlt (a conta volta para a faixa "Sem visto do BPO")
create or replace function public.fin_bpo_manter() returns trigger language plpgsql set search_path = public as $$
declare k text[] := array['date','valor','fornecedor','empresa','desc','nf','doc','anexos'];
begin
  if current_setting('fin.bpo_visto', true) = '1' then return new; end if;
  if old.dados ? 'bpoAlt' and not (new.dados ? 'bpoAlt') and not (new.dados ? 'bpo') then
    new.dados := new.dados || jsonb_build_object('bpoAlt', old.dados->'bpoAlt');
  end if;
  if old.dados ? 'bpo' then
    if (select jsonb_object_agg(x, new.dados->x) from unnest(k) x) is distinct from (select jsonb_object_agg(x, old.dados->x) from unnest(k) x) then
      new.dados := (new.dados - 'bpo') || jsonb_build_object('bpoAlt', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));
    elsif not (new.dados ? 'bpo') then
      new.dados := new.dados || jsonb_build_object('bpo', old.dados->'bpo');
    end if;
  end if;
  return new;
end $$;
drop trigger if exists fin_bpo_manter on public.fin_docs;
create trigger fin_bpo_manter before update on public.fin_docs
  for each row when (new.painel = 'caixa' and new.colecao = 'payables') execute function public.fin_bpo_manter();

-- ---------- contas novas: registro, aviso no sino e e-mail ----------
-- início do acompanhamento: a faixa "Sem visto do BPO" mostra as contas lançadas a partir daqui (cashcfg/bpo.desde)
insert into public.fin_docs(painel, colecao, id, dados, atualizado_por)
values ('caixa', 'cashcfg', 'bpo', jsonb_build_object('desde', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')), 'sistemas (BPO)')
on conflict (painel, colecao, id) do nothing;
create table if not exists public.fin_pagar_avisos(
  id bigserial primary key,
  conta_id text not null,
  empresa text, fornecedor text, valor numeric, venc date,
  por text,
  criado_em timestamptz not null default now());
alter table public.fin_pagar_avisos enable row level security;
drop policy if exists fin_pagar_avisos_ler on public.fin_pagar_avisos;
create policy fin_pagar_avisos_ler on public.fin_pagar_avisos for select to authenticated
  using ((select portal_tem('financeiro.caixa')) or (select portal_tem('financeiro.caixa_bpo')));

-- valor com centavos (email_brl arredonda para reais)
create or replace function public.fin_brl(v numeric) returns text language sql immutable as $$
  select case when v is null then '' else 'R$ ' || translate(to_char(v, 'FM999,999,999,990.00'), ',.', '.,') end
$$;

create or replace function public.fin_pagar_nova() returns trigger language plpgsql security definer set search_path = public as $$
declare e text; n_id bigint; n_desde timestamptz; qtd int; linha text;
begin
  insert into fin_pagar_avisos(conta_id, empresa, fornecedor, valor, venc, por)
  values (new.id, new.dados->>'empresa', new.dados->>'fornecedor', nullif(new.dados->>'valor','')::numeric,
          case when new.dados->>'date' ~ '^\d{4}-\d{2}-\d{2}$' then (new.dados->>'date')::date end, new.atualizado_por);
  linha := coalesce(new.dados->>'fornecedor', 'Conta') || ' · ' || coalesce(new.dados->>'empresa', '') || ' · '
        || fin_brl(nullif(new.dados->>'valor','')::numeric)
        || case when new.dados->>'date' ~ '^\d{4}-\d{2}-\d{2}$' then ' · vence ' || to_char((new.dados->>'date')::date, 'DD/MM/YYYY') else '' end;
  for e in select x from fin_bpo_emails() x where x <> lower(coalesce(new.atualizado_por, '')) loop
    n_id := null;
    -- várias contas seguidas (recorrência, importação) viram um aviso só enquanto ele não é lido (30 min)
    select id, criada_em into n_id, n_desde from portal_notificacoes
     where para = e and lida_em is null and link like '%financeiro/caixa/%' and (titulo = 'Conta a pagar nova' or titulo like '% contas a pagar novas') and criada_em > now() - interval '30 minutes'
     order by id desc limit 1;
    if n_id is null then
      insert into portal_notificacoes(para, de, titulo, texto, link)
      values (e, new.atualizado_por, 'Conta a pagar nova', linha, 'financeiro/caixa/#contas-a-pagar');
    else
      select count(*) into qtd from fin_pagar_avisos where criado_em >= n_desde - interval '1 second';
      update portal_notificacoes set titulo = qtd || ' contas a pagar novas', texto = 'A última: ' || linha where id = n_id;
    end if;
  end loop;
  return null;
end $$;
drop trigger if exists fin_pagar_nova on public.fin_docs;
create trigger fin_pagar_nova after insert on public.fin_docs
  for each row when (new.painel = 'caixa' and new.colecao = 'payables') execute function public.fin_pagar_nova();

-- E-mail: gatilho "contas_pagar_novas" acrescentado em email_gatilho (migração fin_caixa_bpo_email: um DO que lê a função
-- atual e insere o ramo antes do último "end if"). Se email_gatilho for recriado, este ramo precisa ir junto:
--   elsif p_gat = 'contas_pagar_novas' then
--     return query
--       select null::text, null::text, 'cp:' || max(a.id)::text,
--         jsonb_build_object('qtd', count(*)::text, 'total', fin_brl(sum(a.valor)),
--           'lista', email_ul(string_agg(email_li('<b>' || email_esc(coalesce(a.fornecedor,'—')) || '</b> · ' || email_esc(coalesce(a.empresa,''))
--              || ' · ' || fin_brl(a.valor) || coalesce(' · vence ' || to_char(a.venc, 'DD/MM/YYYY'), '')), '' order by a.venc nulls last, a.id)
--              filter (where a.rn <= 40)) || case when count(*) > 40 then '<p>… e mais ' || (count(*) - 40) || ' contas no CORA Wainer.</p>' else '' end,
--           'link', url || 'financeiro/caixa/#contas-a-pagar')
--       from (select x.*, row_number() over (order by x.venc nulls last, x.id) rn from fin_pagar_avisos x
--              where case when p_forcar then x.id > (select coalesce(max(id), 0) - 3 from fin_pagar_avisos) else x.criado_em >= coalesce(p_desde, now()) end) a
--       having count(*) > 0;
-- Regra: portal_email_regras id 'contas_pagar_bpo', gatilho 'contas_pagar_novas', ativo, dest {"grupos":["bpo"]},
--   assunto '🧾 {{qtd}} conta(s) a pagar nova(s) no Caixa Wainer', botão 'Ver as contas a pagar'.
