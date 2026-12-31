# Catatan Versi MyKlas

© 2026 MyKlas · Ts Abd Rahman

## 1.3.1 · Laman jualan: kemas kini ciri v1.2.8–v1.3.0

- Kad ciri baharu bertanda BAHARU: Murid pemulihan, Urus kelas & murid, Pratonton cetak.
- Analisis Sasaran kini menyebut mod TP untuk Tahap 1; kad Kelas Saya dikemas kini (yuran, resit, penerima bantuan, PAJSK).
- Senarai pakej Basic/Advance dan jadual "Bandingkan pakej" dikemas kini (pemulihan kini untuk semua guru, urus kelas, pratonton cetak, surat JPN/PPD).
- Soalan lazim baharu: tanda pemulihan bagi bukan guru kelas, cara mendapatkan versi terbaharu.
- Fail berubah: web/index.php, web/assets/style.css. Tiada perubahan pada aplikasi Windows.

## 1.3.0 · Urus Kelas & Murid: namakan semula/padam kelas, keluarkan & pulihkan murid (ikut mockup 2b)

- Murid & Kelas: butang baharu **Urus kelas** — namakan semula kelas (kod kelas, tahun & No. Matrik dikemas kini; nombor murid dan rekod kekal) atau padam kelas.
- Padam kelas: dua pilihan — (1) pindah semua murid ke kelas lain kemudian padam, atau (2) padam beserta murid dengan menaip nama kelas untuk sahkan. Ringkasan rekod terlibat (murid, bintang, TP PBD, keputusan peperiksaan) dipaparkan.
- Sandaran automatik dibuat sebelum kelas yang ada murid dipadam.
- Murid yang ada resit yuran tidak dipadam (dikeluarkan sahaja) supaya rekod kewangan disimpan; kelas yang masih dirujuk diarkibkan.
- Butang **⋯** pada setiap murid: Kemas kini maklumat, Pindah ke kelas lain…, Keluarkan daripada kelas — dengan **Buat asal** pada notifikasi.
- Butang **Murid dikeluarkan** (dengan bilangan): senarai murid dikeluarkan beserta tarikh & rekod; **Pulihkan** atau **Padam kekal** (nama tersalah masuk).
- Idea baharu (tiada dalam mockup): tugas Guru Kelas dan senarai kelas Guru Pemulihan ikut ke kelas destinasi apabila kelas dipadam dengan pilihan pindah; nama kelas pendua ditolak semasa menamakan semula.
- Pangkalan data: migrasi 11 (students.removed_at).

## 1.2.9 · Pemulihan: semua guru boleh tanda + tugas Guru Pemulihan (ikut mockup 2c)

- Semua guru kini boleh menanda murid pemulihan (dahulu hanya Guru Kelas). Tanda ialah satu rekod yang sama bagi setiap murid.
- Murid & Kelas: cip tapis Semua / Pemulihan / BM / Matematik (dengan bilangan), lajur Pemulihan, dan bar tindakan pukal "Tanda pemulihan: BM / Matematik / Kedua-dua / Buang tanda".
- Profil murid: kad Pemulihan (suis, pilihan bidang, catatan disimpan automatik).
- Profil & Tugasan: tugas baharu "Guru Pemulihan" dengan pilihan bidang (BM / Matematik / Kedua-dua) dan kelas yang dijaga.
- Menu baharu "Pemulihan · <bidang>" › Murid Pemulihan: kad statistik, tapis kelas, senarai murid, Eksport Excel dan Cetak.
- Idea baharu (tiada dalam mockup): lajur TP BM / Matematik terkini daripada PBD dan kad "Masih TP1".
- Pangkalan data: migrasi 10 (roles.class_ids).

## 1.2.8 · Pratonton Cetak MyKlas (ikut mockup 24)
- **Semua butang Cetak kini membuka tetingkap Pratonton Cetak MyKlas,** menggantikan dialog Windows 11 yang menulis *"This app doesn't support print preview"*. Ini termasuk resit, OPR, kad, PBD, minit, headcount dan lain-lain.
- **Pratonton halaman sebenar:**
  - setiap halaman dilukis daripada PDF yang dijana, dengan zum − / +;
  - halaman yang tidak dipilih dipaparkan pudar, bertanda "tidak dicetak";
  - mod hitam-putih juga kelihatan dalam pratonton.
- **Pencetak:**
  - pencetak lalai dipilih dahulu;
  - **OneNote, Microsoft Print to PDF, XPS dan Fax** dikumpulkan sebagai **"Bukan pencetak"**, dengan amaran.
- **Tetapan cetak:**
  - **Salinan** 1–99;
  - **Orientasi** Potret / Landskap, dengan nota "disyorkan untuk dokumen ini";
  - **Halaman**: semua, atau julat seperti `1-2, 4` (disemak);
  - **Hitam-putih**.
- **Cetak terus** ke pencetak dipilih tanpa dialog kedua, dengan mesej "Dihantar ke … — n helai".
- **Butang lain:** **Simpan PDF**, **Batal** (atau Esc), dan pautan "Guna dialog cetak Windows" sebagai sandaran.
- **Pilihan diingat:** pencetak, hitam-putih dan orientasi diingat bagi setiap jenis dokumen.
- **Teknikal:**
  - pdf.js digunakan dalam benang utama (tanpa Worker), selamat untuk aplikasi yang dimuat dari fail;
  - `print.prepare` (printToPDF + senarai pencetak) dan `print.send` (cetak senyap dengan deviceName, copies, pageRanges, color, landscape).

## 1.2.7 · Analisis Sasaran: mod TP 1–6 untuk Tahap 1 (ikut mockup 16b)
- **Ukuran sasaran dipilih automatik ikut kelas:**
  - kelas Tahun 1–3 menggunakan **TP 1–6**, dan Tahun 4–6 kekal **peratus & gred A–E**;
  - boleh ditukar secara manual bagi subjek tertentu, dengan pautan "kembali ke automatik".
