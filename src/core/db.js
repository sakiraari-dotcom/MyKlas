'use strict';
// MyKlas — lapisan pangkalan data (SQLite melalui better-sqlite3).
// Semua data guru disimpan dalam satu fail .db di komputer guru sahaja.

const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const MIGRATIONS = [
  // v1 — skema asas
  `
  CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);

  CREATE TABLE sessions (
    id INTEGER PRIMARY KEY, year INTEGER NOT NULL UNIQUE, current INTEGER NOT NULL DEFAULT 0, archived_at TEXT
  );

  CREATE TABLE classes (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    level INTEGER,
    session_year INTEGER NOT NULL,
    code TEXT,
    archived INTEGER NOT NULL DEFAULT 0,
    UNIQUE(name, session_year)
  );

  CREATE TABLE students (
    id INTEGER PRIMARY KEY,
    person_id TEXT NOT NULL,
    name TEXT NOT NULL,
    gender TEXT,
    class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    no INTEGER NOT NULL,
    matric TEXT,
    guardian_name TEXT,
    guardian_phone TEXT,
    notes TEXT,
    photo TEXT,
    remedial TEXT,
    remedial_note TEXT,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(class_id, no)
  );
  CREATE INDEX idx_students_class ON students(class_id);
  CREATE INDEX idx_students_person ON students(person_id);

  CREATE TABLE subjects (
    id INTEGER PRIMARY KEY, code TEXT NOT NULL, name TEXT NOT NULL, color TEXT NOT NULL DEFAULT '#141414'
  );

  CREATE TABLE teaching (
    id INTEGER PRIMARY KEY,
    subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    UNIQUE(subject_id, class_id)
  );

  CREATE TABLE timetable (
    id INTEGER PRIMARY KEY,
    day INTEGER NOT NULL,
    period INTEGER NOT NULL,
    subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
    class_id INTEGER REFERENCES classes(id) ON DELETE SET NULL,
    label TEXT,
    UNIQUE(day, period)
  );

  CREATE TABLE events (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'Peribadi',
    date TEXT NOT NULL,
    time TEXT,
    all_day INTEGER NOT NULL DEFAULT 0,
    location TEXT,
    remind_days INTEGER NOT NULL DEFAULT 1,
    repeat TEXT NOT NULL DEFAULT 'none',
    show_dash INTEGER NOT NULL DEFAULT 1,
    note TEXT,
    done INTEGER NOT NULL DEFAULT 0,
    source TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE reminders (
    id INTEGER PRIMARY KEY,
    kind TEXT NOT NULL,
    ref_id INTEGER,
    title TEXT NOT NULL,
    body TEXT,
    due_at TEXT NOT NULL,
    shown INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending',
    snooze_until TEXT,
    UNIQUE(kind, ref_id, due_at)
  );

  CREATE TABLE star_categories (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, color TEXT NOT NULL DEFAULT '#C9A227');
  CREATE TABLE stars (
    id INTEGER PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    category TEXT NOT NULL,
    count INTEGER NOT NULL DEFAULT 1,
    note TEXT,
    date TEXT NOT NULL DEFAULT (date('now'))
  );
  CREATE INDEX idx_stars_student ON stars(student_id);

  CREATE TABLE pbd (
    id INTEGER PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    tp INTEGER NOT NULL CHECK (tp BETWEEN 1 AND 6),
    term TEXT NOT NULL DEFAULT 'Semasa',
    note TEXT,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(student_id, subject_id, term)
  );

  CREATE TABLE exams (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'Ujian',
    subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
    class_id INTEGER REFERENCES classes(id) ON DELETE CASCADE,
    date TEXT,
    questions INTEGER NOT NULL DEFAULT 40,
    options INTEGER NOT NULL DEFAULT 4,
    answer_key TEXT NOT NULL DEFAULT '[]',
    max_score REAL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE exam_results (
    id INTEGER PRIMARY KEY,
    exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    student_id INTEGER REFERENCES students(id) ON DELETE SET NULL,
    student_no INTEGER,
    answers TEXT NOT NULL DEFAULT '[]',
    flags TEXT NOT NULL DEFAULT '[]',
    score REAL,
    percent REAL,
    source TEXT NOT NULL DEFAULT 'scan',
    image TEXT,
    needs_review INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(exam_id, student_id)
  );

  CREATE TABLE targets (
    id INTEGER PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    tov REAL, otr1 REAL, otr2 REAL, etr REAL, ar1 REAL, ar2 REAL,
    manual INTEGER NOT NULL DEFAULT 0,
    UNIQUE(student_id, subject_id)
  );

  CREATE TABLE roles (
    id INTEGER PRIMARY KEY,
    cat TEXT NOT NULL,
    name TEXT NOT NULL,
    post TEXT,
    class_id INTEGER REFERENCES classes(id) ON DELETE SET NULL,
    session_year INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(cat, name, session_year)
  );

  CREATE TABLE role_members (
    id INTEGER PRIMARY KEY,
    role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    position TEXT,
    kind TEXT NOT NULL DEFAULT 'murid',
    student_id INTEGER REFERENCES students(id) ON DELETE SET NULL
  );

  CREATE TABLE role_activities (
    id INTEGER PRIMARY KEY,
    role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    date TEXT,
    place TEXT,
    note TEXT
  );

  CREATE TABLE minutes (
    id INTEGER PRIMARY KEY,
    role_id INTEGER REFERENCES roles(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    bil TEXT NOT NULL,
    date TEXT,
    time TEXT,
    place TEXT,
    data TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'Draf',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE fees (
    id INTEGER PRIMARY KEY, class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    name TEXT NOT NULL, amount REAL NOT NULL DEFAULT 0, sort INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE receipts (
    id INTEGER PRIMARY KEY,
    no TEXT NOT NULL UNIQUE,
    seq INTEGER NOT NULL,
    class_id INTEGER NOT NULL REFERENCES classes(id),
    student_id INTEGER NOT NULL REFERENCES students(id),
    total REAL NOT NULL,
    method TEXT NOT NULL,
    date TEXT NOT NULL,
    void INTEGER NOT NULL DEFAULT 0,
    void_reason TEXT
  );
  CREATE TABLE fee_payments (
    id INTEGER PRIMARY KEY,
    fee_id INTEGER NOT NULL REFERENCES fees(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    amount REAL NOT NULL,
    method TEXT NOT NULL,
    date TEXT NOT NULL,
    receipt_id INTEGER REFERENCES receipts(id),
    UNIQUE(fee_id, student_id)
  );

  CREATE TABLE oprs (
    id INTEGER PRIMARY KEY, title TEXT NOT NULL, data TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE dev_messages (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT, kind TEXT, url TEXT,
    received_at TEXT NOT NULL DEFAULT (datetime('now')), read INTEGER NOT NULL DEFAULT 0
  );
  `,
  // 2 · Warna putih dibuang daripada pilihan warna subjek (tidak jelas pada skrin) → ungu
  `UPDATE subjects SET color='#6B4FA0' WHERE upper(color) IN ('#FFFFFF','#FFF');`,
  // 3 · Mesej pembangun: cara papar (senarai / sepanduk / tetingkap timbul), teks butang, ditutup, laporan dibaca
  `ALTER TABLE dev_messages ADD COLUMN display TEXT NOT NULL DEFAULT 'senarai';
   ALTER TABLE dev_messages ADD COLUMN button TEXT;
   ALTER TABLE dev_messages ADD COLUMN dismissed INTEGER NOT NULL DEFAULT 0;
   ALTER TABLE dev_messages ADD COLUMN read_sent INTEGER NOT NULL DEFAULT 0;`,
  // 4 · Jenis peperiksaan ditetapkan guru (markah % atau TP) & cara markah (imbas OMR / isi terus)
  `CREATE TABLE exam_types (
     id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE,
     mark_type TEXT NOT NULL DEFAULT 'pct', sort INTEGER NOT NULL DEFAULT 0
   );
   INSERT INTO exam_types(name, mark_type, sort) VALUES ('Ujian','pct',1),('PPT','pct',2),('UASA','pct',3),('Kuiz','pct',4),('Latihan','pct',5);
   INSERT OR IGNORE INTO exam_types(name, mark_type, sort) SELECT DISTINCT kind, 'pct', 99 FROM exams;
   ALTER TABLE exams ADD COLUMN mark_type TEXT NOT NULL DEFAULT 'pct';
   ALTER TABLE exams ADD COLUMN method TEXT NOT NULL DEFAULT 'omr';`,
  // 5 · Kelas Saya: penerima bantuan (RMT, BAP, KWAPM, SPBT …) — jenis ditetapkan guru kelas
  `CREATE TABLE aids (
     id INTEGER PRIMARY KEY, class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
     name TEXT NOT NULL, amount REAL NOT NULL DEFAULT 0, sort INTEGER NOT NULL DEFAULT 0
   );
   CREATE TABLE aid_recipients (
     aid_id INTEGER NOT NULL REFERENCES aids(id) ON DELETE CASCADE,
     student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
     received INTEGER NOT NULL DEFAULT 0,
     PRIMARY KEY (aid_id, student_id)
   );`,
  // 6 · Sejarah TP PBD — tarikh setiap kali TP diberi/ditukar (direkod automatik). Rekod sedia ada dimulakan dengan tarikh kemas kini terakhir.
  `CREATE TABLE pbd_history (
     id INTEGER PRIMARY KEY,
     student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
     subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
     term TEXT NOT NULL, tp INTEGER,
     at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE INDEX idx_pbd_history ON pbd_history(student_id, subject_id, term, id);
   INSERT INTO pbd_history(student_id, subject_id, term, tp, at) SELECT student_id, subject_id, term, tp, updated_at FROM pbd;`,
  // 7 · Kelas Saya: PAJSK — markah 3 aktiviti kokurikulum, ekstra kurikulum & SEGAK bagi setiap murid (setiap sesi)
  `CREATE TABLE pajsk_acts (
     student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
     year INTEGER NOT NULL, cat INTEGER NOT NULL, entry TEXT NOT NULL,
     updated_at TEXT NOT NULL DEFAULT (datetime('now')),
     PRIMARY KEY (student_id, year, cat)
   );
   CREATE TABLE pajsk_student (
     student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
     year INTEGER NOT NULL, extra TEXT NOT NULL DEFAULT '[]', segak TEXT,
     PRIMARY KEY (student_id, year)
   );`,
  // 8 · Tugas Saya: surat rasmi JPN / PPD / KPM (fail PDF dalam folder data, salinan di Google Drive)
  `CREATE TABLE letters (
     id INTEGER PRIMARY KEY,
     role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
     title TEXT NOT NULL, sender TEXT NOT NULL DEFAULT 'PPD', ref TEXT,
     letter_date TEXT, recv_date TEXT, due_date TEXT, activity_id INTEGER, event_id INTEGER,
     source TEXT NOT NULL DEFAULT 'pdf', pages INTEGER NOT NULL DEFAULT 1, size INTEGER NOT NULL DEFAULT 0,
     file TEXT NOT NULL, thumb TEXT, drive_at TEXT, drive_name TEXT,
     created_at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE INDEX letters_role ON letters(role_id);`,
  // 9 · Sasaran dalam TP (Tahap 1): nilai TP berasingan daripada peratus, tetapan ukuran ikut kelas & subjek
  `ALTER TABLE targets ADD COLUMN tov_tp INTEGER;
   ALTER TABLE targets ADD COLUMN otr1_tp INTEGER;
   ALTER TABLE targets ADD COLUMN otr2_tp INTEGER;
   ALTER TABLE targets ADD COLUMN etr_tp INTEGER;
   ALTER TABLE targets ADD COLUMN ar1_tp INTEGER;
   ALTER TABLE targets ADD COLUMN ar2_tp INTEGER;
   CREATE TABLE target_settings (
     class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
     subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
     mode TEXT CHECK (mode IN ('tp','pct')), rise_tp INTEGER NOT NULL DEFAULT 1, min3 INTEGER NOT NULL DEFAULT 1,
     PRIMARY KEY (class_id, subject_id)
   );`,
  // 10 · Guru Pemulihan: kelas yang dijaga (senarai id kelas, JSON)
  `ALTER TABLE roles ADD COLUMN class_ids TEXT;`,
  // 11 · Murid dikeluarkan: masa dikeluarkan (untuk senarai "Murid dikeluarkan" & Pulihkan)
  `ALTER TABLE students ADD COLUMN removed_at TEXT;`,
];

function open(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  migrate(db);
  return db;
}

function migrate(db) {
  const v = db.pragma('user_version', { simple: true });
  for (let i = v; i < MIGRATIONS.length; i++) {
    db.transaction(() => {
      db.exec(MIGRATIONS[i]);
      db.pragma(`user_version = ${i + 1}`);
    })();
  }
}

module.exports = { open, MIGRATIONS };
