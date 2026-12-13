import type { ProjectCategory } from './constants'

export const TAB_IDS = ['dashboard', 'sales', 'mmo', 'ai_work', 'revenue', 'settings'] as const
export type TabId = (typeof TAB_IDS)[number]

export const TAB_LABEL: Record<TabId, string> = {
  dashboard: 'Dashboard',
  sales: 'Sales',
  mmo: 'MMO',
  ai_work: 'AI Work',
  revenue: 'Doanh thu',
  settings: 'Settings'
}

/** Tab dự án → category trong DB (id DB giữ nguyên `event_mmo`/`airdrop`, thêm `ai_work`). */
export const TAB_CATEGORY = { sales: 'event_mmo', mmo: 'airdrop', ai_work: 'ai_work' } as const
export type ProjectTabId = keyof typeof TAB_CATEGORY

export const PROJECT_TAB_IDS = Object.keys(TAB_CATEGORY) as ProjectTabId[]

export const CATEGORY_LABEL: Record<ProjectCategory, string> = {
  event_mmo: 'Sales',
  airdrop: 'MMO',
  ai_work: 'AI Work'
}

const CATEGORY_TO_TAB: Record<ProjectCategory, ProjectTabId> = {
  event_mmo: 'sales',
  airdrop: 'mmo',
  ai_work: 'ai_work'
}

export function categoryTab(category: ProjectCategory): ProjectTabId {
  return CATEGORY_TO_TAB[category]
}

export function isProjectTabId(tab: string): tab is ProjectTabId {
  return tab === 'sales' || tab === 'mmo' || tab === 'ai_work'
}
