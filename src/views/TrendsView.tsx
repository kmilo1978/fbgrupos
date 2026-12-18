import React, { useRef, useState } from 'react';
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
  Download,
  Palette,
  Upload,
  FileText,
  ChevronDown,
  ChevronUp,
  X,
} from 'lucide-react';
import type { AppSnapshot } from '../services/bridge';
import { bridge } from '../services/bridge';
import type { TrendItem, TrendSource } from '../core/trends';
import { buildThreadsSearchUrl } from '../core/threads';
import {
  buildBrandPromptContext,
  loadBrandKit,
  renderBrandedTrendCards,
  saveBrandKit,
  type BrandKit,
} from '../core/brandKit';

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
  const [imageSource, setImageSource] = useState<'openai' | 'branded_local' | 'pollinations' | null>(null);
  const [selectedImageIdx, setSelectedImageIdx] = useState<number>(0);
  const [brandKit, setBrandKit] = useState<BrandKit>(() => loadBrandKit());
  const [brandOpen, setBrandOpen] = useState<boolean>(false);
  const [lastHeadline, setLastHeadline] = useState<string>('');
  const [lastSubline, setLastSubline] = useState<string>('');
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const mdInputRef = useRef<HTMLInputElement | null>(null);

  const updateBrandKit = (patch: Partial<BrandKit>) => {
    setBrandKit((prev) => {
      const next = { ...prev, ...patch };
      saveBrandKit(next);
      return next;
    });
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateBrandKit({ logoDataUrl: reader.result });
        setFeedback(`Logo «${file.name}» guardado en tu identidad de marca.`);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleMdUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateBrandKit({ brandMd: reader.result, brandMdFileName: file.name });
        setFeedback(`Guía de identidad «${file.name}» cargada y guardada.`);
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleDownloadDataUrl = (dataUrl: string, idx: number) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `trend-marca-opcion-${idx + 1}.png`;
    a.click();
  };

  const handleRegenerateCards = async () => {
    if (!lastHeadline) return;
    const cards = await renderBrandedTrendCards({
      kit: brandKit,
      headline: lastHeadline,
      subline: lastSubline || '¿Cómo impacta esto en tu sector? Déjanos tu opinión.',
      badge: 'TENDENCIA HOY',
    });
    if (cards.length > 0) {
      setImageUrls(cards);
      setImageSource('branded_local');
      setFeedback('Tarjetas de marca actualizadas con tu logo y colores.');
    }
  };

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
    const brandCtx = buildBrandPromptContext(brandKit);
    const combinedContext = [businessContext.trim(), brandCtx].filter(Boolean).join('\n\n');
    const res = await bridge.trends.angle(snapshot.aiConfig, trendTitle, combinedContext);
    if (res.ok) {
      const headline = res.headline?.trim() || trendTitle;
      const subline = res.subline?.trim() || '¿Cómo impacta esto en tu sector? Te leemos.';
      setFbPost(res.fbPost);
      setThreadsPost(res.threadsPost);
      setLastHeadline(headline);
      setLastSubline(subline);
      setImagePrompts(res.imagePrompts ?? []);
      if (res.imageSource === 'openai' && res.imageUrls.length > 0) {
        setImageUrls(res.imageUrls);
        setImageSource('openai');
      } else {
        const cards = await renderBrandedTrendCards({
          kit: brandKit,
          headline,
          subline,
          badge: 'TENDENCIA HOY',
        });
        setImageUrls(cards);
        setImageSource('branded_local');
      }
      setSelectedImageIdx(0);
    } else {
      setFeedback(res.error ?? 'No se pudo generar el ángulo.');
    }
    setAngleLoading(false);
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

      {/* Identidad de marca (Brand Kit) */}
      <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl overflow-hidden">
        <button
          type="button"
          onClick={() => setBrandOpen((v) => !v)}
          className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#162026] transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <Palette className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="text-left min-w-0">
              <div className="text-xs font-semibold text-white truncate">
                Identidad de marca (logo, colores y archivo .md)
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {brandKit.brandName || brandKit.logoDataUrl || brandKit.brandMd
                  ? `${brandKit.brandName || 'Sin nombre'}${brandKit.brandMdFileName ? ` · ${brandKit.brandMdFileName}` : ''}`
                  : 'Configúrala para que los textos y las 2 imágenes salgan con tu estilo'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {brandKit.logoDataUrl && (
              <img
                src={brandKit.logoDataUrl}
                alt="Logo"
                className="w-6 h-6 rounded object-cover border border-[#1E2A31]"
              />
            )}
            <span
              className="w-3.5 h-3.5 rounded-full border border-white/20"
              style={{ backgroundColor: brandKit.primaryColor }}
              title="Color principal"
            />
            <span
              className="w-3.5 h-3.5 rounded-full border border-white/20"
              style={{ backgroundColor: brandKit.secondaryColor }}
              title="Color de fondo"
            />
            <span
              className="w-3.5 h-3.5 rounded-full border border-white/20"
              style={{ backgroundColor: brandKit.accentColor }}
              title="Color de texto"
            />
            {brandOpen ? (
              <ChevronUp className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            )}
          </div>
        </button>

        {brandOpen && (
          <div className="px-4 pb-4 pt-2 border-t border-[#1E2A31] space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-slate-400">Nombre de tu marca</label>
                <input
                  type="text"
                  value={brandKit.brandName}
                  onChange={(e) => updateBrandKit({ brandName: e.target.value })}
                  placeholder="Ej. Clínica Sonrisa, Mi Agencia…"
                  className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-400">Usuario o web (@handle)</label>
                <input
                  type="text"
                  value={brandKit.handle}
                  onChange={(e) => updateBrandKit({ handle: e.target.value })}
                  placeholder="Ej. @mimarca o mimarca.com"
                  className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label className="flex items-center justify-between gap-2 bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-200">
                <span>Color principal</span>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-slate-400">
                    {brandKit.primaryColor}
                  </span>
                  <input
                    type="color"
                    value={brandKit.primaryColor}
                    onChange={(e) => updateBrandKit({ primaryColor: e.target.value })}
                    className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
                  />
                </div>
              </label>
              <label className="flex items-center justify-between gap-2 bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-200">
                <span>Fondo / secundario</span>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-slate-400">
                    {brandKit.secondaryColor}
                  </span>
                  <input
                    type="color"
                    value={brandKit.secondaryColor}
                    onChange={(e) => updateBrandKit({ secondaryColor: e.target.value })}
                    className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
                  />
                </div>
              </label>
              <label className="flex items-center justify-between gap-2 bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-200">
                <span>Texto / acento</span>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-slate-400">
                    {brandKit.accentColor}
                  </span>
                  <input
                    type="color"
                    value={brandKit.accentColor}
                    onChange={(e) => updateBrandKit({ accentColor: e.target.value })}
                    className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
                  />
                </div>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Subir logo */}
              <div className="bg-[#0B1114] border border-[#1E2A31] rounded-lg p-3 space-y-2">
                <div className="text-xs font-medium text-white">Logo de marca</div>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
                <div className="flex items-center gap-3">
                  {brandKit.logoDataUrl ? (
                    <img
                      src={brandKit.logoDataUrl}
                      alt="Vista previa de logo"
                      className="w-12 h-12 rounded-lg object-contain bg-[#121A1F] border border-[#1E2A31] p-1"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-lg bg-[#121A1F] border border-dashed border-[#2C3B44] flex items-center justify-center">
                      <ImageIcon className="w-4 h-4 text-slate-500" />
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-medium"
                    >
                      <Upload className="w-3 h-3" />
                      {brandKit.logoDataUrl ? 'Cambiar logo' : 'Subir logo'}
                    </button>
                    {brandKit.logoDataUrl && (
                      <button
                        type="button"
                        onClick={() => updateBrandKit({ logoDataUrl: '' })}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#121A1F] border border-[#1E2A31] text-slate-300 text-xs"
                      >
                        <X className="w-3 h-3" />
                        Quitar
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Subir .md */}
              <div className="bg-[#0B1114] border border-[#1E2A31] rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-medium text-white">Archivo de identidad (.md / .txt)</div>
                  <button
                    type="button"
                    onClick={() => mdInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[11px] font-medium"
                  >
                    <FileText className="w-3 h-3" />
                    Subir .md
                  </button>
                </div>
                <input
                  ref={mdInputRef}
                  type="file"
                  accept=".md,.txt,text/markdown,text/plain"
                  onChange={handleMdUpload}
                  className="hidden"
                />
                {brandKit.brandMdFileName && (
                  <div className="text-[11px] text-emerald-400">
                    Archivo cargado: {brandKit.brandMdFileName}
                  </div>
                )}
                <textarea
                  value={brandKit.brandMd}
                  onChange={(e) => updateBrandKit({ brandMd: e.target.value })}
                  rows={3}
                  placeholder="O escribe aquí tu tono de voz, público objetivo, palabras prohibidas, propuesta de valor…"
                  className="w-full bg-[#121A1F] border border-[#1E2A31] rounded-lg px-2.5 py-1.5 text-[11px] text-slate-200 resize-y"
                />
              </div>
            </div>

            {lastHeadline && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleRegenerateCards()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold"
                >
                  <RefreshCw className="w-3 h-3" />
                  Actualizar las 2 tarjetas con estos cambios
                </button>
              </div>
            )}
          </div>
        )}
      </div>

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
                    onClick={() => {
                      const chosenImg = imageUrls[selectedImageIdx];
                      const isRemoteUrl = chosenImg && /^https?:\/\//i.test(chosenImg);
                      onUseInThreads(threadsPost, isRemoteUrl ? chosenImg : undefined);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold"
                  >
                    <AtSign className="w-3 h-3" />
                    Usar en Threads
                    {imageUrls[selectedImageIdx] && /^https?:\/\//i.test(imageUrls[selectedImageIdx])
                      ? ' + imagen'
                      : ''}
                  </button>
                </div>
              </div>

              {imageUrls.length > 0 && (
                <div className="space-y-2.5 pt-2 border-t border-[#1E2A31]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                      <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
                      2 opciones de imagen con tu identidad de marca (haz clic para elegir)
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-[#0B1114] border border-[#1E2A31] text-slate-300">
                      {imageSource === 'openai'
                        ? 'Generadas con OpenAI (DALL·E 3)'
                        : 'Tarjetas locales PNG (tu logo y colores)'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {imageUrls.map((url, idx) => {
                      const isSelected = selectedImageIdx === idx;
                      const promptText = imagePrompts[idx] ?? '';
                      const isDataUrl = url.startsWith('data:image/');
                      return (
                        <div
                          key={`${idx}-${url.slice(0, 40)}`}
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
                            <p className="text-[11px] text-slate-400 line-clamp-2">
                              Prompt IA: {promptText}
                            </p>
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
                            {isDataUrl ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDownloadDataUrl(url, idx);
                                  setFeedback(`Descargando tarjeta PNG (opción ${idx + 1}).`);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-500/15 border border-emerald-500/40 text-[11px] text-emerald-300 font-medium"
                              >
                                <Download className="w-3 h-3" />
                                Descargar PNG
                              </button>
                            ) : (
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
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Las tarjetas locales se generan en tu computador usando tu <span className="text-slate-200">logo, colores y titular real</span> (sin límites ni imágenes sin relación). Si prefieres una foto artística en ChatGPT, Canva o Midjourney, pulsa <span className="text-slate-200">Copiar prompt</span>.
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
