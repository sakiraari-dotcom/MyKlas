<?php
// MyKlas · Panel admin (pesanan, harga, key)
// © 2026 MyKlas · Ts Abd Rahman. Hak cipta terpelihara.
require dirname(__DIR__) . '/lib.php';
session_start_safe();
$root = '../';
$c = cfg();
$weakPw = in_array($c['admin_password'], ['', 'TUKAR-KATA-LALUAN-ADMIN'], true) || strlen($c['admin_password']) < 10;

// ---- Log masuk ----
if (isset($_GET['keluar'])) { $_SESSION = []; session_destroy(); header('Location: ./'); exit; }
if (empty($_SESSION['admin'])) {
    $err = null;
    if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['pw'])) {
        csrf_check();
        $fails = read_json('login.json', []);
        $ip = $_SERVER['REMOTE_ADDR'] ?? '';
        $recent = array_filter($fails[$ip] ?? [], fn($t) => $t > time() - 900);
        if (count($recent) >= 5) $err = 'Terlalu banyak cubaan. Cuba lagi selepas 15 minit.';
        elseif ($weakPw) $err = 'Tetapkan kata laluan admin (sekurang-kurangnya 10 aksara) dalam config.php dahulu.';
        elseif (hash_equals($c['admin_password'], (string)$_POST['pw'])) { session_regenerate_id(true); $_SESSION['admin'] = 1; header('Location: ./'); exit; }
        else { $recent[] = time(); $fails[$ip] = array_values($recent); write_json('login.json', $fails); sleep(1); $err = 'Kata laluan salah.'; }
    }
    $title = 'Admin'; require dirname(__DIR__) . '/partials/head.php'; ?>
    <main class="page"><div class="wrap" style="max-width:420px">
      <h2 style="font-size:30px;margin-bottom:18px">Admin MyKlas</h2>
      <?php if ($err): ?><div class="note warn" style="margin-bottom:14px"><?= e($err) ?></div><?php endif; ?>
      <form class="f" method="post"><input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>">
        <label class="l">Kata laluan<input class="i" type="password" name="pw" required autofocus autocomplete="current-password"></label>
        <button class="btn primary">Log masuk</button></form>
    </div></main>
    <?php require dirname(__DIR__) . '/partials/foot.php'; exit;
}

// ---- Tindakan ----
$flash = $_SESSION['flash'] ?? null; unset($_SESSION['flash']);
function back(string $msg, string $q = ''): void { $_SESSION['flash'] = $msg; header('Location: ./' . $q); exit; }