- **TOV dalam TP diisi daripada sumber berikut:**
  - **TP Akhir Tahun sesi lepas** (PBD murid yang sama di kelas lama, selepas naik kelas);
  - TP Semasa (PBD);
  - peperiksaan berjenis TP;
  - atau dipilih terus dalam jadual.
- **AR1 dan AR2 diambil automatik** daripada TP Pertengahan Tahun dan TP Akhir Tahun dalam PBD.
- **Kenaikan dalam TP:**
  - pilihan **+1 TP** atau **+2 TP**, dengan pilihan **ETR sekurang-kurangnya TP3** (tahap minimum menguasai);
  - ETR tidak melebihi TP6;
  - OTR1 dan OTR2 dibundarkan ke atas, jadi sentiasa nombor bulat dan tidak pernah turun.
- **OTR/ETR boleh diubah sendiri** (ditanda ✎), dengan butang kembali ke kiraan automatik, satu per satu atau semua sekali.
- **Status ikut TP:**
  - AR1 dibanding OTR1, AR2 dibanding ETR;
  - Melepasi / Capai / Hampir / Perlu intervensi;
  - murid yang masih TP1–2 ditanda perlu intervensi.
- **Ringkasan dan headcount:**
  - **% menguasai (TP3+)** untuk TOV, ETR dan terkini, menggantikan "% lulus";
  - **headcount TP1–TP6** untuk TOV, ETR, AR1 dan AR2, menggantikan gred A–E;
  - senarai murid perlu intervensi.
- **Eksport Excel** dua helaian (Sasaran TP & Headcount TP), dan cetak headcount TP.
- **Pangkalan data:** migrasi 9. Nilai TP disimpan berasingan daripada peratus, jadi menukar ukuran tidak merosakkan data. Tetapan disimpan ikut kelas & subjek.
- **Ujian automatik baharu** untuk pengiraan TP, status, sumber TOV (PBD sesi lepas & peperiksaan TP) dan tetapan.

## 1.2.6 · Laman jualan: carousel testimoni bergambar, dikawal dari admin (ikut mockup)
- **Bahagian "Testimoni" di laman utama** (sebelum Harga):
  - carousel kad bergambar dengan petikan, nama, jawatan & sekolah, bintang dan lencana pakej;
  - purata bintang;
  - slaid bertukar automatik dan berhenti bila tetikus di atasnya;
  - anak panah, gambar kecil untuk melompat, leret di telefon dan kekunci ← →;
  - menghormati tetapan "kurangkan animasi";
  - susun atur menegak di telefon.
- **Tab baharu Admin › Testimoni:**
  - tambah, ubah dan padam testimoni;
  - muat naik gambar (JPG / PNG / WebP), dipotong segi empat 600×600 dan mengikut orientasi kamera telefon;
  - susun ↑ ↓, butang Dipapar / Disembunyi, Simpan sebagai draf;
  - tetapan bahagian: papar atau sembunyi, tajuk, dan kelajuan slaid (5 / 7 / 10 saat / manual);
  - pratonton langsung laman utama dalam admin.
- **Izin guru wajib** sebelum testimoni boleh dipapar. Ia disemak di pelayar dan di server, dan isian borang dikekalkan jika ditolak.
- **Lencana "✓ Pembeli sah"** dipaparkan bila no. pesanan sepadan dengan pesanan yang sudah dibayar.
- **Storan:**
  - `data/testimoni.json`;
  - gambar dalam `assets/testimoni/` (fail skrip disekat oleh .htaccess, senarai folder dimatikan).

## 1.2.5 · Semakan emel automatik Stripe (pembetulan)
- **Pautan dalam emel yang dihantar dari webhook** kini betul: `https://domain/pesanan.php?…`, bukan `/api/pesanan.php`. Pautan "Urus di /admin" dan "Muat turun" juga dibetulkan.
- **Jika penjanaan key gagal selepas bayaran**, pesanan dibuka semula dengan catatan, dan webhook dicuba semula oleh Stripe. Sebelum ini pesanan boleh tersekat sebagai "selesai" tanpa key.
- **Diuji dengan emel sebenar yang ditangkap:**
  - laluan webhook sahaja dan laluan kembali ke laman sahaja: emel key dihantar **sekali** kepada pembeli, dan admin menerima emel "Dibayar (Stripe)";
  - webhook berulang dan muat semula halaman tidak menghantar emel atau key kedua;
  - key yang dijana diterima oleh aplikasi.

## 1.2.4 · Admin: sambung Stripe terus dari laman admin (Simpan & Uji)
- **Kad "Stripe · bayaran kad / FPX"** baharu di Admin › Harga Lesen. Guru hanya tampal **Secret key** dan tekan **Simpan & Uji**; tidak perlu lagi mengubah config.php di cPanel.
  - Kunci **disemak terus dengan Stripe** sebelum disimpan, jadi kunci salah atau Publishable key (pk_) ditolak dengan mesej jelas.
  - **Webhook dicipta secara automatik** ke `api/stripe.php` dan signing secret disimpan sendiri. Signing secret boleh juga diisi secara manual.
  - Disimpan dalam server: `data/stripe.json` (kebenaran 0600, folder data/ disekat daripada pelayar).
  - Kunci tidak dipaparkan semula; hanya versi tersembunyi `sk_live_…a1B2` ditunjukkan.
  - Status yang dipaparkan: mod (UJIAN / SEBENAR), nama akaun, negara & mata wang, webhook, dan masa diuji. Amaran jika akaun belum dibenarkan menerima bayaran atau bukan MYR.
  - Butang **Putuskan Stripe** memadam kunci dan webhook MyKlas, lalu kembali kepada bayaran manual.
