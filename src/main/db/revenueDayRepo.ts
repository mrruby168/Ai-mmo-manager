import type { ProjectCategory } from '@shared/constants'
import type { RevenueDayEntry } from '@shared/types'
import { weekDays, weekEndOf } from '@shared/week'
import { getDatabase } from './connection'

/**
 * Truy vấn bảng `revenue_days` + `revenue_week_targets` (migration v4, đợt D).
 * Nguồn sự thật của doanh thu tuần chưa chốt là `revenue_days`; cột
 * `projects.revenue_usd` chỉ còn là trường cũ không được đọc như nguồn nữa.
 */

export interface ProjectWeekSum {
  projectId: string
  projectName: string
  category: ProjectCategory
  totalUsd: number
}

/** Tổng theo ngày của từng hạng mục trong tuần (chỉ hạng mục còn tồn tại, tổng > 0). */
export function listProjectWeekSums(weekStart: string): ProjectWeekSum[] {
  const rows = getDatabase()
    .prepare(
      `SELECT p.id AS project_id, p.name AS project_name, p.category AS category,
              COALESCE(SUM(d.amount_usd), 0) AS total
       FROM projects p
       LEFT JOIN revenue_days d
         ON d.project_id = p.id AND d.day >= ? AND d.day <= ?
       GROUP BY p.id
       HAVING total > 0
       ORDER BY p.name COLLATE NOCASE`
    )
    .all(weekStart, weekEndOf(weekStart)) as Array<Record<string, unknown>>
  return rows.map((row) => ({
    projectId: String(row.project_id),
    projectName: String(row.project_name),
    category: row.category as ProjectCategory,
    totalUsd: Number(row.total)
  }))
}

/** Map projectId → tổng tuần cho các hạng mục có doanh thu > 0 trong tuần. */
export function weekProjectTotals(weekStart: string): Map<string, number> {
  return new Map(listProjectWeekSums(weekStart).map((row) => [row.projectId, row.totalUsd]))
}

/** Tổng doanh thu của một hạng mục trong một tuần. */
export function getProjectWeekTotal(projectId: string, weekStart: string): number {
  const row = getDatabase()
    .prepare(
      'SELECT COALESCE(SUM(amount_usd), 0) AS total FROM revenue_days WHERE project_id = ? AND day >= ? AND day <= ?'
    )
    .get(projectId, weekStart, weekEndOf(weekStart)) as { total?: number } | undefined
  return Number(row?.total ?? 0)
}

export interface TodayProjectSum {
  projectName: string
  amountUsd: number
}

/** Doanh thu của một ngày theo từng hạng mục (> 0), giảm dần theo số tiền. */
export function listTodayProjectSums(day: string): TodayProjectSum[] {
  const rows = getDatabase()
    .prepare(
      `SELECT p.name AS project_name, d.amount_usd AS amount_usd
       FROM revenue_days d
       JOIN projects p ON p.id = d.project_id
       WHERE d.day = ? AND d.amount_usd > 0
       ORDER BY d.amount_usd DESC, p.name COLLATE NOCASE`
    )
    .all(day) as Array<Record<string, unknown>>
  return rows.map((row) => ({
    projectName: String(row.project_name),
    amountUsd: Number(row.amount_usd)
  }))
}

/** Tổng doanh thu mọi hạng mục của một ngày. */
export function sumDay(day: string): number {
  const row = getDatabase()
    .prepare('SELECT COALESCE(SUM(amount_usd), 0) AS total FROM revenue_days WHERE day = ?')
    .get(day) as { total?: number } | undefined
  return Number(row?.total ?? 0)
}

export interface CategoryWeekSum {
  category: ProjectCategory
  totalUsd: number
}

/** Tổng theo ngày của một tuần, gộp theo mảng (category) của hạng mục. */
export function listCategoryWeekSums(weekStart: string): CategoryWeekSum[] {
  const rows = getDatabase()
    .prepare(
      `SELECT p.category AS category, COALESCE(SUM(d.amount_usd), 0) AS total
       FROM projects p
       LEFT JOIN revenue_days d
         ON d.project_id = p.id AND d.day >= ? AND d.day <= ?
       GROUP BY p.category`
    )
    .all(weekStart, weekEndOf(weekStart)) as Array<Record<string, unknown>>
  return rows.map((row) => ({
    category: row.category as ProjectCategory,
    totalUsd: Number(row.total)
  }))
}

/** Tổng doanh thu mọi hạng mục của một tuần (đọc từ ngày). */
export function sumWeekTotal(weekStart: string): number {
  const row = getDatabase()
    .prepare('SELECT COALESCE(SUM(amount_usd), 0) AS total FROM revenue_days WHERE day >= ? AND day <= ?')
    .get(weekStart, weekEndOf(weekStart)) as { total?: number } | undefined
  return Number(row?.total ?? 0)
}

export interface StoredDayRow {
  projectId: string
  day: string
  amountUsd: number
}

