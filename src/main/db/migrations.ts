import type { DatabaseSync } from 'node:sqlite'

const SCHEMA_V1 = `
CREATE TABLE meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL CHECK(category IN ('event_mmo','airdrop')),
  name TEXT NOT NULL,
  name_key TEXT NOT NULL,
  domain_key TEXT,
  website TEXT,
  socials_json TEXT NOT NULL DEFAULT '{}',
  task_summary TEXT NOT NULL DEFAULT '',
  how_to_join TEXT NOT NULL DEFAULT '',
  start_date TEXT,
  end_date TEXT,
  cost_type TEXT NOT NULL DEFAULT 'unverified' CHECK(cost_type IN ('free','paid','unverified')),
  cost_amount_usd REAL,
  status TEXT NOT NULL DEFAULT 'not_joined' CHECK(status IN ('not_joined','in_progress','completed')),
  verification TEXT NOT NULL DEFAULT 'unverified' CHECK(verification IN ('verified','unverified')),
  sources_json TEXT NOT NULL DEFAULT '[]',
  logo_path TEXT,
  notes TEXT NOT NULL DEFAULT '',
  origin TEXT NOT NULL CHECK(origin IN ('manual','scan','chat','import')),
  row_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(category, name_key)
);

CREATE INDEX idx_projects_category_status ON projects(category, status);
CREATE INDEX idx_projects_category_end ON projects(category, end_date);
CREATE INDEX idx_projects_domain ON projects(domain_key);

CREATE TABLE revenue_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
  project_name_snapshot TEXT NOT NULL,
  reward_kind TEXT NOT NULL CHECK(reward_kind IN ('cash','token','points')),
  reward_symbol TEXT NOT NULL,
  estimated_amount REAL,
  estimated_usd REAL,
  received_amount REAL,
  received_usd REAL,
  received_at TEXT,
  claim_status TEXT NOT NULL DEFAULT 'pending' CHECK(claim_status IN ('pending','claimable','claimed')),
  participation_cost_usd REAL NOT NULL DEFAULT 0,
  tx_fee_usd REAL NOT NULL DEFAULT 0,
  tx_hash TEXT,
  evidence_note TEXT,
  evidence_file TEXT,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_revenue_project ON revenue_entries(project_id);

CREATE TABLE news_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN ('important','todo')),
  summary TEXT NOT NULL,
  verification TEXT NOT NULL CHECK(verification IN ('verified','unverified')),
  source_url TEXT NOT NULL,
  source_name TEXT,
  published_at TEXT NOT NULL,
  fetched_at TEXT NOT NULL,
  todo_deadline TEXT,
  is_done INTEGER NOT NULL DEFAULT 0,
  dedupe_hash TEXT NOT NULL UNIQUE
);

CREATE INDEX idx_news_project_kind ON news_items(project_id, kind);

CREATE TABLE scan_latest (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  result_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
`

const SCHEMA_V2 = `
ALTER TABLE news_items ADD COLUMN milestone_kind TEXT
  CHECK(milestone_kind IN ('end','snapshot','claim','whitelist','tge','listing','other'));
ALTER TABLE news_items ADD COLUMN milestone_date TEXT;
`

/**
 * v3 (v0.2.0):
 * - Dựng lại bảng `projects` để thêm category `ai_work` (CHECK cũ không cho ALTER),
 *   thêm `platform_info` + `revenue_usd`.
 * - Bảng mới: `project_steps`, `revenue_weeks`, `revenue_week_rows`, `dashboard_targets`.
 * BẮT BUỘC chạy với `foreignKeysOff: true`: `revenue_entries.project_id` (SET NULL) và
 * `news_items.project_id` (CASCADE) trỏ vào `projects`; DROP TABLE khi khóa ngoại bật
 * sẽ xoá/NULL hoá dữ liệu con. `PRAGMA foreign_keys` chỉ có tác dụng NGOÀI transaction.
 */
