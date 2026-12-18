import type { AiConfig } from './types';

export interface AiProviderPreset {
  name: AiConfig['provider'];
  endpoint: string;
  models: { id: string; label: string }[];
}

export const AI_PROVIDER_PRESETS: AiProviderPreset[] = [
  {
    name: 'Groq',
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
    models: [
      { id: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B' },
      { id: 'openai/gpt-oss-20b', label: 'GPT-OSS 20B' },
      { id: 'qwen/qwen3-32b', label: 'Qwen 3 32B' },
    ],
  },
  {
    name: 'OpenAI',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    models: [
      { id: 'gpt-4o-mini', label: 'GPT-4o mini' },
      { id: 'gpt-4o', label: 'GPT-4o' },
    ],
  },
  {
    name: 'OpenRouter',
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    models: [
      { id: 'openai/gpt-4o-mini', label: 'GPT-4o mini' },
      { id: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B' },
    ],
  },
  {
    name: 'DeepSeek',
    endpoint: 'https://api.deepseek.com/chat/completions',
    models: [{ id: 'deepseek-chat', label: 'DeepSeek Chat' }],
  },
  {
    name: 'Gemini',
    endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    models: [{ id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' }],
  },
];

export function deriveModelsUrl(chatEndpoint: string): string {
  const clean = chatEndpoint.trim().replace(/\/+$/, '');
  if (clean.endsWith('/chat/completions')) {
    return clean.slice(0, -'/chat/completions'.length) + '/models';
  }
  return clean + '/models';
}

export async function testAiConnection(
  config: AiConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; message: string }> {
  if (!config.endpoint.trim()) {
    return { ok: false, message: 'Ingresa un endpoint válido.' };
  }
  if (!config.apiKey.trim()) {
    return { ok: false, message: 'Ingresa tu API Key local.' };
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
        messages: [{ role: 'user', content: 'Responde únicamente: OK' }],
        max_tokens: 10,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { ok: false, message: `Error HTTP ${res.status}: ${errText.slice(0, 140)}` };
    }
    return { ok: true, message: 'Conexión verificada correctamente.' };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'Error de red.' };
  }
}

export async function fetchAiModels(
  config: AiConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; models: string[]; error?: string }> {
  if (!config.apiKey.trim()) {
    return { ok: false, models: [], error: 'Ingresa tu API Key primero.' };
  }
  try {
    const res = await fetchImpl(deriveModelsUrl(config.endpoint), {
      headers: { Authorization: `Bearer ${config.apiKey}` },
    });
    if (!res.ok) {
      return { ok: false, models: [], error: `HTTP ${res.status}` };
    }
    const data = (await res.json()) as { data?: { id?: string }[] };
    const ids = (data.data ?? []).map((m) => m.id).filter((id): id is string => Boolean(id));
    return { ok: true, models: ids.sort() };
  } catch (err) {
    return { ok: false, models: [], error: err instanceof Error ? err.message : 'Error de red.' };
  }
}

export async function generateAiVariant(
  config: AiConfig,
  originalText: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; text: string; error?: string }> {
  if (!config.apiKey.trim()) {
    return { ok: false, text: originalText, error: 'Sin API Key configurada' };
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
        temperature: 0.8,
        max_tokens: 1500,
        messages: [
          {
            role: 'system',
            content:
              'Reescribe el siguiente mensaje manteniendo exactamente su intención, enlaces, emojis y tono natural en español, pero variando la redacción para evitar texto duplicado. Devuelve solo el texto final.',
          },
          { role: 'user', content: originalText },
        ],
      }),
    });
    if (!res.ok) {
      return { ok: false, text: originalText, error: `HTTP ${res.status}` };
    }
    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = json.choices?.[0]?.message?.content?.trim();
    if (!text) {
      return { ok: false, text: originalText, error: 'Respuesta vacía del modelo' };
    }
    return { ok: true, text };
  } catch (err) {
    return {
      ok: false,
      text: originalText,
      error: err instanceof Error ? err.message : 'Error de red',
    };
  }
}

export async function generateAssistedReplies(
  config: AiConfig,
  mode: 'join_questions' | 'comment_ideas',
  promptText: string,
  businessContext: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; suggestions: string[]; error?: string }> {
  if (!config.apiKey.trim()) {
    return { ok: false, suggestions: [], error: 'Configura tu API Key en «Inteligencia IA».' };
  }
  if (!promptText.trim()) {
    return { ok: false, suggestions: [], error: 'Ingresa las preguntas o el contexto primero.' };
  }

  const systemPrompt =
    mode === 'join_questions'
      ? 'Eres un asistente que redacta respuestas breves, amables y naturales en español para formularios de ingreso a grupos de Facebook. Responde cada pregunta respetando las reglas del grupo. Devuelve una línea por cada respuesta, separadas por "---".'
      : 'Eres un asistente que redacta 3 posibles comentarios naturales, útiles y no promocionales (sin spam) en español para participar en publicaciones de grupos de Facebook. Devuelve exactamente 3 opciones separadas por "---".';

  const userContent = businessContext.trim()
    ? `Contexto/Negocio: ${businessContext.trim()}\n\nEntrada:\n${promptText.trim()}`
    : promptText.trim();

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
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userContent },
        ],
      }),
    });
    if (!res.ok) {
      return { ok: false, suggestions: [], error: `HTTP ${res.status}` };
    }
    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const raw = json.choices?.[0]?.message?.content?.trim() ?? '';
    const suggestions = raw
      .split(/\n?---\n?/)
      .map((s) => s.trim())
      .filter(Boolean);
    return { ok: suggestions.length > 0, suggestions };
  } catch (err) {
    return {
      ok: false,
      suggestions: [],
      error: err instanceof Error ? err.message : 'Error de red',
    };
  }
}
