# CORA Wainer — guia rápido para o Claude

Leia isto antes de qualquer tarefa no portal. O objetivo é **abrir só o necessário**:
achar o arquivo certo com `grep`, ler trechos com offset/limit e nunca varrer o repositório inteiro.

## O que é
Portal interno do Grupo Wainer (antes "Portal Wainer"; nome oficial **CORA Wainer** desde 17/12/2026).
HTML + JS puro (sem build, sem framework), publicado no GitHub Pages em `cora.wainerpsicologia.com.br`
(`CNAME`). Dados e login no **Supabase** — projeto *Wainer Integrações*, id `udrkosneptkoidnxyqjx`.
Automações externas (Omie, Pipedrive, Moodle, CORA/planilha, BotConversa, Hotmart, Asaas) chegam pelo **n8n**.
Textos da interface em português; rótulos usam os nomes do CORA (curso, turma), nunca códigos.

## Onde está a documentação completa (não leia inteira)
`config/docs.js` (468 linhas, ~138 KB) — leia só a seção da tarefa:

| Seção | Linhas |
|---|---|
| Visão geral / estrutura do repositório | 6–44 |
| Hospedagem, domínio e publicação | 45–53 |
| Login, usuários e permissões | 54–75 |
| Recursos comuns (todas as páginas) | 76–100 |
| **Supabase: tabelas** | 101–130 |
| **Supabase: funções (RPC) e Edge Functions** | 131–168 |
| Fluxos do n8n | 169–190 |
| **Automações do Pipedrive (Comercial)** — regras de ganho, conferência, duplicados, funil antigo | 191–225 |
| Páginas: como cada uma funciona | 226–243 |
| Como criar um painel novo | 244–255 |
| Educacional (`cora/`) | 256–275 |
| Vendas (`vendas/`) | 276–284 |
| Financeiro (`financeiro/`) | 285–297 |
| Clínica (`clinica/`) | 298–314 |
| Identidade visual | 315–325 |
| Segurança | 326–339 |
| Pendências conhecidas | 340–352 |
| Histórico de mudanças | 353–fim |

Regras do Pipedrive para o time: `ajuda/conteudo.js` › `comercial.completos` ("Regras automáticas do Pipedrive"). Mudou uma regra de automação do Pipedrive → atualize as duas.

Se as linhas mudarem: `grep -n 'titulo:"' config/docs.js`.

