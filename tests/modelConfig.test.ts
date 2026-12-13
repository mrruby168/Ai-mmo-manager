import { describe, expect, it } from 'vitest'
import {
  appSearchConfigured,
  chainSlot,
  chainWarnings,
  firstUnusedModelSelection,
  listModelChoices,
  modelsOfProvider,
  selectionFromKey,
  selectionKey,
  setChainSlot
} from '../src/shared/modelConfig'
import type { ProviderConfig, WebSearchView } from '../src/shared/types'

const providers: ProviderConfig[] = [
  {
    id: 'p1',
    type: 'openai',
    name: 'Provider 1',
    baseUrl: 'https://one.example.com',
    models: [
      { id: 'm1', label: 'Một', supportsWebSearch: true, supportsTools: true, costTier: 'free' },
      { id: 'm2', label: 'Hai', supportsWebSearch: false, supportsTools: false, costTier: 'paid' }
    ]
  },
  {
    id: 'p2',
    type: 'custom',
    name: 'Provider 2',
    baseUrl: null,
    models: [{ id: 'm3', label: 'Ba', supportsWebSearch: false, supportsTools: true, costTier: 'paid' }]
  }
]

const choices = listModelChoices(providers)

const m1 = { providerId: 'p1', modelId: 'm1' }
const m2 = { providerId: 'p1', modelId: 'm2' }
const m3 = { providerId: 'p2', modelId: 'm3' }

function view(overrides: Partial<WebSearchView>): WebSearchView {
  return { provider: 'none', baseUrl: null, hasApiKey: false, ...overrides }
}

describe('listModelChoices', () => {
  it('liệt kê mọi model của mọi Provider với nhãn "Provider · Model"', () => {
    expect(choices.map((choice) => choice.key)).toEqual(['p1::m1', 'p1::m2', 'p2::m3'])
    expect(choices.map((choice) => choice.label)).toEqual(['Provider 1 · Một', 'Provider 1 · Hai', 'Provider 2 · Ba'])
    expect(choices[2]).toMatchObject({ supportsTools: true, supportsWebSearch: false, costTier: 'paid' })
  })
})

describe('provider/model split helpers (đợt D)', () => {
  it('modelsOfProvider chỉ trả model của Provider đã chọn', () => {
    expect(modelsOfProvider(providers, 'p1').map((model) => model.id)).toEqual(['m1', 'm2'])
    expect(modelsOfProvider(providers, 'p2').map((model) => model.id)).toEqual(['m3'])
    expect(modelsOfProvider(providers, 'khong-ton-tai')).toEqual([])
  })

  it('đổi Provider đặt lại model đầu tiên chưa dùng; tất cả đã dùng thì null', () => {
    expect(firstUnusedModelSelection(providers, 'p1', new Set())).toEqual(m1)
    expect(firstUnusedModelSelection(providers, 'p1', new Set(['p1::m1']))).toEqual(m2)
    expect(firstUnusedModelSelection(providers, 'p1', new Set(['p1::m1', 'p1::m2']))).toBeNull()
    expect(firstUnusedModelSelection(providers, 'p2', new Set())).toEqual(m3)
  })
})

describe('selection key', () => {
  it('chuyển qua lại giữa ModelSelection và value của Listbox', () => {
    expect(selectionKey(m1)).toBe('p1::m1')
    expect(selectionKey(null)).toBe('')
    expect(selectionFromKey('p1::m1')).toEqual(m1)
    expect(selectionFromKey('')).toBeNull()
    expect(selectionFromKey('p1')).toBeNull()
  })
})

describe('setChainSlot', () => {
  it('điền A1 rồi A2 theo đúng thứ tự', () => {
    const first = setChainSlot([], 0, m1)
    expect(first).toEqual([m1])
    expect(setChainSlot(first, 1, m3)).toEqual([m1, m3])
  })

  it('chọn A2 khi A1 còn trống thì A2 thành A1 (chuỗi nén liền mạch)', () => {
    expect(setChainSlot([], 1, m3)).toEqual([m3])
    expect(chainSlot(setChainSlot([], 1, m3), 0)).toEqual(m3)
  })

  it('bỏ "Không dùng" thì model phía sau dồn lên', () => {
    expect(setChainSlot([m1, m2, m3], 1, null)).toEqual([m1, m3])
  })

  it('thay model ở giữa giữ nguyên thứ tự', () => {
    expect(setChainSlot([m1, m2, m3], 1, m3)).toEqual([m1, m3])
  })

  it('không cho trùng model và tối đa 3 vị trí', () => {
    // Gán A1 trùng A2: mục trùng bị bỏ, chuỗi còn đúng một model.
    expect(setChainSlot([m1, m3], 0, m3)).toEqual([m3])
    // Gán A3 trùng A1: không tạo mục thứ ba trùng.
    expect(setChainSlot([m1, m2, m3], 2, m1)).toEqual([m1, m2])
  })

  it('chainSlot trả null cho ô trống', () => {
    expect(chainSlot([m1], 0)).toEqual(m1)
    expect(chainSlot([m1], 2)).toBeNull()
  })
})

describe('appSearchConfigured', () => {
  it('chỉ tính là đã cấu hình khi có key hoặc URL SearXNG', () => {
    expect(appSearchConfigured(null)).toBe(false)
    expect(appSearchConfigured(view({ provider: 'none' }))).toBe(false)
    expect(appSearchConfigured(view({ provider: 'tavily', hasApiKey: false }))).toBe(false)
    expect(appSearchConfigured(view({ provider: 'tavily', hasApiKey: true }))).toBe(true)
    expect(appSearchConfigured(view({ provider: 'searxng', baseUrl: 'https://searx.example.org' }))).toBe(true)
    expect(appSearchConfigured(view({ provider: 'searxng', baseUrl: '  ' }))).toBe(false)
  })

  it('AppSettings chỉ có provider/baseUrl thì provider có key được coi là đã cấu hình', () => {
    expect(appSearchConfigured({ provider: 'tavily', baseUrl: null })).toBe(true)
    expect(appSearchConfigured({ provider: 'searxng', baseUrl: 'https://searx.example.org' })).toBe(true)
    expect(appSearchConfigured({ provider: 'searxng', baseUrl: null })).toBe(false)
  })
})

describe('chainWarnings', () => {
  it('cảnh báo model không hỗ trợ tool calling', () => {
    const warnings = chainWarnings([m1, m2], choices)
    expect(warnings).toEqual([{ index: 1, message: 'A2 "Provider 1 · Hai" không hỗ trợ tool calling nên sẽ bị bỏ qua.' }])
  })

  it('không cảnh báo model thiếu Web Search (Chat không bắt buộc Web Search gốc)', () => {
    expect(chainWarnings([m3], choices)).toEqual([])
  })

  it('không cảnh báo model đã bị xóa khỏi danh sách', () => {
    expect(chainWarnings([{ providerId: 'gone', modelId: 'x' }], choices)).toEqual([])
  })
})
