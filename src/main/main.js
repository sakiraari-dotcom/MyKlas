'use strict';
// Proses utama Electron untuk MyKlas.
const { app, BrowserWindow, ipcMain, dialog, shell, Notification, Tray, Menu, nativeImage, powerMonitor } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { open } = require('../core/db');
const { LicenseService } = require('../core/license');
const { createApi } = require('../core/api');
const { ScanServer, lanAddresses } = require('../core/scan-server');
const { parseStudents, exportXlsx } = require('./importer');
const { DriveSync } = require('./drive');
const { createDriveService } = require('./drive-service');
const images = require('./images');

const DEV = !!process.env.MYKLAS_DEV;
const ROOT = path.join(__dirname, '..', '..');
const LANDING = 'https://myklass.bijakbizzi.com';
const config = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8')); } catch { return {}; } })();

if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }
app.setAppUserModelId('my.myklas.app');

let win = null, tray = null, quitting = false;
const userData = app.getPath('userData');
const dataDir = path.join(userData, 'data');
const db = open(path.join(userData, 'myklas.db'));

// Penanda kedua tarikh mula percubaan (di luar folder data utama) supaya pasang semula tidak memulakan semula percubaan.
const markerFile = path.join(os.homedir(), '.myklas', 'p.dat');
const marker = {
  read: () => { try { return Buffer.from(fs.readFileSync(markerFile, 'utf8'), 'base64').toString(); } catch { return null; } },
  write: (v) => { try { fs.mkdirSync(path.dirname(markerFile), { recursive: true }); fs.writeFileSync(markerFile, Buffer.from(String(v)).toString('base64')); } catch {} },
};

// Pelayan lesen: laman jualan (api/lesen.php) melainkan config.serviceUrl ditetapkan. Satu key = satu komputer.
const license = new LicenseService({ db, serviceUrl: config.serviceUrl || `${String(config.landingUrl || 'https://myklass.bijakbizzi.com').replace(/\/+$/, '')}/api/lesen.php`, marker, secret: config.keySecret || undefined });
const emit = (type, payload) => { if (win && !win.isDestroyed()) win.webContents.send('event', type, payload); };
const api = createApi({ db, license, paths: { dataDir, version: app.getVersion() }, emit });
const scan = new ScanServer({ api, port: config.scanPort || 8765, onEvent: (t, p) => emit(t, p) });
const drive = new DriveSync({ clientId: config.googleClientId, clientSecret: config.googleClientSecret, getS: api.getS, setS: api.setS, openExternal: (u) => shell.openExternal(u) });
const driveSvc = createDriveService({ drive, api, emit, restoreFromFile: (f) => restoreFromFile(f) });

/** Ganti pangkalan data dengan fail sandaran, kemudian mulakan semula MyKlas. Data semasa disandarkan dahulu. */
async function restoreFromFile(file) {
  const head = Buffer.alloc(16); const fd = fs.openSync(file, 'r'); fs.readSync(fd, head, 0, 16, 0); fs.closeSync(fd);
  if (head.toString('latin1') !== 'SQLite format 3\0') throw new Error('Fail ini bukan sandaran MyKlas yang sah');
  await api.call('backup.create', { label: 'sebelum-pulih' });
  db.close();
  fs.copyFileSync(file, path.join(userData, 'myklas.db'));
  for (const ext of ['-wal', '-shm']) { try { fs.unlinkSync(path.join(userData, 'myklas.db' + ext)); } catch {} }
  setTimeout(() => { app.relaunch(); quitting = true; app.exit(0); }, 300);
  return true;
}

function createWindow() {
  const hidden = process.argv.includes('--hidden');
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1100, minHeight: 700, show: false, backgroundColor: '#FAF8F3',
    title: 'MyKlas', icon: path.join(ROOT, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, plugins: true }, // plugins: pratonton PDF surat
  });
  win.removeMenu();
  if (DEV) win.loadURL('http://localhost:5173'); else win.loadFile(path.join(ROOT, 'dist', 'index.html'));
  win.once('ready-to-show', () => { if (!hidden) win.show(); });
  win.on('close', (e) => {
    const n = api.getS('notify', {});
    if (!quitting && n.tray !== false) { e.preventDefault(); win.hide(); }
  });
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file://') && !url.startsWith('http://localhost:5173')) { e.preventDefault(); shell.openExternal(url); } });
}

