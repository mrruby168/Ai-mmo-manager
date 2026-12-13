import { afterAll, describe, expect, it } from 'vitest'
import { closeDatabase, openDatabase, withTransaction } from '../src/main/db/connection'
import { upsertDay } from '../src/main/db/revenueDayRepo'
import { insertClosedWeek } from '../src/main/db/revenueWeekRepo'
import { DASHBOARD_CHART_WEEKS, getDashboardSummary } from '../src/main/services/dashboardService'
import { createProject } from '../src/main/services/projectService'
import { setWeekTarget } from '../src/main/services/revenueWeekService'
import { addDays, todayGmt7, weekStartOf } from '../src/shared/week'

openDatabase(':memory:')

afterAll(() => {
  closeDatabase()
})

const today = todayGmt7()
const yesterday = addDays(today, -1)
const currentWeek = weekStartOf(today)
const lastWeek = addDays(currentWeek, -7)

function seedDay(projectId: string, day: string, amountUsd: number): void {
  upsertDay(projectId, day, amountUsd, '', '2026-11-06T00:00:00.000Z')
}

describe('dashboard summary (đợt D)', () => {
  it('tổng hôm nay/hôm qua/tuần này từ revenue_days; tuần trước ưu tiên snapshot đã chốt', () => {
    const sales = createProject({ category: 'event_mmo', name: 'Sales Summary' }).id
    seedDay(sales, today, 30)
    seedDay(sales, yesterday, 10)
    // Tuần trước đã chốt với tổng snapshot 999 (khác tổng ngày) — summary phải lấy snapshot.
    withTransaction(() => {
      insertClosedWeek(lastWeek, addDays(lastWeek, 6), 999, '2026-01-01T00:00:00.000Z', [], null)
    })

    const summary = getDashboardSummary()

    expect(summary.today.totalUsd).toBe(30)
    expect(summary.today.yesterdayTotalUsd).toBe(10)
    expect(summary.week.weekStart).toBe(currentWeek)
    const expectedWeekTotal = [today, yesterday]
      .filter((day) => weekStartOf(day) === currentWeek)
      .reduce((sum, day) => sum + (day === today ? 30 : 10), 0)
    expect(summary.week.totalUsd).toBe(expectedWeekTotal)
    expect(summary.week.lastWeekTotalUsd).toBe(999)
    expect(summary.week.targetUsd).toBeNull()
  })

  it('tám tuần gần nhất đúng thứ tự cũ → mới với tuần hiện tại ở cuối, tuần trống = 0', () => {
    expect(DASHBOARD_CHART_WEEKS).toBe(8)
    const summary = getDashboardSummary()
    expect(summary.weeks).toHaveLength(8)
    expect(summary.weeks[7]).toMatchObject({ weekStart: currentWeek, isCurrent: true })
    expect(summary.weeks[0]?.weekStart).toBe(addDays(currentWeek, -49))
    expect(summary.weeks[6]).toMatchObject({ weekStart: lastWeek, closed: true, totalUsd: 999 })
    expect(summary.weeks[0]?.totalUsd).toBe(0)
    const starts = summary.weeks.map((week) => week.weekStart)
    expect(starts).toEqual([...starts].sort())
  })

  it('tỷ trọng 3 mảng cộng đúng tổng tuần và phần trăm', () => {
    const mmo = createProject({ category: 'airdrop', name: 'MMO Summary' }).id
    // Sales đã có 30 hôm nay + 10 hôm qua (tuỳ hôm qua có cùng tuần hiện tại hay không).
    seedDay(mmo, currentWeek, 20)

    const summary = getDashboardSummary()
    const byCategory = new Map(summary.shares.map((share) => [share.category, share]))
    expect(byCategory.get('event_mmo')?.totalUsd).toBe(summary.week.totalUsd - 20)
    expect(byCategory.get('airdrop')?.totalUsd).toBe(20)
    expect(byCategory.get('ai_work')?.totalUsd).toBe(0)
    expect(summary.shares.reduce((sum, share) => sum + share.totalUsd, 0)).toBe(summary.week.totalUsd)
    expect(summary.shares.reduce((sum, share) => sum + share.percent, 0)).toBeCloseTo(100, 5)
  })

  it('mục tiêu tuần kế thừa vào summary', () => {
    setWeekTarget(currentWeek, 200)
    expect(getDashboardSummary().week.targetUsd).toBe(200)
  })
})
