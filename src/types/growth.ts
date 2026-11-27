export type CampaignStatus = 'active' | 'paused' | 'completed';
export type CampaignDecision = 'scale' | 'optimize' | 'hold' | 'stop';
export type TaskStatus = 'todo' | 'in_progress' | 'blocked' | 'done';
export type TaskPriority = 'high' | 'medium' | 'low';
export type TaskActionType = 'scale' | 'optimize' | 'stop' | 'experiment' | 'ops';

export interface CampaignInteractions {
  pageVisits: number;
  brochureDownloads: number;
  registrationStartsIdentified: number;
  eventQuestions: number;
  nurtureEmailsSent: number;
  nurtureEmailsOpened: number;
  nurtureEmailsClicked: number;
  optedOutEvents: number;
}

export interface CampaignRecord {
  id: string;
  name: string;
  channel: string;
  targetAudience: string;
  objective: string;
  ownerId: string;
  ownerName: string;
  plannedStart: string;
  plannedEnd: string;
  status: CampaignStatus;
  decision: CampaignDecision;
  budgetCapInr: number;
  netSpendInr: number;
  grossDebitsInr: number;
  vendorCreditsInr: number;
  impressions: number;
  clicks: number;
  maxDailyReportedReach: number;
  summedDailyReportedReach: number;
  lpSessions: number;
  regStarts: number;
  identifiedExternal: number;
  registrationsExternal: number;
  confirmedExternal: number;
  cancelledExternal: number;
  waitlistedExternal: number;
  verifiedVisitorsExternal: number;
  optOutsUnique: number;
  interactions: CampaignInteractions;
  notes?: string;
}

export interface TargetPlan {
  version: string;
  effectiveDate: string;
  identifiedExternalGoal: number;
  registrationGoal: number;
  uniqueExternalVisitorsGoal: number;
  marketingBudgetInr: number;
}

export interface VendorCredit {
  activityId: string;
  campaignId: string;
  campaignName: string;
  date: string;
  amountInr: number;
}

export interface DataHygieneAudit {
  deduplicatedRowsRemoved: {
    dailyMarketing: number;
    registrationHistory: number;
    checkIns: number;
  };
  populationCounts: {
    totalPeople: number;
    external: number;
    internal: number;
    staff: number;
    test: number;
  };
  checkInAudit: {
    totalUniqueEvents: number;
    admittedVerified: number;
    deniedVerified: number;
    pendingUnverified: number;
    scannerAdmittedVerified: number;
    manualAdmittedVerified: number;
    uniqueVisitorsAllTypes: number;
    uniqueVisitorsExternal: number;
    uniqueVisitorsInternal: number;
    uniqueVisitorsStaff: number;
    uniqueVisitorsTest: number;
    day1ExternalVisitors: number;
    day2ExternalVisitors: number;
    bothDaysRepeatExternalVisitors: number;
    registeredExternalVisitors: number;
    walkInUnattributedExternalVisitors: number;
  };
  vendorCredits: VendorCredit[];
  totalVendorCreditsInr: number;
  caveats: string[];
}

export interface DailyCampaignSnapshot {
  netSpendInr: number;
  impressions: number;
  clicks: number;
  lpSessions: number;
  regStarts: number;
  identifiedExternal: number;
  registrationsExternal: number;
  confirmedExternal: number;
  cancelledExternal: number;
  waitlistedExternal: number;
  verifiedVisitorsExternal: number;
}

export interface DailySnapshot {
  date: string;
  activeTargetVersion: string;
  daySpendInr: number;
  dayRegistrations: number;
  dayIdentified: number;
  totals: {
    netSpendInr: number;
    identifiedExternal: number;
    registrationsExternal: number;
    confirmedExternal: number;
    cancelledExternal: number;
    waitlistedExternal: number;
    verifiedVisitorsExternal: number;
    walkInVisitorsExternal: number;
  };
  byCampaign: Record<string, DailyCampaignSnapshot>;
}

export interface HistoricalDataset {
  event: {
    name: string;
    historyStart: string;
    historyEnd: string;
    eventStart: string;
    eventEnd: string;
    timezone: string;
    currency: string;
    cityStrategy: string;
    challenge: string;
  };
  targets: TargetPlan[];
  dataHygiene: DataHygieneAudit;
  unattributedWalkIns: {
    identifiedExternal: number;
    verifiedVisitorsExternal: number;
  };
  campaigns: CampaignRecord[];
  dailySnapshots: DailySnapshot[];
}

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  campaignId: string | null;
  campaignName: string;
  ownerName: string;
  deadline: string;
  status: TaskStatus;
  priority: TaskPriority;
  actionType: TaskActionType;
  expectedImpact: string;
  createdBy: 'team' | 'copilot';
  createdAt: string;
}

