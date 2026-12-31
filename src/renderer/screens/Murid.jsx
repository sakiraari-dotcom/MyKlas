import React, { useEffect, useState } from 'react';
import { api, sys, Avatar, Btn, Card, ClassPicker, Empty, Field, Icon, Modal, Page, useApp, useData, Loading, fmtDate, localDay } from '../ui';

export default function Murid({ query }) {
  const app = useApp();
  const classes = useData(() => api('classes.list'), []);
  const [cid, setCid] = useState(query.class ? Number(query.class) : null);
  const [open, setOpen] = useState(query.student ? Number(query.student) : null);
  const [adding, setAdding] = useState(false);
  const [newClass, setNewClass] = useState(false);
  const [filter, setFilter] = useState('');
  const [sel, setSel] = useState(() => new Set());
  const [bulk, setBulk] = useState(null); // 'padam' | 'pindah'
  const [remF, setRemF] = useState('Semua'); // tapis pemulihan (mockup 2c)
  const [manage, setManage] = useState(false); // Urus kelas (mockup 2b)
  const [delCls, setDelCls] = useState(null);
  const [bin, setBin] = useState(false); // Murid dikeluarkan
  const [menu, setMenu] = useState(null); // id murid yang menu ⋯ dibuka
  const [editS, setEditS] = useState(null);
  const [moveOne, setMoveOne] = useState(null);
  useEffect(() => { setSel(new Set()); }, [cid]);
  useEffect(() => { if (!cid && classes.data && classes.data[0]) setCid(classes.data[0].id); }, [classes.data, cid]);
  const list = useData(() => (cid ? api('students.list', { class_id: cid }) : Promise.resolve([])), [cid]);
  const removed = useData(() => (cid ? api('students.removed', { class_id: cid }) : Promise.resolve([])), [cid]);
  useEffect(() => { if (menu == null) return undefined; const h = () => setMenu(null); window.addEventListener('click', h); return () => window.removeEventListener('click', h); }, [menu]);
  const keluarkan = async (s) => {
    try {
      await api('students.remove', { id: s.id }); list.reload(); removed.reload(); classes.reload();
      app.toast(`${s.name} dikeluarkan daripada ${cls ? cls.name : 'kelas'}`, null, { label: 'Buat asal', onClick: async () => { try { await api('students.restore', { id: s.id }); list.reload(); removed.reload(); classes.reload(); } catch (e) { app.fail(e); } } });
    } catch (e) { app.fail(e); }
  };
  const cls = classes.data && classes.data.find((c) => c.id === cid);

  const doImport = async () => {
    const f = await sys('openFile', { title: 'Import senarai murid', filters: [{ name: 'Excel / CSV', extensions: ['xlsx', 'csv'] }] });
    if (!f) return;
    try {
      const rows = await sys('parseStudents', { base64: f.base64, name: f.name });
      const r = await api('students.import', { class_id: cid, rows });
      app.toast(`${r.added} murid diimport${r.skipped ? `, ${r.skipped} sudah wujud` : ''}`); list.reload(); classes.reload();
    } catch (e) { app.fail(e); }
  };
  const exportXlsx = async () => {
    const rows = (list.data || []).map((s) => ({ Bil: s.no, Nama: s.name, 'No. Matrik': s.matric, Jantina: s.gender || '', Penjaga: s.guardian_name || '', Telefon: s.guardian_phone || '', Bintang: s.stars }));
    await sys('exportXlsx', { sheets: [{ name: cls.name, rows }], defaultPath: `Murid ${cls.name}.xlsx` });
  };
  const renumber = async () => {
    if (!confirm('Susun semula nombor kelas ikut abjad? Ini hanya dibenarkan sebelum ada keputusan OMR.')) return;
    try { await api('students.renumber', { class_id: cid }); list.reload(); app.toast('Nombor disusun semula ikut abjad'); } catch (e) { app.fail(e); }
  };
  const remMatch = (s, f) => f === 'Semua' || (f === 'Pemulihan' ? !!s.remedial : s.remedial === f || s.remedial === 'Kedua-dua');
  const remCount = (f) => (list.data || []).filter((s) => remMatch(s, f)).length;
  const shown = (list.data || []).filter((s) => (!filter || s.name.toLowerCase().includes(filter.toLowerCase())) && remMatch(s, remF));
  const tagMany = async (v) => {
    try { const n = await api('students.setRemedialMany', { ids: [...sel], remedial: v }); app.toast(v ? `${n} murid ditanda pemulihan ${v}` : `Tanda pemulihan dibuang bagi ${n} murid`); setSel(new Set()); list.reload(); }
    catch (e) { app.fail(e); }
  };
  const allOn = shown.length > 0 && shown.every((s) => sel.has(s.id));
  const toggle = (id) => setSel((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toggleAll = () => setSel((p) => { const n = new Set(p); if (allOn) shown.forEach((s) => n.delete(s.id)); else shown.forEach((s) => n.add(s.id)); return n; });
  const picked = (list.data || []).filter((s) => sel.has(s.id));
  const afterBulk = () => { setSel(new Set()); list.reload(); removed.reload(); classes.reload(); };
  const binN = (removed.data || []).length;

  return (
    <Page title="Murid & Kelas" crumb={cls ? `${cls.name} · ${cls.n} murid · Sesi ${cls.session_year}` : 'Urus kelas dan senarai murid'}
      actions={<>
        <ClassPicker classes={classes.data} value={cid} onChange={setCid} />
        {classes.data && classes.data.length > 0 && <Btn icon="edit" onClick={() => setManage(true)}>Urus kelas</Btn>}
        <Btn icon="plus" onClick={() => setNewClass(true)}>Kelas baharu</Btn>
        {cid && binN > 0 && <Btn icon="box" onClick={() => setBin(true)}>Murid dikeluarkan <span className="badge" style={{ marginLeft: 4 }}>{binN}</span></Btn>}
        {cid && <><Btn icon="upload" onClick={doImport}>Import Excel/CSV</Btn><Btn kind="primary" icon="plus" onClick={() => setAdding(true)}>Tambah murid</Btn></>}
      </>}>
      {classes.data && !classes.data.length ? (
        <Card><Empty title="Belum ada kelas" action={<Btn kind="primary" onClick={() => setNewClass(true)}>Cipta kelas pertama</Btn>}>Cipta kelas (cth. "4 Bestari"), kemudian import senarai murid daripada Excel.</Empty></Card>
      ) : (
        <Card title={cls ? `Senarai murid ${cls.name}` : 'Senarai murid'} pad={false} actions={cid && <>
          <input className="inp" style={{ width: 200, minHeight: 34 }} placeholder="Tapis nama…" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Tapis nama" />
          <Btn size="sm" onClick={exportXlsx} icon="down">Eksport Excel</Btn><Btn size="sm" onClick={renumber}>Susun nombor ikut abjad</Btn>
          <a className="btn sm" href={`#/kad?class=${cid}`}>Jana kad matrik</a>
        </>}>
          {!list.data ? <Loading /> : !list.data.length ? <Empty title="Kelas ini belum ada murid" action={<Btn onClick={doImport} icon="upload">Import daripada Excel</Btn>}>Fail Excel/CSV dengan lajur Nama (dan pilihan: Jantina, Penjaga, Telefon). Nombor kelas diberi ikut abjad dan dikunci untuk sesi ini.</Empty> : (
            <div className="tw">
              {sel.size > 0 && (
                <div className="row between no-print" role="region" aria-label="Tindakan murid dipilih" style={{ padding: '10px 18px', background: 'var(--ink)', color: '#fff', gap: 10, flexWrap: 'wrap' }}>
                  <b style={{ fontSize: 14 }}>{sel.size} murid dipilih</b>
                  <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 13, color: '#CFCFCF' }}>Tanda pemulihan:</span>
                    {['BM', 'Matematik', 'Kedua-dua'].map((k) => <Btn key={k} size="sm" kind="gold" onClick={() => tagMany(k)}>{k}</Btn>)}
                    <Btn size="sm" kind="ghost" style={{ color: '#fff', border: '1px solid #5E5A52' }} onClick={() => tagMany(null)}>Buang tanda</Btn>
                    <span aria-hidden="true" style={{ width: 1, height: 22, background: '#5E5A52' }} />
                    <Btn size="sm" kind="gold" onClick={() => setBulk('pindah')}>Pindah ke kelas lain…</Btn>
                    <Btn size="sm" kind="danger" icon="trash" onClick={() => setBulk('padam')}>Padam</Btn>
                    <Btn size="sm" kind="ghost" style={{ color: '#fff' }} onClick={() => setSel(new Set())}>Batal pilihan</Btn>
                  </div>
                </div>
              )}
              <div className="row no-print" role="group" aria-label="Tapis pemulihan" style={{ gap: 6, padding: '10px 18px', borderBottom: '1px solid var(--line-3)', alignItems: 'center' }}>
                {['Semua', 'Pemulihan', 'BM', 'Matematik'].map((f) => <button key={f} type="button" className={`chip ${remF === f ? 'on' : ''}`} aria-pressed={remF === f} onClick={() => setRemF(f)}>{f} <span className="mono" style={{ opacity: 0.7 }}>{remCount(f)}</span></button>)}
                <span style={{ marginLeft: 'auto', fontSize: 12.5, color: 'var(--mut)' }}>Tanda kotak untuk tanda pemulihan, pindah atau padam beberapa murid sekali gus</span>
              </div>
              <table className="t">
              <thead><tr><th style={{ width: 36 }}><input type="checkbox" aria-label="Pilih semua murid" checked={allOn} onChange={toggleAll} style={{ width: 17, height: 17, accentColor: 'var(--ink)' }} /></th><th>No.</th><th>Nama</th><th>Pemulihan</th><th>No. Matrik</th><th>Penjaga</th><th>Telefon</th><th style={{ textAlign: 'right' }}>Bintang</th><th className="no-print" style={{ width: 70, textAlign: 'center' }}>Tindakan</th></tr></thead>
              <tbody>{shown.map((s) => (
                <tr key={s.id} onClick={() => setOpen(s.id)} style={{ cursor: 'pointer', background: sel.has(s.id) ? 'var(--gold-tt)' : undefined }}>
                  <td onClick={(e) => { e.stopPropagation(); toggle(s.id); }}><input type="checkbox" aria-label={`Pilih ${s.name}`} checked={sel.has(s.id)} onChange={() => {}} style={{ width: 17, height: 17, accentColor: 'var(--ink)', pointerEvents: 'none' }} /></td>
                  <td className="mono" style={{ fontWeight: 600 }}>{String(s.no).padStart(2, '0')}</td>
                  <td><span className="row" style={{ flexWrap: 'nowrap', gap: 10 }}><Avatar initials={s.initials} /><b style={{ fontWeight: 600 }}>{s.name}</b></span></td>
                  <td>{s.remedial ? <span className="col" style={{ gap: 2 }}><span className="badge dark" style={{ alignSelf: 'flex-start' }}>PEMULIHAN · {s.remedial}</span>{s.remedial_note && <span style={{ fontSize: 12, color: 'var(--mut)' }}>{s.remedial_note}</span>}</span> : <span style={{ color: 'var(--mut-2)' }}>—</span>}</td>
                  <td className="mono">{s.matric}</td><td>{s.guardian_name || '—'}</td><td className="mono">{s.guardian_phone || '—'}</td>
                  <td className="mono" style={{ textAlign: 'right' }}>{s.stars}</td>
                  <td className="no-print" style={{ textAlign: 'center', position: 'relative' }} onClick={(e) => e.stopPropagation()}>
                    <button type="button" className="btn ghost sm" aria-label={`Tindakan untuk ${s.name}`} aria-haspopup="menu" aria-expanded={menu === s.id} onClick={(e) => { e.stopPropagation(); setMenu(menu === s.id ? null : s.id); }} style={{ fontSize: 18, lineHeight: 1, padding: '2px 10px' }}>⋯</button>
                    {menu === s.id && (
                      <div role="menu" className="card" style={{ position: 'absolute', right: 12, top: '100%', zIndex: 30, minWidth: 230, padding: 6, textAlign: 'left', boxShadow: '0 12px 30px rgba(0,0,0,.16)' }}>
                        <RowItem icon="edit" onClick={() => { setMenu(null); setEditS(s); }}>Kemas kini maklumat</RowItem>
                        <RowItem icon="send" onClick={() => { setMenu(null); setMoveOne(s); }}>Pindah ke kelas lain…</RowItem>
                        <div style={{ height: 1, background: 'var(--line-3)', margin: '4px 0' }} />
                        <RowItem icon="box" danger onClick={() => { setMenu(null); keluarkan(s); }}>Keluarkan daripada kelas</RowItem>
                      </div>
                    )}
                  </td>
                </tr>))}
              </tbody></table></div>
          )}
        </Card>
      )}
      <div className="note">Nombor kelas = Nombor murid pada borang OMR. Nombor dikunci dalam satu sesi; murid baharu menerima nombor seterusnya supaya nombor murid lain tidak berubah. Data disimpan dalam komputer ini sahaja.</div>
      {adding && <StudentForm class_id={cid} onClose={() => setAdding(false)} onSaved={() => { list.reload(); classes.reload(); }} />}
      {newClass && <NewClass onClose={() => setNewClass(false)} onSaved={(id) => { classes.reload(); setCid(id); }} />}
      {bulk === 'padam' && <BulkDelete students={picked} cls={cls} onClose={() => setBulk(null)} onDone={afterBulk} />}
      {bulk === 'pindah' && <BulkMove students={picked} cls={cls} classes={classes.data || []} onClose={() => setBulk(null)} onDone={afterBulk} />}
      {editS && <StudentForm class_id={cid} student={editS} onClose={() => setEditS(null)} onSaved={() => list.reload()} />}
      {moveOne && <BulkMove students={[moveOne]} cls={cls} classes={classes.data || []} onClose={() => setMoveOne(null)} onDone={afterBulk} />}
      {manage && <ManageClasses classes={classes.data || []} onClose={() => setManage(false)} onChanged={() => { classes.reload(); list.reload(); }} onDelete={(c) => { setManage(false); setDelCls(c); }} />}
      {delCls && <DeleteClass cls={delCls} classes={classes.data || []} onClose={() => setDelCls(null)} onDone={(gone) => { setDelCls(null); if (gone === cid) setCid(null); classes.reload(); list.reload(); removed.reload(); }} />}
      {bin && cls && <RemovedStudents cls={cls} rows={removed.data || []} onClose={() => setBin(false)} onChanged={() => { removed.reload(); list.reload(); classes.reload(); }} />}
      {open && <Profile id={open} onClose={() => setOpen(null)} onChanged={() => { list.reload(); removed.reload(); classes.reload(); }} />}
    </Page>
  );
}

