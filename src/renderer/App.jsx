import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import PrintPreviewHost from './PrintPreview';
import { api, sys, onEvent } from './bridge';
import { AppCtx, Icon, Btn, Modal, Loading } from './ui';
import { t, setLang } from './i18n';
import logoDark from './assets/logo-dark.svg';
import { Welcome, LockScreen, UpgradeModal, AmaranLesen } from './screens/Lesen';
import Setup from './screens/Setup';
import SearchModal from './screens/Carian';
import { RemindersPopup } from './screens/Peringatan';
import { MessagePopup } from './screens/MesejPaparan';
import { ROUTES } from './routes';

function useHash() {
  const [h, setH] = useState(() => window.location.hash.slice(1) || '/');
  useEffect(() => { const f = () => setH(window.location.hash.slice(1) || '/'); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  return h;
}
export const go = (p) => { window.location.hash = p; };

function match(path) {
  const [p, qs] = path.split('?');
  const query = Object.fromEntries(new URLSearchParams(qs || ''));
  for (const r of ROUTES) {
    const keys = [];
    const re = new RegExp('^' + r.path.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
    const m = re.exec(p);
    if (m) return { route: r, params: Object.fromEntries(keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])), query };
  }
  return { route: ROUTES[0], params: {}, query };
}

export default function App() {
  const [boot, setBoot] = useState(null);
  const [toast, setToast] = useState(null);
  const [upgrade, setUpgrade] = useState(null);
  const [search, setSearch] = useState(false);
  const [cfg, setCfg] = useState({});
  const [showRem, setShowRem] = useState(false);
  const [amaran, setAmaran] = useState(null); // null = belum ditunjuk sesi ini
  const path = useHash();

  const refresh = useCallback(async () => {
    const b = await api('app.bootstrap');
    setLang(b.lang);
    document.documentElement.dataset.theme = b.license.can.themes || b.theme === 'hitam-emas' ? b.theme : 'hitam-emas';
    document.documentElement.style.setProperty('--scale', b.license.can.themes ? b.textScale : 1);
    setBoot(b);
    return b;
  }, []);

  useEffect(() => { refresh().then((b) => { if (b.license.can.peringatan && b.onboarded) api('reminders.pending').then((r) => { if (r.some((x) => !x.shown)) setShowRem(true); }); }); sys('config').then(setCfg).catch(() => {}); }, [refresh]);
  useEffect(() => onEvent((type, payload) => {
    if (type === 'navigate') go(payload);
    if (type === 'reminders' && payload.length) setToast({ msg: `🔔 ${payload[0].title}` });
    if (type === 'messages') refresh();
  }), []);
  useEffect(() => {
    const h = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch(true); } };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, []);
  useEffect(() => { if (toast) { const id = setTimeout(() => setToast(null), toast.ms || 3500); return () => clearTimeout(id); } }, [toast]);

  const ctx = useMemo(() => boot && ({
    ...boot, can: boot.license.can, refresh, cfg,
    toast: (msg, kind, action) => setToast({ msg, kind, action, ms: action ? 6000 : undefined }),
    fail: (e) => setToast({ msg: e && e.message ? e.message : String(e), kind: 'err', ms: 5000 }),
    openUpgrade: (f) => setUpgrade(f || true), openSearch: () => setSearch(true), go,
    buy: () => sys('openExternal', { url: cfg.landingUrl || 'https://myklass.bijakbizzi.com' }),
  }), [boot, refresh, cfg]);

  if (!boot) return <Loading />;
  const L = boot.license;
  let body;
  if (L.mode === 'none') body = <Welcome />;
  else if (L.mode === 'expired' || L.mode === 'invalid') body = <LockScreen />;
  else if (!boot.onboarded) body = <Setup />;
  else {
    const { route, params, query } = match(path);
    const Screen = route.component;
    const locked = route.feature && !ctx.can[route.feature];
    body = (
      <div className="app">
        <Sidebar path={path} />
        <main className="main" id="main">
          {L.mode === 'trial' && L.daysLeft <= 14 && <TrialBanner days={L.daysLeft} />}
          {L.mode === 'active' && L.invalidSince && <div className="banner no-print" role="alert" style={{ background: '#9A3412', color: '#fff', fontWeight: 600 }}><span>Lesen tidak sah — MyKlas akan dikunci dalam {L.graceDaysLeft} hari.</span><button onClick={() => setAmaran(true)} style={{ background: 'none', border: 0, color: '#fff', textDecoration: 'underline', font: 'inherit', cursor: 'pointer' }}>Selesaikan sekarang</button></div>}
          {!boot.profile?.nick && route.path !== '/profil' && <div className="banner gold no-print"><span><b>Lengkapkan profil anda.</b> Menu MyKlas disusun mengikut tugasan anda.</span><a className="btn sm" href="#/profil">Buka Profil &amp; Tugasan</a></div>}
          <Suspense fallback={<Loading />}>
            {locked ? <route.lockedView /> : <Screen params={params} query={query} key={path.split('?')[0]} />}
          </Suspense>
        </main>
      </div>
    );
  }
  return (
    <AppCtx.Provider value={ctx}>
      {body}
      {upgrade && <UpgradeModal feature={upgrade} onClose={() => setUpgrade(null)} />}
      {search && <SearchModal onClose={() => setSearch(false)} />}
      {showRem && <RemindersPopup onClose={() => setShowRem(false)} />}
      {boot.license.mode === 'active' && boot.license.invalidSince && amaran !== false && (amaran === true || amaran === null) && <AmaranLesen onClose={() => setAmaran(false)} />}
      {!showRem && boot.onboarded && (L.mode === 'trial' || L.mode === 'active') && <MessagePopup />}
      <PrintPreviewHost onToast={(msg) => setToast({ msg })} />
      {toast && <div className={`toast ${toast.kind === 'err' ? 'err' : ''}`} role="status">{toast.msg}{toast.action && <button type="button" onClick={() => { const a = toast.action; setToast(null); a.onClick(); }} style={{ background: 'none', border: 0, color: 'var(--gold)', fontWeight: 700, fontSize: 13.5, cursor: 'pointer', padding: '0 0 0 6px', fontFamily: 'inherit' }}>{toast.action.label}</button>}</div>}
    </AppCtx.Provider>
  );
}

