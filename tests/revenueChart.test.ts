import { describe, expect, it } from 'vitest'
import { formatUsd } from '../src/shared/format'
import { buildRevenueChartOption } from '../src/shared/revenueChart'

const week = (weekStart: string, totalUsd: number) => ({ weekStart, totalUsd })
const colors = { primary: '#00f', text: '#000', muted: '#666', border: '#999', surface: '#fff', font: 'sans-serif' }

describe('buildRevenueChartOption', () => {
  it('chỉ có một series cột, không có đường nối', () => {
    const option = buildRevenueChartOption([week('2026-11-09', 1)], colors, formatUsd)
    expect(option.series.map((series) => series.type)).toEqual(['bar'])
  })

  it('giá trị cột đúng bằng totalUsd; tuần 0 không có cột; cột nhỏ vẫn hiện', () => {
    const option = buildRevenueChartOption(
      [week('2026-11-02', 100), week('2026-11-09', 0), week('2026-11-16', 100000)],
      colors,
      formatUsd
    )
    expect(option.series[0].data.map((item) => item.value)).toEqual([100, null, 100000])
    expect(option.series[0].barMinHeight).toBe(3)
    // Mọi cột cùng màu/độ đậm, không markArea làm mờ tuần hiện tại.
    expect(option.series[0].data.every((item) => item.itemStyle.color === '#00f')).toBe(true)
    expect(
      option.series[0].data.every((item) => (item.itemStyle as { opacity?: number }).opacity === undefined)
    ).toBe(true)
    expect((option.series[0] as { markArea?: unknown }).markArea).toBeUndefined()
  })

  it('8 tuần đều 0 vẫn đủ nhãn; nhãn dd/MM qua năm mới', () => {
    const option = buildRevenueChartOption([week('2026-12-28', 0), week('2027-01-04', 0)], colors, formatUsd)
    expect(option.xAxis.data).toEqual(['28/12', '04/01'])
    expect(option.series[0].data.every((item) => item.value === null)).toBe(true)
  })

  it('tooltip ghi đủ 2 chữ số lẻ và đánh dấu tuần hiện tại', () => {
    const option = buildRevenueChartOption([week('2026-11-09', 1), week('2026-11-16', 5)], colors, formatUsd)
    expect(option.tooltip.formatter([{ dataIndex: 1 }])).toBe('16/11: $5.00 (đang diễn ra)')
  })
})

describe('buildRevenueChartOption — animation vào Dashboard', () => {
  const weeks = [week('2026-11-02', 100), week('2026-11-09', 0), week('2026-11-16', 50)]

  it('animate=true: mọc 800ms, stagger 60ms/cột, cập nhật ngầm 300ms, nhãn hiện với giá trị > 0', () => {
    const option = buildRevenueChartOption(weeks, colors, formatUsd, { animate: true, labelsVisible: true })
    expect(option.animation).toBe(true)
    expect(option.animationDuration).toBe(800)
    expect(option.animationDelay(2)).toBe(120)
    expect(option.animationDurationUpdate).toBe(300)
    expect(option.animationEasingUpdate).toBe('cubicOut')
    expect(option.animationDelayUpdate).toBe(0)
    expect(option.series[0].label.show).toBe(true)
    expect(option.series[0].label.formatter({ dataIndex: 0 })).toBe('$100')
    expect(option.series[0].label.formatter({ dataIndex: 1 })).toBe('')
  })

  it('animate=false: tắt hiệu ứng mọc nhưng cập nhật ngầm vẫn 300ms', () => {
    const option = buildRevenueChartOption(weeks, colors, formatUsd, { animate: false })
    expect(option.animation).toBe(false)
    expect(option.animationDurationUpdate).toBe(300)
  })

  it('labelsVisible=false: ẩn nhãn giá trị', () => {
    const option = buildRevenueChartOption(weeks, colors, formatUsd, { labelsVisible: false })
    expect(option.series[0].label.show).toBe(false)
  })

  it('không truyền options: màu/cấu trúc cũ giữ nguyên', () => {
    const option = buildRevenueChartOption(weeks, colors, formatUsd)
    expect(option.series[0].data.map((item) => item.value)).toEqual([100, null, 50])
    expect(option.series[0].data.every((item) => item.itemStyle.color === '#00f')).toBe(true)
    expect(option.series[0].label.show).toBe(true)
    expect(option.animationDurationUpdate).toBe(300)
  })
})
