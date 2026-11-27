import type {
  BengaluruSimulationParams,
  CampaignRecord,
  ComputedCampaignMetrics,
  DiagnosticAlert,
  GrowthState,
  HistoricalDataset,
  OverallSummary,
} from '../types/growth';

export function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function pct(numerator: number, denominator: number): number {
  if (!denominator || denominator <= 0) return 0;
  return round1((numerator / denominator) * 100);
}

export function formatInr(amount: number | null): string {
  if (amount === null || Number.isNaN(amount)) return '—';
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
}

export function formatInrDecimal(amount: number | null): string {
  if (amount === null || Number.isNaN(amount)) return '—';
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  return `${sign}₹${abs.toLocaleString('en-IN', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}`;
}

/**
 * Evaluates a campaign against the Growth Center Scale / Optimize / Stop rules.
 * Thresholds derived directly from CampusFest 2025 Bengaluru Strategy (Slide 3):
 * - STOP: CAC > ₹200 OR confirmed show-up < 65% OR opt-out rate >= 10%
 * - SCALE: CAC <= ₹110 AND confirmed show-up >= 80% AND opt-out rate < 6%
 * - OPTIMIZE: Intermediate zone requiring creative/nurture/channel tuning
 */
export function evaluateCampaignThreshold(metrics: {
  cacPerVisitorInr: number | null;
  confirmedShowUpPct: number;
  optOutRatePct: number;
  verifiedVisitorsExternal: number;
  confirmedExternal: number;
}): { verdict: 'scale' | 'optimize' | 'stop'; reason: string } {
  const { cacPerVisitorInr, confirmedShowUpPct, optOutRatePct, verifiedVisitorsExternal, confirmedExternal } = metrics;

  if (confirmedExternal === 0 && verifiedVisitorsExternal === 0) {
    return {
      verdict: 'optimize',
      reason: 'Pre-event / insufficient attendance volume to trigger stop or scale',
    };
  }

  const stopReasons: string[] = [];
  if (cacPerVisitorInr !== null && cacPerVisitorInr > 200) {
    stopReasons.push(`CAC ${formatInrDecimal(cacPerVisitorInr)} > ₹200 ceiling`);
  }
  if (confirmedExternal >= 20 && confirmedShowUpPct < 65) {
    stopReasons.push(`Show-up ${confirmedShowUpPct}% < 65% floor`);
  }
  if (optOutRatePct >= 10) {
    stopReasons.push(`Opt-out ${optOutRatePct}% >= 10% fatigue limit`);
  }
  if (stopReasons.length > 0) {
    return { verdict: 'stop', reason: stopReasons.join('; ') };
  }

  if (
    (cacPerVisitorInr === null || cacPerVisitorInr <= 110) &&
    confirmedShowUpPct >= 80 &&
    optOutRatePct < 6
  ) {
    return {
      verdict: 'scale',
      reason: `CAC ${cacPerVisitorInr !== null ? formatInrDecimal(cacPerVisitorInr) : '₹0'} <= ₹110 & show-up ${confirmedShowUpPct}% >= 80%`,
    };
  }

  const optReasons: string[] = [];
  if (cacPerVisitorInr !== null && cacPerVisitorInr > 110) {
    optReasons.push(`CAC ${formatInrDecimal(cacPerVisitorInr)} in ₹110–₹200 watch band`);
  }
  if (confirmedShowUpPct < 80) {
    optReasons.push(`Show-up ${confirmedShowUpPct}% below 80% target`);
  }
  if (optOutRatePct >= 6) {
    optReasons.push(`Opt-out ${optOutRatePct}% approaching 10% ceiling`);
  }
  return {
    verdict: 'optimize',
    reason: optReasons.length > 0 ? optReasons.join('; ') : 'Mid-band performance — optimize conversion',
  };
}

