<?php
header('Access-Control-Allow-Origin: *');
require_once '../config/database.php';
require_once '../helpers/response.php';

$id     = $_GET['id'] ?? null;
$search = trim($_GET['q'] ?? '');
if ($search === '' && $id !== null) {
    $search = trim($id, "% \t\n\r\0\x0B");
}
$pdo    = getConnection();

if ($search !== '') {
    $stmt = $pdo->prepare("SELECT * FROM poli WHERE nama_poli LIKE ? ORDER BY id ASC");
    $stmt->execute(['%' . $search . '%']);
    $data = $stmt->fetchAll(PDO::FETCH_ASSOC);
    sendResponse('success', 'Hasil pencarian poli berhasil diambil', $data);
} else {
    $stmt = $pdo->query("SELECT * FROM poli ORDER BY id ASC");
    $data = $stmt->fetchAll(PDO::FETCH_ASSOC);
    sendResponse('success', 'Daftar poli berhasil diambil', $data);
}
