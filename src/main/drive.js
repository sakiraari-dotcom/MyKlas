'use strict';
// Sync Google Drive — ikut mockup "Sync Google Drive" (Drive.dc.html).
// Skop drive.file sahaja: MyKlas hanya boleh melihat/mengubah fail yang ia cipta sendiri (folder "MyKlas").
// Pembangun perlu mencipta OAuth Client (jenis "Desktop app") di Google Cloud Console dan meletakkan
// googleClientId / googleClientSecret dalam config.json. Lihat docs/GOOGLE_DRIVE.md.
//
// Struktur dalam Drive guru:
//   MyKlas/Sandaran      — pangkalan data penuh (.mkb, atau .mkbx jika disulitkan), 14 terkini disimpan
//   MyKlas/OPR           — OPR (PDF)
//   MyKlas/Laporan PBD   — eksport PBD (Excel)
//   MyKlas/Peperiksaan   — keputusan peperiksaan (Excel)
//   MyKlas/Kad & Slip    — kad bintang, kad matrik, slip ibu bapa (PDF)
//   MyKlas/Surat Rasmi/<tugas> — surat JPN / PPD / KPM (PDF) daripada Tugas Saya

const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const FOLDERS = ['Sandaran', 'OPR', 'Laporan PBD', 'Peperiksaan', 'Kad & Slip', 'Surat Rasmi'];
const CONTENT_OF = { Sandaran: 'db', OPR: 'opr', 'Laporan PBD': 'pbd', Peperiksaan: 'pbd', 'Kad & Slip': 'kad', 'Surat Rasmi': 'surat' };
const KEEP_BACKUPS = 14;
const DEFAULT_CFG = { auto: true, encrypt: false, wifiOnly: false, content: { db: true, opr: true, pbd: true, kad: false, surat: true } };
const FOLDER_MIME = 'application/vnd.google-apps.folder';

// ---------- Penyulitan sandaran (AES-256-GCM, kunci daripada kata laluan melalui scrypt) ----------
const MAGIC = Buffer.from('MKBENC1\0');
function encryptBuf(plain, password) {
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(String(password), salt, 32);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([MAGIC, salt, iv, c.getAuthTag(), body]);
}
function isEncrypted(buf) { return buf.length > MAGIC.length && buf.subarray(0, MAGIC.length).equals(MAGIC); }
function decryptBuf(buf, password) {
  let o = MAGIC.length;
  const salt = buf.subarray(o, o += 16), iv = buf.subarray(o, o += 12), tag = buf.subarray(o, o += 16);
  const key = crypto.scryptSync(String(password || ''), salt, 32);
  const d = crypto.createDecipheriv('aes-256-gcm', key, iv); d.setAuthTag(tag);
  try { return Buffer.concat([d.update(buf.subarray(o)), d.final()]); } catch { const e = new Error('Kata laluan sandaran salah'); e.code = 'katalaluan'; throw e; }
}

const NO_SCOPE_MSG = 'Kebenaran Google Drive tidak diberikan. Tekan Sambung Akaun Google sekali lagi dan TANDA kotak Google Drive ("lihat, edit, cipta dan padam fail Google Drive tertentu") semasa log masuk.';

class DriveError extends Error { constructor(msg, code) { super(msg); this.code = code; } }

class DriveSync {
  /**
   * @param {object} o
   * @param {string} o.clientId / o.clientSecret — OAuth Desktop client
   * @param {function} o.getS / o.setS — tetapan tempatan
   * @param {function} o.openExternal — buka pelayar
   * @param {object} [o.endpoints] — untuk ujian (pelayan Google tiruan)
   */
  constructor({ clientId, clientSecret, getS, setS, openExternal, endpoints = {} }) {
    Object.assign(this, { clientId, clientSecret, getS, setS, openExternal });
    this.ep = {
      auth: endpoints.auth || 'https://accounts.google.com/o/oauth2/v2/auth',
      token: endpoints.token || 'https://oauth2.googleapis.com/token',
      userinfo: endpoints.userinfo || 'https://www.googleapis.com/oauth2/v3/userinfo',
      api: endpoints.api || 'https://www.googleapis.com/drive/v3',
      upload: endpoints.upload || 'https://www.googleapis.com/upload/drive/v3',
      revoke: endpoints.revoke || 'https://oauth2.googleapis.com/revoke',
    };
    this.busy = false;
  }
  configured() { return !!this.clientId; }

