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
        $tajuk = trim(mb_substr((string)($_POST['tajuk'] ?? ''), 0, 120));
        $isi = trim(mb_substr(str_replace("\r\n", "\n", (string)($_POST['isi'] ?? '')), 0, 2000));
        if ($tajuk === '' || $isi === '') back('Tajuk dan isi mesej diperlukan.', '?tab=mesej' . ($id ? '&ubah=' . rawurlencode($id) : '&baru=1'));
        $pautan = trim((string)($_POST['pautan'] ?? ''));
        if ($pautan !== '' && !preg_match('#^https?://#i', $pautan)) $pautan = 'https://' . $pautan;
        $sasaran = array_values(array_intersect(array_keys(MSG_TARGET), (array)($_POST['sasaran'] ?? [])));
        $d = fn($k) => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)($_POST[$k] ?? '')) ? $_POST[$k] : '';
        $m = ['tajuk' => $tajuk, 'isi' => $isi, 'jenis' => array_key_exists($_POST['jenis'] ?? '', MSG_KIND) ? $_POST['jenis'] : 'info',
              'pautan' => $pautan, 'sasaran' => count($sasaran) === count(MSG_TARGET) ? [] : $sasaran, 'mula' => $d('mula'), 'tamat' => $d('tamat'),
              'aktif' => !empty($_POST['aktif'])];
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
        $n = min(100, max(1, (int)($_POST['bil'] ?? 1)));
        $pkg = ($_POST['pakej'] ?? 'A') === 'B' ? 'B' : 'A';
        $ref = trim(mb_substr((string)($_POST['rujukan'] ?? 'manual'), 0, 60)) ?: 'manual';
        $keys = with_lock(function () use ($n, $pkg) {
            $s = settings(); $start = max(1, (int)$s['siri_seterusnya']);
            $s['siri_seterusnya'] = $start + $n; save_settings($s);
            $o = []; for ($i = 0; $i < $n; $i++) $o[] = make_key($start + $i, $pkg); return $o;
        });
        foreach ($keys as $k) log_key($k, $pkg === 'B' ? 'basic' : 'advance', $ref);
        $_SESSION['newkeys'] = $keys;
        back('✓ ' . count($keys) . ' key dijana.', '?tab=key');
    }
    if ($act === 'semak') { $_SESSION['semak'] = (string)($_POST['key'] ?? ''); back('', '?tab=key'); }
}

