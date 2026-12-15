import { ProjectAdvancedCard } from '../../common/AdvancedFields'
import { useFullEdit } from '../../state/FullEditContext'
import { useCallback, useEffect, useState } from 'react'
import { categoryTab } from '@shared/tabs'
import { formatUsd } from '@shared/format'
import type { Project, ProjectDeletionImpact } from '@shared/types'
import { Button } from '../../common/Button'
import { ErrorBlock, LoadingBlock } from '../../common/EmptyState'
import { ConfirmDialog } from '../../common/Modal'
import { ProjectHeader } from './ProjectHeader'
import { ProjectFormDialog } from './ProjectFormDialog'
import { StepList } from './StepList'
import { useApp } from '../../state/AppContext'
import { useLock } from '../../state/LockContext'
import { useToast } from '../../state/ToastContext'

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
    ...overrides
  }
}

/**
 * Trang chi tiết hạng mục Sales/MMO/AI Work (đợt D): đúng 3 card —
 * Thông tin nền tảng, Ghi chú, Các bước. Doanh thu nhập ở tab Doanh thu.
 */
export function ProjectDetailPage({ projectId }: { projectId: string }): React.JSX.Element {
  const { closeProject, refreshData, dataVersion } = useApp()
  const { isTabLocked, beginUserEditing, endUserEditing } = useLock()
  const { pushToast } = useToast()

  const fullEdit = useFullEdit()
  const [project, setProject] = useState<Project | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deletionImpact, setDeletionImpact] = useState<ProjectDeletionImpact | null>(null)

  useEffect(() => {
    if (!confirmDelete || !project) {
      setDeletionImpact(null)
      return
    }
    let active = true
    void window.api.projects.getDeletionImpact(project.id).then((result) => {
      if (active && result.ok) {
        setDeletionImpact(result.data)
      }
    })
    return () => {
      active = false
    }
  }, [confirmDelete, project])
  const [notesDraft, setNotesDraft] = useState('')
  const [savingNotes, setSavingNotes] = useState(false)
  const [notesSaved, setNotesSaved] = useState(false)
  const [platformDraft, setPlatformDraft] = useState('')
  const [savingPlatform, setSavingPlatform] = useState(false)
  const [platformSaved, setPlatformSaved] = useState(false)
  const [logoBusy, setLogoBusy] = useState<'file' | 'auto' | null>(null)

  const syncDrafts = useCallback((data: Project) => {
    setNotesDraft(data.notes)
    setPlatformDraft(data.platformInfo)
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

  return (
    <>
      <ProjectHeader
        project={project}
        canMutate={canMutate}
        logoBusy={logoBusy}
        onBack={closeProject}
        onLogoFile={() => void handleLogo('file')}
        onLogoAuto={() => void handleLogo('auto')}
        onEdit={() => setFormOpen(true)}
        onDelete={() => setConfirmDelete(true)}
      />

      <div className="project-detail project-detail-layout">
        <div className="stack project-detail-layout__side">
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
        </div>

        {fullEdit.enabled ? <ProjectAdvancedCard key={project.rowVersion} project={project} /> : null}

        <section className="card project-detail__steps-card">
          <StepList projectId={project.id} canMutate={canMutate} />
        </section>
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
            {deletionImpact ? (
              <p className="muted">
                Doanh thu của dự án này sẽ bị mất hẳn: tuần này {formatUsd(deletionImpact.currentWeekUsd, true)} · các
                tuần trước {formatUsd(deletionImpact.pastWeeksUsd, true)} · tổng{' '}
                {formatUsd(deletionImpact.totalUsd, true)}. Không hoàn tác được.
              </p>
            ) : (
              <p className="muted">Doanh thu của dự án này sẽ bị xóa theo. Không hoàn tác được.</p>
            )}
          </div>
        }
        confirmLabel="Xóa hạng mục"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void handleDelete()}
      />
    </>
  )
}
