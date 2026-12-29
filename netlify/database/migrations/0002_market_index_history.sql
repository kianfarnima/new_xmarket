CREATE TABLE IF NOT EXISTS market_index_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  generated_at TEXT NOT NULL,
  symbol TEXT NOT NULL,
  name TEXT,
  price REAL,
  currency TEXT,
  unit TEXT,
  change24h REAL,
  change_percent24h REAL,
  timestamp TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_market_index_history_generated ON market_index_history(generated_at);
CREATE INDEX IF NOT EXISTS idx_market_index_history_symbol ON market_index_history(symbol);