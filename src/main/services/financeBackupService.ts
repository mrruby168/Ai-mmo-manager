import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { app } from 'electron'
import { FinanceBackup, FINANCE_KIND, FINANCE_SCHEMA_VERSION, defaultFinanceFileName, financeBackupSchema } from '@shared/financeBackup'
import type { ProjectCategory } from '@shared/constants'
import { normalizeNameKey } from '@shared/normalize'
import { weekEndOf, weekStartOf } from '@shared/week'
import { formatZodError as formatSharedZodError } from '@shared/coerce'
import type { FinanceImportPreview } from '@shared/types'
import { getDatabase, getDatabasePath, withTransaction } from '../db/connection'
import { insertActivity } from '../db/activityRepo'
import { getWeekTargetRow, setWeekTargetRow, upsertDay } from '../db/revenueDayRepo'
import { getClosedWeek, insertClosedWeek } from '../db/revenueWeekRepo'
import { listProjects } from '../db/projectsRepo'

export class FinanceError extends Error {
  readonly code: 'INVALID' | 'UNRESOLVED'
  constructor(code: 'INVALID' | 'UNRESOLVED', message: string) {
    super(message)
    this.name = 'FinanceError'
    this.code = code
  }
}

export interface FinanceExportCounts {
  revenueDays: number
  weekTargets: number
  closedWeeks: number
  activities: number
}

export interface FinanceImportOptions {
  dryRun: boolean
  overwrite: boolean
  skipUnresolved: boolean
  filePath?: string | null
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function nameKeyForImport(name: string): string {
  return normalizeNameKey(name) || name.trim().toLowerCase()
}

function projectKey(category: ProjectCategory, projectName: string): string {
  return `${category}\u0000${nameKeyForImport(projectName)}`
}

export function defaultFinanceExportDirectory(): string {
  return app.getPath('downloads')
}

/** Chỉ đọc DB, xuất toàn bộ doanh thu & lịch sử theo định dạng v1.0 với thứ tự ổn định. */
export function buildFinanceExport(now: Date = new Date()): FinanceBackup {
  const database = getDatabase()
  const dayRows = database
    .prepare(
      `SELECT p.category AS category, p.name AS project_name, d.day AS day, d.amount_usd AS amount_usd, d.note AS note
       FROM revenue_days d JOIN projects p ON p.id = d.project_id
       ORDER BY d.day ASC, p.category ASC, p.name COLLATE NOCASE ASC`
    )
    .all() as Array<Record<string, unknown>>
  const targetRows = database
    .prepare('SELECT week_start, target_usd FROM revenue_week_targets ORDER BY week_start ASC')
    .all() as Array<Record<string, unknown>>
  const weekRows = database
    .prepare('SELECT week_start, total_usd, closed_at, target_usd FROM revenue_weeks ORDER BY week_start ASC')
    .all() as Array<Record<string, unknown>>
  const snapshotRows = database
    .prepare(
      'SELECT week_start, category, project_name, amount_usd FROM revenue_week_rows ORDER BY week_start ASC, category ASC, project_name COLLATE NOCASE ASC'
    )
    .all() as Array<Record<string, unknown>>
  const activityRows = database
    .prepare(
      'SELECT category, content, amount_usd, created_at, updated_at FROM activity_logs ORDER BY created_at ASC, rowid ASC'
    )
    .all() as Array<Record<string, unknown>>

  const rowsByWeek = new Map<string, FinanceBackup['closedWeeks'][number]['rows']>()
  for (const row of snapshotRows) {
    const weekStart = String(row.week_start)
    const entry = {
      category: String(row.category) as ProjectCategory,
      projectName: String(row.project_name),
      amountUsd: Number(row.amount_usd)
    }
    const list = rowsByWeek.get(weekStart) ?? []
    list.push(entry)
    rowsByWeek.set(weekStart, list)
  }

  return financeBackupSchema.parse({
    schemaVersion: FINANCE_SCHEMA_VERSION,
    kind: FINANCE_KIND,
    exportedAt: now.toISOString(),
    revenueDays: dayRows.map((row) => ({
      category: String(row.category) as ProjectCategory,
      projectName: String(row.project_name),
      day: String(row.day),
      amountUsd: Number(row.amount_usd),
      note: String(row.note ?? '')
    })),
    weekTargets: targetRows.map((row) => ({
      weekStart: String(row.week_start),
      targetUsd: row.target_usd === null ? null : Number(row.target_usd)
    })),
    closedWeeks: weekRows.map((row) => ({
      weekStart: String(row.week_start),
      totalUsd: Number(row.total_usd),
      closedAt: String(row.closed_at),
      targetUsd: row.target_usd === null || row.target_usd === undefined ? null : Number(row.target_usd),
      rows: rowsByWeek.get(String(row.week_start)) ?? []
    })),
    activities: activityRows.map((row) => ({
      category: row.category === null || row.category === undefined ? null : (String(row.category) as ProjectCategory),
      content: String(row.content),
      amountUsd: row.amount_usd === null || row.amount_usd === undefined ? null : Number(row.amount_usd),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at)
    }))
  })
}

