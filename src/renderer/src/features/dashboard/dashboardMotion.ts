import { useEffect, useRef, useState } from 'react'

/**
 * Khai báo tối thiểu phần DOM mà module này dùng, để tests chạy bằng Node
 * (tsconfig.node.json không bật lib DOM) import được file — cùng mẫu với state/theme.ts.
 */
interface ReducedMotionQueryList {
  matches: boolean
  addEventListener(type: 'change', listener: () => void): void
  removeEventListener(type: 'change', listener: () => void): void
}

interface MotionWindow {
  matchMedia(query: string): ReducedMotionQueryList
  requestAnimationFrame(callback: (time: number) => void): number
  cancelAnimationFrame(handle: number): void
  setTimeout(callback: () => void, ms: number): number
  clearTimeout(handle: number): void
}

function getMotionWindow(): MotionWindow | null {
  return (globalThis as { window?: MotionWindow }).window ?? null
}

/** Thời gian animation_dashboard (ms) dùng chung cho JS và để CSS khớp. */
export const BAR_DURATION_MS = 600
export const BAR_STAGGER_MS = 45
export const BAR_REVEAL_MS = 700
export const DONUT_SEGMENT_MS = 600
export const DONUT_STEP_MS = 200
export const GOAL_DURATION_MS = 700
export const GOAL_DELAY_MS = 100
export const DONUT_COUNT_MS = 1000

export interface SizeSnapshot {
  width: number
  height: number
}

/** Chỉ resize biểu đồ khi kích thước host thật sự đổi (tránh resize ngay lần observe đầu cắt animation khởi tạo). */
export function shouldResize(prev: SizeSnapshot | null, next: SizeSnapshot): boolean {
  if (!prev) {
    return next.width > 0 && next.height > 0
  }
  return prev.width !== next.width || prev.height !== next.height
}

/** Người dùng có tắt hiệu ứng động của hệ điều hành hay không; đọc đồng bộ lúc khởi tạo để không nháy. */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(
    () => getMotionWindow()?.matchMedia('(prefers-reduced-motion: reduce)').matches ?? false
  )
  useEffect(() => {
    const media = getMotionWindow()?.matchMedia('(prefers-reduced-motion: reduce)')
    if (!media) {
      return
    }
    const onChange = (): void => setReduced(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])
  return reduced
}

/** Đường cong vào êm: 0 → 0, 1 → 1, tăng dần; giá trị ngoài [0, 1] bị kẹp. */
export function easeOutCubic(p: number): number {
  const clamped = Math.min(1, Math.max(0, p))
  return 1 - Math.pow(1 - clamped, 3)
}

interface CountUpOptions {
  duration: number
  delay?: number
  enabled: boolean
}

/**
 * Đếm từ 0 tới `target` bằng requestAnimationFrame sau `delay` (khi enabled và target > 0,
 * không reduced-motion). Xong một lượt thì mọi thay đổi target đặt thẳng giá trị, không chạy lại.
 */
export function useCountUp(target: number, opts: CountUpOptions): number {
  const reduced = usePrefersReducedMotion()
  const { duration, delay = 0, enabled } = opts
  const active = enabled && !reduced && target > 0
  const [value, setValue] = useState<number>(() => (active ? 0 : target))
  const targetRef = useRef(target)
  targetRef.current = target
  const doneRef = useRef(false)

  useEffect(() => {
    if (!enabled || reduced || targetRef.current <= 0) {
      doneRef.current = true
      setValue(targetRef.current)
      return
    }
    if (doneRef.current) {
      setValue(targetRef.current)
      return
    }
    let raf = 0
    let timeout = 0
    let start = 0
    const finish = (): void => {
      doneRef.current = true
      setValue(targetRef.current)
    }
    const frame = (now: number): void => {
      if (!start) start = now
      const progress = duration > 0 ? (now - start) / duration : 1
      if (progress >= 1) {
        finish()
        return
      }
      setValue(targetRef.current * easeOutCubic(progress))
      const currentWindow = getMotionWindow()
      if (currentWindow) {
        raf = currentWindow.requestAnimationFrame(frame)
      }
    }
    setValue(0)
    const motionWindow = getMotionWindow()
    timeout = motionWindow ? motionWindow.setTimeout(() => {
      raf = motionWindow.requestAnimationFrame(frame)
    }, delay) : 0
    return () => {
      if (motionWindow) {
        motionWindow.clearTimeout(timeout)
        if (raf) motionWindow.cancelAnimationFrame(raf)
      }
    }
    // Chỉ chạy một lượt khi mount; target đổi giữa chừng đọc qua targetRef như thiết kế.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!active && !doneRef.current) {
    // Trạng thái trống/tắt animation: luôn hiện giá trị cuối.
    return target
  }
  return value
}
