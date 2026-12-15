import { formatUsd } from '@shared/format'
import { dueWeekToClose, todayGmt7, weekDays, weekEndOf, weekStartOf } from '@shared/week'
import type { RevenueDayEntry, RevenueProjectWeekDays, RevenueWeekRow, RevenueWeekSummary, RevenueWeekView } from '@shared/types'
import { withTransaction } from '../db/connection'
import { getProject as repoGetProject, listProjects } from '../db/projectsRepo'
import {
  deleteDay,
  deleteWeekTargetRow,
  getInheritedWeekTarget,
  getProjectWeekDays,
  listProjectWeekSums,
  listTodayProjectSums,
  setWeekTargetRow,
  upsertDay
} from '../db/revenueDayRepo'
import {
  REVENUE_LAST_CLOSED_WEEK_KEY,
  getClosedWeek,
  getMetaValue,
  insertClosedWeek,
  listClosedWeeks,
  setClosedWeekTarget,
  setMetaValue
} from '../db/revenueWeekRepo'
import {
  cumulativeTotalUpTo,
  projectCumulativeUpTo,
  unattributedOfWeek,
  weekTotal
} from './revenueLedger'
import { isFullEdit, logEdit } from './fullEdit'

export type RevenueWeekErrorCode = 'NOT_FOUND' | 'WEEK_CLOSED' | 'WEEK_NOT_EDITABLE' | 'INVALID'

export class RevenueWeekError extends Error {
  readonly code: RevenueWeekErrorCode

  constructor(code: RevenueWeekErrorCode, message: string) {
    super(message)
    this.name = 'RevenueWeekError'
    this.code = code
  }
}

const MAX_DAY_AMOUNT_USD = 1_000_000
const MAX_TARGET_USD = 1_000_000
const MAX_DAY_NOTE_CHARS = 100

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function inheritedTargetUsd(weekStart: string): number | null {
  return getInheritedWeekTarget(weekStart)?.targetUsd ?? null
}

/**
 * Chốt tuần doanh thu đến hạn, toàn bộ trong một transaction (đợt D):
 * chụp ảnh tổng `revenue_days` của tuần theo từng hạng mục + mục tiêu của tuần.
 * Không còn reset về 0 — tuần mới tự trống vì chưa có dòng ngày của tuần mới.
 * Chạy lại không chốt hai lần (mốc `revenue_last_closed_week` + khóa chính `week_start`).
 * Lần chạy đầu sau nâng cấp chỉ ghi mốc, không chốt (tránh chốt tuần chưa có dữ liệu).
 */
export function closeDueWeeks(now: Date = new Date()): { closed: string | null } {
  const due = dueWeekToClose(now)
  return withTransaction(() => {
    const last = getMetaValue(REVENUE_LAST_CLOSED_WEEK_KEY)
    if (last === null) {
      setMetaValue(REVENUE_LAST_CLOSED_WEEK_KEY, due)
      return { closed: null }
    }
    if (last >= due) {
      return { closed: null }
    }
    // Tuần đã được chốt sớm khi xoá hạng mục: chỉ dời mốc, không chèn trùng.
    if (getClosedWeek(due)) {
      setMetaValue(REVENUE_LAST_CLOSED_WEEK_KEY, due)
      return { closed: due }
    }
    const rows = listProjectWeekSums(due)
    const totalUsd = rows.reduce((sum, row) => sum + row.totalUsd, 0)
    insertClosedWeek(
      due,
      weekEndOf(due),
      totalUsd,
      now.toISOString(),
      rows.map((row) => ({
        projectId: row.projectId,
        projectName: row.projectName,
        category: row.category,
        amountUsd: row.totalUsd
      })),
      inheritedTargetUsd(due)
    )
    setMetaValue(REVENUE_LAST_CLOSED_WEEK_KEY, due)
    return { closed: due }
  })
}

export function listWeeks(limit = 52): RevenueWeekSummary[] {
  const safeLimit = Math.min(Math.max(1, Math.floor(limit) || 52), 520)
  return listClosedWeeks(safeLimit).map((week) => ({ ...week, totalUsd: weekTotal(week.weekStart) }))
}

