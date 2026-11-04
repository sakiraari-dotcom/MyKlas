import React, { useEffect, useState } from 'react';
import { api, sys, Btn, Card, ClassPicker, Empty, Page, Seg, useApp, useData, Loading } from '../ui';

const TERMS = ['Semasa', 'Pertengahan Tahun', 'Akhir Tahun'];
const TPDESC = { 1: 'Tahu', 2: 'Tahu dan faham', 3: 'Tahu, faham dan boleh buat', 4: 'Boleh buat dengan beradab', 5: 'Boleh buat dengan beradab terpuji', 6: 'Boleh buat dengan beradab mithali' };

export default function PBD() {
  const app = useApp();
  const classes = useData(() => api('classes.list'), []);
  const subjects = useData(() => api('subjects.list'), []);
  const [cid, setCid] = useState(null);
  const [sid, setSid] = useState(null);
  const [term, setTerm] = useState('Semasa');
  useEffect(() => { if (!cid && classes.data && classes.data[0]) setCid(classes.data[0].id); }, [classes.data, cid]);
  useEffect(() => { if (!sid && subjects.data && subjects.data[0]) setSid(subjects.data[0].id); }, [subjects.data, sid]);
  const grid = useData(() => (cid && sid ? api('pbd.grid', { class_id: cid, subject_id: sid, term }) : Promise.resolve(null)), [cid, sid, term]);
  const set = async (student_id, tp) => { try { await api('pbd.set', { student_id, subject_id: sid, tp, term }); grid.reload(); } catch (e) { app.fail(e); } };
  const setAll = async (tp) => { if (!confirm(`Tetapkan TP ${tp} untuk semua murid yang belum diisi?`)) return; await api('pbd.setMany', { items: grid.data.rows.filter((r) => !r.tp).map((r) => ({ student_id: r.id, subject_id: sid, tp, term })) }); grid.reload(); };
  const exp = async () => {
    const cls = classes.data.find((c) => c.id === cid), sb = subjects.data.find((s) => s.id === sid);
    const rows = await api('pbd.exportRows', { class_id: cid, subject_id: sid, term });
    await sys('exportXlsx', { sheets: [{ name: `PBD ${sb.name}`, rows }], defaultPath: `PBD ${cls.name} ${sb.name} ${term}.xlsx`, drive: 'Laporan PBD' });
  };
  if (subjects.data && !subjects.data.length) return <Page title="PBD"><Card><Empty title="Tambah subjek dahulu" action={<a className="btn primary" href="#/jadual">Ke Jadual & Subjek</a>}>PBD direkod mengikut subjek yang anda ajar.</Empty></Card></Page>;
  const g = grid.data;
  return (
    <Page title="Pentaksiran Bilik Darjah (PBD)" crumb="Alat bantu rekod TP · eksport mesra sistem KPM (bukan sistem pelaporan kedua)"
      actions={<><ClassPicker classes={classes.data} value={cid} onChange={setCid} />
        <select className="inp" style={{ width: 'auto' }} value={sid || ''} onChange={(e) => setSid(Number(e.target.value))} aria-label="Subjek">{(subjects.data || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <Btn icon="down" onClick={exp} disabled={!g}>Eksport untuk sistem KPM</Btn></>}>
      <Seg value={term} onChange={setTerm} options={TERMS} label="Penggal" />
      {!g ? <Loading /> : <>
        <div className="grid g4">
          <div className="card stat"><span className="k">Diisi</span><span className="v">{g.filled} / {g.rows.length}</span><div className="bar"><i style={{ width: `${g.rows.length ? (g.filled / g.rows.length) * 100 : 0}%` }} /></div></div>
          <div className="card stat"><span className="k">Purata TP</span><span className="v">{g.avg ?? '—'}</span></div>
          <div className="card stat" style={{ gridColumn: 'span 2' }}><span className="k">Taburan TP</span>
            <div className="row" style={{ alignItems: 'flex-end', height: 60, gap: 8, flexWrap: 'nowrap' }}>{g.dist.map((n, i) => { const max = Math.max(1, ...g.dist); return <div key={i} className="col" style={{ flex: 1, alignItems: 'center', gap: 3 }}><span className="mono" style={{ fontSize: 11 }}>{n}</span><div style={{ width: '100%', height: `${(n / max) * 36 + 2}px`, background: i >= 3 ? 'var(--gold)' : 'var(--ink)', borderRadius: 3 }} /><span style={{ fontSize: 11, color: 'var(--mut)' }}>TP{i + 1}</span></div>; })}</div>
          </div>
        </div>
        <Card title="Rekod TP murid" pad={false} actions={<><span style={{ fontSize: 12, color: 'var(--mut)' }}>Isi baki:</span>{[1, 2, 3, 4, 5, 6].map((t) => <Btn key={t} size="sm" onClick={() => setAll(t)}>TP{t}</Btn>)}</>}>
          <div className="tw"><table className="t">
            <thead><tr><th>No.</th><th>Nama</th><th>Tahap Penguasaan (klik)</th><th>Huraian</th></tr></thead>
            <tbody>{g.rows.map((r) => (
              <tr key={r.id}>
                <td className="mono">{String(r.no).padStart(2, '0')}</td>
                <td><b style={{ fontWeight: 600 }}>{r.name}</b>{r.remedial && <span className="badge dark" style={{ marginLeft: 6 }}>PEMULIHAN</span>}</td>
                <td><div className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>{[1, 2, 3, 4, 5, 6].map((t) => <button key={t} onClick={() => set(r.id, r.tp === t ? null : t)} aria-pressed={r.tp === t} aria-label={`TP ${t} untuk ${r.name}`}
                  style={{ width: 34, height: 32, borderRadius: 7, border: r.tp === t ? 0 : '1px solid var(--input)', background: r.tp === t ? (t >= 4 ? 'var(--gold)' : 'var(--ink)') : 'var(--surface)', color: r.tp === t ? (t >= 4 ? '#141414' : '#fff') : 'var(--ink)', fontWeight: 700, cursor: 'pointer' }}>{t}</button>)}</div></td>
                <td style={{ fontSize: 12.5, color: 'var(--mut)' }}>{r.tp ? TPDESC[r.tp] : '—'}</td>
              </tr>))}
            </tbody></table></div>
        </Card>
      </>}
    </Page>
  );
}
