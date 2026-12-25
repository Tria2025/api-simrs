<?php
header('Access-Control-Allow-Origin: *'); // XML
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=UTF-8');

require_once '../config/database.php';
require_once '../helpers/response.php';


$id = trim($_GET['id'] ?? '');
$user_id = trim($_GET['user_id'] ?? '');
$nik = trim($_GET['nik'] ?? '');
$no_rm = trim($_GET['no_rm'] ?? '');
$nama = trim($_GET['nama'] ?? '');
$tgl_lahir = trim($_GET['tgl_lahir'] ?? '');
$jenis_kelamin = trim($_GET['jenis_kelamin'] ?? '');
$alamat = trim($_GET['alamat'] ?? '');
if ($id === '') {
    sendResponse('error', 'Id pasien wajib diisi', null, 400);
}

if (!preg_match('/^[1-9]\d*$/', $user_id)) {
    sendResponse('error', 'Pilih akun user pasien yang valid', null, 400);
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
    $pdo = getConnection();
    $cek = $pdo->prepare("SELECT id FROM pasien WHERE id = ?");
    $cek->execute([$id]);
    if (!$cek->fetch(PDO::FETCH_ASSOC)) {
        sendResponse('error', 'Data pasien tidak ditemukan', null, 404);
    }

    $cekUser = $pdo->prepare("SELECT id FROM users WHERE id = ? AND role = 'pasien'");
    $cekUser->execute([$user_id]);
    if (!$cekUser->fetch(PDO::FETCH_ASSOC)) {
        sendResponse('error', 'Akun user tidak ditemukan atau bukan akun pasien', null, 422);
    }

    $cekRelasi = $pdo->prepare("SELECT id FROM pasien WHERE user_id = ? AND id <> ?");
    $cekRelasi->execute([$user_id, $id]);
    if ($cekRelasi->fetch(PDO::FETCH_ASSOC)) {
        sendResponse('error', 'Akun user sudah terhubung ke pasien lain', null, 409);
    }

    $stmt = $pdo->prepare("UPDATE pasien SET user_id=?, nik=?, no_rm=?, nama=?, tgl_lahir=?, jenis_kelamin=?, alamat=? WHERE id=?");
    $stmt->execute([$user_id, $nik, $no_rm, $nama, $tgl_lahir, $jenis_kelamin, $alamat, $id]);

    sendResponse('success', 'Data Pasien Berhasil diperbarui', [
        'id' => $id,
        'no_rm' => $no_rm,
        'nama' => $nama
    ], 200);
} catch (PDOException $e) {
    if ($e->getCode() === '23000') {
        sendResponse('error', 'Data pasien sudah terdaftar atau akun sudah digunakan', null, 409);
    }
    sendResponse('error', 'Gagal memperbarui data', null, 500);
}
