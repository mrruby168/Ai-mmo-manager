import { describe, expect, it } from 'vitest'
import { buildChartBars, niceCeiling } from '../src/shared/revenueChart'

const week = (weekStart: string, totalUsd: number) => ({ weekStart, totalUsd })

describe('buildChartBars (v0.2.0)', () => {
  it('không có tuần đã chốt: chỉ một cột tuần hiện tại bằng 0', () => {
    const bars = buildChartBars([], week('2026-11-16', 0), 180)
    expect(bars).toHaveLength(1)
    expect(bars[0]).toMatchObject({ value: 0, ratio: 0, height: 0, isCurrent: true, label: '16/11' })
  })

  it('một tuần đã chốt + tuần hiện tại: tỉ lệ theo trục làm tròn đẹp', () => {
    const bars = buildChartBars([week('2026-11-09', 50)], week('2026-11-16', 100), 180)
    expect(bars).toHaveLength(2)
    expect(bars[0]?.ratio).toBeCloseTo(0.5)
    expect(bars[1]?.ratio).toBe(1)
    expect(bars[1]?.isCurrent).toBe(true)
    expect(bars[0]!.x).toBeLessThan(bars[1]!.x)
    expect(bars[0]!.y + bars[0]!.height).toBe(180)
  })

  it('max = 0 ở mọi tuần: mọi cột đều phẳng', () => {
    const bars = buildChartBars([week('2026-11-02', 0), week('2026-11-09', 0)], week('2026-11-16', 0), 120)
    expect(bars.every((bar) => bar.ratio === 0 && bar.height === 0)).toBe(true)
  })

  it('số rất lớn: tỉ lệ vẫn nằm trong [0, 1] theo trục tròn đẹp', () => {
    const bars = buildChartBars([week('2026-11-09', 3_700_000_000)], week('2026-11-16', 1_000_000_000), 180)
    expect(bars[0]?.ratio).toBeCloseTo(0.74)
    expect(bars[1]?.ratio).toBeCloseTo(0.2)
    expect(bars.every((bar) => bar.ratio >= 0 && bar.ratio <= 1)).toBe(true)
  })

  it('nhãn là ngày/tháng của thứ Hai đầu tuần', () => {
    const bars = buildChartBars([week('2026-12-28', 10)], week('2027-01-04', 10))
    expect(bars.map((bar) => bar.label)).toEqual(['28/12', '04/01'])
  })
})

describe('niceCeiling', () => {
  it('làm tròn lên mốc 1/2/2.5/5 × 10^n', () => {
    expect(niceCeiling(0)).toBe(1)
    expect(niceCeiling(-5)).toBe(1)
    expect(niceCeiling(1)).toBe(1)
    expect(niceCeiling(7)).toBe(10)
    expect(niceCeiling(250)).toBe(250)
    expect(niceCeiling(251)).toBe(500)
    expect(niceCeiling(3.7e9)).toBe(5e9)
  })
})
