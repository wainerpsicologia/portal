-- Conteúdos retirados do Calendário de conteúdo (ex.: limpeza da semana de 14 a 20/12/2026), guardados para poder voltar.
-- RLS ligado e sem política: ninguém lê pelo portal.
create table if not exists public.mkt_conteudo_arquivo (
  id uuid primary key,
  dados jsonb not null,
  motivo text,
  arquivado_em timestamptz not null default now()
);
alter table public.mkt_conteudo_arquivo enable row level security;
revoke all on public.mkt_conteudo_arquivo from anon, authenticated;

-- Minha agenda: mesmos nomes de status do calendário
do $do$ declare d text; begin
  d := pg_get_functiondef('public.minha_agenda_marcados(date,date)'::regprocedure);
  d := replace(d, $a$then 'Em produção' else 'Planejado' end$a$, $a$then 'Em andamento' else 'A fazer' end$a$);
  execute d;
end $do$;

-- Para devolver ao calendário (desligue antes o gatilho mkt_conteudo_antes, para não reenviar avisos):
-- insert into mkt_conteudo select (jsonb_populate_record(null::mkt_conteudo, dados)).* from mkt_conteudo_arquivo where motivo = 'limpeza semana 14 a 20/12/2026';
