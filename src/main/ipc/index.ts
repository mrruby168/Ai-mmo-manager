import { registerFullEditIpc } from './fullEditIpc'
import { shell } from 'electron'
import { IPC } from '@shared/ipc-channels'
import { registerHandler } from './guard'
import { appOpenExternalPayload } from './payloadSchemas'
import type { UpdateService } from '../services/updateService'
import { registerLockIpc, startLockBroadcast } from './lockIpc'
import { registerProjectsIpc } from './projectsIpc'
import { registerSettingsIpc } from './settingsIpc'
import { registerUpdateIpc } from './updateIpc'
import { registerChatIpc } from './chatIpc'
import { registerAiIpc } from './aiIpc'
import { registerStepsIpc } from './stepsIpc'
import { registerDashboardIpc } from './dashboardIpc'
import { registerFinanceIpc } from './financeIpc'

export function registerAllIpc(updateService: UpdateService | null = null): void {
  registerProjectsIpc()
  registerSettingsIpc()
  registerStepsIpc()
  registerDashboardIpc()
  registerFinanceIpc()
  registerFullEditIpc()
  registerChatIpc()
  registerAiIpc()
  registerLockIpc()
  startLockBroadcast()

  if (updateService) {
    registerUpdateIpc(updateService)
  }

  registerHandler({
    channel: IPC.appOpenExternal,
    parse: (raw) => appOpenExternalPayload.parse(raw),
    handler: async (input) => {
      await shell.openExternal(input.url)
      return { opened: true }
    }
  })
}
