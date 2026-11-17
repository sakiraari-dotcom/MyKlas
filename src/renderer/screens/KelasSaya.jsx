import React, { useState } from 'react';
import { api, sys, Btn, Card, Empty, Field, Modal, Page, Stat, useApp, useData, rm, Loading } from '../ui';
import logoLight from '../assets/logo-light.svg';

export default function KelasSaya({ query }) {
  const app = useApp();
  const tab = query.tab || 'murid';
  const mc = app.myClass;
  if (!mc) return <Page title="Kelas Saya"><Card><Empty title='Menu "Kelas Saya" hanya untuk guru kelas' action={<a className="btn primary" href="#/profil">Buka Profil &amp; Tugasan</a>}>Tambah tugasan "Guru Kelas" dalam Profil &amp; Tugasan — menu akan muncul serta-merta.</Empty></Card></Page>;
  const tabs = [['murid', 'Murid & Pemulihan'], ['yuran', 'Kutipan Yuran'], ['tetapan', 'Tetapan Yuran'], ['resit', 'Resit'], ['bantuan', 'Penerima Bantuan']];
  return (
    <Page title={`${mc.name} · Sesi ${mc.session_year}`} crumb="KELAS SAYA · GURU KELAS"
      tabs={<div className="tabs no-print">{tabs.map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => (window.location.hash = `/kelas-saya?tab=${k}`)}>{l}</button>)}</div>}>
      {tab === 'murid' && <Remedial cid={mc.id} />}
      {tab === 'yuran' && <Fees cid={mc.id} />}
      {tab === 'tetapan' && <FeeSettings cid={mc.id} />}
      {tab === 'resit' && <Receipts cid={mc.id} query={query} />}
      {tab === 'bantuan' && <Aid cid={mc.id} cname={mc.name} year={mc.session_year} />}
    </Page>
  );
}

function Remedial({ cid }) {
  const app = useApp();
  const list = useData(() => api('students.list', { class_id: cid }), [cid]);
  const [only, setOnly] = useState(false);
  const set = async (s, remedial, note) => { try { await api('students.setRemedial', { id: s.id, remedial, note }); list.reload(); } catch (e) { app.fail(e); } };
  if (!list.data) return <Loading />;
  const rem = list.data.filter((s) => s.remedial);
  const cnt = (k) => rem.filter((s) => s.remedial === k).length;
  return <>
    <div className="grid" style={{ gridTemplateColumns: 'minmax(200px,1fr) minmax(300px,2fr)' }}>
      <Stat k="Murid pemulihan" v={rem.length} n={`BM ${cnt('BM')} · Matematik ${cnt('Matematik')} · Kedua-dua ${cnt('Kedua-dua')}`} />
      <div className="note"><b>Di mana tanda ini digunakan?</b> Label <span className="badge dark">PEMULIHAN</span> muncul di Carian Pantas, PBD dan Analisis Sasaran supaya guru mata pelajaran lain juga sedar. Untuk kegunaan dalaman guru — tidak menggantikan rekod rasmi program pemulihan sekolah.</div>
    </div>
    <Card title="Senarai murid" pad={false} actions={<div className="seg"><button className={!only ? 'on' : ''} onClick={() => setOnly(false)}>Semua</button><button className={only ? 'on' : ''} onClick={() => setOnly(true)}>Pemulihan sahaja</button></div>}>
      <div className="tw"><table className="t"><thead><tr><th>No.</th><th>Nama</th><th>Pemulihan</th><th>Bidang</th><th>Catatan guru</th></tr></thead>
        <tbody>{list.data.filter((s) => !only || s.remedial).map((s) => (
          <tr key={s.id} className={s.remedial ? 'sel' : ''}>
            <td className="mono">{String(s.no).padStart(2, '0')}</td><td><b style={{ fontWeight: 600 }}>{s.name}</b></td>
            <td><button role="switch" aria-checked={!!s.remedial} aria-label={`Pemulihan ${s.name}`} className={`switch ${s.remedial ? 'on' : ''}`} onClick={() => set(s, s.remedial ? null : 'BM')}><i /></button></td>
            <td>{s.remedial ? <div className="row" style={{ gap: 4 }}>{['BM', 'Matematik', 'Kedua-dua'].map((k) => <button key={k} className={`chip ${s.remedial === k ? 'on' : ''}`} onClick={() => set(s, k)}>{k}</button>)}</div> : '—'}</td>
            <td>{s.remedial ? <NoteInput v={s.remedial_note} onSave={(v) => set(s, s.remedial, v)} /> : ''}</td>
          </tr>))}</tbody></table></div>
    </Card>
  </>;
}
function NoteInput({ v, onSave }) { const [x, setX] = useState(v || ''); return <input className="inp" style={{ minHeight: 32 }} value={x} onChange={(e) => setX(e.target.value)} onBlur={() => x !== (v || '') && onSave(x)} placeholder="cth. Bacaan suku kata KV+KVK" />; }

