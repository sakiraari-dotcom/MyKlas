import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, sys, onEvent } from './bridge';

// ---------- Ikon ----------
const P = {
  home: 'M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-6 7-6s7 2 7 6M16 4a4 4 0 0 1 0 8M22 21c0-3-2-5-4-5.5',
  cal: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4',
  star: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z',
  clip: 'M5 4h14v17H5zM9 4h6v3H9zM9 12h6M9 16h4',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  scan: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16',
  print: 'M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z',
  card: 'M3 6h18v12H3zM7 10h4M7 14h6M15 10h2',
  box: 'M3 4h18v5H3zM5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4',
  doc: 'M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM14 3v5h5M8 13h8M8 17h5',
  cloud: 'M7 19h10a4 4 0 0 0 .6-8A6 6 0 0 0 6 10a4.5 4.5 0 0 0 1 9zM9.5 14l2 2 3.5-3.5',
  palette: 'M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.5-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5c0-4-4-7.6-9-7.6z',
  send: 'M22 2L11 13M22 2l-7 20-4-9-9-4z',
  bell: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21a2 2 0 0 0 4 0',
  lock: 'M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', check: 'M5 12l5 5 9-10', chev: 'M9 6l6 6-6 6', back: 'M15 6l-6 6 6 6',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6',
  coin: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9 9h4.5a2 2 0 0 1 0 4H9.5a2 2 0 0 0 0 4H15M12 6v2M12 17v2',
  key: 'M14 10a4 4 0 1 0-3.5 4L4 20.5V22h3v-2h2v-2h2l1.5-1.5A4 4 0 0 0 14 10z',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7', down: 'M12 4v11M7 10l5 5 5-5M5 20h14', upload: 'M12 20V9M7 14l5-5 5 5M5 4h14',
  phone: 'M7 2h10v20H7zM11 18h2', wa: 'M4 20l1.3-4A8 8 0 1 1 8 18.7z', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  minutes: 'M5 3h14v18H5zM8 8h8M8 12h8M8 16h5', medal: 'M7 3l5 7 5-7M12 21a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11z', group: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-3 3-5 6-5s6 2 6 5M14 15c3 0 6 2 6 5',
};
export function Icon({ name, size = 18, stroke = 2, style }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" style={style}>
      <path d={P[name] || P.doc} />
    </svg>
  );
}

// ---------- Konteks aplikasi ----------
export const AppCtx = createContext(null);
export const useApp = () => useContext(AppCtx);

// ---------- Hook data ----------
export function useData(fn, deps = []) {
  const [state, set] = useState({ data: null, error: null, loading: true });
  const seq = useRef(0);
  const load = useCallback(async () => {
    const my = ++seq.current;
    set((s) => ({ ...s, loading: true }));
    try { const data = await fn(); if (my === seq.current) set({ data, error: null, loading: false }); }
    catch (error) { if (my === seq.current) set({ data: null, error, loading: false }); }
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);
  // patch: kemas kini data tempatan serta-merta (cth. kotak tanda), sebelum dimuat semula daripada pangkalan data
  const patch = useCallback((f) => set((s) => (s.data ? { ...s, data: f(s.data) } : s)), []);
  return { ...state, reload: load, patch };
}

// ---------- Komponen asas ----------
export function Page({ title, crumb, back, actions, children, tabs }) {
  return (
    <>
      <header className="topbar no-print">
        <div>
          {back && <a className="back" href={`#${back.to}`}>← {back.label}</a>}
          <h1>{title}</h1>
          {crumb && <div className="crumb">{crumb}</div>}
        </div>
        {actions && <div className="row">{actions}</div>}
      </header>
      {tabs}
      <div className="content">{children}</div>
    </>
  );
}

export function Card({ title, actions, children, pad = true, style, className = '' }) {
  return (
    <section className={`card ${className}`} style={style}>
      {(title || actions) && <div className="hd"><h2>{title}</h2>{actions && <div className="row">{actions}</div>}</div>}
      {pad ? <div className="bd">{children}</div> : children}
    </section>
  );
}

export function Btn({ kind = '', size = '', icon, children, ...p }) {
  return <button type="button" className={`btn ${kind} ${size}`} {...p}>{icon && <Icon name={icon} size={16} />}{children}</button>;
}

export function Modal({ title, sub, onClose, children, footer, wide, dark }) {
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape' && onClose) onClose(); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget && onClose) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`modal ${wide ? 'wide' : ''}`}>
        <div className={`mh ${dark ? 'dark' : ''}`}>
          <div className="col" style={{ gap: 3 }}><h2>{title}</h2>{sub && <span style={{ fontSize: 13, color: dark ? '#BDBDBD' : 'var(--mut)' }}>{sub}</span>}</div>
          {onClose && <button className="btn ghost sm" onClick={onClose} aria-label="Tutup" style={dark ? { color: '#fff' } : null}><Icon name="x" /></button>}
        </div>
        <div className="mb">{children}</div>
        {footer && <div className="mf">{footer}</div>}
      </div>
    </div>
  );
}

