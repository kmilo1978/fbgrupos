import React, { useMemo, useState } from 'react';
import { Trash2, Activity, BarChart3 } from 'lucide-react';
import type { AppSnapshot } from '../services/bridge';
import { bridge } from '../services/bridge';
import { analyzePerformanceMetrics } from '../core/agents';

interface ActivityViewProps {
  snapshot: AppSnapshot;
  onRefresh: () => Promise<void>;
}

export const ActivityView: React.FC<ActivityViewProps> = ({ snapshot, onRefresh }) => {
  const [subTab, setSubTab] = useState<'history' | 'logs'>('history');
  const [statusFilter, setStatusFilter] = useState<'all' | 'success' | 'pending_approval' | 'error'>('all');
  const [showAnalyst, setShowAnalyst] = useState(false);

  const report = useMemo(
    () => analyzePerformanceMetrics(snapshot.activityLogs, snapshot.destinations),
    [snapshot.activityLogs, snapshot.destinations],
  );

  const items = useMemo(() => {
    const base =
      subTab === 'history'
        ? snapshot.activityLogs.filter((l) => l.kind === 'publish')
        : snapshot.activityLogs;
    if (statusFilter === 'all') return base;
    return base.filter((l) => l.status === statusFilter);
  }, [snapshot.activityLogs, subTab, statusFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-white">Actividad</h1>
          <p className="text-sm text-slate-400">
            Historial de publicaciones y registro de eventos del sistema.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAnalyst((s) => !s)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium ${
              showAnalyst
                ? 'bg-emerald-500/15 border-emerald-500 text-emerald-400'
                : 'bg-[#121A1F] border-[#1E2A31] text-slate-200'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            Analista IA
          </button>
          <div className="inline-flex rounded-lg bg-[#121A1F] border border-[#1E2A31] p-1">
            <button
              type="button"
              onClick={() => setSubTab('history')}
              className={`px-3 py-1 rounded-md text-xs font-medium ${
                subTab === 'history' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300'
              }`}
            >
              Historial
            </button>
            <button
              type="button"
              onClick={() => setSubTab('logs')}
              className={`px-3 py-1 rounded-md text-xs font-medium ${
                subTab === 'logs' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300'
              }`}
            >
              Registro
            </button>
          </div>
          <button
            type="button"
            disabled={snapshot.activityLogs.length === 0}
            onClick={async () => {
              await bridge.data.clearLogs();
              await onRefresh();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#121A1F] border border-[#1E2A31] text-xs text-slate-300 disabled:opacity-40"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Limpiar
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {[
          { id: 'all', label: 'Todos' },
          { id: 'success', label: 'Publicados' },
          { id: 'pending_approval', label: 'Pendiente de admin' },
          { id: 'error', label: 'Fallidos' },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setStatusFilter(f.id as typeof statusFilter)}
            className={`px-3 py-1 rounded-lg text-xs border transition-colors ${
              statusFilter === f.id
                ? 'bg-emerald-500/15 border-emerald-500 text-emerald-400'
                : 'bg-[#121A1F] border-[#1E2A31] text-slate-400 hover:text-slate-200'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {showAnalyst && (
        <div className="bg-[#121A1F] border border-emerald-500/30 rounded-xl p-5 space-y-4">
          <div className="text-sm font-semibold text-white">
            Agente Analista de Horarios y Nichos ({report.totalLogs} publicaciones analizadas)
          </div>
          <div className="space-y-1.5">
            {report.recommendations.map((rec) => (
              <div key={rec} className="text-xs text-emerald-300 bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2">
                {rec}
              </div>
            ))}
          </div>
          {report.nicheStats.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {report.nicheStats.map((ns) => (
                <div key={ns.niche} className="bg-[#0B1114] border border-[#1E2A31] rounded-lg p-3 text-xs space-y-1">
                  <div className="font-semibold text-white">{ns.niche}</div>
                  <div className="text-slate-400">
                    {ns.successRate}% éxito · {ns.pendingAdmin} pend. · {ns.error} error
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {items.length === 0 ? (
        <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-10 text-center space-y-2">
          <Activity className="w-8 h-8 text-slate-500 mx-auto" />
          <p className="text-sm font-medium text-white">Sin historial</p>
          <p className="text-xs text-slate-400">
            Cuando publiques o ejecutes tareas, cada resultado aparecerá aquí.
          </p>
        </div>
      ) : (
        <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0E1519] text-slate-400 border-b border-[#1E2A31]">
              <tr>
                <th className="px-4 py-2.5">Fecha</th>
                <th className="px-4 py-2.5">Tipo</th>
                <th className="px-4 py-2.5">Destino</th>
                <th className="px-4 py-2.5">Estado</th>
                <th className="px-4 py-2.5">Detalle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2A31]">
              {items.map((l) => (
                <tr key={l.id} className="text-slate-200">
                  <td className="px-4 py-2.5 font-mono text-slate-400 whitespace-nowrap">
                    {new Date(l.createdAt).toLocaleString('es-ES')}
                  </td>
                  <td className="px-4 py-2.5 uppercase text-slate-400">{l.kind}</td>
                  <td className="px-4 py-2.5">{l.destinationName ?? '—'}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`px-2 py-0.5 rounded font-medium ${
                        l.status === 'success'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : l.status === 'pending_approval'
                            ? 'bg-amber-500/15 text-amber-300'
                            : l.status === 'error'
                              ? 'bg-red-500/15 text-red-400'
                              : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {l.status === 'success'
                        ? 'Publicado'
                        : l.status === 'pending_approval'
                          ? 'Pendiente admin'
                          : l.status === 'error'
                            ? 'Fallido'
                            : l.status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-300">{l.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
