<?php
namespace local_wainercohort\external;

use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_single_structure;
use core_external\external_value;

/**
 * Ativa ou desativa a sincronização de uma coorte num curso.
 *
 * @package    local_wainercohort
 * @copyright  2026 Wainer Psicologia
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class set_status extends external_api {

    /**
     * Parâmetros.
     *
     * @return external_function_parameters
     */
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'instanceid' => new external_value(PARAM_INT, 'ID da sincronização de coorte'),
            'enabled'    => new external_value(PARAM_BOOL, 'Verdadeiro = ativa, falso = desativada'),
        ]);
    }

    /**
     * Muda a situação (o enrol_cohort sincroniza o curso em seguida).
     *
     * @param int $instanceid
     * @param bool $enabled
     * @return array
     */
    public static function execute(int $instanceid, bool $enabled): array {
        $params = self::validate_parameters(self::execute_parameters(), ['instanceid' => $instanceid, 'enabled' => $enabled]);
        $instance = helper::instance($params['instanceid']);
        $context = \context_course::instance($instance->courseid);
        self::validate_context($context);
        require_capability('enrol/cohort:config', $context);

        $status = $params['enabled'] ? ENROL_INSTANCE_ENABLED : ENROL_INSTANCE_DISABLED;
        helper::plugin()->update_status($instance, $status); // Já sincroniza o curso.

        return ['instanceid' => (int)$instance->id, 'status' => $status];
    }

    /**
     * Retorno.
     *
     * @return external_single_structure
     */
    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'instanceid' => new external_value(PARAM_INT, 'ID da sincronização de coorte'),
            'status'     => new external_value(PARAM_INT, '0 = ativa, 1 = desativada'),
        ]);
    }
}
