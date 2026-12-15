<?php
/**
 * Ocayur Patient Portal - Dashboard Alerts API
 * Returns upcoming consultations, upcoming enrolled workshops, and unread doctor messages.
 */

ob_start();
register_shutdown_function(function () {
    $err = error_get_last();
    if ($err && in_array($err['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR], true)) {
        if (ob_get_length()) {
            ob_clean();
        }
        if (!headers_sent()) {
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
        }
        echo json_encode([
            'success' => false,
            'message' => 'Fatal server error.',
            'error_type' => 'FatalError',
            'error_code' => $err['type'],
            'sqlstate' => null,
            'error_details' => $err['message'] . ' in ' . $err['file'] . ':' . $err['line']
        ], JSON_UNESCAPED_UNICODE);
    }
});

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(200);
    exit();
}

set_error_handler(function ($errno, $errstr, $errfile, $errline) {
    if (!(error_reporting() & $errno)) {
        return false;
    }
    throw new \ErrorException($errstr, 0, $errno, $errfile, $errline);
});

try {
    if (session_status() === PHP_SESSION_NONE && !headers_sent()) {
        session_start();
    }

    mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

    $dbPath = __DIR__ . '/database.php';
    if (!is_file($dbPath)) {
        throw new \RuntimeException('Missing required file: database.php');
    }
    require_once $dbPath;

    if (!isset($connection1) || !($connection1 instanceof mysqli)) {
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Database connection unavailable.']);
        exit();
    }

    date_default_timezone_set('Asia/Kolkata');
    @mysqli_query($connection1, "SET time_zone = '+05:30'");

    $sessionPhone = trim((string)($_SESSION['phone_number'] ?? $_SESSION['phone'] ?? ''));
    $sessionPatientId = trim((string)($_SESSION['patient_id'] ?? ''));
    $sessionEmail = trim((string)($_SESSION['email'] ?? ''));

    $phone = trim((string)($_GET['phone'] ?? $sessionPhone));
    $email = trim((string)($_GET['email'] ?? $sessionEmail));
    $patientId = trim((string)($_GET['patient_id'] ?? $sessionPatientId));

    $phoneDigits = preg_replace('/\D+/', '', $phone);
    if (strlen($phoneDigits) === 12 && substr($phoneDigits, 0, 2) === '91') {
        $phoneDigits = substr($phoneDigits, 2);
    }
    $phoneWith91 = '91' . $phoneDigits;
    $phoneWithPlus91 = '+91' . $phoneDigits;
    $numericId = is_numeric($patientId) ? (int)$patientId : 0;

    $patient = null;
    if ($phone !== '' || $phoneDigits !== '' || $email !== '' || $patientId !== '' || $numericId > 0) {
        $pSql = "SELECT id, patient_id, full_name, phone_number, email
                 FROM patients
                 WHERE (phone_number <> '' AND (phone_number = ? OR phone_number = ? OR phone_number = ? OR phone_number = ?))
                    OR (email <> '' AND email = ?)
                    OR (patient_id <> '' AND patient_id = ?)
                    OR (? > 0 AND id = ?)
                 LIMIT 1";
        $pStmt = mysqli_prepare($connection1, $pSql);
        mysqli_stmt_bind_param($pStmt, 'ssssssii', $phone, $phoneDigits, $phoneWith91, $phoneWithPlus91, $email, $patientId, $numericId, $numericId);
        mysqli_stmt_execute($pStmt);
        $patient = mysqli_fetch_assoc(mysqli_stmt_get_result($pStmt)) ?: null;
        mysqli_stmt_close($pStmt);
    }

    if (!$patient) {
        echo json_encode([
            'success' => false,
            'message' => 'Patient record not found.',
            'upcoming_consultations' => [],
            'upcoming_workshops' => [],
            'unread_messages' => ['total' => 0, 'threads' => []]
        ], JSON_UNESCAPED_UNICODE);
        exit();
    }

    $patDbId = (int)$patient['id'];
    $patPhone = trim((string)($patient['phone_number'] ?? ''));
    $patEmail = trim((string)($patient['email'] ?? ''));

    $tableExists = function ($table) use ($connection1) {
        $safe = mysqli_real_escape_string($connection1, $table);
        $res = mysqli_query($connection1, "SHOW TABLES LIKE '{$safe}'");
        return $res && mysqli_num_rows($res) > 0;
    };

    // 1. Upcoming Consultations
    $upcomingConsultations = [];
    if ($tableExists('appointments')) {
        $cSql = "SELECT id, appointment_id, doctor_name, appointment_date, appointment_time, status, meet_link
                 FROM appointments
                 WHERE patient_id = ?
                   AND appointment_date >= CURDATE()
                   AND COALESCE(status, 'Scheduled') NOT IN ('Cancelled', 'Completed', 'No Show')
                 ORDER BY appointment_date ASC, id ASC
                 LIMIT 5";
        $cStmt = mysqli_prepare($connection1, $cSql);
        mysqli_stmt_bind_param($cStmt, "i", $patDbId);
        mysqli_stmt_execute($cStmt);
        $cRes = mysqli_stmt_get_result($cStmt);
        while ($row = mysqli_fetch_assoc($cRes)) {
            $upcomingConsultations[] = [
                'id' => (int)$row['id'],
                'appointment_id' => $row['appointment_id'] ?: ('APT-' . $row['id']),
                'doctor_name' => $row['doctor_name'] ?: 'Doctor',
                'date' => $row['appointment_date'],
                'time' => $row['appointment_time'] ?: '',
                'status' => $row['status'] ?: 'Scheduled',
                'meet_link' => trim((string)($row['meet_link'] ?? ''))
            ];
        }
        mysqli_stmt_close($cStmt);
    }

    // 2. Upcoming Workshops (enrolled)
    $upcomingWorkshops = [];
    if ($tableExists('workshops') && $tableExists('workshop_bookings')) {
        $wSql = "SELECT w.id, w.title, w.date, w.time, COALESCE(NULLIF(w.speaker, ''), w.instructor, '') AS speaker_name
                 FROM workshop_bookings wb
                 INNER JOIN workshops w ON (wb.workshop_id = w.id OR wb.workshop_id = w.workshop_id)
                 WHERE wb.payment_status = 'Success'
                   AND w.date >= CURDATE()
                   AND COALESCE(w.status, '') != 'Cancelled'
                   AND (
                     wb.doctor_id = ?
                     OR (? != '' AND (wb.doctor_phone = ? OR wb.doctor_phone = ?))
                     OR (? != '' AND wb.doctor_email = ?)
                   )
                 ORDER BY w.date ASC, w.id ASC
                 LIMIT 5";
        $wStmt = mysqli_prepare($connection1, $wSql);
        mysqli_stmt_bind_param($wStmt, "isssss", $patDbId, $patPhone, $patPhone, $phoneDigits, $patEmail, $patEmail);
        mysqli_stmt_execute($wStmt);
        $wRes = mysqli_stmt_get_result($wStmt);
        while ($row = mysqli_fetch_assoc($wRes)) {
            $upcomingWorkshops[] = [
                'id' => (int)$row['id'],
                'title' => $row['title'] ?: 'Workshop',
                'date' => $row['date'],
                'time' => $row['time'] ?: '',
                'speaker' => $row['speaker_name'] ?: ''
            ];
        }
        mysqli_stmt_close($wStmt);
    }

    // 3. Unread Messages from Doctors
    $unreadTotal = 0;
    $unreadThreads = [];
    if ($tableExists('chat_messages')) {
        $mSql = "SELECT cm.doctor_id, COALESCE(d.full_name, 'Doctor') AS sender_name, COUNT(*) AS unread_count, MAX(cm.created_at) AS last_at
                 FROM chat_messages cm
                 LEFT JOIN doctors d ON cm.doctor_id = d.id
                 WHERE cm.patient_id = ? AND cm.sender_type = 'doctor' AND cm.is_seen = 0
                 GROUP BY cm.doctor_id, d.full_name
                 ORDER BY last_at DESC
                 LIMIT 5";
        $mStmt = mysqli_prepare($connection1, $mSql);
        mysqli_stmt_bind_param($mStmt, "i", $patDbId);
        mysqli_stmt_execute($mStmt);
        $mRes = mysqli_stmt_get_result($mStmt);
        while ($row = mysqli_fetch_assoc($mRes)) {
            $cnt = (int)$row['unread_count'];
            $unreadTotal += $cnt;
            $unreadThreads[] = [
                'doctor_id' => (int)$row['doctor_id'],
                'sender_name' => $row['sender_name'],
                'unread_count' => $cnt,
                'last_at' => $row['last_at'] ?? ''
            ];
        }
        mysqli_stmt_close($mStmt);
    }

    echo json_encode([
        'success' => true,
        'upcoming_consultations' => $upcomingConsultations,
        'upcoming_workshops' => $upcomingWorkshops,
        'unread_messages' => [
            'total' => $unreadTotal,
            'threads' => $unreadThreads
        ]
    ], JSON_UNESCAPED_UNICODE);
} catch (mysqli_sql_exception $e) {
    if (ob_get_length()) {
        ob_clean();
    }
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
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
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode([
        'success' => false,
        'message' => 'Server error: ' . $e->getMessage(),
        'error_type' => get_class($e),
        'error_code' => $e->getCode(),
        'sqlstate' => null,
        'error_details' => $e->getMessage()
    ], JSON_UNESCAPED_UNICODE);
}
?>
