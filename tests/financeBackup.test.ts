import { afterEach, describe, expect, it } from 'vitest'
import { closeDatabase, getDatabase, openDatabase } from '../src/main/db/connection'
import { createProject, importProjects } from '../src/main/services/projectService'
import { listProjects } from '../src/main/db/projectsRepo'
import { insertActivity } from '../src/main/db/activityRepo'
import { upsertDay, setWeekTargetRow } from '../src/main/db/revenueDayRepo'
import { insertClosedWeek, listClosedWeeks } from '../src/main/db/revenueWeekRepo'
import { cumulativeTotalUpTo, weekTotal } from '../src/main/services/revenueLedger'
import {
  applyFinanceImport,
  buildFinanceExport,
  previewFinanceImport
} from '../src/main/services/financeBackupService'

afterEach(() => {
  closeDatabase()
})

const WEEK_A = '2026-12-07' // Thứ Hai
const WEEK_B = '2026-12-14' // Thứ Hai

function seedDatabaseA(): { shopA: string; mmoB: string; aiC: string } {
  openDatabase(':memory:')
  const shopA = createProject({ category: 'event_mmo', name: 'Shop A' }).id
  const mmoB = createProject({ category: 'airdrop', name: 'MMO B' }).id
  const aiC = createProject({ category: 'ai_work', name: 'AI C' }).id
  const now = '2026-12-14T09:00:00.000Z'
  upsertDay(shopA, '2026-12-07', 100, 'tuần A', now)
  upsertDay(shopA, '2026-12-14', 120.5, '', now)
  upsertDay(mmoB, '2026-12-15', 200, '', now)
  upsertDay(aiC, '2026-12-16', 30, '', now)
  setWeekTargetRow(WEEK_B, 5000, now)
  insertClosedWeek(WEEK_A, '2026-12-13', 100, '2026-12-14T00:00:05.000Z', [
    { projectId: shopA, projectName: 'Shop A', category: 'event_mmo', amountUsd: 100 }
  ], 5000)
  insertActivity('act-a1', { category: 'event_mmo', content: 'Shop', amountUsd: 1000, createdAt: '2026-12-17T10:53:00.000Z' }, '2026-12-17T10:53:00.000Z')
  insertActivity('act-old', { category: null, content: 'Hoạt động cũ', amountUsd: -5 }, '2026-12-01T08:00:00.000Z')
  return { shopA, mmoB, aiC }
}

function countRows(table: string): number {
  return Number((getDatabase().prepare(`SELECT COUNT(*) AS c FROM ${table}`).get() as { c: number }).c)
}

