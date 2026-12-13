import { useEffect, useState } from 'react'
import { Bot, Download, LayoutDashboard, RefreshCw, Settings, ShoppingCart, Smartphone, Wallet } from 'lucide-react'
import { TAB_LABEL } from '@shared/tabs'
import { useApp } from '../state/AppContext'
import type { TabId } from '../state/AppContext'
import { useUpdate } from '../state/UpdateContext'
import { ThemeToggle } from '../common/ThemeToggle'
import appIcon from '../assets/new-icon.svg'

interface TabDefinition {
  id: TabId
  label: string
  icon: React.JSX.Element
}

const TABS: TabDefinition[] = [
  {
    id: 'dashboard',
    label: TAB_LABEL.dashboard,
    icon: <LayoutDashboard size={20} strokeWidth={1.75} />
  },
  {
    id: 'sales',
    label: TAB_LABEL.sales,
    icon: <ShoppingCart size={20} strokeWidth={1.75} />
  },
  {
    id: 'mmo',
    label: TAB_LABEL.mmo,
    icon: <Smartphone size={20} strokeWidth={1.75} />
  },
  {
    id: 'ai_work',
    label: TAB_LABEL.ai_work,
    icon: <Bot size={20} strokeWidth={1.75} />
  },
  {
    id: 'revenue',
    label: TAB_LABEL.revenue,
    icon: <Wallet size={20} strokeWidth={1.75} />
  }
]

const settingsTab: TabDefinition = {
  id: 'settings',
  label: TAB_LABEL.settings,
  icon: <Settings size={20} strokeWidth={1.75} />
}

export function Sidebar(): React.JSX.Element {
  const { route, navigateTab, refreshData } = useApp()
  const { state: updateState, openDialog } = useUpdate()
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    if (!refreshing) {
      return
    }
    const timer = window.setTimeout(() => setRefreshing(false), 700)
    return () => window.clearTimeout(timer)
  }, [refreshing])

  function handleRefresh(forceReload: boolean): void {
    if (forceReload) {
      window.location.reload()
      return
    }
    refreshData()
    setRefreshing(true)
  }

  function renderItem(tab: TabDefinition): React.JSX.Element {
    const active = route.tab === tab.id
    return (
      <button
        key={tab.id}
        type="button"
        className={`sidebar__item${active ? ' sidebar__item--active' : ''}`}
        aria-current={active ? 'page' : undefined}
        title={tab.label}
        onClick={() => navigateTab(tab.id)}
      >
        <span className="sidebar__icon">{tab.icon}</span>
        <span className="sidebar__label">{tab.label}</span>
      </button>
    )
  }

  const hasUpdate =
    updateState !== null &&
    (updateState.phase === 'available' || updateState.phase === 'downloading' || updateState.phase === 'downloaded') &&
    Boolean(updateState.latestVersion)
  const updateLabel =
    updateState?.phase === 'downloading'
      ? `Đang tải… ${Math.round(updateState.percent ?? 0)}%`
      : `Update v${updateState?.latestVersion ?? ''}`

  return (
    <nav className="sidebar" aria-label="Điều hướng chính">
      <div className="sidebar__brand">
        <span className="sidebar__brand-mark" aria-hidden="true">
          <img src={appIcon} width={28} height={28} alt="" aria-hidden="true" />
        </span>
        <span className="sidebar__brand-text">
          MMO Manager
          <span className="sidebar__brand-sub">Sales · MMO · AI Work</span>
        </span>
      </div>
      {TABS.map(renderItem)}
      <div className="spacer" />
      <button
        type="button"
        className="sidebar__item"
        title="Làm mới dữ liệu và logo (Shift+Click: tải lại toàn bộ app)"
        aria-label="Làm mới dữ liệu"
        onClick={(event) => handleRefresh(event.shiftKey)}
      >
        <span className="sidebar__icon" aria-hidden="true">
          {refreshing ? <span className="sidebar__spinner" /> : <RefreshCw size={20} strokeWidth={1.75} />}
        </span>
        <span className="sidebar__label">Làm mới</span>
      </button>
      {renderItem(settingsTab)}
      <div className="sidebar__footer">
        {hasUpdate ? (
          <button
            type="button"
            className="sidebar__update"
            onClick={openDialog}
            aria-label={`Cập nhật lên v${updateState?.latestVersion ?? ''}`}
          >
            <span className="sidebar__update-icon" aria-hidden="true">
              <Download size={20} strokeWidth={1.75} />
            </span>
            <span className="sidebar__update-label">{updateLabel}</span>
            <span className="sidebar__update-badge">New</span>
          </button>
        ) : null}
        <ThemeToggle />
        <div className="sidebar__version">{updateState ? `v${updateState.currentVersion}` : ''}</div>
      </div>
    </nav>
  )
}
