<?php
namespace local_wainercohort\external;

use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_multiple_structure;
use core_external\external_single_structure;
use core_external\external_value;

/**
 * Muda o fim do acesso (timeend) de um aluno nos cursos indicados, em todas as inscrições dele no curso
 * (sincronização de coorte, manual, autoinscrição...), e reativa a inscrição. Usado pelo CORA Wainer para estender prazos.
 *
 * @package    local_wainercohort
 * @copyright  2026 Wainer Psicologia
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class set_user_timeend extends external_api {

    /**
     * Parâmetros.
     *
     * @return external_function_parameters
     */
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'userid'    => new external_value(PARAM_INT, 'ID do usuário no Moodle'),
            'courseids' => new external_multiple_structure(new external_value(PARAM_INT, 'ID do curso'), 'Cursos'),
            'timeend'   => new external_value(PARAM_INT, 'Novo fim do acesso (Unix); 0 = sem data de fim'),
            'addmanual' => new external_value(PARAM_BOOL, 'Se o aluno não estiver no curso, inscrever pelo método manual', VALUE_DEFAULT, false),
        ]);
    }

    /**
     * Atualiza as inscrições.
     *
     * @param int $userid
     * @param array $courseids
     * @param int $timeend
     * @param bool $addmanual
     * @return array
     */
    public static function execute(int $userid, array $courseids, int $timeend, bool $addmanual = false): array {
        global $DB, $CFG;
        require_once($CFG->libdir . '/enrollib.php');
        $params = self::validate_parameters(self::execute_parameters(),
            ['userid' => $userid, 'courseids' => $courseids, 'timeend' => $timeend, 'addmanual' => $addmanual]);
        \core_user::get_user($params['userid'], 'id', MUST_EXIST);

        $saida = [];
        foreach (array_unique($params['courseids']) as $courseid) {
            $context = \context_course::instance($courseid);
            self::validate_context($context);
            require_capability('moodle/course:enrolconfig', $context);

            $ues = $DB->get_records_sql('SELECT ue.id, ue.enrolid FROM {user_enrolments} ue JOIN {enrol} e ON e.id = ue.enrolid
                                          WHERE e.courseid = ? AND ue.userid = ?', [$courseid, $params['userid']]);
            $n = 0; $acao = 'sem_inscricao'; $avisos = [];
            foreach ($ues as $ue) {
                $instance = $DB->get_record('enrol', ['id' => $ue->enrolid], '*', MUST_EXIST);
                $plugin = enrol_get_plugin($instance->enrol);
                if (!$plugin) {
                    continue;
                }
                $plugin->update_user_enrol($instance, $params['userid'], ENROL_USER_ACTIVE, null, $params['timeend']);
                $n++; $acao = 'atualizado';
                // Sincronização de coorte: se o aluno não está mais na coorte, o Moodle volta a suspender a inscrição.
                if ($instance->enrol === 'cohort' && !$DB->record_exists('cohort_members',
                        ['cohortid' => $instance->customint1, 'userid' => $params['userid']])) {
                    $avisos[] = 'fora_da_coorte:' . $instance->customint1;
                }
            }
            if (!$n && $params['addmanual']) {
                $manual = enrol_get_plugin('manual');
                $inst = $manual ? $DB->get_record('enrol', ['courseid' => $courseid, 'enrol' => 'manual'], '*', IGNORE_MULTIPLE) : null;
                if ($inst) {
                    require_capability('enrol/manual:enrol', $context);
                    $roleid = $inst->roleid ?: $manual->get_config('roleid');
                    $manual->enrol_user($inst, $params['userid'], $roleid, time(), $params['timeend'], ENROL_USER_ACTIVE);
                    $n = 1; $acao = 'inscrito_manual';
                } else {
                    $acao = 'sem_metodo_manual';
                }
            }
            $saida[] = ['courseid' => (int)$courseid, 'acao' => $acao, 'inscricoes' => $n, 'avisos' => implode(',', $avisos)];
        }
        return ['userid' => $params['userid'], 'timeend' => $params['timeend'], 'cursos' => $saida];
    }

    /**
     * Retorno.
     *
     * @return external_single_structure
     */
    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'userid'  => new external_value(PARAM_INT, 'ID do usuário'),
            'timeend' => new external_value(PARAM_INT, 'Fim do acesso gravado'),
            'cursos'  => new external_multiple_structure(new external_single_structure([
                'courseid'   => new external_value(PARAM_INT, 'ID do curso'),
                'acao'       => new external_value(PARAM_ALPHAEXT, 'atualizado, inscrito_manual, sem_inscricao ou sem_metodo_manual'),
                'inscricoes' => new external_value(PARAM_INT, 'Quantas inscrições do aluno foram atualizadas no curso'),
                'avisos'     => new external_value(PARAM_RAW, 'Avisos separados por vírgula (ex.: fora_da_coorte:12)'),
            ])),
        ]);
    }
}
