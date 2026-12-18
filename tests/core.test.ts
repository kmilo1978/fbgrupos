import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { countSpintaxCombinations, resolveSpintax } from '../src/core/spintax';
import {
  deriveModelsUrl,
  fetchAiModels,
  generateAiVariant,
  generateAssistedReplies,
  testAiConnection,
} from '../src/core/aiClient';
import {
  buildGroupSearchAssistUrl,
  fetchManagedPages,
  filterDestinationsForGrowth,
  publishToPageGraphApi,
} from '../src/core/metaGraph';
import { parseBulkDestinations } from '../src/core/bulkImport';
import {
  analyzeOpportunityWithAi,
  buildRandomSearchUrl,
  buildUtmUrl,
} from '../src/core/opportunities';
import {
  buildRelatedGroupQueries,
  computeJitterDelayMs,
  shuffleArray,
} from '../src/core/relatedGroups';
import {
  analyzePerformanceMetrics,
  auditPostAntiSpam,
  findFollowUpCandidates,
} from '../src/core/agents';
import { answerHelpLocally, askSystemAssistant } from '../src/core/helpAssistant';
import { buildAdLibraryUrl } from '../src/core/adLibrary';
import {
  computeAccountUsage,
  isMetaInternalLink,
  stripExternalLinks,
} from '../src/core/metaQuotas';
import {
  buildGiphySearchUrl,
  buildThreadsSearchUrl,
  countLinksInText,
  publishToThreadsApi,
  splitIntoThreadParts,
} from '../src/core/threads';
import {
  buildBrandPromptContext,
  DEFAULT_BRAND_KIT,
} from '../src/core/brandKit';
import {
  buildPollinationsImageUrl,
  deriveImagesUrl,
  fetchGoogleTrends,
  generateTrendAngleWithAi,
  parseGoogleNewsRss,
  parseGoogleTrendsRss,
} from '../src/core/trends';
import { SqliteStore } from '../electron/db';
import { createScheduledJobRecord, JobEngine } from '../electron/jobEngine';

describe('Spintax engine (F-02)', () => {
  it('resolves nested spintax and preserves emojis/newlines', () => {
    const template = '{Hola|Buenas} 👋\n{Oferta|Promo}';
    expect(countSpintaxCombinations(template)).toBe(4);
    const out = resolveSpintax(template, () => 0);
    expect(out).toBe('Hola 👋\nOferta');
  });
});

describe('SQLite persistence & CRUD (F-06, F-07, F-08, F-14, F-15)', () => {
  it('persists accounts, destinations, campaigns, logs and settings across reload', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fbgrupos-test-'));
    const dbPath = path.join(tmpDir, 'test.sqlite');

    const store1 = await SqliteStore.create(dbPath);
    store1.upsertAccount({
      id: 'acc2',
      name: 'Tienda Demo',
      authMode: 'graph_api',
      status: 'connected',
      createdAt: 1000,
    });
    store1.upsertDestination({
      id: 'grp1',
      accountId: 'acc2',
      kind: 'group',
      name: 'Grupo Ventas',
      url: 'https://www.facebook.com/groups/ventas',
      memberCount: 12000,
      postsPerDay: 25,
      selected: true,
      createdAt: 1000,
    });
    store1.upsertCampaign({
      id: 'camp1',
      name: 'Black Friday',
      text: '{Hola|Buenas} oferta',
      link: 'https://example.com',
      commentText: '',
      media: [],
      destinationKind: 'group',
      destinationIds: ['grp1'],
      accountIds: ['acc2'],
      delaySeconds: 15,
      parallelAccounts: false,
      useAi: false,
      createdAt: 1000,
      updatedAt: 1000,
    });

    const store2 = await SqliteStore.create(dbPath);
    expect(store2.listAccounts().some((a) => a.id === 'acc2')).toBe(true);
    expect(store2.listDestinations('acc2', 'group')).toHaveLength(1);
    expect(store2.listCampaigns()[0].name).toBe('Black Friday');
  });
});

