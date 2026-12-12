import { powerMonitor } from 'electron'
import { EVENTS } from '@shared/ipc-channels'
import { broadcastToRenderers } from '../ipc/guard'
import { logError } from './logger'
import { closeDueWeeks } from './revenueWeekService'

export interface RevenueWeekCloseDeps {
  closeDueWeeks: (now?: Date) => { closed: string | null }
  broadcastRevenueChanged: () => void
  logError: (message: string, error?: unknown) => void
}

/**
 * Một nhịp chốt tuần: chỉ broadcast khi thực sự chốt được một tuần (`closed !== null`)
 * để giao diện tự tải lại số liệu mới. Lỗi được nuốt lại (ghi log) để nhịp sau thử tiếp.
 */
export function runDueWeekCloseOnce(
  deps: RevenueWeekCloseDeps,
  now: Date = new Date()
): { closed: string | null } {
  try {
    const result = deps.closeDueWeeks(now)
    if (result.closed !== null) {
      deps.broadcastRevenueChanged()
    }
    return result
  } catch (error) {
    deps.logError('Chốt tuần doanh thu thất bại', error)
    return { closed: null }
  }
}

const defaultDeps: RevenueWeekCloseDeps = {
  closeDueWeeks: (now) => closeDueWeeks(now),
  broadcastRevenueChanged: () => broadcastToRenderers(EVENTS.dataChanged, { entity: 'revenue' }),
  logError: (message, error) => logError(message, error)
}

let timer: ReturnType<typeof setInterval> | null = null
let resumeHandler: (() => void) | null = null

/**
 * Chạy chốt tuần ngay khi khởi động, lặp mỗi 60 giây và khi máy resume.
 * `closeDueWeeks` tự gọi `getDatabase()` bên trong nên đổi Data Path vẫn đúng DB hiện tại.
 */
export function startRevenueWeekScheduler(): void {
  if (timer) {
    return
  }
  runDueWeekCloseOnce(defaultDeps)
  timer = setInterval(() => {
    runDueWeekCloseOnce(defaultDeps)
  }, 60_000)
  timer.unref?.()
  resumeHandler = () => {
    runDueWeekCloseOnce(defaultDeps)
  }
  powerMonitor.on('resume', resumeHandler)
}

export function stopRevenueWeekScheduler(): void {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
  if (resumeHandler) {
    powerMonitor.removeListener('resume', resumeHandler)
    resumeHandler = null
  }
}
