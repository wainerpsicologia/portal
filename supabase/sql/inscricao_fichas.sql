-- Ficha de inscrição pública (cora.wainerpsicologia.com.br/inscricao/), no lugar da ficha do Jotform.
-- Página pública → RPC inscricao_enviar → tabela inscricao_fichas (também é a fila) → fluxo n8n
-- "LEADS · Ficha de inscrição do Cora Wainer → Pipedrive". A ficha fica gravada antes de falar com o Pipedrive.

create table if not exists public.inscricao_fichas (
  id bigint generated always as identity primary key,
  recebido_em timestamptz not null default now(),
  nome text not null,
  cpf text,
  email text not null,
  celular text not null,
  formacao text,
  dados jsonb not null,
  situacao text not null default 'pendente' check (situacao in ('pendente','processando','gravada','conferir','erro')),
  tentativas int not null default 0,
  pego_em timestamptz,
  processado_em timestamptz,
  pessoa_id bigint,
  alertas jsonb not null default '[]'::jsonb,
  erro text
);
create index if not exists inscricao_fichas_recebido on public.inscricao_fichas (recebido_em desc);
create index if not exists inscricao_fichas_fila on public.inscricao_fichas (id) where situacao in ('pendente','processando');
alter table public.inscricao_fichas enable row level security;
revoke all on public.inscricao_fichas from anon, authenticated;
grant select on public.inscricao_fichas to authenticated;
drop policy if exists inscricao_fichas_ver on public.inscricao_fichas;
create policy inscricao_fichas_ver on public.inscricao_fichas for select to authenticated
  using ((select portal_tem('comercial.fichas')));

-- acorda o fluxo do n8n (não leva dado nenhum; o fluxo busca a ficha com a credencial dele)
create or replace function public.inscricao_acordar() returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform net.http_post(url := 'https://wainer.vps-kinghost.net/webhook/ficha-inscricao-cora',
    body := '{"acordar":true}'::jsonb, headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 8000);
exception when others then null; -- o fluxo também confere a fila sozinho
end $$;
revoke execute on function public.inscricao_acordar() from public, anon, authenticated;

create or replace function public.inscricao_enviar(d jsonb) returns json
language plpgsql security definer set search_path to 'public' as $$
declare
  j jsonb := '{}'::jsonb; k text;
  lim jsonb := '{"primeiro_nome":60,"sobrenome":120,"estado_civil":30,"genero":30,"rg":20,"email":120,"escolaridade":40,"formacao":60,"crp":12,"crm":20,"instituicao":150,"especifique":100,"previsao_graduacao":10,"estado_conselho":2,"rua":120,"numero":20,"complemento":80,"bairro":80,"cidade":80,"uf":2,"nome_social":120,"instagram":60,"atendimento_especial":800}'::jsonb;
  v_cpf text := nullif(regexp_replace(coalesce(d->>'cpf',''),'\D','','g'),'');
  v_cel text := regexp_replace(coalesce(d->>'celular',''),'\D','','g');
  v_fixo text := regexp_replace(coalesce(d->>'telefone_fixo',''),'\D','','g');
  v_cep text := trim(coalesce(d->>'cep',''));
  v_sem_cpf boolean := coalesce((d->>'sem_cpf')::boolean, false); -- estrangeiro que não tem CPF
  v_sem_crp boolean := coalesce((d->>'sem_crp')::boolean, false);
  v_nasc date; f text; v_id bigint;
