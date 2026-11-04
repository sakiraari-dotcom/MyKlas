# Semakan Aplikasi berbanding Mockup

Disemak pada 4 Nov 2026 (aplikasi v1.0.6). Setiap skrin dalam kod dibandingkan dengan fail `project/*.dc.html` dalam kanvas mockup.

Tanda status:
- ✅ sepadan
- 🟡 sebahagian
- ❌ tiada

Nota keputusan: mockup dihasilkan **sebelum** beberapa keputusan terkemudian dibuat. Perkara yang ditanda (keputusan) **sengaja tidak diikut**.

## A. Skrin teras guru

### 1 · Papan Pemuka (Main)
- A1 🟡 **4 kad statistik** dalam mockup: Jumlah Murid · Mata Pelajaran · Bintang Minggu Ini · Kertas Diimbas (bulan ini). Aplikasi memaparkan: murid · bintang bulan ini · PBD direkod · peperiksaan.
- A2 ❌ Kad **Tugasan PBD Belum Selesai** (butang "Buka PBD").
- A3 🟡 Jalur **Imbasan terkini**: 28/32 kertas, purata, skor tertinggi, butang "Teruskan imbasan" dan "Lihat analisis". Aplikasi hanya ada kad "Peperiksaan terkini".
- A4 🟡 Kad bintang dalam mockup ialah **minggu ini**; aplikasi memaparkan bulan ini.
- A5 ❌ **Bar atas**:
  - salam berserta nama sekolah;
  - kotak carian;
  - **loceng notifikasi** dengan bilangan mesej;
  - avatar, nama dan peranan guru.
- A6 ❌ **Kaki menu tepi**:
  - status telefon ("Telefon tersambung (Wi-Fi)");
  - status Google Drive ("disegerak 5 min lalu");
  - "Sesi 2026 · **Penggal 2**".

### 2 · Murid & Kelas
- A7 ❌ Butang pintas: **Jana Kad Matrik**, **Naik Kelas / Arkib**, **Hantar ke Ibu Bapa**.
- A8 🟡 Pilihan kelas sebagai **tab dengan bilangan murid**. Aplikasi menggunakan senarai lungsur.
- A9 ❌ Baris "Guru Kelas: … · Subjek diajar: …" dan **Isih** (Nama A–Z / Bintang terbanyak / Markah PBD).
- A10 🟡 Lajur dalam mockup: Bil · Nama · **No. MyKid** · **Jantina** · Bintang · **TP Purata** · **Tindakan** (beri bintang, lihat profil). Aplikasi memaparkan: No. Matrik · Penjaga · Telefon · Bintang.
- A11 🟡 Profil murid: mockup memaparkan bintang, TP, **UASA %**, catatan guru dan butang **Cetak Laporan Murid**.

### 3 · Jadual
- A12 ❌ "Minggu 42 · 19–23 Okt · 26 waktu mengajar" dan butang **← Minggu lepas**.
- A13 ✅ Tambah Acara, Cetak Jadual dan Subjek. Tetapan Waktu dan 10 warna ialah idea baharu (v1.0.2–1.0.4).

### 4 · Anugerah Bintang
- A14 🟡 Butang **+ / −** pada setiap murid, "Terkini: kategori · bila", **Jumlah kelas**, **Beri kepada semua (+1)**. Aplikasi menggunakan pilih-murid kemudian beri.
- A15 ❌ Butang **Tetapan Ganjaran**.
- A16 🟡 Kad cetak dalam mockup: **8 kad sehelai A4**, 3 reka (**Hitam Emas / Minimal Hitam / Ceria Kuning**), dan butang "Cetak 8 Kad".
- A17 🟡 Kategori dalam mockup: Akademik, Disiplin, Kerjasama, Kebersihan, Kepimpinan. Kategori dalam aplikasi berbeza, dan boleh diubah oleh guru.

### 5 · PBD & Peperiksaan
- A18 ❌ **Rekod TP ikut Standard Kandungan**: lajur SK 3.1 / 3.2 / 3.3, **TP Akhir** dan **Sumber** (Imbas OMR, Lembaran kerja, Pemerhatian), di bawah tajuk Tema. Aplikasi hanya merekod satu TP bagi setiap murid.
- A19 🟡 Satu skrin "PBD & Peperiksaan" dengan togol paparan; dalam aplikasi ia dua menu berasingan. Butang yang tiada: **Cetak Pelaporan PBD**, **Analisis TOV·OTR·ETR**.
- A20 🟡 Taburan gred dan "soalan paling banyak salah" dengan cadangan ulang kaji dipaparkan terus dalam skrin PBD.

### 6 · Imbas OMR (PC)
- A21 ❌ **Langkah 1–4**: Pilih ujian & skema → Sambung telefon → Imbas → Semak & simpan.
- A22 ❌ Butang **Hantar Markah ke PBD**.
- A23 🟡 Jadual keputusan masa nyata: Masa · Murid · Markah · Gred · **Status** (Ditanda / Semak: 2 jawapan berganda / Baru diterima), purata, dan **"Belum diimbas: nama…"**.
- A24 ❌ Skema S1–S20 dipaparkan di skrin imbas, dengan butang Sunting.
- (keputusan) Pilihan Bluetooth tidak dibina, kerana imbasan dibuat melalui pelayar telefon dalam Wi-Fi yang sama.

