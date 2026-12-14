import { formatUsd } from '@shared/format'
import { addDays, dueWeekToClose, todayGmt7, weekDays, weekEndOf, weekStartOf } from '@shared/week'
import type { RevenueDayEntry, RevenueProjectWeekDays, RevenueWeekSummary, RevenueWeekView } from '@shared/types'
import { withTransaction } from '../db/connection'
import { getProject as repoGetProject, listProjects } from '../db/projectsRepo'
import {
  deleteDay,
  deleteWeekTargetRow,
  getInheritedWeekTarget,
  getProjectWeekDays,
  getProjectWeekTotal,
  getWeekTargetRow,
  listDaysUpTo,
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
  listWeekRows,
  setClosedWeekTarget,
  setMetaValue,
  sumClosedForProject,
  sumClosedTotals,
  updateClosedWeekProject
} from '../db/revenueWeekRepo'

export type RevenueWeekErrorCode = 'NOT_FOUND' | 'WEEK_NOT_EDITABLE' | 'INVALID'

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
  return listClosedWeeks(safeLimit)
}

interface OpenCumulative {
  /** projectId → tổng các ngày thuộc tuần chưa chốt, tính đến tuần đang xem. */
  byProject: Map<string, number>
  total: number
}

function openCumulativeUpTo(weekStart: string, closedWeekStarts: ReadonlySet<string>): OpenCumulative {
  const byProject = new Map<string, number>()
  let total = 0
  for (const row of listDaysUpTo(weekEndOf(weekStart))) {
    const rowWeek = weekStartOf(row.day)
    if (rowWeek > weekStart || closedWeekStarts.has(rowWeek)) {
      continue
    }
    total += row.amountUsd
    byProject.set(row.projectId, (byProject.get(row.projectId) ?? 0) + row.amountUsd)
  }
  return { byProject, total }
}

export function getWeekView(weekStart?: string, includeZero = false, now: Date = new Date()): RevenueWeekView {
  const currentStart = weekStartOf(now)
  const start = weekStart === undefined ? currentStart : weekStartOf(weekStart)
  const closedWeek = getClosedWeek(start)
  const closedWeekStarts = new Set(
    listClosedWeeks(520)
      .map((week) => week.weekStart)
      .filter((week) => week <= start)
  )
  const open = openCumulativeUpTo(start, closedWeekStarts)
  const closedTotal = sumClosedTotals(start)
  const cumulativeUsd = closedTotal + open.total

  if (closedWeek) {
    const snapshot = listWeekRows(start)
    const inSnapshot = new Set(snapshot.map((row) => row.projectId))
    // Bật "Hiện cả hạng mục bằng 0": thêm hạng mục chưa có trong ảnh chụp để còn bấm vào nhập bù.
    const missing = includeZero
      ? listProjects()
          .filter((project) => !inSnapshot.has(project.id))
          .map((project) => ({
            projectId: project.id,
            projectName: project.name,
            category: project.category,
            amountUsd: 0
          }))
      : []
    const rows = [...snapshot, ...missing]
      .sort((a, b) => a.projectName.localeCompare(b.projectName, 'vi'))
      .map((row) => ({
        projectId: row.projectId,
        projectName: row.projectName,
        category: row.category,
        amountUsd: row.amountUsd,
        cumulativeUsd: sumClosedForProject(row.projectId, start) + (open.byProject.get(row.projectId) ?? 0)
      }))
    return {
      weekStart: start,
      weekEnd: weekEndOf(start),
      isCurrent: start === currentStart,
      closed: true,
      targetUsd: closedWeek.targetUsd ?? inheritedTargetUsd(start),
      rows,
      totalUsd: closedWeek.totalUsd,
      cumulativeUsd
    }
  }

  const totals = new Map(listProjectWeekSums(start).map((row) => [row.projectId, row.totalUsd]))
  const allRows = listProjects().map((project) => ({
    projectId: project.id,
    projectName: project.name,
    category: project.category,
    amountUsd: totals.get(project.id) ?? 0,
    cumulativeUsd: sumClosedForProject(project.id, start) + (open.byProject.get(project.id) ?? 0)
  }))
  allRows.sort((a, b) => a.projectName.localeCompare(b.projectName, 'vi'))
  const rows = includeZero ? allRows : allRows.filter((row) => row.amountUsd > 0)
  const totalUsd = [...totals.values()].reduce((sum, value) => sum + value, 0)
  return {
    weekStart: start,
    weekEnd: weekEndOf(start),
    isCurrent: start === currentStart,
    closed: false,
    targetUsd: inheritedTargetUsd(start),
    rows,
    totalUsd,
    cumulativeUsd
  }
}

/**
 * Số tiền của tuần đã chốt nhưng KHÔNG có dòng ngày nào (tuần chốt trước khi có `revenue_days`).
 * Trả 0 nếu không thuộc trường hợp này.
 */
