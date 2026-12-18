import type {
  Account,
  ActivityLog,
  AdLibraryFavorite,
  AiConfig,
  AppSettings,
  Campaign,
  Destination,
  DestinationKind,
  JobState,
  JoinTemplate,
  MediaItem,
  OpportunityItem,
  ScheduledJob,
  ViralConfig,
} from '../core/types';
import { testAiConnection, fetchAiModels, generateAiVariant, generateAssistedReplies } from '../core/aiClient';
import { analyzeOpportunityWithAi, type AnalyzeOpportunityInput, type AnalyzeOpportunityResult } from '../core/opportunities';
import { askSystemAssistant, type HelpContextSummary } from '../core/helpAssistant';
import {
  fetchGoogleTrends,
  generateTrendAngleWithAi,
  type FetchTrendsOptions,
  type TrendItem,
} from '../core/trends';
import { fetchManagedPages } from '../core/metaGraph';
import { resolveSpintax } from '../core/spintax';

export interface AppSnapshot {
  accounts: Account[];
  destinations: Destination[];
  campaigns: Campaign[];
  scheduledJobs: ScheduledJob[];
  viralConfig: ViralConfig;
  activityLogs: ActivityLog[];
  aiConfig: AiConfig;
  settings: AppSettings;
  joinTemplates: JoinTemplate[];
  opportunities: OpportunityItem[];
  opportunityKeywords: string[];
  adLibraryFavorites: AdLibraryFavorite[];
  activeAccountId: string;
}

interface ElectronApi {
  data: {
    snapshot: () => Promise<AppSnapshot>;
    saveAccount: (acc: Account) => Promise<{ ok: boolean }>;
    deleteAccount: (id: string) => Promise<{ ok: boolean }>;
    setActiveAccount: (id: string) => Promise<{ ok: boolean }>;
    saveDestination: (dest: Destination) => Promise<{ ok: boolean }>;
    toggleDestination: (id: string, selected: boolean) => Promise<{ ok: boolean }>;
    deleteDestination: (id: string) => Promise<{ ok: boolean }>;
    clearDestinations: (accountId: string, kind: DestinationKind) => Promise<{ ok: boolean }>;
    saveCampaign: (camp: Campaign) => Promise<{ ok: boolean }>;
    deleteCampaign: (id: string) => Promise<{ ok: boolean }>;
    saveSchedule: (job: ScheduledJob) => Promise<{ ok: boolean }>;
    deleteSchedule: (id: string) => Promise<{ ok: boolean }>;
    saveAiConfig: (cfg: AiConfig) => Promise<{ ok: boolean }>;
    saveSettings: (s: AppSettings) => Promise<{ ok: boolean }>;
    saveJoinTemplates: (templates: JoinTemplate[]) => Promise<{ ok: boolean }>;
    saveOpportunity: (item: OpportunityItem) => Promise<{ ok: boolean }>;
    deleteOpportunity: (id: string) => Promise<{ ok: boolean }>;
    saveOpportunityKeywords: (keywords: string[]) => Promise<{ ok: boolean }>;
    saveAdLibraryFavorites: (favorites: AdLibraryFavorite[]) => Promise<{ ok: boolean }>;
    clearLogs: () => Promise<{ ok: boolean }>;
    appendLog: (log: ActivityLog) => Promise<{ ok: boolean }>;
  };
  jobs: {
    state: () => Promise<JobState>;
    start: (req: unknown) => Promise<{ ok: boolean; error?: string }>;
    pause: () => Promise<{ ok: boolean }>;
    resume: () => Promise<{ ok: boolean }>;
    stop: () => Promise<{ ok: boolean }>;
    confirmAssisted: (outcome: boolean | 'success' | 'pending_approval' | 'error') => Promise<{ ok: boolean }>;
    startViral: (cfg: unknown) => Promise<ViralConfig>;
    stopViral: () => Promise<ViralConfig>;
  };
  ai: {
    test: (cfg: AiConfig) => Promise<{ ok: boolean; message: string }>;
    models: (cfg: AiConfig) => Promise<{ ok: boolean; models: string[]; error?: string }>;
    variant: (cfg: AiConfig, text: string) => Promise<{ ok: boolean; text: string; error?: string }>;
    assistReplies: (
      cfg: AiConfig,
      mode: 'join_questions' | 'comment_ideas',
      promptText: string,
      context: string,
    ) => Promise<{ ok: boolean; suggestions: string[]; error?: string }>;
    analyzeOpportunity: (
      cfg: AiConfig,
      input: AnalyzeOpportunityInput,
    ) => Promise<AnalyzeOpportunityResult>;
    askHelp: (
      cfg: AiConfig,
      question: string,
      manualText: string,
      ctx: HelpContextSummary,
    ) => Promise<{ ok: boolean; answer: string; source: 'ai' | 'local' }>;
  };
  trends: {
    fetch: (
      country: string,
      options?: FetchTrendsOptions,
    ) => Promise<{
      ok: boolean;
      items: TrendItem[];
      sourceUsed?: 'trends' | 'news';
      error?: string;
    }>;
    angle: (
      cfg: AiConfig,
      trendTitle: string,
      businessContext: string,
    ) => Promise<{ ok: boolean; fbPost: string; threadsPost: string; error?: string }>;
  };
  meta: {
    fetchPages: (token: string) => ReturnType<typeof fetchManagedPages>;
  };
  files: {
    pickMedia: () => Promise<MediaItem[]>;
    saveJson: (defaultName: string, content: string) => Promise<{ ok: boolean }>;
    openJson: () => Promise<{ ok: boolean; content?: string }>;
    openText: () => Promise<{ ok: boolean; content?: string }>;
  };
  clipboard: {
    write: (text: string) => Promise<{ ok: boolean }>;
  };
  shell: {
    openExternal: (url: string) => Promise<void>;
  };
  fb: {
    openBrowser: (accountId: string, targetUrl?: string) => Promise<{ ok: boolean }>;
    getCurrentDestination: (
      accountId: string,
    ) => Promise<{ ok: boolean; url?: string; title?: string; error?: string }>;
    closeBrowser: (accountId: string) => Promise<{ ok: boolean }>;
    scanVisibleGroups: (
      accountId: string,
    ) => Promise<{ ok: boolean; items: { name: string; url: string }[]; error?: string }>;
  };
  on: (channel: string, cb: (...args: unknown[]) => void) => () => void;
}

