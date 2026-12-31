import React, { lazy } from 'react';
import { Locked } from './ui';

const L = (f) => lazy(f);
const lockedView = (feature, title, desc) => () => React.createElement(Locked, { feature, title, desc });

export const ROUTES = [
  { path: '/', component: L(() => import('./screens/Dashboard')) },
  { path: '/murid', component: L(() => import('./screens/Murid')) },
  { path: '/jadual', component: L(() => import('./screens/Jadual')) },
  { path: '/bintang', component: L(() => import('./screens/Bintang')) },
  { path: '/pbd', component: L(() => import('./screens/PBD')) },
  { path: '/peperiksaan', component: L(() => import('./screens/Peperiksaan')) },
  { path: '/peperiksaan/:id', component: L(() => import('./screens/PeperiksaanDetail')) },
  { path: '/imbas/:id', component: L(() => import('./screens/Imbas')) },
  { path: '/cetak-omr', component: L(() => import('./screens/CetakOMR')) },
  { path: '/sasaran', component: L(() => import('./screens/Sasaran')), feature: 'sasaran', lockedView: lockedView('sasaran', 'Analisis Sasaran TOV · OTR · ETR', 'Bandingkan markah sebenar dengan sasaran setiap murid, kira headcount gred A–E dan kenal pasti murid yang perlu intervensi secara automatik.') },
  { path: '/kad', component: L(() => import('./screens/Kad')) },
  { path: '/ibu-bapa', component: L(() => import('./screens/IbuBapa')) },
  { path: '/opr', component: L(() => import('./screens/OPR')), feature: 'opr', lockedView: lockedView('opr', 'Jana OPR (One Page Report)', 'Hasilkan laporan satu muka surat siap cetak dengan 3 templat — tanpa menyusun gambar secara manual.') },
  { path: '/naik-kelas', component: L(() => import('./screens/NaikKelas')) },
  { path: '/kelas-saya', component: L(() => import('./screens/KelasSaya')), feature: 'kelasSaya', lockedView: lockedView('kelasSaya', 'Kelas Saya (Guru Kelas)', 'Tandakan murid pemulihan, urus kutipan yuran kelas dan jana resit rasmi bernombor siri.') },
  { path: '/profil', component: L(() => import('./screens/Profil')) },
  { path: '/pemulihan', component: L(() => import('./screens/Pemulihan')) },
  { path: '/tugas/:id', component: L(() => import('./screens/Tugas')), feature: 'tugasSaya', lockedView: lockedView('tugasSaya', 'Menu Tugas Saya', 'Halaman khas untuk persatuan, kelab, unit beruniform, sukan dan tugas khas anda — ahli, takwim, minit dan laporan.') },
  { path: '/minit', component: L(() => import('./screens/Minit')), feature: 'minit', lockedView: lockedView('minit', 'Jana Minit Mesyuarat', 'Minit format sekolah siap cetak dengan perkara berbangkit automatik dan tindakan yang masuk terus ke peringatan.') },
  { path: '/minit/:id', component: L(() => import('./screens/MinitEdit')), feature: 'minit', lockedView: lockedView('minit', 'Jana Minit Mesyuarat', 'Minit format sekolah siap cetak dengan perkara berbangkit automatik dan tindakan yang masuk terus ke peringatan.') },
  { path: '/peringatan', component: L(() => import('./screens/Peringatan')), feature: 'peringatan', lockedView: lockedView('peringatan', 'Peringatan & Notifikasi', 'Notifikasi Windows untuk acara, tarikh akhir dan waktu mengajar supaya tiada yang terlepas.') },
  { path: '/drive', component: L(() => import('./screens/Drive')) },
  { path: '/tema', component: L(() => import('./screens/Tema')) },
  { path: '/lesen', component: L(() => import('./screens/Lesen')) },
  { path: '/mesej', component: L(() => import('./screens/Mesej')) },
];
