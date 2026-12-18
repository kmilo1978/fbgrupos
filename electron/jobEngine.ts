import crypto from 'node:crypto';
import type { SqliteStore } from './db';
import { resolveSpintax } from '../src/core/spintax';
import { generateAiVariant } from '../src/core/aiClient';
import { publishToPageGraphApi } from '../src/core/metaGraph';
import { computeJitterDelayMs, shuffleArray } from '../src/core/relatedGroups';
import {
  computeAccountUsage,
  extractExternalUrls,
  stripExternalLinks,
} from '../src/core/metaQuotas';
import type { Account, Campaign, Destination, JobState, ScheduledJob, ViralConfig } from '../src/core/types';

export type AssistedOutcome = 'success' | 'pending_approval' | 'error';

export interface PublishRequest {
  text: string;
  link?: string;
  extraLinks?: string[];
  randomOmitLink?: boolean;
  commentText?: string;
  destinationIds: string[];
  accountIds: string[];
  delaySeconds: number;
  useAi: boolean;
  rotateAccounts?: boolean;
  shuffleOrder?: boolean;
  randomDelayJitter?: boolean;
  dryRun?: boolean;
}

export class JobEngine {
  private store: SqliteStore;
  private onStateChange: (state: JobState) => void;
  private onDataChange: () => void;
  private onCopyClipboard?: (text: string) => void;
  private state: JobState = {
    status: 'idle',
    total: 0,
    completed: 0,
    succeeded: 0,
    failed: 0,
    currentStep: '',
    awaitingUserConfirmation: null,
  };
  private paused = false;
  private stopped = false;
  private confirmResolver: ((outcome: AssistedOutcome) => void) | null = null;
  private schedulerTimer: NodeJS.Timeout | null = null;
  private viralTimer: NodeJS.Timeout | null = null;

  constructor(
    store: SqliteStore,
    onStateChange: (state: JobState) => void,
    onDataChange: () => void,
    onCopyClipboard?: (text: string) => void,
  ) {
    this.store = store;
    this.onStateChange = onStateChange;
    this.onDataChange = onDataChange;
    this.onCopyClipboard = onCopyClipboard;
  }

  getState(): JobState {
    return { ...this.state };
  }

  startTimers(): void {
    if (!this.schedulerTimer) {
      this.schedulerTimer = setInterval(() => {
        void this.tickScheduler();
      }, 15_000);
    }
    const viral = this.store.getViralConfig();
    if (viral.active) {
      this.armViral(false);
    }
  }

  stopTimers(): void {
    if (this.schedulerTimer) clearInterval(this.schedulerTimer);
    if (this.viralTimer) clearTimeout(this.viralTimer);
    this.schedulerTimer = null;
    this.viralTimer = null;
  }

  private emitState(patch: Partial<JobState>): void {
    this.state = { ...this.state, ...patch };
    this.onStateChange(this.getState());
  }

  pause(): void {
    this.paused = true;
    this.emitState({ status: 'paused', currentStep: 'Cola en pausa' });
  }

  resume(): void {
    this.paused = false;
    this.emitState({ status: 'running', currentStep: 'Reanudando cola…' });
  }

  stop(): void {
    this.stopped = true;
    this.paused = false;
    if (this.confirmResolver) {
      this.confirmResolver('error');
      this.confirmResolver = null;
    }
    this.emitState({
      status: 'stopped',
      currentStep: 'Detenido por el usuario',
      awaitingUserConfirmation: null,
    });
  }

  confirmAssistedStep(outcome: boolean | AssistedOutcome): void {
    if (this.confirmResolver) {
      const res = this.confirmResolver;
      this.confirmResolver = null;
      this.emitState({ awaitingUserConfirmation: null });
      const normalized: AssistedOutcome =
        typeof outcome === 'boolean' ? (outcome ? 'success' : 'error') : outcome;
      res(normalized);
    }
  }

  private async waitWhilePaused(): Promise<void> {
    while (this.paused && !this.stopped) {
      await new Promise((r) => setTimeout(r, 250));
    }
  }

  private async sleepInterruptible(ms: number): Promise<void> {
    const step = 250;
    let elapsed = 0;
    while (elapsed < ms && !this.stopped) {
      await this.waitWhilePaused();
      await new Promise((r) => setTimeout(r, Math.min(step, ms - elapsed)));
      elapsed += step;
    }
  }