declare global {
  interface Window {
    fbgruposApi?: ElectronApi;
  }
}

const STORAGE_KEY = 'fbgrupos_web_store_v1';

const INITIAL_SNAPSHOT: AppSnapshot = {
  accounts: [
    {
      id: 'default',
      name: 'Cuenta principal',
      authMode: 'assisted',
      status: 'disconnected',
      createdAt: Date.now(),
    },
  ],
  destinations: [],
  campaigns: [],
  scheduledJobs: [],
  viralConfig: {
    id: 'default',
    active: false,
    images: [],
    caption: '',
    commentText: '',
    pageIds: [],
    intervalMinutes: 30,
    currentImageIndex: 0,
    nextRunAt: null,
  },
  activityLogs: [],
  aiConfig: {
    provider: 'OpenAI',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    apiKey: '',
    model: 'gpt-4o-mini',
  },
  settings: {
    showAssistedWindow: true,
    celebrateOnComplete: true,
    sounds: true,
    theme: 'dark',
  },
  joinTemplates: [],
  opportunities: [],
  opportunityKeywords: [],
  adLibraryFavorites: [],
  activeAccountId: 'default',
};

function readLocal(): AppSnapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(INITIAL_SNAPSHOT);
    return JSON.parse(raw) as AppSnapshot;
  } catch {
    return structuredClone(INITIAL_SNAPSHOT);
  }
}

function writeLocal(next: AppSnapshot): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent('fbgrupos:dataChanged'));
}

let webJobState: JobState = {
  status: 'idle',
  total: 0,
  completed: 0,
  succeeded: 0,
  failed: 0,
  currentStep: '',
  awaitingUserConfirmation: null,
};

