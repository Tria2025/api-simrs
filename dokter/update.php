<?php
header('Access-Control-Allow-Origin: *'); // XML
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=UTF-8');

require_once '../config/database.php';
require_once '../helpers/response.php';


$id = trim($_GET['id'] ?? '');
$nama = trim($_GET['nama'] ?? '');
$spesialisasi = trim($_GET['spesialisasi'] ?? '');
$no_sip = trim($_GET['no_sip'] ?? '');
if ($id === '' || $nama === '') {
    sendResponse('error', 'Id dan Nama dokter wajib diisi', null, 400);
}

if ($spesialisasi === '') {
    sendResponse('error', 'Spesialisasi wajib diisi', null, 422);
}

if ($no_sip === '') {
    sendResponse('error', 'No. SIP wajib diisi', null, 422);
}

if (!preg_match('~^[A-Za-z0-9][A-Za-z0-9./-]{0,49}$~D', $no_sip)) {
    sendResponse('error', 'Format No. SIP tidak valid', null, 422);
}

try {
    $pdo = getConnection();
    $cek = $pdo->prepare("SELECT id FROM dokter WHERE id = ?");
    $cek->execute([$id]);
    if (!$cek->fetch(PDO::FETCH_ASSOC)) {
        sendResponse('error', 'Data dokter tidak ditemukan', null, 404);
    }

    $cekSip = $pdo->prepare("SELECT id FROM dokter WHERE no_sip = ? AND id <> ?");
    $cekSip->execute([$no_sip, $id]);
    if ($cekSip->fetch(PDO::FETCH_ASSOC)) {
        sendResponse('error', 'No. SIP sudah terdaftar', null, 409);
    }

    $stmt = $pdo->prepare("UPDATE dokter SET nama = ?, spesialisasi = ?, no_sip = ? WHERE id = ?");
    $stmt->execute([$nama, $spesialisasi, $no_sip, $id]);

    sendResponse('success', 'Data Dokter Berhasil diperbarui', [
        'id' => $id,
        'nama' => $nama,
        'spesialisasi' => $spesialisasi,
        'no_sip' => $no_sip
    ], 200);
} catch (PDOException $e) {
    if ($e->getCode() === '23000') {
        sendResponse('error', 'No. SIP sudah terdaftar', null, 409);
    }
    sendResponse('error', 'Gagal memperbarui data', null, 500);
}
