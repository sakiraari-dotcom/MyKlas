import React, { useState } from 'react';
import Surat from './Surat';
import { api, sys, Btn, Card, Empty, Field, Modal, Page, Stat, useApp, useData, Loading, ErrorBox, fmtDate, todayIso } from '../ui';

export default function Tugas({ params, query = {} }) {
  const app = useApp();
  const id = Number(params.id);
  const d = useData(() => api('roles.detail', { id }), [id]);
  const students = useData(() => api('students.search', { q: '' }).catch(() => []), []);
  const [mem, setMem] = useState(null);
  const [act, setAct] = useState(false);
  const [nSurat, setNSurat] = useState(null);
  const tab = query.tab === 'surat' ? 'surat' : 'utama';
  if (d.error) return <Page title="Tugasan"><ErrorBox error={d.error} onRetry={d.reload} /></Page>;
  if (!d.data) return <Loading />;
  const r = d.data;
  const murid = r.members.filter((m) => m.kind === 'murid');
  const guru = r.members.filter((m) => m.kind === 'guru');
  const rmMem = async (m) => { await api('roles.removeMember', { id: m.id }); d.reload(); };
  const rmAct = async (a) => { await api('roles.removeActivity', { id: a.id }); d.reload(); };
  const printList = () => sys('print');
  return (
    <Page title={r.name} crumb={`TUGAS SAYA · ${r.catLabel}${r.post ? ` · ${r.post}` : ''}`} back={{ to: '/profil', label: 'Profil & Tugasan' }}
      tabs={<div className="tabs no-print" role="tablist">{[['utama', 'Ahli, Aktiviti & Minit'], ['surat', <>Surat JPN / PPD <span className="mono" style={{ fontSize: 11, padding: '1px 7px', borderRadius: 999, background: 'var(--ink)', color: '#fff', marginLeft: 4 }}>{nSurat ?? r.letters}</span></>]].map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => (window.location.hash = `/tugas/${r.id}${k === 'surat' ? '?tab=surat' : ''}`)}>{l}</button>)}</div>}
      actions={tab === 'utama' && <><Btn onClick={printList} icon="print">Cetak senarai ahli</Btn><a className="btn primary" href={`#/minit/baru?role=${r.id}`}>Jana minit mesyuarat</a></>}>
      {tab === 'surat' ? <Surat role={r} onCount={setNSurat} /> : <>
      <div className="grid g4">
        <Stat dark k="Ahli murid" v={murid.length} />
        <Stat k="Guru / AJK" v={guru.length} />
        <Stat k="Aktiviti direkod" v={r.activities.length} />
        <Stat k="Minit mesyuarat" v={r.minutes.length} />
      </div>
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <Card title="Ahli" pad={false} actions={<><Btn size="sm" onClick={() => setMem('guru')}>+ Guru</Btn><Btn size="sm" kind="primary" onClick={() => setMem('murid')}>+ Murid</Btn></>}>
          {!r.members.length ? <Empty title="Belum ada ahli" /> : <div className="print-area"><div className="sheet-lite">
            <h3 className="print-only" style={{ margin: '0 0 8px' }}>Senarai Ahli {r.name} · {app.school} · Sesi {app.sessionYear}</h3>
            <table className="t"><thead><tr><th>Bil.</th><th>Nama</th><th>Jawatan</th><th>Jenis</th><th className="no-print" /></tr></thead>
              <tbody>{[...guru, ...murid].map((m, i) => <tr key={m.id}><td className="mono">{i + 1}</td><td><b style={{ fontWeight: 600 }}>{m.name}</b></td><td>{m.position || 'Ahli'}</td><td>{m.kind === 'guru' ? 'Guru' : 'Murid'}</td><td className="no-print" style={{ textAlign: 'right' }}><Btn size="sm" kind="ghost" onClick={() => rmMem(m)} aria-label={`Buang ${m.name}`}>×</Btn></td></tr>)}</tbody></table>
          </div></div>}
        </Card>
        <div className="col" style={{ gap: 16 }}>
          <Card title="Aktiviti & program" pad={false} actions={<Btn size="sm" kind="primary" icon="plus" onClick={() => setAct(true)}>Aktiviti</Btn>}>
            {r.activities.map((a) => <div key={a.id} className="row" style={{ padding: '10px 18px', borderTop: '1px solid var(--line-3)', flexWrap: 'nowrap' }}>
              <span className="mono" style={{ width: 80, fontSize: 12, color: 'var(--mut)' }}>{a.date ? fmtDate(a.date) : '—'}</span>
              <div className="col" style={{ flex: 1, gap: 1 }}><b>{a.title}</b>{(a.place || a.note) && <span style={{ fontSize: 12.5, color: 'var(--mut)' }}>{[a.place, a.note].filter(Boolean).join(' · ')}</span>}</div>
              <a className="btn sm ghost" href="#/opr">OPR</a><Btn size="sm" kind="ghost" onClick={() => rmAct(a)} aria-label="Buang">×</Btn>
            </div>)}
            {!r.activities.length && <Empty title="Belum ada aktiviti" />}
          </Card>
          <Card title="Minit mesyuarat" pad={false}>
            {r.minutes.map((m) => <a key={m.id} href={`#/minit/${m.id}`} className="row between" style={{ padding: '10px 18px', borderTop: '1px solid var(--line-3)', color: 'inherit', textDecoration: 'none' }}><span><b>Bil. {m.bil}</b> · {m.title}</span><span style={{ fontSize: 12, color: 'var(--mut)' }}>{fmtDate(m.date)} · <span className={`badge ${m.status === 'Muktamad' ? 'ok' : ''}`}>{m.status}</span></span></a>)}
            {!r.minutes.length && <Empty title="Belum ada minit" />}
          </Card>
        </div>
      </div>
      {mem && <MemberModal kind={mem} role={r} students={students.data || []} onClose={() => setMem(null)} onDone={() => { setMem(null); d.reload(); }} />}
      {act && <ActModal role={r} onClose={() => setAct(false)} onDone={() => { setAct(false); d.reload(); }} />}
      </>}
    </Page>
  );
}

