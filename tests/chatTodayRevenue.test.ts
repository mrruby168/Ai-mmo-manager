import { afterAll, describe, expect, it } from 'vitest'
import { closeDatabase, openDatabase } from '../src/main/db/connection'
import { upsertDay } from '../src/main/db/revenueDayRepo'
import { getChatTools } from '../src/main/ai/tools'
import { createProject } from '../src/main/services/projectService'
import { formatTodayRevenueReport, getTodayRevenueReport } from '../src/main/services/revenueWeekService'
import { addDays, todayGmt7 } from '../src/shared/week'

openDatabase(':memory:')

afterAll(() => {
  closeDatabase()
})

const today = todayGmt7()
const ddMMyyyy = `${today.slice(8, 10)}/${today.slice(5, 7)}/${today.slice(0, 4)}`

function seed(name: string, day: string, amountUsd: number): void {
  const project = createProject({ category: 'event_mmo', name })
  upsertDay(project.id, day, amountUsd, '', '2026-11-06T00:00:00.000Z')
}

describe('get_today_revenue_report (đợt D, code tính)', () => {
  it('chỉ lấy doanh thu hôm nay > 0, sắp giảm dần và tính tổng', () => {
    seed('Alpha Hôm Nay', today, 33)
    seed('Beta Hôm Nay', today, 12)
    seed('Gamma Hôm Qua', addDays(today, -1), 99)
    seed('Delta Không Doanh Thu', today, 0)

    const report = getTodayRevenueReport()
    expect(report.day).toBe(today)
    expect(report.items).toEqual([
      { projectName: 'Alpha Hôm Nay', amountUsd: 33 },
      { projectName: 'Beta Hôm Nay', amountUsd: 12 }
    ])
    expect(report.totalUsd).toBe(45)
  })

  it('định dạng đúng mẫu: tiêu đề ngày, dấu •, dòng Tổng căn cột', () => {
    const text = formatTodayRevenueReport({
      day: today,
      totalUsd: 45,
      items: [
        { projectName: 'Alpha', amountUsd: 33 },
        { projectName: 'Beta', amountUsd: 12 }
      ]
    })
    const lines = text.split('\n')
    expect(lines[0]).toBe(`📊 Doanh thu ngày ${ddMMyyyy} – các hạng mục`)
    expect(lines[1]).toMatch(/^• Alpha\s+\$33\.00$/)
    expect(lines[2]).toMatch(/^• Beta\s+\$12\.00$/)
    expect(lines[3]).toMatch(/^Tổng\s+\$45\.00$/)
    // Cột số tiền thẳng hàng: vị trí bắt đầu "$" ở mọi dòng dữ liệu trùng nhau.
    const amountIndexes = lines.slice(1).map((line) => line.indexOf('$'))
    expect(new Set(amountIndexes).size).toBe(1)
  })

  it('không có hạng mục nào hôm nay thì trả đúng câu cố định', () => {
    expect(formatTodayRevenueReport({ day: today, totalUsd: 0, items: [] })).toBe(
      `📊 Hôm nay (${ddMMyyyy}) chưa có doanh thu nào được ghi.`
    )
  })

  it('tool get_today_revenue_report trả nguyên văn khối báo cáo', async () => {
    const tool = getChatTools().find((entry) => entry.name === 'get_today_revenue_report')
    expect(tool).toBeDefined()
    const text = await tool!.handler({}, { signal: new AbortController().signal })
    expect(String(text)).toContain('Alpha Hôm Nay')
    expect(String(text)).toContain('$45.00')
  })
})
