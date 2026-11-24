'use strict';
// Fungsi sistem Google Drive (dikongsi oleh proses utama Electron & pelayan pembangunan/ujian).
const fs = require('fs');
const { execFile } = require('child_process');

/** Windows: adakah sambungan internet semasa bermeter (data mudah alih / hotspot)? */
function isMetered() {
  if (process.platform !== 'win32') return Promise.resolve(false);
  const ps = "[void][Windows.Networking.Connectivity.NetworkInformation,Windows.Networking.Connectivity,ContentType=WindowsRuntime];$p=[Windows.Networking.Connectivity.NetworkInformation]::GetInternetConnectionProfile();if($p){$c=$p.GetConnectionCost();$w=$p.IsWlanConnectionProfile;$m=$p.IsWwanConnectionProfile;Write-Output \"$($c.NetworkCostType)|$($c.Roaming)|$w|$m\"}";
  return new Promise((resolve) => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { timeout: 15000, windowsHide: true }, (err, out) => {
      if (err) return resolve(false);
      const [cost, roaming, , wwan] = String(out).trim().split('|');
      resolve(wwan === 'True' || roaming === 'True' || (cost && cost !== 'Unrestricted' && cost !== 'Unknown'));
    });
  });
}

function createDriveService({ drive, api, emit = () => {}, restoreFromFile }) {
  const push = () => emit('drive', drive.status());
  // Surat yang tertangguh (tiada internet) ditanda "disalin" bila berjaya dimuat naik kemudian
  drive.onUploaded = (it) => { if (it.meta && it.meta.letter) api.call('letters.setDrive', { id: it.meta.letter, name: it.name }).catch(() => {}); };

  /** Salin satu surat ke MyKlas/Surat Rasmi/<tugas>. Pulangkan true (disalin), false (ditangguh) atau null (Drive tidak disambung / dimatikan). */
  async function mirrorLetter(id) {
    const d = await api.call('letters.driveInfo', { id });
    if (d.uploaded || !fs.existsSync(d.path)) return d.uploaded || null;
    const ok = await drive.mirror(d.path, d.folder, 'application/pdf', d.name, { letter: id });
    if (ok) await api.call('letters.setDrive', { id, name: d.name });
    push();
    return ok;
  }

  /** Satu kitaran sync: sandaran pangkalan data (jika dipilih) + fail tertangguh. */
  async function sync(manual) {
    if (drive.busy) { if (manual) throw new Error('Sync sedang berjalan'); return null; }
    drive.busy = true; emit('drive', { ...drive.status(), syncing: true });
    try {
      const c = drive.cfg();
      const parts = [];
      if (c.content.db) {
        const f = await api.call('backup.create', { label: manual ? 'manual' : 'auto' });
        const r = await drive.uploadBackup(f, manual ? 'manual' : 'auto');
        parts.push(`sandaran pangkalan data${r.encrypted ? ' (disulitkan)' : ''}`);
      }
      const n = await drive.flushQueue();
      if (n) parts.push(`${n} fail tertangguh`);
      const what = parts.length ? parts.join(' + ') : 'tiada kandungan dipilih';
      drive.log(`${manual ? 'Sync manual' : 'Sandaran automatik'} — ${what.charAt(0).toUpperCase()}${what.slice(1)}`);
      if (!parts.length) drive.setS('driveLastSync', Date.now());
      return drive.status();
    } catch (e) {
      drive.setS('driveLastError', e.message);
      if (e.code === 'offline') drive.log('Tiada internet — akan cuba semula', 'tangguh');
      else drive.log(e.message, 'gagal');
      if (manual) throw e;
      return null;
    } finally { drive.busy = false; push(); }
  }

  /** Dipanggil secara berkala & bila komputer bangun: sync harian jika automatik dihidupkan. */
  async function autoSync() {
    const st = drive.status(); const c = drive.cfg();
    if (!st.connected || !c.auto) return false;
    const due = Date.now() - (st.lastSync || 0) > 20 * 3600 * 1000 || st.pending > 0 || !!st.lastError;
    if (!due) return false;
    if (c.wifiOnly && await isMetered()) { drive.log('Sambungan data mudah alih — sync ditangguh hingga Wi-Fi', 'tangguh'); return false; }
    await sync(false);
    return true;
  }

  const handlers = {
    'drive.status': () => ({ ...drive.status(), cfg: drive.cfg(), history: drive.history(), syncing: drive.busy }),
    'drive.connect': async () => { const s = await drive.connect(); sync(false).catch(() => {}); return s; },
    'drive.disconnect': () => drive.disconnect(),
    'drive.setCfg': (patch) => drive.setCfg(patch),
    'drive.syncNow': () => sync(true),
    'drive.overview': () => drive.overview(),
    'drive.listBackups': () => drive.listBackups(),
    'drive.restore': async ({ id, password }) => {
      const tmp = await drive.downloadBackup(id, password);
      drive.log('Data dipulihkan daripada sandaran Drive');
      return restoreFromFile(tmp);
    },
    'letters.mirror': ({ id }) => mirrorLetter(id),
    /** Komputer baharu / selepas pulih sandaran: muat turun semula fail surat daripada Drive. */
    'letters.fetchDrive': async ({ id }) => {
      const d = await api.call('letters.driveInfo', { id });
      const buf = await drive.downloadByName(d.folder, d.name);
      await api.call('letters.restoreFile', { id, base64: buf.toString('base64') });
      return true;
    },
    'drive.uploadPdf': async ({ base64, name, folder = 'OPR' }) => {
      const os = require('os'); const path = require('path');
      const f = path.join(os.tmpdir(), name); fs.writeFileSync(f, Buffer.from(base64, 'base64'));
      const r = await drive.upload(f, folder, 'application/pdf');
      drive.log(`${name} → ${folder}`); push();
      return r;
    },
  };

  /** Selepas guru menyimpan PDF/Excel: salin ke Drive di latar belakang (jika kandungan dihidupkan). */
  function mirror(file, folder, mime) {
    if (!file || !folder) return;
    drive.mirror(file, folder, mime).then(push).catch(() => {});
  }

  return { sync, autoSync, handlers, mirror, mirrorLetter };
}

module.exports = { createDriveService, isMetered };
