-- =====================================================================
-- Prontidão de cada linha do mapeamento das integrações
-- Reproduz, linha a linha, as regras que as automações usam (n8n), para mostrar
-- no Cora Wainer o que falta antes de uma venda dar erro.
--   venda     · reconhecer a venda (Pipedrive: título/ID do produto; Hotmart: ID do produto)
--   matricula · CORA · Alunos e matrículas (subfluxo KlZxlrKd50v1iWvC): curso ativo, turma, edição, Moodle
--   prazo     · mesmo subfluxo, calcularPrazo: linha → combo especial/padrão → TempoAcesso do curso → 90 dias (extensão)
--   moodle    · sala ou coorte do Moodle (sem isso a matrícula entra sem acesso automático)
--   email     · E-MAILS · Boas-vindas (D10YqiAYpG6pjKSv): modelo cadastrado, ativo e com link do Google Docs
--   contrato  · CONTRATOS · ZapSign (9hD9riVgkyJuoq7c): ModeloZapSign ou PadroesTituloPipedrive; válido hoje
--   omie      · cobrança pelo Omie (fluxos CARTÃO/LINK, em preparação): IDServicoOMIE + DepartamentoOMIE
--   bot       · etiquetas de ganho/perdido no BotConversa (até 20 caracteres)
--   sophia    · linhas vindas do Sophia: turma do Sophia ligada a curso/turma do CORA
-- Níveis: ok · aviso (funciona com ressalva) · falta (a automação para) · info (só informativo).
-- Se uma regra mudar no n8n, mude aqui também (config/docs.js, seção do mapeamento).
-- =====================================================================

