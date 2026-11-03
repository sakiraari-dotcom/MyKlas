'use strict';
// Data contoh untuk pembangunan & demo (TIDAK digunakan dalam pemasangan sebenar).
const NAMES = {
  '4 Bestari': ['Ahmad Firdaus bin Zainal', 'Aina Sofea binti Ismail', 'Chong Jia Hui', 'Darshan a/l Ravi', 'Farah Nabila binti Azmi', 'Haziq Imran bin Yusof', 'Kavitha a/p Muthu', 'Lim Zhi Hao', 'Nur Aisyah binti Hamdan', 'Nurul Iman binti Kamal', 'Muhammad Danish bin Rosli', 'Siti Hajar binti Osman', 'Tan Wei Ling', 'Arvind a/l Kumar', 'Puteri Balqis binti Rahman', 'Ong Kai Xin'],
  '4 Dinamik': ['Adam Haikal bin Salleh', 'Batrisyia binti Nordin', 'Cheah Yi Xuan', 'Dhanesh a/l Suresh', 'Elya Qistina binti Hafiz', 'Faris Iskandar bin Malik', 'Goh Jun Wei', 'Hanis Sofia binti Johari', 'Irfan Hakimi bin Anuar', 'Jasmine a/p Raj'],
  '5 Cemerlang': ['Aisyah Humaira binti Rosli', 'Benjamin Lee Kok Wai', 'Che Muhammad Aqil', 'Divya a/p Ganesan', 'Ezzat Danial bin Omar', 'Fatin Najwa binti Zulkifli', 'Gan Hui Min', 'Hakim Rayyan bin Shah', 'Intan Maisarah binti Ali', 'Jayden Wong'],
};