function Fees({ cid }) {
  const app = useApp();
  const g = useData(() => api('fees.grid', { class_id: cid }), [cid]);
  const [pay, setPay] = useState(null);
  if (!g.data) return <Loading />;
  const d = g.data;
  if (!d.fees.length) return <Card><Empty title="Belum ada jenis yuran" action={<a className="btn primary" href="#/kelas-saya?tab=tetapan">Tetapkan yuran</a>}>Jenis dan jumlah yuran ditetapkan sendiri oleh guru.</Empty></Card>;
  const remind = async () => {
    const owing = d.rows.filter((r) => r.balance > 0 && r.guardian_phone);
    if (!owing.length) return app.toast('Tiada penjaga tertunggak dengan nombor telefon');
    const r = owing[0];
    const text = `Salam sejahtera ${r.guardian_name || 'ibu/bapa'}, ini peringatan mesra baki yuran ${r.short} (${app.myClass.name}) sebanyak ${rm(r.balance)}. Terima kasih. — ${app.profile?.nick || 'Guru Kelas'}`;
    const phone = String(r.guardian_phone).replace(/\D/g, '').replace(/^0/, '60');
    sys('openExternal', { url: `https://wa.me/${phone}?text=${encodeURIComponent(text)}` });
    app.toast(`${owing.length} penjaga tertunggak — dibuka satu demi satu (${r.short})`);
  };
  const exp = async () => {
    const rows = d.rows.map((r) => ({ Bil: r.no, Nama: r.name, ...Object.fromEntries(d.fees.map((f, i) => [f.name, r.cells[i].paid ? f.amount : 0])), Baki: r.balance }));
    await sys('exportXlsx', { sheets: [{ name: 'Kutipan Yuran', rows }], defaultPath: `Kutipan Yuran ${app.myClass.name}.xlsx` });
  };
  return <>
    <div className="grid g4">
      <Stat dark k="Jumlah dikutip" v={rm(d.collected)} n={`daripada ${rm(d.collected + d.outstanding)}`} />
      <Stat k="Tertunggak" v={rm(d.outstanding)} n={`${d.owing} murid belum selesai`} />
      <Stat k="Murid selesai" v={`${d.done} / ${d.rows.length}`} n={`${d.rows.length ? Math.round((d.done / d.rows.length) * 100) : 0}%`} />
      <Stat k="Resit dikeluarkan" v={d.receipts} />
    </div>
    <Card title="Kutipan yuran" pad={false} actions={<><Btn size="sm" onClick={remind}>Peringatan WhatsApp (tertunggak)</Btn><Btn size="sm" icon="down" onClick={exp}>Eksport untuk Bendahari</Btn><Btn size="sm" kind="primary" icon="plus" onClick={() => setPay({})}>Rekod bayaran</Btn></>}>
      <div className="tw"><table className="t"><thead><tr><th>No.</th><th>Nama</th>{d.fees.map((f) => <th key={f.id} style={{ textAlign: 'center' }}>{f.name}<br /><span className="mono" style={{ textTransform: 'none' }}>{rm(f.amount)}</span></th>)}<th style={{ textAlign: 'right' }}>Baki</th><th /></tr></thead>
        <tbody>{d.rows.map((r) => <tr key={r.id}>
          <td className="mono">{String(r.no).padStart(2, '0')}</td><td><b style={{ fontWeight: 600 }}>{r.name}</b></td>
          {r.cells.map((c) => <td key={c.fee_id} style={{ textAlign: 'center', fontWeight: 700, color: c.paid ? 'var(--ok)' : 'var(--danger)' }}>{c.paid ? '✓' : '—'}</td>)}
          <td className="mono" style={{ textAlign: 'right', fontWeight: 700, color: r.balance ? 'var(--warn)' : 'var(--mut)' }}>{r.balance ? rm(r.balance) : '—'}</td>
          <td style={{ textAlign: 'right' }}>{r.balance ? <Btn size="sm" onClick={() => setPay({ student: r })}>Bayar</Btn> : <span style={{ color: 'var(--ok)', fontWeight: 700, fontSize: 12 }}>Selesai</span>}</td>
        </tr>)}</tbody></table></div>
    </Card>
    {pay && <PayModal d={d} cid={cid} init={pay.student} onClose={() => setPay(null)} onDone={(rc) => { g.reload(); setPay(null); if (rc) window.location.hash = `/kelas-saya?tab=resit&r=${rc.id}`; }} />}
  </>;
}

