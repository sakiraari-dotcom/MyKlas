# MyKlas — Status Kod (Windows .exe)

Kemas kini: 4 Nov 2026. Arahan pembangun: "mulakan koding untuk versi exe dengan OMR scanning dari pelayar, jangan bina apl dahulu". **Tiada apl Android dibina**. Telefon mengimbas melalui pelayar.

## Teknologi
- **Electron 44.4.0** (Node 24) + React 18 + Vite 5 + **better-sqlite3 13** (WAL). Electron 33 tidak serasi kerana better-sqlite3 13 perlukan Node 22 ke atas.
- Pemasang: **electron-builder 26.17** NSIS (`release/MyKlas-Setup-1.0.0.exe`). Pemasang dwibahasa BM/EN dan ada perjanjian lesen.
- Fon IBM Plex dibundel, jadi aplikasi berfungsi tanpa internet.
- Kod disimpan dalam git tempatan, 5 commit. **Belum ditolak ke GitHub kerana nama repo (owner/repo) belum diberi.**

## Skrin siap (27 laluan, semua diuji dalam pelayar tanpa ralat)
Alu-aluan/Percubaan · Kunci tamat tempoh · Persediaan Awal · Papan Pemuka (Hari Ini) · Murid & Kelas · Jadual & Acara · Bintang · PBD · Peperiksaan & OMR · Imbas (QR telefon) · Cetak Borang OMR · Analisis Sasaran · Kad/Tag Meja/Penanda Buku · Ibu Bapa · OPR · Naik Kelas & Arkib · Kelas Saya (Pemulihan · Yuran · Tetapan Yuran · Resit A5 2 salinan) · Profil & Tugasan · Tugas Saya (ahli, aktiviti, minit) · Jana Minit (pratonton A4) · Peringatan · Sandaran & Drive · Tema (5) · Lesen · Mesej · Carian Ctrl K.

## Imbasan OMR melalui pelayar telefon
- PC menjalankan pelayan setempat (port 8765) dan memaparkan kod QR. Telefon membuka halaman tersebut, dan butang "Ambil gambar" menggunakan kamera asal telefon, jadi https tidak diperlukan.
- Gambar diproses di PC (JS tulen) dan markah dipaparkan di telefon. Telefon dan PC mesti dalam Wi-Fi atau hotspot yang sama.
- Ujian tekanan: 120 helaian / 4,800 jawapan, 0 ralat, ~0.3 s setiap helaian.

## Ujian
24/24 lulus: OMR sintetik (putaran 0/90/180/270°), API (percubaan 60 hari, kunci penuh, jam dimundur, Basic vs Advance, naik kelas, yuran/resit, minit, peringatan) dan imbasan telefon hujung ke hujung. Aplikasi Electron yang dibungkus juga diuji: ia boleh dimulakan dan mencipta pangkalan data.

## Perlu diisi oleh pembangun sebelum terbit
1. `config.json`: `keySecret` (rahsia jana kunci; **wajib ditukar**), `serviceUrl` (Apps Script), `landingUrl`, `googleClientId` dan `googleClientSecret` (Drive).
2. Terbitkan `docs/apps-script/Code.gs` sebagai Web App (helaian Kunci, Percubaan, Mesej).
3. Jana kunci: `MYKLAS_KEY_SECRET=… node scripts/jana-kunci.js A 1 100`. Kod semakan menentukan pakej: A = Advance, B = Basic, dan pakej dapat dikesan tanpa internet.
4. Sijil tandatangan kod Windows (pilihan, untuk mengelakkan amaran SmartScreen).
5. Nama repo GitHub. Aliran kerja `windows.yml` membina .exe setiap kali tag `v*` ditolak. Simpan config sebagai rahsia `MYKLAS_CONFIG_JSON`.

## Keputusan teknikal yang diambil
- Format kunci kekal DSMK-NNNNNN-XXXX. Pakej dikodkan dalam kod semakan HMAC, bukan dengan awalan DSMK-A atau DSMK-B.
- Tempoh tangguh selepas kunci dibatalkan: 7 hari. Satu kunci untuk satu komputer; untuk memindahkan lesen, kosongkan machineId dalam Sheet.
- Had OMR Basic: 3 peperiksaan sebulan.
