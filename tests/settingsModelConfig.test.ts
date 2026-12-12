import { describe, expect, it, vi } from 'vitest'
import { modelConfigPayload } from '../src/main/ipc/payloadSchemas'
import { normalizeSettings } from '../src/main/services/settingsStore'
import type { AiSettings, ProviderConfig } from '../src/shared/types'

vi.mock('electron', () => ({ app: { getPath: () => process.cwd() } }))

const providers: ProviderConfig[] = [
  {
    id: 'p1',
    type: 'openai',
    name: 'Provider 1',
    baseUrl: 'https://one.example.com',
    models: [
      { id: 'm1', label: 'M1', supportsWebSearch: true, supportsTools: true, costTier: 'free' },
      { id: 'm2', label: 'M2', supportsWebSearch: false, supportsTools: true, costTier: 'free' },
      { id: 'm3', label: 'M3', supportsWebSearch: true, supportsTools: false, costTier: 'paid' },
      { id: 'm4', label: 'M4', supportsWebSearch: true, supportsTools: true, costTier: 'paid' }
    ]
  }
]

const chat = { providerId: 'p1', modelId: 'm1' }

/** Cố tình bỏ `taskModels` để mô phỏng settings.json cũ. */
function ai(overrides: Partial<AiSettings> = {}): AiSettings {
  return { providers, lastSelection: chat, taskModels: { chat: [] }, ...overrides } as AiSettings
}

describe('normalizeSettings — chuỗi Chat', () => {
  it('đọc settings.json cũ (không có taskModels) và suy A1 từ lastSelection', () => {
    const settings = normalizeSettings({ ai: ai({ taskModels: undefined }) })

    expect(settings.ai.taskModels).toEqual({ chat: [chat] })
    expect(settings.ai.lastSelection).toEqual(chat)
  })

  it('khoá thừa của bản cũ (aiMode, newsScan, selection news/scan, TTL) bị bỏ qua và không ghi lại', () => {
    const legacy = JSON.parse(
      JSON.stringify({
        ai: {
          providers,
          lastSelection: chat,
          newsSelection: { providerId: 'p1', modelId: 'm2' },
          scanSelection: null,
          taskModels: {
            news: [{ providerId: 'p1', modelId: 'm2' }],
            scan: [],
            chat: [chat, { providerId: 'p1', modelId: 'm4' }]
          },
          newsCacheTtlMs: 60_000
        },
        aiMode: 'noai',
        newsScan: { defaultMode: 'daily', dailyMinIntervalHours: 3, dailyWindowDays: 2 }
      })
    ) as Parameters<typeof normalizeSettings>[0]

    const settings = normalizeSettings(legacy)

    expect(settings.ai.taskModels).toEqual({
      chat: [chat, { providerId: 'p1', modelId: 'm4' }]
    })
    expect(settings.ai.lastSelection).toEqual(chat)
    expect(settings).not.toHaveProperty('aiMode')
    expect(settings).not.toHaveProperty('newsScan')
    expect(settings.ai).not.toHaveProperty('newsSelection')
    expect(settings.ai).not.toHaveProperty('newsCacheTtlMs')
  })

  it('loại model đã bị xóa khỏi AI Settings khỏi chuỗi', () => {
    const settings = normalizeSettings({
      ai: ai({
        taskModels: { chat: [{ providerId: 'p1', modelId: 'removed' }, chat] }
      })
    })

    expect(settings.ai.taskModels.chat).toEqual([chat])
  })

  it('bỏ mục trùng và giữ tối đa 3 model', () => {
    const settings = normalizeSettings({
      ai: ai({
        taskModels: {
          chat: [
            { providerId: 'p1', modelId: 'm1' },
            { providerId: 'p1', modelId: 'm1' },
            { providerId: 'p1', modelId: 'm2' },
            { providerId: 'p1', modelId: 'm3' },
            { providerId: 'p1', modelId: 'm4' }
          ]
        }
      })
    })

    expect(settings.ai.taskModels.chat).toEqual([
      { providerId: 'p1', modelId: 'm1' },
      { providerId: 'p1', modelId: 'm2' },
      { providerId: 'p1', modelId: 'm3' }
    ])
    expect(settings.ai.lastSelection).toEqual({ providerId: 'p1', modelId: 'm1' })
  })
})

describe('modelConfigPayload', () => {
  it('nhận payload hợp lệ cho Chat', () => {
    const parsed = modelConfigPayload.safeParse({
      task: 'chat',
      chain: [chat, { providerId: 'p1', modelId: 'm2' }]
    })
    expect(parsed.success).toBe(true)
  })

  it('từ chối chuỗi quá 3 model hoặc trùng model', () => {
    expect(
      modelConfigPayload.safeParse({
        task: 'chat',
        chain: [chat, { providerId: 'p1', modelId: 'm2' }, { providerId: 'p1', modelId: 'm3' }, { providerId: 'p1', modelId: 'm4' }]
      }).success
    ).toBe(false)
    expect(modelConfigPayload.safeParse({ task: 'chat', chain: [chat, chat] }).success).toBe(false)
  })

  it('từ chối task lạ (news/scan/other)', () => {
    expect(modelConfigPayload.safeParse({ task: 'news', chain: [] }).success).toBe(false)
    expect(modelConfigPayload.safeParse({ task: 'scan', chain: [] }).success).toBe(false)
    expect(modelConfigPayload.safeParse({ task: 'other', chain: [] }).success).toBe(false)
    expect(modelConfigPayload.safeParse({ task: 'chat', chain: [] }).success).toBe(true)
  })
})