function PayModal({ d, cid, init, onClose, onDone }) {
  const app = useApp();
  const owing = d.rows.filter((r) => r.balance > 0);
  const [sid, setSid] = useState(init ? init.id : owing[0] && owing[0].id);
  const [method, setMethod] = useState('Tunai');
  const [want, setWant] = useState(true);
  const [unsel, setUnsel] = useState({});
  const mode = useData(() => api('settings.get', { key: 'receiptMode', def: 'ask' }), []);
  const row = d.rows.find((r) => r.id === Number(sid));
  const items = row ? d.fees.map((f, i) => ({ f, paid: row.cells[i].paid })) : [];
  const chosen = items.filter((x) => !x.paid && !unsel[x.f.id]);
  const total = chosen.reduce((a, x) => a + x.f.amount, 0);
  const save = async () => {
    try { const r = await api('fees.pay', { class_id: cid, student_id: Number(sid), fee_ids: chosen.map((x) => x.f.id), method, receipt: want }); app.toast(`Bayaran ${rm(total)} direkod${r.receipt ? ` · resit ${r.receipt.no}` : ' (tanpa resit)'}`); onDone(r.receipt); } catch (e) { app.fail(e); }
  };
  return (
    <Modal title="Rekod Bayaran Yuran" onClose={onClose} footer={<><span>Jumlah: <b className="mono">{rm(total)}</b></span><Btn kind="primary" disabled={!chosen.length} onClick={save}>Simpan bayaran</Btn></>}>
      <Field label="Murid"><select className="inp" value={sid || ''} onChange={(e) => { setSid(e.target.value); setUnsel({}); }}>{d.rows.map((r) => <option key={r.id} value={r.id}>{String(r.no).padStart(2, '0')} · {r.name}{r.balance ? '' : ' (selesai)'}</option>)}</select></Field>
      <div className="col" style={{ gap: 4 }}><span className="lbl">Yuran dibayar</span>{items.map(({ f, paid }) => <label key={f.id} className="check" style={{ opacity: paid ? 0.5 : 1 }}><input type="checkbox" disabled={paid} checked={paid || !unsel[f.id]} onChange={() => setUnsel({ ...unsel, [f.id]: !unsel[f.id] })} /><span style={{ flex: 1 }}>{f.name}</span><span className="mono">{paid ? 'Sudah dibayar' : rm(f.amount)}</span></label>)}</div>
      <div className="seg" style={{ alignSelf: 'flex-start' }}>{['Tunai', 'Pindahan bank'].map((m) => <button key={m} className={method === m ? 'on' : ''} onClick={() => setMethod(m)}>{m}</button>)}</div>
      {mode.data === 'ask' && <label className="check note"><input type="checkbox" checked={want} onChange={(e) => setWant(e.target.checked)} /><b>Jana resit rasmi</b></label>}
      {mode.data === 'always' && <div className="note">Resit rasmi akan dijana (tetapan: Sentiasa).</div>}
      {mode.data === 'never' && <span style={{ fontSize: 13, color: 'var(--mut)' }}>Resit tidak dijana (tetapan: Tidak jana). Bayaran tetap direkod.</span>}
    </Modal>
  );
}

