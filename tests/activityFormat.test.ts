import { describe, expect, it } from 'vitest'
import { formatActivityDateTime, fromGmt7InputValue, toGmt7InputValue } from '../src/shared/activityFormat'

describe('activityFormat (GMT+7)', () => {
  it('formatActivityDateTime: dd/MM/yyyy · HH:mm theo GMT+7', () => {
    expect(formatActivityDateTime('2026-12-17T10:53:00.000Z')).toBe('17/12/2026 · 17:53')
    expect(formatActivityDateTime('2026-12-17T20:30:00.000Z')).toBe('18/12/2026 · 03:30')
    expect(formatActivityDateTime('không-phải-ngày')).toBe('không-phải-ngày')
  })

  it('toGmt7InputValue ↔ fromGmt7InputValue roundtrip', () => {
    expect(toGmt7InputValue('2026-12-17T10:53:00.000Z')).toBe('2026-12-17T17:53')
    expect(fromGmt7InputValue('2026-12-17T17:53')).toBe('2026-12-17T10:53:00.000Z')
    expect(fromGmt7InputValue(toGmt7InputValue('2026-12-17T20:30:00.000Z'))).toBe('2026-12-17T20:30:00.000Z')
    expect(toGmt7InputValue('hỏng')).toBe('')
  })

  it('fromGmt7InputValue từ chối định dạng không hợp lệ', () => {
    expect(fromGmt7InputValue('17/12/2026 17:53')).toBeNull()
    expect(fromGmt7InputValue('2026-13-40T25:99')).toBeNull()
    expect(fromGmt7InputValue('2026-02-31T10:00')).toBeNull()
    expect(fromGmt7InputValue('')).toBeNull()
  })
})
