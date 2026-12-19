import { EVENTS, IPC } from '@shared/ipc-channels'
import { getDashboardSummary } from '../services/dashboardService'
import {
  createActivities,
  createActivity,
  deleteActivityById,
  listActivityLog,
  updateActivityById
} from '../services/activityService'
import { assertFullEdit } from '../services/fullEdit'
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
  activityCreateManyPayload,
  activityCreatePayload,
  activityDeletePayload,
  activityListPayload,
  activityUpdatePayload,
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
    channel: IPC.dashboardGetSummary,
    handler: () => getDashboardSummary()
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
      assertFullEdit()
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
      assertFullEdit()
      const updated = updateActivityById(input.id, input.input)
      notifyDashboardChanged()
      return updated
    }
  })

  registerHandler({
    channel: IPC.activityCreateMany,
    mutating: ['dashboard'],
    parse: (raw) => activityCreateManyPayload.parse(raw),
    handler: (input) => {
      const created = createActivities(input.input)
      notifyDashboardChanged()
      return created
    }
  })

  registerHandler({
    channel: IPC.activityDelete,
    mutating: ['dashboard'],
    parse: (raw) => activityDeletePayload.parse(raw),
    handler: (input) => {
      assertFullEdit()
      deleteActivityById(input.id)
      notifyDashboardChanged()
      return { id: input.id }
    }
  })
}
