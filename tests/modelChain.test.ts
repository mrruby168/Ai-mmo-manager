import { describe, expect, it, vi } from 'vitest'
import type { AiSettings, ProviderConfig } from '../src/shared/types'

const { getSettings } = vi.hoisted(() => ({ getSettings: vi.fn() }))

vi.mock('electron', () => ({ app: { getPath: () => process.cwd() } }))
vi.mock('../src/main/services/settingsStore', () => ({ getSettings }))

import { buildChatChain, buildTaskChain } from '../src/main/ai/providerService'

const providers: ProviderConfig[] = [
  {
    id: 'p1',
    type: 'openai',
    name: 'Provider 1',
    baseUrl: 'https://one.example.com',
    models: [
      { id: 'm1', label: 'Một', supportsWebSearch: true, supportsTools: true, costTier: 'free' },
      { id: 'm2', label: 'Hai', supportsWebSearch: true, supportsTools: false, costTier: 'free' },
      { id: 'm3', label: 'Ba', supportsWebSearch: false, supportsTools: true, costTier: 'free' },
      { id: 'm4', label: 'Bốn', supportsWebSearch: true, supportsTools: true, costTier: 'paid' }
    ]
  },
  {
    id: 'p2',
    type: 'anthropic',
    name: 'Provider 2',
    baseUrl: null,
    models: [{ id: 'm5', label: 'Năm', supportsWebSearch: true, supportsTools: true, costTier: 'paid' }]
  }
]

const m1 = { providerId: 'p1', modelId: 'm1' }
const m2 = { providerId: 'p1', modelId: 'm2' }
const m3 = { providerId: 'p1', modelId: 'm3' }
const m4 = { providerId: 'p1', modelId: 'm4' }
const m5 = { providerId: 'p2', modelId: 'm5' }

function useSettings(ai: Partial<AiSettings>): void {
  getSettings.mockReturnValue({
    ai: {
      providers,
      lastSelection: null,
      taskModels: { chat: [] },
      ...ai
    }
  })
}

describe('buildTaskChain (chat)', () => {
  it('giữ đúng thứ tự A1 → A2 và lấy providerType/nativeSearch của A1', () => {
    useSettings({ taskModels: { chat: [m4, m5] } })

    const chain = buildTaskChain('chat', { requireTools: true, webSearch: 'native-or-app' }, true)

    expect(chain.candidates.map((entry) => entry.modelId)).toEqual(['m4', 'm5'])
    expect(chain.candidates.map((entry) => entry.label)).toEqual(['Provider 1 · Bốn', 'Provider 2 · Năm'])
    expect(chain.providerType).toBe('openai')
    expect(chain.nativeSearch).toBe(true)
    expect(chain.skipped).toEqual([])
  })

  it('bỏ model không hỗ trợ tool calling và ghi rõ lý do', () => {
    useSettings({ taskModels: { chat: [m1, m2, m4] } })

    const chain = buildTaskChain('chat', { requireTools: true, webSearch: 'native-or-app' }, true)

    expect(chain.candidates.map((entry) => entry.modelId)).toEqual(['m1', 'm4'])
    expect(chain.skipped).toEqual([{ label: 'Provider 1 · Hai', reason: 'tools' }])
  })

  it('điều kiện native-or-app: thiếu Web Search gốc vẫn chạy khi app đã cấu hình Web Search', () => {
    useSettings({ taskModels: { chat: [m3, m1] } })

    const blocked = buildTaskChain('chat', { requireTools: true, webSearch: 'native-or-app' }, false)
    expect(blocked.candidates.map((entry) => entry.modelId)).toEqual(['m1'])
    expect(blocked.skipped).toEqual([{ label: 'Provider 1 · Ba', reason: 'web_search' }])

    const allowed = buildTaskChain('chat', { requireTools: true, webSearch: 'native-or-app' }, true)
    expect(allowed.candidates.map((entry) => entry.modelId)).toEqual(['m3', 'm1'])
    expect(allowed.skipped).toEqual([])
  })

  it('vẫn chặn model thiếu tool calling dù app đã cấu hình Web Search', () => {
    useSettings({ taskModels: { chat: [m2] } })

    const chain = buildTaskChain('chat', { requireTools: true, webSearch: 'native-or-app' }, true)

    expect(chain.candidates).toEqual([])
    expect(chain.skipped).toEqual([{ label: 'Provider 1 · Hai', reason: 'tools' }])
  })

  it('bỏ mục trùng và giữ tối đa 3 model', () => {
    useSettings({ taskModels: { chat: [m1, m1, m4, m5, m2] } })

    const chain = buildTaskChain('chat', { requireTools: true, webSearch: 'native-or-app' }, true)

    expect(chain.candidates.map((entry) => entry.modelId)).toEqual(['m1', 'm4', 'm5'])
  })

  it('bỏ qua model đã bị xóa khỏi AI Settings', () => {
    useSettings({ taskModels: { chat: [{ providerId: 'p1', modelId: 'removed' }, m1] } })

    expect(buildTaskChain('chat', { requireTools: true }, true).candidates.map((entry) => entry.modelId)).toEqual([
      'm1'
    ])
  })

  it('file settings.json cũ chưa có taskModels.chat thì suy A1 từ lastSelection', () => {
    useSettings({ taskModels: undefined, lastSelection: m1 })

    expect(buildTaskChain('chat', { requireTools: true }, true).candidates.map((entry) => entry.modelId)).toEqual([
      'm1'
    ])
  })

  it('chuỗi Chat lưu rỗng thì candidates rỗng (Chat báo lỗi ở tầng trên, không crash)', () => {
    useSettings({ taskModels: { chat: [] } })

    const chain = buildTaskChain('chat', { requireTools: true }, true)

    expect(chain.candidates).toEqual([])
    expect(chain.skipped).toEqual([])
  })
})

describe('buildChatChain', () => {
  it('model đang chọn ở Chat Box là A1, A2 lấy từ chuỗi Chat', () => {
    useSettings({ taskModels: { chat: [m4] } })

    const chain = buildChatChain({ providerId: 'p1', modelId: 'm1' })

    expect(chain.candidates.map((entry) => entry.modelId)).toEqual(['m1', 'm4'])
  })

  it('không lặp lại model đang chọn', () => {
    useSettings({ taskModels: { chat: [m1, m5] } })

    const chain = buildChatChain({ providerId: 'p1', modelId: 'm1' })

    expect(chain.candidates.map((entry) => entry.modelId)).toEqual(['m1', 'm5'])
  })
})
