<?php
// MyKlas · Status pesanan & muat naik bukti bayaran
// © 2026 MyKlas · Ts Abd Rahman. Hak cipta terpelihara.
require __DIR__ . '/lib.php';
$no = (string)($_GET['no'] ?? $_POST['no'] ?? '');
$t  = (string)($_GET['t'] ?? $_POST['t'] ?? '');
$o = find_order($no);
if (!$o || !hash_equals($o['t'], $t)) { http_response_code(404); $title = 'Pesanan tidak dijumpai'; require __DIR__ . '/partials/head.php'; ?>
  <main class="page"><div class="wrap" style="max-width:640px"><h2 style="font-size:32px">Pesanan tidak dijumpai</h2><p>Gunakan pautan penuh daripada emel pesanan anda.</p><a class="btn" href="./">Laman utama</a></div></main>
<?php require __DIR__ . '/partials/foot.php'; exit; }

$s = settings(); $p = packages($s);
$msg = null; $err = null;

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_check();
    $f = $_FILES['bukti'] ?? null;
    $ok = ['jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png', 'pdf' => 'application/pdf'];
    if (in_array($o['status'], ['selesai', 'batal'], true)) $err = 'Pesanan ini sudah ditutup.';
    elseif (!$f || $f['error'] !== UPLOAD_ERR_OK) $err = 'Sila pilih fail resit bayaran (gambar atau PDF).';
    elseif ($f['size'] > 5 * 1048576) $err = 'Fail terlalu besar (maksimum 5 MB).';
    else {
        $ext = strtolower(pathinfo($f['name'], PATHINFO_EXTENSION));
        $mime = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
        if (!isset($ok[$ext]) || $ok[$ext] !== $mime) $err = 'Hanya fail JPG, PNG atau PDF diterima.';
        else {
            ensure_data();
            if (!is_dir(DATA_DIR . '/bukti')) mkdir(DATA_DIR . '/bukti', 0750, true);
            $name = $o['no'] . '-' . bin2hex(random_bytes(4)) . '.' . ($ext === 'jpeg' ? 'jpg' : $ext);
            move_uploaded_file($f['tmp_name'], DATA_DIR . '/bukti/' . $name);
            $nota = trim(mb_substr((string)($_POST['nota'] ?? ''), 0, 300));
            $o = update_order($o['no'], function ($x) use ($name, $nota) { $x['bukti'] = $name; $x['status'] = 'bukti'; $x['nota_pembeli'] = $nota; $x['masa_bukti'] = date('c'); return $x; });
            send_mail(cfg()['admin_email'], "[MyKlas] Bukti bayaran {$o['no']} · " . rm($o['harga']),
                "{$o['nama']} telah memuat naik bukti bayaran untuk pesanan {$o['no']} (" . $p[$o['pakej']]['nama'] . ', ' . rm($o['harga']) . ").\n" . ($nota ? "Nota: $nota\n" : '') . "\nSahkan dan hantar key di: " . base_url() . "/admin/?no={$o['no']}", $o['emel']);
            $msg = 'Terima kasih! Bukti bayaran diterima. Key lesen akan dihantar ke ' . $o['emel'] . ' selepas bayaran disahkan.';
        }
    }
}

