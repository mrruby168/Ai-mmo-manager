import type {
  CostType,
  ProjectCategory,
  ProjectOrigin,
  ProjectStatus,
  ProviderType,
  VerificationState,
  WebSearchProvider
} from './constants'
import type { ProjectListQuery, ProjectListResult } from './projectList'
import type { TabId } from './tabs'

export interface SocialLinks {
  x?: string
  discord?: string
  telegram?: string
  other?: string[]
}

export interface Project {
  id: string
  category: ProjectCategory
  name: string
  nameKey: string
  domainKey: string | null
  website: string | null
  socials: SocialLinks
  taskSummary: string
  howToJoin: string
  startDate: string | null
  endDate: string | null
  costType: CostType
  costAmountUsd: number | null
  status: ProjectStatus
  verification: VerificationState
  sources: string[]
  logoPath: string | null
  notes: string
  platformInfo: string
  revenueUsd: number
  origin: ProjectOrigin
  rowVersion: number
  createdAt: string
  updatedAt: string
}

export interface ProjectInput {
  category: ProjectCategory
  name: string
  website?: string | null
  socials?: SocialLinks
  taskSummary?: string
  howToJoin?: string
  startDate?: string | null
  endDate?: string | null
  costType?: CostType
  costAmountUsd?: number | null
  status?: ProjectStatus
  verification?: VerificationState
  sources?: string[]
  notes?: string
  platformInfo?: string
  revenueUsd?: number
}

/** Một bước tiến trình của hạng mục (bảng `project_steps`). */
export interface ProjectStep {
  id: number
  projectId: string
  title: string
  content: string
  createdAt: string
  updatedAt: string
}

/** Dòng hạng mục trong một tuần doanh thu (đã chốt hoặc tuần hiện tại). */
export interface RevenueWeekRow {
  projectId: string
  projectName: string
  category: ProjectCategory
  amountUsd: number
  /** Cộng dồn của hạng mục tính đến tuần đang xem. */
  cumulativeUsd: number
  /** `unattributed` = dữ liệu cũ không gắn hạng mục; chỉ xem, không mở được chi tiết. */
  kind?: 'project' | 'unattributed'
}

/** Một tuần doanh thu để hiển thị ở tab Doanh thu. */
export interface RevenueWeekView {
  weekStart: string
  weekEnd: string
  isCurrent: boolean
  /** Tuần đã có bản ghi chốt trong `revenue_weeks` (bất biến, đọc từ snapshot). */
  closed: boolean
  /** Mục tiêu của tuần đang xem: ảnh chụp lúc chốt, hoặc kế thừa từ tuần đặt gần nhất (chưa chốt). */
  targetUsd: number | null
  rows: RevenueWeekRow[]
  /** Tổng doanh thu của tuần đang xem. */
  totalUsd: number
  /** Tổng cộng dồn mọi tuần tính đến tuần đang xem. */
  cumulativeUsd: number
}

/** Bản ghi một tuần đã chốt (bảng `revenue_weeks`). */
export interface RevenueWeekSummary {
  weekStart: string
  weekEnd: string
  totalUsd: number
  closedAt: string
  /** Ảnh chụp mục tiêu lúc chốt; NULL với tuần chốt trước migration v4. */
  targetUsd: number | null
}

/** Một ngày doanh thu của một hạng mục (bảng `revenue_days`). */
export interface RevenueDayEntry {
  day: string
  amountUsd: number
  note: string
}

/** Chi tiết doanh thu theo ngày của một hạng mục trong một tuần (đợt D). */
export interface RevenueProjectWeekDays {
  weekStart: string
  closed: boolean
  /** Chỉ tuần hiện tại chưa chốt mới sửa được. */
  editable: boolean
  days: RevenueDayEntry[]
}

