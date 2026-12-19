import { afterAll, describe, expect, it } from 'vitest'
import { getDatabase, closeDatabase, openDatabase } from '../src/main/db/connection'
import {
  createActivities,
  createActivity,
  deleteActivityById,
  listActivityLog,
  updateActivityById
} from '../src/main/services/activityService'
import { insertActivity } from '../src/main/db/activityRepo'

openDatabase(':memory:')

afterAll(() => {
  closeDatabase()
})

const item = (content: string, amountUsd = 10, category: 'event_mmo' | 'airdrop' | 'ai_work' = 'event_mmo') => ({
  category,
  content,
  amountUsd
})

describe('activity logs', () => {
  it('tạo hoạt động đã phân loại, liệt kê mới nhất trước', () => {
    const first = createActivity(item('Đơn hàng đầu tiên', 45))
    const second = createActivity(item('Việc MMO', 20, 'airdrop'))

    expect(first.category).toBe('event_mmo')
    expect(first.amountUsd).toBe(45)
    expect(second.category).toBe('airdrop')
    expect(listActivityLog().map((entry) => entry.id)).toEqual([second.id, first.id])
  })

  it('dòng cũ category NULL vẫn đọc/hiển thị được', () => {
    const id = 'act-legacy-null'
    insertActivity(id, { category: null, content: 'Dòng cũ chưa phân loại', amountUsd: -5.5 }, '2026-12-17T10:53:00.000Z')
    const listed = listActivityLog().find((entry) => entry.id === id)
    expect(listed?.category).toBeNull()
    expect(listed?.amountUsd).toBe(-5.5)
  })

  it('bắt buộc category hợp lệ và số tiền > 0', () => {
    expect(() => createActivity(item('ok', 10, 'bad' as never))).toThrow()
    expect(() => createActivity({ content: 'Thiếu loại', amountUsd: 10 })).toThrow()
    expect(() => createActivity(item('Số 0', 0))).toThrow()
    expect(() => createActivity(item('Số âm', -5))).toThrow()
    expect(() => createActivity(item('NaN', Number.NaN))).toThrow()
    expect(() => createActivity(item('Quá trần', 1_000_001))).toThrow()
  })

  it('sửa một phần giữ các trường còn lại; đổi được category và giờ; xoá xong báo NOT_FOUND', () => {
    const entry = createActivity(item('Ghi chú cũ', 10))

    const updated = updateActivityById(entry.id, { content: 'Ghi chú mới' })
    expect(updated.content).toBe('Ghi chú mới')
    expect(updated.amountUsd).toBe(10)
    expect(updated.category).toBe('event_mmo')

    const recategorized = updateActivityById(entry.id, {
      category: 'ai_work',
      createdAt: '2026-12-17T10:53:00.000Z'
    })
    expect(recategorized.category).toBe('ai_work')
    expect(recategorized.createdAt).toBe('2026-12-17T10:53:00.000Z')

    deleteActivityById(entry.id)
    expect(listActivityLog().some((entry2) => entry2.id === entry.id)).toBe(false)
    expect(() => deleteActivityById(entry.id)).toThrow(/Không tìm thấy hoạt động/)
    expect(() => updateActivityById(entry.id, { content: 'x' })).toThrow(/Không tìm thấy hoạt động/)
  })

  it('từ chối nội dung rỗng/quá 200 ký tự và số tiền ngoài khoảng; schema từ chối createdAt ở create', () => {
    expect(() => createActivity(item('   '))).toThrow()
    expect(() => createActivity(item('x'.repeat(201)))).toThrow()
    expect(() => createActivity(item('ok', 2_000_000))).toThrow()
    expect(() => createActivity({ ...item('ok'), createdAt: '2026-12-17T10:53:00.000Z' })).toThrow()
  })

  it('createActivities ghi đúng N dòng, dòng 1 của người dùng ở trên cùng, trả theo thứ tự nhập', () => {
    const before = listActivityLog().length
    const created = createActivities({
      items: [item('Dòng một', 1), item('Dòng hai', 2, 'airdrop'), item('Dòng ba', 3, 'ai_work')]
    })
    expect(created.map((entry) => entry.content)).toEqual(['Dòng một', 'Dòng hai', 'Dòng ba'])
    const listed = listActivityLog()
    expect(listed.length).toBe(before + 3)
    expect(listed.slice(0, 3).map((entry) => entry.id)).toEqual(created.map((entry) => entry.id))
  })

  it('createActivities atomic: một dòng lỗi thì không ghi dòng nào', () => {
    const before = getDatabase().prepare('SELECT COUNT(*) AS c FROM activity_logs').get() as { c: number }
    expect(() =>
      createActivities({
        items: [item('Hợp lệ', 1), item('Lỗi số tiền', 0)]
      })
    ).toThrow()
    const after = getDatabase().prepare('SELECT COUNT(*) AS c FROM activity_logs').get() as { c: number }
    expect(Number(after.c)).toBe(Number(before.c))
  })

  it('createActivities từ chối 11 dòng và khoá createdAt lạ', () => {
    const items = Array.from({ length: 11 }, (_, index) => item(`Dòng ${index + 1}`, 1))
    expect(() => createActivities({ items })).toThrow(/Tối đa 10/)
    expect(() =>
      createActivities({ items: [{ ...item('Có giờ', 1), createdAt: '2026-12-17T10:53:00.000Z' }] })
    ).toThrow()
  })
})
