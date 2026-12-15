import { afterAll, describe, expect, it } from 'vitest'
import { closeDatabase, getDatabase, openDatabase } from '../src/main/db/connection'
import { getProject } from '../src/main/db/projectsRepo'
import { sumWeekTotal, upsertDay } from '../src/main/db/revenueDayRepo'
import { createProject, deleteProjectById } from '../src/main/services/projectService'
import { closeDueWeeks, getWeekView, listWeeks, saveProjectDays } from '../src/main/services/revenueWeekService'
import { addDays, dueWeekToClose, weekStartOf } from '../src/shared/week'

openDatabase(':memory:')

afterAll(() => {
  closeDatabase()
})

// Thứ Hai 23/11/2026 00:30 GMT+7 = 17:30 UTC ngày 22/11. Tuần đến hạn: 16/11.
const NOW0 = new Date('2026-11-22T17:30:00.000Z')
const plusWeeks = (date: Date, weeks: number): Date =>
  new Date(date.getTime() + weeks * 7 * 86_400_000)

function createPlain(name: string): string {
  return createProject({ category: 'airdrop', name }).id
}

function seedDay(projectId: string, day: string, amountUsd: number): void {
  upsertDay(projectId, day, amountUsd, '', '2026-11-06T00:00:00.000Z')
}

function metaLastClosed(): string | null {
  const row = getDatabase()
    .prepare("SELECT value FROM meta WHERE key = 'revenue_last_closed_week'")
    .get()
  return row ? String(row.value) : null
}

