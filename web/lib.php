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
// ---------- Stripe (Checkout dihoskan Stripe; tiada data kad melalui pelayan kita) ----------
// Kunci disimpan oleh Admin › Harga Lesen dalam data/stripe.json (folder data/ disekat daripada pelayar).
// Nilai dalam config.php (stripe_secret / stripe_webhook_secret) masih diterima sebagai sandaran.
function stripe_store(): array { return read_json('stripe.json', []); }
function stripe_store_save(array $v): void { write_json('stripe.json', $v); @chmod(DATA_DIR . '/stripe.json', 0600); }
function stripe_key(): string { $s = stripe_store(); return (string)($s['secret'] ?? '') ?: (string)(cfg()['stripe_secret'] ?? ''); }
function stripe_whsec(): string { $s = stripe_store(); return (string)($s['whsec'] ?? '') ?: (string)(cfg()['stripe_webhook_secret'] ?? ''); }
function stripe_key_ok(string $k): bool { return (bool)preg_match('/^(sk|rk)_(test|live)_[A-Za-z0-9]{10,}$/', $k); }
function stripe_on(): bool { return stripe_key_ok(stripe_key()); }
function stripe_test(): bool { return (bool)preg_match('/^(sk|rk)_test_/', stripe_key()); }
/** Papar kunci tersembunyi, cth. sk_live_…a1B2 */
function stripe_mask(string $k): string { return $k === '' ? '' : (preg_match('/^(\w+?_(?:test|live)_)/', $k, $m) ? $m[1] : substr($k, 0, 6)) . '…' . substr($k, -4); }
function stripe_hook_url(): string { return base_url() . '/api/stripe.php'; }
const STRIPE_EVENTS = ['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'checkout.session.async_payment_failed'];
/** Panggil API Stripe (borang x-www-form-urlencoded). Pulang tatasusunan JSON atau buang RuntimeException. */
function stripe_req(string $method, string $path, array $params = [], ?string $key = null): array {
    $ch = curl_init((cfg()['stripe_api_base'] ?? 'https://api.stripe.com/v1/') . ltrim($path, '/') . ($method === 'GET' && $params ? '?' . http_build_query($params) : ''));
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 30, CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_USERPWD => ($key ?? stripe_key()) . ':',
        CURLOPT_HTTPHEADER => ['Stripe-Version: 2024-06-20'],
    ]);
    if ($method !== 'GET') curl_setopt($ch, CURLOPT_POSTFIELDS, http_build_query($params));
    $raw = curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE); $cerr = curl_error($ch); curl_close($ch);
    if ($raw === false) throw new RuntimeException('Tidak dapat menghubungi Stripe: ' . $cerr);
    $j = json_decode((string)$raw, true);
    if ($code >= 400 || !is_array($j)) throw new RuntimeException('Stripe: ' . ($j['error']['message'] ?? "ralat HTTP $code"));
    return $j;
}
/** Cipta sesi Stripe Checkout bagi pesanan; pulang URL halaman bayaran Stripe. */
function stripe_checkout(array $o): string {
    $p = packages(settings())[$o['pakej']];
    $back = base_url() . '/pesanan.php?no=' . rawurlencode($o['no']) . '&t=' . $o['t'];
    $sess = stripe_req('POST', 'checkout/sessions', [
        'mode' => 'payment',
        'line_items' => [[
            'quantity' => 1,
            'price_data' => ['currency' => 'myr', 'unit_amount' => (int)round($o['harga'] * 100),
                'product_data' => ['name' => $p['nama'], 'description' => 'Lesen seumur hidup · 1 komputer · pesanan ' . $o['no']]],
        ]],
        'customer_email' => $o['emel'],
        'client_reference_id' => $o['no'],
        'metadata' => ['no' => $o['no'], 'pakej' => $o['pakej']],
        'payment_intent_data' => ['description' => "MyKlas {$o['no']} · {$p['nama']}", 'metadata' => ['no' => $o['no']]],
        'locale' => 'ms',
        'success_url' => $back . '&sesi={CHECKOUT_SESSION_ID}',
        'cancel_url' => $back . '&batal=1',
        'expires_at' => time() + 23 * 3600,
    ]);
    update_order($o['no'], function ($x) use ($sess) { $x['stripe_sesi'] = $sess['id']; $x['kaedah'] = 'stripe'; return $x; });
    return $sess['url'];
}
/**
 * Simpan & Uji (Admin): sahkan kunci dengan Stripe, sediakan webhook ke api/stripe.php, simpan dalam data/stripe.json.
 * $secret / $whsec kosong = kekalkan nilai sedia ada. Pulang [ok(bool), mesej(string)].
 */
