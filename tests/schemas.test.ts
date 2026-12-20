import { describe, expect, it } from 'vitest'
import { aiConfigImportSchema, projectImportSchema, stepInputSchema } from '@shared/schemas'

describe('project import schema', () => {
  it('accepts a minimal valid payload', () => {
    const result = projectImportSchema.safeParse({
      schemaVersion: '1.0',
      projects: [{ category: 'airdrop', name: 'Demo' }]
    })
    expect(result.success).toBe(true)
  })

  it('rejects paid projects without an amount', () => {
    const result = projectImportSchema.safeParse({
      schemaVersion: '1.0',
      projects: [{ category: 'airdrop', name: 'Demo', costType: 'paid' }]
    })
    expect(result.success).toBe(false)
  })

  it('rejects invalid URLs, empty names and inverted dates', () => {
    expect(
      projectImportSchema.safeParse({
        schemaVersion: '1.0',
        projects: [{ category: 'airdrop', name: 'Demo', website: 'not-a-url' }]
      }).success
    ).toBe(false)

    expect(
      projectImportSchema.safeParse({
        schemaVersion: '1.0',
        projects: [{ category: 'airdrop', name: '   ' }]
      }).success
    ).toBe(false)

    expect(
      projectImportSchema.safeParse({
        schemaVersion: '1.0',
        projects: [{ category: 'airdrop', name: 'Demo', startDate: '2026-11-10', endDate: '2026-11-01' }]
      }).success
    ).toBe(false)
  })

  it('accepts ai_work category with platformInfo, revenueUsd and steps (v0.2.0)', () => {
    const result = projectImportSchema.safeParse({
      schemaVersion: '1.0',
      projects: [
        {
          category: 'ai_work',
          name: 'Việc AI',
          platformInfo: 'Thông tin nền tảng',
          revenueUsd: 12.5,
          steps: [{ title: 'Bước 1', content: 'Chi tiết', createdAt: '2026-11-01T00:00:00.000Z' }]
        }
      ]
    })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.projects[0]?.steps?.[0]?.content).toBe('Chi tiết')
    }
  })

  it('rejects more than 200 steps with a clear Vietnamese message', () => {
    const steps = Array.from({ length: 201 }, (_, index) => ({ title: `Bước ${index + 1}` }))
    const result = projectImportSchema.safeParse({
      schemaVersion: '1.0',
      projects: [{ category: 'airdrop', name: 'Demo', steps }]
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.message === 'Hạng mục có quá 200 bước (tối đa 200)')).toBe(true)
    }
  })

  it('rejects unparsable step createdAt when bypassing coerce', () => {
    expect(
      projectImportSchema.safeParse({
        schemaVersion: '1.0',
        projects: [{ category: 'airdrop', name: 'Demo', steps: [{ title: 'Bước', createdAt: 'không-phải-ngày' }] }]
      }).success
    ).toBe(false)
  })

  it('rejects negative revenueUsd and empty step titles', () => {
    expect(
      projectImportSchema.safeParse({
        schemaVersion: '1.0',
        projects: [{ category: 'airdrop', name: 'Demo', revenueUsd: -1 }]
      }).success
    ).toBe(false)

    expect(
      projectImportSchema.safeParse({
        schemaVersion: '1.0',
        projects: [{ category: 'airdrop', name: 'Demo', steps: [{ title: '  ' }] }]
      }).success
    ).toBe(false)
  })
})

describe('step schema (v0.2.0)', () => {
  it('step content defaults to an empty string', () => {
    expect(stepInputSchema.parse({ title: 'Bước' })).toEqual({ title: 'Bước', content: '' })
  })
})

describe('ai config import schema', () => {
  it('requires at least one provider but keeps the api key optional', () => {
    expect(aiConfigImportSchema.safeParse({ schemaVersion: '1.0', providers: [] }).success).toBe(false)

    const result = aiConfigImportSchema.safeParse({
      schemaVersion: '1.0',
      providers: [
        {
          id: 'custom-1',
          type: 'custom',
          name: 'Local',
          baseUrl: 'https://api.example.com/v1',
          models: [{ id: 'model-a', label: 'Model A' }]
        }
      ]
    })
    expect(result.success).toBe(true)
  })
})
