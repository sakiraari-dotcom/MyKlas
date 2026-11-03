// Dwi bahasa BM / EN. Kunci = teks BM; nilai = terjemahan EN.
const EN = {
  'Papan Pemuka': 'Dashboard', 'Murid & Kelas': 'Pupils & Classes', 'Jadual & Subjek': 'Timetable & Subjects', 'Anugerah Bintang': 'Star Awards',
  'PBD': 'Classroom Assessment', 'Peperiksaan & OMR': 'Exams & OMR', 'Analisis Sasaran': 'Target Analysis', 'Kad Matrik & Cetakan': 'Cards & Prints',
  'Laporan Ibu Bapa': 'Parent Reports', 'Jana OPR': 'One Page Report', 'Naik Kelas & Arkib': 'Promotion & Archive', 'Kelas Saya': 'My Class',
  'Murid & Pemulihan': 'Pupils & Remedial', 'Kutipan Yuran': 'Fee Collection', 'Resit Yuran': 'Fee Receipts', 'Tugas Saya': 'My Duties', 'Jana Minit Mesyuarat': 'Meeting Minutes',
  'Peringatan': 'Reminders', 'Drive & Sandaran': 'Drive & Backup', 'Tetapan Tema': 'Theme', 'Lesen': 'Licence', 'Mesej Pembangun': 'Developer Messages',
  'Profil & Tugasan': 'Profile & Duties', 'Cari murid…': 'Find pupil…', 'PENGAJARAN': 'TEACHING', 'TETAPAN': 'SETTINGS', 'PERCUBAAN PERCUMA': 'FREE TRIAL',
  'hari lagi': 'days left', 'Beli lesen': 'Buy licence', 'Sudah ada key?': 'Have a key?', 'Hak cipta terpelihara.': 'All rights reserved.',
};
let lang = 'ms';
export function setLang(l) { lang = l; }
export function t(s) { return lang === 'en' ? EN[s] || s : s; }
