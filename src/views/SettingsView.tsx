import React, { useState } from 'react';
import { Stethoscope, BookOpen, X } from 'lucide-react';
import type { AppSnapshot } from '../services/bridge';
import { bridge } from '../services/bridge';
import type { AppSettings, NavTabId } from '../core/types';
import { Switch } from '../components/Switch';
import manualMd from '../../docs/MANUAL_DE_USUARIO.md?raw';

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
  const [diagResults, setDiagResults] = useState<{ label: string; ok: boolean; detail: string }[] | null>(null);
  const [diagRunning, setDiagRunning] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);

  const runDiagnostics = async () => {
    setDiagRunning(true);
    const checks: { label: string; ok: boolean; detail: string }[] = [];
    checks.push({
      label: 'Base de datos local (SQLite)',
      ok: snapshot.accounts.length > 0,
      detail: `${snapshot.accounts.length} cuenta(s), ${snapshot.destinations.length} destino(s), ${snapshot.campaigns.length} campaña(s)`,
    });
    checks.push({
      label: 'Cuentas conectadas',
      ok: snapshot.accounts.some((a) => a.status === 'connected'),
      detail: `${snapshot.accounts.filter((a) => a.status === 'connected').length} activa(s)`,
    });
    if (snapshot.aiConfig.apiKey.trim()) {
      const aiRes = await bridge.ai.test(snapshot.aiConfig);
      checks.push({
        label: `Inteligencia IA (${snapshot.aiConfig.provider})`,
        ok: aiRes.ok,
        detail: aiRes.message,
      });
    } else {
      checks.push({
        label: 'Inteligencia IA',
        ok: false,
        detail: 'API Key no configurada (opcional)',
      });
    }
    setDiagResults(checks);
    setDiagRunning(false);
  };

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

      <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-white">Autodiagnóstico del sistema</div>
            <div className="text-xs text-slate-400">
              Verifica el estado de SQLite, cuentas activas e Inteligencia IA.
            </div>
          </div>
          <button
            type="button"
            disabled={diagRunning}
            onClick={() => void runDiagnostics()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1114] border border-emerald-500/40 text-xs text-emerald-400 font-medium"
          >
            <Stethoscope className="w-3.5 h-3.5" />
            {diagRunning ? 'Verificando…' : 'Ejecutar diagnóstico'}
          </button>
        </div>
        {diagResults && (
          <div className="space-y-2">
            {diagResults.map((c) => (
              <div
                key={c.label}
                className="flex items-center justify-between bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs"
              >
                <span className="text-slate-200 font-medium">{c.label}</span>
                <span className={c.ok ? 'text-emerald-400' : 'text-amber-300'}>
                  {c.detail}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-sm font-semibold text-white">Manual de Usuario</div>
          <div className="text-xs text-slate-400">
            Guía completa de las 12 secciones, switches, agentes y errores comunes.
          </div>
        </div>
        <button
          type="button"
          onClick={() => setManualOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold"
        >
          <BookOpen className="w-4 h-4" />
          Abrir manual
        </button>
      </div>

      {manualOpen && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
          <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#1E2A31] flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <BookOpen className="w-4 h-4 text-emerald-400" />
                Manual de Usuario — FBGrupos
              </div>
              <button
                type="button"
                onClick={() => setManualOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto text-xs text-slate-200 whitespace-pre-wrap leading-relaxed font-sans">
              {manualMd}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
