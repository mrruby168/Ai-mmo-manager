import { afterAll, describe, expect, it } from 'vitest'
import { closeDatabase, openDatabase, withTransaction } from '../src/main/db/connection'
import { insertClosedWeek } from '../src/main/db/revenueWeekRepo'
import {
  createTarget,
  deleteTargetById,
  getDashboard,
  updateTargetById
} from '../src/main/services/dashboardService'
import { createProject } from '../src/main/services/projectService'
import { weekStartOf } from '../src/shared/week'

openDatabase(':memory:')

afterAll(() => {
  closeDatabase()
})

describe('dashboard targets + getDashboard', () => {
  it('tạo target với mặc định trống và sắp xếp theo sort_order', () => {
    const minimal = createTarget({ title: 'Mục tiêu tối thiểu' })
    expect(minimal).toMatchObject({
      title: 'Mục tiêu tối thiểu',
      targetValue: null,
      currentValue: null,
      unit: '',
      isDone: false,
      sortOrder: 0
    })

    createTarget({ title: 'Mục tiêu B', targetValue: 1000, currentValue: 250, unit: 'USD', sortOrder: 2 })
    createTarget({ title: 'Mục tiêu A', sortOrder: 1 })

    const targets = getDashboard().targets
    expect(targets.map((t) => t.title)).toEqual(['Mục tiêu tối thiểu', 'Mục tiêu A', 'Mục tiêu B'])
  })

  it('sửa một phần (đánh dấu xong) giữ các trường còn lại; xoá xong thì báo NOT_FOUND', () => {
    const target = createTarget({ title: 'Sửa được', targetValue: 500, unit: 'đô' })

    const done = updateTargetById(target.id, { isDone: true })
    expect(done.isDone).toBe(true)
    expect(done.title).toBe('Sửa được')
    expect(done.targetValue).toBe(500)
    expect(done.unit).toBe('đô')

    const cleared = updateTargetById(target.id, { targetValue: null })
    expect(cleared.targetValue).toBeNull()
    expect(cleared.isDone).toBe(true)

    deleteTargetById(target.id)
    expect(getDashboard().targets.some((t) => t.id === target.id)).toBe(false)
    expect(() => deleteTargetById(target.id)).toThrow(/Không tìm thấy mục tiêu/)
    expect(() => updateTargetById(999_999, { title: 'Lạc' })).toThrow(/Không tìm thấy mục tiêu/)
  })

  it('getDashboard trả tuần đã chốt cũ → mới và tổng tuần hiện tại', () => {
    withTransaction(() => {
      insertClosedWeek('2026-11-02', '2026-11-08', 10, '2026-11-09T00:00:00.000Z', [], null)
      insertClosedWeek('2026-11-09', '2026-11-15', 30, '2026-11-16T00:00:00.000Z', [], null)
    })
    createProject({ category: 'event_mmo', name: 'Dự án Dashboard', revenueUsd: 5 })

    const dashboard = getDashboard()
    expect(dashboard.weeks).toEqual([
      { weekStart: '2026-11-02', weekEnd: '2026-11-08', totalUsd: 10 },
      { weekStart: '2026-11-09', weekEnd: '2026-11-15', totalUsd: 30 }
    ])
    expect(dashboard.currentWeek.weekStart).toBe(weekStartOf(new Date()))
    expect(dashboard.currentWeek.totalUsd).toBe(5)
  })

  it('từ chối target không có tên', () => {
    expect(() => createTarget({ title: '   ' })).toThrow()
  })
})
