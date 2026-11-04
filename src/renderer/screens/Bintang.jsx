import React, { useEffect, useState } from 'react';
import { api, sys, Btn, Card, ClassPicker, Empty, Icon, Modal, Page, Seg, useApp, useData, Loading } from '../ui';

const Star = ({ s = 14, fill = '#C9A227' }) => <svg aria-hidden="true" width={s} height={s} viewBox="0 0 24 24" fill={fill} stroke="#141414" strokeWidth="1.4" strokeLinejoin="round"><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z" /></svg>;

export default function Bintang({ query }) {
  const app = useApp();
  const classes = useData(() => api('classes.list'), []);
  const cats = useData(() => api('stars.categories'), []);
  const [cid, setCid] = useState(query.class ? Number(query.class) : null);
  const [period, setPeriod] = useState('month');
  const [sel, setSel] = useState(query.student ? [Number(query.student)] : []);
  const [cat, setCat] = useState(null);
  const [cards, setCards] = useState(false);
  useEffect(() => { if (!cid && classes.data && classes.data[0]) setCid(classes.data[0].id); }, [classes.data, cid]);
  useEffect(() => { if (!cat && cats.data) setCat(cats.data[0]); }, [cats.data, cat]);
  const board = useData(() => (cid ? api('stars.board', { class_id: cid, period }) : Promise.resolve([])), [cid, period]);
  const recent = useData(() => api('stars.recent', { limit: 10 }), []);
  const give = async (n = 1) => {
    try { await api('stars.give', { student_ids: sel, category: cat, count: n }); app.toast(`⭐ ${n} bintang diberi kepada ${sel.length} murid`); setSel([]); board.reload(); recent.reload(); } catch (e) { app.fail(e); }
  };
  const toggle = (id) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  const cls = classes.data && classes.data.find((c) => c.id === cid);
  return (
    <Page title="Anugerah Bintang" crumb="Pilih murid, pilih kategori, beri bintang. Cetak kad bintang untuk ditampal di kelas."
      actions={<><ClassPicker classes={classes.data} value={cid} onChange={(v) => { setCid(v); setSel([]); }} /><Btn icon="print" onClick={() => setCards(true)} disabled={!board.data || !board.data.length}>Cetak Kad Bintang</Btn></>}>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,2fr) minmax(280px,1fr)' }}>
        <Card title={cls ? `Murid ${cls.name}` : 'Murid'} pad={false} actions={<><Seg value={period} onChange={setPeriod} options={[{ value: 'week', label: 'Minggu ini' }, { value: 'month', label: 'Bulan ini' }, { value: 'all', label: 'Sesi' }]} /><Btn size="sm" onClick={() => setSel(sel.length === (board.data || []).length ? [] : (board.data || []).map((s) => s.id))}>{sel.length && sel.length === (board.data || []).length ? 'Nyahpilih semua' : 'Pilih semua'}</Btn></>}>
          {!board.data ? <Loading /> : !board.data.length ? <Empty title="Tiada murid dalam kelas ini" /> : (
            <div style={{ padding: 16, display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', gap: 10 }}>
              {board.data.map((s, i) => { const on = sel.includes(s.id); return (
                <button key={s.id} onClick={() => toggle(s.id)} aria-pressed={on} style={{ textAlign: 'left', padding: 12, borderRadius: 10, border: on ? '2px solid var(--ink)' : '1px solid var(--line)', background: on ? 'var(--gold-tt)' : 'var(--surface)', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <span className="row between"><span className="mono" style={{ fontSize: 12, color: 'var(--mut)' }}>{String(s.no).padStart(2, '0')}</span>{i < 3 && s.total > 0 && period !== 'all' && <span className="badge">#{i + 1}</span>}{on && <Icon name="check" size={16} stroke={3} />}</span>
                  <b style={{ fontSize: 13.5, lineHeight: 1.25 }}>{s.short}</b>
                  <span className="row mono" style={{ gap: 4, fontWeight: 700 }}><Star />{s.total}</span>
                </button>); })}
            </div>
          )}
        </Card>
        <div className="col" style={{ gap: 16 }}>
          <Card title={`Beri bintang · ${sel.length} dipilih`}>
            <div className="col">
              <span className="lbl">Kategori</span>
              <div className="row" style={{ gap: 6 }}>{(cats.data || []).map((c) => <button key={c} className={`chip ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>{c}</button>)}</div>
              <div className="row" style={{ marginTop: 6 }}>
                <Btn kind="gold" size="lg" disabled={!sel.length} onClick={() => give(1)} style={{ flex: 1 }}><Star s={18} fill="#141414" /> +1 bintang</Btn>
                <Btn size="lg" disabled={!sel.length} onClick={() => give(3)}>+3</Btn>
              </div>
              <CatEditor cats={cats.data || []} onSaved={cats.reload} />
            </div>
          </Card>
          <Card title="Terkini" pad={false}>
            {(recent.data || []).map((r) => <div key={r.id} className="row between" style={{ padding: '8px 18px', borderTop: '1px solid var(--line-3)', flexWrap: 'nowrap' }}><span style={{ fontSize: 13 }}><b>{r.name.split(' ').slice(0, 2).join(' ')}</b> · {r.category}</span><span className="row" style={{ gap: 6 }}><span className="mono">+{r.count}</span><button className="btn ghost sm" aria-label="Batal" onClick={async () => { await api('stars.undo', { id: r.id }); recent.reload(); board.reload(); }}>↺</button></span></div>)}
            {recent.data && !recent.data.length && <Empty title="Belum ada bintang" />}
          </Card>
        </div>
      </div>
      {cards && <StarCards students={board.data} cls={cls} onClose={() => setCards(false)} />}
    </Page>
  );
}

function CatEditor({ cats, onSaved }) {
  const [v, setV] = useState('');
  const add = async () => { if (!v.trim()) return; await api('settings.set', { key: 'starCats', value: [...cats, v.trim()] }); setV(''); onSaved(); };
  return <div className="row" style={{ marginTop: 8 }}><input className="inp" style={{ flex: 1, minHeight: 34 }} placeholder="Kategori baharu…" value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} /><Btn size="sm" onClick={add}>Tambah</Btn></div>;
}

function StarCards({ students, cls, onClose }) {
  const app = useApp();
  const [title, setTitle] = useState('Bintang Kelas Bulan Ini');
  const list = students.filter((s) => s.total > 0);
  const pages = []; for (let i = 0; i < list.length; i += 8) pages.push(list.slice(i, i + 8));
  return (
    <Modal wide title="Cetak Kad Bintang" sub={`A4 · 8 kad sehelai · ${list.length} murid ada bintang`} onClose={onClose}
      footer={<><input className="inp" style={{ maxWidth: 320 }} value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Tajuk kad" /><div className="row"><Btn onClick={() => sys('pdf', { defaultPath: `Kad Bintang ${cls?.name}.pdf`, drive: 'Kad & Slip' })}>Simpan PDF</Btn><Btn kind="primary" icon="print" onClick={() => sys('print')}>Cetak</Btn></div></>}>
      <div className="paper" style={{ flexDirection: 'column', alignItems: 'center', gap: 16 }}>
        <div className="print-area">
          {pages.map((pg, pi) => (
            <div key={pi} className={`sheet ${pi < pages.length - 1 ? 'pb' : ''}`} style={{ width: '210mm', minHeight: '297mm', padding: '10mm', display: 'grid', gridTemplateColumns: '1fr 1fr', gridAutoRows: '66mm', gap: '4mm', marginBottom: 16 }}>
              {pg.map((s) => (
                <div key={s.id} style={{ border: '1.5px dashed #8F8F8F', borderRadius: 8, padding: '6mm', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '2mm', textAlign: 'center', background: '#FBF6E9' }}>
                  <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, color: '#7A6118' }}>{title.toUpperCase()}</span>
                  <div style={{ display: 'flex', gap: 3 }}>{Array.from({ length: Math.min(5, s.total) }, (_, i) => <Star key={i} s={26} />)}</div>
                  <b style={{ fontSize: 17, lineHeight: 1.2 }}>{s.name}</b>
                  <span style={{ fontSize: 12 }}>{cls?.name} · <b className="mono">{s.total}</b> bintang</span>
                  <span style={{ fontSize: 9, color: '#5E5A52', marginTop: 'auto' }}>{app.school} · {app.profile?.nick}</span>
                </div>
              ))}
            </div>
          ))}
          {!pages.length && <div className="sheet" style={{ padding: 30 }}>Belum ada murid yang mempunyai bintang dalam tempoh ini.</div>}
        </div>
      </div>
    </Modal>
  );
}
