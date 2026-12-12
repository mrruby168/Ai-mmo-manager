import type { ProjectStep } from '@shared/types'
import { getDatabase } from './connection'

interface StepRow {
  id: number
  project_id: string
  title: string
  content: string
  created_at: string
  updated_at: string
}

function mapRow(row: StepRow): ProjectStep {
  return {
    id: Number(row.id),
    projectId: row.project_id,
    title: row.title,
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

/** Bước của một hạng mục theo thứ tự tạo, cũ nhất trước (bước thêm mới nằm cuối danh sách). */
export function listSteps(projectId: string): ProjectStep[] {
  const rows = getDatabase()
    .prepare('SELECT id, project_id, title, content, created_at, updated_at FROM project_steps WHERE project_id = ? ORDER BY id ASC')
    .all(projectId)
  return (rows as unknown as StepRow[]).map(mapRow)
}

export function getStep(id: number): ProjectStep | null {
  const row = getDatabase()
    .prepare('SELECT id, project_id, title, content, created_at, updated_at FROM project_steps WHERE id = ?')
    .get(id)
  return row ? mapRow(row as unknown as StepRow) : null
}

export function insertStep(projectId: string, title: string, content: string, createdAt: string, updatedAt: string): number {
  const result = getDatabase()
    .prepare('INSERT INTO project_steps (project_id, title, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
    .run(projectId, title, content, createdAt, updatedAt)
  return Number(result.lastInsertRowid)
}

export function updateStep(id: number, title: string, content: string, updatedAt: string): boolean {
  const result = getDatabase()
    .prepare('UPDATE project_steps SET title = ?, content = ?, updated_at = ? WHERE id = ?')
    .run(title, content, updatedAt, id)
  return Number(result.changes) > 0
}

export function deleteStep(id: number): boolean {
  const result = getDatabase().prepare('DELETE FROM project_steps WHERE id = ?').run(id)
  return Number(result.changes) > 0
}
