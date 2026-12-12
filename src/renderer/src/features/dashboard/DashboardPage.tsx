import { useCallback, useEffect, useState } from 'react'
import type { DashboardData, DashboardTarget } from '@shared/types'
import { Badge } from '../../common/Badge'
import { Button } from '../../common/Button'
import { ErrorBlock, LoadingBlock } from '../../common/EmptyState'
import { ConfirmDialog } from '../../common/Modal'
import { useApp } from '../../state/AppContext'
import { useToast } from '../../state/ToastContext'
import { RevenueBarChart } from './RevenueBarChart'
import { TargetFormDialog } from './TargetFormDialog'

function formatTargetNumber(value: number): string {
  return value.toLocaleString('vi-VN', { maximumFractionDigits: 2 })
}

function targetPercent(target: DashboardTarget): number | null {
  if (target.targetValue === null || target.targetValue <= 0) {
    return null
  }
  const current = target.currentValue ?? 0
  return Math.min(100, Math.max(0, (current / target.targetValue) * 100))
}

export function DashboardPage(): React.JSX.Element {
  const { dataVersion, refreshData } = useApp()
  const { pushToast } = useToast()
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editingTarget, setEditingTarget] = useState<DashboardTarget | null>(null)
  const [deletingTarget, setDeletingTarget] = useState<DashboardTarget | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const result = await window.api.dashboard.get()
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

  function handleChanged(): void {
    void load()
    refreshData()
  }

  function openCreate(): void {
    setEditingTarget(null)
    setFormOpen(true)
  }

  function openEdit(target: DashboardTarget): void {
    setEditingTarget(target)
    setFormOpen(true)
  }

  async function handleToggleDone(target: DashboardTarget, isDone: boolean): Promise<void> {
    const result = await window.api.dashboard.updateTarget(target.id, { isDone })
    if (!result.ok) {
      pushToast(result.error.message, 'error')
      return
    }
    handleChanged()
  }

  async function handleDelete(): Promise<void> {
    if (!deletingTarget) {
      return
    }
    setDeleting(true)
    const result = await window.api.dashboard.deleteTarget(deletingTarget.id)
    setDeleting(false)
    if (!result.ok) {
      pushToast(result.error.message, 'error')
      return
    }
    setDeletingTarget(null)
    pushToast('Đã xóa mục tiêu', 'success')
    handleChanged()
  }

  if (loading && data === null) {
    return <LoadingBlock message="Đang tải tổng quan…" />
  }

  return (
    <div className="dashboard-page">
      <div className="page-header">
        <div className="page-header__title">
          <h1>Dashboard</h1>
          <span className="page-header__subtitle">Tổng quan doanh thu và mục tiêu quan trọng</span>
        </div>
      </div>

      {error ? (
        <ErrorBlock message={error} action={<Button onClick={() => void load()}>Thử lại</Button>} />
      ) : null}

      {data ? (
        <>
          <section className="card dashboard-card">
            <div className="section-title">
              <h2>Doanh thu theo tuần</h2>
            </div>
            <div style={{ marginTop: 'var(--space-4)' }}>
              <RevenueBarChart weeks={data.weeks} currentWeek={data.currentWeek} />
            </div>
          </section>

          <section className="card dashboard-card">
            <div className="section-title dashboard-targets__head">
              <h2>Target quan trọng</h2>
              <Button variant="primary" size="sm" onClick={openCreate}>
                Thêm mục tiêu
              </Button>
            </div>
            <div className="stack" style={{ marginTop: 'var(--space-4)' }}>
              {data.targets.length === 0 ? <p className="muted">Chưa có mục tiêu nào.</p> : null}
              {data.targets.map((target) => {
                const percent = targetPercent(target)
                return (
                  <article key={target.id} className="dashboard-target">
                    <div className="row dashboard-target__head">
                      <label className="dashboard-target__check">
                        <input
                          type="checkbox"
                          checked={target.isDone}
                          onChange={(event) => void handleToggleDone(target, event.target.checked)}
                          aria-label={`Đánh dấu đã xong: ${target.title}`}
                        />
                        <span className={target.isDone ? 'dashboard-target__title--done' : undefined}>{target.title}</span>
                      </label>
                      {target.isDone ? <Badge tone="info">Đã xong</Badge> : null}
                      <span className="row dashboard-target__actions">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(target)}>
                          Sửa
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setDeletingTarget(target)}>
                          Xóa
                        </Button>
                      </span>
                    </div>
                    {percent !== null ? (
                      <div className="dashboard-target__progress">
                        <div
                          className="dashboard-target__progress-bar"
                          role="progressbar"
                          aria-valuenow={Math.round(percent)}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`Tiến độ ${target.title}`}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    ) : null}
                    {target.targetValue !== null || target.currentValue !== null ? (
                      <p className="muted dashboard-target__values">
                        {formatTargetNumber(target.currentValue ?? 0)}
                        {target.targetValue !== null ? ` / ${formatTargetNumber(target.targetValue)}` : ''}
                        {target.unit ? ` ${target.unit}` : ''}
                        {percent !== null ? ` · ${Math.round(percent)}%` : ''}
                      </p>
                    ) : null}
                  </article>
                )
              })}
            </div>
          </section>
        </>
      ) : null}

      <TargetFormDialog
        open={formOpen}
        target={editingTarget}
        onClose={() => setFormOpen(false)}
        onSaved={handleChanged}
      />

      <ConfirmDialog
        open={deletingTarget !== null}
        danger
        busy={deleting}
        title="Xóa mục tiêu?"
        message={
          deletingTarget ? (
            <p>
              Bạn sắp xóa mục tiêu <strong>{deletingTarget.title}</strong>.
            </p>
          ) : null
        }
        confirmLabel="Xóa mục tiêu"
        onCancel={() => setDeletingTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  )
}
