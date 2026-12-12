import type { ProjectListItem } from '@shared/projectList'
import { Button } from '../../common/Button'
import { ExternalLink } from '../../common/ExternalLink'
import { ProjectLogo } from '../../common/ProjectLogo'

function websiteHost(url: string | null): string | null {
  if (!url) {
    return null
  }
  try {
    return new URL(url).host || null
  } catch {
    return url
  }
}

/** Card hạng mục (v0.2.0): logo, tên, link web, bước mới nhất. Cả card bấm được để mở chi tiết. */
export function ProjectCard({
  project,
  onOpen
}: {
  project: ProjectListItem
  onOpen: () => void
}): React.JSX.Element {
  const host = websiteHost(project.website)

  return (
    <article className="project-card" onClick={onOpen} data-lock-allow="true">
      <div className="project-card__head">
        <ProjectLogo
          projectId={project.id}
          name={project.name}
          hasLogo={Boolean(project.logoPath)}
          version={project.rowVersion}
        />
        <div className="project-card__titles">
          <h3 className="project-card__name text-clamp-2">{project.name}</h3>
          {host && project.website ? (
            <span className="project-card__web" onClick={(event) => event.stopPropagation()}>
              <ExternalLink url={project.website}>{host}</ExternalLink>
            </span>
          ) : null}
        </div>
      </div>
      <div className="project-card__progress">
        <span className="project-card__progress-label">Tiến trình</span>
        <p className="text-clamp-2">{project.latestStep ?? 'Chưa có bước nào'}</p>
      </div>
      <div className="project-card__footer">
        <Button
          variant="secondary"
          size="sm"
          onClick={(event) => {
            event.stopPropagation()
            onOpen()
          }}
        >
          Xem chi tiết
        </Button>
      </div>
    </article>
  )
}
