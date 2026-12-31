<?php
// MyKlas · Laman jualan
// © 2026 MyKlas · Ts Abd Rahman. Hak cipta terpelihara.
require __DIR__ . '/lib.php';
$s = settings();
$p = packages($s);
$dl = installer_info($s);
$csrf = csrf_token();
$minPrice = min($p['basic']['harga'], $p['advance']['harga']);
$pick = in_array($_GET['pakej'] ?? '', ['basic', 'advance', 'upgrade'], true) ? $_GET['pakej'] : 'advance';
$icons = [
  'murid' => '<path d="M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1"/><circle cx="9" cy="7" r="4"/><path d="M22 19v-1a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  'omr'   => '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/>',
  'pbd'   => '<path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="m9 14 2 2 4-4"/>',
  'jadual'=> '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  'star'  => '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
  'target'=> '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  'yuran' => '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
  'minit' => '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  'send'  => '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
  'lock'  => '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  'remed' => '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  'kelas' => '<path d="M3 7h18M3 12h18M3 17h10"/><circle cx="18" cy="17" r="3"/>',
  'print' => '<path d="M6 9V3h12v6M6 18H4v-7h16v7h-2"/><rect x="8" y="14" width="8" height="7"/>',
  'down'  => '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
];
function ic(string $k): string { global $icons; return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $icons[$k] . '</svg>'; }
$advList = [
  'Imbas OMR tanpa had + analisis item',
  'Analisis Sasaran TOV · OTR · ETR (% atau TP) & headcount',
  'Kelas Saya: penerima bantuan & PAJSK',
  'Kutipan yuran kelas & resit rasmi bernombor siri',
  'Tugas Saya: persatuan, kelab, uniform, sukan + simpan surat JPN / PPD',
  'Jana Minit Mesyuarat format sekolah',
  'Jana OPR (One Page Report) siap cetak',
  'Peringatan & notifikasi Windows',
  'Kad matrik bergambar',
  'Tag meja & penanda buku',
  'Sandaran automatik ke Google Drive',
  '5 tema warna & saiz teks',
];
$basicList = [
  'Murid & kelas, import Excel/CSV',
  'Urus kelas: namakan semula, pindah & pulihkan murid',
  'Murid pemulihan & menu Guru Pemulihan',
  'Carian pantas murid (Ctrl K)',
  'Jadual peribadi & acara',
  'Anugerah Bintang',
  'PBD TP1–TP6 & eksport',
  'Peperiksaan & imbas OMR (3 / bulan)',
  'Kad matrik',
  'Laporan ibu bapa (WhatsApp / slip)',
  'Naik kelas & arkib sesi',
  'Pratonton cetak · sandaran ke USB · dwibahasa BM/EN',
];
$cmp = [
  'Pengajaran' => [['Murid & kelas, import Excel', 1, 1], ['Urus kelas: namakan semula, padam, keluarkan & pulihkan murid', 1, 1], ['Murid pemulihan (semua guru) & menu Guru Pemulihan', 1, 1], ['Jadual peribadi & acara', 1, 1], ['Anugerah Bintang', 1, 1], ['PBD TP1–TP6', 1, 1], ['Laporan ibu bapa (WhatsApp / slip)', 1, 1], ['Naik kelas & arkib sesi', 1, 1]],
  'Peperiksaan' => [['Imbas OMR dengan telefon', '3 / bulan', 'Tanpa had'], ['Analisis item (soalan paling banyak salah)', 0, 1], ['Analisis Sasaran TOV · OTR · ETR (% atau TP Tahap 1)', 0, 1]],
  'Guru kelas & tugasan' => [['Kutipan yuran & resit rasmi', 0, 1], ['Penerima bantuan & PAJSK kelas', 0, 1], ['Menu Tugas Saya', 0, 1], ['Simpan surat JPN / PPD dalam Tugas Saya', 0, 1], ['Jana Minit Mesyuarat', 0, 1], ['Jana OPR', 0, 1]],
  'Cetakan & lain-lain' => [['Pratonton cetak MyKlas (pilih pencetak, salinan, halaman)', 1, 1], ['Kad matrik', 1, 1], ['Kad bergambar, tag meja, penanda buku', 0, 1], ['Peringatan & notifikasi Windows', 0, 1], ['Sandaran Google Drive', 0, 1], ['Tema tambahan', 0, 1]],
];
$shots = [
  ['papan', 'Papan Pemuka', 'Waktu mengajar seterusnya, acara akan datang dan bintang terbanyak — sekali pandang.'],
  ['omr', 'Analisis OMR', 'Markah keluar sebaik telefon mengambil gambar. Soalan paling banyak salah dikenal pasti automatik.'],
  ['pbd', 'PBD', 'Rekod TP1–TP6 sekelas dalam satu grid, eksport mesra sistem KPM.'],
  ['sasaran', 'Analisis Sasaran', 'TOV, OTR, ETR dan headcount gred dikira daripada markah yang sudah ada.'],
  ['yuran', 'Kutipan Yuran', 'Untuk guru kelas: siapa sudah bayar, baki tertunggak, resit rasmi dua salinan.'],
  ['minit', 'Jana Minit', 'Minit format sekolah dengan pratonton A4; tindakan bertarikh masuk peringatan.'],
];
?><!doctype html>
<html lang="ms">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>MyKlas — Sistem Pengurusan Guru untuk Windows</title>
<meta name="description" content="MyKlas: urus murid, PBD, peperiksaan, imbas OMR dengan telefon, kutipan yuran, minit mesyuarat dan OPR — dalam satu aplikasi Windows. Cuba percuma 60 hari.">
<meta property="og:title" content="MyKlas — Satu sistem untuk seluruh kerja guru">
<meta property="og:description" content="Cuba percuma 60 hari. Sekali bayar, seumur hidup — dari <?= e(rm($minPrice)) ?>.">
<meta property="og:image" content="assets/ss-papan.jpg">
<link rel="icon" href="assets/favicon.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=IBM+Plex+Mono:wght@500;600;700&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/style.css?v=5">
</head>
<body>
<header class="top">
  <div class="wrap">
    <a class="brand" href="#"><img src="assets/logo-dark.svg" alt=""><span>My<b>Klas</b></span></a>
    <button class="menu-toggle" aria-expanded="false" aria-controls="menu" onclick="const m=document.getElementById('menu');m.classList.toggle('open');this.setAttribute('aria-expanded',m.classList.contains('open'))">Menu</button>
    <nav class="menu" id="menu">
      <a href="#ciri">Ciri</a>
      <a href="#harga">Harga</a>
      <a href="#soalan">Soalan Lazim</a>
      <a class="btn sm line-gold" href="#muat-turun"><?= ic('down') ?> Muat Turun</a>
      <a class="btn sm gold" href="#beli">Beli Sekarang</a>
    </nav>
  </div>