export function exportFinanceToFile(targetPath?: string): { filePath: string; counts: FinanceExportCounts } {
  const payload = buildFinanceExport()
  const filePath = targetPath ?? join(defaultFinanceExportDirectory(), defaultFinanceFileName())
  mkdirSync(dirname(filePath), { recursive: true })
  writeFileSync(filePath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8')
  return {
    filePath,
    counts: {
      revenueDays: payload.revenueDays.length,
      weekTargets: payload.weekTargets.length,
      closedWeeks: payload.closedWeeks.length,
      activities: payload.activities.length
    }
  }
}

function assertFinanceKind(raw: unknown): FinanceBackup {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new FinanceError('INVALID', 'Không phải file Doanh thu & lịch sử (thiếu kind/schemaVersion)')
  }
  const record = raw as Record<string, unknown>
  if (record.kind !== FINANCE_KIND || record.schemaVersion !== FINANCE_SCHEMA_VERSION) {
    if (Array.isArray(record.projects) || Array.isArray(raw)) {
      throw new FinanceError('INVALID', 'Đây là file danh sách dự án. Hãy chọn loại "Danh sách dự án" khi nhập.')
    }
    if (typeof record.kind === 'string' || typeof record.schemaVersion === 'string') {
      throw new FinanceError('INVALID', 'Không phải file Doanh thu & lịch sử (thiếu kind/schemaVersion)')
    }
    throw new FinanceError('INVALID', 'Không phải file Doanh thu & lịch sử (thiếu kind/schemaVersion)')
  }
  try {
    return financeBackupSchema.parse(raw)
  } catch (error) {
    const message = error instanceof Error ? formatSharedZodError(error as never) : 'Dữ liệu không hợp lệ'
    throw new FinanceError('INVALID', message)
  }
}

interface ResolvedProject {
  id: string
  name: string
  category: ProjectCategory
}

function buildProjectIndex(): Map<string, ResolvedProject> {
  const index = new Map<string, ResolvedProject>()
  for (const project of listProjects()) {
    index.set(projectKey(project.category, project.name), {
      id: project.id,
      name: project.name,
      category: project.category
    })
  }
  return index
}

function emptyPreview(filePath: string | null, dryRun: boolean): FinanceImportPreview {
  return {
    canceled: false,
    filePath,
    dryRun,
    revenueDays: { toAdd: 0, skippedExisting: 0, overwritten: 0, skippedClosedWeek: 0 },
    weekTargets: { toAdd: 0, skippedExisting: 0, overwritten: 0 },
    closedWeeks: { toAdd: 0, skippedAlreadyClosed: 0 },
    activities: { toAdd: 0, skippedDuplicate: 0 },
    unresolvedProjects: [],
    unresolvedTotal: 0,
    backupPath: null
  }
}

