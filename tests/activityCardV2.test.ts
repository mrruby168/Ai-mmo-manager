import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (relative: string): string =>
  readFileSync(join(resolve(__dirname, '..'), relative), 'utf8').replace(/\r\n/g, '\n')

describe('card Lịch sử hoạt động v2 (đọc source)', () => {
  const card = read('src/renderer/src/features/dashboard/ActivityHistoryCard.tsx')
  const panel = read('src/renderer/src/features/chat/ChatPanel.tsx')
  const form = read('src/renderer/src/features/chat/ActivityChatForm.tsx')
  const css = read('src/renderer/src/styles/components.css')
  const ipc = read('src/main/ipc/dashboardIpc.ts')

  it('nút Thêm/Sửa/Xoá chỉ nằm trong nhánh showControls theo Edit data', () => {
    expect(card).toContain('showControls = fullEdit.enabled')
    expect(card).toContain("isTabLocked('dashboard')")
    const addButton = card.indexOf('activity-add-btn')
    expect(card.slice(0, addButton)).toContain('showControls && !formOpen')
    expect(card).toContain('activity-item__icon-btn--edit')
    expect(card).toContain('activity-item__icon-btn--delete')
    expect(card).toContain('aria-label="Sửa hoạt động"')
    expect(card).toContain('aria-label="Xóa hoạt động"')
  })

  it('không còn relativeActivityTime/CreatedAtField trong card; có đủ icon theo loại', () => {
    expect(card).not.toContain('relativeActivityTime')
    expect(card).not.toContain('CreatedAtField')
    expect(card).toContain('ShoppingCart')
    expect(card).toContain('Smartphone')
    expect(card).toContain('Bot')
    expect(card).toContain('History')
    expect(card).toContain('formatActivityDateTime')
    expect(card).toContain('aria-label="Lịch sử hoạt động"')
  })

  it('chat có gợi ý Thêm lịch sử hoạt động và form cục bộ không qua chat.send', () => {
    expect(panel).toContain("'Thêm lịch sử hoạt động'")
    expect(panel).toContain("'Check doanh thu hôm nay'")
    expect(panel).toContain("'Tra cứu'")
    expect(panel).toContain('ActivityChatForm')
    expect(form).toContain('createMany')
    expect(form).not.toContain('chat.send')
    expect(form).toContain('Tối đa 10 sự kiện')
  })

  it('CSS có chat-activity và vẫn giữ rule activity cũ cho uiLayoutV4', () => {
    expect(css).toContain('.chat-activity-form')
    expect(css).toContain('.chat-activity-row')
    expect(css).toMatch(/\.activity-list\s*\{[^}]*overflow-y:\s*auto/)
    expect(css).toMatch(/\.activity-add-btn\s*\{[^}]*white-space:\s*nowrap/)
    expect(css).toMatch(/\.activity-add-btn\s*\{[^}]*flex-shrink:\s*0/)
  })

  it('card không còn dòng phụ nhưng vẫn giữ tiêu đề, aria-label và nút Thêm', () => {
    expect(card).not.toContain('giao dịch gần đây')
    expect(card).toContain('Lịch sử hoạt động')
    expect(card).toContain('activity-add-btn')
    expect(card).toContain('aria-label="Lịch sử hoạt động"')
  })

  it('Dashboard vẫn giữ dòng phụ của card Doanh thu theo tuần', () => {
    const dashboard = read('src/renderer/src/features/dashboard/DashboardPage.tsx')
    expect(dashboard).toContain('Doanh thu 8 tuần gần nhất')
  })

  it('3 nút gợi ý chat nằm cùng một hàng (grid 3 cột)', () => {
    const actions = css.slice(css.indexOf('.chat-quick-actions'), css.indexOf('.chat-research-form'))
    expect(actions).toContain('repeat(3')
    expect(panel).toContain("'Check doanh thu hôm nay'")
    expect(panel).toContain("'Tra cứu'")
    expect(panel).toContain("'Thêm lịch sử hoạt động'")
  })

  it('IPC gate đúng: create/update/delete gọi assertFullEdit, createMany thì không', () => {
    const createManyBlock = ipc.slice(ipc.indexOf('IPC.activityCreateMany'), ipc.indexOf('IPC.activityDelete'))
    expect(createManyBlock).not.toContain('assertFullEdit')
    expect(ipc.match(/assertFullEdit\(\)/g)?.length).toBe(3)
    expect(ipc).toContain('createActivities')
  })
})