export function Field({ label, children, error, hint, style }) {
  return (
    <label className="f" style={style}>
      <span>{label}</span>
      {children}
      {error && <span className="errtxt" role="alert">{error}</span>}
      {hint && !error && <span style={{ fontSize: 12, color: 'var(--mut)' }}>{hint}</span>}
    </label>
  );
}

export function Switch({ on, onChange, label, disabled }) {
  return <button type="button" role="switch" aria-checked={!!on} aria-label={label} disabled={disabled} className={`switch ${on ? 'on' : ''}`} onClick={() => onChange(!on)}><i /></button>;
}

export function Seg({ value, options, onChange, label }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => { const v = typeof o === 'object' ? o.value : o; const l = typeof o === 'object' ? o.label : o; return <button key={v} type="button" aria-pressed={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>; })}
    </div>
  );
}

export function Empty({ title, children, action }) {
  return <div className="empty"><b>{title}</b>{children && <span style={{ maxWidth: 440, lineHeight: 1.5 }}>{children}</span>}{action}</div>;
}

export function Stat({ k, v, n, dark }) {
  return <div className={`card stat ${dark ? 'dark' : ''}`}><span className="k">{k}</span><span className="v">{v}</span>{n && <span className="n">{n}</span>}</div>;
}

export function Avatar({ name, initials }) { return <span className="avatar" aria-hidden="true">{initials || String(name || '?').slice(0, 2).toUpperCase()}</span>; }

export function Loading() { return <div className="empty">Memuatkan…</div>; }
export function ErrorBox({ error, onRetry }) { return <div className="note warn" role="alert">{error.message}{onRetry && <> · <a href="#" onClick={(e) => { e.preventDefault(); onRetry(); }}>Cuba lagi</a></>}</div>; }

export function ClassPicker({ value, onChange, classes, allowAll }) {
  return (
    <select className="inp" style={{ width: 'auto', minWidth: 170 }} value={value || ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)} aria-label="Pilih kelas">
      {allowAll && <option value="">Semua kelas</option>}
      {!allowAll && !value && <option value="">Pilih kelas…</option>}
      {(classes || []).map((c) => <option key={c.id} value={c.id}>{c.name} ({c.n} murid)</option>)}
    </select>
  );
}

// ---------- Paparan berkunci (Advance) ----------
export function Locked({ feature, title, desc }) {
  const { openUpgrade } = useApp();
  return (
    <div className="content">
      <div className="card" style={{ maxWidth: 640, margin: '40px auto', overflow: 'hidden' }}>
        <div style={{ background: 'var(--side)', color: '#fff', padding: '22px 24px' }}>
          <span className="badge dark"><Icon name="lock" size={12} stroke={2.6} /> ADVANCE</span>
          <h2 style={{ margin: '10px 0 6px', fontSize: 22 }}>{title}</h2>
          <p style={{ margin: 0, color: '#D9D9D9', lineHeight: 1.6 }}>{desc}</p>
        </div>
        <div className="bd row between">
          <span style={{ color: 'var(--mut)', fontSize: 13 }}>Ciri ini tersedia dalam pakej Advance.</span>
          <Btn kind="gold" onClick={() => openUpgrade(feature)}>Naik taraf ke Advance</Btn>
        </div>
      </div>
    </div>
  );
}