export function getWeekView(weekStart?: string, includeZero = false, now: Date = new Date()): RevenueWeekView {
  const currentStart = weekStartOf(now)
  const start = weekStart === undefined ? currentStart : weekStartOf(weekStart)
  const closedWeek = getClosedWeek(start)

  const totals = new Map(listProjectWeekSums(start).map((row) => [row.projectId, row.totalUsd]))
  const rows: RevenueWeekRow[] = listProjects()
    .map((project) => ({
      projectId: project.id,
      projectName: project.name,
      category: project.category,
      amountUsd: totals.get(project.id) ?? 0,
      cumulativeUsd: projectCumulativeUpTo(project.id, start),
      kind: 'project' as const
    }))
    .filter((row) => includeZero || row.amountUsd > 0)


  rows.sort((a, b) => a.projectName.localeCompare(b.projectName, 'vi'))

  const unattributed = unattributedOfWeek(start)
  if (unattributed > 0) {
    rows.push({
      projectId: '',
      projectName: 'Không gắn hạng mục',
      category: 'event_mmo',
      amountUsd: unattributed,
      cumulativeUsd: unattributed,
      kind: 'unattributed'
    })
  }

  return {
    weekStart: start,
    weekEnd: weekEndOf(start),
    isCurrent: start === currentStart,
    closed: closedWeek !== null,
    targetUsd: closedWeek?.targetUsd ?? inheritedTargetUsd(start),
    rows,
    totalUsd: weekTotal(start),
    cumulativeUsd: cumulativeTotalUpTo(start)
  }
}

export function getProjectWeekDetail(
  projectId: string,
  weekStart: string,
  now: Date = new Date()
): RevenueProjectWeekDays {
  const project = repoGetProject(projectId)
  if (!project) {
    throw new RevenueWeekError('NOT_FOUND', 'Không tìm thấy hạng mục')
  }
  const start = weekStartOf(weekStart)
  const closed = getClosedWeek(start) !== null
  return {
    weekStart: start,
    closed,
    editable: isFullEdit() ? start <= weekStartOf(now) : !closed && start === weekStartOf(now),
    days: getProjectWeekDays(projectId, start)
  }
}

function assertWeekEditable(weekStart: string, closed: boolean, now: Date): void {
  if (isFullEdit() && weekStart <= weekStartOf(now)) {
    return
  }
  if (closed) {
    throw new RevenueWeekError('WEEK_CLOSED', 'Tuần đã chốt — không sửa được')
  }
  if (weekStart !== weekStartOf(now)) {
    throw new RevenueWeekError('WEEK_NOT_EDITABLE', 'Chỉ sửa doanh thu và mục tiêu của tuần hiện tại')
  }
}

function assertValidAmount(value: unknown, fieldLabel: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > MAX_DAY_AMOUNT_USD) {
    throw new RevenueWeekError(
      'INVALID',
      `${fieldLabel} phải là số từ 0 đến ${MAX_DAY_AMOUNT_USD.toLocaleString('en-US')}`
    )
  }
  return round2(value)
}

export function saveProjectDays(
  projectId: string,
  weekStart: string,
  daysInput: readonly RevenueDayEntry[],
  now: Date = new Date()
): RevenueProjectWeekDays {
  const start = weekStartOf(weekStart)
  const detail = getProjectWeekDetail(projectId, start, now)
  assertWeekEditable(start, detail.closed, now)

  const validDays = new Set(weekDays(start))
  const seen = new Set<string>()
  const stored = new Map(detail.days.map((day) => [day.day, day]))
  const entries = daysInput.map((entry) => {
    const day = typeof entry?.day === 'string' ? entry.day : ''
    if (!validDays.has(day)) {
      throw new RevenueWeekError('INVALID', `Ngày ${day || '(trống)'} không thuộc tuần đang xem`)
    }
    if (seen.has(day)) {
      throw new RevenueWeekError('INVALID', `Ngày ${day} bị lặp lại trong dữ liệu gửi lên`)
    }
    seen.add(day)
    // Ô không đổi được giữ nguyên, kể cả dòng cũ lớn hơn giới hạn.
    const amountUsd =
      entry.amountUsd === stored.get(day)?.amountUsd
        ? entry.amountUsd
        : assertValidAmount(entry.amountUsd, `Doanh thu ngày ${day}`)
    const note = typeof entry.note === 'string' ? entry.note.trim() : ''
    if (note.length > MAX_DAY_NOTE_CHARS) {
      throw new RevenueWeekError('INVALID', `Ghi chú ngày ${day} dài tối đa ${MAX_DAY_NOTE_CHARS} ký tự`)
    }
    return { day, amountUsd, note }
  })

  const updatedAt = now.toISOString()
  return withTransaction(() => {
    for (const entry of entries) {
      const old = stored.get(entry.day)
      logEdit(
        'revenue_days',
        `${projectId}/${entry.day}`,
        { amountUsd: old?.amountUsd ?? 0, note: old?.note ?? '' },
        { amountUsd: entry.amountUsd, note: entry.note }
      )
      if (entry.amountUsd === 0 && entry.note === '') {
        deleteDay(projectId, entry.day)
      } else {
        upsertDay(projectId, entry.day, entry.amountUsd, entry.note, updatedAt)
      }
    }
    return getProjectWeekDetail(projectId, start, now)
  })
}

