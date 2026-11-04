'use strict';
// Jana SVG borang OMR (unit mm) daripada susun atur — ikut mockup "Borang OMR 40/60" & "Borang OMR 20".
// Digunakan untuk cetakan & ujian.

const fs = require('fs');
const path = require('path');
const { layout } = require('./layout');

let LOGO = '';
try {
  const raw = fs.readFileSync(path.join(__dirname, 'logo.svg'), 'utf8');
  LOGO = raw.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
} catch (e) { LOGO = ''; }

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
const pad = (n) => String(Number(n)).padStart(2, '0');
// Bulatan nombor murid yang dihitamkan oleh pencetak (penuh, hitam pekat)
const PRINTED = { shade: '#000', coverage: 1 };
const INK = '#141414', MUT = '#4A463F', GOLD = '#C9A227', GOLD_T = '#F6EED8';

/**
 * @param {object} o
 * @param {number} o.questions 20 | 40 | 60
 * @param {number} [o.options] 4 | 5
 * @param {object} [o.header] { name, cls, subject, exam, school, code, idNo } — idNo: nombor murid yang dihitamkan siap oleh pencetak
 * @param {object} [o.fill] untuk ujian: { no: '09', set: 'A', answers: ['A','C',...] , shade, coverage }
 * @param {object} [o.show] ruang pilihan: { date, id, set } — lalai semua dipaparkan
 */
