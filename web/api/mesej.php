<?php
// MyKlas · Titik akhir mesej untuk aplikasi
//   GET ?action=messages&sasaran=percubaan|basic|advance|tamat&v=1.0.6&pid=<id rawak>&key=<DSMK…>
//   GET ?action=read&pid=<id>&ids=m1,m2      (lapor mesej telah dibaca)
// © 2026 MyKlas · Ts Abd Rahman. Hak cipta terpelihara.
require dirname(__DIR__) . '/lib.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

$pid = preg_match('/^[a-f0-9-]{16,40}$/i', (string)($_GET['pid'] ?? '')) ? strtolower($_GET['pid']) : '';
$action = (string)($_GET['action'] ?? 'messages');

if ($action === 'read') {
    $ids = array_slice(array_filter(explode(',', (string)($_GET['ids'] ?? '')), fn($x) => preg_match('/^[a-z0-9]{4,40}$/i', $x)), 0, 50);
    if ($pid && $ids) with_lock(function () use ($pid, $ids) {
        $r = read_json('mesej-baca.json', []);
        foreach ($ids as $id) $r[$id][$pid] = $r[$id][$pid] ?? date('c');
        write_json('mesej-baca.json', $r);
    });
    echo json_encode(['ok' => true]); exit;
}

$t = (string)($_GET['sasaran'] ?? '');
$target = array_key_exists($t, MSG_TARGET) ? $t : null;
$ver = substr(preg_replace('/[^0-9.]/', '', (string)($_GET['v'] ?? '')), 0, 12);
$key = strtoupper(substr(preg_replace('/[^A-Za-z0-9-]/', '', (string)($_GET['key'] ?? '')), 0, 20));
$live = messages_live($target, $ver, $key);
$items = array_map(fn($m) => [
    'id' => $m['id'], 'title' => $m['tajuk'], 'body' => $m['isi'], 'kind' => $m['jenis'], 'url' => $m['pautan'] ?: null,
    'button' => $m['butang'] ?? null, 'display' => $m['papar'] ?? 'banner',
], $live);

// Kiraan: pemasangan aktif & mesej diterima (tanpa data peribadi)
if ($pid) {
    try {
        with_lock(function () use ($pid, $target, $ver, $live) {
            $ins = read_json('pemasangan.json', []);
            $ins[$pid] = ['sasaran' => $target, 'versi' => $ver, 'akhir' => date('c'), 'mula' => $ins[$pid]['mula'] ?? date('c')];
            write_json('pemasangan.json', $ins);
            if ($live) {
                $got = read_json('mesej-terima.json', []);
                foreach ($live as $m) $got[$m['id']][$pid] = $got[$m['id']][$pid] ?? date('c');
                write_json('mesej-terima.json', $got);
            }
        });
    } catch (Throwable $e) { /* abaikan */ }
}
echo json_encode(['ok' => true, 'items' => $items], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
