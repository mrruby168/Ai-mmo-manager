import { z } from 'zod'
import {
  COST_TYPES,
  FONT_SIZE_RANGE,
  FONT_WEIGHT_RANGE,
  PROJECT_CATEGORIES,
  PROJECT_STATUSES,
  PROVIDER_TYPES,
  SAFE_FONT_FAMILIES,
  VERIFICATION_STATES
} from './constants'

export function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

const httpUrl = z
  .string()
  .trim()
  .max(2048)
  .refine(isHttpUrl, 'URL phải bắt đầu bằng http:// hoặc https://')

const optionalUrl = z
  .string()
  .trim()
  .max(2048)
  .nullable()
  .optional()
  .refine((value) => !value || isHttpUrl(value), 'URL phải bắt đầu bằng http:// hoặc https://')

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày phải có dạng YYYY-MM-DD')

export const socialLinksSchema = z.object({
  x: optionalUrl,
  discord: optionalUrl,
  telegram: optionalUrl,
  other: z.array(httpUrl).max(10).optional()
})

/** Một bước tiến trình của hạng mục. `createdAt` chỉ dùng khi nhập JSON cũ (giữ mốc gốc). */
export const stepInputSchema = z.object({
  title: z.string().trim().min(1, 'Tiêu đề bước không được rỗng').max(200),
  content: z.string().max(5000).default(''),
  createdAt: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .refine((value) => {
      const time = Date.parse(value)
      if (!Number.isFinite(time)) {
        return false
      }
      const year = new Date(time).getUTCFullYear()
      return year >= 2000 && year <= 2100
    }, 'Ngày tạo bước không hợp lệ')
    .optional()
})

export const projectImportItemSchema = z
  .object({
    category: z.enum(PROJECT_CATEGORIES, {
      message: 'category phải là event_mmo (Sales), airdrop (MMO) hoặc ai_work (AI Work)'
    }),
    name: z.string().trim().min(1, 'Tên dự án không được rỗng').max(200),
    website: optionalUrl,
    socials: socialLinksSchema.optional(),
    taskSummary: z.string().max(5000).optional(),
    howToJoin: z.string().max(5000).optional(),
    startDate: dateOnly.nullable().optional(),
    endDate: dateOnly.nullable().optional(),
    costType: z.enum(COST_TYPES).optional(),
    costAmountUsd: z.number().min(0).max(1_000_000).nullable().optional(),
    status: z.enum(PROJECT_STATUSES).optional(),
    verification: z.enum(VERIFICATION_STATES).optional(),
    sources: z.array(httpUrl).max(20).optional(),
    notes: z.string().max(20_000).optional(),
    platformInfo: z.string().max(5000).optional(),
    revenueUsd: z.number().min(0).max(1_000_000_000).optional(),
    steps: z.array(stepInputSchema).max(200, 'Hạng mục có quá 200 bước (tối đa 200)').optional()
  })
  .superRefine((value, ctx) => {
    if (value.costType === 'paid' && (value.costAmountUsd === null || value.costAmountUsd === undefined)) {
      ctx.addIssue({ code: 'custom', path: ['costAmountUsd'], message: 'Dự án có phí phải nhập số tiền USD' })
    }
    if (value.startDate && value.endDate && value.startDate > value.endDate) {
      ctx.addIssue({ code: 'custom', path: ['endDate'], message: 'Ngày kết thúc phải sau ngày bắt đầu' })
    }
  })

export const projectImportSchema = z.object({
  schemaVersion: z.literal('1.0'),
  projects: z.array(projectImportItemSchema).min(1).max(500)
})

export const modelConfigSchema = z.object({
  id: z.string().trim().min(1).max(200),
  label: z.string().trim().min(1).max(200),
  supportsWebSearch: z.boolean().default(false),
  supportsTools: z.boolean().default(false),
  costTier: z.enum(['free', 'paid']).default('free')
})

export const providerConfigSchema = z.object({
  id: z.string().trim().min(1).max(100),
  type: z.enum(PROVIDER_TYPES),
  name: z.string().trim().min(1).max(200),
  baseUrl: optionalUrl,
  models: z.array(modelConfigSchema).min(1).max(100)
})

