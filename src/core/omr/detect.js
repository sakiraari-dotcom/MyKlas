'use strict';
// Enjin pengecaman OMR MyKlas — dijalankan di KOMPUTER (bukan telefon).
// Input: gambar JPEG/PNG borang (daripada kamera telefon atau pengimbas).
// Langkah: nyahkod → kelabu → kecilkan → ambang adaptif → cari 4 penanda sudut →
//          homografi (mm → piksel) → tentukan orientasi → ukur kegelapan setiap bulatan.

const jpeg = require('jpeg-js');
const { PNG } = require('pngjs');
const { layout } = require('./layout');

const MAX_SIDE = 1600;
const MARK_T = 0.38;      // skor minimum untuk dianggap ditanda
const WEAK_T = 0.5;       // di bawah ini → perlu semakan guru
const MULTI_RATIO = 0.72; // jika pilihan kedua >= 72% pilihan pertama → berganda

function decode(buf) {
  if (buf && buf.data && buf.width) return buf;
  const isPng = buf[0] === 0x89 && buf[1] === 0x50;
  if (isPng) { const p = PNG.sync.read(buf); return { data: p.data, width: p.width, height: p.height }; }
  const j = jpeg.decode(buf, { useTArray: true, formatAsRGBA: true, maxMemoryUsageInMB: 1024, maxResolutionInMP: 120 });
  return { data: j.data, width: j.width, height: j.height };
}

function toGrayScaled(img) {
  const { data, width, height } = img;
  const f = Math.max(1, Math.ceil(Math.max(width, height) / MAX_SIDE));
  const w = Math.floor(width / f), h = Math.floor(height / f);
  const g = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let yy = 0; yy < f; yy++) {
        let i = ((y * f + yy) * width + x * f) * 4;
        for (let xx = 0; xx < f; xx++, i += 4) s += data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
      }
      g[y * w + x] = s / (f * f);
    }
  }
  return { g, w, h, f };
}

function integral(g, w, h) {
  const I = new Float64Array((w + 1) * (h + 1));
  for (let y = 1; y <= h; y++) {
    let row = 0;
    for (let x = 1; x <= w; x++) { row += g[(y - 1) * w + x - 1]; I[y * (w + 1) + x] = I[(y - 1) * (w + 1) + x] + row; }
  }
  return I;
}

function threshold(g, w, h) {
  const I = integral(g, w, h);
  const s = Math.max(15, Math.round(Math.max(w, h) / 8));
  const half = s >> 1;
  const m = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - half), y1 = Math.min(h, y + half + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - half), x1 = Math.min(w, x + half + 1);
      const sum = I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0];
      const mean = sum / ((x1 - x0) * (y1 - y0));
      m[y * w + x] = g[y * w + x] < mean * 0.72 && g[y * w + x] < 150 ? 1 : 0;
    }
  }
  return m;
}

function components(m, w, h, minArea) {
  const lab = new Int32Array(w * h);
  const out = [];
  const stack = new Int32Array(w * h);
  let id = 0;
  for (let p = 0; p < w * h; p++) {
    if (!m[p] || lab[p]) continue;
    id++;
    let sp = 0; stack[sp++] = p; lab[p] = id;
    let n = 0, sx = 0, sy = 0, minx = w, maxx = 0, miny = h, maxy = 0;
    while (sp) {
      const q = stack[--sp];
      const x = q % w, y = (q / w) | 0;
      n++; sx += x; sy += y;
      if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy; if (yy < 0 || yy >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx; if (xx < 0 || xx >= w) continue;
          const r = yy * w + xx;
          if (m[r] && !lab[r]) { lab[r] = id; stack[sp++] = r; }
        }
      }
    }
    if (n >= minArea) out.push({ n, cx: sx / n, cy: sy / n, minx, maxx, miny, maxy, bw: maxx - minx + 1, bh: maxy - miny + 1 });
  }
  return out;
}

