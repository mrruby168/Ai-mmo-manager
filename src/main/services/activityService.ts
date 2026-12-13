import { randomUUID } from 'node:crypto'
import { activityInputSchema } from '@shared/schemas'
import type { ActivityLogEntry } from '@shared/types'
import { withTransaction } from '../db/connection'
import { deleteActivity as repoDelete, getActivity, insertActivity, listActivities, updateActivity } from '../db/activityRepo'

export type ActivityErrorCode = 'NOT_FOUND'

export class ActivityError extends Error {
  readonly code: ActivityErrorCode

  constructor(code: ActivityErrorCode, message: string) {
    super(message)
    this.name = 'ActivityError'
    this.code = code
  }
}

export function listActivityLog(limit = 50): ActivityLogEntry[] {
  const safeLimit = Math.min(Math.max(1, Math.floor(limit) || 50), 200)
  return listActivities(safeLimit)
}

export function createActivity(rawInput: unknown): ActivityLogEntry {
  const input = activityInputSchema.parse(rawInput)
  const id = randomUUID()
  const now = new Date().toISOString()
  return withTransaction(() => {
    insertActivity(id, { content: input.content, amountUsd: input.amountUsd ?? null }, now)
    const created = getActivity(id)
    if (!created) {
      throw new ActivityError('NOT_FOUND', 'Không đọc lại được hoạt động vừa thêm')
    }
    return created
  })
}

export function updateActivityById(id: string, rawInput: unknown): ActivityLogEntry {
  const input = activityInputSchema.partial().parse(rawInput)
  const existing = getActivity(id)
  if (!existing) {
    throw new ActivityError('NOT_FOUND', 'Không tìm thấy hoạt động cần sửa')
  }
  return withTransaction(() => {
    updateActivity(
      id,
      {
        content: input.content ?? existing.content,
        amountUsd: input.amountUsd !== undefined ? input.amountUsd : existing.amountUsd
      },
      new Date().toISOString()
    )
    const updated = getActivity(id)
    if (!updated) {
      throw new ActivityError('NOT_FOUND', 'Không tìm thấy hoạt động vừa sửa')
    }
    return updated
  })
}

export function deleteActivityById(id: string): void {
  if (!getActivity(id)) {
    throw new ActivityError('NOT_FOUND', 'Không tìm thấy hoạt động cần xóa')
  }
  repoDelete(id)
}
