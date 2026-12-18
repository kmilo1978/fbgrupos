import React, { useMemo, useState } from 'react';
import {
  Search,
  Globe,
  ExternalLink,
  Copy,
  Sparkles,
  Send,
  Star,
  Trash2,
} from 'lucide-react';
import type { AppSnapshot } from '../services/bridge';
import { bridge } from '../services/bridge';
import {
  buildAdLibraryUrl,
  inspireCopyFromAd,
  type AdLibrarySearchParams,
} from '../core/adLibrary';

interface AdLibraryViewProps {
  snapshot: AppSnapshot;
  onRefresh: () => Promise<void>;
  onUseInCompose: (text: string) => void;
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
  { code: 'ALL', label: 'Todos los países' },
];

const PLATFORMS: { id: AdLibrarySearchParams['platforms'][number]; label: string }[] = [
  { id: 'facebook', label: 'Facebook' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'audience_network', label: 'Audience Network' },
  { id: 'messenger', label: 'Messenger' },
];

export const AdLibraryView: React.FC<AdLibraryViewProps> = ({
  snapshot,
  onRefresh,
  onUseInCompose,
}) => {
  const [params, setParams] = useState<AdLibrarySearchParams>({
    query: '',
    searchMode: 'keyword',
    pageId: '',
    country: 'CO',
    activeStatus: 'active',
    adType: 'all',
    customAdType: '',
    mediaType: 'all',
    platforms: ['facebook', 'instagram'],
    language: 'es',
    startDateMin: '',
    startDateMax: '',
    sortMode: 'relevancy_monthly_grouped',
  });
  const [copiedUrl, setCopiedUrl] = useState(false);

  const [adCopy, setAdCopy] = useState('');
  const [niche, setNiche] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [breakdown, setBreakdown] = useState('');
  const [variations, setVariations] = useState<string[]>([]);

  const builtUrl = useMemo(() => buildAdLibraryUrl(params), [params]);

  const togglePlatform = (id: AdLibrarySearchParams['platforms'][number]) => {
    setParams((prev) => ({
      ...prev,
      platforms: prev.platforms.includes(id)
        ? prev.platforms.filter((p) => p !== id)
        : [...prev.platforms, id],
    }));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white">Biblioteca de Anuncios</h1>
        <p className="text-sm text-slate-400">
          Investiga anuncios activos en Meta por palabra clave, país, formato, plataforma, idioma y fechas para inspirar tus diseños y copys.
        </p>
      </div>

      <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400">Buscar por:</span>
          <div className="inline-flex rounded-lg bg-[#0B1114] border border-[#1E2A31] p-1">
            {(
              [
                { id: 'keyword', label: 'Palabra clave' },
                { id: 'exact', label: 'Frase exacta' },
                { id: 'advertiser', label: 'Anunciante / Página' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setParams({ ...params, searchMode: m.id })}
                className={`px-3 py-1 rounded-md text-xs font-medium ${
                  params.searchMode === m.id ? 'bg-emerald-500 text-slate-950' : 'text-slate-300'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="md:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={params.query}
              onChange={(e) => setParams({ ...params, query: e.target.value })}
              placeholder={
                params.searchMode === 'advertiser'
                  ? 'Nombre de la marca o anunciante (ej. Nike Colombia)…'
                  : params.searchMode === 'exact'
                    ? 'Frase exacta entre anuncios (ej. envío gratis hoy)…'
                    : 'Palabra clave (ej. ortodoncia, bienes raíces, ropa deportiva)…'
              }
              className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg pl-9 pr-3 py-2 text-xs text-slate-100"
            />
          </div>
          <select
            value={params.country}
            onChange={(e) => setParams({ ...params, country: e.target.value })}
            className="bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100"
          >
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label} ({c.code})
              </option>
            ))}
          </select>
        </div>

        {params.searchMode === 'advertiser' && (
          <input
            type="text"
            value={params.pageId ?? ''}
            onChange={(e) => setParams({ ...params, pageId: e.target.value })}
            placeholder="ID numérico de la Fanpage (opcional, ej. 1234567890) para ir directo a todos sus anuncios"
            className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs font-mono text-slate-100"
          />
        )}

        {!params.query.trim() && !(params.searchMode === 'advertiser' && params.pageId?.trim()) && params.adType === 'all' && (
          <div className="text-[11px] text-amber-300 bg-amber-950/30 border border-amber-500/30 rounded-lg px-3 py-2">
            Nota de Meta: si dejas la búsqueda vacía con «Todos los anuncios», Facebook redirige automáticamente a anuncios políticos/sociales. Escribe una palabra clave, frase exacta o anunciante.
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block text-slate-400 mb-1">Estado</label>
            <select
              value={params.activeStatus}
              onChange={(e) =>
                setParams({
                  ...params,
                  activeStatus: e.target.value as AdLibrarySearchParams['activeStatus'],
                })
              }
              className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg px-2.5 py-2 text-slate-100"
            >
              <option value="active">Solo activos</option>
              <option value="inactive">Inactivos</option>
              <option value="all">Todos</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-400 mb-1">Tipo de anuncio</label>
            <select
              value={params.adType}
              onChange={(e) =>
                setParams({
                  ...params,
                  adType: e.target.value as AdLibrarySearchParams['adType'],
                })
              }
              className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg px-2.5 py-2 text-slate-100"
            >
              <option value="all">Todos los anuncios</option>
              <option value="housing">Vivienda</option>
              <option value="employment">Empleo</option>
              <option value="credit">Crédito</option>
              <option value="political_and_issue_ads">Políticos / Sociales</option>
              <option value="custom">Personalizado…</option>
            </select>
            {params.adType === 'custom' && (
              <input
                type="text"
                value={params.customAdType ?? ''}
                onChange={(e) => setParams({ ...params, customAdType: e.target.value })}
                placeholder="Ej. salud, restaurantes, cursos…"
                className="mt-2 w-full bg-[#0B1114] border border-emerald-500/40 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
              />
            )}
          </div>

          <div>
            <label className="block text-slate-400 mb-1">Formato / Medio</label>
            <select
              value={params.mediaType}
              onChange={(e) =>
                setParams({
                  ...params,
                  mediaType: e.target.value as AdLibrarySearchParams['mediaType'],
                })
              }
              className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg px-2.5 py-2 text-slate-100"
            >
              <option value="all">Todos</option>
              <option value="image">Imágenes</option>
              <option value="video">Videos</option>
              <option value="meme">Memes / Texto + imagen</option>
              <option value="none">Solo texto</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-400 mb-1">Idioma</label>
            <select
              value={params.language}
              onChange={(e) =>
                setParams({
                  ...params,
                  language: e.target.value as AdLibrarySearchParams['language'],
                })
              }
              className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg px-2.5 py-2 text-slate-100"
            >
              <option value="all">Todos</option>
              <option value="es">Español</option>
              <option value="en">Inglés</option>
              <option value="pt">Portugués</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block text-slate-400 mb-1">Desde fecha</label>
            <input
              type="date"
              value={params.startDateMin}
              onChange={(e) => setParams({ ...params, startDateMin: e.target.value })}
              className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg px-2.5 py-2 text-slate-100"
            />
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Hasta fecha</label>
            <input
              type="date"
              value={params.startDateMax}
              onChange={(e) => setParams({ ...params, startDateMax: e.target.value })}
              className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg px-2.5 py-2 text-slate-100"
            />
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Ordenar por</label>
            <select
              value={params.sortMode}
              onChange={(e) =>
                setParams({
                  ...params,
                  sortMode: e.target.value as AdLibrarySearchParams['sortMode'],
                })
              }
              className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg px-2.5 py-2 text-slate-100"
            >
              <option value="relevancy_monthly_grouped">Más relevantes</option>
              <option value="total_impressions">Más impresiones</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-xs text-slate-400">Plataformas</div>
          <div className="flex flex-wrap gap-2">
            {PLATFORMS.map((p) => {
              const active = params.platforms.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => togglePlatform(p.id)}
                  className={`px-3 py-1 rounded-lg text-xs border transition-colors ${
                    active
                      ? 'bg-emerald-500/15 border-emerald-500 text-emerald-400'
                      : 'bg-[#0B1114] border-[#1E2A31] text-slate-400'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="text-[11px] font-mono text-slate-400 bg-[#0B1114] border border-[#1E2A31] rounded-lg p-2.5 break-all">
          {builtUrl}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void bridge.fb.openBrowser(snapshot.activeAccountId, builtUrl)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold"
          >
            <Globe className="w-4 h-4" />
            Abrir en ventana integrada
          </button>
          <button
            type="button"
            onClick={() => void bridge.shell.openExternal(builtUrl)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1114] border border-[#1E2A31] text-xs text-slate-200"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Abrir en navegador
          </button>
          <button
            type="button"
            onClick={async () => {
              await bridge.clipboard.write(builtUrl);
              setCopiedUrl(true);
              setTimeout(() => setCopiedUrl(false), 1500);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1114] border border-[#1E2A31] text-xs text-slate-200"
          >
            <Copy className="w-3.5 h-3.5" />
            {copiedUrl ? 'Enlace copiado' : 'Copiar enlace'}
          </button>
          <button
            type="button"
            onClick={async () => {
              const defaultLabel = params.query.trim() || params.pageId?.trim() || `Búsqueda ${params.country}`;
              const label = window.prompt('Nombre para guardar en favoritos:', defaultLabel);
              if (!label?.trim()) return;
              const next = [
                {
                  id: crypto.randomUUID(),
                  label: label.trim(),
                  url: builtUrl,
                  query: params.query.trim(),
                  country: params.country,
                  createdAt: Date.now(),
                },
                ...(snapshot.adLibraryFavorites ?? []),
              ];
              await bridge.data.saveAdLibraryFavorites(next);
              await onRefresh();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1114] border border-amber-500/40 text-xs text-amber-300"
          >
            <Star className="w-3.5 h-3.5" />
            Guardar en favoritos
          </button>
        </div>
      </div>

      {(snapshot.adLibraryFavorites ?? []).length > 0 && (
        <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Star className="w-4 h-4 text-amber-400" />
            Búsquedas favoritas ({snapshot.adLibraryFavorites.length})
          </div>
          <div className="space-y-2">
            {snapshot.adLibraryFavorites.map((fav) => (
              <div
                key={fav.id}
                className="flex flex-wrap items-center justify-between gap-2 bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-medium text-white truncate">{fav.label}</div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {fav.country} · {fav.query || 'Personalizada'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void bridge.fb.openBrowser(snapshot.activeAccountId, fav.url)}
                    className="px-2.5 py-1 rounded bg-emerald-500 text-slate-950 font-semibold"
                  >
                    Abrir
                  </button>
                  <button
                    type="button"
                    onClick={() => void bridge.clipboard.write(fav.url)}
                    className="px-2.5 py-1 rounded bg-[#121A1F] border border-[#1E2A31] text-slate-200"
                  >
                    Copiar
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const next = snapshot.adLibraryFavorites.filter((x) => x.id !== fav.id);
                      await bridge.data.saveAdLibraryFavorites(next);
                      await onRefresh();
                    }}
                    className="p-1 text-slate-400 hover:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 space-y-4">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            Analizador de copy con IA (inspiración original)
          </div>
          <p className="text-xs text-slate-400">
            Pega el texto de un anuncio que te gustó para analizar su estructura y generar 3 versiones originales con Spintax.
          </p>
        </div>

        <input
          type="text"
          value={niche}
          onChange={(e) => setNiche(e.target.value)}
          placeholder="Tu nicho / producto (ej. Clínica dental en Bogotá)"
          className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100"
        />
        <textarea
          rows={4}
          value={adCopy}
          onChange={(e) => setAdCopy(e.target.value)}
          placeholder="Pega aquí el copy de referencia…"
          className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg p-3 text-xs text-slate-100"
        />
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={aiLoading || !adCopy.trim()}
            onClick={async () => {
              setAiLoading(true);
              setAiError(null);
              const res = await inspireCopyFromAd(snapshot.aiConfig, adCopy, niche);
              setAiLoading(false);
              if (res.ok) {
                setBreakdown(res.breakdown);
                setVariations(res.variations);
              } else {
                setAiError(res.error ?? 'Error al analizar.');
              }
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 disabled:opacity-40 text-slate-950 text-xs font-semibold"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {aiLoading ? 'Analizando…' : 'Analizar y crear 3 variaciones'}
          </button>
          {aiError && <span className="text-xs text-amber-300">{aiError}</span>}
        </div>

        {breakdown && (
          <div className="bg-[#0B1114] border border-[#1E2A31] rounded-lg p-3 text-xs text-emerald-300">
            <span className="font-semibold text-white">Estructura detectada:</span> {breakdown}
          </div>
        )}

        {variations.length > 0 && (
          <div className="space-y-2.5">
            {variations.map((v, i) => (
              <div
                key={`advar_${i}`}
                className="bg-[#0B1114] border border-[#1E2A31] rounded-lg p-3 space-y-2 text-xs"
              >
                <p className="text-slate-200 whitespace-pre-wrap">{v}</p>
                <button
                  type="button"
                  onClick={() => onUseInCompose(v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold"
                >
                  <Send className="w-3 h-3" />
                  Usar en Publicar
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
