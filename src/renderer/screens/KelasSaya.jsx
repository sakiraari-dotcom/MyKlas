import React, { useState } from 'react';
import { api, sys, Btn, Card, Empty, Field, Modal, Page, Stat, useApp, useData, rm, Loading } from '../ui';
import logoLight from '../assets/logo-light.svg';

export default function KelasSaya({ query }) {
  const app = useApp();
  const tab = query.tab || 'murid';
  const mc = app.myClass;
  if (!mc) return <Page title="Kelas Saya"><Card><Empty title='Menu "Kelas Saya" hanya untuk guru kelas' action={<a className="btn primary" href="#/profil">Buka Profil &amp; Tugasan</a>}>Tambah tugasan "Guru Kelas" dalam Profil &amp; Tugasan — menu akan muncul serta-merta.</Empty></Card></Page>;
  const tabs = [['murid', 'Murid & Pemulihan'], ['yuran', 'Kutipan Yuran'], ['tetapan', 'Tetapan Yuran'], ['resit', 'Resit']];
  return (
    <Page title={`${mc.name} · Sesi ${mc.session_year}`} crumb="KELAS SAYA · GURU KELAS"
      tabs={<div className="tabs no-print">{tabs.map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => (window.location.hash = `/kelas-saya?tab=${k}`)}>{l}</button>)}</div>}>
      {tab === 'murid' && <Remedial cid={mc.id} />}
      {tab === 'yuran' && <Fees cid={mc.id} />}
      {tab === 'tetapan' && <FeeSettings cid={mc.id} />}
      {tab === 'resit' && <Receipts cid={mc.id} query={query} />}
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