export interface TodayRevenueReport {
  day: string
  totalUsd: number
  items: Array<{ projectName: string; amountUsd: number }>
}

/** Báo cáo doanh thu hôm nay (GMT+7) do code tính sẵn — Chat chỉ chuyển nguyên văn (đợt D). */
export function getTodayRevenueReport(now: Date = new Date()): TodayRevenueReport {
  const day = todayGmt7(now)
  const items = listTodayProjectSums(day)
  return {
    day,
    totalUsd: items.reduce((sum, item) => sum + item.amountUsd, 0),
    items
  }
}

function formatReportDay(dateOnly: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateOnly)
    ? `${dateOnly.slice(8, 10)}/${dateOnly.slice(5, 7)}/${dateOnly.slice(0, 4)}`
    : dateOnly
}

export function formatTodayRevenueReport(report: TodayRevenueReport): string {
  if (report.items.length === 0) {
    return `📊 Hôm nay (${formatReportDay(report.day)}) chưa có doanh thu nào được ghi.`
  }
  const maxNameLength = Math.max(4, ...report.items.map((item) => Array.from(item.projectName).length))
  const lines = [
    `📊 Doanh thu ngày ${formatReportDay(report.day)} – các hạng mục`,
    ...report.items.map(
      (item) => `• ${item.projectName.padEnd(maxNameLength)} ${formatUsd(item.amountUsd, true)}`
    ),
    `${'Tổng'.padEnd(maxNameLength + 2)} ${formatUsd(report.totalUsd, true)}`
  ]
  return lines.join('\n')
}

/** Tuần đã chốt ghi vào snapshot của chính tuần đó, không ảnh hưởng tuần khác. */
function writeTarget(start: string, value: number | null, now: Date): void {
  const closed = getClosedWeek(start)
  logEdit('week_target', start, closed ? closed.targetUsd : inheritedTargetUsd(start), value)
  if (closed) {
    setClosedWeekTarget(start, value)
  } else if (value === null) {
    deleteWeekTargetRow(start)
  } else {
    setWeekTargetRow(start, value, now.toISOString())
  }
}

export type WeekTargetResult = { weekStart: string; targetUsd: number | null }

export function setWeekTarget(weekStart: string, targetUsd: number, now: Date = new Date()): WeekTargetResult {
  const start = weekStartOf(weekStart)
  assertWeekEditable(start, getClosedWeek(start) !== null, now)
  const value = assertValidAmount(targetUsd, 'Mục tiêu tuần')
  if (value > MAX_TARGET_USD) {
    throw new RevenueWeekError('INVALID', `Mục tiêu tuần tối đa ${MAX_TARGET_USD.toLocaleString('en-US')}`)
  }
  writeTarget(start, value, now)
  return { weekStart: start, targetUsd: getClosedWeek(start)?.targetUsd ?? inheritedTargetUsd(start) }
}

export function clearWeekTarget(weekStart: string, now: Date = new Date()): WeekTargetResult {
  const start = weekStartOf(weekStart)
  assertWeekEditable(start, getClosedWeek(start) !== null, now)
  writeTarget(start, null, now)
  return { weekStart: start, targetUsd: inheritedTargetUsd(start) }
}