</header>

<section class="hero">
  <div class="wrap">
    <div>
      <div class="eyebrow">Untuk guru sekolah Malaysia · Windows 10 / 11</div>
      <h1>Satu sistem untuk <b>seluruh kerja guru.</b></h1>
      <p class="lead">Murid, PBD, peperiksaan, imbas OMR dengan telefon, murid pemulihan, kutipan yuran kelas, minit mesyuarat dan OPR — dalam satu aplikasi. Data kekal dalam komputer anda.</p>
      <div class="cta">
        <a class="btn gold" href="#muat-turun"><?= ic('down') ?> Muat turun &amp; cuba percuma 60 hari</a>
        <a class="btn ghost" href="#beli">Beli lesen — dari <?= e(rm($minPrice)) ?></a>
      </div>
      <p class="small">Percuma 60 hari · semua ciri Advance · tiada kad diperlukan · sekali bayar, seumur hidup</p>
      <div class="trust">
        <div><b>60 hari</b>percubaan penuh</div>
        <div><b>0.3 s</b>setiap borang OMR</div>
        <div><b>0</b>data murid di pelayan</div>
      </div>
    </div>
    <div class="shot"><div class="bar"><i></i><i></i><i></i></div><img src="assets/ss-papan.jpg" alt="Papan Pemuka MyKlas: waktu mengajar seterusnya, acara akan datang dan bintang terbanyak" width="2040" height="1275"></div>
  </div>
</section>

