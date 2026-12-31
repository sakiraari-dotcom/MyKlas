import React, { useEffect, useState } from 'react';
import { api, sys, Btn, Card, Empty, Field, Modal, Page, useApp, useData, Loading } from '../ui';

export default function Profil() {
  const app = useApp();
  const prof = useData(() => api('profile.get'), []);
  const roles = useData(() => api('roles.list'), []);
  const classes = useData(() => api('classes.list'), []);
  const cat = useData(() => api('roles.catalog'), []);
  const [p, setP] = useState(null);
  const [add, setAdd] = useState(null);
  useEffect(() => { if (prof.data) setP(prof.data); }, [prof.data]);
  if (!p || !roles.data || !cat.data) return <Loading />;
  const set = (k) => (e) => setP({ ...p, [k]: e.target.value });
  const save = async () => { try { await api('profile.save', p); await app.refresh(); app.toast('Profil disimpan'); } catch (e) { app.fail(e); } };
  const remove = async (r) => { if (!confirm(`Buang tugasan "${r.name}"?`)) return; await api('roles.remove', { id: r.id }); roles.reload(); app.refresh(); };
  const photo = async () => { const f = await sys('openFile', { filters: [{ name: 'Gambar', extensions: ['jpg', 'jpeg', 'png'] }] }); if (f) setP({ ...p, photo: `data:image/${/png$/i.test(f.name) ? 'png' : 'jpeg'};base64,${f.base64}` }); };
  const groups = Object.entries(cat.data).map(([k, c]) => ({ k, label: c.label, items: roles.data.filter((r) => r.cat === k) }));
  return (
    <Page title="Profil & Tugasan" crumb={`Menu MyKlas dibina daripada tugasan anda · Sesi ${app.sessionYear}`} actions={<Btn kind="primary" onClick={save}>Simpan profil</Btn>}>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(300px,420px) minmax(0,1fr)', alignItems: 'start' }}>
        <Card title="Butiran diri">
          <div className="col" style={{ gap: 12 }}>
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              <button onClick={photo} aria-label="Tukar gambar" style={{ width: 72, height: 72, borderRadius: '50%', border: '1px solid var(--line)', background: p.photo ? `center/cover url(${p.photo})` : 'var(--line-3)', cursor: 'pointer', flex: 'none', fontWeight: 700, color: 'var(--mut)' }}>{p.photo ? '' : 'Foto'}</button>
              <div className="col" style={{ gap: 2 }}><b style={{ fontSize: 16 }}>{p.title ? `${p.title} ` : ''}{p.fullName || 'Nama guru'}</b><span style={{ color: 'var(--mut)', fontSize: 13 }}>{p.school || app.school || 'Sekolah belum diisi'}</span></div>
            </div>
            <Field label="Nama penuh"><input className="inp" value={p.fullName || ''} onChange={set('fullName')} /></Field>
            <div className="grid g2" style={{ gap: 10 }}>
              <Field label="Panggilan (dalam mesej)"><input className="inp" value={p.nick || ''} onChange={set('nick')} placeholder="cth. Cikgu Hamidah" /></Field>
              <Field label="Gelaran"><select className="inp" value={p.title || ''} onChange={set('title')}>{['', 'Encik', 'Puan', 'Cik', 'Ts', 'Dr', 'Ustaz', 'Ustazah'].map((t) => <option key={t} value={t}>{t || '—'}</option>)}</select></Field>
              <Field label="Gred jawatan"><input className="inp" value={p.grade || ''} onChange={set('grade')} placeholder="cth. DG44" /></Field>
              <Field label="Opsyen"><input className="inp" value={p.option || ''} onChange={set('option')} placeholder="cth. Sains" /></Field>
            </div>
            <Field label="Nama sekolah"><input className="inp" value={p.school || ''} onChange={set('school')} /></Field>
            <div className="grid g2" style={{ gap: 10 }}>
              <Field label="E-mel"><input className="inp" type="email" value={p.email || ''} onChange={set('email')} /></Field>
              <Field label="Telefon"><input className="inp" value={p.phone || ''} onChange={set('phone')} /></Field>
            </div>
          </div>
        </Card>
        <div className="col" style={{ gap: 16 }}>
          <div className="note">Setiap tugasan menambah menu di bawah <b>TUGAS SAYA</b>. Pilih <b>Guru Kelas</b> untuk membuka menu <b>KELAS SAYA</b> (kutipan yuran, resit), atau <b>Guru Pemulihan</b> untuk menu <b>PEMULIHAN</b>. Semua guru boleh menanda murid pemulihan di Murid &amp; Kelas.</div>
          {groups.map((g) => (
            <Card key={g.k} title={`${g.label} · ${g.items.length}`} pad={false} actions={<Btn size="sm" icon="plus" onClick={() => setAdd(g.k)}>Tambah</Btn>}>
              {g.items.length ? g.items.map((r) => (
                <div key={r.id} className="row" style={{ padding: '10px 18px', borderTop: '1px solid var(--line-3)', flexWrap: 'nowrap' }}>
                  <div className="col" style={{ flex: 1, gap: 1 }}><b>{r.name}{r.class_name ? ` · ${r.class_name}` : ''}</b>{r.post && <span style={{ fontSize: 12.5, color: 'var(--mut)' }}>{r.name === 'Guru Pemulihan' ? `Bidang ${r.post}` : r.post}{r.lead ? ' · pemimpin' : ''}{r.name === 'Guru Pemulihan' ? ` · ${pemClasses(r, classes.data)}` : ''}</span>}</div>
                  {r.name === 'Guru Pemulihan' ? <a className="btn sm ghost" href="#/pemulihan">Buka</a> : r.name !== 'Guru Kelas' && <a className="btn sm ghost" href={`#/tugas/${r.id}`}>Buka</a>}
                  <Btn size="sm" kind="ghost" onClick={() => remove(r)} aria-label={`Buang ${r.name}`}>×</Btn>
                </div>)) : <div style={{ padding: '10px 18px', color: 'var(--mut)', fontSize: 13, borderTop: '1px solid var(--line-3)' }}>Tiada.</div>}
            </Card>
          ))}
        </div>
      </div>
      {add && <AddRole k={add} c={cat.data[add]} classes={classes.data || []} onClose={() => setAdd(null)} onDone={() => { setAdd(null); roles.reload(); app.refresh(); }} />}
    </Page>
  );
}