// ---------- Utiliti ----------
export const pad2 = (n) => String(n).padStart(2, '0');
export const todayIso = (d = new Date()) => { d = new Date(d); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const MON = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
const MONL = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'];
const DAYS = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
/**
 * Muat semula paparan secara berkala dan bila komputer bangun daripada tidur / tetingkap dibuka semula,
 * supaya maklumat "hari ini" (waktu semasa, seterusnya, tarikh) tidak membeku pada waktu lama.
 */
/** Tarikh tempatan (YYYY-MM-DD) daripada cap masa SQLite ("YYYY-MM-DD HH:MM:SS", UTC), ISO atau Date. */
export const localDay = (v) => {
  if (!v) return '';
  const s = String(v);
  const d = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(s) ? new Date(s.replace(' ', 'T') + 'Z') : new Date(v);
  return isNaN(d) ? s.slice(0, 10) : todayIso(d);
};

export function useLiveRefresh(fn, ms = 30000) {
  const ref = useRef(fn); ref.current = fn;
  useEffect(() => {
    const run = () => ref.current();
    const id = setInterval(run, ms);
    const vis = () => { if (!document.hidden) run(); };
    window.addEventListener('focus', run);
    document.addEventListener('visibilitychange', vis);
    const off = onEvent((t) => { if (t === 'resume') run(); });
    return () => { clearInterval(id); window.removeEventListener('focus', run); document.removeEventListener('visibilitychange', vis); if (off) off(); };
  }, [ms]);
}

export function fmtDate(iso, { day = false, long = false } = {}) {
  if (!iso) return '';
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return `${day ? DAYS[dt.getDay()] + ', ' : ''}${d} ${(long ? MONL : MON)[m - 1]} ${y}`;
}
export const monShort = (iso) => MON[Number(String(iso).slice(5, 7)) - 1]?.toUpperCase();
export const dayName = (n) => DAYS[n];
export function fmtTime(t) { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${pad2(m)} ${h < 12 ? 'pg' : 'ptg'}`; }
/** 10 warna subjek (tanpa putih) — semua mudah dibezakan & teks kekal jelas. */
export const SUBJECT_COLORS = [
  ['#141414', 'Hitam'], ['#C9A227', 'Emas'], ['#2F6FB3', 'Biru'], ['#2E8B57', 'Hijau'], ['#B4432F', 'Merah bata'],
  ['#7A6118', 'Coklat'], ['#6B4FA0', 'Ungu'], ['#1F8A8A', 'Biru hijau'], ['#E07B24', 'Oren'], ['#C2477A', 'Merah jambu'],
];
/** Warna teks yang jelas di atas warna latar (hitam atau putih), ikut kecerahan. */
export function fgFor(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '')); if (!m) return '#fff';
  const n = parseInt(m[1], 16); const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return (1.05 / (L + 0.05)) >= ((L + 0.05) / 0.05) ? '#fff' : '#141414';
}
export const rm = (n) => `RM${Number(n || 0).toFixed(2)}`;
export function useDebounced(v, ms = 200) { const [d, setD] = useState(v); useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t); }, [v, ms]); return d; }
export { api, sys, useMemo };
export { fileToBase64 } from './bridge';

// ---------- Gambar (OPR / Minit) ----------
const b64ToBlob = (b64, mime) => { const s = atob(b64); const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type: mime }); };
const bufToB64 = (buf) => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };

/** Mampatkan satu gambar (hasil pickImages/decodeImage) kepada JPEG ≤1600 px — supaya PDF kekal kecil. */
export async function toJpeg(item, max = 1600, q = 0.82) {
  if (item.error) throw new Error(`${item.name}: ${item.error}`);
  let src, w, h;
  if (item.raw) {
    const c0 = document.createElement('canvas'); c0.width = item.raw.width; c0.height = item.raw.height;
    const bytes = b64ToBlob(item.raw.base64, 'application/octet-stream');
    c0.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(await bytes.arrayBuffer()), item.raw.width, item.raw.height), 0, 0);
    src = c0; w = c0.width; h = c0.height;
  } else {
    try { src = await createImageBitmap(b64ToBlob(item.base64, item.mime), { imageOrientation: 'from-image' }); }
    catch { throw new Error(`${item.name}: format gambar tidak disokong`); }
    w = src.width; h = src.height;
  }
  const s = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', q);
}

/** Proses senarai gambar → { photos: [dataURL JPEG], errors: [mesej] } */
export async function processImages(items) {
  const photos = [], errors = [];
  for (const it of items) { try { photos.push(await toJpeg(it)); } catch (e) { errors.push(e.message); } }
  return { photos, errors };
}

/** Fail yang diseret masuk (FileList) → gambar JPEG. HEIC dinyahkod oleh proses utama. */
export async function readDropped(files, max) {
  const items = [];
  for (const f of [...files].slice(0, max)) {
    if (f.size > 40 * 1024 * 1024) { items.push({ name: f.name, error: 'Fail terlalu besar (lebih 40 MB)' }); continue; }
    const b64 = bufToB64(await f.arrayBuffer());
    if (/\.(heic|heif)$/i.test(f.name) || /heic|heif/i.test(f.type)) items.push(await sys('decodeImage', { name: f.name, base64: b64 }));
    else items.push({ name: f.name, mime: f.type || 'image/jpeg', base64: b64 });
  }
  return processImages(items);
}

/**
 * Petak gambar ikut mockup OPR ("+ Gambar 1 … 4"): klik petak kosong untuk memilih (boleh pilih beberapa sekali gus),
 * atau seret gambar dari folder ke petak. Gambar dimampatkan secara automatik.
 */
export function PhotoSlots({ photos = [], max = 4, onChange, cols = 4, title = 'Pilih gambar' }) {
  const app = useApp();
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const room = max - photos.length;
  const add = async (getter) => {
    if (room <= 0) return app.fail(new Error(`Maksimum ${max} gambar`));
    setBusy(true);
    try {
      const { photos: got, errors } = await getter(room);
      if (got.length) onChange([...photos, ...got].slice(0, max));
      if (errors.length) app.fail(new Error(`${errors.length} gambar tidak dapat dimasukkan — ${errors[0]}`));
    } catch (e) { app.fail(e); }
    setBusy(false);
  };
  const pick = () => add(async (n) => processImages(await sys('pickImages', { title, max: n })));
  const drop = (e) => { e.preventDefault(); setOver(false); if (e.dataTransfer.files.length) add((n) => readDropped(e.dataTransfer.files, n)); };
  return (
    <div className="col" style={{ gap: 8 }} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: 8, outline: over ? '2px dashed var(--gold)' : 'none', outlineOffset: 4, borderRadius: 8 }}>
        {Array.from({ length: max }, (_, i) => photos[i] ? (
          <div key={i} style={{ position: 'relative', aspectRatio: '4 / 3', borderRadius: 8, overflow: 'hidden', background: 'var(--line-3)' }}>
            <img src={photos[i]} alt={`Gambar ${i + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            <button type="button" aria-label={`Buang gambar ${i + 1}`} onClick={() => onChange(photos.filter((_, j) => j !== i))}
              style={{ position: 'absolute', top: 4, right: 4, width: 28, height: 28, borderRadius: '50%', border: 0, background: 'rgba(20,20,20,0.75)', color: '#fff', fontSize: 16, lineHeight: '28px', cursor: 'pointer', padding: 0 }}>×</button>
          </div>
        ) : (
          <button key={i} type="button" disabled={busy} onClick={pick}
            style={{ aspectRatio: '4 / 3', borderRadius: 8, border: '1px dashed var(--line)', background: 'var(--bg)', font: 'inherit', fontSize: 12, color: 'var(--mut)', cursor: busy ? 'wait' : 'pointer' }}>
            {busy && i === photos.length ? 'Memproses…' : `+ Gambar ${i + 1}`}
          </button>
        ))}
      </div>
      <span style={{ fontSize: 12, color: 'var(--mut)' }}>Gambar dimampatkan secara automatik supaya PDF kekal kecil. Boleh pilih beberapa gambar sekali gus, atau seret gambar dari folder ke sini. JPG, PNG, WEBP, HEIC (iPhone).</span>
    </div>
  );
}
