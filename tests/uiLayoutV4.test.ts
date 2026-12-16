import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(__dirname, '..')
const SRC = join(ROOT, 'src', 'renderer', 'src')
const COMPONENTS = join(SRC, 'styles', 'components.css')
const BASE_CSS = join(SRC, 'styles', 'base.css')
const TOKENS = join(SRC, 'styles', 'tokens.css')
const PROJECT_CARD = join(SRC, 'features', 'projects', 'ProjectCard.tsx')
const PROJECT_DETAIL = join(SRC, 'features', 'projects', 'ProjectDetailPage.tsx')
const REVENUE_PAGE = join(SRC, 'features', 'revenue', 'RevenuePage.tsx')
const REVENUE_DETAIL_PAGE = join(SRC, 'features', 'revenue', 'RevenueProjectDetailPage.tsx')
const PROJECT_HEADER = join(SRC, 'features', 'projects', 'ProjectHeader.tsx')
const DASHBOARD_PAGE = join(SRC, 'features', 'dashboard', 'DashboardPage.tsx')
const SETTINGS_PAGE = join(SRC, 'features', 'settings', 'SettingsPage.tsx')
const CHAT_PANEL = join(SRC, 'features', 'chat', 'ChatPanel.tsx')

// CI checkouts may use CRLF; normalize so multi-line assertions stay stable.
const readSource = (path: string): string => readFileSync(path, 'utf8').replace(/\r\n/g, '\n')

const css = readSource(COMPONENTS)

/** Bỏ khối @media để chỉ xét rule gốc. */
const baseCss = css.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/gu, '')

describe('U3 (v0.2.0): lưới card hạng mục không ẩn dữ liệu khi cửa sổ hẹp', () => {
  const card = readSource(PROJECT_CARD)

  it('lưới card dùng auto-fill minmax(280px, 1fr)', () => {
    expect(baseCss).toMatch(/\.project-cards\s*\{[^}]*display:\s*grid/)
    expect(baseCss).toMatch(/\.project-cards\s*\{[^}]*repeat\(auto-fill, minmax\(280px, 1fr\)\)/)
    expect(baseCss).toMatch(/\.project-card\s*\{[^}]*cursor:\s*pointer/)
  })

  it('card hiện logo, tên, link web và bước mới nhất', () => {
    expect(card).toContain('ProjectLogo')
    expect(card).toContain('project-card__name text-clamp-2')
    expect(card).toContain('ExternalLink')
    expect(card).toContain('Tiến trình')
    expect(card).toContain('latestStep')
    expect(card).toContain('Chưa có bước nào')
    expect(card).toContain('Xem chi tiết')
  })

  it('tên và tiến trình tối đa 2 dòng', () => {
    expect(card).toContain('text-clamp-2')
    expect(baseCss).toMatch(/\.project-card__progress p\s*\{[^}]*overflow-wrap:\s*anywhere/)
  })
})

describe('U4: Project Detail chia vùng và cuộn nội dung dài', () => {
  const detail = readSource(PROJECT_DETAIL)

  it('chi tiết đúng 3 card (đợt D): nền tảng, ghi chú, các bước; hết Doanh thu/Thông tin khác', () => {
    expect(detail).toContain('project-detail-layout')
    const platform = detail.indexOf('Thông tin nền tảng')
    const notes = detail.indexOf('<h2>Ghi chú</h2>')
    expect(platform).toBeGreaterThan(-1)
    expect(notes).toBeGreaterThan(platform)
    expect(detail).not.toContain('<h2>Doanh thu</h2>')
    expect(detail).not.toContain('Thông tin khác')
    expect(detail).toContain('StepList')
    expect(detail).toContain('<ProjectHeader')
    expect(baseCss).toMatch(/\.project-detail-layout\s*\{[^}]*display:\s*grid/)
  })

  it('nhiệm vụ và ghi chú cuộn riêng, URL dài xuống dòng', () => {
    expect(baseCss).toMatch(/\.project-detail__text\s*\{[^}]*max-height:\s*18rem/)
    expect(baseCss).toMatch(/\.project-detail__text\s*\{[^}]*overflow-y:\s*auto/)
    expect(baseCss).toMatch(/\.project-detail__text\s*\{[^}]*overflow-wrap:\s*anywhere/)
    expect(baseCss).toMatch(/\.project-detail__notes-input\s*\{[^}]*max-height:\s*18rem/)
  })

  it('trang chi tiết không còn ô nhập doanh thu hay chọn trạng thái (đợt D)', () => {
    expect(detail).not.toContain('Lưu doanh thu')
    expect(detail).not.toContain('revenueDraft')
    expect(detail).not.toContain('aria-label="Trạng thái hạng mục"')
  })
})

