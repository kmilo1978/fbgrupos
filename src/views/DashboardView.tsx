import React from 'react';
import {
  Send,
  CalendarClock,
  CheckCircle2,
  Circle,
  ArrowRight,
  Target,
  UsersRound,
  Flag,
  Users,
  Cpu,
  Zap,
} from 'lucide-react';
import type { AppSnapshot } from '../services/bridge';
import type { NavTabId } from '../core/types';

interface DashboardViewProps {
  snapshot: AppSnapshot;
  onNavigate: (tab: NavTabId) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ snapshot, onNavigate }) => {
  const publishLogs = snapshot.activityLogs.filter((l) => l.kind === 'publish');
  const succeeded = publishLogs.filter((l) => l.status === 'success').length;
  const totalAttempts = publishLogs.filter((l) => l.status === 'success' || l.status === 'error').length;
  const successRate = totalAttempts > 0 ? Math.round((succeeded / totalAttempts) * 100) : 0;

  const groupsCount = snapshot.destinations.filter((d) => d.kind === 'group').length;
  const pagesCount = snapshot.destinations.filter((d) => d.kind === 'page').length;

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayCount = publishLogs.filter(
    (l) => l.status === 'success' && l.createdAt >= todayStart.getTime(),
  ).length;

  // Build 14-day bar counts
  const days = Array.from({ length: 14 }, (_, idx) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - idx));
    d.setHours(0, 0, 0, 0);
    const start = d.getTime();
    const end = start + 86_400_000;
    const count = publishLogs.filter(
      (l) => l.status === 'success' && l.createdAt >= start && l.createdAt < end,
    ).length;
    return {
      label: d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' }),
      count,
    };
  });
  const maxDay = Math.max(1, ...days.map((d) => d.count));

  const hasConnectedAccount = snapshot.accounts.some((a) => a.status === 'connected');
  const hasDestinations = snapshot.destinations.length > 0;
  const hasLaunchedCampaign = succeeded > 0 || snapshot.campaigns.length > 0;
  const hasAiConfigured = Boolean(snapshot.aiConfig.apiKey.trim());
  const pendingSchedules = snapshot.scheduledJobs.filter((j) => j.status === 'pending').length;

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Buenos días.' : hour < 19 ? 'Buenas tardes.' : 'Buenas noches.';

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-br from-[#0F1B17] via-[#121A1F] to-[#121A1F] border border-[#1E2A31] rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors duration-200">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold text-white">
            {greeting} <span className="text-emerald-400">Hagamos que te vean.</span>
          </h1>
          <p className="text-sm text-slate-400 max-w-xl">
            Tu centro de mando local para publicar, programar y medir campañas en grupos y fanpages.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('compose')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 text-sm font-semibold transition-all duration-150"
          >
            <Send className="w-4 h-4" />
            Nueva publicación
          </button>
          <button
            type="button"
            onClick={() => onNavigate('schedule')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B1114] hover:bg-slate-800 active:scale-[0.98] border border-[#1E2A31] text-slate-200 text-sm font-medium transition-all duration-150"
          >
            <CalendarClock className="w-4 h-4" />
            Programador
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Publicaciones exitosas</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-semibold text-white">{succeeded}</div>
          <div className="text-xs text-slate-500">{todayCount} hoy</div>
        </div>

        <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Tasa de éxito</span>
            <Target className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-semibold text-white">{successRate}%</div>
          <div className="text-xs text-slate-500">{totalAttempts} intentos</div>
        </div>

        <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Grupos importados</span>
            <UsersRound className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-semibold text-white">{groupsCount}</div>
          <div className="text-xs text-slate-500">en {snapshot.accounts.length} cuenta(s)</div>
        </div>

        <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Fanpages</span>
            <Flag className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-semibold text-white">{pagesCount}</div>
          <div className="text-xs text-slate-500">
            {snapshot.viralConfig.active ? 'Modo viral activo' : 'Listas para publicar'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs uppercase tracking-wider text-slate-500">Rendimiento</div>
              <h2 className="text-base font-semibold text-white">Publicaciones · últimos 14 días</h2>
            </div>
            <span className="text-xs px-2.5 py-1 rounded bg-[#0B1114] border border-[#1E2A31] text-emerald-400">
              {succeeded} en total
            </span>
          </div>
          <div className="h-36 flex items-end gap-2 pt-2">
            {days.map((d) => (
              <div key={d.label} className="flex-1 flex flex-col items-center gap-1.5">
                <div className="w-full bg-[#0B1114] rounded-t h-24 flex items-end">
                  <div
                    className="w-full bg-emerald-500/80 rounded-t transition-all"
                    style={{ height: `${Math.max(4, Math.round((d.count / maxDay) * 100))}%` }}
                    title={`${d.label}: ${d.count}`}
                  />
                </div>
                <span className="text-[10px] text-slate-500 font-mono">{d.label.slice(0, 5)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 space-y-3">
            <div className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
              Primeros pasos
            </div>
            <button
              type="button"
              onClick={() => onNavigate('accounts')}
              className={`w-full flex items-center justify-between gap-3 p-3 rounded-lg border text-left transition-colors ${
                hasConnectedAccount
                  ? 'bg-[#0B1114] border-[#1E2A31] opacity-75'
                  : 'bg-[#0B1114] border-emerald-500/50 hover:border-emerald-400'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {hasConnectedAccount ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <Circle className="w-4 h-4 text-emerald-400 shrink-0" />
                )}
                <div>
                  <div className="text-xs font-semibold text-white">Conecta tu Facebook</div>
                  <div className="text-[11px] text-slate-400">Agrega una o varias cuentas</div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-emerald-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('groups')}
              className="w-full flex items-center justify-between gap-3 p-3 rounded-lg border border-[#1E2A31] bg-[#0B1114] hover:border-slate-600 text-left transition-colors"
            >
              <div className="flex items-center gap-2.5">
                {hasDestinations ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <Circle className="w-4 h-4 text-slate-500 shrink-0" />
                )}
                <div>
                  <div className="text-xs font-semibold text-white">Importa tus grupos</div>
                  <div className="text-[11px] text-slate-400">Un clic y listo</div>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('compose')}
              className="w-full flex items-center justify-between gap-3 p-3 rounded-lg border border-[#1E2A31] bg-[#0B1114] hover:border-slate-600 text-left transition-colors"
            >
              <div className="flex items-center gap-2.5">
                {hasLaunchedCampaign ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <Circle className="w-4 h-4 text-slate-500 shrink-0" />
                )}
                <div>
                  <div className="text-xs font-semibold text-white">Lanza tu primera campaña</div>
                  <div className="text-[11px] text-slate-400">Redacta y publica</div>
                </div>
              </div>
            </button>
          </div>

          <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 space-y-3">
            <div className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
              Estado del sistema
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-200">
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  Cuentas de Facebook
                </span>
                <span className={hasConnectedAccount ? 'text-emerald-400' : 'text-slate-400'}>
                  • {hasConnectedAccount ? `${snapshot.accounts.filter((a) => a.status === 'connected').length} conectada(s)` : 'Sin conectar'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-200">
                  <Cpu className="w-3.5 h-3.5 text-slate-400" />
                  Inteligencia IA
                </span>
                <span className={hasAiConfigured ? 'text-emerald-400' : 'text-slate-400'}>
                  • {hasAiConfigured ? snapshot.aiConfig.provider : 'Sin configurar'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-200">
                  <Zap className="w-3.5 h-3.5 text-slate-400" />
                  Modo viral
                </span>
                <span className={snapshot.viralConfig.active ? 'text-emerald-400' : 'text-slate-400'}>
                  • {snapshot.viralConfig.active ? 'Activo' : 'Apagado'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-200">
                  <CalendarClock className="w-3.5 h-3.5 text-slate-400" />
                  Programadas
                </span>
                <span className={pendingSchedules > 0 ? 'text-emerald-400' : 'text-slate-400'}>
                  • {pendingSchedules > 0 ? `${pendingSchedules} pendiente(s)` : 'Ninguna'}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Actividad reciente</h2>
              <button
                type="button"
                onClick={() => onNavigate('activity')}
                className="text-xs text-emerald-400 hover:underline"
              >
                Ver todo
              </button>
            </div>
            {snapshot.activityLogs.length === 0 ? (
              <p className="text-sm text-slate-500 py-4 text-center">
                Aún no hay eventos registrados.
              </p>
            ) : (
              <ul className="space-y-2">
                {snapshot.activityLogs.slice(0, 5).map((log) => (
                  <li
                    key={log.id}
                    className="text-xs bg-[#0B1114] border border-[#1E2A31] rounded-lg p-2.5 flex justify-between gap-2"
                  >
                    <span className="text-slate-300 truncate">{log.message}</span>
                    <span
                      className={`shrink-0 font-medium ${
                        log.status === 'success'
                          ? 'text-emerald-400'
                          : log.status === 'error'
                            ? 'text-red-400'
                            : 'text-slate-400'
                      }`}
                    >
                      {log.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
