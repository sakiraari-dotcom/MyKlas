'use strict';
// Surat rasmi (JPN / PPD / KPM) bagi Tugas Saya — gambar halaman → PDF, tanpa pustaka luar.
//  - processPhoto: nyahkod JPEG/PNG/RGBA, kecilkan (≤ 1800 px), pusing 90°, "jelaskan" (hitam-putih + regang kontras)
//  - imagesToPdf: setiap gambar JPEG menjadi satu halaman A4 (DCTDecode — JPEG dibenam terus)
//  - pdfInfo: semak fail PDF sah & kira halaman
const jpeg = require('jpeg-js');
const { PNG } = require('pngjs');

const MAX_SIDE = 1800;
const SENDERS = ['JPN', 'PPD', 'KPM', 'Sekolah', 'Lain-lain'];
const SENDER_LONG = { JPN: 'Jabatan Pendidikan Negeri', PPD: 'Pejabat Pendidikan Daerah', KPM: 'Kementerian Pendidikan Malaysia', Sekolah: 'Pentadbiran sekolah', 'Lain-lain': 'Lain-lain' };

function isPdf(buf) { return Buffer.isBuffer(buf) && buf.length > 8 && buf.toString('latin1', 0, 5) === '%PDF-'; }

/** Kira halaman PDF (anggaran ikut objek /Type /Page). */
function pdfInfo(buf) {
  if (!isPdf(buf)) return null;
  const s = buf.toString('latin1');
  const n = (s.match(/\/Type\s*\/Page(?![a-zA-Z])/g) || []).length;
  return { pages: Math.max(1, n) };
}

/** Nyahkod kepada RGBA. Sokong JPEG, PNG atau { raw:{width,height,data} }. */
function decode(input) {
  if (input && input.raw) return { width: input.raw.width, height: input.raw.height, data: Buffer.from(input.raw.data || Buffer.from(input.raw.base64, 'base64')) };
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    const j = jpeg.decode(buf, { useTArray: true, formatAsRGBA: true, maxMemoryUsageInMB: 1024, maxResolutionInMP: 120 });
    return { width: j.width, height: j.height, data: Buffer.from(j.data.buffer, j.data.byteOffset, j.data.byteLength) };
  }
  if (buf.toString('latin1', 1, 4) === 'PNG') { const p = PNG.sync.read(buf); return { width: p.width, height: p.height, data: p.data }; }
  throw new Error('Format gambar tidak disokong (guna JPG atau PNG)');
}

function downscale(img, max) {
  const { width: w, height: h, data: src } = img;
  const s = Math.min(1, max / Math.max(w, h));
  if (s >= 1) return img;
  const W = Math.max(1, Math.round(w * s)), H = Math.max(1, Math.round(h * s));
  const out = Buffer.alloc(W * H * 4); const fx = w / W, fy = h / H;
  for (let y = 0; y < H; y++) {
    const y0 = Math.floor(y * fy), y1 = Math.min(h, Math.max(y0 + 1, Math.floor((y + 1) * fy)));
    for (let x = 0; x < W; x++) {
      const x0 = Math.floor(x * fx), x1 = Math.min(w, Math.max(x0 + 1, Math.floor((x + 1) * fx)));
      let r = 0, g = 0, b = 0, n = 0;
      for (let yy = y0; yy < y1; yy++) for (let xx = x0, i = (yy * w + x0) * 4; xx < x1; xx++, i += 4) { r += src[i]; g += src[i + 1]; b += src[i + 2]; n++; }
      const o = (y * W + x) * 4; out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = 255;
    }
  }
  return { width: W, height: H, data: out };
}

/** Pusing 90° ikut jam × turns. */
function rotate(img, turns) {
  turns = ((turns % 4) + 4) % 4; if (!turns) return img;
  let cur = img;
  for (let t = 0; t < turns; t++) {
    const { width: w, height: h, data: s } = cur; const out = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, nx = h - 1 - y, o = (x * h + nx) * 4; out[o] = s[i]; out[o + 1] = s[i + 1]; out[o + 2] = s[i + 2]; out[o + 3] = 255; }
    cur = { width: h, height: w, data: out };
  }
  return cur;
}

