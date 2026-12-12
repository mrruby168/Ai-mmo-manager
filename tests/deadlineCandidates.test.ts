import { afterAll, describe, expect, it } from 'vitest'
import { closeDatabase, openDatabase, withTransaction } from '../src/main/db/connection'
import { insertProject } from '../src/main/db/projectsRepo'
import type { ProjectRecord } from '../src/main/db/projectsRepo'
import { insertStep, listSteps } from '../src/main/db/stepsRepo'
import { getChatTools } from '../src/main/ai/tools'
import { gmt7DateOnly } from '../src/shared/week'

openDatabase(':memory:')

afterAll(() => {
  closeDatabase()
})

function makeRecord(overrides: Partial<ProjectRecord> & { id: string; name: string }): ProjectRecord {
  return {
    category: 'airdrop',
    nameKey: overrides.name.toLowerCase(),
    domainKey: null,
    website: null,
    socials: {},
    taskSummary: '',
    howToJoin: '',
    startDate: null,
    endDate: null,
    costType: 'unverified',
    costAmountUsd: null,
    status: 'not_joined',
    verification: 'unverified',
    sources: [],
    logoPath: null,
    notes: '',
    platformInfo: '',
    revenueUsd: 0,
    origin: 'manual',
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
    ...overrides
  }
}

async function runDeadlineTool(args: Record<string, unknown>): Promise<{
  today: string
  scanned: number
  candidates: Array<{ projectId: string; name: string; tab: string; source: string; snippet: string; parsedDate: string | null }>
}> {
  const tool = getChatTools().find((entry) => entry.name === 'find_deadline_candidates')
  if (!tool) {
    throw new Error('missing find_deadline_candidates tool')
  }
  const raw = await tool.handler(args, { signal: new AbortController().signal })
  return JSON.parse(String(raw)) as {
    today: string
    scanned: number
    candidates: Array<{ projectId: string; name: string; tab: string; source: string; snippet: string; parsedDate: string | null }>
  }
}

describe('find_deadline_candidates', () => {
  it('quét notes/platformInfo/bước/endDate, sắp theo ngày, bỏ qua ghi chú không tín hiệu', async () => {
    insertProject(makeRecord({ id: 'PRJ-D1', name: 'Dự án Một', notes: 'Snapshot ngày 08/11/2026 cho airdrop.' }))
    insertProject(makeRecord({ id: 'PRJ-D2', name: 'Dự án Hai', platformInfo: 'Hạn nộp hồ sơ trước 20/11/2026.' }))
    insertProject(makeRecord({ id: 'PRJ-D3', name: 'Dự án Ba', category: 'event_mmo' }))
    insertStep('PRJ-D3', 'Claim reward', 'Nhận thưởng đến 01/12/2026', '2026-11-01T00:00:00.000Z', '2026-11-01T00:00:00.000Z')
    insertProject(makeRecord({ id: 'PRJ-D4', name: 'Dự án Bốn', endDate: '2026-11-10' }))
    insertProject(makeRecord({ id: 'PRJ-D5', name: 'Dự án Năm', notes: 'Chưa có thông tin gì.' }))

    expect(listSteps('PRJ-D3')).toHaveLength(1)

    const result = await runDeadlineTool({})

    expect(result.today).toBe(gmt7DateOnly(new Date()))
    expect(result.scanned).toBe(5)
    expect(result.candidates.map((c) => [c.projectId, c.source, c.parsedDate])).toEqual([
      ['PRJ-D1', 'notes', '2026-11-08'],
      ['PRJ-D4', 'endDate', '2026-11-10'],
      ['PRJ-D2', 'platformInfo', '2026-11-20'],
      ['PRJ-D3', 'step', '2026-12-01']
    ])
    expect(result.candidates[0]).toMatchObject({ name: 'Dự án Một', tab: 'mmo' })
    expect(result.candidates[0]?.snippet).toContain('Snapshot')
    expect(result.candidates.some((c) => c.projectId === 'PRJ-D5')).toBe(false)
  })

  it('lọc theo category', async () => {
    const result = await runDeadlineTool({ category: 'event_mmo' })

    expect(result.scanned).toBe(1)
    expect(result.candidates.map((c) => c.projectId)).toEqual(['PRJ-D3'])
    expect(result.candidates[0]?.tab).toBe('sales')
  })

  it('giới hạn 40 ứng viên dù có 1000 dự án có endDate', async () => {
    withTransaction(() => {
      for (let i = 0; i < 1000; i += 1) {
        insertProject(
          makeRecord({
            id: `PRJ-B${i}`,
            name: `Bulk ${i}`,
            category: 'ai_work',
            endDate: '2027-01-15'
          })
        )
      }
    })

    const result = await runDeadlineTool({ category: 'ai_work' })

    expect(result.scanned).toBe(1000)
    expect(result.candidates).toHaveLength(40)
    expect(result.candidates.every((c) => c.source === 'endDate')).toBe(true)
  })
})
