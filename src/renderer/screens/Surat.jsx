// Tugas Saya · Surat JPN / PPD (mockup 23) — snap surat dengan telefon atau muat naik PDF; salinan automatik ke Google Drive.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { api, sys, Btn, Card, Empty, Icon, Modal, useApp, useData, Loading, fmtDate, todayIso, processImages, fileToBase64 } from '../ui';
import { onEvent } from '../bridge';

const SENDERS = ['JPN', 'PPD', 'KPM', 'Sekolah', 'Lain-lain'];
const SENDER_C = { JPN: ['#EAF2FF', '#1D4F91'], PPD: ['var(--gold-tt)', 'var(--link)'], KPM: ['var(--ok-bg)', 'var(--ok)'], Sekolah: ['var(--line-3)', 'var(--ink-2)'], 'Lain-lain': ['var(--line-3)', 'var(--ink-2)'] };
const kb = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const daysTo = (d) => Math.round((new Date(d + 'T00:00:00') - new Date(todayIso() + 'T00:00:00')) / 86400000);
const b64Blob = (b64, type) => { const s = atob(b64); const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type }); };
const safeName = (s) => String(s).replace(/[\\/]+/g, '-').trim();

function dueInfo(l) {
  if (!l.due_date) return { text: 'Untuk makluman / simpanan', color: 'var(--mut)', urgent: false };
  const n = daysTo(l.due_date);
  if (n < 0) return { text: `Tarikh tindakan ${fmtDate(l.due_date)} (lepas)`, color: 'var(--mut)', urgent: false };
  return { text: n === 0 ? 'Tindakan HARI INI' : `Tindakan sebelum ${fmtDate(l.due_date)} · ${n} hari lagi`, color: n <= 14 ? 'var(--err, #A3261B)' : 'var(--ink-2)', urgent: n <= 14 };
}

