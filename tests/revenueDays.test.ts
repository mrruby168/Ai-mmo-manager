import { afterAll, describe, expect, it } from 'vitest'
import { closeDatabase, getDatabase, openDatabase } from '../src/main/db/connection'
import { listProjectWeekSums } from '../src/main/db/revenueDayRepo'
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

  it('chỉ sửa tuần hiện tại: tuần trước/sau bị từ chối', () => {
    const id = createPlain('Ngày Bốn')
    expect(() =>
      saveProjectDays(id, lastWeek, [{ day: lastWeek, amountUsd: 5, note: '' }])
    ).toThrow('Chỉ sửa doanh thu')
    expect(() =>
      saveProjectDays(id, nextWeek, [{ day: nextWeek, amountUsd: 5, note: '' }])
    ).toThrow('Chỉ sửa doanh thu')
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

  it('không đặt/sửa mục tiêu cho tuần không phải tuần hiện tại', () => {
    expect(() => setWeekTarget(lastWeek, 100)).toThrow('Chỉ sửa doanh thu')
    expect(() => setWeekTarget(nextWeek, 100)).toThrow('Chỉ sửa doanh thu')
    expect(() => clearWeekTarget(lastWeek)).toThrow('Chỉ sửa doanh thu')
  })
})

// Đặt describe này sau cùng trong file: nó chèn bản ghi tuần đã chốt cho tuần hiện tại
// vào DB dùng chung của file, sẽ khoá mọi thao tác ghi của các test chạy sau.
describe('revenue_days: xoá dự án (chạy cuối file)', () => {
  it('xoá dự án cascade revenue_days nhưng giữ dòng tuần đã chốt; tuần đã chốt bị chặn ghi', () => {
    const id = createPlain('Ngày Năm')
    saveProjectDays(id, currentWeek, [{ day: monday, amountUsd: 7, note: '' }])
    // Giả lập tuần này đã chốt trước đó (ảnh chụp giữ nguyên sau khi xoá dự án).
    getDatabase()
      .prepare('INSERT INTO revenue_weeks (week_start, week_end, total_usd, closed_at) VALUES (?, ?, ?, ?)')
      .run(currentWeek, addDays(currentWeek, 6), 7, '2026-01-01T00:00:00.000Z')
    getDatabase()
      .prepare('INSERT INTO revenue_week_rows (week_start, project_id, project_name, category, amount_usd) VALUES (?, ?, ?, ?, ?)')
      .run(currentWeek, id, 'Ngày Năm', 'event_mmo', 7)

    expect(() =>
      saveProjectDays(id, currentWeek, [{ day: monday, amountUsd: 9, note: '' }])
    ).toThrow('Tuần đã chốt')
    expect(() => setWeekTarget(currentWeek, 300)).toThrow('Tuần đã chốt')

    deleteProjectById(id)

    const dayRows = getDatabase()
      .prepare('SELECT COUNT(*) AS c FROM revenue_days WHERE project_id = ?')
      .get(id) as { c: number } | undefined
    expect(Number(dayRows?.c)).toBe(0)
    expect(listProjectWeekSums(currentWeek).some((row) => row.projectId === id)).toBe(false)
    expect(getWeekView(currentWeek).rows.find((r) => r.projectName === 'Ngày Năm')?.amountUsd).toBe(7)
  })
})
