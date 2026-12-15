import { useEffect, useRef, useState } from 'react'
import { BarChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import * as echarts from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { formatUsd } from '@shared/format'
import { buildRevenueChartOption, dayMonthLabel } from '@shared/revenueChart'
import type { RevenueChartColors } from '@shared/revenueChart'
import type { DashboardSummary } from '@shared/types'

echarts.use([BarChart, GridComponent, TooltipComponent, CanvasRenderer])

/** Canvas không hiểu var() nên phải đọc giá trị thật của biến CSS. */
function readColors(element: HTMLElement): RevenueChartColors {
  const style = getComputedStyle(element)
  const read = (name: string): string => style.getPropertyValue(name).trim()
  return {
    primary: read('--color-primary'),
    text: read('--color-text'),
    muted: read('--color-muted'),
    border: read('--color-border-strong'),
    surface: read('--color-surface'),
    font: style.fontFamily
  }
}

/** Tăng mỗi khi theme hoặc font đổi để biểu đồ đọc lại màu. */
function useAppearanceVersion(): number {
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const bump = (): void => setVersion((current) => current + 1)
    const observer = new MutationObserver(bump)
    observer.observe(document.documentElement, { attributes: true })
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener('change', bump)
    return () => {
      observer.disconnect()
      media.removeEventListener('change', bump)
    }
  }, [])
  return version
}

export function RevenueBarChart({
  weeks,
  onSelectWeek
}: {
  weeks: DashboardSummary['weeks']
  /** Có giá trị khi đang bật toàn quyền sửa dữ liệu. */
  onSelectWeek?: (weekStart: string) => void
}): React.JSX.Element {
  const hostRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<echarts.ECharts | null>(null)
  const weeksRef = useRef(weeks)
  const selectRef = useRef(onSelectWeek)
  weeksRef.current = weeks
  selectRef.current = onSelectWeek
  const appearance = useAppearanceVersion()
  // Chỉ vẽ lại khi số thật sự đổi, tránh chạy lại animation sau mỗi lần tự tải.
  const signature = weeks.map((week) => `${week.weekStart}:${week.totalUsd}`).join('|')

  useEffect(() => {
    const host = hostRef.current
    if (!host) {
      return
    }
    const chart = echarts.init(host)
    chartRef.current = chart
    // Bắt click trên cả ô của tuần, kể cả tuần bằng 0 không có cột.
    chart.getZr().on('click', (event) => {
      const [index] = chart.convertFromPixel({ gridIndex: 0 }, [event.offsetX, event.offsetY])
      const week = weeksRef.current[Math.round(index)]
      if (week) {
        selectRef.current?.(week.weekStart)
      }
    })
    const observer = new ResizeObserver(() => chart.resize())
    observer.observe(host)
    return () => {
      observer.disconnect()
      chart.dispose()
      chartRef.current = null
    }
  }, [])

  useEffect(() => {
    const host = hostRef.current
    if (host && chartRef.current) {
      chartRef.current.setOption(buildRevenueChartOption(weeksRef.current, readColors(host), formatUsd))
    }
  }, [signature, appearance])

  const current = weeks[weeks.length - 1]
  const summary = `Biểu đồ doanh thu theo tuần. Tuần hiện tại đang diễn ra với doanh thu ${formatUsd(
    current?.totalUsd ?? 0,
    true
  )}.`

  return (
    <div className="revenue-chart-wrap">
      <div ref={hostRef} className="revenue-chart" role="img" aria-label={summary} />
      {/* Chỗ này luôn chiếm chiều cao cố định (CSS) kể cả khi tắt toàn quyền:
          vùng biểu đồ không thay đổi kích thước khi bật/tắt chế độ sửa. */}
      <div
        className="row revenue-chart__edit-row"
        aria-label={onSelectWeek ? 'Chọn tuần để sửa' : undefined}
        aria-hidden={onSelectWeek ? undefined : true}
      >
        {onSelectWeek
          ? weeks.map((week) => (
              <button
                key={week.weekStart}
                type="button"
                className="revenue-chart__edit-button"
                title={`Sửa tuần ${dayMonthLabel(week.weekStart)}`}
                onClick={() => onSelectWeek(week.weekStart)}
              >
                ✎ {dayMonthLabel(week.weekStart)}
              </button>
            ))
          : null}
      </div>
      <table className="visually-hidden">
        <thead>
          <tr>
            <th>Tuần bắt đầu</th>
            <th>Doanh thu</th>
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week.weekStart}>
              <td>
                {dayMonthLabel(week.weekStart)}
                {week.isCurrent ? ' (tuần hiện tại)' : ''}
              </td>
              <td>{formatUsd(week.totalUsd, true)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
