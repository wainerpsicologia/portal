<?php
/**
 * Funções de integração do local_wainercohort.
 *
 * @package    local_wainercohort
 * @copyright  2026 Wainer Psicologia
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

$functions = [
    'local_wainercohort_add_instance' => [
        'classname'    => 'local_wainercohort\external\add_instance',
        'methodname'   => 'execute',
        'description'  => 'Coloca uma coorte num curso (método "Sincronização de coorte") e inscreve os membros.',
        'type'         => 'write',
        'capabilities' => 'moodle/course:enrolconfig, enrol/cohort:config',
    ],
    'local_wainercohort_delete_instance' => [
        'classname'    => 'local_wainercohort\external\delete_instance',
        'methodname'   => 'execute',
        'description'  => 'Tira uma coorte de um curso (apaga o método e as inscrições que ele criou).',
        'type'         => 'write',
        'capabilities' => 'enrol/cohort:config',
    ],
    'local_wainercohort_set_status' => [
        'classname'    => 'local_wainercohort\external\set_status',
        'methodname'   => 'execute',
        'description'  => 'Ativa ou desativa a sincronização de uma coorte num curso.',
        'type'         => 'write',
        'capabilities' => 'enrol/cohort:config',
    ],
    'local_wainercohort_get_instances' => [
        'classname'    => 'local_wainercohort\external\get_instances',
        'methodname'   => 'execute',
        'description'  => 'Lista as sincronizações de coorte de um curso ou de todos os cursos.',
        'type'         => 'read',
        'capabilities' => 'moodle/course:enrolreview',
    ],
    'local_wainercohort_set_user_timeend' => [
        'classname'    => 'local_wainercohort\external\set_user_timeend',
        'methodname'   => 'execute',
        'description'  => 'Muda o fim do acesso de um aluno nos cursos indicados (todas as inscrições dele no curso) e reativa a inscrição.',
        'type'         => 'write',
        'capabilities' => 'moodle/course:enrolconfig, enrol/manual:enrol',
    ],
    'local_wainercohort_get_user_enrolments' => [
        'classname'    => 'local_wainercohort\external\get_user_enrolments',
        'methodname'   => 'execute',
        'description'  => 'Lista as inscrições de um usuário com situação, início e fim do acesso.',
        'type'         => 'read',
        'capabilities' => 'moodle/course:enrolreview',
    ],
    'local_wainercohort_get_completions' => [
        'classname'    => 'local_wainercohort\external\get_completions',
        'methodname'   => 'execute',
        'description'  => 'Lista as atividades concluídas pelos alunos de vários cursos numa só consulta.',
        'type'         => 'read',
        'capabilities' => 'report/progress:view',
    ],
    'local_wainercohort_get_usage' => [
        'classname'    => 'local_wainercohort\\external\\get_usage',
        'methodname'   => 'execute',
        'description'  => 'Uso dos alunos por curso: inscrição, primeiro e último acesso, atividades concluídas e conclusão do curso.',
        'type'         => 'read',
        'capabilities' => 'report/progress:view',
    ],
    'local_wainercohort_get_activity' => [
        'classname'    => 'local_wainercohort\\external\\get_activity',
        'methodname'   => 'execute',
        'description'  => 'Movimento na plataforma por dia e por hora (horário de Brasília).',
        'type'         => 'read',
        'capabilities' => 'report/log:view',
    ],
];