function show(route) {
  if (!win) createWindow();
  win.show(); win.focus();
  if (route) emit('navigate', route);
}

function createTray() {
  const icon = nativeImage.createFromPath(path.join(ROOT, 'build', 'tray.png'));
  tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon);
  tray.setToolTip('MyKlas');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Buka MyKlas', click: () => show() },
    { label: 'Peringatan', click: () => show('/peringatan') },
    { type: 'separator' },
    { label: 'Keluar', click: () => { quitting = true; app.quit(); } },
  ]));
  tray.on('click', () => show());
}

function applyLoginItem() {
  const n = api.getS('notify', {});
  if (process.platform === 'win32' || process.platform === 'darwin') app.setLoginItemSettings({ openAtLogin: n.start !== false, args: ['--hidden'] });
}

// ---------- Penjadual peringatan ----------
function quiet(n) {
  if (!n.quietFrom || !n.quietTo) return false;
  const d = new Date(); const m = d.getHours() * 60 + d.getMinutes();
  const t = (s) => { const [h, mm] = s.split(':').map(Number); return h * 60 + mm; };
  const a = t(n.quietFrom), b = t(n.quietTo);
  return a > b ? m >= a || m < b : m >= a && m < b;
}
async function tick() {
  try {
    const created = await api.call('reminders.tick');
    const n = api.getS('notify', { win: true });
    if (n.win === false || quiet(n) || !Notification.isSupported()) return;
    for (const r of created) {
      const note = new Notification({ title: r.title, body: r.body || 'MyKlas', silent: n.sound === false, icon: path.join(ROOT, 'build', 'icon.png') });
      note.on('click', () => show('/peringatan'));
      note.show();
    }
    const st = license.status();
    if (st.mode === 'trial' && st.reminder) {
      const key = `trialNotice:${st.daysLeft}`;
      if (!api.getS(key, false)) { api.setS(key, true); new Notification({ title: 'Percubaan MyKlas hampir tamat', body: `${st.daysLeft} hari lagi. Beli lesen untuk terus menggunakan MyKlas.` }).show(); }
    }
  } catch (e) { /* lesen tamat dsb. */ }
}

// Mesej daripada pembangun — dari laman jualan (admin › Mesej kepada Pengguna).
// Disasarkan ikut pakej/percubaan, versi aplikasi atau key. ID pemasangan rawak (tanpa nama) untuk kiraan Diterima/Dibaca.
const msgBase = () => config.messagesUrl || `${String(config.landingUrl || LANDING).replace(/\/+$/, '')}/api/mesej.php`;
async function getJSON(url) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
  try { const res = await fetch(url, { signal: ctl.signal }); return res.ok ? await res.json() : null; } finally { clearTimeout(t); }
}
async function reportReads() {
  try {
    const ids = await api.call('messages.unreported');
    if (!ids.length) return;
    const pid = await api.call('app.installId');
    const r = await getJSON(`${msgBase()}?action=read&pid=${encodeURIComponent(pid)}&ids=${encodeURIComponent(ids.join(','))}`);
    if (r && r.ok) await api.call('messages.markReported', { ids });
  } catch { /* luar talian — cuba lagi kemudian */ }
}
async function fetchMessages() {
  try {
    const st = license.status();
    const target = st.mode === 'trial' ? 'percubaan' : st.mode === 'active' ? (st.pkg === 'basic' ? 'basic' : 'advance') : 'tamat';
    const pid = await api.call('app.installId');
    const q = new URLSearchParams({ action: 'messages', sasaran: target, v: app.getVersion(), pid });
    if (st.key) q.set('key', st.key);
    const r = await getJSON(`${msgBase()}?${q}`);
    if (!r || !Array.isArray(r.items)) return;
    const fresh = await api.call('messages.store', { items: r.items, replace: true });
    const n = api.getS('notify', { win: true });
    if (fresh.length && n.win !== false) {
      const m = fresh[0];
      const note = new Notification({ title: fresh.length > 1 ? `${fresh.length} mesej baharu daripada MyKlas` : `MyKlas: ${m.title}`, body: fresh.length > 1 ? fresh.map((x) => x.title).join(' · ') : m.body.slice(0, 180), icon: path.join(ROOT, 'build', 'icon.png') });
      note.on('click', () => { if (win) { win.show(); win.focus(); if (m.display === 'senarai') emit('navigate', '/mesej'); } });
      note.show();
    }
    await reportReads();
  } catch { /* luar talian */ }
}

