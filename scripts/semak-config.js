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
ok(true, `serviceUrl = ${c.serviceUrl ? 'ditetapkan' : '(kosong — guna landingUrl/api/lesen.php)'}`);
if (!c.googleClientId) ok(true, 'Google Drive = (kosong — butang "Sambung Akaun Google" tidak aktif)');
else {
  const idOk = /^[\w-]+\.apps\.googleusercontent\.com$/.test(String(c.googleClientId).trim());
  ok(idOk, `googleClientId ${idOk ? 'sah' : 'TIDAK sah — mesti berakhir dengan .apps.googleusercontent.com'}`); fail ||= !idOk;
  ok(!!c.googleClientSecret, `googleClientSecret ${c.googleClientSecret ? 'ada' : 'TIADA — log masuk Google akan gagal'}`); fail ||= !c.googleClientSecret;
}
process.exit(fail ? 1 : 0);
