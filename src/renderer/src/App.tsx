import { TAB_CATEGORY } from '@shared/tabs'
import { weekStartOf } from '@shared/week'
import { Button } from './common/Button'
import { EmptyState } from './common/EmptyState'
import { SettingsPage } from './features/settings/SettingsPage'
import { ChatPanel } from './features/chat/ChatPanel'
import { RevenuePage } from './features/revenue/RevenuePage'
import { RevenueProjectDetailPage } from './features/revenue/RevenueProjectDetailPage'
import { DashboardPage } from './features/dashboard/DashboardPage'
import { ProjectDetailPage } from './features/projects/ProjectDetailPage'
import { ProjectListPage } from './features/projects/ProjectListPage'
import { AppShell } from './layout/AppShell'
import { AppProvider, useApp } from './state/AppContext'
import { AppearanceProvider } from './state/AppearanceProvider'
import { FullEditProvider } from './state/FullEditContext'
import { LockProvider, useLock } from './state/LockContext'
import { ToastProvider } from './state/ToastContext'
import { UpdateProvider } from './state/UpdateContext'

function Router(): React.JSX.Element {
  const { route } = useApp()
  const { isTabLocked } = useLock()

  const content = route.projectId ? (
    <ProjectDetailPage projectId={route.projectId} />
  ) : route.revenueProjectId ? (
    <RevenueProjectDetailPage
      projectId={route.revenueProjectId}
      weekStart={route.revenueWeekStart ?? weekStartOf(new Date())}
    />
  ) : (
    (() => {
      switch (route.tab) {
        case 'dashboard':
          return <DashboardPage />
        case 'sales':
        case 'mmo':
        case 'ai_work':
          return <ProjectListPage key={route.tab} category={TAB_CATEGORY[route.tab]} />
        case 'revenue':
          return <RevenuePage />
        case 'settings':
          return <SettingsPage />
        default:
          return <EmptyState title="MMO Manager" message="Chọn một mục ở thanh bên để bắt đầu." />
      }
    })()
  )

  const locked = route.tab === 'settings' ? false : isTabLocked(route.tab)

  return (
    <div className="tab-host">
      <div className={locked ? 'tab-host--locked' : 'tab-host__page'} aria-busy={locked || undefined}>
        {content}
      </div>
      {locked ? (
        <div className="tab-host__bar" role="status">
          <span>AI đang xử lý tab này…</span>
          <Button size="sm" variant="secondary" onClick={() => void window.api.chat.cancelTask('chat')}>
            Hủy
          </Button>
        </div>
      ) : null}
    </div>
  )
}

export default function App(): React.JSX.Element {
  return (
    <AppearanceProvider>
      <ToastProvider>
        <FullEditProvider>
        <LockProvider>
          <UpdateProvider>
            <AppProvider>
              <AppShell>
                <Router />
              </AppShell>
              <ChatPanel />
            </AppProvider>
          </UpdateProvider>
        </LockProvider>
        </FullEditProvider>
      </ToastProvider>
    </AppearanceProvider>
  )
}
