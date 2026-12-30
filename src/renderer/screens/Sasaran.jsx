import React, { useEffect, useState } from 'react';
import { api, sys, Btn, Card, ClassPicker, Empty, Page, Seg, useApp, useData, Loading } from '../ui';

const ST = { Melepasi: ['ok', '#0B5D2E'], Capai: ['', '#7A6118'], Hampir: ['mute', '#4A463F'], 'Bawah sasaran': ['warn', '#9A3412'] };
const GR = ['A', 'B', 'C', 'D', 'E'];

export default function Sasaran() {
  const classes = useData(() => api('classes.list'), []);
  const subjects = useData(() => api('subjects.list'), []);
  const [cid, setCid] = useState(null);
  const [sid, setSid] = useState(null);
  useEffect(() => { if (!cid && classes.data && classes.data[0]) setCid(classes.data[0].id); }, [classes.data, cid]);
  useEffect(() => { if (!sid && subjects.data && subjects.data[0]) setSid(subjects.data[0].id); }, [subjects.data, sid]);
  const st = useData(() => (cid && sid ? api('targets.settings', { class_id: cid, subject_id: sid }) : Promise.resolve(null)), [cid, sid]);
  if (!st.data) return <Page title="Analisis Sasaran"><Loading /></Page>;
  const pickers = <><ClassPicker classes={classes.data} value={cid} onChange={setCid} /><select className="inp" style={{ width: 'auto' }} value={sid || ''} onChange={(e) => setSid(Number(e.target.value))} aria-label="Subjek">{(subjects.data || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></>;
  const cname = (classes.data || []).find((c) => c.id === cid)?.name || '';
  const sname = (subjects.data || []).find((x) => x.id === sid)?.name || '';
  const props = { cid, sid, cname, sname, pickers, settings: st.data, onSettings: st.reload };
  return st.data.mode === 'tp' ? <TpView key={`${cid}-${sid}`} {...props} /> : <PctView key={`${cid}-${sid}`} {...props} />;
}

/** Pilih ukuran sasaran: TP 1–6 (Tahap 1) atau peratus (Tahap 2); lalai ikut tahun kelas. */
function ModeCard({ cid, sid, cname, settings, onSettings }) {
  const app = useApp();
  const set = async (mode) => { try { await api('targets.setSettings', { class_id: cid, subject_id: sid, mode }); onSettings(); } catch (e) { app.fail(e); } };
  const t1 = settings.auto === 'tp';
  return (
    <Card><div className="row between" style={{ alignItems: 'center', gap: 16 }}>
      <div className="col" style={{ gap: 2 }}>
        <span className="lbl">Ukuran sasaran</span>
        <b style={{ fontSize: 15 }}>{settings.mode === 'tp' ? 'TP 1–6 · Tahap Penguasaan' : 'Peratus (0–100%) & gred A–E'}</b>
        <span style={{ fontSize: 13, color: 'var(--mut)' }}>{cname} ialah {t1 ? 'Tahap 1 — TP dipilih automatik' : 'Tahap 2 — peratus dipilih automatik'}.{settings.explicit && <> Ditukar secara manual bagi subjek ini · <button type="button" className="linkbtn" onClick={() => set('auto')} style={{ border: 0, background: 'none', padding: 0, color: 'var(--link)', textDecoration: 'underline', cursor: 'pointer', font: 'inherit' }}>kembali ke automatik</button></>}</span>
      </div>
      <Seg value={settings.mode === 'tp' ? 'TP 1–6' : 'Peratus %'} onChange={(v) => set(v === 'TP 1–6' ? 'tp' : 'pct')} options={['TP 1–6', 'Peratus %']} />
    </div></Card>
  );
}

function PctView({ cid, sid, pickers, ...rest }) {
  const app = useApp();
  const [rise, setRise] = useState(10);
  const [filter, setFilter] = useState('Semua');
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
      actions={<>{pickers}<Btn icon="down" onClick={exp}>Eksport</Btn><Btn icon="print" onClick={() => sys('print')}>Cetak headcount</Btn></>}>
      <ModeCard cid={cid} sid={sid} {...rest} />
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

// ---------- Mod TP (Tahap 1) — mockup 16b ----------
const TPC = { 1: ['#FDE3DA', '#9A2A12'], 2: ['#FCEBD9', '#8A4A0C'], 3: ['#F6EED8', '#5E4A0E'], 4: ['#F1E6BF', '#4A3B0E'], 5: ['#DDF3E5', '#0B5D2E'], 6: ['#BFE8CF', '#08481F'] };
const STP = { Melepasi: ['#BFE8CF', '#08481F'], Capai: ['#DDF3E5', '#0B5D2E'], Hampir: ['#FCEBD9', '#8A4A0C'], 'Perlu intervensi': ['#FDE3DA', '#9A2A12'] };
const tpStyle = (v, dashed) => (v == null ? { border: '1px dashed var(--line)', color: 'var(--mut-2)', background: 'transparent' } : { background: TPC[v][0], color: TPC[v][1], border: `1px ${dashed ? 'dashed' : 'solid'} ${dashed ? TPC[v][1] : 'transparent'}` });
const TpChip = ({ v, dashed }) => <span className="mono" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: 46, height: 28, borderRadius: 7, fontSize: 13, fontWeight: 700, ...tpStyle(v, dashed) }}>{v == null ? '—' : `TP${v}`}</span>;

function TpSel({ v, onSave, label, dashed, manual, onReset }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
      <select aria-label={label} value={v ?? ''} onChange={(e) => onSave(e.target.value === '' ? null : Number(e.target.value))} className="mono"
        style={{ minWidth: 58, height: 30, borderRadius: 7, fontSize: 13, fontWeight: 700, padding: '0 4px', cursor: 'pointer', textAlign: 'center', ...tpStyle(v, dashed) }}>
        <option value="">—</option>{[1, 2, 3, 4, 5, 6].map((t) => <option key={t} value={t}>TP{t}</option>)}
      </select>
      {manual && <button type="button" title="Diubah sendiri — klik untuk kembali ke kiraan automatik" aria-label={`${label}: kembali ke automatik`} onClick={onReset} style={{ border: 0, background: 'none', color: 'var(--link)', cursor: 'pointer', fontSize: 12, padding: '0 2px' }}>✎↺</button>}
    </span>
  );
}

