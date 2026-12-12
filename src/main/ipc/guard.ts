import { BrowserWindow, ipcMain } from 'electron'
import { ZodError } from 'zod'
import type { IpcResult, LockScope } from '@shared/types'
import { assertUserCanMutate, LockError } from '../services/lockManager'
import { logError } from '../services/logger'
import { SecretStoreError } from '../services/secretStore'
import { DataPathError } from '../services/dataPathService'
import { LogoError } from '../services/logoService'
import { ProjectError } from '../services/projectService'
import { ProviderError } from '../ai/providerService'
import { AiError } from '../ai/types'
import { DashboardError } from '../services/dashboardService'
import { PendingActionError } from '../ai/pendingActions'
import { formatZodError } from './zodErrorMessage'

export interface HandlerOptions<T> {
  channel: string
  /**
   * true = khóa toàn cục như cũ; 'all' = chặn khi có bất kỳ tác vụ AI nào;
   * mảng = chỉ chặn khi tác vụ AI khóa giao với các tab này;
   * hàm = tính scope từ payload đã parse.
   */
  mutating?: boolean | 'all' | LockScope[] | ((input: T) => LockScope[] | 'all')
  parse?: (input: unknown) => T
  handler: (input: T) => unknown | Promise<unknown>
}

function toIpcError(error: unknown, channel?: string): { code: string; message: string } {
  if (error instanceof LockError) {
    return { code: error.code, message: error.message }
  }
  if (error instanceof DataPathError) {
    return { code: error.code, message: error.message }
  }
  if (error instanceof SecretStoreError) {
    return { code: error.code, message: error.message }
  }
  if (error instanceof ProjectError) {
    return { code: error.code, message: error.message }
  }
  if (error instanceof LogoError) {
    return { code: error.code, message: error.message }
  }
  if (error instanceof ProviderError) {
    return { code: error.code, message: error.message }
  }
  if (error instanceof DashboardError) {
    return { code: error.code, message: error.message }
  }
  if (error instanceof PendingActionError) {
    return { code: error.code, message: error.message }
  }
  if (error instanceof AiError) {
    return { code: error.kind, message: error.detail ? `${error.message} — ${error.detail}` : error.message }
  }
  if (error instanceof ZodError) {
    return formatZodError(error, channel)
  }
  if (error instanceof Error) {
    return { code: 'INTERNAL', message: error.message }
  }
  return { code: 'INTERNAL', message: 'Lỗi không xác định' }
}

export function registerHandler<T = unknown>(options: HandlerOptions<T>): void {
  ipcMain.handle(options.channel, async (_event, rawPayload: unknown): Promise<IpcResult<unknown>> => {
    try {
      let input: T
      if (typeof options.mutating === 'function') {
        input = options.parse ? options.parse(rawPayload) : (rawPayload as T)
        assertUserCanMutate(options.mutating(input))
      } else {
        if (options.mutating) {
          assertUserCanMutate(options.mutating === true ? undefined : options.mutating)
        }
        input = options.parse ? options.parse(rawPayload) : (rawPayload as T)
      }
      const data = await options.handler(input)
      return { ok: true, data }
    } catch (error) {
      logError(`IPC ${options.channel} thất bại`, error)
      return { ok: false, error: toIpcError(error, options.channel) }
    }
  })
}

export function broadcastToRenderers(channel: string, payload: unknown): void {
  for (const window of BrowserWindow.getAllWindows()) {
    window.webContents.send(channel, payload)
  }
}
