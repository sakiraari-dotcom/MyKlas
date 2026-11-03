import React, { useEffect, useState } from 'react';
import { api, sys, Btn, Card, Empty, Page, useApp, useData, Loading } from '../ui';
import { onEvent } from '../bridge';

export default function Imbas({ params }) {
  const app = useApp();
  const id = Number(params.id);
  const res = useData(() => api('exams.results', { id }), [id]);
  const [sess, setSess] = useState(null);
  const [addr, setAddr] = useState(null);
  const [feed, setFeed] = useState([]);
  const [err, setErr] = useState(null);
  const open = async (address) => {
    setErr(null);
    try { const s = await sys('scan.open', { exam_id: id, address }); setSess(s); setAddr(address || (s.addresses[0] && s.addresses[0].address)); } catch (e) { setErr(e.message); }
  };
  useEffect(() => { open(); }, [id]); // eslint-disable-line
  useEffect(() => () => { if (sess) sys('scan.close', { token: sess.token }).catch(() => {}); }, [sess]);
  useEffect(() => onEvent((type, p) => { if (type === 'scan' && p.exam_id === id) { setFeed((f) => [p, ...f].slice(0, 40)); res.reload(); } }), [id]); // eslint-disable-line
  if (!res.data) return <Loading />;
  const { exam: e, done, total, rows } = res.data;
  const pending = rows.filter((r) => !r.result).map((r) => r.student);
  const noLan = sess && !sess.addresses.length;
  return (
    <Page title={`Imbas OMR · ${e.name}`} back={{ to: `/peperiksaan/${id}`, label: e.name }} crumb={[e.class_name, e.subject, `${e.questions} soalan`].filter(Boolean).join(' · ')}
      actions={<a className="btn primary" href={`#/peperiksaan/${id}`}>Selesai · lihat keputusan</a>}>
      {err && <div className="note warn">{err}</div>}
      <div className="grid" style={{ gridTemplateColumns: 'minmax(320px,420px) minmax(0,1fr)' }}>
        <div className="col" style={{ gap: 16 }}>
          <Card title="1 · Imbas kod QR dengan telefon">
            {!sess ? <Loading /> : <div className="col" style={{ alignItems: 'center', textAlign: 'center' }}>
              <img src={sess.qr} alt="Kod QR untuk telefon" style={{ width: 260, height: 260, border: '8px solid #fff', borderRadius: 10, boxShadow: '0 0 0 1px var(--line)' }} />
              <span className="mono" style={{ fontSize: 13, wordBreak: 'break-all' }}>{sess.url}</span>
              <span style={{ fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.5 }}>Buka kamera telefon → imbas kod ini → halaman <b>MyKlas Imbas</b> dibuka dalam pelayar. Tiada apl perlu dipasang.</span>
              {sess.addresses.length > 1 && <label className="f" style={{ width: '100%', textAlign: 'left' }}><span>Rangkaian</span><select className="inp" value={addr || ''} onChange={(x) => open(x.target.value)}>{sess.addresses.map((a) => <option key={a.address} value={a.address}>{a.address} · {a.name}{a.hotspot ? ' (hotspot)' : ''}</option>)}</select></label>}
            </div>}
          </Card>
          <div className={`note ${noLan ? 'warn' : ''}`} style={{ lineHeight: 1.6 }}>
            <b>Telefon & komputer mesti dalam rangkaian yang sama.</b> Jika Wi-Fi sekolah menghalang (telefon tidak dapat membuka halaman):
            <ol style={{ margin: '6px 0 0', paddingLeft: 18 }}>
              <li>Hidupkan <b>Mobile hotspot</b> di laptop (Tetapan Windows › Rangkaian) dan sambung telefon kepadanya, <b>atau</b></li>
              <li>Hidupkan hotspot telefon dan sambung laptop kepadanya.</li>
            </ol>
            Data telefon tidak digunakan — gambar dihantar terus ke komputer. Jika Windows bertanya, benarkan MyKlas dalam rangkaian <b>Peribadi</b>.
          </div>
        </div>
        <div className="col" style={{ gap: 16 }}>
          <div className="grid g3">
            <div className="card stat dark"><span className="k">Diimbas</span><span className="v">{done} / {total}</span><div className="meter"><i style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div></div>
            <div className="card stat"><span className="k">Perlu semakan</span><span className="v">{rows.filter((r) => r.result && r.result.needs_review).length + res.data.unmatched.length}</span></div>
            <div className="card stat"><span className="k">Skema</span><span className="v">{e.answer_key.filter(Boolean).length ? 'Ada' : 'Belum'}</span></div>
          </div>
          <Card title="2 · Keputusan masuk secara langsung" pad={false}>
            {!feed.length ? <Empty title="Menunggu gambar daripada telefon…">Setiap gambar ditanda di komputer dalam kira-kira sesaat. Keputusan muncul di sini dan di telefon.</Empty> :
              feed.map((f, i) => <div key={i} className="row" style={{ padding: '10px 18px', borderTop: '1px solid var(--line-3)', flexWrap: 'nowrap', background: i === 0 ? 'var(--gold-tt)' : 'transparent' }}>
                <span className={`badge ${f.ok ? (f.needsReview ? '' : 'ok') : 'warn'}`}>{f.ok ? (f.needsReview ? 'Semak' : '✓') : 'Gagal'}</span>
                <span style={{ flex: 1 }}>{f.ok ? <><b className="mono">{f.studentNo != null ? String(f.studentNo).padStart(2, '0') : '??'}</b> · {f.name || 'Nombor tidak dipadankan'}{f.replaced ? ' · keputusan lama diganti' : ''}</> : f.error}</span>
                {f.ok && <span className="mono" style={{ fontWeight: 700 }}>{f.total ? `${f.score}/${f.total} (${f.percent}%)` : '—'}</span>}
              </div>)}
          </Card>
          <Card title={`Belum diimbas · ${pending.length}`}>
            <div className="row" style={{ gap: 6 }}>{pending.map((s) => <span key={s.id} className="badge mute">{String(s.no).padStart(2, '0')} {s.short}</span>)}{!pending.length && <span style={{ color: 'var(--ok)', fontWeight: 600 }}>Semua murid sudah diimbas 🎉</span>}</div>
          </Card>
        </div>
      </div>
    </Page>
  );
}
