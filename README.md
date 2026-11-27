# CampusFest Bengaluru — Attendee Growth Center (Challenge A)

**Track:** Challenge A — Attendee Growth  
**Target Tier 1 City:** Bengaluru, India  
**Baseline Dataset:** `Attendee Dataset.xlsx` (CampusFest 2025, 12–13 April 2025)

---

## 1. Executive Summary & Bengaluru Thesis

Bengaluru provides the densest inter-college ecosystem for maximizing verified physical festival attendance under a constrained marketing budget:
- **Addressable Pool:** 420,000+ UG/PG students across 280+ campuses within 25 km (South/Electronic City: IIIT-B, RVCE, PES, Christ, BMSCE; Central/North: IISc, MSRIT, St. Joseph’s, Mount Carmel, Jain; East: NIFT, CMRIT, indie tech/design groups).
- **Direct Structural Fit with 2025 Data:** In CampusFest 2025, **College Partnerships (`C04`)** achieved a **91.7% confirmed show-up rate** at **₹80.5 CAC**, and **Student Referrals (`C05`)** achieved the **#1 lowest CAC (₹69.1)** with **85.9% show-up**. Conversely, **Paid Social (`C02`)** and **Creator Partners (`C03`)** consumed **55.5% of total net spend (₹1,52,000)** while delivering only **25.1% of verified visitors (515)** and **70% of all opt-outs (160/229)**.
- **Transit & Check-In Advantage:** Namma Metro Green/Purple/Yellow corridors + dedicated college feeder shuttles directly attack the #1 leak in 2025 (23.0% confirmed no-show rate).

---

## 2. Historical Dataset Audit & Data Hygiene (CampusFest 2025)

All baseline figures in this Growth Center are computed directly from the deduplicated `Attendee Dataset.xlsx`:

| Audit Rule | Exact Count / Finding |
| :--- | :--- |
| Import retry duplicates removed | `Daily Marketing`: -2 (`activity_id`), `Registration History`: -4 (`history_id`), `Check-ins`: -20 (`event_id`) |
| Population filtering | 3,685 total people = **3,625 external** (in target) + 40 internal + 10 staff + 10 test (excluded) |
| Verified external visitors | **2,050** unique external visitors (1,925 registered & confirmed + **125 unattributed walk-ins**); Day 1 = 1,430, Day 2 = 1,345, Repeat both days = 725 |
| Excluded check-in events | 50 denied (`verified`), 30 pending (`unverified`) |
| Net marketing spend (INR) | **₹2,74,000** net posted spend = ₹2,80,500 gross debits − ₹6,500 vendor credits (`C01` -₹1,000, `C02` -₹3,000, `C03` -₹2,000, `C05` -₹500) |
| Target plan switch | Launch Plan (`2025-01-15`: 1,800 visitors, ₹2.4L) → Revised Plan (`2025-03-15`: 2,200 visitors, ₹3.0L) |

### Campaign-Level Baseline Breakdown (External Population)

| ID | Campaign | Net Spend | Identified | Regs | Confirmed | Visitors | Show-Up | CAC | Opt-Outs | Verdict |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| `C05` | Student Referrals | ₹19,000 | 410 | 350 | 320 | 275 | 85.9% | ₹69.1 | 14 | **Scale** |
| `C06` | Organic Search | ₹14,000 | 290 | 250 | 225 | 195 | 86.7% | ₹71.8 | 11 | **Scale** |
| `C04` | College Partnerships | ₹31,000 | 500 | 450 | 420 | 385 | 91.7% | ₹80.5 | 16 | **Scale** |
| `C07` | Community Groups | ₹16,000 | 250 | 200 | 185 | 165 | 89.2% | ₹97.0 | 10 | **Scale** |
| `C01` | Campus Ambassadors | ₹42,000 | 600 | 520 | 480 | 390 | 81.3% | ₹107.7 | 18 | **Scale** |
| `C02` | Paid Social | ₹93,000 | 960 | 680 | 580 | 340 | 58.6% | ₹273.5 | 117 | **Stop** |
| `C03` | Creator Partners | ₹59,000 | 490 | 350 | 290 | 175 | 60.3% | ₹337.1 | 43 | **Stop** |
| — | Unattributed Walk-ins | ₹0 | 125 | — | — | 125 | — | — | — | — |
| **Total** | **CampusFest 2025** | **₹2,74,000** | **3,625** | **2,800** | **2,500** | **2,050** | **77.0%** | **₹133.7** | **229** | — |