function stripe_setup(string $secret, string $whsec, bool $autoHook): array {
    $cur = stripe_store();
    $key = $secret !== '' ? $secret : stripe_key();
    if ($key === '') return [false, 'Sila isi Secret key Stripe (sk_test_… atau sk_live_…).'];
    if (!stripe_key_ok($key)) return [false, 'Secret key tidak sah. Ia bermula dengan sk_test_ atau sk_live_ (Developers › API keys). Jangan guna Publishable key (pk_…).'];
    if ($whsec !== '' && !preg_match('/^whsec_[A-Za-z0-9]{10,}$/', $whsec)) return [false, 'Webhook signing secret tidak sah — ia bermula dengan whsec_.'];
    $sameKey = $key === (string)($cur['secret'] ?? '');
    try {
        $acc = stripe_req('GET', 'account', [], $key);
    } catch (Throwable $e) { return [false, 'Stripe menolak kunci ini: ' . $e->getMessage()]; }
    $live = (bool)preg_match('/^(sk|rk)_live_/', $key);
    $url = stripe_hook_url();
    $new = ['secret' => $key, 'whsec' => $whsec !== '' ? $whsec : ($sameKey ? (string)($cur['whsec'] ?? '') : ''), 'hook_id' => $sameKey ? ($cur['hook_id'] ?? '') : '',
        'mod' => $live ? 'live' : 'test', 'akaun' => (string)($acc['business_profile']['name'] ?? $acc['settings']['dashboard']['display_name'] ?? $acc['email'] ?? $acc['id'] ?? ''),
        'akaun_id' => (string)($acc['id'] ?? ''), 'negara' => (string)($acc['country'] ?? ''), 'mata_wang' => (string)($acc['default_currency'] ?? ''),
        'caj_dibenarkan' => (bool)($acc['charges_enabled'] ?? false), 'diuji' => date('c')];
    $notes = [];
    // Webhook: cari endpoint dengan URL laman ini
    try {
        $list = stripe_req('GET', 'webhook_endpoints', ['limit' => 100], $key)['data'] ?? [];
        $mine = array_values(array_filter($list, fn($h) => ($h['url'] ?? '') === $url));
        if ($mine && $new['whsec'] !== '') {
            $new['hook_id'] = $mine[0]['id'];
            $missing = array_diff(STRIPE_EVENTS, $mine[0]['enabled_events'] ?? []);
            if ($missing && !in_array('*', $mine[0]['enabled_events'] ?? [], true)) {
                stripe_req('POST', 'webhook_endpoints/' . rawurlencode($mine[0]['id']), ['enabled_events' => array_values(array_unique(array_merge($mine[0]['enabled_events'] ?? [], STRIPE_EVENTS)))], $key);
                $notes[] = 'peristiwa webhook dikemas kini';
            }
            $notes[] = 'webhook sedia ada digunakan';
        } elseif ($autoHook) {
            // Signing secret hanya diberi semasa dicipta — endpoint lama tanpa secret diganti
            foreach ($mine as $h) stripe_req('DELETE', 'webhook_endpoints/' . rawurlencode($h['id']), [], $key);
            $h = stripe_req('POST', 'webhook_endpoints', ['url' => $url, 'enabled_events' => STRIPE_EVENTS, 'description' => 'MyKlas — key lesen automatik'], $key);
            $new['hook_id'] = $h['id']; $new['whsec'] = (string)($h['secret'] ?? '');
            $notes[] = $mine ? 'webhook lama diganti dengan yang baharu' : 'webhook dicipta secara automatik';
        } elseif (!$mine) {
            $notes[] = 'AMARAN: tiada webhook ke ' . $url . ' — tandakan "Cipta webhook automatik" atau daftar sendiri';
        } else {
            $notes[] = 'AMARAN: webhook wujud tetapi signing secret belum diisi';
        }
    } catch (Throwable $e) {
        $notes[] = 'webhook tidak dapat disediakan (' . $e->getMessage() . ') — isi signing secret secara manual';
    }
    stripe_store_save($new);
    $mod = $live ? 'SEBENAR (live)' : 'UJIAN (test)';
    $msg = "✓ Stripe disambung — mod {$mod}" . ($new['akaun'] ? ", akaun {$new['akaun']}" : '') . '. ' . ucfirst(implode('; ', $notes)) . '.';
    if ($live && !$new['caj_dibenarkan']) $msg .= ' Amaran: akaun Stripe belum dibenarkan menerima bayaran — lengkapkan pengesahan di dashboard Stripe.';
    if ($new['mata_wang'] && $new['mata_wang'] !== 'myr') $msg .= ' Nota: mata wang lalai akaun ialah ' . strtoupper($new['mata_wang']) . '; FPX memerlukan akaun Malaysia (MYR).';
    return [true, $msg];
}
function stripe_forget(): void {
    $s = stripe_store();
    if (!empty($s['hook_id']) && !empty($s['secret'])) { try { stripe_req('DELETE', 'webhook_endpoints/' . rawurlencode($s['hook_id']), [], $s['secret']); } catch (Throwable $e) { /* abaikan */ } }
    stripe_store_save([]);
}

