import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { TabId } from '@shared/tabs'

export type { TabId } from '@shared/tabs'

export interface AppRoute {
  tab: TabId
  projectId: string | null
}

interface AppContextValue {
  route: AppRoute
  dataVersion: number
  navigateTab: (tab: TabId) => void
  openProject: (projectId: string) => void
  closeProject: () => void
  refreshData: () => void
}

const AppContext = createContext<AppContextValue | null>(null)

const initialRoute: AppRoute = { tab: 'dashboard', projectId: null }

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
    setRoute({ tab, projectId: null })
  }, [])

  const openProject = useCallback((projectId: string) => {
    setRoute((current) => ({ ...current, projectId }))
  }, [])

  const closeProject = useCallback(() => {
    setRoute((current) => ({ ...current, projectId: null }))
  }, [])

  const value = useMemo<AppContextValue>(
    () => ({
      route,
      dataVersion,
      navigateTab,
      openProject,
      closeProject,
      refreshData
    }),
    [route, dataVersion, navigateTab, openProject, closeProject, refreshData]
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