## Mapa do repositório
- `index.html` — login, Início pessoal (widgets, agenda, mural) e menu de setores.
- `portal.js` — **núcleo**: `SETORES` (catálogo de setores/páginas/ids de permissão, linha ~75), regras `tem/temPagina/temAba`, `eu()` (RPC `portal_eu`), `shell()`/`shellAtualizar()` (menu lateral + topo), utilidades (`esc`, `icon`, `avatar`). Tudo exposto em `window.Portal` (linha ~907). Arquivo grande: use grep.
- `portal.css`, `shell.css`, `paineis.css`, `cores.css` (tokens de cor — nada de `#hex` nas páginas, use `var(--token)`), `movel.css` (celular), `mural.css`.
- Comuns carregados em todas as páginas: `avisos.js` (notificações + chat), `mural.js`, `tour.js` (tour guiado, objeto `TELAS`), `avaliacao.js` (avaliação 180°), `sw.js` + `manifest.webmanifest` (app instalável/push).
- Setores (pasta = setor/página):
  - `cora/` — Educacional (menus em `SECOES` do `core.js`, reorganizados em 22/12/2026: cadastros e configurações ficam dentro de cada área, com permissão por tela em `ITEM_PERM` e hashes antigos em `HASH_VELHO`; botões Novo/Editar pelos helpers `cadPrep`/`cadBtnNovo`/`cadBtnEditar` do `cadastros.js`; só leitura do CORA; turma sempre com o curso via `cursoTurma()` do `core.js`): `rotas.js` (roteamento por `#hash`, `SECOES`/`TELAS`), `core.js` (helpers, `const P = window.Portal`), `academica.js`, `alunos.js`, `aluno.js` (ficha + Score), `aluno-editar.js` (Novo aluno com conferência de duplicados pela RPC `cora_alunos_parecidos`, Editar dados, Nova matrícula e Editar matrícula; permissão `educacional.alunos_editar`, RLS `alunos_editar_*`/`matriculas_editar_*`; desde 21/12/2026 alunos, matrículas e movimentações pertencem ao Cora Wainer), `andamento.js` (Acompanhamento das solicitações: item do topo do menu, fora dos setores, pela marca `topo:true` em `SETORES`; seção própria `solicitacoes`, permissão `educacional.solicitacoes`; sem Novos nem ficha completa vem só o andamento, `cora_acompanhamento.sql`: trilha de etapas de matrículas, movimentações, vendas paradas e turmas; RPC `cora_andamento`, marcações `cora_andamento_marcar`, prazos em `cora_andamento_prazos`; SQL em `supabase/sql/cora_andamento.sql`); BotConversa e RD Station de toda matrícula/movimentação pela fila `cora_canais_sync` (gatilho em `matriculas`, RPC `cora_canais_planejar`, fluxo n8n `8RQC5eie8O34BVwz`; SQL em `supabase/sql/cora_canais_sync.sql`), `novos.js` + `novos.css` (Educacional › Novos: novo aluno, matrícula, movimentação, curso e turma em formulários guiados com as integrações de cada campo; permissão `educacional.novos`), `acesso.js` (Estender acesso: RPC `cora_estender_acesso`, tabela `cora_acesso_extensoes`, pedido `estender_acesso` em `moodle_pedidos` aplicado pelo plugin `local_wainercohort` ≥ 1.1.0; permissão `educacional.acesso_estender`), `movimentar.js` (registrar cancelamento, trancamento, transferência, retenção e regularização; tela `#mov-pedidos`; tabela `cora_mov_pedidos`; desde 21/12/2026 aplicada na hora pelo gatilho `cora_mov_pedido_aplicar`; Pipedrive pelo fluxo n8n `YuTVgM4LmM3uUxFN` só se `cora_mov_cfg.pipedrive_auto`), `turma.js` (análise da turma, `#turma/ID`, RPC `cora_turma_analise`), `curso.js` (análise do curso, `#curso/ID`, RPC `cora_curso_analise`, SQL em `supabase/sql/cora_curso_analise.sql`; usa os gráficos e o `turma.css` da turma), `acompanhamento.js`, `relacionamento.js` (Relacionamento com o Cliente › Quem chamar, com Ver matrículas) + `rel-area.js` (Contatos realizados, Painel de indicadores e Como definimos quem chamar; régua editável em `rel_config`/`rel_criterios`, RPCs `rel_quem_chamar`/`rel_painel`, permissões `educacional.relacionamento`/`educacional.relacionamento_criterios`), `wainerplay.js`, `secretaria.js`, `calendario.js` + `cal-editar.js` + `cal-importar.js` (Calendário educacional, com importação em lote e agenda do curso/turma; vínculo curso/turma obrigatório pelo gatilho `cora_calendario_vinculos`; desde 21/12/2026 editado no Cora Wainer: tabelas `cora_calendario`/`cora_evento_tarefas`, RPCs `cora_cal_gerar_tarefas` e `cora_tarefa_status`, permissão `educacional.calendario_editar`), `cadastros.js` (Educacional › Cadastros: editor único `CAD` para cursos, edições, turmas, cronogramas, professores, catálogo e cadastros do Moodle; permissões `educacional.cadastros` e `educacional.professores`; vínculos pelo gatilho `cora_cadastro_vinculos`), `configuracoes.js` (Educacional › Configurações: tipos de evento, regras de tarefas, lembretes e equipe do calendário; tabelas `cora_regras_tipos_evento`, `cora_regras_tarefas`, `cora_config_lembretes`, `cora_equipe`; permissão `educacional.configuracoes`), `jornada.js`, `pedagogico.js`, `emails-edu.js` + `emails-edu.css` (Secretaria › Modelos de e-mail: texto em `modelos_email.corpo_html` ou design em blocos em `modelos_email.layout` (montado por `email_layout_html`; SQL em `supabase/sql/emails_educacional_layout.sql`), anexos no Storage `emails-educacional`, tipos `email_tipos`, versões, vínculo com cursos/produtos pela coluna `IDModeloEmailLiberacao` do Mapeamento; envio pelo subfluxo n8n `L3fhFuxOtTzZXazg`, fila `email_fila` pelo fluxo `lNAhfEBxdAVpfmWJ`; permissões `educacional.emails`/`educacional.emails_editar`; SQL em `supabase/sql/emails_educacional.sql`), `laboratorio.js` (Educacional › Códigos do Laboratório: tabela restrita `cora_codigos_laboratorio`, permissão `educacional.laboratorio`; vagas usadas pelo fluxo de e-mails de boas-vindas), `bot.js` (Educacional › Bot do atendimento: responsável e reservas por assunto do bot Central, ausências e plantões do calendário; tabelas `atd_*`, RPC `atd_escolher`, webhook n8n `I9ILVjIxKtPvmUPf`; permissões `educacional.bot`/`educacional.bot_editar`; SQL em `supabase/sql/atendimento_bot.sql`; o mesmo bot do Financeiro abre em `cora/?setor=financeiro` (`CORA_SETOR` no `core.js`, permissões `financeiro.bot`/`financeiro.bot_editar`, RLS por `atd_pode(setor)`, assuntos com apelidos e rodízio; SQL em `supabase/sql/atendimento_bot_setores.sql`; calendário de funcionamento em `atd_dias` + pausas em `atd_fechamentos`, SQL em `supabase/sql/atendimento_bot_dias.sql`)), `moodle.js` + `moodle.css` (Educacional › Moodle: espelho de cursos/coortes em tabelas `moodle_*` e pedidos ao Moodle em `moodle_pedidos`, aplicados pelo fluxo n8n `DVlCSu99lKiVCVZu`; espelho pelo fluxo `h661qmdiN7fps01r`; permissões `educacional.moodle` / `educacional.moodle_editar`; `moodle-eng.js` = Engajamento dos alunos (régua de e-mails, tabelas `eng_*`, fluxo `moA5z2Z210erK1us`); `moodle-painel.js` = Painel de números (RPC `moodle_painel`, SQL em `supabase/sql/moodle_painel.sql`); `moodle-uso.js` = Uso dos alunos (RPC `moodle_indicadores`, tabelas `moodle_uso`/`moodle_mov_*`, ramo Uso do fluxo `9Cu389eplyLuEDBG`, plugin 1.3.0 `get_usage`/`get_activity`, SQL em `supabase/sql/moodle_uso.sql`); `moodle-inc.js` = Inconsistências CORA × Moodle (tabelas `inc_*` + `moodle_acessos`, RPCs `inc_atualizar`/`inc_corrigir`, fluxo de prazos `9Cu389eplyLuEDBG`, SQL em `supabase/sql/moodle_inconsistencias.sql`)).
  - `academico/` — Painel Acadêmico antigo (123 KB).
  - `vendas/` — Comercial/Vendas do mês (`app.js` 118 KB, `calc.js`, `painel.js` = painel das consultoras; `processo/` = Manual e mapa da venda, página estática de treinamento, permissão `comercial.processo`; `fichas/` = Fichas de inscrição recebidas, permissão `comercial.fichas`; `cancelar-link/` = Cancelar link de pagamento do Asaas, permissão `comercial.cancelar_link`, tabela `com_cancelar_links`, fluxo n8n `sEAYCGxl0fjJJLyi`). Diretoria abre com `?de=diretoria`.
  - `inscricao/` — Ficha de inscrição pública, sem login (substitui o Jotform): `ficha.js`, RPC `inscricao_enviar`, tabela/fila `inscricao_fichas`, fluxo n8n `19Rm4fV2HABYbQQE`.
  - `financeiro/` — `caixa/` e `receber/` (vindos de artefatos), `contratos/`, `titulos/`, `migracao/` (pendências da migração CORA → Omie), `importar/`, `tarefas/` (Tarefas da equipe: kanban do setor, tabelas `fin_tarefas`/`fin_tarefas_notas`, RPC `fin_tarefas_equipe`, permissão `financeiro.tarefas`, SQL em `supabase/sql/financeiro_tarefas.sql`), `ponte.js` (liga ao Supabase), `contrato.js`, `receber-cora.js`, `manuais.js`.
  - `clinica/` — `core.js`, `agenda.js`, `pacientes.js`, `profissionais.js`, `financeiro.js`, `cadastros.js`, `consultorio.js` (Minha agenda do psicólogo), `cadastro/` (formulário público sem login).
  - `administrativo/` — Projetos e manutenção predial (tabelas `adm_*`: `adm_obras` = projetos, `adm_orcamentos` = etapas com cotações): `core.js` (dados, cálculos, rotas por `#hash`; `?de=diretoria` = só leitura), `painel.js` (Resultados + PowerPoint/CSV), `projecao.js`, `projetos.js` (lista, página do projeto, formulários), `servicos.js` (`ADM.formServico`), `notas.js` (rateio), `adm.css`.
  - `marketing/` (painel + `ponte.js`; `calendario/` = Calendário de conteúdo: `cal.js` + `cal.css`, tabela `mkt_conteudo`, permissão `marketing.calendario`; manual completo em `ajuda/conteudo.js` › `marketing.completos`; mudou o calendário → atualize o manual), `marketing/cursos-gratis/` = Cursos gratuitos (`cg.js`, página pública `curso-gratis/`, tabelas/RPCs `cg_*`, SQL em `supabase/sql/cursos_gratis.sql`, fluxo n8n `3RB0cjGi1WbtFdBz`, Edge Function `cursos-gratis-moodle`; acesso só do grupo Sistemas e integrações, por `cg_pode()`, página `restrita` no `SETORES`), `integracoes/` (`index.html` › Mapeamento por produto: `cora_produtos` + `cora_produto_itens` sobre as linhas de `cora_integracoes`, situação de venda em `cora_produto_vendas`; desde 22/12/2026 a fonte é o portal, não a planilha; `dados.js` = lista de fluxos, `projetos.js` + `projetos.css` = módulo de Projetos, usado também em Minha área › Meus projetos; `chamados-rel.js` = aba Relatório dos chamados; `saude.js` + `saude.css` = Saúde dos sistemas, tabelas/RPCs `sis_*`, pg_cron `sis-sondar`/`sis-medir`, SQL em `supabase/sql/saude_sistemas.sql`), `chamados/`, `minha/` (Minha área: `index.html` + `tarefas.js` = Minhas tarefas em lista/cards/kanban, Meus projetos e Produtividade; `agenda.js` + `agenda.css` = Minha agenda em dia/semana/mês, RPC `minha_agenda_marcados`; `perfil.js` + `perfil.css` = Meu perfil e também DP › Fichas e holerites (`dp/#fichas`): schema `rh` fora da API, só pelas RPCs `rh_*`, bucket privado `holerites`, SQL em `supabase/sql/perfil_profissional.sql`; só para quem tem linha em `rh.fichas`; `supervisor.js` = **Área do supervisor**, menu próprio abaixo de Minha área, hashes `#supervisor`, `#equipe`, `#avaliar`, `#sup-*` (`SUP_TELAS` no `portal.js`), só para `portal_supervisores`; RPCs `sup_tarefas`/`sup_indicadores` em `supabase/sql/area_supervisor.sql`; `sci.js` + `sci.css` = Feedback SCI: formulário, reunião e guias `#equipe/guia` e `#feedbacks/guia`, SQL em `supabase/sql/feedback_sci.sql`, Edge Function `feedback-reuniao`), `dp/`, `diretoria/`, `relatorios/` (pesquisar e exportar), `arquivos/` (Meus arquivos/Drive), `config/` (usuários, grupos, `emails.js`, `formularios.js` = Formulários: tabelas `formularios*`, RPCs `form_*`; página pública em `formulario/`, com `campos.js` usado também por `inscricao/` e `clinica/cadastro/`; `docs.js`), `ajuda/` (`conteudo.js` = manual de cada setor), `politica/`.
