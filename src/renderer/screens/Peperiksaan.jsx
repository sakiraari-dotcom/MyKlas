import React, { useState } from 'react';
import { api, Btn, Card, Empty, Field, Modal, Page, Seg, useApp, useData, fmtDate, todayIso, Loading } from '../ui';

export const MARK_LABEL = { pct: 'Peratus (%)', tp: 'TP (1–6)' };
/** Ringkasan cara markah untuk senarai/tajuk. */
export const markInfo = (e) => (e.method === 'manual' ? (e.mark_type === 'tp' ? 'Isi TP terus' : 'Isi % terus') : `${e.questions} soalan · OMR`);

export default function Peperiksaan() {
  const app = useApp();
  const exams = useData(() => api('exams.list'), []);
  const usage = useData(() => api('omr.monthlyUsage'), []);
  const [add, setAdd] = useState(false);
  const [types, setTypes] = useState(false);
  const limit = app.can.omrMonthlyLimit;
  return (
    <Page title="Peperiksaan & OMR" crumb="Cipta ujian · isi skema · cetak borang · imbas dengan telefon · markah automatik"
      actions={<><Btn onClick={() => setTypes(true)}>Jenis peperiksaan</Btn><a className="btn" href="#/cetak-omr">Cetak borang kosong</a><Btn kind="primary" icon="plus" onClick={() => setAdd(true)}>Peperiksaan baharu</Btn></>}>
      {limit != null && usage.data != null && (
        <Card><div className="row between">
          <div className="col" style={{ gap: 6, flex: '1 1 300px' }}><b>Imbas OMR bulan ini: <span className="mono">{usage.data} / {limit} ujian</span></b><div className="bar"><i style={{ width: `${Math.min(100, (usage.data / limit) * 100)}%`, background: usage.data >= limit ? 'var(--danger)' : undefined }} /></div><span style={{ fontSize: 12.5, color: 'var(--mut)' }}>Pakej Basic · kuota ditetapkan semula setiap 1 hb. Borang tetap boleh dicetak.</span></div>
          <Btn kind="gold" onClick={() => app.openUpgrade('omrUnlimited')}>Imbas tanpa had — Advance</Btn>
        </div></Card>
      )}
      <Card title="Senarai peperiksaan" pad={false}>
        {!exams.data ? <Loading /> : !exams.data.length ? <Empty title="Belum ada peperiksaan" action={<Btn kind="primary" onClick={() => setAdd(true)}>Cipta peperiksaan pertama</Btn>}>Cipta peperiksaan, isi skema jawapan, cetak borang OMR, kemudian imbas jawapan murid dengan kamera telefon.</Empty> : (
          <div className="tw"><table className="t">
            <thead><tr><th>Peperiksaan</th><th>Kelas</th><th>Subjek</th><th>Tarikh</th><th>Markah</th><th>Skema</th><th>Keputusan</th><th>Purata</th></tr></thead>
            <tbody>{exams.data.map((e) => (
              <tr key={e.id} style={{ cursor: 'pointer' }} onClick={() => (window.location.hash = `/peperiksaan/${e.id}`)}>
                <td><b style={{ fontWeight: 600 }}>{e.name}</b> <span className="badge mute">{e.kind}</span></td>
                <td>{e.class_name || '—'}</td><td>{e.subject || '—'}</td><td>{fmtDate(e.date)}</td><td style={{ fontSize: 13 }}>{markInfo(e)}</td>
                <td>{e.method === 'manual' ? <span style={{ color: 'var(--mut-2)' }}>—</span> : e.answer_key.some(Boolean) ? <span className="badge ok">Lengkap {e.answer_key.filter(Boolean).length}/{e.questions}</span> : <span className="badge warn">Belum diisi</span>}</td>
                <td className="mono">{e.results}</td><td className="mono">{e.mark_type === 'tp' ? (e.avg_score != null ? `TP ${e.avg_score}` : '—') : e.avg != null ? `${e.avg}%` : '—'}</td>
              </tr>))}
            </tbody></table></div>
        )}
      </Card>
      {add && <ExamForm onClose={() => setAdd(false)} onSaved={(id) => (window.location.hash = `/peperiksaan/${id}`)} />}
      {types && <ExamTypes onClose={() => { setTypes(false); exams.reload(); }} />}
    </Page>
  );
}

