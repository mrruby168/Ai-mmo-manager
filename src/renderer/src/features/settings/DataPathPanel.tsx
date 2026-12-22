import { Switch } from '../../common/Switch'
import { useFullEdit } from '../../state/FullEditContext'
import { useState } from 'react'
import { Button } from '../../common/Button'
import { CheckboxField } from '../../common/Field'
import { ConfirmDialog } from '../../common/Modal'
import { JsonTransferCard } from './JsonTransferCard'
import { useLock } from '../../state/LockContext'
import { useToast } from '../../state/ToastContext'

export function DataPathPanel({ dataPath, onChanged }: { dataPath: string; onChanged: () => void }): React.JSX.Element {
  const { isAiBusy } = useLock()
  const { pushToast } = useToast()
  const fullEdit = useFullEdit()
  const [confirmFullEdit, setConfirmFullEdit] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const [pendingPath, setPendingPath] = useState<string | null>(null)
  const [copyExisting, setCopyExisting] = useState(true)
  const [moving, setMoving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleChoose(): Promise<void> {
    setError(null)
    setChoosing(true)
    const result = await window.api.settings.chooseDataPath()
    setChoosing(false)
    if (!result.ok) {
      setError(result.error.message)
      return
    }
    if (result.data.canceled || !result.data.path) {
      return
    }
    if (result.data.path === dataPath) {
      setError('Thư mục mới trùng với thư mục dữ liệu hiện tại')
      return
    }
    setCopyExisting(true)
    setPendingPath(result.data.path)
  }

  async function handleMove(): Promise<void> {
    if (!pendingPath) {
      return
    }
    setMoving(true)
    const result = await window.api.settings.setDataPath({ path: pendingPath, copyExisting })
    setMoving(false)
    if (!result.ok) {
      setError(result.error.message)
      pushToast(result.error.message, 'error')
      return
    }
    setPendingPath(null)
    pushToast('Đã đổi thư mục dữ liệu', 'success')
    onChanged()
  }

  async function handleOpenFolder(): Promise<void> {
    const result = await window.api.settings.openDataFolder()
    if (!result.ok) {
      pushToast(result.error.message, 'error')
    }
  }

  return (
    <div className="stack">
      <section className="card stack settings-data-path-card">
        <div className="section-title">
          <h2>Thư mục dữ liệu</h2>
          <Button variant="secondary" onClick={() => void handleOpenFolder()}>
            Mở thư mục Data
          </Button>
        </div>
        <p className="muted">
          Database, logo và file bằng chứng được lưu tại đây. Có thể chọn ổ đĩa khác hoặc thư mục đồng bộ.
        </p>
        <div className="settings-path-row">
          <div className="settings-path" tabIndex={0}>
            {dataPath}
          </div>
          <Button variant="primary" loading={choosing} disabled={isAiBusy || choosing} onClick={() => void handleChoose()}>
            Chọn thư mục
          </Button>
        </div>
        {error ? (
          <div className="banner banner--error" role="alert">
            {error}
          </div>
        ) : null}
      </section>

      <section className="card stack settings-data-full-card">
        <div className="settings-switch-row">
          <Switch
            label="Toàn quyền sửa dữ liệu"
            checked={fullEdit.enabled}
            disabled={isAiBusy}
            onChange={(next) => (next ? setConfirmFullEdit(true) : void fullEdit.setEnabled(false))}
          />
        </div>
        <p className="muted">
          Cho sửa doanh thu, mục tiêu và lịch sử của mọi tuần, kể cả đã chốt. App sao lưu database trước khi bật. Tự tắt
          khi mở lại app.
        </p>
      </section>
      <JsonTransferCard />

      <ConfirmDialog
        open={confirmFullEdit}
        title="Bật toàn quyền sửa dữ liệu?"
        confirmLabel="Sao lưu và bật"
        message={<p>Số cũ sẽ bị ghi đè khi bạn lưu. App sẽ tạo một bản sao database trong thư mục database/backups.</p>}
        onCancel={() => setConfirmFullEdit(false)}
        onConfirm={() => {
          setConfirmFullEdit(false)
          void fullEdit.setEnabled(true)
        }}
      />

      <ConfirmDialog
        open={pendingPath !== null}
        title="Đổi thư mục dữ liệu"
        busy={moving}
        confirmLabel="Chuyển dữ liệu"
        onConfirm={() => void handleMove()}
        onCancel={() => setPendingPath(null)}
        message={
          <div className="stack">
            <p>Chuyển sang thư mục:</p>
            <div className="settings-path">{pendingPath}</div>
            <CheckboxField
              label="Sao chép dữ liệu hiện có sang nơi mới"
              checked={copyExisting}
              onChange={setCopyExisting}
              hint="(mặc định)"
            />
            <p className="muted">
              Thư mục cũ không bị xóa. Nếu thư mục mới đã có database mmo-manager.db, app sẽ từ chối để tránh ghi đè.
            </p>
          </div>
        }
      />
    </div>
  )
}
