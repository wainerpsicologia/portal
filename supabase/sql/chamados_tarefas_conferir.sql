-- 21/12/2026 · Chamado ↔ Minhas tarefas
-- A ligação em tempo real já existe: triggers chamados_tarefa (chamado → tarefa, via chamado_tarefa_sync)
-- e minha_tarefas_chamado (tarefa → chamado). Concluir o chamado marca a tarefa como Feita, e vice-versa.
-- Aqui: (1) os 16 chamados concluídos antes da ligação (02/12 a 17/12) viraram tarefas Feita com a data real
-- de conclusão, sem notificação; (2) rede de segurança a cada 10 min (pg_cron) que realinha qualquer chamado
-- cuja tarefa ficou fora de sincronia.
create or replace function public.chamados_tarefas_conferir()
returns integer language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in
    select c.id from chamados c left join minha_tarefas t on t.chamado_id = c.id
    where (c.status = 'Concluído' and t.id is not null and t.status <> 'Feita')
       or (c.status = 'Em andamento' and t.id is not null and t.status = 'A fazer')
       or (c.status in ('Aberto','Em análise','Aguardando','Em andamento') and t.id is null
           and (nullif(trim(coalesce(c.responsavel,'')),'') is not null or coalesce(c.area,'sistemas') = 'sistemas'))
       or (c.status = 'Cancelado' and t.id is not null and t.status <> 'Feita')
  loop
    perform chamado_tarefa_sync(r.id); n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.chamados_tarefas_conferir() from anon, authenticated, public;
select cron.schedule('chamados-tarefas-conferir', '*/10 * * * *', 'select public.chamados_tarefas_conferir()');
