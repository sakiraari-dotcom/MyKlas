import React, { useEffect, useState } from 'react';
import { api, sys, Btn, Card, Empty, Modal, Page, useApp, useData, fmtDate, Loading } from '../ui';
import { ExamForm, markInfo } from './Peperiksaan';

const OPT = ['A', 'B', 'C', 'D', 'E'];

export default function PeperiksaanDetail({ params, query }) {
  const app = useApp();
  const id = Number(params.id);
  const res = useData(() => api('exams.results', { id }), [id]);
  const [tab, setTab] = useState(query.tab || 'keputusan');
  const [edit, setEdit] = useState(false);
  const [review, setReview] = useState(null);
  const [busy, setBusy] = useState(false);
  if (!res.data) return <Loading />;
  const { exam: e, rows, unmatched, done, total } = res.data;
  if (e.method === 'manual') return (
    <>
      <ManualMarks exam={e} rows={rows} onEdit={() => setEdit(true)} onChanged={() => res.reload()} />
      {edit && <ExamForm exam={e} onClose={() => setEdit(false)} onSaved={() => res.reload()} />}
    </>
  );
  const keyDone = e.answer_key.filter(Boolean).length;
  const uploadPc = async () => {
    const f = await sys('openFile', { title: 'Pilih gambar borang OMR (imbasan/foto)', filters: [{ name: 'Gambar', extensions: ['jpg', 'jpeg', 'png'] }] });
    if (!f) return;
    setBusy(true);
    try {
      const r = await api('omr.process', { exam_id: id, image: f.base64 });
      if (!r.ok) app.fail(new Error(r.error)); else { app.toast(r.student ? `✓ ${String(r.studentNo).padStart(2, '0')} ${r.student.short} — ${r.score}/${r.total}` : 'Diterima — sila padankan murid'); res.reload(); }
    } catch (x) { app.fail(x); }
    setBusy(false);
  };
  const exportRes = async () => {
    const data = rows.map((r) => ({ Bil: r.student.no, Nama: r.student.name, Markah: r.result ? r.result.score : '', Peratus: r.result ? r.result.percent : '', Sumber: r.result ? (r.result.source === 'scan' ? 'Imbasan' : 'Manual') : '' }));
    await sys('exportXlsx', { sheets: [{ name: e.name, rows: data }], defaultPath: `${e.name} ${e.class_name}.xlsx`, drive: 'Peperiksaan' });
  };
  const needs = rows.filter((r) => r.result && r.result.needs_review).length + unmatched.length;
  return (
    <Page title={e.name} back={{ to: '/peperiksaan', label: 'Peperiksaan' }} crumb={[e.class_name, e.subject, `${e.questions} soalan`, fmtDate(e.date), e.kind].filter(Boolean).join(' · ')}
      actions={<><Btn onClick={() => setEdit(true)}>Ubah</Btn><a className="btn" href={`#/cetak-omr?exam=${id}`}>Cetak borang</a><Btn onClick={uploadPc} disabled={busy}>{busy ? 'Menanda…' : 'Muat naik gambar dari PC'}</Btn><a className="btn primary" href={`#/imbas/${id}`}>📱 Imbas dengan telefon</a></>}
      tabs={<div className="tabs no-print">{[['keputusan', `Keputusan ${done}/${total}`], ['skema', `Skema jawapan ${keyDone}/${e.questions}`], ['analisis', 'Analisis item']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>}>
      {!keyDone && <div className="note warn">Skema jawapan belum diisi. Imbasan tetap diterima; markah dikira automatik sebaik skema dimasukkan.</div>}
      {tab === 'skema' && <KeyEditor exam={e} onSaved={() => { res.reload(); app.toast('Skema disimpan · markah dikira semula'); }} />}
      {tab === 'keputusan' && <>
        {needs > 0 && <div className="note">⚠️ <b>{needs}</b> keputusan perlu semakan (tanda lemah/berganda atau nombor murid tidak dipadankan). Klik baris berlabel "Semak".</div>}
        {unmatched.length > 0 && <Card title="Imbasan belum dipadankan dengan murid" pad={false}>
          {unmatched.map((u) => <div key={u.id} className="row between" style={{ padding: '10px 18px', borderTop: '1px solid var(--line-3)' }}><span>No. dikesan: <b className="mono">{u.student_no ?? '?'}</b> · {u.score ?? '—'}/{keyDone}</span><span className="row"><Btn size="sm" onClick={() => setReview({ result: u })}>Semak & padankan</Btn><Btn size="sm" kind="danger" onClick={async () => { await api('exams.removeResult', { result_id: u.id }); res.reload(); }}>Buang</Btn></span></div>)}
        </Card>}
        <Card title="Keputusan murid" pad={false} actions={<Btn size="sm" icon="down" onClick={exportRes}>Eksport Excel</Btn>}>
          <div className="tw"><table className="t">
            <thead><tr><th>No.</th><th>Nama</th><th>Markah</th><th>Peratus</th><th>Gred</th><th>Sumber</th><th /></tr></thead>
            <tbody>{rows.map(({ student: s, result: r }) => (
              <tr key={s.id} className={r && r.needs_review ? 'sel' : ''}>
                <td className="mono">{String(s.no).padStart(2, '0')}</td><td><b style={{ fontWeight: 600 }}>{s.name}</b></td>
                <td className="mono">{r ? `${r.score ?? '—'} / ${keyDone || '—'}` : <span style={{ color: 'var(--mut-2)' }}>Belum</span>}</td>
                <td className="mono">{r && r.percent != null ? `${r.percent}%` : '—'}</td>
                <td>{r && r.percent != null ? <span className="badge">{r.percent >= 80 ? 'A' : r.percent >= 65 ? 'B' : r.percent >= 50 ? 'C' : r.percent >= 40 ? 'D' : 'E'}</span> : ''}</td>
                <td>{r ? <span className="badge mute">{r.source === 'scan' ? 'Imbasan' : 'Manual'}</span> : ''}</td>
                <td style={{ textAlign: 'right' }}>{r && r.needs_review ? <Btn size="sm" kind="gold" onClick={() => setReview({ result: r, student: s })}>Semak</Btn> : <Btn size="sm" onClick={() => setReview({ result: r, student: s })}>{r ? 'Lihat' : 'Isi manual'}</Btn>}</td>
              </tr>))}</tbody></table></div>
        </Card>
      </>}
      {tab === 'analisis' && <Analysis id={id} />}
      {edit && <ExamForm exam={e} onClose={() => setEdit(false)} onSaved={() => res.reload()} />}
      {review && <Review exam={e} item={review} students={rows.map((r) => r.student)} onClose={() => setReview(null)} onSaved={() => { res.reload(); setReview(null); }} />}
    </Page>
  );
}

const grade = (p) => (p >= 80 ? 'A' : p >= 65 ? 'B' : p >= 50 ? 'C' : p >= 40 ? 'D' : 'E');

/**
 * Isi markah terus — peperiksaan jenis % (cth. UASA bertulis) atau TP (1–6). Idea baharu — tiada dalam mockup.
 * Disimpan automatik; Enter ke murid seterusnya; tampal satu lajur dari Excel untuk isi sekali gus.
 */
function ManualMarks({ exam: e, rows, onEdit, onChanged }) {
  const app = useApp();
  const tp = e.mark_type === 'tp';
  const init = () => Object.fromEntries(rows.map((r) => [r.student.id, r.result && r.result.score != null ? String(r.result.score) : '']));
  const [vals, setVals] = useState(init);
  const [saved, setSaved] = useState(init);
  const [err, setErr] = useState({});
  const ref = React.useRef([]);
  const put = async (sid, v) => {
    v = String(v ?? '').trim().replace(',', '.');
    if (v === saved[sid]) return;
    try {
      const r = await api('exams.setMark', { exam_id: e.id, student_id: sid, value: v });
      const nv = r.cleared ? '' : String(r.value);
      setVals((x) => ({ ...x, [sid]: nv })); setSaved((x) => ({ ...x, [sid]: nv })); setErr((x) => ({ ...x, [sid]: null }));
      onChanged();
    } catch (x) { setErr((o) => ({ ...o, [sid]: x.message })); }
  };
  const paste = async (ev, i) => {
    const lines = ev.clipboardData.getData('text').split(/\r?\n/).map((s) => s.split('\t').pop().trim()).filter((s, k, a) => s !== '' || k < a.length - 1);
    if (lines.length < 2) return;
    ev.preventDefault();
    const items = lines.slice(0, rows.length - i).map((v, k) => ({ student_id: rows[i + k].student.id, value: v.replace(',', '.') }));
    const r = await api('exams.setMarks', { exam_id: e.id, items });
    const ok = items.filter((it) => !r.bad.some((b) => b.student_id === it.student_id));
    const upd = Object.fromEntries(ok.map((it) => [it.student_id, String(Number(it.value))]));
    setVals((x) => ({ ...x, ...Object.fromEntries(items.map((it) => [it.student_id, it.value])), ...upd }));
    setSaved((x) => ({ ...x, ...upd }));
    setErr((x) => ({ ...x, ...Object.fromEntries(items.map((it) => [it.student_id, null])), ...Object.fromEntries(r.bad.map((b) => [b.student_id, b.error])) }));
    app.toast(`${r.saved} markah ditampal${r.bad.length ? ` · ${r.bad.length} tidak sah` : ''}`);
    onChanged();
  };
  const nums = rows.map((r) => saved[r.student.id]).filter((v) => v !== '').map(Number);
  const avg = nums.length ? Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10 : null;
  const exportRes = async () => {
    const data = rows.map((r) => { const v = saved[r.student.id]; return tp ? { Bil: r.student.no, Nama: r.student.name, TP: v } : { Bil: r.student.no, Nama: r.student.name, 'Markah (%)': v, Gred: v === '' ? '' : grade(Number(v)) }; });
    await sys('exportXlsx', { sheets: [{ name: e.name.slice(0, 30), rows: data }], defaultPath: `${e.name} ${e.class_name}.xlsx`, drive: 'Peperiksaan' });
  };
  const stat = (label, value, sub, small) => (
    <div style={{ flex: '1 1 140px', background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.6, textTransform: 'uppercase', color: 'var(--mut)' }}>{label}</span>
      <span className="mono" style={{ fontSize: small ? 15 : 22, fontWeight: 700, lineHeight: 1.5 }}>{value}</span>
      {sub && <span style={{ fontSize: 12, color: 'var(--mut)' }}>{sub}</span>}
    </div>
  );
  return (
    <Page title={e.name} back={{ to: '/peperiksaan', label: 'Peperiksaan' }} crumb={[e.class_name, e.subject, markInfo(e), fmtDate(e.date), e.kind].filter(Boolean).join(' · ')}
      actions={<><Btn onClick={onEdit}>Ubah</Btn><Btn icon="down" onClick={exportRes}>Eksport Excel</Btn></>}>
      <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
        {stat('Diisi', `${nums.length} / ${rows.length}`, nums.length < rows.length ? `${rows.length - nums.length} murid belum` : 'Lengkap')}
        {tp ? <>
          {stat('Purata TP', avg ?? '—')}
          {stat('Menguasai minimum', nums.length ? `${nums.filter((v) => v >= 3).length} murid` : '—', 'TP3 dan ke atas')}
          {stat('Taburan TP', nums.length ? [1, 2, 3, 4, 5, 6].filter((t) => nums.includes(t)).map((t) => `TP${t}: ${nums.filter((v) => v === t).length}`).join('  ·  ') : '—', 'Bilangan murid bagi setiap TP', true)}
        </> : <>
          {stat('Purata', avg != null ? `${avg}%` : '—', avg != null ? `Gred ${grade(avg)}` : '')}
          {stat('Tertinggi / Terendah', nums.length ? `${Math.max(...nums)} / ${Math.min(...nums)}` : '—')}
          {stat('Lulus', nums.length ? `${Math.round((nums.filter((v) => v >= 40).length / nums.length) * 100)}%` : '—', '40% dan ke atas')}
        </>}
      </div>
      <Card title={tp ? 'Isi TP murid' : 'Isi markah murid (%)'} pad={false}>
        {!rows.length ? <Empty title="Kelas ini belum ada murid" /> : (
          <div className="tw"><table className="t">
            <thead><tr><th style={{ width: 56 }}>No.</th><th>Nama</th><th style={{ width: tp ? 330 : 160 }}>{tp ? 'TP' : 'Markah (%)'}</th>{!tp && <th style={{ width: 70 }}>Gred</th>}</tr></thead>
            <tbody>{rows.map(({ student: s }, i) => {
              const v = vals[s.id]; const bad = err[s.id];
              return (
                <tr key={s.id}>
                  <td className="mono">{String(s.no).padStart(2, '0')}</td>
                  <td><b style={{ fontWeight: 600 }}>{s.name}</b>{bad && <div role="alert" style={{ fontSize: 12, color: 'var(--danger)' }}>{bad}</div>}</td>
                  <td>{tp ? (
                    <div role="radiogroup" aria-label={`TP ${s.name}`} className="row" style={{ gap: 4 }}>
                      {[1, 2, 3, 4, 5, 6].map((t) => <button key={t} type="button" role="radio" aria-checked={v === String(t)} onClick={() => put(s.id, v === String(t) ? '' : t)}
                        style={{ width: 40, height: 36, borderRadius: 8, border: `1px solid ${v === String(t) ? 'var(--ink)' : 'var(--line)'}`, background: v === String(t) ? 'var(--ink)' : 'var(--surface)', color: v === String(t) ? '#fff' : 'var(--ink)', font: 'inherit', fontWeight: 700, cursor: 'pointer' }}>{t}</button>)}
                    </div>
                  ) : (
                    <input ref={(el) => { ref.current[i] = el; }} className="inp mono" inputMode="decimal" aria-label={`Markah ${s.name}`} value={v} placeholder="—"
                      style={{ width: 110, textAlign: 'right', borderColor: bad ? 'var(--danger)' : undefined }}
                      onChange={(ev) => setVals({ ...vals, [s.id]: ev.target.value })}
                      onBlur={(ev) => put(s.id, ev.target.value)}
                      onPaste={(ev) => paste(ev, i)}
                      onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === 'ArrowDown') { ev.preventDefault(); (ref.current[i + 1] || ev.target).focus(); } if (ev.key === 'ArrowUp') { ev.preventDefault(); (ref.current[i - 1] || ev.target).focus(); } }} />
                  )}</td>
                  {!tp && <td>{saved[s.id] !== '' && saved[s.id] != null ? <span className="badge">{grade(Number(saved[s.id]))}</span> : ''}</td>}
                </tr>
              );
            })}</tbody></table></div>
        )}
      </Card>
      <div className="note">{tp ? 'Klik nombor TP untuk menyimpan; klik sekali lagi untuk mengosongkan.' : 'Markah disimpan automatik. Tekan Enter untuk ke murid seterusnya. Ada markah dalam Excel? Salin satu lajur markah (ikut susunan nama), klik kotak murid pertama dan tampal (Ctrl+V).'}{e.kind && /^(PPT|UASA)$/i.test(e.kind) && !tp ? ` Markah ${e.kind.toUpperCase()} ini digunakan dalam Analisis Sasaran.` : ''}</div>
    </Page>
  );
}

