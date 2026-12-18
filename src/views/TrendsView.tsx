import React, { useState } from 'react';
import { Flame, RefreshCw, Sparkles, Send, Globe, AtSign } from 'lucide-react';
import type { AppSnapshot } from '../services/bridge';
import { bridge } from '../services/bridge';
import type { TrendItem } from '../core/trends';
import { buildThreadsSearchUrl } from '../core/threads';

interface TrendsViewProps {
  snapshot: AppSnapshot;
  onUseInCompose: (text: string) => void;
  onUseInThreads: (text: string) => void;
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

export const TrendsView: React.FC<TrendsViewProps> = ({
  snapshot,
  onUseInCompose,
  onUseInThreads,
}) => {
  const [country, setCountry] = useState('CO');
  const [businessContext, setBusinessContext] = useState('');
  const [items, setItems] = useState<TrendItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [activeTrend, setActiveTrend] = useState<string | null>(null);
  const [angleLoading, setAngleLoading] = useState(false);
  const [fbPost, setFbPost] = useState('');
  const [threadsPost, setThreadsPost] = useState('');

  const handleLoad = async () => {
    setLoading(true);
    setFeedback(null);
    const res = await bridge.trends.fetch(country);
    setLoading(false);
    if (res.ok) {
      setItems(res.items);
      setFeedback(`Se cargaron ${res.items.length} tendencia(s) de Google Trends (${country}).`);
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
    } else {
      setFeedback(res.error ?? 'No se pudo generar el ángulo.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white">Radar de Trends</h1>
        <p className="text-sm text-slate-400">
          Carga tendencias reales del día (Google Trends RSS por país) y conviértelas en posts para Facebook y Threads con IA.
        </p>
      </div>

      {feedback && (
        <div className="bg-[#121A1F] border border-emerald-500/40 text-emerald-300 text-xs px-4 py-2.5 rounded-lg">
          {feedback}
        </div>
      )}

      <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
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
        <input
          type="text"
          value={businessContext}
          onChange={(e) => setBusinessContext(e.target.value)}
          placeholder="Tu negocio o nicho (ej. clínica dental, ropa, marketing)…"
          className="md:col-span-2 bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100"
        />
        <button
          type="button"
          disabled={loading}
          onClick={() => void handleLoad()}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Cargando…' : 'Cargar tendencias'}
        </button>
      </div>

      {(fbPost || threadsPost || angleLoading) && (
        <div className="bg-[#121A1F] border border-emerald-500/30 rounded-xl p-5 space-y-4">
          <div className="text-sm font-semibold text-white">
            Ángulo generado para: <span className="text-emerald-400">{activeTrend}</span>
          </div>
          {angleLoading ? (
            <div className="text-xs text-slate-400">Generando contenido con IA…</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-[#0B1114] border border-[#1E2A31] rounded-lg p-3 space-y-2.5">
                <div className="text-xs font-semibold text-white">Post para Facebook (Spintax)</div>
                <p className="text-xs text-slate-200 whitespace-pre-wrap">{fbPost}</p>
                <button
                  type="button"
                  onClick={() => onUseInCompose(fbPost)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold"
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
                  onClick={() => onUseInThreads(threadsPost)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold"
                >
                  <AtSign className="w-3 h-3" />
                  Usar en Threads
                </button>
              </div>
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
                {t.approxTraffic && (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 shrink-0 font-mono">
                    {t.approxTraffic}
                  </span>
                )}
              </div>
              {t.newsTitle && (
                <p className="text-xs text-slate-400 line-clamp-2">{t.newsTitle}</p>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleGenerateAngle(t.title)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold"
                >
                  <Sparkles className="w-3 h-3" />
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
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B1114] border border-[#1E2A31] text-xs text-slate-200"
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
