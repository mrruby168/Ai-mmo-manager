import { afterAll, describe, expect, it } from 'vitest'
import { closeDatabase, getDatabase, openDatabase } from '../src/main/db/connection'
import { getProject, listProjectsPage } from '../src/main/db/projectsRepo'
import { createProject, deleteProjectById, importProjects } from '../src/main/services/projectService'
import { buildExportPayload, buildExportText } from '../src/main/services/exportService'
import { createStep, deleteStepById, listStepsForProject, updateStepById } from '../src/main/services/stepService'

openDatabase(':memory:')

afterAll(() => {
  closeDatabase()
})

function forceUpdatedAt(id: string, updatedAt: string): void {
  getDatabase().prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(updatedAt, id)
}

function latestStepOnCard(id: string): string | null {
  const project = getProject(id)
  if (!project) {
    throw new Error(`thiếu dự án ${id}`)
  }
  const result = listProjectsPage({
    category: project.category,
    search: project.name,
    status: 'all',
    cost: 'all',
    deadline: 'all',
    today: '2026-11-19',
    page: 1,
    pageSize: 20
  })
  return result.items.find((item) => item.id === id)?.latestStep ?? null
}

describe('project steps', () => {
  it('thêm 3 bước: mới nhất lên card, xoá bước mới nhất thì hiện bước trước đó', () => {
    const project = createProject({ category: 'event_mmo', name: 'Dự án Bước' })
    forceUpdatedAt(project.id, '2026-01-01T00:00:00.000Z')

    const first = createStep(project.id, { title: 'Bước một', content: 'nội dung 1' })
    createStep(project.id, { title: 'Bước hai', content: 'nội dung 2' })
    const third = createStep(project.id, { title: 'Bước ba', content: '' })

    // Thứ tự cũ → mới: bước thêm sau nằm cuối danh sách.
    expect(listStepsForProject(project.id).map((s) => s.title)).toEqual(['Bước một', 'Bước hai', 'Bước ba'])
    expect(latestStepOnCard(project.id)).toBe('Bước ba')

    // Thêm bước đẩy hạng mục lên đầu danh sách (updated_at mới).
    expect(getProject(project.id)?.updatedAt).not.toBe('2026-01-01T00:00:00.000Z')

    deleteStepById(third.id)
    expect(latestStepOnCard(project.id)).toBe('Bước hai')
    expect(listStepsForProject(project.id)).toHaveLength(2)
    expect(first.title).toBe('Bước một')
  })

  it('sửa bước giữ nguyên ngày tạo và đổi nội dung', () => {
    const project = createProject({ category: 'airdrop', name: 'Dự án Sửa Bước' })
    const step = createStep(project.id, { title: 'Tiêu đề cũ', content: 'cũ' })

    const updated = updateStepById(step.id, { title: 'Tiêu đề mới', content: 'mới' })

    expect(updated.title).toBe('Tiêu đề mới')
    expect(updated.content).toBe('mới')
    expect(updated.createdAt).toBe(step.createdAt)
    expect(listStepsForProject(project.id)[0]?.title).toBe('Tiêu đề mới')
  })

  it('báo NOT_FOUND khi dự án/bước không tồn tại và từ chối tiêu đề rỗng', () => {
    expect(() => createStep('PRJ-999', { title: 'Bước lạc' })).toThrow(/Không tìm thấy hạng mục/)
    expect(() => updateStepById(999_999, { title: 'Sửa lạc' })).toThrow(/Không tìm thấy bước/)
    expect(() => deleteStepById(999_999)).toThrow(/Không tìm thấy bước/)

    const project = createProject({ category: 'ai_work', name: 'Dự án Validation' })
    expect(() => createStep(project.id, { title: '   ' })).toThrow()
    expect(listStepsForProject(project.id)).toEqual([])
  })

  it('import JSON có bước + doanh thu, xuất rồi nhập lại giữ nguyên (round-trip)', () => {
    const payload = {
      schemaVersion: '1.0',
      projects: [
        {
          category: 'ai_work',
          name: 'Hạng mục Nhập',
          platformInfo: 'Nền tảng nhập',
          revenueUsd: 42.5,
          steps: [
            { title: 'Bước đầu', content: 'a', createdAt: '2026-11-01T00:00:00.000Z' },
            { title: 'Bước sau', content: 'b' }
          ]
        }
      ]
    }

    const imported = importProjects(payload)
    expect(imported.addedCount).toBe(1)
    const created = imported.results[0]?.project
    expect(created).not.toBeNull()
    if (!created) {
      throw new Error('nhập thất bại')
    }
    expect(created.platformInfo).toBe('Nền tảng nhập')
    expect(created.revenueUsd).toBe(42.5)

    const steps = listStepsForProject(created.id)
    expect(steps.map((s) => s.title)).toEqual(['Bước đầu', 'Bước sau'])
    expect(steps[0]?.createdAt).toBe('2026-11-01T00:00:00.000Z')

    const exported = buildExportPayload([created])
    const exportedItem = exported.projects[0] as Record<string, unknown>
    expect(exportedItem.platformInfo).toBe('Nền tảng nhập')
    // Phase 1: JSON danh sách dự án không còn mang revenueUsd (doanh thu thuộc loại finance riêng).
    expect(exportedItem).not.toHaveProperty('revenueUsd')
    expect(exportedItem.steps).toEqual([
      { title: 'Bước đầu', content: 'a', createdAt: '2026-11-01T00:00:00.000Z' },
      { title: 'Bước sau', content: 'b', createdAt: steps[1]?.createdAt }
    ])

    const text = buildExportText([created])
    expect(text).toContain('[AI Work]')
    expect(text).toContain('Doanh thu:')
    expect(text).toContain('Bước mới nhất: Bước sau')

    deleteProjectById(created.id)
    const reimported = importProjects(exported)
    expect(reimported.addedCount).toBe(1)
    const restored = reimported.results[0]?.project
    if (!restored) {
      throw new Error('nhập lại thất bại')
    }
    // Nhập lại từ file xuất (không còn revenueUsd) ⇒ doanh thu tuần hiện tại về 0, bước giữ nguyên.
    expect(restored.revenueUsd).toBe(0)
    expect(listStepsForProject(restored.id).map((s) => s.title)).toEqual(['Bước đầu', 'Bước sau'])

    // File cũ/AI có revenueUsd vẫn nhập được như trước (payload tay, không qua file xuất).
    const legacy = importProjects({
      schemaVersion: '1.0',
      projects: [{ category: 'ai_work', name: 'Hạng mục Legacy Doanh Thu', revenueUsd: 42.5 }]
    })
    expect(legacy.addedCount).toBe(1)
    expect(legacy.results[0]?.project?.revenueUsd).toBe(42.5)
  })

  it('file import cũ không có trường mới vẫn hợp lệ với mặc định 0/rỗng', () => {
    const imported = importProjects({
      schemaVersion: '1.0',
      projects: [{ category: 'event_mmo', name: 'Hạng mục Cũ' }]
    })
    expect(imported.addedCount).toBe(1)
    const project = imported.results[0]?.project
    expect(project?.platformInfo).toBe('')
    expect(project?.revenueUsd).toBe(0)
    if (project) {
      expect(listStepsForProject(project.id)).toEqual([])
      expect(latestStepOnCard(project.id)).toBeNull()
    }
  })
})
