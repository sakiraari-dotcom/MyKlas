'use strict';
// PAJSK Sekolah Rendah — jadual pemarkahan kokurikulum ikut Garis Panduan PAJSK SR (KPM).
// Setiap aktiviti /110: Jawatan 10 + Peringkat Penglibatan 20 + Komitmen 10 + Khidmat Sumbangan 10 + Kehadiran 40 + Pencapaian 20.
// Skor = purata DUA aktiviti tertinggi (Kelab/Persatuan, Badan Beruniform, Sukan/Permainan) + Ekstra Kurikulum (maks 10).
// Markah /100 = skor ÷ 110 × 100. Gred A 80–100 · B 60–79 · C 40–59 · D 20–39 · E 0–19.

const CATS = ['Kelab / Persatuan', 'Badan Beruniform', 'Sukan / Permainan'];
const ACT_SUGGEST = [
  ['Kelab Sains', 'Kelab Matematik', 'Kelab Bahasa Melayu', 'Kelab Bahasa Inggeris', 'Kelab Seni', 'Kelab Komputer', 'Persatuan Pendidikan Islam'],
  ['Pengakap', 'Puteri Islam', 'Tunas Kadet Remaja Sekolah (TKRS)', 'Pandu Puteri', 'Bulan Sabit Merah', 'St. John Ambulans', 'Kadet Bomba'],
  ['Bola Sepak', 'Bola Jaring', 'Badminton', 'Olahraga', 'Ping Pong', 'Catur', 'Sepak Takraw', 'Hoki'],
];
const JAWATAN = [['Pengerusi / Kapten / Presiden', 10], ['Naib / Setiausaha / Bendahari', 8], ['Pen. Setiausaha / Pen. Bendahari / AJK', 6], ['Ahli aktif', 4], ['Ahli berdaftar', 2]];
const PERINGKAT = ['Tiada', 'Zon / Daerah', 'Bahagian (Sabah/Sarawak)', 'Negeri', 'Kebangsaan', 'Antarabangsa'];
const PENGLIBATAN = [[0, 0, 0], [11, 8, 4], [12, 9, 5], [14, 10, 6], [17, 12, 8], [20, 15, 10]];
const JENIS = [['I · Peserta', 'Atlet / peserta berdaftar'], ['II · Penganjur', 'Teknikal / urus setia / persembahan'], ['III · Sokongan', 'Sorakan / sokongan']];
const KOMITMEN = [['Menunjukkan kepimpinan', 3], ['Mengurus aktiviti', 3], ['Membantu rakan', 2], ['Menyedia & mengemas peralatan', 2], ['Membersihkan kawasan', 2], ['Menepati masa', 2], ['Menunjukkan minat', 2], ['Berusaha', 2], ['Mematuhi arahan', 2], ['Bekerjasama', 2], ['Nilai murni lain yang ditunjukkan', 2]];
const KHIDMAT = [['Tiada', 0], ['Atlet / peserta', 10], ['Kemahiran khusus (pengadil, teknikal)', 10], ['Persembahan', 8], ['Sokongan (perbarisan, sorakan)', 5]];
const PENCAPAIAN_PERINGKAT = ['Tiada', 'Sekolah', 'Zon / Daerah', 'Negeri', 'Kebangsaan', 'Antarabangsa'];
const PENCAPAIAN = [[0, 0, 0, 0, 0], [8, 7, 6, 5, 4], [11, 10, 9, 8, 7], [14, 13, 12, 11, 10], [17, 16, 15, 14, 13], [20, 19, 18, 17, 16]];
const KEDUDUKAN = ['Johan', 'Naib Johan', 'Ketiga', 'Keempat', 'Kelima'];
const EKSTRA = [['Perkhidmatan', 'Pengawas, ketua murid, pustakawan…', 10], ['Anugerah Khas', 'Anugerah peringkat sekolah hingga kebangsaan', 10], ['Khidmat Masyarakat', '1 markah setiap aktiviti', 10], ['NILAM', 'Pencapaian program NILAM', 10], ['Tugas-tugas Khas', 'Wakil sekolah dalam majlis / acara', 7]];
const SEGAK = ['A', 'B', 'C', 'D', 'E', 'TL'];

