# Portal Wainer

Portal interno do Grupo Wainer, publicado no GitHub Pages em https://wainerpsicologia.github.io/portal/

## Estrutura
- `index.html` — login e menu principal com os setores (Financeiro, Comercial, Marketing, Educacional, Administrativo).
- `config/` — Configurações gerais: usuários, grupos e permissões (só para quem tem a permissão "Configurações gerais").
- `academico/` — Painel Acadêmico (setor Educacional).
- `portal.js` — catálogo de setores e páginas, regras de permissão e utilidades comuns.
- `portal.css` — visual comum.
- `config.js` — endereço do Supabase e chave pública (anon). Não coloque chaves secretas aqui.

## Permissões
Cada usuário tem um grupo (Supervisores, Integrações, Equipe ou outro criado no portal) e, se precisar, permissões extras.
Chaves de permissão: `*` (tudo), o id do setor (ex.: `educacional`, vale para o setor inteiro),
o id da página (ex.: `educacional.academico`) e `config` (Configurações gerais).

A proteção dos dados fica no Supabase (RLS): as tabelas acadêmicas só respondem para quem tem
`educacional.academico`. Criar login e trocar senha passa pela Edge Function `portal-admin`,
que confere se quem pediu tem `config`.

## Como incluir um novo painel
1. Crie a pasta do painel (ex.: `financeiro/cobrancas/index.html`).
2. Em `portal.js`, inclua a página em `paginas` do setor, com id `setor.pagina`.
3. No Supabase, as tabelas do painel devem usar a política `portal_tem('setor.pagina')`.
