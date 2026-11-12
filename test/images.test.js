'use strict';
// Gambar OPR / Minit: format telefon (HEIC iPhone, WEBP WhatsApp, JPG, PNG) boleh dibaca.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { readImageFiles, readImageBuffer, downscale, FILTERS } = require('../src/main/images');
const FIX = path.join(__dirname, 'fixtures', 'gambar');

test('Gambar: penapis kotak pilih menyokong format telefon + "Semua fail"', () => {
  const ext = FILTERS[0].extensions;
  for (const e of ['jpg', 'JPG', 'jpeg', 'png', 'webp', 'heic', 'HEIC', 'heif']) assert.ok(ext.includes(e), e);
  assert.deepStrictEqual(FILTERS[1].extensions, ['*']);
});

test('Gambar: HEIC iPhone dinyahkod & dikecilkan ke ≤1600 px; format lain dihantar terus', async () => {
  const r = await readImageFiles(['IMG_0001.HEIC', 'IMG-20261101-WA0001.webp', 'DSC_0002.JPG', 'skrin.png', 'tiada.jpg'].map((f) => path.join(FIX, f)));
  assert.strictEqual(r[0].raw.width, 1600); assert.strictEqual(r[0].raw.height, 1200);
  assert.strictEqual(Buffer.from(r[0].raw.base64, 'base64').length, 1600 * 1200 * 4);
  assert.strictEqual(r[1].mime, 'image/webp');
  assert.strictEqual(r[2].mime, 'image/jpeg');
  assert.strictEqual(r[3].mime, 'image/png');
  assert.match(r[4].error, /tidak dapat dibuka/);
  const bad = await readImageBuffer('rosak.heic', Buffer.from('bukan gambar'));
  assert.match(bad.error, /tidak dapat dibaca/);
});

test('Gambar: pengecilan purata kotak', () => {
  const src = new Uint8Array(4 * 4 * 4).fill(200);
  const d = downscale(src, 4, 4, 2);
  assert.strictEqual(d.width, 2); assert.strictEqual(d.data[0], 200);
});
