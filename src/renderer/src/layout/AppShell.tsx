import { useFullEdit } from '../state/FullEditContext'
import type { ReactNode } from 'react'
import { useApp } from '../state/AppContext'
import { useToast } from '../state/ToastContext'
import { Sidebar } from './Sidebar'
import { UpdateDialog } from './UpdateDialog'

export function AppShell({ children }: { children: ReactNode }): React.JSX.Element {
  const { route } = useApp()
  const { toasts, dismissToast } = useToast()
  const fullEdit = useFullEdit()

  const inDetail = Boolean(route.projectId)
  const fitPage =
    !inDetail &&
    (route.tab === 'dashboard' ||
      route.tab === 'sales' ||
      route.tab === 'mmo' ||
      route.tab === 'ai_work' ||
      route.tab === 'revenue' ||
      route.tab === 'settings')

  return (
    <div className="app-shell">
      <Sidebar />
      <div className="app-main">
        {fullEdit.enabled ? (
          <div className="full-edit-banner" role="status">
            <span>Đang bật toàn quyền sửa dữ liệu</span>
            <button type="button" onClick={() => void fullEdit.setEnabled(false)}>
              Tắt
            </button>
          </div>
        ) : null}
        <main className={`app-content${fitPage ? ' app-content--fit' : ''}`}>
          <div className="app-content__inner">{children}</div>
        </main>
      </div>
      <UpdateDialog />
      <div className="toast-stack" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast--${toast.tone}`} role="status" onClick={() => dismissToast(toast.id)}>
            {toast.message}
          </div>
        ))}
      </div>
    </div>
  )
}
