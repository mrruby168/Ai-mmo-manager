import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (relative: string): string =>
  readFileSync(join(resolve(__dirname, '..'), relative), 'utf8').replace(/\r\n/g, '\n')

describe('chuyển Nhập/Xuất JSON sang Settings → Data Path (đọc source)', () => {
  const projectList = read('src/renderer/src/features/projects/ProjectListPage.tsx')
  const dataPath = read('src/renderer/src/features/settings/DataPathPanel.tsx')
  const transferCard = read('src/renderer/src/features/settings/JsonTransferCard.tsx')
  const css = read('src/renderer/src/styles/components.css')
  const ipcIndex = read('src/main/ipc/index.ts')

  it('finance IPC được đăng ký', () => {
    expect(ipcIndex).toContain('registerFinanceIpc')
  })

  it('tab dự án không còn nút Nhập/Xuất và dialog nhập/xuất', () => {
    expect(projectList).not.toContain('Nhập JSON')
    expect(projectList).not.toContain('Xuất…')
    expect(projectList).not.toContain('ProjectImportDialog')
    expect(projectList).not.toContain('projects.export')
    expect(projectList).toContain('Thêm hạng mục')
  })

  it('Data Path có card Nhập/xuất JSON ở hàng dưới cạnh card Toàn quyền', () => {
    expect(dataPath).toContain('JsonTransferCard')
    expect(dataPath).not.toContain('settings-data-side')
    expect(dataPath).toContain('settings-data-path-card')
    expect(dataPath).toContain('Toàn quyền sửa dữ liệu')
  })

  it('card có nút ? hướng dẫn và hai nút Nhập/Xuất JSON…', () => {
    expect(transferCard).toContain('aria-label="Hướng dẫn JSON"')
    expect(transferCard).toContain('Nhập JSON…')
    expect(transferCard).toContain('Xuất JSON…')
    expect(transferCard).toContain('Nhập / xuất JSON')
  })

  it('CSS Data Path: card Thư mục dữ liệu full-width, hàng dưới hai card ở ≥1100px', () => {
    expect(css).not.toContain('.settings-data-side')
    expect(css).toContain('.settings-panel--data > .stack > .settings-data-path-card')
    expect(css).toContain('grid-column: 1 / -1')
  })
})