/** Tổng hợp số liệu Dashboard (đợt D), tính toàn bộ ở main process. */
export interface DashboardSummary {
  today: { totalUsd: number; yesterdayTotalUsd: number }
  week: {
    weekStart: string
    weekEnd: string
    totalUsd: number
    lastWeekTotalUsd: number
    targetUsd: number | null
  }
  /** 8 tuần gần nhất (7 tuần trước + tuần hiện tại), cũ → mới. */
  weeks: Array<{ weekStart: string; totalUsd: number; closed: boolean; isCurrent: boolean }>
  /** Tỷ trọng doanh thu tuần hiện tại theo mảng, thứ tự Sales / MMO / AI Work. */
  shares: Array<{ category: ProjectCategory; totalUsd: number; percent: number }>
  /** Lịch sử hoạt động mới nhất trước (giới hạn 50 dòng). */
  activities: ActivityLogEntry[]
}

export interface FinanceImportPreview {
  canceled: boolean
  filePath: string | null
  dryRun: boolean
  revenueDays: { toAdd: number; skippedExisting: number; overwritten: number; skippedClosedWeek: number }
  weekTargets: { toAdd: number; skippedExisting: number; overwritten: number }
  closedWeeks: { toAdd: number; skippedAlreadyClosed: number }
  activities: { toAdd: number; skippedDuplicate: number }
  unresolvedProjects: string[]
  unresolvedTotal: number
  backupPath: string | null
}

/** Một dòng lịch sử hoạt động trên Dashboard (bảng `activity_logs`), chỉ để hiển thị/ghi nhớ. */
export interface ActivityLogEntry {
  id: string
  category: ProjectCategory | null
  content: string
  amountUsd: number | null
  createdAt: string
  updatedAt: string
}

export interface ProviderModel {
  id: string
  label: string
  supportsWebSearch: boolean
  supportsTools: boolean
  costTier: 'free' | 'paid'
}

export interface ProviderConfig {
  id: string
  type: ProviderType
  name: string
  baseUrl: string | null
  models: ProviderModel[]
}

export interface ModelSelection {
  providerId: string
  modelId: string
}

/** Chuỗi model của Chat (A1 → A2 → A3). */
export type ModelTask = 'chat'

/** Chuỗi 0–3 model, không trùng, thứ tự = A1, A2, A3. */
export type ModelChain = ModelSelection[]

export interface TaskModels {
  chat: ModelChain
}

export interface AiSettings {
  providers: ProviderConfig[]
  /** Chat Box selection, also A1 of the Chat chain. */
  lastSelection: ModelSelection | null
  /** Chuỗi model dự phòng của Chat (A1 → A2 → A3). */
  taskModels: TaskModels
}

export interface AppearanceSettings {
  fontFamily: string
  fontSize: number
  fontWeight: number
}

/** D2: cấu hình Web Search của app (API key nằm trong secretStore, không ở đây). */
export interface WebSearchSettings {
  provider: WebSearchProvider
  /** Chỉ dùng cho SearXNG; null với provider khác. */
  baseUrl: string | null
}

export interface WebSearchView extends WebSearchSettings {
  hasApiKey: boolean
}

export interface WebSearchTestResult {
  ok: boolean
  message: string
  resultCount: number
}

export interface AppSettings {
  schemaVersion: 1
  dataPath: string
  appearance: AppearanceSettings
  ai: AiSettings
  webSearch: WebSearchSettings
}

export type LockOwner = 'none' | 'ai'

/** Kênh AI duy nhất còn lại: Chat. */
export type AiChannel = 'chat'

/** Tab nội dung có thể bị khóa/làm mờ theo tác vụ AI (Settings không nằm trong danh sách). */
export type LockScope = 'dashboard' | 'sales' | 'mmo' | 'ai_work' | 'revenue'

export interface LockTask {
  taskId: string
  /** null = tác vụ cũ không khai báo kênh (xung đột với mọi tác vụ). */
  channel: AiChannel | null
  /** Tab bị tác vụ này khóa; rỗng = không khóa tab nào. */
  scopes: LockScope[]
  label: string
  startedAt: string
}

