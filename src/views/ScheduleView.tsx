import React from 'react';
import { Plus, Trash2, CalendarClock } from 'lucide-react';
import type { AppSnapshot } from '../services/bridge';
import { bridge } from '../services/bridge';
import type { NavTabId } from '../core/types';

interface ScheduleViewProps {
  snapshot: AppSnapshot;
  onNavigate: (tab: NavTabId) => void;
  onRefresh: () => Promise<void>;
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  snapshot,
  onNavigate,
  onRefresh,
}) => {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-white">Programador</h1>
          <p className="text-sm text-slate-400">
            Publicaciones que se lanzan automáticamente a la hora elegida mientras la app esté abierta.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('compose')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          Programar nueva
        </button>
      </div>

      {snapshot.scheduledJobs.length === 0 ? (
        <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-10 text-center space-y-2">
          <CalendarClock className="w-8 h-8 text-slate-500 mx-auto" />
          <p className="text-sm font-medium text-white">Nada programado</p>
          <p className="text-xs text-slate-400">
            En «Publicar» pulsa «Programar para después» para crear tu primera publicación programada.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {snapshot.scheduledJobs.map((job) => (
            <div
              key={job.id}
              className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-4 flex items-center justify-between gap-3"
            >
              <div>
                <div className="text-sm font-medium text-white">{job.title}</div>
                <div className="text-xs text-slate-400">
                  {new Date(job.runAt).toLocaleString('es-ES')} ·{' '}
                  {job.repeatDaily ? 'Repite cada día' : 'Una sola vez'} · Estado:{' '}
                  <span className="text-emerald-400">{job.status}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await bridge.data.deleteSchedule(job.id);
                  await onRefresh();
                }}
                className="p-2 rounded-lg hover:bg-slate-800 text-red-400"
                title="Cancelar programación"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
