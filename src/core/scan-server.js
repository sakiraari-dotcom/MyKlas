'use strict';
// Pelayan setempat untuk imbasan OMR melalui PELAYAR TELEFON (tiada apl diperlukan).
// Guru imbas kod QR di skrin komputer → telefon membuka halaman ini → "Ambil gambar"
// menggunakan apl kamera asal telefon → gambar dihantar ke komputer → komputer menanda.
// Telefon & komputer mesti dalam rangkaian yang sama (Wi-Fi sekolah, atau hotspot laptop/telefon).

const http = require('http');
const os = require('os');
const crypto = require('crypto');
const QRCode = require('qrcode');
const { phonePage, letterPage } = require('./scan-page');

const MAX_UPLOAD = 20 * 1024 * 1024;
const SESSION_TTL = 3 * 3600 * 1000;

function lanAddresses() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const n of list || []) {
      if (n.family !== 'IPv4' || n.internal) continue;
      const a = n.address;
      const priv = /^10\./.test(a) || /^192\.168\./.test(a) || /^172\.(1[6-9]|2\d|3[01])\./.test(a);
      const hotspot = /^192\.168\.137\./.test(a); // hotspot Windows
      out.push({ name, address: a, private: priv, hotspot, score: (hotspot ? 3 : 0) + (priv ? 2 : 0) + (/wi-?fi|wlan|wireless/i.test(name) ? 1 : 0) });
    }
  }
  return out.sort((a, b) => b.score - a.score);
}

class ScanServer {
  constructor({ api, port = 8765, onEvent = () => {} }) {
    this.api = api; this.port = port; this.onEvent = onEvent;
    this.sessions = new Map();
    this.server = null;
  }

  async start() {
    if (this.server) return this.port;
    this.server = http.createServer((req, res) => this._handle(req, res).catch((e) => this._json(res, 500, { ok: false, error: e.message || 'Ralat pelayan' })));
    for (let p = this.port; p < this.port + 20; p++) {
      try {
        await new Promise((resolve, reject) => { this.server.once('error', reject); this.server.listen(p, '0.0.0.0', () => { this.server.off('error', reject); resolve(); }); });
        this.port = p; return p;
      } catch (e) { if (e.code !== 'EADDRINUSE') throw e; }
    }
    throw new Error('Tiada port kosong untuk pelayan imbasan');
  }

  stop() { if (this.server) { this.server.close(); this.server = null; } this.sessions.clear(); }

  async openSession(exam_id, address) {
    await this.start();
    for (const [t, s] of this.sessions) if (s.exam_id === exam_id) this.sessions.delete(t);
    const token = crypto.randomBytes(9).toString('base64url');
    this.sessions.set(token, { exam_id, created: Date.now(), expires: Date.now() + SESSION_TTL, scans: [] });
    const addrs = lanAddresses();
    const host = address || (addrs[0] && addrs[0].address) || '127.0.0.1';
    const url = `http://${host}:${this.port}/s/${token}`;
    const qr = await QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: '#141414', light: '#FFFFFF' } });
    return { token, url, qr, addresses: addrs, port: this.port, expires: Date.now() + SESSION_TTL };
  }

  /** Sesi "Snap Surat" (Tugas Saya): telefon menghantar gambar halaman surat ke komputer. */
  async openLetterSession(address) {
    await this.start();
    for (const [t, s] of this.sessions) if (s.kind === 'surat') this.sessions.delete(t);
    const token = crypto.randomBytes(9).toString('base64url');
    this.sessions.set(token, { kind: 'surat', created: Date.now(), expires: Date.now() + SESSION_TTL, n: 0 });
    const addrs = lanAddresses();
    const host = address || (addrs[0] && addrs[0].address) || '127.0.0.1';
    const url = `http://${host}:${this.port}/s/${token}`;
    const qr = await QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: '#141414', light: '#FFFFFF' } });
    return { token, url, qr, addresses: addrs, port: this.port, expires: Date.now() + SESSION_TTL };
  }

  closeSession(token) { this.sessions.delete(token); }

  _session(token) {
    const s = this.sessions.get(token);
    if (!s) return null;
    if (Date.now() > s.expires) { this.sessions.delete(token); return null; }
    return s;
  }

  async _handle(req, res) {
    const u = new URL(req.url, 'http://x');
    const parts = u.pathname.split('/').filter(Boolean);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    if (req.method === 'GET' && parts[0] === 's' && parts[1]) {
      const s = this._session(parts[1]);
      res.writeHead(s ? 200 : 410, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(s && s.kind === 'surat' ? letterPage({ token: parts[1], valid: true }) : phonePage({ token: parts[1], valid: !!s }));
    }
    if (parts[0] === 'api' && parts[1]) {
      const s = this._session(parts[1]);
      if (!s) return this._json(res, 410, { ok: false, error: 'Sesi imbasan tamat. Imbas semula kod QR di skrin komputer.' });
      if (s.kind === 'surat') {
        if (req.method === 'GET' && parts[2] === 'info') return this._json(res, 200, { ok: true, n: s.n });
        if (req.method === 'POST' && parts[2] === 'page') {
          const body = await readBody(req, MAX_UPLOAD);
          if (!body.length) return this._json(res, 400, { ok: false, error: 'Tiada gambar diterima' });
          try { const r = await this.api.call('letters.snapPage', { token: parts[1], image: body }); s.n = r.n; return this._json(res, 200, { ok: true, n: r.n }); }
          catch (e) { return this._json(res, 200, { ok: false, error: e.message }); }
        }
        return this._json(res, 404, { ok: false, error: 'Tidak dijumpai' });
      }
      if (req.method === 'GET' && parts[2] === 'info') {
        const r = await this.api.call('exams.results', { id: s.exam_id });
        return this._json(res, 200, {
          ok: true, exam: { name: r.exam.name, class_name: r.exam.class_name, subject: r.exam.subject, questions: r.exam.questions },
          done: r.done, total: r.total, keyMissing: !r.exam.answer_key.some(Boolean), recent: s.scans.slice(-12).reverse(),
        });
      }
      if (req.method === 'POST' && parts[2] === 'scan') {
        const body = await readBody(req, MAX_UPLOAD);
        if (!body.length) return this._json(res, 400, { ok: false, error: 'Tiada gambar diterima' });
        let r;
        try { r = await this.api.call('omr.process', { exam_id: s.exam_id, image: body }); }
        catch (e) { return this._json(res, 200, { ok: false, error: e.message }); }
        const brief = r.ok ? {
          ok: true, studentNo: r.studentNo, name: r.student ? r.student.short : null, matched: !!r.student,
          score: r.score, total: r.total, percent: r.percent, needsReview: r.needsReview, replaced: r.replaced, keyMissing: r.keyMissing, flagged: r.flagged, at: Date.now(),
        } : { ok: false, error: r.error, at: Date.now() };
        s.scans.push(brief);
        this.onEvent('scan', { exam_id: s.exam_id, ...brief });
        return this._json(res, 200, brief);
      }
    }
    if (req.method === 'GET' && u.pathname === '/') { res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('MyKlas — pelayan imbasan aktif. Imbas kod QR di skrin komputer.'); }
    this._json(res, 404, { ok: false, error: 'Tidak dijumpai' });
  }

  _json(res, code, obj) { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); }
}

function readBody(req, max) {
  return new Promise((resolve, reject) => {
    const chunks = []; let n = 0;
    req.on('data', (c) => { n += c.length; if (n > max) { reject(new Error('Gambar terlalu besar')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

module.exports = { ScanServer, lanAddresses };
