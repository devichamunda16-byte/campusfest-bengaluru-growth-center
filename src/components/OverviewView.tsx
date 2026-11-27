import { useMemo } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Calendar, MessageSquare, Plus } from 'lucide-react';
import type { DiagnosticAlert, HistoricalDataset, OverallSummary } from '../types/growth';
import { formatInr, formatInrDecimal, pct } from '../utils/analytics';

interface OverviewViewProps {
  summary: OverallSummary;
  historical: HistoricalDataset;
  asOfDate: string;
  onChangeAsOfDate: (date: string) => void;
  isModifiedFromBaseline: boolean;
  onAskCopilot: (prompt: string) => void;
  onQuickCreateTaskFromAlert: (alert: DiagnosticAlert) => void;
  onNavigateToCampaigns: () => void;
}

const KEY_DATES = [
  { date: '2025-04-20', label: 'Full Live / Final (20 Apr 2025)' },
  { date: '2025-04-13', label: 'Event Day 2 End (13 Apr 2025)' },
  { date: '2025-04-12', label: 'Event Day 1 End (12 Apr 2025)' },
  { date: '2025-04-05', label: '1 Week Pre-Fest (05 Apr 2025)' },
  { date: '2025-03-15', label: 'Revised Plan Switch (15 Mar 2025)' },
  { date: '2025-03-14', label: 'Launch Plan Cutoff (14 Mar 2025)' },
  { date: '2025-02-28', label: 'End of February (28 Feb 2025)' },
  { date: '2025-02-15', label: 'Mid-Campaign Check (15 Feb 2025)' },
];

