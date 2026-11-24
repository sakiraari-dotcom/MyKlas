import React, { useEffect, useState } from 'react';
import { api, sys, Btn, Card, Empty, Modal, Page, Locked, useApp, useData, fmtDate, localDay } from '../ui';
import { onEvent } from '../bridge';

// Ikut mockup "Sync Google Drive" (Drive.dc.html): belum disambung → kebenaran → tersambung.
const MON = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
const p2 = (n) => String(n).padStart(2, '0');
const tsShort = (ms) => { const d = new Date(ms); return `${p2(d.getDate())}.${p2(d.getMonth() + 1)}.${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
const tsLong = (ms) => { const d = new Date(ms); const h = d.getHours(); return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}, ${h % 12 || 12}:${p2(d.getMinutes())} ${h < 12 ? 'pg' : h < 19 ? 'ptg' : 'mlm'}`; };
const dateLong = (ms) => { const d = new Date(ms); return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`; };
const mb = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(0, Math.round(b / 1024))} KB`);
const LOG = { ok: ['Berjaya', 'var(--ok-bg)', 'var(--ok)'], tangguh: ['Ditangguh', 'var(--gold-tt)', 'var(--link)'], gagal: ['Gagal', 'var(--warn-bg)', 'var(--warn)'] };
const FOLDER_UNIT = { Sandaran: 'fail', OPR: 'PDF', 'Laporan PBD': 'Excel', Peperiksaan: 'Excel', 'Kad & Slip': 'PDF', 'Surat Rasmi': 'folder tugas' };
const H2 = { margin: 0, fontSize: 16 };
const PANEL = { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, overflow: 'hidden' };
const PH = { padding: '16px 20px', borderBottom: '1px solid var(--line-2)' };
const KICK = { fontSize: 12, fontWeight: 700, letterSpacing: 1, color: 'var(--mut)' };

const FolderIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.6l2 2h8.4A1.5 1.5 0 0 1 21 8.5v9A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5z" fill="#C9A227" /></svg>;