if (isset($_GET['bukti'])) { // papar fail bukti bayaran
    $f = DATA_DIR . '/bukti/' . basename((string)$_GET['bukti']);
    if (!is_file($f)) { http_response_code(404); exit('Tiada fail'); }
    header('Content-Type: ' . (new finfo(FILEINFO_MIME_TYPE))->file($f));
    header('X-Content-Type-Options: nosniff');
    readfile($f); exit;
}
if (isset($_GET['csv'])) {
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="pesanan-myklas-' . date('Ymd') . '.csv"');
    $out = fopen('php://output', 'w'); fwrite($out, "\xEF\xBB\xBF");
    fputcsv($out, ['No', 'Tarikh', 'Status', 'Pakej', 'Harga', 'Nama', 'Emel', 'Telefon', 'Sekolah', 'Key lama', 'Key']);
    foreach (orders() as $o) fputcsv($out, [$o['no'], $o['masa'], STATUS[$o['status']], $o['pakej'], $o['harga'], $o['nama'], $o['emel'], $o['telefon'], $o['sekolah'], $o['key_lama'], $o['key']]);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_check();
    $act = $_POST['act'] ?? '';
    if ($act === 'sahkan' || $act === 'emel' || $act === 'batal' || $act === 'buka') {
        $o = find_order((string)$_POST['no']);
        if (!$o) back('Pesanan tidak dijumpai.');
        if ($act === 'sahkan') {
            if ($o['status'] === 'selesai') back("{$o['no']} sudah selesai.");
            $key = issue_key($o);
            $o = update_order($o['no'], function ($x) use ($key) { $x['key'] = $key; $x['status'] = 'selesai'; $x['masa_selesai'] = date('c'); return $x; });
            $sent = key_email($o);
            back("✓ {$o['no']} disahkan. Key {$key} " . ($sent ? "dihantar ke {$o['emel']}." : 'DIJANA tetapi emel GAGAL dihantar — salin key dan hantar secara manual.'), '?no=' . $o['no']);
        }
        if ($act === 'emel') { $ok = key_email($o); back($ok ? "Key dihantar semula ke {$o['emel']}." : 'Emel gagal dihantar.', '?no=' . $o['no']); }
        if ($act === 'batal') { update_order($o['no'], function ($x) { $x['status'] = 'batal'; $x['catatan'] = trim((string)($_POST['sebab'] ?? '')); return $x; }); back("{$o['no']} dibatalkan."); }
        if ($act === 'buka') { update_order($o['no'], function ($x) { $x['status'] = $x['bukti'] ? 'bukti' : 'baru'; return $x; }); back("{$o['no']} dibuka semula.", '?no=' . $o['no']); }
    }
    if ($act === 'mesej_simpan') {
        $id = (string)($_POST['id'] ?? '');
        $back = '?tab=mesej' . ($id ? '&ubah=' . rawurlencode($id) : '&baru=1');
        $tajuk = trim(mb_substr((string)($_POST['tajuk'] ?? ''), 0, 120));
        $isi = trim(mb_substr(str_replace("\r\n", "\n", (string)($_POST['isi'] ?? '')), 0, 2000));
        if ($tajuk === '' || $isi === '') back('Tajuk dan isi mesej diperlukan.', $back);
        $pautan = trim((string)($_POST['pautan'] ?? ''));
        if ($pautan !== '' && !preg_match('#^https?://#i', $pautan)) $pautan = 'https://' . $pautan;
        $butang = trim(mb_substr((string)($_POST['butang'] ?? ''), 0, 40));
        $kepada = $_POST['kepada'] ?? 'semua';
        $sasaran = $kepada === 'pakej' ? array_values(array_intersect(array_keys(MSG_TARGET), (array)($_POST['sasaran'] ?? []))) : [];
        if ($kepada === 'pakej' && !$sasaran) back('Pilih sekurang-kurangnya satu kumpulan pengguna.', $back);
        $versi = $kepada === 'versi' ? preg_replace('/[^0-9.]/', '', (string)($_POST['versi_bawah'] ?? '')) : '';
        if ($kepada === 'versi' && !preg_match('/^\d+\.\d+(\.\d+)?$/', $versi)) back('Masukkan versi, cth. 1.0.6 — mesej dihantar kepada versi yang LEBIH RENDAH sahaja.', $back);
        $keys = [];
        if ($kepada === 'key') {
            preg_match_all('/DSMK-\d{6}-[A-Z2-9]{4}/', strtoupper((string)($_POST['keys'] ?? '')), $mm);
            $keys = array_values(array_unique($mm[0]));
            if (!$keys) back('Masukkan sekurang-kurangnya satu key (DSMK-000000-XXXX).', $back);
        }
        $d = fn($k) => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)($_POST[$k] ?? '')) ? $_POST[$k] : '';
        $m = ['tajuk' => $tajuk, 'isi' => $isi, 'jenis' => array_key_exists($_POST['jenis'] ?? '', MSG_KIND) ? $_POST['jenis'] : 'info',
              'pautan' => $pautan, 'butang' => $butang, 'papar' => array_key_exists($_POST['papar'] ?? '', MSG_DISPLAY) ? $_POST['papar'] : 'banner',
              'sasaran' => count($sasaran) === count(MSG_TARGET) ? [] : $sasaran, 'versi_bawah' => $versi, 'keys' => $keys,
              'mula' => $d('mula'), 'tamat' => $d('tamat'), 'aktif' => !empty($_POST['aktif'])];
        with_lock(function () use ($id, $m) {
            $all = messages_all(); $found = false;
            foreach ($all as $i => $x) if ($x['id'] === $id) { $all[$i] = array_merge($x, $m, ['dikemas' => date('c')]); $found = true; }
            if (!$found) $all[] = array_merge(['id' => 'm' . date('ymdHis') . bin2hex(random_bytes(2)), 'dicipta' => date('c')], $m);
            write_json('mesej.json', $all);
        });
        back('✓ Mesej disimpan. ' . ($m['aktif'] ? 'Aplikasi pengguna akan menerimanya semasa semakan seterusnya (bila dibuka, kemudian setiap 6 jam).' : 'Mesej ini TIDAK aktif — pengguna tidak akan menerimanya.'), '?tab=mesej');
    }
    if ($act === 'mesej_aktif' || $act === 'mesej_padam') {
        $id = (string)($_POST['id'] ?? '');
        with_lock(function () use ($id, $act) {
            $all = messages_all();
            if ($act === 'mesej_padam') $all = array_values(array_filter($all, fn($x) => $x['id'] !== $id));
            else foreach ($all as $i => $x) if ($x['id'] === $id) $all[$i]['aktif'] = empty($x['aktif']);
            write_json('mesej.json', $all);
        });
        back($act === 'mesej_padam' ? '✓ Mesej dipadam dan akan ditarik balik daripada aplikasi pengguna.' : '✓ Status mesej dikemas kini.', '?tab=mesej');
    }
    if ($act === 'stripe_simpan') {
        $sec = preg_replace('/\s+/', '', (string)($_POST['stripe_secret'] ?? ''));
        $wh = preg_replace('/\s+/', '', (string)($_POST['stripe_whsec'] ?? ''));
        [$ok, $m] = stripe_setup($sec, $wh, !empty($_POST['auto_hook']));
        back(($ok ? '' : '✗ Tidak disimpan — ') . $m, '?tab=tetapan#stripe');
    }
    if ($act === 'stripe_padam') { stripe_forget(); back('✓ Kunci Stripe dipadam. Pembelian kembali kepada bayaran manual (pindahan bank + bukti).', '?tab=tetapan#stripe'); }
    // ---- Testimoni ----
    if (str_starts_with($act, 'testi_')) {
        $d = testi_data(); $id = (string)($_POST['id'] ?? ''); $idx = array_search($id, array_column($d['items'], 'id'), true);
        if ($act === 'testi_tetapan') {
            $d['on'] = !empty($_POST['on']); $d['tajuk'] = trim(mb_substr((string)($_POST['tajuk'] ?? ''), 0, 90)) ?: 'Apa kata guru yang menggunakan MyKlas';
            $d['laju'] = in_array((int)($_POST['laju'] ?? 7), [0, 5, 7, 10], true) ? (int)$_POST['laju'] : 7;
            testi_save($d); back('✓ Tetapan testimoni disimpan.', '?tab=testimoni');
        }
        if ($act === 'testi_simpan') {
            $t = $idx !== false ? $d['items'][$idx] : ['id' => bin2hex(random_bytes(5)), 'foto' => '', 'dicipta' => date('c')];
            $t['nama'] = trim(mb_substr((string)($_POST['nama'] ?? ''), 0, 60));
            $t['peranan'] = trim(mb_substr((string)($_POST['peranan'] ?? ''), 0, 90));
            $t['teks'] = trim(mb_substr(str_replace("\r", '', (string)($_POST['teks'] ?? '')), 0, 280));
            $t['bintang'] = max(1, min(5, (int)($_POST['bintang'] ?? 5)));
            $t['pakej'] = in_array($_POST['pakej'] ?? '', ['basic', 'advance'], true) ? $_POST['pakej'] : '';
            $t['pesanan'] = strtoupper(trim(mb_substr((string)($_POST['pesanan'] ?? ''), 0, 20)));
            $t['izin'] = !empty($_POST['izin']);
            $t['aktif'] = ($_POST['simpan'] ?? '') === 'papar';
            $q = $idx !== false ? '&ubah=' . rawurlencode($t['id']) : '&baru=1';
            $_SESSION['testi_draf'] = $t + ['_baru' => $idx === false]; // isian dikekalkan jika ditolak
            if ($t['nama'] === '' || $t['teks'] === '') back('✗ Nama dan teks testimoni diperlukan.', '?tab=testimoni' . $q);
            if ($t['aktif'] && !$t['izin']) back('✗ Tandakan izin guru dahulu sebelum testimoni boleh dipapar (atau Simpan sebagai draf).', '?tab=testimoni' . $q);
            if (!empty($_FILES['foto']['tmp_name']) && $_FILES['foto']['error'] === UPLOAD_ERR_OK) {
                try { $new = testi_photo_save($_FILES['foto']['tmp_name']); testi_photo_delete($t['foto']); $t['foto'] = $new; }
                catch (Throwable $ex) { back('✗ ' . $ex->getMessage(), '?tab=testimoni' . $q); }
            } elseif (!empty($_POST['buang_foto'])) { testi_photo_delete($t['foto']); $t['foto'] = ''; }
            if ($idx !== false) $d['items'][$idx] = $t; else array_unshift($d['items'], $t);
            testi_save($d); unset($_SESSION['testi_draf']);
            $warn = $t['pesanan'] !== '' && !testi_verified($t) ? ' Nota: no. pesanan tidak sepadan dengan pesanan berbayar — lencana "Pembeli sah" tidak dipapar.' : '';
            back('✓ Testimoni ' . ($t['aktif'] ? 'disimpan & dipapar di laman utama.' : 'disimpan sebagai draf (tidak dipapar).') . $warn, '?tab=testimoni');
        }
        if ($idx === false) back('Testimoni tidak dijumpai.', '?tab=testimoni');
        if ($act === 'testi_papar') {
            if (empty($d['items'][$idx]['izin'])) back('✗ Testimoni ini belum ada izin guru — buka Ubah dan tandakan izin.', '?tab=testimoni&ubah=' . rawurlencode($id));
            $d['items'][$idx]['aktif'] = empty($d['items'][$idx]['aktif']);
        }
        if ($act === 'testi_naik' && $idx > 0) [$d['items'][$idx - 1], $d['items'][$idx]] = [$d['items'][$idx], $d['items'][$idx - 1]];
        if ($act === 'testi_turun' && $idx < count($d['items']) - 1) [$d['items'][$idx + 1], $d['items'][$idx]] = [$d['items'][$idx], $d['items'][$idx + 1]];
        if ($act === 'testi_padam') { testi_photo_delete($d['items'][$idx]['foto'] ?? ''); array_splice($d['items'], $idx, 1); }
        testi_save($d);
        back($act === 'testi_padam' ? '✓ Testimoni dipadam.' : '✓ Dikemas kini.', '?tab=testimoni');
    }
    if ($act === 'tetapan') {
        $s = settings();
        foreach (['harga_basic', 'harga_advance', 'harga_upgrade', 'asal_basic', 'asal_advance'] as $k) $s[$k] = round(max(0, (float)str_replace(',', '.', (string)($_POST[$k] ?? 0))), 2);
        foreach (['bank_nama', 'bank_akaun', 'bank_pemilik', 'whatsapp', 'fail_pemasang', 'versi'] as $k) $s[$k] = trim(mb_substr((string)($_POST[$k] ?? ''), 0, 120));
        $s['siri_seterusnya'] = max((int)$s['siri_seterusnya'], (int)($_POST['siri_seterusnya'] ?? 0));
        if (!empty($_POST['buang_qr'])) $s['qr_fail'] = '';
        if (!empty($_FILES['qr']['tmp_name']) && $_FILES['qr']['error'] === UPLOAD_ERR_OK) {
            $mime = (new finfo(FILEINFO_MIME_TYPE))->file($_FILES['qr']['tmp_name']);
            $ext = ['image/png' => 'png', 'image/jpeg' => 'jpg'][$mime] ?? null;
            if ($ext && $_FILES['qr']['size'] < 3 * 1048576) { $name = 'qr-' . bin2hex(random_bytes(4)) . '.' . $ext; move_uploaded_file($_FILES['qr']['tmp_name'], dirname(__DIR__) . '/assets/' . $name); $s['qr_fail'] = 'assets/' . $name; }
        }
        save_settings($s);
        $warn = $s['harga_upgrade'] > $s['harga_advance'] - $s['harga_basic'] ? ' Amaran: harga naik taraf melebihi beza Advance − Basic.' : '';
        back('✓ Tetapan disimpan.' . $warn, '?tab=tetapan');
    }
    if ($act === 'lalai') {
        $s = settings();
        foreach (['harga_basic', 'harga_advance', 'harga_upgrade', 'asal_basic', 'asal_advance'] as $k) $s[$k] = DEFAULTS[$k];
        save_settings($s); back('✓ Harga dikembalikan ke lalai (29.90 / 49.90 / 20).', '?tab=tetapan');
    }
    if ($act === 'jana') {
        $pakej = in_array($_POST['pakej'] ?? '', ['advance', 'basic', 'upgrade'], true) ? $_POST['pakej'] : 'advance';
        $info = [];
        foreach (['nama' => 100, 'sekolah' => 120, 'emel' => 120, 'telefon' => 20, 'rujukan' => 60] as $k => $max) $info[$k] = trim(mb_substr((string)($_POST[$k] ?? ''), 0, $max));
        if ($info['nama'] === '') back('Nama guru diperlukan.', '?tab=key');
        if ($info['emel'] !== '' && !filter_var($info['emel'], FILTER_VALIDATE_EMAIL)) back('Emel pembeli tidak sah.', '?tab=key');
        $lama = strtoupper(preg_replace('/\s+/', '', (string)($_POST['key_lama'] ?? '')));
        if ($pakej === 'upgrade' && key_package($lama) !== 'basic') back('Naik taraf memerlukan key Basic yang sah.', '?tab=key');
        $key = new_key($pakej, $info, $lama);
        $_SESSION['lastkey'] = $key;
        $sent = !empty($_POST['hantar']) && $info['emel'] ? key_email_manual($info['emel'], $info['nama'], $key, $pakej === 'basic' ? 'basic' : 'advance') : null;
        back("✓ Key {$key} dijana" . ($sent === true ? " dan dihantar ke {$info['emel']}." : ($sent === false ? ' — emel GAGAL dihantar, salin key dan hantar secara manual.' : '.')), '?tab=key');
    }
    if (in_array($act, ['key_batal', 'key_pulih', 'key_reset', 'key_emel'], true)) {
        $key = strtoupper((string)($_POST['key'] ?? ''));
        $all = licences();
        if (!isset($all[$key])) back('Key tidak dijumpai.', '?tab=key');
        $r = $all[$key];
        if ($act === 'key_batal') { licence_save($key, ['status' => 'batal', 'dibatal' => date('c')]); back("✓ {$key} dibatalkan. Aplikasi guru akan dikunci 7 hari selepas semakan dalam talian seterusnya.", '?tab=key'); }
        if ($act === 'key_pulih') { licence_save($key, ['status' => 'aktif']); back("✓ {$key} dipulihkan.", '?tab=key'); }
        if ($act === 'key_reset') { licence_save($key, ['komputer' => [], 'cubaan' => []]); back("✓ Komputer bagi {$key} diset semula. Key boleh diaktifkan pada satu komputer baharu.", '?tab=key'); }
        if ($act === 'key_emel') {
            if (!$r['emel']) back('Tiada emel pembeli untuk key ini.', '?tab=key');
            $ok = key_email_manual($r['emel'], $r['nama'] ?: 'cikgu', $key, $r['pakej']);
            back($ok ? "✓ Key dihantar semula ke {$r['emel']}." : 'Emel GAGAL dihantar.', '?tab=key');
        }
    }
}

