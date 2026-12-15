import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { closeDatabase, getDatabase, openDatabase, withTransaction } from '../src/main/db/connection'
import { upsertDay } from '../src/main/db/revenueDayRepo'
import { insertClosedWeek } from '../src/main/db/revenueWeekRepo'
import { getDashboardSummary } from '../src/main/services/dashboardService'
import { disableFullEdit, enableFullEdit, isFullEdit } from '../src/main/services/fullEdit'
import { getFullEditWeek, saveFullEditWeek } from '../src/main/services/fullEditData'
import { createProject } from '../src/main/services/projectService'
import { getProjectWeekDetail, getWeekView, saveProjectDays, setWeekTarget } from '../src/main/services/revenueWeekService'
import { addDays, weekStartOf } from '../src/shared/week'

const dir = mkdtempSync(join(tmpdir(), 'mmo-full-'))
openDatabase(join(dir, 'a.db'))
afterAll(() => {
  closeDatabase()
  rmSync(dir, { recursive: true, force: true })
})

const current = weekStartOf(new Date())
const last = addDays(current, -7)
const id = createProject({ category: 'airdrop', name: 'Full' }).id
upsertDay(id, last, 100, '', 'x')
withTransaction(() =>
  insertClosedWeek(last, addDays(last, 6), 130, 'x', [{ projectId: id, projectName: 'Full', category: 'airdrop', amountUsd: 100 }], null)
)
const chart = (): number | undefined => getDashboardSummary().weeks.find((week) => week.weekStart === last)?.totalUsd
const day = { projectId: id, day: last, amountUsd: 500, note: '' }

describe('toàn quyền sửa dữ liệu', () => {
  it('mặc định TẮT: mọi đường sửa tuần cũ bị từ chối', () => {
    disableFullEdit()
    expect(() => saveFullEditWeek({ weekStart: last, days: [day] })).toThrow(/Toàn quyền/)
    expect(() => getFullEditWeek(last)).toThrow(/Toàn quyền/)
    expect(() => saveProjectDays(id, last, [day])).toThrow()
    expect(() => setWeekTarget(last, 5)).toThrow()
  })

  it('bật: tạo bản sao lưu; sửa tuần đã chốt thì mọi màn hình đổi theo và có nhật ký', () => {
    const { backupPath } = enableFullEdit()
    expect(backupPath && existsSync(backupPath)).toBe(true)
    expect(isFullEdit()).toBe(true)
    expect(getProjectWeekDetail(id, last).editable).toBe(true)
    expect(chart()).toBe(130)
    saveFullEditWeek({ weekStart: last, days: [day], unattributedUsd: 0 })
    expect(chart()).toBe(500)
    expect(getWeekView(last)).toMatchObject({ totalUsd: 500, cumulativeUsd: 500 })
    expect(Number(getDatabase().prepare('SELECT COUNT(*) AS c FROM data_edit_log').get()?.c)).toBeGreaterThan(0)
    expect(setWeekTarget(last, 250).targetUsd).toBe(250)
    expect(getWeekView(current).targetUsd).toBeNull()
    saveProjectDays(id, last, [{ day: last, amountUsd: 40, note: '' }])
    expect(chart()).toBe(40)
  })

  it('không sửa được tuần tương lai; lỗi giữa chừng thì không ghi gì', () => {
    expect(() => getFullEditWeek(addDays(current, 7))).toThrow()
    const before = chart()
    expect(() => saveFullEditWeek({ weekStart: last, days: [day, { ...day, day: current }] })).toThrow()
    expect(chart()).toBe(before)
    disableFullEdit()
  })
})