function squareCandidates(comps) {
  return comps.filter((c) => {
    const ar = c.bw / c.bh;
    const fill = c.n / (c.bw * c.bh);
    return c.bw >= 6 && c.bh >= 6 && ar > 0.55 && ar < 1.8 && fill >= 0.68;
  }).sort((a, b) => b.n - a.n);
}

function polyArea(p) {
  let a = 0;
  for (let i = 0; i < p.length; i++) { const j = (i + 1) % p.length; a += p[i].x * p[j].y - p[j].x * p[i].y; }
  return a / 2;
}

function orderClockwise(pts) {
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  return pts.slice().sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
}

function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

function findQuads(cands, expectedAspect) {
  const top = cands.slice(0, 16);
  const found = [];
  for (let a = 0; a < top.length; a++) for (let b = a + 1; b < top.length; b++) for (let c = b + 1; c < top.length; c++) for (let d = c + 1; d < top.length; d++) {
    const set = [top[a], top[b], top[c], top[d]];
    const areas = set.map((s) => s.n);
    if (Math.max(...areas) / Math.min(...areas) > 8) continue;
    const pts = orderClockwise(set.map((s) => ({ x: s.cx, y: s.cy, n: s.n, side: Math.sqrt(s.n) })));
    const area = Math.abs(polyArea(pts));
    // Cembung & nisbah sisi munasabah
    const s01 = dist(pts[0], pts[1]), s12 = dist(pts[1], pts[2]), s23 = dist(pts[2], pts[3]), s30 = dist(pts[3], pts[0]);
    if (Math.min(s01, s23) / Math.max(s01, s23) < 0.45 || Math.min(s12, s30) / Math.max(s12, s30) < 0.45) continue;
    const ar = (s01 + s23) / (s12 + s30);
    const okAspect = Math.abs(ar / expectedAspect - 1) < 0.5 || Math.abs(ar * expectedAspect - 1) < 0.5;
    if (!okAspect) continue;
    const side = pts.reduce((s, p) => s + p.side, 0) / 4;
    if (Math.min(s01, s12) < side * 6) continue; // penanda mesti jauh antara satu sama lain
    found.push({ pts, area, side });
  }
  return found.sort((a, b) => b.area - a.area).slice(0, 40);
}

// Sahkan bahawa homografi benar-benar memetakan borang: setiap penanda gelap & dikelilingi kertas putih,
// dan bulatan-bulatan mempunyai garis luar (cincin) yang dijangka.
function validate(g, w, h, H, L) {
  for (const f of L.fiducials) {
    const inner = sampleDisk(g, w, h, H, f.x, f.y, f.s * 0.3, 3);
    const ring = sampleRing(g, w, h, H, f.x, f.y, f.s * 0.95, f.s * 1.15);
    if (ring - inner < 45) return false;
  }
  // Cincin bulatan: tepi bulatan sedikit lebih gelap daripada kertas di luar, untuk sampel bulatan kosong
  let ok = 0, n = 0;
  for (const a of L.answers.filter((_, i) => i % 3 === 0)) {
    for (const o of a.options) {
      n++;
      const edge = sampleRing(g, w, h, H, o.x, o.y, L.r * 0.97, L.r * 1.03);
      const out = sampleRing(g, w, h, H, o.x, o.y, L.r * 1.3, L.r * 1.45);
      if (out - edge > 4) ok++;
    }
  }
  return ok / n > 0.5;
}

// Homografi: cari H supaya [u v 1]^T ~ H [x y 1]^T
function homography(src, dst) {
  const A = [], B = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i], { x: u, y: v } = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v);
  }
  const h = solve(A, B);
  return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
}

function solve(A, b) {
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const piv = M[c][c] || 1e-12;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const k = M[r][c] / piv;
      for (let k2 = c; k2 <= n; k2++) M[r][k2] -= k * M[c][k2];
    }
  }
  return M.map((r, i) => r[n] / (r[i] || 1e-12));
}

function apply(H, x, y) {
  const d = H[6] * x + H[7] * y + H[8];
  return { x: (H[0] * x + H[1] * y + H[2]) / d, y: (H[3] * x + H[4] * y + H[5]) / d };
}