export function OverviewView({
  summary,
  historical,
  asOfDate,
  onChangeAsOfDate,
  isModifiedFromBaseline,
  onAskCopilot,
  onQuickCreateTaskFromAlert,
  onNavigateToCampaigns,
}: OverviewViewProps) {
  const { totals, targets, campaigns, alerts } = summary;

  // Build weekly/bi-daily time series up to selected asOfDate for clean chart rendering
  const velocityData = useMemo(() => {
    const filtered = historical.dailySnapshots.filter(
      (s) => s.date >= '2025-01-20' && s.date <= asOfDate
    );
    return filtered.map((s) => ({
      date: s.date.slice(5), // MM-DD
      fullDate: s.date,
      registrations: s.totals.registrationsExternal,
      confirmed: s.totals.confirmedExternal,
      spendK: Math.round(s.totals.netSpendInr / 100) / 10,
      dayRegs: s.dayRegistrations,
    }));
  }, [historical.dailySnapshots, asOfDate]);

  // Funnel stages
  const funnelStages = useMemo(() => {
    const idTotal = totals.identifiedExternal;
    return [
      {
        stage: 'Identified External Leads',
        count: totals.identifiedExternal,
        goal: targets.identifiedExternalGoal,
        conversionFromPrev: '100.0%',
        note: `${(totals.identifiedExternal - totals.walkInVisitorsExternal).toLocaleString('en-IN')} campaign + ${totals.walkInVisitorsExternal} walk-ins`,
        widthPct: 100,
      },
      {
        stage: 'Completed Registrations',
        count: totals.registrationsExternal,
        goal: targets.registrationGoal,
        conversionFromPrev: `${totals.identifiedToRegPct}% of identified`,
        note: `${totals.registrationGap > 0 ? `${totals.registrationGap} below goal` : 'Target met'}`,
        widthPct: Math.max(8, pct(totals.registrationsExternal, idTotal)),
      },
      {
        stage: 'Confirmed Registrations',
        count: totals.confirmedExternal,
        goal: null,
        conversionFromPrev: `${totals.regToConfirmedPct}% of registered`,
        note: `${totals.cancelledExternal} cancelled · ${totals.waitlistedExternal} waitlisted`,
        widthPct: Math.max(8, pct(totals.confirmedExternal, idTotal)),
      },
      {
        stage: 'Verified External Visitors',
        count: totals.verifiedVisitorsExternal,
        goal: targets.uniqueExternalVisitorsGoal,
        conversionFromPrev: `${totals.confirmedShowUpPct}% confirmed show-up`,
        note: `${totals.registeredVisitorsExternal.toLocaleString('en-IN')} registered + ${totals.walkInVisitorsExternal} walk-ins`,
        widthPct: Math.max(8, pct(totals.verifiedVisitorsExternal, idTotal)),
      },
    ];
  }, [totals, targets]);

  const cacChartData = useMemo(() => {
    const shortNameMap: Record<string, string> = {
      'Campus Ambassadors': 'Ambassadors',
      'College Partnerships': 'College Partners',
      'Student Referrals': 'Referrals',
      'Community Groups': 'Communities',
      'Creator Partners': 'Creators',
      'Organic Search': 'Organic Search',
      'Paid Social': 'Paid Social',
    };
    return [...campaigns]
      .sort((a, b) => (a.cacPerVisitorInr ?? 9999) - (b.cacPerVisitorInr ?? 9999))
      .map((c) => ({
        name: shortNameMap[c.name] ?? c.name.slice(0, 16),
        fullName: c.name,
        cac: c.cacPerVisitorInr ?? 0,
        visitors: c.verifiedVisitorsExternal,
        showUp: c.confirmedShowUpPct,
        verdict: c.thresholdVerdict,
      }));
  }, [campaigns]);

  return (
    <div className="space-y-6">
      {/* Toolbar: Contextual Snapshot Selector + Target Version */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Attendee Growth Performance
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {summary.isHistoricalSnapshot
              ? `Point-in-time historical snapshot as of ${summary.asOfDate} (zero future leakage)`
              : isModifiedFromBaseline
              ? 'Live edited workspace — all metrics recalculated from modified campaign records'
              : 'Deduplicated CampusFest 2025 baseline · External population only (internal, staff & test excluded)'}
            {' · '}
            <span className="font-medium text-slate-700">{summary.targetVersion}</span>
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label
            htmlFor="as-of-date-select"
            className="text-xs font-medium text-slate-600 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Calendar className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            As-of Date
          </label>
          <select
            id="as-of-date-select"
            value={asOfDate}
            onChange={(e) => onChangeAsOfDate(e.target.value)}
            className="h-9 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            {KEY_DATES.map((item) => (
              <option key={item.date} value={item.date}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <section aria-label="Key performance metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Verified External Visitors</p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span
              data-testid="kpi-verified-visitors"
              className="font-mono tabular-nums text-2xl font-semibold text-slate-900"
            >
              {totals.verifiedVisitorsExternal.toLocaleString('en-IN')}
            </span>
            <span className="font-mono tabular-nums text-xs text-slate-500">
              / {targets.uniqueExternalVisitorsGoal.toLocaleString('en-IN')} goal
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full bg-slate-100 rounded-sm overflow-hidden">
            <div
              className={`h-full ${
                totals.visitorAttainmentPct >= 100
                  ? 'bg-emerald-600'
                  : totals.visitorAttainmentPct >= 85
                  ? 'bg-blue-600'
                  : 'bg-amber-600'
              }`}
              style={{ width: `${Math.min(100, totals.visitorAttainmentPct)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
            {totals.visitorAttainmentPct}% attained ·{' '}
            {totals.visitorGap > 0
              ? `${totals.visitorGap.toLocaleString('en-IN')} short`
              : `+${Math.abs(totals.visitorGap).toLocaleString('en-IN')} above`}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">External Registrations</p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span
              data-testid="kpi-registrations"
              className="font-mono tabular-nums text-2xl font-semibold text-slate-900"
            >
              {totals.registrationsExternal.toLocaleString('en-IN')}
            </span>
            <span className="font-mono tabular-nums text-xs text-slate-500">
              / {targets.registrationGoal.toLocaleString('en-IN')} goal
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full bg-slate-100 rounded-sm overflow-hidden">
            <div
              className="h-full bg-slate-800"
              style={{ width: `${Math.min(100, totals.registrationAttainmentPct)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
            {totals.confirmedExternal.toLocaleString('en-IN')} confirmed ({totals.regToConfirmedPct}%) ·{' '}
            {totals.cancelledExternal} cancelled
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Net Marketing Spend</p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span
              data-testid="kpi-net-spend"
              className="font-mono tabular-nums text-2xl font-semibold text-slate-900"
            >
              {formatInr(totals.netSpendInr)}
            </span>
            <span className="font-mono tabular-nums text-xs text-slate-500">
              / {formatInr(targets.marketingBudgetInr)}
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full bg-slate-100 rounded-sm overflow-hidden">
            <div
              className={`h-full ${
                totals.budgetUtilizationPct > 100 ? 'bg-red-600' : 'bg-blue-600'
              }`}
              style={{ width: `${Math.min(100, totals.budgetUtilizationPct)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
            {totals.budgetUtilizationPct}% spent · {formatInr(totals.budgetRemainingInr)} remaining
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Blended CAC & Show-Up</p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span
              data-testid="kpi-blended-cac"
              className="font-mono tabular-nums text-2xl font-semibold text-slate-900"
            >
              {formatInrDecimal(totals.blendedCacInr)}
            </span>
            <span className="font-mono tabular-nums text-xs text-slate-600">
              {totals.confirmedShowUpPct}% show-up
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-slate-500 pt-1.5 border-t border-slate-100">
            <span>Cost / Reg</span>
            <span className="font-mono tabular-nums text-slate-800">
              {formatInrDecimal(totals.blendedCprInr)}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Attributed CAC: {formatInrDecimal(totals.attributedCacInr)} · {totals.optOutsUnique} opt-outs
          </p>
        </div>
      </section>

      {/* Main Analytics Row: Funnel + Daily Velocity Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Growth Funnel */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Complete Attendee Funnel</h2>
              <p className="text-xs text-slate-500">
                External population · Identified → Registered → Confirmed → Verified Gate Entry
              </p>
            </div>
          </div>

          <div className="space-y-4 flex-1">
            {funnelStages.map((step, idx) => (
              <div key={step.stage} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-medium text-slate-800">
                    {idx + 1}. {step.stage}
                  </span>
                  <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                    {step.count.toLocaleString('en-IN')}
                    {step.goal ? (
                      <span className="text-xs font-normal text-slate-400">
                        {' '}
                        / {step.goal.toLocaleString('en-IN')}
                      </span>
                    ) : null}
                  </span>
                </div>
                <div className="h-3 w-full bg-slate-100 rounded-sm overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      idx === 3
                        ? 'bg-blue-600'
                        : idx === 2
                        ? 'bg-slate-700'
                        : idx === 1
                        ? 'bg-slate-600'
                        : 'bg-slate-400'
                    }`}
                    style={{ width: `${Math.min(100, step.widthPct)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-mono tabular-nums">{step.conversionFromPrev}</span>
                  <span>{step.note}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>2-Day Attendance Split (Original)</span>
            <span className="font-mono tabular-nums">
              Day 1: 1,430 · Day 2: 1,345 · Both: 725
            </span>
          </div>
        </section>

        {/* Daily Cumulative Velocity Chart */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Cumulative Registrations vs. Net Spend
              </h2>
              <p className="text-xs text-slate-500">
                Daily historical trajectory up to {asOfDate} · Target revised upward on 15 Mar (vertical marker)
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 shrink-0">
              <span>Registrations (Blue)</span>
              <span>·</span>
              <span>Confirmed (Slate)</span>
              <span>·</span>
              <span>Spend ₹k (Amber)</span>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={velocityData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'JetBrains Mono' }}
                  tickLine={false}
                  axisLine={{ stroke: '#CBD5E1' }}
                  minTickGap={22}
                />
                <YAxis
                  yAxisId="left"
                  tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'JetBrains Mono' }}
                  tickLine={false}
                  axisLine={false}
                  width={44}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'JetBrains Mono' }}
                  tickLine={false}
                  axisLine={false}
                  width={44}
                  tickFormatter={(v) => `₹${v}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#CBD5E1',
                    borderRadius: 6,
                    fontSize: 12,
                    fontFamily: 'JetBrains Mono',
                  }}
                />
                <ReferenceLine
                  x="03-15"
                  yAxisId="left"
                  stroke="#94A3B8"
                  strokeDasharray="4 4"
                  label={{
                    value: 'Target Revised',
                    position: 'insideTopRight',
                    fontSize: 10,
                    fill: '#475569',
                  }}
                />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="registrations"
                  name="External Regs"
                  fill="#DBEAFE"
                  stroke="#1D4ED8"
                  strokeWidth={2}
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="confirmed"
                  name="Confirmed"
                  stroke="#334155"
                  strokeWidth={1.75}
                  dot={false}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="spendK"
                  name="Net Spend (₹k)"
                  stroke="#D97706"
                  strokeWidth={1.75}
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Bottom Row: Channel CAC Benchmark + Diagnostic Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Channel CAC Bar Chart */}
        <section className="xl:col-span-6 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Channel Efficiency: CAC per Verified Visitor
              </h2>
              <p className="text-xs text-slate-500">
                Scale threshold ≤ ₹110 (Green) · Optimize ₹110–₹200 (Amber) · Stop &gt; ₹200 (Red)
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateToCampaigns}
              className="text-xs font-medium text-blue-700 hover:text-blue-900 flex items-center gap-1 whitespace-nowrap"
            >
              Edit Campaigns
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={cacChartData}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 8, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'JetBrains Mono' }}
                  tickFormatter={(v) => `₹${v}`}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={122}
                  tick={{ fontSize: 11, fill: '#334155' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: unknown) => [`₹${Number(value).toFixed(1)}`, 'CAC / Visitor']}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#CBD5E1',
                    borderRadius: 6,
                    fontSize: 12,
                    fontFamily: 'JetBrains Mono',
                  }}
                />
                <ReferenceLine x={110} stroke="#16A34A" strokeDasharray="3 3" />
                <ReferenceLine x={200} stroke="#DC2626" strokeDasharray="3 3" />
                <Bar dataKey="cac" radius={[0, 4, 4, 0]} barSize={20}>
                  {cacChartData.map((entry) => (
                    <Cell
                      key={entry.fullName}
                      fill={
                        entry.verdict === 'stop'
                          ? '#DC2626'
                          : entry.verdict === 'scale'
                          ? '#16A34A'
                          : '#D97706'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Diagnostic Alerts & Decision Triggers */}
        <section className="xl:col-span-6 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Diagnostic Signals & Bottlenecks
              </h2>
              <p className="text-xs text-slate-500">
                Computed live from current campaign metrics and threshold rules
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {alerts.length} active signals
            </span>
          </div>

          {alerts.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-500 py-8">
              All active campaigns are currently within target CAC, show-up, and opt-out thresholds.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {alerts.map((alert) => {
                const labelColor =
                  alert.severity === 'critical'
                    ? 'text-red-700'
                    : alert.severity === 'warning'
                    ? 'text-amber-700'
                    : 'text-emerald-700';
                const severityLabel =
                  alert.severity === 'critical'
                    ? 'Stop Trigger'
                    : alert.severity === 'warning'
                    ? 'Watch / Optimize'
                    : 'Scale Winner';

                return (
                  <div key={alert.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className={`font-semibold ${labelColor}`}>
                        {severityLabel} · {alert.metricValue}
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            onAskCopilot(
                              `Diagnose this alert in detail using current live data and recommend next steps: "${alert.title}"`
                            )
                          }
                          className="text-blue-700 hover:text-blue-900 font-medium inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <MessageSquare className="w-3 h-3" aria-hidden="true" />
                          Investigate
                        </button>
                        <button
                          type="button"
                          onClick={() => onQuickCreateTaskFromAlert(alert)}
                          className="text-slate-600 hover:text-slate-900 font-medium inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <Plus className="w-3 h-3" aria-hidden="true" />
                          Add Task
                        </button>
                      </div>
                    </div>
                    <p className="text-sm font-medium text-slate-900">{alert.title}</p>
                    <p className="text-xs text-slate-600 leading-relaxed">{alert.detail}</p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
