import { afterAll, describe, expect, it } from 'vitest'
import { closeDatabase, getDatabase, openDatabase } from '../src/main/db/connection'
import { listProjectWeekSums } from '../src/main/db/revenueDayRepo'
import { getDashboardSummary } from '../src/main/services/dashboardService'
import { createProject, deleteProjectById } from '../src/main/services/projectService'
import {
  clearWeekTarget,
  getProjectWeekDetail,
  getWeekView,
  saveProjectDays,
  setWeekTarget
} from '../src/main/services/revenueWeekService'
import { addDays, weekStartOf } from '../src/shared/week'

openDatabase(':memory:')

afterAll(() => {
  closeDatabase()
})

const currentWeek = weekStartOf(new Date())
const monday = currentWeek
const wednesday = addDays(currentWeek, 2)
const nextWeek = addDays(currentWeek, 7)
const lastWeek = addDays(currentWeek, -7)

function createPlain(name: string): string {
  return createProject({ category: 'event_mmo', name }).id
}

function dayAmount(projectId: string, day: string): number {
  const detail = getProjectWeekDetail(projectId, currentWeek)
  return detail.days.find((entry) => entry.day === day)?.amountUsd ?? -1
}

describe('revenue_days: lưu ngày + chặn ghi (đợt D)', () => {
  it('lưu nhiều ngày trong tuần hiện tại; trống = 0 thì xoá dòng', () => {
    const id = createPlain('Ngày Một')

    const saved = saveProjectDays(id, currentWeek, [
      { day: monday, amountUsd: 10.5, note: 'nhiệm vụ đầu tuần' },
      { day: wednesday, amountUsd: 20, note: '' }
    ])
    expect(saved.days[0]).toEqual({ day: monday, amountUsd: 10.5, note: 'nhiệm vụ đầu tuần' })
    expect(saved.days[2]?.amountUsd).toBe(20)
    expect(getWeekView(currentWeek).rows.find((r) => r.projectId === id)?.amountUsd).toBe(30.5)

    saveProjectDays(id, currentWeek, [{ day: wednesday, amountUsd: 0, note: '' }])
    expect(dayAmount(id, wednesday)).toBe(0)
    const rawCount = getDatabase()
      .prepare('SELECT COUNT(*) AS c FROM revenue_days WHERE project_id = ? AND day = ?')
      .get(id, wednesday) as { c: number } | undefined
    expect(Number(rawCount?.c)).toBe(0)
    expect(getWeekView(currentWeek).rows.find((r) => r.projectId === id)?.amountUsd).toBe(10.5)
  })

  it('làm tròn tiền về 2 chữ số thập phân khi lưu', () => {
    const id = createPlain('Ngày Hai')
    saveProjectDays(id, currentWeek, [{ day: monday, amountUsd: 10.555, note: '' }])
    expect(dayAmount(id, monday)).toBe(10.56)
  })

  it('từ chối số âm, NaN, quá 1.000.000 và ngày ngoài tuần', () => {
    const id = createPlain('Ngày Ba')
    expect(() =>
      saveProjectDays(id, currentWeek, [{ day: monday, amountUsd: -1, note: '' }])
    ).toThrow('phải là số từ 0 đến')
    expect(() =>
      saveProjectDays(id, currentWeek, [{ day: monday, amountUsd: Number.NaN, note: '' }])
    ).toThrow('Doanh thu ngày')
    expect(() =>
      saveProjectDays(id, currentWeek, [{ day: monday, amountUsd: 1_000_001, note: '' }])
    ).toThrow('Doanh thu ngày')
    expect(() =>
      saveProjectDays(id, currentWeek, [{ day: nextWeek, amountUsd: 5, note: '' }])
    ).toThrow('không thuộc tuần đang xem')
  })

  it('sửa được tuần đã qua; tuần tương lai bị từ chối', () => {
    const id = createPlain('Ngày Bốn')
    const saved = saveProjectDays(id, lastWeek, [{ day: lastWeek, amountUsd: 5, note: '' }])
    expect(saved.editable).toBe(true)
    expect(saved.days[0]?.amountUsd).toBe(5)
    expect(() =>
      saveProjectDays(id, nextWeek, [{ day: nextWeek, amountUsd: 5, note: '' }])
    ).toThrow('chưa diễn ra')
  })

})