<section id="ciri">
  <div class="wrap">
    <div class="sec-head">
      <div class="eyebrow">Ciri</div>
      <h2>Masukkan data sekali. MyKlas jana yang selebihnya.</h2>
      <p>MyKlas melengkapkan sistem KPM, bukan menggantikannya. Tiada modul kehadiran dan tiada kerja dua kali — hanya perkara yang guru buat sendiri setiap hari.</p>
    </div>
    <div class="grid g3">
      <div class="card feat"><div class="ic"><?= ic('omr') ?></div><h3>Imbas OMR dengan telefon</h3><p>Cetak borang bernama, ambil gambar dengan kamera telefon. Markah dan analisis item keluar serta-merta. Tiada apl perlu dipasang.</p></div>
      <div class="card feat"><div class="ic"><?= ic('pbd') ?></div><h3>PBD tanpa pening</h3><p>Grid TP1–TP6 sekelas, taburan TP dan eksport Excel yang mesra sistem KPM.</p></div>
      <div class="card feat"><div class="ic"><?= ic('target') ?></div><h3>Analisis Sasaran <span class="tag">ADVANCE</span></h3><p>TOV · OTR · ETR dalam peratus atau ikut TP untuk Tahap 1, headcount dan senarai murid perlu intervensi — dikira automatik.</p></div>
      <div class="card feat"><div class="ic"><?= ic('yuran') ?></div><h3>Kelas Saya <span class="tag">ADVANCE</span></h3><p>Untuk guru kelas: rekod kutipan yuran, cetak resit rasmi bernombor siri, penerima bantuan dan PAJSK.</p></div>
      <div class="card feat"><div class="ic"><?= ic('minit') ?></div><h3>Minit &amp; OPR <span class="tag">ADVANCE</span></h3><p>Minit mesyuarat format sekolah dan One Page Report siap cetak. Perkara berbangkit dibawa automatik.</p></div>
      <div class="card feat"><div class="ic"><?= ic('star') ?></div><h3>Anugerah Bintang &amp; kad</h3><p>Beri bintang dalam satu klik. Cetak kad matrik, tag meja dan penanda buku untuk setiap murid.</p></div>
      <div class="card feat"><div class="ic"><?= ic('jadual') ?></div><h3>Jadual &amp; peringatan</h3><p>Jadual waktu peribadi, acara dan tarikh akhir — notifikasi Windows sebelum waktunya tiba.</p></div>
      <div class="card feat"><div class="ic"><?= ic('send') ?></div><h3>Laporan ibu bapa</h3><p>Mesej WhatsApp siap ditaip untuk setiap murid (bintang &amp; purata PBD), atau cetak slip.</p></div>
      <div class="card feat"><div class="ic"><?= ic('remed') ?></div><h3>Murid pemulihan <span class="tag new">BAHARU</span></h3><p>Mana-mana guru boleh menanda murid pemulihan BM atau Matematik. Guru Pemulihan dapat senarai merentas kelas dengan TP terkini.</p></div>
      <div class="card feat"><div class="ic"><?= ic('kelas') ?></div><h3>Urus kelas &amp; murid <span class="tag new">BAHARU</span></h3><p>Namakan semula atau padam kelas, pindah murid, keluarkan murid berpindah sekolah dan pulihkan semula bila perlu.</p></div>
      <div class="card feat"><div class="ic"><?= ic('print') ?></div><h3>Pratonton cetak <span class="tag new">BAHARU</span></h3><p>Lihat setiap halaman sebelum mencetak, pilih pencetak, bilangan salinan dan halaman — tanpa ralat pratonton Windows.</p></div>
      <div class="card feat"><div class="ic"><?= ic('lock') ?></div><h3>Data kekal di komputer anda</h3><p>Tiada pelayan menyimpan data murid. Sandaran ke USB atau Google Drive anda sendiri.</p></div>
    </div>
  </div>
</section>

<section class="alt gallery" id="skrin">
  <div class="wrap">
    <div class="sec-head" style="margin-left:auto;margin-right:auto;text-align:center">
      <div class="eyebrow">Lihat sendiri</div>
      <h2>Inilah rupa MyKlas sebenar.</h2>
    </div>
    <div class="tabs" role="tablist" aria-label="Tangkapan skrin">
      <?php foreach ($shots as $i => [$k, $t]): ?><button role="tab" aria-selected="<?= $i ? 'false' : 'true' ?>" data-i="<?= $i ?>"><?= e($t) ?></button><?php endforeach; ?>
    </div>
    <?php foreach ($shots as $i => [$k, $t, $d]): ?>
    <figure role="tabpanel" data-p="<?= $i ?>" <?= $i ? 'hidden' : '' ?>><img src="assets/ss-<?= $k ?>.jpg" alt="Skrin <?= e($t) ?> MyKlas" loading="lazy" width="2040" height="1275"><figcaption><?= e($d) ?></figcaption></figure>
    <?php endforeach; ?>
  </div>
