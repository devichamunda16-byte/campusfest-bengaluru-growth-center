import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { GrowthState, HistoricalDataset } from '../types/growth';
import {
  computeBengaluruProjection,
  computeOverallSummary,
  diffLiveVsBaseline,
  simulateBudgetReallocation,
} from './analytics';
import { BENGALURU_SCENARIOS, INITIAL_TASKS } from '../data/bengaluruStrategy';

const datasetPath = path.resolve(process.cwd(), 'src/data/historicalDataset.json');
const historical: HistoricalDataset = JSON.parse(fs.readFileSync(datasetPath, 'utf-8'));

function createBaselineState(): GrowthState {
  return {
    lastUpdatedAt: '2025-04-20T23:59:00Z',
    isModifiedFromBaseline: false,
    activeTarget: historical.targets[1], // Attendee revised plan
    unattributedWalkIns: { ...historical.unattributedWalkIns },
    campaigns: structuredClone(historical.campaigns),
    tasks: structuredClone(INITIAL_TASKS),
  };
}

test('exact deduplicated CampusFest 2025 baseline totals match source Attendee Dataset', () => {
  const state = createBaselineState();
  const summary = computeOverallSummary(state, historical);

  assert.equal(summary.totals.netSpendInr, 274000);
  assert.equal(summary.totals.identifiedExternal, 3625);
  assert.equal(summary.totals.registrationsExternal, 2800);
  assert.equal(summary.totals.confirmedExternal, 2500);
  assert.equal(summary.totals.verifiedVisitorsExternal, 2050);
  assert.equal(summary.totals.walkInVisitorsExternal, 125);
  assert.equal(summary.totals.registeredVisitorsExternal, 1925);
  assert.equal(summary.totals.blendedCacInr, 133.7);
  assert.equal(summary.totals.confirmedShowUpPct, 77.0);
  assert.equal(summary.totals.budgetRemainingInr, 26000);
});

test('campaign-level CAC, show-up, and threshold verdicts accurately identify leaks and scale winners', () => {
  const state = createBaselineState();
  const summary = computeOverallSummary(state, historical);
  const byId = new Map(summary.campaigns.map((c) => [c.id, c]));

  const c05 = byId.get('C05')!;
  assert.equal(c05.cacPerVisitorInr, 69.1);
  assert.equal(c05.confirmedShowUpPct, 85.9);
  assert.equal(c05.thresholdVerdict, 'scale');

  const c04 = byId.get('C04')!;
  assert.equal(c04.cacPerVisitorInr, 80.5);
  assert.equal(c04.confirmedShowUpPct, 91.7);
  assert.equal(c04.thresholdVerdict, 'scale');

  const c02 = byId.get('C02')!;
  assert.equal(c02.cacPerVisitorInr, 273.5);
  assert.equal(c02.confirmedShowUpPct, 58.6);
  assert.equal(c02.thresholdVerdict, 'stop');

  const c03 = byId.get('C03')!;
  assert.equal(c03.cacPerVisitorInr, 337.1);
  assert.equal(c03.confirmedShowUpPct, 60.3);
  assert.equal(c03.thresholdVerdict, 'stop');
});

test('point-in-time asOfDate switches targets on 2025-03-15 with zero future leakage', () => {
  const state = createBaselineState();
  const mar14 = computeOverallSummary(state, historical, '2025-03-14');
  const mar15 = computeOverallSummary(state, historical, '2025-03-15');

  assert.equal(mar14.isHistoricalSnapshot, true);
  assert.equal(mar14.targetVersion, 'Attendee launch plan');
  assert.equal(mar14.targets.uniqueExternalVisitorsGoal, 1800);
  assert.equal(mar14.targets.marketingBudgetInr, 240000);
  assert.equal(mar14.totals.verifiedVisitorsExternal, 0); // event is Apr 12-13, zero leakage!

  assert.equal(mar15.targetVersion, 'Attendee revised plan');
  assert.equal(mar15.targets.uniqueExternalVisitorsGoal, 2200);
  assert.equal(mar15.targets.marketingBudgetInr, 300000);
  assert.ok(mar15.totals.registrationsExternal >= mar14.totals.registrationsExternal);
});

test('mutating live campaign data updates summary KPIs and produces accurate diff vs baseline', () => {
  const state = createBaselineState();
  const c02 = state.campaigns.find((c) => c.id === 'C02')!;
  c02.netSpendInr = 43000; // Cut ₹50,000 from Paid Social

  const summary = computeOverallSummary(state, historical);
  assert.equal(summary.totals.netSpendInr, 224000);
  assert.equal(summary.totals.budgetRemainingInr, 76000);

  const diffs = diffLiveVsBaseline(state.campaigns, historical.campaigns);
  assert.equal(diffs.length, 1);
  assert.equal(diffs[0].campaignId, 'C02');
  assert.equal(diffs[0].changes[0].delta, -50000);
});

test('budget reallocation simulator computes linear and diminishing-returns lift', () => {
  const state = createBaselineState();
  const result = simulateBudgetReallocation(state.campaigns, 'C03', 'C05', 40000);
  assert.ok(!('error' in result));
  if (!('error' in result)) {
    assert.equal(result.fromCacInr, 337.1);
    assert.equal(result.toCacInr, 69.1);
    assert.ok(result.netVisitorLiftLinear > 400);
    assert.ok(result.netVisitorLiftConservative > 300);
    assert.ok(result.netVisitorLiftConservative < result.netVisitorLiftLinear);
  }
});

test('Bengaluru 2026 Base Case and Stretch Target projections respect funnel math and capacity cap', () => {
  const base = computeBengaluruProjection(BENGALURU_SCENARIOS.base);
  const stretch = computeBengaluruProjection(BENGALURU_SCENARIOS.stretch);

  assert.ok(base.totalVisitorsCapped >= 3300 && base.totalVisitorsCapped <= 3900);
  assert.ok(stretch.totalVisitorsCapped > base.totalVisitorsCapped);
  assert.equal(base.hitsCapacityCap, false);

  const extreme = computeBengaluruProjection({
    ...BENGALURU_SCENARIOS.stretch,
    totalBudgetInr: 900000,
    venueUniqueCapacityCap: 5500,
  });
  assert.equal(extreme.hitsCapacityCap, true);
  assert.equal(extreme.totalVisitorsCapped, 5500);
});