/** Mọi dòng ngày có `day <= upToDay` (tuỳ chọn theo một hạng mục), phục vụ tính cộng dồn. */
export function listDaysUpTo(upToDay: string, projectId?: string): StoredDayRow[] {
  const rows = (
    projectId === undefined
      ? getDatabase()
          .prepare('SELECT project_id, day, amount_usd FROM revenue_days WHERE day <= ?')
          .all(upToDay)
      : getDatabase()
          .prepare('SELECT project_id, day, amount_usd FROM revenue_days WHERE project_id = ? AND day <= ?')
          .all(projectId, upToDay)
  ) as Array<Record<string, unknown>>
  return rows.map((row) => ({
    projectId: String(row.project_id),
    day: String(row.day),
    amountUsd: Number(row.amount_usd)
  }))
}

/** Đủ 7 ngày Thứ Hai → Chủ nhật của tuần, ngày không có dòng thì amount 0/note rỗng. */
export function getProjectWeekDays(projectId: string, weekStart: string): RevenueDayEntry[] {
  const rows = getDatabase()
    .prepare('SELECT day, amount_usd, note FROM revenue_days WHERE project_id = ? AND day >= ? AND day <= ?')
    .all(projectId, weekStart, weekEndOf(weekStart)) as Array<Record<string, unknown>>
  const byDay = new Map(rows.map((row) => [String(row.day), row]))
  return weekDays(weekStart).map((day) => {
    const row = byDay.get(day)
    return {
      day,
      amountUsd: row ? Number(row.amount_usd) : 0,
      note: row ? String(row.note ?? '') : ''
    }
  })
}

export function upsertDay(
  projectId: string,
  day: string,
  amountUsd: number,
  note: string,
  updatedAt: string
): void {
  getDatabase()
    .prepare(
      `INSERT INTO revenue_days (project_id, day, amount_usd, note, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(project_id, day) DO UPDATE SET
         amount_usd = excluded.amount_usd,
         note = excluded.note,
         updated_at = excluded.updated_at`
    )
    .run(projectId, day, amountUsd, note, updatedAt)
}

export function deleteDay(projectId: string, day: string): void {
  getDatabase().prepare('DELETE FROM revenue_days WHERE project_id = ? AND day = ?').run(projectId, day)
}

/**
 * Đặt lại tổng tuần theo nghĩa cũ (`revenue_usd` tạm thời ở đợt D):
 * các ngày sau Thứ Hai giữ nguyên, dòng Thứ Hai gánh phần còn lại để tổng tuần bằng `totalUsd`
 * (Thứ Hai = max(0, totalUsd − tổng 6 ngày còn lại)). Trả về tổng tuần thực tế sau khi ghi
 * (có thể lớn hơn `totalUsd` khi 6 ngày còn lại đã vượt quá mức mới).
 */
export function setProjectWeekTotalFromLegacy(
  projectId: string,
  weekStart: string,
  totalUsd: number,
  updatedAt: string
): number {
  const rows = getDatabase()
    .prepare('SELECT COALESCE(SUM(amount_usd), 0) AS total FROM revenue_days WHERE project_id = ? AND day > ? AND day <= ?')
    .get(projectId, weekStart, weekEndOf(weekStart)) as { total?: number } | undefined
  const otherDays = Number(rows?.total ?? 0)
  const mondayAmount = Math.round(Math.max(0, totalUsd - otherDays) * 100) / 100
  if (mondayAmount === 0) {
    deleteDay(projectId, weekStart)
  } else {
    upsertDay(projectId, weekStart, mondayAmount, '', updatedAt)
  }
  return Math.round((otherDays + mondayAmount) * 100) / 100
}

export interface WeekTargetRow {
  weekStart: string
  targetUsd: number
}

/** Dòng mục tiêu đặt trực tiếp cho tuần (không kế thừa). */
export function getWeekTargetRow(weekStart: string): WeekTargetRow | null {
  const row = getDatabase()
    .prepare('SELECT week_start, target_usd FROM revenue_week_targets WHERE week_start = ?')
    .get(weekStart) as Record<string, unknown> | undefined
  return row ? { weekStart: String(row.week_start), targetUsd: Number(row.target_usd) } : null
}

/** Mục tiêu áp dụng cho tuần: dòng có week_start lớn nhất ≤ tuần đang xem (kế thừa). */
export function getInheritedWeekTarget(weekStart: string): WeekTargetRow | null {
  const row = getDatabase()
    .prepare(
      'SELECT week_start, target_usd FROM revenue_week_targets WHERE week_start <= ? ORDER BY week_start DESC LIMIT 1'
    )
    .get(weekStart) as Record<string, unknown> | undefined
  return row ? { weekStart: String(row.week_start), targetUsd: Number(row.target_usd) } : null
}

export function setWeekTargetRow(weekStart: string, targetUsd: number, updatedAt: string): void {
  getDatabase()
    .prepare(
      `INSERT INTO revenue_week_targets (week_start, target_usd, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(week_start) DO UPDATE SET target_usd = excluded.target_usd, updated_at = excluded.updated_at`
    )
    .run(weekStart, targetUsd, updatedAt)
}

export function deleteWeekTargetRow(weekStart: string): void {
  getDatabase().prepare('DELETE FROM revenue_week_targets WHERE week_start = ?').run(weekStart)
}