export interface LockState {
  owner: LockOwner
  taskId: string | null
  label: string | null
  startedAt: string | null
  userEditing: boolean
  /** Danh sách tác vụ đang chạy; tùy chọn để không phá vỡ payload cũ. */
  tasks?: LockTask[]
}

export interface AiProgress {
  taskId: string
  /** FIX 3: kênh của tiến trình, để trang News/Scan chỉ nghe đúng kênh mình. */
  channel?: AiChannel
  step: string
  done: number
  total: number
  message: string
}

/** FIX 3: một dòng Activity Log của News/Scan/Chat (không lưu qua lần khởi động lại). */
export type AiLogLevel = 'online' | 'step' | 'success' | 'warn' | 'error'

export interface AiLogEntry {
  id: string
  channel: AiChannel
  /** ISO timestamp. */
  at: string
  level: AiLogLevel
  text: string
}

export interface AiLogProgress {
  done: number
  total: number
  running: boolean
}

export interface AiLogSnapshot {
  entries: AiLogEntry[]
  progress: AiLogProgress
}

export interface AiLogEvent {
  channel: AiChannel
  /** Tác vụ mới bắt đầu: renderer xóa log cũ trước khi thêm `entry`. */
  reset: boolean
  entry: AiLogEntry | null
  progress: AiLogProgress
}

export interface IpcError {
  code: string
  message: string
}

export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: IpcError }

export interface ProjectImportSummaryItem {
  name: string
  project: Project | null
  duplicateOf: string | null
  warning?: string | null
  error: string | null
}

export interface ProjectImportSummary {
  results: ProjectImportSummaryItem[]
  addedCount: number
  duplicateCount: number
  failedCount: number
}

export interface LogoUpdateResult {
  project: Project
  logoUpdated: boolean
  message: string
}

export interface ExportResult {
  canceled: boolean
  filePath: string | null
  format: 'json' | 'txt'
  count: number
}

export interface ProviderView extends ProviderConfig {
  hasApiKey: boolean
}

export interface ProviderTestResult {
  ok: boolean
  message: string
  supportsTools: boolean
  supportsWebSearch: boolean
  /** Result of the real search probe; absent on old cached results. */
  webSearchProbe?: 'off' | 'used' | 'not_detected'
}

/** Ngữ cảnh tab/dự án đang mở khi gửi tin nhắn Chat (P7). */
export interface ChatContext {
  tab: TabId
  projectId?: string | null
}

export interface ChatChoice {
  id: string
  label: string
}

export interface ChatReply {
  message: string
  choices: ChatChoice[]
}

export type UpdatePhase = 'idle' | 'checking' | 'available' | 'downloading' | 'downloaded' | 'error'

export interface UpdateState {
  phase: UpdatePhase
  currentVersion: string
  latestVersion?: string
  percent?: number
  message?: string
  releaseUrl?: string
  portable?: boolean
  dataInsideInstallDir: boolean | null
}

/** Số tiền sẽ mất khi xoá một hạng mục (đợt Bước 1 chốt 2), để hiển thị trong hộp xác nhận. */
export interface ProjectDeletionImpact {
  currentWeekUsd: number
  pastWeeksUsd: number
  totalUsd: number
}

export interface FullEditWeek {
  weekStart: string
  closed: boolean
  projects: Array<{ projectId: string; projectName: string; days: RevenueDayEntry[] }>
  unattributedUsd: number
}

export interface FullEditWeekInput {
  weekStart: string
  days: Array<{ projectId: string; day: string; amountUsd: number; note: string }>
  unattributedUsd?: number
}

export type FullEditMetaInput =
  | { kind: 'step'; id: number; createdAt: string }
  | { kind: 'activity'; id: string; createdAt: string }
  | { kind: 'project'; id: string; createdAt: string; verification: VerificationState; sources: string[] }

