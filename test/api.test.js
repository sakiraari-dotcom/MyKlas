'use strict';
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const path = require('path');
const fs = require('fs');
const { open } = require('../src/core/db');
const { LicenseService, makeKey, parseKey } = require('../src/core/license');
const { createApi } = require('../src/core/api');

function setup({ clock } = {}) {
  const db = open(':memory:');
  let t = clock || new Date('2026-11-03T09:00:00').getTime();
  const now = () => t;
  let marker = null;
  const license = new LicenseService({ db, now, marker: { read: () => marker, write: (v) => { marker = v; } } });
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'myklas-'));
  const api = createApi({ db, license, paths: { dataDir }, now: () => new Date(t) });
  return { db, api, license, advance: (days) => { t += days * 864e5; }, getMarker: () => marker };
}

test('Key: format, semakan & pakej dikesan tanpa internet', () => {
  const a = makeKey(127, 'A'), b = makeKey(128, 'B');
  assert.match(a, /^DSMK-000127-[A-Z0-9]{4}$/);
  assert.deepStrictEqual(parseKey(a).pkg, 'advance');
  assert.deepStrictEqual(parseKey(b).pkg, 'basic');
  assert.strictEqual(parseKey('ABCD-000127-AAAA').reason, 'awalan');
  assert.strictEqual(parseKey('DSMK-12').reason, 'format');
  assert.strictEqual(parseKey(a.slice(0, -1) + (a.endsWith('A') ? 'B' : 'A')).reason, 'semakan');
});

test('Percubaan 60 hari: semua ciri dibuka, peringatan, tamat → kunci penuh', async () => {
  const { api, advance, license } = setup();
  let st = await api.call('license.startTrial');
  assert.strictEqual(st.mode, 'trial'); assert.strictEqual(st.daysLeft, 60);
  assert.strictEqual(st.can.kelasSaya, true); assert.strictEqual(st.can.app, true);
  advance(46); st = license.status(); assert.strictEqual(st.daysLeft, 14); assert.strictEqual(st.reminder, true);
  advance(14); st = license.status(); assert.strictEqual(st.mode, 'expired'); assert.strictEqual(st.can.app, false);
  await assert.rejects(api.call('classes.add', { name: '4 Bestari' }).then(() => api.call('dashboard.summary')).then(() => api.call('omr.process', { exam_id: 1, image: Buffer.alloc(1) })), /Lesen/);
  const r = await api.call('license.activate', { key: makeKey(5, 'A') });
  assert.ok(r.ok); st = license.status(); assert.strictEqual(st.mode, 'active'); assert.strictEqual(st.pkg, 'advance');
});

test('Pasang semula tidak memulakan semula percubaan', async () => {
  const { api, advance, getMarker } = setup();
  await api.call('license.startTrial');
  const first = getMarker();
  advance(30);
  // DB baharu (pasang semula) tetapi penanda kedua kekal
  const db2 = open(':memory:');
  const L2 = new LicenseService({ db: db2, now: () => Number(first) + 30 * 864e5, marker: { read: () => first, write: () => {} } });
  const st = await L2.startTrial();
  assert.strictEqual(st.daysLeft, 30);
});

test('Jam dimundurkan tidak memanjangkan percubaan', async () => {
  const { license, advance } = setup();
  await license.startTrial();
  advance(50); license.touch();
  advance(-40);
  const st = license.status();
  assert.ok(st.clockTampered);
  assert.ok(st.daysLeft <= 11, `daysLeft ${st.daysLeft}`);
});

test('Basic: ciri Advance dikunci, had OMR', async () => {
  const { api, license } = setup();
  await license.activate(makeKey(9, 'B'));
  const st = license.status();
  assert.strictEqual(st.pkg, 'basic'); assert.strictEqual(st.can.kelasSaya, false); assert.strictEqual(st.can.omrMonthlyLimit, 3);
  const { id: cid } = await api.call('classes.add', { name: '4 Bestari' });
  await api.call('roles.add', { cat: 'tugas', name: 'Guru Kelas', class_id: cid });
  await assert.rejects(api.call('fees.list', { class_id: cid }), /Advance/);
  await assert.rejects(api.call('settings.set', { key: 'theme', value: 'malam-gelap' }), /Advance/);
});

test('Kelas, murid, import, nombor & carian', async () => {
  const { api } = setup();
  await api.call('license.startTrial');
  const { id: cid } = await api.call('classes.add', { name: '4 Bestari' });
  await assert.rejects(api.call('classes.add', { name: '4 Bestari' }), /sudah wujud/);
  const r = await api.call('students.import', { class_id: cid, rows: [{ name: 'Lim Zhi Hao' }, { name: 'Ahmad Firdaus bin Zainal' }, { name: '  Chong   Jia Hui ' }, { name: '' }] });
  assert.deepStrictEqual(r, { added: 3, skipped: 0 });
  const list = await api.call('students.list', { class_id: cid });
  assert.deepStrictEqual(list.map((s) => [s.no, s.name]), [[1, 'Ahmad Firdaus bin Zainal'], [2, 'Chong Jia Hui'], [3, 'Lim Zhi Hao']]);
  assert.strictEqual(list[0].matric, 'MK26-4B-01');
  const again = await api.call('students.import', { class_id: cid, rows: [{ name: 'lim zhi hao' }, { name: 'Darshan a/l Ravi' }] });
  assert.deepStrictEqual(again, { added: 1, skipped: 1 });
  const s = await api.call('students.search', { q: 'jia' });
  assert.strictEqual(s[0].name, 'Chong Jia Hui');
  assert.strictEqual((await api.call('students.list', { class_id: cid })).find((x) => x.name.startsWith('Darshan')).no, 4);
});

test('Naik kelas: nombor dijana semula, data peribadi kekal, sandaran dibuat', async () => {
  const { api } = setup();
  await api.call('license.startTrial');
  const { id: cid } = await api.call('classes.add', { name: '4 Bestari' });
  await api.call('students.import', { class_id: cid, rows: [{ name: 'Zara', guardian_phone: '0123456789' }, { name: 'Ali' }] });
  const res = await api.call('promote.run', { mapping: [{ from: cid, to: '5 Bestari' }] });
  assert.strictEqual(res.students, 2); assert.ok(fs.existsSync(res.backup));
  const boot = await api.call('app.bootstrap');
  assert.strictEqual(boot.sessionYear, 2027);
  const cls = await api.call('classes.list');
  assert.deepStrictEqual(cls.map((c) => c.name), ['5 Bestari']);
  const st = await api.call('students.list', { class_id: cls[0].id });
  assert.strictEqual(st.find((x) => x.name === 'Zara').guardian_phone, '0123456789');
  assert.strictEqual(st[0].matric, 'MK27-5B-01');
});