function RowItem({ icon, danger, onClick, children }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className="row" style={{ width: '100%', gap: 10, padding: '9px 10px', border: 0, borderRadius: 8, background: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: 13.5, color: danger ? '#A3261B' : 'var(--ink)', flexWrap: 'nowrap' }}
      onMouseEnter={(e) => { e.currentTarget.style.background = danger ? '#FFF1EB' : 'var(--line-3)'; }} onMouseLeave={(e) => { e.currentTarget.style.background = 'none'; }}>
      <Icon name={icon} size={16} />{children}
    </button>
  );
}

/** Urus kelas — namakan semula atau padam kelas sesi semasa (mockup 2b). */
function ManageClasses({ classes, onClose, onChanged, onDelete }) {
  const app = useApp();
  const [edit, setEdit] = useState(null); // { id, name }
  const save = async () => {
    try { await api('classes.rename', { id: edit.id, name: edit.name }); app.toast(`Kelas dinamakan semula: ${edit.name.trim()}`); setEdit(null); onChanged(); if (app.refresh) app.refresh(); } catch (e) { app.fail(e); }
  };
  const year = classes[0] ? classes[0].session_year : '';
  return (
    <Modal title="Urus kelas" sub={`Sesi ${year} · namakan semula atau padam kelas`} onClose={onClose} footer={<Btn onClick={onClose}>Tutup</Btn>}>
      <div className="col" style={{ gap: 8 }}>
        {classes.map((c) => (
          <div key={c.id} className="row between" style={{ border: '1px solid var(--line)', borderRadius: 12, padding: '10px 12px', gap: 10, flexWrap: 'nowrap' }}>
            {edit && edit.id === c.id ? (
              <>
                <input className="inp" autoFocus aria-label={`Nama baharu bagi ${c.name}`} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter' && edit.name.trim()) save(); if (e.key === 'Escape') { e.stopPropagation(); setEdit(null); } }} style={{ flex: 1, minHeight: 36 }} />
                <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}><Btn size="sm" onClick={() => setEdit(null)}>Batal</Btn><Btn size="sm" kind="primary" disabled={!edit.name.trim()} onClick={save}>Simpan</Btn></div>
              </>
            ) : (
              <>
                <div className="col" style={{ gap: 2 }}><b style={{ fontSize: 15 }}>{c.name}</b><span style={{ fontSize: 12.5, color: 'var(--mut)' }}>{c.n} murid · Kod {c.code || '—'}</span></div>
                <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                  <Btn size="sm" icon="edit" onClick={() => setEdit({ id: c.id, name: c.name })}>Namakan semula</Btn>
                  <Btn size="sm" kind="danger" icon="trash" onClick={() => onDelete(c)}>Padam</Btn>
                </div>
              </>
            )}
          </div>
        ))}
        <div className="note">Namakan semula mengemas kini kod kelas, tahun dan No. Matrik (cth. "4 Bestari" → "4 Cemerlang"); nombor murid dan rekod kekal. Kelas sesi lepas ada di <a href="#/naik-kelas">Naik Kelas &amp; Arkib</a>.</div>
      </div>
    </Modal>
  );
}

