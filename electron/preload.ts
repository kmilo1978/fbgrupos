import { contextBridge, ipcRenderer } from 'electron';

const invoke = <T = unknown>(channel: string, ...args: unknown[]): Promise<T> =>
  ipcRenderer.invoke(channel, ...args);

contextBridge.exposeInMainWorld('fbgruposApi', {
  data: {
    snapshot: () => invoke('data:snapshot'),
    saveAccount: (acc: unknown) => invoke('account:upsert', acc),
    deleteAccount: (id: string) => invoke('account:delete', id),
    setActiveAccount: (id: string) => invoke('account:setActive', id),
    saveDestination: (dest: unknown) => invoke('dest:upsert', dest),
    toggleDestination: (id: string, selected: boolean) => invoke('dest:toggle', id, selected),
    deleteDestination: (id: string) => invoke('dest:delete', id),
    clearDestinations: (accountId: string, kind: string) => invoke('dest:clear', accountId, kind),
    saveCampaign: (camp: unknown) => invoke('campaign:upsert', camp),
    deleteCampaign: (id: string) => invoke('campaign:delete', id),
    saveSchedule: (job: unknown) => invoke('schedule:upsert', job),
    deleteSchedule: (id: string) => invoke('schedule:delete', id),
    saveAiConfig: (cfg: unknown) => invoke('ai:save', cfg),
    saveSettings: (settings: unknown) => invoke('settings:save', settings),
    saveJoinTemplates: (templates: unknown) => invoke('joinTemplates:save', templates),
    saveOpportunity: (item: unknown) => invoke('opportunity:upsert', item),
    deleteOpportunity: (id: string) => invoke('opportunity:delete', id),
    saveOpportunityKeywords: (keywords: string[]) => invoke('opportunityKeywords:save', keywords),
    saveAdLibraryFavorites: (favorites: unknown) => invoke('adLibraryFavorites:save', favorites),
    clearLogs: () => invoke('logs:clear'),
    appendLog: (log: unknown) => invoke('logs:append', log),
  },
  jobs: {
    state: () => invoke('jobs:state'),
    start: (req: unknown) => invoke('jobs:start', req),
    pause: () => invoke('jobs:pause'),
    resume: () => invoke('jobs:resume'),
    stop: () => invoke('jobs:stop'),
    confirmAssisted: (outcome: boolean | string) => invoke('jobs:confirmAssisted', outcome),
    startViral: (cfg: unknown) => invoke('viral:start', cfg),
    stopViral: () => invoke('viral:stop'),
  },
  ai: {
    test: (cfg: unknown) => invoke('ai:test', cfg),
    models: (cfg: unknown) => invoke('ai:models', cfg),
    variant: (cfg: unknown, text: string) => invoke('ai:variant', cfg, text),
    assistReplies: (cfg: unknown, mode: string, promptText: string, context: string) =>
      invoke('ai:assistReplies', cfg, mode, promptText, context),
    analyzeOpportunity: (cfg: unknown, input: unknown) =>
      invoke('ai:analyzeOpportunity', cfg, input),
    askHelp: (cfg: unknown, question: string, manualText: string, ctx: unknown) =>
      invoke('ai:askHelp', cfg, question, manualText, ctx),
  },
  trends: {
    fetch: (country: string, options?: { query?: string; limit?: number; source?: string }) =>
      invoke('trends:fetch', country, options),
    angle: (cfg: unknown, trendTitle: string, businessContext: string) =>
      invoke('trends:angle', cfg, trendTitle, businessContext),
  },
  meta: {
    fetchPages: (token: string) => invoke('meta:fetchPages', token),
  },
  files: {
    pickMedia: () => invoke('files:pickMedia'),
    saveJson: (defaultName: string, content: string) => invoke('files:saveJson', defaultName, content),
    openJson: () => invoke('files:openJson'),
    openText: () => invoke('files:openText'),
  },
  clipboard: {
    write: (text: string) => invoke('clipboard:write', text),
  },
  shell: {
    openExternal: (url: string) => invoke('shell:openExternal', url),
  },
  fb: {
    openBrowser: (accountId: string, targetUrl?: string) =>
      invoke('fb:openBrowser', accountId, targetUrl),
    getCurrentDestination: (accountId: string) =>
      invoke('fb:getCurrentDestination', accountId),
    closeBrowser: (accountId: string) => invoke('fb:closeBrowser', accountId),
    scanVisibleGroups: (accountId: string) => invoke('fb:scanVisibleGroups', accountId),
  },
  on: (channel: string, cb: (...args: unknown[]) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, ...args: unknown[]) => cb(...args);
    ipcRenderer.on(channel, listener);
    return () => ipcRenderer.removeListener(channel, listener);
  },
});
