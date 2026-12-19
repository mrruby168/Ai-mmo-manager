import { useCallback, useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { formatUsd } from '@shared/format'
import type { DashboardSummary } from '@shared/types'
import { Button } from '../../common/Button'
import { ErrorBlock, LoadingBlock } from '../../common/EmptyState'
import { useApp } from '../../state/AppContext'
import { ActivityHistoryCard } from './ActivityHistoryCard'
import { CalendarCard } from './CalendarCard'
import { CategoryDonut } from './CategoryDonut'
import { RevenueBarChart } from './RevenueBarChart'
import { WeekEditDialog } from './WeekEditDialog'
import { useFullEdit } from '../../state/FullEditContext'
import { GOAL_DELAY_MS, GOAL_DURATION_MS, useCountUp, usePrefersReducedMotion } from './dashboardMotion'

/** Thẻ tiến độ mục tiêu tuần: số $ và % đếm lên một lần khi mount; aria/width đích dùng giá trị thật. */
function GoalProgress({
  total,
  target,
  targetPercent
}: {
  total: number
  target: number
  targetPercent: number
}): React.JSX.Element {
  const reduced = usePrefersReducedMotion()
  const enabled = !reduced && total > 0 && target > 0
  const countedTotal = useCountUp(total, { duration: GOAL_DURATION_MS, delay: GOAL_DELAY_MS, enabled })
  const countedPercent = useCountUp(targetPercent, {
    duration: GOAL_DURATION_MS,
    delay: GOAL_DELAY_MS,
    enabled
  })
  return (
    <>
      <div className="row dashboard-stat-card__head">
        <strong className="dashboard-stat-card__value dashboard-stat-card__value--small">
          {formatUsd(countedTotal, true)} / {formatUsd(target, true)}
        </strong>
        <span className="muted">{`${countedPercent.toFixed(1)}% hoàn thành`}</span>
      </div>
      <div
        className={`revenue-target-progress${enabled ? ' revenue-target-progress--animated' : ''}`}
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
  )
}

function deltaText(current: number, previous: number, vsLabel: string, previousLabel: string): string {
  if (previous > 0) {
    const percent = Math.round((Math.abs(current - previous) / previous) * 100)
    return `${current >= previous ? '+' : '-'}${percent}% ${vsLabel}`
  }
  return `${previousLabel}: ${formatUsd(previous, true)}`
}

export function DashboardPage(): React.JSX.Element {
  const { dataVersion, navigateTab, refreshData } = useApp()
  const [data, setData] = useState<DashboardSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [playKey, setPlayKey] = useState(0)
  const fullEdit = useFullEdit()
  const [editingWeek, setEditingWeek] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const result = await window.api.dashboard.getSummary()
    if (result.ok) {
      // Giữ nguyên object khi số không đổi để tự tải lại không làm màn hình vẽ lại.
      setData((previous) => (JSON.stringify(previous) === JSON.stringify(result.data) ? previous : result.data))
      setError(null)
    } else {
      setError(result.error.message)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load, dataVersion])

  // DB có thể bị sửa từ ngoài app: tải ngầm khi cửa sổ được focus và mỗi 30 giây.
  useEffect(() => {
    const reload = (): void => void load()
    window.addEventListener('focus', reload)
    const timer = window.setInterval(reload, 30_000)
    return () => {
      window.removeEventListener('focus', reload)
      window.clearInterval(timer)
    }
  }, [load])

  async function handleRefresh(): Promise<void> {
    setRefreshing(true)
    setPlayKey((key) => key + 1)
    // Làm mới toàn app (mọi tab) như nút cũ ở sidebar, đồng thời chờ tối thiểu 500ms để thấy trạng thái tải.
    refreshData()
    await Promise.all([load(), new Promise((resolve) => window.setTimeout(resolve, 500))])
    setRefreshing(false)
  }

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
        <Button
          className="dashboard-refresh-btn"
          variant="primary"
          size="sm"
          loading={loading || refreshing}
          disabled={refreshing}
          title="Làm mới dữ liệu (Shift+Click: tải lại toàn bộ app)"
          onClick={(event) => (event.shiftKey ? window.location.reload() : void handleRefresh())}
        >
          {loading || refreshing ? null : <RefreshCw size={16} strokeWidth={2} aria-hidden="true" />}
          {refreshing ? 'Đang tải…' : 'Làm mới'}
        </Button>
      </div>

      {error ? (
        <ErrorBlock message={error} action={<Button onClick={() => void load()}>Thử lại</Button>} />
      ) : null}

      {data ? (
        <div className="dashboard-grid">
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
            <span
              className={
                data.week.lastWeekTotalUsd > 0 && data.week.totalUsd < data.week.lastWeekTotalUsd
                  ? 'dashboard-stat-card__delta--down'
                  : 'muted'
              }
            >
              {deltaText(data.week.totalUsd, data.week.lastWeekTotalUsd, 'vs tuần trước', 'Tuần trước')}
            </span>
          </section>
          <section className="card dashboard-stat-card">
            <span className="muted">Tiến độ mục tiêu tuần</span>
            {target !== null ? (
              <GoalProgress
                key={playKey}
                total={data.week.totalUsd}
                target={target}
                targetPercent={targetPercent}
              />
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

          <section className="card dashboard-chart-card">
            <div className="section-title">
              <div>
                <h2 className="dashboard-card-title">Doanh thu theo tuần</h2>
                <p className="muted dashboard-card-subtitle">Doanh thu 8 tuần gần nhất</p>
              </div>
              <span className="muted">
                Tổng tuần này: {formatUsd(data.week.totalUsd, true)} (Đang tích lũy)
              </span>
            </div>
            <div className="dashboard-chart-card__body">
              <RevenueBarChart
                key={playKey}
                weeks={data.weeks}
                animate={data.weeks.some((week) => week.totalUsd > 0)}
                onSelectWeek={fullEdit.enabled ? setEditingWeek : undefined}
              />
            </div>
          </section>

          <section className="card dashboard-donut-card">
            <h2 className="dashboard-card-title">Tỉ trọng thu nhập theo tuần</h2>
            <div className="dashboard-donut-card__body">
              <CategoryDonut key={playKey} shares={data.shares} />
            </div>
          </section>

          {editingWeek && fullEdit.enabled ? (
            <WeekEditDialog weekStart={editingWeek} onClose={() => setEditingWeek(null)} />
          ) : null}

          <ActivityHistoryCard activities={data.activities} onChanged={() => void load()} />

          <CalendarCard />
        </div>
      ) : null}
    </div>
  )
}