// ---- Paparan ----
$s = settings(); $p = packages($s);
$tab = $_GET['tab'] ?? 'pesanan';
$all = array_reverse(orders());
$count = array_count_values(array_column($all, 'status'));
$revenue = array_sum(array_map(fn($o) => $o['status'] === 'selesai' ? $o['harga'] : 0, $all));
$title = 'Admin';
$headerRight = '<nav class="menu" style="display:flex;position:static;flex-direction:row;padding:0;background:none"><a href="../" target="_blank">Lihat laman ↗</a><a href="?keluar=1">Log keluar</a></nav>';
require dirname(__DIR__) . '/partials/head.php';
?>
<main class="page"><div class="wrap">
  <?php if ($weakPw): ?><div class="note warn" style="margin-bottom:16px">Kata laluan admin masih lemah. Tukar <b>admin_password</b> dalam config.php.</div><?php endif; ?>
  <?php if (cfg()['key_secret'] === 'TUKAR-KEPADA-KEYSECRET-ANDA'): ?><div class="note warn" style="margin-bottom:16px"><b>key_secret belum ditetapkan</b> dalam config.php — key yang dijana TIDAK akan diterima oleh aplikasi.</div><?php endif; ?>
  <?php if ($flash): ?><div class="note <?= str_contains($flash, 'GAGAL') ? 'warn' : (str_starts_with($flash, '✓') ? 'ok' : '') ?>" style="margin-bottom:16px"><?= e($flash) ?></div><?php endif; ?>

  <div class="grid g4" style="margin-bottom:22px">
    <div class="card"><div style="color:var(--mut);font-size:14px">Menunggu bayaran</div><div class="big"><?= (int)($count['baru'] ?? 0) ?></div></div>
    <div class="card" style="border-color:#BcD3F0"><div style="color:var(--mut);font-size:14px">Perlu disahkan</div><div class="big"><?= (int)($count['bukti'] ?? 0) ?></div></div>
    <div class="card"><div style="color:var(--mut);font-size:14px">Selesai</div><div class="big"><?= (int)($count['selesai'] ?? 0) ?></div></div>
    <div class="card" style="background:var(--ink);color:#fff;border-color:var(--ink)"><div style="color:#A9A396;font-size:14px">Jualan disahkan</div><div class="big"><?= e(rm($revenue)) ?></div></div>
  </div>

  <div class="tabs"><?php foreach (['pesanan' => 'Pesanan', 'mesej' => 'Mesej kepada pengguna', 'tetapan' => 'Harga & bayaran', 'key' => 'Key lesen'] as $k => $l): ?><a href="?tab=<?= $k ?>" class="<?= $tab === $k ? 'on' : '' ?>"><?= $l ?></a><?php endforeach; ?></div>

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
        </dl>
        <div class="qr"><?php if ($o['bukti']): $isPdf = str_ends_with($o['bukti'], '.pdf'); ?>
          <?php if (!$isPdf): ?><a href="?bukti=<?= e(rawurlencode($o['bukti'])) ?>" target="_blank"><img src="?bukti=<?= e(rawurlencode($o['bukti'])) ?>" alt="Bukti bayaran"></a><?php endif; ?>
          <a href="?bukti=<?= e(rawurlencode($o['bukti'])) ?>" target="_blank">Buka bukti bayaran<?= $isPdf ? ' (PDF)' : '' ?> ↗</a>
        <?php else: ?><div style="padding:24px 6px">Tiada bukti bayaran lagi</div><?php endif; ?></div>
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
  $showForm = $edit || isset($_GET['baru']);
  $m = $edit ?: ['id' => '', 'tajuk' => '', 'isi' => '', 'jenis' => 'info', 'pautan' => '', 'sasaran' => [], 'mula' => '', 'tamat' => '', 'aktif' => true];
  $st = read_json('mesej-statistik.json', []);
  $today = date('Y-m-d');
  $hits = $st[$today] ?? [];
  $byT = []; foreach ($hits as $k => $n) { $t = explode('|', $k)[0]; $byT[$t] = ($byT[$t] ?? 0) + $n; }
  $live = count(messages_live()); ?>
  <div class="note" style="margin-bottom:16px">Mesej di sini muncul dalam menu <b>Mesej Pembangun</b> aplikasi MyKlas setiap pengguna, berserta notifikasi Windows. Aplikasi menyemak bila dibuka dan setiap 6 jam (perlu internet). Memadam atau menyahaktifkan mesej akan <b>menariknya balik</b> daripada aplikasi.</div>
  <div class="grid g4" style="margin-bottom:18px">
    <div class="card"><div style="color:var(--mut);font-size:14px">Mesej aktif</div><div class="big"><?= $live ?></div></div>
    <?php foreach (['percubaan' => 'Semakan · percubaan', 'advance' => 'Semakan · Advance', 'basic' => 'Semakan · Basic'] as $k => $l): ?>
    <div class="card"><div style="color:var(--mut);font-size:14px"><?= e($l) ?> hari ini</div><div class="big"><?= (int)($byT[$k] ?? 0) ?></div></div>
    <?php endforeach; ?>
  </div>
  <?php if ($showForm): ?>
  <form class="f" method="post" style="margin-bottom:22px">
    <input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><input type="hidden" name="act" value="mesej_simpan"><input type="hidden" name="id" value="<?= e($m['id']) ?>">
    <h3><?= $edit ? 'Ubah mesej' : 'Mesej baharu' ?></h3>
    <div class="grid" style="grid-template-columns:2fr 1fr;gap:14px">
      <label class="l">Tajuk<input class="i" name="tajuk" maxlength="120" required value="<?= e($m['tajuk']) ?>" placeholder="cth. Versi 1.0.4 kini tersedia"></label>
      <label class="l">Jenis<select class="i" name="jenis"><?php foreach (MSG_KIND as $k => $l): ?><option value="<?= $k ?>" <?= $m['jenis'] === $k ? 'selected' : '' ?>><?= e($l) ?></option><?php endforeach; ?></select></label>
    </div>
    <label class="l">Isi mesej<textarea class="i" name="isi" rows="6" maxlength="2000" required placeholder="Tulis mesej kepada pengguna MyKlas…"><?= e($m['isi']) ?></textarea></label>
    <label class="l">Pautan <span class="h">Pilihan — butang "Buka pautan" dalam aplikasi, cth. halaman muat turun atau borang</span><input class="i" name="pautan" value="<?= e($m['pautan']) ?>" placeholder="https://myklass.bijakbizzi.com/#muat-turun"></label>
    <div class="l" style="display:grid;gap:8px"><span style="font-weight:600;font-size:14px">Hantar kepada <span class="h" style="font-weight:400;color:var(--mut)">— tiada pilihan = semua pengguna</span></span>
      <div style="display:flex;gap:14px;flex-wrap:wrap"><?php foreach (MSG_TARGET as $k => $l): ?><label class="check"><input type="checkbox" name="sasaran[]" value="<?= $k ?>" <?= in_array($k, $m['sasaran'], true) ? 'checked' : '' ?>> <?= e($l) ?></label><?php endforeach; ?></div></div>
    <div class="grid g3">
      <label class="l">Mula papar <span class="h">Kosong = serta-merta</span><input class="i" type="date" name="mula" value="<?= e($m['mula']) ?>"></label>
      <label class="l">Tamat papar <span class="h">Kosong = tiada had</span><input class="i" type="date" name="tamat" value="<?= e($m['tamat']) ?>"></label>
      <label class="check" style="align-self:end;padding-bottom:12px"><input type="checkbox" name="aktif" value="1" <?= !empty($m['aktif']) ? 'checked' : '' ?>> <b>Aktif — hantar kepada pengguna</b></label>
    </div>
    <div class="actions"><button class="btn primary">Simpan mesej</button><a class="btn" href="?tab=mesej">Batal</a></div>
  </form>
  <?php else: ?>
  <div style="display:flex;justify-content:flex-end;margin-bottom:10px"><a class="btn sm primary" href="?tab=mesej&baru=1">+ Mesej baharu</a></div>
  <?php endif; ?>
  <div class="tw card" style="padding:0"><table class="t">
    <thead><tr><th>Mesej</th><th>Jenis</th><th>Kepada</th><th>Tempoh</th><th>Status</th><th></th></tr></thead>
    <tbody>
    <?php foreach ($msgs as $x): $on = in_array($x['id'], array_column(messages_live(), 'id'), true); ?>
      <tr>
        <td><b><?= e($x['tajuk']) ?></b><div style="color:var(--mut);font-size:13px;max-width:420px;white-space:pre-wrap"><?= e(mb_strimwidth($x['isi'], 0, 160, '…')) ?></div><?php if ($x['pautan']): ?><div style="font-size:12.5px"><a href="<?= e($x['pautan']) ?>" target="_blank" rel="noopener"><?= e($x['pautan']) ?></a></div><?php endif; ?></td>
        <td><?= e(MSG_KIND[$x['jenis']] ?? $x['jenis']) ?></td>
        <td><?= $x['sasaran'] ? e(implode(', ', array_map(fn($t) => MSG_TARGET[$t], $x['sasaran']))) : 'Semua' ?></td>
        <td style="white-space:nowrap"><?= $x['mula'] ? e(date('j/n/y', strtotime($x['mula']))) : 'Serta-merta' ?><br><span style="color:var(--mut)">hingga <?= $x['tamat'] ? e(date('j/n/y', strtotime($x['tamat']))) : '—' ?></span></td>
        <td><span class="badge <?= $on ? 'selesai' : (empty($x['aktif']) ? 'batal' : 'baru') ?>"><?= $on ? 'Sedang dihantar' : (empty($x['aktif']) ? 'Tidak aktif' : 'Dijadualkan / tamat') ?></span></td>
        <td><div class="actions">
          <a class="btn sm" href="?tab=mesej&ubah=<?= e(rawurlencode($x['id'])) ?>">Ubah</a>
          <form method="post"><input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><input type="hidden" name="act" value="mesej_aktif"><input type="hidden" name="id" value="<?= e($x['id']) ?>"><button class="btn sm"><?= empty($x['aktif']) ? 'Aktifkan' : 'Nyahaktif' ?></button></form>
          <form method="post" onsubmit="return confirm('Padam mesej ini? Ia akan ditarik balik daripada aplikasi pengguna.')"><input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><input type="hidden" name="act" value="mesej_padam"><input type="hidden" name="id" value="<?= e($x['id']) ?>"><button class="btn sm">Padam</button></form>
        </div></td>
      </tr>
    <?php endforeach; if (!$msgs): ?><tr><td colspan="6" style="text-align:center;color:var(--mut);padding:30px">Belum ada mesej. Tekan "+ Mesej baharu".</td></tr><?php endif; ?>
    </tbody></table></div>

