'use strict';
// Pelayan pembangunan: jalankan MyKlas dalam pelayar biasa (tanpa Electron) untuk ujian UI.
//   node scripts/devserver.js            → pangkalan data kosong
//   MYKLAS_SEED=1 node scripts/devserver.js → dengan data contoh
// UI dibina dahulu dengan `npm run build:renderer` (folder dist/).
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { open } = require('../src/core/db');
const { LicenseService } = require('../src/core/license');
const { createApi } = require('../src/core/api');
const { ScanServer, lanAddresses } = require('../src/core/scan-server');
const { parseStudents, exportXlsx } = require('../src/main/importer');
const { seed } = require('../src/core/seed');

const PORT = Number(process.env.PORT || 5180);
const DIST = path.join(__dirname, '..', 'dist');
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'myklas-dev-'));
const db = open(process.env.MYKLAS_DB || path.join(dataDir, 'dev.db'));
const fakeNow = process.env.MYKLAS_NOW ? new Date(process.env.MYKLAS_NOW).getTime() : null;
const now = () => (fakeNow ? fakeNow + (Date.now() - started) : Date.now());
const started = Date.now();
const license = new LicenseService({ db, now });
const listeners = new Set();
const emit = (type, payload) => { for (const l of listeners) l(type, payload); };
const api = createApi({ db, license, paths: { dataDir , version: require('../package.json').version }, emit, now: () => new Date(now()) });
const scan = new ScanServer({ api, port: 18800, onEvent: emit });

let lastPrint = null; // ujian: tetapan cetakan terakhir
const SYS = {
  'print.last': () => lastPrint,
  config: () => ({ landingUrl: 'https://myklass.bijakbizzi.com', supportEmail: 'sakira.ari@gmail.com', driveConfigured: false, serviceConfigured: false, platform: 'web' }),
  'scan.open': ({ exam_id, address }) => scan.openSession(exam_id, address || '127.0.0.1'),
  'scan.close': ({ token }) => { scan.closeSession(token); return true; },
  'scan.addresses': () => lanAddresses(),
  'surat.open': ({ address }) => scan.openLetterSession(address || '127.0.0.1'),
  'surat.close': ({ token }) => { scan.closeSession(token); return true; },
  'letters.open': () => true,
  // Pratonton Cetak (mod pelayar): PDF contoh & pencetak tiruan untuk ujian antara muka
  'print.prepare': ({ css = true, landscape = false } = {}) => {
    const LT = require('../src/core/letters');
    const jpeg = require('jpeg-js');
    const [w, h] = !css && landscape ? [1123, 794] : [794, 1123];
    const mk = (seed) => { const px = Buffer.alloc(w * h * 4, 255); // garisan teks palsu
      for (let y = 60; y < h - 60; y += 28) for (let x = 60; x < w - 60 - ((y * seed) % 200); x++) for (let t = 0; t < 6; t++) { const i = ((y + t) * w + x) * 4; px[i] = px[i + 1] = px[i + 2] = y < 120 ? 20 : 170; }
      return jpeg.encode({ width: w, height: h, data: px }, 60).data; };
    return { base64: LT.imagesToPdf([mk(3), mk(7)]).toString('base64'), printers: [
      { name: 'Canon G3010', label: 'Canon G3010 (Bilik Guru)', isDefault: true, virtual: false, status: 0 },
      { name: 'OneNote (Desktop)', label: 'OneNote (Desktop) - Protected', isDefault: false, virtual: true, status: 0 },
      { name: 'Microsoft Print to PDF', label: 'Microsoft Print to PDF', isDefault: false, virtual: true, status: 0 }] };
  },
  'print.send': (o) => { lastPrint = o; return { ok: true }; },
  printDialog: () => ({ ok: true }),
  parseStudents: ({ base64, name }) => parseStudents(Buffer.from(base64, 'base64'), name),
  exportXlsxData: async ({ sheets }) => (await exportXlsx(sheets)).toString('base64'),
  'drive.status': () => ({ configured: false, connected: false }),
  'notify.apply': () => true, 'notify.test': () => true,
  openExternal: () => true,
  // Ujian: MYKLAS_SAMPLE_IMAGES = folder gambar yang "dipilih" oleh guru
  pickImages: async ({ max = 4 } = {}) => {
    const images = require('../src/main/images');
    const dir = process.env.MYKLAS_SAMPLE_IMAGES; if (!dir) return [];
    const files = fs.readdirSync(dir).sort().map((f) => path.join(dir, f));
    return images.readImageFiles(files.slice(0, max));
  },
  decodeImage: ({ name, base64 }) => require('../src/main/images').readImageBuffer(name, Buffer.from(base64, 'base64')),
};

// MYKLAS_GOOGLE_MOCK=1 → Google Drive disambung ke pelayan Google tiruan (untuk ujian UI tanpa internet)
if (process.env.MYKLAS_GOOGLE_MOCK) {
  const { DriveSync } = require('../src/main/drive');
  const { createDriveService } = require('../src/main/drive-service');
  const { startFakeGoogle } = require('../test/helpers/fake-google');
  startFakeGoogle().then((g) => {
    global.fakeGoogle = g;
    const drive = new DriveSync({ clientId: 'ujian', clientSecret: 'x', getS: api.getS, setS: api.setS, endpoints: g.endpoints, openExternal: (u) => { fetch(u).catch(() => {}); } });
    const svc = createDriveService({ drive, api, emit, restoreFromFile: () => true });
    const baseCfg = SYS.config;
    Object.assign(SYS, svc.handlers, { config: () => ({ ...baseCfg(), driveConfigured: true }) });
    SYS.__offline = ({ on }) => { g.state.offline = !!on; return true; };
    SYS.__mirror = async ({ name, folder }) => { const f = path.join(dataDir, name); fs.writeFileSync(f, '%PDF ujian'); svc.mirror(f, folder, 'application/pdf'); return true; };
    console.log('Google tiruan:', g.base);
  });
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (req.method === 'GET' && u.pathname === '/rpc/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    const l = (type, payload) => res.write(`data: ${JSON.stringify({ type, payload })}\n\n`);
    listeners.add(l); req.on('close', () => listeners.delete(l)); return;
  }
  if (req.method === 'POST' && u.pathname.startsWith('/rpc/')) {
    const chunks = []; for await (const c of req) chunks.push(c);
    const { name, args } = JSON.parse(Buffer.concat(chunks).toString() || '{}');
    let out;
    try {
      if (u.pathname === '/rpc/api') out = { ok: true, data: await api.call(name, args) };
      else { if (!SYS[name]) throw new Error('Fungsi sistem tidak tersedia dalam mod pelayar'); out = { ok: true, data: await SYS[name](args || {}) }; }
    } catch (e) { out = { ok: false, error: e.message, code: e.code || 'ralat' }; }
    res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(out));
  }
  let f = path.join(DIST, decodeURIComponent(u.pathname));
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html');
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(PORT, async () => {
  if (process.env.MYKLAS_SEED) { await seed(api, { now: new Date(now()) }); console.log('Data contoh dimasukkan.'); }
  console.log(`MyKlas (mod pelayar) di http://localhost:${PORT}`);
});
