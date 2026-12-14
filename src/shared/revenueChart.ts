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

/** Cỡ chữ (đơn vị viewBox) của tổng tiền trong lỗ donut: chuỗi dài từ 9 ký tự thì hạ một bậc. */
export function donutTotalFontSize(totalText: string): number {
  return Array.from(totalText).length >= 9 ? 10.5 : 15
}

export function dayMonthLabel(weekStart: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(weekStart) ? `${weekStart.slice(8, 10)}/${weekStart.slice(5, 7)}` : weekStart
}

/** Option ECharts cho biểu đồ tuần (cũ → mới, phần tử cuối là tuần hiện tại). */
export function buildRevenueChartOption(
  weeks: ReadonlyArray<RevenueChartWeekInput>,
  colors: RevenueChartColors,
  formatMoney: (value: number, forceDecimals?: boolean) => string
) {
  const labels = weeks.map((week) => dayMonthLabel(week.weekStart))
  const currentIndex = weeks.length - 1
  return {
    textStyle: { fontFamily: colors.font },
    animationDuration: 300,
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
        data: weeks.map((week, index) => ({
          value: week.totalUsd > 0 ? week.totalUsd : null,
          itemStyle: { color: colors.primary, opacity: index === currentIndex ? 0.45 : 1, borderRadius: [3, 3, 0, 0] }
        })),
        label: {
          show: true,
          position: 'top' as const,
          color: colors.text,
          fontSize: 11,
          fontWeight: 600,
          formatter: (params: { dataIndex: number }) => {
            const value = weeks[params.dataIndex]?.totalUsd ?? 0
            return value > 0 ? formatMoney(value) : ''
          }
        },
        markArea: {
          silent: true,
          itemStyle: { color: colors.primary, opacity: 0.07 },
          data: weeks.length > 0 ? [[{ xAxis: labels[currentIndex] }, { xAxis: labels[currentIndex] }]] : []
        }
      }
    ]
  }
}
