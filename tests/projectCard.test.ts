import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (path: string): string =>
  readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n')

describe('ProjectCard (v0.2.0)', () => {
  const card = read('src/renderer/src/features/projects/ProjectCard.tsx')

  it('hiện logo, tên, link web, tiến trình và nút xem chi tiết', () => {
    expect(card).toContain('ProjectLogo')
    expect(card).toContain('text-clamp-2')
    expect(card).toContain('ExternalLink')
    expect(card).toContain('Tiến trình')
    expect(card).toContain('latestStep')
    expect(card).toContain('Chưa có bước nào')
    expect(card).toContain('Xem chi tiết')
  })

  it('không còn badge trạng thái/chi phí như hàng cũ', () => {
    expect(card).not.toContain('StatusBadge')
    expect(card).not.toContain('CostBadge')
    expect(card).not.toContain('project-row')
  })

  it('link web chặn nổi bọt để không mở chi tiết', () => {
    expect(card).toContain('stopPropagation')
  })

  it('ProjectListPage dùng lưới card thay hàng cũ', () => {
    const page = read('src/renderer/src/features/projects/ProjectListPage.tsx')
    expect(page).toContain('project-cards')
    expect(page).toContain('<ProjectCard')
    expect(page).not.toContain('<ProjectRow')
    expect(page).toContain("status: 'all'")
    expect(page).toContain("cost: 'all'")
    expect(page).toContain("deadline: 'all'")
  })
})
