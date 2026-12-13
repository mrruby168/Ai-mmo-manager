import { afterAll, describe, expect, it } from 'vitest'
import { closeDatabase, openDatabase } from '../src/main/db/connection'
import {
  createActivity,
  deleteActivityById,
  listActivityLog,
  updateActivityById
} from '../src/main/services/activityService'

openDatabase(':memory:')

afterAll(() => {
  closeDatabase()
})

describe('activity logs (đợt D)', () => {
  it('tạo hoạt động với số tiền tuỳ chọn, liệt kê mới nhất trước', () => {
    const first = createActivity({ content: 'Đơn hàng đầu tiên', amountUsd: 45 })
    const second = createActivity({ content: 'Chi phí VPS' })

    expect(first.amountUsd).toBe(45)
    expect(second.amountUsd).toBeNull()
    expect(listActivityLog().map((entry) => entry.id)).toEqual([second.id, first.id])
  })

  it('cho phép số tiền âm (chỉ hiển thị, không cộng doanh thu)', () => {
    const entry = createActivity({ content: 'Trừ phí', amountUsd: -5.5 })
    expect(entry.amountUsd).toBe(-5.5)
  })

  it('sửa một phần giữ các trường còn lại; xoá xong báo NOT_FOUND', () => {
    const entry = createActivity({ content: 'Ghi chú cũ', amountUsd: 10 })

    const updated = updateActivityById(entry.id, { content: 'Ghi chú mới' })
    expect(updated.content).toBe('Ghi chú mới')
    expect(updated.amountUsd).toBe(10)

    const cleared = updateActivityById(entry.id, { amountUsd: null })
    expect(cleared.amountUsd).toBeNull()
    expect(cleared.content).toBe('Ghi chú mới')

    deleteActivityById(entry.id)
    expect(listActivityLog().some((item) => item.id === entry.id)).toBe(false)
    expect(() => deleteActivityById(entry.id)).toThrow(/Không tìm thấy hoạt động/)
    expect(() => updateActivityById(entry.id, { content: 'x' })).toThrow(/Không tìm thấy hoạt động/)
  })

  it('từ chối nội dung rỗng/quá 200 ký tự và số tiền ngoài khoảng', () => {
    expect(() => createActivity({ content: '   ' })).toThrow()
    expect(() => createActivity({ content: 'x'.repeat(201) })).toThrow()
    expect(() => createActivity({ content: 'ok', amountUsd: 2_000_000 })).toThrow()
  })
})
