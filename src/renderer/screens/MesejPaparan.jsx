import React, { useState } from 'react';
import { api, sys, Btn, useApp, useData } from '../ui';

// Gaya 4 jenis mesej (ikut mockup Admin › Mesej kepada Pengguna)
export const MSG_KIND = {
  info:    { name: 'Makluman',   bg: 'var(--surface)', bd: 'var(--line)', tag: '#141414', tagFg: '#FFFFFF' },
  update:  { name: 'Kemas Kini', bg: '#FBF6E9', bd: '#E7D9B0', tag: '#C9A227', tagFg: '#141414' },
  penting: { name: 'Penting',    bg: '#FFF1EB', bd: '#F2C9B5', tag: '#9A3412', tagFg: '#FFFFFF' },
  promo:   { name: 'Promosi',    bg: '#F6EED8', bd: '#E7D9B0', tag: '#7A6118', tagFg: '#FFFFFF' },
};
export const kindOf = (k) => MSG_KIND[k] || MSG_KIND.info;
export function KindTag({ kind, suffix }) {
  const K = kindOf(kind);
  return <span style={{ alignSelf: 'flex-start', fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 999, background: K.tag, color: K.tagFg, whiteSpace: 'nowrap' }}>{K.name}{suffix || ''}</span>;
}
const open = (m) => m.url && sys('openExternal', { url: m.url });

/** Sepanduk di atas Papan Pemuka — boleh ditutup (×). */
export function MessageBanners() {
  const app = useApp();
  const d = useData(() => api('messages.active'), [app.unreadMessages]);
  const [gone, setGone] = useState({});
  const list = ((d.data && d.data.banners) || []).filter((m) => !gone[m.id]);
  if (!list.length) return null;
  const close = async (m) => { setGone({ ...gone, [m.id]: true }); await api('messages.dismiss', { id: m.id }); app.refresh(); };
  return list.map((m) => { const K = kindOf(m.kind); const isDark = document.documentElement.dataset.theme === 'malam-gelap'; return (
    <section key={m.id} role="status" aria-label={`Mesej daripada pembangun: ${m.title}`} className="no-print"
      style={{ background: isDark ? 'var(--surface)' : K.bg, border: `1px solid ${isDark ? 'var(--line)' : K.bd}`, borderLeft: `5px solid ${K.tag}`, borderRadius: 12, padding: '14px 16px', display: 'flex', gap: 14, alignItems: 'flex-start' }}>
      <KindTag kind={m.kind} />
      <div className="col" style={{ flex: 1, gap: 4, minWidth: 0 }}>
        <b style={{ fontSize: 15 }}>{m.title}</b>
        <span style={{ fontSize: 13.5, lineHeight: 1.55, color: 'var(--ink-2)', whiteSpace: 'pre-wrap' }}>{m.body}</span>
        {m.url && <Btn size="sm" kind="primary" style={{ alignSelf: 'flex-start', marginTop: 6 }} onClick={() => { open(m); api('messages.read', { id: m.id }); }}>{m.button || 'Buka pautan'}</Btn>}
      </div>
      <button className="btn ghost sm" onClick={() => close(m)} aria-label="Tutup mesej" title="Tutup">✕</button>
    </section>); });
}

/** Tetingkap timbul (wajib dibaca) — hanya boleh ditutup dengan butang. */
export function MessagePopup() {
  const app = useApp();
  const d = useData(() => api('messages.active'), [app.unreadMessages]);
  const [gone, setGone] = useState({});
  const m = ((d.data && d.data.popups) || []).find((x) => !gone[x.id]);
  if (!m) return null;
  const K = kindOf(m.kind);
  const close = async () => { setGone({ ...gone, [m.id]: true }); await api('messages.dismiss', { id: m.id }); app.refresh(); };
  return (
    <div className="overlay" style={{ zIndex: 60 }}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="msg-t" aria-describedby="msg-b" className="modal" style={{ maxWidth: 480 }}>
        <div style={{ height: 6, background: K.tag, flex: 'none' }} />
        <div className="mb" style={{ gap: 12, padding: '22px 24px' }}>
          <KindTag kind={m.kind} suffix=" · daripada Pembangun" />
          <h2 id="msg-t" style={{ margin: 0, fontSize: 20 }}>{m.title}</h2>
          <div id="msg-b" style={{ fontSize: 14.5, lineHeight: 1.6, color: 'var(--ink-2)', whiteSpace: 'pre-wrap' }}>{m.body}</div>
        </div>
        <div className="mf" style={{ justifyContent: 'flex-end' }}>
          {m.url && <Btn kind="primary" onClick={() => { open(m); close(); }}>{m.button || 'Buka pautan'}</Btn>}
          <Btn onClick={close} autoFocus>Tutup</Btn>
        </div>
      </div>
    </div>
  );
}
