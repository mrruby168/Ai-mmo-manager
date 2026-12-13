export const IPC = {
  projectsList: 'projects:list',
  projectsListPage: 'projects:listPage',
  projectsGet: 'projects:get',
  projectsCreate: 'projects:create',
  projectsUpdate: 'projects:update',
  projectsDelete: 'projects:delete',
  projectsSetLogo: 'projects:setLogo',
  projectsImport: 'projects:import',
  projectsExport: 'projects:export',

  stepsList: 'steps:list',
  stepsCreate: 'steps:create',
  stepsUpdate: 'steps:update',
  stepsDelete: 'steps:delete',

  revenueWeeksList: 'revenueWeeks:list',
  revenueWeeksGet: 'revenueWeeks:get',
  revenueWeeksGetProjectDays: 'revenueWeeks:getProjectDays',
  revenueWeeksSaveProjectDays: 'revenueWeeks:saveProjectDays',
  revenueWeeksSetTarget: 'revenueWeeks:setWeekTarget',
  revenueWeeksClearTarget: 'revenueWeeks:clearWeekTarget',

  dashboardGet: 'dashboard:get',
  dashboardCreateTarget: 'dashboard:createTarget',
  dashboardUpdateTarget: 'dashboard:updateTarget',
  dashboardDeleteTarget: 'dashboard:deleteTarget',

  activityList: 'activity:list',
  activityCreate: 'activity:create',
  activityUpdate: 'activity:update',
  activityDelete: 'activity:delete',

  chatSend: 'chat:send',
  chatNewSession: 'chat:newSession',
  chatSubmitImport: 'chat:submitImport',
  chatConfirm: 'chat:confirm',
  chatCancelAction: 'chat:cancelAction',
  aiCancel: 'ai:cancel',
  aiGetLog: 'ai:getLog',

  settingsGet: 'settings:get',
  settingsSetAppearance: 'settings:setAppearance',
  settingsSetLastSelection: 'settings:setLastSelection',
  settingsSetModelConfig: 'settings:setModelConfig',
  settingsSetDataPath: 'settings:setDataPath',
  settingsOpenDataFolder: 'settings:openDataFolder',
  settingsGetWebSearch: 'settings:getWebSearch',
  settingsSaveWebSearch: 'settings:saveWebSearch',
  settingsTestWebSearch: 'settings:testWebSearch',
  providersList: 'providers:list',
  providersSave: 'providers:save',
  providersDelete: 'providers:delete',
  providersParseJson: 'providers:parseJson',
  providersTest: 'providers:test',
  providersExportConfig: 'providers:exportConfig',

  lockGet: 'lock:get',
  lockUserBegin: 'lock:userBegin',
  lockUserEnd: 'lock:userEnd',

  appOpenExternal: 'app:openExternal',

  updateGetState: 'update:getState',
  updateDownload: 'update:download',
  updateInstall: 'update:install',
  updateOpenRelease: 'update:openRelease'
} as const

export const EVENTS = {
  lockChanged: 'lock:changed',
  aiProgress: 'ai:progress',
  aiLog: 'ai:log',
  dataChanged: 'data:changed',
  updateState: 'update:state'
} as const

export type IpcChannel = (typeof IPC)[keyof typeof IPC]
export type AppEvent = (typeof EVENTS)[keyof typeof EVENTS]