  // ---------- Tetapan & sejarah ----------
  cfg() { const c = this.getS('driveCfg', null) || {}; return { ...DEFAULT_CFG, ...c, content: { ...DEFAULT_CFG.content, ...(c.content || {}) }, hasPassword: !!this.getS('drivePass', null) }; }
  setCfg(patch = {}) {
    const cur = this.cfg();
    const next = { auto: cur.auto, encrypt: cur.encrypt, wifiOnly: cur.wifiOnly, content: cur.content };
    for (const k of ['auto', 'encrypt', 'wifiOnly']) if (k in patch) next[k] = !!patch[k];
    if (patch.content) for (const k of Object.keys(DEFAULT_CFG.content)) if (k in patch.content) next.content[k] = !!patch.content[k];
    if (patch.password != null) {
      if (String(patch.password).length < 6) throw new DriveError('Kata laluan sandaran sekurang-kurangnya 6 aksara');
      this.setS('drivePass', String(patch.password));
    }
    if (next.encrypt && !this.getS('drivePass', null)) throw new DriveError('Tetapkan kata laluan sandaran dahulu');
    this.setS('driveCfg', next);
    return this.cfg();
  }
  log(d, s = 'ok') {
    const L = this.getS('driveLog', []) || [];
    // elak sejarah dipenuhi "ditangguh" berulang
    if (s === 'tangguh' && L[0] && L[0].s === 'tangguh' && L[0].d === d) return;
    L.unshift({ t: Date.now(), d, s });
    this.setS('driveLog', L.slice(0, 40));
  }
  history() { return this.getS('driveLog', []) || []; }

  status() {
    const a = this.getS('driveAuth', null);
    return {
      configured: this.configured(), connected: !!(a && a.refresh_token), email: a && a.email, connectedAt: a && a.connectedAt,
      lastSync: this.getS('driveLastSync', null), lastError: this.getS('driveLastError', null), pending: (this.getS('driveQueue', []) || []).length,
      folderId: (this.getS('driveFolders', {}) || {}).MyKlas || null,
    };
  }

  // ---------- Sambung / putus ----------
  async connect() {
    if (!this.configured()) throw new DriveError('Google Drive belum dikonfigurasi oleh pembangun (Client ID Google).');
    const verifier = crypto.randomBytes(32).toString('base64url');
    const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
    const state = crypto.randomBytes(8).toString('hex');
    const { port, waitCode, close } = await loopback(state);
    const redirect = `http://127.0.0.1:${port}`;
    const url = this.ep.auth + '?' + new URLSearchParams({
      client_id: this.clientId, redirect_uri: redirect, response_type: 'code', scope: `${SCOPE} email`, code_challenge: challenge, code_challenge_method: 'S256', access_type: 'offline', prompt: 'consent', state,
    });
    this.openExternal(url);
    let code;
    try { code = await waitCode; } finally { close(); }
    const tok = await this._token({ code, code_verifier: verifier, redirect_uri: redirect, grant_type: 'authorization_code' });
    if (!tok.refresh_token) throw new DriveError('Google tidak memberi token kekal. Cuba sambung semula.');
    // Skrin kebenaran Google membolehkan guru tidak menanda kotak Drive — semak skop yang benar-benar diberi
    if (tok.scope && !String(tok.scope).split(/\s+/).includes(SCOPE)) {
      try { await fetch(this.ep.revoke + '?token=' + encodeURIComponent(tok.refresh_token), { method: 'POST' }); } catch {}
      throw new DriveError(NO_SCOPE_MSG, 'scope');
    }
    let email = null;
    try { const me = await (await fetch(this.ep.userinfo, { headers: { Authorization: `Bearer ${tok.access_token}` } })).json(); email = me.email; } catch {}
    this.setS('driveAuth', { refresh_token: tok.refresh_token, access_token: tok.access_token, expires: Date.now() + tok.expires_in * 1000, email, connectedAt: Date.now() });
    this.setS('driveFolders', {});
    this.setS('driveLastError', null);
    this.log(`Disambung ke akaun Google ${email || ''}`.trim());
    return this.status();
  }
  async disconnect() {
    const a = this.getS('driveAuth', null);
    if (a && a.refresh_token) { try { await fetch(this.ep.revoke + '?token=' + encodeURIComponent(a.refresh_token), { method: 'POST' }); } catch {} }
    this.setS('driveAuth', null); this.setS('driveFolders', {}); this.setS('driveQueue', []);
    this.log('Sambungan Google Drive diputuskan');
    return this.status();
  }

