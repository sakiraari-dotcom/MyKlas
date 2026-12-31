// Pratonton Cetak MyKlas (mockup 24) — menggantikan dialog cetak Windows 11 yang tidak memaparkan pratonton.
// PDF halaman sebenar dijana oleh proses utama (printToPDF) untuk pratonton; butang Cetak menghantar terus
// ke pencetak dipilih (webContents.print senyap) dengan salinan, orientasi, julat halaman & hitam-putih.
import React, { useEffect, useRef, useState } from 'react';
import { sys } from './bridge';

const PREF = 'mk.print.';
const readPref = (k) => { try { return JSON.parse(localStorage.getItem(PREF + k) || '{}'); } catch { return {}; } };
const writePref = (k, v) => { try { localStorage.setItem(PREF + k, JSON.stringify(v)); } catch { /* abaikan */ } };
const b64Blob = (b64) => { const s = atob(b64); const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type: 'application/pdf' }); };

/** Maklumat PDF: bilangan halaman & orientasi halaman pertama. */
function pdfInfo(b64) {
  const s = atob(b64);
  const pages = Math.max(1, (s.match(/\/Type\s*\/Page(?![a-zA-Z])/g) || []).length);
  const m = s.match(/\/MediaBox\s*\[\s*[\d.]+\s+[\d.]+\s+([\d.]+)\s+([\d.]+)\s*\]/);
  return { pages, landscape: m ? Number(m[1]) > Number(m[2]) : false };
}

/** "1-2, 4" → [{from:0,to:1},{from:3,to:3}] (berasaskan sifar). null jika tidak sah. */
export function parseRange(txt, max) {
  const out = [];
  for (const part of String(txt).split(',').map((x) => x.trim()).filter(Boolean)) {
    const m = part.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!m) return null;
    const a = Number(m[1]), b = m[2] ? Number(m[2]) : a;
    if (a < 1 || b < a || b > max) return null;
    out.push({ from: a - 1, to: b - 1 });
  }
  return out.length ? out : null;
}
const countRange = (r) => r.reduce((n, x) => n + x.to - x.from + 1, 0);
const inRange = (r, i) => !r || r.some((x) => i >= x.from && i <= x.to);

// pdf.js dijalankan dalam benang utama (tiada Worker) — selamat untuk aplikasi yang dimuat dari file://
let pdfjsP = null;
const loadPdfjs = () => (pdfjsP ||= (async () => {
  const [lib, worker] = await Promise.all([import('pdfjs-dist/build/pdf.min.mjs'), import('pdfjs-dist/build/pdf.worker.min.mjs')]);
  globalThis.pdfjsWorker = worker;
  return lib;
})());

/** Lukis setiap halaman PDF ke kanvas (pratonton sebenar halaman demi halaman). */
function Pages({ base64, ranges, zoom, bw, dim }) {
  const [pdf, setPdf] = useState(null);
  const [fail, setFail] = useState(null);
  useEffect(() => {
    let alive = true, doc = null;
    (async () => {
      try {
        const lib = await loadPdfjs();
        const s = atob(base64); const data = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) data[i] = s.charCodeAt(i);
        doc = await lib.getDocument({ data, isEvalSupported: false, disableFontFace: false }).promise;
        if (alive) setPdf(doc);
      } catch (e) { if (alive) setFail(e.message || String(e)); }
    })();
    return () => { alive = false; if (doc) doc.destroy(); };
  }, [base64]);
  if (fail) return <div style={{ margin: 'auto', color: '#fff', textAlign: 'center' }}>Pratonton halaman tidak dapat dilukis ({fail}).<br />Anda masih boleh mencetak atau Simpan PDF.</div>;
  if (!pdf) return <div style={{ margin: 'auto', color: '#fff' }}>Menyediakan pratonton…</div>;
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 22, justifyContent: 'center', alignItems: 'flex-start', opacity: dim ? 0.5 : 1 }}>
      {Array.from({ length: pdf.numPages }, (_, i) => <PageCanvas key={`${i}-${zoom}`} pdf={pdf} n={i + 1} zoom={zoom} bw={bw} on={inRange(ranges, i)} />)}
    </div>
  );
}

