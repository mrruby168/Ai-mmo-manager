import { CATEGORY_LABEL } from '@shared/tabs'
import type { Project } from '@shared/types'
import { Badge } from '../../common/Badge'
import { Button } from '../../common/Button'
import { ExternalLink } from '../../common/ExternalLink'
import { ProjectLogo } from '../../common/ProjectLogo'

interface ProjectHeaderProps {
  project: Project
  canMutate: boolean
  logoBusy: 'file' | 'auto' | null
  /** Ẩn 2 nút đổi/làm mới logo (trang chi tiết doanh thu lấy logo từ dữ liệu dự án). Mặc định hiện. */
  showLogoActions?: boolean
  onBack: () => void
  onLogoFile?: () => void
  onLogoAuto?: () => void
  onEdit: () => void
  onDelete: () => void
}

/** Header dự án dùng chung cho trang chi tiết hạng mục và chi tiết doanh thu (đợt D). */
export function ProjectHeader({
  project,
  canMutate,
  logoBusy,
  showLogoActions = true,
  onBack,
  onLogoFile,
  onLogoAuto,
  onEdit,
  onDelete
}: ProjectHeaderProps): React.JSX.Element {
  return (
    <div className="page-header">
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <Button variant="ghost" onClick={onBack} aria-label="Quay lại danh sách">
          ←
        </Button>
        <ProjectLogo
          projectId={project.id}
          name={project.name}
          hasLogo={Boolean(project.logoPath)}
          size="detail"
          version={project.rowVersion}
        />
        <div className="page-header__title">
          <h1>{project.name}</h1>
          <div className="row">
            <Badge tone="neutral">{CATEGORY_LABEL[project.category]}</Badge>
            {project.website ? <ExternalLink url={project.website}>{project.website}</ExternalLink> : null}
          </div>
        </div>
      </div>
      <div className="row">
        {showLogoActions && onLogoFile && onLogoAuto ? (
          <>
            <Button
              size="sm"
              variant="secondary"
              loading={logoBusy === 'file'}
              disabled={!canMutate}
              onClick={onLogoFile}
            >
              Đổi logo
            </Button>
            <Button size="sm" variant="ghost" loading={logoBusy === 'auto'} disabled={!canMutate} onClick={onLogoAuto}>
              Làm mới logo
            </Button>
          </>
        ) : null}
        <Button variant="secondary" onClick={onEdit} disabled={!canMutate}>
          Sửa
        </Button>
        <Button variant="danger" onClick={onDelete} disabled={!canMutate}>
          Xóa
        </Button>
      </div>
    </div>
  )
}
