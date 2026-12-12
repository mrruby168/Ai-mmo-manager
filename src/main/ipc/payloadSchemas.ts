import { z } from 'zod'
import { PROJECT_CATEGORIES, PROJECT_STATUSES, WEB_SEARCH_PROVIDERS } from '@shared/constants'
import { PROJECT_COST_FILTERS, PROJECT_DEADLINE_FILTERS } from '@shared/projectList'
import { NEWS_CACHE_TTL_OPTIONS_MS } from '@shared/types'
import {
  aiModeSchema,
  appearanceSchema,
  isHttpUrl,
  newsManualInputSchema,
  providerSaveJsonSchema,
  providerSaveSchema,
  providerTestSchema,
  stepInputSchema,
  targetInputSchema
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
      providerId: z.string().trim().min(1).max(100),
      modelId: z.string().trim().min(1).max(200),
      attachment: chatAttachmentPayload.optional()
    })
    .refine((value) => value.text.length > 0 || Boolean(value.attachment), {
      message: 'Tin nhắn không được rỗng',
      path: ['text']
    }),
  z.object({ choiceId: z.string().trim().min(1).max(64) })
])

export const actionIdPayload = z.object({ actionId: z.string().trim().min(1).max(64) })

/** `ai:cancel` accepts nothing (hủy tất cả), `{}` hoặc một kênh cụ thể. */
export const aiCancelPayload = z
  .object({ channel: z.enum(['news', 'scan', 'chat']).optional() })
  .optional()

/** FIX 3: kênh cần lấy Activity Log. */
export const aiLogPayload = z.object({ channel: z.enum(['news', 'scan', 'chat']) })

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

/* ---------- revenue ---------- */

export const revenueListPayload = z
  .object({ projectId: z.string().trim().min(1).max(64).optional() })
  .optional()

export const revenueGetPayload = z.object({ id: z.number().int().positive() })

export const revenueSavePayload = z.object({
  input: z.unknown(),
  id: z.number().int().positive().optional()
})

export const revenueDeletePayload = z.object({ id: z.number().int().positive() })

export const revenueAttachEvidencePayload = z.object({ revenueId: z.number().int().positive() })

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

export const dashboardCreateTargetPayload = z.object({ input: targetInputSchema })

export const dashboardUpdateTargetPayload = z.object({
  id: z.number().int().positive(),
  input: targetInputSchema.partial()
})

export const dashboardDeleteTargetPayload = z.object({ id: z.number().int().positive() })

/* ---------- news ---------- */

export const newsTogglePayload = z.object({
  id: z.number().int().positive(),
  isDone: z.boolean()
})

export const newsImportConfirmPayload = z.object({
  token: z.string().trim().min(1).max(64)
})

/** v0.1.4: mode Check News do renderer chọn; bỏ trống = mode mặc định. `force` = bỏ qua cache. */
export const newsCheckPayload = z.object({
  mode: z.enum(['daily', 'full']).optional(),
  force: z.boolean().optional()
})

/* ---------- news manual CRUD (No AI Mode) ---------- */

export const newsCreatePayload = z.object({ input: newsManualInputSchema })

export const newsUpdatePayload = z.object({
  id: z.number().int().positive(),
  input: newsManualInputSchema
})

export const newsDeletePayload = z.object({ id: z.number().int().positive() })

/* ---------- scan ---------- */

export const scanStartPayload = z.object({
  text: z.string().min(1, 'Nội dung không được rỗng').max(1_000_000),
  fileName: z.string().trim().min(1).max(255).optional()
})

export const scanSubmitPayload = z.object({
  names: z.array(z.string().trim().min(1).max(200)).min(1, 'Chưa chọn dự án nào').max(100),
  /** Loại người dùng chọn cho từng dự án "insufficient" được thêm (khoá theo name key). */
  categories: z.record(z.string().trim().min(1).max(200), z.enum(PROJECT_CATEGORIES)).optional()
})

/* ---------- settings / providers ---------- */

export const appearancePayload = z.object({ appearance: appearanceSchema })

export const aiModePayload = z.object({ aiMode: aiModeSchema })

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

export const taskSelectionPayload = z.object({
  task: z.enum(['news', 'scan']),
  selection: z
    .object({
      providerId: z.string().trim().min(1).max(100),
      modelId: z.string().trim().min(1).max(200)
    })
    .nullable()
})

/** FIX 2: chuỗi A1–A3 của một tác vụ + TTL cache News (chỉ áp dụng cho News). */
export const modelConfigPayload = z.object({
  task: z.enum(['news', 'scan', 'chat']),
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
    ),
  newsCacheTtlMs: z
    .number()
    .refine((value) => (NEWS_CACHE_TTL_OPTIONS_MS as readonly number[]).includes(value), {
      message: 'TTL cache News phải là 1 phút, 3 giờ hoặc 8 giờ'
    })
    .optional()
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

/* ---------- news scan modes (v0.1.4) ---------- */

export const newsScanSavePayload = z.object({
  newsScan: z.object({
    defaultMode: z.enum(['daily', 'full']),
    dailyMinIntervalHours: z.union([z.literal(3), z.literal(12), z.literal(24)]),
    dailyWindowDays: z.union([z.literal(1), z.literal(2), z.literal(3)])
  })
})

/* ---------- app ---------- */

export const appOpenExternalPayload = z.object({
  url: z.string().max(2048).refine(isHttpUrl, 'Chỉ mở được link http:// hoặc https://')
})