async function seed(api, { now = new Date() } = {}) {
  const c = (n, a) => api.call(n, a);
  await c('license.startTrial');
  await c('profile.save', { fullName: 'Hamidah binti Abdullah', nick: 'Cikgu Hamidah', title: 'Cikgu', grade: 'DG44', option: 'Sains', school: 'SK Contoh Jaya', since: 2019, email: 'guru@contoh.my', phone: '012-345 6789' });
  const cls = {};
  for (const name of Object.keys(NAMES)) {
    const { id } = await c('classes.add', { name });
    cls[name] = id;
    await c('students.import', { class_id: id, rows: NAMES[name].map((n, i) => ({ name: n, guardian_name: `Penjaga ${n.split(' ')[0]}`, guardian_phone: `01${(i % 9) + 1}-${String(2000000 + i * 1371).slice(0, 7)}` })) });
  }
  const sn = await c('subjects.add', { name: 'Sains', code: 'SN', color: '#141414', class_ids: [cls['4 Bestari'], cls['4 Dinamik']] });
  const mt = await c('subjects.add', { name: 'Matematik', code: 'MT', color: '#C9A227', class_ids: [cls['5 Cemerlang']] });
  const plan = [
    [1, 0, sn.id, '4 Bestari'], [1, 1, sn.id, '4 Bestari'], [1, 3, mt.id, '5 Cemerlang'], [2, 1, sn.id, '4 Dinamik'], [2, 3, sn.id, '4 Dinamik'], [2, 4, mt.id, '5 Cemerlang'],
    [3, 0, mt.id, '5 Cemerlang'], [3, 4, sn.id, '4 Bestari'], [4, 0, sn.id, '4 Bestari'], [4, 1, mt.id, '5 Cemerlang'], [4, 4, sn.id, '4 Dinamik'], [5, 0, sn.id, '4 Bestari'], [5, 3, sn.id, '4 Dinamik'], [5, 4, mt.id, '5 Cemerlang'],
  ];
  for (const [day, period, subject_id, cn] of plan) await c('timetable.set', { day, period, subject_id, class_id: cls[cn] });
  await c('timetable.set', { day: 1, period: 6, label: 'Perhimpunan' });
  await c('timetable.set', { day: 4, period: 6, label: 'Mesyuarat Panitia' });
  const d = (off) => { const x = new Date(now); x.setDate(x.getDate() + off); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  await c('events.add', { title: 'Mesyuarat Panitia Sains', type: 'Mesyuarat', date: d(1), time: '14:30', location: 'Bilik Mesyuarat', remind_days: 1 });
  await c('events.add', { title: 'Hantar markah PBD ke Pentadbir', type: 'Tarikh akhir', date: d(3), all_day: true, remind_days: 1 });
  await c('events.add', { title: 'Hari Anugerah Bintang Kelas', type: 'Aktiviti murid', date: d(6), all_day: true, remind_days: 3 });
  const cats = await c('stars.categories');
  const all = [];
  for (const id of Object.values(cls)) all.push(...(await c('students.list', { class_id: id })));
  for (let i = 0; i < all.length; i++) for (let k = 0; k < (i * 7) % 5 + 1; k++) await c('stars.give', { student_ids: [all[i].id], category: cats[(i + k) % cats.length] });
  for (const s of all) if (s.class_name !== '5 Cemerlang') await c('pbd.set', { student_id: s.id, subject_id: sn.id, tp: 2 + ((s.no * 5) % 5) });
  const { id: eid } = await c('exams.add', { name: 'Ujian Bulanan Okt', kind: 'PPT', subject_id: sn.id, class_id: cls['4 Bestari'], questions: 40, date: d(-10) });
  const key = Array.from({ length: 40 }, (_, i) => 'ABCD'[(i * 7 + 1) % 4]);
  await c('exams.setKey', { id: eid, key });
  for (const s of all.filter((x) => x.class_name === '4 Bestari')) {
    const ans = key.map((k, i) => ((i + s.no) % (3 + (s.no % 4)) === 0 ? 'ABCD'[(i + 2) % 4] : k));
    await c('exams.setManual', { exam_id: eid, student_id: s.id, answers: ans });
    await c('targets.set', { student_id: s.id, subject_id: sn.id, tov: 40 + ((s.no * 11) % 45) });
  }
  const { id: gk } = await c('roles.add', { cat: 'tugas', name: 'Guru Kelas', class_id: cls['4 Bestari'] });
  await c('roles.add', { cat: 'tugas', name: 'Ketua Panitia', post: null });
  const ps = await c('roles.add', { cat: 'persatuan', name: 'Persatuan Sains & Matematik', post: 'Penasihat' });
  await c('roles.add', { cat: 'uniform', name: 'Pengakap', post: 'Guru Pemimpin' });
  for (const [n, p] of [['Pn. Zaleha', 'Pengerusi'], ['Cikgu Hamidah', 'Setiausaha'], ['Cikgu Farid', 'Ahli'], ['Cikgu Lee', 'Ahli']]) await c('roles.addMember', { role_id: ps.id, name: n, position: p, kind: 'guru' });
  await c('roles.addActivity', { role_id: ps.id, title: 'Kuiz Sains Antara Kelas', date: d(9), place: 'Dewan' });
  await c('fees.save', { class_id: cls['4 Bestari'], fees: [{ name: 'Yuran PIBG', amount: 50 }, { name: 'Buku Latihan', amount: 35 }, { name: 'Yuran Kokurikulum', amount: 10 }] });
  const fees = await c('fees.list', { class_id: cls['4 Bestari'] });
  const st4 = all.filter((x) => x.class_name === '4 Bestari');
  for (let i = 0; i < 6; i++) await c('fees.pay', { class_id: cls['4 Bestari'], student_id: st4[i].id, fee_ids: fees.slice(0, 1 + (i % 3)).map((f) => f.id), method: i % 2 ? 'Pindahan bank' : 'Tunai' });
  await c('students.setRemedial', { id: st4[3].id, remedial: 'BM', note: 'Bacaan suku kata KV+KVK' });
  await c('students.setRemedial', { id: st4[5].id, remedial: 'Matematik', note: 'Fakta asas darab' });
  await c('settings.set', { key: 'onboarded', value: true });
  return { cls, gk };
}

module.exports = { seed };
