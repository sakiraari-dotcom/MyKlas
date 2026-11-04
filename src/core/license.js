'use strict';
// Lesen MyKlas: percubaan 60 hari, key DSMK-NNNNNN-XXXX, pakej Basic / Advance.
//
// Kod semakan (XXXX) = HMAC-SHA256(rahsia, "<siri>|<pakej>") dipetakan ke abjad 32 aksara.
// Ini membolehkan aplikasi mengenal pasti pakej (A/B) TANPA internet tanpa mengubah format key.
// Penjana key (Apps Script) mesti menggunakan rahsia & algoritma yang sama — lihat docs/APPS_SCRIPT.md.

const crypto = require('crypto');
const os = require('os');

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const DEFAULT_SECRET = process.env.MYKLAS_KEY_SECRET || 'MYKLAS-TUKAR-RAHSIA-INI-SEBELUM-TERBIT';
const TRIAL_DAYS_DEFAULT = 60;
const DAY = 24 * 3600 * 1000;

const ADVANCE_FEATURES = [
  'sasaran', 'itemAnalysis', 'opr', 'drive', 'themes', 'kelasSaya', 'tugasSaya',
  'minit', 'peringatan', 'kadPlus', 'omrUnlimited', 'headcount',
];
const BASIC_OMR_MONTHLY_LIMIT = 3;

function checkCode(serial, pkg, secret = DEFAULT_SECRET) {
  const h = crypto.createHmac('sha256', secret).update(`${serial}|${pkg}`).digest();
  let out = '';
  for (let i = 0; i < 4; i++) out += ALPHABET[h[i] % 32];
  return out;
}

function makeKey(serialNumber, pkg = 'A', secret = DEFAULT_SECRET) {
  const serial = String(serialNumber).padStart(6, '0');
  return `DSMK-${serial}-${checkCode(serial, pkg, secret)}`;
}

function normaliseKey(k) {
  return String(k || '').toUpperCase().replace(/\s+/g, '').trim();
}

/** Semak format & kod semakan. Pulangkan { ok, pkg, serial, reason }. */
function parseKey(input, secret = DEFAULT_SECRET) {
  const k = normaliseKey(input);
  if (!k) return { ok: false, reason: 'kosong' };
  if (!k.startsWith('DSMK')) return { ok: false, reason: 'awalan' };
  const m = /^DSMK-(\d{6})-([A-Z0-9]{4})$/.exec(k);
  if (!m) return { ok: false, reason: 'format' };
  const [, serial, code] = m;
  for (const pkg of ['A', 'B']) {
    if (checkCode(serial, pkg, secret) === code) return { ok: true, key: k, serial, pkg: pkg === 'A' ? 'advance' : 'basic' };
  }
  return { ok: false, reason: 'semakan' };
}

function machineId() {
  const nets = os.networkInterfaces();
  const macs = Object.values(nets).flat().filter((n) => n && !n.internal && n.mac && n.mac !== '00:00:00:00:00:00').map((n) => n.mac).sort();
  const cpu = (os.cpus()[0] || {}).model || '';
  const raw = [os.hostname(), os.platform(), os.arch(), cpu, macs[0] || ''].join('|');
  const h = crypto.createHash('sha256').update(raw).digest();
  let s = '';
  for (let i = 0; i < 8; i++) s += ALPHABET[h[i] % 32];
  return `PC-${s.slice(0, 4)}-${s.slice(4)}`;
}

class LicenseService {
  /**
   * @param {object} o
   * @param {import('better-sqlite3').Database} o.db
   * @param {() => number} [o.now]
   * @param {string} [o.serviceUrl] URL Apps Script (kosong = mod luar talian)
   * @param {{read:()=>string|null, write:(s:string)=>void}} [o.marker] storan kedua tarikh mula percubaan
   */
  constructor({ db, now = () => Date.now(), serviceUrl = '', marker = null, secret = DEFAULT_SECRET, fetchImpl = globalThis.fetch }) {
    this.db = db; this.now = now; this.serviceUrl = serviceUrl; this.marker = marker; this.secret = secret; this.fetch = fetchImpl;
  }

