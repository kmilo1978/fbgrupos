import React, { useState } from 'react';
import { Plus, Trash2, Pencil, CheckCircle2, KeyRound, Globe } from 'lucide-react';
import type { AppSnapshot } from '../services/bridge';
import { bridge } from '../services/bridge';
import type { Account, AccountMaturity, MetaPlanType, NavTabId } from '../core/types';
import { computeAccountUsage } from '../core/metaQuotas';

interface AccountsViewProps {
  snapshot: AppSnapshot;
  onNavigate: (tab: NavTabId) => void;
  onRefresh: () => Promise<void>;
}

export const AccountsView: React.FC<AccountsViewProps> = ({
  snapshot,
  onNavigate,
  onRefresh,
}) => {
  const [newName, setNewName] = useState('');
  const [tokenModalAcc, setTokenModalAcc] = useState<Account | null>(null);
  const [tokenInput, setTokenInput] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await bridge.data.saveAccount({
      id: crypto.randomUUID(),
      name: newName.trim(),
      authMode: 'assisted',
      status: 'disconnected',
      createdAt: Date.now(),
    });
    setNewName('');
    await onRefresh();
  };

  const handleConnectGraphApi = async () => {
    if (!tokenModalAcc || !tokenInput.trim()) return;
    setFeedback('Validando token con Meta Graph API…');
    const res = await bridge.meta.fetchPages(tokenInput.trim());
    if (!res.ok) {
      setFeedback(`Error Graph API: ${res.error}`);
      return;
    }
    await bridge.data.saveAccount({
      ...tokenModalAcc,
      authMode: 'graph_api',
      status: 'connected',
      pageAccessToken: tokenInput.trim(),
    });
    for (const p of res.pages) {
      await bridge.data.saveDestination({
        id: `page_${p.id}`,
        accountId: tokenModalAcc.id,
        kind: 'page',
        name: p.name,
        url: `https://www.facebook.com/${p.id}`,
        externalId: p.id,
        selected: false,
        createdAt: Date.now(),
      });
    }
    setTokenModalAcc(null);
    setTokenInput('');
    setFeedback(`Conectada. Se importaron ${res.pages.length} Fanpage(s).`);
    await onRefresh();
  };

  const handleMarkAssistedConnected = async (acc: Account) => {
    const nextStatus = acc.status === 'connected' ? 'disconnected' : 'connected';
    await bridge.data.saveAccount({
      ...acc,
      authMode: 'assisted',
      status: nextStatus,
    });
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-white">Cuentas de Facebook</h1>
          <p className="text-sm text-slate-400">
            Cada cuenta mantiene sus propios grupos, fanpages y modo de conexión (Graph API o flujo asistido).
          </p>
        </div>
        <form onSubmit={handleAddAccount} className="flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nombre para reconocerla (ej. Tienda)"
            className="bg-[#121A1F] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100 w-60"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            Agregar cuenta
          </button>
        </form>
      </div>

      {feedback && (
        <div className="bg-[#121A1F] border border-emerald-500/40 text-emerald-300 text-xs px-4 py-2.5 rounded-lg">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {snapshot.accounts.map((acc) => {
          const accGroups = snapshot.destinations.filter(
            (d) => d.accountId === acc.id && d.kind === 'group',
          );
          const accPages = snapshot.destinations.filter(
            (d) => d.accountId === acc.id && d.kind === 'page',
          );
          const groups = accGroups.length;
          const pages = accPages.length;
          const isActive = snapshot.activeAccountId === acc.id;
          const usage = computeAccountUsage(acc, snapshot.activityLogs);

          return (
            <div
              key={acc.id}
              className={`bg-[#121A1F] border rounded-xl p-4 space-y-4 ${
                isActive ? 'border-emerald-500/60' : 'border-[#1E2A31]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-white">{acc.name}</h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded ${
                        acc.status === 'connected'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {acc.status === 'connected' ? 'Conectada' : 'Sin sesión'}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {acc.authMode === 'graph_api' ? 'Graph API' : 'Asistido'}
                    </span>
                  </div>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={async () => {
                      const next = window.prompt('Renombrar cuenta:', acc.name);
                      if (next?.trim()) {
                        await bridge.data.saveAccount({ ...acc, name: next.trim() });
                        await onRefresh();
                      }
                    }}
                    className="p-1.5 rounded hover:bg-slate-800 text-slate-400"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {snapshot.accounts.length > 1 && (
                    <button
                      type="button"
                      onClick={async () => {
                        await bridge.data.deleteAccount(acc.id);
                        await onRefresh();
                      }}
                      className="p-1.5 rounded hover:bg-slate-800 text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await bridge.data.setActiveAccount(acc.id);
                    await onRefresh();
                    onNavigate('groups');
                  }}
                  className="bg-[#0B1114] hover:border-emerald-500/40 border border-[#1E2A31] rounded-lg p-2.5 text-left transition-colors"
                >
                  <div className="text-[10px] uppercase text-slate-500">Grupos →</div>
                  <div className="text-lg font-semibold text-white">{groups}</div>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await bridge.data.setActiveAccount(acc.id);
                    await onRefresh();
                    onNavigate('pages');
                  }}
                  className="bg-[#0B1114] hover:border-emerald-500/40 border border-[#1E2A31] rounded-lg p-2.5 text-left transition-colors"
                >
                  <div className="text-[10px] uppercase text-slate-500">Fanpages →</div>
                  <div className="text-lg font-semibold text-white">{pages}</div>
                </button>
              </div>

              {accPages.length > 0 && (
                <div className="text-[11px] text-slate-400 bg-[#0B1114] border border-[#1E2A31] rounded-lg px-2.5 py-2 space-y-1">
                  <div className="text-[10px] uppercase text-slate-500">Páginas asociadas</div>
                  <div className="truncate text-slate-200">
                    {accPages.slice(0, 3).map((p) => p.name).join(', ')}
                    {accPages.length > 3 ? ` (+${accPages.length - 3})` : ''}
                  </div>
                </div>
              )}

              <div className="bg-[#0B1114] border border-[#1E2A31] rounded-lg p-3 space-y-2.5 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Enlaces externos (mes)</span>
                  <span
                    className={`font-mono font-semibold ${
                      usage.linkQuotaReached ? 'text-red-400' : 'text-emerald-400'
                    }`}
                  >
                    {usage.monthlyExternalLinks} / {usage.monthlyLinkLimit ?? '∞'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Publicaciones hoy</span>
                  <span
                    className={`font-mono font-semibold ${
                      usage.dailyLimitReached ? 'text-amber-300' : 'text-slate-200'
                    }`}
                  >
                    {usage.dailyPosts} / {usage.dailyPostLimit}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <select
                    value={acc.metaPlan ?? 'free'}
                    onChange={async (e) => {
                      const plan = e.target.value as MetaPlanType;
                      await bridge.data.saveAccount({
                        ...acc,
                        metaPlan: plan,
                        monthlyLinkLimit:
                          plan === 'free' ? 2 : plan === 'custom' ? (acc.monthlyLinkLimit ?? 8) : undefined,
                      });
                      await onRefresh();
                    }}
                    className="bg-[#121A1F] border border-[#1E2A31] rounded px-2 py-1 text-[11px] text-slate-200"
                    title="Plan Meta One / límite mensual de enlaces"
                  >
                    <option value="free">Sin Meta One (2/mes)</option>
                    <option value="custom">Meta One / Custom</option>
                    <option value="unlimited">Ilimitado</option>
                  </select>
                  <select
                    value={acc.maturity ?? 'growing'}
                    onChange={async (e) => {
                      await bridge.data.saveAccount({
                        ...acc,
                        maturity: e.target.value as AccountMaturity,
                      });
                      await onRefresh();
                    }}
                    className="bg-[#121A1F] border border-[#1E2A31] rounded px-2 py-1 text-[11px] text-slate-200"
                    title="Antigüedad de la cuenta"
                  >
                    <option value="new">Nueva (&lt;6m · 15/día)</option>
                    <option value="growing">Media (6-12m · 40/día)</option>
                    <option value="established">Antigua (+1a · 80/día)</option>
                  </select>
                </div>
                {(acc.metaPlan ?? 'free') === 'custom' && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Límite enlaces/mes:</span>
                    <input
                      type="number"
                      min={0}
                      value={acc.monthlyLinkLimit ?? 8}
                      onChange={async (e) => {
                        await bridge.data.saveAccount({
                          ...acc,
                          monthlyLinkLimit: Number(e.target.value) || 0,
                        });
                        await onRefresh();
                      }}
                      className="w-16 bg-[#121A1F] border border-[#1E2A31] rounded px-2 py-0.5 text-right font-mono text-white"
                    />
                  </div>
                )}
                {usage.warning && (
                  <div className="text-[10px] text-amber-300 bg-amber-950/30 border border-amber-500/30 rounded px-2 py-1.5">
                    {usage.warning}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await bridge.fb.openBrowser(acc.id);
                    await onRefresh();
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold"
                >
                  <Globe className="w-3.5 h-3.5" />
                  Entrar a Facebook
                </button>
                <button
                  type="button"
                  onClick={() => handleMarkAssistedConnected(acc)}
                  className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg bg-[#0B1114] border border-[#1E2A31] text-xs text-slate-200"
                  title="Alternar estado asistido"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setTokenModalAcc(acc)}
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-[#0B1114] border border-[#1E2A31] text-xs text-slate-200"
                  title="Conectar con token oficial de Meta Graph API"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  API
                </button>
              </div>

              {!isActive && (
                <button
                  type="button"
                  onClick={async () => {
                    await bridge.data.setActiveAccount(acc.id);
                    await onRefresh();
                  }}
                  className="w-full text-xs text-emerald-400 hover:underline"
                >
                  Establecer como cuenta activa
                </button>
              )}
            </div>
          );
        })}

        <button
          type="button"
          onClick={async () => {
            const name = window.prompt('Nombre para la nueva cuenta (ej. Tienda Moda):');
            if (!name?.trim()) return;
            await bridge.data.saveAccount({
              id: crypto.randomUUID(),
              name: name.trim(),
              authMode: 'assisted',
              status: 'disconnected',
              createdAt: Date.now(),
            });
            await onRefresh();
          }}
          className="border-2 border-dashed border-[#1E2A31] hover:border-emerald-500/50 rounded-xl p-6 flex flex-col items-center justify-center gap-2 text-center transition-colors min-h-[210px]"
        >
          <div className="w-10 h-10 rounded-lg bg-[#121A1F] border border-[#1E2A31] flex items-center justify-center text-slate-300">
            <Plus className="w-5 h-5" />
          </div>
          <div className="text-sm font-medium text-white">Agregar otra cuenta</div>
          <div className="text-xs text-slate-500">Sin límite de cuentas</div>
        </button>
      </div>

      {tokenModalAcc && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 w-full max-w-md space-y-4">
            <h2 className="text-base font-semibold text-white">
              Conectar Graph API — {tokenModalAcc.name}
            </h2>
            <p className="text-xs text-slate-400">
              Pega un User/Page Access Token oficial de Meta Graph API para importar y publicar en tus Fanpages autorizadas.
            </p>
            <input
              type="password"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="EAA..."
              className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100 font-mono"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTokenModalAcc(null)}
                className="px-3 py-2 rounded-lg text-xs text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConnectGraphApi}
                className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold"
              >
                Conectar e importar páginas
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