export default function Surat({ role, onCount }) {
  const app = useApp();
  const list = useData(() => api('letters.list', { role_id: role.id }), [role.id]);
  const drive = useData(() => sys('drive.status').catch(() => ({ connected: false })), []);
  const [sel, setSel] = useState(null);
  const [filter, setFilter] = useState('Semua');
  const [qq, setQq] = useState('');
  const [modal, setModal] = useState(null); // {kind:'snap'} | {kind:'upload'} | {kind:'form', src} | {kind:'edit', letter}
  useEffect(() => onEvent((type, p) => { if (type === 'surat' && p.drive) list.reload(); }), []); // eslint-disable-line
  const rows = list.data || [];
  useEffect(() => { if (onCount) onCount(rows.length); }, [rows.length]); // eslint-disable-line
  const shown = rows.filter((l) => (filter === 'Semua' || l.sender === filter) && (!qq || `${l.title} ${l.ref || ''}`.toLowerCase().includes(qq.toLowerCase())));
  const cur = rows.find((l) => l.id === sel) || shown[0] || null;
  if (!list.data) return <Loading />;
  const connected = drive.data && drive.data.connected;
  const synced = rows.filter((l) => l.drive_at).length;
  const urgent = rows.filter((l) => dueInfo(l).urgent).length;
  const counts = rows.reduce((m, l) => ({ ...m, [l.sender]: (m[l.sender] || 0) + 1 }), { Semua: rows.length });
  const saved = async (l) => {
    setModal(null); setSel(l.id); setFilter('Semua'); await list.reload();
    app.toast('Surat disimpan');
    sys('letters.mirror', { id: l.id }).then(() => list.reload()).catch(() => {});
  };
  const stat = (label, value, sub, dark) => (
    <div style={{ flex: '1 1 200px', background: dark ? 'var(--ink)' : 'var(--surface)', color: dark ? '#fff' : 'var(--ink)', border: dark ? 0 : '1px solid var(--line)', borderRadius: 12, padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 3 }}>
      <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.6, color: dark ? 'var(--gold)' : 'var(--mut)' }}>{label}</span>
      <span className="mono" style={{ fontSize: 24, fontWeight: 700 }}>{value}</span>
      <span style={{ fontSize: 12, color: dark ? '#CFCFCF' : 'var(--mut)' }}>{sub}</span>
    </div>
  );
  return <>
    <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
      {stat('JUMLAH SURAT', rows.length, 'Tugas ini sahaja')}
      {stat('PERLU TINDAKAN', urgent, 'Tarikh akhir dalam 14 hari · peringatan 3 hari sebelum', true)}
      {stat('SALINAN GOOGLE DRIVE', <>{synced}<span style={{ fontSize: 13, color: 'var(--mut)' }}> / {rows.length} disalin</span></>,
        !connected ? <>Google Drive belum disambung · <a href="#/drive">Sambung</a></> : synced === rows.length ? 'Semua surat ada salinan dalam Drive' : `${rows.length - synced} menunggu · dimuat naik automatik bila ada internet`)}
    </div>
    <div className="row" style={{ gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <div style={{ flex: '3 1 520px', minWidth: 0 }}>
        <Card title="Surat rasmi" pad={false} actions={<><Btn size="sm" icon="phone" onClick={() => setModal({ kind: 'snap' })}>Snap dari telefon</Btn><Btn size="sm" kind="primary" icon="upload" onClick={() => setModal({ kind: 'upload' })}>Muat naik PDF</Btn></>}>
          <div className="row" style={{ gap: 6, padding: '10px 18px', borderBottom: '1px solid var(--line-3)', flexWrap: 'wrap', alignItems: 'center' }}>
            {['Semua', 'JPN', 'PPD', 'KPM', 'Sekolah'].map((f) => <button key={f} type="button" className={`chip ${filter === f ? 'on' : ''}`} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f} <span className="mono" style={{ opacity: 0.7 }}>{counts[f] || 0}</span></button>)}
            <input className="inp" aria-label="Cari surat" placeholder="Cari perkara / no. rujukan…" value={qq} onChange={(e) => setQq(e.target.value)} style={{ marginLeft: 'auto', width: 230, minHeight: 34 }} />
          </div>
          {!rows.length ? <Empty title="Belum ada surat">Snap surat daripada JPN / PPD dengan telefon, atau muat naik fail PDF. Semua surat tugas ini tersimpan di sini.</Empty>
            : !shown.length ? <Empty title="Tiada surat sepadan" />
              : shown.map((l) => { const on = cur && cur.id === l.id; const due = dueInfo(l); return (
                <button key={l.id} type="button" aria-pressed={on} onClick={() => setSel(l.id)} style={{ width: '100%', textAlign: 'left', display: 'flex', gap: 12, alignItems: 'center', padding: '11px 18px', border: 0, borderTop: '1px solid var(--line-3)', borderLeft: `4px solid ${on ? 'var(--gold)' : 'transparent'}`, background: on ? 'var(--gold-tt)' : 'var(--surface)', font: 'inherit', color: 'inherit', cursor: 'pointer' }}>
                  <span aria-hidden="true" className="mono" style={{ flex: '0 0 36px', height: 44, borderRadius: 5, border: '1px solid var(--line)', background: '#fff', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', paddingBottom: 3, fontSize: 9, fontWeight: 700, color: l.source === 'pdf' ? '#A3261B' : '#1D4F91' }}>{l.source === 'pdf' ? 'PDF' : 'FOTO'}</span>
                  <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}><b style={{ fontWeight: 600 }}>{l.title}</b><span style={{ fontSize: 12, color: 'var(--mut)' }}>{[l.ref && <span key="r" className="mono">{l.ref}</span>, l.letter_date ? fmtDate(l.letter_date) : null, `${l.pages} hlm`].filter(Boolean).reduce((a, x, i) => (i ? [...a, ' · ', x] : [x]), [])}</span></span>
                  <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 6, background: SENDER_C[l.sender][0], color: SENDER_C[l.sender][1] }}>{l.sender}</span>
                  <span style={{ flex: '0 0 150px', fontSize: 12, fontWeight: 600, color: due.color }}>{due.text}</span>
                  <span title={l.drive_at ? 'Disalin ke Google Drive' : 'Belum disalin ke Google Drive'} aria-label={l.drive_at ? 'Disalin ke Google Drive' : 'Belum disalin ke Google Drive'} style={{ flex: '0 0 30px', display: 'inline-flex', alignItems: 'center', gap: 1, fontSize: 11, fontWeight: 700, color: l.drive_at ? 'var(--ok)' : 'var(--mut-2)' }}><Icon name="cloud" size={16} />{l.drive_at ? '✓' : ''}</span>
                </button>); })}
        </Card>
      </div>
      <div style={{ flex: '2 1 360px', minWidth: 0 }}>{cur ? <Preview key={cur.id} l={cur} role={role} connected={connected} onEdit={() => setModal({ kind: 'edit', letter: cur })} onChanged={list.reload} /> : <Card title="Pratonton"><Empty title="Pilih surat untuk melihat" /></Card>}</div>
    </div>
    <div className="note"><b>Di mana surat disimpan?</b> Fail asal disimpan dalam komputer ini (folder data MyKlas), jadi boleh dibuka tanpa internet. Setiap surat baharu <b>disalin automatik</b> ke Google Drive dalam <b>MyKlas › Surat Rasmi › {safeName(role.name)}</b>. Jika tiada internet, salinan ditangguh dan dimuat naik bila talian kembali. Di komputer baharu, selepas pulih sandaran, tekan <b>Muat turun daripada Google Drive</b> pada surat.</div>
    {modal && modal.kind === 'snap' && <SnapModal onClose={() => setModal(null)} onNext={(src) => setModal({ kind: 'form', src })} />}
    {modal && modal.kind === 'upload' && <UploadModal onClose={() => setModal(null)} onNext={(src) => setModal({ kind: 'form', src })} />}
    {modal && (modal.kind === 'form' || modal.kind === 'edit') && <LetterForm role={role} src={modal.src} letter={modal.letter} onClose={() => { if (modal.src && modal.src.token) api('letters.snapDiscard', { token: modal.src.token }).catch(() => {}); setModal(null); }} onSaved={saved} />}
  </>;
}

