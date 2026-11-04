import React, { useState } from 'react';
import { api, sys, SUBJECT_COLORS, fgFor, Btn, Card, Empty, Field, Modal, Page, Seg, useApp, useData, fmtDate, fmtTime, monShort, todayIso, Loading } from '../ui';

const HARI = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const TYPES = ['Mesyuarat', 'Tarikh akhir', 'Peperiksaan', 'Aktiviti murid', 'Peribadi'];
const REM = [[0, 'Pada hari acara'], [1, '1 hari sebelum'], [3, '3 hari sebelum'], [7, '1 minggu sebelum'], [-1, 'Tiada peringatan']];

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
  const [waktu, setWaktu] = useState(false);
  if (!tt.data || !subjects.data || !classes.data) return <Loading />;
  const { periods, slots, special, days } = tt.data;
  const DAYN = WEEK.filter((d) => days.includes(d)).map((d) => [d, HARI[d]]);
  const pf = (d) => (special[d] && special[d].length ? special[d] : periods);
  const cols = Math.max(periods.length, ...DAYN.map(([d]) => pf(d).length));
  const at = (d, p) => slots.find((s) => s.day === d && s.period === p);
  const teaching = slots.filter((s) => s.subject_id).length;
  const cell = (s, p) => {
    if (p.rehat && !s) return { bg: 'var(--bg)', fg: 'var(--mut)', bd: '0', t: 'Rehat', c: `${p.t}–${p.e}` };
    if (!s) return { bg: 'var(--surface)', fg: 'var(--mut-2)', bd: '1px dashed var(--input)', t: '—', c: 'Kosong' };
    if (!s.subject_id) return { bg: 'var(--line)', fg: 'var(--ink)', bd: '0', t: s.label, c: '' };
    return { bg: s.color, fg: fgFor(s.color), bd: '0', t: s.subject, c: s.class_name || '' };
  };
  return (
    <Page title="Jadual Peribadi & Mata Pelajaran" crumb={`${teaching} waktu mengajar seminggu · klik petak untuk ubah`}
      actions={<><Btn onClick={() => setWaktu(true)}>Tetapan Waktu</Btn><Btn icon="print" onClick={() => setPrint(true)}>Cetak Jadual</Btn><Btn kind="primary" icon="plus" onClick={() => setEv({})}>Tambah Acara</Btn></>}>
      <Card title="Jadual Waktu Mingguan" pad={false} actions={<div className="row" style={{ fontSize: 12.5 }}>{subjects.data.map((s) => <span key={s.id} className="row" style={{ gap: 6 }}><span style={{ width: 13, height: 13, borderRadius: 3, background: s.color }} />{s.name}</span>)}</div>}>
        <div className="tw" style={{ padding: "14px 18px 18px" }}>
          <div style={{ minWidth: 900, display: 'grid', gridTemplateColumns: `90px repeat(${cols}, minmax(0,1fr))`, gap: 8 }}>
            <span />
            {Array.from({ length: cols }, (_, i) => { const p = periods[i]; return <div key={i} className="col" style={{ gap: 0, padding: '2px 4px' }}><b style={{ fontSize: 12 }}>{p ? p.n : ''}</b><span className="mono" style={{ fontSize: 11, color: 'var(--mut)' }}>{p ? `${p.t}–${p.e}` : ''}</span></div>; })}
            {DAYN.map(([d, n]) => { const own = pf(d); const isSp = own !== periods; return (
              <React.Fragment key={d}>
                <div className="col" style={{ justifyContent: 'center', gap: 2, fontWeight: 700, color: d === new Date().getDay() ? 'var(--link)' : undefined }}>{n}{isSp && <span style={{ fontSize: 10.5, fontWeight: 600, color: 'var(--mut)' }}>waktu berbeza</span>}</div>
                {Array.from({ length: cols }, (_, i) => { const p = own[i]; if (!p) return <span key={i} />; const s = at(d, i); const c = cell(s, p); return (
                  <button key={i} onClick={() => setSlot({ day: d, period: i, s, p })} style={{ minHeight: 66, borderRadius: 8, padding: 9, textAlign: 'left', background: c.bg, color: c.fg, border: c.bd, cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }} aria-label={`${n} ${p.n} ${p.t}: ${c.t}`}>
                    <b style={{ fontSize: 13 }}>{c.t}</b><span style={{ fontSize: 11.5, opacity: 0.85 }}>{isSp && !p.rehat ? `${p.t} · ` : ''}{c.c}</span>
                  </button>); })}
              </React.Fragment>); })}
          </div>
        </div>
      </Card>
      <div className="grid g2">
        <Card title="Mata Pelajaran Diajar" pad={false} actions={<Btn size="sm" icon="plus" onClick={() => setSubj({})}>Subjek</Btn>}>
          {subjects.data.length ? subjects.data.map((s) => (
            <button key={s.id} onClick={() => setSubj(s)} className="row" style={{ width: '100%', padding: '12px 18px', border: 0, borderTop: '1px solid var(--line-3)', background: 'transparent', textAlign: 'left', cursor: 'pointer', flexWrap: 'nowrap' }}>
              <span style={{ width: 38, height: 38, borderRadius: 8, background: s.color, color: fgFor(s.color), display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700 }}>{s.code}</span>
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
      {subj && <SubjectModal s={subj} classes={classes.data} subjects={subjects.data} onClose={() => setSubj(null)} onSaved={() => { subjects.reload(); tt.reload(); }} />}
      {ev && <EventModal e={ev} onClose={() => setEv(null)} onSaved={() => { events.reload(); app.toast('Acara disimpan. Peringatan akan dipaparkan mengikut tetapan.'); }} />}
      {print && <PrintTT periods={periods} cols={cols} pf={pf} DAYN={DAYN} at={at} cell={cell} onClose={() => setPrint(false)} />}
      {waktu && <WaktuModal cfg={tt.data} onClose={() => setWaktu(false)} onSaved={() => { tt.reload(); app.refresh && app.refresh(); }} />}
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
    <Modal title={`${HARI[slot.day]} · ${slot.p.n}`} sub={`${slot.p.t}${slot.p.e ? ' – ' + slot.p.e : ''}`} onClose={onClose}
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

function SubjectModal({ s, classes, subjects = [], onClose, onSaved }) {
  const app = useApp();
  const others = subjects.filter((o) => o.id !== s.id);
  const firstFree = (SUBJECT_COLORS.find(([c]) => !others.some((o) => o.color.toUpperCase() === c)) || SUBJECT_COLORS[0])[0];
  const [f, setF] = useState({ name: s.name || '', code: s.code || '', color: s.color || firstFree });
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
      <div className="col" style={{ gap: 6 }}>
        <span className="lbl">Warna</span>
        <div className="row" style={{ gap: 8 }} role="radiogroup" aria-label="Warna subjek">{SUBJECT_COLORS.map(([c, n]) => {
          const on = f.color.toUpperCase() === c; const used = others.filter((o) => o.color.toUpperCase() === c).map((o) => o.name);
          return <button key={c} role="radio" aria-checked={on} aria-label={`${n}${used.length ? ` (digunakan: ${used.join(', ')})` : ''}`} title={`${n}${used.length ? ` · digunakan: ${used.join(', ')}` : ''}`} onClick={() => setF({ ...f, color: c })}
            style={{ position: 'relative', width: 36, height: 36, borderRadius: 8, background: c, color: fgFor(c), border: 0, outline: on ? '3px solid var(--gold)' : 'none', outlineOffset: 2, cursor: 'pointer', fontWeight: 700, fontSize: 15 }}>{on ? '✓' : used.length ? <span style={{ position: 'absolute', right: 3, bottom: 3, width: 7, height: 7, borderRadius: '50%', background: fgFor(c), opacity: 0.85 }} /> : ''}</button>;
        })}</div>
        <div className="row" style={{ gap: 10, fontSize: 12.5, color: 'var(--mut)' }}>
          <span style={{ padding: '6px 10px', borderRadius: 6, background: f.color, color: fgFor(f.color), fontWeight: 700 }}>{f.name || 'Pratonton'}{f.code ? ` · ${f.code}` : ''}</span>
          <span>{(SUBJECT_COLORS.find(([c]) => c === f.color.toUpperCase()) || [, 'Warna lama'])[1]}{others.some((o) => o.color.toUpperCase() === f.color.toUpperCase()) ? ' · sudah digunakan subjek lain' : ''}</span>
        </div>
      </div>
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

function PrintTT({ periods, cols, pf, DAYN, at, cell, onClose }) {
  const app = useApp();
  return (
    <Modal wide title="Cetak Jadual" onClose={onClose} footer={<><Btn onClick={() => sys('pdf', { defaultPath: 'Jadual Waktu.pdf', landscape: true })}>Simpan PDF</Btn><Btn kind="primary" icon="print" onClick={() => sys('print')}>Cetak</Btn></>}>
      <div className="paper"><div className="sheet print-area" style={{ width: '100%', padding: 24 }}>
        <div className="row between"><b style={{ fontSize: 18 }}>Jadual Waktu · {app.profile?.nick}</b><span style={{ fontSize: 12 }}>{app.school} · Sesi {app.sessionYear}</span></div>
        <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 12, fontSize: 11 }}>
          <thead><tr><th style={{ border: '1px solid #141414', padding: 4 }}>Hari</th>{Array.from({ length: cols }, (_, i) => <th key={i} style={{ border: '1px solid #141414', padding: 4 }}>{periods[i] ? <>{periods[i].n}<br />{periods[i].t}–{periods[i].e}</> : ''}</th>)}</tr></thead>
          <tbody>{DAYN.map(([d, n]) => { const own = pf(d); const isSp = own !== periods; return <tr key={d}><td style={{ border: '1px solid #141414', padding: 6, fontWeight: 700 }}>{n}</td>{Array.from({ length: cols }, (_, i) => { const p = own[i]; if (!p) return <td key={i} style={{ border: '1px solid #141414', background: '#eee' }} />; const c = cell(at(d, i), p); return <td key={i} style={{ border: '1px solid #141414', padding: 6 }}><b>{c.t === '—' ? '' : c.t}</b><br />{c.c === 'Kosong' ? '' : c.c}{isSp ? <div style={{ fontSize: 9 }}>{p.t}–{p.e}</div> : null}</td>; })}</tr>; })}</tbody>
        </table>
        <div style={{ fontSize: 9, color: '#888', marginTop: 8, textAlign: 'right' }}>Dijana oleh MyKlas · © 2026 MyKlas · Ts Abd Rahman</div>
      </div></div>
    </Modal>
  );
}

// ---------- Tetapan waktu persekolahan ----------
const toM = (t) => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + m; };
const toT = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
let kseq = 0; const newK = () => `n${Date.now().toString(36)}${(kseq++).toString(36)}`;
function renumber(list) { let n = 0; return list.map((p) => (p.rehat ? p : { ...p, n: `Waktu ${++n}` })); }
function problems(list) {
  return list.map((p, i) => {
    if (!p.n.trim()) return 'Nama kosong';
    if (!/^\d\d:\d\d$/.test(p.t) || !/^\d\d:\d\d$/.test(p.e)) return 'Masa tidak lengkap';
    if (toM(p.e) <= toM(p.t)) return 'Tamat mesti selepas mula';
    if (i && toM(p.t) < toM(list[i - 1].e)) return `Bertindih dengan ${list[i - 1].n}`;
    return null;
  });
}

function WaktuModal({ cfg, onClose, onSaved }) {
  const app = useApp();
  const [days, setDays] = useState(cfg.days);
  const [base, setBase] = useState(cfg.periods);
  const [special, setSpecial] = useState(cfg.special || {});
  const [tab, setTab] = useState('base'); // 'base' atau nombor hari
  const [gen, setGen] = useState(false);
  const [busy, setBusy] = useState(false);
  const list = tab === 'base' ? base : special[tab] || [];
  const setList = (l) => (tab === 'base' ? setBase(l) : setSpecial({ ...special, [tab]: l }));
  const probs = problems(list);
  const allProbs = [problems(base), ...Object.entries(special).filter(([d]) => days.includes(Number(d))).map(([, l]) => problems(l))].flat().filter(Boolean).length;
  const up = (i, patch) => setList(list.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  const add = () => { const last = list[list.length - 1]; const dur = last ? Math.max(10, toM(last.e) - toM(last.t)) : 30; const t = last ? toM(last.e) : 450; setList(renumber([...list, { k: newK(), n: '', t: toT(t), e: toT(t + (last && last.rehat ? 30 : dur)), rehat: false }])); };
  const shiftFrom = (i, delta) => setList(list.map((p, j) => (j >= i ? { ...p, t: toT(toM(p.t) + delta), e: toT(toM(p.e) + delta) } : p)));
  const toggleDay = (d) => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d]);
  const save = async () => {
    setBusy(true);
    const payload = { days, periods: base, special: Object.fromEntries(Object.entries(special).filter(([d, l]) => days.includes(Number(d)) && l.length)) };
    try {
      const dry = await api('timetable.config', { ...payload, dryRun: true });
      if (dry.removed && !confirm(`${dry.removed} petak jadual yang sudah diisi tiada lagi dalam tetapan baharu dan akan dikosongkan. Teruskan?`)) { setBusy(false); return; }
      await api('timetable.config', payload);
      app.toast(`Tetapan waktu disimpan${dry.moved ? ` · ${dry.moved} petak dialihkan mengikut waktu baharu` : ''}`);
      onSaved(); onClose();
    } catch (e) { app.fail(e); }
    setBusy(false);
  };
  const spDays = WEEK.filter((d) => days.includes(d));
  return (
    <Modal wide title="Tetapan Waktu Persekolahan" sub="Masa setiap waktu digunakan untuk jadual, kad Hari Ini dan peringatan waktu mengajar" onClose={onClose}
      footer={<><span style={{ fontSize: 13, color: allProbs ? 'var(--danger)' : 'var(--mut)' }}>{allProbs ? `${allProbs} masalah perlu dibetulkan` : 'Subjek dalam jadual kekal di waktu yang sama'}</span><Btn kind="primary" disabled={busy || !!allProbs || !days.length} onClick={save}>{busy ? '…' : 'Simpan'}</Btn></>}>
      <div className="col" style={{ gap: 6 }}>
        <span className="lbl">Hari persekolahan</span>
        <div className="row" style={{ gap: 6 }}>{WEEK.map((d) => <button key={d} className={`chip ${days.includes(d) ? 'on' : ''}`} aria-pressed={days.includes(d)} onClick={() => toggleDay(d)}>{HARI[d]}</button>)}</div>
        <div className="row" style={{ gap: 6, fontSize: 12.5 }}>
          <span style={{ color: 'var(--mut)' }}>Pantas:</span>
          <button className="chip" onClick={() => setDays([1, 2, 3, 4, 5])}>Isnin – Jumaat</button>
          <button className="chip" onClick={() => setDays([0, 1, 2, 3, 4])}>Ahad – Khamis (Kedah, Kelantan, Terengganu)</button>
        </div>
      </div>

      <div className="col" style={{ gap: 6 }}>
        <span className="lbl">Waktu</span>
        <div className="row" style={{ gap: 6 }}>
          <button className={`chip ${tab === 'base' ? 'on' : ''}`} onClick={() => setTab('base')}>Semua hari{Object.keys(special).some((d) => days.includes(Number(d)) && special[d].length) ? ' (lain)' : ''}</button>
          {spDays.map((d) => (special[d] && special[d].length) ? <button key={d} className={`chip ${tab === d ? 'on' : ''}`} onClick={() => setTab(d)}>{HARI[d]}</button> : null)}
          <select className="inp" style={{ width: 'auto', minHeight: 32, fontSize: 13 }} value="" onChange={(e) => { const d = Number(e.target.value); setSpecial({ ...special, [d]: base.map((p) => ({ ...p })) }); setTab(d); }} aria-label="Tambah hari dengan waktu berbeza">
            <option value="">+ Hari dengan waktu berbeza…</option>
            {spDays.filter((d) => !(special[d] && special[d].length)).map((d) => <option key={d} value={d}>{HARI[d]}</option>)}
          </select>
        </div>
        {tab !== 'base' && <div className="note row between" style={{ flexWrap: 'wrap' }}><span>Waktu khas untuk <b>{HARI[tab]}</b> sahaja (cth. Jumaat yang lebih pendek). Hari lain guna "Semua hari".</span><Btn size="sm" kind="ghost" onClick={() => { const n = { ...special }; delete n[tab]; setSpecial(n); setTab('base'); }}>Guna waktu biasa untuk {HARI[tab]}</Btn></div>}
      </div>

      <div className="row between" style={{ flexWrap: 'wrap', gap: 8 }}>
        <span style={{ fontSize: 13, color: 'var(--mut)' }}>{list.filter((p) => !p.rehat).length} waktu · {list.filter((p) => p.rehat).length} rehat{list.length ? ` · ${list[0].t} – ${list[list.length - 1].e}` : ''}</span>
        <div className="row" style={{ gap: 6 }}><Btn size="sm" onClick={() => setGen(!gen)}>{gen ? 'Tutup' : 'Jana automatik'}</Btn><Btn size="sm" onClick={() => setList(renumber(list))}>Nombor semula</Btn></div>
      </div>
      {gen && <Generator list={list} onApply={(l) => { setList(l); setGen(false); }} />}

      <div className="tw"><table className="t" style={{ minWidth: 640 }}>
        <thead><tr><th style={{ width: 34 }}>#</th><th>Nama</th><th style={{ width: 120 }}>Mula</th><th style={{ width: 120 }}>Tamat</th><th style={{ width: 60 }}>Minit</th><th style={{ width: 70 }}>Rehat</th><th style={{ width: 110 }} /></tr></thead>
        <tbody>{list.map((p, i) => (
          <tr key={p.k} style={{ background: p.rehat ? 'var(--bg)' : undefined }}>
            <td className="mono">{i + 1}</td>
            <td><input className="inp" style={{ minHeight: 34 }} value={p.n} onChange={(e) => up(i, { n: e.target.value })} aria-label={`Nama waktu ${i + 1}`} />{probs[i] && <div style={{ color: 'var(--danger)', fontSize: 12, marginTop: 3 }}>{probs[i]}</div>}</td>
            <td><input className="inp mono" type="time" style={{ minHeight: 34 }} value={p.t} onChange={(e) => up(i, { t: e.target.value })} aria-label={`Mula ${p.n}`} /></td>
            <td><input className="inp mono" type="time" style={{ minHeight: 34 }} value={p.e} onChange={(e) => up(i, { e: e.target.value })} aria-label={`Tamat ${p.n}`} /></td>
            <td className="mono">{toM(p.e) - toM(p.t) > 0 ? toM(p.e) - toM(p.t) : '—'}</td>
            <td><input type="checkbox" checked={p.rehat} onChange={(e) => up(i, { rehat: e.target.checked, n: e.target.checked ? 'Rehat' : p.n === 'Rehat' ? '' : p.n })} aria-label={`${p.n} ialah rehat`} /></td>
            <td><div className="row" style={{ gap: 2, flexWrap: 'nowrap' }}>
              <Btn size="sm" kind="ghost" title="Anjak waktu ini & seterusnya 5 minit lebih awal" onClick={() => shiftFrom(i, -5)} aria-label="Anjak 5 minit awal">−5</Btn>
              <Btn size="sm" kind="ghost" title="Anjak waktu ini & seterusnya 5 minit lewat" onClick={() => shiftFrom(i, 5)} aria-label="Anjak 5 minit lewat">+5</Btn>
              <Btn size="sm" kind="ghost" onClick={() => setList(list.filter((_, j) => j !== i))} aria-label={`Buang ${p.n}`} disabled={list.length <= 1}>×</Btn>
            </div></td>
          </tr>))}</tbody>
      </table></div>
      <div className="row" style={{ gap: 6 }}>
        <Btn size="sm" icon="plus" onClick={add}>Tambah waktu</Btn>
        <Btn size="sm" onClick={() => { const last = list[list.length - 1]; const t = last ? toM(last.e) : 600; setList([...list, { k: newK(), n: 'Rehat', t: toT(t), e: toT(t + 30), rehat: true }]); }}>Tambah rehat</Btn>
      </div>
      <span style={{ fontSize: 12.5, color: 'var(--mut)' }}>Butang −5 / +5 menganjak waktu itu <b>dan semua waktu selepasnya</b> — mudah bila sekolah menukar masa mula.</span>
    </Modal>
  );
}

function Generator({ list, onApply }) {
  const [g, setG] = useState({ start: list[0] ? list[0].t : '07:30', dur: 30, n: 8, rehatAfter: 4, rehatDur: 30, rehat2After: 0, rehat2Dur: 20 });
  const set = (k) => (e) => setG({ ...g, [k]: e.target.type === 'time' ? e.target.value : Number(e.target.value) });
  const make = () => {
    // Guna semula kunci sedia ada (waktu ke-n ↔ waktu ke-n, rehat ↔ rehat) supaya subjek dalam jadual kekal.
    const oldW = list.filter((p) => !p.rehat); const oldR = list.filter((p) => p.rehat);
    const out = []; let t = toM(g.start); let r = 0;
    for (let i = 1; i <= g.n; i++) {
      out.push({ k: oldW[i - 1] ? oldW[i - 1].k : newK(), n: `Waktu ${i}`, t: toT(t), e: toT(t + g.dur), rehat: false }); t += g.dur;
      for (const [after, dur] of [[g.rehatAfter, g.rehatDur], [g.rehat2After, g.rehat2Dur]]) if (after === i && i < g.n && dur > 0) { out.push({ k: oldR[r] ? oldR[r].k : newK(), n: 'Rehat', t: toT(t), e: toT(t + dur), rehat: true }); r++; t += dur; }
    }
    onApply(out);
  };
  const endM = toM(g.start) + g.n * g.dur + (g.rehatAfter > 0 && g.rehatAfter < g.n ? g.rehatDur : 0) + (g.rehat2After > 0 && g.rehat2After < g.n ? g.rehat2Dur : 0);
  return (
    <div className="card" style={{ padding: 14, background: 'var(--gold-tt)' }}>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', gap: 10 }}>
        <Field label="Masa mula"><input className="inp mono" type="time" value={g.start} onChange={set('start')} /></Field>
        <Field label="Minit setiap waktu"><select className="inp" value={g.dur} onChange={set('dur')}>{[30, 35, 40, 45, 60].map((m) => <option key={m} value={m}>{m} minit</option>)}</select></Field>
        <Field label="Bilangan waktu"><input className="inp mono" type="number" min="1" max="14" value={g.n} onChange={set('n')} /></Field>
        <Field label="Rehat selepas waktu"><input className="inp mono" type="number" min="0" max="14" value={g.rehatAfter} onChange={set('rehatAfter')} /></Field>
        <Field label="Minit rehat"><input className="inp mono" type="number" min="0" max="90" value={g.rehatDur} onChange={set('rehatDur')} /></Field>
        <Field label="Rehat ke-2 selepas" hint="0 = tiada"><input className="inp mono" type="number" min="0" max="14" value={g.rehat2After} onChange={set('rehat2After')} /></Field>
      </div>
      <div className="row between" style={{ marginTop: 10 }}><span style={{ fontSize: 13 }}>Tamat sesi: <b className="mono">{toT(endM)}</b></span><Btn kind="primary" size="sm" onClick={make}>Jana senarai waktu</Btn></div>
    </div>
  );
}
