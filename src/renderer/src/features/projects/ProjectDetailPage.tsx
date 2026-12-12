import { useCallback, useEffect, useState } from 'react'
import type { ProjectStatus } from '@shared/constants'
import { formatUsd } from '@shared/format'
import { CATEGORY_LABEL, categoryTab } from '@shared/tabs'
import type { Project } from '@shared/types'
import { getDeadlineInfo, todayDateOnly } from '@shared/date-utils'
import { Badge, CostBadge } from '../../common/Badge'
import { Button } from '../../common/Button'
import { ErrorBlock, LoadingBlock } from '../../common/EmptyState'
import { ExternalLink } from '../../common/ExternalLink'
import { ConfirmDialog } from '../../common/Modal'
import { ProjectLogo } from '../../common/ProjectLogo'
import { useApp } from '../../state/AppContext'
import { useLock } from '../../state/LockContext'
import { useToast } from '../../state/ToastContext'
import { ProjectFormDialog } from './ProjectFormDialog'
import { StepList } from './StepList'

const STATUS_OPTIONS: Array<{ value: ProjectStatus; label: string }> = [
  { value: 'not_joined', label: 'Chưa tham gia' },
  { value: 'in_progress', label: 'Đang thực hiện' },
  { value: 'completed', label: 'Hoàn thành' }
]

function payloadFrom(project: Project, overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    category: project.category,
    name: project.name,
    website: project.website,
    socials: project.socials,
    taskSummary: project.taskSummary,
    howToJoin: project.howToJoin,
    startDate: project.startDate,
    endDate: project.endDate,
    costType: project.costType,
    costAmountUsd: project.costAmountUsd,
    status: project.status,
    verification: project.verification,
    sources: project.sources,
    notes: project.notes,
    platformInfo: project.platformInfo,
    revenueUsd: project.revenueUsd,
    ...overrides
  }
}

function parseRevenueDraft(text: string): number | null {
  const trimmed = text.trim()
  if (trimmed === '') {
    return 0
  }
  const value = Number(trimmed)
  return Number.isFinite(value) && value >= 0 ? value : null
}

