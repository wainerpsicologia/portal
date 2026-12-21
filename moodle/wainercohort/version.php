<?php
// Plugin local da Wainer Psicologia: funções de integração (web service) para a sincronização de coorte.

/**
 * @package    local_wainercohort
 * @copyright  2026 Wainer Psicologia
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

$plugin->component    = 'local_wainercohort';
$plugin->version      = 2026122100;
$plugin->requires     = 2024100700; // Moodle 4.5.
$plugin->maturity     = MATURITY_STABLE;
$plugin->release      = '1.0.0';
$plugin->dependencies = ['enrol_cohort' => ANY_VERSION];
