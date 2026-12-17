/** Lịch tháng cho card Lịch trên Dashboard. Mọi ngày là chuỗi 'YYYY-MM-DD' (GMT+7). */
import { addDays, weekStartOf } from './week'

const WEEKDAY_FULL = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật'] as const

/** Ví dụ: "Tháng 12, 2026". */
export function formatMonthTitle(day: string): string {
  return `Tháng ${Number(day.slice(5, 7))}, ${day.slice(0, 4)}`
}

/** Ví dụ: "Thứ Năm". */
export function formatWeekdayName(day: string): string {
  const index = Array.from({ length: 7 }, (_, i) => addDays(weekStartOf(day), i)).indexOf(day)
  return WEEKDAY_FULL[index]
}
