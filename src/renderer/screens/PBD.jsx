import React, { useEffect, useState } from 'react';
import { api, sys, Btn, Card, ClassPicker, Empty, Modal, Page, Seg, useApp, useData, Loading, fmtDate, localDay, todayIso } from '../ui';

const TERMS = ['Semasa', 'Pertengahan Tahun', 'Akhir Tahun'];
/** Ikut mockup 5d: label tarikh TP diberi (hijau jika hari ini). */
export const givenLabel = (at) => { const d = localDay(at); return { text: d ? `Diberi ${fmtDate(d)}` : 'Belum diberi', today: d === todayIso() }; };

/** Sejarah TP seorang murid — garis masa, terkini dahulu (mockup 5d). */
export function TPHistory({ student, subject, term, onClose }) {
  const h = useData(() => api('pbd.history', { student_id: student.id, subject_id: subject.id, term }), []);
  const list = h.data || [];
  const tag = (e, i) => {
    const prev = list[i + 1];
    if (e.tp == null) return ['DIKOSONGKAN', 'var(--line-3)', 'var(--mut)'];
    if (i === 0) return ['TERKINI', 'var(--ink)', 'var(--gold)'];
    if (!prev || prev.tp == null) return ['AWAL', 'var(--line-3)', 'var(--ink-2)'];
    return e.tp > prev.tp ? ['NAIK', 'var(--ok-bg)', 'var(--ok)'] : e.tp < prev.tp ? ['TURUN', 'var(--warn-bg)', 'var(--warn)'] : ['DISAHKAN', 'var(--line-3)', 'var(--ink-2)'];
  };
  return (
    <Modal title={`Sejarah TP ${term}`} sub={`${student.name} · ${subject.name}`} onClose={onClose} footer={<Btn onClick={onClose}>Tutup</Btn>}>
      {!h.data ? <Loading /> : !list.length ? <Empty title="Belum ada sejarah" /> : (
        <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {list.map((e, i) => {
            const prev = list[i + 1]; const [t, bg, fg] = tag(e, i);
            const change = e.tp == null ? 'TP dikosongkan' : prev && prev.tp != null ? `TP ${prev.tp} → TP ${e.tp}` : `TP ${e.tp} diberi`;
            return (
              <li key={i} style={{ display: 'flex', gap: 14 }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 14 }}>
                  <span aria-hidden="true" style={{ width: 12, height: 12, borderRadius: '50%', background: i === 0 ? 'var(--gold)' : 'var(--line)', marginTop: 4 }} />
                  {i < list.length - 1 && <span aria-hidden="true" style={{ flex: 1, width: 2, background: 'var(--line)' }} />}
                </div>
                <div style={{ flex: 1, paddingBottom: 16, display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <div className="col" style={{ gap: 2 }}><b style={{ fontSize: 14 }}>{change}</b><span style={{ fontSize: 12.5, color: 'var(--mut)' }}>{fmtDate(localDay(e.at))}</span></div>
                  <span style={{ alignSelf: 'flex-start', fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: bg, color: fg }}>{t}</span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <span style={{ fontSize: 12.5, color: 'var(--mut)' }}>Tarikh direkod secara automatik semasa TP diberi dan tidak boleh diubah.</span>
    </Modal>
  );
}

const TPDESC = { 1: 'Tahu', 2: 'Tahu dan faham', 3: 'Tahu, faham dan boleh buat', 4: 'Boleh buat dengan beradab', 5: 'Boleh buat dengan beradab terpuji', 6: 'Boleh buat dengan beradab mithali' };

export default function PBD() {
  const app = useApp();
  const classes = useData(() => api('classes.list'), []);
  const subjects = useData(() => api('subjects.list'), []);
  const [cid, setCid] = useState(null);
  const [sid, setSid] = useState(null);
  const [term, setTerm] = useState('Semasa');
  const [histOf, setHistOf] = useState(null);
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
            <thead><tr><th>No.</th><th>Nama</th><th>Tahap Penguasaan (klik)</th><th>Tarikh diberi</th><th>Huraian</th></tr></thead>
            <tbody>{g.rows.map((r) => (
              <tr key={r.id}>
                <td className="mono">{String(r.no).padStart(2, '0')}</td>
                <td><b style={{ fontWeight: 600 }}>{r.name}</b>{r.remedial && <span className="badge dark" style={{ marginLeft: 6 }}>PEMULIHAN</span>}</td>
                <td><div className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>{[1, 2, 3, 4, 5, 6].map((t) => <button key={t} onClick={() => set(r.id, r.tp === t ? null : t)} aria-pressed={r.tp === t} aria-label={`TP ${t} untuk ${r.name}`}
                  style={{ width: 34, height: 32, borderRadius: 7, border: r.tp === t ? 0 : '1px solid var(--input)', background: r.tp === t ? (t >= 4 ? 'var(--gold)' : 'var(--ink)') : 'var(--surface)', color: r.tp === t ? (t >= 4 ? '#141414' : '#fff') : 'var(--ink)', fontWeight: 700, cursor: 'pointer' }}>{t}</button>)}</div></td>
                <td>{(() => { const gl = givenLabel(r.tp ? r.given_at : null); return (
                  <div className="col" style={{ gap: 1 }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: !r.tp ? 'var(--mut-2)' : gl.today ? 'var(--ok)' : 'var(--ink-2)', whiteSpace: 'nowrap' }}>{gl.text}</span>
                    {r.hist > 0 && <button type="button" onClick={() => setHistOf(r)} style={{ alignSelf: 'flex-start', border: 0, background: 'transparent', padding: 0, font: 'inherit', fontSize: 12, color: 'var(--link)', textDecoration: 'underline', cursor: 'pointer' }}>Lihat sejarah{r.hist > 1 ? ` (${r.hist})` : ''}</button>}
                  </div>); })()}</td>
                <td style={{ fontSize: 12.5, color: 'var(--mut)' }}>{r.tp ? TPDESC[r.tp] : '—'}</td>
              </tr>))}
            </tbody></table></div>
        </Card>
        <div className="note">Setiap kali TP diberi atau ditukar, MyKlas merekod <b>tarikh secara automatik</b> dan menyimpan sejarahnya. TP lama tidak hilang — klik <b>Lihat sejarah</b> untuk melihat perkembangan murid.</div>
      </>}
      {histOf && <TPHistory student={histOf} subject={(subjects.data || []).find((s) => s.id === sid)} term={term} onClose={() => setHistOf(null)} />}
    </Page>
  );
}