/** Padam kelas — pindah semua murid dahulu, atau padam beserta murid (taip nama untuk sahkan). */
function DeleteClass({ cls, classes, onClose, onDone }) {
  const app = useApp();
  const others = classes.filter((c) => c.id !== cls.id);
  const im = useData(() => api('classes.impact', { id: cls.id }), [cls.id]);
  const [mode, setMode] = useState(others.length ? 'move' : 'all');
  const [to, setTo] = useState(others[0] ? others[0].id : '');
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  if (!im.data) return <Modal title={`Padam kelas ${cls.name}?`} onClose={onClose}><Loading /></Modal>;
  const d = im.data; const empty = !d.n && !d.removed;
  const ok = empty || (mode === 'move' ? !!to : typed.trim().toLowerCase() === cls.name.toLowerCase());
  const go = async () => {
    setBusy(true);
    try {
      const r = await api('classes.remove', empty ? { id: cls.id } : { id: cls.id, mode, to: Number(to), confirm: typed });
      const dest = others.find((c) => c.id === Number(to));
      app.toast(empty ? `Kelas ${cls.name} dipadam` : mode === 'move' ? `${r.moved} murid dipindah ke ${dest ? dest.name : 'kelas lain'} · kelas ${cls.name} dipadam` : `Kelas ${cls.name} dipadam · ${r.deleted} murid dipadam${r.kept ? ` · ${r.kept} dikeluarkan sahaja (ada resit yuran)` : ''}`);
      onDone(cls.id); if (app.refresh) app.refresh();
    } catch (e) { app.fail(e); }
    setBusy(false);
  };
  const opt = (v, title, children, disabled) => (
    <label className="col" style={{ gap: 8, border: `1.5px solid ${mode === v ? (v === 'all' ? '#C8452B' : 'var(--ink)') : 'var(--line)'}`, background: mode === v && v === 'all' ? '#FFF6F2' : undefined, borderRadius: 12, padding: '12px 14px', cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.5 : 1 }}>
      <span className="row" style={{ gap: 10, flexWrap: 'nowrap', alignItems: 'flex-start' }}>
        <input type="radio" name="padam-kelas" checked={mode === v} disabled={disabled} onChange={() => setMode(v)} style={{ marginTop: 3, accentColor: v === 'all' ? '#C8452B' : 'var(--ink)' }} />
        <b style={{ fontSize: 14.5, color: v === 'all' ? '#A3261B' : undefined }}>{title}</b>
      </span>
      {mode === v && <div style={{ paddingLeft: 26 }}>{children}</div>}
    </label>
  );
  return (
    <Modal title={`Padam kelas ${cls.name}?`} sub={empty ? 'Kelas ini tiada murid' : `Kelas ini masih ada ${d.n} murid${d.removed ? ` (+${d.removed} dikeluarkan)` : ''}`} onClose={onClose}
      footer={<><Btn onClick={onClose}>Batal</Btn><Btn kind={mode === 'all' || empty ? 'danger' : 'primary'} disabled={!ok || busy} onClick={go}>{busy ? 'Memproses…' : empty ? 'Padam kelas' : mode === 'move' ? 'Pindah murid & padam kelas' : 'Padam kelas & murid'}</Btn></>}>
      {empty ? <div className="note">Kelas kosong ini akan dipadam terus.</div> : (
        <div className="col" style={{ gap: 10 }}>
          {opt('move', 'Pindah semua murid ke kelas lain, kemudian padam kelas', <div className="col" style={{ gap: 8 }}>
            <span style={{ fontSize: 13, color: 'var(--mut)' }}>Bintang, PBD dan keputusan peperiksaan ikut murid. Sesuai jika kelas tersalah cipta.</span>
            <select className="inp" aria-label="Pindah ke kelas" value={to} onChange={(e) => setTo(e.target.value)}>{others.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.n} murid)</option>)}</select>
          </div>, !others.length)}
          {opt('all', 'Padam kelas beserta semua murid', <div className="col" style={{ gap: 8 }}>
            <span style={{ fontSize: 13 }}>Rekod berikut akan dipadam:</span>
            <div className="row" style={{ gap: 6 }}>
              {[[d.n + d.removed, 'murid'], [d.stars, 'bintang'], [d.pbd, 'TP PBD'], [d.exams, 'keputusan peperiksaan']].map(([n, k]) => <span key={k} className="chip" style={{ cursor: 'default', borderColor: '#F3C9B5', background: '#fff' }}><b className="mono">{n}</b>&nbsp;{k}</span>)}
            </div>
            {d.receipts > 0 && <span style={{ fontSize: 12.5, color: '#7A2A0C' }}>{d.receipts} murid ada resit yuran — rekod kewangan disimpan (murid itu dikeluarkan sahaja).</span>}
            <Field label="Taip nama kelas untuk sahkan"><input className="inp" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={cls.name} aria-label="Taip nama kelas untuk sahkan" /></Field>
          </div>)}
          <div className="note">🛡 Sandaran automatik dibuat sebelum memadam — boleh dipulihkan di Tetapan › Sandaran.</div>
        </div>
      )}
    </Modal>
  );
}