$pk = $p[$o['pakej']];
$title = 'Pesanan ' . $o['no'];
require __DIR__ . '/partials/head.php';
?>
<main class="page"><div class="wrap" style="max-width:980px">
  <?php if (!empty($_GET['baru']) && !$msg): ?><div class="note ok" style="margin-bottom:20px">✓ Pesanan diterima. Salinan maklumat ini juga dihantar ke <b><?= e($o['emel']) ?></b>. Simpan halaman ini untuk semakan.</div><?php endif; ?>
  <?php if ($msg): ?><div class="note ok" style="margin-bottom:20px">✓ <?= e($msg) ?></div><?php endif; ?>
  <?php if ($err): ?><div class="note warn" style="margin-bottom:20px"><?= e($err) ?></div><?php endif; ?>

  <div class="eyebrow">Pesanan <?= e($o['no']) ?></div>
  <h2 style="font-size:34px;margin-bottom:8px"><?= e($pk['nama']) ?></h2>
  <p style="margin:0 0 28px"><span class="badge <?= e($o['status']) ?>"><?= e(STATUS[$o['status']]) ?></span></p>

  <?php if ($o['status'] === 'selesai'): ?>
    <div class="card" style="border-color:var(--ok)">
      <h3>Key lesen anda</h3>
      <div class="big" style="margin:10px 0 14px;user-select:all"><?= e($o['key']) ?></div>
      <p style="margin:0;color:var(--mut)">Buka MyKlas › <b>Lesen</b> (atau "Saya sudah ada key lesen" semasa dibuka kali pertama), tampal key di atas dan tekan <b>Aktifkan</b>. Key juga telah dihantar ke emel anda.</p>
    </div>
  <?php elseif ($o['status'] === 'batal'): ?>
    <div class="note warn">Pesanan ini telah dibatalkan. <?= $o['catatan'] ? e($o['catatan']) : '' ?></div>
  <?php else: ?>
  <div class="paybox">
    <div class="card">
      <h3>1 · Buat bayaran</h3>
      <dl class="kv" style="margin:14px 0 0">
        <dt>Jumlah</dt><dd class="mono" style="font-size:22px"><?= e(rm($o['harga'])) ?></dd>
        <?php if ($s['bank_akaun']): ?>
        <dt>Bank</dt><dd><?= e($s['bank_nama']) ?></dd>
        <dt>No. akaun</dt><dd class="mono" style="user-select:all"><?= e($s['bank_akaun']) ?></dd>
        <dt>Nama akaun</dt><dd><?= e($s['bank_pemilik']) ?></dd>
        <?php endif; ?>
        <dt>Rujukan</dt><dd class="mono"><?= e($o['no']) ?></dd>
      </dl>
      <?php if (!$s['bank_akaun'] && !$s['qr_fail']): ?><div class="note" style="margin-top:14px">Maklumat akaun bayaran akan dihantar kepada anda melalui emel atau WhatsApp tidak lama lagi.</div><?php endif; ?>
      <h3 style="margin-top:28px">2 · Muat naik resit bayaran</h3>
      <?php if ($o['status'] === 'bukti'): ?><p class="note" style="margin:10px 0">Bukti bayaran sudah diterima<?= !empty($o['masa_bukti']) ? ' pada ' . e(date('j/n/Y g:i a', strtotime($o['masa_bukti']))) : '' ?>. Anda boleh muat naik semula jika perlu.</p><?php endif; ?>
      <form method="post" enctype="multipart/form-data" style="display:grid;gap:12px;margin-top:10px">
        <input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><input type="hidden" name="no" value="<?= e($o['no']) ?>"><input type="hidden" name="t" value="<?= e($o['t']) ?>">
        <label class="l">Resit / tangkapan skrin bayaran <span class="h">JPG, PNG atau PDF · maks 5 MB</span><input class="i" type="file" name="bukti" accept=".jpg,.jpeg,.png,.pdf" required></label>
        <label class="l">Nota <span class="h">Pilihan</span><input class="i" name="nota" maxlength="300" placeholder="cth. Dibayar dari akaun suami"></label>
        <button class="btn primary" type="submit">Hantar bukti bayaran</button>
      </form>
      <?php if ($s['whatsapp']): ?><p style="margin:16px 0 0;font-size:14px;color:var(--mut)">Ada masalah? <a href="<?= e(wa_link($s['whatsapp'], "Salam, saya {$o['nama']}. Pesanan MyKlas {$o['no']} (" . rm($o['harga']) . ').')) ?>" target="_blank" rel="noopener">WhatsApp kami</a>.</p><?php endif; ?>
    </div>
    <div class="qr">
      <?php if ($s['qr_fail']): ?><img src="<?= e($s['qr_fail']) ?>" alt="Kod QR DuitNow"><div style="margin-top:8px">Imbas dengan apl bank anda (DuitNow QR)</div>
      <?php else: ?><div style="padding:30px 8px">Pindahan bank / DuitNow ke akaun di sebelah.</div><?php endif; ?>
    </div>
  </div>
  <?php endif; ?>

  <dl class="kv card" style="margin-top:24px">
    <dt>Nama</dt><dd><?= e($o['nama']) ?></dd>
    <dt>Emel</dt><dd><?= e($o['emel']) ?></dd>
    <dt>Telefon</dt><dd><?= e($o['telefon']) ?></dd>
    <?php if ($o['sekolah']): ?><dt>Sekolah</dt><dd><?= e($o['sekolah']) ?></dd><?php endif; ?>
    <?php if ($o['key_lama']): ?><dt>Key Basic</dt><dd class="mono"><?= e($o['key_lama']) ?></dd><?php endif; ?>
    <dt>Tarikh</dt><dd><?= e(date('j/n/Y g:i a', strtotime($o['masa']))) ?></dd>
  </dl>
</div></main>
<?php require __DIR__ . '/partials/foot.php';
