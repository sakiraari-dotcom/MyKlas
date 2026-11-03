import React, { useState } from 'react';
import { api, Btn, Card, Empty, Page, useApp, useData, Loading, fmtDate } from '../ui';

export default function Minit() {
  const app = useApp();
  const roles = useData(() => api('roles.list'), []);
  const [rid, setRid] = useState('');
  const list = useData(() => api('minutes.list', { role_id: rid ? Number(rid) : null }), [rid]);
  const del = async (m) => { if (!confirm(`Padam minit "${m.title}" Bil. ${m.bil}?`)) return; try { await api('minutes.remove', { id: m.id }); list.reload(); } catch (e) { app.fail(e); } };
  return (
    <Page title="Jana Minit Mesyuarat" crumb="TUGAS SAYA · Templat format sekolah, tindakan bertarikh masuk Peringatan"
      actions={<><select className="inp" style={{ width: 'auto' }} value={rid} onChange={(e) => setRid(e.target.value)} aria-label="Tapis tugasan"><option value="">Semua tugasan</option>{(roles.data || []).map((r) => <option key={r.id} value={r.id}>{r.name}{r.class_name ? ` · ${r.class_name}` : ''}</option>)}</select>
        <a className="btn primary" href={`#/minit/baru${rid ? `?role=${rid}` : ''}`}>Minit baharu</a></>}>
      <Card pad={false}>
        {!list.data ? <Loading /> : !list.data.length ? <Empty title="Belum ada minit mesyuarat" action={<a className="btn primary" href="#/minit/baru">Mulakan minit pertama</a>}>Kehadiran ahli diisi automatik daripada senarai guru dalam tugasan, dan perkara berbangkit dibawa dari minit lepas.</Empty> : (
          <table className="t"><thead><tr><th>Bil.</th><th>Mesyuarat</th><th>Tugasan</th><th>Tarikh</th><th>Status</th><th /></tr></thead>
            <tbody>{list.data.map((m) => <tr key={m.id}>
              <td className="mono">{m.bil}</td><td><a href={`#/minit/${m.id}`} style={{ fontWeight: 600, color: 'inherit' }}>{m.title}</a></td><td>{m.role_name || '—'}</td><td>{fmtDate(m.date)}</td>
              <td><span className={`badge ${m.status === 'Muktamad' ? 'ok' : ''}`}>{m.status}</span></td>
              <td style={{ textAlign: 'right' }}><a className="btn sm" href={`#/minit/${m.id}`}>Buka</a> <Btn size="sm" kind="ghost" onClick={() => del(m)} aria-label="Padam">×</Btn></td>
            </tr>)}</tbody></table>)}
      </Card>
    </Page>
  );
}