function formSvg({ questions = 40, options = 4, header = {}, fill = null, show = {} }) {
  const S = { date: show.date !== false, id: show.id !== false, set: show.set !== false };
  const L = layout(questions, options);
  const { w, h } = L.page;
  const half = L.half;
  const B = L.box;
  const out = [];
  const t = (x, y, s, txt, a = '') => out.push(`<text x="${x}" y="${y}" font-size="${s}" ${a}>${txt}</text>`);
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}" font-family="'IBM Plex Sans', Arial, Helvetica, sans-serif" fill="${INK}">`);
  out.push(`<rect width="${w}" height="${h}" fill="#fff"/>`);
  const X1 = half ? 18 : 22, X2 = half ? 192 : 189;
  const letters = ['A', 'B', 'C', 'D', 'E'].slice(0, options);
  const optLabel = `${letters[0]}–${letters[letters.length - 1]}`;

  // ---- Pengepala ----
  const hy = B.header.y1;
  const lw = half ? 10 : 16;
  if (LOGO) out.push(`<svg x="${X1}" y="${hy + (half ? 0.5 : 1)}" width="${lw}" height="${lw * 0.83}" viewBox="0 0 120 100">${LOGO}</svg>`);
  const tx = X1 + lw + 3;
  t(tx, hy + (half ? 5 : 8), half ? 4.3 : 5.8, 'BORANG JAWAPAN OBJEKTIF', 'font-weight="700" letter-spacing="0.15"');
  const sub = half ? `${esc(header.school || '[Nama Sekolah]')} · 20 soalan · Pilihan ${optLabel}` : `${esc(header.school || '[Nama Sekolah]')} · Dijana oleh MyKlas`;
  t(tx, hy + (half ? 9.2 : 13.5), half ? 2.8 : 3.2, sub, `fill="${MUT}"`);
  // kotak kod borang
  const cw = half ? 21 : 25, cx = X2 - cw, cy = hy + (half ? 1.2 : 2.5);
  out.push(`<rect x="${cx}" y="${cy}" width="${cw}" height="${half ? 5.2 : 6.2}" fill="none" stroke="${INK}" stroke-width="0.4"/>`);
  t(cx + cw / 2, cy + (half ? 3.8 : 4.5), half ? 2.9 : 3.3, L.code, `text-anchor="middle" font-family="'IBM Plex Mono', 'Courier New', monospace" font-weight="700"`);
  if (!half) t(X2, hy + 13.5, 3.1, `Kod Ujian: ${esc(header.code || header.exam || '')}`, `text-anchor="end" fill="${MUT}"`);
  out.push(`<line x1="${X1}" y1="${B.header.y2}" x2="${X2}" y2="${B.header.y2}" stroke="${INK}" stroke-width="0.55"/>`);

  // ---- Maklumat murid ----
  const field = (label, x1, x2, y, val) => {
    t(x1, y, half ? 3 : 3.4, label, 'font-weight="600"');
    const lx = x1 + (label.length * (half ? 1.55 : 1.75)) + 2;
    out.push(`<line x1="${lx}" y1="${y + 0.6}" x2="${x2}" y2="${y + 0.6}" stroke="${INK}" stroke-width="0.25"/>`);
    if (val) t(lx + 1.5, y - 0.6, half ? 3.2 : 3.6, esc(val), 'font-weight="600"');
  };
  field('Nama Murid', X1, X2, B.info.name, header.name);
  if (!S.date) {
    const mid = half ? X1 + (X2 - X1) * 0.42 : 92;
    field('Kelas', X1, mid - 4, B.info.row2, header.cls);
    field('Subjek', mid, X2, B.info.row2, header.subject);
  } else if (half) {
    const cw3 = (X2 - X1 - 8) / 3;
    field('Kelas', X1, X1 + cw3, B.info.row2, header.cls);
    field('Subjek', X1 + cw3 + 4, X1 + 2 * cw3 + 4, B.info.row2, header.subject);
    field('Tarikh', X1 + 2 * cw3 + 8, X2, B.info.row2, header.date);
  } else {
    field('Kelas', X1, 70, B.info.row2, header.cls);
    field('Subjek', 74, 150, B.info.row2, header.subject);
    field('Tarikh', 154, X2, B.info.row2, header.date);
  }

  // ---- Penanda sudut & orientasi ----
  for (const f of L.fiducials) out.push(`<rect x="${f.x - f.s / 2}" y="${f.y - f.s / 2}" width="${f.s}" height="${f.s}" fill="#000"/>`);
  out.push(`<rect x="${L.orient.x - L.orient.s / 2}" y="${L.orient.y - L.orient.s / 2}" width="${L.orient.s}" height="${L.orient.s}" fill="#000"/>`);

  // ---- Nombor murid & Set ----
  const I = B.id;
  out.push(`<rect x="${I.x1}" y="${I.y1}" width="${I.x2 - I.x1}" height="${I.y2 - I.y1}" fill="none" stroke="${INK}" stroke-width="0.4"/>`);
  const pre = S.id && header.idNo != null && header.idNo !== '' && Number(header.idNo) >= 0 && Number(header.idNo) <= 99 ? pad(header.idNo) : null;
  const idTitle = S.id ? (pre ? (half ? 'NOMBOR MURID · dicetak siap, jangan ubah' : 'NOMBOR MURID · dicetak siap — jangan ubah') : (half ? 'NOMBOR MURID' : 'NOMBOR MURID (Bil. dalam senarai kelas)')) : (S.set ? 'SET KERTAS SOALAN' : 'PADANAN MURID');
  t(I.x1 + 3, I.y1 + (half ? 5 : 5.6), half ? 2.9 : 3.3, idTitle, 'font-weight="700"');
  const noStr = fill && fill.no != null ? pad(fill.no) : null;
  if (S.id) {
    for (const row of L.idRows) t(I.x1 + 3, row.y + 1.1, half ? 2.8 : 3.1, row.label, `font-weight="600" fill="${MUT}"`);
    for (const b of L.idBubbles) {
      const mark = pre && Number(pre[b.pos]) === b.digit ? PRINTED : (noStr && Number(noStr[b.pos]) === b.digit ? fill : null);
      out.push(bubble(b.x, b.y, L.r, String(b.digit), mark, true));
    }
  } else {
    // Tiada bulatan nombor murid — guru memadankan murid semasa imbasan
    t(I.x1 + 3, L.idRows[0].y + 1, half ? 2.7 : 3, 'Bulatan nombor murid tidak digunakan.', `fill="${MUT}"`);
    t(I.x1 + 3, L.idRows[1].y + 1, half ? 2.7 : 3, 'Guru memadankan nama murid semasa imbasan.', `fill="${MUT}"`);
  }
  if (S.set) {
    if (S.id) {
      const sepY = (L.idRows[1].y + L.setRow.y) / 2 + 0.3;
      out.push(`<line x1="${I.x1 + 3}" y1="${sepY}" x2="${I.x2 - 3}" y2="${sepY}" stroke="#BDBDBD" stroke-width="0.25"/>`);
    }
    t(I.x1 + 3, L.setRow.y + 1.1, half ? 2.8 : 3.1, 'Set', `font-weight="600" fill="${MUT}"`);
    for (const b of L.setBubbles) out.push(bubble(b.x, b.y, L.r, b.opt, fill && fill.set === b.opt ? fill : null));
    const last = L.setBubbles[L.setBubbles.length - 1];
    t(last.x + L.r + 2.5, L.setRow.y + 1, half ? 2.7 : 3.1, 'Set kertas soalan', `fill="${MUT}"`);
  }

  if (half) {
    // Arahan ringkas di bahagian bawah kotak nombor murid
    ['Guna pensel 2B. Hitamkan bulatan dengan penuh.', 'Padam bersih jika menukar jawapan.', 'Jangan lipat atau conteng segi empat hitam.'].forEach((s, i) => t(I.x1 + 3, I.y2 - 12 + i * 4, 2.8, s, 'fill="#333"'));
    exampleRow(out, I.x1 + 3, I.y2 - 20.5, 2.8);
  } else {
    // Kotak ARAHAN (latar emas lembut)
    const A = B.arahan;
    out.push(`<rect x="${A.x1}" y="${A.y1}" width="${A.x2 - A.x1}" height="${A.y2 - A.y1}" fill="${GOLD_T}"/>`);
    t(A.x1 + 3.5, A.y1 + 5.6, 3.3, 'ARAHAN', 'font-weight="700"');
    ['Gunakan pensel 2B atau pen hitam sahaja.', 'Hitamkan bulatan dengan penuh.', 'Padam dengan bersih jika menukar jawapan.', 'Jangan lipat, conteng atau tebuk di sekitar', 'empat segi empat hitam.'].forEach((s, i) => {
      if (i < 4) t(A.x1 + 3.5, A.y1 + 11 + i * 4.2, 3, `${i + 1}.`);
      t(A.x1 + 8, A.y1 + 11 + i * 4.2, 3, s);
    });
    exampleRow(out, A.x1 + 3.5, A.y2 - 4.5, 3);
  }

  // ---- Ruang jawapan ----
  const N = B.ans;
  out.push(`<rect x="${N.x1}" y="${N.y1}" width="${N.x2 - N.x1}" height="${N.y2 - N.y1}" fill="none" stroke="${INK}" stroke-width="0.55"/>`);
  out.push(`<rect x="${N.x1}" y="${N.y1}" width="${N.x2 - N.x1}" height="${N.bar}" fill="${INK}"/>`);
  t(N.x1 + 3.5, N.y1 + N.bar * 0.68, half ? 3 : 3.4, 'JAWAPAN', 'font-weight="700" fill="#fff" letter-spacing="0.3"');
  t(N.x2 - 3.5, N.y1 + N.bar * 0.68, half ? 2.9 : 3.1, `Soalan 1–${questions}${half ? '' : ` · Pilihan ${optLabel}`}`, `text-anchor="end" font-weight="600" fill="${GOLD}"`);
  for (let c = 1; c < L.cols; c++) {
    const x = N.x1 + c * L.colW;
    out.push(`<line x1="${x}" y1="${N.y1 + N.bar + 2.5}" x2="${x}" y2="${N.y2 - 2.5}" stroke="#BDBDBD" stroke-width="0.25"/>`);
  }
  for (const a of L.answers) {
    t(a.labelX, a.y + 1.1, half ? 2.9 : 3.1, a.q, `text-anchor="end" font-weight="700" font-family="'IBM Plex Mono', 'Courier New', monospace"`);
    const chosen = fill && fill.answers ? fill.answers[a.q - 1] : null;
    for (const o of a.options) {
      const marked = chosen && (Array.isArray(chosen) ? chosen.includes(o.opt) : chosen === o.opt);
      out.push(bubble(o.x, o.y, L.r, o.opt, marked ? fill : null));
    }
  }

  // ---- Kaki ----
  if (half) {
    t(w / 2, B.footer.y, 2.5, '© 2026 MyKlas · Ts Abd Rahman. Hak cipta terpelihara.', `text-anchor="middle" fill="${MUT}"`);
  } else {
    const fy = B.footer.y;
    t(X1, fy + 4.5, 3.1, 'Imbas dengan telefon melalui MyKlas', 'font-weight="700"');
    t(X1, fy + 9, 2.8, '© 2026 MyKlas · Ts Abd Rahman. Hak cipta terpelihara.', `fill="${MUT}"`);
    const kx = 124, kw1 = 30, kh = 9;
    out.push(`<rect x="${kx}" y="${fy}" width="${X2 - kx}" height="${kh}" fill="none" stroke="${INK}" stroke-width="0.4"/>`);
    out.push(`<rect x="${kx}" y="${fy}" width="${kw1}" height="${kh}" fill="${GOLD}"/>`);
    t(kx + kw1 / 2, fy + 5.7, 2.9, 'KEGUNAAN GURU', 'text-anchor="middle" font-weight="700"');
    t(kx + kw1 + 3.5, fy + 5.9, 3.3, 'Markah', '');
    out.push(`<line x1="${kx + kw1 + 16}" y1="${fy + 6.3}" x2="${kx + kw1 + 27}" y2="${fy + 6.3}" stroke="${INK}" stroke-width="0.25"/>`);
    t(kx + kw1 + 28.5, fy + 5.9, 3.3, `/ ${questions}`, '');
  }
  out.push('</svg>');
  return out.join('');
}

