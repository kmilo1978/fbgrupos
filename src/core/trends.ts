import type { AiConfig } from './types';

export interface TrendItem {
  title: string;
  approxTraffic: string;
  pubDate: string;
  link: string;
  newsTitle: string;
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

export async function fetchGoogleTrends(
  countryCode = 'CO',
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; items: TrendItem[]; error?: string }> {
  const geo = (countryCode || 'CO').toUpperCase();
  const url = `https://trends.google.com/trending/rss?geo=${encodeURIComponent(geo)}`;
  try {
    const res = await fetchImpl(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 FBGrupos/1.0' },
    });
    if (!res.ok) {
      return { ok: false, items: [], error: `Google Trends respondió HTTP ${res.status}` };
    }
    const xml = await res.text();
    const items = parseGoogleTrendsRss(xml);
    return { ok: true, items };
  } catch (err) {
    return {
      ok: false,
      items: [],
      error: err instanceof Error ? err.message : 'Error de red cargando tendencias.',
    };
  }
}

export async function generateTrendAngleWithAi(
  config: AiConfig,
  trendTitle: string,
  businessContext: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; fbPost: string; threadsPost: string; error?: string }> {
  if (!config.apiKey.trim()) {
    return {
      ok: false,
      fbPost: '',
      threadsPost: '',
      error: 'Configura tu API Key en «Inteligencia IA» para generar ángulos.',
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
        temperature: 0.75,
        max_tokens: 800,
        messages: [
          {
            role: 'system',
            content:
              'Eres un estratega de contenido experto en Trendjacking. Conecta una tendencia del día con el negocio del usuario de forma natural y útil (sin forzar ni sonar a spam). Responde SOLO en JSON válido con las claves: "fbPost" (post en español con Spintax {opción1|opción2} para grupos/fanpages) y "threadsPost" (post conversacional corto en español de máximo 420 caracteres para Meta Threads).',
          },
          {
            role: 'user',
            content: `Tendencia: ${trendTitle}\nNegocio/nicho: ${businessContext || 'Emprendimiento / marketing digital'}`,
          },
        ],
      }),
    });
    if (!res.ok) {
      return { ok: false, fbPost: '', threadsPost: '', error: `HTTP ${res.status}` };
    }
    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const raw = json.choices?.[0]?.message?.content?.trim() ?? '';
    const match = raw.match(/\{[\s\S]*\}/);
    const parsed = JSON.parse(match ? match[0] : raw) as {
      fbPost?: string;
      threadsPost?: string;
    };
    return {
      ok: true,
      fbPost: parsed.fbPost ?? '',
      threadsPost: parsed.threadsPost ?? '',
    };
  } catch (err) {
    return {
      ok: false,
      fbPost: '',
      threadsPost: '',
      error: err instanceof Error ? err.message : 'Error de red',
    };
  }
}