// ---- Paparan ----
$s = settings(); $p = packages($s);
$tab = $_GET['tab'] ?? 'pesanan';
$all = array_reverse(orders());
$count = array_count_values(array_column($all, 'status'));
$revenue = array_sum(array_map(fn($o) => $o['status'] === 'selesai' ? $o['harga'] : 0, $all));
$title = 'Admin';
$TABS = ['pesanan' => 'Pesanan', 'tetapan' => 'Harga Lesen', 'mesej' => 'Mesej kepada Pengguna', 'testimoni' => 'Testimoni', 'key' => 'Key &amp; Lesen'];
$adminBar = '<div class="adm-bar"><span class="adm-id"><img src="../assets/logo-light.svg" alt="Logo MyKlas"><span class="adm-pill">MOD ADMIN</span>Panel pembangun MyKlas</span>'
  . '<span class="adm-who"><span>Ts Abd Rahman · ' . e(cfg()['admin_email']) . '</span><a href="../" target="_blank">Lihat laman awam →</a><a href="?keluar=1">Log keluar</a></span></div>'
  . '<nav class="adm-nav" aria-label="Menu admin">';
foreach ($TABS as $k => $l) $adminBar .= '<a href="?tab=' . $k . '"' . ($tab === $k ? ' aria-current="page"' : '') . '>' . $l . '</a>';
$adminBar .= '</nav>';
require dirname(__DIR__) . '/partials/head.php';
?>
<main class="page"><div class="wrap">
  <?php if ($weakPw): ?><div class="note warn" style="margin-bottom:16px">Kata laluan admin masih lemah. Tukar <b>admin_password</b> dalam config.php.</div><?php endif; ?>
  <?php if (cfg()['key_secret'] === 'TUKAR-KEPADA-KEYSECRET-ANDA'): ?><div class="note warn" style="margin-bottom:16px"><b>key_secret belum ditetapkan</b> dalam config.php — key yang dijana TIDAK akan diterima oleh aplikasi.</div><?php endif; ?>
  <?php if ($flash): ?><div class="note <?= (str_contains($flash, 'GAGAL') || str_starts_with($flash, '✗') || str_contains($flash, 'AMARAN')) ? 'warn' : (str_starts_with($flash, '✓') ? 'ok' : '') ?>" style="margin-bottom:16px"><?= e($flash) ?></div><?php endif; ?>

  <?php if ($tab === 'pesanan'): ?>
  <div class="grid g4" style="margin-bottom:22px">
    <div class="card"><div style="color:var(--mut);font-size:14px">Menunggu bayaran</div><div class="big"><?= (int)($count['baru'] ?? 0) ?></div></div>
    <div class="card" style="border-color:#BcD3F0"><div style="color:var(--mut);font-size:14px">Perlu disahkan</div><div class="big"><?= (int)($count['bukti'] ?? 0) ?></div></div>
    <div class="card"><div style="color:var(--mut);font-size:14px">Selesai</div><div class="big"><?= (int)($count['selesai'] ?? 0) ?></div></div>
    <div class="card" style="background:var(--ink);color:#fff;border-color:var(--ink)"><div style="color:#A9A396;font-size:14px">Jualan disahkan</div><div class="big"><?= e(rm($revenue)) ?></div></div>
  </div>
  <?php endif; ?>



<?php if ($tab === 'pesanan'):
  $sel = isset($_GET['no']) ? find_order((string)$_GET['no']) : null;
  $f = $_GET['f'] ?? ''; ?>
  <?php if ($sel): $o = $sel; ?>
    <div class="card" style="margin-bottom:22px">
      <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center">
        <h3 style="font-size:22px;margin:0"><?= e($o['no']) ?> · <?= e($p[$o['pakej']]['nama']) ?> · <span class="mono"><?= e(rm($o['harga'])) ?></span></h3>
        <span class="badge <?= e($o['status']) ?>"><?= e(STATUS[$o['status']]) ?></span>
      </div>
      <div class="paybox" style="margin-top:16px">
        <dl class="kv">
          <dt>Nama</dt><dd><?= e($o['nama']) ?></dd><dt>Emel</dt><dd><a href="mailto:<?= e($o['emel']) ?>"><?= e($o['emel']) ?></a></dd>
          <dt>Telefon</dt><dd><a href="<?= e(wa_link($o['telefon'], "Salam {$o['nama']}, berkenaan pesanan MyKlas {$o['no']}.")) ?>" target="_blank" rel="noopener"><?= e($o['telefon']) ?> (WhatsApp)</a></dd>
          <dt>Sekolah</dt><dd><?= e($o['sekolah'] ?: '—') ?></dd>
          <?php if ($o['key_lama']): ?><dt>Key Basic</dt><dd class="mono"><?= e($o['key_lama']) ?></dd><?php endif; ?>
          <dt>Tarikh</dt><dd><?= e(date('j/n/Y g:i a', strtotime($o['masa']))) ?></dd>
          <?php if (!empty($o['nota_pembeli'])): ?><dt>Nota pembeli</dt><dd><?= e($o['nota_pembeli']) ?></dd><?php endif; ?>
          <?php if ($o['key']): ?><dt>Key</dt><dd class="mono" style="user-select:all;font-size:18px"><?= e($o['key']) ?></dd><?php endif; ?>
          <?php if ($o['catatan']): ?><dt>Catatan</dt><dd><?= e($o['catatan']) ?></dd><?php endif; ?>
          <dt>Kaedah</dt><dd><?= ($o['kaedah'] ?? 'manual') === 'stripe' ? 'Stripe (kad / FPX)' : 'Manual (pindahan bank + bukti)' ?></dd>
          <?php if (!empty($o['stripe_pi'])): ?><dt>Stripe</dt><dd><a class="mono" href="https://dashboard.stripe.com/<?= stripe_test() ? 'test/' : '' ?>payments/<?= e(rawurlencode($o['stripe_pi'])) ?>" target="_blank" rel="noopener"><?= e($o['stripe_pi']) ?> ↗</a></dd><?php endif; ?>
        </dl>
        <div class="qr"><?php if ($o['bukti']): $isPdf = str_ends_with($o['bukti'], '.pdf'); ?>
          <?php if (!$isPdf): ?><a href="?bukti=<?= e(rawurlencode($o['bukti'])) ?>" target="_blank"><img src="?bukti=<?= e(rawurlencode($o['bukti'])) ?>" alt="Bukti bayaran"></a><?php endif; ?>
          <a href="?bukti=<?= e(rawurlencode($o['bukti'])) ?>" target="_blank">Buka bukti bayaran<?= $isPdf ? ' (PDF)' : '' ?> ↗</a>
        <?php else: ?><div style="padding:24px 6px"><?= ($o['kaedah'] ?? '') === 'stripe' ? ($o['status'] === 'selesai' ? 'Dibayar melalui Stripe ✓' : 'Menunggu bayaran Stripe — key dihantar automatik selepas dibayar') : 'Tiada bukti bayaran lagi' ?></div><?php endif; ?></div>
      </div>
      <div class="actions" style="margin-top:18px">
        <?php if (in_array($o['status'], ['baru', 'bukti'], true)): ?>
          <form method="post" onsubmit="return confirm('Sahkan bayaran <?= e(rm($o['harga'])) ?> dan hantar key kepada <?= e($o['emel']) ?>?')"><input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><input type="hidden" name="act" value="sahkan"><input type="hidden" name="no" value="<?= e($o['no']) ?>"><button class="btn primary sm">✓ Sahkan bayaran &amp; hantar key</button></form>
          <form method="post" onsubmit="this.sebab.value=prompt('Sebab pembatalan (dipapar kepada pembeli):','')||'';return true"><input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><input type="hidden" name="act" value="batal"><input type="hidden" name="no" value="<?= e($o['no']) ?>"><input type="hidden" name="sebab"><button class="btn sm">Batalkan</button></form>
        <?php elseif ($o['status'] === 'selesai'): ?>
          <form method="post"><input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><input type="hidden" name="act" value="emel"><input type="hidden" name="no" value="<?= e($o['no']) ?>"><button class="btn sm">Hantar semula emel key</button></form>
        <?php else: ?>
          <form method="post"><input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><input type="hidden" name="act" value="buka"><input type="hidden" name="no" value="<?= e($o['no']) ?>"><button class="btn sm">Buka semula pesanan</button></form>
        <?php endif; ?>
        <a class="btn sm" href="./">Tutup</a>
      </div>
    </div>
  <?php endif; ?>
  <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px">
    <div class="tabs" style="margin:0"><?php foreach (['' => 'Semua', 'bukti' => 'Perlu disahkan', 'baru' => 'Menunggu bayaran', 'selesai' => 'Selesai', 'batal' => 'Batal'] as $k => $l): ?><a href="?f=<?= $k ?>" class="<?= $f === $k ? 'on' : '' ?>"><?= $l ?></a><?php endforeach; ?></div>
    <a class="btn sm" href="?csv=1">Eksport CSV</a>
  </div>
  <div class="tw card" style="padding:0"><table class="t">
    <thead><tr><th>No.</th><th>Tarikh</th><th>Nama</th><th>Pakej</th><th>Jumlah</th><th>Status</th><th>Key</th></tr></thead>
    <tbody>
    <?php $rows = array_filter($all, fn($o) => $f === '' || $o['status'] === $f); foreach ($rows as $o): ?>
      <tr><td><a class="mono" href="?no=<?= e($o['no']) ?>"><?= e($o['no']) ?></a></td><td><?= e(date('j/n/y g:i a', strtotime($o['masa']))) ?></td><td><?= e($o['nama']) ?><div style="color:var(--mut);font-size:12.5px"><?= e($o['emel']) ?></div></td><td><?= e(ucfirst($o['pakej'])) ?></td><td class="mono"><?= e(rm($o['harga'])) ?></td><td><span class="badge <?= e($o['status']) ?>"><?= e(STATUS[$o['status']]) ?></span></td><td class="mono"><?= e($o['key'] ?: '—') ?></td></tr>
    <?php endforeach; if (!$rows): ?><tr><td colspan="7" style="text-align:center;color:var(--mut);padding:30px">Tiada pesanan.</td></tr><?php endif; ?>
    </tbody></table></div>

