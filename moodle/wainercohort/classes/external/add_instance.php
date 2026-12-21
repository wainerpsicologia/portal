<?php
namespace local_wainercohort\external;

use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_single_structure;
use core_external\external_value;

/**
 * Coloca uma coorte num curso (sincronização de coorte).
 *
 * @package    local_wainercohort
 * @copyright  2026 Wainer Psicologia
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class add_instance extends external_api {

    /**
     * Parâmetros.
     *
     * @return external_function_parameters
     */
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'courseid' => new external_value(PARAM_INT, 'ID do curso'),
            'cohortid' => new external_value(PARAM_INT, 'ID da coorte'),
            'roleid'   => new external_value(PARAM_INT, 'ID do papel; 0 = papel padrão da sincronização de coorte (normalmente Estudante)',
                VALUE_DEFAULT, 0),
            'groupid'  => new external_value(PARAM_INT, 'Grupo: 0 = nenhum, -1 = criar um grupo com o nome da coorte, ou o ID de um grupo do curso',
                VALUE_DEFAULT, 0),
            'name'     => new external_value(PARAM_TEXT, 'Nome do método (opcional)', VALUE_DEFAULT, ''),
        ]);
    }

    /**
     * Cria a sincronização (ou devolve a que já existe para a mesma coorte) e inscreve os membros.
     *
     * @param int $courseid
     * @param int $cohortid
     * @param int $roleid
     * @param int $groupid
     * @param string $name
     * @return array
     */
    public static function execute(int $courseid, int $cohortid, int $roleid = 0, int $groupid = 0, string $name = ''): array {
        global $CFG, $DB;
        require_once($CFG->dirroot . '/cohort/lib.php');

        $params = self::validate_parameters(self::execute_parameters(),
            ['courseid' => $courseid, 'cohortid' => $cohortid, 'roleid' => $roleid, 'groupid' => $groupid, 'name' => $name]);

        $course = get_course($params['courseid']);
        $context = \context_course::instance($course->id);
        self::validate_context($context);
        require_capability('moodle/course:enrolconfig', $context);
        require_capability('enrol/cohort:config', $context);

        $plugin = helper::plugin();
        $cohort = $DB->get_record('cohort', ['id' => $params['cohortid']], '*', MUST_EXIST);
        if (!cohort_can_view_cohort($cohort, $context)) {
            throw new \moodle_exception('cohortnotavailable', 'local_wainercohort', '', $cohort->name);
        }

        $existing = $DB->get_record('enrol', ['enrol' => 'cohort', 'courseid' => $course->id, 'customint1' => $cohort->id]);
        if ($existing) {
            return ['instanceid' => (int)$existing->id, 'created' => false, 'status' => (int)$existing->status];
        }

        $roleid = $params['roleid'];
        if (!$roleid) {
            $roleid = (int)$plugin->get_config('roleid');
        }
        if (!$roleid) {
            $roleid = (int)$DB->get_field('role', 'id', ['shortname' => 'student']);
        }
        if (!$roleid || !$DB->record_exists('role', ['id' => $roleid])) {
            throw new \moodle_exception('invalidrole', 'local_wainercohort');
        }

        $groupid = $params['groupid'];
        if ($groupid > 0 && !$DB->record_exists('groups', ['id' => $groupid, 'courseid' => $course->id])) {
            throw new \moodle_exception('invalidgroup', 'local_wainercohort');
        }
        if ($groupid < -1) {
            $groupid = 0;
        }

        $instanceid = $plugin->add_instance($course, [
            'name'       => $params['name'],
            'status'     => ENROL_INSTANCE_ENABLED,
            'customint1' => $cohort->id,
            'roleid'     => $roleid,
            'customint2' => $groupid,
        ]);
        if (!$instanceid) {
            throw new \moodle_exception('cannotadd', 'local_wainercohort');
        }
        // O add_instance do enrol_cohort já sincroniza o curso (inscreve os membros).

        return ['instanceid' => (int)$instanceid, 'created' => true, 'status' => ENROL_INSTANCE_ENABLED];
    }

    /**
     * Retorno.
     *
     * @return external_single_structure
     */
    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'instanceid' => new external_value(PARAM_INT, 'ID da sincronização de coorte no curso'),
            'created'    => new external_value(PARAM_BOOL, 'Falso quando a coorte já estava no curso'),
            'status'     => new external_value(PARAM_INT, '0 = ativa, 1 = desativada'),
        ]);
    }
}
