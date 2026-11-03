'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { renderPng, distort, close, rng } = require('./helpers/synth');
const { detect, grade } = require('../src/core/omr/detect');

const OPTS = ['A', 'B', 'C', 'D'];

function randomAnswers(n, seed, blanks = 0) {
  const r = rng(seed);
  const a = Array.from({ length: n }, () => OPTS[Math.floor(r() * 4)]);
  for (let i = 0; i < blanks; i++) a[Math.floor(r() * n)] = null;
  return a;
}

const cases = [
  { questions: 40, rotate: 0, seed: 11 },
  { questions: 60, rotate: 0, seed: 12 },
  { questions: 20, rotate: 0, seed: 13 },
  { questions: 40, rotate: 180, seed: 14 },
  { questions: 60, rotate: 90, seed: 15 },
  { questions: 20, rotate: 270, seed: 16 },
  { questions: 40, rotate: 0, seed: 17, persp: 0.1, light: 0.5, noise: 18, quality: 60 },
  { questions: 60, rotate: 0, seed: 18, persp: 0.08, light: 0.45, noise: 14, shade: '#4a4a4a', coverage: 0.8 },
];

test.after(close);

for (const c of cases) {
  test(`OMR ${c.questions} soalan, putaran ${c.rotate}°, seed ${c.seed}`, async () => {
    const answers = randomAnswers(c.questions, c.seed, 2);
    const no = 1 + (c.seed * 7) % 39;
    const png = await renderPng({ questions: c.questions, header: { name: 'Ujian', cls: '4 Bestari', subject: 'Sains' }, fill: { no, answers, shade: c.shade, coverage: c.coverage } });
    const img = distort(png, c);
    const t0 = Date.now();
    const res = detect(img, { questions: c.questions });
    const ms = Date.now() - t0;
    assert.ok(res.ok, res.error);
    assert.strictEqual(res.studentNo, no, `No. kelas: dapat ${res.studentNo}, jangka ${no}`);
    const wrong = answers.map((a, i) => (a !== res.answers[i] ? `${i + 1}:${a}->${res.answers[i]}` : null)).filter(Boolean);
    assert.deepStrictEqual(wrong, [], `Salah baca: ${wrong.join(', ')}`);
    assert.ok(ms < 4000, `terlalu perlahan: ${ms} ms`);
  });
}

test('Tanda berganda dikesan', async () => {
  const answers = randomAnswers(40, 99);
  answers[4] = ['A', 'C'];
  const png = await renderPng({ questions: 40, fill: { no: 5, answers } });
  const res = detect(distort(png, { seed: 3 }), { questions: 40 });
  assert.ok(res.ok, res.error);
  assert.strictEqual(res.answers[4], '*');
  assert.ok(res.flagged.includes(5));
});

test('Gambar tanpa borang ditolak dengan mesej jelas', () => {
  const jpeg = require('jpeg-js');
  const W = 400, H = 300, data = Buffer.alloc(W * H * 4, 200);
  const res = detect(jpeg.encode({ data, width: W, height: H }, 80).data, { questions: 40 });
  assert.strictEqual(res.ok, false);
  assert.match(res.error, /Penanda sudut/);
});

test('Pemarkahan', () => {
  const g = grade(['A', 'B', null, '*'], ['A', 'C', 'D', 'B']);
  assert.strictEqual(g.correct, 1);
  assert.strictEqual(g.total, 4);
  assert.strictEqual(g.percent, 25);
});
