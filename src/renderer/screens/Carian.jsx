import React, { useEffect, useRef, useState } from 'react';
import { api, Avatar, Icon, useApp, useDebounced } from '../ui';

export default function SearchModal({ onClose }) {
  const app = useApp();
  const [q, setQ] = useState('');
  const [cls, setCls] = useState(null);
  const [classes, setClasses] = useState([]);
  const [res, setRes] = useState([]);
  const [idx, setIdx] = useState(0);
  const dq = useDebounced(q, 120);
  const ref = useRef();
  useEffect(() => { ref.current && ref.current.focus(); api('classes.list').then(setClasses); }, []);
  useEffect(() => { api('students.search', { q: dq, class_id: cls, limit: dq ? 30 : 8 }).then((r) => { setRes(r); setIdx(0); }); }, [dq, cls]);
  const open = (s) => { onClose(); window.location.hash = `/murid?student=${s.id}&class=${s.class_id}`; };
  const onKey = (e) => {
    if (e.key === 'Escape') onClose();
    if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(res.length - 1, i + 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)); }
    if (e.key === 'Enter' && res[idx]) open(res[idx]);
  };
  const hl = (name) => {
    const t = dq.trim().toLowerCase(); const i = t ? name.toLowerCase().indexOf(t) : -1;
    if (i < 0) return name;
    return <>{name.slice(0, i)}<strong style={{ background: 'var(--gold-t)', borderRadius: 3 }}>{name.slice(i, i + t.length)}</strong>{name.slice(i + t.length)}</>;
  };
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label="Carian pantas murid" className="modal" style={{ maxWidth: 720 }}>
        <label className="row" style={{ padding: '0 20px', minHeight: 62, borderBottom: '1px solid var(--line-2)', flexWrap: 'nowrap' }}>
          <Icon name="search" size={22} /><span className="sr">Cari murid</span>
          <input ref={ref} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} placeholder="Taip nama murid, kelas atau No. Matrik…" style={{ flex: 1, border: 0, outline: 'none', font: 'inherit', fontSize: 18, background: 'transparent', color: 'var(--ink)' }} />
          <kbd className="mono" style={{ fontSize: 12, border: '1px solid var(--input)', borderRadius: 6, padding: '3px 8px' }}>Esc</kbd>
        </label>
        <div className="row" style={{ padding: '10px 20px', borderBottom: '1px solid var(--line-2)', gap: 6 }}>
          <button className={`chip ${!cls ? 'on' : ''}`} onClick={() => setCls(null)}>Semua</button>
          {classes.map((c) => <button key={c.id} className={`chip ${cls === c.id ? 'on' : ''}`} onClick={() => setCls(c.id)}>{c.name}</button>)}
        </div>
        <div style={{ maxHeight: 460, overflowY: 'auto', padding: '6px 0' }} role="listbox">
          <span className="lbl" style={{ display: 'block', padding: '8px 20px' }}>{dq ? `Murid · ${res.length} ditemui` : 'Murid'}</span>
          {res.map((s, i) => (
            <div key={s.id} role="option" aria-selected={i === idx} onMouseEnter={() => setIdx(i)} onClick={() => open(s)} className="row" style={{ padding: '9px 20px', gap: 14, flexWrap: 'nowrap', cursor: 'pointer', background: i === idx ? 'var(--gold-tt)' : 'transparent', borderLeft: `3px solid ${i === idx ? 'var(--gold)' : 'transparent'}` }}>
              <Avatar initials={s.initials} />
              <div className="col" style={{ flex: 1, gap: 1, minWidth: 0 }}>
                <span style={{ fontWeight: 500 }}>{hl(s.name)} {s.remedial && <span className="badge dark" style={{ marginLeft: 6 }}>PEMULIHAN</span>}</span>
                <span style={{ fontSize: 12, color: 'var(--mut)' }}>{s.class_name} · Bil. {String(s.no).padStart(2, '0')} · <span className="mono">{s.matric}</span></span>
              </div>
              <span className="row mono" style={{ gap: 4 }}><Icon name="star" size={14} />{s.stars}</span>
              <button className="btn sm" onClick={(e) => { e.stopPropagation(); onClose(); window.location.hash = `/bintang?class=${s.class_id}&student=${s.id}`; }}>+ Bintang</button>
            </div>
          ))}
          {dq && !res.length && <div className="empty"><b>Tiada murid bernama “{dq}”</b>Semak ejaan, atau cuba sebahagian nama sahaja.</div>}
        </div>
        <div className="mf" style={{ fontSize: 12, color: 'var(--mut)' }}><span>↑↓ pilih · Enter buka profil · Ctrl K dari mana-mana skrin</span><span>Berfungsi tanpa internet</span></div>
      </div>
    </div>
  );
}
