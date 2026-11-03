import React, { useState } from 'react';
import { api, sys, Btn, Card, Empty, Field, Modal, Page, Seg, useApp, useData, fmtDate, fmtTime, monShort, todayIso, Loading } from '../ui';

const DAYN = [[1, 'Isnin'], [2, 'Selasa'], [3, 'Rabu'], [4, 'Khamis'], [5, 'Jumaat']];
const TYPES = ['Mesyuarat', 'Tarikh akhir', 'Peperiksaan', 'Aktiviti murid', 'Peribadi'];
const REM = [[0, 'Pada hari acara'], [1, '1 hari sebelum'], [3, '3 hari sebelum'], [7, '1 minggu sebelum'], [-1, 'Tiada peringatan']];
const COLORS = ['#141414', '#C9A227', '#FFFFFF', '#2F6FB3', '#2E8B57', '#B4432F', '#7A6118'];

export default function Jadual() {
  const app = useApp();
  const tt = useData(() => api('timetable.get'), []);
  const subjects = useData(() => api('subjects.list'), []);
  const classes = useData(() => api('classes.list'), []);
  const events = useData(() => api('events.list', { from: todayIso() }), []);
  const [slot, setSlot] = useState(null);
  const [subj, setSubj] = useState(null);
  const [ev, setEv] = useState(null);
  const [print, setPrint] = useState(false);
  if (!tt.data || !subjects.data || !classes.data) return <Loading />;
  const { periods, slots } = tt.data;
  const at = (d, p) => slots.find((s) => s.day === d && s.period === p);
  const teaching = slots.filter((s) => s.subject_id).length;
  const cell = (s, p) => {
    if (p.rehat && !s) return { bg: 'var(--bg)', fg: 'var(--mut)', bd: '0', t: 'Rehat', c: `${p.t}–${p.e}` };
    if (!s) return { bg: 'var(--surface)', fg: 'var(--mut-2)', bd: '1px dashed var(--input)', t: '—', c: 'Kosong' };
    if (!s.subject_id) return { bg: 'var(--line)', fg: 'var(--ink)', bd: '0', t: s.label, c: '' };
    const light = (s.color || '').toUpperCase() === '#FFFFFF';
    const dark = ['#141414', '#2F6FB3', '#2E8B57', '#B4432F', '#7A6118'].includes((s.color || '').toUpperCase());
    return { bg: s.color, fg: dark ? '#fff' : '#141414', bd: light ? '2px solid #141414' : '0', t: s.subject, c: s.class_name || '' };
  };
  return (
    <Page title="Jadual Peribadi & Mata Pelajaran" crumb={`${teaching} waktu mengajar seminggu · klik petak untuk ubah`}
      actions={<><Btn icon="print" onClick={() => setPrint(true)}>Cetak Jadual</Btn><Btn kind="primary" icon="plus" onClick={() => setEv({})}>Tambah Acara</Btn></>}>
      <Card title="Jadual Waktu Mingguan" pad={false} actions={<div className="row" style={{ fontSize: 12.5 }}>{subjects.data.map((s) => <span key={s.id} className="row" style={{ gap: 6 }}><span style={{ width: 13, height: 13, borderRadius: 3, background: s.color, border: s.color.toUpperCase() === '#FFFFFF' ? '2px solid #141414' : 0 }} />{s.name}</span>)}</div>}>
        <div className="tw" style={{ padding: "14px 18px 18px" }}>
          <div style={{ minWidth: 900, display: 'grid', gridTemplateColumns: `90px repeat(${periods.length}, minmax(0,1fr))`, gap: 8 }}>
            <span />
            {periods.map((p, i) => <div key={i} className="col" style={{ gap: 0, padding: '2px 4px' }}><b style={{ fontSize: 12 }}>{p.n}</b><span className="mono" style={{ fontSize: 11, color: 'var(--mut)' }}>{p.t}</span></div>)}
            {DAYN.map(([d, n]) => (
              <React.Fragment key={d}>
                <div style={{ display: 'flex', alignItems: 'center', fontWeight: 700, color: d === new Date().getDay() ? 'var(--link)' : undefined }}>{n}</div>
                {periods.map((p, i) => { const s = at(d, i); const c = cell(s, p); return (
                  <button key={i} onClick={() => setSlot({ day: d, period: i, s, p })} style={{ minHeight: 66, borderRadius: 8, padding: 9, textAlign: 'left', background: c.bg, color: c.fg, border: c.bd, cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }} aria-label={`${n} ${p.n}: ${c.t}`}>
                    <b style={{ fontSize: 13 }}>{c.t}</b><span style={{ fontSize: 11.5, opacity: 0.85 }}>{c.c}</span>
                  </button>); })}
              </React.Fragment>
            ))}
          </div>
        </div>
      </Card>
      <div className="grid g2">
        <Card title="Mata Pelajaran Diajar" pad={false} actions={<Btn size="sm" icon="plus" onClick={() => setSubj({})}>Subjek</Btn>}>
          {subjects.data.length ? subjects.data.map((s) => (
            <button key={s.id} onClick={() => setSubj(s)} className="row" style={{ width: '100%', padding: '12px 18px', border: 0, borderTop: '1px solid var(--line-3)', background: 'transparent', textAlign: 'left', cursor: 'pointer', flexWrap: 'nowrap' }}>
              <span style={{ width: 38, height: 38, borderRadius: 8, background: s.color, color: ['#141414', '#2F6FB3', '#2E8B57', '#B4432F', '#7A6118'].includes(s.color.toUpperCase()) ? '#fff' : '#141414', border: s.color.toUpperCase() === '#FFFFFF' ? '2px solid #141414' : 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700 }}>{s.code}</span>
              <span className="col" style={{ flex: 1, gap: 2 }}><b>{s.name}</b><span style={{ fontSize: 12, color: 'var(--mut)' }}>{s.classes || 'Belum ditetapkan kelas'}</span></span>
              <span className="mono" style={{ fontSize: 13 }}>{s.periods} waktu/mg</span>
            </button>
          )) : <Empty title="Belum ada subjek" action={<Btn size="sm" onClick={() => setSubj({})}>Tambah subjek</Btn>} />}
        </Card>
        <Card title="Acara & Peringatan Peribadi" pad={false} actions={<Btn size="sm" icon="plus" onClick={() => setEv({})}>Acara</Btn>}>
          {!events.data ? <Loading /> : events.data.length ? events.data.map((e) => (
            <button key={e.id} onClick={() => setEv(e)} className="row" style={{ width: '100%', padding: '11px 18px', border: 0, borderTop: '1px solid var(--line-3)', background: 'transparent', textAlign: 'left', cursor: 'pointer', flexWrap: 'nowrap', opacity: e.done ? 0.5 : 1 }}>
              <div style={{ width: 50, flex: '0 0 50px', borderRadius: 8, background: 'var(--side)', color: '#fff', textAlign: 'center', padding: '5px 0' }}><div style={{ fontSize: 10.5, color: 'var(--gold)', fontWeight: 700 }}>{monShort(e.date)}</div><div className="mono" style={{ fontSize: 18, fontWeight: 600 }}>{e.date.slice(8)}</div></div>
              <span className="col" style={{ flex: 1, gap: 2 }}><b style={{ textDecoration: e.done ? 'line-through' : 'none' }}>{e.title}</b><span style={{ fontSize: 12, color: 'var(--mut)' }}>{[fmtDate(e.date, { day: true }).split(',')[0], e.all_day ? 'Sepanjang hari' : fmtTime(e.time), e.location, e.repeat === 'week' ? 'setiap minggu' : e.repeat === 'month' ? 'setiap bulan' : null].filter(Boolean).join(' · ')}</span></span>
              <span className="badge mute">{e.type}</span>
            </button>
          )) : <Empty title="Tiada acara akan datang" action={<Btn size="sm" onClick={() => setEv({})}>Tambah acara</Btn>} />}
        </Card>
      </div>
      {slot && <SlotModal slot={slot} subjects={subjects.data} classes={classes.data} onClose={() => setSlot(null)} onSaved={() => { tt.reload(); subjects.reload(); }} />}
      {subj && <SubjectModal s={subj} classes={classes.data} onClose={() => setSubj(null)} onSaved={() => { subjects.reload(); tt.reload(); }} />}
      {ev && <EventModal e={ev} onClose={() => setEv(null)} onSaved={() => { events.reload(); app.toast('Acara disimpan. Peringatan akan dipaparkan mengikut tetapan.'); }} />}
      {print && <PrintTT periods={periods} at={at} cell={cell} onClose={() => setPrint(false)} />}
    </Page>
  );
}