export function computeCampaignMetrics(
  campaign: CampaignRecord,
  totalSpendInr: number,
  totalVisitorsExternal: number
): ComputedCampaignMetrics {
  const ctrPct = pct(campaign.clicks, campaign.impressions);
  const lpToStartPct = pct(campaign.regStarts, campaign.lpSessions);
  const identifiedToRegPct = pct(campaign.registrationsExternal, campaign.identifiedExternal);
  const regToConfirmedPct = pct(campaign.confirmedExternal, campaign.registrationsExternal);
  const confirmedShowUpPct = pct(campaign.verifiedVisitorsExternal, campaign.confirmedExternal);
  const regToVisitorPct = pct(campaign.verifiedVisitorsExternal, campaign.registrationsExternal);
  const cancellationRatePct = pct(campaign.cancelledExternal, campaign.registrationsExternal);
  const optOutRatePct = pct(campaign.optOutsUnique, campaign.identifiedExternal);

  const costPerRegistrationInr =
    campaign.registrationsExternal > 0 ? round1(campaign.netSpendInr / campaign.registrationsExternal) : null;
  const cacPerVisitorInr =
    campaign.verifiedVisitorsExternal > 0 ? round1(campaign.netSpendInr / campaign.verifiedVisitorsExternal) : null;

  const budgetUtilizationPct = pct(campaign.netSpendInr, campaign.budgetCapInr);
  const spendSharePct = pct(campaign.netSpendInr, totalSpendInr);
  const visitorSharePct = pct(campaign.verifiedVisitorsExternal, totalVisitorsExternal);

  const threshold = evaluateCampaignThreshold({
    cacPerVisitorInr,
    confirmedShowUpPct,
    optOutRatePct,
    verifiedVisitorsExternal: campaign.verifiedVisitorsExternal,
    confirmedExternal: campaign.confirmedExternal,
  });

  return {
    id: campaign.id,
    name: campaign.name,
    channel: campaign.channel,
    ownerName: campaign.ownerName,
    status: campaign.status,
    decision: campaign.decision,
    netSpendInr: campaign.netSpendInr,
    budgetCapInr: campaign.budgetCapInr,
    budgetUtilizationPct,
    identifiedExternal: campaign.identifiedExternal,
    registrationsExternal: campaign.registrationsExternal,
    confirmedExternal: campaign.confirmedExternal,
    cancelledExternal: campaign.cancelledExternal,
    waitlistedExternal: campaign.waitlistedExternal,
    verifiedVisitorsExternal: campaign.verifiedVisitorsExternal,
    optOutsUnique: campaign.optOutsUnique,
    ctrPct,
    lpToStartPct,
    identifiedToRegPct,
    regToConfirmedPct,
    confirmedShowUpPct,
    regToVisitorPct,
    cancellationRatePct,
    optOutRatePct,
    costPerRegistrationInr,
    cacPerVisitorInr,
    spendSharePct,
    visitorSharePct,
    thresholdVerdict: threshold.verdict,
    thresholdReason: threshold.reason,
  };
}

