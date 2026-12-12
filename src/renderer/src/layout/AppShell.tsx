import type { ReactNode } from 'react'
import { useApp } from '../state/AppContext'
import { useLock } from '../state/LockContext'
import { useToast } from '../state/ToastContext'
import { LockBanner } from './LockBanner'
import { Sidebar } from './Sidebar'
import { UpdateDialog } from './UpdateDialog'

export function AppShell({ children }: { children: ReactNode }): React.JSX.Element {
  const { isAiBusy } = useLock()
  const { route } = useApp()
  const { toasts, dismissToast } = useToast()

  const inDetail = Boolean(route.projectId)
  // Logic khóa theo từng tab sẽ làm ở P6; hiện tại vẫn khóa mù toàn app khi AI chạy.
  const blindLock = isAiBusy
  const fitPage =
    !inDetail &&
    (route.tab === 'dashboard' ||
      route.tab === 'sales' ||
      route.tab === 'mmo' ||
      route.tab === 'ai_work' ||
      route.tab === 'revenue' ||
      route.tab === 'settings')

  return (
    <div className={`app-shell${blindLock ? ' app--locked' : ''}`}>
      <Sidebar />
      <div className="app-main">
        <LockBanner />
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
