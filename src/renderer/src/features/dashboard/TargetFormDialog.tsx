import { useEffect, useState } from 'react'
import type { DashboardTarget } from '@shared/types'
import { Button } from '../../common/Button'
import { CheckboxField, Field, TextInput } from '../../common/Field'
import { Modal } from '../../common/Modal'
import { useToast } from '../../state/ToastContext'

function parseOptionalNumber(text: string): number | null | undefined {
  const trimmed = text.trim()
  if (trimmed === '') {
    return null
  }
  const value = Number(trimmed)
  return Number.isFinite(value) && value >= 0 ? value : undefined
}

export function TargetFormDialog({
  open,
  target,
  onClose,
  onSaved
}: {
  open: boolean
  target: DashboardTarget | null
  onClose: () => void
  onSaved: () => void
}): React.JSX.Element {
  const { pushToast } = useToast()
  const [title, setTitle] = useState('')
  const [targetValue, setTargetValue] = useState('')
  const [currentValue, setCurrentValue] = useState('')
  const [unit, setUnit] = useState('')
  const [isDone, setIsDone] = useState(false)
  const [sortOrder, setSortOrder] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) {
      return
    }
    setTitle(target?.title ?? '')
    setTargetValue(target?.targetValue === null || target?.targetValue === undefined ? '' : String(target.targetValue))
    setCurrentValue(
      target?.currentValue === null || target?.currentValue === undefined ? '' : String(target.currentValue)
    )
    setUnit(target?.unit ?? '')
    setIsDone(target?.isDone ?? false)
    setSortOrder(target ? String(target.sortOrder) : '')
    setError(null)
  }, [open, target])

  async function handleSave(): Promise<void> {
    if (!title.trim()) {
      setError('Tên mục tiêu không được rỗng')
      return
    }
    const parsedTarget = parseOptionalNumber(targetValue)
    const parsedCurrent = parseOptionalNumber(currentValue)
    if (parsedTarget === undefined || parsedCurrent === undefined) {
      setError('Giá trị mục tiêu phải là số không âm (bỏ trống nếu không có)')
      return
    }
    const parsedSort = sortOrder.trim() === '' ? undefined : Number.parseInt(sortOrder.trim(), 10)
    if (parsedSort !== undefined && (!Number.isInteger(parsedSort) || parsedSort < 0)) {
      setError('Thứ tự ưu tiên phải là số nguyên không âm (bỏ trống nếu không có)')
      return
    }

    const input = {
      title: title.trim(),
      targetValue: parsedTarget,
      currentValue: parsedCurrent,
      unit: unit.trim(),
      isDone,
      ...(parsedSort === undefined ? {} : { sortOrder: parsedSort })
    }

    setSaving(true)
    setError(null)
    const result = target
      ? await window.api.dashboard.updateTarget(target.id, input)
      : await window.api.dashboard.createTarget(input)
    setSaving(false)
    if (!result.ok) {
      setError(result.error.message)
      return
    }
    pushToast(target ? 'Đã sửa mục tiêu' : 'Đã thêm mục tiêu', 'success')
    onSaved()
    onClose()
  }

  return (
    <Modal
      open={open}
      closeDisabled={saving}
      title={target ? 'Sửa mục tiêu' : 'Thêm mục tiêu'}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Hủy
          </Button>
          <Button variant="primary" onClick={() => void handleSave()} loading={saving}>
            {target ? 'Lưu thay đổi' : 'Thêm mục tiêu'}
          </Button>
        </>
      }
    >
      {error ? (
        <div className="banner banner--error" role="alert">
          {error}
        </div>
      ) : null}
      <div className="stack">
        <Field label="Tên mục tiêu">
          <TextInput value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)} />
        </Field>
        <Field label="Giá trị đích (tuỳ chọn)" hint="Bỏ trống nếu chưa có số đích">
          <TextInput
            type="number"
            min="0"
            step="0.01"
            value={targetValue}
            onChange={(event) => setTargetValue(event.target.value)}
          />
        </Field>
        <Field label="Giá trị hiện tại (tuỳ chọn)">
          <TextInput
            type="number"
            min="0"
            step="0.01"
            value={currentValue}
            onChange={(event) => setCurrentValue(event.target.value)}
          />
        </Field>
        <Field label="Đơn vị (tuỳ chọn)">
          <TextInput value={unit} maxLength={50} onChange={(event) => setUnit(event.target.value)} />
        </Field>
        <Field label="Thứ tự ưu tiên (tuỳ chọn)">
          <TextInput
            type="number"
            min="0"
            step="1"
            value={sortOrder}
            onChange={(event) => setSortOrder(event.target.value)}
          />
        </Field>
        <CheckboxField label="Đã hoàn thành" checked={isDone} onChange={setIsDone} />
      </div>
    </Modal>
  )
}