test('OMR hujung-ke-hujung: imbas → padan murid → markah', { skip: !!process.env.MYKLAS_SKIP_BROWSER_TESTS }, async () => {
  const { renderPng, distort, close } = require('./helpers/synth');
  const { api } = setup();
  await api.call('license.startTrial');
  const { id: cid } = await api.call('classes.add', { name: '4 Bestari' });
  await api.call('students.import', { class_id: cid, rows: Array.from({ length: 12 }, (_, i) => ({ name: `Murid ${String.fromCharCode(65 + i)}` })) });
  const { id: eid } = await api.call('exams.add', { name: 'Ujian 1', class_id: cid, questions: 20 });
  const key = Array.from({ length: 20 }, (_, i) => 'ABCD'[i % 4]);
  await api.call('exams.setKey', { id: eid, key });
  const answers = key.slice(); answers[0] = 'B'; answers[5] = 'D';
  const png = await renderPng({ questions: 20, fill: { no: 7, answers } });
  const res = await api.call('omr.process', { exam_id: eid, image: distort(png, { seed: 4 }) });
  await close();
  assert.ok(res.ok, res.error);
  assert.strictEqual(res.student.no, 7);
  assert.strictEqual(res.score, 18); assert.strictEqual(res.percent, 90);
  const ia = await api.call('exams.itemAnalysis', { id: eid });
  assert.strictEqual(ia.items[0].wrongPct, 100);
  // Ubah skema → markah dikira semula
  key[0] = 'B'; await api.call('exams.setKey', { id: eid, key });
  const rr = await api.call('exams.results', { id: eid });
  assert.strictEqual(rr.rows.find((r) => r.student.no === 7).result.score, 19);
});

test('Yuran & resit: hanya guru kelas, nombor berturutan, perkataan', async () => {
  const { api } = setup();
  await api.call('license.startTrial');
  const { id: cid } = await api.call('classes.add', { name: '4 Bestari' });
  const { id: other } = await api.call('classes.add', { name: '4 Dinamik' });
  await api.call('students.import', { class_id: cid, rows: [{ name: 'Ali' }, { name: 'Bala' }] });
  await assert.rejects(api.call('fees.list', { class_id: cid }), /guru kelas/);
  await api.call('roles.add', { cat: 'tugas', name: 'Guru Kelas', class_id: cid });
  await assert.rejects(api.call('fees.list', { class_id: other }), /guru kelas/);
  const fees = await api.call('fees.save', { class_id: cid, fees: [{ name: 'Yuran PIBG', amount: 50 }, { name: 'Buku Latihan', amount: 35.5 }] });
  const [ali] = await api.call('students.list', { class_id: cid });
  const p = await api.call('fees.pay', { class_id: cid, student_id: ali.id, fee_ids: fees.map((f) => f.id), method: 'Tunai' });
  assert.strictEqual(p.receipt.no, '4B/2026/0001');
  assert.strictEqual(p.receipt.total, 85.5);
  assert.strictEqual(p.receipt.words, 'Lapan puluh lima dan sen lima puluh');
  await assert.rejects(api.call('fees.pay', { class_id: cid, student_id: ali.id, fee_ids: [fees[0].id] }), /sudah dibayar/);
  const g = await api.call('fees.grid', { class_id: cid });
  assert.strictEqual(g.collected, 85.5); assert.strictEqual(g.outstanding, 85.5); assert.strictEqual(g.owing, 1);
  await api.call('settings.set', { key: 'receiptMode', value: 'never' });
  const [, bala] = await api.call('students.list', { class_id: cid });
  const p2 = await api.call('fees.pay', { class_id: cid, student_id: bala.id, fee_ids: [fees[0].id] });
  assert.strictEqual(p2.receipt, null);
});

test('Minit: tindakan bertarikh menjadi acara & dibawa ke minit seterusnya', async () => {
  const { api } = setup();
  await api.call('license.startTrial');
  const { id: rid } = await api.call('roles.add', { cat: 'tugas', name: 'Ketua Panitia', post: null });
  const draft = await api.call('minutes.new', { role_id: rid });
  assert.strictEqual(draft.bil, '1/2026');
  draft.data.items = [{ t: 'Semak soalan UASA', d: 'Siap sebelum 10 Nov', who: 'Cikgu Lee', due: '2026-11-10', remind: true, done: false }];
  const { id } = await api.call('minutes.save', { ...draft, status: 'Disahkan' });
  const ev = await api.call('events.list', {});
  assert.ok(ev.some((e) => e.source === `minit:${id}` && e.date === '2026-11-10'));
  const next = await api.call('minutes.new', { role_id: rid });
  assert.strictEqual(next.bil, '2/2026');
  assert.strictEqual(next.data.carry[0].t, 'Semak soalan UASA');
});

test('Peringatan: acara esok menjana peringatan sekali sahaja', async () => {
  const { api } = setup({ clock: new Date('2026-11-02T08:00:00').getTime() });
  await api.call('license.startTrial');
  await api.call('events.add', { title: 'Mesyuarat Panitia Sains', type: 'Mesyuarat', date: '2026-11-03', time: '14:30', remind_days: 1 });
  const a = await api.call('reminders.tick');
  const b = await api.call('reminders.tick');
  assert.strictEqual(a.length, 1); assert.strictEqual(b.length, 0);
  assert.match(a[0].title, /esok/);
});