function FeeSettings({ cid }) {
  const app = useApp();
  const list = useData(() => api('fees.list', { class_id: cid }), [cid]);
  const mode = useData(() => api('settings.get', { key: 'receiptMode', def: 'ask' }), []);
  const fmt = useData(() => api('settings.get', { key: 'receiptFormat', def: '{kod}/{yyyy}/{seq}' }), []);
  const [rows, setRows] = useState(null);
  const cur = rows || list.data || [];
  const save = async () => { try { const r = await api('fees.save', { class_id: cid, fees: cur }); setRows(null); list.reload(); app.toast(`${r.length} jenis yuran disimpan`); } catch (e) { app.fail(e); } };
  const upd = (i, k, v) => { const n = cur.map((x) => ({ ...x })); n[i][k] = v; setRows(n); };
  return (
    <div className="grid g2">
      <Card title="Jenis & jumlah yuran" actions={<Btn kind="primary" size="sm" onClick={save}>Simpan</Btn>}>
        <div className="col">
          {cur.map((f, i) => <div key={f.id || `n${i}`} className="row" style={{ flexWrap: 'nowrap' }}><input className="inp" value={f.name} onChange={(e) => upd(i, 'name', e.target.value)} aria-label="Nama yuran" style={{ flex: 2 }} /><label className="row" style={{ flex: 1, gap: 0, border: '1px solid var(--input)', borderRadius: 8, overflow: 'hidden', flexWrap: 'nowrap' }}><span style={{ padding: '0 10px', fontWeight: 700, background: 'var(--line-3)', alignSelf: 'stretch', display: 'flex', alignItems: 'center' }}>RM</span><input type="number" min="0" step="0.01" className="mono" value={f.amount} onChange={(e) => upd(i, 'amount', e.target.value)} style={{ flex: 1, minWidth: 0, border: 0, minHeight: 38, padding: '0 10px', outline: 'none', background: 'transparent', color: 'var(--ink)' }} aria-label="Jumlah" /></label><Btn size="sm" onClick={() => setRows(cur.filter((_, j) => j !== i))} aria-label="Buang">×</Btn></div>)}
          <Btn onClick={() => setRows([...cur, { name: 'Yuran baharu', amount: 0 }])} icon="plus">Tambah jenis yuran</Btn>
          <div className="row between" style={{ borderTop: '1px solid var(--line-2)', paddingTop: 8 }}><span>Jumlah seorang murid</span><b className="mono">{rm(cur.reduce((a, f) => a + Number(f.amount || 0), 0))}</b></div>
        </div>
      </Card>
      <Card title="Resit rasmi">
        <div className="col">
          <span className="lbl">Jana resit selepas bayaran</span>
          {[['always', 'Sentiasa jana', 'Resit dijana automatik setiap kali bayaran direkod'], ['ask', 'Tanya setiap kali', 'Guru pilih semasa merekod bayaran'], ['never', 'Tidak jana', 'Bayaran direkod tanpa resit (sekolah keluarkan resit sendiri)']].map(([k, l, d]) => (
            <label key={k} className="check" style={{ border: `1px solid ${mode.data === k ? 'var(--ink)' : 'var(--line)'}`, borderRadius: 8, padding: '8px 10px', alignItems: 'flex-start', background: mode.data === k ? 'var(--gold-tt)' : 'transparent' }}><input type="radio" name="rm" checked={mode.data === k} onChange={async () => { await api('settings.set', { key: 'receiptMode', value: k }); mode.reload(); }} /><span className="col" style={{ gap: 1 }}><b>{l}</b><span style={{ fontSize: 12, color: 'var(--mut)' }}>{d}</span></span></label>))}
          <Field label="Format nombor resit" hint="Berturutan, tidak boleh diulang atau dipadam. Resit batal ditanda BATAL. Kod: {kod} {yyyy} {seq}"><input className="inp mono" defaultValue={fmt.data || ''} key={fmt.data} onBlur={async (e) => { await api('settings.set', { key: 'receiptFormat', value: e.target.value || '{kod}/{yyyy}/{seq}' }); fmt.reload(); }} /></Field>
        </div>
      </Card>
    </div>
  );
}