  // ---------- HTTP ----------
  async _token(params) {
    const r = await fetch(this.ep.token, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: this.clientId, client_secret: this.clientSecret || '', ...params }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      if (j.error === 'invalid_grant') { this.setS('driveAuth', null); throw new DriveError('Kebenaran Google telah tamat atau ditarik balik. Sila sambung semula Google Drive.', 'auth'); }
      throw new DriveError(j.error_description || j.error || 'Gagal mendapatkan token Google');
    }
    return j;
  }
  async _access() {
    const a = this.getS('driveAuth', null);
    if (!a || !a.refresh_token) throw new DriveError('Google Drive belum disambung', 'auth');
    if (a.access_token && a.expires > Date.now() + 60000) return a.access_token;
    const t = await this._token({ refresh_token: a.refresh_token, grant_type: 'refresh_token' });
    this.setS('driveAuth', { ...a, access_token: t.access_token, expires: Date.now() + t.expires_in * 1000 });
    return t.access_token;
  }
  async _req(url, opt = {}, raw = false) {
    const token = await this._access();
    let r;
    try { r = await fetch(url, { ...opt, headers: { Authorization: `Bearer ${token}`, ...(opt.headers || {}) } }); }
    catch (e) { throw new DriveError('Tiada sambungan internet', 'offline'); }
    if (raw && r.ok) return Buffer.from(await r.arrayBuffer());
    const j = r.status === 204 ? {} : await r.json().catch(() => ({}));
    if (r.status === 403 && /insufficient.*scope|ACCESS_TOKEN_SCOPE_INSUFFICIENT/i.test(JSON.stringify(j))) {
      // Sambungan lama tanpa kebenaran Drive — putuskan supaya guru boleh sambung semula dengan betul
      this.setS('driveAuth', null); this.setS('driveFolders', {});
      throw new DriveError(NO_SCOPE_MSG, 'auth');
    }
    if (!r.ok) throw new DriveError((j.error && j.error.message) || `Ralat Google Drive (${r.status})`, r.status === 401 ? 'auth' : 'api');
    return j;
  }
  async _list(q, fields = 'files(id,name,size,createdTime,mimeType)') {
    const out = [];
    let pageToken = '';
    do {
      const j = await this._req(`${this.ep.api}/files?` + new URLSearchParams({ q, fields: `nextPageToken,${fields}`, pageSize: '200', orderBy: 'createdTime desc', ...(pageToken ? { pageToken } : {}) }));
      out.push(...(j.files || [])); pageToken = j.nextPageToken || '';
    } while (pageToken);
    return out;
  }
  async _folder(name, parent, key = parent ? name : 'MyKlas') {
    const cache = this.getS('driveFolders', {}) || {};
    if (cache[key]) return cache[key];
    const q = `mimeType='${FOLDER_MIME}' and name='${name.replace(/'/g, "\\'")}' and trashed=false${parent ? ` and '${parent}' in parents` : ''}`;
    const found = await this._list(q, 'files(id)');
    let id = found[0] && found[0].id;
    if (!id) {
      id = (await this._req(`${this.ep.api}/files?fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, mimeType: FOLDER_MIME, ...(parent ? { parents: [parent] } : {}) }) })).id;
      if (!parent) this.log('Sync pertama — folder MyKlas dicipta');
    }
    this.setS('driveFolders', { ...(this.getS('driveFolders', {}) || {}), [key]: id });
    return id;
  }
  /** Subfolder dalam MyKlas; boleh bersarang, cth. 'Surat Rasmi/Persatuan Sains & Matematik'. */
  async _sub(name) {
    let id = await this._folder('MyKlas'); const segs = String(name).split('/').filter(Boolean);
    for (let i = 0; i < segs.length; i++) id = await this._folder(segs[i], id, i ? segs.slice(0, i + 1).join('/') : segs[0]);
    return id;
  }
  /** Muat turun fail ikut nama dalam MyKlas/<folder> (cth. surat yang tiada dalam komputer baharu). */
  async downloadByName(folder, name) {
    const sub = await this._sub(folder);
    const f = (await this._list(`'${sub}' in parents and trashed=false and name='${String(name).replace(/'/g, "\\'")}'`))[0];
    if (!f) throw new DriveError('Fail tidak dijumpai dalam Google Drive');
    return this._req(`${this.ep.api}/files/${encodeURIComponent(f.id)}?alt=media`, {}, true);
  }

  /** Muat naik satu fail ke MyKlas/<subfolder>. */
  async upload(file, subfolder = 'Sandaran', mime = 'application/octet-stream', name, data) {
    const sub = await this._sub(subfolder);
    const boundary = 'mk' + crypto.randomBytes(6).toString('hex');
    const meta = JSON.stringify({ name: name || path.basename(file), parents: [sub] });
    const body = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: ${mime}\r\n\r\n`),
      data || fs.readFileSync(file), Buffer.from(`\r\n--${boundary}--`),
    ]);
    let j;
    try {
      j = await this._req(`${this.ep.upload}/files?uploadType=multipart&fields=id,name,size`, { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body });
    } catch (e) {
      // Folder mungkin dipadam oleh guru dalam Drive — kosongkan cache dan cuba sekali lagi
      if (e.code === 'api' && /not ?found/i.test(e.message)) { this.setS('driveFolders', {}); return this.upload(file, subfolder, mime, name, data); }
      throw e;
    }
    this.setS('driveLastSync', Date.now());
    this.setS('driveLastError', null);
    return j;
  }

  /** Sandar pangkalan data (fail .mkb yang sudah dijana) — disulitkan jika ditetapkan. Simpan 14 terkini. */
  async uploadBackup(mkbFile, label = 'auto') {
    const c = this.cfg();
    let name = path.basename(mkbFile), data = fs.readFileSync(mkbFile), enc = false;
    if (c.encrypt) {
      const pw = this.getS('drivePass', null);
      if (!pw) throw new DriveError('Kata laluan sandaran belum ditetapkan');
      data = encryptBuf(data, pw); name = name.replace(/\.mkb$/, '.mkbx'); enc = true;
    }
    const j = await this.upload(mkbFile, 'Sandaran', 'application/octet-stream', name, data);
    await this._prune().catch(() => {});
    return { ...j, encrypted: enc, label };
  }
  async _prune() {
    const sub = await this._sub('Sandaran');
    const files = await this._list(`'${sub}' in parents and trashed=false and mimeType!='${FOLDER_MIME}'`);
    for (const f of files.slice(KEEP_BACKUPS)) await this._req(`${this.ep.api}/files/${f.id}`, { method: 'DELETE' });
  }

  /** Senarai sandaran dalam Drive (terkini dahulu). */
  async listBackups() {
    const sub = await this._sub('Sandaran');
    return (await this._list(`'${sub}' in parents and trashed=false and mimeType!='${FOLDER_MIME}'`))
      .map((f) => ({ id: f.id, name: f.name, size: Number(f.size || 0), createdTime: f.createdTime, encrypted: /\.mkbx$/.test(f.name) }));
  }

  /** Muat turun & nyahsulit satu sandaran. Pulangkan laluan fail .mkb sementara. */
  async downloadBackup(fileId, password) {
    let buf = await this._req(`${this.ep.api}/files/${encodeURIComponent(fileId)}?alt=media`, {}, true);
    if (isEncrypted(buf)) {
      const pw = password || this.getS('drivePass', null);
      if (!pw) throw new DriveError('Sandaran ini disulitkan — masukkan kata laluan', 'katalaluan');
      buf = decryptBuf(buf, pw);
    }
    if (buf.subarray(0, 16).toString('latin1') !== 'SQLite format 3\0') throw new DriveError('Fail sandaran rosak atau bukan sandaran MyKlas');
    const tmp = path.join(os.tmpdir(), `myklas-pulih-${Date.now()}.mkb`);
    fs.writeFileSync(tmp, buf);
    return tmp;
  }

  /** Ringkasan folder MyKlas: bilangan & saiz setiap subfolder. */
  async overview() {
    const root = await this._folder('MyKlas');
    const kids = await this._list(`'${root}' in parents and trashed=false`);
    const folders = [];
    let total = 0;
    for (const name of FOLDERS) {
      const f = kids.find((k) => k.mimeType === FOLDER_MIME && k.name === name);
      let count = 0, size = 0;
      if (f) {
        const files = await this._list(`'${f.id}' in parents and trashed=false`);
        count = files.length; size = files.reduce((s, x) => s + Number(x.size || 0), 0);
      }
      total += size;
      folders.push({ name, count, size, kind: CONTENT_OF[name] });
    }
    return { rootId: root, link: `https://drive.google.com/drive/folders/${root}`, folders, total };
  }

  // ---------- Barisan menunggu (fail yang gagal dimuat naik ketika tiada internet) ----------
  queue(item) { const Q = this.getS('driveQueue', []) || []; Q.push(item); this.setS('driveQueue', Q.slice(-50)); }
  async flushQueue() {
    const Q = this.getS('driveQueue', []) || [];
    if (!Q.length) return 0;
    const left = []; let n = 0;
    for (const it of Q) {
      try { if (fs.existsSync(it.file)) { await this.upload(it.file, it.folder, it.mime, it.name); n++; if (this.onUploaded) this.onUploaded(it); } }
      catch (e) { if (e.code === 'offline') left.push(it); }
    }
    this.setS('driveQueue', left);
    return n;
  }

  /** Salin fail yang guru simpan (PDF/Excel) ke folder Drive yang sepadan, jika kandungan itu dihidupkan. */
  async mirror(file, folder, mime, name = path.basename(file), meta) {
    const st = this.status(); const c = this.cfg(); const top = String(folder || '').split('/')[0];
    if (!st.connected || !FOLDERS.includes(top) || !c.content[CONTENT_OF[top]]) return null;
    // salin ke folder tempatan MyKlas supaya fail masih ada jika perlu dicuba semula
    const keep = path.join(os.tmpdir(), 'myklas-drive', `${Date.now()}-${path.basename(file)}`);
    fs.mkdirSync(path.dirname(keep), { recursive: true }); fs.copyFileSync(file, keep);
    try {
      await this.upload(keep, folder, mime, name);
      this.log(`${name} → ${folder}`);
      return true;
    } catch (e) {
      if (e.code === 'offline') { this.queue({ file: keep, folder, mime, name, meta }); this.log('Tiada internet — akan cuba semula', 'tangguh'); return false; }
      this.log(`${name}: ${e.message}`, 'gagal');
      return false;
    }
  }
}

