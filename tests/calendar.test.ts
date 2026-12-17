import { describe, expect, it } from 'vitest'
import { formatMonthTitle, formatWeekdayName } from '../src/shared/calendar'

describe('lịch Dashboard', () => {
  it('tên thứ theo ngày', () => {
    expect(formatWeekdayName('2026-12-17')).toBe('Thứ Năm')
    expect(formatWeekdayName('2026-12-20')).toBe('Chủ nhật')
  })

  it('tiêu đề tháng', () => {
    expect(formatMonthTitle('2026-12-17')).toBe('Tháng 12, 2026')
  })
})