describe('U5 (v0.2.0): trang Doanh thu tuần và Dashboard', () => {
  const page = readSource(REVENUE_PAGE)
  const dashboard = readSource(DASHBOARD_PAGE)

  it('bảng doanh thu chỉ còn 2 cột Tên | Doanh thu tuần (đợt D)', () => {
    expect(page).toContain('<th>Tên</th>')
    expect(page).toContain('<th>Doanh thu tuần</th>')
    expect(page).not.toContain('<th>Tổng</th>')
    expect(page.match(/<th>/g)?.length).toBe(2)
    expect(page).not.toContain('cumulativeUsd')
    expect(page).toContain('window.api.revenueWeeks.get')
  })

  it('đợt D: mặc định hiện cả hạng mục 0, cắt tên 18 ký tự, mở chi tiết ngày, panel mục tiêu tuần', () => {
    expect(page).toContain('const [includeZero, setIncludeZero] = useState(true)')
    expect(page).toContain('Array.from(name)')
    expect(page).toContain('slice(0, 17)')
    expect(page).toContain('openRevenueProject(row.projectId, view.weekStart)')
    expect(page).toContain('revenue-week-row__amount--positive')
    expect(page).toContain('Mục tiêu doanh thu tuần')
    expect(page).toContain('window.api.revenueWeeks.setWeekTarget')
    expect(baseCss).toContain('--money-positive')
    expect(baseCss).toMatch(/\.revenue-layout\s*\{[^}]*grid-template-columns/)
  })

  it('có chuyển tuần, chip Tuần này, công tắc hạng mục bằng 0 và trạng thái trống', () => {
    expect(page).toContain('Tuần này')
    expect(page).toContain('Hiện cả hạng mục bằng 0')
    expect(page).toContain('Chưa có doanh thu trong tuần này')
    expect(page).toContain('aria-label="Tuần trước"')
    expect(page).toContain('aria-label="Tuần sau"')
  })

  it('khung danh sách doanh thu cuộn riêng như trang dự án', () => {
    expect(baseCss).toMatch(/\.revenue-page__list\s*\{[^}]*overflow-y:\s*auto/)
    expect(page).toContain('revenue-page__list')
  })

  it('đợt D: header trang doanh thu ẩn nút logo (showLogoActions mặc định bật cho 3 tab còn lại)', () => {
    const header = readSource(PROJECT_HEADER)
    const revenueDetail = readSource(REVENUE_DETAIL_PAGE)
    expect(header).toContain('showLogoActions = true')
    expect(header).toContain('Đổi logo')
    expect(header).toContain('Làm mới logo')
    expect(revenueDetail).toContain('showLogoActions={false}')
  })

  it('Dashboard (đợt D) có 3 card số, biểu đồ tuần, donut tỷ trọng và lịch sử hoạt động; hết target cũ', () => {
    expect(dashboard).toContain('Doanh thu hôm nay')
    expect(dashboard).toContain('Doanh thu tuần này')
    expect(dashboard).toContain('<span className="muted">Tiến độ mục tiêu tuần</span>')
    expect(dashboard).toContain('Doanh thu theo tuần')
    expect(dashboard).toContain('Doanh thu 8 tuần gần nhất')
    expect(dashboard).toContain('Tỉ trọng thu nhập')
    expect(dashboard).not.toContain('Tỷ trọng thu nhập 3 mảng')
    expect(dashboard).not.toContain('Phân bổ doanh thu theo mảng chính')
    expect(dashboard).toContain('RevenueBarChart')
    expect(dashboard).toContain('CategoryDonut')
    expect(dashboard).toContain('ActivityHistoryCard')
    expect(dashboard).not.toContain('Target quan trọng')
    expect(dashboard).not.toContain('Thêm mục tiêu')
    expect(baseCss).toMatch(/\.revenue-chart\s*\{[^}]*min-height/)
    expect(baseCss).toMatch(/\.activity-list\s*\{[^}]*overflow-y:\s*auto/)
  })

  it('donut (đợt fix): rộng min(10rem, 42%) / ≤1200px min(8.5rem, 44%), legend không còn cột tiền', () => {
    expect(baseCss).toContain('width: min(10rem, 42%)')
    expect(css).toContain('width: min(8.5rem, 44%)')
    expect(baseCss).not.toContain('.revenue-donut__legend-amount')
  })

  it('chính tả tiêu đề: "Tỉ" là ký tự dựng sẵn U+1EC9', () => {
    const idx = dashboard.indexOf('Tỉ trọng thu nhập')
    expect(idx).toBeGreaterThan(-1)
    expect(dashboard.codePointAt(idx + 1)).toBe(0x1ec9)
    expect(dashboard[idx + 2]).toBe(' ')
  })

  it('layout Dashboard một grid: chart span 2, donut span 1, lịch sử span 2 + lịch span 1', () => {
    expect(baseCss).toMatch(/\.dashboard-grid\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/)
    expect(baseCss).toMatch(/\.dashboard-chart-card\s*\{[^}]*grid-column:\s*span 2/)
    expect(baseCss).toMatch(/\.dashboard-donut-card\s*\{[^}]*grid-column:\s*span 1/)
    expect(baseCss).toMatch(/\.dashboard-history-card\s*\{[^}]*grid-column:\s*span 2/)
    expect(baseCss).toMatch(/\.dashboard-calendar-card\s*\{[^}]*grid-column:\s*span 1/)
    expect(baseCss).not.toMatch(/\.dashboard-chart-card\s*\{[^}]*overflow/)
    expect(baseCss).not.toMatch(/\.dashboard-donut-card\s*\{[^}]*overflow/)
    expect(baseCss).not.toMatch(/\.dashboard-page\s*\{[^}]*overflow-y:\s*auto/)
    expect(baseCss).toMatch(/\.activity-add-btn\s*\{[^}]*white-space:\s*nowrap/)
    expect(baseCss).toMatch(/\.activity-add-btn\s*\{[^}]*flex-shrink:\s*0/)
  })
})