export interface RendererApi {
  fullEdit: {
    get(): Promise<IpcResult<{ enabled: boolean }>>
    set(enabled: boolean): Promise<IpcResult<{ enabled: boolean; backupPath: string | null }>>
    getWeek(weekStart: string): Promise<IpcResult<FullEditWeek>>
    saveWeek(input: FullEditWeekInput): Promise<IpcResult<{ saved: boolean }>>
    saveMeta(input: FullEditMetaInput): Promise<IpcResult<{ saved: boolean }>>
  }
  projects: {
    list(category?: ProjectCategory): Promise<IpcResult<Project[]>>
    listPage(query: ProjectListQuery): Promise<IpcResult<ProjectListResult>>
    get(id: string): Promise<IpcResult<Project | null>>
    getDeletionImpact(id: string): Promise<IpcResult<ProjectDeletionImpact>>
    create(input: unknown): Promise<IpcResult<Project>>
    update(id: string, input: unknown, expectedRowVersion?: number): Promise<IpcResult<Project>>
    remove(id: string): Promise<IpcResult<{ id: string }>>
    setLogo(payload: { id: string; sourcePath?: string; autoFetch?: boolean }): Promise<IpcResult<LogoUpdateResult>>
    importJson(payload: { json?: string; filePath?: string; pickFile?: boolean }): Promise<IpcResult<ProjectImportSummary & { canceled: boolean }>>
    export(payload: { format: 'json' | 'txt'; chooseLocation?: boolean }): Promise<IpcResult<ExportResult>>
  }
  steps: {
    list(projectId: string): Promise<IpcResult<ProjectStep[]>>
    create(projectId: string, input: { title: string; content?: string }): Promise<IpcResult<ProjectStep>>
    update(id: number, input: { title: string; content?: string }): Promise<IpcResult<ProjectStep>>
    remove(id: number): Promise<IpcResult<{ id: number }>>
  }
  revenueWeeks: {
    list(limit?: number): Promise<IpcResult<RevenueWeekSummary[]>>
    get(weekStart?: string, includeZero?: boolean): Promise<IpcResult<RevenueWeekView>>
    getProjectDays(projectId: string, weekStart: string): Promise<IpcResult<RevenueProjectWeekDays>>
    saveProjectDays(
      projectId: string,
      weekStart: string,
      days: RevenueDayEntry[]
    ): Promise<IpcResult<RevenueProjectWeekDays>>
    setWeekTarget(
      weekStart: string,
      targetUsd: number
    ): Promise<IpcResult<{ weekStart: string; targetUsd: number | null }>>
    clearWeekTarget(weekStart: string): Promise<IpcResult<{ weekStart: string; targetUsd: number | null }>>
  }
  dashboard: {
    getSummary(): Promise<IpcResult<DashboardSummary>>
  }
  activity: {
    list(limit?: number): Promise<IpcResult<ActivityLogEntry[]>>
    create(input: { category: ProjectCategory; content: string; amountUsd: number }): Promise<IpcResult<ActivityLogEntry>>
    update(
      id: string,
      input: { category?: ProjectCategory; content?: string; amountUsd?: number; createdAt?: string }
    ): Promise<IpcResult<ActivityLogEntry>>
    createMany(input: {
      items: Array<{ category: ProjectCategory; content: string; amountUsd: number }>
    }): Promise<IpcResult<ActivityLogEntry[]>>
    remove(id: string): Promise<IpcResult<{ id: string }>>
  }
  finance: {
    export(input: { chooseLocation: boolean }): Promise<
      IpcResult<{
        canceled: boolean
        filePath: string | null
        counts: { revenueDays: number; weekTargets: number; closedWeeks: number; activities: number }
      }>
    >
    import(input: {
      pickFile?: boolean
      filePath?: string
      json?: string
      dryRun: boolean
      overwrite: boolean
      skipUnresolved: boolean
    }): Promise<IpcResult<FinanceImportPreview>>
  }
  chat: {
    send(payload: {
      text: string
      /** Tương thích ngược: Chat dùng chuỗi trong Settings, hai trường này bị bỏ qua nếu có gửi. */
      providerId?: string
      modelId?: string
      /** FIX 4: tệp văn bản đính kèm (≤ 1 MB), chỉ gửi một tệp mỗi tin nhắn. */
      attachment?: { name: string; text: string }
      context?: ChatContext
    }): Promise<IpcResult<ChatReply>>
    choose(choiceId: string): Promise<IpcResult<ChatReply>>
    newSession(): Promise<IpcResult<{ ok: boolean }>>
    cancelTask(channel?: AiChannel): Promise<IpcResult<{ canceled: boolean }>>
  }
  ai: {
    /** FIX 3: lấy lại Activity Log + tiến trình của một kênh khi mở/chuyển tab. */
    getLog(channel: AiChannel): Promise<IpcResult<AiLogSnapshot>>
  }
  settings: {
    get(): Promise<IpcResult<AppSettings>>
    setAppearance(appearance: AppearanceSettings): Promise<IpcResult<AppSettings>>
    setLastSelection(selection: ModelSelection): Promise<IpcResult<AppSettings>>
    setModelConfig(input: { chain: ModelChain }): Promise<IpcResult<AppSettings>>
    setDataPath(payload: { path: string; copyExisting: boolean }): Promise<IpcResult<AppSettings>>
    chooseDataPath(): Promise<IpcResult<{ canceled: boolean; path: string | null }>>
    openDataFolder(): Promise<IpcResult<{ opened: boolean }>>
    providers(): Promise<IpcResult<ProviderView[]>>
    saveProvider(input: unknown): Promise<IpcResult<ProviderView[]>>
    deleteProvider(id: string): Promise<IpcResult<ProviderView[]>>
    parseProviderJson(json: string): Promise<IpcResult<{ providers: ProviderConfig[]; errors: string[] }>>
    testProvider(payload: {
      providerId?: string
      modelId: string
      draft?: {
        type: ProviderType
        baseUrl?: string | null
        apiKey?: string
        headers?: Record<string, string>
        supportsWebSearch?: boolean
      }
    }): Promise<IpcResult<ProviderTestResult>>
    exportConfig(): Promise<IpcResult<ExportResult>>
    webSearch(): Promise<IpcResult<WebSearchView>>
    saveWebSearch(input: {
      provider: WebSearchProvider
      baseUrl?: string | null
      apiKey?: string
    }): Promise<IpcResult<WebSearchView>>
    testWebSearch(input?: {
      provider?: WebSearchProvider
      baseUrl?: string | null
      apiKey?: string
    }): Promise<IpcResult<WebSearchTestResult>>
  }
  lock: {
    get(): Promise<IpcResult<LockState>>
    beginUserEditing(): Promise<IpcResult<LockState>>
    endUserEditing(): Promise<IpcResult<LockState>>
  }
  app: {
    openExternal(url: string): Promise<IpcResult<{ opened: boolean }>>
  }
  update: {
    getState(): Promise<IpcResult<UpdateState>>
    download(): Promise<IpcResult<{ downloaded: boolean }>>
    install(): Promise<IpcResult<{ installed: boolean } | { error: string }>>
    openRelease(): Promise<IpcResult<{ opened: boolean }>>
  }
  events: {
    onFullEditChanged(listener: (payload: { enabled: boolean }) => void): () => void
    onLockChanged(listener: (state: LockState) => void): () => void
    onDataChanged(listener: (payload: { entity: string }) => void): () => void
    onAiProgress(listener: (progress: AiProgress) => void): () => void
    onAiLog(listener: (event: AiLogEvent) => void): () => void
    onUpdateState(listener: (state: UpdateState) => void): () => void
  }
}
