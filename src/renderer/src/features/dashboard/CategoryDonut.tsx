import { formatUsd } from '@shared/format'
import { donutTotalFontSize } from '@shared/revenueChart'
import { CATEGORY_LABEL } from '@shared/tabs'
import type { CSSProperties } from 'react'
import type { DashboardSummary } from '@shared/types'
import { DONUT_COUNT_MS, DONUT_STEP_MS, useCountUp, usePrefersReducedMotion } from './dashboardMotion'

const RADIUS = 45
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

function percentText(percent: number): string {
  return `${Number.isInteger(percent) ? percent : percent.toFixed(1)}%`
}

/**
 * Biểu đồ tròn tỷ trọng doanh thu tuần hiện tại theo 3 mảng (đợt D fix):
 * chú giải chỉ gồm chấm màu + tên mảng; số liệu đầy đủ nằm ở aria-label cho đọc màn hình.
 */
export function CategoryDonut({ shares }: { shares: DashboardSummary['shares'] }): React.JSX.Element {
  const reduced = usePrefersReducedMotion()
  const total = shares.reduce((sum, share) => sum + share.totalUsd, 0)
  const animateEffective = !reduced && total > 0
  const countedTotal = useCountUp(total, { duration: DONUT_COUNT_MS, enabled: animateEffective })
  let offset = CIRCUMFERENCE * 0.25
  const segments = shares
    .filter((share) => share.totalUsd > 0 && total > 0)
    .map((share) => {
      const length = (share.totalUsd / total) * CIRCUMFERENCE
      const dashOffset = offset
      offset -= length
      return { ...share, length, dashOffset }
    })
  const totalText = formatUsd(total, true)
  const summary =
    total > 0
      ? `Tỉ trọng thu nhập tuần này: ${shares
          .map(
            (share) =>
              `${CATEGORY_LABEL[share.category]} ${percentText(share.percent)}, ${formatUsd(share.totalUsd, true)}`
          )
          .join('; ')}; tổng ${totalText}`
      : 'Tỉ trọng thu nhập tuần này: chưa có doanh thu.'

  return (
    <div className="revenue-donut">
      <svg viewBox="0 0 120 120" className="revenue-donut__svg" role="img" aria-label={summary}>
        <circle cx="60" cy="60" r={RADIUS} className="revenue-donut__track" />
        {segments.map((segment, index) => (
          <circle
            key={segment.category}
            cx="60"
            cy="60"
            r={RADIUS}
            className={`revenue-donut__segment revenue-donut__segment--${segment.category}${
              animateEffective ? ' revenue-donut__segment--animated' : ''
            }`}
            strokeDasharray={`${segment.length} ${CIRCUMFERENCE - segment.length}`}
            strokeDashoffset={segment.dashOffset}
            style={
              animateEffective
                ? ({
                    '--donut-delay': `${index * DONUT_STEP_MS + 100}ms`,
                    '--donut-circumference': `${CIRCUMFERENCE}`
                  } as CSSProperties)
                : undefined
            }
          />
        ))}
        {total > 0 ? (
          <>
            <text
              x="60"
              y="59"
              textAnchor="middle"
              className="revenue-donut__center-total"
              fontSize={donutTotalFontSize(totalText)}
            >
              {formatUsd(countedTotal, true)}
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
            <span>{CATEGORY_LABEL[share.category]}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
