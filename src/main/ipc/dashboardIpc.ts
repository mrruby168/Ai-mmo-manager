import { EVENTS, IPC } from '@shared/ipc-channels'
import {
  createTarget,
  deleteTargetById,
  getDashboard,
  updateTargetById
} from '../services/dashboardService'
import {
  createActivity,
  deleteActivityById,
  listActivityLog,
  updateActivityById
} from '../services/activityService'
import {
  clearWeekTarget,
  getProjectWeekDetail,
  getWeekView,
  listWeeks,
  saveProjectDays,
  setWeekTarget
} from '../services/revenueWeekService'
import { broadcastToRenderers, registerHandler } from './guard'
import {
  activityCreatePayload,
  activityDeletePayload,
  activityListPayload,
  activityUpdatePayload,
  dashboardCreateTargetPayload,
  dashboardDeleteTargetPayload,
  dashboardUpdateTargetPayload,
  revenueClearWeekTargetPayload,
  revenueGetProjectDaysPayload,
  revenueSaveProjectDaysPayload,
  revenueSetWeekTargetPayload,
  revenueWeeksGetPayload,
  revenueWeeksListPayload
} from './payloadSchemas'

function notifyDashboardChanged(): void {
  broadcastToRenderers(EVENTS.dataChanged, { entity: 'dashboard' })
}

function notifyRevenueChanged(): void {
  broadcastToRenderers(EVENTS.dataChanged, { entity: 'revenue' })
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
    channel: IPC.revenueWeeksGetProjectDays,
    parse: (raw) => revenueGetProjectDaysPayload.parse(raw),
    handler: (input) => getProjectWeekDetail(input.projectId, input.weekStart)
  })

  registerHandler({
    channel: IPC.revenueWeeksSaveProjectDays,
    mutating: ['revenue'],
    parse: (raw) => revenueSaveProjectDaysPayload.parse(raw),
    handler: (input) => {
      const detail = saveProjectDays(
        input.projectId,
        input.weekStart,
        input.days.map((day) => ({ day: day.day, amountUsd: day.amountUsd, note: day.note ?? '' }))
      )
      notifyRevenueChanged()
      return detail
    }
  })

  registerHandler({
    channel: IPC.revenueWeeksSetTarget,
    mutating: ['revenue'],
    parse: (raw) => revenueSetWeekTargetPayload.parse(raw),
    handler: (input) => {
      const result = setWeekTarget(input.weekStart, input.targetUsd)
      notifyRevenueChanged()
      return result
    }
  })

  registerHandler({
    channel: IPC.revenueWeeksClearTarget,
    mutating: ['revenue'],
    parse: (raw) => revenueClearWeekTargetPayload.parse(raw),
    handler: (input) => {
      const result = clearWeekTarget(input.weekStart)
      notifyRevenueChanged()
      return result
    }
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

  registerHandler({
    channel: IPC.activityList,
    parse: (raw) => activityListPayload.parse(raw ?? undefined),
    handler: (input) => listActivityLog(input?.limit)
  })

  registerHandler({
    channel: IPC.activityCreate,
    mutating: ['dashboard'],
    parse: (raw) => activityCreatePayload.parse(raw),
    handler: (input) => {
      const created = createActivity(input.input)
      notifyDashboardChanged()
      return created
    }
  })

  registerHandler({
    channel: IPC.activityUpdate,
    mutating: ['dashboard'],
    parse: (raw) => activityUpdatePayload.parse(raw),
    handler: (input) => {
      const updated = updateActivityById(input.id, input.input)
      notifyDashboardChanged()
      return updated
    }
  })

  registerHandler({
    channel: IPC.activityDelete,
    mutating: ['dashboard'],
    parse: (raw) => activityDeletePayload.parse(raw),
    handler: (input) => {
      deleteActivityById(input.id)
      notifyDashboardChanged()
      return { id: input.id }
    }
  })
}
