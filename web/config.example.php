<?php
// MyKlas · Laman jualan — TETAPAN RAHSIA
// Salin fail ini sebagai config.php dalam folder yang sama, kemudian isi nilai di bawah.
// config.php TIDAK boleh dibuka melalui pelayar (disekat oleh .htaccess).

return [
    // MESTI sama dengan "keySecret" dalam config.json aplikasi (rahsia MYKLAS_CONFIG_JSON di GitHub).
    'key_secret'     => 'TUKAR-KEPADA-KEYSECRET-ANDA',

    // Kata laluan untuk /admin. Gunakan sekurang-kurangnya 12 aksara.
    'admin_password' => 'TUKAR-KATA-LALUAN-ADMIN',

    // Emel anda — notifikasi pesanan baharu dihantar ke sini.
    'admin_email'    => 'sakira.ari@gmail.com',

    // Emel PENGHANTAR (sebaiknya emel pada domain hosting anda, cth. jualan@domainanda.my — cipta dalam cPanel › Email Accounts).
    'from_email'     => 'noreply@bijakbizzi.com',
    'from_name'      => 'MyKlas',

    // ---- Stripe (bayaran kad / FPX) ----
    // CARA DISYORKAN: isi di /admin › Harga Lesen › Stripe › "Simpan & Uji" (disimpan dalam data/stripe.json, webhook dicipta automatik).
    // Nilai di bawah hanya sandaran jika tidak diisi melalui admin. Biarkan kosong.
    'stripe_secret'  => '',
    // Developers › Webhooks › endpoint https://DOMAIN/api/stripe.php › "Signing secret" (whsec_…)
    'stripe_webhook_secret' => '',
];