/** Murid dikeluarkan — disembunyikan daripada senarai tetapi rekod disimpan; boleh dipulihkan atau dipadam kekal. */
function RemovedStudents({ cls, rows, onClose, onChanged }) {
  const app = useApp();
  const [confirmId, setConfirmId] = useState(null);
  const restore = async (r) => { try { await api('students.restore', { id: r.id }); app.toast(`${r.name} dipulihkan ke ${cls.name}`); onChanged(); } catch (e) { app.fail(e); } };
  const purge = async (r) => { try { await api('students.purge', { id: r.id }); app.toast(`${r.name} dipadam kekal`); setConfirmId(null); onChanged(); } catch (e) { app.fail(e); setConfirmId(null); } };
  const dataTxt = (r) => [r.stars ? `${r.stars} bintang` : null, r.pbd ? `${r.pbd} TP PBD` : null, r.exams ? `${r.exams} keputusan` : null, r.receipts ? 'ada resit yuran' : null].filter(Boolean).join(' · ') || 'tiada rekod';
  return (
    <Modal title="Murid dikeluarkan" sub={`${cls.name} · murid yang dikeluarkan disembunyikan, rekod masih disimpan`} onClose={onClose} footer={<Btn onClick={onClose}>Tutup</Btn>}>
      <div className="col" style={{ gap: 8 }}>
        {!rows.length ? <Empty title="Tiada murid dikeluarkan" /> : rows.map((r) => (
          <div key={r.id} className="row between" style={{ border: '1px solid var(--line)', borderRadius: 12, padding: '10px 12px', gap: 10, flexWrap: 'nowrap' }}>
            <span className="row" style={{ gap: 10, flexWrap: 'nowrap' }}><Avatar initials={r.initials} />
              <span className="col" style={{ gap: 2 }}><b style={{ fontSize: 14.5 }}>{r.name}</b><span style={{ fontSize: 12.5, color: 'var(--mut)' }}>{r.removed_at ? `Dikeluarkan ${fmtDate(localDay(r.removed_at))}` : 'Dikeluarkan'} · {dataTxt(r)}</span></span></span>
            {confirmId === r.id ? (
              <span className="row" style={{ gap: 6, flexWrap: 'nowrap' }}><span style={{ fontSize: 12.5, color: '#A3261B' }}>Padam kekal?</span><Btn size="sm" onClick={() => setConfirmId(null)}>Batal</Btn><Btn size="sm" kind="danger" onClick={() => purge(r)}>Ya, padam</Btn></span>
            ) : (
              <span className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                <Btn size="sm" kind="primary" onClick={() => restore(r)}>Pulihkan</Btn>
                {!r.receipts && <Btn size="sm" kind="ghost" style={{ color: '#A3261B' }} onClick={() => setConfirmId(r.id)}>Padam kekal</Btn>}
              </span>
            )}
          </div>
        ))}
        <div className="note">Murid berpindah sekolah → <b>Keluarkan</b> (rekod disimpan, boleh dipulihkan). Nama tersalah masuk → <b>Padam kekal</b>.</div>
      </div>
    </Modal>
  );
}

