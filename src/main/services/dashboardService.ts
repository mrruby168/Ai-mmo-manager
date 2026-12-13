import { PROJECT_CATEGORIES } from '@shared/constants'
import type { DashboardSummary } from '@shared/types'
import { addDays, todayGmt7, weekEndOf, weekStartOf } from '@shared/week'
import { listActivities } from '../db/activityRepo'
import { getInheritedWeekTarget, listCategoryWeekSums, sumDay, sumWeekTotal } from '../db/revenueDayRepo'
import { getClosedWeek } from '../db/revenueWeekRepo'

/** Số tuần hiển thị trên biểu đồ Dashboard (gần 2 tháng, gồm tuần hiện tại). */
export const DASHBOARD_CHART_WEEKS = 8

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

/**
 * Tổng hợp mọi số liệu Dashboard (đợt D) ở main process để UI gọi một lần.
 * Tuần đã chốt đọc từ snapshot (`revenue_weeks`); tuần chưa chốt cộng từ `revenue_days`.
 */
export function getDashboardSummary(now: Date = new Date()): DashboardSummary {
  const today = todayGmt7(now)
  const yesterday = addDays(today, -1)
  const currentStart = weekStartOf(now)
  const lastStart = addDays(currentStart, -7)

  const weekTotal = sumWeekTotal(currentStart)
  const lastWeekClosed = getClosedWeek(lastStart)
  const lastWeekTotal = lastWeekClosed?.totalUsd ?? sumWeekTotal(lastStart)

  const weeks = Array.from({ length: DASHBOARD_CHART_WEEKS }, (_, index) => {
    const offset = DASHBOARD_CHART_WEEKS - 1 - index
    const start = addDays(currentStart, -7 * offset)
    const closed = getClosedWeek(start)
    return {
      weekStart: start,
      totalUsd: closed?.totalUsd ?? sumWeekTotal(start),
      closed: closed !== null,
      isCurrent: offset === 0
    }
  })

  const sums = new Map(listCategoryWeekSums(currentStart).map((row) => [row.category, row.totalUsd]))
  const sharesTotal = PROJECT_CATEGORIES.reduce((sum, category) => sum + (sums.get(category) ?? 0), 0)
  const shares = PROJECT_CATEGORIES.map((category) => {
    const totalUsd = sums.get(category) ?? 0
    return {
      category,
      totalUsd,
      percent: sharesTotal > 0 ? round1((totalUsd / sharesTotal) * 100) : 0
    }
  })

  return {
    today: {
      totalUsd: sumDay(today),
      yesterdayTotalUsd: sumDay(yesterday)
    },
    week: {
      weekStart: currentStart,
      weekEnd: weekEndOf(currentStart),
      totalUsd: weekTotal,
      lastWeekTotalUsd: lastWeekTotal,
      targetUsd: getInheritedWeekTarget(currentStart)?.targetUsd ?? null
    },
    weeks,
    shares,
    activities: listActivities(50)
  }
}
