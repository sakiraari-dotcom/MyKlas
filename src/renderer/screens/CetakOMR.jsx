import React, { useEffect, useState } from 'react';
import { api, sys, Btn, Card, Field, Page, Seg, useApp, useData, Loading } from '../ui';

export default function CetakOMR({ query }) {
  const app = useApp();
  const exams = useData(() => api('exams.list'), []);
  const classes = useData(() => api('classes.list'), []);
  const [examId, setExamId] = useState(query.exam ? Number(query.exam) : '');
  const [cid, setCid] = useState('');
  const [q, setQ] = useState(40);
  const [opts, setOpts] = useState(4);
  const [named, setNamed] = useState(true);
  const [subject, setSubject] = useState('');
  const [title, setTitle] = useState('');
  const [svgs, setSvgs] = useState(null);
  const exam = exams.data && exams.data.find((x) => x.id === Number(examId));
  useEffect(() => { if (exam) { setQ(exam.questions); setOpts(exam.options); setCid(exam.class_id || ''); setSubject(exam.subject || ''); setTitle(exam.name); } }, [exam]);
  useEffect(() => {
    let alive = true;
    (async () => {
      const studs = named && cid ? await api('students.list', { class_id: Number(cid) }) : [];
      const cls = classes.data && classes.data.find((c) => c.id === Number(cid));
      const heads = studs.length ? studs.map((s) => ({ name: `${s.name}   (No. ${String(s.no).padStart(2, '0')})`, cls: cls?.name, subject, exam: title, school: app.school })) : [{ name: '', cls: cls?.name || '', subject, exam: title, school: app.school }];
      const out = [];
      for (const h of heads) out.push(await api('omr.formSvg', { questions: q, options: opts, header: h }));
      if (alive) setSvgs(out);
    })().catch(app.fail);
    return () => { alive = false; };
  }, [cid, q, opts, named, subject, title, classes.data]); // eslint-disable-line
  const half = q === 20;
  const pages = []; if (svgs) for (let i = 0; i < svgs.length; i += half ? 2 : 1) pages.push(svgs.slice(i, i + (half ? 2 : 1)));
  return (
    <Page title="Cetak Borang OMR" crumb={`${half ? 'Separuh A4 · 2 borang sehelai' : 'A4 penuh · 1 borang sehelai'} · ${svgs ? svgs.length : 0} borang · ${pages.length} helai`}
      actions={<><Btn onClick={() => sys('pdf', { defaultPath: `Borang OMR ${title || q + ' soalan'}.pdf` })}>Simpan PDF</Btn><Btn kind="primary" icon="print" onClick={() => sys('print')}>Cetak</Btn></>}>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(280px,340px) minmax(0,1fr)', alignItems: 'start' }}>
        <Card title="Tetapan">
          <div className="col" style={{ gap: 14 }}>
            <Field label="Peperiksaan (pilihan)"><select className="inp" value={examId} onChange={(e) => setExamId(e.target.value)}><option value="">— Borang umum —</option>{(exams.data || []).map((x) => <option key={x.id} value={x.id}>{x.name} · {x.class_name}</option>)}</select></Field>
            <div className="col" style={{ gap: 6 }}><span className="lbl">Bilangan soalan</span><Seg value={q} onChange={(v) => !exam && setQ(v)} options={[20, 40, 60]} /></div>
            <div className="col" style={{ gap: 6 }}><span className="lbl">Pilihan</span><Seg value={opts} onChange={(v) => !exam && setOpts(v)} options={[{ value: 4, label: 'A–D' }, { value: 5, label: 'A–E' }]} /></div>
            <Field label="Kelas"><select className="inp" value={cid} onChange={(e) => setCid(e.target.value)}><option value="">—</option>{(classes.data || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
            <label className="check"><input type="checkbox" checked={named} onChange={(e) => setNamed(e.target.checked)} />Cetak nama murid siap (satu borang setiap murid)</label>
            <Field label="Subjek"><input className="inp" value={subject} onChange={(e) => setSubject(e.target.value)} /></Field>
            <Field label="Tajuk ujian"><input className="inp" value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
            <div className="note">Ruang wajib: <b>Nama Murid, Kelas, Subjek</b>. Murid menghitamkan <b>No. Kelas</b> di borang — nombor ini memadankan jawapan dengan murid secara automatik. Jangan lipat atau conteng penanda hitam di penjuru.</div>
          </div>
        </Card>
        <div className="paper" style={{ flexDirection: 'column', alignItems: 'center', gap: 16 }}>
          {!svgs ? <Loading /> : <div className="print-area">
            {pages.map((pg, i) => (
              <div key={i} className={`sheet omr-sheet ${i < pages.length - 1 ? 'pb' : ''}`} style={{ width: '210mm', height: '296mm', overflow: 'hidden', marginBottom: 16, display: 'flex', flexDirection: 'column' }}>
                {pg.map((svg, j) => <div key={j} className="omr-form" style={{ height: half ? '148mm' : '296mm', position: 'relative', borderBottom: half && j === 0 ? '0.3mm dashed #999' : 0 }} dangerouslySetInnerHTML={{ __html: svg }} />)}
              </div>
            ))}
          </div>}
        </div>
      </div>
    </Page>
  );
}