export default function Drive() {
  const app = useApp();
  const st = useData(() => sys('drive.status').catch(() => ({ configured: false, connected: false })), []);
  const backups = useData(() => api('backup.list'), []);
  const [ov, setOv] = useState(null);
  const [busy, setBusy] = useState('');
  const [consent, setConsent] = useState(false);
  const [restore, setRestore] = useState(false);
  const [pwForm, setPwForm] = useState(false);
  const s = st.data || {};
  const cfg = s.cfg || { content: {} };

  const loadOv = () => { if (s.connected) sys('drive.overview').then(setOv).catch(() => setOv(null)); };
  useEffect(() => onEvent((t, p) => { if (t === 'drive') { st.reload(); if (!p || !p.syncing) backups.reload(); } }), []); // eslint-disable-line
  useEffect(() => { if (s.connected && !s.syncing) loadOv(); }, [s.connected, s.lastSync, s.syncing]); // eslint-disable-line

  const run = async (k, fn) => { setBusy(k); try { await fn(); } catch (e) { app.fail(e); } setBusy(''); st.reload(); };
  const setCfg = (patch) => run('cfg', () => sys('drive.setCfg', patch));
  const adv = app.can.drive;

  const statusTxt = s.syncing || busy === 'sync' ? 'Sedang sync…' : s.lastError ? (s.pending || /internet/i.test(s.lastError) ? 'Ditangguh' : 'Perlu perhatian') : 'Disegerak';
  const dot = s.syncing || busy === 'sync' ? 'var(--gold)' : s.lastError ? '#F3A58A' : '#3DDC84';

  return (
    <Page title="Sync Google Drive" crumb="Salinan data MyKlas disimpan dalam Google Drive anda sendiri — bukan pada pelayan pembangun">
      {!adv ? <Locked feature="drive" title="Sandaran automatik ke Google Drive" desc="Sandaran automatik bila ada internet, pulihkan data jika komputer rosak, dan OPR / laporan tersusun dalam folder MyKlas di Drive anda." />
        : !s.connected ? (
          <section style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 16, padding: 40, display: 'flex', flexWrap: 'wrap', gap: 40, alignItems: 'center' }}>
            <div aria-hidden="true" style={{ flex: '0 0 160px', height: 160, borderRadius: 24, background: '#141414', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="84" height="84" viewBox="0 0 24 24" fill="none" stroke="#C9A227" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M7 18a4.5 4.5 0 0 1-.5-8.97A6 6 0 0 1 18 8a4 4 0 0 1 0 8" /><path d="M12 12v8M9 15l3-3 3 3" /></svg>
            </div>
            <div style={{ flex: '1 1 420px', display: 'flex', flexDirection: 'column', gap: 14 }}>
              <h2 style={{ margin: 0, fontSize: 24 }}>Lindungi data kelas anda di Google Drive</h2>
              <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8, fontSize: 15, color: 'var(--ink-2)' }}>
                {['Sandaran automatik bila komputer bersambung ke internet', 'Pulihkan semua data jika komputer rosak atau ditukar', 'OPR, laporan PBD dan kad tersusun dalam satu folder “MyKlas”', 'MyKlas hanya boleh mengakses folder yang dicipta olehnya sendiri'].map((t) => (
                  <li key={t} style={{ display: 'flex', gap: 10 }}><span aria-hidden="true" style={{ color: 'var(--gold-d)', fontWeight: 700 }}>✓</span>{t}</li>
                ))}
              </ul>
              {s.configured ? <>
                <button type="button" className="btn primary" onClick={() => setConsent(true)} disabled={!!busy} style={{ alignSelf: 'flex-start', minHeight: 52, padding: '0 24px', fontSize: 16 }}>{busy === 'c' ? 'Menunggu log masuk di pelayar…' : 'Sambung Akaun Google'}</button>
                <span style={{ fontSize: 12, color: 'var(--mut)' }}>Pelayar akan dibuka untuk log masuk ke akaun Google anda. Memerlukan internet.</span>
              </> : <div className="note warn">Sambungan Google Drive belum diaktifkan dalam versi MyKlas ini. Sandaran ke folder / USB di bawah tetap berfungsi.</div>}
            </div>
          </section>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
              <div style={{ background: '#141414', color: '#fff', borderRadius: 12, padding: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={{ ...KICK, color: '#C9A227' }}>STATUS</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 20, fontWeight: 700 }}><span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: '50%', background: dot }} />{statusTxt}</span>
                <span style={{ fontSize: 13, color: '#CFCFCF' }}>{s.lastSync ? `Sync terakhir: ${Date.now() - s.lastSync < 90000 ? 'baru sahaja' : tsLong(s.lastSync)}` : 'Belum pernah sync'}</span>
                {s.lastError && <span style={{ fontSize: 12, color: '#F3A58A' }}>{s.lastError}{s.pending ? ` · ${s.pending} fail menunggu` : ''}</span>}
              </div>
              <div style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, padding: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={KICK}>AKAUN</span>
                <span style={{ fontSize: 16, fontWeight: 700, wordBreak: 'break-all' }}>{s.email || 'Akaun Google'}</span>
                <span style={{ fontSize: 13, color: 'var(--mut)' }}>{s.connectedAt ? `Disambung ${dateLong(s.connectedAt)}` : 'Disambung'}</span>
              </div>
              <div style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, padding: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={KICK}>SAIZ DI DRIVE</span>
                <span className="mono" style={{ fontSize: 24, fontWeight: 600 }}>{ov ? mb(ov.total) : '—'}</span>
                <span style={{ fontSize: 13, color: 'var(--mut)' }}>Dalam folder MyKlas sahaja</span>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
              <section aria-label="Folder MyKlas" style={{ ...PANEL, flex: '1 1 420px', minWidth: 0 }}>
                <div style={{ ...PH, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <h2 style={H2}>Folder “MyKlas” di Google Drive</h2>
                  <a href="#" onClick={(e) => { e.preventDefault(); if (ov) sys('openExternal', { url: ov.link }).catch(() => {}); }} style={{ fontSize: 13, fontWeight: 600 }}>Buka di Drive</a>
                </div>
                <div style={{ padding: '12px 20px 18px', display: 'flex', flexDirection: 'column', fontSize: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', fontWeight: 700 }}><FolderIcon />MyKlas</div>
                  {(ov ? ov.folders : ['Sandaran', 'OPR', 'Laporan PBD', 'Peperiksaan', 'Kad & Slip', 'Surat Rasmi'].map((name) => ({ name }))).map((f) => {
                    const off = f.kind && cfg.content && cfg.content[f.kind] === false;
                    return (
                      <div key={f.name} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0 9px 28px', borderTop: '1px solid var(--line-3)', opacity: off ? 0.55 : 1 }}>
                        <FolderIcon />
                        <span style={{ flex: 1, fontWeight: 600 }}>{f.name}</span>
                        <span style={{ fontSize: 12, color: 'var(--mut)' }}>{f.count == null ? '…' : `${f.count} ${FOLDER_UNIT[f.name]}${f.name === 'Sandaran' && cfg.auto ? ' · harian' : ''}${off ? ' · tidak disegerak' : ''}`}</span>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section aria-label="Tetapan sync" style={{ ...PANEL, flex: '1 1 360px', minWidth: 0 }}>
                <div style={PH}><h2 style={H2}>Tetapan Sync</h2></div>
                <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14 }}>
                  <label className="check" style={{ minHeight: 36 }}><input type="checkbox" checked={!!cfg.auto} onChange={(e) => setCfg({ auto: e.target.checked })} />Sync automatik bila ada internet</label>
                  <label className="check" style={{ minHeight: 36 }}><input type="checkbox" checked={!!cfg.encrypt} onChange={(e) => { if (e.target.checked && !cfg.hasPassword) setPwForm(true); else setCfg({ encrypt: e.target.checked }); }} />Sulitkan sandaran dengan kata laluan</label>
                  {cfg.encrypt && <button type="button" className="linkbtn" onClick={() => setPwForm(true)} style={{ alignSelf: 'flex-start', marginLeft: 27, marginTop: -6, border: 0, background: 'transparent', padding: 0, color: 'var(--link)', fontSize: 12.5, textDecoration: 'underline', cursor: 'pointer' }}>Tukar kata laluan sandaran</button>}
                  <label className="check" style={{ minHeight: 36 }}><input type="checkbox" checked={!!cfg.wifiOnly} onChange={(e) => setCfg({ wifiOnly: e.target.checked })} />Sync melalui Wi-Fi sahaja (jimat data)</label>
                  <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, color: 'var(--mut)', paddingTop: 8 }}>Kandungan</span>
                  {[['db', 'Pangkalan data penuh (sandaran)'], ['opr', 'OPR (PDF)'], ['pbd', 'Laporan PBD & peperiksaan (Excel)'], ['kad', 'Kad bintang, kad matrik & slip (PDF)'], ['surat', 'Surat rasmi JPN / PPD — Tugas Saya (PDF)']].map(([k, l]) => (
                    <label key={k} className="check"><input type="checkbox" checked={!!cfg.content[k]} onChange={(e) => setCfg({ content: { [k]: e.target.checked } })} />{l}</label>
                  ))}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, paddingTop: 8 }}>
                    <button type="button" className="btn gold" disabled={!!busy || s.syncing} onClick={() => run('sync', async () => { await sys('drive.syncNow'); app.toast('Sync ke Google Drive selesai'); })} style={{ flex: '1 1 160px', minHeight: 48, fontSize: 14 }}>{busy === 'sync' || s.syncing ? 'Sedang sync…' : 'Sync Sekarang'}</button>
                    <button type="button" className="btn" disabled={!!busy} onClick={() => setRestore(true)} style={{ flex: '1 1 140px', minHeight: 48, fontSize: 14 }}>Pulihkan dari Drive</button>
                  </div>
                  <button type="button" onClick={() => { if (confirm('Putuskan sambungan Google Drive? Fail yang sudah ada dalam Drive anda tidak dipadam.')) run('d', () => sys('drive.disconnect')); }} style={{ alignSelf: 'flex-start', border: 0, background: 'transparent', font: 'inherit', fontSize: 13, color: 'var(--warn)', textDecoration: 'underline', cursor: 'pointer', minHeight: 36, padding: 0 }}>Putuskan sambungan Google Drive</button>
                </div>
              </section>
            </div>

            <section aria-label="Sejarah sync" style={PANEL}>
              <div style={PH}><h2 style={H2}>Sejarah Sync</h2></div>
              {(s.history || []).length ? s.history.slice(0, 15).map((l, i) => {
                const [t, bg, fg] = LOG[l.s] || LOG.ok;
                return (
                  <div key={i} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, padding: '12px 20px', borderBottom: '1px solid var(--line-3)', fontSize: 14 }}>
                    <span className="mono" style={{ fontSize: 13, color: 'var(--ink-2)', minWidth: 150 }}>{tsShort(l.t)}</span>
                    <span style={{ flex: 1, minWidth: 200 }}>{l.d}</span>
                    <span style={{ fontSize: 12, fontWeight: 700, padding: '3px 10px', borderRadius: 999, background: bg, color: fg }}>{t}</span>
                  </div>
                );
              }) : <div style={{ padding: '16px 20px', color: 'var(--mut)', fontSize: 14 }}>Belum ada aktiviti sync.</div>}
            </section>
          </div>
        )}

      {/* Sandaran tempatan — ciri sedia ada (tiada dalam mockup Drive) */}
      <div className="grid g2" style={{ alignItems: 'start', marginTop: 24 }}>
        <Card title="Sandaran ke folder / USB">
          <div className="col" style={{ gap: 10 }}>
            <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.6 }}>Fail sandaran <span className="mono">.mkb</span> mengandungi semua data MyKlas. Simpan salinan dalam pemacu USB secara berkala — berfungsi tanpa internet.</p>
            <div className="row">
              <Btn kind="primary" disabled={!!busy} onClick={() => run('b', async () => { const f = await sys('backupToFolder'); if (f) app.toast(`Sandaran disimpan: ${String(f).split(/[\\/]/).pop()}`); backups.reload(); })}>{busy === 'b' ? '…' : 'Sandar ke folder / USB'}</Btn>
              <Btn disabled={!!busy} onClick={() => run('r', async () => { if (!confirm('Pulihkan data daripada fail sandaran? Data semasa akan disandarkan dahulu, kemudian MyKlas dimulakan semula.')) return; await sys('restoreBackup'); })}>Pulihkan daripada fail</Btn>
            </div>
          </div>
        </Card>
        <Card title="Sandaran dalam komputer ini" pad={false}>
          {(backups.data || []).length ? <table className="t"><thead><tr><th>Fail</th><th>Tarikh</th><th>Saiz</th><th /></tr></thead>
            <tbody>{backups.data.slice(0, 8).map((b) => <tr key={b.file}><td className="mono" style={{ fontSize: 12 }}>{b.name}</td><td>{fmtDate(localDay(b.mtime))}</td><td className="mono">{(b.size / 1024).toFixed(0)} KB</td><td style={{ textAlign: 'right' }}><Btn size="sm" kind="ghost" onClick={() => sys('revealFile', { file: b.file })}>Tunjuk</Btn></td></tr>)}</tbody></table>
            : <Empty title="Belum ada sandaran" />}
        </Card>
      </div>

      {consent && (
        <Modal title="Benarkan MyKlas menggunakan Google Drive?" onClose={() => setConsent(false)}
          footer={<><Btn onClick={() => setConsent(false)}>Batal</Btn><Btn kind="primary" disabled={!!busy} onClick={() => { setConsent(false); run('c', async () => { await sys('drive.connect'); app.toast('Google Drive bersambung — sync pertama sedang berjalan'); }); }}>Teruskan ke Log Masuk Google</Btn></>}>
          <div className="col" style={{ gap: 12, fontSize: 14.5, lineHeight: 1.55 }}>
            <span>Selepas anda log masuk di pelayar, MyKlas akan:</span>
            <div style={{ display: 'flex', gap: 10 }}><b style={{ color: 'var(--ok)' }}>✓</b><span>Mencipta satu folder <b>“MyKlas”</b> dalam Drive anda</span></div>
            <div style={{ display: 'flex', gap: 10 }}><b style={{ color: 'var(--ok)' }}>✓</b><span>Menyimpan dan mengemas kini fail <b>dalam folder itu sahaja</b></span></div>
            <div style={{ display: 'flex', gap: 10 }}><b style={{ color: 'var(--warn)' }}>✕</b><span><b>Tidak</b> boleh membaca, mengubah atau memadam fail lain dalam Drive anda</span></div>
            <div className="note">Data disimpan dalam akaun Google anda sendiri. Pembangun MyKlas tidak boleh melihatnya.</div>
          </div>
        </Modal>
      )}
      {restore && <RestoreModal onClose={() => setRestore(false)} />}
      {pwForm && <PasswordModal change={cfg.hasPassword} onClose={() => setPwForm(false)} onSave={async (pw) => { await sys('drive.setCfg', { password: pw, encrypt: true }); st.reload(); app.toast('Sandaran ke Drive kini disulitkan'); }} />}
    </Page>
  );
}