begin
  if jsonb_typeof(d) is distinct from 'object' or length(d::text) > 12000 then raise exception 'Não foi possível ler a ficha.'; end if;
  if coalesce(d->>'site','') <> '' then return json_build_object('ok', true); end if; -- armadilha para robôs
  if (select count(*) from inscricao_fichas where recebido_em > now() - interval '10 minutes') >= 100 then
    raise exception 'Muitos envios agora. Tente de novo em alguns minutos.'; end if;

  for k in select jsonb_object_keys(lim) loop
    j := j || jsonb_build_object(k, left(trim(regexp_replace(coalesce(d->>k,''),'\s+',' ','g')), (lim->>k)::int));
  end loop;
  j := j || jsonb_build_object('email', lower(j->>'email'));

  if length(j->>'primeiro_nome') < 2 then raise exception 'Informe o primeiro nome.'; end if;
  if length(j->>'sobrenome') < 2 then raise exception 'Informe o sobrenome completo.'; end if;
  begin v_nasc := (d->>'nascimento')::date; exception when others then v_nasc := null; end;
  if v_nasc is null or v_nasc < date '1900-01-01' then raise exception 'Confira a data de nascimento.'; end if;
  if v_nasc > (current_date - interval '18 years')::date then raise exception 'A inscrição é para maiores de 18 anos.'; end if;
  if v_sem_cpf then v_cpf := null; elsif v_cpf is null then raise exception 'Informe o CPF.'; end if;
  if v_cpf is not null and not cpf_valido(v_cpf) then raise exception 'CPF inválido. Confira os números.'; end if;
  if j->>'estado_civil' not in ('Solteiro(a)','Casado(a)','Divorciado(a)','União estável','Viúvo(a)') then raise exception 'Escolha o estado civil.'; end if;
  if j->>'genero' not in ('Feminino','Masculino','Não-Binário','Outros') then raise exception 'Escolha o gênero.'; end if;
  if not v_sem_cpf then j := j || '{"rg":""}'; elsif j->>'rg' = '' then raise exception 'Informe o passaporte, RNE ou outro documento.'; end if; -- documento só para estrangeiro sem CPF
  if j->>'email' !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Confira o e-mail.'; end if;
  if v_cel like '55%' then
    if length(v_cel) not in (12,13) then raise exception 'Confira o celular com DDD.'; end if;
  elsif length(v_cel) not between 8 and 15 then raise exception 'Confira o celular com o código do país.'; end if;
  if v_fixo <> '' and length(v_fixo) not between 8 and 15 then raise exception 'Confira o telefone fixo com DDD.'; end if;
  if j->>'escolaridade' not in ('Ensino Superior Incompleto','Ensino Superior Completo','Pós-Graduação','Mestrado','Doutorado','Outros') then raise exception 'Escolha o nível de escolaridade.'; end if;

  -- mesmas regras de "mostrar se" da ficha do Jotform
  f := j->>'formacao';
  if f not in ('Psicólogo(a)','Psicólogo(a) Clínica','Estudante de Graduação de Psicologia','Psiquiatria','Estudante de Graduação de Psiquiatria','Residente de Psiquiatria','Nutrição','Fisioterapia','Outros') then raise exception 'Escolha a formação.'; end if;
  if f not in ('Psicólogo(a)','Psicólogo(a) Clínica') then v_sem_crp := false; end if;
  if f in ('Psicólogo(a)','Psicólogo(a) Clínica') then
    if not v_sem_crp and j->>'crp' = '' then raise exception 'Informe o CRP.'; end if;
    if v_sem_crp then j := j || '{"crp":""}'; end if;
    j := j || '{"crm":"","instituicao":"","especifique":"","previsao_graduacao":""}';
  elsif f = 'Psiquiatria' then
    if j->>'crm' = '' then raise exception 'Informe o CRM.'; end if;
    j := j || '{"crp":"","instituicao":"","especifique":"","previsao_graduacao":""}';
  elsif f like 'Estudante%' then
    if j->>'instituicao' = '' then raise exception 'Informe a instituição de ensino.'; end if;
    if j->>'previsao_graduacao' !~ '^20\d\d/[12]$' then raise exception 'Escolha a previsão de graduação.'; end if;
    j := j || '{"crp":"","crm":"","especifique":""}';
  elsif f = 'Outros' then
    if j->>'especifique' = '' then raise exception 'Especifique a sua formação.'; end if;
    j := j || '{"crp":"","crm":"","instituicao":"","previsao_graduacao":"","estado_conselho":""}';
  else
    j := j || '{"crp":"","crm":"","instituicao":"","especifique":"","previsao_graduacao":"","estado_conselho":""}';
  end if;
  if (f in ('Psicólogo(a)','Psicólogo(a) Clínica','Psiquiatria') or f like 'Estudante%') and not v_sem_crp and j->>'estado_conselho' !~ '^[A-Z]{2}$' then
    raise exception 'Escolha o estado do CRM, CRP ou instituição de ensino.'; end if;

  if j->>'rua' = '' or j->>'numero' = '' or j->>'cidade' = '' then raise exception 'Preencha o endereço completo.'; end if;
  -- o endereço é sempre no Brasil, porque é o de faturamento
  v_cep := regexp_replace(v_cep,'\D','','g');
  if length(v_cep) <> 8 then raise exception 'Confira o CEP.'; end if;
  v_cep := substr(v_cep,1,5) || '-' || substr(v_cep,6);
  if j->>'bairro' = '' then raise exception 'Informe o bairro.'; end if;
  if upper(j->>'uf') !~ '^[A-Z]{2}$' then raise exception 'Informe o estado (UF).'; end if;
  j := j || jsonb_build_object('uf', upper(j->>'uf'), 'pais', 'Brasil');
  if coalesce((d->>'aceite_dados')::boolean, false) is not true then raise exception 'Marque o termo de aceite do tratamento de dados.'; end if;

  j := j || jsonb_build_object('cpf', coalesce(v_cpf,''), 'nascimento', v_nasc, 'celular', '+' || v_cel, 'telefone_fixo', v_fixo, 'cep', v_cep,
    'cep_conferido', coalesce((d->>'cep_conferido')::boolean, false), 'sem_cpf', v_sem_cpf, 'sem_crp', v_sem_crp, 'aceite_dados', true,
    'aceite_email', coalesce((d->>'aceite_email')::boolean, false), 'aceite_whatsapp', coalesce((d->>'aceite_whatsapp')::boolean, false));

  -- clique duplo: a mesma ficha em 10 minutos conta uma vez só
  if exists (select 1 from inscricao_fichas where recebido_em > now() - interval '10 minutes' and dados = j) then
    return json_build_object('ok', true); end if;

  insert into inscricao_fichas(nome, cpf, email, celular, formacao, dados)
  values (concat_ws(' ', j->>'primeiro_nome', j->>'sobrenome'), v_cpf, j->>'email', '+' || v_cel, f, j) returning id into v_id;
  perform inscricao_acordar();
  return json_build_object('ok', true);
