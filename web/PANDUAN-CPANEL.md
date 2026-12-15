# Panduan pasang laman jualan MyKlas di cPanel (Jimat Hosting)

Domain: **https://myklass.bijakbizzi.com**
© 2026 MyKlas · Ts Abd Rahman

## 1. Pastikan subdomain & PHP
1. cPanel › **Domains** (atau Subdomains): pastikan `myklass.bijakbizzi.com` wujud. Catat **Document Root**-nya (biasanya `/home/NAMAAKAUN/myklass.bijakbizzi.com`).
2. cPanel › **MultiPHP Manager** (atau Select PHP Version): pilih domain itu, tetapkan **PHP 8.1 atau lebih baharu**. Pastikan sambungan `fileinfo` dan `mbstring` aktif.
3. cPanel › **SSL/TLS Status**: jalankan **AutoSSL** supaya https berfungsi.

## 2. Muat naik fail
1. cPanel › **File Manager** › buka Document Root subdomain.
2. **Upload** fail `myklas-laman.zip`, kemudian klik kanan › **Extract**. Pastikan `index.php` berada terus dalam Document Root (bukan dalam subfolder).
3. Jika fail `.htaccess` tidak kelihatan: Settings (atas kanan) › tandakan **Show Hidden Files**.
4. Muat naik pemasang `MyKlas-Setup-1.0.0.exe` ke dalam folder **muat-turun/**. (Ambil dari GitHub › Releases. Fail besar: jika upload gagal, guna FTP / FileZilla.)

## 3. Emel penghantar
1. cPanel › **Email Accounts** › Create: `noreply@bijakbizzi.com` (atau nama lain).
2. Jika anda guna nama lain, ubah `from_email` dalam **config.php** (File Manager › klik kanan › Edit).
3. Uji: buat satu pesanan ujian sendiri dan semak sama ada emel sampai (semak folder Spam juga). Log emel: `data/emel.log`.

## 4. config.php (RAHSIA — jangan kongsi)
- `key_secret` — sudah diisi, sama dengan `keySecret` aplikasi. **Jangan ubah**, atau semua key yang dijana tidak akan diterima aplikasi.
- `admin_password` — kata laluan halaman admin. Tukar kepada kata laluan anda sendiri (sekurang-kurangnya 10 aksara).
- `admin_email` — notifikasi pesanan baharu dihantar ke sini.

## 4b. Stripe — bayaran kad / FPX, key dihantar automatik
Bila kunci Stripe diisi, pembeli terus dibawa ke halaman bayaran Stripe. Selepas bayaran berjaya, key dijana dan diemel **serta-merta** tanpa perlu disahkan oleh admin. Jika kunci dibiarkan kosong, laman kekal dengan bayaran manual (pindahan bank + muat naik bukti).

1. Daftar / log masuk **dashboard.stripe.com** (akaun Malaysia, mata wang MYR). Lengkapkan maklumat perniagaan & akaun bank untuk menerima wang.
2. **Settings › Payment methods**: hidupkan **Cards** dan **FPX** (pilihan: GrabPay). Laman ini menggunakan kaedah yang dihidupkan di sini.
3. **Mula dengan mod ujian** (togol "Test mode"):
   - **Developers › API keys** › salin **Secret key** (`sk_test_…`) → isi `stripe_secret` dalam `config.php`.
   - **Developers › Webhooks › Add endpoint**:
     - URL: `https://myklass.bijakbizzi.com/api/stripe.php`
     - Peristiwa: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`
     - Salin **Signing secret** (`whsec_…`) → isi `stripe_webhook_secret` dalam `config.php`.
   - Buat pesanan ujian di laman, bayar dengan kad ujian **4242 4242 4242 4242** (tarikh luput masa depan, CVC sebarang). Key mesti muncul di halaman pesanan & dalam emel. Admin › Harga Lesen menunjukkan "MOD UJIAN".
4. **Bila sedia menjual**: matikan Test mode, ulang langkah 3 dengan kunci **sebenar** (`sk_live_…`) dan webhook **sebenar** (signing secret baharu), kemudian kemas kini `config.php`.
5. **Jangan** tampal secret key di mana-mana tempat lain (WhatsApp, emel, chat). Hanya dalam `config.php` di cPanel.
6. Bayaran balik (refund): buat di dashboard Stripe, kemudian batalkan key di Admin › Key & Lesen jika perlu.

Log ralat Stripe (jika ada): `data/stripe.log`.

## 5. Admin
Buka **https://myklass.bijakbizzi.com/admin/** dan log masuk.
- **Harga & bayaran**: isi bank, no. akaun, nama pemilik, no. WhatsApp, muat naik kod QR DuitNow. Harga boleh diubah bila-bila masa (lalai 29.90 / 49.90 / 20).
- **Pesanan (Stripe)**: tiada tindakan diperlukan — key dihantar automatik dan anda terima emel "Dibayar (Stripe)". Butiran pesanan memaut ke bayaran dalam dashboard Stripe.
- **Pesanan (manual, jika Stripe tidak diisi)**: bila pembeli muat naik bukti bayaran, anda terima emel. Semak bukti, kemudian tekan **Sahkan bayaran & hantar key** — key dijana dan diemel automatik.
- **Key lesen**: jana key manual (cth. jualan tunai/pukal sekolah) dan semak key.
- Siri key bermula dari **000003** (000001 & 000002 sudah digunakan pembangun).

## 6. Selepas laman berjalan
Tukar `landingUrl` dalam rahsia GitHub `MYKLAS_CONFIG_JSON` kepada `https://myklass.bijakbizzi.com`, kemudian bina semula `.exe` — supaya butang "Beli lesen" dalam aplikasi membuka laman ini.

## Keselamatan
- `config.php`, `lib.php`, `data/` dan `partials/` disekat daripada pelayar oleh `.htaccess`.
- Sandarkan folder **data/** secara berkala (pesanan, key dikeluarkan, bukti bayaran).
