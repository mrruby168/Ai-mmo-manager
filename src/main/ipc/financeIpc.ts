import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { BrowserWindow, dialog } from 'electron'
import type { OpenDialogOptions, SaveDialogOptions } from 'electron'
import { LIMITS } from '@shared/constants'
import { parseJsonText } from '@shared/coerce'
import { EVENTS, IPC } from '@shared/ipc-channels'
import {
  FinanceError,
  applyFinanceImport,
  defaultFinanceExportDirectory,
  exportFinanceToFile,
  previewFinanceImport
} from '../services/financeBackupService'
import { defaultFinanceFileName } from '@shared/financeBackup'
import { broadcastToRenderers, registerHandler } from './guard'
import { financeExportPayload, financeImportPayload } from './payloadSchemas'

function parentWindow(): BrowserWindow | undefined {
  return BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
}

function notifyDashboardChanged(): void {
  broadcastToRenderers(EVENTS.dataChanged, { entity: 'dashboard' })
}

export function registerFinanceIpc(): void {
  registerHandler({
    channel: IPC.financeExport,
    parse: (raw) => financeExportPayload.parse(raw),
    handler: async (input) => {
      let targetPath: string | undefined
      if (input.chooseLocation) {
        const parent = parentWindow()
        const options: SaveDialogOptions = {
          title: 'Chọn nơi lưu file Doanh thu & lịch sử',
          defaultPath: join(defaultFinanceExportDirectory(), defaultFinanceFileName()),
          filters: [{ name: 'JSON', extensions: ['json'] }]
        }
        const selection = parent ? await dialog.showSaveDialog(parent, options) : await dialog.showSaveDialog(options)
        if (selection.canceled || !selection.filePath) {
          return { canceled: true, filePath: null, counts: { revenueDays: 0, weekTargets: 0, closedWeeks: 0, activities: 0 } }
        }
        targetPath = selection.filePath
      }
      const outcome = exportFinanceToFile(targetPath)
      return { canceled: false, ...outcome }
    }
  })

  registerHandler({
    channel: IPC.financeImport,
    mutating: ['dashboard', 'revenue'],
    parse: (raw) => financeImportPayload.parse(raw),
    handler: async (input) => {
      let filePath = input.filePath ?? null
      if (input.pickFile) {
        const parent = parentWindow()
        const options: OpenDialogOptions = {
          title: 'Chọn file Doanh thu & lịch sử',
          properties: ['openFile'],
          filters: [{ name: 'JSON', extensions: ['json'] }]
        }
        const selection = parent ? await dialog.showOpenDialog(parent, options) : await dialog.showOpenDialog(options)
        if (selection.canceled || selection.filePaths.length === 0) {
          return {
            canceled: true,
            filePath: null,
            dryRun: input.dryRun,
            revenueDays: { toAdd: 0, skippedExisting: 0, overwritten: 0, skippedClosedWeek: 0 },
            weekTargets: { toAdd: 0, skippedExisting: 0, overwritten: 0 },
            closedWeeks: { toAdd: 0, skippedAlreadyClosed: 0 },
            activities: { toAdd: 0, skippedDuplicate: 0 },
            unresolvedProjects: [],
            unresolvedTotal: 0,
            backupPath: null
          }
        }
        filePath = selection.filePaths[0] as string
      }

      let json = input.json
      if (!json && filePath) {
        const stats = statSync(filePath)
        if (!stats.isFile()) {
          throw new FinanceError('INVALID', 'Đường dẫn import không phải là file')
        }
        if (stats.size > LIMITS.financeImportMaxBytes) {
          throw new FinanceError('INVALID', 'File Doanh thu & lịch sử lớn hơn 50 MB')
        }
        json = readFileSync(filePath, 'utf8')
      }
      if (!json) {
        throw new FinanceError('INVALID', 'Chưa chọn file Doanh thu & lịch sử')
      }
      const parsed = parseJsonText(json)
      const result = input.dryRun
        ? previewFinanceImport(parsed, {
            dryRun: true,
            overwrite: input.overwrite,
            skipUnresolved: input.skipUnresolved,
            filePath
          })
        : applyFinanceImport(parsed, {
            dryRun: false,
            overwrite: input.overwrite,
            skipUnresolved: input.skipUnresolved,
            filePath
          })
      if (!input.dryRun) {
        notifyDashboardChanged()
      }
      return result
    }
  })
}