function Preview({ l, role, connected, onEdit, onChanged }) {
  const app = useApp();
  const [url, setUrl] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let u = null, alive = true;
    if (l.exists) api('letters.file', { id: l.id }).then((f) => { if (!alive) return; u = URL.createObjectURL(b64Blob(f.base64, 'application/pdf')); setUrl(u); }).catch(() => {});
    return () => { alive = false; if (u) URL.revokeObjectURL(u); };
  }, [l.id, l.exists]);
  const due = dueInfo(l);
  const saveCopy = async () => { try { const f = await api('letters.file', { id: l.id }); await sys('saveFile', { defaultPath: f.name, filters: [{ name: 'PDF', extensions: ['pdf'] }], base64: f.base64 }); } catch (e) { app.fail(e); } };
  const open = async () => { try { await sys('letters.open', { id: l.id }); } catch (e) { if (url) window.open(url); else app.fail(e); } };
  const del = async () => {
    if (!confirm(`Padam surat "${l.title}" daripada MyKlas?${l.drive_at ? '\n\nSalinan dalam Google Drive tidak dipadam.' : ''}`)) return;
    await api('letters.remove', { id: l.id }); app.toast('Surat dipadam'); onChanged();
  };
  const fetchDrive = async () => { setBusy(true); try { await sys('letters.fetchDrive', { id: l.id }); app.toast('Surat dimuat turun daripada Google Drive'); onChanged(); } catch (e) { app.fail(e); } setBusy(false); };
  const row = (k, v, style) => <><dt style={{ color: 'var(--mut)' }}>{k}</dt><dd style={{ margin: 0, ...style }}>{v}</dd></>;
  return (
    <Card title="Pratonton" pad={false} actions={<span className="mono" style={{ fontSize: 12, color: 'var(--mut)' }}>{l.pages} hlm · {kb(l.size)}</span>}>
      <div style={{ background: 'var(--line-3)', padding: 12, display: 'flex', justifyContent: 'center' }}>
        {!l.exists ? (
          <div className="col" style={{ gap: 10, alignItems: 'center', textAlign: 'center', padding: '30px 16px', fontSize: 13 }}>
            <b>Fail surat tiada dalam komputer ini</b>
            <span style={{ color: 'var(--mut)' }}>{l.drive_at ? 'Salinan ada dalam Google Drive.' : 'Surat ini belum disalin ke Google Drive.'}</span>
            {l.drive_at && <Btn kind="primary" disabled={busy || !connected} onClick={fetchDrive}>{busy ? 'Memuat turun…' : 'Muat turun daripada Google Drive'}</Btn>}
            {l.drive_at && !connected && <a href="#/drive">Sambung Google Drive dahulu</a>}
          </div>
        ) : url ? <iframe title={`Surat ${l.title}`} src={`${url}#toolbar=0&view=FitH`} style={{ width: '100%', height: 420, border: '1px solid var(--line)', background: '#fff' }} />
          : l.thumb ? <img src={l.thumb} alt={`Halaman 1 ${l.title}`} style={{ maxWidth: '100%', maxHeight: 420, boxShadow: '0 2px 10px rgba(0,0,0,.15)' }} /> : <Loading />}
      </div>
      <dl style={{ margin: 0, padding: '14px 18px', display: 'grid', gridTemplateColumns: '110px 1fr', gap: '7px 10px', fontSize: 13.5 }}>
        {row('Perkara', l.title, { fontWeight: 600 })}
        {row('Daripada', `${l.senderLong} (${l.sender})`)}
        {row('No. rujukan', l.ref || '—', { fontFamily: 'var(--mono, monospace)' })}
        {row('Tarikh surat', `${l.letter_date ? fmtDate(l.letter_date) : '—'}${l.recv_date ? ` · diterima ${fmtDate(l.recv_date)}` : ''}`)}
        {row('Tindakan', due.text, { fontWeight: 600, color: due.color })}
        {l.activity && row('Aktiviti', l.activity)}
        {row('Fail', `${l.source === 'pdf' ? 'PDF dimuat naik' : l.source === 'gambar' ? 'Gambar → PDF' : 'Snap telefon → PDF'} · ${l.pages} halaman · ${kb(l.size)}`)}
      </dl>
      <div style={{ margin: '0 18px 14px', padding: '10px 12px', borderRadius: 8, background: l.drive_at ? 'var(--ok-bg)' : 'var(--warn-bg)', fontSize: 12.5, lineHeight: 1.45 }}>
        <b>{l.drive_at ? `Disalin ke Google Drive · ${fmtDate(l.drive_at.slice(0, 10))}` : connected ? 'Menunggu — akan dimuat naik automatik' : 'Belum disalin — Google Drive belum disambung'}</b><br />
        <span className="mono" style={{ fontSize: 11.5, wordBreak: 'break-all' }}>MyKlas/Surat Rasmi/{safeName(role.name)}/{l.drive_name || l.name}</span>
      </div>
      <div className="row" style={{ gap: 8, padding: '0 18px 16px', flexWrap: 'wrap' }}>
        <Btn kind="primary" disabled={!l.exists} onClick={open}>Buka</Btn>
        <Btn disabled={!l.exists} onClick={saveCopy}>Simpan salinan…</Btn>
        <Btn onClick={onEdit}>Ubah butiran</Btn>
        <Btn kind="danger" onClick={del}>Padam</Btn>
      </div>
    </Card>
  );
}

