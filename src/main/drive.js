'use strict';
// Sync Google Drive: muat naik fail sandaran ke folder "MyKlas" dalam Drive guru sendiri.
// Skop drive.file sahaja — MyKlas hanya boleh melihat fail yang ia cipta sendiri.
// Pembangun perlu mencipta OAuth Client (jenis "Desktop app") di Google Cloud Console dan
// meletakkan clientId/clientSecret dalam config.json. Lihat docs/GOOGLE_DRIVE.md.

const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const SCOPE = 'https://www.googleapis.com/auth/drive.file';

class DriveSync {
  constructor({ clientId, clientSecret, getS, setS, openExternal }) {
    Object.assign(this, { clientId, clientSecret, getS, setS, openExternal });
  }
  configured() { return !!this.clientId; }
  status() {
    const a = this.getS('driveAuth', null);
    return { configured: this.configured(), connected: !!(a && a.refresh_token), email: a && a.email, lastSync: this.getS('driveLastSync', null), folderId: a && a.folderId };
  }

  async connect() {
    if (!this.configured()) throw new Error('Google Drive belum dikonfigurasi oleh pembangun (clientId).');
    const verifier = crypto.randomBytes(32).toString('base64url');
    const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
    const state = crypto.randomBytes(8).toString('hex');
    const { port, waitCode, close } = await loopback(state);
    const redirect = `http://127.0.0.1:${port}`;
    const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
      client_id: this.clientId, redirect_uri: redirect, response_type: 'code', scope: `${SCOPE} email`, code_challenge: challenge, code_challenge_method: 'S256', access_type: 'offline', prompt: 'consent', state,
    });
    this.openExternal(url);
    let code;
    try { code = await waitCode; } finally { close(); }
    const tok = await this._token({ code, code_verifier: verifier, redirect_uri: redirect, grant_type: 'authorization_code' });
    let email = null;
    try { const me = await (await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: `Bearer ${tok.access_token}` } })).json(); email = me.email; } catch {}
    this.setS('driveAuth', { refresh_token: tok.refresh_token, access_token: tok.access_token, expires: Date.now() + tok.expires_in * 1000, email });
    return this.status();
  }
  disconnect() { this.setS('driveAuth', null); return this.status(); }

  async _token(params) {
    const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: this.clientId, client_secret: this.clientSecret || '', ...params }) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error_description || j.error || 'Gagal mendapatkan token Google');
    return j;
  }
  async _access() {
    const a = this.getS('driveAuth', null);
    if (!a || !a.refresh_token) throw new Error('Google Drive belum disambung');
    if (a.access_token && a.expires > Date.now() + 60000) return a.access_token;
    const t = await this._token({ refresh_token: a.refresh_token, grant_type: 'refresh_token' });
    this.setS('driveAuth', { ...a, access_token: t.access_token, expires: Date.now() + t.expires_in * 1000 });
    return t.access_token;
  }
  async _folder(token, name, parent) {
    const qs = `mimeType='application/vnd.google-apps.folder' and name='${name.replace(/'/g, "\\'")}' and trashed=false${parent ? ` and '${parent}' in parents` : ''}`;
    const r = await (await fetch(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(qs)}&fields=files(id)`, { headers: { Authorization: `Bearer ${token}` } })).json();
    if (r.files && r.files[0]) return r.files[0].id;
    const c = await (await fetch('https://www.googleapis.com/drive/v3/files?fields=id', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', ...(parent ? { parents: [parent] } : {}) }) })).json();
    return c.id;
  }
  /** Muat naik fail ke MyKlas/<subfolder>. */
  async upload(file, subfolder = 'Sandaran', mime = 'application/octet-stream') {
    const token = await this._access();
    const root = await this._folder(token, 'MyKlas');
    const sub = await this._folder(token, subfolder, root);
    const boundary = 'mk' + crypto.randomBytes(6).toString('hex');
    const meta = JSON.stringify({ name: path.basename(file), parents: [sub] });
    const body = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: ${mime}\r\n\r\n`),
      fs.readFileSync(file), Buffer.from(`\r\n--${boundary}--`),
    ]);
    const r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': `multipart/related; boundary=${boundary}` }, body });
    const j = await r.json();
    if (!r.ok) throw new Error((j.error && j.error.message) || 'Muat naik gagal');
    this.setS('driveLastSync', Date.now());
    return j;
  }
}

function loopback(state) {
  return new Promise((resolve) => {
    let done;
    const waitCode = new Promise((res, rej) => { done = { res, rej }; });
    const srv = http.createServer((req, res) => {
      const u = new URL(req.url, 'http://127.0.0.1');
      const code = u.searchParams.get('code');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      if (code && u.searchParams.get('state') === state) { res.end('<h2 style="font-family:sans-serif">MyKlas telah disambung ke Google Drive. Anda boleh tutup tab ini.</h2>'); done.res(code); }
      else { res.end('<h2 style="font-family:sans-serif">Sambungan dibatalkan.</h2>'); done.rej(new Error(u.searchParams.get('error') || 'Dibatalkan')); }
    });
    srv.listen(0, '127.0.0.1', () => resolve({ port: srv.address().port, waitCode, close: () => srv.close() }));
    setTimeout(() => done.rej(new Error('Masa tamat menunggu kebenaran Google')), 5 * 60000);
  });
}

module.exports = { DriveSync };
