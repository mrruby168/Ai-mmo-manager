import { describe, expect, it } from 'vitest'
import {
  addDays,
  dueWeekToClose,
  gmt7DateOnly,
  isFutureDay,
  isWeekStart,
  todayGmt7,
  weekDays,
  weekEndOf,
  weekStartOf
} from '../src/shared/week'

describe('week (GMT+7 cố định)', () => {
  it('gmt7DateOnly chuyển mốc UTC sang ngày GMT+7', () => {
    // 17:30 UTC = 00:30 ngày hôm sau ở GMT+7
    expect(gmt7DateOnly(new Date('2026-11-15T17:30:00.000Z'))).toBe('2026-11-16')
    // 16:59 UTC = 23:59 cùng ngày ở GMT+7
    expect(gmt7DateOnly(new Date('2026-11-15T16:59:00.000Z'))).toBe('2026-11-15')
  })

  it('weekStartOf trả Thứ Hai của tuần (2026-11-16 là Thứ Hai, 22 là Chủ nhật)', () => {
    expect(weekStartOf('2026-11-16')).toBe('2026-11-16')
    expect(weekStartOf('2026-11-18')).toBe('2026-11-16')
    expect(weekStartOf('2026-11-22')).toBe('2026-11-16')
    // Chủ nhật 15/11 thuộc tuần bắt đầu 09/11
    expect(weekStartOf('2026-11-15')).toBe('2026-11-09')
  })

  it('weekEndOf là Chủ nhật cuối tuần', () => {
    expect(weekEndOf('2026-11-16')).toBe('2026-11-22')
  })

  it('addDays qua tháng và năm', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-11-16', -7)).toBe('2026-11-09')
    expect(addDays('2026-11-01', -1)).toBe('2026-10-31')
  })

  it('ranh giới chốt: Chủ nhật 23:59 GMT+7 chưa chốt tuần này, Thứ Hai 00:00 GMT+7 thì chốt', () => {
    // Chủ nhật 22/11 23:59 GMT+7 = 16:59 UTC: tuần đến hạn vẫn là tuần trước (09/11)
    const sundayNight = new Date('2026-11-22T16:59:00.000Z')
    expect(gmt7DateOnly(sundayNight)).toBe('2026-11-22')
    expect(dueWeekToClose(sundayNight)).toBe('2026-11-09')

    // Thứ Hai 23/11 00:00 GMT+7 = 17:00 UTC ngày 22/11: tuần 16/11 đến hạn chốt
    const mondayStart = new Date('2026-11-22T17:00:00.000Z')
    expect(gmt7DateOnly(mondayStart)).toBe('2026-11-23')
    expect(weekStartOf(mondayStart)).toBe('2026-11-23')
    expect(dueWeekToClose(mondayStart)).toBe('2026-11-16')
  })

  it('nhận Date ở giữa tuần', () => {
    const wednesday = new Date('2026-11-18T10:00:00.000Z') // 17:00 GMT+7 cùng ngày
    expect(weekStartOf(wednesday)).toBe('2026-11-16')
    expect(dueWeekToClose(wednesday)).toBe('2026-11-09')
  })

  it('todayGmt7 theo mốc biên Chủ nhật 23:59 và Thứ Hai 00:00 GMT+7', () => {
    // Chủ nhật 13/12/2026 23:59 GMT+7 = 16:59 UTC cùng ngày.
    expect(todayGmt7(new Date('2026-12-13T16:59:00.000Z'))).toBe('2026-12-13')
    // Thứ Hai 14/12/2026 00:00 GMT+7 = 17:00 UTC ngày 13/12.
    expect(todayGmt7(new Date('2026-12-13T17:00:00.000Z'))).toBe('2026-12-14')
    expect(isFutureDay('2026-12-14', '2026-12-13')).toBe(true)
    expect(isFutureDay('2026-12-13', '2026-12-13')).toBe(false)
    expect(isFutureDay('2026-12-12', '2026-12-13')).toBe(false)
  })

  it('weekDays trả 7 ngày Thứ Hai → Chủ nhật và chuẩn hoá từ ngày giữa tuần', () => {
    expect(weekDays('2026-12-07')).toEqual([
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13'
    ])
    expect(weekDays('2026-12-10')).toEqual(weekDays('2026-12-07'))
    expect(isWeekStart('2026-12-07')).toBe(true)
    expect(isWeekStart('2026-12-08')).toBe(false)
    expect(isWeekStart('07/12/2026')).toBe(false)
  })
})
