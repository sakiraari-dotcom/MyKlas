# Sync Google Drive (Advance)

Sandaran data guru disimpan dalam **Google Drive guru sendiri**, bukan pada pelayan pembangun.

## Persediaan oleh pembangun (sekali sahaja, percuma)

1. Buka https://console.cloud.google.com dan log masuk dengan akaun Google pembangun.
2. **Cipta projek** baharu bernama `MyKlas`.
3. Pergi ke **APIs & Services › Library**, cari **Google Drive API**, kemudian tekan **Enable**.
4. Pergi ke **APIs & Services › OAuth consent screen** (atau *Google Auth Platform › Branding*):
   - User type: **External**.
   - App name: `MyKlas`. User support email dan Developer contact: emel pembangun.
   - Scopes / Data access: tambah `.../auth/drive.file` dan `email` sahaja. Kedua-duanya skop *bukan sensitif*, jadi Google tidak memerlukan semakan aplikasi.
   - **Jangan muat naik logo.** Logo memerlukan pengesahan jenama oleh Google.
5. Pergi ke **Audience**, kemudian tekan **Publish app** supaya statusnya **In production**.
   - *Penting:* dalam mod **Testing**, sambungan guru tamat selepas 7 hari, dan hanya akaun "test users" boleh log masuk.
6. Pergi ke **Credentials › Create credentials › OAuth client ID**:
   - Application type: **Desktop app**. Name: `MyKlas Windows`.
   - Salin **Client ID** (berakhir dengan `.apps.googleusercontent.com`) dan **Client secret**.
7. Di GitHub, buka **Settings › Secrets and variables › Actions › MYKLAS_CONFIG_JSON** dan kemas kini. Tambah dua medan, dan kekalkan `keySecret` yang sedia ada:
   ```json
   {
     "keySecret": "(JANGAN UBAH)",
     "landingUrl": "https://myklass.bijakbizzi.com",
     "googleClientId": "xxxxxxxx.apps.googleusercontent.com",
     "googleClientSecret": "GOCSPX-xxxxxxxx"
   }
   ```
8. Bina `.exe` baharu. Langkah `semak-config` dalam workflow akan mengesahkan bahawa Client ID dan Client secret ada.

Untuk aplikasi Desktop, Client secret bukan rahsia sebenar, dan Google sendiri menganggapnya begitu. Keselamatan dijamin oleh PKCE dan oleh fakta bahawa log masuk hanya boleh dibuat oleh guru di pelayarnya sendiri.

## Cara ia berfungsi

- **Sambung Akaun Google** memaparkan tetingkap kebenaran. Pelayar kemudian dibuka untuk log masuk (PKCE, pelayan loopback `127.0.0.1`).
- Skop `drive.file`: MyKlas hanya boleh melihat dan mengubah fail yang dibuatnya sendiri, iaitu folder **MyKlas**:
  - `Sandaran`: pangkalan data penuh (`.mkb`, atau `.mkbx` jika disulitkan). 14 terkini disimpan; yang lebih lama dipadam secara automatik.
  - `OPR`: salinan PDF OPR yang disimpan.
  - `Laporan PBD` dan `Peperiksaan`: salinan eksport Excel.
  - `Kad & Slip`: kad bintang, kad matrik, slip ibu bapa. Dimatikan secara lalai.
  - `Surat Rasmi/<nama tugas>`: surat JPN / PPD / KPM yang disimpan dalam Tugas Saya (PDF). Dihidupkan secara lalai.
- **Sync automatik**: sekali sehari bila ada internet (semakan setiap 6 jam dan bila komputer bangun). Fail yang gagal kerana tiada internet dicuba semula.
- **Wi-Fi sahaja**: sync automatik ditangguh bila Windows melaporkan sambungan bermeter (data mudah alih / hotspot). Butang Sync Sekarang tetap berfungsi.
- **Sulitkan sandaran**: AES-256-GCM dengan kunci daripada kata laluan guru (scrypt). Tanpa kata laluan, sandaran dalam Drive tidak boleh dibuka.
- **Pulihkan dari Drive**: pilih sandaran, masukkan kata laluan jika disulitkan. Data semasa disandarkan dahulu, kemudian MyKlas dimulakan semula.

## Ujian

`node --test test/drive.test.js` menguji keseluruhan aliran dengan pelayan Google tiruan (`test/helpers/fake-google.js`) tanpa internet.

Untuk UI: `MYKLAS_GOOGLE_MOCK=1 MYKLAS_SEED=1 PORT=5180 node scripts/devserver.js`.
