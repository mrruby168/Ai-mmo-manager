import { TAB_CATEGORY } from '@shared/tabs'
import { EmptyState } from './common/EmptyState'
import { SettingsPage } from './features/settings/SettingsPage'
import { ChatPanel } from './features/chat/ChatPanel'
import { RevenuePage } from './features/revenue/RevenuePage'
import { RevenueDetailPage } from './features/revenue/RevenueDetailPage'
import { ProjectDetailPage } from './features/projects/ProjectDetailPage'
import { ProjectListPage } from './features/projects/ProjectListPage'
import { AppShell } from './layout/AppShell'
import { AppProvider, useApp } from './state/AppContext'
import { AppearanceProvider } from './state/AppearanceProvider'
import { LockProvider } from './state/LockContext'
import { ToastProvider } from './state/ToastContext'
import { UpdateProvider } from './state/UpdateContext'

function Router(): React.JSX.Element {
  const { route } = useApp()

  if (route.projectId) {
    return (
      <>
        <ProjectDetailPage projectId={route.projectId} />
        <ChatPanel />
      </>
    )
  }

  if (route.revenueId !== null && route.revenueId !== undefined) {
    return (
      <>
        <RevenueDetailPage revenueId={route.revenueId} />
        <ChatPanel />
      </>
    )
  }

  const page = ((): React.JSX.Element => {
    switch (route.tab) {
      case 'dashboard':
        // Khung tạm ở P2; trang Dashboard đầy đủ làm ở P3.
        return <EmptyState title="Dashboard" message="Chưa có nội dung." />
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

  return (
    <>
      {page}
      {route.tab !== 'settings' ? <ChatPanel /> : null}
    </>
  )
}

export default function App(): React.JSX.Element {
  return (
    <AppearanceProvider>
      <ToastProvider>
        <LockProvider>
          <UpdateProvider>
            <AppProvider>
              <AppShell>
                <Router />
              </AppShell>
            </AppProvider>
          </UpdateProvider>
        </LockProvider>
      </ToastProvider>
    </AppearanceProvider>
  )
}