function Receipts({ cid, query }) {
  const app = useApp();
  const list = useData(() => api('receipts.list', { class_id: cid }), [cid]);
  const [sel, setSel] = useState(query.r ? Number(query.r) : null);
  const id = sel || (list.data && list.data[0] && list.data[0].id);
  const rc = useData(() => (id ? api('receipts.get', { id }) : Promise.resolve(null)), [id]);
  const voidIt = async () => { const reason = prompt('Sebab pembatalan resit:'); if (!reason) return; await api('receipts.void', { id, reason }); list.reload(); rc.reload(); };
  const r = rc.data;
  return (
    <div className="grid" style={{ gridTemplateColumns: 'minmax(260px,340px) minmax(0,1fr)', alignItems: 'start' }}>
      <Card title={`Resit dikeluarkan · ${(list.data || []).length}`} pad={false}>
        {(list.data || []).map((x) => <button key={x.id} onClick={() => setSel(x.id)} className="row" style={{ width: '100%', padding: '9px 18px', border: 0, borderTop: '1px solid var(--line-3)', background: x.id === id ? 'var(--gold-tt)' : 'transparent', cursor: 'pointer', flexWrap: 'nowrap', textAlign: 'left', opacity: x.void ? 0.5 : 1 }}><span className="mono" style={{ fontWeight: 700, fontSize: 12.5 }}>{x.no}</span><span style={{ flex: 1, fontSize: 13 }}>{x.name.split(' ').slice(0, 2).join(' ')}</span><span className="mono">{x.void ? 'BATAL' : rm(x.total)}</span></button>)}
        {list.data && !list.data.length && <Empty title="Belum ada resit" />}
      </Card>
      {r && <div className="col">
        <div className="row end"><Btn onClick={voidIt} kind="danger" disabled={!!r.void}>Batalkan resit</Btn><Btn onClick={() => sys('pdf', { defaultPath: `Resit ${r.no.replace(/\//g, '-')}.pdf`, pageSize: 'A5', landscape: true })}>PDF</Btn><Btn kind="primary" icon="print" onClick={() => sys('print')}>Cetak 2 salinan</Btn></div>
        <div className="paper"><div className="print-area">{['SALINAN MURID', 'SALINAN SIMPANAN GURU'].map((copy, ci) => (
          <article key={copy} className={`sheet serif ${ci === 0 ? 'pb' : ''}`} style={{ width: '210mm', height: '148mm', padding: '10mm 12mm', marginBottom: 16, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12, position: 'relative' }}>
            {r.void ? <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 80, fontWeight: 700, color: 'rgba(180,67,47,.25)', transform: 'rotate(-18deg)', fontFamily: 'IBM Plex Sans' }}>BATAL</div> : null}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #141414', paddingBottom: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><img src={logoLight} alt="" style={{ width: 42 }} /><div><b style={{ fontSize: 14 }}>{(r.school || '[NAMA SEKOLAH]').toUpperCase()}</b><div style={{ fontSize: 10, color: '#4A463F' }}>{copy}</div></div></div>
              <div style={{ textAlign: 'right' }}><b style={{ fontFamily: 'IBM Plex Sans', letterSpacing: 1, fontSize: 14 }}>RESIT RASMI</b><div className="mono" style={{ color: '#A8841A', fontWeight: 600 }}>No. {r.no}</div></div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr 70px 120px', gap: '2px 8px' }}><span>Diterima daripada</span><b>: {r.name}</b><span>Tarikh</span><span>: {r.dateText}</span><span>Kelas / No.</span><span>: {r.class_name} / {String(r.student_no).padStart(2, '0')}</span><span>Kaedah</span><span>: {r.method}</span></div>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}><thead><tr><th style={{ border: '1px solid #141414', padding: '3px 6px', textAlign: 'left', width: 30 }}>Bil.</th><th style={{ border: '1px solid #141414', padding: '3px 6px', textAlign: 'left' }}>Butiran</th><th style={{ border: '1px solid #141414', padding: '3px 6px', textAlign: 'right', width: 90 }}>RM</th></tr></thead>
              <tbody>{r.lines.map((l, i) => <tr key={i}><td style={{ border: '1px solid #141414', padding: '3px 6px' }}>{i + 1}</td><td style={{ border: '1px solid #141414', padding: '3px 6px' }}>{l.name}</td><td className="mono" style={{ border: '1px solid #141414', padding: '3px 6px', textAlign: 'right' }}>{Number(l.amount).toFixed(2)}</td></tr>)}
                <tr><td colSpan={2} style={{ border: '1px solid #141414', padding: '3px 6px', textAlign: 'right', fontWeight: 700 }}>JUMLAH</td><td className="mono" style={{ border: '1px solid #141414', padding: '3px 6px', textAlign: 'right', fontWeight: 700 }}>{Number(r.total).toFixed(2)}</td></tr></tbody></table>
            <em>Ringgit Malaysia: {r.words} sahaja</em>
            {r.void ? <span style={{ color: '#B4432F' }}>Dibatalkan: {r.void_reason}</span> : null}
            <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
              <span style={{ fontFamily: 'IBM Plex Sans', fontSize: 8.5, color: '#5E5A52', maxWidth: 260 }}>Resit ini dijana oleh komputer. Sila simpan untuk rujukan. Dijana oleh MyKlas · © 2026 MyKlas · Ts Abd Rahman</span>
              <div style={{ textAlign: 'center', minWidth: 170 }}><div style={{ height: 26, borderBottom: '1px dotted #141414' }} /><b>{r.teacher}</b><div>Guru Kelas {r.class_name}</div></div>
            </div>
          </article>))}</div></div>
      </div>}
    </div>
  );
}

// ---------- Penerima Bantuan (idea baharu — tiada dalam mockup) ----------
const AID_COMMON = ['RMT', 'BAP', 'KWAPM', 'SPBT (Buku Teks)', 'Biasiswa'];

