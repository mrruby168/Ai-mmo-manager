import { z } from 'zod'
import { PROJECT_CATEGORIES, PROJECT_STATUSES, VERIFICATION_STATES, WEB_SEARCH_PROVIDERS } from '@shared/constants'
import { TAB_IDS } from '@shared/tabs'
import { PROJECT_COST_FILTERS, PROJECT_DEADLINE_FILTERS } from '@shared/projectList'
import {
  activityBatchSchema,
  activityCreateSchema,
  activityUpdateSchema,
  appearanceSchema,
  isHttpUrl,
  providerSaveJsonSchema,
  providerSaveSchema,
  providerTestSchema,
  stepInputSchema
} from '@shared/schemas'

/**
 * Payload schemas shared by the IPC handlers and the contract tests.
 * Keeping them free of Electron imports lets `tests/ipcPayloads.test.ts`
 * parse exactly what `src/preload/index.ts` sends.
 */

/* ---------- chat ---------- */

/** FIX 4: tệp đính kèm Chat chỉ là văn bản, tối đa 1 MB. */
export const chatAttachmentPayload = z.object({
  name: z.string().trim().min(1, 'Tên tệp không được rỗng').max(200),
  text: z.string().max(1_000_000, 'Tệp lớn hơn 1 MB')
})

export const chatSendPayload = z.union([
  z
    .object({
      text: z.string().trim().max(60_000),
      providerId: z.string().trim().min(1).max(100).optional(),
      modelId: z.string().trim().min(1).max(200).optional(),
      attachment: chatAttachmentPayload.optional(),
      context: z
        .object({
          tab: z.enum(TAB_IDS),
          projectId: z.string().trim().min(1).max(64).nullable().optional()
        })
        .optional()
    })
    .refine((value) => value.text.length > 0 || Boolean(value.attachment), {
      message: 'Tin nhắn không được rỗng',
      path: ['text']
    }),
  z.object({ choiceId: z.string().trim().min(1).max(64) })
])

/** `ai:cancel` accepts nothing (hủy tất cả), `{}` hoặc kênh chat. */
export const aiCancelPayload = z
  .object({ channel: z.enum(['chat']).optional() })
  .optional()

/** Kênh cần lấy Activity Log. */
export const aiLogPayload = z.object({ channel: z.enum(['chat']) })

/* ---------- projects ---------- */

export const projectsIdPayload = z.object({ id: z.string().min(1).max(64) })

export const projectsListPayload = z.object({ category: z.enum(PROJECT_CATEGORIES).optional() }).optional()

export const projectsListPagePayload = z.object({
  category: z.enum(PROJECT_CATEGORIES),
  search: z.string().max(200),
  status: z.union([z.literal('all'), z.enum(PROJECT_STATUSES)]),
  cost: z.enum(PROJECT_COST_FILTERS),
  deadline: z.enum(PROJECT_DEADLINE_FILTERS),
  today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  page: z.number().int().min(1).max(1_000_000),
  pageSize: z.union([z.literal(20), z.literal(50), z.literal(100)])
})

export const projectsCreatePayload = z.object({ input: z.unknown() })

export const projectsUpdatePayload = z.object({
  id: z.string().min(1).max(64),
  input: z.unknown(),
  expectedRowVersion: z.number().int().positive().optional()
})

export const projectsSetLogoPayload = z
  .object({
    id: z.string().min(1).max(64),
    sourcePath: z.string().min(1).max(2048).optional(),
    autoFetch: z.boolean().optional()
  })
  .refine((value) => !(value.sourcePath && value.autoFetch), {
    message: 'Chọn ảnh từ máy hoặc lấy tự động, không dùng cả hai'
  })

export const projectsImportPayload = z
  .object({
    json: z.string().optional(),
    filePath: z.string().min(1).max(2048).optional(),
    pickFile: z.boolean().optional()
  })
  .refine((value) => [value.json, value.filePath, value.pickFile].filter(Boolean).length === 1, {
    message: 'Chọn đúng một cách nhập: dán JSON, chọn file hoặc mở hộp thoại chọn file'
  })

export const projectsExportPayload = z.object({
  format: z.enum(['json', 'txt']),
  chooseLocation: z.boolean().optional()
})

/* ---------- project steps / revenue weeks / dashboard (v0.2.0) ---------- */

export const stepsListPayload = z.object({ projectId: z.string().trim().min(1).max(64) })

export const stepsCreatePayload = z.object({
  projectId: z.string().trim().min(1).max(64),
  input: stepInputSchema
})

export const stepsUpdatePayload = z.object({
  id: z.number().int().positive(),
  input: stepInputSchema
})

export const stepsDeletePayload = z.object({ id: z.number().int().positive() })

export const revenueWeeksListPayload = z
  .object({ limit: z.number().int().min(1).max(520).optional() })
  .optional()

export const revenueWeeksGetPayload = z
  .object({
    weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    includeZero: z.boolean().optional()
  })
  .optional()

