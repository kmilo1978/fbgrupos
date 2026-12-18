import React from 'react';
import {
  LayoutDashboard,
  Send,
  Megaphone,
  Users,
  UsersRound,
  Flag,
  CalendarClock,
  TrendingUp,
  Sparkles,
  Library,
  Flame,
  AtSign,
  Cpu,
  Activity,
  Settings,
} from 'lucide-react';
import type { Account, NavTabId } from '../core/types';

interface SidebarProps {
  activeTab: NavTabId;
  onSelectTab: (tab: NavTabId) => void;
  accounts: Account[];
  activeAccountId: string;
  onSelectAccount: (id: string) => void;
}

const MAIN_ITEMS: { id: NavTabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Panel', icon: LayoutDashboard },
  { id: 'compose', label: 'Publicar', icon: Send },
  { id: 'campaigns', label: 'Campañas', icon: Megaphone },
  { id: 'accounts', label: 'Cuentas', icon: Users },
  { id: 'groups', label: 'Grupos', icon: UsersRound },
  { id: 'pages', label: 'Fanpages', icon: Flag },
];

const TOOL_ITEMS: { id: NavTabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'schedule', label: 'Programador', icon: CalendarClock },
  { id: 'growth', label: 'Crecimiento', icon: TrendingUp },
  { id: 'opportunities', label: 'Oportunidades IA', icon: Sparkles },
  { id: 'ad_library', label: 'Anuncios Meta', icon: Library },
  { id: 'trends', label: 'Radar de Trends', icon: Flame },
  { id: 'threads', label: 'Threads', icon: AtSign },
  { id: 'ai', label: 'Inteligencia IA', icon: Cpu },
  { id: 'activity', label: 'Actividad', icon: Activity },
  { id: 'settings', label: 'Ajustes', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  accounts,
  activeAccountId,
  onSelectAccount,
}) => {
  const activeAcc = accounts.find((a) => a.id === activeAccountId) ?? accounts[0];

  const renderBtn = (item: (typeof MAIN_ITEMS)[number]) => {
    const Icon = item.icon;
    const isActive = activeTab === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onSelectTab(item.id)}
        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
          isActive
            ? 'bg-[#121A1F] text-emerald-400 border border-emerald-500/40'
            : 'text-slate-300 hover:bg-[#121A1F] hover:text-white border border-transparent'
        }`}
      >
        <span className="flex items-center gap-2.5">
          <Icon className="w-4 h-4 shrink-0" />
          <span>{item.label}</span>
        </span>
        {item.id === 'accounts' && (
          <span className="text-xs px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
            {accounts.length}
          </span>
        )}
      </button>
    );
  };

  return (
    <aside className="w-60 shrink-0 bg-[#0E1519] border-r border-[#1E2A31] flex flex-col justify-between p-3 select-none">
      <div className="space-y-4">
        <div className="flex items-center gap-2.5 px-2 py-1.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-500 flex items-center justify-center text-slate-950 font-bold">
            <Send className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-semibold text-white leading-tight">FBGrupos</div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Escritorio</div>
          </div>
        </div>

        <nav className="space-y-1">{MAIN_ITEMS.map(renderBtn)}</nav>

        <div className="pt-2 border-t border-[#1E2A31]">
          <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Herramientas
          </div>
          <nav className="space-y-1">{TOOL_ITEMS.map(renderBtn)}</nav>
        </div>
      </div>

      <div className="pt-3 border-t border-[#1E2A31] space-y-2">
        <label className="block text-[11px] uppercase tracking-wider text-slate-500 px-1">
          Cuenta activa
        </label>
        <select
          value={activeAcc?.id ?? ''}
          onChange={(e) => onSelectAccount(e.target.value)}
          className="w-full bg-[#121A1F] border border-[#1E2A31] rounded-lg px-2.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
        >
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} ({a.status === 'connected' ? 'Conectada' : 'Sin sesión'})
            </option>
          ))}
        </select>
      </div>
    </aside>
  );
};
