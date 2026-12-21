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
];
