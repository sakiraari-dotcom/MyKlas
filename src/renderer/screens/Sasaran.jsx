import React, { useEffect, useState } from 'react';
import { api, sys, Btn, Card, ClassPicker, Empty, Page, Seg, useApp, useData, Loading } from '../ui';

const ST = { Melepasi: ['ok', '#0B5D2E'], Capai: ['', '#7A6118'], Hampir: ['mute', '#4A463F'], 'Bawah sasaran': ['warn', '#9A3412'] };
const GR = ['A', 'B', 'C', 'D', 'E'];

export default function Sasaran() {
  const app = useApp();
  const classes = useData(() => api('classes.list'), []);
  const subjects = useData(() => api('subjects.list'), []);
  const [cid, setCid] = useState(null);
  const [sid, setSid] = useState(null);
  const [rise, setRise] = useState(10);
  const [filter, setFilter] = useState('Semua');
  useEffect(() => { if (!cid && classes.data && classes.data[0]) setCid(classes.data[0].id); }, [classes.data, cid]);
  useEffect(() => { if (!sid && subjects.data && subjects.data[0]) setSid(subjects.data[0].id); }, [subjects.data, sid]);
  const g = useData(() => (cid && sid ? api('targets.grid', { class_id: cid, subject_id: sid, rise }) : Promise.resolve(null)), [cid, sid, rise]);
  const exams = useData(() => (cid ? api('exams.list', { class_id: cid }) : Promise.resolve([])), [cid]);
  const setVal = async (student_id, k, v) => { try { await api('targets.set', { student_id, subject_id: sid, [k]: v === '' ? null : Number(v) }); g.reload(); } catch (e) { app.fail(e); } };
  const importTov = async (exam_id) => { const n = await api('targets.importTov', { class_id: cid, subject_id: sid, exam_id: Number(exam_id) }); app.toast(`TOV diisi untuk ${n} murid`); g.reload(); };
  const exp = async () => {
    const rows = g.data.rows.map((r) => ({ Bil: r.no, Nama: r.name, TOV: r.tov ?? '', OTR1: r.otr1 ?? '', OTR2: r.otr2 ?? '', ETR: r.etr ?? '', AR1: r.ar1 ?? '', AR2: r.ar2 ?? '', Beza: r.diff ?? '', Status: r.status || '' }));
    await sys('exportXlsx', { sheets: [{ name: 'Headcount', rows }], defaultPath: 'Analisis Sasaran.xlsx' });
  };
  if (!g.data) return <Page title="Analisis Sasaran"><Loading /></Page>;
  const d = g.data;
  const rows = d.rows.filter((r) => filter === 'Semua' || r.status === filter);
  const HC = ({ t, h, pass }) => <div className="card stat"><span className="k">{t}</span><div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>{GR.map((x) => <span key={x} className="col" style={{ alignItems: 'center', gap: 0, flex: 1 }}><b className="mono" style={{ fontSize: 18 }}>{h[x]}</b><span style={{ fontSize: 11, color: 'var(--mut)' }}>{x}</span></span>)}</div><span className="n">Lulus {pass ?? '—'}%</span></div>;
  return (
    <Page title="Analisis Sasaran TOV · OTR · ETR" crumb="TOV daripada UASA tahun lepas · AR1 = PPT, AR2 = UASA (diisi automatik daripada peperiksaan)"
      actions={<><ClassPicker classes={classes.data} value={cid} onChange={setCid} /><select className="inp" style={{ width: 'auto' }} value={sid || ''} onChange={(e) => setSid(Number(e.target.value))} aria-label="Subjek">{(subjects.data || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select><Btn icon="down" onClick={exp}>Eksport</Btn><Btn icon="print" onClick={() => sys('print')}>Cetak headcount</Btn></>}>
      <Card><div className="row between">
        <div className="row"><span className="lbl">Sasaran kenaikan (ETR = TOV + )</span>{[5, 10, 15, 20, 25].map((n) => <button key={n} className={`chip ${rise === n ? 'on' : ''}`} onClick={() => setRise(n)}>+{n}</button>)}</div>
        <div className="row"><span className="lbl">Isi TOV daripada</span><select className="inp" style={{ width: 'auto' }} defaultValue="" onChange={(e) => e.target.value && importTov(e.target.value)}><option value="">Pilih peperiksaan…</option>{(exams.data || []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
      </div></Card>
      <div className="grid g4 print-area">
        <div className="card stat dark"><span className="k">Purata</span><span className="mono" style={{ fontSize: 13, lineHeight: 1.8 }}>TOV {d.avg.tov ?? '—'} → OTR1 {d.avg.otr1 ?? '—'} → OTR2 {d.avg.otr2 ?? '—'} → ETR {d.avg.etr ?? '—'}</span><span className="n">AR1 {d.avg.ar1 ?? '—'} · AR2 {d.avg.ar2 ?? '—'}</span></div>
        <HC t="Headcount TOV" h={d.headcount.tov} pass={d.pass.tov} />
        <HC t="Headcount terkini (AR)" h={d.headcount.latest} pass={d.pass.latest} />
        <HC t="Headcount sasaran (ETR)" h={d.headcount.etr} pass={d.pass.etr} />
      </div>
      {d.intervention.length > 0 && <Card title={`Murid perlu intervensi · ${d.intervention.length}`}><div className="row" style={{ gap: 6 }}>{d.intervention.map((r) => <span key={r.id} className="badge warn">{String(r.no).padStart(2, '0')} {r.short} ({r.diff > 0 ? '+' : ''}{r.diff})</span>)}</div></Card>}
      <Card title="Jadual headcount murid" pad={false} actions={<Seg value={filter} onChange={setFilter} options={['Semua', 'Melepasi', 'Capai', 'Hampir', 'Bawah sasaran']} />}>
        {!d.rows.length ? <Empty title="Tiada murid" /> : <div className="tw"><table className="t">
          <thead><tr><th>No.</th><th>Nama</th><th>TOV</th><th>OTR1</th><th>OTR2</th><th>ETR</th><th>AR1</th><th>AR2</th><th>Beza</th><th>Status</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}>
              <td className="mono">{String(r.no).padStart(2, '0')}</td><td><b style={{ fontWeight: 600 }}>{r.name}</b>{r.remedial && <span className="badge dark" style={{ marginLeft: 6 }}>PEMULIHAN</span>}</td>
              <td><Num v={r.tov} onSave={(v) => setVal(r.id, 'tov', v)} /></td>
              <td><Num v={r.otr1} onSave={(v) => setVal(r.id, 'otr1', v)} /></td>
              <td><Num v={r.otr2} onSave={(v) => setVal(r.id, 'otr2', v)} /></td>
              <td><Num v={r.etr} onSave={(v) => setVal(r.id, 'etr', v)} bold /></td>
              <td className="mono">{r.ar1 ?? '—'}</td><td className="mono">{r.ar2 ?? '—'}</td>
              <td className="mono" style={{ color: r.diff == null ? undefined : r.diff >= 0 ? 'var(--ok)' : 'var(--warn)', fontWeight: 700 }}>{r.diff == null ? '—' : `${r.diff > 0 ? '+' : ''}${r.diff}`}</td>
              <td>{r.status ? <span className={`badge ${ST[r.status][0]}`}>{r.status}</span> : '—'}</td>
            </tr>))}</tbody></table></div>}
      </Card>
      <div className="note">Status: <b>Melepasi</b> (≥ +5) · <b>Capai</b> (0 hingga +4) · <b>Hampir</b> (−1 hingga −5) · <b>Bawah sasaran</b> (&lt; −5). Gred: A ≥80 · B ≥65 · C ≥50 · D ≥40 · E &lt;40. OTR1/OTR2 dibahagi sama rata antara TOV dan ETR; boleh diubah manual.</div>
    </Page>
  );
}

function Num({ v, onSave, bold }) {
  const [x, setX] = useState(v ?? '');
  useEffect(() => setX(v ?? ''), [v]);
  return <input className="inp mono" style={{ width: 62, minHeight: 32, padding: '0 6px', fontWeight: bold ? 700 : 500 }} value={x} inputMode="numeric" onChange={(e) => setX(e.target.value.replace(/[^\d.]/g, ''))} onBlur={() => String(x) !== String(v ?? '') && onSave(x)} onKeyDown={(e) => e.key === 'Enter' && e.target.blur()} />;
}
