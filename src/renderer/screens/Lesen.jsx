import React, { useState } from 'react';
import { api, Btn, Card, Field, Icon, Modal, Page, useApp, fmtDate } from '../ui';
import logoDark from '../assets/logo-dark.svg';

const REASON = {
  kosong: 'Taip atau tampal key anda', awalan: 'Key mesti bermula dengan DSMK', format: 'Format: DSMK-000000-XXXX',
  semakan: 'Key tidak sah. Semak semula huruf & nombor.', 'tidak-sah': 'Key tidak sah. Semak semula huruf & nombor.',
  rangkaian: 'Tiada internet. Pengaktifan memerlukan sambungan internet seketika.',
  digunakan: 'Key ini sudah diaktifkan pada komputer lain. Satu key hanya sah untuk satu komputer — hubungi pembangun untuk memindahkan lesen.',
  dibatalkan: 'Key ini telah dibatalkan oleh pembangun. Hubungi sakira.ari@gmail.com.',
  'tidak-wujud': 'Key ini tiada dalam rekod lesen MyKlas.',
  ditolak: 'Key ditolak oleh pelayan lesen.',
};
// Tajuk & penerangan amaran ikut sebab (mockup "Amaran Key Tidak Sah")
export const INVALID = {
  digunakan: ['Key lesen digunakan di komputer lain', 'Semakan dalam talian mendapati key ini sudah diaktifkan pada komputer lain. Satu key hanya sah untuk satu komputer.', 'Didaftarkan pada komputer lain'],
  dibatalkan: ['Key lesen telah dibatalkan', 'Key ini telah dibatalkan oleh pembangun, contohnya kerana bayaran dipulangkan atau key dikongsi.', 'Dibatalkan oleh pembangun'],
  'tidak-sah': ['Key lesen tidak wujud', 'Key ini tidak ditemui dalam rekod lesen MyKlas. Pastikan key ditaip dengan betul.', 'Tiada dalam rekod'],
  'tidak-wujud': ['Key lesen tidak wujud', 'Key ini tidak ditemui dalam rekod lesen MyKlas. Pastikan key ditaip dengan betul.', 'Tiada dalam rekod'],
};
const fmtDT = (t) => (t ? new Date(t).toLocaleString('ms-MY', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—');

/** Borang key. full = paparan penuh ikut mockup "Aktifkan Lesen" (nama guru, sekolah, sambungan, ID komputer, skrin berjaya). */
function KeyForm({ onDone, compact, full }) {
  const app = useApp();
  const [key, setKey] = useState('');
  const [name, setName] = useState(app.profile?.fullName || app.profile?.nick || '');
  const [school, setSchool] = useState(app.school || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(null);
  const online = typeof navigator === 'undefined' || navigator.onLine !== false;
  const k = key.toUpperCase().trim();
  const fmtOk = /^DSMK-\d{6}-[A-Z0-9]{4}$/.test(k);
  const wrongPrefix = k && !k.startsWith('DSMK') && !'DSMK'.startsWith(k);
  const state = err ? ['var(--danger)', err] : !k ? ['var(--input)', 'Taip atau tampal key anda'] : fmtOk ? ['var(--ok)', 'Format key betul — tekan Aktifkan'] : wrongPrefix ? ['#C2410C', 'Key mesti bermula dengan DSMK'] : ['var(--gold)', 'Format belum lengkap: DSMK-000000-XXXX'];
  const submit = async () => {
    setBusy(true); setErr('');
    try {
      const r = await api('license.activate', { key: k, name: full ? name : (app.profile?.fullName || ''), school: full ? school : (app.school || '') });
      if (!r.ok) setErr(REASON[r.reason] || 'Pengaktifan gagal');
      else if (full) setDone({ ...r, key: k });
      else { await app.refresh(); onDone && onDone(r); }
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  if (done) return (
    <div className="col" style={{ gap: 18, alignItems: 'center', textAlign: 'center' }}>
      <div aria-hidden="true" style={{ width: 72, height: 72, borderRadius: '50%', background: 'var(--gold)', display: 'grid', placeItems: 'center' }}><svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg></div>
      <div><h2 style={{ margin: 0, fontSize: 24 }}>MyKlas telah diaktifkan</h2><span style={{ color: 'var(--mut)' }}>Terima kasih kerana menggunakan MyKlas.</span></div>
      <div style={{ width: '100%', border: '1px solid var(--line)', borderRadius: 10, overflow: 'hidden', textAlign: 'left' }}>
        {[['Key', <span className="mono" style={{ fontWeight: 700 }}>{done.key}</span>], ['Didaftarkan kepada', name || '—'], ['Pakej', `${done.pkg === 'basic' ? 'Basic' : 'Advance'} · seumur hidup`], ['Sah hingga', 'Tiada tarikh tamat']].map(([a, b], i) => <div key={a} className="row between" style={{ padding: '11px 16px', borderTop: i ? '1px solid var(--line-3)' : 0 }}><span style={{ color: 'var(--mut)' }}>{a}</span><b style={{ fontWeight: 600 }}>{b}</b></div>)}
      </div>
      <Btn kind="primary" size="lg" style={{ width: '100%' }} onClick={async () => { await app.refresh(); onDone && onDone(done); }}>{app.onboarded ? 'Teruskan →' : 'Teruskan ke Persediaan Awal →'}</Btn>
    </div>
  );
  return (
    <div className="col" style={{ gap: full ? 16 : 10 }}>
      {full && <div className="col" style={{ gap: 6 }}><h2 style={{ margin: 0, fontSize: 24 }}>Aktifkan MyKlas</h2><span style={{ fontSize: 14, color: 'var(--mut)', lineHeight: 1.5 }}>Masukkan key lesen yang anda terima selepas pembelian. Key bermula dengan <b style={{ color: 'var(--ink)' }}>DSMK</b>.</span></div>}
      <label className="col" style={{ gap: 8 }}>
        <span className="lbl">Key lesen</span>
        <input className="inp mono" value={key} onChange={(e) => { setKey(e.target.value); setErr(''); }} placeholder="DSMK-000000-XXXX" spellCheck={false} autoComplete="off" aria-invalid={!!err}
          style={{ minHeight: compact ? 46 : 56, fontSize: compact ? 18 : 22, letterSpacing: 2, textTransform: 'uppercase', fontWeight: 600, border: `2px solid ${state[0]}` }} onKeyDown={(e) => e.key === 'Enter' && fmtOk && submit()} />
        <span role={err ? 'alert' : undefined} className="row" style={{ gap: 6, fontSize: 13, fontWeight: 600, color: err ? 'var(--danger)' : fmtOk ? 'var(--ok)' : 'var(--mut)', flexWrap: 'nowrap', alignItems: 'flex-start' }}><span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: state[0], marginTop: 5, flex: 'none' }} />{state[1]}</span>
      </label>
      {full && <>
        <div className="col" style={{ gap: 6, background: 'var(--bg)', borderRadius: 10, padding: '12px 14px', fontSize: 12, color: 'var(--ink-2)' }}>
          <b style={{ color: 'var(--ink)' }}>Format key</b>
          <div className="row mono" style={{ gap: 6, fontSize: 14 }}><span style={{ padding: '4px 8px', borderRadius: 6, background: '#141414', color: '#C9A227', fontWeight: 700 }}>DSMK</span>-<span style={{ padding: '4px 8px', borderRadius: 6, background: 'var(--gold-t)', fontWeight: 700 }}>000127</span>-<span style={{ padding: '4px 8px', borderRadius: 6, background: 'var(--line-2)', fontWeight: 700 }}>7K3P</span></div>
          <span>Kod produk · Nombor siri (urutan) · Kod semakan</span>
        </div>
        <div className="grid" style={{ gap: 12, gridTemplateColumns: '1fr 1fr' }}>
          <Field label="Nama guru"><input className="inp" value={name} onChange={(e) => setName(e.target.value)} placeholder="Cikgu [Nama]" /></Field>
          <Field label="Nama sekolah"><input className="inp" value={school} onChange={(e) => setSchool(e.target.value)} placeholder="[Nama Sekolah]" /></Field>
        </div>
        <div className="grid" style={{ gap: 10, fontSize: 13, gridTemplateColumns: '1fr 1fr' }}>
          <div className="col" style={{ gap: 4, border: '1px solid var(--line)', borderRadius: 8, padding: '10px 12px' }}><span className="lbl" style={{ fontSize: 11 }}>Sambungan internet</span><b className="row" style={{ gap: 6, color: online ? 'var(--ok)' : 'var(--danger)' }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: online ? '#1FA855' : '#C2410C' }} />{online ? 'Tersambung' : 'Tiada sambungan'}</b></div>
          <div className="col" style={{ gap: 4, border: '1px solid var(--line)', borderRadius: 8, padding: '10px 12px' }}><span className="lbl" style={{ fontSize: 11 }}>ID komputer ini</span><b className="mono">{app.license.machineId || '—'}</b></div>
        </div>
      </>}
      <Btn kind={fmtOk ? 'gold' : ''} size="lg" disabled={!fmtOk || busy} onClick={submit}>{busy ? 'Menyemak…' : 'Aktifkan & Semak Dalam Talian'}</Btn>
      {full && <>
        <div className="row between" style={{ fontSize: 13 }}><a href="#" onClick={(e) => { e.preventDefault(); app.buy(); }} style={{ fontWeight: 600 }}>Belum ada key? Beli lesen</a><a href="mailto:sakira.ari@gmail.com?subject=Bantuan%20Pengaktifan%20MyKlas" style={{ fontWeight: 600 }}>Bantuan: sakira.ari@gmail.com</a></div>
        <span style={{ fontSize: 12, color: 'var(--mut)', lineHeight: 1.55, borderTop: '1px solid var(--line-2)', paddingTop: 12 }}>Pengaktifan kali pertama memerlukan internet untuk menyemak key dan mendaftarkan komputer ini. Selepas itu MyKlas berfungsi tanpa internet, dan menyemak lesen secara senyap setiap kali komputer bersambung ke internet. Satu key untuk satu komputer — untuk tukar komputer, nyahaktif dahulu di Tetapan › Lesen.</span>
      </>}
    </div>
  );
}
export { KeyForm };

function Split({ children, aktif }) {
  const app = useApp();
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', minHeight: '100%', background: '#141414' }}>
      <section style={{ flex: '1 1 420px', color: '#fff', padding: '56px 48px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 24 }}>
        <div className="row" style={{ gap: 14 }}><img src={logoDark} alt="Logo MyKlas" style={{ width: 86, height: 72 }} /><b style={{ fontSize: 28 }}>My<span style={{ color: '#C9A227' }}>Klas</span></b></div>
        <div className="col" style={{ maxWidth: 440, gap: 14 }}>
          <h1 style={{ margin: 0, fontSize: 36, lineHeight: 1.15 }}>Satu sistem untuk seluruh kerja guru.</h1>
          <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 10, color: '#E5E5E5' }}>
            {['Murid, kelas & jadual peribadi', 'Anugerah bintang & kad bercetak', 'PBD, peperiksaan & imbas OMR', aktif ? 'Berfungsi tanpa internet selepas diaktifkan' : 'Berfungsi tanpa internet — data kekal di komputer anda'].map((x) => <li key={x} className="row" style={{ gap: 10 }}><span style={{ width: 8, height: 8, background: '#C9A227' }} />{x}</li>)}
          </ul>
        </div>
        <span style={{ fontSize: 12, color: '#8F8F8F' }}>Versi {app.version} · © 2026 MyKlas · Ts Abd Rahman. Hak cipta terpelihara. · sakira.ari@gmail.com</span>
      </section>
      <main style={{ flex: '1.2 1 520px', background: 'var(--bg)', padding: '56px 48px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: '100%', maxWidth: 540 }}>{children}</div>
      </main>
    </div>
  );
}

export function Welcome() {
  const app = useApp();
  const [mode, setMode] = useState('choose');
  const [busy, setBusy] = useState(false);
  const start = async () => {
    setBusy(true);
    try { await api('license.startTrial'); await app.refresh(); } catch (e) { app.fail(e); }
    setBusy(false);
  };
  const end = new Date(Date.now() + 60 * 864e5);
  return (
    <Split aktif={mode === 'key'}>
      {mode === 'choose' ? (
        <div className="col" style={{ gap: 14 }}>
          <h2 style={{ margin: '0 0 4px', fontSize: 26 }}>Selamat datang, cikgu.</h2>
          <button className="card" onClick={start} disabled={busy} style={{ textAlign: 'left', border: '2px solid var(--ink)', padding: '22px 24px', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="badge">DISYORKAN</span>
            <span style={{ fontSize: 20, fontWeight: 700 }}>{busy ? 'Mendaftar percubaan…' : 'Mula percubaan percuma 60 hari →'}</span>
            <span style={{ fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.5 }}>Semua ciri Advance dibuka. Tamat pada <b>{fmtDate(end.toISOString())}</b>. Data anda kekal selepas anda membeli lesen.</span>
          </button>
          <button className="card" onClick={() => setMode('key')} style={{ textAlign: 'left', padding: '18px 24px', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ fontSize: 16, fontWeight: 700 }}>Saya sudah ada key lesen (DSMK)</span>
            <span style={{ fontSize: 13, color: 'var(--ink-2)' }}>Aktifkan terus tanpa percubaan</span>
          </button>
          <div className="note">Kali pertama memerlukan internet untuk mendaftar tempoh percubaan bagi komputer ini. Percubaan tidak bermula semula jika MyKlas dipasang semula pada komputer yang sama.</div>
        </div>
      ) : (
        <div className="col" style={{ gap: 10 }}>
          <button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={() => setMode('choose')}>← Kembali</button>
          <div style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 16, overflow: 'hidden' }}>
            <div aria-hidden="true" style={{ height: 8, display: 'flex', flexDirection: 'column' }}><div style={{ flex: 1, background: '#FFFFFF' }} /><div style={{ flex: 1, background: '#C9A227' }} /><div style={{ flex: 1, background: '#141414' }} /></div>
            <div style={{ padding: 32 }}><KeyForm full /></div>
          </div>
        </div>
      )}
    </Split>
  );
}

export function LockScreen() {
  const app = useApp();
  const L = app.license;
  return (
    <div style={{ minHeight: '100%', background: 'rgba(20,20,20,.92)', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', padding: '60px 20px' }}>
      <div role="dialog" aria-modal="true" aria-label="Tempoh percubaan tamat" className="modal" style={{ maxWidth: 580 }}>
        <div style={{ height: 6, background: 'var(--gold)' }} />
        <div className="mb">
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1, color: 'var(--warn)' }}>{L.mode === 'invalid' ? `LESEN TIDAK SAH · ${(INVALID[L.invalidReason] || INVALID.dibatalkan)[2].toUpperCase()}` : `TEMPOH PERCUBAAN TAMAT · ${fmtDate(new Date(L.trialEnd || Date.now()).toISOString())}`}</span>
          <h2 style={{ margin: 0, fontSize: 24 }}>Masukkan key lesen untuk meneruskan</h2>
          <p style={{ margin: 0, color: 'var(--ink-2)', lineHeight: 1.55 }}>{L.mode === 'invalid' ? `${(INVALID[L.invalidReason] || INVALID.dibatalkan)[1]} Key ${L.key || ''} tidak lagi sah pada komputer ini. Masukkan key yang sah atau hubungi pembangun.` : 'Terima kasih kerana mencuba MyKlas selama 60 hari. Untuk terus menggunakan MyKlas, masukkan key lesen anda atau beli lesen di laman web kami.'}</p>
          <div className="note ok"><b>Data anda selamat.</b> Semua murid, rekod PBD, bintang, minit dan resit kekal dalam komputer ini dan dibuka semula serta-merta selepas pengaktifan.</div>
          <KeyForm compact />
          <div className="row" style={{ gap: 12, color: 'var(--mut-2)', fontSize: 12 }}><span style={{ flex: 1, height: 1, background: 'var(--line-2)' }} />ATAU<span style={{ flex: 1, height: 1, background: 'var(--line-2)' }} /></div>
          <button className="btn primary lg" onClick={app.buy} style={{ justifyContent: 'space-between' }}><span>Beli lesen di laman web</span><span style={{ color: 'var(--gold)', fontSize: 13 }}>Basic RM29.90 · Advance RM49.90 →</span></button>
          <span style={{ fontSize: 12, color: 'var(--mut)' }}>Key dihantar ke emel anda sejurus selepas bayaran.</span>
        </div>
        <div className="mf"><span style={{ fontSize: 13, color: 'var(--mut)' }}>Semua menu dikunci sehingga key diaktifkan.</span><a href="mailto:sakira.ari@gmail.com?subject=Lesen%20MyKlas" style={{ fontWeight: 600, fontSize: 13 }}>Bantuan: sakira.ari@gmail.com</a></div>
      </div>
    </div>
  );
}

const PERKS = ['Imbas OMR tanpa had + analisis item', 'Analisis Sasaran TOV · OTR · ETR & headcount', 'Kelas Saya: pemulihan, kutipan yuran & resit rasmi', 'Menu Tugas Saya: persatuan, kelab, unit beruniform, sukan', 'Jana Minit Mesyuarat', 'Jana OPR (3 templat)', 'Peringatan acara & waktu mengajar', 'Kad matrik bergambar, tag meja & penanda buku', 'Sync automatik ke Google Drive', '5 pilihan tema · sokongan keutamaan'];

export function UpgradeModal({ onClose }) {
  const app = useApp();
  const [step, setStep] = useState('info');
  return (
    <Modal dark title={step === 'done' ? 'MyKlas Advance diaktifkan' : 'Naik taraf ke Advance'} sub={step === 'info' ? 'Bayaran sekali · seumur hidup · data kekal' : null} onClose={onClose}
      footer={step === 'info' ? <>
        <Btn onClick={onClose}>Nanti dulu</Btn>
        <div className="row"><Btn onClick={() => setStep('key')}>Saya sudah ada key Advance</Btn><Btn kind="gold" onClick={app.buy}>Naik taraf RM20 →</Btn></div>
      </> : step === 'done' ? <Btn kind="primary" onClick={onClose}>Teruskan</Btn> : null}>
      {step === 'info' && <>
        <span className="lbl">Naik taraf ke Advance membuka</span>
        <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: '8px 16px' }}>
          {PERKS.map((p) => <li key={p} className="row" style={{ gap: 8, alignItems: 'flex-start', flexWrap: 'nowrap' }}><span style={{ color: 'var(--gold-d)', fontWeight: 700 }}>✓</span>{p}</li>)}
        </ul>
        <div className="note row between"><span><b style={{ fontSize: 22 }}>RM20</b> <s style={{ color: 'var(--mut)' }}>RM49.90</s> · pemilik Basic</span><span style={{ fontSize: 12 }}>Tidak perlu pasang semula aplikasi.</span></div>
        <span style={{ fontSize: 12, color: 'var(--mut)' }}>Butang naik taraf membuka laman pembelian (perlu internet). Harga semasa dipaparkan di laman web.</span>
      </>}
      {step === 'key' && <KeyForm compact onDone={() => setStep('done')} />}
      {step === 'done' && <p style={{ margin: 0 }}>Semua kunci telah dibuka. Data anda kekal seperti biasa.</p>}
    </Modal>
  );
}

export default function LesenPage() {
  const app = useApp();
  const L = app.license;
  const [nyah, setNyah] = useState(false);
  const [busy, setBusy] = useState(false);
  const [nErr, setNErr] = useState('');
  const doNyah = async () => {
    setBusy(true); setNErr('');
    try { const r = await api('license.deactivate'); if (!r.ok) setNErr(r.reason === 'rangkaian' ? 'Tiada internet. Nyahaktif memerlukan sambungan internet seketika.' : 'Nyahaktif gagal. Hubungi pembangun.'); else { setNyah(false); await app.refresh(); } }
    catch (e) { setNErr(e.message); }
    setBusy(false);
  };
  return (
    <Page title="Lesen" crumb="Tetapan › Lesen">
      <div className="grid g2">
        <Card title="Status lesen">
          <div className="col">
            {L.mode === 'trial' && <><span className="badge">PERCUBAAN PERCUMA · SEMUA CIRI ADVANCE</span><span style={{ fontSize: 30, fontWeight: 700 }} className="mono">{L.daysLeft} hari lagi</span><span style={{ color: 'var(--mut)' }}>Tamat {fmtDate(new Date(L.trialEnd).toISOString(), { long: true })}</span>{L.clockTampered && <div className="note warn">Tarikh komputer kelihatan telah diundurkan. Tempoh percubaan dikira daripada tarikh terakhir yang direkod.</div>}</>}
            {L.mode === 'active' && <><span className={`badge ${L.pkg === 'advance' ? 'dark' : ''}`}>{L.pkg === 'advance' ? 'ADVANCE' : 'BASIC'} · SEUMUR HIDUP</span><span className="mono" style={{ fontSize: 22, fontWeight: 700 }}>{L.key}</span><span style={{ color: 'var(--mut)' }}>{L.verified ? 'Disahkan dalam talian' : 'Disahkan secara luar talian — akan disemak bila ada internet'}</span>{L.invalidSince && <div className="note warn">Key ini dilaporkan tidak sah oleh pelayan. Sila hubungi pembangun dalam tempoh 7 hari.</div>}</>}
            <div className="row" style={{ marginTop: 6 }}><span className="lbl">ID komputer</span><span className="mono">{L.machineId}</span></div>
            {L.mode === 'active' && L.pkg === 'basic' && <Btn kind="gold" onClick={() => app.openUpgrade(true)}>Naik taraf ke Advance</Btn>}
            {L.mode === 'trial' && <Btn kind="primary" onClick={app.buy}>Beli lesen — dari RM29.90</Btn>}
          </div>
        </Card>
        {(L.mode !== 'active' || L.pkg === 'basic') && <Card title={L.pkg === 'basic' ? 'Masukkan key Advance' : 'Masukkan key lesen'}><KeyForm compact onDone={() => app.toast('MyKlas telah diaktifkan')} /></Card>}
        {L.mode === 'active' && <Card title="Tukar komputer">
          <div className="col" style={{ fontSize: 13.5, lineHeight: 1.6, gap: 10 }}>
            <span>Satu key untuk satu komputer. Untuk memasang MyKlas di komputer baharu, <b>nyahaktif</b> lesen di komputer ini dahulu, kemudian masukkan key yang sama di komputer baharu.</span>
            <span style={{ color: 'var(--mut)' }}>Sandarkan data dahulu (Drive & Sandaran) dan pulihkan di komputer baharu supaya data murid ikut sama.</span>
            <Btn onClick={() => setNyah(true)} style={{ alignSelf: 'flex-start' }}>Nyahaktif lesen di komputer ini</Btn>
          </div>
        </Card>}
        <Card title="Bantuan">
          <div className="col" style={{ fontSize: 13.5, lineHeight: 1.6 }}>
            <span>Masalah lesen? Hubungi pembangun bersama ID komputer di atas.</span>
            <a href="mailto:sakira.ari@gmail.com?subject=Lesen%20MyKlas">sakira.ari@gmail.com</a>
          </div>
        </Card>
      </div>
      {nyah && <Modal title="Nyahaktif lesen di komputer ini?" onClose={() => setNyah(false)} footer={<><Btn onClick={() => setNyah(false)}>Batal</Btn><Btn kind="danger" disabled={busy} onClick={doNyah}>{busy ? 'Menyemak…' : 'Nyahaktif'}</Btn></>}>
        <p style={{ margin: 0, lineHeight: 1.6 }}>Key <b className="mono">{L.key}</b> akan dilepaskan daripada komputer ini (<span className="mono">{L.machineId}</span>) dan boleh diaktifkan di komputer lain.</p>
        <div className="note warn">Selepas dinyahaktif, MyKlas di komputer ini dikunci sehingga key dimasukkan semula. Data murid tidak dipadam.</div>
        {nErr && <div className="note warn" role="alert">{nErr}</div>}
      </Modal>}
    </Page>
  );
}


/** Amaran key tidak sah semasa tempoh tangguh 7 hari (mockup "Amaran Key Tidak Sah"). */
export function AmaranLesen({ onClose }) {
  const app = useApp();
  const L = app.license;
  const [mode, setMode] = useState('info');
  const [t, body, sebab] = INVALID[L.invalidReason] || INVALID.dibatalkan;
  return (
    <div className="overlay" style={{ zIndex: 70 }}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="amaran-t" className="modal" style={{ maxWidth: 560 }}>
        <div style={{ height: 6, background: '#9A3412', flex: 'none' }} />
        <div className="mb" style={{ gap: 18, padding: '26px 28px' }}>
          {mode === 'info' ? <>
            <div className="row" style={{ gap: 16, flexWrap: 'nowrap', alignItems: 'flex-start' }}>
              <div aria-hidden="true" style={{ width: 56, height: 56, flex: 'none', borderRadius: '50%', background: '#FFF1EB', display: 'grid', placeItems: 'center' }}><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#9A3412" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18v.5" /></svg></div>
              <div className="col" style={{ gap: 6 }}><h2 id="amaran-t" style={{ margin: 0, fontSize: 22 }}>{t}</h2><span style={{ lineHeight: 1.55, color: 'var(--ink-2)' }}>{body}</span></div>
            </div>
            <div style={{ border: '1px solid var(--line)', borderRadius: 10, overflow: 'hidden', fontSize: 14 }}>
              {[['Key', <span className="mono" style={{ fontWeight: 700 }}>{L.key}</span>], ['Sebab', <b style={{ color: '#9A3412' }}>{sebab}</b>], ['Disemak', `${fmtDT(L.lastOnlineCheck)} (semakan automatik)`]].map(([a, b], i) => <div key={a} className="row between" style={{ padding: '11px 16px', borderTop: i ? '1px solid var(--line-3)' : 0 }}><span style={{ color: 'var(--mut)' }}>{a}</span><span>{b}</span></div>)}
            </div>
            <div className="note ok" style={{ lineHeight: 1.5 }}><b>Data anda selamat.</b> Tiada data murid dipadam. Selepas {L.graceDaysLeft ?? 7} hari lagi, MyKlas dikunci sehingga lesen yang sah dimasukkan — semua data dibuka semula serta-merta selepas itu.</div>
            <div className="row" style={{ gap: 10 }}><Btn kind="primary" size="lg" style={{ flex: '1 1 180px' }} onClick={() => setMode('key')}>Masukkan Key Baharu</Btn><Btn kind="gold" size="lg" style={{ flex: '1 1 140px' }} onClick={app.buy}>Beli Lesen</Btn></div>
            <span style={{ fontSize: 11, color: 'var(--mut)', textAlign: 'center', borderTop: '1px solid var(--line-2)', paddingTop: 12 }}>© 2026 MyKlas · Ts Abd Rahman. Hak cipta terpelihara.</span>
          </> : <>
            <h2 id="amaran-t" style={{ margin: 0, fontSize: 22 }}>Masukkan key baharu</h2>
            <KeyForm compact onDone={onClose} />
            <Btn kind="ghost" onClick={() => setMode('info')}>← Kembali</Btn>
          </>}
        </div>
        <div className="mf"><a href="mailto:sakira.ari@gmail.com?subject=Masalah%20Lesen%20MyKlas" style={{ fontWeight: 600, fontSize: 13 }}>Hubungi pembangun: sakira.ari@gmail.com</a><Btn size="sm" onClick={onClose}>Tutup</Btn></div>
      </div>
    </div>
  );
}