describe('revenueWeekService.closeDueWeeks (đợt D: snapshot từ revenue_days)', () => {
  it('lần chạy đầu chỉ ghi mốc, không chốt', () => {
    createPlain('Alpha Week')
    createPlain('Beta Week')
    createPlain('Gamma Week')

    const result = closeDueWeeks(NOW0)

    expect(result).toEqual({ closed: null })
    expect(metaLastClosed()).toBe(dueWeekToClose(NOW0))
    expect(listWeeks()).toEqual([])
  })

  it('chốt tuần: snapshot tổng ngày, không reset ngày, chạy lại không chốt hai lần', () => {
    const alpha = getProjectByName('Alpha Week')
    const beta = getProjectByName('Beta Week')
    seedDay(alpha, '2026-11-23', 60)
    seedDay(alpha, '2026-11-25', 40)
    seedDay(beta, '2026-11-24', 50)

    const nextMonday = plusWeeks(NOW0, 1) // tuần 23/11 đến hạn
    const due = dueWeekToClose(nextMonday)
    expect(due).toBe('2026-11-23')

    const result = closeDueWeeks(nextMonday)
    expect(result).toEqual({ closed: due })
    expect(metaLastClosed()).toBe(due)

    const view = getWeekView(due)
    expect(view.isCurrent).toBe(false)
    expect(view.closed).toBe(true)
    expect(view.weekStart).toBe(due)
    expect(view.weekEnd).toBe('2026-11-29')
    expect(view.totalUsd).toBe(150)
    expect(view.cumulativeUsd).toBe(150)
    expect(view.rows.map((r) => [r.projectName, r.amountUsd])).toEqual([
      ['Alpha Week', 100],
      ['Beta Week', 50]
    ])
    expect(view.rows[0]?.cumulativeUsd).toBe(100)

    // Không còn reset: các dòng ngày vẫn còn nguyên sau khi chốt.
    expect(sumWeekTotal('2026-11-23')).toBe(150)

    const remaining = listWeeks()
    expect(remaining).toHaveLength(1)
    expect(remaining[0]?.weekStart).toBe(due)

    const again = closeDueWeeks(nextMonday)
    expect(again).toEqual({ closed: null })
    expect(listWeeks()).toHaveLength(1)
    expect(getWeekView(due).totalUsd).toBe(150)
  })

  it('tuần hiện tại cộng từ revenue_days và cộng dồn đúng', () => {
    const alpha = getProjectByName('Alpha Week')
    // Mốc "bây giờ" cố định, xa mọi ngày được seed bên dưới để test không phụ thuộc lịch thật.
    const fixedNow = new Date('2027-06-02T05:00:00.000Z')
    const currentWeek = weekStartOf(fixedNow)
    const saved = saveProjectDays(
      alpha,
      currentWeek,
      [{ day: addDays(currentWeek, 2), amountUsd: 20, note: '' }],
      fixedNow
    )
    expect(saved.days[2]?.amountUsd).toBe(20)

    const view = getWeekView(undefined, false, fixedNow)
    expect(view.isCurrent).toBe(true)
    expect(view.closed).toBe(false)
    expect(view.weekStart).toBe(currentWeek)
    expect(view.totalUsd).toBe(20)
    expect(view.cumulativeUsd).toBe(170)
    expect(view.rows).toHaveLength(1)
    expect(view.rows[0]?.amountUsd).toBe(20)
    expect(view.rows[0]?.cumulativeUsd).toBe(120)

    const withZero = getWeekView(undefined, true, fixedNow)
    expect(withZero.rows.map((r) => r.projectName).sort()).toEqual(['Alpha Week', 'Beta Week', 'Gamma Week'])
    const beta = withZero.rows.find((r) => r.projectName === 'Beta Week')
    expect(beta?.amountUsd).toBe(0)
    expect(beta?.cumulativeUsd).toBe(50)
  })

  it('bỏ lỡ nhiều tuần: chỉ chốt một bản ghi mang nhãn tuần đến hạn gần nhất', () => {
    const alpha = getProjectByName('Alpha Week')
    seedDay(alpha, '2026-12-14', 20)

    const later = plusWeeks(NOW0, 4)
    const due = dueWeekToClose(later)

    const result = closeDueWeeks(later)
    expect(result).toEqual({ closed: due })
    const weeks = listWeeks()
    expect(weeks.map((w) => w.weekStart)).toEqual([due, '2026-11-23'])
    expect(getWeekView(due).totalUsd).toBe(sumWeekTotal(due))
  })

  it('lỗi giữa transaction: các dòng ngày giữ nguyên và mốc không đổi', () => {
    const alpha = getProjectByName('Alpha Week')
    seedDay(alpha, '2026-12-21', 77)

    const later = plusWeeks(NOW0, 5)
    const due = dueWeekToClose(later)
    const metaBefore = metaLastClosed()

    // Trigger làm INSERT dòng chốt thất bại giữa transaction.
    getDatabase().exec("CREATE TRIGGER fail_rows BEFORE INSERT ON revenue_week_rows BEGIN SELECT RAISE(ABORT, 'fail'); END")

    expect(() => closeDueWeeks(later)).toThrow()
    expect(sumWeekTotal(due)).toBe(77)
    expect(metaLastClosed()).toBe(metaBefore)
    expect(listWeeks().some((week) => week.weekStart === due)).toBe(false)
    getDatabase().exec('DROP TRIGGER fail_rows')
  })

  it('addDays dùng để tính tuần kế không đổi thứ tự nhãn đã chốt', () => {
    expect(addDays('2026-11-23', 7)).toBe('2026-11-30')
  })

  it('xoá dự án xoá luôn dòng đã chốt của dự án đó khỏi revenue_week_rows', () => {
    const delta = createPlain('Delta Week')
    seedDay(delta, '2026-12-28', 33)

    const later = plusWeeks(NOW0, 6)
    const due = dueWeekToClose(later) // 2026-12-28

    expect(closeDueWeeks(later)).toEqual({ closed: due })
    expect(getWeekView(due).rows.find((r) => r.projectName === 'Delta Week')?.amountUsd).toBe(33)
    expect(getWeekView(due).totalUsd).toBe(33)

    deleteProjectById(delta)
    expect(getProject(delta)).toBeNull()

    // Đợt Bước 1 chốt 2: xoá dự án thì dòng ảnh chụp và tiền của nó biến mất khỏi tuần đã chốt.
    expect(getWeekView(due).rows.some((r) => r.projectName === 'Delta Week')).toBe(false)
    expect(getWeekView(due).totalUsd).toBe(0)
    const weekRows = getDatabase()
      .prepare('SELECT COUNT(*) AS c FROM revenue_week_rows WHERE week_start = ? AND project_id = ?')
      .get(due, delta) as { c: number } | undefined
    expect(Number(weekRows?.c)).toBe(0)
    const dayRows = getDatabase()
      .prepare('SELECT COUNT(*) AS c FROM revenue_days WHERE project_id = ?')
      .get(delta) as { c: number } | undefined
    expect(Number(dayRows?.c)).toBe(0)
  })
})

function getProjectByName(name: string): string {
  const row = getDatabase().prepare('SELECT id FROM projects WHERE name = ?').get(name)
  if (!row) {
    throw new Error(`thiếu dự án ${name}`)
  }
  return String(row.id)
}