function loopback(state) {
  return new Promise((resolve) => {
    let done;
    const waitCode = new Promise((res, rej) => { done = { res, rej }; });
    const page = (msg) => `<!doctype html><meta charset="utf-8"><body style="font-family:sans-serif;background:#FAF8F3;display:flex;align-items:center;justify-content:center;height:100vh;margin:0"><div style="background:#fff;border:1px solid #E7E2D8;border-radius:16px;padding:32px 40px;max-width:440px"><h2 style="margin:0 0 8px">${msg}</h2><p style="color:#5E5A52;margin:0">Anda boleh tutup tab ini dan kembali ke MyKlas.</p></div>`;
    const srv = http.createServer((req, res) => {
      const u = new URL(req.url, 'http://127.0.0.1');
      if (u.pathname !== '/') { res.writeHead(404); res.end(); return; }
      const code = u.searchParams.get('code');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      if (code && u.searchParams.get('state') === state) { res.end(page('MyKlas telah disambung ke Google Drive ✓')); done.res(code); }
      else { res.end(page('Sambungan dibatalkan')); done.rej(new DriveError(u.searchParams.get('error') === 'access_denied' ? 'Kebenaran Google tidak diberikan' : 'Sambungan dibatalkan')); }
    });
    const timer = setTimeout(() => done.rej(new DriveError('Masa tamat menunggu log masuk Google')), 5 * 60000);
    timer.unref();
    srv.listen(0, '127.0.0.1', () => resolve({ port: srv.address().port, waitCode, close: () => { clearTimeout(timer); srv.closeAllConnections?.(); srv.close(); } }));
  });
}

module.exports = { DriveSync, DriveError, FOLDERS, encryptBuf, decryptBuf, isEncrypted };
