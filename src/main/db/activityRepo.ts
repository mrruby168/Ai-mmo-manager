import type { ProjectCategory } from '@shared/constants'
import type { ActivityLogEntry } from '@shared/types'
import { getDatabase } from './connection'

/** Truy vấn bảng `activity_logs` (lịch sử hoạt động trên Dashboard). */

interface ActivityRow {
  id: string
  category: ProjectCategory | null
  content: string
  amount_usd: number | null
  created_at: string
  updated_at: string
}

function mapRow(row: ActivityRow): ActivityLogEntry {
  return {
    id: row.id,
    category: row.category ?? null,
    content: row.content,
    amountUsd: row.amount_usd === null ? null : Number(row.amount_usd),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

/** Mới nhất trước. */
export function listActivities(limit: number): ActivityLogEntry[] {
  const rows = getDatabase()
    .prepare(
      'SELECT id, category, content, amount_usd, created_at, updated_at FROM activity_logs ORDER BY created_at DESC, rowid DESC LIMIT ?'
    )
    .all(limit) as unknown as ActivityRow[]
  return rows.map(mapRow)
}

export function getActivity(id: string): ActivityLogEntry | null {
  const row = getDatabase()
    .prepare('SELECT id, category, content, amount_usd, created_at, updated_at FROM activity_logs WHERE id = ?')
    .get(id) as unknown as ActivityRow | undefined
  return row ? mapRow(row) : null
}

export interface ActivityFields {
  category: ProjectCategory | null
  content: string
  amountUsd: number | null
  createdAt?: string
}

export function insertActivity(id: string, fields: ActivityFields, now: string): void {
  getDatabase()
    .prepare(
      'INSERT INTO activity_logs (id, category, content, amount_usd, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(id, fields.category, fields.content, fields.amountUsd, fields.createdAt ?? now, now)
}

export function updateActivity(id: string, fields: ActivityFields, updatedAt: string): boolean {
  const createdAt = fields.createdAt
  const result = createdAt
    ? getDatabase()
        .prepare(
          'UPDATE activity_logs SET category = ?, content = ?, amount_usd = ?, created_at = ?, updated_at = ? WHERE id = ?'
        )
        .run(fields.category, fields.content, fields.amountUsd, createdAt, updatedAt, id)
    : getDatabase()
        .prepare('UPDATE activity_logs SET category = ?, content = ?, amount_usd = ?, updated_at = ? WHERE id = ?')
        .run(fields.category, fields.content, fields.amountUsd, updatedAt, id)
  return Number(result.changes) > 0
}

export function deleteActivity(id: string): boolean {
  const result = getDatabase().prepare('DELETE FROM activity_logs WHERE id = ?').run(id)
  return Number(result.changes) > 0
}
