import React, { useState } from 'react';
import { api, sys, fileToBase64, Btn, Card, Field, Page, Seg, useApp, useData, fmtDate, todayIso } from '../ui';
import logoLight from '../assets/logo-light.svg';

const BLANK = { title: '', date: todayIso(), place: '', organiser: '', target: '', participants: '', objective: '', activities: '', impact: '', reflection: '', photos: [], tpl: 'emas', preparedBy: '' };

export default function OPR() {
  const app = useApp();
  const list = useData(() => api('opr.list'), []);
  const [id, setId] = useState(null);
  const [f, setF] = useState({ ...BLANK, preparedBy: app.profile?.nick || '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const addPhotos = async () => {
    const r = await sys('openFile', { title: 'Pilih gambar aktiviti', filters: [{ name: 'Gambar', extensions: ['jpg', 'jpeg', 'png'] }] });
    if (!r) return;
    if (f.photos.length >= 4) return app.fail(new Error('Maksimum 4 gambar'));
    setF({ ...f, photos: [...f.photos, `data:image/${/png$/i.test(r.name) ? 'png' : 'jpeg'};base64,${r.base64}`] });
  };
  const save = async () => { try { const r = await api('opr.save', { id, title: f.title, data: f }); setId(r.id); list.reload(); app.toast('OPR disimpan'); } catch (e) { app.fail(e); } };
  const toDrive = async () => { try { const b64 = await sys('pdfBase64', {}); await sys('drive.uploadPdf', { base64: b64, name: `OPR ${f.title}.pdf`, folder: 'OPR' }); app.toast('OPR disimpan ke Google Drive › MyKlas › OPR'); } catch (e) { app.fail(e); } };
  const T = { emas: { hd: '#141414', fg: '#fff', ac: '#C9A227' }, klasik: { hd: '#fff', fg: '#141414', ac: '#141414' }, ringkas: { hd: '#F6EED8', fg: '#141414', ac: '#A8841A' } }[f.tpl];
  return (
    <Page title="Jana OPR (One Page Report)" crumb="Laporan aktiviti satu muka surat · pratonton A4 langsung"
      actions={<><Btn onClick={() => { setId(null); setF({ ...BLANK, preparedBy: app.profile?.nick || '' }); }}>Baharu</Btn><Btn onClick={save}>Simpan</Btn><Btn onClick={toDrive}>Simpan ke Drive</Btn><Btn onClick={() => sys('pdf', { defaultPath: `OPR ${f.title || 'Program'}.pdf`, drive: 'OPR' })}>PDF</Btn><Btn kind="primary" icon="print" onClick={() => sys('print')}>Cetak</Btn></>}>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(320px,420px) minmax(0,1fr)', alignItems: 'start' }}>
        <div className="col" style={{ gap: 16 }}>
          <Card title="Butiran program"><div className="col" style={{ gap: 12 }}>
            <Seg value={f.tpl} onChange={(v) => setF({ ...f, tpl: v })} options={[{ value: 'emas', label: 'Hitam Emas' }, { value: 'klasik', label: 'Klasik' }, { value: 'ringkas', label: 'Ringkas' }]} />
            <Field label="Nama program / aktiviti"><input className="inp" value={f.title} onChange={set('title')} /></Field>
            <div className="grid g2" style={{ gap: 10 }}><Field label="Tarikh"><input className="inp" type="date" value={f.date} onChange={set('date')} /></Field><Field label="Tempat"><input className="inp" value={f.place} onChange={set('place')} /></Field>
              <Field label="Anjuran"><input className="inp" value={f.organiser} onChange={set('organiser')} placeholder="cth. Panitia Sains" /></Field><Field label="Sasaran / peserta"><input className="inp" value={f.participants} onChange={set('participants')} placeholder="cth. 64 murid Tahun 4" /></Field></div>
            <Field label="Objektif"><textarea className="inp" rows={2} value={f.objective} onChange={set('objective')} /></Field>
            <Field label="Aktiviti"><textarea className="inp" rows={3} value={f.activities} onChange={set('activities')} /></Field>
            <Field label="Impak / pencapaian"><textarea className="inp" rows={2} value={f.impact} onChange={set('impact')} /></Field>
            <Field label="Refleksi / penambahbaikan"><textarea className="inp" rows={2} value={f.reflection} onChange={set('reflection')} /></Field>
            <div className="row between"><span className="lbl">Gambar ({f.photos.length}/4)</span><Btn size="sm" onClick={addPhotos}>+ Gambar</Btn></div>
            {f.photos.length > 0 && <div className="row">{f.photos.map((p, i) => <button key={i} onClick={() => setF({ ...f, photos: f.photos.filter((_, j) => j !== i) })} style={{ border: 0, padding: 0, cursor: 'pointer' }} aria-label="Buang gambar"><img src={p} alt="" style={{ width: 64, height: 48, objectFit: 'cover', borderRadius: 4 }} /></button>)}</div>}
            <Field label="Disediakan oleh"><input className="inp" value={f.preparedBy} onChange={set('preparedBy')} /></Field>
          </div></Card>
          <Card title="OPR tersimpan" pad={false}>{(list.data || []).map((o) => <button key={o.id} onClick={() => { setId(o.id); setF({ ...BLANK, ...o.data }); }} className="row between" style={{ width: '100%', padding: '9px 18px', border: 0, borderTop: '1px solid var(--line-3)', background: o.id === id ? 'var(--gold-tt)' : 'transparent', cursor: 'pointer' }}><span>{o.title}</span><span style={{ fontSize: 12, color: 'var(--mut)' }}>{fmtDate(o.data.date)}</span></button>)}</Card>
        </div>
        <div className="paper"><div className="print-area"><div className="sheet serif" style={{ width: '210mm', minHeight: '297mm', display: 'flex', flexDirection: 'column' }}>
          <div style={{ background: T.hd, color: T.fg, padding: '12mm 14mm 8mm', borderBottom: `3px solid ${T.ac}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: 'IBM Plex Sans', fontSize: 11 }}><span style={{ letterSpacing: 2, fontWeight: 700, color: T.ac }}>ONE PAGE REPORT</span><span>{app.school}</span></div>
            <h1 style={{ margin: '4mm 0 2mm', fontSize: 26, lineHeight: 1.2 }}>{f.title || 'Nama Program'}</h1>
            <div style={{ fontFamily: 'IBM Plex Sans', fontSize: 12, opacity: 0.85 }}>{[fmtDate(f.date, { day: true, long: true }), f.place, f.organiser].filter(Boolean).join('  ·  ')}</div>
          </div>
          <div style={{ padding: '8mm 14mm', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6mm', fontSize: 12.5, lineHeight: 1.55, flex: 1 }}>
            {[['Objektif', f.objective], ['Peserta', f.participants], ['Aktiviti', f.activities], ['Impak', f.impact]].map(([h, v]) => <div key={h}><b style={{ fontFamily: 'IBM Plex Sans', fontSize: 11, letterSpacing: 1.5, color: T.ac === '#141414' ? '#141414' : '#7A6118' }}>{h.toUpperCase()}</b><div style={{ whiteSpace: 'pre-wrap' }}>{v || '—'}</div></div>)}
            <div style={{ gridColumn: '1 / -1', display: 'grid', gridTemplateColumns: `repeat(${Math.max(1, Math.min(2, f.photos.length))},1fr)`, gap: '4mm' }}>{f.photos.map((p, i) => <img key={i} src={p} alt="" style={{ width: '100%', height: f.photos.length > 2 ? '45mm' : '70mm', objectFit: 'cover', borderRadius: 4 }} />)}{!f.photos.length && <div style={{ height: '60mm', border: '1px dashed #bbb', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#999', fontFamily: 'IBM Plex Sans', fontSize: 12 }}>Ruang gambar aktiviti</div>}</div>
            <div style={{ gridColumn: '1 / -1' }}><b style={{ fontFamily: 'IBM Plex Sans', fontSize: 11, letterSpacing: 1.5, color: '#7A6118' }}>REFLEKSI</b><div style={{ whiteSpace: 'pre-wrap' }}>{f.reflection || '—'}</div></div>
          </div>
          <div style={{ padding: '0 14mm 10mm', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', fontFamily: 'IBM Plex Sans', fontSize: 10.5 }}>
            <div>Disediakan oleh,<div style={{ height: 22, borderBottom: '1px dotted #141414', width: 180 }} /><b>({f.preparedBy || '—'})</b></div>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#888', fontSize: 9 }}><img src={logoLight} alt="" style={{ width: 22 }} />Dijana oleh MyKlas · © 2026 MyKlas · Ts Abd Rahman</span>
          </div>
        </div></div></div>
      </div>
    </Page>
  );
}
