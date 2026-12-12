import { afterAll, describe, expect, it } from 'vitest'
import { closeDatabase, getDatabase } from '../src/main/db/connection'
import { openDatabase } from '../src/main/db/connection'
import { getProject } from '../src/main/db/projectsRepo'
import {
  createProject,
  deleteProjectById,
  projectToInput,
  updateProjectById
} from '../src/main/services/projectService'
import { closeDueWeeks, getWeekView, listWeeks } from '../src/main/services/revenueWeekService'
import { addDays, dueWeekToClose, weekStartOf } from '../src/shared/week'

openDatabase(':memory:')

afterAll(() => {
  closeDatabase()
})

// Thứ Hai 23/11/2026 00:30 GMT+7 = 17:30 UTC ngày 22/11. Tuần đến hạn: 16/11.
const NOW0 = new Date('2026-11-22T17:30:00.000Z')
const plusWeeks = (date: Date, weeks: number): Date =>
  new Date(date.getTime() + weeks * 7 * 86_400_000)

function createWithRevenue(name: string, revenueUsd: number): string {
  const project = createProject({ category: 'airdrop', name, revenueUsd })
  return project.id
}

function setRevenue(id: string, revenueUsd: number): void {
  const project = getProject(id)
  if (!project) {
    throw new Error(`thiếu dự án ${id}`)
  }
  updateProjectById(id, { ...projectToInput(project), revenueUsd }, project.rowVersion)
}

function metaLastClosed(): string | null {
  const row = getDatabase()
    .prepare("SELECT value FROM meta WHERE key = 'revenue_last_closed_week'")
    .get()
  return row ? String(row.value) : null
}

