import React, { useMemo, useState } from 'react';
import { Search, UserPlus, UserMinus, ExternalLink, ShieldCheck, Copy, Plus, Trash2 } from 'lucide-react';
import type { AppSnapshot } from '../services/bridge';
import { bridge } from '../services/bridge';
import { buildGroupSearchAssistUrl, filterDestinationsForGrowth } from '../core/metaGraph';
import { Switch } from '../components/Switch';

interface GrowthViewProps {
  snapshot: AppSnapshot;
  onRefresh: () => Promise<void>;
}

export const GrowthView: React.FC<GrowthViewProps> = ({ snapshot, onRefresh }) => {
  const [topic, setTopic] = useState('');
  const [maxCount, setMaxCount] = useState(20);
  const [delaySeconds, setDelaySeconds] = useState(30);
  const [minMembers, setMinMembers] = useState(0);
  const [maxMembers, setMaxMembers] = useState(0);
  const [activeOnly, setActiveOnly] = useState(false);
  const [safeMode, setSafeMode] = useState(true);
  const [tplTitle, setTplTitle] = useState('');
  const [tplAnswer, setTplAnswer] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleToggleSafeMode = (enabled: boolean) => {
    setSafeMode(enabled);
    if (enabled) {
      setMaxCount((c) => Math.min(c, 25));
      setDelaySeconds((d) => Math.max(d, 45));
    }
  };

  const leaveCandidates = useMemo(
    () =>
      filterDestinationsForGrowth(
        snapshot.destinations.filter((d) => d.accountId === snapshot.activeAccountId),
        { topic, maxCount, delaySeconds, minMembers, maxMembers, activeOnly },
      ),
    [snapshot.destinations, snapshot.activeAccountId, topic, maxCount, delaySeconds, minMembers, maxMembers, activeOnly],
  );

  const handleOpenSearch = async () => {
    if (!topic.trim()) return;
    const url = buildGroupSearchAssistUrl(topic);
    await bridge.shell.openExternal(url);
    await bridge.data.appendLog({
      id: crypto.randomUUID(),
      kind: 'growth',
      status: 'info',
      message: `Búsqueda asistida abierta para "${topic.trim()}" (máx ${maxCount}, pausa ${delaySeconds}s).`,
      createdAt: Date.now(),
    });
    await onRefresh();
  };

  const handleLeaveSelected = async (id: string, name: string, url: string) => {
    await bridge.shell.openExternal(url);
    await bridge.data.deleteDestination(id);
    await bridge.data.appendLog({
      id: crypto.randomUUID(),
      kind: 'growth',
      status: 'info',
      destinationName: name,
      message: `Abandono asistido abierto y grupo retirado de la lista local: ${name}.`,
      createdAt: Date.now(),
    });
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white">Crecimiento</h1>
        <p className="text-sm text-slate-400">
          Descubre nuevos grupos por tema con filtros o limpia tu lista en tandas controladas (flujo asistido).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <UserPlus className="w-4 h-4 text-emerald-400" />
            Unirse a grupos (asistido)
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Tema: ventas, marketing, bienes raíces, emprendedores…"
              className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg pl-9 pr-3 py-2 text-sm text-slate-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Miembros (mínimo)</label>
              <input
                type="number"
                min={0}
                value={minMembers || ''}
                onChange={(e) => setMinMembers(Number(e.target.value) || 0)}
                placeholder="Ej. 5000"
                className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Miembros (máximo)</label>
              <input
                type="number"
                min={0}
                value={maxMembers || ''}
                onChange={(e) => setMaxMembers(Number(e.target.value) || 0)}
                placeholder="Sin límite"
                className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100"
              />
            </div>
          </div>

          <div className="pt-1 border-t border-[#1E2A31]">
            <Switch
              checked={activeOnly}
              onChange={setActiveOnly}
              label="Solo grupos activos"
              description="Que tengan al menos 10 publicaciones al día."
            />
          </div>

          <button
            type="button"
            disabled={!topic.trim()}
            onClick={handleOpenSearch}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-emerald-500 disabled:opacity-40 text-slate-950 text-xs font-semibold"
          >
            <ExternalLink className="w-4 h-4" />
            Buscar grupos en Facebook
          </button>
        </div>

        <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 space-y-4">
          <div className="pb-3 border-b border-[#1E2A31]">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400 mb-2">
              <ShieldCheck className="w-4 h-4" />
              Protección de cuenta
            </div>
            <Switch
              checked={safeMode}
              onChange={handleToggleSafeMode}
              label="Modo seguro"
              description="Limita a máx. 25 grupos y pausa mínima de 45s."
            />
          </div>
          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1">
              <span>Cantidad máxima</span>
              <span className="font-mono">{maxCount} grupos</span>
            </div>
            <input
              type="range"
              min={5}
              max={safeMode ? 25 : 100}
              value={maxCount}
              onChange={(e) => setMaxCount(Number(e.target.value))}
              className="w-full accent-emerald-500"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1">
              <span>Pausa entre acciones</span>
              <span className="font-mono">{delaySeconds} seg</span>
            </div>
            <input
              type="range"
              min={safeMode ? 45 : 10}
              max={180}
              value={delaySeconds}
              onChange={(e) => setDelaySeconds(Number(e.target.value))}
              className="w-full accent-emerald-500"
            />
          </div>
          <p className="text-xs text-slate-500">
            {safeMode
              ? 'Modo seguro activo: ritmo conservador para cuidar tu cuenta.'
              : 'Modo manual: tú controlas el límite y la pausa.'}
          </p>
        </div>
      </div>

      <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <UserMinus className="w-4 h-4 text-red-400" />
          Salir de grupos ({leaveCandidates.length} coinciden con filtros)
        </div>
        {leaveCandidates.length === 0 ? (
          <p className="text-xs text-slate-500">No hay grupos en la lista actual que coincidan.</p>
        ) : (
          <div className="space-y-2 max-h-56 overflow-y-auto">
            {leaveCandidates.map((g) => (
              <div
                key={g.id}
                className="flex items-center justify-between bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs"
              >
                <span className="text-slate-200 truncate">{g.name}</span>
                <button
                  type="button"
                  onClick={() => handleLeaveSelected(g.id, g.name, g.url)}
                  className="px-2.5 py-1 rounded bg-red-500/15 text-red-300 hover:bg-red-500/25"
                >
                  Abrir y quitar
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 space-y-4">
        <div>
          <div className="text-sm font-semibold text-white">Plantillas de respuestas de ingreso</div>
          <p className="text-xs text-slate-400">
            Guarda respuestas frecuentes para preguntas de admisión en grupos y cópialas en 1 clic.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <input
            type="text"
            value={tplTitle}
            onChange={(e) => setTplTitle(e.target.value)}
            placeholder="Título (ej. Venta local)"
            className="bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100"
          />
          <input
            type="text"
            value={tplAnswer}
            onChange={(e) => setTplAnswer(e.target.value)}
            placeholder="Respuesta (ej. Hola, comparto ofertas y contenido útil del sector.)"
            className="md:col-span-2 bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100"
          />
        </div>
        <button
          type="button"
          disabled={!tplTitle.trim() || !tplAnswer.trim()}
          onClick={async () => {
            const next = [
              ...(snapshot.joinTemplates ?? []),
              { id: crypto.randomUUID(), title: tplTitle.trim(), answer: tplAnswer.trim() },
            ];
            await bridge.data.saveJoinTemplates(next);
            setTplTitle('');
            setTplAnswer('');
            await onRefresh();
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 disabled:opacity-40 text-slate-950 text-xs font-semibold"
        >
          <Plus className="w-3.5 h-3.5" />
          Guardar plantilla
        </button>

        {(snapshot.joinTemplates ?? []).length > 0 && (
          <div className="space-y-2">
            {snapshot.joinTemplates.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-3 bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-medium text-white">{t.title}</div>
                  <div className="text-slate-400 truncate">{t.answer}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      await bridge.clipboard.write(t.answer);
                      setCopiedId(t.id);
                      setTimeout(() => setCopiedId(null), 1500);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#121A1F] border border-[#1E2A31] text-emerald-400"
                  >
                    <Copy className="w-3 h-3" />
                    {copiedId === t.id ? 'Copiado' : 'Copiar'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const next = snapshot.joinTemplates.filter((x) => x.id !== t.id);
                      await bridge.data.saveJoinTemplates(next);
                      await onRefresh();
                    }}
                    className="p-1 text-slate-400 hover:text-red-400"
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
  );
};
