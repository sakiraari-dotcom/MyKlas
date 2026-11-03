# MyKlas — Sistem Pengurusan Guru (Windows)

© 2026 MyKlas · Ts Abd Rahman. Hak cipta terpelihara.

Aplikasi desktop Windows (.exe) untuk guru sekolah Malaysia. Semua data disimpan dalam komputer guru (SQLite). Imbasan OMR dibuat dengan **telefon melalui pelayar** — tiada apl Android diperlukan.

## Ciri
| Modul | Basic | Advance |
|---|---|---|
| Murid & kelas, import Excel/CSV, carian pantas (Ctrl K) | ✓ | ✓ |
| Jadual peribadi, acara & peringatan pop-up | ✓ | ✓ |
| Anugerah Bintang, PBD (TP1–TP6) | ✓ | ✓ |
| Peperiksaan & OMR (imbas dengan telefon) | 3 peperiksaan/bulan | tanpa had + analisis item |
| Kad matrik | ✓ | + gambar, tag meja, penanda buku |
| Laporan ibu bapa (WhatsApp / slip) | ✓ | ✓ |
| Naik kelas & arkib sesi | ✓ | ✓ |
| Analisis Sasaran TOV/OTR/ETR + headcount | | ✓ |
| Jana OPR | | ✓ |
| Kelas Saya (guru kelas): pemulihan, kutipan yuran, resit rasmi | | ✓ |
| Tugas Saya (persatuan/kelab/uniform/sukan) & Jana Minit | | ✓ |
| Sandaran Google Drive, tema tambahan | | ✓ |

Percubaan **60 hari** dari tarikh pasang dengan semua ciri dibuka. Selepas tamat, aplikasi dikunci penuh sehingga kunci produk dimasukkan. Harga lalai ialah Basic RM29.90, Advance RM49.90 dan naik taraf RM20. Admin boleh menukar harga ini di laman jualan.

## Struktur
```
src/core/        logik (tanpa Electron): db, lesen, api, OMR, pelayan imbasan
src/main/        proses utama Electron: tetingkap, dulang, notifikasi, Drive, import/eksport
src/renderer/    antara muka React (Vite)
scripts/         devserver (mod pelayar), jana-kunci, ikon, ujian tekanan OMR
test/            ujian node:test (OMR sintetik, API, imbasan hujung-ke-hujung)
docs/            Apps Script lesen, Google Drive
```

## Pembangunan
```bash
npm install                 # Node 22+ (better-sqlite3 13 guna prebuild Node-API)
npm run dev                 # Vite + Electron
# atau tanpa Electron (pelayar):
MYKLAS_SEED=1 npm run dev:web   # http://localhost:5180
npm test                    # perlukan Playwright + Chromium untuk ujian OMR
```

## Bina .exe
```bash
cp config.example.json config.json   # isi keySecret, serviceUrl, googleClientId
npm run dist                          # → release/MyKlas-Setup-1.0.0.exe
```
Atau tolak tag `v1.0.0` ke GitHub. Aliran kerja `.github/workflows/windows.yml` akan membina pemasang dan melampirkannya ke Releases. Simpan kandungan `config.json` sebagai rahsia repo bernama `MYKLAS_CONFIG_JSON`.

## Kunci produk
Format kunci ialah `DSMK-NNNNNN-XXXX`. Kod semakan ialah HMAC-SHA256(`keySecret`, `siri|pakej`), dengan pakej `A` untuk Advance dan `B` untuk Basic. Oleh itu pakej dapat dikesan tanpa internet.
```bash
MYKLAS_KEY_SECRET=rahsia-anda node scripts/jana-kunci.js A 1 100 > kunci-advance.csv
```
**Tukar `keySecret` sebelum terbit, dan jangan sekali-kali kongsi nilainya.** Lihat `docs/LESEN.md`.

## Imbasan OMR melalui telefon
1. Cetak borang di **Peperiksaan › Cetak Borang OMR**. Nama murid sudah tercetak, dan borang 20 soalan muat 2 keping pada setiap A4.
2. Buka **Imbas**, kemudian imbas kod QR dengan kamera telefon. Telefon dan PC mesti berada dalam Wi-Fi yang sama, atau gunakan hotspot.
3. Tekan **Ambil gambar** di telefon. Pemprosesan berlaku di PC dan keputusan dipaparkan di telefon serta-merta.
