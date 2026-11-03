const { renderPng, distort, close, rng } = require('../test/helpers/synth');
const { detect } = require('../src/core/omr/detect');
const { formSvg } = require('../src/core/omr/form-svg');
(async () => {
  let tot = 0, wrongAns = 0, wrongNo = 0, fails = 0, review = 0, falseReviewOnly = 0; const times = [];
  const S0 = +(process.env.S0 || 100), S1 = +(process.env.S1 || 140);
  for (let s = S0; s < S1; s++) {
    const r = rng(s);
    const q = [20, 40, 60][s % 3];
    const answers = Array.from({ length: q }, () => r() < 0.05 ? null : 'ABCD'[Math.floor(r() * 4)]);
    const no = 1 + Math.floor(r() * 45);
    const shade = ['#222', '#3a3a3a', '#555', '#666'][Math.floor(r() * 4)];
    const coverage = 0.6 + r() * 0.35;
    let png = await renderPng({ questions: q, fill: { no, answers, shade, coverage, jitter: (r() - 0.5) * 0.8 } });
    // tambah kesan padam (residu kelabu muda) pada beberapa bulatan salah
    const img = distort(png, { seed: s, rotate: [0, 0, 0, 90, 180, 270][Math.floor(r() * 6)], persp: 0.04 + r() * 0.08, light: 0.2 + r() * 0.4, noise: 6 + r() * 16, quality: 55 + Math.floor(r() * 35) });
    const t0 = Date.now(); const res = detect(img, { questions: q }); times.push(Date.now() - t0);
    tot += q;
    if (!res.ok) { fails++; console.log('FAIL', s, q, res.error); continue; }
    if (res.studentNo !== no) { wrongNo++; console.log('NO', s, no, res.studentNo, res.idDetail.map(d => d.flag)); }
    const w = answers.map((a, i) => a !== res.answers[i] ? `${i + 1}:${a}->${res.answers[i]}(${res.detail[i].scores})` : null).filter(Boolean);
    wrongAns += w.length; if (w.length) console.log('ANS', s, q, shade, coverage.toFixed(2), w.join(' '));
    if (res.needsReview) review++;
  }
  console.log({ sheets: S1 - S0, tot, wrongAns, wrongNo, fails, review, avgMs: Math.round(times.reduce((a, b) => a + b) / times.length), maxMs: Math.max(...times) });
  await close();
})();
