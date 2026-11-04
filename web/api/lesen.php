<?php
// MyKlas · Pelayan lesen (dipanggil oleh aplikasi; POST body JSON)
//   {action:'trial',    machineId, start}                → {ok, start}
//   {action:'activate', key, machineId, name, school}    → {ok, pkg} | {ok:false, reason: digunakan|dibatalkan|tidak-sah}
//   {action:'check',    key, machineId}                  → {ok, pkg} | {ok:false, reason}
//   {action:'deactivate', key, machineId}                → {ok}   (guru pindah ke komputer lain)
// Satu key = satu komputer. Admin boleh Batalkan / Pulihkan / Set semula komputer di /admin/ › Key & Lesen.
// © 2026 MyKlas · Ts Abd Rahman. Hak cipta terpelihara.
require dirname(__DIR__) . '/lib.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
function out(array $a): void { echo json_encode($a, JSON_UNESCAPED_UNICODE); exit; }

$p = json_decode((string)file_get_contents('php://input'), true);
if (!is_array($p)) out(['ok' => false, 'reason' => 'permintaan-tidak-sah']);
$action = (string)($p['action'] ?? '');
$mid = preg_match('/^PC-[A-Z2-9]{4}-[A-Z2-9]{4}$/', (string)($p['machineId'] ?? '')) ? $p['machineId'] : '';
if (!$mid) out(['ok' => false, 'reason' => 'id-komputer']);

if ($action === 'trial') {
    $start = (int)($p['start'] ?? 0);
    if ($start < 1700000000000 || $start > (time() + 86400) * 1000) $start = time() * 1000;
    $r = with_lock(function () use ($mid, $start) {
        $t = read_json('percubaan.json', []);
        if (!isset($t[$mid])) $t[$mid] = ['mula' => $start, 'daftar' => date('c')];
        $t[$mid]['akhir'] = date('c');
        write_json('percubaan.json', $t);
        return $t[$mid]['mula'];
    });
    out(['ok' => true, 'start' => $r]);
}

$key = strtoupper(preg_replace('/\s+/', '', (string)($p['key'] ?? '')));
$pkg = key_package($key);
if (!$pkg) out(['ok' => false, 'reason' => 'tidak-sah']);

if ($action === 'activate' || $action === 'check') {
    $res = with_lock(function () use ($key, $pkg, $mid, $action, $p) {
        $all = licences();
        $r = $all[$key] ?? ['pakej' => $pkg, 'status' => 'aktif', 'nama' => '', 'sekolah' => '', 'emel' => '', 'telefon' => '', 'rujukan' => '', 'dicipta' => date('c'), 'komputer' => [], 'cubaan' => [], 'semakan' => null, 'sumber' => 'luar'];
        $r['semakan'] = date('c');
        if ($action === 'activate') {
            if (!$r['nama'] && !empty($p['name'])) $r['nama'] = mb_substr((string)$p['name'], 0, 100);
            if (!$r['sekolah'] && !empty($p['school'])) $r['sekolah'] = mb_substr((string)$p['school'], 0, 120);
        }
        $ids = array_column($r['komputer'], 'id');
        if (($r['status'] ?? '') === 'batal') { $out = ['ok' => false, 'reason' => 'dibatalkan']; }
        elseif (!$ids || in_array($mid, $ids, true)) {
            // Komputer pertama didaftarkan (atau komputer yang sama)
            if (!$ids) $r['komputer'][] = ['id' => $mid, 'mula' => date('c'), 'akhir' => date('c')];
            else foreach ($r['komputer'] as &$c) if ($c['id'] === $mid) $c['akhir'] = date('c');
            unset($c);
            $r['cubaan'] = array_values(array_filter($r['cubaan'], fn($x) => $x['id'] !== $mid)); // pemindahan sah
            $out = ['ok' => true, 'pkg' => $pkg];
        } else {
            // Key sudah didaftarkan pada komputer lain → rekod cubaan
            $seen = false;
            foreach ($r['cubaan'] as &$c) if ($c['id'] === $mid) { $c['masa'] = date('c'); $seen = true; }
            unset($c);
            if (!$seen) $r['cubaan'][] = ['id' => $mid, 'masa' => date('c')];
            $out = ['ok' => false, 'reason' => 'digunakan'];
        }
        $all[$key] = $r;
        write_json('lesen.json', $all);
        return $out;
    });
    out($res);
}
if ($action === 'deactivate') {
    $res = with_lock(function () use ($key, $mid) {
        $all = licences();
        if (!isset($all[$key])) return ['ok' => true];
        $r = $all[$key];
        $before = count($r['komputer']);
        $r['komputer'] = array_values(array_filter($r['komputer'], fn($c) => $c['id'] !== $mid));
        if (count($r['komputer']) === $before) return ['ok' => false, 'reason' => 'bukan-komputer-ini'];
        $r['nyahaktif'][] = ['id' => $mid, 'masa' => date('c')];
        $r['semakan'] = date('c');
        $all[$key] = $r;
        write_json('lesen.json', $all);
        return ['ok' => true];
    });
    out($res);
}
out(['ok' => false, 'reason' => 'tindakan-tidak-dikenali']);