/** Padam pukal — untuk nama yang tersalah masuk. (Idea baharu: tiada dalam mockup.) */
function BulkDelete({ students, cls, onClose, onDone }) {
  const app = useApp();
  const imp = useData(() => api('students.impact', { ids: students.map((s) => s.id) }), []);
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);
  const i = imp.data;
  const go = async () => {
    setBusy(true);
    try {
      const r = await api('students.removeMany', { ids: students.map((s) => s.id) });
      app.toast(`${r.deleted} murid dipadam${r.deactivated ? ` · ${r.deactivated} dikeluarkan sahaja (ada resit yuran)` : ''}`);
      onDone(); onClose();
    } catch (e) { app.fail(e); }
    setBusy(false);
  };
  const risky = i && i.withData > 0;
  return (
    <Modal title={`Padam ${students.length} murid?`} sub={cls ? `Daripada ${cls.name}` : ''} onClose={onClose}
      footer={<><Btn onClick={onClose}>Batal</Btn><Btn kind="danger" icon="trash" disabled={busy || !i || (risky && !ok)} onClick={go}>{busy ? 'Memadam…' : `Padam ${students.length} murid`}</Btn></>}>
      <div className="col" style={{ gap: 12 }}>
        <div style={{ maxHeight: 180, overflow: 'auto', border: '1px solid var(--line)', borderRadius: 10, padding: '6px 12px', fontSize: 13.5 }}>
          {students.map((s) => <div key={s.id} style={{ padding: '4px 0' }}><span className="mono" style={{ color: 'var(--mut)' }}>{String(s.no).padStart(2, '0')}</span> · {s.name}</div>)}
        </div>
        {!i ? <span style={{ color: 'var(--mut)' }}>Menyemak rekod…</span> : risky ? (
          <div className="note warn">
            <b>{i.withData} murid mempunyai rekod</b> yang juga akan dipadam: {i.stars} bintang, {i.pbd} TP PBD{i.exams ? `, dan ${i.exams} keputusan peperiksaan (dipindah ke senarai "perlu semak")` : ''}.
            <label className="check" style={{ marginTop: 8 }}><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />Saya faham rekod ini akan dipadam</label>
          </div>
        ) : <div className="note">Murid ini belum mempunyai bintang, PBD atau keputusan peperiksaan — selamat dipadam.</div>}
        {i && i.receipts > 0 && <div className="note">{i.receipts} murid mempunyai resit yuran — mereka hanya <b>dikeluarkan</b> daripada senarai supaya rekod kewangan kekal.</div>}
        <span style={{ fontSize: 12.5, color: 'var(--mut)' }}>Tersalah kelas? Guna <b>Pindah ke kelas lain</b> — nama tidak perlu ditaip semula. Selepas memadam, tekan "Susun nombor ikut abjad" jika mahu nombor kelas disusun semula.</span>
      </div>
    </Modal>
  );
}

