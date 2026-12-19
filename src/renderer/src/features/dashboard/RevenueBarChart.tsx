import { useEffect, useRef, useState } from 'react'
import { BarChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import * as echarts from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { formatUsd } from '@shared/format'
import { buildRevenueChartOption, computePulseRect, dayMonthLabel } from '@shared/revenueChart'
import type { PulseRect, RevenueChartColors } from '@shared/revenueChart'
import type { DashboardSummary } from '@shared/types'
import { BAR_REVEAL_MS, shouldResize, usePrefersReducedMotion } from './dashboardMotion'
import type { SizeSnapshot } from './dashboardMotion'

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
  onSelectWeek,
  animate = true
}: {
  weeks: DashboardSummary['weeks']
  /** Có giá trị khi đang bật toàn quyền sửa dữ liệu. */
  onSelectWeek?: (weekStart: string) => void
  /** Tắt khi không có tuần nào có doanh thu để khỏi chạy hiệu ứng mọc trên biểu đồ trống. */
  animate?: boolean
}): React.JSX.Element {
  const hostRef = useRef<HTMLDivElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<echarts.ECharts | null>(null)
  const weeksRef = useRef(weeks)
  const selectRef = useRef(onSelectWeek)
  weeksRef.current = weeks
  selectRef.current = onSelectWeek
  const reduced = usePrefersReducedMotion()
  const animateEffective = animate && !reduced
  // Nhãn chỉ hiện sau khi cột mọc xong; khởi tạo hiện ngay khi không chạy hiệu ứng mọc.
  const labelsVisibleRef = useRef(!animateEffective)
  const finishedRef = useRef(!animateEffective)
  const hasSetInitialOptionRef = useRef(false)
  const lastSizeRef = useRef<SizeSnapshot | null>(null)
  const lastResizedSizeRef = useRef<SizeSnapshot | null>(null)
  const [pulseRect, setPulseRect] = useState<PulseRect | null>(null)
  const [introPlaying, setIntroPlaying] = useState(animateEffective)
  const appearance = useAppearanceVersion()
  // Chỉ vẽ lại khi số thật sự đổi, tránh chạy lại animation sau mỗi lần tự tải.
  const signature = weeks.map((week) => `${week.weekStart}:${week.totalUsd}`).join('|')

  /** Tính khung cột tuần hiện tại (phần tử cuối) rồi cộng offset của host so với wrap. Không đoán khi thất bại. */
  const computeCurrentPulse = (): PulseRect | null => {
    const chart = chartRef.current
    const host = hostRef.current
    const wrap = wrapRef.current
    if (!chart || !host || !wrap) {
      return null
    }
    const list = weeksRef.current
    const index = list.length - 1
    const current = list[index]
    if (!current || !(current.totalUsd > 0)) {
      return null
    }
    const offsetX = host.offsetLeft - wrap.offsetLeft
    const offsetY = host.offsetTop - wrap.offsetTop
    try {
      // Ưu tiên bố cục nội bộ chính xác của ECharts.
      const chartAny = chart as unknown as {
        getModel: () => {
          getSeriesByIndex: (i: number) => {
            getData: () => { getItemLayout: (i: number) => { x: number; y: number; width: number; height: number } | undefined }
          }
        }
      }
      const layout = chartAny.getModel().getSeriesByIndex(0).getData().getItemLayout(index)
      if (layout && Number.isFinite(layout.x) && Number.isFinite(layout.y) && layout.width > 0 && layout.height > 0) {
        return {
          left: offsetX + layout.x,
          top: offsetY + layout.y,
          width: layout.width,
          height: layout.height
        }
      }
    } catch {
      // Rơi xuống cách dự phòng bằng convertToPixel bên dưới.
    }
    try {
      const top = chart.convertToPixel({ xAxisIndex: 0, yAxisIndex: 0 }, [index, current.totalUsd]) as [number, number]
      const base = chart.convertToPixel({ xAxisIndex: 0, yAxisIndex: 0 }, [index, 0]) as [number, number]
      const hostWidth = host.clientWidth
      if (hostWidth > 0 && Number.isFinite(top[0]) && Number.isFinite(top[1]) && Number.isFinite(base[1])) {
        const rect = computePulseRect({
          centerX: top[0],
          bandWidth: hostWidth / list.length,
          topY: top[1],
          baseY: base[1],
          value: current.totalUsd
        })
        if (rect) {
          return { left: offsetX + rect.left, top: offsetY + rect.top, width: rect.width, height: rect.height }
        }
      }
    } catch {
      return null
    }
    return null
  }

  useEffect(() => {
    const host = hostRef.current
    if (!host) {
      return
    }
    const chart = echarts.init(host)
    chartRef.current = chart
    lastResizedSizeRef.current = { width: host.clientWidth, height: host.clientHeight }
    // Bắt click trên cả ô của tuần, kể cả tuần bằng 0 không có cột.
    chart.getZr().on('click', (event) => {
      const [index] = chart.convertFromPixel({ gridIndex: 0 }, [event.offsetX, event.offsetY])
      const week = weeksRef.current[Math.round(index)]
      if (week) {
        selectRef.current?.(week.weekStart)
      }
    })
    // Khi hiệu ứng mọc kết thúc: hiện nhãn và tính vị trí pulse. Timeout dự phòng nếu 'finished' không bắn.
    let fallback = 0
    const completeIntro = (): void => {
      if (finishedRef.current) {
        return
      }
      finishedRef.current = true
      labelsVisibleRef.current = true
      chart.off('finished', completeIntro)
      window.clearTimeout(fallback)
      // Resize bù: trong lúc intro chạy, resize bị hoãn nên cửa sổ kéo giãn đúng lúc đó
      // có thể làm biểu đồ sai kích thước; đo lại host và resize ngay khi animation xong.
      const hostNow = hostRef.current
      if (hostNow) {
        const currentSize: SizeSnapshot = { width: hostNow.clientWidth, height: hostNow.clientHeight }
        if (shouldResize(lastResizedSizeRef.current, currentSize)) {
          chart.resize()
          lastResizedSizeRef.current = currentSize
        }
      }
      if (hostNow) {
        chart.setOption(
          buildRevenueChartOption(weeksRef.current, readColors(hostNow), formatUsd, {
            animate: animateEffective,
            labelsVisible: true
          })
        )
      }
      setPulseRect(computeCurrentPulse())
    }
    if (animateEffective) {
      chart.on('finished', completeIntro)
      fallback = window.setTimeout(completeIntro, 2000)
    }
    const observer = new ResizeObserver(() => {
      const next: SizeSnapshot = { width: host.clientWidth, height: host.clientHeight }
      const changed = shouldResize(lastSizeRef.current, next)
      // Trong lúc intro đang chạy thì giữ nguyên kích thước đã thấy mà không resize,
      // tránh việc resize cập nhật (duration 0) nhảy thẳng về trạng thái cuối.
      const introRunning = animateEffective && !finishedRef.current && hasSetInitialOptionRef.current
      lastSizeRef.current = next
      if (!changed || introRunning) {
        return
      }
      chart.resize()
      lastResizedSizeRef.current = next
      if (finishedRef.current) {
        setPulseRect(computeCurrentPulse())
      }
    })
    observer.observe(host)
    return () => {
      observer.disconnect()
      chart.off('finished', completeIntro)
      window.clearTimeout(fallback)
      chart.dispose()
      chartRef.current = null
    }
    // Chỉ dựng chart một lần khi mount; animateEffective đọc qua closure lúc dựng.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const host = hostRef.current
    if (host && chartRef.current) {
      // Lần setOption đầu tiên chỉ chạy sau khi host đã có kích thước thật;
      // nếu host đang 0x0 thì ResizeObserver kích lần đầu sẽ vào đây ở lần effect sau.
      if (!hasSetInitialOptionRef.current && (host.clientWidth === 0 || host.clientHeight === 0)) {
        return
      }
      hasSetInitialOptionRef.current = true
      chartRef.current.setOption(
        buildRevenueChartOption(weeksRef.current, readColors(host), formatUsd, {
          animate: animateEffective,
          labelsVisible: labelsVisibleRef.current
        })
      )
      if (finishedRef.current) {
        // Sau mỗi lần dữ liệu đổi: tính lại pulse ở cuối lần cập nhật 300ms, không nhảy giữa chừng.
        const chart = chartRef.current
        const onUpdateFinished = (): void => {
          chart.off('finished', onUpdateFinished)
          setPulseRect(computeCurrentPulse())
        }
        chart.on('finished', onUpdateFinished)
      }
    }
  }, [signature, appearance, animateEffective])

  const current = weeks[weeks.length - 1]
  const summary = `Biểu đồ doanh thu theo tuần. Tuần hiện tại đang diễn ra với doanh thu ${formatUsd(
    current?.totalUsd ?? 0,
    true
  )}.`

  // Mask reveal chạy đúng một lượt lúc mount; timeout dự phòng gỡ class nếu animationend không bắn.
  useEffect(() => {
    if (!introPlaying) {
      return
    }
    const timer = window.setTimeout(() => setIntroPlaying(false), BAR_REVEAL_MS + 500)
    return () => window.clearTimeout(timer)
  }, [introPlaying])

  const showPulse =
    animateEffective && finishedRef.current && !introPlaying && (current?.totalUsd ?? 0) > 0 && pulseRect !== null

  return (
    <div className="revenue-chart-wrap" ref={wrapRef}>
      <div
        ref={hostRef}
        className={`revenue-chart${introPlaying ? ' revenue-chart--intro' : ''}`}
        role="img"
        aria-label={summary}
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget) {
            setIntroPlaying(false)
          }
        }}
      />
      {showPulse ? (
        <span
          className="revenue-chart__pulse"
          aria-hidden="true"
          style={{ left: pulseRect.left, top: pulseRect.top, width: pulseRect.width, height: pulseRect.height }}
        />
      ) : null}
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
