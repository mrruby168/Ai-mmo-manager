import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LIMITS } from '../src/shared/constants'
import {
  clearPendingActions,
  consumePendingAction,
  createPendingAction,
  expectedRowVersionsMatch,
  peekPendingAction,
  cancelPendingAction
} from '../src/main/ai/pendingActions'

const sampleInput = {
  type: 'add' as const,
  summary: 'Thêm 1 dự án',
  details: ['+ Test (airdrop)'],
  before: null,
  after: '- Test: https://example.com',
  payload: { type: 'add' as const, items: [] }
}

describe('pendingActions', () => {
  beforeEach(() => {
    clearPendingActions()
    vi.useFakeTimers()
  })

  afterEach(() => {
    clearPendingActions()
    vi.useRealTimers()
  })

  it('creates a pending action with uuid and stores it for later consume', () => {
    const action = createPendingAction(sampleInput)
    expect(action.id).toMatch(/[0-9a-f-]{36}/)
    expect(action.type).toBe('add')
    expect(action.summary).toBe(sampleInput.summary)

    const record = peekPendingAction(action.id)
    expect(record?.payload.type).toBe('add')

    const consumed = consumePendingAction(action.id)
    expect(consumed.action.id).toBe(action.id)
    expect(peekPendingAction(action.id)).toBeNull()

    expect(() => consumePendingAction(action.id)).toThrowError(/đã được thực thi|không tồn tại/)
  })

  it('expires actions after the 30 minute TTL', () => {
    const action = createPendingAction(sampleInput)
    vi.advanceTimersByTime(LIMITS.pendingActionTtlMs + 1)
    expect(peekPendingAction(action.id)).toBeNull()
    expect(() => consumePendingAction(action.id)).toThrowError(/hết hạn/)
  })

  it('cancels a pending action without executing', () => {
    const action = createPendingAction(sampleInput)
    expect(cancelPendingAction(action.id)).toBe(true)
    expect(cancelPendingAction(action.id)).toBe(false)
    expect(peekPendingAction(action.id)).toBeNull()
  })

  it('checks snapshot row versions', () => {
    const action = createPendingAction({
      ...sampleInput,
      type: 'update',
      expectedRowVersions: { PRJ001: 7 },
      payload: { type: 'update', projectId: 'PRJ001', changes: { name: 'Mới' } }
    })
    const record = consumePendingAction(action.id)
    expect(expectedRowVersionsMatch(record, { PRJ001: 7 })).toBe(true)
    expect(expectedRowVersionsMatch(record, { PRJ001: 8 })).toBe(false)
    expect(expectedRowVersionsMatch(record, {})).toBe(false)
  })

  it('tạo và tiêu thụ pending action cho bước (step_add/step_update/step_delete)', () => {
    const added = createPendingAction({
      type: 'step_add',
      summary: 'Thêm bước',
      details: ['- Bước 1'],
      before: null,
      after: 'Bước mới: Bước 1',
      payload: { type: 'step_add', projectId: 'PRJ-1', title: 'Bước 1', content: 'chi tiết' },
      expectedRowVersions: { 'PRJ-1': 3 }
    })
    expect(added.type).toBe('step_add')
    expect(peekPendingAction(added.id)?.payload).toEqual({
      type: 'step_add',
      projectId: 'PRJ-1',
      title: 'Bước 1',
      content: 'chi tiết'
    })
    expect(consumePendingAction(added.id).payload.type).toBe('step_add')

    const updated = createPendingAction({
      type: 'step_update',
      summary: 'Sửa bước',
      details: [],
      before: 'cũ',
      after: 'mới',
      payload: { type: 'step_update', projectId: 'PRJ-1', stepId: 7, title: 'Mới', content: 'mới' }
    })
    expect(peekPendingAction(updated.id)?.payload).toEqual({
      type: 'step_update',
      projectId: 'PRJ-1',
      stepId: 7,
      title: 'Mới',
      content: 'mới'
    })

    const deleted = createPendingAction({
      type: 'step_delete',
      summary: 'Xóa bước',
      details: [],
      before: 'cũ',
      after: 'Sẽ xóa bước này',
      payload: { type: 'step_delete', projectId: 'PRJ-1', stepId: 7 }
    })
    expect(peekPendingAction(deleted.id)?.payload).toEqual({ type: 'step_delete', projectId: 'PRJ-1', stepId: 7 })
  })

  it('limits the number of unconsumed actions to 10', () => {
    for (let index = 0; index < 10; index += 1) {
      createPendingAction(sampleInput)
    }
    expect(() => createPendingAction(sampleInput)).toThrowError(/quá nhiều hành động/)
  })
})