export function generateDiagnosticAlerts(
  campaigns: ComputedCampaignMetrics[],
  totals: OverallSummary['totals'],
  targets: GrowthState['activeTarget']
): DiagnosticAlert[] {
  const alerts: DiagnosticAlert[] = [];

  // 1. Flag stop-verdict budget leaks
  const stopCamps = campaigns
    .filter((c) => c.thresholdVerdict === 'stop' && c.status !== 'paused')
    .sort((a, b) => b.netSpendInr - a.netSpendInr);

  if (stopCamps.length > 0) {
    const leakSpend = stopCamps.reduce((s, c) => s + c.netSpendInr, 0);
    const leakVisitors = stopCamps.reduce((s, c) => s + c.verifiedVisitorsExternal, 0);
    const leakSpendPct = pct(leakSpend, totals.netSpendInr);
    const leakVisPct = pct(leakVisitors, totals.verifiedVisitorsExternal);
    alerts.push({
      id: 'alert-high-cac-leak',
      severity: 'critical',
      title: `${stopCamps.map((c) => c.name).join(' + ')} burning ${leakSpendPct}% of spend for ${leakVisPct}% of visitors`,
      detail: `${stopCamps
        .map((c) => `${c.name} (${formatInrDecimal(c.cacPerVisitorInr)} CAC, ${c.confirmedShowUpPct}% show-up)`)
        .join(' and ')} breach our ₹200 CAC / 65% show-up thresholds.`,
      campaignId: stopCamps[0].id,
      metricValue: `${formatInr(leakSpend)} at risk`,
      recommendedAction: `Cap or pause ${stopCamps[0].name} cold spend and reallocate ₹40,000+ to College Partnerships & Student Referrals.`,
    });
  }

  // 2. Flag opt-out fatigue
  const fatigueCamps = campaigns.filter((c) => c.optOutRatePct >= 8);
  for (const fc of fatigueCamps) {
    alerts.push({
      id: `alert-optout-${fc.id}`,
      severity: 'warning',
      title: `Audience fatigue on ${fc.name} (${fc.optOutRatePct}% opt-out rate)`,
      detail: `${fc.optOutsUnique} unique external leads opted out on ${fc.name}, signaling over-frequency or low audience-message fit.`,
      campaignId: fc.id,
      metricValue: `${fc.optOutsUnique} opt-outs`,
      recommendedAction: `Throttle nurture cadence and tighten targeting criteria on ${fc.name}.`,
    });
  }

  // 3. Target gap alert
  if (totals.visitorGap > 0) {
    alerts.push({
      id: 'alert-visitor-gap',
      severity: 'warning',
      title: `${totals.visitorGap.toLocaleString('en-IN')} verified visitors short of ${targets.uniqueExternalVisitorsGoal.toLocaleString('en-IN')} goal`,
      detail: `Registration attainment is ${totals.registrationAttainmentPct}% (${totals.registrationsExternal.toLocaleString('en-IN')}/${targets.registrationGoal.toLocaleString('en-IN')}) with ${formatInr(totals.budgetRemainingInr)} budget unspent.`,
      metricValue: `${totals.visitorAttainmentPct}% attained`,
      recommendedAction: `Deploy unspent ${formatInr(Math.max(0, totals.budgetRemainingInr))} into highest-show-up channels before event cutoff.`,
    });
  }

  // 4. Scaling opportunity
  const bestScale = campaigns
    .filter((c) => c.thresholdVerdict === 'scale' && c.verifiedVisitorsExternal > 0)
    .sort((a, b) => (a.cacPerVisitorInr ?? 9999) - (b.cacPerVisitorInr ?? 9999));

  if (bestScale.length > 0) {
    const top2 = bestScale.slice(0, 2);
    alerts.push({
      id: 'alert-scale-winners',
      severity: 'opportunity',
      title: `Scale winners: ${top2.map((c) => c.name).join(' & ')}`,
      detail: `${top2
        .map((c) => `${c.name} (${formatInrDecimal(c.cacPerVisitorInr)} CAC, ${c.confirmedShowUpPct}% show-up)`)
        .join(' and ')} beat all efficiency thresholds with strong attendance reliability.`,
      campaignId: top2[0].id,
      metricValue: `${formatInrDecimal(top2[0].cacPerVisitorInr)} best CAC`,
      recommendedAction: `Increase budget caps and assign squad/referral targets to ${top2.map((c) => c.ownerName).join(' & ')}.`,
    });
  }

  return alerts;
}