function Aid({ cid, cname, year }) {
  const app = useApp();
  const g = useData(() => api('aid.grid', { class_id: cid }), [cid]);
  const [edit, setEdit] = useState(false);
  const [view, setView] = useState('');       // '' = semua; id jenis = tapis penerima jenis itu
  const [printId, setPrintId] = useState(null);
  const run = async (fn) => { try { await fn(); g.reload(); } catch (e) { app.fail(e); } };
  // Kotak tanda berubah serta-merta; pangkalan data dikemas kini di belakang
  const tick = (aid_id, student_id, change) => {
    g.patch((d) => ({ ...d, rows: d.rows.map((r) => (r.id !== student_id ? r : { ...r, cells: r.cells.map((c) => (c.aid_id === aid_id ? { ...c, ...change, received: change.on === false ? false : (change.received ?? c.received) } : c)) })) }));
    run(() => api('aid.set', { class_id: cid, aid_id, student_id, ...change }));
  };
  if (!g.data) return <Loading />;
  const d = g.data;
  if (!d.aids.length || edit) return <AidTypes cid={cid} aids={d.aids} onClose={d.aids.length ? () => setEdit(false) : null} onSaved={() => { setEdit(false); g.reload(); }} />;
  const fAid = view ? d.aids.find((a) => a.id === Number(view)) : null;
  const fi = fAid ? d.aids.indexOf(fAid) : -1;
  const rows = fAid ? d.rows.filter((r) => r.cells[fi].on) : d.rows;
  const exp = () => sys('exportXlsx', {
    sheets: [{ name: 'Penerima bantuan', rows: d.rows.map((r) => ({ Bil: r.no, Nama: r.name, ...Object.fromEntries(d.aids.map((a, i) => [a.name, r.cells[i].on ? (r.cells[i].received ? 'Ya (diterima)' : 'Ya') : ''])) })) },
      ...d.aids.map((a, i) => ({ name: a.name.slice(0, 30), rows: d.rows.filter((r) => r.cells[i].on).map((r, k) => ({ Bil: k + 1, 'No. kelas': r.no, Nama: r.name, Penjaga: r.guardian_name || '', Telefon: r.guardian_phone || '', Diterima: r.cells[i].received ? 'Ya' : '' })) }))],
    defaultPath: `Penerima Bantuan ${cname} ${year}.xlsx`,
  });
  const pAid = printId ? d.aids.find((a) => a.id === printId) : null;
  const pi = pAid ? d.aids.indexOf(pAid) : -1;
  return <>
    <div className="row no-print" style={{ gap: 12, flexWrap: 'wrap' }}>
      {d.aids.map((a) => (
        <button key={a.id} type="button" onClick={() => setView(view === String(a.id) ? '' : String(a.id))}
          style={{ flex: '1 1 150px', textAlign: 'left', background: view === String(a.id) ? 'var(--gold-tt)' : 'var(--surface)', border: `1px solid ${view === String(a.id) ? 'var(--ink)' : 'var(--line)'}`, borderRadius: 12, padding: '12px 14px', font: 'inherit', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 3 }}>
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.6, textTransform: 'uppercase', color: 'var(--mut)' }}>{a.name}</span>
          <span className="mono" style={{ fontSize: 22, fontWeight: 700 }}>{a.count}<span style={{ fontSize: 13, color: 'var(--mut)' }}> / {d.rows.length}</span></span>
          <span style={{ fontSize: 12, color: 'var(--mut)' }}>{a.amount > 0 ? `${rm(a.total)} · ` : ''}{a.received ? `${a.received} sudah terima` : 'murid penerima'}</span>
        </button>
      ))}
    </div>
    <Card className="no-print" title={fAid ? `Penerima ${fAid.name} · ${rows.length} murid` : `Penerima bantuan · ${d.any} daripada ${d.rows.length} murid menerima sekurang-kurangnya satu bantuan`} pad={false}
      actions={<>
        {fAid && <Btn size="sm" onClick={() => setView('')}>Tunjuk semua murid</Btn>}
        <Btn size="sm" onClick={() => setEdit(true)}>Jenis bantuan</Btn>
        <Btn size="sm" icon="down" onClick={exp}>Eksport Excel</Btn>
        <select className="inp" aria-label="Cetak senarai penerima" value="" onChange={(e) => e.target.value && setPrintId(Number(e.target.value))} style={{ minHeight: 32, width: 'auto', fontSize: 13 }}>
          <option value="">Cetak senarai…</option>{d.aids.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.count})</option>)}
        </select>
      </>}>
      {!d.rows.length ? <Empty title="Kelas ini belum ada murid" /> : (
        <div className="tw"><table className="t">
          <thead><tr><th style={{ width: 56 }}>No.</th><th>Nama</th>
            {(fAid ? [fAid] : d.aids).map((a) => {
              const i = d.aids.indexOf(a); const all = d.rows.length > 0 && d.rows.every((r) => r.cells[i].on);
              return <th key={a.id} style={{ textAlign: 'center' }}>{a.name}{a.amount > 0 && <><br /><span className="mono" style={{ textTransform: 'none' }}>{rm(a.amount)}</span></>}
                <br /><button type="button" className="linkish" onClick={() => { if (!all || confirm(`Kosongkan semua penerima ${a.name}?`)) run(() => api('aid.setAll', { class_id: cid, aid_id: a.id, on: !all })); }} style={{ border: 0, background: 'transparent', padding: 0, color: 'var(--link)', fontSize: 11, textDecoration: 'underline', cursor: 'pointer', textTransform: 'none', letterSpacing: 0 }}>{all ? 'Kosongkan' : 'Tanda semua'}</button></th>;
            })}
            {fAid && <th style={{ textAlign: 'center' }}>Sudah terima</th>}
          </tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}>
              <td className="mono">{String(r.no).padStart(2, '0')}</td>
              <td><b style={{ fontWeight: 600 }}>{r.name}</b>{r.remedial && <span className="badge dark" style={{ marginLeft: 6 }}>PEMULIHAN</span>}</td>
              {(fAid ? [fAid] : d.aids).map((a) => { const i = d.aids.indexOf(a); const c = r.cells[i]; return (
                <td key={a.id} style={{ textAlign: 'center' }}>
                  <input type="checkbox" aria-label={`${a.name} ${r.name}`} checked={c.on} onChange={(e) => tick(a.id, r.id, { on: e.target.checked })} style={{ width: 18, height: 18, accentColor: 'var(--ink)' }} />
                  {!fAid && c.received && <span title="Sudah terima" style={{ marginLeft: 4, color: 'var(--ok)', fontWeight: 700 }}>✓</span>}
                </td>); })}
              {fAid && <td style={{ textAlign: 'center' }}><input type="checkbox" aria-label={`Sudah terima ${fAid.name} ${r.name}`} checked={r.cells[fi].received} onChange={(e) => tick(fAid.id, r.id, { on: true, received: e.target.checked })} style={{ width: 18, height: 18, accentColor: 'var(--ok)' }} /></td>}
            </tr>))}
          </tbody></table></div>
      )}
    </Card>
    <div className="note no-print">Klik kad bantuan di atas untuk melihat penerima jenis itu sahaja dan menanda <b>Sudah terima</b> (cth. wang BAP diserahkan, buku SPBT diambil). Senarai boleh dicetak dengan ruang tandatangan penjaga untuk diserahkan kepada pihak sekolah.</div>
    {pAid && (
      <Modal title={`Cetak senarai penerima ${pAid.name}`} sub={`${pAid.count} murid · ${cname}`} onClose={() => setPrintId(null)}
        footer={<><Btn onClick={() => setPrintId(null)}>Tutup</Btn><Btn onClick={() => sys('pdf', { defaultPath: `Penerima ${pAid.name} ${cname}.pdf`, drive: 'Kad & Slip' })}>Simpan PDF</Btn><Btn kind="primary" icon="print" onClick={() => sys('print')}>Cetak</Btn></>}>
        <div className="paper" style={{ maxHeight: 460, overflow: 'auto' }}>
          <div className="print-area"><div className="sheet" style={{ width: '210mm', minHeight: '297mm', padding: '16mm 16mm', boxSizing: 'border-box', background: '#fff', color: '#141414', fontSize: '10.5pt' }}>
            <div style={{ textAlign: 'center', marginBottom: '6mm' }}>
              <b style={{ fontSize: '12pt' }}>{(app.school || '[NAMA SEKOLAH]').toUpperCase()}</b>
              <div style={{ fontWeight: 700, marginTop: 4 }}>SENARAI PENERIMA {pAid.name.toUpperCase()} · {cname.toUpperCase()} · SESI {year}</div>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr>{['Bil.', 'Nama Murid', 'Nama Penjaga', 'No. Telefon', pAid.amount > 0 ? 'Jumlah (RM)' : null, 'Tandatangan'].filter(Boolean).map((h) => <th key={h} style={{ border: '1px solid #141414', padding: '5px 6px', textAlign: 'left', fontSize: '9.5pt' }}>{h}</th>)}</tr></thead>
              <tbody>{d.rows.filter((r) => r.cells[pi].on).map((r, k) => (
                <tr key={r.id} style={{ breakInside: 'avoid' }}>
                  <td style={{ border: '1px solid #141414', padding: '7px 6px', width: '9mm' }}>{k + 1}</td>
                  <td style={{ border: '1px solid #141414', padding: '7px 6px' }}>{r.name}</td>
                  <td style={{ border: '1px solid #141414', padding: '7px 6px' }}>{r.guardian_name || ''}</td>
                  <td style={{ border: '1px solid #141414', padding: '7px 6px', width: '28mm' }}>{r.guardian_phone || ''}</td>
                  {pAid.amount > 0 && <td style={{ border: '1px solid #141414', padding: '7px 6px', width: '22mm', textAlign: 'right' }}>{Number(pAid.amount).toFixed(2)}</td>}
                  <td style={{ border: '1px solid #141414', padding: '7px 6px', width: '32mm' }} />
                </tr>))}
                {pAid.amount > 0 && <tr><td colSpan={4} style={{ border: '1px solid #141414', padding: '6px', textAlign: 'right', fontWeight: 700 }}>JUMLAH ({pAid.count} murid)</td><td style={{ border: '1px solid #141414', padding: '6px', textAlign: 'right', fontWeight: 700 }}>{Number(pAid.total).toFixed(2)}</td><td style={{ border: '1px solid #141414' }} /></tr>}
              </tbody>
            </table>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '16mm', fontSize: '10pt' }}>
              <div>Disediakan oleh,<br /><br /><br />……………………………………<br />Guru Kelas {cname}</div>
              <div>Disahkan oleh,<br /><br /><br />……………………………………<br />Penyelaras / Guru Besar</div>
            </div>
          </div></div>
        </div>
      </Modal>
    )}
  </>;
}