function KeyEditor({ exam, onSaved }) {
  const app = useApp();
  const [key, setKey] = useState(exam.answer_key.slice());
  const [paste, setPaste] = useState('');
  const opts = OPT.slice(0, exam.options);
  const save = async () => { try { await api('exams.setKey', { id: exam.id, key }); onSaved(); } catch (e) { app.fail(e); } };
  const applyPaste = () => { const letters = paste.toUpperCase().replace(/[^A-E]/g, '').split(''); setKey(key.map((k, i) => letters[i] || k)); };
  const cols = exam.questions === 60 ? 3 : 2; const per = exam.questions / cols;
  return (
    <Card title="Skema jawapan" actions={<><input className="inp mono" style={{ width: 260, minHeight: 34 }} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="Tampal cth. ABCDDCBA…" aria-label="Tampal skema" /><Btn size="sm" onClick={applyPaste}>Guna</Btn><Btn kind="primary" onClick={save}>Simpan skema</Btn></>}>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))`, gap: '6px 28px' }}>
        {Array.from({ length: cols }, (_, c) => <div key={c} className="col" style={{ gap: 6 }}>{Array.from({ length: per }, (_, r) => { const i = c * per + r; return (
          <div key={i} className="row" style={{ gap: 6, flexWrap: 'nowrap' }}><span className="mono" style={{ width: 30, textAlign: 'right', fontWeight: 700 }}>{i + 1}.</span>
            {opts.map((o) => <button key={o} onClick={() => { const k = key.slice(); k[i] = k[i] === o ? null : o; setKey(k); }} aria-pressed={key[i] === o} aria-label={`Soalan ${i + 1} jawapan ${o}`}
              style={{ width: 30, height: 30, borderRadius: '50%', border: key[i] === o ? 0 : '1px solid var(--input)', background: key[i] === o ? 'var(--ink)' : 'var(--surface)', color: key[i] === o ? '#fff' : 'var(--mut)', fontWeight: 700, cursor: 'pointer' }}>{o}</button>)}
          </div>); })}</div>)}
      </div>
    </Card>
  );
}

function Analysis({ id }) {
  const app = useApp();
  const { data, error } = useData(() => (app.can.itemAnalysis ? api('exams.itemAnalysis', { id }) : Promise.resolve(null)), [id]);
  if (!app.can.itemAnalysis) return <Card><Empty title="Analisis item ialah ciri Advance" action={<Btn kind="gold" onClick={() => app.openUpgrade('itemAnalysis')}>Naik taraf</Btn>}>Ketahui soalan mana paling banyak dijawab salah supaya topik itu boleh diulang.</Empty></Card>;
  if (error) return <div className="note warn">{error.message}</div>;
  if (!data) return <Loading />;
  if (!data.n) return <Card><Empty title="Belum ada keputusan untuk dianalisis" /></Card>;
  return <>
    <div className="grid g4">
      <div className="card stat"><span className="k">Murid</span><span className="v">{data.n}</span></div>
      <div className="card stat"><span className="k">Purata</span><span className="v">{data.avg}%</span></div>
      <div className="card stat"><span className="k">Lulus (≥40%)</span><span className="v">{data.pass}%</span></div>
      <div className="card stat"><span className="k">Gred</span><span className="row mono" style={{ fontSize: 13 }}>{Object.entries(data.grades).map(([g, n]) => <span key={g}><b>{g}</b> {n}</span>)}</span></div>
    </div>
    <Card title="Soalan paling banyak salah">{data.hardest.map((h) => <div key={h.q} className="row" style={{ padding: '5px 0', flexWrap: 'nowrap' }}><span className="mono" style={{ width: 70, fontWeight: 700 }}>Soalan {h.q}</span><div className="bar" style={{ flex: 1 }}><i style={{ width: `${h.wrongPct}%`, background: 'var(--danger)' }} /></div><span className="mono" style={{ width: 90, textAlign: 'right' }}>{h.wrongPct}% salah</span></div>)}</Card>
    <Card title="Semua item" pad={false}><div className="tw"><table className="t"><thead><tr><th>Soalan</th><th>Skema</th><th>Betul</th><th>% salah</th><th>Taburan jawapan</th></tr></thead>
      <tbody>{data.items.map((it) => <tr key={it.q}><td className="mono">{it.q}</td><td className="mono"><b>{it.key || '—'}</b></td><td className="mono">{it.correct}</td><td className="mono">{it.wrongPct ?? '—'}%</td><td className="mono" style={{ fontSize: 12 }}>{Object.entries(it.counts).map(([k, v]) => <span key={k} style={{ marginRight: 10, fontWeight: k === it.key ? 700 : 400 }}>{k === '-' ? 'Kosong' : k === '*' ? 'Berganda' : k}: {v}</span>)}</td></tr>)}</tbody></table></div></Card>
  </>;
}

function Review({ exam, item, students, onClose, onSaved }) {
  const app = useApp();
  const r = item.result;
  const [ans, setAns] = useState(r ? r.answers.slice() : Array(exam.questions).fill(null));
  const [sid, setSid] = useState(item.student ? item.student.id : (r && r.student_id) || '');
  const [img, setImg] = useState(null);
  useEffect(() => { if (r && r.image) api('omr.resultImage', { result_id: r.id }).then(setImg); }, [r]);
  const flags = new Set(r ? r.flags : []);
  const opts = OPT.slice(0, exam.options);
  const save = async () => {
    try {
      if (r) {
        if (!r.student_id || (sid && Number(sid) !== r.student_id)) { if (!sid) return app.fail(new Error('Pilih murid untuk keputusan ini')); await api('exams.assignResult', { result_id: r.id, student_id: Number(sid) }); }
        await api('exams.markReviewed', { result_id: r.id, answers: ans });
      } else await api('exams.setManual', { exam_id: exam.id, student_id: item.student.id, answers: ans });
      onSaved();
    } catch (e) { app.fail(e); }
  };
  return (
    <Modal wide title={item.student ? item.student.name : 'Padankan imbasan'} sub={r ? `Dikesan No. ${r.student_no ?? '?'} · ${r.source === 'scan' ? 'imbasan' : 'manual'}` : 'Isi jawapan secara manual'} onClose={onClose}
      footer={<><span style={{ fontSize: 12.5, color: 'var(--mut)' }}>Soalan bertanda ⚠ dikesan lemah/berganda — semak dengan gambar.</span><Btn kind="primary" onClick={save}>Sahkan & simpan</Btn></>}>
      <div className="row" style={{ alignItems: 'flex-start', gap: 18, flexWrap: 'wrap' }}>
        {img && <img src={img} alt="Gambar borang" style={{ width: 340, maxWidth: '100%', borderRadius: 8, border: '1px solid var(--line)' }} />}
        <div className="col" style={{ flex: 1, minWidth: 300 }}>
          {(!r || !r.student_id || !item.student) && <label className="f"><span>Murid</span><select className="inp" value={sid} onChange={(e) => setSid(e.target.value)}><option value="">Pilih murid…</option>{students.map((s) => <option key={s.id} value={s.id}>{String(s.no).padStart(2, '0')} · {s.name}</option>)}</select></label>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(190px,1fr))', gap: 4, maxHeight: 420, overflowY: 'auto' }}>
            {ans.map((a, i) => <div key={i} className="row" style={{ gap: 4, flexWrap: 'nowrap', background: flags.has(i + 1) ? 'var(--gold-t)' : 'transparent', borderRadius: 6, padding: '2px 4px' }}>
              <span className="mono" style={{ width: 34, fontSize: 12, fontWeight: 700 }}>{flags.has(i + 1) ? '⚠' : ''}{i + 1}.</span>
              {opts.map((o) => { const on = a === o; const right = exam.answer_key[i] === o; return <button key={o} onClick={() => { const n = ans.slice(); n[i] = n[i] === o ? null : o; setAns(n); }} aria-pressed={on}
                style={{ width: 26, height: 26, borderRadius: '50%', fontSize: 11, fontWeight: 700, cursor: 'pointer', border: right ? '2px solid var(--ok)' : '1px solid var(--input)', background: on ? 'var(--ink)' : 'var(--surface)', color: on ? '#fff' : 'var(--mut)' }}>{o}</button>; })}
              {a === '*' && <span className="badge warn">×2</span>}
            </div>)}
          </div>
        </div>
      </div>
    </Modal>
  );
}
