# CORA Wainer

Portal interno do Grupo Wainer, publicado no GitHub Pages em https://wainerpsicologia.github.io/portal/

Guia rápido para o Claude (mapa do código e checklist): `CLAUDE.md`.

## Estrutura
- `index.html` — login e menu principal com os setores (Financeiro, Comercial, Marketing, Educacional, Administrativo).
- `config/` — Configurações gerais: usuários, grupos, permissões e a documentação técnica para desenvolvedores (`config/docs.js`, mantenha atualizada).
- `academico/` — Painel Acadêmico (setor Educacional).
- `marketing/` — Painel de Marketing (setor Marketing). `ponte.js` liga o painel ao Supabase: lê o espelho `mkt_espelho` (copiado do n8n a cada 2 min pelo fluxo "PORTAL · Painel de Marketing → Supabase"), guarda anotações em `mkt_docs` e envia alterações da distribuição para `mkt_pedidos`.
- `integracoes/` — Mapa de integrações (setor Integrações). A lista de fluxos fica em `integracoes/dados.js`; erros e pendências vêm da central de erros do Supabase. A aba Projetos (`integracoes/projetos.js`) lê e grava direto nas tabelas `proj_*` do Supabase (editar exige `integracoes.projetos_editar`, `educacional.calendario`, `diretoria`, `financeiro.caixa`, `financeiro.receber`, `financeiro.caixa_admin`, `financeiro.receber_admin`).
- `cora/` — Gestão educacional no CORA Wainer (só leitura), incluindo o Calendário educacional (`cora/calendario.js`), a ficha do aluno com o Score Wainer (`cora/aluno.js`) e os Níveis da jornada (`cora/jornada.js`). O cálculo do score e dos níveis fica no Supabase (`supabase/sql/aluno_score_niveis.sql`).
- `vendas/` — Vendas do mês (Comercial; a Diretoria abre com `?de=diretoria`).
- `financeiro/` — Painel Financeiro: Caixa Wainer (`caixa/`) e Contas a Receber (`receber/`), vindos dos artefatos. `ponte.js` liga os dois ao Supabase (`fin_docs`, `fin_espelho`, `fin_pedidos`); o Omie chega pelo fluxo "PORTAL · Caixa Wainer" e os títulos vencidos pelo CORA (`fin_receber_titulos`).
- `ajuda/` — Manual e dúvidas de cada setor (`ajuda/#<setor>`); conteúdo em `ajuda/conteudo.js`.
- `clinica/` — Sistema da Clínica Wainer. `clinica/cadastro/` é o formulário público (sem login) para o paciente novo se cadastrar; grava pelo RPC `clin_formulario_cadastro` e o n8n leva o cliente para o Omie Wainer. `clinica/consultorio.js` é a área "Minha agenda" do psicólogo (dia, pacientes, vagas, repasses e Google Agenda); SQL em `supabase/sql/clinica_meu_consultorio.sql`.
- `minha/` — Minha área (todo mundo): Minhas tarefas, Meus feedbacks com o perfil profissional (só a pessoa e o supervisor do setor veem; regra no banco) e Minha equipe para supervisores. Supervisores por setor em Configurações gerais › Supervisores. SQL em `supabase/sql/minha_area.sql`.
- `dp/` — Departamento Pessoal: avaliação de desempenho 180° (painel do ciclo, resultado e 9-Box, calibração, PDI, ciclos e quem acessa). Dados reais só para quem está em `dp_membros` ou no setor Diretoria (nem `*` abre); os outros veem uma demonstração fictícia. A Minha área tem Minha avaliação e Avaliar a equipe. Telas comuns em `avaliacao.js`; SQL em `supabase/sql/avaliacao_desempenho.sql`.
- `chamados/` — Chamados (no menu de todo mundo): qualquer pessoa abre pedidos de ajuste e melhoria e acompanha os seus; quem tem `integracoes.chamados` vê todos num kanban, muda status, responde e abre a conversa do chamado no chat. Tabela `chamados`, bucket `chamados`, RPCs `chamado_*`.
- `avisos.js` — Notificações entre pessoas e Mensagens (chat estilo WhatsApp, em janelas) em todas as páginas: busca, fotos e arquivos (bucket privado `chat`), responder, apagar, vistos, digitando, online, som e ativação do push. Tabelas `portal_notificacoes`, `chat_conversas`, `chat_membros`, `chat_mensagens`, `portal_push`.
- `manifest.webmanifest`, `sw.js`, `icon-*.png` — app instalável (ícone na tela inicial) e notificações push. O push sai da Edge Function `portal-push` (código em `supabase/functions/portal-push`), chamada pelo banco a cada mensagem ou notificação nova.
- `cores.css`, `movel.css` — manual de cores e ajustes para celular (carregados em todas as páginas).
- `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` — ícone do CORA Wainer.
- `portal.js` — catálogo de setores e páginas, regras de permissão e utilidades comuns.
- `portal.css` — visual comum.
- `config.js` — endereço do Supabase e chave pública (anon). Não coloque chaves secretas aqui.

## Permissões
Cada usuário tem um grupo (Supervisores, Integrações, Equipe ou outro criado no CORA Wainer) e, se precisar, permissões extras.
Chaves de permissão: `*` (tudo), o id do setor (ex.: `educacional`, vale para o setor inteiro),
o id da página (ex.: `educacional.academico`, `marketing.painel`, `integracoes.mapa`, `integracoes.projetos`, `integracoes.projetos_editar`, `educacional.calendario`, `diretoria`), `marketing.distribuicao` (alterar a distribuição de leads) e `config` (Configurações gerais).

A proteção dos dados fica no Supabase (RLS): as tabelas acadêmicas só respondem para quem tem
`educacional.academico`. Criar login e trocar senha passa pela Edge Function `portal-admin`,
que confere se quem pediu tem `config`.

## Como incluir um novo painel
1. Crie a pasta do painel (ex.: `financeiro/cobrancas/index.html`).
2. Em `portal.js`, inclua a página em `paginas` do setor, com id `setor.pagina`.
3. No Supabase, as tabelas do painel devem usar a política `portal_tem('setor.pagina')`.

## Segurança e desempenho
- Políticas RLS chamam as funções de permissão dentro de `select` (`using ((select portal_tem('x')))`), para a permissão ser conferida uma vez por consulta.
- Views com `security_invoker = true` e sem acesso para `anon`; funções usadas só pelo n8n sem `execute` para `anon`/`authenticated`.
- Detalhes completos em Configurações gerais › Documentação técnica (`config/docs.js`).
