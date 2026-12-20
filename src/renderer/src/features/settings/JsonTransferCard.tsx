import { CircleHelp } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../common/Button'
import { useLock } from '../../state/LockContext'
import { JsonHelpGuideDialog } from './JsonHelpGuideDialog'
import { JsonTransferDialog } from './JsonTransferDialog'

export function JsonTransferCard(): React.JSX.Element {
  const { isAiBusy } = useLock()
  const [helpOpen, setHelpOpen] = useState(false)
  const [mode, setMode] = useState<'import' | 'export' | null>(null)

  return (
    <section className="card stack json-transfer-card">
      <div className="section-title">
        <h2>Nhập / xuất JSON</h2>
        <button
          type="button"
          className="json-transfer-help"
          aria-label="Hướng dẫn JSON"
          title="Hướng dẫn JSON"
          onClick={() => setHelpOpen(true)}
        >
          <CircleHelp size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
      <p className="muted">Nhập hoặc xuất danh sách dự án, hoặc doanh thu và lịch sử hoạt động.</p>
      <div className="row json-transfer-actions">
        <Button variant="secondary" disabled={isAiBusy} onClick={() => setMode('import')}>
          Nhập JSON…
        </Button>
        <Button variant="secondary" disabled={isAiBusy} onClick={() => setMode('export')}>
          Xuất JSON…
        </Button>
      </div>
      <JsonHelpGuideDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
      {mode !== null ? <JsonTransferDialog mode={mode} onClose={() => setMode(null)} /> : null}
    </section>
  )
}
