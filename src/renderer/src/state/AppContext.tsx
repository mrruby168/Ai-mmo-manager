import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { TabId } from '@shared/tabs'

export type { TabId } from '@shared/tabs'

export interface AppRoute {
  tab: TabId
  projectId: string | null
  /** Chi tiết doanh thu theo ngày (đợt D), chỉ dùng khi `tab === 'revenue'`. */
  revenueProjectId: string | null
  revenueWeekStart: string | null
}

interface AppContextValue {
  route: AppRoute
  dataVersion: number
  navigateTab: (tab: TabId) => void
  openProject: (projectId: string) => void
  closeProject: () => void
  openRevenueProject: (projectId: string, weekStart: string) => void
  closeRevenueProject: () => void
  refreshData: () => void
}

const AppContext = createContext<AppContextValue | null>(null)

const initialRoute: AppRoute = {
  tab: 'dashboard',
  projectId: null,
  revenueProjectId: null,
  revenueWeekStart: null
}

export function AppProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [route, setRoute] = useState<AppRoute>(initialRoute)
  const [dataVersion, setDataVersion] = useState(0)

  const refreshData = useCallback(() => {
    setDataVersion((current) => current + 1)
  }, [])

  useEffect(() => {
    return window.api.events.onDataChanged(() => {
      refreshData()
    })
  }, [refreshData])

  const navigateTab = useCallback((tab: TabId) => {
    setRoute({ tab, projectId: null, revenueProjectId: null, revenueWeekStart: null })
  }, [])

  const openProject = useCallback((projectId: string) => {
    setRoute((current) => ({ ...current, projectId, revenueProjectId: null, revenueWeekStart: null }))
  }, [])

  const closeProject = useCallback(() => {
    setRoute((current) => ({ ...current, projectId: null }))
  }, [])

  const openRevenueProject = useCallback((projectId: string, weekStart: string) => {
    setRoute({ tab: 'revenue', projectId: null, revenueProjectId: projectId, revenueWeekStart: weekStart })
  }, [])

  const closeRevenueProject = useCallback(() => {
    // Giữ revenueWeekStart để quay về đúng tuần vừa sửa.
    setRoute((current) => ({ ...current, revenueProjectId: null }))
  }, [])

  const value = useMemo<AppContextValue>(
    () => ({
      route,
      dataVersion,
      navigateTab,
      openProject,
      closeProject,
      openRevenueProject,
      closeRevenueProject,
      refreshData
    }),
    [route, dataVersion, navigateTab, openProject, closeProject, openRevenueProject, closeRevenueProject, refreshData]
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext)
  if (!context) {
    throw new Error('useApp phải dùng bên trong AppProvider')
  }
  return context
}
