import { useCallback, useEffect, useMemo, useState } from 'react'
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

function formatDateRange(dateOnly: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOnly)) {
    return dateOnly
  }
  return `${dateOnly.slice(8, 10)}/${dateOnly.slice(5, 7)}/${dateOnly.slice(0, 4)}`
}

export function RevenuePage(): React.JSX.Element {
  const { dataVersion, openProject } = useApp()
  const [view, setView] = useState<RevenueWeekView | null>(null)
  const [projectsById, setProjectsById] = useState<Map<string, Project>>(new Map())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // weekStart = undefined nghĩa là tuần hiện tại.
  const [weekStart, setWeekStart] = useState<string | undefined>(undefined)
  const [includeZero, setIncludeZero] = useState(false)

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
  }, [load, dataVersion])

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
          {view?.isCurrent ? <span className="muted">Nhập doanh thu ở trang chi tiết hạng mục.</span> : null}
        </div>
      </div>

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
                <th>Tên hạng mục</th>
                <th>Doanh thu</th>
                <th>Tổng</th>
              </tr>
            </thead>
            <tbody>
              {view.rows.map((row) => {
                const project = projectsById.get(row.projectId)
                return (
                  <tr
                    key={row.projectId}
                    className="revenue-week-row"
                    data-lock-allow="true"
                    onClick={() => openProject(row.projectId)}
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
                          <span className="revenue-week-row__name">{row.projectName}</span>
                          <span className="muted revenue-week-row__category"> {CATEGORY_LABEL[row.category]}</span>
                        </span>
                      </span>
                    </td>
                    <td>{formatUsd(row.amountUsd)}</td>
                    <td>{formatUsd(row.cumulativeUsd)}</td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr>
                <td>Tổng</td>
                <td>{formatUsd(view.totalUsd)}</td>
                <td>{formatUsd(view.cumulativeUsd)}</td>
              </tr>
            </tfoot>
          </table>
        ) : null}
      </div>
    </div>
  )
}
