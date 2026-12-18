-- 18/12/2026 · Regras de acesso da fin_docs (Caixa Wainer e Contas a Receber)
-- Antes: (select fin_pode(painel)) — dependia da linha, então era conferido linha por linha e,
-- com ~1.600 linhas (contas a pagar + anexos), a leitura do Caixa estourava o statement timeout.
-- Agora a permissão vira initplan (conferida uma vez por consulta). Quem acessa continua igual.
drop policy if exists fin_docs_ler on public.fin_docs;
drop policy if exists fin_docs_ins on public.fin_docs;
drop policy if exists fin_docs_upd on public.fin_docs;
drop policy if exists fin_docs_del on public.fin_docs;
create policy fin_docs_ler on public.fin_docs for select using ((painel = 'caixa' and (select portal_tem('financeiro.caixa'))) or (painel = 'receber' and (select portal_tem('financeiro.receber'))));
create policy fin_docs_ins on public.fin_docs for insert with check ((painel = 'caixa' and (select portal_tem('financeiro.caixa'))) or (painel = 'receber' and (select portal_tem('financeiro.receber'))));
create policy fin_docs_upd on public.fin_docs for update using ((painel = 'caixa' and (select portal_tem('financeiro.caixa'))) or (painel = 'receber' and (select portal_tem('financeiro.receber')))) with check ((painel = 'caixa' and (select portal_tem('financeiro.caixa'))) or (painel = 'receber' and (select portal_tem('financeiro.receber'))));
create policy fin_docs_del on public.fin_docs for delete using ((painel = 'caixa' and (select portal_tem('financeiro.caixa'))) or (painel = 'receber' and (select portal_tem('financeiro.receber'))));
