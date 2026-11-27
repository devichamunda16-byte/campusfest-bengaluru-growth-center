import { useMemo, useState } from 'react';
import { Download, ExternalLink, MapPin, Printer } from 'lucide-react';
import type { BengaluruSimulationParams } from '../types/growth';
import {
  BENGALURU_CITY_THESIS,
  BENGALURU_RANKED_BETS,
  BENGALURU_SCENARIOS,
} from '../data/bengaluruStrategy';
import {
  computeBengaluruProjection,
  formatInr,
  formatInrDecimal,
} from '../utils/analytics';

interface StrategyViewProps {
  onAskCopilot: (prompt: string) => void;
}

export function StrategyView({ onAskCopilot }: StrategyViewProps) {
  const [subTab, setSubTab] = useState<'slide1' | 'slide2' | 'slide3'>('slide1');
  const [params, setParams] = useState<BengaluruSimulationParams>(BENGALURU_SCENARIOS.base);

  const projection = useMemo(() => computeBengaluruProjection(params), [params]);

  function selectPreset(preset: 'base' | 'stretch') {
    setParams(BENGALURU_SCENARIOS[preset]);
  }

  function updateParam<K extends keyof BengaluruSimulationParams>(
    key: K,
    value: BengaluruSimulationParams[K]
  ) {
    setParams((prev) => ({
      ...prev,
      scenarioName: 'Custom',
      [key]: value,
    }));
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Bengaluru Attendee Growth Strategy (Part 1 Interactive Model)
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Challenge A · Tier 1 City Justification, Quantitative Base vs. Stretch Funnel, 5 Ranked Bets, and Scale/Change/Stop Rules.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 no-print">
          <a
            href="/strategy-deck"
            target="_blank"
            rel="noreferrer"
            className="h-9 px-3.5 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            Preview Slide Deck
          </a>
          <a
            href="/api/strategy-pdf"
            download="Ritesh_Maurya_RISA_Growth_APM_Strategy.pdf"
            className="h-9 px-3.5 rounded-md bg-slate-900 text-xs font-medium text-white hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Download 3-Slide PDF
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="h-9 px-3.5 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            Print Brief
          </button>
        </div>
      </div>

      {/* Sub-navigation matching the 3 Strategy Slides */}
      <div
        className="flex items-center gap-1 p-1 bg-slate-100 rounded-md w-fit overflow-x-auto no-print"
        role="tablist"
        aria-label="Strategy slides"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'slide1'}
          onClick={() => setSubTab('slide1')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap ${
            subTab === 'slide1'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          01. Targets & Funnel Model
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'slide2'}
          onClick={() => setSubTab('slide2')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap ${
            subTab === 'slide2'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          02. Five Ranked Bets
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'slide3'}
          onClick={() => setSubTab('slide3')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap ${
            subTab === 'slide3'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          03. Thresholds & Adaptation
        </button>
      </div>

      {/* SLIDE 1: City Justification + Interactive Base vs Stretch Quantitative Funnel */}
      {subTab === 'slide1' && (
        <div className="space-y-6">
          {/* Why Bengaluru */}
          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
                <h2 className="text-base font-semibold text-slate-900">
                  Why Bengaluru (Tier 1 City Choice)
                </h2>
              </div>
              <span className="text-xs font-mono text-slate-600">
                {BENGALURU_CITY_THESIS.addressableStudents}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-1">
              {BENGALURU_CITY_THESIS.targetClusters.map((cluster) => (
                <div key={cluster.cluster} className="pt-3 border-t border-slate-100 space-y-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">{cluster.cluster}</h3>
                    <span className="font-mono text-xs text-blue-700">{cluster.estPool}</span>
                  </div>
                  <p className="text-xs text-slate-600">{cluster.colleges}</p>
                  <p className="text-xs text-slate-500">{cluster.transit}</p>
                </div>
              ))}
            </div>

            <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2 pt-3 border-t border-slate-100 text-xs text-slate-700 list-disc pl-4">
              {BENGALURU_CITY_THESIS.justificationPoints.map((pt) => (
                <li key={pt}>{pt}</li>
              ))}
            </ul>
          </section>

          {/* Interactive Base vs Stretch Quantitative Model */}
          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Interactive Quantitative Funnel Simulator
                </h2>
                <p className="text-xs text-slate-500">
                  Calibrated directly on CampusFest 2025 unit costs (₹58/lead high-trust vs. ₹98/lead paid) with a 5,500 unique 2-day venue capacity cap.
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md w-fit">
                <button
                  type="button"
                  onClick={() => selectPreset('base')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap ${
                    params.scenarioName === 'Base Case'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Base Case (₹3.5L)
                </button>
                <button
                  type="button"
                  onClick={() => selectPreset('stretch')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap ${
                    params.scenarioName === 'Stretch Target'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Stretch Target (₹4.2L)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Sliders */}
              <div className="lg:col-span-5 space-y-4">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <label htmlFor="sim-budget" className="font-medium text-slate-700">
                      Total Marketing Budget
                    </label>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {formatInr(params.totalBudgetInr)}
                    </span>
                  </div>
                  <input
                    id="sim-budget"
                    type="range"
                    min={200000}
                    max={600000}
                    step={10000}
                    value={params.totalBudgetInr}
                    onChange={(e) => updateParam('totalBudgetInr', Number(e.target.value))}
                    className="w-full accent-blue-700"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <label htmlFor="sim-hightrust" className="font-medium text-slate-700">
                      High-Trust Channel Mix (Clubs, Referrals, Amb., Organic)
                    </label>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {params.highTrustBudgetSharePct}%
                    </span>
                  </div>
                  <input
                    id="sim-hightrust"
                    type="range"
                    min={40}
                    max={95}
                    step={1}
                    value={params.highTrustBudgetSharePct}
                    onChange={(e) => updateParam('highTrustBudgetSharePct', Number(e.target.value))}
                    className="w-full accent-blue-700"
                  />
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    2025 baseline was only 44.5% high-trust (55.5% burned on Paid Social + Creators).
                  </p>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <label htmlFor="sim-id-reg" className="font-medium text-slate-700">
                      Identified → Registration Conversion
                    </label>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {params.identifiedToRegPct}%
                    </span>
                  </div>
                  <input
                    id="sim-id-reg"
                    type="range"
                    min={65}
                    max={92}
                    step={1}
                    value={params.identifiedToRegPct}
                    onChange={(e) => updateParam('identifiedToRegPct', Number(e.target.value))}
                    className="w-full accent-blue-700"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <label htmlFor="sim-showup" className="font-medium text-slate-700">
                      Confirmed → Verified Gate Show-Up Rate
                    </label>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {params.confirmedShowUpPct}%
                    </span>
                  </div>
                  <input
                    id="sim-showup"
                    type="range"
                    min={60}
                    max={93}
                    step={1}
                    value={params.confirmedShowUpPct}
                    onChange={(e) => updateParam('confirmedShowUpPct', Number(e.target.value))}
                    className="w-full accent-blue-700"
                  />
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    2025 blended show-up was 77.0% (dragged down by 58.6% Paid Social vs. 91.7% College Partnerships).
                  </p>
                </div>
              </div>

              {/* Output Projection */}
              <div className="lg:col-span-7 border-t lg:border-t-0 lg:border-l border-slate-200 pt-4 lg:pt-0 lg:pl-6 space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div>
                    <p className="text-xs text-slate-500">Projected Verified Visitors</p>
                    <p
                      data-testid="sim-projected-visitors"
                      className="font-mono tabular-nums text-2xl font-bold text-blue-700 mt-0.5"
                    >
                      {projection.totalVisitorsCapped.toLocaleString('en-IN')}
                    </p>
                    <p className="text-xs font-mono tabular-nums text-emerald-700">
                      +{projection.growthVs2025Pct}% vs 2025 (2,050)
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Projected Blended CAC</p>
                    <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-0.5">
                      {formatInrDecimal(projection.blendedCacInr)}
                    </p>
                    <p className="text-xs font-mono tabular-nums text-slate-500">
                      vs ₹133.7 in 2025
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Venue Capacity Load</p>
                    <p
                      className={`font-mono tabular-nums text-2xl font-bold mt-0.5 ${
                        projection.hitsCapacityCap ? 'text-red-700' : 'text-slate-900'
                      }`}
                    >
                      {projection.capacityUtilizationPct}%
                    </p>
                    <p className="text-xs font-mono tabular-nums text-slate-500">
                      Cap: {params.venueUniqueCapacityCap.toLocaleString('en-IN')} unique
                    </p>
                  </div>
                </div>

                {/* Funnel Math Table */}
                <div className="border-t border-slate-100 pt-4">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-slate-500 border-b border-slate-100">
                        <th className="py-1.5 text-left font-medium">Funnel Stage</th>
                        <th className="py-1.5 text-right font-medium">2025 Actual</th>
                        <th className="py-1.5 text-right font-medium">{params.scenarioName}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                      <tr>
                        <td className="py-2 font-sans text-slate-700">Identified External Leads</td>
                        <td className="py-2 text-right text-slate-500">3,625</td>
                        <td className="py-2 text-right font-semibold text-slate-900">
                          {projection.identifiedExternal.toLocaleString('en-IN')}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2 font-sans text-slate-700">External Registrations</td>
                        <td className="py-2 text-right text-slate-500">2,800</td>
                        <td className="py-2 text-right font-semibold text-slate-900">
                          {projection.registrationsExternal.toLocaleString('en-IN')}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2 font-sans text-slate-700">Confirmed Registrations</td>
                        <td className="py-2 text-right text-slate-500">2,500</td>
                        <td className="py-2 text-right font-semibold text-slate-900">
                          {projection.confirmedExternal.toLocaleString('en-IN')}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2 font-sans text-slate-700">Registered Gate Visitors + Walk-Ins</td>
                        <td className="py-2 text-right text-slate-500">1,925 + 125</td>
                        <td className="py-2 text-right font-semibold text-blue-700">
                          {projection.registeredVisitors.toLocaleString('en-IN')} + {params.expectedWalkIns}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {projection.hitsCapacityCap && (
                  <p className="text-xs font-medium text-red-700">
                    Venue capacity warning: Uncapped demand ({projection.totalVisitorsUncapped.toLocaleString('en-IN')}) exceeds the 5,500 unique 2-day venue ceiling. Activate waitlist throttling or Day-2 shift incentives.
                  </p>
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* SLIDE 2: 5 Ranked Bets + Prioritization Framework */}
      {subTab === 'slide2' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Prioritization Framework: Weighted ICE + Capital Efficiency
                </h2>
                <p className="text-xs text-slate-500">
                  Score = 30% Impact + 25% Confidence + 15% Ease + 30% Capital Efficiency (CAC &amp; Show-Up Reliability). Explicit bets: Double Down on #1–#2, Optimize #3, Test #4, Cut #5 by &gt;65%.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onAskCopilot(
                    'Compare our 5 ranked Bengaluru growth bets against the current live CampusFest 2025 campaign metrics and verify whether our budget allocation is mathematically sound.'
                  )
                }
                className="text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
              >
                Stress-test Bets with Copilot →
              </button>
            </div>

            <div className="divide-y divide-slate-200">
              {BENGALURU_RANKED_BETS.map((bet) => {
                const verdictColor =
                  bet.verdict === 'Double Down'
                    ? 'text-emerald-700'
                    : bet.verdict === 'Deprioritize / Cut'
                    ? 'text-red-700'
                    : 'text-amber-700';

                return (
                  <article key={bet.id} className="py-5 first:pt-1 last:pb-1 space-y-3">
                    <div className="flex flex-col md:flex-row md:items-baseline justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs text-slate-400 mr-2">0{bet.rank}.</span>
                        <h3 className="inline text-base font-semibold text-slate-900">
                          {bet.name}
                        </h3>
                      </div>
                      <div className="flex items-center gap-3 text-xs shrink-0">
                        <span className={`font-semibold ${verdictColor}`}>{bet.verdict}</span>
                        <span className="text-slate-300">·</span>
                        <span className="font-mono tabular-nums text-slate-800 font-semibold">
                          Score {bet.iceScores.weightedScore.toFixed(1)}/10
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="font-mono tabular-nums text-slate-700">
                          {formatInr(bet.budgetInr)} → +{bet.expectedIncrementalVisitors.toLocaleString('en-IN')} vis (₹{bet.targetCacInr} CAC)
                        </span>
                      </div>
                    </div>

                    <p className="text-sm text-slate-700 leading-relaxed">{bet.concept}</p>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-600 pt-1">
                      <div>
                        <span className="font-semibold text-slate-800 block mb-0.5">Historical Proof</span>
                        {bet.historicalProof}
                      </div>
                      <div>
                        <span className="font-semibold text-slate-800 block mb-0.5">Resources &amp; Timeline</span>
                        {bet.resources} · {bet.timeline}
                      </div>
                      <div>
                        <span className="font-semibold text-slate-800 block mb-0.5">Test Plan &amp; KPIs</span>
                        {bet.testPlan}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SLIDE 3: Experimentation, Early Signals & Scale / Change / Stop Matrix */}
      {subTab === 'slide3' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Experimentation Playbook: Early Signals &amp; Scale / Change / Stop Thresholds
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Operational rules embedded directly into the Growth Center threshold engine and AI Copilot diagnostics.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-medium">
                  <th className="py-3 px-4 w-48">Strategy &amp; Risk</th>
                  <th className="py-3 px-3 w-52">Early Success / Failure Signals</th>
                  <th className="py-3 px-3 w-52">Scale Threshold</th>
                  <th className="py-3 px-3 w-52">Change Threshold</th>
                  <th className="py-3 px-3 w-52">Stop Threshold</th>
                  <th className="py-3 px-4 w-52">Dashboard &amp; AI Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 align-top">
                {BENGALURU_RANKED_BETS.map((bet) => (
                  <tr key={bet.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 space-y-1">
                      <div className="font-semibold text-slate-900">
                        0{bet.rank}. {bet.name}
                      </div>
                      <div className="text-slate-500">
                        <span className="font-medium text-slate-700">Risk:</span> {bet.biggestRisk}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 space-y-1.5 text-slate-600">
                      <div>
                        <span className="font-semibold text-emerald-700">Win:</span> {bet.earlySuccessSignal}
                      </div>
                      <div>
                        <span className="font-semibold text-red-700">Fail:</span> {bet.earlyFailureSignal}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-slate-700">{bet.scaleThreshold}</td>
                    <td className="py-3.5 px-3 text-slate-700">{bet.changeThreshold}</td>
                    <td className="py-3.5 px-3 text-red-800">{bet.stopThreshold}</td>
                    <td className="py-3.5 px-4 text-slate-600">{bet.dashboardAiRole}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
