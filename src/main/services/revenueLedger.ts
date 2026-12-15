import { PROJECT_CATEGORIES } from '@shared/constants'
import type { ProjectCategory } from '@shared/constants'
import { weekEndOf } from '@shared/week'
import { getDatabase } from '../db/connection'
import { listProjectWeekSums } from '../db/revenueDayRepo'

/**
 * Quy tắc doanh thu dùng chung cho mọi màn hình (đợt fix chốt 2):
 *   doanh thu tuần = tổng `revenue_days` của các hạng mục còn tồn tại
 *                  + max(0, total_usd snapshot − tổng mọi dòng snapshot)  (dữ liệu cũ không gắn hạng mục)
 * Snapshot của hạng mục còn tồn tại KHÔNG được cộng (số của chúng lấy từ `revenue_days`).
 * Khi xoá hạng mục, cả dòng ngày lẫn dòng snapshot của nó đều bị xoá nên doanh thu đó biến mất khỏi mọi tổng.
 */

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

const UNATTRIBUTED_SQL = `MAX(0, w.total_usd - COALESCE(
  (SELECT SUM(r.amount_usd) FROM revenue_week_rows r WHERE r.week_start = w.week_start), 0))`

/** Phần của tuần đã chốt không gắn với hạng mục nào (chỉ có ở dữ liệu cũ). */
export function unattributedOfWeek(weekStart: string): number {
  const row = getDatabase()
    .prepare(`SELECT ${UNATTRIBUTED_SQL} AS total FROM revenue_weeks w WHERE w.week_start = ?`)
    .get(weekStart)
  return round2(Number(row?.total ?? 0))
}

function scalar(sql: string, ...params: string[]): number {
  return Number(getDatabase().prepare(sql).get(...params)?.total ?? 0)
}

export function weekTotal(weekStart: string): number {
  const days = scalar(
    'SELECT COALESCE(SUM(amount_usd), 0) AS total FROM revenue_days WHERE day >= ? AND day <= ?',
    weekStart,
    weekEndOf(weekStart)
  )
  return round2(days + unattributedOfWeek(weekStart))
}

/** Cộng dồn chung đến hết tuần `weekStart`. */
export function cumulativeTotalUpTo(weekStart: string): number {
  const days = scalar('SELECT COALESCE(SUM(amount_usd), 0) AS total FROM revenue_days WHERE day <= ?', weekEndOf(weekStart))
  const unattributed = scalar(
    `SELECT COALESCE(SUM(${UNATTRIBUTED_SQL}), 0) AS total FROM revenue_weeks w WHERE w.week_start <= ?`,
    weekStart
  )
  return round2(days + unattributed)
}

/** Cộng dồn doanh thu theo ngày của một hạng mục đến hết tuần `weekStart`. */
export function projectCumulativeUpTo(projectId: string, weekStart: string): number {
  return round2(
    scalar(
      'SELECT COALESCE(SUM(amount_usd), 0) AS total FROM revenue_days WHERE project_id = ? AND day <= ?',
      projectId,
      weekEndOf(weekStart)
    )
  )
}

export function categoryWeekTotals(weekStart: string): Map<ProjectCategory, number> {
  const totals = new Map<ProjectCategory, number>(PROJECT_CATEGORIES.map((category) => [category, 0]))
  for (const row of listProjectWeekSums(weekStart)) {
    totals.set(row.category, round2((totals.get(row.category) ?? 0) + row.totalUsd))
  }
  return totals
}
