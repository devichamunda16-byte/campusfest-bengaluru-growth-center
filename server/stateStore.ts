import fs from 'node:fs';
import path from 'node:path';
import type {
  CampaignRecord,
  GrowthState,
  HistoricalDataset,
  TargetPlan,
  TaskItem,
} from '../src/types/growth';
import { INITIAL_TASKS } from '../src/data/bengaluruStrategy';
import { diffLiveVsBaseline } from '../src/utils/analytics';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STATE_FILE = path.join(DATA_DIR, 'growth-state.json');
const HISTORICAL_FILE = path.resolve(process.cwd(), 'src/data/historicalDataset.json');

let cachedHistorical: HistoricalDataset | null = null;

export function getHistoricalDataset(): HistoricalDataset {
  if (!cachedHistorical) {
    cachedHistorical = JSON.parse(fs.readFileSync(HISTORICAL_FILE, 'utf-8')) as HistoricalDataset;
  }
  return cachedHistorical;
}

export function createInitialState(): GrowthState {
  const historical = getHistoricalDataset();
  return {
    lastUpdatedAt: new Date().toISOString(),
    isModifiedFromBaseline: false,
    activeTarget: { ...historical.targets[1] },
    unattributedWalkIns: { ...historical.unattributedWalkIns },
    campaigns: structuredClone(historical.campaigns),
    tasks: structuredClone(INITIAL_TASKS),
  };
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function recomputeModifiedFlag(state: GrowthState): GrowthState {
  const historical = getHistoricalDataset();
  const diffs = diffLiveVsBaseline(state.campaigns, historical.campaigns);
  const baseTarget = historical.targets[1];
  const targetChanged =
    state.activeTarget.uniqueExternalVisitorsGoal !== baseTarget.uniqueExternalVisitorsGoal ||
    state.activeTarget.registrationGoal !== baseTarget.registrationGoal ||
    state.activeTarget.marketingBudgetInr !== baseTarget.marketingBudgetInr ||
    state.activeTarget.identifiedExternalGoal !== baseTarget.identifiedExternalGoal;
  const walkInChanged =
    state.unattributedWalkIns.verifiedVisitorsExternal !==
    historical.unattributedWalkIns.verifiedVisitorsExternal;

  state.isModifiedFromBaseline = diffs.length > 0 || targetChanged || walkInChanged;
  state.lastUpdatedAt = new Date().toISOString();
  return state;
}

export function loadGrowthState(): GrowthState {
  ensureDataDir();
  if (!fs.existsSync(STATE_FILE)) {
    const initial = createInitialState();
    saveGrowthState(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(STATE_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as GrowthState;
    if (!parsed || !Array.isArray(parsed.campaigns) || !Array.isArray(parsed.tasks)) {
      const initial = createInitialState();
      saveGrowthState(initial);
      return initial;
    }
    return parsed;
  } catch {
    const initial = createInitialState();
    saveGrowthState(initial);
    return initial;
  }
}

export function saveGrowthState(state: GrowthState): GrowthState {
  ensureDataDir();
  const next = recomputeModifiedFlag(state);
  fs.writeFileSync(STATE_FILE, JSON.stringify(next, null, 2), 'utf-8');
  return next;
}

export function resetGrowthState(): GrowthState {
  const fresh = createInitialState();
  return saveGrowthState(fresh);
}

export function updateCampaignById(
  id: string,
  patch: Partial<CampaignRecord>
): { state: GrowthState; campaign: CampaignRecord } | null {
  const state = loadGrowthState();
  const idx = state.campaigns.findIndex((c) => c.id === id);
  if (idx === -1) return null;

  const existing = state.campaigns[idx];
  const updated: CampaignRecord = {
    ...existing,
    ...patch,
    id: existing.id, // preserve stable ID
    interactions: patch.interactions
      ? { ...existing.interactions, ...patch.interactions }
      : existing.interactions,
  };
  state.campaigns[idx] = updated;
  const saved = saveGrowthState(state);
  return { state: saved, campaign: updated };
}

export function createNewCampaign(input: Partial<CampaignRecord>): {
  state: GrowthState;
  campaign: CampaignRecord;
} {
  const state = loadGrowthState();
  const nextNum =
    state.campaigns.reduce((max, c) => {
      const m = /^C(\d+)$/.exec(c.id);
      return m ? Math.max(max, Number(m[1])) : max;
    }, 7) + 1;
  const id = `C${String(nextNum).padStart(2, '0')}`;

  const campaign: CampaignRecord = {
    id,
    name: (input.name ?? 'New Growth Experiment').trim(),
    channel: (input.channel ?? 'experiment').trim(),
    targetAudience: (input.targetAudience ?? 'Bengaluru college students').trim(),
    objective: (input.objective ?? 'Acquire verified external festival attendees').trim(),
    ownerId: input.ownerId ?? 'T06',
    ownerName: input.ownerName ?? 'Dev Malhotra',
    plannedStart: input.plannedStart ?? '2025-03-28',
    plannedEnd: input.plannedEnd ?? '2025-04-13',
    status: input.status ?? 'active',
    decision: input.decision ?? 'optimize',
    budgetCapInr: Math.max(0, Number(input.budgetCapInr ?? 25000)),
    netSpendInr: Math.max(0, Number(input.netSpendInr ?? 0)),
    grossDebitsInr: Math.max(0, Number(input.netSpendInr ?? 0)),
    vendorCreditsInr: 0,
    impressions: Math.max(0, Number(input.impressions ?? 0)),
    clicks: Math.max(0, Number(input.clicks ?? 0)),
    maxDailyReportedReach: 0,
    summedDailyReportedReach: 0,
    lpSessions: Math.max(0, Number(input.lpSessions ?? 0)),
    regStarts: Math.max(0, Number(input.regStarts ?? 0)),
    identifiedExternal: Math.max(0, Number(input.identifiedExternal ?? 0)),
    registrationsExternal: Math.max(0, Number(input.registrationsExternal ?? 0)),
    confirmedExternal: Math.max(0, Number(input.confirmedExternal ?? 0)),
    cancelledExternal: Math.max(0, Number(input.cancelledExternal ?? 0)),
    waitlistedExternal: Math.max(0, Number(input.waitlistedExternal ?? 0)),
    verifiedVisitorsExternal: Math.max(0, Number(input.verifiedVisitorsExternal ?? 0)),
    optOutsUnique: Math.max(0, Number(input.optOutsUnique ?? 0)),
    interactions: {
      pageVisits: 0,
      brochureDownloads: 0,
      registrationStartsIdentified: 0,
      eventQuestions: 0,
      nurtureEmailsSent: 0,
      nurtureEmailsOpened: 0,
      nurtureEmailsClicked: 0,
      optedOutEvents: 0,
    },
    notes: input.notes ?? '',
  };

  state.campaigns.push(campaign);
  const saved = saveGrowthState(state);
  return { state: saved, campaign };
}

export function deleteCampaignById(id: string): GrowthState | null {
  const state = loadGrowthState();
  const next = state.campaigns.filter((c) => c.id !== id);
  if (next.length === state.campaigns.length) return null;
  state.campaigns = next;
  return saveGrowthState(state);
}

export function updateActiveTarget(patch: Partial<TargetPlan>): GrowthState {
  const state = loadGrowthState();
  state.activeTarget = {
    ...state.activeTarget,
    ...patch,
  };
  return saveGrowthState(state);
}

export function createNewTask(input: Partial<TaskItem>): { state: GrowthState; task: TaskItem } {
  const state = loadGrowthState();
  const nextNum =
    state.tasks.reduce((max, t) => {
      const m = /^TSK-(\d+)$/.exec(t.id);
      return m ? Math.max(max, Number(m[1])) : max;
    }, 106) + 1;

  const linkedCampaign = input.campaignId
    ? state.campaigns.find((c) => c.id === input.campaignId)
    : undefined;

  const task: TaskItem = {
    id: `TSK-${nextNum}`,
    title: (input.title ?? 'Untitled Growth Action').trim(),
    description: (input.description ?? '').trim(),
    campaignId: linkedCampaign ? linkedCampaign.id : input.campaignId ?? null,
    campaignName: linkedCampaign ? linkedCampaign.name : input.campaignName ?? 'All Campaigns',
    ownerName: input.ownerName ?? 'Meera Iyer',
    deadline: input.deadline ?? '2025-04-08',
    status: input.status ?? 'todo',
    priority: input.priority ?? 'medium',
    actionType: input.actionType ?? 'optimize',
    expectedImpact: (input.expectedImpact ?? 'Improve verified external attendance').trim(),
    createdBy: input.createdBy ?? 'team',
    createdAt: new Date().toISOString(),
  };

  state.tasks.unshift(task);
  const saved = saveGrowthState(state);
  return { state: saved, task };
}

export function updateTaskById(
  id: string,
  patch: Partial<TaskItem>
): { state: GrowthState; task: TaskItem } | null {
  const state = loadGrowthState();
  const idx = state.tasks.findIndex((t) => t.id === id);
  if (idx === -1) return null;

  const existing = state.tasks[idx];
  const updated: TaskItem = {
    ...existing,
    ...patch,
    id: existing.id,
  };
  state.tasks[idx] = updated;
  const saved = saveGrowthState(state);
  return { state: saved, task: updated };
}

export function deleteTaskById(id: string): GrowthState | null {
  const state = loadGrowthState();
  const next = state.tasks.filter((t) => t.id !== id);
  if (next.length === state.tasks.length) return null;
  state.tasks = next;
  return saveGrowthState(state);
}