test('Tetapan waktu: sah, slot dialih ikut kunci, hari khas, hari persekolahan', async () => {
  const { api } = setup();
  await api.call('license.startTrial');
  await api.call('subjects.add', { name: 'Sains', code: 'SN', color: '#141414' });
  const sid = (await api.call('subjects.list'))[0].id;
  await api.call('timetable.set', { day: 1, period: 0, subject_id: sid });   // Waktu 1
  await api.call('timetable.set', { day: 1, period: 3, subject_id: sid });   // Waktu 3 (selepas rehat)
  await api.call('timetable.set', { day: 5, period: 6, label: 'Perhimpunan' }); // Waktu 6 Jumaat
  let g = await api.call('timetable.get');
  // Masa bertindih ditolak
  const bad = g.periods.map((p) => ({ ...p })); bad[1].t = '08:30';
  await assert.rejects(api.call('timetable.config', { days: g.days, periods: bad }), /bertindih/);
  // Sisip waktu baharu di awal: Waktu 1 lama mesti beralih ke indeks 1
  const ins = [{ k: 'baru', n: 'Waktu 0', t: '07:15', e: '07:45' }, ...g.periods];
  const dry = await api.call('timetable.config', { days: g.days, periods: ins, dryRun: true });
  assert.equal(dry.removed, 0); assert.equal(dry.moved, 3);
  await api.call('timetable.config', { days: g.days, periods: ins });
  g = await api.call('timetable.get');
  const at = (d, p) => g.slots.find((s) => s.day === d && s.period === p);
  assert.equal(at(1, 1).subject, 'Sains'); assert.equal(at(1, 4).subject, 'Sains'); assert.ok(!at(1, 0));
  // Jumaat lebih pendek (4 waktu pertama sahaja) → Perhimpunan (waktu 6) dibuang
  const fri = g.periods.slice(0, 4);
  const d2 = await api.call('timetable.config', { days: g.days, periods: g.periods, special: { 5: fri }, dryRun: true });
  assert.equal(d2.removed, 1);
  await api.call('timetable.config', { days: g.days, periods: g.periods, special: { 5: fri } });
  g = await api.call('timetable.get');
  assert.equal(g.special[5].length, 4);
  await assert.rejects(api.call('timetable.set', { day: 5, period: 6, label: 'X' }), /tiada dalam tetapan/);
  // Ahad–Khamis: Jumaat bukan lagi hari sekolah
  await api.call('timetable.config', { days: [0, 1, 2, 3, 4], periods: g.periods });
  g = await api.call('timetable.get');
  assert.deepEqual(g.days, [0, 1, 2, 3, 4]); assert.deepEqual(g.special, {});
  assert.equal(g.slots.filter((s) => s.day === 1).length, 2);
});

test('Mesej pembangun: baharu dikesan, dikemas kini, ditarik balik', async () => {
  const { api } = setup();
  await api.call('license.startTrial');
  let f = await api.call('messages.store', { items: [{ id: 'm1', title: 'A', body: 'x' }, { id: 'm2', title: 'B' }], replace: true });
  assert.equal(f.length, 2);
  await api.call('messages.read', { id: 'm1' });
  f = await api.call('messages.store', { items: [{ id: 'm1', title: 'A2', body: 'y' }], replace: true });
  assert.equal(f.length, 0);
  const l = await api.call('messages.list');
  assert.equal(l.length, 1); assert.equal(l[0].title, 'A2'); assert.equal(l[0].read, 1);
});

test('Lesen dalam talian: digunakan di komputer lain → amaran 7 hari → dikunci; key baharu memulihkan', async () => {
  const db = open(':memory:');
  let t = new Date('2026-11-04T09:00:00').getTime();
  let reply = { ok: true, pkg: 'advance' };
  const fetchImpl = async () => ({ json: async () => reply });
  const L = new LicenseService({ db, now: () => t, serviceUrl: 'http://x/api/lesen.php', fetchImpl });
  assert.equal((await L.activate(makeKey(9, 'A'), { name: 'Cikgu' })).ok, true);
  reply = { ok: false, reason: 'digunakan' };
  assert.equal((await L.activate(makeKey(10, 'A'), {})).reason, 'digunakan');
  let s = await L.silentCheck();
  assert.equal(s.mode, 'active'); assert.equal(s.invalidReason, 'digunakan'); assert.equal(s.graceDaysLeft, 7);
  reply = { ok: false, reason: 'ralat-pelayan' }; t += 864e5;
  s = await L.silentCheck(); assert.equal(s.graceDaysLeft, 6, 'ralat pelayan tidak menetapkan semula / memanjangkan');
  t += 7 * 864e5; s = L.status(); assert.equal(s.mode, 'invalid'); assert.equal(s.can.app, false);
  reply = { ok: true, pkg: 'advance' };
  assert.equal((await L.activate(makeKey(11, 'A'), {})).ok, true);
  s = L.status(); assert.equal(s.mode, 'active'); assert.equal(s.invalidReason, null); assert.equal(s.can.app, true);
});

test('Murid pukal: pindah ke kelas lain & padam (nama tersalah kelas)', async () => {
  const { api } = setup();
  await api.call('license.startTrial');
  const a = (await api.call('classes.add', { name: '4 Bestari' })).id;
  const b = (await api.call('classes.add', { name: '5 Cemerlang' })).id;
  await api.call('students.import', { class_id: a, rows: ['Ali', 'Badrul', 'Chong', 'Dina', 'Ema'].map((name) => ({ name })) });
  await api.call('students.add', { class_id: b, name: 'Farah' });
  await api.call('students.add', { class_id: b, name: 'Dina' });
  const L = await api.call('students.list', { class_id: a });
  const id = (n) => L.find((s) => s.name === n).id;
  await api.call('stars.give', { student_ids: [id('Chong')], category: 'Akademik', count: 2 });
  // pindah: Chong & Dina ke 5 Cemerlang — Dina sudah ada di sana → dilangkau
  const m = await api.call('students.moveMany', { ids: [id('Chong'), id('Dina')], class_id: b });
  assert.strictEqual(m.moved, 1); assert.deepStrictEqual(m.skipped, ['Dina']);
  const B = await api.call('students.list', { class_id: b });
  const chong = B.find((s) => s.name === 'Chong');
  assert.strictEqual(chong.no, 3, 'nombor seterusnya dalam kelas baharu');
  assert.match(chong.matric, /-03$/);
  // impak & padam
  const imp = await api.call('students.impact', { ids: [id('Ali'), id('Badrul'), chong.id] });
  assert.strictEqual(imp.n, 3); assert.strictEqual(chong.stars, 2, 'bintang ikut pindah'); assert.strictEqual(imp.withData, 1); assert.strictEqual(imp.stars, 1);
  const r = await api.call('students.removeMany', { ids: [id('Ali'), id('Badrul')] });
  assert.deepStrictEqual(r, { deleted: 2, deactivated: 0 });
  const A = await api.call('students.list', { class_id: a });
  assert.deepStrictEqual(A.map((s) => s.name), ['Dina', 'Ema']);
  // nama yang dipadam boleh diimport semula
  const again = await api.call('students.import', { class_id: a, rows: [{ name: 'Ali' }] });
  assert.strictEqual(again.added, 1);
  await assert.rejects(api.call('students.removeMany', { ids: [] }), /Tiada murid/);
});