/** Contoh tanda Betul / Salah. */
function exampleRow(out, x, y, fsz) {
  const r = 1.9;
  out.push(`<text x="${x}" y="${y + 1}" font-size="${fsz}" font-weight="700">Betul:</text>`);
  out.push(`<circle cx="${x + 13}" cy="${y}" r="${r}" fill="#141414"/>`);
  out.push(`<text x="${x + 19}" y="${y + 1}" font-size="${fsz}" font-weight="700">Salah:</text>`);
  const sx = x + 32;
  out.push(`<circle cx="${sx}" cy="${y}" r="${r}" fill="none" stroke="#141414" stroke-width="0.35"/><path d="M${sx - 0.9} ${y} l0.7 0.8 l1.3 -1.6" fill="none" stroke="#141414" stroke-width="0.35"/>`);
  out.push(`<circle cx="${sx + 5}" cy="${y}" r="${r}" fill="none" stroke="#141414" stroke-width="0.35"/><path d="M${sx + 4.2} ${y - 0.8} l1.6 1.6 M${sx + 5.8} ${y - 0.8} l-1.6 1.6" fill="none" stroke="#141414" stroke-width="0.35"/>`);
  out.push(`<circle cx="${sx + 10}" cy="${y}" r="${r}" fill="none" stroke="#141414" stroke-width="0.35"/><circle cx="${sx + 10}" cy="${y}" r="0.75" fill="#141414"/>`);
}

function bubble(x, y, r, label, fill, mono) {
  let s = `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#141414" stroke-width="0.32"/>`;
  s += `<text x="${x}" y="${y + r * 0.42}" font-size="${(r * 1.12).toFixed(2)}" text-anchor="middle" fill="#9a9a9a" font-weight="600"${mono ? ` font-family="'IBM Plex Mono', 'Courier New', monospace"` : ''}>${label}</text>`;
  if (fill) {
    const shade = fill.shade || '#1e1e1e';
    const k = fill.coverage == null ? 0.92 : fill.coverage;
    s += `<circle cx="${x + (fill.jitter || 0)}" cy="${y}" r="${r * k}" fill="${shade}"/>`;
  }
  return s;
}

module.exports = { formSvg };