export function computeOverallSummary(
  state: GrowthState,
  historical?: HistoricalDataset,
  asOfDate?: string
): OverallSummary {
  // If user selected a historical point-in-time date earlier than final date, compute exact zero-leakage snapshot from historicalDataset
  if (historical && asOfDate && asOfDate < historical.event.historyEnd) {
    const snap =
      historical.dailySnapshots.find((s) => s.date === asOfDate) ??
      historical.dailySnapshots
        .slice()
        .reverse()
        .find((s) => s.date <= asOfDate) ??
      historical.dailySnapshots[0];

    const target =
      historical.targets
        .slice()
        .reverse()
        .find((t) => t.effectiveDate <= snap.date) ?? historical.targets[0];

    const snapCampaigns: CampaignRecord[] = historical.campaigns.map((base) => {
      const bc = snap.byCampaign[base.id];
      return {
        ...base,
        netSpendInr: bc ? bc.netSpendInr : 0,
        impressions: bc ? bc.impressions : 0,
        clicks: bc ? bc.clicks : 0,
        lpSessions: bc ? bc.lpSessions : 0,
        regStarts: bc ? bc.regStarts : 0,
        identifiedExternal: bc ? bc.identifiedExternal : 0,
        registrationsExternal: bc ? bc.registrationsExternal : 0,
        confirmedExternal: bc ? bc.confirmedExternal : 0,
        cancelledExternal: bc ? bc.cancelledExternal : 0,
        waitlistedExternal: bc ? bc.waitlistedExternal : 0,
        verifiedVisitorsExternal: bc ? bc.verifiedVisitorsExternal : 0,
        // Opt-outs in snapshot approximated proportionally only if needed; keep 0 to avoid future leakage
        optOutsUnique: 0,
      };
    });

    const totalSpend = snap.totals.netSpendInr;
    const totalVisitors = snap.totals.verifiedVisitorsExternal;
    const computed = snapCampaigns.map((c) => computeCampaignMetrics(c, totalSpend, totalVisitors));
    const registeredVisitors = Math.max(0, totalVisitors - snap.totals.walkInVisitorsExternal);

    const totals: OverallSummary['totals'] = {
      netSpendInr: totalSpend,
      budgetRemainingInr: target.marketingBudgetInr - totalSpend,
      budgetUtilizationPct: pct(totalSpend, target.marketingBudgetInr),
      identifiedExternal: snap.totals.identifiedExternal,
      registrationsExternal: snap.totals.registrationsExternal,
      confirmedExternal: snap.totals.confirmedExternal,
      cancelledExternal: snap.totals.cancelledExternal,
      waitlistedExternal: snap.totals.waitlistedExternal,
      verifiedVisitorsExternal: totalVisitors,
      registeredVisitorsExternal: registeredVisitors,
      walkInVisitorsExternal: snap.totals.walkInVisitorsExternal,
      optOutsUnique: 0,
      identifiedToRegPct: pct(snap.totals.registrationsExternal, snap.totals.identifiedExternal),
      regToConfirmedPct: pct(snap.totals.confirmedExternal, snap.totals.registrationsExternal),
      confirmedShowUpPct: pct(registeredVisitors, snap.totals.confirmedExternal),
      blendedCprInr:
        snap.totals.registrationsExternal > 0 ? round1(totalSpend / snap.totals.registrationsExternal) : null,
      blendedCacInr: totalVisitors > 0 ? round1(totalSpend / totalVisitors) : null,
      attributedCacInr: registeredVisitors > 0 ? round1(totalSpend / registeredVisitors) : null,
      visitorAttainmentPct: pct(totalVisitors, target.uniqueExternalVisitorsGoal),
      registrationAttainmentPct: pct(snap.totals.registrationsExternal, target.registrationGoal),
      identifiedAttainmentPct: pct(snap.totals.identifiedExternal, target.identifiedExternalGoal),
      visitorGap: target.uniqueExternalVisitorsGoal - totalVisitors,
      registrationGap: target.registrationGoal - snap.totals.registrationsExternal,
    };

    return {
      asOfDate: snap.date,
      isHistoricalSnapshot: true,
      targetVersion: target.version,
      targets: target,
      totals,
      campaigns: computed,
      alerts: generateDiagnosticAlerts(computed, totals, target),
    };
  }

  // Live workspace calculation (reflects all user edits immediately!)
  const netSpendInr = state.campaigns.reduce((s, c) => s + c.netSpendInr, 0);
  const identifiedFromCampaigns = state.campaigns.reduce((s, c) => s + c.identifiedExternal, 0);
  const identifiedExternal = identifiedFromCampaigns + state.unattributedWalkIns.identifiedExternal;
  const registrationsExternal = state.campaigns.reduce((s, c) => s + c.registrationsExternal, 0);
  const confirmedExternal = state.campaigns.reduce((s, c) => s + c.confirmedExternal, 0);
  const cancelledExternal = state.campaigns.reduce((s, c) => s + c.cancelledExternal, 0);
  const waitlistedExternal = state.campaigns.reduce((s, c) => s + c.waitlistedExternal, 0);
  const registeredVisitorsExternal = state.campaigns.reduce((s, c) => s + c.verifiedVisitorsExternal, 0);
  const walkInVisitorsExternal = state.unattributedWalkIns.verifiedVisitorsExternal;
  const verifiedVisitorsExternal = registeredVisitorsExternal + walkInVisitorsExternal;
  const optOutsUnique = state.campaigns.reduce((s, c) => s + c.optOutsUnique, 0);

  const computed = state.campaigns.map((c) =>
    computeCampaignMetrics(c, netSpendInr, verifiedVisitorsExternal)
  );

  const target = state.activeTarget;
  const totals: OverallSummary['totals'] = {
    netSpendInr,
    budgetRemainingInr: target.marketingBudgetInr - netSpendInr,
    budgetUtilizationPct: pct(netSpendInr, target.marketingBudgetInr),
    identifiedExternal,
    registrationsExternal,
    confirmedExternal,
    cancelledExternal,
    waitlistedExternal,
    verifiedVisitorsExternal,
    registeredVisitorsExternal,
    walkInVisitorsExternal,
    optOutsUnique,
    identifiedToRegPct: pct(registrationsExternal, identifiedExternal),
    regToConfirmedPct: pct(confirmedExternal, registrationsExternal),
    confirmedShowUpPct: pct(registeredVisitorsExternal, confirmedExternal),
    blendedCprInr: registrationsExternal > 0 ? round1(netSpendInr / registrationsExternal) : null,
    blendedCacInr: verifiedVisitorsExternal > 0 ? round1(netSpendInr / verifiedVisitorsExternal) : null,
    attributedCacInr: registeredVisitorsExternal > 0 ? round1(netSpendInr / registeredVisitorsExternal) : null,
    visitorAttainmentPct: pct(verifiedVisitorsExternal, target.uniqueExternalVisitorsGoal),
    registrationAttainmentPct: pct(registrationsExternal, target.registrationGoal),
    identifiedAttainmentPct: pct(identifiedExternal, target.identifiedExternalGoal),
    visitorGap: target.uniqueExternalVisitorsGoal - verifiedVisitorsExternal,
    registrationGap: target.registrationGoal - registrationsExternal,
  };

  return {
    asOfDate: historical?.event.historyEnd ?? '2025-04-20',
    isHistoricalSnapshot: false,
    targetVersion: target.version,
    targets: target,
    totals,
    campaigns: computed,
    alerts: generateDiagnosticAlerts(computed, totals, target),
  };
}