const revenueWeekStartPayload = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export const revenueGetProjectDaysPayload = z.object({
  projectId: z.string().trim().min(1).max(64),
  weekStart: revenueWeekStartPayload
})

export const revenueSaveProjectDaysPayload = z.object({
  projectId: z.string().trim().min(1).max(64),
  weekStart: revenueWeekStartPayload,
  days: z
    .array(
      z.object({
        day: revenueWeekStartPayload,
        amountUsd: z.number().min(0).max(1_000_000),
        note: z.string().max(100).optional()
      })
    )
    .max(7)
})

export const revenueSetWeekTargetPayload = z.object({
  weekStart: revenueWeekStartPayload,
  targetUsd: z.number().min(0).max(1_000_000)
})

export const revenueClearWeekTargetPayload = z.object({
  weekStart: revenueWeekStartPayload
})

export const activityListPayload = z
  .object({ limit: z.number().int().min(1).max(200).optional() })
  .optional()

export const activityCreatePayload = z.object({ input: activityCreateSchema })

export const activityUpdatePayload = z.object({
  id: z.string().trim().min(1).max(64),
  input: activityUpdateSchema
})

export const activityCreateManyPayload = z.object({ input: activityBatchSchema })

export const activityDeletePayload = z.object({ id: z.string().trim().min(1).max(64) })

export const financeExportPayload = z.object({ chooseLocation: z.boolean() })

export const financeImportPayload = z.object({
  pickFile: z.boolean().optional(),
  filePath: z.string().trim().min(1).max(1000).optional(),
  json: z.string().max(50 * 1024 * 1024).optional(),
  dryRun: z.boolean(),
  overwrite: z.boolean(),
  skipUnresolved: z.boolean()
})

/* ---------- settings / providers ---------- */

export const appearancePayload = z.object({ appearance: appearanceSchema })

export const dataPathPayload = z.union([
  z.object({ choose: z.literal(true) }),
  z.object({
    path: z.string().trim().min(1).max(1000),
    copyExisting: z.boolean().default(true)
  })
])

export const lastSelectionPayload = z.object({
  providerId: z.string().trim().min(1).max(100),
  modelId: z.string().trim().min(1).max(200)
})

/** Chuỗi A1–A3 của Chat. */
export const modelConfigPayload = z.object({
  chain: z
    .array(
      z.object({
        providerId: z.string().trim().min(1).max(100),
        modelId: z.string().trim().min(1).max(200)
      })
    )
    .max(3)
    .refine(
      (chain) => new Set(chain.map((item) => `${item.providerId}::${item.modelId}`)).size === chain.length,
      { message: 'Không chọn trùng model trong cùng một chuỗi' }
    )
})

export const providerSavePayload = z.union([providerSaveSchema, providerSaveJsonSchema])

export const providerDeletePayload = z.object({ id: z.string().trim().min(1).max(100) })

export const providerTestPayload = providerTestSchema

export const providerParseJsonPayload = providerSaveJsonSchema

/* ---------- web search (D2) ---------- */

const webSearchProviderSchema = z.enum(WEB_SEARCH_PROVIDERS)

export const webSearchSavePayload = z.object({
  provider: webSearchProviderSchema,
  baseUrl: z.string().trim().max(2048).nullable().optional(),
  apiKey: z.string().trim().max(4096).optional()
})

export const webSearchTestPayload = z.object({
  provider: webSearchProviderSchema.optional(),
  baseUrl: z.string().trim().max(2048).nullable().optional(),
  apiKey: z.string().trim().max(4096).optional()
})

/* ---------- app ---------- */

export const appOpenExternalPayload = z.object({
  url: z.string().max(2048).refine(isHttpUrl, 'Chỉ mở được link http:// hoặc https://')
})

/* ---------- toàn quyền sửa dữ liệu ---------- */

const projectIdValue = z.string().trim().min(1).max(64)
const usdValue = z.number().min(0).max(1_000_000)
const dayValue = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const createdAtValue = z.iso.datetime()

export const fullEditSetPayload = z.object({ enabled: z.boolean() })

export const revenueWeekOnlyPayload = z.object({ weekStart: dayValue })

export const fullEditWeekPayload = z.object({
  weekStart: dayValue,
  days: z
    .array(z.object({ projectId: projectIdValue, day: dayValue, amountUsd: usdValue, note: z.string().max(100) }))
    .max(20_000),
  unattributedUsd: usdValue.optional()
})

export const fullEditMetaPayload = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('step'), id: z.number().int().positive(), createdAt: createdAtValue }),
  z.object({ kind: z.literal('activity'), id: projectIdValue, createdAt: createdAtValue }),
  z.object({
    kind: z.literal('project'),
    id: projectIdValue,
    createdAt: createdAtValue,
    verification: z.enum(VERIFICATION_STATES),
    sources: z.array(z.string().refine(isHttpUrl, 'Nguồn phải là link http(s)')).max(20)
  })
])
