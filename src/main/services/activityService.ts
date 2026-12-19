import { randomUUID } from 'node:crypto'
import { activityBatchSchema, activityCreateSchema, activityUpdateSchema } from '@shared/schemas'
import type { ActivityLogEntry } from '@shared/types'
import { withTransaction } from '../db/connection'
import { deleteActivity as repoDelete, getActivity, insertActivity, listActivities, updateActivity } from '../db/activityRepo'
import { logEdit } from './fullEdit'

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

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
  const input = activityCreateSchema.parse(rawInput)
  const id = randomUUID()
  const now = new Date().toISOString()
  return withTransaction(() => {
    insertActivity(
      id,
      { category: input.category, content: input.content, amountUsd: round2(input.amountUsd) },
      now
    )
    const created = getActivity(id)
    if (!created) {
      throw new ActivityError('NOT_FOUND', 'Không đọc lại được hoạt động vừa thêm')
    }
    return created
  })
}

/**
 * Thêm nhiều sự kiện trong MỘT transaction (đường khung chat, không qua LLM).
 * Cùng một mốc `now` cho cả lô; chèn ngược thứ tự nhập để danh sách hiện dòng đầu của người dùng ở trên cùng.
 */
export function createActivities(rawInput: unknown): ActivityLogEntry[] {
  const input = activityBatchSchema.parse(rawInput)
  const now = new Date().toISOString()
  const ids = input.items.map(() => randomUUID())
  return withTransaction(() => {
    for (let index = input.items.length - 1; index >= 0; index--) {
      const item = input.items[index] as (typeof input.items)[number]
      insertActivity(
        ids[index] as string,
        { category: item.category, content: item.content, amountUsd: round2(item.amountUsd) },
        now
      )
    }
    return ids.map((id) => {
      const entry = getActivity(id)
      if (!entry) {
        throw new ActivityError('NOT_FOUND', 'Không đọc lại được hoạt động vừa thêm')
      }
      return entry
    })
  })
}

export function updateActivityById(id: string, rawInput: unknown): ActivityLogEntry {
  const input = activityUpdateSchema.parse(rawInput)
  const existing = getActivity(id)
  if (!existing) {
    throw new ActivityError('NOT_FOUND', 'Không tìm thấy hoạt động cần sửa')
  }
  return withTransaction(() => {
    const nextCreatedAt = input.createdAt ?? existing.createdAt
    updateActivity(
      id,
      {
        category: input.category ?? existing.category,
        content: input.content ?? existing.content,
        amountUsd: input.amountUsd !== undefined ? round2(input.amountUsd) : existing.amountUsd,
        createdAt: nextCreatedAt
      },
      new Date().toISOString()
    )
    if (nextCreatedAt !== existing.createdAt) {
      logEdit('activity_logs', id, existing.createdAt, nextCreatedAt)
    }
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