---

## 3. Bengaluru 2026 Quantitative Model & Prioritization Framework

- **Base Case (₹3,50,000 budget, 82% high-trust mix):** ~5,587 identified → 4,470 registrations → 4,023 confirmed → **3,479 verified external visitors** (incl. 180 walk-ins) at **₹100.6 blended CAC** (+69.7% vs. 2025).
- **Stretch Target (₹4,20,000 budget, 88% high-trust mix):** ~6,887 identified → 5,716 registrations → 5,259 confirmed → **4,710 verified external visitors** (incl. 240 walk-ins) at **₹89.2 blended CAC** (+129.8% vs. 2025), safely within the **5,500 unique 2-day venue capacity cap**.
- **Prioritization Framework:** Weighted **ICE + Capital Efficiency** (`30% Impact + 25% Confidence + 15% Ease + 30% Capital Efficiency`):
  1. **#1 [Double Down] Inter-College Club Squad Passes & Metro Shuttle Loops** (9.1/10)
  2. **#2 [Double Down] Tiered WhatsApp & UPI-Verified Referral Squads** (9.0/10)
  3. **#3 [Fund & Optimize] Attendance-Linked Campus Ambassador Pods** (8.1/10)
  4. **#4 [Test Small] Bengaluru Community Takeovers & SEO Programme Hub** (8.0/10)
  5. **#5 [Deprioritize / Cut >65%] Cold Paid Social & Macro-Creator Retainers → Warm Retargeting Only** (5.7/10)

---

## 4. Product Architecture & AI Growth Copilot

- **Stack:** React 19 + TypeScript + Vite + Tailwind CSS v4 + Recharts + Express (`server.ts`) + server-side `@google/genai` (`gemini-4-hydrogen`).
- **Persistence:** Live campaign edits, targets, and tasks persist to `data/growth-state.json` via REST endpoints (`/api/state`, `/api/campaigns`, `/api/tasks`, `/api/targets`, `/api/reset`), with a one-click **Reset Baseline** control to restore the original 2025 dataset at any time.
- **Grounded AI Growth Analyst (`server/copilot.ts`):** Uses deterministic Gemini **Function Calling** (`get_live_summary`, `get_campaign_breakdown`, `compare_live_vs_original_baseline`, `query_historical_details`, `simulate_budget_reallocation`, `list_tasks`, `propose_execution_action`) so every calculation reflects live mutated data or zero-leakage historical point-in-time snapshots. Action proposals require explicit user confirmation (**Approve & Execute**) before writing to the execution tracker.

---

## 5. Setup, Verification & Known Limitations

### Local Run
```bash
npm install
npm run dev
# Unit tests:
npx --yes tsx --test src/utils/analytics.test.ts
```

### Known Limitations & Caveats
- **Observational Attribution:** Historical campaign IDs record an observational source relationship, not randomized causal uplift.
- **Reported Reach:** Daily `reported_reach` is never summed across days to claim unique people because cross-day identity overlap is not supplied.
- **Missing Fields Handled Honestly:** The historical dataset does not include ticket revenue, college-wise student breakdowns, age/gender demographics, ad creative breakdowns, or sponsorship cash — the AI Copilot explicitly declines to fabricate figures for these queries.
- **Budget Reallocation Model:** Marginal lift simulations show both linear average-CAC and a conservative 20% diminishing-returns estimate; real-world marginal CAC may rise nonlinearly near college saturation.
