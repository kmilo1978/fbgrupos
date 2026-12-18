import type { AiConfig } from './types';

export type TrendSource = 'auto' | 'news' | 'trends';

export interface FetchTrendsOptions {
  query?: string;
  limit?: number;
  source?: TrendSource;
}

export interface TrendItem {
  title: string;
  approxTraffic: string;
  pubDate: string;
  link: string;
  newsTitle: string;
  source?: 'trends' | 'news';
  media?: string;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

export function parseGoogleTrendsRss(xml: string): TrendItem[] {
  const items: TrendItem[] = [];
  const itemMatches = xml.match(/<item>([\s\S]*?)<\/item>/gi) ?? [];

  for (const block of itemMatches) {
    const title = decodeXmlEntities(block.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? '');
    if (!title) continue;
    const approxTraffic = decodeXmlEntities(
      block.match(/<ht:approx_traffic>([\s\S]*?)<\/ht:approx_traffic>/i)?.[1] ?? '',
    );
    const pubDate = decodeXmlEntities(block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] ?? '');
    const link = decodeXmlEntities(block.match(/<link>([\s\S]*?)<\/link>/i)?.[1] ?? '');
    const newsTitle = decodeXmlEntities(
      block.match(/<ht:news_item_title>([\s\S]*?)<\/ht:news_item_title>/i)?.[1] ?? '',
    );
    items.push({ title, approxTraffic, pubDate, link, newsTitle });
  }
  return items;
}

export function parseGoogleNewsRss(xml: string, limit = 50): TrendItem[] {
  const maxItems = Math.max(1, Math.min(100, Math.floor(limit || 50)));
  const items: TrendItem[] = [];
  const itemMatches = xml.match(/<item>([\s\S]*?)<\/item>/gi) ?? [];

  for (const block of itemMatches) {
    if (items.length >= maxItems) break;
    const rawTitle = decodeXmlEntities(block.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? '');
    if (!rawTitle) continue;
    const mediaTag = decodeXmlEntities(
      block.match(/<source[^>]*>([\s\S]*?)<\/source>/i)?.[1] ?? '',
    );
    let title = rawTitle;
    let media = mediaTag;
    if (media && rawTitle.endsWith(` - ${media}`)) {
      title = rawTitle.slice(0, -(media.length + 3)).trim();
    } else if (!media && rawTitle.includes(' - ')) {
      const idx = rawTitle.lastIndexOf(' - ');
      title = rawTitle.slice(0, idx).trim();
      media = rawTitle.slice(idx + 3).trim();
    }
    const pubDate = decodeXmlEntities(block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] ?? '');
    const link = decodeXmlEntities(block.match(/<link>([\s\S]*?)<\/link>/i)?.[1] ?? '');
    items.push({
      title,
      approxTraffic: '',
      pubDate,
      link,
      newsTitle: media ? `Fuente: ${media}` : '',
      source: 'news',
      media,
    });
  }
  return items;
}

export async function fetchGoogleTrends(
  countryCode = 'CO',
  optionsOrFetch: FetchTrendsOptions | typeof fetch = {},
  fetchImplArg?: typeof fetch,
): Promise<{
  ok: boolean;
  items: TrendItem[];
  sourceUsed: 'trends' | 'news';
  error?: string;
}> {
  const options: FetchTrendsOptions =
    typeof optionsOrFetch === 'function' ? {} : optionsOrFetch ?? {};
  const fetchImpl: typeof fetch =
    typeof optionsOrFetch === 'function' ? optionsOrFetch : fetchImplArg ?? fetch;

  const geo = (countryCode || 'CO').toUpperCase();
  const query = (options.query ?? '').trim();
  const limit = Math.max(1, Math.min(100, Math.floor(options.limit ?? 25)));
  const requestedSource: TrendSource = options.source ?? 'auto';
  const effectiveSource: 'trends' | 'news' =
    requestedSource === 'news'
      ? 'news'
      : requestedSource === 'trends'
        ? 'trends'
        : query
          ? 'news'
          : 'trends';

  if (effectiveSource === 'news' && query) {
    const hl = geo === 'US' ? 'en-US' : geo === 'ES' ? 'es' : 'es-419';
    const ceid = `${geo}:${hl}`;
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=${encodeURIComponent(hl)}&gl=${encodeURIComponent(geo)}&ceid=${encodeURIComponent(ceid)}`;
    try {
      const res = await fetchImpl(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 FBGrupos/1.0' },
      });
      if (!res.ok) {
        return {
          ok: false,
          items: [],
          sourceUsed: 'news',
          error: `Google News respondió HTTP ${res.status}`,
        };
      }
      const xml = await res.text();
      const items = parseGoogleNewsRss(xml, limit);
      return { ok: true, items, sourceUsed: 'news' };
    } catch (err) {
      return {
        ok: false,
        items: [],
        sourceUsed: 'news',
        error: err instanceof Error ? err.message : 'Error de red buscando noticias y temas.',
      };
    }
  }

  const url = `https://trends.google.com/trending/rss?geo=${encodeURIComponent(geo)}`;
  try {
    const res = await fetchImpl(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 FBGrupos/1.0' },
    });
    if (!res.ok) {
      return {
        ok: false,
        items: [],
        sourceUsed: 'trends',
        error: `Google Trends respondió HTTP ${res.status}`,
      };
    }
    const xml = await res.text();
    const items = parseGoogleTrendsRss(xml)
      .slice(0, limit)
      .map((item) => ({ ...item, source: 'trends' as const }));
    return { ok: true, items, sourceUsed: 'trends' };
  } catch (err) {
    return {
      ok: false,
      items: [],
      sourceUsed: 'trends',
      error: err instanceof Error ? err.message : 'Error de red cargando tendencias.',
    };
  }
}

