'use strict';
// Susun atur borang OMR MyKlas (unit: milimeter) — ikut mockup "Borang OMR 40/60 (A4 penuh)" dan "Borang OMR 20 (separuh A4)".
// Satu sumber kebenaran: digunakan untuk MENCETAK borang dan untuk MENGESAN tanda.
//
//  - 20 soalan  : separuh A4 (210 × 148.5 mm) — 2 borang setiap helai A4
//  - 40/60 soalan: A4 penuh (210 × 297 mm), jawapan 4 lajur × 15 baris
//
// Empat penanda sudut (segi empat hitam) berada di penjuru kertas, cukup jauh dari tepi supaya tidak
// terpotong oleh margin pencetak. Satu penanda orientasi kecil di sebelah kanan penanda kiri-atas
// membolehkan gambar terbalik dikesan.

const OPTS = ['A', 'B', 'C', 'D', 'E'];

function layout(questions = 40, options = 4) {
  if (![20, 40, 60].includes(questions)) throw new Error('Bilangan soalan mesti 20, 40 atau 60');
  if (![4, 5].includes(options)) throw new Error('Pilihan jawapan mesti 4 atau 5');
  const half = questions === 20;
  return half ? halfLayout(questions, options) : fullLayout(questions, options);
}

function corners(left, right, top, bottom, s) {
  return [
    { id: 'TL', x: left, y: top }, { id: 'TR', x: right, y: top },
    { id: 'BR', x: right, y: bottom }, { id: 'BL', x: left, y: bottom },
  ].map((f) => ({ ...f, s }));
}

// ---------- A4 penuh: 40 / 60 soalan ----------
function fullLayout(questions, options) {
  const page = { w: 210, h: 297 };
  const left = 14, right = 196, top = 14, bottom = 283;
  const fiducials = corners(left, right, top, bottom, 7);
  const orient = { x: left + 10, y: top, s: 3.2, dx: 10 };
  const r = 2.6;

  // Kawasan & blok (untuk lukisan)
  const box = {
    header: { y1: 20, y2: 40 },
    info: { name: 47, row2: 55 },
    id: { x1: 22, x2: 112, y1: 61, y2: 98 },
    arahan: { x1: 116, x2: 189, y1: 61, y2: 98 },
    ans: { x1: 22, x2: 189, y1: 102, y2: 255, bar: 7.5 },
    footer: { y: 260 },
  };

  // Nombor murid: baris Puluh & Sa, digit 0–9 melintang
  const idStep = 7.1, idX0 = 42;
  const idRows = [{ pos: 0, label: 'Puluh', y: 74 }, { pos: 1, label: 'Sa', y: 81.5 }];
  const idBubbles = [];
  for (const row of idRows) for (let d = 0; d <= 9; d++) idBubbles.push({ pos: row.pos, digit: d, x: idX0 + d * idStep, y: row.y });
  const setRow = { label: 'Set', y: 91 };
  const setBubbles = ['A', 'B', 'C', 'D'].map((o, i) => ({ opt: o, x: idX0 + i * idStep, y: setRow.y }));

  // Jawapan: 4 lajur × 15 baris (soalan 1–15, 16–30, …)
  const cols = 4, rows = 15;
  const colW = (box.ans.x2 - box.ans.x1) / cols;
  const optStep = options === 5 ? 6.3 : 7.0;
  const rowY0 = box.ans.y1 + box.ans.bar + 6.5, rowStep = 9.55;
  const answers = [];
  for (let q = 0; q < questions; q++) {
    const col = Math.floor(q / rows), row = q % rows;
    const x0 = box.ans.x1 + col * colW;
    const y = rowY0 + row * rowStep;
    const first = x0 + 12.5;
    answers.push({ q: q + 1, labelX: first - 4.6, y, options: Array.from({ length: options }, (_, o) => ({ opt: OPTS[o], x: first + o * optStep, y })) });
  }
  return {
    questions, options, half: false, page, fiducials, orient, r, box, cols, rows, colW,
    idBubbles, idCols: idRows.map((x) => ({ pos: x.pos })), idRows, setBubbles, setRow,
    answers, region: { left, right, top, bottom }, code: `MK-OMR-${questions}`,
  };
}

// ---------- Separuh A4: 20 soalan ----------
function halfLayout(questions, options) {
  const page = { w: 210, h: 148.5 };
  const left = 12, right = 198, top = 12, bottom = 136.5;
  const fiducials = corners(left, right, top, bottom, 6.5);
  const orient = { x: left + 9.5, y: top, s: 3, dx: 9.5 };
  const r = 2.4;
  const box = {
    header: { y1: 16.5, y2: 28.5 },
    info: { name: 34.5, row2: 41.5 },
    id: { x1: 18, x2: 95, y1: 45.5, y2: 128 },
    ans: { x1: 99, x2: 192, y1: 45.5, y2: 128, bar: 6.5 },
    footer: { y: 133.2 },
  };
  const idStep = 6.0, idX0 = 34;
  const idRows = [{ pos: 0, label: 'Puluh', y: 58 }, { pos: 1, label: 'Sa', y: 65 }];
  const idBubbles = [];
  for (const row of idRows) for (let d = 0; d <= 9; d++) idBubbles.push({ pos: row.pos, digit: d, x: idX0 + d * idStep, y: row.y });
  const setRow = { label: 'Set', y: 74.5 };
  const setBubbles = ['A', 'B', 'C', 'D'].map((o, i) => ({ opt: o, x: idX0 + i * idStep, y: setRow.y }));

  const cols = 2, rows = 10;
  const colW = (box.ans.x2 - box.ans.x1) / cols;
  const optStep = options === 5 ? 6.0 : 6.6;
  const rowY0 = box.ans.y1 + box.ans.bar + 5.2, rowStep = 7.35;
  const answers = [];
  for (let q = 0; q < questions; q++) {
    const col = Math.floor(q / rows), row = q % rows;
    const x0 = box.ans.x1 + col * colW;
    const y = rowY0 + row * rowStep;
    const first = x0 + 12.5;
    answers.push({ q: q + 1, labelX: first - 4.4, y, options: Array.from({ length: options }, (_, o) => ({ opt: OPTS[o], x: first + o * optStep, y })) });
  }
  return {
    questions, options, half: true, page, fiducials, orient, r, box, cols, rows, colW,
    idBubbles, idCols: idRows.map((x) => ({ pos: x.pos })), idRows, setBubbles, setRow,
    answers, region: { left, right, top, bottom }, code: 'MK-OMR-20',
  };
}

module.exports = { layout, OPTS };
