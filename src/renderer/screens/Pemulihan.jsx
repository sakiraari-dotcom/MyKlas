// Menu PEMULIHAN (mockup 2c) — untuk guru yang memilih tugas "Guru Pemulihan" dalam Profil & Tugasan.
// Senarai murid pemulihan bagi kelas yang dijaga, dengan TP BM / Matematik terkini daripada PBD.
import React, { useState } from 'react';
import { api, sys, Btn, Card, Empty, Page, useData, Loading } from '../ui';

const tpCell = (v) => (v == null ? <span style={{ color: 'var(--mut-2)' }}>—</span> : <b className="mono" style={{ color: v <= 1 ? '#A3261B' : v <= 2 ? '#8A4A0C' : 'var(--ok)' }}>TP{v}</b>);

export default function Pemulihan() {
  const [cid, setCid] = useState(null);
  const d = useData(() => api('remedial.list', { class_id: cid || undefined }), [cid]);
  const all = useData(() => api('remedial.list', {}), []);
  if (!d.data || !all.data) return <Page title="Murid Pemulihan"><Loading /></Page>;
  const { role, classes, rows, count } = d.data;
  const bidang = role ? role.post || 'Kedua-dua' : 'Kedua-dua';
  const showBM = bidang !== 'Matematik', showMT = bidang !== 'BM';
  const scope = classes.length ? classes.map((c) => c.name).join(', ') : 'Tiada kelas';
  const exp = async () => {
    const out = rows.map((r) => ({ Kelas: r.class_name, Bil: r.no, Nama: r.name, Bidang: r.remedial, Catatan: r.remedial_note || '', ...(showBM ? { 'TP BM terkini': r.tpBM ?? '' } : {}), ...(showMT ? { 'TP Matematik terkini': r.tpMT ?? '' } : {}) }));
    await sys('exportXlsx', { sheets: [{ name: 'Murid Pemulihan', rows: out }], defaultPath: `Murid Pemulihan ${new Date().getFullYear()}.xlsx` });
  };
  const stat = (k, v, n, kind) => (
    <div className={`card stat${kind === 'dark' ? ' dark' : ''}`} style={kind === 'warn' ? { background: '#FFF1EB', borderColor: '#F3C9B5' } : undefined}>
      <span className="k" style={kind === 'warn' ? { color: '#7A2A0C' } : undefined}>{k}</span>
      <b className="mono" style={{ fontSize: 26, color: kind === 'warn' ? '#A3261B' : undefined }}>{v}</b>
      <span className="n" style={kind === 'warn' ? { color: '#7A2A0C' } : undefined}>{n}</span>
    </div>
  );
  return (
    <Page title="Murid Pemulihan" crumb={`${role ? `Guru Pemulihan · ${bidang}` : 'Semua kelas'} · ${scope}`}
      actions={<><Btn icon="down" onClick={exp} disabled={!rows.length}>Eksport Excel</Btn><Btn kind="primary" icon="print" onClick={() => sys('print')} disabled={!rows.length}>Cetak senarai</Btn><a className="btn" href="#/profil">Tukar kelas dijaga</a></>}>
      <div className="grid g4">
        {stat('Murid pemulihan', all.data.count.all, `${classes.length} kelas dijaga`, 'dark')}
        {showBM && stat('BM', all.data.count.bm, 'termasuk kedua-dua')}
        {showMT && stat('Matematik', all.data.count.mt, 'termasuk kedua-dua')}
        {stat('Masih TP1', all.data.count.tp1, 'perlu perhatian', 'warn')}
      </div>
      <div className="row no-print" role="group" aria-label="Tapis kelas" style={{ gap: 6 }}>
        <button type="button" className={`chip ${!cid ? 'on' : ''}`} aria-pressed={!cid} onClick={() => setCid(null)}>Semua kelas</button>
        {classes.map((c) => <button key={c.id} type="button" className={`chip ${cid === c.id ? 'on' : ''}`} aria-pressed={cid === c.id} onClick={() => setCid(c.id)}>{c.name}</button>)}
      </div>
      <Card title={`Senarai murid pemulihan${cid ? ` · ${classes.find((c) => c.id === cid)?.name || ''}` : ''}`} pad={false}>
        {!rows.length ? <Empty title="Belum ada murid pemulihan">Tanda murid pemulihan di <a href="#/murid">Murid &amp; Kelas</a> — klik nama murid atau tanda beberapa murid sekali gus.</Empty> : (
          <div className="tw print-area"><table className="t">
            <thead><tr><th>Kelas</th><th>No.</th><th>Nama</th><th>Bidang</th><th>Catatan</th>{showBM && <th style={{ textAlign: 'center' }}>TP BM</th>}{showMT && <th style={{ textAlign: 'center' }}>TP Matematik</th>}</tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id} onClick={() => { window.location.hash = `/murid?class=${r.class_id}&student=${r.id}`; }} style={{ cursor: 'pointer' }}>
                <td style={{ fontWeight: 600 }}>{r.class_name}</td>
                <td className="mono">{String(r.no).padStart(2, '0')}</td>
                <td><b style={{ fontWeight: 600 }}>{r.name}</b></td>
                <td><span className="badge dark">{r.remedial}</span></td>
                <td style={{ fontSize: 13, color: 'var(--ink-2)' }}>{r.remedial_note || '—'}</td>
                {showBM && <td style={{ textAlign: 'center' }}>{r.remedial !== 'Matematik' ? tpCell(r.tpBM) : ''}</td>}
                {showMT && <td style={{ textAlign: 'center' }}>{r.remedial !== 'BM' ? tpCell(r.tpMT) : ''}</td>}
              </tr>))}</tbody></table></div>
        )}
      </Card>
      <div className="note">TP terkini diambil daripada PBD (Akhir Tahun → Pertengahan Tahun → Semasa). Tanda pemulihan yang dibuat oleh mana-mana guru — di Murid &amp; Kelas, Kelas Saya atau di sini — adalah satu rekod yang sama bagi setiap murid. Klik nama murid untuk membuka profilnya.</div>
    </Page>
  );
}
