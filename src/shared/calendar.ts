/** Lịch tháng cho card Lịch trên Dashboard. Mọi ngày là chuỗi 'YYYY-MM-DD' (GMT+7). */
import { addDays, weekStartOf } from './week'

export const WEEKDAY_SHORT = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const

const WEEKDAY_FULL = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật'] as const

/** Các tuần (T2 → CN) của tháng chứa `today`; ô ngoài tháng là null. */
export function buildMonthWeeks(today: string): Array<Array<string | null>> {
  const month = today.slice(0, 7)
  const weeks: Array<Array<string | null>> = []
  for (let start = weekStartOf(`${month}-01`); start.slice(0, 7) <= month; start = addDays(start, 7)) {
    weeks.push(
      Array.from({ length: 7 }, (_, index) => {
        const day = addDays(start, index)
        return day.slice(0, 7) === month ? day : null
      })
    )
  }
  return weeks
}

/** Ví dụ: "Thứ Hai, 14/12/2026". */
export function formatFullDate(day: string): string {
  const index = Array.from({ length: 7 }, (_, i) => addDays(weekStartOf(day), i)).indexOf(day)
  return `${WEEKDAY_FULL[index]}, ${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`
}

/** Ví dụ: "Tháng 12, 2026". */
export function formatMonthTitle(day: string): string {
  return `Tháng ${Number(day.slice(5, 7))}, ${day.slice(0, 4)}`
}
