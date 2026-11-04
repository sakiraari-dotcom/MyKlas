#!/usr/bin/env node
// Semak config.json sebelum membina .exe — TANPA memaparkan nilai rahsia.
// Gagal jika keySecret tidak sepadan dengan kunci rujukan pembangun (DSMK-000001-K5US, Advance).
const fs = require('fs');
const { parseKey } = require('../src/core/license');
const REF = process.env.MYKLAS_REF_KEY || 'DSMK-000001-K5US';
let c;
try { c = JSON.parse(fs.readFileSync('config.json', 'utf8')); }
catch (e) { console.error('✗ config.json bukan JSON yang sah:', e.message); process.exit(1); }
const ok = (b, m) => console.log(`${b ? '✓' : '✗'} ${m}`);
let fail = false;
const has = !!(c.keySecret && String(c.keySecret).length >= 16);
ok(has, `keySecret ada (${has ? String(c.keySecret).length + ' aksara' : 'TIADA / terlalu pendek'})`); fail ||= !has;
if (has) {
  const r = parseKey(REF, c.keySecret);
  const match = r.ok && r.pkg === 'advance';
  ok(match, `keySecret sepadan dengan kunci rujukan ${REF}${match ? ' (Advance)' : ' — kunci sedia ada TIDAK akan diterima!'}`); fail ||= !match;
}
ok(!!c.landingUrl, `landingUrl = ${c.landingUrl || '(kosong)'}`);
ok(true, `serviceUrl = ${c.serviceUrl ? 'ditetapkan' : '(kosong — semakan lesen luar talian sahaja)'}`);
ok(true, `Google Drive = ${c.googleClientId ? 'ditetapkan' : '(kosong — sandaran Drive tidak aktif)'}`);
process.exit(fail ? 1 : 0);