/** Urus jenis peperiksaan: nama & jenis markah (% / TP). Idea baharu — tiada dalam mockup. */
export function ExamTypes({ onClose }) {
  const app = useApp();
  const list = useData(() => api('examTypes.list'), []);
  const [nw, setNw] = useState({ name: '', mark_type: 'pct' });
  const run = async (fn, msg) => { try { await fn(); if (msg) app.toast(msg); } catch (e) { app.fail(e); } list.reload(); };
  return (
    <Modal title="Jenis peperiksaan" sub="Tetapkan jenis peperiksaan sekolah anda dan cara markahnya diisi" onClose={onClose} footer={<Btn kind="primary" onClick={onClose}>Selesai</Btn>}>
      <div className="col" style={{ gap: 0, border: '1px solid var(--line)', borderRadius: 10, overflow: 'hidden' }}>
        {(list.data || []).map((t, i) => (
          <div key={t.id} className="row" style={{ gap: 10, padding: '10px 12px', borderTop: i ? '1px solid var(--line-3)' : 0, flexWrap: 'wrap' }}>
            <input className="inp" aria-label={`Nama jenis ${t.name}`} defaultValue={t.name} style={{ flex: '1 1 160px', minWidth: 0 }}
              onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== t.name) run(() => api('examTypes.update', { id: t.id, name: v }), `Jenis ditukar kepada "${v}"${t.used ? ` · ${t.used} peperiksaan dikemas kini` : ''}`); else e.target.value = t.name; }} />
            <Seg value={t.mark_type} onChange={(v) => run(() => api('examTypes.update', { id: t.id, mark_type: v }))} options={[{ value: 'pct', label: '%' }, { value: 'tp', label: 'TP' }]} />
            <span style={{ fontSize: 12, color: 'var(--mut)', minWidth: 92 }}>{t.used ? `${t.used} peperiksaan` : 'Belum digunakan'}</span>
            <Btn size="sm" kind="ghost" icon="trash" aria-label={`Padam jenis ${t.name}`} onClick={() => { if (confirm(`Padam jenis "${t.name}"?${t.used ? ` ${t.used} peperiksaan sedia ada tidak terjejas.` : ''}`)) run(() => api('examTypes.remove', { id: t.id })); }} />
          </div>
        ))}
      </div>
      <div className="row" style={{ gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <Field label="Jenis baharu"><input className="inp" value={nw.name} onChange={(e) => setNw({ ...nw, name: e.target.value })} placeholder="cth. Ujian Bulanan, Pentaksiran Lisan" onKeyDown={(e) => e.key === 'Enter' && nw.name.trim() && run(async () => { await api('examTypes.add', nw); setNw({ name: '', mark_type: nw.mark_type }); }, 'Jenis ditambah')} /></Field>
        <div className="col" style={{ gap: 6 }}><span className="lbl">Jenis markah</span><Seg value={nw.mark_type} onChange={(v) => setNw({ ...nw, mark_type: v })} options={[{ value: 'pct', label: 'Peratus (%)' }, { value: 'tp', label: 'TP (1–6)' }]} /></div>
        <Btn kind="primary" icon="plus" disabled={!nw.name.trim()} onClick={() => run(async () => { await api('examTypes.add', nw); setNw({ name: '', mark_type: nw.mark_type }); }, 'Jenis ditambah')}>Tambah</Btn>
      </div>
      <div className="note">
        <b>Peratus (%)</b>: markah 0–100, sama ada daripada imbasan borang OMR atau diisi terus (cth. kertas bertulis UASA). <b>TP (1–6)</b>: tahap penguasaan diisi terus bagi setiap murid.
        Jenis markah hanya digunakan untuk peperiksaan <b>baharu</b>. Nama <b>PPT</b> dan <b>UASA</b> digunakan sebagai AR1/AR2 dalam Analisis Sasaran.
      </div>
    </Modal>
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
    <Modal title={`Padam "${exam.name}"?`} sub={`${exam.class_name || ''} · ${markInfo(exam)}`} onClose={onClose}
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
  const types = useData(() => api('examTypes.list'), []);
  const [f, setF] = useState(exam || { name: '', kind: 'Ujian', class_id: '', subject_id: '', date: todayIso(), questions: 40, options: 4, mark_type: 'pct', method: 'omr' });
  const [del, setDel] = useState(false);
  const [manage, setManage] = useState(false);
  const locked = !!(exam && exam.results);
  const tp = f.mark_type === 'tp';
  const omr = !tp && f.method !== 'manual';
  const changedType = exam && omr && exam.method === 'omr' && (f.questions !== exam.questions || f.options !== exam.options);
  const pickKind = (t) => {
    if (locked && t.mark_type !== f.mark_type) return app.fail(new Error(`Jenis markah tidak boleh ditukar kerana sudah ada ${exam.results} keputusan.`));
    setF({ ...f, kind: t.name, mark_type: t.mark_type, method: t.mark_type === 'tp' ? 'manual' : f.method });
  };
  const save = async () => {
    try {
      const how = tp ? 'manual' : f.method;
      if (exam) { await api('exams.update', { id: exam.id, name: f.name, kind: f.kind, date: f.date, subject_id: f.subject_id ? Number(f.subject_id) : null, questions: f.questions, options: f.options, mark_type: f.mark_type, method: how }); onSaved(exam.id); if (changedType) app.toast(`Borang ditukar kepada ${f.questions} soalan · ${f.options === 5 ? 'A–E' : 'A–D'}. Semak skema jawapan & cetak borang baharu.`); }
      else { const r = await api('exams.add', { ...f, method: how, class_id: Number(f.class_id) || null, subject_id: Number(f.subject_id) || null }); onSaved(r.id); }
      onClose();
    } catch (e) { app.fail(e); }
  };
  if (manage) return <ExamTypes onClose={() => { setManage(false); types.reload(); }} />;
  if (del) return <DeleteExam exam={exam} onClose={() => setDel(false)} onDeleted={() => { onClose(); window.location.hash = '/peperiksaan'; }} />;
  return (
    <Modal title={exam ? 'Kemas kini peperiksaan' : 'Peperiksaan baharu'} onClose={onClose}
      footer={<>{exam ? <Btn kind="danger" icon="trash" onClick={() => setDel(true)}>Padam peperiksaan</Btn> : <span />}<div className="row"><Btn onClick={onClose}>Batal</Btn><Btn kind="primary" onClick={save} disabled={!f.name.trim() || (!exam && !f.class_id)}>Simpan</Btn></div></>}>
      <Field label="Nama peperiksaan"><input className="inp" autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="cth. Ujian Bulanan Okt" /></Field>
      <div className="col" style={{ gap: 6 }}>
        <span className="lbl">Jenis</span>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {(types.data || []).map((t) => <button key={t.id} type="button" className={`chip ${f.kind.toLowerCase() === t.name.toLowerCase() ? 'on' : ''}`} onClick={() => pickKind(t)}>{t.name}{t.mark_type === 'tp' ? ' · TP' : ''}</button>)}
          {types.data && !types.data.some((t) => t.name.toLowerCase() === f.kind.toLowerCase()) && <button type="button" className="chip on">{f.kind}</button>}
          <button type="button" className="chip" onClick={() => setManage(true)} style={{ borderStyle: 'dashed' }}>+ Urus jenis…</button>
        </div>
        <span style={{ fontSize: 12, color: 'var(--mut)' }}>Jenis markah: <b>{MARK_LABEL[f.mark_type]}</b>. PPT & UASA digunakan sebagai AR1/AR2 dalam Analisis Sasaran.</span>
      </div>
      <div className="grid g2" style={{ gap: 12 }}>
        <Field label="Kelas"><select className="inp" disabled={!!exam} value={f.class_id || ''} onChange={(e) => setF({ ...f, class_id: e.target.value })}><option value="">Pilih kelas…</option>{(classes.data || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Subjek"><select className="inp" value={f.subject_id || ''} onChange={(e) => setF({ ...f, subject_id: e.target.value })}><option value="">—</option>{(subjects.data || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        <Field label="Tarikh"><input className="inp" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
      </div>
      {tp ? <div className="note">Markah <b>TP (1–6)</b> diisi terus bagi setiap murid — tiada borang OMR.</div> : (
        <div className="col" style={{ gap: 6, opacity: locked ? 0.55 : 1, pointerEvents: locked ? 'none' : undefined }}>
          <span className="lbl">Cara markah</span>
          <Seg value={f.method === 'manual' ? 'manual' : 'omr'} onChange={(v) => setF({ ...f, method: v })} options={[{ value: 'omr', label: 'Imbas borang OMR' }, { value: 'manual', label: 'Isi markah % terus' }]} />
          <span style={{ fontSize: 12, color: 'var(--mut)' }}>{f.method === 'manual' ? 'Untuk kertas bertulis/struktur (cth. UASA) — taip peratus 0–100 bagi setiap murid.' : 'Murid menghitamkan borang OMR; markah dikira automatik daripada skema jawapan.'}</span>
        </div>
      )}
      {omr && <div className="row" style={{ opacity: locked ? 0.55 : 1, pointerEvents: locked ? 'none' : undefined }}>
        <div className="col" style={{ gap: 6 }}><span className="lbl">Bilangan soalan</span><Seg value={f.questions} onChange={(v) => setF({ ...f, questions: v })} options={[{ value: 20, label: '20 (separuh A4)' }, { value: 40, label: '40' }, { value: 60, label: '60' }]} /></div>
        <div className="col" style={{ gap: 6 }}><span className="lbl">Pilihan jawapan</span><Seg value={f.options} onChange={(v) => setF({ ...f, options: v })} options={[{ value: 4, label: 'A–D' }, { value: 5, label: 'A–E' }]} /></div>
      </div>}
      {locked && !omr && <div className="note">Jenis markah & cara markah dikunci kerana sudah ada <b>{exam.results} keputusan</b>.</div>}
      {locked && omr && <div className="note">Bilangan soalan & pilihan dikunci kerana sudah ada <b>{exam.results} keputusan</b>. Untuk menukar jenis borang, padam keputusan itu dahulu atau padam peperiksaan ini.</div>}
      {changedType && <div className="note warn">Jenis borang akan ditukar kepada <b>{f.questions} soalan · {f.options === 5 ? 'A–E' : 'A–D'}</b>.{f.questions < exam.questions ? ` Skema jawapan S${f.questions + 1}–S${exam.questions} akan dibuang.` : ''} Borang lama yang sudah dicetak tidak boleh digunakan — cetak borang baharu.</div>}
    </Modal>
  );
}
