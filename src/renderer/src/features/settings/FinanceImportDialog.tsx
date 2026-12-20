import { useState } from 'react'
import type { FinanceImportPreview } from '@shared/types'
import { Button } from '../../common/Button'
import { CheckboxField } from '../../common/Field'
import { Modal } from '../../common/Modal'
import { useApp } from '../../state/AppContext'
import { useToast } from '../../state/ToastContext'

export function FinanceImportDialog({ onClose }: { onClose: () => void }): React.JSX.Element {
  const { refreshData } = useApp()
  const { pushToast } = useToast()
  const [preview, setPreview] = useState<FinanceImportPreview | null>(null)
  const [filePath, setFilePath] = useState<string | null>(null)
  const [overwrite, setOverwrite] = useState(false)
  const [skipUnresolved, setSkipUnresolved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [started, setStarted] = useState(false)

  async function runPreview(nextOverwrite: boolean, nextSkip: boolean, nextFilePath?: string | null): Promise<void> {
    setBusy(true)
    setError(null)
    const result = nextFilePath
      ? await window.api.finance.import({
          filePath: nextFilePath,
          dryRun: true,
          overwrite: nextOverwrite,
          skipUnresolved: nextSkip
        })
      : await window.api.finance.import({
          pickFile: true,
          dryRun: true,
          overwrite: nextOverwrite,
          skipUnresolved: nextSkip
        })
    setBusy(false)
    if (!result.ok) {
      setError(result.error.message)
      setPreview(null)
      return
    }
    if (result.data.canceled) {
      return
    }
    setPreview(result.data)
    setFilePath(result.data.filePath)
  }

  function handleOpen(): void {
    void runPreview(overwrite, skipUnresolved, null)
  }

  async function handleApply(): Promise<void> {
    if (!filePath) {
      return
    }
    setBusy(true)
    setError(null)
    const result = await window.api.finance.import({
      filePath,
      dryRun: false,
      overwrite,
      skipUnresolved
    })
    setBusy(false)
    if (!result.ok) {
      setError(result.error.message)
      return
    }
    const applied = result.data
    const added =
      applied.revenueDays.toAdd +
      applied.revenueDays.overwritten +
      applied.weekTargets.toAdd +
      applied.weekTargets.overwritten +
      applied.closedWeeks.toAdd +
      applied.activities.toAdd
    pushToast(
      applied.backupPath
        ? `Đã nhập ${added} mục. Bản sao lưu: ${applied.backupPath}`
        : `Đã nhập ${added} mục`,
      'success'
    )
    refreshData()
    onClose()
  }

  const unresolvedBlocked = preview !== null && preview.unresolvedTotal > 0 && !skipUnresolved

  if (!started) {
    return (
      <Modal
        open
        wide
        title="Nhập Doanh thu & lịch sử hoạt động"
        onClose={onClose}
        footer={
          <>
            <Button variant="ghost" onClick={onClose}>
              Đóng
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setStarted(true)
                handleOpen()
              }}
            >
              Chọn file JSON…
            </Button>
          </>
        }
      >
        <p className="muted">
          Chọn file Doanh thu &amp; lịch sử để xem trước. Chưa có gì được ghi cho tới khi bạn bấm Nhập trong màn hình xem
          trước.
        </p>
        {error ? (
          <div className="banner banner--error" role="alert">
            {error}
          </div>
        ) : null}
      </Modal>
    )
  }

  return (
    <Modal
      open
      wide
      title="Xem trước — Doanh thu & lịch sử hoạt động"
      closeDisabled={busy}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Đóng
          </Button>
          <Button variant="secondary" loading={busy} onClick={() => void runPreview(overwrite, skipUnresolved, null)}>
            Chọn tệp khác
          </Button>
          <Button variant="primary" loading={busy} disabled={preview === null || unresolvedBlocked} onClick={() => void handleApply()}>
            Nhập
          </Button>
        </>
      }
    >
      {error ? (
        <div className="banner banner--error" role="alert">
          {error}
        </div>
      ) : null}
      {preview ? (
        <div className="stack">
          {preview.unresolvedTotal > 0 ? (
            <div className="banner banner--error" role="alert">
              <p>Có {preview.unresolvedTotal} dự án trong file chưa tồn tại ở máy này:</p>
              <ul className="help-list">
                {preview.unresolvedProjects.map((name) => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
              {preview.unresolvedTotal > preview.unresolvedProjects.length ? (
                <p className="muted">…và {preview.unresolvedTotal - preview.unresolvedProjects.length} dự án nữa.</p>
              ) : null}
              <p>Hãy nhập Danh sách dự án trước, hoặc tick bỏ qua bên dưới.</p>
            </div>
          ) : null}
          <table className="table">
            <thead>
              <tr>
                <th>Nhóm</th>
                <th>Thêm mới</th>
                <th>Bỏ qua</th>
                <th>Ghi đè</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Doanh thu theo ngày</td>
                <td>{preview.revenueDays.toAdd}</td>
                <td>
                  {preview.revenueDays.skippedExisting + preview.revenueDays.skippedClosedWeek}
                  {preview.revenueDays.skippedClosedWeek > 0 ? ` (gồm ${preview.revenueDays.skippedClosedWeek} ngày thuộc tuần đã chốt)` : ''}
                </td>
                <td>{preview.revenueDays.overwritten}</td>
              </tr>
              <tr>
                <td>Mục tiêu tuần</td>
                <td>{preview.weekTargets.toAdd}</td>
                <td>{preview.weekTargets.skippedExisting}</td>
                <td>{preview.weekTargets.overwritten}</td>
              </tr>
              <tr>
                <td>Tuần đã chốt</td>
                <td>{preview.closedWeeks.toAdd}</td>
                <td>{preview.closedWeeks.skippedAlreadyClosed}</td>
                <td>—</td>
              </tr>
              <tr>
                <td>Lịch sử hoạt động</td>
                <td>{preview.activities.toAdd}</td>
                <td>{preview.activities.skippedDuplicate}</td>
                <td>—</td>
              </tr>
            </tbody>
          </table>
          <CheckboxField
            label="Bỏ qua các dòng thuộc dự án chưa có"
            checked={skipUnresolved}
            disabled={preview.unresolvedTotal === 0}
            onChange={(next) => {
              setSkipUnresolved(next)
              if (filePath) {
                void runPreview(overwrite, next, filePath)
              }
            }}
          />
          <CheckboxField
            label="Ghi đè ngày và mục tiêu đã có"
            checked={overwrite}
            hint="(mặc định tắt)"
            onChange={(next) => {
              setOverwrite(next)
              if (filePath) {
                void runPreview(next, skipUnresolved, filePath)
              }
            }}
          />
        </div>
      ) : (
        <p className="muted">Đang đọc file…</p>
      )}
    </Modal>
  )
}
