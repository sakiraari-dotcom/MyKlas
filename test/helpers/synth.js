'use strict';
// Penjana gambar ujian: render borang sebenar (Chromium) → herotkan seperti gambar telefon.
const { chromium } = require('playwright');
const { PNG } = require('pngjs');
const jpeg = require('jpeg-js');
const { formSvg } = require('../../src/core/omr/form-svg');
const { homography, apply } = require('../../src/core/omr/detect');

let browser;
async function renderPng(svgOpts, pxPerMm = 6) {
  if (!browser) browser = await chromium.launch();
  const svg = formSvg(svgOpts);
  const wmm = 210, hmm = svgOpts.questions === 20 ? 148.5 : 297;
  const page = await browser.newPage({ viewport: { width: Math.round(wmm * pxPerMm), height: Math.round(hmm * pxPerMm) } });
  const sized = svg.replace(/width="[\d.]+mm" height="[\d.]+mm"/, `width="${Math.round(wmm * pxPerMm)}" height="${Math.round(hmm * pxPerMm)}"`);
  await page.setContent(`<html><body style="margin:0">${sized}</body></html>`);
  const buf = await page.screenshot({ fullPage: false });
  await page.close();
  return PNG.sync.read(buf);
}
async function close() { if (browser) await browser.close(); browser = null; }

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/** Herotkan: perspektif, putaran, kecerunan cahaya, hingar, kabur ringan, latar meja. */
function distort(src, { seed = 1, outW = 1500, outH = 2000, rotate = 0, persp = 0.06, light = 0.35, noise = 10, quality = 80 } = {}) {
  const r = rng(seed);
  const portrait = rotate % 180 === 0;
  const W = portrait ? outW : outH, Hh = portrait ? outH : outW;
  const pageAR = src.width / src.height;
  // kawasan halaman dalam output
  let pw = W * (0.78 + r() * 0.12), ph = pw / (portrait ? pageAR : 1 / pageAR);
  if (ph > Hh * 0.92) { ph = Hh * 0.92; pw = ph * (portrait ? pageAR : 1 / pageAR); }
  const cx = W / 2 + (r() - 0.5) * W * 0.06, cy = Hh / 2 + (r() - 0.5) * Hh * 0.06;
  const j = () => (r() - 0.5) * 2 * persp * Math.min(pw, ph);
  let quad = [
    { x: cx - pw / 2 + j(), y: cy - ph / 2 + j() }, { x: cx + pw / 2 + j(), y: cy - ph / 2 + j() },
    { x: cx + pw / 2 + j(), y: cy + ph / 2 + j() }, { x: cx - pw / 2 + j(), y: cy + ph / 2 + j() },
  ];
  // putaran: halaman TL dipetakan ke sudut berlainan
  const k = (rotate / 90) % 4;
  const srcCorners = [{ x: 0, y: 0 }, { x: src.width, y: 0 }, { x: src.width, y: src.height }, { x: 0, y: src.height }];
  const dstForSrc = [0, 1, 2, 3].map((i) => quad[(i + k) % 4]);
  const Hinv = homography(dstForSrc, srcCorners); // output → sumber
  const out = Buffer.alloc(W * Hh * 4);
  const lx = r() - 0.5, ly = r() - 0.5;
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
    const p = apply(Hinv, x, y);
    let v;
    if (p.x >= 0 && p.y >= 0 && p.x < src.width - 1 && p.y < src.height - 1) {
      const x0 = p.x | 0, y0 = p.y | 0, fx = p.x - x0, fy = p.y - y0;
      const idx = (yy, xx) => (yy * src.width + xx) * 4;
      const g = (i) => src.data[i] * 0.3 + src.data[i + 1] * 0.59 + src.data[i + 2] * 0.11;
      v = g(idx(y0, x0)) * (1 - fx) * (1 - fy) + g(idx(y0, x0 + 1)) * fx * (1 - fy) + g(idx(y0 + 1, x0)) * (1 - fx) * fy + g(idx(y0 + 1, x0 + 1)) * fx * fy;
      v = v * 0.93;
    } else {
      v = 95 + 25 * Math.sin(x / 37) * Math.cos(y / 53); // latar meja
    }
    const shade = 1 - light * (0.5 + lx * (x / W - 0.5) + ly * (y / Hh - 0.5));
    v = v * shade + (r() - 0.5) * noise;
    const c = Math.max(0, Math.min(255, v));
    const o = (y * W + x) * 4;
    out[o] = Math.min(255, c * 1.02); out[o + 1] = c; out[o + 2] = c * 0.94; out[o + 3] = 255;
  }
  return jpeg.encode({ data: out, width: W, height: Hh }, quality).data;
}

module.exports = { renderPng, distort, close, rng };
