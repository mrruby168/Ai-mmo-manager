import { useFullEdit } from '../../state/FullEditContext'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { formatUsd } from '@shared/format'
import type { Project, ProjectDeletionImpact, RevenueDayEntry, RevenueProjectWeekDays } from '@shared/types'
import { todayGmt7, weekStartOf } from '@shared/week'
import { Button } from '../../common/Button'
import { ErrorBlock, LoadingBlock } from '../../common/EmptyState'
import { ConfirmDialog } from '../../common/Modal'
import { ProjectHeader } from '../projects/ProjectHeader'
import { ProjectFormDialog } from '../projects/ProjectFormDialog'
import { useApp } from '../../state/AppContext'
import { useLock } from '../../state/LockContext'
import { useToast } from '../../state/ToastContext'

const DAY_LABELS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'] as const
const AMOUNT_PATTERN = /^\d+(\.\d{0,2})?$/

interface DayDraft {
  amountText: string
  note: string
}

function formatDay(dateOnly: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateOnly)
    ? `${dateOnly.slice(8, 10)}/${dateOnly.slice(5, 7)}/${dateOnly.slice(0, 4)}`
    : dateOnly
}

function parseAmountDraft(text: string): number | null {
  const trimmed = text.trim()
  if (trimmed === '') {
    return 0
  }
  if (!AMOUNT_PATTERN.test(trimmed)) {
    return null
  }
  const value = Number(trimmed)
  return Number.isFinite(value) && value >= 0 && value <= 1_000_000 ? value : null
}

function draftsFromDetail(detail: RevenueProjectWeekDays): DayDraft[] {
  return detail.days.map((day) => ({
    amountText: day.amountUsd === 0 ? '' : String(day.amountUsd),
    note: day.note
  }))
}