</section>

<section id="omr">
  <div class="wrap">
    <div class="sec-head">
      <div class="eyebrow">Imbas OMR</div>
      <h2>Telefon anda ialah pengimbasnya.</h2>
      <p>Tiada mesin OMR, tiada apl untuk dipasang. Telefon dan komputer hanya perlu berada dalam Wi-Fi (atau hotspot) yang sama.</p>
    </div>
    <div class="omr-steps">
      <div class="card"><h3>Cetak borang bernama</h3><p>20 soalan muat 2 borang sehelai A4; 40 / 60 soalan sehelai. Nama murid sudah tercetak.</p></div>
      <div class="card"><h3>Imbas kod QR</h3><p>Kod QR di skrin MyKlas membuka halaman imbasan dalam pelayar telefon.</p></div>
      <div class="card"><h3>Ambil gambar</h3><p>Komputer memproses gambar dalam sekelip mata. Markah dipaparkan di telefon dan direkod terus.</p></div>
    </div>
  </div>
</section>

<section class="alt" id="muat-turun">
  <div class="wrap">
    <div class="sec-head">
      <div class="eyebrow">Muat turun</div>
      <h2>Cuba MyKlas percuma selama 60 hari.</h2>
      <p>Semua ciri Advance dibuka sepanjang percubaan. Bila anda membeli lesen, data anda kekal — tiada apa perlu dimasukkan semula.</p>
    </div>
    <div class="dl">
      <div class="dl-card">
        <div style="display:flex;align-items:center;gap:14px"><img src="assets/logo-dark.svg" alt="" width="54"><div><b style="font-size:20px">MyKlas untuk Windows</b><div class="meta">Versi <?= e($s['versi']) ?><?= $dl['mb'] ? ' · ' . (int)$dl['mb'] . ' MB' : '' ?> · <?= e($s['fail_pemasang']) ?></div></div></div>
        <?php if ($dl['ada']): ?>
          <a class="btn gold" href="<?= e($dl['url']) ?>" download><?= ic('down') ?> Muat turun percuma (Windows 10 / 11)</a>
        <?php else: ?>
          <span class="btn gold" aria-disabled="true" style="opacity:.6;cursor:not-allowed">Pemasang akan tersedia tidak lama lagi</span>
        <?php endif; ?>
        <ul><li>Percuma 60 hari</li><li>Bebas iklan</li><li>Kemas kini percuma</li><li>Berfungsi tanpa internet</li></ul>
        <div class="note" style="background:#232323;border-color:#333;color:#CFC9BC">Jika Windows memaparkan <b>"Windows protected your PC"</b>, klik <b>More info › Run anyway</b>. Ini biasa bagi perisian baharu yang belum dikenali Microsoft.</div>
      </div>
      <div class="steps">
        <div class="step"><b class="n">01</b><div><b>Muat turun &amp; pasang</b><p>Jalankan fail pemasang dan ikut arahan di skrin.</p></div></div>
        <div class="step"><b class="n">02</b><div><b>Mula percubaan 60 hari</b><p>Pilih "Mula percubaan percuma" semasa MyKlas dibuka kali pertama.</p></div></div>
        <div class="step"><b class="n">03</b><div><b>Isi profil &amp; import murid</b><p>Menu dibina mengikut tugas anda — guru kelas, panitia, kelab dan lain-lain.</p></div></div>
        <div class="step"><b class="n">04</b><div><b>Beli key bila sedia</b><p>Masukkan key di menu Lesen. Semua data kekal.</p></div></div>
        <div class="req">Keperluan: Windows 10 / 11 (64-bit) · RAM 4 GB · ruang 500 MB · telefon berkamera untuk imbas OMR (pilihan).</div>
      </div>
    </div>
  </div>
</section>

<?php $testi = testi_data(); $root = ''; require __DIR__ . '/partials/testimoni.php'; ?>

