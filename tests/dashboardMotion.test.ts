import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  BAR_DURATION_MS,
  BAR_REVEAL_MS,
  BAR_STAGGER_MS,
  DONUT_COUNT_MS,
  DONUT_SEGMENT_MS,
  DONUT_STEP_MS,
  GOAL_DELAY_MS,
  GOAL_DURATION_MS,
  easeOutCubic,
  shouldResize
} from '../src/renderer/src/features/dashboard/dashboardMotion'
import { computePulseRect } from '../src/shared/revenueChart'

const read = (relative: string): string =>
  readFileSync(join(resolve(__dirname, '..'), relative), 'utf8').replace(/\r\n/g, '\n')

describe('easeOutCubic', () => {
  it('0 → 0, 1 → 1 và kẹp ngoài khoảng', () => {
    expect(easeOutCubic(0)).toBe(0)
    expect(easeOutCubic(1)).toBe(1)
    expect(easeOutCubic(-0.5)).toBe(0)
    expect(easeOutCubic(1.5)).toBe(1)
  })

  it('đơn điệu tăng trong khoảng', () => {
    const points = [0, 0.25, 0.5, 0.75, 1].map(easeOutCubic)
    for (let i = 1; i < points.length; i++) {
      expect(points[i]).toBeGreaterThan(points[i - 1] as number)
    }
    expect(easeOutCubic(0.5)).toBeCloseTo(0.875, 5)
  })
})

describe('hằng số thời gian', () => {
  it('đúng giá trị đã chốt', () => {
    expect(BAR_DURATION_MS).toBe(600)
    expect(BAR_STAGGER_MS).toBe(45)
    expect(BAR_REVEAL_MS).toBe(700)
    expect(DONUT_SEGMENT_MS).toBe(600)
    expect(DONUT_STEP_MS).toBe(200)
    expect(GOAL_DURATION_MS).toBe(700)
    expect(GOAL_DELAY_MS).toBe(100)
    expect(DONUT_COUNT_MS).toBe(1000)
  })
})

describe('shouldResize', () => {
  it('chưa bao giờ đo: chỉ resize khi đã có kích thước thật', () => {
    expect(shouldResize(null, { width: 0, height: 0 })).toBe(false)
    expect(shouldResize(null, { width: 800, height: 200 })).toBe(true)
  })

  it('kích thước không đổi: không resize; đổi một chiều: resize', () => {
    expect(shouldResize({ width: 800, height: 200 }, { width: 800, height: 200 })).toBe(false)
    expect(shouldResize({ width: 800, height: 200 }, { width: 801, height: 200 })).toBe(true)
    expect(shouldResize({ width: 800, height: 200 }, { width: 800, height: 201 })).toBe(true)
  })
})

describe('computePulseRect (dự phòng khung cột)', () => {
  it('một tuần: bề rộng bị trần 40px, nằm giữa ô', () => {
    expect(computePulseRect({ centerX: 100, bandWidth: 120, topY: 40, baseY: 190, value: 50 })).toEqual({
      left: 80,
      top: 40,
      width: 40,
      height: 150
    })
  })

  it('nhiều tuần: ô hẹp thì bề rộng theo bandWidth / 1.2', () => {
    const rect = computePulseRect({ centerX: 60, bandWidth: 24, topY: 100, baseY: 190, value: 10 })
    expect(rect?.width).toBeCloseTo(20, 5)
    expect(rect?.left).toBeCloseTo(50, 5)
    expect(rect).toMatchObject({ top: 100, height: 90 })
  })

  it('giá trị 0 / không hợp lệ trả null', () => {
    expect(computePulseRect({ centerX: 10, bandWidth: 80, topY: 10, baseY: 90, value: 0 })).toBeNull()
    expect(computePulseRect({ centerX: 10, bandWidth: 0, topY: 10, baseY: 90, value: 5 })).toBeNull()
    expect(computePulseRect({ centerX: 10, bandWidth: 80, topY: 90, baseY: 90, value: 5 })).toBeNull()
    expect(computePulseRect({ centerX: Number.NaN, bandWidth: 80, topY: 10, baseY: 90, value: 5 })).toBeNull()
  })
})

describe('playKey và ranh giới file (đọc source)', () => {
  const dashboard = read('src/renderer/src/features/dashboard/DashboardPage.tsx')
  const revenuePage = read('src/renderer/src/features/revenue/RevenuePage.tsx')
  const components = read('src/renderer/src/styles/components.css')
  const motion = read('src/renderer/src/styles/motion.css')

  it('3 khối animation đều nhận key={playKey} và handleRefresh tăng playKey', () => {
    expect(dashboard.match(/key=\{playKey\}/g)?.length).toBe(3)
    const refresh = dashboard.slice(dashboard.indexOf('async function handleRefresh'))
    expect(refresh).toContain('setPlayKey((key) => key + 1)')
  })

  it('setPlayKey KHÔNG xuất hiện trong load()/focus/interval', () => {
    const loadPart = dashboard.slice(dashboard.indexOf('const load ='), dashboard.indexOf('async function handleRefresh'))
    expect(loadPart).not.toContain('setPlayKey')
    expect(loadPart).not.toContain('playKey')
  })

  it('CSS mới nằm ở components.css, motion.css không chứa dashboard-', () => {
    expect(motion).not.toContain('dashboard-')
    expect(components).toContain('Dashboard intro animation (v0.3.3)')
  })

  it('mask reveal: CSS có @property/keyframes và class nằm trong reduced-motion', () => {
    const introStart = components.indexOf('Dashboard intro animation (v0.3.3)')
    const intro = components.slice(introStart, components.indexOf('@media (prefers-reduced-motion: reduce)', introStart))
    expect(intro).toContain('@property --dashboard-reveal')
    expect(intro).toContain('@keyframes dashboard-bar-reveal')
    expect(intro).toContain('.revenue-chart--intro')
    const reducedStart = components.indexOf('@media (prefers-reduced-motion: reduce)', introStart)
    const reduced = components.slice(reducedStart, components.indexOf('.activity-card', reducedStart))
    expect(reduced).toContain('.revenue-chart--intro')
    expect(reduced).toContain('mask-image: none')
  })

  it('RevenueBarChart điều khiển mask bằng state (không classList) và gỡ bằng onAnimationEnd', () => {
    const chart = read('src/renderer/src/features/dashboard/RevenueBarChart.tsx')
    expect(chart).toContain('revenue-chart--intro')
    expect(chart).toContain('introPlaying')
    expect(chart).toContain('onAnimationEnd')
    expect(chart).not.toContain('classList')
  })

  it('reduced-motion trong components.css tham chiếu cả 3 hiệu ứng', () => {
    const introStart = components.indexOf('Dashboard intro animation (v0.3.3)')
    expect(introStart).toBeGreaterThan(-1)
    const reducedStart = components.indexOf('@media (prefers-reduced-motion: reduce)', introStart)
    expect(reducedStart).toBeGreaterThan(introStart)
    const reduced = components.slice(reducedStart, components.indexOf('.activity-card', reducedStart))
    expect(reduced).toContain('.revenue-donut__segment--animated')
    expect(reduced).toContain('.revenue-target-progress--animated .revenue-target-progress__fill')
    expect(reduced).toContain('.revenue-chart__pulse')
    expect(reduced).toContain('animation: none')
  })

  it('tab Doanh thu không có animation tiến độ mới', () => {
    expect(revenuePage).not.toContain('revenue-target-progress--animated')
  })
})
