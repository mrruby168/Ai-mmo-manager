import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { donutTotalFontSize } from '../src/shared/revenueChart'

describe('donutTotalFontSize', () => {
  it('tổng ngắn dùng cỡ chữ thường theo viewBox', () => {
    expect(donutTotalFontSize('$102.00')).toBe(15)
    expect(donutTotalFontSize('$0.00')).toBe(15)
  })

  it('tổng dài từ 9 ký tự hạ một bậc để không chạm vành', () => {
    expect(donutTotalFontSize('$1,234.56')).toBe(10.5)
    expect(donutTotalFontSize('$12,345.67')).toBe(10.5)
    expect(donutTotalFontSize('$12,345.67')).toBeLessThan(donutTotalFontSize('$102.00'))
  })

  it('legend chỉ render tên mảng: không formatUsd, không dấu % trong khối legend', () => {
    const source = readFileSync(
      join(resolve(__dirname, '..'), 'src/renderer/src/features/dashboard/CategoryDonut.tsx'),
      'utf8'
    )
    const legendPart = source.slice(source.indexOf('revenue-donut__legend'))
    expect(legendPart).not.toContain('formatUsd')
    expect(legendPart).not.toContain('%')
    expect(legendPart).not.toContain('title=')
    // Số liệu đầy đủ vẫn nằm trong aria-label ẩn của SVG.
    expect(source).toContain('aria-label={summary}')
    expect(source).toContain('tổng ${totalText}')
  })
})