<?php elseif ($tab === 'mesej'):
  $msgs = array_reverse(messages_all());
  $edit = isset($_GET['ubah']) ? (array_values(array_filter($msgs, fn($x) => $x['id'] === $_GET['ubah']))[0] ?? null) : null;
  $showForm = $edit || isset($_GET['baru']) || !$msgs;
  $m = array_merge(['id' => '', 'tajuk' => '', 'isi' => '', 'jenis' => 'update', 'pautan' => '', 'butang' => '', 'papar' => 'banner', 'sasaran' => [], 'versi_bawah' => '', 'keys' => [], 'mula' => '', 'tamat' => '', 'aktif' => true], $edit ?: []);
  $kepada = $m['keys'] ? 'key' : ($m['versi_bawah'] ? 'versi' : ($m['sasaran'] ? 'pakej' : 'semua'));
  $ins = installs_active(); $nIns = count($ins);
  $byT = array_count_values(array_map(fn($x) => $x['sasaran'] ?? 'lain', $ins));
  $got = read_json('mesej-terima.json', []); $rd = read_json('mesej-baca.json', []);
  $liveIds = array_column(messages_live(null, '', '', true), 'id'); ?>
  <div class="grid g4" style="margin-bottom:18px">
    <div class="card" style="background:var(--ink);color:#fff;border-color:var(--ink)"><div style="color:#A9A396;font-size:14px">Pemasangan aktif (30 hari)</div><div class="big"><?= $nIns ?></div></div>
    <?php foreach (['percubaan' => 'Percubaan', 'advance' => 'Advance', 'basic' => 'Basic'] as $k => $l): ?>
    <div class="card"><div style="color:var(--mut);font-size:14px"><?= e($l) ?></div><div class="big"><?= (int)($byT[$k] ?? 0) ?></div></div>
    <?php endforeach; ?>
  </div>
  <?php if ($showForm): ?>
  <div class="grid" style="grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:24px;align-items:start;margin-bottom:24px" id="msgEditor">
  <form class="f" method="post" id="msgForm">
    <input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><input type="hidden" name="act" value="mesej_simpan"><input type="hidden" name="id" value="<?= e($m['id']) ?>">
    <div><h3 style="margin:0"><?= $edit ? 'Ubah Mesej' : 'Tulis Mesej Baharu' ?></h3><span style="font-size:13px;color:var(--mut)">Mesej sampai ke aplikasi guru bila komputer mereka bersambung ke internet</span></div>
    <div class="l"><span>Jenis mesej</span><div class="pills"><?php foreach (MSG_KIND as $k => $l): ?><label class="pill"><input type="radio" name="jenis" value="<?= $k ?>" <?= $m['jenis'] === $k ? 'checked' : '' ?>><span><?= e($l) ?></span></label><?php endforeach; ?></div></div>
    <label class="l">Tajuk<input class="i" name="tajuk" maxlength="120" required value="<?= e($m['tajuk']) ?>" placeholder="cth. Versi 1.0.6 kini tersedia" data-pv="tajuk"></label>
    <label class="l">Mesej<textarea class="i" name="isi" rows="5" maxlength="2000" required placeholder="Tulis mesej kepada pengguna MyKlas…" data-pv="isi"><?= e($m['isi']) ?></textarea></label>
    <div class="grid g2">
      <label class="l">Teks butang <span class="h">Pilihan</span><input class="i" name="butang" maxlength="40" value="<?= e($m['butang']) ?>" placeholder="cth. Muat turun versi baharu" data-pv="butang"></label>
      <label class="l">Pautan butang<input class="i" name="pautan" value="<?= e($m['pautan']) ?>" placeholder="https://myklass.bijakbizzi.com/#muat-turun"></label>
    </div>
    <div class="grid g2">
      <label class="l">Hantar kepada<select class="i" name="kepada" id="kepada">
        <option value="semua" <?= $kepada === 'semua' ? 'selected' : '' ?>>Semua pengguna (<?= $nIns ?>)</option>
        <option value="pakej" <?= $kepada === 'pakej' ? 'selected' : '' ?>>Ikut pakej / percubaan…</option>
        <option value="versi" <?= $kepada === 'versi' ? 'selected' : '' ?>>Versi aplikasi lama sahaja</option>
        <option value="key" <?= $kepada === 'key' ? 'selected' : '' ?>>Key tertentu…</option>
      </select></label>
      <label class="l">Papar hingga <span class="h">Kosong = tiada had</span><input class="i" type="date" name="tamat" value="<?= e($m['tamat']) ?>"></label>
    </div>
    <div data-show="pakej" style="display:flex;gap:14px;flex-wrap:wrap"><?php foreach (MSG_TARGET as $k => $l): ?><label class="check"><input type="checkbox" name="sasaran[]" value="<?= $k ?>" <?= in_array($k, $m['sasaran'], true) ? 'checked' : '' ?>> <?= e($l) ?> <span style="color:var(--mut)">(<?= (int)($byT[$k] ?? 0) ?>)</span></label><?php endforeach; ?></div>
    <label class="l" data-show="versi">Versi lebih rendah daripada <span class="h">cth. 1.0.6 → dihantar kepada 1.0.5 ke bawah sahaja</span><input class="i mono" name="versi_bawah" value="<?= e($m['versi_bawah']) ?>" placeholder="1.0.6"></label>
    <label class="l" data-show="key">Key <span class="h">Satu key setiap baris</span><textarea class="i mono" name="keys" rows="3" placeholder="DSMK-000003-4HD3"><?= e(implode("\n", $m['keys'])) ?></textarea></label>
    <div class="l"><span>Cara papar di aplikasi</span>
      <?php foreach (MSG_DISPLAY as $k => $l): ?><label class="check" style="min-height:30px;align-items:center"><input type="radio" name="papar" value="<?= $k ?>" <?= $m['papar'] === $k ? 'checked' : '' ?>> <?= e($l) ?></label><?php endforeach; ?>
    </div>
    <div class="grid g2">
      <label class="l">Mula papar <span class="h">Kosong = serta-merta</span><input class="i" type="date" name="mula" value="<?= e($m['mula']) ?>"></label>
      <label class="check" style="align-self:end;padding-bottom:12px"><input type="checkbox" name="aktif" value="1" <?= !empty($m['aktif']) ? 'checked' : '' ?>> <b>Aktif — hantar kepada pengguna</b></label>
    </div>
    <div class="actions"><button class="btn primary"><?= $edit ? 'Simpan perubahan' : 'Hantar Mesej' ?></button><?php if ($msgs): ?><a class="btn" href="?tab=mesej">Batal</a><?php endif; ?></div>
  </form>
  <div style="position:sticky;top:84px">
    <div style="font:700 12px/1 'IBM Plex Mono',monospace;letter-spacing:.14em;color:var(--mut);margin-bottom:10px">PRATONTON DI APLIKASI GURU</div>
    <div class="pv" aria-hidden="true">
      <div class="pv-side"><img src="../assets/logo-dark.svg" alt=""><i class="on"></i><i></i><i></i><i></i><i></i></div>
      <div class="pv-main">
        <div class="pv-top"></div>
        <div class="pv-banner" id="pvBanner"><span class="pv-tag" data-pv-out="jenis"></span><div style="flex:1;min-width:0"><b data-pv-out="tajuk"></b><p data-pv-out="isi"></p><span class="pv-btn" data-pv-out="butang"></span></div><span style="color:var(--mut)">✕</span></div>
        <div class="pv-cards"><i></i><i></i><i></i><i class="w"></i></div>
      </div>
      <div class="pv-pop" id="pvPop"><div class="pv-box"><div class="pv-strip"></div><div style="padding:18px;display:grid;gap:10px"><span class="pv-tag"><span data-pv-out="jenis"></span> · daripada Pembangun</span><b data-pv-out="tajuk" style="font-size:16px"></b><p data-pv-out="isi" style="margin:0"></p><div style="display:flex;gap:8px"><span class="pv-btn" data-pv-out="butang" style="flex:1;text-align:center"></span><span class="pv-btn ghost">Tutup</span></div></div></div></div>
    </div>
    <p id="pvNote" style="font-size:13px;color:var(--mut)"></p>
  </div>
  </div>
  <script>
  (function () {
    var S = <?= json_encode(MSG_STYLE) ?>, N = <?= json_encode(MSG_KIND, JSON_UNESCAPED_UNICODE) ?>;
    var f = document.getElementById('msgForm'), banner = document.getElementById('pvBanner'), pop = document.getElementById('pvPop'), note = document.getElementById('pvNote');
    function upd() {
      var k = f.jenis.value, st = S[k], mode = f.papar.value;
      document.querySelectorAll('[data-pv-out=tajuk]').forEach(function (e) { e.textContent = f.tajuk.value || 'Tajuk mesej'; });
      document.querySelectorAll('[data-pv-out=isi]').forEach(function (e) { e.textContent = f.isi.value || 'Isi mesej akan dipaparkan di sini.'; });
      document.querySelectorAll('[data-pv-out=butang]').forEach(function (e) { e.textContent = f.butang.value || 'Buka pautan'; e.style.display = f.pautan.value ? '' : 'none'; });
      document.querySelectorAll('[data-pv-out=jenis]').forEach(function (e) { e.textContent = N[k]; });
      document.querySelectorAll('.pv .pv-tag').forEach(function (e) { e.style.background = st.tag; e.style.color = st.fg; });
      document.querySelector('.pv-strip').style.background = st.tag;
      banner.style.background = st.bg; banner.style.borderColor = st.bd; banner.style.borderLeftColor = st.tag;
      banner.style.display = mode === 'banner' ? 'flex' : 'none'; pop.style.display = mode === 'popup' ? 'flex' : 'none';
      note.textContent = mode === 'banner' ? 'Dipapar di atas Papan Pemuka sehingga guru menutupnya (✕). Turut masuk menu Mesej Pembangun.' : mode === 'popup' ? 'Muncul sebaik MyKlas dibuka; guru mesti menekan butang untuk menutupnya. Turut masuk menu Mesej Pembangun.' : 'Hanya masuk menu Mesej Pembangun dengan notifikasi Windows — tanpa sepanduk atau tetingkap timbul.';
      var kp = f.kepada.value;
      document.querySelectorAll('[data-show]').forEach(function (e) { e.style.display = e.dataset.show === kp ? '' : 'none'; });
    }
    f.addEventListener('input', upd); f.addEventListener('change', upd); upd();
  })();
  </script>
  <?php else: ?>
  <div style="display:flex;justify-content:flex-end;margin-bottom:10px"><a class="btn sm primary" href="?tab=mesej&baru=1">+ Tulis mesej baharu</a></div>
  <?php endif; ?>
  <h3 style="margin:0 0 10px">Mesej Dihantar <span style="font-weight:400;font-size:13px;color:var(--mut)">· "Diterima" dikira bila aplikasi guru bersambung ke internet dan mengambil mesej</span></h3>
  <div class="tw card" style="padding:0"><table class="t" style="min-width:880px">
    <thead><tr><th>Tajuk</th><th>Jenis</th><th>Papar</th><th>Kepada</th><th>Dihantar</th><th>Diterima</th><th>Dibaca</th><th>Status</th><th></th></tr></thead>
    <tbody>
    <?php foreach ($msgs as $x): $on = in_array($x['id'], $liveIds, true); $nG = count($got[$x['id']] ?? []); $nR = count($rd[$x['id']] ?? []); $pct = $nIns ? min(100, round($nG / $nIns * 100)) : 0;
      $to = !empty($x['keys']) ? count($x['keys']) . ' key' : (!empty($x['versi_bawah']) ? 'Versi < ' . $x['versi_bawah'] : (!empty($x['sasaran']) ? implode(', ', array_map(fn($t) => MSG_TARGET[$t], $x['sasaran'])) : 'Semua')); ?>
      <tr>
        <td><b><?= e($x['tajuk']) ?></b><div style="color:var(--mut);font-size:13px;max-width:360px;white-space:pre-wrap"><?= e(mb_strimwidth($x['isi'], 0, 120, '…')) ?></div></td>
        <td><span class="pv-tag" style="background:<?= MSG_STYLE[$x['jenis']]['tag'] ?? '#141414' ?>;color:<?= MSG_STYLE[$x['jenis']]['fg'] ?? '#fff' ?>"><?= e(MSG_KIND[$x['jenis']] ?? $x['jenis']) ?></span></td>
        <td><?= e(['banner' => 'Sepanduk', 'popup' => 'Timbul', 'senarai' => 'Senarai'][$x['papar'] ?? 'banner']) ?></td>
        <td style="max-width:150px"><?= e($to) ?></td>
        <td class="mono" style="white-space:nowrap"><?= e(date('j.n.Y', strtotime($x['dicipta']))) ?><?php if (!empty($x['tamat'])): ?><div style="color:var(--mut)">hingga <?= e(date('j.n.y', strtotime($x['tamat']))) ?></div><?php endif; ?></td>
        <td><div style="display:flex;align-items:center;gap:8px"><span class="mono" style="min-width:52px;font-weight:600"><?= $nG ?>/<?= $nIns ?></span><span style="width:80px;height:6px;border-radius:3px;background:var(--line-2)"><span style="display:block;height:6px;border-radius:3px;background:var(--gold);width:<?= $pct ?>%"></span></span></div></td>
        <td class="mono" style="font-weight:600"><?= $nR ?></td>
        <td><span class="badge <?= $on ? 'selesai' : (empty($x['aktif']) ? 'batal' : 'baru') ?>"><?= $on ? 'Aktif' : (empty($x['aktif']) ? 'Tidak aktif' : 'Dijadual / tamat') ?></span></td>
        <td><div class="actions">
          <a class="btn sm" href="?tab=mesej&ubah=<?= e(rawurlencode($x['id'])) ?>">Ubah</a>
          <form method="post"><input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><input type="hidden" name="act" value="mesej_aktif"><input type="hidden" name="id" value="<?= e($x['id']) ?>"><button class="btn sm"><?= empty($x['aktif']) ? 'Aktifkan' : 'Nyahaktif' ?></button></form>
          <form method="post" onsubmit="return confirm('Padam mesej ini? Ia akan ditarik balik daripada aplikasi pengguna.')"><input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><input type="hidden" name="act" value="mesej_padam"><input type="hidden" name="id" value="<?= e($x['id']) ?>"><button class="btn sm">Padam</button></form>
        </div></td>
      </tr>
    <?php endforeach; if (!$msgs): ?><tr><td colspan="9" style="text-align:center;color:var(--mut);padding:30px">Belum ada mesej dihantar.</td></tr><?php endif; ?>
    </tbody></table></div>

