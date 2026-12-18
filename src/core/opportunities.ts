import type { AiConfig, OpportunityIntent, OpportunityTargetKind } from './types';

export function buildUtmUrl(
  baseUrl: string,
  params: {
    source?: string;
    medium: OpportunityTargetKind;
    campaign?: string;
    content?: string;
  },
): string {
  const trimmed = baseUrl.trim();
  if (!trimmed) return '';
  try {
    const u = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    u.searchParams.set('utm_source', params.source || 'facebook');
    u.searchParams.set('utm_medium', params.medium === 'group' ? 'grupo' : 'post');
    if (params.campaign?.trim()) {
      u.searchParams.set('utm_campaign', params.campaign.trim().toLowerCase().replace(/\s+/g, '_'));
    }
    if (params.content?.trim()) {
      u.searchParams.set('utm_content', params.content.trim());
    }
    return u.toString();
  } catch {
    return trimmed;
  }
}

export function buildRandomSearchUrl(
  keywords: string[],
  targetKind: OpportunityTargetKind,
  rng: () => number = Math.random,
): { keyword: string; url: string } | null {
  const clean = keywords.map((k) => k.trim()).filter(Boolean);
  if (clean.length === 0) return null;
  const idx = Math.min(clean.length - 1, Math.floor(rng() * clean.length));
  const keyword = clean[idx];
  const encoded = encodeURIComponent(keyword);
  const url =
    targetKind === 'group'
      ? `https://www.facebook.com/search/groups/?q=${encoded}`
      : `https://www.facebook.com/search/posts/?q=${encoded}`;
  return { keyword, url };
}

export interface AnalyzeOpportunityInput {
  targetKind: OpportunityTargetKind;
  postText: string;
  commentsText: string;
  commentCount: number;
  minComments: number;
  businessContext: string;
  includeLink: boolean;
  utmUrl: string;
}

export interface AnalyzeOpportunityResult {
  ok: boolean;
  intent: OpportunityIntent;
  reason: string;
  suggestedReply: string;
  error?: string;
}

export async function analyzeOpportunityWithAi(
  config: AiConfig,
  input: AnalyzeOpportunityInput,
  fetchImpl: typeof fetch = fetch,
): Promise<AnalyzeOpportunityResult> {
  if (input.commentCount < input.minComments) {
    return {
      ok: false,
      intent: 'ruido',
      reason: `Tiene ${input.commentCount} comentario(s), por debajo del mínimo (${input.minComments}).`,
      suggestedReply: '',
      error: `No cumple el mínimo de ${input.minComments} comentarios.`,
    };
  }
  if (!config.apiKey.trim()) {
    return {
      ok: false,
      intent: 'media',
      reason: 'Sin API Key configurada.',
      suggestedReply: '',
      error: 'Configura tu API Key en «Inteligencia IA».',
    };
  }

  const linkInstruction =
    input.includeLink && input.utmUrl
      ? `Incluye de forma natural este enlace al final o dentro de la respuesta: ${input.utmUrl}`
      : 'NO incluyas ningún enlace ni URL en la respuesta; enfócate en aportar valor e invitar a conversar.';

  const systemPrompt = `Eres un analista comercial experto en Facebook (${input.targetKind === 'group' ? 'Grupos' : 'Posts'}).
Analiza la publicación y sus comentarios y responde EXCLUSIVAMENTE en JSON válido con las claves:
- "intent": "alta" | "media" | "baja" | "ruido"
- "reason": breve explicación de 1 frase en español
- "reply": respuesta personalizada en español basada en lo que dicen la publicación y los comentarios. ${linkInstruction}`;

  const userPrompt = `Negocio/Oferta: ${input.businessContext || 'No especificado'}
Comentarios totales: ${input.commentCount}
Publicación:
${input.postText}

Comentarios existentes:
${input.commentsText || '(Sin comentarios pegados)'}`;

  try {
    const res = await fetchImpl(config.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model || 'gpt-4o-mini',
        temperature: 0.6,
        max_tokens: 700,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!res.ok) {
      return {
        ok: false,
        intent: 'media',
        reason: `Error HTTP ${res.status}`,
        suggestedReply: '',
        error: `HTTP ${res.status}`,
      };
    }
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const raw = data.choices?.[0]?.message?.content?.trim() ?? '';
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : raw) as {
      intent?: string;
      reason?: string;
      reply?: string;
    };
    const intent: OpportunityIntent =
      parsed.intent === 'alta' ||
      parsed.intent === 'media' ||
      parsed.intent === 'baja' ||
      parsed.intent === 'ruido'
        ? parsed.intent
        : 'media';

    return {
      ok: true,
      intent,
      reason: parsed.reason || 'Clasificado por IA.',
      suggestedReply: parsed.reply || '',
    };
  } catch (err) {
    return {
      ok: false,
      intent: 'media',
      reason: 'Error procesando respuesta de IA.',
      suggestedReply: '',
      error: err instanceof Error ? err.message : 'Error de red',
    };
  }
}