function TrialBanner({ days }) {
  const { buy } = React.useContext(AppCtx);
  return (
    <div className={`banner no-print ${days <= 3 ? 'red' : 'gold'}`} role="status">
      <span><b>{days === 1 ? 'Percubaan tamat esok.' : `Percubaan tamat dalam ${days} hari.`}</b> Beli lesen untuk terus menggunakan MyKlas tanpa gangguan. Data anda kekal.</span>
      <span className="row"><a className="btn sm" href="#/lesen">Masukkan key</a><Btn size="sm" kind="primary" onClick={buy}>Beli lesen</Btn></span>
    </div>
  );
}

function NavItem({ to, icon, label, path, feature, badge, sub }) {
  const { can } = React.useContext(AppCtx);
  const base = to.split('?')[0];
  const on = to === '/' ? path === '/' : path === to || path.startsWith(base + '/') || (path.split('?')[0] === base && (!to.includes('?') || path === to));
  const locked = feature && !can[feature];
  return (
    <a className={`navi ${on ? 'on' : ''}`} href={`#${to}`} aria-current={on ? 'page' : undefined} aria-label={locked ? `${label} — ciri Advance, berkunci` : undefined}>
      <Icon name={icon} />
      <span style={{ flex: 1, minWidth: 0 }}>{label}{sub && <span className="sub">{sub}</span>}</span>
      {locked ? <span className="lock"><Icon name="lock" size={14} stroke={2.4} /></span> : badge != null ? <span className="cnt">{badge}</span> : null}
    </a>
  );
}