- Nilai `stripe_secret` / `stripe_webhook_secret` dalam config.php masih diterima sebagai sandaran.

## 1.2.3 · Laman jualan: pembelian melalui Stripe (kad / FPX, key automatik)
- **Pembelian menggunakan Stripe Checkout:**
  - selepas mengisi borang, pembeli terus dibawa ke halaman bayaran selamat Stripe (kad debit / kredit, FPX dan kaedah lain yang dihidupkan dalam dashboard Stripe, dalam MYR);
  - selepas bayaran berjaya, **key lesen dijana dan diemel serta-merta** dan dipaparkan di halaman pesanan, tanpa pengesahan manual admin.
- **Webhook baharu** `api/stripe.php`:
  - tandatangan Stripe disahkan;
  - idempoten, jadi webhook berulang tidak menjana key kedua;
  - jumlah dan mata wang disemak sebelum key dijana.
- **Halaman pesanan:**
  - butang "Bayar sekarang" (`bayar.php`) yang menggunakan semula sesi Stripe yang masih terbuka, atau mencipta sesi baharu jika tamat;
  - mesej bayaran dibatalkan, bayaran sedang diproses (FPX tertangguh) dan bayaran diterima;
  - bayaran juga disahkan terus dengan Stripe bila pembeli kembali, jadi key keluar walaupun webhook lambat.
- **Laman utama:** langkah pembelian dan butang "Teruskan ke bayaran" dikemas kini.
- **Admin:**
  - status Stripe (Aktif / Mod ujian / Belum dikonfigurasi) dan URL webhook di tab Harga Lesen;
  - kaedah bayaran dan pautan ke bayaran dalam dashboard Stripe pada setiap pesanan.
- **config.php:** tetapan baharu `stripe_secret` dan `stripe_webhook_secret`. Jika kosong, laman kekal dengan bayaran manual (pindahan bank + bukti).
- **Dokumen:** dasar privasi dan terma dikemas kini (Stripe memproses bayaran; data kad tidak melalui MyKlas). PANDUAN-CPANEL.md ada langkah persediaan Stripe.

## 1.2.2 · Tugas Saya: Surat JPN / PPD (ikut mockup 23)
- **Tab baharu "Surat JPN / PPD"** dalam setiap halaman Tugas Saya, di sebelah tab "Ahli, Aktiviti & Minit". Surat rasmi daripada JPN, PPD, KPM atau sekolah disimpan bagi tugas itu.
- **Snap dari telefon:**
  - guru imbas kod QR (Wi-Fi atau hotspot yang sama, seperti Imbas OMR), dan halaman **MyKlas Snap Surat** dibuka dalam pelayar telefon;
  - guru snap setiap halaman, dan setiap halaman terus muncul di komputer;
  - halaman boleh dipusing 90°, dialih ke depan atau dibuang;
  - pilihan **Jelaskan tulisan (hitam-putih)** memutihkan latar kertas;
  - semua halaman **digabung menjadi satu PDF** (A4).
  - Boleh juga pilih gambar dari komputer, termasuk HEIC iPhone.
- **Muat naik PDF:** seret atau pilih fail PDF, maksimum 25 MB.
- **Butiran surat:**
  - Daripada (JPN / PPD / KPM / Sekolah / Lain-lain);
  - Perkara, No. rujukan, Tarikh surat;
  - **Tindakan sebelum**, dengan **peringatan 3 hari sebelum** di Papan Pemuka dan notifikasi Windows;
  - **kaitan dengan aktiviti** tugas.
- **Senarai surat:**
  - tapisan JPN / PPD / KPM / Sekolah dan carian;
  - kad Jumlah surat, Perlu tindakan (14 hari) dan Salinan Google Drive;
  - pratonton PDF;
  - butang Buka (aplikasi PDF Windows), Simpan salinan, Ubah butiran dan Padam.
- **Sandaran Google Drive:**
  - setiap surat disalin automatik ke **MyKlas › Surat Rasmi › nama tugas**;
  - jika tiada internet, salinan ditangguh dan surat ditanda "disalin" selepas berjaya dimuat naik;
  - di komputer baharu, butang **Muat turun daripada Google Drive** memulihkan fail surat;
  - tetapan kandungan baharu "Surat rasmi" di skrin Sync Google Drive (hidup secara lalai).
- Pangkalan data: migrasi 8 (`letters`). Fail surat disimpan dalam folder data MyKlas (`surat/`).
- Pembetulan kecil: pautan "← Profil & Tugasan" di halaman tugas.
- Ujian automatik baharu untuk surat (snap → PDF, peringatan, padam) dan salinan Google Drive (folder bersarang, tangguh, muat turun semula).

## 1.2.1 · Kelas Saya: PAJSK untuk guru kelas (ikut mockup 22d)
- **Tab & menu baharu "PAJSK"** di bawah KELAS SAYA (hanya guru kelas). Markah kokurikulum diisi untuk setiap murid kelas, mengikut Garis Panduan PAJSK Sekolah Rendah.
- **Ringkasan kelas:**
  - bilangan murid yang lengkap (3 aktiviti diisi);
  - purata markah kelas berserta gred;
  - taburan gred A–E.
- **Jadual markah:**
  - Kelab / Persatuan, Badan Beruniform dan Sukan / Permainan, setiap satu /110, dengan nama aktiviti;
  - Ekstra Kurikulum, Skor /110, Markah /100 dan Gred;
  - pilihan gred SEGAK (A–E, TL).
  - Markah yang **dikira** (dua tertinggi) bersempadan emas; markah yang tidak dikira dipaparkan pudar.
