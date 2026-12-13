import { formatUsd } from '@shared/format'
import { CATEGORY_LABEL } from '@shared/tabs'
import type { DashboardSummary } from '@shared/types'

const RADIUS = 45
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

function percentText(percent: number): string {
  return `${Number.isInteger(percent) ? percent : percent.toFixed(1)}%`
}

/** Biểu đồ tròn tỷ trọng doanh thu tuần hiện tại theo 3 mảng (đợt D), kèm legend chữ. */
export function CategoryDonut({ shares }: { shares: DashboardSummary['shares'] }): React.JSX.Element {
  const total = shares.reduce((sum, share) => sum + share.totalUsd, 0)
  let offset = CIRCUMFERENCE * 0.25
  const segments = shares
    .filter((share) => share.totalUsd > 0 && total > 0)
    .map((share) => {
      const length = (share.totalUsd / total) * CIRCUMFERENCE
      const dashOffset = offset
      offset -= length
      return { ...share, length, dashOffset }
    })
  const summary =
    total > 0
      ? `Tỷ trọng doanh thu tuần này: ${shares
          .map((share) => `${CATEGORY_LABEL[share.category]} ${formatUsd(share.totalUsd, true)} (${percentText(share.percent)})`)
          .join(', ')}.`
      : 'Chưa có doanh thu tuần này.'

  return (
    <div className="revenue-donut">
      <svg viewBox="0 0 120 120" className="revenue-donut__svg" role="img" aria-label={summary}>
        <circle cx="60" cy="60" r={RADIUS} className="revenue-donut__track" />
        {segments.map((segment) => (
          <circle
            key={segment.category}
            cx="60"
            cy="60"
            r={RADIUS}
            className={`revenue-donut__segment revenue-donut__segment--${segment.category}`}
            strokeDasharray={`${segment.length} ${CIRCUMFERENCE - segment.length}`}
            strokeDashoffset={segment.dashOffset}
          />
        ))}
        {total > 0 ? (
          <>
            <text x="60" y="59" textAnchor="middle" className="revenue-donut__center-total">
              {formatUsd(total, true)}
            </text>
            <text x="60" y="74" textAnchor="middle" className="revenue-donut__center-caption">
              Tổng
            </text>
          </>
        ) : (
          <>
            <text x="60" y="58" textAnchor="middle" className="revenue-donut__center-caption">
              Chưa có doanh thu
            </text>
            <text x="60" y="71" textAnchor="middle" className="revenue-donut__center-caption">
              tuần này
            </text>
          </>
        )}
      </svg>
      <ul className="revenue-donut__legend">
        {shares.map((share) => (
          <li key={share.category} className="revenue-donut__legend-row">
            <span className={`revenue-donut__dot revenue-donut__dot--${share.category}`} aria-hidden="true" />
            <span>
              {CATEGORY_LABEL[share.category]} ({percentText(share.percent)})
            </span>
            <span className="revenue-donut__legend-amount">{formatUsd(share.totalUsd, true)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
