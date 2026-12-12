import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  acquireAiLock,
  assertUserCanMutate,
  beginUserEditing,
  canStartAiTask,
  endUserEditing,
  getLockState,
  getRunningAiTasks,
  LockError,
  onLockChanged,
  releaseAiLock,
  resetLockForTests
} from '../src/main/services/lockManager'

beforeEach(() => {
  resetLockForTests()
})

describe('lock manager', () => {
  it('starts idle and can be acquired by AI', () => {
    expect(getLockState()).toEqual({ owner: 'none', taskId: null, label: null, startedAt: null, userEditing: false })

    acquireAiLock('task-1', 'Scan Project')
    const state = getLockState()
    expect(state.owner).toBe('ai')
    expect(state.taskId).toBe('task-1')
    expect(state.label).toBe('Scan Project')
    expect(state.startedAt).not.toBeNull()
  })

  it('blocks user mutations and user editing while AI runs', () => {
    acquireAiLock('task-1', 'Scan Project')

    expect(() => assertUserCanMutate()).toThrow(LockError)
    expect(() => beginUserEditing()).toThrow(/AI đang thực thi/)
    expect(canStartAiTask()).toEqual({ ok: false, reason: 'AI đang thực thi tác vụ khác' })
  })

  it('prevents AI from starting while the user is editing', () => {
    beginUserEditing()
    expect(getLockState().userEditing).toBe(true)

    try {
      acquireAiLock('task-2', 'Check News')
      expect.unreachable('acquireAiLock phải ném lỗi')
    } catch (error) {
      expect(error).toBeInstanceOf(LockError)
      expect((error as LockError).code).toBe('USER_EDITING')
    }

    endUserEditing()
    expect(canStartAiTask()).toEqual({ ok: true })
    expect(() => acquireAiLock('task-2', 'Check News')).not.toThrow()
  })

  it('releases only the matching task and notifies listeners', () => {
    const listener = vi.fn()
    const unsubscribe = onLockChanged(listener)

    acquireAiLock('task-1', 'Scan Project')
    expect(listener).toHaveBeenCalledTimes(1)

    releaseAiLock('other-task')
    expect(getLockState().owner).toBe('ai')

    releaseAiLock('task-1')
    expect(getLockState().owner).toBe('none')
    expect(listener).toHaveBeenCalledTimes(2)

    unsubscribe()
  })

  it('chỉ chặn ghi ở tab có scope giao nhau với tác vụ đang chạy', () => {
    acquireAiLock('chat-1', 'Chat Box', 'chat', ['sales'])

    // Tab khác và mảng rỗng không bị chặn.
    expect(() => assertUserCanMutate(['mmo'])).not.toThrow()
    expect(() => assertUserCanMutate([])).not.toThrow()
    // Tab trùng scope (kể cả khi khai báo kèm tab khác) bị chặn với thông điệp theo tab.
    expect(() => assertUserCanMutate(['sales'])).toThrow(/AI đang xử lý tab này/)
    expect(() => assertUserCanMutate(['dashboard', 'sales'])).toThrow(LockError)
    // 'all' và không truyền scope (hành vi cũ) đều chặn khi có tác vụ.
    expect(() => assertUserCanMutate('all')).toThrow(LockError)
    expect(() => assertUserCanMutate()).toThrow(LockError)

    releaseAiLock('chat-1')
    expect(() => assertUserCanMutate(['sales'])).not.toThrow()
  })

  it('tác vụ không có scope không chặn tab nào', () => {
    acquireAiLock('chat-1', 'Chat Box', 'chat')

    expect(() => assertUserCanMutate(['sales'])).not.toThrow()
    expect(() => assertUserCanMutate(['revenue'])).not.toThrow()
    expect(() => assertUserCanMutate('all')).toThrow(LockError)
  })

  it('lưu scopes của tác vụ đang chạy', () => {
    acquireAiLock('chat-1', 'Chat Box', 'chat', ['mmo', 'revenue'])
    expect(getRunningAiTasks()[0]?.scopes).toEqual(['mmo', 'revenue'])
  })
})
