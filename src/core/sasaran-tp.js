'use strict';
// Sasaran TOV · OTR · ETR dalam Tahap Penguasaan (TP 1–6) — untuk kelas Tahap 1 (Tahun 1–3).
// Kenaikan dalam TP; OTR dibundarkan ke atas supaya sentiasa nombor bulat dan tidak pernah turun.
// AR1 dibanding OTR1, AR2 dibanding ETR. TP3 = tahap minimum menguasai.

const MIN_MASTER = 3;
const okTp = (v) => (v == null || v === '' ? null : (Number.isInteger(Number(v)) && v >= 1 && v <= 6 ? Number(v) : undefined));

/** Kira OTR1, OTR2, ETR & status bagi seorang murid. */
function plan({ tov, ar1 = null, ar2 = null, manual = {}, rise = 1, min3 = true }) {
  let etr = null, otr1 = null, otr2 = null;
  if (tov != null) {
    etr = manual.etr ?? Math.max(tov, Math.min(6, Math.max(tov + rise, min3 ? MIN_MASTER : 0)));
    const d = Math.max(0, etr - tov);
    otr1 = manual.otr1 ?? Math.min(etr, tov + Math.ceil(d / 3));
    otr2 = manual.otr2 ?? Math.min(etr, Math.max(otr1, tov + Math.ceil((d * 2) / 3)));
  } else if (manual.etr != null) etr = manual.etr;
  const latest = ar2 ?? ar1;
  const target = ar2 != null ? etr : otr1;
  const diff = latest != null && target != null ? latest - target : null;
  let status = null;
  if (diff != null) {
    if (latest < MIN_MASTER && diff < 1) status = 'Perlu intervensi';
    else if (diff >= 1) status = 'Melepasi';
    else if (diff === 0) status = 'Capai';
    else if (diff === -1) status = 'Hampir';
    else status = 'Perlu intervensi';
  }
  return { etr, otr1, otr2, latest, target, diff, status };
}

/** Ringkasan kelas: headcount TP1–6, % menguasai (TP3+), purata. */
function summary(rows) {
  const keys = ['tov', 'etr', 'ar1', 'ar2'];
  const hc = {}, master = {}, masterN = {}, avg = {}, filled = {};
  for (const k of keys) {
    const v = rows.map((r) => r[k]).filter((x) => x != null);
    hc[k] = [1, 2, 3, 4, 5, 6].map((t) => v.filter((x) => x === t).length);
    masterN[k] = v.filter((x) => x >= MIN_MASTER).length;
    master[k] = v.length ? Math.round((masterN[k] / v.length) * 100) : null;
    avg[k] = v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
    filled[k] = v.length;
  }
  const latestKey = filled.ar2 ? 'ar2' : 'ar1';
  return { hc, master, masterN, avg, filled, latestKey, intervention: rows.filter((r) => r.status === 'Perlu intervensi') };
}

module.exports = { plan, summary, okTp, MIN_MASTER };
