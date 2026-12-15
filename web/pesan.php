<?php
// MyKlas · Terima pesanan baharu
// © 2026 MyKlas · Ts Abd Rahman. Hak cipta terpelihara.
require __DIR__ . '/lib.php';
if ($_SERVER['REQUEST_METHOD'] !== 'POST') { header('Location: ./#beli'); exit; }
csrf_check();
if (!empty($_POST['laman'])) { header('Location: ./'); exit; } // perangkap bot

$s = settings(); $p = packages($s);
$in = fn($k, $max) => trim(mb_substr((string)($_POST[$k] ?? ''), 0, $max));
$pakej = $in('pakej', 10);
$nama = $in('nama', 100); $emel = $in('emel', 120); $tel = $in('telefon', 20); $sekolah = $in('sekolah', 120);
$keyLama = strtoupper(preg_replace('/\s+/', '', $in('key_lama', 30)));

$err = [];
if (!isset($p[$pakej])) $err[] = 'Sila pilih pakej.';
if (mb_strlen($nama) < 3) $err[] = 'Sila isi nama penuh.';
if (!filter_var($emel, FILTER_VALIDATE_EMAIL)) $err[] = 'Alamat emel tidak sah.';
if (strlen(preg_replace('/\D/', '', $tel)) < 9) $err[] = 'Nombor telefon tidak sah.';
if (empty($_POST['setuju'])) $err[] = 'Sila tandakan pengakuan lesen.';
if ($pakej === 'upgrade') {
    $kp = key_package($keyLama);
    if ($kp === null) $err[] = 'Key Basic tidak sah. Semak semula (format DSMK-000000-XXXX).';
    elseif ($kp === 'advance') $err[] = 'Key ini sudah pakej Advance — tiada naik taraf diperlukan.';
}
// Had ringkas: 5 pesanan sejam bagi setiap IP
$ip = $_SERVER['REMOTE_ADDR'] ?? '';
$recent = array_filter(orders(), fn($o) => ($o['ip'] ?? '') === $ip && strtotime($o['masa']) > time() - 3600);
if (count($recent) >= 5) $err[] = 'Terlalu banyak pesanan dari rangkaian ini. Cuba lagi sejam kemudian.';

if ($err) {
    http_response_code(422);
    $title = 'Pesanan belum dihantar';
    require __DIR__ . '/partials/head.php'; ?>
    <main class="page"><div class="wrap" style="max-width:640px">
      <h2 style="font-size:32px;margin-bottom:18px">Pesanan belum dihantar</h2>
      <div class="note warn"><ul style="margin:0;padding-left:18px"><?php foreach ($err as $x): ?><li><?= e($x) ?></li><?php endforeach; ?></ul></div>
      <p><a class="btn" href="javascript:history.back()">← Kembali ke borang</a></p>
    </div></main>
    <?php require __DIR__ . '/partials/foot.php'; exit;
}

$order = with_lock(function () use ($pakej, $p, $nama, $emel, $tel, $sekolah, $keyLama, $ip) {
    $all = orders();
    do { $no = 'MK' . date('ymd') . '-' . strtoupper(substr(bin2hex(random_bytes(3)), 0, 4)); }
    while (array_filter($all, fn($o) => $o['no'] === $no));
    $o = [
        'no' => $no, 't' => bin2hex(random_bytes(12)), 'masa' => date('c'), 'status' => 'baru',
        'pakej' => $pakej, 'harga' => $p[$pakej]['harga'], 'nama' => $nama, 'emel' => $emel, 'telefon' => $tel,
        'sekolah' => $sekolah, 'key_lama' => $pakej === 'upgrade' ? $keyLama : '', 'key' => '', 'bukti' => '', 'catatan' => '', 'ip' => $ip,
        'kaedah' => stripe_on() ? 'stripe' : 'manual',
    ];
    $all[] = $o;
    write_json('pesanan.json', $all);
    return $o;
});

$link = base_url() . '/pesanan.php?no=' . $order['no'] . '&t=' . $order['t'];
$c = cfg();
$pk = $p[$pakej];

// ---- Stripe: terus ke halaman bayaran Stripe; key dijana automatik selepas bayaran (webhook / kembali ke pesanan.php) ----
if (stripe_on()) {
    try { $url = stripe_checkout($order); }
    catch (Throwable $e) {
        ensure_data(); file_put_contents(DATA_DIR . '/stripe.log', date('c') . " pesan {$order['no']} " . $e->getMessage() . "\n", FILE_APPEND);
        header('Location: pesanan.php?no=' . rawurlencode($order['no']) . '&t=' . $order['t'] . '&ralat=1'); exit;
    }
    send_mail($c['admin_email'], "[MyKlas] Pesanan baharu {$order['no']} · {$pk['nama']} · " . rm($pk['harga']) . ' (menunggu bayaran Stripe)',
        "Pesanan baharu — pembeli dihantar ke halaman bayaran Stripe. Key akan dijana automatik selepas bayaran berjaya.\n\nNo.    : {$order['no']}\nNama   : {$nama}\nEmel   : {$emel}\nTelefon: {$tel}\nSekolah: {$sekolah}\n\nUrus di: " . base_url() . "/admin/?no={$order['no']}", $emel);
    header('Location: ' . $url, true, 303); exit;
}
send_mail($emel, "Pesanan MyKlas {$order['no']} — maklumat bayaran",
"Salam {$nama},

Terima kasih kerana memesan {$pk['nama']}.

No. pesanan : {$order['no']}
Jumlah      : " . rm($pk['harga']) . "
" . ($s['bank_akaun'] ? "
Sila bayar ke:
  {$s['bank_nama']} · {$s['bank_akaun']}
  Atas nama: {$s['bank_pemilik']}
  Rujukan: {$order['no']}
" : '') . "
Selepas membayar, muat naik resit bayaran di halaman pesanan anda:
{$link}

Key lesen akan dihantar ke emel ini selepas bayaran disahkan.");

send_mail($c['admin_email'], "[MyKlas] Pesanan baharu {$order['no']} · {$pk['nama']} · " . rm($pk['harga']),
"Pesanan baharu diterima.

No.      : {$order['no']}
Pakej    : {$pk['nama']}" . ($order['key_lama'] ? " (key lama {$order['key_lama']})" : '') . "
Jumlah   : " . rm($pk['harga']) . "
Nama     : {$nama}
Emel     : {$emel}
Telefon  : {$tel}
Sekolah  : {$sekolah}

Urus di: " . base_url() . "/admin/", $emel);

header('Location: pesanan.php?no=' . rawurlencode($order['no']) . '&t=' . $order['t'] . '&baru=1');