- **Borang isi aktiviti** dengan enam elemen yang dikira automatik, dan jumlah /110 dikemas kini secara langsung:
  - Jawatan (10);
  - Peringkat Penglibatan beserta jenis I/II/III (20);
  - Khidmat Sumbangan (10);
  - Komitmen, pilih maksimum 4 (10);
  - Kehadiran, 12 sesi = penuh (40);
  - Pencapaian peringkat beserta kedudukan (20).
  - Butang Padam untuk mengosongkan markah aktiviti.
- **Ekstra Kurikulum:** lima elemen (Perkhidmatan, Anugerah Khas, Khidmat Masyarakat, NILAM, Tugas-tugas Khas). Hanya markah tertinggi dikira, maksimum 10.
- **Formula:**
  - Skor = purata dua aktiviti tertinggi + ekstra;
  - Markah = skor ÷ 110 × 100.
- **Eksport Excel** untuk dipindahkan ke sistem PAJSK, serta **Cetak**.
- Pangkalan data: migrasi 7 (`pajsk_acts`, `pajsk_student`) mengikut sesi tahun kelas.
- Ujian automatik baharu untuk pemarkahan PAJSK dan skor kelas.

## 1.2.0 · Resit yuran padat — A4 potret, berbilang resit sehelai (ikut mockup 22c)
- **Format resit baharu** menggantikan A5 landskap (satu resit sehelai yang banyak ruang kosong):
  - **A4 potret**, dengan resit disusun rapat dari atas ke bawah;
  - **ketinggian setiap resit mengikut kandungan**: teks "Ringgit Malaysia…", nota kaki dan **tandatangan guru** terus di bawah jadual, dengan ruang tandatangan kira-kira dua baris;
  - **garis gunting ✂** di hujung setiap resit;
  - **resit tidak pernah terpotong**: resit yang tidak muat dipindah ke helaian seterusnya. Ketinggian sebenar diukur supaya pratonton sama dengan cetakan.
- Kira-kira **4 resit (1–3 butiran) sehelai A4**. Contoh: 6 bayaran × 2 salinan = 3 helai A4 (dahulu 12 helai A5).
- **Tetapan cetakan**:
  - **Salinan**: *Murid sahaja* atau *Murid + Guru* (lalai);
  - **Mula cetak pada**: *Atas helai / 1/3 helai / Separuh helai*, untuk guna semula kertas yang separuh terpakai.
- **Pilih berbilang resit** untuk dicetak sekali gus, dengan kotak tanda dan *Pilih semua*.
- Pratonton menunjukkan setiap helaian dan bilangan resitnya. Butang **Cetak N helai** dan **Simpan PDF** (A4; salinan ke Drive *Kad & Slip* jika dihidupkan).
- Butang **Batalkan resit** kini berada di panel tetapan, untuk resit yang sedang dipilih.
- Mockup baharu "22c · Resit Yuran Padat" ditambah ke kanvas (idea baharu, dipersetujui pengguna).

## 1.1.9 · PBD: tarikh & sejarah TP (ikut mockup 5d)
- **Skrin PBD** mempunyai lajur baharu **Tarikh diberi**, contohnya "Diberi 2 Okt 2026" (hijau jika hari ini), atau "Belum diberi".
  - Tarikh direkod **secara automatik** setiap kali TP diberi atau ditukar, dan tidak boleh diubah.
  - Pautan **Lihat sejarah (n)** membuka garis masa TP murid itu bagi subjek dan penggal tersebut. Setiap perubahan ditanda TERKINI / NAIK / TURUN / AWAL / DIKOSONGKAN.
- **Profil murid** mempunyai kad baharu **Perkembangan TP Semasa** bagi setiap subjek: TP lama → baharu dengan tarikh, TP terkini, serta TP Pertengahan dan Akhir Tahun.
- **Eksport untuk sistem KPM** mempunyai lajur **Tarikh TP diberi** di hujung. Lajur Bil, Nama dan TP kekal di kedudukan asal.
- Memberi TP yang sama sekali lagi tidak menambah rekod sejarah.
- Migrasi pangkalan data 6: jadual `pbd_history`. Bagi TP sedia ada, sejarah bermula dengan tarikh kemas kini terakhirnya.

## 1.1.8 · Kelas Saya: Penerima Bantuan (ikut mockup 22b)
- Menu dan tab baharu **Penerima Bantuan** di bawah **KELAS SAYA**, khusus untuk guru kelas (Advance).
- **Kali pertama**: pilih jenis lazim (RMT, BAP, KWAPM, SPBT (Buku Teks), Biasiswa) atau tambah sendiri, dengan jumlah RM (pilihan).
- **Kad ringkasan** bagi setiap bantuan: bilangan penerima, jumlah RM dan bilangan yang sudah terima.
- **Jadual penerima**: kotak tanda bagi setiap murid × bantuan, dengan perubahan serta-merta.
  - **Tanda semua / Kosongkan** setiap lajur.
  - Label PEMULIHAN dipaparkan bersama nama.
- **Klik kad** untuk menapis penerima satu bantuan dan menanda **Sudah terima**.
- **Cetak senarai** atau **Simpan PDF** (A4) mengandungi:
  - nama sekolah;
  - Bil., nama murid, penjaga, telefon, jumlah RM dan ruang **tandatangan**, serta jumlah keseluruhan;
  - ruang "Disediakan oleh Guru Kelas" dan "Disahkan oleh Penyelaras / Guru Besar".
- **Eksport Excel**: satu helaian ringkasan, dan satu helaian bagi setiap jenis bantuan.
- Migrasi pangkalan data 5: jadual `aids` dan `aid_recipients`.
- Mockup baharu "22b · Kelas Saya — Penerima Bantuan" ditambah ke kanvas mockup (idea baharu, dipersetujui pengguna).