<section id="harga">
  <div class="wrap">
    <div class="sec-head" style="margin-left:auto;margin-right:auto;text-align:center">
      <div class="eyebrow">Harga</div>
      <h2>Sekali bayar. Milik anda seumur hidup.</h2>
      <p>Satu lesen untuk satu komputer. Tiada yuran bulanan, tiada langganan.</p>
    </div>
    <div class="prices">
      <div class="price">
        <h3 style="font-size:22px">Basic</h3>
        <div><span class="amt"><?= e(rm($p['basic']['harga'])) ?></span><?php if ((float)$s['asal_basic'] > 0): ?><span class="old"><?= e(rm($s['asal_basic'])) ?></span><?php endif; ?></div>
        <div class="once">sekali bayar · seumur hidup</div>
        <ul><?php foreach ($basicList as $x): ?><li><?= e($x) ?></li><?php endforeach; ?></ul>
        <a class="btn" href="?pakej=basic#beli" data-pick="basic">Pilih Basic</a>
      </div>
      <div class="price best">
        <span class="ribbon">PALING BERBALOI</span>
        <h3 style="font-size:22px">Advance</h3>
        <div><span class="amt"><?= e(rm($p['advance']['harga'])) ?></span><?php if ((float)$s['asal_advance'] > 0): ?><span class="old"><?= e(rm($s['asal_advance'])) ?></span><?php endif; ?></div>
        <div class="once">sekali bayar · seumur hidup</div>
        <ul><li class="sub">Semua dalam Basic, ditambah:</li><?php foreach ($advList as $x): ?><li><?= e($x) ?></li><?php endforeach; ?></ul>
        <a class="btn gold" href="?pakej=advance#beli" data-pick="advance">Pilih Advance</a>
      </div>
    </div>
    <div class="upgrade">
      <div><b>Sudah ada Basic?</b> Naik taraf ke Advance dengan hanya <b class="mono"><?= e(rm($p['upgrade']['harga'])) ?></b>. Key anda yang sama dinaik taraf.</div>
      <a class="btn sm primary" href="?pakej=upgrade#beli" data-pick="upgrade">Naik taraf</a>
    </div>

    <h3 style="margin:56px 0 16px;font-size:22px">Bandingkan pakej</h3>
    <div class="tw"><table class="cmp">
      <thead><tr><th>Ciri</th><th>Basic</th><th class="adv">Advance</th></tr></thead>
      <tbody>
      <?php foreach ($cmp as $g => $rows): ?>
        <tr class="grp"><td colspan="3"><?= e($g) ?></td></tr>
        <?php foreach ($rows as [$n, $b, $a]): ?>
        <tr><td><?= e($n) ?></td>
          <?php foreach ([$b, $a] as $v): ?><td class="<?= $v === 0 ? 'n' : 'y' ?>"><?= is_string($v) ? e($v) : ($v ? '✓' : '—') ?></td><?php endforeach; ?>
        </tr>
        <?php endforeach; ?>
      <?php endforeach; ?>
      </tbody>
    </table></div>
  </div>
</section>