const pemClasses = (r, all) => { let ids = []; try { ids = JSON.parse(r.class_ids || '[]'); } catch { /* kosong */ } const n = (all || []).filter((c) => ids.includes(c.id)).map((c) => c.name); return n.length ? n.join(', ') : 'semua kelas'; };

function AddRole({ k, c, classes, onClose, onDone }) {
  const app = useApp();
  const [name, setName] = useState(c.names[0]);
  const [custom, setCustom] = useState('');
  const [post, setPost] = useState(c.posts[0] || '');
  const [cid, setCid] = useState(classes[0] && classes[0].id);
  const nm = name === '__lain' ? custom : name;
  const [bidang, setBidang] = useState('Kedua-dua');
  const [pemIds, setPemIds] = useState(() => classes.filter((x) => (x.level ?? parseInt(x.name, 10)) <= 3).map((x) => x.id));
  const isPem = nm === 'Guru Pemulihan';
  const go = async () => { try { await api('roles.add', { cat: k, name: nm, post: isPem ? bidang : post || null, class_id: nm === 'Guru Kelas' ? Number(cid) : null, class_ids: isPem ? pemIds : undefined }); onDone(); } catch (e) { app.fail(e); } };
  return (
    <Modal title={`Tambah · ${c.label}`} onClose={onClose} footer={<Btn kind="primary" onClick={go} disabled={!nm}>Tambah</Btn>}>
      <Field label="Nama"><select className="inp" value={name} onChange={(e) => setName(e.target.value)}>{c.names.map((n) => <option key={n}>{n}</option>)}<option value="__lain">Lain-lain…</option></select></Field>
      {name === '__lain' && <Field label="Nama lain"><input className="inp" value={custom} onChange={(e) => setCustom(e.target.value)} autoFocus /></Field>}
      {nm === 'Guru Kelas' && (classes.length ? <Field label="Kelas"><select className="inp" value={cid} onChange={(e) => setCid(e.target.value)}>{classes.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field> : <Empty title="Tambah kelas dahulu di menu Murid" />)}
      {isPem && <div className="col" style={{ gap: 12, padding: '12px 14px', borderRadius: 10, background: '#FBF6E9', border: '1px solid #EADFBF' }}>
        <div className="col" style={{ gap: 6 }}><span className="lbl">Bidang pemulihan</span><div className="row" style={{ gap: 6 }}>{['BM', 'Matematik', 'Kedua-dua'].map((b) => <button key={b} type="button" className={`chip ${bidang === b ? 'on' : ''}`} aria-pressed={bidang === b} onClick={() => setBidang(b)}>{b}</button>)}</div></div>
        <div className="col" style={{ gap: 6 }}><span className="lbl">Kelas yang dijaga</span>
          {classes.length ? <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>{classes.map((x) => <label key={x.id} className="check" style={{ margin: 0 }}><input type="checkbox" checked={pemIds.includes(x.id)} onChange={(e) => setPemIds((p) => (e.target.checked ? [...p, x.id] : p.filter((y) => y !== x.id)))} />{x.name}</label>)}</div> : <Empty title="Tambah kelas dahulu di menu Murid" />}
          <span style={{ fontSize: 12, color: 'var(--mut)' }}>Biasanya Tahun 1–3. Tiada kelas dipilih = semua kelas.</span></div>
      </div>}
      {c.posts.length > 0 && <Field label="Jawatan"><select className="inp" value={post} onChange={(e) => setPost(e.target.value)}>{c.posts.map((x) => <option key={x}>{x}</option>)}</select></Field>}
    </Modal>
  );
}
