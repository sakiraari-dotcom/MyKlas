import React, { useEffect, useMemo, useState } from 'react';
import { api, sys, Btn, Page, useApp, useData, Loading } from '../ui';

// Ikut mockup "Cetak Borang OMR" (CetakOMR.dc.html): tetapan di kiri, pratonton A4 di kanan.
const H = { fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, color: 'var(--mut)' };
const BOX = { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 12 };
const WAJIB = <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: 'var(--gold-t)', color: '#3D3210' }}>WAJIB</span>;
const pad2 = (n) => String(n).padStart(2, '0');

export default function CetakOMR({ query }) {
  const app = useApp();
  const exams = useData(() => api('exams.list'), []);
  const classes = useData(() => api('classes.list'), []);
  const subjects = useData(() => api('subjects.list'), []);
  const [examId, setExamId] = useState(query.exam ? Number(query.exam) : '');
  const [cid, setCid] = useState('');
  const [q, setQ] = useState(40);
  const [opts, setOpts] = useState(4);
  const [mode, setMode] = useState('siap');
  const [idMode, setIdMode] = useState('siap'); // 'siap' = bulatan nombor murid dihitamkan oleh sistem, 'murid' = murid hitamkan sendiri
  const [copies, setCopies] = useState(35);
  const [subject, setSubject] = useState('');
  const [title, setTitle] = useState('');
  const [show, setShow] = useState({ date: true, id: true, set: true });
  const [studs, setStuds] = useState(null);
  const [svgs, setSvgs] = useState(null);
  const [view, setView] = useState(0);

  const exam = exams.data && exams.data.find((x) => x.id === Number(examId));
  const cls = classes.data && classes.data.find((c) => c.id === Number(cid));
  const siap = mode === 'siap', half = q === 20, optLabel = opts === 5 ? 'A–E' : 'A–D';

  useEffect(() => { if (exam) { setQ(exam.questions); setOpts(exam.options); setCid(exam.class_id || ''); setSubject(exam.subject || ''); setTitle(exam.name); } }, [exam]);
  useEffect(() => { if (cls && cls.n) setCopies(cls.n + 3); }, [cls && cls.id]); // eslint-disable-line

  // Senarai murid untuk mod "Cetak nama murid siap"
  useEffect(() => {
    let alive = true;
    if (!cid) { setStuds([]); return undefined; }
    api('students.list', { class_id: Number(cid) }).then((s) => alive && setStuds(s)).catch(app.fail);
    return () => { alive = false; };
  }, [cid]); // eslint-disable-line

  // Jana borang
  useEffect(() => {
    let alive = true;
    if (!studs) return undefined;
    setSvgs(null);
    (async () => {
      const base = { subject, exam: title, code: title, school: app.school };
      const out = [];
      if (siap) {
        for (const s of studs) out.push(await api('omr.formSvg', { questions: q, options: opts, show, header: { ...base, name: `${s.name}   (No. ${pad2(s.no)})`, cls: cls?.name, idNo: idMode === 'siap' && s.no != null ? s.no : null } }));
      } else {
        // Borang kosong: murid tulis nama, kelas & subjek sendiri — satu borang diulang
        const one = await api('omr.formSvg', { questions: q, options: opts, show, header: { exam: title, code: title, school: app.school } });
        const n = Math.max(1, Math.min(500, Number(copies) || 1));
        for (let i = 0; i < n; i++) out.push(one);
      }
      if (alive) { setSvgs(out); setView(0); }
    })().catch(app.fail);
    return () => { alive = false; };
  }, [studs, mode, idMode, copies, q, opts, subject, title, show]); // eslint-disable-line

  const pages = useMemo(() => {
    const p = []; if (svgs) for (let i = 0; i < svgs.length; i += half ? 2 : 1) p.push(svgs.slice(i, i + (half ? 2 : 1)));
    return p;
  }, [svgs, half]);
  const nForms = svgs ? svgs.length : 0;
  const needClass = siap && !cid;
  const emptyClass = siap && cid && studs && !studs.length;

  const summary = needClass ? 'Pilih kelas untuk mencetak borang bernama.'
    : emptyClass ? `Kelas ${cls?.name || ''} belum ada murid — tambah murid atau pilih "Borang kosong".`
      : `${q} soalan · pilihan ${optLabel} · ${siap ? `${nForms} borang bernama untuk ${cls?.name || ''}${subject ? ` (${subject})` : ''}${show.id ? (idMode === 'siap' ? ' · nombor murid dihitamkan siap' : ' · murid hitamkan nombor sendiri') : ''}` : `${nForms} borang kosong`}`
        + (half ? ` · 2 borang setiap A4 (gunting di tengah) → ${pages.length} helai A4` : ` · 1 borang setiap A4 → ${pages.length} helai A4`);
  const cur = pages[Math.min(view, Math.max(0, pages.length - 1))];
  const previewNote = !pages.length ? '' : half
    ? `Helai ${view + 1} daripada ${pages.length} · 2 borang separuh A4${siap && studs?.length ? ` · Bil. ${pad2(studs[view * 2]?.no ?? '')}${studs[view * 2 + 1] ? ` & ${pad2(studs[view * 2 + 1].no)}` : ''}` : ''}`
    : siap ? `Helai ${view + 1} daripada ${pages.length}${studs?.[view] ? ` · Bil. ${pad2(studs[view].no)}` : ''}` : `Borang kosong · 1 borang / A4 · ${pages.length} helai`;
  const canPrint = svgs && nForms > 0 && !needClass && !emptyClass;

  const choice = (on, dark) => ({ border: `2px solid ${on ? 'var(--ink)' : 'var(--line)'}`, background: on ? (dark ? 'var(--ink)' : 'var(--gold-tt)') : 'var(--surface)', color: on && dark ? 'var(--gold)' : 'var(--ink)', font: 'inherit', cursor: 'pointer' });
  const lockQ = !!exam;
  const subjOpts = [...new Set([...(subjects.data || []).map((s) => s.name), subject].filter(Boolean))];

  const sheet = (pg, key, pb) => (
    <div key={key} className={`sheet omr-sheet ${pb ? 'pb' : ''}`} style={{ width: '210mm', height: '296mm', overflow: 'hidden', display: 'flex', flexDirection: 'column', background: '#fff' }}>
      {pg.map((svg, j) => (
        <React.Fragment key={j}>
          <div className="omr-form" style={{ height: half ? '148mm' : '296mm', position: 'relative' }} dangerouslySetInnerHTML={{ __html: svg }} />
          {half && j === 0 && (
            <div style={{ height: 0, borderTop: '0.3mm dashed #8F8F8F', position: 'relative' }}>
              <span style={{ position: 'absolute', left: '50%', top: '-2.2mm', transform: 'translateX(-50%)', background: '#fff', padding: '0 3mm', fontSize: '3mm', fontWeight: 600, color: '#5E5A52', lineHeight: '4mm' }}>✂ Gunting di sini</span>
            </div>
          )}
        </React.Fragment>
      ))}
    </div>
  );

  return (
    <Page title="Cetak Borang Jawapan OMR" crumb="Tetapkan borang di kiri — pratonton A4 di kanan" back={{ to: exam ? `/peperiksaan/${exam.id}` : '/peperiksaan', label: exam ? exam.name : 'Peperiksaan & OMR' }}
      actions={<><Btn disabled={!canPrint} onClick={() => sys('pdf', { defaultPath: `Borang OMR ${title || q + ' soalan'}${cls && siap ? ' ' + cls.name : ''}.pdf` })}>Simpan PDF</Btn>
        <Btn kind="primary" icon="print" disabled={!canPrint} onClick={() => sys('print')}>Cetak {pages.length} Helai</Btn></>}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start' }}>
        <section aria-label="Tetapan borang" style={{ flex: '1 1 380px', minWidth: 0, maxWidth: 480, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={BOX}>
            <span style={H}>Bilangan soalan</span>
            <div role="radiogroup" aria-label="Bilangan soalan" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
              {[20, 40, 60].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={q === n} disabled={lockQ && q !== n} onClick={() => setQ(n)}
                  style={{ ...choice(q === n, true), minHeight: 64, borderRadius: 10, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, opacity: lockQ && q !== n ? 0.45 : 1 }}>
                  <span className="mono" style={{ fontSize: 24, fontWeight: 700 }}>{n}</span><span style={{ fontSize: 11, fontWeight: 600 }}>{n === 20 ? '2 borang / A4' : '1 borang / A4'}</span>
                </button>
              ))}
            </div>
            <span style={{ ...H, paddingTop: 4 }}>Pilihan jawapan</span>
            <div role="radiogroup" aria-label="Pilihan jawapan" style={{ display: 'flex', gap: 8 }}>
              {[[4, 'A–D'], [5, 'A–E']].map(([v, l]) => (
                <button key={v} type="button" role="radio" aria-checked={opts === v} disabled={lockQ && opts !== v} onClick={() => setOpts(v)}
                  style={{ ...choice(opts === v), flex: 1, minHeight: 44, borderRadius: 8, fontSize: 14, fontWeight: 700, opacity: lockQ && opts !== v ? 0.45 : 1 }}>{l}</button>
              ))}
            </div>
            {lockQ && <span style={{ fontSize: 12, color: 'var(--mut)' }}>Bilangan soalan & pilihan mengikut skema ujian "{exam.name}".</span>}
          </div>

          <div style={{ ...BOX, gap: 10, fontSize: 14 }}>
            <span style={H}>Ruang maklumat pada borang</span>
            <label className="check" style={{ cursor: 'default' }}><input type="checkbox" checked disabled />Nama murid {WAJIB}</label>
            <label className="check" style={{ cursor: 'default' }}><input type="checkbox" checked disabled />Kelas {WAJIB}</label>
            <label className="check" style={{ cursor: 'default' }}><input type="checkbox" checked disabled />Subjek {WAJIB}</label>
            <label className="check"><input type="checkbox" checked={show.date} onChange={(e) => setShow({ ...show, date: e.target.checked })} />Tarikh</label>
            <label className="check"><input type="checkbox" checked={show.id} onChange={(e) => setShow({ ...show, id: e.target.checked })} />Bulatan Nombor Murid (untuk kenal pasti automatik)</label>
            <label className="check"><input type="checkbox" checked={show.set} onChange={(e) => setShow({ ...show, set: e.target.checked })} />Bulatan Set Soalan (A–D)</label>
            {!show.id && <div className="note warn">Tanpa bulatan nombor murid, MyKlas tidak dapat mengenal pasti murid secara automatik — anda perlu memilih nama murid bagi setiap imbasan.</div>}
          </div>

          <div style={{ ...BOX, fontSize: 14 }}>
            <span style={H}>Ujian, kelas &amp; subjek</span>
            <label className="f"><span>Ujian (skema jawapan)</span>
              <select className="inp" value={examId} onChange={(e) => { if (e.target.value === 'baharu') { window.location.hash = '#/peperiksaan'; return; } setExamId(e.target.value); }}>
                <option value="">— Borang umum (tiada skema) —</option>
                {(exams.data || []).map((x) => <option key={x.id} value={x.id}>{x.name}{x.class_name ? ` · ${x.class_name}` : ''}</option>)}
                <option value="baharu">Ujian baharu…</option>
              </select>
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
              <label className="f"><span>Kelas</span>
                <select className="inp" value={cid} onChange={(e) => setCid(e.target.value)}>
                  <option value="">—</option>
                  {(classes.data || []).map((c) => <option key={c.id} value={c.id}>{c.name} ({c.n})</option>)}
                </select>
              </label>
              <label className="f"><span>Subjek</span>
                <select className="inp" value={subject} onChange={(e) => setSubject(e.target.value)}>
                  <option value="">—</option>
                  {subjOpts.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
            </div>
            {!exam && (
              <label className="f"><span>Tajuk / kod ujian (pilihan)</span><input className="inp" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="cth. Ujian Bulanan Okt" /></label>
            )}
            <span style={{ ...H, paddingTop: 4 }}>Cara isi</span>
            <div role="radiogroup" aria-label="Cara isi" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[['siap', 'Cetak nama murid siap', 'Satu borang untuk setiap murid — nama, kelas & subjek sudah tercetak'], ['kosong', 'Borang kosong', 'Murid tulis nama, kelas & subjek sendiri']].map(([v, t, d]) => (
                <button key={v} type="button" role="radio" aria-checked={mode === v} onClick={() => setMode(v)}
                  style={{ ...choice(mode === v), textAlign: 'left', minHeight: 60, borderRadius: 10, padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span style={{ fontSize: 14, fontWeight: 700 }}>{t}</span><span style={{ fontSize: 12, color: 'var(--mut)' }}>{d}</span>
                </button>
              ))}
            </div>
            {siap && show.id && (
              <>
                <span style={{ ...H, paddingTop: 4 }}>Nombor murid pada borang</span>
                <div role="radiogroup" aria-label="Nombor murid pada borang" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {[['siap', 'Dihitamkan siap oleh sistem', 'Bulatan nombor murid dicetak hitam — murid tidak perlu menghitamkan nombor'], ['murid', 'Murid hitamkan sendiri', 'Bulatan dibiarkan kosong — borang boleh diedar tanpa ikut nama']].map(([v, t, d]) => (
                    <button key={v} type="button" role="radio" aria-checked={idMode === v} onClick={() => setIdMode(v)}
                      style={{ ...choice(idMode === v), textAlign: 'left', minHeight: 56, borderRadius: 10, padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <span style={{ fontSize: 14, fontWeight: 700 }}>{t}</span><span style={{ fontSize: 12, color: 'var(--mut)' }}>{d}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
            {!siap && (
              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Bilangan salinan</span>
                <input className="inp mono" type="number" min="1" max="500" value={copies} onChange={(e) => setCopies(e.target.value)} style={{ width: 90, fontSize: 15 }} />
              </label>
            )}
          </div>

          <div style={{ background: 'var(--gold-tt)', border: '1px solid var(--gold-t)', borderRadius: 12, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13, lineHeight: 1.5, color: 'var(--ink-2)' }}>
            <span style={{ fontWeight: 700 }}>Ringkasan cetakan</span>
            <span>{svgs ? summary : 'Menyediakan borang…'}</span>
          </div>
        </section>

        <section aria-label="Pratonton borang" style={{ flex: '1 1 520px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1.5, color: 'var(--mut)' }}>PRATONTON A4</span>
            <span className="row" style={{ gap: 8, fontSize: 12, color: 'var(--mut)' }}>
              {pages.length > 1 && <Btn size="sm" aria-label="Helai sebelum" disabled={view === 0} onClick={() => setView(view - 1)}>‹</Btn>}
              {previewNote}
              {pages.length > 1 && <Btn size="sm" aria-label="Helai seterusnya" disabled={view >= pages.length - 1} onClick={() => setView(view + 1)}>›</Btn>}
            </span>
          </div>
          <div style={{ background: '#E3DDD1', borderRadius: 12, padding: 24, display: 'flex', justifyContent: 'center' }}>
            {!svgs ? <Loading /> : !cur ? <div style={{ padding: 40, color: '#5E5A52' }}>{summary}</div> : (
              <div style={{ width: 516, height: 730, overflow: 'hidden', boxShadow: '0 2px 12px rgba(0,0,0,0.15)', background: '#fff' }}>
                <div style={{ width: '210mm', transform: 'scale(0.65)', transformOrigin: 'top left' }}>{sheet(cur, 'p')}</div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Semua helai — hanya untuk cetakan / PDF */}
      {canPrint && <div className="print-area print-only">{pages.map((pg, i) => sheet(pg, i, i < pages.length - 1))}</div>}
    </Page>
  );
}