export function RevenueProjectDetailPage({
  projectId,
  weekStart
}: {
  projectId: string
  weekStart: string
}): React.JSX.Element {
  const { closeRevenueProject, refreshData, dataVersion } = useApp()
  const { isTabLocked, beginUserEditing, endUserEditing } = useLock()
  const { pushToast } = useToast()

  const fullEdit = useFullEdit()
  const [project, setProject] = useState<Project | null>(null)
  const [detail, setDetail] = useState<RevenueProjectWeekDays | null>(null)
  const [drafts, setDrafts] = useState<DayDraft[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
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
  const [confirmLeave, setConfirmLeave] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const [projectResult, detailResult] = await Promise.all([
      window.api.projects.get(projectId),
      window.api.revenueWeeks.getProjectDays(projectId, weekStart)
    ])
    if (projectResult.ok && detailResult.ok) {
      setProject(projectResult.data)
      setDetail(detailResult.data)
      setDrafts(draftsFromDetail(detailResult.data))
      setError(projectResult.data ? null : 'Không tìm thấy hạng mục')
    } else {
      setError(!projectResult.ok ? projectResult.error.message : detailResult.ok ? 'Không tải được doanh thu' : detailResult.error.message)
    }
    setLoading(false)
  }, [projectId, weekStart])

  useEffect(() => {
    void load()
  }, [load, dataVersion, fullEdit.enabled])

  const dirty = useMemo(() => {
    if (!detail || drafts.length !== detail.days.length) {
      return false
    }
    return drafts.some((draft, index) => {
      const original = detail.days[index]
      return parseAmountDraft(draft.amountText) !== original.amountUsd || draft.note.trim() !== original.note
    })
  }, [detail, drafts])

  useEffect(() => {
    fullEdit.setDirty('day-form', dirty)
    return () => fullEdit.setDirty('day-form', false)
  }, [dirty, fullEdit.setDirty])

  const totalUsd = useMemo(
    () =>
      drafts.reduce((sum, draft) => {
        const value = parseAmountDraft(draft.amountText)
        return sum + (value ?? 0)
      }, 0),
    [drafts]
  )

  const canMutate = detail?.editable === true && !isTabLocked('revenue')
  const today = todayGmt7()
  const isCurrentWeek = detail?.weekStart === weekStartOf(new Date())

  function handleBack(): void {
    if (dirty) {
      setConfirmLeave(true)
    } else {
      closeRevenueProject()
    }
  }

  async function handleSave(): Promise<void> {
    if (!detail) {
      return
    }
    const payload: RevenueDayEntry[] = []
    for (let index = 0; index < detail.days.length; index += 1) {
      const draft = drafts[index]
      const stored = detail.days[index].amountUsd
      // Ô không đổi giữ nguyên, kể cả số cũ vượt giới hạn.
      const amountUsd = draft.amountText === String(stored) ? stored : parseAmountDraft(draft.amountText)
      if (amountUsd === null) {
        pushToast(
          `Doanh thu ${DAY_LABELS[index]} không hợp lệ (số từ 0 đến 1,000,000, tối đa 2 chữ số thập phân)`,
          'error'
        )
        return
      }
      payload.push({ day: detail.days[index].day, amountUsd, note: draft.note.trim() })
    }
    setSaving(true)
    const result = await window.api.revenueWeeks.saveProjectDays(projectId, detail.weekStart, payload)
    setSaving(false)
    if (!result.ok) {
      pushToast(result.error.message, 'error')
      return
    }
    setDetail(result.data)
    setDrafts(draftsFromDetail(result.data))
    pushToast('Đã lưu doanh thu', 'success')
    refreshData()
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
    closeRevenueProject()
  }

  if (loading) {
    return <LoadingBlock message="Đang tải doanh thu…" />
  }

  if (error || !project || !detail) {
    return (
      <ErrorBlock
        message={error ?? 'Không tìm thấy hạng mục'}
        action={<Button onClick={closeRevenueProject}>Quay lại danh sách</Button>}
      />
    )
  }

  return (
    <>
      <ProjectHeader
        project={project}
        canMutate={!isTabLocked('revenue')}
        logoBusy={null}
        showLogoActions={false}
        onBack={handleBack}
        onEdit={() => setFormOpen(true)}
        onDelete={() => setConfirmDelete(true)}
      />

      <section className="card revenue-day-card">
        <div className="row revenue-day-card__head">
          <div>
            <h2>
              Doanh thu chi tiết theo ngày
              {isCurrentWeek ? ' (Tuần này)' : ''}
            </h2>
            <p className="muted">
              Theo dõi doanh thu từng ngày trong tuần {formatDay(detail.weekStart)} –{' '}
              {formatDay(detail.days[detail.days.length - 1]?.day ?? detail.weekStart)}
            </p>
            {detail.closed && !detail.editable ? <p className="muted">Tuần đã chốt — không sửa được.</p> : null}
            {!detail.closed && !detail.editable ? (
              <p className="muted">Chỉ sửa doanh thu của tuần hiện tại.</p>
            ) : null}
          </div>
          <Button variant="primary" size="sm" loading={saving} disabled={!dirty || !canMutate} onClick={() => void handleSave()}>
            Lưu thay đổi
          </Button>
        </div>

        <div className="revenue-day-table-wrap">
          <table className="table revenue-day-table">
            <thead>
              <tr>
                <th>Ngày</th>
                <th>Thời gian</th>
                <th>Trạng thái</th>
                <th>Ghi chú</th>
                <th>Doanh thu ($)</th>
              </tr>
            </thead>
            <tbody>
              {detail.days.map((day, index) => {
                const status =
                  day.day < today ? 'Đã qua' : day.day === today ? 'Hôm nay' : 'Chưa diễn ra'
                const draft = drafts[index] ?? { amountText: '', note: '' }
                const parsed = parseAmountDraft(draft.amountText)
                return (
                  <tr key={day.day}>
                    <td>{DAY_LABELS[index]}</td>
                    <td>{formatDay(day.day)}</td>
                    <td>
                      <span className={status === 'Hôm nay' ? 'revenue-day-status--today' : 'muted'}>{status}</span>
                    </td>
                    <td>
                      <input
                        className="field__control revenue-day-note"
                        value={draft.note}
                        disabled={!canMutate}
                        maxLength={100}
                        placeholder="Ghi chú tuỳ chọn…"
                        aria-label={`Ghi chú ${DAY_LABELS[index]}`}
                        onChange={(event) =>
                          setDrafts((current) =>
                            current.map((entry, entryIndex) =>
                              entryIndex === index ? { ...entry, note: event.target.value } : entry
                            )
                          )
                        }
                        onFocus={() => void beginUserEditing()}
                        onBlur={() => void endUserEditing()}
                      />
                    </td>
                    <td className="revenue-day-amount">
                      <input
                        className={`field__control revenue-day-amount__input${parsed !== null && parsed > 0 ? ' revenue-day-amount__input--positive' : ''}`}
                        value={draft.amountText}
                        disabled={!canMutate}
                        inputMode="decimal"
                        placeholder="0.00"
                        aria-label={`Doanh thu ${DAY_LABELS[index]} (USD)`}
                        onChange={(event) =>
                          setDrafts((current) =>
                            current.map((entry, entryIndex) =>
                              entryIndex === index ? { ...entry, amountText: event.target.value } : entry
                            )
                          )
                        }
                        onFocus={() => void beginUserEditing()}
                        onBlur={() => void endUserEditing()}
                      />
                    </td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr>
                <td>Tổng tuần</td>
                <td>
                  {formatDay(detail.weekStart)} – {formatDay(detail.days[detail.days.length - 1]?.day ?? detail.weekStart)}
                </td>
                <td>7 ngày</td>
                <td />
                <td className={totalUsd > 0 ? 'revenue-amount--positive' : undefined}>{formatUsd(totalUsd, true)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <ProjectFormDialog
        open={formOpen}
        mode="edit"
        project={project}
        defaultCategory={project.category}
        onClose={() => setFormOpen(false)}
        onSaved={(updated) => {
          setProject(updated)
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

      <ConfirmDialog
        open={confirmLeave}
        title="Chưa lưu thay đổi"
        message="Bạn đang có thay đổi doanh thu chưa lưu. Rời trang sẽ bỏ các thay đổi này."
        confirmLabel="Rời đi"
        cancelLabel="Ở lại"
        onCancel={() => setConfirmLeave(false)}
        onConfirm={() => {
          setConfirmLeave(false)
          closeRevenueProject()
        }}
      />
    </>
  )
}
