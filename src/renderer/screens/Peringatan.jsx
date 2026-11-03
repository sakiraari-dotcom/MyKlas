import React, { useEffect, useState } from 'react';
import { api, sys, Btn, Card, Modal, Page, Switch, useApp, useData, fmtDate, Loading } from '../ui';

const DEF = { win: true, sound: true, morning: true, start: true, tray: true, missed: true, ev: true, cls: false, clsMin: 5, days: [1, 2, 3, 4, 5], quietFrom: '18:00', quietTo: '06:30', skipHol: true };
const DAYS = [[1, 'Isn'], [2, 'Sel'], [3, 'Rab'], [4, 'Kha'], [5, 'Jum'], [6, 'Sab'], [0, 'Ahd']];

export function RemindersPopup({ onClose }) {
  const app = useApp();
  const { data, reload } = useData(() => api('reminders.pending'), []);
  const close = async () => { await api('reminders.dismissAll'); onClose(); };
  useEffect(() => { if (data && !data.length) onClose(); }, [data, onClose]);
  if (!data || !data.length) return null;
  return (
    <Modal dark title={`Anda ada ${data.length} peringatan`} sub={`Selamat datang, ${app.profile?.nick || 'cikgu'}`} onClose={close}
      footer={<><a href="#/jadual" onClick={close} style={{ fontWeight: 700, fontSize: 13 }}>Buka Jadual &amp; Acara →</a><Btn kind="gold" onClick={close}>Teruskan</Btn></>}>
      <div className="col" style={{ gap: 0, margin: '-18px -22px' }}>
        {data.map((r) => (
          <div key={r.id} className="row" style={{ padding: '12px 22px', borderBottom: '1px solid var(--line-3)', flexWrap: 'nowrap' }}>
            <span className={`badge ${r.kind === 'class' ? 'dark' : ''}`}>{r.kind === 'class' ? 'Waktu' : 'Acara'}</span>
            <div className="col" style={{ flex: 1, gap: 2 }}><b>{r.title}</b><span style={{ fontSize: 12, color: 'var(--mut)' }}>{r.body}</span></div>
            <Btn size="sm" onClick={async () => { await api('reminders.snooze', { id: r.id, minutes: 60 * 18 }); reload(); }}>Ingatkan esok</Btn>
            <Btn size="sm" kind="primary" onClick={async () => { await api('reminders.done', { id: r.id }); reload(); }}>Selesai</Btn>
          </div>
        ))}
      </div>
    </Modal>
  );
}

