# local_wainercohort — integração da sincronização de coorte (Wainer Psicologia)

Plugin local do Moodle que acrescenta funções de integração (web service) para **colocar e tirar coortes dos cursos**
(método de inscrição "Sincronização de coorte"). O Moodle padrão não tem essas funções. Usado pelo CORA Wainer
(Educacional › Moodle) através do n8n.

Compatível com Moodle 4.5 a 5.3 (o Moodle da Wainer está no 5.3.2+ desde 22/12/2026). Não guarda dados e não muda nada no Moodle por conta própria:
só age quando uma das funções é chamada com um token que tenha permissão.

## Instalação
1. Administração do site › Plugins › Instalar plugins › envie o arquivo `local_wainercohort.zip` (tipo: Plugin local).
   Ou copie a pasta `wainercohort` para `public/local/` (Moodle 5.1 em diante; no 4.5/5.0 é `local/`) e abra Administração do site › Notificações.
2. Confirme a atualização do banco quando o Moodle pedir.
3. Administração do site › Servidor › Serviços web › Serviços externos › no serviço do token do n8n, clique em **Funções** e inclua:
   `local_wainercohort_add_instance`, `local_wainercohort_delete_instance`, `local_wainercohort_set_status`, `local_wainercohort_get_instances`,
   `local_wainercohort_set_user_timeend` e `local_wainercohort_get_user_enrolments` (versão 1.1.0) `local_wainercohort_get_completions` (versão 1.2.0), `local_wainercohort_get_usage` e `local_wainercohort_get_activity` (versão 1.3.0).
4. O método "Sincronização de coorte" precisa estar ativo em Administração do site › Plugins › Inscrições › Gerenciar plugins de inscrição.

## Funções
| Função | Parâmetros | O que faz |
|---|---|---|
| `local_wainercohort_add_instance` | `courseid`, `cohortid`, `roleid` (0 = padrão, normalmente Estudante), `groupid` (0 = nenhum, -1 = criar grupo com o nome da coorte, ou id de um grupo do curso), `name` (opcional) | Coloca a coorte no curso e inscreve os membros. Se a coorte já estiver no curso, devolve a existente (`created: false`). |
| `local_wainercohort_delete_instance` | `instanceid` | Tira a coorte do curso. Quem estava inscrito só por ela perde a inscrição. |
| `local_wainercohort_set_status` | `instanceid`, `enabled` (1/0) | Ativa ou desativa a sincronização (desativada: alunos ficam inscritos, mas sem acesso). |
| `local_wainercohort_set_user_timeend` | `userid`, `courseids[]`, `timeend` (Unix; 0 = sem fim), `addmanual` (0/1) | Muda o fim do acesso do aluno em todas as inscrições dele nos cursos e reativa a inscrição (estender prazo pelo CORA Wainer). Sem inscrição e `addmanual=1`: inscreve pelo método manual. Avisa `fora_da_coorte` quando a inscrição é por coorte e o aluno saiu dela. |
| `local_wainercohort_get_completions` | `courseids[]`, `userids[]` (vazio = todos), `since` (Unix), `limitfrom`, `limitnum` | Lista numa só consulta as atividades concluídas dos alunos nos cursos (régua de engajamento do CORA Wainer). Precisa de `report/progress:view`. |
| `local_wainercohort_get_usage` | `courseids[]` (até 50) | Por aluno e curso: quando foi inscrito, início e fim do acesso, primeiro acesso ao curso (registro de atividades, evento course_viewed), último acesso, atividades concluídas (primeira e última) e conclusão do curso; e quantas atividades com conclusão cada curso tem. Precisa de `report/progress:view`. |
| `local_wainercohort_get_activity` | `since` (Unix, até 400 dias) | Pessoas diferentes e ações por dia e por hora (horário de Brasília), tirando administradores e o usuário da integração. Precisa de `report/log:view` no sistema. |
| `local_wainercohort_get_user_enrolments` | `userid`, `courseids[]` (opcional) | Lista as inscrições do usuário: curso, método, coorte, ativa/suspensa, início e fim do acesso. |
| `local_wainercohort_get_instances` | `courseid` (0 = todos os cursos) | Lista as sincronizações de coorte com coorte, papel, grupo, situação e quantas pessoas cada uma inscreveu. |

Permissões exigidas do usuário do token: `moodle/course:enrolconfig` e `enrol/cohort:config` (colocar/tirar/ativar)
e `moodle/course:enrolreview` (listar). O usuário administrador já tem todas.

Exemplo: `server.php?wstoken=TOKEN&moodlewsrestformat=json&wsfunction=local_wainercohort_add_instance&courseid=12&cohortid=34`

## Testado
21/12/2026 (Moodle 4.5) e 22/12/2026 (Moodle 5.3.2+, mesma versão da Wainer), via REST: colocar, não duplicar, listar (um curso e todos), desativar e reativar
(alunos ficam sem acesso e voltam), criar grupo com o nome da coorte, tirar a coorte (inscrições saem) e erros de id inválido.

O .zip passa na validação do instalador de plugins do Moodle 5.3 (pasta `wainercohort`, componente `local_wainercohort`).
