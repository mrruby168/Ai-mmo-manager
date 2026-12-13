export interface RevenueChartWeekInput {
  weekStart: string
  totalUsd: number
}

export interface RevenueChartBar {
  x: number
  y: number
  width: number
  height: number
  value: number
  label: string
  ratio: number
  isCurrent: boolean
}

export const REVENUE_CHART_WIDTH = 720

/** Cỡ chữ (đơn vị viewBox) của tổng tiền trong lỗ donut: chuỗi dài từ 9 ký tự thì hạ một bậc. */
export function donutTotalFontSize(totalText: string): number {
  return Array.from(totalText).length >= 9 ? 10.5 : 15
}

/** Làm tròn trần trục lên mốc đẹp 1/2/2.5/5 × 10^n; max ≤ 0 hoặc không hữu hạn → 1. */
export function niceCeiling(max: number): number {
  if (!Number.isFinite(max) || max <= 0) {
    return 1
  }
  const exponent = Math.floor(Math.log10(max))
  const base = 10 ** exponent
  const fraction = max / base
  const niceFraction = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10
  return niceFraction * base
}

function dayMonthLabel(weekStart: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(weekStart) ? `${weekStart.slice(8, 10)}/${weekStart.slice(5, 7)}` : weekStart
}

/**
 * Tính hình học cột cho biểu đồ doanh thu tuần: các tuần đã chốt (cũ → mới) rồi tới tuần hiện tại.
 * `height` là chiều cao vùng cột; tỉ lệ tính theo trục đã làm tròn đẹp.
 */
export function buildChartBars(
  weeks: ReadonlyArray<RevenueChartWeekInput>,
  currentWeek: RevenueChartWeekInput,
  height = 180
): RevenueChartBar[] {
  const inputs = [...weeks.map((w) => ({ ...w, isCurrent: false })), { ...currentWeek, isCurrent: true }]
  const maxValue = inputs.reduce((max, w) => Math.max(max, w.totalUsd), 0)
  const axisMax = niceCeiling(maxValue)
  const slotWidth = REVENUE_CHART_WIDTH / inputs.length
  const barWidth = Math.min(40, slotWidth * 0.62)
  const chartHeight = Math.max(1, height)

  return inputs.map((week, index) => {
    const ratio = week.totalUsd > 0 ? Math.min(1, week.totalUsd / axisMax) : 0
    const barHeight = ratio * chartHeight
    return {
      x: index * slotWidth + (slotWidth - barWidth) / 2,
      y: chartHeight - barHeight,
      width: barWidth,
      height: barHeight,
      value: week.totalUsd,
      label: dayMonthLabel(week.weekStart),
      ratio,
      isCurrent: week.isCurrent
    }
  })
}