describe('U6: Settings tab một hàng và nội dung 2 cột', () => {
  const page = readSource(SETTINGS_PAGE)

  it('giữ đúng 5 tab, không còn tab cập nhật', () => {
    expect(page.match(/id: '/g)?.length).toBe(5)
    expect(page).toContain("label: 'Model Configuration'")
    expect(page).not.toContain('Cập nhật ứng dụng')
  })

  it('tab không xuống hàng, cuộn ngang khi hẹp', () => {
    expect(baseCss).toMatch(/\.settings-tabs\s*\{[^}]*overflow-x:\s*auto/)
    expect(baseCss).toMatch(/\.settings-tabs \.segmented\s*\{[^}]*flex-wrap:\s*nowrap/)
    expect(baseCss).toMatch(/\.settings-tabs \.segmented__item\s*\{[^}]*white-space:\s*nowrap/)
  })

  it('nội dung 2 cột khi ≥1100px, Model Configuration full chiều rộng', () => {
    expect(page).toContain('settings-panel--${section}')
    expect(css).toMatch(/@media \(min-width: 1100px\)[\s\S]*?\.settings-panel > \.stack\s*\{[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/)
    expect(css).toMatch(/\.settings-panel--models > \.stack\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)/)
  })

})

describe('U7: Chat, Sidebar và Dialog', () => {
  const chat = readSource(CHAT_PANEL)

  it('Chat giữ 84vh, vùng tin nhắn cuộn riêng, thanh nhập ở cuối', () => {
    expect(baseCss).toMatch(/\.chat-panel\s*\{[^}]*height:\s*84vh/)
    expect(baseCss).toMatch(/\.chat-messages\s*\{[^}]*overflow-y:\s*auto/)
    expect(baseCss).toMatch(/\.chat-composer\s*\{[^}]*flex:\s*0 0 auto/)
  })

  it('Chat chỉ đọc (đợt D): không còn thẻ PendingAction, có form Tra cứu', () => {
    expect(chat).not.toContain('PendingActionCard')
    expect(chat).not.toContain('pending-action__buttons')
    expect(chat).toContain('Check doanh thu hôm nay')
    expect(chat).toContain('Vấn đề tra cứu:')
    expect(chat).toContain('Gửi tra cứu')
  })

  it('Sidebar active rõ hơn nhưng vẫn 48px và icon 20px', () => {
    expect(baseCss).toMatch(/\.sidebar__item\s*\{[^}]*height:\s*3rem/)
    expect(baseCss).toMatch(/\.sidebar__icon\s*\{[^}]*width:\s*1\.25rem/)
    expect(baseCss).toMatch(/\.sidebar__item--active\s*\{[^}]*background:\s*var\(--color-primary-soft\)/)
  })

  it('Dialog giữ header/footer cố định, thân cuộn', () => {
    expect(baseCss).toMatch(/\.modal\s*\{[^}]*width:\s*min\(44rem, 100%\)/)
    expect(baseCss).toMatch(/\.modal__header\s*\{[^}]*flex:\s*0 0 auto/)
    expect(baseCss).toMatch(/\.modal__footer\s*\{[^}]*flex:\s*0 0 auto/)
    expect(baseCss).toMatch(/\.modal__body\s*\{[^}]*min-height:\s*0/)
  })
})

describe('U8: khoá overflow và giữ bảng màu nút', () => {
  const base = readSource(BASE_CSS)
  const tokens = readSource(TOKENS)

  it('card và khối lớn không tràn khung', () => {
    expect(baseCss).toMatch(/\.card,\s*\.summary-card,[\s\S]*?\.chat-panel\s*\{[^}]*min-width:\s*0/)
    expect(baseCss).toMatch(/\.card,[\s\S]*?\.chat-panel\s*\{[^}]*min-height:\s*0/)
  })

  it('tên/URL/nhãn dài tự xuống dòng', () => {
    expect(baseCss).toMatch(/\.definition-list dd[\s\S]*?overflow-wrap:\s*anywhere/)
  })

  it('giữ text-clamp-2 và primary #5b8def', () => {
    expect(base).toMatch(/\.text-clamp-2\s*\{/)
    expect(tokens).toContain('--color-primary: #5b8def')
  })

  it('chỉ Primary nổi bật, danger là nút đỏ', () => {
    expect(baseCss).toMatch(/\.btn--primary\s*\{[^}]*background:\s*var\(--color-primary\)/)
    expect(baseCss).toMatch(/\.btn--secondary\s*\{[^}]*background:\s*transparent/)
    expect(baseCss).toMatch(/\.btn--danger\s*\{[^}]*background:\s*var\(--color-danger-solid\)/)
  })
})
