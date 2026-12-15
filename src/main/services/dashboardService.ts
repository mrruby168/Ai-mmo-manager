import { PROJECT_CATEGORIES } from '@shared/constants'
import type { DashboardSummary } from '@shared/types'
import { addDays, todayGmt7, weekEndOf, weekStartOf } from '@shared/week'
import { listActivities } from '../db/activityRepo'
import { getInheritedWeekTarget, sumDay } from '../db/revenueDayRepo'
import { getClosedWeek } from '../db/revenueWeekRepo'
import { categoryWeekTotals, weekTotal as ledgerWeekTotal } from './revenueLedger'

/** Số tuần hiển thị trên biểu đồ Dashboard (gần 2 tháng, gồm tuần hiện tại). */
export const DASHBOARD_CHART_WEEKS = 8

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

/**
 * Tổng hợp mọi số liệu Dashboard (đợt D) ở main process để UI gọi một lần.
 * Mọi tổng tuần đi qua `revenueLedger` để khớp với tab Doanh thu.
 */
export function getDashboardSummary(now: Date = new Date()): DashboardSummary {
  const today = todayGmt7(now)
  const yesterday = addDays(today, -1)
  const currentStart = weekStartOf(now)
  const lastStart = addDays(currentStart, -7)

  const weekTotal = ledgerWeekTotal(currentStart)
  const lastWeekTotal = ledgerWeekTotal(lastStart)

  const weeks = Array.from({ length: DASHBOARD_CHART_WEEKS }, (_, index) => {
    const offset = DASHBOARD_CHART_WEEKS - 1 - index
    const start = addDays(currentStart, -7 * offset)
    return {
      weekStart: start,
      totalUsd: ledgerWeekTotal(start),
      closed: getClosedWeek(start) !== null,
      isCurrent: offset === 0
    }
  })

  const sums = categoryWeekTotals(currentStart)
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
