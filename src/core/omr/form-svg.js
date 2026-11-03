'use strict';
// Jana SVG borang OMR (unit mm) daripada susun atur. Digunakan untuk cetakan & ujian.

const { layout } = require('./layout');

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

/**
 * @param {object} o
 * @param {number} o.questions 20 | 40 | 60
 * @param {number} [o.options] 4 | 5
 * @param {object} [o.header] { name, cls, subject, exam, school, no }
 * @param {object} [o.fill] untuk ujian: { no: '09', answers: ['A','C',...] , style }
 */
function formSvg({ questions = 40, options = 4, header = {}, fill = null }) {
  const L = layout(questions, options);
  const { w, h } = L.page;
  const out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}" font-family="Arial, Helvetica, sans-serif">`);
  out.push(`<rect width="${w}" height="${h}" fill="#fff"/>`);

  // Pengepala (tidak diimbas)
  const hy = L.half ? 9 : 12;
  out.push(`<text x="14" y="${hy}" font-size="5" font-weight="700">BORANG JAWAPAN OBJEKTIF</text>`);
  out.push(`<text x="196" y="${hy}" font-size="3.4" text-anchor="end" fill="#444">${esc(header.school || '')}</text>`);
  out.push(`<text x="14" y="${hy + 5}" font-size="3" fill="#555">${esc(header.exam || '')}${header.exam ? ' · ' : ''}${questions} soalan · Hitamkan bulatan sepenuhnya dengan pensel 2B. Padam bersih jika menukar jawapan.</text>`);
  const fy = hy + (L.half ? 10 : 13);
  const lineH = L.half ? 7.5 : 9;
  const field = (label, x, y, wdt, val) => {
    out.push(`<text x="${x}" y="${y}" font-size="3.2" font-weight="700">${label}</text>`);
    out.push(`<line x1="${x + 22}" y1="${y + 0.8}" x2="${x + wdt}" y2="${y + 0.8}" stroke="#333" stroke-width="0.25"/>`);
    if (val) out.push(`<text x="${x + 23}" y="${y - 0.4}" font-size="3.6">${esc(val)}</text>`);
  };
  field('NAMA MURID', 14, fy, 182, header.name);
  field('KELAS', 14, fy + lineH, 88, header.cls);
  field('SUBJEK', 106, fy + lineH, 90, header.subject);

  // Penanda sudut & orientasi
  for (const f of L.fiducials) out.push(`<rect x="${f.x - f.s / 2}" y="${f.y - f.s / 2}" width="${f.s}" height="${f.s}" fill="#000"/>`);
  out.push(`<rect x="${L.orient.x - L.orient.s / 2}" y="${L.orient.y - L.orient.s / 2}" width="${L.orient.s}" height="${L.orient.s}" fill="#000"/>`);

  // Blok No. Kelas
  const idx = L.idCols[0].x - 4;
  const idTop = L.idBubbles[0].y;
  out.push(`<text x="${(L.idCols[0].x + L.idCols[1].x) / 2}" y="${idTop - 6.5}" font-size="2.8" font-weight="700" text-anchor="middle">NO. KELAS</text>`);
  out.push(`<rect x="${idx}" y="${idTop - 5}" width="${L.idCols[1].x - L.idCols[0].x + 8}" height="4.2" fill="none" stroke="#333" stroke-width="0.25"/>`);
  if (fill && fill.no != null && fill.writeNo !== false) out.push(`<text x="${(L.idCols[0].x + L.idCols[1].x) / 2}" y="${idTop - 1.7}" font-size="3.2" text-anchor="middle">${esc(String(fill.no).padStart(2, '0'))}</text>`);
  const noStr = fill && fill.no != null ? String(fill.no).padStart(2, '0') : null;
  for (const b of L.idBubbles) {
    out.push(bubble(b.x, b.y, L.r, String(b.digit), noStr && Number(noStr[b.pos]) === b.digit ? fill : null));
  }

  // Grid jawapan
  for (const a of L.answers) {
    out.push(`<text x="${a.labelX}" y="${a.y + 1.1}" font-size="3" font-weight="700" text-anchor="end">${a.q}.</text>`);
    const chosen = fill && fill.answers ? fill.answers[a.q - 1] : null;
    for (const o of a.options) {
      const marked = chosen && (Array.isArray(chosen) ? chosen.includes(o.opt) : chosen === o.opt);
      out.push(bubble(o.x, o.y, L.r, o.opt, marked ? fill : null));
    }
  }

  const fyB = L.page.h - (L.half ? 3 : 5);
  out.push(`<text x="105" y="${fyB}" font-size="2.4" text-anchor="middle" fill="#888">Dijana oleh MyKlas · © 2026 MyKlas · Ts Abd Rahman · Jangan lipat atau conteng penanda hitam di penjuru</text>`);
  out.push('</svg>');
  return out.join('');
}

function bubble(x, y, r, label, fill) {
  let s = `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#555" stroke-width="0.22"/>`;
  s += `<text x="${x}" y="${y + 0.95}" font-size="2.4" text-anchor="middle" fill="#9a9a9a">${label}</text>`;
  if (fill) {
    const shade = fill.shade || '#1e1e1e';
    const k = fill.coverage == null ? 0.92 : fill.coverage;
    s += `<circle cx="${x + (fill.jitter || 0)}" cy="${y}" r="${r * k}" fill="${shade}"/>`;
  }
  return s;
}

module.exports = { formSvg };