export interface CampaignDiff {
  campaignId: string;
  campaignName: string;
  isNew: boolean;
  changes: Array<{ field: string; baseline: number | string; live: number | string; delta?: number }>;
}

export function diffLiveVsBaseline(
  liveCampaigns: CampaignRecord[],
  baselineCampaigns: CampaignRecord[]
): CampaignDiff[] {
  const baseById = new Map(baselineCampaigns.map((c) => [c.id, c]));
  const diffs: CampaignDiff[] = [];

  for (const live of liveCampaigns) {
    const base = baseById.get(live.id);
    if (!base) {
      diffs.push({
        campaignId: live.id,
        campaignName: live.name,
        isNew: true,
        changes: [
          { field: 'netSpendInr', baseline: 0, live: live.netSpendInr, delta: live.netSpendInr },
          {
            field: 'verifiedVisitorsExternal',
            baseline: 0,
            live: live.verifiedVisitorsExternal,
            delta: live.verifiedVisitorsExternal,
          },
        ],
      });
      continue;
    }

    const numericFields: Array<keyof CampaignRecord> = [
      'budgetCapInr',
      'netSpendInr',
      'identifiedExternal',
      'registrationsExternal',
      'confirmedExternal',
      'cancelledExternal',
      'verifiedVisitorsExternal',
      'optOutsUnique',
    ];

    const changes: CampaignDiff['changes'] = [];
    for (const f of numericFields) {
      const bv = Number(base[f]);
      const lv = Number(live[f]);
      if (bv !== lv) {
        changes.push({ field: String(f), baseline: bv, live: lv, delta: lv - bv });
      }
    }
    if (base.status !== live.status) {
      changes.push({ field: 'status', baseline: base.status, live: live.status });
    }
    if (base.decision !== live.decision) {
      changes.push({ field: 'decision', baseline: base.decision, live: live.decision });
    }

    if (changes.length > 0) {
      diffs.push({ campaignId: live.id, campaignName: live.name, isNew: false, changes });
    }
  }

  return diffs;
}

export interface ReallocationResult {
  fromCampaignName: string;
  toCampaignName: string;
  amountInr: number;
  fromCacInr: number;
  toCacInr: number;
  estimatedVisitorsLost: number;
  estimatedVisitorsGainedLinear: number;
  estimatedVisitorsGainedConservative: number;
  netVisitorLiftLinear: number;
  netVisitorLiftConservative: number;
  caveat: string;
}

