import React, { useState } from 'react';
import {
  Flame,
  RefreshCw,
  Sparkles,
  Send,
  Globe,
  AtSign,
  Image as ImageIcon,
  Check,
  Copy,
  ExternalLink,
} from 'lucide-react';
import type { AppSnapshot } from '../services/bridge';
import { bridge } from '../services/bridge';
import type { TrendItem, TrendSource } from '../core/trends';
import { buildThreadsSearchUrl } from '../core/threads';

interface TrendsViewProps {
  snapshot: AppSnapshot;
  onUseInCompose: (text: string) => void;
  onUseInThreads: (text: string, imageUrl?: string) => void;
}

const COUNTRIES = [
  { code: 'CO', label: 'Colombia' },
  { code: 'MX', label: 'México' },
  { code: 'ES', label: 'España' },
  { code: 'US', label: 'Estados Unidos' },
  { code: 'AR', label: 'Argentina' },
  { code: 'CL', label: 'Chile' },
  { code: 'PE', label: 'Perú' },
  { code: 'EC', label: 'Ecuador' },
];

function buildTrendDraft(item: TrendItem, channel: 'fb' | 'threads'): string {
  const meta = item.media ? ` (${item.media})` : item.approxTraffic ? ` (${item.approxTraffic} búsquedas)` : '';
  if (channel === 'threads') {
    const base = `Tendencia hoy: ${item.title}${meta}. ¿Qué opinan de esto?`;
    return item.link ? `${base}\n${item.link}`.slice(0, 495) : base.slice(0, 495);
  }
  const lines = [
    `Tema tendencia hoy: ${item.title}${meta}`,
    '',
    '¿Cómo lo ves o cómo impacta en tu sector? Te leo en los comentarios.',
  ];
  if (item.link) {
    lines.push('', `Más contexto: ${item.link}`);
  }
  return lines.join('\n');
}

