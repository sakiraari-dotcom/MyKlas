import React, { useEffect, useState } from 'react';
import { api, Btn, Card, Empty, Modal, Page, useApp, useData, Loading } from '../ui';

export default function NaikKelas() {
  const app = useApp();
  const prev = useData(() => api('promote.preview'), []);
  const arch = useData(() => api('archive.sessions'), []);
  const [map, setMap] = useState({});
  const [confirm, setConfirm] = useState(false);
  const [done, setDone] = useState(null);
  const [busy, setBusy] = useState(false);
  const en = app.lang === 'en';
  useEffect(() => { if (prev.data) setMap(Object.fromEntries(prev.data.map((c) => [c.id, c.suggestion]))); }, [prev.data]);
  const run = async () => {
    setBusy(true);
    try { const r = await api('promote.run', { mapping: prev.data.map((c) => ({ from: c.id, to: map[c.id] })), newYear: app.sessionYear + 1 }); setDone(r); setConfirm(false); await app.refresh(); prev.reload(); arch.reload(); }
    catch (e) { app.fail(e); }
    setBusy(false);
  };
  if (!prev.data) return <Loading />;
  const total = prev.data.reduce((a, c) => a + c.n, 0);
  return (
    <Page title={en ? 'Class Promotion & Archive' : 'Naik Kelas & Arkib Sesi'} crumb={en ? `Session ${app.sessionYear} → ${app.sessionYear + 1}` : `Sesi ${app.sessionYear} → ${app.sessionYear + 1}`}
      actions={<Btn kind="primary" disabled={!prev.data.length} onClick={() => setConfirm(true)}>{en ? 'Promote all classes' : 'Naik kelas semua'}</Btn>}>
      {done && <div className="note ok">✓ {done.students} {en ? 'pupils promoted into' : 'murid dinaikkan ke'} {done.classes} {en ? 'new classes' : 'kelas baharu'}. {done.graduated ? `${done.graduated} ${en ? 'graduated' : 'tamat sekolah'}. ` : ''}{en ? 'Backup saved' : 'Sandaran disimpan'}: <span className="mono">{done.backup.split(/[\\/]/).pop()}</span></div>}
      <div className="grid g2">
        <Card title={en ? 'Class mapping' : 'Pemetaan kelas'} pad={false}>
          {!prev.data.length ? <Empty title={en ? 'No classes in this session' : 'Tiada kelas dalam sesi ini'} /> : <table className="t"><thead><tr><th>{en ? 'Now' : 'Sekarang'} ({app.sessionYear})</th><th>{en ? 'Pupils' : 'Murid'}</th><th>{en ? 'Next year' : 'Tahun depan'} ({app.sessionYear + 1})</th></tr></thead>
            <tbody>{prev.data.map((c) => <tr key={c.id}><td><b>{c.name}</b></td><td className="mono">{c.n}</td><td><input className="inp" list="tamat" value={map[c.id] || ''} onChange={(e) => setMap({ ...map, [c.id]: e.target.value })} style={{ minHeight: 34 }} /></td></tr>)}</tbody></table>}
          <datalist id="tamat"><option value="(Tamat sekolah)" /></datalist>
        </Card>
        <div className="col" style={{ gap: 16 }}>
          <Card title={en ? 'What happens' : 'Apa yang berlaku'}>
            <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.8, fontSize: 13.5 }}>
              <li>{en ? 'Automatic backup is created first.' : 'Sandaran automatik dibuat dahulu.'}</li>
              <li>{en ? 'Class numbers are regenerated alphabetically in the new class.' : 'Nombor kelas dijana semula ikut abjad dalam kelas baharu.'}</li>
              <li>{en ? 'Personal data (guardian, phone, photo, notes) is kept.' : 'Data peribadi (penjaga, telefon, gambar, catatan) dikekalkan.'}</li>
              <li>{en ? 'Old classes, PBD, exams & stars are archived (read-only).' : 'Kelas lama, PBD, peperiksaan & bintang diarkib (baca sahaja).'}</li>
              <li>{en ? 'Your duties (class teacher etc.) start fresh for the new session.' : 'Tugasan anda (guru kelas dsb.) bermula semula untuk sesi baharu.'}</li>
            </ul>
          </Card>
          <Card title={en ? 'Archive' : 'Arkib sesi'} pad={false}>{(arch.data || []).map((a) => <div key={a.year} className="row between" style={{ padding: '9px 18px', borderTop: '1px solid var(--line-3)' }}><b>{en ? 'Session' : 'Sesi'} {a.year}</b><span style={{ color: 'var(--mut)' }}>{a.classes} {en ? 'classes' : 'kelas'} · {a.students} {en ? 'pupils' : 'murid'}</span></div>)}{arch.data && !arch.data.length && <Empty title={en ? 'No archived sessions yet' : 'Belum ada sesi diarkib'} />}</Card>
        </div>
      </div>
      {confirm && <Modal title={en ? 'Confirm promotion' : 'Sahkan naik kelas'} onClose={() => setConfirm(false)} footer={<><Btn onClick={() => setConfirm(false)}>{en ? 'Cancel' : 'Batal'}</Btn><Btn kind="primary" disabled={busy} onClick={run}>{busy ? '…' : en ? `Promote ${total} pupils` : `Naik kelas ${total} murid`}</Btn></>}>
        <p style={{ margin: 0, lineHeight: 1.6 }}>{en ? `Session ${app.sessionYear} will be archived and session ${app.sessionYear + 1} begins. This cannot be undone except by restoring the backup.` : `Sesi ${app.sessionYear} akan diarkib dan sesi ${app.sessionYear + 1} bermula. Tindakan ini tidak boleh dibatalkan kecuali dengan memulihkan sandaran.`}</p>
      </Modal>}
    </Page>
  );
}
