import { useFullEdit } from '../../state/FullEditContext'
import { WeekEditDialog } from '../dashboard/WeekEditDialog'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Bot, ShoppingCart, Smartphone, Target } from 'lucide-react'
import { formatUsd } from '@shared/format'
import { CATEGORY_LABEL } from '@shared/tabs'
import type { Project, RevenueWeekView } from '@shared/types'
import { addDays, weekStartOf } from '@shared/week'
import { Badge } from '../../common/Badge'
import { Button } from '../../common/Button'
import { EmptyState, ErrorBlock, LoadingBlock } from '../../common/EmptyState'
import { ProjectLogo } from '../../common/ProjectLogo'
import { Switch } from '../../common/Switch'
import { useApp } from '../../state/AppContext'
import { useToast } from '../../state/ToastContext'

function formatDateRange(dateOnly: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOnly)) {
    return dateOnly
  }
  return `${dateOnly.slice(8, 10)}/${dateOnly.slice(5, 7)}/${dateOnly.slice(0, 4)}`
}

/** Tên hiển thị tối đa 18 ký tự (đếm theo ký tự Unicode); dài hơn thì 17 ký tự + dấu … */
function truncateName(name: string): string {
  const chars = Array.from(name)
  return chars.length > 18 ? `${chars.slice(0, 17).join('')}…` : name
}

