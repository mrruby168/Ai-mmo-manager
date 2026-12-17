import { describe, expect, it } from 'vitest'
import { formatLunarDate, solarToLunar } from '../src/shared/lunar'

describe('âm lịch (GMT+7)', () => {
  it('các ngày đã kiểm tay', () => {
    expect(solarToLunar('2026-12-17')).toMatchObject({ day: 9, month: 11, leap: false })
    expect(solarToLunar('2026-12-21')).toMatchObject({ day: 13, month: 11, leap: false })
    expect(solarToLunar('2026-02-17')).toMatchObject({ day: 1, month: 1, leap: false })
    expect(solarToLunar('2025-01-29')).toMatchObject({ day: 1, month: 1, leap: false })
    expect(solarToLunar('2024-02-10')).toMatchObject({ day: 1, month: 1, leap: false })
    expect(solarToLunar('2025-07-25')).toMatchObject({ day: 1, month: 6, leap: true })
  })

  it('định dạng chữ', () => {
    expect(formatLunarDate('2026-12-17')).toBe('Ngày 9 tháng 11')
    expect(formatLunarDate('2025-07-25')).toBe('Ngày 1 tháng 6 (nhuận)')
  })
})