function SlotModal({ slot, subjects, classes, onClose, onSaved }) {
  const app = useApp();
  const [mode, setMode] = useState(slot.s && !slot.s.subject_id ? 'label' : 'subject');
  const [sid, setSid] = useState(slot.s?.subject_id || (subjects[0] && subjects[0].id) || '');
  const [cid, setCid] = useState(slot.s?.class_id || '');
  const [label, setLabel] = useState(slot.s?.label || '');
  const save = async (clear) => {
    try {
      await api('timetable.set', clear ? { day: slot.day, period: slot.period } : mode === 'subject' ? { day: slot.day, period: slot.period, subject_id: Number(sid), class_id: cid ? Number(cid) : null } : { day: slot.day, period: slot.period, label });
      onSaved(); onClose();
    } catch (e) { app.fail(e); }
  };
  return (
    <Modal title={`${DAYN.find((d) => d[0] === slot.day)[1]} · ${slot.p.n}`} sub={`${slot.p.t}${slot.p.e ? ' – ' + slot.p.e : ''}`} onClose={onClose}
      footer={<><Btn kind="danger" onClick={() => save(true)}>Kosongkan</Btn><Btn kind="primary" onClick={() => save(false)} disabled={mode === 'subject' ? !sid : !label.trim()}>Simpan</Btn></>}>
      <Seg value={mode} onChange={setMode} options={[{ value: 'subject', label: 'Waktu mengajar' }, { value: 'label', label: 'Tugas lain' }]} />
      {mode === 'subject' ? <>
        {!subjects.length && <div className="note warn">Tambah subjek dahulu di kad "Mata Pelajaran Diajar".</div>}
        <Field label="Subjek"><select className="inp" value={sid} onChange={(e) => setSid(e.target.value)}>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        <Field label="Kelas"><select className="inp" value={cid} onChange={(e) => setCid(e.target.value)}><option value="">—</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
      </> : <Field label="Label" hint="Contoh: Perhimpunan, Relief, Kokurikulum, Mesyuarat"><input className="inp" value={label} onChange={(e) => setLabel(e.target.value)} /></Field>}
    </Modal>
  );
}

