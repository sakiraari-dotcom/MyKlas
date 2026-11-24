'use strict';
// Ujian sync Google Drive hujung ke hujung dengan pelayan Google tiruan (tanpa internet).
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const path = require('path');
const fs = require('fs');
const { open } = require('../src/core/db');
const { LicenseService } = require('../src/core/license');
const { createApi } = require('../src/core/api');
const { DriveSync, encryptBuf, decryptBuf } = require('../src/main/drive');
const { createDriveService } = require('../src/main/drive-service');
const { startFakeGoogle } = require('./helpers/fake-google');

async function setup() {
  const g = await startFakeGoogle();
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'myklas-drive-'));
  const db = open(path.join(dataDir, 'ujian.db'));
  let marker = null;
  const license = new LicenseService({ db, marker: { read: () => marker, write: (v) => { marker = v; } } });
  const api = createApi({ db, license, paths: { dataDir } });
  await api.call('license.startTrial');
  await api.call('classes.add', { name: '4 Bestari' });
  const drive = new DriveSync({ clientId: 'ujian', clientSecret: 'rahsia', getS: api.getS, setS: api.setS, endpoints: g.endpoints, openExternal: (u) => { fetch(u).catch(() => {}); } });
  const restored = [];
  const svc = createDriveService({ drive, api, restoreFromFile: (f) => { restored.push(f); return true; } });
  return { g, api, drive, svc, restored, dataDir };
}

test('Drive: belum dikonfigurasi → mesej jelas', async () => {
  const d = new DriveSync({ clientId: '', getS: () => null, setS: () => {} });
  assert.strictEqual(d.status().configured, false);
  await assert.rejects(d.connect(), /belum dikonfigurasi/);
});

test('Drive: sambung, sync pertama, folder MyKlas/Sandaran, sejarah', async () => {
  const { g, drive, svc } = await setup();
  try {
    const st = await svc.handlers['drive.connect']();
    assert.strictEqual(st.connected, true);
    assert.strictEqual(st.email, 'guru.contoh@gmail.com');
    // sync pertama berjalan di latar selepas sambung
    for (let i = 0; i < 50 && !drive.status().lastSync; i++) await new Promise((r) => setTimeout(r, 50));
    assert.ok(drive.status().lastSync, 'sync pertama selepas sambung');
    assert.ok(g.folder('MyKlas'), 'folder MyKlas dicipta');
    const backups = g.inFolder('Sandaran');
    assert.strictEqual(backups.length, 1);
    assert.match(backups[0].name, /^MyKlas-Sandaran-.*\.mkb$/);
    assert.strictEqual(backups[0].data.subarray(0, 15).toString(), 'SQLite format 3');
    const h = svc.handlers['drive.status']().history.map((x) => x.d);
    assert.ok(h.some((d) => /folder MyKlas dicipta/.test(d)));
    assert.ok(h.some((d) => /Sandaran automatik — Sandaran pangkalan data/.test(d)));
  } finally { await g.close(); }
});

test('Drive: sulitkan sandaran, senarai, pulih dengan kata laluan', async () => {
  const { g, drive, svc, restored } = await setup();
  try {
    await drive.connect();
    assert.throws(() => drive.setCfg({ encrypt: true }), /kata laluan/);
    assert.throws(() => drive.setCfg({ password: '123' }), /6 aksara/);
    drive.setCfg({ encrypt: true, password: 'rahsia123' });
    await svc.handlers['drive.syncNow']();
    const list = await svc.handlers['drive.listBackups']();
    assert.strictEqual(list.length, 1);
    assert.strictEqual(list[0].encrypted, true);
    assert.match(list[0].name, /\.mkbx$/);
    const raw = g.files.get(list[0].id).data;
    assert.notStrictEqual(raw.subarray(0, 15).toString(), 'SQLite format 3', 'fail dalam Drive tidak boleh dibaca terus');
    // kata laluan salah
    await assert.rejects(svc.handlers['drive.restore']({ id: list[0].id, password: 'salah-salah' }), /Kata laluan sandaran salah/);
    // komputer baharu: tiada kata laluan tersimpan → mesti diminta
    drive.setS('drivePass', null);
    await assert.rejects(svc.handlers['drive.restore']({ id: list[0].id }), /disulitkan/);
    await svc.handlers['drive.restore']({ id: list[0].id, password: 'rahsia123' });
    assert.strictEqual(restored.length, 1);
    assert.strictEqual(fs.readFileSync(restored[0]).subarray(0, 15).toString(), 'SQLite format 3');
  } finally { await g.close(); }
});

