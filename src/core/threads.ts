import type { AiConfig } from './types';

export const THREADS_MAX_CHARS = 500;
export const THREADS_MAX_LINKS = 5;

export function countLinksInText(text: string): number {
  const matches = text.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/gi);
  return matches ? matches.length : 0;
}

export function splitIntoThreadParts(text: string, maxChars = THREADS_MAX_CHARS): string[] {
  const clean = text.trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const words = clean.split(/\s+/);
  const parts: string[] = [];
  let current = '';

  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) parts.push(current);
      current = w.slice(0, maxChars);
    }
  }
  if (current) parts.push(current);
  return parts;
}

export function buildThreadsSearchUrl(query: string): string {
  return `https://www.threads.net/search?q=${encodeURIComponent(query.trim())}`;
}

export function buildGiphySearchUrl(query: string): string {
  return `https://giphy.com/search/${encodeURIComponent(query.trim().replace(/\s+/g, '-'))}`;
}

export async function optimizeForThreadsWithAi(
  config: AiConfig,
  rawText: string,
  topicTag: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; parts: string[]; error?: string }> {
  if (!config.apiKey.trim()) {
    return {
      ok: false,
      parts: splitIntoThreadParts(rawText),
      error: 'Configura tu API Key en «Inteligencia IA» para optimizar con IA.',
    };
  }
  if (!rawText.trim()) {
    return { ok: false, parts: [], error: 'Escribe primero el texto base.' };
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
        max_tokens: 900,
        messages: [
          {
            role: 'system',
            content:
              'Convierte el siguiente texto en un hilo conversacional para Meta Threads en español. Reglas: cada parte máximo 480 caracteres, tono cercano y directo (no parezcas anuncio), máximo 5 enlaces en total, sin hashtags innecesarios. Separa cada parte usando exactamente "---".',
          },
          {
            role: 'user',
            content: `Tema: ${topicTag || 'General'}\nTexto:\n${rawText}`,
          },
        ],
      }),
    });
    if (!res.ok) {
      return { ok: false, parts: splitIntoThreadParts(rawText), error: `HTTP ${res.status}` };
    }
    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const raw = json.choices?.[0]?.message?.content?.trim() ?? '';
    const parts = raw
      .split(/\n?---\n?/)
      .map((s) => s.trim())
      .filter(Boolean);
    return { ok: parts.length > 0, parts: parts.length > 0 ? parts : splitIntoThreadParts(rawText) };
  } catch (err) {
    return {
      ok: false,
      parts: splitIntoThreadParts(rawText),
      error: err instanceof Error ? err.message : 'Error de red',
    };
  }
}

export interface ThreadsPublishOptions {
  topicTag?: string;
  imageUrl?: string;
  videoUrl?: string;
}

export async function publishToThreadsApi(
  userId: string,
  accessToken: string,
  text: string,
  options: ThreadsPublishOptions = {},
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; threadId?: string; error?: string }> {
  if (!userId.trim() || !accessToken.trim()) {
    return { ok: false, error: 'Ingresa tu Threads User ID y Access Token.' };
  }
  if (countLinksInText(text) > THREADS_MAX_LINKS) {
    return { ok: false, error: `Threads permite máximo ${THREADS_MAX_LINKS} enlaces por post.` };
  }

  const base = `https://graph.threads.net/v1.0/${encodeURIComponent(userId.trim())}`;
  try {
    const createParams = new URLSearchParams({
      access_token: accessToken.trim(),
      text: text.trim().slice(0, THREADS_MAX_CHARS),
    });
    if (options.videoUrl?.trim()) {
      createParams.set('media_type', 'VIDEO');
      createParams.set('video_url', options.videoUrl.trim());
    } else if (options.imageUrl?.trim()) {
      createParams.set('media_type', 'IMAGE');
      createParams.set('image_url', options.imageUrl.trim());
    } else {
      createParams.set('media_type', 'TEXT');
    }
    if (options.topicTag?.trim()) {
      createParams.set('topic_tag', options.topicTag.trim());
    }

    const createRes = await fetchImpl(`${base}/threads`, {
      method: 'POST',
      body: createParams,
    });
    const createJson = (await createRes.json()) as { id?: string; error?: { message?: string } };
    if (!createRes.ok || !createJson.id || createJson.error) {
      return { ok: false, error: createJson.error?.message ?? `HTTP ${createRes.status}` };
    }

    const pubParams = new URLSearchParams({
      creation_id: createJson.id,
      access_token: accessToken.trim(),
    });
    const pubRes = await fetchImpl(`${base}/threads_publish`, {
      method: 'POST',
      body: pubParams,
    });
    const pubJson = (await pubRes.json()) as { id?: string; error?: { message?: string } };
    if (!pubRes.ok || pubJson.error) {
      return { ok: false, error: pubJson.error?.message ?? `HTTP ${pubRes.status}` };
    }
    return { ok: true, threadId: pubJson.id };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Error de red' };
  }
}