## 1.1.7 · Jenis peperiksaan & isi markah terus (% / TP)
- Butang baharu **Jenis peperiksaan** (Peperiksaan & OMR). Guru boleh menambah, menamakan semula dan memadam jenis, serta memilih **jenis markah**:
  - **Peratus (%)**;
  - **TP (1–6)**.
  
  Jenis lalai ialah Ujian, PPT, UASA, Kuiz dan Latihan. Nama baharu turut dikemas kini pada peperiksaan sedia ada.
- **Peperiksaan baharu** mempunyai pilihan **Cara markah**:
  - **Imbas borang OMR**, seperti sebelum ini;
  - **Isi markah % terus**, untuk kertas bertulis atau struktur seperti **UASA**.
  
  Jenis TP sentiasa diisi terus.
- **Skrin isi markah** baharu untuk peperiksaan *isi terus*:
  - **%**: kotak markah 0–100 (perpuluhan dibenarkan, koma atau titik), dengan gred A–E.
    - Simpanan automatik; Enter atau anak panah untuk ke murid seterusnya.
    - **Tampal satu lajur dari Excel** (Ctrl+V) untuk mengisi sekali gus. Nilai tidak sah ditanda merah.
  - **TP**: butang 1–6 bagi setiap murid; klik sekali lagi untuk mengosongkan.
  - Kad ringkasan:
    - untuk %: Diisi, Purata (+gred), Tertinggi/Terendah dan % Lulus (≥40%);
    - untuk TP: Diisi, Purata TP, Menguasai minimum (TP3+) dan Taburan TP.
  - Butang **Eksport Excel**.
- Markah % bagi **PPT / UASA** terus digunakan dalam **Analisis Sasaran**, sebagai AR1 / AR2. Peperiksaan TP tidak dikira di situ.
- Senarai peperiksaan kini memaparkan lajur **Markah** (cth. "40 soalan · OMR", "Isi % terus", "Isi TP terus"), dan purata TP dipaparkan sebagai "TP 4.3".
- Profil murid memaparkan jenis peperiksaan, dan "TP n" bagi peperiksaan TP.
- **Dibetulkan:** mengisi skema jawapan tidak lagi mengosongkan markah yang diisi secara manual tanpa jawapan A–E.
- Migrasi pangkalan data 4: jadual `exam_types`, serta lajur `exams.mark_type` dan `exams.method`. Peperiksaan lama kekal sebagai OMR + %.
- Idea baharu, tiada dalam mockup.

## 1.1.6 · Mesej jelas bila kebenaran Drive tidak ditanda
- **Dibetulkan:** jika guru tidak menanda kotak Google Drive pada skrin kebenaran Google, MyKlas memaparkan "Perlu perhatian — Request had insufficient authentication scopes", dan sync tidak pernah berjaya. Kini:
  - semasa log masuk, MyKlas menyemak kebenaran yang benar-benar diberi. Jika Drive tiada, sambungan tidak dibuat, token dibatalkan, dan mesej BM dipaparkan meminta guru **menanda kotak Google Drive** semasa log masuk semula;
  - sambungan lama yang tiada kebenaran Drive diputuskan secara automatik dengan mesej yang sama, supaya guru boleh terus menekan Sambung Akaun Google semula.
- Ujian baharu untuk kedua-dua keadaan (pelayan Google tiruan).

## 1.1.5 · Google Drive diaktifkan
- Binaan pertama yang mengandungi **Client ID Google** pembangun, dalam rahsia `MYKLAS_CONFIG_JSON`. Butang **Sambung Akaun Google** kini aktif.
- Tiada perubahan kod aplikasi berbanding 1.1.4. Versi dinaikkan supaya pemasang yang mempunyai Drive aktif mudah dibezakan.

## Laman web · 12 Nov 2026 (tiada perubahan aplikasi; versi aplikasi kekal 1.1.4)
- Halaman baharu **Dasar Privasi** (`privasi.php`) dan **Terma Perkhidmatan** (`terma.php`). Google mewajibkan kedua-duanya sebelum aplikasi boleh diterbitkan (*Publish app*) untuk sambungan Google Drive. Kandungan Dasar Privasi:
  - data kelas kekal dalam komputer guru;
  - Google Drive menggunakan skop `drive.file` sahaja;
  - pernyataan *Google API Services User Data Policy / Limited Use*.
- Pautan Dasar Privasi dan Terma ditambah di kaki semua halaman, termasuk laman utama.
- Kedua-dua halaman boleh diindeks (`index, follow`), supaya Google boleh menyemaknya.

## 1.1.4 (belum diterbitkan) · Gambar OPR & Minit: semua format telefon
- **Dibetulkan:** kotak "Pilih gambar aktiviti" hanya menerima JPG dan PNG, jadi gambar telefon tidak kelihatan. Kesan pada format:
  - **HEIC** (iPhone);
  - **WEBP** (WhatsApp / Telegram).
- Kotak pilih gambar kini:
  - menerima JPG, PNG, WEBP, HEIC/HEIF, GIF, BMP dan AVIF, serta pilihan **"Semua fail"**;
  - dibuka terus di folder **Pictures**;
  - membenarkan **beberapa gambar dipilih sekali gus**.
- Gambar **dimampatkan secara automatik** kepada JPEG ≤1600 px, supaya PDF kekal kecil. Contohnya, gambar 12 MP menjadi kira-kira 300 KB. Orientasi gambar telefon (EXIF) diikut.
- **OPR** mengikut mockup: 4 petak "+ Gambar 1…4" dengan nota pemampatan. Setiap gambar ada butang × untuk dibuang.
- Idea baharu (tiada dalam mockup):
  - **Minit Mesyuarat** kini ada **Lampiran gambar** (sehingga 6), dicetak sebagai "LAMPIRAN: GAMBAR MESYUARAT" selepas tandatangan;
  - gambar boleh **diseret** dari folder terus ke petak gambar.
