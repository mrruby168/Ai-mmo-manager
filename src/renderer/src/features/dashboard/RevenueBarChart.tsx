import { useMemo } from 'react'
import { formatUsd } from '@shared/format'
import { buildChartBars, REVENUE_CHART_WIDTH } from '@shared/revenueChart'
import type { DashboardSummary } from '@shared/types'

const CHART_HEIGHT = 170
const TOP_PAD = 22
const LABEL_HEIGHT = 22

/**
 * Biểu đồ doanh thu 5 tuần gần nhất (đợt D): cột + đường nối, nhãn tiền trên đầu cột,
 * tuần hiện tại tô nền nhạt. Có bảng dữ liệu ẩn cho người đọc màn hình.
 */
export function RevenueBarChart({ weeks }: { weeks: DashboardSummary['weeks'] }): React.JSX.Element {
  const bars = useMemo(
    () => buildChartBars(weeks.slice(0, -1), weeks[weeks.length - 1], CHART_HEIGHT),
    [weeks]
  )
  const baselineY = TOP_PAD + CHART_HEIGHT
  const slotWidth = REVENUE_CHART_WIDTH / Math.max(1, bars.length)
  const current = weeks[weeks.length - 1]
  const summary = `Biểu đồ doanh thu theo tuần. Tuần hiện tại đang diễn ra với doanh thu ${formatUsd(
    current?.totalUsd ?? 0,
    true
  )}.`
  const linePoints = bars.map((bar) => `${bar.x + bar.width / 2},${TOP_PAD + bar.y}`).join(' ')

  return (
    <div>
      <svg
        viewBox={`0 0 ${REVENUE_CHART_WIDTH} ${baselineY + LABEL_HEIGHT}`}
        className="revenue-chart"
        role="img"
        aria-label={summary}
      >
        {current ? (
          <rect
            x={(bars.length - 1) * slotWidth + 4}
            y={TOP_PAD}
            width={slotWidth - 8}
            height={CHART_HEIGHT}
            className="revenue-chart__current-bg"
          />
        ) : null}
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
                {bar.label}: {formatUsd(bar.value, true)}
                {bar.isCurrent ? ' (đang diễn ra)' : ''}
              </title>
            </rect>
            {bar.value > 0 ? (
              <text
                x={bar.x + bar.width / 2}
                y={TOP_PAD + bar.y - 6}
                textAnchor="middle"
                className="revenue-chart__value"
              >
                {formatUsd(bar.value)}
              </text>
            ) : null}
            <circle
              cx={bar.x + bar.width / 2}
              cy={TOP_PAD + bar.y}
              r={3}
              className="revenue-chart__point"
            />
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
        <polyline points={linePoints} className="revenue-chart__line" />
        <line x1={0} x2={REVENUE_CHART_WIDTH} y1={baselineY} y2={baselineY} className="revenue-chart__baseline" />
      </svg>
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
              <td>{formatUsd(bar.value, true)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
