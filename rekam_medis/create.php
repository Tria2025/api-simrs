<?php
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=UTF-8');

require_once __DIR__ . '/../helpers/response.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if ($method !== 'POST') {
    sendResponse('error', 'Method harus POST', null, 405);
}

$rawBody = file_get_contents('php://input');
$contentType = $_SERVER['CONTENT_TYPE'] ?? '';
if ($rawBody !== '' && stripos($contentType, 'application/json') !== false) {
    $input = json_decode($rawBody, true);
    if (json_last_error() !== JSON_ERROR_NONE || !is_array($input)) {
        sendResponse('error', 'Body JSON tidak valid', null, 400);
    }
} else {
    $input = $_POST;
    if (!$input && $rawBody !== '') {
        parse_str($rawBody, $input);
    }
}

$readString = static function ($field) use ($input) {
    $value = $input[$field] ?? '';
    return is_scalar($value) ? trim((string) $value) : '';
};

$pendaftaranId = $readString('pendaftaran_id');
$dokterId = $readString('dokter_id');
$diagnosa = $readString('diagnosa');
$catatan = $readString('catatan');

foreach ([
    'pendaftaran_id' => $pendaftaranId,
    'dokter_id' => $dokterId,
] as $field => $value) {
    if (filter_var($value, FILTER_VALIDATE_INT) === false || (int) $value < 1) {
        sendResponse('error', $field . ' wajib diisi dengan ID yang valid', null, 400);
    }
}

if ($diagnosa === '') {
    sendResponse('error', 'Diagnosa wajib diisi', null, 400);
}

require_once __DIR__ . '/../config/database.php';

try {
    $pdo = getConnection();

    $stmt = $pdo->prepare('SELECT id FROM pendaftaran WHERE id = ?');
    $stmt->execute([$pendaftaranId]);
    if (!$stmt->fetch(PDO::FETCH_ASSOC)) {
        sendResponse('error', 'Data pendaftaran tidak ditemukan', null, 422);
    }

    $stmt = $pdo->prepare('SELECT id FROM dokter WHERE id = ?');
    $stmt->execute([$dokterId]);
    if (!$stmt->fetch(PDO::FETCH_ASSOC)) {
        sendResponse('error', 'Data dokter tidak ditemukan', null, 422);
    }

    $stmt = $pdo->prepare('SELECT id FROM rekam_medis WHERE pendaftaran_id = ?');
    $stmt->execute([$pendaftaranId]);
    if ($stmt->fetch(PDO::FETCH_ASSOC)) {
        sendResponse('error', 'Rekam medis untuk pendaftaran ini sudah ada', null, 409);
    }

    $stmt = $pdo->prepare(
        'INSERT INTO rekam_medis (pendaftaran_id, dokter_id, diagnosa, catatan, tanggal)
         VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)'
    );
    $stmt->execute([
        $pendaftaranId,
        $dokterId,
        $diagnosa,
        $catatan === '' ? null : $catatan,
    ]);

    sendResponse('success', 'Data rekam medis berhasil ditambahkan', [
        'id' => $pdo->lastInsertId(),
        'pendaftaran_id' => $pendaftaranId,
        'dokter_id' => $dokterId,
        'diagnosa' => $diagnosa,
        'catatan' => $catatan === '' ? null : $catatan,
    ], 201);
} catch (PDOException $e) {
    $driverCode = $e->errorInfo[1] ?? null;
    error_log('rekam_medis/create.php: ' . $e->getMessage());

    if ($driverCode === 1062) {
        sendResponse('error', 'Rekam medis untuk pendaftaran ini sudah ada', null, 409);
    }

    if ($driverCode === 1452) {
        sendResponse('error', 'Pendaftaran atau dokter tidak ditemukan', null, 422);
    }

    sendResponse(
        'error',
        'Gagal menyimpan rekam medis. Periksa log PHP server untuk detail.',
        null,
        500
    );
}
