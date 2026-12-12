/**
 * Tuần doanh thu theo giờ GMT+7 cố định (không phụ thuộc múi giờ máy).
 * Tuần = Thứ Hai 00:00 → Chủ nhật 24:00. Chốt tuần lúc hết Chủ nhật (= Thứ Hai 00:00 GMT+7).
 */

export const REVENUE_WEEK_CLOSE = 'end_of_sunday' as const

const GMT7_OFFSET_MS = 7 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

function formatDateOnly(ms: number): string {
  const date = new Date(ms)
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`
}

/** Ngày 'YYYY-MM-DD' theo GMT+7 của thời điểm cho trước. */
export function gmt7DateOnly(date: Date): string {
  return formatDateOnly(date.getTime() + GMT7_OFFSET_MS)
}

function parseDateOnly(dateOnly: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOnly)
  if (!match) {
    throw new Error(`Ngày không hợp lệ: ${dateOnly}`)
  }
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
}

/** Cộng/trừ ngày trên chuỗi 'YYYY-MM-DD' (không đổi múi giờ). */
export function addDays(dateOnly: string, days: number): string {
  return formatDateOnly(parseDateOnly(dateOnly) + days * DAY_MS)
}

/** Thứ Hai của tuần chứa ngày cho trước (theo GMT+7 nếu truyền Date). */
export function weekStartOf(date: Date | string): string {
  const dateOnly = typeof date === 'string' ? date : gmt7DateOnly(date)
  const dayOfWeek = new Date(parseDateOnly(dateOnly)).getUTCDay() // 0 = Chủ nhật
  const daysSinceMonday = (dayOfWeek + 6) % 7
  return addDays(dateOnly, -daysSinceMonday)
}

/** Chủ nhật kết thúc tuần bắt đầu Thứ Hai `weekStart`. */
export function weekEndOf(weekStart: string): string {
  return addDays(weekStart, 6)
}

/**
 * Tuần đến hạn phải chốt tại thời điểm `now`:
 * tuần trước tuần hiện tại (đã kết thúc khi sang Thứ Hai 00:00 GMT+7).
 */
export function dueWeekToClose(now: Date): string {
  return addDays(weekStartOf(now), -7)
}
