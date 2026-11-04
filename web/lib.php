<?php
// MyKlas · Laman jualan — fungsi bersama
// © 2026 MyKlas · Ts Abd Rahman. Hak cipta terpelihara.
declare(strict_types=1);
mb_internal_encoding('UTF-8');
date_default_timezone_set('Asia/Kuala_Lumpur');

const DATA_DIR = __DIR__ . '/data';
const COPYRIGHT = '© 2026 MyKlas · Ts Abd Rahman. Hak cipta terpelihara.';

function cfg(): array {
    static $c = null;
    if ($c === null) {
        $f = __DIR__ . '/config.php';
        $c = is_file($f) ? require $f : require __DIR__ . '/config.example.php';
    }
    return $c;
}

// ---------- Tetapan (boleh diubah oleh admin) ----------
const DEFAULTS = [
    'harga_basic'      => 29.90,
    'harga_advance'    => 49.90,
    'harga_upgrade'    => 20.00,
    'asal_basic'       => 0,      // harga asal dicoret (promosi); 0 = tiada
    'asal_advance'     => 0,
    'bank_nama'        => '',
    'bank_akaun'       => '',
    'bank_pemilik'     => '',
    'whatsapp'         => '',
    'qr_fail'          => '',     // assets/… selepas dimuat naik
    'fail_pemasang'    => 'MyKlas-Setup-1.0.1.exe',
    'versi'            => '1.0.1',
    'siri_seterusnya'  => 3,      // 1 & 2 sudah digunakan pembangun
];

function settings(): array {
    $s = read_json('tetapan.json', []);
    return array_merge(DEFAULTS, $s);
}
function save_settings(array $s): void { write_json('tetapan.json', $s); }