describe('finance backup import/export', () => {
  it('round-trip: xuất ở A, nhập dự án + finance ở B cho tổng giống A và giữ giờ hoạt động', () => {
    const ids = seedDatabaseA()
    const expectedWeekA = weekTotal(WEEK_A)
    const expectedWeekB = weekTotal(WEEK_B)
    const expectedCumulative = cumulativeTotalUpTo(WEEK_B)
    const payload = buildFinanceExport(new Date('2026-12-20T09:30:00.000Z'))
    expect(payload.kind).toBe('mmo-manager-finance')
    expect(payload.schemaVersion).toBe('1.0')
    expect(payload.revenueDays.length).toBeGreaterThanOrEqual(4)
    expect(payload.closedWeeks).toHaveLength(1)
    expect(payload.activities.some((entry) => entry.category === null && entry.amountUsd === -5)).toBe(true)
    closeDatabase()
    void ids

    openDatabase(':memory:')
    // Nhập danh sách dự án trước (id mới), giống luồng khôi phục thật.
    const projectsPayload = listProjectsPayloadFromFinance(payload)
    const imported = importProjects(projectsPayload)
    expect(imported.addedCount).toBeGreaterThan(0)
    const preview = previewFinanceImport(payload, { dryRun: true, overwrite: false, skipUnresolved: false })
    expect(preview.unresolvedTotal).toBe(0)
    const applied = applyFinanceImport(payload, { dryRun: false, overwrite: false, skipUnresolved: false })
    expect(applied.backupPath).toBeNull() // :memory: bỏ qua sao lưu như thiết kế
    expect(applied.revenueDays.toAdd).toBeGreaterThan(0)
    expect(weekTotal(WEEK_A)).toBe(expectedWeekA)
    expect(weekTotal(WEEK_B)).toBe(expectedWeekB)
    expect(cumulativeTotalUpTo(WEEK_B)).toBe(expectedCumulative)

    const activities = getDatabase()
      .prepare('SELECT content, created_at FROM activity_logs ORDER BY created_at ASC')
      .all() as Array<{ content: string; created_at: string }>
    expect(activities).toEqual([
      { content: 'Hoạt động cũ', created_at: '2026-12-01T08:00:00.000Z' },
      { content: 'Shop', created_at: '2026-12-17T10:53:00.000Z' }
    ])
    expect(listClosedWeeks(10)).toHaveLength(1)
  })

  it('idempotent: nhập lần 2 không thêm gì', () => {
    seedDatabaseA()
    const payload = buildFinanceExport()
    closeDatabase()
    openDatabase(':memory:')
    importProjects(listProjectsPayloadFromFinance(payload))
    const first = applyFinanceImport(payload, { dryRun: false, overwrite: false, skipUnresolved: false })
    expect(first.revenueDays.toAdd).toBeGreaterThan(0)
    const second = applyFinanceImport(payload, { dryRun: false, overwrite: false, skipUnresolved: false })
    expect(second.revenueDays.toAdd).toBe(0)
    expect(second.weekTargets.toAdd).toBe(0)
    expect(second.closedWeeks.toAdd).toBe(0)
    expect(second.activities.toAdd).toBe(0)
  })

  it('không ghi đè mặc định; overwrite=true mới cập nhật ngày/mục tiêu', () => {
    seedDatabaseA()
    const payload = buildFinanceExport()
    closeDatabase()
    openDatabase(':memory:')
    importProjects(listProjectsPayloadFromFinance(payload))
    applyFinanceImport(payload, { dryRun: false, overwrite: false, skipUnresolved: false })
    const shop = listProjects().find((project) => project.name === 'Shop A')
    if (!shop) {
      throw new Error('thiếu Shop A')
    }
    getDatabase().prepare('UPDATE revenue_days SET amount_usd = 999 WHERE project_id = ? AND day = ?').run(shop.id, '2026-12-14')

    const modified = structuredClone(payload)
    const targetDay = modified.revenueDays.find((day) => day.projectName === 'Shop A' && day.day === '2026-12-14')
    if (targetDay) targetDay.amountUsd = 120.5
    const modifiedTarget = modified.weekTargets.find((target) => target.weekStart === WEEK_B)
    if (modifiedTarget) modifiedTarget.targetUsd = 7777

    const skipped = applyFinanceImport(modified, { dryRun: false, overwrite: false, skipUnresolved: false })
    expect(skipped.revenueDays.skippedExisting).toBeGreaterThan(0)
    const afterSkip = getDatabase()
      .prepare('SELECT amount_usd FROM revenue_days WHERE project_id = ? AND day = ?')
      .get(shop.id, '2026-12-14') as { amount_usd: number }
    expect(Number(afterSkip.amount_usd)).toBe(999)

    const overwritten = applyFinanceImport(modified, { dryRun: false, overwrite: true, skipUnresolved: false })
    expect(overwritten.revenueDays.overwritten).toBeGreaterThan(0)
    const afterOverwrite = getDatabase()
      .prepare('SELECT amount_usd FROM revenue_days WHERE project_id = ? AND day = ?')
      .get(shop.id, '2026-12-14') as { amount_usd: number }
    expect(Number(afterOverwrite.amount_usd)).toBe(120.5)
  })

  it('tuần đã chốt ở máy này: bỏ qua ngày của tuần đó và không sửa snapshot', () => {
    seedDatabaseA()
    const payload = buildFinanceExport()
    closeDatabase()
    openDatabase(':memory:')
    importProjects(listProjectsPayloadFromFinance(payload))
    const shop = listProjects().find((project) => project.name === 'Shop A') as { id: string }
    insertClosedWeek(WEEK_A, '2026-12-13', 555, '2026-12-14T00:00:05.000Z', [
      { projectId: shop.id, projectName: 'Shop A', category: 'event_mmo', amountUsd: 555 }
    ], null)

    const applied = applyFinanceImport(payload, { dryRun: false, overwrite: false, skipUnresolved: false })
    expect(applied.revenueDays.skippedClosedWeek).toBeGreaterThan(0)
    expect(applied.closedWeeks.skippedAlreadyClosed).toBe(1)
    const week = getDatabase().prepare('SELECT total_usd FROM revenue_weeks WHERE week_start = ?').get(WEEK_A) as { total_usd: number }
    expect(Number(week.total_usd)).toBe(555)
    const dayCount = getDatabase()
      .prepare('SELECT COUNT(*) AS c FROM revenue_days WHERE project_id = ? AND day = ?')
      .get(shop.id, '2026-12-07') as { c: number }
    expect(Number(dayCount.c)).toBe(0)
  })

  it('chưa khớp: từ chối khi không bỏ qua (DB nguyên vẹn), ghi phần khớp khi bỏ qua', () => {
    seedDatabaseA()
    const payload = buildFinanceExport()
    closeDatabase()
    openDatabase(':memory:')
    // Chỉ nhập Shop A, thiếu MMO B và AI C.
    importProjects({ schemaVersion: '1.0', projects: [{ category: 'event_mmo', name: 'Shop A' }] })
    const beforeDays = countRows('revenue_days')

    expect(() =>
      applyFinanceImport(payload, { dryRun: false, overwrite: false, skipUnresolved: false })
    ).toThrow(/chưa tồn tại ở máy này/)
    expect(countRows('revenue_days')).toBe(beforeDays)

    const applied = applyFinanceImport(payload, { dryRun: false, overwrite: false, skipUnresolved: true })
    expect(applied.unresolvedTotal).toBeGreaterThan(0)
    expect(applied.revenueDays.toAdd).toBeGreaterThan(0)
    expect(countRows('revenue_days')).toBeGreaterThan(beforeDays)
  })

  it('dry-run không ghi gì; transaction atomic khi gặp lỗi giữa chừng', () => {
    seedDatabaseA()
    const payload = buildFinanceExport()
    closeDatabase()
    openDatabase(':memory:')
    importProjects(listProjectsPayloadFromFinance(payload))
    const before = countRows('revenue_days')
    const preview = previewFinanceImport(payload, { dryRun: true, overwrite: false, skipUnresolved: false })
    expect(preview.revenueDays.toAdd).toBeGreaterThan(0)
    expect(countRows('revenue_days')).toBe(before)

    // Ép lỗi: đổi một projectName thành tên chưa khớp nhưng vẫn qua schema;
    // với skipUnresolved=false apply phải từ chối trước ghi (atomic ở cổng chưa khớp).
    const tampered = structuredClone(payload)
    const firstDay = tampered.revenueDays[0]
    if (firstDay) firstDay.projectName = 'Dự án Không Tồn Tại'
    expect(() => applyFinanceImport(tampered, { dryRun: false, overwrite: false, skipUnresolved: false })).toThrow()
    expect(countRows('revenue_days')).toBe(before)
  })

  it('từ chối sai kind/schemaVersion, weekStart không Thứ Hai, ngày không thật, amount âm, khóa lạ', () => {
    openDatabase(':memory:')
    const base = {
      schemaVersion: '1.0',
      kind: 'mmo-manager-finance',
      exportedAt: '2026-12-20T09:30:00.000Z',
      revenueDays: [],
      weekTargets: [],
      closedWeeks: [],
      activities: []
    }
    const preview = (raw: unknown) => previewFinanceImport(raw, { dryRun: true, overwrite: false, skipUnresolved: false })
    expect(() => preview({ ...base, kind: 'khác' })).toThrow()
    expect(() => preview({ ...base, schemaVersion: '2.0' })).toThrow()
    expect(() =>
      preview({ ...base, revenueDays: [{ category: 'event_mmo', projectName: 'X', day: '2026-02-31', amountUsd: 1, note: '' }] })
    ).toThrow()
    expect(() =>
      preview({ ...base, revenueDays: [{ category: 'event_mmo', projectName: 'X', day: '2026-12-14', amountUsd: -1, note: '' }] })
    ).toThrow()
    expect(() =>
      preview({ ...base, weekTargets: [{ weekStart: '2026-12-15', targetUsd: 100 }] })
    ).toThrow(/Thứ Hai/)
    expect(() =>
      preview({ ...base, revenueDays: [{ category: 'event_mmo', projectName: 'X', day: '2026-12-14', amountUsd: 1, note: '', extra: 1 }] })
    ).toThrow()
    expect(() => preview({ schemaVersion: '1.0', projects: [{ category: 'airdrop', name: 'Demo' }] })).toThrow(/danh sách dự án/)
  })

  it('importProjects chặn file finance bằng lỗi INVALID rõ ràng', () => {
    openDatabase(':memory:')
    expect(() =>
      importProjects({ kind: 'mmo-manager-finance', schemaVersion: '1.0', revenueDays: [] })
    ).toThrow(/Đây là file Doanh thu & lịch sử/)
  })
})

function listProjectsPayloadFromFinance(payload: ReturnType<typeof buildFinanceExport>): unknown {
  const seen = new Map<string, { category: string; name: string }>()
  for (const day of payload.revenueDays) {
    seen.set(`${day.category}\u0000${day.projectName}`, { category: day.category, name: day.projectName })
  }
  for (const week of payload.closedWeeks) {
    for (const row of week.rows) {
      seen.set(`${row.category}\u0000${row.projectName}`, { category: row.category, name: row.projectName })
    }
  }
  for (const activity of payload.activities) {
    if (activity.category && activity.content) {
      const key = `${activity.category}\u0000${activity.content}`
      if (!seen.has(key)) {
        seen.set(key, { category: activity.category, name: activity.content })
      }
    }
  }
  // Đảm bảo đủ 3 dự án gốc của DB A dù hoạt động trùng tên.
  for (const project of [
    { category: 'event_mmo', name: 'Shop A' },
    { category: 'airdrop', name: 'MMO B' },
    { category: 'ai_work', name: 'AI C' }
  ]) {
    seen.set(`${project.category}\u0000${project.name}`, project)
  }
  return { schemaVersion: '1.0', projects: [...seen.values()] }
}
