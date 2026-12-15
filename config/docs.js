/* Documentação técnica do Portal Wainer — para quem desenvolve e mantém o portal.
   Atualize este arquivo a cada mudança relevante (seção "Histórico" no fim). */
window.DOCS_TECNICA = {
  atualizado: "2026-12-15",
  secoes: [
{id:"visao", titulo:"Visão geral e arquitetura", html:`
<p>O Portal Wainer é um site estático (HTML, CSS e JavaScript puros, sem etapa de build) publicado no <b>GitHub Pages</b>. Toda a parte de dados, login e permissões fica no <b>Supabase</b> (projeto “Wainer Integrações”). Os dados chegam ao Supabase pelos fluxos do <b>n8n</b>, que leem a planilha do CORA, as tabelas de dados do n8n e os sistemas externos.</p>
<pre>Navegador ──(supabase-js, chave pública + sessão do usuário)──► Supabase (Postgres + RLS + Auth + Storage + Edge Function)
                                                                      ▲
Planilha do CORA / tabelas do n8n / APIs ──(fluxos do n8n, chave de serviço)──┘</pre>
<ul>
<li><b>Endereço:</b> https://portal.wainerpsicologia.com.br (também responde em https://wainerpsicologia.github.io/portal/).</li>
<li><b>Repositório:</b> github.com/wainerpsicologia/portal, branch <code>main</code>, pasta raiz. Cada push publica em 1–2 minutos.</li>
<li><b>Nada de segredo no repositório.</b> O site só conhece a URL do Supabase e a chave pública (anon). Quem protege os dados são as políticas RLS e as funções <code>security definer</code>.</li>
<li>Bibliotecas por CDN: <code>@supabase/supabase-js@2.45.4</code> (jsDelivr). O Painel Acadêmico carrega sob demanda xlsx, pptxgenjs e jsPDF para os relatórios.</li>
</ul>`},

{id:"repo", titulo:"Estrutura do repositório", html:`
<table><tr><th>Arquivo / pasta</th><th>O que é</th></tr>
<tr><td><code>index.html</code></td><td>Login, recuperação de senha e o <b>Início pessoal</b> (menu lateral por setores, foto, visualizações e atalhos personalizáveis, Meu perfil).</td></tr>
<tr><td><code>portal.js</code></td><td>Núcleo compartilhado: cliente Supabase, <b>catálogo de setores e páginas</b> (<code>SETORES</code>), regra de permissão <code>tem()</code>, ícones, <code>eu()</code>, chamada da Edge Function <code>admin()</code>, avatar e envio de foto.</td></tr>
<tr><td><code>portal.css</code></td><td>Tokens de cor e tipografia da identidade (refresh visual) e componentes básicos.</td></tr>
<tr><td><code>config.js</code></td><td>URL do Supabase e chave pública (anon). Única configuração do site.</td></tr>
<tr><td><code>config/</code></td><td>Configurações gerais: usuários, grupos e esta documentação (<code>config/docs.js</code>).</td></tr>
<tr><td><code>academico/</code></td><td>Painel Acadêmico (turmas de Pós, Formações e Wainer Play; movimentações; relatórios Excel/PowerPoint/PDF).</td></tr>
<tr><td><code>marketing/</code></td><td>Painel de Marketing (cópia adaptada do artefato “Portal de Marketing · Wainer”). <code>ponte.js</code> liga o painel ao Supabase.</td></tr>
<tr><td><code>integracoes/</code></td><td>Mapa de integrações (<code>dados.js</code> é a lista de fluxos), a aba Mapeamento (planilha INTEGRAÇÕES do CORA) e a aba Projetos (<code>projetos.js</code>, editável, tabelas <code>proj_*</code>).</td></tr>
<tr><td><code>cora/</code></td><td>CORA no portal (só leitura): Gestão acadêmica, Calendário educacional (<code>calendario.js</code> + <code>calendario.css</code>), Gestão de alunos, Acompanhamento e certificação, Secretaria acadêmica e Ajuda/FAQ.</td></tr>
<tr><td><code>vendas/</code></td><td>Vendas do mês do Comercial (também aberta pela Diretoria com <code>?de=diretoria</code>).</td></tr>
<tr><td><code>clinica/</code></td><td>Sistema da Clínica Wainer (agenda, pacientes, financeiro, repasse e cadastros).</td></tr>
<tr><td><code>financeiro/</code></td><td>Painel Financeiro: <code>caixa/</code> (Caixa Wainer) e <code>receber/</code> (Contas a Receber), cópias dos artefatos do Claude com a identidade do portal. <code>ponte.js</code> liga os dois ao Supabase, <code>fin.css</code> aplica a identidade, <code>receber-cora.js</code> puxa títulos e alunos ativos do CORA, <code>importar/</code> trouxe os dados dos artefatos (uso único).</td></tr>
<tr><td><code>shell.css</code>, <code>paineis.css</code>, <code>cores.css</code>, <code>movel.css</code></td><td>Menu lateral comum; componentes dos painéis; manual de cores (carregado por último); ajustes para celular.</td></tr>
<tr><td><code>favicon.svg</code>, <code>favicon-32.png</code>, <code>apple-touch-icon.png</code></td><td>Ícone do portal (W da Wainer). Ligado no <code>&lt;head&gt;</code> de todas as páginas; para trocar, substitua os arquivos e suba o <code>?v=</code>.</td></tr>
<tr><td><code>CNAME</code></td><td>Domínio próprio do GitHub Pages. Não apagar.</td></tr>
<tr><td><code>README.md</code></td><td>Resumo para quem abre o repositório.</td></tr>
</table>`},

{id:"hosp", titulo:"Hospedagem, domínio e publicação", html:`
<ul>
<li><b>GitHub Pages:</b> Settings › Pages › Deploy from a branch › <code>main</code> / root. Repositório público (exigência do plano gratuito) — por isso nenhum dado ou segredo fica no código.</li>
<li><b>Domínio:</b> registro <code>CNAME portal → wainerpsicologia.github.io</code> no Cloudflare (zona wainerpsicologia.com.br) com o proxy <b>desligado</b> (nuvem cinza, “DNS only”); senão o GitHub não emite o HTTPS. Em Pages, “Enforce HTTPS” ligado.</li>
<li><b>Supabase Auth › URL Configuration:</b> Site URL <code>https://portal.wainerpsicologia.com.br/</code>; Redirect URLs com o domínio novo e o github.io (usado no “Esqueci minha senha”).</li>
<li><b>Como publicar:</b> commit e push na <code>main</code>. O Claude publica pelo app “Claude” do GitHub instalado na conta wainerpsicologia (só no repositório portal). Antes de cada push, fazer <code>git pull</code> para não apagar mudanças feitas pela interface do GitHub (como o arquivo CNAME).</li>
<li>Cache: depois de publicar, recarregar com Ctrl + Shift + R.</li>
</ul>`},

{id:"auth", titulo:"Login, usuários e permissões", html:`
<p><b>Login:</b> Supabase Auth com e-mail e senha (<code>signInWithPassword</code>). Recuperação por <code>resetPasswordForEmail</code>, que volta ao portal com <code>type=recovery</code> e mostra o formulário de nova senha. Usuários são criados pelo portal (Configurações gerais) através da Edge Function <code>portal-admin</code>.</p>
<p><b>Quem pode entrar:</b> estar em <code>portal_usuarios</code> com <code>ativo</code> verdadeiro. A sessão do Auth sozinha não dá acesso a nada.</p>
<p><b>Chaves de permissão</b> (array de texto, somadas do grupo + extras da pessoa):</p>
<table><tr><th>Chave</th><th>Libera</th></tr>
<tr><td><code>*</code></td><td>Tudo.</td></tr>
<tr><td><code>financeiro</code>, <code>comercial</code>, <code>marketing</code>, <code>educacional</code>, <code>administrativo</code>, <code>integracoes</code></td><td>O setor inteiro, inclusive páginas futuras.</td></tr>
<tr><td><code>educacional.academico</code></td><td>Painel Acadêmico e as tabelas acadêmicas.</td></tr>
<tr><td><code>diretoria</code>, <code>diretoria.vendas</code>, <code>diretoria.academico</code></td><td>Área Diretoria: atalhos para Vendas do mês e Painel Acadêmico (abrem com <code>?de=diretoria</code>, menu da Diretoria). Dão leitura aos mesmos dados de <code>comercial.vendas</code> e <code>educacional.academico</code>: a expansão está em <code>portal_permissoes()</code> no Supabase e em <code>ALIAS</code> no portal.js. Não dão conferência nem cadastro de metas.</td></tr>
<tr><td><code>educacional.calendario</code></td><td>Calendário educacional (cora/#calendario): eventos por dia com checklist de preparo e conflitos, e a visão do mês. Lê só a aba CALENDARIO_GERAL de <code>cora_abas</code>, mais cursos e turmas.</td></tr>
<tr><td><code>marketing.painel</code></td><td>Painel de Marketing (leitura e anotações).</td></tr>
<tr><td><code>comercial.leads</code></td><td>Distribuição de leads (no Comercial; abre <code>marketing/?modulo=comercial</code>).</td></tr>
<tr><td><code>comercial.leads_alterar</code></td><td>Alterar a distribuição de leads (página oculta no menu, só permissão). Substituiu <code>marketing.distribuicao</code>, que ainda é aceita.</td></tr>
<tr><td><code>integracoes.mapa</code></td><td>Mapa de integrações e central de erros.</td></tr>
<tr><td><code>integracoes.mapeamento</code></td><td>Aba Mapeamento (planilha INTEGRAÇÕES).</td></tr>
<tr><td><code>integracoes.projetos</code></td><td>Aba Projetos (ver).</td></tr>
<tr><td><code>integracoes.projetos_editar</code></td><td>Aba Projetos: criar e alterar projetos, fases, tarefas e pessoas.</td></tr>
<tr><td><code>config</code></td><td>Configurações gerais (usuários, grupos, documentação).</td></tr></table>
<p><b>Regra</b> (igual no banco e no navegador): a pessoa tem <code>p</code> se tiver <code>*</code>, ou <code>p</code>, ou o setor de <code>p</code> (parte antes do ponto). No banco: <code>portal_tem(p)</code>; no navegador: <code>Portal.tem(perms, p)</code>. O navegador só esconde; quem bloqueia de verdade é o banco.</p>
<p><b>Grupos iniciais:</b> Supervisores (<code>*</code>), Integrações, Equipe — editáveis e com criação de novos em Configurações gerais. O portal impede que alguém tire de si mesmo a permissão <code>config</code>.</p>
<p><b>Setor de trabalho</b> (<code>portal_usuarios.setor</code>) é diferente de permissão: só define o “Meu setor” e os atalhos iniciais.</p>`},

{id:"supa", titulo:"Supabase: tabelas do portal", html:`
<p>Projeto <b>Wainer Integrações</b> — id <code>udrkosneptkoidnxyqjx</code>, URL <code>https://udrkosneptkoidnxyqjx.supabase.co</code>.</p>
<table><tr><th>Tabela</th><th>Uso</th><th>Quem lê / escreve</th></tr>
<tr><td><code>portal_usuarios</code></td><td>email (pk), nome, grupo, permissoes_extras, ativo, setor, cargo, foto_url, preferencias (jsonb do Início: widgets, atalhos, links, notas).</td><td>Própria linha; <code>config</code> lê e edita todas. A pessoa altera só o próprio perfil via <code>portal_salvar_meu_perfil</code>.</td></tr>
<tr><td><code>portal_grupos</code></td><td>id, nome, descricao, permissoes.</td><td>Qualquer autorizado lê; <code>config</code> escreve.</td></tr>
<tr><td><code>cursos</code>, <code>turmas</code>, <code>alunos</code>, <code>matriculas</code>, <code>movimentacoes</code>, <code>cronogramas</code>, <code>documentacao_moodle</code>, <code>engajamento_moodle</code></td><td>Espelho da planilha do CORA (colunas com o mesmo nome dos cabeçalhos).</td><td>Leitura com <code>educacional.academico</code>. Escrita só pelo n8n.</td></tr>
<tr><td><code>mkt_espelho</code> (fonte, ordem, dados jsonb) + <code>mkt_espelho_meta</code></td><td>Espelho das 8 tabelas de dados do n8n do marketing: dia, painel, posts, redes, dispRes, artes, stories, dist.</td><td>Leitura com <code>marketing.painel</code>. Escrita pela função <code>mkt_espelho_substituir</code> (só service role).</td></tr>
<tr><td><code>mkt_docs</code> (colecao, id, dados)</td><td>Anotações de campanha, observações e configurações do painel de marketing (substitui o banco do artefato).</td><td>Leitura e escrita com <code>marketing.painel</code>.</td></tr>
<tr><td><code>mkt_pedidos</code></td><td>Pedidos de alteração da distribuição feitos no portal; o n8n repassa para a tabela <code>distribuicao_pedidos</code> do n8n e marca <code>enviado</code>.</td><td>Inserir/ler com <code>comercial.leads_alterar</code>.</td></tr>
<tr><td><code>proj_projetos</code>, <code>proj_fases</code>, <code>proj_atividades</code>, <code>proj_pessoas</code>, <code>proj_participantes</code>, <code>proj_historico</code></td><td>Gestão de projetos (aba Projetos). Base própria do portal desde 14/12/2026; substituiu o app Wainer Conecta e a planilha Wainer_Conecta_Base_Online. Gatilhos preenchem <code>atualizado_em</code> e <code>concluida_em</code>.</td><td>Leitura com <code>integracoes.projetos</code>. Criar, alterar e apagar com <code>integracoes.projetos_editar</code>.</td></tr>
<tr><td><code>cora_integracoes</code> (id, ordem, dados) + <code>portal_sync_meta</code></td><td>Espelho da aba INTEGRAÇÕES (todas as colunas em jsonb, então colunas novas aparecem sozinhas).</td><td>Leitura com <code>integracoes.mapeamento</code>. Escrita por <code>cora_integracoes_substituir</code>.</td></tr>
<tr><td><code>erros_automacoes</code>, <code>notificacoes</code></td><td>Já existiam (central de erros e avisos do CORA). O portal lê só por funções.</td><td>Sem acesso direto do navegador.</td></tr>
</table>
<p><b>Storage:</b> bucket público <code>avatares</code> (até 2 MB, jpg/png/webp). Cada pessoa grava em <code>&lt;auth.uid&gt;/…</code>; quem tem <code>config</code> grava em qualquer pasta (o cadastro usa <code>equipe/…</code>). O navegador reduz a foto para 320×320 antes de enviar.</p>`},

{id:"funcs", titulo:"Supabase: funções (RPC) e Edge Function", html:`
<table><tr><th>Função</th><th>O que faz</th></tr>
<tr><td><code>portal_permissoes()</code></td><td>Permissões efetivas de quem está logado (grupo + extras).</td></tr>
<tr><td><code>portal_tem(p)</code></td><td>Verdadeiro se a pessoa tem a permissão <code>p</code>. Usada em todas as políticas.</td></tr>
<tr><td><code>portal_autorizado()</code></td><td>Verdadeiro se a pessoa tem alguma permissão.</td></tr>
<tr><td><code>portal_eu()</code></td><td>Perfil completo de quem está logado (nome, grupo, setor, cargo, foto, preferências, permissões).</td></tr>
<tr><td><code>portal_salvar_meu_perfil(p_nome, p_cargo, p_foto, p_prefs, p_limpar_foto)</code></td><td>Atualiza só o próprio perfil e as preferências do Início.</td></tr>
<tr><td><code>portal_meus_avisos(p_limite)</code> / <code>portal_marcar_aviso_lido(p_id)</code></td><td>Avisos do CORA da própria pessoa (tabela notificacoes).</td></tr>
<tr><td><code>portal_resumo_academico()</code></td><td>Ativos por categoria nas turmas em andamento, entradas e solicitações do mês (exige <code>educacional.academico</code>).</td></tr>
<tr><td><code>portal_integracoes_ocorrencias(p_dias)</code></td><td>Erros, pendências e concluídos por fluxo na central de erros (exige <code>integracoes.mapa</code>).</td></tr>
<tr><td><code>portal_fotos_equipe()</code></td><td>Login (parte antes do @), nome e foto dos usuários ativos, para mostrar o suporte no Calendário educacional. Exige <code>educacional.calendario</code> ou <code>educacional.cora</code>; não devolve e-mail nem permissões.</td></tr>
<tr><td><code>mkt_espelho_substituir(p_fonte, p_rows)</code></td><td>Troca o espelho de uma fonte do marketing numa transação; não grava se o conteúdo (md5) não mudou. Só service role.</td></tr>
<tr><td><code>cora_integracoes_substituir(p_rows)</code></td><td>O mesmo para a aba INTEGRAÇÕES. Só service role.</td></tr>
</table>
<p><b>Edge Function <code>portal-admin</code></b> (verify_jwt ligado). Confere <code>portal_tem('config')</code> com o token de quem chamou e só então usa a service role, que existe apenas no servidor. Ações: <code>listar_logins</code>, <code>criar</code> (cria login confirmado e a linha em portal_usuarios com grupo, extras, setor, cargo, foto), <code>senha</code> (define nova senha), <code>remover</code> (apaga login e linha; não deixa remover a si mesmo). O código-fonte fica no próprio Supabase (Edge Functions › portal-admin).</p>`},

{id:"n8n", titulo:"Fluxos do n8n que alimentam o portal", html:`
<p>Instância: <code>wainer.vps-kinghost.net</code>. Credenciais usadas: Google Sheets “CORA” e Supabase “Supabase account” (service role).</p>
<table><tr><th>Fluxo</th><th>ID</th><th>Quando</th><th>O que faz</th></tr>
<tr><td>PORTAL · Planilha do CORA → Supabase</td><td><code>QDqpCIaS9t9BrHS6</code></td><td>A cada hora</td><td>Lê CURSOS, TURMAS, ALUNOS, MATRICULAS, MOVIMENTACOES, CRONOGRAMAS e DOCUMENTACAO_MOODLE, converte datas e faz upsert em lotes de 1000. Falha se algum lote der erro.</td></tr>
<tr><td>PORTAL · Painel de Marketing → Supabase</td><td><code>iRHk7PIgOQgVLk7I</code></td><td>A cada 2 min</td><td>Copia a distribuição a cada execução e as demais fontes a cada 10 min (só grava se mudou). Identifica a tabela pelas colunas de cada linha. Repassa <code>mkt_pedidos</code> pendentes para a tabela de dados <code>distribuicao_pedidos</code> do n8n.</td></tr>
<tr><td>PORTAL · CORA acadêmico (abas)</td><td><code>UTdLSjY8xNVubXZ9</code></td><td>A cada 10 min</td><td>Copia abas da planilha do CORA (CALENDARIO_GERAL, PEDAGOGICO, PROFESSORES, EDIÇÕES, COORTES_MOODLE e outras) para <code>cora_abas</code> (aba, ordem, dados jsonb).</td></tr>
<tr><td>PORTAL · Vendas do mês</td><td><code>gbPWWvMaEPrsWE7S</code></td><td>A cada 15 min</td><td>Lê as planilhas "Vendas &lt;mês&gt; &lt;ano&gt;" e grava em <code>vendas</code> e <code>vendas_metas</code>.</td></tr>
<tr><td>PORTAL · Mapeamento de integrações</td><td><code>Ldo5YNz3YbnZc7hD</code></td><td>A cada 5 min</td><td>Lê a aba INTEGRAÇÕES e grava em <code>cora_integracoes</code>.</td></tr>
</table>
<p>O fluxo "PORTAL · Projetos Wainer Conecta" (<code>MZJTUq4V5A2IyEsC</code>) foi arquivado em 14/12: a aba Projetos deixou de ler a planilha e passou a ter base própria (<code>proj_*</code>).</p>
<p>Tabelas de dados do n8n espelhadas no marketing (projeto <code>OiSHBdSPwTtWHEkd</code>): central_dia, central_painel, central_instagram_posts, central_redes_sociais_diario, central_disparos_resumo, central_artes, central_ig_stories, distribuicao_painel. Os IDs estão em <code>marketing/ponte.js</code>.</p>`},

{id:"paginas", titulo:"Páginas: como cada uma funciona", html:`
<h4>Início (index.html)</h4>
<p>Menu lateral gerado de <code>SETORES</code> + permissões. Setor com <code>direto</code> (ex.: Marketing) abre a página direto. O Início lê <code>preferencias</code> do perfil: <code>widgets</code> (ordem e quais aparecem: atalhos, avisos, academico, integracoes, setor, notas), <code>atalhos</code> (ids de páginas), <code>links</code> (externos) e <code>notas</code>. Visualizações que exigem permissão somem para quem não tem.</p>
<h4>Configurações gerais (config/)</h4>
<p>Usuários (lista, criação com senha inicial, edição de setor/cargo/foto/grupo/extras, bloquear, nova senha, remover), Grupos (árvore de permissões) e Documentação.</p>
<h4>Painel Acadêmico (academico/)</h4>
<p>Busca as turmas em andamento + Wainer Play e depois as matrículas, alunos, engajamento, documentação, cronogramas e movimentações dessas turmas (paginação de 1000 e filtros <code>in</code> em blocos de 150). Série mensal: ativo na data = tem DataEntrada e nenhuma data de saída antes dela; evasão do mês = (cancelamentos + trancamentos + transferências) ÷ ativos no início do mês; nos 7 primeiros dias mostra o último mês fechado. Motivo de cada saída: solicitação do mesmo tipo mais próxima em MOVIMENTACOES, senão MotivoCancelamento da matrícula.</p>
<h4>Painel de Marketing (marketing/)</h4>
<p>O código original do artefato roda sem alteração de lógica; <code>ponte.js</code> cria um <code>window.claude.use()</code> falso que entrega: <code>mcp</code> (lê <code>mkt_espelho</code> no lugar das tabelas do n8n e grava pedidos em <code>mkt_pedidos</code>), <code>db</code> (documentos em <code>mkt_docs</code>, com atualização a cada 60 s), <code>user</code> e <code>downloads</code> (nulo; usa download do navegador). Tela de abertura desligada.</p>
<p><b>Cores:</b> seguem o manual <i>Portal Wainer</i> (sistema de design no Claude). Regra: cor serve para dizer algo, não para enfeitar. <code>cores.css</code>, carregado por último em todas as páginas, define 24 cores com nome: neutros (<code>--fundo</code>, <code>--superficie</code>, <code>--texto</code>…), marca (<code>--origem</code>, <code>--marca</code>, a única cor de clique), status (<code>--ok</code>, <code>--atencao</code>, <code>--critico</code>, com versões <code>-suave</code> e <code>-texto</code>) e dados (<code>--dado-1</code> a <code>--dado-5</code> e <code>--dado-outros</code>). Séries fixas: Consultoras <code>--dado-1</code>, Site <code>--dado-2</code>, Geral <code>--dado-3</code>. As variáveis antigas apontam para esses tokens. Nenhum #hex escrito direto nas páginas e scripts.</p>
<h4>Integrações (integracoes/)</h4>
<p>Aba Mapa: lista de fluxos em <code>integracoes/dados.js</code> (editar à mão quando um fluxo entra ou sai) + central de erros ao vivo. Aba Mapeamento: <code>cora_integracoes</code>, com cobertura por sistema definida em <code>GRUPOS</code> no próprio arquivo (sistema → coluna-chave).</p>
<p>Aba <b>Projetos</b> (<code>integracoes/projetos.js</code>, <code>#projetos</code>): gestão de projetos da Wainer com base própria nas tabelas <code>proj_*</code> (projeto › fases › tarefas, pessoas, papéis e histórico). Quem tem <code>integracoes.projetos_editar</code> cria e edita projetos, fases e tarefas, marca o quadradinho de concluída (o gatilho grava <code>concluida_em</code> e tira o "agora"), cadastra pessoas e vê tudo em "Movimentações recentes" (<code>proj_historico</code>, com o e-mail de quem mudou). Os números do topo filtram por pessoa (linha "Ver os números de"), área, status e busca. A importação veio do app antigo Wainer Conecta (Apps Script + planilha Wainer_Conecta_Base_Online), que ficou fora de uso.</p>
<h4>Diretoria</h4>
<p>Setor com dois atalhos: Vendas do mês (<code>vendas/?de=diretoria</code>) e Painel Acadêmico (<code>academico/?de=diretoria</code>). O parâmetro <code>de=diretoria</code> só troca o menu lateral para o da Diretoria; os dados e as regras são os mesmos. Grupo "Diretoria" criado com a permissão <code>diretoria</code>.</p>`},

{id:"novo", titulo:"Como criar um painel novo", html:`
<ol>
<li>Crie a pasta (ex.: <code>financeiro/caixa/index.html</code>) copiando o cabeçalho de <code>integracoes/index.html</code>: carregue supabase-js, <code>../config.js</code> (ajuste os <code>../</code>), <code>../portal.js</code> e <code>../portal.css</code>.</li>
<li>No início do script: <code>getSession()</code>; sem sessão, mande para <code>../?volta=pasta/</code> (inclua a pasta na expressão de <code>volta</code> em <code>index.html</code>). Depois <code>Portal.eu()</code> e confira <code>Portal.tem(eu.permissoes, "setor.pagina")</code>.</li>
<li>Em <code>portal.js</code>, acrescente em <code>paginas</code> do setor: <code>{id:"setor.pagina", nome, href, icon, desc}</code>. Ela passa a aparecer no menu, na árvore de permissões e nos atalhos.</li>
<li>No Supabase: tabela com RLS ligado e política <code>for select to authenticated using (portal_tem('setor.pagina'))</code>. Para gravar dados vindos de fora, use o n8n com a credencial de service role; nunca exponha a service role no site.</li>
<li>Se a página depende de um fluxo do n8n, inclua o fluxo em <code>integracoes/dados.js</code> e nesta documentação.</li>
<li>Teste localmente e publique com push na <code>main</code>.</li>
</ol>`},

{id:"bases", titulo:"CORA no portal (cora/)", html:`
<p>Reconstrução do CORA dentro do portal, <b>só leitura</b> por enquanto. Cada seção do CORA é uma página do setor Educacional (permissão entre parênteses), e os itens de cada seção aparecem como subitens no menu lateral.</p>
<ul>
<li><b>Gestão acadêmica</b> (<code>educacional.cora</code>): painel de turmas, turmas, cursos, catálogo, cronogramas, agenda do time, professores, pedagógico, acompanhamento e kanban da produção. Lê <code>turmas</code>, <code>cursos</code>, <code>cronogramas</code> e a tabela <code>cora_abas</code> (abas da planilha, fluxo PORTAL · CORA acadêmico a cada 10 min).</li>
<li><b>Calendário educacional</b> (<code>educacional.calendario</code>): "Calendário por dia" (<code>#calendario</code>) agrupa os eventos de CALENDARIO_GERAL por data, com lateral de meses, cores por tipo de evento, foto do suporte (<code>portal_fotos_equipe</code>, casando o login do campo Suporte com o e-mail do portal), checklist de preparo (OrientacoesProfessor, Links/ProgMoodle, LembreteAntecipado, LembreteVespera, GravacaoMoodle, PesquisaSatisfacao; "-" = não se aplica) e aviso de conflito de agenda (mesmo professor no mesmo dia com horários que se cruzam, ou duas atividades de dia inteiro do mesmo tipo; mesma turma no mesmo horário; a mesma sessão com o mesmo título e horário para turmas juntas não conta). "Calendário do mês" (<code>#agenda</code>) é a grade mensal. A Agenda do time saiu da Gestão acadêmica.</li>
<li><b>Gestão de alunos</b> (<code>educacional.alunos</code>): busca de alunos (RPC <code>cora_buscar_alunos</code>, sem acento, por nome, CPF, e-mail ou telefone) com ficha completa; matrículas do mês com comparação ao mês anterior; movimentações com série de 12 meses, motivos e taxa de retenção; trancados e cancelados.</li>
<li><b>Acompanhamento e certificação</b> (<code>educacional.acompanhamento</code>): engajamento do Moodle por turma; certificação das pós e especializações (entrada + 365 dias, cruzada com documentação e Moodle); documentação.</li>
<li><b>Secretaria acadêmica</b> (<code>educacional.secretaria</code>): documentação, e-mails enviados e erros, documentos do ZapSign.</li>
<li><b>Ajuda e FAQ</b> (<code>educacional.faq</code>): <code>faq_ajuda</code> com busca.</li>
</ul>
<p>Arquivos: <code>core.js</code> (utilidades e ficha do aluno), <code>academica.js</code>, <code>alunos.js</code>, <code>acompanhamento.js</code>, <code>secretaria.js</code> (telas, registradas em <code>TELAS</code>) e <code>rotas.js</code> (seções, menu e eventos). Para uma tela nova: crie a função, registre em <code>TELAS</code> e acrescente o item na seção em <code>SECOES</code>.</p>
<p>A antiga página <code>dados/</code> (cópia das tabelas do Supabase) foi removida em 11/12.</p>`},
{id:"vendas", titulo:"Vendas do mês (vendas/)", html:`
<p>Página do Comercial (permissão <code>comercial.vendas</code>; conferir vendas: <code>comercial.vendas_conferir</code>). Reproduz o Quadro virtual da planilha "Vendas &lt;mês&gt; &lt;ano&gt;" com seletor de mês.</p>
<ul>
<li><b>Dados</b>: fluxo n8n <code>gbPWWvMaEPrsWE7S</code> (PORTAL · Vendas do mês) lê as planilhas dos últimos 3 meses a cada 15 min (o gatilho manual lê 14 meses) e grava pela RPC <code>vendas_substituir</code> (só quando muda) em <code>vendas</code> e <code>vendas_metas</code>; status em <code>vendas_sync</code>.</li>
<li><b>Conferência</b>: <code>vendas_conferencia</code> (RPC <code>vendas_conferir</code>) vale por cima da caixinha da planilha; a view <code>vendas_v</code> junta as duas.</li>
<li><b>Cálculos</b> (<code>vendas/calc.js</code>): consultoras só com vendas conferidas; individual = Pós + FTCC + EAD + Wainer Play + Raciocínio (+ Formação em TE); site soma todas as linhas das abas "- SITE"; semanas 1–7, 8–14, 15–21, 22–28, 29–fim; leads por consultora pela RPC <code>vendas_leads_mes</code> (dist_negocios).</li>
<li><b>Metas</b>: cadastro no portal (permissão <code>comercial.vendas_metas</code>): <code>vendas_consultores</code>, <code>vendas_produtos</code> (grupo da planilha + "curso contém") e <code>vendas_metas_def</code> (mês, consultor ou equipe, produto ou todos, canal, valor ou nº de vendas). RPCs <code>vendas_cadastro_salvar</code>, <code>vendas_cadastro_excluir</code>, <code>vendas_metas_copiar</code>. Metas do portal valem por cima das do Quadro virtual do mesmo tipo.</li>
<li><b>Etapa 2</b> (a fazer): trocar as 7 automações da Pluga (pasta "Planilha de vendas") por um fluxo n8n no ganho do Pipedrive gravando direto em <code>vendas</code> (fonte pipedrive).</li>
</ul>`},
{id:"financeiro", titulo:"Financeiro (financeiro/)", html:`
<p>O <b>Caixa Wainer</b> e o <b>Contas a Receber</b> nasceram como artefatos do Claude. No portal o HTML e o JavaScript deles são os mesmos (organização das telas igual), e a ponte <code>financeiro/ponte.js</code> atende a interface <code>window.claude.use(...)</code> que eles usam. As páginas são geradas a partir do HTML do artefato: cabeçalho do portal, scripts (supabase-js, <code>config.js</code>, <code>portal.js</code>, <code>ponte.js</code>) antes do código do painel e <code>cores.css</code> + <code>fin.css</code> no fim. O <code>&lt;html data-painel="caixa|receber"&gt;</code> diz qual painel é.</p>
<ul>
<li><b>Dados:</b> <code>fin_docs</code> (painel, colecao, id, dados jsonb) guarda as mesmas coleções do artefato. Caixa: cash, cashrows, cashcfg, banks, banktx, payables, auditlog, notifs, attfiles (anexos em partes), omie, blobs (anexos antigos do artefato, servidos no lugar de <code>/_blob/&lt;id&gt;</code>). Contas a Receber: access, titles, imports, cfg, alunos, contatos, auditlog. RLS: <code>fin_pode(painel)</code> = <code>financeiro.caixa</code> ou <code>financeiro.receber</code>. <code>update()</code> usa o RPC <code>fin_doc_atualizar</code>. A ponte confere a cada 20 s se a coleção mudou (contagem + último <code>atualizado_em</code>) e só então relê.</li>
<li><b>Permissões:</b> <code>financeiro.caixa</code>, <code>financeiro.receber</code> (abrir e usar), <code>financeiro.caixa_admin</code> e <code>financeiro.receber_admin</code> (ocultas: "dono" do painel, igual ao dono do artefato). Dentro de cada painel continuam valendo a equipe e os módulos de cada pessoa (Configurações do painel). Quem já estava na equipe do artefato é reconhecido pelo e-mail e mantém o mesmo id (histórico e responsáveis seguem).</li>
<li><b>Omie no Caixa:</b> o fluxo <code>CAIXA · Omie → Caixa Wainer</code> continua lendo o Omie das 4 empresas de hora em hora nos dias úteis. O fluxo <code>PORTAL · Caixa Wainer (Omie → Supabase e pedidos, a cada 2 min)</code> copia a foto do Omie e o fechamento do mês para <code>fin_espelho</code> (fontes <code>omie_snapshot</code> e <code>omie_fechamento</code>, gravadas pelo RPC <code>fin_espelho_gravar</code>, só service role). "Atualizar agora" no painel grava em <code>fin_pedidos</code>; o fluxo marca como enviado e roda a leitura do Omie antes de copiar.</li>
<li><b>Contas do Dia a dia pelo Omie (sem OFX):</b> o fluxo <code>CAIXA · Omie → portal (contas do Dia a dia e títulos a receber)</code> roda de hora em hora nos dias úteis (:25) e quando o portal pede "Atualizar agora". Lê o extrato de cada conta das 4 empresas (mês anterior e atual, uma chamada por vez, porque o Omie recusa chamadas simultâneas), fica com as contas do resumo executivo e os lançamentos realizados (conciliados ou não; previstos e linhas de saldo ficam de fora) e grava em <code>fin_docs</code> (banks / banktx) pelo RPC <code>fin_caixa_extratos_gravar</code> (só service role; regrava só o que mudou e mantém nome, empresa e limite ajustados no painel). As 5 contas que vinham do OFX mantêm o mesmo id. A importação de OFX ficou escondida.</li>
<li><b>Títulos do Omie no Contas a Receber:</b> o mesmo fluxo lê os títulos ATRASADO das 4 empresas cujo departamento é de cursos (2.4…), com nome, CPF e telefone do cliente, e grava em <code>fin_espelho</code> (fonte <code>omie_receber</code>) pelo RPC <code>fin_espelho_substituir</code> (o que foi pago sai). <code>fin_receber_titulos()</code> junta CORA + Omie sem repetir o mesmo título (mesmo vencimento e valor, com o mesmo CPF ou nome).</li>
<li><b>CORA no Contas a Receber:</b> "Puxar do CORA" chama <code>fin_receber_titulos()</code> (títulos A receber/Vencido já vencidos, das turmas do escopo do app, de todas as origens: Sophia, Asaas e Pagar.me) no mesmo formato de linha da planilha, e segue a mesma importação (regularizados, histórico mantido). <code>fin_receber_ativos()</code> traz as matrículas Ativa por curso e turma. Com "Atualizar sozinho todo dia" (<code>cfg/auto</code>) a primeira abertura do dia por um administrador puxa e salva sozinha.</li>
<li><b>Exportações e anexos:</b> downloads saem direto no navegador. Anexos novos do Caixa vão em partes para <code>attfiles</code> (o painel faz isso sozinho quando o armazenamento de arquivos recusa).</li>
<li><b>Regerar as páginas</b> a partir de uma versão nova do artefato: trocar o corpo do HTML mantendo o cabeçalho, os scripts e as substituições de textos que falavam do Claude (ver o topo de cada <code>index.html</code>).</li>
</ul>`},

{id:"clinica", titulo:"Clínica (clinica/)", html:`
<p>O sistema da Clínica Wainer dentro do portal. Substitui o AppSheet "Wainer Clínica" (planilha <b>Clínica Wainer - App Sheet</b>) e junta a lógica do artefato "Clínica Wainer" (cobrança por sessão ou mensal, recebimentos, mensagem de cobrança no WhatsApp, repasse pelo dia do pagamento) com a do AppSheet (valores por paciente/serviço, regras de repasse por profissional e serviço com vigência, faturamento mensal para nota no Omie).</p>
<ul>
<li><b>Origem dos dados:</b> o portal é a fonte. A importação inicial foi feita pelo fluxo do n8n <code>CLÍNICA · Importar AppSheet para o portal (Supabase)</code> (execução manual, RPC <code>clin_importar</code>, só chave de serviço). Rodar de novo não apaga nada e não sobrescreve paciente ou sessão editados no portal (<code>editado_no_portal</code>). Sessões do histórico importado ficam com <code>cobrar = false</code> (fora das cobranças).</li>
<li><b>Tabelas:</b> <code>clin_profissionais</code> (+ <code>clin_profissionais_dados</code>: CPF, endereço, Pix, só financeiro/cadastros), <code>clin_servicos</code>, <code>clin_salas</code>, <code>clin_pacientes</code>, <code>clin_valores</code> (valor por paciente e serviço, com vigência), <code>clin_regras_repasse</code>, <code>clin_sessoes</code> (agenda), <code>clin_recebimentos</code> + <code>clin_recebimento_sessoes</code> (quanto de cada pagamento foi para cada sessão, com a regra de repasse da época), <code>clin_faturamento</code>, <code>clin_repasses</code>, <code>clin_disponibilidade</code>, <code>clin_bloqueios</code>, <code>clin_movimentacoes</code> (histórico automático da agenda), <code>clin_config</code>. View <code>clin_contas</code> (contas a receber).</li>
<li><b>Agenda:</b> Dia, Semana, Lista e lote e Sem registro ficam numa barra de visualizações na própria tela da agenda (sem sub-itens no menu lateral). A ficha da sessão tem a confirmação pelo WhatsApp: mensagem pronta e editável (modelo em Cobrança e agenda › "Mensagem de confirmação", com [NOME], [PACIENTE], [PROFISSIONAL], [QUANDO], [HORA] e [LOCAL]), botão para o paciente e para o responsável; ao abrir o WhatsApp, <code>clin_sessoes.confirmacao</code> recebe "Pedido enviado pelo WhatsApp em …" e o histórico registra "Confirmação pedida pelo WhatsApp". O formulário de marcar mostra serviços, duração, atendimento e sala em botões, horários livres do profissional (sessões, bloqueios e disponibilidade do dia), valor automático (<code>clin_valor_tabela</code>) e um resumo antes de salvar.</li>
<li><b>Profissionais:</b> perfil em <code>profissionais.js</code> (Cadastros › Profissionais, nome do profissional no topo da coluna da agenda, ou "Meu perfil"/"Meus horários" na Minha agenda) com as abas Dados, Horários de atendimento (<code>clin_disponibilidade</code>, por dia da semana), Horários fechados (<code>clin_bloqueios</code> do profissional) e Repasse. A recepção (agenda ou cadastros) edita todos; o psicólogo com "Minha agenda" edita os próprios horários pelas políticas <code>proprio</code>, que usam <code>clin_eu_pro()</code> (e-mail ou e-mail de login do cadastro). Na grade, fora do horário de atendimento fica apagado (só para quem tem horários cadastrados) e o status de cada sessão aparece como ícone no canto do bloco.</li>
<li><b>Valores por serviço:</b> só um valor ativo por paciente e serviço (índice único <code>clin_valores_um_ativo_idx</code>; valores sem serviço ligado contam pelo <code>produto_original</code>). O trigger <code>clin_valores_um_ativo</code> manda o valor anterior para o histórico (inativo, com fim no dia anterior ao início do novo) e fecha a vigência de um valor desativado. Na ficha não há exclusão: "Mudar valor" cria um valor novo a partir de uma data (mesma data de início = correção), "Reativar" cria uma cópia a partir de hoje. <code>clin_valor_tabela</code> usa o valor vigente na data da sessão, ativo ou do histórico.</li>
<li><b>CPF:</b> o trigger <code>clin_pacientes_cpf</code> guarda só os dígitos, completa o zero da frente que a planilha perdia (7 a 10 dígitos, quando assim o CPF fica válido) e recusa CPF inválido no paciente e em <code>nf_cpf</code> quando o CPF é novo ou mudou. A importação do AppSheet (<code>clin.importando</code>) não é barrada. A ficha do paciente e o formulário público conferem o CPF antes de salvar.</li>
<li><b>Regras no banco:</b> não marca duas sessões do mesmo profissional, ou na mesma sala presencial, no mesmo horário (trigger <code>clin_sessoes_antes</code>); o valor da sessão vem de <code>clin_valores</code> → valor do paciente → valor padrão do serviço; toda marcação, remarcação e mudança de situação vai para <code>clin_movimentacoes</code>.</li>
<li><b>RPCs:</b> <code>clin_sessao_status</code> (recepção ou o próprio psicólogo), <code>clin_receber</code>, <code>clin_estornar</code>, <code>clin_repasse_itens</code>, <code>clin_repasse_fechar</code>, <code>clin_repasse_cancelar</code>, <code>clin_repasse_recalcular</code>, <code>clin_faturamento_gerar</code>.</li>
<li><b>Permissões:</b> <code>clinica.agenda</code> (recepção: agenda de todos, pacientes), <code>clinica.minha_agenda</code> (psicólogo: só as próprias sessões e pacientes; o e-mail de login precisa estar no "E-mail" ou no "E-mail de login no portal" do profissional), <code>clinica.pacientes</code>, <code>clinica.financeiro</code> (cobranças, recebimentos, faturamento, repasses e regras), <code>clinica.cadastros</code>. O setor <code>clinica</code> inteiro é a direção.</li>
<li><b>Arquivos:</b> <code>clinica/core.js</code> (base, rotas, permissões), <code>agenda.js</code>, <code>pacientes.js</code>, <code>financeiro.js</code>, <code>cadastros.js</code>, <code>clinica.css</code>.</li>
<li><b>Formulário público de cadastro</b> (<code>clinica/cadastro/</code>, sem login): o paciente novo preenche os dados e o RPC <code>clin_formulario_cadastro</code> (único acesso do <code>anon</code>; confere CPF, campos obrigatórios, campo-armadilha para robôs e limite de envios) cria o paciente (<code>cadastrado_por = 'Formulário online'</code>), grava o envio em <code>clin_formulario_respostas</code> e põe o cliente na fila <code>clin_omie_inclusoes</code>. Menor de 18 anos exige responsável, e a nota sai no nome de quem estiver em <code>nf_nome</code>/<code>nf_cpf</code>. CPF que já tem paciente não altera nada: fica em <code>clin_formulario_respostas</code> como <code>cpf_existente</code> para a recepção conferir (painel no topo de Pacientes, com o link do formulário).</li>
<li><b>Omie Wainer (Centro de Psicoterapia):</b> <code>clin_pacientes.codigo_omie</code> é o código do cliente. O fluxo do n8n <code>CLÍNICA · Omie Wainer · Cadastrar pacientes da fila</code> roda a cada 5 min: procura o CPF de quem recebe a nota no Omie; se existir, usa o código sem mexer no cadastro do Omie; se não, cadastra (código de integração = ID do paciente; se o endereço for recusado, cadastra sem endereço). O trigger <code>clin_omie_inclusao_ok</code> grava o código no paciente. Cópia dos clientes do Omie: <code>omie_wainer_clientes</code> (fluxo manual <code>UTIL · Omie Wainer · Copiar clientes para o banco (Clínica)</code>).</li>
<li><b>Falta (próxima etapa):</b> envio automático do faturamento ao Omie (emissão da nota) e lembrete de sessão pelo WhatsApp/BotConversa.</li>
</ul>`},
{id:"visual", titulo:"Identidade visual", html:`
<p>Segue o <b>Refresh Visual Wainer (dez/2026)</b>: o verde como cor institucional.</p>
<table><tr><th>Token</th><th>Cor</th><th>Uso</th></tr>
<tr><td><code>--brand</code></td><td>#073F3E Origem</td><td>Fundos escuros, texto principal</td></tr>
<tr><td><code>--brand-2</code> / <code>--accent</code></td><td>#21776A Verde Wainer</td><td>Botões, seleção, links</td></tr>
<tr><td><code>--hi</code></td><td>#9ED86B Crescimento</td><td>Destaques sobre fundo escuro</td></tr>
<tr><td><code>--accent-soft</code></td><td>#DCEBD6 Respiro</td><td>Superfícies claras</td></tr>
<tr><td><code>--bg</code></td><td>#F3EDE2 Papel</td><td>Fundo da página</td></tr>
<tr><td><code>--sun</code> / <code>--coral</code></td><td>#F1AB55 Luz / #D77966 Encontro</td><td>Só acentos e alertas, nunca texto pequeno</td></tr></table>
<p>Fontes: <b>Mona Sans</b> (títulos, texto, números) e <b>Noto Serif</b> (frases de apoio). Cantos arredondados, degradês com brilho num canto. Há modo escuro automático em verdes profundos.</p>`},

{id:"seg", titulo:"Segurança: regras que não podem ser quebradas", html:`
<ul>
<li>Nenhuma chave secreta no repositório (é público). Só a chave anon em <code>config.js</code>.</li>
<li>Toda tabela nova começa com RLS ligado e sem política; só depois acrescente políticas com <code>portal_tem()</code>.</li>
<li>Funções que leem dados sensíveis devem ser <code>security definer</code>, com <code>search_path</code> fixo e checagem de permissão dentro, e <code>revoke</code> de <code>anon</code>.</li>
<li>Service role só no n8n e na Edge Function.</li>
<li><b>Views:</b> sempre <code>security_invoker = true</code> e sem <code>grant</code> para <code>anon</code>. Em 14/12 a view <code>vw_alunos_endereco_omie</code> (nome, CPF e endereço de 14.585 alunos) estava aberta para a chave pública e foi fechada; só o n8n a usa.</li>
<li><b>Funções chamadas pelo n8n</b> (ex.: <code>fp_inicio</code>, <code>fp_novos</code>, <code>fp_resultado</code>): <code>revoke execute ... from anon, authenticated, public</code>. O n8n entra com a service role e não é afetado.</li>
<li><b>Políticas RLS:</b> chame as funções de permissão dentro de <code>select</code>, assim: <code>using ((select portal_tem('setor.pagina')))</code>. Sem o <code>select</code>, o Postgres confere a permissão a cada linha (1.000 matrículas levavam 0,74 s; com o <code>select</code>, 3 ms). As 128 políticas foram convertidas em 14/12; cópia das anteriores em <code>backup_policies_20261214</code>.</li>
<li>Chaves de APIs (Moodle, BotConversa etc.) só em credenciais do n8n, nunca escritas em nós de código.</li>
<li>Tokens (GitHub, APIs) nunca pelo chat: só nas telas de configuração de cada serviço.</li>
<li>O Supabase bloqueia <code>DELETE</code> sem <code>WHERE</code> vindo da API; funções que limpam tabelas precisam de uma condição.</li>
</ul>`},

{id:"pend", titulo:"Pendências e limitações conhecidas", html:`
<ul>
<li>Views do banco agora usam <code>security_invoker</code> (respeitam o RLS das tabelas). Se algum fluxo externo lia essas views com a chave pública, ele deixa de ver os dados — use a service role.</li>
<li><b>Marketing:</b> anotações e observações feitas na versão do Claude não foram migradas para <code>mkt_docs</code>.</li>
<li><b>Chave do Moodle no código:</b> o token de acesso total está escrito em nós de código de fluxos do Moodle (ex.: "MOODLE · Vincular ID de alunos novos", <code>dLXWGFvILANgwh5V</code>). O fluxo novo <code>o6rhka4y996Tjeqp</code> já usa credencial; falta criar no n8n a credencial "Moodle - Acesso total" (Query Auth, <code>wstoken</code>), trocar os demais fluxos e gerar um token novo no Moodle.</li>
<li><b>Supabase Auth:</b> ligar a proteção contra senhas vazadas. 59 funções sem <code>search_path</code> fixo (aviso do Supabase). Tabelas de backup de alunos de 03 e 08/12 podem ser apagadas quando não forem mais necessárias.</li>
<li><b>Calendário educacional:</b> o CORA não tem foto dos professores; o login do suporte "thayna.alves" difere do portal ("thayna.oliveira") e é casado pelo primeiro nome.</li>
<li><b>Mapa de integrações</b> é um retrato manual (<code>dados.js</code>); não lê o n8n ao vivo.</li>
<li>Os fluxos do portal estão no projeto pessoal do n8n, fora das pastas numeradas.</li>
<li>Painel Acadêmico e Portal CORA que existem como artefatos no Claude continuam separados e na identidade antiga.</li>
<li>O ambiente do Claude não acessa o site publicado nem a API do Supabase pela rede; os testes são feitos com dados simulados e consultas pelo conector do Supabase.</li>
</ul>`},

{id:"hist", titulo:"Histórico de mudanças", html:`
<table><tr><th>Data</th><th>Mudança</th></tr>
<tr><td>11/12 13:04</td><td>Portal criado: login + Painel Acadêmico lendo o Supabase; fluxo PORTAL · Planilha do CORA → Supabase.</td></tr>
<tr><td>11/12 13:18</td><td>Menu por setores, Configurações gerais com usuários, grupos e permissões; Edge Function portal-admin.</td></tr>
<tr><td>11/12 13:21</td><td>Domínio portal.wainerpsicologia.com.br (CNAME).</td></tr>
<tr><td>15/12 22:50</td><td>Push: o convite para ativar aparece uma única vez por aparelho e só enquanto o navegador não perguntou; com a permissão já dada, o aparelho se inscreve sozinho, sem perguntar de novo. Celular: a barra do topo (menu, busca, sino e mensagens) fica fixa ao rolar (shell.css).</td></tr>
<tr><td>15/12 22:30</td><td><b>Mensagens estilo WhatsApp e app instalável com push.</b> Chat em janelas no canto da tela (no celular, tela cheia): busca em todas as conversas (chat_buscar, sem acento), fotos e arquivos até 25 MB (bucket privado <code>chat</code>, pasta = id da conversa, só membros leem e enviam), colar imagem e arrastar arquivo, responder (resposta_a), apagar para todos (chat_apagar), vistos ✓/✓✓ (lida_em dos membros, chat_membros no Realtime), "digitando…" (broadcast por conversa), quem está online (presence "portal-online") e som (liga/desliga por aparelho). App: <code>manifest.webmanifest</code>, <code>sw.js</code> e ícones icon-192/512/maskable/badge; link do manifesto em todas as páginas. Push: tabela <code>portal_push</code> (aparelhos de cada pessoa, RPCs portal_push_registrar/remover/testar); gatilhos portal_push_msg e portal_push_notif chamam pelo pg_net a Edge Function <code>portal-push</code> (sem JWT; confere o cabeçalho x-segredo), que envia o Web Push com as chaves VAPID guardadas no Vault (portal_vapid_publica, portal_vapid_privada, portal_push_segredo; lidas por portal_push_config, só service_role). A chave pública fica em config.js (vapidPublica). Código da função em <code>supabase/functions/portal-push</code>.</td></tr>
<tr><td>15/12 21:40</td><td><b>Notificações entre pessoas e Mensagens (chat interno)</b> — avisos.js, carregado pelo portal.js. Na barra comum entra o botão Mensagens (com contador) e o sino passa a juntar os avisos da equipe com os do CORA, com "+ Notificar alguém" e "Ver todas e enviadas". A gaveta lateral tem as abas Notificações (recebidas e enviadas, envio para pessoas, um setor inteiro ou todos, com o link da página) e Mensagens (conversas diretas e grupos, em tempo real). Tabelas portal_notificacoes, chat_conversas, chat_membros, chat_mensagens (RLS: cada pessoa só vê o que é seu e as conversas de que participa); RPCs portal_pessoas, portal_notificar, portal_notif_lidas, chat_minhas, chat_abrir_direta, chat_criar_grupo, chat_adicionar, chat_sair, chat_lida; publicação supabase_realtime com portal_notificacoes e chat_mensagens.</td></tr>
<tr><td>15/12 21:15</td><td>Portal: barra comum em todas as páginas com <b>Buscar (Ctrl K / ⌘ K)</b>, <b>notificações</b> e <b>modo escuro</b> (Portal.ferramentas, em portal.js). A busca lista páginas, setores, itens da página atual e ações, e aceita fontes da página (Portal.busca.fonte); na Clínica busca pacientes por nome, código ou CPF. O sino lê os avisos do CORA da pessoa (portal_meus_avisos), marca como lido e tem "Marcar todas como lidas" (nova função portal_marcar_avisos_lidos). O tema vale para o portal inteiro (chave portal-tema, sincronizada com as antigas do Marketing, Acadêmico, Caixa e Contas a Receber).</td></tr>
<tr><td>15/12 19:00</td><td>Clínica: fluxo do n8n "CLÍNICA · Omie Wainer · OS da sessão realizada" (oXMtvJ3IQRlCfUvn, <b>desligado</b>) cria uma OS no Omie Wainer para cada sessão realizada a partir de 01/12/2026 (view clin_os_fila, função clin_os_registrar, colunas omie_os_* em clin_sessoes); cobrança só por Pix pelo Omie.CASH; sessões de dezembro vencem em 10/02/2027. Depende da abertura do Omie.CASH e da NFS-e no Omie Wainer.</td></tr>
<tr><td>15/12 21:40</td><td>Financeiro: contas do Dia a dia do Caixa lidas do Omie (sem OFX) e títulos atrasados do Omie no Contas a Receber, junto com o CORA; importação por planilha escondida.</td></tr>
<tr><td>15/12 20:00</td><td>Financeiro: Caixa Wainer e Contas a Receber no portal (fin_docs, fin_espelho, fin_pedidos), espelho do Omie pelo n8n e importação dos títulos e alunos ativos direto do CORA.</td></tr>
<tr><td>15/12 18:40</td><td>Clínica: "Ver como" na Minha agenda para quem tem agenda ou cadastros (recepção, supervisão e testes), escolhendo o profissional.</td></tr>
<tr><td>15/12 18:30</td><td>Clínica: status da sessão em ícone na agenda; perfil do profissional (dados, horários de atendimento, horários fechados e repasse); psicólogo marca os próprios horários e fecha horários pela Minha agenda; horário de atendimento destacado na grade.</td></tr>
<tr><td>15/12 18:00</td><td>Clínica: ficha do paciente com Identificação e endereço, Contato, responsável financeiro só quando precisa e o resto recolhido; salvar fecha a janela; envio do formulário abre direto a janela do paciente (com as diferenças e "Usar os dados enviados"); ações de WhatsApp, e-mail e marcar sessão em cartões; menos verde na Clínica (seleção e ícones em cinza, confirmada em cinza).</td></tr>
<tr><td>15/12 17:10</td><td>Clínica: agenda com visualizações na própria tela, ícones, confirmação da sessão pelo WhatsApp e formulário de marcar sessão visual (horários livres, botões de serviço, duração, atendimento e sala).</td></tr>
<tr><td>15/12 12:30</td><td>Clínica: valores por serviço com um só ativo por serviço, histórico, desativar e reativar; sem exclusão.</td></tr>
<tr><td>14/12 17:30</td><td>Clínica: validador de CPF no cadastro do paciente (ficha, formulário público e banco); CPFs antigos sem o zero da frente corrigidos.</td></tr>
<tr><td>14/12 17:20</td><td>Clínica: formulário público de cadastro do paciente (<code>clinica/cadastro/</code>), com fila automática para o Omie Wainer; painel de conferência em Pacientes; campos da nota fiscal em nome de outra pessoa.</td></tr>
<tr><td>14/12 15:30</td><td>Clínica no portal: agenda (dia/semana, lote, sem registro), minha agenda do psicólogo, pacientes, cobranças e recebimentos, faturamento mensal, repasse e cadastros; dados importados do AppSheet da Clínica.</td></tr>
<tr><td>14/12 14:30</td><td>Celular: <code>movel.css</code> em todas as páginas; tabelas com 4 colunas ou mais viram cartões (o portal.js põe o nome da coluna em cada célula); filtros e cabeçalhos quebram linha; gráficos largos rolam na horizontal; fichas abrem de baixo, em tela cheia.</td></tr>
<tr><td>14/12 13:40</td><td>Manual de cores: paleta reduzida a 24 cores com função (neutros, marca, status, dados); fim do ciclo de cores nos cartões e barras; séries fixas nos gráficos.</td></tr>
<tr><td>14/12 11:20</td><td>Integrações: aba Projetos, com a carteira do Wainer Conecta.</td></tr>
<tr><td>14/12 11:35</td><td>Projetos editável com base própria no Supabase (<code>proj_*</code>, permissão <code>integracoes.projetos_editar</code>); app antigo e fluxo de cópia desligados; revisão marcou 27 tarefas já executadas; projeto "Atualização do site da Wainer" criado.</td></tr>
<tr><td>14/12 11:40</td><td>Projetos: números filtráveis por pessoa.</td></tr>
<tr><td>14/12 13:12</td><td>Educacional: seção Calendário educacional (por dia e mês), permissão <code>educacional.calendario</code>.</td></tr>
<tr><td>14/12 13:22</td><td>Área Diretoria com atalhos para Vendas do mês e Painel Acadêmico; grupo Diretoria; <code>portal_permissoes()</code> e <code>ALIAS</code> no portal.js.</td></tr>
<tr><td>14/12 14:20</td><td>Segurança: fechado o acesso público à view <code>vw_alunos_endereco_omie</code> e às funções <code>fp_*</code> e <code>rls_auto_enable</code>.</td></tr>
<tr><td>14/12 14:40</td><td>Desempenho: as 128 políticas RLS passaram a conferir a permissão uma vez por consulta (<code>(select portal_tem(...))</code>).</td></tr>
<tr><td>14/12 14:51</td><td>Favicon com o W da Wainer em todas as páginas.</td></tr>
<tr><td>14/12 14:54</td><td>Calendário educacional: foto do suporte nos cartões (<code>portal_fotos_equipe</code>).</td></tr>
<tr><td>11/12 13:59</td><td>Refresh visual: paleta verde, Mona Sans e Noto Serif.</td></tr>
<tr><td>11/12 14:11</td><td>Painel de Marketing e Mapa de integrações; fluxo PORTAL · Painel de Marketing → Supabase.</td></tr>
<tr><td>11/12 14:14–14:16</td><td>Marketing abre direto o painel; sem tela de entrada.</td></tr>
<tr><td>11/12 14:47</td><td>Início pessoal com menu lateral, foto, atalhos e visualizações; setor, cargo e foto no cadastro.</td></tr>
<tr><td>11/12 15:14</td><td>Integrações: aba Mapeamento ligada à planilha INTEGRAÇÕES; fluxo PORTAL · Mapeamento de integrações.</td></tr>
<tr><td>11/12</td><td>Documentação técnica em Configurações gerais.</td></tr>
<tr><td>11/12</td><td>Distribuição de leads saiu do Painel de Marketing e foi para o Comercial (mesmo código, <code>?modulo=comercial</code>).</td></tr>
<tr><td>11/12</td><td>Bases de dados: todas as tabelas do Supabase no portal, organizadas como o CORA; views protegidas com security_invoker; mapeamento de integrações publicado.</td></tr>
<tr><td>11/12 17:00</td><td>Menu lateral fixo em todas as páginas (shell.css + Portal.shell): dentro de um setor mostra só as páginas dele, com "Todos os setores" para voltar; as abas de cada página viram subitens do menu.</td></tr>
<tr><td>11/12 17:20</td><td>CORA no portal (cora/, permissão educacional.cora, só leitura): painel de turmas, turmas, cursos, catálogo, cronogramas, agenda do time, professores, pedagógico, acompanhamento e kanban da produção. Dados da tabela cora_abas (fluxo PORTAL · CORA acadêmico, a cada 10 min) + turmas/cursos/cronogramas + RPCs cora_turmas_resumo e cora_professores.</td></tr>
<tr><td>11/12 18:00</td><td>Removidas as Bases de dados (dados/). CORA no portal ganhou Gestão de alunos, Acompanhamento e certificação, Secretaria acadêmica e Ajuda, como painéis.</td></tr>
<tr><td>11/12 18:50</td><td>Início: visualizações "Entrada de leads" (RPC portal_entrada_leads: dist_entradas + dist_meta_leads, permissão comercial.leads ou marketing.painel) e "Novas matrículas" (RPC portal_novas_matriculas, educacional.alunos ou educacional.academico). Atualizam a cada 2 minutos. O painel do Comercial aceita #distribuicao/decisoes para abrir direto no Registro de entradas.</td></tr>
<tr><td>11/12 19:10</td><td>CORA no portal: códigos de curso e turma trocados pelos nomes do CORA (NomeCurso e NomeExibicao) em tabelas, filtros e fichas; fichas sem IDs técnicos (função camposCora).</td></tr>
<tr><td>14/12 09:40</td><td>Comercial: cada aba da Distribuição de leads (Acompanhamento, Registro de entradas, Consultoras e folgas, Quem atende o quê, Regras, Prazo de posse, Campanhas exclusivas, Como funciona) virou uma página do menu lateral, com endereço próprio (#distribuicao/&lt;aba&gt;).</td></tr>
<tr><td>14/12 11:00</td><td>Comercial: página Vendas do mês (resumo/Quadro virtual, performance das consultoras, evolução, vendas e conferência, metas, automações). Estilos dos painéis em paineis.css (compartilhado com o CORA).</td></tr>
<tr><td>14/12 10:40</td><td>Vendas do mês: cadastro de metas personalizadas, consultores e produtos; copiar metas do mês anterior; metas do portal substituem as do Quadro virtual.</td></tr>
<tr><td>14/12 12:50</td><td>Vendas: Painel de vendas (vendas/painel.js), no formato do dashboard de vendas do comercial: filtros de período, responsável, categoria e conferência; valor vendido, ticket por canal, evolução, canais, comparativo mensal, vendedoras, equipe, cursos, detalhe e CSV. Fluxo de vendas: a rodada manual procura planilhas desde março/2023.</td></tr>
</table>`}
  ]
};