export interface TrendAngleResult {
  ok: boolean;
  fbPost: string;
  threadsPost: string;
  headline?: string;
  subline?: string;
  imagePrompts: string[];
  imageUrls: string[];
  imageSource?: 'openai' | 'branded_local' | 'pollinations';
  error?: string;
}

export function deriveImagesUrl(chatEndpoint: string): string {
  const clean = chatEndpoint.trim().replace(/\/+$/, '');
  if (clean.endsWith('/chat/completions')) {
    return clean.slice(0, -'/chat/completions'.length) + '/images/generations';
  }
  return clean + '/images/generations';
}

export function buildPollinationsImageUrl(prompt: string, seed = 42): string {
  const cleanPrompt = prompt.trim().slice(0, 420);
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(cleanPrompt)}?width=1024&height=1024&nologo=true&seed=${seed}`;
}

export async function generateTrendImages(
  config: AiConfig,
  prompts: string[],
  fetchImpl: typeof fetch = fetch,
): Promise<{ urls: string[]; source: 'openai' | 'branded_local' }> {
  const cleanPrompts = prompts.map((p) => p.trim()).filter(Boolean).slice(0, 2);
  if (cleanPrompts.length === 0) {
    return { urls: [], source: 'branded_local' };
  }

  const isOpenAi = config.endpoint.toLowerCase().includes('api.openai.com');
  if (isOpenAi && config.apiKey.trim()) {
    const imgEndpoint = deriveImagesUrl(config.endpoint);
    const urls: string[] = [];
    for (const prompt of cleanPrompts) {
      try {
        const res = await fetchImpl(imgEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${config.apiKey}`,
          },
          body: JSON.stringify({
            model: 'dall-e-3',
            prompt,
            n: 1,
            size: '1024x1024',
          }),
        });
        if (!res.ok) break;
        const json = (await res.json()) as { data?: { url?: string }[] };
        const url = json.data?.[0]?.url;
        if (url) urls.push(url);
      } catch {
        break;
      }
    }
    if (urls.length === cleanPrompts.length) {
      return { urls, source: 'openai' };
    }
  }

  return {
    urls: [],
    source: 'branded_local',
  };
}

export async function generateTrendAngleWithAi(
  config: AiConfig,
  trendTitle: string,
  businessContext: string,
  fetchImpl: typeof fetch = fetch,
): Promise<TrendAngleResult> {
  if (!config.apiKey.trim()) {
    return {
      ok: false,
      fbPost: '',
      threadsPost: '',
      imagePrompts: [],
      imageUrls: [],
      error: 'Configura tu API Key en «Inteligencia IA» para generar texto e imágenes.',
    };
  }
  try {
    const res = await fetchImpl(config.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model || 'gpt-4o-mini',
        temperature: 0.7,
        max_tokens: 1200,
        messages: [
          {
            role: 'system',
            content:
              'Eres un estratega de contenido experto en Trendjacking y dirección de arte para redes sociales. Conecta una tendencia del día con el negocio y la identidad de marca del usuario de forma natural y útil (respetando su tono, paleta de colores y reglas si se incluyen). Responde SOLO en JSON válido con las claves: "fbPost" (post en español con Spintax {opción1|opción2} para grupos/fanpages), "threadsPost" (post conversacional corto en español de máximo 420 caracteres para Meta Threads), "headline" (titular corto y directo en español, máximo 10 palabras, para una tarjeta visual), "subline" (gancho o pregunta corta en español, máximo 18 palabras, para la tarjeta visual) y "imagePrompts" (arreglo de EXACTAMENTE 2 prompts visuales distintos en inglés directamente relacionados con el TEMA REAL de la tendencia y usando la paleta de colores de marca, sin texto ilegible).',
          },
          {
            role: 'user',
            content: `Tendencia: ${trendTitle}\nContexto / Identidad de marca:\n${businessContext || 'Emprendimiento / marketing digital'}`,
          },
        ],
      }),
    });
    if (!res.ok) {
      return {
        ok: false,
        fbPost: '',
        threadsPost: '',
        imagePrompts: [],
        imageUrls: [],
        error: `HTTP ${res.status}`,
      };
    }
    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const raw = json.choices?.[0]?.message?.content?.trim() ?? '';
    const match = raw.match(/\{[\s\S]*\}/);
    const parsed = JSON.parse(match ? match[0] : raw) as {
      fbPost?: string;
      threadsPost?: string;
      headline?: string;
      subline?: string;
      imagePrompts?: string[];
    };

    const fallbackPrompts = [
      `Clean editorial photography directly depicting ${trendTitle}, minimalist studio lighting, high contrast, square composition, no text`,
      `Modern sleek social media illustration directly related to ${trendTitle}, bold visual focal point, clean composition, no text`,
    ];
    const rawPrompts = Array.isArray(parsed.imagePrompts)
      ? parsed.imagePrompts.filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
      : [];
    const imagePrompts = (rawPrompts.length >= 2 ? rawPrompts : [...rawPrompts, ...fallbackPrompts]).slice(0, 2);
    const { urls: imageUrls, source: imageSource } = await generateTrendImages(
      config,
      imagePrompts,
      fetchImpl,
    );

    return {
      ok: true,
      fbPost: parsed.fbPost ?? '',
      threadsPost: parsed.threadsPost ?? '',
      headline: parsed.headline?.trim() || trendTitle,
      subline: parsed.subline?.trim() || '¿Cómo impacta esto en tu día a día? Déjanos tu opinión.',
      imagePrompts,
      imageUrls,
      imageSource,
    };
  } catch (err) {
    return {
      ok: false,
      fbPost: '',
      threadsPost: '',
      imagePrompts: [],
      imageUrls: [],
      error: err instanceof Error ? err.message : 'Error de red',
    };
  }
}
