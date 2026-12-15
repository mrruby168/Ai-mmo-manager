import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { getDatabase, getDatabasePath } from '../db/connection'

/** Chế độ toàn quyền: chỉ nằm trong bộ nhớ main process, mở lại app là TẮT. */
let enabled = false

export class FullEditError extends Error {
  readonly code = 'FULL_EDIT_OFF'

  constructor(message = 'Cần bật "Toàn quyền sửa dữ liệu" trong Settings → Data Path') {
    super(message)
    this.name = 'FullEditError'
  }
}

export function isFullEdit(): boolean {
  return enabled
}

export function assertFullEdit(): void {
  if (!enabled) {
    throw new FullEditError()
  }
}

/** Sao lưu DB rồi mới bật. Sao lưu lỗi thì ném lỗi và vẫn TẮT. */
export function enableFullEdit(now: Date = new Date()): { backupPath: string | null } {
  const path = getDatabasePath()
  let backupPath: string | null = null
  if (path && path !== ':memory:') {
    const directory = join(dirname(path), 'backups')
    mkdirSync(directory, { recursive: true })
    backupPath = join(directory, `mmo-manager-${now.toISOString().replace(/[:.]/g, '-')}.db`)
    getDatabase().prepare('VACUUM INTO ?').run(backupPath)
  }
  enabled = true
  return { backupPath }
}

export function disableFullEdit(): void {
  enabled = false
}

/** Ghi nhật ký thay đổi (chỉ khi đang bật toàn quyền và giá trị thật sự khác). */
export function logEdit(table: string, key: string, oldValue: unknown, newValue: unknown): void {
  const before = JSON.stringify(oldValue ?? null)
  const after = JSON.stringify(newValue ?? null)
  if (!enabled || before === after) {
    return
  }
  getDatabase()
    .prepare('INSERT INTO data_edit_log (edited_at, table_name, row_key, old_value, new_value) VALUES (?, ?, ?, ?, ?)')
    .run(new Date().toISOString(), table, key, before, after)
}
