import { Bot, Calendar, History, Pencil, ShoppingCart, Smartphone, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { formatUsd } from '@shared/format'
import { formatActivityDateTime, fromGmt7InputValue, toGmt7InputValue } from '@shared/activityFormat'
import { CATEGORY_LABEL } from '@shared/tabs'
import type { ProjectCategory } from '@shared/constants'
import type { ActivityLogEntry } from '@shared/types'
import { Button } from '../../common/Button'
import { ConfirmDialog } from '../../common/Modal'
import { useFullEdit } from '../../state/FullEditContext'
import { useLock } from '../../state/LockContext'
import { useToast } from '../../state/ToastContext'

const CATEGORIES: ProjectCategory[] = ['event_mmo', 'airdrop', 'ai_work']

function ActivityIcon({ category }: { category: ProjectCategory | null }): React.JSX.Element {
  const props = { size: 16, strokeWidth: 1.75, 'aria-hidden': true } as const
  if (category === 'event_mmo') {
    return <ShoppingCart {...props} />
  }
  if (category === 'airdrop') {
    return <Smartphone {...props} />
  }
  if (category === 'ai_work') {
    return <Bot {...props} />
  }
  return <History {...props} />
}

function formatActivityAmount(value: number): string {
  return value > 0 ? `+${formatUsd(value, true)}` : formatUsd(value, true)
}

function parseAmountInput(text: string): number | null {
  const trimmed = text.trim()
  if (trimmed === '') {
    return null
  }
  const value = Number(trimmed)
  return Number.isFinite(value) && value > 0 && value <= 1_000_000 ? value : null
}

/** Card Lịch sử hoạt động trên Dashboard: chỉ ghi nhớ, không cộng vào doanh thu. */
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
  const showControls = fullEdit.enabled && !isTabLocked('dashboard')
  const [formOpen, setFormOpen] = useState(false)
  const [category, setCategory] = useState<ProjectCategory | ''>('')
  const [content, setContent] = useState('')
  const [amountText, setAmountText] = useState('')
  const [categoryError, setCategoryError] = useState(false)
  const [contentError, setContentError] = useState(false)
  const [amountError, setAmountError] = useState(false)
  const [editingEntry, setEditingEntry] = useState<ActivityLogEntry | null>(null)
  const [editCategory, setEditCategory] = useState<ProjectCategory | ''>('')
  const [editContent, setEditContent] = useState('')
  const [editAmountText, setEditAmountText] = useState('')
  const [editTimeText, setEditTimeText] = useState('')
  const [editCategoryError, setEditCategoryError] = useState(false)
  const [editContentError, setEditContentError] = useState(false)
  const [editAmountError, setEditAmountError] = useState(false)
  const [editTimeError, setEditTimeError] = useState(false)
  const [deletingEntry, setDeletingEntry] = useState<ActivityLogEntry | null>(null)
  const [busy, setBusy] = useState(false)

  function resetCreateForm(): void {
    setCategory('')
    setContent('')
    setAmountText('')
    setCategoryError(false)
    setContentError(false)
    setAmountError(false)
  }

  async function handleCreate(): Promise<void> {
    const name = content.trim()
    const amountUsd = parseAmountInput(amountText)
    const hasCategoryError = category === ''
    const hasContentError = name.length === 0
    const hasAmountError = amountUsd === null
    setCategoryError(hasCategoryError)
    setContentError(hasContentError)
    setAmountError(hasAmountError)
    if (hasCategoryError) {
      pushToast('Hãy chọn loại hạng mục', 'error')
      return
    }
    if (hasContentError) {
      pushToast('Tên dự án không được rỗng', 'error')
      return
    }
    if (hasAmountError) {
      pushToast('Số tiền phải lớn hơn 0 và tối đa 1,000,000', 'error')
      return
    }
    setBusy(true)
    const result = await window.api.activity.create({ category, content: name, amountUsd })
    setBusy(false)
    if (!result.ok) {
      pushToast(result.error.message, 'error')
      return
    }
    resetCreateForm()
    setFormOpen(false)
    pushToast('Đã thêm hoạt động', 'success')
    onChanged()
  }

  function openEdit(entry: ActivityLogEntry): void {
    setEditingEntry(entry)
    setEditCategory(entry.category ?? '')
    setEditContent(entry.content)
    setEditAmountText(entry.amountUsd === null ? '' : String(entry.amountUsd))
    setEditTimeText(toGmt7InputValue(entry.createdAt))
    setEditCategoryError(false)
    setEditContentError(false)
    setEditAmountError(false)
    setEditTimeError(false)
  }

  async function handleUpdate(): Promise<void> {
    if (!editingEntry) {
      return
    }
    const name = editContent.trim()
    const amountUsd = parseAmountInput(editAmountText)
    const createdAt = fromGmt7InputValue(editTimeText)
    const hasCategoryError = editCategory === ''
    const hasContentError = name.length === 0
    const hasAmountError = amountUsd === null
    const hasTimeError = createdAt === null
    setEditCategoryError(hasCategoryError)
    setEditContentError(hasContentError)
    setEditAmountError(hasAmountError)
    setEditTimeError(hasTimeError)
    if (hasCategoryError) {
      pushToast('Hãy chọn loại hạng mục', 'error')
      return
    }
    if (hasContentError) {
      pushToast('Tên dự án không được rỗng', 'error')
      return
    }
    if (hasAmountError) {
      pushToast('Số tiền phải lớn hơn 0 và tối đa 1,000,000', 'error')
      return
    }
    if (hasTimeError) {
      pushToast('Thời gian không hợp lệ', 'error')
      return
    }
    setBusy(true)
    const result = await window.api.activity.update(editingEntry.id, {
      category: editCategory,
      content: name,
      amountUsd,
      createdAt
    })
    setBusy(false)
    if (!result.ok) {
      pushToast(result.error.message, 'error')
      return
    }
    setEditingEntry(null)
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

  return (
    <section className="card activity-card dashboard-history-card" aria-label="Lịch sử hoạt động">
      <div className="section-title">
        <div>
          <h2 className="dashboard-card-title">Lịch sử hoạt động</h2>
          <p className="muted dashboard-card-subtitle">Các hoạt động & giao dịch gần đây</p>
        </div>
        {showControls && !formOpen ? (
          <Button className="activity-add-btn" variant="primary" size="sm" onClick={() => setFormOpen(true)}>
            + Thêm
          </Button>
        ) : null}
      </div>

      {formOpen ? (
        <div className="stack activity-form">
          <select
            className="field__control"
            value={category}
            aria-label="Loại hạng mục"
            aria-invalid={categoryError}
            onChange={(event) => {
              setCategory(event.target.value as ProjectCategory | '')
              setCategoryError(false)
            }}
          >
            <option value="" disabled>
              Chọn loại hạng mục
            </option>
            {CATEGORIES.map((value) => (
              <option key={value} value={value}>
                {CATEGORY_LABEL[value]}
              </option>
            ))}
          </select>
          <input
            className="field__control"
            value={content}
            maxLength={200}
            placeholder="Tên dự án"
            aria-label="Tên dự án"
            aria-invalid={contentError}
            onChange={(event) => {
              setContent(event.target.value)
              setContentError(false)
            }}
          />
          <input
            className="field__control activity-form__amount"
            value={amountText}
            inputMode="decimal"
            placeholder="Số tiền"
            aria-label="Số tiền"
            aria-invalid={amountError}
            onChange={(event) => {
              setAmountText(event.target.value)
              setAmountError(false)
            }}
          />
          <p className="muted activity-form__note">Thời gian tự lấy theo giờ máy (GMT+7)</p>
          <div className="row activity-form__actions">
            <Button variant="primary" size="sm" loading={busy} onClick={() => void handleCreate()}>
              Lưu
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                setFormOpen(false)
                resetCreateForm()
              }}
            >
              Huỷ
            </Button>
          </div>
        </div>
      ) : null}

      <div className="activity-list">
        {activities.length === 0 && !formOpen ? (
          <p className="muted">
            Chưa có hoạt động.{showControls ? ' Bấm Thêm để ghi lại.' : ''}
          </p>
        ) : null}
        {activities.map((entry) =>
          editingEntry?.id === entry.id ? (
            <article key={entry.id} className="activity-item activity-item--editing">
              <div className="stack activity-form">
                <select
                  className="field__control"
                  value={editCategory}
                  aria-label="Loại hạng mục"
                  aria-invalid={editCategoryError}
                  onChange={(event) => {
                    setEditCategory(event.target.value as ProjectCategory | '')
                    setEditCategoryError(false)
                  }}
                >
                  <option value="" disabled>
                    Chọn loại hạng mục
                  </option>
                  {CATEGORIES.map((value) => (
                    <option key={value} value={value}>
                      {CATEGORY_LABEL[value]}
                    </option>
                  ))}
                </select>
                <input
                  className="field__control"
                  value={editContent}
                  maxLength={200}
                  aria-label="Tên dự án"
                  aria-invalid={editContentError}
                  onChange={(event) => {
                    setEditContent(event.target.value)
                    setEditContentError(false)
                  }}
                />
                <input
                  className="field__control activity-form__amount"
                  value={editAmountText}
                  inputMode="decimal"
                  aria-label="Số tiền"
                  aria-invalid={editAmountError}
                  onChange={(event) => {
                    setEditAmountText(event.target.value)
                    setEditAmountError(false)
                  }}
                />
                <input
                  className="field__control"
                  type="datetime-local"
                  value={editTimeText}
                  aria-label="Thời gian (GMT+7)"
                  aria-invalid={editTimeError}
                  onChange={(event) => {
                    setEditTimeText(event.target.value)
                    setEditTimeError(false)
                  }}
                />
                <div className="row activity-form__actions">
                  <Button variant="primary" size="sm" loading={busy} onClick={() => void handleUpdate()}>
                    Lưu
                  </Button>
                  <Button variant="ghost" size="sm" disabled={busy} onClick={() => setEditingEntry(null)}>
                    Huỷ
                  </Button>
                </div>
              </div>
            </article>
          ) : (
            <article key={entry.id} className="activity-item">
              <div className="activity-item__main">
                <span className="activity-item__icon" aria-hidden="true">
                  <ActivityIcon category={entry.category} />
                </span>
                <span className="activity-item__texts">
                  <strong className="activity-item__name" title={entry.content}>
                    {entry.content}
                  </strong>
                  <span className="muted activity-item__meta">
                    <Calendar size={12} strokeWidth={1.75} aria-hidden="true" />
                    {formatActivityDateTime(entry.createdAt)}
                  </span>
                </span>
                {entry.amountUsd !== null ? (
                  <span
                    className={
                      entry.amountUsd > 0
                        ? 'activity-item__amount activity-item__amount--positive'
                        : entry.amountUsd < 0
                          ? 'activity-item__amount activity-item__amount--negative'
                          : 'activity-item__amount'
                    }
                  >
                    {formatActivityAmount(entry.amountUsd)}
                  </span>
                ) : null}
                {showControls ? (
                  <span className="row activity-item__actions">
                    <button
                      type="button"
                      className="activity-item__icon-btn activity-item__icon-btn--edit"
                      aria-label="Sửa hoạt động"
                      title="Sửa hoạt động"
                      onClick={() => openEdit(entry)}
                    >
                      <Pencil size={14} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="activity-item__icon-btn activity-item__icon-btn--delete"
                      aria-label="Xóa hoạt động"
                      title="Xóa hoạt động"
                      onClick={() => setDeletingEntry(entry)}
                    >
                      <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </span>
                ) : null}
              </div>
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