// ---------- Storan JSON dengan kunci fail ----------
function ensure_data(): void {
    if (!is_dir(DATA_DIR)) mkdir(DATA_DIR, 0750, true);
    if (!is_file(DATA_DIR . '/.htaccess')) file_put_contents(DATA_DIR . '/.htaccess', "Require all denied\nDeny from all\n");
}
function read_json(string $name, $def) {
    $f = DATA_DIR . '/' . $name;
    if (!is_file($f)) return $def;
    $v = json_decode((string)file_get_contents($f), true);
    return is_array($v) ? $v : $def;
}
function write_json(string $name, $v): void {
    ensure_data();
    $f = DATA_DIR . '/' . $name;
    $tmp = $f . '.tmp' . bin2hex(random_bytes(3));
    file_put_contents($tmp, json_encode($v, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    rename($tmp, $f);
}
/** Ubah data secara atomik (kunci eksklusif). */
function with_lock(callable $fn) {
    ensure_data();
    $h = fopen(DATA_DIR . '/.lock', 'c');
    flock($h, LOCK_EX);
    try { return $fn(); } finally { flock($h, LOCK_UN); fclose($h); }
}

// ---------- Pakej ----------
function packages(array $s): array {
    return [
        'basic'   => ['nama' => 'MyKlas Basic',   'harga' => (float)$s['harga_basic'],   'kod' => 'B'],
        'advance' => ['nama' => 'MyKlas Advance', 'harga' => (float)$s['harga_advance'], 'kod' => 'A'],
        'upgrade' => ['nama' => 'Naik taraf Basic → Advance', 'harga' => (float)$s['harga_upgrade'], 'kod' => 'A'],
    ];
}
function rm($n): string { return 'RM' . number_format((float)$n, 2, '.', ','); }

// ---------- Key (sama algoritma dengan aplikasi: src/core/license.js) ----------
const KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function key_check(string $serial, string $pkg): string {
    $h = hash_hmac('sha256', $serial . '|' . $pkg, cfg()['key_secret'], true);
    $o = '';
    for ($i = 0; $i < 4; $i++) $o .= KEY_ALPHABET[ord($h[$i]) % 32];
    return $o;
}
function make_key(int $n, string $pkg): string {
    $serial = str_pad((string)$n, 6, '0', STR_PAD_LEFT);
    return 'DSMK-' . $serial . '-' . key_check($serial, $pkg);
}
/** Semak key Basic sedia ada (untuk pesanan naik taraf). Pulang 'basic' | 'advance' | null. */
function key_package(string $key): ?string {
    $k = strtoupper(preg_replace('/\s+/', '', $key));
    if (!preg_match('/^DSMK-(\d{6})-([A-Z2-9]{4})$/', $k, $m)) return null;
    foreach (['A' => 'advance', 'B' => 'basic'] as $c => $p) if (hash_equals(key_check($m[1], $c), $m[2])) return $p;
    return null;
}

// ---------- Pesanan ----------
function orders(): array { return read_json('pesanan.json', []); }
function find_order(string $no): ?array {
    foreach (orders() as $o) if ($o['no'] === $no) return $o;
    return null;
}
function update_order(string $no, callable $fn): ?array {
    return with_lock(function () use ($no, $fn) {
        $all = orders(); $out = null;
        foreach ($all as $i => $o) if ($o['no'] === $no) { $all[$i] = $fn($o); $out = $all[$i]; }
        write_json('pesanan.json', $all);
        return $out;
    });
}
const STATUS = [
    'baru'   => 'Menunggu bayaran',
    'bukti'  => 'Bukti bayaran diterima',
    'selesai'=> 'Dibayar · key dihantar',
    'batal'  => 'Dibatalkan',
];

// ---------- Emel ----------
function send_mail(string $to, string $subject, string $body, ?string $replyTo = null): bool {
    $c = cfg();
    $from = $c['from_email'];
    $headers = [
        'From: ' . mb_encode_mimeheader($c['from_name'], 'UTF-8') . " <$from>",
        'Reply-To: ' . ($replyTo ?: $c['admin_email']),
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: 8bit',
    ];
    $body .= "\n\n--\nMyKlas · Sistem Pengurusan Guru\n" . COPYRIGHT . "\n";
    $ok = @mail($to, mb_encode_mimeheader($subject, 'UTF-8'), $body, implode("\r\n", $headers), '-f' . $from);
    // Log ringkas (untuk semak jika emel tidak sampai)
    ensure_data();
    file_put_contents(DATA_DIR . '/emel.log', date('c') . ' ' . ($ok ? 'OK ' : 'GAGAL ') . $to . ' · ' . $subject . "\n", FILE_APPEND);
    return $ok;
}

// ---------- Utiliti ----------
function e($s): string { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }
function base_url(): string {
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    $dir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/');
    if (str_ends_with($dir, '/admin')) $dir = substr($dir, 0, -6);
    return ($https ? 'https' : 'http') . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost') . $dir;
}
function wa_link(string $num, string $text): string {
    $n = preg_replace('/\D/', '', $num);
    if (str_starts_with($n, '0')) $n = '6' . $n;
    return 'https://wa.me/' . $n . '?text=' . rawurlencode($text);
}
function session_start_safe(): void {
    if (session_status() === PHP_SESSION_NONE) {
        session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax', 'secure' => !empty($_SERVER['HTTPS'])]);
        session_start();
    }
}
function csrf_token(): string {
    session_start_safe();
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(16));
    return $_SESSION['csrf'];
}
function csrf_check(): void {
    session_start_safe();
    if (!hash_equals($_SESSION['csrf'] ?? '', (string)($_POST['csrf'] ?? ''))) { http_response_code(400); exit('Sesi tamat. Sila muat semula halaman dan cuba lagi.'); }
}
function installer_info(array $s): array {
    $f = __DIR__ . '/muat-turun/' . basename($s['fail_pemasang']);
    $size = is_file($f) ? filesize($f) : 0;
    return ['url' => 'muat-turun/' . rawurlencode(basename($s['fail_pemasang'])), 'ada' => $size > 0, 'mb' => $size ? round($size / 1048576) : 0];
}

// ---------- Rekod lesen (key) ----------
// data/lesen.json: { "DSMK-…": { pakej, status: aktif|batal, nama, sekolah, emel, telefon, rujukan, dicipta,
//                                komputer: [{id, mula, akhir}], cubaan: [{id, masa}], semakan, sumber } }
function licences(): array {
    $l = read_json('lesen.json', null);
    if ($l === null) { // migrasi daripada kunci.json lama
        $l = [];
        foreach (read_json('kunci.json', []) as $k) $l[$k['key']] = ['pakej' => $k['pakej'], 'status' => 'aktif', 'nama' => $k['nama'] ?? '', 'sekolah' => '', 'emel' => $k['emel'] ?? '', 'telefon' => '', 'rujukan' => $k['rujukan'] ?? '', 'dicipta' => $k['masa'] ?? date('c'), 'komputer' => [], 'cubaan' => [], 'semakan' => null, 'sumber' => 'laman'];
        if ($l) write_json('lesen.json', $l);
    }
    return $l;
}
function licence_save(string $key, array $patch): array {
    return with_lock(function () use ($key, $patch) {
        $l = licences();
        $l[$key] = array_merge($l[$key] ?? ['pakej' => key_package($key) ?? 'advance', 'status' => 'aktif', 'nama' => '', 'sekolah' => '', 'emel' => '', 'telefon' => '', 'rujukan' => '', 'dicipta' => date('c'), 'komputer' => [], 'cubaan' => [], 'semakan' => null, 'sumber' => 'luar'], $patch);
        write_json('lesen.json', $l);
        return $l[$key];
    });
}
/** Jana key baharu (siri seterusnya) atau key naik taraf (siri sama, pakej A). */
function new_key(string $pakej, array $info, string $keyLama = ''): string {
    if ($pakej === 'upgrade') {
        preg_match('/^DSMK-(\d{6})-/', strtoupper($keyLama), $m);
        $key = make_key((int)$m[1], 'A');
    } else {
        $key = with_lock(function () use ($pakej) {
            $s = settings();
            $n = max(1, (int)$s['siri_seterusnya']);
            $s['siri_seterusnya'] = $n + 1;
            save_settings($s);
            return make_key($n, $pakej === 'basic' ? 'B' : 'A');
        });
    }
    licence_save($key, array_merge(['pakej' => $pakej === 'basic' ? 'basic' : 'advance', 'status' => 'aktif', 'dicipta' => date('c'), 'sumber' => 'laman', 'naik_taraf_dari' => $pakej === 'upgrade' ? strtoupper($keyLama) : ''], $info));
    if ($pakej === 'upgrade' && $keyLama) licence_save(strtoupper($keyLama), ['dinaik_taraf' => $key]);
    return $key;
}
function issue_key(array $o): string {
    return new_key($o['pakej'], ['nama' => $o['nama'], 'sekolah' => $o['sekolah'] ?? '', 'emel' => $o['emel'], 'telefon' => $o['telefon'] ?? '', 'rujukan' => $o['no']], $o['key_lama'] ?? '');
}
/** Status paparan bagi satu rekod. */
function licence_state(array $r): string {
    if (($r['status'] ?? '') === 'batal') return 'Dibatalkan';
    if (!empty($r['cubaan'])) return '2 komputer';
    if (empty($r['komputer'])) return 'Belum diaktif';
    return 'Aktif';
}
function wa_key_message(string $nama, string $key, string $pakej): string {
    $p = $pakej === 'basic' ? 'Basic' : 'Advance';
    return "Salam {$nama},\n\nTerima kasih kerana membeli MyKlas {$p}. Ini key lesen anda:\n\n{$key}\n\nCara aktifkan: buka MyKlas › Lesen (atau \"Saya sudah ada key lesen\"), tampal key dan tekan Aktifkan. Pengaktifan memerlukan internet seketika.\nSatu key untuk satu komputer.\n\nMuat turun: " . base_url() . "/#muat-turun";
}

function key_email(array $o): bool {
    $p = packages(settings());
    return send_mail($o['emel'], "Key lesen MyKlas anda — {$o['no']}",
"Salam {$o['nama']},

Bayaran anda telah disahkan. Terima kasih kerana memilih MyKlas!

Pakej : {$p[$o['pakej']]['nama']}
Key   : {$o['key']}

Cara mengaktifkan:
1. Buka MyKlas.
2. Pilih \"Saya sudah ada key lesen\" (atau menu Tetapan › Lesen).
3. Tampal key di atas dan tekan Aktifkan.
" . ($o['pakej'] === 'upgrade' ? "\nNota: key Advance anda menggunakan nombor siri yang sama dengan key Basic, tetapi 4 huruf terakhir berbeza. Masukkan key baharu ini di menu Lesen.\n" : '') . "
Satu key untuk satu komputer. Simpan emel ini untuk rujukan.

Halaman pesanan: " . base_url() . "/pesanan.php?no={$o['no']}&t={$o['t']}");
}
/** Emel key bagi key yang dijana manual (Penjana Key). */
function key_email_manual(string $emel, string $nama, string $key, string $pakej): bool {
    return send_mail($emel, 'Key lesen MyKlas anda', wa_key_message($nama, $key, $pakej) . "\n\nSimpan emel ini untuk rujukan.");
}

// ---------- Mesej kepada pengguna aplikasi ----------
const MSG_KIND = ['info' => 'Makluman', 'update' => 'Kemas Kini', 'penting' => 'Penting', 'promo' => 'Promosi'];
const MSG_STYLE = [
    'info'    => ['bg' => '#FFFFFF', 'bd' => '#E7E2D8', 'tag' => '#141414', 'fg' => '#FFFFFF'],
    'update'  => ['bg' => '#FBF6E9', 'bd' => '#E7D9B0', 'tag' => '#C9A227', 'fg' => '#141414'],
    'penting' => ['bg' => '#FFF1EB', 'bd' => '#F2C9B5', 'tag' => '#9A3412', 'fg' => '#FFFFFF'],
    'promo'   => ['bg' => '#F6EED8', 'bd' => '#E7D9B0', 'tag' => '#7A6118', 'fg' => '#FFFFFF'],
];
const MSG_DISPLAY = ['banner' => 'Sepanduk di atas Papan Pemuka', 'popup' => 'Tetingkap timbul (wajib dibaca)', 'senarai' => 'Senarai Mesej sahaja (senyap)'];
const MSG_TARGET = ['percubaan' => 'Pengguna percubaan', 'basic' => 'Pakej Basic', 'advance' => 'Pakej Advance', 'tamat' => 'Percubaan tamat'];
function messages_all(): array { return read_json('mesej.json', []); }
/** Sah untuk satu pemasangan? (sasaran pakej, versi lama, key tertentu, tempoh) */
function message_matches(array $m, ?string $target = null, string $ver = '', string $key = ''): bool {
    $today = date('Y-m-d');
    if (empty($m['aktif'])) return false;
    if (!empty($m['mula']) && $m['mula'] > $today) return false;
    if (!empty($m['tamat']) && $m['tamat'] < $today) return false;
    if ($target !== null && !empty($m['sasaran']) && !in_array($target, $m['sasaran'], true)) return false;
    if (!empty($m['versi_bawah']) && ($ver === '' || version_compare($ver, $m['versi_bawah'], '>='))) return false;
    if (!empty($m['keys']) && !in_array(strtoupper($key), $m['keys'], true)) return false;
    return true;
}
function messages_live(?string $target = null, string $ver = '', string $key = '', bool $admin = false): array {
    return array_values(array_filter(messages_all(), fn($m) => $admin
        ? (!empty($m['aktif']) && (empty($m['mula']) || $m['mula'] <= date('Y-m-d')) && (empty($m['tamat']) || $m['tamat'] >= date('Y-m-d')))
        : message_matches($m, $target, $ver, $key)));
}
/** Pemasangan aktif (30 hari) — ID rawak tanpa nama daripada aplikasi. */
function installs_active(int $days = 30): array {
    $cut = date('c', time() - $days * 86400);
    return array_filter(read_json('pemasangan.json', []), fn($x) => ($x['akhir'] ?? '') >= $cut);
}
