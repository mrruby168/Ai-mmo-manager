import { z } from 'zod'
import { PROJECT_CATEGORIES } from './constants'
import { isWeekStart } from './week'

/**
 * Định dạng file sao lưu “Doanh thu & lịch sử hoạt động” (phiên bản 1.0).
 * Dự án được tham chiếu bằng (category, projectName) vì id đổi khi nhập danh sách dự án;
 * không xuất week_end, id nội bộ hay meta.
 */

export const FINANCE_KIND = 'mmo-manager-finance' as const
export const FINANCE_SCHEMA_VERSION = '1.0' as const

export const FINANCE_LIMITS = {
  revenueDays: 200_000,
  weekTargets: 1_000,
  closedWeeks: 1_000,
  closedWeekRows: 5_000,
  activities: 20_000
} as const

const categorySchema = z.enum(PROJECT_CATEGORIES)

const isoDateTime = z
  .string()
  .trim()
  .min(1)
  .refine((value) => Number.isFinite(Date.parse(value)), 'Phải là chuỗi ISO ngày giờ hợp lệ')

function isRealDateOnly(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) {
    return false
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() + 1 === month && date.getUTCDate() === day
}

export const financeDaySchema = z
  .object({
    category: categorySchema,
    projectName: z.string().trim().min(1).max(200),
    day: z
      .string()
      .trim()
      .refine(isRealDateOnly, 'Ngày phải đúng định dạng YYYY-MM-DD và có thật'),
    amountUsd: z.number().finite().min(0).max(1_000_000_000),
    note: z.string().max(2000).default('')
  })
  .strict()

export const financeWeekTargetSchema = z
  .object({
    weekStart: z
      .string()
      .trim()
      .refine((value) => isRealDateOnly(value) && isWeekStart(value), 'weekStart phải là Thứ Hai (YYYY-MM-DD)'),
    targetUsd: z.number().finite().min(0).max(1_000_000_000).nullable()
  })
  .strict()

export const financeClosedRowSchema = z
  .object({
    category: categorySchema,
    projectName: z.string().trim().min(1).max(200),
    amountUsd: z.number().finite().min(0).max(1_000_000_000)
  })
  .strict()

export const financeClosedWeekSchema = z
  .object({
    weekStart: z
      .string()
      .trim()
      .refine((value) => isRealDateOnly(value) && isWeekStart(value), 'weekStart phải là Thứ Hai (YYYY-MM-DD)'),
    totalUsd: z.number().finite().min(0).max(1_000_000_000_000),
    closedAt: isoDateTime,
    targetUsd: z.number().finite().min(0).max(1_000_000_000).nullable(),
    rows: z.array(financeClosedRowSchema).max(FINANCE_LIMITS.closedWeekRows)
  })
  .strict()

export const financeActivitySchema = z
  .object({
    category: categorySchema.nullable(),
    content: z.string().trim().min(1).max(200),
    amountUsd: z.number().finite().min(-1_000_000).max(1_000_000).nullable(),
    createdAt: isoDateTime,
    updatedAt: isoDateTime
  })
  .strict()

export const financeBackupSchema = z
  .object({
    schemaVersion: z.literal(FINANCE_SCHEMA_VERSION),
    kind: z.literal(FINANCE_KIND),
    exportedAt: isoDateTime,
    revenueDays: z.array(financeDaySchema).max(FINANCE_LIMITS.revenueDays),
    weekTargets: z.array(financeWeekTargetSchema).max(FINANCE_LIMITS.weekTargets),
    closedWeeks: z.array(financeClosedWeekSchema).max(FINANCE_LIMITS.closedWeeks),
    activities: z.array(financeActivitySchema).max(FINANCE_LIMITS.activities)
  })
  .strict()

export type FinanceBackup = z.infer<typeof financeBackupSchema>
export type FinanceDay = z.infer<typeof financeDaySchema>
export type FinanceWeekTarget = z.infer<typeof financeWeekTargetSchema>
export type FinanceClosedWeek = z.infer<typeof financeClosedWeekSchema>
export type FinanceClosedRow = z.infer<typeof financeClosedRowSchema>
export type FinanceActivity = z.infer<typeof financeActivitySchema>

export function defaultFinanceFileName(now: Date = new Date()): string {
  const year = now.getUTCFullYear()
  const month = String(now.getUTCMonth() + 1).padStart(2, '0')
  const day = String(now.getUTCDate()).padStart(2, '0')
  return `mmo-manager-finance-${year}-${month}-${day}.json`
}
