import React from 'react';
import type { AppSnapshot } from '../services/bridge';
import { bridge } from '../services/bridge';
import type { AppSettings, NavTabId } from '../core/types';

interface SettingsViewProps {
  snapshot: AppSnapshot;
  onNavigate: (tab: NavTabId) => void;
  onRefresh: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  snapshot,
  onNavigate,
  onRefresh,
}) => {
  const s = snapshot.settings;
  const activeAcc = snapshot.accounts.find((a) => a.id === snapshot.activeAccountId);

  const toggle = async (key: keyof Pick<AppSettings, 'showAssistedWindow' | 'celebrateOnComplete' | 'sounds'>) => {
    await bridge.data.saveSettings({ ...s, [key]: !s[key] });
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-white">Ajustes</h1>
        <p className="text-sm text-slate-400">
          Preferencias generales de la aplicación y estado de la cuenta activa.
        </p>
      </div>

      <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-wider text-slate-500">Cuenta activa</div>
          <div className="text-base font-semibold text-white">{activeAcc?.name ?? '—'}</div>
          <div className="text-xs text-slate-400">
            Modo: {activeAcc?.authMode === 'graph_api' ? 'Meta Graph API' : 'Flujo asistido'} · Estado:{' '}
            {activeAcc?.status === 'connected' ? 'Conectada' : 'Sin sesión'}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('accounts')}
          className="px-4 py-2 rounded-lg bg-[#0B1114] border border-[#1E2A31] text-xs text-slate-200 hover:bg-slate-800"
        >
          Administrar cuentas
        </button>
      </div>

      <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl divide-y divide-[#1E2A31]">
        <label className="p-4 flex items-center justify-between gap-4 cursor-pointer">
          <div>
            <div className="text-sm font-medium text-white">Abrir guía visual en flujos asistidos</div>
            <div className="text-xs text-slate-400">
              Muestra la confirmación paso a paso antes de marcar una publicación en grupo como completada.
            </div>
          </div>
          <input
            type="checkbox"
            checked={s.showAssistedWindow}
            onChange={() => toggle('showAssistedWindow')}
            className="w-4 h-4 accent-emerald-500"
          />
        </label>

        <label className="p-4 flex items-center justify-between gap-4 cursor-pointer">
          <div>
            <div className="text-sm font-medium text-white">Notificar al terminar cola</div>
            <div className="text-xs text-slate-400">
              Muestra un aviso visual cuando finaliza una tanda de publicaciones.
            </div>
          </div>
          <input
            type="checkbox"
            checked={s.celebrateOnComplete}
            onChange={() => toggle('celebrateOnComplete')}
            className="w-4 h-4 accent-emerald-500"
          />
        </label>

        <label className="p-4 flex items-center justify-between gap-4 cursor-pointer">
          <div>
            <div className="text-sm font-medium text-white">Sonidos de eventos</div>
            <div className="text-xs text-slate-400">
              Efectos sutiles al completar o detener una tarea.
            </div>
          </div>
          <input
            type="checkbox"
            checked={s.sounds}
            onChange={() => toggle('sounds')}
            className="w-4 h-4 accent-emerald-500"
          />
        </label>
      </div>
    </div>
  );
};