export default function Peringatan() {
  const app = useApp();
  const [p, setP] = useState(null);
  const pending = useData(() => api('reminders.pending'), []);
  useEffect(() => { api('settings.get', { key: 'notify', def: DEF }).then((v) => setP({ ...DEF, ...v })); }, []);
  const save = async (next) => { setP(next); await api('settings.set', { key: 'notify', value: next }); sys('notify.apply').catch(() => {}); };
  if (!p) return <Loading />;
  const T = ({ k, t, d, dep }) => (
    <div className="row between" style={{ padding: '8px 0', opacity: dep && !p[dep] ? 0.45 : 1, flexWrap: 'nowrap' }}>
      <div className="col" style={{ gap: 2 }}><b style={{ fontSize: 14 }}>{t}</b><span style={{ fontSize: 12, color: 'var(--mut)' }}>{d}</span></div>
      <Switch label={t} on={p[k] && !(dep && !p[dep])} disabled={dep && !p[dep]} onChange={(v) => save({ ...p, [k]: v })} />
    </div>
  );
  return (
    <Page title="Peringatan & Notifikasi" crumb="Tetapan › Peringatan" actions={<Btn onClick={() => sys('notify.test').then(() => app.toast('Notifikasi ujian dihantar'))}>Uji notifikasi</Btn>}>
      <div className="grid g2">
        <Card title="Tetapan">
          <span className="lbl" style={{ color: 'var(--link)' }}>Notifikasi</span>
          <T k="win" t="Notifikasi Windows" d="Kotak kecil di penjuru kanan bawah skrin" />
          <T k="sound" t="Bunyi notifikasi" d="Bunyi ringkas bila peringatan muncul" dep="win" />
          <T k="morning" t="Ringkasan pagi" d="Senarai acara & kelas hari ini semasa MyKlas dibuka" />
          <span className="lbl" style={{ color: 'var(--link)', display: 'block', marginTop: 12 }}>Supaya peringatan tidak terlepas</span>
          <T k="start" t="Buka MyKlas semasa Windows dimulakan" d="MyKlas dibuka secara senyap di tray" />
          <T k="tray" t="Kekal di tray bila tetingkap ditutup" d="Butang × hanya menyorokkan tetingkap" />
          <T k="missed" t="Papar peringatan yang terlepas" d="Bila MyKlas dibuka selepas komputer dimatikan" />
          <span className="lbl" style={{ color: 'var(--link)', display: 'block', marginTop: 12 }}>Jenis peringatan</span>
          <T k="ev" t="Peringatan acara" d="Ikut pilihan dalam setiap acara (pada hari / 1 hari / 3 hari / 1 minggu)" />
          <T k="cls" t="Peringatan waktu mengajar" d="Notifikasi beberapa minit sebelum setiap waktu dalam jadual" />
          {p.cls && <div className="col" style={{ padding: '6px 0 4px' }}>
            <div className="row"><span style={{ fontWeight: 600 }}>Ingatkan saya</span>{[5, 10, 15].map((m) => <button key={m} className={`chip ${p.clsMin === m ? 'on' : ''}`} onClick={() => save({ ...p, clsMin: m })}>{m} min</button>)}<span>sebelum waktu bermula</span></div>
            <div className="row"><span style={{ fontWeight: 600 }}>Hari</span>{DAYS.map(([d, l]) => <button key={d} className={`chip ${p.days.includes(d) ? 'on' : ''}`} onClick={() => save({ ...p, days: p.days.includes(d) ? p.days.filter((x) => x !== d) : [...p.days, d] })}>{l}</button>)}</div>
          </div>}
          <div className="row" style={{ marginTop: 10 }}>
            <label className="f"><span>Waktu senyap mula</span><input className="inp" type="time" value={p.quietFrom} onChange={(e) => save({ ...p, quietFrom: e.target.value })} /></label>
            <label className="f"><span>Tamat</span><input className="inp" type="time" value={p.quietTo} onChange={(e) => save({ ...p, quietTo: e.target.value })} /></label>
          </div>
        </Card>
        <div className="col" style={{ gap: 16 }}>
          <Card title={`Peringatan aktif · ${pending.data ? pending.data.length : 0}`} pad={false}>
            {!pending.data ? <Loading /> : !pending.data.length ? <div className="empty"><b>Tiada peringatan buat masa ini.</b>Peringatan acara dijana mengikut tetapan setiap acara di Jadual.</div> :
              pending.data.map((r) => <div key={r.id} className="row" style={{ padding: '10px 18px', borderTop: '1px solid var(--line-3)', flexWrap: 'nowrap' }}>
                <div className="col" style={{ flex: 1, gap: 2 }}><b>{r.title}</b><span style={{ fontSize: 12, color: 'var(--mut)' }}>{r.body}</span></div>
                <Btn size="sm" onClick={async () => { await api('reminders.snooze', { id: r.id }); pending.reload(); }}>1 jam lagi</Btn>
                <Btn size="sm" kind="primary" onClick={async () => { await api('reminders.done', { id: r.id }); pending.reload(); }}>Selesai</Btn>
              </div>)}
          </Card>
          <div className="note"><b>Had sistem luar talian:</b> notifikasi hanya muncul jika MyKlas berjalan (tetingkap terbuka atau di tray). Jika komputer dimatikan, peringatan yang terlepas dipaparkan bila MyKlas dibuka semula. Tiada notifikasi ke telefon.</div>
        </div>
      </div>
    </Page>
  );
}