/** Pindah pukal ke kelas lain — untuk nama yang dimasukkan ke kelas yang salah. (Idea baharu.) */
function BulkMove({ students, cls, classes, onClose, onDone }) {
  const app = useApp();
  const others = classes.filter((c) => !cls || c.id !== cls.id);
  const [to, setTo] = useState(others[0] ? others[0].id : '');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      const r = await api('students.moveMany', { ids: students.map((s) => s.id), class_id: Number(to) });
      app.toast(`${r.moved} murid dipindah ke ${r.class_name}${r.skipped.length ? ` · ${r.skipped.length} dilangkau (nama sudah ada di sana)` : ''}`);
      onDone(); onClose();
    } catch (e) { app.fail(e); }
    setBusy(false);
  };
  return (
    <Modal title={`Pindah ${students.length} murid ke kelas lain`} sub={cls ? `Daripada ${cls.name}` : ''} onClose={onClose}
      footer={<><Btn onClick={onClose}>Batal</Btn><Btn kind="primary" disabled={busy || !to} onClick={go}>{busy ? 'Memindah…' : 'Pindah'}</Btn></>}>
      <div className="col" style={{ gap: 12 }}>
        {!others.length ? <div className="note warn">Tiada kelas lain. Cipta kelas baharu dahulu.</div> : (
          <Field label="Pindah ke kelas"><select className="inp" value={to} onChange={(e) => setTo(e.target.value)}>{others.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.n} murid)</option>)}</select></Field>
        )}
        <div style={{ maxHeight: 180, overflow: 'auto', border: '1px solid var(--line)', borderRadius: 10, padding: '6px 12px', fontSize: 13.5 }}>
          {students.map((s) => <div key={s.id} style={{ padding: '4px 0' }}>{s.name}</div>)}
        </div>
        <div className="note">Murid menerima <b>nombor seterusnya</b> dalam kelas baharu dan No. Matrik dikemas kini. Bintang dan PBD ikut sekali. Nama yang sudah wujud dalam kelas itu dilangkau.</div>
      </div>
    </Modal>
  );
}

function NewClass({ onClose, onSaved }) {
  const app = useApp();
  const [name, setName] = useState('');
  const save = async () => { try { const r = await api('classes.add', { name }); onSaved(r.id); onClose(); } catch (e) { app.fail(e); } };
  return (
    <Modal title="Kelas baharu" onClose={onClose} footer={<><Btn onClick={onClose}>Batal</Btn><Btn kind="primary" onClick={save} disabled={!name.trim()}>Cipta kelas</Btn></>}>
      <Field label="Nama kelas" hint="Contoh: 4 Bestari, 5 Cemerlang, Tingkatan 2 Amanah"><input className="inp" autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && name.trim() && save()} /></Field>
    </Modal>
  );
}

