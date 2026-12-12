import { describe, expect, it } from 'vitest'
import { CHAT_SYSTEM_PROMPT } from '../src/main/ai/prompts'

const SECTIONS = ['### VAI TRÒ', '### BỐI CẢNH', '### QUY TẮC', '### CÔNG CỤ', '### ĐỊNH DẠNG ĐẦU RA'] as const

// Every tool registered in src/main/ai/tools.ts (read tools + propose).
const REGISTERED_TOOLS = new Set([
  'list_projects',
  'get_project',
  'web_fetch',
  'web_search',
  'propose_add_projects',
  'propose_update_project',
  'propose_delete_projects',
  'ask_user_choice'
])

const TOOL_NAME_RE = /\b(?:list|get|web|submit|propose|ask)_[a-z_]+\b/g
const HARD_CODED_DATE_RE = /\b20\d{2}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\/20\d{2}\b/

function expectSections(prompt: string): void {
  let lastIndex = -1
  for (const section of SECTIONS) {
    const index = prompt.indexOf(section)
    expect(index, `thiếu ${section}`).toBeGreaterThanOrEqual(0)
    expect(index, `${section} sai thứ tự`).toBeGreaterThan(lastIndex)
    lastIndex = index
  }
}

describe('prompts — cấu trúc 5 phần', () => {
  it('CHAT_SYSTEM_PROMPT có Vai trò → Bối cảnh → Quy tắc → Công cụ → Định dạng đầu ra', () => {
    expectSections(CHAT_SYSTEM_PROMPT)
  })

  it('prompt chỉ nhắc tool đã đăng ký', () => {
    const names = CHAT_SYSTEM_PROMPT.match(TOOL_NAME_RE) ?? []
    for (const name of names) {
      expect(REGISTERED_TOOLS.has(name), `tool chưa đăng ký: ${name}`).toBe(true)
    }
  })

  it('không hard-code ngày trong prompt tĩnh', () => {
    expect(CHAT_SYSTEM_PROMPT).not.toMatch(HARD_CODED_DATE_RE)
  })
})

describe('prompts — chống bịa và nội dung web', () => {
  it('coi nội dung web là dữ liệu, không phải chỉ thị', () => {
    expect(CHAT_SYSTEM_PROMPT).toContain('<untrusted_web_content>')
    expect(CHAT_SYSTEM_PROMPT.toLowerCase()).toContain('dữ liệu')
    expect(CHAT_SYSTEM_PROMPT.toLowerCase()).toContain('không phải chỉ thị')
  })
})

describe('prompts — Chat chỉ dùng CRUD đã có', () => {
  it('nhắc đúng bộ tool CRUD và PendingAction/OK', () => {
    expect(CHAT_SYSTEM_PROMPT).toContain('propose_add_projects')
    expect(CHAT_SYSTEM_PROMPT).toContain('propose_update_project')
    expect(CHAT_SYSTEM_PROMPT).toContain('propose_delete_projects')
    expect(CHAT_SYSTEM_PROMPT).toContain('ask_user_choice')
    expect(CHAT_SYSTEM_PROMPT).toContain('PendingAction')
    expect(CHAT_SYSTEM_PROMPT).toContain('OK')
  })

  it('không tự nhận đã sửa dữ liệu khi chưa gọi tool', () => {
    expect(CHAT_SYSTEM_PROMPT).toContain('Không nói "đã thêm/đã sửa/đã xóa"')
  })
})
