import React, { useMemo, useState } from 'react';
import {
  Send,
  Sparkles,
  Search,
  Globe,
  Copy,
  Image,
  Video,
  KeyRound,
} from 'lucide-react';
import type { AppSnapshot } from '../services/bridge';
import { bridge } from '../services/bridge';
import {
  buildGiphySearchUrl,
  buildThreadsSearchUrl,
  countLinksInText,
  optimizeForThreadsWithAi,
  publishToThreadsApi,
  splitIntoThreadParts,
  THREADS_MAX_CHARS,
  THREADS_MAX_LINKS,
} from '../core/threads';

interface ThreadsViewProps {
  snapshot: AppSnapshot;
  onRefresh: () => Promise<void>;
}

export const ThreadsView: React.FC<ThreadsViewProps> = ({ snapshot, onRefresh }) => {
  const [text, setText] = useState('');
  const [topicTag, setTopicTag] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [userId, setUserId] = useState(() => localStorage.getItem('fbgrupos_threads_uid') ?? '');
  const [accessToken, setAccessToken] = useState(
    () => localStorage.getItem('fbgrupos_threads_tok') ?? '',
  );
  const [parts, setParts] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const linkCount = useMemo(() => countLinksInText(text), [text]);
  const overLinks = linkCount > THREADS_MAX_LINKS;
  const previewParts = parts.length > 0 ? parts : splitIntoThreadParts(text);

  const handleSaveApi = () => {
    localStorage.setItem('fbgrupos_threads_uid', userId.trim());
    localStorage.setItem('fbgrupos_threads_tok', accessToken.trim());
    setFeedback('Credenciales de Threads API guardadas en este equipo.');
  };

  const handleOptimizeAi = async () => {
    setLoading(true);
    setFeedback(null);
    const res = await optimizeForThreadsWithAi(snapshot.aiConfig, text, topicTag);
    setLoading(false);
    setParts(res.parts);
    if (!res.ok) {
      setFeedback(res.error ?? 'Se dividió el texto automáticamente sin IA.');
    } else {
      setFeedback(`Hilo optimizado con IA en ${res.parts.length} parte(s).`);
    }
  };

  const handlePublishApi = async () => {
    if (!text.trim() && previewParts.length === 0) return;
    setLoading(true);
    setFeedback(null);
    const payload = previewParts[0] || text;
    const res = await publishToThreadsApi(userId, accessToken, payload, {
      topicTag,
      imageUrl: imageUrl || undefined,
      videoUrl: videoUrl || undefined,
    });
    setLoading(false);
    if (res.ok) {
      setFeedback(`Publicado en Threads vía API oficial (ID: ${res.threadId}).`);
      await bridge.data.appendLog({
        id: crypto.randomUUID(),
        kind: 'publish',
        status: 'success',
        destinationName: topicTag ? `Threads #${topicTag}` : 'Threads',
        message: `Hilo publicado vía Threads API (ID: ${res.threadId}).`,
        createdAt: Date.now(),
      });
      await onRefresh();
    } else {
      setFeedback(`Error Threads API: ${res.error}`);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white">Threads</h1>
        <p className="text-sm text-slate-400">
          Optimiza hilos con IA (máx. 500 caracteres y hasta 5 enlaces por post), busca temas/GIFs y publica vía API oficial o flujo asistido.
        </p>
      </div>

      {feedback && (
        <div className="bg-[#121A1F] border border-emerald-500/40 text-emerald-300 text-xs px-4 py-2.5 rounded-lg">
          {feedback}
        </div>
      )}

      <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-4 space-y-3">
        <div className="text-xs font-semibold text-white flex items-center gap-1.5">
          <Search className="w-4 h-4 text-emerald-400" />
          Buscar temas, conversaciones y GIFs (GIPHY)
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tema o palabra clave (ej. inteligencia artificial, ventas)…"
            className="flex-1 min-w-[220px] bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100"
          />
          <button
            type="button"
            disabled={!searchQuery.trim()}
            onClick={() =>
              void bridge.fb.openBrowser(
                snapshot.activeAccountId,
                buildThreadsSearchUrl(searchQuery),
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1114] border border-[#1E2A31] text-xs text-slate-200 disabled:opacity-40"
          >
            <Globe className="w-3.5 h-3.5 text-emerald-400" />
            Buscar en Threads
          </button>
          <button
            type="button"
            disabled={!searchQuery.trim()}
            onClick={() => void bridge.shell.openExternal(buildGiphySearchUrl(searchQuery))}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1114] border border-[#1E2A31] text-xs text-slate-200 disabled:opacity-40"
          >
            Buscar GIF (GIPHY)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span className="uppercase tracking-wider font-semibold">Redactor de hilo</span>
            <span>
              {text.length} car. (límite {THREADS_MAX_CHARS}/parte) ·{' '}
              <span className={overLinks ? 'text-red-400 font-semibold' : 'text-emerald-400'}>
                {linkCount}/{THREADS_MAX_LINKS} enlaces
              </span>
            </span>
          </div>

          <textarea
            rows={5}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setParts([]);
            }}
            placeholder="Escribe tu idea o pega un post largo para convertirlo en un hilo de Threads…"
            className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg p-3 text-sm text-slate-100"
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
            <input
              type="text"
              value={topicTag}
              onChange={(e) => setTopicTag(e.target.value)}
              placeholder="topic_tag (ej. marketing)"
              className="bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-slate-100"
            />
            <div className="relative">
              <Image className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="URL imagen pública (opc.)"
                className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg pl-8 pr-2 py-2 text-slate-100"
              />
            </div>
            <div className="relative">
              <Video className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
              <input
                type="url"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="URL video público (opc.)"
                className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg pl-8 pr-2 py-2 text-slate-100"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={loading || !text.trim()}
              onClick={() => void handleOptimizeAi()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1114] border border-emerald-500/40 text-emerald-400 text-xs font-medium disabled:opacity-40"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Optimizar hilo con IA
            </button>
            <button
              type="button"
              disabled={loading || overLinks || !text.trim()}
              onClick={() => void handlePublishApi()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 disabled:opacity-40 text-slate-950 text-xs font-semibold"
            >
              <Send className="w-3.5 h-3.5" />
              Publicar vía API oficial
            </button>
            <button
              type="button"
              disabled={!text.trim()}
              onClick={async () => {
                await bridge.clipboard.write(previewParts.join('\n\n'));
                await bridge.fb.openBrowser(snapshot.activeAccountId, 'https://www.threads.net/');
                setFeedback('Hilo copiado al portapapeles. Pégalo en Threads.');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1114] border border-[#1E2A31] text-slate-200 text-xs"
            >
              <Copy className="w-3.5 h-3.5" />
              Copiar y abrir Threads
            </button>
          </div>

          {previewParts.length > 0 && (
            <div className="pt-2 space-y-2">
              <div className="text-[11px] uppercase tracking-wider text-slate-500">
                Vista previa ({previewParts.length} parte{previewParts.length > 1 ? 's' : ''})
              </div>
              {previewParts.map((part, i) => (
                <div
                  key={`tp_${i}`}
                  className="bg-[#0B1114] border border-[#1E2A31] rounded-lg p-3 text-xs text-slate-200 whitespace-pre-wrap"
                >
                  <div className="text-[10px] text-slate-500 mb-1">
                    Parte {i + 1}/{previewParts.length} · {part.length}/{THREADS_MAX_CHARS} car.
                  </div>
                  {part}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <KeyRound className="w-4 h-4 text-emerald-400" />
            Threads API oficial
          </div>
          <p className="text-xs text-slate-400">
            Opcional para publicar directo sin abrir el navegador. Se guarda solo en tu equipo.
          </p>
          <input
            type="text"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            placeholder="Threads User ID"
            className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs font-mono text-slate-100"
          />
          <input
            type="password"
            value={accessToken}
            onChange={(e) => setAccessToken(e.target.value)}
            placeholder="Threads Access Token"
            className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs font-mono text-slate-100"
          />
          <button
            type="button"
            onClick={handleSaveApi}
            className="w-full py-2 rounded-lg bg-[#0B1114] border border-emerald-500/40 text-xs text-emerald-400 font-medium"
          >
            Guardar credenciales
          </button>
          <p className="text-[11px] text-slate-500 pt-2 border-t border-[#1E2A31]">
            Nota: los enlaces a Threads no consumen tu cuota mensual de Meta One. La música debe ir incluida dentro del archivo de video o agregarse desde la app móvil de Threads.
          </p>
        </div>
      </div>
    </div>
  );
};