- Kebergantungan baharu: `heic-decode` 2.1.0, untuk menyahkod gambar iPhone.
- Ujian baharu `test/images.test.js`, dengan contoh HEIC / WEBP / JPG berputar / PNG.

## 1.1.3 (belum diterbitkan) · Tukar bilangan soalan & padam peperiksaan
- **Ubah peperiksaan** kini boleh menukar **bilangan soalan** (20 / 40 / 60) dan **pilihan jawapan** (A–D / A–E), untuk kes tersalah pilih jenis borang OMR.
  - Skema jawapan yang sedia ada dikekalkan setakat bilangan soalan baharu. Jawapan "E" dikosongkan jika ditukar kepada A–D.
  - Amaran dipaparkan bahawa borang lama yang sudah dicetak tidak boleh digunakan lagi.
  - Bilangan soalan dan pilihan **dikunci** jika sudah ada keputusan murid, kerana markah lama dikira daripada borang lama.
- Butang baharu **Padam peperiksaan** dalam tetingkap Ubah.
  - Keputusan, skema jawapan dan gambar imbasan dipadam bersama.
  - Jika sudah ada keputusan, guru mesti menanda "Saya faham" dahulu.
  - Selepas dipadam, guru dibawa kembali ke senarai Peperiksaan.
- Subjek peperiksaan kini boleh dikosongkan semula (—).
- Idea baharu, tiada dalam mockup.

## 1.1.2 (belum diterbitkan) · Pilih berbilang murid: Pindah kelas & Padam pukal
- **Murid & Kelas** kini ada kotak pilih pada setiap murid, serta **Pilih semua** yang mengikut tapisan nama.
- Bila ada murid dipilih, jalur tindakan muncul dengan tiga butang:
  - **Pindah ke kelas lain…**: untuk nama yang tersalah kelas.
    - Murid menerima nombor seterusnya dalam kelas baharu, dan No. Matrik dikemas kini.
    - Bintang dan PBD ikut sekali.
    - Nama yang sudah wujud dalam kelas sasaran dilangkau.
  - **Padam**: memadam terus nama yang tersalah masuk.
    - Senarai nama dan ringkasan rekod (bintang / PBD / keputusan) dipaparkan dahulu.
    - Jika murid sudah ada rekod, guru mesti menanda "Saya faham" sebelum butang Padam aktif.
    - Murid yang ada resit yuran hanya *dikeluarkan*, supaya rekod kewangan kekal.
    - Keputusan OMR murid itu dipindah ke senarai "perlu semak".
  - **Batal pilihan**.
- Idea baharu, tiada dalam mockup.

## 1.1.1 (belum diterbitkan) · Papan Pemuka dikemas kini sendiri
- **Dibetulkan:** selepas komputer ditutup (tidur) dan dibuka semula, kad **Hari Ini** masih memaparkan waktu lama, contohnya "Seterusnya … 24 min lagi" pada pukul 5:15 petang. Papan Pemuka kini dikemas kini:
  - setiap 30 saat;
  - serta-merta bila komputer bangun daripada tidur atau skrin dibuka kunci;
  - bila tetingkap MyKlas dibuka semula.
- **Dibetulkan:** tarikh dikira dalam waktu UTC, jadi sebelum jam 8 pagi tarikh semalam dipaparkan. Kesan ini berlaku pada:
  - tarikh di Papan Pemuka;
  - tarikh tamat percubaan;
  - tarikh mesej pembangun;
  - tarikh sandaran tempatan.

## 1.1.0 (belum diterbitkan) · Sync Google Drive lengkap ikut mockup (A42–A44)
- **Skrin Sync Google Drive** dibina semula ikut mockup:
  - **belum disambung**: senarai manfaat dan butang Sambung Akaun Google;
  - tetingkap **kebenaran** sebelum log masuk;
  - kad **Status**, **Akaun** dan **Saiz di Drive**;
  - **Folder "MyKlas"**: Sandaran / OPR / Laporan PBD / Peperiksaan / Kad & Slip, dengan bilangan fail dan pautan **Buka di Drive**;
  - **Tetapan Sync**: automatik bila ada internet, **sulitkan dengan kata laluan**, **Wi-Fi sahaja**, dan pilihan **Kandungan**;
  - **Sync Sekarang**, **Pulihkan dari Drive**, **Putuskan sambungan**;
  - **Sejarah Sync** (Berjaya / Ditangguh / Gagal).
- **Enjin Drive**:
  - sandaran disulitkan dengan AES-256-GCM jika dipilih;
  - hanya 14 sandaran terkini disimpan dalam Drive;
  - fail yang gagal kerana tiada internet dicuba semula secara automatik;
  - folder yang dipadam dalam Drive dicipta semula;
  - kebenaran yang ditarik balik dikesan, dan guru diminta sambung semula;
  - Putuskan sambungan membatalkan token di Google.
- PDF OPR, kad bintang, kad matrik dan slip, serta Excel PBD dan peperiksaan yang disimpan, kini **disalin ke folder Drive yang sepadan** jika kandungan itu dihidupkan.
- **Dibetulkan:** dua sandaran dalam saat yang sama gagal ("output file already exists").
- Pemulihan daripada fail kini mengesahkan bahawa fail itu sandaran MyKlas yang sah sebelum menggantikan data.
- Idea baharu (tiada dalam mockup):
  - tetingkap **pilih sandaran** dan kata laluan semasa memulihkan;
  - tetingkap **tetapkan/tukar kata laluan sandaran**;
  - bahagian "Sandaran ke folder / USB" dikekalkan di bawah.