  async runPublishQueue(req: PublishRequest): Promise<{ ok: boolean; error?: string }> {
    if (this.state.status === 'running') {
      return { ok: false, error: 'Ya hay una cola en ejecución.' };
    }

    const allDestinations = this.store.listDestinations();
    const destMap = new Map(allDestinations.map((d) => [d.id, d]));
    const rawTargets = req.destinationIds
      .map((id) => destMap.get(id))
      .filter((d): d is Destination => Boolean(d));
    const targets = req.shuffleOrder ? shuffleArray(rawTargets) : rawTargets;
    if (targets.length === 0) {
      return { ok: false, error: 'Selecciona al menos un destino.' };
    }

    const accounts = this.store.listAccounts();
    const activeAccounts = accounts.filter((a) => req.accountIds.includes(a.id));
    const pool = activeAccounts.length > 0 ? activeAccounts : accounts;
    const fallbackAccount: Account = pool[0];

    this.paused = false;
    this.stopped = false;
    this.emitState({
      status: 'running',
      total: targets.length,
      completed: 0,
      succeeded: 0,
      failed: 0,
      currentStep: 'Iniciando cola de publicación…',
      awaitingUserConfirmation: null,
    });

    const aiConfig = this.store.getSetting('aiConfig', {
      provider: 'OpenAI' as const,
      endpoint: 'https://api.openai.com/v1/chat/completions',
      apiKey: '',
      model: 'gpt-4o-mini',
    });

    for (let i = 0; i < targets.length; i += 1) {
      if (this.stopped) break;
      await this.waitWhilePaused();
      if (this.stopped) break;

      const dest: Destination = targets[i];
      const acc = req.rotateAccounts
        ? pool[i % pool.length]
        : (accounts.find((a) => a.id === dest.accountId) ?? fallbackAccount);

      let text = resolveSpintax(req.text);
      if (req.useAi && aiConfig.apiKey) {
        this.emitState({ currentStep: `Generando variación IA para ${dest.name}…` });
        const aiRes = await generateAiVariant(aiConfig, text);
        if (aiRes.ok) {
          text = aiRes.text;
        } else {
          this.log('publish', 'warn', dest.name, acc?.name, `IA falló (${aiRes.error}); se usó texto original.`);
        }
      }

      const linkPool = [req.link?.trim() || '', ...(req.extraLinks ?? []).map((l) => l.trim())].filter(
        Boolean,
      );
      let chosenLink: string | undefined;
      if (linkPool.length > 0) {
        const omitThisTurn = Boolean(req.randomOmitLink) && Math.random() < 0.5;
        if (!omitThisTurn) {
          chosenLink = linkPool[i % linkPool.length];
        }
      }

      const usage = acc ? computeAccountUsage(acc, this.store.listActivityLogs()) : null;
      if (usage?.linkQuotaReached && extractExternalUrls(text, chosenLink).length > 0) {
        text = stripExternalLinks(text);
        if (chosenLink && extractExternalUrls('', chosenLink).length > 0) {
          chosenLink = undefined;
        }
        this.log(
          'publish',
          'warn',
          dest.name,
          acc?.name,
          `Cuota mensual Meta One alcanzada (${usage.monthlyExternalLinks}/${usage.monthlyLinkLimit}): enlace externo omitido automáticamente.`,
        );
      }

      if (chosenLink && !text.includes(chosenLink) && dest.kind === 'group') {
        text = `${text}\n\n${chosenLink}`;
      }
      const postHasExternalLink = !req.dryRun && extractExternalUrls(text, chosenLink).length > 0;

      this.emitState({ currentStep: `Procesando ${dest.name} (${i + 1}/${targets.length})…` });

      let outcome: AssistedOutcome = 'error';
      let detail = '';

      if (req.dryRun) {
        outcome = 'info' as unknown as AssistedOutcome;
        detail = `Simulación (modo prueba — NO publicado en Facebook · cuenta: ${acc?.name ?? 'principal'}).`;
      } else if (dest.kind === 'page' && acc?.authMode === 'graph_api' && acc.pageAccessToken) {
        const res = await publishToPageGraphApi(
          dest.externalId || dest.id,
          acc.pageAccessToken,
          text,
          chosenLink,
        );
        outcome = res.ok ? 'success' : 'error';
        detail = res.ok ? `Publicado en Fanpage vía Graph API (ID: ${res.postId})` : (res.error ?? 'Error Graph API');
      } else {
        // Assisted flow: copy text to clipboard and wait for explicit user confirmation
        this.onCopyClipboard?.(text);
        this.emitState({
          currentStep: `Texto copiado al portapapeles · Esperando confirmación para ${dest.name}`,
          awaitingUserConfirmation: {
            accountId: acc?.id ?? 'default',
            destinationId: dest.id,
            destinationName: dest.name,
            url: dest.url,
            resolvedText: text,
          },
        });
        outcome = await new Promise<AssistedOutcome>((resolve) => {
          this.confirmResolver = resolve;
        });
        detail =
          outcome === 'success'
            ? `Publicado y confirmado (${acc?.name ?? 'asistido'}).`
            : outcome === 'pending_approval'
              ? `Enviado; pendiente de aprobación de admin (${acc?.name ?? 'asistido'}).`
              : 'Omitida o cancelada en flujo asistido.';
      }

      this.log(
        'publish',
        req.dryRun ? 'info' : outcome,
        dest.name,
        acc?.name,
        detail,
        postHasExternalLink && (outcome === 'success' || outcome === 'pending_approval'),
      );

      this.emitState({
        completed: i + 1,
        succeeded:
          this.state.succeeded +
          (!req.dryRun && (outcome === 'success' || outcome === 'pending_approval') ? 1 : 0),
        failed: this.state.failed + (!req.dryRun && outcome === 'error' ? 1 : 0),
      });

      if (i < targets.length - 1 && !this.stopped) {
        const delayMs = computeJitterDelayMs(req.delaySeconds, Boolean(req.randomDelayJitter));
        this.emitState({
          currentStep: `Esperando ${Math.round(delayMs / 1000)}s antes del siguiente destino…`,
        });
        await this.sleepInterruptible(delayMs);
      }
    }

    this.emitState({
      status: this.stopped ? 'stopped' : 'idle',
      currentStep: this.stopped ? 'Cola detenida' : 'Cola finalizada',
      awaitingUserConfirmation: null,
    });
    this.onDataChange();
    return { ok: true };
  }

