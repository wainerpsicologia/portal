-- E-mails do educacional com layout em blocos (22/12/2026)
-- modelos_email.layout = {cab: {rotulo, titulo, sub, preheader}, blocos: [{tipo, ...}]}
-- Sem layout (null) o e-mail sai como texto simples (corpo_html) dentro da moldura de email_html_final.
-- Tipos de bloco: texto {html}, secao {titulo}, acesso {titulo, usuario, senha, link, botao, obs},
--   codigo {titulo, valor, obs}, item {icone, titulo, html, link, botao}, destaque {icone, html},
--   botao {texto, link, estilo: cheio|contorno}, contatos {itens: [{titulo, texto}]}, despedida {html}.
-- Turma: só aparece ({{turma_sep}}, {{curso_turma}}) em Pós-Graduação, Especialização e Formação em Terapia do Esquema
--   (FTEON/FTEPRES), e nunca quando a turma é "Única". Vem da matrícula do aluno (campos.id_matricula, senão a matrícula
--   ativa mais recente num desses cursos pelo e-mail).

alter table public.modelos_email add column if not exists layout jsonb;
alter table public.modelos_email_versoes add column if not exists layout jsonb;

-- campos extras do aluno: turma (pela matrícula), turma_sep e curso_turma
create or replace function public.email_campos_mais(p jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_mat text := nullif(p->>'id_matricula', ''); v_cur text := nullif(p->>'id_curso', ''); v_tur text; v_cat text; v_nome text;
  v_turma text; v_mostra boolean; v_email text := lower(btrim(coalesce(p->>'email', ''))); v_curso text := lower(btrim(coalesce(p->>'curso', '')));
begin
  p := coalesce(p, '{}'::jsonb);
  if v_mat is null and v_email ~ '^[^@\s]+@[^@\s]+$' and v_email !~ '@exemplo\.com$' then
    select m."IDMatrícula" into v_mat
    from matriculas m join alunos a on a."IDAluno"::text = m."IDAluno"::text join cursos c on c."IDCurso" = m."IDCurso"
    where lower(coalesce(a."Email", '')) like '%' || v_email || '%'
      and (c."CategoriaCurso" in ('Pós-Graduação', 'Especialização') or c."IDCurso" in ('FTEON', 'FTEPRES'))
      and (v_cur is null or m."IDCurso" = v_cur)
    order by (m."StatusMatricula" = 'Ativa') desc,
             (v_curso <> '' and (v_curso like '%' || lower(c."NomeCurso") || '%' or lower(c."NomeCurso") like '%' || v_curso || '%')) desc,
             m.created_at desc nulls last
    limit 1;
  end if;
  if v_mat is not null then select m."IDCurso", m."IDTurma" into v_cur, v_tur from matriculas m where m."IDMatrícula" = v_mat; end if;
  if v_cur is not null then select c."CategoriaCurso", c."NomeCurso" into v_cat, v_nome from cursos c where c."IDCurso" = v_cur; end if;
  if v_tur is not null then select coalesce(nullif(t."NomeExibicao", ''), t."NomeTurma") into v_turma from turmas t where t."IDTurma" = v_tur; end if;
  v_turma := btrim(coalesce(v_turma, p->>'turma', ''));
  v_mostra := (coalesce(v_cat, '') in ('Pós-Graduação', 'Especialização') or coalesce(v_cur, '') in ('FTEON', 'FTEPRES')
               or (v_cat is null and v_curso ~ '(p[óo]s-gradua|especializa|forma[çc][ãa]o em terapia do esquema)'))
              and v_turma !~* '^\s*(única|unica)?\s*$';
  return p || jsonb_build_object('turma', v_turma,
    'turma_sep', case when v_mostra then ' · ' || v_turma else '' end,
    'curso_turma', coalesce(nullif(btrim(p->>'curso'), ''), v_nome, '') || case when v_mostra then ' · ' || v_turma else '' end);
end $$;
revoke execute on function public.email_campos_mais(jsonb) from anon, authenticated, public;

-- tira campos que ficaram sem valor ({{x}}) e a vírgula solta que sobra ("Boas-vindas, !")
create or replace function public.email_tira_campos(h text)
returns text language sql immutable set search_path = public as $$
  select replace(replace(regexp_replace(coalesce(h, ''), '\{\{\s*[a-z_]+\s*\}\}', '', 'g'), ', !', '!'), ' ,', ',')
$$;

-- texto formatado (editor) com estilos inline
create or replace function public.email_rico(h text, p_cor text default '#073f3e')
returns text language sql immutable set search_path = public as $$
  select replace(replace(replace(replace(replace(replace(
    regexp_replace(regexp_replace(coalesce(h, ''), '<p>(\s|<br>|&nbsp;)*</p>', '', 'g'), '(<p>(\s|<br>|&nbsp;)*</p>)+$', ''),
    '<p>', '<p style="margin:0 0 10px">'),
    '<ul>', '<ul style="margin:0 0 10px 20px;padding:0">'),
    '<ol>', '<ol style="margin:0 0 10px 20px;padding:0">'),
    '<li>', '<li style="margin:0 0 4px">'),
    '<h3>', '<h3 style="margin:6px 0 6px;font-size:16px;color:' || p_cor || '">'),
    '<a href=', '<a style="color:#21776a;font-weight:bold" href=')
$$;

create or replace function public.email_layout_html(l jsonb, c jsonb)
returns text language plpgsql stable set search_path = public as $$
declare
  V constant text := '#073f3e'; V2 constant text := '#21776a'; MUT constant text := '#5f7471'; LN constant text := '#e6e0d4'; SOFT constant text := '#eef6e6';
  cab jsonb := coalesce(l->'cab', '{}'::jsonb); b jsonb; i jsonb; h text := ''; t text; n int; w int;
  rot text; tit text; sub text; pre text;
  fx text := '<table role="presentation" width="100%" cellspacing="0" cellpadding="0"';
  fbotao text;
begin
  for b in select value from jsonb_array_elements(coalesce(l->'blocos', '[]'::jsonb)) loop
    t := b->>'tipo';
    if t = 'texto' then
      h := h || '<tr><td class="pad" style="padding:10px 32px;color:' || V || ';font-size:15px;line-height:1.6">' || email_rico(b->>'html') || '</td></tr>';
    elsif t = 'secao' then
      h := h || '<tr><td class="pad" style="padding:22px 32px 4px;color:' || V || ';font-size:12px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase">' || email_esc(b->>'titulo') || '</td></tr>';
    elsif t = 'acesso' then
      h := h || '<tr><td class="pad" style="padding:12px 32px">' || fx || ' style="background:' || SOFT || ';border-radius:16px"><tr><td style="padding:22px 24px;color:' || V || ';font-size:15px;line-height:1.6">'
        || case when coalesce(b->>'titulo', '') <> '' then '<div style="font-size:12px;font-weight:bold;letter-spacing:1.5px;color:' || V2 || ';margin-bottom:10px;text-transform:uppercase">' || email_esc(b->>'titulo') || '</div>' else '' end
        || case when coalesce(b->>'usuario', '') <> '' or coalesce(b->>'senha', '') <> '' then
             '<table role="presentation" cellspacing="0" cellpadding="0" style="font-size:15px;color:' || V || '">'
             || case when coalesce(b->>'usuario', '') <> '' then '<tr><td style="padding:3px 18px 3px 0;color:' || MUT || '">Usuário</td><td style="padding:3px 0"><b>' || email_esc(b->>'usuario') || '</b></td></tr>' else '' end
             || case when coalesce(b->>'senha', '') <> '' then '<tr><td style="padding:3px 18px 3px 0;color:' || MUT || '">Senha</td><td style="padding:3px 0"><span style="font-family:Consolas,Menlo,monospace;background:#ffffff;border:1px solid ' || LN || ';border-radius:6px;padding:2px 10px;letter-spacing:1px"><b>' || email_esc(b->>'senha') || '</b></span></td></tr>' else '' end
             || '</table>' else '' end
        || case when coalesce(b->>'link', '') ~* '^(https?://|mailto:)' then '<div style="margin:18px 0 8px"><a href="' || email_esc(b->>'link') || '" style="display:inline-block;background:' || V2 || ';color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:14px 26px;border-radius:12px">' || email_esc(coalesce(nullif(b->>'botao', ''), 'Entrar no Portal EAD →')) || '</a></div>' else '' end
        || case when coalesce(b->>'obs', '') <> '' then '<div style="font-size:13px;color:' || MUT || ';line-height:1.55">' || email_rico(b->>'obs', MUT) || '</div>' else '' end
        || '</td></tr></table></td></tr>';
    elsif t = 'codigo' then
      h := h || '<tr><td class="pad" style="padding:12px 32px">' || fx || ' style="background:' || SOFT || ';border-radius:16px"><tr><td style="padding:22px 24px;color:' || V || ';font-size:15px;line-height:1.6">'
        || case when coalesce(b->>'titulo', '') <> '' then '<div style="font-size:12px;font-weight:bold;letter-spacing:1.5px;color:' || V2 || ';margin-bottom:10px;text-transform:uppercase">' || email_esc(b->>'titulo') || '</div>' else '' end
        || '<div style="font-family:Consolas,Menlo,monospace;font-size:24px;font-weight:bold;letter-spacing:2px;background:#ffffff;border:1px solid ' || LN || ';border-radius:10px;padding:10px 16px;display:inline-block">' || email_esc(b->>'valor') || '</div>'
        || case when coalesce(b->>'obs', '') <> '' then '<div style="font-size:13px;color:' || MUT || ';line-height:1.55;margin-top:12px">' || email_rico(b->>'obs', MUT) || '</div>' else '' end
        || '</td></tr></table></td></tr>';
    elsif t = 'item' then
      fbotao := case when coalesce(b->>'link', '') ~* '^(https?://|mailto:)' then '<div style="margin-top:12px"><a href="' || email_esc(b->>'link') || '" style="display:inline-block;border:2px solid ' || V2 || ';color:' || V2 || ';text-decoration:none;font-weight:bold;font-size:14px;padding:9px 18px;border-radius:10px">' || email_esc(coalesce(nullif(b->>'botao', ''), 'Abrir')) || '</a></div>' else '' end;
      h := h || '<tr><td class="pad" style="padding:6px 32px">' || fx || ' style="border:1px solid ' || LN || ';border-radius:14px;background:#ffffff"><tr>'
        || case when coalesce(b->>'icone', '') <> '' then '<td width="52" valign="top" style="padding:18px 0 18px 18px;font-size:24px;line-height:1">' || email_esc(b->>'icone') || '</td>' else '' end
        || '<td style="padding:16px 20px 16px ' || case when coalesce(b->>'icone', '') <> '' then '12' else '20' end || 'px;color:' || V || ';font-size:15px;line-height:1.55">'
        || case when coalesce(b->>'titulo', '') <> '' then '<div style="font-weight:bold;font-size:16px;margin:0 0 4px">' || email_esc(b->>'titulo') || '</div>' else '' end
        || email_rico(b->>'html') || fbotao || '</td></tr></table></td></tr>';
    elsif t = 'destaque' then
      h := h || '<tr><td class="pad" style="padding:8px 32px">' || fx || ' style="background:' || SOFT || ';border-radius:14px"><tr>'
        || case when coalesce(b->>'icone', '') <> '' then '<td width="44" valign="top" style="padding:16px 0 16px 18px;font-size:20px;line-height:1.2">' || email_esc(b->>'icone') || '</td>' else '' end
        || '<td style="padding:16px 20px 16px ' || case when coalesce(b->>'icone', '') <> '' then '10' else '20' end || 'px;color:' || V || ';font-size:15px;line-height:1.55">' || email_rico(b->>'html') || '</td></tr></table></td></tr>';
    elsif t = 'botao' then
      if coalesce(b->>'link', '') ~* '^(https?://|mailto:)' then
        h := h || '<tr><td class="pad" style="padding:12px 32px"><a href="' || email_esc(b->>'link') || '" style="display:inline-block;text-decoration:none;font-weight:bold;font-size:16px;border-radius:12px;'
          || case when b->>'estilo' = 'contorno' then 'border:2px solid ' || V2 || ';color:' || V2 || ';padding:12px 24px' else 'background:' || V2 || ';color:#ffffff;padding:14px 26px' end
          || '">' || email_esc(coalesce(nullif(b->>'texto', ''), 'Abrir')) || '</a></td></tr>';
      end if;
    elsif t = 'contatos' then
      n := greatest(jsonb_array_length(coalesce(b->'itens', '[]'::jsonb)), 1); w := 100 / n;
      h := h || '<tr><td class="pad" style="padding:8px 32px 10px">' || fx || '><tr>';
      for i in select value from jsonb_array_elements(coalesce(b->'itens', '[]'::jsonb)) loop
        h := h || '<td class="col" width="' || w || '%" valign="top" style="padding:0 6px 0 0">' || fx || ' style="border:1px solid ' || LN || ';border-radius:14px;background:#ffffff"><tr><td style="padding:16px 18px;color:' || V || ';font-size:14px;line-height:1.55"><b>'
          || email_esc(i->>'titulo') || '</b><br><span style="color:' || MUT || '">' || replace(email_esc(i->>'texto'), E'\n', '<br>') || '</span></td></tr></table></td>';
      end loop;
      h := h || '</tr></table></td></tr>';
    elsif t = 'despedida' then
      h := h || '<tr><td class="pad" style="padding:18px 32px 8px;color:' || V || ';font-size:15px;line-height:1.6">' || email_rico(b->>'html') || '</td></tr>';
    end if;
  end loop;

  rot := btrim(email_tira_campos(email_render(email_esc(cab->>'rotulo'), c)));
  tit := btrim(email_tira_campos(email_render(email_esc(cab->>'titulo'), c)));
  sub := btrim(email_tira_campos(email_render(email_esc(cab->>'sub'), c)), ' ·');
  pre := btrim(email_tira_campos(email_render(email_esc(cab->>'preheader'), c)));

  h := '<style>@media (max-width:520px){.col{display:block!important;width:100%!important;padding:0 0 10px!important}.pad{padding-left:20px!important;padding-right:20px!important}}</style>'
    || case when pre <> '' then '<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">' || pre || '</div>' else '' end
    || fx || ' style="background:#f3efe6;font-family:Arial,Helvetica,sans-serif"><tr><td align="center" style="padding:28px 12px">'
    || fx || ' style="max-width:600px;width:100%;background:#fffdf8;border-radius:18px;overflow:hidden;border:1px solid ' || LN || '">'
    || '<tr><td class="pad" style="background:' || V || ';background:linear-gradient(135deg,' || V || ',' || V2 || ');padding:26px 32px 30px">'
    || '<img src="https://cora.wainerpsicologia.com.br/email/logo-wainer.png" width="200" height="43" alt="Wainer Psicologia" style="display:block;border:0;outline:none;width:200px;height:43px">'
    || case when rot <> '' then '<div style="color:#b8e68f;font-size:12px;font-weight:bold;letter-spacing:2px;margin:22px 0 6px;text-transform:uppercase">' || rot || '</div>' else '' end
    || case when tit <> '' then '<div style="color:#ffffff;font-family:Georgia,''Times New Roman'',serif;font-size:28px;line-height:1.25;' || case when rot = '' then 'margin-top:22px' else '' end || '">' || tit || '</div>' else '' end
    || case when sub <> '' then '<div style="color:#d7eee6;font-size:15px;line-height:1.5;margin-top:8px">' || sub || '</div>' else '' end
    || '</td></tr><tr><td style="height:16px;line-height:16px;font-size:0">&nbsp;</td></tr>'
    || h
    || '<tr><td style="height:18px;line-height:18px;font-size:0">&nbsp;</td></tr>'
    || '<tr><td class="pad" style="padding:18px 32px;border-top:1px solid #eee4d4;color:#6b7f7c;font-size:12px;line-height:1.6">'
    || '<b>Wainer Psicologia</b> · <a href="https://wainerpsicologia.com.br/" style="color:' || V2 || '">wainerpsicologia.com.br</a><br>Equipe Educacional. Dúvidas? É só responder este e-mail.</td></tr>'
    || '</table></td></tr></table>';
  return email_tira_campos(email_render(h, c));
end $$;
revoke execute on function public.email_layout_html(jsonb, jsonb) from anon, public;

-- conteúdo para o subfluxo do n8n
create or replace function public.email_modelo_conteudo(p_id_modelo text, p_campos jsonb default '{}'::jsonb)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id_modelo', m.id_modelo, 'ativo', m.ativo,
    'tem_texto', coalesce(m.corpo_html, '') <> '' or jsonb_array_length(coalesce(m.layout->'blocos', '[]'::jsonb)) > 0,
    'assunto', btrim(email_tira_campos(email_render(m.assunto, cc))),
    'html', case when m.layout is not null then email_layout_html(m.layout, cc) else email_html_final(email_tira_campos(email_render(m.corpo_html, cc))) end,
    'nome_remetente', coalesce(m.nome_remetente, 'Educacional Wainer Psicologia'),
    'anexos', (select coalesce(jsonb_agg(jsonb_build_object('nome', a.nome, 'caminho', a.caminho, 'mime', a.mime) order by a.criado_em), '[]') from modelos_email_anexos a where a.id_modelo = m.id_modelo))
  from modelos_email m cross join lateral (select email_campos_mais(p_campos) cc) x
  where m.id_modelo = p_id_modelo
