import { DatabaseSync } from 'node:sqlite'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { closeDatabase, openDatabase } from '../src/main/db/connection'
import { createProject } from '../src/main/services/projectService'
import { weekStartOf } from '../src/shared/week'

const dir = mkdtempSync(join(tmpdir(), 'mmo-migration-'))
const dbPath = join(dir, 'legacy.db')

afterAll(() => {
  closeDatabase()
  rmSync(dir, { recursive: true, force: true })
})

/** Schema v1 đầy đủ (đối chiếu SCHEMA_V1 trong migrations.ts) + dữ liệu mẫu. */
const SCHEMA_V1_FOR_TEST = `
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

const PROJECT_INSERT = `
INSERT INTO projects (
  id, category, name, name_key, domain_key, website, socials_json, task_summary, how_to_join,
  start_date, end_date, cost_type, cost_amount_usd, status, verification, sources_json, logo_path,
  notes, origin, row_version, created_at, updated_at
) VALUES (
  'PRJ-001', 'airdrop', 'Alpha', 'alpha', 'alpha.example.com', 'https://alpha.example.com',
  '{"x":"https://x.com/alpha"}', 'Nhiệm vụ A', 'Cách tham gia B',
  '2026-11-01', '2026-12-01', 'paid', 5, 'in_progress', 'verified', '["https://alpha.example.com/docs"]',
  'logos/PRJ-001.png', 'Ghi chú cũ', 'manual', 3, '2026-11-01T00:00:00.000Z', '2026-11-05T00:00:00.000Z'
)`

const REVENUE_INSERT = `
INSERT INTO revenue_entries (
  project_id, project_name_snapshot, reward_kind, reward_symbol, received_amount, received_usd, created_at, updated_at
) VALUES ('PRJ-001', 'Alpha', 'cash', 'USD', 10, 10, '2026-11-05T00:00:00.000Z', '2026-11-05T00:00:00.000Z')`

const NEWS_INSERT = `
INSERT INTO news_items (
  project_id, kind, summary, verification, source_url, source_name,
  published_at, fetched_at, todo_deadline, is_done, dedupe_hash
) VALUES ('PRJ-001', 'important', 'Tin cũ', 'verified', 'https://alpha.example.com/news',
  'Alpha', '2026-11-05T08:00:00.000Z', '2026-11-05T08:05:00.000Z', NULL, 0, 'hash-legacy')`

function createV1Database(path: string): void {
  const database = new DatabaseSync(path)
  database.exec(`
    ${SCHEMA_V1_FOR_TEST}
    ${PROJECT_INSERT};
    ${REVENUE_INSERT};
    ${NEWS_INSERT};
    PRAGMA user_version = 1;
  `)
  database.close()
}

function createV2Database(path: string): void {
  const database = new DatabaseSync(path)
  database.exec(`
    ${SCHEMA_V1_FOR_TEST}
    ALTER TABLE news_items ADD COLUMN milestone_kind TEXT
      CHECK(milestone_kind IN ('end','snapshot','claim','whitelist','tge','listing','other'));
    ALTER TABLE news_items ADD COLUMN milestone_date TEXT;
    ${PROJECT_INSERT};
    ${REVENUE_INSERT};
    INSERT INTO news_items (
      project_id, kind, summary, verification, source_url, source_name,
      published_at, fetched_at, todo_deadline, is_done, dedupe_hash, milestone_kind, milestone_date
    ) VALUES ('PRJ-001', 'important', 'Tin cũ', 'verified', 'https://alpha.example.com/news',
      'Alpha', '2026-11-05T08:00:00.000Z', '2026-11-05T08:05:00.000Z', NULL, 0, 'hash-legacy', 'snapshot', '2026-11-20');
    PRAGMA user_version = 2;
  `)
  database.close()
}

function userVersion(database: DatabaseSync): number {
  return Number(database.prepare('PRAGMA user_version').get()?.user_version)
}

describe('migration v1 -> v4 (FIX 1 + v0.2.0 + đợt D)', () => {
  it('adds milestone columns, rebuilds projects to v3, keeps old rows and writes a one-time backup', () => {
    createV1Database(dbPath)

    const database = openDatabase(dbPath)

    expect(userVersion(database)).toBe(6)
    const columns = (
      database.prepare('PRAGMA table_info(news_items)').all() as unknown as Array<{ name: string }>
    ).map((column) => column.name)
    expect(columns).toContain('milestone_kind')
    expect(columns).toContain('milestone_date')

    const row = database.prepare('SELECT summary, milestone_kind, milestone_date FROM news_items').get()
    expect(row?.summary).toBe('Tin cũ')
    expect(row?.milestone_kind).toBeNull()
    expect(row?.milestone_date).toBeNull()

    const backupPath = `${dbPath}.bak-v1`
    expect(existsSync(backupPath)).toBe(true)
    const backup = new DatabaseSync(backupPath)
    expect(userVersion(backup)).toBe(1)
    expect(Number(backup.prepare('SELECT COUNT(*) AS count FROM news_items').get()?.count)).toBe(1)
    backup.close()

    // Mở lại lần nữa không chạy lại migration và không ghi đè bản sao.
    closeDatabase()
    const reopened = openDatabase(dbPath)
    expect(userVersion(reopened)).toBe(6)
    expect(Number(reopened.prepare('SELECT COUNT(*) AS count FROM news_items').get()?.count)).toBe(1)
    expect(Number(reopened.prepare('SELECT COUNT(*) AS count FROM projects').get()?.count)).toBe(1)
  })

  it('creates a fresh database at v4 without a backup file', () => {
    const freshPath = join(dir, 'fresh.db')
    const database = openDatabase(freshPath)

    expect(userVersion(database)).toBe(6)
    expect(existsSync(`${freshPath}.bak-v1`)).toBe(false)
    expect(existsSync(`${freshPath}.bak-v2`)).toBe(false)
    expect(existsSync(`${freshPath}.bak-v3`)).toBe(false)
  })
})

describe('migration v2 -> v4 (v0.2.0 + đợt D)', () => {
  it('rebuilds projects keeping child rows, adds ai_work/steps/revenue columns and backups .bak-v2', () => {
    const path = join(dir, 'v2.db')
    createV2Database(path)
    const before = new DatabaseSync(path)
    expect(userVersion(before)).toBe(2)
    const beforeProject = before.prepare('SELECT * FROM projects WHERE id = ?').get('PRJ-001') as Record<string, unknown>
    before.close()

    const database = openDatabase(path)

    expect(userVersion(database)).toBe(6)
    expect(existsSync(`${path}.bak-v2`)).toBe(true)
    const backup = new DatabaseSync(`${path}.bak-v2`)
    expect(userVersion(backup)).toBe(2)
    backup.close()

    // Mọi trường cũ giữ nguyên.
    const after = database.prepare('SELECT * FROM projects WHERE id = ?').get('PRJ-001') as Record<string, unknown>
    for (const [key, value] of Object.entries(beforeProject)) {
      expect(after[key]).toEqual(value)
    }
    expect(after.platform_info).toBe('')
    expect(after.revenue_usd).toBe(0)

    // Dữ liệu con không bị NULL hoá / xoá (bẫy foreign_keys khi DROP TABLE).
    const revenue = database.prepare('SELECT project_id FROM revenue_entries').get()
    expect(revenue?.project_id).toBe('PRJ-001')
    const news = database.prepare('SELECT summary, milestone_kind, milestone_date FROM news_items').get()
    expect(news?.summary).toBe('Tin cũ')
    expect(news?.milestone_kind).toBe('snapshot')
    expect(news?.milestone_date).toBe('2026-11-20')

    expect(database.prepare('PRAGMA foreign_key_check').all()).toEqual([])

    // Chèn được category ai_work ở bảng đã dựng lại.
    database
      .prepare(
        `INSERT INTO projects (id, category, name, name_key, origin, created_at, updated_at)
         VALUES ('PRJ-002', 'ai_work', 'Việc AI', 'viec ai', 'manual', '2026-11-06T00:00:00.000Z', '2026-11-06T00:00:00.000Z')`
      )
      .run()

    // Cascade xoá dự án vẫn xoá project_steps.
    database
      .prepare(
        `INSERT INTO project_steps (project_id, title, content, created_at, updated_at)
         VALUES ('PRJ-002', 'Bước 1', '', '2026-11-06T00:00:00.000Z', '2026-11-06T00:00:00.000Z')`
      )
      .run()
    database.prepare('DELETE FROM projects WHERE id = ?').run('PRJ-002')
    expect(Number(database.prepare('SELECT COUNT(*) AS c FROM project_steps').get()?.c)).toBe(0)

    // Chạy lại runMigrations (mở lại DB) không đổi gì.
    closeDatabase()
    const reopened = openDatabase(path)
    expect(userVersion(reopened)).toBe(6)
    expect(Number(reopened.prepare('SELECT COUNT(*) AS c FROM projects').get()?.c)).toBe(1)
    expect(reopened.prepare('PRAGMA foreign_key_check').all()).toEqual([])
  })
})

describe('migration v3 -> v4 (đợt D)', () => {
  it('creates revenue_days/week_targets/activity_logs, converts current revenue_usd to Monday, copies latest open target, backups .bak-v3, idempotent', () => {
    const path = join(dir, 'v3tov4.db')
    // DB mới ở v4, rồi "hạ" giả lập về v3 để đưa dữ liệu cũ vào trước khi nâng.
    const seeded = openDatabase(path)
    seeded.exec(`
      DROP TABLE revenue_days;
      DROP TABLE revenue_week_targets;
      DROP TABLE activity_logs;
      ALTER TABLE revenue_weeks DROP COLUMN target_usd;
      PRAGMA user_version = 3;
    `)
    seeded
      .prepare(
        `INSERT INTO projects (id, category, name, name_key, origin, revenue_usd, created_at, updated_at)
         VALUES ('PRJ-900', 'airdrop', 'Delta Legacy', 'delta legacy', 'manual', 42, '2026-11-06T00:00:00.000Z', '2026-11-06T00:00:00.000Z')`
      )
      .run()
    seeded
      .prepare(
        `INSERT INTO dashboard_targets (title, target_value, unit, is_done, created_at, updated_at)
         VALUES ('Mục tiêu tuần', 200, '$', 0, '2026-11-06T00:00:00.000Z', '2026-11-06T00:00:00.000Z')`
      )
      .run()
    closeDatabase()

    const database = openDatabase(path)
    expect(userVersion(database)).toBe(6)
    expect(existsSync(`${path}.bak-v3`)).toBe(true)
    const backup = new DatabaseSync(`${path}.bak-v3`)
    expect(userVersion(backup)).toBe(3)
    backup.close()

    const tables = (
      database.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as unknown as Array<{ name: string }>
    ).map((row) => row.name)
    expect(tables).toEqual(expect.arrayContaining(['revenue_days', 'revenue_week_targets', 'activity_logs']))
    const weekColumns = (
      database.prepare('PRAGMA table_info(revenue_weeks)').all() as unknown as Array<{ name: string }>
    ).map((column) => column.name)
    expect(weekColumns).toContain('target_usd')

    const monday = weekStartOf(new Date())
    const dayRows = database
      .prepare('SELECT day, amount_usd, note FROM revenue_days WHERE project_id = ?')
      .all('PRJ-900') as Array<Record<string, unknown>>
    expect(dayRows).toEqual([{ day: monday, amount_usd: 42, note: 'Chuyển từ tổng tuần (v0.2.0)' }])

    const targets = database
      .prepare('SELECT week_start, target_usd FROM revenue_week_targets')
      .all() as Array<Record<string, unknown>>
    expect(targets).toEqual([{ week_start: monday, target_usd: 200 }])

    expect(Number(database.prepare('SELECT COUNT(*) AS c FROM projects').get()?.c)).toBe(1)
    expect(database.prepare('PRAGMA foreign_key_check').all()).toEqual([])

    // Idempotent: mở lại không nhân đôi dòng chuyển đổi/mục tiêu.
    closeDatabase()
    const reopened = openDatabase(path)
    expect(userVersion(reopened)).toBe(6)
    expect(Number(reopened.prepare('SELECT COUNT(*) AS c FROM revenue_days').get()?.c)).toBe(1)
    expect(Number(reopened.prepare('SELECT COUNT(*) AS c FROM revenue_week_targets').get()?.c)).toBe(1)
  })
})

describe('migration v5', () => {
  it('chép tuần đã chốt chỉ có snapshot sang revenue_days, không tạo trùng', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mmo-v5-'))
    const file = join(dir, 'a.db')
    const database = openDatabase(file)
    const project = createProject({ category: 'airdrop', name: 'Legacy V5' }).id
    database.exec('DROP TABLE data_edit_log; ALTER TABLE activity_logs DROP COLUMN category; PRAGMA user_version = 4')
    database.exec("INSERT INTO revenue_weeks (week_start, week_end, total_usd, closed_at) VALUES ('2026-10-05','2026-10-11',70,'x')")
    database.exec(`INSERT INTO revenue_week_rows VALUES ('2026-10-05','${project}','Legacy V5','airdrop',70)`)
    closeDatabase()
    openDatabase(file)
    closeDatabase()
    const reopened = openDatabase(file)
    const rows = reopened.prepare('SELECT day, amount_usd FROM revenue_days').all()
    expect(rows.map((row) => [row.day, row.amount_usd])).toEqual([['2026-10-05', 70]])
    expect(existsSync(`${file}.bak-v4`)).toBe(true)
    closeDatabase()
    rmSync(dir, { recursive: true, force: true })
  })

  it('dọn dòng snapshot của dự án đã xoá: trừ tổng trước khi xoá dòng, chạy lại không đổi', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mmo-v5-orphan-'))
    const file = join(dir, 'b.db')
    const database = openDatabase(file)
    const keep = createProject({ category: 'airdrop', name: 'Còn Lại V5' }).id
    database.exec('DROP TABLE data_edit_log; ALTER TABLE activity_logs DROP COLUMN category; PRAGMA user_version = 4')
    database.exec(
      "INSERT INTO revenue_weeks (week_start, week_end, total_usd, closed_at) VALUES ('2026-10-05','2026-10-11',109,'x')"
    )
    database.exec(
      `INSERT INTO revenue_week_rows VALUES ('2026-10-05','${keep}','Còn Lại V5','airdrop',7), ('2026-10-05','PRJ-GONE','Đã Xoá','airdrop',102)`
    )
    closeDatabase()

    const migrated = openDatabase(file)
    expect(userVersion(migrated)).toBe(6)
    expect(existsSync(`${file}.bak-v4`)).toBe(true)
    const week = migrated.prepare('SELECT total_usd FROM revenue_weeks WHERE week_start = ?').get('2026-10-05') as {
      total_usd: number
    }
    expect(Number(week.total_usd)).toBe(7)
    const rows = migrated
      .prepare('SELECT project_id, amount_usd FROM revenue_week_rows ORDER BY project_id')
      .all() as Array<Record<string, unknown>>
    expect(rows).toEqual([{ project_id: keep, amount_usd: 7 }])
    expect(migrated.prepare('PRAGMA foreign_key_check').all()).toEqual([])

    closeDatabase()
    const reopened = openDatabase(file)
    const weekAgain = reopened
      .prepare('SELECT total_usd FROM revenue_weeks WHERE week_start = ?')
      .get('2026-10-05') as { total_usd: number }
    expect(Number(weekAgain.total_usd)).toBe(7)
    expect(Number(reopened.prepare('SELECT COUNT(*) AS c FROM revenue_week_rows').get()?.c)).toBe(1)
    closeDatabase()
    rmSync(dir, { recursive: true, force: true })
  })
})

describe('migration v6', () => {
  it('thêm cột category, giữ nguyên dòng cũ (category NULL), CHECK từ chối giá trị lạ, idempotent', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mmo-v6-'))
    const file = join(dir, 'a.db')
    const database = openDatabase(file)
    // Giả lập DB đang ở v5: hạ user_version và bỏ cột category nếu có.
    database.exec('ALTER TABLE activity_logs DROP COLUMN category; PRAGMA user_version = 5')
    database
      .prepare(
        "INSERT INTO activity_logs (id, content, amount_usd, created_at, updated_at) VALUES ('act-old', 'Hoạt động cũ', 12.5, '2026-12-17T10:53:00.000Z', '2026-12-17T10:53:00.000Z')"
      )
      .run()
    closeDatabase()

    const migrated = openDatabase(file)
    expect(userVersion(migrated)).toBe(6)
    expect(existsSync(`${file}.bak-v5`)).toBe(true)
    const backup = new DatabaseSync(`${file}.bak-v5`)
    expect(userVersion(backup)).toBe(5)
    backup.close()

    const row = migrated.prepare('SELECT content, amount_usd, created_at, category FROM activity_logs WHERE id = ?').get('act-old') as {
      content: string
      amount_usd: number
      created_at: string
      category: string | null
    }
    expect(row.content).toBe('Hoạt động cũ')
    expect(Number(row.amount_usd)).toBe(12.5)
    expect(row.created_at).toBe('2026-12-17T10:53:00.000Z')
    expect(row.category).toBeNull()

    expect(() =>
      migrated
        .prepare(
          "INSERT INTO activity_logs (id, content, amount_usd, category, created_at, updated_at) VALUES ('act-bad', 'X', 1, 'bad', '2026-12-17T11:00:00.000Z', '2026-12-17T11:00:00.000Z')"
        )
        .run()
    ).toThrow()

    closeDatabase()
    const reopened = openDatabase(file)
    expect(userVersion(reopened)).toBe(6)
    const again = reopened.prepare('SELECT content, category FROM activity_logs WHERE id = ?').get('act-old') as {
      content: string
      category: string | null
    }
    expect(again.content).toBe('Hoạt động cũ')
    expect(again.category).toBeNull()
    closeDatabase()
    rmSync(dir, { recursive: true, force: true })
  })
})
