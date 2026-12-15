import { afterAll, describe, expect, it } from 'vitest'
import { closeDatabase, openDatabase, withTransaction } from '../src/main/db/connection'
import { upsertDay } from '../src/main/db/revenueDayRepo'
import { insertClosedWeek } from '../src/main/db/revenueWeekRepo'
import { getDashboardSummary } from '../src/main/services/dashboardService'
import { createProject, deleteProjectById, getDeletionImpact } from '../src/main/services/projectService'
import { getWeekView } from '../src/main/services/revenueWeekService'
import { addDays, weekStartOf } from '../src/shared/week'

openDatabase(':memory:')
afterAll(() => closeDatabase())

const current = weekStartOf(new Date())
const last = addDays(current, -7)
const older = addDays(current, -14)
const seed = (id: string, day: string, amount: number): void => upsertDay(id, day, amount, '', 'x')
const chart = (week: string): number | undefined =>
  getDashboardSummary().weeks.find((item) => item.weekStart === week)?.totalUsd

describe('quy tắc doanh thu dùng chung', () => {
  const keep = createProject({ category: 'airdrop', name: 'Keep' }).id
  const gone = createProject({ category: 'ai_work', name: 'Gone' }).id

  it('sửa ngày của tuần đã chốt: biểu đồ, tuần trước, bảng tuần và cộng dồn cùng một số', () => {
    seed(keep, last, 100)
    withTransaction(() =>
      insertClosedWeek(last, addDays(last, 6), 100, 'x', [{ projectId: keep, projectName: 'Keep', category: 'airdrop', amountUsd: 100 }], null)
    )
    seed(keep, last, 900)
    expect(chart(last)).toBe(900)
    expect(getDashboardSummary().week.lastWeekTotalUsd).toBe(900)
    expect(getWeekView(last)).toMatchObject({ totalUsd: 900, cumulativeUsd: 900 })
  })

  it('xoá hạng mục: xoá luôn doanh thu mọi tuần; impact khớp đúng mức giảm sau khi xoá', () => {
    seed(gone, last, 50)
    seed(gone, older, 30)
    seed(gone, current, 7)
    expect([chart(older), chart(last), chart(current)]).toEqual([30, 950, 7])
    const impact = getDeletionImpact(gone)
    expect(impact).toEqual({ currentWeekUsd: 7, pastWeeksUsd: 80, totalUsd: 87 })
    const cumulativeBefore = getWeekView(current).cumulativeUsd

    deleteProjectById(gone)

    expect([chart(older), chart(last), chart(current)]).toEqual([0, 900, 0])
    expect(getWeekView(last).rows.some((row) => row.projectId === gone)).toBe(false)
    expect(getWeekView(current).cumulativeUsd).toBe(cumulativeBefore - impact.totalUsd)
  })

  it('phần snapshot cũ không gắn hạng mục vẫn được tính', () => {
    const legacy = addDays(current, -28)
    withTransaction(() => insertClosedWeek(legacy, addDays(legacy, 6), 40, 'x', [], null))
    expect(chart(legacy)).toBe(40)
    expect(getWeekView(legacy).rows).toMatchObject([{ kind: 'unattributed', amountUsd: 40 }])
  })
})
