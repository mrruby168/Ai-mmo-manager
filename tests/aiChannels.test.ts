import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../src/main/ipc/guard', () => ({ broadcastToRenderers: vi.fn() }))
vi.mock('../src/main/services/logger', () => ({ logInfo: vi.fn(), logError: vi.fn() }))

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
import { cancelAiChannel, cancelAiTask, runAiTask } from '../src/main/ai/aiTaskRunner'
import { aiCancelPayload } from '../src/main/ipc/payloadSchemas'
import { deriveRunningTasks, isChannelBusy } from '../src/shared/lockView'
import type { LockTask } from '../src/shared/types'

beforeEach(() => {
  resetLockForTests()
})

describe('AI channel (chat): lock manager', () => {
  it('rejects a second task on the chat channel', () => {
    acquireAiLock('chat-1', 'Chat Box', 'chat')
    expect(getRunningAiTasks().map((task) => task.channel)).toEqual(['chat'])
    expect(getLockState().owner).toBe('ai')

    try {
      acquireAiLock('chat-2', 'Chat Box', 'chat')
      expect.unreachable('cùng kênh phải ném AI_BUSY')
    } catch (error) {
      expect(error).toBeInstanceOf(LockError)
      expect((error as LockError).code).toBe('AI_BUSY')
    }

    // Không truyền kênh = hành vi cũ: xung đột với mọi tác vụ đang chạy.
    expect(() => acquireAiLock('legacy-1', 'Tác vụ cũ')).toThrow(LockError)
    releaseAiLock('chat-1')
  })

  it('a task without a channel blocks the chat channel until released', () => {
    acquireAiLock('legacy-1', 'Tác vụ cũ')

    expect(() => acquireAiLock('chat-1', 'chat', 'chat')).toThrow(LockError)
    expect(canStartAiTask('chat')).toEqual({ ok: false, reason: 'AI đang thực thi tác vụ khác' })

    releaseAiLock('legacy-1')
    expect(getLockState().owner).toBe('none')
  })

  it('owner "ai" chỉ giữ đến khi tác vụ cuối kết thúc', () => {
    acquireAiLock('chat-1', 'Chat Box', 'chat')

    expect(getLockState()).toMatchObject({ owner: 'ai', taskId: 'chat-1', label: 'Chat Box' })

    releaseAiLock('chat-1')
    expect(getLockState()).toEqual({
      owner: 'none',
      taskId: null,
      label: null,
      startedAt: null,
      userEditing: false
    })
  })

  it('does not emit when releasing an unknown task id', () => {
    const listener = vi.fn()
    const unsubscribe = onLockChanged(listener)
    acquireAiLock('chat-1', 'Chat Box', 'chat')
    expect(listener).toHaveBeenCalledTimes(1)

    releaseAiLock('khong-ton-tai')
    expect(listener).toHaveBeenCalledTimes(1)
    expect(getLockState().owner).toBe('ai')

    releaseAiLock('chat-1')
    expect(listener).toHaveBeenCalledTimes(2)
    unsubscribe()
  })

  it('chat không chạy được khi kênh bận hoặc người dùng đang chỉnh sửa', () => {
    acquireAiLock('chat-1', 'Chat Box', 'chat')
    expect(canStartAiTask('chat')).toEqual({ ok: false, reason: 'AI đang thực thi tác vụ khác' })
    releaseAiLock('chat-1')

    beginUserEditing()
    expect(canStartAiTask('chat')).toEqual({ ok: false, reason: 'Hoàn tất chỉnh sửa trước khi chạy AI' })
    expect(() => acquireAiLock('chat-1', 'Chat Box', 'chat')).toThrow(/chỉnh sửa/)
    endUserEditing()
  })
})

