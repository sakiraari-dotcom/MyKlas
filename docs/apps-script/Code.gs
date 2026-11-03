/**
 * MyKlas · Perkhidmatan lesen (Google Apps Script + Google Sheets)
 * © 2026 MyKlas · Ts Abd Rahman
 *
 * Helaian yang diperlukan (cipta sendiri dalam Spreadsheet terikat):
 *   Kunci    : kunci | pakej (advance/basic) | status (baru/aktif/batal) | machineId | nama | sekolah | tarikh_aktif
 *   Percubaan: machineId | mula (ms) | tarikh_daftar
 *   Mesej    : id | tajuk | isi | jenis (info/update/promo) | url | aktif (TRUE/FALSE)
 *
 * Terbitkan: Deploy › New deployment › Web app › Execute as: Me › Who has access: Anyone.
 * Salin URL /exec ke config.json → "serviceUrl".
 */
function sheet_(n) { return SpreadsheetApp.getActive().getSheetByName(n); }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function find_(sh, col, val) {
  const v = sh.getDataRange().getValues();
  for (let i = 1; i < v.length; i++) if (String(v[i][col]) === String(val)) return { row: i + 1, data: v[i] };
  return null;
}

function doGet(e) {
  if (e.parameter.action === 'messages') {
    const v = sheet_('Mesej').getDataRange().getValues().slice(1).filter((r) => r[5] === true);
    return out_({ items: v.map((r) => ({ id: String(r[0]), title: r[1], body: r[2], kind: r[3] || 'info', url: r[4] || null })) });
  }
  return out_({ ok: true, service: 'MyKlas' });
}

function doPost(e) {
  const p = JSON.parse(e.postData.contents || '{}');
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    if (p.action === 'trial') {
      const sh = sheet_('Percubaan'); const f = find_(sh, 0, p.machineId);
      if (f) return out_({ ok: true, start: Number(f.data[1]) });
      sh.appendRow([p.machineId, Number(p.start), new Date()]);
      return out_({ ok: true, start: Number(p.start) });
    }
    if (p.action === 'activate') {
      const sh = sheet_('Kunci'); const f = find_(sh, 0, p.key);
      if (!f) return out_({ ok: false, reason: 'tidak-wujud' });
      const [, pkg, status, mid] = f.data;
      if (status === 'batal') return out_({ ok: false, reason: 'dibatalkan' });
      if (mid && mid !== p.machineId) return out_({ ok: false, reason: 'digunakan' }); // 1 kunci = 1 komputer (admin boleh kosongkan machineId untuk pindah)
      sh.getRange(f.row, 3, 1, 5).setValues([['aktif', p.machineId, p.name || '', p.school || '', new Date()]]);
      return out_({ ok: true, pkg: pkg });
    }
    if (p.action === 'check') {
      const f = find_(sheet_('Kunci'), 0, p.key);
      if (!f || f.data[2] === 'batal' || (f.data[3] && f.data[3] !== p.machineId)) return out_({ ok: false });
      return out_({ ok: true, pkg: f.data[1] });
    }
    return out_({ ok: false, reason: 'tindakan-tidak-dikenali' });
  } finally { lock.releaseLock(); }
}
