import { describe, expect, it } from 'vitest'
import { pendingActionScopes } from '../src/main/ai/pendingScopes'
import type { PendingActionPayload } from '../src/main/ai/pendingActions'
import type { ProjectCategory } from '../src/shared/constants'

const categories: Record<string, ProjectCategory> = {
  'PRJ-1': 'event_mmo',
  'PRJ-2': 'airdrop',
  'PRJ-3': 'ai_work'
}
const categoryOf = (id: string): ProjectCategory | null => categories[id] ?? null

describe('pendingActionScopes', () => {
  it('add: khóa các tab của mọi category trong items, không trùng lặp', () => {
    const payload: PendingActionPayload = {
      type: 'add',
      items: [
        { category: 'event_mmo' },
        { category: 'airdrop' },
        { category: 'event_mmo' },
        { category: 'ai_work' }
      ] as PendingActionPayload extends { items: infer I } ? I : never
    }

    expect(pendingActionScopes(payload, categoryOf)).toEqual(['sales', 'mmo', 'ai_work'])
  })

  it('update thường: chỉ khóa tab của dự án', () => {
    const payload: PendingActionPayload = { type: 'update', projectId: 'PRJ-2', changes: { notes: 'x' } }

    expect(pendingActionScopes(payload, categoryOf)).toEqual(['mmo'])
  })

  it('update có revenueUsd: khóa thêm revenue và dashboard', () => {
    const payload: PendingActionPayload = { type: 'update', projectId: 'PRJ-1', changes: { revenueUsd: 25 } }

    expect(pendingActionScopes(payload, categoryOf)).toEqual(['sales', 'revenue', 'dashboard'])
  })

  it('delete: khóa các tab của mọi dự án bị xoá', () => {
    const payload: PendingActionPayload = { type: 'delete', projectIds: ['PRJ-1', 'PRJ-3'] }

    expect(pendingActionScopes(payload, categoryOf)).toEqual(['sales', 'ai_work'])
  })

  it('step_add/step_update/step_delete: khóa tab của hạng mục cha', () => {
    expect(
      pendingActionScopes({ type: 'step_add', projectId: 'PRJ-3', title: 'Bước 1', content: '' }, categoryOf)
    ).toEqual(['ai_work'])
    expect(
      pendingActionScopes({ type: 'step_update', projectId: 'PRJ-2', stepId: 7, title: 'Mới', content: '' }, categoryOf)
    ).toEqual(['mmo'])
    expect(pendingActionScopes({ type: 'step_delete', projectId: 'PRJ-1', stepId: 9 }, categoryOf)).toEqual(['sales'])
  })

  it('dự án không tìm thấy thì bỏ qua, không suy đoán tab', () => {
    const payload: PendingActionPayload = { type: 'update', projectId: 'PRJ-404', changes: { notes: 'x' } }

    expect(pendingActionScopes(payload, categoryOf)).toEqual([])
  })
})