test('Drive: hanya 14 sandaran terkini disimpan; ringkasan folder & saiz', async () => {
  const { g, drive, svc } = await setup();
  try {
    await drive.connect();
    for (let i = 0; i < 16; i++) await svc.sync(true);
    assert.strictEqual(g.inFolder('Sandaran').length, 14);
    const o = await svc.handlers['drive.overview']();
    assert.deepStrictEqual(o.folders.map((f) => f.name), ['Sandaran', 'OPR', 'Laporan PBD', 'Peperiksaan', 'Kad & Slip', 'Surat Rasmi']);
    assert.strictEqual(o.folders[0].count, 14);
    assert.ok(o.total > 0);
    assert.match(o.link, /drive\.google\.com\/drive\/folders\//);
  } finally { await g.close(); }
});

test('Drive: tiada internet → ditangguh, kemudian dimuat naik bila internet kembali', async () => {
  const { g, drive, svc, dataDir } = await setup();
  try {
    await drive.connect();
    await svc.sync(true);
    // fail PDF disimpan ketika luar talian
    const pdf = path.join(dataDir, 'OPR Hari Sukan.pdf'); fs.writeFileSync(pdf, '%PDF-1.4 ujian');
    g.state.offline = true;
    drive.setS('driveAuth', { ...drive.getS('driveAuth'), expires: Date.now() + 3600e3 });
    assert.strictEqual(await drive.mirror(pdf, 'OPR', 'application/pdf'), false);
    assert.strictEqual(drive.status().pending, 1);
    await assert.rejects(svc.sync(true), /internet/);
    const h = drive.history();
    assert.strictEqual(h[0].s, 'tangguh');
    assert.strictEqual(h.filter((x) => x.s === 'tangguh').length, 1, 'tangguh tidak berulang dalam sejarah');
    g.state.offline = false;
    assert.strictEqual(await svc.autoSync(), true, 'auto sync dicuba semula kerana ada fail tertangguh');
    assert.strictEqual(drive.status().pending, 0);
    assert.strictEqual(g.inFolder('OPR')[0].name, 'OPR Hari Sukan.pdf');
    assert.match(drive.history()[0].d, /1 fail tertangguh/);
  } finally { await g.close(); }
});

test('Drive: kandungan dimatikan → fail tidak disalin; auto dimatikan → tiada sync', async () => {
  const { g, drive, svc, dataDir } = await setup();
  try {
    await drive.connect();
    const f = path.join(dataDir, 'Kad Bintang.pdf'); fs.writeFileSync(f, '%PDF');
    assert.strictEqual(await drive.mirror(f, 'Kad & Slip', 'application/pdf'), null, 'kad dimatikan secara lalai');
    drive.setCfg({ content: { kad: true } });
    assert.strictEqual(await drive.mirror(f, 'Kad & Slip', 'application/pdf'), true);
    assert.strictEqual(g.inFolder('Kad & Slip').length, 1);
    drive.setCfg({ auto: false });
    drive.setS('driveLastSync', 0);
    assert.strictEqual(await svc.autoSync(), false);
  } finally { await g.close(); }
});

test('Drive: folder dipadam oleh guru dalam Drive → dicipta semula', async () => {
  const { g, drive, svc } = await setup();
  try {
    await drive.connect();
    await svc.sync(true);
    for (const [id, f] of g.files) if (f.name === 'Sandaran' || f.name === 'MyKlas') g.files.delete(id);
    await svc.sync(true);
    assert.strictEqual(g.inFolder('Sandaran').length, 1);
  } finally { await g.close(); }
});

test('Drive: kebenaran ditarik balik → diminta sambung semula; putus sambungan', async () => {
  const { g, drive, svc } = await setup();
  try {
    await drive.connect();
    g.state.refresh.clear();
    drive.setS('driveAuth', { ...drive.getS('driveAuth'), expires: 0 });
    await assert.rejects(svc.sync(true), /sambung semula/);
    assert.strictEqual(drive.status().connected, false);
    await drive.connect();
    await drive.disconnect();
    assert.strictEqual(drive.status().connected, false);
    assert.strictEqual(g.state.revoked.length, 1, 'token dibatalkan di Google');
  } finally { await g.close(); }
});

test('Drive: penyulitan AES-GCM pergi-balik', () => {
  const plain = Buffer.from('SQLite format 3\0' + 'x'.repeat(1000));
  const enc = encryptBuf(plain, 'abc12345');
  assert.ok(decryptBuf(enc, 'abc12345').equals(plain));
  assert.throws(() => decryptBuf(enc, 'salah'), /salah/);
});

test('Drive: guru tidak menanda kotak Drive semasa log masuk → mesej jelas, tidak disambung', async () => {
  const { g, drive, svc } = await setup();
  try {
    g.state.noDriveScope = true;
    await assert.rejects(drive.connect(), /TANDA kotak Google Drive/);
    assert.strictEqual(drive.status().connected, false);
    assert.strictEqual(g.state.revoked.length, 1, 'token tanpa Drive dibatalkan');
    // sambungan lama (sebelum 1.1.6) tanpa skop Drive → diputuskan dengan mesej jelas
    g.state.noDriveScope = false;
    await drive.connect();
    const at = drive.getS('driveAuth').access_token; g.state.scopeless.add(at);
    await assert.rejects(svc.sync(true), /TANDA kotak Google Drive/);
    assert.strictEqual(drive.status().connected, false);
  } finally { await g.close(); }
});

test('Drive: surat Tugas Saya disalin ke MyKlas/Surat Rasmi/<tugas>; ditangguh bila tiada internet; dimuat turun semula', async () => {
  const { g, api, drive, svc } = await setup();
  try {
    await drive.connect();
    const { id: rid } = await api.call('roles.add', { cat: 'persatuan', name: 'Kelab Sains', post: 'Penasihat' });
    const pdf = Buffer.from('%PDF-1.4\n1 0 obj << /Type /Page >> endobj\n%%EOF');
    const l = await api.call('letters.add', { role_id: rid, title: 'Kuiz Sains', sender: 'JPN', letter_date: '2026-11-12', pdf: pdf.toString('base64') });
    assert.strictEqual(await svc.handlers['letters.mirror']({ id: l.id }), true);
    const sub = g.folder('Kelab Sains');
    assert.ok(sub && sub.parents[0] === g.folder('Surat Rasmi').id, 'folder tugas di dalam Surat Rasmi');
    assert.strictEqual(g.inFolder('Kelab Sains')[0].name, '2026-11-12 JPN Kuiz Sains.pdf');
    assert.ok((await api.call('letters.list', { role_id: rid }))[0].drive_at);
    // tiada internet → ditangguh, ditanda disalin selepas internet kembali
    const l2 = await api.call('letters.add', { role_id: rid, title: 'Karnival STEM', sender: 'JPN', letter_date: '2026-11-13', pdf: pdf.toString('base64') });
    g.state.offline = true;
    drive.setS('driveAuth', { ...drive.getS('driveAuth'), expires: Date.now() + 3600e3 });
    assert.strictEqual(await svc.handlers['letters.mirror']({ id: l2.id }), false);
    g.state.offline = false;
    await drive.flushQueue();
    await new Promise((r) => setTimeout(r, 50));
    assert.ok((await api.call('letters.list', { role_id: rid })).find((x) => x.id === l2.id).drive_at, 'ditanda disalin selepas tertangguh');
    assert.strictEqual(g.inFolder('Kelab Sains').length, 2);
    // komputer baharu: fail tempatan hilang → muat turun daripada Drive
    fs.unlinkSync(l.path);
    assert.strictEqual((await api.call('letters.list', { role_id: rid })).find((x) => x.id === l.id).exists, false);
    await svc.handlers['letters.fetchDrive']({ id: l.id });
    assert.ok(fs.readFileSync(l.path).equals(pdf));
    // kandungan surat dimatikan → tidak disalin
    drive.setCfg({ content: { surat: false } });
    const l3 = await api.call('letters.add', { role_id: rid, title: 'Lain', sender: 'PPD', pdf: pdf.toString('base64') });
    assert.strictEqual(await svc.handlers['letters.mirror']({ id: l3.id }), null);
  } finally { await g.close(); }
});