/** Pulihkan dari Drive — pilih sandaran, masukkan kata laluan jika disulitkan. (Idea baharu: mockup hanya ada butang.) */
function RestoreModal({ onClose }) {
  const app = useApp();
  const list = useData(() => sys('drive.listBackups'), []);
  const [sel, setSel] = useState(null);
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { if (list.data && list.data[0] && !sel) setSel(list.data[0]); }, [list.data]); // eslint-disable-line
  const go = async () => {
    setErr(''); setBusy(true);
    try { await sys('drive.restore', { id: sel.id, password: pw || undefined }); app.toast('Data dipulihkan — MyKlas dimulakan semula…'); onClose(); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  };
  return (
    <Modal title="Pulihkan dari Drive" sub="Ganti data dalam komputer ini dengan sandaran daripada Google Drive" onClose={onClose}
      footer={<><Btn onClick={onClose}>Batal</Btn><Btn kind="primary" disabled={!sel || busy} onClick={go}>{busy ? 'Memuat turun…' : 'Pulihkan data ini'}</Btn></>}>
      <div className="col" style={{ gap: 12 }}>
        {list.error ? <div className="note warn">{String(list.error.message || list.error)}</div>
          : !list.data ? <span style={{ color: 'var(--mut)' }}>Mendapatkan senarai sandaran…</span>
            : !list.data.length ? <div className="note">Belum ada sandaran dalam Google Drive. Tekan <b>Sync Sekarang</b> dahulu.</div>
              : (
                <div role="radiogroup" aria-label="Pilih sandaran" style={{ display: 'flex', flexDirection: 'column', border: '1px solid var(--line)', borderRadius: 10, maxHeight: 260, overflow: 'auto' }}>
                  {list.data.map((b, i) => (
                    <label key={b.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderTop: i ? '1px solid var(--line-3)' : 0, cursor: 'pointer', background: sel && sel.id === b.id ? 'var(--gold-tt)' : 'transparent' }}>
                      <input type="radio" name="bk" checked={!!sel && sel.id === b.id} onChange={() => setSel(b)} />
                      <span style={{ flex: 1 }}><b>{b.createdTime ? tsLong(new Date(b.createdTime).getTime()) : b.name}</b>{i === 0 && <span className="badge ok" style={{ marginLeft: 8 }}>Terkini</span>}<br /><span className="mono" style={{ fontSize: 11.5, color: 'var(--mut)' }}>{b.name}</span></span>
                      <span className="mono" style={{ fontSize: 12, color: 'var(--mut)' }}>{mb(b.size)}{b.encrypted ? ' · 🔒' : ''}</span>
                    </label>
                  ))}
                </div>
              )}
        {sel && sel.encrypted && <label className="f"><span>Kata laluan sandaran</span><input className="inp" type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Kosongkan jika komputer ini menyimpan kata laluan" /></label>}
        {err && <div className="note warn" role="alert">{err}</div>}
        <div className="note warn">Data semasa dalam komputer ini akan <b>disandarkan dahulu</b>, kemudian diganti dengan sandaran yang dipilih. MyKlas akan dimulakan semula.</div>
      </div>
    </Modal>
  );
}

