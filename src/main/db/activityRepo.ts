import type { ActivityLogEntry } from '@shared/types'
import { getDatabase } from './connection'

/** Truy vấn bảng `activity_logs` (lịch sử hoạt động trên Dashboard, đợt D). */

interface ActivityRow {
  id: string
  content: string
  amount_usd: number | null
  created_at: string
  updated_at: string
}

function mapRow(row: ActivityRow): ActivityLogEntry {
  return {
    id: row.id,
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
      'SELECT id, content, amount_usd, created_at, updated_at FROM activity_logs ORDER BY created_at DESC, rowid DESC LIMIT ?'
    )
    .all(limit) as unknown as ActivityRow[]
  return rows.map(mapRow)
}

export function getActivity(id: string): ActivityLogEntry | null {
  const row = getDatabase()
    .prepare('SELECT id, content, amount_usd, created_at, updated_at FROM activity_logs WHERE id = ?')
    .get(id) as unknown as ActivityRow | undefined
  return row ? mapRow(row) : null
}

export interface ActivityFields {
  content: string
  amountUsd: number | null
}

export function insertActivity(id: string, fields: ActivityFields, now: string): void {
  getDatabase()
    .prepare('INSERT INTO activity_logs (id, content, amount_usd, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
    .run(id, fields.content, fields.amountUsd, now, now)
}

export function updateActivity(id: string, fields: ActivityFields, updatedAt: string): boolean {
  const result = getDatabase()
    .prepare('UPDATE activity_logs SET content = ?, amount_usd = ?, updated_at = ? WHERE id = ?')
    .run(fields.content, fields.amountUsd, updatedAt, id)
  return Number(result.changes) > 0
}

export function deleteActivity(id: string): boolean {
  const result = getDatabase().prepare('DELETE FROM activity_logs WHERE id = ?').run(id)
  return Number(result.changes) > 0
}
