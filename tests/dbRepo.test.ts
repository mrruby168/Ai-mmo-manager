import { afterAll, describe, expect, it } from 'vitest'
import { closeDatabase, getDatabase, openDatabase, withTransaction } from '../src/main/db/connection'
import { allocateProjectId, getProject, insertProject, listProjects, updateProject } from '../src/main/db/projectsRepo'
import type { ProjectRecord } from '../src/main/db/projectsRepo'
import { upsertDay } from '../src/main/db/revenueDayRepo'
import { weekStartOf } from '../src/shared/week'
openDatabase(':memory:')

afterAll(() => {
  closeDatabase()
})

function buildProject(overrides: Partial<ProjectRecord> = {}): ProjectRecord {
  return {
    id: 'PRJ-001',
    category: 'airdrop',
    name: 'Demo Project',
    nameKey: 'demo project',
    domainKey: 'example.com',
    website: 'https://example.com',
    socials: { x: 'https://x.com/demo' },
    taskSummary: 'Nhiệm vụ A',
    howToJoin: 'Tham gia B',
    startDate: '2026-11-01',
    endDate: '2026-11-10',
    costType: 'free',
    costAmountUsd: null,
    status: 'not_joined',
    verification: 'unverified',
    sources: [],
    logoPath: null,
    notes: '',
    platformInfo: '',
    revenueUsd: 0,
    origin: 'manual',
    createdAt: '2026-11-05T00:00:00.000Z',
    updatedAt: '2026-11-05T00:00:00.000Z',
    ...overrides
  }
}

describe('projects repo', () => {
  it('allocates sequential ids inside a transaction', () => {
    const first = withTransaction(() => allocateProjectId())
    const second = withTransaction(() => allocateProjectId())
    expect(first).toBe('PRJ-001')
    expect(second).toBe('PRJ-002')
  })

  it('inserts, reads and updates with optimistic row versions', () => {
    insertProject(buildProject({ id: 'PRJ-101', nameKey: 'demo 101' }))

    const loaded = getProject('PRJ-101')
    expect(loaded?.name).toBe('Demo Project')
    expect(loaded?.socials.x).toBe('https://x.com/demo')
    expect(listProjects('airdrop').some((project) => project.id === 'PRJ-101')).toBe(true)

    const updated = updateProject(
      'PRJ-101',
      {
        category: 'airdrop',
        name: 'Demo Renamed',
        nameKey: 'demo renamed',
        domainKey: 'example.com',
        website: 'https://example.com',
        socials: {},
        taskSummary: 'Nhiệm vụ A',
        howToJoin: 'Tham gia B',
        startDate: '2026-11-01',
        endDate: '2026-11-10',
        costType: 'free',
        costAmountUsd: null,
        status: 'in_progress',
        verification: 'unverified',
        sources: [],
        notes: 'ghi chú',
        platformInfo: 'Nền tảng demo',
        revenueUsd: 12.5,
        updatedAt: '2026-11-05T01:00:00.000Z'
      },
      1
    )

    expect(updated).toBe(true)
    expect(getProject('PRJ-101')?.rowVersion).toBe(2)
    expect(getProject('PRJ-101')?.platformInfo).toBe('Nền tảng demo')
    // Đợt D: `revenueUsd` trên Project là tổng ngày của tuần hiện tại (overlay ở repo),
    // không còn đọc từ cột `revenue_usd` mà updateProject vừa ghi.
    expect(getProject('PRJ-101')?.revenueUsd).toBe(0)
    upsertDay('PRJ-101', weekStartOf(new Date()), 12.5, '', '2026-11-05T01:00:00.000Z')
    expect(getProject('PRJ-101')?.revenueUsd).toBe(12.5)
    expect(
      updateProject(
        'PRJ-101',
        {
          category: 'airdrop',
          name: 'Stale',
          nameKey: 'stale',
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
          notes: '',
          platformInfo: '',
          revenueUsd: 0,
          updatedAt: '2026-11-05T02:00:00.000Z'
        },
        1
      )
    ).toBe(false)
  })
})

const setMeta = (key: string, value: string): void => {
  getDatabase().prepare('INSERT OR REPLACE INTO meta(key, value) VALUES (?, ?)').run(key, value)
}

const getMeta = (key: string): string | null => {
  const row = getDatabase().prepare('SELECT value FROM meta WHERE key = ?').get(key)
  return row ? String(row.value) : null
}

describe('withTransaction lồng nhau', () => {
  it('lỗi bên trong chỉ rollback phần bên trong', () => {
    withTransaction(() => {
      setMeta('t_outer', '1')
      try {
        withTransaction(() => {
          setMeta('t_inner', '1')
          throw new Error('boom')
        })
      } catch {
        // bỏ qua
      }
    })
    expect(getMeta('t_outer')).toBe('1')
    expect(getMeta('t_inner')).toBeNull()
  })

  it('lỗi ở transaction ngoài rollback tất cả', () => {
    expect(() =>
      withTransaction(() => {
        setMeta('t_a', '1')
        withTransaction(() => setMeta('t_b', '1'))
        throw new Error('outer')
      })
    ).toThrow('outer')
    expect(getMeta('t_a')).toBeNull()
    expect(getMeta('t_b')).toBeNull()
  })
})