$$;
revoke execute on function public.email_modelo_conteudo(text, jsonb) from anon, authenticated, public;

-- prévia na tela (aluno de exemplo; o curso é o primeiro vinculado ao e-mail)
-- a versão antiga (text, text, text, jsonb) continua existindo; a tela chama esta, com p_layout
create or replace function public.email_edu_previa(p_id_modelo text, p_assunto text, p_corpo text, p_layout jsonb, p_campos jsonb default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c jsonb; v_cur text; v_nome text;
begin
  if not portal_tem('educacional.emails') then raise exception 'Sem permissão'; end if;
  select z.c into v_cur from (
    select unnest(email_ids_curso(i.dados->>'IDCurso')) c from cora_integracoes i where i.ativo and i.dados->>'IDModeloEmailLiberacao' = p_id_modelo
    union all select v.id_curso from modelos_email_vinculos v where v.id_modelo = p_id_modelo) z
  join cursos cu on cu."IDCurso" = z.c
  order by (cu."CategoriaCurso" in ('Pós-Graduação', 'Especialização') or cu."IDCurso" in ('FTEON', 'FTEPRES')) desc, z.c limit 1;
  select "NomeCurso" into v_nome from cursos where "IDCurso" = v_cur;
  c := coalesce(p_campos, jsonb_build_object('nome', 'Maria da Silva', 'primeiro_nome', 'Maria', 'email', 'maria@exemplo.com',
         'curso', coalesce(v_nome, 'Curso de exemplo'), 'curso_maiusculo', upper(coalesce(v_nome, 'Curso de exemplo')), 'id_curso', v_cur,
         'turma', '12ª Turma', 'codigo_laboratorio', 'ABC-1234', 'data_hoje', to_char(now() at time zone 'America/Sao_Paulo', 'DD/MM/YYYY')));
  c := email_campos_mais(c);
  return jsonb_build_object('assunto', btrim(email_tira_campos(email_render(p_assunto, c))),
    'html', case when p_layout is not null then email_layout_html(p_layout, c) else email_html_final(email_tira_campos(email_render(p_corpo, c))) end);
end $$;
revoke execute on function public.email_edu_previa(text, text, text, jsonb, jsonb) from anon, public;
grant execute on function public.email_edu_previa(text, text, text, jsonb, jsonb) to authenticated;

-- salvar (texto e layout) com versão anterior guardada
create or replace function public.email_modelo_salvar(p jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare v_id text := nullif(p->>'id', ''); v_quem text := coalesce(auth.jwt()->>'email', 'portal'); v_antes modelos_email; v_html text;
  v_layout jsonb := case when jsonb_typeof(p->'layout') = 'object' then p->'layout' else null end; v_txt text;
begin
  if not portal_tem('educacional.emails_editar') then raise exception 'Sem permissão para editar e-mails'; end if;
  if coalesce(btrim(p->>'nome'), '') = '' then raise exception 'Dê um nome ao e-mail.'; end if;
  if coalesce(btrim(p->>'assunto'), '') = '' then raise exception 'Preencha o assunto.'; end if;
  if not exists (select 1 from email_tipos where nome = p->>'tipo') then raise exception 'Escolha o tipo de e-mail.'; end if;
  v_html := p->>'corpo_html';
  v_txt := coalesce(v_html, '') || ' ' || coalesce(v_layout::text, '');
  if v_txt ~* '<\s*(script|iframe|object|embed|form|style|img)' or v_txt ~* '\son\w+\s*=' or v_txt ~* 'javascript:' then raise exception 'O texto tem código não permitido.'; end if;
  if v_layout is not null and jsonb_typeof(v_layout->'blocos') <> 'array' then raise exception 'Layout inválido.'; end if;
  if v_id is null then
    select 'MOD' || lpad((coalesce(max(substring(id_modelo from '^MOD(\d+)$')::int), 0) + 1)::text, 3, '0') into v_id from modelos_email;
    insert into modelos_email (id_modelo, nome_modelo, finalidade, assunto, corpo_html, layout, remetente, nome_remetente, ativo, observacoes, atualizado_por, criado_em, atualizado_em)
    values (v_id, btrim(p->>'nome'), p->>'tipo', btrim(p->>'assunto'), v_html, v_layout, 'educacional@wainerpsicologia.com.br',
            coalesce(nullif(btrim(p->>'nome_remetente'), ''), 'Educacional Wainer Psicologia'), coalesce((p->>'ativo')::boolean, true), nullif(p->>'observacoes', ''), v_quem, now(), now());
  else
    select * into v_antes from modelos_email where id_modelo = v_id for update;
    if v_antes.id_modelo is null then raise exception 'Modelo % não encontrado', v_id; end if;
    if v_antes.corpo_html is distinct from v_html or v_antes.assunto is distinct from btrim(p->>'assunto') or v_antes.layout is distinct from v_layout then
      insert into modelos_email_versoes (id_modelo, assunto, corpo_html, layout, salvo_por) values (v_id, v_antes.assunto, v_antes.corpo_html, v_antes.layout, coalesce(v_antes.atualizado_por, 'antes do Cora Wainer'));
    end if;
    update modelos_email set nome_modelo = btrim(p->>'nome'), finalidade = p->>'tipo', assunto = btrim(p->>'assunto'), corpo_html = v_html, layout = v_layout,
           nome_remetente = coalesce(nullif(btrim(p->>'nome_remetente'), ''), 'Educacional Wainer Psicologia'),
           ativo = coalesce((p->>'ativo')::boolean, ativo), observacoes = nullif(p->>'observacoes', ''), atualizado_por = v_quem, atualizado_em = now()
    where id_modelo = v_id;
  end if;
  return v_id;
end $$;

create or replace function public.email_modelo_restaurar(p_versao bigint)
returns text language plpgsql security definer set search_path = public as $$
declare v modelos_email_versoes;
begin
  if not portal_tem('educacional.emails_editar') then raise exception 'Sem permissão para editar e-mails'; end if;
  select * into v from modelos_email_versoes where id = p_versao;
  if v.id is null then raise exception 'Versão não encontrada'; end if;
  perform email_modelo_salvar((select jsonb_build_object('id', m.id_modelo, 'nome', m.nome_modelo, 'tipo', m.finalidade, 'assunto', v.assunto,
          'corpo_html', v.corpo_html, 'layout', v.layout, 'nome_remetente', m.nome_remetente, 'ativo', m.ativo, 'observacoes', m.observacoes) from modelos_email m where m.id_modelo = v.id_modelo));
  return v.id_modelo;
end $$;

-- duplicar: cópia desativada, sem cursos vinculados e sem anexos
create or replace function public.email_modelo_duplicar(p_id_modelo text)
returns text language plpgsql security definer set search_path = public as $$
declare m modelos_email; v_id text; v_quem text := coalesce(auth.jwt()->>'email', 'portal');
begin
  if not portal_tem('educacional.emails_editar') then raise exception 'Sem permissão para editar e-mails'; end if;
  select * into m from modelos_email where id_modelo = p_id_modelo;
  if m.id_modelo is null then raise exception 'E-mail % não encontrado.', p_id_modelo; end if;
  select 'MOD' || lpad((coalesce(max(substring(id_modelo from '^MOD(\d+)$')::int), 0) + 1)::text, 3, '0') into v_id from modelos_email;
  insert into modelos_email (id_modelo, nome_modelo, finalidade, assunto, corpo_html, layout, remetente, nome_remetente, ativo, observacoes, atualizado_por, criado_em, atualizado_em)
  values (v_id, left(m.nome_modelo || ' (cópia)', 120), m.finalidade, m.assunto, m.corpo_html, m.layout, m.remetente, m.nome_remetente, false,
          'Cópia de ' || m.id_modelo || ' (' || m.nome_modelo || ').', v_quem, now(), now());
  return v_id;
end $$;
revoke execute on function public.email_modelo_duplicar(text) from anon, public;
grant execute on function public.email_modelo_duplicar(text) to authenticated;

-- lista: e-mail com layout também conta como "tem texto"; Andamento passa a matrícula para achar a turma
do $do$
declare d text;
begin
  d := pg_get_functiondef('public.email_modelos_lista()'::regprocedure);
  if position('m.layout' in d) = 0 then
    d := replace(d, '''tem_texto'', coalesce(m.corpo_html, '''') <> '''',', '''tem_texto'', coalesce(m.corpo_html, '''') <> '''' or m.layout is not null, ''design'', m.layout is not null,');
    execute d;
  end if;
  d := pg_get_functiondef('public.cora_andamento_email_enviar(text, boolean, text)'::regprocedure);
  if position('''id_matricula'', p_ref' in d) = 0 then
    d := replace(d, '''turma'', d->>''turma'',', '''turma'', d->>''turma'', ''id_matricula'', p_ref, ''id_curso'', d->>''id_curso'',');
    execute d;
  end if;
end $do$;

-- 22/12/2026 14:00: os 14 modelos receberam layout (o texto anterior foi para modelos_email_versoes).

-- 22/12/2026 14:35: link_modelo_doc era obrigatório sem valor padrão; Duplicar e Novo e-mail falhavam.
alter table public.modelos_email alter column link_modelo_doc set default '';

-- 22/12/2026 14:50: envio para um aluno específico (Secretaria › Modelos de e-mail): email_alunos_buscar, email_enviar_aluno,
-- email_fila_situacao; email_fila.origem aceita 'manual'; email_fila_gravar registra "Enviado para o aluno na tela de E-mails por ...".
-- (definições aplicadas pela migração email_enviar_aluno)
-- 22/12/2026 15:00: email_alunos_buscar e email_enviar_aluno exigem educacional.emails; e-mail com codigo_laboratorio exige educacional.laboratorio.