end $$;
revoke execute on function public.inscricao_enviar(jsonb) from public;
grant execute on function public.inscricao_enviar(jsonb) to anon, authenticated;

-- n8n: pega UMA ficha da fila (as que ficaram presas há mais de 10 min voltam, até 6 tentativas)
create or replace function public.inscricao_n8n_pegar() returns setof jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  update inscricao_fichas set situacao = 'erro', erro = coalesce(erro, 'O Pipedrive não respondeu depois de várias tentativas.')
    where situacao = 'processando' and tentativas >= 6 and pego_em < now() - interval '10 minutes';
  return query
  update inscricao_fichas f set situacao = 'processando', tentativas = f.tentativas + 1, pego_em = now()
  where f.id = (select x.id from inscricao_fichas x
                where x.situacao = 'pendente' or (x.situacao = 'processando' and x.pego_em < now() - interval '10 minutes')
                order by x.id limit 1 for update skip locked)
  returning jsonb_build_object('ficha_id', f.id, 'recebido_em', f.recebido_em, 'dados', f.dados);
end $$;
revoke execute on function public.inscricao_n8n_pegar() from public, anon, authenticated;
grant execute on function public.inscricao_n8n_pegar() to service_role;

create or replace function public.inscricao_n8n_concluir(p_id bigint, p_pessoa bigint, p_alertas jsonb default '[]', p_erro text default null) returns json
language plpgsql security definer set search_path to 'public' as $$
begin
  update inscricao_fichas set
    situacao = case when p_pessoa is null then 'erro' when p_erro is not null or jsonb_array_length(coalesce(p_alertas,'[]')) > 0 then 'conferir' else 'gravada' end,
    pessoa_id = coalesce(p_pessoa, pessoa_id), alertas = coalesce(p_alertas,'[]'), erro = left(p_erro, 500), processado_em = now()
  where id = p_id;
  if exists (select 1 from inscricao_fichas where situacao = 'pendente') then perform inscricao_acordar(); end if;
  return json_build_object('ok', true);
end $$;
revoke execute on function public.inscricao_n8n_concluir(bigint,bigint,jsonb,text) from public, anon, authenticated;
grant execute on function public.inscricao_n8n_concluir(bigint,bigint,jsonb,text) to service_role;

-- tela interna: mandar de novo para o Pipedrive
create or replace function public.inscricao_reenviar(p_id bigint) returns json
language plpgsql security definer set search_path to 'public' as $$
begin
  if not portal_tem('comercial.fichas') then raise exception 'Sem permissão.'; end if;
  update inscricao_fichas set situacao = 'pendente', tentativas = 0, erro = null where id = p_id and situacao in ('erro','conferir');
  if not found then raise exception 'Esta ficha não precisa ser reenviada.'; end if;
  perform inscricao_acordar();
  return json_build_object('ok', true);
end $$;
revoke execute on function public.inscricao_reenviar(bigint) from public, anon;
grant execute on function public.inscricao_reenviar(bigint) to authenticated;