function SnapModal({ onClose, onNext }) {
  const app = useApp();
  const [sess, setSess] = useState(null);
  const [err, setErr] = useState(null);
  const [pages, setPages] = useState([]);
  const [clean, setClean] = useState(true);
  const [busy, setBusy] = useState(false);
  const tok = useRef(null); const next = useRef(false);
  const load = (token = tok.current, c = clean) => token && api('letters.snapPages', { token, clean: c }).then(setPages).catch(() => {});
  useEffect(() => {
    sys('surat.open', {}).then((s) => { tok.current = s.token; setSess(s); }).catch((e) => setErr(e.message));
    const off = onEvent((type, p) => { if (type === 'surat' && p.token && p.token === tok.current) load(); });
    return () => { off(); if (tok.current) { sys('surat.close', { token: tok.current }).catch(() => {}); if (!next.current) api('letters.snapDiscard', { token: tok.current }).catch(() => {}); } };
  }, []); // eslint-disable-line
  useEffect(() => { load(tok.current, clean); }, [clean]); // eslint-disable-line
  const edit = async (i, op) => { await api('letters.snapEdit', { token: tok.current, i, op }); load(); };
  const fromPc = async () => {
    setBusy(true);
    try {
      const { photos, errors } = await processImages(await sys('pickImages', { title: 'Pilih gambar halaman surat', max: 20 }));
      if (photos.length) { await api('letters.addImages', { token: tok.current, images: photos.map((d) => ({ base64: d.split(',')[1] })) }); load(); }
      if (errors.length) app.fail(new Error(errors[0]));
    } catch (e) { app.fail(e); }
    setBusy(false);
  };
  return (
    <Modal wide title="Snap surat dari telefon" sub="Ambil gambar setiap halaman · semua halaman digabung menjadi satu PDF" onClose={onClose}
      footer={<><span style={{ fontSize: 13, color: 'var(--mut)' }}>{pages.length} halaman → <b>1 fail PDF</b></span><div className="row"><Btn onClick={onClose}>Batal</Btn><Btn kind="primary" disabled={!pages.length} onClick={() => { next.current = true; onNext({ token: tok.current, clean, source: 'snap', pages: pages.length }); }}>Seterusnya: isi butiran surat →</Btn></div></>}>
      <div className="row" style={{ gap: 22, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div className="col" style={{ flex: '0 0 220px', gap: 10, fontSize: 12.5, lineHeight: 1.5 }}>
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.6, color: 'var(--mut)' }}>1 · IMBAS KOD QR</span>
          {err ? <div className="note warn">{err}</div> : sess ? <img src={sess.qr} alt="Kod QR untuk telefon" style={{ width: 200, height: 200, border: '8px solid #fff', borderRadius: 10, boxShadow: '0 0 0 1px var(--line)' }} /> : <Loading />}
          <span>Buka kamera telefon → imbas kod → halaman <b>MyKlas Snap Surat</b> dibuka. Tiada apl perlu dipasang.</span>
          {sess && <span className="mono" data-testid="snap-url" style={{ fontSize: 11, color: 'var(--mut)', wordBreak: 'break-all' }}>{sess.url}</span>}
          <span style={{ color: 'var(--mut)' }}>Telefon &amp; komputer mesti dalam Wi-Fi / hotspot yang sama (seperti Imbas OMR).</span>
          <button type="button" className="linkbtn" disabled={busy} onClick={fromPc} style={{ alignSelf: 'flex-start', border: 0, background: 'transparent', padding: 0, color: 'var(--link)', textDecoration: 'underline', cursor: 'pointer', font: 'inherit' }}>{busy ? 'Memproses gambar…' : 'atau pilih gambar dari komputer'}</button>
        </div>
        <div className="col" style={{ flex: '1 1 340px', gap: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.6, color: 'var(--mut)' }}>2 · HALAMAN DITERIMA</span>
          {!pages.length ? <Empty title="Menunggu gambar daripada telefon…">Setiap halaman muncul di sini sebaik sahaja dihantar.</Empty> : (
            <div className="row" style={{ gap: 12, flexWrap: 'wrap', alignItems: 'flex-start' }}>
              {pages.map((p) => (
                <div key={p.i + p.thumb.length} className="col" style={{ width: 124, gap: 6, alignItems: 'center' }}>
                  <img src={p.thumb} alt={`Halaman ${p.i + 1}`} style={{ width: 124, height: 164, objectFit: 'contain', background: '#fff', border: '1px solid var(--line)', borderRadius: 6 }} />
                  <div className="row" style={{ gap: 4, alignItems: 'center', flexWrap: 'nowrap', fontSize: 12 }}>
                    <b style={{ whiteSpace: 'nowrap' }}>Hlm {p.i + 1}</b>
                    {p.i > 0 && <Btn size="sm" aria-label={`Alih halaman ${p.i + 1} ke depan`} title="Alih ke depan" onClick={() => edit(p.i, 'up')}>←</Btn>}
                    <Btn size="sm" aria-label={`Pusing halaman ${p.i + 1}`} title="Pusing 90°" onClick={() => edit(p.i, 'rotate')}>⟳</Btn>
                    <Btn size="sm" aria-label={`Buang halaman ${p.i + 1}`} title="Buang" onClick={() => edit(p.i, 'remove')}>×</Btn>
                  </div>
                </div>
              ))}
            </div>
          )}
          <label className="check" style={{ fontSize: 13 }}><input type="checkbox" checked={clean} onChange={(e) => setClean(e.target.checked)} />Jelaskan tulisan (hitam-putih) — latar kertas diputihkan, saiz fail lebih kecil</label>
        </div>
      </div>
    </Modal>
  );
}