describe('JobEngine, Scheduler & Viral Mode (F-05, F-10, F-11)', () => {
  it('executes dry-run queue, ticks due schedules, and rotates viral images', async () => {
    const store = await SqliteStore.create(null);
    store.upsertDestination({
      id: 'p1',
      accountId: 'default',
      kind: 'page',
      name: 'Mi Fanpage',
      url: 'https://facebook.com/p1',
      selected: true,
      createdAt: 1000,
    });

    const engine = new JobEngine(
      store,
      () => {},
      () => {},
    );

    const res = await engine.runPublishQueue({
      text: '{Hola|Saludos} comunidad',
      destinationIds: ['p1'],
      accountIds: ['default'],
      delaySeconds: 1,
      useAi: false,
      dryRun: true,
    });
    expect(res.ok).toBe(true);
    expect(store.listActivityLogs().some((l) => l.status === 'info')).toBe(true);

    // Viral rotation
    engine.startViral({
      images: [
        { id: '1', path: 'a.png', name: 'a.png', kind: 'image', sizeBytes: 100 },
        { id: '2', path: 'b.png', name: 'b.png', kind: 'image', sizeBytes: 100 },
      ],
      caption: 'Rotación',
      commentText: '',
      pageIds: ['p1'],
      intervalMinutes: 5,
    });
    await engine.runViralCycle();
    expect(store.getViralConfig().currentImageIndex).toBe(1);
    engine.stopViral();
    expect(store.getViralConfig().active).toBe(false);

    // Scheduler tick with daily repeat
    const dueJob = createScheduledJobRecord(
      'Diaria',
      {
        name: 'Diaria',
        text: 'Hola',
        link: '',
        commentText: '',
        media: [],
        destinationKind: 'page',
        destinationIds: ['p1'],
        accountIds: ['default'],
        delaySeconds: 1,
        parallelAccounts: false,
        useAi: false,
      },
      Date.now() - 1000,
      true,
    );
    store.upsertScheduledJob(dueJob);
    const tickPromise = engine.tickScheduler(Date.now());
    // Wait briefly for assisted confirmation prompt, then confirm
    await new Promise((r) => setTimeout(r, 50));
    engine.confirmAssistedStep(true);
    const ran = await tickPromise;
    expect(ran).toBe(1);
    const updatedJob = store.listScheduledJobs().find((j) => j.id === dueJob.id)!;
    expect(updatedJob.status).toBe('pending');
    expect(updatedJob.runAt).toBeGreaterThan(Date.now());
  });
});

