import {
  type Content,
  type FunctionDeclaration,
  GoogleGenAI,
  type Part,
  ThinkingLevel,
  Type,
} from '@google/genai';
import type { ActionProposal, CampaignDecision, CampaignStatus, TaskActionType, TaskPriority } from '../src/types/growth';
import {
  computeOverallSummary,
  diffLiveVsBaseline,
  pct,
  round1,
  simulateBudgetReallocation,
} from '../src/utils/analytics';
import { BENGALURU_CITY_THESIS, BENGALURU_RANKED_BETS } from '../src/data/bengaluruStrategy';
import { getHistoricalDataset, loadGrowthState } from './stateStore';

const SYSTEM_INSTRUCTION = `You are the Embedded AI Growth Analyst & Copilot for CampusFest Bengaluru (Challenge A: Attendee Growth).

Your job is to help the growth team analyze live campaign performance, investigate bottlenecks, verify exact calculations, recommend Scale / Optimize / Stop decisions, and propose executable tasks or campaign adjustments for user confirmation.

STRICT GROUNDING & HONESTY RULES (NON-NEGOTIABLE):
1. NEVER invent, estimate from memory, or guess numbers. ALWAYS invoke your data tools to inspect the current live state or the original CampusFest 2025 historical dataset before citing ANY figure.
2. Distinguish clearly between:
   - **Sourced Facts** (from the live workspace or deduplicated historical Attendee Dataset)
   - **Assumptions / Projections** (e.g., linear CAC reallocation estimates, diminishing returns, Bengaluru 2026 targets).
3. Respect all dataset definitions and data-hygiene caveats:
   - Attendee targets apply strictly to **distinct external visitors** (excluding 40 internal, 10 staff, 10 test people).
   - Duplicate import retries are already deduplicated (daily marketing: 2, registration history: 4, check-ins: 20).
   - Only check-ins with result="admitted" AND verification="verified" count as verified attendance (50 denied, 30 pending/unverified are excluded).
   - Daily reported_reach CANNOT be summed across days to claim globally unique people (cross-day overlap is not supplied).
   - Campaign attribution is observational, not causal proof of incremental attendance.
   - Marketing spend is net posted ledger INR (gross debits minus vendor credits on posting date).
4. **Honest Handling of Uncertainty / Missing Data**:
   - If the user asks for information that does NOT exist in the dataset (for example: ticket revenue, profit/ROI in rupees, college-wise attendee breakdown, student age/gender demographics, ad creative CTR, sponsorship cash collected, weather, or individual student phone/email addresses), you MUST explicitly state that the dataset does not contain that information, explain what closely related metric IS available, and NEVER fabricate numbers.
5. **Connecting Insights to Execution**:
   - Whenever the user asks you to create a task, act on a recommendation, pause/scale a campaign, or adjust a budget cap — OR when your diagnosis naturally points to a concrete high-impact action — call \`propose_execution_action\`.
   - Remind the user that the proposed action card is ready for their explicit confirmation ("Approve & Execute") and has NOT been executed automatically.
6. Format answers cleanly in crisp Markdown: lead with the direct answer/verdict, cite exact numbers with units (₹, %, counts), show your formula/calculation briefly when computing metrics, and keep responses concise and decision-oriented.`;