function PageCanvas({ pdf, n, zoom, bw, on }) {
  const ref = useRef(null);
  const [size, setSize] = useState(null);
  useEffect(() => {
    let task = null, alive = true;
    (async () => {
      const page = await pdf.getPage(n);
      const v1 = page.getViewport({ scale: 1 });
      const cssW = (v1.width > v1.height ? 420 : 300) * zoom;
      const scale = cssW / v1.width, dpr = Math.min(2, window.devicePixelRatio || 1);
      const vp = page.getViewport({ scale: scale * dpr });
      const c = ref.current; if (!c || !alive) return;
      c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
      setSize([Math.round(vp.width / dpr), Math.round(vp.height / dpr)]);
      task = page.render({ canvasContext: c.getContext('2d'), viewport: vp });
      try { await task.promise; } catch { /* dibatalkan */ }
    })();
    return () => { alive = false; if (task) task.cancel(); };
  }, [pdf, n, zoom]);
  return (
    <figure style={{ margin: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, opacity: on ? 1 : 0.35 }}>
      <canvas ref={ref} aria-label={`Halaman ${n}`} style={{ width: size ? size[0] : 300 * zoom, height: size ? size[1] : 424 * zoom, background: '#fff', boxShadow: '0 4px 18px rgba(0,0,0,.35)', outline: on ? 'none' : '2px dashed #A8A39A', filter: bw ? 'grayscale(1)' : 'none' }} />
      <figcaption style={{ fontSize: 12, color: on ? '#fff' : '#A8A39A' }}>Halaman {n}{on ? '' : ' · tidak dicetak'}</figcaption>
    </figure>
  );
}

/** Kunci pilihan ikut skrin (cth. resit, OPR) supaya pencetak & tetapan diingat bagi setiap jenis dokumen. */
const docKey = () => { const h = window.location.hash.slice(1) || '/'; const [p, q] = h.split('?'); const tab = new URLSearchParams(q || '').get('tab'); return p.replace(/\/\d+/g, '/:id') + (tab ? `?tab=${tab}` : ''); };
const docTitle = () => (document.querySelector('.main h1')?.textContent || 'Dokumen MyKlas').trim();

export default function PrintPreviewHost({ onToast }) {
  const [job, setJob] = useState(null); // { resolve, key, title }
  useEffect(() => {
    window.__mkPrintPreview = () => new Promise((resolve) => setJob({ resolve, key: docKey(), title: docTitle() }));
    return () => { delete window.__mkPrintPreview; };
  }, []);
  if (!job) return null;
  const done = (r) => { job.resolve(r); setJob(null); if (r && r.ok && r.printer && onToast) onToast(`Dihantar ke ${r.printer} — ${r.pages * (r.copies || 1)} helai`); };
  return <PrintPreview job={job} onDone={done} />;
}

