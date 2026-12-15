import { useEffect, useState } from 'react'
import { formatUsd } from '@shared/format'
import { dayMonthLabel } from '@shared/revenueChart'
import type { FullEditWeek, FullEditWeekInput } from '@shared/types'
import { Button } from '../../common/Button'
import { Modal } from '../../common/Modal'
import { useFullEdit } from '../../state/FullEditContext'
import { useToast } from '../../state/ToastContext'

const AMOUNT = /^\d+(\.\d{0,2})?$/

/** Sửa doanh thu thật của một tuần: từng hạng mục, từng ngày. */
export function WeekEditDialog({ weekStart, onClose }: { weekStart: string; onClose: () => void }): React.JSX.Element {
  const { setDirty } = useFullEdit()
  const { pushToast } = useToast()
  const [week, setWeek] = useState<FullEditWeek | null>(null)
  // Khoá: "d|projectId|day", "n|projectId|day", "x|projectId", "u"
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [open, setOpen] = useState<string[]>([])
  const [added, setAdded] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    void window.api.fullEdit.getWeek(weekStart).then((result) => {
      if (result.ok) {
        setWeek(result.data)
      } else {
        pushToast(result.error.message, 'error')
        onClose()
      }
    })
    // Chỉ tải một lần khi mở để tự tải lại không xoá số đang gõ.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekStart])

  const dirty = Object.keys(drafts).length > 0
  useEffect(() => {
    setDirty('week-edit', dirty)
    return () => setDirty('week-edit', false)
  }, [dirty, setDirty])

  const edit = (key: string, value: string): void => setDrafts((current) => ({ ...current, [key]: value }))
  const text = (key: string, saved: number): string => drafts[key] ?? (saved === 0 ? '' : String(saved))
  const num = (key: string, saved: number): number => (key in drafts ? Number(drafts[key]) || 0 : saved)

  const projectTotal = (project: FullEditWeek['projects'][number]): number =>
    project.days.reduce((sum, day) => sum + num(`d|${project.projectId}|${day.day}`, day.amountUsd), 0)

  const visible = week?.projects.filter(
    (project) => added.includes(project.projectId) || project.days.some((day) => day.amountUsd > 0 || day.note !== '')
  )
  const hidden = week?.projects.filter((project) => !visible?.includes(project))
  const total = week
    ? week.projects.reduce((sum, project) => sum + projectTotal(project), 0) + num('u', week.unattributedUsd)
    : 0

  function parse(value: string): number {
    const trimmed = value.trim()
    if (trimmed === '') {
      return 0
    }
    const parsed = AMOUNT.test(trimmed) ? Number(trimmed) : NaN
    if (!Number.isFinite(parsed) || parsed > 1_000_000) {
      throw new Error(`Số không hợp lệ: ${trimmed}`)
    }
    return parsed
  }

  async function save(): Promise<void> {
    if (!week) {
      return
    }
    let input: FullEditWeekInput
    try {
      input = {
        weekStart: week.weekStart,
        days: week.projects.flatMap((project) =>
          project.days
            .filter((day) => `d|${project.projectId}|${day.day}` in drafts || `n|${project.projectId}|${day.day}` in drafts)
            .map((day) => {
              const amountKey = `d|${project.projectId}|${day.day}`
              return {
                projectId: project.projectId,
                day: day.day,
                amountUsd: amountKey in drafts ? parse(drafts[amountKey]) : day.amountUsd,
                note: drafts[`n|${project.projectId}|${day.day}`] ?? day.note
              }
            })
        ),
        unattributedUsd: 'u' in drafts ? parse(drafts.u) : undefined
      }
    } catch (error) {
      pushToast((error as Error).message, 'error')
      return
    }
    setSaving(true)
    const result = await window.api.fullEdit.saveWeek(input)
    setSaving(false)
    if (!result.ok) {
      pushToast(result.error.message, 'error')
      return
    }
    pushToast('Đã lưu doanh thu', 'success')
    onClose()
  }

  function cancel(): void {
    if (!dirty || window.confirm('Bỏ các thay đổi chưa lưu?')) {
      onClose()
    }
  }

  const amountInput = (key: string, saved: number, label: string): React.JSX.Element => (
    <input
      className="field__control week-edit__amount"
      inputMode="decimal"
      placeholder="0.00"
      aria-label={label}
      value={text(key, saved)}
      onChange={(event) => edit(key, event.target.value)}
    />
  )

  return (
    <Modal
      open
      wide
      title={`Sửa doanh thu tuần ${dayMonthLabel(weekStart)}`}
      onClose={cancel}
      closeDisabled={saving}
      footer={
        <>
          <strong>Tổng tuần: {formatUsd(total, true)}</strong>
          <Button variant="ghost" onClick={cancel} disabled={saving}>
            Huỷ
          </Button>
          <Button variant="primary" loading={saving} disabled={!dirty} onClick={() => void save()}>
            Lưu
          </Button>
        </>
      }
    >
      {!week ? <p className="muted">Đang tải…</p> : null}
      {visible?.map((project) => (
        <div key={project.projectId} className="week-edit__project">
          <button
            type="button"
            className="week-edit__head"
            aria-expanded={open.includes(project.projectId)}
            onClick={() =>
              setOpen((current) =>
                current.includes(project.projectId)
                  ? current.filter((id) => id !== project.projectId)
                  : [...current, project.projectId]
              )
            }
          >
            <span>{project.projectName}</span>
            <strong>{formatUsd(projectTotal(project), true)}</strong>
          </button>
          {open.includes(project.projectId)
            ? project.days.map((day) => (
                <div key={day.day} className="row week-edit__day">
                  <span>{dayMonthLabel(day.day)}</span>
                  <input
                    className="field__control"
                    maxLength={100}
                    placeholder="Ghi chú"
                    aria-label={`Ghi chú ${day.day}`}
                    value={drafts[`n|${project.projectId}|${day.day}`] ?? day.note}
                    onChange={(event) => edit(`n|${project.projectId}|${day.day}`, event.target.value)}
                  />
                  {amountInput(`d|${project.projectId}|${day.day}`, day.amountUsd, `Doanh thu ${day.day}`)}
                </div>
              ))
            : null}
        </div>
      ))}
      {hidden && hidden.length > 0 ? (
        <select
          className="field__control"
          aria-label="Thêm hạng mục"
          value=""
          onChange={(event) => {
            setAdded((current) => [...current, event.target.value])
            setOpen((current) => [...current, event.target.value])
          }}
        >
          <option value="">+ Thêm hạng mục chưa có doanh thu…</option>
          {hidden.map((project) => (
            <option key={project.projectId} value={project.projectId}>
              {project.projectName}
            </option>
          ))}
        </select>
      ) : null}
      {week && week.unattributedUsd > 0 ? (
        <div className="row week-edit__day">
          <span>Không gắn hạng mục</span>
          {amountInput('u', week.unattributedUsd, 'Không gắn hạng mục')}
        </div>
      ) : null}
    </Modal>
  )
}