export const bridge: ElectronApi = window.fbgruposApi ?? {
  data: {
    snapshot: async () => readLocal(),
    saveAccount: async (acc) => {
      const s = readLocal();
      const idx = s.accounts.findIndex((a) => a.id === acc.id);
      if (idx >= 0) s.accounts[idx] = acc;
      else s.accounts.push(acc);
      writeLocal(s);
      return { ok: true };
    },
    deleteAccount: async (id) => {
      const s = readLocal();
      s.accounts = s.accounts.filter((a) => a.id !== id);
      s.destinations = s.destinations.filter((d) => d.accountId !== id);
      writeLocal(s);
      return { ok: true };
    },
    setActiveAccount: async (id) => {
      const s = readLocal();
      s.activeAccountId = id;
      writeLocal(s);
      return { ok: true };
    },
    saveDestination: async (dest) => {
      const s = readLocal();
      const idx = s.destinations.findIndex((d) => d.id === dest.id);
      if (idx >= 0) s.destinations[idx] = dest;
      else s.destinations.unshift(dest);
      writeLocal(s);
      return { ok: true };
    },
    toggleDestination: async (id, selected) => {
      const s = readLocal();
      const item = s.destinations.find((d) => d.id === id);
      if (item) item.selected = selected;
      writeLocal(s);
      return { ok: true };
    },
    deleteDestination: async (id) => {
      const s = readLocal();
      s.destinations = s.destinations.filter((d) => d.id !== id);
      writeLocal(s);
      return { ok: true };
    },
    clearDestinations: async (accountId, kind) => {
      const s = readLocal();
      s.destinations = s.destinations.filter((d) => !(d.accountId === accountId && d.kind === kind));
      writeLocal(s);
      return { ok: true };
    },
    saveCampaign: async (camp) => {
      const s = readLocal();
      const idx = s.campaigns.findIndex((c) => c.id === camp.id);
      if (idx >= 0) s.campaigns[idx] = camp;
      else s.campaigns.unshift(camp);
      writeLocal(s);
      return { ok: true };
    },
    deleteCampaign: async (id) => {
      const s = readLocal();
      s.campaigns = s.campaigns.filter((c) => c.id !== id);
      writeLocal(s);
      return { ok: true };
    },
    saveSchedule: async (job) => {
      const s = readLocal();
      const idx = s.scheduledJobs.findIndex((j) => j.id === job.id);
      if (idx >= 0) s.scheduledJobs[idx] = job;
      else s.scheduledJobs.push(job);
      writeLocal(s);
      return { ok: true };
    },
    deleteSchedule: async (id) => {
      const s = readLocal();
      s.scheduledJobs = s.scheduledJobs.filter((j) => j.id !== id);
      writeLocal(s);
      return { ok: true };
    },
    saveAiConfig: async (cfg) => {
      const s = readLocal();
      s.aiConfig = cfg;
      writeLocal(s);
      return { ok: true };
    },
    saveSettings: async (settings) => {
      const s = readLocal();
      s.settings = settings;
      writeLocal(s);
      return { ok: true };
    },
    saveJoinTemplates: async (templates) => {
      const s = readLocal();
      s.joinTemplates = templates;
      writeLocal(s);
      return { ok: true };
    },
    saveOpportunity: async (item) => {
      const s = readLocal();
      const idx = s.opportunities.findIndex((o) => o.id === item.id);
      if (idx >= 0) s.opportunities[idx] = item;
      else s.opportunities.unshift(item);
      writeLocal(s);
      return { ok: true };
    },
    deleteOpportunity: async (id) => {
      const s = readLocal();
      s.opportunities = s.opportunities.filter((o) => o.id !== id);
      writeLocal(s);
      return { ok: true };
    },
    saveOpportunityKeywords: async (keywords) => {
      const s = readLocal();
      s.opportunityKeywords = keywords;
      writeLocal(s);
      return { ok: true };
    },
    saveAdLibraryFavorites: async (favorites) => {
      const s = readLocal();
      s.adLibraryFavorites = favorites;
      writeLocal(s);
      return { ok: true };
    },
    clearLogs: async () => {
      const s = readLocal();
      s.activityLogs = [];
      writeLocal(s);
      return { ok: true };
    },
    appendLog: async (log) => {
      const s = readLocal();
      s.activityLogs.unshift(log);
      writeLocal(s);
      return { ok: true };
    },
  },
  jobs: {
    state: async () => webJobState,
    start: async (req) => {
      const r = req as { text: string; destinationIds: string[]; dryRun?: boolean };
      const s = readLocal();
      const targets = s.destinations.filter((d) => r.destinationIds.includes(d.id));
      for (const d of targets) {
        s.activityLogs.unshift({
          id: crypto.randomUUID(),
          kind: 'publish',
          status: 'success',
          destinationName: d.name,
          message: r.dryRun ? `Simulación: ${resolveSpintax(r.text).slice(0, 60)}` : 'Confirmado en flujo asistido.',
          createdAt: Date.now(),
        });
      }
      writeLocal(s);
      webJobState = {
        status: 'idle',
        total: targets.length,
        completed: targets.length,
        succeeded: targets.length,
        failed: 0,
        currentStep: 'Cola finalizada',
        awaitingUserConfirmation: null,
      };
      return { ok: true };
    },
    pause: async () => ({ ok: true }),
    resume: async () => ({ ok: true }),
    stop: async () => ({ ok: true }),
    confirmAssisted: async () => ({ ok: true }),
    startViral: async (cfg) => {
      const s = readLocal();
      const next: ViralConfig = {
        ...(cfg as ViralConfig),
        id: 'default',
        active: true,
        currentImageIndex: 0,
        nextRunAt: Date.now() + 60_000,
      };
      s.viralConfig = next;
      writeLocal(s);
      return next;
    },
    stopViral: async () => {
      const s = readLocal();
      s.viralConfig = { ...s.viralConfig, active: false, nextRunAt: null };
      writeLocal(s);
      return s.viralConfig;
    },
  },
  ai: {
    test: (cfg) => testAiConnection(cfg),
    models: (cfg) => fetchAiModels(cfg),
    variant: (cfg, text) => generateAiVariant(cfg, text),
    assistReplies: (cfg, mode, promptText, context) =>
      generateAssistedReplies(cfg, mode, promptText, context),
    analyzeOpportunity: (cfg, input) => analyzeOpportunityWithAi(cfg, input),
    askHelp: (cfg, question, manualText, ctx) =>
      askSystemAssistant(cfg, question, manualText, ctx),
  },
  trends: {
    fetch: (country, options) => fetchGoogleTrends(country, options),
    angle: (cfg, trendTitle, businessContext) =>
      generateTrendAngleWithAi(cfg, trendTitle, businessContext),
  },
  meta: {
    fetchPages: (token) => fetchManagedPages(token),
  },
  files: {
    pickMedia: async () => [],
    saveJson: async (defaultName, content) => {
      const blob = new Blob([content], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = defaultName;
      a.click();
      return { ok: true };
    },
    openJson: async () => ({ ok: false }),
    openText: async () => ({ ok: false }),
  },
  clipboard: {
    write: async (text) => {
      await navigator.clipboard?.writeText(text);
      return { ok: true };
    },
  },
  shell: {
    openExternal: async (url) => {
      window.open(url, '_blank', 'noopener,noreferrer');
    },
  },
  fb: {
    openBrowser: async (_accountId, targetUrl) => {
      window.open(targetUrl || 'https://www.facebook.com/', '_blank', 'noopener,noreferrer');
      return { ok: true };
    },
    getCurrentDestination: async () => ({
      ok: false,
      error: 'Disponible en la aplicación de escritorio.',
    }),
    closeBrowser: async () => ({ ok: true }),
    scanVisibleGroups: async () => ({
      ok: false,
      items: [],
      error: 'Disponible en la aplicación de escritorio.',
    }),
  },
  on: (channel, cb) => {
    if (channel === 'data:changed') {
      const h = () => cb();
      window.addEventListener('fbgrupos:dataChanged', h);
      return () => window.removeEventListener('fbgrupos:dataChanged', h);
    }
    return () => {};
  },
};
