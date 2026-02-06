import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DB_PATH = path.join(__dirname, '../data/productivity.db');
const DB_DIR = path.dirname(DB_PATH);

// Ensure data directory exists
if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

let db: Database.Database | null = null;

export function getDatabase(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    initializeSchema();
  }
  return db;
}

function initializeSchema() {
  if (!db) return;

  // Events table (append-only log)
  db.exec(`
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ts INTEGER NOT NULL,
      type TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_events_ts ON events(ts);
    CREATE INDEX IF NOT EXISTS idx_events_type ON events(type);
  `);

  // Tabs table (computed state)
  db.exec(`
    CREATE TABLE IF NOT EXISTS tabs (
      tab_id INTEGER PRIMARY KEY,
      first_seen_ts INTEGER NOT NULL,
      last_seen_ts INTEGER NOT NULL,
      last_active_ts INTEGER,
      total_focus_ms INTEGER DEFAULT 0,
      focus_count INTEGER DEFAULT 0,
      title TEXT,
      url TEXT,
      domain TEXT,
      window_id INTEGER,
      is_open INTEGER DEFAULT 1,
      snoozed_until INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_tabs_domain ON tabs(domain);
    CREATE INDEX IF NOT EXISTS idx_tabs_is_open ON tabs(is_open);
    CREATE INDEX IF NOT EXISTS idx_tabs_last_active ON tabs(last_active_ts);
  `);

  // Sessions table (optional - for grouping focus intervals)
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tab_id INTEGER NOT NULL,
      start_ts INTEGER NOT NULL,
      end_ts INTEGER,
      duration_ms INTEGER,
      FOREIGN KEY (tab_id) REFERENCES tabs(tab_id)
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_tab ON sessions(tab_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_start ON sessions(start_ts);
  `);

  console.log('✅ Database schema initialized');
}

export function setupDatabase(): Promise<void> {
  return new Promise((resolve) => {
    // Initialize database (synchronous but wrapped in Promise for consistency)
    getDatabase();
    resolve();
  });
}

export function closeDatabase() {
  if (db) {
    db.close();
    db = null;
  }
}