describe('revenueWeekService.closeDueWeeks', () => {
  it('lần chạy đầu chỉ ghi mốc, không chốt và không reset', () => {
    const alpha = createWithRevenue('Alpha Week', 100)
    createWithRevenue('Beta Week', 50)
    createWithRevenue('Gamma Week', 0)

    const result = closeDueWeeks(NOW0)

    expect(result).toEqual({ closed: null })
    expect(metaLastClosed()).toBe(dueWeekToClose(NOW0))
    expect(getProject(alpha)?.revenueUsd).toBe(100)
    expect(listWeeks()).toEqual([])
  })

  it('chốt tuần: snapshot + reset nguyên tử, chạy lại không chốt hai lần', () => {
    const nextMonday = plusWeeks(NOW0, 1) // tuần 23/11 đến hạn
    const due = dueWeekToClose(nextMonday)
    expect(due).toBe('2026-11-23')

    const result = closeDueWeeks(nextMonday)
    expect(result).toEqual({ closed: due })
    expect(metaLastClosed()).toBe(due)

    const view = getWeekView(due)
    expect(view.isCurrent).toBe(false)
    expect(view.weekStart).toBe(due)
    expect(view.weekEnd).toBe('2026-11-29')
    expect(view.totalUsd).toBe(150)
    expect(view.cumulativeUsd).toBe(150)
    expect(view.rows.map((r) => [r.projectName, r.amountUsd])).toEqual([
      ['Alpha Week', 100],
      ['Beta Week', 50]
    ])
    expect(view.rows[0]?.cumulativeUsd).toBe(100)

    // Doanh thu đã reset về 0 sau khi chốt.
    const remaining = listWeeks()
    expect(remaining).toHaveLength(1)
    expect(remaining[0]?.weekStart).toBe(due)

    const again = closeDueWeeks(nextMonday)
    expect(again).toEqual({ closed: null })
    expect(listWeeks()).toHaveLength(1)
    expect(getWeekView(due).totalUsd).toBe(150)
  })

  it('tuần hiện tại đọc trực tiếp projects.revenue_usd và cộng dồn đúng', () => {
    const alpha = getProjectByName('Alpha Week')
    setRevenue(alpha, 20)

    const view = getWeekView()
    expect(view.isCurrent).toBe(true)
    expect(view.weekStart).toBe(weekStartOf(new Date()))
    expect(view.totalUsd).toBe(20)
    expect(view.cumulativeUsd).toBe(170)
    expect(view.rows).toHaveLength(1)
    expect(view.rows[0]?.amountUsd).toBe(20)
    expect(view.rows[0]?.cumulativeUsd).toBe(120)

    const withZero = getWeekView(undefined, true)
    expect(withZero.rows.map((r) => r.projectName).sort()).toEqual(['Alpha Week', 'Beta Week', 'Gamma Week'])
    const beta = withZero.rows.find((r) => r.projectName === 'Beta Week')
    expect(beta?.amountUsd).toBe(0)
    expect(beta?.cumulativeUsd).toBe(50)
  })

  it('bỏ lỡ nhiều tuần: chỉ chốt một bản ghi mang nhãn tuần đến hạn gần nhất', () => {
    const later = plusWeeks(NOW0, 4)
    const due = dueWeekToClose(later)

    const result = closeDueWeeks(later)

    expect(result).toEqual({ closed: due })
    const weeks = listWeeks()
    expect(weeks.map((w) => w.weekStart)).toEqual([due, '2026-11-23'])
    // Số liệu gom từ lần mở trước (Alpha đang có 20).
    expect(getWeekView(due).totalUsd).toBe(20)
    expect(getProject(getProjectByName('Alpha Week'))?.revenueUsd).toBe(0)
  })

  it('lỗi giữa transaction: doanh thu KHÔNG bị reset và mốc không đổi', () => {
    const alpha = getProjectByName('Alpha Week')
    setRevenue(alpha, 77)

    const later = plusWeeks(NOW0, 5)
    const due = dueWeekToClose(later)
    const metaBefore = metaLastClosed()

    // Chèn sẵn một tuần trùng khóa chính để INSERT trong closeDueWeeks thất bại.
    getDatabase()
      .prepare('INSERT INTO revenue_weeks (week_start, week_end, total_usd, closed_at) VALUES (?, ?, ?, ?)')
      .run(due, '2099-01-01', 999, '2099-01-01T00:00:00.000Z')

    expect(() => closeDueWeeks(later)).toThrow()
    expect(getProject(alpha)?.revenueUsd).toBe(77)
    expect(metaLastClosed()).toBe(metaBefore)
    expect(getWeekView(due).totalUsd).toBe(999)
  })

  it('addDays dùng để tính tuần kế không đổi thứ tự nhãn đã chốt', () => {
    expect(addDays('2026-11-23', 7)).toBe('2026-11-30')
  })

  it('xoá dự án không làm mất dòng đã chốt trong revenue_week_rows (Việc 0 đợt D)', () => {
    const delta = createWithRevenue('Delta Week', 33)
    const later = plusWeeks(NOW0, 6)
    const due = dueWeekToClose(later) // 2026-12-28

    expect(closeDueWeeks(later)).toEqual({ closed: due })
    expect(getWeekView(due).rows.find((r) => r.projectName === 'Delta Week')?.amountUsd).toBe(33)

    deleteProjectById(delta)
    expect(getProject(delta)).toBeNull()

    // Snapshot đã chốt vẫn còn nguyên tên + số tiền dù dự án đã bị xoá.
    expect(getWeekView(due).rows.find((r) => r.projectName === 'Delta Week')?.amountUsd).toBe(33)
    const count = getDatabase()
      .prepare('SELECT COUNT(*) AS c FROM revenue_week_rows WHERE week_start = ? AND project_id = ?')
      .get(due, delta) as { c: number } | undefined
    expect(Number(count?.c)).toBe(1)
  })
})

function getProjectByName(name: string): string {
  const row = getDatabase().prepare('SELECT id FROM projects WHERE name = ?').get(name)
  if (!row) {
    throw new Error(`thiếu dự án ${name}`)
  }
  return String(row.id)
}
