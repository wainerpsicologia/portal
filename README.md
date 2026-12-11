# Portal Wainer

Portal interno do Grupo Wainer, publicado pelo GitHub Pages.

- `index.html`: login e página inicial do portal.
- `academico/`: Painel Acadêmico (turmas de pós, formações e Wainer Play).
- `config.js`: endereço do Supabase e chave **pública** (feita para ficar no navegador).

Nenhum dado fica neste repositório. Os dados são lidos do Supabase, e só quem tem login
**e** está na tabela `portal_usuarios` consegue ler. A planilha do CORA é copiada para o
Supabase a cada hora pelo fluxo do n8n "PORTAL · Planilha do CORA → Supabase (a cada hora)".
