import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  broadcastToRenderers: vi.fn(),
  updateProjectWithChanges: vi.fn(),
  addProjects: vi.fn(),
  deleteProjectById: vi.fn(),
  setProjectLogo: vi.fn(),
  fetchLogoForProject: vi.fn(),
  getProject: vi.fn()
}))

vi.mock('electron', () => ({ app: { getPath: () => process.cwd() } }))
vi.mock('../src/main/ipc/guard', () => ({ broadcastToRenderers: mocks.broadcastToRenderers }))
vi.mock('../src/main/services/logger', () => ({ logInfo: vi.fn(), logError: vi.fn() }))
vi.mock('../src/main/ai/providerService', () => ({ buildChatChain: vi.fn() }))
vi.mock('../src/main/services/projectService', () => ({
  addProjects: mocks.addProjects,
  updateProjectWithChanges: mocks.updateProjectWithChanges,
  deleteProjectById: mocks.deleteProjectById,
  setProjectLogo: mocks.setProjectLogo
}))
vi.mock('../src/main/services/logoService', () => ({ fetchLogoForProject: mocks.fetchLogoForProject }))
vi.mock('../src/main/db/projectsRepo', () => ({
  getProject: mocks.getProject,
  listProjects: vi.fn(() => []),
  listProjectIndex: vi.fn(() => [])
}))

import { confirmChatAction } from '../src/main/ai/chatService'
import { clearPendingActions, createPendingAction } from '../src/main/ai/pendingActions'
import { resetLockForTests } from '../src/main/services/lockManager'

interface FakeProject {
  id: string
  name: string
  category: string
  rowVersion: number
  website: string | null
  socials: Record<string, string | undefined>
}

const projects = new Map<string, FakeProject>()

function broadcastEntities(): string[] {
  return mocks.broadcastToRenderers.mock.calls
    .filter((call) => call[0] === 'data:changed')
    .map((call) => (call[1] as { entity: string }).entity)
}

beforeEach(() => {
  vi.clearAllMocks()
  clearPendingActions()
  resetLockForTests()
  projects.clear()
  mocks.getProject.mockImplementation((id: string) => projects.get(id) ?? null)
  mocks.fetchLogoForProject.mockResolvedValue('logos/PRJ-9.png')
})

describe('confirmChatAction broadcast theo entity (P6)', () => {
  it('update thường: chỉ broadcast projects', async () => {
    projects.set('PRJ-1', { id: 'PRJ-1', name: 'Alpha', category: 'event_mmo', rowVersion: 1, website: null, socials: {} })
    mocks.updateProjectWithChanges.mockReturnValue({ name: 'Alpha' })
    const action = createPendingAction({
      type: 'update',
      summary: 'Sửa ghi chú',
      details: [],
      before: null,
      after: null,
      payload: { type: 'update', projectId: 'PRJ-1', changes: { notes: 'mới' } },
      expectedRowVersions: { 'PRJ-1': 1 }
    })

    const result = await confirmChatAction(action.id)

    expect(result.ok).toBe(true)
    expect(broadcastEntities()).toEqual(['projects'])
  })

  it('update có revenueUsd: broadcast thêm revenue và dashboard', async () => {
    projects.set('PRJ-1', { id: 'PRJ-1', name: 'Alpha', category: 'airdrop', rowVersion: 2, website: null, socials: {} })
    mocks.updateProjectWithChanges.mockReturnValue({ name: 'Alpha' })
    const action = createPendingAction({
      type: 'update',
      summary: 'Đổi doanh thu',
      details: [],
      before: null,
      after: null,
      payload: { type: 'update', projectId: 'PRJ-1', changes: { revenueUsd: 25 } },
      expectedRowVersions: { 'PRJ-1': 2 }
    })

    const result = await confirmChatAction(action.id)

    expect(result.ok).toBe(true)
    expect(broadcastEntities()).toEqual(['projects', 'revenue', 'dashboard'])
  })

  it('add: tải logo ngoài tác vụ khóa rồi mới broadcast projects', async () => {
    projects.set('PRJ-9', {
      id: 'PRJ-9',
      name: 'New One',
      category: 'airdrop',
      rowVersion: 1,
      website: 'https://new.example.com',
      socials: {}
    })
    mocks.addProjects.mockReturnValue([
      { name: 'New One', project: { id: 'PRJ-9' }, duplicateOf: null, warning: null, error: null }
    ])
    const action = createPendingAction({
      type: 'add',
      summary: 'Thêm dự án',
      details: [],
      before: null,
      after: null,
      payload: { type: 'add', items: [{ category: 'airdrop', name: 'New One' }] as never }
    })

    const result = await confirmChatAction(action.id)

    expect(result.ok).toBe(true)
    expect(mocks.fetchLogoForProject).toHaveBeenCalledWith(expect.objectContaining({ projectId: 'PRJ-9' }))
    expect(broadcastEntities()).toEqual(['projects'])
    const logoOrder = mocks.fetchLogoForProject.mock.invocationCallOrder[0] ?? 0
    const dataChangedIndex = mocks.broadcastToRenderers.mock.calls.findIndex((call) => call[0] === 'data:changed')
    const broadcastOrder = mocks.broadcastToRenderers.mock.invocationCallOrder[dataChangedIndex] ?? 0
    expect(logoOrder).toBeLessThan(broadcastOrder)
  })

  it('rowVersion lệch: không sửa dữ liệu và KHÔNG broadcast', async () => {
    projects.set('PRJ-1', { id: 'PRJ-1', name: 'Alpha', category: 'event_mmo', rowVersion: 5, website: null, socials: {} })
    const action = createPendingAction({
      type: 'update',
      summary: 'Sửa ghi chú',
      details: [],
      before: null,
      after: null,
      payload: { type: 'update', projectId: 'PRJ-1', changes: { notes: 'x' } },
      expectedRowVersions: { 'PRJ-1': 1 }
    })

    const result = await confirmChatAction(action.id)

    expect(result.ok).toBe(false)
    expect(mocks.updateProjectWithChanges).not.toHaveBeenCalled()
    expect(broadcastEntities()).toEqual([])
  })
})
