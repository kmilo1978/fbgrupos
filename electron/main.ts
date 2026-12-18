import { app, BrowserWindow, clipboard, dialog, ipcMain, nativeImage, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { SqliteStore } from './db';
import { JobEngine } from './jobEngine';
import { testAiConnection, fetchAiModels, generateAiVariant, generateAssistedReplies } from '../src/core/aiClient';
import { analyzeOpportunityWithAi, type AnalyzeOpportunityInput } from '../src/core/opportunities';
import { askSystemAssistant, type HelpContextSummary } from '../src/core/helpAssistant';
import { fetchGoogleTrends, generateTrendAngleWithAi } from '../src/core/trends';
import { fetchManagedPages } from '../src/core/metaGraph';
import type { Account, ActivityLog, AiConfig, AppSettings, Campaign, Destination, DestinationKind, MediaItem, OpportunityItem, ScheduledJob } from '../src/core/types';

let mainWindow: BrowserWindow | null = null;
let store: SqliteStore;
let engine: JobEngine;
const fbWindows = new Map<string, BrowserWindow>();

function broadcast(channel: string, payload?: unknown): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

async function createWindow(): Promise<void> {
  const dbPath = path.join(app.getPath('userData'), 'fbgrupos.sqlite');
  const wasmPath = path.join(app.getAppPath(), 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
  store = await SqliteStore.create(dbPath, fs.existsSync(wasmPath) ? wasmPath : undefined);
  engine = new JobEngine(
    store,
    (state) => broadcast('jobs:stateChanged', state),
    () => broadcast('data:changed'),
    (text) => clipboard.writeText(text),
  );
  engine.startTimers();

  mainWindow = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 1080,
    minHeight: 700,
    title: 'FBGrupos',
    backgroundColor: '#0B1114',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    await mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    await mainWindow.loadFile(path.join(app.getAppPath(), 'dist', 'index.html'));
  }
}

function registerIpc(): void {
  ipcMain.handle('data:snapshot', () => store.getSnapshot());
  ipcMain.handle('account:upsert', (_e, acc: Account) => {
    store.upsertAccount(acc);
    broadcast('data:changed');
    return { ok: true };
  });
  ipcMain.handle('account:delete', (_e, id: string) => {
    store.deleteAccount(id);
    broadcast('data:changed');
    return { ok: true };
  });
  ipcMain.handle('account:setActive', (_e, id: string) => {
    store.setSetting('activeAccountId', id);
    broadcast('data:changed');
    return { ok: true };
  });
  ipcMain.handle('dest:upsert', (_e, d: Destination) => {
    store.upsertDestination(d);
    broadcast('data:changed');
    return { ok: true };
  });
  ipcMain.handle('dest:toggle', (_e, id: string, selected: boolean) => {
    store.toggleDestination(id, selected);
    broadcast('data:changed');
    return { ok: true };
  });
  ipcMain.handle('dest:delete', (_e, id: string) => {
    store.deleteDestination(id);
    broadcast('data:changed');
    return { ok: true };
  });
  ipcMain.handle('dest:clear', (_e, accountId: string, kind: DestinationKind) => {
    store.clearDestinations(accountId, kind);
    broadcast('data:changed');
    return { ok: true };
  });
  ipcMain.handle('campaign:upsert', (_e, c: Campaign) => {
    store.upsertCampaign(c);
    broadcast('data:changed');
    return { ok: true };
  });
  ipcMain.handle('campaign:delete', (_e, id: string) => {
    store.deleteCampaign(id);
    broadcast('data:changed');
    return { ok: true };
  });
  ipcMain.handle('schedule:upsert', (_e, job: ScheduledJob) => {
    store.upsertScheduledJob(job);
    broadcast('data:changed');
    return { ok: true };
  });
  ipcMain.handle('schedule:delete', (_e, id: string) => {
    store.deleteScheduledJob(id);
    broadcast('data:changed');
    return { ok: true };
  });
  ipcMain.handle('ai:save', (_e, cfg: AiConfig) => {
    store.setSetting('aiConfig', cfg);
    broadcast('data:changed');
    return { ok: true };
  });
  ipcMain.handle('settings:save', (_e, s: AppSettings) => {
    store.setSetting('appSettings', s);
    broadcast('data:changed');
    return { ok: true };
  });
  ipcMain.handle('joinTemplates:save', (_e, templates: unknown) => {
    store.setSetting('joinTemplates', templates);
    broadcast('data:changed');
    return { ok: true };
  });
  ipcMain.handle('opportunity:upsert', (_e, item: OpportunityItem) => {
    store.upsertOpportunity(item);
    broadcast('data:changed');
    return { ok: true };
  });
  ipcMain.handle('opportunity:delete', (_e, id: string) => {
    store.deleteOpportunity(id);
    broadcast('data:changed');
    return { ok: true };
  });
  ipcMain.handle('opportunityKeywords:save', (_e, keywords: string[]) => {
    store.setSetting('opportunityKeywords', keywords);
    broadcast('data:changed');
    return { ok: true };
  });
  ipcMain.handle('adLibraryFavorites:save', (_e, favorites: unknown) => {
    store.setSetting('adLibraryFavorites', favorites);
    broadcast('data:changed');
    return { ok: true };
  });
  ipcMain.handle('logs:clear', () => {
    store.clearActivityLogs();
    broadcast('data:changed');
    return { ok: true };
  });
  ipcMain.handle('logs:append', (_e, log: ActivityLog) => {
    store.appendActivityLog(log);
    broadcast('data:changed');
    return { ok: true };
  });

  ipcMain.handle('jobs:state', () => engine.getState());
  ipcMain.handle('jobs:start', (_e, req) => engine.runPublishQueue(req));
  ipcMain.handle('jobs:pause', () => {
    engine.pause();
    return { ok: true };
  });
  ipcMain.handle('jobs:resume', () => {
    engine.resume();
    return { ok: true };
  });
  ipcMain.handle('jobs:stop', () => {
    engine.stop();
    return { ok: true };
  });
  ipcMain.handle('jobs:confirmAssisted', (_e, outcome: boolean | 'success' | 'pending_approval' | 'error') => {
    engine.confirmAssistedStep(outcome);
    return { ok: true };
  });
  ipcMain.handle('viral:start', (_e, cfg) => engine.startViral(cfg));
  ipcMain.handle('viral:stop', () => engine.stopViral());

  ipcMain.handle('ai:test', (_e, cfg: AiConfig) => testAiConnection(cfg));
  ipcMain.handle('ai:models', (_e, cfg: AiConfig) => fetchAiModels(cfg));
  ipcMain.handle('ai:variant', (_e, cfg: AiConfig, text: string) => generateAiVariant(cfg, text));
  ipcMain.handle(
    'ai:assistReplies',
    (_e, cfg: AiConfig, mode: 'join_questions' | 'comment_ideas', promptText: string, context: string) =>
      generateAssistedReplies(cfg, mode, promptText, context),
  );
  ipcMain.handle(
    'ai:analyzeOpportunity',
    (_e, cfg: AiConfig, input: AnalyzeOpportunityInput) =>
      analyzeOpportunityWithAi(cfg, input),
  );
  ipcMain.handle(
    'ai:askHelp',
    (_e, cfg: AiConfig, question: string, manualText: string, ctx: HelpContextSummary) =>
      askSystemAssistant(cfg, question, manualText, ctx),
  );
  ipcMain.handle(
    'trends:fetch',
    (_e, country: string, options?: { query?: string; limit?: number; source?: 'auto' | 'news' | 'trends' }) =>
      fetchGoogleTrends(country, options),
  );
  ipcMain.handle(
    'trends:angle',
    (_e, cfg: AiConfig, trendTitle: string, businessContext: string) =>
      generateTrendAngleWithAi(cfg, trendTitle, businessContext),
  );

  ipcMain.handle('meta:fetchPages', (_e, token: string) => fetchManagedPages(token));

  ipcMain.handle('files:pickMedia', async () => {
    const res = await dialog.showOpenDialog({
      properties: ['openFile', 'multiSelections'],
      filters: [
        {
          name: 'Imágenes y videos',
          extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'mp4', 'mov', 'webm', 'mkv', 'avi'],
        },
      ],
    });
    if (res.canceled) return [];
    const items: MediaItem[] = res.filePaths.map((p) => {
      const stat = fs.statSync(p);
      const ext = path.extname(p).toLowerCase();
      const isVideo = ['.mp4', '.mov', '.webm', '.mkv', '.avi'].includes(ext);
      let previewUrl: string | undefined;
      if (!isVideo) {
        try {
          const img = nativeImage.createFromPath(p);
          if (!img.isEmpty()) {
            previewUrl = img.resize({ width: 160 }).toDataURL();
          }
        } catch {
          previewUrl = undefined;
        }
      }
      return {
        id: crypto.randomUUID(),
        path: p,
        name: path.basename(p),
        kind: isVideo ? 'video' : 'image',
        sizeBytes: stat.size,
        previewUrl,
      };
    });
    return items;
  });

  ipcMain.handle('files:saveJson', async (_e, defaultName: string, content: string) => {
    const isCsv = defaultName.toLowerCase().endsWith('.csv');
    const res = await dialog.showSaveDialog({
      defaultPath: defaultName,
      filters: [
        isCsv
          ? { name: 'CSV', extensions: ['csv'] }
          : { name: 'JSON', extensions: ['json'] },
      ],
    });
    if (res.canceled || !res.filePath) return { ok: false };
    fs.writeFileSync(res.filePath, content, 'utf-8');
    return { ok: true, path: res.filePath };
  });

  ipcMain.handle('files:openJson', async () => {
    const res = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (res.canceled || !res.filePaths.length) return { ok: false };
    const content = fs.readFileSync(res.filePaths[0], 'utf-8');
    return { ok: true, content };
  });

  ipcMain.handle('files:openText', async () => {
    const res = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'Lista de texto o CSV', extensions: ['txt', 'csv'] }],
    });
    if (res.canceled || !res.filePaths.length) return { ok: false };
    const content = fs.readFileSync(res.filePaths[0], 'utf-8');
    return { ok: true, content };
  });

  ipcMain.handle('clipboard:write', (_e, text: string) => {
    clipboard.writeText(text);
    return { ok: true };
  });

  ipcMain.handle('shell:openExternal', (_e, url: string) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      return shell.openExternal(url);
    }
    return Promise.resolve();
  });

  ipcMain.handle('fb:openBrowser', async (_e, accountId: string, targetUrl?: string) => {
    const safeUrl =
      targetUrl && (targetUrl.startsWith('https://') || targetUrl.startsWith('http://'))
        ? targetUrl
        : 'https://www.facebook.com/';

    const acc = store.listAccounts().find((a) => a.id === accountId);
    const accLabel = acc?.name || accountId;

    let win = fbWindows.get(accountId);
    if (!win || win.isDestroyed()) {
      win = new BrowserWindow({
        width: 1180,
        height: 820,
        title: `Facebook — ${accLabel}`,
        webPreferences: {
          partition: `persist:fb_${accountId}`,
          contextIsolation: true,
          nodeIntegration: false,
        },
      });
      win.webContents.setWindowOpenHandler(({ url }) => {
        if (url.startsWith('https://') || url.startsWith('http://')) {
          void win?.loadURL(url);
        }
        return { action: 'deny' };
      });
      win.on('closed', () => {
        fbWindows.delete(accountId);
      });
      fbWindows.set(accountId, win);
    }
    win.setTitle(`Facebook — ${accLabel}`);
    win.show();
    win.focus();
    await win.loadURL(safeUrl);

    if (acc && acc.status !== 'connected') {
      store.upsertAccount({ ...acc, status: 'connected' });
      broadcast('data:changed');
    }
    return { ok: true };
  });

  ipcMain.handle('fb:getCurrentDestination', (_e, accountId: string) => {
    const win = fbWindows.get(accountId);
    if (!win || win.isDestroyed()) {
      return { ok: false, error: 'Primero abre Facebook para esta cuenta.' };
    }
    const url = win.webContents.getURL();
    const title = win.getTitle().replace(/\s*\|\s*Facebook.*$/i, '').trim();
    return { ok: true, url, title };
  });

  ipcMain.handle('fb:closeBrowser', (_e, accountId: string) => {
    const win = fbWindows.get(accountId);
    if (win && !win.isDestroyed()) {
      win.close();
    }
    fbWindows.delete(accountId);
    return { ok: true };
  });

  ipcMain.handle('fb:scanVisibleGroups', async (_e, accountId: string) => {
    const win = fbWindows.get(accountId);
    if (!win || win.isDestroyed()) {
      return { ok: false, items: [], error: 'Primero abre Facebook y busca grupos.' };
    }
    try {
      const items = (await win.webContents.executeJavaScript(`
        (() => {
          const skip = new Set(['feed', 'discover', 'joins', 'create', 'notifications', 'search']);
          const seen = new Set();
          const out = [];
          const links = Array.from(document.querySelectorAll('a[href*="/groups/"]'));
          for (const a of links) {
            const href = a.getAttribute('href') || '';
            const m = href.match(/^(?:https:\\/\\/[^/]+)?\\/groups\\/([^/?#]+)/i);
            if (!m) continue;
            const slug = m[1];
            if (!slug || skip.has(slug.toLowerCase())) continue;
            const cleanUrl = 'https://www.facebook.com/groups/' + slug;
            if (seen.has(cleanUrl)) continue;
            const rawText = (a.innerText || a.getAttribute('aria-label') || '').trim().split('\\n')[0].trim();
            if (!rawText || rawText.length < 2) continue;
            seen.add(cleanUrl);
            out.push({ name: rawText.slice(0, 90), url: cleanUrl });
            if (out.length >= 60) break;
          }
          return out;
        })()
      `)) as { name: string; url: string }[];
      return { ok: true, items };
    } catch (err) {
      return {
        ok: false,
        items: [],
        error: err instanceof Error ? err.message : 'No se pudieron leer los grupos visibles.',
      };
    }
  });
}

app.whenReady().then(async () => {
  registerIpc();
  await createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) void createWindow();
  });
});

app.on('window-all-closed', () => {
  engine?.stopTimers();
  if (process.platform !== 'darwin') app.quit();
});