<?php elseif ($tab === 'tetapan'): $st = stripe_store(); $fromCfg = empty($st['secret']) && stripe_on(); ?>
  <form class="f card" id="stripe" method="post" style="max-width:760px;margin-bottom:22px" onsubmit="this.querySelector('button[name=simpan]').textContent='Menyemak dengan Stripe…'">
    <input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><input type="hidden" name="act" value="stripe_simpan">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
      <h3 style="margin:0">Stripe · bayaran kad / FPX</h3>
      <span class="badge <?= stripe_on() ? (stripe_test() ? 'bukti' : 'selesai') : 'baru' ?>"><?= stripe_on() ? (stripe_test() ? 'MOD UJIAN' : 'AKTIF · SEBENAR') : 'Belum disambung' ?></span>
    </div>
    <?php if (stripe_on()): ?>
    <dl class="kv" style="margin:0">
      <dt>Secret key</dt><dd class="mono"><?= e(stripe_mask(stripe_key())) ?><?= $fromCfg ? ' <span style="color:var(--mut)">(daripada config.php)</span>' : '' ?></dd>
      <?php if (!empty($st['akaun'])): ?><dt>Akaun</dt><dd><?= e($st['akaun']) ?> <span class="mono" style="color:var(--mut)"><?= e($st['akaun_id'] ?? '') ?> · <?= e(strtoupper(($st['negara'] ?? '') . ' ' . ($st['mata_wang'] ?? ''))) ?></span></dd><?php endif; ?>
      <dt>Webhook</dt><dd><?= stripe_whsec() ? '✓ Disambung' : '⚠ Belum ada signing secret' ?> <span class="mono" style="font-size:12.5px;color:var(--mut)"><?= e(stripe_hook_url()) ?></span></dd>
      <?php if (!empty($st['diuji'])): ?><dt>Diuji</dt><dd><?= e(date('j/n/Y g:i a', strtotime($st['diuji']))) ?></dd><?php endif; ?>
    </dl>
    <?php else: ?>
    <p style="margin:0;color:var(--mut)">Tampal <b>Secret key</b> daripada dashboard.stripe.com › Developers › API keys. Mula dengan kunci ujian (<span class="mono">sk_test_…</span>), kemudian tukar ke kunci sebenar (<span class="mono">sk_live_…</span>) bila sedia menjual.</p>
    <?php endif; ?>
    <label class="l">Secret key <span class="h"><?= stripe_on() ? 'Biarkan kosong untuk kekalkan kunci semasa' : 'sk_test_… atau sk_live_…' ?></span><input class="i mono" type="password" name="stripe_secret" autocomplete="off" spellcheck="false" placeholder="<?= stripe_on() ? e(stripe_mask(stripe_key())) : 'sk_test_…' ?>"></label>
    <label class="check"><input type="checkbox" name="auto_hook" value="1" checked> Cipta webhook secara automatik (disyorkan) — tidak perlu salin signing secret</label>
    <details><summary style="cursor:pointer;color:var(--mut)">Isi webhook signing secret sendiri (pilihan)</summary>
      <label class="l" style="margin-top:8px">Webhook signing secret <span class="h">whsec_… · daripada Developers › Webhooks › endpoint <span class="mono"><?= e(stripe_hook_url()) ?></span></span><input class="i mono" type="password" name="stripe_whsec" autocomplete="off" spellcheck="false" placeholder="<?= stripe_whsec() ? e(stripe_mask(stripe_whsec())) : 'whsec_…' ?>"></label>
    </details>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
      <button class="btn primary" name="simpan">Simpan &amp; Uji</button>
      <span style="font-size:13.5px;color:var(--mut)">Kunci disemak dengan Stripe dahulu, kemudian disimpan dalam server (folder <span class="mono">data/</span>, disekat daripada pelayar). Kunci tidak dipaparkan semula.</span>
    </div>
  </form>
  <?php if (!empty($st['secret'])): ?>
  <form method="post" style="margin:-10px 0 22px" onsubmit="return confirm('Padam kunci Stripe dan webhook MyKlas? Pembelian akan kembali kepada bayaran manual.')"><input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><input type="hidden" name="act" value="stripe_padam"><button class="btn sm">Putuskan Stripe</button></form>
  <?php endif; ?>
  <form class="f" method="post" enctype="multipart/form-data" style="max-width:760px">
    <input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><input type="hidden" name="act" value="tetapan">
    <h3>Harga (RM)</h3>
    <div class="grid g3">
      <label class="l">Basic<input class="i mono" name="harga_basic" inputmode="decimal" value="<?= e(number_format((float)$s['harga_basic'], 2, '.', '')) ?>"></label>
      <label class="l">Advance<input class="i mono" name="harga_advance" inputmode="decimal" value="<?= e(number_format((float)$s['harga_advance'], 2, '.', '')) ?>"></label>
      <label class="l">Naik taraf<input class="i mono" name="harga_upgrade" inputmode="decimal" value="<?= e(number_format((float)$s['harga_upgrade'], 2, '.', '')) ?>"></label>
    </div>
    <div class="grid g2">
      <label class="l">Harga asal dicoret · Basic <span class="h">0 = tiada promosi</span><input class="i mono" name="asal_basic" inputmode="decimal" value="<?= e(number_format((float)$s['asal_basic'], 2, '.', '')) ?>"></label>
      <label class="l">Harga asal dicoret · Advance<input class="i mono" name="asal_advance" inputmode="decimal" value="<?= e(number_format((float)$s['asal_advance'], 2, '.', '')) ?>"></label>
    </div>
    <h3 style="margin-top:10px">Maklumat bayaran</h3>
    <p style="margin:0;color:var(--mut);font-size:14px"><?= stripe_on() ? 'Stripe aktif — maklumat bank di bawah tidak dipaparkan kepada pembeli.' : 'Digunakan untuk bayaran manual selagi Stripe belum disambung (di atas).' ?></p>
    <div class="grid g3">
      <label class="l">Bank<input class="i" name="bank_nama" value="<?= e($s['bank_nama']) ?>"></label>
      <label class="l">No. akaun<input class="i mono" name="bank_akaun" value="<?= e($s['bank_akaun']) ?>"></label>
      <label class="l">Nama pemilik akaun<input class="i" name="bank_pemilik" value="<?= e($s['bank_pemilik']) ?>"></label>
    </div>
    <label class="l">No. WhatsApp <span class="h">cth. 60123456789 — kosongkan untuk sembunyikan butang WhatsApp</span><input class="i mono" name="whatsapp" value="<?= e($s['whatsapp']) ?>"></label>
    <label class="l">Kod QR DuitNow <span class="h">PNG/JPG. <?= $s['qr_fail'] ? 'Semasa: ' . e($s['qr_fail']) : 'Belum dimuat naik.' ?></span><input class="i" type="file" name="qr" accept="image/png,image/jpeg"></label>
    <?php if ($s['qr_fail']): ?><label class="check"><input type="checkbox" name="buang_qr" value="1"> Buang kod QR</label><?php endif; ?>
    <h3 style="margin-top:10px">Pemasang &amp; key</h3>
    <div class="grid g3">
      <label class="l">Nama fail pemasang <span class="h">dalam folder muat-turun/</span><input class="i mono" name="fail_pemasang" value="<?= e($s['fail_pemasang']) ?>"></label>
      <label class="l">Versi<input class="i mono" name="versi" value="<?= e($s['versi']) ?>"></label>
      <label class="l">Siri key seterusnya <span class="h">hanya boleh dinaikkan</span><input class="i mono" type="number" min="<?= (int)$s['siri_seterusnya'] ?>" name="siri_seterusnya" value="<?= (int)$s['siri_seterusnya'] ?>"></label>
    </div>
    <div class="actions"><button class="btn primary">Simpan tetapan</button></div>
  </form>
  <form method="post" style="margin-top:12px" onsubmit="return confirm('Kembalikan semua harga ke lalai?')"><input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><input type="hidden" name="act" value="lalai"><button class="btn sm">Semua harga ke lalai (29.90 / 49.90 / 20)</button></form>

