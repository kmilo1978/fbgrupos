import type { AiConfig } from './types';

export interface AdLibrarySearchParams {
  query: string;
  searchMode: 'keyword' | 'exact' | 'advertiser';
  pageId?: string;
  country: string;
  activeStatus: 'active' | 'inactive' | 'all';
  adType: 'all' | 'political_and_issue_ads' | 'housing' | 'employment' | 'credit' | 'custom';
  customAdType?: string;
  mediaType: 'all' | 'image' | 'video' | 'meme' | 'none';
  platforms: ('facebook' | 'instagram' | 'audience_network' | 'messenger')[];
  language: 'all' | 'es' | 'en' | 'pt';
  startDateMin?: string;
  startDateMax?: string;
  sortMode: 'relevancy_monthly_grouped' | 'total_impressions';
}

export function buildAdLibraryUrl(params: AdLibrarySearchParams): string {
  const url = new URL('https://www.facebook.com/ads/library/');
  url.searchParams.set('active_status', params.activeStatus);
  url.searchParams.set('ad_type', params.adType === 'custom' ? 'all' : params.adType);
  url.searchParams.set('country', params.country || 'ALL');
  url.searchParams.set('is_targeted_country', 'false');

  const combinedQuery = [
    params.query.trim(),
    params.adType === 'custom' ? (params.customAdType ?? '').trim() : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (params.searchMode === 'advertiser' && params.pageId?.trim() && /^\d+$/.test(params.pageId.trim())) {
    url.searchParams.set('view_all_page_id', params.pageId.trim());
  } else if (combinedQuery) {
    url.searchParams.set('q', combinedQuery);
    url.searchParams.set(
      'search_type',
      params.searchMode === 'exact' ? 'keyword_exact_phrase' : 'keyword_unordered',
    );
  }

  url.searchParams.set('media_type', params.mediaType);
  if (params.platforms.length > 0 && params.platforms.length < 4) {
    params.platforms.forEach((p, idx) => {
      url.searchParams.set(`publisher_platforms[${idx}]`, p);
    });
  }
  if (params.language !== 'all') {
    url.searchParams.set('content_languages[0]', params.language);
  }
  if (params.startDateMin) {
    url.searchParams.set('start_date[min]', params.startDateMin);
  }
  if (params.startDateMax) {
    url.searchParams.set('start_date[max]', params.startDateMax);
  }
  url.searchParams.set('sort_data[mode]', params.sortMode);
  url.searchParams.set('sort_data[direction]', 'desc');
  return url.toString();
}

export async function inspireCopyFromAd(
  config: AiConfig,
  adCopy: string,
  niche: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; breakdown: string; variations: string[]; error?: string }> {
  if (!config.apiKey.trim()) {
    return {
      ok: false,
      breakdown: '',
      variations: [],
      error: 'Configura tu API Key en «Inteligencia IA» para generar variaciones.',
    };
  }
  if (!adCopy.trim()) {
    return {
      ok: false,
      breakdown: '',
      variations: [],
      error: 'Pega el texto del anuncio que quieres analizar.',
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
        max_tokens: 1000,
        messages: [
          {
            role: 'system',
            content:
              'Analiza la estructura persuasiva del anuncio (gancho, beneficio, prueba/oferta, llamado a la acción) SIN copiar frases literales y responde SOLO en JSON válido con las claves: "breakdown" (string breve en español) y "variations" (array de 3 textos originales en español con Spintax {opción1|opción2}).',
          },
          {
            role: 'user',
            content: `Nicho: ${niche || 'General'}\nAnuncio de referencia:\n${adCopy}`,
          },
        ],
      }),
    });
    if (!res.ok) {
      return { ok: false, breakdown: '', variations: [], error: `HTTP ${res.status}` };
    }
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const raw = data.choices?.[0]?.message?.content?.trim() ?? '';
    const match = raw.match(/\{[\s\S]*\}/);
    const parsed = JSON.parse(match ? match[0] : raw) as {
      breakdown?: string;
      variations?: string[];
    };
    return {
      ok: true,
      breakdown: parsed.breakdown ?? '',
      variations: Array.isArray(parsed.variations) ? parsed.variations : [],
    };
  } catch (err) {
    return {
      ok: false,
      breakdown: '',
      variations: [],
      error: err instanceof Error ? err.message : 'Error de red',
    };
  }
}