export interface GrowthState {
  lastUpdatedAt: string;
  isModifiedFromBaseline: boolean;
  activeTarget: TargetPlan;
  unattributedWalkIns: {
    identifiedExternal: number;
    verifiedVisitorsExternal: number;
  };
  campaigns: CampaignRecord[];
  tasks: TaskItem[];
}

export interface ComputedCampaignMetrics {
  id: string;
  name: string;
  channel: string;
  ownerName: string;
  status: CampaignStatus;
  decision: CampaignDecision;
  netSpendInr: number;
  budgetCapInr: number;
  budgetUtilizationPct: number;
  identifiedExternal: number;
  registrationsExternal: number;
  confirmedExternal: number;
  cancelledExternal: number;
  waitlistedExternal: number;
  verifiedVisitorsExternal: number;
  optOutsUnique: number;
  ctrPct: number;
  lpToStartPct: number;
  identifiedToRegPct: number;
  regToConfirmedPct: number;
  confirmedShowUpPct: number;
  regToVisitorPct: number;
  cancellationRatePct: number;
  optOutRatePct: number;
  costPerRegistrationInr: number | null;
  cacPerVisitorInr: number | null;
  spendSharePct: number;
  visitorSharePct: number;
  thresholdVerdict: 'scale' | 'optimize' | 'stop';
  thresholdReason: string;
}

export interface DiagnosticAlert {
  id: string;
  severity: 'critical' | 'warning' | 'opportunity';
  title: string;
  detail: string;
  campaignId?: string;
  metricValue: string;
  recommendedAction: string;
}

export interface OverallSummary {
  asOfDate: string;
  isHistoricalSnapshot: boolean;
  targetVersion: string;
  targets: TargetPlan;
  totals: {
    netSpendInr: number;
    budgetRemainingInr: number;
    budgetUtilizationPct: number;
    identifiedExternal: number;
    registrationsExternal: number;
    confirmedExternal: number;
    cancelledExternal: number;
    waitlistedExternal: number;
    verifiedVisitorsExternal: number;
    registeredVisitorsExternal: number;
    walkInVisitorsExternal: number;
    optOutsUnique: number;
    identifiedToRegPct: number;
    regToConfirmedPct: number;
    confirmedShowUpPct: number;
    blendedCprInr: number | null;
    blendedCacInr: number | null;
    attributedCacInr: number | null;
    visitorAttainmentPct: number;
    registrationAttainmentPct: number;
    identifiedAttainmentPct: number;
    visitorGap: number;
    registrationGap: number;
  };
  campaigns: ComputedCampaignMetrics[];
  alerts: DiagnosticAlert[];
}

export interface ActionProposal {
  id: string;
  actionType: TaskActionType;
  title: string;
  description: string;
  campaignId: string | null;
  campaignName: string;
  ownerName: string;
  deadline: string;
  priority: TaskPriority;
  expectedImpact: string;
  rationale: string;
  campaignPatch?: {
    budgetCapInr?: number;
    status?: CampaignStatus;
    decision?: CampaignDecision;
    netSpendInr?: number;
  };
  executed?: boolean;
  dismissed?: boolean;
}

export interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  toolsUsed?: string[];
  proposals?: ActionProposal[];
  error?: boolean;
}

export interface StrategyBet {
  rank: number;
  id: string;
  name: string;
  verdict: 'Double Down' | 'Fund & Optimize' | 'Test Small' | 'Deprioritize / Cut';
  linkedChannel: string;
  concept: string;
  whyItWorks: string;
  historicalProof: string;
  expectedIncrementalVisitors: number;
  budgetInr: number;
  targetCacInr: number;
  resources: string;
  timeline: string;
  testPlan: string;
  kpis: string[];
  iceScores: {
    impact: number;
    confidence: number;
    ease: number;
    efficiency: number;
    weightedScore: number;
  };
  criticalVariables: string;
  biggestRisk: string;
  earlySuccessSignal: string;
  earlyFailureSignal: string;
  scaleThreshold: string;
  changeThreshold: string;
  stopThreshold: string;
  actionOnChange: string;
  dashboardAiRole: string;
}

export interface BengaluruSimulationParams {
  scenarioName: 'Base Case' | 'Stretch Target' | 'Custom';
  totalBudgetInr: number;
  highTrustBudgetSharePct: number;
  identifiedToRegPct: number;
  regToConfirmedPct: number;
  confirmedShowUpPct: number;
  expectedWalkIns: number;
  venueUniqueCapacityCap: number;
}
