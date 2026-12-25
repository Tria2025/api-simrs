<?php
header('Access-Control-Allow-Origin: *');
require_once '../config/database.php';
require_once '../helpers/response.php';

$id     = $_GET['id'] ?? null;
$pdo    = getConnection();

if ($id) {
    $stmt = $pdo->prepare("SELECT
        a.id,
        a.dokter_id,
        c.nama AS nama_dokter,
        a.poli_id,
        b.nama_poli,
        a.hari,
        a.jam_mulai,
        a.jam_selesai,
        a.kuota
        FROM jadwal_praktik a
        LEFT JOIN poli b ON a.poli_id = b.id
        LEFT JOIN dokter c ON a.dokter_id = c.id
        WHERE a.id = ?");
    $stmt->execute([$id]);
    $data   = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$data) {
        sendResponse('error', 'Data jadwal praktik tidak ditemukan', null, 404);
    }
    sendResponse('success', 'Data jadwal praktik ditemukan', $data);
} else {
    $stmt = $pdo->query("SELECT
        a.id,
        a.dokter_id,
        c.nama AS nama_dokter,
        a.poli_id,
        b.nama_poli,
        a.hari,
        a.jam_mulai,
        a.jam_selesai,
        a.kuota
        FROM jadwal_praktik a
        LEFT JOIN poli b ON a.poli_id = b.id
        LEFT JOIN dokter c ON a.dokter_id = c.id
        ORDER BY a.id ASC");
    $data   = $stmt->fetchAll(PDO::FETCH_ASSOC);
    sendResponse('success', 'Daftar jadwal praktik berhasil diambil', $data);
}