test('Peperiksaan: tukar bilangan soalan sebelum ada keputusan; padam peperiksaan', async () => {
  const { api } = setup();
  await api.call('license.startTrial');
  const c = (await api.call('classes.add', { name: '4 Bestari' })).id;
  const { id } = await api.call('exams.add', { name: 'Ujian Okt', class_id: c, questions: 40, options: 5 });
  await api.call('exams.setKey', { id, key: Array.from({ length: 40 }, (_, i) => 'ABCDE'[i % 5]) });
  // 40 A–E → 20 A–D: skema dipotong, jawapan 'E' dikosongkan
  const e = await api.call('exams.update', { id, questions: 20, options: 4 });
  assert.strictEqual(e.questions, 20); assert.strictEqual(e.options, 4);
  assert.strictEqual(e.answer_key.length, 20);
  assert.deepStrictEqual(e.answer_key.slice(0, 5), ['A', 'B', 'C', 'D', null]);
  await assert.rejects(api.call('exams.update', { id, questions: 30 }), /20, 40 atau 60/);
  // selepas ada keputusan → dikunci
  const s = (await api.call('students.add', { class_id: c, name: 'Ali' })).id;
  await api.call('exams.setManual', { exam_id: id, student_id: s, score: 15 });
  await assert.rejects(api.call('exams.update', { id, questions: 60 }), /sudah ada 1 keputusan/);
  await api.call('exams.update', { id, name: 'Ujian Okt (Pindaan)' }); // butiran lain masih boleh diubah
  assert.strictEqual((await api.call('exams.get', { id })).name, 'Ujian Okt (Pindaan)');
  const r = await api.call('exams.remove', { id });
  assert.strictEqual(r.removed, 1);
  assert.strictEqual((await api.call('exams.list')).length, 0);
});

test('Jenis peperiksaan & isi markah terus (% / TP)', async () => {
  const { api } = setup();
  await api.call('license.startTrial');
  const types = await api.call('examTypes.list');
  assert.deepStrictEqual(types.map((t) => t.name), ['Ujian', 'PPT', 'UASA', 'Kuiz', 'Latihan']);
  assert.ok(types.every((t) => t.mark_type === 'pct'));
  const { id: tid } = await api.call('examTypes.add', { name: 'Pentaksiran Lisan', mark_type: 'tp' });
  await assert.rejects(api.call('examTypes.add', { name: 'uasa' }), /sudah wujud/);
  const c = (await api.call('classes.add', { name: '4 Bestari' })).id;
  const sb = (await api.call('subjects.add', { name: 'Sains' })).id;
  const [a, b] = [(await api.call('students.add', { class_id: c, name: 'Ali' })).id, (await api.call('students.add', { class_id: c, name: 'Badrul' })).id];
  // UASA: markah % diisi terus
  const u = (await api.call('exams.add', { name: 'UASA 2026', kind: 'UASA', class_id: c, subject_id: sb, method: 'manual' })).id;
  const ue = await api.call('exams.get', { id: u });
  assert.strictEqual(ue.method, 'manual'); assert.strictEqual(ue.mark_type, 'pct');
  await api.call('exams.setMark', { exam_id: u, student_id: a, value: '88,5' });
  await api.call('exams.setMark', { exam_id: u, student_id: b, value: 35 });
  await assert.rejects(api.call('exams.setMark', { exam_id: u, student_id: a, value: 120 }), /0 dan 100/);
  const list = await api.call('exams.list');
  assert.strictEqual(list.find((x) => x.id === u).avg, 61.8);
  // skema tidak mengubah markah isi terus
  await api.call('exams.setKey', { id: u, key: Array(40).fill('A') });
  assert.strictEqual((await api.call('exams.results', { id: u })).rows[0].result.percent, 88.5);
  // Analisis Sasaran membaca UASA %
  const g = await api.call('targets.grid', { class_id: c, subject_id: sb });
  assert.strictEqual(g.rows.find((r) => r.id === a).ar2, 88.5);
  // Jenis TP: sentiasa isi terus, 1–6
  const l = (await api.call('exams.add', { name: 'Lisan Tema 3', kind: 'Pentaksiran Lisan', class_id: c, method: 'omr' })).id;
  const le = await api.call('exams.get', { id: l });
  assert.strictEqual(le.mark_type, 'tp'); assert.strictEqual(le.method, 'manual');
  await assert.rejects(api.call('exams.setMark', { exam_id: l, student_id: a, value: 7 }), /1 hingga 6/);
  const bulk = await api.call('exams.setMarks', { exam_id: l, items: [{ student_id: a, value: 5 }, { student_id: b, value: 'x' }] });
  assert.strictEqual(bulk.saved, 1); assert.strictEqual(bulk.bad.length, 1);
  assert.strictEqual((await api.call('exams.list')).find((x) => x.id === l).avg_score, 5);
  await api.call('exams.setMark', { exam_id: l, student_id: a, value: '' });
  assert.strictEqual((await api.call('exams.get', { id: l })).results, 0);
  // OMR tidak boleh diisi dengan setMark
  const o = (await api.call('exams.add', { name: 'Ujian Okt', kind: 'Ujian', class_id: c })).id;
  await assert.rejects(api.call('exams.setMark', { exam_id: o, student_id: a, value: 50 }), /borang OMR/);
  // tukar cara markah sebelum ada keputusan; nama jenis ditukar → peperiksaan ikut
  await api.call('exams.update', { id: o, method: 'manual' });
  assert.strictEqual((await api.call('exams.get', { id: o })).method, 'manual');
  await assert.rejects(api.call('exams.update', { id: u, mark_type: 'tp' }), /sudah ada 2 keputusan/);
  await api.call('examTypes.update', { id: tid, name: 'Lisan' });
  assert.strictEqual((await api.call('exams.get', { id: l })).kind, 'Lisan');
});

test('Kelas Saya: penerima bantuan (RMT/BAP/SPBT) — hanya guru kelas', async () => {
  const { api } = setup();
  await api.call('license.startTrial');
  const c = (await api.call('classes.add', { name: '4 Bestari' })).id;
  const other = (await api.call('classes.add', { name: '5 Cemerlang' })).id;
  const [a, b, x] = [(await api.call('students.add', { class_id: c, name: 'Ali' })).id, (await api.call('students.add', { class_id: c, name: 'Badrul' })).id, (await api.call('students.add', { class_id: other, name: 'Chong' })).id];
  await assert.rejects(api.call('aid.grid', { class_id: c }), /guru kelas/);
  await api.call('roles.add', { cat: 'tugas', name: 'Guru Kelas', class_id: c });
  let g = await api.call('aid.save', { class_id: c, aids: [{ name: 'RMT' }, { name: 'BAP', amount: 150 }, { name: 'SPBT (Buku Teks)' }] });
  const [rmt, bap, spbt] = g.aids;
  await api.call('aid.set', { class_id: c, aid_id: bap.id, student_id: a, on: true });
  await api.call('aid.set', { class_id: c, aid_id: bap.id, student_id: a, received: true });
  await api.call('aid.set', { class_id: c, aid_id: rmt.id, student_id: b, on: true });
  await api.call('aid.setAll', { class_id: c, aid_id: spbt.id, on: true });
  await assert.rejects(api.call('aid.set', { class_id: c, aid_id: rmt.id, student_id: x, on: true }), /bukan dalam kelas/);
  g = await api.call('aid.grid', { class_id: c });
  assert.deepStrictEqual(g.aids.map((t) => [t.name, t.count, t.received, t.total]), [['RMT', 1, 0, 0], ['BAP', 1, 1, 150], ['SPBT (Buku Teks)', 2, 0, 0]]);
  assert.strictEqual(g.any, 2);
  await api.call('aid.set', { class_id: c, aid_id: bap.id, student_id: a, on: false });
  // buang jenis → rekod penerima dipadam
  g = await api.call('aid.save', { class_id: c, aids: g.aids.filter((t) => t.name !== 'RMT') });
  assert.deepStrictEqual(g.aids.map((t) => t.name), ['BAP', 'SPBT (Buku Teks)']);
  assert.strictEqual(g.aids[0].count, 0);
});

