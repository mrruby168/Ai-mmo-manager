import { CreatedAtField } from '../../common/AdvancedFields'
import { useFullEdit } from '../../state/FullEditContext'
import { useState } from 'react'
import { formatUsd } from '@shared/format'
import type { ActivityLogEntry } from '@shared/types'
import { gmt7DateOnly, todayGmt7 } from '@shared/week'
import { Button } from '../../common/Button'
import { ConfirmDialog } from '../../common/Modal'
import { useLock } from '../../state/LockContext'
import { useToast } from '../../state/ToastContext'

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

function formatDay(dateOnly: string): string {
  return `${dateOnly.slice(8, 10)}/${dateOnly.slice(5, 7)}/${dateOnly.slice(0, 4)}`
}

function relativeActivityTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return iso
  }
  const day = gmt7DateOnly(date)
  const today = todayGmt7()
  if (day === today) {
    return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`
  }
  const diffDays = Math.round((Date.parse(today) - Date.parse(day)) / 86_400_000)
  if (diffDays === 1) {
    return 'Hôm qua'
  }
  if (diffDays >= 2 && diffDays <= 30) {
    return `${diffDays} ngày trước`
  }
  return formatDay(day)
}

function formatActivityAmount(value: number): string {
  return value > 0 ? `+${formatUsd(value, true)}` : formatUsd(value, true)
}

function parseAmountInput(text: string): number | null | undefined {
  const trimmed = text.trim()
  if (trimmed === '') {
    return null
  }
  const value = Number(trimmed)
  return Number.isFinite(value) && Math.abs(value) <= 1_000_000 ? value : undefined
}

/** Card Lịch sử hoạt động trên Dashboard (đợt D): nhập tay, không cộng vào doanh thu. */
export function ActivityHistoryCard({
  activities,
  onChanged
}: {
  activities: ActivityLogEntry[]
  onChanged: () => void
}): React.JSX.Element {
  const fullEdit = useFullEdit()
  const { isTabLocked } = useLock()
  const { pushToast } = useToast()
  const [formOpen, setFormOpen] = useState(false)
  const [content, setContent] = useState('')
  const [amountText, setAmountText] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editContent, setEditContent] = useState('')
  const [editAmountText, setEditAmountText] = useState('')
  const [deletingEntry, setDeletingEntry] = useState<ActivityLogEntry | null>(null)
  const [busy, setBusy] = useState(false)

  const canMutate = !isTabLocked('dashboard')

  async function handleCreate(): Promise<void> {
    if (!content.trim()) {
      pushToast('Nội dung hoạt động không được rỗng', 'error')
      return
    }
    const amountUsd = parseAmountInput(amountText)
    if (amountUsd === undefined) {
      pushToast('Số tiền phải là số từ -1,000,000 đến 1,000,000', 'error')
      return
    }
    setBusy(true)
    const result = await window.api.activity.create({ content: content.trim(), amountUsd })
    setBusy(false)
    if (!result.ok) {
      pushToast(result.error.message, 'error')
      return
    }
    setContent('')
    setAmountText('')
    setFormOpen(false)
    pushToast('Đã thêm hoạt động', 'success')
    onChanged()
  }

  async function handleUpdate(): Promise<void> {
    if (!editingId || !editContent.trim()) {
      pushToast('Nội dung hoạt động không được rỗng', 'error')
      return
    }
    const amountUsd = parseAmountInput(editAmountText)
    if (amountUsd === undefined) {
      pushToast('Số tiền phải là số từ -1,000,000 đến 1,000,000', 'error')
      return
    }
    setBusy(true)
    const result = await window.api.activity.update(editingId, {
      content: editContent.trim(),
      amountUsd
    })
    setBusy(false)
    if (!result.ok) {
      pushToast(result.error.message, 'error')
      return
    }
    setEditingId(null)
    pushToast('Đã lưu hoạt động', 'success')
    onChanged()
  }

  async function handleDelete(): Promise<void> {
    if (!deletingEntry) {
      return
    }
    setBusy(true)
    const result = await window.api.activity.remove(deletingEntry.id)
    setBusy(false)
    if (!result.ok) {
      pushToast(result.error.message, 'error')
      return
    }
    setDeletingEntry(null)
    pushToast('Đã xóa hoạt động', 'success')
    onChanged()
  }

  function openEdit(entry: ActivityLogEntry): void {
    setEditingId(entry.id)
    setEditContent(entry.content)
    setEditAmountText(entry.amountUsd === null ? '' : String(entry.amountUsd))
  }

  return (
    <section className="card activity-card dashboard-history-card" aria-label="Lịch sử hoạt động">
      <div className="section-title">
        <div>
          <h2 className="dashboard-card-title">Lịch sử hoạt động</h2>
          <p className="muted dashboard-card-subtitle">Các hoạt động & giao dịch gần đây</p>
        </div>
        {canMutate && !formOpen ? (
          <Button className="activity-add-btn" variant="primary" size="sm" onClick={() => setFormOpen(true)}>
            + Thêm
          </Button>
        ) : null}
      </div>

      {formOpen ? (
        <div className="stack activity-form">
          <input
            className="field__control"
            value={content}
            maxLength={200}
            placeholder="Nội dung hoạt động…"
            aria-label="Nội dung hoạt động"
            onChange={(event) => setContent(event.target.value)}
          />
          <input
            className="field__control activity-form__amount"
            value={amountText}
            inputMode="decimal"
            placeholder="Số tiền (tuỳ chọn)"
            aria-label="Số tiền (tuỳ chọn)"
            onChange={(event) => setAmountText(event.target.value)}
          />
          <div className="row activity-form__actions">
            <Button variant="primary" size="sm" loading={busy} onClick={() => void handleCreate()}>
              Lưu
            </Button>
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => setFormOpen(false)}>
              Huỷ
            </Button>
          </div>
        </div>
      ) : null}

      <div className="activity-list">
        {activities.length === 0 && !formOpen ? (
          <p className="muted">Chưa có hoạt động. Bấm Thêm để ghi lại.</p>
        ) : null}
        {activities.map((entry) =>
          editingId === entry.id ? (
            <article key={entry.id} className="activity-item activity-item--editing">
              <div className="stack activity-form">
                <input
                  className="field__control"
                  value={editContent}
                  maxLength={200}
                  aria-label="Nội dung hoạt động"
                  onChange={(event) => setEditContent(event.target.value)}
                />
                <input
                  className="field__control activity-form__amount"
                  value={editAmountText}
                  inputMode="decimal"
                  placeholder="Số tiền (tuỳ chọn)"
                  aria-label="Số tiền (tuỳ chọn)"
                  onChange={(event) => setEditAmountText(event.target.value)}
                />
                <div className="row activity-form__actions">
                  <Button variant="primary" size="sm" loading={busy} onClick={() => void handleUpdate()}>
                    Lưu
                  </Button>
                  <Button variant="ghost" size="sm" disabled={busy} onClick={() => setEditingId(null)}>
                    Huỷ
                  </Button>
                </div>
              </div>
            </article>
          ) : (
            <article key={entry.id} className="activity-item">
              <div className="row activity-item__head">
                <strong>{entry.content}</strong>
                {canMutate ? (
                  <span className="row activity-item__actions">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(entry)}>
                      Sửa
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setDeletingEntry(entry)}>
                      Xóa
                    </Button>
                  </span>
                ) : null}
              </div>
              <p className="muted activity-item__meta">
                {entry.amountUsd !== null ? (
                  <>
                    <span
                      className={
                        entry.amountUsd > 0
                          ? 'activity-item__amount--positive'
                          : entry.amountUsd < 0
                            ? 'activity-item__amount--negative'
                            : undefined
                      }
                    >
                      {formatActivityAmount(entry.amountUsd)}
                    </span>
                    {' · '}
                  </>
                ) : null}
                {fullEdit.enabled ? (
                    <CreatedAtField kind="activity" id={entry.id} createdAt={entry.createdAt} />
                  ) : (
                    relativeActivityTime(entry.createdAt)
                  )}
              </p>
            </article>
          )
        )}
      </div>

      <ConfirmDialog
        open={deletingEntry !== null}
        danger
        busy={busy}
        title="Xóa hoạt động?"
        message={
          deletingEntry ? (
            <p>
              Bạn sắp xóa hoạt động <strong>{deletingEntry.content}</strong>.
            </p>
          ) : null
        }
        confirmLabel="Xóa hoạt động"
        onCancel={() => setDeletingEntry(null)}
        onConfirm={() => void handleDelete()}
      />
    </section>
  )
}