function Sidebar({ path }) {
  const app = React.useContext(AppCtx);
  const { roles, myClass, license: L, can, lang, refresh } = app;
  const duties = roles.filter((r) => r.name !== 'Guru Kelas' && r.name !== 'Guru Pemulihan');
  const pemulihan = roles.find((r) => r.name === 'Guru Pemulihan');
  const setLangTo = async (l) => { await api('settings.set', { key: 'lang', value: l }); refresh(); };
  return (
    <nav className="side no-print" aria-label="Menu utama">
      <div className="brand"><img src={logoDark} alt="Logo MyKlas" /><div><b>My<span>Klas</span></b><small>Sistem Pengurusan Guru</small></div></div>
      <button className="searchbtn" onClick={app.openSearch}><Icon name="search" size={16} />{t('Cari murid…')}<kbd>Ctrl K</kbd></button>
      <span className="navsec">{t('PENGAJARAN')}</span>
      <NavItem to="/" icon="home" label={t('Papan Pemuka')} path={path} />
      <NavItem to="/murid" icon="users" label={t('Murid & Kelas')} path={path} />
      <NavItem to="/jadual" icon="cal" label={t('Jadual & Subjek')} path={path} />
      <NavItem to="/bintang" icon="star" label={t('Anugerah Bintang')} path={path} />
      <NavItem to="/pbd" icon="clip" label={t('PBD')} path={path} />
      <NavItem to="/peperiksaan" icon="scan" label={t('Peperiksaan & OMR')} path={path} />
      <NavItem to="/sasaran" icon="target" label={t('Analisis Sasaran')} path={path} feature="sasaran" />
      <NavItem to="/kad" icon="card" label={t('Kad Matrik & Cetakan')} path={path} />
      <NavItem to="/ibu-bapa" icon="send" label={t('Laporan Ibu Bapa')} path={path} />
      <NavItem to="/opr" icon="doc" label={t('Jana OPR')} path={path} feature="opr" />
      <NavItem to="/naik-kelas" icon="box" label={t('Naik Kelas & Arkib')} path={path} />
      {myClass && <>
        <span className="navsec gold">{t('Kelas Saya')} · {myClass.name}</span>
        <NavItem to="/kelas-saya?tab=murid" icon="users" label={t('Murid & Pemulihan')} path={path} feature="kelasSaya" />
        <NavItem to="/kelas-saya?tab=yuran" icon="coin" label={t('Kutipan Yuran')} path={path} feature="kelasSaya" />
        <NavItem to="/kelas-saya?tab=resit" icon="doc" label={t('Resit Yuran')} path={path} feature="kelasSaya" />
        <NavItem to="/kelas-saya?tab=bantuan" icon="star" label={t('Penerima Bantuan')} path={path} feature="kelasSaya" />
        <NavItem to="/kelas-saya?tab=pajsk" icon="medal" label={t('PAJSK')} path={path} feature="kelasSaya" />
      </>}
      {pemulihan && <>
        <span className="navsec gold">{t('Pemulihan')} · {pemulihan.post || 'Kedua-dua'}</span>
        <NavItem to="/pemulihan" icon="users" label={t('Murid Pemulihan')} path={path} />
      </>}
      {(duties.length > 0 || !can.tugasSaya) && <span className="navsec gold">{t('Tugas Saya')} · {duties.length}</span>}
      {duties.map((r) => <NavItem key={r.id} to={`/tugas/${r.id}`} icon={r.cat === 'tugas' ? 'clip' : 'group'} label={r.name} sub={r.post || ''} path={path} feature="tugasSaya" />)}
      {duties.length > 0 && <NavItem to="/minit" icon="minutes" label={t('Jana Minit Mesyuarat')} path={path} feature="minit" />}
      <span className="navsec">{t('TETAPAN')}</span>
      <NavItem to="/peringatan" icon="bell" label={t('Peringatan')} path={path} feature="peringatan" />
      <NavItem to="/drive" icon="cloud" label={t('Drive & Sandaran')} path={path} />
      <NavItem to="/tema" icon="palette" label={t('Tetapan Tema')} path={path} />
      <NavItem to="/lesen" icon="key" label={t('Lesen')} path={path} />
      <NavItem to="/mesej" icon="mail" label={t('Mesej Pembangun')} path={path} badge={app.unreadMessages || null} />

      {L.mode === 'trial' && (
        <div className="trialcard" style={{ '--tc': L.daysLeft <= 3 ? '#E0623A' : L.daysLeft <= 14 ? 'var(--gold)' : '#3A3A3A' }}>
          <span className="t">{t('PERCUBAAN PERCUMA')} · SEMUA CIRI ADVANCE</span>
          <span className="d">{L.daysLeft} <small>{t('hari lagi')}</small></span>
          <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={L.trialDays} aria-valuenow={L.trialDays - L.daysLeft} aria-label="Hari percubaan digunakan"><i style={{ width: `${Math.round(((L.trialDays - L.daysLeft) / L.trialDays) * 100)}%`, background: L.daysLeft <= 3 ? '#E0623A' : undefined }} /></div>
          <Btn kind="gold" size="sm" onClick={app.buy}>{t('Beli lesen')} — dari RM29.90</Btn>
          <a href="#/lesen" style={{ fontSize: 12, color: 'var(--gold)', textAlign: 'center' }}>{t('Sudah ada key?')}</a>
        </div>
      )}
      {L.mode === 'active' && L.pkg === 'basic' && (
        <div className="trialcard" style={{ '--tc': 'var(--gold)' }}>
          <span className="t">PAKEJ BASIC</span>
          <span style={{ fontSize: 12.5, lineHeight: 1.45 }}>Buka analisis, Kelas Saya, Tugas Saya, OPR & imbas OMR tanpa had.</span>
          <Btn kind="gold" size="sm" onClick={() => app.openUpgrade(true)}>Naik taraf ke Advance</Btn>
        </div>
      )}
      <div className="sidefoot">
        <NavItem to="/profil" icon="user" label={t('Profil & Tugasan')} path={path} />
        <div className="seg" role="group" aria-label="Bahasa / Language" style={{ alignSelf: 'flex-start', background: 'transparent', borderColor: '#3A3A3A' }}>
          {['ms', 'en'].map((l) => <button key={l} className={lang === l ? 'on' : ''} style={lang === l ? { background: 'var(--gold)', color: 'var(--accent-ink)' } : { color: 'var(--side-ink)' }} onClick={() => setLangTo(l)}>{l === 'ms' ? 'BM' : 'EN'}</button>)}
        </div>
        <span>Sesi {app.sessionYear}{L.mode === 'active' ? ` · ${L.pkg === 'advance' ? 'Advance' : 'Basic'}` : ''}</span>
        <span className="copy">© 2026 MyKlas · Ts Abd Rahman<br />{t('Hak cipta terpelihara.')}</span>
      </div>
    </nav>
  );
}
