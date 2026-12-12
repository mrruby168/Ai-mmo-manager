import { describe, expect, it } from 'vitest'
import { deriveRunningTasks, isScopeLocked } from '../src/shared/lockView'
import type { LockTask } from '../src/shared/types'

const task = (overrides: Partial<LockTask> = {}): LockTask => ({
  taskId: 'chat-1',
  channel: 'chat',
  scopes: ['sales'],
  label: 'Chat Box',
  startedAt: '2026-11-11T00:00:00.000Z',
  ...overrides
})

describe('isScopeLocked', () => {
  it('khóa đúng tab có trong scopes của tác vụ', () => {
    expect(isScopeLocked([task()], 'sales')).toBe(true)
    expect(isScopeLocked([task()], 'mmo')).toBe(false)
    expect(isScopeLocked([task({ scopes: ['mmo', 'revenue'] })], 'revenue')).toBe(true)
  })

  it('tác vụ không scope hoặc không có tác vụ nào thì không khóa tab', () => {
    expect(isScopeLocked([task({ scopes: [] })], 'sales')).toBe(false)
    expect(isScopeLocked([], 'sales')).toBe(false)
  })
})

describe('deriveRunningTasks scopes', () => {
  it('payload mới giữ nguyên scopes từ main', () => {
    const tasks = [task()]
    expect(deriveRunningTasks({ owner: 'ai', taskId: 'chat-1', label: 'Chat Box', startedAt: 'x', userEditing: false, tasks })).toBe(tasks)
  })

  it('payload cũ không tasks thì dựng tác vụ legacy với scopes rỗng', () => {
    expect(deriveRunningTasks({ owner: 'ai', taskId: 'chat-1', label: 'Chat Box', startedAt: 'x', userEditing: false })).toEqual([
      { taskId: 'chat-1', channel: null, scopes: [], label: 'Chat Box', startedAt: 'x' }
    ])
  })
})
