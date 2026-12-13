import { readFileSync } from 'node:fs'
import { afterAll, describe, expect, it } from 'vitest'
import { runAgent } from '../src/main/ai/agentRunner'
import { getChatTools } from '../src/main/ai/tools'
import { buildChatSystemPrompt } from '../src/main/ai/prompts'
import { closeDatabase, openDatabase } from '../src/main/db/connection'
import type { AiRequest, ModelClient } from '../src/main/ai/types'

const CHAT_SYSTEM_PROMPT = buildChatSystemPrompt({ tab: 'sales', projectId: null, today: '2026-11-19' })

openDatabase(':memory:')

afterAll(() => {
  closeDatabase()
})

describe('CHAT_SYSTEM_PROMPT', () => {
  it('no longer limits the assistant to project CRUD', () => {
    expect(CHAT_SYSTEM_PROMPT).not.toContain('Bạn chỉ có thể')
    expect(CHAT_SYSTEM_PROMPT).toContain('Trả lời tự nhiên')
  })

  it('keeps the shared core rules and the read-only contract (đợt D)', () => {
    expect(CHAT_SYSTEM_PROMPT).toContain('### VAI TRÒ')
    expect(CHAT_SYSTEM_PROMPT).toContain('### BỐI CẢNH')
    expect(CHAT_SYSTEM_PROMPT).toContain('### QUY TẮC')
    expect(CHAT_SYSTEM_PROMPT).toContain('### CÔNG CỤ')
    expect(CHAT_SYSTEM_PROMPT).toContain('### ĐỊNH DẠNG ĐẦU RA')
    expect(CHAT_SYSTEM_PROMPT).toContain('<untrusted_web_content>')
    expect(CHAT_SYSTEM_PROMPT).toContain('list_projects')
    expect(CHAT_SYSTEM_PROMPT).toContain('get_project')
    expect(CHAT_SYSTEM_PROMPT).toContain('get_today_revenue_report')
    expect(CHAT_SYSTEM_PROMPT).toContain('ask_user_choice')
    expect(CHAT_SYSTEM_PROMPT).toContain('chỉ đọc')
    expect(CHAT_SYSTEM_PROMPT).not.toContain('propose_add_projects')
    expect(CHAT_SYSTEM_PROMPT).not.toContain('PendingAction')
  })
})

describe('chat flow with a fake model', () => {
  it('đọc bằng tool list_projects rồi trả lời (đợt D chỉ đọc, không còn propose)', async () => {
    const requests: AiRequest[] = []
    const client: ModelClient = {
      complete: async (request) => {
        requests.push(request)
        const hasToolResult = request.messages.some((message) => message.role === 'tool')
        if (!hasToolResult) {
          return {
            text: '',
            toolCalls: [{ id: 'call_list', name: 'list_projects', arguments: {} }],
            usage: null
          }
        }
        return { text: 'Chưa có dự án nào trong danh sách.', toolCalls: [], usage: null }
      }
    }

    const result = await runAgent({
      client,
      system: CHAT_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: 'liệt kê dự án giúp tôi' }],
      tools: getChatTools(),
      signal: new AbortController().signal
    })

    expect(result.outcome).toBe('completed')
    expect(requests).toHaveLength(2)
    const toolNames = requests[0].tools.map((tool) => tool.name)
    expect(toolNames).toEqual(expect.arrayContaining(['list_projects', 'ask_user_choice']))
    expect(toolNames).not.toContain('propose_add_projects')
  })

  it('Check deadline không có ứng viên: trả đúng câu cố định, không gọi model thêm lần nào nữa', async () => {
    let calls = 0
    const client: ModelClient = {
      complete: async (request) => {
        calls += 1
        const hasToolResult = request.messages.some((message) => message.role === 'tool')
        if (!hasToolResult) {
          return {
            text: '',
            toolCalls: [{ id: 'call_deadline', name: 'find_deadline_candidates', arguments: {} }],
            usage: null
          }
        }
        return { text: 'Không có sự kiện nào cần làm gấp.', toolCalls: [], usage: null }
      }
    }

    const result = await runAgent({
      client,
      system: CHAT_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: 'Check deadline' }],
      tools: getChatTools(),
      signal: new AbortController().signal
    })

    expect(calls).toBe(2)
    expect(result.outcome).toBe('completed')
    expect(result.outcome === 'completed' ? result.text : '').toBe('Không có sự kiện nào cần làm gấp.')
  })

  it('does not claim a CRUD result when the model only returns prose', async () => {
    const client: ModelClient = {
      complete: async () => ({
        text: 'Mình có thể giúp gì cho bạn?',
        toolCalls: [],
        usage: null
      })
    }

    const result = await runAgent({
      client,
      system: CHAT_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: 'xin chào' }],
      tools: getChatTools(),
      signal: new AbortController().signal
    })

    expect(result.outcome).toBe('completed')
    expect(result.outcome === 'completed' ? result.text : '').not.toContain('Đã thêm')
  })
})

describe('chat read-only sources (đợt D)', () => {
  it('chatService không còn đường ghi dữ liệu nào', () => {
    const source = readFileSync('src/main/ai/chatService.ts', 'utf8')
    expect(source).not.toContain('createPendingAction')
    expect(source).not.toContain('buildAddPendingAction')
    expect(source).not.toContain('confirmChatAction')
    expect(source).toContain('skipLock: true')
  })
})
