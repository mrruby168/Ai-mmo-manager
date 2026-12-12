import type { ProjectCategory } from '@shared/constants'
import type { RevenueWeekSummary } from '@shared/types'
import { getDatabase } from './connection'

export const REVENUE_LAST_CLOSED_WEEK_KEY = 'revenue_last_closed_week'

export function getMetaValue(key: string): string | null {
  const row = getDatabase().prepare('SELECT value FROM meta WHERE key = ?').get(key)
  return row ? String(row.value) : null
}

export function setMetaValue(key: string, value: string): void {
  getDatabase()
    .prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, value)
}

export interface ClosedWeekRowInput {
  projectId: string
  projectName: string
  category: ProjectCategory
  amountUsd: number
}

/**
 * Ghi một tuần đã chốt + ảnh chụp các hạng mục + ảnh chụp mục tiêu của tuần.
 * Gọi bên trong transaction của `closeDueWeeks` để đảm bảo nguyên tử.
 */
export function insertClosedWeek(
  weekStart: string,
  weekEnd: string,
  totalUsd: number,
  closedAt: string,
  rows: ClosedWeekRowInput[],
  targetUsd: number | null
): void {
  const database = getDatabase()
  database
    .prepare('INSERT INTO revenue_weeks (week_start, week_end, total_usd, closed_at, target_usd) VALUES (?, ?, ?, ?, ?)')
    .run(weekStart, weekEnd, totalUsd, closedAt, targetUsd)
  const insertRow = database.prepare(
    'INSERT INTO revenue_week_rows (week_start, project_id, project_name, category, amount_usd) VALUES (?, ?, ?, ?, ?)'
  )
  for (const row of rows) {
    insertRow.run(weekStart, row.projectId, row.projectName, row.category, row.amountUsd)
  }
}

interface WeekSummaryRow {
  week_start: string
  week_end: string
  total_usd: number
  closed_at: string
  target_usd: number | null
}

function mapWeekRow(row: WeekSummaryRow): RevenueWeekSummary {
  return {
    weekStart: row.week_start,
    weekEnd: row.week_end,
    totalUsd: Number(row.total_usd),
    closedAt: row.closed_at,
    targetUsd: row.target_usd === null || row.target_usd === undefined ? null : Number(row.target_usd)
  }
}

/** Tuần đã chốt, mới nhất trước. */
export function listClosedWeeks(limit: number): RevenueWeekSummary[] {
  const rows = getDatabase()
    .prepare(
      'SELECT week_start, week_end, total_usd, closed_at, target_usd FROM revenue_weeks ORDER BY week_start DESC LIMIT ?'
    )
    .all(limit)
  return (rows as unknown as WeekSummaryRow[]).map(mapWeekRow)
}

export function getClosedWeek(weekStart: string): RevenueWeekSummary | null {
  const row = getDatabase()
    .prepare('SELECT week_start, week_end, total_usd, closed_at, target_usd FROM revenue_weeks WHERE week_start = ?')
    .get(weekStart)
  return row ? mapWeekRow(row as unknown as WeekSummaryRow) : null
}

export interface StoredWeekRow {
  projectId: string
  projectName: string
  category: ProjectCategory
  amountUsd: number
}

export function listWeekRows(weekStart: string): StoredWeekRow[] {
  const rows = getDatabase()
    .prepare(
      'SELECT project_id, project_name, category, amount_usd FROM revenue_week_rows WHERE week_start = ? ORDER BY project_name COLLATE NOCASE'
    )
    .all(weekStart) as Array<Record<string, unknown>>
  return rows.map((row) => ({
    projectId: String(row.project_id),
    projectName: String(row.project_name),
    category: row.category as ProjectCategory,
    amountUsd: Number(row.amount_usd)
  }))
}

/** Tổng đã chốt của một hạng mục tính đến tuần `upToWeekStart` (bỏ qua = mọi tuần đã chốt). */
export function sumClosedForProject(projectId: string, upToWeekStart?: string): number {
  const row =
    upToWeekStart === undefined
      ? getDatabase()
          .prepare('SELECT COALESCE(SUM(amount_usd), 0) AS total FROM revenue_week_rows WHERE project_id = ?')
          .get(projectId)
      : getDatabase()
          .prepare('SELECT COALESCE(SUM(amount_usd), 0) AS total FROM revenue_week_rows WHERE project_id = ? AND week_start <= ?')
          .get(projectId, upToWeekStart)
  return Number(row?.total ?? 0)
}

/** Tổng mọi tuần đã chốt tính đến tuần `upToWeekStart` (bỏ qua = mọi tuần đã chốt). */
export function sumClosedTotals(upToWeekStart?: string): number {
  const row =
    upToWeekStart === undefined
      ? getDatabase().prepare('SELECT COALESCE(SUM(total_usd), 0) AS total FROM revenue_weeks').get()
      : getDatabase().prepare('SELECT COALESCE(SUM(total_usd), 0) AS total FROM revenue_weeks WHERE week_start <= ?').get(upToWeekStart)
  return Number(row?.total ?? 0)
}

export function countProjects(): number {
  const row = getDatabase().prepare('SELECT COUNT(*) AS total FROM projects').get()
  return Number(row?.total ?? 0)
}
