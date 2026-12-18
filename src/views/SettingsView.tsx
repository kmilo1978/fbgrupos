import React from 'react';
import type { AppSnapshot } from '../services/bridge';
import { bridge } from '../services/bridge';
import type { AppSettings, NavTabId } from '../core/types';
import { Switch } from '../components/Switch';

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
        <div className="p-4">
          <Switch
            checked={s.showAssistedWindow}
            onChange={() => void toggle('showAssistedWindow')}
            label="Abrir guía visual en flujos asistidos"
            description="Muestra la confirmación paso a paso antes de marcar una publicación en grupo como completada."
          />
        </div>
        <div className="p-4">
          <Switch
            checked={s.celebrateOnComplete}
            onChange={() => void toggle('celebrateOnComplete')}
            label="Notificar al terminar cola"
            description="Muestra un aviso visual cuando finaliza una tanda de publicaciones."
          />
        </div>
        <div className="p-4">
          <Switch
            checked={s.sounds}
            onChange={() => void toggle('sounds')}
            label="Sonidos de eventos"
            description="Efectos sutiles al completar o detener una tarea."
          />
        </div>
      </div>
    </div>
  );
};
