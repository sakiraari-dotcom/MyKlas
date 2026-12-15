<?php
// MyKlas · Dasar Privasi (diperlukan oleh Google untuk sambungan Google Drive)
// © 2026 MyKlas · Ts Abd Rahman. Hak cipta terpelihara.
require __DIR__ . '/lib.php';
$title = 'Dasar Privasi'; $robots = 'index, follow';
$mail = cfg()['admin_email'];
require __DIR__ . '/partials/head.php'; ?>
<main class="page"><article class="wrap legal">
<h1>Dasar Privasi</h1>
<p class="meta">MyKlas · Sistem Pengurusan Guru · Berkuat kuasa 12 November 2026</p>

<p>MyKlas ialah aplikasi Windows untuk guru, dibangunkan oleh Ts Abd Rahman. Dasar ini menerangkan maklumat yang dikumpul, cara ia digunakan, dan hak anda, selaras dengan Akta Perlindungan Data Peribadi 2010 (Malaysia).</p>
<p class="en"><b>English summary:</b> MyKlas stores teachers' class data on the teacher's own computer. The developer does not receive or store student data. Optional Google Drive backup saves files only to the teacher's own Google Drive, in a folder created by MyKlas.</p>

<h2>1. Data kelas disimpan dalam komputer anda</h2>
<p>Semua data yang guru masukkan — nama murid, kelas, jadual, markah, PBD, bintang, OPR, minit mesyuarat dan gambar — disimpan <b>dalam komputer guru sahaja</b>. Data ini <b>tidak dihantar kepada pembangun</b> dan pembangun tidak boleh melihatnya.</p>

<h2>2. Maklumat yang dikumpul oleh pembangun</h2>
<ul>
<li><b>Pembelian lesen:</b> nama, nama sekolah, emel, nombor telefon, pakej dan bukti bayaran (jika bayaran manual) — untuk memproses pesanan dan menghantar key lesen.</li>
<li><b>Bayaran dalam talian:</b> diproses oleh <b>Stripe</b>. Butiran kad atau perbankan dalam talian dimasukkan terus di halaman Stripe dan <b>tidak</b> diterima atau disimpan oleh MyKlas. Kami hanya menerima status bayaran, jumlah dan rujukan transaksi. Lihat dasar privasi Stripe di stripe.com/my/privacy.</li>
<li><b>Pengaktifan lesen:</b> key lesen, ID komputer rawak (contoh: PC-XXXX-XXXX), nama guru dan sekolah yang dimasukkan semasa pengaktifan, dan tarikh semakan terakhir — untuk memastikan satu key digunakan pada satu komputer.</li>
<li><b>Mesej pembangun:</b> ID pemasangan rawak tanpa nama, versi aplikasi dan jenis pakej — untuk menghantar makluman dan kemas kini yang berkaitan.</li>
</ul>
<p>Kami tidak menjual atau berkongsi maklumat ini dengan pihak ketiga, kecuali jika dikehendaki oleh undang-undang.</p>

<h2>3. Google Drive (pilihan, pakej Advance)</h2>
<p>Jika guru memilih <b>Sambung Akaun Google</b>, MyKlas meminta kebenaran skop <code>drive.file</code> dan alamat emel akaun tersebut:</p>
<ul>
<li>MyKlas mencipta satu folder <b>“MyKlas”</b> dalam Google Drive <b>milik guru sendiri</b> dan hanya menyimpan sandaran data, OPR, laporan dan kad di dalamnya.</li>
<li>Dengan skop <code>drive.file</code>, MyKlas <b>tidak boleh membaca, mengubah atau memadam fail lain</b> dalam Drive guru.</li>
<li>Fail dihantar terus dari komputer guru ke Google. <b>Pembangun tidak menerima, melihat atau menyimpan</b> fail atau token Google guru. Token disimpan dalam komputer guru sahaja.</li>
<li>Alamat emel Google hanya dipaparkan dalam aplikasi supaya guru tahu akaun mana yang disambung.</li>
<li>Guru boleh menyulitkan sandaran dengan kata laluan sendiri; tanpa kata laluan itu sandaran tidak boleh dibuka, termasuk oleh pembangun.</li>
<li>Kebenaran boleh ditarik balik bila-bila masa melalui butang <b>Putuskan sambungan Google Drive</b> dalam MyKlas atau di <a href="https://myaccount.google.com/permissions">myaccount.google.com/permissions</a>.</li>
</ul>
<p class="en">MyKlas's use and transfer of information received from Google APIs adheres to the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements. Google user data is used only to provide the backup feature the teacher requested; it is not sent to the developer, not used for advertising, and not shared with anyone.</p>

<h2>4. Data murid</h2>
<p>Guru bertanggungjawab ke atas data murid yang dimasukkan ke dalam MyKlas mengikut dasar sekolah dan KPM. Data murid kekal dalam komputer guru dan, jika dipilih, dalam Google Drive guru.</p>

<h2>5. Keselamatan & penyimpanan</h2>
<p>Rekod pesanan dan lesen disimpan di pelayan laman ini dengan akses terhad kepada pentadbir. Rekod disimpan selagi lesen aktif dan untuk tujuan perakaunan.</p>

<h2>6. Hak anda</h2>
<p>Anda boleh meminta salinan, pembetulan atau pemadaman maklumat pembelian dan lesen anda dengan menghubungi kami.</p>

<h2>7. Hubungi kami</h2>
<p>Ts Abd Rahman · <a href="mailto:<?= e($mail) ?>"><?= e($mail) ?></a></p>
</article></main>
<?php require __DIR__ . '/partials/foot.php';
