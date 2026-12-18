import React, { useCallback, useEffect, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { HelpAssistantWidget } from './components/HelpAssistantWidget';
import { DashboardView } from './views/DashboardView';
import { ComposeView } from './views/ComposeView';
import { CampaignsView } from './views/CampaignsView';
import { AccountsView } from './views/AccountsView';
import { DestinationsView } from './views/DestinationsView';
import { ScheduleView } from './views/ScheduleView';
import { GrowthView } from './views/GrowthView';
import { OpportunitiesView } from './views/OpportunitiesView';
import { AdLibraryView } from './views/AdLibraryView';
import { TrendsView } from './views/TrendsView';
import { ThreadsView } from './views/ThreadsView';
import { AiView } from './views/AiView';
import { ActivityView } from './views/ActivityView';
import { SettingsView } from './views/SettingsView';
import { bridge, type AppSnapshot } from './services/bridge';
import type { Campaign, JobState, NavTabId } from './core/types';

export function App() {
  const [activeTab, setActiveTab] = useState<NavTabId>('dashboard');
  const [snapshot, setSnapshot] = useState<AppSnapshot | null>(null);
  const [jobState, setJobState] = useState<JobState>({
    status: 'idle',
    total: 0,
    completed: 0,
    succeeded: 0,
    failed: 0,
    currentStep: '',
    awaitingUserConfirmation: null,
  });
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);
  const [threadsDraftText, setThreadsDraftText] = useState('');
  const [threadsDraftImage, setThreadsDraftImage] = useState('');

  const refresh = useCallback(async () => {
    const [snap, js] = await Promise.all([bridge.data.snapshot(), bridge.jobs.state()]);
    setSnapshot(snap);
    setJobState(js);
  }, []);

  useEffect(() => {
    void refresh();
    const offData = bridge.on('data:changed', () => {
      void refresh();
    });
    const offJobs = bridge.on('jobs:stateChanged', (next) => {
      setJobState(next as JobState);
    });
    return () => {
      offData();
      offJobs();
    };
  }, [refresh]);

  if (!snapshot) {
    return (
      <div className="min-h-screen bg-[#0B1114] text-slate-300 flex items-center justify-center text-sm">
        Cargando espacio de trabajo…
      </div>
    );
  }

  const activeAcc = snapshot.accounts.find((a) => a.id === snapshot.activeAccountId);

  return (
    <div className="min-h-screen h-screen flex bg-[#0B1114] text-slate-100 overflow-hidden">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        accounts={snapshot.accounts}
        activeAccountId={snapshot.activeAccountId}
        onSelectAccount={async (id) => {
          await bridge.data.setActiveAccount(id);
          await refresh();
        }}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-12 shrink-0 border-b border-[#1E2A31] bg-[#0E1519] px-6 flex items-center justify-between text-xs">
          <div className="text-slate-400">
            FBGrupos <span className="mx-1 text-slate-600">&gt;</span>{' '}
            <span className="text-slate-200 capitalize">{activeTab}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-slate-500">Cuenta activa:</span>
            <span className="px-2.5 py-1 rounded bg-[#121A1F] border border-[#1E2A31] text-slate-200">
              {activeAcc?.name ?? 'Principal'}
            </span>
            <span
              className={`px-2 py-1 rounded ${
                activeAcc?.status === 'connected'
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'bg-amber-500/15 text-amber-300'
              }`}
            >
              {activeAcc?.status === 'connected' ? 'Conectada' : 'Sin sesión'}
            </span>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">
          <div key={activeTab} className="max-w-6xl mx-auto view-enter">
            {activeTab === 'dashboard' && (
              <DashboardView snapshot={snapshot} onNavigate={setActiveTab} />
            )}
            {activeTab === 'compose' && (
              <ComposeView
                snapshot={snapshot}
                jobState={jobState}
                initialCampaign={editingCampaign}
                onNavigate={setActiveTab}
                onRefresh={refresh}
              />
            )}
            {activeTab === 'campaigns' && (
              <CampaignsView
                snapshot={snapshot}
                onUseCampaign={(c) => {
                  setEditingCampaign(c);
                  setActiveTab('compose');
                }}
                onNewCampaign={() => {
                  setEditingCampaign(null);
                  setActiveTab('compose');
                }}
                onRefresh={refresh}
              />
            )}
            {activeTab === 'accounts' && (
              <AccountsView
                snapshot={snapshot}
                onNavigate={setActiveTab}
                onRefresh={refresh}
              />
            )}
            {activeTab === 'groups' && (
              <DestinationsView
                kind="group"
                snapshot={snapshot}
                onNavigate={setActiveTab}
                onRefresh={refresh}
              />
            )}
            {activeTab === 'pages' && (
              <DestinationsView
                kind="page"
                snapshot={snapshot}
                onNavigate={setActiveTab}
                onRefresh={refresh}
              />
            )}
            {activeTab === 'schedule' && (
              <ScheduleView
                snapshot={snapshot}
                onNavigate={setActiveTab}
                onRefresh={refresh}
              />
            )}
            {activeTab === 'growth' && (
              <GrowthView snapshot={snapshot} onRefresh={refresh} />
            )}
            {activeTab === 'opportunities' && (
              <OpportunitiesView snapshot={snapshot} onRefresh={refresh} />
            )}
            {activeTab === 'ad_library' && (
              <AdLibraryView
                snapshot={snapshot}
                onRefresh={refresh}
                onUseInCompose={(text) => {
                  const now = Date.now();
                  setEditingCampaign({
                    id: crypto.randomUUID(),
                    name: 'Inspirada en Ad Library',
                    text,
                    link: '',
                    commentText: '',
                    media: [],
                    destinationKind: 'group',
                    destinationIds: [],
                    accountIds: [snapshot.activeAccountId],
                    delaySeconds: 60,
                    parallelAccounts: false,
                    useAi: false,
                    createdAt: now,
                    updatedAt: now,
                  });
                  setActiveTab('compose');
                }}
              />
            )}
            {activeTab === 'trends' && (
              <TrendsView
                snapshot={snapshot}
                onUseInCompose={(text) => {
                  const now = Date.now();
                  setEditingCampaign({
                    id: crypto.randomUUID(),
                    name: 'Desde Radar de Trends',
                    text,
                    link: '',
                    commentText: '',
                    media: [],
                    destinationKind: 'group',
                    destinationIds: [],
                    accountIds: [snapshot.activeAccountId],
                    delaySeconds: 60,
                    parallelAccounts: false,
                    useAi: false,
                    createdAt: now,
                    updatedAt: now,
                  });
                  setActiveTab('compose');
                }}
                onUseInThreads={(text, imageUrl) => {
                  setThreadsDraftText(text);
                  setThreadsDraftImage(imageUrl ?? '');
                  void bridge.clipboard.write(text);
                  setActiveTab('threads');
                }}
              />
            )}
            {activeTab === 'threads' && (
              <ThreadsView
                snapshot={snapshot}
                onRefresh={refresh}
                initialText={threadsDraftText}
                initialImageUrl={threadsDraftImage}
                onClearInitialText={() => {
                  setThreadsDraftText('');
                  setThreadsDraftImage('');
                }}
              />
            )}
            {activeTab === 'ai' && <AiView snapshot={snapshot} onRefresh={refresh} />}
            {activeTab === 'activity' && (
              <ActivityView snapshot={snapshot} onRefresh={refresh} />
            )}
            {activeTab === 'settings' && (
              <SettingsView
                snapshot={snapshot}
                onNavigate={setActiveTab}
                onRefresh={refresh}
              />
            )}
          </div>
        </main>
      </div>

      <HelpAssistantWidget snapshot={snapshot} />
    </div>
  );
}

export default App;