<?php elseif ($tab === 'testimoni'):
  $td = testi_data(); $tAll = $td['items'];
  $tEdit = null; if (isset($_GET['ubah'])) foreach ($tAll as $x) if ($x['id'] === $_GET['ubah']) $tEdit = $x;
  if (isset($_GET['baru'])) $tEdit = ['id' => '', 'nama' => '', 'peranan' => '', 'teks' => '', 'bintang' => 5, 'pakej' => 'advance', 'pesanan' => '', 'izin' => false, 'aktif' => true, 'foto' => ''];
  $tDraf = $_SESSION['testi_draf'] ?? null; unset($_SESSION['testi_draf']);
  if ($tEdit && $tDraf && ($tDraf['_baru'] ? isset($_GET['baru']) : $tDraf['id'] === $tEdit['id'])) $tEdit = array_merge($tEdit, array_intersect_key($tDraf, array_flip(['nama', 'peranan', 'teks', 'bintang', 'pakej', 'pesanan', 'izin'])));
  $tPal = ['#7A6118,#C9A227', '#1D4F91,#5B8FD9', '#0B5D2E,#3FAE6B', '#6B2D5C,#B5629F', '#A3261B,#E0745F'];
  $nShown = count(testi_shown($td));
  $hid = fn($act, $id) => '<input type="hidden" name="csrf" value="' . e(csrf_token()) . '"><input type="hidden" name="act" value="' . $act . '"><input type="hidden" name="id" value="' . e($id) . '">';