### 6b / 8 · Cetak Borang OMR & reka borang
- A25 ✅ (v1.0.9) Pada **borang** itu sendiri, belum ada:
  - baris **Set soalan A–D**;
  - kotak **ARAHAN** dengan contoh Betul/Salah;
  - medan **Tarikh**;
  - kod **MK-OMR-40/60** dan Kod Ujian;
  - logo;
  - kotak **KEGUNAAN GURU · Markah __/40**.
  
  *Menambah baris Set memerlukan perubahan pada enjin pengecaman OMR, diikuti ujian semula.*
- A26 ✅ Tetapan cetak (siap 1.0.10):
  - togol ruang maklumat (Tarikh, Bulatan No. Murid, Bulatan Set);
  - **Bilangan salinan**;
  - **Ringkasan cetakan**;
  - Cara isi "Borang kosong".

### 7 · Telefon (halaman imbas)
- A27 🟡 Kad keputusan di telefon: **gred**, **soalan salah (cth. S14)**, butang **Imbas semula / Hantar & seterusnya**, dan **"28 / 32 diimbas"**. Ujian juga dipilih di telefon.

### 9 · Kad Matrik / Tag Meja / Penanda Buku
- A28 🟡 **Susunan nombor** (abjad / senarai rasmi), **Format No. Matrik** boleh diubah, **Import gambar pukal**, dan kotak "Makluman kepada ibu bapa" dengan pautan **Hantar kepada Ibu Bapa →**.

### 10 · Naik Kelas & Arkib
- A29 ❌ Langkah: **1 Sandaran Data → 2 Pemetaan → 3 Sahkan**.
- A30 ❌ Tindakan bagi setiap kelas: Naik kelas / Tamat & arkib / Tamat sekolah / **Kekal di Tahun 4** / **Pindah sekolah**.
- A31 ❌ **Pengecualian** (murid yang tidak ikut kelas), dengan butang "+ Tambah pengecualian".
- A32 ❌ Pilihan: **Set semula bintang kepada 0**, **Jana Kad Matrik baharu**, **Salin jadual waktu ke sesi baharu**.
- A33 ❌ Arkib Terdahulu dengan butang **Buka**, dan kotak semak **"Saya telah menyemak pemetaan…"**.

### 11 · Tetapan Tema
- A34 🟡 **Pratonton langsung** Papan Pemuka bagi tema dipilih, dengan butang **Guna Tema Ini** / **Kembali ke Asal**, dan penerangan bagi setiap tema.
- A35 ❌ **Automatik: tukar ke Malam Gelap selepas 7:00 ptg**. Saiz teks dalam mockup: Biasa / Besar.

### 12 · Hantar Laporan kepada Ibu Bapa
- A36 🟡 3 cara hantar: WhatsApp / **Salin & Tampal** / Cetak Slip.
- A37 🟡 Jadual Murid · Bintang · PBD · **Status (Dihantar/Belum)** dengan panel pratonton "Kepada: penjaga · no. telefon".
- A38 🟡 Templat dengan kod {nama} {kelas} {tarikh} {bintang} {pbd} {guru}, dan **8 slip sehelai** dengan **Cetak Slip Terpilih**.

### 14 · Jana OPR
- A39 🟡 Medan dalam mockup:
  - **Masa** dan **Sasaran**;
  - **Ringkasan aktiviti**;
  - Refleksi dipecah kepada **Kekuatan / Kelemahan / Cadangan**;
  - **Disahkan oleh (Guru Besar)**.
- A40 ❌ **Isi automatik daripada data MyKlas**: peserta, purata PBD, bintang diberi.
- A41 🟡 Label templat: Premium / Rasmi sekolah / Jimat dakwat. Senarai OPR terdahulu memaparkan status **Di Drive / Tempatan**.

### 15 · Sync Google Drive
- A42 ✅ (1.1.0) Tetingkap **kebenaran** sebelum log masuk ("Benarkan MyKlas menggunakan Google Drive?").
- A43 ✅ (1.1.0) Tetapan sync: **automatik**, **sulitkan dengan kata laluan**, **Wi-Fi sahaja**, dan pilihan **Kandungan** (pangkalan data / OPR / PBD Excel / kad PDF).
- A44 ✅ (1.1.0) **Pulihkan dari Drive**, **Sejarah Sync**, saiz di Drive, dan butang **Buka di Drive**.

