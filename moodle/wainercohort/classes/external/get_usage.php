<?php
namespace local_wainercohort\external;

use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_multiple_structure;
use core_external\external_single_structure;
use core_external\external_value;

/**
 * Uso dos alunos por curso: quando a pessoa foi inscrita, quando entrou no curso pela primeira e pela última vez,
 * quantas atividades concluiu (primeira e última conclusão) e quando concluiu o curso.
 * Usada pelos indicadores de uso do CORA Wainer (Educacional › Moodle › Painel de números).
 *
 * O primeiro acesso vem do registro de atividades (logstore_standard_log, evento course_viewed). Se o Moodle apaga
 * registros antigos, o primeiro acesso de inscrições antigas pode vir vazio.
 *
 * @package    local_wainercohort
 * @copyright  2026 Wainer Psicologia
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class get_usage extends external_api {

    /**
     * Parâmetros.
     *
     * @return external_function_parameters
     */
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'courseids' => new external_multiple_structure(new external_value(PARAM_INT, 'ID do curso'), 'Cursos (até 50 por chamada)'),
        ]);
    }

    /**
     * Lê o uso dos alunos nos cursos pedidos.
     *
     * @param array $courseids
     * @return array
     */
    public static function execute(array $courseids): array {
        global $DB;
        $params = self::validate_parameters(self::execute_parameters(), ['courseids' => $courseids]);
        $cursos = array_slice(array_values(array_unique(array_filter($params['courseids']))), 0, 50);
        if (!$cursos) {
            return ['courses' => [], 'rows' => []];
        }
        foreach ($cursos as $c) {
            $context = \context_course::instance($c);
            self::validate_context($context);
            require_capability('report/progress:view', $context);
        }
        [$inc, $args] = $DB->get_in_or_equal($cursos);

        // Atividades com acompanhamento de conclusão em cada curso.
        $ativ = $DB->get_records_sql("SELECT cm.course, COUNT(1) AS n
                                        FROM {course_modules} cm
                                       WHERE cm.course $inc AND cm.completion > 0 AND cm.deletioninprogress = 0 AND cm.visible = 1
                                    GROUP BY cm.course", $args);

        // Inscrições de alunos (papel student no contexto do curso), uma linha por pessoa e curso.
        $sql = "SELECT CONCAT(ue.userid, '-', e.courseid) AS k, ue.userid, e.courseid,
                       MIN(ue.timecreated) AS inscrito, MIN(NULLIF(ue.timestart, 0)) AS inicio, MAX(ue.timeend) AS fim,
                       MIN(ue.status) AS status
                  FROM {user_enrolments} ue
                  JOIN {enrol} e ON e.id = ue.enrolid
                  JOIN {context} ctx ON ctx.instanceid = e.courseid AND ctx.contextlevel = " . CONTEXT_COURSE . "
                  JOIN {role_assignments} ra ON ra.userid = ue.userid AND ra.contextid = ctx.id
                  JOIN {role} r ON r.id = ra.roleid AND r.archetype = 'student'
                 WHERE e.courseid $inc
              GROUP BY ue.userid, e.courseid";
        $insc = $DB->get_records_sql($sql, $args);

        $primeiro = $DB->get_records_sql("SELECT CONCAT(l.userid, '-', l.courseid) AS k, MIN(l.timecreated) AS t
                                            FROM {logstore_standard_log} l
                                           WHERE l.courseid $inc AND l.eventname = ?
                                        GROUP BY l.userid, l.courseid", array_merge($args, ['\\core\\event\\course_viewed']));
        $ultimo = $DB->get_records_sql("SELECT CONCAT(la.userid, '-', la.courseid) AS k, la.timeaccess AS t
                                          FROM {user_lastaccess} la WHERE la.courseid $inc", $args);
        $concl = $DB->get_records_sql("SELECT CONCAT(cmc.userid, '-', cm.course) AS k, COUNT(1) AS n,
                                              MIN(cmc.timemodified) AS primeira, MAX(cmc.timemodified) AS ultima
                                         FROM {course_modules_completion} cmc
                                         JOIN {course_modules} cm ON cm.id = cmc.coursemoduleid
                                        WHERE cm.course $inc AND cmc.completionstate > 0 AND cm.completion > 0
                                     GROUP BY cmc.userid, cm.course", $args);
        $curso = $DB->get_records_sql("SELECT CONCAT(cc.userid, '-', cc.course) AS k, cc.timecompleted AS t
                                         FROM {course_completions} cc
                                        WHERE cc.course $inc AND cc.timecompleted > 0", $args);

        $rows = [];
        foreach ($insc as $k => $r) {
            $c = $concl[$k] ?? null;
            $rows[] = [
                'userid'      => (int)$r->userid,
                'courseid'    => (int)$r->courseid,
                'enrolled'    => (int)$r->inscrito,
                'timestart'   => (int)$r->inicio,
                'timeend'     => (int)$r->fim,
                'suspended'   => (int)$r->status ? 1 : 0,
                'firstaccess' => isset($primeiro[$k]) ? (int)$primeiro[$k]->t : 0,
                'lastaccess'  => isset($ultimo[$k]) ? (int)$ultimo[$k]->t : 0,
                'completions' => $c ? (int)$c->n : 0,
                'firstcompletion' => $c ? (int)$c->primeira : 0,
                'lastcompletion'  => $c ? (int)$c->ultima : 0,
                'completed'   => isset($curso[$k]) ? (int)$curso[$k]->t : 0,
            ];
        }
        $courses = [];
        foreach ($cursos as $c) {
            $courses[] = ['courseid' => (int)$c, 'activities' => isset($ativ[$c]) ? (int)$ativ[$c]->n : 0];
        }
        return ['courses' => $courses, 'rows' => $rows];
    }

    /**
     * Retorno.
     *
     * @return external_single_structure
     */
    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'courses' => new external_multiple_structure(new external_single_structure([
                'courseid'   => new external_value(PARAM_INT, 'ID do curso'),
                'activities' => new external_value(PARAM_INT, 'Atividades com acompanhamento de conclusão'),
            ])),
            'rows' => new external_multiple_structure(new external_single_structure([
                'userid'          => new external_value(PARAM_INT, 'ID do usuário'),
                'courseid'        => new external_value(PARAM_INT, 'ID do curso'),
                'enrolled'        => new external_value(PARAM_INT, 'Quando foi inscrito (Unix)'),
                'timestart'       => new external_value(PARAM_INT, 'Início do acesso (Unix, 0 = sem data)'),
                'timeend'         => new external_value(PARAM_INT, 'Fim do acesso (Unix, 0 = sem data)'),
                'suspended'       => new external_value(PARAM_INT, '1 = inscrição suspensa'),
                'firstaccess'     => new external_value(PARAM_INT, 'Primeiro acesso ao curso (Unix, 0 = nunca ou sem registro)'),
                'lastaccess'      => new external_value(PARAM_INT, 'Último acesso ao curso (Unix, 0 = nunca)'),
                'completions'     => new external_value(PARAM_INT, 'Atividades concluídas'),
                'firstcompletion' => new external_value(PARAM_INT, 'Primeira atividade concluída (Unix)'),
                'lastcompletion'  => new external_value(PARAM_INT, 'Última atividade concluída (Unix)'),
                'completed'       => new external_value(PARAM_INT, 'Curso concluído em (Unix, 0 = não concluído)'),
            ])),
        ]);
    }
}