function PrintPreview({ job, onDone }) {
  const pref = useRef(readPref(job.key)).current;
  const [doc, setDoc] = useState(null);          // { url, pages, landscape, base64 }
  const [natural, setNatural] = useState(null);  // orientasi asal dokumen
  const [orient, setOrient] = useState(null);    // 'p' | 'l'
  const [printers, setPrinters] = useState(null);
  const [printer, setPrinter] = useState('');
  const [copies, setCopies] = useState(1);
  const [range, setRange] = useState('all');
  const [rangeTxt, setRangeTxt] = useState('');
  const [bw, setBw] = useState(!!pref.bw);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState(null);
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState(null);
  const [zoom, setZoom] = useState(1);
  const first = useRef(true);

  const cssMode = natural == null || orient == null || orient === natural;
  const load = async (useCss, land) => {
    setBusy(true); setErr(null);
    try {
      const r = await sys('print.prepare', { css: useCss, landscape: land });
      const info = pdfInfo(r.base64);
      setDoc((old) => { if (old) URL.revokeObjectURL(old.url); return { url: URL.createObjectURL(b64Blob(r.base64)), base64: r.base64, ...info }; });
      if (first.current) {
        first.current = false;
        const nat = info.landscape ? 'l' : 'p';
        setNatural(nat);
        const list = [...(r.printers || [])].sort((a, b) => (b.isDefault - a.isDefault) || (a.virtual - b.virtual) || a.label.localeCompare(b.label));
        setPrinters(list);
        const keep = pref.printer && list.find((p) => p.name === pref.printer);
        const real = list.find((p) => p.isDefault && !p.virtual) || list.find((p) => !p.virtual) || list[0];
        setPrinter(keep ? keep.name : real ? real.name : '');
        if (pref.orient && pref.orient !== nat) { setOrient(pref.orient); return load(false, pref.orient === 'l'); }
        setOrient(nat);
      }
    } catch (e) { setErr(e.message || String(e)); }
    setBusy(false);
  };
  useEffect(() => { load(true, false); return () => { setDoc((d) => { if (d) URL.revokeObjectURL(d.url); return null; }); }; }, []); // eslint-disable-line
  useEffect(() => { const h = (e) => { if (e.key === 'Escape' && !sending) onDone({ ok: false, reason: 'cancelled' }); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [sending]); // eslint-disable-line

  const pickOrient = (o) => { if (o === orient || busy) return; setOrient(o); load(o === natural, o === 'l'); };
  const pages = doc ? doc.pages : 0;
  const ranges = range === 'all' ? null : parseRange(rangeTxt, pages);
  const nPages = range === 'all' ? pages : ranges ? countRange(ranges) : 0;
  const pr = (printers || []).find((p) => p.name === printer);
  const canPrint = !!doc && !busy && !sending && nPages > 0 && !!pr;

  const doPrint = async () => {
    if (!canPrint) return;
    setSending(true); setMsg(null);
    try {
      const r = await sys('print.send', { deviceName: printer, copies, css: cssMode, landscape: orient === 'l', pageRanges: ranges || undefined, color: !bw });
      if (r && r.ok === false) { setMsg({ err: true, text: r.reason === 'cancelled' ? 'Cetakan dibatalkan.' : `Pencetak tidak menerima dokumen (${r.reason || 'ralat'}). Semak pencetak dihidupkan & bersambung.` }); setSending(false); return; }
      writePref(job.key, { printer, bw, orient: orient !== natural ? orient : undefined });
      onDone({ ok: true, printer, copies, pages: nPages });
    } catch (e) { setMsg({ err: true, text: e.message || String(e) }); setSending(false); }
  };
  const savePdf = async () => {
    if (!doc) return;
    try { const f = await sys('saveFile', { defaultPath: `${job.title.replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 80) || 'MyKlas'}.pdf`, filters: [{ name: 'PDF', extensions: ['pdf'] }], base64: doc.base64 }); if (f) setMsg({ text: 'PDF disimpan.' }); }
    catch (e) { setMsg({ err: true, text: e.message || String(e) }); }
  };
  const windowsDialog = async () => { const r = await sys('printDialog'); onDone(r || { ok: true }); };

  const lbl = { fontSize: 12, fontWeight: 700, letterSpacing: 0.6, color: 'var(--mut)', textTransform: 'uppercase' };
  const seg = (on) => ({ flex: 1, minHeight: 40, borderRadius: 8, border: `1px solid ${on ? 'var(--ink)' : 'var(--line)'}`, background: on ? 'var(--ink)' : 'var(--surface)', color: on ? '#fff' : 'var(--ink)', font: 'inherit', fontSize: 13.5, fontWeight: 700, cursor: 'pointer' });
  const real = (printers || []).filter((p) => !p.virtual), virt = (printers || []).filter((p) => p.virtual);

  return (
    <div className="no-print" role="dialog" aria-modal="true" aria-label="Pratonton cetak" style={{ position: 'fixed', inset: 0, zIndex: 200, display: 'flex', flexDirection: 'column', background: '#3A3833' }}>
      <div style={{ background: '#141414', color: '#fff', minHeight: 52, padding: '0 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, minWidth: 0 }}><b style={{ fontSize: 16 }}>Pratonton Cetak</b><span style={{ fontSize: 13, color: '#CFCFCF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{job.title}</span></div>
        <span style={{ fontSize: 13, color: '#A8A39A' }}>{doc ? `${pages} halaman · A4 ${orient === 'l' ? 'landskap' : 'potret'}` : ''}</span>
      </div>
      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        <section aria-label="Halaman" style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', padding: 16, gap: 10 }}>
          {err ? <div style={{ margin: 'auto', background: '#fff', borderRadius: 12, padding: 24, maxWidth: 460, textAlign: 'center' }}><b>Pratonton tidak dapat dijana</b><p style={{ color: 'var(--mut)', fontSize: 14 }}>{err}</p><button className="btn" onClick={windowsDialog}>Guna dialog cetak Windows</button></div>
            : !doc ? <div style={{ margin: 'auto', color: '#fff' }}>Menyediakan pratonton…</div>
              : <>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, color: '#fff', fontSize: 13 }}>
                  <button type="button" aria-label="Kecilkan" onClick={() => setZoom((z) => Math.max(0.6, Math.round((z - 0.2) * 10) / 10))} style={{ width: 34, height: 34, borderRadius: 8, border: '1px solid #5E5A52', background: 'transparent', color: '#fff', fontSize: 18, cursor: 'pointer' }}>−</button>
                  <span className="mono" style={{ minWidth: 52, textAlign: 'center' }}>{Math.round(zoom * 100)}%</span>
                  <button type="button" aria-label="Besarkan" onClick={() => setZoom((z) => Math.min(2, Math.round((z + 0.2) * 10) / 10))} style={{ width: 34, height: 34, borderRadius: 8, border: '1px solid #5E5A52', background: 'transparent', color: '#fff', fontSize: 18, cursor: 'pointer' }}>+</button>
                </div>
                <div style={{ flex: 1, overflow: 'auto', padding: '6px 0 20px' }}><Pages base64={doc.base64} ranges={range === 'all' ? null : ranges} zoom={zoom} bw={bw} dim={busy} /></div>
              </>}
        </section>
        <aside aria-label="Tetapan cetak" style={{ flex: '0 0 360px', background: 'var(--surface)', display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
          <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 16, flex: 1 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={lbl}>Pencetak</span>
              {printers && !printers.length ? <span className="note warn" style={{ margin: 0 }}>Tiada pencetak dijumpai dalam komputer ini. Pasang pencetak di Tetapan Windows, atau guna <b>Simpan PDF</b>.</span> : (
                <select className="inp" value={printer} onChange={(e) => setPrinter(e.target.value)} disabled={!printers} style={{ fontWeight: 600 }}>
                  {real.map((p) => <option key={p.name} value={p.name}>{p.label}{p.isDefault ? ' · lalai' : ''}</option>)}
                  {virt.length > 0 && <optgroup label="Bukan pencetak">{virt.map((p) => <option key={p.name} value={p.name}>{p.label} — bukan pencetak</option>)}</optgroup>}
                </select>)}
              {pr && <span style={{ fontSize: 12.5, display: 'flex', gap: 6, alignItems: 'center', color: pr.virtual ? '#8A4A0C' : 'var(--ok)' }}><span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: pr.virtual ? '#E0A030' : '#1FA855' }} />{pr.virtual ? `Ini bukan pencetak — dokumen dihantar ke ${pr.label.split(' (')[0]}. Untuk fail PDF, guna "Simpan PDF".` : 'Pencetak sedia'}</span>}
            </label>
            <div style={{ display: 'flex', gap: 12 }}>
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}><span style={lbl}>Salinan</span>
                <div style={{ display: 'flex', alignItems: 'center', border: '1px solid var(--line)', borderRadius: 8, overflow: 'hidden', minHeight: 40 }}>
                  <button type="button" aria-label="Kurang salinan" onClick={() => setCopies((c) => Math.max(1, c - 1))} style={{ width: 40, alignSelf: 'stretch', border: 0, background: 'var(--line-3)', fontSize: 18, cursor: 'pointer' }}>−</button>
                  <input aria-label="Bilangan salinan" className="mono" value={copies} onChange={(e) => setCopies(Math.max(1, Math.min(99, Number(e.target.value.replace(/\D/g, '')) || 1)))} style={{ flex: 1, minWidth: 0, border: 0, textAlign: 'center', fontSize: 16, fontWeight: 700, background: 'transparent' }} />
                  <button type="button" aria-label="Tambah salinan" onClick={() => setCopies((c) => Math.min(99, c + 1))} style={{ width: 40, alignSelf: 'stretch', border: 0, background: 'var(--line-3)', fontSize: 18, cursor: 'pointer' }}>+</button>
                </div></div>
              <div style={{ flex: '0 0 110px', display: 'flex', flexDirection: 'column', gap: 6 }}><span style={lbl}>Kertas</span><div style={{ display: 'flex', alignItems: 'center', minHeight: 40, padding: '0 12px', border: '1px solid var(--line)', borderRadius: 8, boxSizing: 'border-box', fontWeight: 600 }}>A4</div></div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={lbl}>Orientasi</span>
              <div style={{ display: 'flex', gap: 6 }}>{[['p', 'Potret'], ['l', 'Landskap']].map(([v, n]) => <button key={v} type="button" aria-pressed={orient === v} disabled={busy} onClick={() => pickOrient(v)} style={seg(orient === v)}>{n}</button>)}</div>
              {natural && <span style={{ fontSize: 12, color: 'var(--mut)' }}>{orient === natural ? 'Disyorkan untuk dokumen ini' : `Dokumen ini direka untuk ${natural === 'p' ? 'potret' : 'landskap'}`}</span>}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={lbl}>Halaman</span>
              <div style={{ display: 'flex', gap: 6 }}><button type="button" aria-pressed={range === 'all'} onClick={() => setRange('all')} style={seg(range === 'all')}>Semua{pages ? ` (${pages})` : ''}</button><button type="button" aria-pressed={range === 'custom'} onClick={() => { setRange('custom'); if (!rangeTxt) setRangeTxt(pages > 1 ? `1-${pages}` : '1'); }} style={seg(range === 'custom')}>Pilih halaman</button></div>
              {range === 'custom' && <><input className="inp mono" aria-label="Julat halaman" value={rangeTxt} onChange={(e) => setRangeTxt(e.target.value)} placeholder="cth. 1-2, 4" />
                <span style={{ fontSize: 12, color: ranges ? 'var(--mut)' : '#A3261B' }}>{ranges ? `${nPages} daripada ${pages} halaman akan dicetak` : `Julat tidak sah — guna nombor 1 hingga ${pages}, cth. 1-2, 4`}</span></>}</div>
            <label className="check" style={{ fontSize: 14 }}><input type="checkbox" checked={bw} onChange={(e) => setBw(e.target.checked)} />Hitam-putih (jimat dakwat berwarna)</label>
            <div style={{ marginTop: 'auto', background: '#FBF6E9', border: '1px solid #EADFBF', borderRadius: 10, padding: '10px 12px', fontSize: 12.5, lineHeight: 1.5 }}>Pratonton menunjukkan betul-betul apa yang keluar dari pencetak. Pencetak &amp; tetapan diingat bagi setiap jenis dokumen.</div>
          </div>
          <div style={{ padding: '14px 20px', borderTop: '1px solid var(--line)', background: 'var(--bg)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {msg && <span role="status" style={{ fontSize: 13, fontWeight: 600, padding: '8px 10px', borderRadius: 8, background: msg.err ? '#FFF1EB' : 'var(--ok-bg)', color: msg.err ? '#9A3412' : 'var(--ok)' }}>{msg.text}</span>}
            <button type="button" className="btn primary" disabled={!canPrint} onClick={doPrint} style={{ minHeight: 48, fontSize: 16 }}>{sending ? 'Menghantar ke pencetak…' : pr && pr.virtual ? `Hantar ke ${pr.label.split(' (')[0]}` : `Cetak ${nPages} halaman${copies > 1 ? ` × ${copies}` : ''}`}</button>
            <div style={{ display: 'flex', gap: 8 }}><button type="button" className="btn" style={{ flex: 1 }} disabled={!doc} onClick={savePdf}>Simpan PDF</button><button type="button" className="btn" style={{ flex: 1 }} disabled={sending} onClick={() => onDone({ ok: false, reason: 'cancelled' })}>Batal</button></div>
            <button type="button" onClick={windowsDialog} style={{ border: 0, background: 'none', color: 'var(--mut)', textDecoration: 'underline', cursor: 'pointer', font: 'inherit', fontSize: 12.5 }}>Guna dialog cetak Windows</button>
          </div>
        </aside>
      </div>
    </div>
  );
}
