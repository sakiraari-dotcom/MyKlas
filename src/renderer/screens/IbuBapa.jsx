import React, { useEffect, useState } from 'react';
import { api, sys, Btn, Card, ClassPicker, Empty, Modal, Page, Seg, useApp, useData, Loading } from '../ui';

const TPL = 'Assalamualaikum / Salam sejahtera {penjaga},\nLaporan ringkas {nama} ({kelas}):\n⭐ Bintang terkumpul: {bintang}\n📘 Purata PBD{subjek}: TP {pbd}\n{catatan}\nTerima kasih.\n— {guru}';

export default function IbuBapa() {
  const app = useApp();
  const classes = useData(() => api('classes.list'), []);
  const subjects = useData(() => api('subjects.list'), []);
  const [cid, setCid] = useState(null);
  const [sid, setSid] = useState('');
  const [mode, setMode] = useState('wa');
  const [tpl, setTpl] = useState(false);
  const [sent, setSent] = useState({});
  useEffect(() => { if (!cid && classes.data && classes.data[0]) setCid(classes.data[0].id); }, [classes.data, cid]);
  const msgs = useData(() => (cid ? api('parents.messages', { class_id: cid, subject_id: sid ? Number(sid) : null }) : Promise.resolve([])), [cid, sid]);
  const copy = async (m) => { try { await navigator.clipboard.writeText(m.text); app.toast('Mesej disalin — tampal di WhatsApp'); } catch { app.fail(new Error('Tidak dapat menyalin')); } };
  const cls = classes.data && classes.data.find((c) => c.id === cid);
  return (
    <Page title="Hantar Laporan kepada Ibu Bapa" crumb="Tanpa internet di pihak MyKlas · guru menghantar sendiri melalui WhatsApp atau slip bercetak"
      actions={<><ClassPicker classes={classes.data} value={cid} onChange={setCid} /><select className="inp" style={{ width: 'auto' }} value={sid} onChange={(e) => setSid(e.target.value)} aria-label="Subjek PBD"><option value="">Purata semua subjek</option>{(subjects.data || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select><Btn onClick={() => setTpl(true)}>Ubah templat</Btn></>}>
      <Seg value={mode} onChange={setMode} options={[{ value: 'wa', label: 'WhatsApp' }, { value: 'slip', label: 'Cetak slip' }]} />
      {!msgs.data ? <Loading /> : !msgs.data.length ? <Card><Empty title="Tiada murid dalam kelas ini" /></Card> : mode === 'wa' ? (
        <Card title={`${Object.keys(sent).length} / ${msgs.data.length} dihantar`} pad={false}>
          {msgs.data.map((m) => (
            <div key={m.id} className="row" style={{ padding: '12px 18px', borderTop: '1px solid var(--line-3)', alignItems: 'flex-start', flexWrap: 'nowrap', background: sent[m.id] ? 'var(--gold-tt)' : 'transparent' }}>
              <span className="mono" style={{ width: 26, fontWeight: 700 }}>{String(m.no).padStart(2, '0')}</span>
              <div className="col" style={{ flex: 1, gap: 4 }}><b>{m.name}</b><pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 12.5, color: 'var(--ink-2)' }}>{m.text}</pre></div>
              <div className="col" style={{ gap: 6, alignItems: 'stretch' }}>
                {m.wa ? <Btn size="sm" kind="gold" onClick={() => { sys('openExternal', { url: m.wa }); setSent({ ...sent, [m.id]: true }); }}>Buka WhatsApp</Btn> : <span className="badge warn">Tiada no. telefon</span>}
                <Btn size="sm" onClick={() => { copy(m); setSent({ ...sent, [m.id]: true }); }}>Salin mesej</Btn>
              </div>
            </div>
          ))}
        </Card>
      ) : (
        <>
          <div className="row end"><Btn onClick={() => sys('pdf', { defaultPath: `Slip ${cls?.name}.pdf`, drive: 'Kad & Slip' })}>Simpan PDF</Btn><Btn kind="primary" icon="print" onClick={() => sys('print')}>Cetak slip</Btn></div>
          <div className="paper"><div className="print-area">
            {chunk(msgs.data, 6).map((pg, i, arr) => (
              <div key={i} className={`sheet ${i < arr.length - 1 ? 'pb' : ''}`} style={{ width: '210mm', minHeight: '297mm', padding: '10mm', display: 'grid', gridTemplateColumns: '1fr 1fr', gridAutoRows: '90mm', gap: '4mm', marginBottom: 16 }}>
                {pg.map((m) => <div key={m.id} style={{ border: '1px dashed #8F8F8F', borderRadius: 6, padding: '6mm', fontSize: 11, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <b style={{ fontSize: 10, letterSpacing: 1, color: '#7A6118' }}>SLIP LAPORAN MURID · {app.school}</b>
                  <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit', lineHeight: 1.5 }}>{m.text}</pre>
                  <span style={{ marginTop: 'auto', fontSize: 9, color: '#888' }}>Tandatangan penjaga: ____________________</span>
                </div>)}
              </div>
            ))}
          </div></div>
        </>
      )}
      <div className="note">Tiada kod QR untuk ibu bapa dan tiada pelayan — maklumat hanya bintang & purata PBD, dihantar sendiri oleh guru. Pautan WhatsApp membuka WhatsApp Web/Desktop dengan mesej siap ditaip.</div>
      {tpl && <TemplateModal onClose={() => setTpl(false)} onSaved={msgs.reload} />}
    </Page>
  );
}

function chunk(a, n) { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; }

function TemplateModal({ onClose, onSaved }) {
  const [v, setV] = useState(null);
  useEffect(() => { api('settings.get', { key: 'parentTemplate', def: TPL }).then(setV); }, []);
  if (v == null) return null;
  return (
    <Modal title="Templat mesej ibu bapa" onClose={onClose} footer={<><Btn onClick={() => setV(TPL)}>Kembali ke lalai</Btn><Btn kind="primary" onClick={async () => { await api('settings.set', { key: 'parentTemplate', value: v }); onSaved(); onClose(); }}>Simpan</Btn></>}>
      <textarea className="inp" rows={9} value={v} onChange={(e) => setV(e.target.value)} />
      <span style={{ fontSize: 12.5, color: 'var(--mut)' }}>Kod: {'{penjaga} {nama} {kelas} {bintang} {subjek} {pbd} {catatan} {guru}'}</span>
    </Modal>
  );
}