<section class="alt" id="beli">
  <div class="wrap order">
    <div>
      <div class="eyebrow">Beli lesen</div>
      <h2>Tiga langkah. Key dihantar ke emel anda.</h2>
      <div class="grid how" style="margin-top:28px;gap:22px">
        <div class="step"><span class="n">1</span><div><b>Isi borang pesanan</b><?php if (stripe_on()): ?><p style="margin:2px 0 0;color:var(--mut)">Pilih pakej dan isi maklumat anda.</p></div></div>
        <div class="step"><span class="n">2</span><div><b>Bayar dalam talian</b><p style="margin:2px 0 0;color:var(--mut)">Kad debit / kredit atau FPX (perbankan dalam talian) di halaman bayaran selamat Stripe.</p></div></div>
        <div class="step"><span class="n">3</span><div><b>Terima key lesen serta-merta</b><p style="margin:2px 0 0;color:var(--mut)">Key DSMK dipaparkan dan dihantar ke emel sebaik sahaja bayaran berjaya.</p></div></div>
        <?php else: ?><p style="margin:2px 0 0;color:var(--mut)">Anda akan menerima nombor pesanan dan maklumat bayaran.</p></div></div>
        <div class="step"><span class="n">2</span><div><b>Bayar &amp; hantar bukti</b><p style="margin:2px 0 0;color:var(--mut)">Pindahan bank atau DuitNow, kemudian muat naik resit bayaran di halaman pesanan anda.</p></div></div>
        <div class="step"><span class="n">3</span><div><b>Terima key lesen</b><p style="margin:2px 0 0;color:var(--mut)">Key DSMK dihantar ke emel selepas bayaran disahkan — biasanya dalam hari yang sama.</p></div></div>
        <?php endif; ?>
      </div>
      <div class="note" style="margin-top:28px">Belum pasti? <a href="#muat-turun">Muat turun dan cuba dahulu</a> — percubaan 60 hari membuka semua ciri, dan data anda kekal selepas membeli.</div>
    </div>
    <form class="f" method="post" action="pesan.php" id="borang">
      <input type="hidden" name="csrf" value="<?= e($csrf) ?>">
      <label class="hp" aria-hidden="true">Laman web <input name="laman" tabindex="-1" autocomplete="off"></label>
      <div class="pk" role="radiogroup" aria-label="Pakej">
        <?php foreach ($p as $k => $pk): ?>
        <label><input type="radio" name="pakej" value="<?= $k ?>" <?= $k === $pick ? 'checked' : '' ?> data-harga="<?= e(number_format($pk['harga'], 2, '.', '')) ?>"><b><?= e($pk['nama']) ?></b><span class="mono"><?= e(rm($pk['harga'])) ?></span></label>
        <?php endforeach; ?>
      </div>
      <label class="l" id="keyLama" <?= $pick === 'upgrade' ? '' : 'hidden' ?>>Key Basic sedia ada <span class="h">Key yang sama akan dinaik taraf ke Advance.</span><input class="i mono" name="key_lama" placeholder="DSMK-000000-XXXX" autocomplete="off"></label>
      <label class="l">Nama penuh<input class="i" name="nama" required maxlength="100" autocomplete="name"></label>
      <label class="l">Emel <span class="h">Key lesen dihantar ke sini.</span><input class="i" type="email" name="emel" required maxlength="120" autocomplete="email"></label>
      <label class="l">No. telefon (WhatsApp)<input class="i" type="tel" name="telefon" required maxlength="20" autocomplete="tel" placeholder="cth. 012-345 6789"></label>
      <label class="l">Nama sekolah <span class="h">Pilihan</span><input class="i" name="sekolah" maxlength="120"></label>
      <label class="check"><input type="checkbox" name="setuju" required> Saya faham satu lesen adalah untuk satu komputer, dan key tidak boleh dikongsi atau dijual semula.</label>
      <div class="total"><span>Jumlah</span><b id="jumlah"><?= e(rm($p[$pick]['harga'])) ?></b></div>
      <button class="btn primary block" type="submit"><?= stripe_on() ? 'Teruskan ke bayaran' : 'Hantar pesanan' ?></button>
      <?php if (stripe_on()): ?><p class="small" style="margin:8px 0 0;text-align:center;color:var(--mut)">🔒 Bayaran selamat oleh Stripe · Kad · FPX</p><?php endif; ?>
    </form>
  </div>
</section>

