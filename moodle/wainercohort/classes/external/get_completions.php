<?php
namespace local_wainercohort\external;

use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_multiple_structure;
use core_external\external_single_structure;
use core_external\external_value;

/**
 * Lista as atividades concluídas pelos alunos de vários cursos numa só consulta (tabela course_modules_completion).
 * Usada pela régua de engajamento do CORA Wainer: muito mais leve que chamar core_completion_get_activities_completion_status por aluno e curso.
 *
 * @package    local_wainercohort
 * @copyright  2026 Wainer Psicologia
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class get_completions extends external_api {

    /**
     * Parâmetros.
     *
     * @return external_function_parameters
     */
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'courseids' => new external_multiple_structure(new external_value(PARAM_INT, 'ID do curso'), 'Cursos'),
            'userids'   => new external_multiple_structure(new external_value(PARAM_INT, 'ID do usuário'), 'Usuários (vazio = todos)', VALUE_DEFAULT, []),
            'since'     => new external_value(PARAM_INT, 'Só conclusões alteradas a partir deste momento (Unix); 0 = todas', VALUE_DEFAULT, 0),
            'limitfrom' => new external_value(PARAM_INT, 'Começar da linha', VALUE_DEFAULT, 0),
            'limitnum'  => new external_value(PARAM_INT, 'Máximo de linhas (até 50000)', VALUE_DEFAULT, 20000),
        ]);
    }

    /**
     * Lê as conclusões.
     *
     * @param array $courseids
     * @param array $userids
     * @param int $since
     * @param int $limitfrom
     * @param int $limitnum
     * @return array
     */
    public static function execute(array $courseids, array $userids = [], int $since = 0, int $limitfrom = 0, int $limitnum = 20000): array {
        global $DB;
        $params = self::validate_parameters(self::execute_parameters(),
            ['courseids' => $courseids, 'userids' => $userids, 'since' => $since, 'limitfrom' => $limitfrom, 'limitnum' => $limitnum]);
        $cursos = array_values(array_unique(array_filter($params['courseids'])));
        if (!$cursos) {
            return ['total' => 0, 'rows' => []];
        }
        foreach ($cursos as $c) {
            $context = \context_course::instance($c);
            self::validate_context($context);
            require_capability('report/progress:view', $context);
        }
        [$inc, $args] = $DB->get_in_or_equal($cursos);
        $where = "cm.course $inc AND cmc.completionstate > 0";
        if ($params['userids']) {
            [$inu, $argsu] = $DB->get_in_or_equal(array_values(array_unique($params['userids'])));
            $where .= " AND cmc.userid $inu"; $args = array_merge($args, $argsu);
        }
        if ($params['since'] > 0) {
            $where .= ' AND cmc.timemodified >= ?'; $args[] = $params['since'];
        }
        $total = $DB->count_records_sql("SELECT COUNT(1) FROM {course_modules_completion} cmc JOIN {course_modules} cm ON cm.id = cmc.coursemoduleid WHERE $where", $args);
        $limit = max(1, min(50000, $params['limitnum']));
        $rs = $DB->get_recordset_sql("SELECT cmc.id, cmc.userid, cm.course, cmc.coursemoduleid, cmc.completionstate, cmc.timemodified
                                        FROM {course_modules_completion} cmc JOIN {course_modules} cm ON cm.id = cmc.coursemoduleid
                                       WHERE $where ORDER BY cmc.id", $args, max(0, $params['limitfrom']), $limit);
        $rows = [];
        foreach ($rs as $r) {
            $rows[] = ['userid' => (int)$r->userid, 'courseid' => (int)$r->course, 'cmid' => (int)$r->coursemoduleid,
                'state' => (int)$r->completionstate, 'timemodified' => (int)$r->timemodified];
        }
        $rs->close();
        return ['total' => (int)$total, 'rows' => $rows];
    }

    /**
     * Retorno.
     *
     * @return external_single_structure
     */
    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'total' => new external_value(PARAM_INT, 'Total de linhas que atendem ao filtro'),
            'rows'  => new external_multiple_structure(new external_single_structure([
                'userid'       => new external_value(PARAM_INT, 'ID do usuário'),
                'courseid'     => new external_value(PARAM_INT, 'ID do curso'),
                'cmid'         => new external_value(PARAM_INT, 'ID da atividade (course module)'),
                'state'        => new external_value(PARAM_INT, 'Situação: 1 concluída, 2 concluída com aprovação, 3 concluída com reprovação'),
                'timemodified' => new external_value(PARAM_INT, 'Quando mudou (Unix)'),
            ])),
        ]);
    }
}