describe('revenue_week_targets: đặt/kế thừa/đặt lại', () => {
  it('mục tiêu đặt ở tuần này áp dụng cho tuần sau; đặt lại thì quay về chưa đặt', () => {
    expect(getWeekView(currentWeek).targetUsd).toBeNull()

    const set = setWeekTarget(currentWeek, 200)
    expect(set).toEqual({ weekStart: currentWeek, targetUsd: 200 })
    expect(getWeekView(currentWeek).targetUsd).toBe(200)
    expect(getWeekView(nextWeek).targetUsd).toBe(200)
    expect(getWeekView(lastWeek).targetUsd).toBeNull()

    const cleared = clearWeekTarget(currentWeek)
    expect(cleared).toEqual({ weekStart: currentWeek, targetUsd: null })
    expect(getWeekView(currentWeek).targetUsd).toBeNull()
    expect(getWeekView(nextWeek).targetUsd).toBeNull()
  })

  it('sửa mục tiêu tuần đã qua không làm đổi mục tiêu tuần này; tuần tương lai bị từ chối', () => {
    setWeekTarget(addDays(currentWeek, -14), 150)
    setWeekTarget(lastWeek, 100)
    expect(getWeekView(lastWeek).targetUsd).toBe(100)
    expect(getWeekView(currentWeek).targetUsd).toBe(150)
    expect(() => setWeekTarget(nextWeek, 100)).toThrow('chưa diễn ra')
    expect(() => clearWeekTarget(nextWeek)).toThrow('chưa diễn ra')
  })
})

// Đặt describe này sau cùng trong file: nó chèn bản ghi tuần đã chốt vào DB dùng chung của file.
describe('revenue_days: xoá dự án (chạy cuối file)', () => {
  it('xoá dự án cascade revenue_days nhưng giữ dòng tuần đã chốt', () => {
    const id = createPlain('Ngày Năm')
    saveProjectDays(id, currentWeek, [{ day: monday, amountUsd: 7, note: '' }])
    // Giả lập tuần này đã chốt trước đó (ảnh chụp giữ nguyên sau khi xoá dự án).
    getDatabase()
      .prepare('INSERT INTO revenue_weeks (week_start, week_end, total_usd, closed_at) VALUES (?, ?, ?, ?)')
      .run(currentWeek, addDays(currentWeek, 6), 7, '2026-01-01T00:00:00.000Z')
    getDatabase()
      .prepare('INSERT INTO revenue_week_rows (week_start, project_id, project_name, category, amount_usd) VALUES (?, ?, ?, ?, ?)')
      .run(currentWeek, id, 'Ngày Năm', 'event_mmo', 7)

    deleteProjectById(id)

    const dayRows = getDatabase()
      .prepare('SELECT COUNT(*) AS c FROM revenue_days WHERE project_id = ?')
      .get(id) as { c: number } | undefined
    expect(Number(dayRows?.c)).toBe(0)
    expect(listProjectWeekSums(currentWeek).some((row) => row.projectId === id)).toBe(false)
    expect(getWeekView(currentWeek).rows.find((r) => r.projectName === 'Ngày Năm')?.amountUsd).toBe(7)
  })
})

describe('sửa tuần đã chốt', () => {
  const oldWeek = addDays(currentWeek, -28)

  function closeWeek(week: string, projectId: string, name: string, amountUsd: number): void {
    getDatabase()
      .prepare('INSERT INTO revenue_weeks (week_start, week_end, total_usd, closed_at) VALUES (?, ?, ?, ?)')
      .run(week, addDays(week, 6), amountUsd, '2026-01-01T00:00:00.000Z')
    getDatabase()
      .prepare('INSERT INTO revenue_week_rows (week_start, project_id, project_name, category, amount_usd) VALUES (?, ?, ?, ?, ?)')
      .run(week, projectId, name, 'event_mmo', amountUsd)
  }

  it('tổng cũ không có dòng ngày được giữ lại, biểu đồ Dashboard đổi theo', () => {
    const a = createPlain('Chốt A')
    const b = createPlain('Chốt B')
    closeWeek(oldWeek, a, 'Chốt A', 40)

    expect(getProjectWeekDetail(a, oldWeek).days[0]?.amountUsd).toBe(40)

    // Chỉ gửi Thứ Tư: tổng cũ 40 ở Thứ Hai không được mất.
    saveProjectDays(a, oldWeek, [{ day: addDays(oldWeek, 2), amountUsd: 10, note: '' }])
    saveProjectDays(b, oldWeek, [{ day: oldWeek, amountUsd: 5.5, note: '' }])

    const view = getWeekView(oldWeek)
    expect(view.totalUsd).toBe(55.5)
    expect(view.rows.map((r) => [r.projectName, r.amountUsd])).toEqual([
      ['Chốt A', 50],
      ['Chốt B', 5.5]
    ])
    expect(getDashboardSummary().weeks.find((w) => w.weekStart === oldWeek)?.totalUsd).toBe(55.5)

    saveProjectDays(a, oldWeek, [
      { day: oldWeek, amountUsd: 0, note: '' },
      { day: addDays(oldWeek, 2), amountUsd: 0, note: '' }
    ])
    expect(getWeekView(oldWeek).totalUsd).toBe(5.5)
    expect(getWeekView(oldWeek, true).rows.find((r) => r.projectId === a)?.amountUsd).toBe(0)
  })
})
