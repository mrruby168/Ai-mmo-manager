import { useMemo } from 'react'
import { formatUsd } from '@shared/format'
import { buildChartBars, niceCeiling, REVENUE_CHART_WIDTH } from '@shared/revenueChart'
import type { DashboardData } from '@shared/types'

const CHART_HEIGHT = 170
const TOP_PAD = 18
const LABEL_HEIGHT = 22

/**
 * Biểu đồ cột doanh thu theo tuần (SVG thuần): 12 tuần đã chốt + cột tuần hiện tại nhạt màu.
 * Có bảng dữ liệu ẩn cho người đọc màn hình.
 */
export function RevenueBarChart({
  weeks,
  currentWeek
}: {
  weeks: DashboardData['weeks']
  currentWeek: DashboardData['currentWeek']
}): React.JSX.Element {
  const bars = useMemo(() => buildChartBars(weeks, currentWeek, CHART_HEIGHT), [weeks, currentWeek])
  const axisMax = niceCeiling(Math.max(0, ...bars.map((bar) => bar.value)))
  const baselineY = TOP_PAD + CHART_HEIGHT
  const summary = `Biểu đồ doanh thu theo tuần. Tuần hiện tại đang diễn ra với doanh thu ${formatUsd(currentWeek.totalUsd)}.`

  return (
    <div>
      <svg
        viewBox={`0 0 ${REVENUE_CHART_WIDTH} ${baselineY + LABEL_HEIGHT}`}
        className="revenue-chart"
        role="img"
        aria-label={summary}
      >
        <text x={0} y={12} className="revenue-chart__axis">
          {formatUsd(axisMax)}
        </text>
        {bars.map((bar, index) => (
          <g key={`${bar.label}-${index}`}>
            <rect
              x={bar.x}
              y={TOP_PAD + bar.y}
              width={bar.width}
              height={bar.height}
              rx={3}
              className={`revenue-chart__bar${bar.isCurrent ? ' revenue-chart__bar--current' : ''}`}
            >
              <title>
                {bar.label}: {formatUsd(bar.value)}
                {bar.isCurrent ? ' (đang diễn ra)' : ''}
              </title>
            </rect>
            <text
              x={bar.x + bar.width / 2}
              y={baselineY + 16}
              textAnchor="middle"
              className="revenue-chart__label"
            >
              {bar.label}
            </text>
          </g>
        ))}
        <line x1={0} x2={REVENUE_CHART_WIDTH} y1={baselineY} y2={baselineY} className="revenue-chart__baseline" />
      </svg>
      <p className="muted revenue-chart__note">Cột cuối là tuần hiện tại (đang diễn ra).</p>
      <table className="visually-hidden">
        <thead>
          <tr>
            <th>Tuần bắt đầu</th>
            <th>Doanh thu</th>
          </tr>
        </thead>
        <tbody>
          {bars.map((bar, index) => (
            <tr key={`${bar.label}-data-${index}`}>
              <td>
                {bar.label}
                {bar.isCurrent ? ' (tuần hiện tại)' : ''}
              </td>
              <td>{formatUsd(bar.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
