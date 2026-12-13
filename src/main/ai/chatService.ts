import type { AiMessage } from './types'
import { AiError } from './types'
import type { ChatChoice, ChatContext, ChatReply } from '@shared/types'
import { getSettings } from '../services/settingsStore'
import { buildTaskChain } from './providerService'
import type { TaskChain } from './providerService'
import { createFailoverClient } from './failoverClient'
import { runAiTask } from './aiTaskRunner'
import { runAgent } from './agentRunner'
import { getChatTools } from './tools'
import { buildChatSystemPrompt } from './prompts'
import { createSearchBudget } from './searchBudget'
import { loadSearchProvider } from '../services/webSearchService'
import { gmt7DateOnly } from '@shared/week'
import { getProject as repoGetProject } from '../db/projectsRepo'
import { logInfo } from '../services/logger'
import { enrichWithLinks } from './chatAdd'
import { buildAttachmentUserContent } from '@shared/chatAttachment'
import type { ChatAttachmentInput } from '@shared/chatAttachment'

const CHOICE_TTL_MS = 10 * 60 * 1000
const MAX_USER_CHARS = 30_000

interface ChatSession {
  messages: AiMessage[]
}

interface ChoiceContext {
  createdAt: number
  session: ChatSession
  question: string
  label: string
  context?: ChatContext
}

let session: ChatSession | null = null

const choiceStore = new Map<string, ChoiceContext>()

export function startNewChatSession(): void {
  session = null
}

function storeChoice(
  sessionSnapshot: ChatSession,
  question: string,
  choices: ChatChoice[],
  context?: ChatContext
): void {
  for (const choice of choices) {
    choiceStore.set(choice.id, {
      createdAt: Date.now(),
      session: { ...sessionSnapshot, messages: [...sessionSnapshot.messages] },
      question,
      label: choice.label,
      context
    })
  }
}

function pruneChoices(): void {
  const now = Date.now()
  for (const [id, context] of Array.from(choiceStore.entries())) {
    if (now - context.createdAt > CHOICE_TTL_MS) {
      choiceStore.delete(id)
    }
  }
}

function getSession(): ChatSession {
  if (!session) {
    session = { messages: [] }
  }
  return session
}

/**
 * Chat chỉ đọc (đợt D): dùng chuỗi A1–A3 trong Settings (AI chính là A1). Chuỗi rỗng hoặc mọi
 * model đều thiếu tool calling thì báo rõ để người dùng vào Model Configuration.
 */
function requireChatChain(): TaskChain {
  const a1 = getSettings().ai.taskModels.chat[0]
  if (!a1) {
    throw new AiError('model_not_found', 'Chưa chọn AI chính: vào Settings → Model Configuration')
  }
  const chain = buildTaskChain('chat', { requireTools: true })
  if (chain.candidates.length === 0) {
    const skippedText = chain.skipped.map((skip) => `${skip.label} (${skip.reason === 'tools' ? 'không hỗ trợ tool calling' : 'không có Web Search'})`).join(', ')
    throw new AiError(
      'unsupported',
      skippedText ? `Không có model nào trong chuỗi dùng được cho Chat: ${skippedText}` : 'Chưa chọn AI chính: vào Settings → Model Configuration'
    )
  }
  return chain
}

async function executeChatTurn(
  current: ChatSession,
  userContent: string,
  attachment?: ChatAttachmentInput,
  context?: ChatContext
): Promise<ChatReply> {
  const chain = requireChatChain()
  const searchProvider = loadSearchProvider()

  let activeNativeSearch = chain.nativeSearch
  const client = createFailoverClient(chain.candidates, {
    onOnline: (candidate) => {
      activeNativeSearch = candidate.supportsWebSearch
    },
    onSwap: (from, to, error) => logInfo(`Chat Box đổi model ${from.label} → ${to.label}: ${error.message}`)
  })
  const tools = getChatTools({
    search: searchProvider,
    budget: searchProvider ? createSearchBudget(8) : undefined
  })
  const system = buildChatSystemPrompt({
    tab: context?.tab,
    projectId: context?.projectId ?? null,
    projectName: context?.projectId ? (repoGetProject(context.projectId)?.name ?? null) : null,
    today: gmt7DateOnly(new Date())
  })

  // Chat chỉ đọc: không tạo LockScope, không làm mờ tab nào (skipLock vẫn cho Hủy tác vụ).
  return runAiTask(
    'Chat Box',
    'chat',
    async (outerSignal, reporter) => {
      reporter.report('Phân tích', 0, 1, 'Đang xử lý...')
      // Build the message inside the task so pasted links can be fetched with the
      // task's abort signal before the model is called.
      const enriched = await enrichWithLinks(userContent.slice(0, MAX_USER_CHARS), outerSignal)
      // FIX 4: tệp đính kèm được bọc thẻ dữ liệu và cắt ngắn trước khi vào ngữ cảnh.
      let content = buildAttachmentUserContent(enriched.text, attachment)
      // Đợt D: lượt Tra cứu dùng mốc thời gian do hệ thống chèn, model không tự đoán.
      if (content.trimStart().startsWith('Tra cứu')) {
        const shifted = new Date(Date.now() + 7 * 60 * 60 * 1000)
        const pad = (value: number): string => String(value).padStart(2, '0')
        const stamp = `${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}, ${pad(shifted.getUTCDate())}/${pad(
          shifted.getUTCMonth() + 1
        )}/${shifted.getUTCFullYear()}`
        content += `\n(Hệ thống: bây giờ là ${stamp} GMT+7 — dùng đúng mốc này cho dòng "Cập nhật lúc", không tự đoán ngày giờ.)`
      }
      const messages: AiMessage[] = [...current.messages, { role: 'user', content }]

      const result = await runAgent({
        client,
        system,
        messages,
        tools,
        // Failover tự chặn native search cho model không hỗ trợ (prepareRequest);
        // activeNativeSearch được cập nhật qua onOnline khi đổi model.
        enableWebSearch: activeNativeSearch || chain.candidates.some((candidate) => candidate.supportsWebSearch),
        maxTokens: 4096,
        signal: outerSignal
      })

      current.messages = result.messages

      if (result.outcome === 'completed') {
        return { message: result.text, choices: [] }
      }
      storeChoice(current, result.question, result.choices, context)
      return { message: result.question, choices: result.choices }
    },
    { skipLock: true }
  )
}

export async function sendChatMessage(input: {
  text: string
  providerId?: string
  modelId?: string
  attachment?: ChatAttachmentInput
  context?: ChatContext
}): Promise<ChatReply> {
  return executeChatTurn(getSession(), input.text, input.attachment, input.context)
}

export async function chooseChatOption(choiceId: string): Promise<ChatReply> {
  pruneChoices()
  const context = choiceStore.get(choiceId)
  if (!context) {
    return { message: 'Lựa chọn đã hết hạn, hãy thử lại.', choices: [] }
  }
  choiceStore.delete(choiceId)

  const current = context.session
  session = current

  return executeChatTurn(current, `Tôi chọn: ${context.label}`, undefined, context.context)
}
