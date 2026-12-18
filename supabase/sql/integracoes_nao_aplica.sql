-- =====================================================================
-- "Não se aplica" por linha e por automação no mapeamento das integrações
-- Ex.: workshop sem contrato, sem Moodle ou sem cobrança no Omie.
-- Fica numa tabela própria (não na planilha), então a cópia da planilha a cada 5 min não apaga.
-- Só muda a conferência da tela (cora_integracao_checar): as automações do n8n continuam rodando igual.
-- =====================================================================

create table if not exists public.cora_integracoes_nao_aplica (
  id_integracao text not null,
  automacao text not null check (automacao in ('venda', 'matricula', 'prazo', 'moodle', 'email', 'contrato', 'omie', 'bot', 'sophia')),
  motivo text not null check (length(btrim(motivo)) >= 3),
  por text,
  em timestamptz not null default now(),
  primary key (id_integracao, automacao)
);
alter table public.cora_integracoes_nao_aplica enable row level security;
drop policy if exists portal_ler on public.cora_integracoes_nao_aplica;
create policy portal_ler on public.cora_integracoes_nao_aplica for select to authenticated
  using ((select portal_tem('integracoes.mapeamento')));
revoke all on public.cora_integracoes_nao_aplica from anon;
grant select on public.cora_integracoes_nao_aplica to authenticated;

-- histórico aceita a nova ação
alter table public.cora_integracoes_hist drop constraint if exists cora_integracoes_hist_acao_check;
alter table public.cora_integracoes_hist add constraint cora_integracoes_hist_acao_check
  check (acao in ('criar', 'alterar', 'ativar', 'desativar', 'planilha', 'fonte', 'nao_aplica', 'aplica'));

-- Ligar/desligar a conferência de uma automação numa linha (p_aplica = false exige motivo)
create or replace function public.cora_integracao_nao_aplica(p_id text, p_automacao text, p_aplica boolean, p_motivo text default null)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare quem text := lower(coalesce(auth.jwt()->>'email', '')); ant record; tinha boolean;
begin
  if not (select portal_tem('integracoes.mapeamento_editar')) then
    raise exception 'Sem permissão para editar o mapeamento das integrações.';
  end if;
  if not exists (select 1 from cora_integracoes where id = p_id) then raise exception 'Linha % não encontrada.', p_id; end if;
  if p_automacao not in ('venda', 'matricula', 'prazo', 'moodle', 'email', 'contrato', 'omie', 'bot', 'sophia') then
    raise exception 'Automação desconhecida: %', p_automacao;
  end if;
  select * into ant from cora_integracoes_nao_aplica where id_integracao = p_id and automacao = p_automacao;
  tinha := found;
  if p_aplica then
    if not tinha then return jsonb_build_object('ok', true, 'mudou', false); end if;
    delete from cora_integracoes_nao_aplica where id_integracao = p_id and automacao = p_automacao;
    insert into cora_integracoes_hist (id_integracao, acao, campos, antes, depois, por)
      values (p_id, 'aplica', array[p_automacao], jsonb_build_object(p_automacao, 'não se aplica: ' || ant.motivo), jsonb_build_object(p_automacao, 'conferir'), quem);
  else
    if coalesce(length(btrim(p_motivo)), 0) < 3 then raise exception 'Escreva o motivo (por que esta automação não se aplica a esta linha).'; end if;
    insert into cora_integracoes_nao_aplica (id_integracao, automacao, motivo, por, em)
      values (p_id, p_automacao, btrim(p_motivo), quem, now())
      on conflict (id_integracao, automacao) do update set motivo = excluded.motivo, por = excluded.por, em = now();
    insert into cora_integracoes_hist (id_integracao, acao, campos, antes, depois, motivo, por)
      values (p_id, 'nao_aplica', array[p_automacao], jsonb_build_object(p_automacao, case when tinha then 'não se aplica: ' || ant.motivo else 'conferir' end), jsonb_build_object(p_automacao, 'não se aplica'), btrim(p_motivo), quem);
  end if;
  return jsonb_build_object('ok', true, 'mudou', true);
end $$;
revoke execute on function public.cora_integracao_nao_aplica(text, text, boolean, text) from public, anon;
grant execute on function public.cora_integracao_nao_aplica(text, text, boolean, text) to authenticated;

-- A conferência (cora_integracao_checar, em integracoes_prontidao.sql) troca o item marcado por
-- n = 'na' com o motivo, quem e quando; 'na' não conta para a situação da linha.
