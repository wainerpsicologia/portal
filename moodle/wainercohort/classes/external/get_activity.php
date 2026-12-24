<?php
namespace local_wainercohort\external;

use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_multiple_structure;
use core_external\external_single_structure;
use core_external\external_value;

/**
 * Movimento na plataforma por dia e por hora (horário de Brasília), a partir do registro de atividades.
 * Conta pessoas diferentes e ações; deixa de fora administradores e o usuário da integração.
 * Usada pelos indicadores de uso do CORA Wainer.
 *
 * @package    local_wainercohort
 * @copyright  2026 Wainer Psicologia
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class get_activity extends external_api {

    /** Horário de Brasília (UTC-3, sem horário de verão). */
    const FUSO = -10800;

    /**
     * Parâmetros.
     *
     * @return external_function_parameters
     */
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'since' => new external_value(PARAM_INT, 'A partir deste momento (Unix); no máximo 400 dias atrás'),
        ]);
    }

    /**
     * Lê o movimento.
     *
     * @param int $since
     * @return array
     */
    public static function execute(int $since): array {
        global $DB, $USER;
        $params = self::validate_parameters(self::execute_parameters(), ['since' => $since]);
        $context = \context_system::instance();
        self::validate_context($context);
        require_capability('report/log:view', $context);

        $since = max($params['since'], time() - 400 * 86400);
        $fora = array_merge([(int)$USER->id, 0, 1], array_map('intval', array_keys(get_admins())));
        [$notin, $args] = $DB->get_in_or_equal(array_values(array_unique($fora)), SQL_PARAMS_QM, 'p', false);
        $where = "l.timecreated >= ? AND l.anonymous = 0 AND l.userid $notin";
        $args = array_merge([$since], $args);
        $f = self::FUSO;

        $dias = [];
        $rs = $DB->get_recordset_sql("SELECT FLOOR((l.timecreated + $f) / 86400) AS d, COUNT(DISTINCT l.userid) AS u, COUNT(1) AS n
                                        FROM {logstore_standard_log} l WHERE $where
                                    GROUP BY FLOOR((l.timecreated + $f) / 86400)", $args);
        foreach ($rs as $r) {
            $dias[] = ['day' => gmdate('Y-m-d', (int)$r->d * 86400), 'users' => (int)$r->u, 'events' => (int)$r->n];
        }
        $rs->close();

        $horas = [];
        $rs = $DB->get_recordset_sql("SELECT FLOOR((l.timecreated + $f) / 3600) AS h, COUNT(DISTINCT l.userid) AS u, COUNT(1) AS n
                                        FROM {logstore_standard_log} l WHERE $where
                                    GROUP BY FLOOR((l.timecreated + $f) / 3600)", $args);
        foreach ($rs as $r) {
            $t = (int)$r->h * 3600;
            $horas[] = ['day' => gmdate('Y-m-d', $t), 'hour' => (int)gmdate('G', $t), 'users' => (int)$r->u, 'events' => (int)$r->n];
        }
        $rs->close();
        return ['days' => $dias, 'hours' => $horas];
    }

    /**
     * Retorno.
     *
     * @return external_single_structure
     */
    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'days' => new external_multiple_structure(new external_single_structure([
                'day'    => new external_value(PARAM_RAW, 'Dia (AAAA-MM-DD, horário de Brasília)'),
                'users'  => new external_value(PARAM_INT, 'Pessoas diferentes'),
                'events' => new external_value(PARAM_INT, 'Ações registradas'),
            ])),
            'hours' => new external_multiple_structure(new external_single_structure([
                'day'    => new external_value(PARAM_RAW, 'Dia (AAAA-MM-DD, horário de Brasília)'),
                'hour'   => new external_value(PARAM_INT, 'Hora (0 a 23)'),
                'users'  => new external_value(PARAM_INT, 'Pessoas diferentes'),
                'events' => new external_value(PARAM_INT, 'Ações registradas'),
            ])),
        ]);
    }
}
