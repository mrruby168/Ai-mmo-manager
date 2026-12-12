import { dueWeekToClose, weekEndOf, weekStartOf } from '@shared/week'
import type { RevenueWeekSummary, RevenueWeekView } from '@shared/types'
import { withTransaction } from '../db/connection'
import { listProjects } from '../db/projectsRepo'
import {
  REVENUE_LAST_CLOSED_WEEK_KEY,
  getClosedWeek,
  getMetaValue,
  insertClosedWeek,
  listClosedWeeks,
  listCurrentRevenueProjects,
  listWeekRows,
  resetAllRevenue,
  setMetaValue,
  sumClosedForProject,
  sumClosedTotals,
  sumCurrentRevenue
} from '../db/revenueWeekRepo'

/**
 * Chốt tuần doanh thu đến hạn, toàn bộ trong một transaction:
 * chụp ảnh các hạng mục có doanh thu → reset `revenue_usd` về 0 → ghi mốc đã chốt.
 * Chạy lại không chốt hai lần (mốc `revenue_last_closed_week` + khóa chính `week_start`).
 * Lần chạy đầu sau nâng cấp chỉ ghi mốc, không chốt (tránh chốt tuần chưa có dữ liệu).
 * Bỏ lỡ nhiều tuần: chỉ chốt một bản ghi mang nhãn tuần đến hạn gần nhất.
 */
export function closeDueWeeks(now: Date = new Date()): { closed: string | null } {
  const due = dueWeekToClose(now)
  return withTransaction(() => {
    const last = getMetaValue(REVENUE_LAST_CLOSED_WEEK_KEY)
    if (last === null) {
      setMetaValue(REVENUE_LAST_CLOSED_WEEK_KEY, due)
      return { closed: null }
    }
    if (last >= due) {
      return { closed: null }
    }
    const rows = listCurrentRevenueProjects()
    const totalUsd = rows.reduce((sum, row) => sum + row.revenueUsd, 0)
    insertClosedWeek(
      due,
      weekEndOf(due),
      totalUsd,
      now.toISOString(),
      rows.map((row) => ({
        projectId: row.id,
        projectName: row.name,
        category: row.category,
        amountUsd: row.revenueUsd
      }))
    )
    resetAllRevenue()
    setMetaValue(REVENUE_LAST_CLOSED_WEEK_KEY, due)
    return { closed: due }
  })
}

export function listWeeks(limit = 52): RevenueWeekSummary[] {
  const safeLimit = Math.min(Math.max(1, Math.floor(limit) || 52), 520)
  return listClosedWeeks(safeLimit)
}

export function getWeekView(weekStart?: string, includeZero = false): RevenueWeekView {
  const currentStart = weekStartOf(new Date())
  const start = weekStart ?? currentStart

  if (start === currentStart) {
    const current = listCurrentRevenueProjects()
    const rows = current.map((row) => ({
      projectId: row.id,
      projectName: row.name,
      category: row.category,
      amountUsd: row.revenueUsd,
      cumulativeUsd: sumClosedForProject(row.id) + row.revenueUsd
    }))
    if (includeZero) {
      const included = new Set(rows.map((row) => row.projectId))
      for (const project of listProjects()) {
        if (project.revenueUsd === 0 && !included.has(project.id)) {
          rows.push({
            projectId: project.id,
            projectName: project.name,
            category: project.category,
            amountUsd: 0,
            cumulativeUsd: sumClosedForProject(project.id)
          })
        }
      }
      rows.sort((a, b) => a.projectName.localeCompare(b.projectName, 'vi'))
    }
    const totalUsd = sumCurrentRevenue()
    return {
      weekStart: start,
      weekEnd: weekEndOf(start),
      isCurrent: true,
      rows,
      totalUsd,
      cumulativeUsd: sumClosedTotals() + totalUsd
    }
  }

  const week = getClosedWeek(start)
  const rows = listWeekRows(start).map((row) => ({
    projectId: row.projectId,
    projectName: row.projectName,
    category: row.category,
    amountUsd: row.amountUsd,
    cumulativeUsd: sumClosedForProject(row.projectId, start)
  }))
  return {
    weekStart: start,
    weekEnd: weekEndOf(start),
    isCurrent: false,
    rows,
    totalUsd: week?.totalUsd ?? 0,
    cumulativeUsd: sumClosedTotals(start)
  }
}
