'use strict';
// Baca senarai murid daripada Excel (.xlsx) atau CSV. Kesan lajur secara automatik.
const ExcelJS = require('exceljs');

const COLS = {
  name: /^(nama|name|nama murid|nama penuh|student)/i,
  gender: /^(jantina|gender|l\/p)/i,
  guardian_name: /(penjaga|ibu|bapa|waris|guardian|parent)/i,
  guardian_phone: /(telefon|tel|phone|no\.? h\/p|hp|mobile|whatsapp)/i,
  class: /^(kelas|class)/i,
};

function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  const sep = (text.split('\n')[0].match(/;/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => String(x).trim()));
}

function toObjects(grid) {
  if (!grid.length) return [];
  const head = grid[0].map((h) => String(h || '').trim());
  const map = {};
  head.forEach((h, i) => { for (const [k, re] of Object.entries(COLS)) if (map[k] == null && re.test(h)) map[k] = i; });
  let body = grid.slice(1);
  if (map.name == null) {
    // Tiada pengepala: guna lajur teks paling panjang sebagai nama
    body = grid;
    const widths = (grid[0] || []).map((_, i) => grid.reduce((a, r) => a + String(r[i] || '').length, 0));
    map.name = widths.indexOf(Math.max(...widths));
  }
  return body.map((r) => ({
    name: String(r[map.name] ?? '').trim(),
    gender: map.gender != null ? String(r[map.gender] ?? '').trim().toUpperCase().slice(0, 1) || null : null,
    guardian_name: map.guardian_name != null ? String(r[map.guardian_name] ?? '').trim() || null : null,
    guardian_phone: map.guardian_phone != null ? String(r[map.guardian_phone] ?? '').trim() || null : null,
    class: map.class != null ? String(r[map.class] ?? '').trim() || null : null,
  })).filter((r) => r.name && !/^\d+$/.test(r.name));
}

async function parseStudents(buffer, filename) {
  if (/\.csv$/i.test(filename) || /\.txt$/i.test(filename)) return toObjects(parseCsv(buffer.toString('utf8').replace(/^﻿/, '')));
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const ws = wb.worksheets[0];
  const grid = [];
  ws.eachRow({ includeEmpty: false }, (row) => {
    const vals = row.values.slice(1).map((v) => (v && typeof v === 'object' ? (v.text || v.result || (v.richText ? v.richText.map((t) => t.text).join('') : '')) : v));
    grid.push(vals);
  });
  return toObjects(grid);
}

async function exportXlsx(sheets) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'MyKlas';
  for (const s of sheets) {
    const ws = wb.addWorksheet(s.name.slice(0, 30));
    if (!s.rows.length) continue;
    const cols = Object.keys(s.rows[0]);
    ws.columns = cols.map((c) => ({ header: c, key: c, width: Math.max(8, Math.min(40, Math.max(c.length, ...s.rows.map((r) => String(r[c] ?? '').length)) + 2)) }));
    ws.getRow(1).font = { bold: true };
    s.rows.forEach((r) => ws.addRow(r));
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

module.exports = { parseStudents, parseCsv, toObjects, exportXlsx };
