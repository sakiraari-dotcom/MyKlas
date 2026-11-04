import { MessageBanners } from './MesejPaparan';
import React from 'react';
import { api, Btn, Card, Icon, Page, Stat, useApp, useData, useLiveRefresh, fmtDate, todayIso, monShort, Loading, Empty } from '../ui';

export default function Dashboard() {
  const app = useApp();
  const { data: d, reload } = useData(() => api('dashboard.summary'), []);
  useLiveRefresh(reload, 30000);
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Selamat pagi' : hour < 15 ? 'Selamat tengah hari' : hour < 19 ? 'Selamat petang' : 'Selamat malam';
  return (
    <Page title="Papan Pemuka" crumb={`${greet}, ${app.profile?.nick || 'cikgu'} · ${fmtDate(todayIso(), { day: true, long: true })}`}
      actions={<><Btn icon="star" onClick={() => (window.location.hash = '/bintang')}>Beri bintang</Btn><Btn kind="primary" icon="scan" onClick={() => (window.location.hash = '/peperiksaan')}>Imbas OMR</Btn></>}>
      <MessageBanners />
      {!d ? <Loading /> : <>
        <div className="grid g4">
          <Stat k="Jumlah murid" v={d.students} n={`${d.classes} kelas`} />
          <Stat k="Bintang bulan ini" v={d.starsMonth} n="Semua kelas" />
          <Stat k="PBD direkod" v={`${d.pbdPct}%`} n="murid mempunyai TP" />
          <Stat k="Peperiksaan" v={d.recentExams.length} n={d.recentExams[0] ? `Terkini: ${d.recentExams[0].name}` : 'Belum ada'} />
        </div>
        <div className="grid g2">
          <TodayCard t={d.today} />
          <Card title="Acara akan datang" actions={<a className="btn sm" href="#/jadual">+ Acara</a>} pad={false}>
            {d.events.length ? d.events.map((e) => (
              <div key={e.id} className="row" style={{ padding: '11px 18px', borderTop: '1px solid var(--line-3)', flexWrap: 'nowrap' }}>
                <div style={{ width: 50, flex: '0 0 50px', borderRadius: 8, background: 'var(--side)', color: '#fff', textAlign: 'center', padding: '5px 0' }}><div style={{ fontSize: 10.5, color: 'var(--gold)', fontWeight: 700 }}>{monShort(e.date)}</div><div className="mono" style={{ fontSize: 18, fontWeight: 600 }}>{e.date.slice(8)}</div></div>
                <div className="col" style={{ gap: 2, flex: 1 }}><b>{e.title}</b><span style={{ fontSize: 12, color: 'var(--mut)' }}>{[e.all_day ? 'Sepanjang hari' : e.time, e.location].filter(Boolean).join(' · ')}</span></div>
                <span className="badge mute">{e.type}</span>
              </div>
            )) : <Empty title="Tiada acara dalam 2 minggu akan datang" />}
          </Card>
        </div>
        <div className="grid g2">
          <Card title="Bintang terbanyak bulan ini" pad={false}>
            {d.topStars.length ? d.topStars.map((s, i) => (
              <div key={s.id} className="row" style={{ padding: '10px 18px', borderTop: '1px solid var(--line-3)', flexWrap: 'nowrap' }}>
                <span className="mono" style={{ width: 22, fontWeight: 700, color: i === 0 ? 'var(--gold-d)' : 'var(--mut)' }}>{i + 1}</span>
                <span style={{ flex: 1 }}>{s.name} <span style={{ color: 'var(--mut)', fontSize: 12 }}>· {s.class_name}</span></span>
                <span className="row mono" style={{ gap: 4, fontWeight: 600 }}><Icon name="star" size={14} />{s.total}</span>
              </div>
            )) : <Empty title="Belum ada bintang bulan ini" action={<a className="btn sm" href="#/bintang">Beri bintang</a>} />}
          </Card>
          <Card title="Peperiksaan terkini" pad={false}>
            {d.recentExams.length ? d.recentExams.map((e) => (
              <a key={e.id} href={`#/peperiksaan/${e.id}`} className="row" style={{ padding: '10px 18px', borderTop: '1px solid var(--line-3)', textDecoration: 'none', color: 'inherit', flexWrap: 'nowrap' }}>
                <div className="col" style={{ gap: 2, flex: 1 }}><b>{e.name}</b><span style={{ fontSize: 12, color: 'var(--mut)' }}>{[e.class_name, e.subject, `${e.questions} soalan`].filter(Boolean).join(' · ')}</span></div>
                <span className="mono" style={{ fontWeight: 600 }}>{e.results} keputusan</span>
                {e.avg != null && <span className="badge">{e.avg}%</span>}
              </a>
            )) : <Empty title="Belum ada peperiksaan" action={<a className="btn sm" href="#/peperiksaan">Cipta peperiksaan</a>} />}
          </Card>
        </div>
      </>}
    </Page>
  );
}

function TodayCard({ t }) {
  const next = t.next;
  return (
    <section className="card" style={{ overflow: 'hidden' }}>
      <div style={{ background: 'var(--side)', color: '#fff', padding: '18px 22px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div className="col" style={{ gap: 3 }}>
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1, color: 'var(--gold)' }}>HARI INI</span>
          <b style={{ fontSize: 18 }}>{next ? `Seterusnya: ${next.subject}${next.class_name ? ' · ' + next.class_name : ''}` : t.schoolDay === false ? 'Hari ini bukan hari persekolahan' : 'Tiada lagi waktu mengajar hari ini'}</b>
          {next && <span style={{ fontSize: 13, color: '#BDBDBD' }}>{next.name} · {next.start}{next.end ? ` – ${next.end}` : ''}</span>}
        </div>
        {next && <div style={{ textAlign: 'right' }}><div className="mono" style={{ fontSize: 30, fontWeight: 700, color: 'var(--gold)' }}>{next.minsTo >= 60 ? `${Math.floor(next.minsTo / 60)}j ${next.minsTo % 60}m` : `${next.minsTo} min`}</div><div style={{ fontSize: 12, color: '#BDBDBD' }}>lagi</div></div>}
      </div>
      <div className="col" style={{ padding: '14px 18px', gap: 6 }}>
        {t.list.filter((p) => p.subject).map((p) => (
          <div key={p.i} className="row" style={{ flexWrap: 'nowrap', padding: '7px 10px', borderRadius: 8, background: p.status === 'now' ? 'var(--gold-tt)' : 'transparent', border: next && next.i === p.i ? '2px solid var(--gold)' : '1px solid var(--line-3)', opacity: p.status === 'past' ? 0.5 : 1 }}>
            <span className="mono" style={{ width: 54, fontSize: 13 }}>{p.start}</span>
            <span style={{ flex: 1 }}><b>{p.subject}</b>{p.class_name && <span style={{ color: 'var(--mut)' }}> · {p.class_name}</span>}</span>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--mut)' }}>{p.status === 'past' ? 'Selesai' : p.status === 'now' ? 'Sekarang' : ''}</span>
          </div>
        ))}
        {t.schoolDay !== false && !t.list.some((p) => p.subject) && <span style={{ color: 'var(--mut)', fontSize: 13 }}>Jadual hari ini kosong. <a href="#/jadual">Isi jadual waktu →</a></span>}
      </div>
    </section>
  );
}
