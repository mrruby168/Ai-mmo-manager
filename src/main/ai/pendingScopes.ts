import type { ProjectCategory } from '@shared/constants'
import { categoryTab } from '@shared/tabs'
import type { LockScope } from '@shared/types'
import type { PendingActionPayload } from './pendingActions'

/**
 * Tab bị khóa khi xác nhận một PendingAction (P6/P7): suy từ payload thay vì
 * khóa toàn app. `categoryOf` tra category hiện tại của dự án (null = không tìm thấy).
 * Thay đổi có `revenueUsd` khóa thêm tab Doanh thu và Dashboard.
 */
export function pendingActionScopes(
  payload: PendingActionPayload,
  categoryOf: (projectId: string) => ProjectCategory | null
): LockScope[] {
  const scopes = new Set<LockScope>()
  const addProject = (projectId: string): void => {
    const category = categoryOf(projectId)
    if (category) {
      scopes.add(categoryTab(category))
    }
  }

  switch (payload.type) {
    case 'add':
      for (const item of payload.items) {
        scopes.add(categoryTab(item.category))
      }
      break
    case 'update': {
      addProject(payload.projectId)
      if ('revenueUsd' in payload.changes) {
        scopes.add('revenue')
        scopes.add('dashboard')
      }
      break
    }
    case 'delete':
      for (const projectId of payload.projectIds) {
        addProject(projectId)
      }
      break
    case 'step_add':
    case 'step_update':
    case 'step_delete':
      addProject(payload.projectId)
      break
  }

  return [...scopes]
}