function AidTypes({ cid, aids, onClose, onSaved }) {
  const app = useApp();
  const [rows, setRows] = useState(aids.length ? aids.map((a) => ({ id: a.id, name: a.name, amount: a.amount, count: a.count })) : []);
  const has = (n) => rows.some((r) => r.name.toLowerCase() === n.toLowerCase());
  const save = async () => { try { await api('aid.save', { class_id: cid, aids: rows }); app.toast('Jenis bantuan disimpan'); onSaved(); } catch (e) { app.fail(e); } };
  const remove = (i) => { const r = rows[i]; if (r.count && !confirm(`Buang "${r.name}"? ${r.count} rekod penerima turut dipadam.`)) return; setRows(rows.filter((_, j) => j !== i)); };
  return (
    <Card title="Jenis bantuan kelas ini" actions={<>{onClose && <Btn size="sm" onClick={onClose}>Batal</Btn>}<Btn size="sm" kind="primary" disabled={!rows.some((r) => r.name.trim())} onClick={save}>Simpan</Btn></>}>
      <div className="col" style={{ gap: 10, maxWidth: 620 }}>
        {!aids.length && <div className="note">Rekod murid yang menerima bantuan seperti <b>RMT</b>, <b>BAP</b>, <b>KWAPM</b> atau <b>SPBT</b>. Pilih jenis lazim di bawah atau tambah sendiri. Jumlah RM adalah pilihan — diisi jika mahu jumlah dikira dalam senarai cetakan.</div>}
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <span className="lbl" style={{ alignSelf: 'center' }}>Jenis lazim:</span>
          {AID_COMMON.map((n) => <button key={n} type="button" className={`chip ${has(n) ? 'on' : ''}`} disabled={has(n)} onClick={() => setRows([...rows, { name: n, amount: 0 }])}>{has(n) ? '✓ ' : '+ '}{n}</button>)}
        </div>
        {rows.map((r, i) => (
          <div key={r.id || `n${i}`} className="row" style={{ flexWrap: 'nowrap', gap: 8 }}>
            <input className="inp" aria-label="Nama bantuan" value={r.name} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} style={{ flex: 2 }} />
            <label className="row" style={{ flex: 1, gap: 0, border: '1px solid var(--input)', borderRadius: 8, overflow: 'hidden', flexWrap: 'nowrap' }}>
              <span style={{ padding: '0 10px', fontWeight: 700, background: 'var(--line-3)', alignSelf: 'stretch', display: 'flex', alignItems: 'center' }}>RM</span>
              <input type="number" min="0" step="0.01" className="mono" aria-label={`Jumlah ${r.name}`} value={r.amount || ''} placeholder="pilihan" onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))} style={{ flex: 1, minWidth: 0, border: 0, minHeight: 38, padding: '0 10px', outline: 'none', background: 'transparent', color: 'var(--ink)' }} />
            </label>
            <Btn size="sm" aria-label={`Buang ${r.name}`} onClick={() => remove(i)}>×</Btn>
          </div>
        ))}
        <Btn icon="plus" onClick={() => setRows([...rows, { name: '', amount: 0 }])} style={{ alignSelf: 'flex-start' }}>Tambah jenis lain</Btn>
      </div>
    </Card>
  );
}