export function RevenuePage(): React.JSX.Element {
  const { route, dataVersion, openRevenueProject } = useApp()
  const fullEdit = useFullEdit()
  const [view, setView] = useState<RevenueWeekView | null>(null)
  const [projectsById, setProjectsById] = useState<Map<string, Project>>(new Map())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // weekStart = undefined nghĩa là tuần hiện tại.
  const [weekStart, setWeekStart] = useState<string | undefined>(route.revenueWeekStart ?? undefined)
  // Đợt D: luôn mặc định bật khi mở trang (không đọc giá trị tắt đã lưu trước đây).
  const [includeZero, setIncludeZero] = useState(true)

  const [editingWeek, setEditingWeek] = useState<string | null>(null)

  const currentWeekStart = weekStartOf(new Date())
  const viewingStart = weekStart ?? currentWeekStart
  const isCurrentWeek = viewingStart === currentWeekStart

  const load = useCallback(async () => {
    setLoading(true)
    const [weekResult, projectsResult] = await Promise.all([
      window.api.revenueWeeks.get(weekStart, includeZero),
      window.api.projects.list()
    ])
    if (weekResult.ok) {
      setView(weekResult.data)
      setError(null)
    } else {
      setError(weekResult.error.message)
    }
    if (projectsResult.ok) {
      setProjectsById(new Map(projectsResult.data.map((project) => [project.id, project])))
    }
    setLoading(false)
  }, [weekStart, includeZero])

  useEffect(() => {
    void load()
  }, [load, dataVersion, fullEdit.enabled])

  const weekLabel = useMemo(() => {
    if (!view) {
      return ''
    }
    return `${formatDateRange(view.weekStart)} – ${formatDateRange(view.weekEnd)}`
  }, [view])

  function goPreviousWeek(): void {
    setWeekStart(addDays(viewingStart, -7))
  }

  function goNextWeek(): void {
    if (!isCurrentWeek) {
      setWeekStart(addDays(viewingStart, 7))
    }
  }

  return (
    <div className="revenue-page">
      <div className="revenue-page__head">
        <div className="page-header">
          <div className="page-header__title">
            <h1>Doanh thu</h1>
            <span className="page-header__subtitle">Doanh thu theo tuần, tự chốt vào hết Chủ nhật</span>
          </div>
          <div className="row revenue-week-nav">
            <Button variant="secondary" size="sm" onClick={goPreviousWeek} aria-label="Tuần trước">
              ‹
            </Button>
            <span className="revenue-week-nav__label">
              Tuần {weekLabel}
              {view?.isCurrent ? (
                <>
                  {' '}
                  <Badge tone="info">Tuần này</Badge>
                </>
              ) : null}
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={goNextWeek}
              disabled={isCurrentWeek}
              aria-label="Tuần sau"
            >
              ›
            </Button>
          </div>
        </div>

        <div className="row revenue-week-controls">
          <Switch label="Hiện cả hạng mục bằng 0" checked={includeZero} onChange={setIncludeZero} />
          <span className="muted">Bấm vào một hạng mục để nhập doanh thu từng ngày.</span>
          {fullEdit.enabled ? (
            <Button size="sm" variant="secondary" onClick={() => setEditingWeek(viewingStart)}>
              Sửa cả tuần
            </Button>
          ) : null}
          {editingWeek && fullEdit.enabled ? (
            <WeekEditDialog weekStart={editingWeek} onClose={() => setEditingWeek(null)} />
          ) : null}
        </div>
      </div>

      <div className="revenue-layout">
        <div className="revenue-page__list">
          {loading && view === null ? <LoadingBlock message="Đang tải doanh thu…" /> : null}
          {error ? (
            <ErrorBlock message={error} action={<Button onClick={() => void load()}>Thử lại</Button>} />
          ) : null}

          {view && !error && view.rows.length === 0 ? (
            <EmptyState
              title="Chưa có doanh thu"
              message={view.isCurrent ? 'Chưa có doanh thu trong tuần này' : 'Tuần đã chọn chưa có doanh thu.'}
            />
          ) : null}

          {view && view.rows.length > 0 ? (
            <table className="table revenue-week-table">
              <thead>
                <tr>
                  <th>Tên</th>
                  <th>Doanh thu tuần</th>
                </tr>
              </thead>
              <tbody>
                {view.rows.map((row) => {
                  const project = projectsById.get(row.projectId)
                  const readOnlyRow = row.kind === 'unattributed'
                  const openDetail = () => {
                    if (!readOnlyRow) {
                      openRevenueProject(row.projectId, view.weekStart)
                    }
                  }
                  return (
                    <tr
                      key={row.projectId || 'unattributed'}
                      className="revenue-week-row"
                      tabIndex={0}
                      role="button"
                      aria-label={readOnlyRow ? row.projectName : `${row.projectName} — nhập doanh thu theo ngày`}
                      aria-disabled={readOnlyRow}
                      onClick={openDetail}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          openDetail()
                        }
                      }}
                    >
                      <td>
                        <span className="row revenue-week-row__identity">
                          <ProjectLogo
                            projectId={row.projectId}
                            name={row.projectName}
                            hasLogo={Boolean(project?.logoPath)}
                            size="news"
                            version={project?.rowVersion}
                          />
                          <span>
                            <span className="revenue-week-row__name" title={row.projectName}>
                              {truncateName(row.projectName)}
                            </span>
                            <span
                              className="muted revenue-week-row__category"
                              role="img"
                              aria-label={CATEGORY_LABEL[row.category]}
                              title={CATEGORY_LABEL[row.category]}
                            >
                              {row.category === 'event_mmo' ? (
                                <ShoppingCart size={14} strokeWidth={1.75} aria-hidden="true" />
                              ) : row.category === 'airdrop' ? (
                                <Smartphone size={14} strokeWidth={1.75} aria-hidden="true" />
                              ) : (
                                <Bot size={14} strokeWidth={1.75} aria-hidden="true" />
                              )}
                            </span>
                          </span>
                        </span>
                      </td>
                      <td className={row.amountUsd > 0 ? 'revenue-week-row__amount--positive' : undefined}>
                        {formatUsd(row.amountUsd, true)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td>Tổng</td>
                  <td className={view.totalUsd > 0 ? 'revenue-amount--positive' : undefined}>
                    {formatUsd(view.totalUsd, true)}
                  </td>
                </tr>
              </tfoot>
            </table>
          ) : null}
        </div>

        {view ? (
          <WeekTargetPanel
            key={`${view.weekStart}:${view.targetUsd ?? 'none'}`}
            view={view}
            editable={fullEdit.enabled || (!view.closed && isCurrentWeek)}
            onSaved={() => void load()}
          />
        ) : null}
      </div>
    </div>
  )
}

function WeekTargetPanel({
  view,
  editable,
  onSaved
}: {
  view: RevenueWeekView
  editable: boolean
  onSaved: () => void
}): React.JSX.Element {
  const { pushToast } = useToast()
  const [text, setText] = useState(view.targetUsd === null ? '' : String(view.targetUsd))
  const [busy, setBusy] = useState(false)

  const target = view.targetUsd
  const percent = target !== null && target > 0 ? (view.totalUsd / target) * 100 : 0
  const remaining = target === null ? null : Math.max(0, target - view.totalUsd)

  async function handleSave(): Promise<void> {
    const value = Number(text.trim())
    if (text.trim() === '' || !Number.isFinite(value) || value < 0 || value > 1_000_000) {
      pushToast('Mục tiêu tuần phải là số từ 0 đến 1,000,000', 'error')
      return
    }
    setBusy(true)
    const result = await window.api.revenueWeeks.setWeekTarget(view.weekStart, value)
    setBusy(false)
    if (!result.ok) {
      pushToast(result.error.message, 'error')
      return
    }
    pushToast('Đã lưu mục tiêu tuần', 'success')
    onSaved()
  }

  async function handleClear(): Promise<void> {
    setBusy(true)
    const result = await window.api.revenueWeeks.clearWeekTarget(view.weekStart)
    setBusy(false)
    if (!result.ok) {
      pushToast(result.error.message, 'error')
      return
    }
    pushToast('Đã đặt lại mục tiêu tuần', 'success')
    onSaved()
  }

  return (
    <aside className="card revenue-target-panel" aria-label="Mục tiêu doanh thu tuần">
      <h2 className="revenue-target-panel__title">
        <Target size={18} aria-hidden="true" /> Mục tiêu doanh thu tuần
      </h2>
      <p className="muted">Đặt và theo dõi tiến độ mục tiêu của tuần đang xem</p>
      {editable && !view.isCurrent && !view.closed ? (
        <p className="muted">Tuần này chưa chốt: các tuần sau chưa đặt mục tiêu riêng sẽ dùng theo số này.</p>
      ) : null}

      <div className="stack revenue-target-panel__body">
        <label className="field" htmlFor="revenue-week-target-input">
          <span className="field__label">Mục tiêu tuần ($)</span>
          <span className="revenue-target-input-wrap">
            <span className="revenue-target-input-wrap__prefix" aria-hidden="true">
              $
            </span>
            <input
              id="revenue-week-target-input"
              className="field__control revenue-target-input"
              value={text}
              disabled={!editable || busy}
              inputMode="decimal"
              placeholder="0.00"
              onChange={(event) => setText(event.target.value)}
            />
          </span>
        </label>

        <div className="row revenue-target-presets">
          {[50, 100, 200, 500].map((preset) => (
            <Button
              key={preset}
              size="sm"
              variant="secondary"
              disabled={!editable || busy}
              onClick={() => setText(String(preset))}
            >
              ${preset}
            </Button>
          ))}
        </div>

        {target !== null ? (
          <div className="stack revenue-target-progress-block">
            <div className="row revenue-target-progress-block__head">
              <strong>
                {formatUsd(view.totalUsd, true)} / {formatUsd(target, true)}
              </strong>
              <span className="muted">{`${percent.toFixed(1)}% hoàn thành`}</span>
            </div>
            <div
              className="revenue-target-progress"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.min(100, Math.round(percent))}
              aria-label="Tiến độ mục tiêu tuần"
            >
              <div
                className="revenue-target-progress__fill"
                style={{ width: `${Math.min(100, percent)}%` }}
              />
            </div>
            <span className="muted">Còn lại: {formatUsd(remaining ?? 0, true)}</span>
          </div>
        ) : (
          <span className="muted">Chưa đặt mục tiêu</span>
        )}

        <span>Thời hạn: {formatDateRange(view.weekEnd)} (Chủ nhật)</span>

        <div className="row">
          <Button variant="primary" size="sm" loading={busy} disabled={!editable} onClick={() => void handleSave()}>
            Lưu mục tiêu
          </Button>
          <Button variant="secondary" size="sm" disabled={!editable || busy} onClick={() => void handleClear()}>
            Đặt lại
          </Button>
        </div>
      </div>
    </aside>
  )
}
