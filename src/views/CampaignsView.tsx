import React, { useMemo, useState } from 'react';
import { Plus, Upload, Download, Copy, Trash2, Send, Pencil } from 'lucide-react';
import type { AppSnapshot } from '../services/bridge';
import { bridge } from '../services/bridge';
import type { Campaign } from '../core/types';

interface CampaignsViewProps {
  snapshot: AppSnapshot;
  onUseCampaign: (c: Campaign) => void;
  onNewCampaign: () => void;
  onRefresh: () => Promise<void>;
}

export const CampaignsView: React.FC<CampaignsViewProps> = ({
  snapshot,
  onUseCampaign,
  onNewCampaign,
  onRefresh,
}) => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(
    () =>
      snapshot.campaigns.filter((c) =>
        c.name.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [snapshot.campaigns, query],
  );

  const handleDuplicate = async (c: Campaign) => {
    const now = Date.now();
    await bridge.data.saveCampaign({
      ...c,
      id: crypto.randomUUID(),
      name: `${c.name} (copia)`,
      createdAt: now,
      updatedAt: now,
    });
    await onRefresh();
  };

  const handleRename = async (c: Campaign) => {
    const nextName = window.prompt('Nuevo nombre de campaña:', c.name);
    if (!nextName?.trim()) return;
    await bridge.data.saveCampaign({ ...c, name: nextName.trim(), updatedAt: Date.now() });
    await onRefresh();
  };

  const handleExportAll = async () => {
    await bridge.files.saveJson(
      'fbgrupos-campanas.json',
      JSON.stringify(snapshot.campaigns, null, 2),
    );
  };

  const handleExportOne = async (c: Campaign) => {
    await bridge.files.saveJson(`${c.name.replace(/\W+/g, '_')}.json`, JSON.stringify(c, null, 2));
  };

  const handleImport = async () => {
    const res = await bridge.files.openJson();
    if (!res.ok || !res.content) return;
    try {
      const parsed = JSON.parse(res.content) as Campaign | Campaign[];
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        if (item.name && item.text !== undefined) {
          await bridge.data.saveCampaign({
            ...item,
            id: crypto.randomUUID(),
            createdAt: Date.now(),
            updatedAt: Date.now(),
          });
        }
      }
      await onRefresh();
    } catch {
      window.alert('El archivo JSON no tiene un formato de campaña válido.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-white">Campañas</h1>
          <p className="text-sm text-slate-400">
            Guarda campañas completas y relánzalas cuando quieras.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleImport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#121A1F] border border-[#1E2A31] text-xs text-slate-200 hover:bg-slate-800"
          >
            <Upload className="w-3.5 h-3.5" />
            Importar
          </button>
          <button
            type="button"
            onClick={handleExportAll}
            disabled={snapshot.campaigns.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#121A1F] border border-[#1E2A31] text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar todas
          </button>
          <button
            type="button"
            onClick={onNewCampaign}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            Nueva campaña
          </button>
        </div>
      </div>

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Buscar campaña…"
        className="w-full max-w-sm bg-[#121A1F] border border-[#1E2A31] rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
      />

      {filtered.length === 0 ? (
        <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-10 text-center space-y-3">
          <p className="text-sm font-medium text-white">Aún no tienes campañas</p>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Redacta una publicación en «Publicar», elige tus destinos y pulsa «Guardar como campaña».
          </p>
          <button
            type="button"
            onClick={onNewCampaign}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            Crear mi primera campaña
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((c) => (
            <div
              key={c.id}
              className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-white">{c.name}</h3>
                  <span className="text-xs text-slate-500">
                    {c.destinationIds.length} destino(s) · pausa {c.delaySeconds}s
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleRename(c)}
                    title="Renombrar"
                    className="p-1.5 rounded hover:bg-slate-800 text-slate-400"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDuplicate(c)}
                    title="Duplicar"
                    className="p-1.5 rounded hover:bg-slate-800 text-slate-400"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportOne(c)}
                    title="Exportar"
                    className="p-1.5 rounded hover:bg-slate-800 text-slate-400"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await bridge.data.deleteCampaign(c.id);
                      await onRefresh();
                    }}
                    title="Eliminar"
                    className="p-1.5 rounded hover:bg-slate-800 text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-300 line-clamp-3 bg-[#0B1114] p-2.5 rounded-lg border border-[#1E2A31]">
                {c.text || 'Sin texto'}
              </p>
              <button
                type="button"
                onClick={() => onUseCampaign(c)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold"
              >
                <Send className="w-3.5 h-3.5" />
                Usar en editor
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