function SubjectModal({ s, classes, onClose, onSaved }) {
  const app = useApp();
  const [f, setF] = useState({ name: s.name || '', code: s.code || '', color: s.color || '#141414' });
  const teach = useData(() => api('teaching.list'), []);
  const [sel, setSel] = useState(null);
  const chosen = sel || (teach.data ? teach.data.filter((t) => t.subject_id === s.id).map((t) => t.class_id) : []);
  const save = async () => {
    try { if (s.id) await api('subjects.update', { id: s.id, ...f, class_ids: chosen }); else await api('subjects.add', { ...f, class_ids: chosen }); onSaved(); onClose(); } catch (e) { app.fail(e); }
  };
  return (
    <Modal title={s.id ? 'Kemas kini subjek' : 'Subjek baharu'} onClose={onClose}
      footer={<>{s.id ? <Btn kind="danger" onClick={async () => { if (confirm('Padam subjek ini?')) { await api('subjects.remove', { id: s.id }); onSaved(); onClose(); } }}>Padam</Btn> : <span />}<Btn kind="primary" onClick={save} disabled={!f.name.trim()}>Simpan</Btn></>}>
      <div className="grid g2" style={{ gap: 12 }}>
        <Field label="Nama subjek"><input className="inp" autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Kod ringkas"><input className="inp" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase().slice(0, 4) })} placeholder="cth. SN" /></Field>
      </div>
      <div className="col" style={{ gap: 6 }}><span className="lbl">Warna</span><div className="row">{COLORS.map((c) => <button key={c} aria-label={`Warna ${c}`} aria-pressed={f.color === c} onClick={() => setF({ ...f, color: c })} style={{ width: 34, height: 34, borderRadius: 8, background: c, border: f.color === c ? '3px solid var(--gold)' : '1px solid var(--input)', cursor: 'pointer' }} />)}</div></div>
      <div className="col" style={{ gap: 6 }}><span className="lbl">Kelas yang diajar</span><div className="row" style={{ gap: 6 }}>{classes.map((c) => <button key={c.id} className={`chip ${chosen.includes(c.id) ? 'on' : ''}`} onClick={() => setSel(chosen.includes(c.id) ? chosen.filter((x) => x !== c.id) : [...chosen, c.id])}>{c.name}</button>)}</div></div>
    </Modal>
  );
}