const headersSchema = z.record(z.string().trim().min(1).max(100), z.string().max(4000))

export const importedProviderSchema = providerConfigSchema.extend({
  id: z.string().trim().min(1).max(100).optional(),
  apiKey: z.string().min(1).max(4000).optional(),
  headers: headersSchema.optional()
})

export const aiConfigImportSchema = z.object({
  schemaVersion: z.literal('1.0'),
  apiKey: z.string().min(1).max(4000).optional(),
  headers: headersSchema.optional(),
  providers: z.array(importedProviderSchema).min(1).max(10)
})

export const providerSaveSchema = z.object({
  provider: providerConfigSchema,
  apiKey: z.string().min(1).max(4000).optional(),
  headers: headersSchema.optional()
})

export const providerSaveJsonSchema = z.object({
  json: z.string().min(2).max(200_000)
})

export const providerTestSchema = z
  .object({
    /** Provider đã lưu (khi đang sửa). Provider mới chưa lưu thì bỏ trống và gửi `draft`. */
    providerId: z.string().trim().min(1).max(100).optional(),
    modelId: z.string().trim().min(1).max(200),
    /** Cấu hình đang nhập trong form (chưa lưu). Khóa/headers để trống thì dùng bản đã lưu của providerId. */
    draft: z
      .object({
        type: z.enum(PROVIDER_TYPES),
        baseUrl: optionalUrl,
        apiKey: z.string().min(1).max(4000).optional(),
        headers: headersSchema.optional(),
        supportsWebSearch: z.boolean().optional()
      })
      .optional()
  })
  .refine((value) => value.providerId !== undefined || value.draft !== undefined, {
    message: 'Thiếu providerId hoặc draft'
  })

export const appearanceSchema = z.object({
  fontFamily: z.enum(SAFE_FONT_FAMILIES),
  fontSize: z.number().int().min(FONT_SIZE_RANGE.min).max(FONT_SIZE_RANGE.max),
  fontWeight: z.number().int().min(FONT_WEIGHT_RANGE.min).max(FONT_WEIGHT_RANGE.max)
})

/** Mục tiêu Dashboard: người dùng điền tay, mọi số đều tuỳ chọn (để trống = không hiện tiến độ). */
/** Nhật ký hoạt động trên Dashboard: chỉ ghi nhớ, không cộng vào doanh thu. */
export const activityCreateSchema = z
  .object({
    category: z.enum(PROJECT_CATEGORIES),
    content: z.string().trim().min(1, 'Tên dự án không được rỗng').max(200),
    amountUsd: z.number().finite().positive('Số tiền phải lớn hơn 0').max(1_000_000)
  })
  .strict()

export const activityUpdateSchema = activityCreateSchema
  .omit({ category: true, content: true, amountUsd: true })
  .extend({
    category: z.enum(PROJECT_CATEGORIES).optional(),
    content: z.string().trim().min(1, 'Tên dự án không được rỗng').max(200).optional(),
    amountUsd: z.number().finite().positive('Số tiền phải lớn hơn 0').max(1_000_000).optional(),
    createdAt: z
      .string()
      .trim()
      .refine((value) => {
        const time = Date.parse(value)
        if (!Number.isFinite(time)) {
          return false
        }
        const year = new Date(time).getUTCFullYear()
        return year >= 2000 && year <= 2100
      }, 'Thời gian không hợp lệ')
      .optional()
  })
  .strict()

export const activityBatchSchema = z
  .object({
    items: z.array(activityCreateSchema).min(1).max(10, 'Tối đa 10 sự kiện mỗi lần thêm')
  })
  .strict()

export type ProjectImport = z.infer<typeof projectImportSchema>
export type ProjectImportItem = z.infer<typeof projectImportItemSchema>
export type AiConfigImport = z.infer<typeof aiConfigImportSchema>
export type StepInput = z.infer<typeof stepInputSchema>
export type ActivityCreateInput = z.infer<typeof activityCreateSchema>
export type ActivityUpdateInput = z.infer<typeof activityUpdateSchema>
export type ActivityBatchInput = z.infer<typeof activityBatchSchema>