const toolDeclarations: FunctionDeclaration[] = [
  {
    name: 'get_live_summary',
    description:
      'Returns exact overall funnel metrics, targets vs actuals, attainment %, spend, remaining budget, blended CAC, show-up rate, and auto-detected diagnostic alerts. Pass as_of_date (YYYY-MM-DD between 2025-01-15 and 2025-04-20) to inspect a zero-leakage historical point-in-time snapshot; omit as_of_date to inspect the current live mutable workspace.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        as_of_date: {
          type: Type.STRING,
          description:
            'Optional ISO date YYYY-MM-DD (2025-01-15 to 2025-04-20) for exact point-in-time historical snapshot with zero future leakage. Leave empty for live current workspace state.',
        },
      },
    },
  },
  {
    name: 'get_campaign_breakdown',
    description:
      'Returns detailed metrics for all campaigns (or filtered campaign IDs) from the current live workspace or a historical as_of_date, including netSpendInr, budgetCapInr, impressions, clicks, lpSessions, regStarts, identifiedExternal, registrationsExternal, confirmedExternal, cancelledExternal, waitlistedExternal, verifiedVisitorsExternal, optOutsUnique, CTR, confirmedShowUpPct, CPR, CAC, spendSharePct, visitorSharePct, and Scale/Optimize/Stop threshold verdict.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        campaign_ids: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Optional list of campaign IDs like ["C02", "C03"]. Omit to return all campaigns.',
        },
        sort_by: {
          type: Type.STRING,
          description: 'Optional sort field: cac, spend, visitors, show_up, opt_outs, or registrations.',
        },
        as_of_date: {
          type: Type.STRING,
          description: 'Optional YYYY-MM-DD date to query historical snapshot instead of live state.',
        },
      },
    },
  },
  {
    name: 'compare_live_vs_original_baseline',
    description:
      'Compares the current live mutable workspace (campaigns, targets, total spend, total visitors, blended CAC) against the untouched original CampusFest 2025 Attendee Dataset baseline. Use this whenever checking what changed after data edits.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'query_historical_details',
    description:
      'Queries granular facts from the original Attendee Dataset: data_hygiene (deduplication counts, excluded internal/staff/test populations, caveats), checkins_audit (Day 1 vs Day 2 visitors, repeat visitors, scanner vs manual, denied/pending, walk-ins), vendor_credits, interactions_by_campaign (brochure downloads, questions, email sent/opened/clicked, opt-outs), owners_summary (workload & performance by Meera Iyer, Arjun Verma, Nisha Rao, Dev Malhotra), or bengaluru_strategy (Bengaluru thesis & 5 ranked bets).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query_type: {
          type: Type.STRING,
          description:
            'One of: data_hygiene, checkins_audit, vendor_credits, interactions_by_campaign, owners_summary, bengaluru_strategy',
        },
        campaign_id: {
          type: Type.STRING,
          description: 'Optional campaign ID filter for interactions_by_campaign.',
        },
      },
      required: ['query_type'],
    },
  },
  {
    name: 'simulate_budget_reallocation',
    description:
      'Calculates the exact marginal visitor impact (both linear CAC and conservative 20%-diminishing-returns estimate) of reallocating a given INR amount from one campaign to another using current live campaign metrics.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        from_campaign_id: {
          type: Type.STRING,
          description: 'Source campaign ID to cut spend from (e.g., C02 or C03).',
        },
        to_campaign_id: {
          type: Type.STRING,
          description: 'Destination campaign ID to scale spend into (e.g., C04 or C05).',
        },
        amount_inr: {
          type: Type.NUMBER,
          description: 'Amount in INR to reallocate (positive number).',
        },
      },
      required: ['from_campaign_id', 'to_campaign_id', 'amount_inr'],
    },
  },
  {
    name: 'list_tasks',
    description:
      'Lists current execution tasks from the management tool, optionally filtered by status (todo, in_progress, blocked, done), owner_name, or campaign_id.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        status: { type: Type.STRING, description: 'Optional status filter: todo, in_progress, blocked, done.' },
        owner_name: { type: Type.STRING, description: 'Optional owner name filter.' },
        campaign_id: { type: Type.STRING, description: 'Optional campaign ID filter.' },
      },
    },
  },
  {
    name: 'propose_execution_action',
    description:
      'Proposes a concrete, trackable task (and optional campaign budget/status/decision update) to be displayed as an interactive Action Proposal Card for explicit user confirmation before executing. Use this whenever recommending or requested to create a task or change a campaign.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        action_type: {
          type: Type.STRING,
          description: 'One of: scale, optimize, stop, experiment, ops.',
        },
        title: { type: Type.STRING, description: 'Short actionable task title.' },
        description: { type: Type.STRING, description: 'Clear execution steps backed by exact numbers.' },
        campaign_id: { type: Type.STRING, description: 'Linked campaign ID (e.g., C02, C04) or empty if global.' },
        owner_name: {
          type: Type.STRING,
          description: 'Assigned owner: Meera Iyer, Arjun Verma, Nisha Rao, or Dev Malhotra.',
        },
        deadline: { type: Type.STRING, description: 'Target deadline YYYY-MM-DD (e.g., 2025-04-06).' },
        priority: { type: Type.STRING, description: 'One of: high, medium, low.' },
        expected_impact: { type: Type.STRING, description: 'Quantified expected impact (visitors or INR saved).' },
        rationale: { type: Type.STRING, description: 'Concise data-backed rationale citing live figures.' },
        new_budget_cap_inr: {
          type: Type.NUMBER,
          description: 'Optional proposed new budgetCapInr for the linked campaign.',
        },
        new_status: {
          type: Type.STRING,
          description: 'Optional proposed new campaign status: active, paused, completed.',
        },
        new_decision: {
          type: Type.STRING,
          description: 'Optional proposed new campaign decision: scale, optimize, hold, stop.',
        },
      },
      required: ['action_type', 'title', 'description', 'owner_name', 'deadline', 'priority', 'expected_impact', 'rationale'],
    },
  },
];

