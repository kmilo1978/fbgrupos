import type { AiConfig } from './types';

export interface HelpContextSummary {
  accountsCount: number;
  connectedAccounts: number;
  groupsCount: number;
  pagesCount: number;
  campaignsCount: number;
  aiConfigured: boolean;
}

const LOCAL_FAQS: { keywords: string[]; answer: string }[] = [
  {
    keywords: ['conectar', 'sesion', 'sesión', 'iniciar', 'login', 'cookie', 'cookies'],
    answer:
      'Para conectar tu cuenta: ve a «Cuentas» y pulsa «Entrar a Facebook». Inicia sesión una sola vez; Chromium guarda las cookies en una partición independiente por cuenta para que la sesión siga abierta. Para publicar automático en Fanpages, también puedes conectar tu token oficial en «Cuentas → API».',
  },
  {
    keywords: ['simul', 'prueba', 'dry', 'envio', 'envío', 'no llego', 'no llegó'],
    answer:
      'El switch «Modo prueba (sin publicar)» en «Publicar» solo ensaya la tanda sin enviar nada a Facebook y se registra como «info». Viene apagado por defecto. Si ejecutaste una simulación, pulsa el botón verde «Enviar de verdad ahora» para lanzar la publicación real.',
  },
  {
    keywords: ['grupo', 'unir', 'unirse', 'escanear', 'solicitud', 'csv', 'importar'],
    answer:
      'Para agregar grupos: en «Grupos» puedes pegar enlaces, usar «Importar lista / CSV», pulsar «Capturar grupo abierto», o usar los modos Semi-automático / Automático con «Escanear grupos visibles en FB». Para solicitar ingreso, ve a «Crecimiento»: 1) Buscar grupos en FB, 2) Escanear y armar cola de unión, 3) Confirmar y avanzar con pausa segura.',
  },
  {
    keywords: ['fanpage', 'pagina', 'página', 'viral', 'rotar imagen'],
    answer:
      'En «Fanpages» puedes pulsar «Mis Fanpages en FB» y «Capturar página abierta», o pulsar «Importar vía API» si conectaste tu token de Meta Graph API en «Cuentas → API». Abajo tienes el «Modo viral (24/7)» para rotar imágenes entre tus páginas.',
  },
  {
    keywords: ['spintax', 'spam', 'guardian', 'guardián', 'enlace', 'aleatorio', 'link'],
    answer:
      'Usa Spintax así: {Hola|Buenas|Qué tal} para variar el texto. En «Publicar» también puedes activar «Variación única con IA por destino», agregar múltiples enlaces personalizados y activar «Incluir enlace aleatoriamente». El «Guardián Anti-Spam» evalúa tu texto en vivo antes de lanzar.',
  },
  {
    keywords: ['program', 'horario', 'hora', 'diario', 'repetir'],
    answer:
      'En «Publicar», pulsa «Programar para después» y usa los atajos (En 1 hora, Hoy 8 p. m., Mañana 9 a. m., Mañana 8 p. m.) o elige una fecha futura. Puedes marcar «Repetir cada día». Recuerda dejar FBGrupos abierto (aunque sea minimizado) para que se ejecute a su hora.',
  },
  {
    keywords: ['oportunidad', 'utm', 'comentario', 'seguimiento', 'follow'],
    answer:
      'En «Oportunidades IA» elige «Posts» o «Grupos», guarda palabras clave y pulsa «Búsqueda aleatoria en FB». Luego pega la publicación y sus comentarios (mínimo configurable), activa o apaga el switch «Incluir enlace UTM» y aprueba en la cola. Abajo tienes el «Agente de Seguimiento (Follow-up)».',
  },
  {
    keywords: ['ia', 'api key', 'groq', 'openai', 'gemini', 'deepseek', 'openrouter', 'modelo'],
    answer:
      'Ve a «Inteligencia IA», elige tu proveedor (Groq, OpenAI, OpenRouter, DeepSeek o Gemini), pega tu API Key local, pulsa «Probar conexión» y luego «Guardar cambios». La clave se guarda únicamente en tu computador.',
  },
  {
    keywords: ['manual', 'ayuda', 'guia', 'guía', 'diagnostico', 'diagnóstico', 'ajuste'],
    answer:
      'Puedes abrir el Manual de Usuario completo en «Ajustes → Abrir manual». Allí mismo tienes «Ejecutar diagnóstico» para verificar SQLite, cuentas conectadas e Inteligencia IA.',
  },
];

export function answerHelpLocally(question: string): string {
  const q = question.toLowerCase();
  let best: { score: number; answer: string } | null = null;
  for (const item of LOCAL_FAQS) {
    const score = item.keywords.reduce((acc, kw) => acc + (q.includes(kw) ? 1 : 0), 0);
    if (score > 0 && (!best || score > best.score)) {
      best = { score, answer: item.answer };
    }
  }
  if (best) return best.answer;
  return 'Puedo ayudarte con: conectar cuentas, publicar en grupos/fanpages, Modo prueba, Spintax y Anti-Spam, importación CSV, cola de unión en Crecimiento, Oportunidades IA/UTM, Programador, Inteligencia IA y el Manual de Usuario (en Ajustes → Abrir manual).';
}

export async function askSystemAssistant(
  config: AiConfig,
  question: string,
  manualText: string,
  ctx: HelpContextSummary,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; answer: string; source: 'ai' | 'local' }> {
  const cleanQ = question.trim();
  if (!cleanQ) {
    return { ok: true, answer: answerHelpLocally('ayuda'), source: 'local' };
  }
  if (!config.apiKey.trim()) {
    return { ok: true, answer: answerHelpLocally(cleanQ), source: 'local' };
  }

  const systemPrompt = `Eres el Asistente Oficial integrado dentro de la aplicación de escritorio FBGrupos.
Responde en español claro, sencillo y cercano para un usuario no técnico.
Básate ÚNICAMENTE en el siguiente Manual y en el estado actual del usuario. No inventes botones que no existan.

Estado actual del usuario:
- Cuentas creadas: ${ctx.accountsCount} (${ctx.connectedAccounts} conectada(s))
- Grupos guardados: ${ctx.groupsCount}
- Fanpages guardadas: ${ctx.pagesCount}
- Campañas guardadas: ${ctx.campaignsCount}
- IA configurada: ${ctx.aiConfigured ? 'Sí' : 'No'}

Manual de Usuario:
${manualText.slice(0, 7500)}`;

  try {
    const res = await fetchImpl(config.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model || 'gpt-4o-mini',
        temperature: 0.4,
        max_tokens: 450,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: cleanQ },
        ],
      }),
    });
    if (!res.ok) {
      return { ok: true, answer: answerHelpLocally(cleanQ), source: 'local' };
    }
    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = json.choices?.[0]?.message?.content?.trim();
    if (!text) {
      return { ok: true, answer: answerHelpLocally(cleanQ), source: 'local' };
    }
    return { ok: true, answer: text, source: 'ai' };
  } catch {
    return { ok: true, answer: answerHelpLocally(cleanQ), source: 'local' };
  }
}