?>
  <div class="ta-grid">
  <div class="ta-col">
    <div class="card" style="padding:0;overflow:hidden">
      <div style="padding:16px 20px;border-bottom:1px solid var(--line);display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
        <div><h2 style="font-size:18px;margin:0">Testimoni Pengguna</h2><span style="font-size:13px;color:var(--mut)"><?= $nShown ?> dipapar · <?= count($tAll) - $nShown ?> disembunyi / draf</span></div>
        <a class="btn primary sm" href="?tab=testimoni&amp;baru=1">+ Tambah testimoni</a>
      </div>
      <?php foreach ($tAll as $k => $t): $on = !empty($t['aktif']) && !empty($t['izin']); $cur = $tEdit && $tEdit['id'] === $t['id']; ?>
      <div class="ta-row" style="<?= $cur ? 'background:var(--gold-tt);border-left-color:var(--gold);' : '' ?><?= $on ? '' : 'opacity:.65' ?>">
        <div class="ta-move"><form method="post"><?= $hid('testi_naik', $t['id']) ?><button class="ta-mini" aria-label="Naik" <?= $k ? '' : 'disabled' ?>>↑</button></form><form method="post"><?= $hid('testi_turun', $t['id']) ?><button class="ta-mini" aria-label="Turun" <?= $k < count($tAll) - 1 ? '' : 'disabled' ?>>↓</button></form></div>
        <span class="ta-ph" style="background:linear-gradient(135deg,<?= $tPal[crc32($t['id']) % 5] ?>)"><?php if ($t['foto']): ?><img src="../assets/testimoni/<?= e($t['foto']) ?>" alt=""><?php else: ?><?= e(testi_initials($t['nama'])) ?><?php endif; ?></span>
        <div style="flex:1;min-width:0"><b style="font-size:14px"><?= e($t['nama']) ?></b> <span style="font-size:12.5px;color:var(--mut)"><?= $t['peranan'] !== '' ? '· ' . e($t['peranan']) : '' ?></span>
          <div style="font-size:12.5px;color:var(--ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">“<?= e($t['teks']) ?>”</div>
          <div style="font-size:11.5px;color:var(--link)"><?= str_repeat('★', $t['bintang']) . str_repeat('☆', 5 - $t['bintang']) ?> <span style="color:var(--mut)">· <?= $t['pakej'] ? e(ucfirst($t['pakej'])) : 'Tiada pakej' ?><?= testi_verified($t) ? ' · ✓ Pembeli sah' : '' ?></span></div></div>
        <form method="post"><?= $hid('testi_papar', $t['id']) ?><button class="ta-pill <?= $on ? 'on' : '' ?>" aria-pressed="<?= $on ? 'true' : 'false' ?>"><?= $on ? '● Dipapar' : (empty($t['izin']) ? '○ Tiada izin' : '○ Disembunyi') ?></button></form>
        <a class="btn sm" href="?tab=testimoni&amp;ubah=<?= e(rawurlencode($t['id'])) ?>">Ubah</a>
      </div>
      <?php endforeach; if (!$tAll): ?><div style="padding:30px 20px;text-align:center;color:var(--mut)">Belum ada testimoni. Tekan <b>+ Tambah testimoni</b>.</div><?php endif; ?>
    </div>

    <?php if ($tEdit): $isNew = $tEdit['id'] === ''; ?>
    <form class="f" method="post" enctype="multipart/form-data" id="borang-testi" style="border:2px solid var(--ink)">
      <input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><input type="hidden" name="act" value="testi_simpan"><input type="hidden" name="id" value="<?= e($tEdit['id']) ?>">
      <div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0"><?= $isNew ? 'Tambah testimoni' : 'Ubah testimoni' ?></h3><a href="?tab=testimoni" aria-label="Tutup" style="font-size:22px;text-decoration:none;color:var(--ink)">×</a></div>
      <div style="display:flex;gap:18px;flex-wrap:wrap;align-items:flex-start">
        <div style="flex:0 0 150px;display:grid;gap:8px;justify-items:center">
          <span class="ta-big" id="taPrev" style="background:linear-gradient(135deg,<?= $tPal[crc32($tEdit['id'] ?: 'x') % 5] ?>)"><?php if ($tEdit['foto']): ?><img src="../assets/testimoni/<?= e($tEdit['foto']) ?>" alt="Gambar semasa"><?php else: ?><?= e(testi_initials($tEdit['nama'] ?: '?')) ?><?php endif; ?></span>
          <label class="btn sm" style="width:100%;cursor:pointer">Pilih gambar…<input type="file" name="foto" accept="image/jpeg,image/png,image/webp" id="taFile" style="position:absolute;width:1px;height:1px;opacity:0"></label>
          <?php if ($tEdit['foto']): ?><label class="check" style="font-size:12.5px"><input type="checkbox" name="buang_foto" value="1"> Buang gambar</label><?php endif; ?>
          <span style="font-size:11.5px;color:var(--mut);text-align:center">JPG / PNG / WebP · dipotong segi empat &amp; dikecilkan automatik</span>
        </div>
        <div style="flex:1 1 300px;display:grid;gap:12px">
          <div class="grid g2" style="gap:12px">
            <label class="l">Nama dipapar<input class="i" name="nama" maxlength="60" required value="<?= e($tEdit['nama']) ?>" placeholder="Cikgu Aminah"></label>
            <label class="l">Jawatan &amp; sekolah<input class="i" name="peranan" maxlength="90" value="<?= e($tEdit['peranan']) ?>" placeholder="Guru Kelas · SK ..., Kedah"></label>
          </div>
          <label class="l"><span style="display:flex;justify-content:space-between">Testimoni <span class="h mono" id="taCnt"><?= mb_strlen($tEdit['teks']) ?> / 280</span></span><textarea class="i" name="teks" id="taTeks" maxlength="280" rows="4" required><?= e($tEdit['teks']) ?></textarea></label>
          <div style="display:flex;gap:22px;flex-wrap:wrap">
            <fieldset class="ta-fs"><legend>Bintang</legend><div class="ta-stars"><?php for ($b = 5; $b >= 1; $b--): ?><input type="radio" name="bintang" id="b<?= $b ?>" value="<?= $b ?>" <?= (int)$tEdit['bintang'] === $b ? 'checked' : '' ?>><label for="b<?= $b ?>" title="<?= $b ?> bintang">★</label><?php endfor; ?></div></fieldset>
            <fieldset class="ta-fs"><legend>Pakej</legend><div style="display:flex;gap:12px"><?php foreach (['basic' => 'Basic', 'advance' => 'Advance', '' => 'Tiada'] as $v => $l): ?><label class="check" style="margin:0"><input type="radio" name="pakej" value="<?= $v ?>" <?= $tEdit['pakej'] === $v ? 'checked' : '' ?>> <?= $l ?></label><?php endforeach; ?></div></fieldset>
          </div>
          <label class="l">No. pesanan <span class="h">pilihan — lencana “✓ Pembeli sah” bila sepadan dengan pesanan berbayar</span><input class="i mono" name="pesanan" maxlength="20" value="<?= e($tEdit['pesanan']) ?>" placeholder="MK261215-XXXX"></label>
          <label class="check" style="background:<?= $tEdit['izin'] ? 'var(--ok-bg,#E3F9EC)' : '#FFF1EB' ?>;padding:10px 12px;border-radius:8px"><input type="checkbox" name="izin" value="1" <?= $tEdit['izin'] ? 'checked' : '' ?>><span><b>Guru ini telah memberi izin</b> nama, gambar &amp; kata-katanya dipaparkan di laman MyKlas. Wajib sebelum boleh dipapar.</span></label>
        </div>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:14px">
        <span id="taIzinMsg" class="note warn" hidden style="flex:1 1 100%;margin:0">Tandakan kotak izin guru dahulu — atau tekan <b>Simpan sebagai draf</b>.</span>
        <button class="btn primary" name="simpan" value="papar" id="taPapar" style="flex:1 1 180px">Simpan &amp; Papar</button>
        <button class="btn" name="simpan" value="draf">Simpan sebagai draf</button>
      </div>
    </form>
    <?php if (!$isNew): ?><form method="post" onsubmit="return confirm('Padam testimoni ini? Gambarnya juga dipadam.')"><?= $hid('testi_padam', $tEdit['id']) ?><button class="btn sm" style="color:#A3261B">Padam testimoni</button></form><?php endif; ?>
    <?php endif; ?>

    <form class="f" method="post" style="padding:20px">
      <input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><input type="hidden" name="act" value="testi_tetapan">
      <h3 style="margin:0;font-size:16px">Tetapan bahagian</h3>
      <label class="check"><input type="checkbox" name="on" value="1" <?= $td['on'] ? 'checked' : '' ?>> Papar bahagian testimoni di laman utama</label>
      <div class="grid g2" style="gap:12px;grid-template-columns:2fr 1fr">
        <label class="l">Tajuk bahagian<input class="i" name="tajuk" maxlength="90" value="<?= e($td['tajuk']) ?>"></label>
        <label class="l">Tukar slaid setiap<select class="i" name="laju"><?php foreach ([5 => '5 saat', 7 => '7 saat', 10 => '10 saat', 0 => 'Tidak automatik'] as $v => $l): ?><option value="<?= $v ?>" <?= $td['laju'] === $v ? 'selected' : '' ?>><?= $l ?></option><?php endforeach; ?></select></label>
      </div>
      <button class="btn sm" style="justify-self:start">Simpan tetapan</button>
    </form>
  </div>

  <div class="ta-col">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><span class="eyebrow" style="margin:0">Pratonton — laman utama</span><a href="../#testimoni" target="_blank" style="font-size:13px">Buka laman utama ↗</a></div>
    <div class="ta-prev"><?php $testi = $td; $root = '../'; $preview = true; require dirname(__DIR__) . '/partials/testimoni.php'; ?></div>
    <div class="note" style="font-size:13.5px;line-height:1.55">Slaid bertukar automatik dan berhenti bila tetikus di atasnya; boleh diklik anak panah, gambar kecil, atau dileret di telefon. Hanya testimoni bertanda <b>izin</b> boleh dipapar. Gambar disimpan dalam <span class="mono">assets/testimoni/</span> di server.</div>
  </div>
  </div>
  <script>
  (function () { var t = document.getElementById('taTeks'), c = document.getElementById('taCnt'), f = document.getElementById('taFile'), pv = document.getElementById('taPrev');
    if (t) t.addEventListener('input', function () { c.textContent = t.value.length + ' / 280'; });
    var bp = document.getElementById('taPapar'), iz = document.querySelector('#borang-testi input[name=izin]'), im = document.getElementById('taIzinMsg');
    if (bp) bp.addEventListener('click', function (e) { if (!iz.checked) { e.preventDefault(); im.hidden = false; iz.focus(); } });
    if (iz) iz.addEventListener('change', function () { if (iz.checked) im.hidden = true; });
    if (f) f.addEventListener('change', function () { if (!f.files[0]) return; var u = URL.createObjectURL(f.files[0]); pv.innerHTML = '<img alt="Gambar baharu" src="' + u + '">'; });
  })();
  </script>

