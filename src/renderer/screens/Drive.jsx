import React, { useEffect, useState } from 'react';
import { api, sys, Btn, Card, Empty, Page, Locked, useApp, useData, fmtDate } from '../ui';
import { onEvent } from '../bridge';

export default function Drive() {
  const app = useApp();
  const st = useData(() => sys('drive.status').catch(() => ({ configured: false, connected: false })), []);
  const backups = useData(() => api('backup.list'), []);
  const [busy, setBusy] = useState('');
  useEffect(() => onEvent((t) => { if (t === 'drive') st.reload(); }), []);
  const run = async (k, fn) => { setBusy(k); try { await fn(); } catch (e) { app.fail(e); } setBusy(''); st.reload(); backups.reload(); };
  const s = st.data || {};
  const adv = app.can.drive;
  return (
    <Page title="Sandaran & Google Drive" crumb="Data kekal dalam komputer anda · sandaran ke USB atau Drive anda sendiri">
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <Card title="Sandaran tempatan">
          <div className="col" style={{ gap: 10 }}>
            <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.6 }}>Fail sandaran <span className="mono">.mkb</span> mengandungi semua data MyKlas. Simpan salinan dalam pemacu USB secara berkala.</p>
            <div className="row">
              <Btn kind="primary" disabled={!!busy} onClick={() => run('b', async () => { const f = await sys('backupToFolder'); if (f) app.toast(`Sandaran disimpan: ${String(f).split(/[\\/]/).pop()}`); })}>{busy === 'b' ? '…' : 'Sandar ke folder / USB'}</Btn>
              <Btn disabled={!!busy} onClick={() => run('r', async () => { if (!confirm('Pulihkan data daripada fail sandaran? Data semasa akan disandarkan dahulu, kemudian MyKlas dimulakan semula.')) return; await sys('restoreBackup'); })}>Pulihkan daripada sandaran</Btn>
            </div>
          </div>
        </Card>
        {adv ? (
          <Card title="Google Drive" actions={s.connected ? <span className="badge ok">Bersambung</span> : <span className="badge">Tidak bersambung</span>}>
            <div className="col" style={{ gap: 10 }}>
              {!s.configured ? <div className="note warn">Google Drive belum dikonfigurasi dalam binaan ini (Client ID Google). Sandaran tempatan tetap berfungsi.</div>
                : s.connected ? <>
                  <div style={{ fontSize: 13.5 }}>Akaun: <b>{s.email || '—'}</b><br />Sandaran terakhir: <b>{s.lastSync ? fmtDate(String(s.lastSync).slice(0, 10)) + ' ' + String(s.lastSync).slice(11, 16) : 'belum'}</b></div>
                  <div style={{ fontSize: 12.5, color: 'var(--mut)' }}>Sandaran automatik harian ke <span className="mono">MyKlas/Sandaran</span>. OPR & PDF ke <span className="mono">MyKlas/OPR</span>. MyKlas hanya boleh melihat fail yang dibuatnya sendiri.</div>
                  <div className="row"><Btn kind="primary" disabled={!!busy} onClick={() => run('s', async () => { await sys('drive.syncNow'); app.toast('Sandaran dimuat naik ke Google Drive'); })}>{busy === 's' ? 'Memuat naik…' : 'Sandar sekarang'}</Btn><Btn kind="ghost" onClick={() => run('d', () => sys('drive.disconnect'))}>Putuskan</Btn></div>
                </> : <>
                  <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.6 }}>Sambung akaun Google anda — pelayar akan dibuka untuk log masuk. Kebenaran terhad kepada fail yang dicipta MyKlas sahaja.</p>
                  <Btn kind="primary" disabled={!!busy} onClick={() => run('c', async () => { await sys('drive.connect'); app.toast('Google Drive bersambung'); })}>{busy === 'c' ? 'Menunggu log masuk…' : 'Sambung Google Drive'}</Btn>
                </>}
            </div>
          </Card>
        ) : <Locked feature="drive" title="Sandaran automatik ke Google Drive" desc="Sandaran harian automatik dan simpan OPR/PDF terus ke Drive anda." />}
      </div>
      <Card title="Sandaran dalam komputer ini" pad={false}>
        {(backups.data || []).length ? <table className="t"><thead><tr><th>Fail</th><th>Tarikh</th><th>Saiz</th><th /></tr></thead>
          <tbody>{backups.data.map((b) => <tr key={b.file}><td className="mono" style={{ fontSize: 12 }}>{b.name}</td><td>{fmtDate(String(b.mtime).slice(0, 10))}</td><td className="mono">{(b.size / 1024).toFixed(0)} KB</td><td style={{ textAlign: 'right' }}><Btn size="sm" kind="ghost" onClick={() => sys('revealFile', { file: b.file })}>Tunjuk dalam folder</Btn></td></tr>)}</tbody></table>
          : <Empty title="Belum ada sandaran" />}
      </Card>
    </Page>
  );
}
