'use strict';
const crypto = require('crypto');

const pad2 = (n) => String(n).padStart(2, '0');
const today = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const uid = () => crypto.randomBytes(8).toString('hex');
const J = (s, d) => { try { return s == null ? d : JSON.parse(s); } catch { return d; } };

/** Kod kelas ringkas: "4 Bestari" → "4B", "Tingkatan 2 Amanah" → "2A". */
function classCode(name) {
  const m = /(\d+)\s*([A-Za-z])?/.exec(name || '');
  if (!m) return (name || 'K').replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase();
  const after = name.slice(m.index + m[1].length).trim();
  return `${m[1]}${(after[0] || '').toUpperCase()}`;
}
function classLevel(name) { const m = /(\d+)/.exec(name || ''); return m ? Number(m[1]) : null; }

function matric(fmt, { year, code, no }) {
  return (fmt || 'MK{yy}-{kod}-{bil}')
    .replace('{yy}', String(year).slice(-2)).replace('{yyyy}', String(year))
    .replace('{kod}', code).replace('{kelas}', code).replace('{bil}', pad2(no));
}

/** Susun nama ikut abjad Malaysia (abaikan bin/binti/a/l/a/p untuk kunci susunan utama tidak — guna nama penuh). */
function byName(a, b) { return a.name.localeCompare(b.name, 'ms', { sensitivity: 'base' }); }

function initials(name) {
  const parts = String(name || '').replace(/\b(bin|binti|bt|a\/l|a\/p)\b.*/i, '').trim().split(/\s+/);
  return ((parts[0] || '?')[0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
}

function shortName(name) {
  const p = String(name || '').split(/\s+/);
  const i = p.findIndex((w) => /^(bin|binti|bt|a\/l|a\/p)$/i.test(w));
  return i > 0 ? p.slice(0, Math.min(i, 2)).join(' ') : p.slice(0, 2).join(' ');
}

function grade(pct) {
  if (pct == null || Number.isNaN(pct)) return null;
  if (pct >= 80) return 'A';
  if (pct >= 65) return 'B';
  if (pct >= 50) return 'C';
  if (pct >= 40) return 'D';
  return 'E';
}

const ONES = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'lapan', 'sembilan'];
function under1000(x) {
  const s = [];
  const h = Math.floor(x / 100), r = x % 100;
  if (h) s.push(h === 1 ? 'seratus' : `${ONES[h]} ratus`);
  if (r >= 20) { s.push(`${ONES[Math.floor(r / 10)]} puluh`); if (r % 10) s.push(ONES[r % 10]); }
  else if (r >= 11) s.push(r === 11 ? 'sebelas' : `${ONES[r - 10]} belas`);
  else if (r === 10) s.push('sepuluh');
  else if (r) s.push(ONES[r]);
  return s.join(' ');
}
/** 95.5 → "Sembilan puluh lima dan sen lima puluh" */
function ringgitWords(n) {
  const rm = Math.floor(n + 1e-9), sen = Math.round((n - rm) * 100);
  const parts = [];
  const th = Math.floor(rm / 1000), rest = rm % 1000;
  if (th) parts.push(th === 1 ? 'seribu' : `${under1000(th)} ribu`);
  if (rest) parts.push(under1000(rest));
  let t = parts.join(' ') || 'kosong';
  t = t.charAt(0).toUpperCase() + t.slice(1);
  return sen ? `${t} dan sen ${under1000(sen)}` : t;
}

const DAYS = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
const MONTHS = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'];
function fmtDate(iso, opt = {}) {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const mon = opt.short ? MONTHS[m - 1].slice(0, 3) : MONTHS[m - 1];
  return `${opt.day ? DAYS[dt.getDay()] + ', ' : ''}${d} ${mon} ${y}`;
}

module.exports = { pad2, today, uid, J, classCode, classLevel, matric, byName, initials, shortName, grade, ringgitWords, fmtDate, DAYS, MONTHS };
