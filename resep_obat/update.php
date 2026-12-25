<?php
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=UTF-8');

require_once '../config/database.php';
require_once '../helpers/response.php';

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    sendResponse('error', 'Method harus POST', null, 405);
}

$id = trim($_GET['id'] ?? '');
$rekam_medis_id = trim($_GET['rekam_medis_id'] ?? '');
$nama_obat = trim($_GET['nama_obat'] ?? '');
$dosis = trim($_GET['dosis'] ?? '');
$jumlah = trim($_GET['jumlah'] ?? '');

if (!preg_match('/^[1-9][0-9]*$/', $id)) {
    sendResponse('error', 'Id resep tidak valid', null, 400);
}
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
    $cekResep = $pdo->prepare("SELECT id FROM resep_obat WHERE id = ?");
    $cekResep->execute([$id]);
    if (!$cekResep->fetch(PDO::FETCH_ASSOC)) {
        sendResponse('error', 'Data resep tidak ditemukan', null, 404);
    }

    $cekRekamMedis = $pdo->prepare("SELECT id FROM rekam_medis WHERE id = ?");
    $cekRekamMedis->execute([$rekam_medis_id]);
    if (!$cekRekamMedis->fetch(PDO::FETCH_ASSOC)) {
        sendResponse('error', 'Rekam medis tidak ditemukan', null, 422);
    }

    $cekDuplikat = $pdo->prepare(
        "SELECT id FROM resep_obat
         WHERE rekam_medis_id = ? AND nama_obat = ? AND dosis = ? AND jumlah = ? AND id <> ?
         LIMIT 1"
    );
    $cekDuplikat->execute([$rekam_medis_id, $nama_obat, $dosis, $jumlah, $id]);
    if ($cekDuplikat->fetch(PDO::FETCH_ASSOC)) {
        sendResponse('error', 'Obat dengan dosis dan jumlah yang sama sudah ada pada rekam medis ini', null, 409);
    }

    $stmt = $pdo->prepare(
        "UPDATE resep_obat
         SET rekam_medis_id = ?, nama_obat = ?, dosis = ?, jumlah = ?
         WHERE id = ?"
    );
    $stmt->execute([$rekam_medis_id, $nama_obat, $dosis, $jumlah, $id]);

    sendResponse('success', 'Data resep obat berhasil diperbarui', [
        'id' => $id,
        'rekam_medis_id' => $rekam_medis_id,
        'nama_obat' => $nama_obat,
        'dosis' => $dosis,
        'jumlah' => $jumlah,
    ], 200);
} catch (PDOException $e) {
    sendResponse('error', 'Gagal memperbarui data resep obat', null, 500);
}