- `semak-config` mengesahkan `googleClientId` / `googleClientSecret`.
- Ujian baharu `test/drive.test.js` (9 ujian, dengan pelayan Google tiruan).
- **Perlu tindakan pembangun:** cipta OAuth Client Google dan tambah ke secret `MYKLAS_CONFIG_JSON`. Lihat docs/GOOGLE_DRIVE.md.

## 1.0.11 (belum diterbitkan) · Dua mod nombor murid pada borang bernama
- Pilihan baharu **Nombor murid pada borang** apabila "Cetak nama murid siap" dipilih:
  - **Dihitamkan siap oleh sistem**: bulatan Puluh/Sa dicetak hitam mengikut Bil. murid, dan tajuk kotak bertulis "dicetak siap — jangan ubah"; murid tidak perlu menghitamkan nombor;
  - **Murid hitamkan sendiri**: bulatan dibiarkan kosong, jadi borang boleh diedar tanpa ikut nama.
- Borang kosong sentiasa tanpa nombor tercetak, untuk murid baharu yang belum ada nombor.
- Pengimbas membaca bulatan bercetak tanpa perubahan pada enjin. Ujian 60 gambar condong (20/40/60 soalan) lulus 60/60.
- Idea baharu, tiada dalam mockup.

## 1.0.10 (belum diterbitkan) · Skrin Cetak Borang OMR ikut mockup (A26)
- **Skrin Cetak Borang dibina semula** ikut mockup "Cetak Borang OMR":
  - pilihan **Bilangan soalan** 20 / 40 / 60 dan **Pilihan jawapan** A–D / A–E;
  - **Ruang maklumat pada borang**: Nama, Kelas dan Subjek wajib; **Tarikh**, **Bulatan Nombor Murid** dan **Bulatan Set Soalan** boleh ditutup;
  - **Ujian (skema jawapan)**, Kelas (dengan bilangan murid) dan Subjek, serta pilihan "Ujian baharu…";
  - **Cara isi**: "Cetak nama murid siap" atau "Borang kosong" dengan **Bilangan salinan**;
  - kotak **Ringkasan cetakan** dan butang **Cetak N Helai**;
  - **Pratonton A4** satu helai, dengan garis "✂ Gunting di sini" untuk borang 20 soalan.
- Idea baharu (tiada dalam mockup):
  - butang ‹ › untuk melihat helai lain dalam pratonton;
  - medan Tajuk / kod ujian bagi borang umum;
  - amaran apabila bulatan nombor murid ditutup.
- Borang tanpa bulatan nombor murid memaparkan "Guru memadankan nama murid semasa imbasan". Hasil imbasan disimpan sebagai **perlu semak**.

## 1.0.9 (belum diterbitkan) · Borang OMR baharu ikut mockup (A25)
- **Borang OMR direka semula** ikut mockup "Borang OMR 40/60" dan "Borang OMR 20":
  - logo dan tajuk, kod borang **MK-OMR-20/40/60**, dan Kod Ujian;
  - medan Nama / Kelas / Subjek / **Tarikh**;
  - blok **NOMBOR MURID** melintang (Puluh / Sa) dan baris **Set kertas soalan A–D**;
  - kotak **ARAHAN** dengan contoh Betul/Salah;
  - ruang **JAWAPAN** berbar hitam (4 lajur × 15 baris);
  - kotak **KEGUNAAN GURU · Markah __ / 40**.
- **Dibetulkan:** kotak NO. KELAS bertindih dengan bulatan "0".
- **Dibetulkan:** penanda hitam bawah terpotong semasa mencetak.
  - Penanda kini di penjuru kertas, sekurang-kurangnya 9 mm dari tepi.
  - Cetakan tidak lagi dipengaruhi bar atas, menu tepi atau skrol skrin.
  - Helaian tidak melimpah ke halaman seterusnya.
  - Butang Cetak menggunakan margin 0.
- Pengesanan OMR menyokong susun atur baharu, termasuk Set kertas soalan.
  - Penanda borang 20 soalan dibesarkan sedikit, supaya gambar yang sangat condong masih dikesan.
  - Ujian tekanan 180 helaian (pelbagai sudut, cahaya, hingar): 0 jawapan salah, 0 nombor murid salah, 0 ditolak.
- Nota: huruf di dalam bulatan dikekalkan kelabu muda (dalam mockup lebih gelap) supaya bulatan kosong tidak tersalah baca sebagai bertanda.

## 1.0.8 (belum diterbitkan) · B1 diselaraskan dengan mockup
- **Nyahaktif lesen** di Tetapan › Lesen: guru boleh memindahkan lesen ke komputer lain sendiri (perlu internet). Komputer lama dikunci sehingga key dimasukkan semula.
- Admin › Key & Lesen:
  - **satu butang tindakan** bagi setiap baris, ikut mockup: Batalkan / Pulihkan / Set semula komputer (untuk "2 komputer");
  - status **"Baharu"** bagi key yang belum diaktifkan;
  - pemindahan yang sah tidak lagi ditanda "2 komputer".
- Panel admin menggunakan **bar emas "MOD ADMIN"** dan menu bergaris ikut mockup (Pesanan · Harga Lesen · Mesej kepada Pengguna · Key & Lesen). Kad statistik pesanan dipaparkan di tab Pesanan sahaja.
- Skrin Aktifkan:
  - **jalur 3 warna** di atas kad;
  - **nombor versi** di panel kiri;
  - ayat pengenalan disembunyikan pada skrin berjaya.
- Tetingkap Amaran: baris hak cipta ditambah.

