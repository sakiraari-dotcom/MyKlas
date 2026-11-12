import React, { useEffect, useState } from 'react';
import { api, sys, Btn, Card, Field, Page, Seg, useApp, useData, Loading, ErrorBox, fmtDate, fmtTime, PhotoSlots } from '../ui';
import logoLight from '../assets/logo-light.svg';

const ST = { h: 'Hadir', t: 'Tidak hadir (bersebab)', x: 'Tidak hadir' };

export default function MinitEdit({ params, query }) {
  const app = useApp();
  const isNew = params.id === 'baru';
  const roles = useData(() => api('roles.list'), []);
  const src = useData(() => (isNew ? api('minutes.new', { role_id: query.role ? Number(query.role) : null }) : api('minutes.get', { id: Number(params.id) })), [params.id, query.role]);
  const [m, setM] = useState(null);
  useEffect(() => { if (src.data) setM(src.data); }, [src.data]);
  if (src.error) return <Page title="Minit"><ErrorBox error={src.error} onRetry={src.reload} /></Page>;
  if (!m) return <Loading />;
  const d = m.data;
  const setTop = (k) => (e) => setM({ ...m, [k]: e.target.value });
  const setD = (k, v) => setM({ ...m, data: { ...d, [k]: v } });
  const upList = (k, i, patch) => setD(k, d[k].map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const save = async (status) => {
    try { const r = await api('minutes.save', { ...m, status: status || m.status || 'Draf' }); app.toast(status === 'Muktamad' ? 'Minit dimuktamadkan' : 'Minit disimpan'); if (isNew) window.location.hash = `/minit/${r.id}`; else { setM({ ...m, status: status || m.status }); } } catch (e) { app.fail(e); }
  };
  const present = d.attendees.filter((a) => a.status === 'h');
  const absent = d.attendees.filter((a) => a.status !== 'h');
  const role = (roles.data || []).find((r) => r.id === m.role_id);
  return (
    <Page title={isNew ? 'Minit baharu' : m.title} crumb={`${role ? role.name : 'Mesyuarat umum'} · Bil. ${m.bil}${m.status ? ` · ${m.status}` : ''}`} back="#/minit"
      actions={<><Btn onClick={() => save()}>Simpan draf</Btn><Btn onClick={() => save('Muktamad')}>Muktamadkan</Btn><Btn onClick={() => sys('pdf', { defaultPath: `Minit ${m.title} Bil ${m.bil.replace('/', '-')}.pdf` })}>PDF</Btn><Btn kind="primary" icon="print" onClick={() => sys('print')}>Cetak</Btn></>}>
      {m.fromEvent && isNew && <div className="note">Tarikh, masa dan tempat diambil daripada acara <b>{m.fromEvent}</b> dalam Jadual.</div>}
      <div className="grid" style={{ gridTemplateColumns: 'minmax(340px,460px) minmax(0,1fr)', alignItems: 'start' }}>
        <div className="col" style={{ gap: 16 }}>
          <Card title="Butiran mesyuarat"><div className="col" style={{ gap: 10 }}>
            <Field label="Tugasan"><select className="inp" value={m.role_id || ''} onChange={(e) => setM({ ...m, role_id: e.target.value ? Number(e.target.value) : null })}><option value="">— Mesyuarat umum —</option>{(roles.data || []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
            <Field label="Tajuk"><input className="inp" value={m.title} onChange={setTop('title')} /></Field>
            <div className="grid g2" style={{ gap: 10 }}>
              <Field label="Bil."><input className="inp mono" value={m.bil} onChange={setTop('bil')} /></Field>
              <Field label="Tarikh"><input className="inp" type="date" value={m.date} onChange={setTop('date')} /></Field>
              <Field label="Masa"><input className="inp" type="time" value={m.time || ''} onChange={setTop('time')} /></Field>
              <Field label="Tempat"><input className="inp" value={m.place || ''} onChange={setTop('place')} /></Field>
            </div>
          </div></Card>
          <Card title={`Kehadiran · ${present.length}/${d.attendees.length}`} actions={<Btn size="sm" onClick={() => setD('attendees', [...d.attendees, { name: '', role: 'Ahli', status: 'h' }])}>+ Ahli</Btn>}>
            <div className="col" style={{ gap: 6 }}>{d.attendees.map((a, i) => <div key={i} className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
              <input className="inp" style={{ flex: 2, minHeight: 34 }} value={a.name} onChange={(e) => upList('attendees', i, { name: e.target.value })} placeholder="Nama" aria-label="Nama ahli" />
              <input className="inp" style={{ flex: 1, minHeight: 34 }} value={a.role} onChange={(e) => upList('attendees', i, { role: e.target.value })} aria-label="Jawatan" />
              <select className="inp" style={{ width: 92, minHeight: 34 }} value={a.status} onChange={(e) => upList('attendees', i, { status: e.target.value })} aria-label="Status"><option value="h">Hadir</option><option value="t">Bersebab</option><option value="x">Tidak</option></select>
              <Btn size="sm" kind="ghost" onClick={() => setD('attendees', d.attendees.filter((_, j) => j !== i))} aria-label="Buang">×</Btn></div>)}</div>
          </Card>
          <Card title="1. Ucapan alu-aluan & 2. Pengesahan minit lalu"><div className="col" style={{ gap: 10 }}>
            <Field label="Ucapan pengerusi"><textarea className="inp" rows={3} value={d.opening} onChange={(e) => setD('opening', e.target.value)} /></Field>
            <div className="grid g2" style={{ gap: 10 }}><Field label="Dicadangkan oleh"><input className="inp" value={d.confirmBy} onChange={(e) => setD('confirmBy', e.target.value)} /></Field><Field label="Disokong oleh"><input className="inp" value={d.secondBy} onChange={(e) => setD('secondBy', e.target.value)} /></Field></div>
          </div></Card>
          <Card title={`3. Perkara berbangkit · ${d.carry.length}`} actions={<Btn size="sm" onClick={() => setD('carry', [...d.carry, { no: `3.${d.carry.length + 1}`, t: '', who: '', done: false }])}>+ Perkara</Btn>}>
            {d.carry.length ? <div className="col" style={{ gap: 6 }}>{d.carry.map((c, i) => <div key={i} className="row" style={{ flexWrap: 'nowrap', gap: 6 }}><span className="mono" style={{ width: 30 }}>{c.no}</span><input className="inp" style={{ flex: 2, minHeight: 34 }} value={c.t} onChange={(e) => upList('carry', i, { t: e.target.value })} aria-label="Perkara" /><input className="inp" style={{ flex: 1, minHeight: 34 }} value={c.who} onChange={(e) => upList('carry', i, { who: e.target.value })} aria-label="Tindakan" /><label className="check" title="Selesai"><input type="checkbox" checked={!!c.done} onChange={(e) => upList('carry', i, { done: e.target.checked })} />Selesai</label></div>)}</div> : <span style={{ color: 'var(--mut)', fontSize: 13 }}>Tiada — dibawa automatik daripada tindakan minit lepas yang belum selesai.</span>}
          </Card>
          <Card title="4. Perkara baharu" actions={<Btn size="sm" onClick={() => setD('items', [...d.items, { t: '', d: '', who: '', due: '', remind: true, done: false }])}>+ Perkara</Btn>}>
            <div className="col" style={{ gap: 12 }}>{d.items.map((it, i) => <div key={i} className="col" style={{ gap: 6, borderTop: i ? '1px solid var(--line-3)' : 0, paddingTop: i ? 10 : 0 }}>
              <div className="row between"><b className="mono">4.{i + 1}</b><Btn size="sm" kind="ghost" onClick={() => setD('items', d.items.filter((_, j) => j !== i))} aria-label="Buang perkara">×</Btn></div>
              <input className="inp" value={it.t} onChange={(e) => upList('items', i, { t: e.target.value })} placeholder="Tajuk perkara" aria-label="Tajuk perkara" />
              <textarea className="inp" rows={2} value={it.d} onChange={(e) => upList('items', i, { d: e.target.value })} placeholder="Perbincangan / keputusan" aria-label="Perbincangan" />
              <div className="grid g2" style={{ gap: 6 }}><input className="inp" value={it.who} onChange={(e) => upList('items', i, { who: e.target.value })} placeholder="Tindakan: siapa" aria-label="Tindakan" /><input className="inp" type="date" value={it.due} onChange={(e) => upList('items', i, { due: e.target.value })} aria-label="Tarikh akhir" /></div>
              {it.due && <label className="check"><input type="checkbox" checked={!!it.remind} onChange={(e) => upList('items', i, { remind: e.target.checked })} />Masuk Jadual sebagai "Tarikh akhir" & ingatkan</label>}
            </div>)}</div>
          </Card>
          <Card title="5. Hal-hal lain & penutup"><div className="col" style={{ gap: 10 }}>
            <Field label="Hal-hal lain"><textarea className="inp" rows={2} value={d.others} onChange={(e) => setD('others', e.target.value)} /></Field>
            <Field label="Penutup"><input className="inp" value={d.closing} onChange={(e) => setD('closing', e.target.value)} placeholder="cth. Mesyuarat bersurai pada 4:30 ptg." /></Field>
            <div className="grid g2" style={{ gap: 10 }}><Field label="Disediakan oleh"><input className="inp" value={d.preparedBy} onChange={(e) => setD('preparedBy', e.target.value)} /></Field><Field label="Disahkan oleh"><input className="inp" value={d.approvedBy} onChange={(e) => setD('approvedBy', e.target.value)} /></Field></div>
          </div></Card>
          {/* Idea baharu (tiada dalam mockup Minit): lampiran gambar mesyuarat */}
          <Card title={`Lampiran gambar · ${(d.photos || []).length}/6`}>
            <PhotoSlots photos={d.photos || []} max={6} cols={3} title="Pilih gambar mesyuarat" onChange={(photos) => setM((x) => ({ ...x, data: { ...x.data, photos } }))} />
          </Card>
        </div>

        <div className="paper" style={{ position: 'sticky', top: 0 }}><div className="print-area"><article className="sheet serif" style={{ width: '210mm', minHeight: '297mm', padding: '16mm 18mm', fontSize: 12, lineHeight: 1.55 }}>
          <div style={{ textAlign: 'center', borderBottom: '2px solid #141414', paddingBottom: 8, marginBottom: 10 }}>
            <img src={logoLight} alt="" style={{ width: 36 }} />
            <div style={{ fontWeight: 700, fontSize: 13 }}>{(app.school || '[NAMA SEKOLAH]').toUpperCase()}</div>
            <div style={{ fontWeight: 700, fontSize: 14, marginTop: 4 }}>MINIT {m.title.toUpperCase()}</div>
            <div>BIL. {m.bil}</div>
          </div>
          <table style={{ marginBottom: 10 }}><tbody>
            <tr><td style={{ width: 70 }}>Tarikh</td><td>: {fmtDate(m.date, { day: true, long: true })}</td></tr>
            <tr><td>Masa</td><td>: {m.time ? fmtTime(m.time) : '—'}</td></tr>
            <tr><td>Tempat</td><td>: {m.place || '—'}</td></tr>
          </tbody></table>
          <b>KEHADIRAN</b>
          <ol style={{ margin: '2px 0 6px', paddingLeft: 22 }}>{present.map((a, i) => <li key={i}>{a.name || '…'} <span style={{ color: '#5E5A52' }}>({a.role})</span></li>)}</ol>
          {absent.length > 0 && <><b>TIDAK HADIR</b><ol style={{ margin: '2px 0 6px', paddingLeft: 22 }}>{absent.map((a, i) => <li key={i}>{a.name} — {ST[a.status]}</li>)}</ol></>}
          <Sec n="1.0" h="UCAPAN ALU-ALUAN PENGERUSI">{d.opening || '—'}</Sec>
          <Sec n="2.0" h={`PENGESAHAN MINIT MESYUARAT LALU${d.lastBil ? ` (BIL. ${d.lastBil})` : ''}`}>{d.confirmBy || d.secondBy ? `Minit dicadangkan oleh ${d.confirmBy || '…'} dan disokong oleh ${d.secondBy || '…'}.` : '—'}</Sec>
          <Sec n="3.0" h="PERKARA BERBANGKIT">{d.carry.length ? d.carry.map((c, i) => <div key={i} style={{ display: 'flex', gap: 8 }}><span style={{ width: 30 }}>{c.no}</span><span style={{ flex: 1 }}>{c.t}{c.done ? ' — Selesai.' : ''}</span><i style={{ width: 120 }}>Tindakan: {c.who || '—'}</i></div>) : 'Tiada.'}</Sec>
          <Sec n="4.0" h="PERKARA BAHARU">{d.items.filter((x) => x.t).map((it, i) => <div key={i} style={{ marginBottom: 6 }}><div style={{ display: 'flex', gap: 8 }}><b style={{ width: 30 }}>4.{i + 1}</b><b style={{ flex: 1 }}>{it.t}</b></div><div style={{ paddingLeft: 38, whiteSpace: 'pre-wrap' }}>{it.d}</div>{(it.who || it.due) && <div style={{ paddingLeft: 38 }}><i>Tindakan: {it.who || '—'}{it.due ? ` · Tarikh akhir: ${fmtDate(it.due)}` : ''}</i></div>}</div>)}</Sec>
          <Sec n="5.0" h="HAL-HAL LAIN">{d.others || 'Tiada.'}</Sec>
          <Sec n="6.0" h="PENUTUP">{d.closing || '—'}</Sec>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 24 }}>
            {[['Disediakan oleh', d.preparedBy], ['Disahkan oleh', d.approvedBy]].map(([l, v]) => <div key={l} style={{ minWidth: 200 }}>{l},<div style={{ height: 30, borderBottom: '1px dotted #141414' }} /><b>({v || '…'})</b></div>)}
          </div>
          {(d.photos || []).length > 0 && (
            <div style={{ marginTop: 18, breakInside: 'avoid' }}>
              <b>LAMPIRAN: GAMBAR MESYUARAT</b>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '4mm', marginTop: 6 }}>
                {d.photos.map((p, i) => <img key={i} src={p} alt={`Gambar mesyuarat ${i + 1}`} style={{ width: '100%', height: d.photos.length > 2 ? '55mm' : '75mm', objectFit: 'cover', borderRadius: 3, breakInside: 'avoid' }} />)}
              </div>
            </div>
          )}
          <div style={{ marginTop: 18, fontFamily: 'IBM Plex Sans', fontSize: 8.5, color: '#888' }}>Dijana oleh MyKlas · © 2026 MyKlas · Ts Abd Rahman</div>
        </article></div></div>
      </div>
    </Page>
  );
}

function Sec({ n, h, children }) { return <div style={{ marginTop: 8 }}><b>{n}&nbsp;&nbsp;{h}</b><div style={{ paddingLeft: 30 }}>{children}</div></div>; }
