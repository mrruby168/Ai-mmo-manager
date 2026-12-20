import { useState } from 'react'
import { Button } from '../../common/Button'
import { CheckboxField, Field, Select } from '../../common/Field'
import { Modal } from '../../common/Modal'
import { useApp } from '../../state/AppContext'
import { useToast } from '../../state/ToastContext'
import { ProjectImportDialog } from '../projects/ProjectImportDialog'
import { FinanceImportDialog } from './FinanceImportDialog'

export function JsonTransferDialog({
  mode,
  onClose
}: {
  mode: 'import' | 'export'
  onClose: () => void
}): React.JSX.Element {
  const { refreshData } = useApp()
  const { pushToast } = useToast()
  const [kind, setKind] = useState<'projects' | 'finance'>('projects')
  const [format, setFormat] = useState<'json' | 'txt'>('json')
  const [chooseLocation, setChooseLocation] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showProjectImport, setShowProjectImport] = useState(false)
  const [showFinanceImport, setShowFinanceImport] = useState(false)

  async function handleExport(): Promise<void> {
    setBusy(true)
    setError(null)
    if (kind === 'projects') {
      const result = await window.api.projects.export({ format, chooseLocation })
      setBusy(false)
      if (!result.ok) {
        setError(result.error.message)
        return
      }
      if (result.data.canceled) {
        return
      }
      pushToast(`Đã xuất ${result.data.count} hạng mục: ${result.data.filePath}`, 'success')
      onClose()
      return
    }
    const result = await window.api.finance.export({ chooseLocation })
    setBusy(false)
    if (!result.ok) {
      setError(result.error.message)
      return
    }
    if (result.data.canceled) {
      return
    }
    const counts = result.data.counts
    pushToast(
      `Đã xuất ${counts.revenueDays} ngày doanh thu, ${counts.weekTargets} mục tiêu, ${counts.closedWeeks} tuần đã chốt, ${counts.activities} hoạt động: ${result.data.filePath}`,
      'success'
    )
    onClose()
  }

  function handleContinue(): void {
    setError(null)
    if (kind === 'projects') {
      setShowProjectImport(true)
    } else {
      setShowFinanceImport(true)
    }
  }

  return (
    <>
      <Modal
        open
        title={mode === 'export' ? 'Xuất JSON…' : 'Nhập JSON…'}
        closeDisabled={busy}
        onClose={onClose}
        footer={
          <>
            <Button variant="ghost" onClick={onClose} disabled={busy}>
              Hủy
            </Button>
            {mode === 'export' ? (
              <Button variant="primary" loading={busy} onClick={() => void handleExport()}>
                Xuất
              </Button>
            ) : (
              <Button variant="primary" onClick={handleContinue}>
                Tiếp tục
              </Button>
            )}
          </>
        }
      >
        {error ? (
          <div className="banner banner--error" role="alert">
            {error}
          </div>
        ) : null}
        <Field label="Loại JSON">
          <Select value={kind} onChange={(event) => setKind(event.target.value as 'projects' | 'finance')}>
            <option value="projects">Danh sách dự án (cả 3 tab Sales, MMO, AI Work)</option>
            <option value="finance">Doanh thu &amp; lịch sử hoạt động</option>
          </Select>
        </Field>
        {mode === 'export' && kind === 'projects' ? (
          <Field label="Định dạng">
            <Select value={format} onChange={(event) => setFormat(event.target.value as 'json' | 'txt')}>
              <option value="json">JSON (nhập lại được)</option>
              <option value="txt">TXT (đọc nhanh)</option>
            </Select>
          </Field>
        ) : null}
        {mode === 'export' ? (
          <CheckboxField
            label="Chọn nơi lưu khác"
            checked={chooseLocation}
            onChange={setChooseLocation}
            hint="Bỏ trống để lưu vào thư mục Downloads"
          />
        ) : (
          <p className="muted">Sau đó chọn tệp JSON tương ứng. Chọn sai loại tệp app sẽ báo lỗi và không ghi gì.</p>
        )}
      </Modal>
      {showProjectImport ? (
        <ProjectImportDialog
          open={showProjectImport}
          onClose={() => setShowProjectImport(false)}
          onImported={refreshData}
        />
      ) : null}
      {showFinanceImport ? <FinanceImportDialog onClose={() => setShowFinanceImport(false)} /> : null}
    </>
  )
}