- `moodle/wainercohort/` — código do plugin do Moodle `local_wainercohort` (funções de integração para colocar/tirar coortes dos cursos; README com instalação). Não é publicado no site: é instalado no Moodle.
- `supabase/sql/*.sql` — SQL por funcionalidade (score, avaliação, chamados, clínica, contratos, minha área, mural, painéis, relatórios, e-mails, mapeamento das integrações).
- `supabase/functions/` — Edge Functions: `cora-appsheet` (responde como a API do AppSheet lendo/gravando alunos, matrículas e movimentações no Supabase; usada pelos fluxos do n8n desde a migração de 21/12/2026), `portal-admin` (criar login/senha, exige `config`), `portal-perfil` (troca de perfil do responsável pelos sistemas ↔ sistemas@; quem é fica em `portal_resp_sistemas`), `portal-push`, `portal-email`, `agenda-google`, `feedback-reuniao`, `arquivos-drive`, `gravacoes-google`.

### ⚠️ Arquivos enormes — nunca leia inteiros
`financeiro/caixa/index.html` (678 KB), `marketing/index.html` (343 KB), `financeiro/receber/index.html` (261 KB),
`config/docs.js` (127 KB), `academico/index.html` (123 KB), `vendas/app.js` (118 KB), `portal.js` (100 KB).
Sempre `grep -n` o nome da função/texto da tela e leia só ~60 linhas ao redor.