/** Tính trước kết quả nhập mà không ghi gì (dùng cho cả dry-run lẫn apply). */
export function previewFinanceImport(raw: unknown, options: FinanceImportOptions): FinanceImportPreview {
  const payload = assertFinanceKind(raw)
  const preview = emptyPreview(options.filePath ?? null, options.dryRun)
  const projectIndex = buildProjectIndex()
  const unresolved = new Map<string, string>()
  const noteUnresolved = (category: ProjectCategory, projectName: string): void => {
    const label = `${categoryLabel(category)} · ${projectName.trim()}`
    unresolved.set(projectKey(category, projectName), label)
  }
  const weeksAlreadyClosed = new Set(
    (getDatabase().prepare('SELECT week_start FROM revenue_weeks ORDER BY week_start ASC').all() as Array<{ week_start: string }>).map(
      (row) => String(row.week_start)
    )
  )

  for (const week of payload.closedWeeks) {
    if (weeksAlreadyClosed.has(week.weekStart)) {
      preview.closedWeeks.skippedAlreadyClosed += 1
      continue
    }
    preview.closedWeeks.toAdd += 1
    for (const row of week.rows) {
      if (!projectIndex.has(projectKey(row.category, row.projectName))) {
        noteUnresolved(row.category, row.projectName)
      }
    }
  }

  const existingDays = new Set(
    (getDatabase().prepare('SELECT project_id, day FROM revenue_days').all() as Array<Record<string, unknown>>).map(
      (row) => `${String(row.project_id)}\u0000${String(row.day)}`
    )
  )
  for (const day of payload.revenueDays) {
    if (!(day.amountUsd > 0)) {
      continue
    }
    const project = projectIndex.get(projectKey(day.category, day.projectName))
    if (!project) {
      noteUnresolved(day.category, day.projectName)
      continue
    }
    if (weeksAlreadyClosed.has(weekStartOf(day.day))) {
      preview.revenueDays.skippedClosedWeek += 1
      continue
    }
    if (existingDays.has(`${project.id}\u0000${day.day}`)) {
      if (options.overwrite) {
        preview.revenueDays.overwritten += 1
      } else {
        preview.revenueDays.skippedExisting += 1
      }
    } else {
      preview.revenueDays.toAdd += 1
    }
  }

  for (const target of payload.weekTargets) {
    if (getWeekTargetRow(target.weekStart)) {
      if (options.overwrite) {
        preview.weekTargets.overwritten += 1
      } else {
        preview.weekTargets.skippedExisting += 1
      }
    } else {
      preview.weekTargets.toAdd += 1
    }
  }

  const existingActivities = new Set(
    (
      getDatabase()
        .prepare('SELECT category, content, amount_usd, created_at FROM activity_logs')
        .all() as Array<Record<string, unknown>>
    ).map(
      (row) =>
        `${row.category === null ? '<null>' : String(row.category)}\u0000${String(row.content)}\u0000${String(row.created_at)}\u0000${row.amount_usd === null ? '<null>' : Number(row.amount_usd)}`
    )
  )
  for (const activity of payload.activities) {
    const key = `${activity.category === null ? '<null>' : activity.category}\u0000${activity.content.trim()}\u0000${activity.createdAt}\u0000${activity.amountUsd === null ? '<null>' : activity.amountUsd}`
    if (existingActivities.has(key)) {
      preview.activities.skippedDuplicate += 1
    } else {
      preview.activities.toAdd += 1
      existingActivities.add(key)
    }
  }

  preview.unresolvedProjects = [...unresolved.values()].slice(0, 50)
  preview.unresolvedTotal = unresolved.size
  return preview
}

function categoryLabel(category: ProjectCategory): string {
  if (category === 'event_mmo') return 'Sales'
  if (category === 'airdrop') return 'MMO'
  return 'AI Work'
}