create or replace function public.cora_integracao_checar(p_id text, d jsonb)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
  it jsonb := '[]'::jsonb;
  orig text := coalesce(d->>'Origem', '');
  ehPd boolean := orig ilike '%pipedrive%';
  ehHot boolean := orig ilike '%hotmart%';
  ehSop boolean := orig ilike '%sophia%';
  ehVenda boolean;
  vcursos text[] := array_remove(regexp_split_to_array(btrim(coalesce(d->>'IDCurso', '')), '\s*[,;]\s*'), '');
  vturmas text[] := array_remove(regexp_split_to_array(btrim(coalesce(d->>'IDTurma', '')), '\s*[,;]\s*'), '');
  edicoes text[] := array_remove(regexp_split_to_array(btrim(coalesce(d->>'IDEdicao', '')), '\s*[,;]\s*'), '');
  moodle text[] := array_remove(regexp_split_to_array(btrim(coalesce(d->>'IDMoodle', '')), '\s*[,;]\s*'), '');
  coortes text[] := array_remove(regexp_split_to_array(btrim(coalesce(d->>'IDCoortesMoodle', '')), '\s*[,;]\s*'), '');
  titulo text := btrim(coalesce(d->>'TítuloPipedrive', ''));
  tit text := lower(regexp_replace(titulo, '\s+', ' ', 'g'));
  combo boolean;
  c record; t record; m record;
  x text; outro text; probl text[]; avs text[];
  primeiro record;
  tempo text; nprazo text; unid text;
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  modelo text; achou boolean;
begin
  ehVenda := ehPd or ehHot or orig ilike '%outros%';
  combo := lower(coalesce(d->>'TipoOferta', '')) = 'combo' or tit ~ '\mcombo\M' or coalesce(array_length(vcursos, 1), 0) > 1;

  -- ---------- venda ----------
  if ehPd then
    if titulo = '' and coalesce(d->>'IDPipedrive', '') = '' then
      it := it || jsonb_build_object('a', 'venda', 'n', 'falta', 'm', 'Sem título e sem ID do produto no Pipedrive: nenhuma venda vai achar esta linha.', 'c', jsonb_build_array('TítuloPipedrive', 'IDPipedrive'));
    else
      select string_agg(id, ', ') into outro from cora_integracoes where id <> coalesce(p_id, '') and ativo and tit <> '' and titulo_norm = tit;
      if outro is not null then
        it := it || jsonb_build_object('a', 'venda', 'n', 'aviso', 'm', 'O mesmo título está ativo em ' || outro || ': a venda pode cair na linha errada.', 'c', jsonb_build_array('TítuloPipedrive', 'Ativo'));
      elsif coalesce(d->>'IDPipedrive', '') = '' then
        it := it || jsonb_build_object('a', 'venda', 'n', 'aviso', 'm', 'Sem ID do produto no Pipedrive: a venda é reconhecida só pelo título (e o e-mail de boas-vindas também).', 'c', jsonb_build_array('IDPipedrive'));
      else
        it := it || jsonb_build_object('a', 'venda', 'n', 'ok', 'm', 'Pipedrive: produto ' || (d->>'IDPipedrive') || ' · ' || titulo);
      end if;
    end if;
  end if;
  if ehHot then
    if coalesce(d->>'IDProdutoHotmart', '') = '' then
      it := it || jsonb_build_object('a', 'venda', 'n', 'falta', 'm', 'Sem ID do produto na Hotmart: as vendas da Hotmart não acham esta linha.', 'c', jsonb_build_array('IDProdutoHotmart'));
    else
      it := it || jsonb_build_object('a', 'venda', 'n', 'ok', 'm', 'Hotmart: produto ' || (d->>'IDProdutoHotmart'));
    end if;
  end if;

  -- ---------- matrícula e prazo (vendas) ----------
  if ehVenda then
    probl := '{}'; avs := '{}';
    if coalesce(array_length(vcursos, 1), 0) = 0 then
      probl := probl || 'Sem curso do CORA: a venda para em "Preencha IDCurso".'::text;
    end if;
    foreach x in array vcursos loop
      select * into c from cursos where "IDCurso" = x;
      if not found then probl := probl || ('Curso ' || x || ' não existe no CORA.');
      elsif coalesce(c."Situacao", '') <> 'Ativo' then probl := probl || ('O curso ' || coalesce(c."NomeCurso", x) || ' está ' || coalesce(nullif(c."Situacao", ''), 'sem situação') || ' no CORA: só curso Ativo gera matrícula.');
      else
        if lower(coalesce(c."CategoriaCurso", '')) in ('extensão', 'extensao', 'curso de extensão', 'curso de extensao') and lower(coalesce(c."ModeloAcesso", '')) <> 'turma' then
          if exists (select 1 from turmas tt where tt."IDTurma" = any(vturmas) and tt."IDCurso" = x) then
            probl := probl || ('O curso ' || coalesce(c."NomeCurso", x) || ' é extensão individual: tire a turma desta linha.');
          end if;
          if coalesce(array_length(edicoes, 1), 0) > 0 then probl := probl || 'Extensão individual não usa edição: limpe o campo Edição.'::text; end if;
        else
          if not exists (select 1 from turmas tt where tt."IDTurma" = any(vturmas) and tt."IDCurso" = x) then
            probl := probl || ('O curso ' || coalesce(c."NomeCurso", x) || ' é de turma (' || coalesce(nullif(c."CategoriaCurso", ''), 'sem categoria') || '): informe a turma desta venda.');
          end if;
        end if;
      end if;
    end loop;
    foreach x in array vturmas loop
      select * into t from turmas where "IDTurma" = x;
      if not found then probl := probl || ('Turma ' || x || ' não existe no CORA.');
      elsif not (t."IDCurso" = any(vcursos)) then probl := probl || ('A turma ' || coalesce(t."TurmaOriginal", x) || ' não é de nenhum curso desta linha.');
      elsif coalesce(t."SituacaoTurma", '') ~* 'cancelad|inativ' then probl := probl || ('A turma ' || coalesce(t."TurmaOriginal", x) || ' está ' || t."SituacaoTurma" || '.');
      elsif coalesce(t."SituacaoTurma", '') ~* 'hist' then avs := avs || ('A turma ' || coalesce(t."TurmaOriginal", x) || ' é Histórica (encerrada): uma venda nova entraria numa turma encerrada.');
      end if;
    end loop;
    foreach x in array edicoes loop
      if not exists (select 1 from turmas tt where tt."IDTurma" = any(vturmas) and tt."IDEdicao" = x) then
        probl := probl || ('A edição ' || x || ' não é a edição de nenhuma turma desta linha.');
      end if;
    end loop;
    if coalesce(array_length(vcursos, 1), 0) > 1 and coalesce(array_length(moodle, 1), 0) > 0 then
      probl := probl || 'Combo com cursos do Moodle na linha: o fluxo não sabe qual sala é de qual curso. Use as coortes (ou uma linha por curso).'::text;
    end if;
    foreach x in array moodle loop
      if not exists (select 1 from cora_abas a where a.aba = 'CURSOS_MOODLE' and a.chave = x) then probl := probl || ('Curso ' || x || ' não existe no Moodle.'); end if;
    end loop;
    foreach x in array coortes loop
      if not exists (select 1 from cora_abas a where a.aba = 'COORTES_MOODLE' and a.chave = x) then probl := probl || ('Coorte ' || x || ' não existe no Moodle.'); end if;
    end loop;
    if cardinality(probl) > 0 then
      it := it || jsonb_build_object('a', 'matricula', 'n', 'falta', 'm', array_to_string(probl, ' '), 'c', jsonb_build_array('IDCurso', 'IDTurma', 'IDEdicao', 'IDMoodle', 'IDCoortesMoodle'));
    elsif cardinality(avs) > 0 then
      it := it || jsonb_build_object('a', 'matricula', 'n', 'aviso', 'm', array_to_string(avs, ' '), 'c', jsonb_build_array('IDTurma'));
    else
      it := it || jsonb_build_object('a', 'matricula', 'n', 'ok', 'm', case when combo then 'Combo: ' || array_length(vcursos, 1) || ' cursos' else 'Curso e turma conferidos no CORA' end);
    end if;

    -- prazo de acesso (mesma ordem do fluxo)
    nprazo := btrim(coalesce(d->>'PrazoAcessoValor', ''));
    unid := lower(btrim(coalesce(d->>'PrazoAcessoUnidade', '')));
    if nprazo <> '' then
      if nprazo !~ '^\d+$' or nprazo::bigint < 1 then
        it := it || jsonb_build_object('a', 'prazo', 'n', 'falta', 'm', 'Prazo de acesso inválido: use um número inteiro maior que zero.', 'c', jsonb_build_array('PrazoAcessoValor'));
      elsif unid not in ('', 'dias', 'meses') then
        it := it || jsonb_build_object('a', 'prazo', 'n', 'falta', 'm', 'Unidade do prazo deve ser dias ou meses.', 'c', jsonb_build_array('PrazoAcessoUnidade'));
      else
        it := it || jsonb_build_object('a', 'prazo', 'n', 'ok', 'm', nprazo || ' ' || coalesce(nullif(unid, ''), 'dias') || ' (desta linha)');
      end if;
    elsif coalesce(array_length(vcursos, 1), 0) = 0 then
      it := it || jsonb_build_object('a', 'prazo', 'n', 'falta', 'm', 'Sem curso, não há de onde tirar o prazo.', 'c', jsonb_build_array('IDCurso', 'PrazoAcessoValor'));
    elsif combo then
      if tit ~ 'combo ricardo wainer|combo fam[ií]lia|avan[cç]ado em terapia do esquema|avan[cç]ado te combo' then
        it := it || jsonb_build_object('a', 'prazo', 'n', 'ok', 'm', '12 meses (combo especial, regra do fluxo)');
      elsif array_length(vcursos, 1) <= 3 then
        it := it || jsonb_build_object('a', 'prazo', 'n', 'ok', 'm', '6 meses (padrão de combo com até 3 cursos)');
      else
        it := it || jsonb_build_object('a', 'prazo', 'n', 'falta', 'm', 'Combo com ' || array_length(vcursos, 1) || ' cursos: o fluxo exige o prazo nesta linha.', 'c', jsonb_build_array('PrazoAcessoValor', 'PrazoAcessoUnidade'));
      end if;
    else
      select * into primeiro from cursos where "IDCurso" = vcursos[1];
      achou := found;
      tempo := btrim(coalesce(primeiro."TempoAcesso"::text, ''));
      if tempo ~ '^\d+$' and tempo::bigint >= 1 then
        it := it || jsonb_build_object('a', 'prazo', 'n', 'ok', 'm', tempo || ' dias (Tempo de acesso do curso no CORA)');
      elsif tempo <> '' then
        it := it || jsonb_build_object('a', 'prazo', 'n', 'falta', 'm', 'O curso ' || coalesce(primeiro."NomeCurso", vcursos[1]) || ' tem Tempo de acesso "' || tempo || '" no CORA: o fluxo recusa prazo menor que 1. Preencha o prazo nesta linha ou corrija o curso.', 'c', jsonb_build_array('PrazoAcessoValor'));
      elsif achou and lower(coalesce(primeiro."CategoriaCurso", '')) in ('extensão', 'extensao', 'curso de extensão', 'curso de extensao') and lower(coalesce(primeiro."ModeloAcesso", '')) <> 'turma' then
        it := it || jsonb_build_object('a', 'prazo', 'n', 'aviso', 'm', '90 dias (padrão de extensão: o curso não tem Tempo de acesso no CORA)', 'c', jsonb_build_array('PrazoAcessoValor'));
      else
        it := it || jsonb_build_object('a', 'prazo', 'n', 'falta', 'm', 'Sem prazo de acesso: o curso ' || coalesce(primeiro."NomeCurso", vcursos[1]) || ' não tem Tempo de acesso no CORA e a linha não tem prazo. A venda para com "Curso sem TempoAcesso".', 'c', jsonb_build_array('PrazoAcessoValor', 'PrazoAcessoUnidade'));
      end if;
    end if;

    -- Moodle
    if coalesce(array_length(moodle, 1), 0) = 0 and coalesce(array_length(coortes, 1), 0) = 0 then
      it := it || jsonb_build_object('a', 'moodle', 'n', 'aviso', 'm', 'Sem sala nem coorte do Moodle: a matrícula entra no CORA, mas o acesso ao Moodle fica para fazer à mão.', 'c', jsonb_build_array('IDMoodle', 'IDCoortesMoodle'));
    else
      it := it || jsonb_build_object('a', 'moodle', 'n', 'ok', 'm', concat_ws(' · ', case when array_length(moodle, 1) > 0 then array_length(moodle, 1) || ' sala(s)' end, case when array_length(coortes, 1) > 0 then array_length(coortes, 1) || ' coorte(s)' end));
    end if;
  end if;

  -- ---------- e-mail de boas-vindas (Pipedrive) ----------
  if ehPd then
    modelo := btrim(coalesce(d->>'IDModeloEmailLiberacao', ''));
    if modelo = '' then
      it := it || jsonb_build_object('a', 'email', 'n', 'falta', 'm', 'Sem modelo de e-mail: ao concluir a atividade de liberação no Pipedrive, o e-mail de boas-vindas não sai.', 'c', jsonb_build_array('IDModeloEmailLiberacao'));
    else
      select * into m from modelos_email where id_modelo = modelo;
      if not found then it := it || jsonb_build_object('a', 'email', 'n', 'falta', 'm', 'O modelo ' || modelo || ' não existe no cadastro de modelos de e-mail.', 'c', jsonb_build_array('IDModeloEmailLiberacao'));
      elsif m.ativo is not true then it := it || jsonb_build_object('a', 'email', 'n', 'falta', 'm', 'O modelo ' || modelo || ' (' || m.nome_modelo || ') está desativado.', 'c', jsonb_build_array('IDModeloEmailLiberacao'));
      elsif coalesce(m.link_modelo_doc, '') !~ 'docs\.google\.com/document/d/' then it := it || jsonb_build_object('a', 'email', 'n', 'falta', 'm', 'O modelo ' || modelo || ' não tem link válido do Google Docs.', 'c', jsonb_build_array('IDModeloEmailLiberacao'));
      else it := it || jsonb_build_object('a', 'email', 'n', 'ok', 'm', modelo || ' · ' || m.nome_modelo);
      end if;
    end if;
  end if;

  -- ---------- contrato no ZapSign (Pipedrive) ----------
  if ehPd then
    if coalesce(d->>'ModeloZapSign', '') <> '' then
      achou := false;
      foreach x in array array_remove(regexp_split_to_array(btrim(d->>'ModeloZapSign'), '\s*,\s*'), '') loop
        if exists (select 1 from modelos_documentos md where md."IDModelo" = x and md."Ativo" is true and md."Origem" = 'Pipedrive'
                   and (md."ValidoDe" is null or md."ValidoDe" <= hoje) and (md."ValidoAte" is null or md."ValidoAte" >= hoje)) then achou := true; end if;
      end loop;
      it := it || case when achou then jsonb_build_object('a', 'contrato', 'n', 'ok', 'm', 'Modelo ' || (d->>'ModeloZapSign') || ' (desta linha)')
        else jsonb_build_object('a', 'contrato', 'n', 'falta', 'm', 'O modelo ' || (d->>'ModeloZapSign') || ' não existe, está desativado ou não vale hoje.', 'c', jsonb_build_array('ModeloZapSign')) end;
    else
      select md.* into m from modelos_documentos md
        where md."Origem" = 'Pipedrive' and md."Ativo" is true and tit <> ''
          and exists (select 1 from unnest(coalesce(md."PadroesTituloPipedrive", '{}')) pt where tit like '%' || lower(pt) || '%')
        order by ((md."ValidoDe" is null or md."ValidoDe" <= hoje) and (md."ValidoAte" is null or md."ValidoAte" >= hoje)) desc, coalesce(md."ValidoAte", '9999-12-31')
        limit 1;
      if not found then
        it := it || jsonb_build_object('a', 'contrato', 'n', 'info', 'm', 'Sem modelo no ZapSign: o contrato é feito à mão (o negócio recebe a nota "Contrato manual").');
      elsif not ((m."ValidoDe" is null or m."ValidoDe" <= hoje) and (m."ValidoAte" is null or m."ValidoAte" >= hoje)) then
        it := it || jsonb_build_object('a', 'contrato', 'n', 'falta', 'm', 'O modelo ' || m."NomeModelo" || ' serve para este curso, mas não vale hoje (validade ' || coalesce(to_char(m."ValidoDe", 'DD/MM/YYYY'), '…') || ' a ' || coalesce(to_char(m."ValidoAte", 'DD/MM/YYYY'), '…') || ').', 'c', jsonb_build_array('ModeloZapSign'));
      elsif m."SemContrato" then
        it := it || jsonb_build_object('a', 'contrato', 'n', 'ok', 'm', 'Curso sem contrato: pagamento confirmado vai direto para GANHO.');
      else
        it := it || jsonb_build_object('a', 'contrato', 'n', 'ok', 'm', m."NomeModelo" || ' (pelo título)' || case when m."ValidoAte" is not null then ', vale até ' || to_char(m."ValidoAte", 'DD/MM/YYYY') else '' end);
      end if;
    end if;
  end if;

  -- ---------- Omie (Pipedrive; automação em preparação) ----------
  if ehPd then
    if coalesce(d->>'IDServicoOMIE', '') = '' or coalesce(d->>'DepartamentoOMIE', '') = '' then
      it := it || jsonb_build_object('a', 'omie', 'n', 'aviso', 'm', 'Para cobrar pelo Omie faltam: ' || concat_ws(' e ', case when coalesce(d->>'IDServicoOMIE', '') = '' then 'serviço (ID do serviço no Omie)' end, case when coalesce(d->>'DepartamentoOMIE', '') = '' then 'departamento' end) || '. (Cobrança pelo Omie ainda em preparação.)', 'c', jsonb_build_array('IDServicoOMIE', 'DepartamentoOMIE'));
    else
      it := it || jsonb_build_object('a', 'omie', 'n', 'ok', 'm', 'Serviço ' || (d->>'IDServicoOMIE') || ' · ' || split_part(d->>'DepartamentoOMIE', ' - ', 1) || case when coalesce(d->>'ProjetoOMIE', '') = '' then ' · sem projeto (turma)' else ' · projeto ' || (d->>'ProjetoOMIE') end);
    end if;
  end if;

  -- ---------- BotConversa ----------
  if ehVenda or ehSop then
    if length(coalesce(d->>'EtiquetaGanhoBot', '')) > 20 or length(coalesce(d->>'EtiquetaPerdidoBot', '')) > 20 then
      it := it || jsonb_build_object('a', 'bot', 'n', 'falta', 'm', 'Etiqueta com mais de 20 caracteres: o BotConversa não aceita.', 'c', jsonb_build_array('EtiquetaGanhoBot', 'EtiquetaPerdidoBot'));
    elsif (coalesce(d->>'EtiquetaGanhoBot', '') = '' or coalesce(d->>'EtiquetaPerdidoBot', '') = '')
      and (select string_agg(o.id, ', ') from cora_integracoes o where o.id <> coalesce(p_id, '') and o.ativo and o.dados->>'IDCurso' = d->>'IDCurso' and coalesce(o.dados->>'EtiquetaGanhoBot', '') <> '' and coalesce(o.dados->>'EtiquetaPerdidoBot', '') <> '') is not null then
      it := it || jsonb_build_object('a', 'bot', 'n', 'ok', 'm', 'Etiquetas do curso já estão em ' || (select string_agg(o.id, ', ') from cora_integracoes o where o.id <> coalesce(p_id, '') and o.ativo and o.dados->>'IDCurso' = d->>'IDCurso' and coalesce(o.dados->>'EtiquetaGanhoBot', '') <> '' and coalesce(o.dados->>'EtiquetaPerdidoBot', '') <> ''));
    elsif coalesce(d->>'EtiquetaGanhoBot', '') = '' or coalesce(d->>'EtiquetaPerdidoBot', '') = '' then
      it := it || jsonb_build_object('a', 'bot', 'n', 'aviso', 'm', 'Sem etiqueta de ' || concat_ws(' e ', case when coalesce(d->>'EtiquetaGanhoBot', '') = '' then 'ganho' end, case when coalesce(d->>'EtiquetaPerdidoBot', '') = '' then 'perdido' end) || ': os alunos deste curso não são segmentados no bot de disparos.', 'c', jsonb_build_array('EtiquetaGanhoBot', 'EtiquetaPerdidoBot'));
    else
      it := it || jsonb_build_object('a', 'bot', 'n', 'ok', 'm', (d->>'EtiquetaGanhoBot') || ' / ' || (d->>'EtiquetaPerdidoBot'));
    end if;
  end if;

  -- ---------- Sophia ----------
  if ehSop then
    if coalesce(d->>'IDTurmaSophia', '') = '' then
      it := it || jsonb_build_object('a', 'sophia', 'n', 'falta', 'm', 'Sem a turma do Sophia: as movimentações do Sophia não acham esta linha.', 'c', jsonb_build_array('IDTurmaSophia'));
    elsif coalesce(array_length(vcursos, 1), 0) = 0 or coalesce(array_length(vturmas, 1), 0) = 0 then
      it := it || jsonb_build_object('a', 'sophia', 'n', 'aviso', 'm', 'Turma do Sophia sem ' || concat_ws(' e ', case when coalesce(array_length(vcursos, 1), 0) = 0 then 'curso' end, case when coalesce(array_length(vturmas, 1), 0) = 0 then 'turma' end) || ' do CORA correspondente.', 'c', jsonb_build_array('IDCurso', 'IDTurma'));
    else
      it := it || jsonb_build_object('a', 'sophia', 'n', 'ok', 'm', 'Turma ' || (d->>'IDTurmaSophia') || ' do Sophia ligada ao CORA');
    end if;
  end if;

  if coalesce(btrim(d->>'Ativo'), '') = '' then
    it := it || jsonb_build_object('a', 'cadastro', 'n', case when ehVenda then 'aviso' else 'info' end, 'm', 'Ativo em branco: as automações tratam como ativa. Marque Sim ou Não.', 'c', jsonb_build_array('Ativo'));
  end if;
  if orig = '' then
    it := it || jsonb_build_object('a', 'cadastro', 'n', 'falta', 'm', 'Sem origem da venda: não dá para saber quais automações usam esta linha.', 'c', jsonb_build_array('Origem'));
  end if;

  -- marcações de "não se aplica" (integracoes_nao_aplica.sql): viram n = 'na' e não contam na situação
  it := coalesce((select jsonb_agg(case when x.automacao is not null
                    then e || jsonb_build_object('n', 'na', 'm', 'Não se aplica: ' || x.motivo, 'orig', e->>'m', 'orig_n', e->>'n', 'por', x.por, 'em', x.em)
                    else e end order by o)
                  from jsonb_array_elements(it) with ordinality t(e, o)
                  left join cora_integracoes_nao_aplica x on x.id_integracao = p_id and x.automacao = e->>'a'), '[]'::jsonb);

  return jsonb_build_object(
    'id', p_id,
    'v', ehVenda,
    'antigo', exists (select 1 from cursos cc where cc."IDCurso" = any(vcursos) and coalesce(cc."Situacao", '') <> 'Ativo')
              or (coalesce(array_length(vturmas, 1), 0) > 0 and not exists (select 1 from turmas tt where tt."IDTurma" = any(vturmas) and coalesce(tt."SituacaoTurma", '') !~* 'hist|cancel')),
    's', case when exists (select 1 from jsonb_array_elements(it) e where e->>'n' = 'falta') then 'falta'
              when exists (select 1 from jsonb_array_elements(it) e where e->>'n' = 'aviso') then 'aviso' else 'ok' end,
    'i', it);
