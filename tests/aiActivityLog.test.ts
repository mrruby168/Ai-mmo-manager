import { beforeEach, describe, expect, it, vi } from 'vitest'

const { broadcastToRenderers } = vi.hoisted(() => ({ broadcastToRenderers: vi.fn() }))

vi.mock('electron', () => ({ app: { getPath: () => process.cwd() } }))
vi.mock('../src/main/ipc/guard', () => ({ broadcastToRenderers }))

import {
  AI_LOG_MAX_ENTRIES,
  appendAiLog,
  beginAiLog,
  clearAiLogForTest,
  finishAiLog,
  getAiLog,
  setAiLogProgress
} from '../src/main/ai/aiActivityLog'

beforeEach(() => {
  clearAiLogForTest()
  broadcastToRenderers.mockClear()
})

describe('bộ đệm Activity Log', () => {
  it('bắt đầu tác vụ mới: xóa log cũ và phát sự kiện reset', () => {
    appendAiLog('chat', 'step', 'dòng cũ')
    beginAiLog('chat')

    expect(getAiLog('chat').entries).toEqual([])
    expect(getAiLog('chat').progress).toEqual({ done: 0, total: 0, running: true })
    expect(broadcastToRenderers).toHaveBeenLastCalledWith('ai:log', {
      channel: 'chat',
      reset: true,
      entry: null,
      progress: { done: 0, total: 0, running: true }
    })
  })

  it('ghi thêm dòng và phát sự kiện kèm entry', () => {
    beginAiLog('chat')
    appendAiLog('chat', 'success', 'Lô 1: nhận 2 tin mới')

    const snapshot = getAiLog('chat')
    expect(snapshot.entries).toHaveLength(1)
    expect(snapshot.entries[0]).toMatchObject({
      channel: 'chat',
      level: 'success',
      text: 'Lô 1: nhận 2 tin mới'
    })
    expect(broadcastToRenderers).toHaveBeenLastCalledWith(
      'ai:log',
      expect.objectContaining({
        channel: 'chat',
        reset: false,
        entry: expect.objectContaining({ level: 'success', text: 'Lô 1: nhận 2 tin mới' })
      })
    )
  })

  it('bộ đệm vòng chỉ giữ 200 dòng mới nhất', () => {
    beginAiLog('chat')
    for (let index = 0; index < AI_LOG_MAX_ENTRIES + 5; index += 1) {
      appendAiLog('chat', 'step', `dòng ${index}`)
    }

    const entries = getAiLog('chat').entries
    expect(entries).toHaveLength(AI_LOG_MAX_ENTRIES)
    expect(entries[0].text).toBe('dòng 5')
    expect(entries[entries.length - 1].text).toBe(`dòng ${AI_LOG_MAX_ENTRIES + 4}`)
  })

  it('cập nhật tiến trình và giữ trạng thái đang chạy', () => {
    beginAiLog('chat')
    setAiLogProgress('chat', 9, 12)

    expect(getAiLog('chat').progress).toEqual({ done: 9, total: 12, running: true })
    expect(broadcastToRenderers).toHaveBeenLastCalledWith(
      'ai:log',
      expect.objectContaining({ reset: false, entry: null, progress: { done: 9, total: 12, running: true } })
    )
  })

  it('kết thúc tác vụ thì tắt trạng thái đang chạy nhưng giữ log', () => {
    beginAiLog('chat')
    appendAiLog('chat', 'success', 'Hoàn tất 4 dự án')
    finishAiLog('chat')

    expect(getAiLog('chat').progress.running).toBe(false)
    expect(getAiLog('chat').entries).toHaveLength(1)
  })

  it('không rò API key hoặc token vào log', () => {
    beginAiLog('chat')
    appendAiLog('chat', 'error', 'Gọi https://api.example.com/v1?key=sk-verysecret123456 thất bại')
    appendAiLog('chat', 'error', 'Authorization: Bearer abcdefgh12345678')

    const text = getAiLog('chat')
      .entries.map((entry) => entry.text)
      .join('\n')
    expect(text).not.toContain('sk-verysecret123456')
    expect(text).not.toContain('abcdefgh12345678')
    expect(text).toContain('key=***')
    expect(text).toContain('Bearer ***')
  })

  it('begin lại xóa log cũ của kênh chat', () => {
    beginAiLog('chat')
    appendAiLog('chat', 'step', 'dòng cũ')
    beginAiLog('chat')
    appendAiLog('chat', 'step', 'dòng mới')

    expect(getAiLog('chat').entries.map((entry) => entry.text)).toEqual(['dòng mới'])
  })
})
