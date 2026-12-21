<?php
namespace local_wainercohort\external;

/**
 * Funções comuns: plugin de sincronização de coorte e busca da instância.
 *
 * @package    local_wainercohort
 * @copyright  2026 Wainer Psicologia
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class helper {

    /**
     * Plugin de inscrição por coorte, conferindo se está ativo no site.
     *
     * @return \enrol_cohort_plugin
     */
    public static function plugin(): \enrol_cohort_plugin {
        if (!enrol_is_enabled('cohort')) {
            throw new \moodle_exception('cohortsyncdisabled', 'local_wainercohort');
        }
        return enrol_get_plugin('cohort');
    }

    /**
     * Busca uma instância de sincronização de coorte.
     *
     * @param int $instanceid
     * @return \stdClass
     */
    public static function instance(int $instanceid): \stdClass {
        global $DB;
        $instance = $DB->get_record('enrol', ['id' => $instanceid, 'enrol' => 'cohort']);
        if (!$instance) {
            throw new \moodle_exception('instancenotfound', 'local_wainercohort', '', $instanceid);
        }
        return $instance;
    }
}