  async tickScheduler(now: number = Date.now()): Promise<number> {
    const jobs = this.store.listScheduledJobs();
    let executed = 0;
    for (const job of jobs) {
      if (job.status !== 'pending') continue;
      if (job.runAt <= now) {
        executed += 1;
        this.store.upsertScheduledJob({ ...job, status: 'running' });
        this.log('schedule', 'info', undefined, undefined, `Ejecutando programación: ${job.title}`);
        this.onDataChange();

        if (this.state.status !== 'running') {
          await this.runPublishQueue({
            text: job.payload.text,
            link: job.payload.link,
            commentText: job.payload.commentText,
            destinationIds: job.payload.destinationIds,
            accountIds: job.payload.accountIds,
            delaySeconds: job.payload.delaySeconds,
            useAi: job.payload.useAi,
          });
        }

        if (job.repeatDaily) {
          const nextRun = job.runAt + 24 * 60 * 60 * 1000;
          this.store.upsertScheduledJob({ ...job, status: 'pending', runAt: nextRun });
        } else {
          this.store.upsertScheduledJob({ ...job, status: 'completed' });
        }
        this.onDataChange();
      }
    }
    return executed;
  }

  startViral(config: Omit<ViralConfig, 'id' | 'active' | 'currentImageIndex' | 'nextRunAt'>): ViralConfig {
    const next: ViralConfig = {
      id: 'default',
      active: true,
      images: config.images,
      caption: config.caption,
      commentText: config.commentText,
      pageIds: config.pageIds,
      intervalMinutes: Math.max(1, config.intervalMinutes),
      currentImageIndex: 0,
      nextRunAt: Date.now() + Math.max(1, config.intervalMinutes) * 60_000,
    };
    this.store.saveViralConfig(next);
    this.log('viral', 'info', undefined, undefined, `Modo viral iniciado (cada ${next.intervalMinutes} min).`);
    this.armViral(true);
    this.onDataChange();
    return next;
  }

  stopViral(): ViralConfig {
    const current = this.store.getViralConfig();
    const updated: ViralConfig = { ...current, active: false, nextRunAt: null };
    this.store.saveViralConfig(updated);
    if (this.viralTimer) {
      clearTimeout(this.viralTimer);
      this.viralTimer = null;
    }
    this.log('viral', 'info', undefined, undefined, 'Modo viral detenido.');
    this.onDataChange();
    return updated;
  }

  private armViral(immediate: boolean): void {
    if (this.viralTimer) clearTimeout(this.viralTimer);
    const current = this.store.getViralConfig();
    if (!current.active || current.images.length === 0 || current.pageIds.length === 0) return;
    const delayMs = immediate ? 1500 : Math.max(1, current.intervalMinutes) * 60_000;
    this.viralTimer = setTimeout(() => {
      void this.runViralCycle();
    }, delayMs);
  }

  async runViralCycle(): Promise<void> {
    const current = this.store.getViralConfig();
    if (!current.active || current.images.length === 0) return;
    const idx = current.currentImageIndex % current.images.length;
    const image = current.images[idx];

    this.log(
      'viral',
      'info',
      undefined,
      undefined,
      `Ciclo viral: imagen ${idx + 1}/${current.images.length} (${image.name}) → ${current.pageIds.length} página(s).`,
    );

    const nextIdx = (idx + 1) % current.images.length;
    const updated: ViralConfig = {
      ...current,
      currentImageIndex: nextIdx,
      nextRunAt: Date.now() + Math.max(1, current.intervalMinutes) * 60_000,
    };
    this.store.saveViralConfig(updated);
    this.onDataChange();
    this.armViral(false);
  }

  private log(
    kind: 'publish' | 'viral' | 'growth' | 'schedule' | 'system',
    status: 'success' | 'pending_approval' | 'error' | 'info' | 'warn',
    destinationName: string | undefined,
    accountName: string | undefined,
    message: string,
    hasExternalLink = false,
  ): void {
    this.store.appendActivityLog({
      id: crypto.randomUUID(),
      kind,
      status,
      destinationName,
      accountName,
      hasExternalLink,
      message,
      createdAt: Date.now(),
    });
  }
}

export function createScheduledJobRecord(
  title: string,
  payload: Omit<Campaign, 'id' | 'createdAt' | 'updatedAt'>,
  runAt: number,
  repeatDaily: boolean,
  campaignId?: string | null,
): ScheduledJob {
  return {
    id: crypto.randomUUID(),
    campaignId: campaignId ?? null,
    title,
    payload,
    runAt,
    repeatDaily,
    status: 'pending',
    createdAt: Date.now(),
  };
}