export const TrendsView: React.FC<TrendsViewProps> = ({
  snapshot,
  onUseInCompose,
  onUseInThreads,
}) => {
  const [country, setCountry] = useState('CO');
  const [businessContext, setBusinessContext] = useState('');
  const [sourceMode, setSourceMode] = useState<TrendSource>('auto');
  const [limit, setLimit] = useState<number>(50);
  const [sourceUsed, setSourceUsed] = useState<'trends' | 'news' | null>(null);
  const [items, setItems] = useState<TrendItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [activeTrend, setActiveTrend] = useState<string | null>(null);
  const [angleLoading, setAngleLoading] = useState(false);
  const [fbPost, setFbPost] = useState('');
  const [threadsPost, setThreadsPost] = useState('');
  const [imagePrompts, setImagePrompts] = useState<string[]>([]);
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [imageSource, setImageSource] = useState<'openai' | 'pollinations' | null>(null);
  const [selectedImageIdx, setSelectedImageIdx] = useState<number>(0);

  const handleLoad = async () => {
    setLoading(true);
    setFeedback(null);
    const trimmedQuery = businessContext.trim();
    if (sourceMode === 'news' && !trimmedQuery) {
      setLoading(false);
      setFeedback('Escribe una palabra clave o nicho para buscar en Google News.');
      return;
    }
    const res = await bridge.trends.fetch(country, {
      query: trimmedQuery,
      limit,
      source: sourceMode,
    });
    setLoading(false);
    if (res.ok) {
      const used = res.sourceUsed ?? (sourceMode === 'news' || (sourceMode === 'auto' && trimmedQuery) ? 'news' : 'trends');
      setSourceUsed(used);
      setItems(res.items);
      if (used === 'news') {
        setFeedback(
          `Se encontraron ${res.items.length} tema(s) recientes para «${trimmedQuery}» (${country}) — límite pedido: ${limit}.`,
        );
      } else {
        setFeedback(
          `Se cargaron ${res.items.length} tendencia(s) generales de Google Trends (${country}). Nota: Google Trends solo entrega ~10 búsquedas virales generales por país; si escribes una palabra clave arriba, buscará hasta ${limit} temas de tu nicho.`,
        );
      }
    } else {
      setFeedback(res.error ?? 'No se pudieron cargar las tendencias.');
    }
  };

  const handleGenerateAngle = async (trendTitle: string) => {
    setActiveTrend(trendTitle);
    setAngleLoading(true);
    setFeedback(null);
    const res = await bridge.trends.angle(snapshot.aiConfig, trendTitle, businessContext);
    setAngleLoading(false);
    if (res.ok) {
      setFbPost(res.fbPost);
      setThreadsPost(res.threadsPost);
      setImagePrompts(res.imagePrompts ?? []);
      setImageUrls(res.imageUrls ?? []);
      setImageSource(res.imageSource ?? null);
      setSelectedImageIdx(0);
    } else {
      setFeedback(res.error ?? 'No se pudo generar el ángulo.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white">Radar de Trends</h1>
        <p className="text-sm text-slate-400">
          Busca hasta 100 temas y noticias recientes por palabra clave (Google News RSS) o carga las búsquedas virales del día (Google Trends RSS) y conviértelas en posts para Facebook y Threads con IA.
        </p>
      </div>

      {feedback && (
        <div className="bg-[#121A1F] border border-emerald-500/40 text-emerald-300 text-xs px-4 py-2.5 rounded-lg">
          {feedback}
        </div>
      )}

      <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100"
          >
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label} ({c.code})
              </option>
            ))}
          </select>
          <select
            value={sourceMode}
            onChange={(e) => setSourceMode(e.target.value as TrendSource)}
            className="bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100"
          >
            <option value="auto">Automático (recomendado)</option>
            <option value="news">Por palabra clave (Google News)</option>
            <option value="trends">Viral hoy (Google Trends)</option>
          </select>
          <select
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
            className="bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100"
            title="Cantidad máxima de resultados"
          >
            <option value={10}>10 resultados</option>
            <option value={25}>25 resultados</option>
            <option value={50}>50 resultados</option>
            <option value={100}>100 resultados</option>
          </select>
          <input
            type="text"
            value={businessContext}
            onChange={(e) => setBusinessContext(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !loading) {
                void handleLoad();
              }
            }}
            placeholder="Palabra clave o nicho (ej. clínica dental, ropa, IA)…"
            className="md:col-span-2 bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleLoad()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Buscando…' : 'Cargar'}
          </button>
        </div>
        <p className="text-[11px] text-slate-400">
          Tip: si escribes una palabra clave en modo <span className="text-slate-200">Automático</span>, trae temas recientes de ese nicho (hasta 100 resultados). Si lo dejas vacío, trae las búsquedas virales generales de hoy en Google Trends (~10 por país).
        </p>
      </div>

      {(fbPost || threadsPost || angleLoading) && (
        <div className="bg-[#121A1F] border border-emerald-500/30 rounded-xl p-5 space-y-4">
          <div className="text-sm font-semibold text-white">
            Ángulo generado para: <span className="text-emerald-400">{activeTrend}</span>
          </div>
          {angleLoading ? (
            <div className="text-xs text-slate-400">
              Generando textos y 2 opciones de imagen con IA…
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-[#0B1114] border border-[#1E2A31] rounded-lg p-3 space-y-2.5">
                  <div className="text-xs font-semibold text-white">Post para Facebook (Spintax)</div>
                  <p className="text-xs text-slate-200 whitespace-pre-wrap">{fbPost}</p>
                  <button
                    type="button"
                    onClick={() => {
                      const chosenImg = imageUrls[selectedImageIdx];
                      if (chosenImg) {
                        void bridge.clipboard.write(chosenImg);
                      }
                      onUseInCompose(fbPost);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold"
                  >
                    <Send className="w-3 h-3" />
                    Usar en Publicar
                  </button>
                </div>
                <div className="bg-[#0B1114] border border-[#1E2A31] rounded-lg p-3 space-y-2.5">
                  <div className="text-xs font-semibold text-white">Post para Threads</div>
                  <p className="text-xs text-slate-200 whitespace-pre-wrap">{threadsPost}</p>
                  <button
                    type="button"
                    onClick={() =>
                      onUseInThreads(threadsPost, imageUrls[selectedImageIdx] || undefined)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold"
                  >
                    <AtSign className="w-3 h-3" />
                    Usar en Threads{imageUrls[selectedImageIdx] ? ' + imagen' : ''}
                  </button>
                </div>
              </div>

              {imageUrls.length > 0 && (
                <div className="space-y-2.5 pt-2 border-t border-[#1E2A31]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                      <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
                      2 opciones de imagen generadas (haz clic para elegir)
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-[#0B1114] border border-[#1E2A31] text-slate-300">
                      {imageSource === 'openai'
                        ? 'Generadas con OpenAI (DALL·E 3)'
                        : 'Vista previa con Pollinations.ai'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {imageUrls.map((url, idx) => {
                      const isSelected = selectedImageIdx === idx;
                      const promptText = imagePrompts[idx] ?? '';
                      return (
                        <div
                          key={`${url}-${idx}`}
                          onClick={() => setSelectedImageIdx(idx)}
                          className={`cursor-pointer bg-[#0B1114] rounded-lg p-3 space-y-2.5 border transition-colors ${
                            isSelected
                              ? 'border-emerald-500 ring-1 ring-emerald-500/40'
                              : 'border-[#1E2A31] hover:border-slate-600'
                          }`}
                        >
                          <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-[#121A1F]">
                            <img
                              src={url}
                              alt={`Opción de imagen ${idx + 1} para ${activeTrend ?? 'tendencia'}`}
                              className="w-full h-full object-cover"
                            />
                            <div
                              className={`absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold ${
                                isSelected
                                  ? 'bg-emerald-500 text-slate-950'
                                  : 'bg-slate-950/80 text-slate-200 border border-[#1E2A31]'
                              }`}
                            >
                              {isSelected && <Check className="w-3 h-3" />}
                              Opción {idx + 1}
                              {isSelected ? ' (seleccionada)' : ''}
                            </div>
                          </div>
                          {promptText && (
                            <p className="text-[11px] text-slate-400 line-clamp-2">{promptText}</p>
                          )}
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void bridge.clipboard.write(promptText);
                                setFeedback(`Prompt de la opción ${idx + 1} copiado al portapapeles.`);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#121A1F] border border-[#1E2A31] text-[11px] text-slate-200 hover:text-white"
                            >
                              <Copy className="w-3 h-3" />
                              Copiar prompt
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void bridge.shell.openExternal(url);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#121A1F] border border-[#1E2A31] text-[11px] text-slate-200 hover:text-white"
                            >
                              <ExternalLink className="w-3 h-3" />
                              Abrir / Descargar
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Al pulsar <span className="text-slate-200">Usar en Threads + imagen</span>, el texto y la URL de la imagen seleccionada se cargan solos. Para Facebook, usa <span className="text-slate-200">Abrir / Descargar</span> para guardar la imagen en tu PC y adjuntarla en Publicar (la URL también se copia al portapapeles).
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {items.length === 0 ? (
        <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-10 text-center space-y-2">
          <Flame className="w-8 h-8 text-slate-500 mx-auto" />
          <p className="text-sm font-medium text-white">Sin tendencias cargadas</p>
          <p className="text-xs text-slate-400">
            Elige tu país y pulsa «Cargar tendencias» para ver los temas virales de hoy.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {items.map((t) => (
            <div
              key={`${t.title}-${t.pubDate}`}
              className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="text-sm font-semibold text-white">{t.title}</div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {t.approxTraffic && (
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-mono">
                      {t.approxTraffic}
                    </span>
                  )}
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[#0B1114] border border-[#1E2A31] text-slate-300">
                    {(t.source ?? sourceUsed) === 'news' ? 'Google News' : 'Google Trends'}
                  </span>
                </div>
              </div>
              {t.newsTitle && (
                <p className="text-xs text-slate-400 line-clamp-2">{t.newsTitle}</p>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onUseInCompose(buildTrendDraft(t, 'fb'))}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold"
                >
                  <Send className="w-3 h-3" />
                  Enviar a Facebook
                </button>
                <button
                  type="button"
                  onClick={() => onUseInThreads(buildTrendDraft(t, 'threads'))}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-semibold"
                >
                  <AtSign className="w-3 h-3" />
                  Enviar a Threads
                </button>
                <button
                  type="button"
                  onClick={() => void handleGenerateAngle(t.title)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0B1114] border border-[#1E2A31] text-slate-200 hover:text-white text-xs font-medium"
                >
                  <Sparkles className="w-3 h-3 text-emerald-400" />
                  Ángulo IA
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void bridge.fb.openBrowser(
                      snapshot.activeAccountId,
                      buildThreadsSearchUrl(t.title),
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B1114] border border-[#1E2A31] text-xs text-slate-300 hover:text-white"
                >
                  <Globe className="w-3 h-3 text-emerald-400" />
                  Ver en Threads
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
