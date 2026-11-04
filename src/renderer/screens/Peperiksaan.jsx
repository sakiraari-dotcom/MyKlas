import React, { useState } from 'react';
import { api, Btn, Card, Empty, Field, Modal, Page, Seg, useApp, useData, fmtDate, todayIso, Loading } from '../ui';

export const KINDS = ['Ujian', 'PPT', 'UASA', 'Kuiz', 'Latihan'];

export default function Peperiksaan() {
  const app = useApp();
  const exams = useData(() => api('exams.list'), []);
  const usage = useData(() => api('omr.monthlyUsage'), []);
  const [add, setAdd] = useState(false);
  const limit = app.can.omrMonthlyLimit;
  return (
    <Page title="Peperiksaan & OMR" crumb="Cipta ujian · isi skema · cetak borang · imbas dengan telefon · markah automatik"
      actions={<><a className="btn" href="#/cetak-omr">Cetak borang kosong</a><Btn kind="primary" icon="plus" onClick={() => setAdd(true)}>Peperiksaan baharu</Btn></>}>
      {limit != null && usage.data != null && (
        <Card><div className="row between">
          <div className="col" style={{ gap: 6, flex: '1 1 300px' }}><b>Imbas OMR bulan ini: <span className="mono">{usage.data} / {limit} ujian</span></b><div className="bar"><i style={{ width: `${Math.min(100, (usage.data / limit) * 100)}%`, background: usage.data >= limit ? 'var(--danger)' : undefined }} /></div><span style={{ fontSize: 12.5, color: 'var(--mut)' }}>Pakej Basic · kuota ditetapkan semula setiap 1 hb. Borang tetap boleh dicetak.</span></div>
          <Btn kind="gold" onClick={() => app.openUpgrade('omrUnlimited')}>Imbas tanpa had — Advance</Btn>
        </div></Card>
      )}
      <Card title="Senarai peperiksaan" pad={false}>
        {!exams.data ? <Loading /> : !exams.data.length ? <Empty title="Belum ada peperiksaan" action={<Btn kind="primary" onClick={() => setAdd(true)}>Cipta peperiksaan pertama</Btn>}>Cipta peperiksaan, isi skema jawapan, cetak borang OMR, kemudian imbas jawapan murid dengan kamera telefon.</Empty> : (
          <div className="tw"><table className="t">
            <thead><tr><th>Peperiksaan</th><th>Kelas</th><th>Subjek</th><th>Tarikh</th><th>Soalan</th><th>Skema</th><th>Keputusan</th><th>Purata</th></tr></thead>
            <tbody>{exams.data.map((e) => (
              <tr key={e.id} style={{ cursor: 'pointer' }} onClick={() => (window.location.hash = `/peperiksaan/${e.id}`)}>
                <td><b style={{ fontWeight: 600 }}>{e.name}</b> <span className="badge mute">{e.kind}</span></td>
                <td>{e.class_name || '—'}</td><td>{e.subject || '—'}</td><td>{fmtDate(e.date)}</td><td className="mono">{e.questions}</td>
                <td>{e.answer_key.some(Boolean) ? <span className="badge ok">Lengkap {e.answer_key.filter(Boolean).length}/{e.questions}</span> : <span className="badge warn">Belum diisi</span>}</td>
                <td className="mono">{e.results}</td><td className="mono">{e.avg != null ? `${e.avg}%` : '—'}</td>
              </tr>))}
            </tbody></table></div>
        )}
      </Card>
      {add && <ExamForm onClose={() => setAdd(false)} onSaved={(id) => (window.location.hash = `/peperiksaan/${id}`)} />}
    </Page>
  );
}

/** Padam peperiksaan (idea baharu — tiada dalam mockup). */
function DeleteExam({ exam, onClose, onDeleted }) {
  const app = useApp();
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const n = exam.results || 0;
  const go = async () => {
    setBusy(true);
    try { await api('exams.remove', { id: exam.id }); app.toast(`Peperiksaan "${exam.name}" dipadam`); onDeleted(); } catch (e) { app.fail(e); setBusy(false); }
  };
  return (
    <Modal title={`Padam "${exam.name}"?`} sub={`${exam.class_name || ''} · ${exam.questions} soalan`} onClose={onClose}
      footer={<><Btn onClick={onClose}>Batal</Btn><Btn kind="danger" icon="trash" disabled={busy || (n > 0 && !ok)} onClick={go}>{busy ? 'Memadam…' : 'Padam peperiksaan'}</Btn></>}>
      {n > 0 ? (
        <div className="note warn">
          Peperiksaan ini sudah ada <b>{n} keputusan</b> murid. Semua keputusan, skema jawapan dan gambar imbasan akan dipadam, dan tidak lagi dikira dalam Analisis Sasaran.
          <label className="check" style={{ marginTop: 8 }}><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />Saya faham {n} keputusan ini akan dipadam</label>
        </div>
      ) : <div className="note">Belum ada keputusan murid. Skema jawapan akan dipadam bersama peperiksaan ini.</div>}
    </Modal>
  );
}

