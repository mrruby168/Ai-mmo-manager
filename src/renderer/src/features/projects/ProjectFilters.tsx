import { SearchInput } from '../../common/Field'
import type { DeadlineTone } from '@shared/date-utils'
import { daysRemaining, getDeadlineInfo } from '@shared/date-utils'
import { normalizeNameKey } from '@shared/normalize'
import type { ProjectStatus } from '@shared/constants'
import type { Project } from '@shared/types'
import type { CostFilter, DeadlineFilter } from '@shared/projectList'

export type { CostFilter, DeadlineFilter }

export interface ProjectFilterState {
  search: string
  status: ProjectStatus | 'all'
  cost: CostFilter
  deadline: DeadlineFilter
}

export const emptyFilters: ProjectFilterState = {
  search: '',
  status: 'all',
  cost: 'all',
  deadline: 'all'
}

function matchesDeadline(project: Project, filter: DeadlineFilter, today: string): boolean {
  if (filter === 'all') {
    return true
  }
  if (filter === 'none') {
    return !project.endDate
  }
  if (!project.endDate) {
    return false
  }
  const days = daysRemaining(project.endDate, today)
  switch (filter) {
    case 'soon3':
      return days >= 0 && days <= 3
    case 'soon7':
      return days >= 0 && days <= 7
    case 'active':
      return days >= 0
    case 'expired':
      return days < 0
  }
}

function sortByDeadline(projects: Project[], today: string): Project[] {
  return [...projects].sort((left, right) => {
    if (!left.endDate && !right.endDate) {
      return left.name.localeCompare(right.name)
    }
    if (!left.endDate) {
      return 1
    }
    if (!right.endDate) {
      return -1
    }
    const leftDays = daysRemaining(left.endDate, today)
    const rightDays = daysRemaining(right.endDate, today)
    const leftExpired = leftDays < 0
    const rightExpired = rightDays < 0
    if (leftExpired !== rightExpired) {
      return leftExpired ? 1 : -1
    }
    if (leftDays !== rightDays) {
      return leftDays - rightDays
    }
    return left.name.localeCompare(right.name)
  })
}

export function applyProjectFilters(projects: Project[], filters: ProjectFilterState, today: string): Project[] {
  const searchKey = normalizeNameKey(filters.search)
  const filtered = projects.filter((project) => {
    if (searchKey && !normalizeNameKey(project.name).includes(searchKey)) {
      return false
    }
    if (filters.status !== 'all' && project.status !== filters.status) {
      return false
    }
    if (filters.cost !== 'all' && project.costType !== filters.cost) {
      return false
    }
    return matchesDeadline(project, filters.deadline, today)
  })
  return sortByDeadline(filtered, today)
}

export function deadlineToneFor(project: Project, today: string): DeadlineTone {
  return getDeadlineInfo(project.endDate, today).tone
}

export function ProjectFilters({
  filters,
  onChange
}: {
  filters: ProjectFilterState
  onChange: (filters: ProjectFilterState) => void
}): React.JSX.Element {
  // v0.2.0: chỉ còn ô tìm kiếm (trạng thái/chi phí/deadline luôn gửi 'all' — xem ProjectListPage).
  return (
    <div className="toolbar toolbar--projects">
      <SearchInput
        value={filters.search}
        onChange={(search) => onChange({ ...filters, search })}
        placeholder="Tìm theo tên hạng mục…"
        label="Tìm kiếm hạng mục"
      />
    </div>
  )
}