function UploadModal({ onClose, onNext }) {
  const app = useApp();
  const inp = useRef(null);
  const [over, setOver] = useState(false);
  const take = async (f) => {
    if (!f) return;
    if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') return app.fail(new Error('Pilih fail PDF. Untuk gambar surat, guna Snap dari telefon (boleh juga pilih gambar dari komputer).'));
    if (f.size > 25 * 1024 * 1024) return app.fail(new Error('Fail PDF terlalu besar (maksimum 25 MB)'));
    onNext({ pdf: await fileToBase64(f), fileName: f.name, size: f.size, source: 'pdf' });
  };
  return (
    <Modal title="Muat naik surat (PDF)" onClose={onClose} footer={<Btn onClick={onClose}>Batal</Btn>}>
      <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files[0]); }}
        style={{ border: '1.5px dashed var(--gold)', background: over ? 'var(--gold-tt)' : 'var(--bg)', borderRadius: 12, padding: '34px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, textAlign: 'center' }}>
        <b style={{ fontSize: 15 }}>Seret fail PDF surat ke sini</b>
        <span style={{ fontSize: 13, color: 'var(--mut)' }}>cth. surat yang diterima melalui e-mel atau dimuat turun daripada portal (maks 25 MB)</span>
        <Btn kind="primary" icon="upload" onClick={() => inp.current.click()}>Pilih fail PDF…</Btn>
        <input ref={inp} type="file" accept="application/pdf,.pdf" aria-label="Pilih fail PDF" style={{ display: 'none' }} onChange={(e) => take(e.target.files[0])} />
      </div>
    </Modal>
  );
}