function StudentForm({ class_id, student, onClose, onSaved }) {
  const app = useApp();
  const [f, setF] = useState(student || { name: '', gender: '', guardian_name: '', guardian_phone: '', notes: '' });
  const [err, setErr] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    if (!f.name.trim()) { setErr(true); return; }
    try { if (student) await api('students.update', { id: student.id, ...f }); else await api('students.add', { class_id, ...f }); onSaved(); onClose(); } catch (e) { app.fail(e); }
  };
  return (
    <Modal title={student ? 'Kemas kini murid' : 'Tambah murid'} onClose={onClose} footer={<><Btn onClick={onClose}>Batal</Btn><Btn kind="primary" onClick={save}>Simpan</Btn></>}>
      <Field label="Nama penuh *" error={err && !f.name.trim() ? 'Sila isi nama murid.' : null}><input className="inp" autoFocus value={f.name} onChange={set('name')} /></Field>
      <div className="grid g2" style={{ gap: 12 }}>
        <Field label="Jantina"><select className="inp" value={f.gender || ''} onChange={set('gender')}><option value="">—</option><option value="L">Lelaki</option><option value="P">Perempuan</option></select></Field>
        <Field label="Nama penjaga"><input className="inp" value={f.guardian_name || ''} onChange={set('guardian_name')} /></Field>
        <Field label="No. telefon penjaga" hint="Untuk menghantar laporan melalui WhatsApp"><input className="inp" value={f.guardian_phone || ''} onChange={set('guardian_phone')} placeholder="01X-XXX XXXX" /></Field>
      </div>
      <Field label="Catatan guru"><textarea className="inp" rows={2} value={f.notes || ''} onChange={set('notes')} /></Field>
    </Modal>
  );
}

