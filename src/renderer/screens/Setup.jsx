import React, { useEffect, useState } from 'react';
import { api, sys, Btn, Field, useApp } from '../ui';
import logoDark from '../assets/logo-dark.svg';

const CHIPS = [
  ['tugas', 'Tugas khas', ['Ketua Panitia', 'Setiausaha Peperiksaan', 'Setiausaha PBD', 'Setiausaha Kokurikulum']],
  ['persatuan', 'Persatuan', ['Persatuan Sains & Matematik', 'Persatuan Bahasa Melayu', 'Persatuan Bahasa Inggeris', 'Persatuan Sejarah']],
  ['kelab', 'Kelab', ['Kelab Robotik', 'Kelab Catur', 'Kelab Doktor Muda', 'Kelab Kebudayaan']],
  ['uniform', 'Unit beruniform', ['Pengakap', 'Puteri Islam', 'Tunas Kadet Remaja Sekolah', 'Bulan Sabit Merah']],
  ['sukan', 'Sukan & permainan', ['Badminton', 'Bola Sepak', 'Bola Jaring', 'Olahraga']],
];

export default function Setup() {
  const app = useApp();
  const [step, setStep] = useState(2);
  const [nick, setNick] = useState(app.profile?.nick || '');
  const [school, setSchool] = useState(app.school || '');
  const [gk, setGk] = useState(null);
  const [gkClass, setGkClass] = useState('');
  const [sel, setSel] = useState({});
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [classes, setClasses] = useState([]);
  const [newCls, setNewCls] = useState('');
  const [notify, setNotify] = useState({ start: true, cls: false });

  const loadClasses = () => api('classes.list').then(setClasses);
  useEffect(() => { loadClasses(); }, []);

  const saveProfile = async () => {
    if (!nick.trim() || !school.trim() || gk === null || (gk && !gkClass.trim())) { setErr(true); return; }
    setBusy(true);
    try {
      await api('profile.save', { nick: nick.trim(), school: school.trim(), fullName: app.profile?.fullName || nick.trim() });
      if (gk) {
        let c = (await api('classes.list')).find((x) => x.name.toLowerCase() === gkClass.trim().toLowerCase());
        if (!c) { const r = await api('classes.add', { name: gkClass.trim() }); c = { id: r.id }; }
        await api('roles.add', { cat: 'tugas', name: 'Guru Kelas', class_id: c.id }).catch(() => {});
      }
      for (const [cat, , names] of CHIPS) for (const n of names) if (sel[n]) await api('roles.add', { cat, name: n }).catch(() => {});
      await loadClasses();
      setStep(3); setErr(false);
    } catch (e) { app.fail(e); }
    setBusy(false);
  };
  const addClass = async () => { if (!newCls.trim()) return; try { await api('classes.add', { name: newCls.trim() }); setNewCls(''); loadClasses(); } catch (e) { app.fail(e); } };
  const importTo = async (c) => {
    const f = await sys('openFile', { title: `Import murid ${c.name}`, filters: [{ name: 'Excel / CSV', extensions: ['xlsx', 'csv'] }] });
    if (!f) return;
    try { const rows = await sys('parseStudents', { base64: f.base64, name: f.name }); const r = await api('students.import', { class_id: c.id, rows }); app.toast(`${r.added} murid diimport ke ${c.name}`); loadClasses(); } catch (e) { app.fail(e); }
  };
  const finish = async () => {
    const cur = await api('settings.get', { key: 'notify', def: {} });
    await api('settings.set', { key: 'notify', value: { win: true, sound: true, morning: true, ev: true, missed: true, tray: true, clsMin: 5, days: [1, 2, 3, 4, 5], quietFrom: '18:00', quietTo: '06:30', ...cur, ...notify } });
    await sys('notify.apply').catch(() => {});
    await api('settings.set', { key: 'onboarded', value: true });
    await app.refresh(); window.location.hash = '/';
  };

  const chosen = CHIPS.flatMap(([, , n]) => n.filter((x) => sel[x]));
  const steps = [[1, 'Lesen'], [2, 'Profil & tugasan'], [3, 'Murid'], [4, 'Jadual & peringatan']];
  return (
    <div style={{ minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
      <header style={{ background: '#141414', color: '#fff', padding: '14px 28px', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 14 }}>
        <div className="row"><img src={logoDark} alt="" style={{ width: 48, height: 40 }} /><div><b style={{ fontSize: 18 }}>Persediaan Awal MyKlas</b><div style={{ fontSize: 12, color: '#A3A3A3' }}>Sekali sahaja · kira-kira 3 minit</div></div></div>
        <ol aria-label="Langkah" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {steps.map(([n, l]) => { const cur = n === step, done = n < step; return <li key={n} aria-current={cur ? 'step' : undefined} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 12px 5px 5px', borderRadius: 99, background: cur ? '#C9A227' : 'transparent', color: cur ? '#141414' : done ? '#E6E6E6' : '#8F8F8F', fontSize: 13, fontWeight: 600 }}><span style={{ width: 24, height: 24, borderRadius: '50%', background: cur ? '#141414' : done ? '#C9A227' : '#2E2E2E', color: cur ? '#C9A227' : done ? '#141414' : '#BDBDBD', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700 }}>{done ? '✓' : n}</span>{l}</li>; })}
        </ol>
      </header>
      <div className="content" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <section className="card" style={{ flex: '2 1 560px', minWidth: 0 }}>
          {step === 2 && <>
            <div className="hd"><div><span className="lbl" style={{ color: 'var(--link)' }}>Langkah 2 · Wajib</span><h2 style={{ fontSize: 21, marginTop: 4 }}>Profil &amp; tugasan anda</h2></div></div>
            <div className="bd col" style={{ gap: 16 }}>
              <div className="grid g2" style={{ gap: 12 }}>
                <Field label="Nama panggilan *" error={err && !nick.trim() ? 'Sila isi nama panggilan.' : null}><input className="inp" value={nick} onChange={(e) => setNick(e.target.value)} placeholder="cth. Cikgu Hamidah" /></Field>
                <Field label="Sekolah *" error={err && !school.trim() ? 'Sila isi nama sekolah.' : null}><input className="inp" value={school} onChange={(e) => setSchool(e.target.value)} placeholder="cth. SK Taman Jaya" /></Field>
              </div>
              <div style={{ border: `2px solid ${err && gk === null ? 'var(--warn)' : gk ? 'var(--gold)' : 'var(--line)'}`, borderRadius: 12, padding: '14px 16px', background: gk ? 'var(--gold-tt)' : 'var(--surface)' }} className="col">
                <div className="row between"><div className="col" style={{ gap: 2 }}><b style={{ fontSize: 16 }}>Adakah anda guru kelas sesi ini? *</b><span style={{ fontSize: 13, color: 'var(--ink-2)' }}>Guru kelas mendapat menu tambahan: tandaan pemulihan, kutipan yuran dan resit rasmi.</span></div>
                  <div className="row"><Btn kind={gk === true ? 'primary' : ''} onClick={() => setGk(true)} aria-pressed={gk === true}>Ya</Btn><Btn kind={gk === false ? 'primary' : ''} onClick={() => setGk(false)} aria-pressed={gk === false}>Tidak</Btn></div></div>
                {gk && <Field label="Kelas saya" style={{ maxWidth: 320 }} error={err && !gkClass.trim() ? 'Taip nama kelas anda' : null}><input className="inp" list="clslist" value={gkClass} onChange={(e) => setGkClass(e.target.value)} placeholder="cth. 4 Bestari" /><datalist id="clslist">{classes.map((c) => <option key={c.id} value={c.name} />)}</datalist></Field>}
                {err && gk === null && <span className="errtxt">Sila jawab soalan ini — ia menentukan menu anda.</span>}
              </div>
              <div className="col"><div className="row between"><b>Tugasan lain (pilih yang berkaitan)</b><span style={{ fontSize: 12, color: 'var(--mut)' }}>Jawatan boleh ditetapkan kemudian</span></div>
                {CHIPS.map(([cat, h, names]) => <div key={cat} className="row" style={{ gap: 6 }}><span style={{ flex: '0 0 140px', fontSize: 12, fontWeight: 700, color: 'var(--mut)' }}>{h}</span>{names.map((n) => <button key={n} className={`chip ${sel[n] ? 'on' : ''}`} aria-pressed={!!sel[n]} onClick={() => setSel({ ...sel, [n]: !sel[n] })}>{sel[n] ? '✓ ' : '+ '}{n}</button>)}</div>)}
              </div>
            </div>
          </>}
          {step === 3 && <>
            <div className="hd"><div><span className="lbl" style={{ color: 'var(--link)' }}>Langkah 3 · Boleh dilangkau</span><h2 style={{ fontSize: 21, marginTop: 4 }}>Kelas &amp; senarai murid</h2></div></div>
            <div className="bd col">
              <span style={{ color: 'var(--ink-2)' }}>Import sekali, digunakan di semua modul — PBD, OMR, bintang, kad matrik, yuran. Fail Excel/CSV dengan lajur <b>Nama</b> (dan pilihan: Jantina, Penjaga, Telefon).</span>
              {classes.map((c) => <div key={c.id} className="row between" style={{ border: '1px solid var(--line)', borderRadius: 10, padding: '10px 14px' }}><b>{c.name}</b><span className="row"><span style={{ color: 'var(--mut)' }}>{c.n} murid</span><Btn size="sm" icon="upload" onClick={() => importTo(c)}>Import Excel/CSV</Btn></span></div>)}
              <div className="row"><input className="inp" style={{ maxWidth: 260 }} value={newCls} onChange={(e) => setNewCls(e.target.value)} placeholder="Tambah kelas lain, cth. 5 Cemerlang" onKeyDown={(e) => e.key === 'Enter' && addClass()} /><Btn onClick={addClass} icon="plus">Tambah kelas</Btn></div>
            </div>
          </>}
          {step === 4 && <>
            <div className="hd"><div><span className="lbl" style={{ color: 'var(--link)' }}>Langkah 4 · Boleh dilangkau</span><h2 style={{ fontSize: 21, marginTop: 4 }}>Jadual waktu &amp; peringatan</h2></div></div>
            <div className="bd col">
              <label className="check"><input type="checkbox" checked={notify.start} onChange={(e) => setNotify({ ...notify, start: e.target.checked })} />Buka MyKlas semasa Windows dimulakan (supaya peringatan tidak terlepas)</label>
              <label className="check"><input type="checkbox" checked={notify.cls} onChange={(e) => setNotify({ ...notify, cls: e.target.checked })} />Ingatkan saya 5 minit sebelum setiap waktu mengajar</label>
              <span style={{ color: 'var(--mut)', fontSize: 13 }}>Jadual waktu boleh diisi kemudian di menu <b>Jadual &amp; Subjek</b>.</span>
            </div>
          </>}
          <div className="mf" style={{ padding: '13px 18px', borderTop: '1px solid var(--line-2)', display: 'flex', justifyContent: 'space-between' }}>
            <Btn onClick={() => setStep(Math.max(2, step - 1))} style={{ visibility: step > 2 ? 'visible' : 'hidden' }}>← Kembali</Btn>
            <div className="row">
              {step > 2 && <Btn kind="ghost" onClick={() => (step === 4 ? finish() : setStep(step + 1))}>Langkau, buat kemudian</Btn>}
              <Btn kind="gold" disabled={busy} onClick={() => (step === 2 ? saveProfile() : step === 3 ? setStep(4) : finish())}>{step === 4 ? 'Selesai' : 'Seterusnya →'}</Btn>
            </div>
          </div>
        </section>
        <aside className="col" style={{ flex: '1 1 300px', minWidth: 0 }}>
          <section style={{ background: '#141414', color: '#BDBDBD', borderRadius: 14, padding: '18px 16px' }}>
            <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1, color: '#C9A227' }}>PRATONTON MENU ANDA</span>
            {['Papan Pemuka', 'Murid & Kelas', 'Jadual & Subjek', 'Anugerah Bintang', 'PBD', 'Peperiksaan & OMR'].map((x) => <div key={x} style={{ padding: '6px 8px', fontSize: 13 }}>▪ {x}</div>)}
            {gk && <><div style={{ padding: '10px 8px 2px', fontSize: 10, fontWeight: 700, letterSpacing: 1.5, color: '#C9A227' }}>KELAS SAYA · {gkClass.toUpperCase() || '—'}</div>{['Murid & Pemulihan', 'Kutipan Yuran', 'Resit Yuran'].map((x) => <div key={x} style={{ padding: '6px 8px', fontSize: 13, color: '#fff' }}>▪ {x} <span className="badge" style={{ marginLeft: 6 }}>BARU</span></div>)}</>}
            {chosen.length > 0 && <><div style={{ padding: '10px 8px 2px', fontSize: 10, fontWeight: 700, letterSpacing: 1.5, color: '#C9A227' }}>TUGAS SAYA</div>{chosen.map((x) => <div key={x} style={{ padding: '6px 8px', fontSize: 13, color: '#fff' }}>▪ {x}</div>)}</>}
          </section>
          <div className="note"><b>Kenapa profil wajib?</b> MyKlas hanya memaparkan menu yang berkaitan dengan tugas anda supaya aplikasi kekal ringkas.</div>
        </aside>
      </div>
      <footer style={{ padding: '14px 28px', borderTop: '1px solid var(--line)', fontSize: 12.5, color: 'var(--mut)', textAlign: 'center' }}>© 2026 MyKlas · Ts Abd Rahman. Hak cipta terpelihara.</footer>
    </div>
  );
}