## Padrão de uma página
Copie o `<head>` de `relatorios/index.html`: fontes Mona Sans + Noto Serif, `../portal.css`, `../paineis.css`,
`../cores.css`, `../movel.css`; scripts `supabase-js@2.45.4`, `../config.js`, `../portal.js` e depois os da página.
No JS: `getSession()` (sem sessão → `../?volta=pasta/`), `Portal.eu()`, conferir `Portal.tem(eu.permissoes, "setor.pagina")`,
montar o layout com `Portal.shell({base:"../", eu, setor, pagina, sub:[...]})` e atualizar com `Portal.shellAtualizar`.
Todas as telas têm a mesma estrutura de menu lateral, topo e rodapé — não crie layout próprio.

## Permissões
Ids no formato `setor` ou `setor.pagina` (lista completa em `SETORES` do `portal.js`); `*` = tudo; `config` = Configurações gerais.
Aba específica: `setor.pagina#aba`. A proteção real é no Supabase: RLS com `using ((select portal_tem('setor.pagina')))`.

## Checklist de toda mudança
1. `git pull` antes de começar e antes do push (a interface do GitHub também altera arquivos, ex.: `CNAME`).
2. Página nova → entrada em `SETORES` (`portal.js`) + tabela com RLS + `portal_tem()`.
3. **Subir o `?v=AAAAMMDDHHMM`** dos `.js`/`.css` alterados em todas as páginas que os carregam (senão o navegador usa o cache).
4. Mudou funcionalidade → atualizar `config/docs.js` (seção + Histórico), `ajuda/conteudo.js` (manual do setor) e, se for tela principal, `TELAS` do `tour.js`. Fluxo n8n novo → `integracoes/dados.js`.
5. Testar no celular (telas compactas) e nos dois temas (claro/escuro).
6. Commit e push na `main` (publica sozinho no Pages).

