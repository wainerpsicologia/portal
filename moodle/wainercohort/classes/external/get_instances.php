<?php
namespace local_wainercohort\external;

use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_multiple_structure;
use core_external\external_single_structure;
use core_external\external_value;

/**
 * Lista as sincronizações de coorte.
 *
 * @package    local_wainercohort
 * @copyright  2026 Wainer Psicologia
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class get_instances extends external_api {

    /**
     * Parâmetros.
     *
     * @return external_function_parameters
     */
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'courseid' => new external_value(PARAM_INT, 'ID do curso; 0 = todos os cursos', VALUE_DEFAULT, 0),
        ]);
    }

    /**
     * Lista com a coorte, o papel, a situação e quantas pessoas cada método inscreveu.
     *
     * @param int $courseid
     * @return array
     */
    public static function execute(int $courseid = 0): array {
        global $DB;
        $params = self::validate_parameters(self::execute_parameters(), ['courseid' => $courseid]);

        $where = "e.enrol = :enrol";
        $sqlparams = ['enrol' => 'cohort'];
        if ($params['courseid']) {
            $context = \context_course::instance($params['courseid']);
            $where .= " AND e.courseid = :courseid";
            $sqlparams['courseid'] = $params['courseid'];
        } else {
            $context = \context_system::instance();
        }
        self::validate_context($context);
        require_capability('moodle/course:enrolreview', $context);

        $sql = "SELECT e.id, e.courseid, e.customint1 AS cohortid, e.roleid, e.status, e.name, e.customint2 AS groupid,
                       c.name AS cohortname, c.idnumber AS cohortidnumber,
                       (SELECT COUNT(1) FROM {user_enrolments} ue WHERE ue.enrolid = e.id) AS users
                  FROM {enrol} e
             LEFT JOIN {cohort} c ON c.id = e.customint1
                 WHERE $where
              ORDER BY e.courseid, e.id";
        $out = [];
        foreach ($DB->get_records_sql($sql, $sqlparams) as $r) {
            $out[] = [
                'instanceid'     => (int)$r->id,
                'courseid'       => (int)$r->courseid,
                'cohortid'       => (int)$r->cohortid,
                'cohortname'     => (string)($r->cohortname ?? ''),
                'cohortidnumber' => (string)($r->cohortidnumber ?? ''),
                'roleid'         => (int)$r->roleid,
                'groupid'        => (int)$r->groupid,
                'status'         => (int)$r->status,
                'name'           => (string)($r->name ?? ''),
                'users'          => (int)$r->users,
            ];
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
            'instanceid'     => new external_value(PARAM_INT, 'ID da sincronização de coorte'),
            'courseid'       => new external_value(PARAM_INT, 'ID do curso'),
            'cohortid'       => new external_value(PARAM_INT, 'ID da coorte'),
            'cohortname'     => new external_value(PARAM_TEXT, 'Nome da coorte'),
            'cohortidnumber' => new external_value(PARAM_RAW, 'Código da coorte'),
            'roleid'         => new external_value(PARAM_INT, 'ID do papel'),
            'groupid'        => new external_value(PARAM_INT, 'Grupo (0 = nenhum)'),
            'status'         => new external_value(PARAM_INT, '0 = ativa, 1 = desativada'),
            'name'           => new external_value(PARAM_TEXT, 'Nome do método'),
            'users'          => new external_value(PARAM_INT, 'Pessoas inscritas por este método'),
        ]));
    }
}