<?php else:
  $lic = licences();
  $rows = $lic; uasort($rows, fn($x, $y) => strcmp($y['dicipta'] ?? '', $x['dicipta'] ?? ''));
  $month = count(array_filter($lic, fn($r) => substr($r['dicipta'] ?? '', 0, 7) === date('Y-m')));
  $batal = count(array_filter($lic, fn($r) => ($r['status'] ?? '') === 'batal'));
  $lastKey = $_SESSION['lastkey'] ?? (array_key_first($rows) ?: null);
  $last = $lastKey ? ($lic[$lastKey] ?? null) : null;
  $p = packages($s); ?>
  <div class="grid g4" style="margin-bottom:22px">
    <?php foreach ([['Jumlah key dijana', count($lic)], ['Bulan ini', $month], ['Nombor siri seterusnya', str_pad((string)$s['siri_seterusnya'], 6, '0', STR_PAD_LEFT)], ['Dibatalkan', $batal]] as [$l, $v]): ?>
    <div class="card"><div style="font:600 12px/1.2 'IBM Plex Sans',sans-serif;letter-spacing:1px;text-transform:uppercase;color:var(--mut)"><?= e($l) ?></div><div class="big" style="margin-top:6px"><?= e((string)$v) ?></div></div>
    <?php endforeach; ?>
  </div>
  <div class="grid g2" style="align-items:stretch;margin-bottom:24px">
    <form class="f" method="post" id="janaForm"><input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><input type="hidden" name="act" value="jana">
      <h3 style="margin:0">Maklumat Pembeli</h3>
      <label class="l">Nama guru<input class="i" name="nama" required maxlength="100" placeholder="Cikgu [Nama Pembeli]"></label>
      <label class="l">Nama sekolah<input class="i" name="sekolah" maxlength="120"></label>
      <div class="grid g2">
        <label class="l">Emel pembeli<input class="i" type="email" name="emel" maxlength="120"></label>
        <label class="l">No. telefon<input class="i" type="tel" name="telefon" maxlength="20" placeholder="01X-XXX XXXX"></label>
        <label class="l">Pakej<select class="i" name="pakej" id="janaPakej"><option value="advance">Advance — <?= e(rm($p['advance']['harga'])) ?></option><option value="basic">Basic — <?= e(rm($p['basic']['harga'])) ?></option><option value="upgrade">Naik taraf Basic → Advance — <?= e(rm($p['upgrade']['harga'])) ?></option></select></label>
        <label class="l">No. rujukan bayaran<input class="i" name="rujukan" maxlength="60" placeholder="[No. resit / transaksi]"></label>
      </div>
      <label class="l" id="janaLama" hidden>Key Basic sedia ada <span class="h">Key Advance dijana dengan nombor siri yang sama</span><input class="i mono" name="key_lama" placeholder="DSMK-000000-XXXX"></label>
      <label class="check"><input type="checkbox" name="hantar" value="1" checked> Hantar key ke emel pembeli secara automatik</label>
      <button class="btn primary block" style="min-height:52px;font-size:16px">Jana Key Baharu</button>
    </form>
    <section class="card" style="background:var(--ink);color:#fff;border-color:var(--ink);display:flex;flex-direction:column;gap:18px;justify-content:space-between;padding:28px">
      <div><div style="font:700 12px/1 'IBM Plex Mono',monospace;letter-spacing:.14em;color:var(--gold)">KEY TERKINI</div>
        <div style="font-size:14px;color:#CFC9BC;margin-top:6px"><?= $last ? 'Dijana ' . e(date('j.n.Y', strtotime($last['dicipta']))) . ' · ' . e($last['nama'] ?: '—') . ($last['sekolah'] ? ' · ' . e($last['sekolah']) : '') : 'Belum ada key dijana' ?></div></div>
      <div style="background:#1C1C1C;border:1px solid #333;border-radius:12px;padding:22px;text-align:center;font:700 clamp(22px,3vw,32px)/1.2 'IBM Plex Mono',monospace;letter-spacing:2px;word-break:break-all">
        <?php if ($lastKey): [$a1, $a2, $a3] = explode('-', $lastKey); ?><span style="color:var(--gold)"><?= $a1 ?></span><span style="color:#8F8F8F">-</span><span id="lkSerial"><?= $a2 ?></span><span style="color:#8F8F8F">-</span><span style="color:var(--gold)"><?= $a3 ?></span><?php else: ?><span style="color:#5E5A52">DSMK-······-····</span><?php endif; ?>
      </div>
      <?php if ($lastKey): ?>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button type="button" class="btn gold" style="flex:1 1 140px" data-copy="<?= e($lastKey) ?>">Salin Key</button>
        <form method="post" style="flex:1 1 140px;display:flex"><input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><input type="hidden" name="act" value="key_emel"><input type="hidden" name="key" value="<?= e($lastKey) ?>"><button class="btn" style="flex:1;border-color:#5E5A52;color:#fff" <?= $last && $last['emel'] ? '' : 'disabled title="Tiada emel pembeli"' ?>>Hantar semula emel</button></form>
        <button type="button" class="btn" style="flex:1 1 140px;border-color:#5E5A52;color:#fff" data-copy="<?= e(wa_key_message($last['nama'] ?? 'cikgu', $lastKey, $last['pakej'] ?? 'advance')) ?>">Salin mesej WhatsApp</button>
      </div>
      <?php endif; ?>
      <span style="font-size:12px;color:#A9A396;line-height:1.55">Nombor siri ditambah satu bagi setiap key. Kod semakan dijana daripada nombor siri bersama kod rahsia pembangun, supaya aplikasi boleh menyemak format key tanpa internet. Semasa pengaktifan pertama, dan secara senyap setiap kali guru ada internet, MyKlas menghantar key + ID komputer ke laman ini untuk disahkan. Satu key = satu komputer.</span>
    </section>
  </div>
  <div class="card" style="padding:0;overflow:hidden">
    <div style="padding:16px 20px;border-bottom:1px solid var(--line-2);display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center">
      <div><h3 style="margin:0">Rekod Key</h3><span style="font-size:12.5px;color:var(--mut)">Setiap key direkod sebagai satu baris · ID komputer dan semakan terakhir dikemas kini oleh aplikasi guru</span></div>
      <input class="i" type="search" id="keyCari" placeholder="Cari key, nama, sekolah…" style="max-width:260px;min-height:40px">
    </div>
    <div class="tw"><table class="t" style="min-width:1000px" id="keyJadual">
      <thead><tr><th>Key</th><th>Nama guru</th><th>Sekolah</th><th>Pakej</th><th>Tarikh</th><th>ID komputer</th><th>Semakan terakhir</th><th>Status</th><th>Tindakan</th></tr></thead>
      <tbody>
      <?php foreach ($rows as $k => $r): $stt = licence_state($r); $ids = array_column($r['komputer'] ?? [], 'id');
        $stCls = ['Aktif' => 'selesai', 'Dibatalkan' => 'batal', '2 komputer' => 'warn2', 'Baharu' => 'baru'][$stt];
        $pk = !empty($r['naik_taraf_dari']) ? 'Basic → Advance' : ucfirst($r['pakej']); ?>
        <tr data-cari="<?= e(strtolower($k . ' ' . $r['nama'] . ' ' . $r['sekolah'] . ' ' . $r['emel'] . ' ' . $r['rujukan'])) ?>" style="<?= $stt === '2 komputer' ? 'background:#FFF7F3' : '' ?>">
          <td class="mono" style="font-weight:700;white-space:nowrap"><?= e($k) ?><?php if (!empty($r['dinaik_taraf'])): ?><div style="font-weight:400;font-size:11.5px;color:var(--mut)">dinaik taraf → <?= e($r['dinaik_taraf']) ?></div><?php endif; ?></td>
          <td><b style="font-weight:600"><?= e($r['nama'] ?: '—') ?></b><?php if ($r['rujukan']): ?><div style="font-size:12px;color:var(--mut)">Ruj: <?= e($r['rujukan']) ?></div><?php endif; ?></td>
          <td style="color:var(--ink-2)"><?= e($r['sekolah'] ?: '—') ?></td>
          <td><?= e($pk) ?></td>
          <td class="mono" style="font-size:13px;color:var(--ink-2)"><?= e(date('j.n.Y', strtotime($r['dicipta']))) ?></td>
          <td class="mono" style="font-size:13px"><?= $ids ? e($ids[0]) . (!empty($r['cubaan']) ? '<div style="color:#9A3412">+ ' . count($r['cubaan']) . ' lagi: ' . e(implode(', ', array_column($r['cubaan'], 'id'))) . '</div>' : '') : 'Belum diaktif' ?></td>
          <td class="mono" style="font-size:13px;color:var(--ink-2)"><?= $r['semakan'] ? e(date('j.n.Y g:i a', strtotime($r['semakan']))) : '—' ?></td>
          <td><span class="badge <?= $stCls ?>"><?= e($stt) ?></span></td>
          <td><?php [$act2, $lbl, $cf] = $stt === 'Dibatalkan' ? ['key_pulih', 'Pulihkan', ''] : ($stt === '2 komputer' ? ['key_reset', 'Set semula komputer', 'Set semula komputer bagi ' . $k . '? Key boleh diaktifkan pada satu komputer baharu; komputer lama akan dikunci selepas semakan seterusnya.'] : ['key_batal', 'Batalkan', 'Batalkan ' . $k . '? Aplikasi guru akan dikunci 7 hari selepas semakan dalam talian seterusnya.']); ?>
            <form method="post" <?= $cf ? 'onsubmit="return confirm(' . e(json_encode($cf, JSON_UNESCAPED_UNICODE)) . ')"' : '' ?>><input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><input type="hidden" name="act" value="<?= $act2 ?>"><input type="hidden" name="key" value="<?= e($k) ?>"><button class="btn sm"><?= $lbl ?></button></form>
          </td>
        </tr>
      <?php endforeach; if (!$rows): ?><tr><td colspan="9" style="text-align:center;color:var(--mut);padding:30px">Belum ada key. Key yang diaktifkan oleh aplikasi (cth. dijana dengan skrip) akan muncul di sini secara automatik.</td></tr><?php endif; ?>
      </tbody></table></div>
  </div>
  <script>
  (function () {
    document.querySelectorAll('[data-copy]').forEach(function (b) { b.addEventListener('click', function () { navigator.clipboard.writeText(b.dataset.copy).then(function () { var t = b.textContent; b.textContent = '✓ Disalin'; setTimeout(function () { b.textContent = t; }, 1500); }); }); });
    var sel = document.getElementById('janaPakej'), lama = document.getElementById('janaLama');
    function u() { lama.hidden = sel.value !== 'upgrade'; lama.querySelector('input').required = sel.value === 'upgrade'; } sel.addEventListener('change', u); u();
    var q = document.getElementById('keyCari');
    q.addEventListener('input', function () { var v = q.value.toLowerCase().trim(); document.querySelectorAll('#keyJadual tbody tr[data-cari]').forEach(function (tr) { tr.hidden = v && tr.dataset.cari.indexOf(v) < 0; }); });
  })();
  </script>
<?php endif; ?>
</div></main>
<?php require dirname(__DIR__) . '/partials/foot.php';