describe('AI channel (chat): cancel', () => {
  it('cancelAiChannel(chat) hủy tác vụ chat đang chạy', async () => {
    let aborted = false
    const task = runAiTask(
      'Chat Box',
      'chat',
      (signal) =>
        new Promise<void>((resolve) => {
          signal.addEventListener('abort', () => {
            aborted = true
            resolve()
          })
        })
    )

    expect(getRunningAiTasks().map((t) => t.channel)).toEqual(['chat'])
    expect(cancelAiChannel('chat')).toBe(true)
    await task
    expect(aborted).toBe(true)
    expect(getLockState().owner).toBe('none')
    expect(cancelAiChannel('chat')).toBe(false)
  })

  it('truyền scopes vào tác vụ đang chạy để khóa đúng tab', async () => {
    const task = runAiTask(
      'Chat Box',
      'chat',
      (signal) =>
        new Promise<void>((resolve) => {
          signal.addEventListener('abort', () => resolve())
        }),
      { scopes: ['sales'] }
    )

    expect(getRunningAiTasks()[0]?.scopes).toEqual(['sales'])
    expect(() => assertUserCanMutate(['mmo'])).not.toThrow()
    expect(() => assertUserCanMutate(['sales'])).toThrow(/AI đang xử lý tab này/)
    expect(cancelAiTask()).toBe(true)
    await task
  })

  it('rejects a second chat task through runAiTask', async () => {
    const first = runAiTask(
      'Chat Box',
      'chat',
      (signal) =>
        new Promise<void>((resolve) => {
          signal.addEventListener('abort', () => resolve())
        })
    )

    await expect(runAiTask('Chat Box', 'chat', () => new Promise<void>(() => {}))).rejects.toBeInstanceOf(LockError)

    expect(cancelAiTask()).toBe(true)
    await first
  })
})

describe('AI channel (chat): cancel payload schema', () => {
  it('accepts empty payloads and the chat channel, rejects others', () => {
    expect(aiCancelPayload.parse(undefined)).toBeUndefined()
    expect(aiCancelPayload.parse({})).toEqual({})
    expect(aiCancelPayload.parse({ channel: 'chat' })).toEqual({ channel: 'chat' })
    expect(() => aiCancelPayload.parse({ channel: 'news' })).toThrow()
    expect(() => aiCancelPayload.parse({ channel: 'other' })).toThrow()
    expect(() => aiCancelPayload.parse('chat')).toThrow()
  })
})

describe('AI channel (chat): lock view helpers', () => {
  const legacyLock = {
    owner: 'ai' as const,
    taskId: 'chat-1',
    label: 'Chat Box',
    startedAt: '2026-11-11T00:00:00.000Z',
    userEditing: false
  }

  it('prefers the tasks array and falls back to the legacy single task', () => {
    const tasks: LockTask[] = [{ taskId: 'chat-1', channel: 'chat', scopes: ['sales'], label: 'Chat Box', startedAt: 'x' }]
    expect(deriveRunningTasks({ ...legacyLock, tasks })).toBe(tasks)
    expect(deriveRunningTasks(legacyLock)).toEqual([
      { taskId: 'chat-1', channel: null, scopes: [], label: 'Chat Box', startedAt: '2026-11-11T00:00:00.000Z' }
    ])
    expect(
      deriveRunningTasks({ owner: 'none', taskId: null, label: null, startedAt: null, userEditing: false })
    ).toEqual([])
  })

  it('marks chat busy for its own tasks and for channel-less tasks', () => {
    const tasks: LockTask[] = [{ taskId: 'chat-1', channel: 'chat', scopes: ['sales'], label: 'Chat Box', startedAt: 'y' }]
    expect(isChannelBusy(tasks, 'chat')).toBe(true)
    expect(isChannelBusy([], 'chat')).toBe(false)

    const legacyTasks: LockTask[] = [{ taskId: 'legacy', channel: null, scopes: [], label: 'Tác vụ cũ', startedAt: 'z' }]
    expect(isChannelBusy(legacyTasks, 'chat')).toBe(true)
  })
})
