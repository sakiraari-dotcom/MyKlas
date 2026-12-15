<?php
// MyKlas · Terma Perkhidmatan
// © 2026 MyKlas · Ts Abd Rahman. Hak cipta terpelihara.
require __DIR__ . '/lib.php';
$title = 'Terma Perkhidmatan'; $robots = 'index, follow';
$mail = cfg()['admin_email'];
require __DIR__ . '/partials/head.php'; ?>
<main class="page"><article class="wrap legal">
<h1>Terma Perkhidmatan</h1>
<p class="meta">MyKlas · Sistem Pengurusan Guru · Berkuat kuasa 12 November 2026</p>
<p class="en"><b>English summary:</b> MyKlas is licensed per computer. Teachers keep ownership of their data and are responsible for keeping backups. The software is provided as is.</p>

<h2>1. Lesen</h2>
<ul>
<li>MyKlas dilesenkan, bukan dijual. Setiap key lesen sah untuk <b>satu komputer</b> pada satu masa. Key boleh dipindahkan ke komputer lain melalui menu <b>Lesen › Tukar komputer</b>.</li>
<li>Percubaan percuma selama 60 hari disediakan. Selepas tamat, key lesen diperlukan untuk terus menggunakan aplikasi.</li>
<li>Key yang dikongsi, dijual semula atau digunakan pada lebih daripada satu komputer boleh dibatalkan.</li>
</ul>

<h2>2. Pembayaran</h2>
<p>Harga semasa dipaparkan di laman utama dalam Ringgit Malaysia (RM), sekali bayar. Bayaran dalam talian (kad debit / kredit atau FPX) diproses dengan selamat oleh Stripe; key lesen dipaparkan dan dihantar ke emel sebaik sahaja bayaran berjaya. Bagi bayaran manual, key dihantar selepas bayaran disahkan.</p>

<h2>3. Data anda</h2>
<ul>
<li>Data kelas adalah milik guru dan disimpan dalam komputer guru. Lihat <a href="privasi.php">Dasar Privasi</a>.</li>
<li>Guru bertanggungjawab membuat sandaran secara berkala (ke folder/USB atau Google Drive) dan mematuhi dasar sekolah berkaitan data murid.</li>
</ul>

<h2>4. Penggunaan yang dibenarkan</h2>
<p>Pengguna tidak boleh menyahkompil, mengubah suai, atau mengedarkan semula aplikasi, atau cuba memintas sistem lesen.</p>

<h2>5. Penafian</h2>
<p>MyKlas disediakan “seadanya”. Pembangun berusaha memastikan aplikasi berfungsi dengan betul, tetapi tidak bertanggungjawab ke atas kehilangan data akibat kerosakan komputer, kegagalan sandaran atau penggunaan yang salah. MyKlas bukan produk rasmi Kementerian Pendidikan Malaysia.</p>

<h2>6. Perubahan terma</h2>
<p>Terma ini boleh dikemas kini dari semasa ke semasa. Versi terkini sentiasa di halaman ini.</p>

<h2>7. Undang-undang</h2>
<p>Terma ini tertakluk kepada undang-undang Malaysia.</p>

<h2>8. Hubungi kami</h2>
<p>Ts Abd Rahman · <a href="mailto:<?= e($mail) ?>"><?= e($mail) ?></a></p>
</article></main>
<?php require __DIR__ . '/partials/foot.php';