## 1.0.7 (belum diterbitkan) · B1 Pelayan lesen (ikut mockup Penjana Key, Aktifkan Lesen, Amaran Key Tidak Sah)
- **Pelayan lesen dalam talian** di laman jualan (`api/lesen.php`). **Satu key untuk satu komputer**:
  - pengaktifan kali pertama mendaftarkan ID komputer;
  - komputer kedua ditolak ("Key ini sudah diaktifkan pada komputer lain");
  - semakan senyap setiap 6 jam bila ada internet.
- Aplikasi menggunakan pelayan ini secara automatik melalui laman jualan, jadi tiada tetapan diperlukan.
- **Aktifkan Lesen** ikut mockup:
  - medan Nama Guru dan Nama Sekolah;
  - status sambungan internet dan ID komputer;
  - kotak format key;
  - skrin berjaya (Didaftarkan kepada / Pakej / Sah hingga).
- **Amaran Key Tidak Sah** ikut mockup:
  - jalur merah "Lesen tidak sah — dikunci dalam X hari";
  - tetingkap dengan sebab (digunakan di komputer lain / dibatalkan / tidak wujud), butang Masukkan Key Baharu dan Beli Lesen.
  - Selepas 7 hari, aplikasi dikunci penuh (keputusan pembangun), dan sebabnya dipaparkan di skrin kunci.
- **Admin › Key & Lesen** ikut mockup Penjana Key:
  - kad statistik;
  - borang Maklumat Pembeli (termasuk No. Rujukan Bayaran dan naik taraf);
  - panel Key Terkini dengan butang Salin Key, Hantar semula emel, Salin mesej WhatsApp.
- **Rekod Key** di admin:
  - lajur ID Komputer, Semakan Terakhir, Status (Aktif / Belum diaktif / 2 komputer / Dibatalkan);
  - tindakan **Batalkan / Pulihkan / Set semula komputer**;
  - carian.
- Key yang diaktifkan dari luar laman (cth. dijana dengan skrip) didaftarkan secara automatik.
- Pembetulan: medan "Key Basic sedia ada" tersembunyi dengan betul pada borang laman jualan.

## 1.0.6 (belum diterbitkan)
- Mesej pembangun boleh dipaparkan dengan **dua cara, dipilih oleh admin**:
  - **Sepanduk di atas Papan Pemuka**, yang ditutup dengan ✕;
  - **Tetingkap timbul (wajib dibaca)**, yang muncul sebaik MyKlas dibuka dan hanya boleh ditutup dengan butang.
  - Pilihan ketiga: masuk menu Mesej sahaja, secara senyap.
- 4 jenis mesej dengan warna sendiri: Makluman, Kemas Kini, **Penting**, Promosi.
- Teks butang boleh ditetapkan sendiri, contohnya "Muat turun versi 1.0.6".
- Sasaran mesej: semua, ikut pakej, **versi aplikasi lama sahaja**, atau **key tertentu**.
- Kiraan **Diterima / Dibaca** di admin menggunakan ID pemasangan rawak tanpa nama.
- Admin: pratonton langsung bagaimana mesej dipaparkan dalam aplikasi guru, dan kad bilangan pemasangan aktif (30 hari).

## 1.0.5 (belum diterbitkan)
- **Mesej daripada pembangun** kini diambil dari laman jualan (admin › Mesej kepada Pengguna):
  - mesej disasarkan ikut pengguna: percubaan, Basic, Advance atau percubaan tamat;
  - notifikasi Windows dipaparkan untuk mesej baharu; klik untuk membuka menu Mesej;
  - mesej yang diubah oleh admin dikemas kini dalam aplikasi, dan mesej yang dipadam ditarik balik;
  - butang "Semak mesej baharu" di menu Mesej Pembangun.
- Laman jualan: tab **Mesej kepada pengguna** di panel admin (tajuk, isi, jenis, pautan, sasaran, tempoh paparan, aktif/nyahaktif, statistik semakan harian).

## 1.0.4 (belum diterbitkan)
- Warna subjek kini **10 pilihan**: Hitam, Emas, Biru, Hijau, Merah bata, Coklat, Ungu, Biru hijau, Oren, Merah jambu.
- **Warna putih dibuang**. Subjek sedia ada yang berwarna putih ditukar secara automatik kepada Ungu.
- Warna yang sudah digunakan subjek lain ditanda dengan titik kecil. Subjek baharu diberi warna yang belum digunakan secara automatik.
- Warna teks (hitam atau putih) dipilih secara automatik supaya sentiasa jelas dibaca.
- Pratonton nama subjek dipaparkan dalam warna yang dipilih.

## 1.0.3 (belum diterbitkan)
- Tetingkap pop-up (Tambah Acara, Tetapan Waktu, Rekod Bayaran dan lain-lain) kini sentiasa muat dalam skrin:
  - kandungan yang panjang boleh ditatal di dalam tetingkap;
  - tajuk dan butang Simpan kekal kelihatan;
  - berfungsi pada skrin komputer riba kecil dan pada tetapan paparan Windows 125% atau 150%.

## 1.0.2 (belum diterbitkan)
- **Tetapan Waktu Persekolahan** di halaman Jadual:
  - jana waktu automatik (masa mula, minit setiap waktu, rehat);
  - edit setiap waktu, anjak ±5 minit, tambah waktu atau rehat;
  - pilih hari persekolahan: Isnin–Jumaat atau Ahad–Khamis;
  - tetapkan waktu berbeza untuk hari tertentu, contohnya Jumaat.
- Subjek dalam jadual kekal di waktunya walaupun waktu diubah. Guru diberi amaran sebelum petak dikosongkan.
- Kad Hari Ini dan peringatan waktu mengajar kini mengikut tetapan hari persekolahan.

## 1.0.1 · 4 Nov 2026
- Alamat laman jualan: https://myklass.bijakbizzi.com
- config.json disemak sebelum pemasang dibina.

## 1.0.0 · 4 Nov 2026
- Keluaran pertama.
