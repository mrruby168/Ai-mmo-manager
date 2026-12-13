import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { broadcastToRenderers } = vi.hoisted(() => ({ broadcastToRenderers: vi.fn() }))

vi.mock('electron', () => ({ app: { getPath: () => process.cwd() } }))
vi.mock('../src/main/services/logger', () => ({ logInfo: vi.fn(), logError: vi.fn() }))
vi.mock('../src/main/ipc/guard', () => ({ broadcastToRenderers }))

import { runAiTask } from '../src/main/ai/aiTaskRunner'
import { getChatTools } from '../src/main/ai/tools'
import { createSearchBudget } from '../src/main/ai/searchBudget'
import {
  beginUserEditing,
  endUserEditing,
  resetLockForTests
} from '../src/main/services/lockManager'

afterEach(() => {
  resetLockForTests()
})

describe('Chat chỉ đọc — tool registry (đợt D)', () => {
  it('getChatTools chỉ chứa tool đọc + web_fetch (+ web_search khi có cấu hình)', () => {
    const names = getChatTools().map((tool) => tool.name)
    expect(names).toEqual(
      expect.arrayContaining([
        'web_fetch',
        'list_projects',
        'get_project',
        'get_revenue_summary',
        'get_today_revenue_report',
        'get_dashboard',
        'find_deadline_candidates',
        'ask_user_choice'
      ])
    )
    expect(names.some((name) => name.startsWith('propose_'))).toBe(false)

    const withSearch = getChatTools({
      search: { search: async () => [] } as never,
      budget: createSearchBudget(8)
    }).map((tool) => tool.name)
    expect(withSearch).toContain('web_search')
    expect(withSearch.some((name) => name.startsWith('propose_'))).toBe(false)
  })

  it('nguồn chat không còn đường ghi/PendingAction nào', () => {
    for (const file of ['src/main/ai/tools.ts', 'src/main/ai/chatService.ts', 'src/main/ai/agentRunner.ts']) {
      const source = readFileSync(file, 'utf8')
      expect(source, file).not.toContain('createPendingAction')
      expect(source, file).not.toContain('haltWithPendingAction')
      expect(source, file).not.toContain('propose_add_projects')
      expect(source, file).not.toContain('confirmChatAction')
    }
    const chatService = readFileSync('src/main/ai/chatService.ts', 'utf8')
    expect(chatService).toContain('skipLock: true')
    expect(chatService).not.toContain('updateProjectById')
    expect(chatService).not.toContain('deleteProjectById')
  })
})

describe('runAiTask skipLock (Chat không tạo lock)', () => {
  it('skipLock chạy được cả khi đang userEditing; không skipLock thì bị chặn như cũ', async () => {
    resetLockForTests()
    await beginUserEditing()

    await expect(
      runAiTask('Chat Box', 'chat', async () => 42, { skipLock: true })
    ).resolves.toBe(42)
    await expect(runAiTask('Chat Box', 'chat', async () => 42)).rejects.toMatchObject({
      code: 'USER_EDITING'
    })

    await endUserEditing()
  })
})
