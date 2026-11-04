# Lesen & perkhidmatan dalam talian

## Tanpa internet (lalai)
- Bila MyKlas dibuka kali pertama, tarikh mula percubaan disimpan dalam pangkalan data dan dalam fail penanda `%USERPROFILE%\.myklas\p.dat`. Memasang semula tidak memulakan percubaan baharu.
- Jika jam komputer dimundurkan, perubahan itu dikesan melalui `lastSeen` dan tempoh percubaan tidak bertambah.
- Kunci disahkan secara setempat dengan HMAC. Oleh itu `keySecret` dalam `config.json` mesti sama dengan rahsia yang digunakan semasa menjana kunci.

## Pelayan lesen laman jualan (lalai sejak 1.0.7)
Aplikasi memanggil `https://myklass.bijakbizzi.com/api/lesen.php`, iaitu `landingUrl` + `/api/lesen.php`, melainkan `serviceUrl` ditetapkan dalam config. Rekod disimpan dalam `web/data/lesen.json`, dan admin mengurusnya di **/admin/ › Key & Lesen**. Apps Script di bawah ialah alternatif yang tidak lagi diperlukan.

**Penting:** muat naik `api/lesen.php` ke cPanel **sebelum** menerbitkan `.exe` 1.0.7. Tanpa fail itu, pengaktifan key gagal dengan mesej "Tiada internet".

## Dengan Apps Script (alternatif lama)
1. Cipta Google Sheet dengan helaian **Kunci**, **Percubaan** dan **Mesej** (lajur seperti dalam `apps-script/Code.gs`).
2. Buka Extensions › Apps Script, tampal `Code.gs`, kemudian Deploy sebagai Web app (Execute as: Me, Access: Anyone).
3. Masukkan URL `/exec` ke dalam `config.json` → `serviceUrl`.
4. Import CSV daripada `scripts/jana-kunci.js` ke helaian Kunci, dengan status `baru`.

Tindakan yang disokong:
| action | Bila | Jawapan |
|---|---|---|
| `trial` | Percubaan dimulakan | `{ok, start}`: tarikh mula sebenar bagi ID komputer itu (cegah percubaan berulang) |
| `activate` | Guru masukkan kunci | `{ok, pkg}` atau `{ok:false, reason}` (`digunakan`, `dibatalkan`, `tidak-wujud`) |
| `check` | Senyap setiap 6 jam bila ada internet | `{ok}`; jika `false`, aplikasi dikunci selepas tempoh tangguh 7 hari |
| `messages` (GET) | Setiap 6 jam | `{items:[{id,title,body,kind,url}]}` → menu Mesej |

Satu kunci digunakan untuk satu komputer. Untuk memindahkan lesen ke komputer lain, kosongkan lajur machineId dalam helaian Kunci.