function LetterForm({ role, src, letter, onClose, onSaved }) {
  const app = useApp();
  const acts = useData(() => api('roles.detail', { id: role.id }).then((r) => r.activities), [role.id]);
  const [f, setF] = useState(() => letter
    ? { title: letter.title, sender: letter.sender, ref: letter.ref || '', letter_date: letter.letter_date || '', due_date: letter.due_date || '', activity_id: letter.activity_id || '', remind: !!letter.event_id }
    : { title: '', sender: 'PPD', ref: '', letter_date: todayIso(), due_date: '', activity_id: '', remind: true });
  const [busy, setBusy] = useState(false);
  const up = (p) => setF((x) => ({ ...x, ...p }));
  const name = useMemo(() => `${[f.letter_date, f.sender, f.title.trim()].filter(Boolean).join(' ').replace(/[\\/:*?"<>|]+/g, ' ') || 'Surat'}.pdf`, [f]);
  const save = async () => {
    setBusy(true);
    try {
      const body = { ...f, activity_id: f.activity_id || null };
      const l = letter ? await api('letters.update', { id: letter.id, ...body }) : await api('letters.add', { role_id: role.id, ...body, ...(src.pdf ? { pdf: src.pdf } : { token: src.token, clean: src.clean, source: src.source }) });
      onSaved(l);
    } catch (e) { app.fail(e); setBusy(false); }
  };
  const lab = { fontSize: 12, fontWeight: 700, letterSpacing: 0.6, color: 'var(--mut)' };
  return (
    <Modal wide title={letter ? 'Ubah butiran surat' : 'Simpan surat rasmi'} sub={role.name} onClose={onClose}
      footer={<><span /><div className="row"><Btn onClick={onClose}>Batal</Btn><Btn kind="primary" disabled={busy || !f.title.trim()} onClick={save}>{busy ? 'Menyimpan…' : letter ? 'Simpan perubahan' : 'Simpan surat'}</Btn></div></>}>
      {src && <div className="row" style={{ gap: 14, alignItems: 'center', flexWrap: 'nowrap', border: '1.5px dashed var(--gold)', background: 'var(--gold-tt)', borderRadius: 10, padding: '12px 16px' }}>
        <span aria-hidden="true" className="mono" style={{ flex: '0 0 36px', height: 44, borderRadius: 5, border: '1px solid var(--line)', background: '#fff', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', paddingBottom: 3, fontSize: 9, fontWeight: 700, color: '#A3261B' }}>PDF</span>
        <div className="col" style={{ gap: 2 }}><b>{src.pdf ? src.fileName : `Snap telefon · ${src.pages} halaman`}</b><span style={{ fontSize: 12, color: 'var(--mut)' }}>{src.pdf ? kb(src.size) : `Digabung menjadi satu PDF${src.clean ? ' · tulisan dijelaskan' : ''}`}</span></div>
      </div>}
      <div className="col" style={{ gap: 6 }}><span style={lab}>DARIPADA</span>
        <div className="row" style={{ gap: 6 }}>{SENDERS.map((s) => <button key={s} type="button" className={`chip ${f.sender === s ? 'on' : ''}`} aria-pressed={f.sender === s} onClick={() => up({ sender: s })}>{s}</button>)}</div>
      </div>
      <label className="f"><span>Perkara</span><input className="inp" value={f.title} placeholder="cth. Pertandingan Robotik Peringkat Daerah 2026" onChange={(e) => up({ title: e.target.value })} autoFocus /></label>
      <div className="grid g2" style={{ gap: 12 }}>
        <label className="f"><span>No. rujukan surat</span><input className="inp mono" value={f.ref} placeholder="cth. PPD.KT.600-1/4/2 (18)" onChange={(e) => up({ ref: e.target.value })} /></label>
        <label className="f"><span>Tarikh surat</span><input className="inp" type="date" value={f.letter_date} onChange={(e) => up({ letter_date: e.target.value })} /></label>
        <label className="f"><span>Tindakan sebelum (pilihan)</span><input className="inp" type="date" value={f.due_date} onChange={(e) => up({ due_date: e.target.value })} /></label>
        <label className="f"><span>Kaitkan dengan aktiviti (pilihan)</span><select className="inp" value={f.activity_id} onChange={(e) => up({ activity_id: e.target.value })}><option value="">— Tiada —</option>{(acts.data || []).map((a) => <option key={a.id} value={a.id}>{a.title}{a.date ? ` · ${fmtDate(a.date)}` : ''}</option>)}</select></label>
      </div>
      <label className="check" style={{ opacity: f.due_date ? 1 : 0.5 }}><input type="checkbox" disabled={!f.due_date} checked={!!f.remind && !!f.due_date} onChange={(e) => up({ remind: e.target.checked })} />Ingatkan saya 3 hari sebelum tarikh tindakan (Papan Pemuka &amp; notifikasi Windows)</label>
      {!letter && <div style={{ padding: '10px 12px', borderRadius: 8, background: 'var(--ok-bg)', fontSize: 12.5, lineHeight: 1.45 }}>Akan disalin ke Google Drive: <span className="mono" style={{ fontSize: 11.5, wordBreak: 'break-all' }}>MyKlas/Surat Rasmi/{safeName(role.name)}/{name}</span></div>}
    </Modal>
  );
}