export function EventModal({ e, onClose, onSaved }) {
  const app = useApp();
  const [f, setF] = useState({ title: '', type: 'Mesyuarat', date: todayIso(), time: '14:30', all_day: false, location: '', remind_days: 1, repeat: 'none', show_dash: true, note: '', ...e });
  const [err, setErr] = useState(false);
  const set = (k, v) => setF({ ...f, [k]: v });
  const save = async () => {
    if (!f.title.trim()) { setErr(true); return; }
    try { if (e.id) await api('events.update', { ...f, id: e.id }); else await api('events.add', f); onSaved(); onClose(); } catch (x) { app.fail(x); }
  };
  const summary = `${f.title.trim() || 'Acara baharu'} · ${fmtDate(f.date, { day: true }).split(',')[0]} · ${f.all_day ? 'Sepanjang hari' : fmtTime(f.time)}${f.location ? ' · ' + f.location : ''}${f.remind_days >= 0 ? ' · Peringatan ' + REM.find((r) => r[0] === Number(f.remind_days))[1].toLowerCase() : ''}`;
  return (
    <Modal title={e.id ? 'Kemas kini acara' : 'Tambah Acara'} sub="Acara & peringatan peribadi · disimpan dalam komputer ini" onClose={onClose}
      footer={<><span style={{ fontSize: 12, color: 'var(--mut)', flex: 1 }}>{summary}</span><div className="row">{e.id && <Btn kind="danger" onClick={async () => { await api('events.remove', { id: e.id }); onSaved(); onClose(); }}>Padam</Btn>}{e.id && <Btn onClick={async () => { await api('events.update', { id: e.id, done: !f.done }); onSaved(); onClose(); }}>{f.done ? 'Tanda belum selesai' : 'Tanda selesai'}</Btn>}<Btn kind="primary" onClick={save}>Simpan Acara</Btn></div></>}>
      <Field label="Tajuk acara *" error={err && !f.title.trim() ? 'Sila isi tajuk acara.' : null}><input className={`inp ${err && !f.title.trim() ? 'err' : ''}`} autoFocus value={f.title} onChange={(x) => { set('title', x.target.value); setErr(false); }} placeholder="cth. Mesyuarat Panitia Sains" /></Field>
      <div className="col" style={{ gap: 6 }}><span className="lbl">Jenis</span><div className="row" style={{ gap: 6 }}>{TYPES.map((t) => <button key={t} className={`chip ${f.type === t ? 'on' : ''}`} onClick={() => set('type', t)}>{t}</button>)}</div></div>
      <div className="grid g2" style={{ gap: 12 }}>
        <Field label="Tarikh *"><input className="inp" type="date" value={f.date} onChange={(x) => set('date', x.target.value)} /></Field>
        <Field label="Masa"><input className="inp" type="time" value={f.time || ''} disabled={f.all_day} onChange={(x) => set('time', x.target.value)} /></Field>
      </div>
      <label className="check"><input type="checkbox" checked={!!f.all_day} onChange={(x) => set('all_day', x.target.checked)} />Sepanjang hari / tarikh akhir (tiada masa)</label>
      <Field label="Lokasi"><input className="inp" value={f.location || ''} onChange={(x) => set('location', x.target.value)} placeholder="cth. Bilik Mesyuarat" /></Field>
      <div className="grid g2" style={{ gap: 12 }}>
        <Field label="Peringatan"><select className="inp" value={f.remind_days} onChange={(x) => set('remind_days', Number(x.target.value))}>{REM.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <Field label="Ulang"><select className="inp" value={f.repeat} onChange={(x) => set('repeat', x.target.value)}><option value="none">Tidak berulang</option><option value="week">Setiap minggu</option><option value="month">Setiap bulan</option></select></Field>
      </div>
      <label className="check"><input type="checkbox" checked={!!f.show_dash} onChange={(x) => set('show_dash', x.target.checked)} />Papar di Papan Pemuka</label>
      <Field label="Catatan"><textarea className="inp" rows={2} value={f.note || ''} onChange={(x) => set('note', x.target.value)} /></Field>
    </Modal>
  );
}

function PrintTT({ periods, at, cell, onClose }) {
  const app = useApp();
  return (
    <Modal wide title="Cetak Jadual" onClose={onClose} footer={<><Btn onClick={() => sys('pdf', { defaultPath: 'Jadual Waktu.pdf', landscape: true })}>Simpan PDF</Btn><Btn kind="primary" icon="print" onClick={() => sys('print')}>Cetak</Btn></>}>
      <div className="paper"><div className="sheet print-area" style={{ width: '100%', padding: 24 }}>
        <div className="row between"><b style={{ fontSize: 18 }}>Jadual Waktu · {app.profile?.nick}</b><span style={{ fontSize: 12 }}>{app.school} · Sesi {app.sessionYear}</span></div>
        <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 12, fontSize: 11 }}>
          <thead><tr><th style={{ border: '1px solid #141414', padding: 4 }}>Hari</th>{periods.map((p, i) => <th key={i} style={{ border: '1px solid #141414', padding: 4 }}>{p.n}<br />{p.t}</th>)}</tr></thead>
          <tbody>{DAYN.map(([d, n]) => <tr key={d}><td style={{ border: '1px solid #141414', padding: 6, fontWeight: 700 }}>{n}</td>{periods.map((p, i) => { const c = cell(at(d, i), p); return <td key={i} style={{ border: '1px solid #141414', padding: 6 }}><b>{c.t === '—' ? '' : c.t}</b><br />{c.c === 'Kosong' ? '' : c.c}</td>; })}</tr>)}</tbody>
        </table>
        <div style={{ fontSize: 9, color: '#888', marginTop: 8, textAlign: 'right' }}>Dijana oleh MyKlas · © 2026 MyKlas · Ts Abd Rahman</div>
      </div></div>
    </Modal>
  );
}