<section id="soalan">
  <div class="wrap">
    <div class="sec-head"><div class="eyebrow">Soalan lazim</div><h2>Ada soalan?</h2></div>
    <div class="faq">
      <details><summary>Adakah percubaan 60 hari benar-benar percuma?</summary><p>Ya. Muat turun, pasang dan gunakan semua ciri Advance selama 60 hari dari tarikh pemasangan. Tiada kad bank diperlukan.</p></details>
      <details><summary>Apa berlaku selepas 60 hari?</summary><p>MyKlas akan dikunci dan meminta key lesen. Data anda tidak dipadam — ia dibuka semula serta-merta sebaik key dimasukkan.</p></details>
      <details><summary>Perlukah internet?</summary><p>Hanya semasa memulakan percubaan dan mengaktifkan key. Selepas itu MyKlas berfungsi sepenuhnya tanpa internet. Sandaran ke Google Drive (Advance) menggunakan internet bila ada.</p></details>
      <details><summary>Di mana data murid disimpan?</summary><p>Dalam komputer anda sahaja. Kami tidak menyimpan sebarang data murid di pelayan kami. Anda boleh membuat sandaran ke USB atau Google Drive anda sendiri.</p></details>
      <details><summary>Adakah MyKlas menggantikan sistem KPM?</summary><p>Tidak. MyKlas melengkapkan kerja guru yang tidak disediakan oleh sistem KPM. Rekod rasmi (kehadiran, PAJSK dan lain-lain) tetap dikemas kini dalam sistem KPM. PBD boleh dieksport untuk memudahkan kemasukan.</p></details>
      <details><summary>Bagaimana imbasan OMR berfungsi tanpa apl?</summary><p>MyKlas memaparkan kod QR. Imbas dengan kamera telefon untuk membuka halaman imbasan dalam pelayar, kemudian ambil gambar borang. Telefon dan komputer mesti berada dalam Wi-Fi atau hotspot yang sama.</p></details>
      <details><summary>Saya bukan guru kelas. Bolehkah saya tanda murid pemulihan?</summary><p>Boleh. Semua guru boleh menanda murid pemulihan di menu Murid &amp; Kelas. Jika anda Guru Pemulihan, pilih tugas itu dalam Profil untuk mendapat menu Murid Pemulihan bagi kelas yang anda jaga.</p></details>
      <details><summary>Bagaimana mendapatkan versi terbaharu?</summary><p>Muat turun pemasang terbaharu di halaman ini dan pasang di atas versi lama. Data, key lesen dan tetapan anda kekal.</p></details>
      <details><summary>Bolehkah saya naik taraf dari Basic ke Advance?</summary><p>Boleh, dengan <?= e(rm($p['upgrade']['harga'])) ?> sahaja. Pilih "Naik taraf" dalam borang dan masukkan key Basic anda. Key yang sama dinaik taraf — tiada pemasangan semula.</p></details>
      <details><summary>Bolehkah saya pasang di dua komputer?</summary><p>Satu lesen untuk satu komputer. Jika anda menukar komputer, hubungi kami untuk memindahkan lesen.</p></details>
      <details><summary>Bagaimana jika saya tidak menerima key?</summary><p>Semak folder Spam / Promosi. Jika masih tiada, hubungi kami di <a href="mailto:<?= e(cfg()['admin_email']) ?>"><?= e(cfg()['admin_email']) ?></a><?php if ($s['whatsapp']): ?> atau <a href="<?= e(wa_link($s['whatsapp'], 'Salam, saya ingin bertanya tentang pesanan MyKlas saya.')) ?>" target="_blank" rel="noopener">WhatsApp</a><?php endif; ?> bersama nombor pesanan anda.</p></details>
    </div>
  </div>
</section>

<footer>
  <div class="wrap">
    <a class="brand" href="#"><img src="assets/logo-dark.svg" alt="" style="width:34px"><span>My<b>Klas</b></span></a>
    <span><?= e(COPYRIGHT) ?> · <a href="privasi.php">Dasar Privasi</a> · <a href="terma.php">Terma Perkhidmatan</a> · <a href="mailto:<?= e(cfg()['admin_email']) ?>"><?= e(cfg()['admin_email']) ?></a></span>
  </div>
</footer>

<script>
(function () {
  // Galeri
  var tabs = document.querySelectorAll('.gallery [role=tab]'), panes = document.querySelectorAll('.gallery [role=tabpanel]');
  tabs.forEach(function (t) { t.addEventListener('click', function () {
    tabs.forEach(function (x) { x.setAttribute('aria-selected', x === t ? 'true' : 'false'); });
    panes.forEach(function (p) { p.hidden = p.dataset.p !== t.dataset.i; });
  }); });
  // Borang pesanan
  var f = document.getElementById('borang'), jumlah = document.getElementById('jumlah'), keyLama = document.getElementById('keyLama');
  function upd() {
    var r = f.querySelector('input[name=pakej]:checked'); if (!r) return;
    jumlah.textContent = 'RM' + Number(r.dataset.harga).toFixed(2);
    keyLama.hidden = r.value !== 'upgrade';
    keyLama.querySelector('input').required = r.value === 'upgrade';
  }
  f.addEventListener('change', upd); upd();
  document.querySelectorAll('[data-pick]').forEach(function (a) { a.addEventListener('click', function (e) {
    e.preventDefault(); var r = f.querySelector('input[value=' + a.dataset.pick + ']'); r.checked = true; upd();
    document.getElementById('beli').scrollIntoView({ behavior: 'smooth' });
  }); });
  // Tutup menu mudah alih selepas klik
  document.querySelectorAll('#menu a').forEach(function (a) { a.addEventListener('click', function () { document.getElementById('menu').classList.remove('open'); }); });
})();
</script>
</body>
</html>
