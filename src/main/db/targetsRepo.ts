import type { DashboardTarget } from '@shared/types'
import { getDatabase } from './connection'

interface TargetRow {
  id: number
  title: string
  target_value: number | null
  current_value: number | null
  unit: string
  is_done: number
  sort_order: number
  created_at: string
  updated_at: string
}

function mapRow(row: TargetRow): DashboardTarget {
  return {
    id: Number(row.id),
    title: row.title,
    targetValue: row.target_value === null ? null : Number(row.target_value),
    currentValue: row.current_value === null ? null : Number(row.current_value),
    unit: row.unit,
    isDone: Number(row.is_done) !== 0,
    sortOrder: Number(row.sort_order),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

const COLUMNS = 'id, title, target_value, current_value, unit, is_done, sort_order, created_at, updated_at'

/** Sắp xếp theo `sort_order`, rồi mới tạo nhất trước. */
export function listTargets(): DashboardTarget[] {
  const rows = getDatabase()
    .prepare(`SELECT ${COLUMNS} FROM dashboard_targets ORDER BY sort_order ASC, created_at DESC, id DESC`)
    .all()
  return (rows as unknown as TargetRow[]).map(mapRow)
}

export function getTarget(id: number): DashboardTarget | null {
  const row = getDatabase().prepare(`SELECT ${COLUMNS} FROM dashboard_targets WHERE id = ?`).get(id)
  return row ? mapRow(row as unknown as TargetRow) : null
}

export interface TargetFields {
  title: string
  targetValue: number | null
  currentValue: number | null
  unit: string
  isDone: boolean
  sortOrder: number
}

export function insertTarget(fields: TargetFields, now: string): number {
  const result = getDatabase()
    .prepare(
      `INSERT INTO dashboard_targets (title, target_value, current_value, unit, is_done, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(fields.title, fields.targetValue, fields.currentValue, fields.unit, fields.isDone ? 1 : 0, fields.sortOrder, now, now)
  return Number(result.lastInsertRowid)
}

export function updateTarget(id: number, fields: TargetFields, updatedAt: string): boolean {
  const result = getDatabase()
    .prepare(
      `UPDATE dashboard_targets SET title = ?, target_value = ?, current_value = ?, unit = ?, is_done = ?, sort_order = ?, updated_at = ?
       WHERE id = ?`
    )
    .run(fields.title, fields.targetValue, fields.currentValue, fields.unit, fields.isDone ? 1 : 0, fields.sortOrder, updatedAt, id)
  return Number(result.changes) > 0
}

export function deleteTarget(id: number): boolean {
  const result = getDatabase().prepare('DELETE FROM dashboard_targets WHERE id = ?').run(id)
  return Number(result.changes) > 0
}
