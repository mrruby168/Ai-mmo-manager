import { targetInputSchema } from '@shared/schemas'
import type { DashboardData, DashboardTarget } from '@shared/types'
import { weekStartOf } from '@shared/week'
import { withTransaction } from '../db/connection'
import { sumWeekTotal } from '../db/revenueDayRepo'
import { listClosedWeeks } from '../db/revenueWeekRepo'
import { deleteTarget, getTarget, insertTarget, listTargets, updateTarget } from '../db/targetsRepo'
import type { TargetFields } from '../db/targetsRepo'

export type DashboardErrorCode = 'NOT_FOUND'

export class DashboardError extends Error {
  readonly code: DashboardErrorCode

  constructor(code: DashboardErrorCode, message: string) {
    super(message)
    this.name = 'DashboardError'
    this.code = code
  }
}

export function getDashboard(): DashboardData {
  const weeks = listClosedWeeks(12)
    .slice()
    .reverse()
    .map((week) => ({ weekStart: week.weekStart, weekEnd: week.weekEnd, totalUsd: week.totalUsd }))
  return {
    weeks,
    currentWeek: {
      weekStart: weekStartOf(new Date()),
      totalUsd: sumWeekTotal(weekStartOf(new Date()))
    },
    targets: listTargets()
  }
}

export function createTarget(rawInput: unknown): DashboardTarget {
  const input = targetInputSchema.parse(rawInput)
  const fields: TargetFields = {
    title: input.title,
    targetValue: input.targetValue ?? null,
    currentValue: input.currentValue ?? null,
    unit: input.unit ?? '',
    isDone: input.isDone ?? false,
    sortOrder: input.sortOrder ?? 0
  }
  const now = new Date().toISOString()
  return withTransaction(() => {
    const id = insertTarget(fields, now)
    const created = getTarget(id)
    if (!created) {
      throw new DashboardError('NOT_FOUND', 'Không tìm thấy mục tiêu vừa thêm')
    }
    return created
  })
}

export function updateTargetById(id: number, rawInput: unknown): DashboardTarget {
  const input = targetInputSchema.partial().parse(rawInput)
  const existing = getTarget(id)
  if (!existing) {
    throw new DashboardError('NOT_FOUND', 'Không tìm thấy mục tiêu cần sửa')
  }
  const fields: TargetFields = {
    title: input.title ?? existing.title,
    targetValue: input.targetValue !== undefined ? input.targetValue : existing.targetValue,
    currentValue: input.currentValue !== undefined ? input.currentValue : existing.currentValue,
    unit: input.unit ?? existing.unit,
    isDone: input.isDone ?? existing.isDone,
    sortOrder: input.sortOrder ?? existing.sortOrder
  }
  const now = new Date().toISOString()
  return withTransaction(() => {
    updateTarget(id, fields, now)
    const updated = getTarget(id)
    if (!updated) {
      throw new DashboardError('NOT_FOUND', 'Không tìm thấy mục tiêu vừa sửa')
    }
    return updated
  })
}

export function deleteTargetById(id: number): void {
  if (!getTarget(id)) {
    throw new DashboardError('NOT_FOUND', 'Không tìm thấy mục tiêu cần xóa')
  }
  deleteTarget(id)
}