export function ExamForm({ exam, onClose, onSaved }) {
  const app = useApp();
  const classes = useData(() => api('classes.list'), []);
  const subjects = useData(() => api('subjects.list'), []);
  const [f, setF] = useState(exam || { name: '', kind: 'Ujian', class_id: '', subject_id: '', date: todayIso(), questions: 40, options: 4 });
  const [del, setDel] = useState(false);
  const locked = !!(exam && exam.results);
  const changedType = exam && (f.questions !== exam.questions || f.options !== exam.options);
  const save = async () => {
    try {
      if (exam) { await api('exams.update', { id: exam.id, name: f.name, kind: f.kind, date: f.date, subject_id: f.subject_id ? Number(f.subject_id) : null, questions: f.questions, options: f.options }); onSaved(exam.id); if (changedType) app.toast(`Borang ditukar kepada ${f.questions} soalan · ${f.options === 5 ? 'A–E' : 'A–D'}. Semak skema jawapan & cetak borang baharu.`); }
      else { const r = await api('exams.add', { ...f, class_id: Number(f.class_id) || null, subject_id: Number(f.subject_id) || null }); onSaved(r.id); }
      onClose();
    } catch (e) { app.fail(e); }
  };
  if (del) return <DeleteExam exam={exam} onClose={() => setDel(false)} onDeleted={() => { onClose(); window.location.hash = '/peperiksaan'; }} />;
  return (
    <Modal title={exam ? 'Kemas kini peperiksaan' : 'Peperiksaan baharu'} onClose={onClose}
      footer={<>{exam ? <Btn kind="danger" icon="trash" onClick={() => setDel(true)}>Padam peperiksaan</Btn> : <span />}<div className="row"><Btn onClick={onClose}>Batal</Btn><Btn kind="primary" onClick={save} disabled={!f.name.trim() || (!exam && !f.class_id)}>Simpan</Btn></div></>}>
      <Field label="Nama peperiksaan"><input className="inp" autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="cth. Ujian Bulanan Okt" /></Field>
      <div className="col" style={{ gap: 6 }}><span className="lbl">Jenis</span><div className="row" style={{ gap: 6 }}>{KINDS.map((k) => <button key={k} className={`chip ${f.kind === k ? 'on' : ''}`} onClick={() => setF({ ...f, kind: k })}>{k}</button>)}</div><span style={{ fontSize: 12, color: 'var(--mut)' }}>PPT & UASA digunakan sebagai AR1/AR2 dalam Analisis Sasaran.</span></div>
      <div className="grid g2" style={{ gap: 12 }}>
        <Field label="Kelas"><select className="inp" disabled={!!exam} value={f.class_id || ''} onChange={(e) => setF({ ...f, class_id: e.target.value })}><option value="">Pilih kelas…</option>{(classes.data || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Subjek"><select className="inp" value={f.subject_id || ''} onChange={(e) => setF({ ...f, subject_id: e.target.value })}><option value="">—</option>{(subjects.data || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        <Field label="Tarikh"><input className="inp" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
      </div>
      <div className="row" style={{ opacity: locked ? 0.55 : 1, pointerEvents: locked ? 'none' : undefined }}>
        <div className="col" style={{ gap: 6 }}><span className="lbl">Bilangan soalan</span><Seg value={f.questions} onChange={(v) => setF({ ...f, questions: v })} options={[{ value: 20, label: '20 (separuh A4)' }, { value: 40, label: '40' }, { value: 60, label: '60' }]} /></div>
        <div className="col" style={{ gap: 6 }}><span className="lbl">Pilihan jawapan</span><Seg value={f.options} onChange={(v) => setF({ ...f, options: v })} options={[{ value: 4, label: 'A–D' }, { value: 5, label: 'A–E' }]} /></div>
      </div>
      {locked && <div className="note">Bilangan soalan & pilihan dikunci kerana sudah ada <b>{exam.results} keputusan</b>. Untuk menukar jenis borang, padam keputusan itu dahulu atau padam peperiksaan ini.</div>}
      {changedType && <div className="note warn">Jenis borang akan ditukar kepada <b>{f.questions} soalan · {f.options === 5 ? 'A–E' : 'A–D'}</b>.{f.questions < exam.questions ? ` Skema jawapan S${f.questions + 1}–S${exam.questions} akan dibuang.` : ''} Borang lama yang sudah dicetak tidak boleh digunakan — cetak borang baharu.</div>}
    </Modal>
  );
}
