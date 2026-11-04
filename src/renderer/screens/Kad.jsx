import React, { useEffect, useState } from 'react';
import { api, sys, Btn, Card, ClassPicker, Page, Seg, useApp, useData, Loading } from '../ui';
import logoLight from '../assets/logo-light.svg';
import logoDark from '../assets/logo-dark.svg';

const D = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
function Omr({ no, size = 9, fs = 7 }) {
  const s = String(no).padStart(2, '0');
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ fontSize: fs, fontWeight: 700, color: '#5E5A52' }}>DI BORANG OMR, HITAMKAN:</span>
    {[['Puluh', s[0]], ['Sa', s[1]]].map(([l, d]) => <div key={l} style={{ display: 'flex', alignItems: 'center', gap: 2 }}><span style={{ width: 22, fontSize: fs, color: '#5E5A52' }}>{l}</span>{D.map((x) => <span key={x} style={{ width: size, height: size, borderRadius: '50%', border: '1px solid #141414', boxSizing: 'border-box', background: x === d ? '#141414' : '#fff' }} />)}</div>)}</div>;
}
const StarO = ({ s = 12 }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z" /></svg>;

export default function Kad({ query }) {
  const app = useApp();
  const classes = useData(() => api('classes.list'), []);
  const tt = useData(() => api('timetable.get'), []);
  const [cid, setCid] = useState(query.class ? Number(query.class) : null);
  const [fmt, setFmt] = useState('kad');
  const [omr, setOmr] = useState(true);
  const [photo, setPhoto] = useState(false);
  const [noPhoto, setNoPhoto] = useState('paste');
  const [tagSize, setTagSize] = useState('besar');
  const [side, setSide] = useState('front');
  const [photos, setPhotos] = useState({});
  useEffect(() => { if (!cid && classes.data && classes.data[0]) setCid(classes.data[0].id); }, [classes.data, cid]);
  const list = useData(() => (cid ? api('students.list', { class_id: cid }) : Promise.resolve([])), [cid]);
  useEffect(() => { if (photo && list.data) Promise.all(list.data.map(async (s) => [s.id, s.photo ? await api('students.photoData', { id: s.id }) : null])).then((r) => setPhotos(Object.fromEntries(r))); }, [photo, list.data]);
  const cls = classes.data && classes.data.find((c) => c.id === cid);
  const plus = app.can.kadPlus;
  const pickFmt = (f) => { if (f !== 'kad' && !plus) return app.openUpgrade('kadPlus'); setFmt(f); };
  const s = list.data || [];
  const per = fmt === 'kad' ? 10 : fmt === 'penanda' ? 4 : tagSize === 'besar' ? 1 : 2;
  const pages = []; for (let i = 0; i < s.length; i += per) pages.push(s.slice(i, i + per));
  const withPhoto = s.filter((x) => x.photo).length;
  const ttRows = tt.data ? [1, 2, 3, 4, 5].map((d) => ({ h: ['', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat'][d], s: tt.data.slots.filter((x) => x.day === d && x.class_id === cid && x.subject).map((x) => x.subject).join(' · ') || '—' })) : [];
  const landscape = fmt === 'tag' && tagSize === 'besar';
  return (
    <Page title="Kad Matrik, Tag Meja & Penanda Buku" crumb={`${cls ? cls.name : ''} · ${s.length} murid · ${pages.length} helai`}
      actions={<><ClassPicker classes={classes.data} value={cid} onChange={setCid} /><Btn onClick={() => sys('pdf', { defaultPath: `${fmt === 'kad' ? 'Kad Matrik' : fmt === 'tag' ? 'Tag Meja' : 'Penanda Buku'} ${cls?.name}.pdf`, landscape, drive: 'Kad & Slip' })}>Simpan PDF</Btn><Btn kind="primary" icon="print" onClick={() => sys('print')}>Cetak</Btn></>}>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(280px,330px) minmax(0,1fr)', alignItems: 'start' }}>
        <Card title="Tetapan"><div className="col" style={{ gap: 14 }}>
          <div className="col" style={{ gap: 6 }}><span className="lbl">Bentuk cetakan</span>
            <div className="grid" style={{ gridTemplateColumns: 'repeat(3,1fr)', gap: 6 }}>{[['kad', 'Kad', '85×55 mm'], ['tag', 'Tag Meja', 'Lipat 3'], ['penanda', 'Penanda Buku', '50×150 mm']].map(([k, l, d]) => <button key={k} onClick={() => pickFmt(k)} aria-pressed={fmt === k} style={{ minHeight: 60, borderRadius: 8, border: `2px solid ${fmt === k ? 'var(--ink)' : 'var(--line)'}`, background: fmt === k ? 'var(--gold-t)' : 'var(--surface)', cursor: 'pointer', fontWeight: 600, fontSize: 12 }}>{l}<br /><span style={{ fontWeight: 400, color: 'var(--mut)' }}>{d}</span>{k !== 'kad' && !plus && <><br /><span className="badge dark" style={{ marginTop: 2 }}>ADVANCE</span></>}</button>)}</div></div>
          {fmt === 'tag' && <Seg value={tagSize} onChange={setTagSize} options={[{ value: 'besar', label: 'Besar · 1 sehelai' }, { value: 'kecil', label: 'Kecil · 2 sehelai' }]} />}
          {fmt === 'penanda' && <Seg value={side} onChange={setSide} options={[{ value: 'front', label: 'Muka hadapan' }, { value: 'back', label: 'Muka belakang' }]} />}
          <label className="check"><input type="checkbox" checked={omr} onChange={(e) => setOmr(e.target.checked)} />Panduan hitamkan di borang OMR</label>
          {fmt === 'kad' && <label className="check"><input type="checkbox" checked={photo} onChange={(e) => (plus ? setPhoto(e.target.checked) : app.openUpgrade('kadPlus'))} />Gambar murid {!plus && <span className="badge dark">ADVANCE</span>}</label>}
          {photo && fmt === 'kad' && <div className="note col" style={{ gap: 6 }}><b>{withPhoto} / {s.length} murid ada gambar</b><div className="bar"><i style={{ width: `${s.length ? (withPhoto / s.length) * 100 : 0}%` }} /></div>
            <span className="lbl">Murid tiada gambar</span><label className="check"><input type="radio" name="np" checked={noPhoto === 'paste'} onChange={() => setNoPhoto('paste')} />Kotak "Tampal gambar"</label><label className="check"><input type="radio" name="np" checked={noPhoto === 'ini'} onChange={() => setNoPhoto('ini')} />Huruf awal nama</label>
            <span style={{ fontSize: 12 }}>Tambah gambar di profil murid (Murid & Kelas).</span></div>}
          <div className="note">Nombor dikunci untuk sesi {app.sessionYear}. Kad tidak mengandungi kod QR.</div>
        </div></Card>
        <div className="paper" style={{ flexDirection: 'column', alignItems: 'center' }}>
          {!list.data ? <Loading /> : <div className="print-area">
            {pages.map((pg, pi) => (
              <div key={pi} className={`sheet ${pi < pages.length - 1 ? 'pb' : ''}`} style={{ width: landscape ? '297mm' : '210mm', height: landscape ? '210mm' : '297mm', padding: fmt === 'tag' ? '8mm' : '10mm', marginBottom: 16, display: 'grid', gap: '4mm', gridTemplateColumns: fmt === 'kad' ? 'repeat(2,85mm)' : fmt === 'penanda' ? 'repeat(4,46mm)' : '1fr', gridAutoRows: fmt === 'kad' ? '55mm' : fmt === 'penanda' ? '150mm' : '1fr', justifyContent: 'center', overflow: 'hidden' }}>
                {pg.map((st) => fmt === 'kad' ? <MatricCard key={st.id} s={st} cls={cls} school={app.school} omr={omr} photo={photo} img={photos[st.id]} noPhoto={noPhoto} />
                  : fmt === 'tag' ? <Tag key={st.id} s={st} cls={cls} omr={omr} big={tagSize === 'besar'} />
                  : <Bookmark key={st.id} s={st} cls={cls} school={app.school} omr={omr} side={side} tt={ttRows} />)}
              </div>
            ))}
          </div>}
        </div>
      </div>
    </Page>
  );
}

function MatricCard({ s, cls, school, omr, photo, img, noPhoto }) {
  return (
    <div style={{ border: '1px dashed #8F8F8F', borderRadius: 6, overflow: 'hidden', display: 'flex', flexDirection: 'column', background: '#fff', color: '#141414' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '5px 9px', background: '#141414', color: '#fff' }}><span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><img src={logoDark} alt="" style={{ width: 22, height: 18 }} /><b style={{ fontSize: 9, letterSpacing: 1.2 }}>KAD MATRIK MURID</b></span><span style={{ fontSize: 8, color: '#CFCFCF' }}>{school}</span></div>
      <div style={{ flex: 1, display: 'flex', gap: 8, padding: '7px 9px' }}>
        {photo && <div style={{ aspectRatio: '3/4', alignSelf: 'stretch', borderRadius: 5, overflow: 'hidden', border: img ? 0 : '1px dashed #8F8F8F', display: 'flex', alignItems: 'center', justifyContent: 'center', background: img ? '#E7E2D8' : noPhoto === 'ini' ? '#141414' : '#fff' }}>
          {img ? <img src={img} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : noPhoto === 'ini' ? <b style={{ color: '#C9A227', fontSize: 18 }}>{s.initials}</b> : <span style={{ fontSize: 6, fontWeight: 700, color: '#5E5A52', textAlign: 'center', lineHeight: 1.3 }}>TAMPAL<br />GAMBAR<br />3 × 4 cm</span>}
        </div>}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3, justifyContent: 'center' }}>
          <b style={{ fontSize: 12, lineHeight: 1.2 }}>{s.name}</b><span style={{ fontSize: 9, color: '#4A463F' }}>{cls?.name} · Sesi {cls?.session_year}</span><span className="mono" style={{ fontSize: 9, fontWeight: 600 }}>{s.matric}</span>
          {omr && <div style={{ marginTop: 3, paddingTop: 4, borderTop: '1px solid #E7E2D8' }}><Omr no={s.no} /></div>}
        </div>
        <div style={{ width: photo ? 50 : 64, background: '#C9A227', borderRadius: 6, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}><span style={{ fontSize: 7, fontWeight: 700, letterSpacing: 1 }}>NO. KELAS</span><span className="mono" style={{ fontSize: photo ? 24 : 32, fontWeight: 700, lineHeight: 1 }}>{String(s.no).padStart(2, '0')}</span></div>
      </div>
    </div>
  );
}

function Tag({ s, cls, omr, big }) {
  const k = big ? 1 : 0.65;
  return (
    <div style={{ border: '1px dashed #8F8F8F', display: 'grid', gridTemplateRows: '1fr 1fr 0.55fr', color: '#141414', minHeight: 0 }}>
      <div style={{ transform: 'rotate(180deg)', display: 'flex', alignItems: 'center', gap: 20 * k, padding: `0 ${28 * k}px`, borderTop: '1px dashed #C9A227', background: '#FBF6E9' }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}><b style={{ fontSize: 11 * k, letterSpacing: 1, color: '#7A6118' }}>MUKA MURID · BINTANG SAYA</b><div style={{ display: 'flex', gap: 3 }}>{Array.from({ length: 10 }, (_, i) => <StarO key={i} s={16 * k} />)}</div><span style={{ fontSize: 11 * k, color: '#4A463F' }}>Nombor saya <b className="mono">{String(s.no).padStart(2, '0')}</b> · {s.matric}</span></div>
        {omr && <Omr no={s.no} />}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 20 * k, padding: `0 ${28 * k}px`, borderTop: '1px dashed #8F8F8F' }}>
        <div style={{ width: 104 * k, alignSelf: 'stretch', margin: '10% 0', background: '#C9A227', borderRadius: 8, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}><b style={{ fontSize: 11 * k }}>NO.</b><b className="mono" style={{ fontSize: 54 * k, lineHeight: 1 }}>{String(s.no).padStart(2, '0')}</b></div>
        <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 34 * k, fontWeight: 700, lineHeight: 1.1 }}>{s.short}</div><div style={{ fontSize: 11 * k, color: '#4A463F' }}>{s.name} · {cls?.name}</div></div>
        <img src={logoLight} alt="" style={{ width: 70 * k }} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', borderTop: '1px dashed #8F8F8F', background: 'repeating-linear-gradient(45deg,#fff 0 6px,#F4F1EA 6px 12px)', fontSize: 11 * k, color: '#5E5A52', fontWeight: 600 }}>TAPAK · sapu gam di sini</div>
    </div>
  );
}

function Bookmark({ s, cls, school, omr, side, tt }) {
  if (side === 'back') return (
    <div style={{ border: '1px dashed #8F8F8F', borderRadius: 6, overflow: 'hidden', display: 'flex', flexDirection: 'column', color: '#141414' }}>
      <div style={{ background: '#C9A227', padding: '8px 6px', textAlign: 'center' }}><div style={{ width: 12, height: 12, margin: '0 auto 2px', borderRadius: '50%', border: '2px solid #141414', background: '#fff' }} /><b style={{ fontSize: 9, letterSpacing: 1 }}>JADUAL KELAS</b><div style={{ fontSize: 8 }}>{cls?.name} · {String(s.no).padStart(2, '0')}</div></div>
      <div style={{ flex: 1, padding: '8px 6px', display: 'flex', flexDirection: 'column', gap: 4 }}>{tt.map((d) => <div key={d.h} style={{ borderBottom: '1px solid #F2EEE6', paddingBottom: 3 }}><b style={{ fontSize: 8 }}>{d.h}</b><div style={{ fontSize: 7.5, color: '#4A463F', lineHeight: 1.3 }}>{d.s}</div></div>)}
        <div style={{ marginTop: 'auto' }}><b style={{ fontSize: 7, color: '#5E5A52' }}>BUKU DIBACA</b>{[0, 1, 2].map((i) => <div key={i} style={{ height: 11, borderBottom: '1px solid #DCD5C8' }} />)}</div></div>
      <div style={{ background: '#141414', color: '#CFCFCF', padding: 5, fontSize: 7, textAlign: 'center' }}>Dijana oleh MyKlas</div>
    </div>
  );
  return (
    <div style={{ border: '1px dashed #8F8F8F', borderRadius: 6, overflow: 'hidden', display: 'flex', flexDirection: 'column', color: '#141414' }}>
      <div style={{ background: '#141414', color: '#fff', padding: '10px 6px 12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}><div style={{ width: 12, height: 12, borderRadius: '50%', border: '2px solid #C9A227', background: '#fff' }} /><img src={logoDark} alt="" style={{ width: 34, height: 28 }} /><span style={{ fontSize: 8, color: '#CFCFCF', textAlign: 'center' }}>{school}</span></div>
      <div style={{ flex: 1, padding: '10px 8px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 7, textAlign: 'center' }}>
        <div style={{ width: 58, height: 58, borderRadius: '50%', background: '#C9A227', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}><span style={{ fontSize: 7, fontWeight: 700 }}>NO. KELAS</span><b className="mono" style={{ fontSize: 24, lineHeight: 1 }}>{String(s.no).padStart(2, '0')}</b></div>
        <b style={{ fontSize: 12, lineHeight: 1.2 }}>{s.name}</b><span style={{ fontSize: 9, color: '#4A463F' }}>{cls?.name} · Sesi {cls?.session_year}</span><span className="mono" style={{ fontSize: 9, fontWeight: 600 }}>{s.matric}</span>
        {omr && <div style={{ borderTop: '1px solid #E7E2D8', paddingTop: 6 }}><Omr no={s.no} size={7} fs={6} /></div>}
        <div style={{ marginTop: 'auto' }}><b style={{ fontSize: 7, letterSpacing: 1, color: '#7A6118' }}>BINTANG SAYA</b><div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 2 }}>{Array.from({ length: 10 }, (_, i) => <StarO key={i} s={11} />)}</div></div>
      </div>
      <div style={{ background: '#F6EED8', padding: 6, fontSize: 8, fontStyle: 'italic', textAlign: 'center', color: '#3D3210' }}>“Baca sehari, cerdas selamanya.”</div>
    </div>
  );
}