function backupBeforeFinanceImport(): string | null {
  const path = getDatabasePath()
  if (!path || path === ':memory:') {
    return null
  }
  const databaseDir = dirname(path)
  const backupDir = join(databaseDir, 'backups')
  mkdirSync(backupDir, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const backupPath = join(backupDir, `mmo-manager-before-finance-import-${stamp}.db`)
  getDatabase().prepare('VACUUM INTO ?').run(backupPath)
  if (!existsSync(backupPath)) {
    throw new FinanceError('INVALID', 'Không tạo được bản sao lưu trước khi nhập. Hãy kiểm tra thư mục dữ liệu.')
  }
  return backupPath
}

/** Nhập thật (merge chỉ-thêm) trong một transaction; sao lưu DB trước khi ghi nếu có dữ liệu để ghi. */
export function applyFinanceImport(raw: unknown, options: FinanceImportOptions): FinanceImportPreview {
  const preview = previewFinanceImport(raw, { ...options, dryRun: false })
  if (preview.unresolvedTotal > 0 && !options.skipUnresolved) {
    throw new FinanceError(
      'UNRESOLVED',
      `Có ${preview.unresolvedTotal} dự án trong file chưa tồn tại ở máy này. Hãy nhập file danh sách dự án trước, hoặc chọn 'Bỏ qua dòng thuộc dự án chưa có'.`
    )
  }
  const hasWork =
    preview.revenueDays.toAdd + preview.revenueDays.overwritten > 0 ||
    preview.weekTargets.toAdd + preview.weekTargets.overwritten > 0 ||
    preview.closedWeeks.toAdd > 0 ||
    preview.activities.toAdd > 0
  const backupPath = hasWork ? backupBeforeFinanceImport() : null
  preview.backupPath = backupPath
  if (!hasWork) {
    preview.dryRun = false
    return preview
  }

  const payload = assertFinanceKind(raw)
  const projectIndex = buildProjectIndex()
  const weeksAlreadyClosed = new Set(
    (getDatabase().prepare('SELECT week_start FROM revenue_weeks ORDER BY week_start ASC').all() as Array<{ week_start: string }>).map(
      (row) => String(row.week_start)
    )
  )
  const nowIso = new Date().toISOString()

  withTransaction(() => {
    for (const week of payload.closedWeeks) {
      if (getClosedWeek(week.weekStart)) {
        continue
      }
      const rows: Array<{ projectId: string; projectName: string; category: ProjectCategory; amountUsd: number }> = []
      for (const row of week.rows) {
        const project = projectIndex.get(projectKey(row.category, row.projectName))
        if (!project) {
          continue
        }
        rows.push({
          projectId: project.id,
          projectName: project.name,
          category: project.category,
          amountUsd: round2(row.amountUsd)
        })
      }
      insertClosedWeek(week.weekStart, weekEndOf(week.weekStart), round2(week.totalUsd), week.closedAt, rows, week.targetUsd)
    }

    for (const day of payload.revenueDays) {
      if (!(day.amountUsd > 0)) {
        continue
      }
      const project = projectIndex.get(projectKey(day.category, day.projectName))
      if (!project) {
        continue
      }
      if (weeksAlreadyClosed.has(weekStartOf(day.day))) {
        continue
      }
      const existing = getDatabase()
        .prepare('SELECT amount_usd FROM revenue_days WHERE project_id = ? AND day = ?')
        .get(project.id, day.day) as { amount_usd: number } | undefined
      if (existing && !options.overwrite) {
        continue
      }
      upsertDay(project.id, day.day, round2(day.amountUsd), day.note, nowIso)
    }

    for (const target of payload.weekTargets) {
      if (target.targetUsd === null) {
        continue
      }
      const exists = getWeekTargetRow(target.weekStart) !== null
      if (!exists || options.overwrite) {
        setWeekTargetRow(target.weekStart, round2(target.targetUsd), nowIso)
      }
    }

    const existingActivities = new Set(
      (
        getDatabase()
          .prepare('SELECT category, content, amount_usd, created_at FROM activity_logs')
          .all() as Array<Record<string, unknown>>
      ).map(
        (row) =>
          `${row.category === null ? '<null>' : String(row.category)}\u0000${String(row.content)}\u0000${String(row.created_at)}\u0000${row.amount_usd === null ? '<null>' : Number(row.amount_usd)}`
      )
    )
    for (const activity of payload.activities) {
      const key = `${activity.category === null ? '<null>' : activity.category}\u0000${activity.content.trim()}\u0000${activity.createdAt}\u0000${activity.amountUsd === null ? '<null>' : activity.amountUsd}`
      if (existingActivities.has(key)) {
        continue
      }
      insertActivity(randomUUID(), {
        category: activity.category,
        content: activity.content.trim(),
        amountUsd: activity.amountUsd === null ? null : round2(activity.amountUsd),
        createdAt: activity.createdAt
      }, activity.updatedAt)
      existingActivities.add(key)
    }
  })

  preview.dryRun = false
  return preview
}