## Regras que não podem ser quebradas
- Repositório pode ser público: **nenhum segredo no código**. Só a chave `anon` em `config.js`. Service role só no n8n e nas Edge Functions.
- Toda tabela nova: RLS ligado; views com `security_invoker = true` e sem grant para `anon`; funções sensíveis `security definer` com `search_path` fixo e checagem de permissão; funções do n8n com `revoke execute ... from anon, authenticated, public`.
- Dados de pacientes da Clínica **nunca** vão para o Marketing (LGPD).
- Feedbacks/avaliações: só a pessoa, o supervisor (e DP/Diretoria na avaliação). Telas do DP usam perfil fictício para configuração, nunca dados reais.
- Identidade visual (verdes Wainer) só na estrutura (menu, fundo, cabeçalho); dentro dos painéis pode variar cores, sem exagerar no verde. Cor deve comunicar algo (tokens de `cores.css`).

## Economia de contexto (para o Claude)
- Comece por este arquivo; depois vá direto ao arquivo da tela citada. Não liste o Supabase inteiro: a seção 101–130 do `docs.js` já tem as tabelas; consulte o banco (`list_tables`/`execute_sql`) só para a tabela da tarefa.
- Para achar uma tela: `grep -rn "Texto que aparece na tela" --include=*.js --include=*.html .`
- Para achar uma permissão: `grep -n '"setor.pagina"' portal.js`.
- Ao terminar uma mudança estrutural (página, tabela, fluxo novo), atualize também este `CLAUDE.md` se o mapa acima mudou.