function executeTool(
  name: string,
  args: Record<string, unknown>,
  proposalsOut: ActionProposal[]
): Record<string, unknown> {
  const state = loadGrowthState();
  const historical = getHistoricalDataset();

  switch (name) {
    case 'get_live_summary': {
      const asOfDate = typeof args.as_of_date === 'string' && args.as_of_date.trim() ? args.as_of_date.trim() : undefined;
      const summary = computeOverallSummary(state, historical, asOfDate);
      return {
        asOfDate: summary.asOfDate,
        isHistoricalSnapshot: summary.isHistoricalSnapshot,
        isModifiedFromBaseline: state.isModifiedFromBaseline,
        targetVersion: summary.targetVersion,
        targets: summary.targets,
        totals: summary.totals,
        alerts: summary.alerts,
      };
    }

    case 'get_campaign_breakdown': {
      const asOfDate = typeof args.as_of_date === 'string' && args.as_of_date.trim() ? args.as_of_date.trim() : undefined;
      const summary = computeOverallSummary(state, historical, asOfDate);
      let list = summary.campaigns;
      if (Array.isArray(args.campaign_ids) && args.campaign_ids.length > 0) {
        const wanted = new Set(args.campaign_ids.map((x) => String(x).toUpperCase()));
        list = list.filter((c) => wanted.has(c.id.toUpperCase()));
      }
      const sortBy = typeof args.sort_by === 'string' ? args.sort_by.toLowerCase() : '';
      if (sortBy === 'cac') list = [...list].sort((a, b) => (b.cacPerVisitorInr ?? -1) - (a.cacPerVisitorInr ?? -1));
      else if (sortBy === 'spend') list = [...list].sort((a, b) => b.netSpendInr - a.netSpendInr);
      else if (sortBy === 'visitors') list = [...list].sort((a, b) => b.verifiedVisitorsExternal - a.verifiedVisitorsExternal);
      else if (sortBy === 'show_up') list = [...list].sort((a, b) => b.confirmedShowUpPct - a.confirmedShowUpPct);
      else if (sortBy === 'opt_outs') list = [...list].sort((a, b) => b.optOutsUnique - a.optOutsUnique);
      else if (sortBy === 'registrations') list = [...list].sort((a, b) => b.registrationsExternal - a.registrationsExternal);

      return {
        asOfDate: summary.asOfDate,
        isHistoricalSnapshot: summary.isHistoricalSnapshot,
        campaignCount: list.length,
        campaigns: list,
      };
    }

    case 'compare_live_vs_original_baseline': {
      const baselineState = {
        ...state,
        isModifiedFromBaseline: false,
        activeTarget: historical.targets[1],
        unattributedWalkIns: historical.unattributedWalkIns,
        campaigns: historical.campaigns,
      };
      const baseSummary = computeOverallSummary(baselineState, historical);
      const liveSummary = computeOverallSummary(state, historical);
      const diffs = diffLiveVsBaseline(state.campaigns, historical.campaigns);

      return {
        isModifiedFromBaseline: state.isModifiedFromBaseline,
        baselineTotals: {
          netSpendInr: baseSummary.totals.netSpendInr,
          registrationsExternal: baseSummary.totals.registrationsExternal,
          verifiedVisitorsExternal: baseSummary.totals.verifiedVisitorsExternal,
          blendedCacInr: baseSummary.totals.blendedCacInr,
          confirmedShowUpPct: baseSummary.totals.confirmedShowUpPct,
        },
        liveTotals: {
          netSpendInr: liveSummary.totals.netSpendInr,
          registrationsExternal: liveSummary.totals.registrationsExternal,
          verifiedVisitorsExternal: liveSummary.totals.verifiedVisitorsExternal,
          blendedCacInr: liveSummary.totals.blendedCacInr,
          confirmedShowUpPct: liveSummary.totals.confirmedShowUpPct,
        },
        deltas: {
          netSpendDeltaInr: liveSummary.totals.netSpendInr - baseSummary.totals.netSpendInr,
          visitorsDelta: liveSummary.totals.verifiedVisitorsExternal - baseSummary.totals.verifiedVisitorsExternal,
          cacDeltaInr:
            liveSummary.totals.blendedCacInr !== null && baseSummary.totals.blendedCacInr !== null
              ? round1(liveSummary.totals.blendedCacInr - baseSummary.totals.blendedCacInr)
              : null,
        },
        campaignDiffs: diffs,
      };
    }

    case 'query_historical_details': {
      const qt = String(args.query_type ?? '');
      if (qt === 'data_hygiene') {
        return {
          event: historical.event,
          deduplicatedRowsRemoved: historical.dataHygiene.deduplicatedRowsRemoved,
          populationCounts: historical.dataHygiene.populationCounts,
          caveats: historical.dataHygiene.caveats,
          notInDataset: [
            'ticket_revenue_or_pricing',
            'college_wise_student_names_or_universities',
            'age_gender_demographics',
            'ad_creative_level_breakdown',
            'sponsorship_cash_or_brand_deals',
            'cross_day_unique_reach_overlap',
          ],
        };
      }
      if (qt === 'checkins_audit') {
        return {
          checkInAudit: historical.dataHygiene.checkInAudit,
          note: 'Day 1 (1,430) + Day 2 (1,345) - Both-day repeat visitors (725) = 2,050 unique verified external visitors.',
        };
      }
      if (qt === 'vendor_credits') {
        return {
          vendorCredits: historical.dataHygiene.vendorCredits,
          totalVendorCreditsInr: historical.dataHygiene.totalVendorCreditsInr,
          grossDebitsTotalInr: historical.campaigns.reduce((s, c) => s + c.grossDebitsInr, 0),
          netSpendTotalInr: historical.campaigns.reduce((s, c) => s + c.netSpendInr, 0),
        };
      }
      if (qt === 'interactions_by_campaign') {
        const filterId = typeof args.campaign_id === 'string' && args.campaign_id.trim() ? args.campaign_id.trim().toUpperCase() : null;
        const rows = historical.campaigns
          .filter((c) => !filterId || c.id.toUpperCase() === filterId)
          .map((c) => ({
            campaignId: c.id,
            campaignName: c.name,
            identifiedExternal: c.identifiedExternal,
            optOutsUnique: c.optOutsUnique,
            optOutRatePct: pct(c.optOutsUnique, c.identifiedExternal),
            emailOpenRatePct: pct(c.interactions.nurtureEmailsOpened, c.interactions.nurtureEmailsSent),
            emailClickThroughOfSentPct: pct(c.interactions.nurtureEmailsClicked, c.interactions.nurtureEmailsSent),
            interactions: c.interactions,
          }));
        return { interactionsByCampaign: rows };
      }
      if (qt === 'owners_summary') {
        const byOwner = new Map<
          string,
          { ownerName: string; campaigns: string[]; totalSpendInr: number; totalVisitors: number; totalRegs: number; openTasks: number }
        >();
        for (const c of state.campaigns) {
          const cur = byOwner.get(c.ownerName) ?? {
            ownerName: c.ownerName,
            campaigns: [],
            totalSpendInr: 0,
            totalVisitors: 0,
            totalRegs: 0,
            openTasks: 0,
          };
          cur.campaigns.push(`${c.id} ${c.name}`);
          cur.totalSpendInr += c.netSpendInr;
          cur.totalVisitors += c.verifiedVisitorsExternal;
          cur.totalRegs += c.registrationsExternal;
          byOwner.set(c.ownerName, cur);
        }
        for (const t of state.tasks) {
          if (t.status !== 'done') {
            const cur = byOwner.get(t.ownerName);
            if (cur) cur.openTasks += 1;
          }
        }
        return {
          owners: Array.from(byOwner.values()).map((o) => ({
            ...o,
            blendedOwnerCacInr: o.totalVisitors > 0 ? round1(o.totalSpendInr / o.totalVisitors) : null,
          })),
        };
      }
      if (qt === 'bengaluru_strategy') {
        return {
          cityThesis: BENGALURU_CITY_THESIS,
          rankedBets: BENGALURU_RANKED_BETS.map((b) => ({
            rank: b.rank,
            name: b.name,
            verdict: b.verdict,
            budgetInr: b.budgetInr,
            expectedIncrementalVisitors: b.expectedIncrementalVisitors,
            targetCacInr: b.targetCacInr,
            weightedIceScore: b.iceScores.weightedScore,
            scaleThreshold: b.scaleThreshold,
            stopThreshold: b.stopThreshold,
          })),
        };
      }
      return { error: `Unknown query_type: ${qt}` };
    }

    case 'simulate_budget_reallocation': {
      const fromId = String(args.from_campaign_id ?? '').toUpperCase();
      const toId = String(args.to_campaign_id ?? '').toUpperCase();
      const amount = Number(args.amount_inr ?? 0);
      return simulateBudgetReallocation(state.campaigns, fromId, toId, amount) as unknown as Record<string, unknown>;
    }

    case 'list_tasks': {
      let list = state.tasks;
      if (typeof args.status === 'string' && args.status.trim()) {
        list = list.filter((t) => t.status === args.status);
      }
      if (typeof args.owner_name === 'string' && args.owner_name.trim()) {
        const needle = args.owner_name.toLowerCase();
        list = list.filter((t) => t.ownerName.toLowerCase().includes(needle));
      }
      if (typeof args.campaign_id === 'string' && args.campaign_id.trim()) {
        const cid = args.campaign_id.toUpperCase();
        list = list.filter((t) => (t.campaignId ?? '').toUpperCase() === cid);
      }
      return { taskCount: list.length, tasks: list };
    }

    case 'propose_execution_action': {
      const cid = typeof args.campaign_id === 'string' && args.campaign_id.trim() ? args.campaign_id.trim().toUpperCase() : null;
      const matched = cid ? state.campaigns.find((c) => c.id.toUpperCase() === cid) : undefined;
      const patch: ActionProposal['campaignPatch'] = {};
      if (typeof args.new_budget_cap_inr === 'number' && !Number.isNaN(args.new_budget_cap_inr)) {
        patch.budgetCapInr = Math.max(0, Math.round(args.new_budget_cap_inr));
      }
      if (typeof args.new_status === 'string' && ['active', 'paused', 'completed'].includes(args.new_status)) {
        patch.status = args.new_status as CampaignStatus;
      }
      if (typeof args.new_decision === 'string' && ['scale', 'optimize', 'hold', 'stop'].includes(args.new_decision)) {
        patch.decision = args.new_decision as CampaignDecision;
      }

      const proposal: ActionProposal = {
        id: `PROP-${Date.now()}-${proposalsOut.length + 1}`,
        actionType: (['scale', 'optimize', 'stop', 'experiment', 'ops'].includes(String(args.action_type))
          ? String(args.action_type)
          : 'optimize') as TaskActionType,
        title: String(args.title ?? 'Proposed Growth Action'),
        description: String(args.description ?? ''),
        campaignId: matched ? matched.id : cid,
        campaignName: matched ? matched.name : cid ? cid : 'All Campaigns',
        ownerName: String(args.owner_name ?? matched?.ownerName ?? 'Meera Iyer'),
        deadline: String(args.deadline ?? '2025-04-06'),
        priority: (['high', 'medium', 'low'].includes(String(args.priority))
          ? String(args.priority)
          : 'high') as TaskPriority,
        expectedImpact: String(args.expected_impact ?? ''),
        rationale: String(args.rationale ?? ''),
        campaignPatch: Object.keys(patch).length > 0 && matched ? patch : undefined,
      };
      proposalsOut.push(proposal);
      return {
        status: 'proposal_queued_for_user_confirmation',
        note: 'The action card will be displayed to the user with an Approve & Execute button. Do not claim it is already saved until the user confirms.',
        proposal,
      };
    }

    default:
      return { error: `Unknown tool: ${name}` };
  }
}

