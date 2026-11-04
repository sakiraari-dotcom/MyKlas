# MyKlas — Peraturan Pembangunan Kod

Arahan pembangun (Ts Abd Rahman), 4 Nov 2026. Peraturan ini mengatasi arahan "mockup sahaja": pengekodan versi Windows (.exe) sudah dibenarkan sejak 4 Nov 2026.

## 1. Semak mockup dahulu, kemudian ikut mockup
- **Sebelum membina atau membetulkan apa-apa**, buka mockup yang berkaitan dalam kanvas Design "MyKlas — Mockup Sistem Guru" (https://claude.ai/artifact/9ysAwH6S6rkk3gmiCSVTG6, fail `project/<Skrin>.dc.html`) dan baca arahan projek (`claude/arahan-projek.md`).
- **Ikut mockup:** medan, label, pilihan, susunan, warna dan aliran kerja. Jangan memudahkan atau meninggalkan bahagian yang ada dalam mockup.
- **Jika sesuatu tiada dalam mockup**, bina idea baharu yang sepadan dengan gaya dan prinsip projek, kemudian **nyatakan dengan jelas kepada pembangun** bahagian mana yang idea baharu dan bukan daripada mockup.
- Jika mockup dan keadaan teknikal bercanggah (contohnya Google Sheet dalam mockup tetapi laman PHP dalam kod), ikut maksud mockup dan terangkan perbezaannya.

## 2. Setiap pembetulan
1. Semak mockup (perkara 1).
2. Bina dan **uji**: ujian automatik dan tangkapan skrin.
3. **Naikkan versi** satu langkah dalam `package.json`.
   - Digit terakhir hanya 0–9. Selepas 9, naikkan digit tengah dan mulakan semula dari 0 (contohnya 1.1.9 → 1.2.0).
   - Arahan 4 Nov 2026: selepas 1.0.11, versi seterusnya ialah **1.1.0**.
4. Catat perubahan dalam `CHANGELOG.md`.
5. **Tolak ke GitHub** (`sakiraari-dotcom/MyKlas`, cabang `main`) secara automatik.
6. **JANGAN bina .exe atau terbitkan Release** sehingga pembangun memberi arahan.
7. Jika laman jualan (`web/`) berubah, sediakan zip kemas kini yang mengandungi fail yang berubah sahaja, tanpa `config.php` dan tanpa `data/`.

## 3. Rahsia
- `keySecret` tidak boleh berubah, kerana semua key sedia ada bergantung kepadanya. Aliran kerja GitHub menyemaknya dengan key rujukan `DSMK-000001-K5US`.
- `config.json`, `web/config.php` dan `web/data/` tidak boleh dimasukkan ke GitHub.
