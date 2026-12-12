import { describe, expect, it } from 'vitest'
import {
  CATEGORY_LABEL,
  PROJECT_TAB_IDS,
  TAB_CATEGORY,
  TAB_IDS,
  TAB_LABEL,
  categoryTab,
  isProjectTabId
} from '../src/shared/tabs'

describe('tabs (v0.2.0)', () => {
  it('thứ tự tab đúng đặc tả: Dashboard, Sales, MMO, AI Work, Doanh thu, Settings', () => {
    expect(TAB_IDS).toEqual(['dashboard', 'sales', 'mmo', 'ai_work', 'revenue', 'settings'])
    expect(TAB_LABEL).toEqual({
      dashboard: 'Dashboard',
      sales: 'Sales',
      mmo: 'MMO',
      ai_work: 'AI Work',
      revenue: 'Doanh thu',
      settings: 'Settings'
    })
  })

  it('map tab dự án sang category DB giữ nguyên id cũ', () => {
    expect(TAB_CATEGORY).toEqual({ sales: 'event_mmo', mmo: 'airdrop', ai_work: 'ai_work' })
    expect(PROJECT_TAB_IDS).toEqual(['sales', 'mmo', 'ai_work'])
  })

  it('categoryTab là hàm ngược của TAB_CATEGORY', () => {
    expect(categoryTab('event_mmo')).toBe('sales')
    expect(categoryTab('airdrop')).toBe('mmo')
    expect(categoryTab('ai_work')).toBe('ai_work')
    expect(isProjectTabId('sales')).toBe(true)
    expect(isProjectTabId('dashboard')).toBe(false)
  })

  it('nhãn category hiển thị theo tên tab mới', () => {
    expect(CATEGORY_LABEL).toEqual({ event_mmo: 'Sales', airdrop: 'MMO', ai_work: 'AI Work' })
  })
})