function bilinear(g, w, h, x, y) {
  if (x < 0 || y < 0 || x >= w - 1 || y >= h - 1) return 255;
  const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0;
  const i = y0 * w + x0;
  return g[i] * (1 - fx) * (1 - fy) + g[i + 1] * fx * (1 - fy) + g[i + w] * (1 - fx) * fy + g[i + w + 1] * fx * fy;
}

function sampleDisk(g, w, h, H, cx, cy, radius, n = 6) {
  let s = 0, k = 0;
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const dx = (i / n) * radius, dy = (j / n) * radius;
    if (dx * dx + dy * dy > radius * radius) continue;
    const p = apply(H, cx + dx, cy + dy);
    s += bilinear(g, w, h, p.x, p.y); k++;
  }
  return s / k;
}

function sampleRing(g, w, h, H, cx, cy, r0, r1) {
  const vals = [];
  for (let a = 0; a < 24; a++) {
    const t = (a / 24) * Math.PI * 2;
    for (const r of [r0, (r0 + r1) / 2, r1]) {
      const p = apply(H, cx + Math.cos(t) * r, cy + Math.sin(t) * r);
      vals.push(bilinear(g, w, h, p.x, p.y));
    }
  }
  vals.sort((a, b) => a - b);
  return vals[Math.floor(vals.length * 0.6)];
}

/**
 * Kesan jawapan daripada gambar.
 * @param {Buffer|{data,width,height}} input
 * @param {{questions:number, options?:number}} spec
 */
