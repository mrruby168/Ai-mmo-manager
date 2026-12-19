/**
 * Định dạng thời gian Lịch sử hoạt động theo GMT+7 cố định (cùng cách `week.ts`):
 * dữ liệu lưu ISO UTC, hiển thị/ngoài nhập theo giờ Việt Nam, không phụ thuộc múi giờ máy.
 */

const GMT7_OFFSET_MS = 7 * 60 * 60 * 1000

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

/** Chuỗi ngày giờ GMT+7 dạng `dd/MM/yyyy · HH:mm`; dữ liệu hỏng trả nguyên chuỗi gốc. */
export function formatActivityDateTime(iso: string): string {
  const time = Date.parse(iso)
  if (!Number.isFinite(time)) {
    return iso
  }
  const date = new Date(time + GMT7_OFFSET_MS)
  const day = pad2(date.getUTCDate())
  const month = pad2(date.getUTCMonth() + 1)
  const year = date.getUTCFullYear()
  return `${day}/${month}/${year} · ${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())}`
}

/** Giá trị cho `<input type="datetime-local">` theo GMT+7; dữ liệu hỏng trả chuỗi rỗng. */
export function toGmt7InputValue(iso: string): string {
  const time = Date.parse(iso)
  if (!Number.isFinite(time)) {
    return ''
  }
  const date = new Date(time + GMT7_OFFSET_MS)
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}T${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())}`
}

/** Đổi giá trị `datetime-local` theo GMT+7 sang ISO UTC; sai định dạng/không có thật trả null. */
export function fromGmt7InputValue(text: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(text.trim())
  if (!match) {
    return null
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const hour = Number(match[4])
  const minute = Number(match[5])
  const utcMs = Date.UTC(year, month - 1, day, hour, minute) - GMT7_OFFSET_MS
  const check = new Date(utcMs + GMT7_OFFSET_MS)
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day ||
    check.getUTCHours() !== hour ||
    check.getUTCMinutes() !== minute
  ) {
    return null
  }
  return new Date(utcMs).toISOString()
}
