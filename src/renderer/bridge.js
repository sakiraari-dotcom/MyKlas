// Jambatan ke proses utama (Electron) atau ke pelayan pembangunan (mod pelayar).
const E = typeof window !== 'undefined' ? window.myklas : null;
export const isElectron = !!E;

async function rpc(kind, name, args) {
  const r = await fetch(`/rpc/${kind}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, args }) });
  return r.json();
}

export class ApiError extends Error { constructor(m, code) { super(m); this.code = code; } }

export async function api(name, args) {
  const r = E ? await E.api(name, args) : await rpc('api', name, args);
  if (!r.ok) throw new ApiError(r.error, r.code);
  return r.data;
}

function fileToBase64(file) {
  return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.onerror = rej; fr.readAsDataURL(file); });
}
function download(name, base64OrText, mime, isText) {
  const blob = isText ? new Blob([base64OrText], { type: mime }) : new Blob([Uint8Array.from(atob(base64OrText), (c) => c.charCodeAt(0))], { type: mime });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return name;
}

// Pelaksanaan pelayar untuk fungsi sistem yang tidak perlukan Node
const WEB = {
  openExternal: ({ url }) => { window.open(url, '_blank', 'noopener'); return true; },
  openFile: ({ filters }) => new Promise((resolve) => {
    const i = document.createElement('input'); i.type = 'file';
    if (filters) i.accept = filters.flatMap((f) => f.extensions.map((e) => '.' + e)).join(',');
    i.onchange = async () => { const f = i.files[0]; if (!f) return resolve(null); resolve({ name: f.name, base64: await fileToBase64(f) }); };
    i.click();
  }),
  saveFile: ({ defaultPath, base64, text }) => download(defaultPath, base64 ?? text, 'application/octet-stream', base64 == null),
  print: () => { window.print(); return { ok: true }; },
  pdf: () => { window.print(); return null; },
  exportXlsx: async ({ sheets, defaultPath }) => { const b64 = (await rpc('sys', 'exportXlsxData', { sheets })).data; return download(defaultPath, b64, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); },
  backupToFolder: () => api('backup.create', { label: 'manual' }),
  revealFile: () => true,
};

export async function sys(name, args) {
  // Semua butang Cetak membuka Pratonton Cetak MyKlas (dialog Windows tidak memaparkan pratonton)
  if (name === 'print' && typeof window !== 'undefined' && window.__mkPrintPreview) return window.__mkPrintPreview(args || {});
  if (E) { const r = await E.sys(name, args); if (!r.ok) throw new ApiError(r.error); return r.data; }
  if (WEB[name]) return WEB[name](args || {});
  const r = await rpc('sys', name, args);
  if (!r.ok) throw new ApiError(r.error);
  return r.data;
}

export function onEvent(cb) {
  if (E) return E.on(cb);
  const es = new EventSource('/rpc/events');
  es.onmessage = (m) => { const { type, payload } = JSON.parse(m.data); cb(type, payload); };
  return () => es.close();
}

export { fileToBase64 };
