<?php
namespace local_wainercohort\external;

use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_multiple_structure;
use core_external\external_single_structure;
use core_external\external_value;

/**
 * Lista as inscrições de um usuário (todas as formas), com situação, início e fim do acesso.
 *
 * @package    local_wainercohort
 * @copyright  2026 Wainer Psicologia
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class get_user_enrolments extends external_api {

    /**
     * Parâmetros.
     *
     * @return external_function_parameters
     */
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'userid'    => new external_value(PARAM_INT, 'ID do usuário no Moodle'),
            'courseids' => new external_multiple_structure(new external_value(PARAM_INT, 'ID do curso'), 'Cursos (vazio = todos)', VALUE_DEFAULT, []),
        ]);
    }

    /**
     * Lê as inscrições.
     *
     * @param int $userid
     * @param array $courseids
     * @return array
     */
    public static function execute(int $userid, array $courseids = []): array {
        global $DB;
        $params = self::validate_parameters(self::execute_parameters(), ['userid' => $userid, 'courseids' => $courseids]);
        self::validate_context(\context_system::instance());
        require_capability('moodle/course:enrolreview', \context_system::instance());
        $sql = 'SELECT ue.id, ue.status, ue.timestart, ue.timeend, e.id AS instanceid, e.enrol, e.name, e.status AS instancestatus,
                       e.customint1, e.courseid, c.fullname
                  FROM {user_enrolments} ue JOIN {enrol} e ON e.id = ue.enrolid JOIN {course} c ON c.id = e.courseid
                 WHERE ue.userid = ?';
        $args = [$params['userid']];
        if ($params['courseids']) {
            [$in, $inargs] = $DB->get_in_or_equal($params['courseids']);
            $sql .= ' AND e.courseid ' . $in; $args = array_merge($args, $inargs);
        }
        $out = [];
        foreach ($DB->get_records_sql($sql . ' ORDER BY c.fullname', $args) as $r) {
            $out[] = ['courseid' => (int)$r->courseid, 'coursename' => $r->fullname, 'enrol' => $r->enrol, 'instanceid' => (int)$r->instanceid,
                'instancename' => (string)$r->name, 'instanceenabled' => (int)$r->instancestatus === ENROL_INSTANCE_ENABLED,
                'cohortid' => $r->enrol === 'cohort' ? (int)$r->customint1 : 0, 'active' => (int)$r->status === ENROL_USER_ACTIVE,
                'timestart' => (int)$r->timestart, 'timeend' => (int)$r->timeend];
        }
        return $out;
    }

    /**
     * Retorno.
     *
     * @return external_multiple_structure
     */
    public static function execute_returns(): external_multiple_structure {
        return new external_multiple_structure(new external_single_structure([
            'courseid'        => new external_value(PARAM_INT, 'ID do curso'),
            'coursename'      => new external_value(PARAM_RAW, 'Nome do curso'),
            'enrol'           => new external_value(PARAM_ALPHANUMEXT, 'Método (cohort, manual, self...)'),
            'instanceid'      => new external_value(PARAM_INT, 'ID do método no curso'),
            'instancename'    => new external_value(PARAM_RAW, 'Nome do método'),
            'instanceenabled' => new external_value(PARAM_BOOL, 'Método ativo no curso'),
            'cohortid'        => new external_value(PARAM_INT, 'Coorte (só na sincronização de coorte)'),
            'active'          => new external_value(PARAM_BOOL, 'Inscrição ativa (não suspensa)'),
            'timestart'       => new external_value(PARAM_INT, 'Início do acesso (Unix, 0 = sem data)'),
            'timeend'         => new external_value(PARAM_INT, 'Fim do acesso (Unix, 0 = sem data)'),
        ]));
    }
}
