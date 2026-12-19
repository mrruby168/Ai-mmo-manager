import type { DatabaseSync } from 'node:sqlite'
import { weekStartOf } from '@shared/week'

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

/**
 * v4 (đợt D):
 * - Doanh thu theo ngày: `revenue_days` (mỗi dự án/ngày tối đa 1 dòng).
 * - Mục tiêu doanh thu theo tuần: `revenue_week_targets` (kế thừa sang các tuần sau).
 * - Lịch sử hoạt động trên Dashboard: `activity_logs` (chỉ ghi nhớ, không cộng doanh thu).
 * - `revenue_weeks.target_usd`: ảnh chụp mục tiêu tại thời điểm chốt tuần (NULL = tuần chốt trước v4).
 * Chuyển dữ liệu (apply): `projects.revenue_usd` của tuần hiện tại > 0 thành 1 dòng ngày Thứ Hai
 * (tổng tuần không đổi); mục tiêu Dashboard cũ đang hiệu lực (chưa xong, có giá trị đích) được chép
 * một lần sang mục tiêu tuần hiện tại. Cột `revenue_usd` giữ nguyên nhưng không còn là nguồn sự thật.
 */
const SCHEMA_V4 = `
CREATE TABLE revenue_days (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  amount_usd REAL NOT NULL DEFAULT 0 CHECK (amount_usd >= 0),
  note TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  PRIMARY KEY (project_id, day)
);
CREATE INDEX idx_revenue_days_day ON revenue_days(day);

CREATE TABLE revenue_week_targets (
  week_start TEXT PRIMARY KEY,
  target_usd REAL NOT NULL CHECK (target_usd >= 0),
  updated_at TEXT NOT NULL
);

CREATE TABLE activity_logs (
  id TEXT PRIMARY KEY,
  content TEXT NOT NULL CHECK (length(content) BETWEEN 1 AND 200),
  amount_usd REAL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_activity_logs_created ON activity_logs(created_at DESC);

ALTER TABLE revenue_weeks ADD COLUMN target_usd REAL;
`

function convertV3ToV4(database: DatabaseSync): void {
  const monday = weekStartOf(new Date())
  const now = new Date().toISOString()

  const legacyRows = database
    .prepare('SELECT id, revenue_usd FROM projects WHERE revenue_usd > 0')
    .all() as Array<Record<string, unknown>>
  const insertDay = database.prepare(
    `INSERT OR IGNORE INTO revenue_days (project_id, day, amount_usd, note, updated_at)
     VALUES (?, ?, ?, 'Chuyển từ tổng tuần (v0.2.0)', ?)`
  )
  for (const row of legacyRows) {
    insertDay.run(String(row.id), monday, Number(row.revenue_usd), now)
  }

  const targetCount = database.prepare('SELECT COUNT(*) AS c FROM revenue_week_targets').get() as
    | { c: number }
    | undefined
  if (Number(targetCount?.c ?? 0) === 0) {
    const latest = database
      .prepare(
        `SELECT target_value FROM dashboard_targets
         WHERE is_done = 0 AND target_value IS NOT NULL AND target_value > 0
         ORDER BY updated_at DESC, id DESC LIMIT 1`
      )
      .get() as { target_value: number } | undefined
    if (latest) {
      database
        .prepare('INSERT OR IGNORE INTO revenue_week_targets (week_start, target_usd, updated_at) VALUES (?, ?, ?)')
        .run(monday, Number(latest.target_value), now)
    }
  }
}

/**
 * v5: `revenue_days` là nguồn chính cho MỌI tuần. Dọn dòng snapshot của dự án đã xoá (trừ tổng
 * rồi xoá dòng); tuần đã chốt kiểu cũ chỉ có snapshot thì chép sang một dòng ngày Thứ Hai.
 * Thêm nhật ký sửa dữ liệu cho chế độ toàn quyền.
 */
const SCHEMA_V5 = `
-- Dọn dòng snapshot của dự án đã xoá trước đây: trừ khỏi tổng tuần TRƯỚC rồi mới xoá dòng.
UPDATE revenue_weeks SET total_usd = MAX(0, total_usd - COALESCE((SELECT SUM(r.amount_usd)
  FROM revenue_week_rows r WHERE r.week_start = revenue_weeks.week_start
  AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = r.project_id)), 0));
DELETE FROM revenue_week_rows WHERE NOT EXISTS
  (SELECT 1 FROM projects p WHERE p.id = revenue_week_rows.project_id);

INSERT INTO revenue_days (project_id, day, amount_usd, note, updated_at)
SELECT r.project_id, r.week_start, r.amount_usd, 'Chuyển từ tuần đã chốt', strftime('%Y-%m-%dT%H:%M:%fZ','now')
FROM revenue_week_rows r
JOIN projects p ON p.id = r.project_id
WHERE r.amount_usd > 0 AND NOT EXISTS (
  SELECT 1 FROM revenue_days d
  WHERE d.project_id = r.project_id AND d.day >= r.week_start AND d.day <= date(r.week_start, '+6 day')
);

CREATE TABLE IF NOT EXISTS data_edit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  edited_at TEXT NOT NULL,
  table_name TEXT NOT NULL,
  row_key TEXT NOT NULL,
  old_value TEXT,
  new_value TEXT
);
`

/**
 * v6: Phân loại dòng Lịch sử hoạt động theo hạng mục dự án.
 * Dòng cũ giữ `category = NULL` (không backfill, không đoán theo nội dung);
 * chỉ dòng mới/sửa mới từ giao diện mới mới có giá trị khác NULL.
 */
const SCHEMA_V6 = `
ALTER TABLE activity_logs ADD COLUMN category TEXT CHECK (category IN ('event_mmo','airdrop','ai_work'));
`

interface Migration {
  version: number
  sql: string
  /** Tắt khóa ngoại TRƯỚC khi BEGIN (PRAGMA foreign_keys không có tác dụng trong transaction). */
  foreignKeysOff?: boolean
  /** Chạy trong cùng transaction, sau khi exec `sql` (chuyển đổi dữ liệu cần JS). */
  apply?: (database: DatabaseSync) => void
  /** Kiểm tra `PRAGMA foreign_key_check` sau apply; còn vi phạm thì rollback. */
  checkForeignKeys?: boolean
}

const MIGRATIONS: readonly Migration[] = [
  { version: 1, sql: SCHEMA_V1 },
  { version: 2, sql: SCHEMA_V2 },
  { version: 3, sql: SCHEMA_V3, foreignKeysOff: true },
  { version: 4, sql: SCHEMA_V4, apply: convertV3ToV4, checkForeignKeys: true },
  { version: 5, sql: SCHEMA_V5, checkForeignKeys: true },
  { version: 6, sql: SCHEMA_V6 }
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
        migration.apply?.(database)
        if (foreignKeysOff || migration.checkForeignKeys === true) {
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
