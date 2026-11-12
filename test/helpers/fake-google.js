'use strict';
// Pelayan Google tiruan (OAuth + Drive v3) untuk ujian sync Google Drive tanpa internet.
const http = require('http');
const crypto = require('crypto');

const FOLDER = 'application/vnd.google-apps.folder';

function startFakeGoogle() {
  const files = new Map(); // id -> { id, name, mimeType, parents, data, createdTime, trashed }
  const state = { scopeless: new Set(), noDriveScope: false, offline: false, email: 'guru.contoh@gmail.com', calls: [], tokens: new Set(), refresh: new Set(), revoked: [] };
  let seq = 0;
  const id = () => 'f' + (++seq).toString(36) + crypto.randomBytes(3).toString('hex');

  function matchQuery(q, f) {
    if (f.trashed) return false;
    for (const part of q.split(/\s+and\s+/)) {
      let m;
      if ((m = part.match(/^mimeType\s*(!=|=)\s*'([^']+)'$/))) { if ((f.mimeType === m[2]) !== (m[1] === '=')) return false; }
      else if ((m = part.match(/^name\s*=\s*'((?:\\'|[^'])*)'$/))) { if (f.name !== m[1].replace(/\\'/g, "'")) return false; }
      else if ((m = part.match(/^'([^']+)' in parents$/))) { if (!(f.parents || []).includes(m[1])) return false; }
      else if (/^trashed\s*=\s*false$/.test(part)) { /* ok */ }
      else throw new Error('query tidak disokong: ' + part);
    }
    return true;
  }
  const pub = (f) => ({ id: f.id, name: f.name, mimeType: f.mimeType, size: f.data ? String(f.data.length) : undefined, createdTime: f.createdTime });
  const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
  const authed = (req) => state.tokens.has(String(req.headers.authorization || '').replace(/^Bearer /, ''));
  const scopeless = (req) => state.scopeless.has(String(req.headers.authorization || '').replace(/^Bearer /, ''));

  const srv = http.createServer(async (req, res) => {
    if (state.offline) { req.socket.destroy(); return; }
    const u = new URL(req.url, 'http://x');
    const chunks = []; for await (const c of req) chunks.push(c);
    const body = Buffer.concat(chunks);
    state.calls.push(`${req.method} ${u.pathname}`);

    if (u.pathname === '/auth') {
      const to = new URL(u.searchParams.get('redirect_uri'));
      to.searchParams.set('code', 'kod-' + crypto.randomBytes(4).toString('hex'));
      to.searchParams.set('state', u.searchParams.get('state'));
      res.writeHead(302, { Location: to.toString() }); return res.end();
    }
    if (u.pathname === '/token') {
      const p = new URLSearchParams(body.toString());
      const at = 'at-' + crypto.randomBytes(6).toString('hex'); state.tokens.add(at);
      if (p.get('grant_type') === 'authorization_code') {
        const rt = 'rt-' + crypto.randomBytes(6).toString('hex'); state.refresh.add(rt);
        const scope = state.noDriveScope ? 'openid https://www.googleapis.com/auth/userinfo.email' : 'https://www.googleapis.com/auth/drive.file openid https://www.googleapis.com/auth/userinfo.email';
        if (state.noDriveScope) state.scopeless.add(at);
        return json(res, 200, { access_token: at, refresh_token: rt, expires_in: 3600, scope });
      }
      if (p.get('grant_type') === 'refresh_token') { if (!state.refresh.has(p.get('refresh_token'))) return json(res, 400, { error: 'invalid_grant' }); return json(res, 200, { access_token: at, expires_in: 3600 }); }
      return json(res, 400, { error: 'unsupported_grant_type' });
    }
    if (u.pathname === '/revoke') { state.revoked.push(u.searchParams.get('token')); state.refresh.delete(u.searchParams.get('token')); return json(res, 200, {}); }
    if (u.pathname === '/userinfo') return authed(req) ? json(res, 200, { email: state.email }) : json(res, 401, { error: { message: 'unauth' } });
    if (!authed(req)) return json(res, 401, { error: { message: 'Invalid Credentials' } });
    if (scopeless(req)) return json(res, 403, { error: { code: 403, message: 'Request had insufficient authentication scopes.', status: 'PERMISSION_DENIED', details: [{ reason: 'ACCESS_TOKEN_SCOPE_INSUFFICIENT' }] } });

    if (u.pathname === '/drive/v3/files' && req.method === 'GET') {
      const list = [...files.values()].filter((f) => matchQuery(u.searchParams.get('q') || '', f)).sort((a, b) => b.createdTime.localeCompare(a.createdTime));
      return json(res, 200, { files: list.map(pub) });
    }
    if (u.pathname === '/drive/v3/files' && req.method === 'POST') {
      const m = JSON.parse(body.toString());
      if (m.parents && !files.has(m.parents[0])) return json(res, 404, { error: { message: 'File not found: ' + m.parents[0] } });
      const f = { id: id(), name: m.name, mimeType: m.mimeType, parents: m.parents || [], createdTime: new Date(Date.now() + seq).toISOString() };
      files.set(f.id, f); return json(res, 200, { id: f.id });
    }
    if (u.pathname === '/upload/drive/v3/files' && req.method === 'POST') {
      const boundary = /boundary=([^;]+)/.exec(req.headers['content-type'])[1];
      const s = body.toString('latin1');
      const parts = s.split(`--${boundary}`).filter((p) => p && !p.startsWith('--'));
      const sect = (p) => { const i = p.indexOf('\r\n\r\n'); return { head: p.slice(0, i), data: p.slice(i + 4).replace(/\r\n$/, '') }; };
      const meta = JSON.parse(sect(parts[0]).data);
      const data = Buffer.from(sect(parts[1]).data, 'latin1');
      if (!files.has(meta.parents[0])) return json(res, 404, { error: { message: 'File not found: ' + meta.parents[0] } });
      const f = { id: id(), name: meta.name, mimeType: /Content-Type: ([^\r\n]+)/.exec(sect(parts[1]).head)[1], parents: meta.parents, data, createdTime: new Date(Date.now() + seq).toISOString() };
      files.set(f.id, f); return json(res, 200, { id: f.id, name: f.name, size: String(data.length) });
    }
    const m = u.pathname.match(/^\/drive\/v3\/files\/([^/]+)$/);
    if (m) {
      const f = files.get(decodeURIComponent(m[1]));
      if (!f || f.trashed) return json(res, 404, { error: { message: 'File not found' } });
      if (req.method === 'DELETE') { files.delete(f.id); res.writeHead(204); return res.end(); }
      if (u.searchParams.get('alt') === 'media') { res.writeHead(200, { 'Content-Type': 'application/octet-stream' }); return res.end(f.data); }
      return json(res, 200, pub(f));
    }
    json(res, 404, { error: { message: 'tiada laluan' } });
  });

  return new Promise((resolve) => srv.listen(0, '127.0.0.1', () => {
    const base = `http://127.0.0.1:${srv.address().port}`;
    resolve({
      base, files, state, close: () => new Promise((r) => { srv.closeAllConnections?.(); srv.close(r); }),
      endpoints: { auth: base + '/auth', token: base + '/token', userinfo: base + '/userinfo', api: base + '/drive/v3', upload: base + '/upload/drive/v3', revoke: base + '/revoke' },
      folder: (name) => [...files.values()].find((f) => f.mimeType === FOLDER && f.name === name),
      inFolder: (name) => { const p = [...files.values()].find((f) => f.mimeType === FOLDER && f.name === name); return p ? [...files.values()].filter((f) => (f.parents || []).includes(p.id)) : []; },
    });
  }));
}

module.exports = { startFakeGoogle };
