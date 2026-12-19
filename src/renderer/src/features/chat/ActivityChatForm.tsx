import { useState } from 'react'
import { CATEGORY_LABEL } from '@shared/tabs'
import type { ProjectCategory } from '@shared/constants'
import { Button } from '../../common/Button'
import { useApp } from '../../state/AppContext'
import { useToast } from '../../state/ToastContext'

const CATEGORIES: ProjectCategory[] = ['event_mmo', 'airdrop', 'ai_work']
const MAX_ROWS = 10

interface ActivityRow {
  id: number
  category: ProjectCategory | ''
  content: string
  amountText: string
}

function emptyRow(id: number): ActivityRow {
  return { id, category: '', content: '', amountText: '' }
}

/**
 * Form thêm Lịch sử hoạt động NGAY trong khung chat (tạo hàng loạt qua IPC,
 * không gọi LLM, không cần bật Toàn quyền). Mode 1 = 1 dòng; Mode 2 = tối đa 10 dòng.
 */
export function ActivityChatForm({
  mode,
  onClose,
  onSuccess
}: {
  mode: 1 | 2
  onClose: () => void
  onSuccess: (count: number) => void
}): React.JSX.Element {
  const { refreshData } = useApp()
  const { pushToast } = useToast()
  const [rows, setRows] = useState<ActivityRow[]>(() => (mode === 1 ? [emptyRow(1)] : [emptyRow(1), emptyRow(2)]))
  const [nextRowId, setNextRowId] = useState(mode === 1 ? 2 : 3)
  const [errors, setErrors] = useState<Record<number, string>>({})
  const [busy, setBusy] = useState(false)

  function updateRow(id: number, patch: Partial<ActivityRow>): void {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)))
    setErrors((current) => {
      const next = { ...current }
      delete next[id]
      return next
    })
  }

  function addRow(): void {
    if (rows.length >= MAX_ROWS) {
      return
    }
    setRows((current) => [...current, emptyRow(nextRowId)])
    setNextRowId((current) => current + 1)
  }

  function removeRow(id: number): void {
    if (rows.length <= 1) {
      return
    }
    setRows((current) => current.filter((row) => row.id !== id))
    setErrors((current) => {
      const next = { ...current }
      delete next[id]
      return next
    })
  }

  async function handleSave(): Promise<void> {
    if (rows.length > MAX_ROWS) {
      pushToast('Tối đa 10 sự kiện mỗi lần thêm', 'error')
      return
    }
    const items: Array<{ category: ProjectCategory; content: string; amountUsd: number }> = []
    const nextErrors: Record<number, string> = {}
    rows.forEach((row, index) => {
      const label = `Dòng ${index + 1}`
      const name = row.content.trim()
      const amount = Number(row.amountText.trim())
      if (row.category === '') {
        nextErrors[row.id] = `${label}: chưa chọn loại hạng mục`
        return
      }
      if (name.length === 0) {
        nextErrors[row.id] = `${label}: tên dự án không được rỗng`
        return
      }
      if (!Number.isFinite(amount) || row.amountText.trim() === '' || amount <= 0 || amount > 1_000_000) {
        nextErrors[row.id] = `${label}: số tiền phải lớn hơn 0 và tối đa 1,000,000`
        return
      }
      items.push({ category: row.category, content: name, amountUsd: amount })
    })
    setErrors(nextErrors)
    const firstError = Object.values(nextErrors)[0]
    if (firstError) {
      pushToast(firstError, 'error')
      return
    }
    setBusy(true)
    const result = await window.api.activity.createMany({ items })
    setBusy(false)
    if (!result.ok) {
      pushToast(result.error.message, 'error')
      return
    }
    refreshData()
    onSuccess(items.length)
  }

  return (
    <div className="chat-activity-form" role="form" aria-label="Thêm lịch sử hoạt động qua chat">
      <div className="chat-activity-form__head">
        <strong>{mode === 1 ? 'Thêm 1 sự kiện' : 'Thêm nhiều sự kiện'}</strong>
        <span className="muted">Thời gian tự lấy theo giờ máy (GMT+7)</span>
      </div>
      {rows.map((row, index) => (
        <div key={row.id} className="chat-activity-row">
          <span className="chat-activity-row__label">Dòng {index + 1}</span>
          <select
            className="field__control chat-activity-row__category"
            value={row.category}
            aria-label={`Loại hạng mục dòng ${index + 1}`}
            aria-invalid={Boolean(errors[row.id])}
            onChange={(event) => updateRow(row.id, { category: event.target.value as ProjectCategory | '' })}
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
            className="field__control chat-activity-row__name"
            value={row.content}
            maxLength={200}
            placeholder="Tên dự án"
            aria-label={`Tên dự án dòng ${index + 1}`}
            aria-invalid={Boolean(errors[row.id])}
            onChange={(event) => updateRow(row.id, { content: event.target.value })}
          />
          <input
            className="field__control chat-activity-row__amount"
            value={row.amountText}
            inputMode="decimal"
            placeholder="Số tiền"
            aria-label={`Số tiền dòng ${index + 1}`}
            aria-invalid={Boolean(errors[row.id])}
            onChange={(event) => updateRow(row.id, { amountText: event.target.value })}
          />
          <button
            type="button"
            className="chat-activity-row__remove"
            aria-label={`Xóa dòng ${index + 1}`}
            title="Xóa dòng"
            disabled={rows.length <= 1 || busy}
            onClick={() => removeRow(row.id)}
          >
            ✕
          </button>
          {errors[row.id] ? (
            <span className="chat-activity-row__error" role="alert">
              {errors[row.id]}
            </span>
          ) : null}
        </div>
      ))}
      {mode === 2 ? (
        <div className="chat-activity-form__addrow">
          <Button variant="ghost" size="sm" disabled={rows.length >= MAX_ROWS || busy} onClick={addRow}>
            + Thêm dòng
          </Button>
          <span className="muted">Tối đa 10 sự kiện</span>
        </div>
      ) : null}
      <div className="row chat-activity-form__actions">
        <Button variant="primary" size="sm" loading={busy} onClick={() => void handleSave()}>
          Lưu
        </Button>
        <Button variant="ghost" size="sm" disabled={busy} onClick={onClose}>
          Huỷ
        </Button>
      </div>
    </div>
  )
}
