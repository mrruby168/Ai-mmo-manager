import { CreatedAtField } from '../../common/AdvancedFields'
import { useFullEdit } from '../../state/FullEditContext'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ProjectStep } from '@shared/types'
import { Button } from '../../common/Button'
import { ErrorBlock, LoadingBlock } from '../../common/EmptyState'
import { ConfirmDialog } from '../../common/Modal'
import { useApp } from '../../state/AppContext'
import { useToast } from '../../state/ToastContext'
import { StepFormDialog } from './StepFormDialog'

function formatStepDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return iso
  }
  return new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(
    date
  )
}

/**
 * Danh sách bước của một hạng mục (đợt D): Bước 1 → Bước N từ trên xuống (cũ → mới),
 * bước cuối cùng là bước hiện tại được nổi bật và luôn nằm cuối danh sách.
 */
export function StepList({
  projectId,
  canMutate
}: {
  projectId: string
  canMutate: boolean
}): React.JSX.Element {
  const fullEdit = useFullEdit()
  const { dataVersion, refreshData } = useApp()
  const { pushToast } = useToast()
  const [steps, setSteps] = useState<ProjectStep[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editingStep, setEditingStep] = useState<ProjectStep | null>(null)
  const [deletingStep, setDeletingStep] = useState<ProjectStep | null>(null)
  const [deleting, setDeleting] = useState(false)
  const scrollRef = useRef<HTMLDivElement | null>(null)

  const load = useCallback(async () => {
    const result = await window.api.steps.list(projectId)
    if (result.ok) {
      setSteps(result.data)
      setError(null)
    } else {
      setError(result.error.message)
    }
  }, [projectId])

  useEffect(() => {
    void load()
  }, [load, dataVersion])

  // Bước hiện tại (cuối danh sách) luôn hiện trong khung cuộn sau khi tải/thêm bước.
  useEffect(() => {
    const element = scrollRef.current
    if (element) {
      element.scrollTop = element.scrollHeight
    }
  }, [steps])

  function handleChanged(): void {
    void load()
    refreshData()
  }

  function openCreate(): void {
    setEditingStep(null)
    setFormOpen(true)
  }

  function openEdit(step: ProjectStep): void {
    setEditingStep(step)
    setFormOpen(true)
  }

  async function handleDelete(): Promise<void> {
    if (!deletingStep) {
      return
    }
    setDeleting(true)
    const result = await window.api.steps.remove(deletingStep.id)
    setDeleting(false)
    if (!result.ok) {
      pushToast(result.error.message, 'error')
      return
    }
    setDeletingStep(null)
    pushToast('Đã xóa bước', 'success')
    handleChanged()
  }

  return (
    <div className="step-list">
      <div className="row step-list__head">
        <div>
          <h2>Các bước thực hiện</h2>
          {steps !== null ? <p className="muted">{steps.length} bước</p> : null}
        </div>
        {canMutate ? (
          <Button variant="primary" size="sm" onClick={openCreate}>
            Thêm bước
          </Button>
        ) : null}
      </div>

      {error ? <ErrorBlock message={error} action={<Button onClick={() => void load()}>Thử lại</Button>} /> : null}
      {steps === null && !error ? <LoadingBlock message="Đang tải các bước…" /> : null}
      {steps !== null && steps.length === 0 ? <p className="muted">Chưa có bước nào.</p> : null}

      {steps !== null && steps.length > 0 ? (
        <div className="step-list__scroll" ref={scrollRef}>
          <div className="stack">
            {steps.map((step, index) => {
              const isLatest = index === steps.length - 1
              return (
                <article key={step.id} className={`step-card${isLatest ? ' step-card--latest' : ''}`}>
                  <div className="row step-card__head">
                    <span className={isLatest ? 'step-card__label step-card__label--latest' : 'step-card__label'}>
                      Bước {index + 1}
                      {isLatest ? ' – Hiện tại' : ''}
                    </span>
                    {fullEdit.enabled ? (
                      <CreatedAtField kind="step" id={step.id} createdAt={step.createdAt} />
                    ) : (
                      <span className="muted step-card__date">{formatStepDate(step.createdAt)}</span>
                    )}
                    {canMutate ? (
                      <span className="row step-card__actions">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(step)}>
                          Sửa
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setDeletingStep(step)}>
                          Xóa
                        </Button>
                      </span>
                    ) : null}
                  </div>
                  <h3 className="step-card__title">{step.title}</h3>
                  {step.content ? <p className="step-card__content">{step.content}</p> : null}
                </article>
              )
            })}
          </div>
        </div>
      ) : null}

      <StepFormDialog
        open={formOpen}
        projectId={projectId}
        step={editingStep}
        onClose={() => setFormOpen(false)}
        onSaved={handleChanged}
      />

      <ConfirmDialog
        open={deletingStep !== null}
        danger
        busy={deleting}
        title="Xóa bước?"
        message={
          deletingStep ? (
            <p>
              Bạn sắp xóa bước <strong>{deletingStep.title}</strong>.
            </p>
          ) : null
        }
        confirmLabel="Xóa bước"
        onCancel={() => setDeletingStep(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  )
}