function detect(input, spec) {
  const L = layout(spec.questions, spec.options || 4);
  let img;
  try { img = decode(input); } catch (e) { return { ok: false, error: 'Gambar tidak dapat dibaca' }; }
  const { g, w, h, f } = toGrayScaled(img);
  const mask = threshold(g, w, h);
  const minArea = Math.max(12, Math.round((Math.max(w, h) / 400) ** 2));
  const cands = squareCandidates(components(mask, w, h, minArea));
  const R = L.region;
  const expectedAspect = (R.right - R.left) / (R.bottom - R.top);
  const quads = findQuads(cands, expectedAspect);
  if (!quads.length) return { ok: false, error: 'Penanda sudut tidak dijumpai. Pastikan keempat-empat segi empat hitam kelihatan dalam gambar.' };

  const src = L.fiducials.map((p) => ({ x: p.x, y: p.y }));
  // Untuk setiap calon (luas terbesar dahulu): cuba 4 orientasi, kemudian SAHKAN geometri.
  let best = null;
  for (const quad of quads) {
    let o = null;
    for (let k = 0; k < 4; k++) {
      const dst = [0, 1, 2, 3].map((i) => quad.pts[(i + k) % 4]);
      const H = homography(src, dst);
      const dark = sampleDisk(g, w, h, H, L.orient.x, L.orient.y, L.orient.s * 0.3, 3);
      // titik putih rujukan (simetri penanda di sebelah kanan penanda kiri-bawah)
      const ref = sampleDisk(g, w, h, H, L.fiducials[3].x + (L.orient.dx || 9), L.fiducials[3].y, L.orient.s * 0.3, 3);
      const sc = ref - dark;
      if (!o || sc > o.s) o = { k, H, s: sc };
    }
    if (o.s < 25) continue;
    if (!validate(g, w, h, o.H, L)) continue;
    best = o; break;
  }
  if (!best) return { ok: false, error: 'Penanda sudut tidak dapat disahkan. Ambil gambar semula: seluruh borang dalam bingkai, telefon selari dengan kertas, cahaya cukup.' };
  const H = best.H;

  // Rujukan hitam = bahagian dalam penanda sudut
  const black = L.fiducials.reduce((s, fd) => s + sampleDisk(g, w, h, H, fd.x, fd.y, fd.s * 0.3, 3), 0) / 4;

  const measure = (b) => {
    const inner = sampleDisk(g, w, h, H, b.x, b.y, L.r * 0.62, 5);
    const white = sampleRing(g, w, h, H, b.x, b.y, L.r * 1.3, L.r * 1.45);
    const score = Math.max(0, Math.min(1, (white - inner) / Math.max(30, white - black)));
    return score;
  };

  const decide = (scores, labels) => {
    const idx = scores.map((s, i) => i).sort((a, b) => scores[b] - scores[a]);
    const t = scores[idx[0]], s2 = scores[idx[1]];
    if (t < MARK_T) return { value: null, flag: t > MARK_T * 0.7 ? 'lemah' : 'kosong', top: t };
    if (s2 >= MARK_T && s2 >= t * MULTI_RATIO) return { value: '*', flag: 'berganda', top: t, picks: idx.filter((i) => scores[i] >= MARK_T).map((i) => labels[i]) };
    return { value: labels[idx[0]], flag: t < WEAK_T ? 'lemah' : null, top: t };
  };

  // No. Kelas
  const digits = [];
  const idDetail = [];
  for (const c of L.idCols) {
    const bs = L.idBubbles.filter((b) => b.pos === c.pos);
    const sc = bs.map(measure);
    const d = decide(sc, bs.map((b) => String(b.digit)));
    digits.push(d.value);
    idDetail.push({ pos: c.pos, scores: sc, ...d });
  }
  const noOk = digits.every((d) => d != null && d !== '*');
  // Set kertas soalan (pilihan — tidak wajib diisi)
  let set = null;
  if (L.setBubbles && L.setBubbles.length) {
    const sc = L.setBubbles.map(measure);
    const d = decide(sc, L.setBubbles.map((b) => b.opt));
    set = d.value && d.value !== '*' ? d.value : null;
  }
  const studentNo = noOk ? Number(digits.join('')) : null;

  // Jawapan
  const answers = [], detail = [];
  for (const a of L.answers) {
    const sc = a.options.map(measure);
    const d = decide(sc, a.options.map((o) => o.opt));
    answers.push(d.value);
    detail.push({ q: a.q, scores: sc.map((v) => Math.round(v * 100) / 100), flag: d.flag, picks: d.picks });
  }

  const scale = f;
  const toImg = (x, y) => { const p = apply(H, x, y); return { x: Math.round(p.x * scale), y: Math.round(p.y * scale) }; };
  const overlay = {
    width: img.width, height: img.height,
    corners: L.fiducials.map((fd) => toImg(fd.x, fd.y)),
    bubbles: [
      ...L.idBubbles.map((b) => ({ ...toImg(b.x, b.y), kind: 'id', pos: b.pos, label: String(b.digit), marked: digits[b.pos] === String(b.digit) })),
      ...(L.setBubbles || []).map((b) => ({ ...toImg(b.x, b.y), kind: 'set', label: b.opt, marked: set === b.opt })),
      ...L.answers.flatMap((a) => a.options.map((o) => ({ ...toImg(o.x, o.y), kind: 'ans', q: a.q, label: o.opt, marked: answers[a.q - 1] === o.opt || (detail[a.q - 1].picks || []).includes(o.opt) }))),
    ],
    r: Math.round(dist(toImg(0, 0), toImg(L.r, 0))),
  };
  const flagged = detail.filter((d) => d.flag === 'berganda' || d.flag === 'lemah').map((d) => d.q);
  return {
    ok: true,
    orientation: best.k * 90,
    studentNo, studentNoDigits: digits, idDetail, set,
    answers, detail, flagged,
    needsReview: !noOk || flagged.length > 0,
    overlay,
  };
}

/** Kira markah berdasarkan skema jawapan. */
function grade(answers, key) {
  let correct = 0; const items = [];
  const total = key.filter((k) => k).length;
  for (let i = 0; i < key.length; i++) {
    if (!key[i]) { items.push(null); continue; }
    const ok = answers[i] === key[i];
    if (ok) correct++;
    items.push(ok);
  }
  return { correct, total, percent: total ? Math.round((correct / total) * 1000) / 10 : 0, items };
}

module.exports = { detect, grade, decode, homography, apply, _internal: { toGrayScaled, threshold, components, squareCandidates, findQuads } };
