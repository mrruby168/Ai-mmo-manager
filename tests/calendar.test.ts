import { describe, expect, it } from 'vitest'
import { buildMonthWeeks, formatFullDate, formatMonthTitle } from '../src/shared/calendar'

describe('lịch Dashboard', () => {
  it('tháng 12/2026: 5 tuần, ngày 1 rơi vào Thứ Ba', () => {
    const weeks = buildMonthWeeks('2026-12-14')
    expect(weeks).toHaveLength(5)
    expect(weeks[0]?.slice(0, 2)).toEqual([null, '2026-12-01'])
    expect(weeks[4]?.[3]).toBe('2026-12-31')
    expect(weeks[4]?.[4]).toBeNull()
  })

  it('tháng cần 6 hàng (8/2026)', () => {
    expect(buildMonthWeeks('2026-08-10')).toHaveLength(6)
  })

  it('định dạng thứ, ngày, tháng, năm', () => {
    expect(formatFullDate('2026-12-14')).toBe('Thứ Hai, 14/12/2026')
    expect(formatFullDate('2026-12-20')).toBe('Chủ nhật, 20/12/2026')
    expect(formatMonthTitle('2026-12-14')).toBe('Tháng 12, 2026')
  })
})
