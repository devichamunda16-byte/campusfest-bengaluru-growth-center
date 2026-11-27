import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bot, Menu, RotateCcw } from 'lucide-react';
import type {
  ActionProposal,
  CampaignRecord,
  CopilotMessage,
  DiagnosticAlert,
  GrowthState,
  HistoricalDataset,
  TargetPlan,
  TaskItem,
} from './types/growth';
import { computeOverallSummary } from './utils/analytics';
import { Sidebar, type NavTab } from './components/Sidebar';
import { OverviewView } from './components/OverviewView';
import { CampaignsView } from './components/CampaignsView';
import { TasksView } from './components/TasksView';
import { StrategyView } from './components/StrategyView';
import { CopilotPanel } from './components/CopilotPanel';

const BREADCRUMB_LABELS: Record<NavTab, string> = {
  overview: 'Overview & Funnel',
  campaigns: 'Campaigns & Budget',
  tasks: 'Execution & Tasks',
  strategy: 'Bengaluru 2026 Strategy',
  copilot: 'AI Growth Analyst',
};

export default function App() {
  const [state, setState] = useState<GrowthState | null>(null);
  const [historical, setHistorical] = useState<HistoricalDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [asOfDate, setAsOfDate] = useState<string>('2025-04-20');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [copilotDrawerOpen, setCopilotDrawerOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const [chatMessages, setChatMessages] = useState<CopilotMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (!res.ok) throw new Error(`Failed to load workspace (${res.status})`);
      const data = (await res.json()) as {
        state: GrowthState;
        historical: HistoricalDataset;
      };
      setState(data.state);
      setHistorical(data.historical);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load workspace');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  const summary = useMemo(() => {
    if (!state || !historical) return null;
    return computeOverallSummary(state, historical, asOfDate);
  }, [state, historical, asOfDate]);

  async function handleUpdateCampaign(id: string, patch: Partial<CampaignRecord>) {
    const res = await fetch(`/api/campaigns/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (!res.ok) throw new Error('Failed to update campaign');
    const data = (await res.json()) as { state: GrowthState };
    setState(data.state);
    // Switch back to full live date so edited numbers are immediately reflected on Overview
    setAsOfDate('2025-04-20');
  }

  async function handleCreateCampaign(input: Partial<CampaignRecord>) {
    const res = await fetch('/api/campaigns', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!res.ok) throw new Error('Failed to create campaign');
    const data = (await res.json()) as { state: GrowthState };
    setState(data.state);
    setAsOfDate('2025-04-20');
  }

  async function handleUpdateTarget(patch: Partial<TargetPlan>) {
    const res = await fetch('/api/targets', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (!res.ok) throw new Error('Failed to update targets');
    const data = (await res.json()) as { state: GrowthState };
    setState(data.state);
    setAsOfDate('2025-04-20');
  }

  async function handleCreateTask(input: Partial<TaskItem>) {
    const res = await fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!res.ok) throw new Error('Failed to create task');
    const data = (await res.json()) as { state: GrowthState };
    setState(data.state);
  }

  async function handleUpdateTask(id: string, patch: Partial<TaskItem>) {
    const res = await fetch(`/api/tasks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (!res.ok) throw new Error('Failed to update task');
    const data = (await res.json()) as { state: GrowthState };
    setState(data.state);
  }

  async function handleDeleteTask(id: string) {
    const res = await fetch(`/api/tasks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error('Failed to delete task');
    const data = (await res.json()) as { state: GrowthState };
    setState(data.state);
  }

  async function handleResetBaseline() {
    setResetting(true);
    try {
      const res = await fetch('/api/reset', { method: 'POST' });
      if (!res.ok) throw new Error('Failed to reset baseline');
      const data = (await res.json()) as { state: GrowthState };
      setState(data.state);
      setAsOfDate('2025-04-20');
    } finally {
      setResetting(false);
    }
  }

  async function handleQuickCreateTaskFromAlert(alert: DiagnosticAlert) {
    await handleCreateTask({
      title: alert.recommendedAction,
      description: `${alert.title}. ${alert.detail}`,
      campaignId: alert.campaignId ?? null,
      ownerName:
        alert.campaignId === 'C02' || alert.campaignId === 'C06'
          ? 'Arjun Verma'
          : alert.campaignId === 'C03' || alert.campaignId === 'C07'
          ? 'Nisha Rao'
          : alert.campaignId === 'C05'
          ? 'Dev Malhotra'
          : 'Meera Iyer',
      deadline: '2025-04-06',
      priority: alert.severity === 'critical' ? 'high' : 'medium',
      actionType:
        alert.severity === 'critical'
          ? 'stop'
          : alert.severity === 'opportunity'
          ? 'scale'
          : 'optimize',
      expectedImpact: alert.metricValue,
      createdBy: 'team',
    });
    setActiveTab('tasks');
  }

  async function handleSendCopilotMessage(text: string) {
    const userMsg: CopilotMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...chatMessages, userMsg];
    setChatMessages(nextHistory);
    setChatLoading(true);

    try {
      const res = await fetch('/api/copilot/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory
            .filter((m) => !m.error)
            .map((m) => ({ role: m.role, content: m.content })),
          contextHint: `Active tab: ${BREADCRUMB_LABELS[activeTab]}, As-of Date filter: ${asOfDate}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Copilot request failed (${res.status})`);
      }

      const assistantMsg: CopilotMessage = {
        id: `msg-a-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        timestamp: new Date().toISOString(),
        toolsUsed: data.toolsUsed ?? [],
        proposals: data.proposals ?? [],
      };
      setChatMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const errMsg: CopilotMessage = {
        id: `msg-e-${Date.now()}`,
        role: 'assistant',
        content:
          err instanceof Error
            ? err.message
            : 'Unable to reach AI Growth Copilot right now.',
        timestamp: new Date().toISOString(),
        error: true,
      };
      setChatMessages((prev) => [...prev, errMsg]);
    } finally {
      setChatLoading(false);
    }
  }

  function handleAskCopilotFromView(prompt: string) {
    if (activeTab !== 'copilot') {
      setCopilotDrawerOpen(true);
    }
    void handleSendCopilotMessage(prompt);
  }

  async function handleApproveProposal(messageId: string, proposal: ActionProposal) {
    const res = await fetch('/api/copilot/execute-proposal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ proposal }),
    });
    if (!res.ok) throw new Error('Failed to execute proposal');
    const data = (await res.json()) as { state: GrowthState };
    setState(data.state);
    setChatMessages((prev) =>
      prev.map((m) =>
        m.id === messageId
          ? {
              ...m,
              proposals: m.proposals?.map((p) =>
                p.id === proposal.id ? { ...p, executed: true } : p
              ),
            }
          : m
      )
    );
  }

  function handleDismissProposal(messageId: string, proposalId: string) {
    setChatMessages((prev) =>
      prev.map((m) =>
        m.id === messageId
          ? {
              ...m,
              proposals: m.proposals?.map((p) =>
                p.id === proposalId ? { ...p, dismissed: true } : p
              ),
            }
          : m
      )
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-4xl space-y-4">
          <div className="h-6 w-56 bg-slate-200 rounded animate-pulse" />
          <div className="grid grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((k) => (
              <div key={k} className="h-28 bg-white border border-slate-200 rounded-lg animate-pulse" />
            ))}
          </div>
          <div className="h-72 bg-white border border-slate-200 rounded-lg animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !state || !historical || !summary) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md bg-white border border-slate-200 rounded-lg p-6 space-y-3">
          <h1 className="text-base font-bold text-slate-900">Workspace Unavailable</h1>
          <p className="text-sm text-slate-600">{error ?? 'Failed to load CampusFest dataset.'}</p>
          <button
            type="button"
            onClick={fetchState}
            className="h-9 px-4 rounded-md bg-slate-900 text-xs font-medium text-white"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const openTaskCount = state.tasks.filter((t) => t.status !== 'done').length;
  const criticalAlertCount = summary.alerts.filter((a) => a.severity === 'critical').length;

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        openTaskCount={openTaskCount}
        criticalAlertCount={criticalAlertCount}
        isModifiedFromBaseline={state.isModifiedFromBaseline}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on left, 1–2 concise actions on right */}
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-md"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-500 hidden sm:inline">CampusFest Bengaluru</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 truncate">
                {BREADCRUMB_LABELS[activeTab]}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {state.isModifiedFromBaseline && (
              <button
                type="button"
                onClick={handleResetBaseline}
                disabled={resetting}
                className="h-9 px-3 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                {resetting ? 'Resetting...' : 'Reset Baseline'}
              </button>
            )}

            {activeTab !== 'copilot' && (
              <button
                type="button"
                onClick={() => setCopilotDrawerOpen((v) => !v)}
                className="h-9 px-4 rounded-md bg-blue-700 text-xs font-medium text-white hover:bg-blue-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Bot className="w-3.5 h-3.5" aria-hidden="true" />
                {copilotDrawerOpen ? 'Hide Copilot' : 'AI Copilot'}
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport + Optional Docked Copilot Drawer */}
        <div className="flex-1 flex min-w-0">
          <main className="flex-1 min-w-0 p-4 lg:p-8 max-w-[1360px] mx-auto w-full">
            {activeTab === 'overview' && (
              <OverviewView
                summary={summary}
                historical={historical}
                asOfDate={asOfDate}
                onChangeAsOfDate={setAsOfDate}
                isModifiedFromBaseline={state.isModifiedFromBaseline}
                onAskCopilot={handleAskCopilotFromView}
                onQuickCreateTaskFromAlert={handleQuickCreateTaskFromAlert}
                onNavigateToCampaigns={() => setActiveTab('campaigns')}
              />
            )}

            {activeTab === 'campaigns' && (
              <CampaignsView
                campaigns={state.campaigns}
                computedCampaigns={summary.campaigns}
                activeTarget={state.activeTarget}
                historical={historical}
                onUpdateCampaign={handleUpdateCampaign}
                onCreateCampaign={handleCreateCampaign}
                onUpdateTarget={handleUpdateTarget}
                onAskCopilot={handleAskCopilotFromView}
              />
            )}

            {activeTab === 'tasks' && (
              <TasksView
                tasks={state.tasks}
                campaigns={state.campaigns}
                onCreateTask={handleCreateTask}
                onUpdateTask={handleUpdateTask}
                onDeleteTask={handleDeleteTask}
                onAskCopilot={handleAskCopilotFromView}
              />
            )}

            {activeTab === 'strategy' && (
              <StrategyView onAskCopilot={handleAskCopilotFromView} />
            )}

            {activeTab === 'copilot' && (
              <CopilotPanel
                mode="fullpage"
                messages={chatMessages}
                loading={chatLoading}
                onSendMessage={handleSendCopilotMessage}
                onApproveProposal={handleApproveProposal}
                onDismissProposal={handleDismissProposal}
                onClearChat={() => setChatMessages([])}
                isModifiedFromBaseline={state.isModifiedFromBaseline}
              />
            )}
          </main>

          {/* Docked Right Copilot Drawer on Desktop / Slide-over on Mobile */}
          {copilotDrawerOpen && activeTab !== 'copilot' && (
            <aside
              aria-label="AI Growth Copilot drawer"
              className="fixed inset-y-0 right-0 z-40 w-full max-w-[400px] lg:static lg:w-[390px] lg:h-[calc(100vh-3.5rem)] lg:sticky lg:top-14 shrink-0 shadow-lg lg:shadow-none"
            >
              <CopilotPanel
                mode="drawer"
                messages={chatMessages}
                loading={chatLoading}
                onSendMessage={handleSendCopilotMessage}
                onApproveProposal={handleApproveProposal}
                onDismissProposal={handleDismissProposal}
                onClearChat={() => setChatMessages([])}
                onCloseDrawer={() => setCopilotDrawerOpen(false)}
                isModifiedFromBaseline={state.isModifiedFromBaseline}
              />
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
