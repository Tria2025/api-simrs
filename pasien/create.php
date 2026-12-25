<?php
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=UTF-8');

require_once '../config/database.php';
require_once '../helpers/response.php';

// Preflight CORS: balas lalu hentikan eksekusi
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// Tolak semua method selain POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    sendResponse('error', 'Method harus POST', null, 405);
}

// Ambil input: JSON body dulu, fallback ke form-data
$raw   = file_get_contents('php://input');
$input = json_decode($raw, true);
if (!is_array($input)) {
    $input = $_POST;
}

$user_id = trim($input['user_id'] ?? '');
$nik   = trim($input['nik'] ?? '');
$no_rm   = trim($input['no_rm'] ?? '');
$nama   = trim($input['nama'] ?? '');
$tgl_lahir = trim($input['tgl_lahir'] ?? '');
$jenis_kelamin = trim($input['jenis_kelamin'] ?? '');
$alamat = trim($input['alamat'] ?? '');

if (!preg_match('/^[1-9]\d*$/', $user_id)) {
    sendResponse('error', 'Pilih akun user pasien yang valid', null, 400);
}

if ($no_rm === '') {
    sendResponse('error', 'Nomor RM wajib diisi', null, 400);
}

if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $tgl_lahir) ||
    !checkdate((int) substr($tgl_lahir, 5, 2), (int) substr($tgl_lahir, 8, 2), (int) substr($tgl_lahir, 0, 4))) {
    sendResponse('error', 'Tanggal lahir harus berformat YYYY-MM-DD dan valid', null, 422);
}

$today = new DateTimeImmutable('today', new DateTimeZone('Asia/Jakarta'));
if ($tgl_lahir > $today->format('Y-m-d')) {
    sendResponse('error', 'Tanggal lahir tidak boleh di masa depan', null, 422);
}

try {
    $pdo  = getConnection();
    $cekUser = $pdo->prepare("SELECT id FROM users WHERE id = ? AND role = 'pasien'");
    $cekUser->execute([$user_id]);
    if (!$cekUser->fetch(PDO::FETCH_ASSOC)) {
        sendResponse('error', 'Akun user tidak ditemukan atau bukan akun pasien', null, 422);
    }

    $cekRelasi = $pdo->prepare("SELECT id FROM pasien WHERE user_id = ?");
    $cekRelasi->execute([$user_id]);
    if ($cekRelasi->fetch(PDO::FETCH_ASSOC)) {
        sendResponse('error', 'Akun user sudah terhubung ke pasien lain', null, 409);
    }

    $stmt = $pdo->prepare("INSERT INTO pasien (user_id, nik, no_rm, nama, tgl_lahir, jenis_kelamin, alamat) VALUES (?, ?, ?, ?, ?, ?, ?)");
    $stmt->execute([$user_id, $nik, $no_rm, $nama, $tgl_lahir, $jenis_kelamin, $alamat]);

    sendResponse('success', 'Data Pasien Berhasil Ditambahkan', [
        'id'        => $pdo->lastInsertId(),
        'no_rm'     => $no_rm,
        'nama'      => $nama
    ], 201);
} catch (PDOException $e) {
    if ($e->getCode() === '23000') {
        sendResponse('error', 'Data pasien sudah terdaftar atau akun sudah digunakan', null, 409);
    }
    sendResponse('error', 'Gagal menyimpan data' . $e->getMessage(), null, 500);
}
