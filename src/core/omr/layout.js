'use strict';
// Susun atur borang OMR MyKlas (unit: milimeter).
// Satu sumber kebenaran: digunakan untuk MENCETAK borang dan untuk MENGESAN tanda.
//
//  - 20 soalan  : separuh A4 (210 × 148.5 mm) — 2 borang setiap helai A4
//  - 40/60 soalan: A4 penuh (210 × 297 mm)
//
// Kawasan imbasan dibatasi 4 penanda sudut (segi empat hitam). Satu penanda orientasi kecil
// diletakkan di sebelah kanan penanda kiri-atas supaya gambar terbalik dapat dikesan.

const OPTS = ['A', 'B', 'C', 'D', 'E'];

function layout(questions = 40, options = 4) {
  if (![20, 40, 60].includes(questions)) throw new Error('Bilangan soalan mesti 20, 40 atau 60');
  if (![4, 5].includes(options)) throw new Error('Pilihan jawapan mesti 4 atau 5');
  const half = questions === 20;
  const page = half ? { w: 210, h: 148.5 } : { w: 210, h: 297 };
  const fs = 7; // saiz penanda sudut (mm)
  const top = half ? 40 : 62;
  const bottom = half ? 140 : 284;
  const left = 14, right = 196;
  const fiducials = [
    { id: 'TL', x: left, y: top }, { id: 'TR', x: right, y: top },
    { id: 'BR', x: right, y: bottom }, { id: 'BL', x: left, y: bottom },
  ].map((f) => ({ ...f, s: fs }));
  const orient = { x: left + 9, y: top, s: 3.2 };
  const r = 2.3; // jejari bulatan

  // Blok No. Kelas (2 digit: puluh & sa)
  const idTop = top + (half ? 11 : 14);
  const idStep = half ? 8.4 : 9.6;
  const idCols = [{ pos: 0, x: left + 13 }, { pos: 1, x: left + 21 }];
  const idBubbles = [];
  for (const c of idCols) for (let d = 0; d <= 9; d++) idBubbles.push({ pos: c.pos, digit: d, x: c.x, y: idTop + d * idStep });

  // Grid jawapan
  const cols = questions === 60 ? 3 : 2;
  const rows = questions / cols;
  const rowStep = half ? 8.4 : 10.4;
  const optStep = options === 5 ? 6.6 : 7.6;
  const gridLeft = left + 36;
  const gridRight = right - 6;
  const colWidth = (gridRight - gridLeft) / cols;
  const answers = [];
  for (let q = 0; q < questions; q++) {
    const col = Math.floor(q / rows), row = q % rows;
    const x0 = gridLeft + col * colWidth + 9;
    const y = idTop + row * rowStep;
    const opts = [];
    for (let o = 0; o < options; o++) opts.push({ opt: OPTS[o], x: x0 + o * optStep, y });
    answers.push({ q: q + 1, labelX: x0 - 7.5, y, options: opts });
  }
  return { questions, options, half, page, fiducials, orient, r, idBubbles, idCols, answers, region: { left, right, top, bottom } };
}

module.exports = { layout, OPTS };
