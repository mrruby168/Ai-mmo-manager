import { EVENTS, IPC } from '@shared/ipc-channels'
import { assertUserCanMutate } from '../services/lockManager'
import { disableFullEdit, enableFullEdit, isFullEdit } from '../services/fullEdit'
import { getFullEditWeek, saveFullEditMeta, saveFullEditWeek } from '../services/fullEditData'
import { broadcastToRenderers, registerHandler } from './guard'
import { fullEditMetaPayload, fullEditSetPayload, fullEditWeekPayload, revenueWeekOnlyPayload } from './payloadSchemas'

export function turnOffFullEdit(): void {
  disableFullEdit()
  broadcastToRenderers(EVENTS.fullEditChanged, { enabled: false })
}

export function registerFullEditIpc(): void {
  registerHandler({ channel: IPC.fullEditGet, handler: () => ({ enabled: isFullEdit() }) })

  registerHandler({
    channel: IPC.fullEditSet,
    parse: (raw) => fullEditSetPayload.parse(raw),
    handler: (input) => {
      // Không cho đổi chế độ khi AI đang chạy bất kỳ tác vụ nào.
      assertUserCanMutate('all')
      const result = input.enabled ? enableFullEdit() : (disableFullEdit(), { backupPath: null })
      broadcastToRenderers(EVENTS.fullEditChanged, { enabled: isFullEdit() })
      return { enabled: isFullEdit(), ...result }
    }
  })

  registerHandler({
    channel: IPC.fullEditGetWeek,
    parse: (raw) => revenueWeekOnlyPayload.parse(raw),
    handler: (input) => getFullEditWeek(input.weekStart)
  })

  registerHandler({
    channel: IPC.fullEditSaveWeek,
    mutating: ['revenue'],
    parse: (raw) => fullEditWeekPayload.parse(raw),
    handler: (input) => {
      saveFullEditWeek(input)
      broadcastToRenderers(EVENTS.dataChanged, { entity: 'revenue' })
      return { saved: true }
    }
  })

  registerHandler({
    channel: IPC.fullEditSaveMeta,
    mutating: 'all',
    parse: (raw) => fullEditMetaPayload.parse(raw),
    handler: (input) => {
      saveFullEditMeta(input)
      broadcastToRenderers(EVENTS.dataChanged, { entity: 'projects' })
      return { saved: true }
    }
  })
}
