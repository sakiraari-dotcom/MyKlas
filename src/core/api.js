'use strict';
// Lapisan perkhidmatan MyKlas. Setiap fungsi dipanggil sebagai api.call('ruang.nama', args).
// Tiada kebergantungan Electron di sini — boleh diuji dengan Node biasa.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const U = require('./util');
const { layout } = require('./omr/layout');
const { formSvg } = require('./omr/form-svg');
const { detect, grade: gradeOmr } = require('./omr/detect');
const { parseKey } = require('./license');
const PJ = require('./pajsk');
const LT = require('./letters');
const STP = require('./sasaran-tp');

class ApiError extends Error { constructor(msg, code = 'ralat') { super(msg); this.code = code; } }

const DEFAULT_PERIODS = [
  { n: 'Waktu 1', t: '07:45', e: '08:45' }, { n: 'Waktu 2', t: '08:45', e: '09:45' }, { n: 'Rehat', t: '09:45', e: '10:15', rehat: true },
  { n: 'Waktu 3', t: '10:15', e: '11:15' }, { n: 'Waktu 4', t: '11:15', e: '12:15' }, { n: 'Waktu 5', t: '12:15', e: '13:15' }, { n: 'Waktu 6', t: '13:15', e: '14:15' },
];
const DEFAULT_STAR_CATS = ['Kehadiran Diri & Disiplin', 'Tugasan Lengkap', 'Membantu Rakan', 'Aktif di Kelas', 'Kebersihan'];
const ROLE_CATALOG = {
  tugas: { label: 'Tugas Khas', names: ['Guru Kelas', 'Guru Pemulihan', 'Ketua Panitia', 'Setiausaha Peperiksaan', 'Setiausaha Kokurikulum', 'Setiausaha PBD', 'Penyelaras Pusat Sumber', 'Guru Data Murid'], posts: [] },
  persatuan: { label: 'Persatuan', names: ['Persatuan Sains & Matematik', 'Persatuan Bahasa Melayu', 'Persatuan Bahasa Inggeris', 'Persatuan Sejarah', 'Persatuan Pendidikan Islam'], posts: ['Penasihat', 'Penolong Penasihat', 'Setiausaha', 'AJK'] },
  kelab: { label: 'Kelab', names: ['Kelab Robotik', 'Kelab Catur', 'Kelab Doktor Muda', 'Kelab Pencegahan Jenayah', 'Kelab Kebudayaan', 'Kelab Rukun Negara'], posts: ['Penasihat', 'Penolong Penasihat', 'Setiausaha', 'AJK'] },
  uniform: { label: 'Unit Beruniform', names: ['Pengakap', 'Puteri Islam', 'Tunas Kadet Remaja Sekolah', 'Kadet Bomba', 'Bulan Sabit Merah', 'Pandu Puteri', 'Kadet Polis'], posts: ['Guru Pemimpin', 'Penolong Guru Pemimpin', 'Penasihat', 'AJK'] },
  sukan: { label: 'Sukan & Permainan', names: ['Badminton', 'Bola Sepak', 'Bola Jaring', 'Olahraga', 'Ping Pong'], posts: ['Jurulatih', 'Pengurus Pasukan', 'Penasihat', 'AJK'] },
};
const LEAD_POSTS = ['Penasihat', 'Guru Pemimpin', 'Jurulatih'];

