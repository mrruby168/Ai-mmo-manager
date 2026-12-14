import { weekDays, weekStartOf } from '@shared/week'
import type { FullEditMetaInput, FullEditWeek, FullEditWeekInput } from '@shared/types'
import { getDatabase, withTransaction } from '../db/connection'
import { listProjects } from '../db/projectsRepo'
import { deleteDay, getProjectWeekDays, upsertDay } from '../db/revenueDayRepo'
import { getClosedWeek } from '../db/revenueWeekRepo'
import { assertFullEdit, logEdit } from './fullEdit'
import { unattributedOfWeek } from './revenueLedger'

const MAX_USD = 1_000_000

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function amount(value: number): number {
  if (!Number.isFinite(value) || value < 0 || value > MAX_USD) {
    throw new Error('Số tiền phải từ 0 đến 1,000,000')
  }
  return round2(value)
}

function assertPastOrCurrent(weekStart: string, now: Date): string {
  const start = weekStartOf(weekStart)
  if (start > weekStartOf(now)) {
    throw new Error('Không sửa được tuần trong tương lai')
  }
  return start
}

export function getFullEditWeek(weekStart: string, now: Date = new Date()): FullEditWeek {
  assertFullEdit()
  const start = assertPastOrCurrent(weekStart, now)
  return {
    weekStart: start,
    closed: getClosedWeek(start) !== null,
    projects: listProjects()
      .map((project) => ({
        projectId: project.id,
        projectName: project.name,
        days: getProjectWeekDays(project.id, start)
      }))
      .sort((a, b) => a.projectName.localeCompare(b.projectName, 'vi')),
    unattributedUsd: unattributedOfWeek(start)
  }
}

/** Ghi mọi thay đổi của một tuần trong một transaction. Chỉ nhận các ô đã sửa. */
export function saveFullEditWeek(input: FullEditWeekInput, now: Date = new Date()): void {
  assertFullEdit()
  const start = assertPastOrCurrent(input.weekStart, now)
  const validDays = new Set(weekDays(start))
  const database = getDatabase()

  withTransaction(() => {
    for (const entry of input.days) {
      if (!validDays.has(entry.day)) {
        throw new Error(`Ngày ${entry.day} không thuộc tuần đang sửa`)
      }
      const current = getProjectWeekDays(entry.projectId, start).find((day) => day.day === entry.day)
      const next = { amountUsd: amount(entry.amountUsd), note: entry.note.trim() }
      logEdit(
        'revenue_days',
        `${entry.projectId}/${entry.day}`,
        { amountUsd: current?.amountUsd ?? 0, note: current?.note ?? '' },
        next
      )
      if (next.amountUsd === 0 && next.note === '') {
        deleteDay(entry.projectId, entry.day)
      } else {
        upsertDay(entry.projectId, entry.day, next.amountUsd, next.note, now.toISOString())
      }
    }

    if (input.unattributedUsd !== undefined) {
      const unattributed = unattributedOfWeek(start)
      const next = amount(input.unattributedUsd)
      logEdit('revenue_weeks', `${start}/unattributed`, unattributed, next)
      database.prepare('UPDATE revenue_weeks SET total_usd = total_usd + ? WHERE week_start = ?').run(next - unattributed, start)
    }
  })
}

/** Các trường mà form thường không sửa được. */
export function saveFullEditMeta(input: FullEditMetaInput): void {
  assertFullEdit()
  const database = getDatabase()
  const table = { project: 'projects', step: 'project_steps', activity: 'activity_logs' }[input.kind]

  withTransaction(() => {
    const before = database.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(input.id)
    if (!before) {
      throw new Error('Không tìm thấy dữ liệu cần sửa')
    }
    database.prepare(`UPDATE ${table} SET created_at = ? WHERE id = ?`).run(input.createdAt, input.id)
    if (input.kind === 'project') {
      database
        .prepare('UPDATE projects SET verification = ?, sources_json = ?, row_version = row_version + 1 WHERE id = ?')
        .run(input.verification, JSON.stringify(input.sources), input.id)
    }
    const after = database.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(input.id)
    logEdit(table, String(input.id), before, after)
  })
}