export function simulateBudgetReallocation(
  campaigns: CampaignRecord[],
  fromCampaignId: string,
  toCampaignId: string,
  amountInr: number
): ReallocationResult | { error: string } {
  if (amountInr <= 0) return { error: 'Reallocation amount must be positive.' };
  const from = campaigns.find((c) => c.id === fromCampaignId);
  const to = campaigns.find((c) => c.id === toCampaignId);
  if (!from || !to) return { error: 'One or both campaign IDs were not found.' };
  if (from.id === to.id) return { error: 'Source and destination campaigns must be different.' };
  if (from.verifiedVisitorsExternal <= 0 || to.verifiedVisitorsExternal <= 0) {
    return { error: 'Cannot estimate marginal CAC when a campaign has 0 verified visitors.' };
  }

  const fromCac = from.netSpendInr / from.verifiedVisitorsExternal;
  const toCac = to.netSpendInr / to.verifiedVisitorsExternal;

  const lost = Math.round(amountInr / fromCac);
  const gainedLinear = Math.round(amountInr / toCac);
  // Apply 20% diminishing returns discount to destination channel marginal CAC
  const gainedConservative = Math.round(amountInr / (toCac * 1.2));

  return {
    fromCampaignName: from.name,
    toCampaignName: to.name,
    amountInr,
    fromCacInr: round1(fromCac),
    toCacInr: round1(toCac),
    estimatedVisitorsLost: lost,
    estimatedVisitorsGainedLinear: gainedLinear,
    estimatedVisitorsGainedConservative: gainedConservative,
    netVisitorLiftLinear: gainedLinear - lost,
    netVisitorLiftConservative: gainedConservative - lost,
    caveat:
      'Assumption: Linear estimate uses average historical CAC; conservative estimate applies a 20% diminishing-returns penalty on scaled spend. Historical attribution is observational, not causal proof.',
  };
}

export interface BengaluruProjectionOutput {
  highTrustBudgetInr: number;
  paidRetargetBudgetInr: number;
  identifiedExternal: number;
  registrationsExternal: number;
  confirmedExternal: number;
  registeredVisitors: number;
  totalVisitorsUncapped: number;
  totalVisitorsCapped: number;
  capacityUtilizationPct: number;
  hitsCapacityCap: boolean;
  blendedCacInr: number;
  growthVs2025Pct: number;
}

export function computeBengaluruProjection(
  params: BengaluruSimulationParams
): BengaluruProjectionOutput {
  const highTrustShare = Math.min(100, Math.max(0, params.highTrustBudgetSharePct)) / 100;
  const highTrustBudgetInr = Math.round(params.totalBudgetInr * highTrustShare);
  const paidRetargetBudgetInr = params.totalBudgetInr - highTrustBudgetInr;

  // Cost per identified external person calibrated from CampusFest 2025 dataset:
  // High-trust mix (C01+C04+C05+C06+C07): ₹122k / 2,050 identified = ₹59.5 per identified external lead
  // Paid/Creator mix (C02+C03): ₹152k / 1,450 identified = ₹104.8 per identified external lead
  const highTrustCpi = 58;
  const paidCpi = 98;

  const identifiedExternal = Math.round(highTrustBudgetInr / highTrustCpi + paidRetargetBudgetInr / paidCpi);
  const registrationsExternal = Math.round(identifiedExternal * (params.identifiedToRegPct / 100));
  const confirmedExternal = Math.round(registrationsExternal * (params.regToConfirmedPct / 100));
  const registeredVisitors = Math.round(confirmedExternal * (params.confirmedShowUpPct / 100));

  const totalVisitorsUncapped = registeredVisitors + params.expectedWalkIns;
  const hitsCapacityCap = totalVisitorsUncapped > params.venueUniqueCapacityCap;
  const totalVisitorsCapped = Math.min(totalVisitorsUncapped, params.venueUniqueCapacityCap);
  const capacityUtilizationPct = pct(totalVisitorsCapped, params.venueUniqueCapacityCap);
  const blendedCacInr = totalVisitorsCapped > 0 ? round1(params.totalBudgetInr / totalVisitorsCapped) : 0;
  const growthVs2025Pct = round1(((totalVisitorsCapped - 2050) / 2050) * 100);

  return {
    highTrustBudgetInr,
    paidRetargetBudgetInr,
    identifiedExternal,
    registrationsExternal,
    confirmedExternal,
    registeredVisitors,
    totalVisitorsUncapped,
    totalVisitorsCapped,
    capacityUtilizationPct,
    hitsCapacityCap,
    blendedCacInr,
    growthVs2025Pct,
  };
}