function Profile({ id, onClose, onChanged }) {
  const app = useApp();
  const { data: s, reload } = useData(() => api('students.get', { id }), [id]);
  const [photo, setPhoto] = useState(null);
  const [edit, setEdit] = useState(false);
  useEffect(() => { api('students.photoData', { id }).then(setPhoto); }, [id]);
  const pickPhoto = async () => {
    const f = await sys('openFile', { title: 'Pilih gambar murid', filters: [{ name: 'Gambar', extensions: ['jpg', 'jpeg', 'png'] }] });
    if (!f) return;
    const ext = /png$/i.test(f.name) ? 'png' : 'jpeg';
    await api('students.setPhoto', { id, dataUrl: `data:image/${ext};base64,${f.base64}` });
    setPhoto(await api('students.photoData', { id }));
  };
  const remove = async () => { if (!confirm(`Keluarkan ${s.name} daripada kelas? Rekod lama disimpan dalam arkib.`)) return; await api('students.remove', { id }); onChanged(); onClose(); };
  if (!s) return null;
  return (
    <Modal wide title={s.name} sub={`${s.class_name} · Bil. ${String(s.no).padStart(2, '0')} · ${s.matric}`} onClose={onClose}
      footer={<><Btn kind="danger" onClick={remove} icon="trash">Keluarkan murid</Btn><div className="row"><Btn onClick={() => setEdit(true)} icon="edit">Kemas kini</Btn><a className="btn gold" href={`#/bintang?class=${s.class_id}&student=${s.id}`} onClick={onClose}>+ Bintang</a></div></>}>
      <div className="row" style={{ alignItems: 'flex-start', gap: 20 }}>
        <div className="col" style={{ alignItems: 'center', gap: 8 }}>
          {photo ? <img src={photo} alt={`Gambar ${s.name}`} style={{ width: 96, height: 128, objectFit: 'cover', borderRadius: 8 }} /> : <div style={{ width: 96, height: 128, borderRadius: 8, background: 'var(--gold-t)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28, fontWeight: 700, color: 'var(--gold-d)' }}>{s.initials}</div>}
          <Btn size="sm" onClick={pickPhoto}>{photo ? 'Tukar gambar' : 'Tambah gambar'}</Btn>
        </div>
        <div className="grid g3" style={{ flex: 1, gap: 12 }}>
          <div className="card stat"><span className="k">Bintang</span><span className="v">{s.starTotal}</span></div>
          <div className="card stat"><span className="k">Purata PBD</span><span className="v">{s.pbd.length ? (s.pbd.reduce((a, b) => a + b.tp, 0) / s.pbd.length).toFixed(1) : '—'}</span></div>
          <div className="card stat"><span className="k">Peperiksaan</span><span className="v">{s.exams.length}</span></div>
          <div className="col" style={{ gap: 4, gridColumn: '1 / -1', fontSize: 13.5 }}>
            <span><b>Penjaga:</b> {s.guardian_name || '—'} · {s.guardian_phone || '—'}</span>
            {s.notes && <span><b>Catatan:</b> {s.notes}</span>}
            {s.history.length > 1 && <span style={{ color: 'var(--mut)' }}>Sejarah kelas: {s.history.map((h) => `${h.session_year} ${h.class_name} (${h.no})`).join(' → ')}</span>}
          </div>
        </div>
      </div>
      <div className="grid g2">
        <Card title="Bintang terkini" pad={false}>{s.starLog.slice(0, 8).map((x) => <div key={x.id} className="row between" style={{ padding: '8px 18px', borderTop: '1px solid var(--line-3)' }}><span>{x.category}</span><span style={{ color: 'var(--mut)', fontSize: 12 }}>{fmtDate(x.date)} · +{x.count}</span></div>)}{!s.starLog.length && <Empty title="Belum ada bintang" />}</Card>
        <Card title="Keputusan peperiksaan" pad={false}>{s.exams.map((x, i) => <div key={i} className="row between" style={{ padding: '8px 18px', borderTop: '1px solid var(--line-3)' }}><span>{x.name} <span className="badge mute">{x.kind}</span></span><span className="mono">{x.mark_type === 'tp' ? `TP ${x.score}` : x.percent != null ? `${x.percent}%` : x.score}</span></div>)}{!s.exams.length && <Empty title="Belum ada keputusan" />}</Card>
      </div>
      <RemedialCard s={s} onSaved={() => { reload(); onChanged(); }} />
      <PbdProgress s={s} />
      {edit && <StudentForm student={s} onClose={() => setEdit(false)} onSaved={() => { reload(); onChanged(); }} />}
    </Modal>
  );
}

/** Perkembangan TP Semasa bagi setiap subjek (mockup 5d): TP lama → baharu dengan tarikh. */
function PbdProgress({ s }) {
  const by = new Map();
  for (const h of s.pbdHist || []) { if (!by.has(h.subject)) by.set(h.subject, []); if (h.tp != null) by.get(h.subject).push(h); }
  const other = (subject, term) => { const r = s.pbd.find((p) => p.subject === subject && p.term === term); return r ? `TP ${r.tp}` : 'belum diisi'; };
  const subjects = [...new Set([...by.keys(), ...s.pbd.map((p) => p.subject)])];
  return (
    <Card title="Perkembangan TP Semasa" pad={false}>
      {!subjects.length ? <Empty title="Belum ada rekod PBD" /> : subjects.map((sub) => {
        const steps = by.get(sub) || []; const now = s.pbd.find((p) => p.subject === sub && p.term === 'Semasa');
        return (
          <div key={sub} className="col" style={{ gap: 6, padding: '10px 18px', borderTop: '1px solid var(--line-3)' }}>
            <div className="row between"><b style={{ fontSize: 14 }}>{sub}</b>{now && <span className="badge dark">TP {now.tp} · {fmtDate(localDay(now.updated_at))}</span>}</div>
            {steps.length > 0 && <div className="row" style={{ gap: 6, flexWrap: 'wrap', fontSize: 12.5, color: 'var(--ink-2)' }}>
              {steps.map((p, i) => <span key={i} className="row" style={{ gap: 6, flexWrap: 'nowrap' }}><span className="mono" style={{ fontWeight: 700, padding: '1px 7px', borderRadius: 6, background: 'var(--line-3)' }}>TP {p.tp}</span>{fmtDate(localDay(p.at))}{i < steps.length - 1 && <span aria-hidden="true" style={{ color: 'var(--mut-2)' }}>→</span>}</span>)}
            </div>}
            <span style={{ fontSize: 12, color: 'var(--mut)' }}>Pertengahan Tahun: {other(sub, 'Pertengahan Tahun')} · Akhir Tahun: {other(sub, 'Akhir Tahun')}</span>
          </div>
        );
      })}
    </Card>
  );
}

/** Pemulihan dalam profil murid — semua guru boleh menanda (mockup 2c). */
function RemedialCard({ s, onSaved }) {
  const app = useApp();
  const [note, setNote] = useState(s.remedial_note || '');
  useEffect(() => { setNote(s.remedial_note || ''); }, [s.id, s.remedial_note]);
  const save = async (remedial, n) => { try { await api('students.setRemedial', { id: s.id, remedial, note: n }); onSaved(); } catch (e) { app.fail(e); } };
  const on = !!s.remedial;
  return (
    <div style={{ border: `2px solid ${on ? 'var(--ink)' : 'var(--line)'}`, borderRadius: 12, padding: '14px 16px', background: on ? 'var(--gold-tt)' : 'var(--surface)', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="row between" style={{ alignItems: 'center' }}>
        <b style={{ fontSize: 15 }}>Pemulihan</b>
        <button type="button" role="switch" aria-checked={on} aria-label={`Murid pemulihan: ${s.name}`} className={`switch ${on ? 'on' : ''}`} onClick={() => save(on ? null : 'BM')}><i /></button>
      </div>
      {on ? <>
        <div className="row" style={{ gap: 6 }}>{['BM', 'Matematik', 'Kedua-dua'].map((k) => <button key={k} type="button" className={`chip ${s.remedial === k ? 'on' : ''}`} aria-pressed={s.remedial === k} onClick={() => save(k)}>{k}</button>)}</div>
        <label className="f"><span>Catatan</span><input className="inp" value={note} maxLength={200} placeholder="cth. belum kuasai suku kata KV" onChange={(e) => setNote(e.target.value)} onBlur={() => { if (note !== (s.remedial_note || '')) save(s.remedial, note); }} /></label>
      </> : <span style={{ fontSize: 13, color: 'var(--mut)' }}>Hidupkan jika murid ini mengikuti program pemulihan BM atau Matematik.</span>}
    </div>
  );
}