function createApi({ db, license, paths = {}, emit = () => {}, now = () => new Date() }) {
  const H = {};
  const q = (sql) => db.prepare(sql);
  const tx = (fn) => db.transaction(fn)();
  const dataDir = paths.dataDir || path.join(process.cwd(), '.myklas-data');
  const ensureDir = (d) => { fs.mkdirSync(d, { recursive: true }); return d; };
  const iso = () => U.today(now());

  // ---------- Tetapan ----------
  const getS = (k, d = null) => { const r = q('SELECT value FROM settings WHERE key=?').get(k); return r ? U.J(r.value, d) : d; };
  const setS = (k, v) => q('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k, JSON.stringify(v));
  const sessionYear = () => getS('sessionYear', now().getFullYear());

  function need(feature) {
    const st = license.status();
    if (!st.can.app) throw new ApiError('Lesen diperlukan', 'lesen');
    if (feature && !st.can[feature]) throw new ApiError('Ciri ini untuk pakej Advance', 'advance');
  }

  H['app.bootstrap'] = () => {
    license.touch();
    const lic = license.status();
    const profile = getS('profile', null);
    const roles = H['roles.list']();
    const gk = roles.find((r) => r.name === 'Guru Kelas' && r.class_id);
    return {
      license: lic, profile, onboarded: !!getS('onboarded', false), sessionYear: sessionYear(),
      theme: getS('theme', 'hitam-emas'), textScale: getS('textScale', 1), lang: getS('lang', 'ms'),
      roles, myClass: gk ? q('SELECT * FROM classes WHERE id=?').get(gk.class_id) : null,
      unreadMessages: q('SELECT COUNT(*) c FROM dev_messages WHERE read=0').get().c,
      school: getS('school', ''), version: paths.version || '1.0.0',
    };
  };
  H['settings.get'] = ({ key, def = null }) => getS(key, def);
  H['settings.set'] = ({ key, value }) => {
    const allowed = ['theme', 'textScale', 'lang', 'school', 'matricFormat', 'notify', 'starCats', 'receiptMode', 'receiptFormat', 'printSize', 'drive', 'sessionYear', 'onboarded', 'omrDefaults', 'parentTemplate'];
    if (!allowed.includes(key)) throw new ApiError('Tetapan tidak dikenali');
    if (key === 'theme' && value !== 'hitam-emas') need('themes');
    setS(key, value); return true;
  };

  // ---------- Lesen ----------
  H['license.status'] = () => license.status();
  H['license.startTrial'] = () => license.startTrial();
  H['license.activate'] = ({ key, name, school }) => license.activate(key, { name, school });
  H['license.deactivate'] = () => license.deactivate();
  H['license.parse'] = ({ key }) => parseKey(key);

  // ---------- Profil & tugasan ----------
  H['profile.get'] = () => getS('profile', {});
  H['profile.save'] = (p) => {
    const clean = {};
    for (const k of ['fullName', 'nick', 'title', 'grade', 'option', 'school', 'since', 'email', 'phone', 'photo']) if (p[k] !== undefined) clean[k] = p[k];
    const cur = getS('profile', {});
    const v = { ...cur, ...clean };
    setS('profile', v);
    if (clean.school !== undefined) setS('school', clean.school);
    return v;
  };
  H['roles.catalog'] = () => ROLE_CATALOG;
  H['roles.list'] = () => q('SELECT r.*, c.name class_name FROM roles r LEFT JOIN classes c ON c.id=r.class_id WHERE r.session_year=? ORDER BY r.cat, r.id').all(sessionYear()).map((r) => ({ ...r, lead: LEAD_POSTS.includes(r.post) }));
  H['roles.add'] = ({ cat, name, post, class_id, class_ids }) => {
    if (!ROLE_CATALOG[cat]) throw new ApiError('Kategori tidak sah');
    name = String(name || '').trim(); if (!name) throw new ApiError('Nama tugasan diperlukan');
    if (name === 'Guru Kelas' && !class_id) throw new ApiError('Pilih kelas untuk Guru Kelas');
    const exists = q('SELECT id FROM roles WHERE cat=? AND name=? AND session_year=? AND IFNULL(class_id,0)=IFNULL(?,0)').get(cat, name, sessionYear(), class_id || null);
    if (exists) throw new ApiError('Tugasan ini sudah ada dalam senarai anda', 'duplikat');
    if (name === 'Guru Kelas' && q("SELECT id FROM roles WHERE name='Guru Kelas' AND session_year=?").get(sessionYear())) throw new ApiError('Anda sudah ditetapkan sebagai guru kelas bagi satu kelas', 'duplikat');
    let ids = null;
    if (name === 'Guru Pemulihan') {
      if (!REM_KINDS.includes(post)) post = 'Kedua-dua';
      ids = JSON.stringify((Array.isArray(class_ids) ? class_ids : []).map(Number).filter((x) => x > 0));
    }
    const info = q('INSERT INTO roles(cat,name,post,class_id,session_year,class_ids) VALUES(?,?,?,?,?,?)').run(cat, name, post || null, class_id || null, sessionYear(), ids);
    return { id: info.lastInsertRowid };
  };
  H['roles.update'] = ({ id, post, class_id, class_ids }) => {
    q('UPDATE roles SET post=COALESCE(?,post), class_id=COALESCE(?,class_id) WHERE id=?').run(post ?? null, class_id ?? null, id);
    if (Array.isArray(class_ids)) q('UPDATE roles SET class_ids=? WHERE id=?').run(JSON.stringify(class_ids.map(Number).filter((x) => x > 0)), id);
    return true;
  };
  H['roles.remove'] = ({ id }) => { q('DELETE FROM roles WHERE id=?').run(id); return true; };
  H['roles.detail'] = ({ id }) => {
    need('tugasSaya');
    const r = q('SELECT * FROM roles WHERE id=?').get(id); if (!r) throw new ApiError('Tugasan tidak dijumpai');
    return {
      ...r, lead: LEAD_POSTS.includes(r.post), catLabel: ROLE_CATALOG[r.cat].label,
      members: q('SELECT * FROM role_members WHERE role_id=? ORDER BY kind DESC, name').all(id),
      activities: q('SELECT * FROM role_activities WHERE role_id=? ORDER BY date DESC').all(id),
      minutes: q('SELECT id,title,bil,date,status FROM minutes WHERE role_id=? ORDER BY date DESC').all(id),
      letters: q('SELECT COUNT(*) n FROM letters WHERE role_id=?').get(id).n,
    };
  };

  // ---------- Tugas Saya: surat rasmi JPN / PPD / KPM ----------
  const letterDir = () => ensureDir(path.join(dataDir, 'surat'));
  const snaps = new Map(); // token → { dir, pages:[{file, turns}] } — halaman snap telefon sebelum disimpan
  const tokOk = (t) => /^[A-Za-z0-9_-]{6,40}$/.test(String(t || ''));
  const snapOf = (token, create) => {
    if (!tokOk(token)) throw new ApiError('Sesi snap tidak sah');
    let s = snaps.get(token);
    if (!s && create) { s = { dir: ensureDir(path.join(letterDir(), 'tmp', token)), pages: [], seq: 0 }; snaps.set(token, s); }
    if (!s) throw new ApiError('Tiada halaman diterima daripada telefon');
    return s;
  };
  const dataUrl = (buf) => 'data:image/jpeg;base64,' + buf.toString('base64');
  const letterRow = (l) => {
    const f = path.join(letterDir(), l.file);
    const act = l.activity_id ? q('SELECT title FROM role_activities WHERE id=?').get(l.activity_id) : null;
    return { ...l, exists: fs.existsSync(f), path: f, name: LT.fileName(l), senderLong: LT.SENDER_LONG[l.sender] || l.sender, activity: act ? act.title : null };
  };
  const letterEvent = (l) => {
    if (l.event_id) { q('DELETE FROM events WHERE id=?').run(l.event_id); l.event_id = null; }
    if (l.due_date && l.remind) l.event_id = H['events.add']({ title: `Surat ${l.sender}: ${l.title}`, type: 'Tarikh akhir', date: l.due_date, all_day: 1, remind_days: 3, source: `surat:${l.id}` }).id;
    q('UPDATE letters SET event_id=? WHERE id=?').run(l.event_id || null, l.id);
  };
  const cleanLetter = (a) => {
    const title = String(a.title || '').trim().slice(0, 200);
    if (!title) throw new ApiError('Perkara surat diperlukan');
    const d = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? v : null);
    return { title, sender: LT.SENDERS.includes(a.sender) ? a.sender : 'Lain-lain', ref: String(a.ref || '').trim().slice(0, 120) || null, letter_date: d(a.letter_date), recv_date: d(a.recv_date) || iso(), due_date: d(a.due_date), activity_id: a.activity_id ? Number(a.activity_id) : null };
  };

  H['letters.list'] = ({ role_id }) => { need('tugasSaya'); return q('SELECT * FROM letters WHERE role_id=? ORDER BY COALESCE(letter_date, recv_date) DESC, id DESC').all(role_id).map(letterRow); };
  /** Satu halaman daripada telefon (atau gambar dipilih) — disimpan sementara sehingga surat disimpan. */
  H['letters.snapPage'] = ({ token, image }) => {
    const s = snapOf(token, true);
    if (s.pages.length >= 30) throw new ApiError('Maksimum 30 halaman bagi satu surat');
    const buf = LT.processPhoto(Buffer.isBuffer(image) ? image : Buffer.from(image.base64 ? image.base64 : image, image.base64 ? 'base64' : undefined));
    const file = path.join(s.dir, `${++s.seq}.jpg`); fs.writeFileSync(file, buf);
    s.pages.push({ file, turns: 0 });
    emit('surat', { token, n: s.pages.length });
    return { n: s.pages.length };
  };
  /** Gambar dari komputer (dinyahkod oleh proses utama: JPEG/PNG base64 atau RGBA mentah HEIC). */
  H['letters.addImages'] = ({ token, images = [] }) => {
    const s = snapOf(token, true);
    for (const im of images) {
      if (im.error) continue;
      const input = im.raw ? { raw: { width: im.raw.width, height: im.raw.height, base64: im.raw.base64 } } : Buffer.from(im.base64, 'base64');
      const file = path.join(s.dir, `${++s.seq}.jpg`); fs.writeFileSync(file, LT.processPhoto(input)); s.pages.push({ file, turns: 0 });
    }
    return { n: s.pages.length };
  };
  H['letters.snapPages'] = ({ token, clean = true }) => {
    const s = snaps.get(token); if (!s) return [];
    return s.pages.map((p, i) => ({ i, thumb: dataUrl(LT.processPhoto(fs.readFileSync(p.file), { turns: p.turns, clean, max: 320, quality: 70 })) }));
  };
  H['letters.snapEdit'] = ({ token, i, op }) => {
    const s = snapOf(token); const p = s.pages[i]; if (!p) throw new ApiError('Halaman tidak dijumpai');
    if (op === 'rotate') p.turns = (p.turns + 1) % 4;
    else if (op === 'remove') { s.pages.splice(i, 1); try { fs.unlinkSync(p.file); } catch { /* abaikan */ } }
    else if (op === 'up' && i > 0) { s.pages.splice(i, 1); s.pages.splice(i - 1, 0, p); }
    return { n: s.pages.length };
  };
  H['letters.snapDiscard'] = ({ token }) => { const s = snaps.get(token); if (s) { fs.rmSync(s.dir, { recursive: true, force: true }); snaps.delete(token); } return true; };

  /** Simpan surat: pdf (base64) ATAU token (halaman snap / gambar) → satu fail PDF. */
  H['letters.add'] = (a) => {
    need('tugasSaya');
    const role = q('SELECT id FROM roles WHERE id=?').get(a.role_id); if (!role) throw new ApiError('Tugasan tidak dijumpai');
    const f = cleanLetter(a);
    let pdf, source, thumb = null, pages;
    if (a.pdf) {
      pdf = Buffer.from(a.pdf, 'base64'); const info = LT.pdfInfo(pdf);
      if (!info) throw new ApiError('Fail ini bukan PDF yang sah');
      if (pdf.length > 25 * 1024 * 1024) throw new ApiError('Fail PDF terlalu besar (maksimum 25 MB)');
      source = 'pdf'; pages = info.pages;
    } else {
      const s = snapOf(a.token);
      if (!s.pages.length) throw new ApiError('Tiada halaman untuk disimpan');
      const clean = a.clean !== false;
      const jp = s.pages.map((p) => LT.processPhoto(fs.readFileSync(p.file), { turns: p.turns, clean }));
      pdf = LT.imagesToPdf(jp, { title: f.title }); source = a.source === 'gambar' ? 'gambar' : 'snap'; pages = jp.length;
      thumb = dataUrl(LT.processPhoto(fs.readFileSync(s.pages[0].file), { turns: s.pages[0].turns, clean, max: 420, quality: 72 }));
    }
    const file = `${crypto.randomBytes(8).toString('hex')}.pdf`;
    fs.writeFileSync(path.join(letterDir(), file), pdf);
    const id = q('INSERT INTO letters(role_id,title,sender,ref,letter_date,recv_date,due_date,activity_id,source,pages,size,file,thumb) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(a.role_id, f.title, f.sender, f.ref, f.letter_date, f.recv_date, f.due_date, f.activity_id, source, pages, pdf.length, file, thumb).lastInsertRowid;
    letterEvent({ id, ...f, remind: a.remind !== false });
    if (a.token) H['letters.snapDiscard']({ token: a.token });
    return letterRow(q('SELECT * FROM letters WHERE id=?').get(id));
  };
  H['letters.update'] = ({ id, remind, ...a }) => {
    need('tugasSaya');
    const l = q('SELECT * FROM letters WHERE id=?').get(id); if (!l) throw new ApiError('Surat tidak dijumpai');
    const f = cleanLetter({ ...l, ...a });
    q('UPDATE letters SET title=?,sender=?,ref=?,letter_date=?,recv_date=?,due_date=?,activity_id=? WHERE id=?').run(f.title, f.sender, f.ref, f.letter_date, f.recv_date, f.due_date, f.activity_id, id);
    letterEvent({ ...l, ...f, remind: remind !== undefined ? remind : !!l.event_id });
    return letterRow(q('SELECT * FROM letters WHERE id=?').get(id));
  };
  H['letters.remove'] = ({ id }) => {
    need('tugasSaya');
    const l = q('SELECT * FROM letters WHERE id=?').get(id); if (!l) return true;
    if (l.event_id) q('DELETE FROM events WHERE id=?').run(l.event_id);
    q('DELETE FROM letters WHERE id=?').run(id);
    try { fs.unlinkSync(path.join(letterDir(), l.file)); } catch { /* abaikan */ }
    return true;
  };
  H['letters.file'] = ({ id }) => {
    const l = q('SELECT * FROM letters WHERE id=?').get(id); if (!l) throw new ApiError('Surat tidak dijumpai');
    const f = path.join(letterDir(), l.file);
    if (!fs.existsSync(f)) throw new ApiError('Fail surat tiada dalam komputer ini — muat turun semula daripada Google Drive', 'tiada-fail');
    return { name: LT.fileName(l), base64: fs.readFileSync(f).toString('base64') };
  };
  /** Untuk Google Drive: laluan fail tempatan, folder & nama dalam Drive. */
  H['letters.driveInfo'] = ({ id }) => {
    const l = q('SELECT l.*, r.name role_name FROM letters l JOIN roles r ON r.id=l.role_id WHERE l.id=?').get(id); if (!l) throw new ApiError('Surat tidak dijumpai');
    return { id: l.id, path: path.join(letterDir(), l.file), folder: `Surat Rasmi/${String(l.role_name).replace(/[\\/]+/g, '-').trim()}`, name: l.drive_name || LT.fileName(l), uploaded: !!l.drive_at };
  };
  H['letters.setDrive'] = ({ id, name }) => { q("UPDATE letters SET drive_at=datetime('now'), drive_name=COALESCE(?,drive_name) WHERE id=?").run(name || null, id); emit('surat', { id, drive: true }); return true; };
  H['letters.restoreFile'] = ({ id, base64 }) => {
    const l = q('SELECT * FROM letters WHERE id=?').get(id); if (!l) throw new ApiError('Surat tidak dijumpai');
    const buf = Buffer.from(base64, 'base64'); if (!LT.isPdf(buf)) throw new ApiError('Fail daripada Drive bukan PDF');
    fs.writeFileSync(path.join(letterDir(), l.file), buf); return true;
  };
  H['roles.addMember'] = ({ role_id, name, position, kind = 'murid', student_id }) => {
    need('tugasSaya');
    if (!String(name || '').trim()) throw new ApiError('Nama ahli diperlukan');
    return { id: q('INSERT INTO role_members(role_id,name,position,kind,student_id) VALUES(?,?,?,?,?)').run(role_id, name.trim(), position || null, kind, student_id || null).lastInsertRowid };
  };
  H['roles.removeMember'] = ({ id }) => { q('DELETE FROM role_members WHERE id=?').run(id); return true; };
  H['roles.addActivity'] = ({ role_id, title, date, place, note, remind }) => {
    need('tugasSaya');
    if (!String(title || '').trim()) throw new ApiError('Tajuk aktiviti diperlukan');
    const id = q('INSERT INTO role_activities(role_id,title,date,place,note) VALUES(?,?,?,?,?)').run(role_id, title.trim(), date || null, place || null, note || null).lastInsertRowid;
    if (remind && date) H['events.add']({ title, type: 'Aktiviti murid', date, all_day: 1, location: place, remind_days: 1, source: `role:${role_id}` });
    return { id };
  };
  H['roles.removeActivity'] = ({ id }) => { q('DELETE FROM role_activities WHERE id=?').run(id); return true; };

  // ---------- Kelas & murid ----------
  H['classes.list'] = ({ all = false } = {}) => {
    const rows = q(`SELECT c.*, (SELECT COUNT(*) FROM students s WHERE s.class_id=c.id AND s.active=1) n FROM classes c WHERE ${all ? '1' : 'c.archived=0 AND c.session_year=?'} ORDER BY c.level, c.name`).all(...(all ? [] : [sessionYear()]));
    return rows;
  };
  H['classes.add'] = ({ name }) => {
    name = String(name || '').trim(); if (!name) throw new ApiError('Nama kelas diperlukan');
    try {
      const info = q('INSERT INTO classes(name,level,session_year,code) VALUES(?,?,?,?)').run(name, U.classLevel(name), sessionYear(), U.classCode(name));
      return { id: info.lastInsertRowid };
    } catch (e) { throw new ApiError('Kelas ini sudah wujud bagi sesi semasa', 'duplikat'); }
  };
  /** Namakan semula kelas — kod kelas, tahun & no. matrik dikemas kini; nombor murid dan rekod kekal. */
  H['classes.rename'] = ({ id, name }) => {
    name = String(name || '').trim(); if (!name) throw new ApiError('Nama kelas diperlukan');
    const cls = q('SELECT * FROM classes WHERE id=?').get(id); if (!cls) throw new ApiError('Kelas tidak dijumpai');
    if (cls.name === name) return true;
    if (q('SELECT 1 FROM classes WHERE name=? AND session_year=? AND id<>?').get(name, cls.session_year, id)) throw new ApiError(`Kelas "${name}" sudah wujud bagi sesi ${cls.session_year}`, 'duplikat');
    tx(() => {
      q('UPDATE classes SET name=?, level=?, code=? WHERE id=?').run(name, U.classLevel(name), U.classCode(name), id);
      const c2 = q('SELECT * FROM classes WHERE id=?').get(id);
      for (const r of q('SELECT id,no FROM students WHERE class_id=?').all(id)) q('UPDATE students SET matric=? WHERE id=?').run(matricFor(c2, r.no), r.id);
    });
    return true;
  };
  /** Ringkasan rekod kelas sebelum dipadam (mockup 2b). */
  H['classes.impact'] = ({ id }) => {
    const c = (sql) => q(sql).get(id).c;
    return {
      n: c('SELECT COUNT(*) c FROM students WHERE class_id=? AND active=1'),
      removed: c('SELECT COUNT(*) c FROM students WHERE class_id=? AND active=0'),
      stars: c('SELECT IFNULL(SUM(st.count),0) c FROM stars st JOIN students s ON s.id=st.student_id WHERE s.class_id=?'),
      pbd: c('SELECT COUNT(*) c FROM pbd p JOIN students s ON s.id=p.student_id WHERE s.class_id=?'),
      exams: c('SELECT COUNT(*) c FROM exam_results r JOIN students s ON s.id=r.student_id WHERE s.class_id=?'),
      receipts: c('SELECT COUNT(DISTINCT r.student_id) c FROM receipts r JOIN students s ON s.id=r.student_id WHERE s.class_id=?'),
    };
  };
  /**
   * Padam kelas. mode 'move' = pindah semua murid aktif ke kelas `to` dahulu; mode 'all' = padam beserta murid.
   * Sandaran automatik dibuat dahulu. Murid yang ada resit yuran tidak dipadam (dikeluarkan sahaja) — jika masih
   * ada rekod yang merujuk kelas ini, kelas diarkibkan (disembunyikan) dan bukan dipadam.
   */
  H['classes.remove'] = ({ id, mode, to, confirm } = {}) => {
    const cls = q('SELECT * FROM classes WHERE id=?').get(id); if (!cls) throw new ApiError('Kelas tidak dijumpai');
    const im = H['classes.impact']({ id });
    if ((im.n || im.removed) && !mode) throw new ApiError('Kelas masih mempunyai murid. Pilih untuk pindah murid atau padam beserta murid.');
    if (mode === 'all' && String(confirm || '').trim().toLowerCase() !== cls.name.toLowerCase()) throw new ApiError('Taip nama kelas dengan tepat untuk sahkan');
    if (mode === 'move' && !q('SELECT 1 FROM classes WHERE id=? AND id<>?').get(to, id)) throw new ApiError('Pilih kelas destinasi');
    let backup = null;
    if (im.n || im.removed) { try { backup = H['backup.create']({ label: `sebelum-padam-kelas-${U.classCode(cls.name) || cls.id}` }); } catch (e) { /* sandaran gagal tidak menghalang */ } }
    let moved = 0, deleted = 0, kept = 0;
    tx(() => {
      if (mode === 'move') {
        const ids = q('SELECT id FROM students WHERE class_id=? AND active=1').all(id).map((r) => r.id);
        if (ids.length) {
          const r = H['students.moveMany']({ ids, class_id: to });
          if (r.skipped.length) throw new ApiError(`Nama sudah ada di ${r.class_name}: ${r.skipped.join(', ')}. Pindah atau namakan murid itu dahulu.`);
          moved = r.moved;
        }
      }
      if (mode === 'all' || mode === 'move') {
        const rest = q('SELECT id FROM students WHERE class_id=?').all(id).map((r) => r.id);
        if (rest.length) { const r = H['students.removeMany']({ ids: rest }); deleted = r.deleted; kept = r.deactivated; }
      }
      // tugas yang merujuk kelas ini: Guru Kelas ikut ke kelas destinasi (mod pindah); senarai kelas Guru Pemulihan dikemas kini
      if (mode === 'move') q('UPDATE roles SET class_id=? WHERE class_id=?').run(to, id);
      else q('UPDATE roles SET class_id=NULL WHERE class_id=?').run(id);
      for (const r of q("SELECT id, class_ids FROM roles WHERE class_ids IS NOT NULL").all()) {
        let L = []; try { L = JSON.parse(r.class_ids) || []; } catch (e) { continue; }
        if (!L.map(Number).includes(Number(id))) continue;
        L = L.map(Number).filter((x) => x !== Number(id)); if (mode === 'move' && !L.includes(Number(to))) L.push(Number(to));
        q('UPDATE roles SET class_ids=? WHERE id=?').run(JSON.stringify(L), r.id);
      }
      const refs = q('SELECT (SELECT COUNT(*) FROM students WHERE class_id=?) + (SELECT COUNT(*) FROM receipts WHERE class_id=?) c').get(id, id).c;
      if (refs) q('UPDATE classes SET archived=1 WHERE id=?').run(id);
      else q('DELETE FROM classes WHERE id=?').run(id);
    });
    return { moved, deleted, kept, archived: kept > 0 || undefined, backup };
  };

  const studentRow = (s) => s && ({ ...s, initials: U.initials(s.name), short: U.shortName(s.name) });
  const nextNo = (class_id) => (q('SELECT MAX(no) m FROM students WHERE class_id=?').get(class_id).m || 0) + 1;
  const matricFor = (cls, no) => U.matric(getS('matricFormat', 'MK{yy}-{kod}-{bil}'), { year: cls.session_year, code: cls.code || U.classCode(cls.name), no });

  H['students.list'] = ({ class_id, includeInactive = false } = {}) => {
    const rows = q(`SELECT s.*, c.name class_name,
      (SELECT IFNULL(SUM(count),0) FROM stars WHERE student_id=s.id) stars
      FROM students s JOIN classes c ON c.id=s.class_id WHERE s.class_id=? ${includeInactive ? '' : 'AND s.active=1'} ORDER BY s.no`).all(class_id);
    return rows.map(studentRow);
  };
  H['students.get'] = ({ id }) => {
    const s = q('SELECT s.*, c.name class_name, c.session_year FROM students s JOIN classes c ON c.id=s.class_id WHERE s.id=?').get(id);
    if (!s) throw new ApiError('Murid tidak dijumpai');
    const stars = q('SELECT * FROM stars WHERE student_id=? ORDER BY date DESC, id DESC LIMIT 50').all(id);
    const pbd = q('SELECT p.*, sb.name subject FROM pbd p JOIN subjects sb ON sb.id=p.subject_id WHERE p.student_id=?').all(id);
    // Perkembangan TP Semasa bagi setiap subjek (lama → baharu)
    const pbdHist = q(`SELECT h.subject_id, sb.name subject, h.tp, h.at FROM pbd_history h JOIN subjects sb ON sb.id=h.subject_id
      WHERE h.student_id=? AND h.term='Semasa' ORDER BY sb.name, h.id`).all(id);
    const exams = q('SELECT e.name, e.kind, e.mark_type, e.date, r.score, r.percent FROM exam_results r JOIN exams e ON e.id=r.exam_id WHERE r.student_id=? ORDER BY e.date DESC').all(id);
    const history = q('SELECT s2.no, c.name class_name, c.session_year FROM students s2 JOIN classes c ON c.id=s2.class_id WHERE s2.person_id=? ORDER BY c.session_year').all(s.person_id);
    return { ...studentRow(s), starTotal: stars.reduce((a, b) => a + b.count, 0), starLog: stars, pbd, pbdHist, exams, history };
  };
  H['students.add'] = ({ class_id, name, gender, guardian_name, guardian_phone, notes }) => {
    name = String(name || '').trim(); if (!name) throw new ApiError('Nama murid diperlukan');
    const cls = q('SELECT * FROM classes WHERE id=?').get(class_id); if (!cls) throw new ApiError('Kelas tidak dijumpai');
    const no = nextNo(class_id);
    const info = q('INSERT INTO students(person_id,name,gender,class_id,no,matric,guardian_name,guardian_phone,notes) VALUES(?,?,?,?,?,?,?,?,?)')
      .run(U.uid(), name, gender || null, class_id, no, matricFor(cls, no), guardian_name || null, guardian_phone || null, notes || null);
    return { id: info.lastInsertRowid, no };
  };
  H['students.update'] = ({ id, ...f }) => {
    const cols = ['name', 'gender', 'guardian_name', 'guardian_phone', 'notes', 'active'];
    const set = cols.filter((c) => f[c] !== undefined);
    if (!set.length) return true;
    q(`UPDATE students SET ${set.map((c) => `${c}=?`).join(',')} WHERE id=?`).run(...set.map((c) => f[c]), id);
    return true;
  };
  /** Keluarkan murid daripada kelas (cth. berpindah sekolah) — rekod disimpan dan boleh dipulihkan. */
  H['students.remove'] = ({ id }) => { q('UPDATE students SET active=0, removed_at=? WHERE id=?').run(now().toISOString(), id); return true; };
  /** Senarai murid dikeluarkan bagi satu kelas, dengan ringkasan rekod (mockup 2b). */
  H['students.removed'] = ({ class_id }) => q(`SELECT s.id, s.name, s.no, s.removed_at,
      (SELECT IFNULL(SUM(count),0) FROM stars WHERE student_id=s.id) stars,
      (SELECT COUNT(*) FROM pbd WHERE student_id=s.id) pbd,
      (SELECT COUNT(*) FROM exam_results WHERE student_id=s.id) exams,
      EXISTS(SELECT 1 FROM receipts WHERE student_id=s.id) receipts
      FROM students s WHERE s.class_id=? AND s.active=0 ORDER BY s.removed_at DESC, s.no`).all(class_id).map((r) => ({ ...r, initials: U.initials(r.name), receipts: !!r.receipts }));
  H['students.restore'] = ({ id }) => {
    const s = q('SELECT * FROM students WHERE id=?').get(id); if (!s) throw new ApiError('Murid tidak dijumpai');
    if (q('SELECT 1 FROM students WHERE class_id=? AND active=1 AND lower(name)=lower(?) AND id<>?').get(s.class_id, s.name, id)) throw new ApiError(`"${s.name}" sudah ada dalam kelas ini`);
    q('UPDATE students SET active=1, removed_at=NULL WHERE id=?').run(id); return true;
  };
  /** Padam kekal satu murid yang dikeluarkan (nama tersalah masuk). Murid dengan resit yuran tidak boleh dipadam. */
  H['students.purge'] = ({ id }) => {
    if (q('SELECT 1 FROM receipts WHERE student_id=? LIMIT 1').get(id)) throw new ApiError('Murid ini ada resit yuran — rekod kewangan mesti disimpan, jadi ia hanya boleh dikeluarkan.');
    const r = H['students.removeMany']({ ids: [id] }); return r.deleted === 1;
  };
  // ---------- Tindakan pukal (cth. nama dimasukkan ke kelas yang salah) ----------
  const idList = (ids) => [...new Set((ids || []).map(Number).filter(Boolean))];
  /** Ringkasan rekod yang terlibat sebelum memadam/memindah. */
  H['students.impact'] = ({ ids }) => {
    const L = idList(ids); if (!L.length) return { n: 0, stars: 0, pbd: 0, exams: 0, receipts: 0, withData: 0 };
    const ph = L.map(() => '?').join(',');
    const c = (sql) => q(sql.replace('$', ph)).get(...L).c;
    return {
      n: L.length,
      stars: c('SELECT COUNT(*) c FROM stars WHERE student_id IN ($)'),
      pbd: c('SELECT COUNT(*) c FROM pbd WHERE student_id IN ($)'),
      exams: c('SELECT COUNT(*) c FROM exam_results WHERE student_id IN ($)'),
      receipts: c('SELECT COUNT(DISTINCT student_id) c FROM receipts WHERE student_id IN ($)'),
      withData: c(`SELECT COUNT(*) c FROM students s WHERE s.id IN ($) AND (EXISTS(SELECT 1 FROM stars WHERE student_id=s.id) OR EXISTS(SELECT 1 FROM pbd WHERE student_id=s.id) OR EXISTS(SELECT 1 FROM exam_results WHERE student_id=s.id))`),
    };
  };
  /** Padam terus murid yang dipilih. Murid yang mempunyai resit yuran hanya dikeluarkan (rekod kewangan disimpan). */
  H['students.removeMany'] = ({ ids }) => {
    const L = idList(ids); if (!L.length) throw new ApiError('Tiada murid dipilih');
    let deleted = 0, deactivated = 0;
    tx(() => {
      for (const id of L) {
        if (q('SELECT 1 FROM receipts WHERE student_id=? LIMIT 1').get(id)) { q('UPDATE students SET active=0, removed_at=IFNULL(removed_at,?) WHERE id=?').run(now().toISOString(), id); deactivated++; continue; }
        // keputusan OMR murid ini menjadi "perlu semak" supaya boleh dipadankan semula
        q('UPDATE exam_results SET student_id=NULL, needs_review=1 WHERE student_id=?').run(id);
        if (q('DELETE FROM students WHERE id=?').run(id).changes) deleted++;
      }
    });
    return { deleted, deactivated };
  };
  /** Pindah murid yang dipilih ke kelas lain — menerima nombor seterusnya dalam kelas baharu; bintang & PBD ikut sekali. */
  H['students.moveMany'] = ({ ids, class_id }) => {
    const L = idList(ids); if (!L.length) throw new ApiError('Tiada murid dipilih');
    const cls = q('SELECT * FROM classes WHERE id=?').get(class_id); if (!cls) throw new ApiError('Kelas tidak dijumpai');
    const rows = q(`SELECT id,name,class_id,no FROM students WHERE id IN (${L.map(() => '?').join(',')}) ORDER BY class_id, no`).all(...L);
    const existing = new Set(q('SELECT lower(name) n FROM students WHERE class_id=? AND active=1').all(class_id).map((r) => r.n));
    let moved = 0; const skipped = [];
    tx(() => {
      for (const r of rows) {
        if (r.class_id === Number(class_id)) continue;
        if (existing.has(r.name.toLowerCase())) { skipped.push(r.name); continue; }
        const no = nextNo(class_id);
        q('UPDATE students SET class_id=?, no=?, matric=?, active=1, removed_at=NULL WHERE id=?').run(class_id, no, matricFor(cls, no), r.id);
        existing.add(r.name.toLowerCase()); moved++;
      }
    });
    return { moved, skipped, class_name: cls.name };
  };

  /** Susun semula nombor ikut abjad (hanya dibenarkan jika belum ada keputusan peperiksaan). */
  H['students.renumber'] = ({ class_id }) => {
    const used = q('SELECT COUNT(*) c FROM exam_results r JOIN students s ON s.id=r.student_id WHERE s.class_id=?').get(class_id).c;
    if (used) throw new ApiError('Nombor sudah dikunci kerana ada keputusan OMR. Murid baharu menerima nombor seterusnya.');
    const cls = q('SELECT * FROM classes WHERE id=?').get(class_id);
    const rows = q('SELECT id,name FROM students WHERE class_id=? AND active=1').all(class_id).sort(U.byName);
    tx(() => {
      rows.forEach((r, i) => q('UPDATE students SET no=? WHERE id=?').run(-(i + 1), r.id));
      rows.forEach((r, i) => q('UPDATE students SET no=?, matric=? WHERE id=?').run(i + 1, matricFor(cls, i + 1), r.id));
    });
    return rows.length;
  };
  // Pemulihan: semua guru boleh menanda (sistem peribadi guru — tidak terhad kepada Guru Kelas)
  const REM_KINDS = ['BM', 'Matematik', 'Kedua-dua'];
  const remOk = (v) => { if (v == null || v === '') return null; if (!REM_KINDS.includes(v)) throw new ApiError('Jenis pemulihan mesti BM, Matematik atau Kedua-dua'); return v; };
  H['students.setRemedial'] = ({ id, remedial, note }) => {
    const v = remOk(remedial);
    q('UPDATE students SET remedial=?, remedial_note=COALESCE(?,remedial_note) WHERE id=?').run(v, note == null ? null : String(note).slice(0, 200), id);
    if (!v) q("UPDATE students SET remedial_note=NULL WHERE id=?").run(id);
    return true;
  };
  H['students.setRemedialMany'] = ({ ids = [], remedial }) => {
    const v = remOk(remedial);
    tx(() => { for (const id of ids) q(`UPDATE students SET remedial=?${v ? '' : ', remedial_note=NULL'} WHERE id=?`).run(v, id); });
    return ids.length;
  };
  /** Guru Pemulihan: murid pemulihan bagi kelas yang dijaga + TP BM / Matematik terkini daripada PBD. */
  const pemRole = () => { const r = q("SELECT * FROM roles WHERE name='Guru Pemulihan' AND session_year=?").get(sessionYear()); if (!r) return null; let ids = []; try { ids = JSON.parse(r.class_ids || '[]'); } catch { /* kosong */ } return { ...r, ids }; };
  H['remedial.role'] = () => pemRole();
  H['remedial.list'] = ({ class_id } = {}) => {
    const role = pemRole();
    const all = q('SELECT id, name, level FROM classes WHERE session_year=? ORDER BY name').all(sessionYear());
    const classes = role && role.ids.length ? all.filter((c) => role.ids.includes(c.id)) : all;
    const ids = (class_id ? classes.filter((c) => c.id === Number(class_id)) : classes).map((c) => c.id);
    const subjAll = q('SELECT id, name FROM subjects').all(); const subj = (re) => subjAll.filter((x) => re.test(x.name)).map((x) => x.id);
    const bm = subj(/bahasa melayu|^bm$/i), mt = subj(/matematik|^mt$/i);
    const lastTp = (sid, subs) => { if (!subs.length) return null; const r = q(`SELECT tp FROM pbd WHERE student_id=? AND subject_id IN (${subs.map(() => '?').join(',')}) ORDER BY CASE term WHEN 'Akhir Tahun' THEN 3 WHEN 'Pertengahan Tahun' THEN 2 ELSE 1 END DESC, updated_at DESC LIMIT 1`).get(sid, ...subs); return r ? r.tp : null; };
    const rows = ids.length ? q(`SELECT s.id, s.no, s.name, s.remedial, s.remedial_note, s.class_id, c.name class_name FROM students s JOIN classes c ON c.id=s.class_id
      WHERE s.active=1 AND s.remedial IS NOT NULL AND s.class_id IN (${ids.map(() => '?').join(',')}) ORDER BY c.name, s.no`).all(...ids) : [];
    const out = rows.map((s) => ({ ...s, tpBM: lastTp(s.id, bm), tpMT: lastTp(s.id, mt) }));
    const kind = role ? role.post : null;
    const scoped = kind === 'BM' ? out.filter((s) => s.remedial !== 'Matematik') : kind === 'Matematik' ? out.filter((s) => s.remedial !== 'BM') : out;
    return {
      role, classes, rows: scoped,
      count: { all: scoped.length, bm: scoped.filter((s) => s.remedial !== 'Matematik').length, mt: scoped.filter((s) => s.remedial !== 'BM').length,
        tp1: scoped.filter((s) => (s.remedial !== 'Matematik' && s.tpBM === 1) || (s.remedial !== 'BM' && s.tpMT === 1)).length },
    };
  };
  H['students.setPhoto'] = ({ id, dataUrl }) => {
    const m = /^data:image\/(png|jpeg|jpg);base64,(.+)$/.exec(dataUrl || '');
    if (!m) throw new ApiError('Format gambar tidak disokong');
    const dir = ensureDir(path.join(dataDir, 'gambar'));
    const file = path.join(dir, `murid-${id}.${m[1] === 'png' ? 'png' : 'jpg'}`);
    fs.writeFileSync(file, Buffer.from(m[2], 'base64'));
    q('UPDATE students SET photo=? WHERE id=?').run(file, id); return file;
  };
  H['students.photoData'] = ({ id }) => {
    const s = q('SELECT photo FROM students WHERE id=?').get(id);
    if (!s || !s.photo || !fs.existsSync(s.photo)) return null;
    const ext = s.photo.endsWith('.png') ? 'png' : 'jpeg';
    return `data:image/${ext};base64,${fs.readFileSync(s.photo).toString('base64')}`;
  };
  H['students.search'] = ({ q: term = '', class_id = null, limit = 30 }) => {
    const t = `%${String(term).trim()}%`;
    const rows = q(`SELECT s.*, c.name class_name, (SELECT IFNULL(SUM(count),0) FROM stars WHERE student_id=s.id) stars
      FROM students s JOIN classes c ON c.id=s.class_id
      WHERE s.active=1 AND c.archived=0 AND (s.name LIKE ? OR c.name LIKE ? OR s.matric LIKE ?) ${class_id ? 'AND s.class_id=?' : ''}
      ORDER BY s.name LIMIT ?`).all(...[t, t, t, ...(class_id ? [class_id] : []), limit]);
    return rows.map(studentRow);
  };

  /** Import: rows = [{name, gender?, guardian_name?, guardian_phone?, class?}] — dihuraikan oleh pemanggil (renderer/main). */
  H['students.import'] = ({ class_id, rows, sortAlpha = true }) => {
    const cls = q('SELECT * FROM classes WHERE id=?').get(class_id); if (!cls) throw new ApiError('Kelas tidak dijumpai');
    const clean = (rows || []).map((r) => ({ ...r, name: String(r.name || '').replace(/\s+/g, ' ').trim() })).filter((r) => r.name);
    if (!clean.length) throw new ApiError('Tiada nama murid dijumpai dalam fail');
    const existing = new Set(q('SELECT lower(name) n FROM students WHERE class_id=? AND active=1').all(class_id).map((r) => r.n));
    const fresh = clean.filter((r) => !existing.has(r.name.toLowerCase()));
    if (sortAlpha) fresh.sort(U.byName);
    let no = nextNo(class_id);
    tx(() => {
      for (const r of fresh) {
        q('INSERT INTO students(person_id,name,gender,class_id,no,matric,guardian_name,guardian_phone) VALUES(?,?,?,?,?,?,?,?)')
          .run(U.uid(), r.name, r.gender || null, class_id, no, matricFor(cls, no), r.guardian_name || null, r.guardian_phone || null);
        no++;
      }
    });
    return { added: fresh.length, skipped: clean.length - fresh.length };
  };

  // ---------- Naik kelas & arkib ----------
  H['promote.preview'] = () => {
    const year = sessionYear();
    return H['classes.list']().map((c) => ({ ...c, suggestion: c.level && c.level < 6 ? c.name.replace(String(c.level), String(c.level + 1)) : (c.level >= 6 ? '(Tamat sekolah)' : c.name) }));
  };
  H['promote.run'] = ({ mapping, newYear }) => {
    const year = sessionYear();
    newYear = Number(newYear || year + 1);
    if (newYear <= year) throw new ApiError('Tahun sesi baharu mesti selepas sesi semasa');
    const backup = H['backup.create']({ label: `sebelum-naik-kelas-${year}` });
    const result = { classes: 0, students: 0, graduated: 0, backup };
    tx(() => {
      for (const m of mapping) {
        const old = q('SELECT * FROM classes WHERE id=?').get(m.from);
        const studs = q('SELECT * FROM students WHERE class_id=? AND active=1').all(m.from).sort(U.byName);
        if (!m.to || m.to === '(Tamat sekolah)') { result.graduated += studs.length; continue; }
        let cls = q('SELECT * FROM classes WHERE name=? AND session_year=?').get(m.to, newYear);
        if (!cls) {
          const id = q('INSERT INTO classes(name,level,session_year,code) VALUES(?,?,?,?)').run(m.to, U.classLevel(m.to), newYear, U.classCode(m.to)).lastInsertRowid;
          cls = q('SELECT * FROM classes WHERE id=?').get(id); result.classes++;
        }
        let no = (q('SELECT MAX(no) m FROM students WHERE class_id=?').get(cls.id).m || 0) + 1;
        for (const s of studs) {
          // Nombor murid dijana semula; data peribadi dikekalkan (person_id sama).
          q('INSERT INTO students(person_id,name,gender,class_id,no,matric,guardian_name,guardian_phone,notes,photo,remedial,remedial_note) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
            .run(s.person_id, s.name, s.gender, cls.id, no, matricFor(cls, no), s.guardian_name, s.guardian_phone, s.notes, s.photo, s.remedial, s.remedial_note);
          no++; result.students++;
        }
      }
      q('UPDATE classes SET archived=1 WHERE session_year=?').run(year);
      q('INSERT INTO sessions(year,current,archived_at) VALUES(?,0,datetime(\'now\')) ON CONFLICT(year) DO UPDATE SET archived_at=excluded.archived_at').run(year);
      setS('sessionYear', newYear);
    });
    return result;
  };
  H['archive.sessions'] = () => q("SELECT session_year year, COUNT(DISTINCT c.id) classes, COUNT(s.id) students FROM classes c LEFT JOIN students s ON s.class_id=c.id WHERE c.archived=1 GROUP BY session_year ORDER BY session_year DESC").all();

  // ---------- Subjek, jadual, acara ----------
  H['subjects.list'] = () => q(`SELECT sb.*, (SELECT GROUP_CONCAT(c.name, ' · ') FROM teaching t JOIN classes c ON c.id=t.class_id WHERE t.subject_id=sb.id AND c.archived=0) classes,
    (SELECT COUNT(*) FROM timetable tt WHERE tt.subject_id=sb.id) periods FROM subjects sb ORDER BY sb.name`).all();
  H['subjects.add'] = ({ name, code, color, class_ids = [] }) => {
    name = String(name || '').trim(); if (!name) throw new ApiError('Nama subjek diperlukan');
    const id = q('INSERT INTO subjects(name,code,color) VALUES(?,?,?)').run(name, (code || name.split(/\s+/).map((w) => w[0]).join('').slice(0, 3)).toUpperCase(), color || '#141414').lastInsertRowid;
    for (const c of class_ids) q('INSERT OR IGNORE INTO teaching(subject_id,class_id) VALUES(?,?)').run(id, c);
    return { id };
  };
  H['subjects.update'] = ({ id, name, code, color, class_ids }) => {
    q('UPDATE subjects SET name=COALESCE(?,name), code=COALESCE(?,code), color=COALESCE(?,color) WHERE id=?').run(name ?? null, code ?? null, color ?? null, id);
    if (class_ids) tx(() => { q('DELETE FROM teaching WHERE subject_id=?').run(id); for (const c of class_ids) q('INSERT OR IGNORE INTO teaching(subject_id,class_id) VALUES(?,?)').run(id, c); });
    return true;
  };
  H['subjects.remove'] = ({ id }) => { q('DELETE FROM subjects WHERE id=?').run(id); return true; };
  H['teaching.list'] = () => q('SELECT t.*, sb.name subject, c.name class_name FROM teaching t JOIN subjects sb ON sb.id=t.subject_id JOIN classes c ON c.id=t.class_id WHERE c.archived=0').all();

  // ---------- Waktu persekolahan ----------
  // periods: senarai asas {k, n, t, e, rehat}; special: { [hari]: senarai } untuk hari yang waktunya berbeza (cth. Jumaat);
  // days: hari persekolahan (0=Ahad … 6=Sabtu). Slot jadual disimpan ikut indeks waktu bagi hari itu.
  const normP = (list) => (Array.isArray(list) ? list : []).map((p, i) => ({ k: p.k || `p${i}`, n: String(p.n || ''), t: p.t, e: p.e || null, rehat: !!p.rehat }));
  const ttConfig = () => {
    const special = getS('periodsSpecial', {}) || {};
    return {
      days: getS('schoolDays', [1, 2, 3, 4, 5]),
      periods: normP(getS('periods', DEFAULT_PERIODS)),
      special: Object.fromEntries(Object.entries(special).map(([d, l]) => [d, normP(l)])),
    };
  };
  const periodsFor = (cfg, day) => (cfg.special[day] && cfg.special[day].length ? cfg.special[day] : cfg.periods);
  H['timetable.get'] = () => ({
    ...ttConfig(),
    slots: q('SELECT tt.*, sb.name subject, sb.code, sb.color, c.name class_name FROM timetable tt LEFT JOIN subjects sb ON sb.id=tt.subject_id LEFT JOIN classes c ON c.id=tt.class_id').all(),
  });
  const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
  const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  function checkPeriods(list, label) {
    if (!list.length) throw new ApiError(`${label}: sekurang-kurangnya satu waktu diperlukan`);
    if (list.length > 16) throw new ApiError(`${label}: maksimum 16 waktu sehari`);
    list.forEach((p, i) => {
      if (!String(p.n || '').trim()) throw new ApiError(`${label}: nama waktu ke-${i + 1} kosong`);
      if (!TIME.test(p.t || '') || !TIME.test(p.e || '')) throw new ApiError(`${label}: masa "${p.n}" tidak sah (format JJ:MM)`);
      if (toMin(p.e) <= toMin(p.t)) throw new ApiError(`${label}: "${p.n}" — masa tamat mesti selepas masa mula`);
      if (i && toMin(p.t) < toMin(list[i - 1].e)) throw new ApiError(`${label}: "${p.n}" bertindih dengan "${list[i - 1].n}"`);
    });
  }
  /** Simpan tetapan waktu. Slot jadual dipindahkan mengikut kunci waktu (k) supaya subjek kekal di tempatnya. */
  H['timetable.config'] = ({ days, periods, special = {}, dryRun = false }) => {
    days = [...new Set((days || []).map(Number))].filter((d) => d >= 0 && d <= 6).sort();
    if (!days.length) throw new ApiError('Pilih sekurang-kurangnya satu hari persekolahan');
    const base = normP(periods).map((p) => ({ ...p, n: p.n.trim() }));
    checkPeriods(base, 'Waktu biasa');
    const sp = {};
    for (const [d, l] of Object.entries(special || {})) {
      if (!days.includes(Number(d)) || !l || !l.length) continue;
      const list = normP(l).map((p) => ({ ...p, n: p.n.trim() }));
      checkPeriods(list, `Hari ${['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'][d]}`);
      sp[d] = list;
    }
    const oldCfg = ttConfig();
    const newCfg = { days, periods: base, special: sp };
    const rows = q('SELECT * FROM timetable').all();
    const moves = []; const drops = [];
    for (const r of rows) {
      const oldP = periodsFor(oldCfg, r.day)[r.period];
      const idx = days.includes(r.day) && oldP ? periodsFor(newCfg, r.day).findIndex((p) => p.k === oldP.k) : -1;
      if (idx < 0) drops.push(r); else if (idx !== r.period) moves.push([r, idx]);
    }
    if (dryRun) return { removed: drops.length, moved: moves.length };
    tx(() => {
      for (const r of drops) q('DELETE FROM timetable WHERE id=?').run(r.id);
      for (const [r, idx] of moves) q('UPDATE timetable SET period=? WHERE id=?').run(-1 - idx, r.id);
      q('UPDATE timetable SET period=-1-period WHERE period<0').run();
      setS('schoolDays', days); setS('periods', base); setS('periodsSpecial', sp);
    });
    return { removed: drops.length, moved: moves.length };
  };
  H['timetable.set'] = ({ day, period, subject_id, class_id, label }) => {
    const cfg = ttConfig();
    if (!cfg.days.includes(Number(day)) || !periodsFor(cfg, day)[period]) throw new ApiError('Waktu ini tiada dalam tetapan waktu persekolahan');
    if (!subject_id && !label) { q('DELETE FROM timetable WHERE day=? AND period=?').run(day, period); return true; }
    q('INSERT INTO timetable(day,period,subject_id,class_id,label) VALUES(?,?,?,?,?) ON CONFLICT(day,period) DO UPDATE SET subject_id=excluded.subject_id, class_id=excluded.class_id, label=excluded.label')
      .run(day, period, subject_id || null, class_id || null, label || null);
    return true;
  };
  H['timetable.today'] = () => {
    const d = now(); const day = d.getDay();
    const cfg = ttConfig();
    const periods = cfg.days.includes(day) ? periodsFor(cfg, day) : [];
    const slots = q('SELECT tt.*, sb.name subject, c.name class_name FROM timetable tt LEFT JOIN subjects sb ON sb.id=tt.subject_id LEFT JOIN classes c ON c.id=tt.class_id WHERE day=?').all(day);
    const mins = d.getHours() * 60 + d.getMinutes();
    const toM = toMin;
    const list = periods.map((p, i) => {
      const s = slots.find((x) => x.period === i);
      const start = toM(p.t), end = p.e ? toM(p.e) : start + 60;
      return { i, name: p.n, start: p.t, end: p.e, rehat: !!p.rehat, subject: s ? s.subject || s.label : (p.rehat ? 'Rehat' : null), class_name: s ? s.class_name : null,
        status: mins >= end ? 'past' : mins >= start ? 'now' : 'later', minsTo: start - mins };
    });
    const next = list.find((p) => p.status === 'later' && p.subject && !p.rehat);
    return { day, list, next, schoolDay: cfg.days.includes(day) };
  };

  const evRow = (e) => ({ ...e, all_day: !!e.all_day, show_dash: !!e.show_dash, done: !!e.done });
  H['events.list'] = ({ from, to } = {}) => q(`SELECT * FROM events WHERE (? IS NULL OR date>=?) AND (? IS NULL OR date<=?) ORDER BY date, time`).all(from || null, from || null, to || null, to || null).map(evRow);
  H['events.upcoming'] = ({ days = 30 } = {}) => {
    const from = iso(); const t = new Date(now()); t.setDate(t.getDate() + days);
    return H['events.list']({ from, to: U.today(t) }).filter((e) => !e.done);
  };
  H['events.add'] = (e) => {
    const title = String(e.title || '').trim(); if (!title) throw new ApiError('Sila isi tajuk acara.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date || '')) throw new ApiError('Tarikh tidak sah');
    const info = q('INSERT INTO events(title,type,date,time,all_day,location,remind_days,repeat,show_dash,note,source) VALUES(?,?,?,?,?,?,?,?,?,?,?)')
      .run(title, e.type || 'Peribadi', e.date, e.all_day ? null : (e.time || null), e.all_day ? 1 : 0, e.location || null, e.remind_days ?? 1, e.repeat || 'none', e.show_dash === false ? 0 : 1, e.note || null, e.source || null);
    return { id: info.lastInsertRowid };
  };
  H['events.update'] = ({ id, ...e }) => {
    const cols = ['title', 'type', 'date', 'time', 'all_day', 'location', 'remind_days', 'repeat', 'show_dash', 'note', 'done'];
    const set = cols.filter((c) => e[c] !== undefined);
    if (set.length) q(`UPDATE events SET ${set.map((c) => `${c}=?`).join(',')} WHERE id=?`).run(...set.map((c) => (typeof e[c] === 'boolean' ? (e[c] ? 1 : 0) : e[c])), id);
    return true;
  };
  H['events.remove'] = ({ id }) => { q('DELETE FROM events WHERE id=?').run(id); return true; };

  // ---------- Peringatan ----------
  /** Jana peringatan yang sudah tiba masanya. Dipanggil oleh penjadual setiap minit. */
  H['reminders.tick'] = () => {
    const st = license.status();
    if (!st.can.peringatan) return [];
    const prefs = getS('notify', { win: true, sound: true, morning: true, ev: true, cls: false, clsMin: 5, days: [1, 2, 3, 4, 5], quietFrom: '18:00', quietTo: '06:30', skipHol: true });
    const d = now(); const nowIso = d.toISOString();
    const created = [];
    const add = (kind, ref, title, body, due) => {
      const r = q('INSERT OR IGNORE INTO reminders(kind,ref_id,title,body,due_at) VALUES(?,?,?,?,?)').run(kind, ref, title, body, due);
      if (r.changes) created.push({ id: r.lastInsertRowid, kind, title, body, due_at: due });
    };
    if (prefs.ev !== false) {
      for (const e of H['events.upcoming']({ days: 8 })) {
        if (e.remind_days < 0) continue;
        const [y, m, dd] = e.date.split('-').map(Number);
        const [hh, mm] = (e.time || '07:00').split(':').map(Number);
        const due = new Date(y, m - 1, dd - e.remind_days, e.remind_days ? 7 : Math.max(0, hh - 1), e.remind_days ? 0 : mm);
        if (due <= d) {
          const when = e.date === iso() ? 'hari ini' : U.fmtDate(e.date, { day: true });
          add('event', e.id, `${e.title}${e.date === iso() ? '' : ' — ' + (e.remind_days === 1 ? 'esok' : when)}`, [when, e.time, e.location].filter(Boolean).join(' · '), due.toISOString());
        }
      }
    }
    if (prefs.cls && (prefs.days || []).includes(d.getDay())) {
      const tt = H['timetable.today']();
      for (const p of tt.list) {
        if (!p.subject || p.rehat || p.status !== 'later') continue;
        if (p.minsTo <= (prefs.clsMin || 5) && p.minsTo >= 0) add('class', d.getDay() * 100 + p.i, `${p.subject}${p.class_name ? ' · ' + p.class_name : ''}`, `${p.name} · ${p.start}${p.end ? ' – ' + p.end : ''} · ${p.minsTo} minit lagi`, `${iso()}T${p.start}`);
      }
    }
    if (created.length) emit('reminders', created);
    return created;
  };
  H['reminders.pending'] = () => q("SELECT * FROM reminders WHERE status='pending' AND (snooze_until IS NULL OR snooze_until<=?) ORDER BY due_at DESC LIMIT 50").all(now().toISOString());
  H['reminders.done'] = ({ id }) => { const r = q('SELECT * FROM reminders WHERE id=?').get(id); q("UPDATE reminders SET status='done' WHERE id=?").run(id); if (r && r.kind === 'event') q('UPDATE events SET done=1 WHERE id=?').run(r.ref_id); return true; };
  H['reminders.snooze'] = ({ id, minutes = 60 }) => { const t = new Date(now().getTime() + minutes * 60000).toISOString(); q('UPDATE reminders SET snooze_until=? WHERE id=?').run(t, id); return true; };
  H['reminders.dismissAll'] = () => { q("UPDATE reminders SET shown=1 WHERE status='pending'").run(); return true; };

  // ---------- Bintang ----------
  H['stars.categories'] = () => getS('starCats', DEFAULT_STAR_CATS);
  H['stars.give'] = ({ student_ids, category, count = 1, note }) => {
    if (!student_ids || !student_ids.length) throw new ApiError('Pilih sekurang-kurangnya seorang murid');
    tx(() => { for (const id of student_ids) q('INSERT INTO stars(student_id,category,count,note,date) VALUES(?,?,?,?,?)').run(id, category || 'Umum', count, note || null, iso()); });
    return student_ids.length;
  };
  H['stars.undo'] = ({ id }) => { q('DELETE FROM stars WHERE id=?').run(id); return true; };
  H['stars.board'] = ({ class_id, period = 'all' }) => {
    const since = period === 'week' ? U.today(new Date(now().getTime() - 6 * 864e5)) : period === 'month' ? iso().slice(0, 8) + '01' : '0000-00-00';
    return q(`SELECT s.id, s.no, s.name, IFNULL(SUM(st.count),0) total FROM students s LEFT JOIN stars st ON st.student_id=s.id AND st.date>=?
      WHERE s.class_id=? AND s.active=1 GROUP BY s.id ORDER BY total DESC, s.no`).all(since, class_id).map(studentRow);
  };
  H['stars.recent'] = ({ limit = 15 } = {}) => q('SELECT st.*, s.name, c.name class_name FROM stars st JOIN students s ON s.id=st.student_id JOIN classes c ON c.id=s.class_id ORDER BY st.id DESC LIMIT ?').all(limit);

  // ---------- PBD ----------
  H['pbd.grid'] = ({ class_id, subject_id, term = 'Semasa' }) => {
    const studs = H['students.list']({ class_id });
    const recs = q('SELECT * FROM pbd WHERE subject_id=? AND term=? AND student_id IN (SELECT id FROM students WHERE class_id=?)').all(subject_id, term, class_id);
    const map = new Map(recs.map((r) => [r.student_id, r]));
    // Tarikh TP diberi & bilangan perubahan (sejarah) bagi setiap murid
    const hs = new Map(q(`SELECT student_id, COUNT(*) n, MAX(id) last FROM pbd_history WHERE subject_id=? AND term=? AND tp IS NOT NULL
      AND student_id IN (SELECT id FROM students WHERE class_id=?) GROUP BY student_id`).all(subject_id, term, class_id).map((h) => [h.student_id, h]));
    const rows = studs.map((s) => {
      const r = map.get(s.id), h = hs.get(s.id);
      return { ...s, tp: r ? r.tp : null, pbdNote: r ? r.note : null, given_at: r ? r.updated_at : null, hist: h ? h.n : 0 };
    });
    const dist = [1, 2, 3, 4, 5, 6].map((tp) => rows.filter((r) => r.tp === tp).length);
    const filled = rows.filter((r) => r.tp).length;
    const avg = filled ? rows.reduce((a, r) => a + (r.tp || 0), 0) / filled : null;
    return { rows, dist, filled, avg: avg && Math.round(avg * 10) / 10 };
  };
  H['pbd.set'] = ({ student_id, subject_id, tp, term = 'Semasa', note }) => {
    const cur = q('SELECT tp FROM pbd WHERE student_id=? AND subject_id=? AND term=?').get(student_id, subject_id, term);
    if (tp == null) {
      if (cur) { q('DELETE FROM pbd WHERE student_id=? AND subject_id=? AND term=?').run(student_id, subject_id, term); q('INSERT INTO pbd_history(student_id,subject_id,term,tp) VALUES(?,?,?,NULL)').run(student_id, subject_id, term); }
      return true;
    }
    if (!(tp >= 1 && tp <= 6)) throw new ApiError('TP mesti 1 hingga 6');
    if (cur && cur.tp === tp) { if (note != null) q('UPDATE pbd SET note=? WHERE student_id=? AND subject_id=? AND term=?').run(note, student_id, subject_id, term); return true; }
    // Tarikh direkod automatik setiap kali TP diberi / ditukar
    q('INSERT INTO pbd_history(student_id,subject_id,term,tp) VALUES(?,?,?,?)').run(student_id, subject_id, term, tp);
    q(`INSERT INTO pbd(student_id,subject_id,tp,term,note,updated_at) VALUES(?,?,?,?,?,datetime('now'))
       ON CONFLICT(student_id,subject_id,term) DO UPDATE SET tp=excluded.tp, note=COALESCE(excluded.note,pbd.note), updated_at=excluded.updated_at`).run(student_id, subject_id, tp, term, note || null);
    return true;
  };
  H['pbd.setMany'] = ({ items }) => { tx(() => items.forEach((i) => H['pbd.set'](i))); return items.length; };
  /** Eksport mesra sistem KPM: susunan Bil, Nama, TP — untuk disalin ke sistem rasmi. */
  // Lajur "Tarikh TP diberi" di hujung — Bil, Nama, TP kekal di kedudukan asal
  const localDate = (sqlUtc) => { if (!sqlUtc) return ''; const d = new Date(String(sqlUtc).replace(' ', 'T') + 'Z'); return U.fmtDate(`${d.getFullYear()}-${U.pad2(d.getMonth() + 1)}-${U.pad2(d.getDate())}`, { short: true }); };
  H['pbd.exportRows'] = ({ class_id, subject_id, term = 'Semasa' }) => H['pbd.grid']({ class_id, subject_id, term }).rows.map((r) => ({ Bil: r.no, Nama: r.name, TP: r.tp || '', 'Tarikh TP diberi': r.tp ? localDate(r.given_at) : '' }));
  /** Sejarah TP seorang murid bagi satu subjek & penggal (terkini dahulu). */
  H['pbd.history'] = ({ student_id, subject_id, term = 'Semasa' }) =>
    q('SELECT tp, at FROM pbd_history WHERE student_id=? AND subject_id=? AND term=? ORDER BY id DESC').all(student_id, subject_id, term);
  H['pbd.studentAverage'] = ({ student_id }) => { const r = q('SELECT AVG(tp) a FROM pbd WHERE student_id=?').get(student_id); return r.a ? Math.round(r.a * 10) / 10 : null; };

  // ---------- Peperiksaan & OMR ----------
  const examRow = (e) => e && ({ ...e, answer_key: U.J(e.answer_key, []) });
  H['exams.list'] = ({ class_id } = {}) => q(`SELECT e.*, sb.name subject, c.name class_name,
      (SELECT COUNT(*) FROM exam_results r WHERE r.exam_id=e.id) results,
      (SELECT ROUND(AVG(percent),1) FROM exam_results r WHERE r.exam_id=e.id) avg,
      (SELECT ROUND(AVG(score),1) FROM exam_results r WHERE r.exam_id=e.id) avg_score
      FROM exams e LEFT JOIN subjects sb ON sb.id=e.subject_id LEFT JOIN classes c ON c.id=e.class_id
      WHERE (? IS NULL OR e.class_id=?) ORDER BY e.date DESC, e.id DESC`).all(class_id || null, class_id || null).map(examRow);
  H['exams.get'] = ({ id }) => examRow(q('SELECT e.*, sb.name subject, c.name class_name, (SELECT COUNT(*) FROM exam_results r WHERE r.exam_id=e.id) results FROM exams e LEFT JOIN subjects sb ON sb.id=e.subject_id LEFT JOIN classes c ON c.id=e.class_id WHERE e.id=?').get(id));
  // ---------- Jenis peperiksaan (ditetapkan guru): markah Peratus (%) atau TP (1–6) ----------
  const MARK_TYPES = ['pct', 'tp'];
  H['examTypes.list'] = () => q(`SELECT t.*, (SELECT COUNT(*) FROM exams e WHERE e.kind=t.name COLLATE NOCASE) used FROM exam_types t ORDER BY t.sort, t.id`).all();
  const typeOf = (kind) => q('SELECT * FROM exam_types WHERE name=? COLLATE NOCASE').get(String(kind || ''));
  H['examTypes.add'] = ({ name, mark_type = 'pct' }) => {
    name = String(name || '').trim().slice(0, 40); if (!name) throw new ApiError('Nama jenis diperlukan');
    if (!MARK_TYPES.includes(mark_type)) throw new ApiError('Jenis markah mesti Peratus atau TP');
    if (typeOf(name)) throw new ApiError(`Jenis "${name}" sudah wujud`);
    const sort = (q('SELECT MAX(sort) m FROM exam_types').get().m || 0) + 1;
    return { id: q('INSERT INTO exam_types(name, mark_type, sort) VALUES(?,?,?)').run(name, mark_type, sort).lastInsertRowid };
  };
  /** Nama baharu dikemas kini pada peperiksaan sedia ada. Jenis markah hanya untuk peperiksaan BAHARU. */
  H['examTypes.update'] = ({ id, name, mark_type }) => {
    const t = q('SELECT * FROM exam_types WHERE id=?').get(id); if (!t) throw new ApiError('Jenis tidak dijumpai');
    const nm = name == null ? t.name : String(name).trim().slice(0, 40);
    if (!nm) throw new ApiError('Nama jenis diperlukan');
    const other = typeOf(nm); if (other && other.id !== t.id) throw new ApiError(`Jenis "${nm}" sudah wujud`);
    const mt = mark_type == null ? t.mark_type : mark_type; if (!MARK_TYPES.includes(mt)) throw new ApiError('Jenis markah mesti Peratus atau TP');
    tx(() => {
      q('UPDATE exam_types SET name=?, mark_type=? WHERE id=?').run(nm, mt, id);
      if (nm !== t.name) q('UPDATE exams SET kind=? WHERE kind=? COLLATE NOCASE').run(nm, t.name);
    });
    return true;
  };
  H['examTypes.remove'] = ({ id }) => {
    if (q('SELECT COUNT(*) c FROM exam_types').get().c <= 1) throw new ApiError('Sekurang-kurangnya satu jenis peperiksaan diperlukan');
    q('DELETE FROM exam_types WHERE id=?').run(id); // peperiksaan sedia ada kekal dengan nama jenisnya
    return true;
  };
  H['examTypes.move'] = ({ ids }) => { tx(() => (ids || []).forEach((id, i) => q('UPDATE exam_types SET sort=? WHERE id=?').run(i + 1, id))); return true; };

  H['exams.add'] = ({ name, kind, subject_id, class_id, date, questions = 40, options = 4, method, mark_type }) => {
    name = String(name || '').trim(); if (!name) throw new ApiError('Nama peperiksaan diperlukan');
    const t = typeOf(kind);
    const mt = mark_type || (t ? t.mark_type : 'pct');
    if (!MARK_TYPES.includes(mt)) throw new ApiError('Jenis markah mesti Peratus atau TP');
    // Markah TP sentiasa diisi terus — borang OMR hanya untuk markah peratus
    const how = mt === 'tp' ? 'manual' : (method === 'manual' ? 'manual' : 'omr');
    if (how === 'omr' && ![20, 40, 60].includes(Number(questions))) throw new ApiError('Bilangan soalan mesti 20, 40 atau 60');
    const nq = how === 'omr' ? Number(questions) : 40;
    const id = q('INSERT INTO exams(name,kind,subject_id,class_id,date,questions,options,answer_key,mark_type,method) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .run(name, kind || 'Ujian', subject_id || null, class_id || null, date || iso(), nq, Number(options), JSON.stringify(Array(nq).fill(null)), mt, how).lastInsertRowid;
    return { id };
  };
  /** Isi markah terus (peperiksaan "isi markah"): % 0–100 atau TP 1–6. value kosong = padam markah murid itu. */
  H['exams.setMark'] = ({ exam_id, student_id, value }) => {
    const e = H['exams.get']({ id: exam_id }); if (!e) throw new ApiError('Peperiksaan tidak dijumpai');
    if (e.method !== 'manual') throw new ApiError('Peperiksaan ini menggunakan borang OMR');
    if (value === '' || value == null) { q('DELETE FROM exam_results WHERE exam_id=? AND student_id=?').run(exam_id, student_id); return { cleared: true }; }
    let v = Number(String(value).replace(',', '.'));
    if (e.mark_type === 'tp') { if (!Number.isInteger(v) || v < 1 || v > 6) throw new ApiError('TP mesti nombor 1 hingga 6'); }
    else { if (!Number.isFinite(v) || v < 0 || v > 100) throw new ApiError('Markah mesti antara 0 dan 100'); v = Math.round(v * 10) / 10; }
    q(`INSERT INTO exam_results(exam_id,student_id,student_no,answers,score,percent,source,needs_review) VALUES(?,?,(SELECT no FROM students WHERE id=?),'[]',?,?,'manual',0)
       ON CONFLICT(exam_id,student_id) DO UPDATE SET score=excluded.score, percent=excluded.percent, source='manual', needs_review=0`)
      .run(exam_id, student_id, student_id, v, e.mark_type === 'tp' ? null : v);
    return { value: v };
  };
  /** Isi banyak markah sekali gus (cth. tampal satu lajur dari Excel). */
  H['exams.setMarks'] = ({ exam_id, items }) => {
    const bad = [];
    tx(() => (items || []).forEach((it) => { try { H['exams.setMark']({ exam_id, ...it }); } catch (x) { bad.push({ student_id: it.student_id, error: x.message }); } }));
    return { saved: (items || []).length - bad.length, bad };
  };
  H['exams.setKey'] = ({ id, key }) => {
    const e = H['exams.get']({ id });
    const k = Array.from({ length: e.questions }, (_, i) => (key[i] ? String(key[i]).toUpperCase() : null));
    q('UPDATE exams SET answer_key=? WHERE id=?').run(JSON.stringify(k), id);
    // Kira semula markah sedia ada (hanya keputusan yang mempunyai jawapan A–E)
    if (e.method === 'manual') return true;
    for (const r of q("SELECT * FROM exam_results WHERE exam_id=? AND answers!='[]'").all(id)) {
      const g = gradeOmr(U.J(r.answers, []), k);
      q('UPDATE exam_results SET score=?, percent=? WHERE id=?').run(g.correct, g.percent, r.id);
    }
    return true;
  };
  H['exams.update'] = ({ id, name, kind, date, subject_id, questions, options, method, mark_type }) => {
    const e = H['exams.get']({ id }); if (!e) throw new ApiError('Peperiksaan tidak dijumpai');
    // Jenis markah / cara markah hanya boleh ditukar sebelum ada keputusan
    const nmt = mark_type || e.mark_type, nhow = nmt === 'tp' ? 'manual' : (method || e.method);
    if (!MARK_TYPES.includes(nmt)) throw new ApiError('Jenis markah mesti Peratus atau TP');
    if (nmt !== e.mark_type || nhow !== e.method) {
      if (e.results) throw new ApiError(`Jenis markah / cara markah tidak boleh ditukar kerana sudah ada ${e.results} keputusan. Padam peperiksaan ini dan cipta yang baharu jika perlu.`);
      q('UPDATE exams SET mark_type=?, method=? WHERE id=?').run(nmt, nhow, id);
      e.method = nhow; e.mark_type = nmt;
    }
    if (e.method === 'manual') { questions = e.questions; options = e.options; }
    const nq = questions == null ? e.questions : Number(questions), no = options == null ? e.options : Number(options);
    if (![20, 40, 60].includes(nq)) throw new ApiError('Bilangan soalan mesti 20, 40 atau 60');
    if (![4, 5].includes(no)) throw new ApiError('Pilihan jawapan mesti A–D atau A–E');
    tx(() => {
      if (nq !== e.questions || no !== e.options) {
        // Jenis borang hanya boleh ditukar sebelum ada keputusan — markah lama dikira daripada borang lama
        if (e.results) throw new ApiError(`Bilangan soalan / pilihan tidak boleh ditukar kerana sudah ada ${e.results} keputusan. Padam keputusan itu dahulu, atau padam peperiksaan ini dan cipta yang baharu.`);
        const allowed = ['A', 'B', 'C', 'D', 'E'].slice(0, no);
        const key = Array.from({ length: nq }, (_, i) => (e.answer_key[i] && allowed.includes(e.answer_key[i]) ? e.answer_key[i] : null));
        q('UPDATE exams SET questions=?, options=?, answer_key=? WHERE id=?').run(nq, no, JSON.stringify(key), id);
      }
      q('UPDATE exams SET name=COALESCE(?,name), kind=COALESCE(?,kind), date=COALESCE(?,date), subject_id=? WHERE id=?')
        .run(name ? String(name).trim() : null, kind ?? null, date ?? null, subject_id === undefined ? e.subject_id : (subject_id || null), id);
    });
    return H['exams.get']({ id });
  };
  /** Padam peperiksaan beserta semua keputusan & gambar imbasannya. */
  H['exams.remove'] = ({ id }) => {
    const e = H['exams.get']({ id }); if (!e) throw new ApiError('Peperiksaan tidak dijumpai');
    q('DELETE FROM exams WHERE id=?').run(id);
    try { fs.rmSync(path.join(dataDir, 'imbasan', String(id)), { recursive: true, force: true }); } catch { /* abaikan */ }
    return { removed: e.results };
  };
  H['exams.results'] = ({ id }) => {
    const e = H['exams.get']({ id });
    const studs = e.class_id ? H['students.list']({ class_id: e.class_id }) : [];
    const res = q('SELECT * FROM exam_results WHERE exam_id=?').all(id).map((r) => ({ ...r, answers: U.J(r.answers, []), flags: U.J(r.flags, []) }));
    const byStudent = new Map(res.filter((r) => r.student_id).map((r) => [r.student_id, r]));
    const rows = studs.map((s) => ({ student: s, result: byStudent.get(s.id) || null }));
    const unmatched = res.filter((r) => !r.student_id);
    return { exam: e, rows, unmatched, done: res.filter((r) => r.student_id).length, total: studs.length };
  };
  H['exams.itemAnalysis'] = ({ id }) => {
    need('itemAnalysis');
    const e = H['exams.get']({ id });
    const res = q('SELECT answers FROM exam_results WHERE exam_id=? AND student_id IS NOT NULL').all(id).map((r) => U.J(r.answers, []));
    const n = res.length;
    const items = e.answer_key.map((k, i) => {
      const counts = {}; let correct = 0;
      for (const a of res) { const v = a[i] || '-'; counts[v] = (counts[v] || 0) + 1; if (k && a[i] === k) correct++; }
      return { q: i + 1, key: k, correct, wrongPct: n && k ? Math.round(((n - correct) / n) * 100) : null, counts };
    });
    const hardest = items.filter((i) => i.wrongPct != null).sort((a, b) => b.wrongPct - a.wrongPct).slice(0, 5);
    const pcts = q('SELECT percent FROM exam_results WHERE exam_id=? AND student_id IS NOT NULL').all(id).map((r) => r.percent || 0);
    const grades = { A: 0, B: 0, C: 0, D: 0, E: 0 }; pcts.forEach((p) => grades[U.grade(p)]++);
    return { n, items, hardest, grades, avg: n ? Math.round((pcts.reduce((a, b) => a + b, 0) / n) * 10) / 10 : null, pass: n ? Math.round((pcts.filter((p) => p >= 40).length / n) * 100) : null };
  };
  H['exams.setManual'] = ({ exam_id, student_id, answers, score }) => {
    const e = H['exams.get']({ id: exam_id });
    let sc = score, pct = null, ans = answers || [];
    if (answers) { const g = gradeOmr(answers, e.answer_key); sc = g.correct; pct = g.percent; }
    else if (score != null) pct = e.max_score ? Math.round((score / e.max_score) * 1000) / 10 : score;
    q(`INSERT INTO exam_results(exam_id,student_id,student_no,answers,score,percent,source,needs_review) VALUES(?,?,(SELECT no FROM students WHERE id=?),?,?,?,'manual',0)
       ON CONFLICT(exam_id,student_id) DO UPDATE SET answers=excluded.answers, score=excluded.score, percent=excluded.percent, source='manual', needs_review=0`).run(exam_id, student_id, student_id, JSON.stringify(ans), sc, pct);
    return { score: sc, percent: pct };
  };
  H['exams.assignResult'] = ({ result_id, student_id }) => {
    const r = q('SELECT * FROM exam_results WHERE id=?').get(result_id);
    const clash = q('SELECT id FROM exam_results WHERE exam_id=? AND student_id=?').get(r.exam_id, student_id);
    tx(() => { if (clash) q('DELETE FROM exam_results WHERE id=?').run(clash.id); q('UPDATE exam_results SET student_id=?, student_no=(SELECT no FROM students WHERE id=?), needs_review=0 WHERE id=?').run(student_id, student_id, result_id); });
    return true;
  };
  H['exams.removeResult'] = ({ result_id }) => { q('DELETE FROM exam_results WHERE id=?').run(result_id); return true; };
  H['exams.markReviewed'] = ({ result_id, answers }) => {
    const r = q('SELECT * FROM exam_results WHERE id=?').get(result_id);
    const e = H['exams.get']({ id: r.exam_id });
    const ans = answers || U.J(r.answers, []);
    const g = gradeOmr(ans, e.answer_key);
    q("UPDATE exam_results SET answers=?, score=?, percent=?, needs_review=0, flags='[]' WHERE id=?").run(JSON.stringify(ans), g.correct, g.percent, result_id);
    return g;
  };
  H['omr.formSvg'] = ({ questions, options = 4, header = {}, show = {} }) => formSvg({ questions, options, header, show });
  H['omr.layout'] = ({ questions, options = 4 }) => layout(questions, options);
  H['omr.monthlyUsage'] = () => {
    const m = iso().slice(0, 7);
    return q("SELECT COUNT(DISTINCT exam_id) c FROM exam_results WHERE source='scan' AND substr(created_at,1,7)=?").get(m).c;
  };
  /** Proses satu gambar imbasan untuk peperiksaan tertentu. */
  H['omr.process'] = ({ exam_id, image, keepImage = true }) => {
    need();
    const e = H['exams.get']({ id: exam_id }); if (!e) throw new ApiError('Peperiksaan tidak dijumpai');
    const st = license.status();
    if (st.can.omrMonthlyLimit) {
      const used = q("SELECT COUNT(DISTINCT exam_id) c FROM exam_results WHERE source='scan' AND substr(created_at,1,7)=? AND exam_id<>?").get(iso().slice(0, 7), exam_id).c;
      if (used >= st.can.omrMonthlyLimit) throw new ApiError(`Had imbasan pakej Basic (${st.can.omrMonthlyLimit} ujian sebulan) telah dicapai`, 'advance');
    }
    const buf = Buffer.isBuffer(image) ? image : Buffer.from(String(image).replace(/^data:image\/\w+;base64,/, ''), 'base64');
    const d = detect(buf, { questions: e.questions, options: e.options });
    if (!d.ok) return { ok: false, error: d.error };
    let student = null;
    if (d.studentNo != null && e.class_id) student = q('SELECT * FROM students WHERE class_id=? AND no=? AND active=1').get(e.class_id, d.studentNo);
    const g = gradeOmr(d.answers, e.answer_key);
    let imgPath = null;
    if (keepImage) {
      const dir = ensureDir(path.join(dataDir, 'imbasan', String(exam_id)));
      imgPath = path.join(dir, `${Date.now()}-${d.studentNo ?? 'x'}.jpg`);
      fs.writeFileSync(imgPath, buf);
    }
    const needs = d.needsReview || !student ? 1 : 0;
    let resultId;
    let replaced = false;
    if (student) {
      replaced = !!q('SELECT id FROM exam_results WHERE exam_id=? AND student_id=?').get(exam_id, student.id);
      q(`INSERT INTO exam_results(exam_id,student_id,student_no,answers,flags,score,percent,source,image,needs_review) VALUES(?,?,?,?,?,?,?,'scan',?,?)
         ON CONFLICT(exam_id,student_id) DO UPDATE SET answers=excluded.answers, flags=excluded.flags, score=excluded.score, percent=excluded.percent, source='scan', image=excluded.image, needs_review=excluded.needs_review, created_at=datetime('now')`)
        .run(exam_id, student.id, d.studentNo, JSON.stringify(d.answers), JSON.stringify(d.flagged), g.correct, g.percent, imgPath, needs);
      resultId = q('SELECT id FROM exam_results WHERE exam_id=? AND student_id=?').get(exam_id, student.id).id;
    } else {
      resultId = q(`INSERT INTO exam_results(exam_id,student_id,student_no,answers,flags,score,percent,source,image,needs_review) VALUES(?,NULL,?,?,?,?,?,'scan',?,1)`)
        .run(exam_id, d.studentNo, JSON.stringify(d.answers), JSON.stringify(d.flagged), g.correct, g.percent, imgPath).lastInsertRowid;
    }
    const out = {
      ok: true, resultId, replaced, studentNo: d.studentNo, student: student ? studentRow(student) : null,
      score: g.correct, total: g.total, percent: g.percent, flagged: d.flagged, needsReview: !!needs,
      keyMissing: g.total === 0, answers: d.answers, overlay: d.overlay,
    };
    emit('omr:result', { exam_id, ...out, overlay: undefined });
    return out;
  };
  H['omr.resultImage'] = ({ result_id }) => {
    const r = q('SELECT image FROM exam_results WHERE id=?').get(result_id);
    if (!r || !r.image || !fs.existsSync(r.image)) return null;
    return `data:image/jpeg;base64,${fs.readFileSync(r.image).toString('base64')}`;
  };

  // ---------- Sasaran TOV/OTR/ETR ----------
  H['targets.grid'] = ({ class_id, subject_id, rise = 10 }) => {
    need('sasaran');
    const studs = H['students.list']({ class_id });
    const recs = new Map(q('SELECT * FROM targets WHERE subject_id=? AND student_id IN (SELECT id FROM students WHERE class_id=?)').all(subject_id, class_id).map((r) => [r.student_id, r]));
    const examPct = (kind) => {
      const ex = q("SELECT id FROM exams WHERE class_id=? AND subject_id=? AND kind=? AND mark_type='pct' ORDER BY date DESC LIMIT 1").get(class_id, subject_id, kind);
      if (!ex) return new Map();
      return new Map(q('SELECT student_id, percent FROM exam_results WHERE exam_id=?').all(ex.id).map((r) => [r.student_id, r.percent]));
    };
    const ar1 = examPct('PPT'), ar2 = examPct('UASA');
    const rows = studs.map((s) => {
      const t = recs.get(s.id) || {};
      const tov = t.tov ?? null;
      const etr = t.manual && t.etr != null ? t.etr : (tov != null ? Math.min(100, tov + rise) : null);
      const step = tov != null && etr != null ? (etr - tov) / 3 : null;
      const otr1 = t.manual && t.otr1 != null ? t.otr1 : (step != null ? Math.round(tov + step) : null);
      const otr2 = t.manual && t.otr2 != null ? t.otr2 : (step != null ? Math.round(tov + step * 2) : null);
      const a1 = t.ar1 ?? ar1.get(s.id) ?? null, a2 = t.ar2 ?? ar2.get(s.id) ?? null;
      const latest = a2 ?? a1;
      const target = a2 != null ? etr : otr1;
      const diff = latest != null && target != null ? Math.round(latest - target) : null;
      const status = diff == null ? null : diff >= 5 ? 'Melepasi' : diff >= 0 ? 'Capai' : diff >= -5 ? 'Hampir' : 'Bawah sasaran';
      return { ...s, tov, otr1, otr2, etr, ar1: a1, ar2: a2, diff, status, gTov: U.grade(tov), gLatest: U.grade(latest), gEtr: U.grade(etr), manual: !!t.manual };
    });
    const hc = (key) => { const g = { A: 0, B: 0, C: 0, D: 0, E: 0 }; rows.forEach((r) => { const x = U.grade(r[key]); if (x) g[x]++; }); return g; };
    const passPct = (key) => { const v = rows.filter((r) => r[key] != null); return v.length ? Math.round((v.filter((r) => r[key] >= 40).length / v.length) * 100) : null; };
    const avg = (key) => { const v = rows.map((r) => r[key]).filter((x) => x != null); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };
    return {
      rows, headcount: { tov: hc('tov'), etr: hc('etr'), latest: hc(rows.some((r) => r.ar2 != null) ? 'ar2' : 'ar1') },
      pass: { tov: passPct('tov'), etr: passPct('etr'), latest: passPct(rows.some((r) => r.ar2 != null) ? 'ar2' : 'ar1') },
      avg: { tov: avg('tov'), otr1: avg('otr1'), otr2: avg('otr2'), etr: avg('etr'), ar1: avg('ar1'), ar2: avg('ar2') },
      intervention: rows.filter((r) => r.status === 'Bawah sasaran' || (r.status === 'Hampir' && r.diff <= -3)),
    };
  };
  H['targets.set'] = ({ student_id, subject_id, ...f }) => {
    need('sasaran');
    const cur = q('SELECT * FROM targets WHERE student_id=? AND subject_id=?').get(student_id, subject_id);
    const v = { tov: null, otr1: null, otr2: null, etr: null, ar1: null, ar2: null, manual: 0, ...(cur || {}), ...f };
    if (f.etr !== undefined || f.otr1 !== undefined || f.otr2 !== undefined) v.manual = 1;
    q(`INSERT INTO targets(student_id,subject_id,tov,otr1,otr2,etr,ar1,ar2,manual) VALUES(?,?,?,?,?,?,?,?,?)
       ON CONFLICT(student_id,subject_id) DO UPDATE SET tov=excluded.tov, otr1=excluded.otr1, otr2=excluded.otr2, etr=excluded.etr, ar1=excluded.ar1, ar2=excluded.ar2, manual=excluded.manual`)
      .run(student_id, subject_id, v.tov, v.otr1, v.otr2, v.etr, v.ar1, v.ar2, v.manual ? 1 : 0);
    return true;
  };
  // ---------- Sasaran dalam TP (Tahap 1) ----------
  const tSet = (class_id, subject_id) => {
    const c = q('SELECT id, name, level FROM classes WHERE id=?').get(class_id);
    if (!c) throw new ApiError('Kelas tidak dijumpai');
    const level = c.level ?? U.classLevel(c.name);
    const s = q('SELECT * FROM target_settings WHERE class_id=? AND subject_id=?').get(class_id, subject_id) || {};
    const auto = level != null && level <= 3 ? 'tp' : 'pct';
    return { mode: s.mode || auto, auto, explicit: !!s.mode, level, rise_tp: s.rise_tp || 1, min3: s.min3 == null ? true : !!s.min3 };
  };
  H['targets.settings'] = ({ class_id, subject_id }) => { need('sasaran'); return tSet(class_id, subject_id); };
  H['targets.setSettings'] = ({ class_id, subject_id, mode, rise_tp, min3 }) => {
    need('sasaran');
    const cur = tSet(class_id, subject_id);
    const m = mode === undefined ? (cur.explicit ? cur.mode : null) : (mode === 'auto' || mode === cur.auto ? null : mode);
    if (m != null && !['tp', 'pct'].includes(m)) throw new ApiError('Ukuran mesti TP atau peratus');
    const r = rise_tp === undefined ? cur.rise_tp : Number(rise_tp);
    if (![1, 2].includes(r)) throw new ApiError('Kenaikan TP mesti +1 atau +2');
    const mn = min3 === undefined ? cur.min3 : !!min3;
    q(`INSERT INTO target_settings(class_id,subject_id,mode,rise_tp,min3) VALUES(?,?,?,?,?)
       ON CONFLICT(class_id,subject_id) DO UPDATE SET mode=excluded.mode, rise_tp=excluded.rise_tp, min3=excluded.min3`).run(class_id, subject_id, m, r, mn ? 1 : 0);
    return tSet(class_id, subject_id);
  };
  /** TP daripada PBD bagi murid kelas ini; lepas=true → TP murid yang sama (person_id) di kelas sesi lepas. */
  const pbdTp = (class_id, subject_id, term, lepas) => {
    const sql = lepas
      ? `SELECT s.id student_id, p.tp FROM students s JOIN students o ON o.person_id=s.person_id AND o.id<>s.id
           JOIN classes oc ON oc.id=o.class_id AND oc.session_year<(SELECT session_year FROM classes WHERE id=?)
           JOIN pbd p ON p.student_id=o.id AND p.subject_id=? AND p.term=?
         WHERE s.class_id=? ORDER BY oc.session_year ASC`
      : `SELECT p.student_id, p.tp FROM pbd p JOIN students s ON s.id=p.student_id WHERE s.class_id=? AND p.subject_id=? AND p.term=?`;
    const rows = lepas ? q(sql).all(class_id, subject_id, term, class_id) : q(sql).all(class_id, subject_id, term);
    return new Map(rows.map((r) => [r.student_id, r.tp])); // sesi terkini menang (ORDER BY ASC)
  };
  H['targets.gridTp'] = ({ class_id, subject_id }) => {
    need('sasaran');
    const st = tSet(class_id, subject_id);
    const studs = H['students.list']({ class_id });
    const recs = new Map(q('SELECT * FROM targets WHERE subject_id=? AND student_id IN (SELECT id FROM students WHERE class_id=?)').all(subject_id, class_id).map((r) => [r.student_id, r]));
    const mid = pbdTp(class_id, subject_id, 'Pertengahan Tahun', false), end = pbdTp(class_id, subject_id, 'Akhir Tahun', false);
    const rows = studs.map((s) => {
      const t = recs.get(s.id) || {};
      const tov = t.tov_tp ?? null, ar1 = t.ar1_tp ?? mid.get(s.id) ?? null, ar2 = t.ar2_tp ?? end.get(s.id) ?? null;
      const manual = {}; if (t.etr_tp != null) manual.etr = t.etr_tp; if (t.otr1_tp != null) manual.otr1 = t.otr1_tp; if (t.otr2_tp != null) manual.otr2 = t.otr2_tp;
      const p = STP.plan({ tov, ar1, ar2, manual, rise: st.rise_tp, min3: st.min3 });
      return { ...s, tov, otr1: p.otr1, otr2: p.otr2, etr: p.etr, ar1, ar2, diff: p.diff, status: p.status, manual: { etr: manual.etr != null, otr1: manual.otr1 != null, otr2: manual.otr2 != null } };
    });
    return { settings: st, rows, ...STP.summary(rows) };
  };
  /** Ubah satu nilai TP: tov, otr1, otr2, etr (null = kembali ke kiraan automatik bagi OTR/ETR). */
  H['targets.setTp'] = ({ student_id, subject_id, field, value }) => {
    need('sasaran');
    if (!['tov', 'otr1', 'otr2', 'etr'].includes(field)) throw new ApiError('Medan tidak sah');
    const v = STP.okTp(value); if (v === undefined) throw new ApiError('TP mesti 1 hingga 6');
    q('INSERT INTO targets(student_id,subject_id) VALUES(?,?) ON CONFLICT(student_id,subject_id) DO NOTHING').run(student_id, subject_id);
    q(`UPDATE targets SET ${field}_tp=? WHERE student_id=? AND subject_id=?`).run(v, student_id, subject_id);
    if (field === 'tov') q('UPDATE targets SET otr1_tp=NULL, otr2_tp=NULL WHERE student_id=? AND subject_id=?').run(student_id, subject_id); // OTR dikira semula
    return true;
  };
  H['targets.resetTp'] = ({ class_id, subject_id }) => {
    need('sasaran');
    q('UPDATE targets SET otr1_tp=NULL, otr2_tp=NULL, etr_tp=NULL WHERE subject_id=? AND student_id IN (SELECT id FROM students WHERE class_id=?)').run(subject_id, class_id);
    return true;
  };
  /** Sumber TOV yang boleh dipilih, dengan bilangan murid yang ada TP. */
  H['targets.tpSources'] = ({ class_id, subject_id }) => {
    need('sasaran');
    const out = [
      { id: 'pbd-lepas', name: 'TP Akhir Tahun sesi lepas (PBD)', n: pbdTp(class_id, subject_id, 'Akhir Tahun', true).size },
      { id: 'pbd-semasa', name: 'TP Semasa sekarang (PBD)', n: pbdTp(class_id, subject_id, 'Semasa', false).size },
    ];
    for (const e of q("SELECT e.id, e.name, (SELECT COUNT(*) FROM exam_results r WHERE r.exam_id=e.id AND r.score BETWEEN 1 AND 6) n FROM exams e WHERE e.class_id=? AND e.subject_id=? AND e.mark_type='tp' ORDER BY e.date DESC").all(class_id, subject_id))
      out.push({ id: `exam:${e.id}`, name: `Peperiksaan TP: ${e.name}`, n: e.n });
    return out;
  };
  H['targets.importTovTp'] = ({ class_id, subject_id, source }) => {
    need('sasaran');
    let m;
    if (source === 'pbd-lepas') m = pbdTp(class_id, subject_id, 'Akhir Tahun', true);
    else if (source === 'pbd-semasa') m = pbdTp(class_id, subject_id, 'Semasa', false);
    else if (/^exam:\d+$/.test(source || '')) {
      const id = Number(source.slice(5));
      const e = q("SELECT id FROM exams WHERE id=? AND class_id=? AND mark_type='tp'").get(id, class_id);
      if (!e) throw new ApiError('Peperiksaan TP tidak dijumpai');
      m = new Map(q('SELECT student_id, CAST(score AS INTEGER) tp FROM exam_results WHERE exam_id=? AND score BETWEEN 1 AND 6').all(id).map((r) => [r.student_id, r.tp]));
    } else throw new ApiError('Sumber TOV tidak sah');
    tx(() => { for (const [sid, tp] of m) H['targets.setTp']({ student_id: sid, subject_id, field: 'tov', value: tp }); });
    return m.size;
  };
  H['targets.exportTp'] = ({ class_id, subject_id }) => {
    const g = H['targets.gridTp']({ class_id, subject_id });
    const T = (v) => (v == null ? '' : `TP${v}`);
    return {
      murid: g.rows.map((r) => ({ Bil: r.no, Nama: r.name, TOV: T(r.tov), OTR1: T(r.otr1), OTR2: T(r.otr2), ETR: T(r.etr), AR1: T(r.ar1), AR2: T(r.ar2), Status: r.status || '' })),
      headcount: [['TOV', 'tov'], ['ETR', 'etr'], ['AR1', 'ar1'], ['AR2', 'ar2']].map(([n, k]) => ({ '': n, TP1: g.hc[k][0], TP2: g.hc[k][1], TP3: g.hc[k][2], TP4: g.hc[k][3], TP5: g.hc[k][4], TP6: g.hc[k][5], 'Menguasai TP3+ (%)': g.master[k] ?? '' })),
    };
  };

  H['targets.importTov'] = ({ class_id, subject_id, exam_id }) => {
    need('sasaran');
    const rs = q('SELECT student_id, percent FROM exam_results WHERE exam_id=? AND student_id IN (SELECT id FROM students WHERE class_id=?)').all(exam_id, class_id);
    tx(() => rs.forEach((r) => H['targets.set']({ student_id: r.student_id, subject_id, tov: r.percent })));
    return rs.length;
  };

  // ---------- Minit mesyuarat ----------
  H['minutes.list'] = ({ role_id } = {}) => q('SELECT m.*, r.name role_name FROM minutes m LEFT JOIN roles r ON r.id=m.role_id WHERE (? IS NULL OR m.role_id=?) ORDER BY m.date DESC, m.id DESC').all(role_id || null, role_id || null).map((m) => ({ ...m, data: U.J(m.data, {}) }));
  H['minutes.get'] = ({ id }) => { const m = q('SELECT * FROM minutes WHERE id=?').get(id); return m && { ...m, data: U.J(m.data, {}) }; };
  H['minutes.new'] = ({ role_id }) => {
    need('minit');
    const role = role_id ? q('SELECT * FROM roles WHERE id=?').get(role_id) : null;
    const last = role_id ? q('SELECT * FROM minutes WHERE role_id=? ORDER BY id DESC LIMIT 1').get(role_id) : null;
    const lastData = last ? U.J(last.data, {}) : {};
    const year = sessionYear();
    const n = role_id ? q("SELECT COUNT(*) c FROM minutes WHERE role_id=? AND substr(date,1,4)=?").get(role_id, String(year)).c + 1 : 1;
    const carry = (lastData.items || []).filter((i) => i.who && !i.done).map((i, k) => ({ no: `3.${k + 1}`, t: i.t, who: i.who, done: false }));
    const members = role_id ? q("SELECT name, position FROM role_members WHERE role_id=? AND kind='guru'").all(role_id) : [];
    const ev = role ? q("SELECT * FROM events WHERE type='Mesyuarat' AND title LIKE ? AND date>=? ORDER BY date LIMIT 1").get(`%${role.name.split(' ').slice(-1)[0]}%`, U.today(new Date(now().getTime() - 7 * 864e5))) : null;
    return {
      role_id: role_id || null, title: role ? `Mesyuarat ${role.name}` : 'Mesyuarat', bil: `${n}/${year}`,
      date: ev ? ev.date : iso(), time: ev ? ev.time || '' : '', place: ev ? ev.location || '' : '', fromEvent: ev ? ev.title : null,
      data: {
        attendees: (members.length ? members : lastData.attendees || []).map((m) => ({ name: m.name, role: m.position || m.role || 'Ahli', status: 'h' })),
        opening: '', confirmBy: '', secondBy: '', lastBil: last ? last.bil : '', carry, items: [{ t: '', d: '', who: '', due: '', remind: true, done: false }], others: 'Tiada.',
        preparedBy: (getS('profile', {}).nick || ''), approvedBy: '', closing: '', photos: [],
      },
    };
  };
  H['minutes.save'] = ({ id, role_id, title, bil, date, time, place, data, status = 'Draf' }) => {
    need('minit');
    if (!String(title || '').trim()) throw new ApiError('Tajuk mesyuarat diperlukan');
    let mid = id;
    tx(() => {
      if (id) q('UPDATE minutes SET role_id=?, title=?, bil=?, date=?, time=?, place=?, data=?, status=? WHERE id=?').run(role_id || null, title, bil, date, time, place, JSON.stringify(data), status, id);
      else mid = q('INSERT INTO minutes(role_id,title,bil,date,time,place,data,status) VALUES(?,?,?,?,?,?,?,?)').run(role_id || null, title, bil, date, time, place, JSON.stringify(data), status).lastInsertRowid;
      // Tindakan bertarikh → acara "Tarikh akhir" (masuk Peringatan)
      q('DELETE FROM events WHERE source=?').run(`minit:${mid}`);
      for (const it of data.items || []) if (it.remind && it.due && it.t) H['events.add']({ title: `${it.t}${it.who ? ' (' + it.who + ')' : ''}`, type: 'Tarikh akhir', date: it.due, all_day: true, remind_days: 1, source: `minit:${mid}` });
    });
    return { id: mid };
  };
  H['minutes.remove'] = ({ id }) => { q('DELETE FROM events WHERE source=?').run(`minit:${id}`); q('DELETE FROM minutes WHERE id=?').run(id); return true; };

  // ---------- Kelas Saya: yuran & resit ----------
  const myClassId = () => { const r = q("SELECT class_id FROM roles WHERE name='Guru Kelas' AND session_year=? AND class_id IS NOT NULL").get(sessionYear()); return r ? r.class_id : null; };
  const requireMyClass = (class_id) => { need('kelasSaya'); const mc = myClassId(); if (!mc || mc !== class_id) throw new ApiError('Hanya guru kelas boleh mengurus kelas ini', 'gk'); };
  // ---------- Kelas Saya: penerima bantuan ----------
  // ---------- Kelas Saya: PAJSK (Garis Panduan PAJSK Sekolah Rendah) ----------
  const pjYear = (class_id) => (q('SELECT session_year FROM classes WHERE id=?').get(class_id) || {}).session_year || sessionYear();
  const pjStudent = (class_id, student_id) => { if (!q('SELECT 1 FROM students WHERE id=? AND class_id=?').get(student_id, class_id)) throw new ApiError('Murid bukan dalam kelas ini'); };
  H['pajsk.rules'] = () => PJ.RULES;
  H['pajsk.score'] = ({ entry }) => PJ.score(entry);
  H['pajsk.grid'] = ({ class_id }) => {
    requireMyClass(class_id);
    const year = pjYear(class_id);
    const studs = H['students.list']({ class_id });
    const acts = q('SELECT a.* FROM pajsk_acts a JOIN students s ON s.id=a.student_id WHERE s.class_id=? AND a.year=?').all(class_id, year);
    const ps = new Map(q('SELECT p.* FROM pajsk_student p JOIN students s ON s.id=p.student_id WHERE s.class_id=? AND p.year=?').all(class_id, year).map((p) => [p.student_id, p]));
    const dist = { A: 0, B: 0, C: 0, D: 0, E: 0 };
    let sum = 0, n = 0, done = 0;
    const rows = studs.map((s) => {
      const mine = acts.filter((a) => a.student_id === s.id);
      const cells = [0, 1, 2].map((cat) => { const a = mine.find((x) => x.cat === cat); if (!a) return null; const entry = PJ.clean(JSON.parse(a.entry)); return { entry, ...PJ.score(entry) }; });
      const p = ps.get(s.id) || {};
      const ex = PJ.extraBest(JSON.parse(p.extra || '[]'));
      const filled = cells.filter(Boolean).length;
      const res = filled ? PJ.total(cells.map((c) => (c ? c.tot : null)), ex.best) : null;
      if (filled === 3) done++;
      if (res) { dist[res.gred]++; sum += res.markah; n++; }
      return { id: s.id, no: s.no, name: s.name, remedial: s.remedial, cells, extra: ex, segak: p.segak || null, result: res, filled };
    });
    return { year, rows, done, avg: n ? Math.round((sum / n) * 100) / 100 : null, avgGrade: n ? PJ.grade(sum / n) : null, dist, rules: PJ.RULES };
  };
  H['pajsk.saveAct'] = ({ class_id, student_id, cat, entry }) => {
    requireMyClass(class_id); pjStudent(class_id, student_id);
    if (![0, 1, 2].includes(Number(cat))) throw new ApiError('Kategori aktiviti tidak sah');
    const e = PJ.clean(entry);
    if (!e.activity) throw new ApiError('Nama aktiviti diperlukan');
    q(`INSERT INTO pajsk_acts(student_id, year, cat, entry) VALUES(?,?,?,?)
       ON CONFLICT(student_id, year, cat) DO UPDATE SET entry=excluded.entry, updated_at=datetime('now')`).run(student_id, pjYear(class_id), Number(cat), JSON.stringify(e));
    return PJ.score(e);
  };
  H['pajsk.clearAct'] = ({ class_id, student_id, cat }) => { requireMyClass(class_id); pjStudent(class_id, student_id); q('DELETE FROM pajsk_acts WHERE student_id=? AND year=? AND cat=?').run(student_id, pjYear(class_id), Number(cat)); return true; };
  const pjRow = (class_id, student_id) => { const y = pjYear(class_id); q('INSERT OR IGNORE INTO pajsk_student(student_id, year) VALUES(?,?)').run(student_id, y); return y; };
  H['pajsk.saveExtra'] = ({ class_id, student_id, values }) => {
    requireMyClass(class_id); pjStudent(class_id, student_id);
    const ex = PJ.extraBest(values);
    q('UPDATE pajsk_student SET extra=? WHERE student_id=? AND year=?').run(JSON.stringify(ex.values), student_id, pjRow(class_id, student_id));
    return ex;
  };
  H['pajsk.setSegak'] = ({ class_id, student_id, gred }) => {
    requireMyClass(class_id); pjStudent(class_id, student_id);
    if (gred && !PJ.RULES.SEGAK.includes(gred)) throw new ApiError('Gred SEGAK tidak sah');
    q('UPDATE pajsk_student SET segak=? WHERE student_id=? AND year=?').run(gred || null, student_id, pjRow(class_id, student_id));
    return true;
  };
  H['pajsk.exportRows'] = ({ class_id }) => H['pajsk.grid']({ class_id }).rows.map((r) => ({
    Bil: r.no, Nama: r.name,
    ...Object.fromEntries(PJ.RULES.CATS.flatMap((c, i) => [[`${c} (aktiviti)`, r.cells[i] ? r.cells[i].entry.activity : ''], [`${c} (/110)`, r.cells[i] ? r.cells[i].tot : '']])),
    Ekstra: r.extra.best || '', 'Skor (/110)': r.result ? r.result.skor : '', 'Markah (/100)': r.result ? r.result.markah : '', Gred: r.result ? r.result.gred : '', SEGAK: r.segak || '',
  }));

  H['aid.grid'] = ({ class_id }) => {
    requireMyClass(class_id);
    const aids = q('SELECT * FROM aids WHERE class_id=? ORDER BY sort, id').all(class_id);
    const studs = H['students.list']({ class_id });
    const rec = q('SELECT r.* FROM aid_recipients r JOIN aids a ON a.id=r.aid_id WHERE a.class_id=?').all(class_id);
    const by = new Map(rec.map((r) => [`${r.student_id}:${r.aid_id}`, r]));
    const rows = studs.map((s) => ({ ...s, cells: aids.map((a) => { const r = by.get(`${s.id}:${a.id}`); return { aid_id: a.id, on: !!r, received: !!(r && r.received) }; }) }));
    const sum = aids.map((a, i) => { const n = rows.filter((r) => r.cells[i].on).length; return { ...a, count: n, received: rows.filter((r) => r.cells[i].received).length, total: Math.round(n * a.amount * 100) / 100 }; });
    return { aids: sum, rows, any: rows.filter((r) => r.cells.some((c) => c.on)).length };
  };
  H['aid.save'] = ({ class_id, aids }) => {
    requireMyClass(class_id);
    tx(() => {
      const keep = new Set();
      (aids || []).forEach((a, i) => {
        const name = String(a.name || '').trim().slice(0, 40); if (!name) return;
        const amt = Math.max(0, Math.round(Number(a.amount || 0) * 100) / 100);
        if (a.id) { q('UPDATE aids SET name=?, amount=?, sort=? WHERE id=? AND class_id=?').run(name, amt, i, a.id, class_id); keep.add(a.id); }
        else keep.add(q('INSERT INTO aids(class_id,name,amount,sort) VALUES(?,?,?,?)').run(class_id, name, amt, i).lastInsertRowid);
      });
      for (const a of q('SELECT id FROM aids WHERE class_id=?').all(class_id)) if (!keep.has(a.id)) q('DELETE FROM aids WHERE id=?').run(a.id);
    });
    return H['aid.grid']({ class_id });
  };
  const aidOf = (class_id, aid_id) => { const a = q('SELECT * FROM aids WHERE id=? AND class_id=?').get(aid_id, class_id); if (!a) throw new ApiError('Jenis bantuan tidak dijumpai'); return a; };
  /** Tanda / buang penerima. received = sudah terima (cth. wang BAP diserahkan, buku SPBT diambil). */
  H['aid.set'] = ({ class_id, aid_id, student_id, on, received }) => {
    requireMyClass(class_id); aidOf(class_id, aid_id);
    if (!q('SELECT 1 FROM students WHERE id=? AND class_id=?').get(student_id, class_id)) throw new ApiError('Murid bukan dalam kelas ini');
    if (on === false) { q('DELETE FROM aid_recipients WHERE aid_id=? AND student_id=?').run(aid_id, student_id); return true; }
    q(`INSERT INTO aid_recipients(aid_id, student_id, received) VALUES(?,?,?)
       ON CONFLICT(aid_id, student_id) DO UPDATE SET received=COALESCE(?, received)`).run(aid_id, student_id, received ? 1 : 0, received == null ? null : (received ? 1 : 0));
    return true;
  };
  /** Tanda semua murid aktif (cth. SPBT — semua murid menerima buku teks) atau kosongkan. */
  H['aid.setAll'] = ({ class_id, aid_id, on }) => {
    requireMyClass(class_id); aidOf(class_id, aid_id);
    tx(() => {
      if (!on) q('DELETE FROM aid_recipients WHERE aid_id=?').run(aid_id);
      else for (const s of H['students.list']({ class_id })) q('INSERT OR IGNORE INTO aid_recipients(aid_id, student_id) VALUES(?,?)').run(aid_id, s.id);
    });
    return true;
  };

  H['fees.list'] = ({ class_id }) => { requireMyClass(class_id); return q('SELECT * FROM fees WHERE class_id=? ORDER BY sort, id').all(class_id); };
  H['fees.save'] = ({ class_id, fees }) => {
    requireMyClass(class_id);
    tx(() => {
      const keep = new Set();
      fees.forEach((f, i) => {
        const name = String(f.name || '').trim(); if (!name) return;
        const amt = Math.round(Number(f.amount || 0) * 100) / 100;
        if (f.id) { q('UPDATE fees SET name=?, amount=?, sort=? WHERE id=? AND class_id=?').run(name, amt, i, f.id, class_id); keep.add(f.id); }
        else keep.add(q('INSERT INTO fees(class_id,name,amount,sort) VALUES(?,?,?,?)').run(class_id, name, amt, i).lastInsertRowid);
      });
      for (const f of q('SELECT id FROM fees WHERE class_id=?').all(class_id)) {
        if (!keep.has(f.id)) {
          if (q('SELECT COUNT(*) c FROM fee_payments WHERE fee_id=?').get(f.id).c) throw new ApiError('Yuran yang sudah ada bayaran tidak boleh dibuang');
          q('DELETE FROM fees WHERE id=?').run(f.id);
        }
      }
    });
    return H['fees.list']({ class_id });
  };
  H['fees.grid'] = ({ class_id }) => {
    requireMyClass(class_id);
    const fees = H['fees.list']({ class_id });
    const studs = H['students.list']({ class_id });
    const pays = q('SELECT * FROM fee_payments WHERE fee_id IN (SELECT id FROM fees WHERE class_id=?)').all(class_id);
    const paid = new Map(pays.map((p) => [`${p.student_id}:${p.fee_id}`, p]));
    let collected = 0, outstanding = 0, owing = 0;
    const rows = studs.map((s) => {
      let bal = 0;
      const cells = fees.map((f) => { const p = paid.get(`${s.id}:${f.id}`); if (p) collected += p.amount; else bal += f.amount; return { fee_id: f.id, paid: !!p, amount: f.amount }; });
      outstanding += bal; if (bal > 0) owing++;
      return { ...s, cells, balance: Math.round(bal * 100) / 100 };
    });
    const r2 = (x) => Math.round(x * 100) / 100;
    return { fees, rows, collected: r2(collected), outstanding: r2(outstanding), owing, done: rows.length - owing, receipts: q('SELECT COUNT(*) c FROM receipts WHERE class_id=? AND void=0').get(class_id).c, perStudent: r2(fees.reduce((a, f) => a + f.amount, 0)) };
  };
  H['fees.pay'] = ({ class_id, student_id, fee_ids, method = 'Tunai', receipt }) => {
    requireMyClass(class_id);
    if (!fee_ids || !fee_ids.length) throw new ApiError('Pilih yuran yang dibayar');
    const mode = getS('receiptMode', 'ask');
    const makeReceipt = mode === 'always' || (mode === 'ask' && receipt !== false);
    const cls = q('SELECT * FROM classes WHERE id=?').get(class_id);
    let rec = null;
    tx(() => {
      const fees = fee_ids.map((id) => q('SELECT * FROM fees WHERE id=? AND class_id=?').get(id, class_id)).filter(Boolean);
      for (const f of fees) if (q('SELECT id FROM fee_payments WHERE fee_id=? AND student_id=?').get(f.id, student_id)) throw new ApiError(`${f.name} sudah dibayar`);
      const total = Math.round(fees.reduce((a, f) => a + f.amount, 0) * 100) / 100;
      let rid = null;
      if (makeReceipt) {
        const seq = (q('SELECT MAX(seq) m FROM receipts WHERE class_id=?').get(class_id).m || 0) + 1;
        const fmt = getS('receiptFormat', '{kod}/{yyyy}/{seq}');
        const no = fmt.replace('{kod}', cls.code || U.classCode(cls.name)).replace('{yyyy}', String(cls.session_year)).replace('{seq}', String(seq).padStart(4, '0'));
        rid = q('INSERT INTO receipts(no,seq,class_id,student_id,total,method,date) VALUES(?,?,?,?,?,?,?)').run(no, seq, class_id, student_id, total, method, iso()).lastInsertRowid;
        rec = rid;
      }
      for (const f of fees) q('INSERT INTO fee_payments(fee_id,student_id,amount,method,date,receipt_id) VALUES(?,?,?,?,?,?)').run(f.id, student_id, f.amount, method, iso(), rid);
    });
    return { receipt: rec ? H['receipts.get']({ id: rec }) : null };
  };
  H['receipts.list'] = ({ class_id }) => { requireMyClass(class_id); return q('SELECT r.*, s.name, s.no student_no FROM receipts r JOIN students s ON s.id=r.student_id WHERE r.class_id=? ORDER BY r.seq DESC').all(class_id); };
  H['receipts.get'] = ({ id }) => {
    const r = q('SELECT r.*, s.name, s.no student_no, c.name class_name FROM receipts r JOIN students s ON s.id=r.student_id JOIN classes c ON c.id=r.class_id WHERE r.id=?').get(id);
    if (!r) throw new ApiError('Resit tidak dijumpai');
    const lines = q('SELECT f.name, p.amount FROM fee_payments p JOIN fees f ON f.id=p.fee_id WHERE p.receipt_id=?').all(id);
    const prof = getS('profile', {});
    return { ...r, lines, words: U.ringgitWords(r.total), dateText: U.fmtDate(r.date), school: getS('school', ''), teacher: prof.nick || prof.fullName || '' };
  };
  H['receipts.void'] = ({ id, reason }) => {
    const r = q('SELECT * FROM receipts WHERE id=?').get(id);
    requireMyClass(r.class_id);
    tx(() => { q('UPDATE receipts SET void=1, void_reason=? WHERE id=?').run(reason || 'Dibatalkan', id); q('DELETE FROM fee_payments WHERE receipt_id=?').run(id); });
    return true;
  };

  // ---------- Laporan ibu bapa ----------
  H['parents.messages'] = ({ class_id, subject_id }) => {
    const tpl = getS('parentTemplate', 'Assalamualaikum / Salam sejahtera {penjaga},\nLaporan ringkas {nama} ({kelas}):\n⭐ Bintang terkumpul: {bintang}\n📘 Purata PBD{subjek}: TP {pbd}\n{catatan}\nTerima kasih.\n— {guru}');
    const prof = getS('profile', {});
    const subj = subject_id ? q('SELECT name FROM subjects WHERE id=?').get(subject_id) : null;
    return H['students.list']({ class_id }).map((s) => {
      const pbd = subject_id ? (q('SELECT tp FROM pbd WHERE student_id=? AND subject_id=? ORDER BY updated_at DESC LIMIT 1').get(s.id, subject_id) || {}).tp : H['pbd.studentAverage']({ student_id: s.id });
      const text = tpl.replace('{penjaga}', s.guardian_name || 'ibu/bapa').replace('{nama}', s.short).replace('{kelas}', s.class_name).replace('{bintang}', s.stars)
        .replace('{subjek}', subj ? ` ${subj.name}` : '').replace('{pbd}', pbd ?? '-').replace('{catatan}', s.notes ? `📝 ${s.notes}` : '').replace('{guru}', prof.nick || 'Guru').replace(/\n{2,}/g, '\n');
      const phone = String(s.guardian_phone || '').replace(/\D/g, '').replace(/^0/, '60');
      return { id: s.id, no: s.no, name: s.name, phone, text, wa: phone ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}` : null, stars: s.stars, pbd };
    });
  };

  // ---------- OPR ----------
  H['opr.list'] = () => { need('opr'); return q('SELECT * FROM oprs ORDER BY id DESC').all().map((o) => ({ ...o, data: U.J(o.data, {}) })); };
  H['opr.save'] = ({ id, title, data }) => {
    need('opr');
    if (!String(title || '').trim()) throw new ApiError('Tajuk program diperlukan');
    if (id) { q('UPDATE oprs SET title=?, data=? WHERE id=?').run(title, JSON.stringify(data), id); return { id }; }
    return { id: q('INSERT INTO oprs(title,data) VALUES(?,?)').run(title, JSON.stringify(data)).lastInsertRowid };
  };
  H['opr.remove'] = ({ id }) => { q('DELETE FROM oprs WHERE id=?').run(id); return true; };

  // ---------- Papan pemuka ----------
  H['dashboard.summary'] = () => {
    const y = sessionYear();
    const m = iso().slice(0, 8) + '01';
    const students = q('SELECT COUNT(*) c FROM students s JOIN classes c ON c.id=s.class_id WHERE s.active=1 AND c.archived=0 AND c.session_year=?').get(y).c;
    const classes = q('SELECT COUNT(*) c FROM classes WHERE archived=0 AND session_year=?').get(y).c;
    const starsMonth = q('SELECT IFNULL(SUM(count),0) c FROM stars WHERE date>=?').get(m).c;
    const pbdFilled = q('SELECT COUNT(DISTINCT student_id) c FROM pbd').get().c;
    const recentExams = H['exams.list']().slice(0, 4);
    const topStars = q(`SELECT s.id, s.name, c.name class_name, SUM(st.count) total FROM stars st JOIN students s ON s.id=st.student_id JOIN classes c ON c.id=s.class_id WHERE st.date>=? GROUP BY s.id ORDER BY total DESC LIMIT 5`).all(m);
    return { students, classes, starsMonth, pbdPct: students ? Math.round((pbdFilled / students) * 100) : 0, recentExams, topStars, today: H['timetable.today'](), events: H['events.upcoming']({ days: 14 }).slice(0, 6), profileComplete: !!(getS('profile', {}).nick) };
  };

  // ---------- Mesej pembangun ----------
  H['messages.list'] = () => q('SELECT * FROM dev_messages ORDER BY received_at DESC').all();
  /** Simpan mesej daripada pembangun. replace=true: senarai ialah senarai penuh yang aktif — mesej yang ditarik balik dibuang. Pulang mesej baharu. */
  const DISPLAY = ['senarai', 'banner', 'popup'];
  H['messages.store'] = ({ items, replace = false }) => {
    const fresh = [];
    tx(() => {
      const ids = (items || []).map((m) => String(m.id));
      for (const m of items || []) {
        if (!m || !m.id || !m.title) continue;
        const v = [String(m.title), String(m.body || ''), m.kind || 'info', m.url || null, DISPLAY.includes(m.display) ? m.display : 'senarai', m.button || null];
        const ex = q('SELECT id FROM dev_messages WHERE id=?').get(String(m.id));
        if (ex) q('UPDATE dev_messages SET title=?, body=?, kind=?, url=?, display=?, button=? WHERE id=?').run(...v, String(m.id));
        else { q('INSERT INTO dev_messages(title,body,kind,url,display,button,id) VALUES(?,?,?,?,?,?,?)').run(...v, String(m.id)); fresh.push({ id: String(m.id), title: v[0], body: v[1], display: v[4] }); }
      }
      if (replace) { const all = q('SELECT id FROM dev_messages').all().map((r) => r.id); for (const id of all) if (!ids.includes(id)) q('DELETE FROM dev_messages WHERE id=?').run(id); }
    });
    if (fresh.length) emit('messages', fresh);
    return fresh;
  };
  H['messages.read'] = ({ id }) => { q('UPDATE dev_messages SET read=1 WHERE id=?').run(id); return true; };
  /** Tutup sepanduk / tetingkap timbul (turut dikira dibaca). */
  H['messages.dismiss'] = ({ id }) => { q('UPDATE dev_messages SET read=1, dismissed=1 WHERE id=?').run(id); return true; };
  /** Sepanduk (Papan Pemuka) & tetingkap timbul yang belum ditutup. */
  H['messages.active'] = () => ({
    banners: q("SELECT * FROM dev_messages WHERE display='banner' AND dismissed=0 ORDER BY received_at DESC").all(),
    popups: q("SELECT * FROM dev_messages WHERE display='popup' AND dismissed=0 ORDER BY received_at").all(),
  });
  /** Mesej dibaca yang belum dilaporkan ke laman (untuk kiraan "Dibaca" di admin). */
  H['messages.unreported'] = () => q('SELECT id FROM dev_messages WHERE read=1 AND read_sent=0').all().map((r) => r.id);
  H['messages.markReported'] = ({ ids }) => { for (const id of ids || []) q('UPDATE dev_messages SET read_sent=1 WHERE id=?').run(String(id)); return true; };
  /** ID pemasangan rawak tanpa nama (bukan ID komputer) — untuk kiraan Diterima/Dibaca sahaja. */
  H['app.installId'] = () => { let id = getS('installId', null); if (!id) { id = crypto.randomUUID(); setS('installId', id); } return id; };

  // ---------- Sandaran ----------
  H['backup.create'] = ({ label = 'manual', dir } = {}) => {
    const out = ensureDir(dir || path.join(dataDir, 'sandaran'));
    const stamp = new Date(now()).toISOString().replace(/[:T]/g, '-').slice(0, 19);
    let file = path.join(out, `MyKlas-Sandaran-${stamp}-${label}.mkb`);
    for (let i = 2; fs.existsSync(file); i++) file = path.join(out, `MyKlas-Sandaran-${stamp}-${label}-${i}.mkb`);
    db.prepare('VACUUM INTO ?').run(file);
    return file;
  };
  H['backup.list'] = () => {
    const d = path.join(dataDir, 'sandaran');
    if (!fs.existsSync(d)) return [];
    return fs.readdirSync(d).filter((f) => f.endsWith('.mkb')).map((f) => ({ file: path.join(d, f), name: f, size: fs.statSync(path.join(d, f)).size, mtime: fs.statSync(path.join(d, f)).mtime })).sort((a, b) => b.mtime - a.mtime);
  };

  // ---------- Pengedar ----------
  // Selepas percubaan tamat / lesen tidak sah: aplikasi DIKUNCI PENUH kecuali panggilan lesen.
  const OPEN_WHEN_LOCKED = new Set(['app.bootstrap', 'license.status', 'license.startTrial', 'license.activate', 'license.parse', 'settings.get', 'messages.list', 'messages.read', 'messages.store', 'messages.dismiss', 'messages.active', 'messages.unreported', 'messages.markReported', 'app.installId']);
  async function call(name, args = {}) {
    const fn = H[name];
    if (!fn) throw new ApiError(`API tidak dikenali: ${name}`);
    if (!OPEN_WHEN_LOCKED.has(name) && !license.status().can.app) throw new ApiError('Lesen diperlukan untuk meneruskan', 'lesen');
    return await fn(args || {});
  }
  return { call, handlers: H, getS, setS, ApiError };
}

module.exports = { createApi, ApiError, ROLE_CATALOG, DEFAULT_PERIODS };
