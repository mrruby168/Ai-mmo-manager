import { stepInputSchema } from '@shared/schemas'
import type { ProjectStep } from '@shared/types'
import { withTransaction } from '../db/connection'
import { getProject } from '../db/projectsRepo'
import { deleteStep, getStep, insertStep, listSteps, updateStep } from '../db/stepsRepo'
import { touchProject } from '../db/projectsRepo'
import { ProjectError } from './projectService'

export function listStepsForProject(projectId: string): ProjectStep[] {
  return listSteps(projectId)
}

export function createStep(projectId: string, rawInput: unknown): ProjectStep {
  const input = stepInputSchema.parse(rawInput)
  if (!getProject(projectId)) {
    throw new ProjectError('NOT_FOUND', 'Không tìm thấy hạng mục để thêm bước')
  }
  const now = new Date().toISOString()
  return withTransaction(() => {
    const id = insertStep(projectId, input.title, input.content ?? '', now, now)
    touchProject(projectId, now)
    const created = getStep(id)
    if (!created) {
      throw new ProjectError('NOT_FOUND', 'Không tìm thấy bước vừa thêm')
    }
    return created
  })
}

export function updateStepById(id: number, rawInput: unknown): ProjectStep {
  const input = stepInputSchema.parse(rawInput)
  const existing = getStep(id)
  if (!existing) {
    throw new ProjectError('NOT_FOUND', 'Không tìm thấy bước cần sửa')
  }
  const now = new Date().toISOString()
  return withTransaction(() => {
    updateStep(id, input.title, input.content ?? '', now)
    touchProject(existing.projectId, now)
    const updated = getStep(id)
    if (!updated) {
      throw new ProjectError('NOT_FOUND', 'Không tìm thấy bước vừa sửa')
    }
    return updated
  })
}

export function deleteStepById(id: number): void {
  const existing = getStep(id)
  if (!existing) {
    throw new ProjectError('NOT_FOUND', 'Không tìm thấy bước cần xóa')
  }
  const now = new Date().toISOString()
  withTransaction(() => {
    deleteStep(id)
    touchProject(existing.projectId, now)
  })
}