function TpView({ cid, sid, cname, sname, pickers, settings, onSettings, ...rest }) {
  const app = useApp();
  const [filter, setFilter] = useState('Semua');
  const g = useData(() => api('targets.gridTp', { class_id: cid, subject_id: sid }), [cid, sid, settings.rise_tp, settings.min3]);
  const src = useData(() => api('targets.tpSources', { class_id: cid, subject_id: sid }), [cid, sid]);
  const setTp = async (student_id, field, value) => { try { await api('targets.setTp', { student_id, subject_id: sid, field, value }); g.reload(); } catch (e) { app.fail(e); } };
  const setS = async (o) => { try { await api('targets.setSettings', { class_id: cid, subject_id: sid, ...o }); onSettings(); } catch (e) { app.fail(e); } };
  const importTov = async (source) => {
    try { const n = await api('targets.importTovTp', { class_id: cid, subject_id: sid, source }); app.toast(n ? `TOV diisi untuk ${n} murid` : 'Tiada TP dijumpai dalam sumber ini'); g.reload(); }
    catch (e) { app.fail(e); }
  };
  const reset = async () => { if (!confirm('Kembalikan semua OTR & ETR yang diubah sendiri kepada kiraan automatik?')) return; await api('targets.resetTp', { class_id: cid, subject_id: sid }); g.reload(); };
  const exp = async () => { const x = await api('targets.exportTp', { class_id: cid, subject_id: sid }); await sys('exportXlsx', { sheets: [{ name: 'Sasaran TP', rows: x.murid }, { name: 'Headcount TP', rows: x.headcount }], defaultPath: `Sasaran TP ${cname} ${sname}.xlsx` }); };
  if (!g.data) return <Page title="Analisis Sasaran"><Loading /></Page>;
  const d = g.data, lk = d.latestKey;
  const rows = d.rows.filter((r) => filter === 'Semua' || r.status === filter);
  const anyManual = d.rows.some((r) => r.manual.etr || r.manual.otr1 || r.manual.otr2);
  const stat = (label, val, sub, kind) => (
    <div className={`card stat${kind === 'dark' ? ' dark' : ''}`} style={kind === 'warn' ? { background: '#FFF1EB', borderColor: '#F3C9B5' } : undefined}>
      <span className="k" style={kind === 'warn' ? { color: '#7A2A0C' } : undefined}>{label}</span>
      <b className="mono" style={{ fontSize: 28, color: kind === 'warn' ? '#A3261B' : undefined }}>{val}</b>
      <span className="n" style={kind === 'warn' ? { color: '#7A2A0C' } : undefined}>{sub}</span>
    </div>
  );
  const pc = (k) => (d.master[k] == null ? '—' : `${d.master[k]}%`);
  return (
    <Page title="Analisis Sasaran TOV · OTR · ETR" crumb={`${cname} · ${sname} · diukur dalam Tahap Penguasaan (TP 1–6)`}
      actions={<>{pickers}<Btn icon="down" onClick={exp}>Eksport</Btn><Btn icon="print" onClick={() => sys('print')}>Cetak headcount TP</Btn></>}>
      <ModeCard cid={cid} sid={sid} cname={cname} settings={settings} onSettings={onSettings} />
      <Card><div className="row" style={{ gap: 24, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div className="col" style={{ flex: '1 1 380px', gap: 8 }}>
          <span className="lbl">Isi TOV daripada</span>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <select className="inp" style={{ width: 'auto', minWidth: 300 }} defaultValue="" aria-label="Sumber TOV" onChange={(e) => { if (e.target.value) { importTov(e.target.value); e.target.value = ''; } }}>
              <option value="">Pilih sumber TP…</option>
              {(src.data || []).map((x) => <option key={x.id} value={x.id} disabled={!x.n}>{x.name} · {x.n} murid</option>)}
            </select>
          </div>
          <span style={{ fontSize: 12.5, color: 'var(--mut)' }}>AR1 ← TP <b>Pertengahan Tahun</b> dan AR2 ← TP <b>Akhir Tahun</b> dalam PBD (diisi automatik). TOV juga boleh dipilih terus dalam jadual.</span>
        </div>
        <div className="col" style={{ flex: '0 1 380px', gap: 10 }}>
          <span className="lbl">Sasaran kenaikan TOV → ETR</span>
          <div className="row" style={{ gap: 6 }}>{[1, 2].map((n) => <button key={n} type="button" className={`chip ${settings.rise_tp === n ? 'on' : ''}`} aria-pressed={settings.rise_tp === n} onClick={() => setS({ rise_tp: n })}>+{n} TP</button>)}</div>
          <label className="check" style={{ fontSize: 13.5 }}><input type="checkbox" checked={settings.min3} onChange={(e) => setS({ min3: e.target.checked })} /><span><b>ETR sekurang-kurangnya TP3</b> (tahap minimum menguasai)</span></label>
          {anyManual && <button type="button" className="linkbtn" onClick={reset} style={{ alignSelf: 'flex-start', border: 0, background: 'none', padding: 0, color: 'var(--link)', textDecoration: 'underline', cursor: 'pointer', font: 'inherit', fontSize: 13 }}>Kembalikan semua OTR/ETR yang diubah sendiri</button>}
        </div>
      </div></Card>
      <div className="print-area col" style={{ gap: 16 }}>
        <div className="grid g4">
          {stat('Menguasai (TP3+) · TOV', pc('tov'), `${d.masterN.tov} daripada ${d.filled.tov} murid`)}
          {stat('Menguasai (TP3+) · ETR', pc('etr'), `sasaran akhir tahun · ${d.masterN.etr} murid`, 'dark')}
          {stat(`Menguasai · Terkini (${lk === 'ar2' ? 'AR2' : 'AR1'})`, pc(lk), d.filled[lk] ? `${d.masterN[lk]} murid · purata TP ${d.avg[lk]}` : 'Belum ada TP pertengahan / akhir tahun')}
          {stat('Perlu intervensi', d.intervention.length, 'TP1–2 atau di bawah sasaran', 'warn')}
        </div>
        <Card title="Headcount mengikut TP">
          <div style={{ display: 'grid', gridTemplateColumns: '120px repeat(6, minmax(0, 1fr)) 110px', gap: 6, alignItems: 'center', fontSize: 13 }}>
            <span />{[1, 2, 3, 4, 5, 6].map((t) => <span key={t} style={{ textAlign: 'center', fontWeight: 700, padding: '6px 0', borderRadius: 6, background: TPC[t][0], color: TPC[t][1] }}>TP{t}</span>)}<span style={{ textAlign: 'center', fontWeight: 700, color: 'var(--mut)' }}>% TP3+</span>
            {[['TOV', 'tov'], ['ETR (sasaran)', 'etr'], ['AR1 · Pertengahan', 'ar1'], ['AR2 · Akhir', 'ar2']].map(([n, k]) => {
              const mx = Math.max(1, ...d.hc[k]);
              return <React.Fragment key={k}><b style={{ fontSize: 13 }}>{n}</b>{d.hc[k].map((c, i) => (
                <div key={i} className="mono" style={{ height: 36, borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: c ? 16 : 13, background: c ? TPC[i + 1][0] : 'var(--line-3)', color: c ? TPC[i + 1][1] : 'var(--mut-2)', boxShadow: c === mx && c ? `inset 0 0 0 2px ${TPC[i + 1][1]}` : 'none' }}>{c}</div>))}<span className="mono" style={{ textAlign: 'center', fontWeight: 700, fontSize: 15 }}>{pc(k)}</span></React.Fragment>;
            })}
          </div>
        </Card>
        {d.intervention.length > 0 && <Card title={`Murid perlu intervensi · ${d.intervention.length}`}><div className="row" style={{ gap: 6 }}>{d.intervention.map((r) => <span key={r.id} className="badge warn">{String(r.no).padStart(2, '0')} {r.short} (TP{r.ar2 ?? r.ar1})</span>)}</div></Card>}
      </div>
      <Card title="Sasaran TP setiap murid" pad={false} actions={<Seg value={filter} onChange={setFilter} options={['Semua', 'Melepasi', 'Capai', 'Hampir', 'Perlu intervensi']} />}>
        {!d.rows.length ? <Empty title="Tiada murid" /> : <div className="tw"><table className="t">
          <thead><tr><th>No.</th><th>Nama</th><th style={{ textAlign: 'center' }}>TOV</th><th style={{ textAlign: 'center' }}>OTR1</th><th style={{ textAlign: 'center' }}>OTR2</th><th style={{ textAlign: 'center' }}>ETR</th><th style={{ textAlign: 'center', borderLeft: '2px solid var(--line)' }}>AR1<br /><span style={{ fontWeight: 500 }}>Pertengahan</span></th><th style={{ textAlign: 'center' }}>AR2<br /><span style={{ fontWeight: 500 }}>Akhir</span></th><th>Status</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}>
              <td className="mono">{String(r.no).padStart(2, '0')}</td>
              <td><b style={{ fontWeight: 600 }}>{r.name}</b>{r.remedial && <span className="badge dark" style={{ marginLeft: 6 }}>PEMULIHAN</span>}</td>
              <td style={{ textAlign: 'center' }}><TpSel v={r.tov} label={`TOV ${r.name}`} onSave={(v) => setTp(r.id, 'tov', v)} /></td>
              <td style={{ textAlign: 'center' }}><TpSel v={r.otr1} dashed label={`OTR1 ${r.name}`} manual={r.manual.otr1} onSave={(v) => setTp(r.id, 'otr1', v)} onReset={() => setTp(r.id, 'otr1', null)} /></td>
              <td style={{ textAlign: 'center' }}><TpSel v={r.otr2} dashed label={`OTR2 ${r.name}`} manual={r.manual.otr2} onSave={(v) => setTp(r.id, 'otr2', v)} onReset={() => setTp(r.id, 'otr2', null)} /></td>
              <td style={{ textAlign: 'center' }}><TpSel v={r.etr} label={`ETR ${r.name}`} manual={r.manual.etr} onSave={(v) => setTp(r.id, 'etr', v)} onReset={() => setTp(r.id, 'etr', null)} /></td>
              <td style={{ textAlign: 'center', borderLeft: '2px solid var(--line)' }}><TpChip v={r.ar1} /></td>
              <td style={{ textAlign: 'center' }}><TpChip v={r.ar2} /></td>
              <td>{r.status ? <span style={{ display: 'inline-block', minWidth: 96, padding: '4px 10px', borderRadius: 999, fontSize: 12, fontWeight: 700, textAlign: 'center', background: STP[r.status][0], color: STP[r.status][1] }}>{r.status}</span> : '—'}</td>
            </tr>))}</tbody></table></div>}
      </Card>
      <div className="note">
        <b>Cara OTR dikira dalam TP:</b> jarak TOV → ETR dibahagi tiga dan dibundarkan ke atas, jadi OTR sentiasa nombor bulat dan tidak pernah turun (cth. TOV TP2, ETR TP4 → OTR1 TP3, OTR2 TP4). ETR tidak melebihi TP6. Nilai bertanda ✎ diubah sendiri.{' '}
        <b>Status:</b> AR1 dibanding OTR1, AR2 dibanding ETR — melebihi sasaran → <b>Melepasi</b> · sama → <b>Capai</b> · kurang 1 TP → <b>Hampir</b> · kurang 2 TP atau lebih, atau masih TP1–2 → <b>Perlu intervensi</b>.
      </div>
    </Page>
  );
}
