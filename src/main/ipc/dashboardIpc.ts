import { EVENTS, IPC } from '@shared/ipc-channels'
import {
  createTarget,
  deleteTargetById,
  getDashboard,
  updateTargetById
} from '../services/dashboardService'
import { getWeekView, listWeeks } from '../services/revenueWeekService'
import { broadcastToRenderers, registerHandler } from './guard'
import {
  dashboardCreateTargetPayload,
  dashboardDeleteTargetPayload,
  dashboardUpdateTargetPayload,
  revenueWeeksGetPayload,
  revenueWeeksListPayload
} from './payloadSchemas'

function notifyDashboardChanged(): void {
  broadcastToRenderers(EVENTS.dataChanged, { entity: 'dashboard' })
}

export function registerDashboardIpc(): void {
  registerHandler({
    channel: IPC.revenueWeeksList,
    parse: (raw) => revenueWeeksListPayload.parse(raw ?? undefined),
    handler: (input) => listWeeks(input?.limit)
  })

  registerHandler({
    channel: IPC.revenueWeeksGet,
    parse: (raw) => revenueWeeksGetPayload.parse(raw ?? undefined),
    handler: (input) => getWeekView(input?.weekStart, input?.includeZero ?? false)
  })

  registerHandler({
    channel: IPC.dashboardGet,
    handler: () => getDashboard()
  })

  registerHandler({
    channel: IPC.dashboardCreateTarget,
    mutating: ['revenue', 'dashboard'],
    parse: (raw) => dashboardCreateTargetPayload.parse(raw),
    handler: (input) => {
      const target = createTarget(input.input)
      notifyDashboardChanged()
      return target
    }
  })

  registerHandler({
    channel: IPC.dashboardUpdateTarget,
    mutating: ['revenue', 'dashboard'],
    parse: (raw) => dashboardUpdateTargetPayload.parse(raw),
    handler: (input) => {
      const target = updateTargetById(input.id, input.input)
      notifyDashboardChanged()
      return target
    }
  })

  registerHandler({
    channel: IPC.dashboardDeleteTarget,
    mutating: ['revenue', 'dashboard'],
    parse: (raw) => dashboardDeleteTargetPayload.parse(raw),
    handler: (input) => {
      deleteTargetById(input.id)
      notifyDashboardChanged()
      return { id: input.id }
    }
  })
}
