import { DatabaseSync } from 'node:sqlite'
import { copyFileSync, existsSync } from 'node:fs'
import { runMigrations } from './migrations'

let database: DatabaseSync | null = null
let databasePath: string | null = null
let transactionDepth = 0

const BACKUP_SUFFIX_BY_VERSION: Record<number, string> = {
  1: '.bak-v1',
  2: '.bak-v2',
  3: '.bak-v3',
  4: '.bak-v4',
  5: '.bak-v5'
}

/**
 * Sao lưu file DB một lần trước khi nâng schema (v1 -> ...: `.bak-v1`, v2 -> v3: `.bak-v2`, v3 -> v4: `.bak-v3`, v4 -> v5: `.bak-v4`, v5 -> v6: `.bak-v5`).
 * Bỏ qua DB trong bộ nhớ và file đã có bản sao.
 */
function backupBeforeMigration(opened: DatabaseSync, path: string): void {
  if (path === ':memory:') {
    return
  }
  const row = opened.prepare('PRAGMA user_version').get()
  const version = row ? Number(row.user_version) : 0
  const suffix = BACKUP_SUFFIX_BY_VERSION[version]
  if (!suffix) {
    return
  }
  const backupPath = `${path}${suffix}`
  if (!existsSync(backupPath)) {
    copyFileSync(path, backupPath)
  }
}

export function openDatabase(path: string): DatabaseSync {
  closeDatabase()
  const opened = new DatabaseSync(path, {
    enableForeignKeyConstraints: true,
    timeout: 5_000
  })
  backupBeforeMigration(opened, path)
  runMigrations(opened)
  database = opened
  databasePath = path
  return opened
}

export function getDatabase(): DatabaseSync {
  if (!database) {
    throw new Error('Database chưa được mở')
  }
  return database
}

export function getDatabasePath(): string | null {
  return databasePath
}

export function closeDatabase(): void {
  if (database) {
    database.close()
    database = null
    databasePath = null
  }
  transactionDepth = 0
}

export function withTransaction<T>(work: () => T): T {
  const db = getDatabase()

  if (transactionDepth > 0) {
    const savepoint = `sp_${transactionDepth}`
    db.exec(`SAVEPOINT ${savepoint}`)
    transactionDepth += 1
    try {
      const result = work()
      db.exec(`RELEASE ${savepoint}`)
      return result
    } catch (error) {
      try {
        db.exec(`ROLLBACK TO ${savepoint}`)
        db.exec(`RELEASE ${savepoint}`)
      } catch {
        // Giữ lỗi gốc nếu rollback cũng lỗi.
      }
      throw error
    } finally {
      transactionDepth -= 1
    }
  }

  db.exec('BEGIN IMMEDIATE')
  transactionDepth = 1
  try {
    const result = work()
    db.exec('COMMIT')
    return result
  } catch (error) {
    try {
      db.exec('ROLLBACK')
    } catch {
      // Giữ lỗi gốc nếu rollback cũng lỗi.
    }
    throw error
  } finally {
    transactionDepth = 0
  }
}