function PasswordModal({ change, onClose, onSave }) {
  const [a, setA] = useState(''); const [b, setB] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const save = async () => {
    if (a.length < 6) return setErr('Kata laluan sekurang-kurangnya 6 aksara');
    if (a !== b) return setErr('Kata laluan tidak sepadan');
    setBusy(true); try { await onSave(a); onClose(); } catch (e) { setErr(e.message); } setBusy(false);
  };
  return (
    <Modal title={change ? 'Tukar kata laluan sandaran' : 'Sulitkan sandaran dengan kata laluan'} onClose={onClose}
      footer={<><Btn onClick={onClose}>Batal</Btn><Btn kind="primary" disabled={busy} onClick={save}>Simpan</Btn></>}>
      <div className="col" style={{ gap: 12 }}>
        <label className="f"><span>Kata laluan baharu</span><input className="inp" type="password" autoFocus value={a} onChange={(e) => setA(e.target.value)} /></label>
        <label className="f"><span>Taip semula</span><input className="inp" type="password" value={b} onChange={(e) => setB(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} /></label>
        {err && <div className="note warn" role="alert">{err}</div>}
        <div className="note">Simpan kata laluan ini di tempat selamat. Ia <b>diperlukan untuk memulihkan data</b> di komputer baharu — tanpanya sandaran tidak boleh dibuka, termasuk oleh pembangun.{change ? ' Sandaran lama kekal dengan kata laluan lama.' : ''}</div>
      </div>
    </Modal>
  );
}
