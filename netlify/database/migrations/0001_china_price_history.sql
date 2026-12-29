CREATE TABLE IF NOT EXISTS china_price_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  generated_at TEXT NOT NULL,
  row_id TEXT NOT NULL,
  company TEXT,
  product TEXT,
  value REAL,
  unit TEXT,
  date TEXT,
  verified_by INTEGER,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_china_price_history_generated ON china_price_history(generated_at);
CREATE INDEX IF NOT EXISTS idx_china_price_history_row ON china_price_history(row_id);