/** Sahkan tandatangan webhook Stripe (header Stripe-Signature: t=…,v1=…). */
function stripe_verify(string $payload, string $header, string $secret, int $tolerance = 300): bool {
    $t = null; $sigs = [];
    foreach (explode(',', $header) as $part) {
        [$k, $v] = array_pad(explode('=', trim($part), 2), 2, '');
        if ($k === 't') $t = (int)$v; elseif ($k === 'v1') $sigs[] = $v;
    }
    if (!$t || !$sigs || abs(time() - $t) > $tolerance) return false;
    $exp = hash_hmac('sha256', $t . '.' . $payload, $secret);
    foreach ($sigs as $s) if (hash_equals($exp, $s)) return true;
    return false;
}
/** Sesi Checkout dibayar → jana key, emel pembeli & admin. Idempoten (webhook boleh dihantar berulang kali). */
function stripe_paid(array $sess): ?array {
    $no = (string)($sess['metadata']['no'] ?? $sess['client_reference_id'] ?? '');
    $o = find_order($no);
    if (!$o || ($sess['payment_status'] ?? '') !== 'paid') return null;
    if ((int)round($o['harga'] * 100) !== (int)($sess['amount_total'] ?? -1) || strtolower((string)($sess['currency'] ?? '')) !== 'myr') {
        send_mail(cfg()['admin_email'], "[MyKlas] AMARAN: jumlah Stripe tidak sepadan {$no}", "Sesi {$sess['id']} dibayar " . (($sess['amount_total'] ?? 0) / 100) . " {$sess['currency']} tetapi pesanan " . rm($o['harga']) . ". Key TIDAK dijana — semak di /admin/?no={$no}.");
        return null;
    }
    $issued = false;
    $o = with_lock(function () use ($no, $sess, &$issued) {
        $all = orders(); $out = null;
        foreach ($all as $i => $x) {
            if ($x['no'] !== $no) continue;
            if ($x['status'] !== 'selesai') {
                $x['key'] = ''; $x['status'] = 'selesai'; $x['masa_selesai'] = date('c'); $issued = true;
            }
            $x['kaedah'] = 'stripe'; $x['stripe_sesi'] = $sess['id']; $x['stripe_pi'] = (string)($sess['payment_intent'] ?? '');
            $all[$i] = $x; $out = $x;
        }
        write_json('pesanan.json', $all);
        return $out;
    });
    if (!$issued) return $o;
    try { $key = issue_key($o); }
    catch (Throwable $e) { // jangan biar pesanan tersekat "selesai" tanpa key — buka semula supaya webhook dicuba semula oleh Stripe
        update_order($no, function ($x) { $x['status'] = 'baru'; $x['catatan'] = 'Dibayar (Stripe) tetapi key gagal dijana — semak.'; return $x; });
        throw $e;
    }
    $o = update_order($no, function ($x) use ($key) { $x['key'] = $key; return $x; });
    key_email($o);
    $p = packages(settings());
    send_mail(cfg()['admin_email'], "[MyKlas] Dibayar (Stripe) {$no} · {$p[$o['pakej']]['nama']} · " . rm($o['harga']),
        "Bayaran Stripe diterima dan key dihantar secara automatik.\n\nNo.    : {$no}\nNama   : {$o['nama']}\nEmel   : {$o['emel']}\nTelefon: {$o['telefon']}\nKey    : {$key}\nStripe : {$o['stripe_pi']}" . (stripe_test() ? "\n\n(MOD UJIAN Stripe — bukan bayaran sebenar)" : '') . "\n\nUrus di: " . base_url() . "/admin/?no={$no}", $o['emel']);
    return $o;
}

