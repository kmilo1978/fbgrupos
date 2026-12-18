import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Send, Upload, Square, Play, Search, Globe, Download, Tag, Shuffle } from 'lucide-react';
import type { AppSnapshot } from '../services/bridge';
import { bridge } from '../services/bridge';
import type { DestinationKind, MediaItem, NavTabId } from '../core/types';
import { parseBulkDestinations } from '../core/bulkImport';
import {
  buildRelatedGroupQueries,
  shuffleArray,
  type GroupDiscoveryMode,
} from '../core/relatedGroups';

interface DestinationsViewProps {
  kind: DestinationKind;
  snapshot: AppSnapshot;
  onNavigate: (tab: NavTabId) => void;
  onRefresh: () => Promise<void>;
}

export const DestinationsView: React.FC<DestinationsViewProps> = ({
  kind,
  snapshot,
  onNavigate,
  onRefresh,
}) => {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [niche, setNiche] = useState('');
  const [nicheFilter, setNicheFilter] = useState('all');
  const [memberCount, setMemberCount] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [fbFeedback, setFbFeedback] = useState<string | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [discoveryMode, setDiscoveryMode] = useState<GroupDiscoveryMode>('manual');
  const [relatedTopic, setRelatedTopic] = useState('');
  const [relatedQueries, setRelatedQueries] = useState<string[]>([]);
  const [randomSelectCount, setRandomSelectCount] = useState(10);
  const [autoRunning, setAutoRunning] = useState(false);
  const [scannedGroups, setScannedGroups] = useState<{ name: string; url: string; checked: boolean }[]>([]);
  const [viralCaption, setViralCaption] = useState(snapshot.viralConfig.caption);
  const [viralInterval, setViralInterval] = useState(snapshot.viralConfig.intervalMinutes);
  const [viralImages, setViralImages] = useState<MediaItem[]>(snapshot.viralConfig.images);

  const allForAccount = useMemo(
    () =>
      snapshot.destinations.filter(
        (d) => d.accountId === snapshot.activeAccountId && d.kind === kind,
      ),
    [snapshot.destinations, snapshot.activeAccountId, kind],
  );

  const niches = useMemo(
    () =>
      Array.from(
        new Set(allForAccount.map((d) => (d.niche || '').trim()).filter(Boolean)),
      ).sort(),
    [allForAccount],
  );

  const items = useMemo(
    () =>
      nicheFilter === 'all'
        ? allForAccount
        : allForAccount.filter((d) => (d.niche || '').trim() === nicheFilter),
    [allForAccount, nicheFilter],
  );

  const selectedCount = items.filter((d) => d.selected).length;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    const cleanUrl = url.trim();
    const derivedName = name.trim() || cleanUrl.split('/').filter(Boolean).pop() || 'Destino';
    await bridge.data.saveDestination({
      id: crypto.randomUUID(),
      accountId: snapshot.activeAccountId,
      kind,
      name: derivedName,
      url: cleanUrl,
      niche: niche.trim(),
      memberCount: memberCount ? Number(memberCount) : null,
      postsPerDay: 12,
      selected: true,
      createdAt: Date.now(),
    });
    setName('');
    setUrl('');
    setNiche('');
    setMemberCount('');
    await onRefresh();
  };

  const handleExportCsv = async () => {
    const header = 'Nombre,Nicho,URL,Miembros';
    const rows = items.map(
      (d) =>
        `"${d.name.replace(/"/g, '""')}","${(d.niche || '').replace(/"/g, '""')}","${d.url}",${d.memberCount ?? ''}`,
    );
    await bridge.files.saveJson(
      `fbgrupos-${kind === 'group' ? 'grupos' : 'fanpages'}.csv`,
      [header, ...rows].join('\n'),
    );
  };

  const handleStartViral = async () => {
    const pageIds = items.filter((i) => i.selected).map((i) => i.id);
    if (viralImages.length === 0 || pageIds.length === 0) return;
    await bridge.jobs.startViral({
      images: viralImages,
      caption: viralCaption,
      commentText: '',
      pageIds,
      intervalMinutes: Math.max(1, viralInterval),
    });
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-white">
            {kind === 'group' ? 'Grupos por cuenta' : 'Fanpages por cuenta'}
          </h1>
          <p className="text-sm text-slate-400">
            Administra tus {kind === 'group' ? 'grupos' : 'páginas'} para la cuenta activa.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setBulkOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#121A1F] border border-[#1E2A31] hover:border-emerald-500/40 text-xs text-slate-200"
          >
            <Upload className="w-3.5 h-3.5 text-emerald-400" />
            Importar lista / CSV
          </button>
          {items.length > 0 && (
            <button
              type="button"
              onClick={() => void handleExportCsv()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#121A1F] border border-[#1E2A31] hover:border-slate-600 text-xs text-slate-200"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              Exportar CSV
            </button>
          )}
          {items.length > 0 && (
            <button
              type="button"
              onClick={async () => {
                await bridge.data.clearDestinations(snapshot.activeAccountId, kind);
                await onRefresh();
              }}
              className="px-3 py-2 rounded-lg bg-[#121A1F] border border-[#1E2A31] text-xs text-red-400"
            >
              Vaciar lista
            </button>
          )}
        </div>
      </div>

      <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-white flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-emerald-400" />
            Buscar y capturar directo desde Facebook
          </div>
          {fbFeedback && <span className="text-xs text-emerald-400">{fbFeedback}</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                kind === 'group'
                  ? 'Buscar grupo en Facebook (ej. ventas Medellín)…'
                  : 'Buscar fanpage o página en Facebook…'
              }
              className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg pl-9 pr-3 py-2 text-xs text-slate-100"
            />
          </div>
          <button
            type="button"
            onClick={async () => {
              const q = encodeURIComponent(searchQuery.trim());
              const target = q
                ? kind === 'group'
                  ? `https://www.facebook.com/search/groups/?q=${q}`
                  : `https://www.facebook.com/search/pages/?q=${q}`
                : kind === 'group'
                  ? 'https://www.facebook.com/groups/joins/'
                  : 'https://www.facebook.com/pages/?category=your_pages';
              await bridge.fb.openBrowser(snapshot.activeAccountId, target);
              setFbFeedback('Ventana de Facebook abierta. Navega al destino y pulsa "Capturar página abierta".');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1114] hover:bg-slate-800 border border-[#1E2A31] text-xs text-slate-200"
          >
            <Globe className="w-3.5 h-3.5 text-emerald-400" />
            {searchQuery.trim()
              ? 'Buscar en Facebook'
              : kind === 'group'
                ? 'Mis Grupos en FB'
                : 'Mis Fanpages en FB'}
          </button>
          {kind === 'page' && (
            <button
              type="button"
              onClick={async () => {
                const activeAcc = snapshot.accounts.find((a) => a.id === snapshot.activeAccountId);
                if (!activeAcc?.pageAccessToken) {
                  setFbFeedback('Para importar automático, conecta tu token en Cuentas → API.');
                  return;
                }
                setFbFeedback('Importando Fanpages desde Meta Graph API…');
                const res = await bridge.meta.fetchPages(activeAcc.pageAccessToken);
                if (!res.ok) {
                  setFbFeedback(`Error Graph API: ${res.error}`);
                  return;
                }
                for (const p of res.pages) {
                  await bridge.data.saveDestination({
                    id: `page_${p.id}`,
                    accountId: activeAcc.id,
                    kind: 'page',
                    name: p.name,
                    url: `https://www.facebook.com/${p.id}`,
                    externalId: p.id,
                    selected: false,
                    createdAt: Date.now(),
                  });
                }
                setFbFeedback(`Se importaron ${res.pages.length} Fanpage(s).`);
                await onRefresh();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1114] hover:bg-slate-800 border border-[#1E2A31] text-xs text-slate-200"
            >
              Importar vía API
            </button>
          )}
          <button
            type="button"
            onClick={async () => {
              const res = await bridge.fb.getCurrentDestination(snapshot.activeAccountId);
              if (!res.ok || !res.url) {
                setFbFeedback(res.error ?? 'Abre Facebook primero.');
                return;
              }
              await bridge.data.saveDestination({
                id: crypto.randomUUID(),
                accountId: snapshot.activeAccountId,
                kind,
                name: res.title || (kind === 'group' ? 'Grupo capturado' : 'Fanpage capturada'),
                url: res.url,
                selected: true,
                createdAt: Date.now(),
              });
              setFbFeedback(`Agregado: ${res.title || res.url}`);
              await onRefresh();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            Capturar {kind === 'group' ? 'grupo abierto' : 'página abierta'}
          </button>
        </div>
      </div>

      {kind === 'group' && (
        <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-white">
                Agregar grupos relacionados y aleatoriedad
              </div>
              <div className="text-[11px] text-slate-400">
                Elige modo Manual, Semi-automático (búsquedas guiadas) o Automático (rotación aleatoria + selección al azar).
              </div>
            </div>
            <div className="inline-flex rounded-lg bg-[#0B1114] border border-[#1E2A31] p-1">
              {(
                [
                  { id: 'manual', label: 'Manual' },
                  { id: 'semi', label: 'Semi-automático' },
                  { id: 'auto', label: 'Automático' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDiscoveryMode(m.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                    discoveryMode === m.id ? 'bg-emerald-500 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {discoveryMode === 'manual' && (
            <p className="text-xs text-slate-400">
              Usa el formulario inferior para pegar un enlace, <span className="text-slate-200">Importar lista / CSV</span> o <span className="text-slate-200">Capturar grupo abierto</span>.
            </p>
          )}

          {discoveryMode === 'semi' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={relatedTopic}
                  onChange={(e) => setRelatedTopic(e.target.value)}
                  placeholder="Tema base (ej. bienes raíces, ropa, autos)…"
                  className="flex-1 min-w-[200px] bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100"
                />
                <button
                  type="button"
                  disabled={!relatedTopic.trim()}
                  onClick={() => setRelatedQueries(buildRelatedGroupQueries(relatedTopic, 5))}
                  className="px-3 py-2 rounded-lg bg-[#0B1114] border border-[#1E2A31] text-xs text-emerald-400 disabled:opacity-40"
                >
                  Generar búsquedas relacionadas
                </button>
              </div>
              {relatedQueries.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {relatedQueries.map((rq) => (
                    <button
                      key={rq}
                      type="button"
                      onClick={async () => {
                        await bridge.fb.openBrowser(
                          snapshot.activeAccountId,
                          `https://www.facebook.com/search/groups/?q=${encodeURIComponent(rq)}`,
                        );
                        setFbFeedback(`Abierta búsqueda "${rq}". Usa "Capturar grupo abierto" para guardarlo.`);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#0B1114] border border-[#1E2A31] hover:border-emerald-500/40 text-xs text-slate-200"
                    >
                      🔍 {rq}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {discoveryMode === 'auto' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={relatedTopic}
                  onChange={(e) => setRelatedTopic(e.target.value)}
                  placeholder="Tema para rotación automática…"
                  className="bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100 w-56"
                />
                <button
                  type="button"
                  disabled={autoRunning || !relatedTopic.trim()}
                  onClick={async () => {
                    const queries = buildRelatedGroupQueries(relatedTopic, 3);
                    setRelatedQueries(queries);
                    setAutoRunning(true);
                    for (let i = 0; i < queries.length; i += 1) {
                      const q = queries[i];
                      setFbFeedback(`Modo automático (${i + 1}/${queries.length}): "${q}"`);
                      await bridge.fb.openBrowser(
                        snapshot.activeAccountId,
                        `https://www.facebook.com/search/groups/?q=${encodeURIComponent(q)}`,
                      );
                      if (i < queries.length - 1) {
                        await new Promise((r) => setTimeout(r, 3500));
                      }
                    }
                    setAutoRunning(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500 disabled:opacity-40 text-slate-950 text-xs font-semibold"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  {autoRunning ? 'Rotando…' : 'Rotar búsquedas relacionadas'}
                </button>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, items.length)}
                  value={randomSelectCount}
                  onChange={(e) => setRandomSelectCount(Number(e.target.value) || 1)}
                  className="w-16 bg-[#0B1114] border border-[#1E2A31] rounded-lg px-2 py-2 text-xs text-right font-mono text-white"
                />
                <button
                  type="button"
                  disabled={items.length === 0}
                  onClick={async () => {
                    const pickedIds = new Set(
                      shuffleArray(items)
                        .slice(0, randomSelectCount)
                        .map((x) => x.id),
                    );
                    for (const g of items) {
                      await bridge.data.toggleDestination(g.id, pickedIds.has(g.id));
                    }
                    setFbFeedback(`Seleccionados ${pickedIds.size} grupo(s) al azar.`);
                    await onRefresh();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1114] border border-emerald-500/40 text-xs text-emerald-400 disabled:opacity-40"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Seleccionar al azar
                </button>
              </div>
            </div>
          )}
          {discoveryMode !== 'manual' && (
            <div className="pt-2 border-t border-[#1E2A31] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400">
                  Cuando veas grupos en la ventana de Facebook, escanéalos para agregarlos en lote:
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await bridge.fb.scanVisibleGroups(snapshot.activeAccountId);
                    if (!res.ok) {
                      setFbFeedback(res.error ?? 'No se pudieron escanear grupos.');
                      return;
                    }
                    setScannedGroups(res.items.map((x) => ({ ...x, checked: true })));
                    setFbFeedback(`Se detectaron ${res.items.length} grupo(s) visibles en Facebook.`);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1114] border border-emerald-500/40 text-xs text-emerald-400"
                >
                  <Search className="w-3.5 h-3.5" />
                  Escanear grupos visibles en FB
                </button>
              </div>
              {scannedGroups.length > 0 && (
                <div className="bg-[#0B1114] border border-[#1E2A31] rounded-lg p-3 space-y-2">
                  <div className="max-h-40 overflow-y-auto space-y-1">
                    {scannedGroups.map((sg, idx) => (
                      <label key={sg.url} className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sg.checked}
                          onChange={(e) =>
                            setScannedGroups((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, checked: e.target.checked } : item)),
                            )
                          }
                          className="accent-emerald-500"
                        />
                        <span className="truncate">{sg.name}</span>
                      </label>
                    ))}
                  </div>
                  <div className="flex flex-wrap justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setScannedGroups([])}
                      className="px-2.5 py-1 text-xs text-slate-400"
                    >
                      Limpiar
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const chosen = scannedGroups.filter((g) => g.checked);
                        for (const g of chosen) {
                          await bridge.data.saveDestination({
                            id: crypto.randomUUID(),
                            accountId: snapshot.activeAccountId,
                            kind: 'group',
                            name: g.name,
                            url: g.url,
                            niche: relatedTopic.trim(),
                            selected: true,
                            createdAt: Date.now(),
                          });
                        }
                        setScannedGroups([]);
                        setFbFeedback(`Se agregaron ${chosen.length} grupo(s) a tu lista.`);
                        await onRefresh();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold"
                    >
                      Agregar {scannedGroups.filter((g) => g.checked).length} a Mis Grupos
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <form
        onSubmit={handleAdd}
        className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-4 grid grid-cols-1 md:grid-cols-5 gap-3"
      >
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nombre (opcional)"
          className="bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100"
        />
        <input
          type="text"
          value={niche}
          onChange={(e) => setNiche(e.target.value)}
          placeholder="Nicho (ej. Ventas)"
          className="bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100"
        />
        <input
          type="url"
          required
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder={
            kind === 'group'
              ? 'https://www.facebook.com/groups/...'
              : 'https://www.facebook.com/tu-pagina'
          }
          className="md:col-span-2 bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100"
        />
        <div className="flex gap-2">
          {kind === 'group' && (
            <input
              type="number"
              value={memberCount}
              onChange={(e) => setMemberCount(e.target.value)}
              placeholder="Miembros"
              className="w-20 bg-[#0B1114] border border-[#1E2A31] rounded-lg px-2 py-2 text-xs text-slate-100"
            />
          )}
          <button
            type="submit"
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            Agregar
          </button>
        </div>
      </form>

      {niches.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <Tag className="w-3.5 h-3.5 text-slate-500 mr-1" />
          <button
            type="button"
            onClick={() => setNicheFilter('all')}
            className={`px-2.5 py-1 rounded-lg text-xs border ${
              nicheFilter === 'all'
                ? 'bg-emerald-500/15 border-emerald-500 text-emerald-400'
                : 'bg-[#121A1F] border-[#1E2A31] text-slate-400'
            }`}
          >
            Todos ({allForAccount.length})
          </button>
          {niches.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setNicheFilter(n)}
              className={`px-2.5 py-1 rounded-lg text-xs border ${
                nicheFilter === n
                  ? 'bg-emerald-500/15 border-emerald-500 text-emerald-400'
                  : 'bg-[#121A1F] border-[#1E2A31] text-slate-400'
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-[#121A1F] border border-[#1E2A31] rounded-xl p-4 space-y-2">
          {items.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              No hay {kind === 'group' ? 'grupos' : 'fanpages'} en esta cuenta. Agrega uno por enlace arriba.
            </p>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2.5"
              >
                <label className="flex items-center gap-2.5 cursor-pointer min-w-0 flex-1">
                  <input
                    type="checkbox"
                    checked={item.selected}
                    onChange={async (e) => {
                      await bridge.data.toggleDestination(item.id, e.target.checked);
                      await onRefresh();
                    }}
                    className="accent-emerald-500"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-white truncate">{item.name}</span>
                      {item.niche && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 shrink-0">
                          {item.niche}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">{item.url}</div>
                  </div>
                </label>
                <button
                  type="button"
                  onClick={async () => {
                    await bridge.data.deleteDestination(item.id);
                    await onRefresh();
                  }}
                  className="text-slate-400 hover:text-red-400 p-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="space-y-4">
          <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-4 space-y-3">
            <div className="text-xs uppercase tracking-wider text-slate-400">Seleccionados</div>
            <div className="text-2xl font-semibold text-white">
              {selectedCount} <span className="text-xs font-normal text-slate-500">de {items.length}</span>
            </div>
            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={() => onNavigate('compose')}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-emerald-500 disabled:opacity-40 text-slate-950 text-xs font-semibold"
            >
              <Send className="w-3.5 h-3.5" />
              Publicar en {selectedCount} {kind === 'group' ? 'grupos' : 'páginas'}
            </button>
          </div>
        </div>
      </div>

      {kind === 'page' && (
        <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">Modo viral (24/7)</h2>
              <p className="text-xs text-slate-400">
                Rota tus imágenes entre las páginas seleccionadas cada cierto tiempo.
              </p>
            </div>
            {snapshot.viralConfig.active && (
              <span className="text-xs px-2.5 py-1 rounded bg-emerald-500/15 text-emerald-400">
                Activo (imagen {snapshot.viralConfig.currentImageIndex + 1})
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Imágenes en rotación ({viralImages.length})</span>
                <button
                  type="button"
                  onClick={async () => {
                    const picked = await bridge.files.pickMedia();
                    if (picked.length) setViralImages((prev) => [...prev, ...picked]);
                  }}
                  className="inline-flex items-center gap-1 text-emerald-400 hover:underline"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Agregar
                </button>
              </div>
              <div className="bg-[#0B1114] border border-[#1E2A31] rounded-lg p-3 text-xs text-slate-400 min-h-[72px]">
                {viralImages.length === 0
                  ? 'Sin imágenes seleccionadas.'
                  : viralImages.map((img) => img.name).join(', ')}
              </div>
            </div>
            <div className="space-y-2">
              <label className="block text-xs text-slate-400">Texto que acompaña cada imagen</label>
              <textarea
                rows={3}
                value={viralCaption}
                onChange={(e) => setViralCaption(e.target.value)}
                className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg p-2.5 text-xs text-slate-100"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs text-slate-300">
              Intervalo (minutos):
              <input
                type="number"
                min={1}
                value={viralInterval}
                onChange={(e) => setViralInterval(Number(e.target.value) || 30)}
                className="w-20 bg-[#0B1114] border border-[#1E2A31] rounded px-2 py-1 font-mono"
              />
            </label>
            {snapshot.viralConfig.active ? (
              <button
                type="button"
                onClick={async () => {
                  await bridge.jobs.stopViral();
                  await onRefresh();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-500/20 text-red-300 text-xs font-semibold"
              >
                <Square className="w-3.5 h-3.5" />
                Detener modo viral
              </button>
            ) : (
              <button
                type="button"
                disabled={viralImages.length === 0 || selectedCount === 0}
                onClick={handleStartViral}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 disabled:opacity-40 text-slate-950 text-xs font-semibold"
              >
                <Play className="w-3.5 h-3.5" />
                Iniciar modo viral
              </button>
            )}
          </div>
        </div>
      )}

      {bulkOpen && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 w-full max-w-lg space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">
                Importar lista de {kind === 'group' ? 'grupos' : 'fanpages'}
              </h2>
              <button
                type="button"
                onClick={async () => {
                  const res = await bridge.files.openText();
                  if (res.ok && res.content) {
                    setBulkText(res.content);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1114] border border-[#1E2A31] text-xs text-slate-200"
              >
                <Upload className="w-3.5 h-3.5" />
                Cargar .txt / .csv
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Pega un enlace por línea o usa formato <span className="font-mono">Nombre,URL</span>.
            </p>
            <textarea
              rows={7}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={`https://www.facebook.com/groups/ejemplo1\nVentas Centro,https://www.facebook.com/groups/ejemplo2`}
              className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg p-3 text-xs font-mono text-slate-100"
            />
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>{parseBulkDestinations(bulkText).length} enlace(s) válido(s) detectado(s)</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setBulkOpen(false)}
                  className="px-3 py-2 rounded-lg text-slate-300 hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={parseBulkDestinations(bulkText).length === 0}
                  onClick={async () => {
                    const parsed = parseBulkDestinations(bulkText);
                    for (const entry of parsed) {
                      await bridge.data.saveDestination({
                        id: crypto.randomUUID(),
                        accountId: snapshot.activeAccountId,
                        kind,
                        name: entry.name,
                        url: entry.url,
                        selected: true,
                        createdAt: Date.now(),
                      });
                    }
                    setBulkText('');
                    setBulkOpen(false);
                    setFbFeedback(`Se importaron ${parsed.length} destino(s) correctamente.`);
                    await onRefresh();
                  }}
                  className="px-4 py-2 rounded-lg bg-emerald-500 disabled:opacity-40 text-slate-950 font-semibold"
                >
                  Importar todo
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
