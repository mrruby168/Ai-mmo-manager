import { useEffect, useState } from 'react'
import type { FullEditMetaInput, Project } from '@shared/types'
import { useFullEdit } from '../state/FullEditContext'
import { useToast } from '../state/ToastContext'
import { Button } from './Button'

function toLocalInput(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

async function save(input: FullEditMetaInput, pushToast: (message: string, tone: 'success' | 'error') => void) {
  const result = await window.api.fullEdit.saveMeta(input)
  pushToast(result.ok ? 'Đã lưu' : result.error.message, result.ok ? 'success' : 'error')
}

/** Sửa ngày giờ tạo của bước tiến trình / hoạt động (chỉ hiện khi bật toàn quyền). */
export function CreatedAtField({
  kind,
  id,
  createdAt
}: {
  kind: 'step' | 'activity'
  id: number | string
  createdAt: string
}): React.JSX.Element {
  const { pushToast } = useToast()
  const { setDirty } = useFullEdit()
  const dirtyKey = `created-at-${kind}-${id}`
  return (
    <input
      type="datetime-local"
      className="field__control advanced-date"
      aria-label="Ngày giờ tạo"
      key={createdAt}
      defaultValue={toLocalInput(createdAt)}
      onFocus={() => setDirty(dirtyKey, true)}
      onBlur={(event) => {
        const value = event.target.value
        setDirty(dirtyKey, false)
        if (value && value !== toLocalInput(createdAt)) {
          const iso = new Date(value).toISOString()
          void save({ kind, id, createdAt: iso } as FullEditMetaInput, pushToast)
        }
      }}
    />
  )
}

export function ProjectAdvancedCard({ project }: { project: Project }): React.JSX.Element {
  const { pushToast } = useToast()
  const { setDirty } = useFullEdit()
  const [verification, setVerification] = useState(project.verification)
  const [sources, setSources] = useState(project.sources.join('\n'))
  const [createdAt, setCreatedAt] = useState(toLocalInput(project.createdAt))

  const dirty =
    verification !== project.verification ||
    sources !== project.sources.join('\n') ||
    createdAt !== toLocalInput(project.createdAt)
  useEffect(() => {
    setDirty('advanced-project', dirty)
    return () => setDirty('advanced-project', false)
  }, [dirty, setDirty])

  return (
    <section className="card stack" aria-label="Dữ liệu nâng cao">
      <h2>Dữ liệu nâng cao</h2>
      <label className="field">
        <span className="field__label">Xác minh</span>
        <select
          className="field__control"
          value={verification}
          onChange={(event) => setVerification(event.target.value as Project['verification'])}
        >
          <option value="verified">Đã xác minh</option>
          <option value="unverified">Chưa xác minh</option>
        </select>
      </label>
      <label className="field">
        <span className="field__label">Nguồn (mỗi dòng một link)</span>
        <textarea className="field__control" rows={3} value={sources} onChange={(event) => setSources(event.target.value)} />
      </label>
      <label className="field">
        <span className="field__label">Ngày tạo</span>
        <input
          type="datetime-local"
          className="field__control"
          value={createdAt}
          onChange={(event) => setCreatedAt(event.target.value)}
        />
      </label>
      <Button
        size="sm"
        variant="primary"
        disabled={!createdAt}
        onClick={() =>
          void save(
            {
              kind: 'project',
              id: project.id,
              createdAt: new Date(createdAt).toISOString(),
              verification,
              sources: sources.split('\n').map((line) => line.trim()).filter(Boolean)
            },
            pushToast
          )
        }
      >
        Lưu dữ liệu nâng cao
      </Button>
    </section>
  )
}
