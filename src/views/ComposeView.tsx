import React, { useMemo, useState } from 'react';
import {
  Send,
  CalendarClock,
  Save,
  Upload,
  Trash2,
  Pause,
  Play,
  Square,
  ExternalLink,
  Check,
  X,
  Film,
  Copy,
  ArrowUp,
  ArrowDown,
  Clock,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { AppSnapshot } from '../services/bridge';
import { bridge } from '../services/bridge';
import type { Campaign, DestinationKind, JobState, MediaItem, NavTabId } from '../core/types';
import { countSpintaxCombinations, resolveSpintax } from '../core/spintax';
import { auditPostAntiSpam } from '../core/agents';
import { computeAccountUsage } from '../core/metaQuotas';
import { Switch } from '../components/Switch';

interface ComposeViewProps {
  snapshot: AppSnapshot;
  jobState: JobState;
  initialCampaign?: Campaign | null;
  onNavigate: (tab: NavTabId) => void;
  onRefresh: () => Promise<void>;
}

export const ComposeView: React.FC<ComposeViewProps> = ({
  snapshot,
  jobState,
  initialCampaign,
  onNavigate,
  onRefresh,
}) => {
  const [text, setText] = useState(initialCampaign?.text ?? '');
  const [link, setLink] = useState(initialCampaign?.link ?? '');
  const [extraLinksText, setExtraLinksText] = useState('');
  const [randomOmitLink, setRandomOmitLink] = useState(false);
  const [commentText, setCommentText] = useState(initialCampaign?.commentText ?? '');
  const [media, setMedia] = useState<MediaItem[]>(initialCampaign?.media ?? []);
  const [destKind, setDestKind] = useState<DestinationKind>(
    initialCampaign?.destinationKind ?? 'group',
  );
  const [selectedDestIds, setSelectedDestIds] = useState<string[]>(
    initialCampaign?.destinationIds ??
      snapshot.destinations.filter((d) => d.selected).map((d) => d.id),
  );
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>(
    initialCampaign?.accountIds.length
      ? initialCampaign.accountIds
      : [snapshot.activeAccountId],
  );
  const [delaySeconds, setDelaySeconds] = useState(initialCampaign?.delaySeconds ?? 60);
  const [useAi, setUseAi] = useState(initialCampaign?.useAi ?? false);
  const [rotateAccounts, setRotateAccounts] = useState(false);
  const [shuffleOrder, setShuffleOrder] = useState(false);
  const [randomDelayJitter, setRandomDelayJitter] = useState(true);
  const [dryRun, setDryRun] = useState(false);
  const [simulationDoneCount, setSimulationDoneCount] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [scheduleAt, setScheduleAt] = useState(() => {
    const d = new Date(Date.now() + 3_600_000);
    return d.toISOString().slice(0, 16);
  });
  const [repeatDaily, setRepeatDaily] = useState(false);

  const visibleDestinations = useMemo(
    () => snapshot.destinations.filter((d) => d.kind === destKind),
    [snapshot.destinations, destKind],
  );

  const extraLinks = useMemo(
    () =>
      extraLinksText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => /^https?:\/\//i.test(l)),
    [extraLinksText],
  );

  const previewText = useMemo(() => resolveSpintax(text, () => 0.1), [text]);
  const spintaxCount = useMemo(() => countSpintaxCombinations(text), [text]);
  const antiSpam = useMemo(
    () =>
      auditPostAntiSpam(
        text,
        link,
        selectedDestIds.length,
        useAi,
        extraLinks.length,
        randomOmitLink,
      ),
    [text, link, selectedDestIds.length, useAi, extraLinks.length, randomOmitLink],
  );

  const accountWarnings = useMemo(() => {
    const warnings: string[] = [];
    for (const id of selectedAccountIds) {
      const acc = snapshot.accounts.find((a) => a.id === id);
      if (!acc) continue;
      const usage = computeAccountUsage(acc, snapshot.activityLogs);
      if (usage.warning) {
        warnings.push(`${acc.name}: ${usage.warning}`);
      }
    }
    return warnings;
  }, [selectedAccountIds, snapshot.accounts, snapshot.activityLogs]);

  const toggleDest = (id: string) => {
    setSelectedDestIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const moveDest = (id: string, dir: -1 | 1) => {
    setSelectedDestIds((prev) => {
      const idx = prev.indexOf(id);
      const nextIdx = idx + dir;
      if (idx < 0 || nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
      return copy;
    });
  };

  const toggleAccount = (id: string) => {
    setSelectedAccountIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handlePickMedia = async () => {
    const picked = await bridge.files.pickMedia();
    if (picked.length > 0) {
      setMedia((prev) => [...prev, ...picked]);
    }
  };

  const handleImproveAi = async () => {
    if (!text.trim()) return;
    setFeedback('Generando variación con IA…');
    const res = await bridge.ai.variant(snapshot.aiConfig, text);
    if (res.ok) {
      setText(res.text);
      setFeedback('Texto mejorado con IA.');
    } else {
      setFeedback(`IA: ${res.error ?? 'No disponible'}`);
    }
  };

  const handleSaveCampaign = async () => {
    const name = window.prompt('Nombre de la campaña:', initialCampaign?.name ?? 'Nueva campaña');
    if (!name?.trim()) return;
    const now = Date.now();
    await bridge.data.saveCampaign({
      id: crypto.randomUUID(),
      name: name.trim(),
      text,
      link,
      commentText,
      media,
      destinationKind: destKind,
      destinationIds: selectedDestIds,
      accountIds: selectedAccountIds,
      delaySeconds,
      parallelAccounts: false,
      useAi,
      createdAt: now,
      updatedAt: now,
    });
    await onRefresh();
    setFeedback(`Campaña "${name.trim()}" guardada.`);
  };

  const handleLaunch = async (overrideDryRun?: boolean) => {
    const isDryRun = overrideDryRun !== undefined ? overrideDryRun : dryRun;
    setFeedback(null);
    setSimulationDoneCount(null);
    const res = await bridge.jobs.start({
      text,
      link,
      extraLinks,
      randomOmitLink,
      commentText,
      destinationIds: selectedDestIds,
      accountIds: selectedAccountIds,
      delaySeconds,
      useAi,
      rotateAccounts,
      shuffleOrder,
      randomDelayJitter,
      dryRun: isDryRun,
    });
    if (!res.ok && res.error) {
      setFeedback(res.error);
    } else if (isDryRun) {
      setSimulationDoneCount(selectedDestIds.length);
      setFeedback(
        `Simulación completada en ${selectedDestIds.length} destino(s) — NO se publicó nada en Facebook.`,
      );
    }
    await onRefresh();
  };

  const handleConfirmSchedule = async () => {
    const runAt = new Date(scheduleAt).getTime();
    if (Number.isNaN(runAt) || runAt <= Date.now()) {
      setFeedback('Elige una fecha y hora futura.');
      return;
    }
    await bridge.data.saveSchedule({
      id: crypto.randomUUID(),
      campaignId: initialCampaign?.id ?? null,
      title: text.slice(0, 40) || 'Publicación programada',
      payload: {
        name: 'Programada',
        text,
        link,
        commentText,
        media,
        destinationKind: destKind,
        destinationIds: selectedDestIds,
        accountIds: selectedAccountIds,
        delaySeconds,
        parallelAccounts: false,
        useAi,
      },
      runAt,
      repeatDaily,
      status: 'pending',
      createdAt: Date.now(),
    });
    setScheduleModalOpen(false);
    await onRefresh();
    setFeedback('Publicación programada correctamente.');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-white">Nueva publicación</h1>
          <p className="text-sm text-slate-400">
            Redacta una vez y publica en tus destinos seleccionados.
          </p>
        </div>
        <div className="inline-flex rounded-lg bg-[#121A1F] border border-[#1E2A31] p-1">
          <button
            type="button"
            onClick={() => setDestKind('group')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium ${
              destKind === 'group' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300'
            }`}
          >
            Grupos
          </button>
          <button
            type="button"
            onClick={() => setDestKind('page')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium ${
              destKind === 'page' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300'
            }`}
          >
            Fanpages
          </button>
        </div>
      </div>

      {feedback && (
        <div className="bg-[#121A1F] border border-emerald-500/40 text-emerald-300 text-sm px-4 py-2.5 rounded-lg">
          {feedback}
        </div>
      )}

      {accountWarnings.length > 0 && (
        <div className="bg-amber-950/30 border border-amber-500/40 text-amber-300 text-xs px-4 py-2.5 rounded-lg space-y-1">
          {accountWarnings.map((w) => (
            <div key={w}>{w}</div>
          ))}
        </div>
      )}

      {jobState.awaitingUserConfirmation && (
        <div className="bg-amber-950/40 border border-amber-500/50 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-semibold text-amber-300">
              Confirmación asistida: {jobState.awaitingUserConfirmation.destinationName}
            </div>
            <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
              Texto copiado al portapapeles (Ctrl+V)
            </span>
          </div>
          <p className="text-xs text-slate-300 whitespace-pre-wrap bg-[#0B1114] p-3 rounded-lg border border-[#1E2A31]">
            {jobState.awaitingUserConfirmation.resolvedText}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={async () => {
                const info = jobState.awaitingUserConfirmation!;
                await bridge.clipboard.write(info.resolvedText);
                await bridge.fb.openBrowser(info.accountId, info.url);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#121A1F] border border-emerald-500/40 text-xs text-emerald-300"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Abrir en ventana de Facebook
            </button>
            <button
              type="button"
              onClick={() =>
                void bridge.clipboard.write(jobState.awaitingUserConfirmation!.resolvedText)
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#121A1F] border border-[#1E2A31] text-xs text-slate-200"
            >
              <Copy className="w-3.5 h-3.5" />
              Copiar texto
            </button>
            <button
              type="button"
              onClick={() => void bridge.jobs.confirmAssisted('success')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold"
            >
              <Check className="w-3.5 h-3.5" />
              Publicado
            </button>
            <button
              type="button"
              onClick={() => void bridge.jobs.confirmAssisted('pending_approval')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 text-xs font-medium"
            >
              <Clock className="w-3.5 h-3.5" />
              Pendiente de admin
            </button>
            <button
              type="button"
              onClick={() => void bridge.jobs.confirmAssisted('error')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/20 text-red-300 text-xs"
            >
              <X className="w-3.5 h-3.5" />
              Omitir
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="uppercase tracking-wider font-semibold">Mensaje</span>
              <span>
                {text.length} caracteres · {spintaxCount} variante(s) Spintax
              </span>
            </div>
            <textarea
              rows={6}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Escribe aquí tu publicación… Usa {Hola|Buenas|Qué tal} para spintax."
              className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg p-3 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleImproveAi}
                className="px-3 py-1.5 rounded-lg bg-[#0B1114] hover:bg-slate-800 border border-[#1E2A31] text-xs text-slate-200"
              >
                Mejorar con IA
              </button>
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <span>Variación única con IA por destino</span>
                <Switch checked={useAi} onChange={setUseAi} />
              </div>
            </div>
            <input
              type="url"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="Enlace principal (opcional)"
              className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
            />
            <div className="space-y-2 bg-[#0B1114] border border-[#1E2A31] rounded-lg p-3">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>Incluir enlace aleatoriamente (evita repetir en todos los grupos)</span>
                <Switch checked={randomOmitLink} onChange={setRandomOmitLink} />
              </div>
              <textarea
                rows={2}
                value={extraLinksText}
                onChange={(e) => setExtraLinksText(e.target.value)}
                placeholder="Enlaces personalizados adicionales para rotar (uno por línea, opcional)…"
                className="w-full bg-[#121A1F] border border-[#1E2A31] rounded-lg p-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Comentario automático (opcional)"
              className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
            />
            {text.trim() && (
              <div className="bg-[#0B1114] border border-[#1E2A31] rounded-lg p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                    {antiSpam.risk === 'Bajo' ? (
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <ShieldAlert className="w-4 h-4 text-amber-300" />
                    )}
                    Guardián Anti-Spam: {antiSpam.score}/100 ({antiSpam.risk})
                  </span>
                  {useAi && (
                    <span className="text-[11px] text-emerald-400">
                      IA activa: variación única por destino
                    </span>
                  )}
                  {antiSpam.cleanedText !== text && (
                    <button
                      type="button"
                      onClick={() => setText(antiSpam.cleanedText)}
                      className="text-emerald-400 hover:underline"
                    >
                      Limpiar formato básico
                    </button>
                  )}
                </div>
                {antiSpam.warnings.length > 0 && (
                  <ul className="list-disc list-inside text-[11px] text-amber-300 space-y-0.5">
                    {antiSpam.warnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider font-semibold text-slate-400">
                Imágenes y videos ({media.length})
              </span>
              <button
                type="button"
                onClick={handlePickMedia}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1114] hover:bg-slate-800 border border-[#1E2A31] text-xs text-slate-200"
              >
                <Upload className="w-3.5 h-3.5" />
                Elegir archivos
              </button>
            </div>
            {media.length === 0 ? (
              <div className="text-xs text-slate-500 py-4 text-center border border-dashed border-[#1E2A31] rounded-lg">
                JPG, PNG, GIF, WEBP, MP4, MOV
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {media.map((m) => (
                  <div
                    key={m.id}
                    className="relative bg-[#0B1114] border border-[#1E2A31] rounded-lg p-2 flex flex-col gap-1.5"
                  >
                    {m.kind === 'image' && m.previewUrl ? (
                      <img
                        src={m.previewUrl}
                        alt={m.name}
                        className="w-full h-24 object-cover rounded"
                      />
                    ) : (
                      <div className="w-full h-24 rounded bg-[#121A1F] flex items-center justify-center text-slate-400">
                        <Film className="w-6 h-6" />
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-1 text-[11px]">
                      <span className="text-slate-300 truncate">{m.name}</span>
                      <button
                        type="button"
                        onClick={() => setMedia((prev) => prev.filter((x) => x.id !== m.id))}
                        className="text-slate-400 hover:text-red-400 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider font-semibold text-slate-400">
                Destinos ({selectedDestIds.length})
              </span>
              <button
                type="button"
                onClick={() => onNavigate(destKind === 'group' ? 'groups' : 'pages')}
                className="text-xs text-emerald-400 hover:underline"
              >
                Administrar
              </button>
            </div>
            {visibleDestinations.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">
                No hay {destKind === 'group' ? 'grupos' : 'fanpages'} agregados todavía.
              </p>
            ) : (
              <div className="max-h-40 overflow-y-auto space-y-1.5">
                {visibleDestinations.map((d) => (
                  <label
                    key={d.id}
                    className="flex items-center gap-2 text-xs text-slate-200 bg-[#0B1114] border border-[#1E2A31] rounded-lg px-2.5 py-2 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedDestIds.includes(d.id)}
                      onChange={() => toggleDest(d.id)}
                      className="accent-emerald-500"
                    />
                    <span className="truncate">{d.name}</span>
                  </label>
                ))}
              </div>
            )}

            <div className="pt-2 border-t border-[#1E2A31] space-y-1.5">
              <span className="text-xs font-medium text-slate-400">Cuentas</span>
              {snapshot.accounts.map((a) => (
                <label key={a.id} className="flex items-center gap-2 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={selectedAccountIds.includes(a.id)}
                    onChange={() => toggleAccount(a.id)}
                    className="accent-emerald-500"
                  />
                  <span>{a.name}</span>
                </label>
              ))}
              {selectedAccountIds.length > 1 && (
                <div className="pt-2">
                  <Switch
                    checked={rotateAccounts}
                    onChange={setRotateAccounts}
                    label="Rotación multi-cuenta"
                    description="Alterna destinos entre las cuentas seleccionadas."
                  />
                </div>
              )}
            </div>

            {selectedDestIds.length > 1 && (
              <div className="pt-2 border-t border-[#1E2A31] space-y-1.5">
                <span className="text-[11px] font-medium text-slate-400">Orden de la cola</span>
                <div className="max-h-28 overflow-y-auto space-y-1">
                  {selectedDestIds.map((id, idx) => {
                    const d = snapshot.destinations.find((x) => x.id === id);
                    if (!d) return null;
                    return (
                      <div
                        key={id}
                        className="flex items-center justify-between text-[11px] bg-[#0B1114] border border-[#1E2A31] rounded px-2 py-1"
                      >
                        <span className="truncate text-slate-300">
                          {idx + 1}. {d.name}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => moveDest(id, -1)}
                            className="text-slate-400 hover:text-white"
                            title="Subir"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveDest(id, 1)}
                            className="text-slate-400 hover:text-white"
                            title="Bajar"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-4 space-y-2">
            <div className="text-xs uppercase tracking-wider font-semibold text-slate-400">
              Vista previa
            </div>
            <div className="text-xs text-slate-200 whitespace-pre-wrap bg-[#0B1114] border border-[#1E2A31] rounded-lg p-3 min-h-[72px]">
              {previewText || 'Tu mensaje aparecerá aquí…'}
            </div>
          </div>

          <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Pausa entre publicaciones (seg)</span>
              <input
                type="number"
                min={5}
                max={600}
                value={delaySeconds}
                onChange={(e) => setDelaySeconds(Number(e.target.value) || 60)}
                className="w-20 bg-[#0B1114] border border-[#1E2A31] rounded px-2 py-1 text-right font-mono"
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Orden aleatorio de destinos</span>
              <Switch checked={shuffleOrder} onChange={setShuffleOrder} />
            </div>
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Pausa aleatoria (±30%)</span>
              <Switch checked={randomDelayJitter} onChange={setRandomDelayJitter} />
            </div>
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Modo prueba (sin publicar)</span>
              <Switch checked={dryRun} onChange={setDryRun} />
            </div>

            {jobState.status === 'running' || jobState.status === 'paused' ? (
              <div className="space-y-2">
                <div className="text-xs text-slate-300">
                  {jobState.currentStep} ({jobState.completed}/{jobState.total})
                </div>
                <div className="flex gap-2">
                  {jobState.status === 'paused' ? (
                    <button
                      type="button"
                      onClick={() => void bridge.jobs.resume()}
                      className="flex-1 inline-flex items-center justify-center gap-1 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Reanudar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void bridge.jobs.pause()}
                      className="flex-1 inline-flex items-center justify-center gap-1 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold"
                    >
                      <Pause className="w-3.5 h-3.5" />
                      Pausar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void bridge.jobs.stop()}
                    className="flex-1 inline-flex items-center justify-center gap-1 py-2 rounded-lg bg-red-500/20 text-red-300 text-xs font-semibold"
                  >
                    <Square className="w-3.5 h-3.5" />
                    Detener
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void handleLaunch()}
                disabled={selectedDestIds.length === 0 || !text.trim()}
                className={`w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg disabled:opacity-40 text-sm font-semibold transition-colors ${
                  dryRun
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                }`}
              >
                <Send className="w-4 h-4" />
                {dryRun ? 'Simular envío (Modo prueba)' : 'Lanzar ahora'}
              </button>
            )}

            {simulationDoneCount !== null && jobState.status === 'idle' && (
              <div className="bg-amber-950/30 border border-amber-500/40 rounded-lg p-3 space-y-2">
                <div className="text-[11px] text-amber-300 font-medium">
                  Versión simulada completada ({simulationDoneCount} destino(s)). No se envió a Facebook.
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDryRun(false);
                    setSimulationDoneCount(null);
                    void handleLaunch(false);
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold"
                >
                  <Send className="w-3.5 h-3.5" />
                  Enviar de verdad ahora
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setScheduleModalOpen(true)}
              className="w-full inline-flex items-center justify-center gap-2 py-2 rounded-lg bg-[#0B1114] hover:bg-slate-800 border border-[#1E2A31] text-slate-200 text-xs font-medium"
            >
              <CalendarClock className="w-3.5 h-3.5" />
              Programar para después
            </button>

            <button
              type="button"
              onClick={handleSaveCampaign}
              className="w-full inline-flex items-center justify-center gap-2 py-2 rounded-lg bg-[#0B1114] hover:bg-slate-800 border border-[#1E2A31] text-slate-200 text-xs font-medium"
            >
              <Save className="w-3.5 h-3.5" />
              Guardar como campaña
            </button>
          </div>
        </div>
      </div>

      {scheduleModalOpen && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 w-full max-w-md space-y-4">
            <h2 className="text-base font-semibold text-white">Programar publicación</h2>
            <div className="flex flex-wrap gap-1.5">
              {[
                {
                  label: 'En 1 hora',
                  getDate: () => new Date(Date.now() + 3_600_000),
                },
                {
                  label: 'Hoy 8 p. m.',
                  getDate: () => {
                    const d = new Date();
                    d.setHours(20, 0, 0, 0);
                    if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
                    return d;
                  },
                },
                {
                  label: 'Mañana 9 a. m.',
                  getDate: () => {
                    const d = new Date();
                    d.setDate(d.getDate() + 1);
                    d.setHours(9, 0, 0, 0);
                    return d;
                  },
                },
                {
                  label: 'Mañana 8 p. m.',
                  getDate: () => {
                    const d = new Date();
                    d.setDate(d.getDate() + 1);
                    d.setHours(20, 0, 0, 0);
                    return d;
                  },
                },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    const d = preset.getDate();
                    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60_000)
                      .toISOString()
                      .slice(0, 16);
                    setScheduleAt(local);
                  }}
                  className="px-2.5 py-1 rounded-md bg-[#0B1114] border border-[#1E2A31] hover:border-emerald-500/50 text-[11px] text-slate-200"
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <input
              type="datetime-local"
              value={scheduleAt}
              onChange={(e) => setScheduleAt(e.target.value)}
              className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-sm text-slate-100"
            />
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={repeatDaily}
                onChange={(e) => setRepeatDaily(e.target.checked)}
                className="accent-emerald-500"
              />
              Repetir cada día a esta misma hora
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setScheduleModalOpen(false)}
                className="px-3 py-2 rounded-lg text-xs text-slate-300 hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmSchedule}
                className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold"
              >
                Guardar programación
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