describe('AI Client & Meta Graph helpers (F-09, F-12, F-13)', () => {
  it('derives models URL and handles AI requests', async () => {
    expect(deriveModelsUrl('https://api.openai.com/v1/chat/completions')).toBe(
      'https://api.openai.com/v1/models',
    );
    const mockFetch = vi.fn(async () =>
      new Response(JSON.stringify({ data: [{ id: 'gpt-4o-mini' }], choices: [{ message: { content: 'Variante' } }] }), {
        status: 200,
      }),
    ) as unknown as typeof fetch;

    const cfg = {
      provider: 'OpenAI' as const,
      endpoint: 'https://api.openai.com/v1/chat/completions',
      apiKey: 'sk-test',
      model: 'gpt-4o-mini',
    };
    expect((await testAiConnection(cfg, mockFetch)).ok).toBe(true);
    expect((await fetchAiModels(cfg, mockFetch)).models).toEqual(['gpt-4o-mini']);
    expect((await generateAiVariant(cfg, 'Hola', mockFetch)).text).toBe('Variante');

    const mockAssistFetch = vi.fn(async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: 'Respuesta 1\n---\nRespuesta 2' } }] }), {
        status: 200,
      }),
    ) as unknown as typeof fetch;
    const assistRes = await generateAssistedReplies(cfg, 'join_questions', '¿De dónde eres?', 'Tienda', mockAssistFetch);
    expect(assistRes.ok).toBe(true);
    expect(assistRes.suggestions).toEqual(['Respuesta 1', 'Respuesta 2']);
  });

  it('filters growth groups and formats Meta Graph calls', async () => {
    const groups = [
      { id: '1', accountId: 'default', kind: 'group' as const, name: 'G1', url: 'u1', memberCount: 1000, postsPerDay: 2, selected: false, createdAt: 1 },
      { id: '2', accountId: 'default', kind: 'group' as const, name: 'G2', url: 'u2', memberCount: 8000, postsPerDay: 15, selected: false, createdAt: 1 },
    ];
    const filtered = filterDestinationsForGrowth(groups, {
      topic: 'ventas',
      maxCount: 10,
      delaySeconds: 30,
      minMembers: 5000,
      maxMembers: 0,
      activeOnly: true,
    });
    expect(filtered.map((g) => g.id)).toEqual(['2']);
    expect(buildGroupSearchAssistUrl('ventas colombia')).toContain('ventas%20colombia');

    const mockGraphFetch = vi.fn(async () =>
      new Response(JSON.stringify({ data: [{ id: '123', name: 'Page 1' }], id: 'post_1' }), {
        status: 200,
      }),
    ) as unknown as typeof fetch;
    expect((await fetchManagedPages('tok', mockGraphFetch)).pages).toHaveLength(1);
    expect((await publishToPageGraphApi('123', 'tok', 'Hola', undefined, mockGraphFetch)).ok).toBe(true);
  });

  it('parses and deduplicates bulk group/page lists from CSV or plain URLs', () => {
    const raw = `
      https://www.facebook.com/groups/uno/
      Grupo Dos,https://www.facebook.com/groups/dos
      https://www.facebook.com/groups/uno
      linea invalida sin url
    `;
    const parsed = parseBulkDestinations(raw);
    expect(parsed).toEqual([
      { name: 'uno', url: 'https://www.facebook.com/groups/uno' },
      { name: 'Grupo Dos', url: 'https://www.facebook.com/groups/dos' },
    ]);
  });

  it('supports niche segmentation, pending_approval outcome, and round-robin account rotation', async () => {
    const store = await SqliteStore.create(null);
    store.upsertAccount({
      id: 'accB',
      name: 'Cuenta B',
      authMode: 'assisted',
      status: 'connected',
      createdAt: 1000,
    });
    store.upsertDestination({
      id: 'g1',
      accountId: 'default',
      kind: 'group',
      name: 'Grupo 1',
      url: 'https://facebook.com/groups/1',
      niche: 'Ventas',
      selected: true,
      createdAt: 1000,
    });
    store.upsertDestination({
      id: 'g2',
      accountId: 'default',
      kind: 'group',
      name: 'Grupo 2',
      url: 'https://facebook.com/groups/2',
      niche: 'Ventas',
      selected: true,
      createdAt: 1000,
    });
    expect(store.listDestinations('default', 'group')[0].niche).toBe('Ventas');

    const engine = new JobEngine(store, () => {}, () => {});
    const queuePromise = engine.runPublishQueue({
      text: 'Hola nicho',
      destinationIds: ['g1', 'g2'],
      accountIds: ['default', 'accB'],
      delaySeconds: 1,
      useAi: false,
      rotateAccounts: true,
    });

    await new Promise((r) => setTimeout(r, 40));
    engine.confirmAssistedStep('pending_approval');
    await new Promise((r) => setTimeout(r, 1100));
    engine.confirmAssistedStep('success');
    await queuePromise;

    const logs = store.listActivityLogs();
    expect(logs.some((l) => l.status === 'pending_approval')).toBe(true);
    expect(logs.some((l) => l.accountName === 'Cuenta B')).toBe(true);
  });

  it('builds UTM links, random group/post searches, and classifies opportunities by minComments', async () => {
    const utm = buildUtmUrl('https://miweb.com/demo', {
      medium: 'post',
      campaign: 'Lanzamiento Pro',
      content: 'op1',
    });
    expect(utm).toContain('utm_source=facebook');
    expect(utm).toContain('utm_medium=post');
    expect(utm).toContain('utm_campaign=lanzamiento_pro');
    expect(utm).toContain('utm_content=op1');

    const groupSearch = buildRandomSearchUrl(['ventas'], 'group', () => 0);
    const postSearch = buildRandomSearchUrl(['ventas'], 'post', () => 0);
    expect(groupSearch?.url).toContain('/search/groups/?q=ventas');
    expect(postSearch?.url).toContain('/search/posts/?q=ventas');

    const cfg = {
      provider: 'OpenAI' as const,
      endpoint: 'https://api.openai.com/v1/chat/completions',
      apiKey: 'sk-test',
      model: 'gpt-4o-mini',
    };
    const belowMin = await analyzeOpportunityWithAi(cfg, {
      targetKind: 'post',
      postText: 'Busco agencia',
      commentsText: '',
      commentCount: 2,
      minComments: 5,
      businessContext: 'Agencia',
      includeLink: true,
      utmUrl: utm,
    });
    expect(belowMin.ok).toBe(false);

    const mockOpFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  intent: 'alta',
                  reason: 'Pregunta directa por precio',
                  reply: `Te comparto más detalles aquí: ${utm}`,
                }),
              },
            },
          ],
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    const okRes = await analyzeOpportunityWithAi(
      cfg,
      {
        targetKind: 'group',
        postText: '¿Cuánto cuesta una web?',
        commentsText: 'Yo también busco precio',
        commentCount: 8,
        minComments: 5,
        businessContext: 'Agencia web',
        includeLink: true,
        utmUrl: utm,
      },
      mockOpFetch,
    );
    expect(okRes.ok).toBe(true);
    expect(okRes.intent).toBe('alta');
    expect(okRes.suggestedReply).toContain('utm_source=facebook');
  });

  it('supports related group query generation, shuffle, and jitter delays', () => {
    const queries = buildRelatedGroupQueries('tecnologia', 4);
    expect(queries).toHaveLength(4);
    expect(queries.every((q) => q.includes('tecnologia'))).toBe(true);

    const shuffled = shuffleArray([1, 2, 3, 4], () => 0.25);
    expect(shuffled).toHaveLength(4);
    expect(shuffled.sort()).toEqual([1, 2, 3, 4]);

    expect(computeJitterDelayMs(60, false)).toBe(60_000);
    const jittered = computeJitterDelayMs(60, true, () => 0.5);
    expect(jittered).toBe(60_000);
    const lowJitter = computeJitterDelayMs(60, true, () => 0);
    expect(lowJitter).toBe(42_000);
  });

  it('audits anti-spam risk, analyzes niche/hour performance, and finds follow-up candidates', () => {
    const spammy = auditPostAntiSpam('GANA DINERO FACIL HOY MISMO!!!', 'https://a.com', 10);
    expect(spammy.risk).not.toBe('Bajo');
    expect(spammy.warnings.length).toBeGreaterThan(0);

    const clean = auditPostAntiSpam('{Hola|Buenas} comparto información útil.', '', 2);
    expect(clean.risk).toBe('Bajo');

    const aiPersonalized = auditPostAntiSpam('Texto base para muchos grupos.', 'https://a.com', 10, true, 2, true);
    expect(aiPersonalized.score).toBe(100);
    expect(aiPersonalized.risk).toBe('Bajo');

    const report = analyzePerformanceMetrics(
      [
        {
          id: '1',
          kind: 'publish',
          status: 'pending_approval',
          destinationName: 'Grupo 1',
          message: 'Pend',
          createdAt: new Date(2026, 11, 18, 14, 0, 0).getTime(),
        },
        {
          id: '2',
          kind: 'publish',
          status: 'pending_approval',
          destinationName: 'Grupo 1',
          message: 'Pend 2',
          createdAt: new Date(2026, 11, 18, 14, 30, 0).getTime(),
        },
      ],
      [
        {
          id: 'd1',
          accountId: 'default',
          kind: 'group',
          name: 'Grupo 1',
          url: 'https://fb.com/g1',
          niche: 'Ventas',
          selected: true,
          createdAt: 1,
        },
      ],
    );
    expect(report.nicheStats[0].niche).toBe('Ventas');
    expect(report.recommendations.some((r) => r.includes('Ventas'))).toBe(true);

    const now = Date.now();
    const candidates = findFollowUpCandidates(
      [
        {
          id: 'o1',
          targetKind: 'post',
          searchQuery: '',
          postUrl: '',
          postText: 'Old',
          commentsText: '',
          commentCount: 5,
          intent: 'alta',
          intentReason: '',
          suggestedReply: 'Hola',
          includeLink: false,
          utmUrl: '',
          status: 'approved',
          createdAt: now - 30 * 3_600_000,
        },
      ],
      24,
      now,
    );
    expect(candidates).toHaveLength(1);
  });

  it('answers system questions locally without API key and via AI when configured', async () => {
    expect(answerHelpLocally('¿Cómo conecto mi sesión de Facebook?')).toContain('Entrar a Facebook');
    expect(answerHelpLocally('¿Para qué sirve el modo prueba simulado?')).toContain('Enviar de verdad ahora');

    const localRes = await askSystemAssistant(
      { provider: 'OpenAI', endpoint: 'https://api.openai.com/v1/chat/completions', apiKey: '', model: 'gpt-4o-mini' },
      '¿Dónde está el manual?',
      'Manual...',
      { accountsCount: 1, connectedAccounts: 0, groupsCount: 0, pagesCount: 0, campaignsCount: 0, aiConfigured: false },
    );
    expect(localRes.source).toBe('local');
    expect(localRes.answer).toContain('Ajustes');
  });

  it('builds Meta Ad Library URLs with advanced search variables', () => {
    const url = buildAdLibraryUrl({
      query: 'ortodoncia',
      searchMode: 'keyword',
      country: 'CO',
      activeStatus: 'active',
      adType: 'all',
      mediaType: 'video',
      platforms: ['facebook', 'instagram'],
      language: 'es',
      startDateMin: '2026-01-01',
      startDateMax: '2026-12-01',
      sortMode: 'total_impressions',
    });
    expect(url).toContain('facebook.com/ads/library');
    expect(url).toContain('q=ortodoncia');
    expect(url).toContain('country=CO');
    expect(url).toContain('is_targeted_country=false');
    expect(url).toContain('media_type=video');
    expect(url).toContain('publisher_platforms%5B0%5D=facebook');
    expect(url).toContain('content_languages%5B0%5D=es');
    expect(url).toContain('start_date%5Bmin%5D=2026-01-01');
    expect(url).toContain('total_impressions');

    const advUrl = buildAdLibraryUrl({
      query: 'Nike',
      searchMode: 'advertiser',
      pageId: '15087023444',
      country: 'CO',
      activeStatus: 'active',
      adType: 'all',
      mediaType: 'all',
      platforms: ['facebook'],
      language: 'es',
      sortMode: 'relevancy_monthly_grouped',
    });
    expect(advUrl).toContain('view_all_page_id=15087023444');

    const customUrl = buildAdLibraryUrl({
      query: 'clínica',
      searchMode: 'exact',
      country: 'CO',
      activeStatus: 'active',
      adType: 'custom',
      customAdType: 'salud',
      mediaType: 'all',
      platforms: ['facebook'],
      language: 'es',
      sortMode: 'relevancy_monthly_grouped',
    });
    expect(customUrl).toContain('ad_type=all');
    expect(customUrl).toContain('search_type=keyword_exact_phrase');
    expect(customUrl).toContain('salud');
  });

  it('tracks Meta One monthly external link quota and strips external links while keeping WhatsApp/IG', () => {
    expect(isMetaInternalLink('https://wa.me/573001234567')).toBe(true);
    expect(isMetaInternalLink('https://instagram.com/mitienda')).toBe(true);
    expect(isMetaInternalLink('https://miweb.com/oferta')).toBe(false);

    expect(stripExternalLinks('Mira https://miweb.com y escríbeme https://wa.me/57300')).toBe(
      'Mira y escríbeme https://wa.me/57300',
    );

    const now = Date.now();
    const usage = computeAccountUsage(
      {
        id: 'a1',
        name: 'Cuenta Free',
        authMode: 'assisted',
        status: 'connected',
        metaPlan: 'free',
        maturity: 'new',
        createdAt: now,
      },
      [
        {
          id: 'l1',
          kind: 'publish',
          status: 'success',
          accountName: 'Cuenta Free',
          hasExternalLink: true,
          message: 'Post 1',
          createdAt: now,
        },
        {
          id: 'l2',
          kind: 'publish',
          status: 'pending_approval',
          accountName: 'Cuenta Free',
          hasExternalLink: true,
          message: 'Post 2',
          createdAt: now,
        },
      ],
      now,
    );
    expect(usage.monthlyExternalLinks).toBe(2);
    expect(usage.linkQuotaReached).toBe(true);
    expect(usage.dailyPostLimit).toBe(15);
    expect(usage.warning).toContain('2/2');
  });

  it('supports Threads link limit (max 5), thread splitting, search URLs, and API publishing', async () => {
    expect(countLinksInText('https://a.com https://b.com https://c.com')).toBe(3);
    expect(buildThreadsSearchUrl('marketing digital')).toContain('threads.net/search?q=marketing%20digital');
    expect(buildGiphySearchUrl('feliz viernes')).toContain('giphy.com/search/feliz-viernes');

    const longText = 'palabra '.repeat(120);
    const parts = splitIntoThreadParts(longText, 500);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.every((p) => p.length <= 500)).toBe(true);

    const tooManyLinks = Array.from({ length: 6 }, (_, i) => `https://site${i}.com`).join(' ');
    const blocked = await publishToThreadsApi('123', 'tok', tooManyLinks);
    expect(blocked.ok).toBe(false);

    const mockThreadsFetch = vi.fn(async (url: RequestInfo | URL) => {
      const s = String(url);
      if (s.endsWith('/threads_publish')) {
        return new Response(JSON.stringify({ id: 'thread_pub_1' }), { status: 200 });
      }
      return new Response(JSON.stringify({ id: 'container_1' }), { status: 200 });
    }) as unknown as typeof fetch;

    const ok = await publishToThreadsApi('123', 'tok', 'Hola Threads', { topicTag: 'marketing' }, mockThreadsFetch);
    expect(ok.ok).toBe(true);
    expect(ok.threadId).toBe('thread_pub_1');
  });

  it('parses Google Trends RSS items accurately', () => {
    const sampleXml = `
      <rss><channel>
        <item>
          <title><![CDATA[Inteligencia Artificial]]></title>
          <ht:approx_traffic>50K+</ht:approx_traffic>
          <pubDate>Fri, 18 Dec 2026 16:00:00 -0500</pubDate>
          <link>https://trends.google.com/example</link>
          <ht:news_item_title>Nueva herramienta viral</ht:news_item_title>
        </item>
      </channel></rss>
    `;
    const parsed = parseGoogleTrendsRss(sampleXml);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].title).toBe('Inteligencia Artificial');
    expect(parsed[0].approxTraffic).toBe('50K+');
  });

  it('parses Google News RSS with publisher and respects limit & auto source switching', async () => {
    const sampleNewsXml = `
      <rss><channel>
        <item>
          <title>Tendencia 1 en odontología - El Tiempo</title>
          <pubDate>Fri, 18 Dec 2026 16:00:00 -0500</pubDate>
          <link>https://news.google.com/1</link>
          <source url="https://eltiempo.com">El Tiempo</source>
        </item>
        <item>
          <title>Tendencia 2 en odontología - Semana</title>
          <pubDate>Fri, 18 Dec 2026 15:00:00 -0500</pubDate>
          <link>https://news.google.com/2</link>
          <source url="https://semana.com">Semana</source>
        </item>
      </channel></rss>
    `;
    const parsedLimited = parseGoogleNewsRss(sampleNewsXml, 1);
    expect(parsedLimited).toHaveLength(1);
    expect(parsedLimited[0].title).toBe('Tendencia 1 en odontología');
    expect(parsedLimited[0].media).toBe('El Tiempo');
    expect(parsedLimited[0].source).toBe('news');

    const mockFetch = vi.fn(async (url: RequestInfo | URL) => {
      expect(String(url)).toContain('news.google.com/rss/search');
      expect(String(url)).toContain('cl%C3%ADnica');
      return new Response(sampleNewsXml, { status: 200 });
    }) as unknown as typeof fetch;

    const res = await fetchGoogleTrends('CO', { query: 'clínica dental', limit: 50, source: 'auto' }, mockFetch);
    expect(res.ok).toBe(true);
    expect(res.sourceUsed).toBe('news');
    expect(res.items).toHaveLength(2);
  });

  it('generates AI trend copy with brand identity context and falls back to branded local cards (no Pollinations rate limit)', async () => {
    expect(deriveImagesUrl('https://api.openai.com/v1/chat/completions')).toBe(
      'https://api.openai.com/v1/images/generations',
    );
    expect(buildPollinationsImageUrl('coffee studio', 7)).toContain('image.pollinations.ai/prompt/');

    const brandCtx = buildBrandPromptContext({
      ...DEFAULT_BRAND_KIT,
      brandName: 'Mi Marca',
      handle: '@mimarca',
      primaryColor: '#FF5500',
      brandMd: 'Tono cercano y directo.',
    });
    expect(brandCtx).toContain('Mi Marca');
    expect(brandCtx).toContain('#FF5500');
    expect(brandCtx).toContain('Tono cercano y directo.');

    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  fbPost: '{Hola|Buenas} tendencia',
                  threadsPost: 'Tendencia corta',
                  headline: 'Multa histórica contra llamadas spam',
                  subline: 'Aprende cómo bloquearlas hoy mismo.',
                  imagePrompts: ['Editorial photo 1', 'Modern graphic 2'],
                }),
              },
            },
          ],
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    const res = await generateTrendAngleWithAi(
      {
        provider: 'Groq',
        endpoint: 'https://api.groq.com/openai/v1/chat/completions',
        apiKey: 'gsk-test',
        model: 'openai/gpt-oss-20b',
      },
      'Llamadas spam',
      brandCtx,
      mockFetch,
    );
    expect(res.ok).toBe(true);
    expect(res.headline).toBe('Multa histórica contra llamadas spam');
    expect(res.imagePrompts).toHaveLength(2);
    expect(res.imageSource).toBe('branded_local');
    expect(res.imageUrls).toHaveLength(0);
  });
});
