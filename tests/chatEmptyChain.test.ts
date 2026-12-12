import { beforeEach, describe, expect, it, vi } from 'vitest'
import { sendChatMessage, startNewChatSession } from '../src/main/ai/chatService'

const { broadcastToRenderers } = vi.hoisted(() => ({ broadcastToRenderers: vi.fn() }))
const { getSettings } = vi.hoisted(() => ({ getSettings: vi.fn() }))

vi.mock('electron', () => ({ app: { getPath: () => process.cwd() } }))
vi.mock('../src/main/services/logger', () => ({ logInfo: vi.fn(), logError: vi.fn() }))
vi.mock('../src/main/ipc/guard', () => ({ broadcastToRenderers }))
vi.mock('../src/main/services/settingsStore', () => ({ getSettings }))
vi.mock('../src/main/ai/providerService', () => ({ buildChatChain: vi.fn(), buildTaskChain: vi.fn() }))
vi.mock('../src/main/ai/failoverClient', () => ({ createFailoverClient: vi.fn() }))

import { createFailoverClient } from '../src/main/ai/failoverClient'
import { resetLockForTests } from '../src/main/services/lockManager'

beforeEach(() => {
  startNewChatSession()
  resetLockForTests()
  getSettings.mockClear()
  ;(createFailoverClient as any).mockClear()
  broadcastToRenderers.mockClear()
  // Chuỗi Chat trong Settings trống: chưa chọn AI chính.
  getSettings.mockReturnValue({
    ai: { providers: [], lastSelection: null, taskModels: { chat: [] } },
    webSearch: { provider: 'none', baseUrl: null }
  })
})

describe('sendChatMessage — chuỗi Chat rỗng (Việc 0 đợt D)', () => {
  it('báo lỗi rõ ràng model_not_found và không gọi model (không crash)', async () => {
    const promise = sendChatMessage({ text: 'xin chào' })

    await expect(promise).rejects.toMatchObject({ kind: 'model_not_found' })
    await expect(sendChatMessage({ text: 'xin chào' })).rejects.toThrow('Model Configuration')
    expect(createFailoverClient).not.toHaveBeenCalled()
  })
})
