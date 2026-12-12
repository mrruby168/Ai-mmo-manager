import { useEffect, useState } from 'react'
import type { ProjectStep } from '@shared/types'
import { Button } from '../../common/Button'
import { Field, TextInput, Textarea } from '../../common/Field'
import { Modal } from '../../common/Modal'
import { useToast } from '../../state/ToastContext'

export function StepFormDialog({
  open,
  projectId,
  step,
  onClose,
  onSaved
}: {
  open: boolean
  projectId: string
  step: ProjectStep | null
  onClose: () => void
  onSaved: () => void
}): React.JSX.Element {
  const { pushToast } = useToast()
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) {
      return
    }
    setTitle(step?.title ?? '')
    setContent(step?.content ?? '')
    setError(null)
  }, [open, step])

  async function handleSave(): Promise<void> {
    if (!title.trim()) {
      setError('Tiêu đề bước không được rỗng')
      return
    }
    setSaving(true)
    setError(null)
    const input = { title: title.trim(), content }
    const result = step
      ? await window.api.steps.update(step.id, input)
      : await window.api.steps.create(projectId, input)
    setSaving(false)
    if (!result.ok) {
      setError(result.error.message)
      return
    }
    pushToast(step ? 'Đã sửa bước' : 'Đã thêm bước', 'success')
    onSaved()
    onClose()
  }

  return (
    <Modal
      open={open}
      closeDisabled={saving}
      title={step ? 'Sửa bước' : 'Thêm bước'}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Hủy
          </Button>
          <Button variant="primary" onClick={() => void handleSave()} loading={saving}>
            {step ? 'Lưu thay đổi' : 'Thêm bước'}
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
        <Field label="Tiêu đề bước">
          <TextInput value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)} />
        </Field>
        <Field label="Nội dung">
          <Textarea value={content} onChange={(event) => setContent(event.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