export function ProjectDetailPage({ projectId }: { projectId: string }): React.JSX.Element {
  const { closeProject, refreshData, dataVersion } = useApp()
  const { isTabLocked, beginUserEditing, endUserEditing } = useLock()
  const { pushToast } = useToast()

  const [project, setProject] = useState<Project | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [notesDraft, setNotesDraft] = useState('')
  const [savingNotes, setSavingNotes] = useState(false)
  const [notesSaved, setNotesSaved] = useState(false)
  const [platformDraft, setPlatformDraft] = useState('')
  const [savingPlatform, setSavingPlatform] = useState(false)
  const [platformSaved, setPlatformSaved] = useState(false)
  const [revenueDraft, setRevenueDraft] = useState('')
  const [savingRevenue, setSavingRevenue] = useState(false)
  const [logoBusy, setLogoBusy] = useState<'file' | 'auto' | null>(null)

  const syncDrafts = useCallback((data: Project) => {
    setNotesDraft(data.notes)
    setPlatformDraft(data.platformInfo)
    setRevenueDraft(data.revenueUsd === 0 ? '' : String(data.revenueUsd))
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    const result = await window.api.projects.get(projectId)
    if (result.ok) {
      setProject(result.data)
      if (result.data) {
        syncDrafts(result.data)
      }
      setError(result.data ? null : 'Không tìm thấy dự án')
    } else {
      setError(result.error.message)
    }
    setLoading(false)
  }, [projectId, syncDrafts])

  useEffect(() => {
    void load()
  }, [load, dataVersion])

  const closeForm = useCallback(() => setFormOpen(false), [])

  async function savePatch(overrides: Record<string, unknown>, successMessage: string): Promise<boolean> {
    if (!project) {
      return false
    }
    const result = await window.api.projects.update(project.id, payloadFrom(project, overrides), project.rowVersion)
    if (!result.ok) {
      pushToast(result.error.message, 'error')
      return false
    }
    setProject(result.data)
    syncDrafts(result.data)
    pushToast(successMessage, 'success')
    refreshData()
    return true
  }

  async function handleStatus(status: ProjectStatus): Promise<void> {
    if (!project || status === project.status) {
      return
    }
    await savePatch({ status }, 'Đã lưu trạng thái')
  }

  async function handleSaveNotes(): Promise<void> {
    setSavingNotes(true)
    const ok = await savePatch({ notes: notesDraft }, 'Đã lưu ghi chú')
    setSavingNotes(false)
    setNotesSaved(ok)
  }

  async function handleSavePlatform(): Promise<void> {
    setSavingPlatform(true)
    const ok = await savePatch({ platformInfo: platformDraft }, 'Đã lưu thông tin nền tảng')
    setSavingPlatform(false)
    setPlatformSaved(ok)
  }

  async function handleSaveRevenue(): Promise<void> {
    const value = parseRevenueDraft(revenueDraft)
    if (value === null) {
      pushToast('Doanh thu phải là số không âm (bỏ trống = 0)', 'error')
      return
    }
    setSavingRevenue(true)
    await savePatch({ revenueUsd: value }, 'Đã lưu doanh thu')
    setSavingRevenue(false)
  }

  async function handleDelete(): Promise<void> {
    if (!project) {
      return
    }
    setDeleting(true)
    const result = await window.api.projects.remove(project.id)
    setDeleting(false)
    if (!result.ok) {
      pushToast(result.error.message, 'error')
      return
    }
    setConfirmDelete(false)
    pushToast('Đã xóa hạng mục', 'success')
    refreshData()
    closeProject()
  }

  async function handleLogo(mode: 'file' | 'auto'): Promise<void> {
    if (!project) {
      return
    }
    setLogoBusy(mode)
    const result = await window.api.projects.setLogo(
      mode === 'file' ? { id: project.id } : { id: project.id, autoFetch: true }
    )
    setLogoBusy(null)
    if (!result.ok) {
      pushToast(result.error.message, 'error')
      return
    }
    setProject(result.data.project)
    syncDrafts(result.data.project)
    pushToast(result.data.message, result.data.logoUpdated ? 'success' : 'info')
    refreshData()
  }

  if (loading) {
    return <LoadingBlock message="Đang tải hạng mục…" />
  }

  if (error || !project) {
    return (
      <ErrorBlock
        message={error ?? 'Không tìm thấy hạng mục'}
        action={<Button onClick={closeProject}>Quay lại danh sách</Button>}
      />
    )
  }

  const canMutate = !isTabLocked(categoryTab(project.category))

  const deadline = getDeadlineInfo(project.endDate, todayDateOnly())
  const socialEntries = Object.entries(project.socials).flatMap(([key, value]) =>
    Array.isArray(value) ? value.map((url, index) => ({ key: `${key}-${index}`, label: key, url })) : value ? [{ key, label: key, url: value }] : []
  )
  const hasOtherInfo =
    project.status !== 'not_joined' ||
    project.costType !== 'unverified' ||
    project.costAmountUsd !== null ||
    project.verification === 'verified' ||
    Boolean(project.startDate || project.endDate || project.taskSummary || project.howToJoin) ||
    socialEntries.length > 0 ||
    project.sources.length > 0

  return (
    <>
      <div className="page-header">
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <Button variant="ghost" onClick={closeProject} aria-label="Quay lại danh sách">
            ←
          </Button>
          <ProjectLogo projectId={project.id} name={project.name} hasLogo={Boolean(project.logoPath)} size="detail" version={project.rowVersion} />
          <div className="page-header__title">
            <h1>{project.name}</h1>
            <div className="row">
              <Badge tone="neutral">{CATEGORY_LABEL[project.category]}</Badge>
              {project.website ? <ExternalLink url={project.website}>{project.website}</ExternalLink> : null}
            </div>
          </div>
        </div>
        <div className="row">
          <Button size="sm" variant="secondary" loading={logoBusy === 'file'} disabled={!canMutate} onClick={() => void handleLogo('file')}>
            Đổi logo
          </Button>
          <Button size="sm" variant="ghost" loading={logoBusy === 'auto'} disabled={!canMutate} onClick={() => void handleLogo('auto')}>
            Làm mới logo
          </Button>
          <Button variant="secondary" onClick={() => setFormOpen(true)} disabled={!canMutate}>
            Sửa
          </Button>
          <Button variant="danger" onClick={() => setConfirmDelete(true)} disabled={!canMutate}>
            Xóa
          </Button>
        </div>
      </div>

      <div className="project-detail">
        <section className="card">
          <h2>Thông tin nền tảng</h2>
          <div className="stack" style={{ marginTop: 'var(--space-4)' }}>
            <textarea
              className="field__control project-detail__notes-input"
              value={platformDraft}
              disabled={!canMutate}
              placeholder="Chưa có thông tin nền tảng."
              onChange={(event) => {
                setPlatformDraft(event.target.value)
                setPlatformSaved(false)
              }}
              onFocus={() => void beginUserEditing()}
              onBlur={() => void endUserEditing()}
            />
            <div className="row">
              <Button variant="primary" size="sm" loading={savingPlatform} disabled={!canMutate} onClick={() => void handleSavePlatform()}>
                Lưu thông tin nền tảng
              </Button>
              {platformSaved ? <span className="muted">Đã lưu</span> : null}
            </div>
          </div>
        </section>

        <section className="card">
          <h2>Ghi chú</h2>
          <div className="stack" style={{ marginTop: 'var(--space-4)' }}>
            <textarea
              className="field__control project-detail__notes-input"
              value={notesDraft}
              disabled={!canMutate}
              onChange={(event) => {
                setNotesDraft(event.target.value)
                setNotesSaved(false)
              }}
              onFocus={() => void beginUserEditing()}
              onBlur={() => void endUserEditing()}
            />
            <div className="row">
              <Button variant="primary" size="sm" loading={savingNotes} disabled={!canMutate} onClick={() => void handleSaveNotes()}>
                Lưu ghi chú
              </Button>
              {notesSaved ? <span className="muted">Đã lưu</span> : null}
            </div>
          </div>
        </section>

        <section className="card">
          <h2>Doanh thu</h2>
          <div className="stack" style={{ marginTop: 'var(--space-4)' }}>
            <p className="project-detail__revenue-current">
              Hiện tại: <strong>{formatUsd(project.revenueUsd)}</strong>
            </p>
            <div className="row project-detail__revenue-form">
              <input
                className="field__control"
                type="number"
                min="0"
                step="0.01"
                value={revenueDraft}
                disabled={!canMutate}
                placeholder="0"
                aria-label="Doanh thu (USD)"
                onChange={(event) => setRevenueDraft(event.target.value)}
                onFocus={() => void beginUserEditing()}
                onBlur={() => void endUserEditing()}
              />
              <span className="muted">USD</span>
              <Button variant="primary" size="sm" loading={savingRevenue} disabled={!canMutate} onClick={() => void handleSaveRevenue()}>
                Lưu doanh thu
              </Button>
            </div>
          </div>
        </section>

        <section className="card">
          <h2>Các bước</h2>
          <div style={{ marginTop: 'var(--space-4)' }}>
            <StepList projectId={project.id} canMutate={canMutate} />
          </div>
        </section>

        {hasOtherInfo ? (
          <details className="card project-detail__other">
            <summary>Thông tin khác</summary>
            <div className="stack" style={{ marginTop: 'var(--space-4)' }}>
              <div className="project-detail__status">
                <div className="muted">Trạng thái</div>
                <div className="segmented" role="group" aria-label="Trạng thái hạng mục" style={{ marginTop: 'var(--space-2)' }}>
                  {STATUS_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className={`segmented__item${project.status === option.value ? ' segmented__item--active' : ''}`}
                      aria-pressed={project.status === option.value}
                      disabled={!canMutate}
                      onClick={() => void handleStatus(option.value)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
              <dl className="definition-list">
                <dt>Chi phí</dt>
                <dd>
                  <CostBadge costType={project.costType} amountUsd={project.costAmountUsd} />
                </dd>
                <dt>Xác minh</dt>
                <dd>{project.verification === 'verified' ? 'Đã xác minh' : 'Chưa xác minh'}</dd>
                <dt>Bắt đầu</dt>
                <dd>{project.startDate ?? 'Chưa rõ'}</dd>
                <dt>Kết thúc</dt>
                <dd>{project.endDate ?? 'Chưa rõ'}</dd>
                <dt>Còn lại</dt>
                <dd className={`deadline--${deadline.tone}`}>{deadline.text}</dd>
                <dt>Mạng xã hội</dt>
                <dd>
                  {socialEntries.length === 0
                    ? 'Chưa có'
                    : socialEntries.map((entry) => (
                        <div key={entry.key}>
                          <ExternalLink url={entry.url}>{entry.label}</ExternalLink>
                        </div>
                      ))}
                </dd>
                <dt>Nội dung nhiệm vụ</dt>
                <dd>{project.taskSummary || 'Chưa có'}</dd>
                <dt>Cách tham gia</dt>
                <dd>{project.howToJoin || 'Chưa có'}</dd>
                <dt>Nguồn tham khảo</dt>
                <dd>
                  {project.sources.length === 0
                    ? 'Chưa có'
                    : project.sources.map((url) => (
                        <div key={url}>
                          <ExternalLink url={url}>{url}</ExternalLink>
                        </div>
                      ))}
                </dd>
              </dl>
            </div>
          </details>
        ) : null}
      </div>

      <ProjectFormDialog
        open={formOpen}
        mode="edit"
        project={project}
        defaultCategory={project.category}
        onClose={closeForm}
        onSaved={(updated) => {
          setProject(updated)
          syncDrafts(updated)
          refreshData()
        }}
      />

      <ConfirmDialog
        open={confirmDelete}
        danger
        busy={deleting}
        title="Xóa hạng mục?"
        message={
          <div className="stack">
            <p>
              Bạn sắp xóa <strong>{project.name}</strong> ({project.id}).
            </p>
            <p className="muted">Khoản doanh thu liên quan được giữ lại (không gắn dự án). Tin tức của dự án sẽ bị xóa.</p>
          </div>
        }
        confirmLabel="Xóa hạng mục"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void handleDelete()}
      />
    </>
  )
}