function MemberModal({ kind, role, students, onClose, onDone }) {
  const app = useApp();
  const [name, setName] = useState('');
  const [pos, setPos] = useState(kind === 'guru' ? 'AJK' : 'Ahli');
  const sid = kind === 'murid' ? (students.find((s) => s.name === name) || {}).id : null;
  const go = async () => { try { await api('roles.addMember', { role_id: role.id, name, position: pos, kind, student_id: sid }); onDone(); } catch (e) { app.fail(e); } };
  return (
    <Modal title={kind === 'guru' ? 'Tambah guru / AJK' : 'Tambah ahli murid'} onClose={onClose} footer={<Btn kind="primary" onClick={go} disabled={!name.trim()}>Tambah</Btn>}>
      <Field label="Nama" hint={kind === 'murid' ? 'Taip untuk pilih daripada senarai murid anda, atau taip nama murid kelas lain.' : ''}><input className="inp" list="ahli-murid" value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
      {kind === 'murid' && <datalist id="ahli-murid">{students.map((s) => <option key={s.id} value={s.name}>{s.class_name}</option>)}</datalist>}
      <Field label="Jawatan"><input className="inp" list="jaw" value={pos} onChange={(e) => setPos(e.target.value)} /></Field>
      <datalist id="jaw">{['Pengerusi', 'Naib Pengerusi', 'Setiausaha', 'Bendahari', 'AJK', 'Ahli', 'Penasihat'].map((x) => <option key={x} value={x} />)}</datalist>
    </Modal>
  );
}

function ActModal({ role, onClose, onDone }) {
  const app = useApp();
  const [f, setF] = useState({ title: '', date: todayIso(), place: '', note: '', remind: true });
  const go = async () => { try { await api('roles.addActivity', { role_id: role.id, ...f }); onDone(); } catch (e) { app.fail(e); } };
  return (
    <Modal title="Aktiviti baharu" onClose={onClose} footer={<Btn kind="primary" onClick={go} disabled={!f.title.trim()}>Simpan</Btn>}>
      <Field label="Tajuk"><input className="inp" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} autoFocus /></Field>
      <div className="grid g2" style={{ gap: 10 }}><Field label="Tarikh"><input className="inp" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field><Field label="Tempat"><input className="inp" value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} /></Field></div>
      <Field label="Catatan"><input className="inp" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
      <label className="check"><input type="checkbox" checked={f.remind} onChange={(e) => setF({ ...f, remind: e.target.checked })} />Masukkan ke Jadual & ingatkan sehari sebelum</label>
    </Modal>
  );
}