### 16 · Analisis Sasaran
- A45 ❌ Carta **Trend Purata Kelas** (sasaran berbanding pencapaian).
- A46 ❌ Jadual **Headcount Gred** A–E (TOV / AR Okt / ETR / % Lulus).
- A47 🟡 Tapisan Semua / **Perlu perhatian** / **Capai sasaran**, lajur **Jurang ke ETR**, dan tindakan intervensi (**Kelas tambahan**, **Makluman ibu bapa**).
- A48 🟡 Panel "Data diisi automatik" yang menerangkan sumber TOV/AR, dan **Cetak Laporan Headcount**.

### 17 · Carian Pantas
- A49 🟡 **Carian terkini**, lencana TP, dan kiraan "Cari 156 murid".

### 18 · Paparan Basic
- A50 🟡 Kad **Imbas OMR bulan ini x/3** di Papan Pemuka (kini hanya di skrin Peperiksaan), dan kad Advance berkunci dengan **pratonton kabur** "Lihat ciri ini".
- A51 🟡 Tetingkap naik taraf menyenaraikan **semua 12 ciri** Advance. Harga di dalam aplikasi masih tetap (RM20 / RM49.90); sepatutnya diambil daripada tetapan admin.

### 19 · Peringatan
- A52 ❌ **Kecualikan cuti sekolah & minggu peperiksaan**.
- A53 🟡 Notifikasi waktu mengajar dengan butang **Buka kelas / Ingatkan 2 min lagi**.

### 20 · Profil & Tugasan
- A54 🟡 Medan **Berkhidmat sejak**; **Gred jawatan** dan **Gelaran** sebagai pilihan (DG41–DG54; Cikgu / Ts. / Dr. / Ustaz / Ustazah); dan **Mata pelajaran diajar** (diambil dari Jadual).
- A55 🟡 Jadual tugasan dengan lajur **Menu yang dibuka**, **Pratonton halaman tugas**, dan nota "Tiada kerja dua kali".
- A56 ❌ Modul ikut jenis tugasan:
  - Unit Beruniform: **Lencana & Kemajuan**, **Takwim & Perkhemahan**;
  - Sukan: **Jadual Latihan**, **Pertandingan**;
  - Hak ikut jawatan.

### 21 · Jana Minit
- A57 ❌ Butang **Salin daripada minit lalu**, **Word**, **Simpan ke Drive**.
- A58 🟡 Kehadiran 3 status: Hadir / Tidak hadir (bersebab) / **Turut hadir**.
- A59 🟡 Format A4 **jadual Bil. · Perkara · Tindakan**, ditutup dengan "Mesyuarat ditangguhkan pada jam …". Medan dicadang/disokong dipilih daripada senarai ahli.
- A60 ❌ Panel **Arkib Minit** di dalam skrin editor.

### 22 · Kelas Saya
- A61 🟡 Pilihan cetakan resit: **A5 2 salinan / A4 3 sehelai / Gambar WhatsApp**; butang **Hantar gambar resit (WhatsApp)**; dan **alamat sekolah** pada resit.

### Lesen / Percubaan / Amaran
- A62 ❌ **Tetingkap peringatan percubaan** pada hari ke-14, 7, 3 dan 1, dengan harga, butang "Ingatkan kemudian" dan "Beli lesen di laman web →". Kini hanya ada notifikasi Windows dan jalur amaran.
- A63 🟡 Pengaktifan: medan **Nama Guru / Nama Sekolah**, dan paparan berjaya (Didaftarkan kepada / Pakej / Sah hingga).
- A64 🟡 Amaran key tidak sah: jalur merah serta tetingkap dengan **sebab** (digunakan di komputer lain / dibatalkan / tidak wujud).
  - (keputusan) Selepas 7 hari, aplikasi **dikunci penuh**, bukan mod baca sahaja.

## B. Laman jualan & panel admin
- B1 ❌ **Pelayan lesen dalam talian**, menurut mockup Key & Lesen:
  - pengaktifan direkod dengan **ID Komputer** dan **Semakan Terakhir**;
  - status **"2 komputer"**;
  - tindakan **Batalkan / Pulihkan / Set semula komputer**.
  
  Pada masa ini `serviceUrl` kosong, jadi satu key boleh diaktifkan di banyak komputer.
- B2 🟡 Penjana Key: Maklumat Pembeli (nama, sekolah, emel, telefon, pakej, **No. Rujukan Bayaran**), "Hantar key ke emel", **Salin mesej WhatsApp**, carian rekod, dan kad statistik (jumlah / bulan ini / siri seterusnya / dibatalkan).
- B3 🟡 Harga Lesen: **Kembali ke lalai** bagi setiap medan, **pratonton langsung** kad harga, **Tamat promosi** (tarikh), dan **Sejarah Perubahan Harga**.
- B4 (keputusan) Pembayaran **gerbang FPX/kad** dengan key dihantar automatik. Gerbang belum dipilih; kini menggunakan pindahan bank dan pengesahan oleh admin.
- B5 (keputusan) Kad **APK Android** dalam mockup dibuang, kerana keputusan tidak membina apl telefon.
- B6 Naik taraf: dalam mockup "key sama"; dalam pelaksanaan siri sama tetapi kod hujung berbeza, kerana pakej dikodkan dalam key.
