import { IPC } from '@shared/ipc-channels'
import { registerHandler } from './guard'
import { aiCancelPayload, chatSendPayload } from './payloadSchemas'
import { startNewChatSession, sendChatMessage, chooseChatOption } from '../ai/chatService'
import { cancelAiTask, cancelAiChannel } from '../ai/aiTaskRunner'

export function registerChatIpc(): void {
  registerHandler({
    channel: IPC.chatSend,
    parse: (raw) => chatSendPayload.parse(raw),
    handler: async (input) => {
      if ('choiceId' in input) {
        return chooseChatOption(input.choiceId)
      }
      return sendChatMessage(input)
    }
  })

  registerHandler({
    channel: IPC.chatNewSession,
    handler: () => {
      startNewChatSession()
      return { ok: true }
    }
  })

  registerHandler({
    channel: IPC.aiCancel,
    parse: (raw) => aiCancelPayload.parse(raw),
    handler: (input) => {
      const channel = input?.channel
      return { canceled: channel ? cancelAiChannel(channel) : cancelAiTask() }
    }
  })
}
