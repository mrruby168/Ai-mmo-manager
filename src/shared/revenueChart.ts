export interface RevenueChartWeekInput {
  weekStart: string
  totalUsd: number
}

export interface RevenueChartColors {
  primary: string
  text: string
  muted: string
  border: string
  surface: string
  font: string
}

export interface PulseRect {
  left: number
  top: number
  width: number
  height: number
}

/**
 * Dự phòng khung cột tuần hiện tại cho lớp phủ nhịp (pulse) khi không lấy được bố cục nội bộ của ECharts:
 * tâm cột (px), bề rộng một ô tuần (px), tọa độ đỉnh và đáy cột (px). Trả null khi giá trị không hợp lệ.
 */
export function computePulseRect(input: {
  centerX: number
  bandWidth: number
  topY: number
  baseY: number
  value: number
}): PulseRect | null {
  const { centerX, bandWidth, topY, baseY, value } = input
  if (!(value > 0) || !(bandWidth > 0) || !Number.isFinite(centerX) || !Number.isFinite(topY) || !Number.isFinite(baseY)) {
    return null
  }
  const height = baseY - topY
  if (!(height > 0)) {
    return null
  }
  const width = Math.min(40, bandWidth / 1.2)
  if (!(width > 0)) {
    return null
  }
  return { left: centerX - width / 2, top: topY, width, height }
}

/** Cỡ chữ (đơn vị viewBox) của tổng tiền trong lỗ donut: chuỗi dài từ 9 ký tự thì hạ một bậc. */
export function donutTotalFontSize(totalText: string): number {
  return Array.from(totalText).length >= 9 ? 10.5 : 15
}

export function dayMonthLabel(weekStart: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(weekStart) ? `${weekStart.slice(8, 10)}/${weekStart.slice(5, 7)}` : weekStart
}

export interface RevenueChartOptionFlags {
  /** Bật hiệu ứng cột mọc lúc khởi tạo (mặc định true). */
  animate?: boolean
  /** Hiện nhãn giá trị trên cột (mặc định true). */
  labelsVisible?: boolean
}

/** Option ECharts cho biểu đồ tuần (cũ → mới, phần tử cuối là tuần hiện tại). */
export function buildRevenueChartOption(
  weeks: ReadonlyArray<RevenueChartWeekInput>,
  colors: RevenueChartColors,
  formatMoney: (value: number, forceDecimals?: boolean) => string,
  options?: RevenueChartOptionFlags
) {
  const labels = weeks.map((week) => dayMonthLabel(week.weekStart))
  const currentIndex = weeks.length - 1
  const animate = options?.animate ?? true
  const labelsVisible = options?.labelsVisible ?? true
  return {
    textStyle: { fontFamily: colors.font },
    animation: animate,
    animationDuration: animate ? 800 : 300,
    animationEasing: 'quinticOut' as const,
    animationDelay: (idx: number) => idx * 60,
    animationDurationUpdate: 300,
    animationEasingUpdate: 'cubicOut' as const,
    animationDelayUpdate: 0,
    grid: { left: 8, right: 8, top: 24, bottom: 4, containLabel: true },
    tooltip: {
      trigger: 'axis' as const,
      backgroundColor: colors.surface,
      borderColor: colors.border,
      textStyle: { color: colors.text },
      formatter: (params: unknown) => {
        const index = (Array.isArray(params) ? params[0] : params) as { dataIndex: number }
        const week = weeks[index.dataIndex]
        if (!week) {
          return ''
        }
        const suffix = index.dataIndex === currentIndex ? ' (đang diễn ra)' : ''
        return `${labels[index.dataIndex]}: ${formatMoney(week.totalUsd, true)}${suffix}`
      }
    },
    xAxis: {
      type: 'category' as const,
      data: labels,
      axisTick: { show: false },
      axisLine: { lineStyle: { color: colors.border } },
      axisLabel: { color: colors.muted, interval: 0, fontSize: 11 }
    },
    yAxis: { type: 'value' as const, min: 0, show: false },
    series: [
      {
        type: 'bar' as const,
        barMaxWidth: 40,
        // Cột > 0 luôn nhìn thấy; tuần = 0 để null nên không có cột.
        barMinHeight: 3,
        data: weeks.map((week) => ({
          value: week.totalUsd > 0 ? week.totalUsd : null,
          itemStyle: { color: colors.primary, borderRadius: [3, 3, 0, 0] }
        })),
        label: {
          show: labelsVisible,
          position: 'top' as const,
          color: colors.text,
          fontSize: 11,
          fontWeight: 600,
          formatter: (params: { dataIndex: number }) => {
            const value = weeks[params.dataIndex]?.totalUsd ?? 0
            return value > 0 ? formatMoney(value) : ''
          }
        }
      }
    ]
  }
}