test('PBD: tarikh & sejarah TP direkod automatik', async () => {
  const { api, db } = setup();
  await api.call('license.startTrial');
  const c = (await api.call('classes.add', { name: '4 Bestari' })).id;
  const sb = (await api.call('subjects.add', { name: 'Sains' })).id;
  const a = (await api.call('students.add', { class_id: c, name: 'Ali' })).id;
  await api.call('pbd.set', { student_id: a, subject_id: sb, tp: 2 });
  db.prepare("UPDATE pbd_history SET at='2026-01-06 02:00:00'").run();
  await api.call('pbd.set', { student_id: a, subject_id: sb, tp: 2 }); // TP sama — tiada rekod baharu
  await api.call('pbd.set', { student_id: a, subject_id: sb, tp: 4 });
  await api.call('pbd.set', { student_id: a, subject_id: sb, tp: 5, term: 'Akhir Tahun' });
  const h = await api.call('pbd.history', { student_id: a, subject_id: sb });
  assert.deepStrictEqual(h.map((x) => x.tp), [4, 2]);
  const g = await api.call('pbd.grid', { class_id: c, subject_id: sb, term: 'Semasa' });
  assert.strictEqual(g.rows[0].tp, 4); assert.strictEqual(g.rows[0].hist, 2); assert.ok(g.rows[0].given_at);
  const ex = await api.call('pbd.exportRows', { class_id: c, subject_id: sb, term: 'Semasa' });
  assert.deepStrictEqual(Object.keys(ex[0]), ['Bil', 'Nama', 'TP', 'Tarikh TP diberi']);
  assert.match(ex[0]['Tarikh TP diberi'], /^\d{1,2} \w{3} \d{4}$/);
  const p = await api.call('students.get', { id: a });
  assert.deepStrictEqual(p.pbdHist.map((x) => x.tp), [2, 4]);
  await api.call('pbd.set', { student_id: a, subject_id: sb, tp: null });
  assert.strictEqual((await api.call('pbd.history', { student_id: a, subject_id: sb }))[0].tp, null);
});

test('PAJSK: pemarkahan ikut Garis Panduan SR & skor kelas', async () => {
  const PJ = require('../src/core/pajsk');
  // contoh: Pengerusi 10, negeri jenis I 14, komitmen 3+3+2+2=10, peserta 10, 12 sesi 40, johan negeri 14 = 98
  assert.deepStrictEqual(PJ.score({ jaw: 10, lvl: 3, typ: 0, kom: [0, 1, 2, 3, 4], khid: 10, sesi: 12, plvl: 3, pos: 0 }), { jaw: 10, lib: 14, kom: 10, khid: 10, had: 40, pen: 14, tot: 98 });
  assert.strictEqual(PJ.score({ sesi: 11 }).had, 36.63);
  assert.strictEqual(PJ.score({ jaw: 99, kom: [99] }).tot, 0, 'nilai tidak sah diabaikan');
  assert.deepStrictEqual(PJ.total([98, 60, 40], 7), { skor: 86, markah: 78.18, gred: 'B', dropped: 2 });
  assert.strictEqual(PJ.extraBest([0, 0, 3, 12, 9]).best, 10);
  const { api } = setup();
  await api.call('license.startTrial');
  const c = (await api.call('classes.add', { name: '4 Bestari' })).id;
  const a = (await api.call('students.add', { class_id: c, name: 'Ali' })).id;
  await assert.rejects(api.call('pajsk.grid', { class_id: c }), /guru kelas/);
  await api.call('roles.add', { cat: 'tugas', name: 'Guru Kelas', class_id: c });
  await assert.rejects(api.call('pajsk.saveAct', { class_id: c, student_id: a, cat: 0, entry: {} }), /Nama aktiviti/);
  await api.call('pajsk.saveAct', { class_id: c, student_id: a, cat: 0, entry: { activity: 'Kelab Sains', jaw: 4, sesi: 12, khid: 10, kom: [5, 6] } });
  await api.call('pajsk.saveAct', { class_id: c, student_id: a, cat: 1, entry: { activity: 'Pengakap', jaw: 10, lvl: 3, typ: 0, kom: [0, 1, 2, 3], khid: 10, sesi: 12, plvl: 3, pos: 0 } });
  await api.call('pajsk.saveAct', { class_id: c, student_id: a, cat: 2, entry: { activity: 'Bola Sepak', jaw: 2, sesi: 6 } });
  await api.call('pajsk.saveExtra', { class_id: c, student_id: a, values: [0, 0, 2, 7, 0] });
  await api.call('pajsk.setSegak', { class_id: c, student_id: a, gred: 'B' });
  const g = await api.call('pajsk.grid', { class_id: c });
  const r = g.rows[0];
  assert.deepStrictEqual(r.cells.map((x) => x.tot), [58, 98, 21.98]);
  assert.deepStrictEqual(r.result, { skor: 85, markah: 77.27, gred: 'B', dropped: 2 });
  assert.strictEqual(r.extra.best, 7); assert.strictEqual(r.segak, 'B'); assert.strictEqual(g.done, 1);
  const ex = await api.call('pajsk.exportRows', { class_id: c });
  assert.strictEqual(ex[0]['Markah (/100)'], 77.27);
});

