import { describe, expect, it, vi } from 'vitest'
import { runDueWeekCloseOnce } from '../src/main/services/revenueWeekScheduler'
import type { RevenueWeekCloseDeps } from '../src/main/services/revenueWeekScheduler'

function makeDeps(closed: string | null) {
  return {
    closeDueWeeks: vi.fn<(now?: Date) => { closed: string | null }>(() => ({ closed })),
    broadcastRevenueChanged: vi.fn<() => void>(),
    logError: vi.fn<(message: string, error?: unknown) => void>()
  }
}

describe('runDueWeekCloseOnce (broadcast khi chốt tuần)', () => {
  it('chốt được một tuần thì broadcast đúng một lần', () => {
    const deps = makeDeps('2026-11-16')
    const result = runDueWeekCloseOnce(deps, new Date('2026-11-23T00:00:00.000Z'))

    expect(result).toEqual({ closed: '2026-11-16' })
    expect(deps.closeDueWeeks).toHaveBeenCalledTimes(1)
    expect(deps.broadcastRevenueChanged).toHaveBeenCalledTimes(1)
    expect(deps.logError).not.toHaveBeenCalled()
  })

  it('không có tuần đến hạn thì KHÔNG broadcast', () => {
    const deps = makeDeps(null)
    const result = runDueWeekCloseOnce(deps, new Date('2026-11-23T00:00:00.000Z'))

    expect(result).toEqual({ closed: null })
    expect(deps.broadcastRevenueChanged).not.toHaveBeenCalled()
  })

  it('chốt tuần lỗi thì ghi log, không broadcast và không ném lỗi ra ngoài', () => {
    const deps: RevenueWeekCloseDeps = {
      closeDueWeeks: vi.fn<(now?: Date) => { closed: string | null }>(() => {
        throw new Error('db locked')
      }),
      broadcastRevenueChanged: vi.fn<() => void>(),
      logError: vi.fn<(message: string, error?: unknown) => void>()
    }

    const result = runDueWeekCloseOnce(deps, new Date('2026-11-23T00:00:00.000Z'))

    expect(result).toEqual({ closed: null })
    expect(deps.logError).toHaveBeenCalledTimes(1)
    expect(deps.broadcastRevenueChanged).not.toHaveBeenCalled()
  })
})
