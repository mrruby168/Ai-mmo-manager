import { contextBridge, ipcRenderer } from 'electron'
import type { IpcRendererEvent } from 'electron'
import { EVENTS, IPC } from '../shared/ipc-channels'
import type { AiLogEvent, AiProgress, IpcResult, LockState, RendererApi, UpdateState } from '../shared/types'

async function invoke<T>(channel: string, payload?: unknown): Promise<IpcResult<T>> {
  return (await ipcRenderer.invoke(channel, payload)) as IpcResult<T>
}

function subscribe<T>(channel: string, listener: (payload: T) => void): () => void {
  const wrapped = (_event: IpcRendererEvent, payload: T): void => {
    listener(payload)
  }
  ipcRenderer.on(channel, wrapped)
  return () => {
    ipcRenderer.removeListener(channel, wrapped)
  }
}

const api: RendererApi = {
  fullEdit: {
    get: () => invoke(IPC.fullEditGet),
    set: (enabled) => invoke(IPC.fullEditSet, { enabled }),
    getWeek: (weekStart) => invoke(IPC.fullEditGetWeek, { weekStart }),
    saveWeek: (input) => invoke(IPC.fullEditSaveWeek, input),
    saveMeta: (input) => invoke(IPC.fullEditSaveMeta, input)
  },
  projects: {
    list: (category) => invoke(IPC.projectsList, category ? { category } : {}),
    listPage: (query) => invoke(IPC.projectsListPage, query),
    get: (id) => invoke(IPC.projectsGet, { id }),
    getDeletionImpact: (id) => invoke(IPC.projectsGetDeletionImpact, { id }),
    create: (input) => invoke(IPC.projectsCreate, { input }),
    update: (id, input, expectedRowVersion) => invoke(IPC.projectsUpdate, { id, input, expectedRowVersion }),
    remove: (id) => invoke(IPC.projectsDelete, { id }),
    setLogo: (payload) => invoke(IPC.projectsSetLogo, payload),
    importJson: (payload) => invoke(IPC.projectsImport, payload),
    export: (payload) => invoke(IPC.projectsExport, payload)
  },
  steps: {
    list: (projectId) => invoke(IPC.stepsList, { projectId }),
    create: (projectId, input) => invoke(IPC.stepsCreate, { projectId, input }),
    update: (id, input) => invoke(IPC.stepsUpdate, { id, input }),
    remove: (id) => invoke(IPC.stepsDelete, { id })
  },
  revenueWeeks: {
    list: (limit) => invoke(IPC.revenueWeeksList, limit === undefined ? {} : { limit }),
    get: (weekStart, includeZero) =>
      invoke(IPC.revenueWeeksGet, weekStart === undefined && includeZero === undefined ? {} : { weekStart, includeZero }),
    getProjectDays: (projectId, weekStart) =>
      invoke(IPC.revenueWeeksGetProjectDays, { projectId, weekStart }),
    saveProjectDays: (projectId, weekStart, days) =>
      invoke(IPC.revenueWeeksSaveProjectDays, { projectId, weekStart, days }),
    setWeekTarget: (weekStart, targetUsd) => invoke(IPC.revenueWeeksSetTarget, { weekStart, targetUsd }),
    clearWeekTarget: (weekStart) => invoke(IPC.revenueWeeksClearTarget, { weekStart })
  },
  dashboard: {
    getSummary: () => invoke(IPC.dashboardGetSummary)
  },
  activity: {
    list: (limit) => invoke(IPC.activityList, limit === undefined ? {} : { limit }),
    create: (input) => invoke(IPC.activityCreate, { input }),
    update: (id, input) => invoke(IPC.activityUpdate, { id, input }),
    createMany: (input) => invoke(IPC.activityCreateMany, { input }),
    remove: (id) => invoke(IPC.activityDelete, { id })
  },
  finance: {
    export: (input) => invoke(IPC.financeExport, input),
    import: (input) => invoke(IPC.financeImport, input)
  },
  chat: {
    send: (payload) => invoke(IPC.chatSend, payload),
    choose: (choiceId) => invoke(IPC.chatSend, { choiceId }),
    newSession: () => invoke(IPC.chatNewSession),
    cancelTask: (channel) => invoke(IPC.aiCancel, channel ? { channel } : undefined)
  },
  ai: {
    getLog: (channel) => invoke(IPC.aiGetLog, { channel })
  },
  settings: {
    get: () => invoke(IPC.settingsGet),
    setLastSelection: (selection) => invoke(IPC.settingsSetLastSelection, selection),
    setModelConfig: (input) => invoke(IPC.settingsSetModelConfig, input),
    setAppearance: (appearance) => invoke(IPC.settingsSetAppearance, { appearance }),
    setDataPath: (payload) => invoke(IPC.settingsSetDataPath, payload),
    chooseDataPath: () => invoke(IPC.settingsSetDataPath, { choose: true }),
    openDataFolder: () => invoke(IPC.settingsOpenDataFolder),
    providers: () => invoke(IPC.providersList),
    saveProvider: (input) => invoke(IPC.providersSave, input),
    deleteProvider: (id) => invoke(IPC.providersDelete, { id }),
    parseProviderJson: (json) => invoke(IPC.providersParseJson, { json }),
    testProvider: (payload) => invoke(IPC.providersTest, payload),
    exportConfig: () => invoke(IPC.providersExportConfig),
    webSearch: () => invoke(IPC.settingsGetWebSearch),
    saveWebSearch: (input) => invoke(IPC.settingsSaveWebSearch, input),
    testWebSearch: (input) => invoke(IPC.settingsTestWebSearch, input ?? {})
  },
  lock: {
    get: () => invoke(IPC.lockGet),
    beginUserEditing: () => invoke(IPC.lockUserBegin),
    endUserEditing: () => invoke(IPC.lockUserEnd)
  },
  app: {
    openExternal: (url) => invoke(IPC.appOpenExternal, { url })
  },
  update: {
    getState: () => invoke(IPC.updateGetState),
    download: () => invoke(IPC.updateDownload),
    install: () => invoke(IPC.updateInstall),
    openRelease: () => invoke(IPC.updateOpenRelease)
  },
  events: {
    onLockChanged: (listener) => subscribe<LockState>(EVENTS.lockChanged, listener),
    onFullEditChanged: (listener) => subscribe<{ enabled: boolean }>(EVENTS.fullEditChanged, listener),
    onDataChanged: (listener) => subscribe<{ entity: string }>(EVENTS.dataChanged, listener),
    onAiProgress: (listener) => subscribe<AiProgress>(EVENTS.aiProgress, listener),
    onAiLog: (listener) => subscribe<AiLogEvent>(EVENTS.aiLog, listener),
    onUpdateState: (listener) => subscribe<UpdateState>(EVENTS.updateState, listener)
  }
}

contextBridge.exposeInMainWorld('api', api)