test('Surat JPN/PPD: snap halaman → PDF, muat naik PDF, peringatan tarikh tindakan, padam', async () => {
  const { api, db } = setup();
  await api.call('license.startTrial');
  const { id: rid } = await api.call('roles.add', { cat: 'persatuan', name: 'Persatuan Sains & Matematik', post: 'Penasihat' });
  const jpeg = require('jpeg-js');
  const w = 600, h = 800, px = Buffer.alloc(w * h * 4, 200); for (let i = 3; i < px.length; i += 4) px[i] = 255;
  const photo = jpeg.encode({ width: w, height: h, data: px }, 85).data;
  // dua halaman daripada telefon, satu dipusing, kemudian disusun semula
  await api.call('letters.snapPage', { token: 'tokenUjian1', image: photo });
  assert.deepStrictEqual(await api.call('letters.snapPage', { token: 'tokenUjian1', image: photo }), { n: 2 });
  await api.call('letters.snapEdit', { token: 'tokenUjian1', i: 1, op: 'rotate' });
  await api.call('letters.snapEdit', { token: 'tokenUjian1', i: 1, op: 'up' });
  const thumbs = await api.call('letters.snapPages', { token: 'tokenUjian1' });
  assert.strictEqual(thumbs.length, 2); assert.match(thumbs[0].thumb, /^data:image\/jpeg;base64,/);
  await assert.rejects(api.call('letters.add', { role_id: rid, title: '', token: 'tokenUjian1' }), /Perkara/);
  const l = await api.call('letters.add', { role_id: rid, title: 'Pertandingan Robotik Peringkat Daerah', sender: 'PPD', ref: 'PPD.600-1/4 (18)', letter_date: '2026-11-01', due_date: '2026-11-20', token: 'tokenUjian1' });
  assert.strictEqual(l.pages, 2); assert.strictEqual(l.source, 'snap'); assert.ok(l.exists); assert.ok(l.thumb);
  assert.strictEqual(l.name, '2026-11-01 PPD Pertandingan Robotik Peringkat Daerah.pdf');
  const f = await api.call('letters.file', { id: l.id });
  const pdf = Buffer.from(f.base64, 'base64');
  assert.strictEqual(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.strictEqual(require('../src/core/letters').pdfInfo(pdf).pages, 2);
  assert.ok(/\/Width 800 \/Height 600/.test(pdf.toString('latin1')), 'halaman dipusing menjadi landskap');
  // sesi snap dibersihkan selepas disimpan
  assert.deepStrictEqual(await api.call('letters.snapPages', { token: 'tokenUjian1' }), []);
  // peringatan 3 hari sebelum tarikh tindakan
  const ev = db.prepare('SELECT * FROM events WHERE source=?').get(`surat:${l.id}`);
  assert.strictEqual(ev.date, '2026-11-20'); assert.strictEqual(ev.remind_days, 3); assert.match(ev.title, /Surat PPD: Pertandingan Robotik/);
  // PDF dimuat naik
  await assert.rejects(api.call('letters.add', { role_id: rid, title: 'X', pdf: Buffer.from('bukan pdf').toString('base64') }), /bukan PDF/);
  const p2 = await api.call('letters.add', { role_id: rid, title: 'Garis Panduan Kelab', sender: 'KPM', pdf: pdf.toString('base64'), remind: false, due_date: '2026-12-01' });
  assert.strictEqual(p2.source, 'pdf'); assert.strictEqual(p2.pages, 2);
  assert.strictEqual(db.prepare('SELECT COUNT(*) n FROM events WHERE source=?').get(`surat:${p2.id}`).n, 0);
  const list = await api.call('letters.list', { role_id: rid });
  assert.deepStrictEqual(list.map((x) => x.title), ['Garis Panduan Kelab', 'Pertandingan Robotik Peringkat Daerah']);
  assert.strictEqual((await api.call('roles.detail', { id: rid })).letters, 2);
  // ubah: buang tarikh tindakan → peringatan dipadam
  const u = await api.call('letters.update', { id: l.id, due_date: '' });
  assert.strictEqual(u.due_date, null);
  assert.strictEqual(db.prepare('SELECT COUNT(*) n FROM events WHERE source=?').get(`surat:${l.id}`).n, 0);
  // Drive: maklumat folder & tanda disalin
  const di = await api.call('letters.driveInfo', { id: l.id });
  assert.strictEqual(di.folder, 'Surat Rasmi/Persatuan Sains & Matematik');
  await api.call('letters.setDrive', { id: l.id, name: di.name });
  assert.ok((await api.call('letters.list', { role_id: rid })).find((x) => x.id === l.id).drive_at);
  // padam
  const file = di.path;
  await api.call('letters.remove', { id: l.id });
  assert.strictEqual(fs.existsSync(file), false);
  assert.strictEqual((await api.call('letters.list', { role_id: rid })).length, 1);
});

test('Sasaran TP (Tahap 1): mod automatik ikut kelas, OTR/ETR dalam TP, status, TOV daripada PBD sesi lepas & peperiksaan TP', async () => {
  const { api } = setup();
  await api.call('license.startTrial');
  const STP = require('../src/core/sasaran-tp');
  // logik asas
  assert.deepStrictEqual((({ otr1, otr2, etr }) => ({ otr1, otr2, etr }))(STP.plan({ tov: 2, rise: 2 })), { otr1: 3, otr2: 4, etr: 4 });
  assert.strictEqual(STP.plan({ tov: 1, rise: 1, min3: true }).etr, 3, 'minimum TP3');
  assert.strictEqual(STP.plan({ tov: 1, rise: 1, min3: false }).etr, 2);
  assert.deepStrictEqual((({ otr1, otr2, etr }) => ({ otr1, otr2, etr }))(STP.plan({ tov: 6, rise: 2 })), { otr1: 6, otr2: 6, etr: 6 });
  assert.strictEqual(STP.plan({ tov: 3, ar1: 5, rise: 1 }).status, 'Melepasi');
  assert.strictEqual(STP.plan({ tov: 3, ar1: 4, rise: 1 }).status, 'Capai');
  assert.strictEqual(STP.plan({ tov: 4, ar1: 4, rise: 2 }).status, 'Hampir');
  assert.strictEqual(STP.plan({ tov: 2, ar1: 2, rise: 1 }).status, 'Perlu intervensi', 'TP1–2 tanpa melepasi');
  assert.strictEqual(STP.plan({ tov: 4, ar1: 4, ar2: 4, rise: 2 }).status, 'Perlu intervensi', 'AR2 dibanding ETR, kurang 2 TP');

  // sesi 2026: kelas 1 Arif, PBD Akhir Tahun
  const { id: c1 } = await api.call('classes.add', { name: '1 Arif' });
  const { id: sub } = await api.call('subjects.add', { name: 'Bahasa Melayu', class_ids: [c1] });
  const a = await api.call('students.add', { class_id: c1, name: 'Adam' });
  const b = await api.call('students.add', { class_id: c1, name: 'Batrisya' });
  await api.call('pbd.set', { student_id: a.id, subject_id: sub, tp: 2, term: 'Akhir Tahun' });
  await api.call('pbd.set', { student_id: b.id, subject_id: sub, tp: 5, term: 'Akhir Tahun' });
  // naik kelas → 2 Arif (sesi baharu)
  const yr = (await api.call('promote.preview'))[0].session_year;
  await api.call('promote.run', { mapping: [{ from: c1, to: '2 Arif' }], newYear: yr + 1 });
  const c2 = (await api.call('classes.list')).find((c) => c.name === '2 Arif').id;
  const { id: c4 } = await api.call('classes.add', { name: '4 Bestari' });
  assert.strictEqual((await api.call('targets.settings', { class_id: c2, subject_id: sub })).mode, 'tp', 'Tahap 1 → TP');
  assert.strictEqual((await api.call('targets.settings', { class_id: c4, subject_id: sub })).mode, 'pct', 'Tahap 2 → peratus');

  const src = await api.call('targets.tpSources', { class_id: c2, subject_id: sub });
  assert.strictEqual(src.find((s) => s.id === 'pbd-lepas').n, 2);
  assert.strictEqual(await api.call('targets.importTovTp', { class_id: c2, subject_id: sub, source: 'pbd-lepas' }), 2);
  let g = await api.call('targets.gridTp', { class_id: c2, subject_id: sub });
  const ra = g.rows.find((r) => r.name === 'Adam'), rb = g.rows.find((r) => r.name === 'Batrisya');
  assert.deepStrictEqual([ra.tov, ra.otr1, ra.otr2, ra.etr], [2, 3, 3, 3], 'TOV2 +1 → ETR3');
  assert.deepStrictEqual([rb.tov, rb.etr], [5, 6]);
  assert.strictEqual(g.master.tov, 50); assert.strictEqual(g.master.etr, 100);
  assert.deepStrictEqual(g.hc.tov, [0, 1, 0, 0, 1, 0]);

  // AR1 daripada PBD Pertengahan Tahun (sesi semasa)
  await api.call('pbd.set', { student_id: ra.id, subject_id: sub, tp: 2, term: 'Pertengahan Tahun' });
  await api.call('pbd.set', { student_id: rb.id, subject_id: sub, tp: 6, term: 'Pertengahan Tahun' });
  g = await api.call('targets.gridTp', { class_id: c2, subject_id: sub });
  assert.strictEqual(g.rows.find((r) => r.id === ra.id).status, 'Perlu intervensi');
  assert.strictEqual(g.rows.find((r) => r.id === rb.id).status, 'Capai', 'TOV5 → OTR1 TP6, AR1 TP6');
  assert.strictEqual(g.intervention.length, 1);

  // tetapan: +2 TP, ETR manual, set semula
  await api.call('targets.setSettings', { class_id: c2, subject_id: sub, rise_tp: 2 });
  g = await api.call('targets.gridTp', { class_id: c2, subject_id: sub });
  assert.strictEqual(g.rows.find((r) => r.id === ra.id).etr, 4);
  await api.call('targets.setTp', { student_id: ra.id, subject_id: sub, field: 'etr', value: 5 });
  g = await api.call('targets.gridTp', { class_id: c2, subject_id: sub });
  const m = g.rows.find((r) => r.id === ra.id);
  assert.deepStrictEqual([m.etr, m.manual.etr, m.otr1, m.otr2], [5, true, 3, 4]);
  await assert.rejects(api.call('targets.setTp', { student_id: ra.id, subject_id: sub, field: 'etr', value: 7 }), /1 hingga 6/);
  await api.call('targets.resetTp', { class_id: c2, subject_id: sub });
  assert.strictEqual((await api.call('targets.gridTp', { class_id: c2, subject_id: sub })).rows.find((r) => r.id === ra.id).etr, 4);
  // tukar ukuran secara manual & kembali ke automatik
  assert.strictEqual((await api.call('targets.setSettings', { class_id: c2, subject_id: sub, mode: 'pct' })).mode, 'pct');
  assert.strictEqual((await api.call('targets.setSettings', { class_id: c2, subject_id: sub, mode: 'auto' })).mode, 'tp');

  // TOV daripada peperiksaan berjenis TP
  const ex = await api.call('exams.add', { name: 'Pentaksiran Awal Tahun', kind: 'Ujian', subject_id: sub, class_id: c2, mark_type: 'tp' });
  await api.call('exams.setMark', { exam_id: ex.id, student_id: ra.id, value: 3 });
  assert.strictEqual(await api.call('targets.importTovTp', { class_id: c2, subject_id: sub, source: `exam:${ex.id}` }), 1);
  assert.strictEqual((await api.call('targets.gridTp', { class_id: c2, subject_id: sub })).rows.find((r) => r.id === ra.id).tov, 3);
  const exp = await api.call('targets.exportTp', { class_id: c2, subject_id: sub });
  assert.strictEqual(exp.murid[0].TOV, 'TP3'); assert.strictEqual(exp.headcount.length, 4);
});

test('Pemulihan: semua guru boleh menanda (tanpa Guru Kelas), tanda pukal, tugas Guru Pemulihan & senarai merentas kelas', async () => {
  const { api } = setup();
  await api.call('license.startTrial');
  const { id: c1 } = await api.call('classes.add', { name: '1 Arif' });
  const { id: c2 } = await api.call('classes.add', { name: '2 Arif' });
  const { id: c4 } = await api.call('classes.add', { name: '4 Bestari' });
  const { id: bm } = await api.call('subjects.add', { name: 'Bahasa Melayu', class_ids: [c1, c2, c4] });
  const a = await api.call('students.add', { class_id: c1, name: 'Aqil' });
  const b = await api.call('students.add', { class_id: c2, name: 'Batrisya' });
  const c = await api.call('students.add', { class_id: c2, name: 'Chong' });
  const d = await api.call('students.add', { class_id: c4, name: 'Darshan' });
  // tiada tugas Guru Kelas — masih boleh menanda
  await api.call('students.setRemedial', { id: a.id, remedial: 'BM', note: 'Huruf vokal' });
  await assert.rejects(api.call('students.setRemedial', { id: a.id, remedial: 'Sains' }), /BM, Matematik/);
  assert.strictEqual(await api.call('students.setRemedialMany', { ids: [b.id, c.id], remedial: 'Matematik' }), 2);
  await api.call('students.setRemedial', { id: d.id, remedial: 'Kedua-dua' });
  const l2 = await api.call('students.list', { class_id: c2 });
  assert.deepStrictEqual(l2.map((s) => s.remedial), ['Matematik', 'Matematik']);
  // buang tanda → catatan juga dibuang
  await api.call('students.setRemedialMany', { ids: [c.id], remedial: null });
  assert.strictEqual((await api.call('students.list', { class_id: c2 })).find((s) => s.id === c.id).remedial, null);
  // tanpa tugas: senarai semua kelas
  let r = await api.call('remedial.list');
  assert.strictEqual(r.role, null); assert.strictEqual(r.count.all, 3);
  // tugas Guru Pemulihan BM, kelas 1 & 2 Arif sahaja
  await api.call('roles.add', { cat: 'tugas', name: 'Guru Pemulihan', post: 'BM', class_ids: [c1, c2] });
  await api.call('pbd.set', { student_id: a.id, subject_id: bm, tp: 1, term: 'Semasa' });
  await api.call('pbd.set', { student_id: a.id, subject_id: bm, tp: 2, term: 'Pertengahan Tahun' });
  r = await api.call('remedial.list');
  assert.strictEqual(r.role.post, 'BM'); assert.deepStrictEqual(r.classes.map((x) => x.name), ['1 Arif', '2 Arif']);
  assert.deepStrictEqual(r.rows.map((x) => x.name), ['Aqil'], 'bidang BM sahaja; murid Matematik & kelas lain tidak termasuk');
  assert.strictEqual(r.rows[0].tpBM, 2, 'TP terkini: Pertengahan Tahun mengatasi Semasa');
  assert.strictEqual((await api.call('remedial.list', { class_id: c2 })).rows.length, 0);
  // tukar kelas yang dijaga
  const role = await api.call('remedial.role');
  await api.call('roles.update', { id: role.id, class_ids: [c4] });
  assert.deepStrictEqual((await api.call('remedial.list')).rows.map((x) => x.name), ['Darshan']);
});

test('Urus kelas & murid: namakan semula, keluarkan/pulihkan/padam kekal, padam kelas (pindah / beserta murid)', async () => {
  const { api, db } = setup();
  await api.call('license.startTrial');
  const { id: c1 } = await api.call('classes.add', { name: '4 Bestari' });
  const { id: c2 } = await api.call('classes.add', { name: '4 Dinamik' });
  const a = await api.call('students.add', { class_id: c1, name: 'Aisyah' });
  const b = await api.call('students.add', { class_id: c1, name: 'Badrul' });
  const c = await api.call('students.add', { class_id: c1, name: 'Chandran' });
  // namakan semula: kod & matrik dikemas kini, nombor kekal, nama pendua ditolak
  await assert.rejects(api.call('classes.rename', { id: c1, name: '4 Dinamik' }), /sudah wujud/);
  await api.call('classes.rename', { id: c1, name: '4 Cemerlang' });
  let l = await api.call('students.list', { class_id: c1 });
  assert.deepStrictEqual(l.map((s) => s.no), [1, 2, 3]);
  assert.ok(l.every((s) => s.matric.includes('4C')), l.map((s) => s.matric).join());
  // keluarkan → senarai dikeluarkan → pulihkan
  await api.call('students.remove', { id: b.id });
  let rem = await api.call('students.removed', { class_id: c1 });
  assert.deepStrictEqual(rem.map((r) => r.name), ['Badrul']); assert.ok(rem[0].removed_at);
  await api.call('students.restore', { id: b.id });
  assert.strictEqual((await api.call('students.list', { class_id: c1 })).length, 3);
  // padam kekal (nama tersalah masuk); murid ada resit tidak boleh dipadam kekal
  await api.call('students.remove', { id: c.id });
  assert.strictEqual(await api.call('students.purge', { id: c.id }), true);
  assert.strictEqual((await api.call('students.removed', { class_id: c1 })).length, 0);
  // padam kelas: pindah semua murid ke 4 Dinamik
  await api.call('stars.give', { student_ids: [a.id], category: 'Disiplin', count: 2 });
  const im = await api.call('classes.impact', { id: c1 });
  assert.strictEqual(im.n, 2); assert.strictEqual(im.stars, 2);
  await assert.rejects(api.call('classes.remove', { id: c1 }), /masih mempunyai murid/);
  const r = await api.call('classes.remove', { id: c1, mode: 'move', to: c2 });
  assert.strictEqual(r.moved, 2); assert.ok(r.backup && fs.existsSync(r.backup), 'sandaran automatik');
  assert.ok(!(await api.call('classes.list')).some((x) => x.id === c1));
  const l2 = await api.call('students.list', { class_id: c2 });
  assert.deepStrictEqual(l2.map((s) => s.name), ['Aisyah', 'Badrul']);
  assert.strictEqual((await api.call('students.get', { id: a.id })).starTotal, 2, 'bintang ikut murid');
  // padam kelas beserta murid: perlu taip nama; murid ada resit dikeluarkan sahaja & kelas diarkibkan
  db.prepare("INSERT INTO receipts(no,seq,class_id,student_id,total,method,date) VALUES('R1',1,?,?,10,'Tunai','2026-11-01')").run(c2, b.id);
  await assert.rejects(api.call('classes.remove', { id: c2, mode: 'all', confirm: 'salah' }), /Taip nama kelas/);
  const r2 = await api.call('classes.remove', { id: c2, mode: 'all', confirm: '4 dinamik' });
  assert.strictEqual(r2.deleted, 1); assert.strictEqual(r2.kept, 1); assert.ok(r2.archived);
  assert.strictEqual(db.prepare('SELECT COUNT(*) c FROM receipts').get().c, 1, 'rekod kewangan disimpan');
  assert.ok(!(await api.call('classes.list')).some((x) => x.id === c2));
  // kelas kosong dipadam terus
  const { id: c3 } = await api.call('classes.add', { name: '5 Arif' });
  await api.call('classes.remove', { id: c3 });
  assert.strictEqual(db.prepare('SELECT COUNT(*) c FROM classes WHERE id=?').get(c3).c, 0);
});

test('Padam kelas (pindah): Guru Kelas & kelas Guru Pemulihan ikut ke kelas destinasi', async () => {
  const { api, db } = setup();
  await api.call('license.startTrial');
  const { id: c1 } = await api.call('classes.add', { name: '2 Arif' });
  const { id: c2 } = await api.call('classes.add', { name: '2 Bijak' });
  await api.call('students.add', { class_id: c1, name: 'Ali' });
  await api.call('roles.add', { cat: 'tugas', name: 'Guru Kelas', class_id: c1 });
  await api.call('roles.add', { cat: 'tugas', name: 'Guru Pemulihan', post: 'BM', class_ids: [c1] });
  await api.call('classes.remove', { id: c1, mode: 'move', to: c2 });
  assert.strictEqual(db.prepare("SELECT class_id FROM roles WHERE name='Guru Kelas'").get().class_id, c2);
  assert.deepStrictEqual(JSON.parse(db.prepare("SELECT class_ids FROM roles WHERE name='Guru Pemulihan'").get().class_ids), [c2]);
});
