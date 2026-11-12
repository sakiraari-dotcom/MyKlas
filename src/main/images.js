'use strict';
// Gambar untuk OPR / Minit: baca fail yang dipilih guru dan sediakan untuk dimampatkan di paparan.
//  - JPG, PNG, WEBP, GIF, BMP, AVIF → dihantar terus (Chromium menyahkod & memampatkan ke JPEG)
//  - HEIC / HEIF (gambar iPhone) → dinyahkod di sini (Chromium tidak menyokong HEIC), dikecilkan ke ≤1600 px
const fs = require('fs');
const path = require('path');

const IMAGE_EXT = ['jpg', 'jpeg', 'jfif', 'png', 'webp', 'gif', 'bmp', 'heic', 'heif', 'avif'];
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', jfif: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', bmp: 'image/bmp', avif: 'image/avif' };
const MAX_BYTES = 40 * 1024 * 1024;
const FILTERS = [
  { name: 'Gambar (JPG, PNG, WEBP, HEIC iPhone…)', extensions: IMAGE_EXT.flatMap((e) => [e, e.toUpperCase()]) },
  { name: 'Semua fail', extensions: ['*'] },
];

/** Kecilkan RGBA (purata kotak) supaya sisi terpanjang ≤ max. */
function downscale(src, w, h, max) {
  const s = Math.min(1, max / Math.max(w, h));
  if (s >= 1) return { width: w, height: h, data: Buffer.from(src.buffer, src.byteOffset, src.byteLength) };
  const W = Math.max(1, Math.round(w * s)), Hh = Math.max(1, Math.round(h * s));
  const out = Buffer.alloc(W * Hh * 4);
  const fx = w / W, fy = h / Hh;
  for (let y = 0; y < Hh; y++) {
    const y0 = Math.floor(y * fy), y1 = Math.min(h, Math.max(y0 + 1, Math.floor((y + 1) * fy)));
    for (let x = 0; x < W; x++) {
      const x0 = Math.floor(x * fx), x1 = Math.min(w, Math.max(x0 + 1, Math.floor((x + 1) * fx)));
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let yy = y0; yy < y1; yy += 1) {
        let i = (yy * w + x0) * 4;
        for (let xx = x0; xx < x1; xx += 1, i += 4) { r += src[i]; g += src[i + 1]; b += src[i + 2]; a += src[i + 3]; n++; }
      }
      const o = (y * W + x) * 4;
      out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = a / n;
    }
  }
  return { width: W, height: Hh, data: out };
}

const isHeic = (name, buf) => /\.(heic|heif)$/i.test(name) || (buf.length > 12 && buf.toString('latin1', 4, 8) === 'ftyp' && /^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)$/.test(buf.toString('latin1', 8, 12)));

/**
 * @returns {Promise<{name, mime, base64}|{name, raw:{width,height,base64}}|{name, error}>}
 */
async function readImageBuffer(name, buf, max = 1600) {
  try {
    if (buf.length > MAX_BYTES) return { name, error: 'Fail terlalu besar (lebih 40 MB)' };
    if (isHeic(name, buf)) {
      const decode = require('heic-decode');
      const img = await decode({ buffer: buf });
      const d = downscale(img.data, img.width, img.height, max);
      return { name, raw: { width: d.width, height: d.height, base64: d.data.toString('base64') } };
    }
    const ext = path.extname(name).slice(1).toLowerCase();
    return { name, mime: MIME[ext] || 'image/jpeg', base64: buf.toString('base64') };
  } catch (e) {
    return { name, error: 'Gambar tidak dapat dibaca' };
  }
}

async function readImageFiles(files, max) {
  const out = [];
  for (const f of files) {
    let buf;
    try { buf = fs.readFileSync(f); } catch { out.push({ name: path.basename(f), error: 'Fail tidak dapat dibuka' }); continue; }
    out.push(await readImageBuffer(path.basename(f), buf, max));
  }
  return out;
}

module.exports = { IMAGE_EXT, FILTERS, readImageBuffer, readImageFiles, downscale };
