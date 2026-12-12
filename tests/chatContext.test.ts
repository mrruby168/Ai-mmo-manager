import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { chatSendPayload } from '../src/main/ipc/payloadSchemas'

const read = (path: string): string => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n')

describe('chat context payload (P7)', () => {
  it('chấp nhận context tab/dự án và bỏ trống context/provider vẫn hợp lệ', () => {
    expect(chatSendPayload.safeParse({ text: 'hi', context: { tab: 'sales', projectId: 'PRJ-1' } }).success).toBe(true)
    expect(chatSendPayload.safeParse({ text: 'hi', context: { tab: 'ai_work', projectId: null } }).success).toBe(true)
    expect(chatSendPayload.safeParse({ text: 'hi' }).success).toBe(true)
  })

  it('từ chối tab không hợp lệ', () => {
    expect(chatSendPayload.safeParse({ text: 'hi', context: { tab: 'news' } }).success).toBe(false)
    expect(chatSendPayload.safeParse({ text: 'hi', context: { tab: 'other' } }).success).toBe(false)
  })
})

describe('ChatPanel (P7)', () => {
  const panel = read('src/renderer/src/features/chat/ChatPanel.tsx')

  it('nút gợi ý đúng tên Check deadline và Tra cứu tổng hợp', () => {
    expect(panel).toContain("'Check deadline'")
    expect(panel).toContain("'Tra cứu tổng hợp'")
    expect(panel).toContain('Tra cứu tổng hợp tab')
  })

  it('gửi kèm context tab/dự án đang mở', () => {
    expect(panel).toContain('context: { tab: route.tab, projectId: route.projectId }')
  })

  it('không còn ModelPicker chọn model; chỉ hiện nhãn AI chính chỉ-đọc', () => {
    expect(panel).not.toContain('<ModelPicker')
    expect(panel).toContain('AI chính:')
    expect(panel).toContain('Chưa chọn AI chính trong Settings → Model Configuration')
  })
})

describe('App (P7)', () => {
  it('ChatPanel render một lần ngoài Router, hiện ở cả Settings', () => {
    const app = read('src/renderer/src/App.tsx')
    expect(app.match(/<ChatPanel \/>/g)?.length).toBe(1)
    expect(app).not.toContain("route.tab !== 'settings'")
    const routerBody = app.slice(app.indexOf('function Router'), app.indexOf('export default function App'))
    expect(routerBody).not.toContain('<ChatPanel')
  })
})
