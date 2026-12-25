<?php
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=UTF-8');

require_once '../config/database.php';
require_once '../helpers/response.php';

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    sendResponse('error', 'Method harus GET', null, 405);
}

$pasienId = trim($_GET['pasien_id'] ?? '');
if ($pasienId !== '' && !preg_match('/^[1-9]\d*$/', $pasienId)) {
    sendResponse('error', 'Id pasien tidak valid', null, 400);
}

try {
    $pdo = getConnection();
    if ($pasienId === '') {
        $stmt = $pdo->query("SELECT u.id, u.nama, u.email
            FROM users u
            LEFT JOIN pasien p ON p.user_id = u.id
            WHERE u.role = 'pasien' AND p.id IS NULL
            ORDER BY u.nama ASC");
    } else {
        $stmt = $pdo->prepare("SELECT u.id, u.nama, u.email
            FROM users u
            LEFT JOIN pasien p ON p.user_id = u.id
            WHERE u.role = 'pasien' AND (p.id IS NULL OR p.id = ?)
            ORDER BY u.nama ASC");
        $stmt->execute([$pasienId]);
    }

    sendResponse('success', 'Daftar akun pasien berhasil diambil', $stmt->fetchAll(PDO::FETCH_ASSOC));
} catch (PDOException $e) {
    sendResponse('error', 'Gagal memuat akun pasien', null, 500);
}
