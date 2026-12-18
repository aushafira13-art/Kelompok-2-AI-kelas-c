-- Fase 1: skema tabel "Inti" (lihat docs/PLAN.md §4.1)
-- Menambahkan `companies` secara eksplisit agar seed Fase 1 (6 perusahaan) bisa
-- dijalankan sekarang; CRUD layanan perusahaan masih fase selanjutnya.

CREATE TABLE IF NOT EXISTS users (
  id           TEXT PRIMARY KEY,
  email        TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role         TEXT NOT NULL DEFAULT 'student',
  name         TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS profiles (
  user_id       TEXT PRIMARY KEY,
  major         TEXT,
  skills        TEXT, -- JSON array
  interests     TEXT, -- JSON array
  availability  TEXT, -- JSON
  current_semester INTEGER,
  graduation_year INTEGER,
  bio           TEXT,
  phone         TEXT,
  avatar_url    TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS companies (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  slug         TEXT,
  profile      TEXT, -- JSON
  website      TEXT,
  logo_url     TEXT,
  is_verified  INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS opportunities (
  id             TEXT PRIMARY KEY,
  company_id     TEXT,
  title          TEXT NOT NULL,
  category       TEXT NOT NULL,
  company_name   TEXT NOT NULL,
  location       TEXT,
  is_remote      INTEGER NOT NULL DEFAULT 0,
  field          TEXT,
  payment_type   TEXT NOT NULL,
  description    TEXT NOT NULL,
  requirements   TEXT, -- JSON
  deadline       TEXT,
  verified       INTEGER NOT NULL DEFAULT 0,
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL,
  FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS opportunity_skills (
  opportunity_id TEXT NOT NULL,
  skill          TEXT NOT NULL,
  PRIMARY KEY (opportunity_id, skill)
);

CREATE TABLE IF NOT EXISTS saved_opportunities (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL,
  opportunity_id TEXT NOT NULL,
  note          TEXT,
  created_at    TEXT NOT NULL,
  UNIQUE (user_id, opportunity_id)
);

CREATE TABLE IF NOT EXISTS reminders (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL,
  opportunity_id TEXT,
  title       TEXT NOT NULL,
  due_date    TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending',
  notified_at TEXT,
  created_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS applications (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL,
  opportunity_id  TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'pending',
  submitted_at    TEXT,
  UNIQUE (user_id, opportunity_id)
);

CREATE TABLE IF NOT EXISTS match_scores (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL,
  opportunity_id TEXT NOT NULL,
  score         INTEGER NOT NULL,
  reasons       TEXT, -- JSON
  computed_at   TEXT NOT NULL,
  UNIQUE (user_id, opportunity_id)
);

CREATE TABLE IF NOT EXISTS articles (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  category    TEXT NOT NULL,
  content     TEXT NOT NULL,
  author_name TEXT NOT NULL,
  created_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS team_requests (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL,
  lomba_id        TEXT,
  required_skills TEXT, -- JSON
  message         TEXT,
  status          TEXT NOT NULL DEFAULT 'pending',
  created_at      TEXT NOT NULL,
  FOREIGN KEY (lomba_id) REFERENCES opportunities(id) ON DELETE SET NULL
);

-- Tahap lanjutan (fase 3–5): portfolios, cv_builds, interview_simulations,
-- interview_answers, transactions, subscriptions, audit_logs.