function snapshotOnlyAmount(projectId: string, weekStart: string): number {
  if (getProjectWeekTotal(projectId, weekStart) > 0) {
    return 0
  }
  return listWeekRows(weekStart).find((row) => row.projectId === projectId)?.amountUsd ?? 0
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
  const days = getProjectWeekDays(projectId, start)
  const legacyUsd = closed ? snapshotOnlyAmount(projectId, start) : 0
  if (legacyUsd > 0 && days[0]) {
    // Hiển thị tổng cũ ở Thứ Hai để người dùng không vô tình ghi đè thành 0.
    days[0] = { ...days[0], amountUsd: legacyUsd }
  }
  return {
    weekStart: start,
    closed,
    editable: start <= weekStartOf(now),
    days
  }
}

function assertWeekEditable(weekStart: string, now: Date): void {
  if (weekStart > weekStartOf(now)) {
    throw new RevenueWeekError('WEEK_NOT_EDITABLE', 'Không thể sửa tuần chưa diễn ra')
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
  assertWeekEditable(start, now)

  const validDays = new Set(weekDays(start))
  const seen = new Set<string>()
  const entries = daysInput.map((entry) => {
    const day = typeof entry?.day === 'string' ? entry.day : ''
    if (!validDays.has(day)) {
      throw new RevenueWeekError('INVALID', `Ngày ${day || '(trống)'} không thuộc tuần đang xem`)
    }
    if (seen.has(day)) {
      throw new RevenueWeekError('INVALID', `Ngày ${day} bị lặp lại trong dữ liệu gửi lên`)
    }
    seen.add(day)
    const amountUsd = assertValidAmount(entry.amountUsd, `Doanh thu ngày ${day}`)
    const note = typeof entry.note === 'string' ? entry.note.trim() : ''
    if (note.length > MAX_DAY_NOTE_CHARS) {
      throw new RevenueWeekError('INVALID', `Ghi chú ngày ${day} dài tối đa ${MAX_DAY_NOTE_CHARS} ký tự`)
    }
    return { day, amountUsd, note }
  })

  const updatedAt = now.toISOString()
  return withTransaction(() => {
    // Phải tính TRƯỚC khi ghi: chuyển tổng cũ thành dòng Thứ Hai để gửi thiếu ngày cũng không mất tiền.
    const legacyUsd = detail.closed ? snapshotOnlyAmount(projectId, start) : 0
    if (legacyUsd > 0) {
      upsertDay(projectId, start, legacyUsd, '', updatedAt)
    }
    for (const entry of entries) {
      if (entry.amountUsd === 0 && entry.note === '') {
        deleteDay(projectId, entry.day)
      } else {
        upsertDay(projectId, entry.day, entry.amountUsd, entry.note, updatedAt)
      }
    }
    const project = repoGetProject(projectId)
    if (detail.closed && project) {
      updateClosedWeekProject(start, {
        projectId,
        projectName: project.name,
        category: project.category,
        amountUsd: round2(getProjectWeekTotal(projectId, start))
      })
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

export type WeekTargetResult = { weekStart: string; targetUsd: number | null }

/**
 * Mục tiêu được kế thừa sang tuần sau. Trước khi sửa một tuần ĐÃ QUA, ghim giá trị đang áp dụng
 * của tuần kế tiếp để việc sửa lịch sử không âm thầm đổi mục tiêu các tuần sau (kể cả tuần này).
 */
function pinFollowingWeekTarget(weekStart: string, now: Date): void {
  const next = addDays(weekStart, 7)
  if (next > weekStartOf(now) || getWeekTargetRow(next)) {
    return
  }
  const inherited = inheritedTargetUsd(next)
  if (inherited !== null) {
    setWeekTargetRow(next, inherited, now.toISOString())
  }
}

export function setWeekTarget(weekStart: string, targetUsd: number, now: Date = new Date()): WeekTargetResult {
  const start = weekStartOf(weekStart)
  assertWeekEditable(start, now)
  const value = assertValidAmount(targetUsd, 'Mục tiêu tuần')
  if (value > MAX_TARGET_USD) {
    throw new RevenueWeekError('INVALID', `Mục tiêu tuần tối đa ${MAX_TARGET_USD.toLocaleString('en-US')}`)
  }
  withTransaction(() => {
    pinFollowingWeekTarget(start, now)
    setWeekTargetRow(start, value, now.toISOString())
    setClosedWeekTarget(start, value)
  })
  return { weekStart: start, targetUsd: inheritedTargetUsd(start) }
}

export function clearWeekTarget(weekStart: string, now: Date = new Date()): WeekTargetResult {
  const start = weekStartOf(weekStart)
  assertWeekEditable(start, now)
  withTransaction(() => {
    pinFollowingWeekTarget(start, now)
    deleteWeekTargetRow(start)
    setClosedWeekTarget(start, inheritedTargetUsd(start))
  })
  return { weekStart: start, targetUsd: inheritedTargetUsd(start) }
}