const r2 = (n) => Math.round(n * 100) / 100;
const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));

/** Bersihkan entri aktiviti daripada pengguna. */
function clean(e = {}) {
  const jaw = JAWATAN.some((j) => j[1] === Number(e.jaw)) ? Number(e.jaw) : 0;
  const kom = [...new Set((Array.isArray(e.kom) ? e.kom : []).map(Number).filter((i) => Number.isInteger(i) && i >= 0 && i < KOMITMEN.length))].slice(0, 4);
  // kt = indeks jenis khidmat (dua jenis bernilai 10, jadi pilihan disimpan ikut indeks)
  let kt = Number.isInteger(Number(e.kt)) && Number(e.kt) >= 0 && Number(e.kt) < KHIDMAT.length ? Number(e.kt) : Math.max(0, KHIDMAT.findIndex((k) => k[1] === Number(e.khid)));
  const khid = KHIDMAT[kt][1];
  return {
    activity: String(e.activity || '').trim().slice(0, 60), jaw,
    lvl: clampInt(e.lvl, 0, PERINGKAT.length - 1), typ: clampInt(e.typ, 0, 2), kom, khid, kt,
    sesi: clampInt(e.sesi, 0, 12), plvl: clampInt(e.plvl, 0, PENCAPAIAN_PERINGKAT.length - 1), pos: clampInt(e.pos, 0, 4),
  };
}

/** Markah satu aktiviti, setiap elemen & jumlah /110. */
function score(raw) {
  const e = clean(raw);
  const parts = {
    jaw: e.jaw,
    lib: PENGLIBATAN[e.lvl][e.typ],
    kom: Math.min(10, e.kom.reduce((a, i) => a + KOMITMEN[i][1], 0)),
    khid: e.khid,
    had: e.sesi >= 12 ? 40 : r2(e.sesi * 3.33),
    pen: PENCAPAIAN[e.plvl][e.pos],
  };
  parts.tot = r2(parts.jaw + parts.lib + parts.kom + parts.khid + parts.had + parts.pen);
  return parts;
}

/** Ekstra kurikulum: hanya markah tertinggi daripada lima elemen dikira (maks 10). */
function extraBest(values = []) {
  const v = EKSTRA.map((x, i) => Math.max(0, Math.min(x[2], Number(values[i]) || 0)));
  const best = Math.max(0, ...v);
  return { values: v, best: Math.min(10, best), index: best > 0 ? v.indexOf(best) : -1 };
}

const grade = (m) => (m >= 80 ? 'A' : m >= 60 ? 'B' : m >= 40 ? 'C' : m >= 20 ? 'D' : 'E');

/** Skor akhir murid: purata dua aktiviti tertinggi + ekstra; markah /100 & gred. */
function total(actTotals, extra) {
  const t = [0, 1, 2].map((i) => (actTotals[i] == null ? null : actTotals[i]));
  const order = [0, 1, 2].sort((a, b) => (t[b] ?? -1) - (t[a] ?? -1));
  const best2 = (t[order[0]] || 0) + (t[order[1]] || 0);
  const skor = r2(best2 / 2 + (extra || 0));
  const markah = r2(Math.min(110, skor) / 110 * 100);
  return { skor, markah, gred: grade(markah), dropped: t.filter((x) => x != null).length === 3 ? order[2] : -1 };
}

const RULES = { CATS, ACT_SUGGEST, JAWATAN, PERINGKAT, JENIS, KOMITMEN, KHIDMAT, PENCAPAIAN_PERINGKAT, KEDUDUKAN, EKSTRA, SEGAK };
module.exports = { RULES, clean, score, extraBest, total, grade };