<?php elseif ($tab === 'tetapan'): ?>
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

<?php else:
  $new = $_SESSION['newkeys'] ?? null; unset($_SESSION['newkeys']);
  $semak = $_SESSION['semak'] ?? null; unset($_SESSION['semak']);
  $log = array_reverse(read_json('kunci.json', [])); ?>
  <div class="grid g2" style="align-items:start">
    <form class="f" method="post"><input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><input type="hidden" name="act" value="jana">
      <h3>Jana key secara manual</h3>
      <p style="margin:0;color:var(--mut);font-size:14px">Untuk jualan di luar laman ini (cth. tunai, pukal sekolah). Siri seterusnya: <b class="mono"><?= str_pad((string)$s['siri_seterusnya'], 6, '0', STR_PAD_LEFT) ?></b></p>
      <div class="grid g2"><label class="l">Pakej<select class="i" name="pakej"><option value="A">Advance</option><option value="B">Basic</option></select></label><label class="l">Bilangan<input class="i mono" type="number" name="bil" min="1" max="100" value="1"></label></div>
      <label class="l">Rujukan <span class="h">cth. nama pembeli / sekolah</span><input class="i" name="rujukan" maxlength="60"></label>
      <button class="btn primary">Jana key</button>
      <?php if ($new): ?><textarea class="i mono" rows="<?= min(10, count($new)) ?>" readonly onclick="this.select()"><?= e(implode("\n", $new)) ?></textarea><?php endif; ?>
    </form>
    <form class="f" method="post"><input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><input type="hidden" name="act" value="semak">
      <h3>Semak key</h3>
      <label class="l">Key<input class="i mono" name="key" placeholder="DSMK-000000-XXXX" value="<?= e((string)$semak) ?>"></label>
      <button class="btn">Semak</button>
      <?php if ($semak !== null && $semak !== ''): $kp = key_package($semak); ?><div class="note <?= $kp ? 'ok' : 'warn' ?>"><?= $kp ? 'Sah · pakej ' . ucfirst($kp) : 'Tidak sah untuk key_secret semasa.' ?></div><?php endif; ?>
    </form>
  </div>
  <h3 style="margin:28px 0 10px">Key dikeluarkan · <?= count($log) ?></h3>
  <div class="tw card" style="padding:0"><table class="t"><thead><tr><th>Key</th><th>Pakej</th><th>Rujukan</th><th>Nama / emel</th><th>Tarikh</th></tr></thead><tbody>
    <?php foreach (array_slice($log, 0, 300) as $k): ?><tr><td class="mono"><?= e($k['key']) ?></td><td><?= e(ucfirst($k['pakej'])) ?></td><td><?= e($k['rujukan']) ?></td><td><?= e(trim($k['nama'] . ' ' . $k['emel'])) ?: '—' ?></td><td><?= e(date('j/n/y g:i a', strtotime($k['masa']))) ?></td></tr><?php endforeach; ?>
    <?php if (!$log): ?><tr><td colspan="5" style="text-align:center;color:var(--mut);padding:24px">Belum ada key dikeluarkan melalui laman ini.</td></tr><?php endif; ?>
  </tbody></table></div>
<?php endif; ?>
</div></main>
<?php require dirname(__DIR__) . '/partials/foot.php';
