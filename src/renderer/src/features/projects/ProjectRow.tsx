import { getDeadlineInfo, todayDateOnly } from '@shared/date-utils'
import type { ProjectListItem } from '@shared/projectList'
import { CostBadge, StatusBadge } from '../../common/Badge'
import { ProjectLogo } from '../../common/ProjectLogo'

const CATEGORY_LABEL = { event_mmo: 'Event MMO', airdrop: 'Airdrop', ai_work: 'AI Work' } as const

export function ProjectRow({
  project,
  onOpen,
  priority = false,
  selectMode = false,
  onTogglePriority
}: {
  project: ProjectListItem
  onOpen: () => void
  priority?: boolean
  selectMode?: boolean
  onTogglePriority?: () => void
}): React.JSX.Element {
  const deadline = getDeadlineInfo(project.endDate, todayDateOnly())
  const summary = project.summary || 'Chưa có mô tả nhiệm vụ'
  const className = [
    'project-row',
    deadline.tone === 'expired' ? 'project-row--expired' : '',
    priority ? 'project-row--priority' : '',
    selectMode ? 'project-row--selecting' : ''
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <button
      type="button"
      className={className}
      onClick={selectMode ? onTogglePriority : onOpen}
      aria-pressed={selectMode ? priority : undefined}
      data-lock-allow="true"
    >
      <span className="project-row__identity">
        <ProjectLogo projectId={project.id} name={project.name} hasLogo={Boolean(project.logoPath)} version={project.rowVersion} />
        <span className="project-row__name text-clamp-2">{project.name}</span>
      </span>
      <span className="project-row__task text-clamp-2">
        <span className="muted">{CATEGORY_LABEL[project.category]} · </span>
        {summary}
      </span>
      <span className="project-row__deadline">
        <span>{project.endDate ?? 'Chưa rõ'}</span>
        <span className={`deadline--${deadline.tone}`}>{deadline.text}</span>
      </span>
      <span className="project-row__status">
        <StatusBadge status={project.status} />
      </span>
      <span className="project-row__cost">
        <CostBadge costType={project.costType} amountUsd={project.costAmountUsd} />
      </span>
    </button>
  )
}
