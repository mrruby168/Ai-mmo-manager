import { EVENTS, IPC } from '@shared/ipc-channels'
import {
  createStep,
  deleteStepById,
  listStepsForProject,
  scopeForProjectId,
  scopeForStepId,
  updateStepById
} from '../services/stepService'
import { broadcastToRenderers, registerHandler } from './guard'
import { stepsCreatePayload, stepsDeletePayload, stepsListPayload, stepsUpdatePayload } from './payloadSchemas'

function notifyProjectsChanged(): void {
  broadcastToRenderers(EVENTS.dataChanged, { entity: 'projects' })
}

export function registerStepsIpc(): void {
  registerHandler({
    channel: IPC.stepsList,
    parse: (raw) => stepsListPayload.parse(raw),
    handler: (input) => listStepsForProject(input.projectId)
  })

  registerHandler({
    channel: IPC.stepsCreate,
    mutating: (input: { projectId: string }) => scopeForProjectId(input.projectId),
    parse: (raw) => stepsCreatePayload.parse(raw),
    handler: (input) => {
      const step = createStep(input.projectId, input.input)
      notifyProjectsChanged()
      return step
    }
  })

  registerHandler({
    channel: IPC.stepsUpdate,
    mutating: (input: { id: number }) => scopeForStepId(input.id),
    parse: (raw) => stepsUpdatePayload.parse(raw),
    handler: (input) => {
      const step = updateStepById(input.id, input.input)
      notifyProjectsChanged()
      return step
    }
  })

  registerHandler({
    channel: IPC.stepsDelete,
    mutating: (input: { id: number }) => scopeForStepId(input.id),
    parse: (raw) => stepsDeletePayload.parse(raw),
    handler: (input) => {
      deleteStepById(input.id)
      notifyProjectsChanged()
      return { id: input.id }
    }
  })
}
