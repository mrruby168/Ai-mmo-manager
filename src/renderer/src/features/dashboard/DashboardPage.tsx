import { useCallback, useEffect, useState } from 'react'
import { formatUsd } from '@shared/format'
import type { DashboardSummary } from '@shared/types'
import { Badge } from '../../common/Badge'
import { Button } from '../../common/Button'
import { ErrorBlock, LoadingBlock } from '../../common/EmptyState'
import { useApp } from '../../state/AppContext'
import { ActivityHistoryCard } from './ActivityHistoryCard'
import { CategoryDonut } from './CategoryDonut'
import { RevenueBarChart } from './RevenueBarChart'

function formatShortDay(dateOnly: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateOnly) ? `${dateOnly.slice(8, 10)}/${dateOnly.slice(5, 7)}` : dateOnly
}

function deltaText(current: number, previous: number, vsLabel: string, previousLabel: string): string {
  if (previous > 0) {
    const percent = Math.round((Math.abs(current - previous) / previous) * 100)
    return `${current >= previous ? '+' : '-'}${percent}% ${vsLabel}`
  }
  return `${previousLabel}: ${formatUsd(previous, true)}`
}

export function DashboardPage(): React.JSX.Element {
  const { dataVersion, navigateTab } = useApp()
  const [data, setData] = useState<DashboardSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const result = await window.api.dashboard.getSummary()
    if (result.ok) {
      setData(result.data)
      setError(null)
    } else {
      setError(result.error.message)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load, dataVersion])

  if (loading && data === null) {
    return <LoadingBlock message="Đang tải tổng quan…" />
  }

  const target = data?.week.targetUsd ?? null
  const targetPercent =
    target !== null && target > 0 && data ? (data.week.totalUsd / target) * 100 : 0

  return (
    <div className="dashboard-page">
      <div className="page-header">
        <div className="page-header__title">
          <h1>Dashboard</h1>
          <span className="page-header__subtitle">Tổng quan doanh thu và mục tiêu quan trọng</span>
        </div>
        <div className="row dashboard-page__head-actions">
          {data ? (
            <Badge tone="info">
              Tuần này ({formatShortDay(data.week.weekStart)} – {formatShortDay(data.week.weekEnd)})
            </Badge>
          ) : null}
          <Button variant="secondary" size="sm" onClick={() => void load()}>
            Làm mới
          </Button>
        </div>
      </div>

      {error ? (
        <ErrorBlock message={error} action={<Button onClick={() => void load()}>Thử lại</Button>} />
      ) : null}

      {data ? (
        <>
          <div className="dashboard-stats">
            <section className="card dashboard-stat-card">
              <span className="muted">Doanh thu hôm nay</span>
              <strong className="dashboard-stat-card__value">{formatUsd(data.today.totalUsd, true)}</strong>
              <span className="muted">
                {deltaText(data.today.totalUsd, data.today.yesterdayTotalUsd, 'vs hôm qua', 'Hôm qua')}
              </span>
            </section>
            <section className="card dashboard-stat-card">
              <span className="muted">Doanh thu tuần này</span>
              <strong className="dashboard-stat-card__value">{formatUsd(data.week.totalUsd, true)}</strong>
              <span className="muted">
                {deltaText(data.week.totalUsd, data.week.lastWeekTotalUsd, 'vs tuần trước', 'Tuần trước')}
              </span>
            </section>
            <section className="card dashboard-stat-card">
              <span className="muted">Tiến độ mục tiêu</span>
              {target !== null ? (
                <>
                  <div className="row dashboard-stat-card__head">
                    <strong className="dashboard-stat-card__value dashboard-stat-card__value--small">
                      {formatUsd(data.week.totalUsd, true)} / {formatUsd(target, true)}
                    </strong>
                    <span className="muted">{`${targetPercent.toFixed(1)}% hoàn thành`}</span>
                  </div>
                  <div
                    className="revenue-target-progress"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.min(100, Math.round(targetPercent))}
                    aria-label="Tiến độ mục tiêu tuần"
                  >
                    <div
                      className="revenue-target-progress__fill"
                      style={{ width: `${Math.min(100, targetPercent)}%` }}
                    />
                  </div>
                </>
              ) : (
                <>
                  <span className="muted">Chưa đặt mục tiêu tuần này</span>
                  <div>
                    <Button variant="ghost" size="sm" onClick={() => navigateTab('revenue')}>
                      Đặt ở tab Doanh thu
                    </Button>
                  </div>
                </>
              )}
            </section>
          </div>

          <div className="dashboard-main">
            <div className="dashboard-main__left">
              <section className="card dashboard-chart-card">
                <div className="section-title">
                  <div>
                    <h2>Doanh thu theo tuần</h2>
                    <p className="muted">Doanh thu qua các tuần gần nhất</p>
                  </div>
                  <span className="muted">
                    Tổng tuần này: {formatUsd(data.week.totalUsd, true)} (Đang tích lũy)
                  </span>
                </div>
                <div className="dashboard-chart-card__scroll">
                  <RevenueBarChart weeks={data.weeks} />
                </div>
              </section>

              <section className="card dashboard-donut-card">
                <h2>Tỷ trọng thu nhập 3 mảng</h2>
                <p className="muted">Phân bổ doanh thu theo mảng chính</p>
                <div className="dashboard-donut-card__scroll">
                  <CategoryDonut shares={data.shares} />
                </div>
              </section>
            </div>

            <ActivityHistoryCard activities={data.activities} onChanged={() => void load()} />
          </div>
        </>
      ) : null}
    </div>
  )
}
