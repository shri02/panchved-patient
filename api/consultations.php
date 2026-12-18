<?php
/**
 * Ocayur Patient Portal - Consultations Backend API
 * Handles appointment listing and consultation bookings.
 */

ob_start();

register_shutdown_function(function () {
    $err = error_get_last();
    if ($err && in_array($err['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR], true)) {
        if (ob_get_length()) {
            ob_clean();
        }
        if (!headers_sent()) {
            header('Content-Type: application/json; charset=utf-8');
        }
        http_response_code(500);
        echo json_encode([
            'success' => false,
            'message' => 'Fatal server error.',
            'error_type' => 'fatal_error',
            'error_code' => $err['type'],
            'sqlstate' => null,
            'error_details' => $err['message'] . ' in ' . $err['file'] . ':' . $err['line']
        ], JSON_UNESCAPED_UNICODE);
    }
});

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

try {
    set_error_handler(function($errno, $errstr, $errfile, $errline) {
        if (!(error_reporting() & $errno)) {
            return false;
        }
        throw new \ErrorException($errstr, 0, $errno, $errfile, $errline);
    });

    if (session_status() === PHP_SESSION_NONE) {
        session_start();
    }

    mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

    $dbFile = __DIR__ . '/database.php';
    if (!is_file($dbFile)) {
        throw new RuntimeException('Required database configuration file not found.');
    }
    require_once $dbFile;

    $loggerFile = __DIR__ . '/activity_logger.php';
    if (!is_file($loggerFile)) {
        throw new RuntimeException('Required activity logger file not found.');
    }
    require_once $loggerFile;

    date_default_timezone_set('Asia/Kolkata');

function sendJsonResponse($success, $message, $data = [], $statusCode = 200) {
    http_response_code($statusCode);
    echo json_encode(array_merge([
        'success' => $success,
        'message' => $message,
        'timestamp' => date('Y-m-d H:i:s')
    ], $data));
    exit;
}

function parseAppointmentTimestamp($dateStr, $timeStr, $durationStr = '45 min') {
    if (empty($dateStr)) {
        return false;
    }
    $timeStr = trim((string)$timeStr);
    if (empty($timeStr)) {
        return strtotime($dateStr . ' 23:59:59');
    }

    $parts = explode('-', $timeStr);
    $hasEndTime = (count($parts) >= 2 && trim($parts[1]) !== '');

    if ($hasEndTime) {
        $endTime = trim(end($parts));
        if (!preg_match('/(am|pm)/i', $endTime)) {
            if (preg_match('/(am|pm)/i', $timeStr, $matches)) {
                $endTime .= ' ' . strtoupper($matches[1]);
            }
        }
        $ts = strtotime($dateStr . ' ' . $endTime);
    } else {
        $startTime = trim($parts[0]);
        $ts = strtotime($dateStr . ' ' . $startTime);
        if ($ts !== false) {
            $durationMins = 45;
            if (preg_match('/(\d+)/', (string)$durationStr, $dMatch)) {
                $parsedMins = intval($dMatch[1]);
                if ($parsedMins > 0) {
                    $durationMins = $parsedMins;
                }
            }
            $ts += ($durationMins * 60);
        }
    }

    if ($ts === false) {
        $ts = strtotime($dateStr . ' 23:59:59');
    }
    return $ts;
}

/**
 * Resolve prescription for a specific appointment.
 *
 * $prescByAppt     = [ appointment_db_id => prescription_row ]  (keyed by numeric appointments.id)
 * $prescByPatient  = [ patient_id => [ prescription_row, ... ] ]  (array of ALL prescriptions per patient)
 *
 * Returns null if no prescription belongs to this specific appointment.
 */
function resolvePrescriptionPayload($appt, $patientsMap, $doctorsMap, $prescByAppt, $prescByPatient) {
    $patientId  = (int)($appt['patient_id'] ?? 0);
    $patientName = trim($appt['patient_name'] ?? '');
    $doctorId   = (int)($appt['doctor_id'] ?? 0);
    $doctorName = trim($appt['doctor_name'] ?? '');
    $apptDbId   = (int)($appt['id'] ?? 0);

    $pRow = $patientsMap[$patientId] ?? null;
    if (!$pRow && !empty($patientName)) {
        foreach ($patientsMap as $p) {
            if (strcasecmp($p['full_name'], $patientName) === 0 || stripos($p['full_name'], $patientName) !== false) {
                $pRow = $p;
                break;
            }
        }
    }

    $dRow = $doctorsMap[$doctorId] ?? null;
    if (!$dRow && !empty($doctorName)) {
        $cleanDoc = trim(str_ireplace(['Dr.', 'Dr '], '', $doctorName));
        foreach ($doctorsMap as $d) {
            if (stripos($d['full_name'], $cleanDoc) !== false) {
                $dRow = $d;
                break;
            }
        }
    }

    // --- Strict prescription resolution ---
    // 1. Try exact appointment match first (prescriptions.appointment_id = appointments.id)
    $prescRow = $prescByAppt[$apptDbId] ?? null;

    // 2. If no direct match, try patient-level but ONLY if that patient has exactly 1 prescription
    //    (meaning no ambiguity — every appointment is "the" appointment for that prescription).
    if (!$prescRow && $patientId > 0 && isset($prescByPatient[$patientId])) {
        $patientPrescs = $prescByPatient[$patientId];
        if (count($patientPrescs) === 1) {
            // Only one prescription ever issued — safe to show it on the matching appointment
            $prescRow = $patientPrescs[0];
        }
        // If multiple prescriptions exist for this patient and none maps directly to this
        // appointment, return null so we don't show the wrong prescription.
    }

    // If still no prescription for this appointment, return null
    if (!$prescRow) {
        return null;
    }

    // --- Build payload from resolved prescription row ---
    $rawApptPresc = trim($appt['prescription'] ?? '');
    $parsedApptPresc = null;
    if (!empty($rawApptPresc) && $rawApptPresc[0] === '{') {
        $parsedApptPresc = json_decode($rawApptPresc, true);
    }

    $resolvedPatientName = !empty($patientName) ? $patientName : ($pRow['full_name'] ?? ($prescRow['patient_name'] ?? ($_SESSION['full_name'] ?? 'Patient')));
    $resolvedGender = $pRow['gender'] ?? ($parsedApptPresc['gender'] ?? '--');
    $resolvedAge = !empty($pRow['age']) ? (int)$pRow['age'] : (!empty($parsedApptPresc['age']) ? (int)$parsedApptPresc['age'] : '--');

    $resolvedDate = !empty($appt['appointment_date']) ? $appt['appointment_date'] : ($prescRow['prescription_date'] ?? date('Y-m-d'));
    $resolvedTime = !empty($appt['appointment_time']) ? $appt['appointment_time'] : ($prescRow['prescription_time'] ?? '');

    $resolvedMedHistory = $prescRow['medical_history'] ?? ($parsedApptPresc['medical_history'] ?? '');

    $resolvedSymptoms = $prescRow['symptoms'] ?? ($parsedApptPresc['symptoms'] ?? '');
    if (is_array($resolvedSymptoms)) {
        $sympStr = '';
        foreach ($resolvedSymptoms as $s) {
            $sympStr .= (is_array($s) ? ($s['symptom'] . (!empty($s['severity']) ? " (Severity : {$s['severity']})" : '')) : $s) . ', ';
        }
        $resolvedSymptoms = rtrim($sympStr, ', ');
    } elseif (is_string($resolvedSymptoms) && $resolvedSymptoms !== '' && $resolvedSymptoms[0] === '[') {
        $decoded = json_decode($resolvedSymptoms, true);
        if (is_array($decoded)) {
            $sympStr = '';
            foreach ($decoded as $s) {
                $sympStr .= (is_array($s) ? ($s['symptom'] . (!empty($s['severity']) ? " (Severity : {$s['severity']})" : '')) : $s) . ', ';
            }
            $resolvedSymptoms = rtrim($sympStr, ', ');
        }
    }

    $diagVal = $prescRow['diagnosis'] ?? ($parsedApptPresc['diagnosis'] ?? '');
    $diagDur = $prescRow['diagnosis_duration'] ?? ($parsedApptPresc['diagnosis_duration'] ?? '');
    $resolvedDiagnosis = !empty($diagDur) ? "{$diagVal} (Duration : {$diagDur})" : $diagVal;

    $rawMeds = $prescRow['medications'] ?? ($parsedApptPresc['medications'] ?? null);
    $medicationsList = [];
    if (is_string($rawMeds) && $rawMeds !== '' && ($rawMeds[0] === '[' || $rawMeds[0] === '{')) {
        $medicationsList = json_decode($rawMeds, true) ?: [];
    } elseif (is_array($rawMeds)) {
        $medicationsList = $rawMeds;
    }

    $resolvedFindings = $prescRow['examination_findings'] ?? ($parsedApptPresc['examination_findings'] ?? '');
    $resolvedNotes = !empty($appt['notes']) ? $appt['notes'] : ($prescRow['notes'] ?? ($parsedApptPresc['notes'] ?? ''));

    $referralDoc  = $prescRow['doctor_name'] ?? ($parsedApptPresc['doctor_name'] ?? (!empty($doctorName) ? $doctorName : 'Doctor'));
    if (!$dRow) {
        $prescDocId = (int)($prescRow['doctor_id'] ?? 0);
        if ($prescDocId > 0 && isset($doctorsMap[$prescDocId])) {
            $dRow = $doctorsMap[$prescDocId];
        } elseif (!empty($referralDoc)) {
            $cleanRefDoc = trim(preg_replace('/^(Dr\.?\s*)+/i', '', $referralDoc));
            foreach ($doctorsMap as $d) {
                $cleanMapDoc = trim(preg_replace('/^(Dr\.?\s*)+/i', '', (string)($d['full_name'] ?? '')));
                if ($cleanRefDoc !== '' && strcasecmp($cleanMapDoc, $cleanRefDoc) === 0) {
                    $dRow = $d;
                    break;
                }
            }
        }
    }
    $referralSpec = !empty($prescRow['doctor_specialty']) ? $prescRow['doctor_specialty'] : ($parsedApptPresc['doctor_specialty'] ?? ($dRow['expertise'] ?? 'Ayurvedic Medicine'));
    $docStudies = trim((string)($dRow['studies'] ?? $dRow['qualification'] ?? $dRow['qualifications'] ?? $dRow['degree'] ?? ''));
    $docProfession = trim((string)($dRow['profession'] ?? ''));
    $docQualParts = array_filter([$docStudies, $docProfession], fn($v) => $v !== '');
    $docQualification = !empty($docQualParts) ? implode(', ', $docQualParts) : trim((string)($dRow['area'] ?? ''));
    $docRegFromTable = trim((string)($dRow['registration_number'] ?? $dRow['reg_no'] ?? $dRow['registration_no'] ?? ''));
    $resolvedRegNo = ($docRegFromTable !== '' && $docRegFromTable !== '-' && $docRegFromTable !== '--')
        ? $docRegFromTable
        : (trim((string)($prescRow['doctor_reg_no'] ?? ($parsedApptPresc['doctor_reg_no'] ?? ''))));
    $referralPhone = $prescRow['doctor_phone'] ?? ($dRow['phone_number'] ?? '');
    $referralEmail = $prescRow['doctor_email'] ?? ($dRow['email'] ?? '');

    $decodeJsonField = function($val, $fallback = null) {
        if (is_array($val)) return $val;
        if (is_string($val) && trim($val) !== '') {
            $d = json_decode($val, true);
            if (is_array($d)) return $d;
        }
        return $fallback;
    };

    return [
        'appointment_id'       => $appt['appointment_id'] ?? ('APT-' . ($appt['id'] ?? 1)),
        'appointment_db_id'    => $apptDbId,
        'date'                 => $resolvedDate,
        'time'                 => $resolvedTime,
        'patient_name'         => $resolvedPatientName,
        'gender'               => $resolvedGender,
        'age'                  => $resolvedAge,
        'vitals'               => $decodeJsonField($prescRow['vitals'] ?? null, $parsedApptPresc['vitals'] ?? null),
        'clinical_history'     => $decodeJsonField($prescRow['clinical_history'] ?? null, $parsedApptPresc['clinical_history'] ?? null),
        'medical_history'      => $resolvedMedHistory,
        'symptoms'             => $resolvedSymptoms,
        'diagnosis'            => $resolvedDiagnosis,
        'diagnosis_name'       => $diagVal,
        'diagnosis_duration'   => $diagDur,
        'diagnosis_type'       => $prescRow['diagnosis_type'] ?? ($parsedApptPresc['diagnosis_type'] ?? ''),
        'medications'          => $medicationsList,
        'examination_findings' => $resolvedFindings,
        'investigations'       => $decodeJsonField($prescRow['investigations'] ?? null, $parsedApptPresc['investigations'] ?? []),
        'lab_results'          => $decodeJsonField($prescRow['lab_results'] ?? null, $parsedApptPresc['lab_results'] ?? []),
        'procedures'           => $decodeJsonField($prescRow['procedures'] ?? null, $parsedApptPresc['procedures'] ?? []),
        'advice'               => $decodeJsonField($prescRow['advice'] ?? null, $parsedApptPresc['advice'] ?? []),
        'notes'                => $resolvedNotes,
        'follow_up_date'       => $prescRow['follow_up_date'] ?? ($parsedApptPresc['follow_up_date'] ?? ''),
        'follow_up_notes'      => $prescRow['follow_up_notes'] ?? ($parsedApptPresc['follow_up_notes'] ?? ''),
        'referral'             => $decodeJsonField($prescRow['referral'] ?? null, $parsedApptPresc['referral'] ?? null),
        'referred_doctor'      => $referralDoc,
        'referred_specialty'   => $referralSpec,
        'doctor_studies'       => $docStudies,
        'doctor_profession'    => $docProfession,
        'doctor_qualification' => $docQualification,
        'doctor_reg_no'        => $resolvedRegNo,
        'digital_signature'    => $prescRow['digital_signature'] ?? ($parsedApptPresc['digital_signature'] ?? ''),
        'include_qr'           => isset($prescRow['include_qr']) ? (bool)$prescRow['include_qr'] : ($parsedApptPresc['include_qr'] ?? true),
        'support_phone'        => $referralPhone,
        'support_email'        => $referralEmail,
        'prescription_code'    => $prescRow['prescription_code'] ?? ('RX-' . str_pad($prescRow['id'] ?? 0, 3, '0', STR_PAD_LEFT))
    ];
}

// 1. GET REQUESTS
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $action = isset($_GET['action']) ? trim($_GET['action']) : 'my_appointments';

    // 1.1 Action: List Doctors
    if ($action === 'doctors') {
        $allowWhere = '';
        $allowChk = @mysqli_query($connection1, "SHOW COLUMNS FROM doctors LIKE 'allow_consultations'");
        if ($allowChk && mysqli_num_rows($allowChk) > 0) {
            $allowWhere = " AND allow_consultations = 1";
        }
        $query = "SELECT id, doctorid, full_name, expertise, area, years_of_experience, status FROM doctors WHERE status = 'Active'" . $allowWhere . " ORDER BY id ASC";
        $result = mysqli_query($connection1, $query);
        $doctors = [];
        if ($result) {
            while ($row = mysqli_fetch_assoc($result)) {
                $doctors[] = [
                    'id'      => (int)$row['id'],
                    'doctorid' => $row['doctorid'],
                    'name'    => $row['full_name'],
                    'role'    => !empty($row['area']) ? "{$row['expertise']} ({$row['area']})" : $row['expertise']
                ];
            }
        }
        sendJsonResponse(true, 'Doctors loaded successfully', ['doctors' => $doctors]);
    }

    // Pre-load reference maps from DB
    $patientsMap = [];
    $pRes = mysqli_query($connection1, "SELECT * FROM patients");
    if ($pRes) {
        while ($p = mysqli_fetch_assoc($pRes)) {
            $patientsMap[(int)$p['id']] = $p;
        }
    }

    $doctorsMap = [];
    $dRes = mysqli_query($connection1, "SELECT * FROM doctors");
    if ($dRes) {
        while ($d = mysqli_fetch_assoc($dRes)) {
            $doctorsMap[(int)$d['id']] = $d;
        }
    }

    // Build prescription lookup maps:
    //   $prescByAppt[appointment_db_id]       = single prescription row (latest)
    //   $prescByPatient[patient_id]            = array of all prescription rows for that patient
    $prescByAppt    = [];
    $prescByPatient = [];
    $prRes = mysqli_query($connection1, "SELECT * FROM prescriptions ORDER BY id ASC");
    if ($prRes) {
        while ($pr = mysqli_fetch_assoc($prRes)) {
            $apptDbIdKey = (int)($pr['appointment_id'] ?? 0);
            if ($apptDbIdKey > 0) {
                // Latest wins for appointment-level lookup (ORDER BY id ASC => later row overwrites)
                $prescByAppt[$apptDbIdKey] = $pr;
            }
            $patIdKey = (int)($pr['patient_id'] ?? 0);
            if ($patIdKey > 0) {
                // Collect ALL prescriptions per patient
                $prescByPatient[$patIdKey][] = $pr;
            }
        }
    }

    // 1.2 Action: Single Prescription Fetch
    if ($action === 'prescription') {
        $targetId   = isset($_GET['appointment_id']) ? (int)$_GET['appointment_id'] : (isset($_GET['id']) ? (int)$_GET['id'] : 0);
        $targetCode = isset($_GET['code']) ? trim($_GET['code']) : '';
        $targetAppt = null;

        if ($targetId > 0) {
            $aq = mysqli_query($connection1, "SELECT * FROM appointments WHERE id = {$targetId} LIMIT 1");
            if ($aq && mysqli_num_rows($aq) > 0) {
                $targetAppt = mysqli_fetch_assoc($aq);
            }
        } elseif (!empty($targetCode)) {
            $cSafe = mysqli_real_escape_string($connection1, $targetCode);
            $aq = mysqli_query($connection1, "SELECT * FROM appointments WHERE appointment_id = '{$cSafe}' LIMIT 1");
            if ($aq && mysqli_num_rows($aq) > 0) {
                $targetAppt = mysqli_fetch_assoc($aq);
            }
        }

        if (!$targetAppt && $targetId > 0) {
            $targetAppt = ['id' => $targetId];
        }

        $prescData = resolvePrescriptionPayload($targetAppt, $patientsMap, $doctorsMap, $prescByAppt, $prescByPatient);
        $hasPrescription = ($prescData !== null);
        sendJsonResponse(true, 'Prescription loaded successfully', [
            'has_prescription' => $hasPrescription,
            'prescription'     => $prescData
        ]);
    }

    // 1.3 Action: List Appointments (My Appointments & History)
    // Resolve current authenticated patient from session or query params
    $phone    = isset($_GET['phone'])      ? trim($_GET['phone'])      : ($_SESSION['phone_number'] ?? '');
    $patientId = isset($_GET['patient_id']) ? trim($_GET['patient_id']) : ($_SESSION['patient_id'] ?? '');
    $email    = isset($_GET['email'])      ? trim($_GET['email'])      : ($_SESSION['email'] ?? '');
    $userId   = isset($_GET['user_id'])    ? intval($_GET['user_id'])  : ($_SESSION['user_id'] ?? 0);

    $phoneDigits = preg_replace('/[^\d]/', '', $phone);
    if (strlen($phoneDigits) === 12 && substr($phoneDigits, 0, 2) === '91') {
        $phoneDigits = substr($phoneDigits, 2);
    }

    $patient = null;
    if (!empty($phone) || !empty($phoneDigits) || !empty($email) || !empty($patientId)) {
        $pQuery = "SELECT id, patient_id, full_name, dob, age, phone_number, gender, email, package_name, total_appointments, status, created_at 
                   FROM patients 
                   WHERE (phone_number != '' AND (phone_number = ? OR phone_number = ?)) 
                      OR (email != '' AND email = ?) 
                      OR (patient_id != '' AND patient_id = ?) 
                   LIMIT 1";
        if ($stmt = mysqli_prepare($connection1, $pQuery)) {
            mysqli_stmt_bind_param($stmt, "ssss", $phone, $phoneDigits, $email, $patientId);
            mysqli_stmt_execute($stmt);
            $res = mysqli_stmt_get_result($stmt);
            $patient = mysqli_fetch_assoc($res);
            mysqli_stmt_close($stmt);
        }
    }

    if (!$patient && $userId > 0) {
        $uQuery = "SELECT id, full_name, email, phone_number FROM users WHERE id = ? LIMIT 1";
        if ($uStmt = mysqli_prepare($connection1, $uQuery)) {
            mysqli_stmt_bind_param($uStmt, "i", $userId);
            mysqli_stmt_execute($uStmt);
            $uRes = mysqli_stmt_get_result($uStmt);
            if ($uRow = mysqli_fetch_assoc($uRes)) {
                $pQuery = "SELECT id, patient_id, full_name, dob, age, phone_number, gender, email, package_name, total_appointments, status, created_at 
                           FROM patients 
                           WHERE phone_number = ? OR email = ? LIMIT 1";
                if ($pStmt2 = mysqli_prepare($connection1, $pQuery)) {
                    mysqli_stmt_bind_param($pStmt2, "ss", $uRow['phone_number'], $uRow['email']);
                    mysqli_stmt_execute($pStmt2);
                    $pRes2 = mysqli_stmt_get_result($pStmt2);
                    $patient = mysqli_fetch_assoc($pRes2);
                    mysqli_stmt_close($pStmt2);
                }
            }
            mysqli_stmt_close($uStmt);
        }
    }

    $myAppointments      = [];
    $historyAppointments = [];
    $allAppointments     = [];
    $now = time();

    // If no patient is authenticated or found, strictly return empty appointment arrays
    if (!$patient) {
        sendJsonResponse(true, 'No appointments found for patient.', [
            'my_appointments'      => [],
            'history_appointments' => [],
            'appointments'         => [],
            'all_appointments'     => []
        ]);
    }

    $patDbId       = (int)$patient['id'];
    $patName       = trim((string)($patient['full_name'] ?? ''));
    $patPhone      = trim((string)$patient['phone_number']);
    $patPhoneDigits = preg_replace('/[^\d]/', '', $patPhone);
    if (strlen($patPhoneDigits) === 12 && substr($patPhoneDigits, 0, 2) === '91') {
        $patPhoneDigits = substr($patPhoneDigits, 2);
    }

    $apptsQuery = "SELECT a.*, d.expertise, d.area, d.doctorid AS doctor_code, p.gender, p.age, p.phone_number AS patient_phone, p.email AS patient_email 
                   FROM appointments a 
                   LEFT JOIN doctors d ON a.doctor_id = d.id 
                   LEFT JOIN patients p ON a.patient_id = p.id 
                   WHERE (a.patient_id = ? OR (? != '' AND a.patient_id IN (SELECT id FROM patients WHERE phone_number = ? OR phone_number = ?)) OR (? != '' AND a.patient_name = ?))
                   ORDER BY a.appointment_date DESC, a.id DESC";

    if ($aStmt = mysqli_prepare($connection1, $apptsQuery)) {
        mysqli_stmt_bind_param($aStmt, "isssss", $patDbId, $patPhone, $patPhone, $patPhoneDigits, $patName, $patName);
        mysqli_stmt_execute($aStmt);
        $apptsRes = mysqli_stmt_get_result($aStmt);

        if ($apptsRes) {
            while ($r = mysqli_fetch_assoc($apptsRes)) {
                $rawDate = $r['appointment_date'];
                $rawTime = $r['appointment_time'];

                $ts        = parseAppointmentTimestamp($rawDate, $rawTime, $r['duration'] ?? '45 min');
                $isUpcoming = ($ts !== false && $ts > $now);

                $apptId   = !empty($r['appointment_id']) ? $r['appointment_id'] : ('APT-' . $r['id']);
                $docName  = !empty($r['doctor_name']) ? $r['doctor_name'] : 'Doctor';
                $meetLink = !empty($r['meet_link']) ? trim((string)$r['meet_link']) : null;

                // Resolve prescription strictly per appointment
                $prescPayload = resolvePrescriptionPayload($r, $patientsMap, $doctorsMap, $prescByAppt, $prescByPatient);
                $hasPrescription = ($prescPayload !== null);

                $item = [
                    'id'               => (int)$r['id'],
                    'appointment_id'   => $apptId,
                    'patient_id'       => $r['patient_id'],
                    'patient_name'     => $r['patient_name'],
                    'gender'           => $r['gender'] ?? '--',
                    'age'              => $r['age'] ?? '--',
                    'doctor_id'        => $r['doctor_id'],
                    'doctor_name'      => $docName,
                    'package_name'     => $r['package_name'],
                    'appointment_date' => $r['appointment_date'],
                    'appointment_time' => $r['appointment_time'],
                    'duration'         => !empty($r['duration']) ? $r['duration'] : '45 min',
                    'service_type'     => $r['service_type'],
                    'complaint'        => !empty($r['complaint']) ? $r['complaint'] : (!empty($r['agenda']) ? $r['agenda'] : 'Ayurvedic consultation'),
                    'agenda'           => !empty($r['agenda']) ? $r['agenda'] : 'Ayurvedic consultation',
                    'prescription'     => $r['prescription'],
                    'has_prescription' => $hasPrescription,
                    'prescription_data' => $prescPayload,
                    'status'           => $r['status'],
                    'notes'            => $r['notes'],
                    'expertise'        => $r['expertise'],
                    'area'             => $r['area'],
                    'role'             => !empty($r['area']) ? "{$r['expertise']} ({$r['area']})" : $r['expertise'],
                    'meet_link'        => $meetLink,
                    'is_upcoming'      => $isUpcoming,
                    'timestamp'        => $ts
                ];

                $allAppointments[] = $item;

                if ($isUpcoming) {
                    $myAppointments[] = $item;
                } else {
                    $historyAppointments[] = $item;
                }
            }
        }
        mysqli_stmt_close($aStmt);
    }

    sendJsonResponse(true, 'Appointments retrieved successfully', [
        'my_appointments'      => $myAppointments,
        'history_appointments' => $historyAppointments,
        'appointments'         => ($action === 'history' ? $historyAppointments : $myAppointments),
        'all_appointments'     => $allAppointments
    ]);
}

// 2. POST REQUESTS: Book Consultation Appointment
$rawInput = file_get_contents('php://input');
$data = json_decode($rawInput, true);
if (!$data || !is_array($data)) {
    $data = $_POST;
}

$doctorName    = isset($data['doctor_name']) ? trim($data['doctor_name']) : (isset($data['doctorName']) ? trim($data['doctorName']) : 'Doctor');
$doctorRole    = isset($data['doctor_role']) ? trim($data['doctor_role']) : (isset($data['doctorRole']) ? trim($data['doctorRole']) : 'Ayurveda Physician');
$patientName   = !empty($data['patient_name']) ? trim($data['patient_name']) : (!empty($data['patientName']) ? trim($data['patientName']) : ($_SESSION['full_name'] ?? 'Patient'));
$patientEmail  = !empty($data['patient_email']) ? trim($data['patient_email']) : (!empty($data['patientEmail']) ? trim($data['patientEmail']) : ($_SESSION['email'] ?? ''));
$patientPhone  = !empty($data['patient_phone']) ? trim($data['patient_phone']) : (!empty($data['patientPhone']) ? trim($data['patientPhone']) : ($_SESSION['phone_number'] ?? ''));
$appointmentDateRaw = isset($data['appointment_date']) ? trim($data['appointment_date']) : (isset($data['date']) ? trim($data['date']) : date('Y-m-d'));
$appointmentTime = isset($data['appointment_time']) ? trim($data['appointment_time']) : (isset($data['time']) ? trim($data['time']) : '07:00 - 07:45 PM');
$duration      = isset($data['duration']) ? trim($data['duration']) : '45 min';
$agenda        = isset($data['complaint']) && !empty(trim($data['complaint'])) ? trim($data['complaint']) : (isset($data['agenda']) ? trim($data['agenda']) : "Ayurvedic consultation with {$doctorName}");
$amount        = isset($data['amount']) ? (float)$data['amount'] : 500.00;

// Resolve Date
$appointmentDate = date('Y-m-d');
if (!empty($appointmentDateRaw)) {
    $parsed = strtotime($appointmentDateRaw);
    if ($parsed !== false) {
        $appointmentDate = date('Y-m-d', $parsed);
    }
}

// Resolve Doctor DB ID
$doctorDbId = 1;
$dStmt = mysqli_prepare($connection1, "SELECT id FROM doctors WHERE full_name = ? OR full_name LIKE ? LIMIT 1");
if ($dStmt) {
    $docLike = '%' . $doctorName . '%';
    mysqli_stmt_bind_param($dStmt, "ss", $doctorName, $docLike);
    mysqli_stmt_execute($dStmt);
    $dRes = mysqli_stmt_get_result($dStmt);
    if ($dRow = mysqli_fetch_assoc($dRes)) {
        $doctorDbId = (int)$dRow['id'];
    }
    mysqli_stmt_close($dStmt);
}

// Resolve Patient DB ID
$patientPhoneDigits = preg_replace('/[^\d]/', '', $patientPhone);
if (strlen($patientPhoneDigits) === 12 && substr($patientPhoneDigits, 0, 2) === '91') {
    $patientPhoneDigits = substr($patientPhoneDigits, 2);
}
$patientDbId = 0;
$sessPatId   = $_SESSION['patient_id'] ?? '';

$pStmt = mysqli_prepare($connection1, "SELECT id, patient_id FROM patients WHERE (phone_number != '' AND (phone_number = ? OR phone_number = ?)) OR (email != '' AND email = ?) OR (patient_id != '' AND patient_id = ?) LIMIT 1");
if ($pStmt) {
    mysqli_stmt_bind_param($pStmt, "ssss", $patientPhone, $patientPhoneDigits, $patientEmail, $sessPatId);
    mysqli_stmt_execute($pStmt);
    $pRes = mysqli_stmt_get_result($pStmt);
    if ($pRow = mysqli_fetch_assoc($pRes)) {
        $patientDbId = (int)$pRow['id'];
        mysqli_query($connection1, "UPDATE patients SET total_appointments = total_appointments + 1, updated_at = NOW() WHERE id = {$patientDbId}");
    }
    mysqli_stmt_close($pStmt);
}


// Generate unique Appointment ID
$appointmentCode  = 'APT-' . date('Ymd') . '-' . rand(100, 999);
$bookingIdNumber  = rand(100000, 999999);

$insertQuery = "INSERT INTO appointments (appointment_id, patient_id, patient_name, doctor_id, doctor_name, package_name, appointment_date, appointment_time, duration, service_type, agenda, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'General Consultation', ?, ?, ?, 'Online Ayurved Consultation', ?, 'Scheduled', NOW(), NOW())";
if ($inStmt = mysqli_prepare($connection1, $insertQuery)) {
    mysqli_stmt_bind_param($inStmt, "sisisssss", $appointmentCode, $patientDbId, $patientName, $doctorDbId, $doctorName, $appointmentDate, $appointmentTime, $duration, $agenda);
    mysqli_stmt_execute($inStmt);
    $newApptId = mysqli_insert_id($connection1);
    mysqli_stmt_close($inStmt);
    if ($newApptId > 0) {
        $chkBookedBy = @mysqli_query($connection1, "SHOW COLUMNS FROM `appointments` LIKE 'booked_by'");
        if ($chkBookedBy && mysqli_num_rows($chkBookedBy) > 0) {
            @mysqli_query($connection1, "UPDATE `appointments` SET `booked_by` = 'Patient' WHERE `id` = {$newApptId}");
        }
    }
}

$actor   = getCurrentActor('Patient');
$patId   = $actor['user_id'] ?: ($patientDbId ?: null);
$patName = $actor['user_name'] ?: ($patientName ?: 'Patient');

recordActivity(
    $connection1,
    'Consultation',
    'consultation.requested',
    "Patient {$patName} requested consultation with Dr. {$doctorName} on {$appointmentDate} at {$appointmentTime}",
    'Consultation',
    $patientDbId ?: null,
    $appointmentCode,
    [
        'appointment_id'   => $appointmentCode,
        'patient_id'       => $patientDbId,
        'patient_name'     => $patName,
        'doctor_id'        => $doctorDbId,
        'doctor_name'      => $doctorName,
        'appointment_date' => $appointmentDate,
        'appointment_time' => $appointmentTime,
        'duration'         => $duration,
        'complaint'        => $agenda,
        'amount'           => $amount
    ],
    'Patient',
    $patId,
    $patName
);

sendJsonResponse(true, 'Consultation appointment booked successfully!', [
    'booking_id'  => '#' . $bookingIdNumber,
    'appointment_id' => $appointmentCode,
    'doctor_name' => $doctorName,
    'doctor_role' => $doctorRole,
    'patient_name' => $patientName,
    'date'        => $appointmentDateRaw,
    'time'        => $appointmentTime,
    'amount'      => '₹' . number_format($amount, 2),
    'amount'      => '₹' . number_format($amount, 2),
    'status'      => 'Scheduled'
]);
} catch (mysqli_sql_exception $e) {
    if (ob_get_length()) {
        ob_clean();
    }
    if (!headers_sent()) {
        header('Content-Type: application/json; charset=utf-8');
        http_response_code(500);
    }
    echo json_encode([
        'success' => false,
        'message' => 'Database error: ' . $e->getMessage(),
        'error_type' => 'mysqli_sql_exception',
        'error_code' => $e->getCode(),
        'sqlstate' => method_exists($e, 'getSqlState') ? $e->getSqlState() : null,
        'error_details' => $e->getMessage()
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    if (ob_get_length()) {
        ob_clean();
    }
    if (!headers_sent()) {
        header('Content-Type: application/json; charset=utf-8');
        http_response_code(500);
    }
    echo json_encode([
        'success' => false,
        'message' => 'Server error: ' . $e->getMessage(),
        'error_type' => get_class($e),
        'error_code' => $e->getCode(),
        'sqlstate' => null,
        'error_details' => $e->getMessage()
    ], JSON_UNESCAPED_UNICODE);
}
