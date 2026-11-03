import React from 'react';
import { api, Card, Page, useApp } from '../ui';

const THEMES = [
  ['hitam-emas', 'Hitam Emas', ['#141414', '#C9A227', '#FAF7F0'], false],
  ['cerah-lembut', 'Cerah Lembut', ['#FFFFFF', '#5B7FA6', '#F4F6F8'], true],
  ['malam-gelap', 'Malam Gelap', ['#0E0F12', '#D4AF37', '#1B1D22'], true],
  ['biru-tenang', 'Biru Tenang', ['#123A5E', '#7DB3E0', '#F1F6FB'], true],
  ['hijau-segar', 'Hijau Segar', ['#16432E', '#7CC49A', '#F2F8F4'], true],
];
const SCALES = [[0.9, 'Kecil'], [1, 'Biasa'], [1.12, 'Besar'], [1.25, 'Lebih besar']];

export default function Tema() {
  const app = useApp();
  const setTheme = async (k, adv) => {
    if (adv && !app.can.themes) return app.openUpgrade('themes');
    try { await api('settings.set', { key: 'theme', value: k }); await app.refresh(); } catch (e) { app.fail(e); }
  };
  const setScale = async (v) => { await api('settings.set', { key: 'textScale', value: v }); app.refresh(); };
  return (
    <Page title="Tema & Paparan" crumb="Hitam Emas adalah tema lalai · tema lain untuk pakej Advance">
      <Card title="Tema warna">
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(170px,1fr))' }}>
          {THEMES.map(([k, l, c, adv]) => (
            <button key={k} onClick={() => setTheme(k, adv)} aria-pressed={app.theme === k} style={{ border: `2px solid ${app.theme === k ? 'var(--gold)' : 'var(--line)'}`, borderRadius: 12, padding: 0, overflow: 'hidden', background: 'var(--card)', cursor: 'pointer', textAlign: 'left', color: 'var(--ink)' }}>
              <div style={{ height: 70, background: c[2], display: 'flex' }}><div style={{ width: '32%', background: c[0] }} /><div style={{ flex: 1, padding: 10 }}><div style={{ height: 8, width: '70%', background: c[0], borderRadius: 4, opacity: 0.8 }} /><div style={{ height: 14, width: 44, background: c[1], borderRadius: 4, marginTop: 10 }} /></div></div>
              <div className="row between" style={{ padding: '8px 12px' }}><b style={{ fontSize: 13.5 }}>{l}</b>{adv && !app.can.themes ? <span className="badge">🔒 Advance</span> : app.theme === k ? <span className="badge ok">Aktif</span> : null}</div>
            </button>
          ))}
        </div>
      </Card>
      <Card title="Saiz teks">
        <div className="seg">{SCALES.map(([v, l]) => <button key={v} className={Number(app.textScale) === v ? 'on' : ''} onClick={() => setScale(v)}>{l}</button>)}</div>
        <p style={{ fontSize: 13, color: 'var(--mut)', marginBottom: 0 }}>Membesarkan semua teks dan butang. Berguna pada skrin komputer riba kecil atau projektor kelas.</p>
      </Card>
    </Page>
  );
}