  _get() {
    const r = this.db.prepare("SELECT value FROM settings WHERE key='license'").get();
    return r ? JSON.parse(r.value) : { mode: 'none' };
  }
  _set(v) {
    this.db.prepare("INSERT INTO settings(key,value) VALUES('license',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(JSON.stringify(v));
  }

  trialDays() {
    const r = this.db.prepare("SELECT value FROM settings WHERE key='trialDays'").get();
    return r ? Number(JSON.parse(r.value)) || TRIAL_DAYS_DEFAULT : TRIAL_DAYS_DEFAULT;
  }

  /** Mula percubaan. Jika penanda lama wujud (pasang semula), tarikh asal digunakan. */
  async startTrial() {
    const L = this._get();
    if (L.mode === 'active') return this.status();
    const mid = machineId();
    let start = this.now();
    const prior = this.marker && this.marker.read();
    if (prior && !Number.isNaN(Number(prior))) start = Math.min(start, Number(prior));
    if (L.trialStart) start = Math.min(start, L.trialStart);
    // Daftar dalam talian (jika dikonfigurasi). Pelayan memulangkan tarikh mula sebenar bagi ID komputer ini.
    let registered = false;
    if (this.serviceUrl) {
      try {
        const res = await this._call({ action: 'trial', machineId: mid, start });
        if (res && res.start) start = Math.min(start, Number(res.start));
        registered = true;
      } catch (e) { registered = false; }
    }
    if (this.marker) this.marker.write(String(start));
    this._set({ ...L, mode: 'trial', trialStart: start, lastSeen: this.now(), machineId: mid, trialRegistered: registered });
    return this.status();
  }

  async activate(key, info = {}) {
    const p = parseKey(key, this.secret);
    if (!p.ok) return { ok: false, reason: p.reason };
    const mid = machineId();
    let verified = false; let pkg = p.pkg;
    if (this.serviceUrl) {
      let res;
      try { res = await this._call({ action: 'activate', key: p.key, machineId: mid, name: info.name || '', school: info.school || '' }); }
      catch (e) { return { ok: false, reason: 'rangkaian' }; }
      if (!res || !res.ok) return { ok: false, reason: (res && res.reason) || 'ditolak' };
      if (res.pkg) pkg = res.pkg;
      verified = true;
    }
    const L = this._get();
    const { invalidSince, invalidReason, ...rest } = L;
    this._set({ ...rest, mode: 'active', key: p.key, pkg, machineId: mid, activatedAt: this.now(), verified, lastSeen: this.now(), lastOnlineCheck: verified ? this.now() : null, registeredTo: info.name || null });
    return { ok: true, pkg, verified };
  }

  /** Semakan senyap bila ada internet. Key dibatalkan → tempoh tangguh 7 hari. */
  async silentCheck() {
    const L = this._get();
    if (!this.serviceUrl || L.mode !== 'active') return this.status();
    try {
      const res = await this._call({ action: 'check', key: L.key, machineId: L.machineId });
      const next = { ...L, lastOnlineCheck: this.now(), verified: true };
      // Hanya sebab lesen yang jelas mengunci (bukan ralat pelayan)
      if (res && res.ok === false && ['dibatalkan', 'digunakan', 'tidak-sah', 'tidak-wujud'].includes(res.reason)) { next.invalidSince = L.invalidSince || this.now(); next.invalidReason = res.reason; }
      else if (res && res.ok) { delete next.invalidSince; delete next.invalidReason; if (res.pkg) next.pkg = res.pkg; }
      this._set(next);
    } catch (e) { /* luar talian — abaikan */ }
    return this.status();
  }

  async upgradeKey(key) { return this.activate(key); }

  /** Nyahaktif lesen pada komputer ini (untuk pindah ke komputer lain). Perlu internet. */
  async deactivate() {
    const L = this._get();
    if (L.mode !== 'active') return { ok: false, reason: 'tiada-lesen' };
    if (!this.serviceUrl) return { ok: false, reason: 'rangkaian' };
    let res;
    try { res = await this._call({ action: 'deactivate', key: L.key, machineId: L.machineId || machineId() }); }
    catch (e) { return { ok: false, reason: 'rangkaian' }; }
    if (!res || !res.ok) return { ok: false, reason: (res && res.reason) || 'ditolak' };
    // Kembali ke keadaan tanpa lesen: percubaan asal (jika ada) atau tamat → skrin minta key.
    this._set({ mode: 'trial', trialStart: L.trialStart || 1, lastSeen: L.lastSeen, machineId: L.machineId, deactivatedKey: L.key, deactivatedAt: this.now() });
    return { ok: true, key: L.key };
  }

  touch() {
    const L = this._get();
    if (L.mode === 'none') return;
    const n = this.now();
    if (!L.lastSeen || n > L.lastSeen) this._set({ ...L, lastSeen: n });
  }

  status() {
    const L = this._get();
    const n = this.now();
    const total = this.trialDays();
    const base = { mode: L.mode, machineId: L.machineId || machineId(), trialDays: total };
    if (L.mode === 'active') {
      const grace = 7 * DAY;
      const extra = { key: L.key, pkg: L.pkg, activatedAt: L.activatedAt || null, lastOnlineCheck: L.lastOnlineCheck || null, invalidReason: L.invalidReason || null, registeredTo: L.registeredTo || null };
      if (L.invalidSince && n - L.invalidSince > grace) return { ...base, ...extra, mode: 'invalid', invalidSince: L.invalidSince, can: can('none') };
      return { ...base, ...extra, verified: !!L.verified, invalidSince: L.invalidSince || null, graceDaysLeft: L.invalidSince ? Math.max(0, Math.ceil((L.invalidSince + grace - n) / DAY)) : null, can: can(L.pkg) };
    }
    if (L.mode === 'trial') {
      // Kesan jam dimundurkan: guna tarikh paling lewat pernah dilihat.
      const effectiveNow = Math.max(n, (L.lastSeen || 0) - DAY);
      const end = L.trialStart + total * DAY;
      const daysLeft = Math.max(0, Math.ceil((end - effectiveNow) / DAY));
      const expired = effectiveNow >= end;
      return {
        ...base, mode: expired ? 'expired' : 'trial', trialStart: L.trialStart, trialEnd: end, daysLeft,
        clockTampered: n < (L.lastSeen || 0) - DAY,
        reminder: !expired && [14, 7, 3, 1].includes(daysLeft),
        can: expired ? can('none') : can('advance'),
      };
    }
    return { ...base, mode: 'none', can: can('none') };
  }

  async _call(payload) {
    if (!this.fetch) throw new Error('tiada fetch');
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 12000);
    try {
      const r = await this.fetch(this.serviceUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(payload), signal: ctl.signal });
      return await r.json();
    } finally { clearTimeout(t); }
  }
}

function can(pkg) {
  const all = {};
  const unlocked = pkg === 'advance' || pkg === 'trial';
  for (const f of ADVANCE_FEATURES) all[f] = unlocked;
  all.app = pkg !== 'none';
  all.pkg = pkg;
  all.omrMonthlyLimit = unlocked ? null : BASIC_OMR_MONTHLY_LIMIT;
  return all;
}

module.exports = { LicenseService, parseKey, makeKey, checkCode, machineId, can, ADVANCE_FEATURES, BASIC_OMR_MONTHLY_LIMIT, TRIAL_DAYS_DEFAULT };
