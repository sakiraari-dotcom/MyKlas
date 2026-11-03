import React, { useState } from 'react';
import { api, Btn, Card, Field, Icon, Modal, Page, useApp, fmtDate } from '../ui';
import logoDark from '../assets/logo-dark.svg';

const REASON = {
  kosong: 'Taip atau tampal key anda', awalan: 'Key mesti bermula dengan DSMK', format: 'Format: DSMK-000000-XXXX',
  semakan: 'Key tidak sah. Semak semula huruf & nombor.', rangkaian: 'Tiada internet. Pengaktifan memerlukan sambungan internet seketika.',
  ditolak: 'Key ditolak oleh pelayan (mungkin sudah digunakan di komputer lain).',
};

function KeyForm({ onDone, compact }) {
  const app = useApp();
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const k = key.toUpperCase().trim();
  const fmtOk = /^DSMK-\d{6}-[A-Z0-9]{4}$/.test(k);
  const submit = async () => {
    setBusy(true); setErr('');
    try {
      const r = await api('license.activate', { key: k, name: app.profile?.fullName || '', school: app.school || '' });
      if (!r.ok) setErr(REASON[r.reason] || 'Pengaktifan gagal');
      else { await app.refresh(); onDone && onDone(r); }
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  return (
    <div className="col" style={{ gap: 10 }}>
      <Field label="Key lesen" error={err}>
        <input className={`inp mono ${err ? 'err' : ''}`} value={key} onChange={(e) => { setKey(e.target.value); setErr(''); }} placeholder="DSMK-000000-XXXX" spellCheck={false} autoComplete="off"
          style={{ minHeight: compact ? 46 : 54, fontSize: compact ? 18 : 21, letterSpacing: 2, textTransform: 'uppercase', fontWeight: 600 }} onKeyDown={(e) => e.key === 'Enter' && fmtOk && submit()} />
      </Field>
      {!err && <span style={{ fontSize: 12.5, color: fmtOk ? 'var(--ok)' : 'var(--mut)', fontWeight: 600 }}>{!k ? 'Key bermula dengan DSMK — semak emel pembelian anda' : fmtOk ? 'Format key betul — tekan Aktifkan' : 'Format: DSMK-000000-XXXX'}</span>}
      <Btn kind={fmtOk ? 'gold' : ''} size="lg" disabled={!fmtOk || busy} onClick={submit}>{busy ? 'Menyemak…' : 'Aktifkan & Semak Dalam Talian'}</Btn>
    </div>
  );
}

function Split({ children }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', minHeight: '100%', background: '#141414' }}>
      <section style={{ flex: '1 1 420px', color: '#fff', padding: '56px 48px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 24 }}>
        <div className="row" style={{ gap: 14 }}><img src={logoDark} alt="Logo MyKlas" style={{ width: 86, height: 72 }} /><b style={{ fontSize: 28 }}>My<span style={{ color: '#C9A227' }}>Klas</span></b></div>
        <div className="col" style={{ maxWidth: 440, gap: 14 }}>
          <h1 style={{ margin: 0, fontSize: 36, lineHeight: 1.15 }}>Satu sistem untuk seluruh kerja guru.</h1>
          <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 10, color: '#E5E5E5' }}>
            {['Murid, kelas & jadual peribadi', 'Anugerah bintang & kad bercetak', 'PBD, peperiksaan & imbas OMR dengan telefon', 'Berfungsi tanpa internet — data kekal di komputer anda'].map((x) => <li key={x} className="row" style={{ gap: 10 }}><span style={{ width: 8, height: 8, background: '#C9A227' }} />{x}</li>)}
          </ul>
        </div>
        <span style={{ fontSize: 12, color: '#8F8F8F' }}>© 2026 MyKlas · Ts Abd Rahman. Hak cipta terpelihara. · sakira.ari@gmail.com</span>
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
    <Split>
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
        <Card title="Aktifkan MyKlas" actions={<Btn size="sm" kind="ghost" onClick={() => setMode('choose')}>← Kembali</Btn>}>
          <KeyForm />
          <p style={{ fontSize: 12.5, color: 'var(--mut)', lineHeight: 1.55, margin: '14px 0 0' }}>Pengaktifan kali pertama memerlukan internet. Selepas itu MyKlas berfungsi tanpa internet dan menyemak lesen secara senyap. Satu key untuk satu komputer.</p>
        </Card>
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
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1, color: 'var(--warn)' }}>{L.mode === 'invalid' ? 'LESEN TIDAK SAH' : `TEMPOH PERCUBAAN TAMAT · ${fmtDate(new Date(L.trialEnd || Date.now()).toISOString())}`}</span>
          <h2 style={{ margin: 0, fontSize: 24 }}>Masukkan key lesen untuk meneruskan</h2>
          <p style={{ margin: 0, color: 'var(--ink-2)', lineHeight: 1.55 }}>{L.mode === 'invalid' ? 'Key lesen pada komputer ini tidak lagi sah. Masukkan key yang sah atau hubungi pembangun.' : 'Terima kasih kerana mencuba MyKlas selama 60 hari. Untuk terus menggunakan MyKlas, masukkan key lesen anda atau beli lesen di laman web kami.'}</p>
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
        <Card title="Bantuan">
          <div className="col" style={{ fontSize: 13.5, lineHeight: 1.6 }}>
            <span>Satu key untuk satu komputer. Untuk tukar komputer, hubungi pembangun dengan ID komputer di atas.</span>
            <a href="mailto:sakira.ari@gmail.com?subject=Lesen%20MyKlas">sakira.ari@gmail.com</a>
          </div>
        </Card>
      </div>
    </Page>
  );
}
