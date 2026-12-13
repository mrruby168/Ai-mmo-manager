import { describe, expect, it } from 'vitest'
import { toPlainChatText } from '../src/shared/plainChatText'

describe('toPlainChatText (đợt D)', () => {
  it('bỏ ký hiệu header, bold và inline code', () => {
    expect(toPlainChatText('## Kết quả\nĐây là **quan trọng** và `code`.')).toBe(
      'Kết quả\nĐây là quan trọng và code.'
    )
    expect(toPlainChatText('Dùng __đậm__ ở đây')).toBe('Dùng đậm ở đây')
  })

  it('đầu dòng - và * thành dấu •', () => {
    expect(toPlainChatText('- mục một\n* mục hai')).toBe('• mục một\n• mục hai')
  })

  it('fence bị bỏ, giữ nội dung bên trong', () => {
    expect(toPlainChatText('```json\n{"a": 1}\n```\nXong')).toBe('{"a": 1}\nXong')
  })

  it('hàng bảng Markdown thành một dòng ngăn bằng dấu –', () => {
    const input = '| Tên | Doanh thu |\n| --- | --- |\n| JumpTask | $10 |'
    expect(toPlainChatText(input)).toBe('Tên – Doanh thu\nJumpTask – $10')
  })

  it('link [text](url) thành text – url', () => {
    expect(toPlainChatText('Xem [trang chủ](https://example.com/a) nhé')).toBe(
      'Xem trang chủ – https://example.com/a nhé'
    )
  })

  it('giữ nguyên URL chứa _ và *', () => {
    const url = 'https://example.com/a_b*c__d'
    expect(toPlainChatText(`Link ${url} và **đậm**`)).toBe(`Link ${url} và đậm`)
  })

  it('giữ emoji và xuống dòng, không phá văn bản thường', () => {
    const input = '📊 Báo cáo hôm nay\n• JumpTask  $10.00\n• XDAO  $5.00'
    expect(toPlainChatText(input)).toBe(input)
  })
})
