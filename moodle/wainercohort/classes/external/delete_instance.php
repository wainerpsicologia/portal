<?php
namespace local_wainercohort\external;

use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_single_structure;
use core_external\external_value;

/**
 * Tira uma coorte de um curso.
 *
 * @package    local_wainercohort
 * @copyright  2026 Wainer Psicologia
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class delete_instance extends external_api {

    /**
     * Parâmetros.
     *
     * @return external_function_parameters
     */
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'instanceid' => new external_value(PARAM_INT, 'ID da sincronização de coorte'),
        ]);
    }

    /**
     * Apaga o método. Os alunos inscritos só por ele perdem a inscrição no curso.
     *
     * @param int $instanceid
     * @return array
     */
    public static function execute(int $instanceid): array {
        $params = self::validate_parameters(self::execute_parameters(), ['instanceid' => $instanceid]);
        $instance = helper::instance($params['instanceid']);
        $context = \context_course::instance($instance->courseid);
        self::validate_context($context);
        require_capability('enrol/cohort:config', $context);

        $plugin = enrol_get_plugin('cohort');
        if (!$plugin->can_delete_instance($instance)) {
            throw new \required_capability_exception($context, 'enrol/cohort:config', 'nopermissions', '');
        }
        $plugin->delete_instance($instance);

        return ['deleted' => true, 'courseid' => (int)$instance->courseid, 'cohortid' => (int)$instance->customint1];
    }

    /**
     * Retorno.
     *
     * @return external_single_structure
     */
    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'deleted'  => new external_value(PARAM_BOOL, 'Apagado'),
            'courseid' => new external_value(PARAM_INT, 'ID do curso'),
            'cohortid' => new external_value(PARAM_INT, 'ID da coorte'),
        ]);
    }
}