end $$;

-- Todas as linhas ativas de uma vez (para a tela). Inativas voltam só com s = 'inativa'.
create or replace function public.cora_integracoes_prontidao()
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
begin
  if not (select portal_tem('integracoes.mapeamento')) then raise exception 'Sem permissão para o mapeamento das integrações.'; end if;
  return coalesce((select jsonb_agg(case when ativo then cora_integracao_checar(id, dados) else jsonb_build_object('id', id, 's', 'inativa') end order by ordem) from cora_integracoes), '[]'::jsonb);
end $$;

revoke execute on function public.cora_integracao_checar(text, jsonb) from public, anon, authenticated;
revoke execute on function public.cora_integracoes_prontidao() from public, anon;
grant execute on function public.cora_integracoes_prontidao() to authenticated;

-- Vendas paradas agora por falta de cadastro (central de erros do n8n, pendentes nos últimos 45 dias),
-- agrupadas por status e título, com as linhas do mapeamento que têm o mesmo título.
create or replace function public.cora_integracoes_vendas_paradas()
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
begin
  if not (select portal_tem('integracoes.mapeamento')) then raise exception 'Sem permissão para o mapeamento das integrações.'; end if;
  return coalesce((
    select jsonb_agg(x order by x->>'ultimo' desc) from (
      select jsonb_build_object(
        'status', e."Status",
        'titulo', e."TituloNegocio",
        'n', count(*),
        'ultimo', max(e."DataHora"),
        'mensagem', (array_agg(e."Mensagem" order by e."DataHora" desc))[1],
        'link', (array_agg(e."LinkNegocio" order by e."DataHora" desc))[1],
        'linhas', (select jsonb_agg(ci.id order by ci.ordem) from cora_integracoes ci
                   where ci.titulo_norm <> '' and ci.titulo_norm = lower(regexp_replace(btrim(coalesce(e."TituloNegocio", '')), '\s+', ' ', 'g')))
      ) x
      from erros_automacoes e
      where coalesce(e."Tratamento", '') = 'PENDENTE'
        and e."DataHora" > now() - interval '45 days'
        and e."Status" in ('PENDENCIA_PRAZO_CURSO', 'PENDENCIA_PRAZO_COMBO', 'PENDENCIA_PRAZO', 'PENDENCIA_TITULO_NAO_MAPEADO', 'REVISAO_TITULO_AMBIGUO',
                           'PENDENCIA_IDCURSO_INTEGRACAO', 'PENDENCIA_CURSO_NAO_CADASTRADO', 'PENDENCIA_CURSO_INATIVO', 'PENDENCIA_TURMA_INVALIDA',
                           'PENDENCIA_TURMA_INATIVA', 'PENDENCIA_TURMA_OBRIGATORIA', 'REVISAO_EDICAO_INCOMPATIVEL', 'REVISAO_EDICAO_EM_EXTENSAO',
                           'REVISAO_EXTENSAO_COM_TURMA', 'PENDENCIA_MOODLE_INVALIDO', 'PENDENCIA_COORTE_INVALIDA', 'REVISAO_RELACAO_CURSO_MOODLE',
                           'PENDENCIA_VINCULO_INATIVO', 'PENDENCIA_INTEGRACOES_VAZIAS', 'REVISAO_TIPO_OFERTA', 'REVISAO_PRAZO_LINHAS_COMBO', 'PENDENCIA_PROMOCAO')
      group by e."Status", e."TituloNegocio"
    ) t), '[]'::jsonb);