const SCHEMA_V3 = `
CREATE TABLE projects_new (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL CHECK(category IN ('event_mmo','airdrop','ai_work')),
  name TEXT NOT NULL,
  name_key TEXT NOT NULL,
  domain_key TEXT,
  website TEXT,
  socials_json TEXT NOT NULL DEFAULT '{}',
  task_summary TEXT NOT NULL DEFAULT '',
  how_to_join TEXT NOT NULL DEFAULT '',
  start_date TEXT,
  end_date TEXT,
  cost_type TEXT NOT NULL DEFAULT 'unverified' CHECK(cost_type IN ('free','paid','unverified')),
  cost_amount_usd REAL,
  status TEXT NOT NULL DEFAULT 'not_joined' CHECK(status IN ('not_joined','in_progress','completed')),
  verification TEXT NOT NULL DEFAULT 'unverified' CHECK(verification IN ('verified','unverified')),
  sources_json TEXT NOT NULL DEFAULT '[]',
  logo_path TEXT,
  notes TEXT NOT NULL DEFAULT '',
  platform_info TEXT NOT NULL DEFAULT '',
  revenue_usd REAL NOT NULL DEFAULT 0 CHECK(revenue_usd >= 0),
  origin TEXT NOT NULL CHECK(origin IN ('manual','scan','chat','import')),
  row_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(category, name_key)
);

INSERT INTO projects_new (
  id, category, name, name_key, domain_key, website, socials_json, task_summary, how_to_join,
  start_date, end_date, cost_type, cost_amount_usd, status, verification, sources_json, logo_path,
  notes, origin, row_version, created_at, updated_at
)
SELECT
  id, category, name, name_key, domain_key, website, socials_json, task_summary, how_to_join,
  start_date, end_date, cost_type, cost_amount_usd, status, verification, sources_json, logo_path,
  notes, origin, row_version, created_at, updated_at
FROM projects;

DROP TABLE projects;
ALTER TABLE projects_new RENAME TO projects;

CREATE INDEX idx_projects_category_status ON projects(category, status);
CREATE INDEX idx_projects_category_end ON projects(category, end_date);
CREATE INDEX idx_projects_domain ON projects(domain_key);
CREATE INDEX idx_projects_category_updated ON projects(category, updated_at);

CREATE TABLE project_steps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_steps_project ON project_steps(project_id, id DESC);

CREATE TABLE revenue_weeks (
  week_start TEXT PRIMARY KEY,
  week_end TEXT NOT NULL,
  total_usd REAL NOT NULL,
  closed_at TEXT NOT NULL
);

CREATE TABLE revenue_week_rows (
  week_start TEXT NOT NULL REFERENCES revenue_weeks(week_start) ON DELETE CASCADE,
  project_id TEXT NOT NULL,
  project_name TEXT NOT NULL,
  category TEXT NOT NULL,
  amount_usd REAL NOT NULL,
  PRIMARY KEY (week_start, project_id)
);

CREATE TABLE dashboard_targets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  target_value REAL,
  current_value REAL,
  unit TEXT NOT NULL DEFAULT '',
  is_done INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`

interface Migration {
  version: number
  sql: string
  /** Tắt khóa ngoại TRƯỚC khi BEGIN (PRAGMA foreign_keys không có tác dụng trong transaction). */
  foreignKeysOff?: boolean
}

const MIGRATIONS: readonly Migration[] = [
  { version: 1, sql: SCHEMA_V1 },
  { version: 2, sql: SCHEMA_V2 },
  { version: 3, sql: SCHEMA_V3, foreignKeysOff: true }
]

export function runMigrations(database: DatabaseSync): void {
  const row = database.prepare('PRAGMA user_version').get()
  const currentVersion = row ? Number(row.user_version) : 0

  for (const migration of MIGRATIONS) {
    if (migration.version <= currentVersion) {
      continue
    }
    const foreignKeysOff = migration.foreignKeysOff === true
    if (foreignKeysOff) {
      database.exec('PRAGMA foreign_keys = OFF')
    }
    try {
      database.exec('BEGIN IMMEDIATE')
      try {
        database.exec(migration.sql)
        if (foreignKeysOff) {
          const violations = database.prepare('PRAGMA foreign_key_check').all()
          if (violations.length > 0) {
            throw new Error(
              `Migration v${migration.version}: foreign_key_check còn ${violations.length} vi phạm, đã rollback`
            )
          }
        }
        database.exec(`PRAGMA user_version = ${migration.version}`)
        database.exec('COMMIT')
      } catch (error) {
        try {
          database.exec('ROLLBACK')
        } catch {
          // Giữ lỗi gốc nếu rollback cũng lỗi.
        }
        throw error
      }
    } finally {
      if (foreignKeysOff) {
        database.exec('PRAGMA foreign_keys = ON')
      }
    }
  }
}
