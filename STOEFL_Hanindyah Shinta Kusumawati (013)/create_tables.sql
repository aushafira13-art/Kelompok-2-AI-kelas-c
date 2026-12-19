CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  target_score INTEGER DEFAULT 450,
  test_date TEXT,
  study_hours_per_day REAL,
  subscription_status TEXT DEFAULT 'free',
);