end $$;
revoke execute on function public.cora_integracoes_vendas_paradas() from public, anon;
grant execute on function public.cora_integracoes_vendas_paradas() to authenticated;

-- ---------------------------------------------------------------------
-- 22/12/2026 · Regras de "não se aplica" por categoria ou curso (cora_integracoes_regras_na)
-- Valem para todas as linhas (inclusive as novas). A marcação manual da linha tem prioridade.
-- Sementes: Extensão → contrato; Wainer Play (WPLAY) → Moodle e contrato.
-- A função cora_integracao_checar foi alterada no banco (migração cora_integracoes_regras_na):
-- o bloco final junta cora_integracoes_nao_aplica (linha) e, se não houver, a regra cujo curso
-- está na linha ou cuja categoria é a de todos os cursos da linha.
-- ---------------------------------------------------------------------
create table if not exists public.cora_integracoes_regras_na (
  id bigint generated always as identity primary key,
  categoria text, id_curso text, automacao text not null, motivo text not null,
  por text default portal_meu_email(), em timestamptz not null default now(),
  check (categoria is not null or id_curso is not null)
);
alter table public.cora_integracoes_regras_na enable row level security;
-- políticas: ver com integracoes.mapeamento; incluir/alterar/apagar com integracoes.mapeamento_editar
