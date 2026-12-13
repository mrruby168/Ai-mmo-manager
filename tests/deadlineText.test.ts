import { describe, expect, it } from 'vitest'
import { extractMilestoneFromText, findDateInText, formatDmy, mentionsMilestone, textContainsDate } from '../src/shared/deadlineText'

describe('deadlineText — định dạng ngày', () => {
  it('formatDmy đổi ngày ISO sang dd/mm/yyyy', () => {
    expect(formatDmy('2026-11-08')).toBe('08/11/2026')
    expect(formatDmy('2026-11-08T10:00:00.000Z')).toBe('08/11/2026')
  })
})

describe('deadlineText — đoán mốc từ câu', () => {
  it('bắt từ khóa tiếng Anh và nhiều định dạng ngày', () => {
    expect(extractMilestoneFromText('End 08/11/2026', 2026)).toEqual({ kind: 'end', date: '2026-11-08' })
    expect(extractMilestoneFromText('Snapshot: 2026-11-10', 2026)).toEqual({
      kind: 'snapshot',
      date: '2026-11-10'
    })
    expect(extractMilestoneFromText('Claim opens Nov 8', 2026)).toEqual({ kind: 'claim', date: '2026-11-08' })
    expect(extractMilestoneFromText('TGE 8/11', 2026)).toEqual({ kind: 'tge', date: '2026-11-08' })
  })

  it('bắt từ khóa tiếng Việt, WL và chọn từ khóa xuất hiện sớm nhất', () => {
    expect(extractMilestoneFromText('Kết thúc ngày 8 tháng 11', 2026)).toEqual({
      kind: 'end',
      date: '2026-11-08'
    })
    expect(extractMilestoneFromText('WL mở 08/11/2026', 2026)).toEqual({
      kind: 'whitelist',
      date: '2026-11-08'
    })
    expect(extractMilestoneFromText('Whitelist ends Nov 8', 2026)).toEqual({
      kind: 'whitelist',
      date: '2026-11-08'
    })
  })

  it('trả null khi không có mốc, hoặc mốc không kèm ngày', () => {
    expect(extractMilestoneFromText('Dự án ra mắt tuần này', 2026)).toBeNull()
    expect(extractMilestoneFromText('Claim sẽ mở', 2026)).toEqual({ kind: 'claim', date: null })
    expect(extractMilestoneFromText('End 31/02/2026', 2026)).toEqual({ kind: 'end', date: null })
  })
})

describe('findDateInText', () => {
  it('tìm ngày đầu tiên trong câu văn', () => {
    expect(findDateInText('Snapshot ngày 08/11/2026', 2026)).toBe('2026-11-08')
    expect(findDateInText('Claim opens Nov 8', 2026)).toBe('2026-11-08')
    expect(findDateInText('Hạn nộp 8 tháng 11', 2026)).toBe('2026-11-08')
    expect(findDateInText('Không có ngày nào', 2026)).toBeNull()
  })
})

describe('textContainsDate', () => {
  it('nhận ISO, dd/mm/yyyy, dd/mm', () => {
    expect(textContainsDate('Snapshot 2026-11-10', '2026-11-10')).toBe(true)
    expect(textContainsDate('Snapshot 10/11/2026', '2026-11-10')).toBe(true)
    expect(textContainsDate('Snapshot 10/11', '2026-11-10')).toBe(true)
    expect(textContainsDate('Snapshot 10/11/26', '2026-11-10')).toBe(true)
  })

  it('nhận dạng tiếng Việt và tiếng Anh', () => {
    expect(textContainsDate('Snapshot 10 tháng 11', '2026-11-10')).toBe(true)
    expect(textContainsDate('Snapshot thg. 11 ngày 10', '2026-11-10')).toBe(false)
    expect(textContainsDate('Snapshot on Nov 10', '2026-11-10')).toBe(true)
    expect(textContainsDate('Snapshot on Nov. 10th', '2026-11-10')).toBe(true)
  })

  it('không khớp ngày khác hoặc chuỗi không phải ngày', () => {
    expect(textContainsDate('Snapshot 2026-11-11', '2026-11-10')).toBe(false)
    expect(textContainsDate('Snapshot 11/10/2026', '2026-11-10')).toBe(false)
    expect(textContainsDate('Snapshot soon', '2026-11-10')).toBe(false)
    expect(textContainsDate('anything', 'not-a-date')).toBe(false)
  })
})

describe('mentionsMilestone', () => {
  it('bỏ qua khi không có mốc hoặc ngày', () => {
    expect(mentionsMilestone('bất kỳ', null, null)).toBe(true)
    expect(mentionsMilestone('Snapshot ngày 2026-11-10', null, '2026-11-10')).toBe(true)
    expect(mentionsMilestone('Snapshot mở ngay', 'snapshot', null)).toBe(true)
  })

  it('yêu cầu cả từ khóa loại mốc và ngày khi có đủ', () => {
    expect(mentionsMilestone('Alpha snapshot on 2026-11-10', 'snapshot', '2026-11-10')).toBe(true)
    expect(mentionsMilestone('Alpha snapshot on 2026-11-11', 'snapshot', '2026-11-10')).toBe(false)
    expect(mentionsMilestone('Alpha news on 2026-11-10', 'snapshot', '2026-11-10')).toBe(false)
  })

  it('hiểu từ khóa tiếng Việt và viết tắt', () => {
    expect(mentionsMilestone('Sự kiện kết thúc ngày 10/11/2026', 'end', '2026-11-10')).toBe(true)
    expect(mentionsMilestone('Mở WL ngày 10/11/2026', 'whitelist', '2026-11-10')).toBe(true)
    expect(mentionsMilestone('TGE ngày 10/11/2026', 'tge', '2026-11-10')).toBe(true)
  })
})