/** "Jelaskan tulisan": kelabu, latar kertas diputihkan & tulisan dihitamkan (regang kontras ikut histogram). */
function enhance(img) {
  const { data } = img; const n = data.length / 4; const hist = new Uint32Array(256); const g = new Uint8Array(n);
  for (let i = 0, p = 0; p < n; i += 4, p++) { const v = (data[i] * 299 + data[i + 1] * 587 + data[i + 2] * 114) / 1000 | 0; g[p] = v; hist[v]++; }
  const pct = (f) => { let acc = 0; const lim = n * f; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= lim) return v; } return 255; };
  const lo = pct(0.02), hi = Math.max(lo + 30, pct(0.6)); // kertas biasanya > 60% piksel
  const out = Buffer.alloc(data.length);
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    let v = (g[p] - lo) / (hi - lo); v = v < 0 ? 0 : v > 1 ? 1 : v; v = Math.pow(v, 1.6); // tulisan lebih gelap
    const c = Math.round(v * 255); out[i] = out[i + 1] = out[i + 2] = c; out[i + 3] = 255;
  }
  return { width: img.width, height: img.height, data: out };
}

/** Gambar → JPEG sedia untuk PDF. */
function processPhoto(input, { turns = 0, clean = false, max = MAX_SIDE, quality = 78 } = {}) {
  let img = downscale(decode(input), max);
  img = rotate(img, turns);
  if (clean) img = enhance(img);
  return jpeg.encode({ width: img.width, height: img.height, data: img.data }, quality).data;
}

function jpegSize(buf) {
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) { i++; continue; }
    const m = buf[i + 1]; const len = buf.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7), comps: buf[i + 9] };
    i += 2 + len;
  }
  throw new Error('JPEG tidak sah');
}

/** Gabungkan JPEG menjadi satu PDF; setiap halaman A4 potret (landskap jika gambar melintang). */
function imagesToPdf(jpegs, { title = 'Surat' } = {}) {
  if (!jpegs.length) throw new Error('Tiada halaman');
  const objs = []; const add = (b) => { objs.push(b); return objs.length; };
  const catalog = add(null), pages = add(null);
  const kids = [];
  for (const jp of jpegs) {
    const { width, height, comps } = jpegSize(jp);
    const land = width > height; const PW = land ? 842 : 595, PH = land ? 595 : 842, M = 18;
    const s = Math.min((PW - 2 * M) / width, (PH - 2 * M) / height); const w = width * s, h = height * s;
    const x = (PW - w) / 2, y = (PH - h) / 2;
    const img = add(Buffer.concat([Buffer.from(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /${comps === 1 ? 'DeviceGray' : 'DeviceRGB'} /BitsPerComponent 8 /Filter /DCTDecode /Length ${jp.length} >>\nstream\n`, 'latin1'), jp, Buffer.from('\nendstream', 'latin1')]));
    const cs = `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im0 Do Q`;
    const content = add(Buffer.from(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`, 'latin1'));
    kids.push(add(Buffer.from(`<< /Type /Page /Parent ${pages} 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 ${img} 0 R >> >> /Contents ${content} 0 R >>`, 'latin1')));
  }
  objs[catalog - 1] = Buffer.from(`<< /Type /Catalog /Pages ${pages} 0 R >>`, 'latin1');
  objs[pages - 1] = Buffer.from(`<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`, 'latin1');
  const safeTitle = String(title).replace(/[()\\\r\n]/g, ' ').slice(0, 120).replace(/[^\x20-\x7e]/g, '?');
  const info = add(Buffer.from(`<< /Title (${safeTitle}) /Producer (MyKlas) >>`, 'latin1'));
  const parts = [Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', 'latin1')]; const offs = []; let pos = parts[0].length;
  objs.forEach((b, i) => { const head = Buffer.from(`${i + 1} 0 obj\n`, 'latin1'); const tail = Buffer.from('\nendobj\n', 'latin1'); offs.push(pos); parts.push(head, b, tail); pos += head.length + b.length + tail.length; });
  const xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${pos}\n%%EOF\n`;
  parts.push(Buffer.from(xref, 'latin1'));
  return Buffer.concat(parts);
}

/** Nama fail selamat untuk Windows / Drive. */
function fileName(l) {
  const base = [l.letter_date, l.sender, l.title].filter(Boolean).join(' ').replace(/[\\/:*?"<>|\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
  return `${base || 'Surat'}.pdf`;
}

module.exports = { SENDERS, SENDER_LONG, isPdf, pdfInfo, processPhoto, imagesToPdf, jpegSize, fileName, decode };