// ---------- Testimoni (Admin › Testimoni → carousel di laman utama) ----------
const TESTI_DIR = __DIR__ . '/assets/testimoni';
function testi_data(): array {
    $d = read_json('testimoni.json', []);
    return ['on' => $d['on'] ?? true, 'tajuk' => $d['tajuk'] ?? 'Apa kata guru yang menggunakan MyKlas', 'laju' => (int)($d['laju'] ?? 7), 'items' => $d['items'] ?? []];
}
function testi_save(array $d): void { write_json('testimoni.json', $d); }
/** Testimoni yang boleh dipapar: aktif DAN ada izin guru. */
function testi_shown(?array $d = null): array {
    $d = $d ?? testi_data();
    return array_values(array_filter($d['items'], fn($t) => !empty($t['aktif']) && !empty($t['izin'])));
}
/** Lencana "Pembeli sah": no. pesanan wujud & sudah dibayar. */
function testi_verified(array $t): bool {
    if (empty($t['pesanan'])) return false;
    $o = find_order((string)$t['pesanan']);
    return $o && $o['status'] === 'selesai';
}
/** Gambar testimoni: potong segi empat di tengah, 600×600 JPEG. Pulang nama fail dalam assets/testimoni/. */
function testi_photo_save(string $tmp): string {
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($tmp);
    $ext = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'][$mime] ?? null;
    if (!$ext) throw new RuntimeException('Gambar mesti JPG, PNG atau WebP.');
    if (filesize($tmp) > 8 * 1048576) throw new RuntimeException('Gambar terlalu besar (maksimum 8 MB).');
    if (!is_dir(TESTI_DIR)) mkdir(TESTI_DIR, 0755, true);
    if (!is_file(TESTI_DIR . '/.htaccess')) file_put_contents(TESTI_DIR . '/.htaccess', "<FilesMatch \"\\.(?i:php|phtml|phar|pl|py|cgi|sh)$\">\n  Require all denied\n</FilesMatch>\nOptions -Indexes\n");
    $name = 't-' . bin2hex(random_bytes(6));
    if (function_exists('imagecreatetruecolor')) {
        $src = $ext === 'jpg' ? @imagecreatefromjpeg($tmp) : ($ext === 'png' ? @imagecreatefrompng($tmp) : (function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($tmp) : false));
        if (!$src) throw new RuntimeException('Gambar tidak dapat dibaca.');
        if ($ext === 'jpg' && function_exists('exif_read_data')) { // ikut orientasi kamera telefon
            $o = (int)(@exif_read_data($tmp)['Orientation'] ?? 1);
            if ($o === 3) $src = imagerotate($src, 180, 0); elseif ($o === 6) $src = imagerotate($src, -90, 0); elseif ($o === 8) $src = imagerotate($src, 90, 0);
        }
        $w = imagesx($src); $h = imagesy($src); $s = min($w, $h); $out = 600;
        $dst = imagecreatetruecolor($out, $out);
        imagefill($dst, 0, 0, imagecolorallocate($dst, 255, 255, 255));
        imagecopyresampled($dst, $src, 0, 0, (int)(($w - $s) / 2), (int)(($h - $s) / 3), $out, $out, $s, $s); // potong sedikit ke atas (muka)
        imagejpeg($dst, TESTI_DIR . "/$name.jpg", 82);
        imagedestroy($src); imagedestroy($dst);
        return "$name.jpg";
    }
    if (filesize($tmp) > 2 * 1048576) throw new RuntimeException('Pelayan tiada GD — gunakan gambar di bawah 2 MB.');
    move_uploaded_file($tmp, TESTI_DIR . "/$name.$ext") || copy($tmp, TESTI_DIR . "/$name.$ext");
    return "$name.$ext";
}
function testi_photo_delete(string $f): void { if ($f !== '' && preg_match('/^t-[a-f0-9]{12}\.(jpg|png|webp)$/', $f)) @unlink(TESTI_DIR . '/' . $f); }
function testi_initials(string $n): string {
    $n = trim(preg_replace('/^(cikgu|puan|encik|tuan|dr\.?|ts\.?)\s+/i', '', $n));
    $w = preg_split('/\s+/', $n, -1, PREG_SPLIT_NO_EMPTY);
    return mb_strtoupper(implode('', array_map(fn($x) => mb_substr($x, 0, 1), array_slice($w, 0, 2)))) ?: '?';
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
    foreach (['/admin', '/api'] as $sub) if (str_ends_with($dir, $sub)) { $dir = substr($dir, 0, -strlen($sub)); break; } // webhook (api/) & admin/ → akar laman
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
    if (empty($r['komputer'])) return 'Baharu';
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
