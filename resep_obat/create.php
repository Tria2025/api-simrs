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

$rekam_medis_id = trim($input['rekam_medis_id'] ?? '');
$nama_obat = trim($input['nama_obat'] ?? '');
$dosis = trim($input['dosis'] ?? '');
$jumlah = trim($input['jumlah'] ?? '');

if (!preg_match('/^[1-9][0-9]*$/', $rekam_medis_id)) {
    sendResponse('error', 'Rekam medis wajib dipilih', null, 422);
}
if (!preg_match('/^.{2,150}$/us', $nama_obat)) {
    sendResponse('error', 'Nama obat wajib diisi minimal 2 karakter', null, 422);
}
if (!preg_match('/^.{3,100}$/us', $dosis)) {
    sendResponse('error', 'Dosis wajib diisi 3 sampai 100 karakter', null, 422);
}
if (!preg_match('/^[1-9][0-9]{0,2}$/', $jumlah)) {
    sendResponse('error', 'Jumlah harus bilangan bulat antara 1 dan 999', null, 422);
}

try {
    $pdo = getConnection();
    $cekRekamMedis = $pdo->prepare("SELECT id FROM rekam_medis WHERE id = ?");
    $cekRekamMedis->execute([$rekam_medis_id]);
    if (!$cekRekamMedis->fetch(PDO::FETCH_ASSOC)) {
        sendResponse('error', 'Rekam medis tidak ditemukan', null, 422);
    }

    $cekDuplikat = $pdo->prepare(
        "SELECT id FROM resep_obat
         WHERE rekam_medis_id = ? AND nama_obat = ? AND dosis = ? AND jumlah = ?
         LIMIT 1"
    );
    $cekDuplikat->execute([$rekam_medis_id, $nama_obat, $dosis, $jumlah]);
    if ($cekDuplikat->fetch(PDO::FETCH_ASSOC)) {
        sendResponse('error', 'Obat dengan dosis dan jumlah yang sama sudah ada pada rekam medis ini', null, 409);
    }

    $stmt = $pdo->prepare(
        "INSERT INTO resep_obat (rekam_medis_id, nama_obat, dosis, jumlah) VALUES (?, ?, ?, ?)"
    );
    $stmt->execute([$rekam_medis_id, $nama_obat, $dosis, $jumlah]);

    sendResponse('success', 'Data resep obat Berhasil Ditambahkan', [
        'id'        => $pdo->lastInsertId(),
        'nama_obat' => $nama_obat,
        'dosis'    => $dosis
    ], 201);
} catch (PDOException $e) {
    sendResponse('error', 'Gagal menyimpan data', null, 500);
}
