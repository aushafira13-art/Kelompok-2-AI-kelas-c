-- Part C: Payment tables
-- Migration 0002: menambahkan tabel orders dan reports

-- Table orders: riwayat pembelian paket
CREATE TABLE IF NOT EXISTS orders (
  id            TEXT PRIMARY KEY,
  plan          TEXT NOT NULL,
  amount        INTEGER NOT NULL,
  status        TEXT NOT NULL DEFAULT 'pending',
  provider      TEXT NOT NULL DEFAULT 'simulasi',
  created_at    TEXT NOT NULL,
  paid_at       TEXT
);

-- Table reports: laporan peluang mencurigakan
CREATE TABLE IF NOT EXISTS reports (
  id            TEXT PRIMARY KEY,
  opportunity_id TEXT,
  user_id       TEXT NOT NULL,
  message       TEXT NOT NULL,
  created_at    TEXT NOT NULL
);

-- Tahap lanjutan (fase 3-5): portfolios, cv_builds, interview_simulations,
-- interview_answers, subscriptions, audit_logs.
