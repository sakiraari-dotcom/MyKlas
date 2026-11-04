import React, { useState } from 'react';
import { api, sys, Btn, Card, Empty, Page, useApp, useData, fmtDate } from '../ui';

export default function Mesej() {
  const app = useApp();
  const list = useData(() => api('messages.list'), []);
  const [open, setOpen] = useState(null);
  const pick = async (m) => { setOpen(m.id); if (!m.read) { await api('messages.read', { id: m.id }); list.reload(); app.refresh(); } };
  const cur = (list.data || []).find((m) => m.id === open);
  const [busy, setBusy] = useState(false);
  const check = async () => { setBusy(true); try { await sys('messages.fetch'); await list.reload(); app.refresh(); app.toast('Mesej dikemas kini'); } catch { app.toast('Tidak dapat menyemak — pastikan komputer dalam talian'); } setBusy(false); };
  return (
    <Page title="Mesej daripada Pembangun" crumb="Pengumuman, kemas kini dan tawaran MyKlas · diterima apabila komputer dalam talian"
      actions={<Btn onClick={check} disabled={busy}>{busy ? 'Menyemak…' : 'Semak mesej baharu'}</Btn>}>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(260px,360px) minmax(0,1fr)', alignItems: 'start' }}>
        <Card pad={false}>
          {(list.data || []).map((m) => <button key={m.id} onClick={() => pick(m)} className="col" style={{ width: '100%', gap: 2, padding: '10px 18px', border: 0, borderTop: '1px solid var(--line-3)', background: m.id === open ? 'var(--gold-tt)' : 'transparent', cursor: 'pointer', textAlign: 'left', color: 'var(--ink)' }}>
            <span className="row between" style={{ width: '100%' }}><b style={{ fontWeight: m.read ? 500 : 700 }}>{!m.read && '● '}{m.title}</b><span className={`badge ${m.kind === 'update' ? 'ok' : m.kind === 'promo' ? 'gold' : ''}`}>{{ update: 'Kemas kini', promo: 'Tawaran', info: 'Info' }[m.kind] || m.kind}</span></span>
            <span style={{ fontSize: 12, color: 'var(--mut)' }}>{fmtDate(String(m.received_at).slice(0, 10))}</span>
          </button>)}
          {list.data && !list.data.length && <Empty title="Tiada mesej">Mesej daripada pembangun akan muncul di sini.</Empty>}
        </Card>
        {cur ? <Card title={cur.title}>
          <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.65, fontSize: 14 }}>{cur.body}</div>
          {cur.url && <div style={{ marginTop: 14 }}><Btn kind="primary" onClick={() => sys('openExternal', { url: cur.url })}>Buka pautan</Btn></div>}
        </Card> : <Card><Empty title="Pilih mesej untuk dibaca" /></Card>}
      </div>
      <div className="note">Perlu bantuan? E-mel <b>{app.cfg?.supportEmail || 'sakira.ari@gmail.com'}</b> · Versi MyKlas {app.version}</div>
    </Page>
  );
}
