<?php
// MyKlas · Titik akhir mesej untuk aplikasi (GET ?action=messages&sasaran=percubaan|basic|advance|tamat&v=1.0.4)
// © 2026 MyKlas · Ts Abd Rahman. Hak cipta terpelihara.
require dirname(__DIR__) . '/lib.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
$t = (string)($_GET['sasaran'] ?? '');
$target = array_key_exists($t, MSG_TARGET) ? $t : null;
$items = array_map(fn($m) => [
    'id' => $m['id'], 'title' => $m['tajuk'], 'body' => $m['isi'], 'kind' => $m['jenis'], 'url' => $m['pautan'] ?: null,
], messages_live($target));
// Statistik ringkas (tanpa data peribadi): kiraan semakan harian ikut sasaran & versi
try {
    with_lock(function () use ($target) {
        $st = read_json('mesej-statistik.json', []);
        $d = date('Y-m-d'); $k = ($target ?: 'lain') . '|' . substr(preg_replace('/[^0-9.]/', '', (string)($_GET['v'] ?? '')), 0, 12);
        $st[$d][$k] = ($st[$d][$k] ?? 0) + 1;
        if (count($st) > 60) $st = array_slice($st, -60, null, true);
        write_json('mesej-statistik.json', $st);
    });
} catch (Throwable $e) { /* abaikan */ }
echo json_encode(['ok' => true, 'items' => $items], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
