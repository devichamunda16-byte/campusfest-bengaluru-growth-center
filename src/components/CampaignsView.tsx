import { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  ChevronDown,
  ChevronUp,
  Edit3,
  Plus,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  CampaignDecision,
  CampaignRecord,
  CampaignStatus,
  ComputedCampaignMetrics,
  HistoricalDataset,
  TargetPlan,
} from '../types/growth';
import {
  formatInr,
  formatInrDecimal,
  simulateBudgetReallocation,
} from '../utils/analytics';
import { TEAM_OWNERS } from '../data/bengaluruStrategy';

interface CampaignsViewProps {
  campaigns: CampaignRecord[];
  computedCampaigns: ComputedCampaignMetrics[];
  activeTarget: TargetPlan;
  historical: HistoricalDataset;
  onUpdateCampaign: (id: string, patch: Partial<CampaignRecord>) => Promise<void>;
  onCreateCampaign: (input: Partial<CampaignRecord>) => Promise<void>;
  onUpdateTarget: (patch: Partial<TargetPlan>) => Promise<void>;
  onAskCopilot: (prompt: string) => void;
}

export function CampaignsView({
  campaigns,
  computedCampaigns,
  activeTarget,
  historical,
  onUpdateCampaign,
  onCreateCampaign,
  onUpdateTarget,
  onAskCopilot,
}: CampaignsViewProps) {
  const [search, setSearch] = useState('');
  const [verdictFilter, setVerdictFilter] = useState<'all' | 'scale' | 'optimize' | 'stop'>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showTargetModal, setShowTargetModal] = useState(false);
  const [showHygiene, setShowHygiene] = useState(false);

  // Reallocation quick simulator state
  const [fromId, setFromId] = useState('C02');
  const [toId, setToId] = useState('C05');
  const [shiftAmount, setShiftAmount] = useState(40000);

  // Edit form state
  const editingCampaign = useMemo(
    () => campaigns.find((c) => c.id === editingId) ?? null,
    [campaigns, editingId]
  );

  const [editDraft, setEditDraft] = useState<Partial<CampaignRecord>>({});
  const [saving, setSaving] = useState(false);

  const [newDraft, setNewDraft] = useState({
    name: '',
    channel: 'campus_events',
    ownerName: 'Meera Iyer',
    budgetCapInr: 30000,
    netSpendInr: 15000,
    identifiedExternal: 240,
    registrationsExternal: 200,
    confirmedExternal: 185,
    verifiedVisitorsExternal: 165,
    optOutsUnique: 4,
    decision: 'scale' as CampaignDecision,
  });

  const [targetDraft, setTargetDraft] = useState({
    uniqueExternalVisitorsGoal: activeTarget.uniqueExternalVisitorsGoal,
    registrationGoal: activeTarget.registrationGoal,
    identifiedExternalGoal: activeTarget.identifiedExternalGoal,
    marketingBudgetInr: activeTarget.marketingBudgetInr,
  });

  const filtered = useMemo(() => {
    return computedCampaigns.filter((c) => {
      if (verdictFilter !== 'all' && c.thresholdVerdict !== verdictFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          c.name.toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q) ||
          c.ownerName.toLowerCase().includes(q) ||
          c.channel.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [computedCampaigns, verdictFilter, search]);

  const reallocation = useMemo(
    () => simulateBudgetReallocation(campaigns, fromId, toId, shiftAmount),
    [campaigns, fromId, toId, shiftAmount]
  );

  function openEditor(camp: CampaignRecord) {
    setEditingId(camp.id);
    setEditDraft({
      budgetCapInr: camp.budgetCapInr,
      netSpendInr: camp.netSpendInr,
      identifiedExternal: camp.identifiedExternal,
      registrationsExternal: camp.registrationsExternal,
      confirmedExternal: camp.confirmedExternal,
      cancelledExternal: camp.cancelledExternal,
      verifiedVisitorsExternal: camp.verifiedVisitorsExternal,
      optOutsUnique: camp.optOutsUnique,
      status: camp.status,
      decision: camp.decision,
      ownerName: camp.ownerName,
    });
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingId) return;
    setSaving(true);
    try {
      await onUpdateCampaign(editingId, editDraft);
      setEditingId(null);
    } finally {
      setSaving(false);
    }
  }

  async function handleAddCampaign(e: React.FormEvent) {
    e.preventDefault();
    if (!newDraft.name.trim()) return;
    setSaving(true);
    try {
      await onCreateCampaign({
        ...newDraft,
        status: 'active',
      });
      setShowAddModal(false);
      setNewDraft({
        name: '',
        channel: 'campus_events',
        ownerName: 'Meera Iyer',
        budgetCapInr: 30000,
        netSpendInr: 15000,
        identifiedExternal: 240,
        registrationsExternal: 200,
        confirmedExternal: 185,
        verifiedVisitorsExternal: 165,
        optOutsUnique: 4,
        decision: 'scale',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveTarget(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onUpdateTarget({
        ...targetDraft,
        version: 'Custom Live Plan',
      });
      setShowTargetModal(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Campaigns, Budgets & Scale/Stop Decisions
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Edit any campaign spend, funnel metric, or goal — all dashboard analytics and AI Copilot calculations update immediately.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setTargetDraft({
                uniqueExternalVisitorsGoal: activeTarget.uniqueExternalVisitorsGoal,
                registrationGoal: activeTarget.registrationGoal,
                identifiedExternalGoal: activeTarget.identifiedExternalGoal,
                marketingBudgetInr: activeTarget.marketingBudgetInr,
              });
              setShowTargetModal(true);
            }}
            className="h-9 px-3.5 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            Edit Goals
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="h-9 px-4 rounded-md bg-slate-900 text-xs font-medium text-white hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add Campaign
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md w-fit" role="tablist" aria-label="Filter campaigns by threshold verdict">
          {(['all', 'scale', 'optimize', 'stop'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={verdictFilter === tab}
              onClick={() => setVerdictFilter(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap ${
                verdictFilter === tab
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab === 'all'
                ? `All (${computedCampaigns.length})`
                : tab === 'scale'
                ? 'Scale'
                : tab === 'optimize'
                ? 'Optimize'
                : 'Stop Trigger'}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            aria-label="Search campaigns"
            placeholder="Search campaign or owner..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-9 pl-8 pr-3 rounded-md border border-slate-300 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      {/* High-Density Editable Campaign Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500 whitespace-nowrap">
                <th className="py-3 px-3">Campaign &amp; Owner</th>
                <th className="py-3 px-2 text-right">Net Spend</th>
                <th className="py-3 px-2 text-right">Identified</th>
                <th className="py-3 px-2 text-right">Regs</th>
                <th className="py-3 px-2 text-right">Confirmed</th>
                <th className="py-3 px-2 text-right">Visitors</th>
                <th className="py-3 px-2 text-right">Show-Up</th>
                <th className="py-3 px-2 text-right">CAC</th>
                <th className="py-3 px-2 text-right">Opt-Out</th>
                <th className="py-3 px-2">Signal</th>
                <th className="py-3 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-10 text-center text-sm text-slate-500">
                    No campaigns match your current filter.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => {
                  const rawCamp = campaigns.find((x) => x.id === c.id)!;
                  const verdictColor =
                    c.thresholdVerdict === 'stop'
                      ? 'text-red-700'
                      : c.thresholdVerdict === 'scale'
                      ? 'text-emerald-700'
                      : 'text-amber-700';
                  const verdictLabel =
                    c.thresholdVerdict === 'stop'
                      ? 'Stop'
                      : c.thresholdVerdict === 'scale'
                      ? 'Scale'
                      : 'Optimize';

                  return (
                    <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="text-sm font-medium text-slate-900">
                          {c.name}{' '}
                          <span className="font-mono text-xs text-slate-400">{c.id}</span>
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {c.ownerName} · {c.status}
                        </div>
                      </td>
                      <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        <div className="text-sm">{formatInr(c.netSpendInr)}</div>
                        <div className="text-[11px] text-slate-400">cap {formatInr(c.budgetCapInr)}</div>
                      </td>
                      <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {c.identifiedExternal.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {c.registrationsExternal.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {c.confirmedExternal.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-2 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {c.verifiedVisitorsExternal.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {c.confirmedShowUpPct.toFixed(1)}%
                      </td>
                      <td className="py-3 px-2 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatInrDecimal(c.cacPerVisitorInr)}
                      </td>
                      <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {c.optOutsUnique} ({c.optOutRatePct.toFixed(1)}%)
                      </td>
                      <td className="py-3 px-2">
                        <div className={`text-xs font-semibold ${verdictColor}`}>{verdictLabel}</div>
                        <div className="text-[11px] text-slate-500 max-w-[140px] truncate" title={c.thresholdReason}>
                          {c.thresholdReason}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditor(rawCamp)}
                          aria-label={`Edit ${c.name}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-100"
                        >
                          <Edit3 className="w-3 h-3" aria-hidden="true" />
                          Edit
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Budget Reallocation Decision Simulator */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <ArrowRightLeft className="w-4 h-4 text-blue-700" aria-hidden="true" />
              Budget Reallocation Simulator
            </h2>
            <p className="text-xs text-slate-500">
              Test marginal visitor lift before moving budget between campaigns (linear CAC vs. 20% diminishing-returns discount)
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onAskCopilot(
                `Simulate moving ₹${shiftAmount.toLocaleString('en-IN')} from ${fromId} to ${toId} using live data, check if there are diminishing return risks, and propose an executable task with budget cap changes.`
              )
            }
            className="text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
          >
            Ask Copilot to Propose Reallocation →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-3">
            <label htmlFor="realloc-from" className="block text-xs font-medium text-slate-600 mb-1">
              Cut Spend From
            </label>
            <select
              id="realloc-from"
              value={fromId}
              onChange={(e) => setFromId(e.target.value)}
              className="w-full h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-800"
            >
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.id} · {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="realloc-to" className="block text-xs font-medium text-slate-600 mb-1">
              Reinvest Into
            </label>
            <select
              id="realloc-to"
              value={toId}
              onChange={(e) => setToId(e.target.value)}
              className="w-full h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-800"
            >
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.id} · {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="realloc-amt" className="block text-xs font-medium text-slate-600 mb-1">
              Amount (INR)
            </label>
            <input
              id="realloc-amt"
              type="number"
              min={1000}
              step={5000}
              value={shiftAmount}
              onChange={(e) => setShiftAmount(Math.max(0, Number(e.target.value)))}
              className="w-full h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-mono tabular-nums text-slate-900"
            />
          </div>

          <div className="md:col-span-4">
            {'error' in reallocation ? (
              <p className="text-xs text-amber-700 py-2">{reallocation.error}</p>
            ) : (
              <div className="flex items-center justify-between gap-4 border-t md:border-t-0 md:border-l border-slate-200 pt-3 md:pt-0 md:pl-4">
                <div>
                  <p className="text-xs text-slate-500">Conservative Net Lift</p>
                  <p
                    className={`font-mono tabular-nums text-lg font-semibold ${
                      reallocation.netVisitorLiftConservative >= 0
                        ? 'text-emerald-700'
                        : 'text-red-700'
                    }`}
                  >
                    {reallocation.netVisitorLiftConservative >= 0 ? '+' : ''}
                    {reallocation.netVisitorLiftConservative} visitors
                  </p>
                </div>
                <div className="text-right text-xs text-slate-500 font-mono tabular-nums">
                  <div>Linear: {reallocation.netVisitorLiftLinear >= 0 ? '+' : ''}{reallocation.netVisitorLiftLinear}</div>
                  <div>
                    CAC: ₹{reallocation.fromCacInr} → ₹{reallocation.toCacInr}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Data Hygiene & Deduplication Audit Accordion */}
      <section className="bg-white border border-slate-200 rounded-lg">
        <button
          type="button"
          onClick={() => setShowHygiene((v) => !v)}
          aria-expanded={showHygiene}
          className="w-full flex items-center justify-between px-5 py-3.5 text-left hover:bg-slate-50 transition-colors"
        >
          <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
            Original Attendee Dataset Audit & Data Hygiene Rules
          </span>
          <span className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-mono tabular-nums">
              26 duplicate rows removed · 60 non-external people excluded · 4 vendor credits (-₹6,500)
            </span>
            {showHygiene ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>

        {showHygiene && (
          <div className="px-5 pb-5 pt-2 border-t border-slate-100 space-y-4 text-xs text-slate-600">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <h3 className="font-semibold text-slate-900 mb-1.5">Import Retries Deduplicated</h3>
                <ul className="space-y-1 font-mono tabular-nums">
                  <li>Daily Marketing (activity_id): -{historical.dataHygiene.deduplicatedRowsRemoved.dailyMarketing}</li>
                  <li>Reg. History (history_id): -{historical.dataHygiene.deduplicatedRowsRemoved.registrationHistory}</li>
                  <li>Check-ins (event_id): -{historical.dataHygiene.deduplicatedRowsRemoved.checkIns}</li>
                </ul>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 mb-1.5">Population & Verification Filter</h3>
                <ul className="space-y-1 font-mono tabular-nums">
                  <li>External People: {historical.dataHygiene.populationCounts.external} (in target)</li>
                  <li>Excluded: {historical.dataHygiene.populationCounts.internal} internal · {historical.dataHygiene.populationCounts.staff} staff · {historical.dataHygiene.populationCounts.test} test</li>
                  <li>Check-ins excluded: {historical.dataHygiene.checkInAudit.deniedVerified} denied · {historical.dataHygiene.checkInAudit.pendingUnverified} pending/unverified</li>
                </ul>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 mb-1.5">Net Ledger Vendor Credits</h3>
                <ul className="space-y-1 font-mono tabular-nums">
                  {historical.dataHygiene.vendorCredits.map((vc) => (
                    <li key={vc.activityId}>
                      {vc.campaignId} ({vc.date}): {formatInr(vc.amountInr)}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="pt-3 border-t border-slate-100">
              <h3 className="font-semibold text-slate-900 mb-1">Methodological Caveats (Enforced by AI Copilot)</h3>
              <ul className="list-disc pl-4 space-y-1">
                {historical.dataHygiene.caveats.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>

      {/* Edit Campaign Slide-Over Modal */}
      {editingCampaign && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/35"
          role="dialog"
          aria-modal="true"
          aria-label={`Edit ${editingCampaign.name}`}
        >
          <div className="w-full max-w-md bg-white h-full overflow-y-auto border-l border-slate-200 p-6 flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Edit {editingCampaign.name}
                </h2>
                <p className="text-xs text-slate-500">
                  {editingCampaign.id} · Changes persist and recalculate dashboard + Copilot live
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingId(null)}
                aria-label="Close campaign editor"
                className="p-1.5 text-slate-400 hover:text-slate-900 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="mt-5 space-y-4 flex-1">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-spend" className="block text-xs font-medium text-slate-700 mb-1">
                    Net Spend (INR)
                  </label>
                  <input
                    id="edit-spend"
                    type="number"
                    value={editDraft.netSpendInr ?? 0}
                    onChange={(e) =>
                      setEditDraft((d) => ({ ...d, netSpendInr: Number(e.target.value) }))
                    }
                    className="w-full h-9 px-3 rounded-md border border-slate-300 font-mono tabular-nums text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="edit-cap" className="block text-xs font-medium text-slate-700 mb-1">
                    Budget Cap (INR)
                  </label>
                  <input
                    id="edit-cap"
                    type="number"
                    min={0}
                    value={editDraft.budgetCapInr ?? 0}
                    onChange={(e) =>
                      setEditDraft((d) => ({ ...d, budgetCapInr: Number(e.target.value) }))
                    }
                    className="w-full h-9 px-3 rounded-md border border-slate-300 font-mono tabular-nums text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-identified" className="block text-xs font-medium text-slate-700 mb-1">
                    Identified External
                  </label>
                  <input
                    id="edit-identified"
                    type="number"
                    min={0}
                    value={editDraft.identifiedExternal ?? 0}
                    onChange={(e) =>
                      setEditDraft((d) => ({ ...d, identifiedExternal: Number(e.target.value) }))
                    }
                    className="w-full h-9 px-3 rounded-md border border-slate-300 font-mono tabular-nums text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="edit-regs" className="block text-xs font-medium text-slate-700 mb-1">
                    Registrations
                  </label>
                  <input
                    id="edit-regs"
                    type="number"
                    min={0}
                    value={editDraft.registrationsExternal ?? 0}
                    onChange={(e) =>
                      setEditDraft((d) => ({ ...d, registrationsExternal: Number(e.target.value) }))
                    }
                    className="w-full h-9 px-3 rounded-md border border-slate-300 font-mono tabular-nums text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-confirmed" className="block text-xs font-medium text-slate-700 mb-1">
                    Confirmed
                  </label>
                  <input
                    id="edit-confirmed"
                    type="number"
                    min={0}
                    value={editDraft.confirmedExternal ?? 0}
                    onChange={(e) =>
                      setEditDraft((d) => ({ ...d, confirmedExternal: Number(e.target.value) }))
                    }
                    className="w-full h-9 px-3 rounded-md border border-slate-300 font-mono tabular-nums text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="edit-visitors" className="block text-xs font-medium text-slate-700 mb-1">
                    Verified Visitors
                  </label>
                  <input
                    id="edit-visitors"
                    type="number"
                    min={0}
                    value={editDraft.verifiedVisitorsExternal ?? 0}
                    onChange={(e) =>
                      setEditDraft((d) => ({
                        ...d,
                        verifiedVisitorsExternal: Number(e.target.value),
                      }))
                    }
                    className="w-full h-9 px-3 rounded-md border border-slate-300 font-mono tabular-nums text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-cancelled" className="block text-xs font-medium text-slate-700 mb-1">
                    Cancelled
                  </label>
                  <input
                    id="edit-cancelled"
                    type="number"
                    min={0}
                    value={editDraft.cancelledExternal ?? 0}
                    onChange={(e) =>
                      setEditDraft((d) => ({ ...d, cancelledExternal: Number(e.target.value) }))
                    }
                    className="w-full h-9 px-3 rounded-md border border-slate-300 font-mono tabular-nums text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="edit-optouts" className="block text-xs font-medium text-slate-700 mb-1">
                    Unique Opt-Outs
                  </label>
                  <input
                    id="edit-optouts"
                    type="number"
                    min={0}
                    value={editDraft.optOutsUnique ?? 0}
                    onChange={(e) =>
                      setEditDraft((d) => ({ ...d, optOutsUnique: Number(e.target.value) }))
                    }
                    className="w-full h-9 px-3 rounded-md border border-slate-300 font-mono tabular-nums text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-status" className="block text-xs font-medium text-slate-700 mb-1">
                    Campaign Status
                  </label>
                  <select
                    id="edit-status"
                    value={editDraft.status ?? 'active'}
                    onChange={(e) =>
                      setEditDraft((d) => ({ ...d, status: e.target.value as CampaignStatus }))
                    }
                    className="w-full h-9 px-2.5 rounded-md border border-slate-300 bg-white text-sm"
                  >
                    <option value="active">Active</option>
                    <option value="paused">Paused</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="edit-decision" className="block text-xs font-medium text-slate-700 mb-1">
                    Team Decision
                  </label>
                  <select
                    id="edit-decision"
                    value={editDraft.decision ?? 'optimize'}
                    onChange={(e) =>
                      setEditDraft((d) => ({ ...d, decision: e.target.value as CampaignDecision }))
                    }
                    className="w-full h-9 px-2.5 rounded-md border border-slate-300 bg-white text-sm"
                  >
                    <option value="scale">Scale</option>
                    <option value="optimize">Optimize</option>
                    <option value="hold">Hold</option>
                    <option value="stop">Stop</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="edit-owner" className="block text-xs font-medium text-slate-700 mb-1">
                  Campaign Owner
                </label>
                <select
                  id="edit-owner"
                  value={editDraft.ownerName ?? 'Meera Iyer'}
                  onChange={(e) => setEditDraft((d) => ({ ...d, ownerName: e.target.value }))}
                  className="w-full h-9 px-2.5 rounded-md border border-slate-300 bg-white text-sm"
                >
                  {TEAM_OWNERS.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  className="h-9 px-4 rounded-md border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-9 px-4 rounded-md bg-blue-700 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Campaign Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add New Campaign"
        >
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-900">Add New Growth Campaign</h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Close new campaign modal"
                className="p-1 text-slate-400 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddCampaign} className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="new-camp-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Campaign Name
                </label>
                <input
                  id="new-camp-name"
                  required
                  placeholder="e.g., Bengaluru Metro Shuttle Squads"
                  value={newDraft.name}
                  onChange={(e) => setNewDraft((d) => ({ ...d, name: e.target.value }))}
                  className="w-full h-9 px-3 rounded-md border border-slate-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-camp-channel" className="block text-xs font-medium text-slate-700 mb-1">
                    Channel
                  </label>
                  <input
                    id="new-camp-channel"
                    value={newDraft.channel}
                    onChange={(e) => setNewDraft((d) => ({ ...d, channel: e.target.value }))}
                    className="w-full h-9 px-3 rounded-md border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="new-camp-owner" className="block text-xs font-medium text-slate-700 mb-1">
                    Owner
                  </label>
                  <select
                    id="new-camp-owner"
                    value={newDraft.ownerName}
                    onChange={(e) => setNewDraft((d) => ({ ...d, ownerName: e.target.value }))}
                    className="w-full h-9 px-2.5 rounded-md border border-slate-300 bg-white text-sm"
                  >
                    {TEAM_OWNERS.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-camp-spend" className="block text-xs font-medium text-slate-700 mb-1">
                    Net Spend (INR)
                  </label>
                  <input
                    id="new-camp-spend"
                    type="number"
                    min={0}
                    value={newDraft.netSpendInr}
                    onChange={(e) => setNewDraft((d) => ({ ...d, netSpendInr: Number(e.target.value) }))}
                    className="w-full h-9 px-3 rounded-md border border-slate-300 font-mono text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="new-camp-cap" className="block text-xs font-medium text-slate-700 mb-1">
                    Budget Cap (INR)
                  </label>
                  <input
                    id="new-camp-cap"
                    type="number"
                    min={0}
                    value={newDraft.budgetCapInr}
                    onChange={(e) => setNewDraft((d) => ({ ...d, budgetCapInr: Number(e.target.value) }))}
                    className="w-full h-9 px-3 rounded-md border border-slate-300 font-mono text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="new-camp-regs" className="block text-xs font-medium text-slate-700 mb-1">
                    Regs
                  </label>
                  <input
                    id="new-camp-regs"
                    type="number"
                    min={0}
                    value={newDraft.registrationsExternal}
                    onChange={(e) =>
                      setNewDraft((d) => ({ ...d, registrationsExternal: Number(e.target.value) }))
                    }
                    className="w-full h-9 px-2.5 rounded-md border border-slate-300 font-mono text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="new-camp-conf" className="block text-xs font-medium text-slate-700 mb-1">
                    Confirmed
                  </label>
                  <input
                    id="new-camp-conf"
                    type="number"
                    min={0}
                    value={newDraft.confirmedExternal}
                    onChange={(e) =>
                      setNewDraft((d) => ({ ...d, confirmedExternal: Number(e.target.value) }))
                    }
                    className="w-full h-9 px-2.5 rounded-md border border-slate-300 font-mono text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="new-camp-vis" className="block text-xs font-medium text-slate-700 mb-1">
                    Visitors
                  </label>
                  <input
                    id="new-camp-vis"
                    type="number"
                    min={0}
                    value={newDraft.verifiedVisitorsExternal}
                    onChange={(e) =>
                      setNewDraft((d) => ({
                        ...d,
                        verifiedVisitorsExternal: Number(e.target.value),
                      }))
                    }
                    className="w-full h-9 px-2.5 rounded-md border border-slate-300 font-mono text-sm"
                  />
                </div>
              </div>
              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="h-9 px-4 rounded-md border border-slate-300 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-9 px-4 rounded-md bg-slate-900 text-xs font-medium text-white hover:bg-slate-800"
                >
                  Create Campaign
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Targets Modal */}
      {showTargetModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Festival Goals"
        >
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-900">Edit Active Festival Targets</h2>
              <button
                type="button"
                onClick={() => setShowTargetModal(false)}
                aria-label="Close target editor"
                className="p-1 text-slate-400 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveTarget} className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="goal-visitors" className="block text-xs font-medium text-slate-700 mb-1">
                  Unique External Visitors Goal
                </label>
                <input
                  id="goal-visitors"
                  type="number"
                  min={100}
                  value={targetDraft.uniqueExternalVisitorsGoal}
                  onChange={(e) =>
                    setTargetDraft((d) => ({ ...d, uniqueExternalVisitorsGoal: Number(e.target.value) }))
                  }
                  className="w-full h-9 px-3 rounded-md border border-slate-300 font-mono text-sm"
                />
              </div>
              <div>
                <label htmlFor="goal-regs" className="block text-xs font-medium text-slate-700 mb-1">
                  External Registrations Goal
                </label>
                <input
                  id="goal-regs"
                  type="number"
                  min={100}
                  value={targetDraft.registrationGoal}
                  onChange={(e) =>
                    setTargetDraft((d) => ({ ...d, registrationGoal: Number(e.target.value) }))
                  }
                  className="w-full h-9 px-3 rounded-md border border-slate-300 font-mono text-sm"
                />
              </div>
              <div>
                <label htmlFor="goal-budget" className="block text-xs font-medium text-slate-700 mb-1">
                  Marketing Budget Cap (INR)
                </label>
                <input
                  id="goal-budget"
                  type="number"
                  min={10000}
                  value={targetDraft.marketingBudgetInr}
                  onChange={(e) =>
                    setTargetDraft((d) => ({ ...d, marketingBudgetInr: Number(e.target.value) }))
                  }
                  className="w-full h-9 px-3 rounded-md border border-slate-300 font-mono text-sm"
                />
              </div>
              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowTargetModal(false)}
                  className="h-9 px-4 rounded-md border border-slate-300 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-9 px-4 rounded-md bg-blue-700 text-xs font-medium text-white hover:bg-blue-800"
                >
                  Save Goals
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
