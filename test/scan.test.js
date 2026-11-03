'use strict';
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const fs = require('fs');
const path = require('path');
const { chromium, devices } = require('playwright');
const { open } = require('../src/core/db');
const { LicenseService } = require('../src/core/license');
const { createApi } = require('../src/core/api');
const { ScanServer } = require('../src/core/scan-server');
const { renderPng, distort, close } = require('./helpers/synth');

test('Imbas melalui pelayar telefon: QR → ambil gambar → markah dipaparkan', async () => {
  const db = open(':memory:');
  const license = new LicenseService({ db });
  const api = createApi({ db, license, paths: { dataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'mk-')) } });
  await api.call('license.startTrial');
  const { id: cid } = await api.call('classes.add', { name: '5 Cemerlang' });
  await api.call('students.import', { class_id: cid, rows: Array.from({ length: 15 }, (_, i) => ({ name: `Murid ${String.fromCharCode(65 + i)} bin Ali` })) });
  const { id: eid } = await api.call('exams.add', { name: 'PPT Sains', class_id: cid, questions: 40 });
  const key = Array.from({ length: 40 }, (_, i) => 'ABCD'[(i * 3) % 4]);
  await api.call('exams.setKey', { id: eid, key });

  const events = [];
  const srv = new ScanServer({ api, port: 18765, onEvent: (t, e) => events.push([t, e]) });
  const sess = await srv.openSession(eid, '127.0.0.1');
  assert.match(sess.qr, /^data:image\/png;base64,/);

  const answers = key.slice(); answers[2] = 'A'; answers[9] = null;
  const png = await renderPng({ questions: 40, fill: { no: 12, answers } });
  const file = path.join(os.tmpdir(), 'borang-ujian.jpg');
  fs.writeFileSync(file, distort(png, { seed: 21 }));

  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  const page = await ctx.newPage();
  await page.goto(sess.url);
  await page.waitForFunction(() => document.getElementById('ename').textContent === 'PPT Sains');
  assert.strictEqual(await page.textContent('#total'), '15');
  await page.setInputFiles('#cam', file);
  await page.waitForSelector('#res.ok, #res.warn:not(:has-text("Sedang"))', { timeout: 20000 });
  const t = await page.textContent('#res');
  assert.match(t, /12 · Murid L/);
  assert.match(t, /38 \/ 40/);
  await page.waitForFunction(() => document.getElementById('done').textContent === '1');
  await browser.close(); await close(); srv.stop();
  assert.ok(events.some(([k, e]) => k === 'scan' && e.studentNo === 12));
});

test('Sesi tamat/salah token ditolak', async () => {
  const db = open(':memory:');
  const license = new LicenseService({ db });
  const api = createApi({ db, license });
  const srv = new ScanServer({ api, port: 18785 });
  await srv.start();
  const r = await fetch(`http://127.0.0.1:${srv.port}/api/salah/info`);
  assert.strictEqual(r.status, 410);
  const p = await fetch(`http://127.0.0.1:${srv.port}/s/salah`);
  assert.match(await p.text(), /Sesi imbasan tamat/);
  srv.stop();
});