export interface ChatTurnInput {
  role: 'user' | 'assistant';
  content: string;
}

export interface CopilotResponsePayload {
  reply: string;
  toolsUsed: string[];
  proposals: ActionProposal[];
}

export async function runCopilotChat(
  messages: ChatTurnInput[],
  contextHint?: string
): Promise<CopilotResponsePayload> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Please check the Settings > Secrets panel.'
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const contents: Content[] = messages.map((m, idx) => {
    const isLastUser = idx === messages.length - 1 && m.role === 'user';
    const text = isLastUser && contextHint ? `[Current UI Context: ${contextHint}]\n\n${m.content}` : m.content;
    return {
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text }],
    };
  });

  const toolsUsed = new Set<string>();
  const proposals: ActionProposal[] = [];

  async function generateWithRetry() {
    let lastErr: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            tools: [{ functionDeclarations: toolDeclarations }],
          },
        });
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);
        const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('high demand');
        if (!isTransient || attempt === 2) {
          throw err;
        }
        await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
      }
    }
    throw lastErr;
  }

  // Multi-step function calling loop (up to 6 tool rounds)
  for (let round = 0; round < 6; round++) {
    const response = await generateWithRetry();

    const candidateContent = response.candidates?.[0]?.content;
    const functionCalls = response.functionCalls;

    if (functionCalls && functionCalls.length > 0 && candidateContent) {
      contents.push(candidateContent);
      const responseParts: Part[] = [];
      for (const call of functionCalls) {
        const fnName = call.name ?? '';
        toolsUsed.add(fnName);
        const result = executeTool(fnName, (call.args as Record<string, unknown>) ?? {}, proposals);
        responseParts.push({
          functionResponse: {
            id: call.id,
            name: fnName,
            response: result,
          },
        });
      }
      contents.push({
        role: 'user',
        parts: responseParts,
      });
      continue;
    }

    const reply = (response.text ?? '').trim();
    return {
      reply: reply || 'I completed the data check, but no summary text was returned. Please ask a follow-up question.',
      toolsUsed: Array.from(toolsUsed),
      proposals,
    };
  }

  return {
    reply:
      'I reached the maximum tool-inspection depth while analyzing your question. Please ask a more focused follow-up.',
    toolsUsed: Array.from(toolsUsed),
    proposals,
  };
}
