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
];
