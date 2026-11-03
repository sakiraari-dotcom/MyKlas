#!/usr/bin/env node
// Jana kunci produk MyKlas (untuk admin sahaja).
// Guna: MYKLAS_KEY_SECRET=rahsia node scripts/jana-kunci.js <pakej A|B> <dari> [hingga]
//   A = Advance, B = Basic.  cth: node scripts/jana-kunci.js A 1 50  → 50 kunci Advance (siri 000001–000050)
const { makeKey } = require('../src/core/license');
const [pkg = 'A', from = '1', to] = process.argv.slice(2);
const secret = process.env.MYKLAS_KEY_SECRET;
if (!secret) { console.error('Tetapkan MYKLAS_KEY_SECRET (mesti sama dengan keySecret dalam config.json binaan).'); process.exit(1); }
if (!/^[AB]$/.test(pkg)) { console.error('Pakej mesti A (Advance) atau B (Basic)'); process.exit(1); }
const a = Number(from); const b = Number(to || from);
console.log('siri,pakej,kunci');
for (let i = a; i <= b; i++) console.log(`${String(i).padStart(6, '0')},${pkg === 'A' ? 'Advance' : 'Basic'},${makeKey(i, pkg, secret)}`);