async function onlineChores() {
  try { await license.silentCheck(); } catch {}
  await fetchMessages();
  try { await driveSvc.autoSync(); } catch {}
}

// ---------- IPC ----------
ipcMain.handle('api', async (_e, name, args) => {
  try {
    const data = await api.call(name, args);
    if (name === 'messages.read' || name === 'messages.dismiss') setTimeout(reportReads, 300);
    return { ok: true, data };
  }
  catch (err) { return { ok: false, error: err.message, code: err.code || 'ralat' }; }
});

const SYS = {
  openExternal: ({ url }) => { if (/^(https?:|mailto:|whatsapp:)/.test(url)) shell.openExternal(url); return true; },
  config: () => ({ landingUrl: config.landingUrl || LANDING, supportEmail: 'sakira.ari@gmail.com', driveConfigured: drive.configured(), serviceConfigured: !!config.serviceUrl, platform: process.platform }),
  openFile: async ({ filters, title }) => {
    const r = await dialog.showOpenDialog(win, { title, properties: ['openFile'], filters });
    if (r.canceled || !r.filePaths[0]) return null;
    const f = r.filePaths[0];
    return { name: path.basename(f), path: f, base64: fs.readFileSync(f).toString('base64') };
  },
  // Pilih gambar (OPR / Minit) — pelbagai format termasuk HEIC iPhone & WEBP WhatsApp, boleh pilih beberapa sekali gus
  pickImages: async ({ title = 'Pilih gambar', max = 4 } = {}) => {
    const r = await dialog.showOpenDialog(win, { title, defaultPath: app.getPath('pictures'), properties: ['openFile', 'multiSelections'], filters: images.FILTERS });
    if (r.canceled || !r.filePaths.length) return [];
    return images.readImageFiles(r.filePaths.slice(0, Math.max(1, max)));
  },
  // Gambar yang diseret masuk ke tetingkap (cth. HEIC) — dinyahkod di sini
  decodeImage: ({ name, base64 }) => images.readImageBuffer(String(name || 'gambar'), Buffer.from(base64, 'base64')),
  saveFile: async ({ defaultPath, filters, base64, text }) => {
    const r = await dialog.showSaveDialog(win, { defaultPath, filters });
    if (r.canceled || !r.filePath) return null;
    fs.writeFileSync(r.filePath, base64 != null ? Buffer.from(base64, 'base64') : text, base64 != null ? undefined : 'utf8');
    return r.filePath;
  },
  parseStudents: async ({ base64, name }) => parseStudents(Buffer.from(base64, 'base64'), name),
  // drive: nama subfolder MyKlas di Google Drive (cth. 'Laporan PBD') — salinan dimuat naik jika kandungan itu dihidupkan
  exportXlsx: async ({ sheets, defaultPath, drive: folder }) => {
    const f = await SYS.saveFile({ defaultPath, filters: [{ name: 'Excel', extensions: ['xlsx'] }], base64: (await exportXlsx(sheets)).toString('base64') });
    driveSvc.mirror(f, folder, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    return f;
  },
  // margin 0: susun atur cetakan (cth. borang OMR) sudah mempunyai jarak sendiri dari tepi kertas
  print: () => new Promise((resolve) => win.webContents.print({ printBackground: true, margins: { marginType: 'none' } }, (ok, reason) => resolve({ ok, reason }))),
  printDialog: () => SYS.print(), // dialog cetak Windows (pilihan sandaran dalam Pratonton Cetak)
  // ---- Pratonton Cetak MyKlas: PDF halaman sebenar untuk pratonton + cetak terus ke pencetak dipilih ----
  'print.prepare': async ({ css = true, landscape = false, pageSize = 'A4' } = {}) => {
    const opt = { printBackground: true, pageSize, margins: { marginType: 'none' } };
    if (css) opt.preferCSSPageSize = true; else opt.landscape = !!landscape;
    const data = await win.webContents.printToPDF(opt);
    let printers = [];
    try { printers = await win.webContents.getPrintersAsync(); } catch { /* tiada pencetak */ }
    return {
      base64: data.toString('base64'),
      printers: printers.map((p) => ({ name: p.name, label: p.displayName || p.name, isDefault: !!p.isDefault, virtual: /onenote|pdf|xps|fax|send to|document writer/i.test(`${p.name} ${p.displayName || ''}`), status: p.status || 0 })),
    };
  },
  'print.send': ({ deviceName, copies = 1, css = true, landscape = false, pageSize = 'A4', pageRanges, color = true }) => new Promise((resolve) => {
    const o = { silent: !!deviceName, printBackground: true, margins: { marginType: 'none' }, pageSize, color: !!color, copies: Math.max(1, Math.min(99, Number(copies) || 1)) };
    if (deviceName) o.deviceName = deviceName;
    if (!css) o.landscape = !!landscape;
    if (Array.isArray(pageRanges) && pageRanges.length) o.pageRanges = pageRanges;
    win.webContents.print(o, (ok, reason) => resolve({ ok, reason }));
  }),
  pdf: async ({ defaultPath = 'MyKlas.pdf', pageSize = 'A4', landscape = false, drive: folder }) => {
    const data = await win.webContents.printToPDF({ pageSize, landscape, printBackground: true, margins: { marginType: 'none' }, preferCSSPageSize: true });
    const f = await SYS.saveFile({ defaultPath, filters: [{ name: 'PDF', extensions: ['pdf'] }], base64: data.toString('base64') });
    driveSvc.mirror(f, folder, 'application/pdf');
    return f;
  },
  'scan.open': ({ exam_id, address }) => scan.openSession(exam_id, address),
  'scan.close': ({ token }) => { scan.closeSession(token); return true; },
  'scan.addresses': () => lanAddresses(),
  // Tugas Saya · Surat JPN/PPD: snap dengan telefon & buka PDF dengan aplikasi PDF Windows
  'surat.open': ({ address }) => scan.openLetterSession(address),
  'surat.close': ({ token }) => { scan.closeSession(token); return true; },
  'letters.open': async ({ id }) => { const d = await api.call('letters.driveInfo', { id }); const err = await shell.openPath(d.path); if (err) throw new Error(err); return true; },
  revealFile: ({ file }) => { shell.showItemInFolder(file); return true; },
  backupToFolder: async () => {
    const r = await dialog.showOpenDialog(win, { title: 'Pilih folder sandaran (cth. pemacu USB)', properties: ['openDirectory', 'createDirectory'] });
    if (r.canceled || !r.filePaths[0]) return null;
    return api.call('backup.create', { label: 'manual', dir: r.filePaths[0] });
  },
  restoreBackup: async () => {
    const r = await dialog.showOpenDialog(win, { title: 'Pilih fail sandaran MyKlas (.mkb)', properties: ['openFile'], filters: [{ name: 'Sandaran MyKlas', extensions: ['mkb'] }] });
    if (r.canceled || !r.filePaths[0]) return null;
    return restoreFromFile(r.filePaths[0]);
  },
  'messages.fetch': async () => { await fetchMessages(); return true; },
  'notify.apply': () => { applyLoginItem(); return true; },
  'notify.test': () => { new Notification({ title: 'MyKlas · Notifikasi ujian', body: 'Notifikasi berfungsi. Peringatan acara & waktu mengajar akan muncul begini.' }).show(); return true; },
  ...driveSvc.handlers,
  'drive.open': async () => { const o = await drive.overview(); shell.openExternal(o.link); return true; },
  pdfBase64: async ({ pageSize = 'A4', landscape = false }) => (await win.webContents.printToPDF({ pageSize, landscape, printBackground: true, margins: { marginType: 'none' }, preferCSSPageSize: true })).toString('base64'),
  quit: () => { quitting = true; app.quit(); return true; },
};
ipcMain.handle('sys', async (_e, name, args) => {
  try { if (!SYS[name]) throw new Error('Fungsi sistem tidak dikenali'); return { ok: true, data: await SYS[name](args || {}) }; }
  catch (err) { return { ok: false, error: err.message }; }
});

app.on('second-instance', () => show());
app.on('before-quit', () => { quitting = true; scan.stop(); });
app.whenReady().then(() => {
  createWindow();
  createTray();
  applyLoginItem();
  setInterval(tick, 60 * 1000); setTimeout(tick, 8000);
  setTimeout(onlineChores, 15000); setInterval(onlineChores, 6 * 3600 * 1000);
  // Komputer bangun / skrin dibuka kunci: kemas kini paparan "hari ini" serta-merta
  powerMonitor.on('resume', () => { emit('resume'); tick(); onlineChores(); });
  powerMonitor.on('unlock-screen', () => { emit('resume'); tick(); });
});
app.on('window-all-closed', (e) => { if (process.platform !== 'darwin' && quitting) app.quit(); });
